// A rendered film that scrolling plays, forwards and backwards. The browser's own video decoder unpacks its pictures one by
// one, and those around the place in the story are kept as textures. Packed by web-3d/studio/kit/reel.py in mozartlaser-work.

/** `cut`: so many pictures are in the first file, the others in a second one that is fetched later. */
type Head = { codec: string; w: number; h: number; gop: number; sizes: number[]; cut: number };
/** So many pictures are kept: the one on screen, those next to come, whichever way it goes, and some just passed. On the way back the decoder gives a whole run of them at once. */
const KEPT = 21, AHEAD = 8;
/** `kept`: it keeps fewer. `round`: after the last picture comes the first again, so it can go on for as long as it likes, forwards; the arrows then have one more pair, from the last to the first. */
type How = { kept?: number; round?: boolean };

/** How everything moves from each picture to the next, as web-3d/studio/kit/move.py found it: a net of arrows for every pair. */
type Arrows = { gw: number; gh: number; n: number; net: Float32Array };
async function readArrows(r: Response): Promise<Arrows> {
  const b = await r.arrayBuffer(), n = 4 + new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n - 4))) as { gw: number; gh: number; n: number; unit: number };
  const q = new Uint8Array(await new Response(new Blob([new Uint8Array(b, n)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const each = head.gw * head.gh, all = q.length / 2, net = new Float32Array(all), was = new Int16Array(each * 2);
  // across and down lie one after the other in the file, and side by side in a texture
  for (let k = 0, i = 0; k < head.n; k++) for (let c = 0; c < 2; c++) for (let j = 0; j < each; j++, i++) {
    was[c * each + j] += q[i] | (q[all + i] << 8); // it goes round at 16 bits, so it is read again from there
    net[(k * each + j) * 2 + c] = was[c * each + j] * head.unit;
  }
  return { gw: head.gw, gh: head.gh, n: head.n, net };
}

/** Which of the two packings this browser can unpack: the small one, the other one, or neither. */
export async function reelKind(): Promise<'av1' | 'avc' | null> {
  if (typeof VideoDecoder === 'undefined') return null;
  for (const [kind, codec] of [['av1', 'av01.0.08M.08'], ['avc', 'avc1.640028']] as const) {
    // the small one only where a chip unpacks it, or where there is a computer's processor to do it
    for (const hardwareAcceleration of (kind === 'av1' && navigator.maxTouchPoints > 0 ? ['prefer-hardware'] : ['no-preference']) as HardwareAcceleration[]) {
      try { if ((await VideoDecoder.isConfigSupported({ codec, codedWidth: 864, codedHeight: 1080, hardwareAcceleration })).supported) return kind; } catch { /* the next one */ }
    }
  }
  return null;
}

const open = async (get: () => Promise<Response>) => {
  const r = await get();
  if (!r.ok || !r.body) throw new Error('The film is not there');
  return r.body.getReader();
};

export class Reel {
  /** How many pictures there are, and their size. One that goes round has no end. */
  readonly n: number; readonly w: number; readonly h: number;
  private all: number; // so many are in the file
  private kept: number; private ahead: number;
  private at: number[] = [0];
  private slots: { t: WebGLTexture; i: number }[] = [];
  private decoder: VideoDecoder | null = null;
  private next = -1; private out = -1; // the picture the decoder is given next, and the last one it gave back
  private fed = 0; // and when it was last given one
  private want = 0; private dir = 1; // the picture the story is at, and which way it goes
  private arrows: Arrows | null = null; private net: WebGLTexture | null = null; private of = -1; // the pair whose arrows are in the texture
  private waiting: (() => void)[] = [];
  /** It has stopped working, and pictures have to stand in for it. */
  broken = false;
  /** Called when something has arrived that the screen may be waiting for. */
  arrived: () => void = () => undefined;
  /** So many pictures have come over the line. Further than this the story can't go yet. */
  here = 0;
  /** All of it is here. */
  get whole() { return this.here >= this.all; }
  private data: Uint8Array; private got = 0;

  private constructor(private gl: WebGL2RenderingContext, private head: Head, private later: (() => Promise<Response>) | null, how: How) {
    this.all = head.sizes.length; this.n = how.round ? Infinity : this.all; this.kept = how.kept ?? KEPT; this.ahead = Math.min(AHEAD, this.kept - 4); this.w = head.w; this.h = head.h;
    head.sizes.forEach((s, i) => this.at.push(this.at[i] + s));
    this.data = new Uint8Array(this.at[this.all]);
    for (let k = 0; k < this.kept; k++) {
      const t = gl.createTexture() as WebGLTexture;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, head.w, head.h);
      for (const [p, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
      this.slots.push({ t, i: -1 });
    }
  }

  /** Resolves when the first picture is there; the others come after it. `later` fetches the second file, once the story is on its way to it; `move` the arrows, without which two pictures are only laid over one another. */
  static async load(gl: WebGL2RenderingContext, first: () => Promise<Response>, later: (() => Promise<Response>) | null, move?: () => Promise<Response>, how: How = {}): Promise<Reel> {
    const from = await open(first);
    let b = new Uint8Array(0), n = -1;
    while (n < 0 || b.length < n) {
      const { done, value } = await from.read();
      if (done) throw new Error('The film is cut short');
      const c = new Uint8Array(b.length + value.length); c.set(b); c.set(value, b.length); b = c;
      if (n < 0 && b.length >= 4) n = 4 + new DataView(b.buffer).getUint32(0, true);
    }
    const reel = new Reel(gl, JSON.parse(new TextDecoder().decode(b.subarray(4, n))) as Head, later, how);
    reel.take(b.subarray(n), 0);
    void reel.fill(first, n, 0, reel.head.cut, from, b.length);
    await reel.ready(0);
    reel.seen();
    if (move && typeof DecompressionStream !== 'undefined') void move().then((r) => (r.ok ? readArrows(r) : null)).then((a) => { if (a && a.n === (how.round ? reel.all : reel.all - 1) && !reel.broken) { reel.arrows = a; reel.arrived(); } }, () => undefined);
    return reel;
  }

  /** Whether it knows how things move between its pictures. */
  get slides() { return this.arrows !== null; }
  /** How far things go from the picture at x to the next, on the whole, in widths of the picture. */
  speed(x: number): number {
    const a = this.arrows;
    if (!a) return 1;
    const i = Math.max(0, Math.min(this.n - 2, Math.floor(x))) % a.n;
    if (this.sped[i] === undefined) {
      const each = a.gw * a.gh * 2;
      let sum = 0;
      for (let j = i * each; j < (i + 1) * each; j += 2) sum += Math.hypot(a.net[j], (a.net[j + 1] * this.h) / this.w);
      this.sped[i] = (sum * 2) / each;
    }
    return this.sped[i];
  }
  private sped: number[] = [];
  /** The arrows from picture i to the next. Null where there are none. */
  private along(i: number): WebGLTexture | null {
    const { gl, arrows: a } = this;
    if (!a || i < 0 || (i >= a.n && this.n !== Infinity)) return null;
    i %= a.n;
    if (!this.net) {
      this.net = gl.createTexture() as WebGLTexture;
      gl.bindTexture(gl.TEXTURE_2D, this.net);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG16F, a.gw, a.gh);
      for (const [p, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
    }
    if (this.of !== i) {
      const each = a.gw * a.gh * 2;
      gl.bindTexture(gl.TEXTURE_2D, this.net);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, a.gw, a.gh, gl.RG, gl.FLOAT, a.net.subarray(i * each, (i + 1) * each));
      this.of = i;
    }
    return this.net;
  }

  /** What has come over the line: bytes for this place in the data. */
  private take(c: Uint8Array, at: number) {
    if (at > this.got || at + c.length <= this.got) return;
    c = c.subarray(0, this.data.length - at);
    this.data.set(c, at); this.got = at + c.length;
    while (this.here < this.all && this.at[this.here + 1] <= this.got) this.here++;
  }
  /** Brings a file in, and asks for it again when the line breaks off. Its data begins `skip` bytes into it, belongs at `base`, and goes as far as picture `upto`. */
  private async fill(get: () => Promise<Response>, skip: number, base: number, upto: number, from?: ReadableStreamDefaultReader<Uint8Array>, at = 0) {
    for (let k = 0; k < 6 && this.here < upto && !this.broken; k++) {
      try {
        if (!from) { from = await open(get); at = 0; }
        while (this.here < upto && !this.broken) {
          const { done, value } = await from.read();
          if (done) break;
          const head = Math.max(0, skip - at);
          if (head < value.length) this.take(value.subarray(head), base + at + head - skip);
          at += value.length; this.arrived();
        }
      } catch { /* once more */ }
      from = undefined;
      if (this.here < upto) await new Promise((r) => setTimeout(r, 700 * (k + 1)));
    }
  }

  private open() {
    if (this.decoder && this.decoder.state !== 'closed') this.decoder.close();
    const d = new VideoDecoder({
      output: (frame) => { if (d === this.decoder) this.keep(frame); else frame.close(); },
      error: () => { if (d !== this.decoder) return; if (this.tries++ < 3) { this.decoder = null; this.feed(); } else { this.broken = true; this.tell(); } },
    });
    d.configure(this.how());
    this.decoder = d;
  }
  private how(): VideoDecoderConfig { return { codec: this.head.codec, codedWidth: this.w, codedHeight: this.h, optimizeForLatency: true }; }
  private tries = 0;

  private keep(frame: VideoFrame) {
    const i = Math.round(frame.timestamp / 1000);
    this.out = Math.max(this.out, i); this.fed = performance.now();
    if (this.has(i)) { frame.close(); return; }
    if (this.direct) {
      try { this.put(i, frame); frame.close(); return; } catch { this.direct = false; } // a browser that can't take a picture straight out of its decoder gets it the long way round
    }
    createImageBitmap(frame).then((b) => { frame.close(); if (!this.broken) this.put(i, b); b.close(); }, () => frame.close());
  }
  private direct = true;
  private put(i: number, from: TexImageSource) {
    const { gl } = this;
    // the one furthest from where the story is makes room, and what lies behind it counts double
    const far = (j: number) => (j < 0 ? Infinity : (j - this.want) * this.dir < 0 ? Math.abs(j - this.want) * 2 : Math.abs(j - this.want));
    const slot = this.slots.reduce((a, b) => (far(b.i) > far(a.i) ? b : a));
    if (this.has(i) || far(slot.i) < far(i)) return;
    gl.bindTexture(gl.TEXTURE_2D, slot.t);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, from);
    slot.i = i; this.tries = 0;
    if (Math.abs(i - this.want) < 3) this.tell();
  }
  /** Whether picture 0 is really there, and not an empty one: there are phones that say yes to everything and then draw nothing. */
  private seen() {
    const { gl } = this, t = this.slots.find((s) => s.i === 0), f = gl.createFramebuffer(), p = new Uint8Array(64);
    if (!t) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0);
    gl.readPixels(this.w >> 1, this.h >> 1, 4, 4, gl.RGBA, gl.UNSIGNED_BYTE, p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f);
    if (!p.some((v, i) => i % 4 < 3 && v > 0)) throw new Error('The film comes out empty');
  }
  private tell() { this.waiting.splice(0).forEach((f) => f()); this.arrived(); }
  private has(i: number) { return this.slots.some((s) => s.i === i); }

  /** Gives the decoder what it needs for the picture that is wanted and a few more the way the story goes. */
  private feed() {
    if (this.broken) return;
    const { gop } = this.head, { all, ahead } = this, upto = this.here < all ? this.here : this.n, now = performance.now(), busy = now - this.fed < 400, back = this.dir < 0 && this.has(this.want);
    let missing = this.want, last = Math.min(upto - 1, this.want + (this.dir < 0 ? 1 : ahead));
    if (back) {
      // on the way back they only come in runs from one that needs no other, so the next run is asked for well before it is reached
      const first = Math.max(0, this.want - Math.max(ahead, this.kept - gop - 1));
      while (missing >= first && this.has(missing)) missing--;
      if (missing < first) return;
      last = missing;
    } else {
      while (missing <= last && this.has(missing)) missing++;
      if (missing > last) return;
    }
    if (missing > this.out && missing < this.next && busy) return; // it is on its way
    if (back && this.out < this.next - 1 && busy) return; // one run after the other
    // on from where it is, if that is near; otherwise afresh from the last picture that needs no other
    if (!this.decoder || this.decoder.state === 'closed' || this.next < 0 || missing < this.next || missing - this.next >= gop) {
      if (!this.decoder || this.decoder.state === 'closed') this.open();
      else if (this.next >= 0 && this.out < this.next - 1) { this.decoder.reset(); this.decoder.configure(this.how()); } // one that has given back everything can go straight on: on a phone it takes a while to set up anew
      this.next = missing - (missing % gop); this.out = this.next - 1;
    }
    const d = this.decoder as VideoDecoder;
    this.fed = now;
    while (this.next <= last) {
      const i = this.next++;
      d.decode(new EncodedVideoChunk({ type: i % gop ? 'delta' : 'key', timestamp: i * 1000, data: this.data.subarray(this.at[i % all], this.at[(i % all) + 1]) }));
    }
    if (!back && last < this.n - 1) return;
    // a decoder may hold on to its last pictures until it hears that there are no more, and after that it starts afresh
    const end = this.next;
    d.flush().catch(() => undefined).then(() => { if (d === this.decoder && this.next === end) { this.next = -1; this.out = -1; } });
  }

  /**
   * The two pictures around place x (0 is the first, n - 1 the last), how far it is from the one to the other, and the arrows
   * along which everything goes from the one to the other. What hasn't arrived is stood in for by the nearest.
   */
  look(x: number): { a: WebGLTexture; b: WebGLTexture; k: number; off: number; net: WebGLTexture | null } {
    const at = Math.max(0, Math.min(this.n - 1, x)), i = Math.floor(at);
    if (i !== this.want) this.dir = i < this.want ? -1 : 1;
    this.want = i; this.feed();
    if (this.later && i > this.head.cut * 0.04 && this.here >= this.head.cut) { void this.fill(this.later, 0, this.at[this.head.cut], this.all); this.later = null; }
    const near = (j: number) => this.slots.reduce((p, q) => (q.i >= 0 && Math.abs(q.i - j) < Math.abs((p.i < 0 ? -1e6 : p.i) - j) ? q : p));
    const p = near(i), both = p.i === i && this.has(i + 1), q = both ? near(i + 1) : p;
    return { a: p.t, b: q.t, k: at - i, off: Math.abs(p.i - i), net: both ? this.along(i) : null };
  }

  /** From `from` towards x, as far as the pictures are here without a gap. Further away than they could be, the film starts afresh there. */
  upTo(from: number, x: number): number {
    const a = Math.max(0, Math.min(this.n - 1, Math.floor(from)));
    if (Math.abs(x - from) > this.kept * 1.5 || !this.has(a)) return x;
    const up = x > from, to = up ? Math.ceil(x) : Math.floor(x);
    let j = a;
    while (j !== to && this.has(j + (up ? 1 : -1))) j += up ? 1 : -1;
    return up ? Math.max(from, Math.min(x, j)) : Math.min(from, Math.max(x, j));
  }

  /** Resolves when picture i is there. */
  async ready(i: number) {
    this.want = Math.max(0, Math.min(this.n - 1, Math.round(i)));
    for (let k = 0; k < 400 && !this.has(this.want); k++) {
      if (this.broken) throw new Error('This browser cannot unpack the film');
      this.feed();
      await new Promise<void>((r) => { this.waiting.push(r); setTimeout(r, 60); });
    }
    if (!this.has(this.want)) throw new Error('The film does not come');
  }

  dispose() { if (this.decoder && this.decoder.state !== 'closed') this.decoder.close(); this.decoder = null; this.broken = true; }
}

// The homepage, drawn live. The pieces stand in an inch of still water in the evening sun, and a finger turns the ring
// they stand in. Scrolling plays a rendered film that begins exactly where the ring stands: the camera goes up to the ship
// board, the board gives way to the ship, and she sails off into the mist. It clears over the ring again. The film, the
// light on every piece, the water and the sky are all rendered in Blender (web-3d/studio in mozartlaser-work).

import { BOARD } from './board-side';
import { FilmPlate, looks, type Frame } from './film-plate';
import { FILM_FS, FULL_VS } from './film-shaders';
import { draw, finish, mesh, program, texture, type Mesh, type Program, type Use } from './gl';
import data from './home.json';
import type { fetchHome } from './home-files';
import * as S from './home-shaders';
import { FILM, type Piece } from './home-story';
import { clamp, cross, dot, ease, mix, norm, smooth, sub, type V3 } from './math';
import { Reel } from './reel';
import type { Box, Input, Layout, Scene, Turn } from './stage-engine';
import { sheet, Waves } from './waves';

/** Where the camera is and what it looks at, how long the lens is for a picture 36 mm high, and how far the picture is shifted up, in its own heights. */
type Eye = { at: V3; to: V3; lens: number; shift: number };
/** The camera's way at the start of the film, one place for each of its pictures, so the ring can set off before the film has arrived. */
const WAY: Eye[] = data.way.map((v) => ({ at: [v[0], v[1], v[2]], to: [v[3], v[4], v[5]], lens: v[6], shift: v[7] }));
/** And at its end: how the ring comes to rest again as the mist clears, as back() in scenes/home.py has it. */
const comesBack = (t: number): Eye => {
  const e = 1 - (1 - t) ** 2.2, x = 4.6 * (1 - e);
  return { at: [x, mix(-52, -40, e), mix(4.6, 3.4, e)], to: [x * 0.4, 0, mix(4.6, 3.4, e)], lens: 58, shift: mix(0.075, 0.1, e) };
};
/** How many pictures the story counts with. A film can have fewer, and then each of them stands for more than one. */
const ALL = data.level.length;
/** The part of the picture's height that the first screen shows, as CROP in scenes/home.py. */
const CROP = [0.16, 0.9];
/** From which to which of the story's pictures the ship is at sea, and never stands quite still. */
const SAILS = [122, 222];
const TURN = Math.PI * 2;
type Spot = { x: number; y: number; r: number; z: number };

export class HomeScene implements Scene {
  private progs: { piece: Program; water: Program };
  private tex!: Record<'atlas' | 'water', WebGLTexture>;
  private solids!: Mesh[];
  private waves: Waves;
  private plate: FilmPlate;
  private film: Reel | null = null; // there once `more` is done
  private into = 0; // how far the film has taken over from the ring
  private mirror: WebGLTexture | null = null; private deep: WebGLRenderbuffer | null = null; private size = [0, 0];
  private stir = 0; private was = 0; // how much the ring is turning, for the rings on the water
  private layout!: Layout;
  private clock = 0;
  private spots: Spot[] = []; // where each piece was last drawn, for a tap

  /** `ring`: the pieces, from the front round. The first is the ship board. Resolves when the pieces can stand on the water. */
  static async load(gl: WebGL2RenderingContext, files: ReturnType<typeof fetchHome>, turn: Turn, ring: Piece[]): Promise<HomeScene> {
    const scene = new HomeScene(gl, ring, files); // the driver starts on the programs while the pictures arrive
    scene.solids = ring.map((p) => scene.solid(p));
    scene.waves.build();
    await turn();
    const { atlas, water } = await files.first;
    await turn();
    const a = texture(gl, atlas, gl.SRGB8_ALPHA8, gl.RGBA);
    await turn();
    scene.tex = { atlas: a, water: texture(gl, water, gl.RGBA8, gl.RGBA) };
    await turn();
    await scene.linked([scene.progs.piece, scene.progs.water, scene.waves.prog, scene.plate.prog], turn);
    return scene;
  }

  /** How far the story can go: to where the ring can follow by itself while the film is on its way, and then as far as the film is here. */
  get until(): number | undefined { const f = this.film; return !f ? (WAY.length - 2) / FILM.pace : f.here < f.n ? Math.max(0.1, ((f.here - 2) * ALL) / f.n / FILM.pace) : undefined; }
  set until(_: number | undefined) { /* the page lifts it once `more` is done, and then it goes by the film */ }

  /** The film. */
  async more() { this.film = await Reel.load(this.gl, this.files.film, this.files.rest, this.files.move); }
  async reach(s: number) {
    const f = this.film, at = f ? (Math.min(s * FILM.pace, ALL - 1) * (f.n - 1)) / (ALL - 1) : 0;
    if (f) { f.look(at); await f.ready(at); this.plate.jump(); }
  }

  /** Waits for the driver to be done with these, without holding up the page meanwhile. */
  private async linked(every: Program[], turn: Turn) {
    const { gl } = this, done = gl.getExtension('KHR_parallel_shader_compile')?.COMPLETION_STATUS_KHR;
    if (done) {
      for (let i = 0; i < 300 && !every.every((p) => gl.getProgramParameter(p.p, done)); i++) await new Promise((r) => setTimeout(r, 16));
    }
    for (const p of every) { finish(gl, p); await turn(); }
  }

  private constructor(private gl: WebGL2RenderingContext, private ring: Piece[], private files: ReturnType<typeof fetchHome>) {
    const use = (p: Program) => this.use(p);
    this.progs = { piece: program(gl, S.PIECE_VS, S.PIECE_FS), water: program(gl, FULL_VS, S.WATER_FS) };
    this.waves = new Waves(gl, use); this.plate = new FilmPlate(gl, use, FILM_FS);
  }

  /** A piece cut to its outline: face, back and edge. A cutting board's edge goes straight down only so far (`lip`), and then in under it. */
  private solid({ w, h, thick: t, corner }: Piece): Mesh {
    const { thick, lip, under } = t ? { thick: t, lip: t, under: 0 } : BOARD;
    const R = Math.min(corner, w / 2, h / 2), K = R > 0.9 ? 18 : 6, ring: [number, number, number, number][] = [];
    [[w / 2 - R, h / 2 - R], [-w / 2 + R, h / 2 - R], [-w / 2 + R, -h / 2 + R], [w / 2 - R, -h / 2 + R]].forEach(([cx, cy], q) => {
      for (let k = 0; k <= K; k++) { const a = ((q + k / K) * Math.PI) / 2; ring.push([cx + R * Math.cos(a), cy + R * Math.sin(a), Math.cos(a), Math.sin(a)]); }
    });
    const pos: number[] = [], nor: number[] = [], ix: number[] = [], n = ring.length;
    const flat = (z: number, up: number, less: number) => {
      const c = pos.length / 3;
      pos.push(0, 0, z); nor.push(0, 0, up);
      ring.forEach(([x, y]) => { pos.push(x * (1 - (2 * less) / w), y * (1 - (2 * less) / h), z); nor.push(0, 0, up); });
      for (let i = 0; i < n; i++) ix.push(c, c + 1 + i, c + 1 + ((i + 1) % n));
    };
    flat(0, 1, 0); flat(-thick, -1, under);
    const band = (from: number, to: number, less: number) => {
      const c = pos.length / 3, l = Math.hypot(from - to, less), out = (from - to) / l, down = -less / l;
      ring.forEach(([x, y, u, v]) => { pos.push(x, y, from, x * (1 - (2 * less) / w), y * (1 - (2 * less) / h), to); nor.push(u * out, v * out, down, u * out, v * out, down); });
      for (let i = 0; i < n; i++) { const a = c + i * 2, b = c + ((i + 1) % n) * 2; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    };
    band(0, -lip, 0);
    if (under) band(-lip, -thick, under);
    return mesh(this.gl, [[0, 3, new Float32Array(pos)], [1, 3, new Float32Array(nor)]], new Uint16Array(ix));
  }

  // ------------------------------------------------------------ staging

  resize(canvas: HTMLCanvasElement, layout: Layout, dpr: number) {
    this.layout = layout;
    const w = Math.round(layout.w * dpr), h = Math.round(layout.h * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  finish() { this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, new Uint8Array(4)); }

  /** Which piece is at this place on the stage, if any. */
  pick(x: number, y: number): number {
    let best = -1, z = Infinity;
    this.spots.forEach((p, i) => { if (Math.hypot(p.x - x, p.y - y) < p.r && p.z < z) { best = i; z = p.z; } });
    return best;
  }

  private use(p: Program): Use {
    const gl = this.gl, u = p.u;
    gl.useProgram(p.p);
    return {
      f: (k: string, ...v: number[]) => { const l = u[k]; if (!l) return; if (v.length === 1) gl.uniform1f(l, v[0]); else if (v.length === 2) gl.uniform2f(l, v[0], v[1]); else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]); else gl.uniform4f(l, v[0], v[1], v[2], v[3]); },
      m: (k: string, v: Float32Array) => { if (u[k]) gl.uniformMatrix4fv(u[k], false, v); },
      t: (k: string, unit: number, t: WebGLTexture) => { if (!u[k]) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[k], unit); },
    };
  }

  /** Where the picture lies on the stage: on the first screen, while the film plays, and at the end, with the name of a piece under it. */
  private rects(wide: boolean) {
    const { w, h, hero: H, room, last: E, air } = this.layout, span = CROP[1] - CROP[0], f = this.film, shape = f ? f.w / f.h : wide ? 16 / 9 : 0.8;
    const lay = (tall: number, y: number): Box => ({ x: w / 2 - (tall * shape) / 2, y, w: tall * shape, h: tall });
    const a = H.h / span, b0 = wide ? (h - air) / 0.89 : Math.min(room.h / 0.94, w * 1.52), c = wide ? E.h / span : Math.min(E.h / 0.74, w * 1.34);
    const b = Math.max(b0, Math.min((w * 1.03) / shape, b0 * 1.36)); // as wide as the stage, if that takes no more than a quarter off its height
    const first = lay(a, H.y - CROP[0] * a), film = lay(b, wide ? air - 0.035 * b0 - (b - b0) * 0.4 : air - 0.03 * b0 - (b - b0) * 0.4 + Math.max(0, room.h - b * 0.94) * 0.3), last = lay(c, E.y + (E.h - span * c) / 2 - CROP[0] * c);
    // from where to where it comes out of the page's colour, and goes back into it: never beyond where there is a picture
    const ends = (r: Box, top: number, foot: number, soft: number) => { const y0 = Math.max(r.y, top), y1 = Math.min(r.y + r.h, foot); return [y0, y0 + soft, y1 - soft, y1]; };
    return {
      first: { rect: first, ends: ends(first, H.y, H.y + H.h, H.h * 0.125) },
      film: { rect: film, ends: wide ? [air * 0.8, air * 1.25, h * 1.1, h * 1.2] : ends(film, air * 0.84, h, film.h * 0.1) },
      last: { rect: last, ends: ends(last, E.y, E.y + E.h, E.h * 0.14) },
    };
  }

  frame(s: number, dt: number, input: Input) {
    const gl = this.gl, L = this.layout, wide = L.w > 960 || L.w > L.h * 1.25, film = this.film, want = s * FILM.pace;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    this.clock += dt;
    const T = this.clock;

    // ---- the film is laid over the ring as soon as the page moves, and goes at the end as the mist clears
    // A quick scroll is ahead of the film for a moment. Then the ring waits for it, so that no piece is ever seen twice, a little apart
    const step = film ? (film.n - 1) / (ALL - 1) : 1, at = film ? this.plate.go(film, Math.min(want, ALL - 1) * step, dt, want > SAILS[0] && want < SAILS[1]) / step : want;
    const x = film && this.into > 0 && at < ALL - 1.01 ? at : want, go = film && s > 0.012 ? 1 : 0, back = x - FILM.back;
    this.into = dt > 0 ? clamp(this.into + Math.sign(go - this.into) * (dt / 0.32)) : go;
    if (film && s > 0.4) this.into = 1;
    const shown = film ? smooth(0, 1, this.into) * (1 - smooth(FILM.ring[0], FILM.ring[1], x)) : 0;

    const R = this.rects(wide), F = R.film.rect;
    // on a wide screen the ship needs room under her: as the board opens, the film goes up until her waterline is clear of the bar, and comes down again as the camera does
    if (wide) F.y -= Math.max(0, F.y + F.h * 0.885 - (L.room.y + L.room.h)) * smooth(1.5, 1.95, s) * (1 - smooth(2, 2.8, s));
    const came = ease(s / 0.5), rest = smooth(4.42, FILM.end - 0.1, s);
    const lie = (f: (o: typeof R.first) => number) => mix(mix(f(R.first), f(R.film), came), f(R.last), rest);
    const rect: Box = { x: lie((o) => o.rect.x), y: lie((o) => o.rect.y), w: lie((o) => o.rect.w), h: lie((o) => o.rect.h) };
    const soft = L.w * 0.05, full = R.film.rect.w >= L.w, eye = back > 0 ? comesBack(clamp(back / 83)) : WAY[Math.min(WAY.length - 1, Math.floor(x))], next = back > 0 ? eye : WAY[Math.min(WAY.length - 1, Math.floor(x) + 1)], k = x - Math.floor(x);
    const cam: Eye = { at: eye.at.map((v, i) => mix(v, next.at[i], k)) as V3, to: eye.to.map((v, i) => mix(v, next.to[i], k)) as V3, lens: mix(eye.lens, next.lens, k), shift: mix(eye.shift, next.shift, k) };
    const rise = (cam.to[2] - cam.at[2]) / Math.hypot(cam.to[0] - cam.at[0], cam.to[1] - cam.at[1]);
    const o: Frame = {
      w: L.w, h: L.h, dpr: gl.drawingBufferWidth / L.w, paper: L.paper, night: L.paper[1] < 0.4, rect, horizon: 0.5 + cam.shift + (cam.lens / 36) * rise,
      ends: [0, 1, 2, 3].map((i) => lie((q) => q.ends[i])) as Frame['ends'],
      sides: full ? [-9, L.w + 9, 1] : [mix(-soft, R.film.rect.x, came * (1 - rest)), mix(L.w + soft, L.w - R.film.rect.x, came * (1 - rest)), soft],
    };
    const narrow = rect.w < L.w * 1.17 && ((came < 1 && s < 0.5) || rest > 0); // on its way from the first screen and to the last one it is not as wide as the stage, so the ring goes on beside it
    if (shown < 1 || narrow) this.pieces(o, cam, T, dt, input, wide);
    if (film && shown > 0) {
      const level = film.w > film.h ? data.levelWide : data.level, i = Math.max(0, Math.min(ALL - 1, at));
      this.plate.frame({ ...o, horizon: mix(level[Math.floor(i)], level[Math.ceil(i)], i - Math.floor(i)) }, film, at * step, shown, narrow);
    }
    gl.bindVertexArray(null);
  }

  /** The ring in the water, seen from `cam`. */
  private pieces(o: Frame, cam: Eye, T: number, dt: number, input: Input, wide: boolean) {
    const gl = this.gl, { ring, waves } = this, step = TURN / ring.length, f = (o.rect.h * cam.lens) / 36, mid = [o.rect.x + o.rect.w / 2, o.rect.y + o.rect.h * (0.5 + cam.shift)];
    // ---- the camera
    const A = norm(sub(cam.to, cam.at)), R = norm(cross(A, [0, 0, 1])), U = cross(R, A), near = 1, end = 300, VP = new Float32Array(16);
    const row = (i: number, v: V3, by: number, off: number) => { const d = dot(v, cam.at), a = dot(A, cam.at); for (let j = 0; j < 3; j++) VP[j * 4 + i] = v[j] * by + A[j] * off; VP[12 + i] = -d * by - a * off; };
    row(0, R, (2 * f) / o.w, (2 * mid[0]) / o.w - 1); row(1, U, (2 * f) / o.h, 1 - (2 * mid[1]) / o.h); row(3, A, 1, 0);
    for (let j = 0; j < 3; j++) VP[j * 4 + 2] = (A[j] * (end + near)) / (end - near);
    VP[14] = (-dot(A, cam.at) * (end + near) - 2 * end * near) / (end - near);

    // ---- where every piece stands. The one at the back is on both sides of the ring at once, so that it never jumps
    this.stir += (Math.min(1, Math.abs(input.dial - this.was) / Math.max(dt, 0.004)) - this.stir) * (1 - Math.exp(-dt * 3)); this.was = input.dial;
    const stands = ring.flatMap((piece, i) => {
      let th = (i * step + input.dial) % TURN;
      if (th > Math.PI) th -= TURN; if (th <= -Math.PI) th += TURN;
      return [th, th > 0 ? th - TURN : th + TURN].filter((a) => Math.abs(a) < Math.PI * 1.22).map((a) => {
        const sin = Math.sin(a), front = 1 - smooth(0, step * 0.8, Math.abs(a));
        const turn = ((-(sin > 0 ? 28 : 9) * sin - (i ? 0 : 9) + input.tiltY * 14 * front) * Math.PI) / 180;
        return { piece, i, a, x: wide ? 19 * a : 9.4 * a + 8 * sin, y: 66 * ((1 - Math.cos(a)) / 2) ** 1.5 - 6 * Math.max(0, sin), turn, sink: piece.set ? 0.2 : 0.28 };
      });
    }).map((p) => ({ ...p, away: dot(sub([p.x, p.y, 5], cam.at), A) })).filter((p) => p.away > 6).sort((p, q) => p.away - q.away);
    this.spots = [];
    for (const p of stands) {
      const v = sub([p.x, p.y, p.piece.h * p.piece.show * 0.5], cam.at), spot = { x: mid[0] + (dot(v, R) / p.away) * f, y: mid[1] - (dot(v, U) / p.away) * f, r: (Math.max(p.piece.w * (p.piece.set ? 1.8 : 1), p.piece.h) * p.piece.show * 0.5 * f) / p.away, z: p.away };
      if (!this.spots[p.i] || this.spots[p.i].z > p.away) this.spots[p.i] = spot;
    }
    const tell = (p: Program) => { const u = looks((q) => this.use(q), p, o); u.f('uEye', ...cam.at); return u; };
    const m = new Float32Array(16);
    const solids = (flip: boolean) => {
      const u = tell(this.progs.piece); u.t('uAtlas', 6, this.tex.atlas); u.m('uVP', VP); u.f('uFlip', flip ? 1 : 0);
      for (const { piece, i, x, y, turn, sink, away } of stands) {
        const { w, h, show: k, thick = BOARD.thick } = piece, c = Math.cos(turn), s = Math.sin(turn), { faces, by } = piece.set ?? { faces: [piece.slug], by: 0 }, last = faces.length - 1;
        u.f('uSize', w, h); u.f('uChar', piece.char); u.f('uBlur', clamp((away - 41) / 22) * 1.3 - 0.4); // a shade crisper than the chip would pick, and out of focus far off as in the film
        faces.forEach((name, n) => { // a set stands in a row, each a little over the one before it
          u.f('uCell', ...(data.cells as Record<string, number[]>)[name]);
          const a = (n - last / 2) * w * k * by, b = last ? -n * thick * k * 1.06 : 0;
          // the face's own axes in the scene: across it, up it, and out of it
          m.set([c * k, s * k, 0, 0, 0, 0, k, 0, s * k, -c * k, 0, 0, x + a * c - b * s, y + a * s + b * c, (h * k) / 2 - sink, 1]);
          u.m('uM', m); draw(gl, this.solids[i]);
        });
      }
    };

    // ---- what the water mirrors: the pieces upside down, in a picture half as sharp as the stage
    waves.run(T);
    const w = Math.max(2, gl.drawingBufferWidth >> 1), h = Math.max(2, gl.drawingBufferHeight >> 1);
    if (this.size[0] !== w || this.size[1] !== h) {
      gl.deleteTexture(this.mirror); gl.deleteRenderbuffer(this.deep);
      this.mirror = sheet(gl, w, h, gl.RGBA8, false); this.size = [w, h];
      this.deep = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.deep); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    }
    waves.onto(this.mirror as WebGLTexture, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.deep);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.clearColor(0, 0, 0, 1);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); solids(true); gl.disable(gl.DEPTH_TEST);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
    waves.done(this.mirror as WebGLTexture);

    // ---- the water and the sky, and the pieces in it
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.clear(gl.DEPTH_BUFFER_BIT);
    const at = new Float32Array(S.FEET * 4), stir = new Float32Array(S.FEET), u = tell(this.progs.water), { uFeet, uStir } = this.progs.water.u;
    stands.slice(0, S.FEET).forEach((p, i) => {
      const half = (p.piece.w * p.piece.show * (1 + (p.piece.set ? (p.piece.set.faces.length - 1) * p.piece.set.by : 0))) / 2 - (p.piece.corner >= p.piece.w / 2 ? 0.34 * p.piece.w * p.piece.show : 0), c = Math.cos(p.turn) * half, s = Math.sin(p.turn) * half;
      at.set([p.x - c, p.y - s, p.x + c, p.y + s], i * 4); stir[i] = 0.01 + this.stir * 0.09;
    });
    u.f('uRight', ...R); u.f('uUp', ...U); u.f('uAhead', ...A); u.f('uCam', f, mid[0], mid[1]); u.f('uT', T);
    if (uFeet) gl.uniform4fv(uFeet, at); if (uStir) gl.uniform1fv(uStir, stir);
    u.t('uPlate', 2, this.tex.water); u.t('uChop', 3, waves.chop); u.t('uRipple', 4, waves.ripple); u.t('uMirror', 5, this.mirror as WebGLTexture);
    draw(gl, waves.quad);
    gl.enable(gl.DEPTH_TEST); solids(false); gl.disable(gl.DEPTH_TEST);
  }

  dispose() { this.film?.dispose(); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

// The Adventurer's Bookmark, drawn live: it lifts out of the real photograph it
// is lying in, the laser draws it, its map rises into hills, and it goes back
// into the book. `s` is how far the visitor has scrolled, in screens.

import { BEATS } from './beats';
import data from './adventurers-bookmark.json';
import { dataTexture, draw, finish, mesh, program, texture, type Mesh, type Program } from './gl';
import {
  add, axis, clamp, cross, curve, dot, ease, euler, len, lookAt, mix, mix3, mixPose, mul, norm,
  poseMatrix, qconj, qmul, qrot, smooth, sub, type Pose, type Q4, type V3,
} from './math';
import * as S from './shaders';

const BASE = '/three-d/adventurers-bookmark';
/** How far down the photograph's top edge dissolves on a phone. The same in the stylesheet (.stage__photo img). */
const SOFT = 36;
const THICK = 0.072; // inches, matched to the photographs
const E = 4.75 / 2;

export type Layout = {
  w: number;
  h: number;
  /** The photograph's box on the stage, css pixels. */
  photo: { x: number; y: number; w: number; h: number };
  /** Where the photograph lies at the end, when the stage is all picture. */
  close: { x: number; y: number; w: number; h: number };
  /** Room left for the bookmark on the first screen, and in the story, clear of the line of words. */
  hero: { x: number; y: number; w: number; h: number };
  room: { x: number; y: number; w: number; h: number };
  /** The camera's focal length for the story, in css pixels. */
  lens: number;
  /** How far down the line of words reaches. Whatever fills the screen dissolves before it. */
  air: number;
  paper: V3;
};

export type Input = { yaw: number; pitch: number; tiltX: number; tiltY: number; lift: number };

const N_CORD = 9;
const N_TAIL = 8;
const SEG = 0.15;
const TAIL = 2.05 / N_TAIL;

type Picture = ImageBitmap | HTMLImageElement;

/** Fetched and unpacked away from the page's own thread, so scrolling and taps stay free meanwhile. */
const picture = async (src: string): Promise<Picture> => {
  try {
    const got = await fetch(src, { cache: 'force-cache' });
    if (got.ok) return await createImageBitmap(await got.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  } catch { /* an older browser: the ordinary way below */ }
  const i = new Image();
  i.src = src;
  await i.decode();
  return i;
};

const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export const hex = (h: string): V3 =>
  [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255)) as V3;

const DARK_A = hex('#3a2a1c');
const DARK_B = hex('#120d09');
const HORIZON = hex('#f0d2a4');
const MID = hex('#c08a78');
const ZENITH = hex('#22304f');

export class BookmarkScene {
  private gl: WebGL2RenderingContext;
  private progs: Record<'plate' | 'wood' | 'edge' | 'cord' | 'tassel' | 'tree' | 'sprite', Program>;
  private tex!: Record<'photo' | 'page' | 'wood' | 'lines' | 'time' | 'height' | 'sun', WebGLTexture>;
  private meshes!: { quad: Mesh; face: Mesh; edge: Mesh; ring: Mesh; cord: Mesh; neck: Mesh; tail: Mesh; trees: Mesh; marks: Mesh };
  private layout!: Layout;
  private dpr = 1;
  private P = new Float32Array(16);
  private M = new Float32Array(16);
  private chain: V3[] = [];
  private pathSmooth: V3[];
  private clock = 0;
  private marks = new Float32Array(48 * 8);

  static async load(canvas: HTMLCanvasElement, photo: HTMLImageElement, rest: () => Promise<void>): Promise<BookmarkScene> {
    const gl = canvas.getContext('webgl2', {
      alpha: false, antialias: true, depth: true, stencil: false,
      powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true,
    });
    if (!gl) throw new Error('No WebGL 2');
    if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4200) throw new Error('The drawing is taller than this phone can hold');
    // Drawing by processor instead of graphics chip would be a slideshow: say no before fetching anything.
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const chip = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(chip)) throw new Error('No graphics chip');
    const scene = new BookmarkScene(gl);
    const [wood, lines, order, page, book] = await Promise.all([
      ...['wood', 'lines', 'order', 'page'].map((n) => picture(`${BASE}/${n}.webp`)),
      picture(photo.currentSrc || photo.src),
    ]);
    // `rest` waits until nobody is scrolling, so none of these steps can make the page stutter.
    await rest();
    scene.tex = {} as typeof scene.tex;
    scene.tex.wood = texture(gl, wood, gl.SRGB8_ALPHA8, gl.RGBA);
    await rest();
    scene.tex.lines = texture(gl, lines, gl.R8, gl.RED);
    await rest();
    scene.tex.page = texture(gl, page, gl.RGBA8, gl.RGBA, false);
    await rest();
    scene.tex.photo = texture(gl, book, gl.RGBA8, gl.RGBA);
    await rest();
    await scene.unpack(order, rest);
    await rest();
    scene.build();
    await rest();
    // Let the driver compile in the background where it can; asking too soon would hold up the page.
    const done = gl.getExtension('KHR_parallel_shader_compile')?.COMPLETION_STATUS_KHR;
    if (done) {
      for (let i = 0; i < 200 && !Object.values(scene.progs).every((p) => gl.getProgramParameter(p.p, done)); i++) await new Promise((r) => setTimeout(r, 25));
    }
    for (const p of Object.values(scene.progs)) { finish(gl, p); await rest(); }
    return scene;
  }

  private constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.progs = {
      plate: program(gl, S.PLATE_VS, S.PLATE_FS),
      wood: program(gl, S.WOOD_VS, S.WOOD_FS),
      edge: program(gl, S.EDGE_VS, S.EDGE_FS),
      cord: program(gl, S.CORD_VS, S.CORD_FS),
      tassel: program(gl, S.TASSEL_VS, S.TASSEL_FS),
      tree: program(gl, S.TREE_VS, S.TREE_FS),
      sprite: program(gl, S.SPRITE_VS, S.SPRITE_FS),
    };
    // The camera follows a calmer line than the laser does.
    const raw = data.path as [number, number][];
    this.pathSmooth = raw.map((_, i) => {
      let x = 0, y = 0, w = 0;
      for (let k = -16; k <= 16; k++) {
        const p = raw[clamp(i + k, 0, raw.length - 1)];
        const g = Math.exp(-(k * k) / 90);
        x += p[0] * g; y += p[1] * g; w += g;
      }
      return [x / w, y / w, 0];
    });
  }

  /** One picture carries three maps side by side: the laser's order, the hills, the sunlight on them. */
  private async unpack(order: Picture, rest: () => Promise<void>) {
    const gl = this.gl;
    const w = order.width / 3, h = order.height;
    const c = document.createElement('canvas');
    c.width = w * 3; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
    x.drawImage(order, 0, 0);
    await rest();
    const px = x.getImageData(0, 0, w * 3, h).data;
    // A band of rows at a time, with a turn for the page in between.
    const rows = async (each: (j: number) => void) => {
      for (let j = 0; j < h; j++) { each(j); if (j % 300 === 299) await rest(); }
    };
    const pick = async (k: number) => {
      const out = new Uint8Array(w * h);
      await rows((j) => { for (let i = 0, o = j * w, q = (j * w * 3 + k * w) * 4; i < w; i++, o++, q += 4) out[o] = px[q]; });
      return out;
    };
    this.tex.time = dataTexture(gl, w, h, await pick(0));
    this.tex.sun = dataTexture(gl, w, h, await pick(2), true);
    // Eight bits step; a light blur in floating point turns the steps back into slopes.
    let a = Float32Array.from(await pick(1));
    for (let i = 0; i < a.length; i++) a[i] *= data.rise / 255;
    for (let pass = 0; pass < 2; pass++) {
      const from = a, b = new Float32Array(a.length);
      await rows((j) => {
        const u = j ? j - 1 : 0, d = j < h - 1 ? j + 1 : j;
        for (let i = 0; i < w; i++) {
          const l = i ? i - 1 : 0, r = i < w - 1 ? i + 1 : i;
          b[j * w + i] = (from[j * w + i] * 4 + (from[j * w + l] + from[j * w + r] + from[u * w + i] + from[d * w + i]) * 2 +
            from[u * w + l] + from[u * w + r] + from[d * w + l] + from[d * w + r]) / 16;
        }
      });
      a = b;
    }
    this.tex.height = dataTexture(gl, w, h, a);
  }

  private build() {
    const gl = this.gl;
    const quad = mesh(gl, [[0, 2, new Float32Array([-1, -1, 3, -1, -1, 3])]], new Uint16Array([0, 1, 2]));

    const nx = 84, ny = 318, xy = new Float32Array((nx + 1) * (ny + 1) * 2), idx = new Uint32Array(nx * ny * 6);
    for (let j = 0, o = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      xy[o++] = (i / nx - 0.5) * 1.256; xy[o++] = (j / ny - 0.5) * 4.756;
    }
    for (let j = 0, o = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.set([a, b, c, b, d, c], o); o += 6;
    }
    const face = mesh(gl, [[0, 2, xy]], idx);

    // The cut edge: once round the outside, once round the hole.
    const ep: number[] = [], en: number[] = [], ei: number[] = [];
    const loop = (pts: [number, number, number, number][]) => {
      const base = ep.length / 3;
      pts.forEach(([x, y, u, v]) => { ep.push(x, y, 0, x, y, -THICK); en.push(u, v, 0, u, v, 0); });
      pts.forEach((_, i) => { const a = base + i * 2, b = base + ((i + 1) % pts.length) * 2; ei.push(a, a + 1, b, b, a + 1, b + 1); });
    };
    const out: [number, number, number, number][] = [];
    const R = 0.17;
    [[0.625 - R, E - R, 0], [-0.625 + R, E - R, 1], [-0.625 + R, -E + R, 2], [0.625 - R, -E + R, 3]].forEach(([cx, cy, q]) => {
      for (let k = 0; k <= 10; k++) { const a = (q + k / 10) * Math.PI / 2; out.push([cx + R * Math.cos(a), cy + R * Math.sin(a), Math.cos(a), Math.sin(a)]); }
    });
    loop(out);
    loop(Array.from({ length: 24 }, (_, i) => { const a = -(i / 24) * Math.PI * 2; return [0.066 * Math.cos(a), 2.215 + 0.066 * Math.sin(a), -Math.cos(a), -Math.sin(a)]; }));
    const edge = mesh(gl, [[0, 3, new Float32Array(ep)], [1, 3, new Float32Array(en)]], new Uint16Array(ei));

    // The cord's ring through the hole, as it lies in the product photo.
    const hy = 2.215, z = -THICK;
    const half: V3[] = [[0, 0, z + 0.034], [0.019, 0, z + 0.058], [0.034, 0.008, 0.036], [0.092, 0.03, 0.044], [0.155, 0.085, 0.043], [0.188, 0.155, 0.042], [0.182, 0.215, 0.02], [0.128, 0.275, -0.02], [0.055, 0.305, -0.026]];
    const rp: V3[] = [...half, [0, 0.31, -0.028] as V3, ...half.slice(1).reverse().map(([x, y, w]): V3 => [-x, y, w])].map(([x, y, w]) => [x, hy + y, w]);
    const closed = [...rp, rp[0]];
    const ringPts = Array.from({ length: 73 }, (_, i) => curve(closed, (i / 72) * (closed.length - 1)));
    const ring = this.tube(73, 9, false);
    this.fillTube(ring, ringPts, () => 0.036, 9);
    const cord = this.tube(40, 9, true);
    const neck = this.tube(18, 10, true);

    const seed = (() => { let a = 7; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
    const NT = 250, NS = 13;
    const tv = new Float32Array((NS + 1) * 4), ti = new Uint16Array(NS * 6), tt = new Float32Array(NT * 4);
    for (let i = 0; i <= NS; i++) tv.set([-1, Math.pow(i / NS, 1.35), 1, Math.pow(i / NS, 1.35)], i * 4);
    for (let i = 0; i < NS; i++) ti.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6);
    for (let i = 0; i < NT; i++) tt.set([seed() * 6.283, Math.sqrt(0.08 + 0.92 * seed()), seed() * 2 - 1.4, seed()], i * 4);
    const tail = mesh(gl, [[0, 2, tv], [1, 4, tt, 1]], ti, NT);

    // A fir: four skirts, each a ragged star of branches that droops at the tips.
    const vp: number[] = [], vn: number[] = [], vi: number[] = [];
    [[0.02, 0.40, 0.46], [0.22, 0.32, 0.64], [0.42, 0.235, 0.82], [0.60, 0.15, 1.02]].forEach(([z0, r, z1], tier) => {
      const at = vp.length / 3, K = 14;
      for (let k = 0; k < K; k++) {
        const a = ((k + tier * 0.5) / K) * 6.2832, out = k % 2 ? 0.60 : 1 - 0.14 * ((k * 5 + tier * 3) % 4) / 3;
        vp.push(r * out * Math.cos(a), r * out * Math.sin(a), z0 + (k % 2 ? 0.07 : -0.03));
        vn.push(Math.cos(a), Math.sin(a), k % 2 ? 0.75 : 0.15);
      }
      vp.push(0, 0, z1); vn.push(0, 0, 1);
      for (let k = 0; k < K; k++) vi.push(at + k, at + ((k + 1) % K), at + K);
    });
    const at = new Float32Array(data.trees.length * 4);
    data.trees.forEach(([x, y], i) => at.set([x / 1000, y / 1000, 0.052 + 0.05 * seed(), seed() * 6.283], i * 4));
    const trees = mesh(gl, [[0, 3, new Float32Array(vp)], [1, 3, new Float32Array(vn)], [2, 4, at, 1]], new Uint16Array(vi), data.trees.length);

    const marks = mesh(gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])], [1, 4, new Float32Array(48 * 4), 1], [2, 4, new Float32Array(48 * 4), 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), 48, true);
    this.meshes = { quad, face, edge, ring, cord, neck, tail, trees, marks };
  }

  private tube(n: number, k: number, dynamic: boolean): Mesh {
    const idx = new Uint16Array((n - 1) * k * 6);
    for (let i = 0, o = 0; i < n - 1; i++) for (let j = 0; j < k; j++, o += 6) {
      const a = i * (k + 1) + j, b = a + 1, c = a + k + 1, d = c + 1;
      idx.set([a, b, c, b, d, c], o);
    }
    const v = n * (k + 1);
    return mesh(this.gl, [[0, 3, new Float32Array(v * 3)], [1, 3, new Float32Array(v * 3)], [2, 3, new Float32Array(v * 3)], [3, 2, new Float32Array(v * 2)]], idx, 0, dynamic);
  }

  private fillTube(m: Mesh, pts: V3[], radius: (t: number) => number, k: number) {
    const gl = this.gl, n = pts.length, v = n * (k + 1);
    const P = new Float32Array(v * 3), N = new Float32Array(v * 3), T = new Float32Array(v * 3), U = new Float32Array(v * 2);
    let side: V3 = [0, 0, 0], run = 0;
    for (let i = 0, o = 0; i < n; i++) {
      const t = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
      if (!i) side = norm(cross(t, Math.abs(t[2]) > 0.8 ? [1, 0, 0] : [0.2, 0.1, 1]));
      else { side = norm(sub(side, mul(t, dot(side, t)))); run += len(sub(pts[i], pts[i - 1])); }
      const up = cross(t, side), r = radius(i / (n - 1));
      for (let j = 0; j <= k; j++, o++) {
        const a = (j / k) * Math.PI * 2, d = add(mul(side, Math.cos(a)), mul(up, Math.sin(a)));
        P.set(add(pts[i], mul(d, r)), o * 3); N.set(d, o * 3); T.set(t, o * 3); U.set([run, j / k], o * 2);
      }
    }
    [P, N, T, U].forEach((d, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, m.buffers[i]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); });
  }

  // ------------------------------------------------------------ the tassel

  private anchor: V3 = [0.012, E + 0.24, 0.036];
  private swing: V3 = [0, -1, 0];
  private swingV: V3 = [0, 0, 0];
  private trail: V3 = [0, -1, 0];
  private trailV: V3 = [0, 0, 0];
  private hook: V3 | null = null;
  private hookV: V3 = [0, 0, 0];

  /**
   * The cord keeps the arc it has in the product photo, up from the ring and over the
   * left edge, and what hangs from it swings: one pendulum for the cord, a looser one
   * for the threads. `out` is how far it has come from behind the piece, where it lies
   * while the bookmark is in the book.
   */
  private rope(pose: Pose, dt: number, bench: number, out: number) {
    const q = pose.q, back = qconj(q);
    const hook = add(qrot(q, this.anchor), pose.p), step = Math.min(dt, 0.034);
    let push: V3 = [0, 0, 0];
    if (this.hook && step > 0) {
      const v = mul(sub(hook, this.hook), 1 / step), a = sub(v, this.hookV), l = len(a);
      this.hookV = add(this.hookV, mul(a, 0.35));
      push = mul(a, (-0.16 * (1 - bench) * Math.min(1, 6 / (l + 1e-6))));
    }
    this.hook = hook;
    const air: V3 = [0.035 * Math.sin(this.clock * 1.1), 0, 0.05 * Math.sin(this.clock * 0.83 + 1)];
    const rest = norm(mix3(add([-0.05, -1, -0.03], air), qrot(q, [-0.97, -0.22, 0]), bench));
    const spring = (d: V3, v: V3, to: V3, w: number, z: number, kick: V3, h: number): [V3, V3] => {
      const nv = add(mul(v, Math.exp(-2 * z * w * h)), add(mul(sub(to, d), w * w * h), kick));
      return [norm(add(d, mul(nv, h))), nv];
    };
    for (let k = 0; k < 2; k++) {
      [this.swing, this.swingV] = spring(this.swing, this.swingV, rest, 5.2, 0.16, mul(push, 0.5), step / 2);
      [this.trail, this.trailV] = spring(this.trail, this.trailV, this.swing, 8.5, 0.22, [0, 0, 0], step / 2);
    }
    const a = qrot(back, this.swing), b = qrot(back, this.trail), n = N_CORD + N_TAIL;
    const UP = [78, 104, 146, 186, 212, 228, 240, 252, 262], FLAT = [70, 118, 160, 184, 196, 202, 200, 196, 193];
    let p = this.anchor;
    this.chain = [p];
    for (let i = 1; i <= n; i++) {
      let d: V3;
      if (i <= N_CORD) {
        const t = mix(UP[i - 1], FLAT[i - 1], bench) * Math.PI / 180;
        d = norm(mix3([Math.cos(t), Math.sin(t), i < 3 ? 0.34 : -0.16], a, smooth(2.5, N_CORD + 1, i)));
      } else d = norm(mix3(a, b, (i - N_CORD) / N_TAIL));
      const free = smooth(0, 1, out * 1.5 - (0.5 * i) / n);
      if (free < 1) d = norm(mix3(i === 1 ? [-0.1, 0.5, -0.8] : i === 2 ? [-0.1, -0.2, -1] : [-0.05, -1, -0.04], d, free));
      p = add(p, mul(d, i <= N_CORD ? SEG : TAIL));
      const r = i > N_CORD ? 0.10 + 0.05 * ((i - N_CORD) / N_TAIL) : 0.045;
      // below the top edge it hangs past the left side, clear of the drawing
      const over = p[0] + 0.645 + r;
      if (over > 0 && p[1] < E + 0.10) p = [p[0] - over * free * smooth(E + 0.10, E - 0.12, p[1]), p[1], p[2]];
      if (bench > 0) p = [p[0], p[1], mix(p[2], free > 0.95 ? -THICK + r : -THICK - r, bench * smooth(1, 4, i))];
      this.chain.push(p);
    }
    const cordPts: V3[] = [[0, E - 0.09, -THICK - 0.03], [0, E + 0.01, -THICK - 0.03], [0, E + 0.064, -0.03], [0.004, E + 0.13, 0.03], ...this.chain.slice(0, N_CORD + 1)];
    this.fillTube(this.meshes.cord, Array.from({ length: 40 }, (_, i) => curve(cordPts, (i / 39) * (cordPts.length - 1))), () => 0.034, 9);
    const t = this.chain.slice(N_CORD);
    this.fillTube(this.meshes.neck, Array.from({ length: 18 }, (_, i) => curve(t, (0.03 + (i / 17) * 0.13) * N_TAIL)),
      (k) => (k < 0.42 ? 0.03 + 0.058 * Math.sin(Math.min(1, k / 0.36) * 1.57) : 0.071 + 0.004 * Math.cos(k * 34)), 10);
  }

  // ------------------------------------------------------------ staging

  resize(canvas: HTMLCanvasElement, layout: Layout, dpr: number) {
    this.layout = layout;
    this.dpr = dpr;
    const w = Math.round(layout.w * dpr), h = Math.round(layout.h * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  /** Waits until everything drawn so far is really done, so a frame can be timed. */
  finish() {
    this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, new Uint8Array(4));
  }

  /** object-fit: cover, held to the top. */
  private cover(r: Layout['photo']) {
    const [pw, ph] = data.photo, k = Math.max(r.w / pw, r.h / ph);
    return { x: r.x + (r.w - pw * k) / 2, y: r.y, k };
  }

  private flight(f: number): { pose: Pose; rise: number } {
    const eyes: V3[] = [[0, -0.7, 5.4], [-0.04, -2.7, 3.3], [0.16, -2.75, 1.25], [0.2, -1.85, 0.84], [-0.40, -0.92, 1.06], [-0.18, -0.34, 1.40]];
    const to: V3[] = [[0, 0, 0], [0, -0.4, 0.1], [-0.02, 0.2, 0.36], [-0.05, 0.7, 0.52], [-0.05, 0.74, 0.70], [-0.05, 0.86, 0.80]];
    const t = clamp(f) * (eyes.length - 1), k = smooth(0.0, 0.42, f);
    return { pose: lookAt(curve(eyes, t), curve(to, t), norm([0, 1 - k, k + 0.0001])), rise: ease((f - 0.1) / 0.4) };
  }

  frame(s: number, dt: number, input: Input) {
    const gl = this.gl, L = this.layout, B = BEATS;
    this.clock += dt;
    const T = this.clock;

    // ---- the photograph's own camera, wherever the page has put the photograph
    const closing = s > 3;
    const c = this.cover(closing ? L.close : L.photo);
    const photoCam = { f: data.focal * c.k, x: c.x + (data.photo[0] / 2) * c.k, y: c.y + (data.photo[1] / 2) * c.k };
    const [rx, ry, rz] = data.rot, ra = Math.hypot(rx, ry, rz);
    const inBook: Pose = { p: data.pos as V3, q: axis([rx / ra, ry / ra, rz / ra], ra) };

    // ---- where the camera is for each part of the story
    const back = 1 - ease((s - B.book) / (B.end - B.book - 0.05));
    const lift = closing ? back : ease(input.lift);
    const story = closing ? smooth(0, 0.7, back) : smooth(0.12, B.bench, s);
    const roomCam = { f: L.lens, x: L.room.x + L.room.w / 2, y: L.room.y + L.room.h / 2 };
    const cam = { f: mix(photoCam.f, roomCam.f, story), x: mix(photoCam.x, roomCam.x, story), y: mix(photoCam.y, roomCam.y, story) };

    // held up in the light, turning slowly
    const hang = (r: Layout['room'], fill: number, turn: number): Pose => {
      const d = (cam.f * 4.75) / (Math.min(r.h * fill, r.w * 3.1)), tilt = 0.11;
      return {
        p: [((r.x + r.w / 2 - cam.x) / cam.f) * d + 0.17, (-(r.y + r.h / 2 - cam.y) / cam.f) * d - 0.12, -d],
        q: qmul(euler(-0.10 + 0.05 * Math.sin(T * 0.8) + input.pitch + input.tiltX, 0, tilt + 0.02 * Math.sin(T * 0.5)),
          axis([0, 1, 0], turn + input.yaw + input.tiltY)),
      };
    };
    const sway = 0.34 * Math.sin(T * 0.62 + 0.5);
    let pose: Pose, rise = 0;
    if (!closing) {
      const float = hang(L.hero, 0.90, sway);
      pose = mixPose(inBook, float, lift);
      pose.p = add(pose.p, [0, 0, 1.15 * Math.sin(Math.PI * clamp(input.lift)) * (1 - smooth(0.6, 1, lift))]);
    } else {
      const float = hang(L.room, 0.82, sway + (1 - smooth(B.land, B.real + 0.15, s)) * -2.2);
      pose = mixPose(inBook, float, lift);
    }

    // on the bench, following the laser
    const q = clamp((s - B.laser) / (B.drawn - B.laser));
    const laser = s < B.laser ? 0 : mix(0.0, 1.03, Math.pow(q, 0.92));
    const path = data.path as [number, number][];
    const at = clamp((laser * 275 - 1) / 3, 0, path.length - 1);
    const spot = curve(path.map(([x, y]) => [x, y, 0] as V3), at), aim = curve(this.pathSmooth, at);
    const wide = (cam.f * 4.75) / Math.min(L.room.h * 0.92, L.room.w * 3.4), closeUp = (cam.f * 1.7) / Math.min(L.room.w, L.room.h * 0.8);
    const near = smooth(B.bench + 0.1, B.laser + 0.2, s) * (1 - smooth(0.74, 1, q));
    const dist = mix(wide, closeUp, near), over = mix3([0, 0, 0], [aim[0] * 0.75, aim[1] + 0.15, 0], near);
    const bench = lookAt(add(over, [0.10 * dist * near, -0.42 * dist * near - 0.02, dist * (1 - 0.08 * near)]), over, [0, 1, 0]);
    pose = mixPose(pose, bench, closing ? 0 : smooth(0.15, B.bench + 0.1, s));

    // over the map
    const f = clamp((s - B.fly) / (B.land - B.fly)), fly = this.flight(f);
    const inFlight = smooth(B.drawn, B.fly + 0.12, s) * (1 - smooth(B.land, B.real, s));
    if (inFlight > 0) { pose = mixPose(pose, fly.pose, inFlight); rise = fly.rise * (1 - smooth(B.land - 0.02, B.real - 0.05, s)); }

    // ---- light and air
    const night = smooth(0.2, B.bench, s) * (s < B.fly + 0.7 ? 1 : 0);
    const dark = smooth(0.2, B.bench, s) * (1 - smooth(B.fly + 0.02, B.fly + 0.36, s));
    const sky = smooth(B.fly, B.fly + 0.4, s) * (1 - smooth(B.land + 0.02, B.real, s));
    const plate = closing ? smooth(B.book - 0.05, B.book + 0.3, s) : 1 - smooth(0.12, 0.5, s);
    const blur = smooth(0, 0.6, lift);
    poseMatrix(pose, this.M);
    const M = this.M, toRoom = (v: V3): V3 => [M[0] * v[0] + M[4] * v[1] + M[8] * v[2], M[1] * v[0] + M[5] * v[1] + M[9] * v[2], M[2] * v[0] + M[6] * v[1] + M[10] * v[2]];
    const window_: V3 = [-5.2, 5.6, 3.4];
    const sunDir = toRoom(norm([-0.72, 0.3, 0.46]));
    // a window by day, a lamp at the bench, a low sun over the map
    const bulb = add(pose.p, toRoom([-1.9, mix(0.6, aim[1] + 1.1, near), 1.5]));
    const key = mix3(mix3(window_, bulb, dark), add(pose.p, mul(sunDir, 9)), Math.max(smooth(0.35, 0.9, fly.rise) * inFlight, 0));
    const fall = 0.55 * dark;
    const warm = sky;
    const fogFrom = Math.max(1.0, len(fly.pose.p) * 1.02);
    // the tassel goes on last, so there is none while it is still plain wood
    const gone = closing ? 1 - smooth(B.real - 0.12, B.real + 0.02, s) : smooth(0.22, 0.42, s);
    const keyCol = mix3(mix3([1.04, 0.98, 0.88], [2.9, 2.05, 1.25], dark), [1.75, 1.34, 0.92], warm);
    const hi = mul(mix3([0.42, 0.43, 0.45], [0.40, 0.50, 0.66], warm), mix(1, 0.22, dark)), lo = mul(mix3([0.29, 0.26, 0.225], [0.36, 0.28, 0.20], warm), mix(1, 0.20, dark));
    const hot = smooth(B.laser - 0.02, B.laser + 0.03, s) * (1 - smooth(0.93, 1, q));
    const keep = closing ? 1 : 1 - smooth(0.28, B.bench, s);
    const drawn = closing || s > B.drawn ? 2 : laser;

    // ---- projection, off centre so it agrees with the photograph's place on the page
    const zn = 0.12, zf = 40, P = this.P;
    P.fill(0);
    P[0] = (2 * cam.f) / L.w; P[5] = (2 * cam.f) / L.h;
    P[8] = -((2 * cam.x) / L.w - 1); P[9] = -(1 - (2 * cam.y) / L.h);
    P[10] = -(zf + zn) / (zf - zn); P[11] = -1; P[14] = (-2 * zf * zn) / (zf - zn);

    const onBench = Math.max(closing ? 0 : smooth(0.2, B.bench, s), inFlight);
    this.rope(pose, dt, onBench, closing ? Math.max(back, 0.001) : smooth(0.05, 0.75, lift));

    // ---- draw
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    const use = (p: Program) => {
      gl.useProgram(p.p);
      const u = p.u;
      const m4 = (k: string, v: Float32Array) => u[k] && gl.uniformMatrix4fv(u[k], false, v);
      const v3 = (k: string, v: V3) => u[k] && gl.uniform3f(u[k], v[0], v[1], v[2]);
      const v1 = (k: string, v: number) => u[k] && gl.uniform1f(u[k], v);
      const tex = (k: string, unit: number, t: WebGLTexture) => { if (!u[k]) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[k], unit); };
      m4('uP', P); m4('uM', M);
      v3('uKey', key); v3('uKeyCol', keyCol); v3('uAmbHi', hi); v3('uAmbLo', lo);
      if (u.uFog) gl.uniform4f(u.uFog, HORIZON[0], HORIZON[1], HORIZON[2], sky);
      v1('uRise', rise); v1('uFogFrom', fogFrom); v1('uFall', fall);
      tex('uHeight', 0, this.tex.height); tex('uSun', 1, this.tex.sun);
      return { v1, v3, tex, u };
    };

    gl.disable(gl.DEPTH_TEST);
    {
      const { v1, v3, tex, u } = use(this.progs.plate);
      tex('uPhoto', 2, this.tex.photo); tex('uPage', 3, this.tex.page);
      gl.uniform2f(u.uView, L.w, L.h); gl.uniform2f(u.uPhotoSize, data.photo[0], data.photo[1]);
      v1('uDpr', gl.drawingBufferWidth / L.w); v1('uPlate', plate); v1('uBlur', blur); v1('uSky', sky);
      v1('uStars', smooth(0.25, 0.6, f)); v1('uShadow', smooth(0, 0.12, lift) * (closing ? 1 : 1 - smooth(0.14, B.bench, s)));
      gl.uniform4f(u.uCover, c.x, c.y, c.k, 0);
      const r = closing ? L.close : L.photo;
      gl.uniform4f(u.uRect, r.x, r.y, r.x + r.w, r.y + r.h); v1('uSoft', !L.air ? 0.001 : closing ? L.air * 0.7 : SOFT);
      v3('uCam', [cam.f, cam.x, cam.y]);
      const h = data.fromPhoto;
      gl.uniformMatrix3fv(u.uFrom, false, [h[0], h[3], h[6], h[1], h[4], h[7], h[2], h[5], h[8]]);
      gl.uniformMatrix4fv(u.uBoard, false, M);
      // the page while there is one; after that a wall a little way behind it
      const onPage = plate > 0.02;
      v3('uPageP', onPage ? add(inBook.p, qrot(inBook.q, [0, 0, -THICK - 0.01])) : add(pose.p, [0, 0, -1.5]));
      v3('uPageN', onPage ? qrot(inBook.q, [0, 0, 1]) : [0, 0, 1]);
      v3('uSunDir', sunDir); v3('uMid', MID); v1('uWall', 1 - plate); v1('uDrift', T * 0.02); v1('uDawn', f > 0.5 ? 1 : smooth(0.15, 1, sky));
      v3('uBgA', mix3(L.paper, DARK_A, night)); v3('uBgB', mix3(mul(L.paper, 0.86), DARK_B, night));
      gl.uniform2f(u.uGlow, L.room.x + L.room.w / 2, L.room.y + L.room.h * 0.45);
      v3('uHorizon', HORIZON); v3('uZenith', ZENITH);
      const pts = new Float32Array(24);
      for (let i = 0; i < 8; i++) { const p = this.chain[3 + Math.round((i * 13) / 7)], w = add(toRoom(p), pose.p); pts.set(w, i * 3); }
      gl.uniform3fv(u.uTassel, pts);
      gl.uniform2f(u.uAir, 0, 1);
      draw(gl, this.meshes.quad);
    }

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    {
      const { v1, v3, tex, u } = use(this.progs.wood);
      tex('uWood', 2, this.tex.wood); tex('uLines', 3, this.tex.lines); tex('uTime', 4, this.tex.time); tex('uPhoto', 5, this.tex.photo);
      v1('uLaser', drawn); v1('uKeep', keep); v1('uHot', hot); v1('uSnow', smooth(0.3, 0.7, f) * smooth(0.2, 0.8, rise));
      v3('uSpot', [spot[0], spot[1], hot * (0.9 + 0.1 * Math.sin(T * 60))]);
      v1('uPhotoMix', plate * (1 - smooth(0.12, 0.6, lift))); v1('uRowMix', smooth(0, 0.14, lift));
      const h = data.toPhoto;
      gl.uniformMatrix3fv(u.uTo, false, [h[0], h[3], h[6], h[1], h[4], h[7], h[2], h[5], h[8]]);
      gl.uniform2f(u.uPhotoSize, data.photo[0], data.photo[1]);
      gl.uniform1fv(u.uRows, data.rows);
      v1('uBack', 0);
      draw(gl, this.meshes.face);
      if (M[2] * pose.p[0] + M[6] * 0 + M[10] * pose.p[2] > -Infinity && dot([M[8], M[9], M[10]], pose.p) > -0.4) { v1('uBack', 1); draw(gl, this.meshes.face); }
    }
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    use(this.progs.edge); draw(gl, this.meshes.edge);
    const cordOn = gone < 1 && (closing ? back > 0.02 : lift > 0.02);
    if (cordOn) {
      if (gone > 0) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); }
      const { v1 } = use(this.progs.cord);
      v1('uGone', gone);
      v1('uPitch', 0.2); draw(gl, this.meshes.ring); draw(gl, this.meshes.cord);
      v1('uPitch', 0.05); draw(gl, this.meshes.neck);
      const t = use(this.progs.tassel);
      const pts = new Float32Array(27);
      this.chain.slice(N_CORD).forEach((p, i) => pts.set(p, i * 3));
      gl.uniform3fv(t.u.uT, pts); t.v1('uGone', gone); t.v3('uRef', norm([0.3, 0.1, 1])); draw(gl, this.meshes.tail);
      gl.disable(gl.BLEND);
    }
    const grow = smooth(0.32, 0.62, f) * (1 - smooth(B.land, B.real - 0.1, s));
    if (grow > 0 && inFlight > 0) { const { v1 } = use(this.progs.tree); v1('uGrow', grow); draw(gl, this.meshes.trees); }

    const n = this.sprites(spot, hot, inFlight * smooth(0.35, 0.6, f), T);
    if (n) {
      use(this.progs.sprite);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      draw(gl, this.meshes.marks, n);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    // Whatever is taller than the screen falls away before the line of words: the wood into the
    // dark of the bench, then the far hills into the evening sky.
    const air = closing ? sky : smooth(0.36, B.bench - 0.05, s);
    if (air > 0.002 && L.air > 0) {
      gl.disable(gl.DEPTH_TEST);
      const { v1, u } = use(this.progs.plate);
      v1('uPlate', 0); v1('uShadow', 0); gl.uniform2f(u.uAir, L.air, air);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      const top = Math.ceil(L.air * 1.75 * (gl.drawingBufferHeight / L.h)); // only as far down as it reaches
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, gl.drawingBufferHeight - top, gl.drawingBufferWidth, top);
      draw(gl, this.meshes.quad);
      gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }

  /** Glow and smoke at the laser; birds and snow over the summit. */
  private sprites(spot: V3, hot: number, air: number, T: number): number {
    const gl = this.gl, at: number[] = [], look: number[] = [];
    const put = (p: V3, size: number, kind: number, a: number, phase: number, tall = 1) => { at.push(p[0], p[1], p[2], size); look.push(kind, a, phase, tall); };
    if (hot > 0.01) {
      for (let i = 0; i < 9; i++) {
        const k = (T * 0.42 + i / 9) % 1;
        put([spot[0] + 0.05 * Math.sin(i * 2.4 + T * 0.7) * k + 0.05 * k, spot[1] + 0.05 * k, 0.03 + k * 0.7], 0.03 + 0.17 * k, 1, hot * 0.17 * (1 - k) * smooth(0, 0.12, k), i * 0.37);
      }
      put([spot[0], spot[1], 0.012], 0.17, 0, hot * (0.85 + 0.15 * Math.sin(T * 47)), 0);
      put([spot[0], spot[1], 0.014], 0.042, 0, hot, 0);
      for (let i = 0; i < 7; i++) {
        const k = (T * 1.9 + i / 7) % 1, a = i * 2.3 + Math.floor(T * 1.9 + i / 7) * 1.7;
        put([spot[0] + Math.cos(a) * 0.12 * k, spot[1] + Math.sin(a) * 0.12 * k, 0.02 + 0.22 * k - 0.24 * k * k], 0.006, 0, hot * (1 - k), 0);
      }
    }
    if (air > 0.01) {
      for (let i = 0; i < 5; i++) {
        const a = T * 0.16 + i * 0.42, r = 0.50 + 0.09 * i;
        put([-0.04 + Math.cos(a + 2.2) * r, 0.95 + Math.sin(a + 2.2) * r * 0.6, 0.98 + 0.06 * Math.sin(i * 2.1) + 0.02 * Math.sin(T + i)], 0.030 + 0.006 * (i % 3), 3, air * 0.9, Math.sin(T * (5.2 + i * 0.4) + i * 2) * 0.8);
      }
      for (let i = 0; i < 24; i++) {
        const k = (T * 0.05 * (1 + (i % 5) * 0.2) + i * 0.137) % 1;
        put([-0.6 + ((i * 0.317) % 1) * 1.2 + 0.05 * Math.sin(T * 0.8 + i), -0.6 + ((i * 0.571) % 1) * 1.7, 1.5 - k * 1.3], 0.0035 + 0.002 * (i % 3), 2, air * 0.8 * Math.sin(k * 3.14), 0);
      }
    }
    const n = at.length / 4;
    if (n) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.meshes.marks.buffers[1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(at));
      gl.bindBuffer(gl.ARRAY_BUFFER, this.meshes.marks.buffers[2]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(look));
    }
    return n;
  }

  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

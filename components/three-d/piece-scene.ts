// Any piece in the shop, drawn live. This plays whatever plan it is handed (piece-worlds): a camera that
// can hold the piece in the hand, fly over it, or move about inside the real photograph it is lying in, and
// what stands up, lights up and falls along the way. `s` is the place in the story. The Adventurer's
// Bookmark has an older scene of its own.

import { dataTexture, draw, finish, mesh, program, texture, type Mesh, type Program } from './gl';
import { hex } from './hex';
import {
  add, axis, clamp, cross, dot, ease, euler, len, lookAt, mix, mix3, mixPose, mul, norm,
  poseMatrix, qconj, qmul, qrot, smooth, sub, type Pose, type V3,
} from './math';
import { Cord } from './piece-cord';
import type { Map as Name, PieceData, PieceFiles } from './piece-files';
import * as S from './piece-shaders';
import { WORLDS, type Look, type Shot, type Track, type World } from './piece-worlds';
import type { Box, Input, Layout, Scene, Turn } from './stage-engine';
import type { Picture } from './start';

/** How far down the photograph's top edge dissolves on a phone. The same in the stylesheet (.stage__photo img). */
const SOFT = 36;
const INK = hex('#0d0a09');
const GROUND = { none: 0, cloud: 0, sea: 1, snow: 2, library: 3, wood: 4 } as const;
const KIND = { snow: 0, leaf: 1, spark: 2, mist: 3 } as const;
const LEVEL = [1, 0, 0, 0, 1, 0, 0, 0, 1], UPRIGHT = [1, 0, 0, 0, 0, 1, 0, -1, 0]; // the sky over its face, or over its top edge
const SHEETS = 5, BEAMS = 24, FLAKES = 420;
/** Where the window is, for a piece in the day's own light: in front of the camera, and what comes from there. */
const WINDOW: V3 = [-5.2, 5.6, 3.4], DAY = { key: [1.04, 0.98, 0.88] as V3, hi: [0.42, 0.43, 0.45] as V3, lo: [0.29, 0.26, 0.225] as V3 };
const PLAIN: Look = {
  low: [0, 0, 0], mid: [0, 0, 0], high: [0, 0, 0], band: [0.26, 0.7, 6], sun: [0, 0, 0], sunAt: [0, 0.9, 0.4], stars: 0, cloud: 0, hills: 0, floor: 1,
  key: [0, 0, 0], from: [-0.3, 0.6, 0.7], hi: [0, 0, 0], lo: [0, 0, 0], fog: [0, 0.1],
};

/** How much there is at this place, eased from one to the next. */
const much = (track: Track | undefined, s: number, none = 0) => {
  if (!track) return none;
  let i = 0;
  while (i < track.length && s >= track[i][0]) i++;
  if (i === 0) return track[0][1];
  if (i === track.length) return track[i - 1][1];
  const [a, u] = track[i - 1], [b, v] = track[i];
  return mix(u, v, smooth(a, b, s));
};

/**
 * A line through points that are reached at their own times. It never swings out past them, and it comes to
 * rest at the ends and wherever `rest` says.
 */
function glide(at: number[], pts: V3[], rest: boolean[], s: number): V3 {
  const n = at.length;
  if (s <= at[0]) return pts[0];
  if (s >= at[n - 1]) return pts[n - 1];
  let i = 0;
  while (s >= at[i + 1]) i++;
  const h = at[i + 1] - at[i], t = (s - at[i]) / h, t2 = t * t, t3 = t2 * t;
  const lean = (k: number, c: 0 | 1 | 2) => {
    if (k <= 0 || k >= n - 1 || rest[k]) return 0;
    const h0 = at[k] - at[k - 1], h1 = at[k + 1] - at[k], a = (pts[k][c] - pts[k - 1][c]) / h0, b = (pts[k + 1][c] - pts[k][c]) / h1;
    return a * b <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b);
  };
  const one = (c: 0 | 1 | 2) => (2 * t3 - 3 * t2 + 1) * pts[i][c] + (t3 - 2 * t2 + t) * h * lean(i, c) + (3 * t2 - 2 * t3) * pts[i + 1][c] + (t3 - t2) * h * lean(i + 1, c);
  return [one(0), one(1), one(2)];
}

/** The camera of a pose, on the piece: where it is, the point on the piece's face it looks at, and its up. */
type Eye = { eye: V3; to: V3; up: V3 };
const eyeOf = ({ p, q }: Pose, near = 0.3): Eye => {
  const b = qconj(q), eye = qrot(b, mul(p, -1)), way = qrot(b, [0, 0, -1]);
  return { eye, to: add(eye, mul(way, way[2] < -0.05 ? Math.max(near, eye[2] / -way[2]) : len(p))), up: qrot(b, [0, 1, 0]) };
};
/** The camera goes round a point on the piece: `round` about the piece's own upright, `over` about the screen's level. */
const orbit = (pose: Pose, about: V3, up: V3, round: number, over: number, near = 1): Pose => {
  const c = add(qrot(pose.q, about), pose.p), q = qmul(axis([1, 0, 0], over), qmul(axis(norm(qrot(pose.q, up)), round), pose.q));
  return { p: sub(mul(c, near), qrot(q, about)), q };
};

type Use = {
  u: Program['u'];
  v1: (k: string, v: number) => void;
  v2: (k: string, a: number, b: number) => void;
  v3: (k: string, v: readonly number[]) => void;
  v4: (k: string, a: number, b: number, c: number, d: number) => void;
  tex: (k: string, unit: number, t: WebGLTexture) => void;
};
/** A part of the drawing that stands up: its box on the piece, its foot, how far it leans and floats, how far along it is. */
type Figure = { box: readonly number[]; foot: number; lean: number; lift: number; gone: number; roll: number; bob: number; x: number; y: number; pivot: number; turn: number; round?: number[][]; only: number };

export class PieceScene implements Scene {
  private world: World;
  private progs: Record<string, Program> = {};
  private tex = {} as Record<Name | 'photo' | 'page' | 'wood' | 'lines', WebGLTexture>;
  private meshes!: { quad: Mesh; face: Mesh; back: Mesh; edge: Mesh; layers: Mesh; sheet: Mesh; marks: Mesh; trees?: Mesh; fall?: Mesh; dots?: Mesh; flakes?: Mesh };
  private cord: Cord | null = null;
  private layout!: Layout;
  private P = new Float32Array(16);
  private M = new Float32Array(16);
  private looks: { place: number; look: Look }[] = [];
  private clock = 0;
  /** The jar: how much its snow is stirred, how far it has gone round and fallen, how hard it is being shaken, and what there was a moment ago. */
  private stir = 0; private spin = 0; private fallen = 0; private jolt = 0; private yaw = 0; private was = 0;
  private W = 1; // half its width, half its height, how thick
  private H = 1;
  private T = 0.1;
  private texel = { lines: [1, 1], wood: [1, 1], map: [1, 1, 1] };

  /**
   * `turn` lets the page have its turn whenever a few milliseconds have been used up, so this can go on
   * under a thumb that is already scrolling. It must never wait for the thumb to stop: many never do.
   */
  static async load(gl: WebGL2RenderingContext, slug: string, files: Promise<PieceFiles>, turn: Turn): Promise<PieceScene> {
    const scene = new PieceScene(gl, WORLDS[slug]); // the driver starts on the programs while the pictures arrive
    const { data, wood, lines, maps, page, photo } = await files;
    scene.data = data;
    scene.build();
    await turn();
    const { tex, texel } = scene;
    tex.wood = texture(gl, wood, gl.SRGB8_ALPHA8, gl.RGBA); texel.wood = [1 / wood.width, 1 / wood.height];
    await turn();
    tex.lines = texture(gl, lines, gl.R8, gl.RED); texel.lines = [1 / lines.width, 1 / lines.height];
    await turn();
    tex.page = texture(gl, page, gl.RGBA8, gl.RGBA, false);
    await turn();
    tex.photo = texture(gl, photo, gl.RGBA8, gl.RGBA);
    await turn();
    await scene.unpack(maps, turn);
    await turn();
    // Let the driver compile in the background where it can; asking too soon would hold up the page.
    const all = Object.values(scene.progs), done = gl.getExtension('KHR_parallel_shader_compile')?.COMPLETION_STATUS_KHR;
    if (done) {
      for (let i = 0; i < 300 && !all.every((p) => gl.getProgramParameter(p.p, done)); i++) await new Promise((r) => setTimeout(r, 16));
    }
    for (const p of all) { finish(gl, p); await turn(); }
    return scene;
  }

  private data!: PieceData;

  private constructor(private gl: WebGL2RenderingContext, world: World) {
    const w = (this.world = world), p = this.progs;
    let look: Look = { ...PLAIN, ...w.look };
    this.looks.push({ place: -1, look });
    for (const { place, ...next } of w.then ?? []) { look = { ...look, ...next }; this.looks.push({ place, look }); }
    const make = (name: string, vs: string, fs: string) => { p[name] = program(gl, vs, fs); };
    make('plate', S.FAR_VS, S.PLATE_FS);
    make('wood', S.WOOD_VS, S.WOOD_FS);
    make('edge', S.EDGE_VS, S.EDGE_FS);
    make('sprite', S.SPRITE_VS, S.SPRITE_FS);
    make('cord', S.CORD_VS, S.CORD_FS);
    make('tassel', S.TASSEL_VS, S.TASSEL_FS);
    if (w.pops) make('figure', S.FIGURE_VS, S.FIGURE_FS);
    if (w.raise || w.beams || w.open) make('relief', S.RELIEF_VS, S.RELIEF_FS);
    if (w.beams) make('beam', S.BEAM_VS, S.BEAM_FS);
    if (w.trees) make('tree', S.TREE_VS, S.TREE_FS);
    if (w.air) make('fall', S.FALL_VS, S.FALL_FS);
    if (w.halos) make('halo', S.HALO_VS, S.HALO_FS);
    if (w.route) make('dot', S.DOT_VS, S.DOT_FS);
    if (w.jar) { make('foot', S.PLATE_VS, S.FOOT_FS); make('glass', S.PLATE_VS, S.GLASS_FS); make('flake', S.FLAKE_VS, S.FALL_FS); }
  }

  // ------------------------------------------------------------ getting ready

  /** One picture carries the maps side by side: the laser's order, the hills, the sunlight on them, and so on. */
  private async unpack(sheet: Picture, turn: Turn) {
    const { gl, data } = this, n = data.maps.length, w = sheet.width / n, h = sheet.height;
    this.texel.map = [1 / w, 1 / h, data.size[0] / w];
    const c = document.createElement('canvas');
    c.width = sheet.width; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
    x.drawImage(sheet, 0, 0);
    await turn();
    // A band of rows at a time, with a turn for the page in between.
    const BAND = 60;
    const plain = data.maps.filter((m) => m !== 'high');
    const out = Object.fromEntries(data.maps.map((m) => [m, new Uint8Array(w * h)])) as Record<Name, Uint8Array>;
    for (let y = 0; y < h; y += BAND) {
      const rows = Math.min(BAND, h - y), px = x.getImageData(0, y, w * n, rows).data;
      data.maps.forEach((m, k) => {
        const to = out[m];
        for (let j = 0; j < rows; j++) for (let i = 0, o = (y + j) * w, q = (j * w * n + k * w) * 4; i < w; i++, o++, q += 4) to[o] = px[q];
      });
      await turn();
    }
    for (const m of plain) { this.tex[m] = dataTexture(gl, w, h, out[m], m !== 'time' || !!data.pen); await turn(); }
    if (out.high) {
      // Eight bits step; a light blur in floating point turns the steps back into slopes.
      let a = Float32Array.from(out.high);
      for (let i = 0; i < a.length; i++) a[i] *= data.rise / 255;
      for (let pass = 0; pass < 2; pass++) {
        const from = a, b = new Float32Array(a.length);
        for (let j = 0; j < h; j++) {
          const u = j ? j - 1 : 0, d = j < h - 1 ? j + 1 : j;
          for (let i = 0; i < w; i++) {
            const l = i ? i - 1 : 0, r = i < w - 1 ? i + 1 : i;
            b[j * w + i] = (from[j * w + i] * 4 + (from[j * w + l] + from[j * w + r] + from[u * w + i] + from[d * w + i]) * 2 +
              from[u * w + l] + from[u * w + r] + from[d * w + l] + from[d * w + r]) / 16;
          }
          if (j % 40 === 39) await turn();
        }
        a = b;
      }
      this.tex.high = dataTexture(gl, w, h, a);
    }
    // What a piece hasn't got is flat, dark, and in the light.
    const none = dataTexture(gl, 1, 1, new Uint8Array([0])), full = dataTexture(gl, 1, 1, new Uint8Array([255]));
    for (const m of ['high', 'sun', 'water', 'glow', 'stand', 'cut'] as const) this.tex[m] = this.tex[m] ?? (m === 'sun' ? full : none);
  }

  private build() {
    const { gl, data } = this;
    const [w, h, R, thick] = data.size, W = (this.W = w / 2), H = (this.H = h / 2);
    this.T = thick;
    const grid = (nx: number, ny: number) => {
      const xy = new Float32Array((nx + 1) * (ny + 1) * 2), idx = new Uint32Array(nx * ny * 6);
      for (let j = 0, o = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { xy[o++] = (i / nx - 0.5) * (w + 0.006); xy[o++] = (j / ny - 0.5) * (h + 0.006); }
      for (let j = 0, o = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
        idx.set([a, b, c, b, d, c], o); o += 6;
      }
      return mesh(gl, [[0, 2, xy]], idx);
    };
    const hilly = data.maps.includes('high'), fine = 18000, nx = Math.round(Math.sqrt((fine * w) / h));
    const quad = mesh(gl, [[0, 2, new Float32Array([-1, -1, 3, -1, -1, 3])]], new Uint16Array([0, 1, 2]));
    const back = grid(1, 4), face = hilly ? grid(nx, Math.round(fine / nx)) : back;

    // The cut edge: once round the outside, once round the hole.
    const ep: number[] = [], en: number[] = [], ei: number[] = [];
    const loop = (pts: [number, number, number, number][]) => {
      const base = ep.length / 3;
      pts.forEach(([x, y, u, v]) => { ep.push(x, y, 0, x, y, -thick); en.push(u, v, 0, u, v, 0); });
      pts.forEach((_, i) => { const a = base + i * 2, b = base + ((i + 1) % pts.length) * 2; ei.push(a, a + 1, b, b, a + 1, b + 1); });
    };
    const out: [number, number, number, number][] = [], bend = R > 0.5 ? 24 : 10;
    [[W - R, H - R, 0], [-W + R, H - R, 1], [-W + R, -H + R, 2], [W - R, -H + R, 3]].forEach(([cx, cy, q]) => {
      for (let k = 0; k <= bend; k++) { const a = (q + k / bend) * Math.PI / 2; out.push([cx + R * Math.cos(a), cy + R * Math.sin(a), Math.cos(a), Math.sin(a)]); }
    });
    loop(out);
    if (data.hole) {
      const [hx, hy, r] = data.hole;
      loop(Array.from({ length: 24 }, (_, i) => { const a = -(i / 24) * Math.PI * 2; return [hx + r * Math.cos(a), hy + r * Math.sin(a), -Math.cos(a), -Math.sin(a)]; }));
      this.cord = new Cord(gl, [W, H], thick, data.hole);
    }
    const edge = mesh(gl, [[0, 3, new Float32Array(ep)], [1, 3, new Float32Array(en)]], new Uint16Array(ei));

    const square = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), two = new Uint16Array([0, 1, 2, 1, 3, 2]);
    const layers = mesh(gl, [[0, 2, square]], two, 32);
    const sheet = mesh(gl, [[0, 2, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])]], two, SHEETS);
    const marks = mesh(gl, [[0, 2, square], [1, 4, new Float32Array(48 * 4), 1], [2, 4, new Float32Array(48 * 4), 1]], two, 48, true);
    this.meshes = { quad, face, back, edge, layers, sheet, marks };

    const seed = (() => { let a = 7; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
    const n = Math.max(0, ...(this.world.air ?? []).map((a) => a.n));
    if (n) this.meshes.fall = mesh(gl, [[0, 2, square], [1, 4, Float32Array.from({ length: n * 4 }, seed), 1]], two, n);

    if (this.world.jar) this.meshes.flakes = mesh(gl, [[0, 2, square], [1, 4, Float32Array.from({ length: FLAKES * 4 }, seed), 1]], two, FLAKES);
    const route = this.world.route;
    if (route) {
      const at: number[] = [], from = route.by[0][2], till = route.by[route.by.length - 1][2];
      // dots at even distances, not at even times
      let was = this.travelled(from), run = 0;
      for (let i = 1; i <= 600; i++) {
        const t = mix(from, till, i / 600), p = this.travelled(t); run += len(sub(p, was)); was = p;
        if (run >= 0.055) { run = 0; at.push(p[0], p[1], 0.0115, t); }
      }
      this.meshes.dots = mesh(gl, [[0, 2, square], [1, 4, new Float32Array(at), 1]], two, at.length / 4);
    }

    const wild = this.world.woods;
    if (this.world.trees && (data.trees.length || wild)) {
      // A fir: four skirts, each a ragged star of branches that droops at the tips.
      const vp: number[] = [], vn: number[] = [], vi: number[] = [];
      [[0.02, 0.40, 0.46], [0.22, 0.32, 0.64], [0.42, 0.235, 0.82], [0.60, 0.15, 1.02]].forEach(([z0, r, z1], tier) => {
        const at = vp.length / 3, K = 14;
        for (let k = 0; k < K; k++) {
          const a = ((k + tier * 0.5) / K) * 6.2832, far = k % 2 ? 0.60 : 1 - 0.14 * ((k * 5 + tier * 3) % 4) / 3;
          vp.push(r * far * Math.cos(a), r * far * Math.sin(a), z0 + (k % 2 ? 0.07 : -0.03));
          vn.push(Math.cos(a), Math.sin(a), k % 2 ? 0.75 : 0.15);
        }
        vp.push(0, 0, z1); vn.push(0, 0, 1);
        for (let k = 0; k < K; k++) vi.push(at + k, at + ((k + 1) % K), at + K);
      });
      const at = data.trees.flatMap(([x, y]) => [x / 1000, y / 1000, 0.052 + 0.05 * seed(), seed() * 6.283]);
      for (let i = 0; wild && i < wild.n; i++) {
        const x = (seed() * 2 - 1) * wild.wide, y = mix(wild.from, wild.to, seed());
        if (Math.abs(x) > wild.clear * (1 + Math.max(0, y) * 0.25)) at.push(x, y, wild.big * (0.6 + 0.8 * seed()), seed() * 6.283);
      }
      this.meshes.trees = mesh(gl, [[0, 3, new Float32Array(vp)], [1, 3, new Float32Array(vn)], [2, 4, new Float32Array(at), 1]], new Uint16Array(vi), at.length / 4);
    }
  }

  /** How far the pen has gone from where it stands, `on` of it: its point is where the writing has got to, and it lifts between two words. */
  private writing(s: number, on: number, p: PieceData['pops'][number]): V3 {
    const pen = this.data.pen ?? [], t = much(this.world.written, s);
    if (!pen.length || on <= 0) return [0, 0, 0];
    let i = 1;
    while (i < pen.length - 1 && pen[i][2] < t) i++;
    const a = pen[i - 1], b = pen[i], k = clamp((t - a[2]) / Math.max(b[2] - a[2], 1e-4)), hop = Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.12 ? 0.10 * Math.sin(Math.PI * k) : 0;
    const tip = p.tip ?? [0, p.hinge], quiver = 0.012 * Math.sin(t * 420);
    return [(mix(a[0], b[0], k) - tip[0]) * on, (mix(a[1], b[1], k) + quiver - tip[1]) * on, hop * on + 0.35 * Math.sin(Math.PI * on)];
  }

  /** Where on the board the travelling part of the drawing is at a place in the story. */
  private travelled(s: number): V3 {
    const by = this.world.route?.by ?? [];
    return glide(by.map((b) => b[2]), by.map(([x, y]): V3 => [x, y, 0]), by.map(() => false), s);
  }

  // ------------------------------------------------------------ staging

  resize(canvas: HTMLCanvasElement, layout: Layout, dpr: number) {
    this.layout = layout;
    const w = Math.round(layout.w * dpr), h = Math.round(layout.h * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  finish() {
    this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, new Uint8Array(4));
  }

  /** object-fit: cover, held to the top. */
  private cover(r: Box) {
    const [pw, ph] = this.data.photo, k = Math.max(r.w / pw, r.h / ph);
    return { x: r.x + (r.w - pw * k) / 2, y: r.y, k };
  }

  private lookAt(s: number): Look {
    const all = this.looks;
    let i = all.length - 1;
    while (i > 0 && s < all[i].place) i--;
    if (i === all.length - 1) return all[i].look;
    const a = all[i], b = all[i + 1], t = i === 0 ? 0 : smooth(a.place, b.place, s);
    if (t <= 0) return a.look;
    const one = (x: number | number[], y: number | number[]) => (typeof x === 'number' ? mix(x, y as number, t) : x.map((v, k) => mix(v, (y as number[])[k], t)));
    return Object.fromEntries((Object.keys(a.look) as (keyof Look)[]).map((k) => [k, one(a.look[k], b.look[k])])) as Look;
  }

  /** Where the camera is, and how far the piece is in the hand and not on the page. */
  private view(s: number, input: Input, lift: number, inBook: Pose, photoCam: { f: number; x: number; y: number }) {
    const { world: w, layout: L, H, W } = this, T = this.clock, tall = 2 * H, broad = 2 * W;
    const roomCam = { f: L.lens, x: L.room.x + L.room.w / 2, y: L.room.y + L.room.h / 2 };
    const shots = w.shots, last = shots.length - 1;
    // what it is on its way from, and to: -1 is the first screen, one past the last is the photograph again
    let i = -1;
    while (i < last && s >= shots[i + 1].place) i++;
    const from = i < 0 ? 0 : shots[i].place, till = i === last ? w.end : shots[i + 1].place;
    const t = clamp((s - from) / (till - from)), slow = ease(t);
    const story = i < 0 ? smooth(0, 1, t) : i === last ? 1 - smooth(0, 1, t) : 1;
    const cam = { f: mix(photoCam.f, roomCam.f, story), x: mix(photoCam.x, roomCam.x, story), y: mix(photoCam.y, roomCam.y, story) };

    // held up in the light, turning slowly
    const fits = (r: Box, fill: number) => Math.max((cam.f * tall) / (r.h * fill), (cam.f * broad) / (r.w * 0.816));
    const hang = (r: Box, fill: number, turn: number): Pose => {
      const d = fits(r, fill), tilt = this.cord ? 0.11 : 0, off = this.cord ? [0.17, -0.12] : [0, 0];
      return {
        p: [((r.x + r.w / 2 - cam.x) / cam.f) * d + off[0], (-(r.y + r.h / 2 - cam.y) / cam.f) * d + off[1], -d],
        q: qmul(euler(-0.10 + 0.05 * Math.sin(T * 0.8) + input.pitch + input.tiltX, 0, tilt + 0.02 * Math.sin(T * 0.5)),
          axis([0, 1, 0], turn + input.yaw + input.tiltY)),
      };
    };
    const sway = 0.34 * Math.sin(T * 0.62 + 0.5);
    /** On the page still, with the camera leaning over it: it goes no further round than the photograph can follow. */
    const leaning = (): Pose => {
      const f = w.first as { tilt: number; turn: number; near: number }, turn = Math.sin(input.yaw) * 0.5;
      const pose = orbit(inBook, [0, 0.1, 0], [0, 1, 0], f.turn + 0.10 * Math.sin(T * 0.55) + turn + input.tiltY * 0.6, f.tilt + input.pitch * 0.5 + input.tiltX * 0.5, 1 / f.near);
      return mixPose(inBook, pose, lift);
    };
    const start = (): Pose => {
      if (w.first !== 'hand') return leaning();
      const p = mixPose(inBook, hang(L.hero, 0.90, sway), lift);
      p.p = add(p.p, [0, 0, 1.15 * Math.sin(Math.PI * clamp(input.lift)) * (1 - smooth(0.6, 1, lift))]);
      return p;
    };
    const wide = L.last.w < L.w;
    const shotOf = (c: Extract<Shot, { eye: V3 }>): Eye => { const o = wide ? c.wide : undefined; return { eye: o?.eye ?? c.eye, to: o?.to ?? c.to, up: norm(o?.up ?? c.up ?? [0, 0, 1]) }; };
    const poseOf = (k: number): Pose => {
      if (k < 0) return start();
      if (k > last) return inBook;
      const c = shots[k];
      if ('hand' in c) return hang(L.room, c.fill ?? 0.82, sway + c.hand);
      const e = shotOf(c);
      return lookAt(e.eye, e.to, e.up);
    };
    const held = (k: number) => (k < 0 ? (w.first === 'hand' ? lift : 0) : k > last ? 0 : 'hand' in shots[k] ? 1 : 0);
    const inHand = mix(held(i), held(i + 1), slow);

    let pose: Pose;
    const a = shots[i], b = shots[i + 1];
    if (a && b && 'hand' in a && 'hand' in b) pose = hang(L.room, mix(a.fill ?? 0.82, b.fill ?? 0.82, slow), sway + mix(a.hand, b.hand, t));
    else if (held(i) || held(i + 1) || (i < 0 && w.first === 'hand')) pose = mixPose(poseOf(i), poseOf(i + 1), slow);
    else {
      // one unbroken line through every place the camera goes, out of the photograph and back into it
      let k0 = i, k1 = i + 1;
      while (k0 > -1 && !held(k0 - 1) && !(k0 === 0 && w.first === 'hand')) k0--;
      while (k1 < last + 1 && !held(k1 + 1)) k1++;
      const at: number[] = [], eyes: V3[] = [], tos: V3[] = [], ups: V3[] = [], rest: boolean[] = [];
      for (let k = k0; k <= k1; k++) {
        const c: Shot | undefined = shots[k], e = c && 'eye' in c ? shotOf(c) : eyeOf(poseOf(k));
        at.push(k < 0 ? 0 : k > last ? w.end : c.place); eyes.push(e.eye); tos.push(e.to); ups.push(e.up); rest.push(!!c?.rest);
      }
      const eye = glide(at, eyes, rest, s), to = glide(at, tos, rest, s), up = norm(glide(at, ups, rest, s));
      const near = Math.min(1, len(sub(eye, to)) * 0.7) * story, breath: V3 = [0.012 * Math.sin(T * 0.5) * near, 0, 0.010 * Math.sin(T * 0.37 + 1) * near];
      pose = lookAt(add(eye, breath), to, up);
      const round = (Math.sin(input.yaw) * 0.32 + input.tiltY * 0.35) * story;
      if (Math.abs(round) > 0.0005) pose = orbit(pose, to, up, round, 0);
    }
    return { pose, cam, inHand, story, back: i === last ? t : 0 };
  }

  frame(s: number, dt: number, input: Input) {
    const { gl, layout: L, data, world: w, W, H, T: thick, tex, texel } = this;
    this.clock += dt;
    const T = this.clock, lift = s > 0.6 ? 1 : ease(input.lift);

    // ---- the photograph's own camera, wherever the page has put the photograph
    const closing = s > w.shots[w.shots.length - 1].place, box = closing ? L.last : L.photo, c = this.cover(box);
    const photoCam = { f: data.focal * c.k, x: c.x + (data.photo[0] / 2) * c.k, y: c.y + (data.photo[1] / 2) * c.k };
    const [rx, ry, rz] = data.rot, ra = Math.hypot(rx, ry, rz) || 1;
    const inBook: Pose = { p: data.pos as V3, q: axis([rx / ra, ry / ra, rz / ra], ra) };
    const seen = this.view(s, input, lift, inBook, photoCam), { cam, inHand, story, back } = seen;
    let { pose } = seen;
    if (w.jar) {
      // shaken by a finger, and once by itself on the way past
      this.stir = Math.min(1, this.stir + Math.abs(input.yaw - this.yaw) * 0.5 + (this.was < w.jar.shake && s >= w.jar.shake && dt > 0 ? 1 : 0)) * Math.exp(-dt * 0.30);
      if (this.was < w.jar.shake && s >= w.jar.shake && dt > 0) this.jolt = 1;
      this.jolt *= Math.exp(-dt * 2.4);
      this.yaw = input.yaw; this.was = s;
      this.spin += dt * (0.10 + 1.9 * this.stir); this.fallen += dt * (0.035 + 0.05 * this.stir);
      if (this.jolt > 0.004) { const k = this.jolt * 0.11 * Math.sin(T * 19), about = qrot(pose.q, [0, w.jar.floor, 0]); const c = add(pose.p, about), q = qmul(axis([0, 0, 1], k), pose.q); pose = { p: add(sub(c, qrot(q, [0, w.jar.floor, 0])), [k * 1.6, 0, 0]), q }; }
    }
    const stays = w.first !== 'hand', roam = stays ? smooth(0, 0.4, lift) : 0;
    /** The real thing, as photographed: before it has moved, and once it is back. */
    const real = Math.max(1 - smooth(0.05, 0.6, lift), smooth(0.86, 1, back));
    const on = (track?: Track, none = 0) => much(track, s, none) * lift;

    // ---- what stands up
    const figures: Figure[] = !w.pops ? [] : data.pops.map((p, i) => {
      const how = w.pops?.[i], up = how ? on(how.up) : 0, swell = p.float ? up : 0, mid = (p.at[0] + p.at[2]) / 2;
      const goes = w.route?.pop === i ? sub(this.travelled(s), this.travelled(-1)) : w.pen?.pop === i ? this.writing(s, on(w.pen.on), p) : null;
      return {
        box: p.at, foot: p.hinge, round: p.round, only: p.round ? (p.inside ? 1 : -1) : 0, gone: Math.min(1, up * 12), lean: up * (how?.angle ?? (p.up ? 1.5 : 1.3)), lift: (typeof how?.lift === 'object' ? on(how.lift) : up * (how?.lift ?? 0)) + (goes ? goes[2] : 0),
        roll: swell * 0.05 * Math.sin(T * 1.1 + i * 2), bob: swell * (0.010 * Math.sin(T * 1.5 + i * 1.7) + 0.004),
        x: ((goes ? goes[0] : 0) + much(how?.x, s)) * lift, y: ((goes ? goes[1] : 0) + much(how?.y, s)) * lift, pivot: how?.pivot ?? mid, turn: how?.turn ? much(how.turn, s) : 0,
      };
    });
    const stands = figures.filter((g) => g.gone > 0);
    /** Where a point of the drawing is, once the part it belongs to has stood up. */
    const stood = (v: V3, pop?: number): V3 => {
      const g = pop === undefined ? undefined : figures[pop];
      if (!g || g.gone <= 0) return v;
      const c = Math.cos(g.lean), n = Math.sin(g.lean), h = v[1] - g.foot, x = v[0] - g.pivot, a = Math.cos(g.turn), b = Math.sin(g.turn);
      return [g.pivot + g.x + x * a - h * c * b + n * b * v[2], g.foot + g.y + x * b + h * c * a - n * a * v[2], h * n + g.lift + c * v[2]];
    };

    // ---- light and air
    const look = this.lookAt(s), own = on(w.world), sky = w.sky ? on(w.sky) : own, page = w.page ? much(w.page, s) : 1;
    const dim = much(w.dim, s), flat = mix3(L.paper, w.ink ?? INK, dim);
    poseMatrix(pose, this.M);
    const M = this.M, toRoom = (v: V3): V3 => [M[0] * v[0] + M[4] * v[1] + M[8] * v[2], M[1] * v[0] + M[5] * v[1] + M[9] * v[2], M[2] * v[0] + M[6] * v[1] + M[10] * v[2]];
    const place = (v: V3): V3 => add(toRoom(v), pose.p);
    const from = norm(look.from), key = mix3(WINDOW, add(pose.p, mul(toRoom(from), 9)), own);
    const keyCol = mix3(DAY.key, look.key, own), hi = mix3(DAY.hi, look.hi, own), lo = mix3(DAY.lo, look.lo, own);
    // what the same light makes of a white page lying where the piece lies
    const day = mix3([1, 1, 1], add(mul(look.hi, 1.15), mul(look.key, Math.max(from[2], 0) * 0.95)), own);
    const lamp = w.lamp ? on(w.lamp.on) * (1 - (w.lamp.flicker ?? 0) * (0.5 + 0.5 * Math.sin(T * 9.1) * Math.sin(T * 5.3 + 1))) : 0;
    /** Where the light that throws the letters' shadows is, from the middle of the piece. */
    const cast = w.lamp && lamp > 0.1 ? norm(stood(w.lamp.at, w.lamp.pop)) : from;
    const shine = w.shine ? mul(w.shine.col, on(w.shine.on)) : [0, 0, 0] as V3;
    const rise = data.rise ? on(w.rise) : 0, raise = w.raise ? w.raise.high * on(w.raise.on) : 0, cold = on(w.cold), wet = w.wet ? on(w.wet.on) : 0;
    const wave = w.wave ? [much(w.wave.at, s), w.wave.soft] : [9, 0.1];
    // by day the wood is just as its photograph has it; in a world of its own the lights are the scene's, and only the hue is kept
    const own1 = w.match ?? [1, 1, 1], match = mix3(own1, mix3([1, 1, 1], mul(own1, 1 / own1[0]), 0.5), own);
    // the cord goes with the piece in the hand; on the page it is the photograph's own
    const jar = w.jar ? on(w.jar.on) : 0, gone = 1 - (stays ? smooth(0.6, 1, jar) : smooth(0.02, 0.10, inHand));

    // ---- projection, off centre so it agrees with the photograph's place on the page
    const zn = 0.05, zf = 60, P = this.P;
    P.fill(0);
    P[0] = (2 * cam.f) / L.w; P[5] = (2 * cam.f) / L.h;
    P[8] = -((2 * cam.x) / L.w - 1); P[9] = -(1 - (2 * cam.y) / L.h);
    P[10] = -(zf + zn) / (zf - zn); P[11] = -1; P[14] = (-2 * zf * zn) / (zf - zn);

    if (!stays) this.cord?.move(pose, dt, 0, smooth(0.05, 0.75, closing ? Math.max(inHand, 0.001) : lift), T);
    else if (jar > 0) this.cord?.move(pose, dt, 0, Math.max(jar, 0.001), T);

    // ---- draw
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    const fogged = own * look.fog[0] * story;
    const use = (p: Program): Use => {
      gl.useProgram(p.p);
      const u = p.u;
      const m4 = (k: string, v: Float32Array) => u[k] && gl.uniformMatrix4fv(u[k], false, v);
      const v1 = (k: string, v: number) => { if (u[k]) gl.uniform1f(u[k], v); };
      const v2 = (k: string, a: number, b: number) => { if (u[k]) gl.uniform2f(u[k], a, b); };
      const v3 = (k: string, v: readonly number[]) => { if (u[k]) gl.uniform3f(u[k], v[0], v[1], v[2]); };
      const v4 = (k: string, a: number, b: number, d: number, e: number) => { if (u[k]) gl.uniform4f(u[k], a, b, d, e); };
      const bind = (k: string, unit: number, t: WebGLTexture) => { if (!u[k]) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[k], unit); };
      m4('uP', P); m4('uM', M);
      v4('uSize', W, H, data.size[2], thick); v3('uHole', data.hole ?? [0, 0, 0]);
      v3('uKey', key); v3('uKeyCol', keyCol); v3('uAmbHi', hi); v3('uAmbLo', lo); v1('uFall', 0);
      if (w.lamp) v3('uLamp', place(stood(w.lamp.at, w.lamp.pop)));
      v3('uLampCol', w.lamp ? mul(w.lamp.col, lamp) : [0, 0, 0]); v1('uReach', lamp > 0 && w.lamp ? w.lamp.reach : 0);
      v4('uFog', look.low[0], look.low[1], look.low[2], fogged); v2('uFogFrom', Math.max(0.6, len(pose.p) * 0.55), look.fog[1]);
      v3('uHorizon', look.low); v3('uMid', look.mid); v3('uZenith', look.high); v3('uSunCol', look.sun); v3('uSunB', norm(look.sunAt)); v3('uBand', look.band);
      v1('uRise', rise); v1('uTime', T); v1('uCold', cold); v3('uShineCol', shine); v2('uWave', wave[0], wave[1]);
      bind('uHigh', 0, tex.high); bind('uSunlit', 1, tex.sun);
      return { v1, v2, v3, v4, tex: bind, u };
    };
    const m3 = (at_: WebGLUniformLocation | null, h: number[]) => gl.uniformMatrix3fv(at_, false, [h[0], h[3], h[6], h[1], h[4], h[7], h[2], h[5], h[8]]);

    /** What is behind everything: the page in its photograph, or the sky and the ground. */
    const behind = () => {
      const { v1, v2, v3, v4, tex: bind, u } = use(this.progs.plate);
      bind('uPhoto', 2, tex.photo); bind('uPage', 3, tex.page); bind('uCut', 4, tex.cut);
      v2('uView', L.w, L.h); v2('uPhotoSize', data.photo[0], data.photo[1]);
      v1('uDpr', gl.drawingBufferWidth / L.w); v1('uPlate', page); v1('uBlur', stays ? 0 : smooth(0, 0.6, inHand)); v1('uSky', sky);
      v1('uStars', look.stars); v1('uShadow', stays ? 0 : smooth(0, 0.12, inHand) * (1 - sky));
      v1('uOpen', data.maps.includes('cut') ? 1 : 0); v1('uCord', this.cord ? 1 : 0); v1('uGone', stays ? 0 : 1);
      v1('uRoam', roam); v3('uDay', day); v1('uFocus', Math.max(0.4, len(pose.p)));
      v4('uCover', c.x, c.y, c.k, 0);
      // the photograph's own frame on the first screen and the last, the whole of the screen in between
      const open = smooth(0, 0.45, s) * (1 - smooth(0.55, 1, back)) * (stays ? 1 : 0);
      v4('uRect', mix(box.x, 0, open), mix(box.y, 0, open), mix(box.x + box.w, L.w, open), mix(box.y + box.h, L.h, open)); v1('uSoft', !L.air ? 0.001 : closing ? L.air * 0.7 : SOFT);
      v3('uCam', [cam.f, cam.x, cam.y]);
      m3(u.uFrom, data.fromPhoto); if (u.uTo) m3(u.uTo, data.toPhoto);
      gl.uniformMatrix4fv(u.uBoard, false, M);
      if (u.uTurn) gl.uniformMatrix3fv(u.uTurn, false, w.upright ? UPRIGHT : LEVEL);
      const k = data.knot;
      if (k) v4('uKnot', (k[0] + k[2]) / 2, (k[1] + k[3]) / 2, (k[2] - k[0]) / 2 * 1.15, (k[3] - k[1]) / 2 * 1.15); else v4('uKnot', 0, 0, 0, 0);
      // the page while there is one; after that a wall a little way behind it
      const onPage = page > 0.02;
      v3('uPageP', onPage ? add(inBook.p, qrot(inBook.q, [0, 0, -thick - 0.01])) : add(pose.p, [0, 0, -1.5]));
      v3('uPageN', onPage ? qrot(inBook.q, [0, 0, 1]) : [0, 0, 1]);
      v1('uWall', 1 - page);
      v4('uLand', look.hills, look.cloud, look.floor, GROUND[w.ground ?? 'none']);
      v3('uBgA', flat); v3('uBgB', mul(flat, mix(1, mix(0.86, 0.5, dim), smooth(0, 0.4, story))));
      v2('uGlow', L.room.x + L.room.w / 2, L.room.y + L.room.h * 0.45);
      if (this.cord && u.uTassel) {
        const pts = new Float32Array(24);
        if (this.cord.chain.length) this.cord.along().forEach((p, i) => pts.set(place(p), i * 3));
        gl.uniform3fv(u.uTassel, pts);
      }
      v2('uAir', 0, 1);
      gl.depthFunc(gl.LEQUAL); draw(gl, this.meshes.quad); gl.depthFunc(gl.LESS);
    };
    // It is as far away as things go, so it can come after the wood and cost nothing where that covers it. The jar is seen through, so not there.
    const early = jar > 0;
    gl.enable(gl.DEPTH_TEST);
    if (early) behind();

    const glass = (near: number) => {
      const j = w.jar as NonNullable<World['jar']>, { v1, v2, v3, v4 } = use(this.progs.glass);
      v4('uJar', j.r, j.floor, j.dome, jar); v3('uCam', [cam.f, cam.x, cam.y]); v2('uView', L.w, L.h); v1('uDpr', gl.drawingBufferWidth / L.w); v1('uNear', near);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      draw(gl, this.meshes.quad);
      gl.disable(gl.BLEND);
    };
    if (jar > 0) { gl.disable(gl.DEPTH_TEST); glass(0); gl.enable(gl.DEPTH_TEST); }
    /** What the wood itself needs, lying flat or standing up. */
    const wood = ({ v1, v2, v3, v4, tex: bind, u }: Use) => {
      bind('uWood', 2, tex.wood); bind('uLines', 3, tex.lines); bind('uWhen', 4, tex.time); bind('uPhoto', 5, tex.photo);
      bind('uWater', 6, tex.water); bind('uShine', 7, tex.glow); bind('uFigure', 8, tex.stand); bind('uCut', 9, tex.cut);
      v4('uLine', texel.lines[0], texel.lines[1], texel.wood[0], texel.wood[1]); v3('uMap', texel.map);
      v1('uWritten', w.written ? much(w.written, s) : 2); v1('uBlank', on(w.blank)); v1('uEmber', w.shine?.embers ? 1 : 0); v1('uTone', w.tone ? 1 : 0); v3('uInk', [0.018, 0.0105, 0.008]);
      v1('uSnow', w.cold ? cold : on(w.snow));
      v1('uWet', wet); v3('uWaterCol', w.wet?.col ?? [0, 0, 0]);
      v1('uOpen', data.maps.includes('cut') ? 1 : 0);
      v1('uPhotoMix', real); v3('uMatch', match); v1('uTied', stays ? 1 - smooth(0, 0.5, jar) : 0); v3('uDay', day);
      if (u.uTo) m3(u.uTo, data.toPhoto);
      v2('uPhotoSize', data.photo[0], data.photo[1]);
      v3('uSunL', from); v1('uStood', Math.max(0, raise)); v3('uCast', cast);
      v1('uBack', 0);
    };
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    {
      const to = use(this.progs.wood);
      wood(to);
      gl.uniform1i(to.u.uFigures, stands.length);
      if (stands.length) {
        const boxes = new Float32Array(32), feet = new Float32Array(32), moves = new Float32Array(16);
        stands.forEach((g, i) => { boxes.set(g.box, i * 4); feet.set([g.foot, g.lean, g.lift / Math.max(from[2], 0.2), g.gone], i * 4); moves.set([g.x, g.y], i * 2); });
        gl.uniform4fv(to.u.uBoxes, boxes); gl.uniform4fv(to.u.uStands, feet); if (to.u.uMoves) gl.uniform2fv(to.u.uMoves, moves);
      }
      draw(gl, this.meshes.face);
      if (dot([M[8], M[9], M[10]], pose.p) > -0.4) { to.v1('uBack', 1); draw(gl, this.meshes.back); }
    }
    if (stands.length) {
      const to = use(this.progs.figure);
      wood(to);
      stands.forEach((g) => {
        to.v4('uBox', g.box[0], g.box[1], g.box[2], g.box[3]); to.v4('uStand', g.foot, g.lean, 0, g.lift + 0.002); to.v4('uMove', g.x, g.y, g.pivot, g.turn); to.v2('uLean', g.roll, g.bob); to.v1('uOnly', g.only);
        const [a, b] = [g.round?.[0] ?? [9, 9, 1, 1], g.round?.[1] ?? [9, 9, 1, 1]];
        if (to.u.uRound) gl.uniform4fv(to.u.uRound, new Float32Array([...a, ...b]));
        draw(gl, this.meshes.sheet);
      });
    }
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    if (real < 1) {
      const { v1, tex: bind } = use(this.progs.edge);
      bind('uWood', 2, tex.wood); v1('uSawn', w.sawn ? 1 : 0);
      draw(gl, this.meshes.edge);
    }
    if (jar > 0 && w.jar) {
      const { v1, v2, v3, v4 } = use(this.progs.foot);
      v4('uJar', w.jar.r, w.jar.floor, w.jar.dome, jar); v3('uCam', [cam.f, cam.x, cam.y]); v2('uView', L.w, L.h); v1('uDpr', gl.drawingBufferWidth / L.w);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      draw(gl, this.meshes.quad);
      gl.disable(gl.BLEND);
    }
    const relief = (way: number, start: number, till: number) => {
      const { v1, v2, v3, v4, tex: bind } = use(this.progs.relief);
      bind('uWood', 2, tex.wood); bind('uLines', 3, tex.lines); bind('uCut', 9, tex.cut);
      v4('uLine', texel.lines[0], texel.lines[1], texel.wood[0], texel.wood[1]); v3('uInk', [0.018, 0.0105, 0.008]); v3('uTop', w.raise?.top ?? [0.022, 0.013, 0.010]);
      v1('uWay', way); v2('uSpan', start, till);
      draw(gl, this.meshes.layers, 1);
    };
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    if (data.maps.includes('cut') && real < 1) relief(2, -0.001, -thick);
    if (raise > 0.0004) relief(1, raise, 0); else if (raise < -0.0004) relief(0, 0.0006, raise);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    const grown = on(w.trees);
    if (this.meshes.trees && grown > 0) { const { v1 } = use(this.progs.tree); v1('uGrow', grown); draw(gl, this.meshes.trees); }
    if (!early) behind();
    if (this.cord && gone < 1) {
      if (gone > 0) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); }
      const { v1 } = use(this.progs.cord);
      v1('uGone', gone);
      this.cord.draw((v) => v1('uPitch', v), (joints) => {
        const t = use(this.progs.tassel);
        gl.uniform3fv(t.u.uT, joints); t.v1('uGone', gone); t.v3('uRef', norm([0.3, 0.1, 1]));
      });
      gl.disable(gl.BLEND);
    }

    // ---- what is made of light and air
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (w.route && this.meshes.dots) {
      const { v1 } = use(this.progs.dot);
      v1('uWhen', s); v1('uMuch', on(w.route.dots));
      draw(gl, this.meshes.dots);
    }
    const b = w.beams, beam = b ? on(b.on) : 0;
    if (b && beam > 0) {
      const { v1, v2, v3, tex: bind } = use(this.progs.beam);
      bind('uLines', 3, tex.lines); bind('uCut', 9, tex.cut);
      v1('uWay', data.maps.includes('cut') ? 2 : 0); v1('uFar', b.far); v2('uSlant', b.lean[0] * b.far, b.lean[1] * b.far); v3('uShineCol', mul(b.col, beam));
      draw(gl, this.meshes.layers, BEAMS);
    }
    for (const h of w.halos ?? []) {
      const a = on(h.on);
      if (a <= 0) continue;
      const { v2, v3, v4 } = use(this.progs.halo), p = place(stood(h.at, h.pop));
      if (p[2] > -0.1) continue;
      const by = 1 - 0.05 / Math.max(0.2, len(p)); // a breath nearer than what it shines round
      v4('uAt', p[0] * by, p[1] * by, p[2] * by, h.size * (0.6 + 0.4 * Math.min(a, 1))); v3('uTint', mul(h.col, a * (h.rays ? 1 : 0.97 + 0.03 * Math.sin(T * 3)))); v2('uRay', h.rays ?? 0, T * 0.04);
      draw(gl, this.meshes.layers, 1);
    }
    const n = this.sprites(T, on(w.birds?.on));
    if (n) { use(this.progs.sprite); draw(gl, this.meshes.marks, n); }
    if (w.air && this.meshes.fall) {
      const eye = qrot(qconj(pose.q), mul(pose.p, -1));
      for (const a of w.air) {
        const many = on(a.on);
        if (many <= 0) continue;
        const { v1, v3 } = use(this.progs.fall);
        v3('uEye', eye); v3('uBoxed', a.box); v3('uWind', a.wind); v1('uKind', KIND[a.kind]); v1('uBig', a.big); v1('uMuch', many);
        v3('uTint', a.tint); v3('uTint2', a.tint2 ?? a.tint);
        draw(gl, this.meshes.fall, a.n);
      }
    }
    if (jar > 0 && w.jar && this.meshes.flakes) {
      const { v1, v3, v4 } = use(this.progs.flake);
      v4('uJar', w.jar.r, w.jar.floor, w.jar.dome, jar); v1('uSpin', this.spin); v1('uFallen', this.fallen); v1('uMuch', 0.30 + 0.75 * this.stir); v1('uBig', 0.030); v1('uKind', 0);
      v3('uTint', add(mul(look.key, 0.55), mul(look.hi, 0.7))); v3('uTint2', [0, 0, 0]);
      draw(gl, this.meshes.flakes);
      gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
      glass(1);
      gl.enable(gl.DEPTH_TEST);
    }
    gl.depthMask(true); gl.disable(gl.BLEND);

    const black = w.black ? much(w.black, s) : 0;
    if (black > 0.002) {
      gl.disable(gl.DEPTH_TEST);
      use(this.progs.plate).v2('uAir', -1, black);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      draw(gl, this.meshes.quad);
      gl.disable(gl.BLEND);
    }

    // Everything dissolves before the line of words, into the flat colour it stands on.
    const wide = L.last.w < L.w, air = L.air > 0 ? smooth(0.26, 0.42, s) * (wide ? 1 - smooth(0.4, 0.9, back) : 1) : 0;
    if (air > 0.002) {
      gl.disable(gl.DEPTH_TEST);
      const { v2 } = use(this.progs.plate);
      v2('uAir', L.air, air);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      const top = Math.ceil(L.air * 1.85 * (gl.drawingBufferHeight / L.h)); // only as far down as it reaches
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, gl.drawingBufferHeight - top, gl.drawingBufferWidth, top);
      draw(gl, this.meshes.quad);
      gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }

  /** The birds. */
  private sprites(T: number, much_: number): number {
    const gl = this.gl, b = this.world.birds;
    if (!b || much_ < 0.01) return 0;
    const at: number[] = [], look: number[] = [];
    for (let i = 0; i < 5; i++) {
      const a = T * 0.16 + i * 0.42, r = b.r * (1 + 0.18 * i), w = wings(T, i);
      at.push(b.at[0] + Math.cos(a + 2.2) * r, b.at[1] + Math.sin(a + 2.2) * r * 0.6, b.at[2] + 0.06 * Math.sin(i * 2.1) + 0.02 * Math.sin(T + i) - 0.003 * w.beat, b.big * (1 + 0.2 * (i % 3)));
      look.push(3 + w.lean, much_ * 0.9, w.arm, w.hand);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.meshes.marks.buffers[1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(at));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.meshes.marks.buffers[2]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(look));
    return at.length / 4;
  }

  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

/** How bird number `i` holds its wings. It glides, and beats now and then (as in bookmark-scene.ts). */
const wings = (T: number, i: number) => {
  const turn = T * (6.2 + i * 0.35) + i * 2.1, go = 0.14 + 0.86 * smooth(-0.35, 0.35, Math.sin(T * 0.75 + i * 1.7));
  return { beat: go * Math.sin(turn), arm: 0.27 + go * 0.34 * Math.sin(turn), hand: -0.03 + go * 0.40 * Math.sin(turn - 0.55), lean: 0.12 * Math.sin(T * 0.4 + i * 1.3) - 0.05 };
};

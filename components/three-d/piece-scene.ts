// Any piece in the shop, drawn live: it lifts out of the real photograph it is lying in, the laser draws
// it, it opens into a world of its own (piece-worlds), and it goes back into the photograph. `s` is how far
// the visitor has scrolled, in screens. The Adventurer's Bookmark has an older scene of its own.

import { BEATS as B } from './beats';
import { dataTexture, draw, finish, mesh, program, texture, type Mesh, type Program } from './gl';
import { hex } from './hex';
import {
  add, axis, clamp, curve, dot, ease, euler, len, lookAt, mix, mix3, mixPose, mul, norm,
  poseMatrix, qconj, qmul, qrot, smooth, type Pose, type V3,
} from './math';
import { Cord } from './piece-cord';
import type { Map as Name, PieceData, PieceFiles } from './piece-files';
import * as S from './piece-shaders';
import { WORLDS, type World } from './piece-worlds';
import type { Box, Input, Layout, Scene, Turn } from './stage-engine';
import type { Picture } from './start';

/** How far down the photograph's top edge dissolves on a phone. The same in the stylesheet (.stage__photo img). */
const SOFT = 36;
const DARK_A = hex('#3a2a1c'), DARK_B = hex('#120d09');
const GROUND = { none: 0, cloud: 0, sea: 1, snow: 2, library: 3, wood: 4 } as const;
const KIND = { snow: 0, leaf: 1, spark: 2, mist: 3 } as const;
const LEVEL = [1, 0, 0, 0, 1, 0, 0, 0, 1], UPRIGHT = [1, 0, 0, 0, 0, 1, 0, -1, 0]; // the sky over its face, or over its top edge
const SHEETS = 5, BEAMS = 24;

type Use = {
  u: Program['u'];
  v1: (k: string, v: number) => void;
  v2: (k: string, a: number, b: number) => void;
  v3: (k: string, v: readonly number[]) => void;
  v4: (k: string, a: number, b: number, c: number, d: number) => void;
  tex: (k: string, unit: number, t: WebGLTexture) => void;
};
/** A part of the drawing that stands up: its box on the piece, its foot, how far it leans and floats, how far along it is. */
type Figure = { box: readonly number[]; foot: number; lean: number; lift: number; gone: number; roll: number; bob: number; round?: number[][]; only: number };

export class PieceScene implements Scene {
  private world: World;
  private progs: Record<string, Program> = {};
  private tex = {} as Record<Name | 'photo' | 'page' | 'wood' | 'lines', WebGLTexture>;
  private meshes!: { quad: Mesh; face: Mesh; back: Mesh; edge: Mesh; layers: Mesh; sheet: Mesh; marks: Mesh; trees?: Mesh; fall?: Mesh };
  private cord: Cord | null = null;
  private layout!: Layout;
  private P = new Float32Array(16);
  private M = new Float32Array(16);
  private pathSmooth!: V3[];
  private clock = 0;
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
    const make = (name: string, vs: string, fs: string) => { p[name] = program(gl, vs, fs); };
    make('plate', S.PLATE_VS, S.PLATE_FS);
    make('wood', S.WOOD_VS, S.WOOD_FS);
    make('edge', S.EDGE_VS, S.EDGE_FS);
    make('sprite', S.SPRITE_VS, S.SPRITE_FS);
    make('cord', S.CORD_VS, S.CORD_FS);
    make('tassel', S.TASSEL_VS, S.TASSEL_FS);
    if (w.pops) make('figure', S.FIGURE_VS, S.FIGURE_FS);
    if (w.raise || w.beams) make('relief', S.RELIEF_VS, S.RELIEF_FS);
    if (w.beams) make('beam', S.BEAM_VS, S.BEAM_FS);
    if (w.trees) make('tree', S.TREE_VS, S.TREE_FS);
    if (w.air) make('fall', S.FALL_VS, S.FALL_FS);
    if (w.halos) make('halo', S.HALO_VS, S.HALO_FS);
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
    for (const m of plain) { this.tex[m] = dataTexture(gl, w, h, out[m], m !== 'time'); await turn(); }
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
    // The camera follows a calmer line than the laser does.
    const raw = data.path;
    this.pathSmooth = raw.map((_, i) => {
      let x = 0, y = 0, sum = 0;
      for (let k = -16; k <= 16; k++) {
        const p = raw[clamp(i + k, 0, raw.length - 1)], g = Math.exp(-(k * k) / 90);
        x += p[0] * g; y += p[1] * g; sum += g;
      }
      return [x / sum, y / sum, 0];
    });

    const grid = (nx: number, ny: number) => {
      const xy = new Float32Array((nx + 1) * (ny + 1) * 2), idx = new Uint32Array(nx * ny * 6);
      for (let j = 0, o = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { xy[o++] = (i / nx - 0.5) * (w + 0.006); xy[o++] = (j / ny - 0.5) * (h + 0.006); }
      for (let j = 0, o = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
        idx.set([a, b, c, b, d, c], o); o += 6;
      }
      return mesh(gl, [[0, 2, xy]], idx);
    };
    const hilly = data.maps.includes('high'), fine = 26700, nx = Math.round(Math.sqrt((fine * w) / h));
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

  frame(s: number, dt: number, input: Input) {
    const { gl, layout: L, data, world: w, W, H, T: thick, tex, texel } = this;
    this.clock += dt;
    const T = this.clock, tall = 2 * H, broad = 2 * W;

    // ---- the photograph's own camera, wherever the page has put the photograph
    const closing = s > 3;
    const c = this.cover(closing ? L.last : L.photo);
    const photoCam = { f: data.focal * c.k, x: c.x + (data.photo[0] / 2) * c.k, y: c.y + (data.photo[1] / 2) * c.k };
    const [rx, ry, rz] = data.rot, ra = Math.hypot(rx, ry, rz) || 1;
    const inBook: Pose = { p: data.pos as V3, q: axis([rx / ra, ry / ra, rz / ra], ra) };

    // ---- where the camera is for each part of the story
    const back = 1 - ease((s - B.book) / (B.end - B.book - 0.05));
    const lift = closing ? back : ease(input.lift);
    const story = closing ? smooth(0, 0.7, back) : smooth(0.12, B.bench, s);
    const roomCam = { f: L.lens, x: L.room.x + L.room.w / 2, y: L.room.y + L.room.h / 2 };
    const cam = { f: mix(photoCam.f, roomCam.f, story), x: mix(photoCam.x, roomCam.x, story), y: mix(photoCam.y, roomCam.y, story) };
    /** How far off the whole piece fits into a box. */
    const fits = (r: Box, fill: number) => Math.max((cam.f * tall) / (r.h * fill), (cam.f * broad) / (r.w * 0.816));

    // held up in the light, turning slowly
    const hang = (r: Box, fill: number, turn: number): Pose => {
      const d = fits(r, fill), tilt = this.cord ? 0.11 : 0, off = this.cord ? [0.17, -0.12] : [0, 0];
      return {
        p: [((r.x + r.w / 2 - cam.x) / cam.f) * d + off[0], (-(r.y + r.h / 2 - cam.y) / cam.f) * d + off[1], -d],
        q: qmul(euler(-0.10 + 0.05 * Math.sin(T * 0.8) + input.pitch + input.tiltX, 0, tilt + 0.02 * Math.sin(T * 0.5)),
          axis([0, 1, 0], turn + input.yaw + input.tiltY)),
      };
    };
    const sway = 0.34 * Math.sin(T * 0.62 + 0.5);
    let pose: Pose;
    if (!closing) {
      pose = mixPose(inBook, hang(L.hero, 0.90, sway), lift);
      pose.p = add(pose.p, [0, 0, 1.15 * Math.sin(Math.PI * clamp(input.lift)) * (1 - smooth(0.6, 1, lift))]);
    } else pose = mixPose(inBook, hang(L.room, 0.82, sway + (1 - smooth(B.land, B.real + 0.15, s)) * -2.2), lift);

    // on the bench, following the laser
    const q = clamp((s - B.laser) / (B.drawn - B.laser));
    const laser = s < B.laser ? 0 : mix(0.0, 1.03, Math.pow(q, 0.92));
    const path = data.path, at = clamp(laser * path.length - 0.5, 0, path.length - 1);
    const spot = curve(path.map(([x, y]) => [x, y, 0] as V3), at), aim = curve(this.pathSmooth, at);
    const wide = Math.max((cam.f * tall) / (L.room.h * 0.92), (cam.f * broad) / (L.room.w * 0.9)), closeUp = (cam.f * 1.7) / Math.min(L.room.w, L.room.h * 0.8);
    const near = smooth(B.bench + 0.1, B.laser + 0.2, s) * (1 - smooth(0.74, 1, q));
    const dist = mix(wide, closeUp, near), over = mix3([0, 0, 0], [aim[0] * 0.75, aim[1] + 0.15, 0], near);
    const bench = lookAt(add(over, [0.10 * dist * near, -0.42 * dist * near - 0.02, dist * (1 - 0.08 * near)]), over, [0, 1, 0]);
    pose = mixPose(pose, bench, closing ? 0 : smooth(0.15, B.bench + 0.1, s));

    // through its world
    const f = clamp((s - B.fly) / (B.land - B.fly)), leaving = 1 - smooth(B.land - 0.02, B.real - 0.05, s);
    const on = ([a, b]: readonly [number, number]) => ease((f - a) / (b - a)) * leaving;
    const inFlight = smooth(B.drawn, B.fly + 0.12, s) * (1 - smooth(B.land, B.real, s));
    const eyeAt = clamp(f) * (w.eyes.length - 1), tip = w.upright ? 0 : smooth(w.tip?.[0] ?? 0, w.tip?.[1] ?? 0.42, f);
    const up = w.ups ? norm(curve(w.ups, clamp(f) * (w.ups.length - 1))) : norm([0, 1 - tip, tip + 0.0001]);
    const breath: V3 = [0.012 * Math.sin(T * 0.5), 0, 0.010 * Math.sin(T * 0.37 + 1)];
    const fly = lookAt(add(curve(w.eyes, eyeAt), breath), curve(w.to, eyeAt), up);
    if (inFlight > 0) pose = mixPose(pose, fly, inFlight);
    const rise = data.rise ? on([0.1, 0.5]) * (w.rise ?? 1) : 0, raise = w.raise ? on([0.08, 0.42]) : 0;
    const arrive = smooth(0.06, 0.40, f) * inFlight;

    // ---- light and air
    const night = smooth(0.2, B.bench, s) * (s < B.fly + 0.7 ? 1 : 0);
    const dark = smooth(0.2, B.bench, s) * (1 - smooth(B.fly + 0.02, B.fly + 0.36, s));
    const sky = smooth(B.fly, B.fly + 0.4, s) * (1 - smooth(B.land + 0.02, B.real, s));
    const plate = closing ? smooth(B.book - 0.05, B.book + 0.3, s) : 1 - smooth(0.12, 0.5, s);
    const blur = smooth(0, 0.6, lift);
    poseMatrix(pose, this.M);
    const M = this.M, toRoom = (v: V3): V3 => [M[0] * v[0] + M[4] * v[1] + M[8] * v[2], M[1] * v[0] + M[5] * v[1] + M[9] * v[2], M[2] * v[0] + M[6] * v[1] + M[10] * v[2]];
    const place = (v: V3): V3 => add(toRoom(v), pose.p);
    const sunL = norm(w.from ?? data.sun);
    // a window by day, a lamp at the bench, and the light of its own world
    const bulb = add(pose.p, toRoom([-1.9, mix(0.6, aim[1] + 1.1, near), 1.5]));
    const key = mix3(mix3([-5.2, 5.6, 3.4], bulb, dark), add(pose.p, mul(toRoom(sunL), 9)), arrive);
    // the cord goes on last, so there is none while it is still plain wood
    const gone = closing ? 1 - smooth(B.real - 0.12, B.real + 0.02, s) : smooth(0.22, 0.42, s);
    const keyCol = mix3(mix3([1.04, 0.98, 0.88], [2.9, 2.05, 1.25], dark), w.key, sky);
    const hi = mul(mix3([0.42, 0.43, 0.45], w.hi, sky), mix(1, 0.22, dark)), lo = mul(mix3([0.29, 0.26, 0.225], w.lo, sky), mix(1, 0.20, dark));
    const hot = smooth(B.laser - 0.02, B.laser + 0.03, s) * (1 - smooth(0.93, 1, q));
    const keep = closing ? 1 : 1 - smooth(0.28, B.bench, s);
    const drawn = closing || s > B.drawn ? 2 : laser;
    const lamp = w.lamp ? on(w.lamp.on) * (1 - (w.lamp.flicker ?? 0) * (0.5 + 0.5 * Math.sin(T * 9.1) * Math.sin(T * 5.3 + 1))) : 0;
    /** Where the light that throws the letters' shadows is, from the middle of the piece. */
    const cast = w.lamp ? norm(w.lamp.at) : sunL;
    const shine = w.shine ? mul(w.shine, on(w.shineOn ?? [0.4, 0.6])) : [0, 0, 0] as V3;

    // ---- what stands up
    const figures: Figure[] = !w.pops || inFlight <= 0 ? [] : data.pops.map((p, i) => {
      const how = w.pops?.[i] ?? {}, up = on(how.on ?? [0.2, 0.55]);
      const swell = p.float ? up : 0;
      return {
        box: p.at, foot: p.hinge, round: p.round, only: p.round ? (p.inside ? 1 : -1) : 0, gone: Math.min(1, up * 8), lean: up * (how.angle ?? (p.up ? 1.5 : 1.3)), lift: up * (how.lift ?? 0),
        roll: swell * 0.05 * Math.sin(T * 1.1 + i * 2), bob: swell * (0.010 * Math.sin(T * 1.5 + i * 1.7) + 0.004),
      };
    }).filter((g) => g.gone > 0);

    // ---- projection, off centre so it agrees with the photograph's place on the page
    const zn = 0.05, zf = 40, P = this.P;
    P.fill(0);
    P[0] = (2 * cam.f) / L.w; P[5] = (2 * cam.f) / L.h;
    P[8] = -((2 * cam.x) / L.w - 1); P[9] = -(1 - (2 * cam.y) / L.h);
    P[10] = -(zf + zn) / (zf - zn); P[11] = -1; P[14] = (-2 * zf * zn) / (zf - zn);

    const flat = Math.max(closing ? 0 : smooth(0.2, B.bench, s), inFlight);
    this.cord?.move(pose, dt, flat, closing ? Math.max(back, 0.001) : smooth(0.05, 0.75, lift), T);

    // ---- draw
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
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
      v3('uKey', key); v3('uKeyCol', keyCol); v3('uAmbHi', hi); v3('uAmbLo', lo); v1('uFall', 0.55 * dark);
      if (w.lamp) v3('uLamp', place(w.lamp.at));
      v3('uLampCol', w.lamp ? mul(w.lamp.col, lamp) : [0, 0, 0]); v1('uReach', lamp > 0 && w.lamp ? w.lamp.reach : 0);
      v4('uFog', w.sky.low[0], w.sky.low[1], w.sky.low[2], sky * (w.fog?.[0] ?? 0) * smooth(0.18, 0.55, f)); v2('uFogFrom', Math.max(0.6, len(pose.p) * 0.55), w.fog?.[1] ?? 0.1);
      v3('uHorizon', w.sky.low); v3('uMid', w.sky.mid); v3('uZenith', w.sky.high); v3('uSunCol', w.sky.sun); v3('uSunB', norm(w.sky.at)); v3('uBand', w.sky.band ?? [0.26, 0.7, 6]);
      v1('uRise', rise); v1('uTime', T); v1('uCold', (w.cold ?? 0) * arrive); v3('uShineCol', shine);
      bind('uHigh', 0, tex.high); bind('uSunlit', 1, tex.sun);
      return { v1, v2, v3, v4, tex: bind, u };
    };
    const m3 = (at_: WebGLUniformLocation | null, h: number[]) => gl.uniformMatrix3fv(at_, false, [h[0], h[3], h[6], h[1], h[4], h[7], h[2], h[5], h[8]]);

    gl.disable(gl.DEPTH_TEST);
    {
      const { v1, v2, v3, v4, tex: bind, u } = use(this.progs.plate);
      bind('uPhoto', 2, tex.photo); bind('uPage', 3, tex.page); bind('uCut', 4, tex.cut);
      v2('uView', L.w, L.h); v2('uPhotoSize', data.photo[0], data.photo[1]);
      v1('uDpr', gl.drawingBufferWidth / L.w); v1('uPlate', plate); v1('uBlur', blur); v1('uSky', sky);
      v1('uStars', (w.sky.stars ?? 0) * smooth(0.12, 0.5, f)); v1('uShadow', smooth(0, 0.12, lift) * (closing ? 1 : 1 - smooth(0.14, B.bench, s)));
      v1('uOpen', data.maps.includes('cut') ? 1 : 0); v1('uCord', this.cord ? 1 : 0);
      v4('uCover', c.x, c.y, c.k, 0);
      const r = closing ? L.last : L.photo;
      v4('uRect', r.x, r.y, r.x + r.w, r.y + r.h); v1('uSoft', !L.air ? 0.001 : closing ? L.air * 0.7 : SOFT);
      v3('uCam', [cam.f, cam.x, cam.y]);
      m3(u.uFrom, data.fromPhoto);
      gl.uniformMatrix4fv(u.uBoard, false, M);
      if (u.uTurn) gl.uniformMatrix3fv(u.uTurn, false, w.upright ? UPRIGHT : LEVEL);
      const k = data.knot;
      if (k) v4('uKnot', (k[0] + k[2]) / 2, (k[1] + k[3]) / 2, (k[2] - k[0]) / 2 * 1.15, (k[3] - k[1]) / 2 * 1.15); else v4('uKnot', 0, 0, 0, 0);
      // the page while there is one; after that a wall a little way behind it
      const onPage = plate > 0.02;
      v3('uPageP', onPage ? add(inBook.p, qrot(inBook.q, [0, 0, -thick - 0.01])) : add(pose.p, [0, 0, -1.5]));
      v3('uPageN', onPage ? qrot(inBook.q, [0, 0, 1]) : [0, 0, 1]);
      v1('uWall', 1 - plate); v3('uDawn', mix3(w.sky.dawn ?? [0.20, 0.085, 0.060], [1, 1, 1], f > 0.5 ? 1 : smooth(0.15, 1, sky)));
      v4('uLand', w.sky.hills ?? 0, w.sky.cloud ?? 0, w.sky.floor ?? 0, GROUND[w.sky.ground]);
      v3('uBgA', mix3(L.paper, DARK_A, night)); v3('uBgB', mix3(mul(L.paper, 0.86), DARK_B, night));
      v2('uGlow', L.room.x + L.room.w / 2, L.room.y + L.room.h * 0.45);
      if (this.cord && u.uTassel) {
        const pts = new Float32Array(24);
        this.cord.along().forEach((p, i) => pts.set(place(p), i * 3));
        gl.uniform3fv(u.uTassel, pts);
      }
      v2('uAir', 0, 1);
      draw(gl, this.meshes.quad);
    }

    gl.enable(gl.DEPTH_TEST);
    /** What the wood itself needs, lying flat or standing up. */
    const wood = ({ v1, v2, v3, v4, tex: bind, u }: Use) => {
      bind('uWood', 2, tex.wood); bind('uLines', 3, tex.lines); bind('uWhen', 4, tex.time); bind('uPhoto', 5, tex.photo);
      bind('uWater', 6, tex.water); bind('uShine', 7, tex.glow); bind('uFigure', 8, tex.stand); bind('uCut', 9, tex.cut);
      v4('uLine', texel.lines[0], texel.lines[1], texel.wood[0], texel.wood[1]); v3('uMap', texel.map);
      v1('uLaser', drawn); v1('uKeep', keep); v1('uHot', hot); v1('uTone', w.tone ? 1 : 0); v3('uInk', [0.018, 0.0105, 0.008]);
      v1('uSnow', w.cold ? on([0.05, 0.42]) : (w.snow ?? 0) * smooth(0.3, 0.7, f) * smooth(0.2, 0.8, rise));
      v1('uWet', w.wet ? on([0.12, 0.45]) : 0); v3('uWaterCol', w.wet ?? [0, 0, 0]);
      v1('uOpen', data.maps.includes('cut') ? 1 : 0);
      v3('uSpot', [spot[0], spot[1], hot * (0.9 + 0.1 * Math.sin(T * 60))]);
      v1('uPhotoMix', plate * (1 - smooth(0.12, 0.6, lift)));
      if (u.uTo) m3(u.uTo, data.toPhoto);
      v2('uPhotoSize', data.photo[0], data.photo[1]);
      v3('uSunL', sunL); v1('uStood', Math.max(0, (w.raise ?? 0) * raise)); v3('uCast', cast);
      v1('uBack', 0);
    };
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    {
      const to = use(this.progs.wood);
      wood(to);
      gl.uniform1i(to.u.uFigures, figures.length);
      if (figures.length) {
        const boxes = new Float32Array(32), stands = new Float32Array(32);
        figures.forEach((g, i) => { boxes.set(g.box, i * 4); stands.set([g.foot, g.lift > 0.02 ? 0 : g.lean, 0, g.gone], i * 4); });
        gl.uniform4fv(to.u.uBoxes, boxes); gl.uniform4fv(to.u.uStands, stands);
      }
      draw(gl, this.meshes.face);
      if (dot([M[8], M[9], M[10]], pose.p) > -0.4) { to.v1('uBack', 1); draw(gl, this.meshes.back); }
    }
    if (figures.length) {
      const to = use(this.progs.figure);
      wood(to);
      figures.forEach((g) => {
        to.v4('uBox', g.box[0], g.box[1], g.box[2], g.box[3]); to.v4('uStand', g.foot, g.lean, 0, g.lift + 0.002); to.v2('uLean', g.roll, g.bob); to.v1('uOnly', g.only);
        const [a, b] = [g.round?.[0] ?? [9, 9, 1, 1], g.round?.[1] ?? [9, 9, 1, 1]];
        if (to.u.uRound) gl.uniform4fv(to.u.uRound, new Float32Array([...a, ...b]));
        draw(gl, this.meshes.sheet);
      });
    }
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    if (!w.cold || arrive < 0.98) {
      const { v1, tex: bind } = use(this.progs.edge);
      bind('uWood', 2, tex.wood); v1('uSawn', w.sawn ? 1 : 0);
      draw(gl, this.meshes.edge);
    }
    const relief = (way: number, from: number, to: number) => {
      const { v1, v2, v3, v4, tex: bind } = use(this.progs.relief);
      bind('uWood', 2, tex.wood); bind('uLines', 3, tex.lines); bind('uCut', 9, tex.cut);
      v4('uLine', texel.lines[0], texel.lines[1], texel.wood[0], texel.wood[1]); v3('uInk', [0.018, 0.0105, 0.008]); v3('uTop', w.top ?? [0.022, 0.013, 0.010]);
      v1('uWay', way); v2('uSpan', from, to);
      draw(gl, this.meshes.layers, 1);
    };
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    if (data.maps.includes('cut') && (lift > 0.02 || closing)) relief(2, -0.001, -thick);
    if (raise > 0.001 && w.raise) { const h = w.raise * raise; if (h > 0) relief(1, h, 0); else relief(0, 0.0006, h); }
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    if (this.cord && gone < 1 && (closing ? back > 0.02 : lift > 0.02)) {
      if (gone > 0) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); }
      const { v1 } = use(this.progs.cord);
      v1('uGone', gone);
      this.cord.draw((v) => v1('uPitch', v), (joints) => {
        const t = use(this.progs.tassel);
        gl.uniform3fv(t.u.uT, joints); t.v1('uGone', gone); t.v3('uRef', norm([0.3, 0.1, 1]));
      });
      gl.disable(gl.BLEND);
    }
    if (this.meshes.trees && w.trees && inFlight > 0) {
      const grow = on(w.trees);
      if (grow > 0) { const { v1 } = use(this.progs.tree); v1('uGrow', grow); draw(gl, this.meshes.trees); }
    }

    // ---- what is made of light and air
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (w.beams && arrive > 0) {
      const { v1, v2, v3, tex: bind } = use(this.progs.beam), b = w.beams;
      bind('uLines', 3, tex.lines); bind('uCut', 9, tex.cut);
      v1('uWay', data.maps.includes('cut') ? 2 : 0); v1('uFar', b.far); v2('uSlant', b.lean[0] * b.far, b.lean[1] * b.far); v3('uShineCol', mul(b.col, arrive * (b.on ? on(b.on) : 1)));
      draw(gl, this.meshes.layers, BEAMS);
    }
    if (w.halos && inFlight > 0) for (const h of w.halos) {
      const a = on(h.on);
      if (a <= 0) continue;
      const { v2, v3, v4 } = use(this.progs.halo), p = place(h.at);
      const by = 1 - 0.05 / Math.max(0.2, len(p)); // a breath nearer than what it shines round
      v4('uAt', p[0] * by, p[1] * by, p[2] * by, h.size * (0.6 + 0.4 * a)); v3('uTint', mul(h.col, a * (h.rays ? 1 : 0.97 + 0.03 * Math.sin(T * 3)))); v2('uRay', h.rays ?? 0, T * 0.04);
      draw(gl, this.meshes.layers, 1);
    }
    const n = this.sprites(spot, hot, inFlight * smooth(0.35, 0.6, f), T);
    if (n) { use(this.progs.sprite); draw(gl, this.meshes.marks, n); }
    if (w.air && this.meshes.fall && inFlight > 0) {
      const eye = qrot(qconj(pose.q), mul(pose.p, -1));
      for (const a of w.air) {
        const much = on(a.on ?? [0.1, 0.4]) * a.much;
        if (much <= 0) continue;
        const { v1, v3 } = use(this.progs.fall);
        v3('uEye', eye); v3('uBoxed', a.box); v3('uWind', a.wind); v1('uKind', KIND[a.kind]); v1('uBig', a.big); v1('uMuch', much);
        v3('uTint', a.tint); v3('uTint2', a.tint2 ?? a.tint);
        draw(gl, this.meshes.fall, a.n);
      }
    }
    gl.depthMask(true); gl.disable(gl.BLEND);

    // Whatever is taller than the screen falls away before the line of words: the wood into the
    // dark of the bench, then the far end of the flight into its sky.
    const air = closing ? sky : smooth(0.36, B.bench - 0.05, s);
    if (air > 0.002 && L.air > 0) {
      gl.disable(gl.DEPTH_TEST);
      const { v1, v2 } = use(this.progs.plate);
      v1('uPlate', 0); v1('uShadow', 0); v2('uAir', L.air, air);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      const top = Math.ceil(L.air * 1.75 * (gl.drawingBufferHeight / L.h)); // only as far down as it reaches
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, gl.drawingBufferHeight - top, gl.drawingBufferWidth, top);
      draw(gl, this.meshes.quad);
      gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }

  /** Glow and smoke at the laser, and the birds. */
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
    const b = this.world.birds;
    if (b && air > 0.01) for (let i = 0; i < 5; i++) {
      const a = T * 0.16 + i * 0.42, r = b.r * (1 + 0.18 * i), w = wings(T, i);
      put([b.at[0] + Math.cos(a + 2.2) * r, b.at[1] + Math.sin(a + 2.2) * r * 0.6, b.at[2] + 0.06 * Math.sin(i * 2.1) + 0.02 * Math.sin(T + i) - 0.003 * w.beat], b.big * (1 + 0.2 * (i % 3)), 3 + w.lean, air * 0.9, w.arm, w.hand);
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

/** How bird number `i` holds its wings. It glides, and beats now and then (as in bookmark-scene.ts). */
const wings = (T: number, i: number) => {
  const turn = T * (6.2 + i * 0.35) + i * 2.1, go = 0.14 + 0.86 * smooth(-0.35, 0.35, Math.sin(T * 0.75 + i * 1.7));
  return { beat: go * Math.sin(turn), arm: 0.27 + go * 0.34 * Math.sin(turn), hand: -0.03 + go * 0.40 * Math.sin(turn - 0.55), lean: 0.12 * Math.sin(T * 0.4 + i * 1.3) - 0.05 };
};

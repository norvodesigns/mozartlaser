// The page of the ship board. A stormy evening in a kitchen: the board lies on the table in the light of a candle, and rain runs down
// the window. Then its own grain begins to swell. The wood runs out over the table to the horizon, the engraved ship stands up out of
// it and rides a sea of acacia, and shavings fly from her bow. It calms, the sun comes out under the clouds, she lies down in the
// wood again, and supper is served on her.

import { draw, mesh, type Mesh } from './gl';
import * as S from './squall-shaders';
import { noises, Stand, type Cam } from './kit';
import type { BoardFiles } from './kit-files';
import { FLAME_FS, FLAME_VS, FULL_VS, MAT_FS } from './kit-shaders';
import { add, axis, clamp, lookAt, mix, mix3, poseMatrix, qconj, qmul, qrot, smooth, sub, type Pose, type V3 } from './math';
import { hex } from './hex';
import ship from './ship.json';
import type { Input, Turn } from './stage-engine';
import { Solid, type Paint } from './solid';
import { stamped } from './stamped';
import { glide, much, type Track } from './tracks';

type Four = [number, number, number, number];
const deg = Math.PI / 180, PI = Math.PI, END = 3.92, STORM = hex('#171c24'), CALM = hex('#2b2430');
const EYE: V3 = [0, 12, 8.6], AT: V3 = [0, 12 - 12 * Math.sin(66 * deg), 8.6 - 12 * Math.cos(66 * deg)];
const VIEW: [when: number, eye: V3, at: V3, rest?: boolean][] = [
  [0, EYE, AT, true], [0.10, EYE, AT, true], [0.62, [-1.2, 6.4, 15.4], [0, 0.4, 0.6]], [1.02, [-3.4, 3.5, 15.2], [0.2, 3.4, -1.2]], [1.48, [3.6, 3.7, 13.2], [0.4, 4.3, -2.4]], [2.02, [-3.4, 3.8, 13.0], [0.2, 4.4, -2.4]],
  [2.62, [-0.6, 4.2, 14.6], [0.3, 4.2, -2.2]], [3.1, [0.4, 7.6, 14.8], [0, 1.6, 0]], [END, EYE, AT, true],
];
/** How high the sea is; how far the wood has run out; how far the ship has stood up, and gone out; from the kitchen to the sea, and to the calm after it. */
const HIGH: Track = [[0.5, 0], [1.2, 1], [2.05, 1], [2.6, 0.16], [3.02, 0]], RUN: Track = [[0.54, 0], [1.22, 1], [2.86, 1], [3.42, 0]], UP: Track = [[0.5, 0], [1.0, 1], [3.0, 1], [3.5, 0]];
const OFF: Track = [[0.8, 0], [1.5, 1], [2.6, 1], [3.1, 0]], SEA: Track = [[0.66, 0], [1.1, 1], [2.94, 1], [3.36, 0]], GOLD: Track = [[2.1, 0], [2.66, 1]];
const WAVES: [x: number, z: number, long: number, high: number][] = [[-0.52, 0.85, 15, 1.0], [0.30, 0.95, 9.4, 0.46], [-0.93, 0.36, 6.7, 0.30], [0.05, 1.0, 4.3, 0.13]];
const pace = (long: number) => 1.05 * Math.sqrt((2 * PI) / long) * 1.9, FOOT = 5.42, K = 0.241;
/** What stands about: x, z, thick, high; and on the board, once supper is served. */
const ABOUT: Four[] = [[-5.35, -8.7, 1.15, 0.5], [-5.35, -8.7, 0.48, 2.4], [2.1, -10.2, 1.7, 2.2], [4.9, -10.9, 1.7, 2.2]];
const SERVED: Four[] = [[-3.3, -4.4, 1.35, -0.55], [-1.5, -5.0, 1.3, -0.55], [3.3, -4.5, 1.05, -1.3], [-3.7, 4.3, 1.0, -0.75]];
type Layer = { on: Four; grid: Mesh; sail: boolean; wet: boolean; near: number };

export class SquallScene extends Stand {
  private sea!: Mesh; private side!: Mesh; private layers: Layer[] = []; private rain!: Mesh; private chips!: Mesh; private about!: Mesh; private linen!: Mesh; private slices!: Mesh; private cheese!: Mesh; private grapes!: Mesh;

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<SquallScene> {
    const scene = new SquallScene(gl);
    scene.make('room', FULL_VS, S.ROOM_FS); scene.make('sea', S.SEA_VS, S.SEA_FS); scene.make('side', S.SIDE_VS, S.SIDE_FS); scene.make('ship', S.SHIP_VS, S.SHIP_FS); scene.make('rope', S.ROPE_VS, S.ROPE_FS); scene.make('prop', S.PROP_VS, S.PROP_FS);
    scene.make('knife', S.KNIFE_VS, S.KNIFE_FS); scene.make('rain', S.RAIN_VS, S.RAIN_FS); scene.make('chip', S.CHIP_VS, S.CHIP_FS); scene.make('mat', FULL_VS, MAT_FS); scene.make('flame', FLAME_VS, FLAME_FS);
    scene.tex.noise = noises(gl);
    const deep = scene.distances();
    await turn();
    scene.things();
    await turn();
    await deep;
    await scene.ready(files, turn);
    return scene;
  }

  /** How far off every point of the ship is: numbers, not a picture, so nothing may smooth or brighten them. */
  private async distances() {
    const gl = this.gl, blob = await (await fetch(stamped('ship', 'relief.webp'), { cache: 'force-cache' })).blob(), t = gl.createTexture() as WebGLTexture;
    let p: TexImageSource;
    try { p = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { const i = new Image(), at = URL.createObjectURL(blob); i.src = at; await i.decode(); p = i; }
    if (this.over) return;
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, p);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.tex.relief = t;
  }

  private things() {
    const gl = this.gl;
    { // the sea, close-set around the ship and wider and wider out to the horizon
      const line = (from: number, near: number, to: number, step: number, grow: number) => { const a: number[] = []; for (let v = from; v < near; v += step) a.push(v); for (let v = near, d = step; v < to; d *= grow) a.push((v += d)); return a; };
      const half = line(0, 9, 190, 0.34, 1.13), xs = [...half.slice(1).reverse().map((v) => -v), ...half], away = line(0, 16, 330, 0.34, 1.085), near = line(0, 13, 17, 0.36, 1.05), zs = [...away.slice(1).reverse().map((v) => -v), ...near], w = xs.length, h = zs.length;
      const p = new Float32Array(w * h * 2), q = new Uint32Array((w - 1) * (h - 1) * 6); let o = 0;
      for (const z of zs) for (const x of xs) { p[o++] = x; p[o++] = z; } o = 0;
      for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++, o += 6) { const a = j * w + i, c = a + w; q.set([a, c, a + 1, a + 1, c, c + 1], o); }
      this.sea = mesh(gl, [[0, 2, p]], q);
    }
    { // the board's edge
      const [W, H, r, thick] = [4.6, 6, 0.45, 0.75], p: number[] = [], n: number[] = [], ix: number[] = [], m = 8;
      [[W - r, H - r], [-W + r, H - r], [-W + r, -H + r], [W - r, -H + r]].forEach(([x, z], k) => { for (let i = 0; i <= m; i++) { const a = ((k + i / m) * PI) / 2, c = Math.cos(a), s = Math.sin(a); for (const y of [0, -thick]) { p.push(x + r * c, y, z + r * s); n.push(c, 0, s); } } });
      for (let i = 0, l = p.length / 6; i < l; i++) { const a = i * 2, b = ((i + 1) % l) * 2; ix.push(a, a + 1, b, b, a + 1, b + 1); }
      this.side = mesh(gl, [[0, 3, new Float32Array(p)], [1, 3, new Float32Array(n)]], new Uint16Array(ix));
    }
    this.layers = ship.layers.map(({ name, cells: [x0, y0, nx, ny], on }) => {
      const p = new Float32Array((nx + 1) * (ny + 1) * 2), q = new Uint32Array(nx * ny * 6);
      for (let j = 0, o = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { p[o++] = x0 + i; p[o++] = y0 + j; }
      for (let j = 0, o = 0; j < ny; j++) for (let i = 0; i < nx; i++, o += 6) { const a = j * (nx + 1) + i, c = a + nx + 1; q.set([a, a + 1, c, a + 1, c + 1, c], o); }
      return { on: on as Four, grid: mesh(gl, [[0, 2, p]], q), sail: name === 'main' || name === 'fore', wet: name === 'hull', near: ['spars', 'fore', 'foremast', 'hull', 'main', 'mainmast', 'mizzen', 'staff'].indexOf(name) };
    });
    this.layers.sort((a, b) => a.near - b.near); // what is in front first, so that what it hides costs nothing
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), many = (n: number) => new Float32Array(Array.from({ length: n * 4 }, rnd)), quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), two = new Uint16Array([0, 1, 2, 1, 3, 2]);
    this.rain = mesh(gl, [[0, 2, quad], [1, 4, many(190), 1]], two, 190); this.chips = mesh(gl, [[0, 2, quad], [1, 4, many(70), 1]], two, 70);

    const round = (o: Solid, at: V3, line: [r: number, y: number][], paint: Paint, sides = 40) => o.skin(sides, line.length - 1, (i, j) => { const a = (i / sides) * PI * 2; return [at[0] + line[j][0] * Math.cos(a), at[1] + line[j][1], at[2] - line[j][0] * Math.sin(a)]; }, paint);
    { // a candle in its brass dish, and a loaf
      const o = new Solid(), c: V3 = [-5.35, -0.75, -8.7], b: Paint = [0.52, 0.33, 0.10, 5];
      round(o, c, [[0, 0.03], [0.9, 0.03], [1.14, 0.12], [1.32, 0.40], [1.36, 0.46], [1.30, 0.44], [1.08, 0.18], [0.6, 0.12], [0.5, 0.16], [0.55, 0.62], [0.60, 0.70], [0.55, 0.72], [0.47, 0.66]], b); round(o, c, [[0.47, 0.6], [0.465, 2.45], [0.44, 2.62], [0.36, 2.65], [0.2, 2.56], [0, 2.54]], [0.82, 0.74, 0.58, 4], 28); o.beam(add(c, [0, 2.52, 0]), add(c, [0.02, 2.76, 0]), 0.035, 0.035, [0.02, 0.015, 0.01, 1]);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI, d = ((i + 1) / 12) * 2 * PI, h = (t: number): V3 => add(c, [1.62 + 0.42 * Math.cos(t), 0.36, 0.42 * Math.sin(t)]); o.beam(h(a), h(d), 0.09, 0.16, b); }
      const loaf = new Solid(); loaf.skin(56, 30, (i, j) => { const u = -1 + (2 * i) / 56, a = (j / 30) * 2 * PI, e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6)), 0.5), y = Math.sin(a); return [u * 4.1, 1.05 + (y > 0 ? 1.35 : 0.98) * y * e * (1 + 0.03 * Math.sin(u * 13)), 1.95 * Math.cos(a) * e]; }, (p) => [0.4, 0.2, 0.125 * smooth(4.0, 3.0, Math.abs(p[0])), 7], -1); o.add(loaf, [3.6, -0.74, -10.4], -0.16); this.about = o.mesh(gl);
      const l = new Solid(), n = 60, m = 40; l.skin(n, m, (i, j) => { const u = i / n, v = j / m, x = -9.6 + 4.3 * u + 0.5 * Math.sin(v * 5), z = -4.6 + 11.5 * v, fold = 0.16 * Math.sin(u * 15 + v * 3.1) * Math.sin(v * 4 + 1) + 0.12 * Math.sin(v * 13 + u * 6); return [x, -0.70 + Math.max(0.0, 0.10 + fold * (0.35 + 0.65 * Math.sin(PI * u))), z]; }, (_, i, j) => [i / n, j / m, 0, 11], -1); this.linen = l.mesh(gl);
    }
    { // supper: bread, cheese, grapes, all in the board's own place
      const o = new Solid(), n = 44, edge = (i: number): [number, number] => { const a = (i / n) * 2 * PI, c = Math.cos(a), s = Math.sin(a), top = s > 0 ? 1 : 0; return [1.36 * Math.sign(c) * Math.pow(Math.abs(c), top ? 0.92 : 0.55), (top ? 1.18 : 0.98) * Math.sign(s) * Math.pow(Math.abs(s), top ? 0.86 : 0.55)]; };
      const slice = (at: V3, turn: number, lean: number) => { const k = new Solid(), t = 0.5; for (const y of [t, 0]) k.skin(n, 7, (i, j) => { const [x, z] = edge(i), r = [0, 0.3, 0.55, 0.75, 0.88, 0.94, 0.97, 1][j]; return [x * r, y + 0.03 * Math.sin(i * 1.7) * r, -z * r]; }, (_, _i, j) => [turn, [0, 0.3, 0.5, 0.7, 0.8, 0.88, 0.95, 1][j], 0, 8], y ? 1 : -1);
        k.skin(n, 2, (i, j) => { const [x, z] = edge(i), b = j === 1 ? 1.03 : 1; return [x * b, t * (1 - j / 2) + 0.03 * Math.sin(i * 1.7) * +(j === 0), -z * b]; }, [0.34, 0.14, 0.045, 1], 1); o.add(tilted(k, lean), at, turn); };
      const tilted = (k: Solid, a: number) => { const c = Math.cos(a), s = Math.sin(a), g = k as unknown as { p: number[]; n: number[] }; for (const arr of [g.p, g.n]) for (let i = 0; i < arr.length; i += 3) { const x = arr[i], y = arr[i + 1]; arr[i] = x * c - y * s; arr[i + 1] = x * s + y * c; } return k; };
      slice([-3.45, 0.02, -4.2], 0.5, 0); slice([-1.55, 0.32, -5.0], 0.16, 0.20); this.slices = o.mesh(gl);
      const c = new Solid(), Y: Paint = [0.90, 0.56, 0.17, 9], rind: Paint = [0.34, 0.12, 0.028, 1], P = (a: number, r: number, y: number): V3 => [r * Math.cos(a), y, -r * Math.sin(a)], A = -0.36, B = 0.36, R = 3.0, H = 1.25;
      c.tri([0, H, 0], P(A, R, H), P(B, R, H), Y); c.quad([0, 0, 0], P(A, R, 0), P(A, R, H), [0, H, 0], Y); c.quad(P(B, R, 0), [0, 0, 0], [0, H, 0], P(B, R, H), Y); for (let i = 0; i < 8; i++) { const a = A + ((B - A) * i) / 8, b = A + ((B - A) * (i + 1)) / 8; c.quad(P(a, R, 0), P(b, R, 0), P(b, R, H), P(a, R, H), rind); c.quad(P(a, R - 0.10, H + 0.006), P(a, R + 0.004, H + 0.006), P(b, R + 0.004, H + 0.006), P(b, R - 0.10, H + 0.006), rind); }
      const cut = new Solid(); cut.add(c, [1.9, 0.02, -3.4], 0.62); this.cheese = cut.mesh(gl);
      const g = new Solid(), ball = (at: V3, r: number, k: number) => { const line = Array.from({ length: 9 }, (_, i) => { const t = -PI / 2 + (PI * i) / 8; return [r * Math.cos(t), r * 1.08 * Math.sin(t)] as [number, number]; }); round(g, at, line, [0.055 + 0.03 * k, 0.018, 0.050 + 0.02 * k, 10], 16); };
      const spots: V3[] = []; for (let y = 0; y < 3; y++) for (let i = 0; i < [15, 9, 4][y]; i++) { let best: V3 = [0, 0, 0], far = -1; for (let t = 0; t < 30; t++) { const a = rnd() * 6.3, r = Math.sqrt(rnd()) * [1, 0.72, 0.4][y], q: V3 = [r * 1.05 * Math.cos(a), 0.33 + 0.47 * y, r * 1.75 * Math.sin(a)], d = Math.min(9, ...spots.map((v) => Math.hypot(v[0] - q[0], v[1] - q[1], v[2] - q[2]))); if (d > far) { far = d; best = q; } } spots.push(best); }
      spots.forEach((p) => ball([-3.7 + p[0] * 0.98 + p[2] * 0.2, p[1], 4.0 + p[2] * 0.9 - p[0] * 0.2], 0.34 + 0.04 * rnd(), rnd())); g.beam([-3.95, 1.3, 2.9], [-4.35, 1.55, 1.9], 0.09, 0.09, [0.20, 0.13, 0.05, 1]); g.beam([-3.7, 1.0, 4.0], [-3.95, 1.3, 2.9], 0.08, 0.08, [0.20, 0.13, 0.05, 1]); this.grapes = g.mesh(gl);
    }
  }

  /** How high the sea stands at a place, and how it leans there. */
  private stands(x: number, z: number, high: number): [y: number, dx: number, dz: number] {
    let y = 0, a = 0, b = 0;
    for (const [u, v, long, tall] of WAVES) { const k = (2 * PI) / long, f = k * (u * x + v * z) - pace(long) * this.clock, h = tall * high * 0.55; y += h * Math.sin(f); a += u * k * h * Math.cos(f); b += v * k * h * Math.cos(f); }
    return [y, a, b];
  }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl, T = (this.clock += dt), data = this.data as typeof this.data & { inch: number[]; ropes: [number, number] };
    const closing = s > 3.0, wide = L.last.w < L.w, box = closing ? this.lastBox() : L.photo, room = L.room, photoCam = this.photoCam(box);
    const far: Cam = { f: wide ? L.h * 0.92 : L.w * 1.12, x: L.w / 2, y: room.y + room.h * 0.52 }, home = smooth(3.2, END, s), near = closing ? 1 - home : smooth(0.08, 0.62, s), cam = Stand.between(photoCam, far, near);
    const at = VIEW.map((v) => v[0]), rest = VIEW.map((v) => !!v[3]), eye0 = glide(at, VIEW.map((v) => v[1]), rest, s), aim = glide(at, VIEW.map((v) => v[2]), rest, s);
    const round = clamp(Math.sin(input.yaw) * 0.4 + input.tiltY * 0.2, -0.42, 0.42), lift = clamp((input.pitch + input.tiltX) * 0.35, -0.10, 0.25), arm = sub(eye0, aim), eye = add(aim, qrot(axis([0, 1, 0], round), add(arm, [0, lift * Math.hypot(...arm) * 0.6, 0])));
    const high = much(HIGH, s), ran = much(RUN, s), reach = ran > 0 ? Math.exp(6.2 * ran) - 1 : 0, up = much(UP, s), off = much(OFF, s), out = much(SEA, s), gold = much(GOLD, s);
    eye[1] = Math.max(eye[1] + high * 0.10 * Math.sin(T * 0.8), this.stands(eye[0], eye[2] - 1.5, high)[0] / 0.55 + 2.0); // never under a wave
    const view = lookAt(eye, aim, [0.012 * high * Math.sin(T * 0.63), 1, 0]), M = poseMatrix(view, new Float32Array(16)), P = this.lens(cam, 0.4, 420), turn = qconj(view.q), ax = [qrot(turn, [1, 0, 0]), qrot(turn, [0, 1, 0]), qrot(turn, [0, 0, 1])], turned = [0, 1, 2].flatMap((r) => ax.map((a) => a[r])), one = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    // sheet lightning, far off: it swells and dies away, and seconds go by before the next
    const beat = (T / 6.4) % 1, flash = (smooth(0, 0.05, beat) * (1 - smooth(0.05, 0.22, beat)) + 0.4 * smooth(0.30, 0.34, beat) * (1 - smooth(0.34, 0.46, beat))) * (1 - smooth(1.9, 2.3, s)) * 0.8;
    const served = s > 3.0, pots = (served ? [...ABOUT, ...SERVED] : ABOUT).map((p) => [...p] as Four), sunk = (x: number, z: number) => clamp((reach - Math.max(Math.abs(x) - 4.6, Math.abs(z) - 6) + 2.5) / 3); // the wood goes over what is in its way
    const lands = [smooth(3.36, 3.58, s), smooth(3.44, 3.66, s), smooth(3.52, 3.74, s)]; if (served) [0, 0, 1, 2].forEach((k, i) => { pots[4 + i][2] *= smooth(0.3, 1, lands[k]); });
    const flat = new Float32Array(32); pots.forEach((p, i) => flat.set(p, i * 4));
    const run: [number, number] = [1.5 * smooth(1.0, 2.9, s) * 2, -2 * smooth(0.9, 2.95, s) * 2]; run[0] *= 2 / 3;
    const where: V3 = [0, 0, mix(FOOT, -1.6, off)], waves = new Float32Array(WAVES.flatMap(([x, z, long, tall]) => [x, z, (2 * PI) / long, tall])), phase = new Float32Array(WAVES.map(([, , long]) => pace(long) * T));
    const set = (name: string) => { const u = this.use(name), g = this.progs[name].u; u.tex('uNoise', 0, this.tex.noise); u.v1('uTime', T); u.v1('uGold', gold); u.v1('uFlash', flash); u.v1('uOut', out); u.v1('uReach', reach); u.v1('uAmp', high); u.v3('uFrom', eye); u.v3('uBoard', [4.6, 6, 0.45]); if (g.uPots) gl.uniform4fv(g.uPots, flat); if (g.uMany) gl.uniform1i(g.uMany, out >= 1 ? 0 : pots.length); u.m4('uP', P); u.m4('uM', M); u.v1('uUp', smooth(0.0, 0.06, up)); return u; };

    this.begin();
    // at sea the sky is drawn last, and only where there is sky
    const behind = () => { const u = set('room'); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v3('uCam', [cam.f, cam.x, cam.y]); u.m3('uTurn', turned); gl.depthMask(false); draw(gl, this.quad); gl.depthMask(true); };
    if (out < 1) behind();
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    this.blend(true);
    const prop = (m: Mesh, p: V3, show = 1, a = 0) => { if (show <= 0.01) return; const u = set('prop'); u.m4('uIn', poseMatrix({ p, q: axis([0, 1, 0], a) }, new Float32Array(16))); u.v1('uShow', show); draw(gl, m); };
    // the knife lies beside the board, over its own shadow
    const knife = (y: number, show: number) => { if (show <= 0.01) return; const q = qmul(axis([0, 1, 0], 0), axis([1, 0, 0], -PI / 2)); gl.depthMask(false); for (const shade of [1, 0]) { const u = set('knife'); u.tex('uKnife', 1, this.tex.knife); u.v1('uShade', shade); u.v1('uShow', show); u.m4('uIn', poseMatrix({ p: [6.42 + shade * 0.12, y - 0.10 * shade, 0.4 + shade * 0.14], q }, new Float32Array(16))); draw(gl, this.face); } gl.depthMask(true); };
    if (out < 1) { const a = sunk(-7, 0), b = sunk(0, -10), k = sunk(6.4, 0); prop(this.linen, [0, -1.6 * a, 0], 1 - a); prop(this.about, [0, -4.5 * b, 0], 1 - smooth(0.6, 1, b)); knife(-0.60 - 1.2 * k, 1 - k); }
    if (reach < 60) { const u = set('side'); void u; draw(gl, this.side); }
    { const u = set('sea'), g = this.progs.sea.u; u.tex('uFace', 1, this.tex.face); u.tex('uBare', 2, this.tex.bare); u.v2('uShift', 0, 0); u.v2('uRun', run[0], run[1]); gl.uniform4fv(g.uWave, waves); gl.uniform1fv(g.uPhase, phase); u.v2('uCalm', where[0], where[2] - 1); u.v1('uHull', up * smooth(0.2, 1, off)); draw(gl, this.sea); }
    if (up > 0) {
      const [y, dx, dz] = this.stands(where[0], where[2] - 1, high), q = qmul(qmul(axis([1, 0, 0], Math.atan(dz) * 0.62), axis([0, 0, 1], -Math.atan(dx) * 0.9 + 0.035 * high * Math.sin(T * 0.9))), axis([1, 0, 0], (-PI / 2) * (1 - up))), pose: Pose = { p: [where[0], y - 0.60 * up * up + 0.006, where[2]], q }, A = poseMatrix(pose, new Float32Array(16)), turnIn = smooth(0.45, 1, up);
      const place = (u: ReturnType<Stand['use']>) => { u.m4('uIn', A); u.m3('uInch', data.inch); u.v1('uRound', turnIn); u.v1('uFoot', FOOT); u.v1('uK', K); u.tex('uFace', 1, this.tex.face); u.tex('uBare', 2, this.tex.bare); };
      { const u = set('ship'); place(u); u.tex('uCut', 3, this.tex.cut); u.tex('uRelief', 4, this.tex.relief); u.v2('uSheet', ship.sheet[0], ship.sheet[1]); u.v3('uDeep', [ship.deep[0], ship.deep[1], ship.cell]); for (const l of this.layers) { u.v4('uOn', l.on); u.v1('uBlow', l.sail ? 0.4 + 0.6 * high : 0); u.v1('uWet', l.wet ? high : 0); draw(gl, l.grid); } }
      if (out >= 1) { behind(); this.blend(true); }
      { const u = set('rope'); place(u); u.tex('uLines', 3, this.tex.lines); u.v2('uRopes', data.ropes[0], data.ropes[1]); gl.depthMask(false); draw(gl, this.face); gl.depthMask(true); }
      const fly = high * smooth(0.95, 1.25, s); if (fly > 0.02) { gl.depthMask(false); const u = set('chip'); u.v1('uMuch', fly); const bow = add(pose.p, qrot(q, [2.6, 0.45, 2.6])); u.v3('uBow', bow); draw(gl, this.chips, 70); gl.depthMask(true); }
    }
    if (served) { const fall = (k: number): V3 => [0, 2.6 * Math.pow(1 - lands[k], 2), 0]; prop(this.slices, fall(0), smooth(0, 0.35, lands[0])); prop(this.cheese, fall(1), smooth(0, 0.35, lands[1])); prop(this.grapes, fall(2), smooth(0, 0.35, lands[2])); }
    { const wet = out * (1 - gold); if (wet > 0.02) { gl.depthMask(false); const u = set('rain'); u.v2('uScreen', gl.drawingBufferWidth, gl.drawingBufferHeight); u.v1('uMuch', 0.30 * wet); draw(gl, this.rain, 190); gl.depthMask(true); } }
    this.blend(false);
    { const b = sunk(0, -10), v = (q: V3): V3 => add(qrot(view.q, q), view.p); if (b < 0.6 && out < 1) { const w = v([-5.33, 2.00 - 4.5 * b, -8.7]); this.flame(P, w, 0.78, 1 - b * 1.6); this.lay(P, [...w.map((c, i) => c + (i === 1 ? 0.3 : 0)), 3.0], [0.30, 0.145, 0.05, 0]); } }
    gl.disable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);

    const frame = closing ? smooth(3.42, END, s) : 1 - smooth(0.12, 0.5, s);
    this.mat(box, closing, frame);
    this.strip(s, mix3(mix3(L.paper, STORM, smooth(0.72, 1.1, s)), mix3(CALM, L.paper, smooth(3.0, 3.4, s)), smooth(2.1, 2.6, s)), closing ? frame : 0);
  }
}

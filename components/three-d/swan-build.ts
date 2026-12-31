// The swan ship, built after the engraving on the plaque: its lines are read off the picture, 24 points to the metre, with the bow
// towards +x and the water at nought. And what is in the room: a deep window sill, its sashes, a spyglass, a feather. The room is in
// inches, with the top of the sill at nought and the sea beyond -z.

import { mesh, type Mesh } from './gl';
import { add, clamp, mix, mul, norm, smooth, sub, type V3 } from './math';
import { Solid, wires, type Paint } from './solid';
import { rod } from './walden-build';

const PI = Math.PI;
/** Between points: at `x`, along [x, y] in order. */
const along = (pts: number[][], x: number) => { let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++; const [a, b] = [pts[i], pts[i + 1]], t = clamp((x - a[0]) / (b[0] - a[0])); return mix(a[1], b[1], t * t * (3 - 2 * t) * 0.5 + t * 0.5); };
/** The rail from stern to bow; where the hull ends behind and in front, at each height. */
const RAIL = [[-14, 7.5], [-12.6, 6.5], [-11.4, 5.7], [-8.3, 4.3], [-5, 3.35], [-1, 3.05], [3, 3.2], [8.5, 3.95], [11.2, 5.1], [13.1, 5.9]], STERN = [[-0.7, -10.8], [0.3, -11.3], [2.4, -12.5], [5.6, -12.8], [7.5, -14]], STEM = [[-0.7, 10.3], [1.15, 12.1], [4.25, 13.15], [6, 13.05]];
const beam = (u: number, v: number) => { const deck = 3.35 * Math.pow(Math.max(0, 1 - Math.pow(u, 3.6)), 0.8) * mix(0.64, 1, smooth(0, 0.42, u)), low = 2.7 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.3)), 1.05) * mix(0.05, 1, smooth(0, 0.40, u)); return mix(low, deck, Math.pow(v, 0.62)) + 0.30 * Math.sin(PI * v) * smooth(0, 0.3, u) * smooth(1, 0.75, u); };
const hullAt = (u: number, v: number, side: number): V3 => { const y = mix(-0.7, along(RAIL, mix(-14, 13.0, u)), v), x = mix(along(STERN, y), along(STEM, y), u); return [x, y, side * beam(u, v)]; };
/** Where the rail runs, at a place along the ship. */
const rail = (x: number, side: number, up = 0): V3 => { const u = clamp((x + 14) / 27), p = hullAt(u, 1, side); return [p[0], p[1] + up, p[2]]; };

/** A line of so many points that runs smoothly through a few. */
const flow = (q: number[][], K: number) => Array.from({ length: K + 1 }, (_, k) => { const t = (k / K) * (q.length - 1), i = Math.min(q.length - 2, Math.floor(t)), f = t - i, at = (j: number) => q[clamp(j, 0, q.length - 1)]; return q[0].map((_v, a) => { const [p0, p1, p2, p3] = [at(i - 1)[a], at(i)[a], at(i + 1)[a], at(i + 2)[a]]; return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f); }); });
export type Rig = { solid: Mesh; ropes: Mesh };
/** Paint: 0 spars, 1 hull (colour: how far up, how far along), 2 gilding, 3 sail (metres from its middle, and how large its star is), 4 the swan (how far up its neck, how far round), 5 beak, 6 a pennant (how far out, how wide), 7 deck, 8 the stern with its windows, 9 what the mist keeps till last, 10 dark. */
export function ship(gl: WebGL2RenderingContext): Rig {
  const o = new Solid(), rope: [V3, V3, number][] = [], SPAR: Paint = [0.30, 0.19, 0.105, 0], GILT: Paint = [0.55, 0.36, 0.12, 2], LAST: Paint = [0.40, 0.27, 0.15, 9];
  const N = 72, M = 22; for (const s of [1, -1]) o.skin(N, M, (i, j) => hullAt(i / N, j / M, s), (_, i, j) => [j / M, i / N, 0, 1], s as 1 | -1);
  o.skin(16, 14, (i, j) => { const a = hullAt(0, j / 14, 1); return [a[0], a[1], (1 - (i / 16) * 2) * a[2]]; }, (p) => [p[2], p[1], 0, 8], -1);
  o.skin(40, 6, (i, j) => { const u = 0.02 + (i / 40) * 0.95, p = hullAt(u, 0.80, 1); return [p[0], p[1], ((j / 6) * 2 - 1) * p[2]]; }, [0.34, 0.24, 0.14, 7], 1);
  // rail and wales, gilded, on both sides
  for (const s of [1, -1]) { for (const [v, r, paint] of [[1, 0.13, GILT], [0.74, 0.085, GILT], [0.46, 0.10, SPAR]] as [number, number, Paint][]) rod(o, Array.from({ length: 41 }, (_, i): [V3, number] => { const p = hullAt((i / 40) * 0.985, v, s); return [[p[0], p[1], p[2] + s * 0.03], r]; }), paint, 6);
    for (let i = 2; i < 44; i++) { const p = hullAt((i / 46) * 0.98, 1, s); rod(o, [[[p[0], p[1], p[2]], 0.045], [[p[0], p[1] + 0.52, p[2]], 0.045]], GILT, 5); } rod(o, Array.from({ length: 41 }, (_, i): [V3, number] => { const p = hullAt((0.04 + (i / 40) * 0.90), 1, s); return [[p[0], p[1] + 0.56, p[2]], 0.07]; }), GILT, 5);
    // the curl under the swan's breast
    rod(o, flow([[10.72, 5.35, 1.02, 0.05], [10.62, 5.62, 1.05, 0.10], [10.85, 5.92, 1.02, 0.14], [11.4, 6.0, 0.98, 0.17], [12.1, 5.72, 0.96, 0.19], [12.75, 5.0, 0.76, 0.19], [13.05, 4.1, 0.42, 0.17], [12.9, 2.9, 0.26, 0.15], [12.2, 1.2, 0.17, 0.13], [11.2, 0.1, 0.12, 0.10]], 44).map(([x, y, z, r]): [V3, number] => [[x, y, s * z], r]), [0.55, 0.36, 0.12, 9.6], 8);
    rod(o, Array.from({ length: 15 }, (_, i): [V3, number] => { const a = (i / 14) * 4.6, r = 0.52 * (1 - i / 17); return [[-14.05 - 0.10 + r * Math.cos(a + 1.4), 7.65 + r * Math.sin(a + 1.4), s * 2.0], 0.12 - 0.004 * i]; }), GILT, 7);
    for (const [x, z] of [[-13.0, 1.7], [-12.2, 1.95]]) { const p = rail(x, s); rod(o, [[[p[0], p[1], s * z], 0.05], [[p[0], p[1] + 1.5, s * z], 0.04]], GILT, 6); o.lathe([p[0], p[1] + 1.5, s * z], [[0.02, -0.12], [0.16, 0], [0.18, 0.14], [0.08, 0.26], [0.02, 0.46]], GILT, 8); }
  }
  // the swan: a neck as the engraving has it, and a head on it
  const neck: [number, number, number][] = [[12.20, 3.4, 0.80], [12.22, 4.5, 0.96], [12.14, 5.3, 0.88], [11.98, 6.1, 0.70], [11.68, 7.0, 0.52], [11.30, 7.9, 0.42], [11.17, 8.55, 0.385], [11.25, 9.15, 0.37], [11.53, 9.70, 0.36], [12.0, 10.10, 0.35], [12.6, 10.27, 0.37], [13.15, 10.19, 0.45], [13.62, 9.99, 0.49], [13.98, 9.78, 0.41], [14.25, 9.60, 0.27]];
  { const K = 64, fine = flow(neck, K);
    o.skin(22, K, (i, k) => { const [x, y, r] = fine[k], a = fine[Math.max(0, k - 1)], b = fine[Math.min(K, k + 1)], t = norm([b[0] - a[0], b[1] - a[1], 0]), n: V3 = [-t[1], t[0], 0], w = (i / 22) * PI * 2 + PI, flat = k > 47 ? 0.80 : 0.90; return add([x, y, 0], [n[0] * r * Math.cos(w), n[1] * r * Math.cos(w), r * flat * Math.sin(w)]); }, (_, i, k) => [k / K, i / 22, 0, 4], -1);
    const bill: [number, number, number, number][] = [[14.16, 9.68, 0.29, 0.27], [14.42, 9.50, 0.23, 0.22], [14.75, 9.18, 0.15, 0.20], [15.05, 8.92, 0.09, 0.17], [15.24, 8.78, 0.03, 0.08]]; o.skin(12, bill.length - 1, (i, k) => { const [x, y, h, w] = bill[k], a = (i / 12) * PI * 2, t = norm([0.76, -0.65, 0]); return [x - t[1] * h * Math.cos(a), y + t[0] * h * Math.cos(a), w * Math.sin(a)]; }, (_, _i, k) => (k === 0 ? [0.015, 0.012, 0.010, 10] : [0.62, 0.30, 0.075, 5]), -1);
    for (const s of [1, -1]) o.lathe([13.88, 9.93, s * 0.355], [[0.001, -0.07], [0.055, -0.03], [0.062, 0.01], [0.035, 0.05], [0.001, 0.07]], [0.012, 0.010, 0.010, 10], 10);
    for (const s of [1, -1]) o.skin(4, 10, (i, k) => { const t = k / 10, w = 0.24 * Math.sin(PI * Math.min(1, t * 0.9 + 0.12)) * (1 - t * 0.35), x = mix(13.15, 12.02, t) - 0.10 * Math.sin(PI * t), y = mix(10.45, 12.35, t) - 0.28 * Math.sin(PI * t); return [x + (i / 4 - 0.5) * 2 * w * 0.85, y + (i / 4 - 0.5) * 2 * w * 0.5, s * (0.12 + 0.20 * Math.sin(PI * t) + 0.06 * Math.cos((i / 4 - 0.5) * PI))]; }, [0.72, 0.70, 0.66, 9]);
  }
  // bowsprit, and the knee it lies on
  rod(o, [[[12.4, 5.3, 0], 0.26], [[15.4, 6.95, 0], 0.22], [[18.4, 8.7, 0], 0.11]], LAST, 8); rod(o, [[[13.0, 4.0, 0], 0.30], [[13.9, 5.0, 0], 0.26], [[15.0, 6.35, 0], 0.24], [[15.35, 6.75, 0], 0.10]], LAST, 8);
  // masts, tops, yards and sails
  const mast = (x: number, high: number, top: number, r: number) => { rod(o, [[[x, 1.5, 0], r], [[x, top, 0], r * 0.86], [[x, top + 1.6, 0], r * 0.62], [[x, high, 0], 0.05]], SPAR, 10); o.lathe([x, top, 0], [[0.35, -0.5], [1.0, 0], [1.12, 0.12], [1.12, 0.62], [1.02, 0.62], [1.0, 0.15], [0, 0.15]], SPAR, 18); o.lathe([x, high, 0], [[0.05, -0.1], [0.14, 0.05], [0.10, 0.16], [0.01, 0.28]], GILT, 8); };
  mast(-6.9, 17.4, 11.0, 0.27); mast(-0.8, 23.9, 13.6, 0.36); mast(6.3, 21.0, 12.4, 0.31);
  const sail = (x: number, y1: number, h1: number, y0: number, h0: number, turn: number, belly: number, star: number) => { const a: V3 = [-Math.sin(turn), 0, Math.cos(turn)], f: V3 = [Math.cos(turn), 0, Math.sin(turn)], H = y1 - y0, at = (u: number, v: number): V3 => { const w = mix(h1, h0, v) * u, b = belly * Math.pow(Math.max(0, 1 - u * u), 0.75) * Math.sin(PI * (0.06 + 0.80 * v)); return [x + a[0] * w + f[0] * (0.42 + b), mix(y1, y0, v) + H * 0.13 * (1 - u * u) * v * v, a[2] * w + f[2] * (0.42 + b)]; };
    o.skin(18, 14, (i, j) => at((i / 18) * 2 - 1, j / 14), (_, i, j) => [((i / 18) * 2 - 1) * mix(h1, h0, j / 14), (0.5 - j / 14) * H, star, 3]); const l = h1 * 1.10; rod(o, [[[x - a[0] * l + f[0] * 0.40, y1 + 0.05, -a[2] * l + f[2] * 0.40], 0.05], [[x + f[0] * 0.40, y1 + 0.10, f[2] * 0.40], 0.16], [[x + a[0] * l + f[0] * 0.40, y1 + 0.05, a[2] * l + f[2] * 0.40], 0.05]], SPAR, 7);
    for (const s of [-1, 1]) { const c = at(s, 1); rope.push([c, rail(clamp(x + 2.2, -12, 11), Math.sign(c[2])), 0.022]); rope.push([[x + a[0] * l * s, y1, a[2] * l * s], [x, y1 + 2.2, 0], 0.018]); } };
  const T = 0.15; sail(-0.8, 13.0, 5.7, 5.0, 6.3, T, 1.9, 1.55); sail(-0.8, 20.0, 3.1, 13.9, 4.9, T, 1.35, 1.25); sail(-0.8, 22.9, 1.5, 20.6, 2.5, T, 0.6, 0); sail(6.3, 11.7, 4.7, 4.9, 5.2, T, 1.7, 1.15); sail(6.3, 17.9, 2.7, 12.6, 4.1, T, 1.2, 1.05); sail(-6.9, 10.5, 3.3, 5.6, 3.7, T, 1.1, 0);
  // shrouds with their ratlines, and stays
  for (const [x, top, half] of [[-6.9, 11.0, 1.1], [-0.8, 13.6, 1.7], [6.3, 12.4, 1.5]]) for (const s of [1, -1]) { const foot = [0, 1, 2, 3, 4].map((k) => rail(x - 0.9 - half * 0.2 + (k - 2) * half * 0.42, s, 0.1)), head = [0, 1, 2, 3, 4].map((k): V3 => [x + (k - 2) * 0.09, top, s * 0.75]); foot.forEach((f, k) => rope.push([f, head[k], 0.026])); for (let j = 1; j < 14; j++) { const t = j / 15; rope.push([add(foot[0], mul(sub(head[0], foot[0]), t)), add(foot[4], mul(sub(head[4], foot[4]), t)), 0.012]); } rope.push([[x, top + 5.6, 0], [x, top, s * 1.05], 0.018]); }
  rope.push([[6.3, 20.6, 0], [18.2, 8.6, 0], 0.024], [[6.3, 12.4, 0], [15.6, 7.05, 0], 0.03], [[6.3, 17.4, 0], [17.2, 8.0, 0], 0.024], [[-0.8, 23.4, 0], [6.3, 18.4, 0], 0.022], [[-0.8, 13.6, 0], [6.0, 5.2, 0], 0.03], [[-6.9, 16.9, 0], [-0.8, 14.0, 0], 0.022], [[-6.9, 11, 0], [-1.0, 4.6, 0], 0.024], [[-6.9, 16.9, 0], [-13.0, 8.4, 0], 0.02], [[18.2, 8.6, 0], [13.1, 3.2, 0], 0.03]);
  // pennants: they stream aft, as they do on the plaque
  const flag = (x: number, y: number, l: number, h: number) => o.skin(26, 3, (i, j) => { const t = i / 26; return [x - l * t, y - (j / 3) * h * (1 - 0.72 * t) - 0.16 * l * t * t, 0]; }, (_, i, j) => [i / 26, j / 3, l, 6]);
  flag(-0.8, 23.7, 7.6, 1.7); flag(6.3, 20.8, 5.0, 1.25); flag(-6.9, 17.3, 4.4, 1.1); rod(o, [[[-12.5, 7.2, 0], 0.09], [[-13.2, 12.4, 0], 0.05]], GILT, 6); flag(-13.2, 12.3, 5.2, 1.9);
  return { solid: o.mesh(gl), ropes: wires(gl, rope) };
}

/** A gull: two wings of two parts each, and a body. x is how far out on the wing, for the beat. */
export function gull(gl: WebGL2RenderingContext, at: number[]): Mesh {
  const v: number[] = [], ix: number[] = [], put = (...p: number[]) => { v.push(...p); return v.length / 3 - 1; };
  for (const s of [-1, 1]) { const a = put(0.10, 0, 0), b = put(-0.12, 0, 0), c = put(0.17, 0, s * 0.36), d = put(-0.06, 0, s * 0.36), e = put(-0.10, 0, s * 0.80); ix.push(a, c, b, b, c, d, c, e, d); }
  { const a = put(0.30, 0, 0), b = put(0.05, 0.05, 0), c = put(0.05, -0.02, 0.055), d = put(0.05, -0.02, -0.055), e = put(-0.30, 0, 0.05), f = put(-0.30, 0, -0.05); ix.push(a, b, c, a, d, b, b, e, c, b, d, f, b, f, e); }
  return mesh(gl, [[0, 3, new Float32Array(v)], [1, 4, new Float32Array(at), 1]], new Uint16Array(ix), at.length / 4);
}

/** The window, its sill, and what lies there. Paint: 0 limewash, 1 painted wood, 2 the sill, 3 brass, 4 leather, 5 the plaque's edge, 6 a feather (how far along, how far out). */
export function sill(): Solid {
  const o = new Solid(), PAINT: Paint = [0.235, 0.335, 0.385, 1], WALL: Paint = [0.70, 0.675, 0.62, 0], BOARD: Paint = [0.33, 0.235, 0.145, 2];
  o.box([0, -0.8, 1.0], [48, 1.6, 17.0], BOARD); rod(o, [[[-24, -0.8, 9.4], 0.80], [[24, -0.8, 9.4], 0.80]], BOARD, 14); o.box([0, -30, 4], [160, 57, 6], WALL);
  for (const s of [-1, 1]) o.box([s * 52, 20, -0.5], [60, 160, 15], WALL); o.box([0, 78, -0.5], [44, 64, 15], WALL); o.box([0, -1.2, -9.4], [46, 1.4, 5], PAINT);
  // the frame, its middle post, and the sash on the left that is shut
  const Z = -8; for (const x of [-21.4, 21.4]) o.box([x, 23, Z], [1.6, 46, 2.4], PAINT); o.box([0, 45.4, Z], [44, 1.6, 2.4], PAINT); o.box([-2.6, 23, Z], [2.0, 46, 2.2], PAINT); for (const x of [-19.7, -4.4]) o.box([x, 23, Z], [1.7, 45, 1.5], PAINT); for (const y of [1.1, 44]) o.box([-12, y, Z], [15.5, 2.0, 1.5], PAINT); for (const y of [15.6, 30]) o.box([-12, y, Z], [14, 0.8, 1.1], PAINT); o.box([-12, 23, Z], [0.8, 44, 1.1], PAINT);
  { const h: V3 = [20.6, 0, -9.4], d = norm([-0.10, 0, -1]), at = (t: number, y: number): V3 => [h[0] + d[0] * t, y, h[2] + d[2] * t]; for (const t of [0.8, 17.0]) o.beam(at(t, 0.6), at(t, 45), 1.7, 1.5, PAINT, [0, 0, 1]); for (const y of [1.4, 44]) o.beam(at(0, y), at(17.8, y), 1.5, 2.0, PAINT); for (const y of [15.6, 30]) o.beam(at(0, y), at(17.8, y), 1.1, 0.8, PAINT); o.beam(at(8.9, 0.6), at(8.9, 45), 0.8, 1.1, PAINT, [0, 0, 1]); }
  return o;
}
export function onSill(): Solid {
  const o = new Solid(), BRASS: Paint = [0.60, 0.40, 0.135, 3], HIDE: Paint = [0.115, 0.050, 0.028, 4], a: V3 = [2.9, 0.47, 4.7], b: V3 = [9.2, 0.80, -0.9], t = norm(sub(b, a)), at = (d: number): V3 => add(a, mul(t, d));
  const tube = (pts: [number, number][], p: Paint) => rod(o, pts.map(([d, r]): [V3, number] => [at(d), r]), p, 26);
  tube([[-0.05, 0.01], [-0.05, 0.30], [0, 0.44], [0.25, 0.46], [0.42, 0.40], [0.44, 0.40]], BRASS); tube([[0.40, 0.42], [2.0, 0.42]], BRASS); tube([[1.96, 0.40], [1.98, 0.56], [2.25, 0.56], [2.27, 0.54], [4.0, 0.54]], BRASS); tube([[3.96, 0.5], [3.98, 0.72], [4.3, 0.72], [4.32, 0.70]], BRASS); tube([[4.30, 0.70], [7.6, 0.74]], HIDE); tube([[7.58, 0.74], [7.6, 0.80], [8.0, 0.80], [8.02, 0.76], [8.10, 0.70], [8.12, 0.01]], BRASS);
  // a white feather
  const f0: V3 = [-6.6, 0.10, 6.4], f1: V3 = [-1.0, 0.45, 3.1], d = sub(f1, f0), n = norm([-d[2], 0, d[0]]); o.skin(8, 34, (i, j) => { const s = j / 34, u = (i / 8) * 2 - 1, w = 0.62 * Math.pow(Math.sin(PI * clamp(0.12 + s * 0.90)), 0.75) * smooth(0.10, 0.30, s) + 0.02, c = 0.25 * Math.sin(PI * s); return add(add(f0, mul(d, s)), [n[0] * (u * w + c), 0.02 + 0.10 * Math.sin(PI * s) + 0.10 * u * u * w, n[2] * (u * w + c)]); }, (_, i, j) => [j / 34, (i / 8) * 2 - 1, 0, 6]); rod(o, [[add(f0, mul(d, -0.10)), 0.035], [add(add(f0, mul(d, 0.5)), [n[0] * 0.25, 0.19, n[2] * 0.25]), 0.040], [add(f1, [0, 0.03, 0]), 0.012]], [0.72, 0.66, 0.54, 1], 6);
  return o;
}

// What stands in the page of the home in the ground: the garden as it is engraved, with its gate and lanterns, the round door in the
// hill, and the room behind it with the shelf over the fire. All of it is one place, in metres: the door's middle is at DOOR, z grows
// towards us, and what lies behind the door has a z below nought. The things on the shelf are in inches from SHELF.

import { add, cross, mix, mul, norm, smooth, sub, type V3 } from './math';
import { Solid, type Paint } from './solid';

const PI = Math.PI;
export const DOOR: V3 = [0.09, 0.77, 0], WIDE = 0.75, INCH = 0.0254, SHELF: V3 = [0, 1.22, -4.12], LAMPS: V3[] = [[1.0, 0.70, 2.5], [2.11, 1.14, 1.86]], CHIMNEY: V3 = [-0.75, 4.08, -1.5];
/** Where the path runs, and half its width. The same in the shader (LAND). */
export const path = (z: number) => 0.09 + 0.14 * smooth(0, 1.2, z) - 0.75 * smooth(1.2, 5, z);
export const ground = (x: number, z: number) => { const d = Math.abs(x - path(z)); return -0.11 * Math.min(Math.max(z, 0), 8.5) + 0.17 * smooth(0.6, 2.6, d) + 0.03 * Math.sin(x * 2.3 + z) * Math.sin(z * 1.9) * smooth(0.5, 1.2, d); };

let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Round stuff along a line of points, as thick as it is at each. */
export function rod(o: Solid, pts: [at: V3, r: number][], paint: Paint, sides = 8) {
  const n = pts.length, way = pts.map((_, i) => norm(sub(pts[Math.min(n - 1, i + 1)][0], pts[Math.max(0, i - 1)][0]))); let side = norm(cross(Math.abs(way[0][1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], way[0])); const sides_ = way.map((w) => (side = norm(sub(side, mul(w, side[0] * w[0] + side[1] * w[1] + side[2] * w[2])))));
  o.skin(sides, n - 1, (i, j) => { const a = (i / sides) * PI * 2, up = cross(way[j], sides_[j]); return add(pts[j][0], add(mul(sides_[j], pts[j][1] * Math.cos(a)), mul(up, pts[j][1] * Math.sin(a)))); }, paint);
}
/** A smooth line through points, `per` steps from one to the next; the last number of each may be its thickness. */
const flow = (p: number[][], per: number): number[][] => { const n = p.length - 1, all: number[][] = []; for (let i = 0; i < n; i++) for (let k = 0; k < per; k++) { const f = k / per, [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(n, i + 2)]]; all.push(b.map((_, m) => 0.5 * (2 * b[m] + (c[m] - a[m]) * f + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * f * f + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * f * f * f))); } all.push(p[n]); return all; };
/** Thrown on a wheel: `rings` are [radius, height] from the foot up, run into one smooth shape. */
const turned = (o: Solid, m: V3, rings: [r: number, y: number][], paint: Paint | ((y: number) => Paint), sides = 44, per = 6) => { const all = flow(rings, per); o.skin(sides, all.length - 1, (i, j) => { const a = (i / sides) * 2 * PI, [q, y] = all[j]; return [m[0] + Math.max(0, q) * Math.cos(a), m[1] + y, m[2] - Math.max(0, q) * Math.sin(a)]; }, typeof paint === 'function' ? (p) => paint(p[1] - m[1]) : paint); };
/** A handle: round stuff along a smooth line. */
const bow = (o: Solid, at: V3, pts: [x: number, y: number, z: number, r: number][], paint: Paint, sides = 14) => rod(o, flow(pts, 6).map(([x, y, z, q]): [V3, number] => [add(at, [x, y, z]), q]), paint, sides);
/** A ring standing upright, facing us. */
const ring = (o: Solid, m: V3, R: number, r: number, paint: Paint, n = 48, deep = r) => o.skin(n, 8, (i, j) => { const a = (i / n) * 2 * PI, b = (j / 8) * 2 * PI, q = R + r * Math.cos(b); return [m[0] + q * Math.cos(a), m[1] + q * Math.sin(a), m[2] + deep * Math.sin(b)]; }, paint);
/** Something soft and round at its corners: a boulder, a cushion. */
const lump = (o: Solid, m: V3, size: V3, paint: Paint, sq = 0.6, rough = 0, n = 12) => { const q = rnd() * 9, p = (v: number) => Math.sign(v) * Math.abs(v) ** sq; o.skin(n, 8, (i, j) => { const a = ((i % n) / n) * 2 * PI, b = (j / 8 - 0.5) * PI, k = 1 + rough * (Math.sin(a * 2 + q) * Math.cos(b * 2 + q) + 0.6 * Math.sin(a * 3 + q * 2)); return [m[0] + size[0] * k * p(Math.cos(b)) * p(Math.cos(a)), m[1] + size[1] * k * p(Math.sin(b)), m[2] - size[2] * k * p(Math.cos(b)) * p(Math.sin(a))]; }, paint); };
/** Stones laid round an arch, from one angle to another. */
function arch(o: Solid, m: V3, r0: number, r1: number, from: number, to: number, n: number, deep: number) {
  for (let k = 0; k < n; k++) {
    const w = (to - from) / n, a = from + w * k + w * 0.035, b = from + w * (k + 1) - w * 0.035, c = 0.30 + 0.10 * rnd(), out = r1 * (0.985 + 0.05 * rnd()), z = deep * (0.75 + 0.5 * rnd()), paint: Paint = [c, c * 0.93, c * 0.83, 3], N = 5;
    const at = (i: number, j: number): V3 => { const u = i / N, v = [0, 0.06, 0.94, 1][j], t = mix(a, b, u), r = mix(r0, out, v), e = Math.min(1, Math.min(u, 1 - u) * 9 + (i === 0 || i === N ? 0 : 0.6)) * (j === 0 || j === 3 ? 0 : 1); return [m[0] + r * Math.cos(t), m[1] + r * Math.sin(t), m[2] + z * (0.35 + 0.65 * e) * (j === 0 || j === 3 || i === 0 || i === N ? 0.62 : 1)]; };
    o.skin(N, 3, at, paint);
    for (const t of [a, b]) { const p = (r: number, d: number): V3 => [m[0] + r * Math.cos(t), m[1] + r * Math.sin(t), m[2] + d]; o.quad(p(r0, 0), p(out, 0), p(out, z * 0.5), p(r0, z * 0.5), paint); }
    for (const r of [r0, out]) { const p = (t: number, d: number): V3 => [m[0] + r * Math.cos(t), m[1] + r * Math.sin(t), m[2] + d]; o.quad(p(a, 0), p(b, 0), p(b, z * 0.5), p(a, z * 0.5), paint); }
  }
}

const OAK: Paint = [0.330, 0.205, 0.110, 0], PLANK: Paint = [0.370, 0.245, 0.145, 1], IRON: Paint = [0.040, 0.040, 0.043, 5], BRASS: Paint = [0.60, 0.40, 0.14, 5], COPPER: Paint = [0.60, 0.26, 0.13, 5];

function lantern(o: Solid, m: V3, s = 1) {
  const g = new Solid(); g.box([0, 0.01, 0], [0.13, 0.02, 0.13], IRON); g.box([0, 0.12, 0], [0.095, 0.19, 0.095], [1, 0.62, 0.26, 6]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.box([x * 0.052, 0.12, z * 0.052], [0.012, 0.21, 0.012], IRON); g.box([0, 0.215, 0], [0.15, 0.016, 0.15], IRON); g.box([0, 0.255, 0], [0.13, 0.066, 0.13], IRON, 0.25); g.lathe([0, 0.285, 0], [[0.018, 0], [0.012, 0.02], [0.018, 0.035], [0, 0.05]], IRON, 8);
  o.add(g, m, 0.3, s);
}
/** A post with a ball on it. */
function post(o: Solid, x: number, z: number, high: number, w = 0.13, ball = true) { const y = ground(x, z) - 0.1; o.box([x, y + high / 2, z], [w, high, w], PLANK); o.box([x, y + high + 0.012, z], [w * 1.3, 0.03, w * 1.3], PLANK); if (ball) o.lathe([x, y + high + 0.025, z], [[0.03, 0], [0.035, 0.012], [0.062, 0.05], [0.066, 0.075], [0.05, 0.112], [0, 0.135]], PLANK, 14); }
function picket(o: Solid, x: number, y: number, z: number, high: number, turn: number) { const g = new Solid(), w = 0.075, d = 0.024, c: Paint = [0.40, 0.29, 0.19, 1]; g.box([0, (high - 0.06) / 2, 0], [w, high - 0.06, d], c); g.tri([-w / 2, high - 0.06, d / 2], [w / 2, high - 0.06, d / 2], [0, high, d / 2], c); g.tri([w / 2, high - 0.06, -d / 2], [-w / 2, high - 0.06, -d / 2], [0, high, -d / 2], c); for (const s of [-1, 1]) g.quad([s * w / 2, high - 0.06, d / 2], [s * w / 2, high - 0.06, -d / 2], [0, high, -d / 2], [0, high, d / 2], c); o.add(g, [x, y, z], turn); }

/** The fence, the gate standing open, the lanterns, the wall of stones, the front of the house and its chimney. */
export function front(): Solid {
  const o = new Solid();
  // the wall the door is in, and the way through it
  o.quad([-3.2, -0.3, 0], [3.6, -0.3, 0], [3.6, 2.3, 0], [-3.2, 2.3, 0], [0.62, 0.55, 0.44, 4], [0, 0, 1]);
  o.skin(56, 1, (i, j) => { const a = (i / 56) * 2 * PI; return [DOOR[0] + (WIDE + 0.012) * Math.cos(a), DOOR[1] + (WIDE + 0.012) * Math.sin(a), 0.03 - j * 0.42]; }, OAK);
  ring(o, [DOOR[0], DOOR[1], 0.02], WIDE + 0.045, 0.045, OAK, 64, 0.05); arch(o, DOOR, WIDE + 0.09, WIDE + 0.31, -0.22, PI + 0.22, 19, 0.10);
  o.box([DOOR[0], -0.02, 0.22], [1.25, 0.10, 0.52], [0.36, 0.335, 0.30, 3]); o.box([DOOR[0] + 0.03, -0.09, 0.55], [1.7, 0.12, 0.5], [0.33, 0.31, 0.275, 3]);
  ring(o, [1.82, 0.97, 0.03], 0.40, 0.035, OAK, 48, 0.045); arch(o, [1.82, 0.97, 0], 0.44, 0.56, 0.05, PI - 0.05, 11, 0.06); ring(o, [-1.42, 0.90, 0.03], 0.19, 0.028, OAK, 32, 0.04);
  for (const [x, y, r] of [[1.82, 0.97, 0.40], [-1.42, 0.90, 0.19]]) { o.box([x, y, 0.02], [0.022, 2 * r, 0.03], OAK); o.box([x, y, 0.02], [2 * r, 0.022, 0.03], OAK); }
  o.box([1.82, 0.50, 0.14], [0.92, 0.15, 0.22], PLANK);
  // the beam over the door that carries the turf
  o.skin(24, 4, (i, j) => { const x = mix(-1.15, 1.75, i / 24), y = 2.02 - 0.20 * (x - 0.2) ** 2, [a, b] = [[0, 0.02], [0, 0.24], [0.13, 0.24], [0.13, 0.02], [0, 0.02]][j]; return [x, y + a, b]; }, OAK, -1); for (const x of [-1.0, 1.22]) o.beam([x, 1.42, 0.03], [x, 1.80, 0.20], 0.07, 0.07, OAK);
  // the chimney
  for (let k = 0; k < 9; k++) for (let i = 0; i < 4; i++) for (const [x, z, t] of [[(i - 1.5) * 0.15 + (k % 2) * 0.04, 0.29, 0], [0.29, (i - 1.5) * 0.15 + (k % 2) * 0.04, 1], [-0.29, (i - 1.5) * 0.15, 1]]) { const c = 0.24 + 0.12 * rnd(); lump(o, [CHIMNEY[0] + x, 2.72 + k * 0.125, CHIMNEY[2] + z], t ? [0.05, 0.058, 0.074] : [0.074, 0.058, 0.05], [c, c * 0.92, c * 0.82, 3], 0.55, 0.04, 8); }
  o.box([CHIMNEY[0], 3.25, CHIMNEY[2]], [0.54, 1.2, 0.54], [0.16, 0.15, 0.13, 3]); o.box([CHIMNEY[0], 3.86, CHIMNEY[2]], [0.76, 0.08, 0.76], [0.30, 0.28, 0.25, 3]); o.lathe([CHIMNEY[0], 3.90, CHIMNEY[2]], [[0.17, 0], [0.15, 0.10], [0.17, 0.13], [0.17, 0.18], [0.13, 0.19], [0, 0.12]], [0.36, 0.20, 0.13, 3], 14);
  // the gate: hinged on its post, pushed open towards us
  const A: V3 = [-0.86, 0, 2.31], B: V3 = [-1.31, 0, 2.90]; post(o, A[0], A[2], 1.18); { const n = 7, d = sub(B, A), turn = -Math.atan2(d[2], d[0]), foot = ground(A[0], A[2]) + 0.06; for (let k = 0; k < n; k++) { const t = 0.14 + 0.80 * (k / (n - 1)), p = add(A, mul(d, t)), h = 0.86 + 0.10 * Math.cos((k / (n - 1)) * 2 * PI); o.add(new Solid().box([0, h / 2, 0], [0.096, h, 0.03], [0.36 + 0.05 * rnd(), 0.24, 0.145, 1]), [p[0], foot, p[2]], turn); } for (const y of [0.20, 0.62]) o.beam(add(add(A, mul(d, 0.08)), [0, foot + y, 0.03]), add(add(A, mul(d, 0.98)), [0, foot + y, 0.03]), 0.03, 0.08, PLANK); post(o, B[0], B[2], 1.10, 0.10); }
  // the fences on either side
  const run = (a: [number, number], b: [number, number], n: number, high: number) => { const t = -Math.atan2(b[1] - a[1], b[0] - a[0]); for (let k = 0; k <= n; k++) { const x = mix(a[0], b[0], k / n), z = mix(a[1], b[1], k / n); picket(o, x, ground(x, z) + 0.03, z, high + 0.05 * rnd(), t); } for (const y of [0.2, high * 0.68]) o.beam([a[0], ground(...a) + y, a[1] - 0.03], [b[0], ground(...b) + y, b[1] - 0.03], 0.03, 0.06, PLANK); };
  run([-0.98, 2.28], [-3.5, 1.95], 21, 0.78); run([1.10, 2.44], [2.02, 1.90], 7, 0.46); run([2.22, 1.80], [4.2, 1.1], 15, 0.62);
  for (const [x, , z] of LAMPS) { const y = ground(x, z) - 0.1, h = (x < 1.5 ? 0.60 : 1.03) - y; o.box([x, y + h / 2, z], [0.12, h, 0.12], PLANK); o.box([x, y + h, z], [0.17, 0.035, 0.17], PLANK); lantern(o, [x, y + h + 0.015, z], 1.12); }
  // the low wall of field stones on the right
  for (let r = 0; r < 4; r++) for (let k = 0; k < 13 - r; k++) { const x = 1.52 + k * 0.215 + (r % 2) * 0.1 + 0.03 * rnd(), z = 3.25 + 0.05 * rnd() - 0.12 * (x - 1.5), c = 0.24 + 0.13 * rnd(); lump(o, [x, ground(x, z) + 0.05 + r * 0.115, z], [0.115 + 0.02 * rnd(), 0.062, 0.13], [c, c * 0.94, c * 0.85, 3], 0.6, 0.07, 9); }
  // stones along the path
  for (let k = 0; k < 26; k++) { const z = 0.8 + (k >> 1) * 0.40 + 0.1 * rnd(), s = k % 2 ? 1 : -1, x = path(z) + s * (0.56 + 0.07 * z + 0.06 * rnd()), c = 0.22 + 0.12 * rnd(); if (z > 1.9 && z < 3.0) continue; lump(o, [x, ground(x, z), z], [0.09 + 0.04 * rnd(), 0.055 + 0.03 * rnd(), 0.08], [c, c * 0.95, c * 0.86, 3], 0.75, 0.09, 9); }
  return o;
}
/** The door: planks, two battens and a brass knob in the middle. Its hinge is at nought. */
export function door(): Solid {
  const o = new Solid(), c: Paint = [0.350, 0.205, 0.100, 1], n = 60, at = (r: number, a: number, z: number): V3 => [WIDE + r * Math.cos(a), r * Math.sin(a), z];
  for (const z of [0.03, -0.03]) for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, b = ((i + 1) / n) * 2 * PI; o.quad(at(0, 0, z), at(WIDE - 0.006, a, z), at(WIDE - 0.006, b, z), at(0, 0, z), c, [0, 0, Math.sign(z)]); }
  o.skin(n, 1, (i, j) => at(WIDE - 0.006, (i / n) * 2 * PI, j ? -0.03 : 0.03), c); ring(o, [WIDE, 0, 0.034], WIDE - 0.05, 0.035, c, 60, 0.016);
  ring(o, [WIDE, 0, 0.035], 0.072, 0.012, BRASS, 28); o.lathe([0, 0, 0], [[0, 0]], BRASS, 3); const k = new Solid(); k.barrel([0, 0, 0], [[0.022, 0], [0.022, 0.03], [0.048, 0.05], [0.055, 0.075], [0.040, 0.10], [0, 0.108]], BRASS, 20); o.add(k, [WIDE, 0, 0.03], -PI / 2);
  return o;
}

/** The oak on the hill: its trunk and the arms that carry the leaves. */
export function oak(): { wood: Solid; tufts: number[] } {
  const o = new Solid(), foot: V3 = [-2.0, 2.45, -2.2], paint: Paint = [0.215, 0.165, 0.115, 7], tufts: number[] = [];
  o.skin(18, 14, (i, j) => { const t = j / 14, a = ((i % 18) / 18) * 2 * PI, r = 0.55 + 0.75 * (1 - t) ** 3.2 - 0.06 * t + (0.13 * (1 - t) + 0.05) * Math.sin(a * 5 + 2 * t) + 0.05 * Math.sin(a * 9 - 4 * t); return [foot[0] + 0.35 * t * t + r * Math.cos(a), foot[1] + 0.04 + 2.06 * t, foot[2] - r * Math.sin(a)]; }, paint);
  const crown: V3 = [-1.7, 4.4, -2.2], arms: V3[][] = [[crown, [-2.7, 5.0, -2.1], [-4.2, 5.2, -1.9], [-5.0, 4.7, -1.9]], [crown, [-2.1, 5.6, -2.3], [-2.9, 6.5, -2.3]], [crown, [-1.0, 5.5, -2.2], [-0.5, 6.7, -2.4]], [crown, [-0.5, 5.0, -1.9], [1.0, 5.6, -1.8], [2.4, 5.5, -1.7]], [crown, [-0.7, 5.0, -2.8], [0.6, 6.3, -3.0]]];
  for (const a of arms) rod(o, a.map((p, i): [V3, number] => [p, 0.36 * (1 - i / a.length) ** 1.1 + 0.03]), paint, 9);
  for (let k = 0; k < 74; k++) { const a = rnd() * 2 * PI, r = Math.sqrt(rnd()), x = -1.25 + 3.75 * r * Math.cos(a), y = 5.75 + 1.15 * r * Math.sin(a) + (Math.sin(a) < 0 ? 0.25 : 0) - 0.05 * (x + 1.2) ** 2, z = -2.2 + 1.7 * (rnd() - 0.5) * 2; tufts.push(x, y, z, 1.35 + 0.6 * rnd()); }
  return { wood: o, tufts };
}

/** The hill the house is in, from the edge of the turf over the door back and up. */
export function hill(): Solid {
  const o = new Solid(), n = 72, m = 24;
  o.skin(n, m, (i, j) => {
    const x = mix(-8, 8.6, i / n), t = Math.abs(x - 0.25), roof = 2.17 - 0.25 * t * t, ze = 0.30 + 1.15 * smooth(1.7, 3.2, t), g = ground(x, ze), low = Math.max(roof, g - 0.05), k = Math.max(0, j - 2) / (m - 2), top = 3.35 * Math.exp(-(((x + 0.3) / 3.7) ** 2)) + 0.12 * Math.sin(x * 1.7), z = ze - 7 * k ** 1.35;
    if (j === 0) return [x, low - 0.16, ze - 0.05]; if (j === 1) return [x, low - 0.10, ze + 0.02];
    return [x, Math.max(mix(low, top, Math.pow(smooth(-0.25, 0.42, k), 1.25) * 1.02 - 0.02) + 0.05 * Math.sin(x * 4 + k * 9) * k, g * (1 - k) - 0.05), z];
  }, [0, 0, 0, 1], -1);
  return o;
}
export const land = () => new Solid().land(-10, 10, 80, -0.2, 11, 60, ground, [0, 0, 0, 0]);

// ---------------------------------------------------------------- the flowers one comes close to

/** A rose: its petals from the heart out, each a piece of a cup, the outer ones rolled back. */
export function rose(o: Solid, at: V3, way: V3, size: number, tone: V3, petals = 19, fine = 6) {
  const w = norm(way), x = norm(cross(Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], w)), y = cross(w, x), turn = rnd() * 6;
  o.skin(8, 5, (i, j) => { const a_ = (i / 8) * 2 * PI, b = (j / 5) * PI * 0.5, r = size * 0.23 * Math.cos(b); return add(at, add(mul(w, size * (0.10 + 0.34 * Math.sin(b))), add(mul(x, r * Math.cos(a_)), mul(y, r * Math.sin(a_))))); }, [tone[0] * 0.55, tone[1] * 0.38, tone[2] * 0.42, 8]);
  for (let k = 0; k < petals; k++) {
    const t = k / (petals - 1), mid = turn + k * 2.39996, half = mix(1.25, 0.80, t), open = mix(0.05, 1.22, t ** 1.1) + 0.08 * (rnd() - 0.5), long = size * mix(0.62, 1.0, t ** 0.7), r0 = size * mix(0.05, 0.17, t), roll = mix(0.2, 1.15, t), shade = 0.86 + 0.2 * rnd();
    o.skin(fine, fine, (i, j) => { const u = (i / fine) * 2 - 1, v = (j / fine) * (1 - 0.24 * u * u - 0.06 * Math.abs(u)), lean = open * (0.55 + 0.45 * v) + roll * v ** 5, a = mid + u * half * Math.sin(PI * (0.16 + 0.62 * v)) ** 0.8, r = r0 + long * v * Math.sin(lean) * 0.92 + size * 0.10 * Math.sin(PI * v) * (1 - t * 0.5), h = long * v * Math.cos(lean * 0.86) - size * 0.05 * t; return add(at, add(mul(w, h), add(mul(x, r * Math.cos(a)), mul(y, r * Math.sin(a))))); },
      (_p, _i, j) => { const v = j / fine, d = mix(0.62, 1.06, v) * shade * mix(0.80, 1, t); return [tone[0] * d, tone[1] * d * mix(0.80, 1, v), tone[2] * d * mix(0.84, 1, v), 8]; });
  }
}
const GREEN = (d = 1): Paint => [0.080 * d * (0.8 + 0.4 * rnd()), 0.150 * d * (0.85 + 0.3 * rnd()), 0.048 * d, 9];
/** A leaf folded along its rib. */
export function leaf(o: Solid, at: V3, way: V3, long: number, wide: number, paint = GREEN()) {
  const d = norm(way), s = norm(cross(d, [0.1, 1, 0.05])), u = cross(s, d), n = 5; o.skin(4, n, (i, j) => { const t = j / n, e = Math.sin(PI * (0.03 + 0.95 * t) ** 0.85) * wide / 2, q = i / 2 - 1; return add(at, add(mul(d, long * t), add(mul(s, q * e), mul(u, Math.abs(q) * e * 0.45 - long * 0.32 * t * t)))); }, paint);
}
let bell: number[][] | undefined;
/** A foxglove's spire: bells down one side and round, the large ones below. */
function spire(o: Solid, pts: V3[], bells: number, size: number, tone: V3) {
  const line = (t: number): V3 => { const k = Math.min(pts.length - 1.001, t * (pts.length - 1)), i = Math.floor(k); return [0, 1, 2].map((c) => mix(pts[i][c], pts[i + 1][c], k - i)) as V3; };
  rod(o, pts.map((p, i): [V3, number] => [p, size * mix(0.16, 0.05, i / (pts.length - 1))]), [0.12, 0.19, 0.075, 9], 6);
  for (let k = 0; k < bells; k++) {
    const t = 0.36 + 0.62 * (k / bells), p = line(t), a = k * 2.05 + 0.6, s = size * (1 - (k / bells) ** 1.6 * 0.86), d = norm([Math.cos(a) * 0.9, -0.62 + 0.5 * (k / bells), Math.sin(a) * 0.9 + 0.25]), x = norm(cross(d, [0, 1, 0])), y = cross(x, d), c = 0.85 + 0.3 * rnd(), bud = k / bells > 0.80;
    const shape = bell ??= flow([[0.04, 0], [0.17, 0.05], [0.27, 0.24], [0.31, 0.60], [0.36, 0.92], [0.50, 1.10], [0.53, 1.13]], 2), m = shape.length - 1;
    o.skin(14, m, (i, j) => { const b = (i / 14) * 2 * PI, q = Math.max(0, j / m - 0.7) / 0.3, r = s * shape[j][0] * (bud ? 0.75 - 0.3 * (j / m) : 1 + 0.04 * q * Math.sin(b * 4 + k)), l = s * (shape[j][1] * 1.12 - 0.20 * q * q * Math.sin(b)); return add(p, add(mul(d, l), add(mul(x, r * Math.cos(b)), mul(y, r * Math.sin(b))))); }, (_p, i, j) => { const v = j / m, low = v > 0.55 && Math.sin((i / 14) * 2 * PI) < -0.2 && (i * 3 + j) % 4 === 0; return bud ? [0.36, 0.42, 0.20, 9] : [tone[0] * c * mix(0.80, 1.22, v) * (low ? 0.8 : 1), tone[1] * c * mix(0.70, 1.75, v) * (low ? 0.5 : 1), tone[2] * c * mix(0.80, 1.22, v) * (low ? 0.7 : 1), 8]; });
  }
}
const PINK: V3[] = [[0.72, 0.24, 0.27], [0.80, 0.46, 0.40], [0.82, 0.62, 0.48], [0.60, 0.125, 0.165]];
/** The rose bush by the lantern: the one one has to mind. */
export function bush(): Solid {
  const o = new Solid(), heads: [V3, V3, number, number][] = [[[0.66, 0.30, 2.78], [-0.5, 0.35, 0.8], 0.098, 0], [[0.80, 0.52, 2.72], [-0.35, 0.5, 0.8], 0.088, 2], [[0.93, 0.18, 2.96], [-0.1, 0.35, 1], 0.102, 1], [[0.58, 0.02, 2.92], [-0.6, 0.25, 0.75], 0.090, 1], [[1.12, 0.42, 2.86], [0.15, 0.45, 0.9], 0.090, 0], [[0.78, -0.08, 3.08], [-0.3, 0.2, 1], 0.096, 3], [[1.27, 0.12, 3.02], [0.3, 0.3, 0.9], 0.094, 2], [[0.70, 0.62, 2.50], [-0.8, 0.5, 0.35], 0.080, 1], [[1.30, 0.58, 2.70], [0.4, 0.6, 0.7], 0.078, 3]];
  const root: V3 = [0.98, ground(0.98, 2.75), 2.75];
  for (const [p, w, s, c] of heads) { const mid: V3 = [mix(root[0], p[0], 0.6), mix(root[1], p[1], 0.45), mix(root[2], p[2], 0.35)], neck = sub(p, mul(norm(w), s * 0.9)); rod(o, [[root, 0.012], [mid, 0.009], [neck, 0.006], [sub(p, mul(norm(w), s * 0.05)), 0.010]], [0.11, 0.13, 0.055, 9], 6); rose(o, p, w, s, PINK[c]); for (let i = 0; i < 5; i++) leaf(o, sub(p, mul(norm(w), s * 0.16)), add(mul(norm(w), -0.30), [Math.cos(i * 1.257), Math.sin(i * 1.257), 0.2]), s * 0.85, s * 0.28); for (let i = 0; i < 9; i++) { const t = 0.75 * rnd(), q = add(mul(mid, 1 - t), mul(neck, t)); leaf(o, q, [rnd() - 0.5 + w[0] * 0.3, rnd() * 0.7 - 0.2, rnd() - 0.2], 0.10 + 0.05 * rnd(), 0.062); } }
  for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 0.42, p: V3 = [0.98 + r * Math.cos(a), root[1] + 0.12 + 0.92 * rnd(), 2.72 + r * Math.sin(a) * 0.7]; leaf(o, p, [Math.cos(a), 0.4 * rnd() - 0.1, Math.sin(a) + 0.2], 0.11 + 0.05 * rnd(), 0.068, GREEN(0.8)); }
  // a rose and its leaves on the other side, by the open gate
  return o;
}

// ---------------------------------------------------------------- the room

export const HEARTH = { r: 0.45, y: 0.40, z: -4.30, back: -4.78 };
/** Walls under a round ceiling with four oak ribs, the hearth, the beam over it, a chair, a table with a pot and two cups. */
export function room(): Solid {
  const o = new Solid(), W = 1.95, up = (a: number): [number, number] => [W * Math.cos(a), a > PI ? 0 : 1.0 + 1.42 * Math.sin(a)], wall: Paint = [0.66, 0.58, 0.45, 10], z0 = -0.36, z1 = HEARTH.z;
  o.skin(28, 1, (i, j) => { const [x, y] = up((i / 28) * PI); return [x, y, j ? z1 : z0]; }, wall); for (const s of [-1, 1]) o.quad([s * W, 0, z0], [s * W, 0, z1], [s * W, 1, z1], [s * W, 1, z0], wall, [-s, 0, 0]);
  o.quad([-W, 0, z1], [W, 0, z1], [W, 2.5, z1], [-W, 2.5, z1], wall, [0, 0, 1]); o.quad([-W, 0, 0.0], [W, 0, 0.0], [W, 0, z1], [-W, 0, z1], [0.27, 0.165, 0.092, 11], [0, 1, 0]);
  for (const z of [-0.6, -1.8, -3.0, -4.2]) { const pts: V3[] = [[W - 0.02, 0, z], [W - 0.02, 0.5, z]]; for (let i = 0; i <= 16; i++) { const [x, y] = up((i / 16) * PI); pts.push([x * 0.99, y - 0.02, z]); } pts.push([-W + 0.02, 0.5, z], [-W + 0.02, 0, z]); for (let i = 0; i < pts.length - 1; i++) o.beam(pts[i], pts[i + 1], 0.11, 0.10, OAK, [0, 0, 1]); }
  // the hearth
  const { r, y, back } = HEARTH, soot: Paint = [0.105, 0.075, 0.060, 12]; o.quad([-r, 0, back], [r, 0, back], [r, y + r, back], [-r, y + r, back], soot, [0, 0, 1]); for (const s of [-1, 1]) o.quad([s * r, 0, z1], [s * r, 0, back], [s * r, y, back], [s * r, y, z1], soot, [-s, 0, 0]); o.skin(20, 1, (i, j) => { const a = (i / 20) * PI; return [r * Math.cos(a), y + r * Math.sin(a), j ? back : z1]; }, soot); o.quad([-r, 0.03, z1 + 0.02], [r, 0.03, z1 + 0.02], [r, 0.03, back], [-r, 0.03, back], soot, [0, 1, 0]);
  arch(o, [0, y, z1], r, r + 0.17, 0, PI, 13, 0.07); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const c = 0.30 + 0.09 * rnd(); lump(o, [s * (r + 0.085), 0.075 + k * 0.133, z1 + 0.01], [0.086, 0.064, 0.065], [c, c * 0.93, c * 0.82, 3], 0.4, 0.02, 10); } o.box([0, 0.02, z1 + 0.26], [1.5, 0.05, 0.52], [0.31, 0.285, 0.25, 3]);
  for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 0.12; rod(o, [[[x - 0.16, 0.08 + 0.05 * (k % 2), -4.55 + 0.03 * k], 0.042], [[x + 0.17, 0.10 + 0.08 * ((k + 1) % 2), -4.52 - 0.02 * k], 0.036]], [0.10, 0.055, 0.032, 12], 8); }
  // the kettle on its hook
  const K: V3 = [0.02, 0.38, -4.48]; o.lathe(K, [[0.05, 0], [0.098, 0.012], [0.112, 0.05], [0.106, 0.10], [0.075, 0.138], [0.045, 0.150], [0.045, 0.158], [0.03, 0.172], [0.010, 0.178], [0.014, 0.196], [0, 0.204]], COPPER, 24); rod(o, [[add(K, [-0.095, 0.05, 0]), 0.020], [add(K, [-0.145, 0.09, 0.01]), 0.015], [add(K, [-0.175, 0.145, 0.015]), 0.010]], COPPER, 8); rod(o, Array.from({ length: 9 }, (_, i): [V3, number] => { const a = (i / 8) * PI; return [add(K, [0.095 * Math.cos(a), 0.11 + 0.15 * Math.sin(a), 0]), 0.006]; }), IRON, 6); rod(o, [[add(K, [0, 0.255, 0]), 0.006], [[0.02, 0.90, -4.48], 0.006]], IRON, 6);
  // the beam over the fire
  o.skin(30, 8, (i, j) => { const x = mix(-1.12, 1.12, i / 30), q = [[1.22, -4.30], [1.22, -4.115], [1.2195, -4.098], [1.212, -4.0945], [1.16, -4.093], [1.108, -4.096], [1.098, -4.105], [1.097, -4.12], [1.097, -4.30]][j], e = 0.004 * Math.sin(x * 6) * (j > 1 && j < 8 ? 1 : 0); return [x, q[0] - (j > 4 ? e * 2 : 0), q[1] + e]; }, OAK, -1); for (const s of [-1, 1]) { o.box([s * 1.12, 1.159, -4.196], [0.004, 0.123, 0.206], OAK); o.box([s * 0.82, 1.02, -4.22], [0.10, 0.16, 0.15], OAK); }
  // a chair by the fire
  const c = new Solid(), cloth: Paint = [0.105, 0.150, 0.120, 13]; lump(c, [0, 0.36, 0.02], [0.32, 0.12, 0.33], cloth, 0.42, 0, 24); lump(c, [0, 0.47, 0.05], [0.25, 0.08, 0.28], [0.15, 0.20, 0.16, 13], 0.5, 0, 24); lump(c, [0, 0.72, -0.30], [0.32, 0.44, 0.11], cloth, 0.55, 0, 24); for (const s of [-1, 1]) { lump(c, [s * 0.34, 0.45, 0], [0.085, 0.17, 0.33], cloth, 0.6, 0, 16); lump(c, [s * 0.31, 0.80, -0.17], [0.05, 0.28, 0.16], cloth, 0.65, 0, 16); for (const z of [-0.26, 0.26]) rod(c, [[[s * 0.26, 0.25, z], 0.025], [[s * 0.28, 0, z * 1.1], 0.016]], OAK, 8); } o.add(c, [1.02, 0, -3.10], -2.25 + PI * 0.5 + 0.35);
  // a table with a pot and two cups
  const t = new Solid(), glaze: Paint = [0.20, 0.27, 0.31, 14], cream: Paint = [0.70, 0.64, 0.53, 14]; t.lathe([0, 0.50, 0], [[0.03, -0.5], [0.03, -0.03], [0.30, -0.025], [0.31, 0], [0, 0.0005]], OAK, 28); t.lathe([0, 0.50, 0], [[0.045, 0], [0.09, 0.03], [0.10, 0.07], [0.075, 0.115], [0.04, 0.125], [0.045, 0.13], [0.012, 0.145], [0.016, 0.16], [0, 0.166]], glaze, 22); rod(t, [[[0.09, 0.55, 0], 0.014], [[0.13, 0.575, 0], 0.011], [[0.155, 0.62, 0], 0.008]], glaze, 8); rod(t, [[[-0.085, 0.59, 0], 0.007], [[-0.135, 0.60, 0], 0.008], [[-0.13, 0.545, 0], 0.007], [[-0.09, 0.535, 0], 0.006]], glaze, 7); for (const [x, z] of [[0.17, 0.15], [-0.12, 0.19]]) t.lathe([x, 0.50, z], [[0.022, 0], [0.036, 0.02], [0.041, 0.055], [0.037, 0.055], [0.03, 0.04], [0, 0.04]], cream, 16); o.add(t, [-1.10, 0, -3.02], 0.5);
  // logs in a basket
  o.lathe([-0.93, 0, -4.02], [[0.17, 0], [0.22, 0.14], [0.235, 0.27], [0.215, 0.275], [0.20, 0.15], [0, 0.10]], [0.36, 0.24, 0.12, 13], 18); for (let k = 0; k < 6; k++) { const a = k * 1.05; rod(o, [[[-0.93 + 0.09 * Math.cos(a), 0.14, -4.02 + 0.09 * Math.sin(a)], 0.045], [[-0.93 + 0.13 * Math.cos(a), 0.42 + 0.06 * rnd(), -4.02 + 0.11 * Math.sin(a)], 0.042]], [0.30, 0.21, 0.135, 7], 8); }
  return o;
}

/** What stands on the shelf beside the plaque: a jug of foxgloves and roses, a candle, a cup of tea, and the key to the door. Inches from SHELF. */
export const JUG: V3 = [5.5, 0, -3.9], CANDLE: V3 = [-6.7, 0, -2.5], CUP: V3 = [2.9, 0, -0.9];
export function shelf(): Solid {
  const o = new Solid(), white: Paint = [0.74, 0.70, 0.62, 14], clay = (y: number): Paint => (y < 0.55 ? [0.46, 0.31, 0.20, 13] : y < 0.75 ? [0.40, 0.44, 0.41, 14] : [0.62, 0.66, 0.60, 14]), jug: Paint = [0.62, 0.66, 0.60, 14];
  turned(o, JUG, [[1.40, 0], [1.50, 0.05], [1.62, 0.5], [2.02, 1.4], [2.20, 2.4], [2.04, 3.5], [1.62, 4.5], [1.38, 5.2], [1.42, 5.8], [1.62, 6.2], [1.66, 6.32], [1.56, 6.34], [1.34, 5.8], [1.26, 5.2]], clay, 56); bow(o, JUG, [[1.36, 5.5, 0.4, 0.23], [2.0, 5.95, 0.6, 0.25], [2.75, 5.6, 0.8, 0.25], [3.0, 4.6, 0.85, 0.24], [2.75, 3.4, 0.75, 0.22], [2.1, 2.7, 0.55, 0.25]], jug);
  const at = (x: number, y: number, z: number): V3 => add(JUG, [x, y, z]), tone: V3[] = [[0.60, 0.185, 0.36], [0.70, 0.33, 0.44], [0.46, 0.16, 0.42]];
  spire(o, [at(-0.2, 5, -0.2), at(-0.7, 11, -0.6), at(-1.7, 17.5, -0.8), at(-2.3, 21.5, -0.7)], 40, 1.10, tone[0]); spire(o, [at(0.4, 5, 0), at(1.3, 10.5, 0.1), at(2.3, 16, 0.2), at(2.8, 18.6, 0.2)], 34, 1.05, tone[1]); spire(o, [at(0.1, 5, -0.5), at(0.6, 12, -1.4), at(0.8, 20, -1.6), at(0.7, 25, -1.4)], 42, 1.08, tone[2]);
  for (const [p, w, s, c] of [[at(-0.75, 7.0, 1.25), [-0.35, 0.45, 0.85], 1.42, 1], [at(1.05, 7.5, 1.1), [0.45, 0.5, 0.8], 1.28, 0], [at(0.15, 8.9, 0.6), [0, 0.65, 0.75], 1.12, 2], [at(-1.8, 8.3, 0.3), [-0.8, 0.5, 0.5], 1.05, 0]] as [V3, V3, number, number][]) { rod(o, [[at(0, 5, 0), 0.10], [sub(p, mul(norm(w), s * 0.4)), 0.09]], [0.11, 0.15, 0.06, 9], 6); rose(o, p, w, s, PINK[c], 23, 9); }
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.5 + 0.9 * rnd(); leaf(o, at(r * Math.cos(a), 5.7 + 2.3 * rnd(), r * Math.sin(a)), [Math.cos(a), 0.45 * rnd() + 0.05, Math.sin(a)], 1.7 + 0.9 * rnd(), 1.1); }
  // the candle in its brass holder
  turned(o, CANDLE, [[1.70, 0.02], [1.92, 0.16], [2.02, 0.34], [1.98, 0.38], [1.86, 0.28], [1.5, 0.15], [0.80, 0.14], [0.58, 0.30], [0.50, 0.62], [0.64, 0.78], [0.66, 0.86], [0.52, 1.0], [0.54, 1.25], [0.74, 1.42], [0.76, 1.48], [0.66, 1.50], [0.46, 1.44]], BRASS, 48, 4); bow(o, CANDLE, Array.from({ length: 8 }, (_, i): [number, number, number, number] => { const a = -2.5 + (i / 7) * 5.0; return [-2.42 - 0.55 * Math.cos(a), 0.50, 0.55 * Math.sin(a) + 0.4, 0.10]; }), BRASS, 10);
  turned(o, CANDLE, [[0.45, 1.3], [0.445, 3.2], [0.44, 4.9], [0.43, 5.14], [0.36, 5.24], [0.25, 5.18], [0, 5.10]], [0.80, 0.70, 0.52, 15], 32, 4); bow(o, CANDLE, [[0.36, 5.2, 0.2, 0.07], [0.43, 5.0, 0.24, 0.10], [0.44, 4.5, 0.245, 0.10], [0.43, 4.2, 0.24, 0.04]], [0.80, 0.70, 0.52, 15], 8); rod(o, [[add(CANDLE, [0, 5.1, 0]), 0.035], [add(CANDLE, [0.05, 5.45, 0]), 0.03]], [0.03, 0.025, 0.02, 2], 5);
  // tea
  turned(o, CUP, [[1.0, 0.0], [1.15, 0.05], [1.8, 0.18], [2.42, 0.42], [2.46, 0.47], [2.38, 0.48], [1.8, 0.28], [1.15, 0.20], [0, 0.19]], white, 56, 5); turned(o, add(CUP, [0, 0.2, 0]), [[0.78, 0], [0.80, 0.12], [0.92, 0.28], [1.32, 0.80], [1.55, 1.45], [1.64, 2.02], [1.64, 2.09], [1.58, 2.08], [1.50, 1.60], [1.20, 0.8]], white, 48, 5);
  o.lathe(add(CUP, [0, 1.92, 0]), [[1.525, 0], [0, 0.002]], [0.20, 0.075, 0.022, 5.5], 40); bow(o, CUP, [[1.50, 1.92, 0.30, 0.12], [1.95, 2.02, 0.42, 0.12], [2.28, 1.80, 0.50, 0.11], [2.26, 1.40, 0.50, 0.105], [1.92, 1.02, 0.42, 0.11], [1.36, 0.86, 0.30, 0.13]], white);
  // the key
  const k = new Solid(), hoop = (x: number, z: number, R: number) => k.skin(30, 10, (i, j) => { const a = (i / 30) * 2 * PI, b = (j / 10) * 2 * PI, q = R + 0.085 * Math.cos(b); return [x + q * Math.cos(a), 0.10 + 0.085 * Math.sin(b), z + q * Math.sin(a)]; }, IRON);
  hoop(-0.36, 0, 0.36); hoop(0.12, 0.40, 0.33); hoop(0.12, -0.40, 0.33); rod(k, ([[0.32, 0.02], [0.36, 0.15], [0.46, 0.19], [0.56, 0.15], [0.62, 0.10], [0.70, 0.15], [0.76, 0.15], [0.82, 0.10], [2.5, 0.095], [3.2, 0.095], [3.3, 0.12], [3.42, 0.10], [3.46, 0.02]] as const).map(([x, q]): [V3, number] => [[x, 0.10, 0], q]), IRON, 14);
  for (const [x, z, w, d] of [[2.62, 0.30, 0.10, 0.50], [2.80, 0.18, 0.26, 0.26], [3.00, 0.30, 0.12, 0.50], [2.80, 0.50, 0.44, 0.09]]) k.box([x, 0.10, z], [w, 0.09, d], IRON); o.add(k, [-4.4, 0, -0.1], 0.24);
  return o;
}
/** The sawn edge of the plaque, in inches. */
export const side = () => new Solid().box([0, 0, -0.254], [7.81, 9.97, 0.5], [0.52, 0.375, 0.225, 16]);

/** What grows where: x, y, z, how high; then which plant (garden.py), its mirror, how much it sways, and a number of its own. */
export function beds(): number[] {
  const all: number[] = [], put = (k: number, x: number, z: number, h: number, y = ground(x, z) - 0.03) => all.push(x, y, z, h, k, rnd() < 0.5 ? 1 : -1, k === 5 ? 0.3 : 1, rnd());
  const many = (n: number, kinds: number[], x0: number, x1: number, z0: number, z1: number, h0: number, h1: number) => { for (let i = 0; i < n; i++) { const x = mix(x0, x1, rnd()), z = mix(z0, z1, rnd()); if (Math.abs(x - path(z)) < 0.62 + 0.09 * z) continue; put(kinds[Math.floor(rnd() * kinds.length)], x, z, mix(h0, h1, rnd())); } };
  // on the left: foxgloves before the hill, daisies and broad leaves in front of the fence
  for (const [x, z, h] of [[-3.0, 1.35, 1.45], [-2.55, 1.55, 1.30], [-3.5, 1.5, 1.35], [-2.15, 1.35, 1.15], [-1.75, 0.55, 1.0], [2.75, 1.0, 1.15], [3.3, 0.9, 1.3], [-4.2, 1.3, 1.4]]) put(0, x, z, h);
  for (const [x, z, h] of [[-0.98, 0.42, 1.55], [-1.16, 0.5, 1.15], [-2.0, 1.0, 1.0], [1.28, 0.50, 0.95], [2.4, 0.55, 0.9], [-3.0, 2.4, 0.9]]) put(1, x, z, h);
  many(17, [2, 2, 7, 6], -3.4, -1.45, 2.95, 4.3, 0.55, 0.85); many(12, [2, 7, 3, 6], -2.4, -0.9, 3.5, 5.2, 0.5, 0.75); many(8, [3, 6, 2], -2.9, -0.7, 0.8, 2.1, 0.5, 0.8);
  for (let k = 0; k < 22; k++) { const z = 0.75 + 0.30 * (k >> 1) + 0.12 * rnd(), s = k % 2 ? 1 : -1, x = path(z) + s * (0.68 + 0.075 * z + 0.16 * rnd()); if (z > 2.0 && z < 3.2 && s > 0) continue; put([7, 6, 2, 3, 7, 6][(k * 5) % 6], x, z, 0.26 + 0.22 * rnd()); }
  for (const [x, z, h] of [[-1.35, 1.25, 1.05], [1.75, 1.45, 0.95], [-1.05, 1.55, 0.8]]) put(0, x, z, h);
  // on the right: lavender round the lanterns, roses before the wall
  for (const [x, z, h] of [[1.55, 2.2, 0.72], [1.95, 2.35, 0.75], [1.25, 2.15, 0.62], [2.5, 1.7, 0.8], [1.15, 1.2, 0.55], [1.55, 0.9, 0.55], [2.05, 1.1, 0.62], [0.98, 1.65, 0.5], [-0.62, 1.35, 0.5], [-0.75, 1.8, 0.55]]) put(3, x, z, h);
  many(10, [1, 7, 6, 2], 1.45, 3.6, 2.5, 3.1, 0.55, 0.85); many(13, [7, 6, 2, 3], 0.9, 3.2, 3.5, 5.0, 0.4, 0.62);
  for (const x of [1.52, 1.72, 1.93, 2.12]) put(x > 1.8 ? 2 : 1, x, 0.16, 0.34, 0.55);
  // grass along the edge of the turf, and ivy under it
  for (let i = 0; i < 44; i++) { const x = mix(-2.4, 2.9, i / 43), t = Math.abs(x - 0.25), z = 0.27 - 0.55 * rnd() * rnd(); put(6, x + 0.1 * rnd(), z, 0.26 + 0.24 * rnd(), 2.10 - 0.25 * t * t + (0.27 - z) * 0.9); }
  for (let i = 0; i < 30; i++) { const x = mix(-6, 6.5, rnd()), k = rnd(), top = 3.35 * Math.exp(-(((x + 0.3) / 3.7) ** 2)); put(6, x, -0.9 - 1.6 * k, 0.32 + 0.2 * rnd(), top * (0.86 + 0.08 * k) - 0.05); }
  for (const [x, h, y] of [[-1.55, 1.0, 1.62], [-1.12, 0.85, 1.86], [-1.95, 0.9, 1.30], [-0.72, 0.42, 2.02], [1.36, 0.55, 1.92], [2.30, 0.75, 1.25], [0.30, 0.22, 2.10], [2.62, 0.7, 0.95]]) put(5, x, 0.21, h, y);
  return all;
}

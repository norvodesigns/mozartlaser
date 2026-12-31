// What stands on the table in the page of the monogram slates, in inches with the cloth at nought: the cloth itself, a jug of
// laurel, lemons, glasses and plates; and the laurel of the wreath, whose leaves stand where they are cut into the stone.

import { mesh, type Mesh } from './gl';
import { add, axis, cross, mix, mul, norm, qmul, qrot, smooth, sub, type Pose, type V3 } from './math';
import { Solid, type Paint } from './solid';
import { flow, rod, turned } from './turned';

const PI = Math.PI;
let seed = 23; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Kinds: 0 linen, 2 stems, 3 porcelain and the jug, 4 lemonade, 4.5 its top, 5 a slice of lemon, 6 its rind, 7 a chip of slate, 9 a slate's side, 10 its face. */
const LINEN: Paint = [0.72, 0.69, 0.63, 0];
export const FRONT = 9.5;
export function cloth(): Solid {
  const o = new Solid(), fold = (x: number, z: number) => 0.030 * Math.sin(x * 0.55 + 0.4 * Math.sin(z * 0.3)) + 0.022 * Math.sin(z * 0.8 + x * 0.21) + 0.05 * Math.exp(-((x - 6.1) ** 2) / 0.05) + 0.045 * Math.exp(-((z + 5.2) ** 2) / 0.06);
  o.skin(150, 74, (i, j) => { const x = -23 + (46 * i) / 150; if (j < 60) { const z = -58 + ((FRONT + 58) * j) / 60; return [x, -0.06 + fold(x, z) * smooth(FRONT, FRONT - 2, z) - 0.02, z]; } const t = (j - 60) / 14, d = t * 13, w = (0.55 * Math.sin(x * 0.62 + 0.5 * Math.sin(x * 0.27)) + 0.22 * Math.sin(x * 1.7 + 1)) * smooth(0, 6, d); return [x, -0.06 - Math.max(0, d - 0.35), FRONT + 0.45 * Math.sin(Math.min(1, d / 0.7) * PI * 0.5) + w]; }, LINEN, -1);
  return o;
}

// ---------------------------------------------------------------- laurel

/** One leaf, one long: from its stalk along x, its upper side to z. */
function leaf(): { p: number[]; n: number[]; uv: number[]; ix: number[] } {
  const N = 9, M = 4, p: number[] = [], n: number[] = [], uv: number[] = [], ix: number[] = [], P = (i: number, j: number): V3 => { const u = Math.min(1, Math.max(0, i / N)), v = (j / M) * 2 - 1, w = 0.205 * Math.sin(PI * Math.min(1, u * 1.02)) ** 0.85 * (1 - 0.22 * u); return [u, v * w, 0.30 * w * v * v - 0.16 * u * u + 0.035 * Math.sin(u * 9) * v]; };
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const a = P(i, j); p.push(...a); n.push(...norm(cross(sub(P(i + 0.4, j), P(i - 0.4, j)), sub(P(i, j + 0.4), P(i, j - 0.4))))); uv.push(i / N, (j / M) * 2 - 1); if (i < N && j < M) { const k = i * (M + 1) + j; ix.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2); } }
  return { p, n, uv, ix };
}
/** Leaves in many places: where, how long; which way they are turned; how dark, and which. */
export function leavesAt(gl: WebGL2RenderingContext, at: number[], turn: number[], look: number[], moving = false): Mesh {
  const l = leaf(); return mesh(gl, [[0, 3, new Float32Array(l.p)], [1, 3, new Float32Array(l.n)], [2, 2, new Float32Array(l.uv)], [3, 4, new Float32Array(at), 1], [4, 4, new Float32Array(turn), 1], [5, 2, new Float32Array(look), 1]], new Uint16Array(l.ix), at.length / 4, moving);
}
/** Turned so that x looks along `way` and z as near to `up` as it can. */
export const facing = (way: V3, up: V3): Pose['q'] => { const x = norm(way), y = norm(cross(up, x)), z = cross(x, y), t = x[0] + y[1] + z[2]; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; } if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; } if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; } const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; };
export const JUG: V3 = [-0.5, 0, -3.6];
/** The jug and everything of laurel that isn't alive on the stone: branches in the jug, and a run of them down the table. */
export function table(gl: WebGL2RenderingContext): { solid: Mesh; leaves: Mesh } {
  const o = new Solid(), at: number[] = [], turn: number[] = [], look: number[] = [], STEM: Paint = [0.17, 0.16, 0.055, 2];
  const sprig = (pts: V3[], n: number, size: number, low = false) => { const line = flow(pts.map((p) => [...p]), 5) as unknown as V3[]; rod(o, line.map((p, i): [V3, number] => [p, mix(0.085, 0.03, i / line.length)]), STEM, 6);
    for (let i = 0; i < n; i++) { const t = (0.14 + 0.86 * (i / (n - 1))) * (line.length - 1), k = Math.min(line.length - 2, Math.floor(t)), p = add(line[k], mul(sub(line[k + 1], line[k]), t - k)), d = norm(sub(line[k + 1], line[k])), a = i * 2.4 + rnd() * 0.7, s = norm(cross(d, Math.abs(d[1]) > 0.8 ? [1, 0, 0.3] : [0, 1, 0])), u = cross(s, d); let out = add(mul(s, Math.cos(a)), mul(u, Math.sin(a) * (low ? 0.45 : 1))); if (low) out = [out[0], Math.abs(out[1]) * 0.7 + 0.12, out[2]]; const open = i === n - 1 ? 0.2 : 0.75 + 0.35 * rnd(), w = norm(add(mul(d, Math.cos(open)), mul(out, Math.sin(open)))), l = size * (0.75 + 0.5 * rnd()) * (i > n - 4 ? 0.75 : 1); at.push(...p, l); turn.push(...facing(w, norm(add(add(out, mul(d, -0.2)), [0, 0.7, 0])))); look.push(rnd(), rnd()); } };
  const J = JUG, jug: Paint = [0.70, 0.66, 0.58, 3]; turned(o, J, [[1.15, 0], [1.28, 0.06], [1.75, 0.9], [2.02, 2.2], [1.85, 3.7], [1.30, 4.9], [1.12, 5.6], [1.22, 6.25], [1.34, 6.45], [1.27, 6.5], [1.12, 6.2]], jug, 56, 6); rod(o, (flow([[1.15, 5.7, 0, 0.19], [1.9, 6.1, 0, 0.21], [2.75, 5.3, 0, 0.21], [2.75, 3.9, 0, 0.20], [2.25, 3.0, 0, 0.20], [1.85, 2.75, 0, 0.23]], 6)).map(([x, y, z, q]): [V3, number] => [add(J, qrot(axis([0, 1, 0], -0.5), [x, y, z])), q]), jug, 14); o.lathe(add(J, [0, 5.4, 0]), [[1.12, 0], [0, 0.01]], [0.02, 0.02, 0.012, 3], 30);
  const up = (x: number, y: number, z: number): V3 => add(J, [x, 5.2 + y, z]); [[-4.6, 5.4, 1.5], [-2.9, 7.6, -0.6], [-1.1, 8.9, 0.8], [0.8, 9.4, -0.8], [2.6, 7.7, 0.9], [4.6, 5.9, -0.3], [-5.2, 2.6, -0.8], [5.4, 3.0, 1.2], [1.6, 6.0, 1.9], [-1.9, 5.4, 2.0], [0.1, 7.2, -2.0], [-3.5, 4.2, -2.1], [3.7, 4.4, -2.3]].forEach(([x, y, z]) => sprig([up(x * 0.04, -0.6, z * 0.04), up(x * 0.20, y * 0.30, z * 0.2), up(x * 0.56, y * 0.70, z * 0.55), up(x, y * 0.97, z)], 15, 1.85));
  for (let k = 0; k < 9; k++) { const z = -8 - k * 4.6; sprig([[-0.9 + 0.8 * Math.sin(k * 2.1), 0.22, z + 3], [0.2 * Math.sin(k), 0.34, z], [0.9 * Math.sin(k * 1.3 + 1), 0.24, z - 3.4]], 15, 1.7, true); }
  sprig([[-6.4, 0.16, 6.3], [-5.0, 0.24, 6.6], [-3.2, 0.20, 6.2], [-1.9, 0.12, 6.75]], 12, 1.35, true); sprig([[6.9, 0.16, 3.0], [6.0, 0.20, 4.4], [4.9, 0.14, 5.4]], 8, 1.25, true);
  return { solid: o.mesh(gl), leaves: leavesAt(gl, at, turn, look) };
}

// ---------------------------------------------------------------- the wreath

export type Sprout = { at: V3; way: V3; out: V3; long: number; when: number };
const RING: V3 = [-0.017, 0.057, 0], WIDE = 1.255;
const onRing = (a: number, side: number): V3 => [RING[0] + side * WIDE * Math.sin(a), RING[1] - WIDE * Math.cos(a), 0];
/** Every leaf of the wreath as it is cut: where it starts, where it points, how long it is, and when it comes. */
export const WREATH: Sprout[] = [-1, 1].flatMap((side) => Array.from({ length: 12 }, (_, i) => i).flatMap((i): Sprout[] => {
  const a = ((15.6 + 14.05 * i) * PI) / 180, at = onRing(a, side), along: V3 = [side * Math.cos(a), Math.sin(a), 0], out: V3 = [side * Math.sin(a), -Math.cos(a), 0], long = mix(0.255, 0.165, i / 11), when = i / 12; if (i === 11) return [{ at: onRing(a - 0.09, side), way: along, out, long: long * 0.9, when }];
  return [1, -1].map((s) => ({ at, way: norm(add(mul(along, 0.66), mul(out, s * 0.75))), out: mul(out, s), long, when: when + (s > 0 ? 0 : 0.03) }));
}));
/** The two stems of it: how far along each point is, for the shader. */
export function stems(): Solid { const o = new Solid(); for (const side of [-1, 1]) rod(o, Array.from({ length: 40 }, (_, k): [V3, number] => { const t = k / 39, a = mix(0.13, (170 * PI) / 180, t); return [onRing(a, side), mix(0.022, 0.009, t)]; }), [0.20, 0.23, 0.07, 2], 6); return o; }

// ---------------------------------------------------------------- glasses, plates, lemons, chips

export const tumbler = (): Solid => { const o = new Solid(); turned(o, [0, 0, 0], [[0, 0.02], [1.02, 0.02], [1.16, 0.10], [1.20, 0.5], [1.32, 3.0], [1.40, 4.55], [1.42, 4.64], [1.36, 4.58]], [1, 1, 1, 0], 44, 4); return o; };
export function lemonade(): Solid {
  const o = new Solid(); turned(o, [0, 0, 0], [[0, 0.32], [0.98, 0.32], [1.12, 0.42], [1.24, 2.4], [1.30, 3.75]], [0.80, 0.755, 0.52, 4], 40, 3); o.lathe([0, 3.75, 0], [[1.30, 0], [0, 0.001]], [0.82, 0.78, 0.55, 4.5], 40);
  slice(o, [-0.60, 4.35, 1.02], norm([-0.30, 0.20, 0.93]), 0.92); return o;
}
/** A slice of lemon: `n`, the way it looks. */
function slice(o: Solid, m: V3, n: V3, r: number) {
  const a = norm(cross([0, 1, 0.001], n)), b = cross(n, a), S = 40, at = (q: number, t: number, z: number): V3 => add(m, add(add(mul(a, q * Math.cos(t)), mul(b, q * Math.sin(t))), mul(n, z)));
  for (const z of [0.08, -0.08]) for (let i = 0; i < S; i++) { const t0 = (i / S) * 2 * PI, t1 = ((i + 1) / S) * 2 * PI; for (let k = 0; k < 6; k++) o.quad(at(r * (k / 6), t0, z), at(r * (k / 6), t1, z), at(r * ((k + 1) / 6), t1, z), at(r * ((k + 1) / 6), t0, z), k > 4 ? [0.80, 0.60, 0.06, 5] : k === 4 || i % 5 === 0 ? [0.84, 0.80, 0.58, 5] : [0.82, 0.70, 0.22, 5], mul(n, Math.sign(z))); }
  for (let i = 0; i < S; i++) o.quad(at(r, (i / S) * 2 * PI, -0.08), at(r, ((i + 1) / S) * 2 * PI, -0.08), at(r, ((i + 1) / S) * 2 * PI, 0.08), at(r, (i / S) * 2 * PI, 0.08), [0.80, 0.58, 0.05, 5]);
}
export function lemons(): Solid {
  const o = new Solid(), body = (m: V3, turn: number, tip: number, from: number) => { const q = qmul(axis([0, 1, 0], turn), axis([0, 0, 1], tip)); o.skin(32, 20, (i, j) => { const t = mix(from, 1, j / 20), x = (t - 0.5) * 2.9, e = Math.sin(PI * Math.min(1, Math.max(0, t))) ** 0.62, r = 1.02 * e * (1 - 0.18 * Math.abs(2 * t - 1) ** 6) + 0.02, a = (i / 32) * 2 * PI; return add(m, qrot(q, [x, r * Math.cos(a), r * Math.sin(a)])); }, [0.80, 0.56, 0.045, 6]); return q; };
  body([-4.35, 0.98, 3.4], 0.5, 0.08, 0); const m: V3 = [-2.95, 0.90, 5.0], q = body(m, -2.05, 0.16, 0.5); slice(o, add(m, qrot(q, [0.02, 0, 0])), qrot(q, [-1, 0, 0]), 1.0); return o;
}
export const plate = (): Solid => { const o = new Solid(); turned(o, [0, 0, 0], [[0, 0.12], [2.9, 0.12], [3.4, 0.20], [3.9, 0.50], [5.1, 0.72], [5.2, 0.76], [5.15, 0.80], [3.95, 0.60], [3.3, 0.30], [2.6, 0.24], [0, 0.24]], [0.80, 0.78, 0.74, 3], 72, 5); return o; };
/** Chips that fly off when the block opens: where from (the fourth number says which way and how fast). */
export function chips(gl: WebGL2RenderingContext): Mesh {
  const o = new Solid(), a: V3 = [-0.12, 0, 0], b: V3 = [0.10, 0.05, 0.01], c: V3 = [0.13, -0.05, -0.01], d: V3 = [-0.02, -0.09, 0.02], up: V3 = [0, 0, 0.03]; for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]] as [V3, V3][]) { o.tri(add(p, up), add(d === p ? a : b, up), add(q, up), [0.11, 0.115, 0.125, 7]); o.quad(p, q, add(q, up), add(p, up), [0.11, 0.115, 0.125, 7]); } o.quad(add(a, up), add(d, up), add(c, up), add(b, up), [0.12, 0.125, 0.135, 7]);
  return o.mesh(gl, Array.from({ length: 46 }, () => [(rnd() - 0.5) * 1.1, (rnd() - 0.5) * 3.8, 1.5 + rnd() * 0.6, rnd()]).flat());
}

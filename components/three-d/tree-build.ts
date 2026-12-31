// What stands on the table in the page of the Christmas coin, in inches with the table at nought: the coin itself, a box of glass balls
// in tissue paper, and a little fir with its lights. The front of the box is the plane z = 0.

import { mesh, type Mesh } from './gl';
import { facing } from './laurel-build';
import { add, clamp, cross, mix, mul, norm, smooth, sub, type V3 } from './math';
import { Solid, type Paint } from './solid';
import { flow, rod, turned } from './turned';

const PI = Math.PI;
let seed = 41; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
/** Kinds: 0 the table, 1 the box, 2 its inside, 3 tissue paper, 4 glass, 5 silver caps, 6 the pot, 7 bark, 9 the coin's edge, 10 its front, 11 its back. */
export const THICK = 0.25;
export function coin(): Solid {
  const o = new Solid(), S = 72, b = 0.018, h = THICK / 2, wood: Paint = [0.40, 0.27, 0.145, 9], at = (r: number, a: number, z: number): V3 => [r * Math.cos(a), r * Math.sin(a), z];
  for (const [z, kind] of [[h, 10], [-h, 11]] as const) for (let i = 0; i < S; i++) o.tri([0, 0, z], at(1 - b, ((i + (z > 0 ? 0 : 1)) / S) * 2 * PI, z), at(1 - b, ((i + (z > 0 ? 1 : 0)) / S) * 2 * PI, z), [1, 1, 1, kind]);
  o.skin(S, 5, (i, j) => { const a = (i / S) * 2 * PI, t = [[1 - b, h], [1 - b * 0.25, h - b * 0.25], [1, h - b * 1.2], [1, b * 1.2 - h], [1 - b * 0.25, b * 0.25 - h], [1 - b, -h]][j]; return at(t[0], a, t[1]); }, wood, -1);
  return o;
}
export function table(): Solid { const o = new Solid(); o.quad([-46, 0, 16], [46, 0, 16], [46, 0, -17], [-46, 0, -17], [0.112, 0.060, 0.033, 0]); o.box([0, -0.7, 16], [92, 1.4, 0.4], [0.10, 0.052, 0.028, 0]); return o; }

/** The box: how far it goes to either side, how high, how deep. */
export const BOX = { x: 3.75, y: 2.25, z: 5.3, wall: 0.2 };
/** How high the paper lies in it. */
const paper = (x: number, z: number) => 0.80 + 0.16 * Math.sin(x * 1.7 + 1.1 * Math.sin(z * 1.3)) + 0.10 * Math.sin(z * 2.9 + x) + 0.13 * Math.abs(Math.sin(x * 2.3 - z * 1.9 + 0.8 * Math.sin(z * 1.1))) + 0.09 * Math.abs(Math.sin(x * 4.6 + z * 3.7 + Math.sin(x * 2))) + 0.05 * Math.abs(Math.sin(x * 9.1 - z * 8.3)) - 0.50 * Math.exp(-((x * x) / 1.5 + ((z + 2.7) ** 2) / 1.3));
export function box(): Solid {
  const o = new Solid(), { x, y, z, wall: w } = BOX, out: Paint = [0.030, 0.072, 0.048, 1], inn: Paint = [0.30, 0.22, 0.13, 2];
  const side = (m: V3, s: V3, face: V3) => { const [a, b, c] = [s[0] / 2, s[1] / 2, s[2] / 2], v = (i: number, j: number, k: number): V3 => [m[0] + i * a, m[1] + j * b, m[2] + k * c], f = (p: V3, q: V3, r: V3, t: V3, n: V3) => o.quad(p, q, r, t, n[0] * face[0] + n[2] * face[2] < -0.5 ? inn : out, n);
    f(v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1), [0, 0, 1]); f(v(1, -1, -1), v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1), [0, 0, -1]); f(v(1, -1, 1), v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), [1, 0, 0]); f(v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1), [-1, 0, 0]); f(v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1), [0, 1, 0]); };
  side([0, y / 2, -w / 2], [2 * x, y, w], [0, 0, 1]); side([0, y / 2, -z + w / 2], [2 * x, y, w], [0, 0, -1]); side([-x + w / 2, y / 2, -z / 2], [w, y, z - 2 * w], [-1, 0, 0]); side([x - w / 2, y / 2, -z / 2], [w, y, z - 2 * w], [1, 0, 0]);
  const X = x - w, n = 92, m = 66; o.skin(n, m, (i, j) => { const px = mix(-X, X, i / n), pz = mix(-w, -z + w, j / m), e = Math.min(X - Math.abs(px), -w - pz, pz + z - w); return [px, paper(px, pz) + 0.34 * smooth(0.7, 0, e) + 0.045 * (rnd() - 0.5), pz + 0.03 * (rnd() - 0.5)]; }, [0.74, 0.71, 0.65, 3]);
  // two sheets of the paper hang out over the edge
  for (const [cx, wide, long, back] of [[-2.35, 1.25, 1.15, 0], [1.95, 1.0, 0.75, 0], [-2.75, 0.75, 0.9, 1]] as const) o.skin(40, 26, (i, j) => { const u = (i / 40) * 2 - 1, t = j / 26, hem = 1 + 0.16 * Math.sin(u * 5 + cx) - 0.55 * Math.abs(u - 0.25 * Math.sin(cx * 3)), d = t * (1.1 + long * hem) - 1.1, tip = 1 - 0.30 * Math.max(0, d / long), crease = 0.07 * Math.sin(u * 7 + cx) + 0.05 * Math.sin(u * 13 + t * 9) + 0.035 * Math.abs(Math.sin(u * 19 - t * 7)) + 0.02 * (rnd() - 0.5), sx = cx + u * wide * (d > 0 ? tip : 1) + 0.05 * Math.sin(t * 11); const zz = d < 0 ? d - 0.2 : 0.05 + 0.05 * Math.sin(d * 3), yy = d < 0 ? BOX.y + 0.06 + crease * 0.6 - 0.5 * Math.max(0, -d - 0.35) : BOX.y + 0.05 - d; return back ? [sx, yy + 0.03, -z - zz + 0.02] : [sx, yy, zz + Math.abs(crease) * (d < 0 ? 0 : 1)]; }, [0.76, 0.73, 0.67, 3], back ? 1 : -1);
  return o;
}
/** Its lid, the middle of its under side at nought. */
export function lid(): Solid { const o = new Solid(), x = BOX.x + 0.14, z = BOX.z / 2 + 0.14, out: Paint = [0.032, 0.076, 0.050, 1], inn: Paint = [0.20, 0.15, 0.09, 2]; o.quad([-x, 0.2, z], [x, 0.2, z], [x, 0.2, -z], [-x, 0.2, -z], out, [0, 1, 0]); o.quad([-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], inn, [0, -1, 0]); for (const [m, s] of [[[0, -0.2, z], [2 * x, 0.8, 0.12]], [[0, -0.2, -z], [2 * x, 0.8, 0.12]], [[x, -0.2, 0], [0.12, 0.8, 2 * z]], [[-x, -0.2, 0], [0.12, 0.8, 2 * z]]] as [V3, V3][]) o.box(m, s, out); return o; }

/** Glass balls: where, how big, which colour; the first lie in the box, the last on the table. */
export const RED: V3 = [0.42, 0.018, 0.016], SILVER: V3 = [0.62, 0.64, 0.66], GREEN: V3 = [0.028, 0.15, 0.085], MILK: V3 = [0.72, 0.68, 0.62];
type Ball = [at: V3, r: number, colour: V3, cap: V3];
const INSIDE: Ball[] = [[[-2.42, 1.74, -1.55], 0.98, RED, [-0.3, 0.7, 0.5]], [[2.55, 1.68, -1.45], 0.92, SILVER, [0.5, 0.75, 0.2]], [[-1.95, 1.50, -3.42], 0.86, SILVER, [0.2, 0.8, 0.5]], [[1.98, 1.56, -3.36], 0.92, RED, [-0.6, 0.6, 0.4]], [[-3.0, 1.45, -4.6], 0.52, MILK, [0.4, 0.8, 0.3]], [[-0.80, 1.22, -0.98], 0.60, GREEN, [0.5, 0.5, 0.7]]];
const LOOSE: Ball[] = [[[2.42, 0.86, 1.70], 0.86, RED, [-0.62, 0.55, 0.42]], [[-1.72, 0.47, 1.62], 0.47, SILVER, [0.55, 0.62, 0.5]]];
function ball(o: Solid, [m, r, c, up]: Ball, sides = 40) {
  const y = norm(up), x = norm(cross(y, [0.3, 0.1, 1])), z = cross(x, y), P = (q: number, h: number, a: number): V3 => add(m, add(mul(y, h), add(mul(x, q * Math.cos(a)), mul(z, q * Math.sin(a)))));
  const rings = Math.round(sides * 0.6); o.skin(sides, rings, (i, j) => { const t = (j / rings) * PI; return P(r * Math.sin(t), r * Math.cos(t), (i / sides) * 2 * PI); }, [...c, 4]);
  const k = Math.min(r, 0.9); o.skin(14, 3, (i, j) => { const [q, h] = [[0.16, 0.97], [0.17, 1.12], [0.15, 1.16], [0, 1.16]][j]; return P(k * q, r + k * (h - 1), (i / 14) * 2 * PI); }, [0.55, 0.55, 0.54, 5]);
  rod(o, Array.from({ length: 11 }, (_, i): [V3, number] => { const a = (i / 10) * PI * 2 - PI / 2; return [P(k * 0.09 * Math.cos(a), r + k * (0.25 + 0.09 * Math.sin(a)), 0), k * 0.014]; }), [0.55, 0.55, 0.54, 5], 5);
}
export function balls(): Solid {
  const o = new Solid(); [...INSIDE, ...LOOSE].forEach((b) => ball(o, b));   return o;
}

// ---------------------------------------------------------------- the tree

export const TREE: V3 = [0.55, 0, -10], FOOT = 1.9, TOP = 9.35;
/** How far the tree reaches at a height. */
const reach = (y: number) => 4.05 * clamp((TOP - y) / (TOP - FOOT)) ** 0.92 + 0.10;
/** One twig, one long, along x: a stalk and its needles. */
function twig(): { p: number[]; n: number[]; k: number[]; ix: number[] } {
  const p: number[] = [], n: number[] = [], k: number[] = [], ix: number[] = [], N = 46, r = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(97);
  const put = (a: V3, b: V3, c: V3, u: V3, hue: number) => { const at = p.length / 3; for (const [v, tip] of [[a, 0], [b, 0], [c, 1]] as [V3, number][]) { p.push(...v); n.push(...u); k.push(tip, hue); } ix.push(at, at + 1, at + 2); };
  put([0, -0.018, 0], [0, 0.018, 0], [1, 0, 0], [0, 0, 1], -1); put([0, 0, -0.018], [0, 0, 0.018], [1, 0, 0], [0, 0, 1], -1);
  for (let i = 0; i < N; i++) { const t = (i + 0.5) / N, x = 0.04 + 0.94 * t, a = [0.15, PI - 0.15, 0.85, PI - 0.85, PI / 2][i % 5] + (r() - 0.5) * 0.5, open = mix(1.05, 0.50, t ** 2) + (r() - 0.5) * 0.2, l = 0.30 * (1 - 0.45 * t ** 3) * (0.82 + 0.36 * r()), way: V3 = [Math.cos(open), Math.cos(a) * Math.sin(open), Math.sin(a) * Math.sin(open)], s = norm(cross(way, norm([0.2, r() - 0.5, 1]))), w = 0.017, u = norm(add([0, 0, 1], mul([0, way[1], way[2]], 0.9))), f: V3 = [x, 0, 0]; put(sub(f, mul(s, w)), add(f, mul(s, w)), add(f, mul(way, l)), u, r()); }
  return { p, n, k, ix };
}
export type Bulb = { at: V3; order: number };
/** The lights go round it from the foot to the top; their order is the one they come on in. */
export const BULBS: Bulb[] = Array.from({ length: 58 }, (_, i) => { const t = (i + 0.5) / 58, y = mix(FOOT + 0.55, TOP - 0.55, t ** 0.80), a = -0.9 + 7.0 * 2 * PI * (t ** 0.72) + 0.25 * Math.sin(i * 2.7), r = reach(y) * (0.90 + 0.07 * Math.sin(i * 5.1)) + 0.04; return { at: add(TREE, [r * Math.sin(a), y + 0.10 * Math.sin(i * 3.3), r * Math.cos(a)]), order: t }; });
/** The glass on the tree. */
const HUNG: [y: number, a: number, r: number, c: V3][] = [[2.7, 0.35, 0.46, RED], [2.6, -0.75, 0.44, SILVER], [3.5, -0.18, 0.40, MILK], [3.9, 0.95, 0.42, RED], [4.4, -0.95, 0.40, RED], [4.75, 0.28, 0.38, SILVER], [5.6, -0.42, 0.34, RED], [5.8, 0.80, 0.33, MILK], [6.6, 0.12, 0.30, SILVER], [7.0, -0.85, 0.27, MILK], [7.5, 0.50, 0.25, RED], [3.1, 1.55, 0.42, SILVER], [3.0, -1.6, 0.42, RED], [5.0, 1.75, 0.36, RED], [6.2, -1.7, 0.30, SILVER], [4.0, 2.6, 0.40, MILK], [5.5, 3.3, 0.34, RED], [2.8, 3.6, 0.44, SILVER]];
export function tree(gl: WebGL2RenderingContext): { twigs: Mesh; rest: Mesh; bulbs: Mesh } {
  const o = new Solid(), at: number[] = [], turn: number[] = [], look: number[] = [], bark: Paint = [0.10, 0.062, 0.036, 7]; rod(o, [[add(TREE, [0, 0.9, 0]), 0.24], [add(TREE, [0.04, 4, 0]), 0.17], [add(TREE, [0, TOP - 0.15, 0]), 0.035]], bark, 8);
  turned(o, TREE, [[0, 0.02], [1.25, 0.02], [1.34, 0.10], [1.50, 1.1], [1.62, 1.62], [1.66, 1.72], [1.58, 1.74], [1.48, 1.5], [0, 1.46]], [0.60, 0.56, 0.50, 6], 40, 3);
  const sprig = (p: V3, way: V3, long: number, deep: number) => { let g0 = 0, t0 = 1, rest = 0, t1 = 0, all = 0; const m = add(p, mul(way, long * 0.6)); for (const b of BULBS) { const d = sub(b.at, m), r2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, g = 1 / (0.16 + r2 * 2.2); if (g > g0) { rest += g0; t1 += g0 * t0; all += g0; g0 = g; t0 = b.order; } else { rest += g; t1 += g * b.order; all += g; } } at.push(...p, long); turn.push(...facing(way, [0, 1, 0.02])); look.push(rnd(), deep, g0, t0, Math.min(2, rest * 0.22), t1 / all); };
  const rows = 13; for (let k = 0; k < rows; k++) { const t = k / (rows - 1), y0 = mix(FOOT + 0.35, TOP - 0.42, t ** 0.93), R = reach(y0 - 0.25), n = Math.round(mix(12, 4, t ** 0.8)), turnBy = k * 2.4;
    for (let i = 0; i < n; i++) { const a = turnBy + ((i + 0.35 * (rnd() - 0.5)) / n) * 2 * PI, r = R * (0.90 + 0.18 * rnd()), out: V3 = [Math.sin(a), 0, Math.cos(a)], side: V3 = [Math.cos(a), 0, -Math.sin(a)], drop = mix(-0.10, 0.45, t), curve = (u: number): V3 => add(add(TREE, [0, y0 + r * (drop * u - 0.30 * u * (1 - u) + 0.10 * u * u), 0]), add(mul(out, r * u), mul(side, 0.10 * r * Math.sin(i * 2.1 + k) * u * u)));
      rod(o, [0.02, 0.4, 0.75, 0.98].map((u): [V3, number] => [curve(u), mix(0.06, 0.018, u) * mix(1, 0.7, t)]), bark, 5); const m = Math.max(2, Math.round(r / 0.36)); for (let j = 0; j < m; j++) { const u = mix(0.30, 0.97, m < 2 ? 1 : j / (m - 1)), p = curve(u), along = norm(sub(curve(Math.min(1, u + 0.05)), curve(u - 0.05))), l = mix(0.95, 0.62, t) * (0.85 + 0.3 * rnd()) * mix(1.1, 0.95, u); if (j === m - 1) { sprig(p, norm(add(along, [0, 0.12, 0])), l, 1); continue; } for (const s of [-1, 1]) sprig(p, norm(add(add(mul(along, 0.75), mul(side, s * (0.85 + 0.25 * rnd()))), [0, 0.10 + 0.16 * (rnd() - 0.5), 0])), l * mix(1, 0.72, u), u * 0.95); } } }
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; sprig(add(TREE, [0, TOP - 0.72 + 0.02 * i, 0]), norm([Math.sin(a) * 0.55, 0.85, Math.cos(a) * 0.55]), 0.55, 0.9); } sprig(add(TREE, [0, TOP - 0.62, 0]), [0, 1, 0.001], 0.55, 1);
  for (const [y, a, r, c] of HUNG) { const R = reach(y + r) * 0.97, p = add(TREE, [R * Math.sin(a), y, R * Math.cos(a)]); ball(o, [p, r, c, [0, 1, 0]], 22); }
  const line = BULBS.flatMap((b, i) => { const n = BULBS[i + 1]; if (!n) return [b.at]; const m = mul(add(b.at, n.at), 0.5), d = sub(m, TREE), q = Math.hypot(d[0], d[2]) || 1, k = (reach(m[1]) * 0.90) / q; return [b.at, add(TREE, [d[0] * k, d[1] - 0.12, d[2] * k])]; }), wire = flow(line.map((p) => [...p]), 3) as unknown as V3[]; rod(o, wire.map((p): [V3, number] => [p, 0.012]), [0.02, 0.045, 0.025, 7], 4);
  const t = twig(), twigs = mesh(gl, [[0, 3, new Float32Array(t.p)], [1, 3, new Float32Array(t.n)], [2, 2, new Float32Array(t.k)], [3, 4, new Float32Array(at), 1], [4, 4, new Float32Array(turn), 1], [5, 4, new Float32Array(look.filter((_, i) => i % 6 < 4)), 1], [6, 2, new Float32Array(look.filter((_, i) => i % 6 > 3)), 1]], new Uint16Array(t.ix), at.length / 4);
  const b = new Solid(); b.lathe([0, -0.02, 0], [[0, -0.075], [0.048, -0.05], [0.062, 0.0], [0.048, 0.055], [0, 0.10]], [1, 0.72, 0.36, 12], 8); return { twigs, rest: o.mesh(gl), bulbs: b.mesh(gl, BULBS.flatMap((v) => [...v.at, v.order])) };
}
/** The star of the coin, one from its middle to a tip, with a ridge along each ray. */
export function star(): Solid { const o = new Solid(), P = (i: number): V3 => { const a = (i / 16) * 2 * PI, r = i % 2 ? 0.30 : 1; return [r * Math.sin(a), r * Math.cos(a), 0]; }, c: Paint = [1, 0.80, 0.50, 13]; for (const z of [0.17, -0.17]) for (let i = 0; i < 16; i++) { const a = P(i), b = P(i + 1); if (z > 0) o.tri([0, 0, z], b, a, c); else o.tri([0, 0, z], a, b, c); } return o; }

/** What stands for the tree where only its shadow is asked for. */
export const cone = (): Solid => new Solid().lathe(TREE, [[0.2, FOOT - 0.4], [reach(FOOT) * 0.92, FOOT + 0.2], [reach(5) * 0.92, 5], [0.05, TOP]], [0, 0, 0, 0], 20);
/** The way of the star, from nought to one: over to the tree, round it and up. */
export function rise(from: V3, t: number): V3 {
  const y = mix(FOOT + 0.5, TOP + 0.80, clamp((t - 0.20) / 0.80) ** 0.9), a = -0.75 + 4.0 * PI * clamp((t - 0.20) / 0.80) ** 1.15, r = (reach(Math.min(TOP, y)) + 1.15) * smooth(1, 0.86, t), on = add(TREE, [r * Math.sin(a), y, r * Math.cos(a)]), k = smooth(0, 0.30, t); return add(add(mul(from, 1 - k), mul(on, k)), [0, 0.9 * Math.sin(PI * k), 0.6 * Math.sin(PI * k)]);
}
/** How many of the lights are on when the star is so high. */
export const litAt = (y: number) => clamp((y - FOOT - 0.55) / (TOP - 0.55 - FOOT - 0.55)) ** 1.25;

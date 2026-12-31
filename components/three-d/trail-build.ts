// What stands in the page of the slate winter sky coasters: stone steps, in inches, with what stands on them in the evening and in
// the morning, a bare tree, and the stars round the pole, each as far from it and as bright as it is.

import { mesh, type Mesh } from './gl';
import { add, cross, mix, mul, norm, type V3 } from './math';
import { Solid, type Paint } from './solid';
import { bow, rod, turned } from './turned';

const PI = Math.PI, deg = PI / 180;
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Kinds: 0 stone, 1 the ground, 2 wax, 3 wick, 4 stoneware (4.4 inside), 5 coffee, 6 leaves, 7 bark, 8 orange, 9 a slate's side, 10 its face, 11 wine. */
const STONE: Paint = [0.50, 0.455, 0.385, 0];
/** How high a step is, and how deep. The lowest is at nought, and its riser at z = 0. */
export const RISE = 4.3, TREAD = 11;
export function steps(): Solid {
  const o = new Solid(), joints = [[-81, -33, -8.6, 12.6, 41, 80], [-80, -22, -11.2, 8.6, 30, 82], [-82, -41, -17, 9.2, 25, 52, 80]];
  joints.forEach((x, k) => { for (let n = 0; n + 1 < x.length; n++) {
    const a = x[n] + 0.05, b = x[n + 1] - 0.05, y = k * RISE, z = -k * TREAD + (n % 2 ? 0.10 : -0.08), back = k === 2 ? 26 : TREAD + 1.2, tilt = (rnd() - 0.5) * 0.10, drop = (rnd() - 0.5) * 0.12, r = 0.55, w = (u: number, j: number) => 0.09 * Math.sin(u * 0.9 + k * 3 + n) + 0.06 * Math.sin(u * 2.3 + j) + 0.03 * Math.sin(u * 5.7 + j * 2);
    const side: [number, number][] = [[y - RISE, 0], [y - RISE * 0.55, 0.05], [y - r * 1.5, 0.02], [y - r * 0.75, -0.09], [y - r * 0.28, -0.30], [y - 0.03, -r * 1.05], [y, -r * 1.7], [y + 0.03, -back * 0.4], [y, -back]], M = Math.max(4, Math.round((b - a) / 1.1));
    o.skin(M, side.length - 1, (i, j) => { const u = mix(a, b, i / M), e = Math.min(u - a, b - u), [h, d] = side[j], round = 0.13 * Math.exp(-e / 0.22); return [u, h + (j > 3 ? drop + tilt * ((u - a) / (b - a) - 0.5) - round * 0.8 : 0) + (j > 5 ? w(u, j) * 0.35 : 0), z + d + (j < 8 ? w(u, j) - round : 0)]; }, STONE);
  } });
  for (let k = 0; k < 3; k++) { const y = k * RISE - 0.30, z = -k * TREAD - 0.40, m: Paint = [0.27, 0.24, 0.20, 0]; o.quad([-82, y - RISE, z], [82, y - RISE, z], [82, y - 0.4, z], [-82, y - 0.4, z], m, [0, 0, 1]); o.quad([-82, y - 0.4, z], [82, y - 0.4, z], [82, y, z - 0.5], [-82, y, z - 0.5], m, [0, 0.7, 0.7]); o.quad([-82, y, z - 0.5], [82, y, z - 0.5], [82, y, z - 13], [-82, y, z - 13], m, [0, 1, 0]); } // the mortar in the joints
  o.quad([-90, -0.05 - RISE, 40], [90, -0.05 - RISE, 40], [90, -0.05 - RISE, -1], [-90, -0.05 - RISE, -1], STONE, [0, 1, 0]);
  return o;
}
/** Behind the top step the garden goes down to the valley. */
export const garden = () => new Solid().land(-1700, 1700, 50, -2300, -2 * TREAD - 25, 46, (x, z) => 2 * RISE - 0.3 - Math.max(0, -z - 160) * 0.055 + 2.2 * Math.sin(x * 0.021 + z * 0.013) + 1.2 * Math.sin(x * 0.053 - z * 0.031), [0.060, 0.075, 0.040, 1]);

// ---------------------------------------------------------------- what stands on them

/** A candle in a glass: the wax, at its height of the evening or of the morning. */
export const wax = (high: number): Solid => { const o = new Solid(); turned(o, [0, 0, 0], [[1.16, 0.12], [1.18, 0.4], [1.18, high - 0.12], [1.12, high], [0.75, high - 0.07], [0, high - 0.10]], [0.80, 0.70, 0.54, 2], 30, 4); rod(o, [[[0, high - 0.12, 0], 0.035], [[0.02, high + 0.12, 0], 0.030], [[0.06, high + 0.26, 0.01], 0.022]], [0.02, 0.018, 0.016, 3], 6); return o; };
export const jar = (): Solid => { const o = new Solid(); turned(o, [0, 0, 0], [[0, 0.02], [1.30, 0.02], [1.40, 0.14], [1.42, 0.6], [1.42, 3.3], [1.45, 3.62], [1.43, 3.70], [1.36, 3.62]], [1, 1, 1, 0], 44, 4); return o; };
/** A glass of mulled wine, with its handle; the wine in it; a slice of orange on its rim. */
export const glass = (): Solid => { const o = new Solid(); turned(o, [0, 0, 0], [[0, 0.02], [1.12, 0.02], [1.24, 0.12], [1.28, 0.5], [1.36, 2.4], [1.45, 4.3], [1.47, 4.42], [1.40, 4.36]], [1, 1, 1, 0], 44, 4); bow(o, [0, 0, 0], [[1.36, 3.5, 0, 0.15], [1.95, 3.65, 0, 0.16], [2.35, 3.1, 0, 0.16], [2.25, 2.1, 0, 0.16], [1.75, 1.35, 0, 0.16], [1.25, 1.25, 0, 0.17]], [1, 1, 1, 0], 10); return o; };
export const wine = (): Solid => { const o = new Solid(); turned(o, [0, 0, 0], [[0, 0.30], [1.05, 0.30], [1.17, 0.42], [1.27, 2.4], [1.33, 3.52]], [0.42, 0.030, 0.022, 11], 40, 3); o.lathe([0, 3.52, 0], [[1.33, 0], [0, 0.001]], [0.30, 0.025, 0.020, 11.5], 40);
  const m: V3 = [-0.72, 4.05, 0.95], n = norm([-0.35, 0.18, 0.9]), a = norm(cross([0, 1, 0], n)), b = cross(n, a), at = (r: number, t: number, z: number): V3 => add(m, add(add(mul(a, r * Math.cos(t)), mul(b, r * Math.sin(t))), mul(n, z))); for (const z of [0.09, -0.09]) for (let i = 0; i < 40; i++) { const t0 = (i / 40) * 2 * PI, t1 = ((i + 1) / 40) * 2 * PI; for (let k = 0; k < 6; k++) o.quad(at(0.95 * (k / 6), t0, z), at(0.95 * (k / 6), t1, z), at(0.95 * ((k + 1) / 6), t1, z), at(0.95 * ((k + 1) / 6), t0, z), k > 4 ? [0.72, 0.22, 0.02, 8] : i % 5 === 0 ? [0.86, 0.62, 0.30, 8] : [0.80, 0.34, 0.045, 8], mul(n, Math.sign(z))); }
  for (let i = 0; i < 40; i++) o.quad(at(0.95, (i / 40) * 2 * PI, -0.09), at(0.95, ((i + 1) / 40) * 2 * PI, -0.09), at(0.95, ((i + 1) / 40) * 2 * PI, 0.09), at(0.95, (i / 40) * 2 * PI, 0.09), [0.70, 0.20, 0.02, 8]);
  return o; };
/** A thrown cup of coffee. */
export function cup(): Solid {
  const o = new Solid(), clay: Paint = [0.62, 0.55, 0.45, 4]; turned(o, [0, 0, 0], [[1.02, 0], [1.12, 0.05], [1.30, 0.32], [1.42, 1.0], [1.44, 2.0], [1.42, 2.9], [1.44, 3.05], [1.38, 3.12], [1.31, 3.03]], clay, 44, 5); o.skin(44, 2, (i, j) => { const a = (i / 44) * 2 * PI, q = [1.32, 1.30, 1.28][j]; return [q * Math.cos(a), [3.05, 2.8, 2.45][j], q * Math.sin(a)]; }, [0.60, 0.54, 0.45, 4.4]);
  o.lathe([0, 2.58, 0], [[1.30, 0], [0, 0.002]], [0.050, 0.022, 0.011, 5], 40); bow(o, [0, 0, 0], [[1.36, 2.45, 0, 0.20], [1.95, 2.62, 0, 0.19], [2.34, 2.15, 0, 0.19], [2.22, 1.40, 0, 0.19], [1.72, 0.92, 0, 0.20], [1.30, 0.85, 0, 0.22]], clay, 12); return o;
}
/** Leaves that have blown on to the steps. */
export function leaves(): Solid {
  const o = new Solid(), leaf = (at: V3, turn: number, tip: number, size: number, col: V3) => {
    const c = Math.cos(turn), s = Math.sin(turn), ct = Math.cos(tip), st = Math.sin(tip), P = (u: number, v: number): V3 => { const w = 0.40 * Math.sin(PI * Math.min(1, u * 0.96 + 0.02)) ** 0.8 * (1 + 0.16 * Math.sin(u * 26)), x = (u - 0.5) * size, z = v * w * size, y = size * (0.10 * v * v + 0.13 * (u - 0.5) ** 2 + 0.03 * Math.sin(u * 7 + v * 3)); return [at[0] + x * c * ct + z * s - y * st * c, at[1] + y * ct + x * st + 0.06, at[2] - x * s * ct + z * c + y * st * s]; };
    o.skin(4, 14, (i, j) => P(j / 14, i / 2 - 1), [...col, 6], -1); rod(o, [[P(0.02, 0), 0.02], [add(P(0.02, 0), [-0.32 * size * c, 0.02, 0.32 * size * s]), 0.014]], [...mul(col, 0.6), 6], 4);
  };
  const T: V3[] = [[0.34, 0.13, 0.040], [0.42, 0.20, 0.050], [0.26, 0.10, 0.045], [0.46, 0.27, 0.075], [0.20, 0.085, 0.045]];
  ([[6.9, 0, 6.3, 0.4, 0, 1.5], [-4.7, 0, 5.9, 2.2, 0.05, 1.35], [1.1, 0, 1.2, 1.1, 0.5, 1.3], [-9.3, 0, 1.6, 0.2, 0.3, 1.6], [9.4, 0, 1.5, 2.9, 0.2, 1.4], [0.1, 0, 7.6, 3.6, 0, 1.2], [-0.9, RISE, -9.6, 0.8, 0.45, 1.4], [5.6, RISE, -2.6, 2.4, 0, 1.3], [-7.6, RISE, -5.4, 0.3, 0.1, 1.5], [-1.6, RISE, -2.2, 4.0, 0, 1.2], [11.2, RISE, -9.4, 1.4, 0.4, 1.5], [-11.8, RISE, -9.2, 2.6, 0.5, 1.4], [8.7, 2 * RISE, -14.6, 0.7, 0, 1.4], [-6.5, 2 * RISE, -13.2, 2.0, 0.1, 1.3], [-14, 0, 5, 1.0, 0, 1.5], [15, 0, 4, 2.0, 0, 1.4], [18, RISE, -4, 0.6, 0, 1.5], [-19, RISE, -3, 1.6, 0, 1.5]] as number[][]).forEach(([x, y, z, t, tip, size], i) => leaf([x, y, z], t, tip, size, T[i % 5]));
  return o;
}
/** A tree with nothing on it, a little way into the garden. */
export function tree(): Solid {
  const o = new Solid(), BARK: Paint = [0.095, 0.075, 0.060, 7]; let left = 900;
  const grow = (at: V3, way: V3, r: number, len: number, depth: number) => {
    if (left-- < 0) return; const pts: [V3, number][] = [[at, r]]; let p = at, d = way; const n = depth > 3 ? 4 : 3; for (let i = 1; i <= n; i++) { d = norm(add(d, [(rnd() - 0.5) * 0.55, 0.10 + (rnd() - 0.5) * 0.35, (rnd() - 0.5) * 0.55])); p = add(p, mul(d, len / n)); pts.push([p, r * mix(1, 0.62, i / n)]); } rod(o, pts, BARK, depth > 4 ? 10 : depth > 2 ? 6 : 3); if (!depth) return;
    const kids = depth > 4 ? 4 : 2 + (rnd() > 0.45 ? 1 : 0), side = norm(cross(d, [0.3, 0.2, 1])), up = cross(side, d), spin = rnd() * 6.28; for (let k = 0; k < kids; k++) { const a = spin + (k / kids) * 2 * PI + (rnd() - 0.5) * 0.8, open = (k ? 0.75 : 0.35) + 0.25 * rnd(), w = norm(add(mul(d, Math.cos(open)), mul(add(mul(side, Math.cos(a)), mul(up, Math.sin(a))), Math.sin(open)))); grow(p, norm(add(w, [0, 0.12, 0])), r * (k ? 0.52 : 0.62), len * (0.66 + 0.22 * rnd()), depth - 1); }
  };
  grow([0, -8, 0], norm([0.10, 1, 0]), 12, 105, 6); return o;
}

// ---------------------------------------------------------------- the stars

/** How high the pole stands: about as high as it does over most of the country. */
export const POLE = 42.5 * deg;
type Star = [hours: number, degrees: number, magnitude: number, tint: 0 | 1 | 2 | 3];
const DIPPER: Star[] = [[11.062, 61.75, 1.8, 2], [11.030, 56.38, 2.4, 1], [11.897, 53.69, 2.4, 1], [12.257, 57.03, 3.3, 1], [12.900, 55.96, 1.8, 1], [13.398, 54.93, 2.2, 1], [13.792, 49.31, 1.9, 0]], QUEEN: Star[] = [[1.907, 63.67, 3.4, 0], [1.430, 60.24, 2.7, 1], [0.945, 60.72, 2.5, 0], [0.675, 56.54, 2.2, 2], [0.153, 59.15, 2.3, 1]];
/** A few of the others one knows: the pole star itself, the two guards of the little bear, Capella, Vega, Deneb, Alderamin, Eltanin, Algol, Mirfak. */
const KNOWN: Star[] = [[2.530, 89.26, 1.7, 1], [14.845, 74.16, 2.1, 2], [15.345, 71.83, 3.0, 1], [16.766, 82.04, 4.2, 1], [17.537, 86.59, 4.3, 1], [15.734, 77.79, 4.3, 1], [16.292, 75.76, 4.9, 1], [5.278, 46.00, 0.4, 2], [18.616, 38.78, 0.3, 0], [20.690, 45.28, 1.3, 0], [21.310, 62.59, 2.5, 1], [17.943, 51.49, 2.2, 2], [3.136, 40.96, 2.1, 0], [3.405, 49.86, 1.8, 1], [10.139, 11.97, 1.4, 0], [7.577, 31.89, 1.6, 1], [7.755, 28.03, 1.2, 2]];
const TINT: V3[] = [[0.66, 0.79, 1], [1, 0.96, 0.90], [1, 0.76, 0.48], [1, 0.58, 0.36]];
/** Hours by the stars when the evening begins: early on a night in December. */
const EVENING = 0.6;
const at = (hours: number, degrees: number): [number, number] => [(90 + (EVENING - hours) * 15) * deg, (90 - degrees) * deg];
/** Every star: where it stands round the pole when the evening begins, how far from it, how bright; its colour, and whether it is one of the two figures. */
export function stars(gl: WebGL2RenderingContext): { trails: Mesh; dots: Mesh; links: Mesh } {
  const a: number[] = [], b: number[] = [], put = (s: Star, named: number) => { const [t, r] = at(s[0], s[1]); a.push(t, r, 10 ** (-0.4 * (s[2] - 2)), rnd()); b.push(...TINT[s[3]], named); };
  for (const s of DIPPER) put(s, 1); for (const s of QUEEN) put(s, 2); for (const s of KNOWN) put(s, 0); a[4 * 12 + 3] = 0;
  for (let i = 0; i < 620; i++) { const r = Math.acos(1 - rnd() * 1.20) / deg, t = rnd(); put([rnd() * 24, 90 - Math.max(1.6, r), 5.6 - 3.5 * rnd() ** 2.6, t < 0.42 ? 0 : t < 0.76 ? 1 : t < 0.94 ? 2 : 3], 0); }
  const n = a.length / 4, SEG = 40, strip = new Float32Array((SEG + 1) * 4), ix: number[] = []; for (let i = 0; i <= SEG; i++) { strip.set([i / SEG, -1, i / SEG, 1], i * 4); if (i < SEG) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const each = (): [number, number, Float32Array, number][] => [[1, 4, new Float32Array(a), 1], [2, 4, new Float32Array(b), 1]];
  const pairs: [Star, Star][] = [[DIPPER[0], DIPPER[1]], [DIPPER[1], DIPPER[2]], [DIPPER[2], DIPPER[3]], [DIPPER[3], DIPPER[0]], [DIPPER[3], DIPPER[4]], [DIPPER[4], DIPPER[5]], [DIPPER[5], DIPPER[6]], [QUEEN[0], QUEEN[1]], [QUEEN[1], QUEEN[2]], [QUEEN[2], QUEEN[3]], [QUEEN[3], QUEEN[4]]];
  return { trails: mesh(gl, [[0, 2, strip], ...each()], new Uint16Array(ix), n), dots: mesh(gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])], ...each()], new Uint16Array([0, 1, 2, 1, 3, 2]), n), links: mesh(gl, [[0, 2, new Float32Array([0, -1, 0, 1, 1, -1, 1, 1])], [1, 4, new Float32Array(pairs.flatMap(([p, q]) => [...at(p[0], p[1]), ...at(q[0], q[1])])), 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), pairs.length) };
}

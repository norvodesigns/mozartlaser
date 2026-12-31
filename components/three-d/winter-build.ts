// What stands in the page of the winter sky coasters: the stars themselves, each where it is and as far off as it is, in light-years;
// and a table on a porch in the snow, in inches with the table's top at nought.

import { mesh, type Mesh } from './gl';
import { add, cross, dot, mix, mul, norm, smooth, sub, type V3 } from './math';
import { Solid, wires, type Paint } from './solid';
import { rod, turned, bow } from './turned';

const PI = Math.PI;
type Star = [hours: number, degrees: number, far: number, magnitude: number, tint: 0 | 1 | 2 | 3]; // where it stands (J2000), light-years, how bright; blue, white, amber, red
/** The same table, with names and where it is from, in web-3d/boards/stars.py. */
export const ORION: Star[] = [[5.920, 7.41, 548, 0.5, 3], [5.585, 9.93, 1100, 3.4, 0], [5.418, 6.35, 245, 1.6, 0], [5.533, -0.30, 900, 2.2, 0], [5.603, -1.20, 1340, 1.7, 0], [5.680, -1.94, 800, 1.8, 0], [5.797, -9.67, 650, 2.1, 0], [5.242, -8.20, 863, 0.1, 0]];
const QUEEN: Star[] = [[1.907, 63.67, 460, 3.4, 0], [1.430, 60.24, 99, 2.7, 1], [0.945, 60.72, 600, 2.5, 0], [0.675, 56.54, 228, 2.2, 2], [0.153, 59.15, 54, 2.3, 1]], DIPPER: Star[] = [[11.062, 61.75, 124, 1.8, 2], [11.030, 56.38, 80, 2.4, 1], [11.897, 53.69, 83, 2.4, 1], [12.257, 57.03, 81, 3.3, 1], [12.900, 55.96, 82, 1.8, 1], [13.398, 54.93, 80, 2.2, 1], [13.792, 49.31, 104, 1.9, 0]];
/** How far off each of the sisters is, one can't say so closely; they are in one place, so a few light-years before or behind its middle. */
const SISTERS: Star[] = [[3.7914, 24.105, 444, 2.9, 0], [3.8194, 24.053, 446, 3.6, 0], [3.8198, 24.137, 441, 5.1, 0], [3.7721, 23.948, 442, 4.2, 0], [3.7638, 24.368, 446, 3.9, 0], [3.7480, 24.113, 443, 3.7, 0], [3.7467, 24.290, 447, 5.4, 0], [3.7534, 24.467, 441, 4.3, 0]];
/** The lines as they are burnt. */
const LINES: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [5, 6], [3, 7]];
const way = (hours: number, degrees: number): V3 => { const a = (hours * PI) / 12, d = (degrees * PI) / 180; return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)]; };
// seen from here: the hunter's middle straight ahead, north up, east on the left
const MID = norm(ORION.reduce((s, o) => add(s, way(o[0], o[1])), [0, 0, 0] as V3)), EAST = norm(cross([0, 0, 1], MID)), NORTH = cross(MID, EAST);
export const place = (hours: number, degrees: number, far: number): V3 => { const v = way(hours, degrees); return [-dot(v, EAST) * far, dot(v, NORTH) * far, -dot(v, MID) * far]; };
export const HUNTER = ORION.map((o) => place(o[0], o[1], o[2])), CLUSTER = place(3.783, 24.2, 444), SWORD = place(5.59, -5.4, 1340), POLE = place(12.857, 27.13, 1);
const TINT: V3[] = [[0.70, 0.82, 1], [1, 0.97, 0.92], [1, 0.80, 0.55], [1, 0.60, 0.36]];

let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
/** Every star there is here: place and how much light it gives; its colour, and whether it has a name on a coaster. */
export function heavens(gl: WebGL2RenderingContext): { stars: Mesh; lines: Mesh } {
  const a: number[] = [], b: number[] = [];
  for (const o of [...ORION, ...QUEEN, ...DIPPER, ...SISTERS]) { a.push(...place(o[0], o[1], o[2]), 10 ** (-0.4 * o[3]) * o[2] * o[2]); b.push(...TINT[o[4]], 1); }
  for (let i = 0; i < 90; i++) { const d = norm([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]), p = add(CLUSTER, mul(d, 1.5 + 11 * rnd() ** 1.3)); a.push(...p, 10 ** (-0.4 * (6.2 + 2.6 * rnd())) * 444 * 444); b.push(0.80, 0.88, 1, 0); }
  for (let i = 0; i < 3400; i++) { const d = norm([rnd() + rnd() - 1, rnd() + rnd() - 1, rnd() + rnd() - 1]), band = Math.abs(d[0] * POLE[0] + d[1] * POLE[1] + d[2] * POLE[2]); if (rnd() > 0.45 + 0.55 * Math.exp(-band * band * 14)) continue; const far = 70 + 2100 * Math.cbrt(rnd()), m = 6.7 - 3.6 * rnd() ** 3.2, t = rnd(); a.push(...mul(d, far), 10 ** (-0.4 * m) * far * far); b.push(...TINT[t < 0.5 ? 0 : t < 0.8 ? 1 : t < 0.95 ? 2 : 3], 0); }
  return { stars: mesh(gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])], [1, 4, new Float32Array(a), 1], [2, 4, new Float32Array(b), 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), a.length / 4), lines: wires(gl, LINES.map(([i, j]) => [HUNTER[i], HUNTER[j], 0.55])) };
}

// ---------------------------------------------------------------- the table on the porch

/** 0 weathered boards, 1 bark, 2 split wood, 3 snow, 4 enamel, 5 cocoa, 6 fir green, 7 fir under snow, 8 cone, 9 the side of a coaster. */
const BOARD: Paint = [0.235, 0.205, 0.180, 0], BARK: Paint = [0.150, 0.105, 0.078, 1], SPLIT: Paint = [0.52, 0.365, 0.215, 2], SNOW: Paint = [0.80, 0.83, 0.88, 3];
export const R = 2, THICK = 0.42;
const wave = (x: number, k: number) => Math.sin(x * 1.3 + k) * 0.5 + Math.sin(x * 2.9 + k * 2.3) * 0.3 + Math.sin(x * 6.1 + k * 4.1) * 0.12;
/** Snow lying along x: so far, so deep and so high, soft at its edges. */
const drift = (o: Solid, x0: number, x1: number, y: number, z: number, half: number, high: number, k: number) => o.skin(70, 10, (i, j) => { const u = i / 70, x = mix(x0, x1, u), e = Math.sqrt(Math.max(0, 1 - Math.abs(2 * u - 1) ** 6)), a = (j / 10) * PI, w = half * (1 + 0.16 * wave(x, k)) * (0.25 + 0.75 * e), h = high * (1 + 0.22 * wave(x * 1.4, k + 2)) * e; return [x, y + h * Math.sin(a) ** 0.62 - 0.03, z + w * Math.cos(a) + 0.12 * wave(x, k + 5)]; }, SNOW, -1);
export function porch(): Solid {
  const o = new Solid();
  for (let k = 0; k < 4; k++) { const z = 6.6 - k * 3.05; o.box([0, -0.5, z - 1.45], [40, 1.0, 2.9], [0.235 + 0.03 * rnd(), 0.205, 0.178, 0]); }
  o.box([0, 4.1, -4.4], [60, 1.4, 3.2], BOARD); for (const x of [-15, 15]) o.box([x, -8, -4.4], [3.2, 24, 3.2], BOARD); drift(o, -30, 30, 4.8, -4.4, 1.62, 0.85, 1);
  // half a log, its flat side up, with snow on it
  const y = 2.05, z = -1.35, r = 2.15; o.skin(60, 14, (i, j) => { const x = mix(-6.9, 7.3, i / 60), a = -(j / 14) * PI, q = r * (1 + 0.045 * wave(x * 1.7 + a * 2.2, 3) + 0.03 * Math.sin(a * 9 + x)); return [x + 0.12 * Math.sin(a * 5) * (i === 0 || i === 60 ? 1 : 0), y + q * Math.sin(a) * 0.95, z + q * Math.cos(a)]; }, BARK); o.quad([-6.9, y, z + r], [7.3, y, z + r], [7.3, y, z - r], [-6.9, y, z - r], SPLIT, [0, 1, 0]);
  for (const [x, s] of [[-6.9, -1], [7.3, 1]]) for (let j = 0; j < 14; j++) { const p = (t: number): V3 => [x, y - r * 0.95 * Math.sin((t / 14) * PI), z + r * Math.cos((t / 14) * PI)]; o.quad([x, y, z], p(j), p(j + 1), [x, y, z], SPLIT, [s, 0, 0]); }
  drift(o, -6.7, 7.1, y - 0.02, z - 0.25, 1.75, 0.34, 4); drift(o, -19, 19, 0, -3.35, 0.9, 0.5, 7); drift(o, -9, -4.9, 0, 1.6, 1.5, 0.30, 3); drift(o, 7.2, 13, 0, 1.4, 1.6, 0.42, 6);
  // a twig of fir with a cone on it, on the left
  const stem: V3[] = [[-9.2, 0.55, 1.2], [-7.4, 0.62, 2.2], [-5.9, 0.50, 3.4], [-4.7, 0.36, 4.4]]; rod(o, stem.map((p, i): [V3, number] => [p, 0.15 - 0.03 * i]), [0.16, 0.10, 0.06, 1], 8);
  const side = (f: V3, d: V3, l: number) => { rod(o, [[f, 0.07], [add(f, mul(d, l)), 0.03]], [0.16, 0.10, 0.06, 1], 6); needles(f, d, l); }, needles = (f: V3, d: V3, l: number) => { const n = Math.round(l * 30); for (let i = 0; i < n; i++) { const t = i / n, p = add(f, mul(d, l * t)), a = rnd() * 6.28, q = norm(add(mul(d, 0.55), [Math.cos(a) * 0.8, Math.abs(Math.sin(a)) * 0.45 + 0.02, Math.sin(a) * 0.8])), g = 0.75 + 0.5 * rnd(); o.beam(p, add(p, mul(q, 0.62 + 0.25 * rnd())), 0.05, 0.03, [0.040 * g, 0.092 * g, 0.044 * g, 6]); } };
  for (let i = 0; i < 3; i++) needles(stem[i], norm(sub(stem[i + 1], stem[i])), Math.hypot(...sub(stem[i + 1], stem[i]))); side(stem[1], norm([0.95, -0.06, 0.1]), 2.0); side(stem[1], norm([0.1, -0.05, 1]), 2.1); side(stem[2], norm([0.98, -0.08, 0.05]), 1.5); side(stem[2], norm([-0.1, -0.08, 1]), 1.6); side(stem[0], norm([0.7, -0.02, 0.9]), 1.9);
  const cone: V3 = [-5.3, 0.62, 2.15]; for (let k = 0; k < 74; k++) { const t = k / 74, a = k * 2.39996, q = 0.60 * Math.sin(PI * (0.10 + 0.86 * t)) ** 0.75, x = -1.1 + 2.2 * t, m: V3 = [cone[0] + x * 0.86 + 0.2 * q * Math.cos(a), cone[1] + q * Math.cos(a) * 0.86, cone[2] + x * 0.5 + q * Math.sin(a)], d = norm([0.55, Math.cos(a) * 0.9, 0.3 + Math.sin(a) * 0.9]), s = cross(d, norm([0.86, 0, 0.5])), w = 0.17; o.skin(4, 2, (i, j) => { const u = i / 2 - 1; return add(m, add(mul(d, 0.10 * j + (j === 2 ? 0.05 * (1 - u * u) : 0)), mul(s, u * w * (j === 0 ? 0.5 : 1)))); }, [0.30, 0.185, 0.105, 8]); }
  return o;
}
/** A blue enamel mug with a white inside, full of cocoa. */
export function mug(): Solid {
  const o = new Solid(), blue: Paint = [0.030, 0.062, 0.120, 4], white: Paint = [0.78, 0.77, 0.73, 4.4];
  turned(o, [0, 0, 0], [[1.42, 0], [1.56, 0.06], [1.60, 0.3], [1.62, 1.6], [1.64, 3.0], [1.70, 3.25], [1.75, 3.31]], blue, 48, 4); turned(o, [0, 0, 0], [[1.75, 3.31], [1.74, 3.37], [1.66, 3.35], [1.58, 3.2], [1.56, 2.6]], [0.030, 0.034, 0.045, 4.2], 48, 4); o.skin(48, 1, (i, j) => { const a = (i / 48) * 2 * PI, q = j ? 1.55 : 1.585; return [q * Math.cos(a), j ? 2.5 : 3.22, q * Math.sin(a)]; }, white);
  o.lathe([0, 2.78, 0], [[1.57, 0], [0, 0.002]], [0.155, 0.068, 0.034, 5], 40); for (const [x, z, s] of [[-0.5, 0.35, 0.42], [0.35, -0.1, 0.46], [-0.15, -0.65, 0.38]]) o.skin(12, 6, (i, j) => { const a = (i / 12) * 2 * PI, b = (j / 6 - 0.5) * PI, q = s * Math.cos(b) ** 0.4; return [x + q * Math.cos(a), 2.86 + 0.24 * Math.sign(b) * Math.abs(Math.sin(b)) ** 0.6, z + q * Math.sin(a)]; }, [0.80, 0.76, 0.70, 4.6]);
  bow(o, [0, 0, 0], [[1.55, 2.75, 0, 0.17], [2.15, 2.95, 0, 0.19], [2.65, 2.55, 0, 0.18], [2.70, 1.85, 0, 0.17], [2.35, 1.15, 0, 0.17], [1.60, 0.85, 0, 0.18]], blue, 12);
  return o;
}
/** One coaster's side: bark, a little uneven. */
export function rim(): Solid { const o = new Solid(); o.skin(72, 3, (i, j) => { const a = (i / 72) * 2 * PI, q = R * (1 + (j === 1 || j === 2 ? 0.006 : -0.004) + 0.004 * Math.sin(a * 7) + 0.003 * Math.sin(a * 17)); return [q * Math.cos(a), q * Math.sin(a), -THICK * [0, 0.12, 0.88, 1][j]]; }, [0.125, 0.072, 0.040, 9]); for (const z of [-0.012, -THICK]) for (let i = 0; i < 36; i++) { const p = (k: number): V3 => [R * 0.994 * Math.cos((k / 36) * 2 * PI), R * 0.994 * Math.sin((k / 36) * 2 * PI), z]; o.quad([0, 0, z], p(i), p(i + 1), [0, 0, z], [0.30, 0.19, 0.11, 9], [0, 0, z < -0.1 ? -1 : 1]); } return o; }

/** A fir in the snow, one high; where they stand is the scene's. */
export function firs(gl: WebGL2RenderingContext): Mesh {
  const o = new Solid(), n = 26; o.lathe([0, 0, 0], [[0.022, 0], [0.018, 0.16]], [0.10, 0.07, 0.05, 1], 6);
  for (let k = 0; k < 9; k++) { const t = k / 9, y = 0.09 + 0.86 * t ** 0.92, q = 0.235 * (1 - t) ** 0.85 + 0.016, h = 0.17 * (1 - t * 0.45), tip = (i: number) => 1 + 0.16 * Math.cos((i % n) * PI) + 0.10 * Math.sin((i % n) * 1.7 + k * 2.1);
    o.skin(n, 3, (i, j) => { const a = ((i % n) / n) * 2 * PI + k, v = [0, 0.45, 0.85, 1][j], e = q * v * (j > 1 ? tip(i) : 1); return [e * Math.cos(a), y + h * (1 - v) ** 1.25 - 0.022 * (j === 3 ? 1 + 0.6 * Math.cos((i % n) * PI) : 0), -e * Math.sin(a)]; }, (_p, i, j) => [0.030, 0.056, 0.040, 7 + Math.min(0.9, (0.25 + 0.6 * smooth(0.0, 0.8, Math.sin(i * 0.9 + k * 1.7) * 0.5 + 0.5)) * [1, 0.95, 0.75, 0.1][j])], 1); }
  const at: number[] = [], put = (x: number, z: number, h: number) => at.push(x, z, h, rnd() * 6.28);
  for (let i = 0; i < 74; i++) { const z = -1750 - 1300 * rnd(), x = (rnd() - 0.5) * 3600; if (z > -2420 && Math.abs(x / -z - CABIN[0] / -CABIN[2]) < 0.095) continue; put(x, z, (130 + 110 * rnd()) * (-z / 2100)); }
  for (const [x, z, h] of [[-405, -960, 330], [-520, -1100, 400], [-300, -1250, 215], [455, -1010, 300], [590, -1150, 420], [345, -1420, 230], [-640, -900, 360], [760, -1000, 380]]) put(x, z, h);
  return o.mesh(gl, at);
}
/** Far off between the firs somebody is still up. */
export const CABIN: V3 = [662, 14, -2250];
export function yard(): Solid {
  const o = new Solid().land(-3400, 3400, 60, -3600, -8, 60, (x, z) => -34 + 9 * Math.sin(x * 0.004 + 1) * Math.sin(z * 0.003) + 5 * Math.sin(x * 0.011 + z * 0.006) + smooth(-1700, -3200, z) * 40, SNOW), c = Math.cos(-0.45), s = Math.sin(-0.45), at = (x: number, y: number, z: number): V3 => [CABIN[0] + x * c + z * s, CABIN[1] + y, CABIN[2] + z * c - x * s], n = (x: number, y: number, z: number): V3 => norm([x * c + z * s, y, z * c - x * s]), LOG: Paint = [0.085, 0.055, 0.040, 6], GLOW: Paint = [1.0, 0.56, 0.20, 10];
  const w = 135, d = 90, h = 98, top = 196, out = 22; o.quad(at(-w, -60, d), at(w, -60, d), at(w, h, d), at(-w, h, d), LOG, n(0, 0, 1)); for (const x of [-w, w]) { o.quad(at(x, -60, d), at(x, -60, -d), at(x, h, -d), at(x, h, d), LOG, n(Math.sign(x), 0, 0)); o.quad(at(x, h, d), at(x, top, 0), at(x, top, 0), at(x, h, -d), LOG, n(Math.sign(x), 0, 0)); }
  for (const z of [1, -1]) { o.quad(at(-w - out, h - 14, z * (d + out)), at(w + out, h - 14, z * (d + out)), at(w + out, top + 16, 0), at(-w - out, top + 16, 0), SNOW, n(0, 0.7, 0.7 * z)); o.quad(at(-w - out, h - 26, z * (d + out)), at(w + out, h - 26, z * (d + out)), at(w + out, h - 14, z * (d + out)), at(-w - out, h - 14, z * (d + out)), SNOW, n(0, 0, z)); }
  o.box(at(72, 200, -14), [30, 70, 30], [0.12, 0.10, 0.09, 6]); for (const x of [-82, 82]) for (const [a, b] of [[-15, 0], [0, 15]]) for (const [y, e] of [[34, 52], [54, 72]]) o.quad(at(x + a + 1.5, y, d + 1), at(x + b - 1.5, y, d + 1), at(x + b - 1.5, e, d + 1), at(x + a + 1.5, e, d + 1), GLOW, n(0, 0, 1)); o.quad(at(-20, -20, d + 1), at(20, -20, d + 1), at(20, 68, d + 1), at(-20, 68, d + 1), [0.05, 0.03, 0.022, 6], n(0, 0, 1)); o.quad(at(-9, 44, d + 2), at(9, 44, d + 2), at(9, 60, d + 2), at(-9, 60, d + 2), GLOW, n(0, 0, 1)); o.quad(at(-w - 1, 116, 12), at(-w - 1, 116, -12), at(-w - 1, 140, -12), at(-w - 1, 140, 12), GLOW, n(-1, 0, 0));
  return o;
}

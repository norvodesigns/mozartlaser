// What stands in the Walden plaque's page: a ladder-back chair with a rush seat, a book and a pencil, a stump with two tin cups,
// a ring of stones with a fire laid in it, and a cabin ten feet by fifteen, as Thoreau says his was. The chair, the book and the
// plaque are in inches with the seat at nought; the rest in metres.

import { mesh, type Mesh } from './gl';
import { add, cross, mix, mul, norm, sub, type V3 } from './math';
import { Solid, type Paint } from './solid';

const PI = Math.PI, WOOD: Paint = [0.380, 0.218, 0.104, 0], ACROSS: Paint = [0.380, 0.218, 0.104, 0.3]; // the grain goes up, or across

/** Round stuff along a line of points, as thick as it is at each. */
export function rod(o: Solid, pts: [at: V3, r: number][], paint: Paint, sides = 10) {
  const n = pts.length, way = pts.map((_, i) => norm(sub(pts[Math.min(n - 1, i + 1)][0], pts[Math.max(0, i - 1)][0]))), side = way.map((w) => norm(cross(Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], w)));
  o.skin(sides, n - 1, (i, j) => { const a = (i / sides) * PI * 2 + (Math.abs(way[j][1]) > 0.9 ? PI : 0), up = cross(way[j], side[j]); return add(pts[j][0], add(mul(side[j], pts[j][1] * Math.cos(a)), mul(up, pts[j][1] * Math.sin(a)))); }, paint);
}

const BACK = 0.123; // how far the back leans, for every inch it goes up
/** The turned end of a back post: how high, how thick. */
const KNOB = [[14.6, 0.56], [15.0, 0.51], [15.2, 0.4], [15.35, 0.36], [15.5, 0.39], [15.8, 0.53], [16.1, 0.6], [16.4, 0.6], [16.7, 0.52], [16.95, 0.41], [17.15, 0.27], [17.27, 0.14], [17.31, 0.02]];
export function chair(): Solid {
  const o = new Solid();
  for (const s of [-1, 1]) {
    rod(o, [[[s * 7.0, -17, -6.0], 0.50], [[s * 7.15, -9, -6.1], 0.66], [[s * 7.2, -0.5, -6.2], 0.68], [[s * 7.2, 5, -6.2 - 5 * BACK], 0.64], ...KNOB.map(([y, r]): [V3, number] => [[s * 7.2, y, -6.2 - y * BACK], r])], WOOD, 18);
    rod(o, [[[s * 8.5, -17, 6.6], 0.46], [[s * 8.6, -14, 6.6], 0.62], [[s * 8.6, 0.0, 6.6], 0.70], [[s * 8.6, 0.55, 6.6], 0.62], [[s * 8.6, 0.78, 6.6], 0.36], [[s * 8.6, 0.84, 6.6], 0.02]], WOOD, 18);
    for (const y of [-5.2, -11.0]) rod(o, [[[s * 7.18, y, -6], 0.30], [[s * 7.9, y, 0.3], 0.44], [[s * 8.6, y, 6.6], 0.30]], WOOD, 8);
  }
  for (const y of [-4.4, -10.2]) rod(o, [[[-8.6, y, 6.6], 0.30], [[0, y, 6.6], 0.46], [[8.6, y, 6.6], 0.30]], ACROSS, 8);
  rod(o, [[[-7.2, -7.6, -6.05], 0.32], [[0, -7.6, -6.05], 0.44], [[7.2, -7.6, -6.05], 0.32]], ACROSS, 8);
  // three slats, bent back, each a little higher in the middle
  for (const [y, h, arch] of [[4.2, 1.95, 0.35], [8.9, 2.05, 0.45], [13.5, 2.15, 0.75]]) {
    const ring: [number, number][] = [[-0.5, 0.10], [-0.42, 0.16], [0.42, 0.16], [0.5, 0.10], [0.5, -0.10], [0.42, -0.16], [-0.42, -0.16], [-0.5, -0.10], [-0.5, 0.10]];
    o.skin(18, ring.length - 1, (i, j) => { const x = (i / 18) * 2 - 1, [v, z] = ring[j], up = y + v * h + (v > 0 ? arch * (1 - x * x) : arch * 0.25 * (1 - x * x)); return [x * 7.1, up, -6.2 - up * BACK - 0.95 * (1 - x * x) + z]; }, ACROSS);
  }
  // the seat: rush over four rails, rolled at the rim and a little hollow
  const N = 30, half = (z: number) => mix(7.2, 8.6, (z + 6.2) / 12.8);
  o.skin(N, N, (i, j) => { const a = (i / N) * 2 - 1, b = (j / N) * 2 - 1, u = Math.sign(a) * Math.min(1, Math.abs(a) * 1.10), v = Math.sign(b) * Math.min(1, Math.abs(b) * 1.10), z = 0.2 + v * 6.75, e = Math.max(Math.abs(a), Math.abs(b)), roll = Math.max(0, e - 0.86) / 0.14; return [u * (half(z) + 0.1), 0.10 - 0.34 * (1 - u * u) * (1 - v * v) - 1.35 * roll * roll, z]; }, [0.55, 0.43, 0.24, 1], -1);
  return o;
}

/** A small book in green cloth, and the pencil that keeps the place on it: the family made them. */
export function book(): Solid {
  const o = new Solid(), W = 5.0, H = 7.4, T = 1.05, cloth: Paint = [0.060, 0.092, 0.060, 4];
  o.box([0, 0.06, 0], [W, 0.12, H], cloth); o.box([0, T - 0.06, 0], [W, 0.12, H], cloth); o.box([0.05, T / 2, 0], [W - 0.34, T - 0.24, H - 0.28], [0.66, 0.55, 0.38, 3]);
  o.skin(1, 8, (i, j) => { const a = (j / 8 - 0.5) * PI; return [-W / 2 - 0.16 * Math.cos(a) + 0.02, T / 2 + (T / 2) * Math.sin(a), (i - 0.5) * H]; }, cloth, -1);
  const a: V3 = [-1.2, T + 0.13, 2.6], b: V3 = [1.5, T + 0.13, -2.4], t = norm(sub(b, a)); rod(o, [[a, 0.02], [add(a, mul(t, 0.03)), 0.13], [add(a, mul(t, 5.0)), 0.13]], [0.42, 0.205, 0.085, 2], 6); rod(o, [[add(a, mul(t, 5.0)), 0.13], [b, 0.02]], [0.60, 0.40, 0.22, 2], 6);
  return o;
}

/** A stump between two chairs, with a tin cup for each. Metres. */
export function stump(cups: V3[], r = 0.21, high = 0.40): Solid {
  const o = new Solid(), n = 26, at = (i: number) => r * (1 + 0.05 * Math.sin(i * 1.9) + 0.03 * Math.sin(i * 4.1));
  o.skin(n, 3, (i, j) => { const a = ((i % n) / n) * PI * 2, k = at(i % n) * (1 + 0.35 * Math.pow(1 - j / 3, 3)); return [k * Math.cos(a), (j / 3) * high, -k * Math.sin(a)]; }, [0.20, 0.145, 0.10, 11]);
  o.skin(n, 1, (i, j) => { const a = ((i % n) / n) * PI * 2, k = at(i % n) * (1 - j); return [k * Math.cos(a), high, -k * Math.sin(a)]; }, [0.50, 0.37, 0.215, 12]);
  for (const [x, z, t] of cups) { const g = new Solid(); g.lathe([0, 0, 0], [[0.036, 0], [0.039, 0.075], [0.041, 0.077], [0.037, 0.076], [0.034, 0.06], [0, 0.058]], [0.46, 0.46, 0.45, 5], 18); g.lathe([0, 0.0595, 0], [[0.034, 0], [0, 0.0002]], [0.05, 0.022, 0.010, 2], 18); rod(g, [[[0.038, 0.066, 0], 0.004], [[0.062, 0.060, 0], 0.004], [[0.064, 0.035, 0], 0.004], [[0.039, 0.018, 0], 0.004]], [0.46, 0.46, 0.45, 5], 6); o.add(g, [x, high, z], t); }
  return o;
}

/** Stones in a ring and four logs that lean together. */
export function hearth(): Solid {
  const o = new Solid(); let seed = 9; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 13; k++) { const a = (k / 13) * PI * 2 + rnd() * 0.15, s = 0.085 + 0.045 * rnd(), m: V3 = [0.46 * Math.cos(a), s * 0.35, 0.46 * Math.sin(a)], q = rnd() * 6; o.skin(9, 6, (i, j) => { const u = ((i % 9) / 9) * PI * 2, v = (j / 6 - 0.5) * PI, r = s * (1 + 0.16 * Math.sin(u * 2 + q) + 0.10 * Math.sin(u * 3 + v * 2 + q * 2)); return [m[0] + r * 1.15 * Math.cos(v) * Math.cos(u), m[1] + r * 0.75 * Math.sin(v), m[2] - r * Math.cos(v) * Math.sin(u)]; }, [0.20, 0.19, 0.18, 13]); }
  for (let k = 0; k < 5; k++) { const a = k * 1.26 + 0.4; rod(o, [[[0.36 * Math.cos(a), 0.05, 0.36 * Math.sin(a)], 0.045], [[-0.05 * Math.cos(a), 0.40, -0.05 * Math.sin(a)], 0.036]], [0.075, 0.045, 0.030, 11], 8); }
  return o;
}

/** The cabin: ten feet wide, fifteen long, eight-foot posts, a window on each long side, the door at one end and the chimney at the other. The door's end looks towards -z. */
export function cabin(): Solid {
  const o = new Solid(), w = 3.05 / 2, l = 4.57 / 2, h = 2.44, top = h + 1.45, wall: Paint = [0.225, 0.185, 0.145, 6], trim: Paint = [0.33, 0.285, 0.23, 2], over = 0.18;
  o.quad([-w, 0, l], [-w, 0, -l], [-w, h, -l], [-w, h, l], wall, [-1, 0, 0]); o.quad([w, 0, -l], [w, 0, l], [w, h, l], [w, h, -l], wall, [1, 0, 0]);
  for (const s of [-1, 1]) { const n: V3 = [0, 0, s]; o.quad([-w, 0, s * l], [w, 0, s * l], [w, h, s * l], [-w, h, s * l], wall, n); const at: V3[] = [[-w, h, s * l], [w, h, s * l], [0, top, s * l]]; o.quad(at[0], at[1], at[2], at[2], wall, n); }
  const g = Math.hypot(w, top - h), nx = (top - h) / g, ny = w / g, e = 0.10;
  for (const s of [-1, 1]) { const low: V3 = [s * (w + over), h - (over * (top - h)) / w + e, 0], hi: V3 = [0, top + e, 0]; o.quad([low[0], low[1], -l - over], [low[0], low[1], l + over], [0, hi[1], l + over], [0, hi[1], -l - over], [0.150, 0.125, 0.105, 7], [s * nx, ny, 0]); for (const z of [-l - over, l + over]) o.beam([low[0], low[1] - 0.05, z], [0, hi[1] - 0.05, z], 0.05, 0.13, trim); }
  // the door, its frame, a step
  o.box([0, 0.95, -l - 0.015], [0.84, 1.86, 0.05], [0.185, 0.120, 0.075, 8]); for (const s of [-1, 1]) o.box([s * 0.48, 0.96, -l - 0.02], [0.11, 1.98, 0.08], trim); o.box([0, 1.94, -l - 0.02], [1.10, 0.12, 0.09], trim); o.box([0, 0.04, -l - 0.42], [1.0, 0.16, 0.6], [0.23, 0.22, 0.21, 13]); o.box([0.33, 0.95, -l - 0.06], [0.04, 0.12, 0.04], [0.05, 0.05, 0.05, 2]);
  // a window on each side, and a small one over the door
  for (const s of [-1, 1]) { const x = s * (w + 0.012); o.box([x, 1.40, 0.1], [0.03, 1.10, 0.86], [0.3, 0.2, 0.1, 9]); for (const z of [-0.33, 0.1, 0.53]) o.box([x + s * 0.02, 1.40, z], [0.05, 1.16, z === 0.1 ? 0.035 : 0.07], trim); for (const y of [0.83, 1.21, 1.59, 1.97]) o.box([x + s * 0.02, y, 0.1], [0.05, y < 0.9 || y > 1.9 ? 0.08 : 0.03, 0.94], trim); }
  { const z = -l - 0.012; o.box([0, 2.72, z], [0.52, 0.52, 0.03], [0.3, 0.2, 0.1, 9]); o.box([0, 2.72, z - 0.02], [0.03, 0.56, 0.04], trim); o.box([0, 2.72, z - 0.02], [0.56, 0.03, 0.04], trim); for (const s of [-1, 1]) { o.box([s * 0.28, 2.72, z - 0.02], [0.06, 0.62, 0.05], trim); o.box([0, 2.72 + s * 0.28, z - 0.02], [0.62, 0.06, 0.05], trim); } }
  o.box([0, top - 0.1, l - 0.35], [0.62, 1.7, 0.62], [0.27, 0.115, 0.075, 10]); o.box([0, top + 0.78, l - 0.35], [0.72, 0.12, 0.72], [0.25, 0.11, 0.075, 10]);
  return o;
}

/** One tuft of grass; where the tufts stand is each place's own. */
export function tuft(gl: WebGL2RenderingContext, at: number[], blades = 9): Mesh {
  const v: number[] = [], ix: number[] = []; let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let b = 0; b < blades; b++) { const a = rnd() * 6.28, r = 0.22 * Math.sqrt(rnd()), lean = 0.12 + 0.30 * rnd(), h = 0.55 + 0.45 * rnd(), t = rnd(), c = Math.cos(a), s = Math.sin(a), w = 0.018, k = v.length / 4; for (let j = 0; j < 4; j++) { const y = j / 3, q = lean * y * y; for (const e of j === 3 ? [0] : [-1, 1]) v.push(r * c + q * c - e * w * (1 - y * 0.7) * s, y * h, r * s + q * s + e * w * (1 - y * 0.7) * c, t); } ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 3, k + 5, k + 4, k + 4, k + 5, k + 6); }
  return mesh(gl, [[0, 4, new Float32Array(v)], [1, 4, new Float32Array(at), 1]], new Uint16Array(ix), at.length / 4);
}

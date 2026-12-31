// Avalon Bay as the engraving has it: every shore, ridge, boat and palm stands where it was drawn, set back to where it must be
// for a camera 61 metres over the water. Metres: x to the right, y up from the water, z towards the camera.

import type { Mesh } from './gl';
import { clamp, mix, smooth, type V3 } from './math';
import { lampMesh, type Lamp } from './lamps';
import { Solid, wires, type Paint } from './solid';

/** The engraving's own camera, on a picture 1500 x 1200: how high over the water, how far it looks down, its lens. */
export const HIGH = 61, DOWN = 0.1431, LENS = 1600;
/** Places are read off the drawing at 1125 x 900. This is the way the eye goes to one: how far to the right, how far down. */
const way = (px: number, py: number): V3 => {
  const x = (px / 0.75 - 750) / LENS, y = -(py / 0.75 - 600) / LENS, c = Math.cos(DOWN), s = Math.sin(DOWN);
  return [x, y * c - s, -c - y * s];
};
/** Where that is on ground so high. */
const ground = (px: number, py: number, high = 0): V3 => { const d = way(px, py), t = (HIGH - high) / -d[1]; return [d[0] * t, high, d[2] * t]; };
const table = (rows: [number, number][]) => (x: number) => {
  let i = 1;
  while (i < rows.length - 1 && x > rows[i][0]) i++;
  const [a, u] = rows[i - 1], [b, v] = rows[i];
  return mix(u, v, clamp((x - a) / (b - a)));
};
const angle = ([x, , z]: V3) => Math.atan2(x, -z), far = ([x, , z]: V3) => Math.hypot(x, z);
const line = (pts: [number, number][]) => table(pts.map(([x, y]) => { const g = ground(x, y); return [angle(g), far(g)]; }));

/** The far shore, the near shore, and the line of the hills against the sky, all by which way one looks. */
const farShore = line([[0, 560], [60, 566], [100, 590], [128, 545], [140, 515], [190, 470], [205, 435], [290, 425], [380, 412], [480, 405], [600, 398], [715, 391]]);
const nearShore = line([[100, 640], [180, 690], [300, 735], [430, 748], [590, 742], [650, 748], [700, 715], [760, 690], [830, 680], [880, 640], [1000, 615], [1125, 610]]);
const ridge = table(([[0, 140], [60, 148], [130, 156], [220, 165], [300, 180], [430, 207], [500, 202], [560, 245], [620, 280], [660, 330], [700, 358], [716, 389]] as [number, number][]).map(([x, y]) => { const d = way(x, y); return [Math.atan2(d[0], -d[2]), d[1] / Math.hypot(d[0], d[2])]; }));
const LEFT = -0.348, POINT = 0.126;
const rough = (x: number, z: number) => Math.sin(x * 0.021 + 1.7 * Math.sin(z * 0.013)) * 0.5 + Math.sin(z * 0.031 + x * 0.017 + 1) * 0.3 + Math.sin(x * 0.083 - z * 0.071) * 0.2;

/** The slope below the camera, `t` of the way out to its shore; and the hills across the water, so many metres behind theirs. */
const town = (a: number) => smooth(LEFT, LEFT - 0.12, a); // to the left the two shores run into one
const shoreAt = (a: number) => mix(nearShore(a), 420, town(a));
const slope = (a: number, t: number) => {
  const k = town(a), d = shoreAt(a) * t, u = 1 - t, x = d * Math.sin(a), z = -d * Math.cos(a);
  return u > 0 ? mix(1.2, 6, k) + 56 * Math.pow(u, mix(1.35, 1.9, k)) * (1 + 0.10 * rough(x * 3, z * 3) * smooth(0, 0.3, u)) : -3;
};
const wideAt = (a: number) => mix(470, 26, smooth(-0.06, POINT, a));
const hills = (a: number, back: number) => {
  if (a > POINT + 0.002 || a < -2.2 || back < 0) return -3;
  const s0 = farShore(Math.max(a, -0.44)), wide = wideAt(a), t = back / wide, top = HIGH + (s0 + wide) * ridge(Math.max(a, -0.44)), flat = a < -0.18 ? 0.10 : 0.015, u = clamp((t - flat) / (1 - flat));
  // up from a level strip by the water, folded into gullies, to the line it has against the sky, and slowly down behind it
  const fold = 1 - 0.13 * (0.5 + 0.5 * Math.sin(a * 34 + 1.5 * Math.sin(u * 4))) * Math.sin(Math.PI * u);
  return t < 1 ? 2.6 * smooth(0, 0.02, t) + (top - 2.6) * Math.pow(u, 0.78) * fold : top - (back - wide) * 0.05;
};
export const land = (x: number, z: number): number => {
  const a = Math.atan2(x, -z), d = Math.hypot(x, z);
  return Math.max(slope(a, d / shoreAt(a)), hills(a, d - farShore(Math.max(a, -0.44))));
};

export const CASINO = ground(795, 390);

/** The lamps along the water, on the pier and up at the houses. */
const WARM: V3 = [0.85, 0.51, 0.221];
const WHITE: Paint = [0.62, 0.62, 0.60, 5], DARK: Paint = [0.05, 0.055, 0.07, 0], GLASS: Paint = [0.05, 0.06, 0.08, 6], LEAF: Paint = [0.026, 0.044, 0.018, 7], FROND: Paint = [0.026, 0.038, 0.024, 8], TRUNK: Paint = [0.10, 0.08, 0.06, 0];
const BOATS: [number, number, number?][] = [[335, 470], [335, 491], [428, 447], [505, 465], [512, 476], [608, 425], [690, 420], [690, 432], [685, 445], [725, 480], [800, 419], [905, 421, 1], [962, 450, 1], [970, 487], [875, 491, 1], [910, 514, 1], [890, 558], [1048, 550], [1075, 438], [1110, 450], [1110, 497, 1], [1100, 560], [790, 573, 1],
  [808, 581], [832, 588], [825, 658], [810, 625], [775, 640], [765, 625], [755, 612], [735, 620], [715, 628], [700, 580], [690, 590], [680, 585], [665, 595], [650, 588], [640, 578], [625, 590], [612, 583], [600, 592], [590, 600], [610, 605], [630, 610], [570, 615], [580, 585], [530, 600], [520, 590], [545, 608], [700, 612], [720, 600]];
const PALMS: [number, number, number][] = [[362, 602, 690], [345, 625, 695], [447, 625, 738], [615, 628, 720], [632, 632, 735], [645, 625, 745], [660, 628, 740], [675, 640, 722], [690, 640, 708]];

/** A hull out of its lines: how wide and how high it is along its length, pointed at the bow, which is to the left. */
const hull = (b: Solid, long: number, wide: (t: number) => number, high: (t: number) => number, deck: Paint) => {
  const N = 14, x = (i: number) => -long / 2 + (i / N) * long, flare = [[0, -0.5], [0.62, -0.1], [0.90, 0.45], [1, 1]];
  for (const k of [-1, 1]) {
    b.sheet(N, 3, (i, j) => { const t = i / N, [w, y] = flare[j], rake = (1 - t) * (1 - t) * 0.10 * long * (1 - j / 3); return [x(i) + rake, y < 0 ? y : y * high(t), k * w * wide(t)]; }, WHITE, k as 1 | -1);
    b.sheet(N, 1, (i, j) => { const t = i / N; return [x(i), high(t) + 0.05, k * (j ? 1 : 0.93) * wide(t)]; }, [0.50, 0.46, 0.40, 0], k as 1 | -1); // the rail
  }
  b.sheet(N, 1, (i, j) => { const t = i / N; return [x(i), high(t) - 0.12, (j ? 1 : -1) * 0.95 * wide(t)]; }, deck, -1);
  b.quad([x(N), -0.4, -wide(1) * 0.7], [x(N), -0.4, wide(1) * 0.7], [x(N), high(1), wide(1)], [x(N), high(1), -wide(1)], WHITE);
};
/** A cabin with sloping ends, and windows all along it. */
const cabin = (b: Solid, x0: number, x1: number, y: number, h: number, w: number, lean = 0.7) => {
  const mid = (x0 + x1) / 2, size = x1 - x0;
  b.box([mid, y + h * 0.22, 0], [size, h * 0.44, w], WHITE, 0.98); b.box([mid + 0.1, y + h * 0.62, 0], [size - 0.15, h * 0.40, w * 0.97], GLASS, lean); b.box([mid + 0.2, y + h * 0.88, 0], [size * lean + 0.5, h * 0.13, w * lean + 0.35], WHITE, 0.92);
};
const TEAK: Paint = [0.32, 0.23, 0.14, 0];
/** A motor boat, about 12 metres long. */
const launch = () => {
  const b = new Solid();
  hull(b, 12, (t) => 1.85 * Math.pow(clamp(t * 2.1 + 0.02), 0.62) * mix(1, 0.88, smooth(0.6, 1, t)), (t) => 1.35 + 0.75 * (1 - t) * (1 - t), TEAK);
  cabin(b, -2.4, 3.3, 1.25, 1.75, 2.7); cabin(b, -0.6, 2.4, 2.95, 0.85, 2.0, 0.8); b.beam([1.5, 3.7, 0], [1.9, 6.2, 0], 0.10, 0.10, WHITE); b.beam([1.65, 4.9, -0.9], [1.65, 4.9, 0.9], 0.08, 0.08, WHITE);
  for (const k of [-1, 1]) { b.beam([-5.6, 2.75, 0], [-2.0, 2.45, k * 1.6], 0.06, 0.06, WHITE); for (const x of [-4.6, -3.4, -2.2]) b.beam([x, 1.6, k * mix(0.75, 1.55, (x + 5.6) / 3.6)], [x, 2.62 - (x + 5.6) * 0.05, k * mix(0.45, 1.5, (x + 5.6) / 3.6)], 0.05, 0.05, WHITE); }
  return b;
};
/** A sailing boat with its sails put away. */
const sloop = () => {
  const b = new Solid();
  hull(b, 12.4, (t) => 1.72 * Math.pow(Math.sin(Math.PI * clamp(t * 0.80 + 0.015)), 0.75), (t) => 1.05 + 0.5 * (1 - t) * (1 - t) + 0.12 * t * t, TEAK);
  cabin(b, -1.6, 2.6, 1.0, 0.95, 1.9, 0.86); b.beam([-0.9, 1.2, 0], [-0.9, 15.5, 0], 0.15, 0.15, WHITE); b.beam([-0.9, 9.8, -1.1], [-0.9, 9.8, 1.1], 0.09, 0.09, WHITE); b.beam([-0.9, 2.75, 0], [4.3, 2.65, 0], 0.36, 0.40, [0.09, 0.12, 0.2, 0]);
  return b;
};
const palm = (b: Solid, at: V3, high: number, lean: number) => {
  let p: V3 = at;
  for (let i = 1; i <= 5; i++) { const t = i / 5, q: V3 = [at[0] + lean * t * t, at[1] + high * t, at[2]]; b.beam(p, q, 0.42 - 0.16 * t, 0.42 - 0.16 * t, TRUNK, [0, 0, 1]); p = q; }
  for (let k = 0; k < 17; k++) {
    const a = k * 2.4, lift = 0.9 - 1.5 * (k / 17), c = Math.cos(a), s = Math.sin(a), long = 2.7 + 0.5 * Math.sin(k * 5);
    let w0: V3 = p, wide = 0.12;
    for (let j = 1; j <= 3; j++) {
      const t = j / 3, r = long * t, y = lift * r - 0.42 * r * r * 0.5, q: V3 = [p[0] + c * r, p[1] + y, p[2] + s * r], w = [0.55, 0.5, 0.05][j - 1];
      b.quad([w0[0] - s * wide, w0[1], w0[2] + c * wide], [q[0] - s * w, q[1] - w * 0.4, q[2] + c * w], [q[0] + s * w, q[1] - w * 0.4, q[2] - c * w], [w0[0] + s * wide, w0[1], w0[2] - c * wide], FROND);
      w0 = q; wide = w;
    }
  }
};

export function bay(gl: WebGL2RenderingContext): { solid: Mesh; launches: Mesh; sloops: Mesh; ropes: Mesh; lamps: Mesh } {
  const b = new Solid(), lamps: Lamp[] = [], seed = (() => { let a = 91; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
  const polar = (a: number, d: number, up = 0): V3 => { const x = d * Math.sin(a), z = -d * Math.cos(a); return [x, land(x, z) + up, z]; };
  // the ground, laid out from its own shores
  const near = [0, 0.05, 0.11, 0.18, 0.26, 0.35, 0.44, 0.53, 0.62, 0.70, 0.78, 0.85, 0.91, 0.95, 0.98, 0.998, 1.002, 1.02], back = [-4, -0.05, 0.05, 2, 6, 12, 20, 32, 48, 68, 92, 120, 152, 188, 228, 272, 320, 372, 430, 500, 620, 900];
  b.sheet(210, near.length - 1, (i, j) => { const a = -1.9 + (3.0 * i) / 210, d = near[j] * shoreAt(a); return [d * Math.sin(a), slope(a, near[j]), -d * Math.cos(a)]; }, [0.05, 0.05, 0.03, 1], -1);
  b.sheet(110, back.length - 1, (i, j) => { const a = -0.95 + ((POINT + 0.95) * i) / 110, w = a > -0.06 ? wideAt(a) / 470 : 1, e = back[j] < 1 ? back[j] : Math.max(1, back[j] * w), d = farShore(Math.max(a, -0.44)) + e; return [d * Math.sin(a), hills(a, e), -d * Math.cos(a)]; }, [0.05, 0.05, 0.03, 1], -1);

  // the casino: a round hall behind its arches, a tiled roof, a lantern on top
  const c = CASINO;
  b.lathe([c[0], 0, c[2]], [[34, -3], [34, 1.8], [27.4, 1.8], [27.4, 20.5], [28.6, 21], [28.6, 22.4]], [0.60, 0.55, 0.47, 4], 40);
  b.lathe([c[0], 22.3, c[2]], [[29.6, 0], [5.4, 10.6]], [0.24, 0.075, 0.045, 3], 40); b.lathe([c[0], 32.6, c[2]], [[4.6, 0], [4.6, 4.2], [5.2, 4.4], [0.3, 8.6]], [0.55, 0.50, 0.42, 4], 14);
  // the road out to it, and the quay beyond
  const quay = (pts: [number, number][], w: number, y: number, paint: Paint) => { for (let i = 1; i < pts.length; i++) { const p = ground(...pts[i - 1], y), q = ground(...pts[i], y); b.beam(p, q, w, 2.4, paint); } };
  quay([[712, 393], [760, 393], [845, 394], [950, 401], [1040, 409], [1090, 415]], 9, 0.6, [0.20, 0.18, 0.16, 0]);
  // the pier, on its piles, with the houses at its end
  const pier = [ground(118, 588, 3), ground(360, 575, 3), ground(520, 562, 3), ground(648, 556, 3)];
  for (let i = 1; i < pier.length; i++) {
    const p = pier[i - 1], q = pier[i], w = i === 3 ? 13 : 7, n = Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / 6);
    b.beam(p, q, w, 0.7, [0.16, 0.12, 0.09, 0]);
    for (let k = 0; k <= n; k++) {
      const m: V3 = [mix(p[0], q[0], k / n), 0, mix(p[2], q[2], k / n)];
      for (const s of [-1, 1]) b.box([m[0] + 0.4, 1, m[2] + s * w * 0.42], [0.45, 4.6, 0.45], DARK);
      if (k % 2 === 0) lamps.push([[m[0], 7.4, m[2] + (k % 4 ? 1 : -1) * w * 0.42], 1.1, WARM, seed()]);
    }
  }
  const end = pier[2];
  for (const [dx, dz, w, h, l] of [[7, 0, 11, 4.4, 8], [19, 1, 8, 3.4, 6], [-5, -1, 6, 3.4, 5]]) { b.box([end[0] + dx, 3.2 + h / 2, end[2] + dz], [w, h, l], [0.17, 0.27, 0.22, 2]); b.box([end[0] + dx, 3.2 + h + 0.6, end[2] + dz], [w * 1.1, 1.4, l * 1.15], [0.10, 0.13, 0.11, 3], 0.4); }

  // the town: along the water, and up the hill behind
  const house = (p: V3, turn: number, size: number) => {
    const w = (6 + 5 * seed()) * size, h = (4.4 + 5.6 * seed() * seed()) * size, l = (6 + 4 * seed()) * size, tone = 0.32 + 0.3 * seed(), warm = seed() * 0.08, o = new Solid(), roof: Paint = seed() < 0.6 ? [0.22, 0.075, 0.045, 3] : [0.10, 0.085, 0.08, 3];
    o.box([0, h / 2 - 1.5, 0], [w, h + 3, l], [tone + warm, tone, tone - warm, 2]);
    const r = l * 0.32, e = 1.12, A: V3 = [(-w / 2) * e, h, (l / 2) * e], B: V3 = [(w / 2) * e, h, (l / 2) * e], C: V3 = [(w / 2) * e, h, (-l / 2) * e], D: V3 = [(-w / 2) * e, h, (-l / 2) * e], E: V3 = [(-w / 2) * 0.9, h + r, 0], F: V3 = [(w / 2) * 0.9, h + r, 0];
    o.quad(A, B, F, E, roof).quad(C, D, E, F, roof).tri(B, C, F, roof).tri(D, A, E, roof);
    b.add(o, p, turn);
  };
  const head = (p: V3, r: number) => { b.lathe([p[0], p[1] - r * 0.5, p[2]], [[r * 0.55, 0], [r, r * 0.55], [r * 0.9, r * 1.1], [r * 0.5, r * 1.55], [0.02, r * 1.72]], LEAF, 8); };
  const tree = (p: V3, r: number, heads = 1) => { head(p, r); for (let k = 1; k < heads; k++) { const a = seed() * 6.28, q = 0.62 + 0.3 * seed(); head([p[0] + Math.cos(a) * r * 0.85, p[1] + r * (seed() * 0.7 - 0.35), p[2] + Math.sin(a) * r * 0.85], r * q); } };
  for (let i = 0; i < 210; i++) {
    const a = -0.95 + 0.86 * Math.pow(seed(), 0.8), s0 = farShore(Math.max(a, -0.44)), up = Math.pow(seed(), 1.7) * 250 * smooth(-0.02, -0.25, a) + 14, d = s0 + up;
    if (a > -0.16 && seed() < 0.6) continue;
    house(polar(a, d), a * -1 + (seed() - 0.5) * 0.6, 1);
  }
  for (let i = 0; i < 24; i++) { const a = -0.30 + 0.38 * (i / 24); house(polar(a, farShore(a) + 13), -a, 0.95); }
  for (let i = 0; i < 230; i++) { const a = -1.0 + 1.08 * seed(), d = farShore(Math.max(a, -0.44)) + 22 + 330 * seed() * smooth(0.12, -0.2, a); tree(polar(a, d), 2 + 3 * seed()); }
  // what stands on the slope below the camera: thick with trees, and here and there a roof between them
  for (let i = 0; i < 230; i++) { const a = -1.0 + 2.0 * seed(), s1 = Math.min(230, shoreAt(a)), d = s1 * (0.20 + 0.74 * Math.sqrt(seed())); if (d > 34) tree(polar(a, d), (1.5 + 2.6 * seed()) * clamp(d / 70, 0.6, 1), 3); }
  for (const [px, py, r, t] of [[262, 765, 122, 0.3], [330, 800, 104, 0.1], [90, 700, 150, 0.5], [500, 770, 128, 0.2], [1040, 720, 120, 0.4], [720, 750, 118, -0.3]]) { const d = way(px, py); house(polar(Math.atan2(d[0], -d[2]), r, -1.5), t, 0.72); }
  // the house with the pointed tower
  { const d = way(930, 660), g = Math.atan2(d[0], -d[2]), p = polar(g, 104), foot = p[1] - 2, top = HIGH + (104 * way(930, 553)[1]) / Math.hypot(way(930, 553)[0], way(930, 553)[2]); b.lathe([p[0], foot, p[2]], [[3.4, 0], [3.4, top - foot - 6.3]], [0.42, 0.38, 0.33, 2], 8); b.lathe([p[0], foot + top - foot - 6.4, p[2]], [[4.2, 0], [0.05, 6.4]], [0.13, 0.085, 0.07, 3], 8); house([p[0] - 6, p[1], p[2] - 2], 0.4, 1.2); house([p[0] + 5, p[1], p[2] + 4], 1.2, 1); for (const [x, z, r] of [[-11, 5, 4], [10, -3, 4.4], [15, 4, 5], [-4, 8, 3.4]]) tree([p[0] + x, land(p[0] + x, p[2] + z), p[2] + z], r); }
  for (const [px, top, foot] of PALMS) {
    const f = way(px, foot), t = way(px, top), g = Math.atan2(f[0], -f[2]); let d = 60;
    while (d < 230 && HIGH + (f[1] / Math.hypot(f[0], f[2])) * d > polar(g, d)[1]) d += 1;
    const p = polar(g, d); palm(b, p, Math.max(6, HIGH + (t[1] / Math.hypot(t[0], t[2])) * d - p[1]), Math.sin(px) * 0.8);
  }

  for (let a = LEFT - 0.05; a < POINT; a += 0.0155) lamps.push([polar(a, farShore(a) + 5, 5), 1.15, WARM, seed()]);
  for (let i = 0; i < 16; i++) { const p = ground(720 + 23 * i, 393 + 1.4 * Math.max(0, i - 5), 0); if (Math.hypot(p[0] - c[0], p[2] - c[2]) > 36) lamps.push([[p[0], 5.6, p[2] + 2], 1, WARM, seed()]); }
  for (let i = 0; i < 30; i++) { const a = -0.7 + 0.45 * seed(), d = farShore(Math.max(a, -0.44)) + 40 + 190 * seed(); lamps.push([polar(a, d, 5.5), 1, WARM, seed()]); }

  // a few more than the engraving has room for, where the way goes between them
  const MORE: [number, number, number, boolean][] = [[33, -332, 0.5, false], [88, -368, -0.3, true], [47, -418, 0.2, true], [116, -436, 0.35, false], [70, -478, -0.2, false], [140, -520, 0.1, true]];
  const launches: number[] = [], sloops: number[] = [], masts: V3[] = [], ropes: [V3, V3, number][] = [];
  BOATS.forEach(([px, py, big], i) => {
    const p = ground(px, py), size = (big ? 1.35 : 0.88) + 0.16 * Math.sin(i * 7.7), sail = i % 5 < 2;
    (sail ? sloops : launches).push(p[0], p[2], 0.16 * Math.sin(i * 3.1) + 0.05, size);
    if (i % 3 === 0) masts.push([p[0], sail ? 15.8 * size : 6.6 * size, p[2]]);
    if (sail) for (const [x, y] of [[-6.2, 1.5], [6, 1.5]]) ropes.push([[p[0] + x * size, y, p[2]], [p[0] - 0.9 * size, 15.3 * size, p[2]], 0.03]);
  });
  for (const [x, z, t, sail] of MORE) { (sail ? sloops : launches).push(x, z, t, 1.05); masts.push([x - (sail ? 0.9 : -2), sail ? 16.5 : 6.7, z]); if (sail) for (const [u, y] of [[-6.2, 1.5], [6, 1.3]]) ropes.push([[x + (u * Math.cos(t)) * 1.05, y, z - u * Math.sin(t) * 1.05], [x - 0.9, 16, z], 0.03]); }
  return { solid: b.mesh(gl), launches: launch().mesh(gl, launches), sloops: sloop().mesh(gl, sloops), ropes: wires(gl, ropes), lamps: lampMesh(gl, [...lamps, ...masts.map((p, i): Lamp => [p, 0.55, [0.85, 0.88, 1], 0.12 + 0.8 * ((i * 0.37) % 1)])]) };
}

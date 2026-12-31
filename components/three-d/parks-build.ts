// The four parks on the coasters, each built the way its engraving has it: the walls of Zion with the river between them, the
// Grand Canyon step by step from its rim to its river, El Capitan over the Merced, and Old Faithful on its mound. Metres; y is up,
// and one looks along -z.

import { clamp, mix, smooth, type V3 } from './math';
import { Solid, type Paint } from './solid';

/** What a surface is made of (the fourth number of its paint), as parks-shaders reads it. */
export const KIND = { plain: 0, zion: 1, canyon: 2, granite: 3, ground: 4, water: 5, sinter: 6, tent: 7 };
/** A tree: its foot, how high it is, whether it is a pine (0) or a cottonwood (1), a number of its own, and how light it is. */
export type Tree = [x: number, y: number, z: number, high: number, sort: number, seed: number, tone: number];
export type Park = { land: Solid; trees: Tree[]; box: [V3, V3] };

const bit = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
/** Smooth chance along a line, and over a plane: from 0 to 1. */
const n1 = (x: number) => { const i = Math.floor(x), f = x - i; return mix(bit(i), bit(i + 1), f * f * (3 - 2 * f)); };
const n2 = (x: number, y: number) => {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a: number, b: number) => bit(a + b * 57.31);
  return mix(mix(h(i, j), h(i + 1, j), u), mix(h(i, j + 1), h(i + 1, j + 1), u), v);
};
const ridge = (x: number) => 1 - Math.abs(2 * n1(x) - 1);
const rolling = (x: number, y: number) => n2(x, y) * 0.55 + n2(x * 2.1 + 9, y * 2.1) * 0.28 + n2(x * 4.3, y * 4.3 + 5) * 0.17;
/** From one number to the next along a list of [where, how much]. */
const along = (list: [number, number][], t: number) => {
  let i = 0;
  while (i < list.length - 2 && t > list[i + 1][0]) i++;
  const [a, u] = list[i], [b, v] = list[i + 1];
  return mix(u, v, clamp((t - a) / (b - a)));
};

// ------------------------------------------------------------ Zion

export const virgin = (z: number) => 46 * Math.sin(z / 330 + 0.6) + 26 * Math.sin(z / 141);
export function zion(): Park {
  const land = new Solid(), trees: Tree[] = [], N = 250, z = (i: number) => 420 - 6600 * Math.pow(i / N, 1.55), M = 24;
  for (const side of [-1, 1]) {
    const own = side * 31.7 + 50;
    // where the wall stands, how high it is, and the side canyons that cut it into towers
    const cut = (v: number) => smooth(0.70, 0.93, n1(v / 390 + own * 1.7)) * 0.9, foot = (v: number) => 250 + 150 * n1(v / 620 + own) + 250 * cut(v) - 80 * smooth(-2600, -5200, v), high = (v: number) => (560 + 300 * n1(v / 540 + own * 2.3) + 60 * n1(v / 130 + own)) * (1 - 0.50 * cut(v));
    const at = (i: number, j: number): V3 => {
      const v = z(i), mid = virgin(v), W = foot(v), H = high(v), u = j / M;
      const flute = 34 * ridge(v / 96 + own) + 15 * ridge(v / 31 + own * 3);
      const d = along([[0, 12], [0.08, 60], [0.18, W - 170], [0.30, W - 40], [0.33, W], [0.56, W + 34], [0.60, W + 74], [0.80, W + 104], [0.88, W + 170], [1, W + 900]], u);
      const y = along([[0, 1], [0.08, 6], [0.18, 26], [0.30, 118], [0.33, 150], [0.56, H * 0.62], [0.60, H * 0.66], [0.80, H * 0.94], [0.88, H], [1, H * 1.03]], u);
      const wall = smooth(0.20, 0.36, u);
      return [mid * (1 - 0.6 * wall) + side * (d - flute * wall * (1 - 0.4 * smooth(0.8, 1, u))), y + (1 - wall) * 14 * rolling(v / 60 + own, d / 60), v];
    };
    land.skin(N, M, at, (_, __, j): Paint => (j < M * 0.17 ? [0.30, 0.36, 0.11, KIND.ground] : j < M * 0.31 ? [0.42, 0.30, 0.13, KIND.ground] : [1, 1, 1, KIND.zion]), -side as 1 | -1);
    for (let k = 0; k < 620; k++) {
      const v = 120 - 3600 * Math.pow(bit(k * 3.1 + own), 1.25), near = bit(k * 7.7 + own) < 0.62, d = near ? 20 + 60 * bit(k * 5.3 + own) : 70 + (foot(v) - 120) * bit(k * 9.1 + own), y = along([[12, 1], [60, 6], [foot(v) - 170, 26], [foot(v) - 40, 118]], d);
      trees.push([virgin(v) + side * d, y - 0.5 + 5 * bit(k), v, (near ? 13 : 8) + 9 * bit(k * 2.3 + own), near ? 1 : bit(k * 4.7) < 0.5 ? 1 : 0, bit(k * 11.3 + own), near ? 0.75 + 0.5 * bit(k * 6.1) : 0.5 + 0.3 * bit(k * 6.1)]);
    }
  }
  // the river, and the mountain that closes the valley
  land.skin(140, 2, (i, j) => { const v = 420 - 5200 * Math.pow(i / 140, 1.5); return [virgin(v) + (j - 1) * 15, 2.4, v]; }, [0.10, 0.20, 0.20, KIND.water], -1);
  land.skin(70, 12, (i, j) => { const x = -1500 + (3000 * i) / 70, u = j / 12, H = 640 + 330 * Math.exp(-(((x - 90) / 330) ** 2)) + 170 * n1(x / 210 + 4) + 60 * n1(x / 60); return [x, along([[0, 0], [0.25, 200], [0.7, H * 0.86], [0.85, H], [1, H]], u), -5600 - along([[0, 0], [0.25, 340], [0.7, 480], [0.85, 620], [1, 1500]], u) + 60 * ridge(x / 120)]; }, [1, 1, 1, KIND.zion], 1);
  return { land, trees, box: [[-1300, 0, -6400], [1300, 1000, 420]] };
}

// ------------------------------------------------------------ the Grand Canyon

export const colorado = (z: number) => 330 * Math.sin(z / 1500 + 0.5) + 150 * Math.sin(z / 610);
/** The steps the river has cut, from the water up: how far out, and how high. */
const STEPS: [number, number][] = [[45, 0], [150, 120], [300, 300], [420, 345], [1000, 400], [1230, 505], [1262, 690], [1420, 735], [1440, 800], [1600, 840], [1618, 905], [1780, 960], [2010, 1035], [2045, 1165], [2180, 1215], [2215, 1315], [2600, 1330], [9000, 1360]];
export function canyon(): Park {
  const land = new Solid(), trees: Tree[] = [], N = 270, z = (i: number) => 1500 - 21000 * Math.pow(i / N, 1.7);
  // enough points to keep every step sharp
  const rows: [number, number][] = STEPS.flatMap(([d, y], k): [number, number][] => (k && d - STEPS[k - 1][0] > 300 && k < STEPS.length - 1 ? [[(d + STEPS[k - 1][0]) / 2, (y + STEPS[k - 1][1]) / 2], [d, y]] : [[d, y]])), M = rows.length - 1;
  for (const side of [-1, 1]) {
    const own = side * 17.3 + 40;
    land.skin(N, M, (i, j) => {
      const v = z(i), [d, y] = rows[j], up = smooth(200, 1300, d), k = 0.62 + 0.62 * n1(v / 1500 + own);
      // promontories and side canyons: the higher the step, the deeper they are cut
      const bay = (520 * (ridge(v / 760 + own + y * 0.00016) - 0.45) + 190 * (ridge(v / 260 + own * 2 + y * 0.0005) - 0.5) + 60 * (n1(v / 74 + y * 0.004) - 0.5)) * up;
      return [colorado(v) * (1 - 0.5 * up) + side * Math.max(40, d * k + bay * (1.25 - k * 0.4)), y + 14 * (n1(v / 120 + d) - 0.5) * up, v];
    }, [1, 1, 1, KIND.canyon], -side as 1 | -1);
  }
  // the temples that stand by themselves
  const temple = (cx: number, cz: number, foot: number, top: number, size: number, own: number) => {
    const all = rows.filter(([, y]) => y >= foot && y <= top), out = all[all.length - 1][0], n = 44;
    land.skin(n, all.length, (i, j) => {
      const a = (i / n) * Math.PI * 2, [d, y] = all[Math.min(j, all.length - 1)], r = j === all.length ? 0 : (22 + (out - d) * size) * (0.72 + 0.55 * n1(6 + 2.3 * Math.sin(a + own) + own * 3) + 0.22 * n1(9 + 5 * Math.cos(a * 2 + own) + own));
      return [cx + r * Math.cos(a), y, cz - r * Math.sin(a)];
    }, [1, 1, 1, KIND.canyon], 1);
  };
  temple(-880, -3300, 380, 1240, 0.42, 1.3); temple(1060, -4300, 380, 1170, 0.46, 2.9); temple(-1150, -6100, 380, 1320, 0.55, 4.2); temple(760, -7300, 380, 1240, 0.50, 5.1); temple(240, -9900, 380, 1320, 0.62, 7.7); temple(-600, -1500, 330, 850, 0.30, 8.4);
  land.skin(160, 2, (i, j) => { const v = 1500 - 14000 * Math.pow(i / 160, 1.6); return [colorado(v) + (j - 1) * 62, 6, v]; }, [0.10, 0.24, 0.20, KIND.water], -1);
  for (let k = 0; k < 260; k++) {
    const v = 500 - 4600 * Math.pow(bit(k * 3.7), 1.3), side = bit(k * 5.9) < 0.5 ? -1 : 1;
    trees.push([colorado(v) + side * (70 + 90 * bit(k * 8.3)), 30, v, 16 + 16 * bit(k * 2.9), 1, bit(k * 13.1), 0.5 + 0.4 * bit(k * 6.7)]);
  }
  return { land, trees, box: [[-3200, 0, -13000], [3200, 1360, 1500]] };
}

// ------------------------------------------------------------ Yosemite

export const merced = (z: number) => -6 + 16 * Math.sin(z / 95 + 0.4) + 7 * Math.sin(z / 37);
/** El Capitan, seen from the river: its face, and where the climbers have made their beds for the night. */
const FACE: [number, number][] = [[-1900, -1950], [-1080, -1640], [-600, -1500], [-210, -1400], [90, -1270], [290, -1400], [560, -1590], [1200, -1780], [2300, -2200]]; // the foot of the wall, from the left to the right
const face = (t: number): [number, number] => { const k = clamp(t, 0, 0.99999) * (FACE.length - 1), i = Math.floor(k), [a, b] = [FACE[i], FACE[i + 1]]; return [mix(a[0], b[0], k - i), mix(a[1], b[1], k - i)]; };
export const BEDS: V3[] = [[40, 392, -1270], [78, 660, -1290], [-150, 300, -1350], [-60, 525, -1320], [70, 214, -1255]];
export const CAMP: V3 = [12.4, 1.2, -58];
export function yosemite(): Park {
  const land = new Solid(), trees: Tree[] = [];
  land.skin(170, 18, (i, j) => {
    const t = i / 170, [x, zz] = face(t), u = j / 18, H = along([[0, 560], [0.10, 640], [0.17, 830], [0.30, 905], [0.46, 950], [0.60, 940], [0.70, 850], [0.80, 640], [0.90, 520], [1, 480]], t) + 24 * n1(t * 60);
    const deep = 26 * ridge(t * 21) + 12 * ridge(t * 57 + 3) + 60 * smooth(0.5, 0.9, n1(t * 8 + 2));
    const y = along([[0, 0], [0.10, 90], [0.14, 130], [0.80, H * 0.93], [0.90, H], [1, H + 60]], u), back = along([[0, -130], [0.10, -26], [0.14, 0], [0.45, 26], [0.80, 74], [0.90, 150], [1, 1200]], u);
    return [x + deep * 0.3 * (t - 0.5), y, zz - back - deep * smooth(0.1, 0.2, u)];
  }, [1, 1, 1, KIND.granite], 1);
  // the walls across the valley, lower and further on
  land.skin(80, 10, (i, j) => { const x = -3600 + (7200 * i) / 80, u = j / 10, H = 420 + 420 * n1(x / 520 + 3) + 90 * n1(x / 130); return [x, along([[0, 0], [0.3, H * 0.4], [0.75, H], [1, H]], u), -3100 - 300 * Math.cos(x / 900) - 1100 * u]; }, [0.85, 0.9, 1, KIND.granite], 1);
  // the meadow, with the river in it
  const high = (x: number, z: number) => { const d = Math.abs(x - merced(z)), bank = smooth(7, 13, d); return bank * (1.0 + 1.1 * rolling(x / 30, z / 30)) - 1.2 * (1 - bank) + 20 * smooth(-500, -1200, z); };
  land.skin(110, 120, (i, j) => { const u = (i / 110) * 2 - 1, z = 60 - 1400 * Math.pow(j / 120, 1.9), x = merced(z) + u * Math.abs(u) * (90 - z * 1.15); return [x, high(x, z), z]; }, (p): Paint => (Math.abs(p[0] - merced(p[2])) < 13 ? [0.30, 0.28, 0.24, KIND.ground] : [0.11, 0.16, 0.055, KIND.ground]), 1);
  land.skin(90, 2, (i, j) => { const z = 60 - 900 * Math.pow(i / 90, 1.8); return [merced(z) + (j - 1) * 13, 0, z]; }, [0.03, 0.06, 0.08, KIND.water], -1);
  // the tent, a small one with its door to us
  const [x, y, z] = CAMP, w = 1.7, h = 1.75, l = 2.1, lit: Paint = [1, 0.42, 0.12, KIND.tent], a = 0.42, at = (u: number, v: number, q: number): V3 => [x + u * Math.cos(a) + q * Math.sin(a), y + v, z + q * Math.cos(a) - u * Math.sin(a)];
  land.quad(at(-w, 0, l), at(0, h, l * 0.8), at(0, h, -l * 0.8), at(-w, 0, -l), lit); land.quad(at(w, 0, -l), at(0, h, -l * 0.8), at(0, h, l * 0.8), at(w, 0, l), lit); land.tri(at(-w, 0, l), at(w, 0, l), at(0, h, l * 0.8), lit);
  // pines: a stand on the left, others by themselves, and the dark edge of the wood under the wall
  const pine = (px: number, pz: number, s: number, seed: number) => { if (Math.abs(px - merced(pz)) > 15 && Math.hypot(px - x, pz - z) > 9) trees.push([px, high(px, pz) - 0.4, pz, s, 0, seed, 0.65 + 0.5 * bit(seed * 97)]); };
  for (let k = 0; k < 60; k++) { const pz = -44 - 210 * bit(k * 3.3); pine(merced(pz) - 24 - 80 * bit(k * 7.1) * (1 - pz / 170), pz, 24 + 20 * bit(k * 1.9), bit(k * 5.7)); }
  for (let k = 0; k < 44; k++) { const pz = -95 - 300 * bit(k * 4.1 + 2); pine(merced(pz) + 32 + 130 * bit(k * 6.7) * (1 - pz / 190), pz, 22 + 20 * bit(k * 2.7), bit(k * 8.9 + 1)); }
  for (let k = 0; k < 620; k++) { const pz = -430 - 640 * bit(k * 2.3 + 5); pine((bit(k * 9.7) * 2 - 1) * (150 - pz * 0.95), pz, 26 + 18 * bit(k * 3.9), bit(k * 7.3 + 2)); }
  return { land, trees, box: [[-1500, 0, -2300], [1700, 980, 60]] };
}

// ------------------------------------------------------------ Yellowstone

export const GEYSER: V3 = [7, 3.6, -92];
export function yellowstone(): Park {
  const land = new Solid(), trees: Tree[] = [];
  // the water that runs off has made its own channels, and they wind towards us
  const run = (z: number, k: number) => GEYSER[0] * smooth(20, -90, z) + [-1, 1, 0][k] * (8 + (z + 92) * 0.16) + 6 * Math.sin(z / 13 + k * 2.1) + 3 * Math.sin(z / 5.7 + k);
  const wet = (x: number, z: number) => (z > -90 ? Math.max(...[0, 1, 2].map((k) => 1 - smooth(0.7, 1.7 + (z + 92) * 0.008, Math.abs(x - run(z, k))))) : 0);
  const high = (x: number, z: number) => { const r = Math.hypot(x - GEYSER[0], (z - GEYSER[2]) * 1.1), rim = GEYSER[1] * Math.exp(-((r / 17) ** 2)) * (1 - 0.3 * smooth(2.4, 1, r)); return rim + 0.5 * rolling(x / 14, z / 14) - 0.42 * wet(x, z) + 26 * smooth(-240, -640, z) * rolling(x / 260 + 3, z / 260); };
  land.skin(124, 140, (i, j) => { const u = (i / 124) * 2 - 1, z = 34 - 900 * Math.pow(j / 140, 2.1), x = u * (0.45 + 0.55 * Math.abs(u)) * (70 - z * 0.95); return [x, high(x, z), z]; }, (p): Paint => [0, smooth(50, 92, Math.hypot(p[0] - GEYSER[0], p[2] - GEYSER[2]) + 34 * (rolling(p[0] / 26, p[2] / 26) - 0.5)), 0, KIND.sinter], 1);
  land.skin(90, 8, (i, j) => { const x = -2600 + (5200 * i) / 90, u = j / 8, H = 120 + 190 * n1(x / 700 + 1.4) + 46 * n1(x / 170); return [x, along([[0, 0], [0.8, H], [1, H]], u), -1500 - 900 * u]; }, [0.10, 0.16, 0.10, KIND.ground], 1);
  const pine = (x: number, z: number, s: number, seed: number) => trees.push([x, high(x, z) - 0.3, z, s, 0, seed, 0.6 + 0.5 * bit(seed * 91)]);
  for (let k = 0; k < 90; k++) { const z = -120 - 130 * bit(k * 3.9); pine(-36 - 95 * bit(k * 7.9) + (z + 120) * 0.25, z, 13 + 11 * bit(k * 1.7), bit(k * 5.1)); }
  for (let k = 0; k < 60; k++) { const z = -150 - 150 * bit(k * 4.3); pine(56 + 120 * bit(k * 6.1) - (z + 150) * 0.3, z, 12 + 10 * bit(k * 2.1), bit(k * 9.1)); }
  for (let k = 0; k < 420; k++) { const z = -290 - 420 * bit(k * 2.9); pine((bit(k * 8.3) * 2 - 1) * (120 - z * 0.8), z, 13 + 9 * bit(k * 3.1), bit(k * 7.7)); }
  return { land, trees, box: [[-260, 0, -420], [260, 60, 40]] };
}

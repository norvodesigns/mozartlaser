// Engine 482 as the engraving draws it, at the size its narrow track gives it, with four coaches behind it, on a ledge in the
// mountains. x = 0 is the front of the smokebox and the engine looks towards +x; y is up from the rails; +z is the side towards
// the valley, and the side the engraving shows. The line is one long bend, so the country can go round past it for ever. Metres.

import { mesh, type Mesh } from './gl';
import { clamp, mix, smooth, type V3 } from './math';
import { Solid, type Paint } from './solid';

/** The bend: how far it is from its middle, which is on the valley's side. */
export const BEND = 170;
export const WHEEL = 0.56; // the driving wheels: how far from their middle to the rail
/** The four driving axles; the rods work on the third. The crank is so long. */
export const AXLES = [-2.55, -3.8, -5.05, -6.3], CRANK = 0.28, ROD = 1.02;
export const LAMP: V3 = [0.44, 2.74, 0];

// Kinds: 1 black paint, 2 bright steel, 3 the boiler's jacket, 4 the cab's side, 5 a coach, 6 a lit window, 7 snow on something, 8 wood,
// 9 the lamp's glass, 10 coal, 11 brass, 12 the number, 13 the ground, 14 the track, 15 a fir, 16 the inside of the cab.
const BLACK: Paint = [0.022, 0.024, 0.029, 1], STEEL: Paint = [0.40, 0.40, 0.42, 2], BAND: Paint = [0.15, 0.155, 0.17, 2], JACKET: Paint = [0.034, 0.041, 0.052, 3], BRASS: Paint = [0.62, 0.40, 0.13, 11], NUMBER: Paint = [0.6, 0.45, 0.2, 12], SNOW: Paint = [0.78, 0.82, 0.88, 7], OCHRE: Paint = [0.62, 0.34, 0.045, 5], GLASS: Paint = [1, 0.62, 0.28, 6], IRON: Paint = [0.055, 0.056, 0.062, 1];

/** What there is on both sides of the engine; the valley's side is built. */
function flank(): Solid {
  const b = new Solid();
  // cylinder and valve chest, their front covers bright-edged
  b.barrel([0, 0.60, 1.18], [[0, 0.11], [0.06, 0.11], [0.07, 0.07], [0.30, 0.06], [0.33, 0.02], [0.345, 0], [0.345, -1.24], [0.30, -1.3], [0, -1.3]], BLACK, 28); b.barrel([0, 0.60, 1.18], [[0.045, 0.14], [0.045, 0.10]], STEEL, 8);
  b.barrel([0, 1.09, 1.12], [[0, 0.09], [0.04, 0.09], [0.05, 0.06], [0.18, 0.05], [0.205, 0], [0.205, -1.36], [0.16, -1.42], [0, -1.42]], BLACK, 22); b.box([-0.62, 0.86, 1.05], [1.2, 0.9, 0.42], BLACK);
  b.barrel([0, 0.60, 1.18], [[0.352, -0.02], [0.352, -0.06]], STEEL, 28); b.barrel([0, 0.60, 1.18], [[0.352, -1.16], [0.352, -1.2]], STEEL, 28);
  // the box over it, the plate on that, and the walk along the boiler
  b.box([-0.16, 1.34, 1.16], [0.36, 0.40, 0.5], IRON); b.box([-0.5, 1.575, 1.14], [1.5, 0.04, 0.62], IRON); b.box([-3.0, 1.98, 1.04], [2.6, 0.04, 0.46], IRON); b.box([-5.6, 1.98, 1.04], [2.6, 0.04, 0.46], IRON); b.beam([-1.25, 1.58, 1.1], [-1.72, 1.98, 1.04], 0.44, 0.04, IRON);
  // the air tank under the walk with its cooling pipes, a pump's worth of piping, the hand rail
  b.barrel([0, 1.68, 1.16], [[0, -2.55], [0.16, -2.58], [0.21, -2.68], [0.21, -5.1], [0.16, -5.2], [0, -5.23]], BLACK, 18); for (let i = 0; i < 5; i++) b.beam([-3.0, 1.60 + i * 0.075, 1.40], [-5.6, 1.60 + i * 0.075, 1.40], 0.032, 0.032, IRON); for (const x of [-3.1, -4.3, -5.5]) b.box([x, 1.75, 1.41], [0.05, 0.46, 0.06], IRON);
  b.beam([-1.0, 2.52, 0.60], [-6.85, 2.60, 0.66], 0.045, 0.045, STEEL); for (const x of [-1.4, -2.7, -3.9, -5.1, -6.3]) b.beam([x, 2.36, 0.62], [x, 2.55, 0.63], 0.04, 0.04, STEEL, [1, 0, 0]);
  b.beam([-0.9, 2.40, 0.72], [-3.1, 2.22, 0.86], 0.07, 0.07, IRON); b.beam([-3.1, 2.22, 0.86], [-6.8, 2.14, 0.92], 0.07, 0.07, IRON);
  // the frame outside the wheels, the guide bars, the hangers of the valve gear
  b.box([-4.5, 0.66, 0.74], [5.9, 0.46, 0.07], BLACK); for (const x of AXLES) b.box([x, 0.52, 0.76], [0.36, 0.44, 0.1], IRON); b.box([-1.95, 0.76, 1.18], [1.3, 0.06, 0.12], STEEL); b.box([-1.95, 0.46, 1.18], [1.3, 0.05, 0.12], STEEL); b.box([-2.62, 0.92, 1.14], [0.12, 1.0, 0.30], BLACK); b.beam([-2.62, 1.5, 1.1], [-3.35, 1.02, 1.12], 0.1, 0.12, IRON);
  b.lathe([-3.35, 0.72, 1.14], [[0.05, 0], [0.09, 0.02], [0.09, 0.62], [0.05, 0.66]], IRON, 8);
  // the beam's end: a step, a lamp, a grab iron
  b.box([0.55, 0.835, 1.02], [0.9, 0.035, 0.62], IRON); for (const x of [0.72, 1.0]) b.beam([x, 0.8, 1.30], [x, 0.30, 1.30], 0.035, 0.05, IRON, [1, 0, 0]); b.box([0.86, 0.29, 1.27], [0.42, 0.035, 0.30], IRON); b.box([0.86, 0.56, 1.27], [0.40, 0.03, 0.22], IRON);
  b.beam([0.94, 0.98, 0.35], [0.94, 0.98, 1.36], 0.035, 0.035, STEEL); b.beam([0.94, 0.98, 1.36], [0.94, 0.66, 1.36], 0.035, 0.035, STEEL, [1, 0, 0]); b.beam([0.02, 1.42, 0.70], [0.92, 0.84, 0.50], 0.07, 0.07, IRON); b.barrel([1.02, 0.62, 0.92], [[0, 0.06], [0.09, 0.05], [0.10, 0], [0.10, -0.1]], STEEL, 14);
  // the cab's side with its two windows, and the steps under it
  const y0 = 1.28, y1 = 2.92, z = 1.34, wall = (x0: number, x1: number, a: number, c: number) => b.quad([x0, a, z], [x1, a, z], [x1, c, z], [x0, c, z], [...BLACK.slice(0, 3), 4] as unknown as Paint, [0, 0, 1]);
  wall(-9.1, -7.0, y0, 2.02); wall(-9.1, -7.0, 2.72, y1); for (const [a, c] of [[-9.1, -8.9], [-8.12, -7.95], [-7.2, -7.0]]) wall(a, c, 2.02, 2.72); b.quad([-8.9, 2.02, z - 0.06], [-7.2, 2.02, z - 0.06], [-7.2, 2.72, z - 0.06], [-8.9, 2.72, z - 0.06], [1, 0.55, 0.22, 16], [0, 0, 1]);
  b.box([-8.05, 2.0, z + 0.05], [1.9, 0.05, 0.12], IRON); for (const x of [-9.3, -9.0]) b.beam([x, 1.28, 1.25], [x, 0.4, 1.25], 0.035, 0.05, IRON, [1, 0, 0]); b.box([-9.15, 0.42, 1.24], [0.4, 0.035, 0.28], IRON); b.beam([-9.16, 1.3, 1.38], [-9.16, 2.6, 1.38], 0.03, 0.03, STEEL, [1, 0, 0]);
  b.quad([-7.0, 2.25, 0.86], [-7.0, 2.25, 1.24], [-7.0, 2.78, 1.24], [-7.0, 2.78, 0.95], [1, 0.55, 0.22, 16], [1, 0, 0]);
  return b;
}

/** A wheel or two under something that has bogies. */
const bogie = (b: Solid, x: number, r = 0.40) => {
  for (const s of [-1, 1]) { for (const d of [-0.72, 0.72]) { disc(b, x + d, r, s * 0.46, r, BLACK); b.box([x + d, r, s * 0.72], [0.26, 0.24, 0.16], IRON); } b.beam([x - 1.05, r + 0.2, s * 0.72], [x + 1.05, r + 0.2, s * 0.72], 0.1, 0.12, IRON); b.beam([x - 0.72, r + 0.02, s * 0.76], [x + 0.72, r + 0.02, s * 0.76], 0.05, 0.16, IRON); b.lathe([x, r - 0.06, s * 0.72], [[0.12, 0], [0.12, 0.32]], IRON, 8); }
};
/** A flat round thing standing in the plane of the wheels. */
const disc = (b: Solid, x: number, y: number, z: number, r: number, paint: Paint, thick = 0.09, sides = 24) => {
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * 2 * Math.PI, c = ((i + 1) / sides) * 2 * Math.PI, p = (t: number, q: number, w: number): V3 => [x + q * Math.cos(t), y + q * Math.sin(t), z + w];
    for (const s of [-1, 1]) { b.quad(p(a, r * 0.87, s * thick * 0.5), p(c, r * 0.87, s * thick * 0.5), p(c, r, s * thick * 0.5), p(a, r, s * thick * 0.5), STEEL, [0, 0, s]); b.quad(p(a, 0, s * thick * 0.3), p(c, 0, s * thick * 0.3), p(c, r * 0.87, s * thick * 0.3), p(a, r * 0.87, s * thick * 0.3), paint, [0, 0, s]); }
    b.quad(p(a, r, -thick / 2), p(c, r, -thick / 2), p(c, r, thick / 2), p(a, r, thick / 2), STEEL, [Math.cos((a + c) / 2), Math.sin((a + c) / 2), 0]);
  }
};

function engine(): Solid {
  const b = new Solid(), f = flank();
  b.add(f, [0, 0, 0]); b.add(f.mirrored(), [0, 0, 0]);
  const Y = 1.90;
  // smokebox, its door and bolts, boiler, bands
  b.barrel([0, Y, 0], [[0, 0.015], [0.72, 0.015], [0.80, 0], [0.80, -1.95]], BLACK, 40); b.barrel([0, Y, 0], [[0.815, -1.95], [0.83, -4.9], [0.93, -7.0]], JACKET, 40); for (const x of [-1.95, -3.05, -4.1, -5.15, -6.2]) { const r = x < -4.9 ? 0.83 + (-4.9 - x) * 0.048 : 0.82; b.barrel([0, Y, 0], [[r + 0.001, x + 0.03], [r + 0.010, x + 0.028], [r + 0.011, x - 0.028], [r + 0.001, x - 0.03]], BAND, 40); }
  b.barrel([0, Y, 0], [[0, 0.13], [0.20, 0.12], [0.34, 0.09], [0.40, 0.05], [0.42, 0.015]], BLACK, 36); b.barrel([0, Y, 0], [[0.435, 0.03], [0.445, 0.015]], STEEL, 36);
  for (let i = 0; i < 28; i++) { const a = ((i + 0.5) / 28) * 2 * Math.PI; b.box([0.03, Y + 0.745 * Math.cos(a), 0.745 * Math.sin(a)], [0.04, 0.045, 0.045], IRON); }
  for (let i = 0; i < 11; i++) { const a = (i / 11) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); b.beam([0.06, Y + 0.38 * c, 0.38 * s], [0.06, Y + 0.50 * c, 0.50 * s], 0.045, 0.05, STEEL, [1, 0, 0]); }
  b.quad([0.16, Y - 0.10, 0.19], [0.16, Y - 0.10, -0.19], [0.16, Y + 0.13, -0.19], [0.16, Y + 0.13, 0.19], NUMBER, [1, 0, 0]); b.box([0.14, Y + 0.015, 0], [0.03, 0.27, 0.42], BRASS);
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.5 + i * 0.075), c = a + Math.PI * 0.075; b.beam([0.08, Y + 0.60 * Math.sin(a) - 0, 0.60 * Math.cos(a) + 0], [0.08, Y + 0.60 * Math.sin(c), 0.60 * Math.cos(c)], 0.035, 0.035, STEEL, [1, 0, 0]); }
  // stack with its collar, two domes, the bell, the whistle
  b.lathe([-0.78, 2.62, 0], [[0.33, 0], [0.26, 0.10], [0.25, 0.70]], BLACK, 24); b.lathe([-0.78, 3.26, 0], [[0.25, 0], [0.37, 0.05], [0.37, 0.50], [0.385, 0.51], [0.385, 0.56], [0.28, 0.57], [0.26, 0.40], [0, 0.40]], BLACK, 28);
  b.lathe([-3.3, 2.62, 0], [[0.50, 0], [0.43, 0.08], [0.42, 0.46], [0.36, 0.60], [0.22, 0.68], [0, 0.70]], BLACK, 24); b.lathe([-6.05, 2.70, 0], [[0.42, 0], [0.35, 0.08], [0.34, 0.42], [0.28, 0.56], [0.15, 0.62], [0, 0.63]], BLACK, 24); b.lathe([-6.05, 3.3, 0], [[0.04, 0], [0.04, 0.10], [0.055, 0.11], [0.055, 0.26], [0, 0.30]], BRASS, 10);
  b.lathe([-2.15, 2.78, 0], [[0.17, 0], [0.13, 0.07], [0.10, 0.2], [0.05, 0.27], [0, 0.28]], BRASS, 16); for (const s of [-1, 1]) b.beam([-2.15, 2.68, s * 0.22], [-2.15, 3.02, s * 0.22], 0.05, 0.05, IRON, [1, 0, 0]); b.beam([-2.15, 3.04, -0.24], [-2.15, 3.04, 0.24], 0.05, 0.05, IRON);
  // the headlamp under its visor, and the number beside it
  b.barrel([0, LAMP[1], 0], [[0.205, 0.44], [0.215, 0.40], [0.205, 0.0], [0.12, -0.12], [0, -0.13]], BLACK, 24); b.barrel([0, LAMP[1], 0], [[0, 0.432], [0.185, 0.43]], [1, 0.9, 0.72, 9], 24); b.barrel([0, LAMP[1], 0], [[0.185, 0.45], [0.215, 0.452], [0.217, 0.42]], BRASS, 24);
  for (let i = 0; i < 8; i++) { const a = -1.3 + (i * 2.6) / 8, c = a + 2.6 / 8, p = (t: number, x: number, r: number): V3 => [x, LAMP[1] + r * Math.cos(t), r * Math.sin(t)]; b.quad(p(a, 0.42, 0.225), p(c, 0.42, 0.225), p(c, 0.62, 0.235), p(a, 0.62, 0.235), BLACK, [0, Math.cos(a), Math.sin(a)]); }
  b.box([0.2, 2.50, 0], [0.62, 0.05, 0.42], IRON); b.box([0.02, 2.72, 0.33], [0.05, 0.20, 0.34], BLACK); b.quad([0.05, 2.63, 0.49], [0.05, 2.63, 0.17], [0.05, 2.81, 0.17], [0.05, 2.81, 0.49], NUMBER, [1, 0, 0]);
  // the saddle, the beam, the deck, the coupler, the cowcatcher
  b.box([-0.62, 0.98, 0], [1.15, 0.62, 1.7], BLACK); b.box([0.86, 0.70, 0], [0.24, 0.26, 2.7], IRON); b.box([0.40, 0.835, 0], [0.95, 0.03, 1.5], IRON); b.box([1.2, 0.60, 0], [0.5, 0.2, 0.2], IRON); b.box([1.45, 0.60, 0.03], [0.2, 0.28, 0.27], IRON);
  const foot = (t: number): V3 => [1.02 + 0.62 * Math.pow(1 - t * t, 0.7), 0.13, t * 1.08]; // t from one side to the other
  for (let i = -9; i <= 9; i++) { const t = i / 9; b.beam([1.0, 0.60, t * 1.12], foot(t), 0.05, 0.07, IRON, [1, 0, 0]); if (i < 9) { b.beam(foot(t), foot((i + 1) / 9), 0.07, 0.11, IRON); const m = (u: number): V3 => { const q = foot(u); return [mix(1.0, q[0], 0.55), 0.35, q[2]]; }; b.beam(m(t), m((i + 1) / 9), 0.03, 0.05, IRON); } }
  // under the boiler and the cab
  b.box([-5.9, 0.95, 0], [2.4, 0.9, 1.1], BLACK); disc(b, -0.15, 0.36, 0.46, 0.36, BLACK); disc(b, -0.15, 0.36, -0.46, 0.36, BLACK); for (const s of [-1, 1]) disc(b, -7.75, 0.42, s * 0.46, 0.42, BLACK);
  b.quad([-7.0, 1.28, -1.34], [-7.0, 1.28, 1.34], [-7.0, 2.92, 1.34], [-7.0, 2.92, -1.34], BLACK, [1, 0, 0]); b.box([-8.05, 1.24, 0], [2.2, 0.1, 2.7], BLACK);
  b.sheet(10, 1, (i, j) => { const t = i / 10 - 0.5; return [j ? -9.45 : -6.85, 2.90 + 0.56 * (1 - 4 * t * t) ** 0.8, t * 2.95]; }, IRON, -1); b.box([-8.1, 3.44, 0], [1.1, 0.12, 0.8], IRON);
  for (let i = 0; i < 10; i++) { const p = (k: number): V3 => { const t = k / 10 - 0.5; return [-6.99, 2.90 + 0.56 * (1 - 4 * t * t) ** 0.8, t * 2.68]; }; b.tri([-6.99, 2.88, 0], p(i + 1), p(i), BLACK); }
  // the tender
  b.box([-13.2, 0.88, 0], [7.0, 0.22, 2.2], IRON); b.box([-13.25, 1.62, 0], [6.6, 1.28, 2.5], BLACK); b.box([-12.2, 2.46, 0], [4.3, 0.42, 2.5], BLACK); b.box([-12.2, 2.68, 0], [4.4, 0.05, 2.62], IRON);
  b.sheet(8, 5, (i, j) => [-10.2 - i * 0.5, 2.6 + 0.42 * Math.sin((Math.PI * i) / 8) * Math.sin((Math.PI * j) / 5) + 0.07 * Math.sin(i * 7 + j * 5), -1.1 + j * 0.44], [0.018, 0.018, 0.021, 10], -1); for (const s of [-1, 1]) b.quad([-14.4, 1.42, s * 1.26], [-12.5, 1.42, s * 1.26], [-12.5, 1.86, s * 1.26], [-14.4, 1.86, s * 1.26], [0.7, 0.62, 0.45, 12], [0, 0, s]);
  bogie(b, -11.4); bogie(b, -15.0);
  return b;
}

/** One coach, its middle over the origin. */
function coach(): Solid {
  const b = new Solid(), L = 12.0, side = new Solid(), z = 1.24, q = (x0: number, x1: number, y0: number, y1: number, p: Paint, d = 0) => side.quad([x0, y0, z - d], [x1, y0, z - d], [x1, y1, z - d], [x0, y1, z - d], p, [0, 0, 1]);
  q(-L / 2, L / 2, 1.0, 1.86, OCHRE); q(-L / 2, L / 2, 2.72, 3.0, OCHRE); q(-L / 2, L / 2, 2.62, 2.72, OCHRE);
  const n = 11, p = L / n;
  for (let i = 0; i < n; i++) { const x = -L / 2 + i * p; q(x, x + 0.17, 1.86, 2.62, OCHRE); q(x + 0.17, x + p - 0.17, 1.86, 2.62, GLASS, 0.05); q(x + p - 0.17, x + p, 1.86, 2.62, OCHRE); side.box([x + p / 2, 1.85, z + 0.02], [p, 0.05, 0.06], [0.05, 0.03, 0.02, 1]); }
  side.beam([-L / 2, 1.12, z + 0.01], [L / 2, 1.12, z + 0.01], 0.02, 0.05, BLACK); side.beam([-L / 2, 2.74, z + 0.01], [L / 2, 2.74, z + 0.01], 0.02, 0.04, BLACK); side.beam([-L / 2, 0.92, 1.0], [L / 2, 0.92, 1.0], 0.2, 0.2, IRON);
  b.add(side, [0, 0, 0]); b.add(side.mirrored(), [0, 0, 0]); b.box([0, 0.97, 0], [L + 1.3, 0.1, 2.3], IRON);
  for (const s of [-1, 1]) { b.quad([s * L / 2, 1.0, -z], [s * L / 2, 1.0, z], [s * L / 2, 3.0, z], [s * L / 2, 3.0, -z], OCHRE, [s, 0, 0]); b.quad([s * (L / 2 + 0.01), 1.9, -0.32], [s * (L / 2 + 0.01), 1.9, 0.32], [s * (L / 2 + 0.01), 2.7, 0.32], [s * (L / 2 + 0.01), 2.7, -0.32], GLASS, [s, 0, 0]); for (const k of [-1, 1]) { b.beam([s * (L / 2 + 0.6), 1.0, k * 1.1], [s * (L / 2 + 0.6), 3.0, k * 1.1], 0.05, 0.05, IRON, [1, 0, 0]); b.beam([s * (L / 2 + 0.62), 1.75, k * 1.1], [s * (L / 2 + 0.62), 1.75, k * 0.35], 0.04, 0.05, IRON); } }
  // the roof under its snow, with a raised middle that has little windows of its own
  b.sheet(8, 1, (i, j) => { const t = i / 8 - 0.5; return [(j ? -1 : 1) * (L / 2 + 0.75), 3.0 + 0.36 * (1 - 4 * t * t) ** 0.7, t * 2.62]; }, SNOW, -1); b.box([0, 3.46, 0], [L - 0.6, 0.26, 1.1], OCHRE); b.sheet(6, 1, (i, j) => { const t = i / 6 - 0.5; return [(j ? -1 : 1) * (L / 2 - 0.1), 3.60 + 0.14 * (1 - 4 * t * t) ** 0.7, t * 1.34]; }, SNOW, -1);
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const x = -L / 2 + (i + 0.5) * p; b.quad([x - 0.34, 3.40, s * 0.56], [x + 0.34, 3.40, s * 0.56], [x + 0.34, 3.55, s * 0.56], [x - 0.34, 3.55, s * 0.56], GLASS, [0, 0, s]); }
  bogie(b, 4.1); bogie(b, -4.1);
  return b;
}

/** How high the country lies: `r` how far from the middle of the bend, `a` how far round. */
export const land = (r: number, a: number): number => {
  const d = r - BEND, n = 0.5 * Math.sin(a * 23 + Math.sin(a * 9)) + 0.3 * Math.sin(a * 57 + d * 0.11) + 0.2 * Math.sin(a * 131 - d * 0.23);
  if (d > 0) { const u = Math.max(0, d - 3.6); return -0.35 * smooth(1.2, 2.2, d) + 0.35 * smooth(2.2, 4, d) + u * (0.62 + 0.16 * n) + 1.7 * smooth(0, 6, u) * (1 + n) * 0.5 - 0.0012 * u * u; }
  const u = Math.max(0, -d - 3.2); return -0.35 * smooth(1.2, 2.4, -d) - 23 * smooth(0, 1, clamp(u / 46)) * (1 + 0.08 * n) + 1.2 * n * smooth(2, 12, u) + 7 * smooth(74, 112, u) + 26 * smooth(86, 168, u);
};
/** From how far out and how far round to where it is, the train at rest. */
export const round = (r: number, a: number, y: number): V3 => [r * Math.sin(a), y, BEND - r * Math.cos(a)];

export type Loco = { engine: Mesh; coaches: Mesh; ground: Mesh; firs: Mesh; woods: Mesh; wheels: Mesh; side: Mesh; main: Mesh; cross: Mesh };
export function train(gl: WebGL2RenderingContext): Loco {
  const c = new Solid(), one = coach();
  for (let i = 0; i < 4; i++) { const a = -(17.6 + 6.6 + i * 13.5) / BEND, [x, , z] = round(BEND, a, 0); c.add(one, [x, 0, z], -a); }
  // the ground, closer set beside the line
  const g = new Solid(), N = 300, across = [-172, -140, -112, -88, -72, -60, -50, -42, -35, -28, -22, -17, -13, -10, -7.5, -5.5, -4.2, -3.2, -2.4, -1.7, -1.2, 1.2, 1.7, 2.4, 3.6, 4.6, 6, 8, 10.5, 14, 18, 23, 29, 36, 44, 54, 66, 80, 96, 116, 140];
  g.sheet(N, across.length - 1, (i, j) => { const a = ((i % N) / N) * 2 * Math.PI, r = Math.max(2, BEND + across[j]); return round(r, a, Math.abs(across[j]) < 1.3 ? -0.17 : land(r, a) - 0.17); }, [0.8, 0.84, 0.9, 13], 1);
  g.sheet(N, 1, (i, j) => round(BEND + (j ? 1.15 : -1.15), ((i % N) / N) * 2 * Math.PI, -0.13), [0.2, 0.2, 0.2, 14], 1);
  const RAIL = 0.914 / 2 + 0.032;
  for (const s of [-1, 1]) for (const [w, y0, y1] of [[0.032, -0.02, 0], [0.018, -0.13, -0.02]]) for (let i = 0; i < 600; i++) {
    const a = (i / 600) * 2 * Math.PI, d = ((i + 1) / 600) * 2 * Math.PI, r = BEND + s * RAIL; g.quad(round(r + w, a, y1), round(r + w, d, y1), round(r - w, d, y1), round(r - w, a, y1), STEEL, [0, 1, 0]);
    for (const k of [-1, 1]) g.quad(round(r + k * w, a, y0), round(r + k * w, d, y0), round(r + k * w, d, y1), round(r + k * w, a, y1), [0.12, 0.085, 0.07, 1]);
  }
  // telegraph poles beside the line, and rocks
  const seed = (() => { let q = 57; return () => ((q = (q * 16807) % 2147483647) / 2147483647); })();
  for (let i = 0; i < 32; i++) { const a = ((i + 0.55) / 32) * 2 * Math.PI, r = BEND + 4.6, y = land(r, a), p = round(r, a, y - 0.3), t: V3 = [p[0], y + 6.2, p[2]]; g.beam(p, t, 0.2, 0.2, [0.075, 0.055, 0.042, 8], [1, 0, 0]); g.beam(round(r - 0.8, a, y + 5.8), round(r + 0.8, a, y + 5.8), 0.09, 0.11, [0.075, 0.055, 0.042, 8]); }
  // firs: near the line with every bough, further off only their shape. The fraction beside the kind is how far out on a bough it is.
  const fir = (skirts: [y: number, r: number, h: number][], n: number, jag: number) => {
    const f = new Solid(), P = (y: number, r: number, i: number): V3 => { const j = ((i % n) + n) % n, h = (k: number) => Math.abs(Math.sin(j * 91.7 + y * 53.1 + k) * 4375.5) % 1, t = ((j + (h(1) - 0.5) * 0.7) / n) * 2 * Math.PI, q = r * (0.86 + 0.28 * h(2)); return [q * Math.cos(t), y + r * 0.10 * (h(3) - 0.5), q * Math.sin(t)]; }, green = (t: number): Paint => [0.028, 0.045, 0.036, 15 + t];
    f.lathe([0, -0.4, 0], [[0.024, 0], [0.014, 1.0]], [0.05, 0.037, 0.030, 8], 5);
    for (const [y, r, h] of skirts) f.shell(n, [[(i) => P(y + h, 0.004, i), green(-0.3)], [(i) => P(y + h * 0.38, r * (i % 2 ? 0.5 : 0.42), i), green(-0.05)], [(i) => P(y + (i % 2 ? 0.012 : -0.022), r * (i % 2 ? 1 - jag : 1), i), green(0.42)]]);
    return f;
  };
  const near: number[] = [], away: number[] = [];
  for (let i = 0; i < 1500; i++) {
    const a = seed() * 2 * Math.PI, up = seed() < 0.66, d = up ? 7 + 125 * Math.pow(seed(), 1.4) : -(28 + 130 * seed()), r = BEND + d; if (r < 14 || (d < -46 && d > -76)) continue;
    const [x, y, z] = round(r, a, land(r, a) - 0.3); (Math.abs(d) < 24 ? near : away).push(x, y, z, 5 + 8 * seed());
  }
  const fine = fir([[0.08, 0.30, 0.30], [0.20, 0.27, 0.29], [0.32, 0.235, 0.27], [0.44, 0.195, 0.25], [0.55, 0.155, 0.23], [0.66, 0.115, 0.21], [0.77, 0.075, 0.23]], 18, 0.34), rough = fir([[0.08, 0.29, 0.42], [0.34, 0.225, 0.36], [0.62, 0.14, 0.38]], 8, 0.25);
  // what turns: a driving wheel with its crank and weight on the valley's side, and the rods
  const w = new Solid(), wheels: number[] = []; disc(w, 0, 0, -0.52, WHEEL, BLACK, 0.12, 28); w.box([CRANK / 2, 0, 0], [CRANK + 0.22, 0.2, 0.1], IRON); for (let i = 0; i < 9; i++) { const t = Math.PI * (0.62 + (i * 0.76) / 9), e = Math.PI * (0.62 + ((i + 1) * 0.76) / 9), P = (q: number, r: number, z: number): V3 => [r * Math.cos(q), r * Math.sin(q), z]; w.quad(P(t, 0.1, 0.05), P(e, 0.1, 0.05), P(e, 0.45, 0.05), P(t, 0.45, 0.05), IRON, [0, 0, 1]); w.quad(P(t, 0.45, -0.05), P(e, 0.45, -0.05), P(e, 0.45, 0.05), P(t, 0.45, 0.05), IRON); }
  for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; w.box([0.33 * Math.cos(t), 0.33 * Math.sin(t), -0.47], [0.16, 0.16, 0.05], [0.012, 0.012, 0.014, 1]); }
  for (const s of [1, -1]) for (const x of AXLES) wheels.push(x, WHEEL, s, 0);
  const side = new Solid(), main = new Solid(), cross = new Solid(), pin = (b: Solid, x: number) => { for (let i = 0; i < 12; i++) { const t = (i / 12) * 2 * Math.PI, e = ((i + 1) / 12) * 2 * Math.PI, P = (q: number, r: number, z: number): V3 => [x + r * Math.cos(q), r * Math.sin(q), z]; b.quad(P(t, 0, 0.06), P(e, 0, 0.06), P(e, 0.115, 0.05), P(t, 0.115, 0.05), STEEL, [0, 0, 1]); b.quad(P(t, 0.115, -0.05), P(e, 0.115, -0.05), P(e, 0.115, 0.05), P(t, 0.115, 0.05), STEEL); } };
  side.beam([AXLES[3], 0, 0], [AXLES[0], 0, 0], 0.05, 0.10, STEEL); for (const x of AXLES) pin(side, x);
  main.beam([0, 0, 0], [1, 0, 0], 0.055, 0.12, STEEL); pin(main, 0); cross.box([0, 0, 0], [0.34, 0.26, 0.2], IRON); cross.beam([0.1, 0, 0], [1.45, 0, 0], 0.07, 0.07, STEEL);
  return { engine: engine().mesh(gl), coaches: c.mesh(gl), ground: g.mesh(gl), firs: fine.mesh(gl, near), woods: rough.mesh(gl, away), wheels: w.mesh(gl, wheels), side: side.mesh(gl), main: main.mesh(gl), cross: cross.mesh(gl) };
}
/** Squares that stand for flakes or puffs, `n` of them. */
export const many = (gl: WebGL2RenderingContext, n: number, dynamic = false): Mesh => mesh(gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])], [1, 4, new Float32Array(Array.from({ length: n * 4 }, (_, i) => (Math.sin(i * 78.233 + 1.7) * 43758.5453) % 1)), 1], [2, 4, new Float32Array(n * 4), 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), n, dynamic);

/** The number, as it stands on the plates: raised figures on a dark ground. */
export function number(): HTMLCanvasElement {
  const c = document.createElement('canvas'), x = c.getContext('2d') as CanvasRenderingContext2D;
  c.width = 256; c.height = 128; x.fillStyle = '#0c0d10'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#f3e2b4'; x.font = '700 118px "Cormorant Garamond", Georgia, "Times New Roman", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.save(); x.translate(128, 68); x.scale(1.12, 1); x.fillText('482', 0, 0); x.restore();
  return c;
}

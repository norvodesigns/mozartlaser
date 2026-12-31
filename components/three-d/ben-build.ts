// Big Ben's tower with every storey as wide and as high as the engraving has it, and as much of London as can be seen from
// beside it. The tower's middle is the origin, y up from the street, the face with the larger dial looks towards +z. Metres.
// The river is on the side of -x, the palace runs away from the tower towards -z.

import type { Mesh } from './gl';
import { lampMesh, type Lamp } from './lamps';
import { mix, smooth, type V3 } from './math';
import { Solid, type Paint } from './solid';

// What it is made of. Kinds: 1 plain stone, 2 the shaft, 3 the storey under the dials, 4 the piers beside them, 5 the belfry,
// 6 iron roof, 7 the lantern, 8 gilding, 9 the ground, 10 other walls, 11 other roofs, 12 a dial, 13 the river, 14 leaves, 15 the palace.
const S: V3 = [0.60, 0.445, 0.30], IRON: Paint = [0.115, 0.125, 0.125, 6], GOLD: Paint = [0.72, 0.41, 0.10, 8];
const stone = (kind: number): Paint => [...S, kind];

/** One side of the tower, looking towards +z. It is put up four times. */
function side(): Solid {
  const b = new Solid(), P1 = stone(1);
  // the shaft, its corners standing out
  b.quad([-3.75, 0, 5.28], [3.75, 0, 5.28], [3.75, 47.9, 5.28], [-3.75, 47.9, 5.28], stone(2));
  for (const x of [-4.68, 4.68]) b.box([x, 23.9, 4.68], [1.86, 47.8, 1.86], stone(2));
  for (let y = 41.55; y > 5; y -= 8.1) b.beam([-5.85, y, 5.4], [5.85, y, 5.4], 0.62, 0.42, P1);
  // the storey under the dials comes out over it on corbels
  b.quad([-6.1, 47.75, 5.3], [6.1, 47.75, 5.3], [6.1, 48.45, 6.1], [-6.1, 48.45, 6.1], P1); b.beam([-6.35, 48.62, 6.12], [6.35, 48.62, 6.12], 0.5, 0.36, P1);
  b.quad([-6.05, 48.7, 6.05], [6.05, 48.7, 6.05], [6.05, 51.0, 6.05], [-6.05, 51.0, 6.05], stone(3)); b.beam([-6.75, 51.08, 6.3], [6.75, 51.08, 6.3], 0.66, 0.34, P1);
  for (let i = 0; i < 8; i++) b.box([-3.85 + i * 1.1, 49.7, 6.14], [0.2, 2.1, 0.22], P1);
  // the dial in its frame
  b.quad([-4.1, 51.2, 6.2], [4.1, 51.2, 6.2], [4.1, 59.3, 6.2], [-4.1, 59.3, 6.2], [0.42, 0.33, 0.19, 12]);
  for (const x of [-4.0, 4.0]) { b.beam([x, 51.2, 6.34], [x, 58.95, 6.34], 0.17, 0.3, GOLD, [0, 0, 1]); b.beam([x * 1.052, 51.2, 6.45], [x * 1.052, 59.2, 6.45], 0.2, 0.2, P1, [0, 0, 1]); }
  for (const y of [51.35, 58.85]) b.beam([-4, y, 6.34], [4, y, 6.34], 0.3, 0.17, GOLD);
  for (const x of [-5.42, 5.42]) b.box([x, 55.1, 5.42], [2.42, 7.9, 2.42], stone(4));
  b.beam([-7.0, 59.42, 6.5], [7.0, 59.42, 6.5], 1.0, 0.5, P1); b.beam([-7.1, 59.78, 6.62], [7.1, 59.78, 6.62], 0.96, 0.2, P1); b.beam([-4.1, 59.12, 6.44], [4.1, 59.12, 6.44], 0.4, 0.14, GOLD);
  b.beam([6.6, 59.5, 6.6], [7.65, 59.75, 7.65], 0.26, 0.3, P1);                                              // a spout at each corner
  // the belfry, and the cresting above it
  b.quad([-5.9, 59.8, 5.85], [5.9, 59.8, 5.85], [5.9, 63.1, 5.85], [-5.9, 63.1, 5.85], stone(5));
  for (let i = 0; i <= 9; i++) b.box([-5.22 + i * 1.16, 61.4, 5.95], [0.2, 3.1, 0.2], P1);
  b.beam([-6.2, 63.2, 5.98], [6.2, 63.2, 5.98], 0.5, 0.3, P1);
  for (let i = 0; i < 16; i++) b.box([-5.6 + i * 0.747, 63.66, 6.05], [0.38, 0.62, 0.14], P1, 0.35);
  const spike = (x: number, y: number, z: number, w: number, h: number, metal = false) => { b.box([x, y + h * 0.2, z], [w, h * 0.4, w], P1); b.box([x, y + h * 0.7, z], [w * 1.15, h * 0.6, w * 1.15], metal ? IRON : P1, 0.04); b.beam([x, y + h * 0.98, z], [x, y + h * 1.12, z], 0.05, 0.05, GOLD, [0, 0, 1]); };
  spike(6.55, 59.9, 6.55, 0.95, 4.6); spike(4.25, 59.9, 6.75, 0.6, 3.3); spike(-4.25, 59.9, 6.75, 0.6, 3.3);
  b.beam([5.7, 63.2, 5.7], [5.7, 68.4, 5.7], 0.1, 0.1, GOLD, [0, 0, 1]); b.beam([5.15, 67.2, 5.7], [6.25, 67.2, 5.7], 0.1, 0.12, GOLD);
  // the first roof, with its dormers
  const roof = (r0: number, y0: number, r1: number, y1: number) => b.quad([-r0, y0, r0], [r0, y0, r0], [r1, y1, r1], [-r1, y1, r1], IRON);
  roof(5.75, 63.3, 4.45, 66.5); roof(4.45, 66.5, 3.3, 70.4);
  for (const [r0, y0, r1, y1] of [[5.75, 63.3, 4.45, 66.5], [4.45, 66.5, 3.3, 70.4]]) b.beam([r0, y0 + 0.05, r0], [r1, y1 + 0.05, r1], 0.2, 0.2, GOLD);
  const dormer = (x: number, y: number, z: number, w: number, h: number) => {
    b.box([x, y + h / 2, z - 0.7], [w, h, 1.4], stone(5)); const a: V3 = [x - w * 0.62, y + h, z + 0.05], c: V3 = [x + w * 0.62, y + h, z + 0.05], t: V3 = [x, y + h + w * 0.95, z + 0.05], k = (v: V3): V3 => [v[0], v[1], v[2] - 1.6];
    b.tri(a, c, t, P1); b.quad(a, t, k(t), k(a), IRON); b.quad(t, c, k(c), k(t), IRON); b.beam([x, t[1], z], [x, t[1] + 0.5, z], 0.07, 0.07, GOLD, [0, 0, 1]);
  };
  for (const x of [-2.9, 0, 2.9]) dormer(x, 64.1, 5.72, 0.95, 1.0);
  for (const x of [-1.45, 1.45]) dormer(x, 67.0, 4.62, 0.8, 0.85);
  // the lantern
  b.beam([-3.6, 70.55, 3.35], [3.6, 70.55, 3.35], 0.5, 0.34, P1); b.beam([-3.55, 70.95, 3.5], [3.55, 70.95, 3.5], 0.1, 0.5, GOLD);
  b.quad([-2.75, 70.7, 2.75], [2.75, 70.7, 2.75], [2.75, 75.7, 2.75], [-2.75, 75.7, 2.75], stone(7));
  for (let i = 0; i < 7; i++) b.box([-2.94 + i * 0.98, 73.2, 3.02], [0.2, 5.1, 0.22], P1);
  b.beam([-3.4, 75.86, 3.1], [3.4, 75.86, 3.1], 0.66, 0.34, P1); b.beam([-3.35, 76.24, 3.28], [3.35, 76.24, 3.28], 0.08, 0.42, GOLD);
  spike(3.2, 75.9, 3.2, 0.42, 2.4, true); b.beam([3.2, 78.2, 3.2], [3.2, 80.3, 3.2], 0.07, 0.07, GOLD, [0, 0, 1]); b.beam([2.85, 79.6, 3.2], [3.55, 79.6, 3.2], 0.07, 0.08, GOLD);
  // the spire
  const up: [number, number][] = [[2.55, 76.1], [1.78, 79.3], [1.08, 83.2], [0.55, 86.8], [0.3, 88.9]];
  for (let i = 1; i < up.length; i++) { roof(...up[i - 1], ...up[i]); const [r0, y0] = up[i - 1], [r1, y1] = up[i]; b.beam([r0, y0, r0], [r1, y1, r1], 0.13, 0.13, GOLD); }
  for (const [x, y, r] of [[-0.85, 78.2, 2.06], [0.85, 78.2, 2.06], [0, 80.4, 1.62], [0.45, 82.2, 1.28], [-0.3, 84.2, 0.95]]) { b.box([x, y, r], [0.34, 0.5, 0.3], IRON); b.box([x, y + 0.42, r], [0.42, 0.36, 0.34], GOLD, 0.05); }
  return b;
}

/** The tower alone. */
export function bigBen(): Solid {
  const t = new Solid(), one = side();
  for (let k = 0; k < 4; k++) t.add(one, [0, 0, 0], (k * Math.PI) / 2);
  // the crown on the spire, and the cross
  t.box([0, 89.3, 0], [0.6, 0.9, 0.6], GOLD); t.box([0, 90.1, 0], [0.75, 0.9, 0.75], GOLD, 2.1); t.box([0, 91.0, 0], [1.6, 0.9, 1.6], GOLD, 0.12);
  t.beam([0, 91.2, 0], [0, 95.9, 0], 0.12, 0.12, GOLD, [0, 0, 1]);
  for (const [y, r] of [[92.4, 1.15], [94.1, 0.75]]) for (const [x, z] of [[1, 0], [0, 1]]) { t.beam([-r * x, y + 0.25, -r * z], [r * x, y + 0.25, r * z], 0.08, 0.1, GOLD); for (const s of [-1, 1]) t.box([s * r * x, y + 0.25, s * r * z], [0.24, 0.3, 0.24], GOLD); }
  return t;
}

export function london(gl: WebGL2RenderingContext): { tower: Mesh; town: Mesh; lamps: Mesh } {
  const t = bigBen(), b = new Solid(), lamps: Lamp[] = [];
  const seed = (() => { let a = 77; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })(), wall = (v: number): Paint => [0.30 * v, 0.265 * v, 0.225 * v, 10], ROOF: Paint = [0.085, 0.085, 0.095, 11], TREE: Paint = [0.040, 0.062, 0.026, 14], PALACE: Paint = [0.47, 0.355, 0.24, 15];
  // the ground, and the river with its two walls
  b.quad([-42, 0, 2600], [2600, 0, 2600], [2600, 0, -2600], [-42, 0, -2600], [0.12, 0.12, 0.12, 9], [0, 1, 0]); b.quad([-2600, 0, 2600], [-292, 0, 2600], [-292, 0, -2600], [-2600, 0, -2600], [0.12, 0.12, 0.12, 9], [0, 1, 0]);
  b.quad([-296, -3, 2600], [-40, -3, 2600], [-40, -3, -2600], [-296, -3, -2600], [0.05, 0.06, 0.06, 13], [0, 1, 0]); b.box([-41, -2, 0], [2, 5.4, 5200], [0.34, 0.31, 0.27, 1]); b.box([-293, -2, 0], [2, 5.4, 5200], [0.34, 0.31, 0.27, 1]);
  // the palace beside the river
  const range = (x0: number, x1: number, z0: number, z1: number, h: number) => {
    b.box([(x0 + x1) / 2, h / 2, (z0 + z1) / 2], [x1 - x0, h, z1 - z0], PALACE); const along = Math.abs(z1 - z0) > x1 - x0, m = along ? (x0 + x1) / 2 : (z0 + z1) / 2, e = 0.8;
    if (along) { b.quad([x0 + e, h, z1 - e], [x0 + e, h, z0 + e], [m, h + 5, z0 + 4], [m, h + 5, z1 - 4], ROOF).quad([x1 - e, h, z0 + e], [x1 - e, h, z1 - e], [m, h + 5, z1 - 4], [m, h + 5, z0 + 4], ROOF); for (let z = z0; z <= z1; z += 11) for (const x of [x0, x1]) { b.box([x, h + 1, z], [1.3, 6, 1.3], PALACE); b.box([x, h + 5.4, z], [1.5, 2.8, 1.5], PALACE, 0.05); } }
    else { b.quad([x0 + e, h, z1 - e], [x1 - e, h, z1 - e], [x1 - 4, h + 5, m], [x0 + 4, h + 5, m], ROOF).quad([x1 - e, h, z0 + e], [x0 + e, h, z0 + e], [x0 + 4, h + 5, m], [x1 - 4, h + 5, m], ROOF); }
  };
  range(-37, -22, -262, -12, 21); range(-22, 6, -30, -14, 20); range(6, 24, -250, -74, 18); range(-22, 6, -140, -120, 22); range(-22, 24, -262, -246, 21); range(8, 60, -74, -50, 19);
  const spire = (x: number, z: number, w: number, h: number, top: number) => { b.box([x, h / 2, z], [w, h, w], PALACE); b.box([x, h + top / 2, z], [w * 0.8, top, w * 0.8], PALACE, 0.04); for (const i of [-1, 1]) for (const j of [-1, 1]) { b.box([x + i * w * 0.46, h + 1, z + j * w * 0.46], [w * 0.16, h * 0.1 + 4, w * 0.16], PALACE); b.box([x + i * w * 0.46, h * 1.05 + 6, z + j * w * 0.46], [w * 0.18, 6, w * 0.18], PALACE, 0.04); } };
  spire(-8, -130, 15, 44, 40); b.box([4, 48, -262], [22, 96, 22], PALACE); for (const i of [-1, 1]) for (const j of [-1, 1]) { b.box([4 + i * 11, 51, -262 + j * 11], [4.4, 102, 4.4], PALACE); b.box([4 + i * 11, 105, -262 + j * 11], [4.6, 8, 4.6], PALACE, 0.05); } b.beam([4, 96, -262], [4, 121, -262], 0.4, 0.4, ROOF, [0, 0, 1]);
  spire(-30, -14, 7, 32, 8); spire(-30, -258, 7, 32, 8);
  // the bridge, its lamps, and the wheel on the far bank
  b.box([-168, 6.6, 46], [262, 1.6, 25], [0.16, 0.20, 0.16, 1]); for (const z of [33.8, 58.2]) b.box([-168, 8.2, z], [262, 1.5, 0.5], [0.14, 0.22, 0.16, 1]);
  for (let i = 0; i < 6; i++) { const x = -78 - i * 36; b.box([x, 1, 46], [4, 11, 29], [0.36, 0.33, 0.29, 1]); }
  for (let i = 0; i < 7; i++) for (let k = 0; k < 8; k++) { const x0 = -60 - i * 36 + 16 - k * 4, y = (q: number) => 0.5 + 5.3 * Math.sqrt(Math.max(0, 1 - ((q + 60 + i * 36) / 17) ** 2)); for (const z of [33.6, 58.4]) b.quad([x0 - 4, y(x0 - 4), z], [x0, y(x0), z], [x0, 6, z], [x0 - 4, 6, z], [0.14, 0.20, 0.15, 1], [0, 0, z > 46 ? 1 : -1]); }
  for (let x = -44; x > -296; x -= 21) for (const z of [34.2, 57.8]) { b.beam([x, 8.8, z], [x, 13.2, z], 0.22, 0.22, ROOF, [0, 0, 1]); lamps.push([[x, 13.6, z], 1.1, [1, 0.66, 0.34], 0.3 + 0.25 * seed()]); }
  const W: V3 = [-345, 71, 330], turn = (a: number, r: number): V3 => [W[0] + r * Math.cos(a) * 0.25, W[1] + r * Math.sin(a), W[2] + r * Math.cos(a) * 0.968], RIM: Paint = [0.52, 0.54, 0.58, 1];
  for (let i = 0; i < 48; i++) { const a = (i / 48) * 2 * Math.PI, c = ((i + 1) / 48) * 2 * Math.PI; b.beam(turn(a, 60), turn(c, 60), 1.1, 1.1, RIM); b.beam(turn(a, 56.5), turn(c, 56.5), 0.6, 0.6, RIM); if (i % 3 === 0) b.beam(turn(a, 60), turn(a, 3), 0.28, 0.28, RIM); lamps.push([turn(a, 61), 1.5, i % 2 ? [0.95, 0.20, 0.30] : [0.85, 0.24, 0.42], 0.42 + 0.2 * seed()]); if (i % 3 === 1) b.box(turn(a, 63.6), [3.2, 3.2, 3.2], [0.5, 0.53, 0.58, 1]); }
  for (const s of [-1, 1]) b.beam([W[0] - 3, W[1], W[2]], [W[0] - 34, 0, W[2] + s * 24], 2.2, 2.2, RIM); b.box(W, [9, 4, 4], RIM);
  // streets of houses, thinner and lower with distance, and trees along the water and on the square
  const free = (x: number, z: number, r: number) => (x > -40 && x < 78 && z > -285 && z < 78) || (x < 0 && x > -305 - r) || Math.hypot(x, z) < 118 || (z > 26 && z < 66 && x < 400) || Math.hypot(x - W[0], z - W[2]) < 74;
  for (let i = 0; i < 760; i++) {
    const a = seed() * 2 * Math.PI, d = 118 + 1500 * Math.pow(seed(), 1.5), x = Math.round((d * Math.sin(a)) / 46) * 46 + 8 * seed(), z = Math.round((d * Math.cos(a)) / 40) * 40 + 6 * seed(), w = 26 + 14 * seed(), l = 22 + 12 * seed(), tall = d > 420 && seed() < 0.10 && !(x < -200 && z > 100);
    if (free(x, z, w) && free(x - w / 2, z, w)) continue; if (free(x, z, w)) continue;
    const h = tall ? 45 + 70 * seed() : 15 + 17 * seed(), v = 0.75 + 0.7 * seed(); b.box([x, h / 2, z], [w, h, l], wall(v)); if (!tall) b.box([x, h + 1.7, z], [w * 0.97, 3.4, l * 0.97], ROOF, 0.62);
  }
  for (let i = 0; i < 130; i++) { const along = i < 70, x = along ? (i % 2 ? -36 : -302) + 3 * seed() : 44 + 88 * seed(), z = along ? 70 + 8.5 * i : -30 + 66 * seed(), r = 3.6 + 2.4 * seed(); if (Math.hypot(x, z) < 40) continue; b.beam([x, 0, z], [x, r, z], 0.5, 0.5, [0.06, 0.05, 0.04, 1], [0, 0, 1]); b.lathe([x, r * 0.8, z], [[r * 0.5, 0], [r, r * 0.6], [r * 0.9, r * 1.15], [r * 0.5, r * 1.6], [0.02, r * 1.8]], TREE, 8); }
  for (let i = 0; i < 90; i++) { const river = i < 56, x = river ? (i % 2 ? -39 : -297) : 34 + 260 * seed(), z = river ? -420 + 17 * i : (seed() < 0.5 ? 27 : 65) + seed(); lamps.push([[x, 5.4, z], 1, [1, 0.62, 0.30], 0.28 + 0.3 * seed()]); }
  for (let i = 0; i < 60; i++) { const a = seed() * 6.28, d = 190 + 900 * seed(), x = d * Math.sin(a), z = d * Math.cos(a); if (x < 0 && x > -300) continue; lamps.push([[x, mix(6, 40, seed() * smooth(200, 700, d)), z], 1.4, seed() < 0.12 ? [0.9, 0.12, 0.08] : [1, 0.72, 0.44], 0.3 + 0.4 * seed()]); }
  return { tower: t.mesh(gl), town: b.mesh(gl), lamps: lampMesh(gl, lamps) };
}

/** A dial, drawn as the real one is: opal glass in iron, the hours in Roman numerals, sixty panes round the edge. */
export function dial(): HTMLCanvasElement {
  const N = 1024, c = document.createElement('canvas'), R = N * 0.488, x = c.getContext('2d') as CanvasRenderingContext2D, INK = '#141c30';
  c.width = c.height = N; x.translate(N / 2, N / 2); x.fillStyle = '#b98a35'; x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill();
  x.fillStyle = INK; x.beginPath(); x.arc(0, 0, R * 0.975, 0, 7); x.fill(); x.fillStyle = '#f4efdf'; x.beginPath(); x.arc(0, 0, R * 0.955, 0, 7); x.fill();
  x.strokeStyle = INK; x.fillStyle = INK;
  const ring = (r: number, w: number) => { x.lineWidth = w * R; x.beginPath(); x.arc(0, 0, r * R, 0, 7); x.stroke(); };
  const at = (a: number, f: () => void) => { x.save(); x.rotate(a); f(); x.restore(); };
  ring(0.865, 0.016); ring(0.835, 0.010); ring(0.555, 0.018); ring(0.525, 0.008); ring(0.16, 0.012); ring(0.33, 0.006);
  for (let i = 0; i < 60; i++) at((i / 60) * 2 * Math.PI, () => x.fillRect(-(i % 5 ? 0.006 : 0.016) * R, -0.96 * R, (i % 5 ? 0.012 : 0.032) * R, 0.10 * R));
  for (let i = 0; i < 24; i++) at((i / 24) * 2 * Math.PI, () => { x.fillRect(-0.004 * R, -0.53 * R, 0.008 * R, 0.37 * R); });
  x.lineWidth = 0.006 * R;
  for (let i = 0; i < 12; i++) at(((i + 0.5) / 12) * 2 * Math.PI, () => { x.fillRect(-0.005 * R, -0.84 * R, 0.010 * R, 0.29 * R); for (const r of [0.43, 0.25]) { x.beginPath(); x.arc(0, -r * R, r * 0.20 * R, 0, 7); x.stroke(); } });
  'XII,I,II,III,IV,V,VI,VII,VIII,IX,X,XI'.split(',').forEach((s, i) => at((i / 12) * 2 * Math.PI, () => {
    // each letter out of strokes, its foot towards the middle
    const y0 = -0.815 * R, y1 = -0.575 * R, wide: Record<string, number> = { I: 0.052, V: 0.115, X: 0.115 }, full = [...s].reduce((w, l) => w + wide[l], 0) * R; let q = -full / 2;
    const bar = (a: number, b: number, w: number) => { x.beginPath(); x.moveTo(a - w / 2, y0); x.lineTo(a + w / 2, y0); x.lineTo(b + w / 2, y1); x.lineTo(b - w / 2, y1); x.fill(); };
    for (const l of s) { const w = wide[l] * R, m = q + w / 2; if (l === 'I') bar(m, m, 0.032 * R); else if (l === 'V') { bar(q + 0.022 * R, m, 0.036 * R); bar(q + w - 0.018 * R, m, 0.014 * R); } else { bar(q + 0.022 * R, q + w - 0.022 * R, 0.036 * R); bar(q + w - 0.022 * R, q + 0.022 * R, 0.014 * R); } x.fillRect(q + 0.004 * R, y0, w - 0.008 * R, 0.010 * R); x.fillRect(q + 0.004 * R, y1 - 0.010 * R, w - 0.008 * R, 0.010 * R); q += w; }
  }));
  return c;
}

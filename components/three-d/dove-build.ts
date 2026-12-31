// The valley the dove flies over: a river that winds between fields, woods and hills, and repeats itself without a seam. x is the
// way the river runs, y is up from its water, z across the valley. Metres.

import { mesh, type Mesh } from './gl';
import { smooth, type V3 } from './math';
import { Solid, type Paint } from './solid';

/** After so many metres the valley begins again. */
export const LONG = 2400;
const T = (2 * Math.PI) / LONG;
/** Where the river runs. The same in the shader (FARM). */
export const bed = (x: number) => 170 * Math.sin(T * x + 0.4) + 74 * Math.sin(2 * T * x + 1.9) + 22 * Math.sin(5 * T * x);
const bank = (x: number, z: number) => (z - bed(x)) / Math.hypot(1, T * (170 * Math.cos(T * x + 0.4) + 148 * Math.cos(2 * T * x + 1.9) + 110 * Math.cos(5 * T * x)));
export const high = (x: number, z: number) => {
  const b = Math.abs(bank(x, z)), side = z > bed(x) ? 1 : 0, n = Math.sin(3 * T * x + z * 0.0041 + side * 2) * 0.5 + Math.sin(7 * T * x - z * 0.0073 + side) * 0.28 + Math.sin(13 * T * x + z * 0.013) * 0.14;
  return 2.2 * smooth(24, 40, b) + 0.010 * Math.max(0, b - 40) + (92 + 60 * n) * smooth(240, 620, b) + (150 + 130 * n) * smooth(560, 1300, b) + 7 * n * smooth(120, 300, b);
};

export type Valley = { land: Mesh; trees: Mesh; mist: Mesh; houses: Mesh; swifts: Mesh };
export function valley(gl: WebGL2RenderingContext): Valley {
  const g = new Solid(), rows = [-1700, -1400, -1150, -950, -800, -690, -600, -530, -470, -410, -355, -305, -260, -218, -180, -145, -112, -82, -55, -40, -31, -22, 0, 22, 31, 40, 55, 82, 112, 145, 180, 218, 260, 305, 355, 410, 470, 530, 600, 690, 800, 950, 1150, 1400, 1700], N = 150;
  g.sheet(N, rows.length - 1, (i, j) => { const x = (i / N) * LONG, z = bed(x) + rows[j]; return [x, high(x, z), z]; }, [0.1, 0.1, 0.1, 1], -1);
  let q = 31; const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647);
  // trees: a ball of leaves, lumpy; along the water, in the hedges, and in woods on the slopes
  const ball = new Solid(), lump = (i: number, j: number): V3 => { const a = (j / 6) * 2 * Math.PI, e = (i / 3) * Math.PI, r = 0.62 * (1 + 0.14 * Math.sin((j % 6) * 2.6 + i * 1.9)); return [r * Math.sin(e) * Math.cos(a), 0.52 - 0.62 * Math.cos(e), r * Math.sin(e) * Math.sin(a)]; };
  ball.sheet(3, 6, lump, [0.050, 0.092, 0.030, 2], -1);
  const many: number[] = [], plant = (x: number, z: number, size: number) => { many.push(x, high(x, z) - 0.05 * size, z, size); };
  for (let i = 0; i < 1500; i++) { const x = rnd() * LONG, s = rnd() < 0.5 ? -1 : 1; if (Math.sin(9 * T * x + s) + 0.6 * Math.sin(23 * T * x + 2 * s) > -0.35) plant(x, bed(x) + s * (32 + 9 * rnd() * rnd() * 3), 4.5 + 6 * rnd() ** 1.6); }
  for (let i = 0; i < 4200; i++) { const x = rnd() * LONG, s = rnd() < 0.5 ? -1 : 1, z = bed(x) + s * (210 + 700 * rnd() ** 1.3); if (Math.sin(5 * T * x + z * 0.011) + Math.sin(11 * T * x - z * 0.017) > 0.35) plant(x, z, 6 + 7 * rnd()); }
  // a village at a bend, with its church
  const h = new Solid(), WALL: Paint = [0.62, 0.55, 0.45, 3], ROOF: Paint = [0.30, 0.13, 0.075, 3], SLATE: Paint = [0.12, 0.13, 0.15, 3], vx = 760, house = (x: number, z: number, w: number, d: number, e: number, roof: Paint, turn: number) => {
    const o = new Solid(); o.box([0, e / 2, 0], [w, e, d], WALL); const r = e + d * 0.42;
    o.quad([-w / 2 - 0.4, e - 0.2, d / 2 + 0.5], [w / 2 + 0.4, e - 0.2, d / 2 + 0.5], [w / 2 + 0.4, r, 0], [-w / 2 - 0.4, r, 0], roof); o.quad([w / 2 + 0.4, e - 0.2, -d / 2 - 0.5], [-w / 2 - 0.4, e - 0.2, -d / 2 - 0.5], [-w / 2 - 0.4, r, 0], [w / 2 + 0.4, r, 0], roof);
    o.tri([w / 2, e, d / 2], [w / 2, e, -d / 2], [w / 2, r, 0], WALL); o.tri([-w / 2, e, -d / 2], [-w / 2, e, d / 2], [-w / 2, r, 0], WALL); h.add(o, [x, high(x, z) - 0.5, z], turn);
  };
  for (let i = 0; i < 46; i++) { const x = vx + (rnd() - 0.5) * 230, z = bed(x) + 54 + 105 * rnd(); house(x, z, 9 + 6 * rnd(), 7 + 2 * rnd(), 4.5 + 2.5 * rnd(), rnd() < 0.7 ? ROOF : SLATE, Math.round(rnd() * 2) * 0.8 + rnd() * 0.3); }
  const cz = bed(vx) + 92; house(vx, cz, 26, 11, 9, SLATE, 0.2); h.box([vx - 15, high(vx, cz) + 10, cz + 3], [6, 22, 6], WALL); h.lathe([vx - 15, high(vx, cz) + 20.8, cz + 3], [[4.4, 0], [0.05, 19]], SLATE, 8);
  for (let i = 0; i < 40; i++) { const x = vx + (rnd() - 0.5) * 260; plant(x, bed(x) + 46 + 125 * rnd(), 5 + 4 * rnd()); }
  const m = new Solid();
  [5, 13, 23].forEach((y, k) => m.sheet(60, 2, (i, j) => { const x = (i / 60) * LONG; return [x, y, bed(x) + (j - 1) * 330]; }, [k / 2, 0, 0, 5], -1));
  // the frame's own swallows: a slim body, long bent wings, a forked tail
  const v: number[] = [], ix: number[] = [], S = 0.105, t = (...p: [number, number][]) => { const at = v.length / 3; for (const [x, z] of p) v.push(x * S, 0, z * S); for (let i = 1; i < p.length - 1; i++) ix.push(at, at + i, at + i + 1); };
  t([-0.62, 0], [-0.40, 0.10], [0.1, 0.11], [0.42, 0.03], [0.42, -0.03], [0.1, -0.11], [-0.40, -0.10]); for (const s of [1, -1]) { t([-0.36, 0.06 * s], [-0.44, 0.55 * s], [-0.08, 0.50 * s], [0.08, 0.06 * s]); t([-0.44, 0.55 * s], [0.02, 1.12 * s], [0.52, 1.52 * s], [0.10, 0.82 * s], [-0.08, 0.50 * s]); t([0.36, 0.03 * s], [1.10, 0.34 * s], [0.55, 0.0]); }
  const flock: number[] = []; for (let i = 0; i < 8; i++) flock.push(-0.9 + 0.75 * (i % 4) + rnd() * 0.4, (i % 3) * 0.42 - 0.35, i % 2 ? -0.85 - 0.5 * rnd() : 0.95 + 0.9 * rnd() * (i % 4 === 0 ? 1 : 0.3), rnd());
  return { land: g.mesh(gl), trees: ball.mesh(gl, many), mist: m.mesh(gl), houses: h.mesh(gl), swifts: mesh(gl, [[0, 3, new Float32Array(v)], [1, 4, new Float32Array(flock), 1]], new Uint16Array(ix), 8) };
}

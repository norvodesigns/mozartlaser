// The Golden Gate Bridge at its real size, so that it stands exactly where the engraving has it once the camera stands where the
// engraving was drawn from. Metres: x along the bridge from the near tower to the far one, y up from the water, z out to sea.

import type { Mesh } from './gl';
import { mix, smooth, type V3 } from './math';
import { Solid, wires, type Paint } from './solid';

const RED: Paint = [0.52, 0.085, 0.035, 0], DARK: Paint = [0.40, 0.066, 0.030, 0], GREY: Paint = [0.36, 0.33, 0.29, 5];
const SPAN = 1280, SIDE = 343, HALF = 13.7, TOP = 227, ROAD = 75;

/** How high the cable hangs at x. */
const cable = (x: number) => {
  if (x < 0) return TOP + 0.495 * x + 0.00012 * x * (x + SIDE);
  if (x > SPAN) return TOP - 0.42 * (x - SPAN) + 0.00012 * (x - SPAN) * (x - SPAN - SIDE);
  return 84 + (TOP - 84) * ((x - SPAN / 2) / (SPAN / 2)) ** 2;
};

const wobble = (x: number, z: number) => 0.5 * Math.sin(x * 0.011 + 1.3 * Math.sin(z * 0.0083)) + 0.3 * Math.sin(z * 0.019 + x * 0.007 + 2) + 0.2 * Math.sin(x * 0.043 - z * 0.037);
/** The bluff on the near shore. The camera of the engraving stands on it. */
const bluff = (x: number, z: number) => {
  const along = (x + 256) * 0.844 - (z - 186) * 0.536, aside = (x + 256) * 0.536 + (z - 186) * 0.844;
  const h = 127 - 0.44 * Math.max(0, along) - 0.0008 * Math.max(0, along) ** 2 - 0.10 * Math.abs(aside) * smooth(0, 300, Math.abs(aside));
  return Math.max(-6, h + 7 * wobble(x * 5, z * 5));
};
/** The city's side: low wooded hills at the shore, higher ones behind. */
const city = (x: number, z: number) => {
  const shore = 1640 + 0.10 * Math.max(0, -z) + 260 * smooth(300, 1300, z) + 5200 * smooth(700, 2400, z), t = smooth(shore, shore + 620, x);
  const peaks = 270 * Math.exp(-(((x - 7600) / 900) ** 2 + ((z + 2300) / 900) ** 2)) + 75 * Math.exp(-(((x - 3800) / 700) ** 2 + ((z + 5600) / 600) ** 2)) + 85 * Math.exp(-(((x - 4300) / 500) ** 2 + ((z + 4300) / 700) ** 2));
  return t * (58 + 34 * wobble(x, z) + 18 * wobble(x * 2.7, z * 2.7) + peaks) - 8;
};

function tower(b: Solid, x: number) {
  // each leg is stepped, and narrower from one brace to the next
  const steps: [number, number, number, number][] = [[4, 75, 9.8, 15.5], [75, 122, 8.4, 13.4], [122, 160, 7.4, 11.8], [160, 193, 6.5, 10.4], [193, 224, 5.7, 9.2]];
  for (const side of [-1, 1]) {
    const z = side * HALF;
    b.box([x, 4, z], [24, 16, 18], GREY);
    for (const [y0, y1, w, l] of steps) {
      b.box([x, (y0 + y1) / 2, z], [l, y1 - y0, w * 0.62], RED); b.box([x, (y0 + y1) / 2, z], [l * 0.62, y1 - y0, w], RED);
      b.box([x, y1 - 0.8, z], [l * 1.02, 1.6, w * 0.92], DARK);
    }
    b.box([x, 225.6, z], [10.5, 3.4, 4.4], DARK); b.box([x, 229.4, z], [1.2, 6, 1.2], DARK);
  }
  // the four braces above the road, each with its rounded corners, and the crosses under it
  for (const [top, high, w] of [[222, 13, 7.6], [191, 12, 8.6], [158, 12.5, 9.6], [120, 14.5, 11]]) {
    const inner = HALF - 3;
    b.box([x, top - high / 2, 0], [w, high, 2 * HALF - 5], RED); b.box([x, top - 0.9, 0], [w * 1.14, 1.8, 2 * HALF - 4], DARK); b.box([x, top - high + 0.6, 0], [w * 1.1, 1.2, 2 * HALF - 4], DARK);
    for (const z of [-6.4, -2.1, 2.1, 6.4]) b.box([x, top - high / 2, z], [w * 1.12, high - 2, 0.9], DARK);
    for (const side of [-1, 1]) for (const face of [-1, 1]) {
      const f = x + (face * w) / 2;
      for (let k = 0; k < 4; k++) {
        const a0 = (k / 4) * (Math.PI / 2), a1 = ((k + 1) / 4) * (Math.PI / 2), r = 6.2, p = (a: number): V3 => [f, top - high - r + r * Math.sin(a), side * (inner - r + r * Math.cos(a))];
        b.tri([f, top - high, side * inner], p(a0), p(a1), RED);
        if (face > 0) { const q = (a: number): V3 => { const [, y, z] = p(a); return [x - w / 2, y, z]; }; b.quad(p(a0), p(a1), q(a1), q(a0), DARK); }
      }
    }
  }
  for (const [y0, y1] of [[14, 40], [40, 65]]) for (const face of [-5, 5]) {
    b.beam([x + face, y0, -HALF + 3], [x + face, y1, HALF - 3], 1.6, 2.6, RED); b.beam([x + face, y1, -HALF + 3], [x + face, y0, HALF - 3], 1.6, 2.6, RED);
    b.beam([x + face, y1, -HALF + 3], [x + face, y1, HALF - 3], 1.6, 3.2, RED);
  }
}

export function bridge(gl: WebGL2RenderingContext): { solid: Mesh; lattice: Mesh; ropes: Mesh; suspenders: Mesh } {
  const b = new Solid(), open = new Solid();
  tower(b, 0); tower(b, SPAN);
  b.lathe([SPAN, 0, 0], [[30, -2], [30, 7], [26, 7.5], [24, 4]], GREY, 20);
  // the road, its railings, and the open lattice that stiffens it
  const x0 = -SIDE - 260, x1 = SPAN + SIDE + 420, mid = (x0 + x1) / 2, long = x1 - x0;
  b.quad([x0, ROAD, 13], [x1, ROAD, 13], [x1, ROAD, -13], [x0, ROAD, -13], [0.1, 0.1, 0.1, 2], [0, 1, 0]);
  b.box([mid, ROAD - 0.9, 0], [long, 1.6, 26.6], DARK);
  for (const z of [-13.4, 13.4]) {
    open.quad([x0, 65.4, z], [x1, 65.4, z], [x1, 73, z], [x0, 73, z], [0.44, 0.072, 0.030, 1], [0, 0, z > 0 ? 1 : -1]);
    b.box([mid, ROAD + 0.75, z], [long, 0.35, 0.3], RED); b.box([mid, 65.4, z], [long, 0.9, 0.9], RED);
  }
  for (let x = -SIDE + 40; x < SPAN + SIDE; x += 46) if (Math.abs(x) > 12 && Math.abs(x - SPAN) > 12) for (const z of [-12.7, 12.7]) b.beam([x, ROAD, z], [x, ROAD + 10, z], 0.5, 0.5, DARK, [1, 0, 0]);
  // the pylons where the side spans end
  for (const x of [-SIDE, SPAN + SIDE]) for (const z of [-15, 15]) { b.box([x, 46, z], [13, 92, 9], GREY); b.box([x, 93, z], [10, 4, 7], GREY); }
  // the ground on both sides
  b.land(-620, 60, 44, -260, 420, 44, bluff, [0.1, 0.1, 0.06, 3]);
  b.land(1560, 9200, 46, -8200, 2600, 60, city, [0.1, 0.1, 0.06, 3]);
  // the towers of the city, and the one on the hill
  const seed = (() => { let a = 71; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })(), at = (u: number, v: number): V3 => [3700 + 1100 * u, 0, -6900 + 900 * v];
  for (let i = 0; i < 110; i++) {
    const u = seed() * 2 - 1, v = seed() * 2 - 1, near = Math.exp(-(u * u + v * v) * 1.6), h = 36 + 40 * seed() + 185 * near * seed() * seed() + 40 * near, p = at(u, v), w = 28 + 26 * seed();
    b.box([p[0], 20 + h / 2, p[2]], [w, h, w * (0.8 + 0.6 * seed())], [0.13, 0.12, 0.13, 4], 0.94);
  }
  b.box([3960, 170, -7260], [52, 300, 52], [0.15, 0.14, 0.15, 4], 0.66); b.lathe([3960, 318, -7260], [[17, 0], [13, 9], [3, 16]], [0.15, 0.14, 0.15, 4], 8);
  b.lathe([3540, 10, -6700], [[37, 0], [0.8, 262]], [0.24, 0.22, 0.21, 4], 4);
  b.box([3640, 128, -6830], [50, 226, 62], [0.10, 0.08, 0.08, 4]);
  const hill = 262;
  for (let k = 0; k < 3; k++) { const a = (k / 3) * 6.283 + 0.4, g = (r: number, y: number): V3 => [7300 + r * Math.cos(a), hill + y, -2050 + r * Math.sin(a)]; b.beam(g(24, 0), g(11, 170), 5, 5, [0.30, 0.12, 0.09, 0]); b.beam(g(11, 170), g(17, 292), 4.4, 4.4, [0.30, 0.12, 0.09, 0]); }

  const ropes: [V3, V3, number][] = [], hang: [V3, V3, number][] = [];
  for (const z of [-HALF, HALF]) {
    const line = (from: number, to: number, n: number) => { for (let i = 0; i < n; i++) { const a = mix(from, to, i / n), c = mix(from, to, (i + 1) / n); ropes.push([[a, cable(a), z], [c, cable(c), z], 0.62]); } };
    line(-SIDE, 0, 14); line(0, SPAN, 44); line(SPAN, SPAN + SIDE, 10);
    for (let x = 15.24; x < SPAN; x += 15.24) hang.push([[x, cable(x), z], [x, ROAD, z], 0.13]);
    for (let x = 15.24; x < SIDE - 20; x += 15.24) hang.push([[-x, cable(-x), z], [-x, ROAD, z], 0.13], [[SPAN + x, cable(SPAN + x), z], [SPAN + x, ROAD, z], 0.13]);
  }
  return { solid: b.mesh(gl), lattice: open.mesh(gl), ropes: wires(gl, ropes), suspenders: wires(gl, hang) };
}

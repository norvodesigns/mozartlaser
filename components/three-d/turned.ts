// Round things: rods along a line, what comes off a lathe or a potter's wheel, and handles.

import { add, cross, mul, norm, sub, type V3 } from './math';
import type { Paint, Solid } from './solid';

const PI = Math.PI;
/** Round stuff along a line of points, as thick as it is at each. */
export function rod(o: Solid, pts: [at: V3, r: number][], paint: Paint, sides = 8) {
  const n = pts.length, way = pts.map((_, i) => norm(sub(pts[Math.min(n - 1, i + 1)][0], pts[Math.max(0, i - 1)][0]))); let last = norm(cross(Math.abs(way[0][1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], way[0])); const side = way.map((w) => (last = norm(sub(last, mul(w, last[0] * w[0] + last[1] * w[1] + last[2] * w[2])))));
  o.skin(sides, n - 1, (i, j) => { const a = (i / sides) * PI * 2, up = cross(way[j], side[j]); return add(pts[j][0], add(mul(side[j], pts[j][1] * Math.cos(a)), mul(up, pts[j][1] * Math.sin(a)))); }, paint);
}
/** A smooth line through points, `per` steps from one to the next; the last number of each may be its thickness. */
export const flow = (p: number[][], per: number): number[][] => { const n = p.length - 1, all: number[][] = []; for (let i = 0; i < n; i++) for (let k = 0; k < per; k++) { const f = k / per, [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(n, i + 2)]]; all.push(b.map((_, m) => 0.5 * (2 * b[m] + (c[m] - a[m]) * f + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * f * f + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * f * f * f))); } all.push(p[n]); return all; };
/** Thrown on a wheel: `rings` are [radius, height] from the foot up, run into one smooth shape. */
export const turned = (o: Solid, m: V3, rings: [r: number, y: number][], paint: Paint | ((y: number) => Paint), sides = 44, per = 6) => { const all = flow(rings, per); o.skin(sides, all.length - 1, (i, j) => { const a = (i / sides) * 2 * PI, [q, y] = all[j]; return [m[0] + Math.max(0, q) * Math.cos(a), m[1] + y, m[2] - Math.max(0, q) * Math.sin(a)]; }, typeof paint === 'function' ? (p) => paint(p[1] - m[1]) : paint); };
/** A handle: round stuff along a smooth line. */
export const bow = (o: Solid, at: V3, pts: [x: number, y: number, z: number, r: number][], paint: Paint, sides = 14) => rod(o, flow(pts, 6).map(([x, y, z, q]): [V3, number] => [add(at, [x, y, z]), q]), paint, sides);

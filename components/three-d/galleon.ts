// The ship on the cutting board, built in the round: two square-rigged masts, the leaning spar at the
// stern, the steep bowsprit and the three flags, as they are engraved. The bow points along +x, y is up
// from the waterline. A hull ten long.

import { add, clamp, cross, mix, mul, norm, smooth, sub, type V3 } from './math';

/** What a point belongs to, for the shader. */
const HULL = 0, SPAR = 1, SAIL = 2, FLAG = 3, DECK = 4, STERN = 5;

export type Galleon = { pos: Float32Array; nor: Float32Array; is: Float32Array; index: Uint16Array; from: Float32Array; to: Float32Array; ropes: number };

const HALF = 5;
/** Half the beam, and the height of the rail, from the stern (0) to the bow (1). */
export const beam = (t: number) => 1.42 * mix(0.66, 1, smooth(0, 0.34, t)) * Math.sqrt(Math.max(0, 1 - Math.pow(clamp((t - 0.52) / 0.48), 2.6)));
const sheer = (t: number) => 0.62 * Math.pow(2 * t - 1, 2);
const rail = (t: number) => 1.45 + sheer(t) + 0.62 * smooth(0.36, 0.33, t) + 0.55 * smooth(0.17, 0.14, t) + 0.52 * smooth(0.75, 0.78, t);

export function galleon(): Galleon {
  const pos: number[] = [], nor: number[] = [], is: number[] = [], index: number[] = [], from: number[] = [], to: number[] = [];

  /** A sheet given by a formula, its light worked out from its own slope. */
  const sheet = (nu: number, nv: number, f: (u: number, v: number) => V3, kind: number, uv = (u: number, v: number) => [u, v], sway = (_u: number, _v: number) => 0) => {
    const o = pos.length / 3, e = 0.004;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v);
      const a = sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), b = sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e)));
      pos.push(...p); nor.push(...norm(cross(a, b))); is.push(...uv(u, v), kind, sway(u, v));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + nu + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
  };
  const spar = (a: V3, b: V3, ra: number, rb: number) => {
    const d = norm(sub(b, a)), s = norm(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), t = cross(d, s), l = Math.hypot(...sub(b, a));
    sheet(7, 2, (u, v) => { const w = u * Math.PI * 2, r = mix(ra, rb, v); return add(add(a, mul(sub(b, a), v)), add(mul(s, Math.cos(w) * r), mul(t, Math.sin(w) * r))); }, SPAR, (u, v) => [u, v * l]);
  };
  const rope = (a: V3, b: V3, sag = 0, n = sag ? 8 : 1) => {
    const at = (k: number): V3 => { const p = add(a, mul(sub(b, a), k)); return [p[0], p[1] - sag * 4 * k * (1 - k), p[2]]; };
    for (let i = 0; i < n; i++) { from.push(...at(i / n)); to.push(...at((i + 1) / n)); }
  };

  // ---- the hull, each side from the keel to the rail
  const side = (z: number) => (u: number, v: number): V3 => {
    const t = u, y = mix(-1.1, rail(t), v), h = clamp((y + 1.1) / 1.75), full = Math.pow(Math.sin((h * Math.PI) / 2), mix(0.62, 1.15, smooth(0.72, 1, t)));
    const tumble = 1 - 0.09 * Math.max(0, y - 0.55), plank = 0.045 * (smooth(0.09, 0.05, Math.abs(y - sheer(t) - 0.62)) + smooth(0.08, 0.04, Math.abs(y - sheer(t) - 1.34)));
    // the stem leans forward as it rises, the stern leans back
    const lean = 0.46 * smooth(0.8, 1, t) * Math.max(0, y) - 0.34 * smooth(0.14, 0, t) * Math.max(0, y);
    return [mix(-HALF, HALF, t) + lean, y, z * (beam(t) * full * tumble + plank * smooth(1, 0.93, t))];
  };
  for (const z of [1, -1]) sheet(56, 30, side(z), HULL, (u, v) => [mix(-HALF, HALF, u), mix(-1.1, rail(u), v) - sheer(u)]);
  const edge = (t: number) => side(1)(t, 1);
  sheet(40, 1, (u, v) => { const p = edge(u); return [p[0], p[1] - 0.3, p[2] * (1 - 2 * v)]; }, DECK, (u, v) => [u * 10, v]);
  for (const t of [0.345, 0.155, 0.765]) sheet(1, 1, (u, v) => { const p = edge(t); return [p[0], mix(1.1, p[1] + (t > 0.5 ? 0.3 : 0.05), v), p[2] * (1 - 2 * u)]; }, DECK, (u, v) => [u * 2, v]);
  sheet(8, 12, (u, v) => { const p = side(1)(0, 0.42 + 0.58 * v); return [p[0] - 0.02, p[1], p[2] * (1 - 2 * u)]; }, STERN);
  // the beak under the bowsprit
  const stem = edge(1);
  for (const z of [1, -1]) sheet(6, 3, (u, v) => [mix(stem[0] - 0.55, stem[0] + 1.15, u), mix(mix(0.62, 1.72, Math.pow(u, 0.8)), mix(1.5, 1.98, u), v), z * 0.30 * (1 - u) * (0.5 + 0.5 * v)], HULL, (u, v) => [5 + u, 1.2 + v * 0.4]);
  // a rail along the ship's sides
  for (const z of [1, -1]) sheet(56, 3, (u, v) => { const p = edge(u), a = v * Math.PI * 2; return [p[0], p[1] + 0.055 * Math.sin(a), z * (p[2] + 0.055 * Math.cos(a))]; }, SPAR, (u, v) => [v, u * 10]);

  // ---- masts, yards and sails
  const brace = 0.42, along: V3 = [Math.sin(brace), 0, Math.cos(brace)], fore: V3 = [Math.cos(brace), 0, -Math.sin(brace)];
  const sail = (x: number, top: number, foot: number, w0: number, w1: number, belly: number) => sheet(20, 16, (u, v) => {
    const a = u * 2 - 1, wide = mix(w0, w1, v), arch = 0.42 * (1 - a * a) * v * v;
    const blow = belly * (1 - 0.8 * a * a) * Math.sin(Math.PI * (0.06 + 0.80 * v)) + 0.10 * Math.sin(a * 9.4) * v * (1 - v) * 1.2;
    const p = add([x, mix(top, foot, v) + arch, 0], add(mul(along, a * wide), mul(fore, blow + 0.10)));
    return p;
  }, SAIL, (u, v) => [u * 2 - 1, v], (u, v) => 0.05 * v * v * (1 - v * 0.6));
  const mast = (x: number, foot: number, top: number, yards: [y: number, half: number, foot: number, w: number, belly: number][]) => {
    const lean = (y: number): V3 => [x - 0.035 * y, y, 0];
    spar(lean(foot), lean(yards[0][0] + 0.9), 0.15, 0.115); spar(lean(yards[0][0] + 0.4), lean(top), 0.085, 0.04);
    sheet(9, 1, (u, v) => { const a = u * Math.PI * 2, r = mix(0.26, 0.38, v), c = lean(yards[0][0] + 0.42); return [c[0] + r * Math.cos(a), c[1] + 0.26 * v, r * Math.sin(a)]; }, SPAR);
    yards.forEach(([y, half, down, w, belly]) => {
      const c = add(lean(y), mul(fore, 0.13)), a = add(c, mul(along, -half)), b = add(c, mul(along, half));
      spar(c, a, 0.075, 0.035); spar(c, b, 0.075, 0.035);
      sail(c[0], y - 0.05, down, half * 0.93, w, belly);
      rope(lean(y + (top - y) * 0.42), a); rope(lean(y + (top - y) * 0.42), b);
    });
    // shrouds down to the rail, with the rungs across them
    for (const z of [1, -1]) {
      const head = lean(yards[0][0] + 0.4), feet = [-1.15, -0.85, -0.55, -0.25, 0.05].map((dx): V3 => { const t = (x + dx + HALF) / 10, p = edge(clamp(t, 0.02, 0.97)); return [x + dx, p[1], z * p[2]]; });
      const up = (f: V3, k: number): V3 => add(f, mul(sub([head[0], head[1], z * 0.16], f), k));
      feet.forEach((f) => rope(f, up(f, 1)));
      for (let k = 1; k < 15; k++) rope(up(feet[0], k / 16), up(feet[4], k / 16));
    }
    return lean;
  };
  const main = mast(-0.9, 1.0, 11.3, [[5.35, 3.05, 1.75, 3.0, 1.15], [8.35, 1.95, 5.75, 2.75, 0.85]]);
  const front = mast(2.55, 1.2, 10.2, [[5.05, 2.75, 2.05, 2.65, 1.05], [7.75, 1.75, 5.40, 2.45, 0.78]]);
  // the leaning spar at the stern, the flagstaff, the bowsprit
  spar([-3.45, 1.6, 0], [-3.5, 5.2, 0], 0.09, 0.05); spar([-2.35, 3.3, 0.25], [-4.75, 7.3, -0.3], 0.06, 0.03);
  spar([-5.15, 2.5, 0], [-5.55, 4.7, 0], 0.045, 0.025);
  const tip: V3 = [8.1, 5.3, 0]; spar([4.3, 1.7, 0], tip, 0.13, 0.05);

  // ---- flags
  const flag = (at: V3, long: number, tall: number, taper: number) => sheet(14, 3, (u, v) => [
    at[0] - u * long * 0.78, at[1] - v * mix(tall, tall * taper, u) - (1 - taper) * u * tall * 0.4 - 0.10 * u * u * long, at[2] + 0.55 * u * long,
  ], FLAG, (u, v) => [u, v], (u) => 0.16 * u);
  flag(main(11.25), 1.5, 0.85, 0.85); flag(front(10.15), 2.5, 0.42, 0.25); flag([-5.55, 4.7, 0], 1.1, 0.42, 0.4);

  // ---- the long ropes
  rope(main(11.0), front(5.7)); rope(main(8.9), front(5.6)); rope(main(6.0), [2.2, 2.1, 0]);
  rope(front(9.9), tip, 0.1); rope(front(6.0), [6.9, 4.05, 0]); rope(front(8.1), tip);
  rope(main(10.9), [-4.3, 2.8, 0.9]); rope(main(10.9), [-4.3, 2.8, -0.9]); rope([-4.75, 7.3, -0.3], [-5.0, 2.7, 0.4], 0.12); rope([-4.75, 7.3, -0.3], main(5.9));
  rope(tip, [stem[0] + 1.1, 1.9, 0], 0.9); rope([6.9, 4.05, 0], [stem[0] + 0.3, 1.2, 0], 0.15); rope(front(8.0), main(8.8), 0.35);
  for (const z of [1, -1]) {
    rope(add([-0.9 - 0.19, 5.35, 0], mul(along, 3.05 * z)), [-3.2, 2.9, 1.0 * z], 0.12); rope(add([2.55 - 0.18, 5.05, 0], mul(along, 2.75 * z)), [0.3, 1.9, 1.3 * z], 0.12);
    rope(add([-0.9 - 0.29, 8.35, 0], mul(along, 1.95 * z)), [-3.5, 5.1, 0], 0.15); rope(add([2.55 - 0.27, 7.75, 0], mul(along, 1.75 * z)), main(6.2), 0.1);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), is: new Float32Array(is), index: new Uint16Array(index), from: new Float32Array(from), to: new Float32Array(to), ropes: from.length / 3 };
}

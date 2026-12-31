// The three aircraft on the Landmarks of Aviation coasters, at their real sizes: the Wright Flyer of 1903, the Boeing 747-400
// and Concorde. Metres; the nose points along -z, y is up, x to the right-hand wing.

import type { Mesh } from './gl';
import { mix, type V3 } from './math';
import { Solid, wires, type Paint } from './solid';
import { glide } from './tracks';

/** What a part is made of, as wings-shaders reads it. */
const CLOTH = 1, SPRUCE = 2, JUMBO = 3, METAL = 4, DARK = 5, HOT = 6, SST = 7;
const white = (kind: number): Paint => [0.80, 0.80, 0.79, kind], metal: Paint = [0.52, 0.53, 0.55, METAL], dark: Paint = [0.035, 0.036, 0.040, DARK], wood: Paint = [0.52, 0.33, 0.16, SPRUCE], cloth: Paint = [0.78, 0.70, 0.55, CLOTH], hot: Paint = [1, 0.45, 0.14, HOT];

type Station = [z: number, y: number, rx: number, ry: number, hump?: number, x?: number];
/** A body: what it measures from place to place along its length, and how much narrower it is on top. */
const body = (s: Solid, st: Station[], n: number, sides: number, paint: Paint) => {
  const zs = st.map((q) => q[0]), a = st.map((q): V3 => [q[1], q[2], q[3]]), b = st.map((q): V3 => [q[4] ?? 0, q[5] ?? 0, 0]);
  s.skin(sides, n, (i, j) => {
    const t = j / n, z = mix(zs[0], zs[zs.length - 1], t < 0.3 ? 0.3 * Math.pow(t / 0.3, 1.8) : t), [y, rx, ry] = glide(zs, a, [], z), [hump, x] = glide(zs, b, [], z), w = (i / sides) * Math.PI * 2, up = Math.max(Math.sin(w), 0);
    return [x + rx * Math.cos(w) * (1 - hump * up * up), y + ry * Math.sin(w), z];
  }, paint, -1);
};
/** Half the thickness of a wing at `c` of the way from its front to its back. */
const thick = (c: number) => 5 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c * c * c - 0.1036 * c * c * c * c);
type Rib = [span: number, off: number, front: number, chord: number, deep: number];
/** A wing, a tailplane or a fin: its ribs from the root out, and `at` puts (span, off, z) into the world. */
const foil = (s: Solid, ribs: Rib[], fine: number, at: (span: number, off: number, z: number) => V3, paint: Paint, up: 1 | -1) => {
  const n = (ribs.length - 1) * fine, m = 18;
  s.skin(n, m, (i, j) => {
    const k = Math.min(ribs.length - 2, Math.floor(i / fine)), f = i / fine - k, r = ribs[k].map((v, q) => mix(v, ribs[k + 1][q], f)), a = (j / m) * Math.PI * 2, c = 0.5 + 0.5 * Math.cos(a), h = thick(c) * r[4] * (a <= Math.PI ? 1 : -1);
    return at(r[0], r[1] + h, r[2] + c * r[3]);
  }, paint, up);
};
const pair = (f: (side: 1 | -1) => void) => { f(1); f(-1); };
const post = (s: Solid, a: V3, b: V3, w: number, paint: Paint) => s.beam(a, b, w, w, paint, [0, 0, 1]);

export type Craft = { hull: Mesh; ropes?: Mesh; gear?: Mesh };

export function flyer(gl: WebGL2RenderingContext): Craft {
  const s = new Solid(), B = 6.15, C = 1.98, G = 1.88, ropes: [V3, V3, number][] = [], droop = (x: number) => -0.22 * (x / B) ** 2;
  const rib = (x: number) => { const t = Math.max(0, (Math.abs(x) - B + 0.8) / 0.8); return [-C / 2 + 0.05 * t * t, C / 2 - 0.62 * t * t]; };
  for (const y of [0, G]) s.skin(66, 8, (i, j) => { const x = mix(-B, B, i / 66), [a, b] = rib(x), c = j / 8; return [x, y + droop(x) + 0.10 * Math.sin(Math.PI * Math.pow(c, 0.7)), mix(a, b, c)]; }, cloth, -1);
  // the struts between them, and the wires that hold it all in shape
  const at = [-5.95, -4.45, -2.95, -1.35, 1.35, 2.95, 4.45, 5.95];
  at.forEach((x, k) => {
    const y = droop(x);
    for (const z of [-0.88, 0.52]) { post(s, [x, y, z], [x, G + y, z], 0.055, wood); if (k < 7 && k !== 3) { const u = at[k + 1], v = droop(u); ropes.push([[x, y, z], [u, G + v, z], 0.008], [[x, G + y, z], [u, v, z], 0.008]); } }
    ropes.push([[x, y, -0.88], [x, G + y, 0.52], 0.008], [[x, G + y, -0.88], [x, y, 0.52], 0.008]);
  });
  // the elevator in front, on its outriggers, and the runners below
  for (const y of [0.18, 1.02]) s.skin(20, 4, (i, j) => { const x = mix(-1.85, 1.85, i / 20), t = Math.max(0, (Math.abs(x) - 1.35) / 0.5); return [x, y + 0.03 * Math.sin((Math.PI * j) / 4), -4.25 + mix(0.10 * t * t, 0.80 - 0.25 * t * t, j / 4)]; }, cloth, -1);
  pair((q) => {
    const x = q * 0.62; s.beam([x, -0.62, 1.35], [x, -0.62, -2.6], 0.06, 0.07, wood); s.beam([x, -0.62, -2.6], [x, 0.18, -4.0], 0.06, 0.07, wood);
    for (const [y0, y1] of [[G, 1.02], [0, 0.18]]) post(s, [q * 1.35, y0, -0.95], [x, y1, -3.95], 0.05, wood);
    for (const z of [-0.88, 0.52]) post(s, [q * 1.35, 0, z], [x, -0.62, z], 0.05, wood); post(s, [x, 0.18, -3.95], [x, 1.02, -3.95], 0.04, wood); post(s, [q * 1.3, 0.18, -3.95], [q * 1.3, 1.02, -3.95], 0.04, wood);
    // the rudders, and what carries them
    s.quad([q * 0.27, 0.0, 3.05], [q * 0.27, 0.0, 3.72], [q * 0.27, 2.0, 3.72], [q * 0.27, 2.0, 3.05], cloth);
    for (const y of [0.05, 1.95]) post(s, [q * 1.35, y > 1 ? G : 0, 0.95], [q * 0.27, y, 3.1], 0.04, wood);
    // where the propellers turn
    post(s, [q * 1.35, 0, 0.9], [q * 1.35, G, 0.9], 0.07, wood); s.beam([q * 1.35, 0.95, 0.5], [q * 1.35, 0.95, 1.42], 0.07, 0.07, metal);
    ropes.push([[q * 0.45, 0.42, 0.1], [q * 1.35, 0.99, 0.62], 0.014], [[q * 0.45, 0.36, 0.1], [q * 1.35, 0.91, 0.62], 0.014]);
  });
  // the engine, the radiator, and Orville lying beside them
  s.box([0.52, 0.32, 0.05], [0.42, 0.44, 0.95], metal); s.box([0.24, 0.95, -0.62], [0.10, 1.5, 0.10], metal);
  body(s, [[-1.02, 0.30, 0.02, 0.02, 0, -0.38], [-0.92, 0.30, 0.10, 0.12, 0, -0.38], [-0.70, 0.29, 0.10, 0.11, 0, -0.38], [-0.55, 0.26, 0.24, 0.13, 0, -0.38], [0.10, 0.25, 0.20, 0.13, 0, -0.38], [0.75, 0.22, 0.14, 0.09, 0, -0.38], [1.0, 0.22, 0.05, 0.08, 0, -0.38]], 26, 12, dark);
  return { hull: s.mesh(gl), ropes: wires(gl, ropes) };
}
/** One of its propellers, turning about z. */
export function propeller(gl: WebGL2RenderingContext): Mesh {
  const s = new Solid();
  pair((q) => s.skin(14, 4, (i, j) => { const r = mix(0.06, 1.3, i / 14), w = 0.05 + 0.20 * Math.sin(Math.PI * Math.min(1, (r / 1.3) * 0.9)), a = 0.95 - 0.62 * (r / 1.3), c = (j / 4 - 0.5) * w; return [q * r, q * c * Math.cos(a), c * Math.sin(a)]; }, wood, 1));
  return s.mesh(gl);
}

export function jumbo(gl: WebGL2RenderingContext): Craft {
  const s = new Solid(), paint = white(JUMBO);
  body(s, [[-35.3, -1.35, 0.02, 0.02], [-34.9, -1.3, 0.62, 0.66], [-34.0, -1.12, 1.25, 1.42], [-32.5, -0.70, 1.92, 2.35], [-30.6, -0.05, 2.50, 3.35, 0.06], [-28.6, 0.52, 2.86, 4.12, 0.16], [-26, 0.86, 3.10, 4.60, 0.24], [-22, 0.95, 3.25, 4.75, 0.27], [-13, 0.92, 3.25, 4.70, 0.26], [-8, 0.45, 3.25, 4.15, 0.16], [-3, 0.02, 3.25, 3.60, 0.02], [4, 0, 3.25, 3.50], [14, 0.02, 3.25, 3.45], [21, 0.42, 2.86, 3.02], [28, 1.10, 1.95, 2.12], [33.5, 1.72, 0.85, 1.05], [35.3, 1.95, 0.16, 0.25]], 110, 40, paint);
  // the box the wings go through
  body(s, [[-13, -2.4, 0.4, 0.3], [-10, -2.6, 2.6, 1.2], [-4, -2.7, 3.35, 1.5], [6, -2.7, 3.35, 1.5], [10, -2.6, 2.3, 1.1], [13, -2.4, 0.4, 0.3]], 30, 20, paint);
  pair((q) => {
    foil(s, [[2.6, -2.35, -12.2, 16.8, 0.115 * 16.8], [11.6, -0.95, -3.2, 10.0, 0.098 * 10], [21.0, 0.65, 4.9, 6.9, 0.085 * 6.9], [29.8, 2.25, 12.4, 4.1, 0.08 * 4.1]], 7, (x, y, z) => [q * x, y, z], paint, q);
    foil(s, [[0, 0, 12.4, 4.1, 0.32], [1, 0, 13.7, 2.7, 0.18], [2, 0, 15.2, 1.3, 0.07]], 3, (a, o, z) => [q * (29.8 + 0.42 * a + o), 2.25 + a * 0.92, z], paint, q === 1 ? -1 : 1);
    foil(s, [[1.0, 1.65, 25.0, 7.6, 0.8], [11.1, 2.75, 31.6, 2.5, 0.22]], 6, (x, y, z) => [q * x, y, z], paint, q);
    for (const [x, y, z, k] of [[11.7, -3.55, -9.3, 1], [21.2, -1.75, -1.0, 1]]) {
      const cx = q * x, ring = (r: number, dz: number): Station => [z + dz, y, r * k, r * k, 0, cx];
      body(s, [ring(1.22, 0), ring(1.40, 0.14), ring(1.50, 0.8), ring(1.48, 2.6), ring(1.24, 4.0)], 16, 28, white(METAL)); body(s, [ring(1.22, 0), ring(1.13, 0.25), ring(1.16, 1.0)], 5, 28, metal);
      s.skin(28, 1, (i, j) => { const a = (i / 28) * Math.PI * 2, r = 1.16 * (1 - j); return [cx + r * Math.cos(a), y + r * Math.sin(a), z + 1.0 - 0.5 * j]; }, dark, -1);
      body(s, [ring(0.95, 3.7), ring(0.86, 4.6), ring(0.62, 5.4)], 8, 20, metal); body(s, [ring(0.42, 5.2), ring(0.30, 5.9), ring(0.02, 6.6)], 6, 14, dark); s.skin(28, 1, (i, j) => { const a = (i / 28) * Math.PI * 2, r = mix(1.24, 0.9, j); return [cx + r * Math.cos(a), y + r * Math.sin(a), z + 3.98]; }, dark, 1);
      foil(s, [[0, 0, z + 0.9, 5.6, 0.42], [1.75, 0, z + 3.4, 5.2, 0.36]], 2, (a, o, w) => [cx + o, y + 1.1 + a, w], paint, 1);
    }
  });
  foil(s, [[0, 0, 20.4, 12.6, 1.05], [10.1, 0, 30.3, 4.4, 0.34]], 8, (a, o, z) => [o, 3.1 + a, z], paint, 1);
  return { hull: s.mesh(gl) };
}

export function concorde(gl: WebGL2RenderingContext): Craft {
  const s = new Solid(), g = new Solid(), paint = white(SST);
  body(s, [[-32.0, -0.62, 0.01, 0.01], [-30.5, -0.55, 0.16, 0.17], [-28, -0.42, 0.42, 0.46], [-25, -0.22, 0.78, 0.86], [-22, -0.02, 1.10, 1.26], [-18.5, 0.06, 1.36, 1.55], [-14, 0.05, 1.44, 1.65], [6, 0.05, 1.44, 1.65], [15, 0.12, 1.30, 1.48], [22, 0.34, 0.90, 1.08], [28, 0.62, 0.36, 0.48], [30.5, 0.74, 0.03, 0.04]], 100, 32, paint);
  // the wing, one long curve from behind the cabin door to the tip
  const edge: [number, number][] = [[-15.5, 1.0], [-12, 1.75], [-8, 2.55], [-4, 3.55], [0, 5.0], [4, 6.95], [8, 9.0], [11.5, 10.75], [14.5, 11.95], [17, 12.6], [18.6, 12.8]], zs = edge.map((e) => e[0]), xs = edge.map((e): V3 => [e[1], 0, 0]);
  const lead = (x: number) => { let a = -15.5, b = 18.6; for (let k = 0; k < 26; k++) { const m = (a + b) / 2; if (glide(zs, xs, [], m)[0] < x) a = m; else b = m; } return a; };
  pair((q) => {
    foil(s, Array.from({ length: 15 }, (_, k): Rib => { const x = mix(1.0, 12.75, Math.pow(k / 14, 1.15)), z = lead(x), c = Math.max(0.6, 20.6 - z); return [x, -0.95 - 0.55 * (x / 12.8) ** 2, z, c, mix(0.85, 0.10, Math.pow(x / 12.8, 0.55))]; }), 2, (x, y, z) => [q * x, y, z], paint, q);
    // the engines, two in each box, with their square mouths and round ends
    s.box([q * 5.35, -2.05, 11.3], [4.0, 1.5, 11.4], white(METAL)); s.box([q * 5.35, -2.1, 5.72], [3.7, 1.15, 0.2], dark); s.box([q * 5.35, -2.1, 5.62], [0.16, 1.2, 0.3], metal);
    for (const x of [4.35, 6.35]) { const cx = q * x, ring = (r: number, z: number): Station => [z, -2.0, r, r, 0, cx]; body(s, [ring(0.86, 16.6), ring(0.84, 18.6), ring(0.70, 20.2)], 8, 20, metal); s.skin(20, 1, (i, j) => { const a = (i / 20) * Math.PI * 2, r = 0.68 * (1 - j); return [cx + r * Math.cos(a), -2.0 + r * Math.sin(a), 20.1]; }, hot, 1); }
    // the legs it lands on
    const x = q * 3.9; g.beam([x, -1.2, 9.4], [x, -4.6, 9.8], 0.30, 0.30, metal); g.beam([x, -4.6, 8.9], [x, -4.6, 10.7], 0.2, 0.2, metal); g.beam([x + q * 1.6, -1.3, 9.4], [x, -3.6, 9.7], 0.16, 0.16, metal);
    for (const z of [9.0, 10.6]) for (const w of [-0.34, 0.34]) g.barrel([x + w, -4.65, z], [[0, -0.16], [0.52, -0.16], [0.6, -0.08], [0.6, 0.08], [0.52, 0.16], [0, 0.16]], dark, 18);
  });
  g.beam([0, -1.4, -9.6], [0, -4.7, -9.3], 0.24, 0.24, metal); for (const w of [-0.3, 0.3]) g.barrel([w, -4.8, -9.3], [[0, -0.12], [0.36, -0.12], [0.44, -0.05], [0.44, 0.05], [0.36, 0.12], [0, 0.12]], dark, 16);
  foil(s, [[0, 0, 11.5, 15.8, 0.46], [2.2, 0, 16.2, 11.6, 0.36], [7.6, 0, 23.2, 5.0, 0.14]], 5, (a, o, z) => [o, 1.35 + a, z], paint, 1);
  return { hull: s.mesh(gl), gear: g.mesh(gl) };
}

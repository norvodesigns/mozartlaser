// What stands behind the cross plaque: the old cross as large as it is engraved, the vine that climbs it with its thorns and
// leaves, the rose where its two timbers meet, petal by petal, and the rain. Everything is in the plaque's own inches, z 0 is the
// face of the wood, and everything lies where the engraving has it.

import { mesh, type Mesh } from './gl';
import { add, clamp, cross, mix, mul, norm, sub, type V3 } from './math';

/** Where the rose sits, how large it is when it is open, and the way it looks. */
export const ROSE = { at: [-0.01, 1.12, 0.14] as V3, size: 0.40, way: norm([0.06, 0.26, 0.96]) };
export const SECOND = { at: [0.44, 1.70, 0.13] as V3, size: 0.19, way: norm([0.55, 0.62, 0.56]) };

export type Garden = { timber: Mesh; vine: Mesh; leaves: Mesh; petals: Mesh; rain: Mesh };

let q = 17;
const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647);

/** One timber: long, worn at its edges, not quite straight. For each point also how far along and how far round it is, and which one. */
function timber(v: number[], n: number[], w: number[], ix: number[], from: V3, to: V3, side: V3, wide: number, deep: number, which: number) {
  const N = 40, d = norm(sub(to, from)), back = norm(cross(d, side)), length = Math.hypot(...sub(to, from)), r = 0.055, ring: [number, number, number, number, number][] = [];
  let round = 0;
  const go = (x: number, y: number, a: number, b: number) => { const l = ring[ring.length - 1]; if (l) round += Math.hypot(x - l[0], y - l[1]); ring.push([x, y, a, b, round]); };
  ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).forEach(([i, j], k) => {
    for (let m = 0; m <= 3; m++) { const a = ((k + m / 3) * Math.PI) / 2; go(i * (wide / 2 - r) + r * Math.cos(a), j * (deep / 2 - r) + r * Math.sin(a), Math.cos(a), Math.sin(a)); }
    const [i2, j2] = ([[-1, 1], [-1, -1], [1, -1], [1, 1]] as const)[k]; // and along the flat to the next corner
    for (let m = 1; m < 6; m++) { const a = ((k + 1) * Math.PI) / 2, t = m / 6; go(mix(i, i2, t) * (wide / 2 - r) + r * Math.cos(a), mix(j, j2, t) * (deep / 2 - r) + r * Math.sin(a), Math.cos(a), Math.sin(a)); }
  });
  const M = ring.length, at = v.length / 3, wear = (l: number, c: number) => 0.012 * Math.sin(l * 2.1 + which * 5 + c * 2) + 0.010 * Math.sin(l * 5.3 + c * 6 + which) + 0.007 * Math.sin(l * 13 + c * 17);
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    const [x, y, a, b, c] = ring[j % M], l = (i / N) * length, k = wear(l, j % M === 0 ? 0 : c * 1.7) - (i === 0 || i === N ? 0.02 : 0);
    v.push(...add(add(add(from, mul(d, l)), mul(side, x + a * k)), mul(back, y + b * k))); n.push(...norm(add(mul(side, a), mul(back, b)))); w.push(l, j === M ? round + 0.1 : c, which);
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = at + i * (M + 1) + j, b = a + M + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  for (const end of [0, N]) { // the sawn ends
    const m = v.length / 3, s = end ? 1 : -1; v.push(...add(from, mul(d, (end / N) * length))); n.push(...mul(d, s)); w.push(0, 0, which + 10);
    for (let j = 0; j <= M; j++) { const o = (at + end * (M + 1) + (j % M)) * 3; v.push(v[o], v[o + 1], v[o + 2]); n.push(...mul(d, s)); w.push(ring[j % M][0], ring[j % M][1], which + 10); }
    for (let j = 0; j < M; j++) ix.push(m, m + 1 + j, m + 2 + j);
  }
}

/** A smooth line through points. */
const line = (p: V3[], t: number): V3 => {
  const k = clamp(t) * (p.length - 1), i = Math.min(p.length - 2, Math.floor(k)), f = k - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
  return [0, 1, 2].map((m) => 0.5 * (2 * b[m] + (c[m] - a[m]) * f + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * f * f + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * f * f * f)) as V3;
};

const MAIN: V3[] = [[0.60, -4.6, 0.10], [0.50, -3.5, 0.02], [0.10, -2.9, 0.10], [-0.42, -2.45, 0.08], [-0.60, -2.1, -0.25], [-0.10, -1.75, -0.66], [0.40, -1.42, -0.40], [0.44, -1.18, -0.38], [-0.05, -0.92, -0.66], [-0.56, -0.70, -0.34], [-0.60, -0.48, 0.0], [-0.27, -0.20, 0.10], [0.13, 0.06, 0.11], [0.40, 0.32, 0.06], [0.45, 0.60, 0.04], [0.30, 0.84, 0.08], [0.10, 1.00, 0.08], [0, 1.09, 0.10]];
const LEFT: V3[] = [[0.42, 0.72, 0.05], [0.20, 1.02, 0.07], [-0.12, 1.36, 0.06], [-0.40, 1.68, 0.08], [-0.56, 1.92, 0.05], [-0.53, 2.18, 0.08]];
const RIGHT: V3[] = [[0.10, 1.00, 0.07], [0.22, 1.30, 0.07], [0.36, 1.54, 0.07], [0.43, 1.68, 0.11]];
const LOW: V3[] = [[-0.60, -0.48, 0], [-0.80, -0.30, 0.10], [-0.84, 0.02, 0.12], [-0.74, 0.22, 0.12]];

function vine() {
  const c: number[] = [], n: number[] = [], ix: number[] = [], S = 8;
  const tube = (p: V3[], r0: number, r1: number, t0: number, t1: number, steps: number, swell = 0) => {
    const at = c.length / 4;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, m = line(p, t), d = norm(sub(line(p, Math.min(1, t + 0.01)), line(p, Math.max(0, t - 0.01)))), x = norm(cross(d, [0.13, 0.2, 1])), y = cross(d, x), knob = 1 + 0.10 * Math.sin(i * 1.7) + (i % 6 === 0 ? 0.16 : 0), r = (mix(r0, r1, t) * knob + swell * Math.max(0, t * steps - steps + 2) * 0.5) * (i === steps ? 0.4 : 1);
      for (let j = 0; j <= S; j++) { const a = (j / S) * 2 * Math.PI; c.push(...m, mix(t0, t1, t)); n.push(...add(mul(x, Math.cos(a)), mul(y, Math.sin(a))), r); }
    }
    for (let i = 0; i < steps; i++) for (let j = 0; j < S; j++) { const a = at + i * (S + 1) + j, b = a + S + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    // thorns: broad at the foot, bent down the stem
    for (let k = 3; k < steps - 1; k += 2 + Math.floor(rnd() * 3)) {
      const t = k / steps, m = line(p, t), d = norm(sub(line(p, Math.min(1, t + 0.01)), line(p, Math.max(0, t - 0.01)))), a = rnd() * 6.28, x = norm(cross(d, [0.13, 0.2, 1])), y = cross(d, x), o = add(mul(x, Math.cos(a)), mul(y, Math.sin(a))), r = mix(r0, r1, t), long = 0.034 + 0.026 * rnd(), side = cross(d, o), b0 = c.length / 4;
      const tip = add(mul(o, r + long), mul(d, -long * 0.55));
      for (const f of [add(mul(o, r * 0.7), mul(d, 0.026)), add(mul(o, r * 0.7), mul(side, 0.012)), add(mul(o, r * 0.7), mul(d, -0.022)), add(mul(o, r * 0.7), mul(side, -0.012)), tip]) { const l = Math.hypot(...f); c.push(...m, mix(t0, t1, t) + 2); n.push(...mul(f, 1 / l), l); }
      for (let j = 0; j < 4; j++) ix.push(b0 + j, b0 + ((j + 1) % 4), b0 + 4);
    }
  };
  tube(MAIN, 0.044, 0.026, 0, 0.8, 130, 0.034); tube(LEFT, 0.022, 0.010, 0.62, 1, 34); tube(RIGHT, 0.021, 0.015, 0.72, 0.95, 20, 0.014); tube(LOW, 0.018, 0.009, 0.5, 0.9, 20);
  return { c, n, ix };
}

/** Leaves, five or three together on a small stalk: place and length, the way it points and its width, the way it faces and when it comes. */
function leaves() {
  const a: number[] = [], b: number[] = [], c: number[] = [];
  const one = (p: V3, d: V3, n: V3, long: number, when: number) => { a.push(...p, long); b.push(...norm(d), long * (0.60 + 0.08 * rnd())); c.push(...norm(n), when + 0.08 * rnd()); };
  const spray = (p: V3, d: V3, n: V3, size: number, when: number, pairs = 2) => {
    size *= 1.3; const D = norm(d), N = norm(sub(n, mul(D, n[0] * D[0] + n[1] * D[1] + n[2] * D[2]))), S = cross(D, N), long = size * (0.35 + 0.42 * pairs);
    one(add(p, mul(D, long)), add(D, mul(N, -0.18)), add(N, mul(D, 0.18)), size * 1.1, when);
    for (let k = 0; k < pairs; k++) for (const s of [1, -1]) one(add(p, mul(D, long * (0.30 + (0.56 * k) / Math.max(1, pairs - 1)))), add(add(mul(D, 0.62), mul(S, s * 0.9)), mul(N, 0.10 - 0.25 * rnd())), add(N, mul(S, -s * (0.25 + 0.2 * rnd()))), size * (0.82 + 0.16 * k), when + 0.05 * k);
  };
  // behind the rose, as they are engraved
  spray([0.08, 1.02, 0.07], [0.86, -0.20, 0.10], [0.1, 0.3, 1], 0.27, 0.20); spray([-0.05, 1.05, 0.06], [-0.92, -0.30, 0.18], [-0.1, 0.35, 1], 0.26, 0.24); spray([-0.12, 1.30, 0.06], [-0.80, 0.62, 0.12], [0, 0.2, 1], 0.25, 0.30);
  spray([0.05, 0.98, 0.07], [0.30, -0.95, 0.24], [0, 0.35, 1], 0.24, 0.28); spray([0.14, 1.30, 0.06], [0.20, 0.95, 0.12], [0.1, 0, 1], 0.23, 0.34);
  spray([-0.50, 1.80, 0.06], [-0.75, 0.55, 0.30], [0.1, 0.4, 1], 0.20, 0.44); spray([-0.53, 2.16, 0.08], [-0.2, 0.9, 0.35], [0, -0.2, 1], 0.17, 0.52, 1); spray([-0.36, 1.62, 0.08], [0.5, 0.75, 0.32], [0, 0, 1], 0.16, 0.48, 1);
  spray([0.42, 1.62, 0.08], [0.9, -0.1, 0.25], [0, 0.4, 1], 0.18, 0.46, 1); spray([0.45, 0.62, 0.04], [0.92, 0.32, 0.24], [0, 0.4, 1], 0.22, 0.36); spray([0.43, 0.40, 0.06], [0.75, -0.55, 0.30], [0.1, 0.4, 1], 0.19, 0.40, 1);
  spray([-0.76, 0.18, 0.12], [-0.10, 0.92, 0.25], [0, 0, 1], 0.24, 0.50); spray([-0.82, -0.12, 0.10], [-0.85, -0.25, 0.30], [0, 0.4, 1], 0.20, 0.46, 1); spray([-0.60, -0.50, 0.0], [-0.55, -0.82, 0.25], [0, 0.4, 1], 0.22, 0.42);
  spray([0.0, -0.02, 0.10], [0.25, -0.85, 0.40], [0, 0.4, 1], 0.19, 0.44, 1); spray([0.42, -1.15, -0.30], [0.9, 0.25, 0.5], [0, 0.4, 1], 0.21, 0.46); spray([0.42, -1.45, -0.3], [0.85, -0.35, 0.45], [0, 0.4, 1], 0.20, 0.5, 1); spray([-0.45, -2.4, 0.08], [-0.8, 0.3, 0.3], [0, 0.4, 1], 0.24, 0.5); spray([0.2, -3.0, 0.1], [0.6, 0.55, 0.45], [0, 0.4, 1], 0.24, 0.52);
  return { a: new Float32Array(a), b: new Float32Array(b), c: new Float32Array(c), count: a.length / 4 };
}

/** A rose from its heart outwards, then its five sepals: which way each petal lies, how far from the middle it starts, how long and wide it is; how it leans shut and open, where it comes in the order, and its own number. */
function petals() {
  const a: number[] = [], b: number[] = [], N = 30;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), o = rnd(), out = t ** 1.15;
    a.push(i * 2.39996 + (o - 0.5) * 0.35, mix(0.030, 0.13, t), mix(0.56, 1.00, Math.min(1, t * 1.25)) * (0.95 + 0.1 * o), mix(0.34, 0.80, Math.min(1, t * 1.35)));
    b.push(mix(-0.10, 0.06, t), mix(0.02, 1.32, out) + (o - 0.5) * 0.12, t, o);
  }
  for (let i = 0; i < 5; i++) { a.push((i / 5) * 6.283 + 0.4, 0.185, 0.80, 0.15); b.push(0.12, 2.15, 1, 2 + rnd()); }
  return { a: new Float32Array(a), b: new Float32Array(b), count: N + 5 };
}

const grid = (gl: WebGL2RenderingContext, nu: number, nv: number, many: Float32Array[], count: number, round = false): Mesh => {
  const v: number[] = [], ix: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) v.push((i / nu) * 2 - 1, round ? Math.sin((j / nv) * Math.PI * 0.5) : j / nv);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, a + 1, b + 1, a, b + 1, b); }
  return mesh(gl, [[0, 2, new Float32Array(v)], ...many.map((d, i) => [i + 1, 4, d, 1] as [number, number, Float32Array, number])], new Uint16Array(ix), count);
};

export function garden(gl: WebGL2RenderingContext): Garden {
  const v: number[] = [], n: number[] = [], w: number[] = [], ix: number[] = [];
  timber(v, n, w, ix, [-0.065, -5.2, -0.28], [-0.065, 2.65, -0.28], [1, 0, 0], 0.73, 0.52, 0);
  timber(v, n, w, ix, [-1.64, 1.252, -0.27], [1.545, 1.252, -0.27], [0, 1, 0], 0.745, 0.53, 1);
  const s = vine(), l = leaves(), p = petals(), rain: number[] = [];
  for (let i = 0; i < 620; i++) rain.push(rnd(), rnd(), rnd(), rnd());
  return {
    timber: mesh(gl, [[0, 3, new Float32Array(v)], [1, 3, new Float32Array(n)], [2, 3, new Float32Array(w)]], new Uint16Array(ix)),
    vine: mesh(gl, [[0, 4, new Float32Array(s.c)], [1, 4, new Float32Array(s.n)]], new Uint16Array(s.ix)),
    leaves: grid(gl, 4, 8, [l.a, l.b, l.c], l.count), petals: grid(gl, 14, 18, [p.a, p.b], p.count, true),
    rain: mesh(gl, [[0, 2, new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1])], [1, 4, new Float32Array(rain), 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), 620),
  };
}

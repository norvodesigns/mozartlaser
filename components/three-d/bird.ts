// A dove, feather by feather. It looks towards -x, y is up, and +z is its side towards us; lengths are metres, so it is some
// 33 cm long. The body and what lies on it are made once; the wings and the tail are laid anew for each frame, every feather
// where the bones of that moment put it.

import { mesh, type Mesh } from './gl';
import { add, clamp, cross, mix, mul, norm, smooth, type V3 } from './math';

/** How it holds itself: each wing's lift and how much further its hand is bent (radians), how far they are open, the tail, how far the head is bowed, and for each wing how far it is swept back and turned; and the tail's own roll. */
export type Hold = { lift: [number, number]; hand: number; open: number; pitch: number; bend: number; fan: number; tail: number; head: number; sweep?: [number, number]; twist?: [number, number]; roll?: number };
/** One moment of its flight. `beat` goes round once for each wingbeat; `much` is how hard it beats, 0 gliding. */
export function flying(beat: number, much: number, glide = 0.16): Hold {
  const c = Math.cos(beat), s = Math.sin(beat), up = Math.max(0, -s); // -s > 0: on the way up
  return {
    lift: [mix(glide, 0.36 + 0.92 * c, much), mix(glide, 0.36 + 0.92 * c, much)], hand: mix(-0.06, 0.42 * s - 0.10 * c, much), open: 1 - 0.52 * up * much, pitch: mix(0.05, 0.34 * s, much), bend: mix(0.10, 0.34 * Math.max(0, s) - 0.10 * up, much),
    fan: mix(0.30, 0.42, much), tail: mix(-0.04, -0.10 + 0.08 * c, much), head: 0.05,
  };
}

const AXIS: [x: number, y: number, r: number][] = [
  [-0.1500, 0.0330, 0.0020], [-0.1480, 0.0336, 0.0085], [-0.1420, 0.0350, 0.0142], [-0.1310, 0.0362, 0.0180], [-0.1180, 0.0340, 0.0176], [-0.1040, 0.0280, 0.0172], [-0.0880, 0.0185, 0.0212],
  [-0.0660, 0.0070, 0.0300], [-0.0400, -0.0020, 0.0368], [-0.0100, -0.0045, 0.0378], [0.0200, -0.0020, 0.0335], [0.0500, 0.0030, 0.0255], [0.0780, 0.0070, 0.0172], [0.1000, 0.0095, 0.0105],
];
/** The body so far along (0 at the face, 1 at the root of the tail): its middle and how thick it is. */
const body = (t: number) => { const k = clamp(t) * (AXIS.length - 1), i = Math.min(AXIS.length - 2, Math.floor(k)), f = k - i, e = f * f * (3 - 2 * f), a = AXIS[i], b = AXIS[i + 1]; return [mix(a[0], b[0], f), mix(a[1], b[1], e), mix(a[2], b[2], e)] as const; };
const on = (t: number, a: number): V3 => { const [x, y, r] = body(t); return [x, y + r * 1.05 * Math.cos(a), r * Math.sin(a)]; };

/** Four numbers and four numbers and four: its root and length, the way it points and its width, the way it faces and what it is. */
export type Plume = { p: V3; long: number; d: V3; wide: number; n: V3; kind: number };
// kinds: 0 a small feather of the body, 1 a covert, 2 a flight feather, 3 a tail feather; the fraction is how far it bends.
const pack = (list: Plume[]) => { const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 4), c = new Float32Array(list.length * 4); list.forEach((f, i) => { a.set([...f.p, f.long], i * 4); b.set([...f.d, f.wide], i * 4); c.set([...f.n, f.kind], i * 4); }); return [a, b, c]; };

const S0: V3 = [-0.052, 0.0165, 0.024];
/** All the feathers of one wing at this moment. `s` is 1 for the side towards us and -1 for the other. */
export function wing(h: Hold, s: 1 | -1, out: Plume[]) {
  const side = s > 0 ? 0 : 1, e = h.lift[side], w = e + h.hand, k = h.open, back = h.sweep?.[side] ?? 0, twist = h.twist?.[side] ?? 0, cb = Math.cos(back), sb = Math.sin(back);
  const A1: V3 = [0, Math.sin(e), s * Math.cos(e)], A2: V3 = [0, Math.sin(w), s * Math.cos(w)], F: V3 = [1, 0, 0], O1 = add(mul(A1, cb), mul(F, sb)), O2 = add(mul(A2, cb), mul(F, sb)), X1 = add(mul(F, cb), mul(A1, -sb)), X2 = add(mul(F, cb), mul(A2, -sb)), N1: V3 = [0, Math.cos(e), -s * Math.sin(e)], N2: V3 = [0, Math.cos(w), -s * Math.sin(w)];
  const tilt = (x: V3, n: V3, a: number): [V3, V3] => [add(mul(x, Math.cos(a)), mul(n, Math.sin(a))), add(mul(n, Math.cos(a)), mul(x, -Math.sin(a)))];
  const [B1, M1] = tilt(X1, N1, h.pitch * 0.45 + twist), [B2, M2] = tilt(X2, N2, h.pitch + twist), S: V3 = [S0[0], S0[1], S0[2] * s];
  const E = add(S, mul(norm(add(mul(O1, 0.45 + 0.3 * k), mul(B1, 0.62 - 0.18 * k))), 0.052)), W = add(E, mul(norm(add(mul(O1, 0.55 + 0.4 * k), mul(B1, 0.30 - 0.78 * k))), 0.078)), H = add(W, mul(norm(add(mul(O2, 0.42 + 0.58 * k), mul(B2, 0.95 - 0.80 * k))), 0.066));
  const at = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], put = (p: V3, d: V3, long: number, wide: number, n: V3, kind: number) => out.push({ p, d: norm(d), long, wide, n: norm(n), kind });
  const hand = (t: number) => mix(0.24, 1.42, Math.pow(t, 0.82)) * mix(0.42, 1, k), P = (t: number): V3 => add(mul(B2, Math.cos(hand(t))), mul(O2, Math.sin(hand(t))));
  const LONG = [0.118, 0.124, 0.131, 0.140, 0.150, 0.161, 0.170, 0.175, 0.172, 0.158], b = h.bend;
  for (let j = 0; j < 10; j++) { const t = j / 9; put(add(at(W, H, t * 0.96), mul(M2, -0.0008 * j)), P(t), LONG[j], mix(0.030, 0.0185, t), add(M2, mul(B2, 0.06)), 2 + clamp(b * (0.5 + 0.5 * t) * 0.9 + 0.3, 0, 0.99)); }
  for (let j = 0; j < 11; j++) { const t = (j + 0.5) / 11; put(add(at(E, W, t), mul(M1, 0.0008 * (10 - j))), add(B1, mul(O1, mix(-0.02, 0.24, t * k))), mix(0.112, 0.117, t), 0.029, M1, 2 + clamp(b * 0.4 + 0.3, 0, 0.99)); }
  for (let j = 0; j < 5; j++) { const t = (j + 0.4) / 5; put(add(at(S, E, t), mul(M1, 0.004 + 0.0012 * (5 - j))), add(B1, mul(O1, -0.10 + 0.08 * t)), mix(0.098, 0.108, t), 0.033, M1, 2.36); }
  for (const under of [1, -1]) {
    const n1 = mul(M1, under), n2 = mul(M2, under), z = under > 0 ? 1 : 0.55;
    for (let j = 0; j < 9; j++) { const t = (j + 0.3) / 9; put(add(at(W, H, t), mul(n2, 0.0035 * z)), P(t * 0.96), mix(0.058, 0.044, t) * (under > 0 ? 1 : 1.12), 0.021, n2, 1.34); }
    for (let j = 0; j < 14; j++) { const t = (j + 0.5) / 14; put(add(at(E, W, t), mul(n1, 0.0045 * z)), add(B1, mul(O1, 0.16 * t * k)), 0.056, 0.024, n1, 1.34); }
    for (let j = 0; j < 7; j++) { const t = j / 7; put(add(at(S, E, t), mul(n1, 0.0075 * z)), add(B1, mul(O1, -0.06)), 0.060, 0.026, n1, 1.36); }
    for (let r = 0; r < (under > 0 ? 4 : 2); r++) for (let j = 0; j < 20; j++) {
      const t = (j + (r % 2) * 0.5) / 19.5, arm = t < 0.30 ? at(S, E, t / 0.30) : t < 0.74 ? at(E, W, (t - 0.30) / 0.44) : at(W, H, (t - 0.74) / 0.30), B = t < 0.74 ? B1 : B2, M = t < 0.74 ? n1 : n2, O = t < 0.74 ? O1 : O2;
      put(add(add(arm, mul(B, -0.006 - 0.0052 * r * (1 - 0.5 * t))), mul(M, (0.0085 - 0.0014 * r) * z)), add(B, mul(O, (t < 0.74 ? 0.10 : 0.62) * k)), mix(0.040, 0.026, t) * (1 - 0.13 * r), mix(0.021, 0.015, t), add(M, mul(B, -0.10 * r)), 1.36);
    }
  }
  for (let j = 0; j < 3; j++) put(add(W, mul(M2, 0.006 + 0.001 * j)), add(mul(O2, 0.75), mul(B2, 0.75 - 0.16 * j)), 0.040 + 0.005 * j, 0.012, M2, 1.36);
}
export function tail(h: Hold, out: Plume[]) {
  const cr = Math.cos(h.roll ?? 0), sr = Math.sin(h.roll ?? 0), ct = Math.cos(h.tail), st = Math.sin(h.tail), up: V3 = [0, cr, -sr];
  const way = (a: number, k = 1): V3 => { const y = st * k, z = Math.sin(a); return [Math.cos(a) * ct, y * cr + z * sr, z * cr - y * sr]; };
  for (let j = 0; j < 12; j++) { const t = (j - 5.5) / 5.5, d = way(t * h.fan * 1.25), y = -0.0007 * Math.abs(j - 5.5), z = 0.009 * t; out.push({ p: [0.078, 0.0095 + y * cr + z * sr, z * cr - y * sr], long: 0.128 - 0.010 * Math.abs(t) ** 2, d, wide: 0.031, n: norm(cross(cross(d, up), d)), kind: 3.36 }); }
  for (const under of [1, -1]) for (let j = 0; j < 9; j++) { const t = (j - 4) / 4, z = 0.010 * t, y = under * 0.0075; out.push({ p: [0.062, 0.0095 + y * cr + z * sr, z * cr - y * sr], long: 0.062, d: norm(add(way(t * h.fan * 1.1, 0.8), mul(up, -under * 0.05))), wide: 0.024, n: mul(up, under), kind: 1.36 }); }
}

const feather = (gl: WebGL2RenderingContext, n: number, steps: number, data: Float32Array[], dynamic: boolean): Mesh => {
  const v: number[] = [], ix: number[] = [];
  for (let j = 0; j <= steps; j++) for (const u of [-1, 0, 1]) v.push(u, j / steps);
  for (let j = 0; j < steps; j++) for (const u of [0, 1]) { const a = j * 3 + u; ix.push(a, a + 1, a + 4, a, a + 4, a + 3); }
  return mesh(gl, [[0, 2, new Float32Array(v)], [1, 4, data[0], 1], [2, 4, data[1], 1], [3, 4, data[2], 1]], new Uint16Array(ix), n, dynamic);
};

export type Bird = { wings: Mesh; coat: Mesh; body: Mesh; one: Mesh; count: number };
export function dove(gl: WebGL2RenderingContext): Bird {
  // what lies on the body: rows of small feathers, each over the next
  const coat: Plume[] = [];
  let q = 91; const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647) - 0.5;
  for (let i = 0; i < 46; i++) {
    const t = 0.055 + (i / 45) ** 0.92 * 0.93, r = body(t)[2], n = Math.max(9, Math.round(10 + r * 420));
    for (let j = 0; j < n; j++) {
      const a = ((j + (i % 2) * 0.5 + rnd() * 0.3) / n) * 2 * Math.PI, e = 0.012, p = on(t, a), d = norm(add(on(Math.min(1, t + e), a), mul(on(Math.max(0, t - e), a), -1))), o = norm([0, Math.cos(a), Math.sin(a)]), side = cross(d, o), m = norm(cross(side, d));
      coat.push({ p: add(p, mul(o, -0.0006)), long: mix(0.0065, 0.027, smooth(0.10, 0.62, t)) * (1 + rnd() * 0.25), d: norm(add(add(d, mul(o, 0.035)), mul(side, rnd() * 0.22))), wide: mix(0.0055, 0.0175, smooth(0.10, 0.6, t)), n: m, kind: 0.34 });
    }
  }
  // the body under them, the beak, the eyes, the feet drawn up
  const v: number[] = [], nor: number[] = [], kind: number[] = [], ix: number[] = [], R = 60, C = 28;
  const patch = (rows: number, cols: number, at: (i: number, j: number) => V3, what: number, turn = 1) => {
    const base = v.length / 3;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const p = at(i, j), a = at(Math.max(0, i - 1), j), b = at(Math.min(rows, i + 1), j), c = at(i, j - 1), d = at(i, j + 1); v.push(...p); nor.push(...mul(norm(cross(add(b, mul(a, -1)), add(d, mul(c, -1)))), turn)); kind.push(what); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = base + i * (cols + 1) + j, b = a + cols + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  };
  patch(R, C, (i, j) => on(i / R, (j / C) * 2 * Math.PI), 0, -1);
  const cone = (from: V3, to: V3, r0: number, r1: number, what: number, flat = 1) => { const d = norm(add(to, mul(from, -1))), x = norm(cross(d, [0, 0, 1])), y = cross(d, x); patch(6, 12, (i, j) => { const t = i / 6, a = (j / 12) * 2 * Math.PI, r = mix(r0, r1, t ** 1.6) * (i === 6 ? 0.2 : 1); return add(add(from, mul(add(to, mul(from, -1)), t)), add(mul(x, r * Math.cos(a) * flat), mul(y, r * Math.sin(a)))); }, what, -1); };
  cone([-0.1455, 0.0338, 0], [-0.1655, 0.0288, 0], 0.0047, 0.0012, 2); cone([-0.1445, 0.0306, 0], [-0.1630, 0.0276, 0], 0.0038, 0.0010, 2);
  for (const s of [-1, 1]) {
    patch(8, 14, (i, j) => { const a = (i / 8) * Math.PI, b = (j / 14) * 2 * Math.PI, r = 0.0036; return [-0.1385 + r * Math.sin(a) * Math.cos(b), 0.0385 + r * Math.sin(a) * Math.sin(b), s * (0.0147 + r * 0.8 * Math.cos(a))]; }, 1, 1);
    for (let k = 0; k < 3; k++) cone([0.022, -0.0355, s * 0.011], [0.040 + 0.004 * k, -0.0385 - 0.002 * k, s * (0.007 + 0.005 * k)], 0.0030, 0.0014, 3);
    cone([0.004, -0.030, s * 0.012], [0.022, -0.0360, s * 0.011], 0.0038, 0.0030, 3);
  }
  const first: Plume[] = [], h = flying(0, 1); wing(h, 1, first); wing(h, -1, first); tail(h, first);
  return {
    one: feather(gl, 1, 14, pack([{ p: [-0.055, 0, 0], long: 0.11, d: [1, 0, 0], wide: 0.026, n: [0, 1, 0], kind: 2.42 }]), false), // the one it loses
    wings: feather(gl, first.length, 9, pack(first), true), coat: feather(gl, coat.length, 4, pack(coat), false), count: first.length,
    body: mesh(gl, [[0, 3, new Float32Array(v)], [1, 3, new Float32Array(nor)], [2, 1, new Float32Array(kind)]], new Uint16Array(ix)),
  };
}
/** Lays the wings and the tail the way it holds them now. */
export function hold(gl: WebGL2RenderingContext, bird: Bird, h: Hold) {
  const all: Plume[] = [];
  wing(h, 1, all); wing(h, -1, all); tail(h, all);
  pack(all).forEach((d, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, bird.wings.buffers[1 + i]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); });
}

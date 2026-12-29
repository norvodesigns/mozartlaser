// The few pieces of 3D maths the scenes use. Quaternions are [x, y, z, w];
// matrices are column-major Float32Arrays, the way WebGL reads them.

export type V3 = [number, number, number];
export type Q4 = [number, number, number, number];
/** Where a piece sits in front of the camera: inches, camera at the origin looking down -z. */
export type Pose = { p: V3; q: Q4 };

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const ease = (t: number) => {
  const x = clamp(t);
  return x * x * x * (x * (6 * x - 15) + 10);
};

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => mul(a, 1 / (len(a) || 1));
export const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export const qmul = (a: Q4, b: Q4): Q4 => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const qconj = (q: Q4): Q4 => [-q[0], -q[1], -q[2], q[3]];
export const axis = (v: V3, angle: number): Q4 => {
  const s = Math.sin(angle / 2);
  return [v[0] * s, v[1] * s, v[2] * s, Math.cos(angle / 2)];
};
export const euler = (x: number, y: number, z: number): Q4 =>
  qmul(axis([0, 0, 1], z), qmul(axis([1, 0, 0], x), axis([0, 1, 0], y)));
/** Rotate v by q. */
export const qrot = (q: Q4, v: V3): V3 => {
  const u: V3 = [q[0], q[1], q[2]];
  const t = mul(cross(u, v), 2);
  return add(add(v, mul(t, q[3])), cross(u, t));
};
export const slerp = (a: Q4, b: Q4, t: number): Q4 => {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const s = d < 0 ? -1 : 1;
  d *= s;
  let ka = 1 - t;
  let kb = t;
  if (d < 0.9995) {
    const th = Math.acos(d);
    ka = Math.sin((1 - t) * th) / Math.sin(th);
    kb = Math.sin(t * th) / Math.sin(th);
  }
  kb *= s;
  const q: Q4 = [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb, a[3] * ka + b[3] * kb];
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
};
export const mixPose = (a: Pose, b: Pose, t: number): Pose =>
  t <= 0 ? a : t >= 1 ? b : { p: mix3(a.p, b.p, t), q: slerp(a.q, b.q, t) };

/** Quaternion from the three rows of a rotation matrix. */
function fromRows(r: V3, u: V3, f: V3): Q4 {
  const [m00, m01, m02] = r;
  const [m10, m11, m12] = u;
  const [m20, m21, m22] = f;
  const t = m00 + m11 + m22;
  if (t > 0) {
    const s = 0.5 / Math.sqrt(t + 1);
    return [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s];
  }
  if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    return [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s];
  }
  if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    return [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s];
  }
  const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
  return [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s];
}

/** The piece's pose for a camera at `eye` looking at `target`, both measured on the piece itself. */
export function lookAt(eye: V3, target: V3, up: V3): Pose {
  const f = norm(sub(eye, target));
  const r = norm(cross(up, f));
  const u = cross(f, r);
  const q = fromRows(r, u, f);
  return { p: mul(qrot(q, eye), -1), q };
}

export function poseMatrix({ p, q }: Pose, out: Float32Array): Float32Array {
  const [x, y, z, w] = q;
  out[0] = 1 - 2 * (y * y + z * z);
  out[1] = 2 * (x * y + z * w);
  out[2] = 2 * (x * z - y * w);
  out[3] = 0;
  out[4] = 2 * (x * y - z * w);
  out[5] = 1 - 2 * (x * x + z * z);
  out[6] = 2 * (y * z + x * w);
  out[7] = 0;
  out[8] = 2 * (x * z + y * w);
  out[9] = 2 * (y * z - x * w);
  out[10] = 1 - 2 * (x * x + y * y);
  out[11] = 0;
  out[12] = p[0];
  out[13] = p[1];
  out[14] = p[2];
  out[15] = 1;
  return out;
}

/** Catmull-Rom through points, t in 0..n-1. */
export function curve(pts: V3[], t: number): V3 {
  const n = pts.length - 1;
  const i = Math.min(n - 1, Math.max(0, Math.floor(t)));
  const f = t - i;
  const a = pts[Math.max(0, i - 1)];
  const b = pts[i];
  const c = pts[i + 1];
  const d = pts[Math.min(n, i + 2)];
  const h = (k: 0 | 1 | 2) =>
    0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f);
  return [h(0), h(1), h(2)];
}

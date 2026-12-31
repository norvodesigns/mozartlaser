// Things built out of boxes and beams, for the worlds that have buildings, boats and bridges in them.

import { mesh, type Mesh } from './gl';
import { add, cross, len, mul, norm, sub, type V3 } from './math';

/** Colour, and a number a scene's own shader may read as what the thing is made of. */
export type Paint = [r: number, g: number, b: number, kind: number];

export class Solid {
  private p: number[] = [];
  private n: number[] = [];
  private c: number[] = [];
  private i: number[] = [];

  /** A flat patch, its corners going round. */
  quad(a: V3, b: V3, c: V3, d: V3, paint: Paint, normal?: V3) {
    const at = this.p.length / 3, n = normal ?? norm(cross(sub(b, a), sub(d, a)));
    for (const v of [a, b, c, d]) { this.p.push(...v); this.n.push(...n); this.c.push(...paint); }
    this.i.push(at, at + 1, at + 2, at, at + 2, at + 3);
    return this;
  }
  tri(a: V3, b: V3, c: V3, paint: Paint) {
    const at = this.p.length / 3, n = norm(cross(sub(b, a), sub(c, a)));
    for (const v of [a, b, c]) { this.p.push(...v); this.n.push(...n); this.c.push(...paint); }
    this.i.push(at, at + 1, at + 2);
    return this;
  }
  /** A box with its middle at `m`, standing square to the world; `top` narrows its upper end. */
  box(m: V3, size: V3, paint: Paint, top = 1) {
    const [x, y, z] = m, [a, b, c] = mul(size, 0.5), t = top;
    const v = (i: number, j: number, k: number): V3 => [x + i * a * (j > 0 ? t : 1), y + j * b, z + k * c * (j > 0 ? t : 1)];
    this.quad(v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1), paint); this.quad(v(1, -1, -1), v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1), paint);
    this.quad(v(1, -1, 1), v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), paint); this.quad(v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1), paint);
    this.quad(v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1), paint); this.quad(v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1), paint);
    return this;
  }
  /** A straight beam from one point to another, `w` wide and `h` high. */
  beam(a: V3, b: V3, w: number, h: number, paint: Paint, up: V3 = [0, 1, 0]) {
    const d = sub(b, a), t = mul(d, 1 / (len(d) || 1)), side = norm(cross(t, Math.abs(t[0] * up[0] + t[1] * up[1] + t[2] * up[2]) > 0.99 ? [1, 0, 0] : up)), top = cross(side, t);
    const v = (q: V3, i: number, j: number): V3 => add(q, add(mul(side, (i * w) / 2), mul(top, (j * h) / 2)));
    ([[1, -1, 1, 1], [-1, 1, -1, -1], [1, 1, -1, 1], [-1, -1, 1, -1]] as const).forEach(([i, j, k, l]) => this.quad(v(a, i, j), v(b, i, j), v(b, k, l), v(a, k, l), paint));
    this.quad(v(a, -1, -1), v(a, 1, -1), v(a, 1, 1), v(a, -1, 1), paint); this.quad(v(b, 1, -1), v(b, -1, -1), v(b, -1, 1), v(b, 1, 1), paint);
    return this;
  }
  /** Round about the y axis: `rings` are [radius, height], from the foot up. */
  lathe(m: V3, rings: [r: number, y: number][], paint: Paint, sides = 12) {
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < sides; i++) {
      const [r0, y0] = rings[k], [r1, y1] = rings[k + 1], at = this.p.length / 3, slope = (r0 - r1) / (Math.abs(y1 - y0) || 1);
      for (const [r, y, j] of [[r0, y0, i], [r0, y0, i + 1], [r1, y1, i + 1], [r1, y1, i]]) {
        const a = (j / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        this.p.push(m[0] + r * c, m[1] + y, m[2] - r * s); this.n.push(...norm([c, slope, -s])); this.c.push(...paint);
      }
      this.i.push(at, at + 1, at + 2, at, at + 2, at + 3);
    }
    return this;
  }
  /** Ground: its height over a grid, smooth from point to point. */
  land(x0: number, x1: number, nx: number, z0: number, z1: number, nz: number, high: (x: number, z: number) => number, paint: Paint) {
    const at = this.p.length / 3, dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * dx, z = z0 + j * dz, e = Math.min(Math.abs(dx), Math.abs(dz)) * 0.6;
      this.p.push(x, high(x, z), z); this.c.push(...paint);
      this.n.push(...norm([high(x - e, z) - high(x + e, z), 2 * e, high(x, z - e) - high(x, z + e)]));
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = at + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; this.i.push(a, c, b, b, c, d); }
    return this;
  }
  /** Any surface given point by point, `at` for i up to n and j up to m. */
  sheet(n: number, m: number, at: (i: number, j: number) => V3, paint: Paint, up: 1 | -1 = 1) {
    const base = this.p.length / 3;
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      this.p.push(...at(i, j)); this.c.push(...paint);
      this.n.push(...mul(norm(cross(sub(at(Math.min(n, i + 1), j), at(Math.max(0, i - 1), j)), sub(at(i, Math.min(m, j + 1)), at(i, Math.max(0, j - 1))))), up));
    }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; this.i.push(a, b, d, a, d, c); }
    return this;
  }
  /** The same for a surface that takes long to work out: every point is asked for once. `paint` may differ from point to point. */
  skin(n: number, m: number, at: (i: number, j: number) => V3, paint: Paint | ((p: V3, i: number, j: number) => Paint), up: 1 | -1 = 1) {
    const base = this.p.length / 3, all: V3[] = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) all.push(at(i, j));
    const get = (i: number, j: number) => all[Math.min(m, Math.max(0, j)) * (n + 1) + Math.min(n, Math.max(0, i))];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const p = get(i, j);
      this.p.push(...p); this.c.push(...(typeof paint === 'function' ? paint(p, i, j) : paint));
      this.n.push(...mul(norm(cross(sub(get(i + 1, j), get(i - 1, j)), sub(get(i, j + 1), get(i, j - 1)))), up));
    }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; this.i.push(a, b, d, a, d, c); }
    return this;
  }
  /** Takes in what another one is made of, moved, turned about its upright and made smaller or larger. */
  add(o: Solid, at: V3, turn = 0, size = 1) {
    const base = this.p.length / 3, c = Math.cos(turn), s = Math.sin(turn);
    for (let k = 0; k < o.p.length; k += 3) {
      const [x, y, z] = [o.p[k], o.p[k + 1], o.p[k + 2]], [u, v, w] = [o.n[k], o.n[k + 1], o.n[k + 2]];
      this.p.push(at[0] + size * (x * c + z * s), at[1] + size * y, at[2] + size * (z * c - x * s)); this.n.push(u * c + w * s, v, w * c - u * s);
    }
    for (const v of o.c) this.c.push(v);
    for (const v of o.i) this.i.push(v + base);
    return this;
  }

  /** The same seen in a mirror standing in the plane z = 0: the other side of anything that has two. */
  mirrored(): Solid {
    const o = new Solid();
    o.p = this.p.map((v, i) => (i % 3 === 2 ? -v : v)); o.n = this.n.map((v, i) => (i % 3 === 2 ? -v : v)); o.c = this.c.slice();
    for (let k = 0; k < this.i.length; k += 3) o.i.push(this.i[k], this.i[k + 2], this.i[k + 1]);
    return o;
  }
  /** Round about a line along x: `rings` are [radius, x], from the front to the back, closed where the radius is nought. */
  barrel([x, y, z]: V3, rings: [r: number, x: number][], paint: Paint, sides = 20) {
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < sides; i++) {
      const [r0, x0] = rings[k], [r1, x1] = rings[k + 1], at = this.p.length / 3, slope = Math.abs(x1 - x0) < 1e-4 ? (r1 > r0 ? 1e3 : -1e3) : (r1 - r0) / Math.abs(x1 - x0);
      for (const [r, u, j] of [[r0, x0, i], [r0, x0, i + 1], [r1, x1, i + 1], [r1, x1, i]]) {
        const a = (j / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        this.p.push(x + u, y + r * c, z + r * s); this.n.push(...norm([slope, c, s])); this.c.push(...paint);
      }
      this.i.push(at, at + 1, at + 2, at, at + 2, at + 3);
    }
    return this;
  }

  /** Rings of `n` points, one below the other, joined up all the way round; each with its own paint. */
  shell(n: number, rings: [at: (i: number) => V3, paint: Paint][]) {
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) {
      const at = this.p.length / 3, [p, a] = rings[k], [q, b] = rings[k + 1], [u, v, w, x] = [p(i), p(i + 1), q(i + 1), q(i)], m = norm(cross(sub(w, u), sub(x, v)));
      for (const [c, paint] of [[u, a], [v, a], [w, b], [x, b]] as [V3, Paint][]) { this.p.push(...c); this.n.push(...(m[1] < 0 ? mul(m, -1) : m)); this.c.push(...paint); }
      this.i.push(at, at + 1, at + 2, at, at + 2, at + 3);
    }
    return this;
  }

  /** Attributes 0 place, 1 which way it faces, 2 paint; and 3, where there are `many` of it: four numbers for each. */
  mesh(gl: WebGL2RenderingContext, many?: number[]): Mesh {
    const own: [number, number, Float32Array, number?][] = [[0, 3, new Float32Array(this.p)], [1, 3, new Float32Array(this.n)], [2, 4, new Float32Array(this.c)]];
    return mesh(gl, many ? [...own, [3, 4, new Float32Array(many), 1]] : own, new Uint32Array(this.i), many ? many.length / 4 : 0);
  }
}

/** Ropes, wires and masts: each a straight piece from a to b, so and so thick, drawn never thinner than a hair. */
export function wires(gl: WebGL2RenderingContext, list: [a: V3, b: V3, r: number][]): Mesh {
  const a: number[] = [], b: number[] = [];
  for (const [p, q, r] of list) { a.push(...p, r); b.push(...q); }
  return mesh(gl, [[0, 2, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1])], [1, 4, new Float32Array(a), 1], [2, 3, new Float32Array(b), 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), list.length);
}
/** Its place on the screen: as thick as it is, but at least `uThin` pixels, and then as faint as it is thin. */
export const WIRE_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aFrom; layout(location=2) in vec3 aTo;
uniform mat4 uP, uM; uniform vec2 uScreen; uniform float uThin;
out vec3 vPos, vAt; out float vAlpha, vSide;
void main(){
  vec4 a = uM*vec4(aFrom.xyz, 1.), b = uM*vec4(aTo, 1.);
  float n = -uP[3][2]/(1.-uP[2][2])*1.02; if (a.z > -n && b.z > -n) { gl_Position = vec4(2., 2., 2., 1.); return; }
  if (a.z > -n) a = mix(b, a, (-n-b.z)/(a.z-b.z)); else if (b.z > -n) b = mix(a, b, (-n-a.z)/(b.z-a.z));
  vec4 p = uP*a, q = uP*b; vec2 d = (q.xy/q.w-p.xy/p.w)*uScreen; d = length(d) > 1e-5 ? normalize(d) : vec2(1., 0.);
  vec4 c = aV.x > .5 ? q : p; vec3 m = aV.x > .5 ? b.xyz : a.xyz;
  float wide = aFrom.w*uP[1][1]*uScreen.y/c.w, w = max(wide, uThin); // half its width, in pixels
  vAlpha = min(1., wide/uThin); vSide = aV.y; vPos = m; vAt = mix(aFrom.xyz, aTo, aV.x);
  c.xy += vec2(-d.y, d.x)*aV.y*(w+.6)/uScreen*c.w; gl_Position = c;
}`;

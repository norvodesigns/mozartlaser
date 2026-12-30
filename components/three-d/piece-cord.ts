// The navy cord and tassel a bookmark hangs from: the ring through the hole, the cord, and the threads.
// The same as on the Adventurer's Bookmark (bookmark-scene.ts), for a bookmark of any size.

import { draw, mesh, type Mesh } from './gl';
import { add, cross, curve, dot, len, mix, mix3, mul, norm, qconj, qrot, smooth, sub, type Pose, type V3 } from './math';

const N_CORD = 9;
const N_TAIL = 8;
const SEG = 0.15;
const TAIL = 2.05 / N_TAIL;

export class Cord {
  /** From the hole to the tassel's tip, on the piece itself. */
  chain: V3[] = [];
  private ring: Mesh;
  private cord: Mesh;
  private neck: Mesh;
  private tail: Mesh;
  private top: number;
  private anchor: V3;
  private swing: V3 = [0, -1, 0];
  private swingV: V3 = [0, 0, 0];
  private trail: V3 = [0, -1, 0];
  private trailV: V3 = [0, 0, 0];
  private hook: V3 | null = null;
  private hookV: V3 = [0, 0, 0];

  constructor(private gl: WebGL2RenderingContext, private half: [number, number], private thick: number, hole: V3) {
    const z = -thick, hy = hole[1];
    this.top = half[1];
    this.anchor = [0.012, this.top + 0.24, 0.036];
    // as it lies in the product photo
    const one: V3[] = [[0, 0, z + 0.034], [0.019, 0, z + 0.058], [0.034, 0.008, 0.036], [0.092, 0.03, 0.044], [0.155, 0.085, 0.043], [0.188, 0.155, 0.042], [0.182, 0.215, 0.02], [0.128, 0.275, -0.02], [0.055, 0.305, -0.026]];
    const rp: V3[] = [...one, [0, 0.31, -0.028] as V3, ...one.slice(1).reverse().map(([x, y, w]): V3 => [-x, y, w])].map(([x, y, w]) => [x, hy + y, w]);
    const closed = [...rp, rp[0]];
    this.ring = this.tube(73, 9, false);
    this.fill(this.ring, Array.from({ length: 73 }, (_, i) => curve(closed, (i / 72) * (closed.length - 1))), () => 0.036, 9);
    this.cord = this.tube(40, 9, true);
    this.neck = this.tube(18, 10, true);

    const seed = (() => { let a = 7; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
    const NT = 250, NS = 13;
    const tv = new Float32Array((NS + 1) * 4), ti = new Uint16Array(NS * 6), tt = new Float32Array(NT * 4);
    for (let i = 0; i <= NS; i++) tv.set([-1, Math.pow(i / NS, 1.35), 1, Math.pow(i / NS, 1.35)], i * 4);
    for (let i = 0; i < NS; i++) ti.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6);
    for (let i = 0; i < NT; i++) tt.set([seed() * 6.283, Math.sqrt(0.08 + 0.92 * seed()), seed() * 2 - 1.4, seed()], i * 4);
    this.tail = mesh(gl, [[0, 2, tv], [1, 4, tt, 1]], ti, NT);
  }

  private tube(n: number, k: number, dynamic: boolean): Mesh {
    const idx = new Uint16Array((n - 1) * k * 6);
    for (let i = 0, o = 0; i < n - 1; i++) for (let j = 0; j < k; j++, o += 6) {
      const a = i * (k + 1) + j, b = a + 1, c = a + k + 1, d = c + 1;
      idx.set([a, b, c, b, d, c], o);
    }
    const v = n * (k + 1);
    return mesh(this.gl, [[0, 3, new Float32Array(v * 3)], [1, 3, new Float32Array(v * 3)], [2, 3, new Float32Array(v * 3)], [3, 2, new Float32Array(v * 2)]], idx, 0, dynamic);
  }

  private fill(m: Mesh, pts: V3[], radius: (t: number) => number, k: number) {
    const gl = this.gl, n = pts.length, v = n * (k + 1);
    const P = new Float32Array(v * 3), N = new Float32Array(v * 3), T = new Float32Array(v * 3), U = new Float32Array(v * 2);
    let side: V3 = [0, 0, 0], run = 0;
    for (let i = 0, o = 0; i < n; i++) {
      const t = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
      if (!i) side = norm(cross(t, Math.abs(t[2]) > 0.8 ? [1, 0, 0] : [0.2, 0.1, 1]));
      else { side = norm(sub(side, mul(t, dot(side, t)))); run += len(sub(pts[i], pts[i - 1])); }
      const up = cross(t, side), r = radius(i / (n - 1));
      for (let j = 0; j <= k; j++, o++) {
        const a = (j / k) * Math.PI * 2, d = add(mul(side, Math.cos(a)), mul(up, Math.sin(a)));
        P.set(add(pts[i], mul(d, r)), o * 3); N.set(d, o * 3); T.set(t, o * 3); U.set([run, j / k], o * 2);
      }
    }
    [P, N, T, U].forEach((d, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, m.buffers[i]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); });
  }

  /**
   * The cord keeps the arc it has in the product photo, up from the ring and over the left edge, and what
   * hangs from it swings: one pendulum for the cord, a looser one for the threads. `flat` lays it down
   * beside the piece. `out` is how far it has come from behind the piece, where it lies in the photograph.
   */
  move(pose: Pose, dt: number, flat: number, out: number, clock: number) {
    const q = pose.q, back = qconj(q), E = this.top, W = this.half[0], THICK = this.thick;
    const hook = add(qrot(q, this.anchor), pose.p), step = Math.min(dt, 0.034);
    let push: V3 = [0, 0, 0];
    if (this.hook && step > 0) {
      const v = mul(sub(hook, this.hook), 1 / step), a = sub(v, this.hookV), l = len(a);
      this.hookV = add(this.hookV, mul(a, 0.35));
      push = mul(a, -0.16 * (1 - flat) * Math.min(1, 6 / (l + 1e-6)));
    }
    this.hook = hook;
    const air: V3 = [0.035 * Math.sin(clock * 1.1), 0, 0.05 * Math.sin(clock * 0.83 + 1)];
    const rest = norm(mix3(add([-0.05, -1, -0.03], air), qrot(q, [-0.97, -0.22, 0]), flat));
    const spring = (d: V3, v: V3, to: V3, w: number, z: number, kick: V3, h: number): [V3, V3] => {
      const nv = add(mul(v, Math.exp(-2 * z * w * h)), add(mul(sub(to, d), w * w * h), kick));
      return [norm(add(d, mul(nv, h))), nv];
    };
    for (let k = 0; k < 2; k++) {
      [this.swing, this.swingV] = spring(this.swing, this.swingV, rest, 5.2, 0.16, mul(push, 0.5), step / 2);
      [this.trail, this.trailV] = spring(this.trail, this.trailV, this.swing, 8.5, 0.22, [0, 0, 0], step / 2);
    }
    const a = qrot(back, this.swing), b = qrot(back, this.trail), n = N_CORD + N_TAIL;
    const UP = [78, 104, 146, 186, 212, 228, 240, 252, 262], FLAT = [70, 118, 160, 184, 196, 202, 200, 196, 193];
    let p = this.anchor;
    this.chain = [p];
    for (let i = 1; i <= n; i++) {
      let d: V3;
      if (i <= N_CORD) {
        const t = mix(UP[i - 1], FLAT[i - 1], flat) * Math.PI / 180;
        d = norm(mix3([Math.cos(t), Math.sin(t), i < 3 ? 0.34 : -0.16], a, smooth(2.5, N_CORD + 1, i)));
      } else d = norm(mix3(a, b, (i - N_CORD) / N_TAIL));
      const free = smooth(0, 1, out * 1.5 - (0.5 * i) / n);
      if (free < 1) d = norm(mix3(i === 1 ? [-0.1, 0.5, -0.8] : i === 2 ? [-0.1, -0.2, -1] : [-0.05, -1, -0.04], d, free));
      p = add(p, mul(d, i <= N_CORD ? SEG : TAIL));
      const r = i > N_CORD ? 0.10 + 0.05 * ((i - N_CORD) / N_TAIL) : 0.045;
      // below the top edge it hangs past the left side, clear of the drawing
      const over = p[0] + W + 0.02 + r;
      if (over > 0 && p[1] < E + 0.10) p = [p[0] - over * free * smooth(E + 0.10, E - 0.12, p[1]), p[1], p[2]];
      if (flat > 0) p = [p[0], p[1], mix(p[2], free > 0.95 ? -THICK + r : -THICK - r, flat * smooth(1, 4, i))];
      this.chain.push(p);
    }
    const pts: V3[] = [[0, E - 0.09, -THICK - 0.03], [0, E + 0.01, -THICK - 0.03], [0, E + 0.064, -0.03], [0.004, E + 0.13, 0.03], ...this.chain.slice(0, N_CORD + 1)];
    this.fill(this.cord, Array.from({ length: 40 }, (_, i) => curve(pts, (i / 39) * (pts.length - 1))), () => 0.034, 9);
    const t = this.chain.slice(N_CORD);
    this.fill(this.neck, Array.from({ length: 18 }, (_, i) => curve(t, (0.03 + (i / 17) * 0.13) * N_TAIL)),
      (k) => (k < 0.42 ? 0.03 + 0.058 * Math.sin(Math.min(1, k / 0.36) * 1.57) : 0.071 + 0.004 * Math.cos(k * 34)), 10);
  }

  /** Eight points along it, for the shadow it throws. */
  along(): V3[] { return Array.from({ length: 8 }, (_, i) => this.chain[3 + Math.round((i * 13) / 7)]); }

  /** `pitch` sets how tightly what is drawn next is laid; `threads` makes the tassel's own program ready. */
  draw(pitch: (v: number) => void, threads: (joints: Float32Array) => void) {
    const gl = this.gl;
    pitch(0.2); draw(gl, this.ring); draw(gl, this.cord);
    pitch(0.05); draw(gl, this.neck);
    const pts = new Float32Array(27);
    this.chain.slice(N_CORD).forEach((p, i) => pts.set(p, i * 3));
    threads(pts); draw(gl, this.tail);
  }
}

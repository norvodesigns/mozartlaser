// The homepage, drawn live. The moon plaque lifts out of its photograph on the shelf, the camera drops
// into its engraving and flies over the craters, the moon turns out to be wood again, and the other
// pieces come round it and settle into a ring that a finger can turn.

import { draw, finish, mesh, program, texture, type Mesh, type Program } from './gl';
import data from './moon.json';
import * as S from './moon-shaders';
import type { Piece } from './home-story';
import {
  add, axis, clamp, cross, ease, euler, lookAt, mix, mix3, mixPose, mul, norm,
  poseMatrix, qconj, qmul, qrot, smooth, type Pose, type V3,
} from './math';
import { hex } from './hex';
import type { Input, Layout, Scene, Turn } from './stage-engine';
import type { First } from './moon-files';

const NIGHT_A = hex('#33261b'), NIGHT_B = hex('#0f0b08');
/** From where in the story each part of it begins. */
const PLACES = { dark: 0.5, dive: 0.95, fly: 1.42, wood: 2.2, orbit: 2.95, ring: 3.85, end: 4.6 } as const;
const FACE = { w: 8, h: 10, thick: 0.5 };

const at9 = (rows: number[][], t: number, k: number): V3 => {
  // Catmull-Rom through the camera's places, three numbers at a time
  const n = rows.length - 1, i = clamp(Math.floor(t), 0, n - 1), f = t - i;
  const a = rows[Math.max(0, i - 1)], b = rows[i], c = rows[i + 1], d = rows[Math.min(n, i + 2)];
  const h = (j: number) => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f);
  return [h(k), h(k + 1), h(k + 2)];
};

type Spot = { x: number; y: number; r: number; z: number };

export class MoonScene implements Scene {
  private gl: WebGL2RenderingContext;
  private progs: Record<'room' | 'moon' | 'piece' | 'mark', Program>;
  private tex = {} as Record<'photo' | 'page' | 'face' | 'light' | 'near' | 'height' | 'sky' | 'atlas', WebGLTexture>;
  private quad!: Mesh;
  private ground!: Mesh;
  private solids!: Mesh[];
  private marks!: Mesh;
  private layout!: Layout;
  private dpr = 1;
  private P = new Float32Array(16);
  private clock = 0;
  private spin = 0;
  private over = false;
  /** Which of the pictures that come later are here. */
  private here = new Set<string>();
  /** Where each piece was last drawn, for a tap. */
  private spots: Spot[] = [];

  /** `ring`: the pieces, from the front round. The first is the moon plaque. */
  static async load(gl: WebGL2RenderingContext, files: Promise<First>, turn: Turn, ring: Piece[]): Promise<MoonScene> {
    const scene = new MoonScene(gl, ring); // the driver starts on the programs while the pictures arrive
    scene.build();
    const pics = await files;
    const put = async (k: 'face' | 'photo' | 'page' | 'height' | 'light', internal: number, format: number, mips = true) => {
      await turn();
      scene.tex[k] = texture(gl, pics[k], internal, format, mips);
    };
    await put('face', gl.SRGB8_ALPHA8, gl.RGBA);
    await put('photo', gl.RGBA8, gl.RGBA);
    await put('page', gl.RGBA8, gl.RGBA, false);
    await put('height', gl.R8, gl.RED, false);
    await put('light', gl.R8, gl.RED);
    // A single dot stands in for each of the others until it is here.
    const dot = (r: number, g: number, b: number) => new ImageData(new Uint8ClampedArray([r, g, b, 255]), 1, 1);
    scene.tex.near = texture(gl, dot(0, 0, 0), gl.R8, gl.RED, false);
    scene.tex.sky = texture(gl, dot(0, 0, 0), gl.RGBA8, gl.RGBA, false);
    scene.tex.atlas = texture(gl, dot(150, 104, 62), gl.SRGB8_ALPHA8, gl.RGBA, false);
    for (const [name, coming] of pics.later) {
      coming.then(async (picture) => {
        await turn();
        if (scene.over) return;
        const [internal, format] = name === 'near' ? [gl.R8, gl.RED] : [name === 'sky' ? gl.RGBA8 : gl.SRGB8_ALPHA8, gl.RGBA];
        const blank = scene.tex[name];
        scene.tex[name] = texture(gl, picture, internal, format);
        gl.deleteTexture(blank);
        scene.here.add(name);
      }).catch(() => undefined);
    }
    await turn();
    const done = gl.getExtension('KHR_parallel_shader_compile')?.COMPLETION_STATUS_KHR;
    if (done) {
      for (let i = 0; i < 300 && !Object.values(scene.progs).every((p) => gl.getProgramParameter(p.p, done)); i++) await new Promise((r) => setTimeout(r, 16));
    }
    for (const p of Object.values(scene.progs)) { finish(gl, p); await turn(); }
    return scene;
  }

  private constructor(gl: WebGL2RenderingContext, private ring: Piece[]) {
    this.gl = gl;
    this.progs = {
      room: program(gl, S.ROOM_VS, S.ROOM_FS),
      moon: program(gl, S.MOON_VS, S.MOON_FS),
      piece: program(gl, S.PIECE_VS, S.PIECE_FS),
      mark: program(gl, S.MARK_VS, S.MARK_FS),
    };
  }

  private build() {
    const gl = this.gl;
    this.quad = mesh(gl, [[0, 2, new Float32Array([-1, -1, 3, -1, -1, 3])]], new Uint16Array([0, 1, 2]));

    // The plaque's face: close-set points where the camera flies low, fewer everywhere else.
    const steps = (from: number, a: number, b: number, to: number, fine: number, rough: number) => {
      const out: number[] = [], run = (x0: number, x1: number, by: number) => { const n = Math.max(1, Math.round((x1 - x0) / by)); for (let i = 0; i < n; i++) out.push(x0 + ((x1 - x0) * i) / n); };
      if (a > from) run(from, a, rough);
      run(a, b, fine); run(b, to, rough); out.push(to);
      return out;
    };
    const xs = steps(-4, -2.7, 0.3, 4, 0.027, 0.09), ys = steps(-5, -5, 0.7, 5, 0.03, 0.1), nx = xs.length, ny = ys.length;
    const xy = new Float32Array(nx * ny * 2), idx = new Uint32Array((nx - 1) * (ny - 1) * 6);
    for (let j = 0, o = 0; j < ny; j++) for (let i = 0; i < nx; i++) { xy[o++] = xs[i]; xy[o++] = ys[j]; }
    for (let j = 0, o = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++, o += 6) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      idx.set([a, b, c, b, d, c], o);
    }
    this.ground = mesh(gl, [[0, 2, xy]], idx);
    this.solids = this.ring.map((p, i) => this.solid(p, i > 0));

    const N = 64;
    this.marks = mesh(gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])], [1, 4, new Float32Array(N * 4), 1], [2, 4, new Float32Array(N * 4), 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), N, true);
  }

  /** A board cut to its outline: face, back and edge. The moon's face is a mesh of its own. */
  private solid({ w, h, thick, corner }: Piece, face: boolean): Mesh {
    const R = Math.min(corner, w / 2, h / 2), K = R > 0.9 ? 18 : 6, ring: [number, number, number, number][] = [];
    [[w / 2 - R, h / 2 - R], [-w / 2 + R, h / 2 - R], [-w / 2 + R, -h / 2 + R], [w / 2 - R, -h / 2 + R]].forEach(([cx, cy], q) => {
      for (let k = 0; k <= K; k++) { const a = ((q + k / K) * Math.PI) / 2; ring.push([cx + R * Math.cos(a), cy + R * Math.sin(a), Math.cos(a), Math.sin(a)]); }
    });
    const pos: number[] = [], nor: number[] = [], ix: number[] = [], n = ring.length, low = face ? 0 : -0.045;
    const flat = (z: number, up: number) => {
      const c = pos.length / 3;
      pos.push(0, 0, z); nor.push(0, 0, up);
      ring.forEach(([x, y]) => { pos.push(x, y, z); nor.push(0, 0, up); });
      for (let i = 0; i < n; i++) ix.push(c, c + 1 + i, c + 1 + ((i + 1) % n));
    };
    if (face) flat(0, 1);
    flat(-thick, -1);
    const c = pos.length / 3;
    ring.forEach(([x, y, u, v]) => { pos.push(x, y, low, x, y, -thick); nor.push(u, v, 0, u, v, 0); });
    for (let i = 0; i < n; i++) { const a = c + i * 2, b = c + ((i + 1) % n) * 2; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    return mesh(this.gl, [[0, 3, new Float32Array(pos)], [1, 3, new Float32Array(nor)]], new Uint16Array(ix));
  }

  // ------------------------------------------------------------ staging

  resize(canvas: HTMLCanvasElement, layout: Layout, dpr: number) {
    this.layout = layout;
    this.dpr = dpr;
    const w = Math.round(layout.w * dpr), h = Math.round(layout.h * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  finish() { this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, new Uint8Array(4)); }

  /** object-fit: cover, held to the top. */
  private cover(r: Layout['photo']) {
    const [pw, ph] = data.photo, k = Math.max(r.w / pw, r.h / ph);
    return { x: r.x + (r.w - pw * k) / 2, y: r.y, k };
  }

  /** The camera over the ground: from in front of the plaque down to its foot, along it, and up again. */
  private flight(s: number, far: number): Pose {
    const { dive, fly, wood, orbit } = PLACES;
    if (s < fly) {
      const t = smooth(dive - 0.1, fly + 0.04, s), first = data.flight[0];
      // one long curve that comes down past the foot of the plaque and levels out over it
      const rows = [[0, 0, far, 0, 0, -1, 0, 1, 0], [-0.2, -1.6, far * 0.5, 0, 0.16, -0.98, 0, 0.98, 0.16], [-0.95, -4.7, 4.2, -0.05, 0.52, -0.85, 0, 0.85, 0.52], [-1.38, -5.35, 1.35, -0.1, 0.86, -0.5, -0.02, 0.5, 0.86], first];
      const k = t * (rows.length - 1);
      const eye = at9(rows, k, 0);
      return lookAt(eye, add(eye, norm(at9(rows, k, 3))), norm(at9(rows, k, 6)));
    }
    const rows = data.flight, a = clamp((s - fly) / (wood - fly)), b = clamp((s - wood) / (orbit + 0.1 - wood));
    const k = (a < 1 ? a * 108 + 5 * Math.sin(this.clock * 0.3) * smooth(0, 0.15, a) * (1 - smooth(0.8, 1, a)) : mix(108, 222, b)) / 15;
    const t = clamp(k, 0, rows.length - 1), eye = at9(rows, t, 0);
    return lookAt(eye, add(eye, norm(at9(rows, t, 3))), norm(at9(rows, t, 6)));
  }

  /** Which piece is at this place on the stage, if any. */
  pick(x: number, y: number): number {
    let best = -1, z = Infinity;
    this.spots.forEach((p, i) => { if (Math.hypot(p.x - x, p.y - y) < p.r && p.z < z) { best = i; z = p.z; } });
    return best;
  }

  frame(s: number, dt: number, input: Input) {
    const gl = this.gl, L = this.layout, B = PLACES;
    this.clock += dt;
    const T = this.clock, wide = L.air === 0;

    // ---- the photograph's own camera, and the story's
    const c = this.cover(L.photo);
    const photoCam = { f: data.focal * c.k, x: c.x + (data.photo[0] / 2) * c.k, y: c.y + (data.photo[1] / 2) * c.k };
    const [rx, ry, rz] = data.rot, ra = Math.hypot(rx, ry, rz);
    const onShelf: Pose = { p: data.pos as V3, q: axis([rx / ra, ry / ra, rz / ra], ra) };
    const story = smooth(0.1, B.dark + 0.05, s), inRing = smooth(B.ring - 0.05, B.ring + 0.5, s);
    const roomCam = { f: L.lens, x: L.room.x + L.room.w / 2, y: L.room.y + L.room.h / 2 };
    const ringCam = { f: L.lens, x: L.last.x + L.last.w / 2, y: L.last.y + L.last.h / 2 };
    const mid = { f: mix(roomCam.f, ringCam.f, inRing), x: mix(roomCam.x, ringCam.x, inRing), y: mix(roomCam.y, ringCam.y, inRing) };
    // low over the ground the horizon belongs in the middle of the picture, not of the room left by the words
    const cam = { f: mix(photoCam.f, mid.f, story), x: mix(photoCam.x, mid.x, story), y: mix(photoCam.y, mid.y, story) };

    const lift = ease(input.lift);
    const fit = (r: Layout['room'], fill: number, w: number, h: number) => cam.f / Math.min((r.h * fill) / h, (r.w * fill) / w);
    /** Held up in the light, turning a little. */
    const hang = (r: Layout['room'], fill: number, turn: number): Pose => {
      const d = fit(r, fill, FACE.w * 1.06, FACE.h * 1.03);
      return {
        p: [((r.x + r.w / 2 - cam.x) / cam.f) * d, (-(r.y + r.h / 2 - cam.y) / cam.f) * d, -d],
        q: qmul(euler(0.05 * Math.sin(T * 0.7) + input.pitch + input.tiltX, 0, 0.012 * Math.sin(T * 0.5)), axis([0, 1, 0], turn + input.yaw + input.tiltY)),
      };
    };
    const sway = 0.20 * Math.sin(T * 0.55 + 0.4);
    const float = mixPose(hang(L.hero, 0.94, sway * 0.8), hang(L.room, 0.86, sway + 0.42 * smooth(0.45, 0.9, s)), smooth(0.05, 0.5, s));
    let view = mixPose(onShelf, float, lift);
    view = { q: view.q, p: add(view.p, [0, 0, 0.9 * Math.sin(Math.PI * clamp(input.lift)) * (1 - smooth(0.6, 1, lift))]) };

    // ---- into the engraving, over it, and back out among the others
    const flying = smooth(B.dive - 0.02, B.dive + 0.26, s);
    const far = fit(L.room, 0.86, FACE.w * 1.06, FACE.h * 1.03);
    if (flying > 0) view = mixPose(view, this.flight(s, far), flying);
    // a hand on the phone, or a finger, turns the head a little while it flies
    const head = smooth(B.fly - 0.2, B.fly, s) * (1 - smooth(B.wood + 0.3, B.orbit, s));
    if (head > 0) {
      const q = euler((0.13 + input.tiltX * 0.35 + 0.012 * Math.sin(T * 0.6)) * head, (input.tiltY * 0.35 + 0.02 * Math.sin(T * 0.43)) * head, 0.02 * Math.sin(T * 0.37) * head);
      view = { p: qrot(q, view.p), q: qmul(q, view.q) };
    }
    const out = smooth(B.wood + 0.42, B.orbit + 0.12, s);
    const D = wide ? fit(L.room, 0.44, FACE.w, FACE.h) : fit(L.room, 0.44, FACE.w, FACE.w);
    if (out > 0) view = mixPose(view, { p: [0.05 * Math.sin(T * 0.3), 0, -D], q: euler(0.10 + input.tiltX * 0.5, input.tiltY * 0.5 + 0.10 * Math.sin(T * 0.3), 0) }, out);

    // ---- where every piece is
    this.spin += dt * 0.11;
    const go = this.spin + (s - B.orbit) * 0.9 + input.yaw * 0.6, came = smooth(B.wood + 0.25, B.orbit + 0.15, s);
    const roll = wide ? 0.16 : 0.86, slope = wide ? 0.34 : 0.42, R = (wide ? 15 : 13.2) * mix(1.9, 1, came);
    const e1: V3 = [Math.cos(roll), Math.sin(roll), 0], e2: V3 = [Math.sin(roll) * Math.sin(slope), -Math.cos(roll) * Math.sin(slope), Math.cos(slope)];
    const ringD = fit(L.last, 1, 8.2, 10.4), Rr = wide ? 23 : 16.5, rise = wide ? 19 : 21;
    const STEP = (Math.PI * 2) / this.ring.length;
    const poses = this.ring.map((piece, i): { pose: Pose; k: number; fog: number; dim: number } => {
      const settle = ease((s - B.ring - 0.018 * i) / 0.52);
      let pose: Pose, k: number, dim = 1;
      if (i === 0) {
        const turn = axis([0, 1, 0], out * (0.32 * Math.sin(T * 0.5) + input.yaw * 0.4) * (1 - settle));
        pose = { p: view.p, q: qmul(view.q, turn) }; k = 1;
      } else {
        const a = go + ((i - 1) / (this.ring.length - 1)) * Math.PI * 2, at = mul(add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a))), R);
        pose = { p: add(qrot(view.q, at), view.p), q: euler(0.16 * Math.sin(T * 0.5 + i * 2), 0.46 * Math.sin(T * 0.37 + i * 1.7) - 0.25 * Math.cos(a), 0.12 * Math.sin(T * 0.31 + i * 2.6)) };
        k = 0.60 * piece.show; dim = mix(0.42, 1, smooth(-1, 0.5, Math.sin(a)));
      }
      let fog = 0;
      if (settle > 0) {
        let th = (i * STEP + input.dial) % (Math.PI * 2);
        if (th > Math.PI) th -= Math.PI * 2; if (th < -Math.PI) th += Math.PI * 2;
        const back = (1 - Math.cos(th)) / 2, front = 1 - smooth(0, STEP * 0.8, Math.abs(th));
        const place: Pose = {
          p: [Rr * Math.sin(th), back * rise + 0.10 * Math.sin(T * 0.9 + i), -ringD - 2 * Rr * back],
          q: euler(-0.02 + input.tiltX * 0.5 * front, 0.5 * Math.sin(th) + front * (0.16 * Math.sin(T * 0.6) + input.tiltY * 0.7), 0),
        };
        pose = mixPose(pose, place, settle); k = mix(k, piece.show, settle); dim = mix(dim, 1, settle);
        fog = settle * 0.46 * Math.pow(back, 0.7);
      }
      return { pose, k, fog, dim };
    });
    view = poses[0].pose;

    // ---- light
    const night = smooth(0.14, B.dark, s), dawn = clamp((s - B.ring + 0.02) / 0.42); // the light that opens out at the end
    const real = smooth(B.dive + 0.1, B.dive + 0.16, s) * (1 - smooth(B.wood + 0.25, B.wood + 0.3, s));
    const eye = mul(qrot(qconj(view.q), view.p), -1), eyeY = eye[1]; // the camera, measured on the plaque
    // first the light of the moon runs down the wood towards you; at the end the wood grows out from under the camera
    const turnTo = clamp((s - B.dive - 0.12) / (B.fly - 0.02 - B.dive - 0.12)), turnBack = clamp((s - B.fly - 0.50) / (B.wood + 0.12 - B.fly - 0.50));
    const edge: [number, number] = s < B.fly + 0.4 ? [mix(6.4, -6.2, Math.pow(turnTo, 0.8)), 0.55] : [mix(eyeY - 1.2, 6.6, Math.pow(turnBack, 1.9)), mix(0.22, 0.75, turnBack)];
    const plate = s < B.dark ? 1 : 0, blur = smooth(0, 0.6, lift);
    const M = poseMatrix(view, new Float32Array(16));
    const sky = smooth(B.dive + 0.02, B.dive + 0.32, s) * (dawn < 1 ? 1 : 0);
    const warmLamp: V3 = [2.5, 1.9, 1.28], lampAt = add(view.p, [-8.5 + 5 * Math.sin(T * 0.35), 7.5, 8]);
    const ground = smooth(B.dive + 0.1, B.fly, s) * (1 - smooth(B.wood + 0.4, B.orbit, s));
    const overIt = add(view.p, qrot(view.q, [7, 3, 9]));
    const orbiting = smooth(B.wood + 0.4, B.orbit, s);
    const key = mix3(mix3(mix3([-6, 9, 4], lampAt, night), overIt, ground), mix3([-16, 17, 6], [-10, 16, 4], inRing), orbiting);
    const keyCol = mix3(mix3(mix3([0.50, 0.48, 0.45], warmLamp, night), [0.95, 0.90, 0.82], ground), mix3([1.15, 0.98, 0.78], [0.46, 0.44, 0.41], inRing), orbiting);
    const fall = mix(0, 0.0045, night * (1 - ground) * (1 - orbiting));
    const hi = mix3(mix3([0.62, 0.62, 0.62], [0.10, 0.085, 0.07], night), mix3([0.17, 0.19, 0.25], [0.70, 0.70, 0.70], inRing), orbiting);
    const lo = mix3(mix3([0.52, 0.51, 0.49], [0.055, 0.042, 0.032], night), mix3([0.10, 0.08, 0.065], [0.58, 0.56, 0.53], inRing), orbiting);

    // ---- projection, off centre so it agrees with the photograph's place on the page
    const zn = mix(0.05, 0.8, orbiting), zf = 110, P = this.P;
    P.fill(0);
    P[0] = (2 * cam.f) / L.w; P[5] = (2 * cam.f) / L.h;
    P[8] = -((2 * cam.x) / L.w - 1); P[9] = -(1 - (2 * cam.y) / L.h);
    P[10] = -(zf + zn) / (zf - zn); P[11] = -1; P[14] = (-2 * zf * zn) / (zf - zn);

    // ---- draw
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    const use = (p: Program) => {
      gl.useProgram(p.p);
      const u = p.u;
      const v3 = (k: string, v: V3 | number[]) => { if (u[k]) gl.uniform3f(u[k], v[0], v[1], v[2]); };
      const v1 = (k: string, v: number) => { if (u[k]) gl.uniform1f(u[k], v); };
      const v2 = (k: string, a: number, b: number) => { if (u[k]) gl.uniform2f(u[k], a, b); };
      const v4 = (k: string, v: number[]) => { if (u[k]) gl.uniform4f(u[k], v[0], v[1], v[2], v[3]); };
      const m4 = (k: string, v: Float32Array) => { if (u[k]) gl.uniformMatrix4fv(u[k], false, v); };
      const tex = (k: string, unit: number, t: WebGLTexture) => { if (!u[k]) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[k], unit); };
      m4('uP', P); v3('uKey', key); v3('uKeyCol', keyCol); v3('uAmbHi', hi); v3('uAmbLo', lo); v1('uFall', fall);
      return { u, v1, v2, v3, v4, m4, tex };
    };

    gl.disable(gl.DEPTH_TEST);
        const room = use(this.progs.room);
    room.tex('uPhoto', 0, this.tex.photo); room.tex('uPage', 1, this.tex.page); room.tex('uStarsMap', 2, this.tex.sky);
    room.v2('uView', L.w, L.h); room.v2('uPhotoSize', data.photo[0], data.photo[1]);
    room.v1('uPool', 0.62); room.v1('uDpr', gl.drawingBufferWidth / L.w); room.v1('uPlate', plate); room.v1('uBlur', blur); room.v1('uSky', sky);
    room.v1('uShadow', smooth(0, 0.14, lift)); room.v1('uWarm', 0.5 * orbiting);
    room.v4('uCover', [c.x, c.y, c.k, 0]); room.v2('uRect', L.photo.x, L.photo.x + L.photo.w);
    room.v3('uCam', [cam.f, cam.x, cam.y]); room.m4('uBoard', M);
    room.v3('uWallP', add(onShelf.p, qrot(onShelf.q, [0, 0, -1.6]))); room.v3('uWallN', qrot(onShelf.q, [0, 0, 1]));
    room.v3('uBgA', NIGHT_A); room.v3('uBgB', NIGHT_B); room.v1('uNight', night); room.v3('uHalf', [FACE.w / 2, FACE.h / 2, 0]);
    room.v2('uGlow', mix(L.room.x + L.room.w / 2, ringCam.x, inRing), L.room.y + L.room.h * 0.45); room.v2('uAir', L.air, -1); room.v1('uDawn', dawn); room.v3('uPaper', L.paper);
    // The sky keeps its place over the moon. Once the camera looks at the wood instead, it hangs behind everything.
    const zen = norm([0, 0.98, 0.13]), behind = orbiting > 0.01;
    const drift = euler(0.12 * Math.sin(T * 0.05) + 0.1, 0.10 * Math.sin(T * 0.04) + (s - B.orbit) * 0.10, 0.5);
    const tx: V3 = behind ? qrot(drift, [1, 0, 0]) : qrot(view.q, [1, 0, 0]);
    const tz: V3 = behind ? qrot(drift, [0, 0, -1]) : qrot(view.q, zen);
    const ty: V3 = behind ? cross(mul(tz, -1), tx) : qrot(view.q, cross([1, 0, 0], zen));
    if (room.u.uSkyTo) gl.uniformMatrix3fv(room.u.uSkyTo, false, [tx[0], ty[0], tz[0], tx[1], ty[1], tz[1], tx[2], ty[2], tz[2]]);
    draw(gl, this.quad);

    // the shadows the pieces stand on, once there is a floor
    const at: number[] = [], look: number[] = [];
    if (inRing > 0.02) poses.forEach(({ pose, k, fog }, i) => {
      const { w, h } = this.ring[i];
      at.push(pose.p[0], pose.p[1] - (h * k) / 2 - 0.45, pose.p[2] - 0.3, w * k * 0.70); look.push(0, 0.28 * inRing * Math.pow(1 - fog, 2), 0.10, 0.9);
    });
    this.lay(at, look, true);

    gl.enable(gl.DEPTH_TEST);
    // the plaque
    {
      const m = use(this.progs.moon);
      m.m4('uM', M);
      m.tex('uPhoto', 0, this.tex.photo); m.tex('uHeight', 3, this.tex.height); m.tex('uFace', 4, this.tex.face); m.tex('uLight', 5, this.tex.light); m.tex('uNear', 6, this.tex.near);
      const ball = 0.10 * smooth(B.dive + 0.2, B.fly - 0.05, s) * (1 - smooth(B.fly + 0.42, B.wood + 0.25, s));
      m.v4('uBall', [eye[0], eye[1], ball, 0]); m.v2('uLow', data.ground[0], data.ground[1]);
      m.v1('uRelief', smooth(0, 0.3, lift)); m.v4('uPatch', this.here.has('near') ? data.patch : [99, 99, 1, 1]);
      m.v1('uReal', real); m.v1('uClose', ground); m.v2('uEdge', edge[0], edge[1]);
      m.v1('uRake', Math.max(0.5 * smooth(0.4, 0.7, s) * (1 - orbiting * 0.5), ground * 0.9) * (1 - inRing));
      m.v1('uPhotoMix', (1 - smooth(0.05, 0.55, lift)) * (1 - smooth(0, 0.2, s))); m.v1('uDim', 1); m.v4('uFog', [...L.paper, poses[0].fog]);
      const h = data.toPhoto;
      if (m.u.uTo) gl.uniformMatrix3fv(m.u.uTo, false, [h[0], h[3], h[6], h[1], h[4], h[7], h[2], h[5], h[8]]);
      m.v2('uPhotoSize', data.photo[0], data.photo[1]);
      draw(gl, this.ground);
    }
    // everything else, and the plaque's own edge
    const p = use(this.progs.piece), m = new Float32Array(16), scaled = (pose: Pose, k: number) => { poseMatrix(pose, m); for (let j = 0; j < 12; j++) if (j % 4 < 3) m[j] *= k; return m; };
    this.spots = [];
    poses.forEach(({ pose, k, fog, dim }, i) => {
      const piece = this.ring[i], z = -pose.p[2];
      this.spots.push({ x: cam.x + (pose.p[0] / z) * cam.f, y: cam.y - (pose.p[1] / z) * cam.f, r: (Math.max(piece.w, piece.h) * k * 0.5 * cam.f) / z, z: z > 0 ? z : Infinity });
      if (i === 0 ? ground > 0.02 : came <= 0.01 || z < zn) return;
      const cell = i ? (data.cells as Record<string, number[]>)[piece.slug] : [0, 0, 1, 1], round = piece.corner >= piece.w / 2 ? 0.965 : 0.985;
      if (i) p.tex('uAtlas', 7, this.tex.atlas); else p.tex('uAtlas', 4, this.tex.face);
      p.v4('uCell', [cell[0] + (cell[2] * (1 - round)) / 2, cell[1] + (cell[3] * (1 - round)) / 2, cell[2] * round, cell[3] * round]);
      p.v2('uSize', piece.w, piece.h); p.v1('uChar', piece.char); p.v1('uDim', dim); p.v4('uFog', [...L.paper, fog]);
      p.m4('uM', scaled(pose, k));
      draw(gl, this.solids[i]);
      for (let n = 1; n < (piece.set ?? 1); n++) { // the rest of a set, a little out of line behind it
        const back = qrot(pose.q, [0.10 * n * Math.cos(n * 2.2) * k, -0.07 * n * k, -(piece.thick + 0.02) * n * k]);
        p.m4('uM', scaled({ p: add(pose.p, back), q: pose.q }, k));
        draw(gl, this.solids[i]);
      }
    });

    // dust in the lamplight
    const dust = Math.max(night * (1 - smooth(B.dive, B.dive + 0.3, s)), orbiting * 0.7 * (1 - inRing));
    if (dust > 0.02) {
      const a: number[] = [], b: number[] = [];
      for (let i = 0; i < 34; i++) {
        const u = (i * 0.618) % 1, v = (i * 0.414 + T * 0.006 * (1 + (i % 3))) % 1, w = (i * 0.732) % 1, z = -(8 + 14 * w);
        a.push((((u - 0.5) * L.w * 1.1 + L.w / 2 - cam.x) / cam.f) * -z + 0.3 * Math.sin(T * 0.3 + i), (-((v * 1.1 - 0.05) * L.h - cam.y) / cam.f) * -z, z, 0.035 + 0.03 * ((i * 7) % 5) * 0.25 + 0.012 * w);
        b.push(1, dust * (0.25 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(T * 0.7 + i * 1.9), 2)), 1, 0);
      }
      gl.depthMask(false); this.lay(a, b, false); gl.depthMask(true);
    }

    // Whatever is taller than the screen falls away before the line of words.
    const air = Math.max(smooth(B.wood - 0.15, B.wood + 0.1, s), smooth(B.dive, B.dive + 0.12, s) * (1 - smooth(B.fly - 0.1, B.fly, s)));
    if (air > 0.002 && L.air > 0) {
      gl.disable(gl.DEPTH_TEST);
      const again = use(this.progs.room);
      again.v1('uPlate', 0); again.v1('uNight', 1); again.v2('uAir', L.air, air);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      const top = Math.ceil(L.air * 1.75 * (gl.drawingBufferHeight / L.h)); // only as far down as it reaches
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, gl.drawingBufferHeight - top, gl.drawingBufferWidth, top);
      draw(gl, this.quad);
      gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }

  /** Flat marks: soft shadows, or dust that adds its light. */
  private lay(at: number[], look: number[], shadow: boolean) {
    const n = at.length / 4, gl = this.gl;
    if (!n) return;
    [at, look].forEach((d, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, this.marks.buffers[1 + i]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(d)); });
    const { p, u } = this.progs.mark;
    gl.useProgram(p);
    gl.uniformMatrix4fv(u.uP, false, this.P);
    gl.uniform3f(u.uInk, 0.035, 0.025, 0.018);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, shadow ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE, gl.ZERO, gl.ONE);
    draw(gl, this.marks, n);
    gl.disable(gl.BLEND);
  }

  dispose() { this.over = true; this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

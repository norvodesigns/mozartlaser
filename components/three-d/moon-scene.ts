// The moon plaque's page, drawn live. The plaque lifts out of its photograph on the shelf, the lights go out, the
// camera drops into the engraving and flies low over the craters, the moon under it turns back into wood, and the
// plaque goes back to its place on the shelf.

import { draw, finish, mesh, program, texture, type Mesh, type Program } from './gl';
import data from './moon.json';
import * as S from './moon-shaders';
import {
  add, axis, clamp, cross, ease, euler, lookAt, mix, mix3, mixPose, mul, norm,
  poseMatrix, qconj, qmul, qrot, smooth, type Pose, type V3,
} from './math';
import { hex } from './hex';
import type { Input, Layout, Scene, Turn } from './stage-engine';
import type { First } from './moon-files';

const NIGHT_A = hex('#33261b'), NIGHT_B = hex('#0f0b08');
/** What the words stand on while it is dark: the black between the stars. */
const SPACE = hex('#07070a');
/** How far down the photograph's top edge dissolves on a phone. The same in the stylesheet (.stage__photo img). */
const SOFT = 36;
/** From where in the story each part of it begins. The lines in piece-stories sit at the same places. */
const PLACES = { dark: 0.5, dive: 0.95, fly: 1.42, wood: 2.2, out: 2.95, end: 3.8 } as const;
const FACE = { w: 8, h: 10, thick: 0.5 };
/** Where the Earth hangs over the ground, measured on the plaque, and how wide it is. */
const EARTH = { at: norm([0.02, 0.97, -0.165]), wide: 0.076 };

const at9 = (rows: number[][], t: number, k: number): V3 => {
  // Catmull-Rom through the camera's places, three numbers at a time
  const n = rows.length - 1, i = clamp(Math.floor(t), 0, n - 1), f = t - i;
  const a = rows[Math.max(0, i - 1)], b = rows[i], c = rows[i + 1], d = rows[Math.min(n, i + 2)];
  const h = (j: number) => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f);
  return [h(k), h(k + 1), h(k + 2)];
};

export class MoonScene implements Scene {
  private gl: WebGL2RenderingContext;
  private progs: Record<'room' | 'moon' | 'board' | 'mark', Program>;
  private tex = {} as Record<'photo' | 'page' | 'face' | 'light' | 'near' | 'height' | 'sky' | 'earth', WebGLTexture>;
  private quad!: Mesh;
  private ground!: Mesh;
  private board!: Mesh;
  private marks!: Mesh;
  private layout!: Layout;
  private dpr = 1;
  private P = new Float32Array(16);
  private clock = 0;
  private over = false;
  /** Which of the pictures that come later are here. */
  private here = new Set<string>();

  static async load(gl: WebGL2RenderingContext, files: Promise<First>, turn: Turn): Promise<MoonScene> {
    const scene = new MoonScene(gl); // the driver starts on the programs while the pictures arrive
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
    scene.tex.earth = texture(gl, dot(0, 0, 0), gl.RGBA8, gl.RGBA, false);
    for (const [name, coming] of pics.later) {
      coming.then(async (picture) => {
        await turn();
        if (scene.over) return;
        const [internal, format] = name === 'near' ? [gl.R8, gl.RED] : [gl.RGBA8, gl.RGBA];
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

  private constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.progs = {
      room: program(gl, S.ROOM_VS, S.ROOM_FS),
      moon: program(gl, S.MOON_VS, S.MOON_FS),
      board: program(gl, S.BOARD_VS, S.BOARD_FS),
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
    this.board = this.solid();

    const N = 64;
    this.marks = mesh(gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])], [1, 4, new Float32Array(N * 4), 1], [2, 4, new Float32Array(N * 4), 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), N, true);
  }

  /** The board under the engraving: its back and its sawn edge. The face is the ground's own mesh. */
  private solid(): Mesh {
    const { w, h, thick } = FACE, x = w / 2, y = h / 2, z = -thick, pos: number[] = [], nor: number[] = [], ix: number[] = [];
    const side = (p: V3[], n: V3) => { const at = pos.length / 3; p.forEach((v) => { pos.push(...v); nor.push(...n); }); ix.push(at, at + 1, at + 2, at, at + 2, at + 3); };
    side([[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]], [0, 0, -1]);
    const low = -0.03; // the ground at its rim lies a little lower than the face
    side([[x, -y, z], [x, y, z], [x, y, low], [x, -y, low]], [1, 0, 0]); side([[-x, y, z], [-x, -y, z], [-x, -y, low], [-x, y, low]], [-1, 0, 0]);
    side([[x, y, z], [-x, y, z], [-x, y, low], [x, y, low]], [0, 1, 0]); side([[-x, -y, z], [x, -y, z], [x, -y, low], [-x, -y, low]], [0, -1, 0]);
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
    const { dive, fly, wood, out } = PLACES;
    if (s < fly) {
      const t = smooth(dive - 0.1, fly + 0.04, s), first = data.flight[0];
      // one long curve that comes down past the foot of the plaque and levels out over it
      const rows = [[0, 0, far, 0, 0, -1, 0, 1, 0], [-0.2, -1.6, far * 0.5, 0, 0.16, -0.98, 0, 0.98, 0.16], [-0.95, -4.7, 4.2, -0.05, 0.52, -0.85, 0, 0.85, 0.52], [-1.38, -5.35, 1.35, -0.1, 0.86, -0.5, -0.02, 0.5, 0.86], first];
      const k = t * (rows.length - 1);
      const eye = at9(rows, k, 0);
      return lookAt(eye, add(eye, norm(at9(rows, k, 3))), norm(at9(rows, k, 6)));
    }
    const rows = data.flight, a = clamp((s - fly) / (wood - fly)), b = clamp((s - wood) / (out + 0.1 - wood));
    const k = (a < 1 ? a * 108 + 5 * Math.sin(this.clock * 0.3) * smooth(0, 0.15, a) * (1 - smooth(0.8, 1, a)) : mix(108, 222, b)) / 15;
    const t = clamp(k, 0, rows.length - 1), eye = at9(rows, t, 0);
    return lookAt(eye, add(eye, norm(at9(rows, t, 3))), norm(at9(rows, t, 6)));
  }

  frame(s: number, dt: number, input: Input) {
    const gl = this.gl, L = this.layout, B = PLACES;
    this.clock += dt;
    const T = this.clock;

    // ---- the photograph's own camera, wherever the page has put the photograph, and the story's
    const closing = s > B.out, box = closing ? L.last : L.photo, c = this.cover(box);
    const photoCam = { f: data.focal * c.k, x: c.x + (data.photo[0] / 2) * c.k, y: c.y + (data.photo[1] / 2) * c.k };
    const [rx, ry, rz] = data.rot, ra = Math.hypot(rx, ry, rz);
    const onShelf: Pose = { p: data.pos as V3, q: axis([rx / ra, ry / ra, rz / ra], ra) };
    const home = smooth(B.out + 0.08, B.end, s); // on its way back to the shelf
    const story = smooth(0.1, B.dark + 0.05, s) * (1 - home);
    const roomCam = { f: L.lens, x: L.room.x + L.room.w / 2, y: L.room.y + L.room.h / 2 };
    const cam = { f: mix(photoCam.f, roomCam.f, story), x: mix(photoCam.x, roomCam.x, story), y: mix(photoCam.y, roomCam.y, story) };

    const lift = s > 0.6 ? 1 : ease(input.lift);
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

    // ---- into the engraving, over it, and back out
    const flying = smooth(B.dive - 0.02, B.dive + 0.26, s);
    const far = fit(L.room, 0.86, FACE.w * 1.06, FACE.h * 1.03);
    if (flying > 0) view = mixPose(view, this.flight(s, far), flying);
    // a hand on the phone, or a finger, turns the head a little while it flies
    const head = smooth(B.fly - 0.2, B.fly, s) * (1 - smooth(B.wood + 0.3, B.out, s));
    if (head > 0) {
      const look = Math.sin(input.yaw) * 0.3 + input.tiltY * 0.35;
      const q = euler((0.13 + input.tiltX * 0.35 + 0.012 * Math.sin(T * 0.6)) * head, (look + 0.02 * Math.sin(T * 0.43)) * head, 0.02 * Math.sin(T * 0.37) * head);
      view = { p: qrot(q, view.p), q: qmul(q, view.q) };
    }
    const out = smooth(B.wood + 0.42, B.out + 0.10, s);
    if (out > 0) view = mixPose(view, hang(L.room, 0.80, sway * 1.3), out);
    if (home > 0) {
      view = mixPose(view, onShelf, home);
      view = { q: view.q, p: add(view.p, [0, 0, 0.9 * Math.sin(Math.PI * home) * (1 - home)]) };
    }

    // ---- light
    const night = smooth(0.14, B.dark, s) * (1 - smooth(B.out + 0.15, B.end - 0.12, s));
    const real = smooth(B.dive + 0.1, B.dive + 0.16, s) * (1 - smooth(B.wood + 0.25, B.wood + 0.3, s));
    const eye = mul(qrot(qconj(view.q), view.p), -1), eyeY = eye[1]; // the camera, measured on the plaque
    // first the light of the moon runs down the wood towards you; at the end the wood grows out from under the camera
    const turnTo = clamp((s - B.dive - 0.12) / (B.fly - 0.02 - B.dive - 0.12)), turnBack = clamp((s - B.fly - 0.50) / (B.wood + 0.12 - B.fly - 0.50));
    const edge: [number, number] = s < B.fly + 0.4 ? [mix(6.4, -6.2, Math.pow(turnTo, 0.8)), 0.55] : [mix(eyeY - 1.2, 6.6, Math.pow(turnBack, 1.9)), mix(0.22, 0.75, turnBack)];
    const plate = s < B.dark || (closing && home > 0) ? 1 : 0, off = closing ? 1 - smooth(0.75, 1, home) : lift, blur = smooth(0, 0.6, off);
    const M = poseMatrix(view, new Float32Array(16));
    const sky = smooth(B.dive + 0.02, B.dive + 0.32, s) * (1 - smooth(B.out + 0.1, B.out + 0.45, s));
    const warmLamp: V3 = [2.5, 1.9, 1.28], lampAt = add(view.p, [-8.5 + 5 * Math.sin(T * 0.35), 7.5, 8]);
    const ground = smooth(B.dive + 0.1, B.fly, s) * (1 - smooth(B.wood + 0.4, B.out, s));
    const overIt = add(view.p, qrot(view.q, [7, 3, 9]));
    const key = mix3(mix3([-6, 9, 4], lampAt, night), overIt, ground);
    const keyCol = mix3(mix3([0.50, 0.48, 0.45], warmLamp, night), [0.95, 0.90, 0.82], ground);
    const fall = mix(0, 0.0045, night * (1 - ground));
    const hi = mix3(mix3([0.62, 0.62, 0.62], [0.10, 0.085, 0.07], night), [0.17, 0.19, 0.25], ground);
    const lo = mix3(mix3([0.52, 0.51, 0.49], [0.055, 0.042, 0.032], night), [0.10, 0.08, 0.065], ground);

    // ---- projection, off centre so it agrees with the photograph's place on the page
    const zn = mix(0.05, 0.8, 1 - ground), zf = 110, P = this.P;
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
    {
      const { u, v1, v2, v3, v4, m4, tex } = use(this.progs.room);
      tex('uPhoto', 0, this.tex.photo); tex('uPage', 1, this.tex.page); tex('uStarsMap', 2, this.tex.sky); tex('uEarthMap', 7, this.tex.earth);
      v2('uView', L.w, L.h); v2('uPhotoSize', data.photo[0], data.photo[1]);
      v1('uPool', 0.62); v1('uDpr', gl.drawingBufferWidth / L.w); v1('uPlate', plate); v1('uBlur', blur); v1('uSky', sky);
      v1('uShadow', smooth(0, 0.14, off)); v1('uSoft', !L.air ? 0.001 : closing ? L.air * 0.7 : SOFT);
      v4('uCover', [c.x, c.y, c.k, box.y]); v2('uRect', box.x, box.x + box.w);
      v3('uCam', [cam.f, cam.x, cam.y]); m4('uBoard', M);
      v3('uWallP', add(onShelf.p, qrot(onShelf.q, [0, 0, -1.6]))); v3('uWallN', qrot(onShelf.q, [0, 0, 1]));
      v3('uBgA', NIGHT_A); v3('uBgB', NIGHT_B); v1('uNight', night); v3('uHalf', [FACE.w / 2, FACE.h / 2, 0]);
      v2('uGlow', L.room.x + L.room.w / 2, L.room.y + L.room.h * 0.45); v2('uAir', L.air, -1); v3('uPaper', L.paper);
      // The sky keeps its place over the moon. Once the camera looks at the wood instead, it hangs behind that.
      const zen = norm([0, 0.98, 0.13]), behind = s > B.wood + 0.5, drift = euler(0.10, 0.10 * Math.sin(T * 0.04), 0.5);
      const tx = behind ? qrot(drift, [1, 0, 0]) : qrot(view.q, [1, 0, 0]), tz = behind ? qrot(drift, [0, 0, -1]) : qrot(view.q, zen);
      const ty = behind ? cross(mul(tz, -1), tx) : qrot(view.q, cross([1, 0, 0], zen));
      if (u.uSkyTo) gl.uniformMatrix3fv(u.uSkyTo, false, [tx[0], ty[0], tz[0], tx[1], ty[1], tz[1], tx[2], ty[2], tz[2]]);
      const e = qrot(view.q, EARTH.at), seen = this.here.has('earth') && e[2] < -0.1 ? 1 : 0;
      v4('uEarth', [cam.x + (cam.f * e[0]) / -e[2], cam.y - (cam.f * e[1]) / -e[2], cam.f * EARTH.wide, seen * smooth(B.dive + 0.3, B.fly, s)]);
      draw(gl, this.quad);
    }

    gl.enable(gl.DEPTH_TEST);
    // the face of the plaque, which is the ground
    {
      const { u, v1, v2, v4, m4, tex } = use(this.progs.moon);
      m4('uM', M);
      tex('uPhoto', 0, this.tex.photo); tex('uHeight', 3, this.tex.height); tex('uFace', 4, this.tex.face); tex('uLight', 5, this.tex.light); tex('uNear', 6, this.tex.near);
      const ball = 0.10 * smooth(B.dive + 0.2, B.fly - 0.05, s) * (1 - smooth(B.fly + 0.42, B.wood + 0.25, s));
      v4('uBall', [eye[0], eye[1], ball, 0]); v2('uLow', data.ground[0], data.ground[1]);
      v1('uRelief', smooth(0, 0.3, off) * (1 + 1.6 * ground)); // deeper while it is flown over, so near and far move apart
      v4('uPatch', this.here.has('near') ? data.patch : [99, 99, 1, 1]);
      v1('uReal', real); v1('uClose', ground); v2('uEdge', edge[0], edge[1]);
      v1('uRake', Math.max(0.5 * smooth(0.4, 0.7, s) * (1 - home), ground * 0.9));
      v1('uPhotoMix', closing ? smooth(0.72, 1, home) : (1 - smooth(0.05, 0.55, lift)) * (1 - smooth(0, 0.2, s)));
      const h = data.toPhoto;
      if (u.uTo) gl.uniformMatrix3fv(u.uTo, false, [h[0], h[3], h[6], h[1], h[4], h[7], h[2], h[5], h[8]]);
      v2('uPhotoSize', data.photo[0], data.photo[1]);
      draw(gl, this.ground);
    }
    if (ground < 0.02) {
      const { m4, tex, v1 } = use(this.progs.board);
      m4('uM', M); tex('uFace', 4, this.tex.face); v1('uShown', closing ? 1 - smooth(0.9, 1, home) : smooth(0, 0.06, lift));
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      draw(gl, this.board);
      gl.disable(gl.BLEND);
    }

    // dust in the lamplight
    const dust = night * (1 - smooth(B.dive, B.dive + 0.3, s) + smooth(B.wood + 0.5, B.out, s));
    if (dust > 0.02) {
      const a: number[] = [], b: number[] = [];
      for (let i = 0; i < 34; i++) {
        const u = (i * 0.618) % 1, v = (i * 0.414 + T * 0.006 * (1 + (i % 3))) % 1, w = (i * 0.732) % 1, z = -(8 + 14 * w);
        a.push((((u - 0.5) * L.w * 1.1 + L.w / 2 - cam.x) / cam.f) * -z + 0.3 * Math.sin(T * 0.3 + i), (-((v * 1.1 - 0.05) * L.h - cam.y) / cam.f) * -z, z, 0.035 + 0.03 * ((i * 7) % 5) * 0.25 + 0.012 * w);
        b.push(1, dust * (0.25 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(T * 0.7 + i * 1.9), 2)), 1, 0);
      }
      gl.depthMask(false); this.lay(a, b); gl.depthMask(true);
    }

    // Everything dissolves before the line of words, into the flat colour it stands on.
    const wide = L.last.w < L.w, air = L.air > 0 ? smooth(0.26, 0.42, s) * (wide ? 1 - smooth(0.4, 0.9, home) : 1) : 0;
    if (air > 0.002) {
      gl.disable(gl.DEPTH_TEST);
      const { v2, v3 } = use(this.progs.room);
      // it goes dark, and light again, just as the wall does
      const dusk = mix3([1, 1, 1], [0.119, 0.062, 0.031], smooth(0, 0.75, night)), room = L.paper.map((v, i) => v * dusk[i]) as V3;
      v3('uPaper', mix3(room, mix3(NIGHT_B, SPACE, sky), smooth(0.45, 1, night))); v2('uAir', L.air, air);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      const top = Math.ceil(L.air * 1.85 * (gl.drawingBufferHeight / L.h)); // only as far down as it reaches
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, gl.drawingBufferHeight - top, gl.drawingBufferWidth, top);
      draw(gl, this.quad);
      gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }

  /** Dust: small flat marks that add their light. */
  private lay(at: number[], look: number[]) {
    const gl = this.gl;
    [at, look].forEach((d, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, this.marks.buffers[1 + i]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(d)); });
    const { p, u } = this.progs.mark;
    gl.useProgram(p);
    gl.uniformMatrix4fv(u.uP, false, this.P);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    draw(gl, this.marks, at.length / 4);
    gl.disable(gl.BLEND);
  }

  dispose() { this.over = true; this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

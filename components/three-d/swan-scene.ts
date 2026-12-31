// The page of the swan ship plaque. The plaque stands on the sill of an open window by the sea, in the mist of the morning, and out on
// the water is a swan. We go out to it; the mist lifts, and the swan is the prow of a ship under full sail. Along her side and up
// to the gulls, then behind her, and she sails for the low sun in the west until she is small; and we are back at the window, with
// the plaque in the last light and the ship on the horizon.

import { draw, mesh, type Mesh } from './gl';
import * as S from './swan-shaders';
import { noises, Pool, seen, Stand, type Cam } from './kit';
import type { BoardFiles } from './kit-files';
import { FULL_VS, MAT_FS } from './kit-shaders';
import { gull, onSill, ship, sill, type Rig } from './swan-build';
import { add, axis, clamp, lookAt, mix3, mul, norm, poseMatrix, qconj, qmul, qrot, smooth, sub, type Pose, type V3 } from './math';
import type { Input, Turn } from './stage-engine';
import { Solid, WIRE_VS } from './solid';
import { glide, much, type Track } from './tracks';

const deg = Math.PI / 180, END = 4.05, INCH = 0.0254;
/** The plaque leans on the window's middle post; boards.py has the same numbers, and the same camera. */
const LEAN = 12 * deg, PLACE: Pose = { p: [-2.0, 4 * Math.cos(LEAN) + 0.02, -4.85 - 4 * Math.sin(LEAN)], q: axis([1, 0, 0], -LEAN) }, EYE: V3 = [1.7, 10.2, 31], AT: V3 = [-0.7, 4.7, -4];
/** Where the window is, seen from the ship: before her bow in the morning, far behind her in the evening. */
const MORNING: Pose = { p: [42.5, 5.9, 52], q: axis([0, 1, 0], 34.6 * deg) }, EVENING: Pose = { p: [-232, 5.9, 94], q: axis([0, 1, 0], -64.4 * deg) };
const out = (w: Pose, x: number, y: number, z: number): V3 => add(w.p, qrot(w.q, [x * INCH, y * INCH, z * INCH])), am = (x: number, y: number, z: number) => out(MORNING, x, y, z), pm = (x: number, y: number, z: number) => out(EVENING, x, y, z);
const VIEW: [when: number, eye: V3, at: V3, rest?: boolean][] = [
  [0, am(...EYE), am(...AT), true], [0.10, am(...EYE), am(...AT), true], [0.42, am(7.4, 11.4, 5), am(10, 11, -60)], [0.60, am(11, 12, -70), am(14, 11, -300)], [0.98, [22.5, 3.2, 15.5], [12.7, 8.6, 0]], [1.30, [19.8, 1.7, 7.4], [12.2, 9.4, 0]], [1.68, [18.6, 2.0, 10.5], [8.0, 11.2, 0]],
  [2.05, [10.5, 5.5, 28], [1.2, 11.2, 0]], [2.45, [-15, 15, 24], [0.5, 10.6, 0]], [2.85, [-29, 10, 14], [5, 10.2, -1]], [3.10, [-62, 8.4, 26], [6, 9.6, 0]], [3.36, pm(8, 12, -46), pm(16, 11, -340)], [3.62, pm(4.2, 11.2, 16), pm(0.4, 7.4, -7)], [END, pm(...EYE), pm(...AT), true],
];
const LIFT: Track = [[1.12, 0], [1.76, 1]], WEST: Track = [[2.15, 0], [2.95, 1]], WAY: Track = [[1.15, 0], [1.9, 1]];
type Sky = { hi: V3; lo: V3; skyHi: V3; skyLo: V3; sunCol: V3; thick: number };
const MIST: Sky = { hi: [0.86, 0.87, 0.87], lo: [0.42, 0.45, 0.48], skyHi: [0.205, 0.275, 0.335], skyLo: [0.44, 0.435, 0.425], sunCol: [0.95, 0.60, 0.33], thick: 0.0042 }, CLEAR: Sky = { hi: [0.52, 0.58, 0.66], lo: [0.27, 0.31, 0.34], skyHi: [0.105, 0.25, 0.53], skyLo: [0.60, 0.72, 0.80], sunCol: [1.95, 1.66, 1.24], thick: 0.0009 }, GOLD: Sky = { hi: [0.30, 0.30, 0.37], lo: [0.20, 0.16, 0.15], skyHi: [0.150, 0.195, 0.36], skyLo: [0.98, 0.54, 0.27], sunCol: [2.0, 1.02, 0.42], thick: 0.0010 };
const SUN: [number, V3][] = [[0, [-0.57, 0.155, -0.80]], [1.0, [-0.54, 0.24, -0.80]], [1.75, [-0.50, 0.50, -0.70]], [2.3, [0.30, 0.34, -0.90]], [2.85, [0.948, 0.105, -0.317]], [3.2, [0.948, 0.062, -0.317]]];
type Shade = { fb: WebGLFramebuffer; tex: WebGLTexture; m: Float32Array };
const times = (a: Float32Array, b: Float32Array) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

export class SwanScene extends Stand {
  private rig!: Rig; private gulls!: Mesh; private sill!: Mesh; private lying!: Mesh; private side!: Mesh; private cloth!: Mesh; private pool!: Pool; private shade!: Shade; private run = 0;

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<SwanScene> {
    const scene = new SwanScene(gl);
    scene.make('sea', FULL_VS, S.SEA_FS); scene.make('ship', S.SHIP_VS, S.SHIP_FS); scene.make('rope', WIRE_VS, S.ROPE_FS); scene.make('gull', S.GULL_VS, S.GULL_FS); scene.make('thing', S.THING_VS, S.THING_FS); scene.make('plaque', S.FACE_VS, S.FACE_FS); scene.make('cloth', S.CLOTH_VS, S.CLOTH_FS); scene.make('cast', S.CAST_VS, S.CAST_FS); scene.make('mat', FULL_VS, MAT_FS);
    scene.tex.noise = noises(gl); scene.pool = new Pool(gl);
    await turn(); scene.rig = ship(gl); await turn(); scene.things(); await turn();
    await scene.ready(files, turn);
    return scene;
  }

  private things() {
    const gl = this.gl; let seed = 8; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    this.gulls = gull(gl, Array.from({ length: 13 * 4 }, rnd)); this.sill = sill().mesh(gl); this.lying = onSill().mesh(gl);
    const e = new Solid(); e.box([0, 0, -0.254], [9.97, 7.97, 0.5], [0.52, 0.375, 0.225, 5]); this.side = e.mesh(gl);
    const uv: number[] = [], ix: number[] = [], n = 90, m = 24; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) uv.push(i / n, j / m); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } this.cloth = mesh(gl, [[0, 2, new Float32Array(uv)]], new Uint16Array(ix));
    // the evening sun, as it falls through the window
    const N = 1024, tex = gl.createTexture() as WebGLTexture, fb = gl.createFramebuffer() as WebGLFramebuffer; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT16, N, N, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null);
    for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const mid: V3 = [0, 8, 0], P = new Float32Array(16), f = 60; P[0] = 1 / 26; P[5] = 1 / 20; P[10] = -1 / f; P[14] = -1; P[15] = 1; this.shade = { fb, tex, m: times(P, poseMatrix(lookAt(add(mid, mul(this.sunIn, f)), mid, [0, 1, 0]), new Float32Array(16))) };
  }
  /** The evening sun as it stands to the room: a little higher than it is, so that it reaches the sill. */
  private get sunIn(): V3 { const d = qrot(qconj(EVENING.q), [0.948, 0.062, -0.317]); return norm([d[0], 0.20, d[2]]); }

  protected async ready(files: Promise<BoardFiles>, turn: Turn) {
    await super.ready(files, turn);
    const gl = this.gl; gl.enable(gl.DEPTH_TEST); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 2); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shade.fb); gl.viewport(0, 0, 1024, 1024); gl.clear(gl.DEPTH_BUFFER_BIT);
    const u = this.use('cast'); u.m4('uP', this.shade.m); for (const [what, where] of this.standing()) { u.m4('uPlace', where); draw(gl, what); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  private standing(): [Mesh, Float32Array][] { const one = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); return [[this.lying, one], [this.side, poseMatrix(PLACE, new Float32Array(16))], [this.sill, one]]; }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl, T = (this.clock += dt), closing = s > 3.0, wide = L.last.w < L.w, box = closing ? this.lastBox() : L.photo, room = L.room, photoCam = this.photoCam(box);
    const far: Cam = { f: wide ? L.h * 0.92 : L.w * 1.12, x: L.w / 2, y: room.y + room.h * 0.52 }, near = closing ? 1 - smooth(3.30, END, s) : smooth(0.08, 0.56, s), cam = Stand.between(photoCam, far, near);
    const at = VIEW.map((v) => v[0]), rest = VIEW.map((v) => !!v[3]), eye0 = glide(at, VIEW.map((v) => v[1]), rest, s), aim = glide(at, VIEW.map((v) => v[2]), rest, s), arm = sub(eye0, aim), free = smooth(0.7, 1.0, s) * (1 - smooth(3.0, 3.2, s)), k = 0.35 + 0.65 * free;
    const round = clamp(Math.sin(input.yaw) * 0.5 + input.tiltY * 0.2, -0.45, 0.45) * k, lift_ = clamp((input.pitch + input.tiltX) * 0.35, -0.10, 0.25) * k, eye = add(aim, qrot(axis([0, 1, 0], round), add(arm, [0, lift_ * Math.hypot(...arm) * 0.6, 0]))); eye[1] = Math.max(eye[1], 0.6);
    const inside = s < 0.80 || s > 3.26, home = s < 1.8 ? MORNING : EVENING, view = lookAt(eye, aim, [0, 1, 0]), M = poseMatrix(view, new Float32Array(16)), P = this.lens(cam, inside ? 0.05 : 0.4, 1500), back = qconj(view.q), ax = [qrot(back, [1, 0, 0]), qrot(back, [0, 1, 0]), qrot(back, [0, 0, 1])], turned = [0, 1, 2].flatMap((r) => ax.map((a) => a[r]));
    const lift = much(LIFT, s), west = much(WEST, s), go = much(WAY, s), sky = (a: 'hi' | 'lo' | 'skyHi' | 'skyLo' | 'sunCol'): V3 => mix3(mix3(MIST[a], CLEAR[a], lift), GOLD[a], west), thick = (MIST.thick * (1 - lift) + CLEAR.thick * lift) * (1 - west) + GOLD.thick * west, sun = norm(glide(SUN.map((v) => v[0]), SUN.map((v) => v[1]), SUN.map((_, i) => !i), s)); this.run += dt * go * 4.2;
    // she rolls a little, more with the wind up
    const roll = (0.006 + 0.022 * go) * Math.sin(T * 0.62), pitch = (0.003 + 0.010 * go) * Math.sin(T * 0.83 + 1), her: Pose = { p: [0, 0.05 * Math.sin(T * 0.7), 0], q: qmul(axis([1, 0, 0], roll - 0.035 * go), axis([0, 0, 1], pitch)) }, H = poseMatrix(her, new Float32Array(16));
    const set = (name: string) => { const u = this.use(name); u.tex('uNoise', 0, this.tex.noise); u.v1('uTime', T); u.v1('uLift', lift); u.v1('uThick', thick); u.v3('uFrom', eye); u.v3('uSun', sun); u.v3('uSunCol', sky('sunCol')); u.v3('uSkyHi', sky('skyHi')); u.v3('uSkyLo', sky('skyLo')); u.v3('uHi', sky('hi')); u.v3('uLo', sky('lo')); u.v1('uLamp', west); u.m4('uShip', H); u.m4('uP', P); u.m4('uM', M); return u; };

    // the ship upside down, for the water
    const dist = Math.hypot(...eye), near_ = dist < 150;
    this.begin();
    if (near_) { this.pool.begin(); gl.enable(gl.DEPTH_TEST); this.blend(true); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const D = M.slice(); D[4] *= -1; D[5] *= -1; D[6] *= -1; const u = set('ship'); u.m4('uM', D); draw(gl, this.rig.solid); this.blend(false); gl.disable(gl.DEPTH_TEST); this.pool.end(); }

    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT);
    const inM = new Float32Array(16); let from: V3 = [0, 0, 0]; const roomSet = (name: string) => { const u = this.use(name); u.tex('uNoise', 0, this.tex.noise); u.tex('uShade', 2, this.shade.tex); u.m4('uCast', this.shade.m); u.v1('uTime', T); u.v1('uEve', home === EVENING ? 1 : 0); u.v1('uLit', 1); u.v3('uFrom', from); u.v3('uSunIn', this.sunIn); u.m4('uP', P); u.m4('uM', inM); return u; };
    if (inside) {
      from = mul(qrot(qconj(home.q), sub(eye, home.p)), 1 / INCH); poseMatrix({ q: qmul(view.q, home.q), p: seen(view, home.p) }, inM); for (let i = 0; i < 12; i++) if (i % 4 < 3) inM[i] *= INCH;
      { const u = roomSet('plaque'); u.tex('uFace', 3, this.tex.face); u.m4('uPlace', poseMatrix(PLACE, new Float32Array(16))); draw(gl, this.face); }
      const u = roomSet('thing'); for (const [what, where] of this.standing()) { u.m4('uPlace', where); draw(gl, what); }
    }
    { const u = set('sea'); u.tex('uPool', 1, this.pool.tex); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v3('uCam', [cam.f, cam.x, cam.y]); u.m3('uTurn', turned); u.v1('uWind', 0.02 + go * (0.62 - 0.22 * west)); u.v1('uRun', this.run); u.v1('uFoam', near_ ? go : go * 0.6); u.v1('uMirror', near_ ? 1 : 0); gl.depthFunc(gl.LEQUAL); draw(gl, this.quad); }
    this.blend(true);
    { set('ship'); gl.depthMask(true); draw(gl, this.rig.solid); }
    { const u = set('rope'); u.m4('uM', times(M, H)); u.v2('uScreen', gl.drawingBufferWidth / 2, gl.drawingBufferHeight / 2); u.v1('uThin', 0.55); gl.depthMask(false); draw(gl, this.rig.ropes); gl.depthMask(true); }
    { const birds = smooth(1.45, 1.8, s) * (1 - smooth(3.1, 3.3, s)); if (birds > 0) { const u = set('gull'); u.v1('uBirds', birds); draw(gl, this.gulls); } }
    if (inside) for (const side of [-1, 1]) { const u = roomSet('cloth'); u.v1('uSide', side); draw(gl, this.cloth); }
    this.blend(false); gl.disable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);

    const frame = closing ? smooth(3.58, END, s) : 1 - smooth(0.12, 0.42, s);
    this.mat(box, closing, frame);
    this.strip(s, L.paper, closing ? frame : 0);
  }
}

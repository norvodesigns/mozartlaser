// The dove plaque's page. The dove comes up out of the wood, whose clean face is seen where it was, beats its wings over it and is
// gone past us into the morning. Outside it flies above a river; then a cloud takes it in, and the cloud is the wall its plaque
// stands before. It comes back into its place in the wood, and one feather after it.

import { draw, type Mesh } from './gl';
import * as D from './dove-shaders';
import { dove, flying, hold, type Bird, type Hold } from './bird';
import { bed, LONG, valley, type Valley } from './dove-build';
import { DAYLIGHT, noises, Stand, type Cam } from './kit';
import type { BoardFiles } from './kit-files';
import { FULL_VS } from './kit-shaders';
import { add, axis, clamp, euler, lookAt, mix, mix3, mixPose, mul, norm, poseMatrix, qconj, qmul, qrot, smooth, type Pose, type Q4, type V3 } from './math';
import { hex } from './hex';
import type { Input, Turn } from './stage-engine';
import { glide } from './tracks';

const INK = hex('#32496f'), WALL: V3 = [0.60, 0.54, 0.53];
const SUN = norm([-0.80, 0.20, -0.57]), HIGH = 104; // the sun outside; and how high it flies over the river
const LEAVES = 1.0, OUT = 1.62, IN = 3.18, HOME = 3.86; // it stirs; it is outside; the cloud; it is back in the wood
/** The way the engraving shows it: where on the plaque (inches from its middle), how large (inches to a metre of dove), which way round. */
const DRAWN = { at: [-0.493, -1.257, 0] as V3, size: 7.147, turn: qmul(axis([0, 0, 1], -0.614), qmul(axis([1, 0, 0], -0.326), axis([0, 1, 0], 0.676))) };
const STILL: Required<Hold> = { lift: [1.281, 0.47], hand: 0.128, open: 1.024, pitch: -0.236, bend: 0.361, fan: 0.591, tail: -0.271, head: 1.165, sweep: [0.281, -0.045], twist: [-0.598, 0.593], roll: 0.75 };
/** Beside it outside: where the camera is, seen from the dove, and what it looks at. */
const ROUND: [place: number, at: V3, to: V3, rest?: boolean][] = [
  [OUT - 0.1, [0.66, -0.34, 0.66], [-0.10, 0.08, 0], true],
  [1.98, [0.90, 0.12, 0.56], [-0.20, 0.02, 0]],
  [2.36, [0.98, 0.47, 0.16], [-0.35, -0.13, 0]],
  [2.76, [0.44, 0.47, 0.90], [-0.14, -0.05, 0]],
  [3.05, [-0.50, 0.22, 0.90], [-0.02, 0.02, 0]],
  [IN + 0.1, [-0.84, 0.05, 0.42], [0, 0.02, 0], true],
];

export class DoveScene extends Stand {
  private bird!: Bird; private v!: Valley; private sheet!: Mesh;
  private beat = 0; private gone = 0; private cast!: { fb: WebGLFramebuffer; tex: WebGLTexture }; private late = 0; private fell = -1; private was = 0;

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<DoveScene> {
    const scene = new DoveScene(gl);
    scene.make('plume', D.PLUME_VS, D.PLUME_FS); scene.make('flesh', D.FLESH_VS, D.FLESH_FS); scene.make('castp', D.PLUME_VS, D.CAST_FS); scene.make('castf', D.FLESH_VS, D.CAST_FS); scene.make('shade', D.SHADE_VS, D.SHADE_FS); scene.make('plate', D.PLATE_VS, D.PLATE_FS);
    scene.make('sky', FULL_VS, D.SKY_FS); scene.make('land', D.LAND_VS, D.LAND_FS); scene.make('tree', D.TREE_VS, D.LAND_FS); scene.make('mist', D.LAND_VS, D.MIST_FS); scene.make('swift', D.SWIFT_VS, D.SWIFT_FS); scene.make('veil', FULL_VS, D.VEIL_FS);
    scene.tex.noise = noises(gl);
    await turn();
    scene.bird = dove(gl);
    await turn();
    scene.v = valley(gl);
    await turn();
    scene.cast = { fb: gl.createFramebuffer() as WebGLFramebuffer, tex: gl.createTexture() as WebGLTexture };
    gl.bindTexture(gl.TEXTURE_2D, scene.cast.tex); gl.texStorage2D(gl.TEXTURE_2D, 7, gl.RGBA8, 256, 256);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.cast.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, scene.cast.tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    await scene.ready(files, turn);
    return scene;
  }

  frame(s: number, dt: number, input: Input) {
    const Y = this.layout, gl = this.gl;
    this.clock += dt;
    const closing = s > 2.4, wide = Y.last.w < Y.w, box = closing ? this.lastBox() : Y.photo, photoCam = this.photoCam(box), roomCam = this.roomCam(), near = smooth(0.08, 0.8, s), cam = closing ? photoCam : Stand.between(photoCam, roomCam, near);
    const front = this.hang(roomCam, Y.room, 0.96, 0, undefined, 0), lean: Pose = { p: this.shelf.p, q: qmul(euler((input.pitch + input.tiltX) * 0.25 * (1 - near), (Math.sin(input.yaw) * 0.3 + input.tiltY * 0.25) * (1 - near), 0), this.shelf.q) };
    const pose = closing ? this.shelf : mixPose(lean, front, near), real = closing ? 1 : 1 - smooth(0.05, 0.5, near), outside = s > OUT - 0.08 && s < IN + 0.16;
    const strip = mix3(Y.paper, INK, closing ? 1 - smooth(IN - 0.02, IN + 0.16, s) : smooth(OUT - 0.09, OUT - 0.02, s)), white = closing ? smooth(IN - 0.16, IN + 0.05, s) * (1 - smooth(IN + 0.08, IN + 0.27, s)) : smooth(OUT - 0.17, OUT - 0.03, s) * (1 - smooth(OUT + 0.01, OUT + 0.18, s));

    this.begin();
    if (outside && s > OUT && s < IN + 0.08) this.world(s, dt, input);
    else {
      this.room({ cam, box, pose, plate: 1, roam: closing ? 0 : 1, blur: closing ? 0 : wide ? smooth(0.1, 0.5, near) : 0, closing, paper: closing ? strip : undefined });
      this.plaque(s, dt, cam, box, pose, closing, real, near);
    }
    if (white > 0) { const u = this.use('veil'); u.tex('uNoise', 0, this.tex.noise); u.v1('uTime', this.clock); u.v2('uView', Y.w, Y.h); u.v1('uDpr', this.dpr); u.v1('uMuch', white); u.v3('uCol', closing ? WALL : [0.98, 0.86, 0.74]); this.blend(true); draw(gl, this.quad); this.blend(false); }
    this.strip(s, strip, closing ? smooth(IN + 0.2, HOME, s) : 0);
  }

  /** The dove: its bones laid, and drawn with what `set` says about the light and the camera. */
  private fly(h: Hold, W: Float32Array, cam: { P: Float32Array; M: Float32Array; eye: V3 }, light: { sun: V3; col: V3; up: V3; down: V3 }, wood = 0, onto?: { m: number[]; tex: WebGLTexture; raw: number }) {
    const gl = this.gl;
    hold(gl, this.bird, h);
    const set = (name: string) => {
      const u = this.use(name);
      u.m4('uP', cam.P); u.m4('uM', cam.M); u.m4('uW', W); u.v3('uEye', cam.eye); u.v3('uSun', light.sun); u.v3('uSunCol', light.col); u.v3('uUp', light.up); u.v3('uDown', light.down);
      u.v2('uView', this.layout.w, this.layout.h); u.v1('uDpr', this.dpr); u.v1('uWood', wood); u.v1('uHead', h.head); u.v1('uRaw', onto?.raw ?? 0); u.tex('uFace', 1, onto?.tex ?? this.tex.face); u.m3('uOnto', onto?.m ?? [0, 0, 0, 0, 0, 0, 0, 0, 1]); u.tex('uNoise', 0, this.tex.noise);
    };
    gl.enable(gl.DEPTH_TEST);
    set('flesh'); draw(gl, this.bird.body); set('plume'); draw(gl, this.bird.coat); draw(gl, this.bird.wings);
    gl.disable(gl.DEPTH_TEST);
  }

  private plaque(s: number, dt: number, cam: Cam, box: { x: number; y: number }, pose: Pose, closing: boolean, real: number, near: number) {
    const gl = this.gl, I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), P = this.lens(cam, 0.3, 160), M = poseMatrix(pose, new Float32Array(16)), [w, h] = this.data.size, away = closing ? 1 - smooth(HOME - 0.05, HOME + 0.03, s) : smooth(LEAVES, LEAVES + 0.07, s);
    // the wood, with its dove or without
    if (!closing) {
      const edge = smooth(0.02, 0.2, near), side: [V3, V3] = [[0.50, 0.32, 0.17], [0.76, 0.55, 0.34]];
      if (away > 0) { this.board({ cam, pose, light: DAYLIGHT, real, melt: 0, edge, side, face: this.tex.bare }); gl.clear(gl.DEPTH_BUFFER_BIT); }
      if (away < 1) this.board({ cam, pose, light: DAYLIGHT, real, melt: away, edge: away > 0 ? 0 : edge, side });
    } else if (away > 0) { const u = this.use('plate'); u.m4('uP', P); u.m4('uM', M); u.v2('uHalf', w / 2, h / 2); u.tex('uBare', 0, this.tex.bare); u.v1('uMuch', away); this.blend(true); draw(gl, this.marksQuad()); this.blend(false); }
    if (closing) this.feather(s, dt, P, pose);
    this.was = s;
    if (away <= 0) return;

    // where it is: `out` 0 in the wood, 1 past the camera
    const out = closing ? 1 - smooth(IN + 0.06, HOME - 0.08, s) : clamp((s - LEAVES) / (OUT - LEAVES)), lift = smooth(0, 0.5, out), stir = smooth(0.02, 0.3, out);
    this.beat += dt * mix(0, 11.5, stir) * (closing ? 0.9 : 1);
    if (out < 0.02) this.beat = 0.9;
    const dist = -pose.p[2], to: V3[] = closing ? [[0, 0, 0], [0.45, 0.5, 1.1], [1.0, 1.5, dist * 0.35], [2.4, 3.2, dist * 0.8]] : [[0, 0, 0], [0.12, 0.60, 1.4], [0.30, 1.35, dist * 0.60], [0.10, 1.35, dist * 0.965]];
    const way = glide([0, 0.34, 0.72, 1], to, [true, false, false, false], out), bob = 0.05 * lift * Math.sin(this.beat + 2.2);
    const at = add(pose.p, qrot(pose.q, add(DRAWN.at, add(way, [0, bob, 0])))), faces: Q4 = closing ? qmul(axis([0, 1, 0], 0.62), axis([0, 0, 1], -0.35)) : qmul(axis([0, 1, 0], 1.38), axis([0, 0, 1], -0.62));
    const turn = mixPose({ p: at, q: qmul(pose.q, DRAWN.turn) }, { p: at, q: faces }, smooth(0.05, 0.85, out)), W = poseMatrix({ p: at, q: turn.q }, new Float32Array(16)), size = DRAWN.size * (w / 5);
    for (let i = 0; i < 12; i++) if (i % 4 !== 3) W[i] *= size;
    const f = flying(this.beat, 1), b = (a: number, c: number) => mix(a, c, stir), H: Hold = { lift: [b(STILL.lift[0], f.lift[0]), b(STILL.lift[1], f.lift[1])], hand: b(STILL.hand, f.hand), open: b(STILL.open, f.open), pitch: b(STILL.pitch, f.pitch), bend: b(STILL.bend, f.bend), fan: b(STILL.fan, f.fan + 0.1), tail: b(STILL.tail, f.tail - 0.1), head: b(STILL.head, f.head), sweep: [b(STILL.sweep[0], 0), b(STILL.sweep[1], 0)], twist: [b(STILL.twist[0], 0), b(STILL.twist[1], 0)], roll: b(STILL.roll, 0) };

    this.shadow(H, W, pose, way[2] + 0.12, P, M, smooth(0.0, 0.10, out) * (1 - smooth(0.7, 1, out)));
    // the engraving's colours while it is still in the wood
    const c = this.cover(box as never), k = c.k, [pw, ph] = this.data.photo, g = (cam.f / dist) * w, gh = (cam.f / dist) * h, x0 = cam.x + (cam.f * pose.p[0]) / dist - g / 2, y0 = cam.y - (cam.f * pose.p[1]) / dist - gh / 2;
    const onto = closing ? { m: [1 / (k * pw), 0, -c.x / (k * pw), 0, 1 / (k * ph), -c.y / (k * ph), 0, 0, 1], tex: this.tex.photo, raw: 1 } : { m: [1 / g, 0, -x0 / g, 0, 1 / gh, -y0 / gh, 0, 0, 1], tex: this.tex.face, raw: 0 };
    gl.clear(gl.DEPTH_BUFFER_BIT);
    this.fly(H, W, { P, M: I, eye: [0, 0, 0] }, { sun: norm([-0.48, 0.72, 0.42]), col: [0.78, 0.71, 0.62], up: [0.50, 0.50, 0.51], down: [0.36, 0.32, 0.28] }, closing ? smooth(0.10, 0.0, out) : 1 - smooth(0.02, 0.16, out), onto);
  }
  /** One feather after it, once it is home: rocking down to the shelf before the plaque, where it stays; beside the words, where the shelf is out of sight, on past it. */
  private feather(s: number, dt: number, P: Float32Array, pose: Pose) {
    if (s < HOME - 0.02) { this.fell = -1; return; }
    this.fell = this.fell < 0 && s - this.was > 0.15 ? 9 : Math.max(0, this.fell) + dt;
    const gl = this.gl, [w, h] = this.data.size, t = this.fell, k = clamp(t / 4.6), low = -h / 2 + (this.layout.last.w < this.layout.w ? -1.6 : 0.10), y = mix(h * 0.30, low, k), swing = 1 - smooth(0.72, 1, k), a = t * 2.35, x = w * mix(-0.02, 0.24, k) + 0.62 * Math.sin(a) * swing * smooth(0, 0.15, k), z = mix(0.75, 0.95, k);
    const own = qmul(axis([0, 0, 1], (0.62 * Math.cos(a) - 0.1) * swing + 0.015), qmul(axis([1, 0, 0], mix(0.34, 0.55, swing)), axis([0, 1, 0], mix(-0.7, 0.5, k)))), size = DRAWN.size * 1.3, D = pose.q;
    const lay = (p: V3, q: Q4, flat = 1) => { const m = poseMatrix({ p: [0, 0, 0], q }, new Float32Array(16)); for (let i = 0; i < 12; i++) if (i % 4 !== 3) m[i] *= size * (i % 4 === 1 ? flat : 1); const r = [0, 1, 2].map((c) => qrot(D, [m[c * 4], m[c * 4 + 1], m[c * 4 + 2]])), o = add(pose.p, qrot(D, p)); return new Float32Array([...r[0], 0, ...r[1], 0, ...r[2], 0, ...o, 1]); };
    const I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), show = smooth(0, 0.35, t), high = y - low, c = 1 - 0.30 * (1 - smooth(0, 1.5, high)) * show;
    if (c < 0.995) { const u = this.use('castp'); u.m4('uP', P); u.m4('uM', I); u.m4('uW', lay([x + 0.10 + high * 0.4, -h / 2 + 0.005, z + 0.05 + high * 0.1], own, 0.001)); u.v1('uHead', 0); gl.enable(gl.BLEND); gl.blendColor(c, c, c, 1); gl.blendFunc(gl.ZERO, gl.CONSTANT_COLOR); draw(gl, this.bird.one); this.blend(false); }
    const u = this.use('plume'); u.m4('uP', P); u.m4('uM', I); u.m4('uW', lay([x, y, z], own)); u.v3('uEye', [0, 0, 0]); u.v3('uSun', norm([-0.48, 0.72, 0.42])); u.v3('uSunCol', [0.80, 0.74, 0.68]); u.v3('uUp', [0.52, 0.52, 0.53]); u.v3('uDown', [0.34, 0.31, 0.29]);
    u.v2('uView', this.layout.w, this.layout.h); u.v1('uDpr', this.dpr); u.v1('uWood', 0); u.v1('uHead', 0); u.v1('uRaw', 0); u.tex('uFace', 1, this.tex.face); u.m3('uOnto', [0, 0, 0, 0, 0, 0, 0, 0, 1]); u.tex('uNoise', 0, this.tex.noise);
    draw(gl, this.bird.one);
  }
  private marksQuad() { return (this.sheet ??= squareOf(this.gl)); }

  /** What of the light it keeps from the wood: drawn small from where the light comes, and laid on softly, softer the further off it is. */
  private shadow(h: Hold, W: Float32Array, pose: Pose, off: number, P: Float32Array, M: Float32Array, much: number) {
    if (much <= 0.01) return;
    const gl = this.gl, q = qconj(pose.q), O = poseMatrix({ p: mul(qrot(q, pose.p), -1), q }, new Float32Array(16)), R = 4.6, l: V3 = [0.42, -0.62, 1]; // so far across and down for each inch off the wood
    hold(gl, this.bird, h);
    // across the wood and along the light; what is further along only gets in the way
    const C = new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, l[0] / R, l[1] / R, 0.02, 0, 0, 0, 0, 1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.cast.fb); gl.viewport(0, 0, 256, 256); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const [n, m] of [['castf', [this.bird.body]], ['castp', [this.bird.coat, this.bird.wings]]] as [string, Mesh[]][]) { const u = this.use(n); u.m4('uP', C); u.m4('uM', O); u.m4('uW', W); for (const x of m) draw(gl, x); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.cast.tex); gl.generateMipmap(gl.TEXTURE_2D);
    const [w, t] = this.data.size, u = this.use('shade');
    u.m4('uP', P); u.m4('uM', M); u.v2('uHalf', w / 2, t / 2); u.tex('uCast', 0, this.cast.tex); u.v4('uFrame', [0, 0, R, R]); u.v1('uSoft', clamp(1 + off * 1.1, 0, 5.2)); u.v1('uMuch', much / (1 + off * 0.16));
    gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); draw(gl, this.marksQuad()); this.blend(false);
  }

  private world(s: number, dt: number, input: Input) {
    const gl = this.gl, Y = this.layout, T = this.clock, wide = Y.last.w < Y.w;
    const at = ROUND.map((p) => p[0]), rest = ROUND.map((p) => !!p[3]), eye0 = glide(at, ROUND.map((p) => p[1]), rest, s), to = glide(at, ROUND.map((p) => p[2]), rest, s), eye = mul(eye0, wide ? 1.0 : 1.22);
    this.gone += dt * 15; this.beat += dt * 9.5; this.late += dt;
    const x = 1360 - this.gone - (s - OUT) * 260, here: V3 = [x, HIGH + 6 * Math.sin(T * 0.3), mix(bed(x), bed(x - 260), 0.5) + 22];
    // a few beats, then a while on open wings
    const go = smooth(-0.35, 0.25, Math.sin(this.late * 0.95 + 1.2)), swing = Math.sin(T * 0.8) * 0.05, h = flying(this.beat, 0.18 + 0.72 * go);
    const bird = poseMatrix({ p: [0, 0.03 * Math.sin(T * 1.1) - 0.02 * Math.cos(this.beat) * go, 0], q: euler(0.10 * Math.sin(T * 0.47), 0, -0.05 + swing) }, new Float32Array(16));
    const cam: Cam = { f: (Y.h - Y.air) * (wide ? 1.0 : 0.80), x: Y.w / 2, y: Y.room.y + Y.room.h * 0.47 }, turn = euler((input.pitch + input.tiltX) * 0.25, Math.sin(input.yaw) * 0.35 + input.tiltY * 0.25, 0);
    let view = lookAt(eye, to, [0, 1, 0]);
    view = { p: qrot(turn, view.p), q: qmul(turn, view.q) };
    const M = poseMatrix(view, new Float32Array(16)), q = qconj(view.q), X = qrot(q, [1, 0, 0]), U = qrot(q, [0, 1, 0]), Z = qrot(q, [0, 0, 1]), far = this.lens(cam, 6, 9000), close = this.lens(cam, 0.05, 60);
    const set = (name: string, P: Float32Array) => { const u = this.use(name); u.tex('uNoise', 0, this.tex.noise); u.v3('uEye', eye); u.v3('uSun', SUN); u.v1('uTime', T); u.m4('uP', P); u.m4('uM', M); return u; };
    gl.enable(gl.DEPTH_TEST);
    const first = Math.floor(x / LONG), ahead = mul(Z, -1), turns = [-2, -1, 0, 1].map((k) => [(first + k) * LONG - here[0], -here[1], -here[2]] as V3).filter((p) => Math.max(p[0], -p[0] - LONG) < 3900 && [0, LONG].some((l) => [-1700, 1700].some((z) => (p[0] + l) * ahead[0] + p[1] * ahead[1] + z * ahead[2] > 0)));
    const l = set('land', far); for (const p of turns) { l.v3('uShift', p); draw(gl, this.v.land); draw(gl, this.v.houses); }
    const t = set('tree', far); for (const p of turns) { t.v3('uShift', p); draw(gl, this.v.trees); }
    const u = set('sky', far); u.v2('uView', Y.w, Y.h); u.v1('uDpr', this.dpr); u.v3('uCam', [cam.f, cam.x, cam.y]); u.m3('uTurn', [X[0], U[0], Z[0], X[1], U[1], Z[1], X[2], U[2], Z[2]]);
    gl.depthFunc(gl.LEQUAL); draw(gl, this.quad); gl.depthFunc(gl.LESS);
    this.blend(true); gl.depthMask(false); const m = set('mist', far); for (const p of turns) { m.v3('uShift', p); draw(gl, this.v.mist); } gl.depthMask(true); this.blend(false);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    set('swift', close); draw(gl, this.v.swifts);
    this.fly(h, bird, { P: close, M, eye }, { sun: SUN, col: [1.35, 0.98, 0.62], up: [0.30, 0.37, 0.50], down: [0.36, 0.30, 0.22] });
    gl.clear(gl.DEPTH_BUFFER_BIT);
  }
}
/** A square from -1 to 1. */
const squareOf = (gl: WebGL2RenderingContext): Mesh => { const v = gl.createVertexArray() as WebGLVertexArrayObject, b = gl.createBuffer() as WebGLBuffer; gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array([0, 1, 2, 1, 3, 2]), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao: v, count: 6, buffers: [b], instances: 0 }; };

// The cross plaque's page. Evening comes into the room and the wood gives way: there stands the old cross, exactly where it is
// engraved, on a wet night, with a bare vine on it and one shut bud. Then the rain stops, the sun comes up behind it, the leaves
// unfold and the rose opens, until there is so much light that nothing else is left; and when it goes, the plaque is on its shelf.

import { draw, type Mesh } from './gl';
import * as R from './rose-shaders';
import { garden, ROSE, SECOND, type Garden } from './rose-build';
import { DAYLIGHT, mixLight, noises, Stand, type Cam } from './kit';
import type { BoardFiles } from './kit-files';
import { FULL_VS } from './kit-shaders';
import { add, cross, euler, mix, mix3, mixPose, mul, norm, poseMatrix, qconj, qmul, qrot, smooth, type Pose, type V3 } from './math';
import { hex } from './hex';
import type { Input, Turn } from './stage-engine';
import { glide } from './tracks';

const INK = hex('#1c2534'), DAWN = hex('#3d4a66'), LIGHT: V3 = [1.0, 0.93, 0.83];
const GIVES = 1.0, STANDS = 1.34, FULL = 3.12, BACK = 3.38; // the wood gives way; only the cross is there; nothing but light; the plaque again
/** The camera: how large an inch is (parts of the room's width), which way round it and how far from below it looks; and what is in the middle. */
const ROUND: [place: number, look: V3, at: V3, rest?: boolean][] = [
  [STANDS, [0.20, 0, 0], [0, 0.60, 0], true],
  [1.72, [0.285, 0.30, -0.13], [0, 0.98, 0]],
  [2.06, [0.56, 0.40, -0.10], [0.02, 1.14, 0.10]],
  [2.44, [0.86, 0.10, 0.10], [0.02, 1.13, 0.14]],
  [2.70, [0.70, -0.20, 0.02], [0, 1.12, 0.12]],
  [FULL, [0.235, -0.05, 0.10], [0, 0.62, 0], true],
];

export class RoseScene extends Stand {
  private g!: Garden; private low!: { fb: WebGLFramebuffer; tex: WebGLTexture }[]; private small: [number, number] = [0, 0];

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<RoseScene> {
    const scene = new RoseScene(gl);
    scene.make('air', FULL_VS, R.AIR_FS); scene.make('timber', R.TIMBER_VS, R.TIMBER_FS); scene.make('vine', R.VINE_VS, R.VINE_FS); scene.make('leaf', R.LEAF_VS, R.LEAF_FS); scene.make('petal', R.PETAL_VS, R.PETAL_FS); scene.make('rain', R.RAIN_VS, R.RAIN_FS);
    scene.make('blockt', R.TIMBER_VS, R.BLOCK_FS); scene.make('blockp', R.PETAL_VS, R.BLOCK_FS); scene.make('rays', FULL_VS, R.RAYS_FS); scene.make('shine', FULL_VS, R.SHINE_FS); scene.make('flood', FULL_VS, R.FLOOD_FS); scene.make('dapple', FULL_VS, R.DAPPLE_FS);
    scene.tex.noise = noises(gl);
    await turn();
    scene.g = garden(gl);
    scene.low = [0, 1].map(() => ({ fb: gl.createFramebuffer() as WebGLFramebuffer, tex: gl.createTexture() as WebGLTexture }));
    await turn();
    await scene.ready(files, turn);
    return scene;
  }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl;
    this.clock += dt;
    const closing = s > 2.4, wide = L.last.w < L.w, box = closing ? this.lastBox() : L.photo, photoCam = this.photoCam(box), roomCam = this.roomCam(), near = smooth(0.08, 0.8, s);
    const out = smooth(2.86, FULL, s), cam = closing ? Stand.between(roomCam, photoCam, out) : Stand.between(photoCam, roomCam, near);
    const front = this.hang(roomCam, L.room, 0.96, 0, undefined, 0), lean: Pose = { p: this.shelf.p, q: qmul(euler((input.pitch + input.tiltX) * 0.25 * (1 - near), (Math.sin(input.yaw) * 0.3 + input.tiltY * 0.25) * (1 - near), 0), this.shelf.q) };
    const pose = closing ? this.shelf : mixPose(lean, front, near), real = closing ? 1 : 1 - smooth(0.05, 0.5, near);
    const dusk = smooth(0.62, GIVES + 0.12, s), tint = mix3([1, 1, 1], [0.13, 0.16, 0.24], closing ? 0 : dusk), melt = smooth(GIVES, STANDS, s), day = smooth(1.98, 2.62, s);
    const light = 0.94 * smooth(FULL - 0.26, FULL + 0.02, s) * (1 - smooth(FULL + 0.05, BACK, s)), strip = closing ? mix3(DAWN, L.paper, smooth(FULL - 0.06, FULL + 0.16, s)) : mix3(L.paper, mix3(INK, DAWN, day), smooth(0.98, 1.2, s));

    this.begin();
    let sun: [number, number] = [0.5, 0.6];
    if (s > GIVES && s < FULL + 0.10) sun = this.world(s, dt, cam, front, closing ? mixPose(this.between(s, cam, input), this.shelf, out) : mixPose(front, this.between(s, cam, input), smooth(STANDS - 0.12, STANDS + 0.2, s)), day, wide);
    const room = closing ? smooth(FULL - 0.02, FULL + 0.10, s) : 1 - smooth(GIVES + 0.04, STANDS - 0.04, s);
    if (room > 0) {
      if (room < 1) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, room); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); }
      this.room({ cam: closing ? photoCam : cam, box, pose, plate: 1, roam: closing ? 0 : 1, blur: closing ? 0 : wide ? smooth(0.1, 0.5, near) : 0, closing, tint, paper: closing ? strip : undefined });
      this.blend(false);
    }
    if (!closing && melt < 1) this.board({ cam, pose, light: mixLight(DAYLIGHT, { key: [-7, 8, 5], keyCol: [0.10, 0.12, 0.17], hi: [0.10, 0.13, 0.19], lo: [0.04, 0.05, 0.08] }, dusk), real, tint: mix3([1, 1, 1], tint, real), melt, edge: smooth(0.02, 0.2, near) * (1 - smooth(0.05, 0.4, melt)), side: [[0.50, 0.32, 0.17], [0.76, 0.55, 0.34]] });
    const leaves = closing ? smooth(FULL + 0.06, BACK + 0.2, s) : 0;
    if (leaves > 0) { const u = this.use('dapple'); u.tex('uNoise', 0, this.tex.noise); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v1('uTime', this.clock); u.v2('uRect', box.x, box.x + box.w); u.v1('uMuch', leaves); gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); draw(gl, this.quad); this.blend(false); }
    if (light > 0) { const u = this.use('flood'); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v2('uAt', ...sun); u.v3('uCol', LIGHT); u.v1('uMuch', light); this.blend(true); draw(gl, this.quad); this.blend(false); }
    this.strip(s, strip, closing ? smooth(FULL + 0.1, BACK + 0.3, s) : 0);
  }

  /** Where the plaque would be before the camera at this place in the story. */
  private between(s: number, cam: Cam, input: Input): Pose {
    const L = this.layout, wide = L.last.w < L.w, at = ROUND.map((p) => p[0]), rest = ROUND.map((p) => !!p[3]), [k, yaw, pitch] = glide(at, ROUND.map(([, l]) => [Math.log(l[0]), l[1], l[2]] as V3), rest, s), to = glide(at, ROUND.map((p) => p[2]), rest, s), T = this.clock;
    const inch = Math.exp(k) * (wide ? Math.min(L.w * 0.62, L.room.h * 0.86) : L.room.w), d = cam.f / inch, q = euler(pitch + (input.pitch + input.tiltX) * 0.3 + 0.012 * Math.sin(T * 0.31), yaw + Math.sin(input.yaw) * 0.5 + input.tiltY * 0.35 + 0.020 * Math.sin(T * 0.23), 0);
    const x = (L.room.x + L.room.w / 2 - cam.x) / cam.f, y = -(L.room.y + L.room.h * 0.5 - cam.y) / cam.f;
    return { q, p: add([x * d, y * d, -d], mul(qrot(q, to), -1)) };
  }

  /** The cross and all that is round it, and where the sun is on the stage (from the left and from the foot). */
  private world(s: number, dt: number, cam: Cam, front: Pose, pose: Pose, day: number, wide: boolean): [number, number] {
    const gl = this.gl, L = this.layout, T = this.clock, P = this.lens(cam, 0.15, 60), M = poseMatrix(pose, new Float32Array(16)), q = qconj(pose.q), eye = qrot(q, mul(pose.p, -1)), X = qrot(q, [1, 0, 0]), Y = qrot(q, [0, 1, 0]), Z = qrot(q, [0, 0, 1]);
    const inch = cam.f / Math.hypot(...pose.p), soft = smooth(0.25 * L.room.w, 0.7 * L.room.w, inch), wet = 1 - 0.35 * smooth(2.3, 3.0, s), open = smooth(2.10, 2.80, s), sun = norm([0.05, mix(-0.10, 0.17, smooth(1.95, 2.95, s)), -1]);
    const set = (name: string) => {
      const u = this.use(name);
      u.tex('uNoise', 0, this.tex.noise); u.m4('uP', P); u.m4('uM', M); u.v3('uEye', eye); u.v3('uSun', sun); u.v1('uTime', T); u.v1('uDay', day); u.v1('uWet', wet); u.v1('uSoft', soft); u.v1('uOpen', open); u.v1('uLeaf', smooth(1.98, 2.66, s) * 1.02); u.v1('uShade', smooth(2.0, 2.6, s)); return u;
    };
    const roses: [typeof ROSE, number][] = [[ROSE, open], [SECOND, 0.62 * smooth(2.30, 3.0, s)]], petals = (name: string) => {
      const u = set(name);
      for (const [r, o] of roses) { const y = r.way, x = norm(cross(y, [0.2, 0, 1])), z = cross(x, y), k = r.size * mix(0.86, 1, o); u.v3('uWay', y); u.v1('uOpen', o); u.m4('uRose', new Float32Array([x[0] * k, x[1] * k, x[2] * k, 0, y[0] * k, y[1] * k, y[2] * k, 0, z[0] * k, z[1] * k, z[2] * k, 0, ...r.at, 1])); draw(gl, this.g.petals); }
    };
    // where the sun is, and what stands before it, small
    const c = qrot(pose.q, sun), at: [number, number] = [(cam.x + (cam.f * c[0]) / -c[2]) / L.w, 1 - (cam.y - (cam.f * c[1]) / -c[2]) / L.h], rays = day * smooth(-0.05, 0.03, sun[1]);
    if (rays > 0.01) {
      this.lay4();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.low[0].fb); gl.viewport(0, 0, ...this.small); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      set('blockt'); draw(gl, this.g.timber); petals('blockp');
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.low[1].fb); const u = this.use('rays'); u.tex('uBlock', 0, this.low[0].tex); u.v2('uShape', ...this.small); u.v2('uAt', ...at); u.v1('uTime', T); draw(gl, this.quad);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    }
    gl.enable(gl.DEPTH_TEST);
    petals('petal');
    set('leaf'); draw(gl, this.g.leaves);
    set('vine'); draw(gl, this.g.vine); set('timber'); draw(gl, this.g.timber);
    const u = set('air'); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v3('uCam', [cam.f, cam.x, cam.y]); u.m3('uTurn', [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]]);
    gl.depthFunc(gl.LEQUAL); draw(gl, this.quad); gl.depthFunc(gl.LESS);
    const rain = smooth(GIVES + 0.06, STANDS, s) * (1 - smooth(1.92, 2.22, s));
    if (rain > 0.01) { this.blend(true); gl.depthMask(false); const r = set('rain'); r.v1('uThin', 0.55 / cam.f); r.v1('uMuch', 0.55 * rain); r.v3('uCol', [0.30, 0.36, 0.46]); draw(gl, this.g.rain); gl.depthMask(true); this.blend(false); }
    gl.disable(gl.DEPTH_TEST);
    if (rays > 0.01) { const r = this.use('shine'); r.tex('uRays', 0, this.low[1].tex); r.v2('uView', L.w, L.h); r.v1('uDpr', this.dpr); r.v1('uMuch', rays * 0.42); r.v3('uCol', [1.0, 0.66, 0.36]); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); draw(gl, this.quad); this.blend(false); }
    gl.clear(gl.DEPTH_BUFFER_BIT);
    return at;
  }

  /** Two small pictures, a quarter as wide and high as the stage. */
  private lay4() {
    const gl = this.gl, w = Math.max(2, gl.drawingBufferWidth >> 2), h = Math.max(2, gl.drawingBufferHeight >> 2);
    if (w === this.small[0] && h === this.small[1]) return;
    this.small = [w, h];
    for (const { fb, tex } of this.low) {
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
}

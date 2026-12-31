// The Catalina plaque's page. The candle behind it is lit, the wood gives way to the real bay exactly where the engraving has it,
// the camera comes down over the palms to the water while the lights go on one after another, the moon comes up beside the
// casino; and then the lamps go out of focus and are the lights on the tree behind the plaque.

import { draw, type Mesh } from './gl';
import { bay, CASINO, DOWN, HIGH, LENS } from './bay-build';
import * as B from './bay-shaders';
import { DAYLIGHT, mixLight, noises, Pool, seen, Stand } from './kit';
import type { BoardFiles } from './kit-files';
import { FLAME_FS, FLAME_VS, FULL_VS } from './kit-shaders';
import { clamp, euler, lookAt, mix, mix3, mixPose, mul, norm, poseMatrix, qconj, qmul, qrot, smooth, type Pose, type V3 } from './math';
import { hex } from './hex';
import type { Input, Turn } from './stage-engine';
import { LAMP_FS, LAMP_VS } from './lamps';
import { WIRE_VS } from './solid';
import { glide } from './tracks';

/** The colour behind the words: the sky when the first lamps are lit. */
const INK = hex('#151c33');
const END = 3.9, BACK = 3.1; // back in the photograph; from where the plaque is seen again
const MOON = norm([0.44, 0.135, -0.89]);
/** The candle's wick in the photograph, and the lights on the tree that twinkle. */
const WICK: [number, number] = [544, 168], TREE: [number, number][] = [[996, 470], [1097, 316], [922, 425], [1050, 89], [226, 203], [755, 179], [338, 223], [411, 29], [612, 4], [270, 51], [191, 238], [276, 93], [835, 149], [156, 225], [673, 145], [908, 161], [208, 461], [125, 450]];

const drawn: V3 = [0, HIGH - 300 * Math.sin(DOWN), -300 * Math.cos(DOWN)];
const PATH: [place: number, eye: V3, to: V3, rest?: boolean][] = [
  [1.04, [0, HIGH, 0], drawn, true],
  [1.36, [4, 60, -34], [46, 6, -400]],
  [1.78, [24, 38, -150], [74, 10, -440]],
  [2.2, [47, 15, -268], [104, 26, -560]],
  [2.6, [66, 6.5, -372], [146, 44, -660]],
  [3.12, [92, 4.6, -486], [170, 48, -660]],
];

export class BayScene extends Stand {
  private solid!: Mesh; private launches!: Mesh; private sloops!: Mesh; private ropes!: Mesh; private lamps!: Mesh; private pool!: Pool;

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<BayScene> {
    const scene = new BayScene(gl);
    scene.make('sea', FULL_VS, B.SEA_FS); scene.make('land', B.LAND_VS, B.LAND_FS); scene.make('boat', B.BOAT_VS, B.LAND_FS); scene.make('rope', WIRE_VS, B.ROPE_FS);
    scene.make('lamp', LAMP_VS, LAMP_FS); scene.make('flame', FLAME_VS, FLAME_FS);
    scene.tex.noise = noises(gl); scene.pool = new Pool(gl);
    await turn();
    Object.assign(scene, bay(gl));
    await turn();
    await scene.ready(files, turn);
    return scene;
  }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl;
    this.clock += dt;
    const T = this.clock, closing = s > 2.4, box = closing ? this.lastBox() : L.photo, photoCam = this.photoCam(box), roomCam = this.roomCam();

    // ---- the plaque: from the candle up to where it fills the screen, and back
    const near = smooth(0.08, 0.8, s), home = smooth(BACK + 0.14, END, s), wide = L.last.w < L.w;
    const cam = Stand.between(photoCam, roomCam, closing ? 1 - home : near), front = this.hang(cam, L.room, wide ? 0.98 : 0.95, 0, undefined, 0), far = this.hang(cam, L.room, 0.78, 0.14 * Math.sin(T * 0.4), input);
    const lean: Pose = { p: this.shelf.p, q: qmul(euler((input.pitch + input.tiltX) * 0.25 * (1 - near), (Math.sin(input.yaw) * 0.22 + input.tiltY * 0.2) * (1 - near), 0), this.shelf.q) };
    const pose = closing ? mixPose(far, this.shelf, home) : mixPose(lean, front, near);
    const real = closing ? smooth(0.7, 1, home) : 1 - smooth(0.05, 0.5, near), melt = closing ? 1 - smooth(BACK - 0.02, BACK + 0.34, s) : smooth(0.94, 1.34, s);

    // ---- the light: the day goes, and the candle is what there is
    const flick = 0.94 + 0.05 * Math.sin(T * 7.3) * Math.sin(T * 3.1) + 0.03 * Math.sin(T * 12.7), lit = closing ? smooth(BACK, BACK + 0.2, s) : clamp(input.lift * 1.3) * (1 - smooth(0.66, 0.9, s));
    const dusk = closing ? 1 - 0.55 * smooth(BACK + 0.4, END, s) : 0.35 * smooth(0.02, 0.2, s) + 0.65 * smooth(0.15, 0.62, s), tint = mix3([1, 1, 1], [0.16, 0.14, 0.185], dusk);
    const wood = mixLight(DAYLIGHT, { key: [-1.5, 7, 6], keyCol: [0.78 * flick, 0.46 * flick, 0.22 * flick], hi: [0.30, 0.25, 0.24], lo: [0.20, 0.15, 0.14] }, dusk);

    const strip = mix3(L.paper, INK, closing ? 1 - smooth(BACK + 0.18, BACK + 0.46, s) : smooth(0.24, 0.44, s));
    this.begin();
    const on = s > 0.62 && s < BACK + 0.5;
    if (on) this.world(s, cam, front, input);
    const room = closing ? smooth(BACK - 0.05, BACK + 0.36, s) : 1 - smooth(0.62, 0.92, s);
    if (room > 0) {
      const [wx, wy] = this.stage(cam, box, pose, closing, ...WICK), size = (closing ? this.cover(box).k : 0) || this.scale(cam, pose);
      if (on) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, room); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); }
      this.room({ cam, box, pose, plate: 1, roam: closing ? 0 : 1, blur: closing ? 1 - smooth(0.72, 1, home) : 0, shadow: closing ? 1 - smooth(0.8, 1, home) : 0, tint, closing, paper: closing ? strip : undefined, flat: wide && !closing ? smooth(0.04, 0.5, near) : 0, a: mix3(INK, [0, 0, 0], 0.35), b: mix3(INK, [0, 0, 0], 0.7), lamp: { at: [wx, wy + 60 * size, 430 * size, lit * flick * (0.10 + 0.9 * dusk)], col: [0.62, 0.36, 0.16] } });
      this.blend(false);
      this.lights(cam, box, pose, closing, size, lit * room * (closing ? smooth(0.72, 1, home) : wide ? 1 - smooth(0.04, 0.4, near) : 1), room * (0.25 + 0.75 * dusk) * (closing ? 1 : clamp(input.lift) * (wide ? 1 - smooth(0.04, 0.4, near) : 1)), closing ? 1 - smooth(0.6, 1, home) : 0);
    }
    if (melt < 1) this.board({ cam, pose, light: wood, real, tint: mix3(tint, [0.62, 0.50, 0.42], dusk * 0.85), melt, edge: (closing ? 1 - smooth(0.9, 1, home) : smooth(0.02, 0.2, near)) * (1 - smooth(0.05, 0.4, melt)) });
    this.strip(s, strip, home);
  }

  /** How large a pixel of the photograph is on the stage, where the plaque is. */
  private scale(cam: { f: number }, pose: Pose) { return (cam.f / -pose.p[2]) * (this.data.focal ? -this.shelf.p[2] / this.data.focal : 1); }
  /** Where a point of the photograph is on the stage. */
  private stage(cam: { f: number; x: number; y: number }, box: { x: number; y: number; w: number; h: number }, pose: Pose, closing: boolean, x: number, y: number): [number, number] {
    if (closing) { const c = this.cover(box); return [c.x + x * c.k, c.y + y * c.k]; }
    const [a, b, c] = seen(pose, this.onWall(x, y));
    return [cam.x + (cam.f * a) / -c, cam.y - (cam.f * b) / -c];
  }

  /** The candle's flame, and the lights on the tree. */
  private lights(cam: { f: number; x: number; y: number }, box: { x: number; y: number; w: number; h: number }, pose: Pose, closing: boolean, size: number, flame: number, tree: number, blur: number) {
    const P = this.lens(cam, 0.5, 120), D = 20, T = this.clock, at = (x: number, y: number): V3 => { const [u, v] = this.stage(cam, box, pose, closing, x, y); return [((u - cam.x) / cam.f) * D, (-(v - cam.y) / cam.f) * D, -D]; }, k = (size * D) / cam.f;
    const pos: number[] = [], look: number[] = [];
    if (tree > 0.01) TREE.forEach(([x, y], i) => { const p = at(x, y); if (y < 0 || (p[0] / D) * cam.f + cam.x > box.x + box.w - 12) return; const a = tree * (0.10 + 0.34 * Math.pow(0.5 + 0.5 * Math.sin(T * (0.7 + 0.13 * (i % 5)) + i * 2.1), 2)); pos.push(...p, (46 + 60 * blur) * k); look.push(a * (1 + blur), a * 0.68 * (1 + blur), a * 0.32 * (1 + blur), 0); });
    if (flame > 0.01) { const p = at(...WICK), a = flame * 0.30; pos.push(p[0], p[1] + 45 * k, p[2], 300 * k); look.push(a, a * 0.56, a * 0.22, 0); }
    this.lay(P, pos, look);
    this.flame(P, at(...WICK), 96 * k, flame);
  }

  private world(s: number, cam: { f: number; x: number; y: number }, front: Pose, input: Input) {
    const gl = this.gl, L = this.layout, T = this.clock;
    const night = smooth(1.2, 2.35, s), late = smooth(1.5, 2.7, s), up = smooth(1.9, 2.5, s), blur = smooth(BACK - 0.12, BACK + 0.22, s), dark = 1 - smooth(BACK, BACK + 0.3, s);
    // the engraving's own lens while the plaque lies over it, and then the story's
    const go = smooth(1.08, 1.8, s), k = ((this.data.size[0] / -front.p[2]) * cam.f) / 1500, mx = cam.x + (cam.f * front.p[0]) / -front.p[2], my = cam.y - (cam.f * front.p[1]) / -front.p[2], wide = L.last.w < L.w;
    const eyeCam = Stand.between({ f: LENS * k, x: mx, y: my }, { f: (L.h - L.air) * (wide ? 0.98 : 0.70), x: L.w / 2, y: L.room.y + L.room.h * 0.46 }, go);
    const at = PATH.map((p) => p[0]), rest = PATH.map((p) => !!p[3]), eye = glide(at, PATH.map((p) => p[1]), rest, s), to = glide(at, PATH.map((p) => p[2]), rest, s);
    eye[1] += 0.10 * go * Math.sin(T * 0.6);
    let view = lookAt(eye, to, [0, 1, 0]);
    const head = go * 0.8, turn = euler((input.pitch + input.tiltX) * 0.2 * head, (Math.sin(input.yaw) * 0.35 + input.tiltY * 0.3 + 0.014 * Math.sin(T * 0.27)) * head, 0.008 * Math.sin(T * 0.43) * head);
    view = { p: qrot(turn, view.p), q: qmul(turn, view.q) };
    const P = this.lens(eyeCam, 1.5, 9000), M = poseMatrix(view, new Float32Array(16)), q = qconj(view.q), X = qrot(q, [1, 0, 0]), Y = qrot(q, [0, 1, 0]), Z = qrot(q, [0, 0, 1]);
    const low = mix3(mix3(hex('#f2b48c'), hex('#7d6488'), night), hex('#26365c'), late), mid = mix3(mix3(hex('#a98fb0'), hex('#4a5388'), night), hex('#182750'), late), high = mix3(mix3(hex('#56679c'), hex('#25356b'), night), hex('#0b1434'), late);
    const glow = mix3(mix3([1.05, 0.50, 0.22], [0.75, 0.24, 0.14], night), [0.16, 0.06, 0.06], late), moon = norm([MOON[0], mix(-0.02, MOON[1], up), MOON[2]]);
    const set = (name: string, mirror = 1) => {
      const u = this.use(name);
      u.tex('uNoise', 0, this.tex.noise); u.v3('uEye', eye); u.v3('uLow', mul(low, dark)); u.v3('uMid', mul(mid, dark)); u.v3('uHigh', mul(high, dark)); u.v3('uGlow', mul(glow, dark)); u.v3('uMoon', moon); u.v1('uMoonUp', smooth(0, 0.2, up) * dark);
      u.v1('uTime', T); u.v1('uNight', night); u.v1('uMirror', mirror); u.v3('uHall', CASINO); u.m4('uP', P); u.m4('uM', M);
      return u;
    };
    const things = (mirror: number) => {
      gl.enable(gl.DEPTH_TEST);
      set('boat', mirror); draw(gl, this.launches); draw(gl, this.sloops);
      set('land', mirror); draw(gl, this.solid);
    };
    const lamps = (mirror: number) => {
      const u = set('lamp', mirror); u.v1('uOn', smooth(1.3, 2.5, s) * 1.06); u.v1('uWide', 0.034 * blur); u.v1('uFine', (mirror < 0 ? 3.4 : 3.0) / eyeCam.f); u.v1('uFade', dark * 0.6 + 0.4 * (1 - smooth(BACK + 0.2, BACK + 0.42, s)));
      this.blend(true, true); gl.depthMask(false); if (blur > 0.02) gl.disable(gl.DEPTH_TEST); draw(gl, this.lamps); gl.depthMask(true); this.blend(false);
    };
    // everything a second time, upside down, for the water
    this.pool.begin(); things(-1); lamps(-1); this.pool.end();
    things(1);
    const u = set('sea');
    u.tex('uPool', 1, this.pool.tex); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v3('uCam', [eyeCam.f, eyeCam.x, eyeCam.y]); u.m3('uTurn', [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]]);
    gl.depthFunc(gl.LEQUAL); draw(gl, this.quad); gl.depthFunc(gl.LESS);
    this.blend(true); gl.depthMask(false);
    const w = set('rope'); w.v2('uScreen', gl.drawingBufferWidth / 2, gl.drawingBufferHeight / 2); w.v1('uThin', 0.6); draw(gl, this.ropes);
    gl.depthMask(true); this.blend(false);
    lamps(1);
    gl.disable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
  }
}

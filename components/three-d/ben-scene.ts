// The Big Ben plaque's page. The wood gives way to the real tower exactly where the engraving has it, at two in the afternoon;
// then a day and a night go by while the camera goes once round it, the hands racing and each ledge's shadow going down the
// stone, close by a lit dial at midnight; and when it is two o'clock again the wood is back in front of it.

import { draw, texture, type Mesh } from './gl';
import * as B from './ben-shaders';
import { dial, london } from './ben-build';
import { DAYLIGHT, noises, Stand } from './kit';
import type { BoardFiles } from './kit-files';
import { FULL_VS } from './kit-shaders';
import { LAMP_FS, LAMP_VS } from './lamps';
import { add, clamp, euler, lookAt, mix, mix3, mixPose, mul, poseMatrix, qconj, qmul, qrot, smooth, type Pose, type V3 } from './math';
import { hex } from './hex';
import type { Input, Turn } from './stage-engine';
import { glide } from './tracks';

/** Where the engraving was drawn from, worked out from the size of the tower and its dials (web-3d/boards/ben.py): the place, the way it looks, and its lens on a picture 1200 x 1500. */
const DRAWN = { eye: [-32.38, 15.81, 50.77] as V3, yaw: 0.5622, pitch: 0.6578, roll: 0.0121, f: 2545.7 };
/** The colours behind the words: a night's, and a clear afternoon's. */
const INK = hex('#18203c'), BLUE = hex('#2a5796');
const OFF = 1.06, BACK = 3.22, END = 4.05; // where the wood gives way; where it is back; and in the photograph again
const RAD = Math.PI / 180;

const drawn: V3 = add(DRAWN.eye, mul([Math.sin(DRAWN.yaw) * Math.cos(DRAWN.pitch), Math.sin(DRAWN.pitch), -Math.cos(DRAWN.yaw) * Math.cos(DRAWN.pitch)], 62));
/** Once round the tower: how far round in degrees, how far from its middle, how high; and what the camera looks at. */
const ROUND: [place: number, at: V3, to: V3, rest?: boolean][] = [
  [OFF, [-32.53, 60.22, 15.81], drawn, true],
  [1.36, [-70, 80, 24], [0, 57, 0]],
  [1.68, [-142, 106, 56], [0, 53, 0]],
  [1.98, [-212, 110, 64], [0, 56, 0]],
  [2.24, [-250, 66, 60], [0, 57, 0]],
  [2.48, [-276, 31, 56.4], [0, 55.4, 0]],
  [2.7, [-306, 40, 58], [0, 57, 0]],
  [2.96, [-352, 74, 34], [0, 58, 0]],
  [BACK, [-392.53, 60.22, 15.81], drawn, true],
];
/** What the clock says on the way, in hours since midnight, and which way round the sun is then. */
const HOURS: [number, V3][] = [[OFF, [14, 0, 0]], [1.36, [16, 0, 0]], [1.7, [18.6, 0, 0]], [1.98, [20.1, 0, 0]], [2.24, [22.2, 0, 0]], [2.48, [24, 0, 0]], [2.7, [27, 0, 0]], [2.96, [30.7, 0, 0]], [BACK, [38, 0, 0]]];
const sunAt = (h: number): V3 => {
  const e = (h <= 20 ? 50 * Math.sin((Math.PI * (h - 6)) / 14) : h < 30 ? -26 * Math.sin((Math.PI * (h - 20)) / 10) : 50 * Math.sin((Math.PI * (h - 30)) / 14)) * RAD;
  const a = (h <= 20 ? mix(28, -50, (h - 14) / 6) : h < 30 ? mix(-50, -190, (h - 20) / 10) : mix(-190, -332, (h - 30) / 8)) * RAD;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
};
/** The sky and the sunlight by how high the sun is: night, dusk, the sun on the horizon, a low sun, day. */
const SKY: [number, V3, V3, V3, V3][] = [
  [-0.26, hex('#1d2850'), hex('#111a3c'), hex('#070c22'), [0, 0, 0]], [-0.09, hex('#7a5d80'), hex('#3b4680'), hex('#17224f'), [0.10, 0.03, 0.02]], [0.03, hex('#ffa25c'), hex('#b87c88'), hex('#46598f'), [1.35, 0.52, 0.16]],
  [0.2, hex('#f4d3a8'), hex('#a5b3cf'), hex('#4a78b4'), [1.45, 0.98, 0.58]], [0.5, hex('#d9e4ee'), hex('#93b9e0'), hex('#3c78bf'), [1.42, 1.24, 0.98]],
];
const skyAt = (y: number) => {
  let i = 1;
  while (i < SKY.length - 1 && y > SKY[i][0]) i++;
  const a = SKY[i - 1], b = SKY[i], t = clamp((y - a[0]) / (b[0] - a[0])), m = (k: 1 | 2 | 3 | 4) => mix3(a[k], b[k], t);
  return { low: m(1), mid: m(2), high: m(3), sun: m(4) };
};

export class BenScene extends Stand {
  private tower!: Mesh; private town!: Mesh; private lamps!: Mesh;
  private was = 14; private blur = 0;

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<BenScene> {
    const scene = new BenScene(gl);
    scene.make('sky', FULL_VS, B.SKY_FS); scene.make('tower', B.TOWN_VS, B.TOWER_FS); scene.make('town', B.TOWN_VS, B.TOWN_FS); scene.make('lamp', LAMP_VS, LAMP_FS);
    scene.tex.noise = noises(gl);
    await turn();
    scene.tex.dial = texture(gl, dial(), gl.SRGB8_ALPHA8, gl.RGBA);
    await turn();
    Object.assign(scene, london(gl));
    await turn();
    await scene.ready(files, turn);
    return scene;
  }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl;
    this.clock += dt;
    const closing = s > 2.4, box = closing ? this.lastBox() : L.photo, photoCam = this.photoCam(box), roomCam = this.roomCam(), wide = L.last.w < L.w;

    // ---- the plaque: up to where it fills the screen, away while the day goes round, and there again
    const near = smooth(0.08, 0.8, s), home = smooth(BACK + 0.24, END, s), cam = Stand.between(photoCam, roomCam, closing ? 1 - home : near), front = this.hang(cam, L.room, 0.96, 0, undefined, 0);
    const lean: Pose = { p: this.shelf.p, q: qmul(euler((input.pitch + input.tiltX) * 0.25 * (1 - near), (Math.sin(input.yaw) * 0.3 + input.tiltY * 0.25) * (1 - near), 0), this.shelf.q) };
    const pose = closing ? mixPose(front, this.shelf, home) : mixPose(lean, front, near);
    const real = closing ? smooth(0.7, 1, home) : 1 - smooth(0.05, 0.5, near), melt = closing ? 1 - smooth(BACK - 0.02, BACK + 0.28, s) : smooth(0.9, 1.22, s);

    const strip = mix3(L.paper, mix3(BLUE, INK, smooth(1.55, 1.92, s)), closing ? 1 - smooth(3.0, BACK + 0.06, s) : smooth(1.0, 1.22, s));
    this.begin();
    const on = s > 0.56 && s < BACK + 0.46, room = closing ? smooth(BACK + 0.16, BACK + 0.44, s) : 1 - smooth(0.56, 0.88, s);
    if (on) this.world(s, dt, cam, front, input);
    if (room > 0) {
      if (on) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, room); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); }
      this.room({ cam, box, pose, plate: 1, roam: closing ? 0 : 1, blur: closing ? 1 - smooth(0.72, 1, home) : wide ? smooth(0.1, 0.5, near) : 0, shadow: closing ? 1 - smooth(0.8, 1, home) : 0, closing, paper: closing ? strip : undefined });
      this.blend(false);
    }
    if (melt < 1) this.board({ cam, pose, light: DAYLIGHT, real, melt, edge: (closing ? 1 - smooth(0.9, 1, home) : smooth(0.02, 0.2, near)) * (1 - smooth(0.05, 0.4, melt)), side: [[0.50, 0.36, 0.22], [0.74, 0.57, 0.38]], px: [1.2 / 1024, 1.2 / 1280] });
    this.strip(s, strip, home);
  }

  private world(s: number, dt: number, cam: { f: number; x: number; y: number }, front: Pose, input: Input) {
    const gl = this.gl, L = this.layout, T = this.clock, wide = L.last.w < L.w;
    // the engraving's own lens while the plaque lies over it, and then the story's
    const go = smooth(OFF, 1.5, s) * (1 - smooth(2.86, BACK, s)), k = ((this.data.size[0] / -front.p[2]) * cam.f) / 1200, mx = cam.x + (cam.f * front.p[0]) / -front.p[2], my = cam.y - (cam.f * front.p[1]) / -front.p[2];
    const eyeCam = Stand.between({ f: DRAWN.f * k, x: mx, y: my }, { f: (L.h - L.air) * (wide ? 1.05 : 0.86), x: L.w / 2, y: L.room.y + L.room.h * 0.46 }, go);
    const at = ROUND.map((p) => p[0]), rest = ROUND.map((p) => !!p[3]), [a, r, y] = glide(at, ROUND.map((p) => p[1]), rest, s), to = glide(at, ROUND.map((p) => p[2]), rest, s);
    let view = lookAt([r * Math.sin(a * RAD), y, r * Math.cos(a * RAD)], to, [0, 1, 0]);
    const turn = euler((input.pitch + input.tiltX) * 0.2 * go, (Math.sin(input.yaw) * 0.3 + input.tiltY * 0.25) * go, -DRAWN.roll * (1 - go));
    view = { p: qrot(turn, view.p), q: qmul(turn, view.q) };
    const eye: V3 = [r * Math.sin(a * RAD), y, r * Math.cos(a * RAD)];
    const P = this.lens(eyeCam, 2, 9000), M = poseMatrix(view, new Float32Array(16)), q = qconj(view.q), X = qrot(q, [1, 0, 0]), Y = qrot(q, [0, 1, 0]), Z = qrot(q, [0, 0, 1]);

    const hour = glide(HOURS.map((h) => h[0]), HOURS.map((h) => h[1]), HOURS.map((_, i) => i === 0 || i === HOURS.length - 1), s)[0], sun = sunAt(hour), sky = skyAt(sun[1]), night = smooth(0.0, -0.17, sun[1]);
    // the minute hand is as blurred as a camera would see it
    this.blur = mix(this.blur, Math.min(2, Math.abs(hour - this.was) * 2 * Math.PI * Math.min(1, 0.02 / Math.max(dt, 0.004))), 0.5); this.was = hour;
    const set = (name: string) => {
      const u = this.use(name);
      u.tex('uNoise', 0, this.tex.noise); u.v3('uEye', eye); u.v3('uSun', sun); u.v3('uSunCol', sky.sun); u.v3('uLow', sky.low); u.v3('uMid', sky.mid); u.v3('uHigh', sky.high);
      u.v1('uTime', T); u.v1('uHour', hour); u.v1('uNight', night); u.v1('uFar', mix(1500, 1150, night)); u.m4('uP', P); u.m4('uM', M);
      return u;
    };
    gl.enable(gl.DEPTH_TEST);
    const t = set('tower'); t.tex('uDial', 1, this.tex.dial); t.v3('uHands', [((hour % 12) / 12) * 2 * Math.PI, (hour % 1) * 2 * Math.PI, this.blur]); draw(gl, this.tower);
    if (go > 0.001) { set('town'); draw(gl, this.town); }
    const u = set('sky');
    u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v3('uCam', [eyeCam.f, eyeCam.x, eyeCam.y]); u.m3('uTurn', [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]]);
    gl.depthFunc(gl.LEQUAL); draw(gl, this.quad); gl.depthFunc(gl.LESS);
    const lit = clamp(night * 1.3);
    if (lit > 0.02 && go > 0.001) {
      const l = set('lamp'); l.v1('uMirror', 1); l.v1('uOn', lit); l.v1('uWide', 0); l.v1('uFine', 2.6 / eyeCam.f); l.v1('uFade', 1);
      this.blend(true, true); gl.depthMask(false); draw(gl, this.lamps); gl.depthMask(true); this.blend(false);
    }
    gl.disable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
  }
}

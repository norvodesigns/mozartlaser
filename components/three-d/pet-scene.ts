// The animal plaque's page. The one on the plaque looks at you. Then a day goes by over the wall while it waits, with the window's
// light going across it; it is dark, a car goes by and it wasn't yours; then the door opens. All that moves is the engraving.

import { draw } from './gl';
import * as P from './pet-shaders';
import { DAYLIGHT, noises, Stand } from './kit';
import type { BoardFiles } from './kit-files';
import { FACE_VS, FULL_VS } from './kit-shaders';
import { clamp, euler, mix, mix3, mixPose, poseMatrix, qmul, smooth, type Pose, type V3 } from './math';
import { hex } from './hex';
import type { Input, Turn } from './stage-engine';
import { much, type Track } from './tracks';

const INK = hex('#252b3f'), WALL: V3 = [0.62, 0.53, 0.48];
const HOME = 3.36; // back in the photograph
/** Red, green and blue of a light as the day goes by. */
type Lights = [Track, Track, Track];
const at = (l: Lights, s: number): V3 => [much(l[0], s), much(l[1], s), much(l[2], s)];
const tracks = (rows: [number, V3][]): Lights => [0, 1, 2].map((c) => rows.map(([s, v]) => [s, v[c]])) as unknown as Lights;
const ALL = tracks([[0.86, [1, 1, 1]], [1.06, [0.74, 0.77, 0.85]], [1.32, [0.84, 0.85, 0.88]], [1.62, [0.70, 0.62, 0.60]], [1.84, [0.42, 0.42, 0.55]], [2.02, [0.25, 0.30, 0.46]], [2.34, [0.25, 0.30, 0.46]], [2.66, [0.52, 0.45, 0.42]], [3.10, [1, 1, 1]]]);
const SUN = tracks([[0.86, [0, 0, 0]], [1.06, [0.50, 0.42, 0.26]], [1.32, [0.40, 0.38, 0.32]], [1.62, [0.84, 0.46, 0.14]], [1.80, [0.46, 0.15, 0.05]], [1.94, [0, 0, 0]]]);
const PANE: Record<'x' | 'y' | 'lean' | 'wide', Track> = { x: [[0.86, -0.75], [1.94, 0.62]], y: [[0.86, -0.42], [1.3, 0.10], [1.94, -0.22]], lean: [[0.86, -0.55], [1.94, 0.75]], wide: [[0.86, 0.80], [1.3, 0.66], [1.94, 0.92]] };
/** What it does while it waits. */
const DOES: Record<'turn' | 'bow' | 'tilt' | 'sink' | 'across' | 'lids' | 'brow' | 'ears', Track> = {
  turn: [[0.5, 0], [0.95, -0.02], [1.08, -0.20], [1.40, 0.0], [1.72, 0.20], [2.0, 0.10], [2.07, 0.05], [2.13, -0.20], [2.21, 0.20], [2.31, 0.04], [2.42, 0.17], [2.60, 0.02], [HOME, 0]],
  bow: [[0.9, 0], [1.4, 0.10], [1.72, 0.16], [2.02, 0.42], [2.10, 0.02], [2.20, 0.0], [2.31, 0.38], [2.39, -0.12], [2.9, -0.10], [HOME, 0]],
  tilt: [[0.5, 0], [0.62, 0.10], [0.82, 0.10], [0.95, 0], [1.72, -0.03], [2.36, 0], [2.50, 0.24], [2.66, 0.22], [2.80, -0.17], [2.98, -0.15], [HOME, 0]],
  sink: [[1.0, 0], [2.02, 0.030], [2.12, 0.004], [2.31, 0.028], [2.40, -0.012], [HOME, 0]],
  across: [[0.9, 0], [1.08, -0.009], [1.4, 0], [1.72, 0.009], [2.04, 0], [2.12, -0.010], [2.21, 0.011], [2.31, 0], [2.40, 0.009], [2.6, 0], [HOME, 0]],
  lids: [[1.0, 0], [1.6, 0.20], [1.84, 0.42], [2.02, 0.92], [2.09, 0], [2.22, 0], [2.31, 0.85], [2.37, 0]],
  brow: [[0.5, 0], [0.62, 0.8], [0.9, 0], [1.6, -0.5], [2.06, -0.6], [2.10, 1], [2.24, 0], [2.31, -0.6], [2.38, 1.2], [2.95, 0.8], [HOME, 0]],
  ears: [[0.5, 0], [0.64, 0.14], [0.9, 0], [1.7, -0.07], [2.02, -0.12], [2.09, 0.24], [2.21, 0.20], [2.31, -0.10], [2.37, 0.32], [2.95, 0.26], [HOME, 0]],
};

export class PetScene extends Stand {
  private blink = 2.2; private nod = 0; private look: [number, number] = [0, 0];

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<PetScene> {
    const scene = new PetScene(gl);
    scene.make('alive', FACE_VS, P.ALIVE_FS); scene.make('day', FULL_VS, P.DAY_FS);
    scene.tex.noise = noises(gl);
    await turn();
    await scene.ready(files, turn);
    return scene;
  }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl;
    this.clock += dt;
    const closing = s > 2.4, wide = L.last.w < L.w, box = closing ? this.lastBox() : L.photo, photoCam = this.photoCam(box), roomCam = this.roomCam();
    const near = smooth(0.08, 0.86, s), home = smooth(2.92, HOME, s), cam = Stand.between(photoCam, roomCam, closing ? 1 - home : near);

    // ---- the plaque: up from its shelf, and slowly nearer to its face
    const front = this.hang(cam, L.room, 0.96, 0, undefined, 0), lean: Pose = { p: this.shelf.p, q: qmul(euler((input.pitch + input.tiltX) * 0.25 * (1 - near), (Math.sin(input.yaw) * 0.22 + input.tiltY * 0.2) * (1 - near), 0), this.shelf.q) };
    const zoom = much([[0.9, 1], [1.7, 1.12], [2.06, 1.40], [2.5, 1.46], [2.9, 1.16], [3.2, 1.04]], s), to = clamp((zoom - 1) / 0.34), d = -front.p[2] / zoom, face: Pose = { p: [front.p[0] / zoom - 0.10 * to, front.p[1] / zoom - 0.62 * to, -d], q: front.q };
    const pose = closing ? mixPose(face, this.shelf, home) : mixPose(lean, face, near), real = closing ? smooth(0.4, 1, home) : 1 - smooth(0.05, 0.5, near);
    const flat = wide ? (closing ? 1 - smooth(0.35, 0.95, home) : smooth(0.35, 0.8, s)) : 0;

    this.begin();
    this.room({ cam, box, pose, plate: 1, roam: 1, blur: wide ? (closing ? 1 - smooth(0.75, 1, home) : smooth(0.1, 0.5, near)) : 0, closing, flat, a: WALL, b: [0.50, 0.42, 0.38] });
    this.board({ cam, pose, light: DAYLIGHT, real, edge: closing ? 1 - smooth(0.85, 1, home) : smooth(0.02, 0.2, near), side: [[0.62, 0.46, 0.28], [0.86, 0.70, 0.50]] });
    this.alive(s, dt, cam, pose, real, input);
    if (s > 0.86 && s < 3.10) this.day(s);
    this.strip(s, mix3(L.paper, INK, closing ? 1 - smooth(2.98, 3.24, s) : smooth(1.0, 1.14, s)), closing ? home : 0);
  }

  /** What the one on the plaque does now, on top of the story: it breathes, it blinks, it follows your finger, and it wonders about something now and then. */
  private alive(s: number, dt: number, cam: { f: number; x: number; y: number }, pose: Pose, real: number, input: Input) {
    if (!this.tex.bare) return;
    const gl = this.gl, T = this.clock, D = DOES, [w, h, r, t] = this.data.size, awake = 1 - much(D.lids, s);
    this.blink -= dt * (awake > 0.5 ? 1 : 0.4);
    if (this.blink < -0.24) this.blink = 1.7 + 3.4 * ((Math.sin(T * 91.7) * 43758.5) % 1 + 1) % 3.4;
    const shut = this.blink < 0 ? Math.sin((-this.blink / 0.24) * Math.PI) : 0, rest = (s < 1 ? smooth(0.1, 0.3, s) * (1 - smooth(0.42, 0.5, s)) : smooth(HOME, HOME + 0.1, s)), wonder = rest * smooth(0.62, 0.72, Math.sin(T * 0.62 + 0.6)) * (Math.sin(T * 0.31 + 0.3) > 0 ? 1 : -1);
    this.nod += (wonder - this.nod) * Math.min(1, dt * 5);
    const follow = (v: number, k: 0 | 1) => (this.look[k] += (v - this.look[k]) * Math.min(1, dt * 6)), x = follow(clamp(Math.sin(input.yaw) * 0.5 + input.tiltY * 0.5, -0.24, 0.24), 0), y = follow(clamp(input.pitch * 0.4 + input.tiltX * 0.3, -0.16, 0.2), 1);
    const u = this.use('alive');
    u.m4('uP', this.lens(cam, 0.5, 120)); u.m4('uM', poseMatrix(pose, new Float32Array(16))); u.v4('uSize', [w / 2, h / 2, r, t]); u.tex('uFace', 0, this.tex.face); u.tex('uBare', 1, this.tex.bare);
    u.v4('uHead', [much(D.turn, s) + x + 0.010 * Math.sin(T * 0.7), much(D.bow, s) + y, much(D.tilt, s) + 0.17 * this.nod, much(D.sink, s) + 0.0016 * Math.sin(T * 1.9)]);
    u.v4('uLook', [much(D.across, s) + x * 0.04, y * 0.03, clamp(Math.max(much(D.lids, s), shut)), much(D.brow, s) + Math.abs(this.nod) * 0.8]);
    const ears = much(D.ears, s) + Math.abs(this.nod) * 0.12, flick = smooth(0.93, 0.99, Math.sin(T * 0.83 + 2)) * Math.sin(T * 21) * 0.05; u.v3('uEars', [ears + flick, ears * 0.9, Math.sin(T * 1.9)]); u.light(DAYLIGHT); u.v1('uReal', real);
    this.blend(true); draw(gl, this.face); this.blend(false);
  }

  private day(s: number) {
    const gl = this.gl, L = this.layout, u = this.use('day'), go = smooth(2.10, 2.23, s), open = smooth(2.36, 2.74, s), fade = 1 - smooth(2.80, 3.08, s);
    u.tex('uNoise', 0, this.tex.noise); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v1('uTime', this.clock); u.v1('uUnit', Math.min(L.room.w, L.room.h * 0.8)); u.v2('uMid', L.room.x + L.room.w / 2, L.room.y + L.room.h * 0.5);
    u.v3('uAll', at(ALL, s)); u.v3('uSunCol', at(SUN, s)); u.v4('uPane', [much(PANE.x, s), much(PANE.y, s), much(PANE.lean, s), much(PANE.wide, s)]);
    u.v2('uCar', mix(-1.3, 1.4, go), smooth(0, 0.12, go) * (1 - smooth(0.88, 1, go))); u.v3('uDoorCol', [0.84 * fade, 0.64 * fade, 0.40 * fade]); u.v4('uDoor', [open, mix(0.44, 0.33, open), mix(0.14, 0.18, open), mix(0.70, 0.92, open)]);
    gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.SRC_COLOR); draw(gl, this.quad); this.blend(false);
  }
}

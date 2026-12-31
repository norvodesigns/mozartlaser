// The Golden Gate plaque's page. Fog comes up over the shelf, the wood gives way to the real bridge exactly where the engraving
// has it, the sun comes up through its near tower, and the camera goes over the top and along the cables above the fog until
// that takes it in again; and then the plaque is standing on its shelf.

import { draw, type Mesh } from './gl';
import * as G from './gate-shaders';
import { bridge } from './gate-build';
import { DAYLIGHT, mixLight, noises, seen, Stand } from './kit';
import type { BoardFiles } from './kit-files';
import { FULL_VS } from './kit-shaders';
import { add, clamp, euler, lookAt, mix, mix3, mixPose, mul, norm, poseMatrix, qconj, qmul, qrot, smooth, type Pose, type V3 } from './math';
import { hex } from './hex';
import type { Input, Turn } from './stage-engine';
import { WIRE_VS } from './solid';
import { glide, much, type Track } from './tracks';

/** Where the engraving was drawn from, worked out from the bridge's real measurements (web-3d/boards/gate.py): the place, the way it looks, and its lens on a picture 1500 x 1200. */
const DRAWN = { eye: [-256.2, 137.5, 185.7] as V3, yaw: -0.565, pitch: 0.019, f: 1242.1, at: [685.1, 522.1] };
/** The colour behind the words: the sky before the sun is up. */
const INK = hex('#1d2541');
const SUN = norm([0.585, 0.072, -0.811]);
const END = 3.9, BACK = 3.12; // back in the photograph; from where the plaque is seen again

const FOG: Record<'base' | 'thick', Track> = {
  base: [[0.84, 360], [1.1, 158], [1.4, 112], [1.9, 84], [2.6, 90], [2.85, 118], [3.12, 330]],
  thick: [[0.9, 0.016], [1.3, 0.026], [2.8, 0.026], [3.1, 0.018]],
};
const drawn: V3 = [Math.cos(DRAWN.yaw) * Math.cos(DRAWN.pitch), Math.sin(DRAWN.pitch), Math.sin(DRAWN.yaw) * Math.cos(DRAWN.pitch)];
const PATH: [place: number, eye: V3, to: V3, rest?: boolean][] = [
  [1.02, DRAWN.eye, add(DRAWN.eye, mul(drawn, 300)), true],
  [1.32, [-238, 139.5, 182], [20, 143, 16]],
  [1.72, [-122, 155, 168], [30, 163, -26]],
  [2.02, [-60, 208, 126], [170, 190, -92]],
  [2.36, [70, 266, 92], [760, 176, -190]],
  [2.74, [330, 222, 54], [1230, 140, -30]],
  [3.12, [600, 118, 34], [1290, 140, -10]],
];

export class GateScene extends Stand {
  private solid!: Mesh; private lattice!: Mesh; private ropes!: Mesh; private hangers!: Mesh;

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<GateScene> {
    const scene = new GateScene(gl);
    scene.make('air', FULL_VS, G.AIR_FS); scene.make('steel', G.STEEL_VS, G.STEEL_FS); scene.make('lattice', G.STEEL_VS, G.LATTICE_FS); scene.make('wire', WIRE_VS, G.WIRE_FS); scene.make('veil', FULL_VS, G.VEIL_FS);
    scene.tex.noise = noises(gl);
    await turn();
    const b = bridge(gl);
    scene.solid = b.solid; scene.lattice = b.lattice; scene.ropes = b.ropes; scene.hangers = b.suspenders;
    await turn();
    await scene.ready(files, turn);
    return scene;
  }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl;
    this.clock += dt;
    const T = this.clock, closing = s > 2.4, box = closing ? this.lastBox() : L.photo, photoCam = this.photoCam(box), roomCam = this.roomCam();

    // ---- the plaque: from its shelf up to where it fills the screen, exactly in the way of what it shows
    const near = smooth(0.08, 0.78, s), home = smooth(BACK + 0.12, END, s), wide = L.last.w < L.w;
    const cam = Stand.between(photoCam, roomCam, closing ? 1 - home : near), fill = wide ? 0.98 : 0.95;
    const front = this.hang(cam, L.room, fill, 0, undefined, 0), far = this.hang(cam, L.room, 0.74, 0.16 * Math.sin(T * 0.4), input);
    const lean: Pose = { p: this.shelf.p, q: qmul(euler((input.pitch + input.tiltX) * 0.25 * (1 - near), (Math.sin(input.yaw) * 0.22 + input.tiltY * 0.2) * (1 - near), 0), this.shelf.q) };
    const pose = closing ? mixPose(far, this.shelf, home) : mixPose(lean, front, near);
    const real = closing ? smooth(0.7, 1, home) : 1 - smooth(0.05, 0.5, near), melt = closing ? 1 - smooth(BACK - 0.05, BACK + 0.30, s) : smooth(0.92, 1.24, s);

    // ---- the light: the room before sunrise, then sunrise
    const dusk = closing ? 1 - smooth(BACK + 0.25, END - 0.1, s) : smooth(0.1, 0.6, s), up = smooth(1.15, 1.75, s), tint = mix3([1, 1, 1], [0.27, 0.31, 0.46], dusk);
    const low = mix3(hex('#a9a4b8'), hex('#ffb27c'), up), mid = mix3(hex('#66709a'), hex('#b98a9c'), up), high = mix3(hex('#232d52'), hex('#2b3a68'), up);
    const sun = mix3([0.20, 0.16, 0.20], [1.55, 0.86, 0.44], up), lit = mix3(hex('#a5abc4'), hex('#ffd9bd'), up), dim = mix3(hex('#6d7596'), hex('#8a83a2'), up);
    const wood = mixLight(DAYLIGHT, { key: [-9, 6, 5], keyCol: [0.42, 0.38, 0.40], hi: [0.40, 0.43, 0.54], lo: [0.27, 0.27, 0.33] }, dusk);

    this.begin();
    const world = s > 0.6 && s < BACK + 0.4 ? 1 : 0;
    if (world) this.world(s, cam, front, input, { low, mid, high, sun, lit, dim });
    const room = closing ? smooth(BACK + 0.02, BACK + 0.36, s) : 1 - smooth(0.62, 0.9, s);
    if (room > 0) {
      if (world) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, room); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); }
      this.room({ cam, box, pose, plate: 1, roam: closing ? 0 : 1, blur: closing ? 1 - smooth(0.75, 1, home) : 0, shadow: closing ? 1 - smooth(0.8, 1, home) : 0, tint, closing });
      this.blend(false);
    }
    // behind the piece the fog comes up until there is no room any more
    const foot = this.foot(cam, pose), bank = closing ? smooth(BACK - 0.12, BACK, s) * (1 - smooth(BACK + 0.2, END - 0.2, s)) : smooth(0.05, 0.62, s) * (1 - smooth(0.8, 0.98, s)), day = mix3([1, 0.95, 0.90], lit, dusk), shade = mix3([0.80, 0.72, 0.66], mix3(dim, lit, 0.35), dusk);
    const sides: V3 = [box.x, box.x + box.w, closing ? clamp(home * 2) : 1 - smooth(0, 0.35, s)];
    if (bank > 0.005) this.veil(T, foot - (foot + 260) * (closing ? 1 - smooth(BACK + 0.2, END, s) : smooth(0.1, 0.66, s)), 190, 0.96 * Math.min(1, bank * 1.6), 620, day, shade, sides);
    if (melt < 1) this.board({ cam, pose, light: wood, real, tint, melt, edge: (closing ? 1 - smooth(0.9, 1, home) : smooth(0.02, 0.2, near)) * (1 - smooth(0.05, 0.4, melt)) });
    // and over the shelf in front of it
    const creep = closing ? smooth(BACK - 0.1, BACK + 0.05, s) * (1 - smooth(BACK + 0.35, END, s)) : 1 - smooth(1.02, 1.34, s), rise = closing ? 1 - smooth(BACK + 0.05, BACK + 0.4, s) : smooth(0.1, 1.06, s);
    if (creep > 0.005) this.veil(T * 1.25 + 40, foot - (24 + 20 * input.lift) - (closing ? 1.05 : 0.46) * L.room.h * rise * rise, 120 + 100 * rise, creep * (0.80 + 0.14 * rise) * (closing ? 1 : clamp(input.lift * 1.4)), 440, day, shade, sides);
    this.strip(s, mix3(L.paper, INK, closing ? 1 - smooth(BACK + 0.1, BACK + 0.42, s) : smooth(0.24, 0.44, s)), home);
  }

  /** How far down the stage the foot of the piece is. */
  private foot(cam: { f: number; x: number; y: number }, pose: Pose) {
    const [x, y, z] = seen(pose, [0, -this.data.size[1] / 2, 0]);
    return x === undefined ? 0 : cam.y + (cam.f * y) / z;
  }

  private veil(T: number, from: number, over: number, much_: number, big: number, a: V3, b: V3, sides: V3) {
    const { v1, v2, v3, tex } = this.use('veil'), L = this.layout, k = L.w > 960 ? 1.6 : 1;
    tex('uNoise', 0, this.tex.noise); v2('uView', L.w, L.h); v1('uDpr', this.dpr); v1('uTime', T); v2('uLevel', from, over * k); v2('uShift', 0, from * 0.5); v1('uBig', big * k); v1('uMuch', much_); v3('uCol', a); v3('uCol2', b); v3('uSides', sides);
    this.blend(true); draw(this.gl, this.quad); this.blend(false);
  }

  private world(s: number, cam: { f: number; x: number; y: number }, front: Pose, input: Input, air: Record<'low' | 'mid' | 'high' | 'sun' | 'lit' | 'dim', V3>) {
    const gl = this.gl, L = this.layout, T = this.clock;
    // the engraving's own lens while the plaque lies over it, and then the story's
    const go = smooth(1.05, 1.75, s), k = ((this.data.size[0] / -front.p[2]) * cam.f) / 1500, mx = cam.x + (cam.f * front.p[0]) / -front.p[2], my = cam.y - (cam.f * front.p[1]) / -front.p[2];
    const wide = L.last.w < L.w, eyeCam = Stand.between({ f: DRAWN.f * k, x: mx + (DRAWN.at[0] - 750) * k, y: my + (DRAWN.at[1] - 600) * k }, { f: (L.h - L.air) * (wide ? 0.92 : 0.66), x: L.w / 2, y: L.room.y + L.room.h * 0.46 }, go);
    const at = PATH.map((p) => p[0]), rest = PATH.map((p) => !!p[3]), eye = glide(at, PATH.map((p) => p[1]), rest, s), to = glide(at, PATH.map((p) => p[2]), rest, s);
    let view = lookAt(eye, to, [0, 1, 0]);
    const head = go * 0.8, turn = euler((input.pitch + input.tiltX) * 0.25 * head, (Math.sin(input.yaw) * 0.3 + input.tiltY * 0.3 + 0.012 * Math.sin(T * 0.31)) * head, 0.006 * Math.sin(T * 0.37) * head);
    view = { p: qrot(turn, view.p), q: qmul(turn, view.q) };
    const P = this.lens(eyeCam, 4, 26000), M = poseMatrix(view, new Float32Array(16)), q = qconj(view.q), X = qrot(q, [1, 0, 0]), Y = qrot(q, [0, 1, 0]), Z = qrot(q, [0, 0, 1]);
    const base = much(FOG.base, s), thick = much(FOG.thick, s);
    const set = (name: string) => {
      const u = this.use(name);
      u.tex('uNoise', 0, this.tex.noise); u.v4('uFog', [base, 26 + 20 * go, thick, 26]); u.v3('uEye', eye); u.v3('uSun', SUN); u.v3('uSunCol', air.sun);
      u.v3('uLow', air.low); u.v3('uMid', air.mid); u.v3('uHigh', air.high); u.v3('uLit', air.lit); u.v3('uDim', air.dim); u.v1('uTime', T); u.m4('uP', P); u.m4('uM', M);
      return u;
    };
    // what is near comes first, and the sky last: it costs the most, and only where nothing stands before it
    const seenAtAll = base < 300;
    gl.enable(gl.DEPTH_TEST);
    if (seenAtAll) {
      set('steel'); draw(gl, this.solid);
      set('lattice'); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); draw(gl, this.lattice); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    }
    const u = set('air');
    u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v3('uCam', [eyeCam.f, eyeCam.x, eyeCam.y]); u.m3('uTurn', [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]]);
    gl.depthFunc(gl.LEQUAL); draw(gl, this.quad); gl.depthFunc(gl.LESS);
    if (!seenAtAll) { gl.disable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); return; }
    this.blend(true); gl.depthMask(false);
    const w = set('wire');
    w.v2('uScreen', gl.drawingBufferWidth / 2, gl.drawingBufferHeight / 2); w.v3('uTint', [0.42, 0.075, 0.035]);
    w.v1('uThin', 0.75); draw(gl, this.ropes); w.v1('uThin', 0.6); draw(gl, this.hangers);
    // lamps on the towers, and the first cars
    const pos: number[] = [], look: number[] = [], early = 1 - 0.75 * smooth(1.6, 2.4, s);
    const put = (v: V3, r: number, c: V3, a: number) => { const p = seen(view, v); if (p[2] > -8 || pos.length > 600) return; const g = Math.max(r, (-p[2] / eyeCam.f) * 1.6); pos.push(p[0], p[1], p[2] * 0.998, g); look.push(c[0] * a, c[1] * a, c[2] * a, 0); };
    for (const x of [0, 1280]) for (const z of [-13.7, 13.7]) put([x, 233.5, z], 5, [1, 0.10, 0.04], (0.35 + 0.65 * Math.max(0, Math.sin(T * 2.2 + x))) * early);
    this.lay(P, pos, look);
    gl.depthMask(true); this.blend(false); gl.disable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
  }
}

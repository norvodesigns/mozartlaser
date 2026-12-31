// The page of the aviation coasters. They lie on a table in a control tower, over a sea of cloud at sunset, before a glass of water
// that stands on a spare one.
// The Wright Flyer comes off its wood, goes round the glass and out of the window; the 747 follows, so that the water shakes; over
// the clouds Concorde overtakes them both. For once all three fly side by side. Then they turn for home, and each comes down on its
// own coaster and lies in the wood again.

import { draw, mesh, type Mesh } from './gl';
import * as S from './wings-shaders';
import { concorde, flyer, jumbo, propeller, type Craft } from './wings-build';
import { noises, Pool, Stand, type Cam } from './kit';
import type { BoardFiles } from './kit-files';
import { FULL_VS, MAT_FS } from './kit-shaders';
import { add, axis, clamp, euler, lookAt, mix, mix3, mul, norm, poseMatrix, qconj, qmul, qrot, slerp, smooth, sub, type Pose, type Q4, type V3 } from './math';
import { hex } from './hex';
import type { Input, Turn } from './stage-engine';
import { Solid, WIRE_VS } from './solid';
import { glide } from './tracks';

const INK = hex('#141a33');
const R = 1.9, THICK = 0.42, END = 4.24, deg = Math.PI / 180;
const SUN = norm([-0.30, 0.13, -1]);
const GLASS: V3 = [-1.45, THICK + 0.01, -4.7], PANE = -9.3;
/** How much smaller than the screen the clouds are drawn. */
const SOFT = 2.7;
const [FLYER, JUMBO, CONCORDE] = [0, 1, 2];

/** From the wood up: a coaster lying on the table, turned and tilted a little. */
const flat = (p: V3, turn: number, tip: number, side = 0): Pose => ({ p, q: qmul(euler(0, turn * deg, 0), qmul(euler((-90 + tip) * deg, 0, 0), axis([0, 1, 0], side * deg))) });
/** The nose of a craft points along -z: turned so far to the left, its nose up so far, and leaning to the left. */
const flying = (y: number, up: number, lean: number): Q4 => qmul(axis([0, 1, 0], y * deg), qmul(axis([1, 0, 0], up * deg), axis([0, 0, 1], lean * deg)));
const quat = (r: number[][]): Q4 => { const w = Math.sqrt(Math.max(0, 1 + r[0][0] + r[1][1] + r[2][2])) / 2 || 1e-3; return [(r[2][1] - r[1][2]) / 4 / w, (r[0][2] - r[2][0]) / 4 / w, (r[1][0] - r[0][1]) / 4 / w, w]; };

/** Where a craft is, how it is turned (to the left, up, leaning), and when. */
type Way = [when: number, at: V3, turn: V3, rest?: boolean][];
type One = {
  /** Its coaster; how it is drawn on it: turned, how large (inches to a metre), and where its middle lies. */
  lies: Pose; drawn: Q4; size: number; at: [number, number]; full: number; small: number;
  /** When it leaves the wood and when it is back in it, each from where to where. */
  up: [number, number]; down: [number, number]; way: Way;
};
const CRAFT: One[] = [
  { lies: flat([0.10, 0.71, 2.0], 0, 8.6, 0), drawn: quat([[0.644, 0.156, 0.749], [0.294, 0.853, -0.431], [-0.706, 0.498, 0.504]]), size: 0.34, at: [-0.115, -0.27], full: 0.36, small: 0.34, up: [0.30, 0.66], down: [3.68, 4.04], way: [
    [0.30, [0.1, 0.8, 1.9], [24, 6, 0], true], [0.62, [0.0, 1.95, 1.6], [16, 5, 6]], [0.84, [2.1, 2.7, 0.2], [-66, 6, -22]], [1.04, [3.7, 3.4, -3.6], [10, 5, 26]], [1.24, [1.7, 4.2, -7.8], [52, 6, 16]], [1.52, [-2.9, 5.6, -16], [16, 5, -6]], [1.80, [-3.6, 8.9, -92], [0, 2, 0]], [2.02, [-4.2, 10.6, -150], [0, 2, 0]], [2.60, [-2.4, 12.2, -150], [0, 2, 0]], [2.94, [-2.4, 12.0, -148], [0, 2, 0]],
    [3.14, [-5.0, 12.0, -128], [-150, 2, -30]], [3.30, [-2.6, 11.0, -82], [-186, -2, 0]], [3.46, [-1.0, 7.6, -28], [-180, -4, 0]], [3.68, [-0.6, 3.0, -2.2], [-190, -5, 4]], [4.02, [0.1, 0.8, 1.9], [-336, 6, 0], true]] },
  { lies: flat([2.62, THICK, -0.10], -5, 0), drawn: quat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]]), size: 0.143, at: [3.35, 0.02], full: 0.20, small: 0.122, up: [1.02, 1.36], down: [3.58, 3.92], way: [
    [1.02, [2.9, 0.7, -0.4], [40, 14, 0], true], [1.34, [4.5, 2.9, -3.4], [2, 17, -4]], [1.44, [4.4, 4.0, -8.0], [2, 15, 0]], [1.58, [3.2, 5.6, -16], [3, 12, 4]], [1.80, [0.8, 6.6, -92], [0, 3, 0]], [2.02, [0, 6.6, -150], [0, 2, 0]], [2.94, [0, 6.6, -150], [0, 2, 0]],
    [3.14, [4, 6.8, -124], [170, 2, 26]], [3.28, [3.2, 6.6, -76], [182, -2, 0]], [3.42, [4.0, 5.2, -20], [180, -3, 0]], [3.60, [4.5, 2.4, -4.0], [178, -2, 0]], [3.90, [2.9, 0.7, -0.4], [90, 2, 0], true]] },
  { lies: flat([-2.45, THICK, -0.22], 7, 0), drawn: quat([[-1, 0, 0], [0, 1, 0], [0, 0, -1]]), size: 0.143, at: [0.08, 0.38], full: 0.20, small: 0.13, up: [1.60, 1.80], down: [3.48, 3.80], way: [
    [1.60, [-2.45, 1.2, -0.5], [0, 20, 0], true], [1.98, [4.6, 1.4, -106], [0, 5, 0]], [2.14, [4.8, 2.6, -140], [2, 7, 0]], [2.32, [3.6, 4.4, -178], [2, 5, 6]], [2.52, [3.2, 1.6, -166], [0, 4, 0]], [2.72, [2.4, 0.9, -154], [0, 3, 0]], [2.94, [2.4, 0.9, -152], [0, 3, 0]],
    [3.12, [-3.4, 3.0, -118], [-172, 3, -28]], [3.25, [-2.4, 4.4, -58], [-180, -2, 0]], [3.36, [-4.7, 4.4, -18], [-178, 4, 0]], [3.51, [-5.1, 2.4, -4.4], [-190, 9, 0]], [3.78, [-2.45, 0.9, -0.4], [-180, 40, 0], true]] },
];
/** The one under the glass. */
const SPARE = flat([GLASS[0], THICK, GLASS[2]], 14, 0);
/** Where we stand, and what we look at. */
const EYE: V3 = [0, 7.9, 9.5], AT: V3 = [0, 7.9 - 12 * Math.sin(27.8 * deg), 9.5 - 12 * Math.cos(27.8 * deg)];
const VIEW: [when: number, eye: V3, at: V3, rest?: boolean][] = [
  [0, EYE, AT, true], [0.14, EYE, AT, true], [0.60, [-1.7, 3.7, 7.9], [0.1, 1.6, 1.4]], [0.92, [-2.7, 4.3, 6.6], [1.3, 2.4, -1.2]], [1.22, [-1.3, 4.9, 6.2], [1.9, 2.9, -4]], [1.54, [0.2, 7.0, -1.5], [0.9, 6.2, -16]], [1.80, [5, 9.6, -69], [0.6, 6.6, -94]],
  [2.02, [6.8, 8.6, -125], [0.8, 5.6, -152]], [2.30, [9.6, 8.0, -131], [1.4, 5.6, -156]], [2.50, [17, 8.2, -157], [0.4, 6.2, -152]], [2.74, [-5.8, 8.2, -173], [0.2, 6.2, -151], true], [2.94, [-7.0, 8.8, -173.5], [0.2, 6.4, -148]], [3.12, [-5, 12.4, -157], [0, 7.2, -116]], [3.28, [-0.6, 12.0, -110], [0, 6.6, -58]], [3.44, [0.6, 10.0, -48], [0, 5.0, 0]],
  [3.60, [4.4, 8.6, -14], [0.2, 2.4, -0.6]], [3.78, [8.6, 8.4, -1.5], [0.2, 1.6, -0.6]], [3.98, [5.4, 8.3, 7.6], [0.1, 2.3, -0.5]], [END, EYE, AT, true],
];

export class WingsScene extends Stand {
  private craft: Craft[] = []; private air!: Pool;
  private prop!: Mesh; private disc!: Mesh; private rim!: Mesh; private tower!: Mesh; private glass!: Mesh; private water!: Mesh;

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<WingsScene> {
    const scene = new WingsScene(gl);
    scene.make('air', FULL_VS, S.AIR_FS); scene.make('behind', FULL_VS, S.BEHIND_FS); scene.air = new Pool(gl, SOFT); scene.make('craft', S.CRAFT_VS, S.CRAFT_FS); scene.make('blur', S.CRAFT_VS, S.BLUR_FS); scene.make('rope', WIRE_VS, S.ROPE_FS);
    scene.make('tower', S.CRAFT_VS, S.TOWER_FS); scene.make('wood', S.FACE_VS, S.FACE_FS); scene.make('glass', S.CRAFT_VS, S.GLASS_FS); scene.make('mat', FULL_VS, MAT_FS);
    scene.tex.noise = noises(gl);
    await turn();
    scene.things();
    await turn();
    scene.craft[FLYER] = flyer(gl); scene.prop = propeller(gl);
    await turn();
    scene.craft[JUMBO] = jumbo(gl);
    await turn();
    scene.craft[CONCORDE] = concorde(gl);
    await turn();
    await scene.ready(files, turn);
    return scene;
  }

  private things() {
    const gl = this.gl, t = new Solid(), g = new Solid(), w = new Solid(), rim = new Solid(), n = 72, dark: [number, number, number, number] = [0.030, 0.028, 0.030, 2], wall: [number, number, number, number] = [0.03, 0.03, 0.04, 3];
    this.disc = mesh(gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])]], new Uint16Array([0, 1, 2, 1, 3, 2]));
    t.quad([-22, 0, 14], [22, 0, 14], [22, 0, PANE], [-22, 0, PANE], [1, 1, 1, 1], [0, 1, 0]);
    // the window, and the tower round it, as one sees it on the way home
    for (const x of [-20, -8.6, 8.6, 20]) t.box([x, 8, PANE], [0.55, 18, 0.7], dark); t.box([0, -0.2, PANE - 0.1], [41, 0.5, 0.9], dark); t.box([0, 16.6, PANE], [41, 0.7, 0.8], dark);
    const z = PANE - 0.4, B = 27.4, m = (z + B) / 2, level = (w: number, y: number): V3[] => [[-w, y, m - w * 0.9], [w, y, m - w * 0.9], [w, y, m + w * 0.9], [-w, y, m + w * 0.9]];
    const round = (a: V3[], b: V3[], c: [number, number, number, number]) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, n: V3[] = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]]; t.quad(a[i], a[j], b[j], b[i], c, n[i]); } };
    round(level(8.5, -60), level(8.5, -13), wall); round(level(8.5, -13), level(21.2, -3.4), wall); round(level(21.2, -3.4), level(21.2, -0.4), wall);
    t.box([0, 17.9, m], [49, 1.9, 44], [0.03, 0.03, 0.04, 3]); t.box([0, 20.4, m + 3], [15, 3.4, 13], wall); t.beam([4, 22, m], [4, 40, m], 0.42, 0.42, dark); t.beam([-4, 22, m], [-4, 31, m], 0.3, 0.3, dark);
    for (const x of [-1, 1]) { t.quad([x * 20.4, -0.4, PANE], [x * 20.4, -0.4, 27], [x * 20.4, 17, 27], [x * 20.4, 17, PANE], [1, 1, 1, 5], [x, 0, 0]); }
    t.quad([-20.4, -0.4, 27], [20.4, -0.4, 27], [20.4, 17, 27], [-20.4, 17, 27], [1, 1, 1, 4], [0, 0, -1]); t.quad([-20.4, -0.3, 27], [20.4, -0.3, 27], [20.4, -0.3, PANE], [-20.4, -0.3, PANE], [1, 1, 1, 4], [0, 1, 0]);
    this.tower = t.mesh(gl);
    g.lathe(GLASS, [[1.16, 0.02], [1.22, 0.10], [1.58, 5.9]], [1, 1, 1, 0], 64).lathe(GLASS, [[1.58, 5.9], [1.55, 5.96], [1.50, 5.9]], [1, 1, 1, 0], 64); this.glass = g.mesh(gl);
    w.lathe(GLASS, [[0.92, 0.34], [1.12, 0.40], [1.18, 0.5], [1.41, 4.2]], [1, 1, 1, 1], 64); w.skin(64, 6, (i, j) => { const a = (i / 64) * Math.PI * 2, r = 1.41 * (1 - j / 6); return [GLASS[0] + r * Math.cos(a), GLASS[1] + 4.2, GLASS[2] - r * Math.sin(a)]; }, [1, 1, 1, 2], 1); this.water = w.mesh(gl);
    const ring = (r: number, y: number) => (i: number): V3 => [r * Math.cos((i / n) * Math.PI * 2), r * Math.sin((i / n) * Math.PI * 2), y], b = 0.09;
    rim.skin(n, 5, (i, j) => ring([R, R + 0.035, R + 0.045, R + 0.035, R, R - b][j], [0, -0.05, -THICK / 2, -THICK + 0.10, -THICK + 0.03, -THICK][j])(i), [0.55, 0.33, 0.165, 0], -1); this.rim = rim.mesh(gl);
  }

  /** Where a craft is and how much it is still a drawing in its wood: 1 there, 0 in the air. */
  private where(i: number, s: number): { p: V3; q: Q4; wood: number; size: number; home: boolean } {
    const c = CRAFT[i], at = c.way.map((k) => k[0]), rest = c.way.map((k) => !!k[3]), home = s > (c.down[0] + c.up[1]) / 2, wood = home ? smooth(c.down[0], c.down[1], s) : 1 - smooth(c.up[0], c.up[1], s);
    const [y, up, lean] = glide(at, c.way.map((k) => k[2]), rest, s), p = glide(at, c.way.map((k) => k[1]), rest, s), T = this.clock, air = 1 - wood;
    const q = flying(y + 1.2 * Math.sin(T * 0.5 + i) * air, up + 1.4 * Math.sin(T * 0.8 + i * 2) * air, lean + 2.2 * Math.sin(T * 0.62 + i * 3) * air), lies = qmul(c.lies.q, c.drawn), foot = add(c.lies.p, qrot(c.lies.q, [c.at[0], c.at[1], 0.012]));
    const k = smooth(0.35, 1, wood);
    return { p: mix3(add(p, [0, 0.10 * Math.sin(T * 0.9 + i * 1.7) * air, 0]), foot, k), q: slerp(q, lies, smooth(0.10, 0.96, wood)), wood, size: mix(mix(c.full, c.small, smooth(-34, -10, p[2])), c.size, smooth(0.0, 0.8, wood)), home };
  }

  private fly(i: number, s: number, P: Float32Array, M: Float32Array, from: V3, set: (n: string) => ReturnType<Stand['use']>) {
    const gl = this.gl, c = CRAFT[i], { p, q, wood, size, home } = this.where(i, s), shown = 1 - smooth(0.955, 0.995, wood);
    if (shown <= 0) return;
    // near its wood it is pressed flat against it, along the way the wood faces
    const n = qrot(c.lies.q, [0, 0, 1]), foot = add(c.lies.p, mul(n, 0.012)), press = smooth(0.62, 0.985, wood) * 0.985, A = poseMatrix({ p, q }, new Float32Array(16));
    for (let k = 0; k < 12; k++) if (k % 4 < 3) A[k] *= size;
    for (let k = 0; k < 4; k++) { const v: V3 = [A[k * 4], A[k * 4 + 1], A[k * 4 + 2]], w = k === 3 ? sub(v, foot) : v, t = press * (w[0] * n[0] + w[1] * n[1] + w[2] * n[2]); for (let j = 0; j < 3; j++) A[k * 4 + j] -= t * n[j]; }
    const look = (name: string) => { const u = set(name); u.m4('uP', P); u.m4('uM', M); u.m4('uIn', A); u.v3('uFrom', from); u.v1('uInk', smooth(0.30, 0.85, wood)); u.v1('uIndoors', smooth(-40, -8, p[2])); u.v1('uHeat', i === CONCORDE ? smooth(1.8, 2.0, s) * (1 - smooth(2.5, 2.72, s)) : 0); u.v1('uShown', shown); u.v4('uDisc', [...c.lies.p, wood > 0.5 ? R * 0.985 + 26 * smooth(0.90, 0.55, wood) : 1e6]); return u; };
    this.blend(true);
    look('craft'); const got = this.craft[i]; draw(gl, got.hull); if (got.gear && (home || wood > 0.5) && s > 3.3) draw(gl, got.gear);
    if (got.ropes) {
      const V = new Float32Array(16); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { let t = 0; for (let k = 0; k < 4; k++) t += M[k * 4 + b] * A[a * 4 + k]; V[a * 4 + b] = t; }
      const u = look('rope'); u.m4('uM', V); u.v2('uScreen', gl.drawingBufferWidth / 2, gl.drawingBufferHeight / 2); u.v1('uThin', 0.55); gl.depthMask(false); draw(gl, got.ropes); gl.depthMask(true);
      // the propellers, which start as it leaves the wood
      const run = home ? 1 - smooth(3.7, 3.96, s) : smooth(0.40, 0.70, s), turn = this.clock * 5 + s * 9;
      for (const x of [-1.35, 1.35]) {
        const a = turn * Math.sign(x), B = new Float32Array(16), rot = [Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1, 0, x, 0.95, 1.46, 1];
        for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) { let t = 0; for (let m = 0; m < 4; m++) t += A[m * 4 + j] * rot[k * 4 + m]; B[k * 4 + j] = t; }
        const v = look('craft'); v.m4('uIn', B); v.v1('uShown', shown * (1 - 0.55 * run)); draw(gl, this.prop);
        if (run > 0.02) { const D = B.slice(); for (let k = 0; k < 8; k++) if (k % 4 < 3) D[k] *= 1.32; const w = look('blur'); w.m4('uIn', D); w.v1('uShown', run * shown); gl.depthMask(false); draw(gl, this.flatDisc); gl.depthMask(true); }
      }
    }
    this.blend(false);
  }
  /** A square of 2 by 2 with a place in space at each corner, for what turns too fast to be seen. */
  private get flatDisc() { return (this.square ??= new Solid().quad([-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], [1, 1, 1, 0]).mesh(this.gl)); }
  private square?: Mesh;

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl;
    this.clock += dt;
    const closing = s > 3.44, wide = L.last.w < L.w, box = closing ? this.lastBox() : L.photo, photoCam = this.photoCam(box), room = L.room;
    const far: Cam = { f: wide ? L.h * 0.95 : L.w * 1.30, x: L.w / 2, y: room.y + room.h * 0.5 }, home = smooth(3.62, END, s), near = closing ? 1 - home : smooth(0.10, 0.58, s), cam = Stand.between(photoCam, far, near);
    const at = VIEW.map((v) => v[0]), rest = VIEW.map((v) => !!v[3]), eye0 = glide(at, VIEW.map((v) => v[1]), rest, s), aim = glide(at, VIEW.map((v) => v[2]), rest, s);
    // a finger takes us round what we look at
    const round = clamp(Math.sin(input.yaw) * 0.5 + input.tiltY * 0.22, -0.55, 0.55), lift = clamp((input.pitch + input.tiltX) * 0.35, -0.2, 0.25), arm = sub(eye0, aim), eye = add(aim, qrot(axis([0, 1, 0], round), add(arm, [0, lift * Math.hypot(...arm) * 0.6, 0])));
    const view = lookAt(eye, aim, [0, 1, 0]), M = poseMatrix(view, new Float32Array(16)), P = this.lens(cam, 0.3, 900), out = qconj(view.q), ax = [qrot(out, [1, 0, 0]), qrot(out, [0, 1, 0]), qrot(out, [0, 0, 1])], turn = [0, 1, 2].flatMap((r) => ax.map((a) => a[r]));
    // the clouds go by while we fly, and stand still at the table
    const fast = smooth(1.5, 2.0, s) * (1 - smooth(3.05, 3.4, s)); this.gone += dt * 26 * fast;
    const world: V3 = [eye[0], 25 + eye[1], eye[2]], set = (name: string) => { const u = this.use(name); u.tex('uNoise', 0, this.tex.noise); u.v3('uEye', world); u.v3('uSun', SUN); u.v1('uTime', this.clock); u.v1('uDrift', -this.gone - 260 * smooth(1.5, 3.2, s)); u.v3('uGlass', [GLASS[0], R, GLASS[2]]); return u; };

    this.begin(); this.air.begin();
    // at the table nobody sees the clouds below the sill: they aren't drawn there
    const sill = [-20, 20].map((x) => { const v = add(qrot(view.q, [x, 0, PANE]), view.p), w = Math.max(-v[2], 0.01); return [(cam.f * v[0]) / w + cam.x, cam.y - (cam.f * v[1]) / w]; }), slope = (sill[1][1] - sill[0][1]) / (sill[1][0] - sill[0][0] || 1);
    if (s < 1.3) { const down = Math.max(...[0, L.w].map((x) => sill[0][1] + slope * (x - sill[0][0]))) + 8, part = clamp(1 - down / L.h, 0, 1), h = Math.round(gl.drawingBufferHeight / SOFT); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.floor(part * h), Math.ceil(gl.drawingBufferWidth / SOFT) + 1, h); }
    const a = set('air'); a.v2('uView', L.w, L.h); a.v1('uDpr', this.dpr / SOFT); a.v3('uCam', [cam.f, cam.x, cam.y]); a.m3('uTurn', turn); a.v1('uLamps', 1 - smooth(1.5, 1.9, s) + smooth(3.2, 3.5, s)); draw(gl, this.quad); gl.disable(gl.SCISSOR_TEST); this.air.end();
    this.begin(); const b = this.use('behind'); b.tex('uAir', 1, this.air.tex); b.v2('uSize', gl.drawingBufferWidth, gl.drawingBufferHeight); draw(gl, this.quad);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);

    const one = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const table = Math.abs(eye[2]) < 90;
    {
      const u = set('tower'); u.m4('uP', P); u.m4('uM', M); u.v3('uFrom', eye); u.m4('uIn', one); gl.uniform4fv(this.progs.tower.u.uDiscs, new Float32Array(CRAFT.flatMap((c) => [...c.lies.p, R])));
      this.blend(true); draw(gl, this.tower); this.blend(false);
      if (table) for (const p of [...CRAFT.map((c) => c.lies), SPARE]) { u.m4('uIn', poseMatrix(p, new Float32Array(16))); draw(gl, this.rim); }
      this.blend(true);
      if (table) CRAFT.forEach((c, i) => {
        const w = this.where(i, s), f = set('wood'); f.m4('uP', P); f.m4('uM', M); f.v3('uFrom', eye); f.m4('uIn', poseMatrix(c.lies, new Float32Array(16))); f.v1('uR', R);
        f.tex('uFace', 2, [this.tex.face, this.tex.jumbo, this.tex.concorde][i]); f.tex('uBare', 3, [this.tex['flyer-bare'], this.tex['jumbo-bare'], this.tex['concorde-bare']][i]);
        const high = Math.max(w.p[1] - c.lies.p[1], 0); f.v1('uAway', smooth(1, 0.90, w.wood)); f.v4('uCast', [w.p[0] + 0.3 * high, 1.3 + 0.5 * high, w.p[2] + high * 0.8, smooth(1, 0.8, w.wood) * smooth(4, 0.5, high)]);
        draw(gl, this.disc);
      });
      if (table) { const f = set('wood'); f.m4('uP', P); f.m4('uM', M); f.v3('uFrom', eye); f.m4('uIn', poseMatrix(SPARE, new Float32Array(16))); f.v1('uR', R); f.tex('uFace', 2, this.tex.face); f.tex('uBare', 3, this.tex['flyer-bare']); f.v1('uAway', 0); f.v4('uCast', [GLASS[0], 1.35, GLASS[2], 0.7]); draw(gl, this.disc); }
      this.blend(false);
      if (table) { const g = set('glass'); g.m4('uP', P); g.m4('uM', M); g.m4('uIn', one); g.v3('uFrom', eye); g.v1('uShake', this.shake(s)); this.blend(true); draw(gl, this.water); this.blend(false); }
    }
    for (const i of [JUMBO, CONCORDE, FLYER]) this.fly(i, s, P, M, eye, set);
    if (table) { const g = set('glass'); g.m4('uP', P); g.m4('uM', M); g.m4('uIn', one); g.v3('uFrom', eye); g.v1('uShake', 0); this.blend(true); gl.depthMask(false); draw(gl, this.glass); gl.depthMask(true); this.blend(false); }
    // lights on the wing tips and the tail, and the fire behind Concorde
    const pos: number[] = [], shine: number[] = [], put = (i: number, own: V3, size: number, c: V3, k: number) => { const w = this.where(i, s); if (w.wood > 0.3 || k <= 0) return; const v = add(qrot(view.q, add(w.p, qrot(w.q, mul(own, w.size)))), view.p); if (v[2] > -0.5) return; pos.push(v[0], v[1], v[2] * 0.999, size * Math.min(1, w.size * 4.4)); shine.push(c[0] * k, c[1] * k, c[2] * k, 0); };
    const blink = Math.pow(Math.max(0, Math.sin(this.clock * 3.1)), 24);
    put(JUMBO, [-30.6, 4, 15.5], 0.42, [1, 0.12, 0.05], 0.7); put(JUMBO, [30.6, 4, 15.5], 0.42, [0.1, 1, 0.35], 0.6); put(JUMBO, [0, 6.4, -8], 0.8, [1, 0.15, 0.08], blink); put(CONCORDE, [0, 1.9, 6], 0.8, [1, 0.15, 0.08], blink * 0.8);
    const there = (at: V3, size: number, c: V3, k: number) => { if (k <= 0.01) return; const v = add(qrot(view.q, at), view.p); if (v[2] > -1) return; pos.push(v[0], v[1], v[2], size); shine.push(c[0] * k, c[1] * k, c[2] * k, 0); };
    if (s > 2.2 && s < 3.6) { const k = 1 - smooth(3.4, 3.58, s); there([4, 40, 9], 1.7, [1, 0.12, 0.06], k * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(this.clock * 1.6), 3))); there([-4, 31, 9], 1.2, [1, 0.12, 0.06], 0.7 * k); there([0, 8, PANE - 6], 26, [0.55, 0.30, 0.13], 0.42 * k * smooth(-30, -80, eye[2])); }
    const heat = smooth(1.8, 2.0, s) * (1 - smooth(2.5, 2.72, s)); for (const x of [-6.35, -4.35, 4.35, 6.35]) for (let k = 0; k < 8; k++) put(CONCORDE, [x, -2, 20.6 + k * 1.1], 0.36 - 0.03 * k, [1, 0.46 + 0.02 * k, 0.16 + 0.05 * k], heat * (0.52 - 0.062 * k));
    gl.depthMask(false); this.lay(P, pos, shine); gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);

    const frame = closing ? smooth(3.8, END, s) : 1 - smooth(0.12, 0.5, s);
    this.mat(box, closing, frame);
    const night = smooth(1.05, 1.3, s) * (1 - smooth(3.2, 3.5, s));
    this.strip(s, mix3(L.paper, INK, night), closing ? frame : 0);
  }
  /** How far we have flown on the clock alone. */
  private gone = 0;
  /** The water in the glass shakes when something goes by. */
  private shake(s: number) { const near = (a: number, w: number) => Math.exp(-(((s - a) / w) ** 2)); return 0.04 + 0.45 * near(1.02, 0.12) + 1.0 * near(1.30, 0.14) + 0.8 * near(3.5, 0.14); }
}

// The page of the National Parks coasters. All four lean on the step of a porch over Zion's valley before sunrise, and a mug
// of coffee stands above them on a spare one. Zion's coaster comes up, its wood gives way to the valley it shows, and one flies through its ring; there the next one is waiting. So it
// goes on through a whole day: the Grand Canyon at noon, Yosemite at night, Old Faithful in the morning. And out of its steam comes
// that of the mug, which is still warm.

import { draw, mesh, type Mesh } from './gl';
import * as S from './parks-shaders';
import { BEDS, CAMP, canyon, colorado, GEYSER, virgin, yellowstone, yosemite, zion, type Park } from './parks-build';
import { noises, seen, Stand, type Cam, type Light } from './kit';
import type { BoardFiles } from './kit-files';
import { FULL_VS, MAT_FS } from './kit-shaders';
import { add, clamp, cross, dot, euler, mix, mix3, mixPose, mul, norm, poseMatrix, qconj, qmul, qrot, smooth, type Pose, type V3 } from './math';
import { hex } from './hex';
import type { Input, Turn } from './stage-engine';
import { Solid } from './solid';
import { glide } from './tracks';

const INK = hex('#0d1424');
/** On the porch we stand here, in inches, and look down by so many degrees. */
const EYE: V3 = [0, 7.5, 18.3], TILT = 16.4;
const R = 1.75, THICK = 0.25, END = 4.62;
const [ZION, CANYON, YOSEMITE, YELLOWSTONE] = [0, 1, 2, 3];
const deg = Math.PI / 180;

/** The sky, the light and the air of each hour. */
type Hour = { sun: V3; col: V3; low: V3; mid: V3; high: V3; haze: V3; amb: V3; bounce: V3; mist: V3; far: number; cloud: number; stars: number; pine: V3; leaf: V3; bias: [number, number]; near: number };
const HOURS: Hour[] = [
  { sun: norm([0.66, 0.36, -0.60]), col: [2.75, 1.50, 0.66], low: hex('#ffdcae'), mid: hex('#f7bfae'), high: hex('#74a6d2'), haze: hex('#efc6bf'), amb: hex('#a3a9e0'), bounce: hex('#94606a'), mist: [46, 0.34, 1.06], far: 7600, cloud: 0.9, stars: 0, pine: hex('#3b6138'), leaf: hex('#93a63a'), bias: [6, 5], near: 4 },
  { sun: norm([-0.52, 0.66, 0.50]), col: [1.72, 1.58, 1.30], low: hex('#dbe9ea'), mid: hex('#9fcbe2'), high: hex('#2f7dbb'), haze: hex('#cfe2e6'), amb: hex('#8fb0d8'), bounce: hex('#a4664a'), mist: [100, 0, 1], far: 21000, cloud: 1, stars: 0, pine: hex('#2f4a2a'), leaf: hex('#4e6b30'), bias: [26, 20], near: 10 },
  { sun: norm([-0.84, 0.46, 0.34]), col: [0.36, 0.46, 0.70], low: hex('#31508c'), mid: hex('#1a2f63'), high: hex('#070f2b'), haze: hex('#2c4a86'), amb: hex('#22366a'), bounce: hex('#121c3e'), mist: [26, 0.62, 0.62], far: 5200, cloud: 0, stars: 1, pine: hex('#1f3f3a'), leaf: hex('#33502f'), bias: [5, 4], near: 0.6 },
  { sun: norm([-0.74, 0.30, -0.36]), col: [2.35, 1.36, 0.62], low: hex('#ffdba6'), mid: hex('#f2c4a4'), high: hex('#5f9dba'), haze: hex('#f6d3ae'), amb: hex('#7f93bd'), bounce: hex('#7a5a5c'), mist: [5, 0.34, 1.0], far: 1900, cloud: 0.8, stars: 0, pine: hex('#24402f'), leaf: hex('#5d7431'), bias: [0.5, 0.4], near: 0.6 },
];
/** The way through each park: when, where, and which way one looks (round to the right, up, and over to the side), in degrees. */
type Way = [when: number, eye: V3, look: V3, rest?: boolean][];
const on = (river: (z: number) => number, z: number, y: number, k = 0.8): V3 => [river(z) * k, y, z];
const WAYS: Way[] = [
  [[0, [0, 300, 0], [0, -TILT, 0], true], [0.62, [0, 300, 0], [0, -2.5, 0]], [1.0, [0, 292, -60], [0, -2.5, 0]], [1.30, on(virgin, -640, 150), [5, -1, -5]], [1.64, on(virgin, -1300, 84), [-4, 2, 5]], [2.04, on(virgin, -2150, 120), [0, 3, 0]]],
  [[1.70, [90, 1290, 1050], [-3, -17, 0]], [2.04, [60, 1130, 420], [-2, -15, 0]], [2.42, on(colorado, -1300, 640), [6, -6, 7]], [2.86, on(colorado, -3300, 560), [-3, 0, -4]]],
  [[2.52, [-4, 46, 60], [1, 8, 0]], [2.86, [0, 26, 22], [1, 8, 0]], [3.22, [6.5, 2.6, -42], [7, 11, 0], true], [3.70, [6, 2.4, -44], [0, 25, 0]]],
  [[3.36, [-8, 7, 26], [2, 7, 0]], [3.70, [-6, 5.4, 6], [3, 8, 0]], [4.10, [-1, 6, -36], [5, 17, 0]], [4.34, [3, 17, -62], [6, 28, 0]]],
];
/** When each coaster comes, stands before you, and is flown through. */
const DOORS: { come: number; there: number; go: number; gone: number; open: [number, number]; cut: V3 }[] = [
  { come: 0, there: 0.62, go: 1.0, gone: 1.27, open: [0.62, 0.98], cut: [0, 0, 0] },
  { come: 1.46, there: 1.74, go: 1.78, gone: 2.04, open: [1.50, 1.84], cut: [0.774, 0.181, 0.63] },
  { come: 2.28, there: 2.56, go: 2.60, gone: 2.86, open: [2.32, 2.66], cut: [1.112, 0.086, 0.975] },
  { come: 3.12, there: 3.40, go: 3.44, gone: 3.70, open: [3.16, 3.50], cut: [0.824, -0.114, 0.71] },
];
const FULL = 4.34; // the steam hides everything, and the porch is there again

// ---- the porch, in inches: the table top is y = 0, and we stand at EYE
/** The step they lean on: how high it is, and where it begins. */
const STEP = 2.9, NOSE = -0.95;
const MUG: V3 = [1.75, STEP + THICK, -4.3], CUP = 1.52;
const lean = (x: number, z: number, roll: number, turn: number): Pose => { const back = 17 * deg; return { p: [x, R * Math.cos(back) + THICK * Math.sin(back), z - R * Math.sin(back)], q: qmul(euler(0, turn * deg, 0), qmul(euler(-back, 0, 0), euler(0, 0, roll * deg))) }; };
/** Where each leans. They lie over each other as in the shop's photographs, so nothing shows that those don't. */
const PLACES: Pose[] = [lean(2.90, 1.13, 2, -2), lean(0.98, 0.82, -3, 0), lean(-2.90, 0.20, 2.5, 1), lean(-0.95, 0.51, -1.5, 0)], ROW = [YOSEMITE, YELLOWSTONE, CANYON, ZION];
/** The spare one, under the mug. */
const SPARE: Pose = { p: MUG, q: qmul(euler(-90 * deg, 0, 0), euler(0, 0, 200 * deg)) };
const DAWN: Light = { key: [0, 0, 0], keyCol: [1.18, 0.74, 0.42], hi: [0.44, 0.40, 0.44], lo: [0.26, 0.20, 0.19] };
/** The light each coaster is seen in when it comes up. */
const LIT: Light[] = [DAWN, { ...DAWN, keyCol: [0.52, 0.34, 0.20], hi: [0.60, 0.53, 0.52], lo: [0.44, 0.35, 0.33] }, { ...DAWN, keyCol: [0.60, 0.55, 0.46], hi: [0.56, 0.58, 0.62], lo: [0.44, 0.38, 0.34] }, { ...DAWN, keyCol: [0.22, 0.27, 0.42], hi: [0.20, 0.25, 0.40], lo: [0.12, 0.15, 0.25] }];

const after = (a: Pose, b: Pose): Pose => ({ p: add(qrot(a.q, b.p), a.p), q: qmul(a.q, b.q) });
/** From the world to a camera that looks `yaw` round to the right, `pitch` up, and leans `roll` (degrees). */
const looking = (eye: V3, [yaw, pitch, roll]: V3): Pose => { const q = qmul(euler(0, 0, -roll * deg), qmul(euler(-pitch * deg, 0, 0), euler(0, yaw * deg, 0))); return { p: mul(qrot(q, eye), -1), q }; };

type Ready = { land: Mesh; trees: Mesh; shade: WebGLTexture; from: Float32Array };

export class ParksScene extends Stand {
  private parks: (Ready | undefined)[] = [];
  private disc!: Mesh; private rims!: Mesh; private table!: Mesh; private mug!: Mesh;
  /** The story goes no further than this until the other three parks are built. */
  until = 1.34;

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<ParksScene> {
    const scene = new ParksScene(gl);
    scene.make('sky', FULL_VS, S.SKY_FS); scene.make('land', S.LAND_VS, S.LAND_FS); scene.make('dark', S.LAND_VS, S.DARK_FS); scene.make('tree', S.TREE_VS, S.TREE_FS); scene.make('treedark', S.TREE_VS, S.TREE_DARK_FS);
    scene.make('jet', S.JET_VS, S.JET_FS); scene.make('puff', S.PUFF_VS, S.PUFF_FS); scene.make('disc', S.DISC_VS, S.DISC_FS); scene.make('eye', S.DISC_VS, S.EYE_FS);
    scene.make('porch', S.PORCH_VS, S.PORCH_FS); scene.make('steam', FULL_VS, S.STEAM_FS); scene.make('mat', FULL_VS, MAT_FS);
    scene.tex.noise = noises(gl);
    await turn();
    scene.things();
    await turn();
    await scene.ready(files, turn);
    scene.parks[ZION] = scene.raise(zion(), HOURS[ZION]);
    await turn();
    return scene;
  }
  async more(turn: Turn) {
    for (const [i, build] of [[CANYON, canyon], [YOSEMITE, yosemite], [YELLOWSTONE, yellowstone]] as const) {
      await turn();
      const park = build();
      await turn();
      if (this.over) return;
      this.parks[i] = this.raise(park, HOURS[i]);
    }
    this.until = 99;
  }

  /** The table, the mug, and what makes a coaster round. */
  private things() {
    const gl = this.gl, top = new Solid(), mug = new Solid(), rim = new Solid(), n = 72;
    top.quad([-30, 0, 20], [30, 0, 20], [30, 0, NOSE - 0.3], [-30, 0, NOSE - 0.3], [1, 1, 1, 1], [0, 1, 0]);
    // the step: its riser, and the board on top, which stands out a little and has its edge broken
    const e = 0.07; top.quad([-30, 0, NOSE - 0.3], [30, 0, NOSE - 0.3], [30, STEP - 0.8, NOSE - 0.3], [-30, STEP - 0.8, NOSE - 0.3], [1, 1, 1, 1], [0, 0, 1]); top.quad([-30, STEP - 0.8, NOSE], [30, STEP - 0.8, NOSE], [30, STEP - e, NOSE], [-30, STEP - e, NOSE], [1, 1, 1, 1], [0, 0, 1]);
    top.quad([-30, STEP - e, NOSE], [30, STEP - e, NOSE], [30, STEP, NOSE - e], [-30, STEP, NOSE - e], [1, 1, 1, 1], norm([0, 1, 1])); top.quad([-30, STEP, NOSE - e], [30, STEP, NOSE - e], [30, STEP, -8.6], [-30, STEP, -8.6], [1, 1, 1, 1], [0, 1, 0]);
    const blue: [number, number, number, number] = [0.030, 0.085, 0.13, 2], lip: [number, number, number, number] = [0.012, 0.018, 0.026, 3];
    mug.lathe(MUG, [[CUP - 0.10, 0], [CUP - 0.02, 0.06], [CUP, 0.16], [CUP, 3.02]], blue, 56).lathe(MUG, [[CUP, 3.02], [CUP + 0.055, 3.06], [CUP + 0.055, 3.13], [CUP, 3.17], [CUP - 0.07, 3.14], [CUP - 0.07, 3.02]], lip, 56);
    mug.skin(56, 1, (i, j) => { const a = (i / 56) * Math.PI * 2, r = (CUP - 0.07) * (1 - j); return [MUG[0] + r * Math.cos(a), MUG[1] + 2.72, MUG[2] - r * Math.sin(a)]; }, [0.030, 0.012, 0.005, 4], 1);
    mug.skin(56, 1, (i, j) => { const a = (i / 56) * Math.PI * 2, r = CUP - 0.07; return [MUG[0] + r * Math.cos(a), MUG[1] + 3.02 - 0.3 * j, MUG[2] - r * Math.sin(a)]; }, [0.62, 0.62, 0.58, 3], 1);
    // the handle: a band bent into an ear, turned a little towards us
    mug.skin(26, 10, (i, j) => {
      const t = i / 26, a = mix(-0.5, 0.5, t) * Math.PI * 1.06, x = CUP - 0.06 + 0.92 * Math.cos(a) * 1.02, y = 1.72 + 0.98 * Math.sin(a), b = (j / 10) * Math.PI * 2, u = 0.10 * Math.cos(b), w = 0.21 * Math.sin(b), c = -0.62;
      const px = x + u * Math.cos(a), py = y + u * Math.sin(a);
      return [MUG[0] + px * Math.cos(c) + w * Math.sin(c), MUG[1] + py, MUG[2] - px * Math.sin(c) + w * Math.cos(c)];
    }, blue, 1);
    // a coaster's rim, with its edges broken; its back; and, inside, the wall of the hole
    const ring = (r: number, z: number) => (i: number): V3 => [r * Math.cos((i / n) * Math.PI * 2), r * Math.sin((i / n) * Math.PI * 2), z], wood: [number, number, number, number] = [0.44, 0.255, 0.125, 0], b = 0.035;
    rim.skin(n, 3, (i, j) => ring([R - b, R, R, R - b][j], [0, -b, -THICK + b, -THICK][j])(i), wood, -1);
    rim.skin(n, 1, (i, j) => ring([R - b, R * 0.76][j], -THICK)(i), wood, -1);
    this.rims = rim.mesh(gl);
    this.table = top.mesh(gl); this.mug = mug.mesh(gl);
    const wall = new Solid();
    wall.skin(n, 1, (i, j) => ring(R * 0.762, [-0.004, -THICK][j])(i), [0.26, 0.145, 0.070, 0], 1); this.wall = wall.mesh(gl);
    this.disc = mesh(gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])]], new Uint16Array([0, 1, 2, 1, 3, 2]));
  }
  private wall!: Mesh;

  /** Puts a park on the chip, with the shadows its sun throws, which are drawn once. */
  private raise({ land, trees, box }: Park, { sun }: Hour): Ready {
    const gl = this.gl, ground = land.mesh(gl), at: number[] = [], look: number[] = [];
    trees.sort((a, b) => a[2] - b[2]);
    for (const [x, y, z, high, sort, seed, tone] of trees) { at.push(x, y, z, high); look.push(sort, seed, tone, 0); }
    const wood = mesh(gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])], [1, 4, new Float32Array(at), 1], [2, 4, new Float32Array(look), 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), trees.length);
    const v = norm(add([0, 0, -1], mul(sun, sun[2]))), u = cross(v, sun), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let k = 0; k < 8; k++) { const p: V3 = [box[k & 1][0], box[(k >> 1) & 1][1], box[k >> 2][2]]; [u, v, sun].forEach((d, i) => { const t = dot(p, d); lo[i] = Math.min(lo[i], t); hi[i] = Math.max(hi[i], t); }); }
    const M = new Float32Array([u[0], v[0], sun[0], 0, u[1], v[1], sun[1], 0, u[2], v[2], sun[2], 0, 0, 0, 0, 1]), P = new Float32Array(16), from = new Float32Array(16), W = 1024, H = 2048;
    [0, 1, 2].forEach((i) => { const s = i === 2 ? -1 : 1; P[i * 5] = (2 * s) / (hi[i] - lo[i]); P[12 + i] = (-s * (hi[i] + lo[i])) / (hi[i] - lo[i]); }); P[15] = 1;
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let t = 0; for (let k = 0; k < 4; k++) t += P[k * 4 + r] * M[c * 4 + k]; from[c * 4 + r] = t; }
    const shade = gl.createTexture() as WebGLTexture, fb = gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shade); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT16, W, H, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [k, t] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, t);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shade, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT);
    const a = this.use('dark'); a.m4('uP', P); a.m4('uM', M); draw(gl, ground);
    const b = this.use('treedark'); b.m4('uP', P); b.m4('uM', M); b.v3('uFacing', mul(sun, 1e6)); draw(gl, wood);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.disable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
    return { land: ground, trees: wood, shade, from };
  }

  // ------------------------------------------------------------ the parks

  private way(i: number, s: number): { eye: V3; look: V3 } {
    const w = WAYS[i], at = w.map((k) => k[0]), rest = w.map((k) => !!k[3]);
    return { eye: glide(at, w.map((k) => k[1]), rest, s), look: glide(at, w.map((k) => k[2]), rest, s) };
  }

  private park(i: number, s: number, cam: Cam, input: Input) {
    const gl = this.gl, L = this.layout, got = this.parks[i], H = HOURS[i], T = this.clock;
    if (!got) return;
    const { eye, look } = this.way(i, s), much = i === ZION ? smooth(0.1, 0.6, s) : 1, view = looking(eye, [look[0] - (Math.sin(input.yaw) * 9 + input.tiltY * 8) * much, look[1] + (input.pitch + input.tiltX) * 7 * much, look[2]]);
    const P = this.lens(cam, H.near, 40000), M = poseMatrix(view, new Float32Array(16)), out = qconj(view.q), ax = [qrot(out, [1, 0, 0]), qrot(out, [0, 1, 0]), qrot(out, [0, 0, 1])], turn = [0, 1, 2].flatMap((r) => ax.map((a) => a[r]));
    const fire = i === YOSEMITE ? [CAMP[0], CAMP[1] + 0.7, CAMP[2] + 0.4, 5.5] : [0, 0, 0, 0];
    const set = (name: string) => {
      const u = this.use(name);
      u.tex('uNoise', 0, this.tex.noise); u.tex('uShade', 1, got.shade); u.m4('uP', P); u.m4('uM', M); u.m4('uFrom', got.from); u.v2('uCell', 1 / 1024, 1 / 2048); u.v2('uBias', H.bias[0], H.bias[1]);
      u.v3('uEye', eye); u.v3('uSun', H.sun); u.v3('uSunCol', H.col); u.v3('uLow', H.low); u.v3('uMid', H.mid); u.v3('uHigh', H.high); u.v3('uHaze', H.haze); u.v3('uAmb', H.amb); u.v3('uBounce', H.bounce); u.v3('uMist', H.mist);
      u.v1('uTime', T); u.v1('uFar', H.far); u.v1('uCloud', H.cloud); u.v1('uStars', H.stars); u.v4('uFire', fire);
      return u;
    };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    set('land'); draw(gl, got.land);
    const t = set('tree'); t.v3('uFacing', eye); t.v3('uPine', H.pine); t.v3('uLeaf', H.leaf);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); draw(gl, got.trees); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    const u = set('sky'); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v3('uCam', [cam.f, cam.x, cam.y]); u.m3('uTurn', turn); draw(gl, this.quad);
    if (i === YOSEMITE) {
      // the climbers' lamps, the one in the tent, and sparks from the fire
      const pos: number[] = [], shine: number[] = [], put = (p: V3, size: number, c: V3, k: number) => { const q = seen(view, p); if (q[2] > -1) return; pos.push(q[0], q[1], q[2] * 0.995, size); shine.push(c[0] * k, c[1] * k, c[2] * k, 0); };
      BEDS.forEach((p, k) => { const b = 0.8 + 0.2 * Math.sin(T * (0.7 + k * 0.2) + k * 2); put(p, 34, [1, 0.62, 0.26], 0.30 * b); put(p, 9, [1, 0.86, 0.6], 1.0 * b); });
      put(add(CAMP, [0, 0.9, 2.2]), 6.5, [1, 0.45, 0.14], 0.22);
      gl.depthMask(false); this.lay(P, pos, shine); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
    }
    if (i === YELLOWSTONE) this.geyser(set, P, view, s, H.sun);
    gl.disable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
  }

  /** Old Faithful: the column of water, and the steam that drifts off it. */
  private geyser(set: (name: string) => ReturnType<Stand['use']>, P: Float32Array, view: Pose, s: number, sun: V3) {
    const gl = this.gl, T = this.clock, up = 0.16 + 0.84 * smooth(3.40, 3.86, s), high = 47 * up * (0.96 + 0.04 * Math.sin(T * 1.7)), side = qrot(view.q, sun);
    const all: [z: number, at: number[], look: number[]][] = [], N = 84;
    for (let k = 0; k < N; k++) {
      const a = (k * 0.61803 + 0.17) % 1, b = (k * 0.75488) % 1, c = (k * 0.56984) % 1, age = (T * (0.050 + 0.02 * b) + a) % 1, low = k % 6 === 0;
      const y = low ? 1 + 9 * age * up : high * (0.42 + 0.72 * Math.pow(age, 0.62)) + 8 * age, r = (low ? 1.6 + 3.4 * age : 1.5 + 8.8 * Math.pow(age, 0.8)) * (0.55 + 0.45 * up), out = (low ? 4 : 1.3) + r * 0.75;
      const p = seen(view, [GEYSER[0] + (b - 0.5) * 2 * out + 17 * age * age, GEYSER[1] + y, GEYSER[2] + (c - 0.5) * 2 * out]), near = smooth(-6, -26, p[2]);
      if (p[2] > -4) continue;
      all.push([p[2], [...p, r], [b, age, smooth(0, 0.10, age) * (1 - smooth(0.62, 1, age)) * near, 0]]);
    }
    all.sort((p, q) => p[0] - q[0]);
    this.blend(true); gl.depthMask(false);
    const puffs = (list: typeof all) => {
      if (!list.length) return;
      const u = set('puff'); u.v3('uSide', side);
      [1, 2].forEach((n) => { gl.bindBuffer(gl.ARRAY_BUFFER, this.marks.buffers[n]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(list.flatMap((q) => q[n] as number[]))); });
      draw(gl, this.marks, list.length);
    };
    const mid = seen(view, GEYSER)[2];
    puffs(all.filter((q) => q[0] <= mid));
    const j = set('jet'); j.v3('uFoot', GEYSER); j.v2('uSize', 7, high * 1.12); j.v1('uMuch', 1); draw(gl, this.disc);
    puffs(all.filter((q) => q[0] > mid));
    gl.depthMask(true); this.blend(false);
  }

  // ------------------------------------------------------------ the coasters and the porch

  /** Yosemite's comes last: at first there is hardly anything to see of it under the mug. */
  private faceOf(i: number) { return [this.tex.face, this.tex.canyon, this.tex.yosemite ?? this.tex.canyon, this.tex.yellowstone][i]; }

  private coaster(i: number, cam: Cam, pose: Pose, light: Light, open: number, tint: V3 = [1, 1, 1], over: V3 = [0, 0, 0]) {
    const gl = this.gl, P = this.lens(cam, 0.3, 400), M = poseMatrix(pose, new Float32Array(16)), I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    const e = this.use('porch'); e.m4('uP', P); e.m4('uM', M); e.m4('uIn', I); e.light(light); e.tex('uNoise', 0, this.tex.noise); e.v3('uToSun', [0, 1, 0]); e.v4('uMug', [99, 0, 99, 0]); gl.uniform4fv(this.progs.porch.u.uDiscs, new Float32Array(16));
    draw(gl, this.rims); if (open > 0.02) draw(gl, this.wall);
    const u = this.use('disc'); u.m4('uP', P); u.m4('uM', M); u.light(light); u.v1('uR', R); u.tex('uFace', 0, this.faceOf(i)); u.v1('uGrain', 1.15); u.v1('uCoat', 0.45); u.v3('uTint', tint); u.v1('uOpen', open); u.v3('uCut', DOORS[i].cut); u.v3('uOver', over);
    this.blend(true); draw(gl, this.disc); this.blend(false); gl.disable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
  }

  /** What is to be seen through a coaster: only there does what follows get drawn. */
  private through(i: number, cam: Cam, pose: Pose, open: number, then: () => void) {
    const gl = this.gl, L = this.layout, dpr = this.dpr, px: [number, number][] = [];
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, v = seen(pose, [R * 0.80 * Math.cos(a), R * 0.80 * Math.sin(a), 0]); if (v[2] > -0.2) { px.push([0, 0], [L.w, L.h]); break; } px.push([cam.x + (cam.f * v[0]) / -v[2], cam.y - (cam.f * v[1]) / -v[2]]); }
    const x0 = Math.max(0, Math.floor(Math.min(...px.map((p) => p[0])))), x1 = Math.min(L.w, Math.ceil(Math.max(...px.map((p) => p[0])))), y0 = Math.max(0, Math.floor(Math.min(...px.map((p) => p[1])))), y1 = Math.min(L.h, Math.ceil(Math.max(...px.map((p) => p[1]))));
    if (x1 <= x0 || y1 <= y0) return;
    gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.round(x0 * dpr), Math.round((L.h - y1) * dpr), Math.round((x1 - x0) * dpr), Math.round((y1 - y0) * dpr));
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearDepth(0); gl.clear(gl.DEPTH_BUFFER_BIT); gl.clearDepth(1);
    const u = this.use('eye'), P = this.lens(cam, 0.3, 400);
    // it lies as far off as anything can, so that whatever follows is before it
    P[2] = 0; P[6] = 0; P[10] = -1; P[14] = 0;
    u.m4('uP', P); u.m4('uM', poseMatrix(pose, new Float32Array(16))); u.v1('uR', R); u.v1('uOpen', open); u.v3('uCut', DOORS[i].cut);
    gl.colorMask(false, false, false, false); gl.depthFunc(gl.ALWAYS); draw(gl, this.disc); gl.colorMask(true, true, true, true);
    // and it is clearly before it: at the same depth, a phone's rounding decides anew in every picture which of the two is seen, and the sky flickers
    gl.depthRange(0, 0.9999); then(); gl.depthRange(0, 1);
    gl.disable(gl.SCISSOR_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
  }

  /** The table with the mug and whatever coasters lie on it, from a camera placed like `view`. */
  private porch(cam: Cam, view: Pose, held: number, input: Input) {
    const gl = this.gl, P = this.lens(cam, 0.3, 400), M = poseMatrix(view, new Float32Array(16)), I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), sun = HOURS[ZION].sun, light = this.dawn(view);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    const u = this.use('porch'); u.m4('uP', P); u.m4('uM', M); u.m4('uIn', I); u.light(light); u.tex('uNoise', 0, this.tex.noise); u.v3('uToSun', sun); u.v4('uMug', [...MUG, CUP]);
    gl.uniform4fv(this.progs.porch.u.uDiscs, new Float32Array(ROW.flatMap((i) => [...PLACES[i].p, i === ZION ? 1 - held : 1])));
    draw(gl, this.table); draw(gl, this.mug);
    gl.disable(gl.DEPTH_TEST);
    const shade: Light = { ...light, hi: [1.0, 0.84, 0.70], lo: [0.80, 0.62, 0.49] };
    this.coaster(ZION, cam, after(view, SPARE), shade, 0, [1, 1, 1], [0, 0, CUP / R]);
    ROW.forEach((i, k) => {
      if (held && i === ZION) return;
      // the next one lies over it, and keeps a little of the light from it
      const me = this.turned(i, input), next = ROW[k + 1], q = next === undefined || (held && next === ZION) ? null : qrot(qconj(me.q), add(PLACES[next].p, mul(me.p, -1)));
      this.coaster(i, cam, after(view, me), shade, 0, [1, 1, 1], q ? [q[0] / R, q[1] / R, 1] : undefined);
    });
  }
  /** A coaster on the table; Zion's, in front, turns with a finger. */
  private turned(i: number, input: Input): Pose {
    const at = PLACES[i];
    return i === ZION ? { p: at.p, q: qmul(at.q, euler(0, clamp(Math.sin(input.yaw) * 0.30 + input.tiltY * 0.2, -0.32, 0.32), 0)) } : at;
  }
  /** We stand up from the table and step to its far side, looking at the valley as before. */
  private stood(s: number): Pose {
    const go = smooth(0.12, 1.02, s), { look } = this.way(ZION, s);
    return looking([0, EYE[1] + 5 * go, EYE[2] - 27 * go], look);
  }
  private dawn(view: Pose): Light { return { ...DAWN, key: mul(qrot(view.q, HOURS[ZION].sun), 400) }; }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl;
    this.clock += dt;
    const closing = s >= FULL, wide = L.last.w < L.w, box = closing ? this.lastBox() : L.photo, photoCam = this.photoCam(box), roomCam = this.roomCam(), room = L.room;
    const near = closing ? 0 : smooth(0.06, 0.74, s), cam = Stand.between(photoCam, roomCam, near), far: Cam = { f: wide ? L.h * 0.98 : L.w * 1.36, x: L.w / 2, y: room.y + room.h * 0.5 };
    this.begin();

    // ---- which park we are in, and which coaster is on its way
    const at = closing ? ZION : s >= DOORS[3].gone ? YELLOWSTONE : s >= DOORS[2].gone ? YOSEMITE : s >= DOORS[1].gone ? CANYON : ZION, next = closing ? -1 : DOORS.findIndex((d) => s > d.come && s < d.gone);
    this.park(at, closing ? 0 : s, closing || at !== ZION ? (closing ? photoCam : far) : Stand.between(photoCam, far, near), input);
    if (closing || s < 1.02) {
      const view = this.stood(closing ? 0 : s);
      this.porch(cam, view, closing || s <= 0.02 ? 0 : 1, input);
    }

    // ---- the coaster
    if (next >= 0) {
      const d = DOORS[next], here = smooth(d.come, d.there, s), pass = clamp((s - d.go) / (d.gone - d.go)), size = Math.min(room.w, room.h) * 0.93, mid = { x: room.x + room.w / 2, y: room.y + room.h * 0.5 };
      const hole = size * 0.5 * 0.75, corner = Math.max(...[[0, 0], [L.w, 0], [0, L.h], [L.w, L.h]].map(([x, y]) => Math.hypot(x - mid.x, y - mid.y))), grow = Math.exp(Math.log((corner * 1.10) / hole) * (pass * pass * (1.6 - 0.6 * pass))), still = 1 - smooth(0, 0.4, pass);
      let pose = this.hang(cam, { x: mid.x - size / 2, y: mid.y - size / 2, w: size, h: size }, grow, 0, undefined, 0);
      pose = { p: pose.p, q: qmul(euler((input.pitch + input.tiltX) * 0.5 * still + 0.02 * Math.sin(this.clock * 0.8) * still, (clamp(Math.sin(input.yaw) * 0.6 + input.tiltY * 0.3, -0.6, 0.6) + 0.03 * Math.sin(this.clock * 0.6)) * still, 0), pose.q) };
      if (next === ZION) { const m = mixPose(after(this.stood(s), this.turned(ZION, input)), pose, here); pose = { q: m.q, p: add(m.p, [0, 0.5 * Math.sin(Math.PI * here), 0]) }; }
      else { const w = 1 - here, k = next === CANYON ? 1 : next === YOSEMITE ? -1 : 1; pose = { p: add(pose.p, [k * 1.5 * w * w, -11 * w * w, -4 * w]), q: qmul(euler(-1.25 * w, k * 0.9 * w, k * 0.5 * w), pose.q) }; }
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const open = smooth(d.open[0], d.open[1], s), view = looking([0, 0, 0], this.way(ZION, s).look), light = next === ZION ? this.dawn(view) : { ...LIT[next], key: [-5, 9, 7] as V3 };
      if (next !== ZION && open > 0.001) this.through(next, cam, pose, open, () => this.park(next, s, far, input));
      this.coaster(next, cam, pose, next === ZION ? { ...light, key: mix3(light.key, [90, 160, 200], here), hi: mix3([1.0, 0.84, 0.70], [0.56, 0.50, 0.48], here), lo: mix3([0.80, 0.62, 0.49], [0.38, 0.30, 0.28], here) } : light, open);
    }

    // ---- steam, and the paper at the sides
    const all = closing ? 1 - smooth(FULL, END - 0.02, s) : smooth(4.08, FULL, s), cup = closing ? 1 : 1 - smooth(0.02, 0.4, s);
    if (all > 0 || cup > 0) {
      const top = seen(looking(EYE, [0, -TILT, 0]), add(MUG, [0, 3.0, 0])), f = cam.f / -top[2], u = this.use('steam');
      u.tex('uNoise', 0, this.tex.noise); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v1('uTime', this.clock); u.v3('uAt', [cam.x + top[0] * f, cam.y - top[1] * f, f * 3.4]); u.v3('uLit', hex('#fff3e2')); u.v3('uDim', hex('#f0cdb0')); u.v1('uAll', all); u.v1('uCup', cup);
      this.blend(true); draw(gl, this.quad); this.blend(false);
    }
    const frame = closing ? smooth(FULL + 0.02, END, s) : 1 - smooth(0.10, 0.55, s);
    this.mat(box, closing, frame);
    const night = smooth(2.62, 2.80, s) * (1 - smooth(3.48, 3.64, s));
    this.strip(s, mix3(L.paper, INK, night), closing ? frame : 0);
  }
}

// The page of the Walden plaque. Morning: the plaque stands on the seat of a plain chair, and the shadow of two pines moves over the
// wall. Haze comes up out of the pale wood and leaves its eleven little pines standing; they get their needles, and we walk down
// between them to a pond, where the same chair stands and looks at the water. A trunk passes close by, and past it it is afternoon
// and there are two; another, and it is night, with three round a fire and a lamp in the cabin. "I had three chairs in my house;
// one for solitude, two for friendship, three for society." The last trunk has the room behind it, and the one chair.

import { draw, mesh, texture, type Mesh } from './gl';
import * as S from './walden-shaders';
import { noises, seen, Stand, type Cam } from './kit';
import type { BoardFiles } from './kit-files';
import { FULL_VS, MAT_FS } from './kit-shaders';
import { book, cabin, chair, hearth, rod, stump, tuft } from './walden-build';
import { add, axis, clamp, lookAt, mix, mix3, mul, norm, poseMatrix, qconj, qmul, qrot, smooth, sub, type Pose, type V3 } from './math';
import { hex } from './hex';
import type { Input, Turn } from './stage-engine';
import { Solid } from './solid';
import { glide } from './tracks';

const deg = Math.PI / 180, PI = Math.PI, END = 4.05, NIGHT = hex('#0f1216'), BARK = hex('#5a4333');
type View = [when: number, eye: V3, at: V3, rest?: boolean][];
/** The plaque leans against the back of the chair; boards.py has the same numbers, and the same camera. */
const LEAN = 12 * deg, PLACE: Pose = { p: [0, 4 * Math.cos(LEAN) + 0.05, -5.35 - 4 * Math.sin(LEAN)], q: axis([1, 0, 0], -LEAN) };
const EYE: V3 = [4.6, 10.6, 28.4], AT: V3 = [0.1, 1.9, -6.2];
const onBoard = (v: V3): V3 => qrot(qconj(PLACE.q), sub(v, PLACE.p));
/** In the woods an inch of the plaque is so many metres, and the foot of the middle pine is nought. */
const K = 24.5, FOOT: V3 = [(588.5 - 589) / 117.8, 4 - 833.4 / 117.75, 0], wood = (x: number, y: number, z: number): V3 => add(FOOT, [x / K, y / K, z / K]);
/** Into the woods, in the plaque's own inches; `wood` where metres are easier. */
const IN: View = [
  [0, onBoard(EYE), onBoard(AT), true], [0.10, onBoard(EYE), onBoard(AT), true], [0.50, [0.35, -2.05, 3.7], [0.12, -2.35, 0]], [0.70, wood(3.5, 9.5, 48), wood(4.2, 9.5, 0)], [0.92, wood(7.6, 4.2, 22), wood(8.0, 3.6, -10)],
  [1.16, wood(9.15, 1.42, -8.1), wood(8.62, 1.22, -11)], [1.52, wood(9.35, 1.28, -8.7), wood(8.72, 1.16, -11.2)], [1.86, wood(10.4, 1.26, -8.9), wood(9.8, 1.16, -11.4)],
];
const TWO: View = [[1.50, [11.3, 1.46, -11.2], [7.6, 1.12, -12.2]], [1.72, [11.0, 1.38, -11.35], [7.4, 1.08, -12.0]], [2.36, [10.5, 1.24, -11.75], [7.2, 1.02, -11.95]], [2.60, [10.4, 1.22, -12.4], [7.0, 1.02, -12.75]]];
const THREE: View = [[2.26, [6.9, 1.14, -14.2], [7.4, 1.28, -9.6]], [2.52, [7.5, 1.16, -14.0], [7.9, 1.28, -9.6]], [3.10, [8.35, 1.26, -13.5], [8.1, 1.26, -9.6]], [3.36, [8.8, 1.28, -13.4], [8.6, 1.26, -9.6]]];
const HOME: View = [[2.98, [1.6, 5.6, 7.0], [-1.9, 4.4, -6.2]], [3.26, [1.7, 5.7, 8.0], [-0.2, 4.2, -6.2]], [END, EYE, AT, true]];
/** When a trunk passes: from the right edge to the left. */
const PASS: [number, number][] = [[1.60, 1.80], [2.34, 2.54], [3.10, 3.30]];
const HAZE = [0.44, 0.66]; // the wood turns to haze, and there the woods take over

type Sky = { sun: V3; sunCol: V3; hi: V3; lo: V3; skyHi: V3; skyLo: V3; mist: number; stars: number; fire: number; lamp: number; wind: number; shore: V3 };
const DAWN: Sky = { sun: norm([0.035, 0.165, -1]), sunCol: [1.75, 1.02, 0.52], hi: [0.36, 0.38, 0.42], lo: [0.20, 0.16, 0.13], skyHi: [0.27, 0.40, 0.60], skyLo: [0.93, 0.62, 0.42], mist: 0.0088, stars: 0, fire: 0, lamp: 0.7, wind: 0.10, shore: [0.004, 0.006, 0] };
const NOON: Sky = { sun: norm([0.10, 0.62, -0.80]), sunCol: [2.05, 1.60, 1.02], hi: [0.36, 0.45, 0.58], lo: [0.17, 0.16, 0.10], skyHi: [0.115, 0.27, 0.60], skyLo: [0.62, 0.72, 0.80], mist: 0.0014, stars: 0, fire: 0, lamp: 0, wind: 0.55, shore: [0.0035, 0.010, 0] };
const DARK: Sky = { sun: norm([0.4, 0.5, 0.6]), sunCol: [0, 0, 0], hi: [0.030, 0.042, 0.072], lo: [0.012, 0.013, 0.018], skyHi: [0.006, 0.012, 0.034], skyLo: [0.060, 0.062, 0.090], mist: 0.004, stars: 1, fire: 1, lamp: 1, wind: 0.2, shore: [0.004, 0.006, 0] };
const ROOM: Sky = { ...NOON, sun: norm([-0.66, 0.52, 0.60]), sunCol: [2.05, 1.60, 1.08], hi: [0.44, 0.45, 0.46], lo: [0.31, 0.28, 0.25], mist: 0 };
/** Where the chairs stand: x, z and which way they look (0: over the water). */
const CHAIRS: [number, number, number][][] = [[[8.45, -11.2, 0.10]], [[7.5, -11.0, 0.10], [6.55, -12.1, -0.70]], [[6.72, -9.55, 1.75], [8.25, -8.25, 0.06], [9.55, -9.35, -1.60]]].map((l) => l as [number, number, number][]);
const FIRE: V3 = [8.1, 0.42, -9.75], CABIN: Pose[] = [{ p: [-9.0, 0, -5.0], q: axis([0, 1, 0], 0.5) }, { p: [4.5, 0, 1.4], q: axis([0, 1, 0], 0.62) }];

const mat = (p: V3, turn = 0, size = 1) => { const c = Math.cos(turn) * size, s = Math.sin(turn) * size; return new Float32Array([c, 0, -s, 0, 0, size, 0, 0, s, 0, c, 0, ...p, 1]); };
const times = (a: Float32Array, b: Float32Array) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const SEAT = 17 * 0.0254, stand = ([x, z, turn]: [number, number, number]) => mat([x, SEAT, z], turn + PI, 0.0254), HERE = mat([0, 0, 0]);
type Shade = { fb: WebGLFramebuffer; tex: WebGLTexture; m: Float32Array };

export class WaldenScene extends Stand {
  private chair!: Mesh; private book!: Mesh; private side!: Mesh; private stumps: Mesh[] = []; private hearth!: Mesh; private cabin!: Mesh; private grass: Mesh[] = []; private pines: { list: number[][]; mesh: Mesh }[] = []; private shades: Shade[] = []; private twig!: Mesh;

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<WaldenScene> {
    const scene = new WaldenScene(gl);
    scene.make('wall', FULL_VS, S.ROOM_FS); scene.make('land', FULL_VS, S.LAND_FS); scene.make('plaque', S.BOARD_VS, S.BOARD_FS); scene.make('haze', S.BOARD_VS, S.HAZE_FS); scene.make('fog', FULL_VS, S.FOG_FS); scene.make('thing', S.THING_VS, S.THING_FS); scene.make('cast', S.CAST_VS, S.CAST_FS);
    scene.make('pine', S.PINE_VS, S.PINE_FS); scene.make('blade', S.BLADE_VS, S.BLADE_FS); scene.make('trunk', FULL_VS, S.TRUNK_FS); scene.make('fire', S.FIRE_VS, S.FIRE_FS); scene.make('mat', FULL_VS, MAT_FS);
    scene.tex.noise = noises(gl);
    await turn(); scene.things(); await turn(); scene.woods(); await turn(); scene.light();
    await scene.ready(files, turn);
    return scene;
  }

  /** The pines are how much and how light, not a colour. */
  protected put(name: string, p: TexImageSource) { return name === 'pines' ? texture(this.gl, p, this.gl.RGBA8, this.gl.RGBA, true) : super.put(name, p); }

  private things() {
    const gl = this.gl; this.chair = chair().mesh(gl); const b = new Solid(); b.add(book(), [-2.9, 0.02, 2.0], 1.30); this.book = b.mesh(gl);
    const e = new Solid(), W = 5, H = 4, T = 0.5, c = 0.03, edge: [number, number, number, number] = [0.52, 0.375, 0.225, 12]; e.box([0, 0, -T / 2 - 0.004], [2 * W - c, 2 * H - c, T], edge); this.side = e.mesh(gl);
    this.stumps = [stump([[-0.07, 0.05, 0.6], [0.08, -0.05, 2.4]]).mesh(gl), stump([[-0.03, 0.04, 0.2]], 0.17, 0.34).mesh(gl)]; this.hearth = hearth().mesh(gl); this.cabin = cabin().mesh(gl);
    // a twig of pine beside the book
    const t = new Solid(); let seed = 17; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), stem: V3[] = [[1.6, 0.22, 4.4], [3.0, 0.35, 3.3], [4.3, 0.42, 2.0], [5.4, 0.36, 0.4]];
    rod(t, stem.map((p, i) => [p, 0.13 - 0.025 * i]), [0.155, 0.095, 0.055, 2], 7); const tufts: [V3, V3][] = [[stem[3], norm(sub(stem[3], stem[2]))], [[4.6, 0.5, 2.5], norm([0.9, 0.12, 0.35])], [[3.6, 0.45, 2.3], norm([0.1, 0.12, -1])], [[2.6, 0.45, 3.9], norm([0.7, 0.1, 0.8])]];
    for (const [p, d] of tufts) for (let i = 0; i < 46; i++) { const a = rnd() * 6.28, w = 0.10 + 0.62 * rnd(), q = norm(add(d, [w * Math.cos(a) * 0.9, w * Math.sin(a) * 0.55 + 0.04, w * Math.sin(a + 1) * 0.9])), f = add(p, mul(d, -0.9 * rnd())), l = 1.5 + 0.9 * rnd(), g = add(f, mul(q, l)); if (g[1] < 0.12) g[1] = 0.12; t.beam(f, g, 0.042, 0.042, [0.060 + 0.05 * rnd(), 0.105 + 0.06 * rnd(), 0.036, 2]); }
    this.twig = t.mesh(gl);
  }

  /** Which pines stand where, and the grass, for each hour. */
  private woods() {
    const gl = this.gl; let seed = 4; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const lists: number[][][] = [[], [], []], tree = (k: number, x: number, z: number, h: number, first = 0) => lists[k].push([x, 0, z, h, Math.floor(rnd() * 3), rnd() < 0.5 ? 1 : -1, first, rnd()]);
    for (let i = 0; i < 11; i++) tree(0, ((i - 5) * 86.92) / 117.8 * K, 0, ((51.7 + 15.05 * (i % 3)) / 117.75) * K, 1);
    for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; tree(0, 8 + s * (15 + 60 * rnd()), -11 + 9 * rnd(), 9 + 9 * rnd()); }
    tree(0, 3.0, -9.0, 13.5); tree(0, 16.8, -8.2, 15);
    for (let i = 0; i < 52; i++) { const x = 3 - 70 * Math.pow(rnd(), 1.4), near = -13.4 - 0.0035 * Math.min(x - 7, 0) ** 2; tree(1, x, near + 2.5 + (x > -8 ? 5 : 0) + 34 * rnd() * rnd(), 11 + 9 * rnd()); }
    tree(1, 3.4, -5.2, 16); tree(1, 5.8, -2.6, 14);
    for (let i = 0; i < 44; i++) { const x = 8 - 26 + 58 * rnd(), z = 1 + 36 * rnd(); if (Math.abs(x - 4.5) < 3.6 && z < 8) continue; tree(2, x, z, 12 + 8 * rnd()); }
    tree(2, 12.4, -4.6, 15); tree(2, 0.2, -4.2, 14);
    this.pines = lists.map((list) => ({ list, mesh: mesh(gl, [[0, 2, new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1])], [1, 4, new Float32Array(list.length * 4), 1], [2, 4, new Float32Array(list.length * 4), 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), list.length, true) }));
    // grass along the water's edge, and in tufts further up
    const at = (k: number) => { const all: number[] = [], bend = [0.004, 0.0035, 0.004][k]; for (let i = 0; i < 430; i++) { const x = 8 + (rnd() - 0.5) * (i < 260 ? 13 : 46), edge = -13.2 - bend * Math.min(x - 7, 0) ** 2, z = i < 330 ? edge + 1.5 * rnd() * rnd() : edge + 1 + 9 * rnd(); if (CHAIRS[k].some(([a, b]) => Math.hypot(x - a, z - b) < 0.6) || (k === 2 && Math.hypot(x - 8.1, z + 10.6) < 2.3)) continue; all.push(x, z, rnd() * 6.28, 0.20 + 0.38 * rnd() * (i < 330 ? 1.15 : 0.7)); } return all; };
    this.grass = [0, 1, 2].map((k) => tuft(gl, at(k)));
  }

  /** A picture of how far things are, taken from where the light is, for the three places and the room. */
  private light() {
    const gl = this.gl, N = 1024;
    for (let k = 0; k < 4; k++) {
      const tex = gl.createTexture() as WebGLTexture, fb = gl.createFramebuffer() as WebGLFramebuffer; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT16, N, N, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null);
      for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      const P = new Float32Array(16); let view: Pose;
      if (k === 2) { view = lookAt(FIRE, [8.1, 0.36, -8], [0, 1, 0]); const f = 1 / Math.tan(74 * deg), n = 0.3, z = 9; P[0] = f; P[5] = f * 1.6; P[10] = -(z + n) / (z - n); P[11] = -1; P[14] = (-2 * z * n) / (z - n); }
      else { const sky = [DAWN, NOON, DARK, ROOM][k], mid: V3 = k === 3 ? [2, 0, -6] : [8.0, 0.4, -10.4], r = k === 3 ? 23 : 2.6, f = r * 3; view = lookAt(add(mid, mul(sky.sun, f)), mid, [0, 1, 0]); P[0] = P[5] = 1 / r; P[10] = -1 / f; P[14] = -1; P[15] = 1; }
      this.shades.push({ fb, tex, m: times(P, poseMatrix(view, new Float32Array(16))) });
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  protected async ready(files: Promise<BoardFiles>, turn: Turn) {
    await super.ready(files, turn);
    const gl = this.gl; gl.enable(gl.DEPTH_TEST); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 2);
    this.shades.forEach(({ fb, m }, k) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, 1024, 1024); gl.clear(gl.DEPTH_BUFFER_BIT); const u = this.use('cast'); u.m4('uP', m); for (const [what, where] of this.standing(k)) { u.m4('uPlace', where); draw(gl, what); } });
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** What stands in each of the four places, and where. */
  private standing(k: number): [Mesh, Float32Array][] {
    if (k === 3) return [[this.chair, HERE], [this.side, poseMatrix(PLACE, new Float32Array(16))], [this.book, HERE], [this.twig, HERE]];
    const all: [Mesh, Float32Array][] = CHAIRS[k].map((c) => [this.chair, stand(c)]);
    if (k === 0) all.push([this.book, stand(CHAIRS[0][0])]); if (k === 1) all.push([this.stumps[0], mat([7.62, 0, -12.02], 0.4)]); if (k === 2) all.push([this.hearth, mat([FIRE[0], 0, FIRE[2]])], [this.stumps[1], mat([7.35, 0, -8.55], 1)]);
    return all;
  }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl, T = (this.clock += dt), closing = s > 3.0, wide = L.last.w < L.w, box = closing ? this.lastBox() : L.photo, room = L.room, photoCam = this.photoCam(box);
    const far: Cam = { f: wide ? L.h * 0.92 : L.w * 1.12, x: L.w / 2, y: room.y + room.h * 0.52 }, near = closing ? 1 - smooth(3.3, END, s) : smooth(0.08, 0.52, s), cam = Stand.between(photoCam, far, near);
    const round = clamp(Math.sin(input.yaw) * 0.5 + input.tiltY * 0.2, -0.45, 0.45), lift = clamp((input.pitch + input.tiltX) * 0.35, -0.10, 0.25), one = new Float32Array(16);
    /** The camera on its way: from where, and how the world lies before it. */
    const on = (V: View, up: V3, turn = 1): [V3, Pose] => { const at = V.map((v) => v[0]), rest = V.map((v) => !!v[3]), eye0 = glide(at, V.map((v) => v[1]), rest, s), aim = glide(at, V.map((v) => v[2]), rest, s), arm = sub(eye0, aim), eye = add(aim, qrot(axis([0, 1, 0], round * turn), add(arm, [0, lift * Math.hypot(...arm) * 0.6 * turn, 0]))); return [eye, lookAt(eye, aim, up)]; };

    const place = (k: number, from: number, to: number) => {
      const inside = k === 3, sky = [DAWN, NOON, DARK, ROOM][k], veil = k === 0 && !inside ? 1 - smooth(HAZE[1], 0.98, s) : 0; let eye: V3, view: Pose;
      if (from > 0 || to < 1) { gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.round(from * gl.drawingBufferWidth), 0, Math.ceil((to - from) * gl.drawingBufferWidth), gl.drawingBufferHeight); }
      if (k === 0 || (inside && !closing)) { // one way in, for the room and the woods, in the plaque's own inches
        const upright = norm(mix3(qrot(qconj(PLACE.q), [0, 1, 0]), [0, 1, 0], smooth(0.12, 0.5, s))), [e, v] = on(IN, upright); // the plaque stands still before v; the room and the woods hang on it
        if (inside) { eye = add(PLACE.p, qrot(PLACE.q, e)); const q = qmul(v.q, qconj(PLACE.q)); view = { q, p: mul(qrot(q, eye), -1) }; } else { eye = mul(sub(e, FOOT), K); view = { q: v.q, p: mul(qrot(v.q, eye), -1) }; }
      } else [eye, view] = on([HOME, TWO, THREE, HOME][k], [0, 1, 0]);
      const M = poseMatrix(view, new Float32Array(16)), P = this.lens(cam, inside ? 0.6 : 0.12, inside ? 120 : 400), out = qconj(view.q), ax = [qrot(out, [1, 0, 0]), qrot(out, [0, 1, 0]), qrot(out, [0, 0, 1])], turned = [0, 1, 2].flatMap((r) => ax.map((a) => a[r])), burn = sky.fire * (0.90 + 0.07 * Math.sin(T * 9) * Math.sin(T * 4.1) + 0.05 * Math.sin(T * 15));
      const set = (name: string) => { const u = this.use(name); u.tex('uNoise', 0, this.tex.noise); u.tex('uPines', 1, this.tex.pines); u.tex('uShade', 2, this.shades[k].tex); u.m4('uCast', this.shades[k].m); u.v1('uTime', T); u.v1('uIn', inside ? 1 : 0); u.v1('uVeil', veil); u.v1('uMist', sky.mist); u.v1('uStars', sky.stars); u.v3('uFrom', eye); u.v3('uSun', sky.sun); u.v3('uSunCol', sky.sunCol); u.v3('uHi', sky.hi); u.v3('uLo', sky.lo); u.v3('uSkyHi', sky.skyHi); u.v3('uSkyLo', sky.skyLo); u.v4('uFire', [...FIRE, burn]); u.v1('uLamp', sky.lamp); u.m4('uP', P); u.m4('uM', M); return u; };
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT);
      { const u = set('thing'); for (const [what, where] of this.standing(k)) { u.m4('uPlace', where); draw(gl, what); } if (k === 0 || k === 2) { u.m4('uPlace', poseMatrix(CABIN[k ? 1 : 0], one)); draw(gl, this.cabin); } }
      const plate = poseMatrix(PLACE, new Float32Array(16)), size = [5, 4, 0, 0];
      if (inside) { const u = set('plaque'); u.m4('uPlace', plate); u.v4('uSize', size); u.tex('uFace', 3, this.tex.face); u.v1('uNear', 1 - smooth(7, 14, Math.hypot(...sub(eye, PLACE.p)))); draw(gl, this.face); }
      else { set('blade'); draw(gl, this.grass[k]); }
      { const u = set(inside ? 'wall' : 'land'); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v3('uCam', [cam.f, cam.x, cam.y]); u.m3('uTurn', turned); u.v1('uWind', sky.wind); u.v3('uShore', sky.shore); draw(gl, this.quad); }
      if (!inside) {
        const { list, mesh: m } = this.pines[k], order = list.map((t) => ({ t, d: Math.hypot(t[0] - eye[0], t[2] - eye[2]) })).filter(({ t, d }) => d > 1.6 && seen(view, [t[0], t[3] * 0.5, t[2]])[2] < 6).sort((a, b) => b.d - a.d);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.buffers[1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(order.flatMap(({ t }) => t.slice(0, 4)))); gl.bindBuffer(gl.ARRAY_BUFFER, m.buffers[2]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(order.flatMap(({ t }) => t.slice(4))));
        const u = set('pine'); u.v1('uGrow', k ? 1 : smooth(0.62, 0.98, s)); this.blend(true); gl.depthMask(false); draw(gl, m, order.length); gl.depthMask(true); this.blend(false);
        if (k === 2) this.burning(P, view, burn, T);
      }
      // the haze out of the wood, and the small pines in it
      if ((inside && !closing && s > HAZE[0]) || (k === 0 && s < 0.98)) {
        const ink = 1 - smooth(0.76, 0.93, s); this.blend(true); gl.disable(gl.DEPTH_TEST);
        if (inside) { const f = this.use('fog'); f.v1('uMuch', smooth(0.56, HAZE[1] - 0.01, s)); draw(gl, this.quad); }
        const u = set('haze'), B = poseMatrix({ q: qmul(view.q, PLACE.q), p: seen(view, PLACE.p) }, new Float32Array(16)); if (!inside) { const q = on(IN, [0, 1, 0]); poseMatrix({ q: q[1].q, p: q[1].p }, B); u.m4('uP', this.lens(cam, 0.05, 90)); }
        u.m4('uM', B); u.m4('uPlace', HERE); u.v4('uSize', size); u.v1('uHaze', smooth(HAZE[0], HAZE[1], s)); u.v1('uInk', ink); u.v1('uOnly', inside ? 0 : 1); draw(gl, this.face); this.blend(false);
      }
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.depthFunc(gl.LESS);
    };

    this.begin();
    const pass = PASS.findIndex(([a, b]) => s > a && s < b), then = [0, 1, 2, 3], now = s < HAZE[1] ? 3 : PASS.filter(([, b]) => s >= b).length;
    if (pass < 0) place(then[now], 0, 1);
    else { // a trunk goes by, from right to left: what was before is still on its left, what comes is on its right
      const [a, b] = PASS[pass], q = (s - a) / (b - a), half = Math.max(L.w * (wide ? 0.16 : 0.46), L.h * 0.19), x = mix(L.w + half * 1.1, -half * 1.1, q), left = clamp((x - half * 0.84) / L.w), right = clamp((x + half * 0.84) / L.w);
      if (left > 0) place(then[pass], 0, left); if (right < 1) place(then[pass + 1], right, 1);
      const u = this.use('trunk'), key: V3[] = [[1.5, 0.95, 0.55], [1.55, 1.35, 1.0], [0.40, 0.15, 0.04], [1.3, 1.1, 0.8]], amb: V3[] = [[0.16, 0.13, 0.12], [0.20, 0.23, 0.24], [0.020, 0.022, 0.032], [0.24, 0.22, 0.20]], t = smooth(0.2, 0.8, q);
      u.tex('uNoise', 0, this.tex.noise); u.v2('uView', L.w, L.h); u.v2('uTrunk', x, half); u.v1('uDpr', this.dpr); u.v1('uSide', pass * 0.37); u.v3('uKeyA', key[pass]); u.v3('uKeyB', key[pass + 1]); u.v3('uAmb', mix3(amb[pass], amb[pass + 1], t));
      const W = gl.drawingBufferWidth, l = Math.max(0, Math.floor((x - half * 1.1) / L.w * W)), r = Math.min(W, Math.ceil((x + half * 1.1) / L.w * W)); this.blend(true); gl.enable(gl.SCISSOR_TEST); gl.scissor(l, 0, Math.max(0, r - l), gl.drawingBufferHeight); draw(gl, this.quad); gl.disable(gl.SCISSOR_TEST); this.blend(false);
    }
    const over = (k: number) => clamp((s - PASS[k][0]) / (PASS[k][1] - PASS[k][0])), dark = smooth(0.35, 0.65, over(1)) * (1 - smooth(0.35, 0.65, over(2))), bark = 1 - Math.min(1, Math.min(Math.abs(over(1) - 0.5), Math.abs(over(2) - 0.5)) * 2.6);
    const frame = closing ? smooth(3.55, END, s) : 1 - smooth(0.12, 0.42, s);
    this.mat(box, closing, frame);
    this.strip(s, mix3(mix3(L.paper, NIGHT, dark), BARK, bark), closing ? frame : 0);
  }

  /** The fire, its light in the air, its sparks, and smoke from the cabin's chimney. */
  private burning(P: Float32Array, view: Pose, much: number, T: number) {
    const gl = this.gl, at: number[] = [], look: number[] = [], put = (v: V3, r: number, c: V3, a = 0) => { at.push(...seen(view, v), r); look.push(...c, a); };
    put([FIRE[0], 0.55, FIRE[2]], 2.6, [0.22 * much, 0.085 * much, 0.020 * much]);
    const chim = add(CABIN[1].p, qrot(CABIN[1].q, [0, 4.8, 1.9])); for (let i = 0; i < 12; i++) { const t = (i / 12 + T * 0.03) % 1, a = 0.16 * smooth(0, 0.1, t) * (1 - t); put(add(chim, [t * 1.6 + 0.2 * Math.sin(t * 9 + i), t * 4.2, 0]), 0.25 + 1.3 * t, [0.17 * a, 0.18 * a, 0.23 * a], a); }
    for (let i = 0; i < 26; i++) { const t = (i * 0.381 + T * (0.16 + 0.05 * ((i * 7) % 5))) % 1, a = much * smooth(0, 0.08, t) * (1 - t) * 1.4; put([FIRE[0] + 0.22 * Math.sin(i * 2.4) + 0.25 * Math.sin(t * 6 + i) * t, 0.5 + t * 2.3, FIRE[2] + 0.2 * Math.cos(i * 1.7)], 0.016, [2.2 * a, 0.9 * a, 0.2 * a]); }
    this.lay(P, at, look); const u = this.use('fire'); u.m4('uP', P); u.v4('uAt', [...seen(view, [FIRE[0], 0.06, FIRE[2]]), 0.62]); u.v1('uTime', T); u.v1('uMuch', much); this.blend(true, true); gl.depthMask(false); draw(gl, this.face); gl.depthMask(true); this.blend(false);
  }
}

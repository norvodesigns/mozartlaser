// The page of the monogram slates. A table in a garden with the sun coming through the leaves, four slates against a jug of laurel. They
// come together into the block they were, and it opens like a book, as slate does. The wreath grows on one of them as laurel does before
// it is stone again, and the letter in it is anybody's. Then each lies at a place, and the glasses stand on them.

import { draw, type Mesh } from './gl';
import * as S from './laurel-shaders';
import { noises, Stand, type Cam } from './kit';
import type { BoardFiles } from './kit-files';
import { FULL_VS, MAT_FS } from './kit-shaders';
import { chips, cloth, facing, leavesAt, lemonade, lemons, plate, stems, table, tumbler, WREATH } from './laurel-build';
import { add, axis, clamp, euler, lookAt, mix, mixPose, mul, norm, poseMatrix, qconj, qmul, qrot, smooth, sub, type Pose, type V3 } from './math';
import { DEEP, slate, under } from './slate-build';
import type { Input, Turn } from './stage-engine';
import { glide, much, type Track } from './tracks';

const deg = Math.PI / 180, END = 3.95;
/** The camera of the first picture; boards.py has the same numbers. And the one of the last. */
const EYE: V3 = [0.4, 6.6, 17.5], AT: V3 = [0.1, 3.3, 0], EYE_LAST: V3 = [0.3, 13.2, 17.6], AT_LAST: V3 = [0.15, 0.6, 0.9];
const STONES = [0, 6, 3, 5], BLOCK: V3 = [0, 4.9, 8.2], TIP = 13 * deg;
/** The places at the table: the first is laid but free, a glass stands on each of the others. */
const PLACES: [x: number, z: number, turn: number][] = [[0.25, 5.0, 0.06], [4.75, 1.4, -0.12], [-4.9, -6.2, 0.16], [5.2, -7.0, -0.10]], PLATES: V3[] = [[10.6, 0, 1.0], [-10.6, 0, 1.2], [10.8, 0, -10], [-10.8, 0, -9.6]];

const EYES: [number, V3, V3, boolean?][] = [[0, EYE, AT, true], [0.10, EYE, AT, true], [0.50, [0.5, 5.7, 15.0], [0, 4.9, 6], true], [0.92, [0.6, 6.7, 17.0], [0, 4.7, 6.5]], [1.32, [0, 5.0, 16.9], [0, 4.6, 6]], [1.72, [0.2, 4.95, 16.2], [0, 4.7, 6], true], [2.72, [-0.2, 4.95, 15.9], [0, 4.7, 6], true], [3.32, [0.2, 11.8, 18.6], [0, 1.4, 1.2]], [END - 0.05, EYE_LAST, AT_LAST, true]];
/** How much of the wreath and the letter there is in the stone; how far the laurel has grown, and how far it has been laid into the stone. */
const CUT: Track = [[0.16, 1], [0.34, 0], [2.36, 0], [2.62, 1]], LETTER: Track = [[0.16, 1], [0.34, 0], [1.86, 0], [1.90, 1]], GROWN: Track = [[1.52, 0], [2.02, 1]], LAID: Track = [[2.24, 0], [2.58, 1]];
/** Whose letters come by, once the question is asked. */
const NAMES = 'MSJCRBTAKWLGDPEN', H = 7, SUN = norm([-0.60, 0.60, 0.42]);
type Shade = { fb: WebGLFramebuffer; tex: WebGLTexture; m: Float32Array };
const times = (a: Float32Array, b: Float32Array) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const at = (p: V3, turn = 0) => poseMatrix({ p, q: axis([0, 1, 0], turn) }, new Float32Array(16)), pose = (p: Pose) => poseMatrix(p, new Float32Array(16));

const FAN: Pose[] = [0, 1, 2, 3].map((i) => ({ p: [0.95 - 0.56 * i, 1.97 * Math.cos(TIP) + 0.03, 2.2 - 0.48 * i], q: axis([1, 0, 0], -TIP) }));
const SHUT: Pose[] = [0, 1, 2, 3].map((i) => ({ p: add(BLOCK, [(i - 1.5) * (DEEP + 0.012) + DEEP / 2, 0, 0]), q: axis([0, 1, 0], 90 * deg) }));
const OPEN: Pose[] = [-58, -20, 18, 56].map((d) => { const a = d * deg; return { p: add(BLOCK, [2.05 * Math.sin(a), 0, -2 + 2.05 * Math.cos(a)]), q: axis([0, 1, 0], 90 * deg + a) }; });
const APART: Pose[] = ([[-1.95, 6.75, 7.2], [2.0, 6.35, 6.7], [-1.9, 2.75, 6.6], [2.05, 2.35, 7.1]] as V3[]).map((p, i) => ({ p, q: qmul(axis([0, 1, 0], [0.42, -0.50, 0.36, -0.38][i]), axis([1, 0, 0], [-0.10, 0.10, -0.22, -0.16][i])) }));
const HELD: Pose = { p: [0, 4.75, 10.1], q: axis([1, 0, 0], -0.05) }, LAY: Pose[] = PLACES.map(([x, z, t]) => ({ p: [x, DEEP + 0.06, z], q: qmul(axis([0, 1, 0], t), axis([1, 0, 0], -90 * deg)) }));

export class LaurelScene extends Stand {
  private t!: Record<'cloth' | 'solid' | 'leaves' | 'lemons' | 'glass' | 'drink' | 'plate' | 'stems' | 'chips' | 'wreath', Mesh>; private stones!: Mesh[]; private shade!: Shade; private cast = '';
  /** The letter in the stone, the one before it, and how far it has been written. */
  private now = H; private was = H; private wrote = 1; private asked = -1;

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<LaurelScene> {
    const scene = new LaurelScene(gl);
    scene.make('back', FULL_VS, S.BACK_FS); scene.make('thing', S.THING_VS, S.THING_FS); scene.make('leaf', S.LEAF_VS, S.LEAF_FS); scene.make('slate', S.THING_VS, S.SLATE_FS); scene.make('glass', S.THING_VS, S.GLASS_FS); scene.make('chip', S.CHIP_VS, S.THING_FS); scene.make('cast', S.CAST_VS, S.CAST_FS); scene.make('leafcast', S.LEAF_CAST_VS, S.CAST_FS); scene.make('mat', FULL_VS, MAT_FS);
    scene.tex.noise = noises(gl);
    await turn(); const o = table(gl); await turn(); const c = cloth().mesh(gl); await turn(); const n = WREATH.length;
    scene.t = { cloth: c, solid: o.solid, leaves: o.leaves, lemons: lemons().mesh(gl), glass: tumbler().mesh(gl), drink: lemonade().mesh(gl), plate: plate().mesh(gl), stems: stems().mesh(gl), chips: chips(gl), wreath: leavesAt(gl, Array(n * 4).fill(0), Array(n * 4).fill(0), WREATH.flatMap((_, i) => [(i * 0.37) % 1, (i * 0.61) % 0.9]), true) }; await turn(); scene.stones = STONES.map((k) => slate(k).mesh(gl));
    const tex = gl.createTexture() as WebGLTexture, fb = gl.createFramebuffer() as WebGLFramebuffer, D = 1024; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT16, D, D, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null);
    for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const P = new Float32Array(16), half = 15.5, far = 60; P[0] = P[5] = 1 / half; P[10] = -2 / far; P[14] = -1; P[15] = 1; const to: V3 = [0.5, 2.5, -0.5]; scene.shade = { fb, tex, m: times(P, pose(lookAt(add(to, mul(SUN, far / 2)), to, [0, 1, 0]))) };
    await scene.ready(files, turn);
    return scene;
  }
  /** Where the slates are; each a little after the one before it. */
  private places(s: number, T: number, input: Input): Pose[] {
    return [0, 1, 2, 3].map((i) => {
      const d = i * 0.035, step = (a: Pose, b: Pose, from: number, to: number, high = 0): Pose => { const t = smooth(from, to, s), m = mixPose(a, b, t); return { q: m.q, p: add(m.p, [0, high * Math.sin(Math.PI * t), 0]) }; };
      if (s < 0.46) return step(FAN[i], SHUT[i], 0.12 + d, 0.36 + d, 0.6); if (s < 0.96) return step(SHUT[i], OPEN[i], 0.50, 0.80);
      const sway: Pose = { p: add(APART[i].p, [0, 0.10 * Math.sin(T * 0.7 + i * 1.9), 0]), q: qmul(euler(0.10 * Math.sin(T * 0.53 + i) + clamp(input.pitch + input.tiltX, -0.6, 0.6) * 0.6, 0.30 * Math.sin(T * 0.42 + i * 2.1) + input.yaw + input.tiltY, 0), APART[i].q) };
      if (i) return s < 1.56 ? step(OPEN[i], sway, 0.94 + d, 1.24 + d) : step(sway, LAY[i], 1.54 + d, 1.98 + d, 0.4);
      const held: Pose = { p: add(HELD.p, [0, 0.05 * Math.sin(T * 0.6), 0]), q: qmul(euler(0.03 * Math.sin(T * 0.5) + clamp(input.pitch + input.tiltX, -0.6, 0.6), 0.10 * Math.sin(T * 0.37) + input.yaw + input.tiltY, 0), HELD.q) };
      return s < 1.40 ? step(OPEN[0], sway, 0.94, 1.24) : s < 2.4 ? step(sway, held, 1.40, 1.70) : step(held, LAY[0], 2.80, 3.36, 0.9);
    });
  }
  private casting(slates: Float32Array[], drinks: Float32Array[], still: boolean, T: number) {
    const key = still ? 'still' + (slates[0][13] > 2 ? 0 : 1) : ''; if (still && key === this.cast) return; this.cast = key; const gl = this.gl, { t } = this, one = at([0, 0, 0]);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.8, 2); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shade.fb); gl.viewport(0, 0, 1024, 1024); gl.clear(gl.DEPTH_BUFFER_BIT);
    { const u = this.use('cast'); u.m4('uP', this.shade.m); u.m4('uPlace', one); draw(gl, t.solid); draw(gl, t.lemons); slates.forEach((m, i) => { u.m4('uPlace', m); draw(gl, this.stones[i]); }); drinks.forEach((m) => { u.m4('uPlace', m); draw(gl, t.drink); }); if (still && slates[0][13] < 2) PLATES.forEach((p) => { u.m4('uPlace', at(p)); draw(gl, t.plate); }); }
    { const u = this.use('leafcast'); u.m4('uP', this.shade.m); u.m4('uPlace', one); u.v1('uTime', still ? 0 : T); u.v1('uSway', still ? 0 : 1); draw(gl, t.leaves); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** Which letter it is to be, and how far it has come. */
  private writing(s: number, dt: number, T: number) {
    const asking = s > 2.12 && s < 2.86; if (asking && this.asked < 0) this.asked = T + 0.5; if (!asking) this.asked = -1;
    const want = asking && T > this.asked ? NAMES.charCodeAt(Math.floor((T - this.asked) / 1.25) % NAMES.length) - 65 : H;
    if (s < 1.88 && s > 0.3) { this.now = this.was = H; this.wrote = smooth(1.86, 2.06, s); this.was = -1; } else if (this.was < 0 && s < 2.12) this.wrote = smooth(1.86, 2.06, s); else { if (want !== this.now && this.wrote >= 1) { this.was = this.now; this.now = want; this.wrote = 0; } this.wrote = Math.min(1, this.wrote + dt / 0.62); }
  }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl, T = (this.clock += dt), closing = s > 2.6, wide = L.last.w < L.w, box = closing ? this.lastBox() : L.photo, rm = L.room, photoCam = this.photoCam(box), { t } = this;
    const far: Cam = { f: wide ? L.h * 0.92 : L.w * 1.12, x: L.w / 2, y: rm.y + rm.h * 0.5 }, close = closing ? 1 - smooth(3.05, END - 0.05, s) : smooth(0.08, 0.46, s), cam = Stand.between(photoCam, far, close);
    const when = EYES.map((v) => v[0]), rest = EYES.map((v) => !!v[3]), goal = glide(when, EYES.map((v) => v[2]), rest, s), eye = glide(when, EYES.map((v) => v[1]), rest, s), swing = clamp(input.yaw, -0.3, 0.3) * 0.25 * (1 - smooth(0.3, 0.6, s) * (1 - smooth(3.0, 3.4, s))), from = add(goal, qrot(axis([0, 1, 0], -swing), sub(eye, goal))), view = lookAt(from, goal, [0, 1, 0]), M = pose(view), back = qconj(view.q), ax = [qrot(back, [1, 0, 0]), qrot(back, [0, 1, 0]), qrot(back, [0, 0, 1])], turned = [0, 1, 2].flatMap((r) => ax.map((a) => a[r]));
    this.writing(s, dt, T);
    const poses = this.places(s, T, input), slates = poses.map(pose), late = s > 1.2, hop = (i: number) => 1.5 * Math.sin(Math.PI * smooth(1.62 + i * 0.035, 2.04 + i * 0.035, s)), on = (i: number) => (DEEP + 0.07) * smooth(1.90 + i * 0.035, 2.04 + i * 0.035, s), drinks = PLACES.slice(1).map(([x, z], k): Float32Array => at([x, hop(k + 1) * 1.1 + on(k + 1), z], [0.3, -0.5, 0.9][k])), P = this.lens(cam, 1.0, 140), one = at([0, 0, 0]);
    this.casting(slates, drinks, s < 0.12 || s > 3.37, T);

    this.begin();
    const use = (name: string) => { const u = this.use(name); u.tex('uNoise', 0, this.tex.noise); u.tex('uShade', 1, this.shade.tex); u.m4('uCast', this.shade.m); u.v1('uTime', T); u.v3('uFrom', from); u.v3('uSun', SUN); u.v3('uSunCol', [2.05, 1.62, 1.02]); u.v3('uHi', [0.40, 0.46, 0.42]); u.v3('uLo', [0.27, 0.26, 0.20]); u.m4('uP', P); u.m4('uM', M); u.m4('uPlace', one); u.v1('uSway', 1); return u; };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    { const u = use('slate'); u.tex('uStone', 2, this.tex.face); u.tex('uMarks', 3, this.tex.marks); u.tex('uLetters', 4, this.tex.letters); u.v1('uHalf', 2); u.v2('uWhich', this.was < 0 ? 29 : this.was, this.now); slates.forEach((m, i) => { u.v4('uUnder', under(STONES[i])); const cut = i && late ? smooth(1.98, 2.1, s) : much(CUT, s); u.v3('uInk', [cut, i && late ? cut : much(LETTER, s), this.wrote]); u.m4('uPlace', m); draw(gl, this.stones[i]); }); }
    { const u = use('thing'); draw(gl, t.solid); draw(gl, t.lemons); drinks.forEach((m) => { u.m4('uPlace', m); draw(gl, t.drink); }); if (from[1] > 6.4) PLATES.forEach((p) => { u.m4('uPlace', at(p)); draw(gl, t.plate); }); u.m4('uPlace', one); draw(gl, t.cloth); }
    { use('leaf').v1('uCut', 0); draw(gl, t.leaves); }
    this.wreath(s, T, slates[0], use);
    if (s > 0.5 && s < 1.6) { const u = use('chip'); u.v3('uBlock', BLOCK); u.v1('uGone', (s - 0.5) * 1.55); draw(gl, t.chips); }
    gl.depthMask(false); { const u = this.use('back'); u.tex('uGarden', 5, this.tex.garden); u.tex('uNoise', 0, this.tex.noise); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v1('uTime', T); u.v3('uCam', [cam.f, cam.x, cam.y]); u.m3('uTurn', turned); draw(gl, this.quad); }
    { const u = use('glass'); u.tex('uGarden', 5, this.tex.garden); this.blend(true, true); drinks.forEach((m) => { u.m4('uPlace', m); draw(gl, t.glass); }); this.blend(false); } gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
    const frame = closing ? smooth(3.45, END, s) : 1 - smooth(0.12, 0.42, s);
    this.mat(box, closing, frame);
    this.strip(s, L.paper, closing ? frame : 0);
  }

  /** The wreath while it is alive: it comes out of the stone from the foot up, and is laid back into it. */
  private wreath(s: number, T: number, on: Float32Array, use: (name: string) => ReturnType<Stand['use']>) {
    const grown = much(GROWN, s), laid = much(LAID, s); if (grown <= 0 || laid >= 1) return; const gl = this.gl, spots: number[] = [], turns: number[] = [];
    for (const [i, w] of WREATH.entries()) { const g = smooth(w.when * 0.72, w.when * 0.72 + 0.28, grown), up = (0.62 + 0.10 * Math.sin(T * 1.3 + i * 1.7)) * g * (1 - laid), l = w.long * g * mix(2.05, 1.02, laid), way = norm(add(mul(w.way, Math.cos(up)), [0, 0, Math.sin(up)])); spots.push(...add(w.at, [0, 0, 0.012 + 0.03 * g * (1 - laid)]), l); turns.push(...facing(way, norm(add([0, 0, Math.cos(up)], mul(w.way, -Math.sin(up)))))); }
    [spots, turns].forEach((d, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, this.t.wreath.buffers[3 + k]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(d)); });
    { const u = use('leaf'); u.v1('uSway', 0); u.v1('uCut', smooth(0.45, 1, laid)); u.m4('uPlace', on); draw(gl, this.t.wreath); }
    if (laid < 0.7) { const u = use('thing'); u.m4('uPlace', on); const n = this.t.stems.count, part = Math.floor((n / 2 / 6) * clamp(grown * 1.25) * 1) * 6; gl.bindVertexArray(this.t.stems.vao); for (const from of [0, n / 2]) gl.drawElements(gl.TRIANGLES, part, gl.UNSIGNED_INT, from * 4); }
  }
}


// The page of the winter sky coasters. Four of them stand on a table on a porch, in the snow, and over the firs stands the sky they
// were drawn from. Orion is held up until he lies over the real one; the wood goes, and his stars stay. Then one step aside, some
// hundred light-years of it, and there is no hunter: his stars stand far behind one another. The seven sisters do keep together.
// Home again, snow is falling, and there is a cup on the Dipper.

import { draw, mesh, type Mesh } from './gl';
import * as S from './winter-shaders';
import { noises, seen, Stand, type Cam } from './kit';
import type { BoardFiles } from './kit-files';
import { FULL_VS, MAT_FS } from './kit-shaders';
import { CABIN, CLUSTER, firs, heavens, mug, place, POLE, porch, R, rim, SWORD, yard } from './winter-build';
import { add, axis, clamp, lookAt, mix3, mixPose, mul, norm, poseMatrix, qconj, qmul, qrot, smooth, sub, type Pose, type V3 } from './math';
import { hex } from './hex';
import type { Input, Turn } from './stage-engine';
import { WIRE_VS } from './solid';
import { glide, much, type Track } from './tracks';

const deg = Math.PI / 180, END = 4.1, NIGHT = hex('#0f1216');
/** The camera of the first picture; boards.py has the same numbers. */
const EYE: V3 = [0.2, 6.1, 15.2], AT: V3 = [0.0, 2.65, 0];
/** How high the middle of the hunter stands over the snow. What the stars are drawn in is turned up by so much. */
const HIGH = 14 * deg, UP = axis([1, 0, 0], HIGH), up = (v: V3) => qrot(UP, v);
/** Where the coasters stand: Orion, Cassiopeia, the Dipper, the Pleiades. The foot of each, and how far it leans back. */
const stand = (x: number, y: number, z: number, lean: number): Pose => ({ p: [x, y + R * Math.cos(lean * deg), z - R * Math.sin(lean * deg)], q: axis([1, 0, 0], -lean * deg) });
const PLACES = [stand(-2.35, 2.28, -1.35, 13), stand(2.05, 2.28, -1.30, 14), stand(1.05, 0.02, 3.05, 38), stand(-3.2, 0.02, 3.0, 39)], CUP: V3 = [5.05, 0.02, 2.0];
/** At the end the cup stands on the Dipper. */
const LAID: Pose = { p: [2.55, 0.46, 3.0], q: qmul(axis([0, 1, 0], 0.25), axis([1, 0, 0], -90 * deg)) }, CUP_LAST: V3 = [2.75, 0.47, 2.75];
/** Held so far from the eye, the coaster covers just as much of the sky as the stars it was drawn from: stars.py. */
const HOLD = 57.2958 * 0.0870, SHIFT: V3 = [0.023, -0.370, 0];

/** On the porch, in inches: where from. */
const STOOD: [number, V3, boolean?][] = [[0, EYE, true], [0.10, EYE, true], [0.46, [0.2, 6.6, 12.6]], [0.62, [0.2, 6.6, 12.6], true], [1.02, [0, 330, 40], true], [3.14, [0, 330, 60], true], [3.62, [0.5, 13, 21]], [END, EYE, true]];
/** Among the stars, in light-years: from where, and what is looked at. */
const near = (d: V3, far: number) => add(CLUSTER, mul(norm(d), far)), AHEAD = norm(CLUSTER);
const FLEW: [when: number, eye: V3, at: V3, rest?: boolean][] = [
  [0.95, [0, 0, 0], [0, 0, -800], true], [1.35, [6, 2, -40], [0, 0, -800]], [1.78, [330, 70, -300], [-30, -10, -820]], [2.12, [470, 120, -430], [40, 0, -760]], [2.32, near([0.80, -0.22, 0.22], 95), add(CLUSTER, [6, 0, 0])],
  // round the sisters to the side that faces us, where they stand as they do on the wood, and straight home from there
  [2.54, near([0.75, -0.25, 0.42], 23), CLUSTER], [2.78, near([0.18, -0.36, 0.90], 17), CLUSTER], [3.00, near(mul(AHEAD, -1), 24), CLUSTER], [3.26, [0, 0, 0], CLUSTER, true],
];
const HOME: Track = [[0.64, 1], [0.94, 0], [3.16, 0], [3.42, 1]], LINES: Track = [[0.50, 0], [0.64, 1], [1.95, 1], [2.22, 0]];
type Shade = { fb: WebGLFramebuffer; tex: WebGLTexture; m: Float32Array };
const times = (a: Float32Array, b: Float32Array) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const LAMP: V3 = [-9.5, 14, 14], at = (p: V3, turn = 0) => poseMatrix({ p, q: axis([0, 1, 0], turn) }, new Float32Array(16));

export class WinterScene extends Stand {
  private stars!: Mesh; private lines!: Mesh; private things!: { porch: Mesh; mug: Mesh; rim: Mesh; firs: Mesh; yard: Mesh }; private flakes!: Mesh; private shade!: Shade; private cast = -1;

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<WinterScene> {
    const scene = new WinterScene(gl);
    scene.make('sky', FULL_VS, S.SKY_FS); scene.make('star', S.STAR_VS, S.STAR_FS); scene.make('line', WIRE_VS, S.LINE_FS); scene.make('thing', S.THING_VS, S.THING_FS); scene.make('fir', S.FIR_VS, S.FIR_FS); scene.make('coaster', S.FACE_VS, S.FACE_FS); scene.make('cast', S.CAST_VS, S.CAST_FS); scene.make('wisp', S.WISP_VS, S.WISP_FS); scene.make('flake', S.FLAKE_VS, S.FLAKE_FS); scene.make('mat', FULL_VS, MAT_FS);
    scene.tex.noise = noises(gl);
    await turn(); ({ stars: scene.stars, lines: scene.lines } = heavens(gl)); await turn(); const p = porch().mesh(gl); await turn(); scene.things = { porch: p, mug: mug().mesh(gl), rim: rim().mesh(gl), firs: firs(gl), yard: yard().mesh(gl) }; scene.snow();
    await scene.ready(files, turn);
    return scene;
  }
  private snow() {
    const gl = this.gl, N = 260; let seed = 9; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); this.flakes = mesh(gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])], [1, 4, new Float32Array(Array.from({ length: N * 4 }, rnd)), 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), N);
    const tex = gl.createTexture() as WebGLTexture, fb = gl.createFramebuffer() as WebGLFramebuffer, D = 1024; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT16, D, D, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null);
    for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const P = new Float32Array(16), n = 11, f = 36; P[0] = P[5] = 1 / Math.tan(25 * deg); P[10] = -(f + n) / (f - n); P[11] = -1; P[14] = (-2 * f * n) / (f - n); this.shade = { fb, tex, m: times(P, poseMatrix(lookAt(LAMP, [0, 1.5, 0], [0, 1, 0]), new Float32Array(16))) };
  }
  /** What stands in the lamp's way; done again only when something has been moved. */
  private casting(key: number, all: [Mesh, Float32Array][]) {
    if (key === this.cast) return; this.cast = key; const gl = this.gl; gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 2); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shade.fb); gl.viewport(0, 0, 1024, 1024); gl.clear(gl.DEPTH_BUFFER_BIT);
    const u = this.use('cast'); u.m4('uP', this.shade.m); for (const [what, where] of all) { u.m4('uPlace', where); draw(gl, what); } gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl, T = (this.clock += dt), closing = s > 3.0, wide = L.last.w < L.w, box = closing ? this.lastBox() : L.photo, rm = L.room, photoCam = this.photoCam(box), { things: t } = this;
    const far: Cam = { f: wide ? L.h * 0.92 : L.w * 1.12, x: L.w / 2, y: rm.y + rm.h * 0.52 }, close = closing ? 1 - smooth(3.45, END, s) : smooth(0.08, 0.46, s), cam = Stand.between(photoCam, far, close);
    const yaw = clamp(Math.sin(input.yaw) * 0.5 + input.tiltY * 0.2, -0.45, 0.45), tip = clamp((input.pitch + input.tiltX) * 0.35, -0.12, 0.25);
    // where one stands on the porch, where one is among the stars, and which way one looks; the way is the same for both
    const eye = glide(STOOD.map((v) => v[0]), STOOD.map((v) => v[1]), STOOD.map((v) => !!v[2]), s), when = FLEW.map((v) => v[0]), flew = glide(when, FLEW.map((v) => v[1]), FLEW.map((v) => !!v[3]), s), goal = glide(when, FLEW.map((v) => v[2]), FLEW.map((v) => !!v[3]), s), out = s > 0.95 && s < 3.26;
    let ship = flew, look: V3 = out ? up(norm(sub(goal, flew))) : s < 1 ? norm(mix3(norm(sub(AT, EYE)), up([0, 0, -1]), smooth(0.10, 0.46, s))) : norm(mix3(up(AHEAD), norm(sub(AT, EYE)), smooth(3.26, END - 0.06, s)));
    if (out) { const arm = sub(flew, goal), k = smooth(0.95, 1.4, s) * (1 - smooth(3.0, 3.26, s)); ship = add(goal, qrot(qmul(axis([0, 1, 0], yaw * k), axis([1, 0, 0], -tip * k)), arm)); look = up(norm(sub(goal, ship))); }
    else { const k = 0.30 * (1 - smooth(0.6, 0.95, s) * (1 - smooth(3.26, 3.6, s))); look = qrot(axis([0, 1, 0], -yaw * k), look); }
    const home = much(HOME, s), view = lookAt(eye, add(eye, look), [0, 1, 0]), M = poseMatrix(view, new Float32Array(16)), back = qconj(view.q), rows = (q: Pose['q']) => { const ax = [qrot(q, [1, 0, 0]), qrot(q, [0, 1, 0]), qrot(q, [0, 0, 1])]; return [0, 1, 2].flatMap((r) => ax.map((a) => a[r])); };
    const lift = smooth(0.12, 0.44, s), gone = smooth(0.47, 0.70, s), last = s > 2, held: Pose = { p: add(STOOD[2][1], up([SHIFT[0], SHIFT[1], -HOLD])), q: UP }, on = mixPose(PLACES[0], held, last ? 0 : lift), all: Pose[] = [{ q: on.q, p: add(on.p, [0, 1.3 * Math.sin(Math.PI * (last ? 0 : lift)), 0.6 * Math.sin(Math.PI * (last ? 0 : lift))]) }, PLACES[1], last ? LAID : PLACES[2], PLACES[3]], cup = at(last ? CUP_LAST : CUP, last ? -0.5 : -0.35), one = at([0, 0, 0]), where = all.map((p) => poseMatrix(p, new Float32Array(16)));

    if (home > 0) this.casting(last ? 9 : lift, [[t.porch, one], [t.mug, cup], ...where.filter((_, i) => i || lift < 0.6 || last).map((w): [Mesh, Float32Array] => [t.rim, w])]);
    this.begin();
    { const u = this.use('sky'); u.tex('uNoise', 0, this.tex.noise); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v1('uTime', T); u.v1('uHome', home); u.v3('uCam', [cam.f, cam.x, cam.y]); u.v3('uPole', POLE); u.v3('uHeart', norm(place(17.76, -29, 1))); u.v3('uSkyHi', [0.0080, 0.0165, 0.052]); u.v3('uSkyLo', [0.052, 0.098, 0.170]); u.m3('uTurn', rows(back)); u.m3('uTurnStars', rows(qmul(qconj(UP), back))); draw(gl, this.quad); }
    this.heaven(cam, qmul(view.q, UP), ship, s, home, T);

    if (home > 0) {
      const P = this.lens(cam, 0.6, 4200), set = (name: string) => { const u = this.use(name); u.tex('uNoise', 0, this.tex.noise); u.tex('uShade', 1, this.shade.tex); u.m4('uCast', this.shade.m); u.v1('uTime', T); u.v1('uHome', home); u.v3('uFrom', eye); u.v3('uLamp', LAMP); u.v3('uLampCol', [2.05, 1.32, 0.68]); u.v3('uHi', [0.105, 0.165, 0.300]); u.v3('uLo', [0.080, 0.115, 0.190]); u.v3('uFar', [0.050, 0.092, 0.160]); u.m4('uP', P); u.m4('uM', M); u.m4('uPlace', one); return u; };
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT); this.blend(home < 1);
      { const u = set('thing'); draw(gl, t.porch); u.m4('uPlace', cup); draw(gl, t.mug); }
      this.blend(true);
      { const u = set('coaster'); where.forEach((w, i) => { if (!i && gone >= 1 && !last) return; u.tex('uFace', 2, i ? this.tex.set : this.tex.face); u.v3('uTile', i ? [(i % 2) * 0.5, i > 1 ? 0.5 : 0, 0.5] : [0, 0, 1]); u.v1('uWake', i || last ? 0 : smooth(0.32, 0.46, s)); u.v1('uGone', i || last ? 0 : gone); u.m4('uPlace', w); draw(gl, this.face); }); }
      this.blend(home < 1); { const u = set('thing'); where.forEach((w, i) => { if (!i && gone > 0 && !last) return; u.m4('uPlace', w); draw(gl, t.rim); }); }
      set('fir'); draw(gl, t.firs); set('thing'); draw(gl, t.yard);
      this.steam(P, view, T, cup, home);
      if (closing) { const u = set('flake'); this.blend(true, true); gl.depthMask(false); for (const [k, a, n] of [[7, 0.50, 260], [1.8, 0.62, 90], [1, 0.70, 34]]) { u.v1('uDeep', k); u.v1('uFew', n); u.v1('uMuch', a * smooth(3.2, 3.5, s)); draw(gl, this.flakes); } gl.depthMask(true); }
      this.blend(false); gl.disable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
    }
    const frame = closing ? smooth(3.62, END, s) : 1 - smooth(0.12, 0.42, s);
    this.mat(box, closing, frame);
    this.strip(s, mix3(L.paper, NIGHT, smooth(0.14, 0.36, s) * (1 - smooth(3.36, 3.60, s))), closing ? frame : 0);
  }

  /** The stars from where one is, the lines between the hunter's, and the clouds in his sword and round the sisters. */
  private heaven(cam: Cam, q: Pose['q'], ship: V3, s: number, home: number, T: number) {
    const gl = this.gl, L = this.layout, view: Pose = { q, p: mul(qrot(q, ship), -1) }, M = poseMatrix(view, new Float32Array(16)), P = this.lens(cam, 0.5, 9000), named = 0.35 + 0.65 * smooth(0.40, 0.62, s) * (1 - smooth(3.0, 3.3, s)), clouds: [V3, number, V3, number][] = [];
    clouds.push([SWORD, 78, [0.50, 0.20, 0.30], 0.75 * smooth(0.7, 1.1, s)], [add(SWORD, [10, 16, -30]), 150, [0.16, 0.10, 0.26], 0.5 * smooth(0.7, 1.1, s)]);
    const by = 1 - smooth(60, 260, Math.hypot(...sub(ship, CLUSTER))); if (by > 0) clouds.push([add(CLUSTER, [0.6, -0.8, 0]), 9.5, [0.10, 0.19, 0.44], by], [add(CLUSTER, [-1.5, -1.6, 1.5]), 4.6, [0.13, 0.24, 0.50], by], [add(CLUSTER, [2.6, 1.0, -1.5]), 5.4, [0.10, 0.20, 0.46], by * 0.9], [add(CLUSTER, [-4.2, 0.5, -1]), 4.4, [0.09, 0.17, 0.40], by * 0.8]);
    this.blend(true, true); clouds.forEach(([v, r, tone, a], i) => { const p = seen(view, v); if (p[2] > -r * 0.3 || a <= 0) return; const u = this.use('wisp'); u.m4('uP', P); u.tex('uNoise', 0, this.tex.noise); u.v4('uAt', [...p, r]); u.v3('uTone', tone); u.v1('uMuch', a * (1 - home * 0.9)); u.v1('uSeed', i * 0.37); draw(gl, this.face); });
    const lines = much(LINES, s); if (lines > 0) { const u = this.use('line'); u.m4('uP', P); u.m4('uM', M); u.v2('uScreen', gl.drawingBufferWidth / 2, gl.drawingBufferHeight / 2); u.v1('uThin', 0.75 * this.dpr); u.v1('uMuch', lines); draw(gl, this.lines); }
    { const u = this.use('star'); u.m4('uP', P); u.m4('uM', M); u.v2('uView', L.w, L.h); u.v1('uTime', T); u.v1('uNamed', named); draw(gl, this.stars); }
    this.blend(false);
  }
  private steam(P: Float32Array, view: Pose, T: number, cup: Float32Array, much_: number) {
    const spots: number[] = [], look: number[] = [];
    for (let i = 0; i < 12; i++) { const t = (i / 12 + T * 0.012) % 1, a = 0.20 * much_ * smooth(0, 0.1, t) * (1 - t); spots.push(...seen(view, [CABIN[0] + 62 + 150 * t * t + 8 * Math.sin(i * 2.1), CABIN[1] + 232 + 190 * t, CABIN[2] - 30]), 13 + 46 * t); look.push(0.20 * a, 0.27 * a, 0.40 * a, a); }
    for (let i = 0; i < 22; i++) { const t = (i / 22 + T * 0.06) % 1, a = 0.15 * much_ * smooth(0, 0.15, t) * (1 - t) ** 1.1; spots.push(...seen(view, [cup[12] + 0.8 * Math.sin(i * 2.4) * (1 - 0.4 * t) + 0.7 * t * Math.sin(t * 4 + T * 0.5 + i * 0.3), cup[13] + 3.1 + 6.5 * t, cup[14] + 0.6 * Math.cos(i * 1.7)]), 0.55 + 1.5 * t); look.push(0.62 * a, 0.56 * a, 0.52 * a, a); }
    this.gl.depthFunc(this.gl.LEQUAL); this.lay(P, spots, look);
  }
}


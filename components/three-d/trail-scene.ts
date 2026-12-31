// The page of the slate winter sky coasters. Stone steps by candlelight, early on a night in December, and over the hills the Dipper
// stands as it does on its slate. One looks up, the camera is left open for the night, and every star draws its piece of a circle
// round the one that stays where it is. When it gets light the Queen stands where the Dipper stood, and there is coffee on the slates.

import { draw, type Mesh } from './gl';
import * as S from './trail-shaders';
import { noises, seen, Stand, type Cam } from './kit';
import type { BoardFiles } from './kit-files';
import { FLAME_FS, FLAME_VS, FULL_VS, MAT_FS } from './kit-shaders';
import { cup, garden, glass, jar, leaves, POLE, RISE, stars, steps, tree, TREAD, wax, wine } from './trail-build';
import { add, axis, clamp, lookAt, mix, mix3, norm, poseMatrix, qconj, qmul, qrot, smooth, type Pose, type V3 } from './math';
import { hex } from './hex';
import { DEEP, slate, under } from './slate-build';
import type { Input, Turn } from './stage-engine';
import { glide, much, type Track } from './tracks';

const deg = Math.PI / 180, END = 3.95, NIGHT = hex('#0f1216');
/** The camera of the first picture; boards.py has the same numbers. */
const EYE: V3 = [0.4, 8.3, 19.5], DIP = -6.71 * deg;
const lean = (x: number, step: number, tip: number, turn: number): Pose => { const out = 4 * Math.sin(tip * deg) + DEEP + 0.14; return { p: [x, step * RISE + 1.97 * Math.cos(tip * deg) + 0.03, -step * TREAD + out - 2 * Math.sin(tip * deg)], q: qmul(axis([0, 1, 0], turn), axis([1, 0, 0], -tip * deg)) }; };
const flat = (x: number, step: number, z: number, turn: number): Pose => ({ p: [x, step * RISE + DEEP + 0.05, z], q: qmul(axis([0, 1, 0], turn), axis([1, 0, 0], -90 * deg)) });
/** Orion, the Queen, the Dipper, the sisters: where each is in the evening and in the morning, and which way round its stone lies. */
const EVENING = [lean(-1.6, 0, 15, 0.05), lean(1.55, 1, 14, -0.04), lean(-3.5, 1, 15, 0.05), flat(3.25, 0, 3.1, -0.22)], MORNING = [flat(-2.1, 0, 3.4, 0.16), EVENING[1], EVENING[2], EVENING[3]], STONES = [0, 5, 2, 7];
/** The two candles: where they stand, and how high the wax is in the evening and in the morning. */
const JARS: V3[] = [[-5.25, 0, 2.1], [6.2, RISE, -8.3]], TALL = 2.25, LOW = 0.75, WICK = 0.30;
const GLASS: V3 = [3.3, DEEP + 0.06, 3.05], CUPS: V3[] = [[3.3, DEEP + 0.06, 3.1], [-2.1, DEEP + 0.06, 3.35]];

const STOOD: [number, V3, boolean?][] = [[0, EYE, true], [0.10, EYE, true], [0.52, [0.4, 10.4, 15.5]], [0.98, [0, 17, 4], true], [2.55, [0, 18.5, 2], true], [3.20, [0.8, 12, 16.5]], [END - 0.05, EYE, true]];
/** Hours that have gone by, and where the line each star draws begins. */
const HOURS: Track = [[0.55, 0], [1.10, 0.35], [1.55, 2.2], [2.10, 8.4], [2.66, 12.0], [3.1, 12.6]], FROM: Track = [[0.98, 0], [1.02, 0], [2.28, 0], [2.92, 1]], LINKS: Track = [[0.30, 0], [0.58, 1], [1.25, 1], [1.6, 0.18], [2.3, 0.18], [2.75, 1], [3.10, 0.7], [3.4, 0]];
const DAWN: Track = [[2.15, 0], [2.65, 0.42], [3.15, 0.80], [3.55, 1]], SUNNY: Track = [[3.05, 0], [3.60, 1]], CANDLES: Track = [[2.55, 1], [2.95, 0]];
const SUN = norm([0.60, 0.34, 0.74]), LAMP: V3 = [3.4, 1.62, 0.60];
type Shade = { fb: WebGLFramebuffer; tex: WebGLTexture; m: Float32Array };
const times = (a: Float32Array, b: Float32Array) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const at = (p: V3, turn = 0) => poseMatrix({ p, q: axis([0, 1, 0], turn) }, new Float32Array(16)), pose = (p: Pose) => poseMatrix(p, new Float32Array(16));
const wide_ = (from: V3, to: V3, fov: number, n: number, f: number) => { const P = new Float32Array(16); P[0] = P[5] = 1 / Math.tan((fov / 2) * deg); P[10] = -(f + n) / (f - n); P[11] = -1; P[14] = (-2 * f * n) / (f - n); return times(P, pose(lookAt(from, to, [0, 1, 0]))); };
const plain = (to: V3, from: V3, half: number, far: number) => { const P = new Float32Array(16); P[0] = P[5] = 1 / half; P[10] = -2 / far; P[14] = -1; P[15] = 1; return times(P, pose(lookAt(add(to, from.map((v) => v * far * 0.5) as V3), to, [0, 1, 0]))); };

export class TrailScene extends Stand {
  private sky!: ReturnType<typeof stars>; private t!: Record<'steps' | 'leaves' | 'garden' | 'tree' | 'jar' | 'waxTall' | 'waxLow' | 'glass' | 'wine' | 'cup', Mesh>; private stones!: Mesh[]; private shades: Shade[] = [];

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<TrailScene> {
    const scene = new TrailScene(gl);
    scene.make('sky', FULL_VS, S.SKY_FS); scene.make('hill', FULL_VS, S.HILL_FS); scene.make('trail', S.TRAIL_VS, S.TRAIL_FS); scene.make('dot', S.DOT_VS, S.DOT_FS); scene.make('link', S.LINK_VS, S.LINK_FS); scene.make('thing', S.THING_VS, S.THING_FS); scene.make('slate', S.THING_VS, S.SLATE_FS); scene.make('glass', S.THING_VS, S.GLASS_FS); scene.make('cast', S.CAST_VS, S.CAST_FS); scene.make('mat', FULL_VS, MAT_FS); scene.make('flame', FLAME_VS, FLAME_FS);
    scene.tex.noise = noises(gl);
    await turn(); scene.sky = stars(gl); await turn(); const o = steps().mesh(gl); await turn(); const w = tree().mesh(gl); await turn();
    scene.t = { steps: o, tree: w, leaves: leaves().mesh(gl), garden: garden().mesh(gl), jar: jar().mesh(gl), waxTall: wax(TALL).mesh(gl), waxLow: wax(LOW).mesh(gl), glass: glass().mesh(gl), wine: wine().mesh(gl), cup: cup().mesh(gl) }; await turn(); scene.stones = STONES.map((k) => slate(k).mesh(gl));
    await scene.ready(files, turn); await turn(); scene.casting();
    return scene;
  }
  /** What stands in the light of each candle and of the sun; it never moves while one looks, so it is worked out once. */
  private casting() {
    const gl = this.gl, { t } = this, one = at([0, 0, 0]), stones = (p: Pose[]) => p.map((q, i): [Mesh, Float32Array] => [this.stones[i], pose(q)]), base: [Mesh, Float32Array][] = [[t.steps, one], [t.leaves, one]];
    const sets: [Float32Array, [Mesh, Float32Array][], number][] = [
      [wide_(add(JARS[0], [0, TALL + 0.55, 0]), [0.5, 0.6, 1.4], 122, 0.8, 46), [...base, ...stones(EVENING), [t.wine, at(GLASS, 0.5)]], 768], [wide_(add(JARS[1], [0, TALL + 0.55, 0]), [-2, RISE + 1.4, -9.4], 122, 0.8, 46), [...base, ...stones(EVENING)], 768],
      [plain([0, 5, -4], SUN, 17, 80), [...base, ...stones(MORNING), ...CUPS.map((c, i): [Mesh, Float32Array] => [t.cup, at(c, i ? 2.7 : -0.4)]), ...JARS.map((j): [Mesh, Float32Array] => [t.waxLow, at(j)]), [t.jar, at(JARS[0])]], 1024]];
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 2);
    this.shades = sets.map(([m, all, D]) => {
      const tex = gl.createTexture() as WebGLTexture, fb = gl.createFramebuffer() as WebGLFramebuffer; gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT16, D, D, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null);
      for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.viewport(0, 0, D, D); gl.clear(gl.DEPTH_BUFFER_BIT);
      const u = this.use('cast'); u.m4('uP', m); for (const [what, where] of all) { u.m4('uPlace', where); draw(gl, what); } return { fb, tex, m };
    });
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl, T = (this.clock += dt), closing = s > 2.4, wide = L.last.w < L.w, box = closing ? this.lastBox() : L.photo, rm = L.room, photoCam = this.photoCam(box), { t } = this;
    const far: Cam = { f: wide ? L.h * 0.92 : L.w * 1.12, x: L.w / 2, y: rm.y + rm.h * 0.52 }, close = closing ? 1 - smooth(3.10, END - 0.05, s) : smooth(0.08, 0.62, s), cam = Stand.between(photoCam, far, close);
    // looking up, the hills are just still there at the foot of the picture
    const up = Math.atan((L.h - (wide ? 0 : 64) - far.y) / far.f) - 3.2 * deg, tip = mix(DIP, up, smooth(0.16, 0.96, s) * (1 - smooth(2.52, 3.45, s))), yaw = clamp(Math.sin(input.yaw) * 0.45 + input.tiltY * 0.2, -0.4, 0.4) * smooth(0.02, 0.2, s) * (1 - smooth(3.6, END, s)) + clamp(input.yaw, -0.16, 0.16) * 0.3, nod = clamp((input.pitch + input.tiltX) * 0.25, -0.10, 0.16);
    const eye = glide(STOOD.map((v) => v[0]), STOOD.map((v) => v[1]), STOOD.map((v) => !!v[2]), s), look = qrot(qmul(axis([0, 1, 0], -yaw), axis([1, 0, 0], tip - nod)), [0, 0, -1]), view = lookAt(eye, add(eye, look), [0, 1, 0]), M = pose(view), back = qconj(view.q), ax = [qrot(back, [1, 0, 0]), qrot(back, [0, 1, 0]), qrot(back, [0, 0, 1])], turned = [0, 1, 2].flatMap((r) => ax.map((a) => a[r]));
    const day = s > 2.3, dawn = much(DAWN, s), sunny = much(SUNNY, s), dusk = 1 - smooth(0.5, 1.3, s), burn = much(CANDLES, s), flick = 1 + 0.045 * Math.sin(T * 7.3) + 0.035 * Math.sin(T * 11.9 + 1) + 0.03 * Math.sin(T * 3.1), night = burn * flick, tall = day ? LOW : TALL, places = day ? MORNING : EVENING, shown = Math.min(1, L.h / 500), steps_ = tip < 0.42 || !wide;

    this.begin();
    const sky = (name: string) => { const u = this.use(name); u.tex('uNoise', 0, this.tex.noise); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v1('uTime', T); u.v3('uCam', [cam.f, cam.x, cam.y]); u.m3('uTurn', turned); u.v1('uDusk', dusk); u.v1('uDawn', dawn); u.v1('uSunny', sunny); u.v1('uLate', smooth(0.9, 2.1, s)); draw(gl, this.quad); };
    // what stands on the ground
    const P = this.lens(cam, 1.2, 2600), one = at([0, 0, 0]), lamps = JARS.map((j) => add(j, [0, tall + WICK + 0.25, 0])), use = (name: string) => {
      const u = this.use(name); u.tex('uNoise', 0, this.tex.noise); (['A', 'B', 'S'] as const).forEach((k, i) => { u.tex('uSh' + k, 1 + i, this.shades[i].tex); u.m4('uCa' + k, this.shades[i].m); }); u.v1('uTime', T); u.v1('uNight', night); u.v1('uDay', sunny); u.v1('uFrost', smooth(0.8, 2.4, s) * 0.8 + 0.12); u.v3('uFrom', eye); u.v3('uLampA', lamps[0]); u.v3('uLampB', lamps[1]); u.v3('uLampCol', LAMP); u.v3('uSun', SUN); u.v3('uSunCol', [1.62, 1.12, 0.66]);
      u.v3('uHi', mix3(mix3([0.030, 0.050, 0.100], [0.070, 0.100, 0.165], dusk), [0.36, 0.41, 0.54], dawn)); u.v3('uLo', mix3([0.026, 0.032, 0.052], [0.23, 0.215, 0.215], dawn)); u.v3('uFar', mix3(mix3([0.010, 0.017, 0.034], [0.026, 0.040, 0.066], dusk), mix3([0.34, 0.29, 0.33], [0.62, 0.53, 0.49], sunny), dawn)); u.v1('uBurn', tall); u.v1('uFlame', 1); u.m4('uP', P); u.m4('uM', M); u.m4('uPlace', one); return u; };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    { const u = use('thing'); u.m4('uPlace', at([-250, 2 * RISE, -430], 0.4)); draw(gl, t.tree); u.m4('uPlace', one); if (steps_) { draw(gl, t.garden); draw(gl, t.steps); draw(gl, t.leaves); JARS.forEach((j) => { u.m4('uPlace', at(j)); draw(gl, day ? t.waxLow : t.waxTall); }); if (day) CUPS.forEach((c, i) => { u.m4('uPlace', at(c, i ? 2.7 : -0.4)); draw(gl, t.cup); }); else { u.m4('uPlace', at(GLASS, 0.5)); draw(gl, t.wine); } } }
    // then the sky, where nothing stands before it
    gl.depthMask(false); sky('sky');
    // the stars, and what they draw
    const seenStars = (1 - smooth(0.35, 0.86, dawn)) * shown;
    if (seenStars > 0.003) {
      const Q = this.lens(cam, 1, 3000), tilt = pose({ p: [0, 0, 0], q: qmul(view.q, axis([1, 0, 0], POLE)) }), hours = much(HOURS, s) * 15 * deg, from = much(FROM, s) * hours, thin = this.dpr * (wide ? 0.95 : 0.80), set = (name: string) => { const u = this.use(name); u.m4('uP', Q); u.m4('uM', tilt); u.v2('uScreen', gl.drawingBufferWidth / 2, gl.drawingBufferHeight / 2); u.v2('uTilt', Math.cos(POLE), Math.sin(POLE)); u.v1('uHead', hours); u.v1('uTail', from); u.v1('uThin', thin); u.v1('uTime', T); const n = much(LINKS, s); u.v2('uNamed', n, n * smooth(0.6, 1.0, s)); u.v1('uPole', smooth(0.95, 1.2, s) * (1 - smooth(1.9, 2.3, s))); u.v1('uMuch', seenStars); return u; };
      this.blend(true, true); if (hours - from > 0.004) { set('trail').v1('uMuch', seenStars * 0.80 * smooth(0.004, 0.10, hours - from)); draw(gl, this.sky.trails); } set('link'); draw(gl, this.sky.links); set('dot'); draw(gl, this.sky.dots); this.blend(false);
    }
    { const foot = cam.y - cam.f * Math.tan(clamp(0.135 - tip + nod, -1.2, 1.2)), H = gl.drawingBufferHeight, y = Math.ceil(clamp(1 - (foot - 12) / L.h) * H); if (y > 0) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, gl.drawingBufferWidth, y); this.blend(true); sky('hill'); this.blend(false); gl.disable(gl.SCISSOR_TEST); } }
    gl.depthMask(true);

    if (steps_) {
      { const u = use('slate'); u.tex('uStone', 4, this.tex.face); u.tex('uMarks', 5, this.tex.marks); u.v1('uHalf', 2); places.forEach((p, i) => { u.v4('uUnder', under(STONES[i])); u.v3('uTile', [(i % 2) * 0.5, i > 1 ? 0.5 : 0, 0.5]); u.v1('uWake', i === 2 && !day ? smooth(0.16, 0.40, s) * 0.9 : i === 1 && day ? 0.5 * (1 - smooth(3.0, 3.5, s)) : 0); u.m4('uPlace', pose(p)); draw(gl, this.stones[i]); }); }
      { const u = use('glass'); this.blend(true, true); gl.depthMask(false); JARS.forEach((j) => { u.v1('uWarm', 1); u.m4('uPlace', at(j)); draw(gl, t.jar); }); if (!day) { u.v1('uWarm', 0); u.m4('uPlace', at(GLASS, 0.5)); draw(gl, t.glass); } gl.depthMask(true); this.blend(false); }
      if (burn > 0.01) for (const j of JARS) { const w = seen(view, add(j, [0.05, tall + 0.10, 0])); this.flame(P, w, 1.05, burn); this.lay(P, [...seen(view, add(j, [0.05, tall + 0.6, 0.1])), 3.4], [0.34 * night, 0.150 * night, 0.045 * night, 0]); }
      this.steam(P, view, T, day);
    }
    gl.disable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
    const frame = closing ? smooth(3.45, END, s) : 1 - smooth(0.12, 0.42, s);
    this.mat(box, closing, frame);
    this.strip(s, mix3(L.paper, NIGHT, smooth(0.14, 0.36, s) * (1 - smooth(3.12, 3.42, s))), closing ? frame : 0);
  }
  private steam(P: Float32Array, view: Pose, T: number, day: boolean) {
    const spots: number[] = [], look: number[] = [], from = day ? CUPS.map((c) => add(c, [0, 2.7, 0])) : [add(GLASS, [0, 3.7, 0])];
    from.forEach((c, n) => { for (let i = 0; i < 16; i++) { const t = (i / 16 + T * 0.065 + n * 0.03) % 1, a = (day ? 0.15 : 0.10) * smooth(0, 0.15, t) * (1 - t) ** 1.2; spots.push(...seen(view, [c[0] + 0.6 * Math.sin(i * 2.4 + n) * (1 - 0.4 * t) + 0.6 * t * Math.sin(t * 4 + T * 0.5 + i * 0.3 + n), c[1] + 5.2 * t, c[2] + 0.5 * Math.cos(i * 1.7)]), 0.45 + 1.25 * t); look.push(...(day ? [0.95 * a, 0.86 * a, 0.78 * a] : [0.55 * a, 0.38 * a, 0.27 * a]), a * 0.8); } });
    this.lay(P, spots, look); this.gl.enable(this.gl.DEPTH_TEST);
  }
}

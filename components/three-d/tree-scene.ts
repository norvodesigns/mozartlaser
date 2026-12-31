// The page of the Christmas coin. The coin leans on the open box of glass balls, before the tree and a window on a night with snow. The
// tree's lights go out, the star leaves the coin, goes round the tree and wakes them one after the other, and takes its place at the top.
// The coin is tossed, shows the name on its back and falls into the box. January: the lid shuts, and a year goes by along its edge. Then
// it opens, and there is the tree again.

import { draw, mesh, type Mesh } from './gl';
import * as S from './tree-shaders';
import { noises, Stand, type Cam } from './kit';
import type { BoardFiles } from './kit-files';
import { FULL_VS, MAT_FS } from './kit-shaders';
import { add, axis, clamp, euler, lookAt, mix, mul, norm, poseMatrix, qconj, qmul, qrot, smooth, sub, type Pose, type V3 } from './math';
import type { Input, Turn } from './stage-engine';
import { glide, much, type Track } from './tracks';
import { balls, box, BULBS, coin, cone, lid, litAt, rise, star, table, TOP, TREE, tree } from './tree-build';

const deg = Math.PI / 180, END = 3.9, TIP = 14 * deg;
/** The camera of the first picture; boards.py has the same numbers. And the one of the last, which sees the star. */
const EYE: V3 = [0.25, 3.6, 9.2], AT: V3 = [0.25, 1.12, -10], EYE_LAST: V3 = [0.25, 3.9, 10.4], AT_LAST: V3 = [0.25, 1.95, -10];
/** The coin: leaning on the box, held in the air, and put away. */
const LEAN: Pose = { p: [0.25, 1.0, 0.39], q: axis([1, 0, 0], -TIP) }, UP: V3 = [0.32, 7.45, -3.35], AWAY: Pose = { p: [0.04, 1.42, -4.05], q: axis([1, 0, 0], -30 * deg) };
const INSIDE: V3 = [0.02, 1.34, -0.50];
const TALL: [number, V3, V3, boolean?][] = [[0, EYE, AT, true], [0.12, EYE, AT, true], [0.42, [0.32, 2.5, 6.3], [0.3, 1.75, 0], true], [0.74, [-0.7, 4.7, 3.4], [0.2, 4.8, -9]], [1.04, [-0.5, 7.9, 1.0], [0.4, 8.5, -10]], [1.30, [0.32, 8.5, 0.9], [0.5, 8.75, -10], true], [1.98, [0.36, 8.45, 0.9], [0.5, 8.65, -10], true], [2.26, [0.15, 4.0, 0.2], [0.1, 1.3, -4.4]], [2.44, INSIDE, [0.1, 6.2, -10.5], true], [3.08, INSIDE, [0.1, 6.2, -10.5], true], [3.34, [0.2, 4.4, 4.4], [0.25, 3.6, -8]], [END - 0.1, EYE_LAST, AT_LAST, true]];
/** On a screen wider than it is high one stands further back at the end, or the star would be over the edge. */
const WIDE = TALL.map((v, i): (typeof TALL)[number] => (i === TALL.length - 1 ? [v[0], [0.25, 5.4, 16.6], [0.25, 5.1, -10], true] : v[1] === INSIDE ? [v[0], INSIDE, [0.1, 4.5, -10.5], true] : v));
const LAMP: Track = [[0.16, 1], [0.44, 0.16], [1.15, 0.22], [1.45, 0.62], [2.00, 0.62], [2.20, 0], [2.72, 0], [2.78, 0.42], [3.08, 0.42], [3.46, 1]];
const DAY: Track = [[2.00, 0], [2.24, 1], [2.72, 1], [2.78, 0]], LIGHTS: Track = [[0.16, 1], [0.38, 0], [0.44, 0], [0.46, 1], [2.00, 1], [2.16, 0], [2.76, 0], [2.80, 1]];
/** How far the box stands open; how brightly the star shines; how it burns while it is still in the wood. */
const LID: Track = [[2.46, 7.5], [2.66, 0], [2.86, 0], [3.06, 7.5]], STAR: Track = [[0.40, 0], [0.46, 0.8], [1.10, 1], [2.00, 1], [2.16, 0.06], [2.76, 0.06], [2.80, 1]], BURN: Track = [[0.22, 0], [0.40, 1], [0.50, 0.25], [0.70, 0]];
type Shade = { fb: WebGLFramebuffer; tex: WebGLTexture; m: Float32Array };
const times = (a: Float32Array, b: Float32Array) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const pose = (p: Pose, size = 1) => { const m = poseMatrix(p, new Float32Array(16)); if (size !== 1) for (let i = 0; i < 12; i++) m[i] *= size; return m; }, FLAT: Pose['q'] = [0, 0, 0, 1], ONE = pose({ p: [0, 0, 0], q: FLAT });
const KEY = norm([0.5, 0.626, 0.598]), HOME = add(LEAN.p, qrot(LEAN.q, [0, 0.446, 0.15])), TRAIL = 40;

export class TreeScene extends Stand {
  private t!: Record<'table' | 'box' | 'lid' | 'balls' | 'coin' | 'twigs' | 'rest' | 'bulbs' | 'cone' | 'star' | 'glows' | 'trail', Mesh>; private shade!: Shade; private cast = '';

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<TreeScene> {
    const scene = new TreeScene(gl);
    scene.make('back', FULL_VS, S.BACK_FS); scene.make('thing', S.THING_VS, S.THING_FS); scene.make('coin', S.THING_VS, S.COIN_FS); scene.make('twig', S.TWIG_VS, S.TWIG_FS); scene.make('bulb', S.BULB_VS, S.BULB_FS); scene.make('glow', S.GLOW_VS, S.GLOW_FS); scene.make('star', S.THING_VS, S.STAR_FS); scene.make('cast', S.CAST_VS, S.CAST_FS); scene.make('mat', FULL_VS, MAT_FS);
    scene.tex.noise = noises(gl);
    await turn(); const tr = tree(gl); await turn(); const bx = box().mesh(gl); await turn(); const quad = new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), ix = new Uint16Array([0, 1, 2, 0, 2, 3]);
    scene.t = { ...tr, table: table().mesh(gl), box: bx, lid: lid().mesh(gl), balls: balls().mesh(gl), coin: coin().mesh(gl), cone: cone().mesh(gl), star: star().mesh(gl),
      glows: mesh(gl, [[0, 2, quad], [1, 4, new Float32Array(BULBS.flatMap((b) => [...b.at, 0.50])), 1], [2, 2, new Float32Array(BULBS.flatMap((b) => [b.order, 0.62])), 1]], ix, BULBS.length), trail: mesh(gl, [[0, 2, quad], [1, 4, new Float32Array(TRAIL * 4), 1], [2, 2, new Float32Array(TRAIL * 2), 1]], ix, TRAIL, true) }; await turn();
    const tex = gl.createTexture() as WebGLTexture, fb = gl.createFramebuffer() as WebGLFramebuffer, D = 1024; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT16, D, D, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null);
    for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const P = new Float32Array(16), half = 10.5, far = 44; P[0] = P[5] = 1 / half; P[10] = -2 / far; P[14] = -1; P[15] = 1; const to: V3 = [0.4, 2.6, -4.6]; scene.shade = { fb, tex, m: times(P, pose(lookAt(add(to, mul(KEY, far / 2)), to, [0, 1, 0]))) };
    await scene.ready(files, turn);
    return scene;
  }
  /** Where the coin is. It is tossed twice, and turned over once in between. */
  private place(s: number, T: number, input: Input): Pose {
    const own = clamp(input.pitch + input.tiltX, -0.6, 0.6), yaw = input.yaw + input.tiltY; if (s < 1.22) return LEAN;
    const spin = (a: number) => axis([1, 0, 0], a), about = (a: number) => axis([0, 1, 0], a);
    if (s < 2.02) { const t = smooth(1.22, 1.56, s), y = mix(LEAN.p[1], UP[1], 1 - (1 - t) ** 1.7), z = mix(LEAN.p[2], UP[2], smooth(0.1, 1, t)), over = smooth(1.60, 1.84, s) * Math.PI; return { p: [mix(LEAN.p[0], UP[0], t), y + 0.05 * Math.sin(T * 0.9) * t, z + 0.9 * Math.sin(Math.PI * t)], q: qmul(qmul(euler(own * t, yaw * t + 0.10 * Math.sin(T * 0.6) * t, 0), about(over)), spin(-TIP * (1 - t) - 4 * Math.PI * t * (2 - t))) }; }
    if (s < 3.1) { const t = clamp((s - 2.02) / 0.24), k = smooth(0, 1, t), land = t >= 1 ? 0.06 * Math.exp(-(s - 2.26) * 22) * Math.sin((s - 2.26) * 60) : 0; return { p: [mix(UP[0], AWAY.p[0], k), mix(UP[1], AWAY.p[1], t * t), mix(UP[2], AWAY.p[2], k)], q: qmul(about(Math.PI * (1 + k)), spin((-30 * deg - 2 * Math.PI) * k + land)) }; }
    const t = smooth(3.1, 3.52, s); return { p: [mix(AWAY.p[0], LEAN.p[0], t), mix(AWAY.p[1], LEAN.p[1], t) + 2.6 * Math.sin(Math.PI * t), mix(AWAY.p[2], LEAN.p[2], smooth(0.1, 0.9, t))], q: spin(mix(-30 * deg, -TIP - 2 * Math.PI, t)) };
  }
  private casting(at: Float32Array, top: Float32Array, still: boolean) {
    const key = still ? 'still' + (at[14] > 0 ? 0 : 1) : ''; if (still && key === this.cast) return; this.cast = key; const gl = this.gl, { t } = this;
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 2); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shade.fb); gl.viewport(0, 0, 1024, 1024); gl.clear(gl.DEPTH_BUFFER_BIT);
    const u = this.use('cast'); u.m4('uP', this.shade.m); u.m4('uPlace', ONE); draw(gl, t.box); draw(gl, t.balls); draw(gl, t.cone); u.m4('uPlace', at); draw(gl, t.coin); u.m4('uPlace', top); draw(gl, t.lid);
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl, T = (this.clock += dt), closing = s > 2.75, wide = L.last.w < L.w, bx = closing ? this.lastBox() : L.photo, rm = L.room, photoCam = this.photoCam(bx), { t } = this;
    const far: Cam = { f: wide ? L.h * mix(0.92, 0.66, smooth(2.12, 2.42, s) * smooth(3.40, 3.10, s)) : L.w * 1.12, x: L.w / 2, y: rm.y + rm.h * 0.5 }, close = closing ? 1 - smooth(3.15, END - 0.1, s) : smooth(0.10, 0.46, s), cam = Stand.between(photoCam, far, close);
    const EYES = wide ? WIDE : TALL, when = EYES.map((v) => v[0]), rest = EYES.map((v) => !!v[3]), goal = glide(when, EYES.map((v) => v[2]), rest, s), eye = glide(when, EYES.map((v) => v[1]), rest, s), free = 1 - smooth(1.2, 1.4, s) * (1 - smooth(3.3, 3.6, s)), swing = clamp(input.yaw, -0.3, 0.3) * 0.22 * free, from = add(goal, qrot(axis([0, 1, 0], -swing), sub(eye, goal))), view = lookAt(from, goal, [0, 1, 0]), M = pose(view), back = qconj(view.q), ax = [qrot(back, [1, 0, 0]), qrot(back, [0, 1, 0]), qrot(back, [0, 0, 1])], turned = [0, 1, 2].flatMap((r) => ax.map((a) => a[r]));
    const way = smooth(0.42, 1.12, s) * 0.35 + clamp((s - 0.42) / 0.70) * 0.65, at = s < 1.12 ? rise(HOME, way) : add(TREE, [0, TOP + 0.80, 0]), shine = much(STAR, s), size = mix(0.176, 0.92, smooth(0.10, 1, way)), lit = s < 0.43 ? 1 : s < 1.12 ? (way > 0.18 ? litAt(at[1]) : 0) : 1, bright = much(LIGHTS, s), lamp = much(LAMP, s), day = much(DAY, s), shut = much(LID, s);
    const starAt = pose({ p: at, q: s < 0.42 ? LEAN.q : qmul(axis([0, 1, 0], 0.22 * Math.sin(T * 0.5) * way + 5 * Math.PI * (1 - way) * way), axis([1, 0, 0], -TIP * (1 - way))) }, size), c = this.place(s, T, input), coinAt = pose(c), lidAt = pose({ p: [mix(0, 8.6, shut / 7.5), 2.30 + 0.5 * smooth(6.5, 7.5, shut), -2.65], q: FLAT }), parked = pose({ p: [-9.6, 0.62, -6.4], q: axis([0, 1, 0], 0.35) }), over = s > 2.3 && s < 3.1, lidIs = over ? lidAt : parked, P = this.lens(cam, 0.16, 70);
    this.casting(coinAt, lidIs, s < 1.22 || s > 3.52);

    this.begin();
    const use = (name: string) => { const u = this.use(name); u.tex('uNoise', 0, this.tex.noise); u.tex('uShade', 1, this.shade.tex); u.tex('uRoom', 2, this.tex.room); u.m4('uCast', this.shade.m); u.v1('uTime', T); u.v1('uLamp', lamp); u.v1('uDay', day); u.v1('uLit', lit); u.v1('uBright', bright); u.v1('uLid', shut); u.v1('uSeam', s > 2.62 && s < 2.90 ? Math.max(0.0001, (s - 2.62) / 0.28) * smooth(0.6, 0.2, shut) : 0); u.v3('uFrom', from); u.v4('uStar', [...at, shine]); u.m4('uP', P); u.m4('uM', M); u.m4('uPlace', ONE); return u; };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    { const u = use('coin'); u.tex('uFace', 3, this.tex.face); u.tex('uBack', 4, this.tex.back); u.v1('uBurn', much(BURN, s)); u.m4('uPlace', coinAt); draw(gl, t.coin); }
    { const u = use('thing'); if (from[1] > 2.4 || over) { u.m4('uPlace', lidIs); draw(gl, t.lid); u.m4('uPlace', ONE); } draw(gl, t.balls); draw(gl, t.box); }
    if (!over || shut > 0.05) { use('twig'); draw(gl, t.twigs); use('thing'); draw(gl, t.rest); use('bulb'); draw(gl, t.bulbs); if (s > 0.42) { const u = use('star'); u.m4('uPlace', starAt); u.v1('uMuch', Math.max(shine, 0.05 + 0.25 * day)); draw(gl, t.star); } use('thing'); draw(gl, t.table); }
    gl.depthMask(false); { const u = use('back'); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v3('uCam', [cam.f, cam.x, cam.y]); u.m3('uTurn', turned); draw(gl, this.quad); }
    this.blend(true, true); { const u = use('glow'); u.v1('uSize', 1); u.v1('uRays', 0); if (bright > 0.01) draw(gl, t.glows); if (s > 0.42) this.tail(s, way, at, shine, T, u); } this.blend(false); gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
    const frame = closing ? smooth(3.50, END, s) : 1 - smooth(0.14, 0.42, s);
    this.mat(bx, closing, frame);
    this.strip(s, L.paper, closing ? frame : 0);
  }

  /** The star's own light in the air, and the sparks it leaves on its way. */
  private tail(s: number, way: number, at: V3, shine: number, T: number, u: ReturnType<Stand['use']>) {
    const gl = this.gl, spots: number[] = [], how: number[] = [], on = s < 1.3 ? smooth(1.3, 1.12, s) : 0;
    for (let i = 0; i < TRAIL; i++) { const r = (i * 0.618) % 1, r2 = (i * 0.755) % 1, r3 = (i * 0.569) % 1, back = way - i * 0.0085 - 0.004; if (back < 0 || on <= 0) { spots.push(0, -50, 0, 0.1); how.push(2, 0); continue; } const old = i / TRAIL, p = add(rise(HOME, back), [(r - 0.5) * 0.7 * old, (r2 - 0.5) * 0.6 * old - 0.5 * old * old, (r3 - 0.5) * 0.7 * old]); spots.push(...p, 0.10 + 0.20 * r * (1 - old)); how.push(2, on * 1.5 * (1 - old) * (0.55 + 0.45 * Math.sin(T * 9 + i * 2.3))); }
    [spots, how].forEach((d, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, this.t.trail.buffers[1 + k]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(d)); }); draw(gl, this.t.trail);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.t.trail.buffers[1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([...at, mix(0.7, 2.9, smooth(0.1, 1, way)) * (1 + 0.03 * Math.sin(T * 1.7))])); gl.bindBuffer(gl.ARRAY_BUFFER, this.t.trail.buffers[2]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([2, 0.55 * shine])); u.v1('uRays', 1); gl.bindVertexArray(this.t.trail.vao); gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_INT, 0, 1);
  }
}

// The page of "A Home in the Ground". The plaque stands on the shelf over a hearth, in the last sun through a round window. In the
// engraving the lamps come on, and from its door outwards the wood gives way to the garden at dusk. In by the open gate, past the
// roses, up the path; the round door opens, and behind it is the room we started from, with the kettle over the fire, and the plaque.

import { draw, mesh, type Mesh } from './gl';
import * as S from './den-shaders';
import { noises, seen, Stand, type Cam } from './kit';
import type { BoardFiles } from './kit-files';
import { FLAME_FS, FLAME_VS, FULL_VS, MAT_FS } from './kit-shaders';
import { beds, bush, CANDLE, CHIMNEY, CUP, DOOR, door, front, hill, INCH, land, oak, room, SHELF, shelf, side, WIDE } from './den-build';
import { add, axis, clamp, lookAt, mix, mix3, mul, norm, poseMatrix, qconj, qmul, qrot, smooth, sub, type Pose, type V3 } from './math';
import { hex } from './hex';
import type { Input, Turn } from './stage-engine';
import { glide } from './tracks';

const deg = Math.PI / 180, END = 4.05, NIGHT = hex('#0f1216');
const inch = (x: number, y: number, z: number): V3 => add(SHELF, [x * INCH, y * INCH, z * INCH]);
/** The plaque leans on the wall over the shelf; boards.py has the same numbers in inches, and the same camera. */
const LEAN = 9 * deg, PLACE: Pose = { p: inch(-0.9, 5 * Math.cos(LEAN) + 0.02, -4.95 - 5 * Math.sin(LEAN)), q: axis([1, 0, 0], -LEAN) }, EYE = inch(1.2, 9.0, 27), AT = inch(-0.5, 5.3, -4.5);
/** On the plaque, in inches from its middle; and where the engraving was seen from, on the plaque and in the garden behind it. */
const onBoard = (v: V3): V3 => mul(qrot(qconj(PLACE.q), sub(v, PLACE.p)), 1 / INCH), FROM: V3 = [0, 0.348, 6.79], STOOD: V3 = [0, 2.02, 8], K = 0.5, DOOR_AT: V3 = [0.076, -0.713, 0];
const garden = (e: V3): V3 => add(STOOD, mul(sub(e, FROM), K)), board = (w: V3): V3 => add(FROM, mul(sub(w, STOOD), 1 / K));
const VIEW: [when: number, eye: V3, at: V3, rest?: boolean][] = [
  [0, garden(onBoard(EYE)), garden(onBoard(AT)), true], [0.10, garden(onBoard(EYE)), garden(onBoard(AT)), true], [0.40, garden([0.03, 0.10, 8.6]), garden([0.03, -0.30, 0])], [0.62, [0, 1.98, 7.55], [0.03, 1.32, 0]], [0.86, [-0.10, 1.05, 5.6], [0.05, 1.0, 0]],
  [1.14, [-0.08, 0.66, 4.05], [0.14, 0.80, 0]], [1.36, [0.08, 0.50, 3.66], [0.74, 0.50, 1.9]], [1.54, [0.10, 0.52, 3.44], [0.76, 0.52, 1.7]], [1.76, [0.05, 0.62, 3.02], [0.46, 0.62, 0.8]], [2.02, [0.06, 0.78, 2.45], [0.10, 0.80, 0]], [2.40, [0.09, 0.86, 1.95], [0.09, 0.82, -1]],
  [2.76, [0.09, 0.92, 0.35], [0.08, 0.86, -3]], [3.08, [0.06, 1.05, -1.25], [0.02, 0.80, -4.3]], [3.44, inch(2.4, 3.6, 46), inch(-0.4, -1.5, -4)], [END, EYE, AT, true],
];
const HOLE = [0.33, 0.63], OPEN = [1.98, 2.56];
type Shade = { fb: WebGLFramebuffer; tex: WebGLTexture; m: Float32Array };
const times = (a: Float32Array, b: Float32Array) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const ONE = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), small = (p: Pose) => { const m = poseMatrix(p, new Float32Array(16)); for (let i = 0; i < 12; i++) if (i % 4 < 3) m[i] *= INCH; return m; };
const ON_SHELF = small({ p: SHELF, q: [0, 0, 0, 1] }), PLATE = small(PLACE), SUN = norm([-0.44, 0.40, 0.80]), WICK = inch(CANDLE[0], CANDLE[1] + 5.95, CANDLE[2]);

export class DenScene extends Stand {
  private things!: { front: Mesh; door: Mesh; bush: Mesh; oak: Mesh; land: Mesh; hill: Mesh; room: Mesh; shelf: Mesh; side: Mesh; plants: Mesh }; private sun!: Shade; private wax!: Shade;

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<DenScene> {
    const scene = new DenScene(gl);
    scene.make('thing', S.THING_VS, S.THING_FS); scene.make('plaque', S.FACE_VS, S.FACE_FS); scene.make('land', S.LAND_VS, S.LAND_FS); scene.make('sky', FULL_VS, S.SKY_FS); scene.make('plant', S.PLANT_VS, S.PLANT_FS); scene.make('fire', S.FIRE_VS, S.FIRE_FS); scene.make('cast', S.CAST_VS, S.CAST_FS); scene.make('flame', FLAME_VS, FLAME_FS); scene.make('mat', FULL_VS, MAT_FS);
    scene.tex.noise = noises(gl);
    await turn(); await scene.building(turn); scene.shades();
    await scene.ready(files, turn);
    return scene;
  }

  private async building(turn: Turn) {
    const gl = this.gl, f = front(); await turn(); const tree = oak(), b = bush(); await turn(); const r = room(); await turn(); const on = shelf(); await turn();
    const at = beds(); for (let i = 0; i < tree.tufts.length; i += 4) at.push(...tree.tufts.slice(i, i + 4), 4, i % 8 ? 1 : -1, 0.25, ((i * 7) % 19) / 19);
    const many = at.length / 8, a = new Float32Array(many * 4), k = new Float32Array(many * 4); for (let i = 0; i < many; i++) for (let j = 0; j < 4; j++) { a[i * 4 + j] = at[i * 8 + j]; k[i * 4 + j] = at[i * 8 + 4 + j]; }
    this.things = { front: f.mesh(gl), door: door().mesh(gl), bush: b.mesh(gl), oak: tree.wood.mesh(gl), land: land().mesh(gl), hill: hill().mesh(gl), room: r.mesh(gl), shelf: on.mesh(gl), side: side().mesh(gl), plants: mesh(gl, [[0, 2, new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1])], [1, 4, a, 1], [2, 4, k, 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), many) };
  }
  /** Two pictures of how far things on the shelf are: from the sun, and from the candle. */
  private shades() {
    const gl = this.gl, N = 1024, make = (m: Float32Array): Shade => {
      const tex = gl.createTexture() as WebGLTexture, fb = gl.createFramebuffer() as WebGLFramebuffer; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT16, N, N, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null);
      for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return { fb, tex, m };
    };
    const mid = inch(0, 9, -3), P = new Float32Array(16); P[0] = P[5] = 1 / 0.40; P[10] = -1 / 1.0; P[14] = -1; P[15] = 1; this.sun = make(times(P, poseMatrix(lookAt(add(mid, SUN), mid, [0, 1, 0]), new Float32Array(16))));
    const Q = new Float32Array(16), n = 0.018, z = 0.9; Q[0] = Q[5] = 1 / Math.tan(66 * deg); Q[10] = -(z + n) / (z - n); Q[11] = -1; Q[14] = (-2 * z * n) / (z - n); this.wax = make(times(Q, poseMatrix(lookAt(WICK, add(WICK, [0.75, -0.18, -0.55]), [0, 1, 0]), new Float32Array(16)))); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  protected async ready(files: Promise<BoardFiles>, turn: Turn) {
    await super.ready(files, turn);
    const gl = this.gl; gl.enable(gl.DEPTH_TEST); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 2);
    for (const { fb, m } of [this.sun, this.wax]) { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, 1024, 1024); gl.clear(gl.DEPTH_BUFFER_BIT); const u = this.use('cast'); u.m4('uP', m); u.m4('uPlace', ON_SHELF); draw(gl, this.things.shelf); u.m4('uPlace', PLATE); draw(gl, this.things.side); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl, T = (this.clock += dt), closing = s > 3.0, wide = L.last.w < L.w, box = closing ? this.lastBox() : L.photo, rm = L.room, photoCam = this.photoCam(box);
    const far: Cam = { f: wide ? L.h * 0.92 : L.w * 1.12, x: L.w / 2, y: rm.y + rm.h * 0.52 }, near = closing ? 1 - smooth(3.30, END, s) : smooth(0.08, 0.52, s), cam = Stand.between(photoCam, far, near);
    const at = VIEW.map((v) => v[0]), rest = VIEW.map((v) => !!v[3]), eye0 = glide(at, VIEW.map((v) => v[1]), rest, s), aim = glide(at, VIEW.map((v) => v[2]), rest, s), arm = sub(eye0, aim);
    const free = 0.35 + 0.65 * Math.min(1, smooth(0.7, 1.0, s)) * (1 - smooth(2.3, 2.6, s)), swing = clamp(Math.sin(input.yaw) * 0.5 + input.tiltY * 0.2, -0.45, 0.45) * free * 0.7, lift = clamp((input.pitch + input.tiltX) * 0.35, -0.10, 0.25) * free, eye = add(aim, qrot(axis([0, 1, 0], swing), add(arm, [0, lift * Math.hypot(...arm) * 0.6, 0]))); if (eye[2] > 0.3 && s > 0.7) eye[1] = Math.max(eye[1], -0.11 * eye[2] + 0.4);
    const hole = clamp((s - HOLE[0]) / (HOLE[1] - HOLE[0])), opened = smooth(OPEN[0], OPEN[1], s), flick = 0.93 + 0.05 * Math.sin(T * 9) * Math.sin(T * 4.1) + 0.03 * Math.sin(T * 15), day = s < HOLE[1] ? 1 : 0;

    /** Everything is drawn from an eye at one place; the room and the garden are one place too. */
    const from = (at: V3, view: Pose, near_: number, inside: boolean, hole_: number[]) => {
      const M = poseMatrix(view, new Float32Array(16)), P = this.lens(cam, near_, inside ? 12 : 60);
      const set = (name: string) => { const u = this.use(name); u.tex('uNoise', 0, this.tex.noise); u.tex('uShadeSun', 1, this.sun.tex); u.tex('uShadeWax', 2, this.wax.tex); u.m4('uCastSun', this.sun.m); u.m4('uCastWax', this.wax.m); u.v3('uSun', SUN); u.v3('uWax', WICK); u.v1('uTime', T); u.v1('uOpen', opened); u.v1('uDay', inside ? day : 0); u.v1('uWake', day ? smooth(0.14, 0.32, s) : 0); u.v3('uFrom', at); u.v3('uHi', [0.150, 0.190, 0.290]); u.v3('uLo', [0.070, 0.066, 0.072]); u.v3('uSkyHi', [0.050, 0.088, 0.205]); u.v3('uSkyLo', [0.80, 0.40, 0.27]); u.v4('uGlow', [0.97 + 0.03 * Math.sin(T * 5), 1, day ? 0.30 * flick : flick, day ? 0 : 1 + 0.03 * Math.sin(T * 7)]); u.v4('uHole', hole_); u.m4('uP', P); u.m4('uM', M); u.m4('uPlace', ONE); u.v1('uInch', 0); u.v1('uDoor', 0); return u; };
      return { M, P, set };
    };
    const { things: t } = this;
    // where the engraved door is on the screen, and how far the hole round it has grown
    let here = eye, room_: Pose = lookAt(eye, aim, [0, 1, 0]), round: [x: number, y: number, r: number, soft: number] = [0, 0, 0, 1];
    if (day) {
      const upright = norm(mix3(qrot(qconj(PLACE.q), [0, 1, 0]), [0, 1, 0], smooth(0.12, 0.5, s))), e = board(eye), q = qmul(lookAt(e, board(aim), upright).q, qconj(PLACE.q)); here = add(PLACE.p, qrot(PLACE.q, mul(e, INCH))); room_ = { q, p: mul(qrot(q, here), -1) };
      const d = seen(room_, add(PLACE.p, qrot(PLACE.q, mul(DOOR_AT, INCH)))), px = cam.f / Math.max(-d[2], 0.01), r = (0.15 + 14 * hole ** 2.3) * INCH * px * this.dpr; if (hole > 0) round = [(cam.x + d[0] * px) * this.dpr, gl.drawingBufferHeight - (cam.y - d[1] * px) * this.dpr, r, r * 0.20 + 14 * this.dpr];
    }
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, [hx, hy, hr, hs] = round, all = day && hole > 0 && Math.hypot(Math.max(hx, W - hx), Math.max(hy, H - hy)) < hr - hs * 2, before = !!day && !all;
    this.begin();

    if (s > HOLE[0] && eye[2] > -0.35) { // the garden
      const view = lookAt(eye, aim, [0, 1, 0]), { P, set } = from(eye, view, 0.06, false, [0, 0, 0, 1]), out = qconj(view.q), ax = [qrot(out, [1, 0, 0]), qrot(out, [0, 1, 0]), qrot(out, [0, 0, 1])], turned = [0, 1, 2].flatMap((r) => ax.map((a) => a[r]));
      if (before) { const R = hr + hs * 2, x = Math.max(0, Math.floor(hx - R)), y = Math.max(0, Math.floor(hy - R)); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, Math.max(0, Math.min(W, Math.ceil(hx + R)) - x), Math.max(0, Math.min(H, Math.ceil(hy + R)) - y)); }
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      { const u = set('thing'); draw(gl, t.front); if (eye[2] < 5.5) draw(gl, t.bush); if (opened > 0) draw(gl, t.room); draw(gl, t.oak); u.v1('uDoor', 1); u.m4('uPlace', poseMatrix({ p: [DOOR[0] - WIDE, DOOR[1], -0.12], q: axis([0, 1, 0], opened * 122 * deg) }, new Float32Array(16))); draw(gl, t.door); }
      if (opened > 0) { const u = set('thing'); u.v1('uInch', 1); u.m4('uPlace', ON_SHELF); draw(gl, t.shelf); u.m4('uPlace', PLATE); draw(gl, t.side); const f = set('plaque'); f.tex('uFace', 3, this.tex.face); f.m4('uPlace', PLATE); draw(gl, this.face); }
      { const u = set('plant'); u.tex('uPlants', 3, this.tex.plants); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); draw(gl, t.plants); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }
      set('land'); draw(gl, t.hill); draw(gl, t.land);
      { const u = set('sky'); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v3('uCam', [cam.f, cam.x, cam.y]); u.m3('uTurn', turned); draw(gl, this.quad); }
      if (opened > 0) this.burning(P, view, flick, T); this.air(P, view, T, s);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST);
    }
    if (before || eye[2] <= -0.35) { // the room
      const { P, set } = from(here, room_, 0.02, true, before && hole > 0 ? round : [0, 0, 0, 1]), view = room_;
      const q = Math.max(0, hr - hs * 2) * 0.7, [x0, x1, y0, y1] = [hx - q, hx + q, hy - q, hy + q].map((v, k) => clamp(Math.round(v), 0, k < 2 ? W : H)), parts = before && q > W * 0.12 ? [[0, y1, W, H], [0, 0, W, y0], [0, y0, x0, y1], [x1, y0, W, y1]] : [[0, 0, W, H]]; // nothing of it is drawn where the hole is
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST);
      for (const [a, b, c, d] of parts) {
        if (c <= a || d <= b) continue; gl.scissor(a, b, c - a, d - b); this.blend(before && hole > 0);
        { const f = set('plaque'); f.tex('uFace', 3, this.tex.face); f.m4('uPlace', PLATE); f.v1('uNear', 1 - smooth(9, 16, Math.hypot(...sub(here, PLACE.p)) / INCH)); draw(gl, this.face); }
        { const u = set('thing'); u.v1('uInch', 1); u.m4('uPlace', PLATE); draw(gl, t.side); u.m4('uPlace', ON_SHELF); draw(gl, t.shelf); u.v1('uInch', 0); u.m4('uPlace', ONE); draw(gl, t.room); }
        if (!before) { this.burning(P, view, flick, T); this.flame(P, seen(view, add(WICK, [0, -0.013, 0])), 0.040, 1); }
        this.steam(P, view, T, before ? 1 - smooth(0.2, 0.3, s) : 1);
      }
      this.blend(false); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST);
    }
    gl.depthFunc(gl.LESS);

    const frame = closing ? smooth(3.58, END, s) : 1 - smooth(0.12, 0.42, s);
    this.mat(box, closing, frame);
    this.strip(s, mix3(L.paper, NIGHT, smooth(0.34, 0.48, s) * (1 - smooth(3.36, 3.62, s))), closing ? frame : 0);
  }

  private burning(P: Float32Array, view: Pose, much: number, T: number) {
    const gl = this.gl, u = this.use('fire'); u.m4('uP', P); u.v4('uAt', [...seen(view, [0.0, 0.09, -4.50]), 0.38]); u.v1('uTime', T); u.v1('uMuch', much * 0.9); this.blend(true, true); gl.depthMask(false); draw(gl, this.face); gl.depthMask(true); this.blend(false);
  }
  /** Steam off the cup on the shelf, and off the kettle. */
  private steam(P: Float32Array, view: Pose, T: number, much: number) {
    if (much <= 0) return; const at: number[] = [], look: number[] = [];
    for (let i = 0; i < 15; i++) { const t = (i / 15 + T * 0.055) % 1, a = 0.17 * much * smooth(0, 0.2, t) * (1 - t) ** 1.2; at.push(...seen(view, inch(CUP[0] + 0.5 * Math.sin(t * 5 + T * 0.4 + i) * t + 0.4 * Math.sin(i * 2.4), 2.3 + 6 * t, CUP[2] + 0.3 * Math.cos(i * 1.7))), (0.35 + 0.95 * t) * INCH); look.push(0.80 * a, 0.72 * a, 0.62 * a, a); }
    for (let i = 0; i < 10; i++) { const t = (i / 10 + T * 0.09) % 1, a = 0.12 * much * smooth(0, 0.15, t) * (1 - t); at.push(...seen(view, [-0.165 - 0.05 * t + 0.02 * Math.sin(t * 7 + i), 0.53 + 0.20 * t, -4.46]), 0.018 + 0.05 * t); look.push(0.7 * a, 0.45 * a, 0.28 * a, a * 0.6); }
    this.lay(P, at, look);
  }
  /** The smoke from the chimney, curling as it is engraved; light round the lanterns; and a few fireflies. */
  private air(P: Float32Array, view: Pose, T: number, s: number) {
    const at: number[] = [], look: number[] = [], put = (v: V3, r: number, c: V3, a = 0) => { const p = seen(view, v); if (p[2] > -0.15) return; at.push(...p, r); look.push(...c, a); };
    for (let i = 0; i < 46; i++) { const t = (i / 46 + T * 0.012) % 1, curl = 2 * Math.PI * (t * 2.6 - T * 0.02), a = 0.62 * smooth(0, 0.05, t) * (1 - t) ** 0.8; put(add(CHIMNEY, [t * 4.3 + 0.20 * Math.sin(curl) * smooth(0, 0.25, t), 0.10 + 1.25 * t ** 0.8 + 0.30 * Math.cos(curl) * smooth(0, 0.2, t), 1.4 * smooth(0, 0.3, t)]), 0.11 + 0.26 * t, [0.50 * a, 0.42 * a, 0.46 * a], a); }
    for (const [v, r] of [[[1.0, 0.76, 2.5], 0.62], [[2.11, 1.19, 1.86], 0.62], [[1.82, 0.97, 0.08], 0.75], [[-1.42, 0.90, 0.08], 0.4]] as [V3, number][]) { const k = 0.075 + 0.01 * Math.sin(T * 5 + r * 9); put(v, r, [1.5 * k, 0.70 * k, 0.24 * k]); }
    const flies = smooth(0.6, 0.9, s); for (let i = 0; i < 16; i++) { const a = flies * Math.max(0, Math.sin(T * (0.9 + 0.07 * i) + i * 2.1)) ** 2, x = ((i * 0.618) % 1) * 5 - 2.6; put([x + 0.25 * Math.sin(T * 0.4 + i), 0.15 + 0.9 * ((i * 0.377) % 1) + 0.12 * Math.sin(T * 0.7 + i * 1.3), 0.9 + 3.6 * ((i * 0.271) % 1) + 0.2 * Math.cos(T * 0.35 + i)], 0.024, [1.25 * a, 1.15 * a, 0.35 * a]); }
    this.lay(P, at, look);
  }
}

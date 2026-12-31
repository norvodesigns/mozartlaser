// What every piece that stands in its own photograph has in common: the photograph's camera, the piece's face and edge, the room
// behind it, and the strip its words stand on. A page's own scene (scenes.ts) builds on this and adds the world its engraving opens into.

import { dataTexture, draw, finish, mesh, program, texture, type Mesh, type Program } from './gl';
import * as S from './kit-shaders';
import { axis, clamp, euler, mix, mixPose, poseMatrix, qmul, qrot, add, smooth, type Pose, type V3 } from './math';
import type { BoardData, BoardFiles } from './kit-files';
import type { Box, Input, Layout, Scene, Turn } from './stage-engine';

/** How far down the photograph's top edge dissolves on a phone. The same in the stylesheet (.stage__photo img). */
const SOFT = 36;

/** A camera on the stage: its focal length in css pixels, and the point of the stage it looks at. */
export type Cam = { f: number; x: number; y: number };
export type Light = { key: V3; keyCol: V3; hi: V3; lo: V3; fall?: number };
export type Use = ReturnType<Stand['use']>;

/** What the photographs were taken in: a window up on the left, and a pale room. */
export const DAYLIGHT: Light = { key: [-6, 9, 4], keyCol: [0.50, 0.48, 0.45], hi: [0.62, 0.62, 0.62], lo: [0.52, 0.51, 0.49] };
export const mixLight = (a: Light, b: Light, t: number): Light => {
  const m = (x: V3, y: V3): V3 => [mix(x[0], y[0], t), mix(x[1], y[1], t), mix(x[2], y[2], t)];
  return { key: m(a.key, b.key), keyCol: m(a.keyCol, b.keyCol), hi: m(a.hi, b.hi), lo: m(a.lo, b.lo), fall: mix(a.fall ?? 0, b.fall ?? 0, t) };
};

export abstract class Stand implements Scene {
  protected progs: Record<string, Program> = {};
  protected tex: Record<string, WebGLTexture> = {};
  protected layout!: Layout;
  protected clock = 0;
  protected data!: BoardData;
  protected quad: Mesh;
  protected marks: Mesh;
  protected shelf!: Pose;
  protected over = false;
  protected face!: Mesh;
  protected edge!: Mesh;

  protected constructor(protected gl: WebGL2RenderingContext) {
    this.make('room', S.FULL_VS, S.ROOM_FS); this.make('face', S.FACE_VS, S.FACE_FS); this.make('edge', S.EDGE_VS, S.EDGE_FS);
    this.make('mark', S.MARK_VS, S.MARK_FS); this.make('strip', S.FULL_VS, S.STRIP_FS);
    this.quad = mesh(gl, [[0, 2, new Float32Array([-1, -1, 3, -1, -1, 3])]], new Uint16Array([0, 1, 2]));
    const N = 160;
    this.marks = mesh(gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])], [1, 4, new Float32Array(N * 4), 1], [2, 4, new Float32Array(N * 4), 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), N, true);
  }

  /** The driver starts on a program at once, while the pictures arrive. */
  protected make(name: string, vs: string, fs: string) { this.progs[name] = program(this.gl, vs, fs); }

  /** Puts the pictures on the chip and waits for the programs, giving the page its turn in between. */
  protected async ready(files: Promise<BoardFiles>, turn: Turn) {
    const gl = this.gl, { data, pictures, later } = await files;
    this.data = data;
    this.build();
    for (const [k, p] of Object.entries(pictures)) { await turn(); this.tex[k] = this.put(k, p); }
    for (const [k, coming] of later) {
      coming.then(async (p) => { await turn(); if (!this.over) this.tex[k] = this.put(k, p); }).catch(() => undefined);
    }
    await turn();
    // Asking too soon whether a program is done would hold up the page.
    const all = Object.values(this.progs), done = gl.getExtension('KHR_parallel_shader_compile')?.COMPLETION_STATUS_KHR;
    if (done) {
      for (let i = 0; i < 300 && !all.every((p) => gl.getProgramParameter(p.p, done)); i++) await new Promise((r) => setTimeout(r, 16));
    }
    for (const p of all) { finish(gl, p); await turn(); }
  }

  /** The room is read as it is on the page; everything else is light. */
  protected put(name: string, p: TexImageSource) {
    const gl = this.gl, room = name === 'photo' || name === 'page' || name === 'order';
    return texture(gl, p, room ? gl.RGBA8 : gl.SRGB8_ALPHA8, gl.RGBA, name !== 'page');
  }

  protected build() {
    const gl = this.gl, { size: [w, h, r, thick], rot: [rx, ry, rz], pos } = this.data, ra = Math.hypot(rx, ry, rz) || 1;
    this.shelf = { p: pos as V3, q: axis([rx / ra, ry / ra, rz / ra], ra) };
    this.face = mesh(gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])]], new Uint16Array([0, 1, 2, 1, 3, 2]));
    const pos_: number[] = [], nor: number[] = [], ix: number[] = [], loop: [number, number, number, number][] = [], W = w / 2, H = h / 2, bend = r > 0.5 ? 40 : 6;
    [[W - r, H - r], [-W + r, H - r], [-W + r, -H + r], [W - r, -H + r]].forEach(([cx, cy], q) => {
      for (let k = 0; k <= bend; k++) { const a = ((q + k / bend) * Math.PI) / 2; loop.push([cx + r * Math.cos(a), cy + r * Math.sin(a), Math.cos(a), Math.sin(a)]); }
    });
    loop.forEach(([x, y, u, v]) => { pos_.push(x, y, 0, x, y, -thick); nor.push(u, v, 0, u, v, 0); });
    loop.forEach((_, i) => { const a = i * 2, b = ((i + 1) % loop.length) * 2; ix.push(a, a + 1, b, b, a + 1, b + 1); });
    const back = pos_.length / 3;
    loop.forEach(([x, y]) => { pos_.push(x, y, -thick); nor.push(0, 0, -1); });
    for (let i = 1; i < loop.length - 1; i++) ix.push(back, back + i + 1, back + i);
    this.edge = mesh(gl, [[0, 3, new Float32Array(pos_)], [1, 3, new Float32Array(nor)]], new Uint16Array(ix));
  }

  // ------------------------------------------------------------ staging

  resize(canvas: HTMLCanvasElement, layout: Layout, dpr: number) {
    this.layout = layout;
    const w = Math.round(layout.w * dpr), h = Math.round(layout.h * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  finish() { this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, new Uint8Array(4)); }
  dispose() { this.over = true; this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  abstract frame(s: number, dt: number, input: Input): void;

  /** object-fit: cover, held to the top. */
  protected cover(r: Box) {
    const [pw, ph] = this.data.photo, k = Math.max(r.w / pw, r.h / ph);
    return { x: r.x + (r.w - pw * k) / 2, y: r.y, k };
  }
  /** The photograph's own camera, wherever the page has put the photograph. */
  protected photoCam(box: Box): Cam {
    const c = this.cover(box), [pw, ph] = this.data.photo;
    return { f: this.data.focal * c.k, x: c.x + (pw / 2) * c.k, y: c.y + (ph / 2) * c.k };
  }
  /** Where the photograph is at the end. On a wide screen it is larger than its frame, so it is moved up until the piece is in the middle. */
  protected lastBox(): Box {
    const { last, w, h } = this.layout;
    if (last.w >= w) return last;
    const [pw, ph] = this.data.photo, k = Math.max(last.w / pw, last.h / ph), [, y, z] = this.shelf.p, mid = (ph / 2 + (this.data.focal * y) / z) * k, up = clamp(mid - h * 0.54, 0, ph * k - h);
    return { x: last.x, y: last.y - up, w: last.w, h: last.h + up };
  }
  /** The story's camera. */
  protected roomCam(): Cam { const L = this.layout; return { f: L.lens, x: L.room.x + L.room.w / 2, y: L.room.y + L.room.h / 2 }; }
  protected static between(a: Cam, b: Cam, t: number): Cam { return { f: mix(a.f, b.f, t), x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) }; }

  /** Straight in front of the camera, filling so much of a box; and turned a little, moving a little, if `sway`. */
  protected hang(cam: Cam, r: Box, fill: number, turn = 0, input?: Input, sway = 1): Pose {
    const [w, h] = this.data.size, d = cam.f / Math.min((r.h * fill) / h, (r.w * fill) / w), T = this.clock;
    const pitch = (input ? input.pitch + input.tiltX : 0) + sway * 0.05 * Math.sin(T * 0.7), roll = sway * 0.012 * Math.sin(T * 0.5);
    return {
      p: [((r.x + r.w / 2 - cam.x) / cam.f) * d, (-(r.y + r.h / 2 - cam.y) / cam.f) * d, -d],
      q: qmul(euler(pitch, 0, roll), axis([0, 1, 0], turn + (input ? input.yaw + input.tiltY : 0))),
    };
  }
  /** On its way from one pose to another it comes towards you a little. */
  protected static carry(a: Pose, b: Pose, t: number, near: number): Pose {
    const m = mixPose(a, b, t);
    return { q: m.q, p: add(m.p, [0, 0, near * Math.sin(Math.PI * clamp(t)) * (1 - smooth(0.6, 1, t))]) };
  }

  /** The projection, off centre, so that it agrees with where on the page the camera looks. */
  protected lens(cam: Cam, near: number, far: number): Float32Array {
    const L = this.layout, P = new Float32Array(16);
    P[0] = (2 * cam.f) / L.w; P[5] = (2 * cam.f) / L.h;
    P[8] = -((2 * cam.x) / L.w - 1); P[9] = -(1 - (2 * cam.y) / L.h);
    P[10] = -(far + near) / (far - near); P[11] = -1; P[14] = (-2 * far * near) / (far - near);
    return P;
  }

  // ------------------------------------------------------------ drawing

  use(name: string) {
    const gl = this.gl, { p, u } = this.progs[name];
    gl.useProgram(p);
    const v1 = (k: string, v: number) => { if (u[k]) gl.uniform1f(u[k], v); };
    const v2 = (k: string, a: number, b: number) => { if (u[k]) gl.uniform2f(u[k], a, b); };
    const v3 = (k: string, v: readonly number[]) => { if (u[k]) gl.uniform3f(u[k], v[0], v[1], v[2]); };
    const v4 = (k: string, v: readonly number[]) => { if (u[k]) gl.uniform4f(u[k], v[0], v[1], v[2], v[3]); };
    const m4 = (k: string, v: Float32Array) => { if (u[k]) gl.uniformMatrix4fv(u[k], false, v); };
    /** Nine numbers, row by row. */
    const m3 = (k: string, h: readonly number[]) => { if (u[k]) gl.uniformMatrix3fv(u[k], false, [h[0], h[3], h[6], h[1], h[4], h[7], h[2], h[5], h[8]]); };
    const tex = (k: string, unit: number, t: WebGLTexture) => { if (!u[k]) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[k], unit); };
    const light = (l: Light) => { v3('uKey', l.key); v3('uKeyCol', l.keyCol); v3('uAmbHi', l.hi); v3('uAmbLo', l.lo); v1('uFall', l.fall ?? 0); };
    return { v1, v2, v3, v4, m3, m4, tex, light };
  }

  protected begin() {
    const gl = this.gl;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
  }
  protected get dpr() { return this.gl.drawingBufferWidth / this.layout.w; }
  /** Lays what follows over what is there, by its own alpha, or as light and cover already worked out (`ready`). */
  protected blend(on: boolean, ready = false) {
    const gl = this.gl;
    if (!on) { gl.disable(gl.BLEND); return; }
    gl.enable(gl.BLEND); gl.blendFuncSeparate(ready ? gl.ONE : gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
  }

  /** The photograph, or the flat colour behind a piece held up. */
  protected room(o: { cam: Cam; box: Box; pose: Pose; plate: number; roam?: number; blur?: number; shadow?: number; tint?: V3; flat?: number; a?: V3; b?: V3; closing: boolean; light?: V3; rect?: [number, number]; lamp?: { at: [number, number, number, number]; col: V3 }; paper?: V3 }) {
    const L = this.layout, d = this.data, c = this.cover(o.box), { v1, v2, v3, v4, m3, m4, tex } = this.use('room'), M = new Float32Array(16);
    tex('uPhoto', 0, this.tex.photo); tex('uPage', 1, this.tex.page);
    v2('uView', L.w, L.h); v2('uPhotoSize', d.photo[0], d.photo[1]); v1('uDpr', this.dpr); v3('uPaper', o.paper ?? L.paper.map((c, i) => c * (o.tint?.[i] ?? 1)));
    v4('uCover', [c.x, c.y, c.k, o.box.y]); v2('uRect', o.rect?.[0] ?? o.box.x, o.rect?.[1] ?? o.box.x + o.box.w); v1('uSoft', !L.air ? 0.001 : o.closing ? L.air * 0.7 : SOFT);
    v3('uCam', [o.cam.f, o.cam.x, o.cam.y]); m4('uBoard', poseMatrix(o.pose, M)); m4('uRest', poseMatrix(this.shelf, new Float32Array(16))); m3('uTo', d.toPhoto);
    v3('uHalf', [d.size[0] / 2, d.size[1] / 2, d.size[2]]); v3('uSunAt', o.light ?? DAYLIGHT.key);
    v1('uPlate', o.plate); v1('uRoam', o.roam ?? 0); v1('uBlur', o.blur ?? 0); v1('uShadow', o.shadow ?? 0); v3('uTint', o.tint ?? [1, 1, 1]);
    v4('uLampAt', o.lamp?.at ?? [0, 0, 1, 0]); v3('uLampCol', o.lamp?.col ?? [0, 0, 0]);
    v1('uFlat', o.flat ?? 0); v3('uFlatA', o.a ?? L.paper); v3('uFlatB', o.b ?? o.a ?? L.paper);
    v2('uGlow', L.room.x + L.room.w / 2, L.room.y + L.room.h * 0.45);
    draw(this.gl, this.quad);
  }

  /** The piece itself. `real`: how far it is still the photograph's own; `melt`: how far it has given way to what lies behind it, all but a `rim` so wide. */
  protected board(o: { cam: Cam; pose: Pose; light: Light; real?: number; tint?: V3; melt?: number; edge?: number; side?: [V3, V3]; grain?: number; coat?: number; face?: WebGLTexture; px?: [number, number]; rim?: number; only?: 'edge' | 'face' }) {
    const gl = this.gl, d = this.data, M = poseMatrix(o.pose, new Float32Array(16)), P = this.lens(o.cam, 0.5, 120), size = [d.size[0] / 2, d.size[1] / 2, d.size[2], d.size[3]];
    gl.enable(gl.DEPTH_TEST); this.blend(true);
    if ((o.edge ?? 1) > 0.01 && o.only !== 'face') {
      const { v1, v3, m4, light } = this.use('edge'), [a, b] = o.side ?? [[0.42, 0.25, 0.13], [0.66, 0.45, 0.27]];
      m4('uP', P); m4('uM', M); light(o.light); v1('uShown', o.edge ?? 1); v3('uSideA', a); v3('uSideB', b);
      draw(gl, this.edge);
    }
    if (o.only === 'edge') { this.blend(false); gl.disable(gl.DEPTH_TEST); return; }
    const { v1, v2, v3, v4, m3, m4, tex, light } = this.use('face');
    m4('uP', P); m4('uM', M); light(o.light); v4('uSize', size); tex('uFace', 0, o.face ?? this.tex.face); tex('uPhoto', 1, this.tex.photo);
    v1('uPhotoMix', o.real ?? 0); v3('uTint', o.tint ?? [1, 1, 1]); v2('uPhotoSize', d.photo[0], d.photo[1]); m3('uTo', d.toPhoto);
    v1('uGrain', o.grain ?? 1.1); v1('uCoat', o.coat ?? 0.35); v1('uMelt', o.melt ?? 0); v1('uRim', o.rim ?? 0); v2('uPx', o.px?.[0] ?? 1.2 / 1280, o.px?.[1] ?? 1.2 / 1024);
    if (this.tex.order) tex('uOrder', 2, this.tex.order); v1('uOrdered', this.tex.order ? 1 : 0);
    draw(gl, this.face);
    this.blend(false); gl.disable(gl.DEPTH_TEST);
  }

  /** Small soft lights: place and size, then colour and cover, four numbers each. */
  protected lay(P: Float32Array, at: number[], look: number[]) {
    const gl = this.gl;
    if (!at.length) return;
    [at, look].forEach((d, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, this.marks.buffers[1 + i]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(d)); });
    this.use('mark').m4('uP', P);
    this.blend(true, true); gl.depthMask(false);
    draw(gl, this.marks, at.length / 4);
    gl.depthMask(true); this.blend(false);
  }

  /** Where a point of the photograph lies on the piece, as if the wall were as near as the piece is (`roam` in `room`). */
  protected onWall(x: number, y: number): V3 {
    const h = this.data.fromPhoto, [w, t] = this.data.size, k = h[6] * x + h[7] * y + h[8];
    return [((h[0] * x + h[1] * y + h[2]) / k - 0.5) * w, (0.5 - (h[3] * x + h[4] * y + h[5]) / k) * t, 0];
  }
  /** A candle's flame: `at` in front of the camera, so and so high. */
  protected flame(P: Float32Array, at: V3, high: number, much: number) {
    if (much <= 0.01) return;
    const { v1, v4, m4 } = this.use('flame');
    m4('uP', P); v4('uAt', [...at, high]); v1('uTime', this.clock); v1('uMuch', much);
    this.blend(true, true); draw(this.gl, this.face); this.blend(false);
  }

  /** Where a scene draws its first picture itself: the page's colour round the photograph's box, `much` of it. Needs the program `mat`. */
  protected mat(box: Box, closing: boolean, much: number) {
    if (much <= 0.002) return;
    const L = this.layout, u = this.use('mat');
    u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v3('uPaper', L.paper); u.v2('uRect', box.x, box.x + box.w); u.v1('uTop', box.y); u.v1('uSoft', !L.air ? 0.001 : closing ? L.air * 0.7 : SOFT); u.v1('uMuch', much);
    this.blend(true); draw(this.gl, this.quad); this.blend(false);
  }

  /** Everything dissolves before the line of words, into the flat colour it stands on. */
  protected strip(s: number, colour: V3, back: number) {
    const gl = this.gl, L = this.layout, wide = L.last.w < L.w, on = L.air > 0 ? smooth(0.26, 0.42, s) * (wide ? 1 - smooth(0.4, 0.9, back) : 1) : 0;
    if (on <= 0.002) return;
    const { v1, v2, v3 } = this.use('strip'), top = Math.ceil(L.air * 1.85 * (gl.drawingBufferHeight / L.h));
    v2('uView', L.w, L.h); v1('uDpr', this.dpr); v2('uAir', L.air, on); v3('uPaper', colour);
    this.blend(true);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, gl.drawingBufferHeight - top, gl.drawingBufferWidth, top); // only as far down as it reaches
    draw(gl, this.quad);
    gl.disable(gl.SCISSOR_TEST); this.blend(false);
    gl.bindVertexArray(null);
  }
}

/**
 * A picture drawn on the side, smaller than the screen. It began as what still water shows: the world drawn a second time upside
 * down, kept as it looks on the screen, and nothing where the sky is. It also holds clouds, which are soft and dear to draw.
 */
export class Pool {
  readonly tex: WebGLTexture;
  private fb: WebGLFramebuffer; private deep: WebGLRenderbuffer; private w = 0; private h = 0;
  /** `part`: how much smaller than the screen it is drawn. */
  constructor(private gl: WebGL2RenderingContext, private part = 2) {
    this.tex = gl.createTexture() as WebGLTexture; this.fb = gl.createFramebuffer() as WebGLFramebuffer; this.deep = gl.createRenderbuffer() as WebGLRenderbuffer;
  }
  begin() {
    const gl = this.gl, w = Math.max(2, Math.round(gl.drawingBufferWidth / this.part)), h = Math.max(2, Math.round(gl.drawingBufferHeight / this.part));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    if (w !== this.w || h !== this.h) {
      this.w = w; this.h = h;
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.deep); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.deep);
    }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }
  end() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); }
}

/** Where a point of the world is before a camera placed like `pose`. */
export const seen = (pose: Pose, v: V3): V3 => add(qrot(pose.q, v), pose.p);

/**
 * Clouds, fog and waves out of one small picture made here: four kinds of noise that repeat without a seam, each finer than
 * the one before.
 */
export function noises(gl: WebGL2RenderingContext, N = 256): WebGLTexture {
  let a = 12345;
  const rnd = () => ((a = (a * 16807) % 2147483647) / 2147483647), px = new Uint8Array(N * N * 4);
  const layer = (cells: number, octaves: number, c: number) => {
    const sum = new Float32Array(N * N);
    let weight = 1;
    for (let o = 0, n = cells; o < octaves; o++, n *= 2, weight *= 0.52) {
      const g = Float32Array.from({ length: n * n }, rnd), k = n / N;
      for (let y = 0; y < N; y++) {
        const v = y * k, j = Math.floor(v), fy = v - j, wy = fy * fy * (3 - 2 * fy), r0 = j * n, r1 = ((j + 1) % n) * n;
        for (let x = 0; x < N; x++) {
          const u = x * k, i = Math.floor(u), fx = u - i, wx = fx * fx * (3 - 2 * fx), i1 = (i + 1) % n;
          const p = g[r0 + i] + (g[r0 + i1] - g[r0 + i]) * wx, q = g[r1 + i] + (g[r1 + i1] - g[r1 + i]) * wx;
          sum[y * N + x] += (p + (q - p) * wy) * weight;
        }
      }
    }
    let lo = 1e9, hi = -1e9;
    for (const v of sum) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < sum.length; i++) px[i * 4 + c] = Math.round((255 * (sum[i] - lo)) / (hi - lo));
  };
  layer(4, 5, 0); layer(7, 5, 1); layer(16, 4, 2); layer(32, 3, 3);
  const t = gl.createTexture() as WebGLTexture;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}
export { dataTexture };

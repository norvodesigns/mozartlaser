// The homepage, drawn live. The pieces stand in a ring on the page. The ship board comes forward out of it,
// its face gives way to a sea at sundown, the camera goes through and the ship passes close by, and the sun's
// light grows until it is the page again, with the ring standing on it for a finger to turn.

import { galleon } from './galleon';
import { draw, finish, mesh, program, texture, type Mesh, type Program } from './gl';
import data from './home.json';
import type { Files } from './home-files';
import * as S from './home-shaders';
import { PLACES, type Piece } from './home-story';
import { hex } from './hex';
import {
  add, clamp, curve, ease, euler, lookAt, mix, mix3, mixPose, mul, norm, poseMatrix, qconj, qmul, qrot, smooth, type Pose, type Q4, type V3,
} from './math';
import type { Input, Layout, Scene, Turn } from './stage-engine';

const INK = hex('#0d0a09');
/** Where the sun stands over the sea. */
const SUN = norm([-0.20, 0.115, -1]);
/** The sea camera: at which place in the story it is where, and what it looks at. The ship lies at the middle, bow along +x. */
const AT: [s: number, eye: V3, to: V3][] = [
  [0.5, [17.6, 3.1, 17.0], [0.9, 5.1, 0]], [1.12, [16.8, 2.9, 16.2], [0.9, 5.0, 0]], [1.62, [12.6, 1.7, 11.0], [1.3, 4.5, 0]], [2.05, [9.6, 1.0, 6.4], [2.4, 3.8, 0]],
  [2.4, [4.4, 1.3, 7.0], [0.2, 4.6, 0]], [2.75, [-3.4, 2.0, 9.0], [-3.6, 4.4, 0]], [3.05, [-10.5, 2.8, 9.5], [-11.6, 4.2, 0]], [3.4, [-13.5, 3.2, 8.5], [-15.4, 4.4, 0]],
];
type Spot = { x: number; y: number; r: number; z: number };

export class HomeScene implements Scene {
  private gl: WebGL2RenderingContext;
  private progs: Record<'page' | 'piece' | 'mark' | 'sky' | 'sea' | 'ship' | 'rope' | 'over', Program>;
  private tex!: Record<'board' | 'atlas', WebGLTexture>;
  private quad!: Mesh;
  private solids!: Mesh[];
  private marks!: Mesh;
  private sea!: Mesh;
  private ship!: Mesh;
  private ropes!: Mesh;
  private layout!: Layout;
  private P = new Float32Array(16);
  private clock = 0;
  private spots: Spot[] = []; // where each piece was last drawn, for a tap

  /** `ring`: the pieces, from the front round. The first is the ship board. */
  static async load(gl: WebGL2RenderingContext, files: Promise<Files>, turn: Turn, ring: Piece[]): Promise<HomeScene> {
    const scene = new HomeScene(gl, ring); // the driver starts on the programs while the pictures arrive
    scene.build();
    await turn();
    scene.launch();
    const { board, atlas } = await files;
    await turn();
    const b = texture(gl, board, gl.SRGB8_ALPHA8, gl.RGBA);
    await turn();
    scene.tex = { board: b, atlas: texture(gl, atlas, gl.SRGB8_ALPHA8, gl.RGBA) };
    await turn();
    const done = gl.getExtension('KHR_parallel_shader_compile')?.COMPLETION_STATUS_KHR;
    if (done) {
      for (let i = 0; i < 300 && !Object.values(scene.progs).every((p) => gl.getProgramParameter(p.p, done)); i++) await new Promise((r) => setTimeout(r, 16));
    }
    for (const p of Object.values(scene.progs)) { finish(gl, p); await turn(); }
    return scene;
  }

  private constructor(gl: WebGL2RenderingContext, private ring: Piece[]) {
    this.gl = gl;
    this.progs = {
      page: program(gl, S.FULL_VS, S.PAGE_FS), piece: program(gl, S.PIECE_VS, S.PIECE_FS), mark: program(gl, S.MARK_VS, S.MARK_FS),
      sky: program(gl, S.FULL_VS, S.SKY_FS), sea: program(gl, S.SEA_VS, S.SEA_FS), ship: program(gl, S.SHIP_VS, S.SHIP_FS),
      rope: program(gl, S.ROPE_VS, S.ROPE_FS), over: program(gl, S.FULL_VS, S.OVER_FS),
    };
  }

  private build() {
    const gl = this.gl;
    this.quad = mesh(gl, [[0, 2, new Float32Array([-1, -1, 3, -1, -1, 3])]], new Uint16Array([0, 1, 2]));
    this.solids = this.ring.map((p) => this.solid(p));
    const N = 96;
    this.marks = mesh(gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])], [1, 4, new Float32Array(N * 4), 1], [2, 4, new Float32Array(N * 4), 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), N, true);
  }

  private launch() {
    const gl = this.gl, g = galleon();
    this.ship = mesh(gl, [[0, 3, g.pos], [1, 3, g.nor], [2, 4, g.is]], g.index);
    this.ropes = mesh(gl, [[0, 2, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1])], [1, 3, g.from, 1], [2, 3, g.to, 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), g.ropes);
    // the water, laid out from the camera: close-set where it is near, wider and wider out to the horizon
    const R = 190, A = 130, at = new Float32Array((R + 1) * (A + 1) * 2), ix = new Uint32Array(R * A * 6);
    for (let i = 0, o = 0; i <= R; i++) for (let j = 0; j <= A; j++) { at[o++] = 0.25 * Math.pow(2600, Math.pow(i / R, 0.92)); at[o++] = (j / A - 0.5) * 2.5; }
    for (let i = 0, o = 0; i < R; i++) for (let j = 0; j < A; j++, o += 6) { const a = i * (A + 1) + j, c = a + A + 1; ix.set([a, a + 1, c, a + 1, c + 1, c], o); }
    this.sea = mesh(gl, [[0, 2, at]], ix);
  }

  /** A board cut to its outline: face, back and edge. */
  private solid({ w, h, thick, corner }: Piece): Mesh {
    const R = Math.min(corner, w / 2, h / 2), K = R > 0.9 ? 18 : 6, ring: [number, number, number, number][] = [];
    [[w / 2 - R, h / 2 - R], [-w / 2 + R, h / 2 - R], [-w / 2 + R, -h / 2 + R], [w / 2 - R, -h / 2 + R]].forEach(([cx, cy], q) => {
      for (let k = 0; k <= K; k++) { const a = ((q + k / K) * Math.PI) / 2; ring.push([cx + R * Math.cos(a), cy + R * Math.sin(a), Math.cos(a), Math.sin(a)]); }
    });
    const pos: number[] = [], nor: number[] = [], ix: number[] = [], n = ring.length;
    const flat = (z: number, up: number) => {
      const c = pos.length / 3;
      pos.push(0, 0, z); nor.push(0, 0, up);
      ring.forEach(([x, y]) => { pos.push(x, y, z); nor.push(0, 0, up); });
      for (let i = 0; i < n; i++) ix.push(c, c + 1 + i, c + 1 + ((i + 1) % n));
    };
    flat(0, 1); flat(-thick, -1);
    const c = pos.length / 3;
    ring.forEach(([x, y, u, v]) => { pos.push(x, y, 0, x, y, -thick); nor.push(u, v, 0, u, v, 0); });
    for (let i = 0; i < n; i++) { const a = c + i * 2, b = c + ((i + 1) % n) * 2; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    return mesh(this.gl, [[0, 3, new Float32Array(pos)], [1, 3, new Float32Array(nor)]], new Uint16Array(ix));
  }

  // ------------------------------------------------------------ staging

  resize(canvas: HTMLCanvasElement, layout: Layout, dpr: number) {
    this.layout = layout;
    const w = Math.round(layout.w * dpr), h = Math.round(layout.h * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  finish() { this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, new Uint8Array(4)); }

  /** Which piece is at this place on the stage, if any. */
  pick(x: number, y: number): number {
    let best = -1, z = Infinity;
    this.spots.forEach((p, i) => { if (Math.hypot(p.x - x, p.y - y) < p.r && p.z < z) { best = i; z = p.z; } });
    return best;
  }

  private use(p: Program) {
    const gl = this.gl, u = p.u;
    gl.useProgram(p.p);
    return {
      f: (k: string, ...v: number[]) => { const l = u[k]; if (!l) return; if (v.length === 1) gl.uniform1f(l, v[0]); else if (v.length === 2) gl.uniform2f(l, v[0], v[1]); else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]); else gl.uniform4f(l, v[0], v[1], v[2], v[3]); },
      m: (k: string, v: Float32Array) => { if (u[k]) gl.uniformMatrix4fv(u[k], false, v); },
      t: (k: string, unit: number, t: WebGLTexture) => { if (!u[k]) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[k], unit); },
    };
  }

  /** The projection for a camera whose middle lies anywhere on the stage. */
  private project(cam: { f: number; x: number; y: number }, near: number, far: number) {
    const L = this.layout, P = this.P;
    P.fill(0);
    P[0] = (2 * cam.f) / L.w; P[5] = (2 * cam.f) / L.h; P[8] = -((2 * cam.x) / L.w - 1); P[9] = -(1 - (2 * cam.y) / L.h);
    P[10] = -(far + near) / (far - near); P[11] = -1; P[14] = (-2 * far * near) / (far - near);
  }

  /** The height of the sea at a place, by the same swells the shader has. */
  private water(x: number, z: number, t: number, calm: number) {
    return S.SWELLS.slice(0, 4).reduce((y, [dx, dz, long, tall]) => { const k = 6.2832 / long; return y + tall * calm * Math.cos(k * (dx * x + dz * z) - Math.sqrt(9.8 * k) * 0.62 * t); }, 0);
  }

  frame(s: number, dt: number, input: Input) {
    const gl = this.gl, L = this.layout, B = PLACES, ring = this.ring, wide = L.w > 960;
    this.clock += dt;
    const T = this.clock, near = gl.drawingBufferWidth / L.w, bright = L.paper[1] > 0.4;

    // ---- the ring's own camera is tied to the picture on the first screen, so the two agree to the pixel
    const again = smooth(B.ring, B.ring + 0.62, s), H = again > 0 ? L.last : L.hero;
    const ringCam = { f: H.h * 1.5, x: H.x + H.w / 2, y: H.y + H.h * 0.555 };
    const roomCam = { f: L.lens, x: L.room.x + L.room.w / 2, y: L.room.y + L.room.h / 2 };
    const came = again > 0 ? 0 : smooth(0, 0.6, s), cam = { f: mix(ringCam.f, roomCam.f, came), x: mix(ringCam.x, roomCam.x, came), y: mix(ringCam.y, roomCam.y, came) };
    const open = clamp((s - B.open) / 0.42), through = ease((s - B.go) / 0.5), dawn = clamp((s - B.light) / 0.42);
    const atSea = open > 0 && s < B.ring + 0.12, onPage = through < 0.995 || s > B.ring - 0.02;

    // ---- where every piece is
    const STEP = (Math.PI * 2) / ring.length, D0 = 27, floor = -5.2, far = wide ? 26 : 30, rise = wide ? 5.5 : 9;
    const along = (a: number) => (wide ? 19.5 * a : 8.4 * a + 7.4 * Math.sin(a)); // a wide screen shows them in a long bow, a phone in a closer ring
    const roomD = roomCam.f / Math.min((L.room.h * 0.90) / 12, (L.room.w * 0.84) / 9), away = again > 0 ? 1 - again : smooth(0.02, 0.5, s);
    const poses = ring.map((piece, i): { pose: Pose; k: number; fog: number } => {
      let th = (i * STEP + input.dial) % (Math.PI * 2);
      if (th > Math.PI) th -= Math.PI * 2; if (th < -Math.PI) th += Math.PI * 2;
      const back = (1 - Math.cos(th)) / 2, front = 1 - smooth(0, STEP * 0.8, Math.abs(th)), k = piece.show;
      const out = i || again > 0 ? away * (1 + 0.25 * Math.abs(th)) : 0;
      const place: Pose = {
        p: [along(th) * (1 + out * 0.45), floor + (piece.h * k) / 2 + back * rise, -D0 - far * back - out * 6],
        q: euler(input.tiltX * 0.4 * front, 0.5 * Math.sin(th) + front * (0.10 * Math.sin(T * 0.6) * smooth(0, 3, T) + input.tiltY * 0.6), 0),
      };
      const fog = mix(smooth(0.06, wide ? 0.86 : 0.8, back) * 0.985 + 0.015 * Number(back > 0.8), 1, clamp(out));
      if (i || again > 0) return { pose: place, k, fog };
      // the ship board comes to you, turns a little, and is gone through
      const d = mix(roomD, Math.min((9 * roomCam.f) / (L.w * 1.3), (12 * roomCam.f) / (L.h * 1.35)), through), room: Pose = { p: [0, 0, -d], q: qmul(euler(0.03 * Math.sin(T * 0.6) + input.pitch + input.tiltX, 0, 0), euler(0, (0.30 * Math.sin((clamp(s / B.go) - 0.35) * 3.4) + 0.05 * Math.sin(T * 0.5)) * (1 - through) + input.yaw + input.tiltY, 0)) };
      return { pose: mixPose(place, room, came), k, fog: fog * (1 - came) };
    });
    const face = poses[0].pose;

    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);

    if (atSea) {
      if (onPage && again <= 0) { // no more of it than the window shows
        const at = [-1, 1].flatMap((x) => [-1, 1].map((y) => add(face.p, qrot(face.q, [x * 4.5, y * 6, 0])))).map((p) => (p[2] > -0.8 ? null : [cam.x - (p[0] / p[2]) * cam.f, cam.y + (p[1] / p[2]) * cam.f]));
        if (at.every(Boolean)) {
          const xs = at.map((p) => p![0]), ys = at.map((p) => p![1]), x0 = Math.max(0, Math.min(...xs)), y1 = Math.min(L.h, Math.max(...ys));
          gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(x0 * near), Math.floor((L.h - y1) * near), Math.max(1, Math.ceil((Math.max(...xs) - x0) * near) + 2), Math.max(1, Math.ceil((y1 - Math.min(...ys)) * near) + 2));
        }
      }
      this.drawSea(s, T, roomCam, roomD, through, input);
      gl.disable(gl.SCISSOR_TEST);
    }

    // ---- the page, with a hole where the board has opened
    if (onPage) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      this.project(cam, 0.8, 140);
      gl.disable(gl.DEPTH_TEST);
      const hole = atSea && again <= 0, M = poseMatrix(face, new Float32Array(16));
      if (hole) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); }
      const page = this.use(this.progs.page);
      page.f('uView', L.w, L.h); page.f('uCam', cam.f, cam.x, cam.y); page.f('uPaper', ...L.paper); page.f('uDpr', near);
      page.f('uHole', hole ? 1 : 0); page.m('uBoard', M); page.f('uHalf', ring[0].w / 2, ring[0].h / 2, 0);
      draw(gl, this.quad);
      gl.disable(gl.BLEND);

      const at: number[] = [], look: number[] = [];
      poses.forEach(({ pose, k, fog }, i) => {
        const { w, h } = ring[i], on = (1 - fog) * (i || again > 0 ? 1 : 1 - came), y = pose.p[1] - (h * k) / 2;
        at.push(pose.p[0] + 0.3, y - 0.22, pose.p[2] - 0.4, w * k * 0.80, pose.p[0] + 0.1, y - 0.08, pose.p[2] - 0.2, w * k * 0.60);
        look.push(0, (bright ? 0.24 : 0.55) * on, 0.125, 0.7, 0, (bright ? 0.42 : 0.7) * on, 0.035, 0.3);
      });
      this.lay(at, look, this.P, bright ? [0.050, 0.032, 0.020] : [0.002, 0.0015, 0.001]);

      gl.enable(gl.DEPTH_TEST);
      const p = this.use(this.progs.piece); p.t('uAtlas', 6, this.tex.atlas); p.t('uShipPic', 7, this.tex.board);
      const m = new Float32Array(16), scaled = (pose: Pose, k: number) => { poseMatrix(pose, m); for (let j = 0; j < 12; j++) if (j % 4 < 3) m[j] *= k; return m; };
      p.m('uP', this.P); p.f('uKey', -14, 18, 2); p.f('uKeyCol', ...(bright ? [0.47, 0.44, 0.40] : [0.86, 0.72, 0.55])); p.f('uAmbHi', ...(bright ? [0.66, 0.66, 0.66] : [0.40, 0.38, 0.36])); p.f('uAmbLo', ...(bright ? [0.54, 0.51, 0.47] : [0.22, 0.19, 0.16]));
      this.spots = [];
      const order = poses.map((_, i) => i).sort((a, b) => (a && b ? 0 : a ? -1 : 1)); // the board last: the others may show through it
      order.forEach((i) => {
        const { pose, k, fog } = poses[i], piece = ring[i], z = -pose.p[2];
        this.spots[i] = { x: cam.x + (pose.p[0] / z) * cam.f, y: cam.y - (pose.p[1] / z) * cam.f, r: (Math.max(piece.w, piece.h) * k * 0.5 * cam.f) / z, z: z > 0 ? z : Infinity };
        if (fog > 0.995 || z < 1) return;
        const board = piece.slug === 'ship', cell = board ? [0, 0, 1, 1] : (data.cells as Record<string, number[]>)[piece.slug], round = piece.corner >= piece.w / 2 ? 0.965 : 0.985;
        p.f('uOwn', board ? 1 : 0); p.f('uTexel', 1 / (board ? 900 : data.size[0]), 1 / (board ? 1200 : data.size[1]));
        p.f('uCell', cell[0] + (cell[2] * (1 - round)) / 2, cell[1] + (cell[3] * (1 - round)) / 2, cell[2] * round, cell[3] * round);
        p.f('uSize', piece.w, piece.h); p.f('uChar', piece.char); p.f('uFog', ...L.paper, fog);
        const gone = board && hole ? open : 0; p.f('uOpen', gone);
        if (gone) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); }
        p.m('uM', scaled(pose, k)); draw(gl, this.solids[i]);
        if (gone) { gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); }
        for (let n = 1; n < (piece.set ?? 1); n++) { // the rest of a set, a little out of line behind it
          const back = qrot(pose.q, [0.10 * n * Math.cos(n * 2.2) * k, 0, -(piece.thick + 0.02) * n * k]);
          p.m('uM', scaled({ p: add(pose.p, back), q: pose.q }, k)); draw(gl, this.solids[i]);
        }
      });
      gl.disable(gl.DEPTH_TEST);
    }

    // ---- the light that grows out of the sun until it is the page
    if (dawn > 0 && again <= 0) this.over(0, dawn);
    gl.bindVertexArray(null);
  }

  /** The plain ground behind the words, or the light that ends the voyage. */
  private over(bench: number, dawn: number) {
    const gl = this.gl, L = this.layout;
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    const o = this.use(this.progs.over);
    o.f('uView', L.w, L.h); o.f('uDpr', gl.drawingBufferWidth / L.w); o.f('uInk', ...INK); o.f('uPaper', ...L.paper); o.f('uFlash', ...(L.paper[1] > 0.4 ? [1.0, 0.72, 0.42] : [0.34, 0.15, 0.05]));
    o.f('uAir', L.air); o.f('uBench', bench); o.f('uDawn', dawn); o.f('uAt', this.sunAt[0], this.sunAt[1]);
    draw(gl, this.quad);
    gl.disable(gl.BLEND);
  }

  private sunAt = [0, 0];

  private drawSea(s: number, T: number, roomCam: { f: number; x: number; y: number }, roomD: number, through: number, input: Input) {
    const gl = this.gl, L = this.layout, wide = L.w > 960;
    // ---- the camera. In the window the ship is as large as it is engraved; going through, that turns into the story's own lens.
    let k = 0;
    while (k < AT.length - 2 && s > AT[k + 1][0]) k++;
    const t = k + clamp((s - AT[k][0]) / (AT[k + 1][0] - AT[k][0])), run = T * 2.1, calm = 1;
    let eye = curve(AT.map((a) => a[1]), t), to = curve(AT.map((a) => a[2]), t);
    if (wide) eye = add(to, mul(add(eye, mul(to, -1)), mix(1, 1.12, through)));
    const inBoard = (24.2 * ((12 * roomCam.f) / roomD)) / 13.2, cam = { f: mix(inBoard, L.lens, through), x: roomCam.x, y: roomCam.y };
    eye = [eye[0], Math.max(eye[1], this.water(eye[0] + run, eye[2], T, calm) + 0.75), eye[2]];
    const view = lookAt(eye, to, [0.018 * Math.sin(T * 0.5), 1, 0]), look = euler((input.tiltX * 0.25 + input.pitch * 0.5 + 0.006 * Math.sin(T * 0.7)) * through, (input.tiltY * 0.3 + input.yaw * 0.35 + 0.010 * Math.sin(T * 0.43)) * through, 0);
    const cameraQ = qmul(look, view.q), V = poseMatrix({ p: qrot(look, view.p), q: cameraQ }, new Float32Array(16));
    this.project(cam, 0.12, 700);
    const PV = times(this.P, V), back = qconj(cameraQ);
    const sun = qrot(cameraQ, SUN); this.sunAt = sun[2] < -0.05 ? [cam.x + (sun[0] / -sun[2]) * cam.f, cam.y - (sun[1] / -sun[2]) * cam.f] : [L.w * 0.3, L.h * 0.5];

    // ---- the ship rides the swells it lies in
    const h = (x: number, z: number) => this.water(x + run, z, T, calm), heave = (h(3.5, 0) + h(-3.5, 0) + h(0, 1) + h(0, -1)) / 4;
    const q: Q4 = qmul(euler(0, 0, Math.atan2(h(3.8, 0) - h(-3.8, 0), 7.6) * 1.25 + 0.012), euler(-0.055 + Math.atan2(h(0, -1.2) - h(0, 1.2), 2.4) * 0.6 + 0.02 * Math.sin(T * 0.8), 0, 0));
    const M = poseMatrix({ p: [0, heave * 0.8 - 0.06, 0], q }, new Float32Array(16));

    gl.enable(gl.DEPTH_TEST);
    const ship = this.use(this.progs.ship);
    ship.m('uPV', PV); ship.m('uM', M); ship.f('uT', T); ship.f('uSun', ...SUN); ship.f('uEye', ...eye); ship.f('uLamp', 1.3);
    draw(gl, this.ship);

    const sea = this.use(this.progs.sea), way = norm([to[0] - eye[0], 0, to[2] - eye[2]]);
    sea.m('uPV', PV); sea.f('uEye', ...eye); sea.f('uWay', way[0], way[2]); sea.f('uT', T); sea.f('uRun', run); sea.f('uCalm', calm); sea.f('uSun', ...SUN); sea.f('uShipY', heave);
    draw(gl, this.sea);

    // the sky last, and only where nothing stands before it
    const sky = this.use(this.progs.sky);
    const r = [qrot(back, [1, 0, 0]), qrot(back, [0, 1, 0]), qrot(back, [0, 0, 1])];
    sky.f('uView', L.w, L.h); sky.f('uCam', cam.f, cam.x, cam.y); sky.f('uDpr', gl.drawingBufferWidth / L.w); sky.f('uSun', ...SUN); sky.f('uT', T);
    if (this.progs.sky.u.uLook) gl.uniformMatrix3fv(this.progs.sky.u.uLook, false, [...r[0], ...r[1], ...r[2]]);
    gl.depthFunc(gl.LEQUAL); gl.depthRange(1, 1); draw(gl, this.quad); gl.depthRange(0, 1); gl.depthFunc(gl.LESS);

    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
    const rope = this.use(this.progs.rope);
    rope.m('uPV', PV); rope.m('uM', M); rope.f('uView', L.w, L.h); rope.f('uThick', wide ? 0.8 : 0.7); rope.f('uSeen', 1);
    draw(gl, this.ropes);

    // spray, thrown up where the bow meets the water
    const at: number[] = [], how: number[] = [], bow = h(5.2, 0);
    for (let i = 0; i < 70; i++) {
      const life = 1.15, born = (i * 0.618) % 1, a = (T / life + born) % 1, n = Math.floor(T / life + born), rnd = (j: number) => { const x = Math.sin(i * 12.9 + n * 7.7 + j * 78.2) * 43758.5; return x - Math.floor(x); };
      const side = i % 2 ? 1 : -1, w = a * life, up = 1.0 + 2.6 * rnd(1), kick = clamp(0.55 + 2.2 * (h(5.2, 0) - heave));
      const p: V3 = [4.9 - 0.5 * rnd(2) - w * (1.4 + rnd(3)), bow + 0.05 + up * w - 3.2 * w * w, side * (0.25 + w * (0.9 + 1.4 * rnd(4)))];
      const c = add(qrot(cameraQ, p), qrot(look, view.p));
      if (c[2] > -0.5) continue;
      at.push(...c, 0.05 + 0.22 * a * (0.5 + rnd(5))); how.push(1, 0.34 * kick * Math.sin(Math.PI * Math.min(1, a * 1.15)) * (0.4 + 0.6 * rnd(6)), 1, 0);
    }
    this.lay(at, how, this.P, [0, 0, 0]);
    gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
    // the words stand on plain colour, so the sky ends before them
    const bench = smooth(PLACES.go + 0.1, PLACES.sail - 0.1, s) * (1 - smooth(PLACES.light + 0.05, PLACES.light + 0.3, s));
    if (bench > 0.002) this.over(bench, 0);
    gl.disable(gl.BLEND);
  }

  /** Flat marks: soft shadows, or spray. */
  private lay(at: number[], look: number[], P: Float32Array, ink: V3) {
    const n = at.length / 4, gl = this.gl;
    if (!n) return;
    [at, look].forEach((d, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, this.marks.buffers[1 + i]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(d)); });
    const m = this.use(this.progs.mark);
    m.m('uP', P); m.f('uInk', ...ink);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    draw(gl, this.marks, n);
    gl.disable(gl.BLEND);
  }

  dispose() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

const times = (a: Float32Array, b: Float32Array) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};

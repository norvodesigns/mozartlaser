// The homepage, drawn live. The pieces stand in a ring on the page. The ship board comes forward out of it and
// the engraving on it turns into the ship it was drawn from, line by line, on a real sea. The camera goes through
// and sails along with it, and the light on the horizon grows until it is the page again, with the ring standing
// on it for a finger to turn.

import { BOARD } from './board-side';
import { draw, finish, mesh, program, texture, type Mesh, type Program, type Use } from './gl';
import data from './home.json';
import type { fetchHome, Rest } from './home-files';
import * as S from './home-shaders';
import { PLACES, type Piece } from './home-story';
import { add, clamp, curve, ease, euler, mix, mixPose, mul, poseMatrix, qmul, qrot, smooth, type Pose, type V3 } from './math';
import { engraving, level, mul3, ShipAtSea, type View } from './sea-scene';
import type { Input, Layout, Scene, Turn } from './stage-engine';
import { StillWater, type Look } from './still-water';
import { FEET } from './still-water-shaders';
import { Waves } from './waves';

/** How wide a piece is, or a whole set of them. */
const across = (p: Piece) => p.w * (1 + ((p.set?.faces.length ?? 1) - 1) * (p.set?.by ?? 0));
/** From the pixels the engraving was traced in to the pixels of the board's own picture, which was straightened. */
const STRAIGHT = [0.862150, 0.0352253, 6.88162, 0.0268191, 0.908026, -25.53286, 2.8681e-5, 8.39483e-5, 1];
/** The voyage: at which place in the story the camera is how far off, turned how far towards the beam (degrees) and how high; and what on the ship it faces, in metres from the bow, and how long the lens is. */
const SHOTS: [s: number, V3, V3][] = [
  [1.10, [130, 0, 6], [-10.4, 0, 1]], [1.62, [122, 1, 5.6], [-10.4, 0, 1.02]], [2.05, [90, -5, 4.6], [-8.4, 0, 1]], [2.45, [58, -8, 3.4], [-4.2, 0, 0.98]],
  [2.80, [48, 2, 3.1], [-4.0, 0, 0.95]], [3.10, [60, 8, 4.4], [-9, 0, 0.95]], [3.45, [92, 9, 7], [-14, 0, 0.95]],
];
/** How high the camera stands over the water the pieces stand on, in inches: on a phone and on a wide screen. */
const UP = [13, 13];
type Spot = { x: number; y: number; r: number; z: number };

export class HomeScene implements Scene {
  private gl: WebGL2RenderingContext;
  private progs: { piece: Program; page?: Program };
  private tex!: Record<'board' | 'atlas', WebGLTexture>;
  private solids!: Mesh[];
  private waves: Waves;
  private still: StillWater;
  private sea: ShipAtSea | null = null; // there once `more` is done
  private stir = 0; private was = 0; // how much the ring is turning, for the rings on the water
  private layout!: Layout;
  private P = new Float32Array(16);
  private clock = 0;
  private spots: Spot[] = []; // where each piece was last drawn, for a tap

  /** `ring`: the pieces, from the front round. The first is the ship board. Resolves when the pieces can stand on the water. */
  static async load(gl: WebGL2RenderingContext, files: ReturnType<typeof fetchHome>, turn: Turn, ring: Piece[]): Promise<HomeScene> {
    const scene = new HomeScene(gl, ring, files.rest); // the driver starts on the programs while the pictures arrive
    scene.solids = ring.map((p) => scene.solid(p));
    scene.waves.build();
    await turn();
    const { board, atlas, open, far } = await files.first;
    await turn();
    const b = texture(gl, board, gl.SRGB8_ALPHA8, gl.RGBA);
    await turn();
    scene.tex = { board: b, atlas: texture(gl, atlas, gl.SRGB8_ALPHA8, gl.RGBA) };
    await turn();
    scene.still.load(open, far);
    await scene.linked([scene.progs.piece, scene.waves.prog, ...scene.still.programs()], turn);
    return scene;
  }

  /** How far the story can go while the sea is still on its way: the board stands in front of you, not yet open. */
  until?: number = PLACES.open - 0.02;

  /** The sea behind the board, and the page it opens in. */
  async more(turn: Turn) {
    const { gl } = this, use = (p: Program) => this.use(p), sea = new ShipAtSea(gl, use, this.waves);
    this.progs.page = program(gl, S.FULL_VS, S.PAGE_FS);
    sea.build();
    const files = await this.rest;
    await turn();
    await sea.load(files, turn);
    await this.linked([this.progs.page, ...sea.programs()], turn);
    sea.once();
    this.sea = sea;
  }

  /** Waits for the driver to be done with these, without holding up the page meanwhile. */
  private async linked(every: Program[], turn: Turn) {
    const { gl } = this, done = gl.getExtension('KHR_parallel_shader_compile')?.COMPLETION_STATUS_KHR;
    if (done) {
      for (let i = 0; i < 300 && !every.every((p) => gl.getProgramParameter(p.p, done)); i++) await new Promise((r) => setTimeout(r, 16));
    }
    for (const p of every) { finish(gl, p); await turn(); }
  }

  private constructor(gl: WebGL2RenderingContext, private ring: Piece[], private rest: Promise<Rest>) {
    this.gl = gl;
    this.progs = { piece: program(gl, S.PIECE_VS, S.PIECE_FS) };
    const use = (p: Program) => this.use(p);
    this.waves = new Waves(gl, use); this.still = new StillWater(gl, use, this.waves);
  }

  /** A piece cut to its outline: face, back and edge. A cutting board's edge goes straight down only so far (`lip`), and then in under it. */
  private solid({ w, h, thick: t, corner }: Piece): Mesh {
    const { thick, lip, under } = t ? { thick: t, lip: t, under: 0 } : BOARD;
    const R = Math.min(corner, w / 2, h / 2), K = R > 0.9 ? 18 : 6, ring: [number, number, number, number][] = [];
    [[w / 2 - R, h / 2 - R], [-w / 2 + R, h / 2 - R], [-w / 2 + R, -h / 2 + R], [w / 2 - R, -h / 2 + R]].forEach(([cx, cy], q) => {
      for (let k = 0; k <= K; k++) { const a = ((q + k / K) * Math.PI) / 2; ring.push([cx + R * Math.cos(a), cy + R * Math.sin(a), Math.cos(a), Math.sin(a)]); }
    });
    const pos: number[] = [], nor: number[] = [], ix: number[] = [], n = ring.length;
    const flat = (z: number, up: number, less: number) => {
      const c = pos.length / 3;
      pos.push(0, 0, z); nor.push(0, 0, up);
      ring.forEach(([x, y]) => { pos.push(x * (1 - (2 * less) / w), y * (1 - (2 * less) / h), z); nor.push(0, 0, up); });
      for (let i = 0; i < n; i++) ix.push(c, c + 1 + i, c + 1 + ((i + 1) % n));
    };
    flat(0, 1, 0); flat(-thick, -1, under);
    const band = (from: number, to: number, less: number) => {
      const c = pos.length / 3, l = Math.hypot(from - to, less), out = (from - to) / l, down = -less / l;
      ring.forEach(([x, y, u, v]) => { pos.push(x, y, from, x * (1 - (2 * less) / w), y * (1 - (2 * less) / h), to); nor.push(u * out, v * out, down, u * out, v * out, down); });
      for (let i = 0; i < n; i++) { const a = c + i * 2, b = c + ((i + 1) % n) * 2; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    };
    band(0, -lip, 0);
    if (under) band(-lip, -thick, under);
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

  private use(p: Program): Use {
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

  frame(s: number, dt: number, input: Input) {
    const gl = this.gl, L = this.layout, B = PLACES, ring = this.ring, wide = L.w > 960;
    this.clock += dt;
    const T = this.clock, near = gl.drawingBufferWidth / L.w, bright = L.paper[1] > 0.4;

    // ---- the ring's own camera is tied to the picture on the first screen, so the two agree to the pixel. It stands higher
    // than the pieces and looks level over the water, so the horizon lies above them
    const again = smooth(B.ring - 0.02, B.ring + 0.34, s), H = again > 0 ? L.last : L.hero, up = wide ? UP[1] : UP[0];
    const ringCam = { f: H.h * 1.5, x: H.x + H.w / 2, y: H.y + H.h * (wide ? 0.27 : 0.25) };
    // it sets off with the first turn of the wheel, and comes to rest softly
    const roomCam = { f: L.lens, x: L.room.x + L.room.w / 2, y: L.room.y + L.room.h / 2 };
    const x = clamp(s / 0.6), came = again > 0 ? 0 : x * (1 + x - x * x), cam = { f: mix(ringCam.f, roomCam.f, came), x: mix(ringCam.x, roomCam.x, came), y: mix(ringCam.y, roomCam.y, came) };
    const water = again > 0 ? again : 1 - smooth(0.03, 0.46, s); // how much of the still water there is
    const open = clamp((s - B.open) / 0.42), through = ease((s - B.go) / 0.5), dawn = clamp((s - B.light) / 0.32);
    const air: [number, number] = wide ? [L.air * 0.86, L.air * 2.2] : [L.air * 0.74, L.air * 2.15]; // where the page's colour ends and the sky begins
    const sea = open > 0 && s < B.ring + 0.12 ? this.sea : null, atSea = sea !== null, onPage = through < 0.995 || s > B.ring - 0.02;

    // ---- where every piece is
    const STEP = (Math.PI * 2) / ring.length, D0 = wide ? 35 : 34, far = wide ? 62 : 66;
    const along = (a: number) => (wide ? 21 * a : 9.4 * a + 8.0 * Math.sin(a)); // a wide screen shows them in a long bow, a phone in a closer ring
    const roomD = roomCam.f / Math.min((L.room.h * 0.90) / 12, (L.room.w * 0.84) / 9), away = again > 0 ? 1 - again : smooth(0.02, 0.5, s);
    const poses = ring.map((piece, i): { pose: Pose; k: number; fog: number } => {
      let th = (i * STEP + input.dial) % (Math.PI * 2);
      if (th > Math.PI) th -= Math.PI * 2; if (th < -Math.PI) th += Math.PI * 2;
      const back = (1 - Math.cos(th)) / 2, front = 1 - smooth(0, STEP * 0.8, Math.abs(th)), k = piece.show;
      const out = i || again > 0 ? away * (1 + 0.25 * Math.abs(th)) : 0;
      const place: Pose = {
        p: [along(th) * (1 + out * 0.45), (piece.h * k) / 2 - up, -D0 - far * back - out * 6],
        q: euler(input.tiltX * 0.4 * front, 0.5 * Math.sin(th) + front * (-0.17 + 0.10 * Math.sin(T * 0.6) * smooth(0, 3, T) + input.tiltY * 0.6), 0),
      };
      const fog = clamp(out);
      if (i || again > 0) return { pose: place, k, fog };
      // the ship board comes to you, turns a little, and is gone through
      const d = mix(roomD, Math.min((9 * roomCam.f) / (L.w * 1.3), (12 * roomCam.f) / (L.h * 1.35)), through), room: Pose = { p: [0, 0, -d], q: qmul(euler((0.03 * Math.sin(T * 0.6) + input.pitch + input.tiltX) * (1 - open), 0, 0), euler(0, (0.30 * Math.sin((clamp(s / B.go) - 0.35) * 3.4) + 0.05 * Math.sin(T * 0.5)) * (1 - smooth(0.55, B.open + 0.04, s)) + (input.yaw + input.tiltY) * (1 - open), 0)) };
      return { pose: mixPose(place, room, came), k, fog: 0 };
    });
    const face = poses[0].pose;
    let horizon = L.h * 0.7;
    if (atSea || water > 0) this.waves.run(T);
    this.stir += (Math.min(1, Math.abs(input.dial - this.was) / Math.max(dt, 0.004)) - this.stir) * (1 - Math.exp(-dt * 3)); this.was = input.dial;

    // ---- the pieces, on the stage or upside down in the water
    const m = new Float32Array(16), scaled = (pose: Pose, k: number) => { poseMatrix(pose, m); for (let j = 0; j < 12; j++) if (j % 4 < 3) m[j] *= k; return m; };
    const haze: V3 = bright ? [0.84, 0.70, 0.54] : [0.105, 0.040, 0.020], hole = atSea && again <= 0;
    const pieces = (flip: number) => {
      const p = this.use(this.progs.piece); p.t('uAtlas', 6, this.tex.atlas); p.t('uShipPic', 7, this.tex.board);
      const dim = bright ? 1 : mix(1, 0.80, water); // after sundown they stand in the last of the light
      p.m('uP', this.P); p.f('uFlip', flip); p.f('uKey', -14, 18, 2); p.f('uKeyCol', ...mul(bright ? [0.47, 0.44, 0.40] : [0.86, 0.72, 0.55], dim)); p.f('uAmbHi', ...mul(bright ? [0.66, 0.66, 0.66] : [0.40, 0.38, 0.36], dim)); p.f('uAmbLo', ...mul(bright ? [0.54, 0.51, 0.47] : [0.22, 0.19, 0.16], dim));
      p.f('uFall', water * (bright ? 0.10 : 0.26)); p.f('uGlow', ...mul(bright ? [0.95, 0.74, 0.50] : [1.0, 0.44, 0.15], water));
      if (!flip) this.spots = [];
      const order = poses.map((_, i) => i).sort((a, b) => (a && b ? 0 : a ? -1 : 1)); // the board last: the others may show through it
      order.forEach((i) => {
        const { pose, k, fog } = poses[i], piece = ring[i], z = -pose.p[2];
        if (!flip) this.spots[i] = { x: cam.x + (pose.p[0] / z) * cam.f, y: cam.y - (pose.p[1] / z) * cam.f, r: (Math.max(across(piece), piece.h) * k * 0.5 * cam.f) / z, z: z > 0 ? z : Infinity };
        if (fog > 0.995 || z < 1) return;
        const board = piece.slug === 'ship', round = piece.corner >= piece.w / 2 ? 0.965 : 0.985;
        p.f('uOwn', board ? 1 : 0); p.f('uTexel', 1 / (board ? 900 : data.size[0]), 1 / (board ? 1200 : data.size[1]));
        // the farther off over the water, the more of the evening lies between; and on the way into the story they go into the page
        const air = water * (bright ? 0.80 : 0.92) * (1 - Math.exp(-Math.max(0, z - D0 - 1) / (bright ? 44 : 34))), all = 1 - (1 - air) * (1 - fog), tint = all > 0 ? (air * (1 - fog)) / all : 0;
        p.f('uSize', piece.w, piece.h); p.f('uChar', piece.char); p.f('uFog', ...([0, 1, 2].map((c) => mix(L.paper[c], haze[c], tint)) as V3), all);
        p.f('uTint', 1, mix(1, bright ? 0.94 : 0.74, air), mix(1, bright ? 0.86 : 0.52, air));
        const gone = board && hole ? open : 0; p.f('uOpen', gone);
        if (gone) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); }
        const { faces, by } = piece.set ?? { faces: [piece.slug], by: 0 }, last = faces.length - 1;
        faces.forEach((name, n) => { // a set stands in a row, each a little over the one before it
          const cell = board ? [0, 0, 1, 1] : (data.cells as Record<string, number[]>)[name];
          p.f('uCell', cell[0] + (cell[2] * (1 - round)) / 2, cell[1] + (cell[3] * (1 - round)) / 2, cell[2] * round, cell[3] * round);
          const at = last ? qrot(pose.q, [(n - last / 2) * by * piece.w * k, 0, (n - last) * ((piece.thick ?? 0) + 0.02) * k]) : null;
          p.m('uM', scaled(at ? { p: add(pose.p, at), q: pose.q } : pose, k)); draw(gl, this.solids[i]);
        });
        if (gone) { gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); }
      });
    };
    if (water > 0) {
      this.project(cam, 0.8, 240);
      this.still.reflect(() => { gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); pieces(up); gl.disable(gl.DEPTH_TEST); });
    }

    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);

    if (sea) {
      if (onPage && again <= 0) { // no more of it than the window shows
        const at = [-1, 1].flatMap((x) => [-1, 1].map((y) => add(face.p, qrot(face.q, [x * 4.5, y * 6, 0])))).map((p) => (p[2] > -0.8 ? null : [cam.x - (p[0] / p[2]) * cam.f, cam.y + (p[1] / p[2]) * cam.f]));
        if (at.every(Boolean)) {
          const xs = at.map((p) => p![0]), ys = at.map((p) => p![1]), x0 = Math.max(0, Math.min(...xs)), y1 = Math.min(L.h, Math.max(...ys));
          gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(x0 * near), Math.floor((L.h - y1) * near), Math.max(1, Math.ceil((Math.max(...xs) - x0) * near) + 2), Math.max(1, Math.ceil((y1 - Math.min(...ys)) * near) + 2));
        }
      }
      const view = this.view(s, roomCam, face, through, input);
      sea.frame({ view, w: L.w, h: L.h, dpr: near, T, life: smooth(0.98, 1.45, s), dusk: bright ? 0 : 1 });
      horizon = view.k[3] * view.k[6] + view.k[5] * view.k[8];
      const ground = smooth(B.go + 0.1, B.sail - 0.1, s);
      if (ground > 0.002) sea.over({ w: L.w, h: L.h, dpr: near, paper: L.paper, air, ground, dawn: 0, dusk: 0, at: [0, 0] });
      gl.disable(gl.SCISSOR_TEST);
    }

    // ---- the page, with a hole where the board has opened
    if (onPage) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      this.project(cam, 0.8, 240);
      gl.disable(gl.DEPTH_TEST);
      if (water > 0) {
        const feet = poses.map(({ pose, k }, i) => {
          const side = qrot(pose.q, [(across(ring[i]) / 2 - (ring[i].corner >= ring[i].w / 2 ? 0.34 * ring[i].w : 0)) * k, 0, 0]);
          return { a: [pose.p[0] - side[0], pose.p[2] - side[2]] as [number, number], b: [pose.p[0] + side[0], pose.p[2] + side[2]] as [number, number], stir: !i && came > 0 ? -came * 16 : 0.012 + this.stir * 0.09, far: -pose.p[2] };
        }).sort((p, q) => p.far - q.far).slice(0, FEET);
        const look: Look = { w: L.w, h: L.h, dpr: near, T, f: cam.f, x: cam.x, horizon: cam.y, up, top: H.y, foot: H.y + H.h, paper: L.paper, night: !bright, there: water, feet };
        this.still.frame(look);
        this.still.ship(look, cam.x + cam.f * (wide ? 0.21 : 0.055), H.h * (wide ? 0.15 : 0.135));
      } else if (hole && this.progs.page) {
        const page = this.use(this.progs.page);
        gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        page.f('uView', L.w, L.h); page.f('uCam', cam.f, cam.x, cam.y); page.f('uPaper', ...L.paper); page.f('uDpr', near);
        page.m('uBoard', poseMatrix(face, new Float32Array(16))); page.f('uHalf', ring[0].w / 2, ring[0].h / 2, 0);
        draw(gl, this.waves.quad);
        gl.disable(gl.BLEND);
      } else {
        const [r, g, b] = L.paper.map((c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
        gl.clearColor(r, g, b, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.clearColor(0, 0, 0, 1);
      }
      gl.enable(gl.DEPTH_TEST);
      pieces(0);
      gl.disable(gl.DEPTH_TEST);
    }

    // ---- the light that grows out of the sun until it is the page
    if (sea && dawn > 0 && again <= 0) sea.over({ w: L.w, h: L.h, dpr: near, paper: L.paper, air, ground: 1, dawn, dusk: bright ? 0 : 1, at: [L.w * 0.6, horizon] });
    gl.bindVertexArray(null);
  }

  /** The camera at sea. While the board is still there it is the engraving's own, laid on the board so that every line of the ship lies on its engraved one; going through, that turns into the voyage. */
  private view(s: number, cam: { f: number; x: number; y: number }, face: Pose, through: number, input: Input): View {
    const L = this.layout, wide = L.w > 960, foot = L.room.y + L.room.h;
    // ---- on the board: traced pixels, straightened, on the face of the board, through the room's camera
    const [w, h] = [this.ring[0].w, this.ring[0].h], rim = 0.0075, all = 1 - rim * 2; // the face shows its picture up to a hair from the edge
    const a = qrot(face.q, [w / (900 * all), 0, 0]), b = qrot(face.q, [0, -h / (1200 * all), 0]), c = add(face.p, qrot(face.q, [-w * (0.5 + rim / all), h * (0.5 + rim / all), 0]));
    const board = mul3([cam.f, 0, -cam.x, 0, -cam.f, -cam.y, 0, 0, -1], [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]]), lie = mul3(mul3(board, STRAIGHT), engraving.k);
    const size = Math.hypot(lie[6], lie[7], lie[8]), on = lie.map((v) => v / size);
    // ---- the voyage
    let k = 0;
    while (k < SHOTS.length - 2 && s > SHOTS[k + 1][0]) k++;
    const t = k + clamp((s - SHOTS[k][0]) / (SHOTS[k + 1][0] - SHOTS[k][0])), [far, turn, up] = curve(SHOTS.map((q) => q[1]), t), [x, , long] = curve(SHOTS.map((q) => q[2]), t);
    const scale = Math.min((L.w * 1.04) / 1120, (foot - L.air - (wide ? 104 : 130)) / (wide ? 1440 : 1400)), way = ((42 + turn + (input.yaw * 0.35 + input.tiltY * 0.3) * 57) * Math.PI) / 180;
    const eye: V3 = [x + far * Math.cos(way), Math.max(up, 2.2), far * Math.sin(way)], water = foot - Math.max(88, L.h * (wide ? 0.1 : 0.14)), horizon = water - 180 * scale + (far < 100 ? (100 - far) * 0.0012 * L.h : 0);
    const free = level(eye, [x, 0, 0], 3900 * scale * long, L.w / 2, horizon - input.pitch * 40);
    return { eye: [0, 1, 2].map((i) => mix(engraving.eye[i], free.eye[i], through)) as V3, k: on.map((v, i) => mix(v, free.k[i], through)) };
  }

  dispose() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

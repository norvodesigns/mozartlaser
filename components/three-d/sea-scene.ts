// The ship off the cutting board, at sea. It was modelled from the engraving through the engraving's own camera and
// rendered from there (web-3d/ship in mozartlaser-work), so from that camera it lies on the engraved lines: the drawing
// on the board can turn into it line by line. The water, the wind in the cloth and the way the ship rides are live.

import { draw, mesh, program, texture, type Mesh, type Program, type Use } from './gl';
import { CAM, FLAG_FS, FLAG_VS, LACE_FS, MANY, pace, PAGE_OVER_FS, ROPE_FS, ROPE_VS, SEA_FS, SEA_VS, SHIP_FS, SHIP_VS, SKY_FS, SWELLS, WAVE_FS } from './sea-shaders';
import data from './ship.json';
import type { Files } from './home-files';
import { FULL_VS } from './home-shaders';
import { add, cross, euler, mul, norm, poseMatrix, qmul, type V3 } from './math';

/** A camera: where it is, and what turns a direction from there into a place on the stage: across, down (css pixels), and how far ahead. Row by row. */
export type View = { eye: V3; k: number[] };
export type Moment = {
  view: View; w: number; h: number; dpr: number; T: number;
  /** How much the ship moves with the sea: not at all while it still lies on the engraved lines. */
  life: number;
  /** How dark the evening is: nought on a light page. */
  dusk: number;
};

const AHEAD = CAM.ahead as unknown as V3, EYE = CAM.eye as unknown as V3;

/** Rows times columns, three by three. */
export const mul3 = (a: number[], b: number[]) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
const inv3 = (m: number[]) => {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C;
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((v) => v / D);
};
/** A camera that looks level: the masts stay upright and the horizon lies where it is put. `to` is what it faces, `x` and `horizon` where that and the horizon come to lie. */
export const level = (eye: V3, to: V3, lens: number, x: number, horizon: number): View => {
  const f = norm([to[0] - eye[0], 0, to[2] - eye[2]]), r = cross(f, [0, 1, 0]);
  return { eye, k: [lens * r[0] + x * f[0], x * f[1], lens * r[2] + x * f[2], horizon * f[0], -lens, horizon * f[2], f[0], 0, f[2]] };
};
/** The engraving's own camera, in pixels of the picture it was traced from. */
export const engraving: View = level(EYE, add(EYE, AHEAD), CAM.lens, CAM.x, CAM.y);

const matrix = ({ eye, k }: View, w: number, h: number, near: number, far: number) => {
  const row = (r: number[]) => [...r, -(r[0] * eye[0] + r[1] * eye[1] + r[2] * eye[2])], a = row(k.slice(0, 3)), b = row(k.slice(3, 6)), d = row(k.slice(6, 9)), m = new Float32Array(16);
  for (let c = 0; c < 4; c++) { m[c * 4] = (2 * a[c]) / w - d[c]; m[c * 4 + 1] = d[c] - (2 * b[c]) / h; m[c * 4 + 2] = ((far + near) / (far - near)) * d[c] - (c === 3 ? (2 * far * near) / (far - near) : 0); m[c * 4 + 3] = d[c]; }
  return m;
};

type Layer = { on: number[]; grid: Mesh; sail: boolean; wet: boolean };
/** Where every small wave runs, how steep it is and how fast it goes, for a map this many metres wide. */
const waves = (side: number, from: number, to: number, steep: number, seed: number) => {
  let n = seed; const rnd = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  return Array.from({ length: MANY }, (_, i) => {
    const long = from * Math.pow(to / from, (i + rnd()) / MANY), way = 0.62 + (rnd() + rnd() - 1) * 1.9, k = side / long;
    const x = Math.round(Math.cos(way) * k) || 1, y = Math.round(Math.sin(way) * k), real = side / Math.hypot(x, y);
    return { x, y, steep: steep * (0.6 + 0.8 * rnd()), speed: pace(real) * (1 + 0.03 / (real * real)), at: rnd() * 6.283 };
  });
};

export class ShipAtSea {
  private progs: Record<'sky' | 'sea' | 'wave' | 'lace' | 'ship' | 'rope' | 'flag' | 'over', Program>;
  private tex!: Record<'ship' | 'relief' | 'sky' | 'lace' | 'ghost' | 'chop' | 'ripple', WebGLTexture>;
  private into!: WebGLFramebuffer;
  private quad!: Mesh; private water!: Mesh; private ropes!: Mesh; private flags!: Mesh;
  private layers!: Record<string, Layer>;
  private small = [waves(47, 9.4, 0.9, 0.036, 11), waves(5.3, 1.06, 0.13, 0.042, 23)];
  private side = 256;

  constructor(private gl: WebGL2RenderingContext, private use: (p: Program) => Use) {
    this.progs = {
      sky: program(gl, FULL_VS, SKY_FS), sea: program(gl, SEA_VS, SEA_FS), wave: program(gl, FULL_VS, WAVE_FS), lace: program(gl, FULL_VS, LACE_FS),
      ship: program(gl, SHIP_VS, SHIP_FS), rope: program(gl, ROPE_VS, ROPE_FS), flag: program(gl, FLAG_VS, FLAG_FS), over: program(gl, FULL_VS, PAGE_OVER_FS),
    };
  }
  programs() { return Object.values(this.progs); }

  /** The shapes: what needs neither pictures nor finished programs. */
  build() {
    const gl = this.gl;
    this.quad = mesh(gl, [[0, 2, new Float32Array([-1, -1, 3, -1, -1, 3])]], new Uint16Array([0, 1, 2]));
    // the water is laid out from the camera, wider and wider out to the horizon, but close-set where the ship lies in it
    const far = [5]; for (let r = 5; r < 8000;) far.push((r *= r < 24 ? 1.05 : r < 135 ? 1.011 : 1.036));
    const R = far.length - 1, A = 96, at = new Float32Array((R + 1) * (A + 1) * 2), ix = new Uint32Array(R * A * 6);
    for (let i = 0, o = 0; i <= R; i++) for (let j = 0; j <= A; j++) { at[o++] = far[i]; at[o++] = j / A - 0.5; }
    for (let i = 0, o = 0; i < R; i++) for (let j = 0; j < A; j++, o += 6) { const a = i * (A + 1) + j, c = a + A + 1; ix.set([a, a + 1, c, a + 1, c + 1, c], o); }
    this.water = mesh(gl, [[0, 2, at]], ix);
    // each layer's grid, one step for every step of the picture of distances
    this.layers = Object.fromEntries(data.layers.map(({ name, cells: [x0, y0, nx, ny], on }) => {
      const p = new Float32Array((nx + 1) * (ny + 1) * 2), q = new Uint32Array(nx * ny * 6);
      for (let j = 0, o = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { p[o++] = x0 + i; p[o++] = y0 + j; }
      for (let j = 0, o = 0; j < ny; j++) for (let i = 0; i < nx; i++, o += 6) { const a = j * (nx + 1) + i, c = a + nx + 1; q.set([a, a + 1, c, a + 1, c + 1, c], o); }
      return [name, { on, grid: mesh(gl, [[0, 2, p]], q), sail: name === 'main' || name === 'fore', wet: name === 'hull' }];
    }));
    this.flags = this.cloth();
  }

  /** The flags, along the lines they were traced on. */
  private cloth() {
    const pos: number[] = [], is: number[] = [], ix: number[] = [], N = 34, M = 6;
    data.flags.forEach(({ line, tall }, n) => {
      const c = line as V3[], long = c.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - c[i][0], p[1] - c[i][1], p[2] - c[i][2]), 0), o = pos.length / 3;
      for (let i = 0; i <= N; i++) {
        const u = i / N, k = Math.min(u * (c.length - 1), c.length - 1.001), j = Math.floor(k), t = k - j, mid = add(mul(c[j], 1 - t), mul(c[j + 1], t)), h = tall[j] * (1 - t) + tall[j + 1] * t;
        for (let l = 0; l <= M; l++) { const v = l / M - 0.5; pos.push(mid[0], mid[1] - v * h, mid[2]); is.push(u, v * h, long, n * 2.1); }
      }
      for (let i = 0; i < N; i++) for (let l = 0; l < M; l++) { const a = o + i * (M + 1) + l, b = a + M + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    });
    return mesh(this.gl, [[0, 3, new Float32Array(pos)], [1, 4, new Float32Array(is)]], new Uint16Array(ix));
  }

  /** The pictures, as they arrive. */
  async load({ ship, relief, sky, ropes }: Files, turn: () => Promise<void> | void) {
    const gl = this.gl, near = (t: WebGLTexture) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };
    // how thick, and then point after point in centimetres
    const from: number[] = [], to: number[] = [], thick: number[] = [];
    for (let i = 0; i < ropes.length;) {
      const n = ropes[i++], r = ropes[i++] / 1000;
      for (let j = 0; j < n - 1; j++) { const a = i + j * 3; from.push(ropes[a] / 100, ropes[a + 2] / 100, -ropes[a + 1] / 100); to.push(ropes[a + 3] / 100, ropes[a + 5] / 100, -ropes[a + 4] / 100); thick.push(r); }
      i += n * 3;
    }
    this.ropes = mesh(gl, [[0, 2, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1])], [1, 3, new Float32Array(from), 1], [2, 3, new Float32Array(to), 1], [3, 1, new Float32Array(thick), 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), thick.length);
    await turn();
    const a = texture(gl, ship, gl.RGBA8, gl.RGBA); await turn();
    const b = near(texture(gl, relief, gl.RGBA8, gl.RGBA, false)), c = texture(gl, sky, gl.RGBA8, gl.RGBA); await turn();
    this.into = gl.createFramebuffer() as WebGLFramebuffer;
    const fine = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); // without it the small waves would come out in steps
    if (!fine) throw new Error('No room for the waves');
    this.tex = { ship: a, relief: b, sky: c, lace: this.sheet(512, 512, gl.RGBA8, true), ghost: this.sheet(512, 700, gl.RGBA8, false), chop: this.sheet(this.side, this.side, gl.RGBA16F, true), ripple: this.sheet(this.side, this.side, gl.RGBA16F, true) };
  }

  /** An empty picture to draw into. */
  private sheet(w: number, h: number, kind: number, round: boolean) {
    const gl = this.gl, t = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(w, h))), kind, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const e of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, e, round ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    const ext = round && gl.getExtension('EXT_texture_filter_anisotropic');
    if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(16, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  }
  private onto(t: WebGLTexture, w: number, h: number) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.into); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, w, h);
  }
  private done(t: WebGLTexture) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }

  /** What is drawn once and kept: the lace of the foam, and the ship as the water mirrors it. */
  once() {
    const gl = this.gl;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    this.onto(this.tex.lace, 512, 512); this.use(this.progs.lace).f('uSide', 512); draw(gl, this.quad); this.done(this.tex.lace);
    this.onto(this.tex.ghost, 512, 700); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const M = poseMatrix({ p: [0, 0, 0], q: [0, 0, 0, 1] }, new Float32Array(16));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.ship(matrix(engraving, CAM.w, CAM.h, 10, 400), M, 0, 0, 0, FROM_AFT);
    this.done(this.tex.ghost); gl.clearColor(0, 0, 0, 1); gl.disable(gl.BLEND);
  }

  /** How high the water stands at a place. */
  height(x: number, z: number, t: number) {
    return SWELLS.reduce((y, w) => { const [dx, dz, long, tall] = w, c = Math.cos((6.28319 / long) * (dx * x + dz * z) - pace(long) * t); return y + tall * (c + 0.22 * (2 * c * c - 1)); }, 0);
  }

  private ship(PV: Float32Array, M: Float32Array, T: number, dusk: number, push: number, order: string[], life = 0) {
    const gl = this.gl, s = this.use(this.progs.ship);
    s.m('uPV', PV); s.m('uM', M); s.t('uShip', 0, this.tex.ship); s.t('uRelief', 1, this.tex.relief); s.t('uChop', 3, this.tex.chop);
    s.f('uSheet', data.sheet[0], data.sheet[1]); s.f('uDeep', data.deep[0], data.deep[1], data.cell); s.f('uT', T); s.f('uRun', T * SPEED); s.f('uPush', push); s.f('uDusk', dusk); s.f('uPlain', life > 0 ? 0 : 1);
    // whole pixels first, then the soft edges over whatever has come to lie behind them
    for (const edge of [0, 1]) {
      s.f('uEdge', edge); gl.depthMask(!edge);
      for (const n of order) { const l = this.layers[n]; s.f('uOn', ...(l.on as [number, number, number, number])); s.f('uBlow', l.sail ? life : 0); s.f('uWet', l.wet ? life : 0); draw(gl, l.grid); }
    }
    gl.depthMask(true);
  }

  /** The small waves, run on to this moment. Before anything is on the stage, because this draws elsewhere. */
  run(T: number) {
    const gl = this.gl;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    [this.tex.chop, this.tex.ripple].forEach((t, i) => {
      this.onto(t, this.side, this.side);
      const w = this.use(this.progs.wave), list = new Float32Array(MANY * 4);
      this.small[i].forEach((v, n) => list.set([v.x, v.y, v.steep, (v.at - v.speed * T) % 6.28319], n * 4));
      if (this.progs.wave.u.uWave) gl.uniform4fv(this.progs.wave.u.uWave, list);
      w.f('uSide', this.side); draw(gl, this.quad); this.done(t);
    });
  }

  frame({ view, w, h, dpr, T, life, dusk }: Moment) {
    const gl = this.gl, { eye } = view, PV = matrix(view, w, h, 2, 9000), run = T * SPEED;
    // ---- the ship rides the swells it lies in
    const at = (x: number, z: number) => this.height(x + run, z, T), bow = at(-3, 0), mid = at(-16, 0), stern = at(-29, 0);
    const heave = (bow + mid * 2 + stern) * 0.17, push = 0.72 + life * Math.min(0.5, Math.max(-0.35, (bow - heave) * 0.55));
    const pitch = Math.atan2(bow - stern, 26) * 0.62 + 0.010 * Math.sin(T * 0.47), roll = Math.atan2(at(-16, 5) - at(-16, -5), 10) * 0.42 + 0.017 * Math.sin(T * 0.53 + 1);
    const q = qmul(euler(0, 0, pitch * life), euler(roll * life, 0, 0)), M = poseMatrix({ p: [0, heave * life, 0], q }, new Float32Array(16));

    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    const look = inv3(view.k), lookCols = [look[0], look[3], look[6], look[1], look[4], look[7], look[2], look[5], look[8]];
    const sea = this.use(this.progs.sea), way = norm([view.k[6], 0, view.k[8]]);
    const edge = [0, w].map((x) => [0, 1, 2].map((r) => look[r * 3] * x + look[r * 3 + 1] * h + look[r * 3 + 2])).map((d) => Math.abs(Math.atan2(d[0] * way[2] - d[2] * way[0], d[0] * way[0] + d[2] * way[2])));
    sea.m('uPV', PV); sea.f('uEye', ...eye); sea.f('uWay', way[0], way[2]); sea.f('uT', T); sea.f('uRun', run); sea.f('uPush', push); sea.f('uSpread', Math.min(2.6, Math.max(...edge) * 2 + 0.12)); sea.f('uDusk', dusk); sea.f('uLift', heave * life); sea.f('uDrift', T * DRIFT);
    sea.t('uSky', 2, this.tex.sky); sea.t('uChop', 3, this.tex.chop); sea.t('uRipple', 4, this.tex.ripple); sea.t('uLace', 5, this.tex.lace); sea.t('uGhost', 8, this.tex.ghost);
    draw(gl, this.water);

    // the sky only where nothing stands before it
    const sky = this.use(this.progs.sky);
    sky.t('uSky', 2, this.tex.sky); sky.f('uTall', h); sky.f('uDpr', dpr); sky.f('uDusk', dusk); sky.f('uDrift', T * DRIFT);
    if (this.progs.sky.u.uLook) gl.uniformMatrix3fv(this.progs.sky.u.uLook, false, lookCols);
    gl.depthRange(1, 1); draw(gl, this.quad); gl.depthRange(0, 1);

    const flag = this.use(this.progs.flag);
    flag.m('uPV', PV); flag.m('uM', M); flag.f('uT', T); flag.f('uDusk', dusk); draw(gl, this.flags);

    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    this.ship(PV, M, T, dusk, push, FROM_AFT, life);
    gl.depthMask(false);
    const rope = this.use(this.progs.rope);
    rope.m('uPV', PV); rope.m('uM', M); rope.f('uView', w, h); rope.f('uDpr', dpr); rope.f('uThick', Math.hypot(view.k[0], view.k[1], view.k[2])); rope.f('uSeen', 1); rope.f('uDusk', dusk);
    draw(gl, this.ropes);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
  }

  /** The page's colour over the sky, behind the words, and the light that ends the voyage. */
  over(o: { w: number; h: number; dpr: number; paper: V3; air: [number, number]; ground: number; dawn: number; dusk: number; at: [number, number] }) {
    const gl = this.gl, u = this.use(this.progs.over);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    u.f('uView', o.w, o.h); u.f('uDpr', o.dpr); u.f('uPaper', ...o.paper); u.f('uAir', ...o.air); u.f('uGround', o.ground); u.f('uDawn', o.dawn); u.f('uDusk', o.dusk); u.f('uAt', ...o.at);
    draw(gl, this.quad); gl.disable(gl.BLEND);
  }
}
/** The layers, farthest first, as seen from where the camera is. */
const FROM_AFT = ['staff', 'mizzen', 'mainmast', 'main', 'foremast', 'fore', 'hull', 'spars'];
/** Metres a second the ship makes, and how slowly the clouds go by. */
const SPEED = 2.6, DRIFT = 0.00022;

// The page of the custom coaster. It has no engraving of its own, so it shows what it could bear. On a kitchen table lies a child's
// drawing in crayon, and leaning on the mug beside it is the same drawing in wood. The coaster stands up and turns on its edge like
// a coin, and like a revolving door it sweeps the next place into the room with every turn: the coffee bar with its name, the
// wedding with two initials, the lake with its house. In the end it falls and lies there blank, beside a blank sheet and a pencil.

import { draw, mesh, type Mesh } from './gl';
import * as S from './turn-shaders';
import { noises, Stand, type Cam } from './kit';
import type { BoardFiles } from './kit-files';
import { FLAME_FS, FLAME_VS, FULL_VS, MAT_FS } from './kit-shaders';
import { add, axis, clamp, lookAt, mix, mix3, poseMatrix, qconj, qmul, qrot, smooth, sub, type Pose, type Q4, type V3 } from './math';
import { hex } from './hex';
import type { Input, Turn } from './stage-engine';
import { Solid, type Paint } from './solid';
import { glide } from './tracks';

const NIGHTS: V3[] = [hex('#1c120d'), hex('#141a2c'), hex('#131a30')];
const R = 2, THICK = 0.4, END = 4.3, deg = Math.PI / 180, PI = Math.PI;
const [KITCHEN, BAR, WEDDING, LAKE] = [0, 1, 2, 3], BLANK = -1;
/** From one place into the next, one turn and a half each: from, to, and where that is. The last one ends lying down. */
const TURNS: [from: number, to: number, place: number][] = [[0.98, 1.34, BAR], [1.80, 2.16, WEDDING], [2.62, 2.98, LAKE], [3.42, 4.06, KITCHEN]];
const LEAN = { x: 1.85, z: 1.5, turn: -16 * deg, back: 17 * deg }, REST: V3 = [0.95, 0, 1.95];
const EYE: V3 = [0, 7.6, 9.8], LOOK = 41 * deg, AT: V3 = [0, 7.6 - 12 * Math.sin(LOOK), 9.8 - 12 * Math.cos(LOOK)];
const VIEW: [when: number, eye: V3, at: V3, rest?: boolean][] = [
  [0, EYE, AT, true], [0.10, EYE, AT, true], [0.62, [-1.5, 4.2, 8.9], [0.1, 1.75, 0]], [0.98, [-0.5, 3.6, 8.8], [0, 1.9, 0]], [1.56, [1.3, 3.0, 8.7], [0, 2.05, 0]], [2.38, [-1.3, 3.3, 8.7], [0, 2.05, 0]], [3.18, [1.1, 2.7, 8.8], [0, 2.1, 0]],
  [3.60, [1.0, 4.4, 9.4], [0.3, 1.1, 0.2]], [END, EYE, AT, true],
];
/** For the shadows: x, z, how thick, how high; four of each place. */
const POTS: number[][][] = [
  [[2.65, -1.25, 1.42, 3.3], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
  [[-2.7, -1.9, 1.15, 1.4], [-2.7, -1.9, 2.0, 0.1], [0, 0, 0, 0], [0, 0, 0, 0]],
  [[-2.45, -1.2, 0.72, 1.0], [2.2, -1.9, 0.9, 0.05], [3.5, -3.0, 0.9, 0.05], [0, 0, 0, 0]],
  [[2.9, -1.9, 0.95, 3.0], [-2.7, -1.3, 0.55, 1.0], [0, 0, 0, 0], [0, 0, 0, 0]],
];
const ease = (a: number, b: number, s: number) => { const t = clamp((s - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };

export class TurnScene extends Stand {
  private disc!: Mesh; private rim!: Mesh; private paper!: Mesh; private solid: Mesh[] = []; private clear: (Mesh | undefined)[] = []; private pencil!: Mesh;

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<TurnScene> {
    const scene = new TurnScene(gl);
    scene.make('room', FULL_VS, S.ROOM_FS); scene.make('wood', S.FACE_VS, S.FACE_FS); scene.make('prop', S.PROP_VS, S.PROP_FS); scene.make('paper', S.PROP_VS, S.PAPER_FS); scene.make('mat', FULL_VS, MAT_FS); scene.make('flame', FLAME_VS, FLAME_FS);
    scene.tex.noise = noises(gl);
    await turn();
    scene.things();
    await scene.ready(files, turn);
    return scene;
  }

  private things() {
    const gl = this.gl, rim = new Solid(), n = 72;
    this.disc = mesh(gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])]], new Uint16Array([0, 1, 2, 1, 3, 2]));
    const edge: [number, number][] = [[-0.04, 0], [0, -0.03], [0.012, -THICK / 2], [0, -THICK + 0.03], [-0.04, -THICK]];
    rim.skin(n, 4, (i, j) => { const a = (i / n) * PI * 2, r = R + edge[j][0]; return [r * Math.cos(a), r * Math.sin(a), edge[j][1] + THICK / 2]; }, (p) => { const g = 0.75 + 0.25 * Math.sin(p[1] * 9 + Math.sin(p[0] * 5) * 1.4); return [0.25 * g, 0.125 * g, 0.056 * g, 1]; }, -1); this.rim = rim.mesh(gl);
    const round = (o: Solid, at: V3, line: [r: number, y: number][], paint: Paint, sides = 48) => o.skin(sides, line.length - 1, (i, j) => { const a = (i / sides) * PI * 2; return [at[0] + line[j][0] * Math.cos(a), at[1] + line[j][1], at[2] - line[j][0] * Math.sin(a)]; }, paint);
    const ear = (o: Solid, at: V3, turn: number, wide: number, high: number, thick: number, paint: Paint) => o.skin(18, 10, (i, j) => { const a = -PI / 2 + (i / 18) * PI, b = (j / 10) * PI * 2, x = wide * Math.cos(a) + thick * Math.cos(b) * Math.cos(a), y = high * Math.sin(a) + thick * Math.cos(b) * Math.sin(a), z = thick * 0.8 * Math.sin(b); return [at[0] + x * Math.cos(turn) + z * Math.sin(turn), at[1] + y, at[2] - x * Math.sin(turn) + z * Math.cos(turn)]; }, paint, -1);

    { // the kitchen: a mug, and crayons
      const o = new Solid(), glaze: Paint = [0.62, 0.60, 0.56, 0], p: V3 = [2.65, 0, -1.25];
      round(o, p, [[0, 0.02], [1.18, 0.02], [1.32, 0.08], [1.40, 0.24], [1.42, 0.6], [1.42, 3.05], [1.41, 3.22], [1.36, 3.28], [1.30, 3.22], [1.28, 3.0], [1.28, 2.6]], glaze); round(o, p, [[1.28, 2.62], [0.6, 2.62], [0, 2.62]], [0.20, 0.10, 0.055, 3]); ear(o, add(p, [1.36, 1.72, 0]), 0.5, 0.85, 0.92, 0.17, glaze);
      const crayon = (c: V3) => { const k = new Solid(), body: Paint = [c[0], c[1], c[2], 1], dark: Paint = [c[0] * 0.35, c[1] * 0.35, c[2] * 0.35, 1], wax: Paint = [c[0] * 0.92, c[1] * 0.92, c[2] * 0.92, 1]; k.barrel([0, 0.17, 0], [[0, -1.6], [0.13, -1.6], [0.15, -1.55], [0.15, -1.42]], wax, 18); k.barrel([0, 0.17, 0], [[0.168, -1.42], [0.168, -1.2]], dark, 18); k.barrel([0, 0.17, 0], [[0.168, -1.2], [0.168, 0.8]], body, 18); k.barrel([0, 0.17, 0], [[0.168, 0.8], [0.168, 1.0]], dark, 18); k.barrel([0, 0.17, 0], [[0.15, 1.0], [0.15, 1.12], [0.055, 1.5], [0, 1.54]], wax, 18); return k; };
      o.add(crayon([0.62, 0.055, 0.03]), [-3.0, 0, 2.05], 0.35).add(crayon([0.03, 0.16, 0.52]), [-1.9, 0, 2.75], -0.18).add(crayon([0.80, 0.42, 0.02]), [-4.3, 0, -0.1], 1.25).add(crayon([0.05, 0.30, 0.075]), [3.9, 0, 1.4], 1.9); this.solid[KITCHEN] = o.mesh(gl);
      const q = new Solid(), yel: Paint = [0.72, 0.40, 0.035, 0]; q.barrel([0, 0.15, 0], [[0, -2.9], [0.12, -2.9], [0.13, -2.62]], [0.62, 0.20, 0.17, 1], 14); q.barrel([0, 0.15, 0], [[0.138, -2.62], [0.138, -2.3]], [0.42, 0.36, 0.24, 5], 14); q.barrel([0, 0.15, 0], [[0.14, -2.3], [0.14, 2.3]], yel, 6); q.barrel([0, 0.15, 0], [[0.138, 2.3], [0.045, 2.78]], [0.60, 0.40, 0.23, 1], 12); q.barrel([0, 0.15, 0], [[0.045, 2.78], [0, 2.94]], [0.035, 0.033, 0.035, 1], 10); this.pencil = q.mesh(gl);
      const s = new Solid(); s.skin(24, 16, (i, j) => { const u = i / 24, v = j / 16, x = (u - 0.5) * 7.6, z = (v - 0.5) * 5.43, up = 0.02 + 0.32 * Math.pow(Math.max(0, u + (1 - v) - 1.45) / 0.55, 2) + 0.10 * Math.pow(Math.max(0, 0.9 - u - (1 - v) * 0.5) / 0.9, 4), c = Math.cos(0.13), t = Math.sin(0.13); return [-1.25 + x * c + z * t, up, -1.15 + z * c - x * t]; }, (_, i, j) => [i / 24, j / 16, 0, 0], -1); this.paper = s.mesh(gl);
    }
    { // the bar: a cup of coffee
      const o = new Solid(), g: Paint = [0.66, 0.63, 0.58, 0], p: V3 = [-2.7, 0, -1.9];
      round(o, p, [[0, 0.03], [1.0, 0.03], [1.5, 0.14], [1.96, 0.30], [2.0, 0.34], [1.95, 0.37], [1.45, 0.22], [1.0, 0.13], [0, 0.13]], g); round(o, add(p, [0, 0.13, 0]), [[0, 0.02], [0.62, 0.02], [0.70, 0.10], [0.98, 0.42], [1.14, 0.85], [1.19, 1.32], [1.17, 1.37], [1.11, 1.33], [1.07, 1.16]], g); round(o, add(p, [0, 0.13, 0]), [[1.08, 1.17], [0.9, 1.17]], [0.22, 0.10, 0.032, 3]); round(o, add(p, [0, 0.13, 0]), [[0.9, 1.17], [0.4, 1.175], [0, 1.175]], [0.30, 0.155, 0.055, 3]);
      ear(o, add(p, [1.08, 0.85, 0]), 0.35, 0.42, 0.36, 0.09, g); o.beam(add(p, [0.1, 0.36, 1.72]), add(p, [1.75, 0.42, 0.95]), 0.11, 0.05, [0.42, 0.38, 0.33, 5]); round(o, add(p, [0.02, 0.33, 1.76]), [[0, 0.06], [0.2, 0.07], [0.25, 0.09], [0.2, 0.04], [0, 0.02]], [0.42, 0.38, 0.33, 5], 20); this.solid[BAR] = o.mesh(gl);
    }
    { // the wedding: a candle, two glasses, petals
      const o = new Solid(), g = new Solid(), c: V3 = [-2.45, 0, -1.2];
      round(o, c, [[0, 0.09], [0.60, 0.09], [0.62, 0.12], [0.62, 0.62], [0.56, 0.66], [0, 0.63]], [0.86, 0.74, 0.55, 4]); o.beam(add(c, [0, 0.62, 0]), add(c, [0.02, 0.78, 0]), 0.03, 0.03, [0.02, 0.015, 0.01, 1]);
      round(g, c, [[0, 0.01], [0.66, 0.01], [0.72, 0.08], [0.76, 1.15], [0.74, 1.18], [0.71, 1.14], [0.67, 0.1]], [1, 1, 1, 2]);
      for (const p of [[2.2, 0, -1.9], [3.5, 0, -3.0]] as V3[]) { round(g, p, [[0.95, 0.02], [0.9, 0.05], [0.25, 0.12], [0.075, 0.3], [0.06, 1.2], [0.075, 2.3], [0.2, 2.5], [0.9, 2.72], [1.32, 3.05], [1.46, 3.5], [1.45, 3.75], [1.43, 3.75], [1.42, 3.5]], [1, 1, 1, 2]); round(o, p, [[0, 2.56], [0.2, 2.6], [0.88, 2.79], [1.26, 3.08], [1.38, 3.36], [0.7, 3.37], [0, 3.37]], [0.84, 0.60, 0.26, 6]); }
      let q = 5; const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647);
      for (const [x, z] of [[-1.2, 2.3], [-3.3, 1.3], [2.9, 1.2], [3.6, -0.1], [-0.9, -3.0], [1.4, 3.0], [-4.2, -2.6]]) { const a = rnd() * 6, k = 0.8 + 0.4 * rnd(), w = 0.36 * k, l = 0.5 * k; o.skin(8, 6, (i, j) => { const u = (i / 8 - 0.5) * 2, v = j / 6, wide = w * Math.sin(PI * Math.min(0.96, v * 0.9 + 0.08)), px = u * wide, pz = (v - 0.5) * l * 2, y = 0.03 + 0.30 * u * u * wide + 0.22 * Math.pow(v, 3); return [x + px * Math.cos(a) + pz * Math.sin(a), y, z + pz * Math.cos(a) - px * Math.sin(a)]; }, [0.80, 0.58, 0.55, 1], -1); }
      this.solid[WEDDING] = o.mesh(gl); this.clear[WEDDING] = g.mesh(gl);
    }
    { // the lake: a lantern, and the float of a fishing line
      const o = new Solid(), g = new Solid(), m: Paint = [0.075, 0.095, 0.085, 5], p: V3 = [2.9, 0, -1.9], at = (x: number, y: number, z: number): V3 => { const c = Math.cos(0.45), s = Math.sin(0.45); return [p[0] + x * c + z * s, y, p[2] + z * c - x * s]; }, bar = (a: V3, b: V3, t: number) => o.beam(at(...a), at(...b), t, t, m);
      o.beam(at(-1, 0.12, 0), at(1, 0.12, 0), 2.0, 0.24, m); o.beam(at(-0.92, 2.76, 0), at(0.92, 2.76, 0), 1.84, 0.12, m); for (const [x, z] of [[-0.85, -0.85], [0.85, -0.85], [0.85, 0.85], [-0.85, 0.85]]) bar([x, 0.2, z], [x, 2.75, z], 0.11);
      const roof = (r: number, y: number): V3[] => [[-r, y, r], [r, y, r], [r, y, -r], [-r, y, -r]].map(([x, h, z]) => at(x, h, z)); { const a = roof(1.0, 2.82), b = roof(0.36, 3.4); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; o.quad(a[i], a[j], b[j], b[i], m); } o.quad(b[0], b[1], b[2], b[3], m); }
      for (let i = 0; i < 14; i++) { const a = (i / 14) * PI, b = ((i + 1) / 14) * PI; bar([0.62 * Math.cos(a), 3.4 + 0.72 * Math.sin(a), 0], [0.62 * Math.cos(b), 3.4 + 0.72 * Math.sin(b), 0], 0.06); }
      round(o, p, [[0, 0.24], [0.42, 0.24], [0.42, 1.18], [0.36, 1.22], [0, 1.18]], [0.86, 0.72, 0.52, 4], 24); o.beam(at(0, 1.18, 0), at(0.02, 1.36, 0), 0.03, 0.03, [0.02, 0.015, 0.01, 1]);
      { const f: V3 = [-2.7, 0, -1.3], k = 14, ball = (a: number, b: number, c: Paint) => round(o, add(f, [0, 0.52, 0]), Array.from({ length: k + 1 }, (_, i) => { const t = a + ((b - a) * i) / k; return [0.52 * Math.cos(t), 0.52 * Math.sin(t)] as [number, number]; }), c, 36); ball(-PI / 2, 0, [0.66, 0.63, 0.58, 0]); ball(0, PI / 2, [0.60, 0.05, 0.03, 0]); o.beam(add(f, [0, 1.0, 0]), add(f, [0.02, 1.35, 0]), 0.09, 0.09, [0.66, 0.63, 0.58, 0]); }
      for (let i = 0; i < 4; i++) { const c = [[-0.8, 0.8], [0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]], j = (i + 1) % 4; g.quad(at(c[i][0], 0.24, c[i][1]), at(c[j][0], 0.24, c[j][1]), at(c[j][0], 2.7, c[j][1]), at(c[i][0], 2.7, c[i][1]), [1, 1, 1, 2]); }
      this.solid[LAKE] = o.mesh(gl); this.clear[LAKE] = g.mesh(gl);
    }
  }

  /** How the coaster stands: how far it has turned, how far it leans back (all the way when it lies), and where its middle is. */
  private stands(s: number): { pose: Pose; turn: number } {
    const up = ease(0.16, 0.62, s), fall = ease(3.56, 4.06, s), T = this.clock;
    let turn = mix(LEAN.turn, 0, up); TURNS.forEach(([a, b], i) => { turn += (i < 3 ? 3 : 13) * PI * (i < 3 ? ease(a, b, s) : 1 - Math.pow(1 - clamp((s - a) / (b - a)), 2.2) * (1 - 0 * s)); });
    const quiet = up * (1 - fall) * TURNS.reduce((k, [a, b]) => k * (1 - smooth(a - 0.04, a + 0.06, s) * (1 - smooth(b - 0.08, b + 0.04, s))), 1); turn += quiet * 0.10 * Math.sin(T * 0.55);
    const back = mix(LEAN.back, 0.02 + 0.012 * Math.sin(T * 0.8), up) + (PI / 2 - 0.02) * Math.pow(fall, 1.6) + 0.05 * Math.sin(turn * 0.5) * smooth(3.9, 3.98, s) * (1 - smooth(3.98, 4.06, s)), high = R * Math.cos(back) + (THICK / 2) * Math.abs(Math.sin(back));
    const p = mix3(mix3([LEAN.x, 0, LEAN.z - R * Math.sin(LEAN.back)], [0, 0, 0], up), REST, ease(3.5, 4.0, s));
    return { pose: { p: [p[0], high, p[2]], q: qmul(axis([0, 1, 0], turn), axis([1, 0, 0], -back)) }, turn };
  }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl;
    this.clock += dt;
    const closing = s > 3.5, wide = L.last.w < L.w, box = closing ? this.lastBox() : L.photo, room = L.room, photoCam = this.photoCam(box);
    const far: Cam = { f: wide ? L.h * 0.86 : L.w * 1.16, x: L.w / 2, y: room.y + room.h * 0.52 }, home = smooth(3.62, END, s), near = closing ? 1 - home : smooth(0.08, 0.6, s), cam = Stand.between(photoCam, far, near);
    const at = VIEW.map((v) => v[0]), rest = VIEW.map((v) => !!v[3]), eye0 = glide(at, VIEW.map((v) => v[1]), rest, s), aim = glide(at, VIEW.map((v) => v[2]), rest, s);
    const round = clamp(Math.sin(input.yaw) * 0.5 + input.tiltY * 0.2, -0.5, 0.5), lift = clamp((input.pitch + input.tiltX) * 0.35, -0.12, 0.25), arm = sub(eye0, aim), eye = add(aim, qrot(axis([0, 1, 0], round), add(arm, [0, lift * Math.hypot(...arm) * 0.6, 0])));
    const view = lookAt(eye, aim, [0, 1, 0]), M = poseMatrix(view, new Float32Array(16)), P = this.lens(cam, 0.3, 80), out = qconj(view.q), ax = [qrot(out, [1, 0, 0]), qrot(out, [0, 1, 0]), qrot(out, [0, 0, 1])], turned = [0, 1, 2].flatMap((r) => ax.map((a) => a[r])), one = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

    // which place we are in, and how far the next has been swept in
    const { pose, turn } = this.stands(s), facing = qrot(pose.q, [0, 0, 1]);
    let a = KITCHEN, b = KITCHEN, sweep = 0, start = 0;
    TURNS.forEach(([from, , place], i) => { if (s < from) return; const base = i * 3 * PI + 2 * PI; a = i ? TURNS[i - 1][2] : KITCHEN; b = place; sweep = clamp((turn - base) / PI); start = base + PI / 2; if (sweep >= 1) a = b; });
    if (sweep <= 0) b = a;
    const front = s < 1.5 ? 0 : s < 3.2 ? 2 : BLANK, behind = s < 0.7 ? BLANK : s < 2.4 ? 1 : 3, blank = smooth(2.2, 2.3, s);
    const set = (name: string) => { const u = this.use(name), g = this.progs[name].u; u.tex('uNoise', 0, this.tex.noise); gl.uniform1i(g.uA, a); gl.uniform1i(g.uB, b); u.v1('uSweep', sweep); u.v1('uSwept', start); u.v2('uAxle', pose.p[0], pose.p[2]); u.v1('uTime', this.clock); u.v3('uFrom', eye); u.m4('uP', P); u.m4('uM', M); return u; };

    this.begin();
    { const u = set('room'); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v3('uCam', [cam.f, cam.x, cam.y]); u.m3('uTurn', turned); gl.uniform4fv(this.progs.room.u.uPots, new Float32Array([...POTS[a].flat(), ...POTS[b].flat()])); u.v3('uDisc', pose.p); u.v3('uFace', facing); u.v1('uR', R); draw(gl, this.quad); }
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    this.blend(true);
    if (a === KITCHEN || b === KITCHEN) { const u = set('paper'); u.m4('uIn', one); u.tex('uDrawn', 2, this.tex.crayon); u.v1('uBlank', blank); u.v3('uDisc', pose.p); u.v3('uFace', facing); u.v1('uR', R); draw(gl, this.paper); }
    const prop = (own: number, m: Mesh, A: Float32Array, shade = 0) => { const u = set('prop'); gl.uniform1i(this.progs.prop.u.uOwn, own); u.m4('uIn', A); u.v4('uDark', [pose.p[0], pose.p[1], 0, shade]); draw(gl, m); }, places = a === b ? [a] : [a, b];
    for (const w of places) prop(w, this.solid[w], one);
    if (blank > 0 && places.includes(KITCHEN)) prop(KITCHEN, this.pencil, poseMatrix({ p: [-1.5, 0.06, -1.0], q: axis([0, 1, 0], 0.62) }, new Float32Array(16)));
    // the coaster: its edge, and a face on either side
    prop(-1, this.rim, poseMatrix(pose, new Float32Array(16)));
    for (const side of [1, -1]) { const q: Q4 = side > 0 ? pose.q : qmul(pose.q, axis([0, 1, 0], PI)), p = add(pose.p, qrot(q, [0, 0, THICK / 2 + 0.002])); const u = set('wood'); u.m4('uIn', poseMatrix({ p, q }, new Float32Array(16))); u.v1('uR', R); u.tex('uWood', 2, this.tex.face); u.tex('uDesigns', 3, this.tex.designs); gl.uniform1i(this.progs.wood.u.uWhich, side > 0 ? front : behind); gl.enable(gl.CULL_FACE); draw(gl, this.disc); gl.disable(gl.CULL_FACE); }
    gl.depthMask(false); for (const w of places) if (this.clear[w]) prop(w, this.clear[w] as Mesh, one);
    this.blend(false);
    // flames, steam, fireflies
    const flat = (q: V3): V3 => add(qrot(view.q, q), view.p), here = (w: number) => (a === b ? +(a === w) : a === w ? 1 - smooth(0.2, 0.7, sweep) : b === w ? smooth(0.4, 0.9, sweep) : 0);
    this.flame(P, flat([-2.43, 0.78, -1.2]), 0.62, here(WEDDING)); this.flame(P, flat([2.92, 1.34, -1.9]), 0.72, here(LAKE));
    const pos: number[] = [], shine: number[] = [], put = (q: V3, size: number, c: V3, k: number, cover = 0) => { if (k <= 0.004 || pos.length >= 600) return; const v = flat(q); if (v[2] > -0.6) return; pos.push(...v, size); shine.push(c[0] * k, c[1] * k, c[2] * k, cover * k); };
    const T = this.clock;
    if (here(BAR) > 0) for (let i = 0; i < 16; i++) { const t = (i / 16 + T * 0.09) % 1; put([-2.7 + 0.34 * Math.sin(i * 2.1 + t * 5) * (0.4 + t), 1.4 + 3.2 * t, -1.9 + 0.2 * Math.cos(i * 1.7)], 0.45 + 1.1 * t, [0.55, 0.42, 0.32], 0.15 * Math.sin(PI * t) * here(BAR), 0.5); }
    if (here(KITCHEN) > 0) for (let i = 0; i < 14; i++) { const t = (i / 14 + T * 0.08) % 1; put([2.65 + 0.36 * Math.sin(i * 2.3 + t * 5) * (0.4 + t), 3.2 + 2.6 * t, -1.25 + 0.2 * Math.cos(i * 1.7)], 0.5 + 1.1 * t, [0.95, 0.92, 0.86], 0.11 * Math.sin(PI * t) * here(KITCHEN), 0.6); }
    if (here(WEDDING) > 0) put([-2.43, 1.0, -1.2], 2.6, [0.55, 0.27, 0.09], 0.42 * here(WEDDING));
    if (here(LAKE) > 0) { put([2.92, 1.6, -1.9], 3.6, [0.6, 0.30, 0.10], 0.45 * here(LAKE)); for (let i = 0; i < 18; i++) { const w = 0.5 + 0.5 * Math.sin(T * (0.7 + 0.13 * (i % 5)) + i * 2.4); put([-7 + ((i * 5.3) % 14) + 0.5 * Math.sin(T * 0.3 + i), 0.8 + ((i * 1.7) % 5.6) + 0.3 * Math.sin(T * 0.5 + i * 2), -4 - ((i * 2.9) % 9)], 0.20, [0.75, 0.80, 0.22], w * w * here(LAKE)); } }
    this.lay(P, pos, shine); gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);

    const frame = closing ? smooth(3.86, END, s) : 1 - smooth(0.12, 0.5, s);
    this.mat(box, closing, frame);
    let colour = L.paper; TURNS.forEach(([from, to], i) => { colour = mix3(colour, i < 3 ? NIGHTS[i] : L.paper, smooth(mix(from, to, 0.5), mix(from, to, i < 3 ? 0.9 : 0.72), s)); });
    this.strip(s, colour, closing ? frame : 0);
  }
}

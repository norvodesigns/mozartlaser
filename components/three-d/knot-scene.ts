// The page of the Celtic cross board. A whitewashed kitchen in the morning: the board leans on the wall beside a jug of ivy and oak.
// The knot that runs through all four arms of the cross is one line, closed in itself. We go down to its foot, and it comes up out of
// the wood and runs on ahead of us, over and under, and a year grows along it: ivy and blossom up the shaft, full leaf to the right,
// oak and acorns at the head, snow to the left, and back at the foot it is spring again. From above one sees the whole year at once;
// then it goes back into the wood, and the board leans in its kitchen in the last of the sun.

import { boardSide } from './board-side';
import { draw, mesh, type Mesh } from './gl';
import * as S from './knot-shaders';
import { noises, Stand, type Cam } from './kit';
import type { BoardFiles } from './kit-files';
import { FULL_VS, MAT_FS } from './kit-shaders';
import { add, axis, clamp, cross, lookAt, mix, mix3, mul, norm, poseMatrix, qconj, qrot, smooth, sub, type Pose, type V3 } from './math';
import type { Input, Turn } from './stage-engine';
import { Solid, type Paint } from './solid';
import { glide, much, type Track } from './tracks';

type Four = [number, number, number, number];
/** A point of a line: where, how high (-1 under, 1 over), and how far along. */
type Bead = [x: number, y: number, up: number, along: number];
const deg = Math.PI / 180, PI = Math.PI, END = 3.95;
/** The board leans back against the wall; its foot stands at the room's nought. */
const LEAN = 9 * deg, PLACE: Pose = { p: [0, 6 * Math.cos(LEAN), -6 * Math.sin(LEAN)], q: axis([1, 0, 0], -LEAN) };
const onBoard = (v: V3): V3 => qrot(qconj(PLACE.q), sub(v, PLACE.p));
const EYE = onBoard([0, 7.4, 19.2]), DOWN = 13 * deg, AT = onBoard([0, 7.4 - 20 * Math.sin(DOWN), 19.2 - 20 * Math.cos(DOWN)]);
const VIEW: [when: number, eye: V3, at: V3, rest?: boolean][] = [
  [0, EYE, AT, true], [0.10, EYE, AT, true], [0.62, [0.5, -6.9, 3.6], [0, -2.0, 0]], [1.02, [0.7, -3.6, 3.1], [0.1, 0.4, 0]], [1.42, [2.0, -1.6, 3.2], [2.1, 1.7, 0]], [1.86, [0.5, 0.2, 3.3], [0, 3.1, 0]],
  [2.30, [-2.0, -1.6, 3.2], [-2.1, 1.7, 0]], [2.62, [-0.6, -3.9, 4.4], [-0.1, 0.2, 0]], [3.02, [0, -3.6, 11.6], [0, 0.95, 0]], [END, EYE, AT, true],
];
/** How far along the line has come up; how far it has gone back; from the kitchen into the year. */
const FRONT: Track = [[0.44, -0.02], [1.00, 0.31], [1.36, 0.50], [1.78, 0.68], [2.20, 0.90], [2.58, 1.05], [2.80, 1.14]], SINK: Track = [[3.12, 0], [3.52, 1]], OUT: Track = [[0.36, 0], [0.74, 1], [3.06, 1], [3.46, 0]];
const YEAR: [when: number, season: Four][] = [[0, [1, 0, 0, 0]], [1.06, [1, 0, 0, 0]], [1.36, [0, 1, 0, 0]], [1.52, [0, 1, 0, 0]], [1.80, [0, 0, 1, 0]], [1.98, [0, 0, 1, 0]], [2.24, [0, 0, 0, 1]], [2.42, [0, 0, 0, 1]], [2.70, [1, 0, 0, 0]], [3.0, [0.8, 0.2, 0, 0]]];
const season = (s: number): Four => { let i = 0; while (i < YEAR.length - 1 && s >= YEAR[i + 1][0]) i++; if (i === YEAR.length - 1) return YEAR[i][1]; const t = smooth(YEAR[i][0], YEAR[i + 1][0], s); return YEAR[i][1].map((v, k) => mix(v, YEAR[i + 1][1][k], t)) as Four; };
const JUG = [-5.7, 0.6], HUB = [-0.04, 1.89], POTS: Four[] = [[JUG[0], JUG[1], 1.5, 5.3], [5.5, 1.5, 1.95, 1.4], [-2.4, 2.2, 0.35, 0.5]];
const HALF = 0.14, HIGH = 0.13, BASE = 0.13, SWING = 0.10; // the cord: half as wide as it is, how thick, how high it runs, and how much more or less where it crosses

export class KnotScene extends Stand {
  private side!: Mesh; private cords: Mesh[] = []; private leaves!: Mesh; private many = 0; private twigs!: Mesh; private few = 0; private fall!: Mesh; private props!: Mesh; private nuts!: Mesh;

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<KnotScene> {
    const scene = new KnotScene(gl);
    scene.make('room', FULL_VS, S.ROOM_FS); scene.make('board', S.BOARD_VS, S.BOARD_FS); scene.make('side', S.SIDE_VS, S.SIDE_FS); scene.make('cord', S.CORD_VS, S.CORD_FS); scene.make('leaf', S.LEAF_VS, S.LEAF_FS);
    scene.make('fall', S.FALL_VS, S.FALL_FS); scene.make('prop', S.PROP_VS, S.PROP_FS); scene.make('hold', S.HOLD_VS, S.HOLD_FS); scene.make('mat', FULL_VS, MAT_FS);
    scene.tex.noise = noises(gl);
    await turn();
    scene.things();
    await scene.ready(files, turn);
    return scene;
  }

  protected build() {
    super.build();
    const gl = this.gl, knot = (this.data as typeof this.data & { knot: Bead[][] }).knot;
    this.side = boardSide(gl, 4.6, 6, 0.5, false);
    // the cord: a low rounded band swept along every line
    const shape: [x: number, z: number, nx: number, nz: number][] = [[-1, -0.2, -1, 0], [-1, 0.55, -1, 0.1], [-0.93, 0.85, -0.7, 0.7], [-0.78, 0.98, -0.25, 0.97], [0, 1.08, 0, 1], [0.78, 0.98, 0.25, 0.97], [0.93, 0.85, 0.7, 0.7], [1, 0.55, 1, 0.1], [1, -0.2, 1, 0]], M = shape.length;
    const leaf: number[] = [];
    let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const kindAt = (x: number, y: number) => { const a = x - HUB[0], b = y - HUB[1], r = Math.hypot(a, b) + 0.35, w = [-b, a, b, -a].map((v) => Math.pow(Math.max(v / r, 0) + 0.02, 3)); let t = rnd() * w.reduce((p, q) => p + q, 0), k = 0; while (k < 3 && t > w[k]) t -= w[k++]; return k; };
    this.cords = knot.map((q, line) => {
      const n = q.length, at: number[] = [], nor: number[] = [], run: number[] = [], ix: number[] = [], heading = (i: number): V3 => { const a = q[(i + n - 1) % n], b = q[(i + 1) % n]; return norm([b[0] - a[0], b[1] - a[1], 0]); };
      const height = (i: number) => BASE + SWING * q[(i + n) % n][2];
      for (let i = 0; i <= n; i++) { // the last ring is the first again, at the end of the line
        const p = q[i % n], t = heading(i % n), sx: V3 = [t[1], -t[0], 0], rise = (height(i + 1) - height(i - 1)) / 0.14, u = i === n ? (line ? q[0][3] : 1) : p[3];
        for (const [x, z, a, b] of shape) { at.push(p[0] + sx[0] * x * HALF, p[1] + sx[1] * x * HALF, z * HIGH); nor.push(...norm(add(add(mul(sx, a), [0, 0, b]), mul(t, -rise * b)))); run.push(u, height(i) - HIGH * 0.5); }
        if (i < n) for (let j = 0; j < M - 1; j++) { const a = i * M + j, c = a + M; ix.push(a, a + 1, c, a + 1, c + 1, c); }
      }
      // what grows on it
      for (let i = 0; i < n; i++) {
        const p = q[i], t = heading(i), sx: V3 = [t[1], -t[0], 0], z = height(i) + HIGH * 0.45, kind = kindAt(p[0], p[1]), under = p[2] < -0.35; if (under) continue;
        const grow = (off: number, turn: number, up: number, size: number, k: number, face: V3 = [0, 0, 1]) => { const d = norm(add(add(mul(t, Math.cos(turn)), mul(sx, Math.sin(turn))), [0, 0, up])); leaf.push(p[0] + sx[0] * off, p[1] + sx[1] * off, z - Math.abs(off) * 0.25, p[3], ...d, size, ...norm(add(face, [rnd() * 0.5 - 0.25, rnd() * 0.5 - 0.25, 0])), k); };
        const w = i % 2 ? 1 : -1;
        if (kind === 0) { if (rnd() < 0.62) grow(w * 0.12, w * (0.8 + 0.5 * rnd()), 0.35, 0.15 + 0.09 * rnd(), 0); if (rnd() < 0.24) grow((rnd() - 0.5) * 0.22, rnd() * 6, 0.02, 0.10 + 0.04 * rnd(), 3); }
        else if (kind === 1) { grow(w * 0.12, w * (0.9 + 0.5 * rnd()), 0.30 + 0.3 * rnd(), 0.22 + 0.11 * rnd(), 1); if (rnd() < 0.35) grow(-w * 0.10, -w * (0.7 + 0.6 * rnd()), 0.6, 0.18 + 0.08 * rnd(), 1); }
        else if (kind === 2) { if (rnd() < 0.62) grow(w * 0.12, w * (0.7 + 0.8 * rnd()), 0.22 + 0.35 * rnd(), 0.30 + 0.13 * rnd(), 2); }
        else if (rnd() < 0.24) grow(w * 0.12, w * (0.8 + 0.6 * rnd()), 0.28, 0.17 + 0.07 * rnd(), 4);
      }
      return mesh(gl, [[0, 3, new Float32Array(at)], [1, 3, new Float32Array(nor)], [2, 2, new Float32Array(run)]], new Uint32Array(ix));
    });
    // oak leaves that have come down at the head of the cross, and petals at its foot
    for (let i = 0; i < 60; i++) { const head = i < 34, a = rnd() * 6.3, r = 0.5 + 1.5 * Math.sqrt(rnd()), x = head ? r * Math.cos(a) * 1.1 : (rnd() - 0.5) * 3.4, y = head ? 3.2 + r * 0.75 * Math.sin(a) : -3.9 + rnd() * 3.4, b = rnd() * 6.3; leaf.push(x, y, 0.012, head ? 0.47 + 0.08 * rnd() : 0.03 + 0.08 * (y + 3.9) / 3.4, Math.cos(b), Math.sin(b), 0.10, head ? 0.26 + 0.12 * rnd() : 0.10, (rnd() - 0.5) * 0.4, (rnd() - 0.5) * 0.4, 1, head ? 2 : 3); }
    this.many = leaf.length / 12; this.leaves = this.leafMesh(leaf);
  }

  private leafMesh(list: number[]) {
    const v: number[] = [], ix: number[] = [], n = 4, m = 5, all = new Float32Array(list), part = (o: number) => { const a = new Float32Array((list.length / 12) * 4); for (let i = 0; i < a.length / 4; i++) for (let k = 0; k < 4; k++) a[i * 4 + k] = all[i * 12 + o + k]; return a; };
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) v.push(i / n - 0.5, j / m);
    for (let i = 0; i < v.length; i += 2) v[i] *= 1.24;
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, c = a + n + 1; ix.push(a, a + 1, c, a + 1, c + 1, c); }
    return mesh(this.gl, [[0, 2, new Float32Array(v)], [1, 4, part(0), 1], [2, 4, part(4), 1], [3, 4, part(8), 1]], new Uint16Array(ix), list.length / 12);
  }

  /** What stands beside the board: a stoneware jug with ivy and oak in it, a soda bread, three acorns. In the room's own place. */
  private things() {
    const gl = this.gl, o = new Solid(), round = (g: Solid, at: V3, line: [r: number, y: number][], paint: Paint, sides = 44) => g.skin(sides, line.length - 1, (i, j) => { const a = (i / sides) * PI * 2; return [at[0] + line[j][0] * Math.cos(a), at[1] + line[j][1], at[2] - line[j][0] * Math.sin(a)]; }, paint);
    const j: V3 = [JUG[0], 0, JUG[1]]; round(o, j, [[0, 0.02], [1.0, 0.02], [1.12, 0.12], [1.42, 0.9], [1.56, 1.8], [1.50, 2.7], [1.20, 3.6], [0.98, 4.2], [0.96, 4.7], [1.12, 5.15], [1.18, 5.22], [1.10, 5.2], [0.90, 4.7], [0.88, 4.2]], [0.66, 0.60, 0.50, 6]); round(o, j, [[0.92, 4.4], [0, 4.4]], [0.03, 0.03, 0.025, 1]);
    o.skin(20, 10, (i, k) => { const a = -PI / 2 + (i / 20) * PI, b = (k / 10) * PI * 2, x = -1.02 - 0.95 * Math.cos(a) - 0.15 * Math.cos(b) * Math.cos(a), y = 3.4 + 1.25 * Math.sin(a) + 0.15 * Math.cos(b) * Math.sin(a); return [j[0] + x, y, j[2] + 0.2 + 0.14 * Math.sin(b)]; }, [0.66, 0.60, 0.50, 6]);
    o.skin(48, 14, (i, k) => { const a = (i / 48) * PI * 2, t = k / 14, r = 1.95 * Math.pow(Math.sin((PI / 2) * Math.min(1, t * 1.04)), 0.62), y = 0.06 + 1.46 * Math.pow(Math.max(0, Math.cos((PI / 2) * t)), 0.62), c = Math.min(Math.abs(r * (Math.cos(a) * 0.8 + Math.sin(a) * 0.6)), Math.abs(r * (Math.cos(a) * 0.6 - Math.sin(a) * 0.8))); return [5.5 + r * Math.cos(a), y - 0.34 * smooth(0.42, 0.06, c) * smooth(1.0, 0.72, t), 1.5 + r * Math.sin(a)]; }, [0.5, 0.3, 0.1, 7], -1);
    const twig: number[] = []; let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    /** A twig from the jug through its points, with leaves of one kind left and right of it. */
    const spray = (pts: V3[], kind: number, size: number, step: number) => {
      for (let i = 0; i < pts.length - 1; i++) o.beam(pts[i], pts[i + 1], 0.09 - 0.012 * i, 0.09 - 0.012 * i, kind === 2 ? [0.13, 0.085, 0.05, 1] : [0.11, 0.12, 0.05, 1]);
      let w = 1; for (let i = 0; i < pts.length - 1; i++) { const d = sub(pts[i + 1], pts[i]), l = Math.hypot(...d), t = norm(d); for (let a = i ? 0 : 0.35 * l; a < l; a += step) { const p = add(pts[i], mul(t, a)), sx = norm(cross(t, [0.1, 0.2, 1])), dir = norm(add(add(mul(t, 0.45), mul(sx, w * (0.7 + 0.4 * rnd()))), [0, -0.12, 0.35 * rnd()])); w = -w; const f = norm([rnd() * 0.7 - 0.45, 0.30 + 0.3 * rnd(), 1]); twig.push(...p, 0, ...dir, size * (0.8 + 0.45 * rnd()), ...f, kind); } }
    };
    const from = (...p: V3[]) => p.map((q): V3 => [JUG[0] + q[0], q[1], JUG[1] + q[2]]);
    spray(from([0.2, 4.6, -0.2], [0.0, 7.6, -0.7], [0.5, 10.6, -1.3], [1.9, 13.2, -1.7], [4.0, 14.3, -1.8], [5.9, 14.2, -1.6]), 1, 1.05, 0.60); spray(from([-0.2, 4.6, 0], [-0.7, 7.4, 0.1], [-0.6, 10.0, 0], [0.2, 12.4, -0.3], [1.0, 14.6, -0.4]), 1, 1.0, 0.64); spray(from([-0.1, 4.6, 0.2], [-0.2, 6.2, 0.5], [-0.1, 7.6, 0.6]), 0, 0.72, 0.50); spray(from([-0.3, 4.6, -0.2], [-1.4, 6.6, -0.1], [-2.2, 8.8, 0]), 1, 1.0, 0.66); spray(from([-0.5, 4.7, 0.6], [-1.0, 4.5, 1.2], [-1.2, 3.0, 1.5], [-1.1, 1.6, 1.7]), 1, 0.80, 0.52);
    this.few = twig.length / 12; this.twigs = this.leafMesh(twig); this.props = o.mesh(gl);
    const n = new Solid(), nut = (at: V3, turn: number) => { const a = new Solid(); round(a, [0, 0, 0], [[0, -0.42], [0.05, -0.38], [0.17, -0.24], [0.235, 0], [0.235, 0.14]], [0.40, 0.215, 0.065, 0], 20); round(a, [0, 0, 0], [[0.235, 0.10], [0.29, 0.12], [0.27, 0.26], [0.15, 0.37], [0.03, 0.40], [0.025, 0.56], [0, 0.56]], [0.27, 0.185, 0.10, 8], 20); const g = a as unknown as { p: number[]; n: number[] }; for (const v of [g.p, g.n]) for (let i = 0; i < v.length; i += 3) { const y = v[i + 1], z = v[i + 2]; v[i + 1] = z; v[i + 2] = -y; } n.add(a, at, turn); };
    nut([-2.6, 0.25, 2.2], 0.6); nut([-1.75, 0.25, 2.9], 2.3); nut([-3.3, 0.25, 3.3], -1.0); this.nuts = n.mesh(gl);
    this.fall = mesh(gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])], [1, 4, new Float32Array(Array.from({ length: 480 }, rnd)), 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), 120);
  }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl, T = (this.clock += dt);
    const closing = s > 3.05, wide = L.last.w < L.w, box = closing ? this.lastBox() : L.photo, room = L.room, photoCam = this.photoCam(box);
    const far: Cam = { f: wide ? L.h * 0.92 : L.w * 1.12, x: L.w / 2, y: room.y + room.h * 0.52 }, home = smooth(3.2, END, s), near = closing ? 1 - home : smooth(0.08, 0.62, s), cam = Stand.between(photoCam, far, near);
    const at = VIEW.map((v) => v[0]), rest = VIEW.map((v) => !!v[3]), eye0 = glide(at, VIEW.map((v) => v[1]), rest, s), aim = glide(at, VIEW.map((v) => v[2]), rest, s), ride = smooth(0.3, 0.62, s) * (1 - smooth(2.7, 3.02, s));
    const round = clamp(Math.sin(input.yaw) * 0.5 + input.tiltY * 0.2, -0.5, 0.5), lift = clamp((input.pitch + input.tiltX) * 0.35, -0.12, 0.25), up = norm([0, 1 - ride, ride]), arm = sub(eye0, aim), eye = add(aim, qrot(axis(up, round), add(arm, mul(up, lift * Math.hypot(...arm) * 0.6))));
    const view = lookAt(eye, aim, up), M = poseMatrix(view, new Float32Array(16)), P = this.lens(cam, 0.25, 90), out = qconj(view.q), ax = [qrot(out, [1, 0, 0]), qrot(out, [0, 1, 0]), qrot(out, [0, 0, 1])], turned = [0, 1, 2].flatMap((r) => ax.map((a) => a[r])), one = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const front = much(FRONT, s), sink = much(SINK, s), away = much(OUT, s), year = season(s), sum = year.reduce((a, b) => a + b, 0), toRoom = poseMatrix(PLACE, new Float32Array(16)), back: Pose = { q: qconj(PLACE.q), p: onBoard([0, 0, 0]) }, toBoard = poseMatrix(back, new Float32Array(16)), pots = new Float32Array(POTS.flat());
    const set = (name: string) => { const u = this.use(name), g = this.progs[name].u; u.tex('uNoise', 0, this.tex.noise); u.tex('uCord', 1, this.tex.cord); u.v1('uTime', T); u.v1('uOut', away); u.v1('uFront', front); u.v1('uSink', sink); u.v1('uMist', 1 - smooth(2.55, 3.0, s)); u.v1('uLate', smooth(2.9, 3.2, s)); u.v3('uFrom', eye); u.m4('uRoom', toRoom); u.m4('uBack', toBoard); u.v4('uYear', year.map((v) => v / sum)); if (g.uPots) gl.uniform4fv(g.uPots, pots); u.m4('uP', P); u.m4('uM', M); return u; };

    this.begin();
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.colorMask(false, false, false, false); { const u = this.use('hold'); u.m4('uP', P); u.m4('uM', M); draw(gl, this.face); } gl.colorMask(true, true, true, true);
    { const u = set('room'); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v3('uCam', [cam.f, cam.x, cam.y]); u.m3('uTurn', turned); draw(gl, this.quad); }
    this.blend(true);
    set('side'); draw(gl, this.side);
    { const u = set('board'); u.tex('uFace', 2, this.tex.face); draw(gl, this.face); }
    if (front > 0 && sink < 1) {
      for (const m of this.cords) { const u = set('cord'); u.tex('uFace', 2, this.tex.face); draw(gl, m); }
      const u = set('leaf'); u.m4('uIn', one); u.v1('uStill', 0); draw(gl, this.leaves, this.many);
    }
    // after the board, which shows through them while they come and go
    if (away < 1) for (const m of [this.props, this.nuts]) { const u = set('prop'); u.m4('uIn', toBoard); u.v1('uShow', 1 - smooth(0.3, 0.9, away)); draw(gl, m); }
    if (away < 0.9) { const u = set('leaf'); u.m4('uIn', toBoard); u.v1('uStill', 1); draw(gl, this.twigs, this.few); }
    { const fly = away * (1 - smooth(2.62, 2.95, s)); if (fly > 0.02) { gl.depthMask(false); const u = set('fall'); u.v1('uMuch', fly); u.v3('uMid', add(aim, [0, -0.6, 0])); draw(gl, this.fall, 120); gl.depthMask(true); } }
    this.blend(false);
    gl.disable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);

    const frame = closing ? smooth(3.45, END, s) : 1 - smooth(0.12, 0.5, s);
    this.mat(box, closing, frame);
    this.strip(s, mix3(L.paper, L.paper, 0), closing ? frame : 0);
  }
}

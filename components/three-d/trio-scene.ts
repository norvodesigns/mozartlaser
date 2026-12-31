// The page of the three plaques. The room goes dark and the engraved moon is the only light in it; its wood gives way to a night sky,
// and it moves on behind the plaques: past the tower of the bridge, past the spire of Big Ben, each wood opening as it comes by.
// Then it goes back over all three, and into its own plaque again.

import { draw, texture, type Mesh } from './gl';
import * as B from './ben-shaders';
import * as G from './gate-shaders';
import * as S from './trio-shaders';
import { bigBen, dial } from './ben-build';
import { bridge } from './gate-build';
import { DAYLIGHT, mixLight, noises, seen, Stand, type Cam, type Light } from './kit';
import type { BoardData, BoardFiles } from './kit-files';
import { FULL_VS } from './kit-shaders';
import { add, clamp, euler, mix, mix3, mixPose, mul, norm, poseMatrix, qconj, qmul, qrot, smooth, type Pose, type V3 } from './math';
import { hex } from './hex';
import type { Box, Input, Turn } from './stage-engine';
import { WIRE_VS } from './solid';
import { glide } from './tracks';

/** The colour behind the words. */
const INK = hex('#10141f');
const HOME = 3.62, END = 4.1; // when it begins to be day in the room again, and when it is
/** Where the bridge and the tower were drawn from (gate-scene, ben-scene): the place, the way it looks, its lens and its middle in parts of the picture's width and height. */
const DRAWN = {
  bridge: { eye: [-256.2, 137.5, 185.7] as V3, look: turned(Math.PI / 2 - 0.565, 0.019, 0), f: 1242.1 / 1500, at: [685.1 / 1500, 522.1 / 1200] },
  tower: { eye: [-32.38, 15.81, 50.77] as V3, look: turned(0.5622, 0.6578, 0.0121), f: 2545.7 / 1200, at: [0.5, 0.5] },
};
/** From the world to a camera that looks `yaw` round from -z towards +x, and up by `pitch`. */
function turned(yaw: number, pitch: number, roll: number) { return qmul(euler(0, 0, -roll), qmul(euler(-pitch, 0, 0), euler(0, yaw, 0))); }

type One = { data: BoardData; shelf: Pose; face: Mesh; edge: Mesh; wood: WebGLTexture; px: [number, number] };
const [SKY, BRIDGE, TOWER] = [0, 1, 2];
const after = (a: Pose, b: Pose): Pose => ({ p: add(qrot(a.q, b.p), a.p), q: qmul(a.q, b.q) });
const back = (a: Pose): Pose => { const q = qconj(a.q); return { p: mul(qrot(q, a.p), -1), q }; };

/** Where the moon is, by the plaque it is measured from (inches from its middle, and behind it), and its radius. */
const MOON: [place: number, by: number, at: V3, r: number, rest?: boolean][] = [
  [1.16, SKY, [-0.955, -0.107, 0], 2.8, true], [1.5, BRIDGE, [-3.5, 1.7, -1.2], 2.0], [1.78, BRIDGE, [-1.75, 2.15, -1.6], 1.45], [2.0, BRIDGE, [-0.7, 2.0, -1.6], 1.32], [2.2, BRIDGE, [1.0, 2.2, -1.6], 1.32],
  [2.5, TOWER, [-1.5, 1.9, -1.6], 1.4], [2.74, TOWER, [-0.1, 2.15, -1.6], 1.36], [2.94, TOWER, [1.1, 2.9, -1.4], 1.36], [3.14, BRIDGE, [4.2, 5.8, -0.6], 1.9], [3.34, BRIDGE, [-0.4, 6.4, -0.2], 2.3], [3.5, SKY, [0.6, 3.0, 0.5], 2.6], [HOME, SKY, [-0.955, -0.107, 0.05], 2.8, true],
];
const OPEN: [from: number, to: number, shut: number, closed: number][] = [[0.98, 1.24, 3.36, 3.56], [1.32, 1.56, 3.30, 3.50], [2.18, 2.42, 3.24, 3.44]];
const NIGHT = { low: hex('#46568a'), mid: hex('#222f5c'), high: hex('#0b1230'), sun: [0.62, 0.72, 0.95] as V3, lit: hex('#8b97bd'), dim: hex('#3d466c') };

export class TrioScene extends Stand {
  private set: One[] = [];
  private solid!: Mesh; private lattice!: Mesh; private ropes!: Mesh; private hangers!: Mesh; private tower!: Mesh;
  private path: V3[] = []; private wide_: V3[] = [];

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<TrioScene> {
    const scene = new TrioScene(gl);
    // the moon is drawn here, so the bridge's sky leaves its own light out
    const air = G.AIR_FS.replace('uSunCol*7.*', 'uSunCol*0.*').replace('.7*pow(m, 220.)', '0.').replace('1.6*pow(max(dot(r, uSun), 0.), 320.)', '.8*pow(max(dot(r, uSun), 0.), 150.)');
    scene.make('air', FULL_VS, air); scene.make('steel', G.STEEL_VS, G.STEEL_FS); scene.make('lattice', G.STEEL_VS, G.LATTICE_FS); scene.make('wire', WIRE_VS, G.WIRE_FS);
    scene.make('tower', B.TOWN_VS, B.TOWER_FS); scene.make('hole', S.HOLE_VS, S.HOLE_FS); scene.make('night', FULL_VS, S.NIGHT_FS); scene.make('moon', FULL_VS, S.MOON_FS);
    scene.tex.noise = noises(gl);
    await turn();
    scene.tex.dial = texture(gl, dial(), gl.SRGB8_ALPHA8, gl.RGBA);
    await turn();
    const b = bridge(gl);
    scene.solid = b.solid; scene.lattice = b.lattice; scene.ropes = b.ropes; scene.hangers = b.suspenders;
    await turn();
    scene.tower = bigBen().mesh(gl);
    await turn();
    await scene.ready(files, turn);
    scene.three();
    return scene;
  }

  /** Each of the three has its own place in the photograph. */
  private three() {
    const all = this.data as BoardData & { set: Omit<BoardData, 'photo' | 'focal'>[] };
    all.set.forEach((part, i) => {
      this.data = { ...all, ...part }; this.build();
      this.set.push({ data: this.data, shelf: this.shelf, face: this.face, edge: this.edge, wood: [this.tex.moon, this.tex.face, this.tex.ben][i], px: i === BRIDGE ? [1.2 / 800, 1.2 / 640] : [1.2 / 640, 1.2 / 800] });
    });
    const from = back(this.set[BRIDGE].shelf);
    this.path = MOON.map(([, by, at]) => add(qrot(qmul(from.q, this.set[by].shelf.q), at), qrot(from.q, add(this.set[by].shelf.p, mul(this.set[BRIDGE].shelf.p, -1)))));
    this.wide_ = MOON.map(([, , , r]) => [r, 0, 0]);
    this.take(BRIDGE);
  }
  private take(i: number) { const { data, shelf, face, edge } = this.set[i]; this.data = data; this.shelf = shelf; this.face = face; this.edge = edge; }

  /** Where the bridge has to be for another of them to hang straight in front of you. */
  private before(i: number, cam: Cam, box: Box, fill: number, input: Input): Pose {
    this.take(i);
    const T = this.clock, at = this.hang(cam, box, fill, 0, undefined, 0), sway = euler((input.pitch + input.tiltX) * 0.35 + 0.012 * Math.sin(T * 0.5), clamp(Math.sin(input.yaw) * 0.45 + input.tiltY * 0.35, -0.4, 0.4) + 0.02 * Math.sin(T * 0.37), 0);
    return after(after({ p: at.p, q: qmul(sway, at.q) }, back(this.shelf)), this.set[BRIDGE].shelf);
  }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl;
    this.clock += dt;
    const closing = s > 3.05, wide = L.last.w < L.w, box = closing ? this.lastBox() : L.photo, photoCam = this.photoCam(box), roomCam = this.roomCam(), room = L.room;
    const near = smooth(0.08, 0.84, s), home = smooth(HOME - 0.16, END, s), cam = Stand.between(photoCam, roomCam, closing ? 1 - home : near), rest = this.set[BRIDGE].shelf;

    // ---- the way: up to the moon, on to the bridge, on to the tower, and back until all three are there
    const step = [smooth(1.18, 1.58, s), smooth(2.12, 2.46, s), smooth(2.9, 3.3, s)], pull = (t: number) => -(wide ? 2.4 : 3.2) * Math.sin(Math.PI * t) ** 2;
    const lean: Pose = { p: rest.p, q: qmul(euler((input.pitch + input.tiltX) * 0.12 * (1 - near), (Math.sin(input.yaw) * 0.16 + input.tiltY * 0.12) * (1 - near), 0), rest.q) };
    let at = mixPose(lean, this.before(SKY, roomCam, room, 0.96, input), closing ? 1 : near);
    at = mixPose(at, this.before(BRIDGE, roomCam, { ...room, y: room.y + room.h * (wide ? 0.16 : 0.10), h: room.h * (wide ? 0.84 : 0.9) }, 0.97, input), step[0]);
    at = mixPose(at, this.before(TOWER, roomCam, { ...room, y: room.y + room.h * 0.10, h: room.h * 0.9 }, wide ? 0.96 : 0.92, input), step[1]);
    const k = Math.min((L.w * 0.97) / 17.9, (room.h * 0.60) / 6.4), d = roomCam.f / k, all: Pose = { p: [((room.x + room.w / 2 - roomCam.x) / roomCam.f) * d, (-(room.y + room.h * (wide ? 0.66 : 0.60) - roomCam.y) / roomCam.f) * d, -d], q: qmul(euler((input.pitch + input.tiltX) * 0.25, clamp(Math.sin(input.yaw) * 0.4 + input.tiltY * 0.3, -0.4, 0.4), 0), rest.q) };
    at = mixPose(at, all, step[2]);
    if (closing) at = mixPose(at, rest, home);
    at = { p: add(at.p, [0, 0, pull(step[0]) * (1 - step[1]) + pull(step[1]) * (1 - step[2])]), q: at.q };
    const poses = this.set.map((o) => after(after(at, back(rest)), o.shelf));

    // ---- the moon
    const times = MOON.map((m) => m[0]), stops = MOON.map((m) => !!m[4]), moon = seen(at, add(glide(times, this.path, stops, s), [0, wide ? -1.5 * smooth(2.94, 3.14, s) * (1 - smooth(3.34, HOME, s)) : 0, 0])), r = glide(times, this.wide_, stops, s)[0], disc: V3 = [cam.x + (cam.f * moon[0]) / -moon[2], cam.y - (cam.f * moon[1]) / -moon[2], (cam.f * r) / -moon[2]];
    const night = closing ? 1 - smooth(HOME - 0.02, END - 0.08, s) : smooth(0.22, 0.8, s), lit = closing ? 1 - smooth(HOME - 0.04, HOME + 0.14, s) : smooth(0.56, 0.94, s), tint = mix3([1, 1, 1], [0.085, 0.10, 0.155], night);
    const moonlight: Light = { key: add(moon, [0.6, 0.6, 4.2]), keyCol: mul([1.05, 1.16, 1.42], 0.25 + 1.0 * lit), hi: [0.135, 0.155, 0.235], lo: [0.075, 0.085, 0.13], fall: 0.028 }, light = mixLight(DAYLIGHT, moonlight, night);
    const real = closing ? smooth(0.55, 1, home) : 1 - smooth(0.05, 0.5, near), blur = closing ? 1 - smooth(0.6, 1, home) : smooth(0.02, 0.4, near), edge = closing ? 1 - smooth(0.85, 1, home) : smooth(0.02, 0.2, near);

    this.begin();
    this.take(BRIDGE);
    // on a wide screen the photograph is only a part of it, and as it gets dark the room goes on past its sides
    const wider = !wide ? 0 : closing ? 1 - smooth(0.25, 0.85, home) : smooth(0.12, 0.6, s), around = (rect?: [number, number]) => this.room({ cam, box, pose: at, plate: 1, roam: 1, blur, tint, closing, rect, lamp: { at: [disc[0] + disc[2] * 0.3, disc[1], disc[2] * 1.4 + L.h * 0.16, night * lit], col: [0.26, 0.31, 0.44] } });
    if (wider < 1) around();
    if (wider > 0) {
      if (wider < 1) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, wider); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); }
      around([-9, L.w + 9]); this.blend(false);
    }
    const free = s > 1.0 && s < HOME;
    if (free) this.moon(disc, 1, 1, 9);
    for (const i of [SKY, TOWER, BRIDGE]) { this.take(i); this.board({ cam, pose: poses[i], light, edge, only: 'edge', side: [[0.50, 0.36, 0.22], [0.74, 0.57, 0.38]] }); }
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const open = OPEN.map(([a, b, c, e]) => (s < (b + c) / 2 ? smooth(a, b, s) : 1 - smooth(c, e, s)));
    open.forEach((o, i) => { if (o > 0.01) this.window(i, cam, poses[i], moon, disc); });
    for (const i of [SKY, TOWER, BRIDGE]) { this.take(i); this.board({ cam, pose: poses[i], light, real, tint, melt: open[i], rim: 0.15, edge: 0, only: 'face', face: this.set[i].wood, px: this.set[i].px }); }
    // in its own plaque it lights up before the wood goes, and goes out when that is back
    const over = closing ? smooth(3.3, 3.42, s) * lit : lit * (1 - smooth(1.1, 1.22, s));
    if (over > 0.004) this.moon(disc, over, over * (closing ? 1 - 0.6 * smooth(3.5, HOME, s) : 0.8), 7);
    this.strip(s, mix3(L.paper, INK, closing ? 1 - smooth(HOME + 0.02, END - 0.1, s) : smooth(0.34, 0.6, s)), closing ? home : 0);
  }

  /** `reach`: how many radii its light goes round it. */
  private moon(disc: V3, much: number, halo: number, reach: number) {
    const gl = this.gl, L = this.layout, u = this.use('moon');
    u.tex('uDisc', 0, this.tex.disc); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v3('uMoon', disc); u.v1('uMuch', much); u.v1('uHalo', halo); u.v1('uReach', reach);
    this.blend(true, true); draw(gl, this.quad); this.blend(false);
  }

  /** What is to be seen where the wood has gone. The picture the world makes lies on the plaque just as the engraving does. */
  private window(i: number, cam: Cam, pose: Pose, moon: V3, disc: V3) {
    const gl = this.gl, L = this.layout, dpr = this.dpr, [w, h] = this.set[i].data.size;
    const px = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const v = seen(pose, [(x * w) / 2, (y * h) / 2, 0]); return [cam.x + (cam.f * v[0]) / -v[2], cam.y - (cam.f * v[1]) / -v[2]]; });
    const x0 = Math.max(0, Math.floor(Math.min(...px.map((p) => p[0])))), x1 = Math.min(L.w, Math.ceil(Math.max(...px.map((p) => p[0])))), y0 = Math.max(0, Math.floor(Math.min(...px.map((p) => p[1])))), y1 = Math.min(L.h, Math.ceil(Math.max(...px.map((p) => p[1]))));
    if (x1 <= x0 || y1 <= y0) return;
    gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.round(x0 * dpr), Math.round((L.h - y1) * dpr), Math.round((x1 - x0) * dpr), Math.round((y1 - y0) * dpr));
    gl.enable(gl.DEPTH_TEST); gl.clearDepth(0); gl.clear(gl.DEPTH_BUFFER_BIT); gl.clearDepth(1);
    const hole = this.use('hole');
    hole.m4('uP', this.lens(cam, 0.5, 200)); hole.m4('uM', poseMatrix(pose, new Float32Array(16))); hole.v2('uHalf', w / 2 - 0.04, h / 2 - 0.04);
    gl.colorMask(false, false, false, false); gl.depthFunc(gl.ALWAYS); draw(gl, this.set[i].face); gl.depthFunc(gl.LEQUAL); gl.colorMask(true, true, true, true);
    // everything in there is clearly nearer than the opening: at the same depth, a phone's rounding decides anew in every picture which of the two is seen, and the sky flickers
    gl.depthRange(0, 0.9999);

    if (i === SKY) this.night(cam, [1, 0, 0, 0, 0.8, 0.6, 0, -0.6, 0.8], disc, hex('#080d24'), hex('#1b2649'));
    else this.world(i, cam, pose, moon, disc);
    if (i !== SKY || disc[0] < x1 + disc[2]) this.moon(disc, 1, 1, 9);
    gl.depthRange(0, 1); gl.depthFunc(gl.LESS); gl.disable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST);
  }

  private night(cam: Cam, turn: number[], disc: V3, top: V3, foot: V3) {
    const L = this.layout, u = this.use('night');
    u.tex('uNoise', 0, this.tex.noise); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v1('uTime', this.clock); u.v3('uCam', [cam.f, cam.x, cam.y]); u.v3('uMoon', disc); u.m3('uTurn', turn); u.v3('uTop', top); u.v3('uFoot', foot);
    this.gl.depthMask(false); draw(this.gl, this.quad); this.gl.depthMask(true);
  }

  private world(i: number, cam: Cam, pose: Pose, moon: V3, disc: V3) {
    const gl = this.gl, L = this.layout, T = this.clock, D = i === BRIDGE ? DRAWN.bridge : DRAWN.tower, [w, h] = this.set[i].data.size;
    // from a direction before the engraving's camera to the same one before ours: three columns
    const R = poseMatrix(pose, new Float32Array(16)), f = D.f * w, cx = (D.at[0] - 0.5) * w, cy = (0.5 - D.at[1]) * h, col = (n: number): V3 => [R[n * 4], R[n * 4 + 1], R[n * 4 + 2]];
    const c2 = mul(add(add(mul(col(0), cx), mul(col(1), cy)), pose.p), -1), k = 1 / c2[2], A = [mul(col(0), f * k), mul(col(1), f * k), mul(c2, k)] as const;
    const lens = this.lens(cam, 1, 2), n = 4, far = i === BRIDGE ? 26000 : 2000, a = (far + n) / (far - n), P = new Float32Array(16);
    A.forEach((q, j) => { P[j * 4] = lens[0] * q[0] + lens[8] * q[2]; P[j * 4 + 1] = lens[5] * q[1] + lens[9] * q[2]; P[j * 4 + 2] = -a * q[2]; P[j * 4 + 3] = -q[2]; });
    P[14] = (-2 * far * n) / (far - n);
    // and back again, into the world
    const view: Pose = { p: mul(qrot(D.look, D.eye), -1), q: D.look }, M = poseMatrix(view, new Float32Array(16)), I = inverse(A), out = qconj(D.look), rows = [0, 1, 2].map((j) => qrot(out, [I[j][0], I[j][1], I[j][2]]));
    const turn = [0, 1, 2].flatMap((row) => [rows[0][row], rows[1][row], rows[2][row]]), towards = (v: V3): V3 => norm(add(add(mul(rows[0], v[0]), mul(rows[1], v[1])), mul(rows[2], v[2]))), sun = towards(moon), N = NIGHT;
    const set = (name: string) => {
      const u = this.use(name);
      u.tex('uNoise', 0, this.tex.noise); u.v3('uEye', D.eye); u.v3('uSun', sun); u.v3('uSunCol', N.sun); u.v3('uLow', N.low); u.v3('uMid', N.mid); u.v3('uHigh', N.high); u.v3('uLit', N.lit); u.v3('uDim', N.dim); u.v1('uTime', T);
      u.v4('uFog', [-400, 1, 0, 10]); u.v1('uHour', 26); u.v1('uNight', 1); u.v1('uFar', 1150); u.m4('uP', P); u.m4('uM', M);
      return u;
    };
    if (i === TOWER) {
      const t = set('tower'); t.tex('uDial', 1, this.tex.dial); t.v3('uHands', [Math.PI / 3, 0, 0]); draw(gl, this.tower);
      this.night(cam, turn, disc, hex('#0b1230'), hex('#3a4778'));
      return;
    }
    set('steel'); draw(gl, this.solid);
    set('lattice'); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); draw(gl, this.lattice); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    const u = set('air');
    u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v3('uCam', [cam.f, cam.x, cam.y]); u.m3('uTurn', turn); gl.depthMask(false); draw(gl, this.quad);
    this.blend(true);
    const l = set('wire');
    l.v2('uScreen', gl.drawingBufferWidth / 2, gl.drawingBufferHeight / 2); l.v3('uTint', [0.42, 0.075, 0.035]); l.v1('uThin', 0.75); draw(gl, this.ropes); l.v1('uThin', 0.6); draw(gl, this.hangers);
    // the lamps along the road, and the red ones on the towers
    const pos: number[] = [], look: number[] = [], fine = (3.2 * -pose.p[2]) / (D.f * w * cam.f);
    const put = (v: V3, size: number, c: V3, much: number) => { const p = seen(view, v); if (p[2] > -8 || pos.length > 620) return; const g = Math.max(size, -p[2] * fine); pos.push(p[0], p[1], p[2] * 0.998, g); look.push(c[0] * much, c[1] * much, c[2] * much, 0); };
    for (let x = -300; x < 1640; x += 46) for (const z of [-12.7, 12.7]) put([x, 85, z], 4.5, [1, 0.60, 0.24], 0.8);
    for (const x of [0, 1280]) for (const z of [-13.7, 13.7]) put([x, 233.5, z], 6, [1, 0.10, 0.04], 0.8);
    gl.enable(gl.DEPTH_TEST); this.lay(P, pos, look);
    gl.depthMask(true); this.blend(false);
  }
}

/** The inverse of three columns, as three columns. */
function inverse([a, b, c]: readonly [V3, V3, V3]): V3[] {
  const x = (u: V3, v: V3): V3 => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], r = [x(b, c), x(c, a), x(a, b)], d = 1 / (a[0] * r[0][0] + a[1] * r[0][1] + a[2] * r[0][2]);
  return [0, 1, 2].map((j): V3 => [r[0][j] * d, r[1][j] * d, r[2][j] * d]);
}

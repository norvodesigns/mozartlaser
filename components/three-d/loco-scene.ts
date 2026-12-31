// The train plaque's page. The wood gives way to engine 482 standing in the snow exactly where the engraving has it. It draws off:
// steam from its cylinders, the rods going round, the lit coaches, the whole train on its ledge in the mountains. Then one
// stands before it on the line, and its lamp comes nearer until it is the candle in the lantern behind the plaque.

import { draw, texture, type Mesh } from './gl';
import * as L from './loco-shaders';
import { AXLES, BEND, CRANK, LAMP, many, number, ROD, train, WHEEL, type Loco } from './loco-build';
import { DAYLIGHT, noises, Stand } from './kit';
import type { BoardFiles } from './kit-files';
import { FULL_VS } from './kit-shaders';
import { add, euler, lookAt, mix, mix3, mixPose, mul, poseMatrix, qconj, qmul, qrot, smooth, type Pose, type V3 } from './math';
import { hex } from './hex';
import { Solid } from './solid';
import type { Input, Turn } from './stage-engine';
import { glide, much, type Track } from './tracks';

/** Where the engraving was drawn from (web-3d/boards/loco.py): the place, the way it looks, and its lens on a picture 1500 x 1200. */
const DRAWN = { eye: [6.092, 1.546, 4.021] as V3, yaw: -1.1225, pitch: -0.0172, roll: -0.0099, f: 1765.9 };
const DUSK = hex('#1b2848');
const OFF = 1.06, NEAR = 3.24, END = 4.0; // where the wood gives way; where the lamp fills the screen; and in the photograph again
/** The candle in the photograph. */
const CANDLE: [number, number] = [589, 126];

const drawn: V3 = add(DRAWN.eye, mul([Math.sin(DRAWN.yaw) * Math.cos(DRAWN.pitch), Math.sin(DRAWN.pitch), -Math.cos(DRAWN.yaw) * Math.cos(DRAWN.pitch)], 9));
/** The way along the train: where the camera is, and what it looks at. */
const WAY: [place: number, at: V3, to: V3, rest?: boolean][] = [
  [OFF, DRAWN.eye, drawn, true],
  [1.4, [7.4, 1.5, 6.4], [-1.6, 1.75, 0]],
  [1.72, [2.2, 1.15, 6.6], [-3.4, 1.35, 0.5]],
  [2.02, [-3.2, 1.7, 7.6], [-8.4, 1.8, 0.3]],
  [2.16, [-8.6, 3.1, 11.4], [-15.5, 2.0, 0]],
  [2.3, [-20, 4.6, 15], [-24, 2.0, 0]],
  [2.62, [22, 13, 38], [-14, 3.4, 1]],
  [2.86, [33, 9, 26], [-8, 3.2, 0]],
  [3.08, [25, 2.9, 5.2], [0, 2.6, 0]],
  [NEAR + 0.06, [3.0, 2.72, 0.12], [0, 2.72, 0], true],
];
const SPEED: Track = [[1.24, 0], [1.6, 2.6], [2.0, 6], [2.6, 10.5]];
type Puff = { p: V3; v: V3; age: number; life: number; from: number; to: number; much: number; warm: number; own: number };

export class LocoScene extends Stand {
  private t!: Loco; private flakes!: Mesh; private puffs!: Mesh; private cone!: Mesh;
  private gone = 0; private speed = 0; private smoke: Puff[] = []; private due = 0; private due2 = 0; private was = -9; private wet = 0; private own = 0;

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<LocoScene> {
    const scene = new LocoScene(gl);
    scene.make('sky', FULL_VS, L.SKY_FS); scene.make('land', L.LAND_VS, L.LAND_FS); scene.make('fir', L.FIR_VS, L.LAND_FS); scene.make('train', L.TRAIN_VS, L.TRAIN_FS); scene.make('wheel', L.WHEEL_VS, L.TRAIN_FS);
    scene.make('flake', L.FLAKE_VS, L.FLAKE_FS); scene.make('puff', L.PUFF_VS, L.PUFF_FS); scene.make('cone', L.CONE_VS, L.CONE_FS); scene.make('glare', L.GLARE_VS, L.GLARE_FS);
    scene.tex.noise = noises(gl);
    await turn();
    scene.tex.number = texture(gl, number(), gl.RGBA8, gl.RGBA);
    scene.t = train(gl);
    await turn();
    scene.flakes = many(gl, 1100); scene.puffs = many(gl, 170, true);
    scene.cone = new Solid().barrel([0, LAMP[1], 0], [[0.16, 0.5], [1.1, 7], [2.6, 17], [5.2, 34], [8.4, 56]], [1, 1, 1, 0], 28).mesh(gl);
    await scene.ready(files, turn);
    return scene;
  }

  frame(s: number, dt: number, input: Input) {
    const Y = this.layout, gl = this.gl;
    this.clock += dt;
    const closing = s > 2.4, wide = Y.last.w < Y.w, last = wide ? this.lastBox() : { ...Y.last, y: Y.last.y + Y.h * 0.085 }, home = smooth(NEAR + 0.04, END, s);
    // At the end the photograph starts as near as its candle and draws back from it
    const c = this.cover(last), z = mix(wide ? 1.7 : 2.3, 1, home), at = { x: c.x + CANDLE[0] * c.k, y: c.y + CANDLE[1] * c.k }, from = { x: wide ? at.x : Y.w * 0.5, y: Math.max(Y.room.y + Y.room.h * 0.4, at.y) }, now = { x: mix(from.x, at.x, home), y: mix(from.y, at.y, home) };
    const box = closing ? { x: now.x - (at.x - last.x) * z, y: now.y - (at.y - last.y) * z, w: last.w * z, h: last.h * z } : Y.photo;
    const photoCam = this.photoCam(box), roomCam = this.roomCam(), near = smooth(0.08, 0.8, s), cam = closing ? photoCam : Stand.between(photoCam, roomCam, near);

    const front = this.hang(roomCam, Y.room, wide ? 0.95 : 0.98, 0, undefined, 0);
    const lean: Pose = { p: this.shelf.p, q: qmul(euler((input.pitch + input.tiltX) * 0.25 * (1 - near), (Math.sin(input.yaw) * 0.3 + input.tiltY * 0.25) * (1 - near), 0), this.shelf.q) };
    // what the photograph shows is the plaque itself, so only on the way in is it drawn by itself
    const pose = closing ? this.shelf : mixPose(lean, front, near), melt = smooth(0.9, 1.22, s), real = 1 - smooth(0.05, 0.5, near);
    const blue = mix3(Y.paper, DUSK, closing ? 1 : smooth(0.98, 1.2, s)), strip = closing ? mix3(mix3(blue, [1, 0.80, 0.50], smooth(NEAR - 0.06, NEAR + 0.01, s)), Y.paper, smooth(NEAR + 0.01, NEAR + 0.16, s)) : blue;
    const breath = 1 + 0.06 * Math.sin(this.clock * 5.1) * Math.sin(this.clock * 1.9);

    this.begin();
    const on = s > 0.56 && s < NEAR + 0.12, white = smooth(NEAR - 0.05, NEAR + 0.03, s), room = closing ? smooth(NEAR + 0.03, NEAR + 0.2, s) : 1 - smooth(0.56, 0.88, s);
    const over = (a: number) => { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, a); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); };
    if (on) this.world(s, dt, roomCam, front, input);
    if (closing && white > 0) { over(white); this.room({ cam, box, pose, plate: 0, flat: 1, a: [1, 0.93, 0.76], b: [1, 0.74, 0.42], closing }); this.blend(false); }
    if (room > 0) {
      if (on || closing) over(room);
      const glow = (closing ? 1 - smooth(0, 0.9, home) : 0) * 1.6 + 0.08 * breath * (closing ? home : 1 - near);
      this.room({ cam, box, pose, plate: 1, roam: closing ? 0 : 1, blur: closing ? 0 : wide ? smooth(0.1, 0.5, near) : 0, closing, paper: closing ? strip : undefined, lamp: { at: [now.x, closing ? now.y : -1e4, 190 * z, glow], col: [1.0, 0.62, 0.26] } });
      this.blend(false);
    }
    if (!closing && melt < 1) this.board({ cam, pose, light: DAYLIGHT, real, melt, edge: smooth(0.02, 0.2, near) * (1 - smooth(0.05, 0.4, melt)), side: [[0.44, 0.26, 0.12], [0.72, 0.47, 0.25]] });
    this.strip(s, strip, home);
  }

  /** Steam, a step of the clock further. The air stands still, so what has left the train falls behind with the country. */
  private steam(dt: number, s: number) {
    const v = this.speed, a = (v * dt) / BEND, c = Math.cos(a), n = Math.sin(a), rnd = (k: number) => { this.own = (this.own * 16807 + 7) % 2147483647; return (this.own / 2147483647 - 0.5) * 2 * k; };
    for (const p of this.smoke) {
      const slow = Math.exp(-dt * 1.3); p.v = [p.v[0] * slow, mix(0.55, p.v[1], slow), p.v[2] * slow - 0.12 * dt]; p.age += dt;
      const [x, y, z] = add(p.p, mul(p.v, dt)), w = z - BEND; p.p = [x * c + w * n, y, w * c - x * n + BEND];
    }
    this.smoke = this.smoke.filter((p) => p.age < p.life);
    const puff = (p: V3, vel: V3, life: number, from: number, to: number, muchOf: number, warm = 0) => { if (this.smoke.length < 168) this.smoke.push({ p: add(p, [rnd(0.08), rnd(0.08), rnd(0.08)]), v: add(vel, [rnd(0.5), rnd(0.5), rnd(0.5)]), age: 0, life: life * (0.85 + rnd(0.2)), from, to, much: muchOf, warm, own: 0.5 + rnd(0.5) }); };
    this.due += dt * (v < 0.3 ? 5 : Math.min(17, 6 + v * 1.5));
    while (this.due > 1) { this.due--; puff([-0.78, 3.75, 0], [v * 0.35, v < 0.3 ? 2.2 : 5.2, 0], 5.4, 0.24, 2.9, v < 0.3 ? 0.55 : 0.85, 0.3); }
    // the cylinders are blown clear as it starts
    const blow = smooth(0.02, 0.5, v) * (1 - smooth(1.9, 3.9, v)) + (v < 0.02 ? 0.10 * smooth(OFF, 1.3, s) : 0);
    this.due2 += dt * 26 * blow;
    while (this.due2 > 1) { this.due2--; const k = rnd(1); puff([k > -0.3 ? 0.25 : -1.2, 0.22, 1.32], [k > -0.3 ? 2.6 : -1.4, 0.3, 3.4], 1.9, 0.12, 1.35, 0.55); if (k > 0.5) puff([0.25, 0.22, -1.32], [2.4, 0.3, -3.2], 1.9, 0.12, 1.3, 0.5); }
  }

  private world(s: number, dt: number, cam: { f: number; x: number; y: number }, front: Pose, input: Input) {
    const gl = this.gl, Y = this.layout, T = this.clock, wide = Y.last.w < Y.w;
    // a page opened further down finds the train already running
    const goal = much(SPEED, s);
    if (Math.abs(s - this.was) > 0.15) { this.speed = goal; this.smoke = []; for (let i = 0; i < 70; i++) { this.gone += goal * 0.08; this.steam(0.08, s); } }
    this.was = s; this.speed += (goal - this.speed) * (1 - Math.exp(-dt * 2)); const d = Math.min(dt, 0.1); this.gone += this.speed * d; this.steam(d, s);

    // the engraving's own lens while the plaque lies over it, and then the story's
    const go = smooth(OFF, 1.4, s), k = ((this.data.size[0] / -front.p[2]) * cam.f) / 1500, mx = cam.x + (cam.f * front.p[0]) / -front.p[2], my = cam.y - (cam.f * front.p[1]) / -front.p[2];
    const eyeCam = Stand.between({ f: DRAWN.f * k, x: mx, y: my }, { f: (Y.h - Y.air) * (wide ? 0.95 : 0.72), x: Y.w / 2, y: Y.room.y + Y.room.h * (wide ? 0.5 : 0.56) }, go);
    const at = WAY.map((p) => p[0]), rest = WAY.map((p) => !!p[3]), eye0 = glide(at, WAY.map((p) => p[1]), rest, s), to = glide(at, WAY.map((p) => p[2]), rest, s);
    // hand held, a little, once it moves
    const shake = go * smooth(0.5, 6, this.speed) * (1 - smooth(2.2, 2.6, s)) * 0.010, eye: V3 = [eye0[0], eye0[1] + shake * Math.sin(T * 13), eye0[2] + shake * Math.sin(T * 9.1)];
    let view = lookAt(eye, to, [0, 1, 0]);
    const turn = euler((input.pitch + input.tiltX) * 0.2 * go, (Math.sin(input.yaw) * 0.3 + input.tiltY * 0.25) * go, -DRAWN.roll * (1 - go));
    view = { p: qrot(turn, view.p), q: qmul(turn, view.q) };
    const P = this.lens(eyeCam, 0.12, 1400), M = poseMatrix(view, new Float32Array(16)), q = qconj(view.q), X = qrot(q, [1, 0, 0]), U = qrot(q, [0, 1, 0]), Z = qrot(q, [0, 0, 1]);

    const dark = smooth(1.5, 2.9, s), lit = mix(0.14, 1, smooth(1.2, 1.32, s)), fire = 0.75 + 0.25 * Math.sin(T * 7.3) * Math.sin(T * 4.1 + 1), angle = this.gone / BEND, spin = -this.gone / WHEEL;
    const set = (name: string) => {
      const u = this.use(name);
      u.tex('uNoise', 0, this.tex.noise); u.v3('uEye', eye); u.v1('uTime', T); u.v1('uDark', dark); u.v1('uFar', mix(150, 330, smooth(2.2, 2.6, s))); u.v1('uLit', lit); u.v1('uFire', fire); u.v1('uGo', angle); u.m4('uP', P); u.m4('uM', M);
      return u;
    };
    gl.enable(gl.DEPTH_TEST);
    const t = set('train'), I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); t.tex('uNumber', 1, this.tex.number); t.m4('uW', I); draw(gl, this.t.engine);
    if (s > 1.02) draw(gl, this.t.coaches);
    for (const side of [1, -1]) {
      const a = spin + (side < 0 ? Math.PI / 2 : 0), px = CRANK * Math.cos(a), py = WHEEL + CRANK * Math.sin(a), hang = (x: number, y: number, z: number, turned = 0, long = 1) => new Float32Array([long * Math.cos(turned), long * Math.sin(turned), 0, 0, -Math.sin(turned), Math.cos(turned), 0, 0, 0, 0, side, 0, x, y, z * side, 1]);
      t.m4('uW', hang(px, py, 1.07)); draw(gl, this.t.side);
      const x0 = AXLES[2] + px, long = 3 * ROD, drop = 0.6 - py, x1 = x0 + Math.sqrt(long * long - drop * drop);
      t.m4('uW', hang(x0, py, 1.15, Math.atan2(drop, x1 - x0), long)); draw(gl, this.t.main); t.m4('uW', hang(x1, 0.6, 1.18)); draw(gl, this.t.cross);
    }
    const w = set('wheel'); w.tex('uNumber', 1, this.tex.number); w.v1('uSpin', spin); draw(gl, this.t.wheels);
    set('land'); draw(gl, this.t.ground); set('fir'); draw(gl, this.t.firs); draw(gl, this.t.woods);
    const u = set('sky');
    u.v2('uView', Y.w, Y.h); u.v1('uDpr', this.dpr); u.v3('uCam', [eyeCam.f, eyeCam.x, eyeCam.y]); u.m3('uTurn', [X[0], U[0], Z[0], X[1], U[1], Z[1], X[2], U[2], Z[2]]);
    gl.depthFunc(gl.LEQUAL); draw(gl, this.quad); gl.depthFunc(gl.LESS);

    // what is light and air, over it
    gl.depthMask(false); this.blend(true, true);
    set('cone'); draw(gl, this.cone);
    const far = (p: V3) => (p[0] - eye[0]) * Z[0] + (p[1] - eye[1]) * Z[1] + (p[2] - eye[2]) * Z[2], list = this.smoke.slice().sort((a, b) => far(a.p) - far(b.p)), A = new Float32Array(list.length * 4), B = new Float32Array(list.length * 4);
    list.forEach((p, i) => { const g = p.age / p.life; A.set([...p.p, mix(p.from, p.to, 1 - (1 - g) ** 1.7)], i * 4); B.set([g, p.own, p.much * smooth(0, 0.06, g) * (1 - g) ** 1.25, p.warm * (1 - smooth(0, 0.2, g))], i * 4); });
    if (list.length) { [A, B].forEach((b, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, this.puffs.buffers[1 + i]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b); }); set('puff'); draw(gl, this.puffs, list.length); }
    const f = set('flake'); f.v2('uScreen', Y.w * this.dpr, Y.h * this.dpr); f.v3('uSpeed', [-this.speed, -1.1, 0.3]);
    for (const [box, grain] of [[15, 1], [70, 2.6]]) { f.v1('uBox', box); f.v1('uGrain', grain); f.v1('uMuch', 0.85 * smooth(0.95, 1.3, s)); f.v3('uFall', [-this.gone % (box * 400), -1.1 * T, 0.3 * T]); draw(gl, this.flakes); }
    // into the lamp's eye
    const look = add(eye, mul(LAMP as V3, -1)), r = Math.hypot(...look), facing = smooth(0.35, 1, look[0] / r), into = smooth(0.93, 1, look[0] / r), g = this.use('glare');
    g.m4('uP', P); g.m4('uM', M); g.v4('uAt', [0.5, LAMP[1], 0, (0.5 + 0.10 * r) * (0.6 + 0.8 * facing + 0.6 * into) * (1 + 1.5 * smooth(16, 4, r) * into)]); g.v1('uMuch', lit * (0.15 + 0.45 * facing + 0.7 * into) * (1 + 1.6 * smooth(16, 5, r) * into)); draw(gl, this.quad);
    this.blend(false); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
  }
}

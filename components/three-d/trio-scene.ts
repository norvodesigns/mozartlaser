// The page of the three plaques. The room goes dark until the engraved moon is the only light in it, and its wood becomes the moon
// itself, high over the Golden Gate. The camera comes down through the fog to the place the bridge was drawn from. The fog closes in,
// and when it clears it is Big Ben that stands before the moon. A line of light goes down over it and leaves it engraved in wood, and
// the three hang together again. The bridge and the tower are pictures of models (web-3d/worlds in mozartlaser-work), rendered from
// the engravings' own cameras and laid back in space by their distances.

import { draw, mesh, texture, type Mesh } from './gl';
import * as S from './trio-shaders';
import { DAYLIGHT, mixLight, noises, seen, Stand, type Cam, type Light } from './kit';
import type { BoardData, BoardFiles } from './kit-files';
import { FULL_VS } from './kit-shaders';
import { add, clamp, euler, mix, mix3, mixPose, mul, norm, poseMatrix, qconj, qmul, qrot, smooth, type Pose, type Q4, type V3 } from './math';
import { hex } from './hex';
import type { Box, Input, Turn } from './stage-engine';
import { gateSheet } from './trio-files';
import WORLDS from './trio-worlds.json';

/** The colour behind the words in the dark room. */
const INK = hex('#0b0f1a');
/** From when to when the dark closes round the wooden moon, and the night goes into it; from when to when the night comes up in that dark; from when the camera draws back from it, and when it is down at the bridge, when the fog hides everything, from when to when the beam goes over the picture, when day comes back to the room, and when it is there. */
const TURN = [0.56, 0.76, 0.94, 1.18], DAWN = [0.74, 0.96], DEEP = 1.12, DOWN = 1.84, WHITE = 2.36, BEAM = [2.84, 3.22], HOME = 3.72, END = 4.2;

/** From the world to a camera that looks `yaw` round from -z towards +x, and up by `pitch`. */
const turned = (yaw: number, pitch: number, roll: number) => qmul(euler(0, 0, -roll), qmul(euler(-pitch, 0, 0), euler(0, yaw, 0)));
/** Where the two were drawn from: the place in the world, the way it looks, its focal length and its middle in the engraving's pixels, where the moon stands there, and how many pixels the engraving is wide. */
type Drawn = { eye: V3; look: Q4; f: number; at: [number, number]; moon: [number, number]; tile: number; far: number; town: number };
const GATE: Drawn = { eye: [-256.2, 137.5, 185.7], look: turned(Math.PI / 2 - 0.565, 0.019, 0), f: 1242.1, at: [685.1, 522.1], moon: [835, 215], tile: 1700, far: 9000, town: 0.75 };
const TOWER: Drawn = { eye: [-32.38, 15.81, 50.77], look: turned(0.5622, 0.6578, 0.0121), f: 2545.7, at: [600, 750], moon: [770, 250], tile: 210, far: 700, town: 0.5 };
/** What is seen of a world: css px to one pixel of the engraving, and which of its places stands where on the stage. */
type Shot = { k: number; from: [number, number]; to: [number, number] };
type Fog = [height: number, uneven: number, soft: number, thick: number];

type One = { data: BoardData; shelf: Pose; face: Mesh; edge: Mesh; wood: 'moon' | 'face' | 'ben'; px: [number, number] };
const [SKY, BRIDGE, BEN] = [0, 1, 2];
const after = (a: Pose, b: Pose): Pose => ({ p: add(qrot(a.q, b.p), a.p), q: qmul(a.q, b.q) });
const back = (a: Pose): Pose => { const q = qconj(a.q); return { p: mul(qrot(q, a.p), -1), q }; };
const mixN = <T extends number[]>(a: T, b: T, t: number) => a.map((v, i) => mix(v, b[i], t)) as T;

export class TrioScene extends Stand {
  private set: One[] = [];
  private net!: Mesh;
  /** The moon's plaque where it is just now, while the camera is still on its way to it. */
  private held: { cam: Cam; pose: Pose } | null = null;
  /** How long each world has been here: what comes late comes out of the fog, it doesn't jump into the picture. */
  private here = [0, 0];
  private kind = gateSheet(window.innerWidth, window.innerHeight);

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<TrioScene> {
    const scene = new TrioScene(gl);
    scene.make('sky', S.SKY_VS, S.SKY_FS); scene.make('far', S.FAR_VS, S.FAR_FS); scene.make('beam', FULL_VS, S.BEAM_FS);
    scene.tex.noise = noises(gl);
    await turn();
    const [nx, ny] = [60, 72], xy = new Float32Array((nx + 1) * (ny + 1) * 2), ix = new Uint16Array(nx * ny * 6);
    for (let j = 0, i = 0; j <= ny; j++) for (let k = 0; k <= nx; k++) { xy[i++] = k / nx; xy[i++] = j / ny; }
    for (let j = 0, i = 0; j < ny; j++) for (let k = 0; k < nx; k++) { const a = j * (nx + 1) + k, b = a + nx + 1; ix[i++] = a; ix[i++] = b; ix[i++] = a + 1; ix[i++] = a + 1; ix[i++] = b; ix[i++] = b + 1; }
    scene.net = mesh(gl, [[0, 2, xy]], ix);
    await turn();
    await scene.ready(files, turn);
    scene.three();
    return scene;
  }

  /** The sheets of cover and distance are numbers, not colours. */
  protected put(name: string, p: TexImageSource) {
    const gl = this.gl, far = name.endsWith('-far'), cut = name.endsWith('-cut');
    return far || cut ? texture(gl, p, gl.RGBA8, gl.RGBA, cut) : super.put(name, p);
  }

  /** Each of the three has its own place in the photograph. */
  private three() {
    const all = this.data as BoardData & { set: Omit<BoardData, 'photo' | 'focal'>[] };
    all.set.forEach((part, i) => {
      this.data = { ...all, ...part }; this.build();
      this.set.push({ data: this.data, shelf: this.shelf, face: this.face, edge: this.edge, wood: (['moon', 'face', 'ben'] as const)[i], px: i === BRIDGE ? [1.2 / 800, 1.2 / 640] : [1.2 / 640, 1.2 / 800] });
    });
    this.take(BRIDGE);
  }
  private take(i: number) { const { data, shelf, face, edge } = this.set[i]; this.data = data; this.shelf = shelf; this.face = face; this.edge = edge; }
  /** Where the bridge has to be for another of them to be at `p`, turned by `q`. */
  private by(i: number, pose: Pose): Pose { return after(after(pose, back(this.set[i].shelf)), this.set[BRIDGE].shelf); }

  // ------------------------------------------------------------ the two worlds on the stage

  private gate(): Shot {
    const L = this.layout, [x0, , x1, y1] = this.sheet().near, top = L.air + L.room.h * 0.17, k = Math.max(L.w / (x1 - x0 - 100), L.w / 2100, (L.h - top) / (y1 - 25 - GATE.moon[1])), w = L.w / k, left = clamp(930 - w / 2, x0 + 50, x1 - 50 - w);
    return { k, from: GATE.moon, to: [(GATE.moon[0] - left) * k, top] };
  }
  private ben(): Shot {
    const L = this.layout, top = L.air + L.room.h * 0.035, k = Math.max(L.w < L.h * 0.8 ? L.w / 752 : 0, (L.h - top) / (WORLDS.tower.near[3] - 75));
    return { k, from: [622, 47], to: [L.w / 2, top] };
  }
  private sheet() { return WORLDS[this.kind]; }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl;
    this.clock += dt;
    const closing = s > 2.6, wide = L.last.w < L.w, box = closing ? this.lastBox() : L.photo, photoCam = this.photoCam(box), roomCam = this.roomCam(), room = L.room, rest = this.set[BRIDGE].shelf;
    const near = smooth(0.08, 0.84, s), home = smooth(HOME - 0.16, END, s), cam = Stand.between(photoCam, roomCam, closing ? 1 - home : near), sway = [(input.pitch + input.tiltX) * 0.35, clamp(Math.sin(input.yaw) * 0.45 + input.tiltY * 0.35, -0.4, 0.4)];
    // a world that is ready before it is to be seen is simply there; one that comes late comes out of the fog
    this.here = this.here.map((v, i) => { const ready = !!this.tex[`${i ? 'tower' : this.kind}-far`] && !!this.tex[i ? 'tower' : this.kind]; return !ready ? 0 : this.clock === dt || s < (i ? WHITE - 0.1 : 1.3) ? 1 : clamp(v + dt / 1.1); });

    // ---- where the plaques are: up to the moon at first; at the end the tower's own, just where its picture stood, then all three
    const ben = this.ben(), inch = (ben.k * 1500) / this.set[BEN].data.size[1], far = roomCam.f / inch, mid = [ben.to[0] + (600 - ben.from[0]) * ben.k, ben.to[1] + (750 - ben.from[1]) * ben.k];
    let at: Pose;
    if (!closing) {
      this.take(SKY);
      const hung = this.hang(roomCam, room, 0.96, 0, undefined, 0), lean: Pose = { p: rest.p, q: qmul(euler((input.pitch + input.tiltX) * 0.12 * (1 - near), (Math.sin(input.yaw) * 0.16 + input.tiltY * 0.12) * (1 - near), 0), rest.q) };
      at = mixPose(lean, this.by(SKY, { p: hung.p, q: qmul(euler(sway[0] * (1 - smooth(0.9, DEEP, s)), sway[1] * (1 - smooth(0.9, DEEP, s)), 0), hung.q) }), near);
    } else {
      const k = Math.min((L.w * 0.97) / 18.5, (room.h * 0.60) / 6.4), d = roomCam.f / k, more = d / far, step = (more ** smooth(BEAM[1] + 0.02, HOME - 0.14, s) - 1) / (more - 1), all: Pose = { p: [((room.x + room.w / 2 - roomCam.x) / roomCam.f) * d, (-(room.y + room.h * (wide ? 0.66 : 0.60) - roomCam.y) / roomCam.f) * d, -d], q: qmul(euler(sway[0] * 0.7, sway[1] * 0.8, 0), rest.q) };
      at = mixPose(mixPose(this.by(BEN, { p: [((mid[0] - roomCam.x) / roomCam.f) * far, (-(mid[1] - roomCam.y) / roomCam.f) * far, -far], q: [0, 0, 0, 1] }), all, step), rest, home);
    }
    const poses = this.set.map((o) => after(after(at, back(rest)), o.shelf));
    this.held = !closing && s < DEEP ? { cam, pose: poses[SKY] } : null;

    this.begin();
    const beam = BEAM[0] < s && s < BEAM[1] ? mix(L.air * 0.4, L.h + 30, (s - BEAM[0]) / (BEAM[1] - BEAM[0])) : s < BEAM[0] ? 0 : L.h + 30;
    let strip = mix3(L.paper, INK, closing ? 1 - smooth(HOME + 0.02, END - 0.1, s) : smooth(0.24, 0.46, s));

    // ---- the room, dark but for what is told of just now
    const plaques = (from: number) => {
      const night = closing ? 1 - smooth(HOME - 0.04, END - 0.06, s) : smooth(0.22, 0.8, s), tint = mix3([1, 1, 1], closing ? [0.05, 0.055, 0.075] : [0.022, 0.026, 0.042], night);
      const real = closing ? smooth(0.55, 1, home) : 1 - smooth(0.05, 0.5, near), blur = closing ? 1 - smooth(0.6, 1, home) : smooth(0.02, 0.4, near), edge = closing ? 1 - smooth(0.85, 1, home) : smooth(0.02, 0.2, near);
      // a lamp that comes round the moon low from one side, so that its craters stand out of the wood; and the workshop's lamp at the end
      const moon = seen(poses[SKY], this.moonOnWood()), round = smooth(0.42, 1.06, s), low: Light = { key: add(moon, [mix(-5.4, 4.2, round), 1.6, 1.7]), keyCol: [2.3, 2.02, 1.62], hi: [0.05, 0.052, 0.062], lo: [0.022, 0.022, 0.028], fall: 0.055 };
      const lamp: Light = { key: add(poses[BEN].p, [-4.5, 5.5, 6]), keyCol: [0.92, 0.83, 0.72], hi: [0.40, 0.375, 0.36], lo: [0.23, 0.21, 0.195], fall: 0.0012 }, light = mixLight(DAYLIGHT, closing ? lamp : low, night);
      const wider = !wide ? 0 : closing ? 1 - smooth(0.25, 0.85, home) : smooth(0.12, 0.6, s), around = (rect?: [number, number]) => this.room({ cam, box, pose: at, plate: 1, roam: 1, blur, tint, closing, rect });
      if (from > 0) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.max(0, Math.round((L.h - from) * this.dpr)), gl.drawingBufferWidth, gl.drawingBufferHeight); }
      this.take(BRIDGE);
      // once it is night all round the wooden moon there is no more of the room to see
      if (closing || s < TURN[1]) {
        if (wider < 1) around();
        if (wider > 0) { if (wider < 1) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, wider); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); } around([-9, L.w + 9]); this.blend(false); }
      }
      // while the beam is at work, only the tower's plaque is there; then the light finds the others
      const show = closing && s < BEAM[1] ? [BEN] : [SKY, BEN, BRIDGE], come = closing ? smooth(BEAM[1], BEAM[1] + 0.2, s) : 1, dim: Light = { ...light, keyCol: mul(light.keyCol, come), hi: mul(light.hi, come), lo: mul(light.lo, come) };
      for (const i of show) { this.take(i); this.board({ cam, pose: poses[i], light: i === BEN ? light : dim, edge, only: 'edge', side: [[0.50, 0.36, 0.22], [0.74, 0.57, 0.38]] }); }
      gl.clear(gl.DEPTH_BUFFER_BIT);
      for (const i of show) { this.take(i); this.board({ cam, pose: poses[i], light: i === BEN ? light : dim, real: this.tex[this.set[i].wood] ? real : 1, tint, edge: 0, only: 'face', grain: closing ? 1.1 : mix(1.1, 2.6, night), face: this.tex[this.set[i].wood], px: this.set[i].px }); }
      gl.disable(gl.SCISSOR_TEST);
    };

    if (!closing) {
      if (s < TURN[3]) plaques(0);
      if (s > TURN[0]) { this.world(s < WHITE ? GATE : TOWER, s); strip = mix3(strip, this.above(s), smooth(DAWN[0], DAWN[1], s)); }
    } else {
      if (s < BEAM[1]) { this.world(TOWER, s); strip = this.above(s); }
      if (s > BEAM[0]) plaques(s < BEAM[1] ? beam : 0);
      if (s > BEAM[0]) strip = s < BEAM[1] ? mix3(strip, INK, smooth(BEAM[0], BEAM[0] + 0.1, s)) : strip;
      if (s > BEAM[0] - 0.02 && s < BEAM[1] + 0.02) {
        const u = this.use('beam'), half = (this.set[BEN].data.size[0] / 2) * inch;
        u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v2('uSide', mid[0] - half, mid[0] + half); u.v1('uAt', beam); u.v1('uTime', this.clock); u.v1('uMuch', smooth(BEAM[0] - 0.02, BEAM[0] + 0.03, s) * (1 - smooth(BEAM[1] - 0.02, BEAM[1] + 0.02, s)));
        this.blend(true, true); draw(gl, this.quad); this.blend(false);
      }
    }
    this.strip(s, strip, closing ? home : 0);
  }

  // ------------------------------------------------------------ outside

  /** The middle of the engraved moon, on its plaque. */
  private moonOnWood(): V3 { const { middle } = WORLDS.moon, [w, h] = this.set[SKY].data.size; return [(middle[0] - 0.5) * w, (0.5 - middle[1] * 0.8) * h, 0]; }

  /** How things stand outside at a place in the story: the fog, the way the camera still has to go (metres, in the world), and how near it is to the moon. */
  private way(world: Drawn, s: number): { fog: Fog; gone: V3; near: number } {
    const T = this.clock, [a, b] = this.here, breathe = Math.sin(T * 0.21);
    if (world === GATE) {
      const down = smooth(DEEP - 0.06, DOWN, s), sink = smooth(1.52, 1.98, s), rise = smooth(2.10, WHITE - 0.02, s), late = 1 - a;
      const fog = mixN<Fog>(mixN<Fog>([205, 34, 60, 0.0070], [6, 24, 40, 0.0011], sink * (1 - late)), [330, 60, 150, 0.0125], rise);
      // on its way down it also goes a little to the side, so the towers move against the town
      return { fog, gone: [mix(-9, 9, smooth(1.3, WHITE, s)) * 0.55 + breathe * 0.5, 125 * (1 - down) ** 1.25, mix(9, -9, smooth(1.3, WHITE, s)) * 0.83], near: 1 - down };
    }
    const clear = smooth(WHITE + 0.02, 2.62, s) * b, still = 1 - smooth(WHITE, BEAM[0], s);
    return { fog: mixN<Fog>([150, 22, 46, 0.105], [33, 9, 15, 0.006], clear), gone: [-2.6 * still, 3.4 * still, 0.8 * still], near: 0 };
  }

  private world(world: Drawn, s: number) {
    const gl = this.gl, L = this.layout, gate = world === GATE, shot = gate ? this.gate() : this.ben(), { fog, gone, near } = this.way(world, s), other = gate ? this.ben() : shot, first = gate ? shot : this.gate();
    // ---- the moon: out of the wood, up to its place over the bridge, and through the fog to its place behind the spire
    const cam = this.held?.cam ?? this.roomCam(), wood = seen(this.held?.pose ?? this.poseOfMoon(cam), this.moonOnWood()), unit = cam.f / -wood[2], size = WORLDS.moon.radius * this.set[SKY].data.size[0] * unit, small = Math.min(L.w * 0.112, L.h * 0.072), go = 1 - near, over = smooth(WHITE - 0.10, WHITE + 0.16, s);
    const r = size * (small / size) ** go, k = shot.k * (gate ? r / small : 1), place = (q: Shot, m: [number, number]): [number, number] => [q.to[0] + (m[0] - q.from[0]) * q.k, q.to[1] + (m[1] - q.from[1]) * q.k];
    const w: [number, number] = [cam.x + wood[0] * unit, cam.y - wood[1] * unit], m0 = mixN(w, place(first, GATE.moon), smooth(0, 1, go)), at = mixN(m0, place(other, TOWER.moon), over);
    const from: [number, number] = gate ? GATE.moon : shot.from, to = gate ? m0 : shot.to, turn = qconj(world.look), I = [0, 1, 2].map((i) => qrot(turn, [i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0])), rows = [0, 1, 2].flatMap((c) => [I[0][c], I[1][c], I[2][c]]);
    const sun = norm(qrot(turn, [(world.moon[0] - world.at[0]) / world.f, -(world.moon[1] - world.at[1]) / world.f, -1])), own = qrot(world.look, gone), shown = smooth(0.80, 1.16, s), oval = mix(0.965, 1, go);
    const set = (name: string) => {
      const u = this.use(name);
      u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v4('uLens', [world.f, world.at[0], world.at[1], k]); u.v4('uAim', [...from, ...to]); u.v3('uGone', own); u.v3('uEye', world.eye); u.m3('uTurn', rows);
      u.tex('uNoise', 0, this.tex.noise); u.v4('uFog', fog); u.v4('uAir', [world.tile, this.clock * (gate ? 0.0042 : 0.011), world.far, 0]); u.v3('uSun', norm(add(sun, [0, 0.8, 0])));
      u.v4('uMoon', [...at, r, r * oval]); u.v1('uHalo', mix(0.55, 1, go) * shown); u.v1('uTown', world.town); u.v1('uVeil', gate ? smooth(WHITE - 0.13, WHITE - 0.01, s) : 1 - smooth(WHITE, WHITE + 0.13, s));
      return u;
    };
    const sky = set('sky');
    sky.tex('uDisc', 1, this.tex['moon-real']); sky.v4('uDiscAt', [WORLDS.moon.left, WORLDS.moon.reach, 0, 0]); sky.v1('uTime', this.clock); sky.v1('uAround', smooth(TURN[0], TURN[1], s)); sky.v1('uDawn', smooth(DAWN[0], DAWN[1], s)); sky.v3('uDusk', INK); sky.v1('uIn', smooth(TURN[2], TURN[3], s)); sky.v1('uStars', smooth(DAWN[1], 1.3, s));
    this.blend(true); draw(gl, this.net); this.blend(false);
    const name = gate ? this.kind : 'tower', here = this.here[gate ? 0 : 1];
    if (!this.tex[name] || !this.tex[`${name}-cut`] || !this.tex[`${name}-far`] || here <= 0 || s < DEEP - 0.06) return;
    const sheet = WORLDS[name], part = 'part' in sheet ? sheet.part : 1, u = set('far');
    u.tex('uFar', 1, this.tex[`${name}-far`]); u.tex('uCol', 2, this.tex[name]); u.tex('uCut', 3, this.tex[`${name}-cut`]); u.v1('uMuch', here);
    this.blend(true, true);
    if ('back' in sheet) { u.v4('uBox', sheet.back); u.v4('uPart', [part + 0.0008, 1, sheet.z, 1]); u.v4('uFlat', [0, 1, 0, -world.eye[1]]); u.v4('uBack', [0, 1, 0, 0]); draw(gl, this.net); u.v4('uBack', [sheet.back[1], sheet.back[3], part + 0.0008, 1]); u.v4('uFlat', [0, 0, 1, -world.eye[2]]); } else { u.v4('uBack', [0, 1, 0, 0]); u.v4('uFlat', [0, 0, 0, 0]); }
    u.v4('uBox', sheet.near); u.v4('uPart', [0, part === 1 ? 1 : part - 0.0008, sheet.z, 0]); draw(gl, this.net);
    this.blend(false);
  }
  /** The moon's plaque, hanging where the first part of the story left it. */
  private poseOfMoon(cam: Cam): Pose { const now = this.data; this.data = this.set[SKY].data; const p = this.hang(cam, this.layout.room as Box, 0.96, 0, undefined, 0); this.data = now; return p; }

  /** The colour of the sky, or of the fog before it, where the words stand: the sum in the shaders, for the middle of the screen. */
  private above(s: number): V3 {
    const L = this.layout, gate = s < WHITE, world = gate ? GATE : TOWER, shot = gate ? this.gate() : this.ben(), at = [(L.w / 2 - shot.to[0]) / shot.k + shot.from[0], (L.air * 0.8 - shot.to[1]) / shot.k + shot.from[1]];
    const u = Math.max(0, norm(qrot(qconj(world.look), [(at[0] - world.at[0]) / world.f, -(at[1] - world.at[1]) / world.f, -1]))[1]), e = Math.exp(-u * 6.327), f = Math.exp(-u * 15.853), g = Math.exp(-u * 19.109);
    const high = [0, 1, 2].map((i) => [0.0083, 0.0247, 0.0722][i] * (1 - e) + [0.0373, 0.1182, 0.3114][i] * e + [0.1425, 0.118, 0.052][i] * f + world.town * ([0.4629, 0.2606, 0.1259][i] * g - [0.2138, 0.121, 0.0844][i] * g * g) + [0.004, 0.0055, 0.009][i]) as V3;
    return mix3(high, [0.115, 0.152, 0.235], gate ? smooth(2.16, WHITE - 0.03, s) : 1 - smooth(WHITE + 0.05, 2.6, s));
  }
}

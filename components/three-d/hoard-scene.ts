// The page of the Book Dragon coin. Bedtime: the coin stands in the gutter of an open book under a reading lamp. The lamp goes out,
// and somebody is still up. The burnt lines he is drawn with begin to glow, he sits up out of the wood, takes a breath and lights a
// candle; and as one candle after another catches, one sees what this dragon guards: books, as far as the light goes. Then back up
// the steps to him for one more chapter, until his head sinks, the candles go out and the sun is on the page.

import { draw, mesh, type Mesh } from './gl';
import * as S from './hoard-shaders';
import { noises, Stand, type Cam } from './kit';
import type { BoardFiles } from './kit-files';
import { FULL_VS, MAT_FS } from './kit-shaders';
import { add, axis, clamp, lookAt, mix, mix3, norm, poseMatrix, qconj, qrot, smooth, sub, type Pose, type V3 } from './math';
import { hex } from './hex';
import type { Input, Turn } from './stage-engine';
import { glide, much, type Track } from './tracks';

const deg = Math.PI / 180, PI = Math.PI, END = 3.85, NIGHT = hex('#17120f');
/** The coin leans back in the gutter, 2 inches across; boards.py has the same numbers and the same camera. */
const COIN: Pose = { p: [0, 1.26, -1.3], q: axis([1, 0, 0], -13 * deg) }, EYE: V3 = [0, 3.45, 4.95], AT: V3 = [0, 3.45 - 20 * Math.sin(28 * deg), 4.95 - 20 * Math.cos(28 * deg)];
const onCoin = (v: V3): V3 => add(COIN.p, qrot(COIN.q, v)), MOUTH = onCoin([-0.30, 0.40, 0.62]);
const VIEW: [when: number, eye: V3, at: V3, rest?: boolean][] = [
  [0, EYE, AT, true], [0.10, EYE, AT, true], [0.62, [-0.6, 2.0, 2.2], [-0.04, 1.42, -1.3]], [0.80, [-1.05, 1.80, 2.0], [-0.20, 1.46, -1.3]], [0.98, [-0.5, 2.3, 3.6], [-0.75, 1.65, -1.6]], [1.36, [1.6, 6.4, 17], [-0.4, 1.2, -4]], [1.86, [5.0, 3.0, 54], [0, 1.5, -8], true], [2.02, [4.0, 0.5, 52], [0, 0.5, -8]],
  [2.42, [-3.6, 4.2, 22], [0, 1.2, -4]], [2.74, [1.2, 2.2, 3.1], [0.0, 1.40, -1.3]], [2.98, [0.75, 1.95, 2.2], [0, 1.38, -1.3]], [3.12, [0.5, 2.2, 2.8], [0, 1.36, -1.3]], [END, EYE, AT, true],
];
const LAMP: Track = [[0.14, 1], [0.36, 0]], GLOW: Track = [[0.26, 0], [0.50, 1], [0.86, 0.75], [1.05, 0.12], [2.9, 0.10], [3.1, 0]], UP: Track = [[0.40, 0], [0.76, 1], [3.08, 1], [3.40, 0]], MORN: Track = [[3.00, 0], [3.44, 1]];
const NOD: Track = [[0.50, 0], [0.66, 0.05], [0.80, -0.10], [0.90, 0.16], [1.06, 0], [2.4, 0.05], [2.74, 0.10], [2.86, 0.02], [2.98, 0.18], [3.06, 0.20], [3.3, 0]], BOW: Track = [[0.5, 0], [0.80, -0.5], [0.90, 0.9], [1.1, 0.1], [2.5, 0.5], [2.84, 0.4], [3.0, 1.5], [3.12, 1.5], [3.36, 0]];
/** The three candles beside him: where each stands, how high it is at first, and when it catches. */
const BY: [at: V3, high: number, when: number, bright: number][] = [[[-2.04, 1.42, -2.75], 1.15, 0.93, 1], [[5.3, -0.10, 0.9], 2.4, 1.04, 2.4], [[-5.4, -0.10, 2.9], 1.8, 1.12, 1.5]];
const CLOTH = ['#5b1f1c', '#23402f', '#22304f', '#5d3f22', '#3d2438', '#2b2a2c', '#6b5a41', '#364a52', '#7a3a20', '#1c3b40', '#4a4636', '#8a7657'].map(hex);

/** Of the 2,535 books there are, those that can be seen from anywhere on the way, as steps from one to the next (0: 35 and no book). Counted once by drawing
 *  every book in a colour of its own; whoever moves the camera or the stacks leaves this out (all of them are drawn then) or counts again. */
const KEEP = '111111111111111112253235112312261231122223321111311421111113111321112341121141151132136223151127535116412111122221441811131121123112316223111131221112111111122111222122122111111441121221214122124111111111111231111221111111112211132111122163111311111211131111111111136121121113121322211131111112111111111211111112111111121121111111221211111111214111111112121112212141125111411111111112112112111111111111112241121111221311111211111131211111111111121211332211121111311321121111321413673171153261a2331211111111421121521111911381241142151114422711122511425321511434172142431gc412447142211111111111211211332213521422621032323331731131111113111233422132211124311211111311111111036g7155412611312823212311381225110b121112e4134111121631131311111111131125924112126422111132111211211111111111mr9i75272322351191324111152111412211111112163111133965112113282118111711111111l15137119be881115124312111111111191141111161111413111112162211111116534351316191216114261113i14153211528449115661147b111211432114121115111112141111121d1114d2171316191612118511a9218711w11g111m3d115211161111712131';

export class HoardScene extends Stand {
  private books!: Mesh; private many = 0; private spots!: Float32Array; private light!: Float32Array; private open!: Mesh; private stub!: Mesh; private him!: Mesh; private rim!: Mesh; private fire!: Mesh; private puff!: Mesh;
  /** Every other candle: where its wick is, its size, when it catches (0..1), and how high it is. */
  private far: { at: V3; high: number; when: number; odd: number }[] = []; private lastLit = '';

  static async load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<HoardScene> {
    const scene = new HoardScene(gl);
    scene.make('room', FULL_VS, S.ROOM_FS); scene.make('book', S.BOOK_VS, S.BOOK_FS); scene.make('leaf', S.LEAF_VS, S.LEAF_FS); scene.make('coin', S.COIN_VS, S.COIN_FS); scene.make('rim', S.RIM_VS, S.RIM_FS);
    scene.make('fire', S.FIRE_VS, S.FIRE_FS); scene.make('puff', S.PUFF_VS, S.PUFF_FS); scene.make('mat', FULL_VS, MAT_FS);
    scene.tex.noise = noises(gl);
    await turn();
    scene.hoard(); scene.page();
    await scene.ready(files, turn);
    return scene;
  }

  protected build() { super.build(); this.rim = this.edge; }

  /** Stacks of books: steps up to him, walls of them left and right, and more behind, higher the further off. */
  private hoard() {
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const list: number[][] = [], gap = 10.2, cloth = () => { const c = CLOTH[Math.floor(rnd() * CLOTH.length)], k = 0.75 + 0.5 * rnd(); return [c[0] * k, c[1] * k, c[2] * k, rnd()]; };
    const book = (x: number, y: number, z: number, turn: number, w: number, t: number, l: number, c = cloth()) => list.push([x, y + t / 2, z, turn, w, t, l, rnd(), ...c]);
    // by hand: the ones he leans on, and the large ones under the open book
    book(0.2, 0, -4.72, PI / 2 + 0.01, 5.6, 1.40, 8.4, [...hex('#23402f'), 0.6]); book(1.75, 1.40, -4.55, PI / 2 - 0.02, 5.1, 1.22, 6.6, [...hex('#5b1f1c'), 0.9]); book(2.1, 2.62, -4.7, PI / 2 + 0.09, 4.8, 0.82, 6.0, [...hex('#8a7657'), 0.3]); book(1.6, 3.44, -4.9, PI / 2 - 0.12, 4.4, 1.05, 5.8, [...hex('#22304f'), 0.8]);
    let y = -0.10; for (const [w, t, l, a] of [[9.5, 1.5, 12.5, 0.03], [8.6, 1.2, 11.5, -0.10], [9.2, 1.7, 12, 0.06], [8.8, 1.4, 12.4, -0.04], [9.8, 1.6, 12.8, 0.09], [9.0, 1.3, 12.2, -0.06], [9.6, 1.7, 13, 0.02], [9.2, 1.4, 12.4, -0.11], [9.9, 1.6, 13, 0.05]]) { y -= t; book(0.1, y, 0.6, PI / 2 + a, w, t, l); }
    const tops = (x: number, z: number) => { const side = Math.max(0, Math.abs(x) - 9); return z > -6 ? Math.max(-34, -4.2 - z * 0.50) + side * (0.85 + 0.35 * rnd()) + (rnd() - 0.5) * (4 + side * 0.35) : 1.5 + (-z - 8) * 0.42 + side * 0.40 + (rnd() - 0.5) * 11; };
    for (let j = -6; j <= 5; j++) for (let i = -6; i <= 6; i++) {
      const x = i * gap + (j % 2 ? gap / 2 : 0) + (rnd() - 0.5) * 2.4, z = j * gap - 2 + (rnd() - 0.5) * 2; if (Math.abs(x) > 34 + (20 - z) * 0.42 || (Math.abs(x) < 9 && z > -8 && z < 7)) continue;
      const top = Math.min(30, tops(x, z)); let h = top; const deep = Math.min(top - 10, z > -6 ? -15 - z * 0.5 : -10); let first = true;
      while (h > deep && h > -40) { const t = 0.75 + 1.25 * rnd() * rnd() + 0.2 * rnd(), k = Math.floor(rnd() * 4), w = 5.4 + 1.8 * rnd(), l = 8.0 + 2.4 * rnd(); h -= t; book(x + (rnd() - 0.5) * 1.0, h, z + (rnd() - 0.5) * 1.0, (k * PI) / 2 + (rnd() - 0.5) * 0.38, w, t, l); if (first && rnd() < 0.46 && z < 44) { const hh = 0.8 + 1.5 * rnd(); this.far.push({ at: [x + (rnd() - 0.5) * 2, h + t + hh, z + (rnd() - 0.5) * 2], high: hh, when: Math.hypot(x, z + 2), odd: rnd() }); } first = false; }
    }
    const reach = Math.max(...this.far.map((c) => c.when)); this.far.forEach((c) => { c.when /= reach; });
    // nearest first, as they are seen from the steps
    const hand = list.splice(0, 13); list.sort((a, b) => Math.hypot(a[0], a[1] - 2, a[2] - 40) - Math.hypot(b[0], b[1] - 2, b[2] - 40));
    list.unshift(...hand); // and before them the few that fill the screen from close by
    let next = -1; const seen = KEEP.split('').flatMap((c) => { next += parseInt(c, 36) || 35; return c === '0' ? [] : [list[next]]; }); list.length = 0; list.push(...seen);
    this.many = list.length; const at = new Float32Array(list.flatMap((b) => b.slice(0, 4))), size = new Float32Array(list.flatMap((b) => b.slice(4, 8))), col = new Float32Array(list.flatMap((b) => b.slice(8, 12))); this.spots = at; this.light = new Float32Array(list.length * 4);
    const box: number[] = [], off: number[] = [], nor: number[] = [], ix: number[] = [], B = 0.11, IN = 0.14;
    /** A patch: its corners as places in the box (-.5 to .5) and inches from there. */
    const patch = (corners: [V3, V3][], n: V3 | V3[], part: number) => { const a = box.length / 3; corners.forEach(([p, q], i) => { box.push(...p); off.push(...q); nor.push(...((Array.isArray(n[0]) ? (n as V3[])[i] : n) as V3), part); }); for (let i = 1; i < corners.length - 1; i++) ix.push(a, a + i, a + i + 1); };
    for (const s of [1, -1]) { // two boards
      const o = s * 0.5, i = -s * B, c = (x: number, z: number, inner: boolean): [V3, V3] => [[x, o, z], [0, inner ? i : 0, 0]];
      patch(s > 0 ? [c(-0.5, 0.5, false), c(0.5, 0.5, false), c(0.5, -0.5, false), c(-0.5, -0.5, false)] : [c(-0.5, -0.5, false), c(0.5, -0.5, false), c(0.5, 0.5, false), c(-0.5, 0.5, false)], [0, s, 0], 0);
      patch([c(0.5, 0.5, true), c(0.5, -0.5, true), c(0.5, -0.5, false), c(0.5, 0.5, false)], [1, 0, 0], 0); patch([c(-0.5, 0.5, true), c(0.5, 0.5, true), c(0.5, 0.5, false), c(-0.5, 0.5, false)], [0, 0, 1], 0); patch([c(0.5, -0.5, true), c(-0.5, -0.5, true), c(-0.5, -0.5, false), c(0.5, -0.5, false)], [0, 0, -1], 0);
      patch([c(0.5, 0.5, true), c(0.5, -0.5, true), c(-0.5, -0.5, true), c(-0.5, 0.5, true)], [0, -s, 0], 0);
    }
    const N = 6; for (let k = 0; k < N; k++) { const f = (j: number) => { const a = (-0.5 + j / N) * PI * 0.72; return { y: Math.sin(a) / Math.sin(PI * 0.36) / 2, x: -(Math.cos(a) - Math.cos(PI * 0.36)) * 0.42, n: norm([-Math.cos(a), Math.sin(a), 0]) }; }, a = f(k), b = f(k + 1); patch([[[-0.5, a.y, -0.5], [a.x, 0, 0]], [[-0.5, a.y, 0.5], [a.x, 0, 0]], [[-0.5, b.y, 0.5], [b.x, 0, 0]], [[-0.5, b.y, -0.5], [b.x, 0, 0]]], [a.n, a.n, b.n, b.n], 1); for (const z of [0.5, -0.5]) patch([[[-0.5, 0, z], [0, 0, 0]], [[-0.5, a.y, z], [a.x, 0, 0]], [[-0.5, b.y, z], [b.x, 0, 0]]], [0, 0, z * 2], 0); }
    patch([[[0.5, -0.5, 0.5], [-IN, B, -IN]], [[0.5, -0.5, -0.5], [-IN, B, IN]], [[0.5, 0.5, -0.5], [-IN, -B, IN]], [[0.5, 0.5, 0.5], [-IN, -B, -IN]]], [1, 0, 0], 2);
    for (const z of [1, -1]) patch([[[-0.5, -0.5, z * 0.5], [0, B, -z * IN]], [[0.5, -0.5, z * 0.5], [-IN, B, -z * IN]], [[0.5, 0.5, z * 0.5], [-IN, -B, -z * IN]], [[-0.5, 0.5, z * 0.5], [0, -B, -z * IN]]], [0, 0, z], 2);
    this.books = mesh(this.gl, [[0, 3, new Float32Array(box)], [1, 3, new Float32Array(off)], [2, 4, new Float32Array(nor)], [3, 4, at, 1], [4, 4, size, 1], [5, 4, col, 1], [6, 4, this.light, 1]], new Uint16Array(ix), this.many, true);
    const all = 3 + this.far.length; this.fire = mesh(this.gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])], [1, 4, new Float32Array(all * 4), 1], [2, 2, new Float32Array(Array.from({ length: all }, (_, i) => [i < 3 ? i * 0.31 : this.far[i - 3].odd, i < 3 ? 1.0 : 1.5]).flat()), 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), all, true);
    this.puff = mesh(this.gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])], [1, 4, new Float32Array(Array.from({ length: 64 }, (_, i) => [rnd(), rnd(), rnd(), i < 26 ? 0 : 1]).flat()), 1]], new Uint16Array([0, 1, 2, 1, 3, 2]), 64);
  }

  /** The open book, a candle's stub, and the net he is drawn on. */
  private page() {
    const gl = this.gl, at: number[] = [], nor: number[] = [], uv: number[] = [], ix: number[] = [], Z = [-1.62, 4.75], X = 4.6, high = (x: number) => 0.10 + 0.42 * (1 - Math.exp(-Math.abs(x) / 0.36)) - 0.045 * Math.abs(x);
    const net = (n: number, m: number, f: (i: number, j: number) => [V3, V3, [number, number]]) => { const a = at.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const [p, q, u] = f(i / n, j / m); at.push(...p); nor.push(...q); uv.push(...u); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = a + j * (n + 1) + i, l = k + n + 1; ix.push(k, k + 1, l, k + 1, l + 1, l); } };
    const over = (u: number) => { const t = u * 2 - 1; return Math.sign(t) * Math.pow(Math.abs(t), 1.6) * X; }; // finer towards the gutter
    net(56, 1, (u, v) => { const x = over(u), e = 0.01, d = (high(x + e) - high(x - e)) / (2 * e), w = 0.03 * Math.sin(v * PI); return [[x, high(x) + w, mix(Z[1], Z[0], v)], norm([-d, 1, 0]), [x / X / 2 + 0.5, 1 - v]]; });
    for (const s of [0, 1]) net(56, 1, (u, v) => { const x = over(u); return [[x, high(x) * v, Z[s]], [0, 0, s * 2 - 1], [1.5, v]]; });
    for (const s of [-1, 1]) net(1, 1, (u, v) => [[s * X, high(X) * v, mix(Z[0], Z[1], u)], [s, 0, 0], [1.5, v]]);
    net(1, 1, (u, v) => [[mix(-X - 0.2, X + 0.2, u), 0, mix(Z[1] + 0.2, Z[0] - 0.1, v)], [0, 1, 0], [2.2, 0]]); net(1, 1, (u, v) => [[mix(-X - 0.2, X + 0.2, u), -0.10 * (1 - v), Z[1] + 0.2], [0, 0, 1], [2.2, 0]]);
    this.open = mesh(gl, [[0, 3, new Float32Array(at)], [1, 3, new Float32Array(nor)], [2, 2, new Float32Array(uv)]], new Uint16Array(ix));
    at.length = nor.length = uv.length = ix.length = 0;
    const line: [number, number][] = [[0.52, 0], [0.47, 0.06], [0.44, 0.5], [0.44, 0.93], [0.41, 0.99], [0.30, 0.955], [0, 0.93]]; net(26, line.length - 1, (u, v) => { const k = Math.round(v * (line.length - 1)), [r, y] = line[k], a = -u * 2 * PI, up = k > 4 ? 1 : k === 4 ? 0.7 : 0.05; return [[r * Math.cos(a), y, r * Math.sin(a)], norm([Math.cos(a) * (1 - up), up, Math.sin(a) * (1 - up)]), [3, v]]; });
    net(6, 1, (u, v) => { const a = -u * 2 * PI; return [[0.028 * Math.cos(a), 0.9 + v * 0.26, 0.028 * Math.sin(a)], [Math.cos(a), 0, Math.sin(a)], [4, v]]; });
    this.stub = mesh(gl, [[0, 3, new Float32Array(at)], [1, 3, new Float32Array(nor)], [2, 2, new Float32Array(uv)]], new Uint16Array(ix));
    const g: number[] = [], gi: number[] = [], K = 92; for (let j = 0; j <= K; j++) for (let i = 0; i <= K; i++) g.push((i / K) * 1.72 - 0.80, (j / K) * 1.56 - 0.62); for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const a = j * (K + 1) + i, c = a + K + 1; gi.push(a, a + 1, c, a + 1, c + 1, c); }
    this.him = mesh(gl, [[0, 2, new Float32Array(g)]], new Uint16Array(gi));
  }

  /** What the far candles bring to each book: a light and where from. */
  private shed(on: number[]) {
    const key = on.map((v) => Math.round(v * 40)).join(); if (key === this.lastLit) return; this.lastLit = key;
    const { spots, light, far } = this; for (let i = 0; i < this.many; i++) { const x = spots[i * 4], y = spots[i * 4 + 1], z = spots[i * 4 + 2]; let a = 0, b = 0, c = 0, d = 0; for (let k = 0; k < far.length; k++) { if (on[k] < 0.01) continue; const p = far[k].at, u = p[0] - x, v = p[1] - y, w = p[2] - z, r = u * u + v * v + w * w; if (r > 1600) continue; const m = (on[k] * 34) / (12 + r), q = m / Math.sqrt(r + 4); a += u * q; b += v * q; c += w * q; d += m; } light[i * 4] = a; light[i * 4 + 1] = b; light[i * 4 + 2] = c; light[i * 4 + 3] = d; }
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.books.buffers[6]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, light);
  }

  frame(s: number, dt: number, input: Input) {
    const L = this.layout, gl = this.gl, T = (this.clock += dt);
    const closing = s > 3.0, wide = L.last.w < L.w, box = closing ? this.lastBox() : L.photo, room = L.room, photoCam = this.photoCam(box);
    const far: Cam = { f: wide ? L.h * 0.95 : L.w * 1.10, x: L.w / 2, y: room.y + room.h * 0.52 }, home = smooth(3.14, END, s), near = closing ? 1 - home : smooth(0.10, 0.62, s), cam = Stand.between(photoCam, far, near);
    const at = VIEW.map((v) => v[0]), rest = VIEW.map((v) => !!v[3]), eye0 = glide(at, VIEW.map((v) => v[1]), rest, s), aim = glide(at, VIEW.map((v) => v[2]), rest, s), arm = sub(eye0, aim);
    const round = clamp(Math.sin(input.yaw) * 0.5 + input.tiltY * 0.2, -0.4, 0.4), lift = clamp((input.pitch + input.tiltX) * 0.35, -0.10, 0.25), eye = add(aim, qrot(axis([0, 1, 0], round), add(arm, [0, lift * Math.hypot(...arm) * 0.6, 0])));
    const view = lookAt(eye, aim, [0, 1, 0]), M = poseMatrix(view, new Float32Array(16)), P = this.lens(cam, 0.3, 170), out = qconj(view.q), ax = [qrot(out, [1, 0, 0]), qrot(out, [0, 1, 0]), qrot(out, [0, 0, 1])], turned = [0, 1, 2].flatMap((r) => ax.map((a) => a[r])), coin = poseMatrix(COIN, new Float32Array(16));
    const flick = (k: number) => 0.90 + 0.07 * Math.sin(T * 7.3 + k * 5) * Math.sin(T * 3.1 + k * 9) + 0.03 * Math.sin(T * 13 + k * 3), burnt = smooth(1.1, 3.0, s), lamp = much(LAMP, s), morn = much(MORN, s), up = much(UP, s), all = smooth(1.10, 1.7, s) * (1 - smooth(2.86, 3.10, s));
    const tall = (k: number) => BY[k][1] * mix(1, 0.42, burnt * (k ? 0.8 : 1)), wick = (k: number): V3 => add(BY[k][0], [0, tall(k) + 0.15, 0]), by = BY.map(([, , when], k) => smooth(when, when + 0.05, s) * (1 - smooth(3.02 + 0.03 * (2 - k), 3.06 + 0.03 * (2 - k), s)) * flick(k));
    const on = this.far.map((c) => smooth(1.14 + 0.66 * c.when, 1.20 + 0.66 * c.when, s) * (1 - smooth(2.84 + 0.18 * (1 - c.when), 2.88 + 0.18 * (1 - c.when), s)));
    if (all > 0 || this.lastLit === '') this.shed(on);
    const near3 = new Float32Array(BY.flatMap((_, k) => [...add(wick(k), [0, 0.45, 0]), by[k] * BY[k][3]]));
    const set = (name: string) => { const u = this.use(name), g = this.progs[name].u; u.tex('uNoise', 0, this.tex.noise); u.v1('uTime', T); u.v1('uLamp', lamp); u.v1('uMorn', morn); u.v1('uAll', all); u.v1('uEmber', much(GLOW, s)); u.v3('uFrom', eye); if (g.uBy) gl.uniform4fv(g.uBy, near3); u.m4('uP', P); u.m4('uM', M); u.m4('uCoin', coin); return u; };

    this.begin();
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    { const u = set('leaf'); u.tex('uText', 1, this.tex.text); u.v4('uAt', [0, 0, 0, 0]); u.v1('uHigh', 1); draw(gl, this.open); for (let k = 0; k < 3; k++) { u.v4('uAt', [...BY[k][0], by[k]]); u.v1('uHigh', tall(k)); draw(gl, this.stub); } if (all > 0) this.far.forEach((c, k) => { u.v4('uAt', [c.at[0], c.at[1] - c.high, c.at[2], on[k]]); u.v1('uHigh', c.high); draw(gl, this.stub); }); }
    set('rim'); draw(gl, this.rim);
    const who = (k: number) => { const u = set('coin'); u.tex('uFace', 1, this.tex.face); u.tex('uHim', 2, this.tex.him); u.v1('uUp', up); u.v1('uWho', k); u.v1('uGlow', much(GLOW, s)); u.v1('uBreath', Math.sin(T * 1.7)); u.v2('uNod', much(NOD, s) + 0.012 * Math.sin(T * 0.9) * up, much(BOW, s)); draw(gl, k ? this.him : this.face); };
    if (up > 0.002) who(1);
    set('book'); draw(gl, this.books, this.many);
    { const u = set('room'); u.v2('uView', L.w, L.h); u.v1('uDpr', this.dpr); u.v3('uCam', [cam.f, cam.x, cam.y]); u.m3('uTurn', turned); draw(gl, this.quad); }
    this.blend(true); who(0); this.blend(false);

    // everything that burns
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    if (by.some((v) => v > 0) || all > 0) {
      const spots: number[] = []; BY.forEach((_, k) => spots.push(...wick(k), by[k])); this.far.forEach((c, k) => spots.push(c.at[0], c.at[1] + 0.12, c.at[2], on[k] * flick(k + 3)));
      gl.bindBuffer(gl.ARRAY_BUFFER, this.fire.buffers[1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(spots));
      for (const halo of [1, 0]) { const u = set('fire'); u.v1('uHalo', halo); draw(gl, this.fire, 3 + this.far.length); }
    }
    { const go = clamp((s - 0.83) / 0.15), sparks = up * (1 - smooth(2.9, 3.0, s)) * smooth(0.84, 0.95, s); if ((go > 0 && go < 1) || sparks > 0) { const u = set('puff'); u.v3('uMouth', MOUTH); u.v3('uWick', wick(0)); u.v1('uPuff', go); u.v1('uSparks', sparks); draw(gl, this.puff, 64); } }
    gl.depthMask(true); this.blend(false);
    // a candle that has just gone out
    if (s > 3.05) { const w = (v: V3): V3 => add(qrot(view.q, v), view.p), where: number[] = [], look: number[] = [], much_ = smooth(3.08, 3.2, s); for (let i = 0; i < 14; i++) { const t = (i / 14 + T * 0.07) % 1, p = w(add(wick(0), [0.10 * Math.sin(t * 9 + T * 0.6) * t * 2, t * 2.3, 0.06 * Math.sin(t * 7 + 2)])), a = 0.10 * much_ * smooth(0, 0.08, t) * (1 - t); where.push(...p, 0.07 + 0.30 * t); look.push(0.62 * a, 0.62 * a, 0.64 * a, a); } this.lay(P, where, look); }
    gl.disable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);

    const frame = closing ? smooth(3.40, END, s) : 1 - smooth(0.12, 0.42, s);
    this.mat(box, closing, frame);
    this.strip(s, mix3(L.paper, NIGHT, smooth(0.20, 0.38, s) * (1 - smooth(3.06, 3.24, s))), closing ? frame : 0);
  }
}

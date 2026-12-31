// A piece of slate, split by hand: its edge follows the one in the shop's picture (web-3d/boards/slate.py), and it is made of thin
// layers that don't quite end in the same place.

import type { V3 } from './math';
import { Solid } from './solid';

/** How far out the edge is, all the way round, on a square two wide. */
export const LINE = [0.971, 0.978, 0.984, 0.998, 1.015, 1.037, 1.068, 1.102, 1.143, 1.192, 1.252, 1.329, 1.352, 1.323, 1.254, 1.197, 1.149, 1.110, 1.077, 1.049, 1.030, 1.014, 1.004, 0.997, 0.995, 0.997, 1.004, 1.016, 1.030, 1.051, 1.081, 1.116, 1.155, 1.203, 1.261, 1.331, 1.403, 1.329, 1.261, 1.201, 1.153, 1.110, 1.077, 1.051, 1.034, 1.014, 1.004, 0.996, 0.993, 0.996, 0.998, 1.009, 1.030, 1.046, 1.071, 1.103, 1.136, 1.191, 1.234, 1.309, 1.373, 1.312, 1.243, 1.186, 1.139, 1.100, 1.068, 1.042, 1.023, 1.007, 0.996, 0.990, 0.991, 0.994, 1.002, 1.012, 1.028, 1.049, 1.077, 1.110, 1.153, 1.201, 1.258, 1.329, 1.382, 1.308, 1.239, 1.176, 1.131, 1.087, 1.054, 1.025, 1.004, 0.989, 0.979, 0.972];
const N = LINE.length;
export const DEEP = 0.27;
/** `turn`: which way round the stone lies, in quarters; over 3 it is turned over as well. The engraving is not turned with it. `half`: half its width. */
/** Kinds: 10 its face, 9 its side, 8 its back. */
export function slate(turn: number, half = 2, deep = DEEP): Solid {
  const o = new Solid(), q = (turn % 4) * (N / 4), flip = turn > 3, at = (i: number) => { const k = (((flip ? -i : i) + q) % N + N) % N; return LINE[k] * half; };
  const rough = (i: number, j: number) => { const k = ((i % N) + N) % N; return Math.sin(k * 0.9 + j * 2.1 + turn) * 0.5 + Math.sin(k * 2.3 - j * 1.3) * 0.3 + Math.sin(k * 5.1 + j * 4.7 + turn * 2) * 0.35; };
  const out = [-0.075, -0.022, 0.0, -0.035, 0.012, -0.028, 0.004, -0.05], z = [0, 0.05, 0.16, 0.30, 0.46, 0.64, 0.84, 1];
  const p = (i: number, j: number): V3 => { const a = (i / N) * 2 * Math.PI, r = at(i) + (out[j] + (j ? 0.030 : 0.022) * rough(i, j)) * (half / 2); return [r * Math.cos(a), r * Math.sin(a), -deep * z[j] - (j === 0 ? 0 : 0.012 * rough(i, j + 9))]; };
  o.skin(N, 7, (i, j) => p(i, j), (_v, _i, j) => [0.13, 0.135, 0.145, j < 1 ? 10 : 9], -1);
  for (const back of [0, 1]) for (let i = 0; i < N; i += 2) { const a = p(i, back ? 7 : 0), b = p(i + 1, back ? 7 : 0), c = p(i + 2, back ? 7 : 0), m: V3 = [0, 0, back ? -deep : 0]; o.quad(m, a, b, c, [0.13, 0.135, 0.145, back ? 8 : 10], [0, 0, back ? -1 : 1]); }
  return o;
}
/** Which part of the stone's picture lies under the engraving: two rows that turn a place on the slate into one on the picture. */
export function under(turn: number): [number, number, number, number] {
  const a = ((turn % 4) * Math.PI) / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); // the edge at the angle `i` is the picture's at `±i + q`
  return turn > 3 ? [c, s, s, -c] : [c, -s, s, c];
}

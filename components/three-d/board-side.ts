// The side of a cutting board. Caleb's boards are thin, and underneath the edge is bevelled, so a board on a table seems
// to float a little over its own shadow. The numbers are inches and estimated from the shop's photographs, which never show the side:
// change them here once it has been measured, and draw the two pages' pictures again (web-3d/README in mozartlaser-work).

import { mesh, type Mesh } from './gl';

/** thick: the whole board. lip: the upright part of its side. under: how far in the slant goes on its way down. */
export const BOARD = { thick: 0.45, lip: 0.2, under: 0.25 };

/** Half its width, half its height, and its corners. Its top is at nought. `lying`: flat on a table, up is y; otherwise it faces you, along z. */
export function boardSide(gl: WebGL2RenderingContext, W: number, H: number, r: number, lying: boolean): Mesh {
  const { thick, lip, under } = BOARD, m = 8, run = under, fall = thick - lip, l = Math.hypot(run, fall), p: number[] = [], n: number[] = [], ix: number[] = [];
  // from the top down: how far in, how deep, and which way it faces (outwards, upwards). The corner at the top is just taken off.
  const cut: [number, number, number, number][] = [[0, 0, 0.6, 0.8], [0, 0.035, 1, 0], [0, lip, 1, 0], [0, lip, fall / l, -run / l], [under, thick, fall / l, -run / l]], k = cut.length;
  [[W - r, H - r], [-W + r, H - r], [-W + r, -H + r], [W - r, -H + r]].forEach(([x, y], q) => {
    for (let i = 0; i <= m; i++) {
      const a = ((q + i / m) * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
      for (const [in_, deep, out, up] of cut) { const b = r - in_, at = [x + b * c, y + b * s], to = [out * c, out * s]; p.push(...(lying ? [at[0], -deep, at[1]] : [at[0], at[1], -deep])); n.push(...(lying ? [to[0], up, to[1]] : [to[0], to[1], up])); }
    }
  });
  const round = p.length / 3 / k;
  for (let i = 0; i < round; i++) for (let j = 0; j < k - 1; j++) if (j !== 2) { const a = i * k + j, b = ((i + 1) % round) * k + j; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  return mesh(gl, [[0, 3, new Float32Array(p)], [1, 3, new Float32Array(n)]], new Uint16Array(ix));
}

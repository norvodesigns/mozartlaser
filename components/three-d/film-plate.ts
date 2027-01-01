// A rendered film as a part of a scene: where on the stage it lies, how it comes out of the page's colour, and how it
// looks on the dark page. Which picture of it is shown is up to the scene (reel.ts unpacks them).

import { FILM_FS, FULL_VS } from './film-shaders';
import { draw, mesh, program, type Mesh, type Program, type Use } from './gl';
import type { Reel } from './reel';
import type { Box } from './stage-engine';

/** What is shown on the stage at the moment, in css pixels. `ends`: from where to where it comes out of the page at the top, and goes back into it at the bottom; `sides`: from where to where it reaches, and over how much it fades there. */
export type Frame = {
  w: number; h: number; dpr: number; paper: [number, number, number]; night: boolean;
  rect: Box; /** The horizon, in heights of the picture from its top. */ horizon: number;
  ends: [number, number, number, number]; sides: [number, number, number];
};

/** Makes a program ready and tells it all that LOOKS asks for. */
export const looks = (use: (p: Program) => Use, p: Program, o: Frame): Use => {
  const u = use(p);
  u.f('uView', o.w, o.h); u.f('uDpr', o.dpr); u.f('uNight', o.night ? 1 : 0); u.f('uHor', o.horizon); u.f('uRect', o.rect.x, o.rect.y, o.rect.w, o.rect.h);
  u.f('uEnds', ...o.ends); u.f('uSides', ...o.sides, 0); u.f('uPaper', ...o.paper);
  return u;
};

export class FilmPlate {
  readonly prog: Program;
  /** The whole stage. */
  readonly quad: Mesh;
  constructor(private gl: WebGL2RenderingContext, private use: (p: Program) => Use) {
    this.prog = program(gl, FULL_VS, FILM_FS);
    this.quad = mesh(gl, [[0, 2, new Float32Array([-1, -1, 3, -1, -1, 3])]], new Uint16Array([0, 1, 2]));
  }

  private was = 0;
  private loose = 1;
  /** Between two pictures both are seen at once, which is smooth on the move and a blur at rest. So once it stands still, the film settles on the nearer one. Ask at every step; `x` in pictures of the reel. */
  settle(x: number, dt: number) {
    const moves = dt > 0 && Math.abs(x - this.was) / dt > 0.4;
    this.was = x;
    this.loose += ((moves ? 1 : 0) - this.loose) * (1 - Math.exp(-dt * (moves ? 14 : 5)));
    return Math.round(x) + (x - Math.round(x)) * this.loose;
  }

  /** Picture `x` of the film, over what is there already. `all`: how much of it, from 0 to 1. `soft`: its sides melt into what is there, and not into the page. */
  frame(o: Frame, reel: Reel, x: number, all = 1, soft = false) {
    const { gl } = this, { a, b, k } = reel.look(x), u = looks(this.use, this.prog, o);
    u.f('uK', k); u.f('uAll', all); u.f('uOver', soft ? 1 : 0); u.t('uA', 0, a); u.t('uB', 1, b);
    gl.disable(gl.DEPTH_TEST);
    if (all < 1 || soft) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); } else gl.disable(gl.BLEND);
    draw(gl, this.quad); gl.disable(gl.BLEND);
  }
}

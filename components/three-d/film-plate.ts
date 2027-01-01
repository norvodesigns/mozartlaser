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

  private at = NaN; // the picture on screen, and where the story last asked for it to be
  private was = 0;
  private loose = 1;
  private idle = 0; private breath = 0; // how much it sways while nobody scrolls, and where it is in that
  /** The next picture asked for is shown at once, wherever it is. */
  jump() { this.at = NaN; }
  /**
   * From the picture on screen towards `x`, in pictures of the reel. Ask once at every step. It never skips: when pictures
   * come later than they are wanted it slows down, and makes up for it gently once they are there.
   * With `alive`, it doesn't freeze when nobody scrolls: it sways a little to and fro about its place, so sails and water go on moving.
   * Where the film has no arrows, two pictures are both seen at once in between, which is smooth on the move and a blur at rest. So once it stands still it settles on the nearer one.
   */
  go(reel: Reel, x: number, dt: number, alive = false) {
    if (dt <= 0 && Math.abs(x - this.at) < 40) return this.shown;
    const asked = Math.abs(x - this.was), moves = dt > 0 && asked / dt > 0.4;
    this.was = x;
    if (Number.isNaN(this.at)) this.at = x;
    const to = reel.upTo(this.at, x), most = asked + Math.max(0.3, Math.abs(x - this.at) * (1 - Math.exp(-dt * 9)));
    this.at = Math.abs(to - this.at) > 40 ? to : this.at + Math.max(-most, Math.min(most, to - this.at));
    this.loose += ((moves || reel.slides ? 1 : 0) - this.loose) * (1 - Math.exp(-dt * (moves ? 14 : 5)));
    this.idle += ((alive && !moves && reel.slides && Math.abs(x - this.at) < 0.5 ? 1 : 0) - this.idle) * (1 - Math.exp(-dt * (moves ? 7 : 1.1)));
    this.breath = (this.breath + dt * 1.15) % (Math.PI * 2);
    const sway = this.idle < 0.002 ? 0 : this.idle * Math.sin(this.breath) * Math.min(4, 0.016 / Math.max(reel.speed(this.at), 1e-4)), at = this.at + sway;
    return (this.shown = Math.round(at) + (at - Math.round(at)) * this.loose);
  }
  private shown = 0;

  /** Picture `x` of the film, over what is there already. `all`: how much of it, from 0 to 1. `soft`: its sides melt into what is there, and not into the page. */
  frame(o: Frame, reel: Reel, x: number, all = 1, soft = false) {
    const { gl } = this, { a, b, k, net } = reel.look(x), u = looks(this.use, this.prog, o);
    u.f('uK', k); u.f('uAll', all); u.f('uOver', soft ? 1 : 0); u.f('uSlide', net ? 1 : 0); u.t('uA', 0, a); u.t('uB', 1, b); u.t('uNet', 2, net ?? a);
    gl.disable(gl.DEPTH_TEST);
    if (all < 1 || soft) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); } else gl.disable(gl.BLEND);
    draw(gl, this.quad); gl.disable(gl.BLEND);
  }
}

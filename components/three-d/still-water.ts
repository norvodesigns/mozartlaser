// The still water the pieces stand on, on the homepage's first screen and again at its end: a low sun behind them, the
// ship small on the horizon, everything mirrored. Above and below it is the page's own colour, so words and buttons
// never lie on the picture. In inches, like the pieces; the camera is where home-scene puts it.

import { draw, program, texture, type Program, type Use } from './gl';
import { FULL_VS } from './home-shaders';
import { FAR_FS, FAR_VS, FEET, WATER_FS } from './still-water-shaders';
import type { V3 } from './math';
import type { Picture } from './start';
import { sheet, type Waves } from './waves';

export type Look = {
  w: number; h: number; dpr: number; T: number;
  /** The camera: how long its lens is, where its middle and the horizon lie on the stage, and how high it stands. */
  f: number; x: number; horizon: number; up: number;
  /** From where to where on the stage the picture goes. */
  top: number; foot: number;
  paper: V3; night: boolean;
  /** How much of it there is: it comes out of the page's colour and goes back into it. */
  there: number;
  /** Where the nearest pieces meet the water (from one end to the other), and how much each stirs it. Below nought it has been lifted out, by so much. */
  feet: { a: [number, number]; b: [number, number]; stir: number }[];
};

export class StillWater {
  private progs: Record<'water' | 'far', Program>;
  private tex!: Record<'sky' | 'far', WebGLTexture>;
  private mirror: WebGLTexture | null = null;
  private deep: WebGLRenderbuffer | null = null;
  private size = [0, 0];

  constructor(private gl: WebGL2RenderingContext, private use: (p: Program) => Use, private waves: Waves) {
    this.progs = { water: program(gl, FULL_VS, WATER_FS), far: program(gl, FAR_VS, FAR_FS) };
  }
  programs() { return Object.values(this.progs); }

  load(open: Picture, far: Picture) {
    const { gl } = this;
    this.tex = { sky: texture(gl, open, gl.RGBA8, gl.RGBA), far: texture(gl, far, gl.RGBA8, gl.RGBA) };
  }

  /** What the water mirrors: `paint` draws the pieces upside down, into a picture half as sharp as the stage. */
  reflect(paint: () => void) {
    const { gl } = this, w = Math.max(2, gl.drawingBufferWidth >> 1), h = Math.max(2, gl.drawingBufferHeight >> 1);
    if (this.size[0] !== w || this.size[1] !== h) {
      gl.deleteTexture(this.mirror); gl.deleteRenderbuffer(this.deep);
      this.mirror = sheet(gl, w, h, gl.RGBA8, false); this.size = [w, h];
      this.deep = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.deep); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    }
    this.waves.onto(this.mirror as WebGLTexture, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.deep);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.clearColor(0, 0, 0, 1);
    paint();
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
    this.waves.done(this.mirror as WebGLTexture);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
  }

  frame(o: Look) {
    const { gl, waves } = this, u = this.use(this.progs.water), at = new Float32Array(FEET * 4), stir = new Float32Array(FEET);
    o.feet.slice(0, FEET).forEach((p, i) => { at.set([...p.a, ...p.b], i * 4); stir[i] = p.stir; });
    u.f('uView', o.w, o.h); u.f('uDpr', o.dpr); u.f('uCam', o.f, o.x, o.horizon, o.up); u.f('uEnds', o.top, o.foot); u.f('uPaper', ...o.paper); u.f('uNight', o.night ? 1 : 0); u.f('uThere', o.there); u.f('uT', o.T);
    if (this.progs.water.u.uFeet) gl.uniform4fv(this.progs.water.u.uFeet, at);
    if (this.progs.water.u.uStir) gl.uniform1fv(this.progs.water.u.uStir, stir);
    u.t('uSky', 2, this.tex.sky); u.t('uChop', 3, waves.chop); u.t('uRipple', 4, waves.ripple); u.t('uMirror', 5, this.mirror as WebGLTexture); u.t('uFar', 8, this.tex.far);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    draw(gl, waves.quad);
  }

  /** The ship on the horizon, so far off that it hardly moves. `x`: where its middle is; `tall`: how high it stands, in css pixels. */
  ship(o: Look, x: number, tall: number) {
    const { gl } = this, s = this.use(this.progs.far), roll = Math.sin(o.T * 0.42) * 0.012;
    s.f('uBox', x, o.horizon + tall * 0.035, tall * 0.72, tall); s.f('uView', o.w, o.h); s.f('uRoll', roll); s.f('uNight', o.night ? 1 : 0); s.f('uThere', o.there); s.t('uFar', 8, this.tex.far);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.disable(gl.DEPTH_TEST);
    draw(gl, this.waves.card); gl.disable(gl.BLEND);
  }
}

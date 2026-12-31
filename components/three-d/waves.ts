// The small waves of any water on the site: two maps of slopes, run on to each moment and laid over the big water by its
// own program. Shared by the still water the pieces stand on and by the sea the ship is on.

import { draw, mesh, program, type Mesh, type Program, type Use } from './gl';
import { FULL_VS } from './home-shaders';

/** So many waves of every length go into each of the two maps. */
const MANY = 30, SIDE = 256;
const WAVE_FS = `
uniform vec4 uWave[${MANY}]; uniform float uSide; out vec4 o; // which way and how many to the map's side, how steep, and where it has got to
void main(){
  vec2 uv = gl_FragCoord.xy/uSide, s = vec2(0.); float h = 0.;
  for (int i = 0; i < ${MANY}; i++) { vec4 w = uWave[i]; float f = 6.28319*dot(w.xy, uv)+w.w, k = length(w.xy); s -= w.xy/k*w.z*sin(f); h += w.z/k*cos(f); }
  s *= 1.+clamp(h*5., -.5, .9); // crests are sharper than troughs
  o = vec4(s, h*6., dot(s, s));
}`;

/** How fast a wave this many metres long runs, a little slower than life so the sea stays calm to look at. */
export const pace = (long: number) => Math.sqrt((9.81 * 6.28319) / long) * 0.82;

/** Where every small wave runs, how steep it is and how fast it goes, for a map this many metres wide. */
const spread = (side: number, from: number, to: number, steep: number, seed: number) => {
  let n = seed; const rnd = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  return Array.from({ length: MANY }, (_, i) => {
    const long = from * Math.pow(to / from, (i + rnd()) / MANY), way = 0.62 + (rnd() + rnd() - 1) * 1.9, k = side / long;
    const x = Math.round(Math.cos(way) * k) || 1, y = Math.round(Math.sin(way) * k), real = side / Math.hypot(x, y);
    return { x, y, steep: steep * (0.6 + 0.8 * rnd()), speed: pace(real) * (1 + 0.03 / (real * real)), at: rnd() * 6.283 };
  });
};

/** An empty picture to draw into. */
export function sheet(gl: WebGL2RenderingContext, w: number, h: number, kind: number, round: boolean, mips = true) {
  const t = gl.createTexture() as WebGLTexture;
  gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mips ? 1 + Math.floor(Math.log2(Math.max(w, h))) : 1, kind, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  for (const e of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, e, round ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  const ext = round && gl.getExtension('EXT_texture_filter_anisotropic');
  if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(16, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  return t;
}

export class Waves {
  readonly prog: Program;
  chop!: WebGLTexture; ripple!: WebGLTexture;
  /** The whole stage, and one card. */
  readonly quad: Mesh; readonly card: Mesh;
  private into!: WebGLFramebuffer;
  private small = [spread(47, 9.4, 0.9, 0.036, 11), spread(5.3, 1.06, 0.13, 0.042, 23)];

  constructor(private gl: WebGL2RenderingContext, private use: (p: Program) => Use) {
    this.prog = program(gl, FULL_VS, WAVE_FS);
    this.quad = mesh(gl, [[0, 2, new Float32Array([-1, -1, 3, -1, -1, 3])]], new Uint16Array([0, 1, 2]));
    this.card = mesh(gl, [[0, 2, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])]], new Uint16Array([0, 1, 2, 1, 3, 2]));
  }

  build() {
    const gl = this.gl;
    this.into = gl.createFramebuffer() as WebGLFramebuffer;
    // without it the small waves would come out in steps
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('No room for the waves');
    this.chop = sheet(gl, SIDE, SIDE, gl.RGBA16F, true); this.ripple = sheet(gl, SIDE, SIDE, gl.RGBA16F, true);
  }

  /** Draws into a picture instead of on the stage, and back again. */
  onto(t: WebGLTexture, w: number, h: number) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.into); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, w, h);
  }
  done(t: WebGLTexture) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }

  /** The small waves, run on to this moment. Before anything is on the stage, because this draws elsewhere. */
  run(T: number) {
    const gl = this.gl;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    [this.chop, this.ripple].forEach((t, i) => {
      this.onto(t, SIDE, SIDE);
      const w = this.use(this.prog), list = new Float32Array(MANY * 4);
      this.small[i].forEach((v, n) => list.set([v.x, v.y, v.steep, (v.at - v.speed * T) % 6.28319], n * 4));
      if (this.prog.u.uWave) gl.uniform4fv(this.prog.u.uWave, list);
      w.f('uSide', SIDE); draw(gl, this.quad); this.done(t);
    });
  }
}

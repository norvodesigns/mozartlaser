// A thin layer over WebGL 2. The whole renderer is a few kilobytes because a
// shopper on a phone in a social app has about seven seconds: a general 3D
// library would cost more to download than the bookmark it draws.

export type Uniforms = Record<string, WebGLUniformLocation | null>;
/** A program in hand, ready to be told its numbers, matrices and pictures by name. */
export type Use = { f: (k: string, ...v: number[]) => void; m: (k: string, v: Float32Array) => void; t: (k: string, unit: number, t: WebGLTexture) => void };
export type Program = { p: WebGLProgram; u: Uniforms };

export function program(gl: WebGL2RenderingContext, vs: string, fs: string): Program {
  const p = gl.createProgram() as WebGLProgram;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const s = gl.createShader(type) as WebGLShader;
    gl.shaderSource(s, `#version 300 es\nprecision highp float;\nprecision highp int;\n${src}`);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  return { p, u: {} };
}

/** Reading the link status blocks until the driver is done, so it waits until every program is under way. */
export function finish(gl: WebGL2RenderingContext, prog: Program) {
  if (!gl.getProgramParameter(prog.p, gl.LINK_STATUS)) {
    const logs = (gl.getAttachedShaders(prog.p) ?? []).map((s) => gl.getShaderInfoLog(s)).join('\n');
    throw new Error(`3D program failed: ${gl.getProgramInfoLog(prog.p)}\n${logs}`);
  }
  const n = gl.getProgramParameter(prog.p, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < n; i++) {
    const name = (gl.getActiveUniform(prog.p, i) as WebGLActiveInfo).name.replace('[0]', '');
    prog.u[name] = gl.getUniformLocation(prog.p, name);
  }
}

export type Mesh = { vao: WebGLVertexArrayObject; count: number; buffers: WebGLBuffer[]; instances: number };

/** `attribs`: [location, size, data, divisor?]. */
export function mesh(
  gl: WebGL2RenderingContext,
  attribs: [number, number, Float32Array, number?][],
  index: Uint16Array | Uint32Array,
  instances = 0,
  dynamic = false,
): Mesh {
  const vao = gl.createVertexArray() as WebGLVertexArrayObject;
  gl.bindVertexArray(vao);
  const buffers = attribs.map(([loc, size, data, divisor = 0]) => {
    const b = gl.createBuffer() as WebGLBuffer;
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    if (divisor) gl.vertexAttribDivisor(loc, divisor);
    return b;
  });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  // One index width for every mesh keeps the draw call the same.
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index instanceof Uint32Array ? index : new Uint32Array(index), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { vao, count: index.length, buffers, instances };
}

export function draw(gl: WebGL2RenderingContext, m: Mesh, instances = m.instances) {
  gl.bindVertexArray(m.vao);
  if (m.instances) gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0, instances);
  else gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
}

export function texture(
  gl: WebGL2RenderingContext,
  source: TexImageSource,
  internal: number,
  format: number,
  mips = true,
): WebGLTexture {
  const t = gl.createTexture() as WebGLTexture;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, format, gl.UNSIGNED_BYTE, source);
  finishTexture(gl, mips);
  return t;
}

export function dataTexture(
  gl: WebGL2RenderingContext,
  w: number,
  h: number,
  data: Uint8Array | Float32Array,
  mips = false,
): WebGLTexture {
  const t = gl.createTexture() as WebGLTexture;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  if (data instanceof Float32Array) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.FLOAT, data);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  finishTexture(gl, mips);
  return t;
}

function finishTexture(gl: WebGL2RenderingContext, mips: boolean) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (!mips) return;
  gl.generateMipmap(gl.TEXTURE_2D);
  const ext = gl.getExtension('EXT_texture_filter_anisotropic');
  if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 8);
}

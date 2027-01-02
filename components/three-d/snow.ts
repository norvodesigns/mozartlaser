// Snow that falls in a film. It isn't in the film itself: a video can't carry a thousand specks that each go their own way,
// and it would stand still whenever nobody scrolls. So the page lets it snow, seen through the film's own camera
// (kit/eyes.py in mozartlaser-work says where that is) and lit by what is lit there.

import { draw, mesh, program, type Mesh, type Program, type Use } from './gl';
import type { Box } from './stage-engine';

/** Where the camera is from picture `first` on, at every `step`th: twelve numbers each. */
export type Eyes = { first: number; step: number; m: number[][] };
/** What the snow has to know about a place, in metres. */
export type SnowPlan = {
  /** When it snows, in parts of the film: it begins between the first two and ends between the last two. */
  when: [number, number, number, number];
  /** The lamp: where its flame is, and the colour of its light and of the evening's. */
  flame: [number, number, number]; warm: [number, number, number]; cool: [number, number, number];
  /** The snow lies as high as this, and the trees begin this far back. */
  ground: number; trees: number;
};

const COUNT = 2600;
/** How wide, deep and high the piece of air is that it falls through, always before the camera, and how long a flake takes to sway once. */
const AIR = [11, 11, 9];

const SNOW_VS = `
layout(location=0) in vec4 aRand; layout(location=1) in vec4 aMore;
uniform vec4 uRight, uUp, uDeep; uniform vec3 uMid, uSize, uEye, uFlame, uWarm, uCool; uniform vec2 uView; uniform vec4 uRect; uniform float uDpr, uTime, uAll, uGround, uTrees;
out vec4 vCol; out float vSoft; flat out vec2 vTurn;
void main(){
  // every flake has its own pace, and its own way of swaying; the air drifts a little to one side
  float fall = mix(.55, 1.05, aRand.w*aRand.w), w = mix(.7, 1.9, aMore.x);
  vec3 p = aRand.xyz*uSize+vec3(.16*uTime, .05*uTime, -fall*uTime);
  p = uMid+(fract((p-uMid)/uSize)-.5)*uSize;
  vec3 e = abs(p-uMid)/uSize*2.; float whole = (1.-smoothstep(.9, 1., max(e.x, e.y)))*(1.-smoothstep(.92, 1., e.z)); // where it enters and leaves that piece of air nothing pops up
  p.xy += .11*vec2(sin(uTime*w+aMore.y*6.283), cos(uTime*w*.83+aMore.z*6.283));
  vec4 q = vec4(p, 1.); float far = dot(uDeep, q); vec2 at = vec2(dot(uRight, q), dot(uUp, q))/max(far, .01);
  float r = mix(.0034, .0090, aMore.w*aMore.w), blur = .0105*abs(1./max(far, .2)-1./6.5), px = uRect.w*uDpr, size = sqrt(pow(r/max(far, .2), 2.)+blur*blur*.25)*px, sharp = r/max(far, .2)*px;
  float a = clamp(sharp*sharp/(size*size), .05, 1.)*min(1., sharp/.55)*smoothstep(1.1, 2., far)*whole;
  a *= smoothstep(uGround, uGround+.35, p.z)*(1.-smoothstep(uTrees, uTrees+4., p.y));
  // behind the post, or behind the lit glass, it isn't seen
  vec2 d = p.xy-uEye.xy; float k = clamp(-dot(uEye.xy-uFlame.xy, d)/max(dot(d, d), 1e-4), 0., 1.); float z = mix(uEye.z, p.z, k), off = length(uEye.xy+d*k-uFlame.xy), wide = abs(z-uFlame.z-.02) < .36 ? .24 : .055;
  a *= k < .999 && off < wide ? 0. : 1.;
  vec3 to = p-uFlame; float near = 1./(.35+dot(to, to)); vec3 c = uCool+uWarm*min(near*3.2, 1.35);
  vCol = vec4(min(c, 1.), a*uAll); vSoft = clamp(1.6/max(size, .8), .12, .9); float t = aMore.y*6.283+uTime*(aMore.z-.5)*1.6; vTurn = vec2(cos(t), sin(t))*mix(1., .74, aMore.x);
  gl_PointSize = a*uAll > .004 ? max(2.*size+1.5, 2.) : 0.;
  vec2 s = vec2(uRect.x+uRect.z*.5+at.x*uRect.w, uRect.y+uRect.w*.5-at.y*uRect.w)/uView; gl_Position = far < .5 || a*uAll <= .004 ? vec4(2., 2., 0., 1.) : vec4(s.x*2.-1., 1.-s.y*2., 0., 1.);
}`;
const SNOW_FS = `
in vec4 vCol; in float vSoft; flat in vec2 vTurn; out vec4 o;
void main(){ vec2 p = gl_PointCoord*2.-1.; p = vec2(p.x*vTurn.x-p.y*vTurn.y, (p.x*vTurn.y+p.y*vTurn.x)*1.22); float d = length(p); o = vec4(vCol.rgb, vCol.a*(1.-smoothstep(1.-vSoft, 1., d))); }`;

export class Snow {
  readonly prog: Program;
  private flakes: Mesh; private time = 40;
  constructor(private gl: WebGL2RenderingContext, private plan: SnowPlan, private eyes: Eyes) {
    this.prog = program(gl, SNOW_VS, SNOW_FS);
    // the same snow on every visit, so that the pictures drawn ahead of time are of it
    let seed = 7;
    const next = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const a = new Float32Array(COUNT * 4).map(next), b = new Float32Array(COUNT * 4).map(next);
    this.flakes = mesh(gl, [[0, 4, a], [1, 4, b]], new Uint16Array([0]));
  }

  /** `x`: the film's picture on screen; `n`: how many it has; `rect`: where on the stage that lies. */
  fall(use: (p: Program) => Use, view: { w: number; h: number; dpr: number }, rect: Box, x: number, n: number, dt: number, all: number) {
    const { gl, plan, eyes } = this, t = x / (n - 1), [a, b, c, d] = plan.when, s = (e0: number, e1: number) => { const k = Math.min(1, Math.max(0, (t - e0) / (e1 - e0))); return k * k * (3 - 2 * k); };
    const much = all * s(a, b) * (1 - s(c, d));
    this.time += Math.min(dt, 0.1);
    if (much < 0.004) return;
    const i = Math.min(eyes.m.length - 1.001, Math.max(0, (x - eyes.first) / eyes.step)), j = Math.floor(i), k = i - j, m = eyes.m[j].map((v, q) => v + (eyes.m[j + 1][q] - v) * k);
    // the camera's place is where all three are nought; what lies straight ahead is the last of them
    const eye = solve(m), g = Math.hypot(m[8], m[9], m[10]), mid = [0, 1, 2].map((q) => eye[q] + (m[8 + q] / g) * 4.6);
    const u = use(this.prog);
    u.f('uRight', m[0], m[1], m[2], m[3]); u.f('uUp', m[4], m[5], m[6], m[7]); u.f('uDeep', m[8], m[9], m[10], m[11]);
    u.f('uMid', mid[0], mid[1], mid[2]); u.f('uSize', AIR[0], AIR[1], AIR[2]); u.f('uEye', eye[0], eye[1], eye[2]); u.f('uFlame', ...plan.flame); u.f('uWarm', ...plan.warm); u.f('uCool', ...plan.cool);
    u.f('uView', view.w, view.h); u.f('uDpr', view.dpr); u.f('uRect', rect.x, rect.y, rect.w, rect.h); u.f('uTime', this.time); u.f('uAll', much); u.f('uGround', plan.ground); u.f('uTrees', plan.trees);
    gl.bindVertexArray(this.flakes.vao); gl.drawArrays(gl.POINTS, 0, COUNT); gl.bindVertexArray(null);
  }
}

/** The place at which three planes meet. */
function solve(m: number[]): [number, number, number] {
  const det = (a: number[], b: number[], c: number[]) => a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  const r = [0, 4, 8].map((i) => [m[i], m[i + 1], m[i + 2], -m[i + 3]]), d = det(r[0], r[1], r[2]), put = (q: number) => r.map((v) => [0, 1, 2].map((k) => (k === q ? v[3] : v[k])));
  return [0, 1, 2].map((q) => { const [a, b, c] = put(q); return det(a, b, c) / d; }) as [number, number, number];
}

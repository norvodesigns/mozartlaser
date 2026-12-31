// Lamps for the worlds that have a night in them: each comes on in its own time, and out of focus it is a disc of light.

import { mesh, type Mesh } from './gl';
import type { V3 } from './math';

/** Where it is and how large, its colour, and when it comes on (0..1). */
export type Lamp = [at: V3, size: number, colour: V3, when: number];
export const lampMesh = (gl: WebGL2RenderingContext, list: Lamp[]): Mesh => mesh(gl, [
  [0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])], [1, 4, new Float32Array(list.flatMap(([p, r]) => [...p, r])), 1], [2, 4, new Float32Array(list.flatMap(([, , c, when]) => [...c, when])), 1],
], new Uint16Array([0, 1, 2, 1, 3, 2]), list.length);

export const LAMP_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aLook; // place and size; colour, and when it comes on
uniform mat4 uP, uM; uniform float uMirror, uOn, uWide, uFine, uTime; out vec2 vV; flat out vec4 vLook;
void main(){
  vec3 p = aAt.xyz; p.y *= uMirror; vec4 e = uM*vec4(p, 1.); float far = max(-e.z, 1.), on = smoothstep(aLook.a*.82, aLook.a*.82+.06, uOn), own = fract(aLook.a*37.7);
  float size = max(aAt.w, far*uFine)*(.8+.2*on)+far*uWide*(.55+.45*own), dim = 1./(1.+uWide*uWide*2600.);
  vV = aV; vLook = vec4(aLook.rgb*on*mix(1., .30+.7*dim, step(.0005, uWide))*(.94+.06*sin(uTime*3.+own*60.)), uWide > .0005 ? smoothstep(.0005, .02, uWide) : 0.);
  e.xyz *= (far-min(3., far*.1))/far; e.xy += aV*size; gl_Position = on > .002 ? uP*e : vec4(2., 2., 2., 1.);
}`;
export const LAMP_FS = `
in vec2 vV; flat in vec4 vLook; uniform float uFade; out vec4 o;
void main(){
  float r = length(vV), star = pow(clamp(1.-r, 0., 1.), 2.6)*1.6+smoothstep(.26, .10, r), disc = smoothstep(1., .90, r)*(.55+.35*smoothstep(.5, .95, r));
  float a = mix(star, disc, vLook.a); o = vec4(vLook.rgb*a*uFade, 0.);
}`;

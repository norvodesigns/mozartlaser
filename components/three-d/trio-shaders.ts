// What the graphics chip runs for the page of the three plaques: the openings in the wood, the night sky, and the moon.

import { COMMON } from './kit-shaders';

/** An opening in a plaque: only here is there anything to see of what lies behind it. */
export const HOLE_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP, uM; uniform vec2 uHalf;
void main(){ gl_Position = uP*(uM*vec4(aXY*uHalf, 0., 1.)); gl_Position.z = gl_Position.w; }`;
export const HOLE_FS = 'out vec4 o; void main(){ o = vec4(0.); }';

const PX = 'vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr);';

/** The sky, with thin cloud that the moon shines on. The stars stand still while the plaques go past them. */
export const NIGHT_FS = `${COMMON}
uniform sampler2D uNoise; uniform vec2 uView; uniform float uDpr, uTime; uniform vec3 uCam, uMoon, uTop, uFoot; uniform mat3 uTurn;
out vec4 o;
void main(){
  ${PX}
  vec3 ray = normalize(vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)), d = normalize(uTurn*ray);
  vec3 c = mix(uFoot, uTop, smoothstep(-.05, .85, d.y));
  vec2 q = (px-uMoon.xy)/uMoon.z; float r = length(q-vec2(.3, 0.)), near = exp(-max(r-.7, 0.)*.62);
  vec2 g = ray.xy*64., id = floor(g); float h = hash(id); vec2 at = fract(g)-.5-(vec2(hash(id+3.1), hash(id+7.7))-.5)*.7;
  float star = step(.74, h)*smoothstep(.10*h, 0., length(at))*(h-.70)*3.*(.75+.25*sin(uTime*(1.+2.*h)+h*40.));
  c += vec3(.80, .88, 1.)*star*smoothstep(1., 1.12, length(q))*(1.-.8*near);
  vec2 k = px/uView.y*vec2(1., 1.7)+vec2(uTime*.0035, 0.); float n = texture(uNoise, k*.62).r*.55+texture(uNoise, k*1.35+vec2(uTime*.002, .3)).g*.30+texture(uNoise, k*3.1).b*.15, w = smoothstep(.46, .74, n);
  c = mix(c, uFoot*.62+vec3(.40, .47, .62)*(.06+.60*near*near), w*.62);
  o = vec4(toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255., 1.);
}`;

/** The moon and the light round it: a real one, so the edge of its night is round, where the engraving has it straight. Its picture runs from -.36 to 1.02 of its radius across, as much of it as the engraving shows. */
export const MOON_FS = `${COMMON}
uniform sampler2D uDisc; uniform vec2 uView; uniform float uDpr, uMuch, uHalo, uReach; uniform vec3 uMoon; // where on the stage, and its radius
out vec4 o;
void main(){
  ${PX}
  vec2 q = (px-uMoon.xy)/uMoon.z, t = vec2((q.x+.36)/1.38, (q.y+1.02)/2.04); float r = length(q-vec2(.34, 0.)), l = 0.;
  if (t.x > 0. && t.x < 1. && t.y > 0. && t.y < 1.) l = texture(uDisc, t).r;
  float far = max(r-.72, 0.), h = uHalo*(.22*exp(-far*3.2)+.17*exp(-far*.80))*smoothstep(uReach, uReach*.45, r), side = q.x+.31*sqrt(max(1.-q.y*q.y, 0.)), on = smoothstep(-.01, .14, side)*smoothstep(.988, .972, length(q))*uMuch;
  // where the moon itself is dark there is only the sky to see: its light covers what is behind it by as much as it is bright
  vec3 c = toSrgb(l*1.12*smoothstep(-.02, .26, side)*vec3(1.06, 1.0, .90)); float cover = smoothstep(0., .46, c.g)*on;
  o = vec4(c*on+vec3(.56, .68, .96)*h*(1.-cover), cover);
}`;

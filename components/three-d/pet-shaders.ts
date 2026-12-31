// What the graphics chip runs for the animal plaque's page: the engraving itself, whose animal breathes, looks about and pricks up
// its ears without ever leaving the wood, and the light of one whole day in the room, until a door opens.

import { COMMON, LIGHT } from './kit-shaders';

/**
 * Laid over the plaque's face, and lit as that is: the same wood, with the animal burnt into it where it is now. Places are parts of
 * the face's width and height, y down; angles are radians. Where nothing moves it draws nothing.
 */
export const ALIVE_FS = `${COMMON}${LIGHT}
in vec2 vXY, vUv; in vec3 vPos; uniform mat4 uM; uniform float uReal; uniform sampler2D uFace, uBare; uniform vec4 uHead, uLook; uniform vec3 uEars; out vec4 o; // head: turned, bowed, tilted, sunk; look: across, down, lids shut, brows up; ears: left, right, breath
const vec2 A = vec2(1., 1.29), EL = vec2(.424, .341), ER = vec2(.603, .334);
float q2(vec2 v){ return dot(v, v); }
vec2 spin(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(v.x*c-v.y*s, v.x*s+v.y*c); }
/** How far what is at this place has gone from it. */
vec2 gone(vec2 q){
  float w = smoothstep(.70, .46, q.y+.16*abs(q.x-.52)), z = sqrt(max(1.-q2((q-vec2(.515, .355))/vec2(.36, .24)), 0.))*.17+exp(-q2((q-vec2(.53, .415))/vec2(.115, .078)))*.10; vec2 d = vec2(0.);
  // the ears, each about its root
  float l = smoothstep(.36, .24, q.x)*smoothstep(.56, .42, q.y), r = smoothstep(.69, .80, q.x)*smoothstep(.56, .42, q.y); vec2 a = (q-vec2(.315, .250))*A, b = (q-vec2(.730, .240))*A; d += (spin(a, uEars.x)-a)/A*l+(spin(b, -uEars.y)-b)/A*r;
  // the head on its neck
  vec3 x = vec3((q-vec2(.52, .56))*A, z+.02), y = x; y.x = x.x*cos(uHead.x)+x.z*sin(uHead.x); y.z = x.z*cos(uHead.x)-x.x*sin(uHead.x); y.y = x.y*cos(uHead.y)+(y.z-.09)*sin(uHead.y); y.xy = spin(y.xy, uHead.z); d += (y.xy-x.xy)/A*w; d.y += uHead.w*w;
  // eyes and brows, and its breath
  d += uLook.xy*(exp(-q2((q-EL)/vec2(.026, .017)))+exp(-q2((q-ER)/vec2(.026, .017)))); d.y -= uLook.w*.011*(exp(-q2((q-vec2(.420, .300))/vec2(.070, .026)))+exp(-q2((q-vec2(.610, .292))/vec2(.070, .026))));
  vec2 c = q-vec2(.47, .76); d += c*vec2(.030, .020)*uEars.z*exp(-q2(c/vec2(.36, .20)));
  return d*smoothstep(.905, .86, q.y)*smoothstep(.02, .10, q.x)*smoothstep(.98, .93, q.x);
}
/** The lids come down: the fur over the eye is drawn over it. */
vec3 lid(vec2 q, vec2 c, float k){
  float x = (q.x-c.x)/.044; if (abs(x) >= 1. || k <= 0.) return vec3(q, 0.); float h = .021*sqrt(1.-x*x), top = c.y-h, edge = mix(top, c.y+h*.75, k), from = top-.034;
  float line = exp(-pow((q.y-edge)/.0034, 2.))*smoothstep(.05, .5, k)*(1.-x*x); if (q.y > from && q.y < edge) q.y = from+(q.y-from)*(top-from)/(edge-from); return vec3(q, line);
}
/** How deep the wood is burnt there: how much of its light is left, and what that does to its colour. */
const vec3 BROWN = vec3(.57, 1.33, 2.3); const vec3 LUM = vec3(.3, .6, .1);
float burnt(vec2 q){ return max(dot(texture(uFace, q).rgb, LUM), .01)/max(dot(texture(uBare, q).rgb, LUM), .01); }
void main(){
  vec2 q = vUv; for (int i = 0; i < 6; i++) q = vUv-gone(q); vec3 l = lid(q, EL, uLook.z), r = lid(l.xy, ER, uLook.z); q = r.xy; float line = max(l.z, r.z);
  if (dot(q-vUv, q-vUv) < 1e-10 && line < .003) discard;
  float L = burnt(q)*(1.-.32*line); vec3 alb = texture(uBare, vUv).rgb*pow(vec3(L), BROWN); // the wood there, burnt as deep as it is where this comes from
  alb = mix(alb, texture(uFace, q).rgb/max(texture(uBare, q).rgb, .004)*texture(uBare, vUv).rgb*(1.-.32*line), .5);
  vec3 c = toSrgb(film(shade(alb, normalize(mat3(uM)*vec3(0., 0., 1.)), vPos, .46, .35))); o = vec4(mix(c, toSrgb(alb), uReal), smoothstep(0., .0016, max(length(q-vUv), line*.02)));
}`;

/**
 * The light in the room, half of it, so that it can brighten too: what comes from everywhere, the window's own on the wall, a
 * car going by outside, and the light from the hall with somebody standing in it.
 */
export const DAY_FS = `${COMMON}
uniform sampler2D uNoise; uniform vec2 uView; uniform float uDpr, uTime, uUnit; uniform vec3 uAll, uSunCol, uDoorCol; uniform vec4 uPane, uDoor; uniform vec2 uCar; uniform vec2 uMid; out vec4 o;
float box(vec2 p, vec2 b, float s){ vec2 q = abs(p)-b; return smoothstep(s, -s, max(q.x, q.y)); }
float cap(vec2 p, vec2 a, vec2 b, float r){ vec2 q = p-a, e = b-a; return length(q-e*clamp(dot(q, e)/dot(e, e), 0., 1.))-r; }
float join(float a, float b){ float h = max(.045-abs(a-b), 0.)/.045; return min(a, b)-h*h*.045*.25; }
/** The window, thrown on the wall: two panes wide and three high. */
float pane(vec2 p, float lean, float wide, float s){ p.x += p.y*lean; p.y -= p.x*.06; p /= wide; vec2 q = vec2(fract(p.x+.5)-.5, fract(p.y*1.35)-.5); q.x = abs(p.x) < .5 ? abs(abs(p.x)-.25)-.235 : 1.; float y = abs(p.y) < 1.11 ? abs(fract(p.y*1.35+.5)-.5)-.468 : 1.; y = abs(p.y*1.35) < 1.5 ? abs(fract(p.y*1.35+.5)-.5) : 1.; return smoothstep(s, -s, q.x)*(y < .9 ? smoothstep(.5, .5-s*1.6-.02, y) : 0.); }
void main(){
  vec2 p = (vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr)-uMid)/uUnit; vec3 l = uAll;
  float leaves = smoothstep(.34, .60, texture(uNoise, p*vec2(.42, .36)+vec2(sin(uTime*.4)*.012, sin(uTime*.31)*.010)+uPane.xy*.2, 1.5).g);
  l += uSunCol*pane(p-uPane.xy, uPane.z, uPane.w, .035)*mix(.55, 1., leaves);
  if (uCar.y > 0.) l += vec3(.62, .62, .56)*uCar.y*pane(p-vec2(uCar.x, -.12), .55, .62, .10);
  if (uDoor.x > 0.) {
    float edge = mix(.72, -1.5, uDoor.x), x = p.x+p.y*.16, d = smoothstep(edge-.02-.10*uDoor.x, edge+.03+.10*uDoor.x, x);
    vec2 q = (p-uDoor.yz)/uDoor.w; q.x += q.y*.05; float who = length((q-vec2(.0, -.60))*vec2(1.22, 1.))-.108; // somebody in a coat, the keys still in the hand
    who = join(who, cap(q, vec2(0., -.52), vec2(0., -.44), .046)); who = join(who, cap(q, vec2(-.110, -.355), vec2(.110, -.355), .066)); who = join(who, cap(q, vec2(0., -.33), vec2(0., .0), .150)); who = join(who, cap(q, vec2(-.060, .14), vec2(.060, .14), .125));
    who = join(who, cap(q, vec2(.170, -.33), vec2(.205, -.04), .046)); who = join(who, cap(q, vec2(.205, -.04), vec2(.190, .13), .036)); who = join(who, cap(q, vec2(-.165, -.33), vec2(-.265, -.13), .046)); who = join(who, cap(q, vec2(-.265, -.13), vec2(-.375, -.235), .034));
    who = join(who, min(cap(q, vec2(-.060, .2), vec2(-.074, 1.6), .062), cap(q, vec2(.060, .2), vec2(.096, 1.6), .062)));
    float swing = .20*sin(uTime*5.); vec2 k = q-vec2(-.388, -.205); k = vec2(k.x*cos(swing)-k.y*sin(swing), k.x*sin(swing)+k.y*cos(swing)); float keys = min(abs(length(k-vec2(0., .022))-.020)-.0045, min(cap(k, vec2(-.006, .046), vec2(-.022, .125), .0085), cap(k, vec2(.006, .046), vec2(.018, .118), .0085))); who = min(who, keys);
    float s = .018+.022*uDoor.x; l += uDoorCol*d*(1.-.80*smoothstep(s, -s, who))*mix(1., .72, smoothstep(.0, 1.6, length(p-vec2(.9, .2))));
  }
  o = vec4(clamp(l*.5+(hash(gl_FragCoord.xy)-.5)/255., 0., 1.), 1.);
}`;

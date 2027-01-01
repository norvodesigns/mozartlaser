// What the graphics chip runs for the pieces on the homepage and the water they stand in. Inches, as in the Blender scene
// this is taken from (web-3d/studio/scenes/home.py in mozartlaser-work): x to the right, y away from you, z up, water at 0.
// Every face is a picture of itself in that scene's light, and so are the water and the sky. What is worked out here is
// where they are, how the light on them changes as they turn, and what the water mirrors.

import { LOOKS } from './film-shaders';

/** How many pieces make rings on the water. */
export const FEET = 5;

export const WATER_FS = `${LOOKS}
uniform vec3 uEye, uRight, uUp, uAhead, uCam; uniform float uT; uniform vec4 uFeet[${FEET}]; uniform float uStir[${FEET}];
uniform sampler2D uPlate, uMirror; uniform highp sampler2D uChop, uRipple; out vec4 o;
// the picture of the water and the sky was taken from here, this wide for its height, with the horizon here
const vec3 FROM = vec3(0., -40., 3.4); const float LONG = 58./36., WIDE = 2.7, LEVEL = .6;
vec2 pic(vec2 v){ return vec2(.5+LONG*v.x/WIDE, LEVEL-LONG*v.y); }
// round a foot the water stands in rings, and they run outwards. How steep they are, and how near the foot is
vec2 rings(vec2 p, out float near){
  vec2 s = vec2(0.); near = 99.;
  for (int i = 0; i < ${FEET}; i++) {
    vec4 e = uFeet[i]; vec2 ab = e.zw-e.xy, q = p-e.xy-ab*clamp(dot(p-e.xy, ab)/max(dot(ab, ab), 1e-3), 0., 1.); float d = length(q)+1e-3; near = min(near, d);
    s += q/d*uStir[i]*(cos(d*2.6-uT*2.3)*exp(-d*.20)+.6*cos(d*4.7-uT*3.4+1.)*exp(-d*.42))*smoothstep(0., .5, d);
  }
  return s;
}
void main(){
  vec2 p = here(); float y = (p.y-uRect.y)/uRect.w; vec3 d = uAhead+uRight*(p.x-uCam.y)/uCam.x-uUp*(p.y-uCam.z)/uCam.x, l;
  if (d.z >= 0.) l = look(toLin(texture(uPlate, pic(d.xz/max(d.y, .05))).rgb), y);
  else {
    float k = uEye.z/-d.z; vec3 P = uEye+d*k, q = P-FROM, V = normalize(-d); vec2 uv = pic(q.xz/max(q.y, 1.));
    vec2 w = P.xy*.115+vec2(uT*.035, 0.); vec4 a = texture(uChop, w/47.*2.2+vec2(uT*.0012, uT*.0021)), b = texture(uRipple, vec2(w.x*.731+w.y*.682, w.y*.731-w.x*.682)/5.3);
    float near, calm = mix(1., .55, smoothstep(60., 400., k)); vec2 sl = (a.xy*.26+vec2(b.x*.731-b.y*.682, b.y*.731+b.x*.682)*.24)*calm+rings(P.xy, near);
    // the waves in the picture stand still, so it is pulled about by those that run
    l = look(toLin(texture(uPlate, uv+vec2(-sl.x, sl.y)*vec2(.055, .035)*min(1., 24./k)).rgb), y);
    // where a piece is mirrored, it takes the place of the sky in the water
    vec2 s = (p+vec2(-sl.x*.4, sl.y*1.1)*uCam.x*min(.16, near/k*.42+.006))/uView; vec4 g = textureLod(uMirror, vec2(s.x, 1.-s.y), .3+1.6*clamp(near/22., 0., 1.));
    float F = .02+.98*pow(1.-clamp(dot(normalize(vec3(-sl.x*.5, -sl.y*.5, 1.)), V), 0., 1.), 5.);
    vec3 m = F*.84*toLin(g.rgb/max(g.a, .01))+(uNight > .5 ? vec3(.010, .0045, .002) : vec3(.040, .027, .016)); l = mix(l, m, g.a*.97); // and the sand under it lies in its shadow
    l *= 1.-.45*exp(-near*near*9.); // dark where a foot stands in it
  }
  o = shown(l, p, 1.);
}`;

export const PIECE_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor;
uniform mat4 uVP, uM; uniform float uFlip; out vec3 vAt, vNor, vL, vLn;
void main(){ vL = aPos; vLn = aNor; vec4 p = uM*vec4(aPos, 1.); vAt = p.xyz; vNor = mat3(uM)*aNor; if (uFlip > .5) p.z = -p.z; gl_Position = uVP*p; }`;

export const PIECE_FS = `${LOOKS}
in vec3 vAt, vNor, vL, vLn;
uniform sampler2D uAtlas; uniform vec4 uCell; uniform vec2 uSize; uniform float uBlur, uChar, uFlip;
out vec4 o;
// The evening sun from the left, a little behind you, and the sky. A face was pictured standing square to you, and that counts as one
const vec3 SUN = vec3(-.9254, -.3368, .1736); const float SKY = .34;
float lit(vec3 n){ return (SKY*(.8+.5*n.z)+max(dot(n, SUN), 0.))/(SKY*.8+.3368); }
// how Blender shows light on a screen (Khronos PBR Neutral): wood keeps its own colour, and only the brightest light rolls off
vec3 neutral(vec3 c){ float x = min(c.r, min(c.g, c.b)); c -= x < .08 ? x-6.25*x*x : .04; float p = max(c.r, max(c.g, c.b)); if (p < .76) return c; float n = 1.-.0576/(p-.52); c *= n/p; return mix(vec3(n), c, 1./(.15*(p-n)+1.)); }
void main(){
  if (vAt.z < 0.) discard; // under water
  vec2 p = here(), uv = vec2(vL.x/uSize.x+.5, .5-vL.y/uSize.y); float y = (p.y-uRect.y)/uRect.w; vec3 n = normalize(vNor), l;
  if (vLn.z > .5) l = texture(uAtlas, uCell.xy+uv*uCell.zw, uBlur).rgb*lit(n);
  else { // the edge is the same wood, scorched where the laser cut it
    vec2 e = clamp(uv, .02, .98); l = textureLod(uAtlas, uCell.xy+e*uCell.zw, 2.5).rgb; l = mix(l, vec3(.030, .017, .010), uChar)*lit(n)*(.82+.18*sin(vL.z*38.+sin(vL.y*3.+vL.x*3.)*2.));
    if (vLn.z < -.1 && vLn.z > -.9) l *= .6; // the slope in under a cutting board
  }
  l = neutral(l*1.41421); if (uNight > .5) l = woodAt(l);
  if (uFlip > .5) { o = vec4(toSrgb(l), 1.); return; }
  o = shown(l, p, 1.);
}`;

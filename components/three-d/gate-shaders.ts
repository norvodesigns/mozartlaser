// What the graphics chip runs for the Golden Gate plaque's page: the sky, the water and the fog under the bridge, and the bridge
// itself. Lengths are metres: x runs along the bridge to the city, y up from the water, z out to the ocean.

import { COMMON } from './kit-shaders';

const AIR = `${COMMON}
uniform sampler2D uNoise;
uniform vec4 uFog;       // how high it lies, how far it swells above and below that, how thick it is, and how soft on top
uniform vec3 uEye, uSun, uSunCol, uLow, uMid, uHigh, uLit, uDim;
uniform float uTime;
float top(vec2 p, float near){
  vec2 q = p+vec2(.25, 1.)*uTime*-5.;
  float a = textureLod(uNoise, q/2900., 0.).r, b = textureLod(uNoise, q/1150.+a*.12+vec2(uTime*.0006, 0.), near).g, c = textureLod(uNoise, q/420.-vec2(0., uTime*.0035), near+.5).b;
  return uFog.x+uFog.y*2.*(a*.52+b*.33+c*.15-.52);
}
float rough(vec2 p, float near){
  vec2 q = p+vec2(.25, 1.)*uTime*-5.; float b = textureLod(uNoise, q/1150.+vec2(uTime*.0006, 0.), near).g; return uFog.x+uFog.y*2.*(textureLod(uNoise, q/2900., 0.).r*.52+b*.33+.075-.52);
}
vec3 glow(vec3 d){ float m = max(dot(d, uSun), 0.); return uSunCol*(.16*pow(m, 5.)+.34*pow(m, 28.)+.7*pow(m, 220.)); }
// How much of what lies \`far\` off comes through the fog, and what the fog adds of its own light.
vec4 fog(vec3 rd, float far, int n, float jit){
  float hi = uFog.x+uFog.y*1.1+uFog.w, t0 = 0., t1 = far;
  if (uEye.y > hi) { if (rd.y > -1e-4) return vec4(0., 0., 0., 1.); t0 = (hi-uEye.y)/rd.y; } else if (rd.y > 1e-4) t1 = min(t1, (hi-uEye.y)/rd.y);
  if (rd.y < -1e-4) t1 = min(t1, -uEye.y/rd.y);
  t1 = min(t1, t0+9000.);
  if (t1 <= t0) return vec4(0., 0., 0., 1.);
  vec3 sum = vec3(0.); float tr = 1., was = t0; vec3 g = glow(rd);
  for (int i = 0; i < n; i++) {
    float k = (float(i)+jit)/float(n), t = t0+(t1-t0)*k*k*(.35+.65*k); vec3 p = uEye+rd*t; float near = clamp(log2(t/700.), 0., 5.);
    float h = top(p.xz, near), d = smoothstep(0., uFog.w, h-p.y)*uFog.z, step_ = t-was; was = t;
    if (d <= 0.) continue;
    float a = 1.-exp(-d*step_), deep = max(h-p.y, 0.), side = rough(p.xz+uSun.xz*90., near);
    float lit = clamp(.55+(h-side)/46., 0., 1.)*exp(-deep/42.);
    vec3 c = mix(uDim, uLit, lit)+g*(.35+.65*exp(-deep/60.));
    c = mix(c, uLow*.92+g*.5, 1.-exp(-t/9000.));
    sum += c*a*tr; tr *= 1.-a; if (tr < .01) break;
  }
  // what is left of the way after the last step
  float h = top((uEye+rd*t1).xz, 3.), y = uEye.y+rd.y*(was+t1)*.5, d = smoothstep(0., uFog.w, h-y)*uFog.z; float a = 1.-exp(-d*max(t1-was, 0.));
  sum += (mix(uDim, uLit, .25)+g*.35)*a*tr; tr *= 1.-a;
  return vec4(sum, tr);
}
vec3 sky(vec3 d){
  float e = max(d.y, 0.);
  vec3 c = mix(uLow, uMid, smoothstep(0., .20, e)); c = mix(c, uHigh, smoothstep(.12, .62, e));
  // thin high cloud, lit from below on the sun's side
  vec2 q = d.xz/(e+.10); float w = texture(uNoise, q*vec2(.045, .13)+uTime*.0007).r*.6+texture(uNoise, q*vec2(.13, .41)).g*.4;
  float m = max(dot(d, uSun), 0.); w = smoothstep(.50, .86, w)*smoothstep(.02, .16, e)*(1.-smoothstep(.45, .85, e));
  c = mix(c, mix(uMid*1.15, uSunCol*.62, .22+.78*pow(m, 3.)), w*.62);
  // the hills across the bay
  float a = atan(d.z, d.x), r = .010+.016*texture(uNoise, vec2(a*.35, .37)).r+.010*texture(uNoise, vec2(a*1.1, .11)).g;
  c += glow(d)+uSunCol*7.*smoothstep(.99962, .99975, dot(d, uSun));
  return mix(c, mix(uLow*.62, uDim, .45)+glow(d)*.45, smoothstep(r+.0012, r-.0012, d.y));
}
float dither(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); }
vec3 out_(vec3 c){ c = c/(1.+max(c-.55, 0.)*.72); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
`;

export const AIR_FS = `${AIR}
uniform vec2 uView; uniform float uDpr; uniform vec3 uCam; uniform mat3 uTurn;
out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr);
  vec3 d = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)), c;
  float far = 60000.;
  if (d.y < -.0004) {
    far = -uEye.y/d.y; vec2 p = uEye.xz+d.xz*far; float l = clamp(log2(far/260.), 0., 7.);
    vec2 n = (textureLod(uNoise, p/210.+uTime*vec2(.004, .010), l).ba+textureLod(uNoise, p/61.-uTime*vec2(.012, .004), l+.8).ba-1.)*.36/(1.+far/2600.);
    vec3 N = normalize(vec3(n.x, 1., n.y)), r = reflect(d, N); r.y = abs(r.y); float f = .03+.97*pow(1.-max(dot(-d, N), 0.), 5.);
    vec3 s = mix(uLow, uMid, smoothstep(0., .3, r.y)); s = mix(s, uHigh, smoothstep(.2, .7, r.y));
    c = mix(vec3(.012, .035, .048)+uMid*.05, s, min(f, .85))+uSunCol*(1.6*pow(max(dot(r, uSun), 0.), 320.)+.16*pow(max(dot(r, uSun), 0.), 22.));
    c = mix(c, uLow+glow(d)*.6, 1.-exp(-far/15000.));
  } else c = sky(d);
  vec4 F = fog(d, far, 12, dither());
  o = vec4(out_(c*F.a+F.rgb), 1.);
}`;

export const STEEL_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
uniform mat4 uP, uM; out vec3 vPos, vNor; out vec4 vCol;
void main(){ vPos = aPos; vNor = aNor; vCol = aCol; gl_Position = uP*(uM*vec4(aPos, 1.)); }`;
/** Kinds: 0 painted steel, 1 the open lattice under the road, 2 road, 3 ground, 4 the city, 5 concrete. The lattice is drawn on its own: what can be seen through costs more. */
const steel = (open: boolean) => `${AIR}
in vec3 vPos, vNor; in vec4 vCol; out vec4 o;
void main(){
  vec3 N = normalize(vNor), d = vPos-uEye; float far = length(d); d /= far; if (dot(N, d) > 0. && vCol.a < 2.5) N = -N;
  vec3 alb = vCol.rgb; float a = 1., k = vCol.a, px = max(fwidth(vPos.x)+fwidth(vPos.y), 1e-3);
  ${!open ? '' : `{
    // the truss: uprights every 7.6 m, a diagonal in each bay, and a rail above and below
    float u = fract(vPos.x/7.62), y = clamp((vPos.y-65.4)/7.6, 0., 1.), odd = mod(floor(vPos.x/7.62), 2.), w = px/7.62*.7;
    float up = 1.-smoothstep(.05, .05+w+.01, min(u, 1.-u)), di = 1.-smoothstep(.05, .05+w+.01, abs((odd > .5 ? u : 1.-u)-y)*.72), ra = 1.-smoothstep(.09, .09+w+.01, min(y, 1.-y));
    a = max(max(up, di), ra); a = mix(a, .52, smoothstep(.12, .5, w));
    if (a < .02) discard;
  }`}
  if (k > 1.5 && k < 2.5) { float z = abs(vPos.z); alb = mix(vec3(.055, .055, .06), vec3(.40, .38, .34), (1.-smoothstep(.10, .10+px, abs(z-3.1)))*step(.45, fract(vPos.x/12.))*.5+(1.-smoothstep(.12, .12+px, abs(z-9.3)))*.5); }
  if (k > 2.5 && k < 3.5) {
    float s = texture(uNoise, vPos.xz/52.).g, t = texture(uNoise, vPos.xz/13.).b, l = 1./(1.+far/500.);
    alb = mix(vec3(.030, .042, .026), vec3(.17, .125, .070), smoothstep(.42, .74, s*.6+t*.4)); N = normalize(N+vec3(s-.5, 0., t-.5)*1.5*l);
  }
  float win = 0.;
  if (k > 3.5 && k < 4.5) { vec2 q = vec2((vPos.x+vPos.z)/9., vPos.y/7.5); win = step(.66, hash(floor(q)))*(1.-smoothstep(.2, .7, px/9.)); }
  if (k < .5 && N.y < .5) alb *= .86+.14*step(.32, fract(dot(vPos.xz, vec2(.62)))); // the ribs of the towers
  float sun = max(dot(N, uSun), 0.), under = max(-N.y, 0.);
  vec3 c = alb*(uSunCol*sun*1.05+mix(uLit*.36, mix(uMid, uHigh, .4)*1.0, N.y*.5+.5)+uLow*.10)+alb*uDim*under*.3;
  c += uSunCol*.10*pow(max(dot(d, uSun), 0.), 6.)*pow(1.-abs(dot(N, d)), 3.);
  c += win*vec3(1., .62, .28)*.30;
  c = mix(c, uLow+glow(d)*.7, 1.-exp(-far/13000.));
  vec4 F = fog(d, far, 7, dither());
  o = vec4(out_(c*F.a+F.rgb), a);
}`;
export const STEEL_FS = steel(false), LATTICE_FS = steel(true);

export const WIRE_FS = `${AIR}
in vec3 vPos, vAt; in float vAlpha, vSide; uniform vec3 uTint; out vec4 o;
void main(){
  vec3 d = vAt-uEye; float far = length(d); d /= far;
  vec3 c = uTint*(uSunCol*(.30+.35*max(vSide, 0.))+uMid*.55+uLit*.15); c = mix(c, uLow+glow(d)*.7, 1.-exp(-far/13000.));
  vec4 F = fog(d, far, 6, dither());
  o = vec4(out_(c*F.a+F.rgb), vAlpha*(1.-smoothstep(.55, 1., abs(vSide)))*smoothstep(.0, .25, F.a+.05));
}`;

// Fog in the room: over the shelf at the foot of the piece, and up behind it until there is no room any more.
export const VEIL_FS = `${COMMON}
uniform sampler2D uNoise; uniform vec2 uView, uLevel, uShift; uniform float uDpr, uTime, uMuch, uBig; uniform vec3 uCol, uCol2, uSides; // uSides: the photograph's sides, and how far the fog keeps to them
out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr), q = (px-uShift)/uBig;
  float a = texture(uNoise, q*vec2(.45, .8)+vec2(uTime*.010, uTime*.003)).r, b = texture(uNoise, q*vec2(1., 1.9)+vec2(uTime*.021, -uTime*.006)+a*.30).g, c = textureLod(uNoise, q*2.6+vec2(uTime*.034, uTime*.004)+b*.24, 1.5).b;
  float n = a*.56+b*.34+c*.10, y = (px.y-uLevel.x)/uLevel.y;                // nought where it begins, one where it is thick
  float d = clamp(y*1.25+(n-.5)*2.4, 0., 1.); d = d*d*(3.-2.*d);
  d *= mix(1., smoothstep(uSides.x-.5, uSides.x+.5, px.x)*smoothstep(uSides.y+.5, uSides.y-.5, px.x), uSides.z);
  o = vec4(toSrgb(mix(uCol2, uCol, smoothstep(.22, .72, n))), d*uMuch);
}`;

// What the graphics chip runs for the Catalina plaque's page: the sky over the island as the evening goes, the still water with
// everything in it a second time, the town, the boats, and the lights. Lengths are metres, as in bay-build.

import { COMMON } from './kit-shaders';

const AIR = `${COMMON}
uniform sampler2D uNoise;
uniform vec3 uEye, uLow, uMid, uHigh, uGlow, uMoon;  // the sky from its foot up, the afterglow behind the hills, and where the moon is
uniform float uTime, uNight, uMoonUp;
const vec3 WEST = vec3(-.86, .05, -.51);
vec3 heaven(vec3 d){
  float e = max(d.y, 0.), w = max(dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(WEST.x, 0., WEST.z))), 0.);
  vec3 c = mix(uLow, uMid, smoothstep(0., .26, e)); c = mix(c, uHigh, smoothstep(.14, .75, e));
  c += uGlow*(.30*pow(w, 2.)+.9*pow(w, 9.))*exp(-e*5.5);
  float m = max(dot(d, uMoon), 0.); c += uMoonUp*vec3(.50, .58, .78)*(.05*pow(m, 14.)+.16*pow(m, 160.));
  return c;
}
vec3 far_(vec3 c, vec3 d, float far){ return mix(c, heaven(vec3(d.x, .01, d.z)), 1.-exp(-far/5200.)); }
vec3 out_(vec3 c){ c = c/(1.+max(c-.55, 0.)*.72); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
`;

export const SEA_FS = `${AIR}
uniform sampler2D uPool; uniform vec2 uView; uniform float uDpr; uniform vec3 uCam; uniform mat3 uTurn;
out vec4 o;
vec3 sky(vec3 d){
  vec3 c = heaven(d); float e = max(d.y, 0.);
  // long thin clouds, warm on the side where the sun went
  vec2 q = d.xz/(e+.16); float w = texture(uNoise, q*vec2(.035, .15)+uTime*.0006).r*.62+texture(uNoise, q*vec2(.11, .43)-uTime*.0004).g*.38;
  float west = max(dot(d, WEST), 0.); w = smoothstep(.52, .84, w)*smoothstep(.03, .16, e)*(1.-smoothstep(.40, .80, e));
  c = mix(c, uMid*.8+uGlow*(.25+1.1*west), w*(.55-.25*uNight));
  // stars, and the moon
  vec2 s = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1., 1.)))*150., f = fract(s)-.5; float h = hash(floor(s)), r = length(f-(vec2(hash(floor(s)+7.), hash(floor(s)+13.))-.5)*.6);
  c += step(.955, h)*smoothstep(.13, .02, r)*uNight*uNight*(.15+.85*pow(fract(h*77.), 3.))*smoothstep(.03, .25, e)*(1.-w)*vec3(.9, .95, 1.)*(.75+.25*sin(uTime*2.+h*400.));
  float m = dot(d, uMoon), R = .99965; if (m > .9985 && uMoonUp > 0.) {
    vec3 a = normalize(cross(uMoon, vec3(0., 1., 0.))), b = cross(a, uMoon); vec2 u = vec2(dot(d, a), dot(d, b))/sqrt(1.-R*R);
    float sea_ = smoothstep(.42, .70, texture(uNoise, u*.11+.37).g*.7+texture(uNoise, u*.3+.1).b*.3); c = mix(c, vec3(1.25, 1.16, .98)*(1.-.34*sea_)*(1.-.12*dot(u, u)), smoothstep(R-.000022, R+.000022, m)*smoothstep(-.004, .008, d.y)*uMoonUp);
  }
  return c;
}
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr);
  vec3 d = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)), c;
  if (d.y < -.0006) {
    float far = -uEye.y/d.y; vec2 p = uEye.xz+d.xz*far; float l = log2(max(far, 1.)/26.);
    // ripples, in three sizes, each going quiet where it would only be a flicker
    vec2 a = textureLod(uNoise, p/46.+uTime*vec2(.011, .016), clamp(l-1., 0., 6.)).ba, b = textureLod(uNoise, p/13.-uTime*vec2(.021, .012), clamp(l+.8, 0., 7.)).ba, e = textureLod(uNoise, p.yx/4.1+uTime*vec2(.05, .03), clamp(l+2.4, 0., 8.)).ba;
    float gust = smoothstep(.35, .75, textureLod(uNoise, p/420.+uTime*.0015, clamp(l-4., 0., 5.)).r);
    vec2 n = ((a-.5)*.50+(b-.5)*.34+(e-.5)*.26)*(.10+.15*gust);
    vec3 N = normalize(vec3(n.x, 1., n.y)), r = reflect(d, N); r.y = abs(r.y); float f = .03+.97*pow(1.-max(dot(-d, N), 0.), 5.);
    // what stands over the water, a second time in it, pulled long by the ripples
    vec2 u = gl_FragCoord.xy/(uView*uDpr), w = vec2(n.x*.10, n.y*.55)*uCam.x/uView.y*min(1., 60./far+.35); vec4 s = vec4(0.);
    for (int i = 0; i < 5; i++) { float k = float(i)/4.; s += textureLod(uPool, u+w*(k*1.5-.2)+vec2(0., (k-.5)*.012), 0.)*(i == 2 ? .3 : .175); }
    vec3 up = heaven(r), under = vec3(.010, .040, .050)*(uMid*2.+.25)+uLow*.012;
    float m = max(dot(r, uMoon), 0.); up += uMoonUp*vec3(1., .93, .78)*(1.5*pow(m, 900.)+.30*pow(m, 90.));
    c = mix(under, mix(up, toLin(s.rgb/max(s.a, .02)), clamp(s.a, 0., 1.)), clamp(f*1.05+.05, 0., .94));
    // the glow of lamps lies on the water longer than anything dark does
    c = mix(c, heaven(vec3(d.x, .008, d.z)), 1.-exp(-far/9000.));
  } else c = sky(d);
  o = vec4(out_(c), 1.);
}`;

export const LAND_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
uniform mat4 uP, uM; uniform float uMirror; out vec3 vPos, vNor; out vec4 vCol; flat out float vOwn;
void main(){ vPos = aPos; vNor = aNor; vCol = aCol; vOwn = 0.; vec3 p = aPos; p.y *= uMirror; gl_Position = uP*(uM*vec4(p, 1.)); }`;
export const BOAT_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aOne; // where it lies, which way, how large
uniform mat4 uP, uM; uniform float uMirror, uTime; out vec3 vPos, vNor; out vec4 vCol; flat out float vOwn;
void main(){
  float k = aOne.x*.7+aOne.y*1.3, t = aOne.z+.05*sin(uTime*.21+k), c = cos(t), s = sin(t), roll = .035*sin(uTime*.9+k*2.), pitch = .012*sin(uTime*.7+k);
  mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c)*mat3(1., pitch, 0., -pitch, 1., roll, 0., -roll, 1.);
  vPos = R*(aPos*aOne.w)+vec3(aOne.x, .07*sin(uTime*.8+k), aOne.y); vNor = R*aNor; vCol = aCol; vOwn = fract(k*.317+.3);
  vec3 p = vPos; p.y *= uMirror; gl_Position = uP*(uM*vec4(p, 1.));
}`;
/** Kinds: 0 anything, 1 ground, 2 the wall of a house, 3 tiles, 4 the casino's wall, 5 a boat, 6 its windows, 7 leaves. */
export const LAND_FS = `${AIR}
in vec3 vPos, vNor; in vec4 vCol; flat in float vOwn; uniform float uMirror; uniform vec3 uHall; out vec4 o;
void main(){
  if (vPos.y < 0.) discard;
  vec3 N = normalize(vNor), d = vPos-uEye; float far = length(d), k = vCol.a; d /= far; if (dot(N, d) > 0. && (k < .5 || k > 4.5)) N = -N;
  vec3 alb = vCol.rgb; float px = max(far*.0016, .01), lit = 0., soft = 0.;
  if (k > .5 && k < 1.5) {
    float a = texture(uNoise, vPos.xz/90.).g, b = texture(uNoise, vPos.xz/21.).b, c = textureLod(uNoise, vPos.xz/5.5, clamp(log2(far/40.), 0., 6.)).a;
    float bush = smoothstep(.50, .62, a*.35+b*.40+c*.25+.05*N.y); alb = mix(mix(vec3(.088, .080, .050), vec3(.058, .058, .038), b), vec3(.022, .034, .022), bush);
    N = normalize(N+vec3(b-.5, 0., c-.5)*1.1*exp(-far/700.)); soft = exp(-vPos.y/7.)*.5;
  }
  if (k > 1.5 && k < 2.5 && abs(N.y) < .5) {
    vec2 t = normalize(vec2(-N.z, N.x)), q = vec2(dot(vPos.xz, t)/2.5, vPos.y/3.); vec2 f = abs(fract(q)-.5); float w = px/2.5;
    float pane = (1.-smoothstep(.20, .20+w+.02, f.x))*(1.-smoothstep(.24, .24+w+.02, f.y)), who = hash(floor(q)+floor(vPos.xz*.04)); alb = mix(alb, vec3(.04, .045, .06), pane*.85); lit = pane*smoothstep(who, who+.05, uNight*.62)*(.5+.6*fract(who*9.)); soft = exp(-vPos.y/5.)*.7;
  }
  if (k > 2.5 && k < 3.5) alb *= .82+.18*step(.4, fract(dot(vPos.xz, vec2(.9, .7))))*exp(-far/200.);
  if (k > 3.5 && k < 4.5) {
    vec2 h = vPos.xz-uHall.xz; float r = length(h), n = 28., a = atan(h.y, h.x)/6.2831853*n, x = (fract(a)-.5)*6.2831853*r/n, w = px*1.2;
    // tall arches with columns between them, a ledge half way, and light in the hall behind
    float y = vPos.y, foot = 3.2, spring = 12.6, wide = 2.35, arch = y < spring ? abs(x)-wide : length(vec2(x, y-spring))-wide; arch = max(arch, foot-y);
    if (r < 28. && y < 20.6 && y > 1.9) {
      float in_ = 1.-smoothstep(-w, w, arch), ledge = 1.-smoothstep(.22, .22+w, abs(y-7.4)), bar = 1.-smoothstep(.07, .07+w, abs(x))*1.;
      alb = mix(alb, vec3(.05, .05, .055), in_*(1.-.8*ledge)); lit = in_*(1.-.80*ledge)*(1.-.45*bar)*(.70+.65*smoothstep(spring+2., foot, y))*1.35*smoothstep(.10, .42, uNight);
      soft = .30*exp(-abs(y-18.5)/2.)+.10+.10*smoothstep(6., 2., y);
    } else if (r < 8.) { float v = 1.-smoothstep(.5, .6, abs(fract(atan(h.y, h.x)/6.2831853*8.)-.5)*1.3); lit = v*step(33.2, y)*step(y, 36.2)*smoothstep(.15, .5, uNight)*1.2; soft = .4; } else soft = .6;
  }
  if (k > 4.5 && k < 5.5) { float y = vPos.y; alb = mix(alb, vOwn < .3 ? vec3(.05, .09, .20) : vOwn < .5 ? vec3(.28, .05, .04) : vOwn < .62 ? vec3(.04, .16, .15) : alb, step(y, vOwn < .2 ? 1.25 : .42)); }
  if (k > 5.5 && k < 6.5) lit = step(.45, vOwn)*smoothstep(vOwn*.8, vOwn*.8+.1, uNight)*.75;
  if (k > 6.5) {
    // leaves: ragged at the edge, darker inside
    vec2 q = abs(N.y) > .62 ? vPos.xz : abs(N.x) > abs(N.z) ? vPos.zy : vPos.xy; float l = log2(far*.12), a = textureLod(uNoise, q/19., clamp(l-1., 0., 6.)).b, b = textureLod(uNoise, q/9.+.3, clamp(l+.6, 0., 6.)).a, e = textureLod(uNoise, q/3.7, clamp(l+1.8, 0., 7.)).a, face_ = abs(dot(N, d));
    if (k < 7.5 && a*.3+b*.4+e*.3 > .34+face_*.9) discard;
    if (k < 7.5) { alb *= .30+1.9*smoothstep(.25, .85, b*.6+e*.4)*(.5+a); N = normalize(N+vec3(b-.5, .10+e-.5, a-.5)*1.7); }
  }
  float west = max(dot(N, normalize(WEST+vec3(0., .25, 0.))), 0.), moon = max(dot(N, uMoon), 0.)*uMoonUp;
  vec3 c = alb*(mix(uLow*.42+uGlow*.05, mix(uMid, uHigh, .35)*1.15, N.y*.5+.5)+uGlow*.46*west+vec3(.20, .25, .36)*moon);
  c += (alb*soft*1.5*smoothstep(.15, .6, uNight)+lit)*vec3(1., .56, .22);
  o = vec4(out_(far_(c, d, far)), 1.);
}`;

export const ROPE_FS = `${AIR}
in vec3 vPos, vAt; in float vAlpha, vSide; out vec4 o;
void main(){ o = vec4(out_(uMid*.55+uLow*.1), vAlpha*.8*(1.-smoothstep(.55, 1., abs(vSide)))); }`;

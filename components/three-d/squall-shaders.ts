// What the graphics chip runs for the ship board: a kitchen table on a stormy evening, the storm outside, and a sea that is the
// board's own wood, risen into waves. Inches; the top of the board lies at height nought, its grain runs away from you.

import { BOARD } from './board-side';
import { COMMON } from './kit-shaders';

const TALL = BOARD.thick.toFixed(3), num = (v: number) => v.toFixed(3); // how high the top of the board is over the table, and its side

const AIR = `${COMMON}
uniform sampler2D uNoise; uniform float uTime, uGold, uFlash, uOut, uReach, uAmp; uniform vec3 uFrom; uniform vec4 uPots[8]; uniform int uMany; uniform vec3 uBoard; // half its width and height, and its corners
// uGold: from the storm to the evening after it. uOut: from the kitchen out to sea.
const vec3 WICK = vec3(-5.35, ${num(3.2 - BOARD.thick)}, -8.7), SUN = vec3(-.32, .085, -.943);
const vec3 PANE = vec3(-.50, .72, -.48), LAMP = vec3(.36, .84, .40); // towards the window, towards the lamp over the table
vec3 out_(vec3 c){ c = c/(1.+max(c-.60, 0.)*.62); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
vec3 sky(vec3 d){
  float up = max(d.y, 0.); vec2 q = d.xz/(up+.16); float n = textureLod(uNoise, q*.045+vec2(uTime*.0022, 0.), 0.).r*.62+textureLod(uNoise, q*.13+vec2(uTime*.004, .3), 0.).g*.38, m = smoothstep(.28, .78, n);
  float gap = exp(-up*9.)*(.55+.45*smoothstep(.9, -.5, d.x+.45)), shaft = textureLod(uNoise, vec2(d.x*1.7+up*.35, .12), 0.).g;
  vec3 a = mix(vec3(.030, .040, .056), vec3(.150, .180, .215), m)*(1.-.35*smoothstep(.1, .7, up)); a = mix(a, vec3(.46, .40, .32)*(.55+.6*shaft), gap*.86); a += vec3(.50, .58, .80)*uFlash*(.18+m*m*.9)*exp(-pow((d.x-.35)*1.5, 2.));
  float s = max(dot(normalize(d), SUN), 0.), side = pow(s, 5.); vec3 b = mix(mix(vec3(1.10, .56, .24), vec3(.62, .40, .36), smoothstep(.02, .22, up)), vec3(.17, .23, .37), smoothstep(.16, .70, up)); b *= .66+.44*side;
  b = mix(b, mix(vec3(.26, .20, .25), vec3(1.25, .62, .30), side*.8+.1), m*.62*smoothstep(.02, .16, up)); b += vec3(1.5, .78, .30)*pow(s, 60.)*.55+vec3(2.6, 1.9, 1.1)*smoothstep(.99955, .99985, s);
  return mix(a, b, uGold);
}
/** The same without its clouds, for what only shines in it. */
vec3 glow(vec3 d){ float up = abs(d.y); return mix(mix(vec3(.085, .105, .13), vec3(.36, .33, .28), exp(-up*9.)*.8), mix(vec3(1.0, .54, .28), vec3(.20, .25, .36), smoothstep(.04, .55, up))*(.66+.44*pow(max(dot(d, SUN), 0.), 5.)), uGold); }
/** What the window lets in, where it falls on the table: its panes, and the rain running down them. */
float pane(vec3 p){
  vec2 q = p.xz-PANE.xz*(p.y/PANE.y); q.x += q.y*.34; vec2 u = q-vec2(1.6, .6); float w = .30, f = smoothstep(w, -w, rr(u, vec2(6.6, 8.6), .1))*mix(1., smoothstep(.06, .66, abs(u.x))*smoothstep(.06, .66, abs(abs(u.y)-2.9)), 1.-.45*uGold);
  float run = textureLod(uNoise, vec2(q.x*.23, q.y*.022-uTime*.030), 0.).a*.6+textureLod(uNoise, vec2(q.x*.11+.4, q.y*.03-uTime*.017), 0.).b*.4; return f*mix(.52+.95*smoothstep(.34, .72, run), 1., uGold);
}
/** How much of the window's light and of the lamp's is kept off by what stands about (each thing x, z, thick, high; minus the height if it lies on the board), and how close it is. */
vec3 kept(vec3 p, bool far){
  vec3 s = vec3(1., 1., 0.); const vec2 A = vec2(.7214, .6925), B = vec2(-.6690, -.7433); // away from the one light, and from the other
  for (int i = 0; i < uMany; i++) {
    vec4 c = uPots[i]; bool on = c.w < 0.; vec2 d = p.xz-c.xy; float top = on ? -c.w : c.w-${TALL}, foot = on ? 0. : -${TALL}, r = dot(d, d), reach_ = c.z+(top-foot)*1.4+.8; if (r > reach_*reach_ || p.y > top || on && p.y < -.02) continue;
    float up = top-p.y; vec2 k = vec2(dot(d, A), abs(dot(d, vec2(-A.y, A.x)))), m = vec2(dot(d, B), abs(dot(d, vec2(-B.y, B.x)))); float t = .10+.13*max(k.x, 0.), u = .10+.13*max(m.x, 0.), l = up*.963+c.z*.5, n = up*.641+c.z*.5;
    s.x *= 1.-.78*smoothstep(c.z+t, c.z-t, k.y)*smoothstep(-c.z, 0., k.x)*smoothstep(l+t*2., l-t, k.x); s.y *= 1.-.78*smoothstep(c.z+u, c.z-u, m.y)*smoothstep(-c.z, 0., m.x)*smoothstep(n+u*2., n-u, m.x);
    if (far && on == (p.y > -.2)) s.z = max(s.z, .74*exp(-max(sqrt(r)-c.z, 0.)/.36));
  }
  return s;
}
/** In the kitchen: the window, the lamp and the candle. */
vec3 indoors(vec3 alb, vec3 N, vec3 V, vec3 p, float gloss, float sharp, float self){
  vec3 by = kept(p, self > .5); float a = by.x, b = by.y, near = by.z;
  vec3 K = mix(vec3(.34, .43, .56)+vec3(.55, .62, .80)*uFlash, vec3(1.45, .92, .47), uGold)*pane(p)*a, M = mix(vec3(.60, .44, .27), vec3(.26, .22, .17), uGold)*b, H = mix(vec3(.150, .150, .165), vec3(.34, .30, .27), uGold), G = mix(vec3(.105, .080, .062), vec3(.24, .18, .125), uGold);
  vec3 to = WICK-p; float d2 = dot(to, to); to = normalize(to); vec3 F = vec3(1.7, .82, .30)*(9.5/(9.+d2))*(.95+.05*sin(uTime*7.3)*sin(uTime*3.1)); F *= mix(1., .62, uGold);
  vec3 c = alb*(mix(G, H, N.y*.5+.5)*(1.-near*.85)+K*max(dot(N, normalize(PANE)), 0.)+M*max(dot(N, normalize(LAMP)), 0.)+F*max(dot(N, to), 0.)*(1.-near*.5));
  vec3 R = reflect(-V, N); c += gloss*(K*pow(max(dot(R, normalize(PANE)), 0.), sharp)+M*pow(max(dot(R, normalize(LAMP)), 0.), sharp)+F*pow(max(dot(R, to), 0.), sharp)*1.6+(.03+.35*pow(1.-max(dot(N, V), 0.), 5.))*H);
  return c;
}
/** The drawing keeps its strength when it is seen from further off than it was photographed. */
vec3 wood(vec3 a){ float l = dot(a, vec3(.3, .6, .1)); return a*mix(.42, 1.0, smoothstep(.10, .52, l)); }
/** Out at sea. */
vec3 outside(vec3 alb, vec3 N, vec3 V, float gloss){
  vec3 L = normalize(mix(vec3(-.80, .34, .20), vec3(-.46, .40, -.52), uGold)), K = mix(vec3(1.35, 1.02, .68), vec3(2.0, 1.16, .54), uGold), H = mix(vec3(.185, .225, .29), vec3(.52, .42, .42), uGold)+vec3(.40, .46, .62)*uFlash, G = mix(vec3(.05, .045, .05), vec3(.26, .16, .11), uGold), R = reflect(-V, N);
  return alb*(mix(G, H, N.y*.5+.5)+K*max(dot(N, L), 0.))+gloss*((.05+.55*pow(1.-max(dot(N, V), 0.), 4.))*glow(R)+K*pow(max(dot(R, mix(L, SUN, uGold)), 0.), 26.)*.55);
}
vec3 haze(vec3 c, vec3 p){ vec3 d = p-uFrom; float far = length(d), f = (1.-exp(-pow(max(far-13., 0.)/80., 1.5)))*uOut; if (f < .012) return c; return mix(c, sky(normalize(vec3(d.x, max(d.y, 0.)+.004*far, d.z))), f); }
`;

/** The table, the kitchen behind it, and in its place the sky. */
export const ROOM_FS = `${AIR}
uniform vec2 uView; uniform float uDpr; uniform vec3 uCam; uniform mat3 uTurn; out vec4 o;
vec3 kitchen(vec3 d){
  vec2 h = uFrom.xy+d.xy*((-44.-uFrom.z)/min(d.z, -.02)); vec3 wall = mix(vec3(.060, .046, .038), vec3(.20, .145, .10), uGold)*(.7+.3*smoothstep(30., 0., h.y)); wall += vec3(.30, .14, .05)*exp(-dot(h-vec2(-6., 4.), h-vec2(-6., 4.))/220.)*.35;
  vec2 u = h-vec2(5., 19.); float e = rr(u, vec2(13., 15.), .3), in_ = smoothstep(.8, -.8, e), bar = min(abs(u.x), abs(abs(u.y)-5.)); vec3 g = sky(normalize(vec3(d.x, max(h.y-6., 0.)*.02+.02, -1.)))*mix(1.25, 1.1, uGold);
  float run = texture(uNoise, vec2(u.x*.06, u.y*.012+uTime*.045)).b; g *= mix(.72+.6*run, 1., uGold); vec3 frame = mix(vec3(.12, .10, .09), vec3(.34, .24, .16), uGold);
  wall = mix(wall, frame, smoothstep(.7, -.7, rr(u, vec2(14.4, 16.4), .3))); wall = mix(wall, g, in_); wall = mix(wall, frame*.7, in_*smoothstep(1., .3, bar)); return wall+g*.12*exp(-max(e, 0.)*.12)*(1.-in_);
}
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 d = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)), c = vec3(0.);
  if (uOut < 1.) {
    float t = d.y < -.0005 ? (-${TALL}-uFrom.y)/d.y : 1e4; vec3 p = uFrom+d*t; float on = d.y < -.0005 ? smoothstep(-31.4, -30.8, p.z) : 0.; c = kitchen(d);
    if (on > 0.) {
      vec2 q = p.xz; float foot = t/uCam.x, b = q.y/4.6, i = floor(b), e = abs(fract(b)-.5); q.x += i*9.1; float g = texture(uNoise, vec2(q.x*.014, q.y*.19+i*.37)).b*.55+texture(uNoise, vec2(q.x*.024, q.y*.52+i*.21)).a*.45;
      vec3 alb = mix(vec3(.040, .021, .013), vec3(.170, .094, .052), smoothstep(.22, .80, g))*(.82+.34*hash(vec2(i, 5.))); alb *= 1.-.55*smoothstep(.5-.012-foot*.5, .5-.002, e);
      float r = rr(p.xz, uBoard.xy+uReach, uBoard.z+uReach), dark = 1.; { vec2 a = p.xz+normalize(PANE).xz/normalize(PANE).y*${TALL}, z = p.xz+normalize(LAMP).xz/normalize(LAMP).y*${TALL}; dark = mix(1., .50, smoothstep(.22, -.22, rr(a, uBoard.xy+uReach, uBoard.z+uReach))*.5+smoothstep(.18, -.18, rr(z, uBoard.xy+uReach, uBoard.z+uReach))*.5); dark *= 1.-.78*exp(-max(r+.10, 0.)/.20); }
      vec3 N = normalize(vec3((texture(uNoise, q*vec2(.05, .6)).a-.5)*.05, 1., 0.)); c = mix(c, indoors(alb, N, -d, p, .34, 22., 1.)*dark*mix(1., .55, smoothstep(6., 26., length(p.xz-vec2(0., -1.)))*(1.-uGold)), on);
    }
  }
  if (uOut > 0.) c = mix(c, sky(d), uOut);
  o = vec4(out_(c), 1.);
}`;

// Four long waves with steep crests. The wood is laid out flat, and every point of it goes round as a point of water does.
const SWELL = `
uniform vec4 uWave[4]; uniform float uPhase[4]; uniform vec2 uCalm; // which way, how short, how high; and where the ship lies, for the water is quieter there
float rises(vec2 q){ return uAmp*smoothstep(0., 4., -rr(q, uBoard.xy+uReach, uBoard.z+uReach))*(1.-.45*exp(-dot(q-uCalm, q-uCalm)/20.)); }
void swell(vec2 q, float a, out vec3 p, out vec3 n, out float fold){
  p = vec3(q.x, 0., q.y); n = vec3(0., 1., 0.); fold = 0.; if (a <= 0.) return;
  for (int i = 0; i < 4; i++) { vec4 w = uWave[i]; float f = w.z*dot(w.xy, q)-uPhase[i], c = cos(f), s = sin(f), h = w.w*a; p += vec3(w.x*h*.92*c, h*s, w.y*h*.92*c); n -= vec3(w.x*w.z*h*c, .92*w.z*h*s, w.y*w.z*h*c); fold += w.z*h*s; }
  n = normalize(n);
}`;
export const SEA_VS = `${COMMON}
layout(location=0) in vec2 aAt; uniform mat4 uP, uM; uniform float uReach, uAmp; uniform vec3 uBoard; uniform vec2 uShift; ${SWELL}
out vec2 vQ; out vec3 vPos, vNor; out vec2 vRise;
void main(){ vec2 q = aAt+uShift; vec2 lim = uBoard.xy+uReach+.03; q = clamp(q, -lim, lim); vec3 p, n; float f, a = rises(q); swell(q, a, p, n, f); vNor = n; vRise = vec2(a, f); vQ = q; vPos = p; gl_Position = uP*(uM*vec4(p, 1.)); }`;
/** The wood: the board's own picture where the board is, and the same wood on and on around it. */
export const SEA_FS = `${AIR}
in vec2 vQ, vRise; in vec3 vPos, vNor; uniform vec2 uCalm; uniform sampler2D uFace, uBare; uniform float uUp, uHull; uniform vec2 uRun; out vec4 o;
/** From the line on which the ship lies, stern to bow. */
float keel(vec2 q){ vec2 a = vec2(-2.4, -3.4), b = vec2(3.1, 2.6), p = q-uCalm-vec2(0., 1.); return length(p-a-(b-a)*clamp(dot(p-a, b-a)/dot(b-a, b-a), 0., 1.)); }
void main(){
  float d = rr(vQ, uBoard.xy+uReach, uBoard.z+uReach), a = clamp(.5-d/max(fwidth(d), 1e-5), 0., 1.); if (a < .004) discard;
  vec3 N = normalize(vNor), V = normalize(uFrom-vPos); float much = vRise.x, fold = vRise.y;
  vec2 uv = vQ/(2.*uBoard.xy)+.5, w = uv+uRun; w = 1.-abs(1.-mod(w, 2.)); w = mix(w, .035+.93*w, smoothstep(0., 2., uReach)); vec3 alb = texture(uBare, w).rgb; float far = length(vPos-uFrom);
  if (uUp < 1. && max(abs(uv.x-.5), abs(uv.y-.5)) < .5) alb = mix(texture(uFace, uv).rgb, alb, uUp);
  float g = 0.;
  if (much > 0.) {
    // carved: the marks of the gouge across the slopes, and the rings that show wherever a cut goes through the grain
    vec2 n = texture(uNoise, vQ*vec2(.055, .16)+uRun*.7).bg-.5; float n1 = n.x+.5, near = 1./(1.+far*far*.0011); N = normalize(N+vec3(n.y*.55, 0., n.x*.62)*min(much, 1.)*near);
    float ring = (vPos.y*2.3+texture(uNoise, vQ*.021).r*3.4), line = abs(fract(ring)-.5)*2.; g = smoothstep(.55, 1., line)*min(much, 1.)*near; alb *= mix(vec3(1.), vec3(.60, .47, .38), g*.62);
    float top = smoothstep(.34, .80, fold+(n1-.5)*.55)*min(much, 1.); alb = mix(alb, vec3(.92, .74, .50), top*.62); alb *= mix(1., .34+.66*smoothstep(-1.0, 1.1, vPos.y/max(much, .4)+.15), min(much, 1.));
  }
  if (uHull > 0. && dot(vQ-uCalm, vQ-uCalm) < 210.) { vec2 l = mix(vec2(.80, -.20), vec2(.46, .52)/.70, uGold); float dark = 0.; for (int i = 0; i < 4; i++) { float t = .5+2.6*float(i); dark = max(dark, (.62-.07*float(i))*smoothstep(1.7+.12*t, .4-.02*t, keel(vQ-l*t))); } alb *= 1.-uHull*max(dark*mix(.55, 1., uGold), .80*exp(-max(keel(vQ)-1.15, 0.)/.55)); }
  vec3 c = vec3(0.); if (uOut < 1.) c = indoors(wood(alb), N, V, vPos, .16, 30., 1.); if (uOut > 0.) c = mix(c, haze(outside(alb*.92, N, V, .30+.25*uGold), vPos), uOut);
  o = vec4(out_(c), a);
}`;

/** The sawn edge of the board, which runs out with it. */
export const SIDE_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uP, uM; uniform float uReach; out vec3 vPos, vNor;
void main(){ vec2 n = normalize(aNor.xz); vec3 p = aPos+vec3(n.x, 0., n.y)*uReach; vPos = p; vNor = aNor; gl_Position = uP*(uM*vec4(p, 1.)); }`;
export const SIDE_FS = `${AIR}
in vec3 vPos, vNor; out vec4 o;
void main(){ float g = noise(vec2((vPos.x+vPos.z)*1.1, vPos.y*9.))*.6+noise(vec2((vPos.x+vPos.z)*7., vPos.y*30.))*.4; vec3 alb = mix(vec3(.30, .145, .060), vec3(.52, .29, .135), g), c = indoors(alb, normalize(vNor), normalize(uFrom-vPos), vPos, .10, 20., 1.); c *= vNor.y < -.3 ? .34+.42*smoothstep(-${TALL}, -${num(BOARD.lip)}, vPos.y) : 1.; o = vec4(out_(mix(c, outside(alb, normalize(vNor), normalize(uFrom-vPos), .1), uOut)), 1.); }`;

/**
 * The engraved ship. It lies in the wood as the picture it is, and stands up on the line where the water meets it; and as it
 * does, every point of it goes out to where it is on a real ship (the homepage's model, made on this same engraving).
 */
const PLACE = `
uniform mat4 uP, uM, uIn; uniform mat3 uInch; uniform float uRound, uFoot, uK; // how far it has come round; where the water is on the board; inches to a metre
vec3 stands(vec2 px, float z){ vec3 h = uInch*vec3(px, 1.); vec2 b = h.xy/h.z; vec3 f = uInch*vec3(600., 1445., 1.); float x0 = f.x/f.z; vec3 flat_ = vec3(b.x, uFoot-b.y, 0.), real = vec3(x0+(px.x-600.)/3900.*z*uK, (6.-(px.y-1265.)/3900.*z)*uK, -(z-128.)*uK); return mix(flat_, real, uRound); }`;
export const SHIP_VS = `
layout(location=0) in vec2 aAt; uniform highp sampler2D uRelief; uniform vec4 uOn; uniform vec2 uSheet; uniform vec3 uDeep; uniform float uTime, uBlow; ${PLACE}
out vec2 vUv, vPx; out vec3 vPos;
void main(){
  vec4 r = texelFetch(uRelief, ivec2(aAt), 0); float z = uDeep.x+uDeep.y*(floor(r.r*255.+.5)*16.+floor(r.g*15.9375+.5))/4095.; vec2 at = aAt*uDeep.z, px = (at-uOn.zw)/uOn.xy; vec3 p = stands(px, z);
  p += vec3(.86, .10, .30)*r.b*uBlow*uRound*uK*(.34*sin(uTime*.9+p.y*.3)+.12*sin(uTime*2.6-p.y*1.8+p.z*1.5));
  vec4 q = uIn*vec4(p, 1.); vPos = q.xyz; vUv = at/uSheet; vPx = px; gl_Position = uP*(uM*q);
}`;
const PLANK = `
in vec2 vUv, vPx; in vec3 vPos; uniform sampler2D uFace, uBare; uniform mat3 uInch; uniform float uWet; uniform mat4 uIn;
vec2 where_(){ vec3 h = uInch*vec3(vPx, 1.); return h.xy/h.z/(2.*uBoard.xy)+.5; }`;
export const SHIP_FS = `${AIR}${PLANK}
uniform sampler2D uCut; out vec4 o;
void main(){
  float v = texture(uCut, vUv).r, a = toSrgb(vec3(v)).r; float cover_ = smoothstep(.10, .20, a); if (cover_ < .5) discard; float lit = clamp((a-.25)/.75, 0., 1.); vec2 uv = where_(); if (min(uv.x, uv.y) < .004 || max(uv.x, uv.y) > .996) discard;
  vec3 alb = texture(uFace, uv).rgb, N = normalize(mat3(uIn)*vec3(0., 0., 1.)), V = normalize(uFrom-vPos), c = vec3(0.);
  if (uOut < 1.) c = indoors(wood(alb), N, V, vPos, .16, 30., 1.);
  if (uOut > 0.) { vec3 K = mix(vec3(1.20, .98, .74), vec3(1.75, 1.08, .56), uGold), H = mix(vec3(.24, .27, .32), vec3(.30, .24, .24), uGold)+vec3(.34, .40, .55)*uFlash; vec3 w = alb*(H+K*lit*lit*1.05); w *= 1.-.40*smoothstep(.9, .0, vPos.y)*uWet; c = mix(c, haze(w, vPos), uOut); }
  o = vec4(out_(c), 1.);
}`;
/** Its ropes and flags, which are nothing but lines: they stand between the masts, and one sees past them. */
export const ROPE_VS = `
layout(location=0) in vec2 aXY; uniform vec2 uRopes; ${PLACE}
out vec2 vUv, vPx; out vec3 vPos;
void main(){ vec2 px = (aXY*.5+.5)*vec2(1130., 1400.)-vec2(5., 0.); vec3 p = stands(px, uRopes.x*px.x+uRopes.y); vec4 q = uIn*vec4(p, 1.); vPos = q.xyz; vUv = vec2(0.); vPx = px; gl_Position = uP*(uM*q); }`;
export const ROPE_FS = `${AIR}${PLANK}
uniform sampler2D uLines; uniform float uUp; out vec4 o;
void main(){
  vec2 uv = where_(); if (min(uv.x, uv.y) < .01 || max(uv.x, uv.y) > .99) discard; float a = smoothstep(.10, .60, toSrgb(vec3(texture(uLines, vec2(uv.x, uv.y*.5)).r)).r), f = smoothstep(.35, .65, toSrgb(vec3(texture(uLines, vec2(uv.x, uv.y*.5+.5)).r)).r); float all_ = max(a, f)*uUp; if (all_ < .02) discard;
  vec3 light = mix(indoors(vec3(1.), normalize(mat3(uIn)*vec3(0., 0., 1.)), normalize(uFrom-vPos), vPos, 0., 9., 0.), mix(vec3(.62, .60, .58), vec3(1.05, .72, .46), uGold), uOut), c = mix(texture(uBare, uv).rgb, vec3(.085, .042, .020), a)*light; o = vec4(out_(haze(c, vPos)), all_);
}`;

/** What stands and lies about. Kinds: 0 glazed, 1 dull, 4 wax, 5 brass, 7 crust, 8 crumb, 9 cheese, 10 grape, 11 linen. */
export const PROP_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; uniform mat4 uP, uM, uIn; out vec3 vAt, vPos, vNor; out vec4 vCol;
void main(){ vec4 q = uIn*vec4(aPos, 1.); vAt = aPos; vPos = q.xyz; vNor = mat3(uIn)*aNor; vCol = aCol; gl_Position = uP*(uM*q); }`;
export const PROP_FS = `${AIR}
in vec3 vAt, vPos, vNor; in vec4 vCol; uniform float uShow; out vec4 o;
void main(){
  vec3 V = normalize(uFrom-vPos), N = normalize(vNor), alb = vCol.rgb; float k = vCol.a, gloss = .05, sharp = 14.; if (dot(N, V) < 0.) N = -N;
  if (k > 6.5 && k < 7.5) { float n = texture(uNoise, vAt.xz*.11+vAt.y*.07).r, f = texture(uNoise, vAt.xz*.42+.3).b, cut_ = vAt.x*.80-vAt.z*.74, s = abs(fract(cut_/1.9+.5)-.5)*1.9, open_ = smoothstep(.40+.10*f, .16, s)*smoothstep(1.55, 1.2, abs(vAt.z)*1.)*smoothstep(.9, 1.5, vAt.y)*vCol.b*8.; open_ = clamp(open_, 0., 1.); float lip = smoothstep(.62, .42, s)*(1.-open_)*smoothstep(.9, 1.5, vAt.y);
    alb = mix(vec3(.20, .072, .020), vec3(.52, .235, .070), smoothstep(.25, .75, n)); alb = mix(alb, vec3(.10, .034, .012), lip*.55); alb = mix(alb, mix(vec3(.70, .47, .23), vec3(.86, .67, .40), f), open_*.92); alb = mix(alb, vec3(.80, .72, .60), smoothstep(.52, .80, f+.16*N.y-.10)*.42*smoothstep(.1, .8, N.y)); gloss = .07; N = normalize(N+vec3(f-.5, 0., n-.5)*.35); }
  else if (k > 7.5 && k < 8.5) { float f = texture(uNoise, vAt.xz*.33+vCol.r).b, g = texture(uNoise, vAt.xz*.85+.2).a, h = smoothstep(.62, .78, f)+.7*smoothstep(.66, .82, g); alb = mix(vec3(.80, .64, .42), vec3(.88, .75, .54), g)*(1.-.42*min(h, 1.)); alb = mix(alb, vec3(.36, .15, .045), smoothstep(.80, .97, vCol.g)); gloss = .02; }
  else if (k > 8.5 && k < 9.5) { float f = texture(uNoise, vAt.xz*.4+vAt.y*.3).a; alb *= .93+.14*f; gloss = .12; sharp = 24.; }
  else if (k > 9.5 && k < 10.5) { float f = texture(uNoise, vPos.xz*.9+vPos.y*.4).g; alb = mix(alb, vec3(.30, .26, .36), smoothstep(.45, .85, f)*.42); gloss = .40; sharp = 60.; }
  else if (k > 10.5) { vec2 t = vCol.rg*vec2(260., 210.); float px = fwidth(t.x)+fwidth(t.y), w = .10*clamp(1.3-px*.6, 0., 1.); alb = vec3(.80, .74, .65)*(1.-w*(step(.5, fract(t.x))+step(.5, fract(t.y)))); alb = mix(alb, vec3(.055, .085, .13), smoothstep(.012, .0, abs(abs(vCol.g-.5)-.40)-.010)+smoothstep(.006, .0, abs(abs(vCol.g-.5)-.355)-.004)); gloss = 0.; }
  else if (k > 4.5) { gloss = 1.1; sharp = 26.; } else if (k > 3.5) { alb *= 1.; gloss = .10; } else if (k < .5) { gloss = .5; sharp = 50.; }
  vec3 c = indoors(alb, N, V, vPos, gloss, sharp, 0.); if (k > 3.5 && k < 4.5) c += alb*vec3(1.1, .46, .13)*smoothstep(-2.4, .2, vPos.y-WICK.y)*.9; if (k > 4.5 && k < 5.5) c += alb*mix(vec3(.10, .09, .08), vec3(.42, .30, .18), smoothstep(-.4, .8, reflect(-V, N).y));
  c *= .45+.55*smoothstep(-${num(BOARD.thick + .05)}, ${num(1.45 - BOARD.thick)}, vPos.y+(vPos.y > 0. ? .5 : 0.)); c = mix(c, haze(outside(alb, N, V, 0.), vPos), uOut); o = vec4(out_(c), uShow);
}`;
/** The knife, as it lies beside the board in the photograph. */
export const KNIFE_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP, uM, uIn; out vec2 vUv; out vec3 vPos; void main(){ vUv = vec2(aXY.x*.5+.5, .5-aXY.y*.5); vec4 q = uIn*vec4(aXY.x*1.48, aXY.y*5.77, 0., 1.); vPos = q.xyz; gl_Position = uP*(uM*q); }`;
export const KNIFE_FS = `${AIR}
in vec2 vUv; in vec3 vPos; uniform sampler2D uKnife; uniform float uShade, uShow; out vec4 o;
void main(){ float a = toSrgb(vec3(textureLod(uKnife, vec2(.5+vUv.x*.5, vUv.y), uShade*3.).g)).g; if (uShade > .5) { o = vec4(0., 0., 0., smoothstep(.1, .9, a)*.62*uShow); return; } a = smoothstep(.35, .65, a); if (a < .02) discard;
  vec3 c = texture(uKnife, vec2(vUv.x*.5, vUv.y)).rgb; float v = dot(c, vec3(.3, .6, .1)); vec3 V = normalize(uFrom-vPos); c = mix(vec3(v), c, .45)*mix(vec3(.62, .64, .70), vec3(1.05, .84, .62), uGold)*(.55+.75*pane(vPos))+vec3(.5, .24, .09)*v*(14./(14.+dot(WICK-vPos, WICK-vPos)))*1.4+vec3(.35, .4, .5)*uFlash*v; o = vec4(out_(c), a*uShow); }`;

/** Rain, and shavings that fly from the bow where water would. One quad, many times: four numbers of chance each. */
export const RAIN_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aR; uniform mat4 uP, uM; uniform vec3 uFrom; uniform vec2 uScreen; uniform float uTime; out float vA; out vec2 vV;
void main(){ vec3 p = vec3((aR.x-.5)*26.+uFrom.x, fract(aR.y-uTime*(1.15+.5*aR.w))*17.-2., uFrom.z-1.6-22.*aR.z*aR.z), d = vec3(.24, -1., .05)*(.55+.5*aR.w); vec4 a = uM*vec4(p, 1.), b = uM*vec4(p+d, 1.); if (max(a.z, b.z) > -.4) { gl_Position = vec4(2., 2., 2., 1.); return; } vec4 u = uP*a, w = uP*b; vec2 t = normalize((w.xy/w.w-u.xy/u.w)*uScreen+1e-5); vec4 c = aV.x > 0. ? w : u; c.xy += vec2(-t.y, t.x)*aV.y*(1.1+.7/(.25-a.z*.12))/uScreen*c.w; vA = 1./(1.+.05*-a.z); vV = aV; gl_Position = c; }`;
export const RAIN_FS = `in float vA; in vec2 vV; uniform float uMuch; out vec4 o; void main(){ o = vec4(.80, .86, .95, vA*uMuch*(1.-abs(vV.y))*(.35+.65*(vV.x*.5+.5))); }`;
export const CHIP_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aR; uniform mat4 uP, uM; uniform vec3 uBow; uniform float uTime, uMuch; out vec2 vV; out float vA; out float vL; flat out float vC;
void main(){ float t = fract(aR.x+uTime*(.24+.10*aR.y)), T = t*2.1, side = aR.z*2.-1.; vec3 p = uBow+vec3(side*.9, .0, (aR.w-.5)*1.2)+vec3((side*2.6+1.0)*T, (2.6+3.2*aR.y)*T-2.9*T*T, (1.4+1.8*aR.w)*T); float a = aR.w*40.+uTime*(3.+3.*aR.z), s = (.05+.09*aR.y)*uMuch; vec2 v = aV; v.x *= .55+.45*sin(a*.7); v = vec2(v.x*cos(a)-v.y*sin(a), v.x*sin(a)+v.y*cos(a))*s; vec4 q = uM*vec4(p, 1.); q.xy += v; vV = aV; vC = aR.z; vA = smoothstep(0., .06, t)*smoothstep(1., .7, t)*uMuch; vL = .6+.4*sin(a); gl_Position = uP*q; }`;
export const CHIP_FS = `${COMMON}
in vec2 vV; in float vA, vL; flat in float vC; out vec4 o;
void main(){ float e = abs(vV.y-(.3+.6*vC)*vV.x*vV.x+.2), a = smoothstep(.34, .22, e)*smoothstep(1., .7, abs(vV.x))*vA; if (a < .02) discard; o = vec4(toSrgb(mix(vec3(.50, .30, .145), vec3(.95, .74, .46), vL)), a); }`;

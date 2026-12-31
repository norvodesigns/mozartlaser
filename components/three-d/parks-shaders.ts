// What the graphics chip runs for the National Parks coasters: the four parks in flat bands of colour, the way the old park posters
// were printed, with real shadows; and the porch with the coasters and the mug on it.

import { COMMON, LIGHT } from './kit-shaders';

const AIR = `${COMMON}
uniform sampler2D uNoise;
uniform vec3 uEye, uSun, uSunCol, uLow, uMid, uHigh, uHaze, uAmb, uBounce, uMist; // where the sun is and its light; the sky from its foot up; what the shade is lit by; and mist on the ground: how high, how thick, how light
uniform float uTime, uFar, uCloud, uStars;
float steps(float x, float n){ float i = floor(x*n), f = fract(x*n); return (i+smoothstep(.30, .70, f))/n; }
vec3 heaven(vec3 d){
  float e = max(d.y, 0.)+.012*(texture(uNoise, vec2(atan(d.x, -d.z)*.35, .3)).r-.5);
  vec3 c = mix(uLow, uMid, steps(smoothstep(0., .24, e), 5.)); c = mix(c, uHigh, steps(smoothstep(.10, .70, e), 6.));
  float a = acos(clamp(dot(d, uSun), -1., 1.)); return c+uSunCol*(.16*steps(exp(-a*3.2), 7.)+.20*steps(exp(-a*9.), 5.));
}
vec3 out_(vec3 c){ c = c/(1.+max(c-.55, 0.)*.62); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
// what lies far off goes pale in steps, as if it were printed in one more ink
vec3 veil(vec3 c, vec3 d, float far, float y){
  vec3 h = uHaze*.95; float a = steps(1.-exp(-far/uFar), 9.), m = uMist.y*(1.-exp(-far/600.))*exp(-max(y, 0.)/max(uMist.x, 1.));
  return mix(mix(c, h, a), h*uMist.z, clamp(m, 0., .92));
}
`;

/** Clouds with flat feet and round heads, as they are engraved. */
export const SKY_FS = `${AIR}
uniform vec2 uView; uniform float uDpr; uniform vec3 uCam; uniform mat3 uTurn;
out vec4 o;
vec4 heap(vec2 q, float foot, float tall, float f, float own){
  float x = q.x*f+own+uTime*.004, t = texture(uNoise, vec2(x*.23, own*.37)).r, g = texture(uNoise, vec2(x*.9, own*.71)).g, b = texture(uNoise, vec2(x*2.6, own)).b;
  float a1 = sqrt(max(1.-pow(2.*fract(x*3.1+g*.7)-1., 2.), 0.)), a2 = sqrt(max(1.-pow(2.*fract(x*7.3+b)-1., 2.), 0.));
  float h = tall*smoothstep(.50, .80, t)*(.50+.34*a1+.16*a2+.25*g), y = q.y-foot, w = fwidth(q.y)*1.2+.0004;
  float in_ = smoothstep(-w, w, y)*smoothstep(w, -w, y-h)*smoothstep(0., .008, h), lit = smoothstep(-w*2., w*2., y-h*(.42+.30*(a1-.5)+.16*(b-.5))), low = smoothstep(w*2., -w*2., y-h*.16);
  return vec4(mix(mix(uBounce*.7+uHaze*.34, uHaze*.80+uSunCol*.05, 1.-low), uLow*.55+uSunCol*.34+.10, lit), in_);
}
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr);
  vec3 d = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)), c = heaven(d); vec2 q = vec2(atan(d.x, -d.z), d.y);
  if (uStars > 0.) {
    vec2 s = vec2(q.x*cos(q.y), q.y)*58., id = floor(s), at = fract(s)-.5-(vec2(hash(id+3.1), hash(id+7.7))-.5)*.7; float h = hash(id);
    vec2 r = mat2(.62, .78, -.78, .62)*q; float way = exp(-pow((r.y-.30)/.15, 2.))*(.35+.9*texture(uNoise, r*vec2(.7, 1.4)).g*texture(uNoise, r*2.3).r);
    c += vec3(.20, .24, .36)*steps(way, 5.)*.30*uStars;
    c += vec3(.86, .92, 1.)*step(.62-.30*way, h)*smoothstep(.10*h+.02, .02, length(at))*(h-.40)*1.5*(.75+.25*sin(uTime*(1.+2.*h)+h*40.))*uStars*smoothstep(.02, .14, q.y);
  }
  if (uCloud > 0.) { vec4 k = heap(q, .085, .075, 1.5, 3.7); c = mix(c, mix(k.rgb, uLow, .35), k.a*uCloud); k = heap(q, .155, .13, 1.0, 1.2); c = mix(c, k.rgb, k.a*uCloud); k = heap(q, .30, .17, .8, 8.4); c = mix(c, k.rgb, k.a*uCloud); }
  o = vec4(out_(c), 1.);
}`;

export const LAND_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
uniform mat4 uP, uM; out vec3 vPos, vNor; out vec4 vCol;
void main(){ vPos = aPos; vNor = aNor; vCol = aCol; gl_Position = uP*(uM*vec4(aPos, 1.)); }`;
/** Only how far it is from the sun. */
export const DARK_FS = 'in vec3 vPos, vNor; in vec4 vCol; out vec4 o; void main(){ o = vec4(1.); }';

const SHADE = `
uniform highp sampler2DShadow uShade; uniform mat4 uFrom; uniform vec2 uCell;
float open(vec3 p){
  vec3 q = (uFrom*vec4(p, 1.)).xyz*.5+.5; if (q.x < .002 || q.x > .998 || q.y < .002 || q.y > .998 || q.z > .999) return 1.;
  return (texture(uShade, q+vec3(-uCell.x, -uCell.y, 0.)*.5)+texture(uShade, q+vec3(uCell.x, -uCell.y, 0.)*.5)+texture(uShade, q+vec3(-uCell.x, uCell.y, 0.)*.5)+texture(uShade, q+vec3(uCell.x, uCell.y, 0.)*.5))*.25;
}
`;
export const LAND_FS = `${AIR}${SHADE}
in vec3 vPos, vNor; in vec4 vCol; uniform vec2 uBias; out vec4 o; // how far off its own surface a shadow is looked for
uniform vec4 uFire; // a lamp or fire on the ground, and how far it reaches
void main(){
  vec3 N = normalize(vNor), d = vPos-uEye, alb = vCol.rgb; float far = length(d); d /= far; float k = vCol.a, near = 1./(1.+far*far/(uFar*uFar*.05)), steep = smoothstep(.75, .45, N.y), glow = 0.;
  float a = k > 2.5 ? vPos.x*.95+vPos.z*.25 : vPos.z*.9+vPos.x*.5;
  if (k > .5 && k < 1.5) {
    // Zion: red below, pale on top, streaked by the water that runs down it, and cracked across
    float s = texture(uNoise, vec2(a/260., vPos.y/2600.)).g, t = texture(uNoise, vec2(a/84., vPos.y/1500.+.4)).b, j = texture(uNoise, vec2(a/1500., vPos.y/210.)).g, h = vPos.y+150.*(s-.5)+60.*(j-.5);
    alb = mix(vec3(.45, .135, .060), vec3(.60, .235, .110), steps(smoothstep(140., 380., h), 3.)); alb = mix(alb, vec3(.74, .50, .33), steps(smoothstep(400., 560., h), 3.));
    alb *= 1.-.42*smoothstep(.56, .64, t)*steep*smoothstep(.40, .55, s)-.20*smoothstep(.60, .66, j)*steep;
    alb = mix(alb, vec3(.105, .125, .050), smoothstep(.62, .82, N.y)*smoothstep(.44, .52, texture(uNoise, vPos.xz/170.).g)*(1.-smoothstep(700., 900., vPos.y)));
    N = normalize(N+vec3(N.z, 0., -N.x)*(t-.5)*2.1*steep*(.35+.65*near)+vec3(0., (j-.5)*1.2, 0.)*steep);
  } else if (k < 2.5 && k > 1.5) {
    // the Grand Canyon: one colour for each age of rock, from the river up
    float w = 26.*(texture(uNoise, vPos.xz/2600.).r-.5)+10.*(texture(uNoise, vPos.xz/420.).g-.5), y = vPos.y+w, t = texture(uNoise, vec2(a/150., vPos.y/520.)).b, e = max(fwidth(y), 3.);
    #define TO(at, c) alb = mix(alb, c, smoothstep(at-e, at+e, y))
    alb = vec3(.165, .115, .105); TO(300., vec3(.40, .33, .20)); TO(390., vec3(.44, .40, .25)); TO(500., vec3(.62, .20, .095)); TO(700., vec3(.54, .235, .13)); TO(760., vec3(.60, .165, .075)); TO(850., vec3(.66, .29, .15)); TO(905., vec3(.57, .145, .065)); TO(1035., vec3(.78, .62, .42)); TO(1165., vec3(.60, .40, .24)); TO(1215., vec3(.74, .60, .42)); TO(1322., vec3(.17, .20, .085));
    alb *= 1.-.16*step(.5, fract(y/31.+.2*t))*(.3+.7*near)-.30*smoothstep(.58, .66, t)*steep;
    alb = mix(alb, vec3(.27, .27, .13), smoothstep(.72, .9, N.y)*smoothstep(.50, .56, texture(uNoise, vPos.xz/230.).b)*(1.-smoothstep(1000., 1200., y))*.7);
    N = normalize(N+vec3(N.z, 0., -N.x)*(t-.5)*1.7*steep*(.3+.7*near));
  } else if (k < 3.5 && k > 2.5) {
    // granite: grey, dark where water has run, and in long upright flakes
    float s = texture(uNoise, vec2(a/300., vPos.y/2400.)).g, t = texture(uNoise, vec2(a/96., vPos.y/1300.)).b;
    alb = vCol.rgb*mix(vec3(.40, .38, .36), vec3(.62, .60, .56), steps(s, 4.)); alb *= 1.-.45*smoothstep(.58, .66, t)*smoothstep(.45, .6, s);
    alb = mix(alb, vec3(.05, .075, .035), smoothstep(.70, .85, N.y)*step(.5, texture(uNoise, vPos.xz/190.).g)); N = normalize(N+vec3(N.z, 0., -N.x)*(t-.5)*1.5*steep);
  } else if (k > 3.5 && k < 4.5) {
    float s = texture(uNoise, vPos.xz/57.).g, t = texture(uNoise, vPos.xz/vec2(19., 7.)).b; alb *= .72+.56*steps(s*.6+t*.4*near+.2*(1.-near), 5.); N = normalize(N+vec3(s-.5, 0., t-.5)*.8*near);
  } else if (k > 5.5 && k < 6.5) {
    float s = texture(uNoise, vPos.xz/vec2(23., 11.)).g, t = texture(uNoise, vPos.xz/vec2(7., 3.)).b; // what the hot water leaves, where it runs (r), and grass where it never comes (g)
    float f = fwidth(vCol.g)+.02, z = vPos.z, w = 0., e = .02+far*.0012;
    for (int j = 0; j < 3; j++) w = max(w, 1.-smoothstep(.7, 1.7+(z+92.)*.008, abs(vPos.x-7.*smoothstep(20., -90., z)-(j == 0 ? -1. : j == 1 ? 1. : 0.)*(8.+(z+92.)*.16)-6.*sin(z/13.+float(j)*2.1)-3.*sin(z/5.7+float(j)))));
    w = w*step(-90., z)+(t-.5)*.30;
    alb = mix(vec3(.66, .58, .49), vec3(.40, .28, .095)*(.8+.5*t), smoothstep(.5-f, .5+f, vCol.g+(s-.5)*.5)); alb = mix(alb, vec3(.74, .42, .17), smoothstep(.34-e, .34+e, w)); alb = mix(alb, vec3(.50, .20, .075), smoothstep(.62-e, .62+e, w)); alb = mix(alb, vec3(.30, .42, .44), smoothstep(.90-e, .90+e, w));
    alb *= .84+.26*steps(s*.6+t*.4, 5.); N = normalize(N+vec3(s-.5, 0., t-.5)*.5*near);
  }
  vec3 c;
  float sun = open(vPos+N*uBias.x+uSun*uBias.y), l = max(dot(N, uSun), 0.)*sun, L = .42*smoothstep(.02, .09, l)+.38*smoothstep(.36, .46, l)+.20*l;
  if (k > 4.5 && k < 5.5) {
    // water: the sky lies in it, and the light in short strokes
    vec2 r = texture(uNoise, vPos.xz/vec2(31., 9.)+uTime*vec2(.004, .031)).ba-.5; vec3 n = normalize(vec3(r.x*.16, 1., r.y*.16)), R = reflect(d, n); R.y = abs(R.y);
    float f = .04+.96*pow(1.-max(dot(-d, n), 0.), 4.), g = smoothstep(.56, .60, texture(uNoise, vPos.xz/vec2(16., 3.2)+uTime*vec2(0., .06)).b);
    c = mix(alb*(uAmb+uSunCol*.3*sun), heaven(R)*.9, clamp(f, .12, .9)); c += (uSunCol*.30*sun+uLow*.16)*g*near;
  } else c = alb*(uSunCol*L+mix(uBounce, uAmb, N.y*.5+.5));
  if (uFire.w > 0.) { vec3 q = uFire.xyz-vPos; float r = length(q); glow = max(dot(N, q/r), 0.)*.6+.4; c += (k > 4.5 && k < 5.5 ? vec3(.5) : alb)*vec3(1., .42, .13)*steps(glow*exp(-r/uFire.w), 6.)*2.2; }
  if (k > 6.5) { vec3 q = vPos-uFire.xyz; c = vCol.rgb*mix(.55, 2.2, steps(exp(-dot(q, q)*.45), 5.))*(.94+.06*sin(uTime*2.3)); }
  o = vec4(out_(k > 6.5 ? c : veil(c, d, far, vPos.y)), 1.);
}`;

/** Trees: flat, and always facing you, as a poster has them. */
export const TREE_VS = `
layout(location=0) in vec2 aXY; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aLook;
uniform mat4 uP, uM; uniform vec3 uFacing; out vec2 vXY; out vec3 vPos, vFoot; flat out vec4 vLook;
void main(){
  vec3 to = normalize(vec3(uFacing.x-aAt.x, 0., uFacing.z-aAt.z)), side = vec3(to.z, 0., -to.x); vXY = vec2(aXY.x, aXY.y*.5+.5); vLook = aLook; vFoot = aAt.xyz;
  vPos = aAt.xyz+(side*aXY.x*mix(.27, .52, aLook.x)+vec3(0., vXY.y, 0.))*aAt.w; gl_Position = uP*(uM*vec4(vPos, 1.)); }`;
const tree = (dark: boolean) => `${dark ? COMMON : `${AIR}${SHADE}`}
in vec2 vXY; in vec3 vPos, vFoot; flat in vec4 vLook; out vec4 o; ${dark ? '' : 'uniform vec3 uPine, uLeaf; uniform vec4 uFire;'}
void main(){
  vec2 p = vXY; float s = vLook.y*17., in_, lit, y = p.y;
  if (vLook.x < .5) {
    // a pine: boughs one over the other, each hanging a little
    float n = 9.+4.*vLook.y, f = fract(y*n+abs(p.x)*.9), w = (1.-y)*(.62+.24*f+.16*sin(floor(y*n)*2.4+s))*smoothstep(.02, .13, y)*1.05;
    in_ = max(w-abs(p.x), y < .16 ? .045-abs(p.x) : -1.); lit = f*.55+.45*step(0., p.x*sign(sin(s))+.12);
  } else {
    float a = atan(y-.56, p.x), r = length(vec2(p.x*.94, (y-.56)*1.9)); in_ = max(.70+.09*sin(a*5.+s)+.06*sin(a*11.+s*2.)+.04*sin(a*23.+s*3.)-r, y < .3 ? .05-abs(p.x) : -1.);
    lit = smoothstep(.15, .7, y+.16*sin(p.x*9.+s)+.10*sin(y*23.+p.x*7.+s));
  }
  float a = clamp(in_/max(fwidth(in_), 1e-4)+.5, 0., 1.); if (a < ${dark ? '.5' : '.05'}) discard;
  ${dark ? 'o = vec4(1.);' : `vec3 d = vPos-uEye; float far = length(d); d /= far;
  float sun = open(vFoot+vec3(0., (vPos.y-vFoot.y)*.8+1.5, 0.)+uSun*(8.+(vPos.y-vFoot.y)*.3)); vec3 alb = mix(uPine, uLeaf, vLook.x)*vLook.z;
  vec3 c = alb*(uSunCol*sun*(.16+.62*steps(lit, 3.))+uAmb*(.55+.5*y));
  if (uFire.w > 0.) c += alb*vec3(1., .42, .13)*steps(exp(-length(uFire.xyz-vPos)/uFire.w), 6.)*3.;
  o = vec4(out_(veil(c, d, far, vPos.y)), a);`}
}`;
export const TREE_FS = tree(false), TREE_DARK_FS = tree(true);

// ---------------------------------------------------------------- the geyser

export const JET_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP, uM; uniform vec3 uFoot, uEye; uniform vec2 uSize; out vec2 vXY;
void main(){ vec3 to = normalize(vec3(uEye.x-uFoot.x, 0., uEye.z-uFoot.z)), side = vec3(to.z, 0., -to.x); vXY = vec2(aXY.x, aXY.y*.5+.5); gl_Position = uP*(uM*vec4(uFoot+side*aXY.x*uSize.x+vec3(0., vXY.y*uSize.y, 0.), 1.)); }`;
export const JET_FS = `${AIR}
in vec2 vXY; uniform vec2 uSize; uniform float uMuch; out vec4 o;
void main(){
  float y = vXY.y, x = vXY.x*uSize.x, h = y*uSize.y, w = .55+h*.075+1.6*exp(-h*.9), n = texture(uNoise, vec2(x*.16+.3, h*.021-uTime*.55)).g, m = texture(uNoise, vec2(x*.37, h*.05-uTime*.9)).b, k = texture(uNoise, vec2(x*.8, h*.09-uTime*1.2)).a;
  float in_ = w*(.72+.65*n+.35*(m-.5))-abs(x+.6*(n-.5)*y*3.), top = 1.-y+(n-.5)*.34+(m-.5)*.22-abs(x)*.05, a = clamp(in_/.10, 0., 1.)*smoothstep(.02, .07, top)*uMuch; if (a < .02) discard;
  float lit = steps(clamp(.30+.9*(m-.4)+.5*(k-.5)+.35*sign(uSun.x)*x/w, 0., 1.), 4.);
  o = vec4(out_(mix(uAmb*.85+uLow*.18, uSunCol*.40+uLow*.45+.12, lit)), a);
}`;
/** Steam in round puffs, each lit on the sun's side. The same marks as the kit's: place and size; a number of its own, how old, how much. */
export const PUFF_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aLook;
uniform mat4 uP; out vec2 vV; out float vFar; flat out vec4 vLook;
void main(){ vec3 p = aAt.xyz; p.xy += aV*aAt.w; vV = aV; vLook = aLook; vFar = -aAt.z; gl_Position = uP*vec4(p, 1.); }`;
export const PUFF_FS = `${AIR}
in vec2 vV; in float vFar; flat in vec4 vLook; uniform vec3 uSide; out vec4 o; // the sun's side, before the camera
void main(){
  float a = atan(vV.y, vV.x), s = vLook.x*31., q = .76+.10*abs(sin(a*2.5+s))+.07*abs(sin(a*5.5+s*2.+uTime*.3))+.05*(texture(uNoise, vV*.35+vLook.x+uTime*.01).b-.5), r = length(vV)/q; if (r > 1.) discard;
  vec3 n = vec3(vV/q, sqrt(max(1.-r*r, 0.))); float t = texture(uNoise, vV*.30+vLook.xy*3.+uTime*vec2(.004, -.02)).g;
  float l = dot(n, uSide)*.62+.38+.75*(t-.5), lit = .42*smoothstep(.34, .42, l)+.36*smoothstep(.60, .68, l)+.22*l, soft = mix(.03, .45, vLook.y);
  vec3 c = mix(uAmb*.80+uMid*.10, uLow*.42+uSunCol*.40+.10, clamp(lit, 0., 1.)); c = mix(c, uLow*.9, 1.-exp(-vFar/uFar));
  o = vec4(out_(c), smoothstep(1., 1.-soft, r)*vLook.z);
}`;

// ---------------------------------------------------------------- the coasters

export const DISC_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP, uM; uniform float uR; out vec2 vQ; out vec3 vPos;
void main(){ vQ = aXY*1.02; vec4 p = uM*vec4(vQ*uR, 0., 1.); vPos = p.xyz; gl_Position = uP*p; }`;
/** The hole a coaster becomes: it keeps the ring with the park's name. Where another coaster lay over it when it was photographed (uCut) it opens first. */
const HOLE = `
uniform float uOpen; uniform vec3 uCut;
float gone(vec2 q){
  float r = length(q), n = noise(q*4.+uCut.xy*9.)*.6+noise(q*11.)*.28+noise(q*31.)*.12, w = uCut.z > 0. ? length(q-uCut.xy)-uCut.z : r-.05; // how far from where it begins
  return min(.76+.006*(noise(q*17.)-.5)-r, uOpen*1.95+(uCut.z > 0. ? .03 : -.16)-w-(n-.5)*.42*smoothstep(0., .12, uCut.z > 0. ? w : w+.14));                                            // more than nought: gone
}
`;
export const DISC_FS = `${COMMON}${LIGHT}${HOLE}
in vec2 vQ; in vec3 vPos; uniform mat4 uM; uniform sampler2D uFace; uniform float uGrain, uCoat; uniform vec3 uTint, uOver; out vec4 o; // uOver: the middle of what lies on it, and how wide that is
void main(){
  float r = length(vQ), e = fwidth(r), a = clamp((1.-r)/e+.5, 0., 1.); if (a < .004) discard; vec2 uv = vec2(vQ.x, -vQ.y)*.5+.5;
  vec3 alb = texture(uFace, uv).rgb, k = vec3(.3, .6, .1); float g = dot(alb, k); vec3 n = vec3(vec2(g-dot(texture(uFace, uv+vec2(1.3/720., 0.)).rgb, k), dot(texture(uFace, uv+vec2(0., 1.3/720.)).rgb, k)-g)*uGrain, 1.);
  n.xy += vQ/max(r, .01)*smoothstep(.965, 1., r)*.8; // the edge is broken by hand
  vec3 c = film(shade(alb*uTint, normalize(mat3(uM)*normalize(n)), vPos, .46, uCoat)*(uOver.z > 0. ? 1.-.52*exp(-max(length(vQ-uOver.xy)-uOver.z, 0.)*13.) : 1.));
  if (uOpen > 0.) { float h = gone(vQ), w = max(fwidth(h), 1e-4); a *= clamp(.5-h/w, 0., 1.); c *= mix(vec3(1.), vec3(.20, .11, .06), smoothstep(-.035, -.004, h)); c += vec3(1., .30, .05)*.55*smoothstep(-.012, 0., h)*(1.-smoothstep(.55, .75, uOpen)); }
  if (a < .004) discard; o = vec4(toSrgb(c), a);
}`;
/** Where there is something to see through it. */
export const EYE_FS = `${COMMON}${HOLE}
in vec2 vQ; in vec3 vPos; out vec4 o; void main(){ if (length(vQ) > .775) discard; o = vec4(0.); }`;

// ---------------------------------------------------------------- the porch

/** Kinds: 0 a coaster's edge and the wall of its hole, 1 the table, 2 enamel, 3 the mug's dark lip, 4 coffee. */
export const PORCH_FS = `${COMMON}${LIGHT}
in vec3 vPos, vNor, vAt; in vec4 vCol; uniform sampler2D uNoise, uFace; uniform vec4 uMug, uDiscs[4]; uniform vec3 uToSun; uniform float uTime, uSpent; out vec4 o;
void main(){
  vec3 N = normalize(vNor), alb = vCol.rgb; float k = vCol.a, rough = .6, coat = .12, dark = 1.;
  if (k < .5) { float a = texture(uNoise, vec2(atan(vAt.y, vAt.x)*1.4, vAt.z*.8)).b*.6+texture(uNoise, vec2(atan(vAt.y, vAt.x)*4., vAt.z*2.)).a*.4; alb *= .62+.62*a; }
  else if (k < 1.5) {
    // planks that run away from us, grey from the weather, with the light of the morning along their grain
    vec3 at = abs(N.z) > .5 || vAt.y > 2. ? vec3((abs(N.z) > .5 ? vAt.y+(vAt.y > 2. ? 5.8 : 12.4) : vAt.z+30.7), 0., vAt.x*.9+3.) : vAt; // the step's boards run across
    float w = 2.9, i = floor(at.x/w+.37), f = fract(at.x/w+.37), g = texture(uNoise, vec2(at.x*.16+i*.37, at.z*.012+i*.61)).b, h = texture(uNoise, vec2(at.x*.55+i*.21, at.z*.03)).a, big = texture(uNoise, vec2(at.x*.05+i*.7, at.z*.02)).r;
    // the grain bends round a knot here and there
    vec2 q = vec2((f-.5)*w, at.z+i*7.3), kn = vec2((hash(vec2(i, floor(q.y/11.)))-.5)*1.5, (floor(q.y/11.)+.5)*11.), to = q-kn; float kr = length(to*vec2(1., .42)), bend = q.x+.55*sign(to.x)*exp(-kr*kr*2.2)*step(.45, hash(vec2(floor(q.y/11.), i+5.)));
    float fine = noise(vec2(bend*26.+i*9., at.z*.55))*.5+noise(vec2(bend*9.+i*5., at.z*.22))*.5, line = smoothstep(.60, .74, noise(vec2(bend*13.+i*31., at.z*.16)))*smoothstep(.30, .02, fwidth(bend*13.));
    alb = mix(vec3(.150, .088, .050), vec3(.400, .262, .158), smoothstep(.20, .85, g*.36+h*.22+fine*.42)); alb *= 1.-.42*line; alb *= .80+.34*hash(vec2(i, 3.)); alb *= .86+.26*big;
    float gap = min(f, 1.-f)*w, e = fwidth(at.x); alb *= mix(.16, 1., smoothstep(.02, .05+e, gap)); if (at.y == 0. && vAt.y > .01 || abs(N.z) > .5) { alb *= 1.; } else N = normalize(N+vec3((h-g)*.24+.5*(smoothstep(.12, .0, f*w)-smoothstep(.12, .0, (1.-f)*w)), 0., 0.)*mat3(1.)); rough = .5; coat = .30;
  } else if (k < 2.5) { float s = texture(uNoise, vec2(atan(vAt.z-uMug.z, vAt.x-uMug.x)*1.6, vAt.y*1.05)).a; alb = mix(alb, vec3(.72, .74, .72), smoothstep(.80, .84, s)); rough = .20; coat = 1.; }
  else if (k < 3.5) { rough = .22; coat = 1.; } else { rough = .08; coat = 1.6; }
  // the shadow of the mug and of the coasters: what stands between a place and the sun
  vec3 L = uToSun; float s = 1.;
  { vec2 q = vAt.xz-uMug.xz, l = normalize(L.xz); float t = dot(-q, l), side = abs(q.x*l.y-q.y*l.x), rise = vAt.y-uMug.y+.25+max(t, 0.)*L.y/length(L.xz); if (k < 1.5 && t > 0.) s *= 1.-smoothstep(.14+.03*t, -.14-.03*t, side-uMug.w)*smoothstep(3.55, 3.15-.05*t, rise); }
  for (int j = 0; j < 4; j++) { vec4 c = uDiscs[j]; if (c.w <= 0. || k > .5 && k > 1.5) continue; float t = (c.z-vAt.z)/L.z; vec3 p = vAt+L*t; float r = length((p-c.xyz).xy*vec2(1., 1.06)); if (t > .02) s *= 1.-smoothstep(1.75+.05*t, 1.68-.05*t, r)*c.w; dark *= 1.-.45*exp(-pow(length(vAt.xz-c.xz-vec2(0., .35))/1.6, 2.))*c.w*step(.5, k)*smoothstep(2.6, 1.4, vAt.y); }
  if (k > .5 && k < 1.5 && vAt.y > 2.) dark *= 1.-.55*exp(-max(length(vAt.xz-uMug.xz-vec2(0., .1))-1.72, 0.)*2.6)*step(2.89, vAt.y);
  if (k > .5 && k < 1.5 && vAt.y < 2.05) dark *= .55+.45*smoothstep(2.1, .6, vAt.y)*smoothstep(-1.3, .6, vAt.z+vAt.y*.5); // under the step's edge
  vec3 V = normalize(-vPos), S = normalize(uKey-vPos), H = normalize(S+V); float nl = max(dot(N, S), 0.)*s, fr = .04+.70*pow(1.-max(dot(N, V), 0.), 4.);
  vec3 R = reflect(-V, N), sky = mix(uAmbLo, uAmbHi*1.7, smoothstep(-.1, .6, R.y));
  vec3 c = alb*(mix(uAmbLo, uAmbHi, N.y*.5+.5)*dark+uKeyCol*nl)+coat*(uKeyCol*nl*(.04+.4*pow(1.-max(dot(H, V), 0.), 5.))*ggx(max(dot(N, H), 0.), rough*rough)+fr*sky*(1.-rough)*dark);
  if (k > 1.5) c += uKeyCol*.32*pow(1.-max(dot(N, V), 0.), 3.)*smoothstep(-.35, .65, dot(N, S));
  o = vec4(toSrgb(film(c)), 1.);
}`;
export const PORCH_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
uniform mat4 uP, uM, uIn; out vec3 vPos, vNor, vAt; out vec4 vCol; // uIn: from the thing to the table
void main(){ vec4 q = uIn*vec4(aPos, 1.); vAt = aCol.a < .5 ? aPos : q.xyz; vCol = aCol; vec4 p = uM*q; vPos = p.xyz; vNor = mat3(uM)*(mat3(uIn)*aNor); gl_Position = uP*p; }`;

// ---------------------------------------------------------------- steam, and the paper round the picture

/** Steam over everything: from the mug (uAt, how high) or from all sides, until there is nothing else. */
export const STEAM_FS = `${COMMON}
uniform sampler2D uNoise; uniform vec2 uView; uniform vec3 uAt, uLit, uDim; uniform float uDpr, uTime, uAll, uCup; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr), q = px/uView.y;
  float a = texture(uNoise, q*vec2(.7, .8)+vec2(uTime*.008, uTime*.020)).r, b = texture(uNoise, q*vec2(1.5, 1.6)+vec2(-uTime*.012, uTime*.036)+a*.2).g, n = a*.6+b*.4, all = 0., cup = 0.;
  if (uAll > 0.) all = smoothstep(.0, .34, uAll*1.62-.31-(1.-n)*.75-.20*length(q-vec2(uView.x/uView.y*.5, .45)));
  if (uCup > 0.) {
    vec2 c = (px-uAt.xy)/uAt.z; float y = -c.y, t = uTime*.55, w = .10+.20*max(y, 0.); c.x += .10*sin(y*4.2-t*2.1)*y+.16*sin(y*2.1-t*1.3+1.)*y;
    float u = texture(uNoise, vec2(c.x*.42+.2, y*.24+t*.13)).g, v = texture(uNoise, vec2(c.x*.95, y*.42+t*.23)).b, k = exp(-pow(c.x/w, 2.));
    cup = k*smoothstep(-.02, .16, y)*smoothstep(1.75, .35, y)*smoothstep(.36, .74, u*.62+v*.38)*uCup*.85;
  }
  float m = max(all, cup); o = vec4(toSrgb(mix(uDim, uLit, smoothstep(.25, .75, n))), m); if (m < .003) discard;
}`;

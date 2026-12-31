// What the graphics chip runs for the train plaque's page: a winter dusk in the mountains, engine 482 with its coaches in it,
// the snow it runs through, its steam and its lamp. Lengths are metres and places are the train's own, as in loco-build.

import { COMMON } from './kit-shaders';

const AIR = `${COMMON}
uniform sampler2D uNoise;
uniform vec3 uEye; uniform float uTime, uDark, uFar, uLit, uFire, uGo; // uDark: how late it is; uFar: how far one can see; uLit: the lamp; uFire: how the fire flickers
const vec3 WEST = vec3(.60, .10, .79);                             // where the last light is
const vec3 LAMP = vec3(.44, 2.74, 0.), FIRE = vec3(-6.2, .5, 0.);
vec3 heaven(vec3 d){
  float e = max(d.y, 0.), w = max(dot(normalize(d.xz+1e-4), normalize(WEST.xz)), 0.);
  vec3 c = mix(mix(vec3(.16, .23, .40), vec3(.95, .47, .30), w*w*(1.-uDark*.55)), vec3(.075, .135, .30), smoothstep(0., .30, e)); c = mix(c, vec3(.022, .048, .135), smoothstep(.15, .85, e));
  return c*mix(1., .62, uDark);
}
/** The headlamp on whatever stands in its way. */
vec3 beam(vec3 p, vec3 n){ vec3 v = p-LAMP; float d = length(v); v /= d; return vec3(1., .80, .52)*uLit*smoothstep(.955, .997, dot(v, normalize(vec3(1., -.035, 0.))))*(.25+.75*max(dot(n, -v), 0.))*26./(1.+d*d*.018+d*.5); }
/** How far along the train and how far out from the middle of the line a place is. */
vec2 along(vec3 p){ vec2 q = vec2(p.x, BEND-p.z); return vec2(atan(q.x, q.y)*BEND, length(q)-BEND); }
/** The coaches' windows, on the snow beside them. */
vec3 windows(vec2 q, float high){ float x = -q.x-23.7, n = clamp(floor(x/13.5+.5), 0., 3.), a = abs(x-n*13.5), o = abs(q.y)-1.25; return vec3(1., .56, .22)*smoothstep(7.2, 5.4, a)*exp(-max(o, 0.)*.42)*smoothstep(-.1, .5, o)*exp(-max(high-2.4, 0.)*.8)*(.72+.28*cos(x*5.76)*exp(-max(o, 0.)*.6)); }
vec3 out_(vec3 c){ c = c/(1.+max(c-.55, 0.)*.72); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
vec3 air(vec3 c, vec3 p){ vec3 d = p-uEye; float far = length(d); d /= far; return mix(c, heaven(vec3(d.x, .05, d.z))*.92+.02, 1.-exp(-pow(far/uFar, 1.25))); }
`.replace(/BEND/g, '170.');

export const SKY_FS = `${AIR}
uniform vec2 uView; uniform float uDpr; uniform vec3 uCam; uniform mat3 uTurn; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 d = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)), c = heaven(d); float e = max(d.y, 0.);
  vec2 q = d.xz/(e+.24); float n = texture(uNoise, q*.16+uTime*.002).r*.6+texture(uNoise, q*.45-uTime*.003).g*.4; c = mix(c, heaven(vec3(d.x, e*.4, d.z))*.92+vec3(.02, .02, .03), smoothstep(.36, .72, n)*.6);
  o = vec4(out_(c), 1.);
}`;

/** The train stands still and the country goes round past it. */
const TURN = `uniform float uGo; vec3 past(vec3 p){ float c = cos(uGo), s = sin(uGo); return vec3(p.x*c+p.z*s, p.y, p.z*c-p.x*s); }`;
export const LAND_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
uniform mat4 uP, uM; out vec3 vPos, vNor, vRaw; out vec4 vCol; ${TURN}
void main(){ vec3 p = past(aPos-vec3(0., 0., 170.))+vec3(0., 0., 170.); vRaw = aPos; vPos = p; vNor = past(aNor); vCol = aCol; gl_Position = uP*(uM*vec4(p, 1.)); }`;
export const FIR_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aMany;
uniform mat4 uP, uM; uniform float uTime; out vec3 vPos, vNor, vRaw; out vec4 vCol; ${TURN}
void main(){
  vec3 m = past(aMany.xyz-vec3(0., 0., 170.))+vec3(0., 0., 170.), p = aPos*aMany.w; float own = fract(aMany.x*3.17+aMany.z*1.31); p.xz *= .82+.42*own; p.x += .012*p.y*sin(uTime*1.1+own*30.);
  float c = cos(own*6.28), s = sin(own*6.28); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vPos = m+R*p; vNor = R*normalize(vec3(aPos.x, length(aPos.xz)*.85+.004, aPos.z)); vRaw = vec3(aPos.xz*7.+own*19., aPos.y); vCol = aCol; gl_Position = uP*(uM*vec4(vPos, 1.));
}`;
export const LAND_FS = `${AIR}
in vec3 vPos, vNor, vRaw; in vec4 vCol; out vec4 o;
void main(){
  vec3 N = normalize(vNor), d = normalize(vPos-uEye); float k = floor(vCol.a+.5), far = length(vPos-uEye), hide = 1., wet = 0.; vec3 alb = vCol.rgb; vec2 q = along(vPos);
  if (k == 13. || k == 14.) {
    vec2 g = vRaw.xz; float px = far*.0016, a = texture(uNoise, g/61.).r, b = texture(uNoise, g/13.).b, c = texture(uNoise, g/3.1).a;
    vec2 e = vec2(.35, 0.); vec2 slope = vec2(texture(uNoise, (g+e)/13.).b-texture(uNoise, (g-e)/13.).b, texture(uNoise, (g+e.yx)/13.).b-texture(uNoise, (g-e.yx)/13.).b); N = normalize(N+vec3(-slope.x, 0., -slope.y)*.75*exp(-far*.012));
    alb = vec3(.74, .80, .90)*(.88+.12*b)*mix(1., .86+.28*c, exp(-far*.05)); N = normalize(N+vec3(texture(uNoise, (g+.12)/2.3).ba-texture(uNoise, g/2.3).ba, 0.).xzy*.9*exp(-far*.10));
    float rock = smoothstep(.79, .70, normalize(vNor).y+(a-.5)*.22+(b-.5)*.26)*smoothstep(4., 9., abs(q.y)); alb = mix(alb, vec3(.060, .054, .056)*(.5+1.1*c), rock);
    if (k == 14.) { vec2 r = vec2(atan(vRaw.x, 170.-vRaw.z)*170., length(vec2(vRaw.x, 170.-vRaw.z))-170.); float s = abs(fract(r.x/.58)-.5)*.58, tie = (1.-smoothstep(.10-px, .12+px, .29-s))*step(abs(r.y), 1.12); alb = mix(alb*.62, mix(vec3(.055, .042, .034), vec3(.5, .54, .6), .35*b), tie*exp(-px*3.)); alb = mix(alb, vec3(.6, .65, .72), smoothstep(.95, 1.2, abs(r.y))); }
    float y = -q.y; if (k == 13. && y > 50. && y < 74.) { float w = smoothstep(51., 55., y+4.*(a-.5)*3.)*smoothstep(73., 69., y+4.*(b-.5)*3.); wet = w*(1.-smoothstep(.56, .62, texture(uNoise, g/29.).g)); }
    // what the train keeps the sky from
    float under = smoothstep(1.4, .4, q.x)*step(-78., q.x); hide = 1.-.72*under*(1.-smoothstep(.7, 2.3, abs(q.y)));
  } else if (k == 15.) {
    float a = texture(uNoise, vRaw.xz*.16).b, b = texture(uNoise, vRaw.xz*.61).a, tip = fract(vCol.a+.5), e = texture(uNoise, vec2(atan(vRaw.x-floor(vRaw.x), 1.)+vRaw.x*.9+vRaw.y*3., vRaw.z*.9-vRaw.y*5.)).a;
    if (tip > .58+.62*e) discard;                       // the boughs end in needles
    alb = mix(vCol.rgb*(.4+1.4*e)*(.5+tip*1.7), vec3(.68, .75, .84)*(.80+.35*tip), smoothstep(.62, .84, a*.50+b*.34+tip*.40)*.92); hide = .42+.75*tip;
  }
  vec3 up = heaven(vec3(0., 1., 0.)), side = heaven(normalize(vec3(N.x, .22, N.z)+1e-3)), c = alb*hide*(mix(side*.9, up*2.2+side*.30+vec3(.030, .040, .058), N.y*.5+.5)+vec3(.46, .27, .21)*max(dot(N, WEST), 0.)*(1.-uDark*.75));
  c += alb*(beam(vPos, N)+windows(q, vPos.y)*1.15*uLit*(.45+.55*max(dot(N, normalize(vec3(0., .5, -sign(q.y)))), 0.)));
  vec3 f = vPos-FIRE; c += alb*vec3(1., .33, .07)*uFire*1.5/(1.+dot(f, f)*.6);
  if (wet > 0.) { vec3 r = reflect(d, vec3(0., 1., 0.)); r.xz += (texture(uNoise, vRaw.xz/7.+uTime*.05).ba-.5)*.10; c = mix(c, heaven(normalize(vec3(r.x, abs(r.y), r.z)))*.72, wet); }
  o = vec4(out_(air(c, vPos)), 1.);
}`;

export const TRAIN_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
uniform mat4 uP, uM, uW; out vec3 vPos, vNor; out vec4 vCol;
void main(){ vPos = (uW*vec4(aPos, 1.)).xyz; vNor = mat3(uW)*aNor; vCol = aCol; gl_Position = uP*(uM*vec4(vPos, 1.)); }`;
/** The driving wheels: each at its axle, on this side or the other, where the cranks stand a quarter turn on. */
export const WHEEL_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aMany;
uniform mat4 uP, uM; uniform float uSpin; out vec3 vPos, vNor; out vec4 vCol;
void main(){ float a = uSpin+step(aMany.z, 0.)*1.5708, c = cos(a), s = sin(a); mat2 R = mat2(c, s, -s, c); vPos = vec3(aMany.xy+R*aPos.xy, (.98+aPos.z)*aMany.z); vNor = vec3(R*aNor.xy, aNor.z*aMany.z); vCol = aCol; gl_Position = uP*(uM*vec4(vPos, 1.)); }`;
export const TRAIN_FS = `${AIR}
in vec3 vPos, vNor; in vec4 vCol; uniform sampler2D uNumber; out vec4 o;
/** What polished paint shows: the sky, the firs in front of it, and the snow. */
vec3 round_(vec3 r, float rough, vec3 snow){
  float az = atan(r.z, r.x), edge = .13+.34*texture(uNoise, vec2(az*.42+uGo*2., .3)).g+.10*texture(uNoise, vec2(az*1.7+uGo*8., .6)).b, w = .05+rough*.5;
  vec3 wood = mix(vec3(.012, .018, .028), snow*.42, smoothstep(.42, .62, texture(uNoise, vec2(az*1.9+uGo*8., r.y*1.6)).b)*.7);
  return mix(mix(snow*.62, wood, smoothstep(-w, w, r.y-.02)), heaven(normalize(r+vec3(0., rough*.3, 0.)))*2.1, smoothstep(-w, w, r.y-edge));
}
/** Rows of rivets: d across the row, t along it. */
vec2 rivet(float d, float t){ vec2 q = vec2(d, (fract(t/.085+.5)-.5)*.085); return length(q) < .017 ? q/.017 : vec2(0.); }
void main(){
  vec3 N = normalize(vNor), d = normalize(vPos-uEye), alb = vCol.rgb, glow = vec3(0.); float k = floor(vCol.a+.5), gloss = .5, metal = 0., rough = .35, px = length(fwidth(vPos))*.7;
  if (dot(N, d) > 0.) N = -N;
  float a = texture(uNoise, vPos.xy*.21+vPos.z*.17).g, b = texture(uNoise, vPos.xz*1.1+vPos.y*.4).b;
  if (k == 2.) { metal = 1.; rough = .3; } else if (k == 3.) { gloss = .95; rough = .22; alb *= .8+.4*a; } else if (k == 11.) { metal = 1.; rough = .22; } else if (k == 10.) { N = normalize(N+vec3(b-.5, 0., a-.5)*2.5); gloss = .7; }
  else if (k == 5.) { gloss = .30; alb *= .82+.3*a; float s = abs(fract(vPos.y/.11)-.5); if (vPos.y < 1.84) alb *= mix(1., smoothstep(.0, .12, s), exp(-px*30.)*.5); }
  else if (k == 6.) {                                  // a lit window: a shade, a lamp, someone's head
    vec2 q = along(vPos); float n = floor(q.x/1.0909); float h = hash(vec2(n, 3.)); glow = vec3(1., .56, .21)*(.72+.30*h)*(.62+.55*smoothstep(1.86, 2.5, vPos.y)); glow *= mix(1., .35, step(h, .42)*(1.-smoothstep(.16, .19, length(vec2((fract(q.x/1.0909)-.5)*1.09+(h-.2)*.5, vPos.y-2.08)*vec2(1., .85))))); glow = mix(glow, vec3(.75, .33, .10), step(2.62-.5*fract(h*7.), vPos.y)*step(vPos.y, 3.)); alb = vec3(.02);
  } else if (k == 7.) { alb *= .9+.1*b; gloss = 0.; }
  else if (k == 9.) { float r = length(vPos.yz-LAMP.yz); glow = vec3(1., .86, .60)*(.25+uLit*(2.6-6.*r)); }
  else if (k == 12.) {
    vec2 q = vPos.x > .1 ? vec2((.19-vPos.z)/.38, (vPos.y-1.80)/.23) : vPos.x > -1. ? vec2((.49-vPos.z)/.32, (vPos.y-2.63)/.18) : vec2(vPos.z > 0. ? (vPos.x+14.4)/1.9 : (-12.5-vPos.x)/1.9, (vPos.y-1.42)/.44);
    vec3 t = texture(uNumber, vec2(q.x, 1.-q.y)).rgb; alb = vPos.x > -1. ? mix(vec3(.05, .03, .02), vec3(.92, .72, .36), t.r) : mix(vec3(.030, .032, .037), vec3(.72, .62, .42), t.r); if (vPos.x > -1. && vPos.x < .1) glow = alb*vec3(1., .8, .5)*.5*uLit; gloss = .25;
  } else if (k == 16.) { glow = vec3(1., .46, .14)*(.30+.34*uFire)*(.35+.9*smoothstep(2.75, 2.0, vPos.y))*(1.-.75*(1.-smoothstep(.17, .20, length(vec2(vPos.x+7.75, (vPos.y-2.12)*.8))))); alb = vec3(.01); }
  if ((k == 4. || (k == 1. && vPos.x < -9.9 && abs(vPos.z) > 1.24 && vPos.y > .98)) && px < .03) {
    float y0 = k == 4. ? min(abs(vPos.y-1.33), abs(vPos.y-2.86)) : min(min(abs(vPos.y-1.04), abs(vPos.y-2.20)), abs(vPos.y-1.36)), x0 = k == 4. ? min(abs(vPos.x+7.05), abs(vPos.x+9.05)) : abs(fract((vPos.x+9.95)/1.65+.5)-.5)*1.65;
    vec2 v = rivet(y0, vPos.x)+rivet(x0, vPos.y).yx; float on = smoothstep(.03, .006, px); N = normalize(N+vec3(v.y, sign(vPos.y-1.6)*v.x, 0.)*.7*on);
  }
  // snow that has settled where nothing is warm
  float lie = smoothstep(.72, .96, vNor.y)*smoothstep(.34, .56, a*.6+b*.4)*(k == 1. ? 1. : 0.)*(vPos.y > 1.2 && vPos.x > -6.9 && abs(vPos.z) < .9 ? 0. : 1.)*(vPos.y > .3 ? 1. : 0.); alb = mix(alb, vec3(.66, .73, .83), lie*.85); gloss *= 1.-lie;
  vec3 up = heaven(vec3(0., 1., 0.)), side = heaven(normalize(vec3(N.x, .22, N.z)+1e-3)), snow = up*1.7+side*.3; float low = smoothstep(.2, 1.4, vPos.y);
  vec3 light = mix(snow*.8*low+.02, up*2.6+side*.5, N.y*.5+.5)+vec3(1.25, .74, .56)*max(dot(N, WEST), 0.)*(1.-uDark*.7)*mix(.45, 1., low);
  vec3 r = reflect(d, N), sky = round_(r, rough, snow)*mix(.55, 1., low);
  sky += vec3(1.9, .95, .62)*pow(max(dot(r, WEST), 0.), mix(26., 8., rough))*(1.-uDark*.7); float f = .085+.90*pow(1.-max(dot(-d, N), 0.), 4.);
  vec3 c = alb*light*(1.-metal*.75)+sky*mix(vec3(f*gloss), alb*1.5, metal);
  vec3 w = FIRE-vPos; float e = dot(w, w); w /= sqrt(e); c += (alb*(.4+.6*max(dot(N, w), 0.))+.10*gloss*pow(max(dot(r, w), 0.), 6.)+metal*.25*pow(max(dot(r, w), 0.), 3.))*vec3(1., .33, .07)*uFire*4.2/(1.+e*.8);
  if (vPos.x > .9) c += alb*beam(vPos, N)*.4;
  c = c+glow; c = air(c, vPos); o = vec4(out_(c), 1.);
}`;

/** Flakes in a box that goes with the camera, each as long as it moves while one looks. */
export const FLAKE_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aSeed;
uniform mat4 uP, uM; uniform vec3 uEye, uFall, uSpeed; uniform vec2 uScreen; uniform float uBox, uTime, uGrain, uMuch; out vec2 vV; out vec3 vAt; out float vA;
void main(){
  vec3 s = abs(aSeed.xyz), p = s*uBox+uFall*(.75+.5*abs(aSeed.w))+vec3(sin(uTime*.9+s.x*40.), 0., cos(uTime*.7+s.y*40.))*.25; p = mod(p-uEye, uBox)-uBox*.5; float edge = max(max(abs(p.x), abs(p.y)), abs(p.z))/uBox*2.; p += uEye;
  vec4 a = uM*vec4(p, 1.), b = uM*vec4(p+uSpeed*.02, 1.); vV = aV; vAt = p; vA = 0.; gl_Position = vec4(2., 2., 2., 1.); if (a.z > -.35 || b.z > -.2) return;
  vec4 A = uP*a, B = uP*b; vec2 h = (B.xy/B.w-A.xy/A.w)*uScreen*.5; float l = length(h); vec2 t = l > .01 ? h/l : vec2(1., 0.), n = vec2(-t.y, t.x);
  float r = (.013+.017*abs(aSeed.w))*uGrain*uP[1][1]*uScreen.y*.5/A.w, w = max(r, .9), big = min(w, 26.); vA = (1.-smoothstep(.8, 1., edge))*min(1., r/.9)*(w/(w+min(l, 60.)*.5))*mix(1., .30, smoothstep(5., 22., w))*uMuch;
  A.xy += (t*aV.x*(big+min(l, 60.)*.5)+n*aV.y*big)/uScreen*2.*A.w; gl_Position = A;
}`;
export const FLAKE_FS = `${AIR}
in vec2 vV; in vec3 vAt; in float vA; out vec4 o;
void main(){ vec3 up = heaven(vec3(0., 1., 0.)), c = up*3.4+vec3(.10, .11, .14)+beam(vAt, vec3(0., 1., 0.))*2.4+windows(along(vAt), vAt.y)*.9; float a = vA*smoothstep(1., .35, length(vV)); o = vec4(toSrgb(c)*a, a); }`;

/** Steam: soft balls of it, lit from above by the sky, from below by the fire, and by the lamp where they cross it. */
export const PUFF_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aLook; // place and size; age, its own number, cover, warmth
uniform mat4 uP, uM; out vec2 vV; out vec3 vAt; flat out vec4 vLook;
void main(){ vec4 e = uM*vec4(aAt.xyz, 1.); vec3 X = vec3(uM[0].x, uM[1].x, uM[2].x), Y = vec3(uM[0].y, uM[1].y, uM[2].y); vV = aV; vLook = aLook; vAt = aAt.xyz+(X*aV.x+Y*aV.y)*aAt.w; e.xy += aV*aAt.w; gl_Position = uP*e; }`;
export const PUFF_FS = `${AIR}
in vec2 vV; in vec3 vAt; flat in vec4 vLook; out vec4 o;
void main(){
  float r = length(vV); if (r > 1. || vLook.z < .003) discard; float s = vLook.y*37., a = s+vLook.x*(fract(s)-.5)*1.6; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a))*vV;
  float n = texture(uNoise, q*.17+fract(s*vec2(.37, .71))).r*.6+texture(uNoise, q*.36+fract(s*vec2(.13, .57))-vLook.x*.12).g*.4, h = smoothstep(.30, .72, n+(1.-r*r)*.42-.16)*smoothstep(1., .45, r);
  float A = min(h*1.25, 1.)*vLook.z*smoothstep(-.25, .7, vAt.y); vec3 N = normalize(vec3(vV.x, vV.y+(n-.5)*1.4, .5)), up = heaven(vec3(0., 1., 0.));
  vec3 c = up*(2.3+2.6*N.y)+vec3(.10, .115, .15)+vec3(.62, .30, .22)*(1.-uDark*.6)*(.35+.4*N.y+.3*n)*.62; c *= .72+.5*n;
  vec3 f = vAt-FIRE; c += vec3(1., .36, .09)*uFire*(vLook.w*.9+2.2/(1.+dot(f, f)*.5)); c += beam(vAt, vec3(0., 1., 0.))*.9+windows(along(vAt), vAt.y)*.35;
  c = air(c, vAt); o = vec4(toSrgb(c/(1.+max(c-.6, 0.)*.6))*A, A);
}`;

/** The lamp's light in the falling snow: a cone, faint at its sides; and the glare when one looks into it. */
export const CONE_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; uniform mat4 uP, uM; out vec3 vPos, vNor;
void main(){ vPos = aPos; vNor = aNor; gl_Position = uP*(uM*vec4(aPos, 1.)); }`;
export const CONE_FS = `${AIR}
in vec3 vPos, vNor; out vec4 o;
void main(){ vec3 d = normalize(vPos-uEye); float x = vPos.x-LAMP.x, e = abs(dot(normalize(vNor), d)), n = texture(uNoise, vec2(vPos.x*.05-uTime*.10, vPos.y*.11+uTime*.05)).g; float a = pow(e, 1.7)*exp(-x/15.)*(.55+.8*n)*.34*uLit*smoothstep(0., .5, x)*smoothstep(1.5, 6., length(vPos-uEye)); o = vec4(vec3(1., .78, .50)*a, 0.); }`;
export const GLARE_VS = `
layout(location=0) in vec2 aPos; uniform mat4 uP, uM; uniform vec4 uAt; out vec2 vV;
void main(){ vec4 e = uM*vec4(uAt.xyz, 1.); vV = aPos; e.xyz *= .97; e.xy += aPos*uAt.w; gl_Position = uP*e; }`;
export const GLARE_FS = `
in vec2 vV; uniform float uMuch; out vec4 o;
void main(){ float r = length(vV); if (r > 1.) discard; float a = pow(1.-r, 3.)*.55+.9*exp(-r*r*70.)+.10*(1.-smoothstep(.0, .035, abs(r-.55)))*0.; o = vec4(vec3(1., .80, .52)*a*uMuch, 0.); }`;

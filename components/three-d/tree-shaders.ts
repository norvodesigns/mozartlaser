// What the graphics chip runs for the Christmas coin: a table before a window on a night with snow, glass balls in their paper, and a
// little fir whose lights come on one after the other.

import { COMMON } from './kit-shaders';

const AIR = `${COMMON}
uniform sampler2D uNoise, uRoom; uniform float uTime, uLamp, uDay, uLit, uBright, uLid, uSeam; uniform vec3 uFrom; uniform vec4 uStar; uniform highp sampler2DShadow uShade; uniform mat4 uCast;
const vec3 KEY = vec3(.500, .626, .598), TREE = vec3(.55, 0., -10.);
vec3 out_(vec3 c){ c = c/(1.+max(c-.60, 0.)*.62); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
float shadow(vec3 p){
  vec4 q = uCast*vec4(p, 1.); vec3 u = q.xyz*.5+.5; vec2 e = min(u.xy, 1.-u.xy); if (min(e.x, e.y) < .004 || u.z > 1.) return 1.;
  float a = hash(gl_FragCoord.xy)*6.28; vec2 r = vec2(cos(a), sin(a))*.0030, w = vec2(-r.y, r.x)*.55; u.z -= .0022; return .25*(texture(uShade, vec3(u.xy+r, u.z))+texture(uShade, vec3(u.xy-r, u.z))+texture(uShade, vec3(u.xy+w, u.z))+texture(uShade, vec3(u.xy-w, u.z)));
}
float on(float t){ return smoothstep(t-.012, t+.012, uLit)*uBright; }
/** How much of the light comes into the box, once the lid is over it: uLid is how far it still stands open, from the left. */
float open_(vec3 p){ if (p.y > 2.32 || abs(p.x) > 3.56 || p.z > -.19 || p.z < -5.12) return 1.; float d = mix(.42, 1., smoothstep(.4, 2.0, p.y)); return d*(uLid > 7.4 ? 1. : smoothstep(-2.6, 2.4, uLid-3.75-p.x)*smoothstep(0., 2.6, uLid)); }
/** The window's picture, from a place in a direction. */
vec3 far_(vec3 p, vec3 d, float lod){ float t = (-19.-p.z)/min(d.z, -.02); vec2 h = (p+d*t).xy; vec3 c = textureLod(uRoom, vec2((h.x+40.)/80., (44.-h.y)/52.), lod).rgb; float cold = smoothstep(.0, .05, c.b-c.r*1.15); return mix(c*mix(.45, .85, max(uLamp, uDay)), mix(c*c*vec3(1.35, 1.55, 1.75)+c*vec3(.10, .13, .20)+max(c.r-c.b*.72, 0.)*vec3(2.2, 1.5, .8), vec3(dot(c, vec3(.5)))*vec3(.92, 1., 1.10)*2.2+.10, uDay), cold); }
/** The whole room as a ball of glass sees it. */
vec3 room(vec3 p, vec3 R, float lod){
  float side = atan(R.x, abs(R.z)); vec3 back = mix(vec3(.012, .008, .006), vec3(.105, .068, .040), smoothstep(-.35, .55, R.y))*(.35+uLamp)*mix(.35, 1., smoothstep(.02, .09, abs(fract(side*.55+.31)-.5)))*mix(.5, 1., step(.45, R.y)+smoothstep(.5, .3, R.y)*step(-.15, R.y))+vec3(1.1, .72, .36)*uLamp*exp(-dot(vec2(side-.95, (R.y-.22)*1.5), vec2(side-.95, (R.y-.22)*1.5))*26.)+vec3(1.5, 1.12, .70)*uLamp*smoothstep(.955, .985, dot(R, KEY))+vec3(.30, .13, .04)*exp(-14.*dot(R.xy-vec2(-.5, -.12), R.xy-vec2(-.5, -.12)))*step(0., R.z)*(.3+uLamp)+uDay*vec3(.05, .055, .06);
  vec3 c = R.z < 0. ? mix(back, far_(p, R, lod), smoothstep(0., -.12, R.z)) : back;
  if (R.z < -.05 && p.z > -5.6) { vec3 h = p+R*((TREE.z-p.z)/R.z); vec2 q = vec2(h.x-TREE.x, h.y); float w = 4.05*(1.-(q.y-1.9)/7.45); if (q.y > 1.7 && q.y < 9.3 && abs(q.x) < w) { vec2 g = q*vec2(.80, .95), i = floor(g), f = fract(g)-.5-.5*(vec2(hash(i), hash(i+7.))-.5); c = mix(c, vec3(.010, .026, .013), .92)+vec3(1.9, 1.15, .45)*on(clamp((q.y-1.9)/7.4, 0., 1.))*smoothstep(.17, .06, length(f)); } }
  else { vec2 g = R.xy*3.3+p.xy*.7, i = floor(g), f = fract(g)-.5-.6*(vec2(hash(i+3.), hash(i+11.))-.5); c += vec3(1.5, .9, .35)*on(.5)*step(.62, hash(i))*smoothstep(.16, .05, length(f))*(p.z < -5.6 ? 1. : .25); }
  if (R.y < 0. && p.y < 6. && p.z > -8.) c = mix(c, vec3(.070, .036, .019)*(.25+uLamp*1.1+uDay*.6)*(.35+1.1*exp(R.y*1.4)*texture(uNoise, R.xz/max(-R.y, .2)*.3).r), smoothstep(-.05, -.30, R.y));
  vec3 s = uStar.xyz-p; float l = length(s); if (uStar.w > 0.) c += vec3(2.4, 1.8, 1.0)*uStar.w*smoothstep(1.-.10/max(l*l, .3), 1., dot(R, s/l)); return c;
}
/** What comes in under the lid: days and nights, one after the other. */
vec3 seam(){ float t = uSeam*2.4; return mix(vec3(.20, .30, .60), mix(vec3(1.15, 1.10, 1.), vec3(1.35, .72, .30), .5+.5*sin(t*2.9)), smoothstep(-.8, .8, sin(t*6.283))); }
vec3 light_(vec3 N, vec3 p, float thin, float ao){
  vec3 c = mix(vec3(.075, .050, .034), vec3(.120, .098, .085), N.y*.5+.5)*(.30+.80*uLamp)+uDay*mix(vec3(.12, .12, .12), vec3(.34, .37, .40), N.y*.5+.5); c *= ao;
  float n = dot(N, KEY); if (uLamp > 0. && (n > 0. || thin > 0.)) c += vec3(2.05, 1.52, .98)*uLamp*shadow(p)*(max(n, 0.)+thin*max(-n, 0.));
  float b = dot(N, vec3(0., .36, -.933)); c += (mix(vec3(.055, .10, .21), vec3(.55, .60, .66), uDay)*max(b*.8+.2, 0.))*mix(.4, 1., ao);
  vec3 d = TREE+vec3(0., 4.6, 2.2)-p; float r = dot(d, d); d /= sqrt(r); c += vec3(1.55, .84, .30)*uBright*min(uLit*1.3, 1.)*max(dot(N, d)*.75+.25, 0.)/(1.+r*.034)*mix(.5, 1., ao);
  if (uStar.w > 0.) { d = uStar.xyz-p; r = dot(d, d); d /= sqrt(r+1e-4); c += vec3(1.7, 1.2, .62)*uStar.w*max(dot(N, d)*.8+.2, 0.)/(.22+r*.55); } c *= open_(p);
  if (uSeam > 0. && p.y < 2.32 && p.z > -5.2 && p.z < 0.) { vec3 day = seam(); d = vec3(clamp(p.x, -3.3, 3.3), 2.26, -5.05)-p; r = dot(d, d); c += day*uSeam*max(dot(N, d/sqrt(r+1e-4))*.7+.3, 0.)*.55/(.25+r); d = vec3(clamp(p.x, -3.3, 3.3), 2.26, -.22)-p; r = dot(d, d); c += day*uSeam*max(dot(N, d/sqrt(r+1e-4)), 0.)*1.5/(.6+r); } return c;
}
`;

export const THING_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; uniform mat4 uP, uM, uPlace; out vec3 vAt, vPos, vNor, vTone; flat out float vKind;
void main(){ vAt = aPos; vec4 p = uPlace*vec4(aPos, 1.); vPos = p.xyz; vNor = mat3(uPlace)*aNor; vTone = aCol.rgb; vKind = aCol.a; gl_Position = uP*(uM*p); }`;
export const THING_FS = `${AIR}
in vec3 vAt, vPos, vNor, vTone; flat in float vKind; out vec4 o;
float rect(vec2 p, vec2 m, vec2 h){ vec2 d = abs(p-m)-h; return length(max(d, 0.))+min(max(d.x, d.y), 0.); }
void main(){
  vec3 N = normalize(vNor), alb = vTone, V = normalize(uFrom-vPos), add_ = vec3(0.); if (dot(N, V) < 0.) N = -N; float k = vKind, thin = 0., ao = 1.; vec3 R = reflect(-V, N); float f = pow(1.-max(dot(N, V), 0.), 5.);
  if (k < .5) {
    float row = floor(vPos.z/3.9+.4), z = fract(vPos.z/3.9+.4); vec2 q = vec2(vPos.x*.030+row*.37, vPos.z*.21); float g = texture(uNoise, q).r, h = texture(uNoise, q*vec2(1.6, 7.)).a; alb *= .55+.75*g+.45*h; alb *= mix(.35, 1., smoothstep(0., .012, z)*smoothstep(1., .988, z)); alb *= .85+.3*hash(vec2(row, 3.));
    ao = mix(.28, 1., smoothstep(-.05, 1.7, rect(vPos.xz, vec2(0., -2.65), vec2(3.75, 2.65))))*mix(.35, 1., smoothstep(.2, 1.3, length(vPos.xz-vec2(2.42, 1.70))))*mix(.35, 1., smoothstep(.12, .9, length(vPos.xz-vec2(-1.72, 1.62))))*mix(.3, 1., smoothstep(1.1, 3.2, length(vPos.xz-TREE.xz)));
    float s = texture(uNoise, vPos.xz*.21).g; vec3 rr = normalize(R+vec3(h-.5, 0., g-.5)*.10); vec3 e = far_(vPos, normalize(vec3(rr.xy, min(rr.z, -.1))), 4.5); vec3 hit = vPos+rr*((TREE.z-vPos.z)/min(rr.z, -.05)); e += vec3(1.1, .62, .22)*uBright*min(uLit*1.2, 1.)*exp(-pow((hit.x-TREE.x)/2.6, 2.))*smoothstep(9.8, 5., hit.y)*.8; add_ = e*(.035+.55*f)*(.7+.6*s)*ao;
  } else if (k < 1.5) { float w = texture(uNoise, vAt.xy*vec2(.9, .12)+vAt.z*.13).a, c = texture(uNoise, vAt.xz*.33+vAt.y*.21).g; alb *= .75+.4*w+.2*c; float e = max(smoothstep(.10, .0, abs(vAt.y-2.25)), smoothstep(.09, .0, abs(abs(vAt.x)-3.75))*step(-.01, vAt.z)); alb = mix(alb, vec3(.24, .155, .085), smoothstep(.52, .70, e*.55+w*.45)*.75); add_ = room(vPos, R, 5.)*(.03+.3*f)*.5; }
  else if (k < 2.5) { alb *= .8+.4*texture(uNoise, vAt.xz*vec2(.2, .9)+vAt.y*.6).a; if (vPos.y < 2.27 && vPos.z < -5.) add_ = seam()*uSeam*2.2*smoothstep(2.17, 2.235, vPos.y); }
  else if (k < 3.5) { vec3 e = normalize(cross(dFdx(vPos), dFdy(vPos))); if (dot(e, V) < 0.) e = -e; float n = texture(uNoise, vPos.xz*.55+vPos.y*.4).g; N = normalize(mix(N, e, .42)+(n-.5)*.25); thin = .30; alb *= .90+.2*n; ao = mix(.55, 1., smoothstep(.6, 1.2, vPos.y)); if (vPos.z > -5.2 && vPos.z < -.19) { vec4 b[4] = vec4[4](vec4(-2.42, 1.74, -1.55, .98), vec4(2.55, 1.68, -1.45, .92), vec4(1.98, 1.56, -3.36, .92), vec4(-1.95, 1.5, -3.42, .86)); for (int i = 0; i < 4; i++) ao *= mix(.45, 1., smoothstep(b[i].w*.55, b[i].w*1.35, length(vPos.xz-b[i].xz))); } }
  else if (k < 4.5) {
    float milk = step(1.97, dot(vTone, vec3(1.))), silver = step(1.8, dot(vTone, vec3(1.)))*(1.-milk); float s = texture(uNoise, vAt.xy*.9+vAt.z).a; vec3 e = room(vPos, R, 1.5)*(vPos.z > -5.2 && vPos.z < 0. && vPos.y < 3.1 ? max(open_(vec3(vPos.x, 2.2, vPos.z)), 0.) : 1.);
    float soot = smoothstep(.1, -.75, N.y)*(vPos.z > -5.2 && vPos.z < 0. ? 1. : .5); vec3 tint = mix(alb*2.3, vec3(1.25, 1.28, 1.32), silver); if (milk < .5) { o = vec4(out_(e*mix(tint, vec3(1.), min(f+.03, 1.))*1.12*(1.-.65*soot)+alb*light_(N, vPos, 0., 1.)*mix(.55, .015, silver)*(.9+.2*s)), 1.); return; } thin = .15; add_ = e*(.05+.5*f);
  } else if (k < 5.5) { o = vec4(out_(room(vPos, R, 3.)*.62*open_(vPos)+alb*light_(N, vPos, 0., 1.)*.35), 1.); return; }
  else if (k < 6.5) { float w = texture(uNoise, vec2(atan(vPos.x-TREE.x, vPos.z-TREE.z)*1.2, vPos.y*.9)).a; alb *= .72+.45*w; ao = .75; }
  else if (k < 7.5) { ao = .6; }
  o = vec4(out_(alb*light_(N, vPos, thin, ao)+add_), 1.);
}`;
export const CAST_VS = 'layout(location=0) in vec3 aPos; uniform mat4 uP, uPlace; void main(){ gl_Position = uP*(uPlace*vec4(aPos, 1.)); }';
export const CAST_FS = 'void main(){}';

/** The coin. uBurn: how brightly the star on it glows. */
export const COIN_FS = `${AIR}
in vec3 vAt, vPos, vNor, vTone; flat in float vKind; uniform sampler2D uFace, uBack; uniform float uBurn; out vec4 o;
void main(){
  vec3 N = normalize(vNor), V = normalize(uFrom-vPos), alb, glow = vec3(0.); if (vKind > 9.5) { bool front = vKind < 10.5; vec2 u = .5+vec2(front ? vAt.x : -vAt.x, -vAt.y)/2.04; alb = (front ? texture(uFace, u) : texture(uBack, u)).rgb; float ink = smoothstep(.16, .05, alb.g); if (front) glow = vec3(1.5, .85, .34)*uBurn*ink*smoothstep(.24, .17, length(vAt.xy-vec2(0., .446))); alb *= 1.12; }
  else { float a = atan(vAt.y, vAt.x), w = texture(uNoise, vec2(a*.9, vAt.z*1.3)).a, g = texture(uNoise, vec2(a*4., vAt.z*3.)).g; alb = vTone*(.62+.5*w+.25*g); }
  vec3 R = reflect(-V, N); float f = pow(1.-max(dot(N, V), 0.), 5.), low = 1.; o = vec4(out_(alb*light_(N, vPos, 0., low)+(vec3(1.4, 1.05, .7)*uLamp*pow(max(dot(R, KEY), 0.), 16.)*.05+room(vPos, R, 5.)*.12*f)*open_(vPos)+glow), 1.);
}`;

/** Needles. aLook: which, how far out it stands, its nearest light and that one's turn; aRest: the other lights near it, and their turn. */
export const TWIG_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aTip; layout(location=3) in vec4 aAt; layout(location=4) in vec4 aTurn; layout(location=5) in vec4 aLook; layout(location=6) in vec2 aRest; uniform mat4 uP, uM; uniform float uLit; out vec3 vPos, vNor; out vec4 vHue;
vec3 spin(vec4 q, vec3 v){ return v+2.*cross(q.xyz, cross(q.xyz, v)+q.w*v); }
void main(){ vec3 p = spin(aTurn, aPos)*aAt.w+aAt.xyz; vPos = p; vNor = spin(aTurn, aNor); vHue = vec4(aTip, aLook.y*mix(.62, 1., aPos.x), smoothstep(aLook.w-.012, aLook.w+.012, uLit)*aLook.z+smoothstep(aRest.y-.15, aRest.y+.15, uLit)*aRest.x); vHue.y = aTip.y < 0. ? -1. : fract(aTip.y+aLook.x); gl_Position = uP*(uM*vec4(p, 1.)); }`;
export const TWIG_FS = `${AIR}
in vec3 vPos, vNor; in vec4 vHue; out vec4 o;
void main(){ vec3 N = normalize(vNor), out2 = normalize(vec3(vPos.x-TREE.x, 1.2, vPos.z-TREE.z)); N = normalize(N+out2*.8); float d = vHue.z, ao = mix(.12, 1., d*d); vec3 alb = vHue.y < 0. ? vec3(.10, .065, .035) : mix(vec3(.014, .062, .030), vec3(.040, .125, .050), vHue.y)*(.75+.65*vHue.x); float n = max(dot(N, KEY)*.7+.3, 0.);
  vec3 c = vec3(.085, .080, .078)*(.25+.8*uLamp)+uDay*vec3(.36, .39, .42)*(N.y*.5+.5)+vec3(1.55, 1.18, .80)*uLamp*n+vec3(.05, .10, .22)*max(-N.z*.8+.25, 0.)*2.; c *= ao; c += vec3(2.7, 1.55, .58)*uBright*vHue.w*.36*mix(.6, 1., ao); if (uStar.w > 0.) { vec3 s = uStar.xyz-vPos; float r = dot(s, s); c += vec3(2.4, 1.7, .9)*uStar.w*max(dot(N, s/sqrt(r))*.6+.4, 0.)/(.30+r*.60)*mix(.4, 1., ao); }
  o = vec4(out_(alb*c*2.1), 1.); }`;

export const BULB_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=3) in vec4 aAt; uniform mat4 uP, uM; out vec3 vNor; flat out float vTurn; void main(){ vNor = aNor; vTurn = aAt.w; gl_Position = uP*(uM*vec4(aAt.xyz+aPos, 1.)); }`;
export const BULB_FS = `${AIR} in vec3 vNor; flat in float vTurn; out vec4 o; void main(){ float e = on(vTurn)*(.92+.08*sin(uTime*2.+vTurn*90.)); o = vec4(out_(mix(vec3(.10, .085, .065)*(.3+uLamp+uDay), vec3(3.2, 2.1, .95), e)), 1.); }`;

/** A soft light in the air about something that shines. aAt: where and how big; aHow: its turn (more than one: always on), and how bright. */
export const GLOW_VS = `
layout(location=0) in vec2 aXY; layout(location=1) in vec4 aAt; layout(location=2) in vec2 aHow; uniform mat4 uP, uM; uniform float uLit, uBright, uSize; out vec2 vUv; flat out float vMuch; void main(){ vUv = aXY; vMuch = aHow.x > 1. ? aHow.y : aHow.y*uBright*smoothstep(aHow.x-.012, aHow.x+.012, uLit); vec4 p = uM*vec4(aAt.xyz, 1.); p.z += .10; p.xy += aXY*aAt.w*uSize; gl_Position = vMuch < .004 ? vec4(2., 2., 2., 1.) : uP*p; }`;
export const GLOW_FS = `${COMMON} in vec2 vUv; flat in float vMuch; uniform float uRays; out vec4 o; void main(){ float r = length(vUv); if (r > 1.) discard; float a = exp(-r*r*7.)*.42+.030/(r*r*3.+.05)*(1.-r)*(1.-r); if (uRays > 0.) { float t = atan(vUv.x, vUv.y), w = pow(abs(cos(t*2.)), 90.)+.45*pow(abs(cos(t*2.+1.5708)), 90.); a += uRays*w*pow(1.-r, 2.4)*.8; } o = vec4(vec3(1., .66, .30)*a*vMuch, 0.); }`;
export const STAR_FS = `${AIR} in vec3 vAt, vPos, vNor, vTone; flat in float vKind; uniform float uMuch; out vec4 o; void main(){ vec3 N = normalize(vNor); float r = length(vAt.xy), k = .55+.45*dot(N, normalize(vec3(-.35, .55, .76))); o = vec4(out_(mix(vec3(1.75, 1.05, .46)*k, vec3(3.4, 2.7, 1.7), smoothstep(.75, .05, r)*.75)*uMuch), 1.); }`;

/** The window, and the snow outside it. */
export const BACK_FS = `${AIR}
uniform vec2 uView; uniform float uDpr; uniform vec3 uCam; uniform mat3 uTurn; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 d = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)); vec3 c = far_(uFrom, d, 0.); float cold = smoothstep(.0, .05, c.b-c.r*1.12);
  if (cold > 0. && d.z < -.02) { vec2 h = (uFrom+d*((-26.-uFrom.z)/d.z)).xy; for (int i = 0; i < 3; i++) { float q = float(i), s = 2.6+q*1.7; vec2 g = h/s+vec2(.25*sin(uTime*.22+q*2.+h.y*.12), uTime*(.34-.05*q)+q*7.3), e = floor(g), f = fract(g)-.5; vec2 m = .30*vec2(hash(e+q*17.)-.5, hash(e+q*29.+3.)-.5)*2.; float r = .030+.050*hash(e+5.)*hash(e+9.); c += cold*vec3(.42, .50, .62)*mix(.8, 1.2, uDay)*smoothstep(r, r*.45, length(f-m))*step(.32, hash(e+q*5.))*(.62-.15*q); } }
  float w = uBright*min(uLit*1.2, 1.)*(1.-.88*cold); vec3 h2 = uFrom+d*((-16.-uFrom.z)/min(d.z, -.02)); c += vec3(.16, .085, .028)*w*exp(-dot(h2.xy-vec2(.55, 5.), h2.xy-vec2(.55, 5.))*.012); o = vec4(out_(c*1.12), 1.); }`;

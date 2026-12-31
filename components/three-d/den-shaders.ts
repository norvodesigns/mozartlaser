// What the graphics chip runs for the home in the ground: a garden at dusk, and the room behind the round door. Everything is in
// metres, the door's middle at .09, .77, 0; the garden has z above nought and the room has it below (den-build).

import { COMMON } from './kit-shaders';

const AIR = `${COMMON}
uniform sampler2D uNoise; uniform float uTime, uOpen, uDay, uWake; uniform vec3 uFrom, uHi, uLo, uSkyHi, uSkyLo; uniform vec4 uGlow, uHole; // uGlow: lanterns, windows, fire, candle
uniform highp sampler2DShadow uShadeSun, uShadeWax; uniform mat4 uCastSun, uCastWax; uniform vec3 uSun, uWax;
const vec2 DOOR = vec2(.09, .77); const vec3 WARM = vec3(1.55, .72, .235), WEST = vec3(.72, .10, -.68);
vec3 out_(vec3 c){ c = c/(1.+max(c-.60, 0.)*.60); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
float shadow(highp sampler2DShadow t, mat4 m, vec3 p, float soft, float off){
  vec4 q = m*vec4(p, 1.); if (q.w <= 0.) return 1.; vec3 u = q.xyz/q.w*.5+.5; vec2 e = min(u.xy, 1.-u.xy); if (min(e.x, e.y) < .004 || u.z > 1.) return 1.;
  float a = hash(gl_FragCoord.xy)*6.28, s = 0.; vec2 r = vec2(cos(a), sin(a))*soft; u.z -= off;
  s += texture(t, vec3(u.xy+r, u.z)); s += texture(t, vec3(u.xy-r, u.z)); s += texture(t, vec3(u.xy+vec2(-r.y, r.x)*.5, u.z)); s += texture(t, vec3(u.xy+vec2(r.y, -r.x)*.5, u.z)); return s*.25;
}
/** The evening sun through a round window with a cross in it, as it falls on the wall over the shelf. */
float pane(vec3 p){ vec2 q = (p.xy-uSun.xy*((p.z+4.30)/uSun.z)-vec2(-.132, 1.560)); float r = length(q), w = .007; return smoothstep(.480+w, .480-w, r)*smoothstep(.009-w, .009+w, abs(q.x))*smoothstep(.009-w, .009+w, abs(q.y))*(.86+.14*textureLod(uNoise, q*1.3, 1.).r); }
void lamp(vec3 at, vec3 k, float near, vec3 p, vec3 N, vec3 R, float thin, inout vec3 c, inout vec3 s){ vec3 d = at-p; float r = dot(d, d), l = sqrt(r); d /= l; k /= near+r; float n = dot(N, d); c += k*(max(n, 0.)*.85+.15+thin*max(-n, 0.)); s += k*pow(max(dot(R, d), 0.), 18.); }
/** In the garden, or behind the door under the room's round ceiling. */
bool outside(vec3 p){ float v = 1.-p.x*p.x/3.80; return p.z > -.07 || v < 0. || p.y > 1.03+1.42*sqrt(max(v, 0.)); }
/** Everything stands in this light. thin: how much of it comes through from behind. */
vec3 lit(vec3 alb, vec3 N, vec3 p, float thin, float gloss, float ao){
  vec3 V = normalize(uFrom-p), R = reflect(-V, N), c, s = vec3(0.);
  if (outside(p)) {
    c = mix(uLo, uHi, N.y*.5+.5); c += uSkyLo*.34*(max(dot(N, WEST), 0.)+thin*max(-dot(N, WEST), 0.)+.5*pow(1.-max(dot(N, V), 0.), 3.)*max(dot(-V, WEST), 0.));
    lamp(vec3(1.0, .745, 2.5), WARM*uGlow.x*.70, .11, p, N, R, thin, c, s); lamp(vec3(2.11, 1.175, 1.86), WARM*uGlow.x*.70, .11, p, N, R, thin, c, s);
    if (p.z < 2.6) { lamp(vec3(1.82, .97, .30), WARM*uGlow.y*.20, .16, p, N, R, thin, c, s); lamp(vec3(-1.42, .90, .22), WARM*uGlow.y*.07, .08, p, N, R, thin, c, s); }
    if (uOpen > .01) { vec3 F = vec3(.12, .86, -2.5), d = F-p; float r = dot(d, d), w = .035+.075*max(p.z, 0.); vec2 q = (p+d*(p.z/(p.z-F.z))).xy-DOOR; d = normalize(d); float m = smoothstep(.74+w, .74-w, length(q))*smoothstep(-w, w, q.x+.75-1.5*(1.-min(uOpen*1.15, 1.)))*step(0., p.z); vec3 k = WARM*uGlow.z*7.*m/(1.2+r); float n = dot(N, d); c += k*(max(n, 0.)+.10+thin*max(-n, 0.)); s += k*pow(max(dot(R, d), 0.), 14.); lamp(vec3(DOOR, .25), WARM*uGlow.z*.30*uOpen, .5, p, N, R, thin, c, s); }
  } else {
    c = mix(mix(vec3(.215, .108, .052), vec3(.170, .108, .070), N.y*.5+.5), mix(vec3(.25, .205, .155), vec3(.40, .355, .29), N.y*.5+.5), uDay); c *= .72+.28*smoothstep(-4.6, -3.9, p.z+max(1.1-p.y, 0.)*.3);
    float nl = dot(N, uSun); if (uDay > .01 && (nl > 0. || thin > 0.)) { float sh = pane(p); if (sh > .002) sh *= shadow(uShadeSun, uCastSun, p, .0022, .0016); vec3 k = vec3(2.45, 1.68, 1.00)*uDay*sh; c += k*(max(nl, 0.)+thin*max(-nl, 0.)); s += k*pow(max(dot(R, uSun), 0.), 20.); }
    { vec3 F = vec3(.0, .34, -4.44), d = F-p; float r = dot(d, d), m = 1.; if (p.z > -4.31) { vec3 q = p+d*((p.z+4.30)/(p.z-F.z)), h = p+d*((p.z+4.095)/max(p.z-F.z, .01)); float w = .06+.10*max(p.z+4.3, 0.); m = smoothstep(w, -w, max(abs(q.x)-.45, q.y < .40 ? -1. : length(q.xy-vec2(0., .40))-.45)); if (p.z > -4.095) m *= smoothstep(1.10+w, 1.10-w, h.y); else if (p.y > 1.05) m = 0.; } d = normalize(d); float n = dot(N, d); vec3 k = WARM*uGlow.z*1.75*m/(.16+r*.55); c += k*(max(n, 0.)*.9+.10+thin*max(-n, 0.)); s += k*pow(max(dot(R, d), 0.), 14.); }
    if (uGlow.w > .01) { vec3 d = uWax-p; float r = dot(d, d), l = sqrt(r); d /= l; float n = dot(N, d); vec3 k = WARM*vec3(1., 1.06, 1.2)*uGlow.w*.066/(.0085+r)*(n > 0. || thin > 0. ? mix(.10, 1., shadow(uShadeWax, uCastWax, p, .0035, .0016)) : 1.); k = k/(1.+k*.16); c += k*(max(n, 0.)*.92+.05+thin*max(-n, 0.)); s += k*pow(max(dot(R, d), 0.), 26.); }
  }
  return (alb*c+gloss*s)*ao;
}
/** The air of the evening between here and there. */
vec3 airy(vec3 c, vec3 p){ if (!outside(p)) return c; float l = length(p-uFrom), a = 1.-exp(-max(l-4., 0.)*.014); return mix(c, uSkyLo*.55+uSkyHi*.5, a); }
/** The round hole in the wood through which the garden is seen: how much is left of what lies here. */
float left_(float later){ if (uHole.z <= 0.) return 1.; vec2 q = (gl_FragCoord.xy-uHole.xy); float a = atan(q.y, q.x), r = length(q)+(textureLod(uNoise, vec2(cos(a), sin(a))*.13+.5, 1.).g-.5)*uHole.w*.7+(textureLod(uNoise, q/uHole.w*.05, 0.).b-.5)*uHole.w*.7; return smoothstep(uHole.z-uHole.w*(.5+later), uHole.z+uHole.w*(.5-later), r); }
`;

export const THING_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; uniform mat4 uP, uM, uPlace; out vec3 vAt, vPos, vNor, vTone; flat out float vKind;
void main(){ vAt = aPos; vec4 p = uPlace*vec4(aPos, 1.); vPos = p.xyz; vNor = mat3(uPlace)*aNor; vTone = aCol.rgb; vKind = aCol.a; gl_Position = uP*(uM*p); }`;
/** 0 oak, 1 planks, 2 plain, 3 stone, 4 the front of the house, 5 metal (5.5 tea), 6 a lantern's glass, 7 bark, 8 petals, 9 leaves, 10 the room's walls, 11 its floor, 12 soot, 13 cloth, 14 glaze, 15 wax, 16 the plaque's edge. */
export const THING_FS = `${AIR}
in vec3 vAt, vPos, vNor, vTone; flat in float vKind; uniform float uInch, uDoor; out vec4 o;
void main(){
  vec3 N = normalize(vNor), alb = vTone, more = vec3(0.), V = uFrom-vPos, t = vAt*(uInch > .5 ? 1. : vPos.z < -3.95 ? 39.37 : 9.); float k = vKind, thin = 0., gloss = .02, ao = 1., keep = left_(0.); if (keep < .01) discard; if (dot(N, V) < 0.) N = -N; bool near = vPos.z < -3.95;
  if (k < .5) { vec2 q = near && abs(vNor.x) < .9 ? vec2(t.y+t.z, t.x) : vec2(t.x+t.z, t.y); float g = texture(uNoise, vec2(q.x*.17+.01*sin(q.y*.6), q.y*.012)).b, f = texture(uNoise, vec2(q.x*.9, q.y*.045)).a, h = texture(uNoise, vec2(q.x*2.6, q.y*.07)).a; alb *= .46+.50*g+.30*f+.34*h; alb = mix(alb, alb*vec3(.50, .43, .38), smoothstep(.62, .85, texture(uNoise, vec2(q.x*.55+.4, q.y*.009)).a)*.55); N = normalize(N+vec3(0., (f-.5)*.10, 0.)); gloss = .035; }
  else if (k < 1.5) { vec2 q = vec2(vAt.x+vAt.z*.7, vAt.y); float b = uDoor > .5 ? vAt.x/.125 : 0., g = texture(uNoise, vec2(q.x*2.2+floor(b)*.37, q.y*.16)).b, f = texture(uNoise, vec2(q.x*9., q.y*.55)).a; alb *= .46+.62*g+.42*f; if (uDoor > .5) { float e = abs(fract(b)-.5); alb *= (1.-.72*smoothstep(.455, .485, e))*(.82+.36*hash(vec2(floor(b), 2.))); N = normalize(N+vec3(sign(fract(b)-.5)*smoothstep(.40, .47, e)*.5, 0., 0.)); } gloss = .03; }
  else if (k < 2.5) {}
  else if (k < 3.5) { float g = texture(uNoise, vPos.xy*.9+vPos.z).g, f = texture(uNoise, vPos.xy*3.7+vPos.zx*2.).a; alb *= .52+.55*g+.42*f; alb = mix(alb, vec3(.105, .125, .050), smoothstep(.55, .78, texture(uNoise, vPos.xz*.7+vPos.y*.4).r)*.55*step(-.07, vPos.z)); N = normalize(N+(vec3(f, g, .5)-.5)*.30); }
  else if (k < 4.5) { // plaster, and the lit windows in it
    vec2 q = vPos.xy; float d = length(q-DOOR); if (d < .755 || q.y > 2.15-.25*(q.x-.25)*(q.x-.25)) discard; float a = length(q-vec2(1.82, .97)), b = length(q-vec2(-1.42, .90)), n = texture(uNoise, q*.35).r, f = texture(uNoise, q*2.4).a; alb *= (.62+.38*n+.16*f)*(1.-.45*smoothstep(.5, -.1, q.y)); ao = 1.-.5*smoothstep(.17, .0, d-1.02);
    if (a < .40 || b < .19) { bool big = a < .4; vec2 c = (big ? q-vec2(1.82, .97) : q-vec2(-1.42, .90))+(uFrom.xy-q)*.02; vec2 w = vec2(c.x+c.y, c.x-c.y)*(big ? 9.5 : 13.), e = abs(fract(w)-.5); float lead = smoothstep(.475, .44, max(e.x, e.y)), in_ = (big ? smoothstep(.40, .22, a) : smoothstep(.19, .10, b)); more = vec3(2.3, 1.12, .36)*uGlow.y*(.30+.75*in_*(.6+.8*texture(uNoise, c*.6+uTime*.003).g))*mix(.12, 1., lead)*(.86+.22*hash(floor(w))); alb = vec3(.02); gloss = .12; }
  }
  else if (k < 5.75) { vec3 R = reflect(-normalize(V), N); float sky = smoothstep(-.35, .75, R.y); vec3 e = vPos.z < -.07 ? mix(mix(vec3(.16, .07, .03), vec3(.10, .07, .05), sky), mix(vec3(.20, .15, .10), vec3(.78, .68, .54), sky), uDay)+WARM*uGlow.w*.9*pow(max(dot(R, normalize(uWax-vPos)), 0.), 6.) : mix(uLo, uHi*1.6, sky); if (k > 5.25) { more = e*.10; gloss = .5; } else { more = e*alb*1.35; alb *= .35; gloss = .9*alb.r*3.; } }
  else if (k < 6.5) { more = vec3(2.6, 1.45, .55)*uGlow.x*(.55+.9*exp(-dot(vAt.xz-vPos.xz, vAt.xz-vPos.xz)))*(.8+.2*max(dot(N, normalize(V)), 0.)); alb = vec3(.05); }
  else if (k < 7.5) { float a = atan(vNor.x, vNor.z), g = texture(uNoise, vec2(a*.62+vPos.y*.10, vPos.y*.10+vPos.x*.2)).b, f = texture(uNoise, vec2(a*1.9, vPos.y*.45)).a; alb *= .28+.95*g+.35*f; N = normalize(N+vec3(g-.5, 0., f-.5)*.7); }
  else if (k < 8.5) { thin = .75; gloss = .02; alb *= .94+.12*texture(uNoise, t.xy*.3+t.z*.2).a; }
  else if (k < 9.5) { thin = .55; gloss = .05; alb *= .85+.3*texture(uNoise, t.xy*.12+t.z*.1).b; }
  else if (k < 10.5) { // limewash on plaster, a hole where the hearth is
    if (vPos.z < -4.29 && max(abs(vPos.x)-.45, vPos.y < .40 ? -1. : length(vPos.xy-vec2(0., .40))-.45) < 0.) discard; vec2 q = abs(N.z) > .5 ? vPos.xy : vPos.zy; float n = texture(uNoise, q*.55).r, m = texture(uNoise, q*vec2(2.6, 2.0)).b, f = texture(uNoise, q*vec2(11., 9.)+n*.1).a; alb = mix(alb*vec3(.86, .82, .76), alb*vec3(1.06, 1.05, 1.03), n*.55+m*.45)*(.955+.09*f); N = normalize(N+vec3((m-.5)*.10+(f-.5)*.06, (n-.5)*.06, 0.)); ao = (1.-.35*smoothstep(.16, .0, vPos.y-1.22)*step(vPos.z, -4.2)*step(1.2, vPos.y))*mix(1., .55+.45*smoothstep(0., .45, 1.95-abs(vPos.x)), .5); }
  else if (k < 11.5) { float b = vPos.x/.15, i = floor(b), g = texture(uNoise, vec2(vPos.x*1.7+i*.37, vPos.z*.12+i*.21)).b; alb *= (.55+.75*g)*(.82+.34*hash(vec2(i, 3.)))*(1.-.7*smoothstep(.46, .49, abs(fract(b)-.5))); gloss = .06;
    vec2 q = vPos.xz-vec2(.10, -2.75); float r = length(q); if (r < .92) { float h = r/.075, j = floor(h), w = sin(atan(q.y, q.x)*r*95.+j*2.)*.5+.5, z = hash(vec2(j, 7.)); alb = (z < .3 ? vec3(.36, .115, .075) : z < .55 ? vec3(.52, .41, .25) : z < .8 ? vec3(.115, .165, .155) : vec3(.42, .24, .09))*(.62+.38*w)*(.65+.35*smoothstep(.5, .3, abs(fract(h)-.5))); gloss = 0.; } ao = .85; }
  else if (k < 12.5) { float g = texture(uNoise, vPos.xy*2.+vPos.z).g; alb *= .28+.6*g; more = vec3(1.2, .20, .02)*uGlow.z*smoothstep(.17, .03, vPos.y-.02)*smoothstep(.34, .02, abs(vPos.x))*(.4+1.2*texture(uNoise, vPos.xz*3.+uTime*.02).a); }
  else if (k < 13.5) { alb *= .72+.5*texture(uNoise, vAt.xy*5.+vAt.z*4.).a; alb += alb*.8*pow(1.-max(dot(N, normalize(V)), 0.), 3.); gloss = 0.; }
  else if (k < 14.5) { float g = texture(uNoise, t.xy*.05+t.z*.03).g; alb *= .84+.28*g; vec3 R = reflect(-normalize(V), N); more = (mix(vec3(.05, .025, .012), vec3(.20, .18, .15), uDay*smoothstep(-.1, .8, R.y)))*(.06+.6*pow(1.-max(dot(N, normalize(V)), 0.), 4.)); gloss = .55; if (uInch > .5 && alb.r < .65) alb *= mix(vec3(1.), vec3(.62, .70, .80), smoothstep(.02, .0, abs(fract(vAt.y*.5+.1)-.5)-.47)*0.); }
  else if (k < 15.5) { more = vec3(1.0, .44, .12)*uGlow.w*(.10+.95*smoothstep(3.2, 5.2, vAt.y)); thin = .4; gloss = .08; }
  else { float g = texture(uNoise, vec2(vAt.x+vAt.z*7., vAt.y*5.)*vec2(.09, .30)).a; alb *= .82+.36*g; }
  if (vPos.z > .02 && k < 9.5) ao *= .50+.50*smoothstep(-.05, .45, vPos.y+.11*min(vPos.z, 8.));
  vec3 c = airy(lit(alb, N, vPos, thin, gloss, ao)+more, vPos); o = vec4(out_(c), keep);
}`;
export const CAST_VS = 'layout(location=0) in vec3 aPos; uniform mat4 uP, uPlace; void main(){ gl_Position = uP*(uPlace*vec4(aPos, 1.)); }';
export const CAST_FS = 'void main(){}';

/** The plaque. The garden grows out from its door, and its burnt lines stay a little longer than the wood does. */
export const FACE_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP, uM, uPlace; out vec2 vAt; out vec3 vPos;
void main(){ vAt = aXY*vec2(3.922, 5.); vec4 p = uPlace*vec4(vAt, 0., 1.); vPos = p.xyz; gl_Position = uP*(uM*p); }`;
export const FACE_FS = `${AIR}
in vec2 vAt; in vec3 vPos; uniform sampler2D uFace; uniform mat4 uPlace; uniform float uNear; out vec4 o;
void main(){
  vec2 u = vec2(vAt.x/7.844+.5, .5-vAt.y*.1); vec3 alb = texture(uFace, u).rgb; float f = texture(uNoise, vAt*vec2(2.6, .16)).a, ink = smoothstep(.30, .10, dot(alb, vec3(.3, .6, .1))), a = max(left_(0.), ink*left_(.9)*smoothstep(0., .2, uHole.z)); if (a < .01) discard; alb *= 1.+uNear*(f-.5)*.14;
  // the lamps in the engraving come on
  vec2 q = u*vec2(924., 1178.); float g = 0.; g += smoothstep(46., 30., length(q-vec2(644., 653.)))*1.0; g += smoothstep(24., 13., length(q-vec2(320., 663.)))*.9; g += smoothstep(24., 8., length((q-vec2(603., 797.))*vec2(1., .8)))*1.1; g += smoothstep(26., 9., length((q-vec2(736., 754.))*vec2(1., .8)))*1.1; float h = exp(-dot(q-vec2(644., 653.), q-vec2(644., 653.))/9000.)+exp(-dot(q-vec2(603., 797.), q-vec2(603., 797.))/5000.)+exp(-dot(q-vec2(736., 754.), q-vec2(736., 754.))/5000.)+.4*exp(-dot(q-vec2(320., 663.), q-vec2(320., 663.))/2500.);
  vec3 c = lit(alb, normalize(mat3(uPlace)*vec3((f-.5)*.05, 0., 1.)), vPos, 0., .02, 1.); c += alb*vec3(2.2, 1.0, .30)*uWake*(g*1.25+h*.42);
  o = vec4(out_(c), a);
}`;

// ---------------------------------------------------------------- the garden

/** The sky after sunset, and the hills with a light here and there. */
export const SKY_FS = `${AIR}
uniform vec2 uView; uniform float uDpr; uniform vec3 uCam; uniform mat3 uTurn; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 d = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)); float h = max(d.y, 0.), w = max(dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(WEST.x, 0., WEST.z))), 0.);
  vec3 c = mix(uSkyLo*(.55+.75*w*w), uSkyHi, 1.-exp(-h*(4.6-1.6*w))); vec2 q = d.xz/(h+.16); float n = textureLod(uNoise, q*vec2(.035, .10)+uTime*.0005, 1.).r*.6+textureLod(uNoise, q*vec2(.11, .30)+uTime*.0009, 1.).g*.4; c = mix(c, mix(uSkyHi*1.5, vec3(1.0, .42, .26)*.8, w*exp(-h*2.4)), smoothstep(.50, .76, n)*.62*smoothstep(.02, .14, h));
  { vec2 s = vec2(atan(d.x, -d.z), d.y)*46., i = floor(s), f = fract(s)-.5; float b = hash(i+7.); vec2 e = f-(vec2(hash(i+3.), hash(i+5.))-.5)*.7; c += smoothstep(.72, 1., hash(i))*(.2+1.3*b*b*b)*vec3(.9, .95, 1.)*exp(-dot(e, e)*220.)*smoothstep(.22, .6, h)*(.8+.2*sin(uTime*2.+b*40.)); }
  float az = atan(d.x, -d.z), el = d.y/length(d.xz); for (int k = 0; k < 3; k++) { float f = float(k), a = az*(1.7+f*.9)+f*3.1, t = .118-.040*f+(textureLod(uNoise, vec2(a*.10, .2+f*.23), 0.).r-.5)*.115; float m = az*(26.-6.*f)+f*7., i = floor(m), z = hash(vec2(i, f)), r = z > .52 ? .5-.10*hash(vec2(i, 9.)) : 0.; vec2 e = vec2(fract(m)-.5, (el-t)*(26.-6.*f)-r*.45); float tree = r > 0. ? length(e)-r*(.72+.2*textureLod(uNoise, vec2(m, el*22.)*.2, 0.).a) : 1.; float in_ = max(smoothstep(.0014, -.0014, el-t), smoothstep(.05, -.05, tree));
    if (in_ > 0.) { float s = textureLod(uNoise, vec2(az*2.2+f, el*9.), 0.).g; vec3 g = mix(vec3(.030, .046, .034), vec3(.064, .080, .046), s)*mix(1.5, 1.0, f*.5)+uSkyLo*(.13-.045*f)*(1.+w); if (tree < 0.) g *= .72; vec2 l = vec2(az*(19.-4.*f)+f*5., (t-el)*(40.-8.*f)), j = floor(l); float on = hash(j+11.*f); if (on > .88 && l.y > .3 && l.y < 2.) { float e = length((fract(l)-.5)*vec2(1., .9)+(hash(j)-.5)*.4); g += vec3(1.5, .72, .22)*uGlow.y*(smoothstep(.075, .035, e)+.10*exp(-e*e*40.)); } c = mix(c, g, in_); } }
  o = vec4(out_(c), 1.);
}`;
export const LAND_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; uniform mat4 uP, uM; out vec3 vPos, vNor; out float vHill;
void main(){ vPos = aPos; vNor = aNor; vHill = aCol.a; gl_Position = uP*(uM*vec4(aPos, 1.)); }`;
export const LAND_FS = `${AIR}
in vec3 vPos, vNor; in float vHill; out vec4 o;
float path(float z){ return .09+.14*smoothstep(0., 1.2, z)-.75*smoothstep(1.2, 5., z); }
void main(){
  vec3 p = vPos, N = normalize(vNor); vec2 q = p.xz; float n = texture(uNoise, q*.13).r, m = texture(uNoise, q*.55).g, f = texture(uNoise, q*vec2(3.1, 2.3)+p.y).a, b = texture(uNoise, vec2(q.x*4.5+q.y, (q.y-p.y)*1.1)).a; vec3 alb = mix(vec3(.040, .066, .022), vec3(.115, .140, .045), n*.35+f*.4+b*.35)*(.70+.55*m); float gloss = .0, ao = 1., off = abs(q.x-path(q.y)), half_ = .44+.34*smoothstep(0., 5., q.y);
  if (vHill < .5) {
    float k = smoothstep(half_+.10, half_-.08, off+(m-.5)*.30); if (k > .001) { // flat stones set in moss
      vec2 g = q*vec2(3.3, 4.1)+vec2(m*.4, 0.), i = floor(g), r = fract(g); float d1 = 9., d2 = 9.; vec2 c1 = vec2(0.), id = i; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(float(x), float(y)); vec2 e = c+.5+(vec2(hash(i+c), hash(i+c+17.))-.5)*.72-r; float d = dot(e, e); if (d < d1) { d2 = d1; d1 = d; c1 = e; id = i+c; } else if (d < d2) d2 = d; }
      float e = sqrt(d2)-sqrt(d1), s = smoothstep(.05, .15, e); vec3 st = mix(vec3(.20, .185, .165), vec3(.34, .31, .27), hash(id+3.))*(.70+.35*f+.25*b); alb = mix(alb, mix(vec3(.045, .058, .024), st, s), k); N = normalize(N+k*s*vec3(-c1.x*.55*smoothstep(.40, .05, e), 0., -c1.y*.55*smoothstep(.40, .05, e))+k*(vec3(f, .5, b)-.5)*.16); gloss = k*s*.075; ao = mix(1., .55+.45*smoothstep(.0, .22, e), k); }
    ao *= .62+.38*smoothstep(.0, .9, q.y);
  } else { float t = texture(uNoise, vec2(p.x*5.2+p.z*1.5, p.y*.85-p.z*.5)).a, w = texture(uNoise, vec2(p.x*1.7, p.y*.4-p.z*.3)).b; alb = mix(vec3(.034, .056, .018), vec3(.150, .165, .055), t*.75+w*.35-.1)*(.75+.5*m); N = normalize(N+vec3((t-.5)*.7, 0., 0.)); ao = .75+.25*m; if (p.z > .1 && p.z < .5 && p.y < 2.105-.25*(p.x-.25)*(p.x-.25) && p.y > .5) alb = vec3(.050, .036, .022)*(.6+f); }
  o = vec4(out_(airy(lit(alb, N, p, .25, gloss, ao), p)), 1.);
}`;

/** A plant, always turned to us: where its foot is and how high it is; which it is, its mirror, how much it sways, its own number. */
export const PLANT_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aKind; uniform mat4 uP, uM; uniform vec3 uFrom; uniform float uTime; out vec2 vV; out vec3 vPos; flat out vec4 vKind; flat out vec3 vSide;
void main(){ vec2 d = aAt.xz-uFrom.xz; d /= max(length(d), .01); vec3 side = vec3(-d.y, 0., d.x); bool hang = abs(aKind.x-5.) < .5, tuft = abs(aKind.x-4.) < .5; if (hang) side = vec3(1., 0., 0.); float h = aAt.w, y = hang ? aV.y-1. : tuft ? aV.y-.5 : aV.y, bend = hang ? 1.-aV.y : aV.y, sway = aKind.z*h*bend*bend*(.022*sin(uTime*1.1+aAt.x*2.+aAt.z*1.3)+.012*sin(uTime*1.9+aKind.w*6.)); vV = vec2(aV.x*.5+.5, aV.y); vPos = aAt.xyz+side*(aV.x*h*.375*(tuft ? 1.25 : 1.)+sway)+vec3(0., y*h, 0.)+vec3(0., 0., hang ? .06*aKind.w : 0.); vKind = aKind; vSide = side; gl_Position = uP*(uM*vec4(vPos, 1.)); }`;
export const PLANT_FS = `${AIR}
in vec2 vV; in vec3 vPos; flat in vec4 vKind; flat in vec3 vSide; uniform sampler2D uPlants; out vec4 o;
void main(){
  float k = vKind.x; vec2 v = clamp(vec2(vKind.y > 0. ? vV.x : 1.-vV.x, 1.-vV.y), .006, .994), u = (v+vec2(mod(k, 4.), floor(k*.25+.01)))*vec2(.25, .5); vec4 t = texture(uPlants, u); if (t.a < .30) discard; float a = smoothstep(.30, .70, t.a);
  vec3 to = normalize(uFrom-vPos), N = normalize(to*.7+vSide*(vV.x-.5)*1.6+vec3(0., .55, 0.)); vec3 alb = t.rgb*(.86+.28*vKind.w); float ao = k > 3.5 && k < 4.5 ? .60+.40*vV.y : k > 4.5 && k < 5.5 ? 1. : .42+.58*smoothstep(0., .55, vV.y);
  o = vec4(out_(airy(lit(alb, N, vPos, .55, 0., ao), vPos)), a);
}`;

/** The fire in the hearth: `uAt` its foot before the camera, and its size. */
export const FIRE_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP; uniform vec4 uAt; out vec2 vV; void main(){ vV = aXY; gl_Position = uP*vec4(uAt.xyz+vec3(aXY.x*.80, aXY.y*.62+.52, 0.)*uAt.w, 1.); }`;
export const FIRE_FS = `${COMMON}
in vec2 vV; uniform float uTime, uMuch; out vec4 o;
void main(){
  float y = (vV.y+.84)/1.75, x = vV.x*1.15; if (y < 0.) discard; vec2 q = vec2(x*2.3, y*1.5-uTime*1.25); float n = noise(q*2.)*.55+noise(q*4.3+3.)*.30+noise(q*9.+7.)*.15; x += (noise(vec2(uTime*.8, y*2.-uTime))-.5)*.35*y;
  float shape = 1.-abs(x)*(1.25+y*1.5)-y*1.05, h = shape+(n-.52)*(.85+.7*y); float a = smoothstep(.0, .22, h)*smoothstep(0., .07, y), hot = smoothstep(.10, .75, h); vec3 c = mix(vec3(1., .20, .02), vec3(1., .74, .28), hot)*(.7+1.1*hot); o = vec4(c*a*uMuch, a*.55*uMuch);
}`;

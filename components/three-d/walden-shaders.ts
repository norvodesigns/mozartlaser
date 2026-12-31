// What the graphics chip runs for the Walden plaque: a ladder-back chair in a morning room, and the same chair by a pond.
// In the room lengths are inches and the seat is at nought (uIn 1); in the woods they are metres and the ground is (uIn 0).

import { COMMON } from './kit-shaders';

const AIR = `${COMMON}
uniform sampler2D uNoise, uPines; uniform float uTime, uIn, uVeil, uMist, uStars; uniform vec3 uFrom, uSun, uSunCol, uHi, uLo, uSkyHi, uSkyLo; uniform vec4 uFire;
uniform highp sampler2DShadow uShade; uniform mat4 uCast;
const vec3 VEIL = vec3(.780, .660, .520);
vec3 out_(vec3 c){ c = c/(1.+max(c-.64, 0.)*.55); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
/** What stands between here and the light, from the picture taken where the light is. */
float shadow(vec3 p){
  vec4 q = uCast*vec4(p, 1.); if (q.w <= 0.) return 1.; vec3 u = q.xyz/q.w*.5+.5; vec2 e = min(u.xy, 1.-u.xy); if (min(e.x, e.y) < .004) return 1.;
  float a = hash(gl_FragCoord.xy)*6.28, s = 0.; vec2 r = vec2(cos(a), sin(a))*.0016; u.z -= .0011;
  s += texture(uShade, vec3(u.xy+r, u.z)); s += texture(uShade, vec3(u.xy-r, u.z)); s += texture(uShade, vec3(u.xy+vec2(-r.y, r.x)*.5, u.z)); s += texture(uShade, vec3(u.xy+vec2(r.y, -r.x)*.5, u.z)); return s*.25;
}
/** The sun through a sash window, and through two pines that stand outside it. */
float sash(vec3 p){
  vec2 q = p.xy-uSun.xy*((p.z+9.)/uSun.z), w = (q-vec2(-12.4, -18.2))/vec2(10.5, 13.), f = abs(fract(w)-.5), e = min(w, vec2(3., 4.)-w); float in_ = smoothstep(.0, .06, min(e.x, e.y))*smoothstep(.470, .425, f.x)*smoothstep(.476, .441, f.y); if (in_ < .002) return 0.;
  float sway = .35*sin(uTime*.55)+.2*sin(uTime*.93+1.); vec2 a = vec2((q.x+31.+sway*.05*(q.y+30.))/34., (31.-q.y)/68.), b = vec2((q.x-.5-sway*.06*(q.y+26.))/27., (25.-q.y)/54.); float c = 0.;
  if (a.x > .02 && a.x < .98 && a.y < .99) c = textureLod(uPines, vec2(a.x/3., max(a.y, .005)*.5), 1.5).r; if (b.x > .02 && b.x < .98 && b.y < .99) c = max(c, textureLod(uPines, vec2((b.x+2.)/3., max(b.y, .005)*.5), 1.3).r);
  return in_*(1.-.66*smoothstep(.10, .75, c));
}
float dapple(vec2 p){ return smoothstep(.34, .60, textureLod(uNoise, p*.045+uTime*.0006, 1.).g*.7+textureLod(uNoise, p*.13-uTime*.0010, 1.).g*.3); }
/** Everything stands in this light. thin: how much of the sun comes through from behind. */
vec3 lit(vec3 alb, vec3 N, vec3 p, float thin, float gloss, float ao){
  vec3 V = normalize(uFrom-p), R = reflect(-V, N), c = mix(uLo, uHi, N.y*.5+.5), s = vec3(0.);
  if (uFire.w > 0.) { vec3 d = uFire.xyz-p; float r = dot(d, d), l = sqrt(r); d /= l; vec3 k = vec3(3.0, 1.12, .27)*uFire.w/(.55+r*.62)*mix(.16, 1., shadow(p)); c += k*(max(dot(N, d), 0.)*.9+.12+thin*max(-dot(N, d), 0.)); s += k*pow(max(dot(R, d), 0.), 22.); }
  float sun = dot(uSunCol, vec3(1.)); if (sun > .01) { float nl = dot(N, uSun), sh = nl > 0. || thin > 0. ? shadow(p) : 0.; if (sh > 0.) sh *= uIn > .5 ? sash(p) : 1.; c += uSunCol*sh*(max(nl, 0.)+thin*max(-nl, 0.)); s += uSunCol*sh*pow(max(dot(R, uSun), 0.), 22.); s += uSunCol*(1.-uIn)*.5*pow(1.-max(dot(N, V), 0.), 3.)*max(dot(-V, uSun), 0.)*sh; }
  return (alb*c+gloss*s)*ao;
}
/** The air between: thin or thick, bright towards the sun; and before that the pale haze the wood turns into. */
vec3 airy(vec3 c, vec3 p){
  if (uIn > .5) return c; vec3 v = p-uFrom; float l = length(v), a = 1.-exp(-l*uMist*(.55+.9*exp(-max(p.y, 0.)*.16))), g = max(dot(v/l, uSun), 0.); vec3 h = uSkyLo*.92+uSunCol*.20*pow(g, 6.); a = 1.-(1.-a)*(1.-clamp(uVeil*(1.+l*.02), 0., 1.)); return mix(c, mix(h, VEIL, smoothstep(0., .55, uVeil)), a);
}
`;

// ---------------------------------------------------------------- the room

/** The wall behind the chair, and the boards of the floor. */
export const ROOM_FS = `${AIR}
uniform vec2 uView; uniform float uDpr; uniform vec3 uCam; uniform mat3 uTurn; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 d = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)), c; float W = -13.;
  float t = d.z < -.001 ? (W-uFrom.z)/d.z : 1e3; vec3 p = uFrom+d*t; float n;
  if (p.y > -17.) { // limewash: the brush's strokes, and here and there a trowel's
    n = textureLod(uNoise, p.xy*.016, 0.).r; float m = textureLod(uNoise, p.xy*vec2(.075, .055), 0.).b, f = textureLod(uNoise, p.xy*vec2(.33, .26)+n*.1, 0.).a; vec3 alb = mix(vec3(.640, .595, .515), vec3(.725, .690, .615), n*.6+m*.4)*(.965+.07*f); vec3 N = normalize(vec3((m-.5)*.10+(f-.5)*.05, (n-.5)*.06, 1.));
    if (p.y < -12.2) { float y = -12.2-p.y; alb = vec3(.60, .565, .50)*(1.-.5*smoothstep(.14, .02, y)); N = vec3(0., .1, .99); }
    float ao = 1.-.30*exp(-max(p.y+17., 0.)*.22); c = lit(alb, N, p, 0., 0., ao);
  } else { t = (-17.-uFrom.y)/d.y; p = uFrom+d*t; float b = p.x/5.2, i = floor(b), g = textureLod(uNoise, vec2(p.x*.30+i*.37, p.z*.018+i*.21), 0.).b; vec3 alb = mix(vec3(.30, .185, .098), vec3(.42, .275, .155), g)*(.86+.28*hash(vec2(i, 3.)))*(1.-.75*smoothstep(.47, .492, abs(fract(b)-.5))); c = lit(alb, vec3(0., 1., 0.), p, 0., .03, .75); }
  o = vec4(out_(c), 1.);
}`;

/** The plaque. Where one comes near, the pines at its foot are drawn again, as sharp as they were burnt. Its face lies in the plane z = 0. */
const PINES = `
/** The eleven pines at the foot, in the picture's own points (1178 across, 942 down): how far from the nearest stroke. */
float strokes(vec2 p){
  float i = clamp(floor((p.x-154.)/86.92+.5), 0., 10.), k = mod(i, 3.), H = 51.7+15.05*k, st = (H-5.3)/4.; vec2 q = vec2(abs(p.x-154.-86.92*i), p.y-833.4+H); float d = max(q.x-1.02, max(-q.y, q.y-H));
  for (int j = 0; j < 4; j++) { float f = float(j); vec2 a = vec2(0., f*st), b = vec2(11.+8.*f, (f+1.)*st), e = b-a; d = min(d, length(q-a-e*clamp(dot(q-a, e)/dot(e, e), 0., 1.))-(j < 2 ? .98 : .74)); }
  return d;
}`;
export const BOARD_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP, uM, uPlace; uniform vec4 uSize; out vec2 vAt; out vec3 vPos;
void main(){ vAt = aXY*uSize.xy; vec4 p = uPlace*vec4(vAt, 0., 1.); vPos = p.xyz; gl_Position = uP*(uM*p); }`;
export const BOARD_FS = `${AIR}${PINES}
in vec2 vAt; in vec3 vPos; uniform sampler2D uFace; uniform mat4 uPlace; uniform float uNear, uHaze; out vec4 o;
void main(){
  vec2 u = vec2(vAt.x*.1+.5, .5-vAt.y*.125), q = u*vec2(1178., 942.); vec3 alb = texture(uFace, u).rgb; float w = fwidth(q.x)*.7, f = texture(uNoise, vAt*vec2(.16, 2.6)).a, g = texture(uNoise, vAt*vec2(.9, 9.)).a; alb *= 1.+uNear*((f-.5)*.16+(g-.5)*.12);
  if (uNear > 0. && q.y > 740.) { float d = strokes(q), k = smoothstep(w, -w, d); alb = mix(alb, alb*.86, uNear*smoothstep(3.2, 0., d)*.6); alb = mix(alb, vec3(.070, .026, .012)*(.8+.5*g), k*uNear); }
  vec3 N = normalize(mat3(uPlace)*vec3(0., (f-.5)*.05*uNear, 1.)); vec3 c = lit(alb, N, vPos, 0., .02, 1.);
  o = vec4(out_(c), 1.);
}`;
/** The haze that comes up out of the wood and leaves the pines standing; then only they are left, until each has its needles. */
export const HAZE_FS = `${AIR}${PINES}
in vec2 vAt; uniform float uHaze, uInk, uOnly; out vec4 o;
void main(){
  vec2 q = vec2(vAt.x*.1+.5, .5-vAt.y*.125)*vec2(1178., 942.); float n = textureLod(uNoise, vAt*vec2(.05, .15)+uTime*.002, 0.).r*.7+textureLod(uNoise, vAt*vec2(.21, .60)-uTime*.003, 0.).g*.3, a = smoothstep(0., .55, uHaze*1.6-n), w = fwidth(q.x)*.7, k = 0.;
  if (q.x > 100. && q.x < 1078. && q.y > 740. && q.y < 836.) k = smoothstep(w, -w, strokes(q))*uInk; vec3 c = mix(VEIL, vec3(.070, .030, .014), k); a = uOnly > .5 ? k : max(a*(1.-k), k*smoothstep(0., .2, uHaze)); if (a < .003) discard; o = vec4(uOnly > .5 ? toSrgb(c) : out_(c), a);
}`;
/** The room beyond the plaque's edges in the haze. */
export const FOG_FS = `${COMMON}
uniform float uMuch; out vec4 o; void main(){ o = vec4(toSrgb(vec3(.780, .660, .520)/(1.+.14*.55)), uMuch); }`;

// ---------------------------------------------------------------- chairs, books, cups, the cabin: everything built

/** Paint: colour and what it is made of. 0 turned wood, 1 rush, 2 plain, 3 the edges of leaves, 4 cloth, 5 tin, 6 shingles on a wall, 7 shingles on a roof, 8 boards, 9 a window with a lamp behind it, 10 brick, 11 bark, 12 the sawn edge of the plaque, 13 stone. */
export const THING_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; uniform mat4 uP, uM, uPlace; out vec3 vAt, vPos, vNor; flat out vec4 vCol;
void main(){ vAt = aPos; vec4 p = uPlace*vec4(aPos, 1.); vPos = p.xyz; vNor = mat3(uPlace)*aNor; vCol = aCol; gl_Position = uP*(uM*p); }`;
export const THING_FS = `${AIR}
in vec3 vAt, vPos, vNor; flat in vec4 vCol; uniform float uLamp; out vec4 o;
void main(){
  vec3 N = normalize(vNor), alb = vCol.rgb, more = vec3(0.); float k = vCol.a, ao = 1., gloss = .03, thin = 0., off = length(uFrom-vPos); if (uIn < .5 && dot(N, uFrom-vPos) < 0. && k < 5.) N = -N;
  if (k < .5) { vec2 q = k > .1 ? vec2(vAt.y+vAt.z*.5, vAt.x) : vec2(vAt.x*.9+vAt.z*.7, vAt.y); float g = texture(uNoise, vec2(q.x*.55, q.y*.040)).b, f = texture(uNoise, vec2(q.x*2.1, q.y*.10)).a; alb *= .74+.36*g+.20*f; alb = mix(alb, alb*vec3(1.16, 1.02, .86), smoothstep(.5, .8, g)); gloss = .10; }
  else if (k < 1.5) { // rush, twisted and laid in four fields, towards the rail each cord goes over
    vec2 q = vec2(vAt.x/mix(7.2, 8.6, (vAt.z+6.2)/12.8), (vAt.z-.2)/6.4); bool side = abs(q.x) > abs(q.y); float a = side ? vAt.z : vAt.x, b = side ? vAt.x : vAt.z, r = a*3.1, i = floor(r), f = fract(r)-.5; float tw = sin((b*5.5+(f+.5)*2.6)*3.1416+hash(vec2(i, 1.))*6.), far1 = smoothstep(26., 60., off*(uIn > .5 ? 1. : 39.));
    float h = sqrt(max(1.-f*f*4., 0.)); alb = mix(vec3(.46, .345, .185), vec3(.62, .50, .295), hash(vec2(i, side ? 5. : 9.)))*(.86+.20*texture(uNoise, vec2(b*.12, i*.13)).b); alb = mix(alb*(.42+.60*h)*(.90+.10*tw), alb*.86, far1*.7); alb *= .55+.45*smoothstep(.0, .05, abs(abs(q.x)-abs(q.y))); ao = .80+.20*smoothstep(-.9, .05, vAt.y); N = normalize(N+vec3(side ? 0. : f*.9, 0., side ? f*.9 : 0.)*(1.-far1)); }
  else if (k > 2.5 && k < 3.5) { float l = texture(uNoise, vec2(vAt.x+vAt.z, vAt.y*9.)*vec2(.05, 1.)).b; alb *= .72+.45*l; }
  else if (k > 3.5 && k < 4.5) { float w = texture(uNoise, vAt.xz*2.1).a; alb *= .82+.34*w; gloss = .015; }
  else if (k > 4.5 && k < 5.5) { gloss = .42; alb *= .8+.3*texture(uNoise, vAt.xy*.5).b; }
  else if (k > 5.5 && k < 7.5) { bool roof = k > 6.5; float h = roof ? .17 : .15, v = roof ? (vAt.y)*1.30 : vAt.y, u = abs(vNor.x) > .6 || roof ? vAt.z : vAt.x, r = v/h, i = floor(r), f = fract(r), c = u*7.5+hash(vec2(i, 2.))*9., j = floor(c), e = abs(fract(c)-.5), z = mix(.5, hash(vec2(j, i)), 1.-.6*smoothstep(6., 16., off)); alb *= (.62+.62*z)*(.42+.58*smoothstep(.0, .16, f+.10*z))*(1.-.45*smoothstep(.43, .49, e)); alb *= .8+.4*texture(uNoise, vec2(u*1.9, v*.2)).a; gloss = 0.; }
  else if (k > 7.5 && k < 8.5) { float c = vAt.x*5.5; alb *= (.7+.5*hash(vec2(floor(c), 4.)))*(1.-.6*smoothstep(.44, .49, abs(fract(c)-.5)))*(.8+.4*texture(uNoise, vec2(vAt.x*2., vAt.y*.2)).a); gloss = 0.; }
  else if (k > 8.5 && k < 9.5) { more = uLamp*vec3(2.1, .98, .30)*(.55+.65*texture(uNoise, vec2(vAt.z*.12, vAt.y*.2)+uTime*.004).g); alb = vec3(.02); gloss = .2; }
  else if (k > 9.5 && k < 10.5) { float r = vAt.y/.075, i = floor(r), c = (vAt.x+vAt.z)/.21+.5*mod(i, 2.); alb *= (.7+.5*hash(vec2(floor(c), i)))*mix(1., 1.5, max(smoothstep(.40, .47, abs(fract(r)-.5)), smoothstep(.45, .48, abs(fract(c)-.5)))); gloss = 0.; }
  else if (k > 10.5 && k < 11.5) { float a = atan(vNor.x, vNor.z); alb *= .45+1.0*texture(uNoise, vec2(a*.5+vAt.x, vAt.y*.6)).b; gloss = 0.; }
  else if (k > 11.5 && k < 12.5) { float g = texture(uNoise, vec2(vAt.x+vAt.z*7., vAt.y*5.)*vec2(.09, .30)).a; alb *= .82+.36*g; }
  else if (k > 12.5) { alb *= .6+.7*texture(uNoise, vAt.xz*2.7+vAt.y).g; gloss = 0.; }
  if (uIn < .5) ao *= .55+.45*smoothstep(0., .30, vPos.y);
  o = vec4(out_(airy(lit(alb, N, vPos, thin, gloss, ao)+more, vPos)), 1.);
}`;
/** What the light sees: nothing but how far off things are. */
export const CAST_VS = 'layout(location=0) in vec3 aPos; uniform mat4 uP, uPlace; void main(){ gl_Position = uP*(uPlace*vec4(aPos, 1.)); }';
export const CAST_FS = 'void main(){}';

// ---------------------------------------------------------------- the woods

/** Sky, the far shore, the pond and the ground, for every point of the screen nothing else covers. */
export const LAND_FS = `${AIR}
uniform vec2 uView; uniform float uDpr, uWind; uniform vec3 uCam, uShore; uniform mat3 uTurn; out vec4 o;
float shore(float x){ float k = min(x-7., 0.), j = max(x-14., 0.); return -13.4-uShore.x*k*k+uShore.y*j*j+(textureLod(uNoise, vec2(x*.021, .3), 0.).r-.5)*3.4+(textureLod(uNoise, vec2(x*.11, .7), 0.).g-.5)*.8; }
vec3 sky(vec3 d){
  float h = max(d.y, 0.), g = max(dot(d, uSun), 0.); vec3 c = mix(uSkyLo, uSkyHi, 1.-exp(-h*3.4)); vec2 q = d.xz/(h+.20); float n = textureLod(uNoise, q*vec2(.050, .085)+uTime*.0006, 1.).r*.62+textureLod(uNoise, q*vec2(.16, .27)+uTime*.0010, 1.).g*.38;
  c = mix(c, uSkyLo*1.04+uSunCol*(.10+.35*pow(g, 5.)), smoothstep(.50, .78, n)*.62*smoothstep(.02, .16, h)*(1.-uStars)); c += uSunCol*(smoothstep(.99945, .99962, g)*1.6+.55*pow(g, 260.)+.22*pow(g, 30.)+.15*pow(g, 6.));
  if (uStars > 0.) { vec2 s = vec2(atan(d.x, d.z), d.y)*62., i = floor(s), f = fract(s)-.5; float r = hash(i), b = hash(i+7.); vec2 e = f-(vec2(hash(i+3.), hash(i+5.))-.5)*.7; c += uStars*smoothstep(.80, 1., r)*(.25+1.5*b*b*b)*vec3(.92, .96, 1.)*exp(-dot(e, e)*190.)*smoothstep(.05, .35, h)*(.8+.2*sin(uTime*2.+b*40.)); }
  return c;
}
float firs(float a, float k){ float i = floor(a), f = abs(fract(a)-.5), z = hash(vec2(i, k)); return (.45+.55*z)*(1.-f*(1.5+.5*z)); }
/** The other shore: a low wooded hill, with the tops of its pines against the sky. */
vec3 beyond(vec3 d){
  vec3 c = sky(d); float el = d.y/length(d.xz), az = atan(d.x, -d.z); if (el > .085) return c; float hill = .016+.030*textureLod(uNoise, vec2(az*.16+.3, .3), 0.).r, a = az*88., t = hill+.026*max(firs(a, 1.), firs(a+.5, 2.)), w = .0012;
  float in_ = smoothstep(t+w, t-w, el); if (in_ <= 0.) return c; float z = textureLod(uNoise, vec2(az*2.2, el*7.), 0.).b; vec3 f = mix(vec3(.020, .034, .018), vec3(.060, .078, .034), z)*(uHi*1.5+uSunCol*(.10+.28*max(-uSun.z*0.+uSun.y, 0.))); float m = 1.-exp(-300.*uMist*(.35+.9*smoothstep(.05, .0, el))); return mix(c, mix(f, uSkyLo*.92+uSunCol*.20*pow(max(dot(d, uSun), 0.), 6.), m), in_);
}
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 e = uFrom, d = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)), c, p;
  if (d.y > -.0008) { c = beyond(vec3(d.x, max(d.y, 0.), d.z)); p = e+d*2000.; }
  else {
    float t = -e.y/d.y; p = e+d*t; float s = p.z-shore(p.x);
    if (s > 0.) { // needles on the ground, moss, and grass where there is light
      float lod = log2(max(t*.5, 1.)), n = textureLod(uNoise, p.xz*.055, 0.).r, m = textureLod(uNoise, p.xz*.31, max(lod-2., 0.)).g, f = textureLod(uNoise, p.xz*vec2(1.9, 1.2), max(lod+1., 0.)).a, h = textureLod(uNoise, p.zx*vec2(5.1, 1.1)+m, lod+1.5).a;
      vec3 alb = mix(vec3(.150, .084, .042), vec3(.215, .130, .068), f)*(.70+.60*h); float g = smoothstep(.30, .54, n*.6+m*.4+.12*smoothstep(8., .5, s)); alb = mix(alb, mix(vec3(.052, .080, .022), vec3(.115, .140, .040), f)*(.7+.6*h), g*.85); alb = mix(alb, vec3(.050, .036, .024), smoothstep(.65, .0, s)*.7);
      vec3 N = normalize(vec3((f-.5)*.35, 1., (h-.5)*.35)); float sh = dapple(p.xz)*.75+.25; alb *= 1.-.25*uVeil; vec3 q = lit(alb, N, p, 0., 0., mix(1., sh, step(.01, dot(uSunCol, vec3(1.))))); { vec3 v = d; float gr = max(dot(normalize(vec3(v.x, 0., v.z)), normalize(vec3(uSun.x, 0., uSun.z))), 0.); q += uSunCol*vec3(.60, .62, .30)*g*pow(gr, 3.)*(.03+.16*h*f)*sh*(1.-smoothstep(.12, .7, uSun.y)); } c = airy(q, p);
    } else {
      float t2 = (-.24-e.y)/d.y; vec3 w = e+d*t2; float s2 = w.z-shore(w.x);
      if (s2 > 0.) { vec3 q = mix(vec3(.050, .032, .020), vec3(.090, .060, .035), textureLod(uNoise, vec2(p.x*.9, s2*2.), 0.).a); c = airy(lit(q, vec3(0., .3, -.95), w, 0., 0., .8), w); }
      else {
        p = w; vec2 q = w.xz; float a = uWind/(1.+t2*.045); vec2 n = (textureLod(uNoise, q*vec2(.050, .19)+uTime*vec2(.003, .010), log2(max(t2*.10, 1.))).gb+textureLod(uNoise, q*vec2(.19, .62)-uTime*vec2(.006, .017), log2(max(t2*.30, 1.))).gb-1.)*a; vec3 r = normalize(vec3(d.x+n.x*.45, abs(d.y+n.y*.5), d.z+n.y*.20)); r.y = max(r.y, .002);
        float k = max(-d.y+n.y*.35, 0.), fr = .04+.96*pow(1.-clamp(k, 0., 1.), 5.); vec3 deep = mix(vec3(.018, .026, .018), vec3(.060, .050, .028), smoothstep(-2.2, 0., s2))*(uHi*1.2+uSunCol*.35); c = mix(deep, beyond(r), fr);
        float glit = max(dot(r, uSun), 0.); c += uSunCol*(pow(glit, 520.)*2.0+pow(glit, 60.)*.16)*smoothstep(.0, .25, a+.12); c = airy(c, w); if (uMist > .006) { float z = textureLod(uNoise, w.xz*vec2(.012, .030)+uTime*vec2(.0022, .0008), 1.).r*.6+textureLod(uNoise, w.xz*vec2(.045, .10)+uTime*vec2(.004, .001), 1.).g*.4; c = mix(c, uSkyLo*1.02+uSunCol*.10, .55*smoothstep(.42, .72, z)*smoothstep(3., 26., t2)*(1.-.5*smoothstep(80., 300., t2))); }
      }
    }
  }
  if (d.y > -.0008) c = mix(c, VEIL, clamp(uVeil*2.2, 0., 1.)); o = vec4(out_(c), 1.);
}`;

/** A pine, always turned to us: where it stands and how high it is, which of the three, and how far its needles have come. */
export const PINE_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aKind; uniform mat4 uP, uM; uniform vec3 uFrom; uniform float uTime; out vec2 vV; out vec3 vPos; flat out vec4 vKind; flat out vec3 vTo;
void main(){ vec2 d = aAt.xz-uFrom.xz; float l = length(d); d /= max(l, .01); vec3 side = vec3(-d.y, 0., d.x); float h = aAt.w/.98, w = h*.5*(1.+.55*aKind.z); vV = vec2(aV.x*.5+.5, aV.y); float sway = sin(uTime*.7+aAt.x*1.7+aAt.z)*.006*h*aV.y*aV.y; vPos = vec3(aAt.x, aAt.y, aAt.z)+side*(aV.x*w*.5+sway)+vec3(0., aV.y*h, 0.); vKind = aKind; vTo = side; gl_Position = uP*(uM*vec4(vPos, 1.)); }`;
export const PINE_FS = `${AIR}
in vec2 vV; in vec3 vPos; flat in vec4 vKind; flat in vec3 vTo; uniform float uGrow; out vec4 o;
void main(){
  float x = vKind.y > 0. ? vV.x : 1.-vV.x; vec2 u = vec2((clamp(x, .004, .996)+vKind.x)/3., (1.-clamp(vV.y, .002, .998))*.5); float cover = texture(uPines, u).r, light = texture(uPines, u+vec2(0., .5)).r, a = smoothstep(.12, .62, cover);
  float on = vKind.z*uGrow+(1.-vKind.z)*smoothstep(.45, 1., uGrow); if (on < 1.) a *= smoothstep(0., .22, on*1.32-abs(vV.x-.5)*2.-.22*texture(uNoise, vV*vec2(.4, .9)).b); if (a < .02) discard;
  float bark = smoothstep(.17, .10, light)*smoothstep(.20, .02, abs(vV.x-.5)*4.*(1.2-vV.y)+.0); vec3 to = normalize(uFrom-vPos), N = normalize(to+vTo*(vV.x-.5)*2.2+vec3(0., .35, 0.)); vec3 alb = mix(vec3(.036, .056, .026), vec3(.150, .200, .066), clamp((light-.10)*2.1, 0., 1.))*(.8+.4*vKind.w); alb = mix(alb, vec3(.105, .070, .046), bark*.9);
  vec3 c = alb*mix(uLo, uHi, .35+.5*vV.y)*(.55+.45*light*2.); if (uSunCol.r > 0.) { float back = max(dot(-to, uSun), 0.), nl = max(dot(N, uSun)*.6+.4, 0.); c += alb*uSunCol*nl*(.55+.9*light)*(.25+.75*smoothstep(.34, .60, textureLod(uNoise, (vPos.xy*.9+vPos.z)*.045, 1.).g))+uSunCol*vec3(.22, .24, .07)*back*(1.-a*.65)*(1.-bark); }
  if (uFire.w > 0.) { vec3 f = uFire.xyz-vPos; float r = dot(f, f); c += alb*vec3(3.0, 1.12, .27)*uFire.w*.85/(1.5+r*.16); }
  o = vec4(out_(airy(c, vPos)), a);
}`;

/** Grass: every blade a bent strip. aAt: where its tuft stands, how it is turned and how high it is. */
export const BLADE_VS = `
layout(location=0) in vec4 aV; layout(location=1) in vec4 aAt; uniform mat4 uP, uM; uniform float uTime; out vec3 vPos; out vec2 vV; flat out vec3 vN;
void main(){ float c = cos(aAt.z), s = sin(aAt.z), h = aAt.w, y = aV.y; vec2 b = vec2(aV.x, aV.z)*h; b += vec2(aV.z, -aV.x)*0.; b.x += (.10+.05*sin(uTime*1.3+aAt.x*2.+aAt.y))*y*y*h; vPos = vec3(aAt.x+c*b.x+s*b.y, y*h*(1.-.25*y*y), aAt.y-s*b.x+c*b.y); vV = vec2(y, aV.w); vN = normalize(vec3(c*.4, .8, s*.4)); gl_Position = uP*(uM*vec4(vPos, 1.)); }`;
export const BLADE_FS = `${AIR}
in vec3 vPos; in vec2 vV; flat in vec3 vN; out vec4 o;
void main(){ vec3 alb = mix(vec3(.050, .072, .020), mix(vec3(.17, .19, .052), vec3(.30, .235, .095), vV.y), vV.x); o = vec4(out_(airy(lit(alb, vN, vPos, .8, 0., .45+.55*vV.x), vPos)), 1.); }`;

/** The trunk that passes close by, and has another hour of the day on its far side. uTrunk: its middle and half its width, css px. */
export const TRUNK_FS = `${AIR}
uniform vec2 uView, uTrunk; uniform float uDpr, uSide; uniform vec3 uKeyA, uKeyB, uAmb; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); float y = px.y/uTrunk.y, wob = (texture(uNoise, vec2(.2, y*.05)).r-.5)*.10+(texture(uNoise, vec2(.7, y*.33)).g-.5)*.05, x = (px.x-uTrunk.x)/uTrunk.y+wob; float a = smoothstep(1., .955, abs(x)); if (a < .003) discard;
  float s = asin(clamp(x, -1., 1.)), z = cos(s); vec2 q = vec2(s*.31+uSide, y*.30); float big = texture(uNoise, q*vec2(1.10, .22)+.3).g, n = texture(uNoise, q*vec2(2.3, .55)).b, f = texture(uNoise, q*vec2(5., 2.1)).a, e = .012, h = big*.6+n*.4, hx = texture(uNoise, (q+vec2(e, 0.))*vec2(2.3, .55)).b*.4+texture(uNoise, (q+vec2(e, 0.))*vec2(1.10, .22)+.3).g*.6;
  float crack = smoothstep(.47, .36, h); vec3 N = normalize(vec3(x-(hx-h)*7., 0., z)); vec3 alb = mix(vec3(.150, .092, .062), vec3(.270, .200, .150), smoothstep(.35, .72, h)*.6+f*.4)*(1.-.66*crack);
  float l = max(dot(N, normalize(vec3(-.93, .1, .22))), 0.), r = max(dot(N, normalize(vec3(.93, .1, .22))), 0.); vec3 c = alb*(uAmb*(.35+.65*z)+uKeyA*l*l*1.5+uKeyB*r*r*1.5)*(.75+.5*f); o = vec4(out_(c), a);
}`;

/** The fire on the shore. */
export const FIRE_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP; uniform vec4 uAt; out vec2 vV; void main(){ vV = aXY; gl_Position = uP*vec4(uAt.xyz+vec3(aXY.x*.62, aXY.y*.62+.52, 0.)*uAt.w, 1.); }`;
export const FIRE_FS = `${COMMON}
in vec2 vV; uniform float uTime, uMuch; out vec4 o;
void main(){
  float y = (vV.y+.84)/1.75, x = vV.x; if (y < 0.) discard; vec2 q = vec2(x*1.9, y*1.5-uTime*1.35); float n = noise(q*2.)*.55+noise(q*4.3+3.)*.30+noise(q*9.+7.)*.15; x += (noise(vec2(uTime*.8, y*2.-uTime))-.5)*.35*y;
  float shape = 1.-abs(x)*(1.7+y*1.2)-y*.95, h = shape+(n-.52)*(.75+.7*y); float a = smoothstep(.0, .22, h)*smoothstep(0., .07, y), hot = smoothstep(.10, .75, h); vec3 c = mix(vec3(1., .20, .02), vec3(1., .74, .28), hot)*(.7+1.1*hot); o = vec4(c*a*uMuch, a*.55*uMuch);
}`;

// What the graphics chip runs for the swan ship: a window sill in inches, and beyond it the sea and the ship in metres, in the
// ship's own place: bow towards +x, the water at nought.

import { COMMON } from './kit-shaders';

const AIR = `${COMMON}
uniform sampler2D uNoise; uniform float uTime, uLift, uThick; uniform vec3 uFrom, uSun, uSunCol, uSkyHi, uSkyLo, uHi, uLo;
vec3 out_(vec3 c){ c = c/(1.+max(c-.64, 0.)*.55); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
/** The sky without its clouds, which is also what the air itself looks like. */
vec3 heaven(vec3 d){ float g = max(dot(d, uSun), 0.); return mix(uSkyLo, uSkyHi, 1.-exp(-max(d.y, 0.)*3.2))+uSunCol*(.20*pow(g, 5.)+.16*pow(g, 26.)); }
vec3 airy(vec3 c, vec3 p){ vec3 v = p-uFrom; float l = length(v); return mix(c, heaven(vec3(v.x, max(v.y, 0.)*.3, v.z)/l), 1.-exp(-l*uThick)); }
`;

/** Sky and sea. uPool holds what stands over the water, seen from under it. */
export const SEA_FS = `${AIR}
uniform sampler2D uPool; uniform vec2 uView; uniform float uDpr, uWind, uRun, uFoam, uMirror; uniform vec3 uCam; uniform mat3 uTurn; out vec4 o;
vec3 sky(vec3 d){
  vec3 c = heaven(d); float h = max(d.y, 0.), g = max(dot(d, uSun), 0.); vec2 q = d.xz/(h+.17)+vec2(-uRun*.0010, 0.); float n = textureLod(uNoise, q*vec2(.075, .11), 1.).r*.6+textureLod(uNoise, q*vec2(.24, .33)+.3, 1.).g*.4, k = smoothstep(.48, .76, n)*smoothstep(.015, .12, h);
  c = mix(c, uSkyLo*.96+uSunCol*(.10+.55*pow(g, 4.)), k*.72*uLift); c += uSunCol*uLift*(smoothstep(.99940, .99965, g)*3.+.8*pow(g, 300.)); c += uSunCol*(1.-uLift)*(.45*pow(g, 60.)+.35*pow(g, 700.));
  float w = textureLod(uNoise, d.xz/(h+.30)*.20+uTime*.004, 1.).r; return c*(1.-(1.-uLift)*.10*w);
}
/** Half the ship's width at the water, at a place along it. */
float wide(float x){ float u = clamp((x+11.3)/22.4, 0., 1.); return 2.75*(1.-pow(u, 2.6))*mix(.12, 1., smoothstep(0., .38, u)); }
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 d = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)), c;
  if (d.y > -.0009) { o = vec4(out_(sky(vec3(d.x, max(d.y, 0.), d.z))), 1.); return; }
  float t = -uFrom.y/d.y; vec2 p = uFrom.xz+d.xz*t, q = p+vec2(uRun, 0.); float l = log2(max(t, 1.)/24.);
  vec2 a = textureLod(uNoise, q/52.+uTime*vec2(.010, .015), clamp(l-1., 0., 6.)).ba, b = textureLod(uNoise, q/14.-uTime*vec2(.022, .013), clamp(l+.8, 0., 7.)).ba, e = textureLod(uNoise, q.yx/4.3+uTime*vec2(.05, .03), clamp(l+2.4, 0., 8.)).ba, big = textureLod(uNoise, q/150.+uTime*.004, clamp(l-3., 0., 5.)).rg;
  vec2 n = ((a-.5)*.55+(b-.5)*.40+(e-.5)*.28+(big-.5)*.30*uWind)*mix(.045, .62, uWind)/(1.+t*.004); vec3 N = normalize(vec3(n.x, 1., n.y)), r = reflect(d, N); r.y = abs(r.y); float f = .03+.97*pow(1.-max(dot(-d, N), 0.), 5.); f = mix(f, max(f, .80), 1.-uLift);
  vec2 u = gl_FragCoord.xy/(uView*uDpr), w = vec2(n.x*.12, n.y*.60)*uCam.x/uView.y*min(1., 40./t+.15); vec4 s = vec4(0.); if (uMirror > .5) for (int i = 0; i < 4; i++) { float k = float(i)/3.; s += textureLod(uPool, u+w*(k*1.4-.2)+vec2(0., (k-.5)*.010), 0.)*.25; }
  vec3 deep = mix(vec3(.012, .050, .066), vec3(.030, .105, .115), smoothstep(-.12, .22, n.x+n.y))*(uHi*1.7+uSunCol*.22); float m = max(dot(r, uSun), 0.); vec3 up = heaven(r)+uSunCol*uLift*(pow(m, 700.)*5.+pow(m, 90.)*.55);
  c = mix(deep, mix(up, toLin(s.rgb/max(s.a, .02)), clamp(s.a, 0., 1.)), clamp(f, 0., .95));
  // white water: along her side, thrown from the bow, and the road she leaves behind her
  if (uFoam > .01 && abs(p.x) < 260.) {
    float z = abs(p.y), x = p.x, side = z-wide(x), k = 0.;
    if (x > -12. && x < 11.6) k = smoothstep(1.5, .0, side)*smoothstep(-.3, .1, side)*.75; float bow = side-(11.0-x)*.26; if (x < 11.6 && x > -46.) k = max(k, smoothstep(1.4+.05*(11.-x), 0., abs(bow))*exp((x-11.)*.052)*1.05);
    if (x < -10.) { float b2 = -10.-x; k = max(k, smoothstep(3.0+b2*.045, .8, z)*exp(-b2/85.)*.95); } if (k > .02) { float fz = textureLod(uNoise, vec2(q.x*.055, p.y*.13), clamp(l+1., 0., 6.)).b*.55+textureLod(uNoise, vec2(q.x*.21, p.y*.42), clamp(l+2., 0., 7.)).a*.45, lace = textureLod(uNoise, q*vec2(.62, .74), clamp(l+3.2, 0., 7.)).a; k = smoothstep(1.02-k*.70, 1.42-k*.62, fz*.72+lace*.36+k*.22)*min(k*1.5, 1.); c = mix(c, (uHi*1.1+uSunCol*(.24+.50*max(uSun.y, 0.)))*.84, clamp(k*uFoam*.86, 0., .86)); }
  }
  if (uWind > .3 && t < 170.) { float cap = textureLod(uNoise, q/33., clamp(l, 0., 5.)).g*.6+textureLod(uNoise, q.yx/7.+3., clamp(l+1.6, 0., 7.)).a*.4; c = mix(c, uHi*1.1+uSunCol*.3, smoothstep(.69, .84, cap+.10*textureLod(uNoise, q*vec2(.5, .8), clamp(l+3., 0., 7.)).a)*.42*uWind*smoothstep(170., 20., t)); }
  float haze = 1.-exp(-t*(uThick+.00035)); haze = max(haze, (1.-uLift)*smoothstep(18., 95., t)); c = mix(c, sky(vec3(d.x, .004, d.z)), haze); o = vec4(out_(c), 1.);
}`;

/** The mist round the ship: it hides her behind the swan, and goes from the bow aft. */
const VEIL = `
float veil(vec3 p, float last){ float n = textureLod(uNoise, vec2(p.x*.030+p.z*.021+uTime*.007, p.y*.042-uTime*.003), 1.).r*.65+textureLod(uNoise, vec2(p.x*.085-uTime*.011, p.y*.10+p.z*.05), 1.).g*.35-.5; float back = smoothstep(-1.0, 4.6, 11.5-p.x-uLift*44.+n*(5.+16.*uLift)), low = smoothstep(6.6, 3.6, p.y+n*3.2)*(1.-smoothstep(.10, .55, uLift)); return max(max(back, low), last*(1.-smoothstep(.12, .5, uLift))); }`;
export const SHIP_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; uniform mat4 uP, uM, uShip; uniform float uTime; out vec3 vAt, vPos, vNor; out vec3 vCol; flat out float vKind;
void main(){ vec3 q = aPos, n = aNor; if (aCol.a > 5.5 && aCol.a < 6.5) { float a = aCol.r*aCol.b*1.15-uTime*3.4+aCol.b; q.z += sin(a)*.42*aCol.r*(1.-.25*aCol.r)*min(aCol.b*.25, 1.4); q.y += cos(a*.7)*.16*aCol.r; n = normalize(vec3(cos(a)*.45, 0., 1.)); }
  vAt = q; vec4 p = uShip*vec4(q, 1.); vPos = p.xyz; vNor = mat3(uShip)*n; vCol = aCol.rgb; vKind = aCol.a; gl_Position = uP*(uM*p); }`;
export const SHIP_FS = `${AIR}${VEIL}
in vec3 vAt, vPos, vNor; in vec3 vCol; flat in float vKind; uniform float uLamp; out vec4 o;
float ray(vec2 q, float L, float w){ return max(abs(q.x)-w*(1.-q.y/L), -q.y); }
/** The star on the sails: four long points, the lowest the longest, and four short ones between. */
float star(vec2 q){ vec2 e = vec2(q.x+q.y, q.x-q.y)*.7071; float d = min(min(ray(q, 1., .17), ray(-q, 1.45, .17)), min(ray(q.yx, .92, .16), ray(-q.yx, .92, .16))); return min(d, min(min(ray(e, .60, .13), ray(-e, .60, .13)), min(ray(e.yx, .60, .13), ray(-e.yx, .60, .13)))); }
void main(){
  if (vPos.y < -.06) discard; float v = veil(vAt, (vKind > 8.5 && vKind < 9.8) || (vKind > 1.5 && vKind < 2.5) || vKind < .5 ? 1. : 0.); if (v > .985) discard;
  vec3 V = normalize(uFrom-vPos), N = normalize(vNor), alb = vCol, more = vec3(0.); if (dot(N, V) < 0.) N = -N; float thin = 0., gloss = .02, ao = 1., k = vKind, off = length(uFrom-vPos), fine = 1.-smoothstep(25., 90., off);
  if (k < .5) { alb *= .75+.5*texture(uNoise, vAt.xy*vec2(.5, .3)+vAt.z).a; }
  else if (k < 1.5) { // her side: planks that follow the rail, a gilded band with arches in it
    float a = vCol.r, r = a*17., e = abs(fract(r)-.5), g = texture(uNoise, vec2(vAt.x*.11+floor(r)*.37, r*.35)).b; alb = vec3(.78, .755, .70)*(.84+.28*g)*(1.-.42*fine*smoothstep(.40, .49, e)); alb = mix(alb, vec3(.30, .33, .33), smoothstep(.75, .05, vAt.y+.35*g)*.6);
    float band = smoothstep(.745, .755, a)*smoothstep(.985, .975, a); if (band > 0.) { float c = vAt.x*1.02, u = fract(c)-.5, y = (a-.75)/.235, arch = max(abs(u)-.24, y-.62+u*u*2.2), wv = .5+.20*sin(vAt.x*3.1), sc = max(smoothstep(.07, .03, abs(y-wv)), smoothstep(.045, .0, abs(length(vec2(fract(vAt.x*3.1/3.1416)-.5, (y-.5+.17*sign(cos(vAt.x*3.1-1.57)))*.62)*2.)-.24))); vec3 b = mix(vec3(.70, .68, .63), vec3(.52, .34, .115), sc*fine); if (vAt.x < 3.4 && vAt.x > -10.5) { b = mix(b, vec3(.035, .028, .024), smoothstep(.02, -.02, arch)*step(.12, y)); more += uLamp*vec3(1.5, .72, .22)*smoothstep(.02, -.02, arch)*step(.12, y)*step(vAt.x, -6.); } alb = mix(alb, b, band); } ao = .72+.28*smoothstep(0., .3, a); }
  else if (k < 2.5 || (k > 9.55 && k < 9.8)) { alb *= .8+.4*texture(uNoise, vAt.xy*.9).a; gloss = .30; }
  else if (k < 3.5) { vec2 q = vCol.rg; float seam = smoothstep(.030, .008, abs(fract(q.x/.82+.5)-.5)*.82), n = texture(uNoise, q*.13+vAt.x*.1).r; alb = vec3(.80, .765, .69)*(.90+.18*n)*(1.-.16*seam*fine); float reef = smoothstep(.05, .02, abs(q.y-1.6))*.14*fine; alb *= 1.-reef; if (vCol.b > 0.) { float d = star(vec2(q.x, q.y+.15)/vCol.b), w = max(fwidth(d), .004); alb = mix(alb, vec3(.46, .285, .085), smoothstep(w, -w, d)*.92); } thin = .62; }
  else if (k < 4.5) { float r = vCol.r*46., i = floor(r), c = fract(vCol.g*13.+.5*mod(i, 2.))-.5, f = fract(r), sc = smoothstep(.10, .0, abs(f-(1.-c*c*2.6)*.92)); float head = smoothstep(.70, .76, vCol.r); alb = vec3(.86, .85, .82)*(1.-.24*sc*(1.-head)*fine)*(.94+.1*texture(uNoise, vec2(vCol.g*2., vCol.r*5.)).a); alb = mix(alb, vec3(.030, .026, .024), smoothstep(.962, .975, vCol.r-.022*abs(vCol.g-.5)*2.)); gloss = .05; }
  else if (k < 5.5) gloss = .12;
  else if (k < 6.5) { float d = star(vec2((vCol.r-.20)*vCol.b, (vCol.g-.5)*1.6)/.48), w = max(fwidth(d), .01); alb = mix(vec3(.80, .77, .70), vec3(.13, .22, .33), smoothstep(.12, .10, vCol.g)+smoothstep(.88, .90, vCol.g)); alb = mix(alb, vec3(.46, .285, .085), smoothstep(w, -w, d)); thin = .6; }
  else if (k < 7.5) { alb *= (.75+.4*texture(uNoise, vec2(vAt.x*.2, vAt.z*3.)).a)*(1.-.4*smoothstep(.44, .5, abs(fract(vAt.z*4.)-.5))*fine); ao = .75; }
  else if (k < 8.5) { vec2 q = vec2(vCol.r, vCol.g); float c = q.x*1.35+.5, u = fract(c)-.5, y1 = q.y-2.9, y2 = q.y-4.9, a1 = max(abs(u)-.30, abs(y1-.55)-.75+u*u*1.6), a2 = max(abs(u)-.30, abs(y2-.4)-.62+u*u*1.6), a = min(a1, a2); alb = mix(vec3(.62, .60, .55), vec3(.50, .33, .11), smoothstep(.05, .0, abs(a-.06))); alb = mix(alb, vec3(.03, .025, .02), smoothstep(.02, -.02, a)); more += uLamp*vec3(1.8, .90, .28)*smoothstep(.02, -.02, a); }
  float nl = dot(N, uSun); vec3 R = reflect(-V, N); vec3 c = alb*(mix(uLo, uHi, N.y*.5+.5)*ao+uSunCol*(max(nl, 0.)+thin*max(-nl, 0.)))+gloss*uSunCol*pow(max(dot(R, uSun), 0.), 14.)+gloss*.35*uHi; c += more;
  c = airy(c, vPos); vec3 m = heaven(vec3(vPos.x-uFrom.x, max(vPos.y-uFrom.y, 0.)*.3, vPos.z-uFrom.z)/off); c = mix(c, m, v*.75); o = vec4(out_(c), 1.-smoothstep(.55, .985, v));
}`;
export const ROPE_FS = `${AIR}${VEIL}
in vec3 vAt; in float vAlpha, vSide; out vec4 o;
void main(){ if (vAt.y < 0.) discard; float v = veil(vAt, 1.); vec3 c = vec3(.115, .085, .058)*(uLo*.6+uHi*.7+uSunCol*.45); c = airy(c, vAt); o = vec4(out_(c), vAlpha*(1.-abs(vSide)*.5)*(1.-v)); }`;

export const GULL_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aAt; uniform mat4 uP, uM; uniform float uTime, uBirds; out vec3 vPos; out float vOut;
void main(){ float a = aAt.x*6.283+uTime*(.10+.05*aAt.w)*(aAt.w > .5 ? 1. : -1.), R = 7.+13.*aAt.y, dir = aAt.w > .5 ? 1. : -1., beat = sin(uTime*(5.+2.*aAt.w)+aAt.x*20.)*smoothstep(-.2, .5, sin(uTime*.5+aAt.y*9.)); vec3 q = aPos*1.35; float z = abs(aPos.z); q.y += (z*beat*.55+smoothstep(.3, .8, z)*(-.12-beat*.18)+.10*z)*1.35;
  vec3 f = vec3(-sin(a)*dir, 0., cos(a)*dir), s = vec3(f.z, 0., -f.x); vec3 m = vec3(1.+R*cos(a), 9.+12.*aAt.z+1.2*sin(uTime*.4+aAt.x*9.), R*sin(a)); vPos = m+f*q.x+s*q.z+vec3(0., q.y+q.z*.35*dir, 0.); vOut = z; gl_Position = uBirds > .01 ? uP*(uM*vec4(vPos, 1.)) : vec4(2., 2., 2., 1.); }`;
export const GULL_FS = `${AIR}
in vec3 vPos; in float vOut; uniform float uBirds; out vec4 o; void main(){ vec3 alb = mix(vec3(.80, .80, .79), vec3(.10), smoothstep(.70, .76, vOut)); o = vec4(out_(airy(alb*(uHi*.9+uLo*.3+uSunCol*.35), vPos)), uBirds); }`;

// ---------------------------------------------------------------- the room, in inches

const ROOM = `${COMMON}
uniform sampler2D uNoise; uniform float uTime, uEve, uLit; uniform vec3 uFrom, uSunIn; uniform highp sampler2DShadow uShade; uniform mat4 uCast;
vec3 out_(vec3 c){ c = c/(1.+max(c-.64, 0.)*.55); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
float shadow(vec3 p){
  vec4 q = uCast*vec4(p, 1.); vec3 u = q.xyz/q.w*.5+.5; vec2 e = min(u.xy, 1.-u.xy); if (min(e.x, e.y) < .004) return 1.;
  float a = hash(gl_FragCoord.xy)*6.28, s = 0.; vec2 r = vec2(cos(a), sin(a))*.0026; u.z -= .0012; s += texture(uShade, vec3(u.xy+r, u.z)); s += texture(uShade, vec3(u.xy-r, u.z)); s += texture(uShade, vec3(u.xy+vec2(-r.y, r.x)*.5, u.z)); s += texture(uShade, vec3(u.xy+vec2(r.y, -r.x)*.5, u.z)); return s*.25;
}
/** The window is the light: grey and soft in the mist, low and golden in the evening. What faces into the room has it back from the walls. */
vec3 lit(vec3 alb, vec3 N, vec3 p, float thin, float gloss, float sharp){
  vec3 V = normalize(uFrom-p), R = reflect(-V, N), O = normalize(vec3(0., .42, -1.)); float w = max(dot(N, O)*.6+.4, 0.), deep = smoothstep(16., -8., p.z);
  vec3 cool = mix(vec3(.98, .94, .88), vec3(.66, .55, .52), uEve), back = mix(vec3(1.00, .955, .885), vec3(1.02, .77, .55), uEve); vec3 c = alb*(cool*w*w*(.35+.65*deep)+back*(.62+.38*max(N.z, 0.))*(.75+.25*N.y)); c += alb*thin*cool*max(-dot(N, O), 0.)*.8;
  vec3 s = gloss*cool*(.5*smoothstep(.0, .95, -R.z)*(.2+.8*deep)+.6*pow(max(dot(R, O), 0.), sharp));
  if (uEve > 0.) { float nl = dot(N, uSunIn); if (nl > 0. || thin > 0.) { vec3 k = uEve*vec3(2.3, 1.22, .50)*shadow(p); c += alb*k*(max(nl, 0.)+thin*max(-nl, 0.)); s += gloss*k*pow(max(dot(R, uSunIn), 0.), sharp); } }
  return c+s;
}`;
export const THING_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; uniform mat4 uP, uM, uPlace; out vec3 vAt, vPos, vNor, vCol; flat out float vKind;
void main(){ vAt = aPos; vec4 p = uPlace*vec4(aPos, 1.); vPos = p.xyz; vNor = mat3(uPlace)*aNor; vCol = aCol.rgb; vKind = aCol.a; gl_Position = uP*(uM*p); }`;
export const THING_FS = `${ROOM}
in vec3 vAt, vPos, vNor, vCol; flat in float vKind; out vec4 o;
void main(){
  vec3 N = normalize(vNor), alb = vCol; float k = vKind, gloss = .02, thin = 0., ao = 1.; if (k > 5.5 && dot(N, uFrom-vPos) < 0.) N = -N;
  if (k < .5) { vec2 q = abs(N.x) > .6 ? vAt.zy : vAt.xy; float n = texture(uNoise, q*.017).r, m = texture(uNoise, q*.071).b; alb *= .86+.12*n+.14*m; N = normalize(N+vec3(0., (m-.5)*.12, (n-.5)*.12)); ao = abs(N.x) > .6 ? .70+.30*smoothstep(-8., 8., vAt.z) : 1.; }
  else if (k < 1.5) { float n = texture(uNoise, vAt.xy*vec2(.13, .021)+vAt.z*.05).b, m = texture(uNoise, vAt.xy*.31).a; alb *= 1.04+.16*n+.06*m; alb = mix(alb, vec3(.44, .37, .28), smoothstep(.64, .72, m*.5+n*.5)*.7); gloss = .05; }
  else if (k < 2.5) { float g = texture(uNoise, vec2(vAt.x*.021, vAt.z*.30+vAt.y*.2)).b, f = texture(uNoise, vec2(vAt.x*.09, vAt.z*1.7+vAt.y)).a, b = abs(fract((vAt.z+1.6)/5.6)-.5); alb = mix(vec3(.150, .088, .048), vec3(.330, .220, .130), g*.6+f*.4)*(vAt.y > -.4 ? 1.-.75*smoothstep(.487, .497, b) : 1.); gloss = .15*(.5+.8*f);
    if (vAt.y > -.4) { vec2 c = vec2((vAt.x+2.)/5.4, (vAt.z+4.4)/1.25), a = vec2(2.9, 4.7), w = vec2(6.3, -5.6), q = vAt.xz-a; float h = clamp(dot(q, w)/dot(w, w), -.02, 1.04), d = length(q-w*h), r = mix(.5, .8, step(.48, h)); ao = 1.-.62*exp(-dot(c, c)*max(abs(c.x), 1.)); ao *= 1.-.68*smoothstep(r*1.5, r*.25, d); vec2 e = vec2(-6.6, 6.4), y = vec2(5.6, -3.3), z = vAt.xz-e; h = clamp(dot(z, y)/dot(y, y), 0., 1.); ao *= 1.-.45*smoothstep(1.0, .2, length(z-y*h-vec2(.1, .25))); ao *= 1.-.35*smoothstep(1.2, .1, abs(vAt.z-3.6))*smoothstep(-5.0, -6.4, vAt.x); } }
  else if (k < 3.5) { gloss = .85; alb *= .62+.3*texture(uNoise, vAt.xz*.2).b; }
  else if (k < 4.5) { float n = texture(uNoise, vAt.xz*1.3).a; alb *= .7+.6*n; gloss = .10; }
  else if (k < 5.5) { float g = texture(uNoise, vec2(vAt.x+vAt.z*7., vAt.y*5.)*vec2(.09, .30)).a; alb *= .82+.36*g; }
  else { float b = abs(vCol.g), l = fract((vCol.r*30.+b*2.2))-.5; alb = vec3(.86, .85, .82)*(1.-.12*smoothstep(.32, .5, abs(l)))*(1.-.25*smoothstep(.10, .0, b)); alb = mix(alb, vec3(.60, .57, .52), smoothstep(.20, .06, vCol.r)*.4); thin = .5; float cut = smoothstep(.985, .93, b+.10*texture(uNoise, vec2(vCol.r*3., .3)).a); if (cut < .3) discard; }
  o = vec4(out_(lit(alb, N, vPos, thin, gloss, 18.)*ao), uLit);
}`;
export const FACE_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP, uM, uPlace; out vec2 vAt; out vec3 vPos; void main(){ vAt = aXY*vec2(5., 4.); vec4 p = uPlace*vec4(vAt, 0., 1.); vPos = p.xyz; gl_Position = uP*(uM*p); }`;
export const FACE_FS = `${ROOM}
in vec2 vAt; in vec3 vPos; uniform sampler2D uFace; uniform mat4 uPlace; out vec4 o;
void main(){ vec3 alb = texture(uFace, vec2(vAt.x*.1+.5, .5-vAt.y*.125)).rgb; float f = texture(uNoise, vAt*vec2(.16, 2.6)).a; vec3 N = normalize(mat3(uPlace)*vec3(0., (f-.5)*.03, 1.)); o = vec4(out_(lit(alb, N, vPos, 0., .03, 12.)), uLit); }`;
/** The curtain: thin linen that the air from the sea moves. */
export const CLOTH_VS = `
layout(location=0) in vec2 aUv; uniform mat4 uP, uM; uniform float uTime, uSide; out vec3 vPos, vNor; out vec2 vUv;
vec3 at(vec2 u){ float blow = (.5+.5*sin(uTime*.55+uSide*2.))*u.y*u.y, y = 46.-45.6*u.y, a = u.x*30.+sin(u.y*2.2+uTime*.5)*.5, w = uSide < 0. ? 18.2 : 8.; return vec3(uSide*(23.5-w*u.x*(1.-.03*u.y)-blow*.7*u.x), y, 3.4+.75*sin(a)*(.6+.4*u.y)+blow*1.6*(.3+.7*u.x)+.3*sin(uTime*1.1-u.y*5.+u.x*3.)*u.y); }
void main(){ vPos = at(aUv); vec3 a = at(aUv+vec2(.004, 0.))-vPos, b = at(aUv+vec2(0., .01))-vPos; vNor = normalize(cross(a, b)); vUv = aUv; gl_Position = uP*(uM*vec4(vPos, 1.)); }`;
export const CLOTH_FS = `${ROOM}
in vec3 vPos, vNor; in vec2 vUv; out vec4 o;
void main(){ vec3 N = normalize(vNor); if (dot(N, uFrom-vPos) < 0.) N = -N; float w = texture(uNoise, vUv*vec2(9., 14.)).a, e = smoothstep(.0, .01, 1.-vUv.x); vec3 c = lit(vec3(.80, .775, .72)*(.92+.14*w), N, vPos, 1.1, 0., 8.); o = vec4(out_(c), (.66+.30*pow(1.-abs(normalize(N).z), 1.5)+.06*w)*uLit*e); }`;
export const CAST_VS = 'layout(location=0) in vec3 aPos; uniform mat4 uP, uPlace; void main(){ gl_Position = uP*(uPlace*vec4(aPos, 1.)); }';
export const CAST_FS = 'void main(){}';

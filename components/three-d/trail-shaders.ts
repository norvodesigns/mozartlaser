// What the graphics chip runs for the slate winter sky coasters: stone by the light of two candles and of the first sun, and the sky of one whole night.

import { COMMON } from './kit-shaders';

const AIR = `${COMMON}
uniform sampler2D uNoise; uniform float uTime, uNight, uDay, uFrost; uniform vec3 uFrom, uLampA, uLampB, uLampCol, uSun, uSunCol, uHi, uLo, uFar;
uniform highp sampler2DShadow uShA, uShB, uShS; uniform mat4 uCaA, uCaB, uCaS;
vec3 out_(vec3 c){ c = c/(1.+max(c-.62, 0.)*.60); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
float shade(highp sampler2DShadow t, mat4 m, vec3 p, float soft, float off){
  vec4 q = m*vec4(p, 1.); if (q.w <= 0.) return 1.; vec3 u = q.xyz/q.w*.5+.5; vec2 e = min(u.xy, 1.-u.xy); if (min(e.x, e.y) < .004 || u.z > 1.) return 1.;
  float a = hash(gl_FragCoord.xy)*6.28; vec2 r = vec2(cos(a), sin(a))*soft, w = vec2(-r.y, r.x)*.55; u.z -= off; return .25*(texture(t, vec3(u.xy+r, u.z))+texture(t, vec3(u.xy-r, u.z))+texture(t, vec3(u.xy+w, u.z))+texture(t, vec3(u.xy-w, u.z)));
}
/** Two candles, each for its own step; the sun; and what the sky gives. */
vec3 lit(vec3 alb, vec3 N, vec3 p, float thin, float gloss, float ao){
  vec3 V = normalize(uFrom-p), R = reflect(-V, N), c = mix(uLo, uHi, N.y*.5+.5), s = vec3(0.);
  if (uNight > 0.) {
    bool up = p.y > 4.23 || p.z < -.35; vec3 d = (up ? uLampB : uLampA)-p; float r = dot(d, d), n; d /= sqrt(r); n = dot(N, d); vec3 k = uLampCol*uNight*(8.4/(8.+r));
    if (n > 0. || thin > 0.) { if (r < 1200.) k *= up ? shade(uShB, uCaB, p, .0042, .0030) : shade(uShA, uCaA, p, .0042, .0030); c += k*(max(n, 0.)+thin*(.35+.65*max(-n, 0.))); s += k*pow(max(dot(R, d), 0.), 18.); }
  }
  if (uDay > 0.) { float n = dot(N, uSun); vec3 k = uSunCol*uDay; if (n > 0. || thin > 0.) { if (p.z > -60.) k *= shade(uShS, uCaS, p, .0011, .0016); c += k*(max(n, 0.)+thin*(.3+.7*max(-n, 0.))); s += k*pow(max(dot(R, uSun), 0.), 26.); } }
  return (alb*c+gloss*s)*ao;
}
vec3 airy(vec3 c, vec3 p){ float l = length(p-uFrom); return mix(c, uFar, 1.-exp(-max(l-90., 0.)*.0011)); }
`;

export const THING_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; uniform mat4 uP, uM, uPlace; out vec3 vAt, vPos, vNor, vTone; out float vKind;
void main(){ vAt = aPos; vec4 p = uPlace*vec4(aPos, 1.); vPos = p.xyz; vNor = mat3(uPlace)*aNor; vTone = aCol.rgb; vKind = aCol.a; gl_Position = uP*(uM*p); }`;
export const THING_FS = `${AIR}
in vec3 vAt, vPos, vNor, vTone; in float vKind; uniform float uBurn, uFlame; out vec4 o;
void main(){
  vec3 N = normalize(vNor), alb = vTone, V = normalize(uFrom-vPos), glow = vec3(0.); if (dot(N, V) < 0.) N = -N; float k = vKind, thin = 0., gloss = .02, ao = 1.;
  if (k < .5) { // the steps: pale stone, worn, with lichen on it
    vec2 q = abs(N.y) > .6 ? vPos.xz : vPos.xy*vec2(1., 1.3)+vec2(0., vPos.z); float a = texture(uNoise, q*.045).r, b = texture(uNoise, q*.21+.3).g, c = texture(uNoise, q*.9).a, l = texture(uNoise, q*.075+.6).r*.6+texture(uNoise, q*.42).b*.4;
    float e = .10, bx = texture(uNoise, (q+vec2(e, 0.))*.21+.3).g, by = texture(uNoise, (q+vec2(0., e))*.21+.3).g, cx = texture(uNoise, (q+vec2(e*.4, 0.))*.9).a, cy = texture(uNoise, (q+vec2(0., e*.4))*.9).a; vec2 g = vec2(b-bx, b-by)*1.7+vec2(c-cx, c-cy)*.42; N = normalize(N+(abs(N.y) > .6 ? vec3(g.x, 0., g.y) : vec3(g.x, g.y, 0.))*1.25);
    alb *= (.62+.55*a)*(.70+.55*b)*(.84+.30*c); alb = mix(alb, vec3(.36, .335, .20), smoothstep(.60, .74, l)*.55); alb = mix(alb, vec3(.62, .60, .54), smoothstep(.36, .26, l)*.45); float foot = vPos.y-floor((vPos.y+.35)/4.3)*4.3; ao = mix(1., .55+.45*smoothstep(-.1, 1.1, foot), step(abs(N.y), .75)); alb = mix(alb, vec3(.075, .095, .035), smoothstep(.55, .1, foot+.7*(b-.4))*step(abs(vNor.y), .5)*.75);
    float fr = uFrost*smoothstep(.35, .95, N.y)*smoothstep(.30, .68, a*.45+b*.35+c*.25+.10*uFrost); alb = mix(alb, vec3(.80, .83, .88), fr*.80); vec2 i = floor(q*46.); gloss = .03+fr*step(.982, hash(i))*3.5*smoothstep(.55, .1, length(fract(q*46.)-.5)); }
  else if (k < 1.5) { vec2 q = vPos.xz; float a = texture(uNoise, q*.011).r, b = texture(uNoise, q*.05).g, c = texture(uNoise, q*vec2(.31, .16)).a; alb *= .5+.6*a+.5*b; alb = mix(alb, vec3(.60, .63, .66), uFrost*(.25+.65*c)*(.5+.5*a)); ao = .7+.4*c; }
  else if (k < 2.5) { float d = max(uBurn-vAt.y, 0.); glow = vec3(1.25, .56, .17)*uNight*uFlame*(exp(-d*1.05)*.95+.07); thin = .2; gloss = .06; }
  else if (k < 3.5) { glow = vec3(1.4, .4, .08)*uNight*smoothstep(uBurn+.10, uBurn+.25, vAt.y); }
  else if (k < 4.9) { vec2 q = vec2(atan(vAt.z, vAt.x)*3., vAt.y*2.2); float f = texture(uNoise, q*.9).a, g = texture(uNoise, q*.14).r; alb *= .80+.35*g; alb = mix(alb, vec3(.16, .10, .06), smoothstep(.72, .80, f)*.7); if (k < 4.3) alb = mix(alb, vec3(.27, .20, .14), smoothstep(.62, .50, vAt.y)); else ao = .5+.5*smoothstep(2.4, 3.05, vAt.y); gloss = .10; }
  else if (k < 5.5) { gloss = .5; vec3 R = reflect(-V, N); alb = mix(alb, vec3(.24, .125, .055), smoothstep(1.02, 1.26, length(vAt.xz))*.8); glow = mix(uLo, uHi, .8)*.10; }
  else if (k < 6.5) { float v = texture(uNoise, vAt.xz*1.6).a; alb *= .65+.7*v; thin = .22; gloss = .04; alb = mix(alb, vec3(.62, .60, .58), uFrost*.35*smoothstep(.2, .9, N.y)); }
  else if (k < 7.5) { float g = texture(uNoise, vec2(atan(vAt.x, vAt.z), vAt.y*.02)).a; alb *= .6+.8*g; alb = mix(alb, vec3(.55, .57, .60), uFrost*.35*smoothstep(.1, .9, N.y)); }
  else if (k < 8.5) { thin = .5; gloss = .10; alb *= .8+.35*texture(uNoise, vAt.xy*1.3).a; glow = alb*uNight*.34; }
  else { // wine: dark, and the candle comes through it on its far side
    bool top = k > 11.2; vec3 side = normalize(cross(vec3(0., 1., 0.), V)); float x = dot(N, side), e = max(dot(N, V), 0.); vec2 f = vec2(x-.34, (vAt.y-2.35)*.52), g = vec2(x+.62, (vAt.y-1.7)*.30); alb = vec3(.10, .006, .006);
    glow = uNight*(top ? vec3(.20, .022, .010) : vec3(.115, .0065, .0045)*(.35+.65*e)+vec3(1.15, .20, .040)*exp(-dot(f, f)*7.)*.85+vec3(.62, .060, .016)*exp(-dot(g, g)*9.)*.5+vec3(.34, .028, .010)*smoothstep(.75, .30, vAt.y)*e); gloss = top ? .5 : .05; }
  o = vec4(out_(airy(lit(alb, N, vPos, thin, gloss, ao)+glow, vPos)), 1.);
}`;
export const CAST_VS = 'layout(location=0) in vec3 aPos; uniform mat4 uP, uPlace; void main(){ gl_Position = uP*(uPlace*vec4(aPos, 1.)); }';
export const CAST_FS = 'void main(){}';

/** Slate, split by hand, with a pale engraving. uTile: where in the picture of the four its own is; uUnder: which way round the stone lies. */
export const SLATE_FS = `${AIR}
in vec3 vAt, vPos, vNor, vTone; in float vKind; uniform sampler2D uStone, uMarks; uniform vec4 uUnder; uniform vec3 uTile; uniform mat4 uPlace; uniform float uWake, uHalf; out vec4 o;
float grain(vec2 q){ return textureLod(uStone, q, 0.).g; }
void main(){
  vec3 N = normalize(vNor); vec2 a = vAt.xy/uHalf, b = vec2(dot(uUnder.xy, a), dot(uUnder.zw, a)), q = vec2(.5+.5*b.x, .5-.5*b.y); float ink = 0., gloss = .10; vec3 alb;
  if (vKind > 9.5) {
    vec3 st = texture(uStone, q).rgb; float e = 1./340., h = grain(q), hx = grain(q+vec2(e, 0.)), hy = grain(q+vec2(0., e)); vec2 g = vec2(h-hx, hy-h); g = vec2(uUnder.x*g.x+uUnder.z*g.y, uUnder.y*g.x+uUnder.w*g.y); vec2 w = vec2(texture(uNoise, a*.23+uUnder.xy*.3).r-texture(uNoise, (a+vec2(.05, 0.))*.23+uUnder.xy*.3).r, texture(uNoise, a*.23+uUnder.xy*.3).r-texture(uNoise, (a+vec2(0., .05))*.23+uUnder.xy*.3).r);
    float flat_ = smoothstep(.75, .98, vNor.z*0.+dot(N, normalize(mat3(uPlace)*vec3(0., 0., 1.)))); N = normalize(N+mat3(uPlace)*vec3(g*2.6+w*1.9, 0.)*flat_); alb = st*vec3(.60, .62, .66); vec2 t = uTile.xy+(vec2(.5+.5*a.x, .5-.5*a.y))*uTile.z; ink = smoothstep(.03, .55, texture(uMarks, t).r)*step(max(abs(a.x), abs(a.y)), .985); alb = mix(alb, vec3(.90, .92, .92), ink*.94); gloss = mix(.12, .03, ink);
  } else { float s = texture(uNoise, vec2(atan(vAt.y, vAt.x)*1.4, vAt.z*2.1)).a, t = texture(uNoise, vec2(atan(vAt.y, vAt.x)*5., vAt.z*9.)).b; alb = vTone*(.45+.9*s+.5*t); N = normalize(N+mat3(uPlace)*vec3(0., 0., (s-.5)*1.4)); }
  vec3 V = normalize(uFrom-vPos); if (dot(N, V) < 0.) N = -N; vec3 c = lit(alb, N, vPos, 0., gloss, 1.)+ink*vec3(.105, .098, .088)*uNight; if (uWake > 0.) c += uWake*vec3(.72, .86, 1.12)*ink*step(-.62, a.y)*step(length(a), .79);
  o = vec4(out_(c), 1.);
}`;

/** Glass: hardly there, but for its edges and the light in it. uWarm: how much of a flame there is inside. */
export const GLASS_FS = `${AIR}
in vec3 vAt, vPos, vNor, vTone; in float vKind; uniform float uWarm, uBurn; out vec4 o;
void main(){
  vec3 N = normalize(vNor), V = normalize(uFrom-vPos); if (dot(N, V) < 0.) N = -N; float e = 1.-max(dot(N, V), 0.), f = (.035+.62*pow(e, 3.2))*(1.-.45*uDay); vec3 R = reflect(-V, N), env = mix(uLo, uHi, smoothstep(-.3, .7, R.y))*1.5, c = env*f, la = normalize(uLampA-vPos), lb = normalize(uLampB-vPos);
  c += uLampCol*uNight*(pow(max(dot(R, la), 0.), 90.)*1.1+pow(max(dot(R, lb), 0.), 90.)*.5)*(1.-uWarm*.7); c += uSunCol*uDay*(pow(max(dot(R, uSun), 0.), 160.)*1.6+.05*f); if (uWarm > 0.) c += uWarm*uNight*vec3(1.3, .56, .16)*(.045+.55*pow(e, 2.4))*exp(-abs(vAt.y-uBurn-.45)*.62);
  c *= .35+.65*smoothstep(0., .45, vAt.y); o = vec4(toSrgb(c), clamp(f*.42, 0., 1.));
}`;

// ---------------------------------------------------------------- the sky

const LOOK = `uniform vec2 uView; uniform float uDpr; uniform vec3 uCam; uniform mat3 uTurn;
vec3 way(){ vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); return normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)); }`;
/** From the last light of the evening to the first of the morning. */
export const SKY_FS = `${COMMON}
uniform sampler2D uNoise; uniform float uTime, uDusk, uDawn; out vec4 o; ${LOOK}
void main(){
  vec3 d = way(); float h = max(d.y, 0.), az = atan(d.x, -d.z); vec3 c = mix(vec3(.022, .046, .098), vec3(.0060, .0105, .029), 1.-exp(-h*3.4)); c += uDusk*(vec3(.115, .085, .080)*exp(-h*12.)+vec3(.012, .026, .050)*exp(-h*3.)+vec3(.24, .095, .035)*exp(-h*10.)*smoothstep(.1, -1.4, az));
  float n = textureLod(uNoise, vec2(az*.24, h*.42)+.13, 1.).r; c *= .86+.28*n;
  if (uDawn > 0.) { vec3 low = mix(vec3(.80, .50, .44), vec3(1.02, .66, .40), smoothstep(-.6, .9, az)), day = mix(mix(low, vec3(.60, .59, .69), smoothstep(.01, .17, h)), vec3(.20, .34, .60), smoothstep(.09, .85, h)); float st = textureLod(uNoise, vec2(az*.30+h*.12, h*1.9+az*.10)+.4, 0.).r*.6+textureLod(uNoise, vec2(az*.95, h*5.2), 0.).g*.4, k = smoothstep(.02, 1., uDawn*1.75-h*.62+az*.10);
    day = mix(day, vec3(1.08, .74, .60), smoothstep(.50, .74, st)*smoothstep(.02, .10, h)*smoothstep(.62, .25, h)*.62); c = mix(c, day*mix(.55, 1., smoothstep(.4, 1., uDawn)), k); }
  o = vec4(toSrgb(c/(1.+max(c-.62, 0.)*.6))+(hash(gl_FragCoord.xy)-.5)/255., 1.);
}`;
/** The hills across the valley, one behind the other, and the lights of a village, which go out as the night goes on. */
export const HILL_FS = `${COMMON}
uniform sampler2D uNoise; uniform float uTime, uDusk, uDawn, uSunny, uLate; out vec4 o; ${LOOK}
float ridge(float az, float k){ return textureLod(uNoise, vec2(az*(.34+.16*k)+.19*k, .13+.21*k), 0.).r*.66+textureLod(uNoise, vec2(az*(1.6+.5*k), .4+.1*k), 0.).g*.24+textureLod(uNoise, vec2(az*(9.+5.*k), .7), 0.).a*(.035+.030*k); }
void main(){
  vec3 d = way(); float az = atan(d.x, -d.z), px = 1.3/uCam.x/uDpr, a = 0.; vec3 c = vec3(0.);
  for (int i = 0; i < 4; i++) { float k = float(i), t = mix(.034, -.040, k/3.)+mix(.062, .050, k/3.)*(ridge(az, k)-.35), e = d.y-t, on = smoothstep(px, -px, e); if (on <= 0.) continue;
    float lean = (ridge(az+.012, k)-ridge(az-.012, k))*18., field = textureLod(uNoise, vec2(az*2.2+k*.3, d.y*11.+k*.17), 0.).g, wood = textureLod(uNoise, vec2(az*13., d.y*30.), 0.).a, down = -e;
    vec3 n = mix(vec3(.020, .037, .072), vec3(.0060, .0105, .021), k/3.)*(.8+.4*field)+uDusk*vec3(.020, .020, .026)*(1.-k/3.), m = mix(vec3(.42, .43, .55), vec3(.150, .150, .100), k/3.)*(.70+.45*field+.25*wood); m = mix(m, m*vec3(1.9, 1.35, .82)+vec3(.05, .025, 0.), uSunny*clamp(.42+lean*.8, 0., 1.)*(.45+.55*k/3.)); m = mix(m, vec3(.86, .70, .62)*mix(.6, 1., uSunny), (1.-k/4.2)*.78*smoothstep(.004, .036, down)); n = mix(n, m*mix(.4, 1., uDawn), smoothstep(.12, .85, uDawn));
    if (i > 1 && uDawn < .7) { vec2 g = vec2(az*70., d.y*130.+k*7.3), f = floor(g); float r = hash(f), near = smoothstep(.42, .10, abs(az-.24+.07*k)); vec2 v = fract(g)-.5-(vec2(hash(f+7.), hash(f+3.))-.5)*.6; if (r > 1.-.26*near*smoothstep(.0, .008, down)) n += vec3(1.25, .70, .26)*exp(-dot(v, v)*mix(36., 70., hash(f+9.)))*step(uLate, hash(f+1.)*1.1)*(1.-uDawn)*1.1; }
    c = a > 0. ? mix(c, n, on) : n; a = max(a, on); }
  o = vec4(toSrgb(c/(1.+max(c-.62, 0.)*.6))+(hash(gl_FragCoord.xy)-.5)/255., a);
}`;

const POLAR = `uniform mat4 uP, uM; uniform vec2 uScreen; uniform vec2 uTilt; vec3 dir(float a, float r){ return vec3(sin(r)*cos(a), sin(r)*sin(a), -cos(r)); } float high(vec3 d){ return d.y*uTilt.x-d.z*uTilt.y; }`;
/** What each star draws in a night: a piece of a circle round the pole. aAt: where it began, how far from the pole, how bright. */
export const TRAIL_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aLook; ${POLAR} uniform float uHead, uTail, uThin; out float vSide; out vec4 vCol;
void main(){ float a = aAt.x+mix(uTail, uHead, aV.x), big = pow(aAt.z, .36); vec3 d = dir(a, aAt.y), t = vec3(-sin(a), cos(a), 0.); vec4 c = uP*(uM*vec4(d*1000., 1.)), e = uP*(uM*vec4((d+t*.004)*1000., 1.)); float w = uThin*(.62+.95*min(big, 1.7)); vec2 s = c.w > 1. && e.w > 1. ? (e.xy/e.w-c.xy/c.w)*uScreen : vec2(1., 0.); s = length(s) > 1e-5 ? normalize(s) : vec2(1., 0.); vSide = aV.y; vCol = vec4(aLook.rgb*(.20+.80*min(big, 1.25))*smoothstep(.0, .22, high(d))*mix(.42, 1., aV.x), 1.); c.xy += vec2(-s.y, s.x)*aV.y*w/uScreen*c.w; gl_Position = c; }`;
export const TRAIL_FS = `
in float vSide; in vec4 vCol; uniform float uMuch; out vec4 o; void main(){ float a = smoothstep(1., .15, abs(vSide))*uMuch; o = vec4(vCol.rgb*a, 0.); }`;
export const DOT_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aLook; ${POLAR} uniform float uHead, uTime, uPole, uThin; uniform vec2 uNamed; out vec2 vV; flat out vec4 vCol; flat out float vBig;
void main(){ vec3 d = dir(aAt.x+uHead, aAt.y); float m = pow(aAt.z, .33), named = aLook.a > 1.5 ? uNamed.y : aLook.a > .5 ? uNamed.x : gl_InstanceID == 12 ? uPole : 0.; float big = (1.0+3.4*min(m, 1.5))*(1.+.60*named)*uThin, seen = clamp(m*.95, 0., 1.)*smoothstep(.0, .14, high(d)); seen *= 1.-.20*(.5+.5*sin(uTime*(2.+3.*aAt.w)+aAt.w*40.))*(1.-min(named, 1.)*.7); vCol = vec4(aLook.rgb, seen); vV = aV; vBig = big/uThin; vec4 c = uP*(uM*vec4(d*1000., 1.)); c.xy += aV*big*4.2/uScreen*c.w; gl_Position = c; }`;
export const DOT_FS = `
in vec2 vV; flat in vec4 vCol; flat in float vBig; uniform float uMuch; out vec4 o;
void main(){ float r = length(vV)*4.2, core = exp(-r*r*2.6), halo = exp(-r*1.55)*.30*smoothstep(1.4, 4., vBig)*(1.-smoothstep(.75, 1., length(vV))), ray = smoothstep(3.6, 6.4, vBig)*.36*(exp(-abs(vV.x)*30.)*exp(-abs(vV.y)*4.6)+exp(-abs(vV.y)*30.)*exp(-abs(vV.x)*4.6)); vec3 c = mix(vCol.rgb, vec3(1.), core*.75)*(core*1.25+halo+ray)*vCol.a*uMuch; o = vec4(c, 0.); }`;
/** The lines between them, as they are cut into the slate. */
export const LINK_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aAt; ${POLAR} uniform float uHead, uThin; uniform vec2 uNamed; out float vSide, vAlong; flat out float vA;
void main(){ vec4 p = uP*(uM*vec4(dir(aAt.x+uHead, aAt.y)*1000., 1.)), q = uP*(uM*vec4(dir(aAt.z+uHead, aAt.w)*1000., 1.)); vA = gl_InstanceID < 7 ? uNamed.x : uNamed.y; if (p.w < 1. || q.w < 1.) { gl_Position = vec4(2., 2., 2., 1.); vSide = 0.; vAlong = 0.; return; } vec2 d = (q.xy/q.w-p.xy/p.w)*uScreen; float l = max(length(d), 1.); d /= l; vec4 c = aV.x > .5 ? q : p; float gap = min(7.*uThin, l*.3); vSide = aV.y; vAlong = aV.x; c.xy += (vec2(-d.y, d.x)*aV.y*1.15*uThin+d*(aV.x > .5 ? -gap : gap))/uScreen*c.w; gl_Position = c; }`;
export const LINK_FS = `
in float vSide, vAlong; flat in float vA; uniform float uMuch; out vec4 o; void main(){ float a = vA*uMuch*smoothstep(1., .3, abs(vSide)); o = vec4(vec3(.74, .84, 1.)*a*.62, a*.2); }`;

// What the graphics chip runs for the winter sky coasters: a porch in the snow at night, in inches, and the stars over it, in light-years.

import { COMMON } from './kit-shaders';

const AIR = `${COMMON}
uniform sampler2D uNoise; uniform float uTime, uHome; uniform vec3 uFrom, uLamp, uLampCol, uHi, uLo, uFar;
uniform highp sampler2DShadow uShade; uniform mat4 uCast;
vec3 out_(vec3 c){ c = c/(1.+max(c-.62, 0.)*.60); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
float shadow(vec3 p){
  vec4 q = uCast*vec4(p, 1.); if (q.w <= 0.) return 1.; vec3 u = q.xyz/q.w*.5+.5; vec2 e = min(u.xy, 1.-u.xy); if (min(e.x, e.y) < .004 || u.z > 1.) return 1.;
  float a = hash(gl_FragCoord.xy)*6.28, s = 0.; vec2 r = vec2(cos(a), sin(a))*.0030; u.z -= .0011;
  s += texture(uShade, vec3(u.xy+r, u.z)); s += texture(uShade, vec3(u.xy-r, u.z)); s += texture(uShade, vec3(u.xy+vec2(-r.y, r.x)*.5, u.z)); s += texture(uShade, vec3(u.xy+vec2(r.y, -r.x)*.5, u.z)); return s*.25;
}
/** The lamp on the porch, and the blue of the snow and the sky. */
vec3 lit(vec3 alb, vec3 N, vec3 p, float thin, float gloss, float ao){
  vec3 V = normalize(uFrom-p), R = reflect(-V, N), d = uLamp-p, c = mix(uLo, uHi, N.y*.5+.5), s = vec3(0.); float r = dot(d, d), n; d /= sqrt(r); n = dot(N, d);
  vec3 k = uLampCol*(1.55/(1.+r/330.)); if (p.z > -40. && (n > 0. || thin > 0.)) k *= shadow(p); c += k*(max(n, 0.)+thin*(.35+.65*max(-n, 0.))); s += k*pow(max(dot(R, d), 0.), 24.); return (alb*c+gloss*s)*ao;
}
vec3 airy(vec3 c, vec3 p){ float l = length(p-uFrom); return mix(c, uFar, 1.-exp(-max(l-60., 0.)*.00030)); }
`;

export const THING_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; uniform mat4 uP, uM, uPlace; out vec3 vAt, vPos, vNor, vTone; flat out float vKind;
void main(){ vAt = aPos; vec4 p = uPlace*vec4(aPos, 1.); vPos = p.xyz; vNor = mat3(uPlace)*aNor; vTone = aCol.rgb; vKind = aCol.a; gl_Position = uP*(uM*p); }`;
/** 0 weathered boards, 1 bark, 2 split wood, 3 snow, 4 enamel, 5 cocoa, 6 needles, 8 the scales of a cone, 9 a coaster's side. */
export const THING_FS = `${AIR}
in vec3 vAt, vPos, vNor, vTone; flat in float vKind; out vec4 o;
float bumps(vec2 q){ return texture(uNoise, q*.16).r*.6+texture(uNoise, q*.55).g*.3+texture(uNoise, q*1.7).b*.1; }
void main(){
  vec3 N = normalize(vNor), alb = vTone, V = normalize(uFrom-vPos); vec3 glow = vec3(0.); float k = vKind, thin = 0., gloss = .02, ao = 1., keep = uHome; if (dot(N, V) < 0.) N = -N; bool big = vPos.z < -60.;
  if (k < .5) { vec2 q = vec2(vAt.z+vAt.y, vAt.x); float b = floor((vAt.z+20.)/3.05), g = texture(uNoise, vec2(q.x*.22+b*.37, q.y*.010+b*.2)).b, f = texture(uNoise, vec2(q.x*1.3+b*.1, q.y*.035)).a, c = texture(uNoise, vec2(q.x*.85+b*.3, q.y*.006)).a; alb *= .55+.55*g+.45*f; alb *= 1.-.55*smoothstep(.70, .84, c); N = normalize(N+vec3(0., 0., (f-.5)*.35)); gloss = .05;
    // a breath of snow that has blown in, lying in the grain
    float w = texture(uNoise, vPos.xz*vec2(.030, .052)+vec2(.34, .12)).r+.30*smoothstep(1.2, -3.4, vPos.z)-.20*smoothstep(-6., 5., vPos.x), gr = (f-.5)*.30+(texture(uNoise, vPos.xz*.9).a-.5)*.16, fr = smoothstep(.50, .78, w+gr)*step(.5, vNor.y); alb = mix(alb, vec3(.62, .67, .74), fr*.62); gloss = mix(gloss, .06, fr); }
  else if (k < 1.5) { float a = atan(vAt.y-2.05, vAt.z+1.35), g = texture(uNoise, vec2(a*.42, vAt.x*.055)).b, f = texture(uNoise, vec2(a*1.6, vAt.x*.22)).a, d = smoothstep(.55, .30, g); alb *= (.45+.75*g+.45*f)*(1.-.55*d); N = normalize(N+vec3((f-.5)*.5, (g-.5)*.9, 0.)); }
  else if (k < 2.5) { float g = texture(uNoise, vec2(length(vAt.yz-vec2(2.05, -1.35))*.45, vAt.x*.02)).a; alb *= .7+.5*g; }
  else if (k < 3.5) { // snow: soft, blue in its shadows, and here and there a grain that glints
    vec2 q = big ? vPos.xz*.012 : vPos.xz+vPos.y*.5; float e = big ? .9 : .10, h = bumps(q), hx = bumps(q+vec2(e, 0.)), hz = bumps(q+vec2(0., e)); N = normalize(N+vec3(h-hx, 0., h-hz)*(big ? .5 : 2.2)); thin = big ? 0. : .22; gloss = .02; if (!big) { vec2 g = q*34., i = floor(g); float s = hash(i); gloss += step(.985, s)*smoothstep(.5, .1, length(fract(g)-.5))*pow(max(dot(normalize(vec3(hash(i+3.)-.5, 1.2, hash(i+7.)-.5)), normalize(V+normalize(uLamp-vPos))), 0.), 40.)*9.; } ao = .82+.18*h; if (big) { vec2 g = (vPos.xz-vec2(590., -2110.))/vec2(230., 130.); glow = vec3(1.0, .50, .18)*.30*exp(-dot(g, g))*smoothstep(30., 0., vPos.y); } }
  else if (k < 4.9) { bool in_ = k > 4.3; if (!in_ && k < 4.1) { vec2 q = vec2(atan(vAt.z, vAt.x)*4.6, vAt.y*2.9), i = floor(q), f = fract(q)-.5; float r = .05+.13*hash(i+5.)*hash(i+9.); alb = mix(alb, vec3(.55, .60, .66), smoothstep(r+.03, r-.03, length(f-(vec2(hash(i), hash(i+3.))-.5)*.6))*step(.35, hash(i+13.))); } gloss = k > 4.5 ? .01 : .42; thin = k > 4.5 ? .3 : 0.; vec3 R = reflect(-V, N); alb += (k > 4.5 ? 0. : 1.)*mix(uLo, uHi*2., smoothstep(-.2, .8, R.y))*(.05+.5*pow(1.-max(dot(N, V), 0.), 4.)); if (k > 4.3 && k < 4.5) ao = .55+.45*smoothstep(2.4, 3.3, vAt.y); }
  else if (k < 5.5) { gloss = .30; alb *= .8+.4*texture(uNoise, vAt.xz*.3+uTime*.004).g; }
  else if (k < 6.5) { thin = .25; gloss = .05; alb = mix(alb, vec3(.55, .62, .70), .55*smoothstep(.35, .9, N.y)*texture(uNoise, vPos.xz*.7).a); }
  else if (k < 8.5) { float a = clamp(length(vPos-vec3(-5.3, .62, 2.15)), 0., 1.6); ao = .55+.45*smoothstep(.2, .8, a); alb = mix(alb, vec3(.6, .66, .74), .5*smoothstep(.5, 1., N.y)); }
  else { float g = texture(uNoise, vec2(atan(vAt.y, vAt.x)*2.6, vAt.z*.5)).a, f = texture(uNoise, vec2(atan(vAt.y, vAt.x)*9., vAt.z*1.5)).b; alb *= .4+.9*g+.5*f; keep = uHome; }
  vec3 c = airy(lit(alb, N, vPos, thin, gloss, ao), vPos)+glow; if (k > 9.5) c = vTone*2.1; o = vec4(out_(c), keep);
}`;
export const CAST_VS = 'layout(location=0) in vec3 aPos; uniform mat4 uP, uPlace; void main(){ gl_Position = uP*(uPlace*vec4(aPos, 1.)); }';
export const CAST_FS = 'void main(){}';

/** A fir: one height, many places. aAt: x, z, how high, how it is turned. */
export const FIR_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aAt; uniform mat4 uP, uM; out vec3 vPos, vNor; out vec4 vCol;
void main(){ float c = cos(aAt.w), s = sin(aAt.w); vec3 p = vec3(aPos.x*c+aPos.z*s, aPos.y, aPos.z*c-aPos.x*s), n = vec3(aNor.x*c+aNor.z*s, aNor.y, aNor.z*c-aNor.x*s); vPos = p*aAt.z+vec3(aAt.x, -32.+smoothstep(-1700., -3200., aAt.y)*36., aAt.y); vNor = n; vCol = aCol; gl_Position = uP*(uM*vec4(vPos, 1.)); }`;
export const FIR_FS = `${AIR}
in vec3 vPos, vNor; in vec4 vCol; out vec4 o;
void main(){ vec3 N = normalize(vNor); if (dot(N, uFrom-vPos) < 0.) N = -N; float w = vCol.a-7., n = texture(uNoise, vPos.xy*.021+vPos.z*.013).a; vec3 alb = mix(vCol.rgb, vec3(.74, .79, .86), smoothstep(.30, .62, w+(n-.5)*.7)*step(1.5, vCol.a)); o = vec4(out_(airy(lit(alb, normalize(N+vec3(0., .3, 0.)), vPos, 0., 0., .75+.35*n), vPos)), uHome); }`;

/** A coaster's face. uTile: which part of the picture is its own. Its burnt lines can glow, and it can give way to what lies behind it. */
export const FACE_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP, uM, uPlace; out vec2 vAt; out vec3 vPos;
void main(){ vAt = aXY*2.02; vec4 p = uPlace*vec4(vAt, 0., 1.); vPos = p.xyz; gl_Position = uP*(uM*p); }`;
export const FACE_FS = `${AIR}
in vec2 vAt; in vec3 vPos; uniform sampler2D uFace; uniform vec3 uTile; uniform mat4 uPlace; uniform float uWake, uGone; out vec4 o;
void main(){
  float r = length(vAt), edge = smoothstep(2.005, 2.005-max(fwidth(r), .004)*1.5, r); if (edge < .01) discard; vec2 u = uTile.xy+vec2(vAt.x*.25+.5, .5-vAt.y*.25)*uTile.z; vec3 alb = texture(uFace, u).rgb; float f = texture(uNoise, vAt*vec2(.35, 1.9)).a, g = dot(alb, vec3(.3, .6, .1)); alb *= .92+.16*f;
  vec3 c = lit(alb, normalize(mat3(uPlace)*vec3((f-.5)*.06, (f-.5)*.08, 1.)), vPos, 0., .035, 1.); float ink = smoothstep(.085, .035, g)*step(-.75, vAt.y)*step(r, 1.55), a = 1.;
  if (uWake > 0.) c += uWake*mix(vec3(2.1, .34, .03), vec3(2.1, 1.48, .68), uWake)*ink;
  if (uGone > 0.) { float w = texture(uNoise, vAt*vec2(.10, .16)+.2).r*.62+texture(uNoise, vAt*vec2(.42, .6)).g*.38; a = 1.-smoothstep(w-.16, w+.16, uGone*1.32-.16); a = max(a, ink*(1.-smoothstep(.80, 1., uGone))); }
  o = vec4(out_(c), a*edge*uHome);
}`;

// ---------------------------------------------------------------- the sky

/** Night, with a last blue at its foot while one stands on the porch, and the Milky Way where it is. */
export const SKY_FS = `${COMMON}
uniform sampler2D uNoise; uniform vec2 uView; uniform float uDpr, uHome, uTime; uniform vec3 uCam, uPole, uSkyHi, uSkyLo, uHeart; uniform mat3 uTurn, uTurnStars; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 e = vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.), d = normalize(uTurn*e), q = normalize(uTurnStars*e); float h = max(d.y, 0.), b = dot(q, uPole); vec3 c = mix(vec3(.0042, .0062, .0145), mix(uSkyLo, uSkyHi, 1.-exp(-h*3.6)), uHome);
  vec2 t = q.xy/(1.+abs(q.z)); float n = textureLod(uNoise, t*.42+.1, 1.).r*.55+textureLod(uNoise, t*1.3, 1.).g*.45, m = textureLod(uNoise, t*.9+.5, 1.).b, band = exp(-b*b*17.), rift = smoothstep(.50, .68, m)*exp(-b*b*70.);
  c += band*(vec3(.030, .036, .062)+vec3(.030, .024, .026)*max(dot(q, uHeart), 0.))*(.25+1.7*n*n)*(1.-.75*rift)*mix(1.15, .55*smoothstep(.0, .4, h), uHome); c += (1.-uHome)*vec3(.010, .006, .016)*smoothstep(.45, .85, n);
  if (uHome > 0. && abs(d.y) < .16) { // mountains, a long way off
    float az = atan(d.x, -d.z), far = .5*textureLod(uNoise, vec2(az*.42+.21, .3), 0.).r+.30*textureLod(uNoise, vec2(az*1.7, .6), 0.).g+.20*textureLod(uNoise, vec2(az*5.1, .8), 0.).a, top = mix(.060, .115, smoothstep(.10, .55, abs(az-.05)))*(.35+1.3*far)-(1.-uHome)*.2, e = d.y-top, px1 = 1.2/uCam.x/uDpr; float sn = textureLod(uNoise, vec2(az*3.2+d.y*4., d.y*7.-az*1.5), 0.).b, side = textureLod(uNoise, vec2(az*1.5+d.y*1.8, .4), 0.).a; vec3 hill = mix(vec3(.036, .066, .122), vec3(.120, .172, .262), smoothstep(.42, .66, sn*.6+side*.4)*smoothstep(-.075, -.005, e)); hill = mix(uSkyLo*1.02, hill, smoothstep(.0, .055, d.y)*.80); c = mix(c, hill, smoothstep(px1, -px1, e)*uHome); }
  o = vec4(toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255., 1.);
}`;
/** A star: as large and bright as the light that reaches us from it. aAt: place, and how much it gives. */
export const STAR_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aLook; uniform mat4 uP, uM; uniform vec2 uView; uniform float uTime, uNamed; out vec2 vV; flat out vec4 vCol; flat out float vBig;
void main(){
  vec4 p = uM*vec4(aAt.xyz, 1.); float d2 = max(dot(p.xyz, p.xyz), 9.), f = aAt.w/d2, m = pow(f, .33), named = aLook.a*uNamed; float big = (1.0+4.1*min(m, 1.5))*(1.+.55*named), seen = clamp(f*85.+.10, 0., 1.); seen *= 1.-.22*(.5+.5*sin(uTime*(2.+3.*fract(aAt.x*7.13))+aAt.y))*(1.-min(m, 1.)); seen *= smoothstep(4., 14., sqrt(d2));
  vCol = vec4(aLook.rgb, seen); vV = aV; vBig = big; vec4 c = uP*p; c.xy += aV*big*4.2/uView*2.*c.w; if (p.z > -1. || f < .0006) c = vec4(2., 2., 2., 1.); gl_Position = c;
}`;
export const STAR_FS = `
in vec2 vV; flat in vec4 vCol; flat in float vBig; out vec4 o;
void main(){ float r = length(vV)*4.2, core = exp(-r*r*2.6), halo = exp(-r*1.55)*.30*smoothstep(1.4, 4., vBig)*(1.-smoothstep(.75, 1., length(vV))), ray = smoothstep(3.2, 6., vBig)*.42*(exp(-abs(vV.x)*30.)*exp(-abs(vV.y)*4.6)+exp(-abs(vV.y)*30.)*exp(-abs(vV.x)*4.6)); vec3 c = mix(vCol.rgb, vec3(1.), core*.75)*(core*1.25+halo+ray)*vCol.a; o = vec4(c, 0.); }`;
/** The lines that make a figure of them. */
export const LINE_FS = `
in vec3 vPos, vAt; in float vAlpha, vSide; uniform float uMuch; out vec4 o; void main(){ float a = uMuch*min(vAlpha, 1.)*smoothstep(1., .55, abs(vSide)); o = vec4(vec3(1., .80, .47)*a*.80, a*.35); }`;
/** Wisps of dust that the sisters light up on their way. */
export const WISP_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP; uniform vec4 uAt; out vec2 vV; void main(){ vV = aXY; gl_Position = uP*vec4(uAt.xyz+vec3(aXY*uAt.w, 0.), 1.); }`;
export const WISP_FS = `
in vec2 vV; uniform sampler2D uNoise; uniform float uMuch, uSeed; uniform vec3 uTone; out vec4 o;
void main(){ float r = length(vV); if (r > 1.) discard; vec2 q = vV*.30+uSeed; float w = texture(uNoise, q*.6).r, n = texture(uNoise, vec2(q.x*1.0+q.y*.55+w*.22, q.y*.36-q.x*.18)*1.3).g, f = texture(uNoise, vec2(q.x*2.6+q.y*1.5+w*.3, q.y*.8-q.x*.4)*1.4).a; float a = pow(1.-r, 1.5)*(.25+1.35*n*n+.55*f*n)*uMuch; o = vec4(uTone*a, a*.12); }`;
/** Snow, coming down slowly. aAt: each flake's own four numbers. */
export const FLAKE_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aAt; uniform mat4 uP, uM; uniform vec3 uFrom; uniform float uTime, uMuch, uDeep, uFew; out vec2 vV; flat out float vA;
void main(){ vec3 box = vec3(11., 13., 13.)*uDeep, b = aAt.xyz*box; b.y -= uTime*(.55+.5*aAt.w)*uDeep; b.x += sin(uTime*.6+aAt.w*40.)*.35*uDeep+uTime*.12; vec3 c = uFrom+vec3(0., -1., -8.5*uDeep); vec3 p = c+(fract((b-c)/box)-.5)*box; vec4 v = uM*vec4(p, 1.); float s = (.020+.030*aAt.w)*(.6+.4*uDeep); vV = aV; vA = uMuch*smoothstep(.0, .12, fract((b.y-c.y)/box.y))*smoothstep(1.2, 3., -v.z); v.xy += aV*s*1.6; gl_Position = v.z > -.6 || float(gl_InstanceID) > uFew ? vec4(2., 2., 2., 1.) : uP*v; }`;
export const FLAKE_FS = `
in vec2 vV; flat in float vA; out vec4 o; void main(){ float a = smoothstep(1., .25, length(vV))*vA; o = vec4(vec3(.93, .95, 1.)*a, a*.9); }`;

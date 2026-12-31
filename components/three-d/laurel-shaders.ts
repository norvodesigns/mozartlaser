// What the graphics chip runs for the monogram slates: a table in a garden, the sun coming through leaves one doesn't see, and laurel.

import { COMMON } from './kit-shaders';

const AIR = `${COMMON}
uniform sampler2D uNoise; uniform float uTime; uniform vec3 uFrom, uSun, uSunCol, uHi, uLo; uniform highp sampler2DShadow uShade; uniform mat4 uCast;
vec3 out_(vec3 c){ c = c/(1.+max(c-.62, 0.)*.60); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
float shadow(vec3 p){
  vec4 q = uCast*vec4(p, 1.); vec3 u = q.xyz*.5+.5; vec2 e = min(u.xy, 1.-u.xy); if (min(e.x, e.y) < .004 || u.z > 1.) return 1.;
  float a = hash(gl_FragCoord.xy)*6.28; vec2 r = vec2(cos(a), sin(a))*.0021, w = vec2(-r.y, r.x)*.55; u.z -= .0022; return .25*(texture(uShade, vec3(u.xy+r, u.z))+texture(uShade, vec3(u.xy-r, u.z))+texture(uShade, vec3(u.xy+w, u.z))+texture(uShade, vec3(u.xy-w, u.z)));
}
/** The tree over the table: how much of the sun it lets through here. */
float leaves(vec3 p){ vec3 r = normalize(cross(vec3(0., 1., 0.), uSun)), t = cross(uSun, r); vec2 q = vec2(dot(p, r), dot(p, t)); float a = texture(uNoise, q*.026+vec2(uTime*.0016, .31)+.002*sin(uTime*.5)).r, b = texture(uNoise, q*.074+vec2(.2, -uTime*.0026)).g; return mix(mix(.16, 1., smoothstep(.40, .60, a*.62+b*.44)), 1., smoothstep(3.5, 6.5, p.z)*smoothstep(1., 3., p.y)*.75); }
vec3 lit(vec3 alb, vec3 N, vec3 p, float thin, float gloss, float hard, float ao){
  vec3 V = normalize(uFrom-p), R = reflect(-V, N), c = mix(uLo, uHi, N.y*.5+.5), s = gloss*uHi*.35*smoothstep(-.2, .9, R.y); float n = dot(N, uSun);
  if (n > 0. || thin > 0.) { vec3 k = uSunCol*leaves(p)*shadow(p); c += k*(max(n, 0.)+thin*max(-n, 0.)); s += gloss*k*pow(max(dot(R, uSun), 0.), hard); } return (alb*c+s)*ao;
}
`;

export const THING_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; uniform mat4 uP, uM, uPlace; out vec3 vAt, vPos, vNor, vTone; flat out float vKind;
void main(){ vAt = aPos; vec4 p = uPlace*vec4(aPos, 1.); vPos = p.xyz; vNor = mat3(uPlace)*aNor; vTone = aCol.rgb; vKind = aCol.a; gl_Position = uP*(uM*p); }`;
export const THING_FS = `${AIR}
in vec3 vAt, vPos, vNor, vTone; flat in float vKind; out vec4 o;
void main(){
  vec3 N = normalize(vNor), alb = vTone, V = normalize(uFrom-vPos), glow = vec3(0.); if (dot(N, V) < 0.) N = -N; float k = vKind, thin = 0., gloss = .02, hard = 24., ao = 1.;
  if (k < .5) { vec2 q = abs(vNor.y) > .5 ? vPos.xz : vPos.xy; float a = texture(uNoise, q*vec2(.035, .9)).a, b = texture(uNoise, q*vec2(.9, .035)).a, c = texture(uNoise, q*.05).r; alb *= .86+.10*a+.10*b+.06*c; N = normalize(N+vec3((texture(uNoise, q*.13).g-.5)*.10, 0., (texture(uNoise, q*.13+.4).g-.5)*.10)); thin = .08; float seam = smoothstep(.05, .02, abs(abs(vPos.z-9.)-.0))*step(.5, abs(vNor.y)); alb *= 1.-.12*seam; }
  else if (k < 2.5) { alb *= .7+.6*texture(uNoise, vPos.xy*.7+vPos.z).a; gloss = .05; }
  else if (k < 3.5) { float s = texture(uNoise, vAt.xz*.9+vAt.y*.7).a, g = texture(uNoise, vec2(atan(vAt.z+3.6, vAt.x+.5)*.3, vAt.y*.35)).g; alb *= .92+.12*g; alb = mix(alb, vec3(.30, .24, .17), smoothstep(.74, .80, s)*.45); gloss = .22; hard = 60.; }
  else if (k < 4.4) { vec3 side = normalize(cross(vec3(0., 1., 0.), V)); float x = dot(N, side), e = max(dot(N, V), 0.); vec2 f = vec2(x-.42*sign(dot(side, -uSun)), (vAt.y-1.7)*.45); thin = .55; alb *= .66+.34*e; glow = vec3(1.0, .88, .52)*exp(-dot(f, f)*6.)*.40; gloss = .05; }
  else if (k < 4.9) { thin = .4; gloss = .35; hard = 90.; }
  else if (k < 5.5) { thin = .7; gloss = .16; alb *= .88+.2*texture(uNoise, vAt.xy*1.7).a; }
  else if (k < 6.5) { float d = texture(uNoise, vec2(atan(vAt.y, vAt.z)*1.1, vAt.x*.8)).a; N = normalize(N+vec3(d-.5, texture(uNoise, vAt.xz*.8+.2).a-.5, 0.)*.28); alb *= .84+.26*d; gloss = .16; hard = 34.; thin = .06; }
  else { alb *= .7+.7*texture(uNoise, vAt.xy*3.+vAt.z).a; gloss = .10; }
  o = vec4(out_(lit(alb, N, vPos, thin, gloss, hard, ao)+glow), 1.);
}`;
export const CAST_VS = 'layout(location=0) in vec3 aPos; uniform mat4 uP, uPlace; void main(){ gl_Position = uP*(uPlace*vec4(aPos, 1.)); }';
export const CAST_FS = 'void main(){}';

/** Laurel. aAt: where a leaf starts and how long it is; aTurn: how it is turned; aLook: how dark it is, and which. */
const LEAF = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv; layout(location=3) in vec4 aAt; layout(location=4) in vec4 aTurn; layout(location=5) in vec2 aLook; uniform mat4 uP, uPlace; uniform float uTime, uSway;
vec3 spin(vec4 q, vec3 v){ return v+2.*cross(q.xyz, cross(q.xyz, v)+q.w*v); }
vec3 stand(){ vec3 p = spin(aTurn, aPos)*aAt.w+aAt.xyz; float h = max(p.y-3., 0.)*uSway; p.x += h*.012*sin(uTime*1.1+aAt.x*.4+aAt.z*.3)+aPos.x*uSway*.05*sin(uTime*2.3+aLook.x*30.); p.y += aPos.x*uSway*.05*sin(uTime*1.9+aLook.x*50.); return p; }`;
export const LEAF_VS = `${LEAF} uniform mat4 uM; out vec3 vPos, vNor; out vec2 vUv, vLook; void main(){ vec4 p = uPlace*vec4(stand(), 1.); vPos = p.xyz; vNor = mat3(uPlace)*spin(aTurn, aNor); vUv = aUv; vLook = aLook; gl_Position = uP*(uM*p); }`;
export const LEAF_CAST_VS = `${LEAF} void main(){ gl_Position = uP*(uPlace*vec4(stand(), 1.)); }`;
export const LEAF_FS = `${AIR}
in vec3 vPos, vNor; in vec2 vUv, vLook; uniform float uCut; out vec4 o;
void main(){
  vec3 N = normalize(vNor), V = normalize(uFrom-vPos); bool under = dot(N, V) < 0.; if (under) N = -N; float v = abs(vUv.y), rib = smoothstep(.075, .02, v), side = smoothstep(.80, 1., sin((vUv.x*10.-v*1.9)*6.283))*smoothstep(1., .5, v)*(1.-rib), n = texture(uNoise, vUv*vec2(.6, .25)+vLook).g;
  vec3 alb = mix(vec3(.030, .105, .026), vec3(.085, .185, .034), vLook.x*.6+n*.5); if (under) alb = mix(alb, vec3(.13, .20, .075), .7); alb = mix(alb, alb*1.7+vec3(.03, .04, .005), max(rib*.75, side*.28)); alb = mix(alb, vec3(.30, .26, .06), smoothstep(.90, 1., vLook.y)*.5); N = normalize(N+cross(N, vec3(0., 1., 0.))*(side-.3)*.10);
  float n1 = dot(normalize(vNor), uSun), back = max(-dot(N, uSun), 0.); vec3 c = lit(alb, N, vPos, 0., under ? .05 : .20, 26., 1.); if (back > 0.) c += vec3(.34, .52, .060)*(.55+.5*n)*(1.-.35*rib)*uSunCol*leaves(vPos)*mix(.35, 1., shadow(vPos))*back*.62;
  c = mix(c, lit(vec3(.56, .57, .56), N, vPos, 0., .03, 20., 1.), uCut); o = vec4(out_(c), 1.);
}`;

/** Slate, split by hand, with a wreath and a letter. uInk: how much of the wreath, of the letter, and how far the new letter has been written over the old one. */
export const SLATE_FS = `${AIR}
in vec3 vAt, vPos, vNor, vTone; flat in float vKind; uniform sampler2D uStone, uMarks, uLetters; uniform vec4 uUnder; uniform mat4 uPlace; uniform vec3 uInk; uniform vec2 uWhich; uniform float uHalf; out vec4 o;
float grain(vec2 q){ return textureLod(uStone, q, 0.).g; }
float letter(vec2 a, float w){ vec2 l = (a-vec2(-.0105, .0158))/vec2(.485, .369); if (max(abs(l.x), abs(l.y)) > .985) return 0.; vec2 c = vec2(mod(w, 6.), floor(w/6.)), u = (c+.5+.5*vec2(l.x, -l.y))/vec2(6., 5.); float d = (toSrgb(texture(uLetters, u).rgb).r-.502)*12.75, s = max(length(vec2(dFdx(a.x), dFdy(a.y)))*150., .35); return smoothstep(-s*.75, s*.75, d); }
void main(){
  vec3 N = normalize(vNor); vec2 a = vAt.xy/uHalf, b = vec2(dot(uUnder.xy, a), dot(uUnder.zw, a)), q = .5+vec2(.5, -.5)*b*.955+vec2(.012, -.004); float gloss = .10, hot = 0.; vec3 alb;
  if (vKind < 8.5 || vKind > 9.5) {
    vec3 st = texture(uStone, q).rgb; float e = 1./300., h = grain(q), hx = grain(q+vec2(e, 0.)), hy = grain(q+vec2(0., e)); vec2 g = vec2(h-hx, hy-h); g = vec2(uUnder.x*g.x+uUnder.z*g.y, uUnder.y*g.x+uUnder.w*g.y); vec2 z = a*.23+uUnder.xy*.3; float w0 = texture(uNoise, z).r; vec2 w = vec2(w0-texture(uNoise, z+vec2(.0115, 0.)).r, w0-texture(uNoise, z+vec2(0., .0115)).r);
    float flat_ = smoothstep(.75, .98, abs(dot(N, normalize(mat3(uPlace)*vec3(0., 0., 1.)))))*step(9.5, vKind); N = normalize(N+mat3(uPlace)*vec3(g*2.3+w*2.6, 0.)*flat_); alb = st*vec3(.94, 1., 1.11); vec2 t = vec2(.5+.5*a.x, .5-.5*a.y); float speck = .78+.34*texture(uNoise, a*3.1).a, ink = smoothstep(.05, .55, texture(uMarks, t).r)*uInk.x*step(max(abs(a.x), abs(a.y)), .985)*step(9.5, vKind);
    if (uInk.y > 0. && vKind > 9.5) { float f = (a.x*.9+a.y*.25)/1.0+.5+(texture(uNoise, a*.7).g-.5)*.10, x = uInk.z*1.35-.18, on = smoothstep(x+.05, x-.05, f), l = mix(letter(a, uWhich.x), letter(a, uWhich.y), on); ink = max(ink, l*uInk.y); hot = uInk.z > 0. && uInk.z < 1. ? smoothstep(.10, 0., abs(f-x))*letter(a, uWhich.y) : 0.; }
    alb = mix(alb, vec3(.60, .61, .60)*speck, ink*.95); gloss = mix(.13, .02, ink);
  } else { float s = texture(uNoise, vec2(atan(vAt.y, vAt.x)*1.4, vAt.z*2.1)).a, t = texture(uNoise, vec2(atan(vAt.y, vAt.x)*5., vAt.z*9.)).b; alb = vTone*(.35+.8*s+.5*t)*.85; N = normalize(N+mat3(uPlace)*vec3(0., 0., (s-.5)*1.4)); }
  vec3 V = normalize(uFrom-vPos); if (dot(N, V) < 0.) N = -N; vec3 c = lit(alb, N, vPos, 0., gloss, 14., 1.)+hot*vec3(1.2, .95, .6)*.6; o = vec4(out_(c), 1.);
}`;

/** Glass: hardly there, but for its edges. */
export const GLASS_FS = `${AIR}
in vec3 vAt, vPos, vNor, vTone; flat in float vKind; uniform sampler2D uGarden; out vec4 o;
void main(){ vec3 N = normalize(vNor), V = normalize(uFrom-vPos); if (dot(N, V) < 0.) N = -N; float e = 1.-max(dot(N, V), 0.), f = .03+.55*pow(e, 3.); vec3 R = reflect(-V, N); vec2 u = vec2(atan(R.x, -R.z)/3.49+.5, (1.134-asin(clamp(R.y, -.6, .9)))/1.745); vec3 g = texture(uGarden, clamp(u, .01, .99)).rgb, c = mix(g, vec3(dot(g, vec3(.34))), .62)*1.5*f+uSunCol*leaves(vPos)*(pow(max(dot(R, uSun), 0.), 180.)*1.3+.03*f); o = vec4(toSrgb(c*(.4+.6*smoothstep(0., .5, vAt.y))), clamp(f*.5, 0., 1.)); }`;

/** The garden, out of focus. */
export const BACK_FS = `${COMMON}
uniform sampler2D uGarden, uNoise; uniform vec2 uView; uniform float uDpr, uTime; uniform vec3 uCam; uniform mat3 uTurn; out vec4 o;
void main(){ vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 d = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)); vec2 u = vec2(atan(d.x, -d.z)/3.49+.5, (1.134-asin(clamp(d.y, -.6, .9)))/1.745); u.x += .0016*sin(uTime*.6+u.y*9.); vec3 c = texture(uGarden, clamp(u, .004, .996)).rgb*(1.02+.06*sin(uTime*.35+u.x*20.)); c += vec3(.20, .15, .05)*exp(-dot(u-vec2(.36, .16), u-vec2(.36, .16))*9.); o = vec4(toSrgb(c/(1.+max(c-.62, 0.)*.6))+(hash(gl_FragCoord.xy)-.5)/255., 1.); }`;

/** Chips of slate that jump off when the block opens. aAt: from where, and which it is. */
export const CHIP_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aAt; uniform mat4 uP, uM; uniform vec3 uBlock; uniform float uGone; out vec3 vAt, vPos, vNor, vTone; flat out float vKind;
void main(){ float r = aAt.w, r2 = fract(r*17.31), r3 = fract(r*53.7), t = uGone, a = t*(5.+9.*r2)+r*6.; vec3 n = normalize(vec3(r-.5, r2-.5, r3-.5)), p = aPos*(.45+1.1*r3*r3), q = p*cos(a)+cross(n, p)*sin(a)+n*dot(n, p)*(1.-cos(a)), m = aNor*cos(a)+cross(n, aNor)*sin(a)+n*dot(n, aNor)*(1.-cos(a)); vec3 at = uBlock+aAt.xyz+vec3((r-.5)*7.*t, (1.+3.4*r2)*t-9.*t*t, (.8+2.6*r3)*t); vAt = aPos; vPos = at+q; vNor = m; vTone = aCol.rgb; vKind = aCol.a; gl_Position = t <= 0. ? vec4(2., 2., 2., 1.) : uP*(uM*vec4(vPos, 1.)); }`;

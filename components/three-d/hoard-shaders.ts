// What the graphics chip runs for the Book Dragon coin: his hoard, which is books, by lamplight, by candles and in the morning.
// Lengths are inches, y is up, and the coin stands in the gutter of an open book at the middle of the world.

import { COMMON } from './kit-shaders';

/** The light everything stands in: a reading lamp at first; then only candles, the three nearest to him one by one and the many
 *  others as what they add up to at each book; and at the end the morning, through a window behind us on the left. */
const LIGHT = `${COMMON}
uniform sampler2D uNoise; uniform float uTime, uLamp, uMorn, uAll; uniform vec3 uFrom; uniform vec4 uBy[3];
uniform float uEmber; const vec3 COIN = vec3(0., 1.26, -1.42), FRONT = vec3(0., .225, .974), LAMP = vec3(-3.6, 6.2, 3.2), SUN = vec3(-.58, .62, .53);
vec3 out_(vec3 c){ c = c/(1.+max(c-.62, 0.)*.60); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
/** The window's panes on whatever the sun falls on. */
float pane(vec3 p){ vec3 q = p-SUN*(p.z/SUN.z); vec2 u = q.xy*vec2(.085, .085)+vec2(.42, .10); float n = texture(uNoise, q.xy*.022).g; vec2 f = abs(fract(u)-.5); return mix(.42, 1., smoothstep(.48, .42, f.x)*smoothstep(.48, .42, f.y)*(.55+.45*smoothstep(.30, .55, n))); }
/** The coin's shadow, from a light that way and so far off. */
float behind(vec3 p, vec3 d, float far, float wide){ float t = dot(COIN-p, FRONT)/dot(d, FRONT); if (t < .06 || t > far) return 1.; float w = .03+wide*t; return 1.-.90*smoothstep(1.+w, 1.-w, length(p+d*t-COIN)); }
vec3 lit(vec3 alb, vec3 N, vec3 p, float gloss, float sharp, vec4 far, float ao){
  vec3 V = normalize(uFrom-p), R = reflect(-V, N), c = vec3(.012, .016, .028)*(.6+.4*N.y), s = vec3(0.);
  if (uLamp > 0.) { vec3 d = LAMP-p; float r = dot(d, d), l = sqrt(r); d /= l; vec3 k = vec3(1.62, 1.13, .64)*uLamp*3.9/(1.+r/11.); c += k*(max(dot(N, d), 0.)*behind(p, d, l, .16)+.085+.045*N.y); s += k*pow(max(dot(R, d), 0.), sharp); }
  if (dot(p-COIN, p-COIN) < 700.) for (int i = 0; i < 3; i++) { if (uBy[i].w < .004) continue; vec3 d = uBy[i].xyz-p; float r = dot(d, d), l = sqrt(r); d /= l; vec3 k = vec3(1.50, .86, .37)*uBy[i].w/(.30+r*.155); c += k*(max(dot(N, d)*.90+.10, 0.))*behind(p, d, l, .10); s += k*pow(max(dot(R, d), 0.), sharp); }
  if (uEmber > 0.) { vec3 d = COIN+FRONT*1.7-p; float r = dot(d, d); c += uEmber*vec3(.92, .22, .036)*(max(dot(N, d/sqrt(r)), 0.)*.8+.2)/(1.1+r*.95); }
  c += vec3(1.50, .80, .32)*(max(dot(far.xyz, N), 0.)*1.05+far.w*.20);
  if (uMorn > 0.) { float w = pane(p); c += uMorn*(vec3(1.16, 1.04, .84)*w*max(dot(N, SUN), 0.)+mix(vec3(.20, .19, .18), vec3(.40, .43, .47), N.y*.5+.5)); s += uMorn*vec3(1.2, 1.1, .9)*w*pow(max(dot(R, SUN), 0.), sharp); }
  return (alb*c+gloss*s)*ao;
}
/** Dust in the air: dark at night, warm where many candles burn, pale in the morning. */
vec3 air(vec3 c, float d){ vec3 a = mix(vec3(.006, .006, .010)+vec3(.040, .018, .006)*uAll, vec3(.50, .47, .42), uMorn); return mix(c, a, 1.-exp(-d*mix(.0080, .0060, uMorn))); }
`;

export const ROOM_FS = `${LIGHT}
uniform vec2 uView; uniform float uDpr; uniform vec3 uCam; uniform mat3 uTurn; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 d = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)); float n = texture(uNoise, d.xy*.32+.2).r;
  vec3 c = vec3(.030, .017, .009)*uLamp*smoothstep(1.1, -.3, d.x*.6+d.y)+vec3(.0035, .0028, .0030)+vec3(.070, .031, .011)*uAll*smoothstep(.65, .0, d.y)*smoothstep(-.35, .02, d.y)*(.7+.6*n); c = mix(c, vec3(.58, .54, .47)*(.86+.22*n)*(.72+.38*smoothstep(.7, -.7, d.x)), uMorn);
  o = vec4(out_(c), 1.);
}`;

/** A closed book, many times over: where it lies and how it is turned, its size (back to front edge, thick, long), its cloth, and the light the far candles bring it. */
export const BOOK_VS = `
layout(location=0) in vec3 aBox; layout(location=1) in vec3 aOff; layout(location=2) in vec4 aNor; layout(location=3) in vec4 aAt; layout(location=4) in vec4 aSize; layout(location=5) in vec4 aCloth; layout(location=6) in vec4 aLit;
uniform mat4 uP, uM; out vec3 vPos, vNor, vIn; flat out vec4 vCloth, vLit; flat out vec3 vSize; out vec2 vPart;
void main(){ vec3 q = aBox*aSize.xyz+aOff; float c = cos(aAt.w), s = sin(aAt.w); vIn = q; vPos = vec3(c*q.x+s*q.z, q.y, -s*q.x+c*q.z)+aAt.xyz; vNor = vec3(c*aNor.x+s*aNor.z, aNor.y, -s*aNor.x+c*aNor.z); vCloth = aCloth; vLit = aLit; vSize = aSize.xyz; vPart = vec2(aNor.w, aSize.w); gl_Position = uP*(uM*vec4(vPos, 1.)); }`;
export const BOOK_FS = `${LIGHT}
in vec3 vPos, vNor, vIn; flat in vec4 vCloth, vLit; flat in vec3 vSize; in vec2 vPart; out vec4 o;
void main(){
  vec3 N = normalize(vNor), alb; float d = length(uFrom-vPos), fine = 1.-smoothstep(9., 34., d), gloss = .035, y = vIn.y/vSize.y; vec2 q = abs(vNor.y) > .7 ? vIn.xz : vec2(vIn.y*1.3+vIn.x, vIn.z);
  if (vPart.x > 1.5) { // the leaves, seen from their edges
    float a = abs(vNor.x) > .5 ? vIn.z : vIn.x, l = fine > 0. ? textureLod(uNoise, vec2(a*.035+vPart.y, vIn.y*3.1), d*.16).b*.55+textureLod(uNoise, vec2(a*.02, vIn.y*1.1+vPart.y), d*.08).a*.45 : .5; alb = mix(vec3(.38, .285, .170), vec3(.72, .60, .42), mix(.55, l, .35+.65*fine)); alb *= .62+.38*smoothstep(.5, .36, abs(y)); }
  else {
    alb = vCloth.rgb; float w = fine > 0. ? textureLod(uNoise, q*1.7, d*.16).a : .5, g = texture(uNoise, q*.21+vPart.y).r; alb *= mix(1., .72+.56*w, fine*.8)*(.80+.40*g); float rub = smoothstep(.40, .50, abs(vIn.z)/vSize.z)*smoothstep(.35, .7, g+.2); alb = mix(alb, alb*1.5+.045, rub*.45);
    if (vPart.x > .5) { // the back: bands, a label, two rules
      float z = vIn.z/vSize.z, k = vCloth.a, pale = 0.; vec3 leaf = vec3(.60, .50, .36); if (k < .55) { float b = abs(fract((z+.5)*5.)-.5); alb *= 1.+.55*smoothstep(.44, .47, b)-.35*smoothstep(.40, .43, b)*(1.-smoothstep(.43, .45, b)); pale = smoothstep(.006, .003, abs(abs(z)-.44)); }
      if (k > .25) { float e = max(abs(z-.21)-.105, abs(y)-.36); vec3 lab = k > .75 ? leaf : alb*.38; alb = mix(alb, lab, smoothstep(.006, -.006, e)); float t = smoothstep(.010, .005, abs(abs(z-.21)-.082))+smoothstep(.006, .003, abs(abs(z-.21)-.066))+smoothstep(.20, .14, abs((z-.21)*vSize.z)*1.5+abs(vIn.y)); alb = mix(alb, k > .75 ? alb*.25 : leaf, clamp(t, 0., 1.)*smoothstep(.0, -.012, e)*.85); }
      else pale = max(pale, smoothstep(.10, .09, abs(z-.24))*smoothstep(.10, .06, abs(y))*.8); alb = mix(alb, leaf, clamp(pale, 0., 1.)*.8); gloss = .06; }
  }
  float ao = vPart.x > 1.5 ? .78 : 1.; ao *= abs(vNor.y) > .7 ? 1. : .55+.45*smoothstep(.50, .30, abs(y)); ao *= .40+.60*smoothstep(-34., -4., vPos.y);
  o = vec4(out_(air(lit(alb, N, vPos, gloss, 18., vLit, ao), d)), 1.);
}`;

/** The open book, and the stubs of the candles. aUv: on the page; beyond 1 the edges of the leaves, beyond 2 cloth, beyond 3 wax, 4 a wick. */
export const LEAF_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv; uniform mat4 uP, uM; uniform vec4 uAt; uniform float uHigh; out vec3 vPos, vNor; out vec2 vUv; out float vTop;
void main(){ vec3 p = aPos; if (aUv.x > 2.5) p.y *= uHigh; vTop = p.y; vPos = p+uAt.xyz; vNor = aNor; vUv = aUv; gl_Position = uP*(uM*vec4(vPos, 1.)); }`;
export const LEAF_FS = `${LIGHT}
in vec3 vPos, vNor; in vec2 vUv; in float vTop; uniform sampler2D uText; uniform vec4 uAt; uniform float uHigh; out vec4 o;
void main(){
  vec3 N = normalize(vNor), alb, more = vec3(0.); float ao = 1., gloss = .02;
  if (vUv.x < 1.001) { float n = texture(uNoise, vPos.xz*.11).r, f = texture(uNoise, vPos.xz*.9).a; alb = mix(vec3(.70, .58, .41), vec3(.82, .71, .54), n)*(.94+.10*f); float e = min(min(vUv.y, 1.-vUv.y), min(vUv.x, 1.-vUv.x)); alb *= mix(vec3(.72, .60, .46), vec3(1.), smoothstep(0., .07, e+.03*n)); float ink = 1.-toSrgb(texture(uText, vUv).rgb).g; alb = mix(alb, vec3(.060, .036, .022), ink*.92); ao = .46+.54*smoothstep(.0, .62, abs(vPos.x)); vec2 c = vec2(vPos.x, (vPos.z+1.05)*1.35); ao *= 1.-.55*exp(-dot(c, c)*1.6); }
  else if (vUv.x < 1.9) { float l = texture(uNoise, vec2((vPos.x+vPos.z)*.03, vPos.y*3.4)).b; alb = mix(vec3(.40, .30, .18), vec3(.72, .60, .42), l); ao = .55+.45*smoothstep(0., .25, vPos.y); }
  else if (vUv.x < 2.5) alb = vec3(.115, .030, .024)*(.7+.6*texture(uNoise, vPos.xz*1.7).a);
  else if (vUv.x < 3.5) { alb = vec3(.74, .62, .44); float up = vTop-uHigh; more = uAt.w*(vec3(1.25, .50, .13)*exp(up*1.55)+vec3(.30, .09, .02)*exp(up*.5)); ao = .6+.4*smoothstep(0., .3, vTop); gloss = .10; }
  else { alb = vec3(.02); more = uAt.w*vec3(1.2, .35, .05)*smoothstep(.10, .24, vTop-uHigh); }
  float d = length(uFrom-vPos); o = vec4(out_(air(lit(alb, N, vPos, gloss, 26., vec4(0., uAll*.10, 0., uAll*.16), ao)+more, d)), 1.);
}`;

/** The coin and, out of it, him. uCoin takes the coin's own place into the world. Of the picture him: his height above, and which way he faces, across and up, below that. */
const HIM = `
float him(vec2 u, float part){ return toSrgb(texture(uHim, vec2(u.x, (clamp(u.y, .003, .997)+part)/4.)).rgb).g; }
vec3 bend(vec2 p, float h, float a, float t, vec2 nod, float up){ // his head goes with his neck, and he breathes
  vec2 q = p-vec2(-.02, .36); float c = cos(nod.x*a), s = sin(nod.x*a); q = vec2(c*q.x-s*q.y, s*q.x+c*q.y); q.y -= nod.y*a*.10;
  float round_ = 1.-length((p-vec2(-.22, .06))/vec2(.40, .44)); return vec3(mix(p, q+vec2(-.02, .36), up), h*up*(1.+.10*t*smoothstep(0., .5, round_))+nod.y*a*.16*up*step(.02, h)); }`;
export const COIN_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP, uM, uCoin; uniform sampler2D uHim; uniform float uUp, uBreath, uWho; uniform vec2 uNod; out vec2 vAt; out vec3 vPos;
${COMMON}${HIM.replace('texture(uHim', 'textureLod(uHim').replace('/4.)).rgb', '/4.), 0.).rgb')}
void main(){ vec3 q = vec3(aXY*1.0, 0.); if (uWho > .5) { vec2 u = vec2(aXY.x/2.05+.5, .5-aXY.y/2.05); q = bend(aXY, him(u, 0.)*.65, him(u, 3.), uBreath, uNod, uUp); } vAt = aXY; vec4 p = uCoin*vec4(q, 1.); vPos = p.xyz; gl_Position = uP*(uM*p); }`;
export const COIN_FS = `${LIGHT}
in vec2 vAt; in vec3 vPos; uniform sampler2D uFace, uHim; uniform mat4 uCoin; uniform float uUp, uWho, uGlow; out vec4 o;
${HIM}
void main(){
  float r = length(vAt), w = fwidth(r), a = 1.; vec2 u = vec2(vAt.x/2.05+.5, .5-vAt.y/2.05); float h = him(u, 0.), on = smoothstep(.015, .05, h); vec3 N = vec3(0., 0., 1.), alb = texture(uFace, u).rgb;
  if (uWho < .5) { a = clamp(.5-(r-1.)/w, 0., 1.); if (a < .004) discard; vec3 bare = textureLod(uFace, vec2(.22, .30)+(u-.5)*.16, 1.).rgb; alb = mix(alb, bare, on*smoothstep(.02, .25, uUp)); }
  else { if (h < .018) discard; N = normalize(vec3((him(u, 1.)*2.-1.)*uUp, (him(u, 2.)*2.-1.)*uUp, max(1.-uUp, .20)+.10)); alb = mix(alb, textureLod(uFace, vec2(.22, .30)+(u-.5)*.16, 1.).rgb*.8, smoothstep(.93, .985, length(N.xy))*.75); }
  float ink = smoothstep(.34, .07, dot(alb, vec3(.3, .6, .1))), ao = uWho < .5 ? 1.-.26*uUp*smoothstep(.0, .5, toSrgb(textureLod(uHim, vec2(u.x, clamp(u.y, .02, .98)/4.), 3.).rgb).g) : .72+.28*smoothstep(.0, .30, h); float grain = texture(uNoise, vec2(vAt.x*.5, vAt.y*3.6)).a; alb *= .93+.14*grain;
  vec3 c = lit(alb, normalize(mat3(uCoin)*N), vPos, .05, 24., vec4(0., 0., uAll*.10, uAll*.12), ao);
  float live = texture(uNoise, vAt*.55+vec2(uTime*.02, -uTime*.035)).b, heat = uGlow*max(on, uWho)*smoothstep(.10, .85, ink)*(.35+1.3*smoothstep(.30, .72, live)); c += heat*mix(vec3(.95, .13, .010), vec3(1.7, .62, .13), clamp(heat*ink-.25, 0., 1.)); o = vec4(out_(c), a);
}`;
export const RIM_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uP, uM, uCoin; out vec3 vAt, vPos, vNor; void main(){ vAt = aPos; vec4 p = uCoin*vec4(aPos.xy/1.025, aPos.z, 1.); vPos = p.xyz; vNor = mat3(uCoin)*aNor; gl_Position = uP*(uM*p); }`;
export const RIM_FS = `${LIGHT}
in vec3 vAt, vPos, vNor; out vec4 o;
void main(){ float g = texture(uNoise, vec2(atan(vAt.y, vAt.x)*.9, vAt.z*1.4)).a; o = vec4(out_(lit(mix(vec3(.50, .33, .17), vec3(.74, .54, .32), g), normalize(vNor), vPos, .04, 20., vec4(0., 0., uAll*.10, uAll*.12), 1.)), 1.); }`;

/** Every flame, and the light round it. aAt: the wick's end and how strongly it burns; aOdd: its own time, and its size. */
export const FIRE_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aAt; layout(location=2) in vec2 aOdd; uniform mat4 uP, uM; uniform float uHalo; out vec2 vV; flat out vec2 vMuch;
void main(){ vec4 q = uM*vec4(aAt.xyz, 1.); float s = aOdd.y; vV = aV; vMuch = vec2(aAt.w, aOdd.x); q.xy += uHalo > .5 ? aV*s*3.4+vec2(0., .4*s) : vec2(aV.x*.40, aV.y*.60+.46)*s; if (uHalo > .5) q.xyz *= 1.-.6*s/length(q.xyz); if (aAt.w < .004) q = vec4(0., 0., 1., 1.); gl_Position = uP*q; }`;
export const FIRE_FS = `${COMMON}
in vec2 vV; flat in vec2 vMuch; uniform float uTime, uHalo; out vec4 o;
void main(){
  if (uHalo > .5) { float r = length(vV), g = pow(max(1.-r, 0.), 2.6); o = vec4(vec3(1., .47, .13)*g*.30*vMuch.x, 0.); return; }
  float t = uTime+vMuch.y*17., y = (vV.y*.60+.46)/1.06, x = vV.x*.40; if (y < -.12) discard; x += (noise(vec2(t*1.7, y*1.6-t*1.1))-.5)*.15*max(y, 0.)+.02*sin(t*2.3)*max(y, 0.);
  float tall = (.80+.14*noise(vec2(t*2.6, 3.)))*(.35+.65*vMuch.x), k = y/tall, w = .135*pow(max(1.-k, 0.), .62)*pow(max(k+.10, 0.), .34)*1.55, in_ = smoothstep(w, w*.45, abs(x))*step(0., 1.-k)*smoothstep(-.10, .0, k), core = smoothstep(w*.80, 0., abs(x))*smoothstep(.98, .30, k)*smoothstep(-.02, .22, k);
  vec3 c = mix(vec3(1., .42, .08), vec3(1., .86, .52), core)*in_*(.35+1.1*smoothstep(-.05, .35, k))+vec3(.05, .12, .5)*in_*smoothstep(.22, .0, k); o = vec4(c*min(vMuch.x*1.4, 1.), in_*.75*smoothstep(.0, .3, k)*min(vMuch.x*2., 1.));
}`;

/** His breath: a tongue of it from his mouth to the wick; and sparks that go up from him. aR: four numbers of its own. */
export const PUFF_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aR; uniform mat4 uP, uM; uniform vec3 uMouth, uWick; uniform float uPuff, uTime, uSparks; out vec2 vV; flat out vec2 vK;
void main(){
  vec3 p; float s, a; if (aR.w < .5) { float t = uPuff*1.7-aR.x*.7; a = smoothstep(0., .12, t)*smoothstep(1., .72, t)*step(uPuff, .999); t = clamp(t, 0., 1.); p = mix(uMouth, uWick, t)+vec3(0., .55*sin(3.14159*t), .35*sin(3.14159*t))+(aR.yzx-.5)*.34*t; s = (.08+.24*sin(3.14159*min(t*1.1, 1.)))*(.5+.6*aR.y); }
  else { float t = fract(aR.x+uTime*.16*(.6+aR.y)); p = uMouth+vec3((aR.y-.5)*1.6+.35*sin(uTime*.8+aR.z*20.)*t, t*5.5, (aR.z-.5)*1.4); a = uSparks*smoothstep(0., .1, t)*smoothstep(1., .5, t); s = .030+.03*aR.z; }
  vV = aV; vK = vec2(a, aR.w); vec4 q = uM*vec4(p, 1.); q.xy += aV*s; if (a < .004) q = vec4(0., 0., 1., 1.); gl_Position = uP*q;
}`;
export const PUFF_FS = `${COMMON}
in vec2 vV; flat in vec2 vK; out vec4 o; void main(){ float r = length(vV), g = pow(max(1.-r, 0.), vK.y < .5 ? 1.5 : 1.1); vec3 c = mix(vec3(1., .30, .04), vec3(1., .80, .42), g); o = vec4(c*g*vK.x*(vK.y < .5 ? .85 : 1.4), g*vK.x*.25); }`;

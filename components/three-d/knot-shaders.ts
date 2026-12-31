// What the graphics chip runs for the Celtic cross board: a whitewashed kitchen in the morning; the cord of the knot, which comes
// up out of the wood; and the year that grows along it, a season to each arm. Everything is measured on the board: x across it, y up
// it, z out of it, in inches from its middle. The room it leans in is reached through uRoom.

import { BOARD } from './board-side';
import { COMMON } from './kit-shaders';

const WALL = (-(1.95 + BOARD.thick)).toFixed(3); // the wall is where the top of the board leans on it

const AIR = `${COMMON}
uniform sampler2D uNoise, uCord; uniform float uTime, uOut, uFront, uSink, uLate, uMist; uniform vec3 uFrom; uniform mat4 uRoom; uniform vec4 uYear; // the season where we are: spring, summer, autumn, winter
const vec2 HUB = vec2(-.04, 1.89); const vec3 HALF = vec3(4.6, 6., .5), WINDOW = vec3(-.52, .50, .69);
vec3 out_(vec3 c){ c = c/(1.+max(c-.62, 0.)*.60); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
float four4(vec4 v){ return dot(uYear, v); }
vec3 four(vec4 w, vec3 a, vec3 b, vec3 c, vec3 d){ return a*w.x+b*w.y+c*w.z+d*w.w; }
/** Which season lies here: the foot is spring, the right summer, the head autumn, the left winter. */
vec4 here(vec2 p){ vec2 n = p-HUB; float r = length(n)+.35; n /= r; vec4 w = pow(max(vec4(-n.y, n.x, n.y, -n.x), 0.)+.02, vec4(3.)); return w/dot(w, vec4(1.)); }
/** How far the line has come by here: nought, one once it has gone by. */
float come(float u){ return smoothstep(0., .045, uFront-u)*(1.-uSink); }
float lies(vec2 uv){ return toSrgb(textureLod(uCord, vec2(uv.x, clamp(uv.y, .002, .998)*.5), 0.).rgb).g; }
float along(vec2 uv){ return clamp((toSrgb(textureLod(uCord, vec2(uv.x, .5+clamp(uv.y, .002, .998)*.5), 0.).rgb).g-.1)/.8, 0., 1.); }

// ---- the kitchen: light from a window on the left, broken by the leaves of the ivy outside it
float shade(vec3 p){
  vec2 q = p.xy+vec2(p.z*.55, -p.z*.40); float sway = sin(uTime*.7+q.y*.3)*.05, n = textureLod(uNoise, q*.046+vec2(sway*.18, sway*.1), 1.).g*.62+textureLod(uNoise, q*.105+vec2(sway*.3, .4), 1.).b*.38, leaf = smoothstep(.43, .55, n);
  vec2 u = vec2(q.x+q.y*.34+1.2, q.y-6.2); float bars = smoothstep(.10, .42, abs(u.x+5.6))*smoothstep(.10, .42, abs(u.y-7.6)), f = smoothstep(.5, -.5, rr(u-vec2(0., 2.), vec2(8.4, 9.4), .3)); return f*bars*mix(.30, 1., leaf);
}
uniform vec4 uPots[3]; uniform mat4 uBack; // what stands about: x, z, thick, high; and from the room back onto the board
/** How much of the window's light gets past the board and the things beside it. */
float past(vec3 p, bool board){
  float s = 1.; if (board) { vec3 a = (uBack*vec4(p, 1.)).xyz, l = mat3(uBack)*WINDOW; float t = -a.z/l.z; if (t > .02) { vec2 h = a.xy+l.xy*t; float w = .10+.10*t; s *= 1.-.86*smoothstep(w, -w, rr(h, HALF.xy, HALF.z)); } }
  for (int i = 0; i < 3; i++) { vec4 c = uPots[i]; vec2 d = c.xy-p.xz, l = WINDOW.xz; float t = dot(d, l)/dot(l, l); if (t < 0.) continue; float h = p.y+WINDOW.y*t, w = .12+.10*t; s *= 1.-.74*smoothstep(c.z+w, c.z-w, length(d-l*t))*smoothstep(c.w+w, c.w-w, h); }
  return s;
}
vec3 indoors(vec3 alb, vec3 N, vec3 V, vec3 p, float gloss, float sharp, float lit){
  vec3 L = normalize(WINDOW), K = mix(vec3(1.40, 1.30, 1.14), vec3(1.80, 1.08, .54), uLate)*shade(p)*lit, H = mix(vec3(.58, .585, .58), vec3(.46, .38, .34), uLate), G = mix(vec3(.38, .355, .32), vec3(.30, .22, .16), uLate), side = mix(vec3(.30, .33, .37), vec3(.30, .22, .16), uLate)*max(dot(N, normalize(vec3(-.8, .3, .5))), 0.);
  vec3 R = reflect(-V, N); return alb*(mix(G, H, N.y*.5+.5)*.78+side+K*max(dot(N, L), 0.))+gloss*(K*pow(max(dot(R, L), 0.), sharp)+H*(.04+.5*pow(1.-max(dot(N, V), 0.), 5.)));
}
// ---- the year
/** The sun comes to the board through the leaves of a tree, and through bare twigs in winter. */
float dapple(vec2 p){ vec2 q = p*.115+vec2(sin(uTime*.5)*.006, cos(uTime*.37)*.005); float n = textureLod(uNoise, q, 1.5).g*.60+textureLod(uNoise, q*2.3+.37, 1.).b*.40; return mix(1., smoothstep(.40, .56, n), four4(vec4(.62, .74, .66, .34))*(.45+.55*uMist)); }
vec3 day(vec3 alb, vec3 N, vec3 V, float gloss, float lit, float thin){
  vec3 L = normalize(four(uYear, vec3(-.50, .42, .72), vec3(-.30, .34, .92), vec3(-.80, .30, .46), vec3(.55, .40, .55))), K = four(uYear, vec3(1.28, 1.19, 1.00), vec3(1.52, 1.30, .94), vec3(1.68, 1.05, .55), vec3(.98, 1.04, 1.20)), H = four(uYear, vec3(.32, .39, .37), vec3(.29, .33, .28), vec3(.35, .28, .24), vec3(.44, .53, .66)), G = four(uYear, vec3(.20, .22, .15), vec3(.20, .19, .11), vec3(.24, .14, .08), vec3(.26, .30, .38));
  float nl = dot(N, L); vec3 R = reflect(-V, N); return alb*(mix(G, H, N.z*.5+.5)+K*(max(nl, 0.)+thin*max(-nl, 0.)*.7)*lit)+gloss*(K*lit*pow(max(dot(R, L), 0.), 22.)+H*(.03+.4*pow(1.-max(dot(N, V), 0.), 5.)));
}
/** What lies beyond the board, all out of focus: young grass, a wood in full leaf, the same in October, snow. */
vec3 beyond(vec3 d){
  float up = d.y*.55+d.z*.84; vec2 q = vec2(d.x*1.1, up*1.5); float n = textureLod(uNoise, q*.24+.1, 3.).r*.6+textureLod(uNoise, q*.55+.3, 2.5).g*.4, m = smoothstep(.30, .72, n), h = smoothstep(-.95, .15, up);
  vec3 low = four(uYear, vec3(.16, .27, .070), vec3(.075, .135, .030), vec3(.27, .105, .028), vec3(.40, .48, .60)), mid = four(uYear, vec3(.46, .60, .24), vec3(.27, .38, .10), vec3(.80, .36, .080), vec3(.70, .78, .90)), high = four(uYear, vec3(.86, .92, .84), vec3(1.0, .93, .62), vec3(1.05, .74, .40), vec3(.86, .92, 1.0));
  return mix(mix(low, mid, m), high, h*h*(.55+.45*m));
}
`;

/** The wall, the slate it all stands on, and in their place the season. */
export const ROOM_FS = `${AIR}
uniform vec2 uView; uniform float uDpr; uniform vec3 uCam; uniform mat3 uTurn; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 dl = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)), c = vec3(0.);
  if (uOut < 1.) {
    vec3 e = (uRoom*vec4(uFrom, 1.)).xyz, d = mat3(uRoom)*dl; const float WALL = ${WALL}; float tf = d.y < -.0005 ? -e.y/d.y : 1e4, tw = d.z < -.0005 ? (WALL-e.z)/d.z : 1e4; bool floor_ = tf < tw; vec3 p = e+d*min(min(tf, tw), 200.), N, alb; float gloss = 0., near;
    if (floor_) { // a slab of slate, split and not sawn
      vec2 q = p.xz; float a = texture(uNoise, q*vec2(.031, .043)).r, b = texture(uNoise, q*.13+.2).b, f = texture(uNoise, q*.43).a, step_ = smoothstep(.47, .50, a+.10*b)*.5+smoothstep(.61, .635, a+.12*f)*.5; alb = mix(vec3(.070, .082, .095), vec3(.150, .168, .180), b*.7+f*.3)*(.85+.25*step_); vec2 g = vec2(texture(uNoise, q*.13+vec2(.2+.012, .2)).b-b, texture(uNoise, q*.13+vec2(.2, .2+.012)).b-b); N = normalize(vec3(-g.x*1.5, 1., -g.y*1.5)); gloss = .22; near = .55*exp(-max(p.z-WALL, 0.)/.7); }
    else { // lime wash over rubble, painted every spring
      vec2 q = p.xy; float a = texture(uNoise, q*.040+.3).r, b = texture(uNoise, q*.12).g, f = texture(uNoise, q*.55).a, a2 = texture(uNoise, q*.040+vec2(.3+.010, .3)).r, a3 = texture(uNoise, q*.040+vec2(.3, .3+.010)).r, b2 = texture(uNoise, q*.12+vec2(.010, 0.)).g, b3 = texture(uNoise, q*.12+vec2(0., .010)).g;
      N = normalize(vec3((a-a2)*7.+(b-b2)*1.4, (a-a3)*7.+(b-b3)*1.4, 1.)); alb = vec3(.87, .835, .765)*(.93+.07*f)*(.92+.10*b); near = .62*exp(-p.y/.55); }
    float s = past(p, true); vec3 back_ = (uBack*vec4(p, 1.)).xyz; near = max(near, .62*exp(-max(rr(back_.xy, HALF.xy, HALF.z), 0.)/.55)*smoothstep(3.2, .4, abs(back_.z+.25))); // where it is close to the board, less light comes in
    for (int i = 0; i < 3; i++) { vec4 k = uPots[i]; if (floor_) near = max(near, .72*exp(-max(length(p.xz-k.xy)-k.z, 0.)/.34)); }
    c = indoors(alb*(1.-near*.75), N, -d, p, gloss, 16., s);
  }
  if (uOut > 0.) c = mix(c, beyond(dl), uOut);
  o = vec4(out_(c), 1.);
}`;

/** What wood does to a photograph's eye: its own grain once more, finer than the photograph holds, for when we are this close. */
const WOOD = `
vec3 close_(vec3 alb, vec2 p, float px){ float k = clamp(1.6-px*150., 0., 1.); if (k <= 0.) return alb; float g = texture(uNoise, vec2(p.x*2.3, p.y*.16)).a, f = texture(uNoise, vec2(p.x*6.1+.3, p.y*.55)).b; return alb*(1.+k*((g-.5)*.22+(f-.5)*.16)); }
vec3 burnt(vec3 a){ float l = dot(a, vec3(.3, .6, .1)); return a*mix(.45, 1., smoothstep(.05, .22, l)); }
/** Snow lies where it fell, and frost at its edges. */
float snow(vec2 p, float much){ float n = texture(uNoise, p*.19).r*.55+texture(uNoise, p*.71).b*.45; return smoothstep(1.02-much, 1.16-much, n*.55+.30); }`;

/** Keeps what stands behind the board from being worked out for nothing. */
export const HOLD_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP, uM; void main(){ gl_Position = uP*(uM*vec4(aXY*vec2(4.40, 5.80), -.05, 1.)); }`;
export const HOLD_FS = `out vec4 o; void main(){ o = vec4(0.); }`;

/** The board. Where the cord has come up out of it, its bed is left behind. */
export const BOARD_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP, uM; out vec3 vPos; void main(){ vPos = vec3(aXY*vec2(4.62, 6.02), 0.); gl_Position = uP*(uM*vec4(vPos, 1.)); }`;
export const BOARD_FS = `${AIR}${WOOD}
in vec3 vPos; uniform sampler2D uFace; out vec4 o;
void main(){
  float edge = rr(vPos.xy, HALF.xy, HALF.z), w = max(fwidth(edge), 1e-5), a = clamp(.5-edge/w, 0., 1.); if (a < .004) discard; vec2 uv = vec2(vPos.x/9.2+.5, .5-vPos.y/12.); vec3 alb = burnt(texture(uFace, uv).rgb), N = vec3(0., 0., 1.), V = normalize(uFrom-vPos), c = vec3(0.); float px = fwidth(uv.x)*9.2;
  if (uOut < 1.) { vec3 r = (uRoom*vec4(vPos, 1.)).xyz; float sh = shade(r); c = indoors(alb, normalize(mat3(uRoom)*N), normalize(mat3(uRoom)*V), r, .10, 26., past(r, false)*mix(.62, 1., sh)/max(sh, .05)); }
  if (uOut > 0.) {
    if (px < .0105) alb = close_(alb, vPos.xy, px); float bed = 0., by = 0., hug = 0.;
    if (uFront > 0. && uSink < 1. && textureLod(uCord, vec2(uv.x, clamp(uv.y, .01, .99)*.5), 4.).g > .004) { // near the cord: its bed, its shadow, and the dark right beside it
      bed = lies(uv)*come(along(uv)); vec3 sd = four(uYear, vec3(-.50, .42, .72), vec3(-.30, .34, .92), vec3(-.80, .30, .46), vec3(.55, .40, .55)); vec2 l = sd.xy/sd.z*vec2(1./9.2, -1./12.);
      for (int i = 1; i < 3; i++) { vec2 q = uv+l*(.09*float(i)); by = max(by, lies(q)*come(along(q))*(1.16-.22*float(i))); }
      for (int i = 0; i < 3; i++) { float t = float(i)*2.0944+.6; vec2 q = uv+vec2(cos(t)/9.2, sin(t)/12.)*.12; hug += lies(q)*come(along(q))*.333; }
      alb = mix(alb, vec3(.155, .080, .042)*(.7+.6*texture(uNoise, vPos.xy*vec2(1.9, .2)).a), bed*.94); }
    if (uFront > .6 && uSink < 1.) { float white = here(vPos.xy).w*smoothstep(.62, .80, uFront)*(1.-uSink); if (white > .25) alb = mix(alb, vec3(.86, .90, .96), snow(vPos.xy, white*.72)*(1.-bed*.55)); }
    vec3 r = day(alb*(1.-.50*hug), N, V, .06, (1.-.72*by*(1.-bed*.3))*dapple(vPos.xy), 0.); if (uMist > 0.) r = mix(r, four(uYear, vec3(.60, .70, .50), vec3(.66, .66, .34), vec3(.92, .56, .22), vec3(.76, .83, .94)), clamp((length(vPos-uFrom)-5.5)*.045, 0., .34)*uMist); c = mix(c, r, uOut);
  }
  o = vec4(out_(c), a);
}`;
/** The sawn edge of the board. */
export const SIDE_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uP, uM; out vec3 vPos, vNor; void main(){ vPos = aPos; vNor = aNor; gl_Position = uP*(uM*vec4(aPos, 1.)); }`;
export const SIDE_FS = `${AIR}
in vec3 vPos, vNor; out vec4 o;
void main(){ float g = abs(vNor.y) > .5 ? noise(vec2(vPos.x*9., vPos.z*26.)) : noise(vec2(vPos.y*1.3, (vPos.x+vPos.z)*24.)); vec3 alb = mix(vec3(.44, .235, .125), vec3(.64, .39, .235), g), N = normalize(vNor), V = normalize(uFrom-vPos), r = (uRoom*vec4(vPos, 1.)).xyz; o = vec4(out_(mix(indoors(alb, normalize(mat3(uRoom)*N), normalize(mat3(uRoom)*V), r, .08, 20., 1.), day(alb, N, V, .05, 1., 0.), uOut)*(N.z < -.3 ? .55 : 1.)), 1.); }`;

/** The cord: a rounded band along the drawn line. aAt: where on the board it was; aUp: how high at the end; aRun: how far along; aSide: its side. */
export const CORD_VS = `
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aRun; uniform mat4 uP, uM; uniform float uFront, uSink; out vec3 vPos, vNor; out vec2 vOn; out float vU;
void main(){ float k = smoothstep(0., .045, uFront-aRun.x)*(1.-uSink), over_ = 1.+.30*sin(3.14159*clamp((uFront-aRun.x)/.09, 0., 1.)); vec3 p = vec3(aAt.xy, aAt.z*k-.10*(1.-k)+aRun.y*k*over_); vOn = aAt.xy; vU = aRun.x; vPos = p; vNor = aNor; gl_Position = uP*(uM*vec4(p, 1.)); }`;
export const CORD_FS = `${AIR}${WOOD}
in vec3 vPos, vNor; in vec2 vOn; in float vU; uniform sampler2D uFace; out vec4 o;
void main(){
  if (vPos.z < -.02) discard; vec3 N = normalize(vNor), V = normalize(uFrom-vPos); vec2 uv = vec2(vOn.x/9.2+.5, .5-vOn.y/12.); vec3 top = burnt(texture(uFace, uv).rgb), cut_ = mix(vec3(.30, .150, .070), vec3(.52, .30, .165), texture(uNoise, vec2(vU*19., vPos.z*1.6)).a); float side = smoothstep(.75, .35, N.z); vec3 alb = close_(mix(top, cut_, side), vOn, fwidth(uv.x)*9.2);
  vec4 w = here(vOn); float k = come(vU), n = texture(uNoise, vOn*.33).g*.5+texture(uNoise, vOn*1.9+.2).b*.5, tuft = texture(uNoise, vec2(vOn*5.3)+vPos.z).a, moss = smoothstep(.55, .66, n+.30*side+.16*(tuft-.5)); alb = mix(alb, mix(vec3(.060, .105, .022), vec3(.21, .28, .060), tuft), moss*k*(w.x*.95+w.y*.75)); // moss, in the hollows of it
  float white = w.w*k; if (white > .01) alb = mix(alb, vec3(.88, .92, .98), snow(vOn+.3, white*1.02*smoothstep(.10, .75, N.z))); alb *= .55+.45*smoothstep(-.02, .16, vPos.z);
  vec3 c = day(alb, N, V, .10*(1.-moss), mix(1., dapple(vOn), .8), 0.); if (uOut < 1.) c = mix(indoors(alb, normalize(mat3(uRoom)*N), normalize(mat3(uRoom)*V), (uRoom*vec4(vPos, 1.)).xyz, .1, 26., 1.), c, uOut); o = vec4(out_(c), 1.);
}`;

/** Leaves and flowers. Each has its place and when it comes, the way it points and how big, the way it faces and what it is: 0 a young ivy leaf, 1 a grown one, 2 oak, 3 blossom, 4 frosted ivy. */
export const LEAF_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aDir; layout(location=3) in vec4 aFace; uniform mat4 uP, uM, uIn; uniform float uFront, uSink, uTime, uStill, uOut; out vec2 vV; out vec3 vPos, vNor; flat out vec2 vKind;
void main(){
  float chance = fract(aAt.x*13.7+aAt.y*7.1), g = uStill > .5 ? 1.-smoothstep(.1, .8, uOut) : smoothstep(.015+.03*chance, .075+.05*chance, uFront-aAt.w)*(1.-smoothstep(chance*.5, chance*.5+.4, uSink)); float size = aDir.w*g; vec3 T = normalize(aDir.xyz), F = normalize(aFace.xyz), S = normalize(cross(T, F)); F = cross(S, T);
  float t = aV.y, w = aV.x, sway = sin(uTime*(1.1+chance)+chance*40.)*.05, flower = step(2.5, aFace.w)*step(aFace.w, 3.5); float curl = mix(.30, .05, flower)*(1.4-.4*g); vec3 q = T*t+S*w+F*(-curl*t*t+.22*abs(w)*(1.-flower)+flower*.16*dot(vec2(w, t-.5), vec2(w, t-.5))*4.+sway*t);
  vec3 n = normalize(F+T*2.*curl*t-S*sign(w)*.22*(1.-flower)); vV = vec2(w, t); vKind = vec2(aFace.w, chance); vec4 p = uIn*vec4(aAt.xyz+q*size, 1.); vPos = p.xyz; vNor = mat3(uIn)*n; gl_Position = uP*(uM*p);
}`;
export const LEAF_FS = `${AIR}
in vec2 vV; in vec3 vPos, vNor; flat in vec2 vKind; out vec4 o;
void main(){
  float k = vKind.x, w = abs(vV.x), t = vV.y, d, vein; vec3 alb;
  if (k < 1.5 || k > 3.5) { // ivy: five points, a pale net of veins
    vec2 q = vec2(w, t-.30); float a = atan(q.x, q.y), r = length(q), out2 = .70*pow(max(cos(a*.98), 0.), 5.)+.44*pow(max(cos(a-1.22), 0.), 9.)+.32*pow(max(cos(a-2.22), 0.), 8.)+.205; d = r-out2*.96; float s = min(abs(a), min(abs(a-1.16), abs(a-2.2))); vein = smoothstep(.020, .004, s*r)*smoothstep(.62, .1, r)+smoothstep(.030, .012, w)*step(t, .3); if (t < .30 && w < .022) d = min(d, w-.022);
    alb = k < .5 ? mix(vec3(.19, .33, .050), vec3(.36, .50, .095), vKind.y) : k < 1.5 ? mix(vec3(.040, .115, .022), vec3(.090, .20, .038), vKind.y) : vec3(.075, .130, .085); alb = mix(alb, alb*1.7+vec3(.05, .07, .02), vein*.6); if (k > 3.5) alb = mix(alb, vec3(.86, .92, 1.), smoothstep(-.16, .0, d)*.85+.25*texture(uNoise, vV*.9+vKind.y).b); }
  else if (k < 2.5) { // oak: round lobes along a rib
    float s = t*3.6+.35, lobe = .5+.5*cos(6.2832*(s-w*1.3)), wide = .47*pow(sin(3.1416*clamp(t*.93+.03, 0., 1.)), .8)*(.55+.45*t); d = w-wide*(.56+.44*lobe); if (t < .10) d = min(d, w-.016); vein = smoothstep(.018, .005, w)+smoothstep(.018, .004, abs(fract(s-w*1.3+.5)-.5)*.27)*step(w, wide*.8)*.7;
    alb = vKind.y < .4 ? vec3(.42, .125, .026) : vKind.y < .75 ? vec3(.60, .245, .035) : vec3(.27, .095, .030); alb *= .8+.45*texture(uNoise, vV*.5+vKind.y).g; alb = mix(alb, alb*1.5+.04, vein*.5); }
  else { vec2 q = vec2(vV.x, t-.5); float a = atan(q.x, q.y), r = length(q)*2.; d = (r-(.62+.36*abs(cos(a*2.5))))*.5; alb = mix(vec3(.93, .90, .86), vec3(.90, .66, .66), smoothstep(.35, .0, r)*.7); alb = mix(alb, vec3(.80, .60, .12), smoothstep(.20, .13, r)); vein = 0.; }
  float e = max(fwidth(d), 1e-4), a = clamp(.5-d/e, 0., 1.); if (a < .35) discard; alb *= .62+.62*texture(uNoise, vV*.35+vKind.y*3.).g; vec3 N = normalize(vNor+(k < 2.5 ? (texture(uNoise, vV*.8+vKind.y*5.).rgb-.5)*.9 : vec3(0.))), V = normalize(uFrom-vPos); if (dot(N, V) < 0.) N = -N; float gloss = k < 1.5 ? .26 : .05;
  vec3 c = vec3(0.); if (uOut > 0.) c = day(alb, N, V, gloss, mix(1., dapple(vPos.xy), .8), k < 2.5 ? .9 : .4)*(.60+.40*smoothstep(-.02, .22, vPos.z)); if (uOut < 1.) { vec3 r = (uRoom*vec4(vPos, 1.)).xyz; c = mix(indoors(alb, normalize(mat3(uRoom)*N), normalize(mat3(uRoom)*V), r, gloss*.7, 14., 1.)+alb*vec3(.20, .22, .10)*(1.-uLate*.5), c, uOut); }
  o = vec4(out_(c), a);
}`;

/** Petals, leaves and snow in the air around us. */
export const FALL_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aR; uniform mat4 uP, uM; uniform vec3 uMid; uniform vec4 uYear; uniform float uTime, uMuch; out vec2 vV; flat out float vK; out float vA, vL;
void main(){
  float k = aR.w < uYear.x ? 0. : aR.w < uYear.x+uYear.y ? 1. : aR.w < uYear.x+uYear.y+uYear.z ? 2. : 3., pace = k < .5 ? .16 : k < 1.5 ? .05 : k < 2.5 ? .24 : .30, t = fract(aR.z+uTime*pace*(.7+.6*aR.x)); vec3 p = uMid+vec3((aR.x-.5)*7.+.35*sin(uTime*.9+aR.y*30.)+t*.6, (aR.y-.5)*7., (1.-t)*4.6-.6);
  float s = (k < .5 ? .055 : k < 1.5 ? .022 : k < 2.5 ? .13 : .030+.025*aR.x)*uMuch, a = uTime*(1.+aR.x*1.6)+aR.y*40.; vec4 q = uM*vec4(p, 1.); if (q.z > -1.32) s = 0.; vec2 v = aV; if (k < 2.5) v.x *= .35+.65*abs(cos(a*.8)); v = vec2(v.x*cos(a)-v.y*sin(a), v.x*sin(a)+v.y*cos(a))*s; q.xy += v; vV = aV; vK = k; vA = smoothstep(0., .1, t)*smoothstep(1., .88, t)*smoothstep(-1.3, -2.4, q.z); vL = .6+.4*sin(a); gl_Position = uP*q;
}`;
export const FALL_FS = `${COMMON}
in vec2 vV; flat in float vK; in float vA, vL; out vec4 o;
void main(){
  float r = length(vV), a; vec3 c; if (vK < .5) { vec2 q = vec2(abs(vV.x), vV.y); a = smoothstep(.04, -.04, length(vec2(q.x*(1.25-.35*q.y), q.y))-.92+.30*smoothstep(.34, .0, q.x)*smoothstep(.3, 1., q.y)); r = q.y; c = mix(vec3(.90, .62, .62), vec3(.97, .92, .90), smoothstep(-.9, .1, r))*(.75+.3*vL); } else if (vK < 1.5) { a = pow(clamp(1.-r, 0., 1.), 1.5); c = vec3(1., .93, .60); }
  else if (vK < 2.5) { float t = vV.y*.5+.5, w = abs(vV.x)*.5, l = .5+.5*cos(6.2832*(t*3.6+.35-w*1.3)); a = smoothstep(.02, -.02, w-.44*pow(sin(3.1416*clamp(t, 0., 1.)), .8)*(.58+.42*l)); c = mix(vec3(.36, .11, .022), vec3(.78, .36, .06), vL); } else { a = pow(clamp(1.-r, 0., 1.), .8); c = vec3(.97, .98, 1.); }
  a *= vA; if (a < .01) discard; o = vec4(toSrgb(c), a);
}`;

/** What stands on the slate, in the room's own place. Kinds: 0 glazed, 1 dull, 6 stoneware, 7 soda bread, 8 acorn cup. */
export const PROP_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; uniform mat4 uP, uM, uIn; out vec3 vAt, vPos, vNor, vTrue; out vec4 vCol;
void main(){ vec4 q = uIn*vec4(aPos, 1.); vAt = aPos; vTrue = aNor; vPos = q.xyz; vNor = mat3(uIn)*aNor; vCol = aCol; gl_Position = uP*(uM*q); }`;
export const PROP_FS = `${AIR}
in vec3 vAt, vPos, vNor, vTrue; in vec4 vCol; uniform float uShow; out vec4 o;
void main(){
  vec3 V = normalize(uFrom-vPos), N = normalize(vNor), alb = vCol.rgb; float k = vCol.a, gloss = .06, sharp = 16.; if (dot(N, V) < 0.) N = -N; 
  if (k > 5.5 && k < 6.5) { float n = texture(uNoise, vec2(atan(vAt.x+5.7, vAt.z-.6)*.35, vAt.y*.09)).g, f = texture(uNoise, vec2(atan(vAt.x+5.7, vAt.z-.6)*1.3, vAt.y*.36)).a; alb = mix(vec3(.60, .55, .46), vec3(.72, .67, .57), n)*(.88+.18*f); float drip = 3.7+.5*n+.25*sin(atan(vAt.x+5.7, vAt.z-.6)*7.); alb = mix(alb, mix(vec3(.050, .095, .145), vec3(.10, .17, .22), f), smoothstep(-.05, .05, vAt.y-drip)); gloss = .45; sharp = 40.; }
  else if (k > 6.5 && k < 7.5) { vec2 q = vAt.xz-vec2(5.5, 1.5); float n = texture(uNoise, q*.13+.2).r, f = texture(uNoise, q*.5).b, c1 = min(abs(q.x*.80+q.y*.60), abs(q.x*.60-q.y*.80)), open_ = smoothstep(.34+.10*f, .16, c1)*smoothstep(1.85, 1.6, length(q)); alb = mix(vec3(.36, .165, .060), vec3(.66, .40, .18), smoothstep(.25, .75, n)); alb = mix(alb, mix(vec3(.72, .54, .31), vec3(.84, .69, .46), f), open_); alb = mix(alb, vec3(.84, .79, .70), smoothstep(.46, .76, f+.12*n)*.55*smoothstep(.2, .8, vTrue.y)*(1.-open_)); }
  else if (k > 7.5) { alb *= .7+.5*step(.5, fract(vAt.y*9.+atan(vTrue.x, vTrue.z)*2.5)); gloss = .02; } else if (k < .5) { gloss = .5; sharp = 46.; }
  vec3 r = (uRoom*vec4(vPos, 1.)).xyz, c = indoors(alb, normalize(mat3(uRoom)*N), normalize(mat3(uRoom)*V), r, gloss, sharp, 1.); c *= .52+.48*smoothstep(-.1, 1.0, r.y); if (uOut > 0.) c = mix(c, day(alb, N, V, .1, 1., 0.), uOut); o = vec4(out_(c), uShow);
}`;

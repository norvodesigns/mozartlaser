// What the graphics chip runs for the Big Ben plaque's page: a day and a night over London, the tower with its stonework worked
// out as it is drawn, its dials, and the town. Lengths are metres, as in ben-build.

import { COMMON } from './kit-shaders';

const AIR = `${COMMON}
uniform sampler2D uNoise;
uniform vec3 uEye, uSun, uSunCol, uLow, uMid, uHigh; // where the sun is, what its light is like, and the sky from its foot up
uniform float uTime, uHour, uNight, uFar;             // uFar: how far one can see
vec3 heaven(vec3 d){
  float e = max(d.y, 0.); vec3 c = mix(uLow, uMid, smoothstep(0., .22, e)); c = mix(c, uHigh, smoothstep(.12, .70, e));
  float m = max(dot(d, uSun), 0.); return c+uSunCol*(.10*pow(m, 5.)+.20*pow(m, 30.))*smoothstep(-.14, .04, uSun.y);
}
vec3 out_(vec3 c){ c = c/(1.+max(c-.55, 0.)*.72); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
`;

export const SKY_FS = `${AIR}
uniform vec2 uView; uniform float uDpr; uniform vec3 uCam; uniform mat3 uTurn;
out vec4 o;
float cloud(vec2 q, float t){ return texture(uNoise, q*.21+vec2(t*.034, t*.011)).r*.55+texture(uNoise, q*.53+vec2(t*.062, -t*.013)).g*.30+texture(uNoise, q*1.37+vec2(t*.10, t*.04)).b*.15; }
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr);
  vec3 d = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)), c = heaven(d); float e = max(d.y, 0.);
  c += uSunCol*5.*smoothstep(.99935, .9996, dot(d, uSun))*smoothstep(-.03, .02, d.y);
  // the stars go round with the night
  float a = uHour*.2618, sa = sin(a), ca = cos(a); vec3 pole = normalize(vec3(.12, .78, .61)), s = d*ca+cross(pole, d)*sa+pole*dot(pole, d)*(1.-ca);
  vec3 g = s*95., f = fract(g)-.5; float h = hash(floor(g.xy)+floor(g.z)*7.31); c += step(.985, h)*smoothstep(.22, .03, length(f))*uNight*uNight*smoothstep(.04, .4, e)*vec3(.85, .92, 1.)*(.2+.9*fract(h*571.));
  // clouds, hurried on by the hours
  vec2 q = d.xz/(e+.20), l = normalize(uSun.xz+1e-4)*.10; float t = uHour*2.3+uTime*.05, n = cloud(q, t), w = smoothstep(.485, .70, n)*smoothstep(.015, .20, e);
  float thick = smoothstep(.02, -.10, cloud(q-l, t)-n)*.6+.4-.35*smoothstep(.62, .85, n), low = smoothstep(.34, .0, uSun.y);
  vec3 lit = mix(uMid*.5+uSunCol*.62, uSunCol*(.65+.8*pow(max(dot(d, uSun), 0.), 3.)), low), dim = mix(uMid*.62+uSunCol*.12, uHigh*.75+uLow*.18, low);
  c = mix(c, mix(dim, lit, thick)+vec3(.050, .034, .022)*uNight*(1.-e), w*mix(.92, .62, uNight));
  o = vec4(out_(c), 1.);
}`;

export const TOWN_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
uniform mat4 uP, uM; out vec3 vPos, vNor; out vec4 vCol;
void main(){ vPos = aPos; vNor = aNor; vCol = aCol; gl_Position = uP*(uM*vec4(aPos, 1.)); }`;

/** Everything the light falls on. The tower and the town are two programs, each with only what it needs. */
const things = (tower: boolean) => `${AIR}
in vec3 vPos, vNor; in vec4 vCol; out vec4 o;
uniform sampler2D uDial; uniform vec3 uHands;       // the hour hand, the minute hand, and how far that went while the picture was taken
float rib(float x, float p, float w, float px){ float d = abs(fract(x/p+.5)-.5)*p; return 1.-smoothstep(w, w+.05+px, d); }
float arch(vec2 p, float w, float y0, float y1){ float x = abs(p.x), d = p.y < y1 ? x-w : length(vec2(x+w*.6, p.y-y1))-w*1.6; return max(d, y0-p.y); }
float rep(float x, float p){ return (fract(x/p+.5)-.5)*p; }
float open; // how far this point is inside an opening
// How far the stone stands out here, drawn from where it is on its side of the tower.
float relief(float k, vec2 p, float px){
  float u = p.x, v = p.y, a = abs(u), h = 0., sharp = px+.04; open = 0.;
  if (k < 2.5) {                                      // the shaft: panels one above the other, and pairs of windows in the middle
    float f = mod(41.5-v, 8.1); if (v > 41.5) f = 47.7-v;
    if (a > 3.75) { float q = rep(a-4.68, .62); h = .16*(1.-smoothstep(.07, .07+sharp, .31-abs(q)))+.10*rib(v, 2.7, .10, px); }
    else {
      float q = rep(u, 2.5), s = abs(q)-.42; float foot = v > 41.5 ? 43. : 41.5-floor((41.5-v)/8.1)*8.1-7.2, y = v-foot, top = v > 41.5 ? 2.9 : 5.2;
      h = .24*(1.-smoothstep(.15, .15+sharp, 1.25-abs(q)))+.10*(1.-smoothstep(.05, .05+sharp, abs(s)-.0))*0.+.12*rib(q, .42, .05, px)*step(.9, abs(q)+.0);
      float w = arch(vec2(s, y), .20, .3, top); open = 1.-smoothstep(-sharp*.6, sharp*.6, w); h -= .28*open; h += .09*(1.-smoothstep(.03, .03+sharp, abs(w-.10)));
      h += .10*rib(y, 2.1, .07, px)*(1.-open);
    }
    if (f < 1.0) { h = .18+.10*rib(u, .74, .20, px)*step(.35, f); open = 0.; }
  } else if (k < 3.5) { float w = arch(vec2(rep(u-.55+.55, 1.1), v-49.), .30, 0., 1.05); if (a > 3.9) w = 1.; open = 1.-smoothstep(-sharp*.5, sharp*.5, w); h = -.3*open+.08*rib(v, .72, .05, px)*(1.-open)+(a > 4. ? .14*rib(a-4.1, .62, .07, px) : 0.);
  } else if (k < 4.5) {                               // the piers beside the dials: two narrow windows above each other, and four-leaved flowers
    float q = a-5.42, s = abs(q)-.45, y = mod(v-51.4, 3.8); float w = arch(vec2(s, y), .17, .35, 2.1); open = 1.-smoothstep(-sharp*.5, sharp*.5, w);
    vec2 z = vec2(s, y-3.05); float fl = min(length(vec2(abs(z.x)-.13, z.y)), length(vec2(z.x, abs(z.y)-.13)))-.12; open = max(open, (1.-smoothstep(-sharp*.4, sharp*.4, fl))*.9);
    h = -.22*open+.14*(1.-smoothstep(.08, .08+sharp, min(abs(q), abs(abs(q)-1.1))))+.08*rib(v-51.3, 1.9, .06, px);
  } else if (k < 5.5) { float q = rep(u+.58, 1.16); float w = arch(vec2(q, v-60.2), .40, 0., 1.45); open = 1.-smoothstep(-sharp*.5, sharp*.5, w); h = -.4*open+.08*rib(v, .9, .05, px);
  } else if (k < 7.5 && k > 6.5) { float q = rep(u+.49, .98), w = arch(vec2(q, v-71.3), .36, 0., 2.9); open = 1.-smoothstep(-sharp*.5, sharp*.5, w); h = -.3*open; }
  return h;
}
void main(){
  vec3 N = normalize(vNor), d = vPos-uEye; float far = length(d), k = floor(vCol.a+.5); d /= far;
  vec3 alb = vCol.rgb, glow = vec3(0.); float shut = 1., flood = 0., px = max(fwidth(vPos.x)+fwidth(vPos.z), fwidth(vPos.y))*.7, shine = 0.;
  vec3 T = abs(N.z) > abs(N.x) ? vec3(sign(N.z), 0., 0.) : vec3(0., 0., -sign(N.x)); vec2 p = vec2(dot(vPos, T), vPos.y);
  float up = uSun.y, faces = max(dot(N, uSun), 0.);
  ${tower ? `{
    vec3 F = normalize(vec3(N.x, 0., N.z)+1e-5); float out0 = dot(vPos, abs(N.z) > abs(N.x) ? vec3(0., 0., sign(N.z)) : vec3(sign(N.x), 0., 0.));
    // the shadow each ledge throws on what is below it goes down the stone as the sun climbs
    float toward = max(dot(F, uSun), .02), drop = max(up, 0.)/toward, soft = .10+px;
    vec2 L[4]; L[0] = vec2(41.35, 5.68); L[1] = vec2(47.9, 6.25); L[2] = vec2(50.95, 6.58); L[3] = vec2(59.2, 6.98);
    for (int i = 0; i < 4; i++) { float over = L[i].y-out0, y = L[i].x-p.y; if (over > .05 && y > 0. && y < 9.) shut = min(shut, smoothstep(-soft, soft, y-over*drop)); }
    if (p.y > 71. && p.y < 75.7) shut = min(shut, smoothstep(-soft, soft, 75.7-p.y-(3.43-out0)*drop));
    if (p.y > 59.9 && p.y < 63.1) shut = min(shut, smoothstep(-soft, soft, 63.05-p.y-(6.2-out0)*drop));
    if (abs(N.y) < .3 && k < 7.5 && k != 6.) {
      float e = max(px*.8, .02), h = relief(k, p, px), in_ = open, hu = relief(k, p+vec2(e, 0.), px), hv = relief(k, p+vec2(0., e), px), calm = exp(-px*5.);
      N = normalize(N-(T*(hu-h)+vec3(0., 1., 0.)*(hv-h))/e*calm*(k > 1.5 ? 1. : 0.)); faces = max(dot(N, uSun), 0.);
      alb *= mix(1., .10, in_)*(.80+.9*clamp(h+.12, 0., .4)); 
      float at_ = k > 6.5 ? 1. : k > 4.5 ? .55 : 0.; glow = in_*at_*uNight*mix(vec3(1., .52, .20), vec3(.80, 1., .72), k > 6.5 ? 1. : 0.)*1.1;
      float w = texture(uNoise, p*vec2(.09, .05)).g*.6+texture(uNoise, p*vec2(.7, .13)).b*.4; alb *= .74+.52*w; // weather
    }
    if (k > 5.5 && k < 6.5) { float s = length(vec3(vNor.x, 0., vNor.z)); vec2 q = vec2(p.x, p.y/max(s, .3)); alb *= .7+.6*rib(q.x, .52, .05, px)*exp(-px*3.)+.25*rib(q.y, .8, .04, px); alb = mix(alb, vec3(.56, .33, .09), rib(q.x-.26, .52, .06, px)*rib(q.y, .8, .07, px)*.8*exp(-px*2.)); shine = .25; }
    if (k > 7.5 && k < 8.5) shine = 1.;
    if (k > 11.5) {
      // the dial: its glass is lit from behind at night, and the hands stand before it
      vec2 q = vec2(p.x, p.y-55.)/3.5; float r = length(q); vec2 z = q*.488+.5; z.y = 1.-z.y; vec3 g = texture(uDial, z).rgb; float ring = 1.-smoothstep(1.-px*.3, 1.+px*.3, r), w = px*.22+.004;
      vec2 c = abs(p-vec2(0., 55.)); float b = max(c.x, c.y);
      // gilded leaves in the corners round it
      float leaf = texture(uNoise, p*.9).b*.6+texture(uNoise, p*2.1).a*.4; vec3 corner = mix(vec3(.10, .12, .10), vec3(.66, .38, .10), smoothstep(.44, .56, leaf)*.75+.6*rib(r*3.5, .55, .05, px)); shine = (1.-ring)*.6;
      alb = mix(corner, g, ring); N = normalize(vNor); float glass = ring*smoothstep(.25, .7, dot(g, vec3(.33)));
      glow = glass*vec3(1., .90, .66)*(1.18-.30*r)*uNight;
      float ah = uHands.x, am = uHands.y; vec2 hh = vec2(dot(q, vec2(cos(ah), -sin(ah))), dot(q, vec2(sin(ah), cos(ah)))), mm = vec2(dot(q, vec2(cos(am), -sin(am))), dot(q, vec2(sin(am), cos(am))));
      vec2 sh = vec2(.02, -.03); float hw = mix(.062, .040, clamp(hh.y/.6, 0., 1.)); hw *= 1.+.55*smoothstep(.40, .46, hh.y)*smoothstep(.62, .46, hh.y); hw *= smoothstep(.655, .50, hh.y);
      float hour = (1.-smoothstep(hw-w, hw+w, abs(hh.x)))*step(-.20, hh.y)*step(hh.y, .66), mw = .034*mix(1.2, .55, clamp(mm.y/.9, 0., 1.)); mw += .03*smoothstep(-.12, -.20, mm.y);
      float sweep = max(uHands.z*max(abs(mm.y), .1)*.5, 0.), minute = (1.-smoothstep(mw+sweep-w, mw+sweep+w, abs(mm.x)))*step(-.27, mm.y)*step(mm.y, .90)*clamp(mw/(mw+sweep)*1.5, 0., 1.), boss = 1.-smoothstep(.075-w, .075+w, r), hand = max(max(hour, minute), boss);
      alb = mix(alb, vec3(.018, .024, .045), hand); glow *= 1.-hand;
    }
    flood = (.30+.75*exp(-abs(p.y-20.)/34.)+.35*smoothstep(44., 50., p.y)*smoothstep(66., 58., p.y))*(k > 5.5 && k < 6.5 ? .35 : 1.);
    float led = p.y < 47.8 ? mod(p.y-41.75, 8.1) : p.y < 51.1 ? p.y-48.7 : p.y < 59.8 ? p.y-51.2 : p.y < 63.2 ? p.y-59.9 : p.y < 70.6 ? p.y-63.3 : p.y-70.8; flood *= .42+.95*exp(-max(led, 0.)/3.2);   // a row of lamps on every ledge
  }` : `{
    if (k > 8.5 && k < 9.5) {
      float s = texture(uNoise, vPos.xz/260.).g, t = texture(uNoise, vPos.xz/43.).b; alb = mix(vec3(.13, .125, .115), vec3(.075, .105, .045), smoothstep(.50, .56, s*.7+t*.3)); 
      if (length(vPos.xz-vec2(96., 0.)) < 62.) alb = mix(alb, vec3(.07, .115, .04), .85); alb *= .7+.6*t; vec2 g = abs(fract(vPos.xz/vec2(92., 80.)+.5)-.5)*vec2(92., 80.); float road = 1.-smoothstep(5., 7., min(g.x, g.y)); alb = mix(alb, vec3(.09), road*.8); glow = vec3(1., .55, .24)*uNight*(.008+.05*road*(.5+.8*t));
    }
    if (k > 9.5 && k < 10.5) {
      vec2 q = p/vec2(3.2, 3.6), f = abs(fract(q)-.5); float w = px/3., pane = (1.-smoothstep(.24, .24+w+.03, f.x))*(1.-smoothstep(.30, .30+w+.03, f.y))*exp(-w*1.2), who = hash(floor(q)+floor(vPos.xz*.03));
      alb = mix(alb, vec3(.05, .06, .08), pane*.8); glow = pane*step(who, uNight*.34)*mix(vec3(1., .52, .20), vec3(.95, .76, .52), fract(who*13.))*.55*exp(-far/900.);
    }
    if (k > 14.5) {
      float q = rep(p.x, 3.4), w = arch(vec2(q, mod(p.y, 7.2)), .75, 1.6, 4.4), sharp = px+.08; float in_ = (1.-smoothstep(-sharp, sharp, w))*exp(-px*.5); float r1 = rib(p.x+1.7, 3.4, .30, px), r2 = rib(p.y, 7.2, .4, px);
      if (abs(N.y) < .3) { alb *= mix(1., .16, in_)*(.72+.36*max(r1, r2)); glow = in_*step(.55, hash(floor(vec2(p.x/3.4+.5, p.y/7.2))))*uNight*vec3(1., .56, .22)*.55; } flood = .40*exp(-max(vPos.y-8., 0.)/40.);
    }
    if (k > 13.5 && k < 14.5) { float a = texture(uNoise, vPos.xz/17.+vPos.y*.05).b, b = texture(uNoise, vPos.xy/6.).a; alb *= .35+1.3*a*(.5+b); N = normalize(N+vec3(a-.5, .2, b-.5)*1.4); faces = max(dot(N, uSun), 0.); }
  }`}
  float day = smoothstep(-.09, .10, up); vec3 c;
  c = alb*(uSunCol*faces*shut*smoothstep(-.02, .03, up)*1.55+.82*mix(uLow*.38+uMid*.12, mix(mix(uMid, uHigh, .4), vec3(dot(uMid, vec3(.33))), .45)*1.02+uLow*.10, N.y*.5+.5)*mix(.8, 1., day));
  // lamps on the stone at night, from below
  c += alb*vec3(1., .60, .27)*flood*uNight*(.40+.40*max(-N.y, 0.)+.55*max(dot(N, normalize(vec3(vNor.x, -.9, vNor.z))), 0.));
  if (shine > 0.) { vec3 r = reflect(d, N); c += shine*vCol.rgb*(heaven(vec3(r.x, abs(r.y), r.z))*.55+uSunCol*pow(max(dot(r, uSun), 0.), 18.)*1.6*shut); c += shine*alb*vec3(1., .62, .30)*flood*uNight*.8; }
  c += glow;
  ${tower ? '' : `if (k > 12.5 && k < 13.5) {
    float l = clamp(log2(far/90.), 0., 6.); vec2 n = (textureLod(uNoise, vPos.xz/54.+uTime*vec2(.01, .02), l).ba+textureLod(uNoise, vPos.zx/17.-uTime*vec2(.03, .01), l+1.).ba-1.)*.16; vec3 r = reflect(d, normalize(vec3(n.x, 1., n.y))); r.y = abs(r.y);
    float f = .05+.95*pow(1.-abs(d.y), 4.); c = mix(vec3(.030, .032, .024)*(uMid*2.+.1), heaven(r), f*.85)+uSunCol*pow(max(dot(r, uSun), 0.), 90.)*1.2;
    // the lamps of the far bank and the bridge, drawn out over the water
    float z = uEye.z+(vPos.z-uEye.z)*(-296.-uEye.x)/min(vPos.x-uEye.x, -1.), q = z/15., s = hash(vec2(floor(q), 3.)), t = clamp((-vPos.x-40.)/256., 0., 1.);
    c += step(vPos.x, uEye.x-1.)*uNight*vec3(1., .58, .25)*.75*exp(-pow((fract(q)-.5+(s-.5)*.4+n.x*2.2)*6., 2.))*(.25+.75*s)*t*t*smoothstep(.36, .60, textureLod(uNoise, vec2(z/40., vPos.x/7.+uTime*.12), l).b);
  }`}
  float haze = 1.-exp(-pow(far/uFar, 1.35)); c = mix(c, heaven(vec3(d.x, .012, d.z))+vec3(.045, .028, .016)*uNight, haze);
  o = vec4(out_(c), 1.);
}`;
export const TOWER_FS = things(true), TOWN_FS = things(false);

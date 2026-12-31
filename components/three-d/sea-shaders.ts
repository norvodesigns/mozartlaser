// What the graphics chip runs for the ship at sea (sea-scene). Metres; x runs forward along the ship, y is up from the
// water, z comes towards the camera. The ship and the sky are pictures already as bright as they are shown; the water is
// worked out in light and goes through the same curve those pictures were made with, so they belong together.

const TONE = `
vec3 toLin(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045, c)); }
vec3 toSrgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }
// light to screen, as Blender's AgX does it, and back again for light that is nearly grey
vec3 film(vec3 c){
  c = max(vec3(dot(c, vec3(1.2782, .1027, -.0091)), dot(c, vec3(.0282, 1.213, .135)), dot(c, vec3(.008, .0169, 1.3515))), 1e-5);
  vec3 u = log2(c); return 1.0239/(1.+exp(-(1.1206+u*(.6443+u*(-.0042+u*.0006)))));
}
vec3 light(vec3 y){ y = clamp(y, .01, .985); vec3 z = log2(y/(1.002-y)); return exp2(-2.1923+z*(1.0722+z*(-.0047-z*.0059))); }
// after sundown, for a dark page: everything sinks into blue but the glow along the water
uniform float uDusk;
vec3 dusk(vec3 c){
  if (uDusk <= 0.) return c;
  vec3 l = toLin(c); float y = dot(l, vec3(.25, .65, .10));
  l = mix(l, mix(vec3(y), l, 1.25)*vec3(.34, .27, .30)*(.35+.95*y), uDusk);
  return toSrgb(l);
}`;

/** The engraving's own camera (web-3d/ship/cam.py in mozartlaser-work): where it stood, which way it looked, and how it put metres on the board. */
export const CAM = { eye: [88.2398, 6, 86.987], ahead: [-0.743145, 0, -0.669131], right: [0.669131, 0, -0.743145], lens: 3900, x: 600, y: 1265, w: 1120, h: 1530 } as const;
const v3 = (v: readonly number[]) => `vec3(${v.map((n) => n.toFixed(6)).join(', ')})`;
const EYE = `const vec3 AHEAD = ${v3(CAM.ahead)}, RIGHT = ${v3(CAM.right)}, STOOD = ${v3(CAM.eye)};\n`;

// ---------------------------------------------------------------- the sky

/** What part of the sky the picture holds, in degrees either side and up. */
const SKY = `${EYE}
uniform sampler2D uSky; uniform float uDrift;
vec2 skyAt(vec3 d){ return vec2(degrees(atan(dot(d, RIGHT), dot(d, AHEAD)))/64.+.5+uDrift, (32.-degrees(asin(clamp(d.y, -1., 1.))))/32.6); }
`;

export const SKY_FS = `${TONE}${SKY}
uniform float uTall; uniform mat3 uLook; out vec4 o; uniform float uDpr;
float grain(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
void main(){
  vec3 d = normalize(uLook*vec3(gl_FragCoord.x/uDpr, uTall-gl_FragCoord.y/uDpr, 1.));
  o = vec4(dusk(texture(uSky, skyAt(d)).rgb)+(grain(gl_FragCoord.xy)-.5)/255., 1.);
}`;

// ---------------------------------------------------------------- the water

/** The long swells. The ship rides the same ones (sea-scene). Direction, length and height in metres. */
export const SWELLS: [x: number, z: number, long: number, tall: number][] = [
  [0.86, 0.51, 46, 0.42], [0.62, -0.78, 27, 0.24], [0.97, 0.24, 17, 0.17], [0.30, 0.95, 11.5, 0.10], [0.78, 0.62, 7.3, 0.065],
];
const PULL = 9.81;
/** How fast a wave this long runs, a little slower than life so the sea stays calm to look at. */
export const pace = (long: number) => Math.sqrt((PULL * 6.28319) / long) * 0.82;

// Written out one by one and not kept in a list: older browsers lose their way in a list of constants.
const SWELL = `
void one(vec4 w, float speed, vec2 p, float t, inout float y, inout vec2 slope){
  float k = 6.28319/w.z, f = k*dot(w.xy, p)-speed*t, s = sin(f), c = cos(f), peak = 1.+.45*c;
  y += w.w*(c+.22*(2.*c*c-1.)); slope += -k*w.w*s*peak*1.05*w.xy;
}
void swell(vec2 p, float t, float calm, out float y, out vec2 slope){
  y = 0.; slope = vec2(0.);
  ${SWELLS.map((w) => `one(vec4(${w.map((n) => n.toFixed(4)).join(', ')}), ${pace(w[2]).toFixed(4)}, p, t, y, slope);`).join('\n  ')}
  y *= calm; slope *= calm;
}
// half the ship's width where it meets the water, and how far a place on the water is from its side
float half_(float x){ return 4.55*(1.-.676*pow(clamp((-15.-x)/17.65, 0., 1.), 1.75))*sqrt(max(0., 1.-pow(clamp((x+7.)/6.05, 0., 1.), 2.8))); }
float off(vec2 p){ float x = clamp(p.x, -32.6, -1.), q = abs(p.y)-half_(x); return q > 0. || p.x != x ? length(vec2(p.x-x, max(q, 0.))) : q; }
// the wave the bow pushes up and rolls back along the side
float bow(vec2 p, float d, float push, out float band){
  float fwd = clamp((p.x+9.)/9., 0., 1.4), aft = clamp(-p.x/30., 0., 1.6), a = (d-(.7+5.5*aft))/(.7+1.5*aft);
  band = exp(-a*a); float d_ = max(d, 0.);
  return push*(1.05*exp(-d_/1.3)*pow(fwd, 1.5)+.5*band*exp(-aft*1.4)*(1.-smoothstep(1.2, 1.9, p.x)))+.20*exp(-d_/.8);
}`;

export const SEA_VS = `${SWELL}
layout(location=0) in vec2 aAt; // how far out, and which way from where the camera looks
uniform mat4 uPV; uniform vec3 uEye; uniform vec2 uWay; uniform float uT, uRun, uPush, uSpread;
out vec3 vP; out float vD;
void main(){
  float a = aAt.y*uSpread; vec2 dir = vec2(uWay.x*cos(a)-uWay.y*sin(a), uWay.x*sin(a)+uWay.y*cos(a)), p = uEye.xz+dir*aAt.x;
  float y, band; vec2 sl; swell(p+vec2(uRun, 0.), uT, 1.-smoothstep(700., 2400., aAt.x), y, sl);
  float d = off(p); if (d < 40.) y += bow(p, d, uPush, band);
  vP = vec3(p.x, d < -.35 ? min(y, -1.4) : y, p.y); vD = aAt.x; gl_Position = uPV*vec4(vP, 1.);
}`;

export const SEA_FS = `${TONE}${SKY}${SWELL}
in vec3 vP; in float vD; uniform vec3 uEye; uniform float uT, uRun, uPush, uLift; uniform highp sampler2D uChop, uRipple; uniform sampler2D uLace, uGhost; out vec4 o;
void main(){
  vec3 V = (uEye-vP)/vD; vec2 p = vP.xz, q = p+vec2(uRun, 0.);
  float y, band; vec2 sl; swell(q, uT, 1.-smoothstep(700., 2400., vD), y, sl);
  // the small waves, from two moving maps laid over one another at sizes that never meet up
  vec4 a = texture(uChop, q/47.), b = texture(uChop, vec2(q.x*.804-q.y*.595, q.x*.595+q.y*.804)/17.3+.37), c = texture(uRipple, vec2(q.x*.731+q.y*.682, q.y*.731-q.x*.682)/5.3);
  vec2 bs = vec2(b.x*.804+b.y*.595, b.y*.804-b.x*.595), cs = vec2(c.x*.731-c.y*.682, c.y*.731+c.x*.682);
  float d = off(p), rise = bow(p, d, uPush, band);
  sl += a.xy*1.15+bs*.62+cs*.80;
  if (d < 14.) { float e = .35, bb; sl += vec2(bow(p+vec2(e, 0.), off(p+vec2(e, 0.)), uPush, bb)-rise, bow(p+vec2(0., e), off(p+vec2(0., e)), uPush, bb)-rise)/e*.8; }
  // what is too fine to see at this distance still roughens the water
  float rough = sqrt(max(0., (a.w-dot(a.xy, a.xy))*1.32+(b.w-dot(b.xy, b.xy))*.38+(c.w-dot(c.xy, c.xy))*.64)+.0004);
  vec3 N = normalize(vec3(-sl.x, 1., -sl.y)); float nv = dot(N, V); N = normalize(N+V*max(0., .035-nv)); nv = max(dot(N, V), .02);
  float F = .02+.98*pow(1.-nv, 5.*exp(-2.2*rough))/(1.+16.*pow(rough, 1.5));
  vec3 R = reflect(-V, N); R = normalize(vec3(R.x, sqrt(R.y*R.y+.014)+rough*.55, R.z));
  vec3 mirror = light(textureLod(uSky, skyAt(R), 3.+8.*rough).rgb)*.92; mirror = mix(mirror, vec3(dot(mirror, vec3(.25, .65, .10)))*vec3(1.02, 1., .95), .38);
  // the ship in the water: where the look back up from here meets it
  float t = -vP.z/R.z;
  if (R.z < 0. && t > 0. && t < 150.) {
    vec3 h = vP+R*t; h.y -= uLift; vec3 g = h-STOOD; float w = dot(g, AHEAD); vec2 uv = vec2(600.+3900.*dot(g, RIGHT)/w, 1265.-3900.*g.y/w)/vec2(1120., 1530.);
    vec2 in_ = smoothstep(vec2(0.), vec2(.06), uv)*smoothstep(vec2(0.), vec2(.06), 1.-uv)*(1.-smoothstep(40., 150., t)); vec4 s = textureLod(uGhost, vec2(uv.x, 1.-uv.y), clamp(log2(t*(.03+rough*1.6)*14.), 1.5, 6.))*in_.x*in_.y; // its colours are laid in by how much of it there is
    mirror = mirror*(1.-s.a*.94)+light(s.rgb/max(s.a, .02))*s.a*.94;
  }
  // light in the water itself: dark below, a green-grey glow where a crest is thin
  float crest = clamp((vP.y+.15+a.z*.5)*.75, 0., 1.), sun = max(dot(N, vec3(-.739, .259, .62)), 0.);
  vec3 body = mix(vec3(.0085, .0165, .0155), vec3(.036, .076, .062), crest*crest*.7+rise*.30)+vec3(.050, .048, .034)*sun*(.35+crest);
  vec3 col = mix(body, mirror, F);
  // foam: along the hull, on the wave the bow rolls back, in the wake and on the odd crest
  float d_ = max(d, 0.), fwd = clamp((p.x+9.)/9., 0., 1.4), aft = clamp(-p.x/30., 0., 1.6), w_ = max(abs(p.y)-1.4-.09*clamp(-32.6-p.x, 0., 60.), 0.)/1.2;
  float f = max(.95*exp(-d_/(.55+.5*fwd)), max(band*max(.85-.42*aft, 0.)*(1.-smoothstep(1., 2.2, p.x)), .8*exp(-w_*w_)*step(p.x, -32.6)*exp(max(p.x+32.6, -90.)/34.)))*(.45+.55*uPush);
  f = max(f, smoothstep(.55, 1.25, y+a.z*1.15+b.z*.6)*.62);
  vec3 l1 = texture(uLace, q/7.6+a.xy*.10).rgb, l2 = texture(uLace, vec2(q.y, -q.x)/2.9+.21).rgb;
  float s = f*1.55+((l1.g*.62+l2.g*.38)-.5)*1.7+max(l1.r, l2.r*.55)*f*.62; s = smoothstep(.52, 1.02, s);
  vec3 white = vec3(.50, .47, .43)*(.50+.55*l2.g)+vec3(.62, .46, .30)*sun*.85;
  col = mix(col, white, s*.94);
  // and away into the light along the horizon
  float far = 1.-exp(-max(vD-190., 0.)/1500.); vec3 D = normalize(vec3(-V.x, .022, -V.z));
  col = mix(col, light(textureLod(uSky, skyAt(D), 2.).rgb)*.86, far*.93);
  o = vec4(dusk(film(col)), 1.);
}`;

/** So many waves of every length go into each of the two maps of small ones. */
export const MANY = 30;
export const WAVE_FS = `
uniform vec4 uWave[${MANY}]; uniform float uSide; out vec4 o; // which way and how many to the map's side, how steep, and where it has got to
void main(){
  vec2 uv = gl_FragCoord.xy/uSide, s = vec2(0.); float h = 0.;
  for (int i = 0; i < ${MANY}; i++) { vec4 w = uWave[i]; float f = 6.28319*dot(w.xy, uv)+w.w, k = length(w.xy); s -= w.xy/k*w.z*sin(f); h += w.z/k*cos(f); }
  s *= 1.+clamp(h*5., -.5, .9); // crests are sharper than troughs
  o = vec4(s, h*6., dot(s, s));
}`;

/** The lace foam makes, drawn once. It repeats without a seam. */
export const LACE_FS = `
uniform float uSide; out vec4 o;
vec2 rnd(vec2 c, float n){ c = mod(c, n); return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))+n)*43758.5453); }
float noise(vec2 p, float n){ p *= n; vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(rnd(i, n).x, rnd(i+vec2(1,0), n).x, f.x), mix(rnd(i+vec2(0,1), n).x, rnd(i+vec2(1,1), n).x, f.x), f.y); }
float fbm(vec2 p, float n){ return noise(p, n)*.42+noise(p+.31, n*2.)*.26+noise(p+.57, n*4.)*.16+noise(p+.83, n*8.)*.10+noise(p+.11, n*16.)*.06; }
float web(vec2 p, float n){ p *= n; vec2 c = floor(p); float a = 9., b = 9.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = c+vec2(i, j), r = g+rnd(g, n)-p; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return sqrt(b)-sqrt(a); }
void main(){
  vec2 p = gl_FragCoord.xy/uSide, w = p+(vec2(fbm(p, 5.), fbm(p+.47, 5.))-.5)*.16;
  float l = max(1.-smoothstep(.0, .17, web(w, 7.)), (1.-smoothstep(.0, .24, web(w+.3, 17.)))*.75);
  float g = fbm(w, 6.); o = vec4(l, clamp((g-.5)*1.9+.5, 0., 1.), noise(p, 128.), 1.);
}`;

// ---------------------------------------------------------------- the ship

/**
 * Drawn from the engraving's own camera in eight layers (hull, sails, masts, bowsprit, staff), each with the distance of
 * every point beside it. Here every point goes back to its place in space, so the camera can move and look past one at the next.
 */
export const SHIP_VS = `${EYE}${SWELL}
layout(location=0) in vec2 aAt; // a corner of the layer's grid, in the small picture of distances
uniform mat4 uPV, uM; uniform highp sampler2D uRelief; uniform vec4 uOn; uniform vec2 uSheet; uniform vec3 uDeep; uniform float uT, uRun, uPush, uBlow;
out vec2 vUv; out vec4 vP; out float vLamp; // the place, and how far above the water; and whether lamps are near
void main(){
  ivec2 c = ivec2(aAt); vec4 r = texelFetch(uRelief, c, 0); float z = uDeep.x+uDeep.y*(floor(r.r*255.+.5)*16.+floor(r.g*15.9375+.5))/4095.;
  vec2 at = aAt*uDeep.z, px = (at-uOn.zw)/uOn.xy;
  vec3 p = STOOD+z*(AHEAD+(px.x-600.)/3900.*RIGHT-vec3(0., (px.y-1265.)/3900., 0.));
  // the sails breathe: a slow swell of the whole cloth, and a shiver along it
  float w = r.b*uBlow; p += vec3(.86, .10, .30)*w*(.20*sin(uT*.62+p.y*.07)+.075*sin(uT*2.1-p.y*.42+p.z*.36)+.035*sin(uT*4.3+p.y*.95-p.z*.7));
  vec4 q = uM*vec4(p, 1.); float y, band; vec2 sl; swell(q.xz+vec2(uRun, 0.), uT, 1., y, sl); y += bow(q.xz, .15, uPush, band);
  vP = vec4(q.xyz, q.y-y); vUv = at/uSheet; vLamp = r.b; gl_Position = uPV*q;
}`;
export const SHIP_FS = `${TONE}
in vec2 vUv; in vec4 vP; in float vLamp; uniform sampler2D uShip; uniform highp sampler2D uChop; uniform float uEdge, uWet, uT, uPlain; out vec4 o;
void main(){
  vec4 c = texture(uShip, vUv);
  if (uEdge > .5 ? c.a >= .5 || c.a < .02 : c.a < .5) discard;
  vec3 k = c.rgb;
  if (uWet > .5 && vP.w < 6.) {
    // wet along the water, and light thrown up from the waves playing over the planks
    float wet = 1.-smoothstep(.05, .95, vP.w); k *= 1.-.52*wet;
    float n = texture(uChop, vP.xz/9.+vec2(uT*.02, vP.y*.17)).x; k *= 1.+smoothstep(.035, .13, n)*.42*exp(-max(vP.w, 0.)*.42)*(1.-wet);
  }
  // the lamps behind the panes, once it is dark enough to see them
  if (uDusk > 0.) { float pane = smoothstep(.20, .07, length(c.rgb-vec3(.80, .632, .46)))*uWet*smoothstep(.2, .7, vLamp); vec3 d = dusk(k); k = uPlain > .5 ? k : mix(d, vec3(1., .74, .38), pane*uDusk*.9); }
  o = vec4(k*c.a, c.a);
}`;

/** Every rope is a line in space with its own thickness. */
export const ROPE_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec3 aA; layout(location=2) in vec3 aB; layout(location=3) in float aR;
uniform mat4 uPV, uM; uniform vec2 uView; uniform float uThick, uDpr; out float vX, vThin;
void main(){
  vec4 a = uPV*uM*vec4(aA, 1.), b = uPV*uM*vec4(aB, 1.); float n = .5;
  if (a.w < n || b.w < n) { gl_Position = vec4(2., 2., 2., 1.); vX = 0.; vThin = 0.; return; }
  vec2 s = normalize((b.xy/b.w-a.xy/a.w)*uView+1e-5); vec4 p = aV.x < .5 ? a : b;
  float w = aR*uThick/p.w, most = max(w, .62/uDpr); vThin = clamp(w/most, 0., 1.); // half its width in css pixels, never less than a pixel's
  vX = aV.y*(most+.5/uDpr)/most; p.xy += vec2(-s.y, s.x)*aV.y*(most+.5/uDpr)*2./uView*p.w; p.z -= .00002*p.w; gl_Position = p;
}`;
export const ROPE_FS = `${TONE}
in float vX, vThin; uniform float uSeen; out vec4 o;
void main(){ float a = (1.-smoothstep(.72, 1.28, abs(vX)))*mix(.30, .95, vThin)*uSeen; vec3 c = dusk(mix(vec3(.215, .150, .105), vec3(.40, .30, .22), smoothstep(.2, -.9, vX)*vThin)); o = vec4(c*a, a); }`;

/** The flags are cloth, waved here. */
export const FLAG_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aIs; // along, across, how long, and which
uniform mat4 uPV, uM; uniform float uT; out vec3 vN; out vec2 vC;
vec3 at(vec3 p, float u, float v){
  float k = u*aIs.z, a = smoothstep(0., 1.1, k)*(.16+.055*min(k, 6.));
  p.z += a*(sin(k*1.75-uT*4.6+v*.7+aIs.w)+.45*sin(k*3.4-uT*7.3-v*1.3)); p.y += a*.42*sin(k*1.2-uT*3.4+aIs.w*2.); p.x += a*.35*cos(k*1.75-uT*4.6+v*.7+aIs.w); return p; }
void main(){
  vec3 p = at(aPos, aIs.x, aIs.y), e = at(aPos-vec3(.72, .05, 0.)*.2, aIs.x+.2/aIs.z, aIs.y), f = at(aPos-vec3(0., .2, 0.), aIs.x, aIs.y+.2);
  vN = mat3(uM)*cross(e-p, f-p); vC = aIs.xy; gl_Position = uPV*uM*vec4(p, 1.);
}`;
export const FLAG_FS = `${TONE}
in vec3 vN; in vec2 vC; uniform vec3 uEye; out vec4 o;
void main(){
  vec3 N = normalize(vN); if (dot(N, ${v3([0.743, 0.05, 0.669])}) < 0.) N = -N;
  float s = dot(N, vec3(-.739, .259, .62)), weave = .94+.06*sin(vC.y*60.);
  vec3 l = vec3(.62, .58, .66)*(.65+.35*N.y)+vec3(5.6, 4.1, 2.5)*max(s, 0.)*.62+vec3(5.4, 2.9, 1.3)*max(-s, 0.)*.34;
  o = vec4(dusk(film(vec3(.150, .034, .025)*weave*l)), 1.);
}`;

// ---------------------------------------------------------------- where the scene ends and the page begins

/** The page's own colour comes down over the sky, so the line of words stands on the page and never on the picture; and at the end the light along the horizon grows until it is the page. */
export const PAGE_OVER_FS = `${TONE}
uniform vec2 uView, uAt, uAir; uniform vec3 uPaper; uniform float uDpr, uGround, uDawn; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 page = toSrgb(uPaper);
  float a = uGround*(1.-smoothstep(uAir.x, uAir.y, px.y));
  if (uDawn > 0.) {
    vec2 q = (px-uAt)/uView.y; float r = length(q*vec2(.55, 1.)), e = mix(-.35, 1.7, uDawn), m = smoothstep(e+.42, e-.30, r);
    vec3 glow = mix(vec3(1., .955, .885), vec3(.150, .108, .074), uDusk); page = mix(mix(glow, page, smoothstep(.45, .95, uDawn)), page, a); a = 1.-(1.-a)*(1.-m);
  }
  o = vec4(page*a, a);
}`;

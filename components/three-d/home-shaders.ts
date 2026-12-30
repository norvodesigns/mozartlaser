// What the graphics chip runs for the homepage: the pieces and their shadows on the page's own colour,
// and behind the ship board a sea at sundown. Colours are linear until the last line of each program.

const COMMON = `
vec3 toLin(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045, c)); }
vec3 toSrgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float cloud(vec2 p){ return noise(p)*.5+noise(p*2.1+3.7)*.27+noise(p*4.3+9.2)*.15+noise(p*8.9+1.3)*.08; }
// Bright light rolls off instead of clipping, so pale wood keeps its grain.
vec3 film(vec3 c){ return mix(c, 1.-.30*exp(-(c-.70)/.30), step(.70, c)); }
`;

export const FULL_VS = `
layout(location=0) in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0., 1.); }`;

// ---------------------------------------------------------------- the pieces, on the page

const LIGHT = `
uniform vec3 uKey, uKeyCol, uAmbHi, uAmbLo;
float ggx(float nh, float a){ float d = nh*nh*(a*a-1.)+1.; return a*a/(3.1416*d*d); }
vec3 shade(vec3 alb, vec3 N, vec3 P, float rough, float coat){
  vec3 V = normalize(-P), L = normalize(uKey-P), H = normalize(L+V);
  float nl = max(dot(N, L), 0.);
  float f = .04+.96*pow(1.-max(dot(H, V), 0.), 5.), fr = .04+.5*pow(1.-max(dot(N, V), 0.), 5.);
  vec3 c = alb*(mix(uAmbLo, uAmbHi, N.y*.5+.5)+uKeyCol*nl);
  c += coat*uKeyCol*nl*f*ggx(max(dot(N, H), 0.), rough*rough);
  vec3 R = reflect(-V, N);
  return c+coat*fr*mix(uAmbLo, uAmbHi*1.4, smoothstep(-.2, .8, R.y));
}
`;

export const PIECE_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor;
uniform mat4 uP, uM; out vec3 vPos, vNor, vL, vLn;
void main(){ vL = aPos; vLn = aNor; vec4 p = uM*vec4(aPos, 1.); vPos = p.xyz; vNor = mat3(uM)*aNor; gl_Position = uP*p; }`;

export const PIECE_FS = `${COMMON}${LIGHT}
in vec3 vPos, vNor, vL, vLn;
uniform sampler2D uAtlas, uShipPic; uniform float uOwn; // the ship board has a picture of its own. Both stay where they are for good: a phone that is slow to change a texture between two pieces would show the wrong one
vec4 pic(vec2 uv){ return uOwn > .5 ? texture(uShipPic, uv) : texture(uAtlas, uv); }
uniform vec4 uCell;     // its place among the photographs
uniform vec2 uSize, uTexel;
uniform float uChar, uOpen;
uniform vec4 uFog;
out vec4 o;
void main(){
  vec2 uv = vec2(vL.x/uSize.x+.5, .5-vL.y/uSize.y);
  vec3 N = normalize(vNor), alb; float coat = .55, rough = .46, whole = 1.; vec3 glow = vec3(0.);
  if (vLn.z > .5) {
    alb = pic( uCell.xy+uv*uCell.zw).rgb;
    float g = alb.g; // the finest grain catches the light
    vec2 n = vec2(g-pic( uCell.xy+uv*uCell.zw+vec2(uTexel.x, 0.)).g, pic(uCell.xy+uv*uCell.zw+vec2(0., uTexel.y)).g-g);
    N = normalize(N+n.x*.7*cross(vec3(0., 1., 0.), N)+vec3(0., n.y*.7, 0.));
    if (uOpen > 0.) {
      // The wood gives way from the horizon outwards, the engraved lines last. A rim of it stays, as a frame.
      vec2 q = (uv-vec2(.52, .60))*vec2(uSize.x/uSize.y, 1.);
      float r = length(q)+(noise(uv*vec2(7., 9.))-.5)*.15+(noise(uv*vec2(38., 50.))-.5)*.035, front = uOpen*1.12;
      float ink = 1.-smoothstep(.02, .10, dot(alb, vec3(.3, .6, .1)));
      vec2 m = uSize*.5-abs(vL.xy); float rim = 1.-smoothstep(.27, .30, min(m.x, m.y));
      whole = max(max(smoothstep(front-.02, front+.004, r), ink*smoothstep(front-.55, front-.22, r)*.9), rim);
      float e = (r-front)/.022; glow = vec3(1., .34, .07)*exp(-e*e)*1.6*(1.-rim)*step(.001, uOpen)+vec3(.55, .16, .03)*exp(-max(r-front, 0.)/.05)*.5*(1.-rim)*step(front, r);
    }
  } else {
    // the edge and the back are the same board: its colour, with the grain running along it
    vec2 wu = uCell.xy+mix(vec2(.5), clamp(uv, .06, .94), .82)*uCell.zw; float wl = vLn.z < -.5 ? 6. : 4.; vec3 wood = uOwn > .5 ? textureLod(uShipPic, wu, wl).rgb : textureLod(uAtlas, wu, wl).rgb;
    float a = noise(vec2(vL.y*(abs(vLn.y) > .5 ? 40. : 1.5)+vL.x*(abs(vLn.y) > .5 ? 1.2 : 26.), vL.z*46.));
    alb = wood*(.62+.42*a);
    if (vLn.z > -.5) alb = mix(alb, vec3(.052, .028, .016)*(.7+.6*a), uChar);
    coat = .2;
  }
  vec3 c = shade(alb, N, vPos, rough, coat)+glow;
  c = mix(c, uFog.rgb, uFog.a);
  o = vec4(toSrgb(film(c)), whole);
}`;

/** The page itself. Where the board has opened there is a hole in it, and the sea behind that. */
export const PAGE_FS = `${COMMON}
uniform vec2 uView; uniform vec3 uCam, uPaper; uniform float uDpr, uHole; uniform mat4 uBoard; uniform vec3 uHalf;
out vec4 o;
void main(){
  float a = 1.;
  if (uHole > 0.) {
    vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr);
    vec3 ray = vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.), n = uBoard[2].xyz, P = ray*(dot(uBoard[3].xyz, n)/dot(ray, n))-uBoard[3].xyz;
    vec2 l = abs(vec2(dot(P, uBoard[0].xyz), dot(P, uBoard[1].xyz)))-uHalf.xy+.15; a = step(0., max(l.x, l.y));
  }
  o = vec4(toSrgb(uPaper), a);
}`;

// ---------------------------------------------------------------- the sky and the sea

const SKY = `
uniform vec3 uSun; uniform float uT;
const vec3 LOW = vec3(.86, .50, .20), GOLD = vec3(1.25, .66, .24), MID = vec3(.27, .115, .045), HIGH = vec3(.020, .016, .017);
// the air alone: deep above, gold along the horizon and most of all under the sun
vec3 air(vec3 d){
  float up = max(d.y, 0.), s = max(dot(d, uSun), 0.), side = pow(max(dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(uSun.x, 0., uSun.z))), 0.), 3.);
  vec3 c = mix(LOW*mix(.42, 1., side), MID*mix(.55, 1., side), smoothstep(0., .22, up)); c = mix(c, HIGH, smoothstep(.12, .62, up));
  return c+GOLD*(.34*pow(s, 9.)+.75*pow(s, 90.));
}
vec3 sky(vec3 d){
  vec3 c = air(d); float s = max(dot(d, uSun), 0.);
  if (d.y > .004) {
    vec2 p = d.xz/(d.y+.10)*vec2(.55, .9)+vec2(uT*.010, 0.);
    float n = cloud(p*1.15), k = smoothstep(.46, .74, n)*smoothstep(.0, .10, d.y);
    float thin = smoothstep(.74, .46, cloud(p*1.15+vec2(uSun.x, uSun.z)*.12));
    vec3 body = mix(vec3(.050, .030, .024), LOW*.75, .20+.35*pow(s, 4.)), lit = GOLD*(.55+1.5*pow(s, 12.));
    c = mix(c, mix(body, lit, thin*.62*(1.-smoothstep(.25, .7, d.y))), k*mix(.92, .55, smoothstep(.3, .8, d.y)));
  }
  float disc = smoothstep(.99935, .99965, s); // the sun itself, just over the water
  return c+vec3(2.4, 1.75, .95)*disc+GOLD*.9*pow(s, 700.);
}
`;

/** Five swells, one after another. The ship rides the same ones (home-scene). */
export const SWELLS: [x: number, z: number, long: number, tall: number][] = [
  [0.94, 0.34, 15, 0.34], [0.80, -0.60, 8.6, 0.19], [0.52, 0.85, 5.2, 0.105], [0.99, -0.12, 3.1, 0.055], [0.30, 0.95, 1.9, 0.03],
];
// Written out one by one and not kept in a list: older browsers lose their way in a list of constants.
const WAVES = `
void one(vec4 w, vec2 p, float t, float calm, inout vec3 by, inout vec2 slope, inout float crest){
  float k = 6.2832/w.z, a = w.w*calm, f = k*dot(w.xy, p)-sqrt(9.8*k)*.62*t, s = sin(f), c = cos(f);
  by += vec3(-.75*a*s*w.x, a*c, -.75*a*s*w.y); slope += -k*a*s*w.xy; crest += k*a*c;
}
// height, how much a point is carried sideways, and the slope
void swell(vec2 p, float t, float calm, out vec3 by, out vec2 slope, out float crest){
  by = vec3(0.); slope = vec2(0.); crest = 0.;
  ${SWELLS.map((w) => `one(vec4(${w.map((n) => n.toFixed(3)).join(', ')}), p, t, calm, by, slope, crest);`).join('\n  ')}
}
`;

export const SKY_FS = `${COMMON}${SKY}
uniform vec2 uView; uniform vec3 uCam; uniform float uDpr; uniform mat3 uLook; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr);
  vec3 d = normalize(uLook*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.));
  o = vec4(toSrgb(film(sky(d)))+(hash(gl_FragCoord.xy)-.5)/255., 1.);
}`;

export const SEA_VS = `${WAVES}
layout(location=0) in vec2 aAt; // how far out, and which way from where the camera looks
uniform mat4 uPV; uniform vec3 uEye; uniform vec2 uWay; uniform float uT, uRun, uCalm;
out vec3 vP; out vec2 vS; out float vFar;
void main(){
  float a = aAt.y; vec2 dir = vec2(uWay.x*cos(a)-uWay.y*sin(a), uWay.x*sin(a)+uWay.y*cos(a)), xz = uEye.xz+dir*aAt.x;
  vec3 by; vec2 sl; float cr; vFar = 1.-smoothstep(30., 120., aAt.x);
  vS = xz+vec2(uRun, 0.); swell(vS, uT, uCalm*vFar, by, sl, cr);
  vP = vec3(xz.x, 0., xz.y)+by; gl_Position = uPV*vec4(vP, 1.);
}`;

export const SEA_FS = `${COMMON}${SKY}${WAVES}
in vec3 vP; in vec2 vS; in float vFar;
uniform vec3 uEye; uniform float uRun, uCalm, uShipY; out vec4 o;
float hull(float x){ float t = clamp((x+5.)/10., 0., 1.); return x < -5. || x > 5. ? 0. : 1.42*mix(.66, 1., smoothstep(0., .34, t))*sqrt(max(0., 1.-pow(clamp((t-.52)/.48, 0., 1.), 2.6))); }
// how much of the ship stands in the way of a look from the water in this direction
float ship(vec3 p, vec3 d){
  float t = -p.z/d.z; if (t < 0.) return 0.;
  vec2 h = p.xy+d.xy*t; h.y -= uShipY;
  float body = smoothstep(5.6, 5., abs(h.x))*smoothstep(2.6, 1.9, h.y-.5*smoothstep(-1., -5., h.x)), a = 0.;
  a = max(a, smoothstep(2.5, 2., abs(h.x+.7)+(h.y-4.)*.12)*smoothstep(1.5, 1.9, h.y)*smoothstep(8.6, 8.1, h.y));
  a = max(a, smoothstep(2.2, 1.8, abs(h.x-2.8)+(h.y-4.)*.12)*smoothstep(1.8, 2.2, h.y)*smoothstep(8., 7.5, h.y));
  return max(body, a*.8);
}
void main(){
  vec3 to = uEye-vP; float d = length(to); vec3 V = to/d;
  vec3 by; vec2 sl; float crest; swell(vS, uT, uCalm*vFar, by, sl, crest);
  // the small chop, finer near the camera
  float near = 1./(1.+d*.045), e = .05;
  vec2 q = vS*1.35+vec2(uT*.55, uT*.2), r = vS*3.9-vec2(uT*.35, -uT*.5), z = vS*11.+vec2(uT*.9, uT*.7);
  float a0 = noise(q), b0 = noise(r), c0 = noise(z);
  sl += (vec2(noise(q+vec2(e, 0.)), noise(q+vec2(0., e)))-a0)/e*.17+(vec2(noise(r+vec2(e, 0.)), noise(r+vec2(0., e)))-b0)/e*.105*mix(.5, 1., near)+(vec2(noise(z+vec2(e, 0.)), noise(z+vec2(0., e)))-c0)/e*.06*near;
  sl *= mix(.35, 1., near);
  vec3 N = normalize(vec3(-sl.x, 1., -sl.y)); float nv = max(dot(N, V), 0.);
  vec3 R = reflect(-V, N); R.y = abs(R.y)+.012; R = normalize(R);
  float F = .02+.98*pow(1.-nv, 5.);
  float low = ship(vP, R), dark = ship(vP, normalize(vec3(uSun.x, max(uSun.y, .05), uSun.z)));
  vec3 mirror = mix(air(R), vec3(.050, .026, .013), low*.86);
  float s = max(dot(R, uSun), 0.); vec3 glint = GOLD*(pow(s, 900.)*9.+pow(s, 130.)*1.5)*(1.-low)*(1.-.4*dark);
  // light comes through the top of a wave that stands between you and the sun
  float through = pow(max(dot(-V, normalize(uSun*vec3(1., .3, 1.))), 0.), 3.)*smoothstep(-.05, .55, by.y)*(1.-dark);
  vec3 body = vec3(.0075, .0095, .0098)+vec3(.23, .105, .030)*through*.55+LOW*.012;
  vec3 c = mix(body, mirror, F)+glint;
  // foam: on the steepest crests, along the hull, and in the wake
  float sud = noise(vS*2.3+by.xz)*.55+noise(vS*6.1)*.30+noise(vS*15.)*.15;
  float az = abs(vP.z), x = vP.x, ride = max(0., az-hull(x));
  float f = smoothstep(.52, .95, crest+.28*sud)*.55;
  f = max(f, smoothstep(.75, .0, ride-.25*sud)*step(-5.4, x)*step(x, 5.5)*.95);
  float back = 5.1-x, arm = abs(az-(.35+back*.30)); f = max(f, smoothstep(.55+.05*back, 0., arm)*smoothstep(-.3, .6, back)*exp(-back*.085)*1.15);
  f = max(f, smoothstep(1.5, .3, az)*smoothstep(-4.6, -5.8, x)*exp((x+5.)*.05)*.9);
  float grain = clamp((sud-.26)*2.1, 0., 1.), froth = smoothstep(0., .42, f*1.12-.16-.84*(1.-grain))*smoothstep(.03, .3, f);
  vec3 white = vec3(.36, .25, .165)+GOLD*.42*pow(max(dot(-V, uSun), 0.), 2.)*(1.-.75*dark); white *= .42+.85*grain*clamp(.55+.9*N.y-.5, 0., 1.)+.5*c0*near;
  c = mix(c, white, froth*.82);
  // it goes into the light along the horizon
  float haze = 1.-exp(-max(d-9., 0.)*.0125); c = mix(c, air(normalize(vec3(-V.x, .012, -V.z)))*.86, haze);
  o = vec4(toSrgb(film(c)), 1.);
}`;

// ---------------------------------------------------------------- the ship

export const SHIP_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aIs;
uniform mat4 uPV, uM; uniform float uT; out vec3 vP, vN; out vec4 vIs; out vec3 vL;
void main(){
  vec3 p = aPos+aNor*aIs.w*sin(uT*(aIs.z > 2.5 ? 5.5 : 2.3)-aIs.x*(aIs.z > 2.5 ? 7. : 2.)+aIs.y*3.+aPos.x);
  vec4 w = uM*vec4(p, 1.); vP = w.xyz; vN = mat3(uM)*aNor; vIs = aIs; vL = aPos; gl_Position = uPV*w; }`;

export const SHIP_FS = `${COMMON}${SKY}
in vec3 vP, vN; in vec4 vIs; in vec3 vL; uniform vec3 uEye; uniform float uLamp; out vec4 o;
void main(){
  vec3 V = normalize(uEye-vP), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
  float k = vIs.z, u = vIs.x, v = vIs.y, d = length(uEye-vP), fine = 1.-smoothstep(9., 26., d);
  vec3 alb, extra = vec3(0.); float thin = 0., wet = .25;
  if (k < .5) { // planks, burnt along their seams the way they are engraved
    float grain = noise(vec2(u*2.2, v*46.))*.6+noise(vec2(u*7., v*120.))*.4, seam = abs(fract(v*5.2)-.5)*2.;
    alb = mix(vec3(.115, .055, .025), vec3(.245, .125, .055), grain);
    alb = mix(alb, vec3(.40, .235, .115)*(.75+.5*grain), smoothstep(.10, .06, abs(v-.62))+smoothstep(.09, .05, abs(v-1.34)));
    float burn = smoothstep(.80, .97, seam)*(.45+.55*noise(vec2(u*3.3, floor(v*5.2)*7.)))+smoothstep(.60, .80, noise(vec2(u*1.7, v*30.)))*.5;
    alb *= 1.-.72*burn*mix(.5, 1., fine);
    // gun ports
    vec2 g = vec2(fract((u+3.7)/.86)-.5, v-.98)/vec2(.145/.86*1.6, .135); float in_ = step(-3.6, u)*step(u, 3.5), port = (1.-smoothstep(.82, .98, max(abs(g.x), abs(g.y))))*in_, lid = (1.-smoothstep(1.25, 1.40, max(abs(g.x), abs(g.y))))*in_;
    alb = mix(alb, vec3(.34, .19, .09), lid*.8); alb = mix(alb, vec3(.010, .007, .005), port);
    alb *= mix(.35, 1., smoothstep(-.1, .55, vL.y)); wet = mix(1., .3, smoothstep(.1, .9, vL.y));
  } else if (k < 1.5) { alb = vec3(.115, .060, .030)*(.7+.6*noise(vec2(u*9., v*22.))); }
  else if (k < 2.5) { // a sail: thin pale veneer that the sun comes through, with the engraving's strokes
    float grain = noise(vec2(u*46., v*5.))*.55+noise(vec2(u*130., v*11.))*.45;
    alb = vec3(.66, .47, .28)*(.80+.34*grain); thin = 1.;
    float hem = max(smoothstep(.20, .0, v), smoothstep(.70, 1., v)), stroke = smoothstep(.54, .72, noise(vec2(u*58., v*7.+floor(u*58.)*3.1)))*(.20+.80*hem);
    float seam = smoothstep(.055, .0, abs(fract(u*3.)-.5)*.33)*.55; alb *= 1.-.62*max(stroke, seam)*mix(.45, 1., fine); thin *= 1.-.55*max(stroke, seam);
    float band = smoothstep(.030, .012, abs(v-.03))+smoothstep(.030, .012, abs(v-.975)); thin *= 1.-.45*clamp(band, 0., 1.);
  } else if (k < 3.5) { alb = mix(vec3(.30, .105, .040), vec3(.62, .43, .25), step(.40, fract(v*1.5+.02))*step(fract(v*1.5+.02), .72)); thin = .55; }
  else if (k < 4.5) { alb = vec3(.20, .11, .055)*(.6+.7*noise(vec2(u*1.4, v*70.))); }
  else { // the stern, its windows lit
    alb = vec3(.20, .10, .045)*(.7+.5*noise(vec2(u*5., v*60.))); vec2 w = vec2(fract(u*6.), v); float row = step(.40, v)*step(v, .62)+step(.72, v)*step(v, .88), pane = step(.18, w.x)*step(w.x, .82)*row;
    alb = mix(alb, vec3(.03), pane); extra = vec3(1., .52, .17)*pane*uLamp*(.8+.2*noise(vec2(floor(u*6.), uT*3.)));
  }
  float nl = dot(N, uSun), s = max(dot(-V, uSun), 0.);
  vec3 sun = vec3(2.5, 1.32, .50), c = alb*(mix(vec3(.115, .066, .036), vec3(.115, .095, .088), N.y*.5+.5)*1.35+LOW*.22*max(0., -N.y*.5+.5)+sun*max(nl, 0.));
  // what the sun does from behind: through the sails, and round the edges of everything else
  c += alb*sun*thin*(.30+.70*max(-nl, 0.))*(.62+.55*s);
  float rim = pow(1.-max(dot(N, V), 0.), 3.5); c += GOLD*rim*(.10+.55*s)*(1.-thin)*.8;
  vec3 H = normalize(uSun+V); c += wet*sun*pow(max(dot(N, H), 0.), 40.)*.35+wet*rim*air(reflect(-V, N))*.35;
  c += extra;
  float haze = 1.-exp(-max(d-9., 0.)*.0105); c = mix(c, air(normalize(vec3(-V.x, .03, -V.z)))*.86, haze);
  o = vec4(toSrgb(film(c)), 1.);
}`;

/** Ropes keep the same thickness on screen, however far away. */
export const ROPE_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec3 aA; layout(location=2) in vec3 aB;
uniform mat4 uPV, uM; uniform vec2 uView; uniform float uThick; out float vD; out float vX;
void main(){
  vec4 a = uPV*uM*vec4(aA, 1.), b = uPV*uM*vec4(aB, 1.); float n = .06; vD = 1.;
  if (a.w < n && b.w < n) { gl_Position = vec4(2., 2., 2., 1.); return; }
  if (a.w < n) a = mix(a, b, (n-a.w)/(b.w-a.w)); if (b.w < n) b = mix(b, a, (n-b.w)/(a.w-b.w));
  vec2 s = normalize((b.xy/b.w-a.xy/a.w)*uView+1e-5); vec4 p = aV.x < .5 ? a : b; float w = max(uThick, .022/p.w*uView.y*.75);
  vD = p.w; vX = aV.y; p.xy += vec2(-s.y, s.x)*aV.y*w/uView*p.w; gl_Position = p;
}`;
export const ROPE_FS = `${COMMON}
in float vD, vX; uniform float uSeen; out vec4 o;
void main(){ float haze = exp(-max(vD-9., 0.)*.0125); o = vec4(toSrgb(mix(vec3(.30, .15, .06), vec3(.045, .023, .012), haze)), uSeen*mix(.35, .92, haze)*(1.-.35*vX*vX)); }`;

// ---------------------------------------------------------------- laid over everything

/** The plain ground the line of words has to itself, and the sun's light growing until it is the page. */
export const OVER_FS = `${COMMON}
uniform vec2 uView, uAt; uniform vec3 uInk, uPaper, uFlash; uniform float uDpr, uAir, uBench, uDawn; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr);
  if (uBench > 0.) { o = vec4(toSrgb(film(uInk)), uBench*(1.-smoothstep(.70, 1.9, px.y/uAir))); return; }
  float r = length((px-uAt)/uView.y), e = mix(-.30, 1.55, uDawn), m = smoothstep(e+.34, e-.34, r);
  vec3 day = mix(mix(uFlash*vec3(1., .72, .42), uFlash, m), uPaper, smoothstep(.40, .92, uDawn));
  o = vec4(toSrgb(film(day)), m);
}`;

/** Soft shadows on the page, and spray. */
export const MARK_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aLook; // place and size; kind, strength, how flat, how far it lies back
uniform mat4 uP; out vec2 vV; flat out vec4 vLook;
void main(){ vec3 p = aAt.xyz; p.xy += aV*aAt.w*vec2(1., aLook.z); p.z -= aV.y*aAt.w*aLook.w; vV = aV; vLook = aLook; gl_Position = uP*vec4(p, 1.); }`;
export const MARK_FS = `${COMMON}
in vec2 vV; flat in vec4 vLook; uniform vec3 uInk; out vec4 o;
void main(){
  float a = clamp(1.-length(vV), 0., 1.);
  if (vLook.x < .5) { a = a*a*(3.-2.*a)*vLook.y; o = vec4(uInk*a, a); }
  else { a = pow(a, 1.6)*vLook.y; o = vec4(vec3(.98, .80, .58)*a, a*.6); }
}`;

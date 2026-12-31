// What the graphics chip runs for the aviation coasters: a sea of cloud at sunset, seen from the control tower and from above, the
// aircraft over it, and the table in the tower with the glass on it.

import { COMMON } from './kit-shaders';

const AIR = `${COMMON}
uniform sampler2D uNoise; uniform vec3 uEye, uSun; uniform float uTime, uDrift; // metres; how far we have flown
// how high the cloud reaches, and how high it does a little nearer the sun
vec2 top(vec2 p, float near){
  vec2 q = p+vec2(uTime*.5, uDrift); float a = textureLod(uNoise, q/620., near*.4).r; q = q/190.+a*.14; vec4 b = textureLod(uNoise, q, near), c = textureLod(uNoise, q+uSun.xz*.074, near+.5);
  return 30.*(a*.52-.5+vec2(dot(b.gb, vec2(.34, .14)), dot(c.gb, vec2(.34, .14))));
}
float toward(vec3 d){ return dot(normalize(d.xz+1e-4), normalize(uSun.xz))*.5+.5; }
vec3 glow(vec3 d){ float m = max(dot(d, uSun), 0.); return vec3(1., .50, .17)*(.20*pow(m, 6.)+.45*pow(m, 40.)+.9*pow(m, 400.)); }
vec3 sky(vec3 d){
  float e = max(d.y, 0.), k = toward(d); k *= k;
  vec3 c = mix(mix(vec3(.40, .27, .40), vec3(1.10, .50, .20), k), mix(vec3(.17, .17, .36), vec3(.62, .33, .30), k), smoothstep(0., .17, e)); c = mix(c, mix(vec3(.050, .085, .22), vec3(.11, .16, .34), k), smoothstep(.10, .62, e));
  vec2 q = d.xz/(e+.12); float w = texture(uNoise, q*vec2(.05, .14)+uTime*.0006).r*.6+texture(uNoise, q*vec2(.16, .47)).g*.4; w = smoothstep(.50, .82, w)*smoothstep(.02, .14, e)*(1.-smoothstep(.40, .85, e));
  return mix(c, mix(vec3(.38, .25, .40), vec3(1.15, .50, .26), k), w*.62)+glow(d);
}
vec3 haze(vec3 d){ float k = toward(d); return mix(vec3(.36, .26, .40), vec3(.95, .46, .22), k*k)+glow(vec3(d.x, max(d.y, .01), d.z))*.6; }
vec3 out_(vec3 c){ c = c/(1.+max(c-.55, 0.)*.70); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
`;

/** The sky and the clouds under it. Where the airfield lies, its lamps come through. */
export const AIR_FS = `${AIR}
uniform vec2 uView; uniform float uDpr, uLamps; uniform vec3 uCam; uniform mat3 uTurn; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 d = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)), c = d.y > -.006 ? sky(d) : vec3(0.);
  if (d.y < .02) {
    float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), t0 = d.y < 0. ? max((13.-uEye.y)/d.y, 0.) : 0., t1 = d.y < -.0012 ? min((-13.-uEye.y)/d.y, t0+2600.) : t0+2600., tr = 1., was = t0; vec3 sum = vec3(0.);
    for (int i = 0; i < 14; i++) {
      float k = (float(i)+jit)/14., t = t0+(t1-t0)*k*(d.y < -.12 ? 1. : k*(.4+.6*k)); vec3 p = uEye+d*t; float near = clamp(log2(t/62.), 0., 6.5), h; vec2 hs = top(p.xz, near); h = hs.x; float dense = smoothstep(-.5, 5., h-p.y)*.30, step_ = t-was; was = t; if (dense <= 0.) continue;
      float a = 1.-exp(-dense*step_), l = clamp(.52+(h-hs.y)/7., 0., 1.)*(.35+.65*exp(-max(h-p.y, 0.)/7.)), w = toward(d);
      vec3 s = mix(mix(vec3(.115, .105, .24), vec3(.27, .15, .22), w), mix(vec3(.66, .42, .44), vec3(1.08, .54, .27), w), l);
      if (uLamps > 0.) { vec2 g = vec2(abs(p.x-4.)-15., mod(p.z+uDrift*.0, 26.)-13.); s += uLamps*vec3(1., .55, .20)*1.15*exp(-dot(g, g)/34.)*smoothstep(-30., -55., p.z)*smoothstep(-330., -150., p.z)*exp(-max(p.y+9., 0.)/9.); }
      s = mix(s, haze(d), 1.-exp(-t/1100.)); sum += s*a*tr; tr *= 1.-a; if (tr < .01) break;
    }
    float far = smoothstep(-.0012, -.02, d.y); sum += mix(haze(d), mix(vec3(.16, .13, .28), vec3(.50, .26, .24), toward(d)), far*exp(-t1/900.))*tr*smoothstep(.02, -.004, d.y); tr *= 1.-smoothstep(.02, -.004, d.y); c = c*tr+sum;
  }
  o = vec4(out_(c), 1.);
}`;

/** The clouds and the sky, drawn smaller on the side, laid behind everything. */
export const BEHIND_FS = `${COMMON}
uniform sampler2D uAir; uniform vec2 uSize; out vec4 o; void main(){ o = vec4(texture(uAir, gl_FragCoord.xy/uSize).rgb+(hash(gl_FragCoord.xy)-.5)/255., 1.); }`;

/** The aircraft. `uInk`: how far it is still a drawing burnt into wood. */
export const CRAFT_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
uniform mat4 uP, uM, uIn; out vec3 vAt, vPos, vNor, vOwn; out vec4 vCol; // from the craft to the room, and from the room to the camera
void main(){ vec4 q = uIn*vec4(aPos, 1.); vAt = aPos; vOwn = aNor; vPos = q.xyz; vNor = mat3(uIn)*aNor; vCol = aCol; gl_Position = uP*(uM*q); }`;
export const CRAFT_FS = `${AIR}
in vec3 vAt, vPos, vNor, vOwn; in vec4 vCol; uniform vec3 uFrom; uniform float uInk, uIndoors, uHeat, uShown; uniform vec4 uDisc; out vec4 o; // where the camera is in the room
float win(vec2 q, vec2 half_, float e){ vec2 d = abs(q)-half_; return clamp(.5-max(d.x, d.y)/e, 0., 1.); }
void main(){
  if (length(vPos-uDisc.xyz) > uDisc.w) discard; // it grows past the edge of its coaster
  vec3 V = normalize(uFrom-vPos), N = normalize(vNor), alb = vCol.rgb, S = normalize(vOwn); if (dot(N, V) < 0.) N = -N; float k = vCol.a, gloss = .0, e = max(fwidth(vAt.z), .02), lamp = 0.;
  if (k < 1.5) { float r = fract(vAt.x/.36), w = fwidth(vAt.x/.36); alb *= 1.-.20*(1.-smoothstep(.06, .06+w, min(r, 1.-r))); alb *= .92+.16*texture(uNoise, vAt.xz*.21).b; }
  else if (k < 2.5) gloss = .05;
  else if (k > 2.5 && k < 3.5) {
    gloss = 1.; float side = smoothstep(.45, .75, abs(S.x)), z = vAt.z, y = vAt.y, row;
    alb = mix(vec3(.50, .51, .53), alb, smoothstep(-1.75, -1.60, y+.012*z)); if (abs(vAt.x) < 3.5) {
      row = step(-31.6, z)*step(z, 23.5)*(1.-step(-.9, -abs(z+25.2)))*(1.-step(-.8, -abs(z+12.4)))*(1.-step(-.8, -abs(z-6.)))*(1.-step(-.8, -abs(z-18.)));
      float up = step(-27., z)*step(z, -10.5)*(1.-step(-.8, -abs(z+18.6)));
      float w = win(vec2(fract(z/.51+.5)*.51-.255, y-.62), vec2(.125, .19), e)*row+win(vec2(fract(z/.51+.5)*.51-.255, y-3.25), vec2(.12, .17), e)*up; w *= side; alb = mix(alb, vec3(.03, .035, .045), w); lamp += w*step(.25, hash(vec2(floor(z/.51+.5), y > 2. ? 3. : 1.)))*.9;
      for (int i = 0; i < 4; i++) { float at = i == 0 ? -25.2 : i == 1 ? -12.4 : i == 2 ? 6. : 18.; vec2 q = vec2(z-at, y-.15); float f = win(q, vec2(.56, 1.05), e)-win(q, vec2(.50, .99), e); alb = mix(alb, vec3(.25), f*side*.7); }
      // the windows of the cockpit, high up in its forehead
      float c = win(vec2(z+30.7+(y-3.05)*-.55, y-3.02), vec2(.95, .34), e*1.4)*step(.12, abs(S.x)); alb = mix(alb, vec3(.02, .025, .035), c); }
    alb *= 1.-.10*(1.-smoothstep(.0, .02+e, abs(fract(z/3.2)-.5)*3.2-.0))*step(e, .5);
  } else if (k > 6.5) {
    gloss = 1.; float side = smoothstep(.40, .70, abs(S.x)), z = vAt.z, y = vAt.y;
    if (abs(vAt.x) < 1.6 && y > -1.2) { float w = win(vec2(fract(z/.82+.5)*.82-.41, y-.52), vec2(.10, .13), e)*step(-16.5, z)*step(z, 15.)*side; alb = mix(alb, vec3(.03, .035, .045), w); lamp += w*.9;
      float c = win(vec2(z+24.9-(y-.62)*1.35, y-.62), vec2(.85, .22), e*1.4); alb = mix(alb, vec3(.02, .025, .035), c); }
  } else if (k < 4.5) gloss = .7;
  vec3 R = reflect(-V, N); float fr = .05+.60*pow(1.-max(dot(N, V), 0.), 4.), l = max(dot(N, uSun), 0.);
  vec3 below = mix(vec3(.20, .15, .28), vec3(.52, .28, .24), toward(N)), above = mix(vec3(.13, .16, .34), vec3(.30, .28, .42), toward(N));
  vec3 c = alb*(mix(below, above, N.y*.5+.5)*1.15+vec3(1.75, .92, .44)*l); if (k < 1.5) c += alb*vec3(1.1, .55, .24)*max(dot(-N, uSun), 0.)*.65; // the light comes through the cloth
  c += gloss*(fr*mix(below, sky(normalize(vec3(R.x, max(R.y, .005), R.z))), smoothstep(-.12, .08, R.y))*.8+vec3(1.6, .85, .40)*pow(max(dot(R, uSun), 0.), 90.)*1.2);
  c += lamp*vec3(1., .66, .30)*.55; if (k > 5.5 && k < 6.5) c = mix(vec3(.02), vec3(1.6, .72, .30)*(1.+.6*smoothstep(.5, .1, fract(length(vAt.xy)))), uHeat);
  c = mix(c, c*vec3(1.04, .98, .92)+alb*vec3(.10, .07, .045), uIndoors);
  if (uInk > 0.) {
    // the drawing: dark lines where a part turns away or ends, and hatching in the shade
    float shade = 1.-dot(alb, vec3(.3, .6, .1)), rim = pow(1.-abs(dot(N, V)), 1.6), h = texture(uNoise, vPos.xy*3.7).a; vec3 pine = vec3(.60, .33, .155), burnt = vec3(.115, .042, .016);
    float line = clamp(.16+.55*shade+.75*rim+.30*(h-.5)+(k < 1.5 ? .30*step(.55, fract(vAt.z*7.)) : 0.), 0., 1.); c = mix(c, mix(pine, burnt, line)*(.55+.6*max(N.y, 0.)+.45*l), uInk);
  }
  o = vec4(out_(c), uShown);
}`;
export const ROPE_FS = `${COMMON}
in float vAlpha, vSide; uniform float uShown, uInk; out vec4 o; void main(){ o = vec4(toSrgb(mix(vec3(.10, .075, .07), vec3(.115, .042, .016), uInk)), vAlpha*(1.-smoothstep(.55, 1., abs(vSide)))*uShown*.9); }`;
/** A propeller going round too fast to be seen. */
export const BLUR_FS = `${COMMON}
in vec3 vAt; uniform float uShown, uTime; out vec4 o; void main(){ float r = length(vAt.xy)/1.32, a = atan(vAt.y, vAt.x); if (r > 1.) discard; o = vec4(vec3(.62, .46, .30), uShown*(.16+.14*pow(abs(cos(a+uTime*9.)), 6.))*smoothstep(1., .96, r)*smoothstep(.02, .2, r)); }`;

// ---------------------------------------------------------------- the table in the tower

/** Kinds: 0 a coaster's edge, 1 the table, 2 the window's frame, 3 the wall round it, 4 the room behind. */
export const TOWER_FS = `${AIR}
in vec3 vAt, vPos, vNor, vOwn; in vec4 vCol; uniform vec3 uFrom; uniform vec4 uDiscs[3]; uniform vec3 uGlass; out vec4 o;
void main(){
  vec3 V = normalize(uFrom-vPos), N = normalize(vNor), alb = vCol.rgb, c; float k = vCol.a;
  if (k > 3.5 && k < 4.5) {
    // warm lamps, far out of focus
    vec2 q = vec2(vPos.x, vPos.y); c = mix(vec3(.050, .030, .022), vec3(.16, .088, .050), smoothstep(-6., 14., q.y)); for (int i = 0; i < 5; i++) { vec2 p = vec2(-19.+float(i)*9.4, 11.5+1.2*sin(float(i)*2.3)); float r = length(q-p); c += vec3(1., .62, .30)*(.55*smoothstep(1.7, 1.45, r)+.16*exp(-r*r/20.)); }
    o = vec4(out_(c), 1.); return;
  }
  if (k > 4.5) { // the side windows, as one sees them from outside
    if (dot(N, V) < 0.) discard; vec2 q = vPos.zy; float bar = step(.6, abs(fract((q.x+9.3)/12.1+.03)-.03)*12.1)*step(.5, q.y)*step(q.y, 16.4); o = vec4(out_(mix(vec3(.05, .04, .045), mix(vec3(.20, .11, .06), vec3(.62, .37, .18), smoothstep(2., 13., q.y)), bar)), 1.); return;
  }
  if (k > 2.5) { // concrete, in the last of the sun, and the cloud it stands in
    float g = texture(uNoise, vPos.xy*vec2(.05, .02)+vPos.z*.03).b, m = texture(uNoise, vPos.xz*.012+uTime*.004).g; vec3 conc = vec3(.30, .27, .27)*(.8+.4*g)*(1.-.14*step(.94, fract(vPos.y/4.4)));
    c = conc*(mix(vec3(.30, .24, .36), vec3(.16, .18, .34), N.y*.5+.5)*1.1+vec3(1.45, .74, .36)*max(dot(N, uSun), 0.)); c = mix(c, haze(-V), .10+.32*smoothstep(60., 190., length(uFrom-vPos))); if (N.y < -.5) c = vec3(.10, .062, .040);
    o = vec4(out_(c), smoothstep(-37., -20., vPos.y+(m-.5)*22.)); return;
  }
  float s = 1., near = 0.; vec3 L = uSun;
  for (int i = 0; i < 3; i++) { vec4 d = uDiscs[i]; if (k < .5 || k > 1.5) continue; vec2 q = vPos.xz-d.xz; float r = length(q); near = max(near, exp(-pow(max(r-d.w, 0.)/.42, 1.3))); s *= 1.-.85*smoothstep(d.w+.10, d.w-.35, length(q+normalize(L.xz)*.55)); }
  { float r = length(vPos.xz-uGlass.xz); if (k > .5 && k < 1.5) near = max(near, .8*exp(-max(r-uGlass.y, 0.)/.35)); }
  float gloss = .04;
  if (k < .5) { float a = texture(uNoise, vec2(atan(vAt.y, vAt.x)*1.4, vAt.z*.8)).b*.6+texture(uNoise, vec2(atan(vAt.y, vAt.x)*4., vAt.z*2.)).a*.4; alb *= .62+.62*a; }
  else if (k < 1.5) {
    // dark walnut, oiled, its grain along the window
    float g = texture(uNoise, vec2(vPos.x*.018, vPos.z*.21)).b, h = texture(uNoise, vec2(vPos.x*.014, vPos.z*.40)).a*.6+texture(uNoise, vec2(vPos.x*.036, vPos.z*.93)).a*.4, w = texture(uNoise, vec2(vPos.x*.03+g*.05, vPos.z*.07)).g;
    alb = mix(vec3(.050, .026, .015), vec3(.175, .092, .048), smoothstep(.2, .85, g*.45+h*.30+w*.35)); alb *= 1.-.35*smoothstep(.56, .74, texture(uNoise, vec2(vPos.x*.008+.3, vPos.z*.28)).a); N = normalize(N+vec3(0., 0., (h-.5)*.05)); gloss = .85;
  } else if (k < 2.5) gloss = .25;
  vec3 R = reflect(-V, N); float fr = .045+.80*pow(1.-max(dot(N, V), 0.), 4.5), l = max(dot(N, L), 0.)*s;
  // only the window lets light in
  float open = smoothstep(-26., 6., -vPos.z+0.)*1.; vec3 amb = mix(vec3(.10, .070, .058), vec3(.36, .23, .20), k > 1.5 ? .5 : .75);
  c = alb*(amb*(1.-.72*near)+vec3(2.2, 1.15, .52)*l);
  c += gloss*fr*(1.-.75*near)*smoothstep(.10, -.45, R.z)*mix(vec3(.30, .17, .15), sky(normalize(vec3(R.x, max(R.y, .004), min(R.z, -.02)))), smoothstep(-.02, .04, R.y))*(.4+.6*s);
  c += gloss*fr*vec3(2.2, 1.1, .45)*pow(max(dot(R, L), 0.), 60.)*s*step(R.z, 0.); if (k > 1.5 && k < 2.5) c += vec3(.9, .45, .20)*pow(1.-max(dot(N, V), 0.), 3.)*.25;
  o = vec4(out_(c), 1.);
}`;

/** A coaster's face. `uAway`: how far the drawing has come off it, and `uCarry`: ripples where it came out of the wood. */
export const FACE_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP, uM, uIn; uniform float uR; out vec2 vQ; out vec3 vPos, vNor, vAlong;
void main(){ vQ = aXY*1.02; vec4 q = uIn*vec4(vQ*uR, 0., 1.); vPos = q.xyz; vNor = mat3(uIn)*vec3(0., 0., 1.); vAlong = mat3(uIn)*vec3(1., 0., 0.); gl_Position = uP*(uM*q); }`;
export const FACE_FS = `${AIR}
in vec2 vQ; in vec3 vPos, vNor, vAlong; uniform sampler2D uFace, uBare; uniform vec3 uFrom, uGlass; uniform float uAway; uniform vec4 uCast; out vec4 o; // uCast: the shadow of what hovers over it
void main(){
  float r = length(vQ), e = fwidth(r), a = clamp((1.-r)/e+.5, 0., 1.); if (a < .004) discard; vec2 uv = vec2(vQ.x, -vQ.y)*.5+.5;
  vec3 A = texture(uFace, uv).rgb, B = texture(uBare, uv).rgb, alb = mix(A, B, uAway), k = vec3(.3, .6, .1); float g = dot(alb, k);
  vec2 n = vec2(g-dot(mix(texture(uFace, uv+vec2(1.4/560., 0.)).rgb, B, uAway), k), dot(mix(texture(uFace, uv+vec2(0., 1.4/560.)).rgb, B, uAway), k)-g)*.7; if (uAway >= 1.) n = vec2(0.); n += vQ/max(r, .01)*smoothstep(.93, 1., r)*.55;
  vec3 N0 = normalize(vNor), T = normalize(vAlong), N = normalize(N0+T*n.x+cross(N0, T)*n.y), V = normalize(uFrom-vPos), R = reflect(-V, N);
  float s = 1.-.62*uCast.w*exp(-dot(vPos.xz-uCast.xz, vPos.xz-uCast.xz)/(uCast.y*uCast.y)), fr = .035+.30*pow(1.-max(dot(N, V), 0.), 5.);
  vec3 c = alb*(vec3(.80, .56, .44)*s+vec3(2.0, 1.05, .50)*max(dot(N, uSun), 0.)*s)+fr*sky(normalize(vec3(R.x, max(R.y, .01), min(R.z, -.01))))*.7;
  o = vec4(out_(c), a);
}`;

/** The glass and the water in it, which shows the window the other way round. Kinds: 0 glass, 1 water, 2 the water's surface. */
export const GLASS_FS = `${AIR}
in vec3 vAt, vPos, vNor, vOwn; in vec4 vCol; uniform vec3 uFrom, uGlass; uniform float uShake; out vec4 o;
vec3 room(vec3 p, vec3 d){
  vec3 b = mix(vec3(.13, .068, .038), mix(vec3(.10, .060, .038), vec3(.34, .20, .11), smoothstep(0., .5, d.y)), smoothstep(-.10, .10, d.y)); float t = p.y/max(-d.y, .002); vec3 q = p+d*t, wood = mix(vec3(.09, .047, .026), vec3(.19, .10, .066), smoothstep(6., -9., q.z)), deck; { vec3 g = uEye-uFrom+p; float far = (g.y-4.)/max(-d.y, .02); vec2 c = (g+d*far).xz; float a = textureLod(uNoise, (c+vec2(uTime*.5, uDrift))/260., 4.2).g, w = toward(d); deck = mix(mix(mix(vec3(.20, .16, .30), vec3(.40, .22, .26), w), mix(vec3(.66, .42, .44), vec3(1.05, .56, .32), w), smoothstep(.22, .74, a)*.8+.1), haze(d), exp(min(d.y, 0.)*9.)); }
  return mix(b, mix(mix(deck, wood, smoothstep(-10.5, -7.5, q.z)), sky(vec3(d.x, max(d.y, .003), min(d.z, -.02))), smoothstep(-.05, .05, d.y)), smoothstep(.12, -.35, d.z));
}
void main(){
  vec3 V = normalize(uFrom-vPos), N = normalize(vNor); float k = vCol.a; if (dot(N, V) < 0.) N = -N; float nv = max(dot(N, V), 0.), fr = .04+.96*pow(1.-nv, 5.); vec3 R = reflect(-V, N), c;
  if (k > 1.5) {
    float r = length(vPos.xz-uGlass.xz), w = sin(r*15.-uTime*13.)*uShake; N = normalize(vec3((vPos.xz-uGlass.xz)/max(r, .01)*w*.5, 1.).xzy); R = reflect(-V, N); fr = .04+.96*pow(1.-max(dot(N, V), 0.), 5.);
    c = mix(room(vPos, normalize(-V*vec3(1., .75, 1.)))*vec3(.86, .92, .92), sky(normalize(vec3(R.x, max(R.y, .01), min(R.z, -.02)))), fr*.9)+vec3(1., .8, .6)*.03; o = vec4(out_(c), .34+.5*clamp(fr*1.6+abs(w)*.9, 0., 1.)); return;
  }
  if (k > .5) {
    vec3 d = normalize(mix(-V, -N, .74)+vec3(0., -V.y*.26, 0.)); d.y = mix(-V.y, d.y, .5)*.92; d.xz += vec2(sin(vPos.y*9.-uTime*11.)*uShake*.07, 0.); c = room(vPos, normalize(d))*vec3(.92, .96, .95);
    float side = pow(1.-nv, 2.2); c *= .92-.62*side*(1.-side); c += fr*room(vPos, R)*.8+vec3(1.5, .8, .4)*pow(max(dot(R, uSun), 0.), 200.); o = vec4(out_(c), .30+.62*smoothstep(0., .45, side)); return;
  }
  // the wall of the glass: a bright and a dark line where one looks along it
  float edge = pow(1.-nv, 2.4); c = room(vPos, R)*fr*1.2+vec3(.96, .80, .66)*edge*.22+vec3(1.6, .9, .45)*pow(max(dot(R, uSun), 0.), 160.); float a = clamp(fr*.8+edge*.45, 0., .9);
  o = vec4(toSrgb(c/(1.+c*.3)), a); if (a < .004) discard;
}`;

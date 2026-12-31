// What the graphics chip runs for the dove plaque's page: the dove, feather by feather, in the light of a room and in a rising
// sun; its shadow on the wood; and the valley it flies over, with its river, its woods and the mist on them.
// In the room lengths are the plaque's inches; outside they are metres.

import { COMMON } from './kit-shaders';

const SKY = `${COMMON}
uniform sampler2D uNoise; uniform vec3 uEye, uSun; uniform float uTime, uVeil;
const vec3 SUN = vec3(1.55, .98, .55);
vec3 heaven(vec3 d){
  float e = max(d.y, 0.), m = max(dot(d, uSun), 0.), low = exp(-e*7.);
  vec3 c = mix(vec3(.30, .47, .72), vec3(.075, .165, .36), smoothstep(.05, .75, e)); c = mix(c, vec3(.86, .60, .42), low*(.45+.55*pow(m, 3.)));
  return c+SUN*(.14*pow(m, 6.)+.22*pow(m, 40.));
}
/** The air itself, a long way off: golden before the sun, blue away from it. */
vec3 haze(vec3 d){ float m = max(dot(normalize(vec3(d.x, .06, d.z)), uSun), 0.); return mix(vec3(.46, .55, .74), vec3(1.34, .97, .66), .10+.90*pow(m, 2.2)); }
vec3 out_(vec3 c){ c = c/(1.+max(c-.6, 0.)*.62); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
`;

// ---------------------------------------------------------------- the dove

/** The head turned about the neck, up or down (uHead). */
const NECK = `uniform float uHead; vec3 bend_(vec3 p, float c, float s){ vec2 q = p.xy-vec2(-.088, .016); return vec3(q.x*c-q.y*s-.088, q.x*s+q.y*c+.016, p.z); }`;
export const PLUME_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aP; layout(location=2) in vec4 aD; layout(location=3) in vec4 aN; // see bird.ts
uniform mat4 uP, uM, uW; out vec3 vPos, vNor; out vec4 vF; flat out vec2 vKind; ${NECK}
void main(){
  float k = floor(aN.w), bend = k > 1.5 ? (fract(aN.w)-.3)*.9 : -.07, v = aV.y, u = aV.x; vec3 X = normalize(cross(aD.xyz, aN.xyz));
  float w = k < 1.5 ? smoothstep(-.18, .40, v)*sqrt(max(1.-pow(max(v-.46, 0.)/.54, 2.3), 0.)) : smoothstep(-.12, .30, v)*sqrt(max(1.-pow(max(v-.80, 0.)/.20, 2.2), 0.));
  float s = u*w; vec3 p = aP.xyz+aD.xyz*aP.w*v+X*s*aD.w*.5+aN.xyz*(bend*aP.w*v*v-.16*s*s*aD.w), n = normalize(aN.xyz-aD.xyz*2.*bend*v+X*s*.42);
  float bow = uHead*smoothstep(-.072, -.112, aP.x), bc = cos(bow), bs = sin(bow); p = bend_(p, bc, bs); n = vec3(n.x*bc-n.y*bs, n.x*bs+n.y*bc, n.z);
  vPos = (uW*vec4(p, 1.)).xyz; vNor = mat3(uW)*n; vF = vec4(s, v, aP.w, aD.w); vKind = vec2(k, fract(aP.x*417.3+aP.z*733.1+aP.w*97.)); gl_Position = uP*(uM*vec4(vPos, 1.));
}`;
const BIRD = `${SKY}
uniform vec3 uSunCol, uUp, uDown; uniform float uDpr, uWood, uRaw; uniform vec2 uView; uniform mat3 uOnto; uniform sampler2D uFace; // still in the wood: its colour there, by where that lies on the screen
vec3 wood(){ vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 t = texture(uFace, (uOnto*vec3(px, 1.)).xy).rgb; return mix(toSrgb(t), t, uRaw); }
`;
export const PLUME_FS = `${BIRD}
in vec3 vPos, vNor; in vec4 vF; flat in vec2 vKind; out vec4 o;
void main(){
  vec3 V = normalize(uEye-vPos), N = normalize(vNor); if (dot(N, V) < 0.) N = -N; float k = vKind.x, u = vF.x, v = vF.y, own = vKind.y, px = fwidth(v)*vF.z;
  float shaft = k > 1.5 ? (1.-smoothstep(.02, .07, abs(u)))*smoothstep(1., .6, v) : 0., barb = sin((v*vF.z*1.0-abs(u)*vF.w*.42)*3600.)*exp(-px*5200.);
  vec3 alb = vec3(.90, .885, .855)*(k > 1.5 ? .93+.07*own : .96+.04*own)*(1.+barb*.035); alb = mix(alb, vec3(.70, .66, .60), shaft*.45); if (k > 1.5 && k < 2.5) alb *= mix(1., .90, smoothstep(.55, 1., v));
  float lie = k > 1.5 ? .50+.50*smoothstep(.0, .62, v) : .87+.13*smoothstep(.05, .75, v), edge = mix(1., k > 1.5 ? .84 : .93, smoothstep(.72, 1., abs(u)));       // what the feathers over it keep from it
  float nl = dot(N, uSun), thin = k > 1.5 ? smoothstep(.12, .85, v) : .12;
  vec3 c = alb*(mix(uDown, uUp, N.y*.5+.5)*lie*edge+uSunCol*(max(nl*.86+.14, 0.)*lie*edge+max(-nl, 0.)*thin*.72*vec3(1., .80, .56)));
  c += uSunCol*pow(1.-max(dot(N, V), 0.), 3.)*.22*max(dot(-V, uSun), 0.);
  o = vec4(mix(out_(c), wood(), uWood), 1.);
}`;
export const FLESH_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in float aKind;
uniform mat4 uP, uM, uW; out vec3 vPos, vNor, vRaw; flat out float vKind; ${NECK}
void main(){ vRaw = aPos; float bow = uHead*smoothstep(-.072, -.112, aPos.x), bc = cos(bow), bs = sin(bow); vPos = (uW*vec4(bend_(aPos, bc, bs), 1.)).xyz; vNor = mat3(uW)*vec3(aNor.x*bc-aNor.y*bs, aNor.x*bs+aNor.y*bc, aNor.z); vKind = aKind; gl_Position = uP*(uM*vec4(vPos, 1.)); }`;
export const FLESH_FS = `${BIRD}
in vec3 vPos, vNor, vRaw; flat in float vKind; out vec4 o;
void main(){
  vec3 V = normalize(uEye-vPos), N = normalize(vNor), alb = vec3(.86, .845, .815); if (dot(N, V) < 0.) N = -N; float gloss = 0.;
  if (vKind > .5 && vKind < 1.5) { alb = vec3(.016, .010, .008); gloss = 1.; }
  else if (vKind > 1.5 && vKind < 2.5) { alb = mix(vec3(.42, .30, .28), vec3(.72, .60, .55), smoothstep(-.150, -.147, vRaw.x)); gloss = .22; }
  else if (vKind > 2.5) { alb = vec3(.44, .12, .10)*(.8+.4*noise(vRaw.xy*1400.)); gloss = .1; }
  else { float e = length(vRaw.xy-vec2(-.1385, .0385)); alb *= .93+.10*noise(vec2(atan(vRaw.z, vRaw.y)*14., vRaw.x*420.)); alb = mix(vec3(.50, .40, .37), alb, smoothstep(.0038, .0056, e)); }
  float nl = dot(N, uSun); vec3 c = alb*(mix(uDown, uUp, N.y*.5+.5)+uSunCol*max(nl*.86+.14, 0.)), R = reflect(-V, N);
  c += gloss*(uSunCol*pow(max(dot(R, uSun), 0.), 60.)*2.+uUp*smoothstep(.3, .9, R.y)*.6);
  o = vec4(mix(out_(c), wood(), uWood), 1.);
}`;

/** Its shadow: first only where it is, seen from the light; then, soft, on the wood. */
export const CAST_FS = `out vec4 o; void main(){ o = vec4(1.); }`;
export const SHADE_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP, uM; uniform vec2 uHalf; out vec2 vL;
void main(){ vL = aXY*uHalf; gl_Position = uP*(uM*vec4(vL, .004, 1.)); }`;
export const SHADE_FS = `
in vec2 vL; uniform sampler2D uCast; uniform vec4 uFrame; uniform float uSoft, uMuch; out vec4 o;
void main(){ vec2 q = (vL-uFrame.xy)/uFrame.zw*.5+.5; float a = 0., r = exp2(uSoft)/256.; for (int i = 0; i < 8; i++) { float t = float(i)*.7854; a += textureLod(uCast, q+vec2(cos(t), sin(t))*r*.7, uSoft).r; } a = a/8.*.75+textureLod(uCast, q, uSoft).r*.25; o = vec4(vec3(1.)-vec3(.52, .58, .64)*a*uMuch, 1.); }`;
/** The wood without its dove, over the photograph, whose colours it has. */
export const PLATE_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP, uM; uniform vec2 uHalf; out vec2 vUv;
void main(){ vUv = aXY*vec2(.5, -.5)+.5; gl_Position = uP*(uM*vec4(aXY*uHalf, 0., 1.)); }`;
export const PLATE_FS = `${COMMON}
in vec2 vUv; uniform sampler2D uBare; uniform float uMuch; out vec4 o;
void main(){ vec2 q = (vUv-vec2(.505, .632))/vec2(.31, .225); o = vec4(toSrgb(texture(uBare, vUv).rgb), uMuch*smoothstep(1.12, .92, max(abs(q.x), abs(q.y)))); }`;

// ---------------------------------------------------------------- outside

export const SKY_FS = `${SKY}
uniform vec2 uView; uniform float uDpr; uniform vec3 uCam; uniform mat3 uTurn; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 d = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)), c = heaven(d); float e = max(d.y, 0.);
  c = mix(haze(d), c, smoothstep(-.01, .13, d.y)); c += SUN*(.9*pow(max(dot(d, uSun), 0.), 700.)+.25*pow(max(dot(d, uSun), 0.), 60.)); c += SUN*7.*smoothstep(.99972, .99988, dot(d, uSun));
  vec2 q = d.xz/(e+.16), l = normalize(uSun.xz)*.10; float t = uTime*.006, n = texture(uNoise, q*vec2(.13, .21)+t).r*.6+texture(uNoise, q*.47-t).g*.3+texture(uNoise, q*1.3).b*.1, n2 = texture(uNoise, (q-l)*vec2(.13, .21)+t).r*.6+texture(uNoise, (q-l)*.47-t).g*.4;
  float w = smoothstep(.50, .78, n)*smoothstep(.0, .12, e), m = pow(max(dot(d, uSun), 0.), 4.); c = mix(c, mix(vec3(.62, .60, .66), vec3(1.5, 1.02, .66), clamp(.25+m*.8+(n-n2)*3., 0., 1.)), w*.72);
  o = vec4(out_(c), 1.);
}`;
const FARM = `
float bed(float x){ float t = x*.0026179938; return 170.*sin(t+.4)+74.*sin(2.*t+1.9)+22.*sin(5.*t); }
float bank(vec2 p){ float t = p.x*.0026179938, s = .0026179938*(170.*cos(t+.4)+148.*cos(2.*t+1.9)+110.*cos(5.*t)); return (p.y-bed(p.x))/sqrt(1.+s*s); }
`;
export const LAND_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; uniform mat4 uP, uM; uniform vec3 uShift; out vec3 vPos, vNor, vRaw; out vec4 vCol;
void main(){ vRaw = aPos; vPos = aPos+uShift; vNor = aNor; vCol = aCol; gl_Position = uP*(uM*vec4(vPos, 1.)); }`;
export const TREE_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aMany; uniform mat4 uP, uM; uniform vec3 uShift; out vec3 vPos, vNor, vRaw; out vec4 vCol;
void main(){ float own = fract(aMany.x*.137+aMany.z*.317); vec3 p = aPos*aMany.w*vec3(.8+.5*own, .8+.6*fract(own*7.), .8+.5*fract(own*3.)); vRaw = vec3(aPos.xz*3.+own*40., aPos.y); vPos = aMany.xyz+p+uShift; vNor = normalize(aPos-vec3(0., .16, 0.)); vCol = vec4(aCol.rgb*mix(vec3(.70, .85, .85), vec3(1.45, 1.15, .8), own), aCol.a); gl_Position = uP*(uM*vec4(vPos, 1.)); }`;
export const LAND_FS = `${SKY}${FARM}
in vec3 vPos, vNor, vRaw; in vec4 vCol; uniform vec3 uShift; out vec4 o;
void main(){
  vec3 N = normalize(vNor), d = vPos-uEye, alb = vCol.rgb; float far = length(d), k = floor(vCol.a+.5), wet = 0.; d /= far;
  if (k == 1.) {
    vec2 p = vRaw.xz; float b = bank(p), a = texture(uNoise, p/800.).r, c = texture(uNoise, p/240.).b, e = texture(uNoise, p/60.).a, w = 23.+6.*sin(p.x*.0104719755+1.); 
    // fields by the river, each its own green or gold, with a hedge round it; grass on the hills, woods where trees stand
    vec2 g = vec2(p.x/150., b/95.); vec2 id = floor(g); float h = hash(id+3.); vec2 f = abs(fract(g)-.5); float hedge = smoothstep(.478, .488, max(f.x, f.y)); float flat_ = smoothstep(.985, .998, N.y)*smoothstep(330., 240., abs(b));
    vec3 field = mix(vec3(.105, .185, .040), vec3(.47, .34, .095), smoothstep(.45, .95, h)); field = mix(field, vec3(.070, .150, .032), step(.8, fract(h*7.))); field *= .86+.18*sin((h > .5 ? p.x : p.y)*2.2)*exp(-far*.006)+.25*(c-.5);
    alb = mix(vec3(.105, .135, .042), vec3(.21, .185, .070), smoothstep(.4, .75, a*.6+c*.4)); alb = mix(alb, field, flat_); alb = mix(alb, vec3(.035, .055, .022), hedge*flat_*.8); alb *= .72+.56*e;
    float wood_ = smoothstep(.50, .58, texture(uNoise, p/600.+.37).g+smoothstep(.99, .90, N.y)*.12-flat_*.25); alb = mix(alb, vec3(.040, .060, .024)*(.5+1.1*e), wood_);
    alb = mix(alb, vec3(.33, .27, .17), smoothstep(w+7., w+1., abs(b))*.7); wet = smoothstep(w+.8, w-.8, abs(b));
  } else if (k == 2.) { float e = texture(uNoise, vRaw.xy*.21).b; alb *= .45+1.1*e; float t = texture(uNoise, vRaw.xz*.3).a; if (dot(N, -d) < t*.62-.06) discard; N = normalize(N+vec3(e-.5, 0., t-.5)*.9); alb *= .45+.7*smoothstep(-.3, .7, vRaw.z); }
  float nl = max(dot(N, uSun), 0.); vec3 c = alb*(SUN*nl*2.1+mix(vec3(.20, .18, .13), vec3(.24, .31, .42), N.y*.5+.5)+SUN*.14);
  if (wet > 0.) { vec2 q = texture(uNoise, vRaw.xz/26.+uTime*.012).ba-.5; vec3 r = reflect(d, normalize(vec3(q.x*.05, 1., q.y*.05))); float f = .20+.80*pow(1.-max(-d.y, 0.), 3.); vec3 w = mix(vec3(.050, .080, .085), heaven(vec3(r.x, abs(r.y), r.z)), f)+SUN*pow(max(dot(r, uSun), 0.), 120.)*1.6; c = mix(c, w, wet); }
  // the haze the sun stands in, thicker in the valley
  float thick = exp(-max(vPos.y-uShift.y, 0.)/70.); c = mix(c, haze(d), 1.-exp(-far*(.00017+.00034*thick)));
  o = vec4(out_(c), 1.);
}`;
/** Mist lying over the river, in sheets one above the other. */
export const MIST_FS = `${SKY}${FARM}
in vec3 vPos, vNor, vRaw; in vec4 vCol; out vec4 o;
void main(){
  float h = vCol.r, b = abs(bank(vRaw.xz)); vec2 p = vRaw.xz; float n = texture(uNoise, p/400.+uTime*.0010+h*.31).r*.55+texture(uNoise, p/150.-uTime*.0014+h*.17).g*.30+texture(uNoise, p/50.+uTime*.003).b*.15, far = length(vPos-uEye);
  float a = smoothstep(.46+.10*h, .74, n+.10*smoothstep(120., 0., b))*smoothstep(95., 12., b)*.32*smoothstep(20., 90., far); vec3 d = normalize(vPos-uEye);
  vec3 c = mix(vec3(.74, .70, .72), vec3(1.25, .92, .64), .35+.65*pow(max(dot(d, uSun), 0.), 2.)); c = mix(c, haze(d), 1.-exp(-far*.00045)); o = vec4(out_(c), a);
}`;
export const SWIFT_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aMany; uniform mat4 uP, uM; uniform float uTime; out vec3 vPos, vNor;
void main(){
  vec3 p = aPos; float own = aMany.w, t = uTime*(1.+.2*own)+own*40., beat = sin(t*19.)*smoothstep(-.35, .3, sin(t*1.3+own*5.)); p.y += abs(p.z)*beat*.95; 
  float a = .55*sin(t*.9+own*9.), c = cos(a), s = sin(a); vec3 m = aMany.xyz+vec3(.55*sin(t*.53+own*7.), .30*sin(t*.71+own*3.), .55*cos(t*.43+own*11.)); p.yz = mat2(c, s, -s, c)*p.yz;
  vNor = normalize(vec3(0., c, s)); vPos = m+p; gl_Position = uP*(uM*vec4(vPos, 1.));
}`;
export const SWIFT_FS = `${SKY}
in vec3 vPos, vNor; out vec4 o; void main(){ vec3 V = normalize(uEye-vPos), N = normalize(vNor); if (dot(N, V) < 0.) N = -N; vec3 c = vec3(.030, .036, .060)*(vec3(.5, .6, .8)+SUN*max(dot(N, uSun), 0.)*2.)+SUN*.05*pow(1.-max(dot(N, V), 0.), 2.); o = vec4(out_(c), 1.); }`;
/** A cloud taking everything in: `uMuch` from 0 to 1, in the colour of the wall it becomes. */
export const VEIL_FS = `${SKY}
uniform vec2 uView; uniform float uDpr, uMuch; uniform vec3 uCol; out vec4 o;
void main(){ vec2 p = gl_FragCoord.xy/uDpr/uView.y; float n = texture(uNoise, p*.42+uTime*vec2(.05, .02)).r*.62+texture(uNoise, p*1.1+uTime*vec2(.10, -.03)).g*.38, a = smoothstep(1.-uMuch*1.45, 1.45-uMuch*1.45, n); o = vec4(toSrgb(uCol*mix(.86, 1.06, n*uMuch+(1.-uMuch)*.6))+(hash(gl_FragCoord.xy)-.5)/255., a); }`;

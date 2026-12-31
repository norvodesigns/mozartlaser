// What the graphics chip runs for the cross plaque's page: a wet night and the morning after it, the old timber, the vine with its
// leaves and its rose, rain, and the light that comes round the cross. Lengths are the plaque's inches; y is up.

import { COMMON } from './kit-shaders';

const AIR = `${COMMON}
uniform sampler2D uNoise; uniform vec3 uEye, uSun; uniform float uTime, uDay, uWet, uSoft;
const vec3 SUN = vec3(1.75, 1.02, .52);
/** What is seen that way: clouds driving over a wet night, or the morning with its sun. */
vec3 air(vec3 d){
  float e = d.y, m = max(dot(d, uSun), 0.); vec2 q = d.xz/(abs(e)+.30);
  float c = texture(uNoise, q*.16+uTime*vec2(.006, .002)).r*.6+texture(uNoise, q*.42+uTime*vec2(.010, .0)).g*.4;
  vec3 n = mix(vec3(.068, .092, .138), vec3(.018, .027, .050), smoothstep(-.02, .62, e))*(.55+.95*smoothstep(.30, .80, c));
  if (uDay <= 0.) return n;
  vec3 z = mix(vec3(.88, .60, .44), vec3(.235, .35, .57), smoothstep(-.03, .42, e)); z = mix(z, vec3(1.05, .64, .42), .55*smoothstep(.52, .80, c)*smoothstep(.0, .10, e)*smoothstep(.7, .2, e));
  z = z*.80+SUN*(.05*pow(m, 6.)+.16*pow(m, 60.)+.34*pow(m, 700.)+.8*pow(m, 6000.));
  return mix(n, z, uDay);
}
/** The light from all round on a face looking that way. */
vec3 around(vec3 n){ return mix(mix(vec3(.018, .022, .030), vec3(.125, .160, .225), n.y*.5+.5), mix(vec3(.20, .16, .11), vec3(.36, .44, .60), n.y*.5+.5)+vec3(.13, .10, .08), uDay); }
vec3 sunlight(){ return SUN*uDay*1.25; }
vec3 out_(vec3 c){ c = c/(1.+max(c-.55, 0.)*.66); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
/** Drops standing on something: the way a drop's skin faces at this place, and how much there is a drop (or its shadow, below 0). */
vec4 drops(vec2 p, float many){
  vec4 r = vec4(0.); for (int k = 0; k < 2; k++) { vec2 g = p*(k > 0 ? 2.3 : 1.)+float(k)*17.3, i = floor(g), f = fract(g)-.5; float h = hash(i+.7); if (h > many) continue;
    vec2 at = (vec2(hash(i+3.1), hash(i+9.7))-.5)*.44; float s = .13+.17*fract(h*37.); vec2 d = (f-at)/s; float l = dot(d, d); if (l < 1.) r = vec4(d, sqrt(1.-l), smoothstep(1., .82, l)); else if (r.w <= 0.) r.w = min(r.w, -smoothstep(2.1, 1., dot(d+vec2(0., .35), d+vec2(0., .35)))); }
  return r;
}
/** The drop's own light over what it stands on: dark towards the light, bright away from it, and one hard glint. */
vec3 beads(vec3 c, vec4 b, vec3 light){
  if (b.w < 0.) return c*(1.+.42*b.w); if (b.w == 0.) return c; vec3 k = c*(.62+.95*smoothstep(-.5, .95, dot(b.xy, vec2(.32, -.80))))+light*.10*smoothstep(.2, 1., -b.y*b.z*1.6);
  k += light*(1.5*smoothstep(.945, .985, dot(b.xyz, normalize(vec3(-.36, .52, .78))))+.35*smoothstep(.80, 1., length(b.xy))*smoothstep(.1, .9, b.y)); return mix(c, k, b.w);
}
`;

export const AIR_FS = `${AIR}
uniform vec2 uView; uniform float uDpr; uniform vec3 uCam; uniform mat3 uTurn; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 d = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)), c = air(d);
  float a = atan(d.x, -d.z), t = texture(uNoise, vec2(a*.9, .31)).g, t2 = texture(uNoise, vec2(a*3.1, .7)).b, m = max(dot(d, uSun), 0.), e = d.y;
  c += SUN*6.*uDay*smoothstep(mix(.99965, .9988, uSoft), mix(.99985, .9999, uSoft), dot(d, uSun))*(1.-.6*uSoft);
  // two rows of trees a long way off, and a meadow before them, all of it soft
  float far = .020+.035*t+.006*t2, near = -.012+.030*texture(uNoise, vec2(a*.6, .77)).r+.010*t2, w = mix(.0022, .016, uSoft);
  vec3 mist = mix(vec3(.036, .048, .070), mix(vec3(.60, .47, .43), vec3(1.45, .92, .56), pow(m, 3.)), uDay);
  c = mix(c, mix(vec3(.018, .025, .036), vec3(.20, .19, .21), uDay)*.45+mist*.55, smoothstep(far+w, far-w, e)); c = mix(c, mix(vec3(.010, .015, .020), vec3(.085, .095, .060), uDay)*.72+mist*.28, smoothstep(near+w, near-w, e));
  float g = max(-e-.018, 0.); vec3 field = mix(vec3(.010, .015, .015), mix(vec3(.17, .185, .060), vec3(.080, .105, .032), smoothstep(.0, .5, g)), uDay)*(.75+.5*texture(uNoise, vec2(d.x, d.z)/(g+.05)*.6).b);
  c = mix(c, field+mist*.75*exp(-g*9.), smoothstep(.0, w*2.+.01, -e-.018));
  // the wet grass, out of focus, where the sun catches it
  if (uDay*uSoft > .02 && e < -.02) for (int k = 0; k < 2; k++) { vec2 p = vec2(a, e)*(k > 0 ? 19. : 11.)+float(k)*7.7, i = floor(p), f = fract(p)-.5-(vec2(hash(i+1.3), hash(i+5.9))-.5)*.5; float h = hash(i+.4), r = (.20+.16*fract(h*9.))*(.4+.6*uSoft); if (h > .52) c += SUN*uDay*uSoft*smoothstep(r, r*.82, length(f))*(.10+.10*smoothstep(r*.4, r, length(f)))*(.55+.45*sin(uTime*(.6+h)+h*40.))*smoothstep(.02, .10, -e)*(.25+.9*pow(m, 2.)); }
  o = vec4(out_(c), 1.);
}`;

// ---------------------------------------------------------------- the timber

export const TIMBER_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec3 aW; uniform mat4 uP, uM; out vec3 vPos, vNor, vW;
void main(){ vPos = aPos; vNor = aNor; vW = aW; gl_Position = uP*(uM*vec4(aPos, 1.)); }`;
export const TIMBER_FS = `${AIR}
uniform float uShade; in vec3 vPos, vNor, vW; out vec4 o;
/** How high the grain stands: rounded ridges, and cracks between them that run a long way. */
vec2 grain(vec2 w, float own){
  float bend = (texture(uNoise, vec2(w.x*.030+own*.37, w.y*.10+own*.21)).r-.5)*.40, c = w.y+bend, a = texture(uNoise, vec2(w.x*.030+own*.5, c*2.1)).b, b = texture(uNoise, vec2(w.x*.055+own*.8, c*2.9)).a, f = texture(uNoise, vec2(w.x*.20+own, c*7.)).a;
  float run = texture(uNoise, vec2(w.x*.09+own*.3, c*.9)).g, crack = smoothstep(.40, .25, a)*smoothstep(.34, .60, run), hair = smoothstep(.36, .22, b)*smoothstep(.62, .40, run)*.6; return vec2(a*.35+b*.40+f*.25-crack*.75-hair*.4, max(crack, hair));
}
void main(){
  vec3 N = normalize(vNor), V = normalize(uEye-vPos), alb; float own = mod(vW.z, 10.)+.35, up = 1., crack = 0., f = .5;
  if (vW.z < 9.) {
    vec2 w = vec2(vW.x, vW.y); float e = .007; vec2 g = grain(w, own), g2 = grain(w+vec2(0., e), own), g3 = grain(w+vec2(e*3., 0.), own); vec3 A = own > 1. ? vec3(1., 0., 0.) : vec3(0., 1., 0.), C = normalize(cross(N, A)); if (own > 1.) C = -C;
    crack = g.y; f = g.x; N = normalize(N-(C*(g2.x-g.x)*.80+A*(g3.x-g.x)*.12)); float tone = texture(uNoise, vec2(w.x*.05+own, w.y*.4)).g;
    alb = mix(vec3(.17, .125, .092), vec3(.40, .345, .285), smoothstep(-.1, .75, g.x)*.75+.25*tone); alb = mix(alb, vec3(.30, .19, .11), .35*smoothstep(.55, .8, tone)); alb *= (1.-.90*crack)*(.74+.52*texture(uNoise, vec2(w.x*.35+own, w.y*13.)).a);
  } else { float r = length(vW.xy-vec2(.09, .05)); alb = vec3(.26, .19, .13)*(.65+.5*texture(uNoise, vec2(r*1.9, .3)).a)*(1.-.5*smoothstep(.45, .35, texture(uNoise, vW.xy*.9).b)); }
  // the crossing: what one timber keeps from the other, and what the leaves keep from both
  float x = abs(vPos.x+.065), y = abs(vPos.y-1.25), near = length((vPos.xy-vec2(0., 1.12))/vec2(.62, .56)); up *= mix(1., .45, uShade*smoothstep(1.25, .45, near)*smoothstep(.5, .9, N.z+.5));
  alb *= mix(1., .50, uWet); float nl = max(dot(N, uSun), 0.); vec3 c = alb*(around(N)*up*(1.-.5*crack)+sunlight()*(nl+.05));
  vec3 R = reflect(-V, N); float F = .035+.70*pow(1.-max(dot(N, V), 0.), 4.); c += (air(normalize(R))*F*(1.-crack)+sunlight()*pow(max(dot(R, uSun), 0.), 90.)*.6)*(.18+.82*uWet)*up;
  c += sunlight()*pow(1.-max(dot(N, V), 0.), 4.)*pow(max(dot(-V, uSun), 0.), 3.)*.35;
  o = vec4(out_(c), 1.);
}`;

// ---------------------------------------------------------------- the vine and its leaves

export const VINE_VS = `
layout(location=0) in vec4 aC; layout(location=1) in vec4 aN; uniform mat4 uP, uM; out vec3 vPos, vNor; out vec2 vT;
void main(){ vPos = aC.xyz+aN.xyz*aN.w; vNor = aN.xyz; vT = vec2(aC.w, aN.w); gl_Position = uP*(uM*vec4(vPos, 1.)); }`;
export const VINE_FS = `${AIR}
in vec3 vPos, vNor; in vec2 vT; out vec4 o;
void main(){
  vec3 N = normalize(vNor), V = normalize(uEye-vPos); float a = texture(uNoise, vPos.xy*.8).b, thorn = step(1.5, vT.x);
  vec3 alb = mix(vec3(.105, .125, .040), vec3(.20, .095, .050), smoothstep(.35, .75, a)*.8+.2*smoothstep(.5, .0, vT.x)); alb = mix(alb, mix(vec3(.17, .060, .040), vec3(.32, .13, .075), smoothstep(.04, .07, vT.y)), thorn);
  float nl = dot(N, uSun); vec3 c = alb*(around(N)+sunlight()*(max(nl, 0.)+.10)), R = reflect(-V, N); c += air(R)*(.05+.8*pow(1.-max(dot(N, V), 0.), 4.))*(.35+.65*uWet)*.8; c += sunlight()*pow(1.-max(dot(N, V), 0.), 3.)*pow(max(dot(-V, uSun), 0.), 3.)*mix(.5, .10, thorn);
  o = vec4(out_(c), 1.);
}`;
export const LEAF_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aP; layout(location=2) in vec4 aD; layout(location=3) in vec4 aN; // see rose-build.ts
uniform mat4 uP, uM; uniform float uLeaf, uTime; out vec3 vPos, vNor; out vec2 vUv; flat out vec2 vWho;
void main(){
  float g = smoothstep(aN.w-.10, aN.w+.42, uLeaf), v = aV.y, u = aV.x, own = fract(aP.x*31.7+aP.y*17.3), k = pow(v, .78), w = sin(3.1416*k)*(1.-.22*k)*aD.w*.5*mix(.35, 1., g), len = aP.w*g;
  vec3 D = normalize(aD.xyz), N = normalize(aN.xyz), S = normalize(cross(D, N)); N = cross(S, D); float fold = mix(1.25, .42+.2*own, g), nod = (.16+.16*own)*len+.012*sin(uTime*1.3+own*40.)*len;
  vec3 p = aP.xyz+D*len*v+S*u*w*cos(fold)+N*(abs(u)*w*sin(fold)-nod*v*v*1.6+.03*w*sin(v*17.+own*9.)*abs(u));
  vNor = normalize(N*cos(fold)-S*sign(u)*sin(fold)*step(.01, abs(u))+D*nod*2.2*v/max(len, .001)*.8); vPos = p; vUv = vec2(u, v); vWho = vec2(own, g); gl_Position = uP*(uM*vec4(p, 1.));
}`;
export const LEAF_FS = `${AIR}
in vec3 vPos, vNor; in vec2 vUv; flat in vec2 vWho; out vec4 o;
void main(){
  if (vWho.y < .02) discard; float u = abs(vUv.x), v = vUv.y, saw = fract(v*12.+u*.5); if (u > 1.-.20*saw*smoothstep(.02, .2, v)) discard;
  vec3 V = normalize(uEye-vPos), N = normalize(vNor); float back = step(dot(N, V), 0.); if (back > .5) N = -N;
  float t = fract(v*6.5-u*1.5), vein = smoothstep(.10, .0, abs(t-.5))*smoothstep(1., .5, u)+smoothstep(.07, .0, u)*1.3, puff = sin(t*6.2832)*.10*(1.-u); N = normalize(N+vec3(0., puff, 0.));
  vec3 alb = mix(vec3(.032, .078, .022), vec3(.060, .115, .030), vWho.x); alb = mix(alb, vec3(.17, .055, .035), smoothstep(.72, 1., u)*.55+.35*(1.-vWho.y)); alb = mix(alb, alb*1.5+vec3(.02, .03, .008), clamp(vein, 0., 1.)*.6); alb = mix(alb, vec3(.105, .135, .070), back*.6);
  float nl = dot(N, uSun); vec3 c = alb*(around(N)+sunlight()*max(nl, 0.)), R = reflect(-V, N); c += sunlight()*vec3(.20, .40, .045)*max(-nl, 0.)*(.34-.20*clamp(vein, 0., 1.))*(.6+.4*vWho.x);
  c += air(R)*(.04+.6*pow(1.-max(dot(N, V), 0.), 4.))*(1.-back)*(.35+.65*uWet); vec4 b = drops(vUv*vec2(1.6, 3.6)+vWho.x*31., .42*uWet*vWho.y); c = beads(c, b, air(vec3(-.3, .8, .4))+sunlight()*.30);
  o = vec4(out_(c), 1.);
}`;

// ---------------------------------------------------------------- the rose

export const PETAL_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aP; layout(location=2) in vec4 aQ; // see rose-build.ts
uniform mat4 uP, uM, uRose; uniform float uOpen; out vec3 vPos, vNor; out vec2 vUv; flat out vec3 vWho;
float sepal, own, o;
vec3 petal(vec2 q){
  float u = q.x, v = q.y, t = aQ.z, a = mix(aQ.x, aQ.y, o), r = aP.y*mix(.70, 1., o), h = 0., s = v/8.*aP.z;
  for (int i = 0; i < 8; i++) { float k = (float(i)+.5)/8.*v, l = a*smoothstep(-.18, .50, k)+mix(.62, .30, o)*(1.-k*2.15)*(1.-sepal*.6*o)+o*t*1.55*k*k*k*k*(1.-sepal); r += sin(l)*s; h += cos(l)*s; }
  float w = sepal > .5 ? aP.w*(1.-v)*(1.+.5*sin(v*9.)) : aP.w*(.28+.72*smoothstep(0., .50, v))*sqrt(max(1.-pow(max(v-.46, 0.)/.54, 2.4), 0.)), R = mix(max(r, .09)+.035, mix(.20, .82, t), o*(1.-sepal*.8)), b = clamp(u*w/R, -2.7, 2.7);
  float out_ = r-R+R*cos(b)+o*t*.20*pow(abs(u), 3.)*v*(1.-sepal); float c = cos(aP.x), d = sin(aP.x), side = R*sin(b); h += (.030*o*sin(u*4.2+own*21.)+.035*(1.-u*u))*v*v*v*(1.-sepal);
  return vec3(c*out_-d*side, h-.10, d*out_+c*side);
}
void main(){
  sepal = step(1.5, aQ.w); own = fract(aQ.w); o = clamp(uOpen*1.75-(1.-aQ.z)*.75, 0., 1.); o = o*o*(3.-2.*o); if (sepal > .5) o = smoothstep(.0, .5, uOpen);
  vec3 p = petal(aV), x = petal(aV+vec2(.05, 0.))-petal(aV-vec2(.05, 0.)), y = petal(vec2(aV.x*.98, min(aV.y+.03, 1.)))-petal(vec2(aV.x*.98, max(aV.y-.03, 0.))), n = cross(y, x);
  vPos = (uRose*vec4(p, 1.)).xyz; vNor = mat3(uRose)*(dot(n, n) > 1e-12 ? normalize(n) : vec3(0., 1., 0.)); vUv = aV; vWho = vec3(aQ.z, own, sepal); gl_Position = uP*(uM*vec4(vPos, 1.));
}`;
export const PETAL_FS = `${AIR}
uniform float uOpen; uniform vec3 uWay; in vec3 vPos, vNor; in vec2 vUv; flat in vec3 vWho; out vec4 o;
void main(){
  vec3 V = normalize(uEye-vPos), N = normalize(vNor); float inside = dot(N, V) < 0. ? 1. : 0.; if (inside > .5) N = -N; float t = vWho.x, v = vUv.y, u = vUv.x, nv = max(dot(N, V), 0.);
  if (vWho.z > .5) { vec3 a = mix(vec3(.050, .095, .028), vec3(.13, .10, .045), smoothstep(.5, 1., v)); float l = dot(N, uSun); vec3 c = a*(around(N)+sunlight()*(max(l, 0.)+.05))+sunlight()*vec3(.22, .34, .05)*max(-l, 0.)*.3+air(reflect(-V, N))*(.04+.5*pow(1.-nv, 4.))*uWet*.7; o = vec4(out_(c), 1.); return; }
  float ribs = texture(uNoise, vec2(u*1.1+vWho.y*7., v*.10+vWho.y*3.)).a, edge = smoothstep(.80, 1., max(v, abs(u)*v));
  vec3 alb = mix(vec3(.085, .0010, .008), vec3(.36, .007, .020), smoothstep(.02, .85, v)*(.72+.28*ribs)); alb = mix(alb, vec3(.60, .035, .050), edge*.55); alb = mix(alb, alb*vec3(.82, .9, 1.1), 1.-inside);
  // deep between the petals it is dark; the bud keeps light only from its foot
  float deep = mix(1., smoothstep(.10, 1.02, v+.10*t), .25+.75*uOpen)*mix(1., .50+.50*t, uOpen); float nl = dot(N, uSun), thin = smoothstep(.10, .95, v)*mix(.30, 1., t)*(.75+.25*ribs);
  vec3 c = alb*(around(N)*1.25*deep+sunlight()*(max(nl, 0.)*deep*.9+.04)); deep *= .55+.45*deep; c += sunlight()*mix(vec3(.62, .010, .016), vec3(.95, .10, .050), edge)*max(-nl, 0.)*thin*.30*mix(.25, 1., deep);
  c += (around(N)*.55+sunlight()*.05)*vec3(1., .30, .34)*pow(1.-nv, 2.6)*deep*mix(.25, 1., t); vec3 R = reflect(-V, N); c += air(R)*(.018+.30*pow(1.-nv, 5.))*uWet*deep;
  vec4 b = drops(vec2(u*1.7, v*2.7)+vWho.y*53., .30*uWet*smoothstep(.12, .4, v)); c = beads(c, b, (air(vec3(-.3, .8, .4))+sunlight()*.34)*deep);
  o = vec4(out_(c), 1.);
}`;

// ---------------------------------------------------------------- rain, and the light round the cross

export const RAIN_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aR; uniform mat4 uP, uM; uniform float uTime, uThin; uniform vec3 uEye; out vec2 vV; out float vDim;
void main(){
  vec3 box = vec3(7.5, 9., 7.), p = fract(aR.xyz+vec3(uTime*.35, -uTime*(4.4+1.4*aR.w), 0.)); p.x = fract(aR.x+p.y*-.10); p = (p-.5)*box+vec3(0., .9, -.6); float len = .34+.34*aR.w; vec3 way = normalize(vec3(-.075, 1., 0.)), q = p+way*aV.y*len, to = uEye-q; float far = length(to);
  q += normalize(cross(way, to))*aV.x*max(.0045, far*uThin); vV = aV; vDim = smoothstep(.5, 3., far)*(.35+.65*aR.w)*min(1., .0045/(far*uThin)+.35); gl_Position = uP*(uM*vec4(q, 1.));
}`;
export const RAIN_FS = `${COMMON}
uniform float uMuch; uniform vec3 uCol; in vec2 vV; in float vDim; out vec4 o; void main(){ o = vec4(toSrgb(uCol), uMuch*vDim*(1.-vV.x*vV.x)*smoothstep(0., .25, vV.y)*smoothstep(1., .5, vV.y)); }`;
/** What stands in the light's way, in white. */
export const BLOCK_FS = `out vec4 o; void main(){ o = vec4(1.); }`;
/** The light that gets past it, drawn out away from the sun. */
export const RAYS_FS = `${COMMON}
uniform sampler2D uBlock, uNoise; uniform vec2 uAt, uShape; uniform float uTime; out vec4 o;
void main(){
  vec2 p = gl_FragCoord.xy/uShape, d = (uAt-p)*vec2(.92)/22., q = p+d*hash(gl_FragCoord.xy+3.); float l = 0., k = 1., w = 0.;
  for (int i = 0; i < 22; i++) { vec2 r = (q-uAt)*vec2(uShape.x/uShape.y, 1.); l += (1.-texture(uBlock, q).r)*exp(-dot(r, r)*7.)*k; w += k; k *= .955; q += d; }
  o = vec4(vec3(l/w), 1.);
}`;
export const SHINE_FS = `${COMMON}
uniform sampler2D uRays; uniform vec2 uView; uniform float uDpr, uMuch; uniform vec3 uCol; out vec4 o;
void main(){ vec2 p = gl_FragCoord.xy/uDpr/uView; float l = texture(uRays, p).r; vec3 c = uCol*l*uMuch; o = vec4(c/(1.+c*.35), 1.); }`;
/** So much light that there is nothing else, starting where the sun is. */
export const FLOOD_FS = `${COMMON}
uniform vec2 uView, uAt; uniform float uDpr, uMuch; uniform vec3 uCol; out vec4 o;
void main(){ vec2 p = gl_FragCoord.xy/uDpr/uView; float d = length((p-uAt)*vec2(uView.x/uView.y, 1.)); o = vec4(toSrgb(uCol)+(hash(gl_FragCoord.xy)-.5)/255., min(smoothstep(0., 1., uMuch*2.-d*.9), .90)); }`;
/** Light through leaves at a window, moving a little: it takes away where the leaves are. */
export const DAPPLE_FS = `${COMMON}
uniform sampler2D uNoise; uniform vec2 uView, uRect; uniform float uDpr, uMuch, uTime; out vec4 o; // uRect: from where to where the photograph lies
void main(){
  vec2 p = gl_FragCoord.xy/uDpr/uView.y; p = mat2(.94, .34, -.34, .94)*p; vec2 w = vec2(.010*sin(uTime*.50), .008*sin(uTime*.37+1.)), w2 = vec2(.016*sin(uTime*.63+2.), .012*sin(uTime*.81));
  float a = texture(uNoise, p*vec2(.34, .30)+w+.13, 1.).g, b = texture(uNoise, p*vec2(.62, .55)+w2+.4, 1.).b, l = smoothstep(.40, .60, a*.62+b*.38), pane = smoothstep(.03, .09, abs(fract(p.x*1.55+.08)-.5))*smoothstep(.02, .07, abs(fract(p.y*1.15+.30)-.5));
  l = mix(.45, 1., l)*mix(.55, 1., pane); o = vec4(mix(vec3(1.), mix(vec3(.62, .63, .70), vec3(1.06, 1.02, .96), l), uMuch*step(uRect.x, gl_FragCoord.x/uDpr)*step(gl_FragCoord.x/uDpr, uRect.y)), 1.);
}`;

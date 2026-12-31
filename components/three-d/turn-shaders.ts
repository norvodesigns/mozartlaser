// What the graphics chip runs for the custom coaster: four places, each with its table, its light and what stands on it, and the
// coaster that turns from one into the next like a revolving door.
// Places: 0 a kitchen in the morning, 1 a coffee bar at night, 2 a wedding in a garden at dusk, 3 a jetty on a lake after sunset.

import { COMMON } from './kit-shaders';

const PLACE = `${COMMON}
uniform sampler2D uNoise; uniform float uTime, uSweep, uSwept; uniform int uA, uB; uniform vec2 uAxle; uniform vec3 uFrom;
/** How far a spot has already gone over into the next place: the plane of the coaster sweeps it round the axle it stands on. */
float swept(vec2 p){ if (uA == uB) return 0.; vec2 q = p-uAxle; float w = .05+.10/(1.+dot(q, q)), a = mod(atan(q.x, q.y)-uSwept, 3.14159); return smoothstep(a-w, a+w, uSweep*(3.14159+4.*w)-2.*w); }
void light(int w, out vec3 L, out vec3 K, out vec3 H, out vec3 G){
  if (w == 0) { L = vec3(-.58, .72, .38); K = vec3(1.75, 1.44, 1.05); H = vec3(.60, .57, .54); G = vec3(.34, .26, .19); }
  else if (w == 1) { L = vec3(.34, .82, .46); K = vec3(1.75, 1.05, .50); H = vec3(.17, .115, .08); G = vec3(.10, .060, .038); }
  else if (w == 2) { L = vec3(-.32, .80, .51); K = vec3(1.02, .70, .43); H = vec3(.27, .29, .42); G = vec3(.24, .17, .14); }
  else { L = vec3(-.66, .40, .64); K = vec3(1.30, .68, .34); H = vec3(.27, .30, .44); G = vec3(.17, .125, .115); }
}
// a light out of focus: a disc, a little brighter at its rim
float disc(vec2 p, float r){ float d = length(p)/r; return smoothstep(1.04, .92, d)*(.78+.30*smoothstep(.5, .95, d)); }
vec3 dots(vec2 p, float cell, float r, vec3 a, vec3 b, float many, float seed){ vec2 i = floor(p/cell); vec3 c = vec3(0.); for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) { vec2 g = i+vec2(x, y)-step(fract(p/cell), vec2(.5)), o = vec2(hash(g+seed), hash(g+seed+7.3)); if (hash(g+seed+3.1) > many) continue; c += mix(a, b, hash(g+seed+1.7))*disc(p-(g+.5+.42*(o-.5))*cell, r*(.7+.5*o.x))*(.35+.65*o.y); } return c; }
/** What stands behind the table, out of focus, 26 inches behind the coaster: h is a place there, x to the right, y up from the table. */
vec3 back(int w, vec2 h){
  if (w == 0) {
    float n = texture(uNoise, h*vec2(.017, .017)+.2).r*.65+texture(uNoise, h*.05).g*.35, sky = smoothstep(3., 17., h.y+7.*n);
    vec3 wall = mix(vec3(.30, .235, .165), vec3(.52, .43, .32), smoothstep(-6., 20., h.y))*(1.-.35*smoothstep(2., 16., h.x)), out_ = mix(mix(vec3(.10, .17, .045), vec3(.50, .60, .17), smoothstep(.34, .70, n)), vec3(1.25, 1.20, 1.02), sky);
    float d = rr(h-vec2(-4., 10.5), vec2(9.6, 11.5), .4), in_ = smoothstep(.7, -.7, d), bar = min(abs(h.x+4.), abs(h.y-9.5)); vec3 frame = vec3(.70, .64, .55);
    vec3 c = mix(wall, frame, smoothstep(.35, -.35, rr(h-vec2(-4., 10.1), vec2(11.4, 13.4), .3))*.9); c = mix(c, out_, in_); c = mix(c, frame*.62, in_*smoothstep(.85, .15, bar)); c += vec3(.30, .25, .16)*exp(-max(d, 0.)*.16)*(1.-in_)*.6;
    vec2 b = h-vec2(11.2, 6.4); float leaf = smoothstep(.22, .64, textureLod(uNoise, h*vec2(.036, .030)+.6, 2.).g+.34-.0042*dot(b, b*vec2(1.3, .8))), hue = textureLod(uNoise, h*.06, 1.).b; c = mix(c, mix(vec3(.040, .082, .026), vec3(.17, .26, .07), smoothstep(.35, .8, hue)), leaf*.92);
    return mix(c, vec3(.36, .165, .085)*(.75+.5*smoothstep(13., 9.4, h.x)), smoothstep(.5, -.4, rr(h-vec2(11.2, -1.4), vec2(2.7-.12*(h.y+1.4)*-1., 2.8), .5)));
  }
  if (w == 1) {
    vec3 c = mix(vec3(.030, .018, .013), vec3(.070, .040, .024), smoothstep(-5., 12., h.y)); float i = floor(h.x/1.7), r = hash(vec2(i, 3.)), f = abs(fract(h.x/1.7)-.5)*1.7, tall = 5.4+2.6*r;
    c += vec3(.42, .21, .075)*exp(-pow((h.y-5.2)/2.6, 2.))*.55; // the shelf with its light
    vec3 b = r < .4 ? vec3(.34, .13, .035) : r < .7 ? vec3(.07, .14, .07) : vec3(.36, .28, .19); c = mix(c, b*(.45+.9*exp(-pow((h.y-5.)/1.6, 2.))), smoothstep(.66, .44, f)*smoothstep(3., 3.6, h.y)*smoothstep(tall+.5, tall-.3, h.y)*.85); c = mix(c, vec3(.022, .013, .010), smoothstep(3.7, 3.2, h.y)*smoothstep(1.6, 2.2, h.y)*.8);
    c += dots(h+vec2(0., 1.), 3.4, .62, vec3(.75, .30, .08), vec3(.55, .12, .07), .40, 4.)*smoothstep(3.4, 1., h.y)*.8;
    for (int k = 0; k < 3; k++) { vec2 q = h-vec2(-7.6+7.8*float(k), 13.6+.9*float(k%2)); c += vec3(1.7, .98, .42)*disc(q, 1.75)+vec3(.55, .27, .09)*exp(-dot(q, q)/26.); c *= 1.-.0*q.x; }
    return c;
  }
  if (w == 2) {
    float n = textureLod(uNoise, h*vec2(.024, .021)+.4, 2.5).g*.7+textureLod(uNoise, h*.05, 1.5).b*.3, up = smoothstep(-4., 22., h.y); vec3 c = mix(vec3(.075, .072, .095), vec3(.115, .155, .30), up); c = mix(c, mix(vec3(.018, .034, .030), vec3(.050, .070, .050), n), smoothstep(-.10, .10, n-.30-.028*(h.y-4.)));
    for (int k = 0; k < 3; k++) { float K = float(k), x = h.x+3.*K, y = 9.5+3.6*K+.020*(x-2.*K)*(x-2.*K), g = 2.3+.25*K, i = floor(x/g+.5), xi = i*g, yi = 9.5+3.6*K+.020*(xi-2.*K)*(xi-2.*K); vec2 q = vec2(x-xi, h.y-yi+.5); float z = .92+.08*sin(uTime*1.3+i*2.4); c += (vec3(1.5, .92, .42)*disc(q, .62-.06*K)+vec3(.40, .21, .08)*exp(-q.x*q.x/3.4-(h.y-y+.5)*(h.y-y+.5)/2.2))*z; c = mix(c, vec3(.03, .03, .04), smoothstep(.16, .04, abs(h.y-y))*.5); }
    c += dots(h+vec2(1.3, 2.), 2.9, .46, vec3(1.1, .62, .24), vec3(.95, .40, .14), .42, 9.)*smoothstep(5.4, 3., h.y)*.9; return c;
  }
  float y = h.y-3.1; vec2 m = vec2(h.x, abs(y)); if (y < 0.) m.x += .20*sin(m.y*9.+uTime*.8)*smoothstep(0., 3., m.y)+.6*(texture(uNoise, vec2(h.x*.02, h.y*.22+uTime*.01)).g-.5)*m.y;
  float far = exp(-m.y/3.6), side = exp(-pow((m.x+6.5)/11., 2.)); vec3 c = mix(vec3(.10, .155, .33), vec3(.42, .24, .34), exp(-m.y/9.)); c = mix(c, mix(vec3(.62, .28, .24), vec3(1.35, .62, .22), side), far);
  float hill = 1.5+5.6*texture(uNoise, vec2(m.x*.0125+.31, .2)).r-.02*m.x; c = mix(c, mix(vec3(.085, .075, .14), vec3(.26, .15, .17), side*exp(-m.y/2.4)), smoothstep(.35, -.35, m.y-hill));
  float t = abs(fract(m.x/1.5)-.5)*2., id = floor(m.x/1.5), trees = (2.6+2.6*hash(vec2(id, 2.)))*smoothstep(4., 10., abs(m.x-1.)); c = mix(c, vec3(.017, .021, .028), smoothstep(.35, -.25, m.y-trees*(1.-t*.95)));
  { vec2 q = vec2(m.x-10.4, m.y-1.0); c += vec3(1.6, .85, .32)*disc(q, .42)+vec3(.35, .16, .05)*exp(-dot(q, q)/1.6); } // a window with somebody at home
  if (y < 0.) c = c*mix(vec3(.80, .82, .90), vec3(.42, .46, .58), smoothstep(0., 9., -y))+vec3(.012, .016, .03); return c;
}
vec2 wall(vec3 p, vec3 d){ float t = (-26.-p.z)/min(d.z, -.02); return p.xy+d.xy*t; }
vec3 out_(vec3 c){ c = c/(1.+max(c-.60, 0.)*.62); return toSrgb(c)+(hash(gl_FragCoord.xy)-.5)/255.; }
`;

/** The table and what is behind it. */
export const ROOM_FS = `${PLACE}
uniform vec2 uView; uniform float uDpr; uniform vec3 uCam; uniform mat3 uTurn; uniform vec4 uPots[8]; uniform vec3 uDisc, uFace; uniform float uR, uPaperOn; out vec4 o; // the pots: x, z, how thick, how high; four of each place
vec3 table(int w, vec3 p, vec3 V, float px){
  vec3 L, K, H, G; light(w, L, K, H, G); L = normalize(L); vec3 N = vec3(0., 1., 0.), alb; float gloss = 0.; vec2 q = p.xz;
  if (w == 0) { float b = q.y/3.7, i = floor(b), e = abs(fract(b)-.5); q.x += i*7.3; float g = texture(uNoise, vec2(q.x*.017, q.y*.21+i*.37)).b*.55+texture(uNoise, vec2(q.x*.022, q.y*.55)).a*.45; alb = mix(vec3(.36, .215, .110), vec3(.60, .405, .225), smoothstep(.22, .74, g))*(.90+.18*hash(vec2(i, 5.))); alb *= 1.-.62*smoothstep(.5-.028-px*.3, .5-.006, e); gloss = .30; }
  else if (w == 1) { float g = texture(uNoise, vec2(q.x*.016+.3, q.y*.24)).b*.6+texture(uNoise, vec2(q.x*.030, q.y*.66)).a*.4; alb = mix(vec3(.040, .020, .012), vec3(.150, .072, .034), smoothstep(.25, .8, g)); gloss = 1.; }
  else if (w == 2) { float f = texture(uNoise, q*vec2(.020, .014)+vec2(q.y*.012, 0.)).r, f2 = texture(uNoise, (q+vec2(.35, 0.))*vec2(.020, .014)+vec2(q.y*.012, 0.)).r; N = normalize(vec3((f-f2)*5.5, 1., 0.)); float fold = abs(q.x*.92+q.y*.24-3.3); alb = vec3(.66, .63, .60)*(1.-.10*smoothstep(.16, .02, fold)); float k = clamp(1.4-px*34., 0., 1.); alb *= 1.-.07*k*(step(.5, fract(q.x*17.))+step(.5, fract(q.y*17.))); }
  else { float b = (q.x+.9)/2.7, i = floor(b), e = abs(fract(b)-.5); q.y += i*5.1; float g = texture(uNoise, vec2(q.x*.24+i*.31, q.y*.018)).b*.55+texture(uNoise, vec2(q.x*.62, q.y*.026)).a*.45; alb = mix(vec3(.105, .088, .078), vec3(.30, .255, .220), smoothstep(.22, .76, g))*(.82+.34*hash(vec2(i, 2.))); alb *= 1.-.92*smoothstep(.5-.030-px*.35, .5-.012, e); vec2 nail = vec2(abs(e-.32)*2.7, abs(mod(p.z+3., 9.)-4.5)); alb *= 1.-.7*smoothstep(.12, .07, length(nail)); gloss = .22; }
  float s = 1., near = 0.;
  { float k = dot(L, uFace), t = dot(uDisc-p, uFace)/(abs(k) < .02 ? .02 : k); vec3 a = p+L*t-uDisc; float soft = .06+.085*max(t, 0.); if (t > 0.) s *= 1.-.86*smoothstep(uR+soft, uR-soft, length(a)); // the coaster's own shadow
    vec3 d = p-uDisc; float off = dot(d, uFace); vec3 in_ = d-uFace*off; float l = length(in_), over_ = max(l-uR, 0.), air = length(vec2(over_, max(abs(off)-.2, 0.))); near = .80*exp(-air/.30)*(1.-smoothstep(0., 2.4, abs(uDisc.y-.2)*.0)); }
  for (int i = 0; i < 4; i++) { vec4 c = uPots[w == uA ? i : i+4]; if (c.z <= 0.) continue; vec2 d = p.xz-c.xy, a = -normalize(L.xz); float r = length(d), len_ = c.w*length(L.xz)/L.y, x = dot(d, a), y = abs(dot(d, vec2(-a.y, a.x))), soft = .07+.10*max(x, 0.); s *= 1.-.80*smoothstep(c.z+soft, c.z-soft, y)*smoothstep(-c.z, 0., x)*smoothstep(len_+soft*2.+c.z*.5, len_-soft+c.z*.5, x); near = max(near, .78*exp(-max(r-c.z, 0.)/.34)); }
  if (w == 0) { // the window lies on the table
    vec2 u = p.xz+vec2(p.z*.55, 0.); float pane = smoothstep(.35, -.35, rr(u-vec2(-1.6, .4), vec2(5.2, 5.6), .1))*smoothstep(.10, .50, abs(u.x+1.6))*smoothstep(.10, .50, abs(u.y-.4)); K *= mix(.50, 1.25, pane); }
  vec3 c = alb*((H*.95+G*.12)*(1.-near*.82)+K*max(dot(N, L), 0.)*s);
  if (w == 2) c += alb*vec3(.75, .36, .12)*exp(-dot(p.xz-vec2(-2.45, -1.2), p.xz-vec2(-2.45, -1.2))/5.)*(.55+.05*sin(uTime*7.))*(1.-near*.6);
  if (w == 3) c += alb*vec3(1.15, .55, .19)*exp(-dot(p.xz-vec2(2.9, -1.6), p.xz-vec2(2.9, -1.6))/9.)*(.75+.05*sin(uTime*6.))*(1.-near*.6);
  if (gloss > 0.) { vec3 R = reflect(-V, N); float fr = .04+.75*pow(1.-max(dot(N, V), 0.), 4.5); c += gloss*fr*(1.-near*.8)*back(w, wall(p, normalize(R+vec3(0., 0., 0.))))*(.55+.45*s); }
  return c;
}
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 d = normalize(uTurn*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.));
  float t = d.y < -.0005 ? -uFrom.y/d.y : 1e5; vec3 p = uFrom+d*t; const float EDGE = -9.; float wide = length(vec2(dFdx(p.z), dFdy(p.z))); if (d.y >= -.0005) wide = 0.;
  float on = d.y < -.0005 ? smoothstep(EDGE-.34, EDGE+.02, p.z) : 0.; vec3 e = uFrom+d*((EDGE-uFrom.z)/min(d.z, -.02)); float k = swept(on > .5 ? p.xz : e.xz); vec3 c = vec3(0.), V = -d; float foot = clamp(t/uCam.x, 0., .2);
  for (int i = 0; i < 2; i++) { float m = i == 0 ? 1.-k : k; if (m <= .002) continue; int w = i == 0 ? uA : uB; vec3 a = vec3(0.); if (on < 1.) a = back(w, wall(uFrom, d)); if (on > 0.) { vec3 tb = table(w, p, V, foot); tb = mix(tb, back(w, vec2(p.x, -3.))*.8, .22*smoothstep(-3., -9., p.z)); a = mix(a, tb, on); } c += a*m; }
  o = vec4(out_(c), 1.);
}`;

/** The coaster: its two faces, and its sawn edge. `uWhich`: which design it bears, or none. */
export const FACE_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP, uM, uIn; uniform float uR; out vec2 vQ; out vec3 vPos, vNor, vAlong;
void main(){ vQ = aXY*1.02; vec4 q = uIn*vec4(vQ*uR, 0., 1.); vPos = q.xyz; vNor = mat3(uIn)*vec3(0., 0., 1.); vAlong = mat3(uIn)*vec3(1., 0., 0.); gl_Position = uP*(uM*q); }`;
const LIT = `
vec3 lit(vec3 alb, vec3 N, vec3 V, float gloss, vec3 p){
  vec3 c = vec3(0.); float k = uA == uB ? 0. : smoothstep(0., 1., uSweep);
  for (int i = 0; i < 2; i++) { float m = i == 0 ? 1.-k : k; if (m <= .002) continue; int w = i == 0 ? uA : uB; vec3 L, K, H, G; light(w, L, K, H, G); L = normalize(L); vec3 R = reflect(-V, N); float fr = .04+.5*pow(1.-max(dot(N, V), 0.), 5.);
    vec3 up = mix(G*(.55+.45*smoothstep(0., 1.6, p.y)), H, N.y*.5+.5); c += m*(alb*(up*1.12+K*max(dot(N, L), 0.)*.92)+gloss*(K*pow(max(dot(R, L), 0.), 38.)*.30+fr*mix(G, H*1.5, smoothstep(-.3, .6, R.y)))); }
  return c;
}`;
export const FACE_FS = `${PLACE}${LIT}
in vec2 vQ; in vec3 vPos, vNor, vAlong; uniform sampler2D uWood, uDesigns; uniform int uWhich; out vec4 o;
float burnt(vec2 uv){ if (uWhich < 0) return 0.; vec2 c = clamp(uv, .004, .996)*.5+vec2(uWhich%2, uWhich/2)*.5; return 1.-texture(uDesigns, c).r; }
void main(){
  float r = length(vQ), e = fwidth(r), a = clamp((1.-r)/e+.5, 0., 1.); if (a < .004) discard; vec2 uv = vec2(vQ.x, -vQ.y)*.5+.5; vec3 wood = texture(uWood, (uv-.5)*.985+.5).rgb; wood = toLin(toSrgb(wood)); float m = burnt(uv);
  vec2 n = vec2(burnt(uv+vec2(1.6/560., 0.))-m, m-burnt(uv+vec2(0., 1.6/560.)))*-.42+vQ/max(r, .01)*smoothstep(.95, 1., r)*.6; vec3 N0 = normalize(vNor), T = normalize(vAlong), N = normalize(N0+T*n.x+cross(N0, T)*n.y), V = normalize(uFrom-vPos);
  float g = texture(uNoise, uv*2.7).a; vec3 alb = mix(wood*1.10, mix(vec3(.050, .021, .009), vec3(.115, .050, .020), g)*(.7+.9*dot(wood, vec3(.4))), smoothstep(.12, .85, m)*.94); alb *= 1.-.45*smoothstep(.975, 1., r);
  o = vec4(out_(lit(alb, N, V, .55*(1.-.7*m), vPos)), a);
}`;

/** What stands on the tables. Kinds: 0 glazed, 1 dull, 2 glass, 3 coffee, 4 wax that glows, 5 metal, 6 what is in the glass. */
export const PROP_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
uniform mat4 uP, uM, uIn; out vec3 vAt, vPos, vNor; out vec4 vCol;
void main(){ vec4 q = uIn*vec4(aPos, 1.); vAt = aPos; vPos = q.xyz; vNor = mat3(uIn)*aNor; vCol = aCol; gl_Position = uP*(uM*q); }`;
export const PROP_FS = `${PLACE}
in vec3 vAt, vPos, vNor; in vec4 vCol; uniform int uOwn; uniform vec4 uDark; out vec4 o; // the place it belongs to, or none: then it is lit by both; and what shades it: the coaster's middle, and how much
void main(){
  float k = swept(vPos.xz), a = uOwn < 0 ? 1. : (uOwn == uA ? 1.-k : 0.)+(uOwn == uB && uA != uB ? k : 0.); if (a < .01) discard; int w = uOwn < 0 ? (k > .5 ? uB : uA) : uOwn;
  vec3 L, K, H, G; light(w, L, K, H, G); L = normalize(L); vec3 V = normalize(uFrom-vPos), N = normalize(vNor), alb = vCol.rgb, c; float d = vCol.a; if (dot(N, V) < 0.) N = -N; vec3 R = reflect(-V, N); float nv = max(dot(N, V), 0.), fr = .04+.90*pow(1.-nv, 5.);
  vec3 seen = R.y > 0. || R.z < 0. ? back(w, wall(vPos, normalize(vec3(R.x, R.y, -abs(R.z)-.15)))) : H; seen = mix(G*.5, seen, smoothstep(-.25, .15, R.y));
  if (d > 1.5 && d < 2.5) { float edge = pow(1.-nv, 2.2), spark = pow(max(dot(R, L), 0.), 90.); c = seen*(.25+edge)+K*spark*1.6+vec3(.75, .72, .66)*edge*.25; float al = clamp(edge*.62+spark+.05, 0., .92); o = vec4(out_(c/max(al, .3)*.55), al*a); return; }
  if (d > 5.5) { float edge = pow(1.-nv, 1.6); c = alb*(seen*.9+H*.6+K*.30)+K*pow(max(dot(R, L), 0.), 60.); o = vec4(out_(c), a*(.62+.3*edge)); return; }
  float s = 1.-uDark.w*smoothstep(2.6, 1.2, length(vPos.xy-uDark.xy)); vec3 amb = mix(G, H, N.y*.5+.5)*(.50+.50*smoothstep(0., .9, vPos.y)); c = alb*(amb*1.1+K*max(dot(N, L), 0.)*s);
  if (d < .5) c += (fr*seen*.9+K*pow(max(dot(R, L), 0.), 46.)*.55*s);
  else if (d < 1.5) c += K*pow(max(dot(R, L), 0.), 9.)*.05*s;
  else if (d < 3.5) { float r = length(vAt.xz-vCol.xy*0.); c = alb*(H+K*.55)+fr*seen; }
  else if (d < 4.5) c = alb*(H*.6+K*.35)+vec3(1.15, .50, .15)*alb*smoothstep(-.4, 1.2, vAt.y-vCol.b*0.)*(.85+.07*sin(uTime*7.));
  else c = alb*(amb+K*max(dot(N, L), 0.)*.5)+seen*alb*1.4+K*pow(max(dot(R, L), 0.), 24.)*.6;
  o = vec4(out_(c), a);
}`;

/** The sheet of paper: the child's drawing on it, or nothing yet. */
export const PAPER_FS = `${PLACE}
in vec3 vAt, vPos, vNor; in vec4 vCol; uniform sampler2D uDrawn; uniform float uBlank; uniform vec3 uDisc, uFace; uniform float uR; out vec4 o;
void main(){
  float k = swept(vPos.xz), a = (uA == 0 ? 1.-k : 0.)+(uB == 0 && uA != uB ? k : 0.); if (a < .01) discard; vec3 L, K, H, G; light(0, L, K, H, G); L = normalize(L); vec3 N = normalize(vNor), V = normalize(uFrom-vPos); if (N.y < 0.) N = -N;
  vec3 alb = vec3(.86, .84, .79)*(.965+.06*texture(uNoise, vCol.xy*3.1).a); vec3 ink = texture(uDrawn, vCol.xy).rgb; alb *= mix(ink, vec3(1.), uBlank);
  float s = 1., near; { float q = dot(L, uFace), t = dot(uDisc-vPos, uFace)/(abs(q) < .02 ? .02 : q); vec3 h = vPos+L*t-uDisc; float soft = .06+.085*max(t, 0.); if (t > 0.) s *= 1.-.86*smoothstep(uR+soft, uR-soft, length(h)); vec3 d = vPos-uDisc; float off = dot(d, uFace), l = length(d-uFace*off); near = .72*exp(-length(vec2(max(l-uR, 0.), max(abs(off)-.2, 0.)))/.28); }
  vec2 u = vPos.xz+vec2(vPos.z*.55, 0.); float pane = smoothstep(.35, -.35, rr(u-vec2(-1.6, .4), vec2(5.2, 5.6), .1))*smoothstep(.10, .50, abs(u.x+1.6))*smoothstep(.10, .50, abs(u.y-.4)); K *= mix(.50, 1.10, pane);
  o = vec4(out_(alb*((H*.92+G*.10)*(1.-near*.8)+K*max(dot(N, L), 0.)*s*.86)), a);
}`;

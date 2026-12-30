// Everything the graphics chip runs for a bookmark. Lengths are inches, colours
// are linear until the last line of each fragment program.

const COMMON = `
const vec2 HALF = vec2(.625, 2.375);
const float CORNER = .17;
const vec2 HOLE = vec2(0., 2.215);
const float HOLE_R = .066;
vec3 toLin(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045, c)); }
vec3 toSrgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }
float rr(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q, 0.))+min(max(q.x, q.y), 0.)-r; }
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
`;

// One key light (a window), sky and bounce for everything it doesn't reach, and
// a soft reflection of the window in the sealer.
const LIGHT = `
uniform vec3 uKey;      // window, camera space
uniform vec3 uKeyCol;
uniform float uFall;      // a lamp close by fades across the wood; a window doesn't
uniform vec3 uAmbHi;
uniform vec3 uAmbLo;
uniform vec4 uFog;      // colour, amount
uniform float uFogFrom; // how far away the air starts to show
float ggx(float nh, float a){ float d = nh*nh*(a*a-1.)+1.; return a*a/(3.1416*d*d); }
vec3 shade(vec3 alb, vec3 N, vec3 Nc, vec3 P, float rough, float coat, float sun){
  vec3 V = normalize(-P), L = normalize(uKey-P), H = normalize(L+V);
  float nl = max(dot(N, L), 0.), up = N.y*.5+.5; vec3 kd = uKey-P;
  sun /= 1.+uFall*dot(kd, kd);
  vec3 c = alb*(mix(uAmbLo, uAmbHi, up) + uKeyCol*nl*sun);
  float f = .04+.96*pow(1.-max(dot(H, V), 0.), 5.);
  c += uKeyCol*sun*nl*f*ggx(max(dot(N, H), 0.), rough*rough)*.55;
  float nlc = max(dot(Nc, L), 0.), fr = .04+.5*pow(1.-max(dot(Nc, V), 0.), 5.);
  c += coat*sun*uKeyCol*nlc*f*ggx(max(dot(Nc, H), 0.), .12)*.30;
  vec3 R = reflect(-V, Nc);
  c += coat*fr*mix(uAmbLo, uAmbHi*1.6, smoothstep(-.2, .8, R.y));
  return c;
}
vec3 haze(vec3 c, vec3 P){ float d = max(length(P)-uFogFrom, 0.); return mix(c, uFog.rgb, uFog.a*(1.-exp(-d*d*.20))); }
`;

// ---------------------------------------------------------------- the picture behind

export const PLATE_VS = `
layout(location=0) in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0., 1.); }`;

export const PLATE_FS = `${COMMON}
uniform sampler2D uPhoto, uPage;
uniform vec2 uView, uPhotoSize;
uniform float uDpr, uPlate, uBlur, uSky, uStars, uShadow;
uniform vec4 uCover;     // where the photo's corner sits, css px, and its scale
uniform vec4 uRect;      // the part of the stage the photo fills
uniform vec3 uCam;       // focal length and centre, css px
uniform mat3 uFrom;      // photo pixels to the bookmark's own face
uniform mat4 uBoard;
uniform vec3 uPageP, uPageN, uKey, uBgA, uBgB, uHorizon, uMid, uZenith, uSunDir;
uniform float uWall, uDrift, uDawn, uSoft;
uniform vec2 uGlow, uAir; // uAir: how far down the room above the piece reaches, and how much of it to lay over the wood
uniform vec3 uTassel[8];
out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr);
  vec3 ray = vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.);
  vec3 col = mix(uBgA, uBgB, smoothstep(.05, .95, length((px-uGlow)/uView.y)));
  if (uSky > 0.) {
    vec3 r = normalize(ray), b = r*mat3(uBoard); float el = b.z, az = atan(b.x, b.y);
    vec3 s = mix(uHorizon, uMid, smoothstep(.0, .26, el)); s = mix(s, uZenith, smoothstep(.16, .70, el));
    s += vec3(1., .52, .20)*.42*pow(max(dot(r, uSunDir), 0.), 6.);
    float cl = noise(vec2(az*3.+el*2., el*34.))*noise(vec2(az*9., el*70.+4.));
    s += vec3(.30, .16, .10)*smoothstep(.22, .55, cl)*smoothstep(.10, .20, el)*(1.-smoothstep(.34, .52, el))*.55;
    vec2 g = r.xy/max(-r.z, .2)*46.; vec2 id = floor(g); float h = hash(id);
    vec2 c = fract(g)-.5-(vec2(hash(id+3.1), hash(id+7.7))-.5)*.7;
    s += uStars*step(.90, h)*smoothstep(.16*h, .0, length(c))*smoothstep(.22, .5, el)*(h-.86)*7.;
    // ranges on ranges, paler the further off (none in the air behind the words)
    for (int i = 0; i < 3 && uAir.x == 0.; i++) {
      float k = float(i), f = 7.+k*2.5, x = az*f+k*13.7;
      float top = .135-.045*k+(.115-.018*k)*(.60*(1.-abs(noise(vec2(x, k))*2.-1.))+.26*noise(vec2(x*2.7, k+4.))+.09*noise(vec2(x*7.1, k+9.))-.5);
      vec3 rc = mix(uHorizon*vec3(.80, .72, .74), uMid*vec3(.40, .34, .42), .22+.30*k);
      s = mix(s, mix(rc, uHorizon, smoothstep(.115, -.01, el)), smoothstep(-.0016, .0016, top-el));
    }
    // below them, a sea of cloud
    if (el < .02) {
      vec2 g = b.xy/max(.05-el, .03)*.55+vec2(uDrift, 0.);
      float c1 = noise(g)*.55+noise(g*2.3+7.)*.30+noise(g*5.1)*.15;
      s = mix(s, mix(uHorizon*vec3(.80, .70, .68), uHorizon*vec3(1.04, 1.02, 1.0), smoothstep(.25, .75, c1)), smoothstep(.02, -.10, el)*.85);
    }
    // it arrives the way a morning does, low and red first
    s *= mix(vec3(.20, .085, .060), vec3(1.), uDawn);
    col = mix(col, s, smoothstep(0., .45, uSky));
  }
  // the shadow it throws on whatever is behind it, softer the further it has lifted
  float sh = 0.;
  if (uShadow > 0. && uSky < 1.) {
    vec3 P = ray*(dot(uPageP, uPageN)/dot(ray, uPageN)), L = normalize(uKey-P);
    vec3 n = uBoard[2].xyz; float k = dot(uBoard[3].xyz-P, n)/dot(L, n);
    vec3 Q = P+L*k-uBoard[3].xyz; vec2 l = vec2(dot(Q, uBoard[0].xyz), dot(Q, uBoard[1].xyz));
    float w = .02+.20*max(k, 0.);
    sh = (1.-smoothstep(-w, w, rr(l, HALF, CORNER)))*step(0., k);
    // cord and tassel, as seen from the window: how near this ray passes to each length of it
    vec3 e0 = uTassel[0]-P; float t0 = dot(e0, L); e0 -= L*t0;
    for (int i = 1; i < 8; i++) {
      vec3 e1 = uTassel[i]-P; float t1 = dot(e1, L); e1 -= L*t1; vec3 ed = e1-e0;
      float a = clamp(-dot(e0, ed)/max(dot(ed, ed), 1e-5), 0., 1.), t = mix(t0, t1, a), r = length(e0+ed*a), fat = i < 4 ? .03 : .10;
      sh = max(sh, (1.-smoothstep(fat*.2, fat+.13*max(t, 0.), r))*(i < 4 ? .30 : .75)*step(0., t)); e0 = e1; t0 = t1;
    }
    sh *= uShadow;
    col *= mix(vec3(1.), vec3(.60, .56, .54), sh*uWall*(1.-uSky));
  }
  if (uPlate > 0.) {
    vec2 pp = (px-uCover.xy)/uCover.z, uv = pp/uPhotoSize;
    vec3 h = uFrom*vec3(pp, 1.); vec2 q = h.xy/h.z; vec2 b = vec2((q.x-.5)*1.25, (.5-q.y)*4.75);
    float d = min(rr(b, HALF, CORNER), rr(b-vec2(.05, -.01), HALF, CORNER));
    float gone = 1.-smoothstep(.0, .03, min(d, (length((pp-vec2(508., 206.))/vec2(58., 46.))-1.)*.2));
    vec3 a = toLin(mix(texture(uPhoto, uv).rgb, texture(uPage, uv).rgb, max(uBlur, gone)));
    a *= mix(vec3(1.), vec3(.46, .43, .42), sh);
    a *= mix(1., .86, uBlur);
    vec2 e = step(uRect.xy, px)*step(px, uRect.zw);
    col = mix(col, a, uPlate*e.x*e.y*smoothstep(0., 1., (px.y-uRect.y)/uSoft));
  }
  o = vec4(toSrgb(col)+(hash(gl_FragCoord.xy)-.5)/255., uAir.x > 0. ? uAir.y*(1.-smoothstep(.62, 1.75, px.y/uAir.x)) : 1.);
}`;

// ---------------------------------------------------------------- the wood

export const WOOD_VS = `
layout(location=0) in vec2 aXY;
uniform mat4 uP, uM;
uniform sampler2D uHeight;
uniform float uRise, uBack;
out vec2 vXY, vUv; out vec3 vPos; out float vH;
void main(){
  vXY = aXY; vUv = vec2(aXY.x/1.25+.5, .5-aXY.y/4.75);
  vH = uBack > .5 ? 0. : texture(uHeight, vUv).r*uRise;
  vec4 p = uM*vec4(aXY, uBack > .5 ? -.072 : vH, 1.); vPos = p.xyz; gl_Position = uP*p;
}`;

export const WOOD_FS = `${COMMON}${LIGHT}
in vec2 vXY, vUv; in vec3 vPos; in float vH;
uniform mat4 uM;
uniform sampler2D uWood, uLines, uTime, uHeight, uSun, uPhoto;
uniform float uRise, uBack, uLaser, uKeep, uHot, uSnow, uPhotoMix, uRowMix;
uniform vec3 uSpot;      // the laser on the wood, and how bright
uniform mat3 uTo;        // the bookmark's face to photo pixels
uniform vec2 uPhotoSize;
uniform float uRows[17];
out vec4 o;
void main(){
  float e = max(rr(vXY, HALF, CORNER), HOLE_R-length(vXY-HOLE));
  float alpha = clamp(.5-e/fwidth(e), 0., 1.);
  if (alpha <= .01) discard;
  mat3 R = mat3(uM); vec3 V = normalize(-vPos), vl = V*R;
  vec2 uv = vUv; vec3 n = vec3(0., 0., 1.); float m = 0., heat = 0., sun = 1.;
  if (uBack > .5) uv = 1.-uv;                          // the back is the same board, other end up
  else {
    // the cut has a floor below the surface, so it shifts as you look across it
    float s0 = texture(uLines, uv, -.9).r;
    uv += vec2(-vl.x/1.25, vl.y/4.75)/max(vl.z, .4)*.009*smoothstep(.42, .62, s0);
    float s = texture(uLines, uv, -.9).r, w = max(fwidth(s0)*.8, .045);
    m = smoothstep(.47-w, .47+w, s);
    float t = texture(uTime, uv).r, age = uLaser-t, burnt = smoothstep(0., .010, age);
    m *= mix(burnt, 1., uKeep);
    heat = uHot*burnt*(1.-uKeep)*exp(-max(age, 0.)*30.);
    vec2 ds = vec2(texture(uLines, uv+vec2(1.6/1100., 0.)).r-s, s-texture(uLines, uv+vec2(0., 1.6/4180.)).r)/.00182;
    float wall = smoothstep(.34, .5, s)*(1.-smoothstep(.5, .66, s));
    n.xy += ds*.034*wall*mix(burnt, 1., uKeep);
    if (uRise > .004) {
      vec2 px = vec2(1.6/320., 1.6/1200.);
      n.xy -= uRise*vec2(texture(uHeight, uv+vec2(px.x, 0.)).r-texture(uHeight, uv-vec2(px.x, 0.)).r,
                         texture(uHeight, uv-vec2(0., px.y)).r-texture(uHeight, uv+vec2(0., px.y)).r)/.0126;
      sun = mix(1., .25+1.15*texture(uSun, uv).r, smoothstep(0., .5, uRise));
    }
  }
  vec3 wood = texture(uWood, uv).rgb; float g = wood.g;
  wood = mix(wood, wood*wood*2.6+wood*.12, .30);          // the sealer deepens it
  vec2 dg = vec2(texture(uWood, uv+vec2(1.3/800., 0.)).g-g, g-texture(uWood, uv+vec2(0., 1.3/3040.)).g);
  n.xy -= dg*mix(.75, .22, min(uRise*2., 1.))*(1.-m);
  vec3 alb = mix(wood, vec3(.018, .0105, .008)+wood*.03, m*.965);
  // heat browns the wood just outside a line, and the cut edge is charred
  float near = uBack > .5 ? 0. : smoothstep(.12, .5, texture(uLines, uv, -.9).r)*mix(smoothstep(0., .01, uLaser-texture(uTime, uv).r), 1., uKeep);
  alb *= 1.-.26*near*(1.-m);
  alb *= 1.-.30*smoothstep(-.11, -.01, e);            // handled edges take more stain
  float rim = smoothstep(-.018, -.004, e); alb = mix(alb, vec3(.030, .016, .010), rim*.86);
  if (uBack > .5) { n.z = -1.; alb *= .92; }
  float snow = 0.;
  if (uSnow > 0.) {
    float k = noise(vXY*34.)*.5+noise(vXY*90.)*.25;
    snow = uSnow*smoothstep(.44, .62, vH+k*.22-.10)*(1.-.82*m);
    alb = mix(alb, vec3(.78, .83, .90)*(.94+.10*noise(vXY*260.)), snow);
    n.xy *= 1.-.45*snow;
  }
  n = normalize(n);
  vec3 N = normalize(R*n), Nc = normalize(R*normalize(vec3(n.xy*.30, n.z)));
  vec3 c = shade(alb, N, Nc, vPos, mix(.44, .8, max(m, snow)), (1.-.85*m)*(1.-snow)*(1.-.7*min(uRise, 1.)), sun);
  if (uSpot.z > 0.) {
    float d = length(vXY-uSpot.xy);
    c += alb*vec3(1., .52, .20)*uSpot.z*(1.6/(1.+pow(d/.10, 2.))+.16/(1.+pow(d/.55, 2.)));
    heat *= .20+.80*exp(-d*d/.10);
    c += vec3(1., .80, .55)*uSpot.z*2.4*exp(-pow(d/.016, 2.));
  }
  c += (vec3(1., .20, .02)*2.2+vec3(1., .5, .2)*heat*2.)*heat*m;
  c = haze(c, vPos);
  vec3 out3 = toSrgb(c);
  if (uPhotoMix > 0.) {
    float y = clamp(vUv.y, 0., 1.)*16.; int i = int(min(floor(y), 15.));
    float row = mix(vUv.y, mix(uRows[i], uRows[i+1], y-float(i)), uRowMix);
    vec3 h = uTo*vec3(vUv.x, row, 1.);
    out3 = mix(out3, texture(uPhoto, h.xy/h.z/uPhotoSize).rgb, uPhotoMix);
  }
  o = vec4(out3, alpha);
}`;

// The laser-cut edge.
export const EDGE_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor;
uniform mat4 uP, uM; out vec3 vPos, vNor, vL;
void main(){ vL = aPos; vec4 p = uM*vec4(aPos, 1.); vPos = p.xyz; vNor = mat3(uM)*aNor; gl_Position = uP*p; }`;
export const EDGE_FS = `${COMMON}${LIGHT}
in vec3 vPos, vNor, vL; out vec4 o;
void main(){
  float a = noise(vec2((vL.x+vL.y)*60., vL.z*30.)), layer = smoothstep(-.050, -.044, vL.z)-smoothstep(-.028, -.022, vL.z);
  vec3 alb = mix(vec3(.050, .026, .015), vec3(.115, .062, .032), a*.6+layer*.35);
  vec3 N = normalize(vNor);
  o = vec4(toSrgb(haze(shade(alb, N, N, vPos, .7, .1, 1.), vPos)), 1.);
}`;

// ---------------------------------------------------------------- cord and tassel

export const CORD_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec3 aTan; layout(location=3) in vec2 aUv;
uniform mat4 uP, uM; out vec3 vPos, vNor, vTan; out vec2 vUv;
void main(){ vec4 p = uM*vec4(aPos, 1.); vPos = p.xyz; vNor = mat3(uM)*aNor; vTan = mat3(uM)*aTan; vUv = aUv; gl_Position = uP*p; }`;
export const CORD_FS = `${COMMON}${LIGHT}
in vec3 vPos, vNor, vTan; in vec2 vUv; out vec4 o;
uniform float uPitch, uGone;
void main(){
  vec3 N = normalize(vNor), T = normalize(vTan), B = cross(N, T);
  float a = vUv.y*3.+vUv.x/uPitch*3., f = fract(a)-.5;          // three plies laid round each other
  N = normalize(N+(B*.8+T*.5)*f*1.7);
  float thread = noise(vec2(a*9., vUv.x*24.));
  vec3 alb = mix(vec3(.006, .015, .040), vec3(.022, .055, .130), thread)*(1.-1.1*f*f*2.);
  vec3 S = normalize(T*.85+B*.5), V = normalize(-vPos), L = normalize(uKey-vPos), H = normalize(L+V);
  float sh = dot(S, H);
  vec3 kd = uKey-vPos; float near = 1./(1.+uFall*dot(kd, kd));
  vec3 c = shade(alb, N, N, vPos, .62, .0, 1.)+near*uKeyCol*vec3(.05, .085, .15)*pow(max(1.-sh*sh, 0.), 28.)*max(dot(N, L)+.2, 0.);
  o = vec4(toSrgb(haze(c*.55, vPos)), 1.-uGone);
}`;

export const TASSEL_VS = `
layout(location=0) in vec2 aV;          // side, distance along the thread
layout(location=1) in vec4 aT;          // angle, how far out, length, seed
uniform mat4 uP, uM; uniform vec3 uT[9], uRef; uniform float uTime2;
out vec3 vPos, vTan, vNor; out float vK, vS;
vec3 at(float t){
  float i = min(floor(t), 7.), f = t-i; int k = int(i);
  vec3 b = uT[k], c = uT[k+1], a = k > 0 ? uT[k-1] : b*2.-c, d = k < 7 ? uT[k+2] : c*2.-b;
  return .5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-d)*f*f+(3.*b-a-3.*c+d)*f*f*f);
}
float wide(float s){   // the head, the bound neck, then the skirt opening out
  float r = mix(.034, .088, smoothstep(0., .045, s));
  r = mix(r, .064, smoothstep(.055, .125, s));
  return mix(r, .150, smoothstep(.17, .62, s));
}
void main(){
  float s = min(aV.y*(1.+aT.z*.03), 1.02);
  vec3 c = at(s*8.), t = normalize(at(min(s*8.+.12, 8.))-at(s*8.-.12));
  vec3 u = normalize(cross(t, uRef)), w = cross(t, u);
  float a = aT.x+aT.w*.5*s, r = wide(s)*aT.y, loose = smoothstep(.2, 1., s);
  vec3 dir = u*cos(a)+w*sin(a);
  vec3 p = c+dir*r+(u*sin(s*9.+aT.w*40.)+w*cos(s*8.+aT.w*70.))*.010*loose;
  vec4 q = uM*vec4(p, 1.); vec3 tc = mat3(uM)*t, side = normalize(cross(tc, normalize(-q.xyz)));
  q.xyz += side*aV.x*mix(.0085, .0065, s);
  vPos = q.xyz; vTan = tc; vNor = mat3(uM)*dir; vK = aT.w; vS = s; gl_Position = uP*q;
}`;
export const TASSEL_FS = `${COMMON}${LIGHT}
in vec3 vPos, vTan, vNor; in float vK, vS; out vec4 o;
uniform float uGone;
void main(){
  vec3 N = normalize(vNor), T = normalize(vTan+N*(vK-.5)*.25), V = normalize(-vPos), L = normalize(uKey-vPos), H = normalize(L+V);
  float bind = smoothstep(.095, .10, vS)*(1.-smoothstep(.155, .16, vS));
  vec3 alb = mix(vec3(.004, .011, .032), vec3(.020, .052, .128), vK*.8+.1)*(1.-.45*bind);
  float th = dot(T, H), tl = dot(T, L);
  vec3 kd = uKey-vPos; float wrap = max(dot(N, L)*.65+.35, 0.)/(1.+uFall*dot(kd, kd));
  vec3 c = alb*(mix(uAmbLo, uAmbHi, N.y*.5+.5)+uKeyCol*sqrt(max(1.-tl*tl, 0.))*wrap);
  c += uKeyCol*wrap*(vec3(.030, .052, .095)*pow(max(1.-th*th, 0.), 18.)+vec3(.045, .06, .085)*pow(max(1.-th*th, 0.), 90.))*(1.-.6*bind);
  o = vec4(toSrgb(haze(c*.46, vPos)), 1.-uGone);
}`;

// ---------------------------------------------------------------- the flight over the map

export const TREE_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aAt;   // x, y, size, turn
uniform mat4 uP, uM; uniform sampler2D uHeight, uSun; uniform float uRise, uGrow;
out vec3 vPos, vNor; out float vSun, vZ, vUp;
void main(){
  vec2 uv = vec2(aAt.x/1.25+.5, .5-aAt.y/4.75);
  float g = smoothstep(0., 1., uGrow*1.7-fract(aAt.w*3.7)*.7), c = cos(aAt.w), s = sin(aAt.w);
  mat2 r = mat2(c, s, -s, c); vec3 p = aPos; p.xy = r*p.xy;
  vec4 q = uM*vec4(aAt.xy+p.xy*aAt.z*g, texture(uHeight, uv).r*uRise-.004+p.z*aAt.z*g, 1.);
  vPos = q.xyz; vNor = mat3(uM)*vec3(r*aNor.xy, aNor.z); vSun = texture(uSun, uv).r; vZ = p.z; vUp = aNor.z; gl_Position = uP*q;
}`;
export const TREE_FS = `${COMMON}${LIGHT}
in vec3 vPos, vNor; in float vSun, vZ, vUp; out vec4 o;
void main(){
  vec3 N = normalize(vNor), alb = mix(vec3(.010, .026, .018), vec3(.040, .082, .044), vZ);
  float snow = smoothstep(.62, .92, vUp); alb = mix(alb, vec3(.70, .75, .80), snow*.62);
  o = vec4(toSrgb(haze(shade(alb*(.35+.75*vZ), N, N, vPos, .9, 0., .45+.7*vSun), vPos)), 1.);
}`;

// Light, smoke, snow and birds: flat marks that always face the camera.
export const SPRITE_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aLook;   // place and size; kind, strength, phase, stretch
uniform mat4 uP, uM; out vec2 vV; flat out vec4 vLook;
void main(){
  vec4 p = uM*vec4(aAt.xyz, 1.); vec2 at = aV*vec2(1., aLook.w);
  if (aLook.x > 2.5) { float b = aLook.x-3.; at = mat2(cos(b), sin(b), -sin(b), cos(b))*aV; } // a bird leans into its turn
  p.xy += at*aAt.w; vV = aV; vLook = aLook; gl_Position = uP*p; }`;
export const SPRITE_FS = `${COMMON}
in vec2 vV; flat in vec4 vLook; out vec4 o;
float limb(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 q = p-a, e = b-a; float k = clamp(dot(q, e)/dot(e, e), 0., 1.); return length(q-e*k)-mix(ra, rb, k); }
void main(){
  float r = length(vV), a = vLook.y; vec3 c; float solid = 1.;
  if (vLook.x < .5) { a *= pow(max(1.-r, 0.), 3.); c = mix(vec3(1., .42, .12), vec3(1., .92, .80), a); solid = 0.; }
  else if (vLook.x < 1.5) { float n = noise(vV*2.2+vLook.z*9.); a *= smoothstep(1., .1, r)*(.35+.65*n); c = vec3(.62, .57, .52); }
  else if (vLook.x < 2.5) { a *= smoothstep(1., .35, r); c = vec3(.96, .97, 1.); }
  else {
    // a bird seen from behind: each wing curves from the shoulder over the wrist to the tip
    vec2 p = vec2(abs(vV.x), vV.y), wrist = .46*vec2(cos(vLook.z), sin(vLook.z)), tip = wrist+.50*vec2(cos(vLook.w), sin(vLook.w));
    vec2 from = vec2(0.); float d = 9.;
    for (int i = 1; i < 7; i++) {
      float t = float(i)/6.; vec2 to = 2.*t*(1.-t)*wrist+t*t*tip;
      d = min(d, limb(p, from, to, mix(.088, .006, (t-.1667)*(t-.1667)), mix(.088, .006, t*t))); from = to;
    }
    d = min(d, (length((p-vec2(0., -.035))/vec2(.105, .135))-1.)*.105);
    a *= 1.-smoothstep(-.7, .7, d/fwidth(d)); c = vec3(.055, .05, .05);
  }
  a = clamp(a, 0., 1.); o = vec4(c*a, a*solid);
}`;

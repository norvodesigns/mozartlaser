// What the graphics chip runs for the homepage: the room behind, the moon plaque, the other pieces.
// Lengths are inches, colours are linear until the last line of each fragment program.

const COMMON = `
vec3 toLin(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045, c)); }
vec3 toSrgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
// Bright light rolls off instead of clipping, so pale wood keeps its grain under a lamp.
vec3 film(vec3 c){ return mix(c, 1.-.30*exp(-(c-.70)/.30), step(.70, c)); }
`;

// One lamp or window, sky and bounce for everything it doesn't reach, and a soft reflection in the sealer.
const LIGHT = `
uniform vec3 uKey, uKeyCol, uAmbHi, uAmbLo;
uniform float uFall;
float ggx(float nh, float a){ float d = nh*nh*(a*a-1.)+1.; return a*a/(3.1416*d*d); }
vec3 shade(vec3 alb, vec3 N, vec3 P, float rough, float coat){
  vec3 V = normalize(-P), kd = uKey-P, L = normalize(kd), H = normalize(L+V);
  float nl = max(dot(N, L), 0.), near = 1./(1.+uFall*dot(kd, kd));
  float f = .04+.96*pow(1.-max(dot(H, V), 0.), 5.), fr = .04+.5*pow(1.-max(dot(N, V), 0.), 5.);
  vec3 c = alb*(mix(uAmbLo, uAmbHi, N.y*.5+.5)+uKeyCol*nl*near);
  c += coat*near*uKeyCol*nl*f*ggx(max(dot(N, H), 0.), rough*rough);
  vec3 R = reflect(-V, N);
  return c+coat*fr*mix(uAmbLo, uAmbHi*1.4, smoothstep(-.2, .8, R.y));
}
`;

// ---------------------------------------------------------------- what is behind everything

export const ROOM_VS = `
layout(location=0) in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0., 1.); }`;

export const ROOM_FS = `${COMMON}
uniform sampler2D uPhoto, uPage, uStarsMap;
uniform vec2 uView, uPhotoSize, uGlow, uAir; // uAir: how far down the line of words reaches, and how much of this to lay over the picture there
uniform float uNight, uDawn, uPool, uDpr, uPlate, uBlur, uSky, uShadow, uWarm;
uniform vec4 uCover;
uniform vec2 uRect;       // from where to where across the stage the photograph lies
uniform vec3 uPaper, uCam, uWallP, uWallN, uKey, uBgA, uBgB, uHalf;
uniform mat3 uSkyTo;      // from the camera to the patch of sky
uniform mat4 uBoard;
out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr);
  vec3 ray = vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.);
  float far_ = length((px-uGlow)/uView.y);
  vec3 col = mix(uBgA, uBgB, smoothstep(.0, uPool, far_));
  if (uSky > 0.) {
    vec3 d = uSkyTo*ray; vec2 q = d.xy/max(d.z, .05)/1.05;
    vec3 s = texture(uStarsMap, .5+vec2(.5, -.5)*q).rgb; s *= s;
    float in_ = smoothstep(1., .8, max(abs(q.x), abs(q.y)))*step(.05, d.z);
    // beyond the photographed sky, plain stars
    vec2 g = (d.xy/max(abs(d.z), .3)+step(d.z, 0.)*7.)*42., id = floor(g); float h = hash(id);
    vec2 c = fract(g)-.5-(vec2(hash(id+3.1), hash(id+7.7))-.5)*.7;
    vec3 far = vec3(.8, .87, 1.)*step(.86, h)*smoothstep(.10*h, 0., length(c))*(h-.82)*3.;
    s = mix(far, mix(vec3(dot(s, vec3(.33))), s, .72)*.72+far*.6, in_)+vec3(.0030, .0031, .0042);
    s = mix(s, (s.r+s.g+s.b)*vec3(.40, .33, .27)*.8+col*.6, uWarm);
    // quieter where the words are
    if (uAir.x > 0.) s *= mix(.42, 1., smoothstep(.7, 1.9, px.y/uAir.x));
    col = mix(col, s, uSky);
  }
  if (uDawn > 0.) {
    // daylight opens out from behind the plaque until all of it is the page
    float e = mix(-.45, 1.45, uDawn), m = smoothstep(e+.42, e-.42, far_);
    vec3 day = uPaper*mix(1., .93, smoothstep(.2, .9, far_));
    col = mix(col, day, m*m)+vec3(.95, .50, .20)*uPaper*m*(1.-m)*(1.-m)*1.1;
  }
  if (uNight < 1.) {
    // the first screen: the photograph on the page. When the light goes, it goes the way a room does at dusk.
    vec3 room = uPaper;
    if (uPlate > 0.) {
      vec3 P = ray*(dot(uWallP, uWallN)/dot(ray, uWallN)), L = normalize(uKey-P), n = uBoard[2].xyz;
      // the shadow the piece throws on the wall, softer the further it has come away from it
      float k = dot(uBoard[3].xyz-P, n)/dot(L, n); vec3 Q = P+L*k-uBoard[3].xyz;
      vec2 l = abs(vec2(dot(Q, uBoard[0].xyz), dot(Q, uBoard[1].xyz)))-uHalf.xy;
      float w = .10+.16*max(k, 0.), sh = (1.-smoothstep(-w, w, length(max(l, 0.))+min(max(l.x, l.y), 0.)))*step(0., k)*uShadow;
      vec2 uv = (px-uCover.xy)/uCover.z/uPhotoSize; uv.y = abs(uv.y); // the wall goes on above the photograph's edge
      vec3 a = toLin(mix(texture(uPhoto, uv).rgb, texture(uPage, uv).rgb, uBlur));
      a *= mix(vec3(1.), vec3(.60, .565, .55), sh)*mix(1., .93, uBlur);
      room = mix(room, a, uPlate*step(uRect.x, px.x)*step(px.x, uRect.y));
    }
    room *= mix(vec3(1.), vec3(.085, .044, .022)*(1.4-far_), smoothstep(0., .75, uNight));
    col = mix(room, col, smoothstep(.45, 1., uNight));
  }
  o = vec4(toSrgb(col)+(hash(gl_FragCoord.xy)-.5)/255., uAir.x > 0. && uAir.y >= 0. ? uAir.y*(1.-smoothstep(.62, 1.75, px.y/uAir.x)) : 1.);
}`;

// ---------------------------------------------------------------- the moon plaque

export const MOON_VS = `
layout(location=0) in vec2 aXY;
uniform mat4 uP, uM;
uniform sampler2D uHeight;
uniform vec4 uBall;     // where the ground is highest, and how fast it falls away from there
uniform vec2 uLow;      // the lowest and highest ground, inches
uniform float uRelief;
out vec2 vXY, vUv; out vec3 vPos;
void main(){
  vXY = aXY; vUv = vec2(aXY.x/8.+.5, .5-aXY.y/10.);
  vec2 d = aXY-uBall.xy;
  float z = mix(uLow.x, uLow.y, texture(uHeight, vUv).r)*uRelief-dot(d, d)*uBall.z;
  vec4 p = uM*vec4(aXY, z, 1.); vPos = p.xyz; gl_Position = uP*p;
}`;

export const MOON_FS = `${COMMON}${LIGHT}
in vec2 vXY, vUv; in vec3 vPos;
uniform mat4 uM;
uniform sampler2D uFace, uLight, uNear, uPhoto;
uniform vec4 uPatch;    // the part of the face the closer picture covers: left, foot, width, height
uniform float uReal;    // 1 on the real moon, 0 on wood
uniform vec2 uEdge;     // where the one turns into the other, and how gradually
uniform float uClose, uRake, uPhotoMix, uDim;
uniform vec4 uFog;
uniform mat3 uTo;
uniform vec2 uPhotoSize;
out vec4 o;
void main(){
  vec3 face = texture(uFace, vUv).rgb;
  float sun = texture(uLight, vUv).r;
  vec2 q = (vXY-uPatch.xy)/uPatch.zw, m = min(q, 1.-q);
  float in_ = smoothstep(0., .06, min(m.x, m.y));
  sun = mix(sun, texture(uNear, vec2(q.x, 1.-q.y)).r, in_);
  sun = 1.25*pow(sun, 2.2);
  // wood: the photograph's own colour, the sun across it only as strongly as it is asked for
  vec3 R = normalize(uM[2].xyz), alb = face;
  float g = dot(face, vec3(.3, .6, .1)); vec2 px = vec2(1.2/960., 1.2/1200.);
  vec3 n = vec3(vec2(g-dot(texture(uFace, vUv+vec2(px.x, 0.)).rgb, vec3(.3, .6, .1)), dot(texture(uFace, vUv+vec2(0., px.y)).rgb, vec3(.3, .6, .1))-g)*1.1, 1.);
  // close to, the grain is as fine as it is on the real one
  float px1 = fwidth(vXY.y)+fwidth(vXY.x), close = uClose*(1.-smoothstep(.004, .016, px1));
  float grain = noise(vec2(vXY.x*170., vXY.y*9.))*.6+noise(vec2(vXY.x*420., vXY.y*24.))*.4;
  alb *= 1.+close*(grain-.5)*.55;
  n.x += close*(grain-.5)*.5;
  vec3 N = normalize(mat3(uM)*normalize(n));
  vec3 wood = shade(alb, N, vPos, .46, .55);
  wood *= mix(1., .16+1.55*sun, uRake);
  // the same ground as it is up there: grey dust, no air, one hard light
  float edge = uReal*smoothstep(uEdge.x-uEdge.y, uEdge.x+uEdge.y, vXY.y+(noise(vXY*3.)-.5)*.5+(noise(vXY*19.)-.5)*.16);
  float grit = noise(vXY*160.)*.5+noise(vXY*420.)*.3+noise(vXY*1100.)*.2;
  vec3 dust = (max(sun-.016, 0.)*.82+.002)*vec3(1.02, .985, .93)*(.72+.56*grit);
  float d = length(vPos);
  vec3 c = mix(wood, dust, edge);
  // the front of the change glows like wood does under the laser
  float glow = uReal*edge*(1.-edge)*4.;
  c += vec3(1., .30, .055)*glow*glow*.55*(.35+sun);
  c = mix(c, uFog.rgb, uFog.a)*uDim;
  vec3 s = toSrgb(film(c));
  if (uPhotoMix > 0.) { vec3 h = uTo*vec3(vUv, 1.); s = mix(s, texture(uPhoto, h.xy/h.z/uPhotoSize).rgb, uPhotoMix); }
  o = vec4(s, 1.);
}`;

// ---------------------------------------------------------------- any piece: its face, its back and its cut edge

export const PIECE_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor;
uniform mat4 uP, uM; out vec3 vPos, vNor, vL, vLn;
void main(){ vL = aPos; vLn = aNor; vec4 p = uM*vec4(aPos, 1.); vPos = p.xyz; vNor = mat3(uM)*aNor; gl_Position = uP*p; }`;

export const PIECE_FS = `${COMMON}${LIGHT}
in vec3 vPos, vNor, vL, vLn;
uniform sampler2D uAtlas;
uniform vec4 uCell;     // its place among the photographs
uniform vec2 uSize;     // inches
uniform float uChar, uDim;
uniform vec4 uFog;
out vec4 o;
void main(){
  vec2 uv = vec2(vL.x/uSize.x+.5, .5-vL.y/uSize.y);
  vec3 N = normalize(vNor), alb; float coat = .55, rough = .46;
  if (vLn.z > .5) {
    alb = texture(uAtlas, uCell.xy+uv*uCell.zw).rgb;
    // the finest grain catches the light
    vec2 t = vec2(1./2048., 1./1048.); float g = alb.g;
    vec3 n = vec3(g-texture(uAtlas, uCell.xy+uv*uCell.zw+vec2(t.x, 0.)).g, texture(uAtlas, uCell.xy+uv*uCell.zw+vec2(0., t.y)).g-g, 0.);
    N = normalize(N+n.x*.7*cross(vec3(0., 1., 0.), N)+vec3(0., n.y*.7, 0.));
  } else {
    // the edge and the back are the same board: its colour, with the grain running along it
    vec3 wood = textureLod(uAtlas, uCell.xy+mix(vec2(.5), clamp(uv, .06, .94), .82)*uCell.zw, vLn.z < -.5 ? 6. : 4.).rgb;
    float a = noise(vec2(vL.y*(abs(vLn.y) > .5 ? 40. : 1.5)+vL.x*(abs(vLn.y) > .5 ? 1.2 : 26.), vL.z*46.));
    alb = wood*(.62+.42*a);
    if (vLn.z > -.5) alb = mix(alb, vec3(.052, .028, .016)*(.7+.6*a), uChar);
    coat = .2;
  }
  vec3 c = shade(alb, N, vPos, rough, coat);
  c = mix(c*uDim, uFog.rgb, uFog.a);
  o = vec4(toSrgb(film(c)), 1.);
}`;

// ---------------------------------------------------------------- the shadow under a piece, and dust in the lamplight

export const MARK_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aLook; // place and size; kind, strength, flatness
uniform mat4 uP; out vec2 vV; flat out vec4 vLook;
void main(){ vec3 p = aAt.xyz; p.xy += aV*aAt.w*vec2(1., aLook.z); p.z -= aV.y*aAt.w*aLook.w; vV = aV; vLook = aLook; gl_Position = uP*vec4(p, 1.); }`;
export const MARK_FS = `${COMMON}
in vec2 vV; flat in vec4 vLook; uniform vec3 uInk; out vec4 o;
void main(){
  float r = length(vV), a = clamp(1.-r, 0., 1.);
  if (vLook.x < .5) { a = a*a*(3.-2.*a)*vLook.y; o = vec4(uInk*a, a); }
  else { a = pow(a, 1.7)*vLook.y; o = vec4(vec3(1., .80, .55)*a, 0.); }
}`;

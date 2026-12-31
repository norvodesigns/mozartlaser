// What the graphics chip runs for any piece that stands on a shelf in its photograph: the room, the face of the piece, its sawn
// edge, small lights, and the strip the words stand on. The worlds behind the pieces bring their own.
// Lengths are inches, colours are linear until the last line of each fragment program.

export const COMMON = `
vec3 toLin(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045, c)); }
vec3 toSrgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float rr(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q, 0.))+min(max(q.x, q.y), 0.)-r; }
// Bright light rolls off instead of clipping, so pale wood keeps its grain under a lamp.
vec3 film(vec3 c){ return mix(c, 1.-.30*exp(-(c-.70)/.30), step(.70, c)); }
`;

// One lamp or window, sky and bounce for everything it doesn't reach, and a soft reflection in the sealer.
export const LIGHT = `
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

/** The whole screen. */
export const FULL_VS = `
layout(location=0) in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 1., 1.); }`;

// The photograph the piece stands in. While the camera goes in, the wall goes with the piece (uRoam); when the piece comes off its
// shelf, the wall stays where it is and falls out of focus (uBlur).
export const ROOM_FS = `${COMMON}
uniform sampler2D uPhoto, uPage;
uniform vec2 uView, uPhotoSize, uGlow, uRect; // uRect: from where to where across the stage the photograph lies
uniform float uDpr, uPlate, uBlur, uRoam, uShadow, uSoft, uFlat;
uniform vec4 uCover;                          // where the photograph's corner sits, css px, its scale, and where its box begins
uniform vec3 uPaper, uCam, uSunAt, uTint, uFlatA, uFlatB, uHalf;
uniform mat4 uBoard, uRest;
uniform mat3 uTo;
uniform vec3 uLampCol; uniform vec4 uLampAt;    // a small lamp in the photograph: where on the stage, how far it reaches, and how much
out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr);
  vec3 ray = vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.), room = uPaper;
  if (uPlate > 0.) {
    vec3 n = uBoard[2].xyz, at = uBoard[3].xyz;
    vec2 uv = (px-uCover.xy)/uCover.z/uPhotoSize; uv.y = abs(uv.y); float past = 0.;   // the wall goes on above the photograph's edge
    if (uRoam > 0.) {
      vec3 q = ray*(dot(at, n)/min(dot(ray, n), -.02))-at; vec2 l = vec2(dot(q, uBoard[0].xyz), dot(q, uBoard[1].xyz));
      vec3 h = uTo*vec3(l.x/(2.*uHalf.x)+.5, .5-l.y/(2.*uHalf.y), 1.); vec2 w = h.xy/max(h.z, .05)/uPhotoSize; uv = mix(uv, 1.-abs(1.-abs(w)), uRoam);
      vec2 b = max(-w, w-1.); past = uRoam*smoothstep(0., .012, max(b.x, b.y));     // and past its sides too, but not the piece a second time
    }
    vec3 a = toLin(mix(texture(uPhoto, uv).rgb, texture(uPage, uv).rgb, max(uBlur, past)));
    if (uShadow > 0.) {
      // the shadow the piece throws on the wall, softer the further it has come away from it
      vec3 wn = uRest[2].xyz, wp = uRest[3].xyz-wn*1.6, P = ray*(dot(wp, wn)/dot(ray, wn)), L = normalize(uSunAt-P);
      float k = dot(at-P, n)/dot(L, n); vec3 Q = P+L*k-at; float w = .10+.16*max(k, 0.);
      a *= mix(vec3(1.), vec3(.60, .565, .55), (1.-smoothstep(-w, w, rr(vec2(dot(Q, uBoard[0].xyz), dot(Q, uBoard[1].xyz)), uHalf.xy, uHalf.z)))*step(0., k)*uShadow);
    }
    a *= mix(1., .93, uBlur)*(uTint+uLampCol*uLampAt.w*exp(-dot(px-uLampAt.xy, px-uLampAt.xy)/(uLampAt.z*uLampAt.z)));
    room = mix(room, a, uPlate*smoothstep(uRect.x-.5, uRect.x+.5, px.x)*smoothstep(uRect.y+.5, uRect.y-.5, px.x)*smoothstep(0., 1., (px.y-uCover.w)/uSoft));
  }
  if (uFlat > 0.) room = mix(room, mix(uFlatA, uFlatB, smoothstep(0., .62, length((px-uGlow)/uView.y))), uFlat);
  o = vec4(toSrgb(room)+(hash(gl_FragCoord.xy)-.5)/255., 1.);
}`;

// ---------------------------------------------------------------- the piece

export const FACE_VS = `
layout(location=0) in vec2 aXY;
uniform mat4 uP, uM; uniform vec4 uSize;
out vec2 vXY, vUv; out vec3 vPos;
void main(){ vXY = aXY*(uSize.xy+.02); vUv = vec2(vXY.x/(2.*uSize.x)+.5, .5-vXY.y/(2.*uSize.y)); vec4 p = uM*vec4(vXY, 0., 1.); vPos = p.xyz; gl_Position = uP*p; }`;

/** `melt`: how far it has gone, and where from. What it gives way to is drawn before it. */
export const FACE_FS = `${COMMON}${LIGHT}
in vec2 vXY, vUv; in vec3 vPos;
uniform mat4 uM; uniform vec4 uSize;
uniform sampler2D uFace, uPhoto;
uniform sampler2D uOrder; uniform float uOrdered; // which part of the drawing gives way first, where a piece says so
uniform float uPhotoMix, uGrain, uMelt, uCoat, uRim; uniform vec3 uTint; uniform vec2 uPhotoSize, uPx; uniform mat3 uTo;
out vec4 o;
void main(){
  float edge = rr(vXY, uSize.xy, uSize.z), a = clamp(.5-edge/max(fwidth(edge), 1e-5), 0., 1.);
  vec3 alb = texture(uFace, vUv).rgb, k = vec3(.3, .6, .1);
  float g = dot(alb, k); vec3 n = vec3(vec2(g-dot(texture(uFace, vUv+vec2(uPx.x, 0.)).rgb, k), dot(texture(uFace, vUv+vec2(0., uPx.y)).rgb, k)-g)*uGrain, 1.);
  vec3 c = toSrgb(film(shade(alb, normalize(mat3(uM)*normalize(n)), vPos, .46, uCoat)));
  if (uPhotoMix > 0.) { vec3 h = uTo*vec3(clamp(vUv, 0., 1.), 1.); c = mix(c, toSrgb(toLin(texture(uPhoto, h.xy/h.z/uPhotoSize).rgb)*uTint), uPhotoMix); }
  if (uMelt > 0.) { float w = noise(vXY*1.3)*.55+noise(vXY*4.1+7.)*.30+noise(vXY*13.)*.15; if (uOrdered > 0.) w = w*.24+texture(uOrder, vUv).r*.76; float gone = smoothstep(w-.38, w+.38, uMelt*1.76-.38); if (uRim > 0.) gone *= 1.-smoothstep(-uRim-.02, -uRim+.02, edge+(noise(vXY*3.)-.5)*.02); a *= 1.-gone; }
  if (a < .004) discard;
  o = vec4(c, a);
}`;

export const EDGE_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor;
uniform mat4 uP, uM; out vec3 vPos, vNor, vL, vLn;
void main(){ vL = aPos; vLn = aNor; vec4 p = uM*vec4(aPos, 1.); vPos = p.xyz; vNor = mat3(uM)*aNor; gl_Position = uP*p; }`;
export const EDGE_FS = `${COMMON}${LIGHT}
in vec3 vPos, vNor, vL, vLn; uniform float uShown; uniform vec3 uSideA, uSideB; out vec4 o;
void main(){
  float a = abs(vLn.y) > .5 ? noise(vec2(vL.x*9., vL.z*30.))*.6+noise(vec2(vL.x*41., vL.z*70.))*.4 : noise(vec2(vL.y*1.3, (vL.x+vL.z)*24.))*.65+noise(vec2(vL.y*5., (vL.x+vL.z)*70.))*.35;
  o = vec4(toSrgb(film(shade(mix(uSideA, uSideB, a)*(abs(vLn.y) > .5 ? .86 : 1.), normalize(vNor), vPos, .6, .15))), uShown);
}`;

// ---------------------------------------------------------------- small lights, dust, sparks

export const MARK_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aLook; // place and size; colour, and how much it only lies over what is there
uniform mat4 uP; out vec2 vV; flat out vec4 vLook;
void main(){ vec3 p = aAt.xyz; p.xy += aV*aAt.w; vV = aV; vLook = aLook; gl_Position = uP*vec4(p, 1.); }`;
export const MARK_FS = `
in vec2 vV; flat in vec4 vLook; out vec4 o;
void main(){ float a = pow(clamp(1.-length(vV), 0., 1.), 1.7); o = vec4(vLook.rgb*a, vLook.a*a); }`;

// ---------------------------------------------------------------- a candle's flame, on a square that stands on its wick

export const FLAME_VS = `
layout(location=0) in vec2 aXY; uniform mat4 uP; uniform vec4 uAt; out vec2 vV; // where the wick ends, and how high it burns
void main(){ vV = aXY; gl_Position = uP*vec4(uAt.xyz+vec3(aXY.x*.5, aXY.y*.62+.40, 0.)*uAt.w, 1.); }`;
export const FLAME_FS = `${COMMON}
in vec2 vV; uniform float uTime, uMuch; out vec4 o;
void main(){
  float y = (vV.y*.62+.40)/1.02, x = vV.x*.5, t = uTime; if (y < -.12) discard;
  x += (noise(vec2(t*1.7, y*1.6-t*1.1))-.5)*.16*max(y, 0.)+.02*sin(t*2.3)*max(y, 0.);
  float tall = .84+.10*noise(vec2(t*2.6, 3.)), k = y/tall, w = .135*pow(max(1.-k, 0.), .62)*pow(max(k+.10, 0.), .34)*1.55;
  float in_ = smoothstep(w, w*.45, abs(x))*step(0., 1.-k)*smoothstep(-.10, .0, k), core = smoothstep(w*.80, 0., abs(x))*smoothstep(.98, .30, k)*smoothstep(-.02, .22, k);
  vec3 c = mix(vec3(1., .42, .08), vec3(1., .86, .52), core)*in_*(.35+1.1*smoothstep(-.05, .35, k)); c += vec3(.05, .12, .5)*in_*smoothstep(.22, .0, k);
  o = vec4(c*uMuch, in_*.75*uMuch*smoothstep(.0, .3, k));
}`;

// ---------------------------------------------------------------- the flat strip under the words

export const STRIP_FS = `${COMMON}
uniform vec2 uView, uAir; uniform float uDpr; uniform vec3 uPaper; out vec4 o;
void main(){ float y = uView.y-gl_FragCoord.y/uDpr; o = vec4(toSrgb(uPaper)+(hash(gl_FragCoord.xy)-.5)/255., uAir.y*(1.-smoothstep(.72, 1.85, y/uAir.x))); }`;

/** For a first picture that a scene draws itself: the page's own colour, where the photograph's box ends. */
export const MAT_FS = `${COMMON}
uniform vec2 uView, uRect; uniform vec3 uPaper; uniform float uDpr, uTop, uSoft, uMuch; out vec4 o;
void main(){ vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); float in_ = smoothstep(uRect.x-.5, uRect.x+.5, px.x)*smoothstep(uRect.y+.5, uRect.y-.5, px.x)*smoothstep(0., 1., (px.y-uTop)/uSoft); if (in_ >= 1.) discard; o = vec4(toSrgb(uPaper), (1.-in_)*uMuch); }`;

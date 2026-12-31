// What the graphics chip runs for the pieces on the homepage and the page they stand before. The water under them is in
// still-water-shaders, the sea behind the ship board is in sea-shaders. Colours are linear until the last line of each program.

const COMMON = `
vec3 toLin(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045, c)); }
vec3 toSrgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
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
uniform mat4 uP, uM; uniform float uFlip; out vec3 vPos, vNor, vL, vLn; // how far under the camera the water lies, when it is the mirrored piece that is drawn
void main(){ vL = aPos; vLn = aNor; vec4 p = uM*vec4(aPos, 1.); vPos = p.xyz; vNor = mat3(uM)*aNor; if (uFlip > 0.) p.y = -2.*uFlip-p.y; gl_Position = uP*p; }`;

export const PIECE_FS = `${COMMON}${LIGHT}
in vec3 vPos, vNor, vL, vLn;
uniform sampler2D uAtlas, uShipPic; uniform float uOwn; // the ship board has a picture of its own. Both stay where they are for good: a phone that is slow to change a texture between two pieces would show the wrong one
vec4 pic(vec2 uv){ return uOwn > .5 ? texture(uShipPic, uv, -.8) : texture(uAtlas, uv, -.8); } // a shade crisper than the chip would pick: fine lines are what these are about
uniform vec4 uCell;     // its place among the photographs
uniform vec2 uSize, uTexel;
uniform float uChar, uOpen;
uniform vec4 uFog;
uniform float uFall; uniform vec3 uGlow, uTint; // the low sun behind the pieces, where they stand on the water
out vec4 o;
void main(){
  vec2 uv = vec2(vL.x/uSize.x+.5, .5-vL.y/uSize.y);
  vec3 N = normalize(vNor), alb; float coat = .14, rough = .46, whole = 1.; vec3 glow = vec3(0.);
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
      // charred at the edge, with a thin line of ember where it is giving way
      float near = r-front, e = near/.011, on = (1.-rim)*step(.001, uOpen); alb *= mix(1., mix(.10, 1., smoothstep(.0, .055, near)), on);
      glow = (vec3(1., .27, .035)*exp(-e*e)*1.15+vec3(.60, .13, .015)*exp(-max(near, 0.)/.022)*.55*step(0., near))*on;
    }
  } else {
    // the edge and the back are the same board: its colour, with the grain running along it
    vec2 wu = uCell.xy+(uOwn > .5 ? clamp(uv, .03, .97) : mix(vec2(.5), clamp(uv, .06, .94), .82))*uCell.zw; float wl = vLn.z < -.9 ? 6. : 4.; vec3 wood = uOwn > .5 ? textureLod(uShipPic, wu, wl).rgb : textureLod(uAtlas, wu, wl).rgb;
    float a = noise(vec2(vL.y*(abs(vLn.y) > .5 ? 40. : 1.5)+vL.x*(abs(vLn.y) > .5 ? 1.2 : 26.), vL.z*46.));
    alb = wood*(.62+.42*a);
    if (vLn.z > -.9) alb = mix(alb, vec3(.052, .028, .016)*(.7+.6*a), uChar);
    if (vLn.z < -.1 && vLn.z > -.9) alb *= .74; // the slope in under a cutting board, out of the light
    coat = .2;
  }
  vec3 c = shade(alb, N, vPos, rough, coat)*(1.+uFall*(vL.y/uSize.y*1.6-.3))+glow; // the light comes from above, and there is less of it down by the water
  // it comes round the edges: full on what faces up or to it, and as a thread along the rim of the face
  vec2 in_ = uSize*.5-abs(vL.xy); float r_ = min(uSize.x, uSize.y)*.5, m_ = uChar > .5 && uSize.x == uSize.y ? r_-length(vL.xy) : min(in_.x, in_.y);
  c += vLn.z > .5 ? uGlow*exp(-max(m_, 0.)/(uSize.x*.011))*.42 : uGlow*(.35+.65*max(N.y, 0.)+.4*max(N.x, 0.))*(alb*1.6+.25);
  o = vec4(toSrgb(mix(film(c)*uTint, uFog.rgb, uFog.a)), whole);
}`;

/** The page itself, with a hole in it where the board has opened, and the sea behind that. */
export const PAGE_FS = `${COMMON}
uniform vec2 uView; uniform vec3 uCam, uPaper; uniform float uDpr; uniform mat4 uBoard; uniform vec3 uHalf;
out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr);
  vec3 ray = vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.), n = uBoard[2].xyz, P = ray*(dot(uBoard[3].xyz, n)/dot(ray, n))-uBoard[3].xyz;
  vec2 l = abs(vec2(dot(P, uBoard[0].xyz), dot(P, uBoard[1].xyz)))-uHalf.xy+.15;
  o = vec4(toSrgb(uPaper), step(0., max(l.x, l.y)));
}`;

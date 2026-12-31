// What the graphics chip runs for the page of the three plaques: the night sky with a real moon in it, the pictures of the bridge
// and of the clock tower laid back in space by their distances, the fog between the two, and the line of light that engraves.
// The pictures come from web-3d/worlds in mozartlaser-work. Their colours, and all colours here, are light as a screen shows it.

import { COMMON } from './kit-shaders';

/** Places in the engraving's picture (its pixels, y down) and where the camera has gone to since, in metres. A ray through (x, y) goes along (x, -y, -1). */
const VIEW = `
uniform vec2 uView; uniform vec4 uLens;   // the engraving's focal length and middle, and css px to one of its pixels
uniform vec4 uAim;                        // which of its places stands where on the stage
uniform vec3 uGone, uEye; uniform mat3 uTurn; // the camera's own way from there; where it stands in the world, and how it is turned
vec2 stage(vec2 e){ return uAim.zw+(e-uAim.xy)*uLens.w; }
vec4 clip(vec2 px){ return vec4(px.x/uView.x*2.-1., 1.-px.y/uView.y*2., 0., 1.); }
`;

/** Fog that lies over the ground up to a height that isn't the same everywhere. Followed from the eye to whatever is seen: how much of it there is on the way, and how much moonlight that has. */
const FOG = `
uniform sampler2D uNoise; uniform vec4 uFog, uAir; uniform vec3 uSun; // height, how uneven, how soft its top, how thick; metres to one picture of the noise, wind, how far
float fogAt(vec3 p){
  vec2 q = p.xz/uAir.x+vec2(uAir.y, uAir.y*.35); vec4 n = textureLod(uNoise, q+p.y*vec2(.13, .21)/uAir.x, 0.), m = textureLod(uNoise, q*2.7-uAir.y*vec2(.6, .2)+p.y*vec2(-.5, .4)/uAir.x, 0.);
  return smoothstep(0., 1., (uFog.x+uFog.y*((n.r*.65+n.g*.35)*2.-1.)-p.y)/uFog.z)*mix(.30, 1.45, m.g*.55+m.b*.45);
}
vec2 fog(vec3 eye, vec3 d, float far){
  float H = uFog.x+uFog.y, a = 0., b = far, T = 1., L = 0.;
  if (d.y < 0.) a = max(0., (eye.y-H)/max(-d.y, 1e-4)); else if (eye.y > H) return vec2(0.); else b = min(b, (H-eye.y)/max(d.y, 1e-4));
  if (a >= b || uFog.w <= 0.) return vec2(0.);
  b = min(b, a+7./uFog.w); float last = 0.;
  for (int i = 0; i < 12; i++){
    float t = (float(i)+1.)/12., dt = (b-a)*(t*t-last), at = a+(b-a)*(t*t+last)*.5; last = t*t; vec3 p = eye+d*at;
    float s = 1.-exp(-fogAt(p)*uFog.w*dt); L += T*s*exp(-1.7*fogAt(p+uSun*uFog.z*.9)); T *= 1.-s;
  }
  return vec2(1.-T, L/max(1.-T, 1e-3));
}
`;

/** The evening's sky by the height over the horizon and how near the town is: fitted to the light the pictures were rendered in (web-3d/worlds/plates.py). */
const HEAVEN = `
uniform vec4 uMoon; uniform float uHalo, uTown, uVeil; // where it stands on the stage and its radii; its light in the air; how far the fog is all there is to see
vec2 veiled(vec2 f){ return mix(f, vec2(1., .38), uVeil); }
vec3 heaven(float up){ float u = max(up, 0.), e = exp(-u*6.327), g = exp(-u*19.109);
  return max(vec3(.0083, .0247, .0722)*(1.-e)+vec3(.0373, .1182, .3114)*e+vec3(.1425, .118, .052)*exp(-u*15.853)+uTown*(vec3(.4629, .2606, .1259)*g-vec3(.2138, .121, .0844)*g*g), 0.); }
vec3 halo(vec2 px){ float r = length((px-uMoon.xy)/uMoon.z-vec2(.42, 0.)), o = max(r-.62, 0.); return uHalo*(vec3(.24, .29, .38)*exp(-o*3.)+vec3(.050, .064, .098)*exp(-o*.80)+vec3(.009, .013, .023)*exp(-o*.24)); }
vec3 mist(vec2 f, vec2 px){ float r = length(px-uMoon.xy)/uView.y; return mix(vec3(.020, .032, .066), vec3(.120, .165, .270), f.y)+uHalo*vec3(.42, .50, .64)*(.50*exp(-r*14.)+.17*exp(-r*5.)); }
`;

export const SKY_VS = `${VIEW}${FOG}
layout(location=0) in vec2 aXY; out vec3 vRay; out vec2 vFog;
void main(){
  vec2 px = aXY*uView, c = ((px-uAim.zw)/uLens.w+uAim.xy-uLens.yz)/uLens.x; vRay = uTurn*vec3(c.x, -c.y, -1.); vFog = fog(uEye+uTurn*uGone, normalize(vRay), uAir.z); gl_Position = clip(px);
}`;

export const SKY_FS = `${COMMON}
uniform sampler2D uNoise, uDisc; uniform vec2 uView; uniform float uDpr, uTime, uAround, uDawn, uIn, uStars; uniform vec3 uDusk; uniform vec4 uLens, uAim, uDiscAt; // where its picture begins, and how far it reaches
// First the dark closes round the wooden moon until nothing else is left of its plaque (uAround), then the night's blue comes up in it (uDawn), and then the night goes into the moon, from its shadow to its bright edge (uIn).
${HEAVEN}
in vec3 vRay; in vec2 vFog; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr), q = (px-uMoon.xy)/uMoon.zw; vec3 d = normalize(vRay), c = heaven(d.y); float r = length(q);
  // the wooden moon as it was measured on the engraving, and how far the night has come into it
  float in_ = smoothstep(1.004, .990, length(vec2(q.x*.8539+.1394, q.y*.9802-.0175)))*smoothstep(-.235, -.13, q.x+.03*noise(q*23.)), gone = smoothstep(0., .42, uIn*1.5-.06-(clamp(q.x, -1., 1.)*.42+.40+.16*noise(q*7.)+.08*noise(q*31.)));
  // stars, as large as they are however near the camera comes
  vec2 e = (px-uAim.zw)/uLens.w+uAim.xy; float star = 0.;
  if (uStars > 0.) for (int i = 0; i < 2; i++){ float size = i < 1 ? 19. : 47.; vec2 g = e/size+float(i)*17.3, id = floor(g), at = fract(g)-.5-(vec2(hash(id+3.1), hash(id+7.7))-.5)*.8; float h = hash(id+.7), big = i < 1 ? .55 : .95; star += step(.80, h)*smoothstep(big, big*.25, length(at)*size*uLens.w)*(i < 1 ? .05+.9*(h-.80) : .12+22.*(h-.80)*(h-.80))*(.8+.2*sin(uTime*(1.+2.*h)+h*40.)); }
  c += vec3(.80, .88, 1.)*star*uStars*smoothstep(.10, .45, d.y)*step(1., r)*(1.-.8*exp(-max(r-1., 0.)*.5));
  // thin cloud, high up, that the moon shines through
  vec2 k = d.xz/(d.y+.18)*.23+vec2(uTime*.0016, uTime*.0006); float n = texture(uNoise, k).r*.55+texture(uNoise, k*2.3+.3).g*.30+texture(uNoise, k*5.1).b*.15, w = smoothstep(.47, .80, n)*smoothstep(.05, .30, d.y);
  vec3 glow = halo(px); c = mix(c, c*.75+vec3(.012, .018, .032)+glow*.9, w*.65)+glow*(1.-.25*w);
  vec2 t = vec2((q.x-uDiscAt.x)/(uDiscAt.y-uDiscAt.x), (q.y+uDiscAt.y)/(2.*uDiscAt.y)); vec2 fx = dFdx(t), fy = dFdy(t);
  if (t.x > 0. && t.x < 1. && t.y > 0. && t.y < 1.) { vec3 l = textureGrad(uDisc, t, fx, fy).rgb*gone; c += l*vec3(1.10, 1.04, .94)*(1.-.45*w)-glow*.80*gone*smoothstep(1.005, .985, r)*smoothstep(.0, .20, q.x+.22*sqrt(max(1.-q.y*q.y, 0.))); }
  vec2 f = veiled(vFog); c = c*(1.-f.x)+mist(f, px)*f.x;
  o = vec4(toSrgb(mix(uDusk, c, uDawn))+(hash(gl_FragCoord.xy)-.5)/200., mix(uAround, 1., gone)*(1.-in_*(1.-gone)));
}`;

/** A picture on a fine net. Each point of it is as far away as it was, so it moves as it would when the camera does. */
export const FAR_VS = `${VIEW}${FOG}
layout(location=0) in vec2 aXY; uniform sampler2D uFar; uniform vec4 uBox, uPart, uFlat; // where on the engraving it lies; which part of the sheet it is, and how near white is; the upright or level plane that the bridge, or the water, lies in: exact, where the picture of distances has steps
out vec2 vUv, vE; out vec2 vFog; out float vUp;
void main(){
  vec2 e = mix(uBox.xy, uBox.zw, aXY), c = (e-uLens.yz)/uLens.x; vUv = vec2(aXY.x, mix(uPart.x, uPart.y, aXY.y)); vE = e;
  float q = textureLod(uFar, vUv, 0.).r/uPart.z;
  if (uFlat.w != 0.) { float p = max(dot(uFlat.xyz, uTurn*vec3(c.x, -c.y, -1.))/uFlat.w, 0.); q = p+max(q-p-.0004, 0.)*uPart.w; }
  vec3 v = vec3(c.x, -c.y, -1.)-uGone*q, way = uTurn*v; vec2 s = vec2(v.x, -v.y)/max(-v.z, .05);
  vec3 d = normalize(way); vFog = fog(uEye+uTurn*uGone, d, min(length(way)/max(q, 1e-5), uAir.z)); vUp = d.y; gl_Position = clip(stage(s*uLens.x+uLens.yz));
}`;

/** Laid over what is there as light over light, not as paint: what is there is known well enough (the sky, and for what is near, the picture behind it) to reckon it. */
export const FAR_FS = `${COMMON}
uniform sampler2D uCol, uCut; uniform vec2 uView; uniform float uDpr, uMuch; uniform vec4 uBox, uPart, uBack; // the part of the sheet with what is behind it: where it begins on the engraving, and in the sheet
${HEAVEN}
in vec2 vUv, vE; in vec2 vFog; in float vUp; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); vec3 c = texture(uCol, vUv).rgb, behind = heaven(vUp)+halo(px), m = mist(veiled(vFog), px); float a = texture(uCut, vUv).r, f = veiled(vFog).x;
  if (uBack.w > uBack.z) { vec2 b = vec2(vUv.x, mix(uBack.z, uBack.w, (vE.y-uBack.x)/(uBack.y-uBack.x))); if (b.y > uBack.z) behind = behind*(1.-texture(uCut, b).r)+texture(uCol, b).rgb; }
  m += textureLod(uCol, vUv, 5.5).rgb*2.6*f*(1.-f)*(1.-f); behind = mix(behind, m, f); a *= uMuch; c = (c*(1.-f)+m*f*a)*mix(1., uMuch, step(a, .001));
  o = vec4(toSrgb(c+behind*(1.-a))-toSrgb(behind)*(1.-a), a);
}`;

/** The beam that engraves, on its way down the picture: a line of light, and brightest where it is just now. */
export const BEAM_FS = `${COMMON}
uniform vec2 uView, uSide; uniform float uDpr, uAt, uTime, uMuch; out vec4 o; // from where to where the wood lies, and how far down the beam is
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); float y = px.y-uAt, d = abs(y), w = uSide.y-uSide.x, x = uSide.x+w*abs(fract(uTime*.83)*2.-1.), on = smoothstep(uSide.x-1., uSide.x+1., px.x)*smoothstep(uSide.y+1., uSide.y-1., px.x), near = length(vec2((px.x-x)*.22, y));
  float wide = smoothstep(uSide.x-30., uSide.x+110., px.x)*smoothstep(uSide.y+30., uSide.y-110., px.x);
  float grain = .75+.25*noise(vec2(px.x*.35, floor(uTime*24.)*7.)), up = step(y, 0.);
  vec3 c = vec3(1., .46, .13)*(exp(-d*1.15)*1.1*grain*on+(exp(-d*.16)*.13+exp(-d*.034)*.034)*mix(wide*.6, on, up))+vec3(1., .80, .52)*(exp(-near*.50)*1.1+exp(-near*.10)*.18)*mix(.35, 1., on);
  o = vec4(toSrgb(c*uMuch), clamp(exp(-d*1.15)*on*uMuch, 0., 1.)*.6);
}`;

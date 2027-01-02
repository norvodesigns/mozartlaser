// What the graphics chip runs for a rendered film on the page: the film itself, and the looks that whatever is drawn
// beside it shares with it. Colours are linear until the last line of each program.

export const FULL_VS = `
layout(location=0) in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0., 1.); }`;

export const LOOKS = `
vec3 toLin(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045, c)); }
vec3 toSrgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }
float grain(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
uniform vec2 uView; uniform float uDpr, uNight, uHor; uniform vec4 uRect, uEnds, uSides; uniform vec3 uPaper;
vec2 here(){ return vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); }
// the picture comes out of the page's own colour and goes back into it, on every side
float there(vec2 p){ return smoothstep(uEnds.x, uEnds.y, p.y)*(1.-smoothstep(uEnds.z, uEnds.w, p.y))*smoothstep(uSides.x, uSides.x+uSides.z, p.x)*(1.-smoothstep(uSides.y-uSides.z, uSides.y, p.x)); }
// The dark page shows the same evening after sundown: the sky, and the water that mirrors it, keep their light only along the
// horizon; wood and sails stand in the last of it. How far down the picture, and where its horizon is, go from 0 to 1.
vec3 woodAt(vec3 l){ return pow(l, vec3(1.12))*vec3(.60, .40, .27); }
vec3 skyAt(vec3 l, float y){ return l*mix(vec3(.05, .028, .026), vec3(.67, .263, .111), exp(-pow(clamp((uHor-y)/uHor, 0., 1.)/.30, 1.25))); }
float airy(vec3 l){ float m = max(l.r, max(l.g, l.b)), s = (m-min(l.r, min(l.g, l.b)))/max(m, 1e-4); return (1.-smoothstep(.30, .62, s))*smoothstep(.22, .62, m); }
vec3 dusk(vec3 l, float y){ return mix(woodAt(l), skyAt(l, y), airy(l)); }
vec3 look(vec3 l, float y){ return uNight > .5 ? dusk(l, y) : l; }
vec4 shown(vec3 l, vec2 p, float a){ return vec4(toSrgb(mix(uPaper, l, there(p)))+(grain(gl_FragCoord.xy)-.5)/255., a); }
`;

/**
 * Two pictures of the film next to one another in time, and how far it is from the one to the other. The net says where
 * everything goes on the way, so both are slid to this moment before one is laid over the other: nothing is seen twice.
 */
const SLIDE = `
uniform sampler2D uA, uB, uNet; uniform float uK, uAll, uSlide; out vec4 o; vec2 ua, ub;
// what comes into the picture from outside is only on one of the two
float inside(vec2 p){ vec2 d = max(-p, p-1.); return 1.-smoothstep(0., .012, max(d.x, d.y)); }
vec3 moment(vec2 c){
  vec2 v = uSlide > .5 ? texture(uNet, c).rg : vec2(0.); ua = c-uK*v; ub = c+(1.-uK)*v;
  float wa = (1.-uK)*(inside(ua)+1e-3), wb = uK*(inside(ub)+1e-3); return mix(texture(uA, ua).rgb, texture(uB, ub).rgb, wb/(wa+wb));
}`;

/** The homepage's: it comes out of the page's colour on every side, and where it is narrower than the stage it can lie softly on what is drawn there already. */
export const FILM_FS = `${LOOKS}${SLIDE}
uniform float uOver;
vec3 pic(vec2 a, vec2 b){ return uK < .5 ? texture(uA, a).rgb : texture(uB, b).rgb; }
// where something stands against the sky, the two have run together in a pixel or so, which after sundown would be a pale outline: the darker side wins there
vec3 edged(vec3 l, vec2 ua, vec2 ub, float y){
  vec2 e = 1.3/vec2(textureSize(uA, 0)); float a0 = 1., a1 = 0.; vec3 d = l;
  for (int i = 0; i < 4; i++) { vec2 s = (i < 2 ? vec2(float(i*2-1), 0.) : vec2(0., float(i*2-5)))*e; vec3 n = toLin(pic(ua+s, ub+s)); float a = airy(n); a0 = min(a0, a); a1 = max(a1, a); d = min(d, dusk(n, y)); }
  return mix(l, d, smoothstep(.15, .5, a1-a0));
}
void main(){
  vec2 p = here(), uv = (p-uRect.xy)/uRect.zw; float e = min(uv.x, 1.-uv.x), a = uAll*mix(1., smoothstep(0., .07, e), uOver);
  vec3 l = look(toLin(moment(clamp(uv, 0., 1.))), uv.y); if (uNight > .5) l = edged(l, ua, ub, uv.y); o = shown(l, p, a); if (e < 0. || uv.y < 0. || uv.y > 1.) o.rgb = toSrgb(uPaper);
}`;

const PLACE = `
uniform vec2 uView; uniform float uDpr; uniform vec4 uRect;
vec2 here(){ return vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); }
float grain(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }`;
// seen between uSeen.x and .z, and .y and .w, and over uSoft it melts into what is there already: to the left, the top, the right, the bottom
const SEEN = `
uniform vec4 uSeen, uSoft;
float seen(vec2 p){ return smoothstep(uSeen.x, uSeen.x+uSoft.x, p.x)*smoothstep(uSeen.y, uSeen.y+uSoft.y, p.y)*(1.-smoothstep(uSeen.z-uSoft.z, uSeen.z, p.x))*(1.-smoothstep(uSeen.w-uSoft.w, uSeen.w, p.y)); }`;
/** A piece's own film: as it is, over whatever is drawn there already. uFlame: a little more or less of whatever a flame lights. */
export const PIECE_FILM_FS = `${PLACE}${SLIDE}${SEEN}
uniform float uFlame;
void main(){ vec2 p = here(); vec3 c = moment(clamp((p-uRect.xy)/uRect.zw, 0., 1.)); c *= 1.+uFlame*smoothstep(0., .45, c.r-c.b); o = vec4(c+(grain(gl_FragCoord.xy)-.5)/255., uAll*seen(p)); }`;
/** The photograph it begins and ends with. */
export const PHOTO_FS = `${PLACE}${SEEN}
uniform sampler2D uPhoto; uniform float uAll; out vec4 o;
void main(){ vec2 p = here(); o = vec4(texture(uPhoto, clamp((p-uRect.xy)/uRect.zw, 0., 1.)).rgb, uAll*seen(p)); }`;
/** The strip the words stand on: one flat colour, gone by the time the picture begins. uAir: how far down the line of words reaches, and how much of the strip there is. */
export const STRIP_FS = `${PLACE}
uniform vec2 uAir; uniform vec3 uColour; out vec4 o;
void main(){ float y = here().y/uAir.x; o = vec4(uColour+(grain(gl_FragCoord.xy)-.5)/255., uAir.y*(1.-smoothstep(.74, 1.85, y))); }`;

// What the graphics chip runs for the still water under the pieces (still-water). The sky is a picture as bright as it is
// shown, once for the light page and once for the dark one (web-3d/ship/opensky.py in mozartlaser-work); the water works
// out what it mirrors, in linear light.

/** How many pieces make rings on the water. */
export const FEET = 5;

const LIN = `
vec3 toLin(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045, c)); }
vec3 toSrgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }`;

export const WATER_FS = `${LIN}
uniform vec2 uView, uEnds; uniform vec4 uCam; uniform vec3 uPaper; uniform float uDpr, uNight, uThere, uT;
uniform vec4 uFeet[${FEET}]; uniform float uStir[${FEET}];
uniform sampler2D uSky, uMirror; uniform highp sampler2D uChop, uRipple; out vec4 o;
float grain(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
// the sky in a direction, given as how far sideways and up for one ahead. The picture holds 52 degrees either side, and the height finer near the water
vec3 sky(vec2 d, float soft){
  float az = degrees(atan(d.x)), el = degrees(atan(max(d.y, 0.), sqrt(1.+d.x*d.x))), v = 1.-sqrt(clamp(el/32., 0., 1.));
  return toLin(textureLod(uSky, vec2(az/104.+.5, (clamp(v, .01, .985)+uNight)*.5), soft).rgb);
}
// round a foot the water stands in rings, and they run outwards. How steep they are, and how near the foot is
vec2 rings(vec2 p, out float near){
  vec2 s = vec2(0.); near = 99.;
  for (int i = 0; i < ${FEET}; i++) {
    vec4 e = uFeet[i]; vec2 ab = e.zw-e.xy, q = p-e.xy-ab*clamp(dot(p-e.xy, ab)/max(dot(ab, ab), 1e-3), 0., 1.); float d = length(q)+1e-3; near = min(near, d-min(uStir[i], 0.)); // less than none: it has been lifted out
    s += q/d*max(uStir[i], 0.)*(cos(d*2.6-uT*2.3)*exp(-d*.20)+.6*cos(d*4.7-uT*3.4+1.)*exp(-d*.42))*smoothstep(0., .5, d);
  }
  return s;
}
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr), d = vec2(px.x-uCam.y, uCam.z-px.y)/uCam.x; vec3 page = uPaper, c;
  if (d.y >= 0.) c = sky(d, 0.);
  else {
    // where on the water this is, and how it slopes there
    float z = uCam.w/-d.y; vec2 p = vec2(d.x*z, -z); vec3 V = normalize(vec3(-d.x, -d.y, 1.));
    vec2 q = p*.115+vec2(uT*.035, 0.);
    vec4 a = texture(uChop, q/47.*2.2+vec2(uT*.0012, uT*.0021)), b = texture(uRipple, vec2(q.x*.731+q.y*.682, q.y*.731-q.x*.682)/5.3);
    float near, calm = mix(1., .55, smoothstep(60., 400., z)); vec2 sl = (a.xy*.26+vec2(b.x*.731-b.y*.682, b.y*.731+b.x*.682)*.24)*calm+rings(p, near);
    float rough = sqrt(max(0., (a.w-dot(a.xy, a.xy))*.068+(b.w-dot(b.xy, b.xy))*.058)*calm*calm+.00002);
    vec3 N = normalize(vec3(-sl.x, 1., -sl.y)), R = reflect(-V, N); R.y = abs(R.y)+.004;
    float F = mix(.20, 1., pow(1.-clamp(dot(N, V), 0., 1.), 2.6));
    // what it mirrors: the sky, and the pieces over it, pulled about by the slope
    vec3 m = sky(vec2(R.x, R.y)/max(-R.z, .05), 1.5+rough*22.);
    vec2 s = (px+vec2(-sl.x, sl.y*2.4)*uCam.x*min(.26, near/z*1.05+.012))/uView; vec4 g = textureLod(uMirror, vec2(s.x, 1.-s.y), clamp(rough*38., 0., 3.5));
    m *= mix(vec3(1., .97, .92), vec3(1., .91, .80), uNight); m = m*(1.-g.a)+toLin(g.rgb/max(g.a, .01))*g.a*.88;
    vec3 deep = mix(page*vec3(.80, .77, .73), vec3(.0040, .0030, .0025), uNight);
    c = mix(deep, m, F);
    // the sun's path: a soft lane, and a spark on every facet that happens to face it
    vec3 S = normalize(vec3(.1305, .0367, -.991)), H = normalize(V+S); float lane = pow(max(dot(N, H), 0.), mix(900., 260., clamp(rough*14., 0., 1.)));
    vec4 k = textureLod(uRipple, p*.115/2.1+vec2(uT*.03, -uT*.02), 0.); vec3 Nk = normalize(vec3(-(sl.x+k.x*.9), 1., -(sl.y+k.y*.9))); float glint = pow(max(dot(Nk, H), 0.), 5200.)*smoothstep(260., 24., z);
    c += mix(vec3(1., .80, .52)*.35, vec3(1., .42, .13)*.62, uNight)*lane*(1.-g.a*.9)+mix(vec3(1., .95, .86)*.9, vec3(1., .62, .30)*1.7, uNight)*glint*(1.-g.a);
    // dark where a foot stands in it, with a thread of light along the edge
    c *= 1.-.5*exp(-near*near*5.); c += mix(vec3(1., .93, .84)*.10, vec3(1., .5, .2)*.12, uNight)*exp(-pow((near-.42)*5., 2.));
    // and away into the light along the horizon
    c = mix(c*mix(1., .80, smoothstep(60., 500., z)), sky(vec2(d.x, .012), 2.), .45*(1.-exp(-max(z-200., 0.)/2600.)));
  }
  c *= mix(mix(vec3(1.), vec3(1., .55, .30), uNight), vec3(1.), uThere); // the light comes and goes warm
  float h = uEnds.y-uEnds.x, on = smoothstep(uEnds.x, uEnds.x+h*.17, px.y)*(1.-smoothstep(uEnds.y-h*.16, uEnds.y, px.y))*uThere;
  o = vec4(toSrgb(mix(page, c, on))+(grain(gl_FragCoord.xy+fract(uT))-.5)/255., 1.);
}`;

export const FAR_VS = `
layout(location=0) in vec2 aAt; uniform vec4 uBox; uniform vec2 uView; uniform float uRoll; out vec2 vUv;
void main(){ vUv = vec2(aAt.x, 1.-aAt.y); vec2 p = (aAt-vec2(.5, 0.))*uBox.zw; p += uRoll*vec2(p.y, -p.x); p = vec2(uBox.x+p.x, uBox.y-p.y); gl_Position = vec4(p.x/uView.x*2.-1., 1.-p.y/uView.y*2., 0., 1.); }`;
export const FAR_FS = `${LIN}
in vec2 vUv; uniform sampler2D uFar; uniform float uNight, uThere; out vec4 o;
void main(){ vec4 t = texture(uFar, vUv, -.5); float l = dot(t.rgb, vec3(.3, .6, .1)), a = t.a*uThere*mix(1., .55, smoothstep(.93, 1., vUv.y));
  vec3 c = mix(mix(vec3(.40, .33, .28), vec3(.93, .85, .77), l), mix(vec3(.050, .022, .014), vec3(.42, .19, .09), l*l), uNight); o = vec4(c*a, a); }`;

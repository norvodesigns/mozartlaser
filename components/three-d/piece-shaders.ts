// What the graphics chip runs for any piece in the shop: the same materials as the Adventurer's Bookmark,
// with the piece's size, its drawing and the world round it handed in. A piece is measured in units: a
// bookmark's unit is an inch, and a larger piece is scaled so that it is about as long as a bookmark.
// Colours are linear until the last line of each fragment program.

export { CORD_VS, SPRITE_FS, SPRITE_VS, TASSEL_VS } from './shaders';

const COMMON = `
uniform vec4 uSize;      // half its width and height, its corners, how thick it is
uniform vec3 uHole;      // where the hole for the cord is, and its size; none if nought
vec3 toLin(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045, c)); }
vec3 toSrgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }
float rr(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q, 0.))+min(max(q.x, q.y), 0.)-r; }
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
vec2 toUv(vec2 p){ return vec2(p.x/(2.*uSize.x)+.5, .5-p.y/(2.*uSize.y)); }
// something that travels up the piece, letter after letter: how far it has got, and over what length it comes in
uniform vec2 uWave;
float reached(float y){ return smoothstep(uWave.x+uWave.y, uWave.x, y); }
`;

// The sky over the piece, seen along \`b\`: x across it, y up its length, z off its face.
const DOME = `
uniform vec3 uHorizon, uMid, uZenith, uSunCol, uSunB;
uniform vec3 uBand;      // where the colours meet, and how tight the light is round the sun
vec3 dome(vec3 b){
  float el = b.z;
  vec3 s = mix(uHorizon, uMid, smoothstep(0., uBand.x, el)); s = mix(s, uZenith, smoothstep(uBand.x*.6, uBand.y, el));
  float d = max(dot(b, uSunB), 0.);
  return s+uSunCol*(.42*pow(d, uBand.z)+.30*pow(d, uBand.z*9.));
}
`;

const LIGHT = `
uniform vec3 uKey, uKeyCol, uAmbHi, uAmbLo;   // the main light, in front of the camera; what comes from above and below
uniform float uFall;      // a lamp close by fades across the wood; a window doesn't
uniform vec3 uLamp, uLampCol; uniform float uReach;   // a small light in the scene itself, and how far it carries
uniform vec4 uFog;      // colour, amount
uniform vec2 uFogFrom;  // how far away the air starts to show, and how thick it is
float lit = 1.;          // how much of the small light gets past whatever stands in its way
float ggx(float nh, float a){ float d = nh*nh*(a*a-1.)+1.; return a*a/(3.1416*d*d); }
vec3 shade(vec3 alb, vec3 N, vec3 Nc, vec3 P, float rough, float coat, float sun){
  vec3 V = normalize(-P), L = normalize(uKey-P), H = normalize(L+V);
  float nl = max(dot(N, L), 0.), up = N.y*.5+.5; vec3 kd = uKey-P, tone = mix(vec3(1.), alb/max(max(alb.r, alb.g), .02), .85);
  sun /= 1.+uFall*dot(kd, kd);
  vec3 c = alb*(mix(uAmbLo, uAmbHi, up) + uKeyCol*nl*sun);
  float f = .04+.96*pow(1.-max(dot(H, V), 0.), 5.);
  c += uKeyCol*sun*nl*f*ggx(max(dot(N, H), 0.), rough*rough)*.55*tone;   // the sheen on stained wood is the wood's own colour
  float nlc = max(dot(Nc, L), 0.), fr = .04+.5*pow(1.-max(dot(Nc, V), 0.), 5.);
  c += coat*sun*uKeyCol*nlc*f*ggx(max(dot(Nc, H), 0.), .12)*.30*mix(vec3(1.), tone, .6);
  vec3 R = reflect(-V, Nc);
  c += coat*fr*.30*tone*mix(uAmbLo, uAmbHi*1.6, smoothstep(-.2, .8, R.y));
  if (uReach > 0.) {
    vec3 d = uLamp-P; float r2 = dot(d, d); vec3 l = d/sqrt(r2);
    float a = lit/(1.+r2/(uReach*uReach)*6.);
    c += alb*uLampCol*max(dot(N, l)*.85+.15, 0.)*a;
    c += coat*uLampCol*ggx(max(dot(Nc, normalize(l+V)), 0.), .16)*.012*a;
  }
  return c;
}
vec3 haze(vec3 c, vec3 P){ float d = max(length(P)-uFogFrom.x, 0.); return mix(c, uFog.rgb, uFog.a*(1.-exp(-d*d*uFogFrom.y))); }
`;

// ---------------------------------------------------------------- the picture behind

export const PLATE_VS = `
layout(location=0) in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0., 1.); }`;

/** The same, as far away as anything can be. */
export const FAR_VS = PLATE_VS.replace('0., 1.)', '1., 1.)');

export const PLATE_FS = `${COMMON}${DOME}
uniform sampler2D uPhoto, uPage, uCut;
uniform vec2 uView, uPhotoSize;
uniform float uDpr, uPlate, uBlur, uSky, uStars, uShadow, uTime, uOpen;
uniform float uRoam;     // 0: the photo as it was taken. 1: it lies on the page's own plane, and the camera moves over it
uniform mat3 uTo;        // the piece's own face to photo pixels
uniform vec3 uDay;       // the light on the page: 1 is the photo's own
uniform vec4 uFog; uniform vec2 uFogFrom; uniform float uFocus; // the air between, and how far off it is sharp
uniform vec4 uCover;     // where the photo's corner sits, css px, and its scale
uniform vec4 uRect;      // the part of the stage the photo fills
uniform vec3 uCam;       // focal length and centre, css px
uniform mat3 uFrom;      // photo pixels to the piece's own face
uniform mat4 uBoard;
uniform vec4 uKnot;      // the cord's knot in the photo, in photo pixels
uniform float uGone;     // the piece has been taken off the page
uniform vec3 uPageP, uPageN, uKey, uBgA, uBgB, uSunDir;
uniform float uWall, uSoft;
uniform mat3 uTurn;      // which way is up in the sky, for a piece held upright
uniform vec4 uLand;      // how much of these there is: hills far off, cloud, a floor; and which floor (0 cloud, 1 sea, 2 snow, 3 a room of books, 4 a wood in the sun)
uniform vec2 uGlow, uAir; // uAir: how far down the plain strip for the words reaches, and how much of it there is
uniform vec3 uTassel[8]; uniform float uCord;
uniform vec3 uLamp, uLampCol, uAmbHi, uKeyCol; uniform float uReach;
out vec4 o;
// a wall of books, out of focus, in the light of a lamp somewhere below it
vec3 shelves(vec3 b){
  float az = atan(b.x, b.y), el = b.z/max(length(b.xy), .05); vec3 c = vec3(.007, .0042, .0025);
  float y = el*4.4+.62, row = floor(y), fy = fract(y), x = az*13.+row*3.7, k = floor(x), fx = fract(x), h = hash(vec2(k, row));
  float w = .34, book = smoothstep(0., w, fx)*smoothstep(1., 1.-w, fx)*smoothstep(.02, .18, fy)*smoothstep(.72+.22*h, .50+.22*h, fy);
  vec3 a = mix(vec3(.105, .026, .012), vec3(.030, .032, .016), step(.55, hash(vec2(k, row+9.)))); a = mix(a, vec3(.120, .064, .024), step(.70, h)); a = mix(a, vec3(.022, .020, .024), step(.84, hash(vec2(k+4., row))));
  c = mix(c, a*(.35+.8*hash(vec2(k, row+2.)))*(1.+.8*smoothstep(.10, .0, abs(fy-.30-.2*h))), book); c += vec3(.034, .016, .007)*smoothstep(.12, .0, abs(fy-.01));
  return c*(1.5*exp(-max(el, 0.)*1.7)+.10)*smoothstep(-.35, .05, el)+vec3(.62, .27, .08)*.11*exp(-pow(length(vec2(az*.7, el-.05))/.50, 2.));
}
// leaves against the sun, far out of focus
vec3 grove(vec3 b){
  float el = asin(clamp(b.z, -1., 1.)), az = atan(b.x, b.y); vec3 c = mix(uZenith, uMid, smoothstep(-.9, .7, el)); c = mix(c, uZenith*.45, smoothstep(.1, -.9, el)*.7);
  c *= .30+1.35*noise(vec2(az, el)*2.1+3.);
  for (int k = 0; k < 3; k++) {
    float f = 3.4+float(k)*2.3; vec2 g = vec2(az, el)*f+vec2(float(k)*7.3, sin(uTime*.13+float(k))*.12), id = floor(g); float h = hash(id+float(k)*17.);
    float d = length(fract(g)-.5-(vec2(hash(id+3.1), hash(id+7.7))-.5)*.35), r = .15+.17*h;
    c += mix(uHorizon, uSunCol, hash(id+1.7))*step(.42, h)*smoothstep(r, r-.05, d)*(.55+.45*smoothstep(r*.4, r, d))*(.05+.20*h*h)*(.8+.2*sin(uTime*(.5+h)+h*40.));
  }
  c *= .62;
  float s = max(dot(b, uSunB), 0.); return c+uSunCol*(.26*pow(s, uBand.z)+.9*pow(s, uBand.z*14.));
}
void main(){
  vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr);
  // the words stand on one flat colour, and the picture has gone before it gets to them
  if (uAir.x < 0.) { o = vec4(toSrgb(uBgA), uAir.y); return; }
  if (uAir.x > 0.) { o = vec4(toSrgb(uBgA)+(hash(gl_FragCoord.xy)-.5)/255., uAir.y*(1.-smoothstep(.72, 1.85, px.y/uAir.x))); return; }
  vec3 ray = vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.);
  vec3 col = mix(uBgA, uBgB, smoothstep(.05, .95, length((px-uGlow)/uView.y)));
  if (uSky > 0.) {
    vec3 r = normalize(ray), b = uTurn*(r*mat3(uBoard)); float el = b.z, az = atan(b.x, b.y);
    vec3 s;
    if (uLand.w > 3.5) s = grove(b); else if (uLand.w > 2.5) s = shelves(b);
    else {
      s = dome(b);
      if (uLand.y > 0.) {
        float cl = noise(vec2(az*3.+el*2.+uTime*.01, el*34.))*noise(vec2(az*9., el*70.+4.));
        s += (uSunCol*.55+uMid*.25)*smoothstep(.22, .55, cl)*smoothstep(.10, .20, el)*(1.-smoothstep(.34, .52, el))*uLand.y;
      }
      if (uStars > 0.) {
        vec2 g = vec2(az, b.z*1.2)*34.; vec2 id = floor(g); float h = hash(id);
        vec2 c = fract(g)-.5-(vec2(hash(id+3.1), hash(id+7.7))-.5)*.7; float tw = .75+.25*sin(uTime*(1.+h*3.)+h*60.);
        s += uStars*tw*step(.80, h)*smoothstep(.13*h, .0, length(c))*smoothstep(.05, .34, el)*(h-.74)*5.*vec3(.92, .96, 1.);
        s += uStars*uSunCol*.10*smoothstep(.45, .9, noise(vec2(az*2.4+el*1.7, el*2.3-az*1.1)*1.7))*smoothstep(.1, .5, el);
      }
      // ranges on ranges, paler the further off (none in the air behind the words)
      for (int i = 0; i < 3 && uLand.x > 0.; i++) {
        float k = float(i), f = 7.+k*2.5, x = az*f+k*13.7;
        float top = (.135-.045*k+(.115-.018*k)*(.60*(1.-abs(noise(vec2(x, k))*2.-1.))+.26*noise(vec2(x*2.7, k+4.))+.09*noise(vec2(x*7.1, k+9.))-.5))*uLand.x;
        vec3 rc = mix(uHorizon*vec3(.80, .72, .74), uMid*vec3(.40, .34, .42), .22+.30*k);
        s = mix(s, mix(rc, uHorizon, smoothstep(.115, -.01, el)), smoothstep(-.0016, .0016, top-el));
      }
      if (el < .02 && uLand.z > 0.) {
        vec2 g = b.xy/max(.05-el, .03)*.55+vec2(uTime*.02, 0.);
        if (uLand.w > .5 && uLand.w < 1.5) {
          // open water: it mirrors the sky, broken up by the swell, and the sun lies across it
          vec2 q = b.xy/max(.012-el, .012)*1.4; float n = noise(q*1.3+uTime*.35)+.5*noise(q*3.1-uTime*.5)-.75; vec3 m = normalize(vec3(b.x+n*.10, b.y, abs(el)+.05+n*.10));
          vec3 w = mix(uZenith*.35+uMid*.06, dome(m), .30+.60*pow(1.-clamp(-el, 0., 1.), 6.)); w += uSunCol*pow(max(dot(m, uSunB), 0.), 90.)*1.1; s = mix(s, w, smoothstep(.004, -.004, el));
        } else if (uLand.w > 1.5) {
          // snow, lying where the piece lies
          vec3 bn = uBoard[2].xyz; float k = dot(uBoard[3].xyz, bn)/min(dot(ray, bn), -1e-4); vec3 P = ray*k, q3 = P-uBoard[3].xyz; vec2 q = vec2(dot(q3, uBoard[0].xyz), dot(q3, uBoard[1].xyz));
          float c1 = noise(q*.9+3.)*.55+noise(q*2.3+7.)*.30+noise(q*7.1)*.15; vec3 f = vec3(.72, .79, .90)*(uAmbHi+uKeyCol*.70)*(.78+.40*c1);
          if (uReach > 0.) { vec3 d = uLamp-P; float r2 = dot(d, d); f += vec3(.72, .79, .90)*uLampCol*(max(dot(bn, d)/sqrt(r2), 0.)*.85+.05)*(.75+.5*c1)/(1.+r2/(uReach*uReach)*6.); }
          s = mix(s, mix(f, uHorizon*.92, 1.-exp(-k*k*.0035)), smoothstep(.0, -.012, el)*uLand.z);
        } else {
          float c1 = noise(g)*.55+noise(g*2.3+7.)*.30+noise(g*5.1)*.15;
          vec3 f = mix(uHorizon*vec3(.80, .70, .68), uHorizon*vec3(1.04, 1.02, 1.0), smoothstep(.25, .75, c1));
          s = mix(s, f, smoothstep(.02, -.10, el)*uLand.z);
        }
      }
    }
    col = mix(col, s, uSky);
  }
  // the shadow it throws on whatever is behind it, softer the further it has lifted
  float sh = 0.;
  if (uShadow > 0. && uSky < 1.) {
    vec3 P = ray*(dot(uPageP, uPageN)/dot(ray, uPageN)), L = normalize(uKey-P);
    vec3 n = uBoard[2].xyz; float k = dot(uBoard[3].xyz-P, n)/dot(L, n);
    vec3 Q = P+L*k-uBoard[3].xyz; vec2 l = vec2(dot(Q, uBoard[0].xyz), dot(Q, uBoard[1].xyz));
    float w = .02+.20*max(k, 0.);
    sh = (1.-smoothstep(-w, w, rr(l, uSize.xy, uSize.z)))*step(0., k);
    if (uOpen > 0.) sh *= 1.-smoothstep(.5-w*4., .5+w*4., textureLod(uCut, toUv(l), 0.).r);   // light falls through the openings
    // cord and tassel, as seen from the window: how near this ray passes to each length of it
    vec3 e0 = uTassel[0]-P; float t0 = dot(e0, L); e0 -= L*t0;
    for (int i = 1; i < 8 && uCord > 0.; i++) {
      vec3 e1 = uTassel[i]-P; float t1 = dot(e1, L); e1 -= L*t1; vec3 ed = e1-e0;
      float a = clamp(-dot(e0, ed)/max(dot(ed, ed), 1e-5), 0., 1.), t = mix(t0, t1, a), r = length(e0+ed*a), fat = i < 4 ? .03 : .10;
      sh = max(sh, (1.-smoothstep(fat*.2, fat+.13*max(t, 0.), r))*(i < 4 ? .30 : .75)*step(0., t)); e0 = e1; t0 = t1;
    }
    sh *= uShadow;
    col *= mix(vec3(1.), vec3(.60, .56, .54), sh*uWall*(1.-uSky));
  }
  if (uPlate > 0.) {
    vec2 pp = (px-uCover.xy)/uCover.z; vec2 e = step(uRect.xy, px)*step(px, uRect.zw); float seen = uPlate*e.x*e.y*smoothstep(0., 1., (px.y-uRect.y)/uSoft), far = 0.; vec3 light = vec3(1.), P = vec3(0.); float over = 0.;
    if (uRoam > 0.) {
      vec3 n = uBoard[2].xyz; float k = dot(uBoard[3].xyz-n*uSize.w*uRoam, n)/dot(ray, n); P = ray*k; vec3 q3 = P-uBoard[3].xyz;
      if (k <= 0.) seen = 0.;
      else {
        vec3 h = uTo*vec3(toUv(vec2(dot(q3, uBoard[0].xyz), dot(q3, uBoard[1].xyz))), 1.); if (h.z <= .05) seen = 0.; pp = mix(pp, h.xy/max(h.z, .05), uRoam);
        far = clamp(abs(k-uFocus)/uFocus*1.5-.35, 0., 1.)*uRoam;
        vec2 m = max(-pp, pp-uPhotoSize)/uPhotoSize.x; over = max(max(m.x, m.y), 0.)*uRoam; seen *= 1.-smoothstep(.10, .55, over); pp = mix(pp, uPhotoSize*(1.-abs(mod(pp/uPhotoSize, 2.)-1.)), uRoam);
        light = mix(vec3(1.), uDay, uRoam);
        if (uReach > 0.) { vec3 d = uLamp-P; float r2 = dot(d, d); light += uRoam*uLampCol*(max(dot(n, d)/sqrt(r2), 0.)*.85+.04)/(1.+r2/(uReach*uReach)*6.)*.95; }
      }
    }
    vec2 uv = pp/uPhotoSize; float gone = 0.;
    if (uRoam < 1.) {
      vec3 h = uFrom*vec3(pp, 1.); vec2 q = h.xy/h.z; vec2 b = vec2((q.x-.5)*2.*uSize.x, (.5-q.y)*2.*uSize.y);
      float d = min(rr(b, uSize.xy, uSize.z), rr(b-vec2(.05, -.01), uSize.xy, uSize.z));
      if (uKnot.z > 0.) d = min(d, (length((pp-uKnot.xy)/uKnot.zw)-1.)*.2);
      gone = (1.-smoothstep(.0, .03, d))*(1.-uRoam)*uGone;
    }
    vec3 a = toLin(mix(texture(uPhoto, uv, far*4.+min(over*22., 4.5)).rgb, texture(uPage, uv).rgb, max(max(uBlur, gone), max(far*.55, smoothstep(.0, .03, over)))));
    a *= mix(vec3(1.), vec3(.46, .43, .42), sh);
    a *= mix(1., .86, uBlur)*light;
    if (uRoam > 0. && uFog.a > 0.) { float z = max(length(P)-uFogFrom.x, 0.); a = mix(a, uFog.rgb, uFog.a*uRoam*(1.-exp(-z*z*uFogFrom.y))); }
    col = mix(col, a, seen);
  }
  o = vec4(toSrgb(col)+(hash(gl_FragCoord.xy)-.5)/255., 1.);
}`;

// ---------------------------------------------------------------- the wood

// \`FIGURE\`: a part of the drawing standing up from the board on its own foot, a few thin layers deep.
const woodVs = (figure: boolean) => `
layout(location=0) in vec2 aXY;
uniform mat4 uP, uM; uniform vec4 uSize;
uniform sampler2D uHigh;
uniform float uRise, uBack;
${figure ? 'uniform vec4 uBox, uStand, uMove; uniform vec2 uLean; flat out float vLayer; out vec3 vTurn, vSide; // uMove: how far it has gone along the board, what it turns about, how far it has turned' : ''}
out vec2 vXY, vUv; out vec3 vPos; out float vH;
void main(){
  ${figure ? `
  vXY = mix(uBox.xy, uBox.zw, aXY); vUv = vec2(vXY.x/(2.*uSize.x)+.5, .5-vXY.y/(2.*uSize.y));
  float k = float(gl_InstanceID), c = cos(uStand.y), s = sin(uStand.y), v = vXY.y-uStand.x, cx = uMove.z; vLayer = k; vH = 0.;
  vec2 foot = vec2(cx, uStand.x)+uMove.xy, uv0 = vec2(.5+foot.x/(2.*uSize.x), .5-foot.y/(2.*uSize.y)), tn = vec2(cos(uMove.w), sin(uMove.w));
  float x = vXY.x-cx, r = uLean.x; vec2 q = vec2(x*cos(r)-v*sin(r), x*sin(r)+v*cos(r));   // a ship rolls
  vSide = vec3(tn, 0.); vTurn = vec3(s*tn.y, -s*tn.x, c);
  vec3 at = vec3(foot+vec2(q.x*tn.x-q.y*c*tn.y, q.x*tn.y+q.y*c*tn.x), q.y*s+textureLod(uHigh, uv0, 0.).r*uRise+uStand.w+uLean.y)-vTurn*(k*.011);
  vec4 p = uM*vec4(at, 1.);` : `
  vXY = aXY; vUv = vec2(aXY.x/(2.*uSize.x)+.5, .5-aXY.y/(2.*uSize.y));
  vH = uBack > .5 ? 0. : textureLod(uHigh, vUv, 0.).r*uRise;
  vec4 p = uM*vec4(aXY, uBack > .5 ? -uSize.w : vH, 1.);`}
  vPos = p.xyz; gl_Position = uP*p;
}`;

const woodFs = (figure: boolean) => `${COMMON}${DOME}${LIGHT}
in vec2 vXY, vUv; in vec3 vPos; in float vH;
${figure ? 'flat in float vLayer; in vec3 vTurn, vSide;' : ''}
uniform mat4 uM;
uniform sampler2D uWood, uLines, uWhen, uHigh, uSunlit, uPhoto, uWater, uShine, uFigure, uCut;
${figure ? 'uniform vec4 uRound[2]; uniform float uOnly; // where two of them lie close together: only inside this round, or only outside these' : ''}
uniform vec3 uDay;
uniform float uRise, uBack, uWritten, uBlank, uEmber, uPhotoMix, uTone, uSnow, uWet, uOpen, uTime, uCold; // uWritten: how much of the writing there is yet
uniform vec3 uMatch; uniform float uTied; // what brings the wood to its photograph's own colour; whether the cord in the photograph is still tied to it
uniform vec3 uInk, uShineCol, uWaterCol; // uInk: the colour of a burnt line
uniform vec4 uLine;     // texels of the drawing, and of the wood
uniform vec3 uMap;      // texels of the maps, and units to a texel
uniform mat3 uTo;        // the piece's face to photo pixels
uniform vec2 uPhotoSize;
uniform vec4 uBoxes[8], uStands[8]; uniform vec2 uMoves[8]; uniform int uFigures; uniform vec3 uSunL, uCast; uniform float uStood; // which way the light comes from, and how high the letters stand
out vec4 o;
float ink(float s, float w){ return uTone > .5 ? s*s*(3.-2.*s) : smoothstep(.47-w, .47+w, s); }
void main(){
  float e, alpha;
  ${figure ? `
  e = texture(uFigure, vUv).r; vec2 r0 = (vXY-uRound[0].xy)/uRound[0].zw, r1 = (vXY-uRound[1].xy)/uRound[1].zw; float o0 = dot(r0, r0), o1 = dot(r1, r1);
  if (uOnly > .5 && o0 > 1.18 || uOnly < -.5 && (o0 < 1.18 || o1 < 1.18)) discard;
  alpha = clamp((e-.5)/max(fwidth(e), .02)+.5, 0., 1.); e = (.5-e)*.12;` : `
  e = rr(vXY, uSize.xy, uSize.z); if (uHole.z > 0.) e = max(e, uHole.z-length(vXY-uHole.xy));
  vec2 cu = uBack > .5 ? vec2(vUv.x, vUv.y) : vUv;
  if (uOpen > 0.) e = max(e, (texture(uCut, cu).r-.5)*.12);
  alpha = clamp(.5-e/max(fwidth(e), 1e-5), 0., 1.);`}
  if (alpha <= .01) discard;
  mat3 R = mat3(uM); vec3 V = normalize(-vPos), vl = V*R;
  vec2 uv = vUv; vec3 n = vec3(0., 0., 1.); float m = 0., there = 1., fresh = 0., sun = 1., wet = 0., s0 = 0., here = 1.;
  if (uBack > .5) uv = 1.-uv;                          // the back is the same board, other end up
  else {
    s0 = texture(uLines, uv, -.9).r;
    ${figure ? '' : `
    // the cut has a floor below the surface, so it shifts as you look across it
    uv += vec2(-vl.x/(2.*uSize.x), vl.y/(2.*uSize.y))/max(vl.z, .4)*mix(.0035, .009, smoothstep(.2, .75, vl.z))*smoothstep(.42, .62, s0);`}
    float s = texture(uLines, uv, -.9).r, w = max(fwidth(s0)*.8, .045);
    m = ink(s, w);
    if (uWritten < 1.) { float t = texture(uWhen, uv).r; if (t > .012) { there = mix(1., smoothstep(0., .008, uWritten-t), uBlank); fresh = there*exp(-max(uWritten-t, 0.)*14.); } m *= there; }
    vec2 ds = vec2(texture(uLines, uv+vec2(1.6*uLine.x, 0.)).r-s, s-texture(uLines, uv+vec2(0., 1.6*uLine.y)).r)/(1.6*uLine.x*2.*uSize.x*.8);
    float wall = smoothstep(.34, .5, s)*(1.-smoothstep(.5, .66, s));
    n.xy += ds*.034*wall*there*(uTone > .5 ? ${figure ? '.08' : '.35'} : 1.);
    ${figure ? '' : `
    if (uRise > .004) {
      vec2 px = 1.6*uMap.xy;
      n.xy -= uRise*vec2(texture(uHigh, uv+vec2(px.x, 0.)).r-texture(uHigh, uv-vec2(px.x, 0.)).r,
                         texture(uHigh, uv-vec2(0., px.y)).r-texture(uHigh, uv+vec2(0., px.y)).r)/(3.2*uMap.z);
      sun = mix(1., .42+.98*texture(uSunlit, uv).r, smoothstep(0., .5, uRise*2.5));
    }
    // what stands up from the board throws its shadow along it
    for (int i = 0; i < uFigures; i++) {
      vec4 B = uBoxes[i], S = uStands[i]; float c = cos(S.y), sn = sin(S.y);
      // where it lay there is bare wood now
      if (vXY.x > B.x && vXY.x < B.z && vXY.y > B.y && vXY.y < B.w) here *= 1.-smoothstep(.38, .5, textureLod(uFigure, vUv, 0.).r)*S.w;
      if (sn < .02) continue;
      float k = c-sn*uSunL.y/uSunL.z, up = (vXY.y-uMoves[i].y-S.x)/(abs(k) < .02 ? .02 : k), t = up*sn/uSunL.z+S.z; vec2 q = vec2(vXY.x-uMoves[i].x+t*uSunL.x, S.x+up);
      if (up < 0. || q.x < B.x || q.x > B.z || q.y > B.w) continue;
      sun *= 1.-.80*smoothstep(.5-.10-t*.12, .5+.10+t*.12, textureLod(uFigure, toUv(q), 0.).r);
    }
    m *= here;
    if (uStood > 0.) {
      vec2 to = uCast.xy/max(uCast.z, .15); float hid = 0.;
      for (int i = 0; i < 10; i++) { float z = uStood*(float(i)+.6)/10.; vec2 q = vXY+to*z; hid = max(hid, smoothstep(.44, .56, textureLod(uLines, toUv(q), 0.).r)*(1.-.35*z/uStood)*step(z, uStood*reached(q.y))); }
      sun *= 1.-.80*hid; lit *= 1.-.85*hid;
    }`}
  }
  vec3 wood = texture(uWood, uv).rgb; float g = wood.g;
  wood = mix(wood, wood*wood*2.6+wood*.12, .30)*uMatch;   // the sealer deepens it
  vec2 dg = vec2(texture(uWood, uv+vec2(1.3*uLine.z, 0.)).g-g, g-texture(uWood, uv+vec2(0., 1.3*uLine.w)).g);
  n.xy -= dg*mix(.75, .22, min(uRise*2., 1.))*(1.-m);
  vec3 alb = mix(wood, uInk+wood*.03, m*.965);
  // heat browns the wood just outside a line, and the cut edge is charred
  float near = uBack > .5 || uTone > .5 ? 0. : smoothstep(.12, .5, texture(uLines, uv, -.9).r)*there;
  alb *= 1.-.26*near*(1.-m);
  ${figure ? `
  float rim = smoothstep(-.013, -.002, e); alb = mix(alb, uInk*1.3+.004, rim*.7); if (vLayer > .5) alb = uInk*1.5+vec3(.020, .010, .005);` : `
  alb *= 1.-.30*smoothstep(-.11, -.01, e);            // handled edges take more stain
  float rim = smoothstep(-.018, -.004, e); alb = mix(alb, vec3(.030, .016, .010), rim*.86);`}
  if (uBack > .5) { n.z = -1.; alb *= .92; }
  float snow = 0., shine = 0.;
  if (uBack < .5) {
    shine = uShineCol.r+uShineCol.g+uShineCol.b > 0. ? texture(uShine, vUv).r*here*reached(vXY.y) : 0.;
    // embers: brightest where they have only just caught, never still
    if (uEmber > 0.) { float d = (uWave.x-vXY.y)/max(uWave.y, .01); shine *= mix(1., (.40+.75*noise(vXY*7.+vec2(0., uTime*.5))*(.7+.6*noise(vXY*23.-uTime*.7)))*(1.+1.6*exp(-d*d*.22)), uEmber); }
    ${figure ? `
    if (uCold > 0.) { float t0 = texture(uFigure, vUv).r-texture(uFigure, vUv-vec2(0., 4.*uMap.y)).r, lie = smoothstep(.10, .26, t0+(noise(vXY*46.)-.5)*.08); alb = mix(alb, vec3(.72, .79, .90), lie*uCold); m *= 1.-lie*uCold; }` : `
    if (uSnow > 0.) {
      float k = noise(vXY*34.)*.5+noise(vXY*90.)*.25;
      snow = uSnow*(uCold > 0. ? smoothstep(.10, .60, uCold*1.3-.34+k*.30-e*0.) : smoothstep(.40, .56, vH/max(uRise, .05)+k*.22-.10))*(1.-.82*m);
      if (uCold < .01) {
        // on a steep face the grain would run in long streaks: rock instead, in ledges
        float steep = smoothstep(.25, 1.1, length(n.xy)), ledge = noise(vec2((vXY.x+vXY.y*.4)*26., vH*42.))*.6+noise(vec2(vXY.x*70., vH*95.+vXY.y*30.))*.4;
        vec2 cp = vec2(vXY.x*92.+vXY.y*40.+vH*74., vH*96.-vXY.x*58.); float crag = noise(cp)*.62+noise(cp*2.3+7.)*.38;
        alb = mix(alb, vec3(.105, .080, .064)*(.30+.9*ledge+.6*crag), steep*.85*uSnow); n.xy *= .52; n.xy += steep*uSnow*(.62*(vec2(ledge, noise(vec2(vXY.x*40.+9., vH*60.)))-.5)+.40*(vec2(crag, noise(cp+vec2(31., 17.)))-.5));
        snow *= 1.-.85*steep*smoothstep(.38, .68, ledge*.45+crag*.55);
      }
      alb = mix(alb, vec3(.78, .83, .90)*(.90+.16*noise(vXY*260.)), snow);
      n.xy *= 1.-.45*snow; n.xy += snow*uCold*.10*(vec2(noise(vXY*21.), noise(vXY*21.+5.))-.5);
    }
    if (uWet > 0.) {
      wet = uWet*smoothstep(.35, .65, texture(uWater, vUv).r);
      if (wet > .004) {
      vec2 q = vXY*9.; float a = uTime*.55;
      vec2 sw = vec2(noise(q+a)-noise(q-a+3.1), noise(q*1.1-a*.8+9.)-noise(q*1.1+a+5.))*.10+vec2(noise(q*3.7+a*1.6)-.5, noise(q*3.7-a*1.4+4.)-.5)*.11;
      n = mix(n, normalize(vec3(sw, 1.)), wet);
      }
    }`}
  }
  n = normalize(n);
  ${figure ? `
  vec3 up = cross(vTurn, vSide); vec3 nb = n.x*vSide+n.y*up+n.z*vTurn; if (vLayer > 2.5) nb = -vTurn;
  vec3 N = normalize(R*nb), Nc = N; if (dot(N, V) < 0. && vLayer < .5) { N = -N; Nc = N; }` : `
  vec3 N = normalize(R*n), Nc = normalize(R*normalize(vec3(n.xy*.30, n.z)));`}
  vec3 c = shade(alb, N, Nc, vPos, mix(mix(.44, .8, max(m, snow)), .16, fresh*m), max(1.-.85*m, fresh*m*2.)*(1.-snow)*(1.-.7*min(uRise, 1.))*(1.-wet), sun);
  ${figure ? '' : `
  if (wet > 0.) {
    vec3 rb = reflect(-vl, n); rb.z = abs(rb.z); float f = .05+.95*pow(1.-max(dot(vl, n), 0.), 4.);
    vec3 wc = mix(uWaterCol, dome(rb), clamp(f, 0., 1.))+uSunCol*pow(max(dot(rb, uSunB), 0.), 160.)*2.2+uLampCol*.0;
    wc = mix(wc, uInk, m*.55); c = mix(c, wc, wet);
  }`}
  c += uShineCol*shine*mix(.55+.9*g, 1., .3)*(uTone > .5 ? 1.-.72*m : 1.);
  vec3 h = uTo*vec3(vUv, 1.), ph = vec3(0.);
  if (uTied+uPhotoMix > 0.) ph = texture(uPhoto, h.xy/h.z/uPhotoSize).rgb;
  if (uTied > 0. && vXY.y > uHole.y-.28) c = mix(c, toLin(ph)*uDay, uTied*smoothstep(-.02, .05, ph.b-ph.r)*smoothstep(.40, .30, length(vXY-uHole.xy)));
  c = haze(c, vPos);
  vec3 out3 = mix(toSrgb(c), ph, uPhotoMix);
  o = vec4(out3, alpha);
}`;

export const WOOD_VS = woodVs(false), WOOD_FS = woodFs(false), FIGURE_VS = woodVs(true), FIGURE_FS = woodFs(true);

// Letters that stand up from the board, a drawing cut deep into it, and the sides of an opening right
// through it: one sheet, and from each point of it the eye goes on down until it meets the wood.
export const RELIEF_VS = `
layout(location=0) in vec2 aXY;
uniform mat4 uP, uM; uniform vec4 uSize; uniform vec2 uSpan;
out vec2 vXY; out vec3 vPos;
void main(){ vXY = aXY*uSize.xy; vec4 p = uM*vec4(vXY, uSpan.x, 1.); vPos = p.xyz; gl_Position = uP*p; }`;
export const RELIEF_FS = `${COMMON}${LIGHT}
in vec2 vXY; in vec3 vPos;
uniform mat4 uP, uM; uniform sampler2D uWood, uLines, uCut; uniform vec4 uLine; uniform vec3 uInk, uTop, uShineCol;
uniform vec2 uSpan;                    // where it starts and where it ends, off the face
uniform float uWay, uTime;             // 1: the drawing itself stands, 0: it is cut deep, 2: the openings
out vec4 o;
float at(vec2 q){ return uWay > 1.5 ? textureLod(uCut, toUv(q), 0.).r-.5 : uWay > .5 ? textureLod(uLines, toUv(q), 0.).r-.5 : .5-textureLod(uLines, toUv(q), 0.).r; }
float over(vec2 q, float z){ return (uSpan.x*reached(q.y)-z)*8.+.004; }      // how far a letter has risen past this height
float wood(vec2 q, float z){ return uWay > 1.5 ? -at(q) : uWay > .5 ? min(at(q), over(q, z)) : at(q); }     // more than nought where there is something to meet
void main(){
  if (rr(vXY, uSize.xy, uSize.z) > -.004) discard;
  vec3 v = normalize(vPos)*mat3(uM); if (v.z > -.015) discard;
  bool stands = uWay > .5 && uWay < 1.5;
  float a0 = wood(vXY, uSpan.x); if (!stands && a0 > .10) discard;
  float far = (uSpan.x-uSpan.y)/-v.z, run = far*length(v.xy), t = 0., t0 = 0., best = a0, tb = 0.; bool met = a0 > 0.;
  int n = int(clamp(run/.0055, 5., 46.));
  for (int i = 1; i <= n && !met; i++) {
    t = far*float(i)/float(n); float a = wood(vXY+v.xy*t, uSpan.x+v.z*t);
    if (a > 0.) { float lo = t0, hi = t; for (int k = 0; k < 5; k++) { float h = (lo+hi)*.5; if (wood(vXY+v.xy*h, uSpan.x+v.z*h) > 0.) hi = h; else lo = h; } t = hi; met = true; }
    else { t0 = t; if (a > best) { best = a; tb = t; } }
  }
  // the corner of a letter can lie between two steps: look closer where it came nearest, or its edges come out like a comb
  if (!met && stands && best > -.25) {
    float st = far/float(n);
    for (int i = 0; i < 4; i++) { st *= .5; for (float e = -1.; e < 2.; e += 2.) { float h = clamp(tb+e*st, 0., far), a = wood(vXY+v.xy*h, uSpan.x+v.z*h); if (a > best) { best = a; tb = h; break; } } }
    if (best > 0.) { float lo = max(tb-far/float(n), 0.), hi = tb; for (int k = 0; k < 5; k++) { float h = (lo+hi)*.5; if (wood(vXY+v.xy*h, uSpan.x+v.z*h) > 0.) hi = h; else lo = h; } t = hi; met = true; }
  }
  bool floored = !met; if (floored) t = stands ? tb : far;
  vec2 q = vXY+v.xy*t, px = vec2(max(uLine.x*1.6, uWay > 1.5 ? .004 : 0.), 0.), py = vec2(0., uWay > 1.5 ? .0012 : uLine.y*1.6); float z = uSpan.x+v.z*t, k = (z-uSpan.y)/(uSpan.x-uSpan.y);
  vec2 uv = toUv(q), d = uWay > 1.5 ? vec2(textureLod(uCut, uv+px, 0.).r-textureLod(uCut, uv-px, 0.).r, textureLod(uCut, uv-py, 0.).r-textureLod(uCut, uv+py, 0.).r)
    : vec2(textureLod(uLines, uv+px, 0.).r-textureLod(uLines, uv-px, 0.).r, textureLod(uLines, uv-py, 0.).r-textureLod(uLines, uv+py, 0.).r);
  // a miss by less than a pixel still counts for part of one, so the edges are smooth
  float slope = length(d)/(4.*px.x*uSize.x), pix = min(length(dFdx(vXY)), length(dFdy(vXY))), alpha = 1.;
  if (floored && uWay > .5) alpha = clamp(1.+best/max(slope*pix*1.3, 1e-4), 0., 1.);
  if (!stands && uWay < .5) alpha = clamp(.5-a0/max(slope*pix*1.3, 1e-4), 0., 1.);
  if (alpha < .02) discard;
  vec3 w = texture(uWood, uv).rgb, N, c; vec2 g = length(d) > 1e-4 ? normalize(d) : vec2(0.);
  if (uWay < .5 && floored) {
    // the floor of the cut, with a fire in it
    float s = textureLod(uLines, uv, 0.).r, f = noise(q*6.+uTime*.25)*.6+noise(q*15.-uTime*.35)*.4;
    c = uShineCol*reached(q.y)*(.35+1.1*f)*(1.+1.4*smoothstep(.5, .9, s))+w*.02;
  } else {
    bool top = stands && over(q, z) < .02+max(at(q), 0.)*.3; vec3 alb;
    if (top) { float s = at(q); alb = uTop+w*.10; N = vec3(-g*.55*smoothstep(.16, .0, s), 1.); }
    else {
      N = vec3(stands ? -g : g, .12);
      // the sides are the board, scorched where the beam went past
      alb = mix(w*.75, uInk*1.7+vec3(.016, .008, .004), stands ? .28+.30*hash(floor(vec2(dot(q, vec2(-g.y, g.x))*190., 3.))) : uWay > 1.5 ? .45 : .62);
      if (stands) alb *= mix(.42, 1., smoothstep(0., .75, k));
    }
    N = normalize(mat3(uM)*normalize(N)); c = shade(alb, N, N, vPos, .55, top ? .6 : 0., uWay < .5 ? .3+.7*k : 1.);
    if (uWay < .5) c += uShineCol*reached(q.y)*(1.-k)*(1.-k)*(.55+.45*noise(q*7.+uTime*.4))+uShineCol*reached(q.y)*.05;
  }
  vec4 clip = uP*(uM*vec4(q, z, 1.)); gl_FragDepth = stands ? clip.z/clip.w*.5+.5 : gl_FragCoord.z;
  o = vec4(toSrgb(haze(c, vPos)), alpha);
}`;

// The light an opening lets through, or that comes up out of a deep cut: many sheets of it, each softer than the last.
export const BEAM_VS = `
layout(location=0) in vec2 aXY;
uniform mat4 uP, uM; uniform vec4 uSize; uniform float uFar; uniform vec2 uSlant;
out vec2 vXY, vUv; flat out float vK;
void main(){
  vXY = aXY*uSize.xy; vUv = vec2(aXY.x*.5+.5, .5-aXY.y*.5); vK = (float(gl_InstanceID)+.5)/24.;
  gl_Position = uP*(uM*vec4(vXY+uSlant*vK, .003+uFar*vK, 1.));
}`;
export const BEAM_FS = `${COMMON}
in vec2 vXY, vUv; flat in float vK;
uniform sampler2D uLines, uCut; uniform vec3 uShineCol; uniform float uWay, uTime;
out vec4 o;
void main(){
  float s, a;
  if (uWay > 1.5) { s = textureLod(uCut, vUv, 1.+3.*vK).r; a = smoothstep(.42-.20*vK, .60+.10*vK, s)*pow(1.-vK, 1.5)*(.65+.6*noise(vXY*5.+vec2(uTime*.10, vK*2.))); }
  else { s = textureLod(uLines, vUv, 1.+3.4*vK).r; a = smoothstep(.40-.26*vK, .62+.10*vK, s)*pow(1.-vK, 2.2)*(.35+1.1*noise(vXY*4.+vec2(uTime*.12, vK*1.5-uTime*.2)))*(1.-smoothstep(.40, .46, abs(vXY.x))); } // not the frame: so thin a line comes out as stripes, one a sheet
  o = vec4(uShineCol*a*reached(vXY.y), 0.);
}`;

export const EDGE_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor;
uniform mat4 uP, uM; out vec3 vPos, vNor, vL;
void main(){ vL = aPos; vec4 p = uM*vec4(aPos, 1.); vPos = p.xyz; vNor = mat3(uM)*aNor; gl_Position = uP*p; }`;
export const EDGE_FS = `${COMMON}${LIGHT}
in vec3 vPos, vNor, vL; out vec4 o; uniform mat4 uM; uniform float uSawn, uCold; uniform sampler2D uWood;
void main(){
  float z = vL.z/uSize.w, a = noise(vec2((vL.x+vL.y)*60., vL.z*30.)), layer = smoothstep(-.70, -.61, z)-smoothstep(-.39, -.31, z);
  vec3 alb = mix(vec3(.050, .026, .015), vec3(.115, .062, .032), a*.6+layer*.35);
  if (uSawn > 0.) alb = mix(alb, texture(uWood, toUv(vL.xy*.985)).rgb*(.62+.4*noise(vec2((vL.x+vL.y)*22., vL.z*5.))), uSawn);
  alb = mix(alb, vec3(.72, .79, .90), min(uCold*1.2, 1.)); vec3 N = normalize(mix(vNor, mat3(uM)[2], uCold*.8));
  o = vec4(toSrgb(haze(shade(alb, N, N, vPos, .7, .1, 1.), vPos)), 1.);
}`;

// ---------------------------------------------------------------- cord and tassel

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

// ---------------------------------------------------------------- what grows on it and falls round it

export const TREE_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aAt;   // x, y, size, turn
uniform mat4 uP, uM; uniform sampler2D uHigh, uSunlit; uniform float uRise, uGrow; uniform vec4 uSize;
out vec3 vPos, vNor; out float vSun, vZ, vUp, vKind;
void main(){
  vec2 uv = vec2(aAt.x/(2.*uSize.x)+.5, .5-aAt.y/(2.*uSize.y));
  float g = smoothstep(0., 1., uGrow*1.7-fract(aAt.w*3.7)*.7), c = cos(aAt.w), s = sin(aAt.w);
  mat2 r = mat2(c, s, -s, c); vec3 p = aPos; p.xy = r*p.xy;
  vec4 q = uM*vec4(aAt.xy+p.xy*aAt.z*g, textureLod(uHigh, uv, 0.).r*uRise-.004+p.z*aAt.z*g, 1.);
  vPos = q.xyz; vNor = mat3(uM)*vec3(r*aNor.xy, aNor.z); vSun = textureLod(uSunlit, uv, 0.).r; vZ = p.z; vUp = aNor.z; vKind = fract(aAt.w*1.7); gl_Position = uP*q;
}`;
export const TREE_FS = `${COMMON}${LIGHT}
in vec3 vPos, vNor; in float vSun, vZ, vUp, vKind; out vec4 o; uniform float uCold;
void main(){
  vec3 N = normalize(vNor), alb = mix(vec3(.010, .026, .018), vec3(.040, .082, .044), vZ)*(.8+.5*vKind);
  float snow = smoothstep(.62-.40*uCold, .92-.30*uCold, vUp); alb = mix(alb, vec3(.70, .75, .82), snow*mix(.62, .92, uCold));
  o = vec4(toSrgb(haze(shade(alb*(.35+.75*vZ), N, N, vPos, .9, 0., .45+.7*vSun), vPos)), 1.);
}`;

// Snow, leaves, dust and mist: they fill the air round the camera wherever it goes, so there are never many of them.
export const FALL_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aSeed;
uniform mat4 uP, uM; uniform vec3 uEye, uBoxed, uWind; uniform float uTime, uKind, uBig, uMuch;
out vec2 vV; flat out vec4 vLook;
void main(){
  float a = uTime*(.6+.8*aSeed.w);
  vec3 way = uWind*(.7+.6*aSeed.w)*uTime+vec3(sin(a+aSeed.x*40.), cos(a*.8+aSeed.y*40.), 0.)*.05*(uKind < 1.5 ? 1. : 2.);
  vec3 at = uEye+uBoxed*(fract(aSeed.xyz+(way-uEye)/uBoxed)-.5);
  vec4 p = uM*vec4(at, 1.); float d = -p.z, size = uBig*(.6+.8*aSeed.w), close = smoothstep(.9, .2, d);
  float turn = uKind > .5 && uKind < 1.5 ? a*1.6+aSeed.x*30. : 0.; vec2 v = mat2(cos(turn), sin(turn), -sin(turn), cos(turn))*aV;
  if (uKind > .5 && uKind < 1.5) v.x *= .35+.65*abs(cos(a*2.3+aSeed.y*20.));
  p.xy += v*size*(uKind < .5 ? 1.+2.2*close : 1.);
  float edge = 1.; vec3 f = abs(at-uEye)/uBoxed*2.; edge = 1.-smoothstep(.75, 1., max(f.x, max(f.y, f.z)));
  vV = aV; vLook = vec4(aSeed.w, uMuch*edge*smoothstep(.06, .35, d)*mix(1., .32, close), aSeed.x, a); gl_Position = uP*p;
}`;
export const FALL_FS = `${COMMON}
in vec2 vV; flat in vec4 vLook; uniform float uKind; uniform vec3 uTint, uTint2; out vec4 o;
void main(){
  float r = length(vV), a = vLook.y; vec3 c = uTint; float solid = 1.;
  if (uKind < .5) a *= smoothstep(1., .25, r);                              // snow
  else if (uKind < 1.5) {                                                   // a leaf
    vec2 p = vV; float w = .46*(1.-p.y*p.y)*(1.-.35*p.y); float d = abs(p.x)-w; a *= smoothstep(.04, -.04, d);
    c = mix(uTint, uTint2, vLook.x)*(.75+.5*smoothstep(0., .4, abs(p.x)))*(1.-.35*smoothstep(.05, .0, abs(p.x)));
  } else if (uKind < 2.5) { a *= pow(max(1.-r, 0.), 2.)*(.55+.45*sin(vLook.w*3.)); c = mix(uTint, uTint2, vLook.x); solid = 0.; }   // sparks, fireflies, dust in the light
  else { a *= smoothstep(1., 0., r)*(.35+.65*noise(vV*1.6+vLook.z*30.+vLook.w*.05)); solid = 1.; }   // mist
  a = clamp(a, 0., 1.); o = vec4(toSrgb(c)*a, a*solid);
}`;

// A light with no edge: the glow round a lamp, a star, the moon.
export const HALO_VS = `
layout(location=0) in vec2 aV; uniform mat4 uP; uniform vec4 uAt; out vec2 vV;
void main(){ vV = aV; gl_Position = uP*vec4(uAt.xyz+vec3(aV*uAt.w, 0.), 1.); }`;
export const HALO_FS = `
in vec2 vV; uniform vec3 uTint; uniform vec2 uRay; out vec4 o; // uRay: how much of it is rays, and their turn
void main(){
  float r = length(vV), a = pow(max(1.-r, 0.), 2.6)*.8+pow(max(1.-r, 0.), 9.)*1.2;
  if (uRay.x > 0.) {
    float t = atan(vV.y, vV.x)+uRay.y, k = 0.;
    for (int i = 0; i < 4; i++) { float q = float(i)*.7854, d = abs(vV.x*sin(q)-vV.y*cos(q)); k += exp(-d*(i%2 == 0 ? 60. : 110.))*(i%2 == 0 ? 1. : .5); }
    a += uRay.x*k*pow(max(1.-r, 0.), 2.);
  }
  o = vec4(min(uTint*a, vec3(1.)), 0.);
}`;

// A dotted line on the board, burnt in behind whatever travels along it.
export const DOT_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aAt;   // where, how big, when
uniform mat4 uP, uM; uniform float uWhen; out vec2 vV; flat out float vAge;
void main(){ vV = aV; vAge = uWhen-aAt.w; gl_Position = uP*(uM*vec4(aAt.xy+aV*aAt.z, .006, 1.)); }`;
export const DOT_FS = `
in vec2 vV; flat in float vAge; uniform float uMuch; out vec4 o;
void main(){
  float a = (1.-smoothstep(.7, 1., length(vV)))*smoothstep(0., .02, vAge)*uMuch, hot = exp(-max(vAge, 0.)*9.);
  o = vec4(mix(vec3(.80, .50, .24), vec3(1., .72, .36), hot)*a, a*.92);
}`;

// ---------------------------------------------------------------- a glass bell jar

// Its axis is the piece's own length. x: how wide it is, y: where its floor is, z: where the dome begins, w: how much of it there is.
const JAR = `
uniform mat4 uP, uM; uniform vec4 uJar; uniform vec3 uCam; uniform vec2 uView; uniform float uDpr, uTime;
vec3 eye(){ return -transpose(mat3(uM))*uM[3].xyz; }
vec3 ray(){ vec2 px = vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr); return normalize(transpose(mat3(uM))*vec3((px.x-uCam.y)/uCam.x, -(px.y-uCam.z)/uCam.x, -1.)); }
`;
// What stands in the jar's foot: a turned board and the snow on it, in which the piece is standing.
export const FOOT_FS = `${COMMON}${JAR}
uniform vec3 uKey, uKeyCol, uAmbHi, uLamp, uLampCol, uInkCol; out vec4 o;
void main(){
  vec3 e = eye(), d = ray(); float R = uJar.x, y0 = uJar.y, best = 1e9; vec3 n, c = vec3(0.); int what = 0;
  // the snow: a low mound
  vec3 k = vec3(R*.965, .34, R*.965), q = (e-vec3(0., y0, 0.))/k, u = d/k; float A = dot(u, u), B = dot(q, u), C = dot(q, q)-1., D = B*B-A*C;
  if (D > 0.) { float t = (-B-sqrt(D))/A; vec3 p = e+d*t; if (t > 0. && p.y > y0-.02) { best = t; what = 1; n = normalize((p-vec3(0., y0, 0.))/(k*k)); } }
  // the board under it: its top, and its side with a rounded edge
  float W = R*1.13, th = .36; if (abs(d.y) > 1e-5) { float t = (y0-e.y)/d.y; vec3 p = e+d*t; float r = length(p.xz); if (t > 0. && t < best && r < W && d.y < 0.) { best = t; what = 2; n = normalize(vec3(p.x, W*mix(12., .9, smoothstep(W*.965, W, r)), p.z)); } }
  float a = dot(d.xz, d.xz), b = dot(e.xz, d.xz), cc = dot(e.xz, e.xz)-W*W, h = b*b-a*cc;
  if (h > 0.) { float t = (-b-sqrt(h))/a; vec3 p = e+d*t; if (t > 0. && t < best && p.y < y0 && p.y > y0-th) { best = t; what = 2; float z = (p.y-y0)/th; n = normalize(vec3(p.x, W*(1.4*smoothstep(-.18, 0., z)-1.4*smoothstep(-.80, -1., z)), p.z)); } }
  float on = 1.;
  if (what == 0) {
    // the table: its shadow, and a little of the light in the jar lying on it
    float t = (y0-th-e.y)/d.y; if (d.y > -1e-4 || t < 0.) discard; vec3 p = e+d*t; float r = length(p.xz)/W;
    float sh = smoothstep(1.55, .95, r)*.55; gl_FragDepth = .99999; o = vec4(uLampCol*.010*smoothstep(3.4, .9, r)*uJar.w, sh*uJar.w); return;
  }
  vec3 P = e+d*best, L = normalize(transpose(mat3(uM))*(uKey-uM[3].xyz)-P), V = -d; vec3 to = transpose(mat3(uM))*(uLamp-uM[3].xyz)-P; float r2 = dot(to, to); to /= sqrt(r2);
  if (what == 1) {
    float n1 = noise(P.xz*5.+2.), n2 = noise(P.xz*17.); n = normalize(n+vec3(noise(P.xz*6.)-.5, 0., noise(P.xz*6.+9.)-.5)*.55+vec3(noise(P.xz*40.)-.5, 0., noise(P.zx*40.)-.5)*.18);
    c = vec3(.72, .78, .88)*(uAmbHi*.95+uKeyCol*max(dot(n, L), 0.)*.62+uLampCol*(max(dot(n, to), 0.)*.7+.12)/(1.+r2*.9))*(.70+.45*n1*n2+.12*n1);
    float g = hash(floor(P.xz*150.)); c += (uKeyCol+uLampCol*.3)*step(.9965, g)*.7*(.5+.5*sin(uTime*2.+g*900.));
    c *= mix(.45, 1., smoothstep(0., .22, length(vec2(P.x/.72, (P.z+.03)/.22))-.72));   // where the piece goes in
  } else {
    float g = noise(vec2(P.x*3.+P.y*.6, P.z*26.))*.6+noise(vec2(atan(P.x, P.z)*3., P.y*46.))*.4; vec3 w = mix(vec3(.050, .024, .012), vec3(.135, .066, .030), g); vec3 H = normalize(L+V);
    c = w*(uAmbHi+uKeyCol*max(dot(n, L), 0.)+uLampCol*max(dot(n, to), 0.)/(1.+r2*.5)*.6)+uKeyCol*pow(max(dot(n, H), 0.), 60.)*.10; c += (uAmbHi*.5)*pow(1.-max(dot(n, V), 0.), 4.)*.5;
    c *= .55+.45*smoothstep(R*.96, R*1.02, length(P.xz));
  }
  vec4 clip = uP*(uM*vec4(P, 1.)); gl_FragDepth = clip.z/clip.w*.5+.5; o = vec4(toSrgb(c)*uJar.w, uJar.w*on);
}`;
// The glass: what it mirrors, which is a window on each side of the room, and its edges.
export const GLASS_FS = `${COMMON}${JAR}
uniform vec3 uKeyCol, uAmbHi, uLampCol; uniform float uNear; out vec4 o;
float pane(float x, float a, float w){ return smoothstep(w, w*.82, abs(x-a)); }
vec3 room(vec3 r){
  float az = atan(r.x, r.z), y = r.y; float bars = 1.-.75*smoothstep(.035, .02, abs(az+.95))-.75*smoothstep(.03, .015, abs(y-.28)); vec3 c = uAmbHi*(.20+.35*smoothstep(-.6, .9, y));
  c += uKeyCol*2.3*pane(az, -.95, .34)*pane(y, .28, .46)*max(bars, 0.); c += uKeyCol*.55*pane(az, 1.35, .13)*pane(y, .15, .62); return c;
}
void main(){
  vec3 e = eye(), d = ray(); float R = uJar.x, y0 = uJar.y, y1 = uJar.z, t = -1.; vec3 n = vec3(0.); float side = uNear > .5 ? -1. : 1.;
  float a = dot(d.xz, d.xz), b = dot(e.xz, d.xz), c = dot(e.xz, e.xz)-R*R, h = b*b-a*c;
  if (h > 0.) { float k = (-b+side*sqrt(h))/a; vec3 p = e+d*k; if (p.y <= y1 && p.y > y0) { t = k; n = vec3(p.x, 0., p.z)/R; } }
  vec3 m = e-vec3(0., y1, 0.); b = dot(m, d); c = dot(m, m)-R*R; h = b*b-c; if (h > 0.) { float k = -b+side*sqrt(h); vec3 p = m+d*k; if (p.y > 0.) { t = k; n = p/R; } }
  if (t < 0.) discard;
  n *= -side; vec3 P = e+d*t; float nv = abs(dot(n, d)), f = .045+.955*pow(1.-nv, 5.); vec3 r = reflect(d, n); mat3 M = mat3(uM);
  vec3 g = room(normalize(M*r))*f*(uNear > .5 ? 1. : .55); float edge = pow(1.-nv, 3.);
  g += uLampCol*.018*edge+uAmbHi*.30*edge; float foot = smoothstep(.09, .0, P.y-y0); g += uAmbHi*foot*.35;
  o = vec4(toSrgb(g)*uJar.w, (edge*.20+foot*.12)*uJar.w);
}`;
// The snow in it. It goes round when the jar has been shaken, and comes down again.
export const FLAKE_VS = `
layout(location=0) in vec2 aV; layout(location=1) in vec4 aSeed;
uniform mat4 uP, uM; uniform vec4 uJar; uniform float uTime, uSpin, uFallen, uMuch, uBig; out vec2 vV; flat out vec4 vLook;
void main(){
  float y = fract(aSeed.y-uFallen*(.7+.6*aSeed.w)), tall = uJar.z+uJar.x-uJar.y, top = max(y*tall-(uJar.z-uJar.y), 0.), R = sqrt(max(uJar.x*uJar.x-top*top, 0.))*.95;
  float r = sqrt(aSeed.x), a = aSeed.z*6.2832+uSpin*(1.35-.7*r)*(.8+.4*aSeed.w)+.25*sin(uTime*.7+aSeed.w*40.); vec3 at = vec3(cos(a)*r*R, uJar.y+.12+y*tall*.97, sin(a)*r*R)+vec3(sin(uTime*1.1+aSeed.x*50.), 0., cos(uTime*.9+aSeed.z*50.))*.035;
  vec4 p = uM*vec4(at, 1.); p.xy += aV*uBig*(.55+.9*fract(aSeed.w*7.3)); vV = aV; vLook = vec4(aSeed.w, uJar.w*smoothstep(uMuch, uMuch-.08, aSeed.w)*smoothstep(0., .04, y)*smoothstep(1., .93, y), 0., 0.); gl_Position = uP*p;
}`;

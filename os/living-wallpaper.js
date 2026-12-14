/**
 * KnoxiaOS — os/living-wallpaper.js
 * Bliss, alive. The wallpaper is split into two layers (wallpaper/bliss_sky.jpg
 * and wallpaper/bliss_ground.webp, the hill with its own alpha) and drawn by
 * one WebGL shader:
 *
 *   sky     the real Bliss clouds drift slowly with the wind and gently morph;
 *           new procedural clouds build up on top as the weather turns. A storm
 *           takes ~40 s to roll in: the clouds thicken, go grey, the light drops.
 *   hill    cloud shadows slide across the grass; storms darken it, lightning
 *           lights it up, snow slowly settles on it, fog swallows the horizon.
 *   air     rain streaks and falling snow between you and the hill.
 *   time    real Stockholm sun: golden hour before sunset and after sunrise,
 *           twilight, then a moonlit night with stars.
 *
 * Driven by World.weather() (Open-Meteo) and the knoxia:lightning event from
 * os/weather.js. Only runs while Bliss is the chosen wallpaper and the desktop
 * is visible; ~24 fps, paused otherwise. Reduce motion draws still frames when
 * something changes. No WebGL → the normal wallpaper.jpg stays.
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

const KnoxiaLiving = (() => {
    const VERT = `attribute vec2 p; varying vec2 vUv; void main(){ vUv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;
    const FRAG = `
precision highp float;
uniform sampler2D uSky, uGround;
uniform vec2 uScale, uOffset, uRes;
uniform float uTime, uDrift, uCover, uDark, uRain, uSnow, uSnowCover, uFog, uFlash, uNight, uGold;
uniform float uFire; uniform vec2 uFirePos; // campfire (os/campfire.js): strength incl. flicker, position in image uv
// Meteor (os/meteor.js). uMet = 1 while anything meteor-related shows.
uniform float uMet, uStreak, uImpact, uBoom, uBurnR, uFireAmt, uSmoke, uChar, uRegrow, uSkyFire, uSteam;
uniform vec2 uCrater;
uniform float uNoShock; // Reduce motion: no shockwave distortion
varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++){ v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return v; }
float mirror(float x){ return 1. - abs(mod(x, 2.) - 1.); }
void main(){
  vec2 uv = vUv * uScale + uOffset;
  float t = uTime;
  // meteor shockwave: a ring rolls out from the impact and bends the picture
  if (uMet > .5 && uImpact >= 0. && uImpact < 3. && uNoShock < .5) {
    vec2 q = (uv - uCrater) * vec2(1.7778, 1.);
    float dq = length(q), r = uImpact * .75, r2 = uImpact * .48;
    float ring = exp(-pow((dq - r) / .04, 2.)) * exp(-uImpact * 1.1);
    float ring2 = exp(-pow((dq - r2) / .03, 2.)) * exp(-uImpact * 1.6) * .6;
    uv += (q / max(dq, .0001)) * (ring * .045 + ring2 * .025) / vec2(1.7778, 1.);
    uv.y += sin(dq * 60. - uImpact * 30.) * .004 * exp(-uImpact * 1.5) * smoothstep(.9, .0, dq); // the ground ripples
  }
  // ── sky: the real clouds, drifting and breathing ──
  vec2 w = vec2(fbm(uv * vec2(3., 5.) + vec2(t * .010, 0.)), fbm(uv * vec2(3., 5.) + vec2(5.2, t * .008)));
  vec2 suv = uv + vec2(uDrift, 0.) + (w - .5) * .014;
  suv.x = mirror(suv.x); suv.y = clamp(suv.y, 0., 1.);
  vec3 sky = texture2D(uSky, suv).rgb;
  float lum = dot(sky, vec3(.299, .587, .114));
  float sat = max(sky.r, max(sky.g, sky.b)) - min(sky.r, min(sky.g, sky.b));
  float origCloud = smoothstep(.32, .08, sat);
  vec3 stormBase = mix(vec3(.20, .22, .26), vec3(.42, .45, .50), uv.y);
  sky = mix(sky, mix(vec3(lum) * .85, stormBase, .65), clamp(uDark * .9 + uFog * .35, 0., 1.));
  // ── new clouds rolling in ──
  vec2 cuv = uv * vec2(2.0, 4.2) + vec2(uDrift * 3.2, t * .004) + w * .55;
  float n = fbm(cuv);
  float c = smoothstep(1. - uCover, 1. - uCover + .30, n + (1. - uv.y) * .10);
  float lit = clamp((n - fbm(cuv + vec2(-.04, .07))) * 8. + .55, 0., 1.);
  float mass = fbm(uv * vec2(.9, 1.8) + vec2(uDrift * 2., 7.));
  vec3 cloudLit = mix(vec3(.98, .98, 1.), vec3(.58, .61, .66), uDark);
  vec3 cloudDark = mix(vec3(.74, .78, .86), vec3(.14, .15, .18), uDark);
  vec3 ccol = mix(cloudDark, cloudLit, lit) * mix(1., .62 + mass * .75, uDark);
  sky = mix(sky, ccol, c * .94);
  // ── night: moonlit clouds and stars ──
  vec3 nightSky = mix(vec3(.015, .02, .07), vec3(.05, .08, .19), uv.y);
  float clouds = max(c, origCloud * (1. - uDark));
  // stars: one soft point at a random spot in some 34px cells, different sizes,
  // slow twinkle, fading towards the horizon and hidden by any cloud
  vec2 sp = vUv * uRes / 34.;
  vec2 cell = floor(sp);
  float sRand = hash(cell + 17.);
  vec2 spos = vec2(hash(cell + 3.7), hash(cell + 8.1)) * .8 + .1;
  float sdist = length((fract(sp) - spos) * 34.);
  float ssize = .55 + pow(hash(cell + 2.3), 4.) * 1.4;
  float star = step(.62, sRand) * smoothstep(ssize + .6, ssize * .3, sdist)
             * (.35 + .65 * pow(hash(cell + 5.5), 2.)) * (.75 + .25 * sin(t * (.6 + sRand) + sRand * 30.))
             * smoothstep(.62, .25, uv.y) * (1. - smoothstep(.05, .35, clouds)) * (1. - uCover);
  vec3 night = mix(nightSky + star * vec3(.95, .97, 1.), mix(vec3(.10, .12, .19), vec3(.05, .055, .07), uDark) * (.7 + lit * .5), clouds);
  sky = mix(sky, night, uNight);
  // ── golden hour, strongest at the horizon ──
  float horizon = smoothstep(.15, .62, uv.y);
  sky = mix(sky, sky * vec3(1.25, .82, .58) + vec3(.16, .05, .0) * horizon, uGold * (.35 + .65 * horizon) * (1. - uDark * .7));
  // lightning: clouds light up from inside
  sky += uFlash * (vec3(.55, .58, .7) * c + vec3(.22, .24, .3));
  // ── the hill ──
  vec4 gr = texture2D(uGround, uv);
  vec3 g = gr.rgb;
  float gl = dot(g, vec3(.33));
  float sh = fbm(uv * vec2(1.6, 3.2) + vec2(uDrift * 3.2 + 3., t * .004));
  float shadow = smoothstep(.42, .72, sh) * (.22 + uCover * .6) * (1. - uNight) * (1. - uDark * .5);
  g *= 1. - shadow * .42;
  g = mix(g, vec3(gl) * .9, uDark * .35) * mix(1., .52, uDark);
  g = mix(g, vec3(.88, .91, .95) * (.52 + gl * 1.1), uSnowCover * .68);
  g *= mix(vec3(1.), vec3(1.18, .93, .70), uGold * (1. - uDark));
  g = mix(g, g * vec3(.11, .15, .25) + vec3(.0, .005, .02), uNight);
  g += uFlash * vec3(.28, .30, .34);
  // ── meteor: burning, charred and regrowing grass, the crater ──
  float burned = 0., bdist = 9., front = 0., charA = 0.;
  if (uMet > .5) {
    vec2 bd = (uv - uCrater) * vec2(1.7778, 2.6);
    bdist = length(bd);
    front = uBurnR + (fbm(uv * vec2(9., 14.) + 3.1) - .5) * .22;
    burned = smoothstep(front, front - .06, bdist);
    // recovery: the outer hill greens first, patchy; the crater area last
    float regrown = clamp((bdist + (fbm(uv * vec2(6., 10.) + 9.) - .5) * .45 - (1.7 - uRegrow * 2.2)) * 4., 0., 1.);
    charA = burned * uChar * (1. - regrown);
    // burnt ground is ash-grey and sooty, lighter and colder than night grass,
    // so the scar reads at night too
    float soot = fbm(uv * vec2(34., 52.) + 4.2) * .6 + noise(uv * vec2(190., 300.)) * .25 + noise(uv * vec2(600., 950.)) * .15; // patchy soot + fine grain
    vec3 charCol = mix(vec3(.05, .045, .042), vec3(.20, .19, .18), smoothstep(.3, .75, soot)) + gr.rgb * .04;
    g = mix(g, charCol * mix(1., .42, uNight), charA * .94);
    // embers glowing in the black grass
    float en = noise(uv * vec2(300., 470.) + floor(t * .7));
    float emb = smoothstep(.8, .95, en) * (.55 + .45 * sin(t * 3. + en * 40.));
    g += vec3(1., .32, .06) * emb * charA * clamp(uFireAmt * 1.3 + uSteam * .5, 0., 1.) * .9;
    // flames: patches burning across the black, and a bright line at the spreading front
    float patches = smoothstep(.5, .78, fbm(uv * vec2(11., 17.) + vec2(0., t * .04)));
    float ringF = exp(-pow((bdist - front) / .035, 2.)) * step(.02, uBurnR) * (1. - smoothstep(1.3, 1.6, uBurnR));
    float lick = fbm(vec2(uv.x * 46., uv.y * 60. + t * 1.8));
    float flame = clamp((burned * patches * .9 + ringF * 1.2) * smoothstep(.32, .8, lick) * uFireAmt, 0., 1.);
    vec3 ramp = mix(vec3(.55, .04, 0.), vec3(1., .5, .08), smoothstep(.1, .6, flame)) + vec3(1., .9, .55) * pow(flame, 3.);
    g += ramp * flame * 1.7;
    // the fireball floods the hill with light for a few seconds
    if (uImpact >= 0. && uImpact < 9.) { vec2 ld = (uv - uCrater) * vec2(1.7778, 2.6); g += gr.rgb * vec3(1., .55, .2) * exp(-uImpact * .45) * (.35 + 1.6 * exp(-dot(ld, ld) / .12)); }
    // the incoming meteor lights the hill, strongest where it will land
    if (uStreak > 0.) { vec2 ld = (uv - uCrater) * vec2(1.7778, 2.6); g += gr.rgb * vec3(1., .62, .32) * pow(uStreak, 3.) * (.3 + 1.1 * exp(-dot(ld, ld) / .09)); }
    // firelight on the grass that hasn't burned yet, just ahead of the front
    g += gr.rgb * vec3(1., .45, .16) * exp(-pow(max(0., bdist - front) / .14, 2.)) * uFireAmt * .55 * (1. - burned);
    // the crater: a rough dark bowl with thrown-out dirt, a molten heart and a ragged
    // glowing lip (no clean rings); fades as the hill recovers
    vec2 cd = (uv - uCrater) * vec2(1.7778, 3.3);
    float ang = atan(cd.y, cd.x);
    float rough = (noise(vec2(ang * 3.2, 1.7)) - .5) * .022 + (noise(vec2(ang * 9., 5.1)) - .5) * .01;
    float cr = length(cd) + rough, cvis = (1. - smoothstep(.55, 1., uRegrow)) * step(.001, uChar + uFireAmt);
    float ejecta = smoothstep(.13, .06, cr) * smoothstep(.45, .7, noise(cd * 55. + 2.)) * .6;
    g = mix(g, vec3(.06, .05, .045) * mix(1., .5, uNight), ejecta * cvis);
    float bowl = smoothstep(.064, .05, cr);
    g = mix(g, vec3(.015, .012, .01), bowl * cvis);
    float heart = smoothstep(.034, .0, cr + (noise(cd * 40. + t * .6) - .5) * .02);
    g += vec3(1., .38, .06) * heart * (.25 + .75 * uFireAmt) * cvis * (.65 + .35 * noise(cd * 90. + t * 1.5));
    float lip = exp(-pow((cr - .058) / .007, 2.)) * smoothstep(.35, .75, noise(vec2(ang * 7., t * .3)));
    g += vec3(1., .48, .12) * lip * .7 * uFireAmt * cvis;
  }
  // ── campfire light (os/campfire.js) ──
  // A warm pool on the grass: the hill is a ground plane seen at a low angle,
  // so the pool is squashed vertically, more towards the crest than towards us.
  // Light multiplies the grass colour (lit grass looks yellow-green, not orange),
  // with a tight hot core and a long soft tail.
  vec2 fd = (uv - uFirePos) * vec2(1.7778, 1.);
  fd.y *= fd.y < 0. ? 3.4 : 2.3;
  float fd2 = dot(fd, fd);
  float pool = uFire * (exp(-fd2 / .0012) * 1.1 + exp(-fd2 / .012) * .55 + exp(-fd2 / .05) * .12);
  vec3 fireCol = vec3(1., .56, .24);
  g += gr.rgb * fireCol * pool * 1.9 + fireCol * pool * pool * .05;
  vec3 col = mix(sky, g, gr.a);
  if (uMet > .5) {
    // the sky reacts: smoke hides the stars and the horizon glows red-orange
    float skyMask = 1. - gr.a, hz = smoothstep(.15, .62, uv.y);
    col = mix(col, col * vec3(.5, .3, .24) + vec3(.40, .09, .02) * hz * (.45 + .55 * uFireAmt), uSkyFire * skyMask);
    // smoke: a column from the crater that widens and leans as it rises, plus a haze sheet
    vec2 sp = uv - uCrater;
    float hgt = -sp.y;
    float lean = hgt * hgt * .9 + sin(hgt * 7. + t * .35) * .02 * hgt * 6.;
    float wid = .03 + hgt * .55;
    float plume = smoothstep(wid, wid * .25, abs(sp.x * 1.7778 - lean)) * smoothstep(-.03, .02, hgt) * exp(-hgt * 1.1);
    float sn = fbm(vec2(uv.x * 4.5 - t * .01, uv.y * 3.2 + t * .07));
    float haze = smoothstep(.78, .25, uv.y) * sn;
    float smokeD = clamp(uSmoke * (plume * sn * 1.9 + haze * .75) + uSteam * plume * sn * 1.2, 0., .92);
    vec3 smokeCol = mix(vec3(.07, .065, .065), vec3(.62, .26, .08), uFireAmt * clamp(.4 - hgt * 1.6, 0., 1.) + uFireAmt * .15);
    smokeCol = mix(smokeCol, vec3(.55, .57, .62) * mix(1., .5, uNight), uSteam);
    col = mix(col, smokeCol, smokeD);
    // embers rising from the burning hill
    if (uFireAmt > .05) {
      float aspect = uRes.x / uRes.y;
      for (int L = 0; L < 2; L++) {
        float k = 22. + float(L) * 14.;
        vec2 q = vec2(vUv.x * aspect, vUv.y) * k + vec2(sin(t * .5 + float(L)) * .8, t * (.9 + float(L) * .5));
        vec2 ce = floor(q), f = fract(q);
        vec2 cp = vec2(hash(ce + float(L)), hash(ce + 5.3 + float(L)));
        float e = smoothstep(.06, 0., length(f - cp)) * step(.86, hash(ce + 2.7));
        col += vec3(1., .45, .1) * e * uFireAmt * smoothstep(.3, .7, vUv.y) * (1.2 - float(L) * .4);
      }
    }
    // the meteor: a jagged rock with glowing cracks inside a plasma envelope,
    // a turbulent flame trail with a white-hot core, a black smoke wake and
    // burning fragments breaking off. It swells as it comes closer and lights
    // the clouds and the hill on its way down.
    if (uStreak > 0.) {
      float p = uStreak;
      vec2 asp = vec2(1.7778, 1.);
      vec2 A = uCrater + vec2(.78, -.9), B = uCrater;
      vec2 head = mix(A, B, p);
      vec2 dir = normalize((B - A) * asp), nrm = vec2(-dir.y, dir.x);
      vec2 v = (uv - head) * asp;
      float along = dot(v, -dir), across = dot(v, nrm);
      float size = mix(.014, .055, p * p);
      float behind = step(0., along);
      // smoke wake: wide, dark, churning, starts a little behind the head
      float sw = size * (1.6 + along * 7.);
      float smokeT = behind * smoothstep(sw, sw * .3, abs(across) + (fbm(vec2(along * 7. - t * 2.5, across * 14.)) - .5) * sw * 1.6)
                   * smoothstep(.01, .12, along) * exp(-along * 1.1);
      col = mix(col, vec3(.09, .075, .07), clamp(smokeT * .8, 0., .85));
      // flame trail: ragged edges, orange to yellow
      float turb = fbm(vec2(along * 16. - t * 11., across * 34.));
      float fw = size * (.85 + along * 5.5);
      float flameT = behind * exp(-along * (2.4 - p)) * smoothstep(fw, fw * .15, abs(across) + (turb - .5) * fw * 1.3);
      col += mix(vec3(1., .22, .02), vec3(1., .72, .32), turb) * flameT * 1.7;
      // white-hot core of the trail
      float coreT = behind * exp(-along * 5.) * exp(-pow(across / (size * .32 + along * .045), 2.));
      col += vec3(1., .96, .88) * coreT * 2.2;
      // plasma envelope around the head (pushed forward a little: the bow shock)
      vec2 vb = v + dir * size * .35;
      float hd = length(v), env = exp(-pow(max(0., length(vb) - size * .8) / (size * 1.3), 2.));
      col += vec3(1., .5, .16) * env * 1.4 + vec3(1., .9, .7) * exp(-pow(max(0., length(vb) - size * .75) / (size * .35), 2.)) * .9;
      // the rock: irregular, dark, cracks glowing, the leading edge white-hot
      float ra = atan(v.y, v.x);
      float rr = size * .62 * (1. + (noise(vec2(ra * 2.3, 3.)) - .5) * .55 + (noise(vec2(ra * 6.1, 8.)) - .5) * .18);
      float rock = smoothstep(rr, rr * .86, hd);
      float cracks = smoothstep(.6, .78, noise(v / size * 7. + t * .6));
      float lead = smoothstep(-.2, .9, dot(normalize(v + .00001), dir)) * smoothstep(rr * .55, rr, hd);
      vec3 rockCol = mix(vec3(.10, .06, .045), vec3(1., .58, .18), cracks * .85) + vec3(1., .85, .6) * lead * .9;
      col = mix(col, rockCol, rock);
      // fragments breaking off and burning up beside the trail
      for (int i = 0; i < 5; i++) {
        float fi = float(i);
        float lag = (.06 + fi * .05) * (.35 + p);
        vec2 fp = head - dir / asp * lag + nrm / asp * (hash(vec2(fi, 1.)) - .5) * .11 * p;
        vec2 fv = (uv - fp) * asp;
        float fa = dot(fv, -dir), fc = dot(fv, nrm), fs = size * (.16 + hash(vec2(fi, 4.)) * .14);
        float ft = step(0., fa) * exp(-fa * 10.) * exp(-pow(fc / (fs * .9 + fa * .03), 2.));
        col += vec3(1., .58, .22) * (ft * 1.3 + exp(-dot(fv, fv) / (fs * fs)) * 1.8) * smoothstep(.2, .35, p);
      }
      // it lights the world: the sky, and the clouds from below
      float light = p * p;
      col += vec3(.55, .33, .18) * light * .38 * (1. - gr.a * .5);
      col += vec3(1., .5, .2) * c * light * .55 * (1. - gr.a);
    }
    // impact fireball: a billowing dome bursts up from the crater. White-hot at the
    // heart, orange through the body, sooty at the edges, with shaded folds; as it
    // cools it climbs, darkens and turns into the smoke column.
    if (uImpact >= 0. && uImpact < 9.) {
      float ti = uImpact;
      float grow = 1. - exp(-ti * 1.3);
      float r = .03 + .27 * grow;
      vec2 ctr = uCrater + vec2(0., -r * .62 - ti * .012);
      vec2 fd = (uv - ctr) * vec2(1.7778, 1.2);
      // domain-warped billows, rolling outward
      vec2 wq = fd / r * 2.2;
      vec2 warp = vec2(fbm(wq + vec2(0., -ti * .5)), fbm(wq + vec2(4.3, -ti * .45))) - .5;
      float bil = fbm(wq * 1.7 + warp * 2.2 + vec2(0., -ti * .7));
      float len = length(fd) / r + (bil - .5) * .55;
      float dens = smoothstep(1., .62, len);
      // soft base that sits on the hill instead of a straight cut
      float base = smoothstep(r * .75, r * .15, (uv.y - uCrater.y) * 1.2 + (bil - .5) * r * .5);
      dens *= base;
      float cool = smoothstep(.0, 5.5, ti);
      float temp = clamp((1. - len) * 1.6 + bil * .35 - cool * .9, 0., 1.);
      vec3 hot = mix(vec3(1., .42, .06), vec3(1., .93, .7), smoothstep(.55, .95, temp));
      vec3 body = mix(vec3(.16, .08, .05), hot, smoothstep(.05, .45, temp));
      // folds: crevices darker, tops catching light
      float fold = smoothstep(.35, .7, bil);
      body *= .55 + .65 * fold;
      body += vec3(1., .5, .15) * pow(temp, 2.) * .6;
      col = mix(col, body, dens * (1. - smoothstep(6., 9., ti)) * .97);
    }
    // impact debris: burning rocks thrown out in arcs, falling back with trails,
    // and a dust wave rolling out along the ground
    if (uImpact >= 0. && uImpact < 6.) {
      float ti = uImpact;
      vec2 asp = vec2(1.7778, 1.);
      for (int i = 0; i < 16; i++) {
        float fi = float(i);
        float a = mix(-2.75, -.39, hash(vec2(fi, 3.)));            // upward fan
        float sp = .22 + hash(vec2(fi, 7.)) * .5;
        vec2 vel = vec2(cos(a), sin(a)) * sp / asp;
        vec2 pos = uCrater + vel * ti + vec2(0., .23) * ti * ti;   // gravity pulls it back
        vec2 velNow = vel + vec2(0., .46) * ti;
        vec2 d = (uv - pos) * asp, vdir = normalize(velNow * asp);
        float back = dot(d, -vdir), side = length(d + vdir * back);
        float sz = .004 + hash(vec2(fi, 9.)) * .006;
        float life = 1. - smoothstep(2.5, 4.5, ti + hash(vec2(fi, 2.)));
        float tr = step(0., back) * exp(-back * 18.) * exp(-pow(side / (sz * .8), 2.));
        float hd = exp(-dot(d, d) / (sz * sz));
        col += (vec3(1., .55, .15) * tr * 1.3 + vec3(1., .85, .55) * hd * 1.6) * life * step(.0, ti);
      }
      // dust wave: a low, churning brown wall racing outward
      vec2 dd = (uv - uCrater) * vec2(1.7778, 2.6);
      float dl = length(dd), rd = ti * .55;
      float wall = exp(-pow((dl - rd) / (.05 + ti * .05), 2.)) * smoothstep(.12 + ti * .04, -.02, uCrater.y - uv.y) * exp(-ti * .45);
      float dn = fbm(dd * 9. + vec2(ti * .6, 0.));
      col = mix(col, mix(vec3(.30, .22, .15), vec3(.85, .45, .18), exp(-ti * .8)) * (.6 + dn * .6), clamp(wall * (.5 + dn) * .85, 0., .9));
    }
    col += vec3(1., .92, .82) * uBoom;
  }
  // a faint warm haze in the air around the flames (also over the sky above the crest)
  vec2 fh = (uv - uFirePos - vec2(0., -.012)) * vec2(1.7778, 1.25);
  col += fireCol * uFire * exp(-dot(fh, fh) / .0016) * .12;
  // ── fog swallows the horizon ──
  float band = exp(-pow((uv.y - .58) / .13, 2.));
  float fogAmt = uFog * (.22 + .66 * band + .18 * (1. - uv.y));
  col = mix(col, mix(vec3(.80, .82, .84), vec3(.10, .11, .14), uNight), clamp(fogAmt, 0., .8));
  // ── rain in the air ──
  if (uRain > .01) {
    vec2 rp = vUv * uRes; rp.x += rp.y * .16;
    float colId = floor(rp.x / 3.);
    float h = hash(vec2(colId, 1.));
    // falls downwards: the phase grows with time and shrinks with height
    float fall = fract(h * 13. + t * (1.1 + h * .9) - rp.y / (uRes.y * .45));
    float streak = step(.93, fall) * (1. - (fall - .93) / .07) * step(.55, hash(vec2(colId, 7.))); // bright head at the bottom, fading tail above
    col = mix(col, vec3(.78, .82, .9) * (1. - uNight * .7), streak * .32 * uRain);
  }
  // ── snow in the air ──
  if (uSnow > .01) {
    float aspect = uRes.x / uRes.y;
    for (int L = 0; L < 3; L++) {
      float k = 9. + float(L) * 7.;
      vec2 q = vec2(vUv.x * aspect, vUv.y) * k + vec2(sin(t * .3 + float(L)) * .6, -t * (.35 + float(L) * .12));
      vec2 cell = floor(q), f = fract(q);
      vec2 cp = vec2(hash(cell + float(L)), hash(cell + 3.1 + float(L)));
      float d = length(f - cp);
      float flake = smoothstep(.07 - float(L) * .015, 0., d) * step(.55, hash(cell + 9.));
      col = mix(col, vec3(.96), flake * uSnow * (.9 - float(L) * .2));
    }
  }
  gl_FragColor = vec4(col, 1.);
}`;

    const TARGETS = {
        clear:  { cover: 0.06, dark: 0,    rain: 0,   snow: 0, fog: 0,    wind: 1 },
        cloudy: { cover: 0.55, dark: 0.22, rain: 0,   snow: 0, fog: 0,    wind: 1.4 },
        fog:    { cover: 0.40, dark: 0.18, rain: 0,   snow: 0, fog: 0.78, wind: 0.5 },
        rain:   { cover: 0.80, dark: 0.55, rain: 0.7, snow: 0, fog: 0.12, wind: 2.2 },
        storm:  { cover: 0.97, dark: 0.86, rain: 1,   snow: 0, fog: 0.08, wind: 3.4 },
        snow:   { cover: 0.72, dark: 0.30, rain: 0,   snow: 1, fog: 0.15, wind: 1.2 },
    };
    const cur = { cover: 0.06, dark: 0, rain: 0, snow: 0, fog: 0, wind: 1, snowCover: 0, night: 0, gold: 0, flash: 0 };
    let target = TARGETS.clear;
    let canvas = null, gl = null, prog = null, uni = {}, texSky = null, texGround = null, imgW = 1920, imgH = 1080;
    const fire = { amount: 0, u: 0.64, v: 0.6 }; // set by os/campfire.js
    // set by os/meteor.js every frame it changes (see setMeteor)
    const meteor = { on: 0, noShock: 0, streak: 0, impact: -1, boom: 0, burnR: 0, fireAmt: 0, smoke: 0, char: 0, regrow: 0, skyFire: 0, steam: 0, u: 0.4, v: 0.6 };
    let ready = false, failed = false, running = false, raf = 0, lastT = 0, drift = 0, time = 0, flashQueue = [];
    // Polish round 5 (R3): automatic quality. 0 = full, 1 = rendered at 60 %
    // size (stretched; the clouds are soft so it barely shows), 2 = still: the
    // weather and time of day are redrawn every 5 s instead of animating. After
    // each start it watches 4 s of frames; slow frames step it down. The level
    // is kept for this visit (sessionStorage), the debug panel can reset it.
    const QUALITY_KEY = 'knoxia_living_quality';
    let quality = (() => { try { return Math.min(2, Number(sessionStorage.getItem(QUALITY_KEY)) || 0); } catch (e) { return 0; } })();
    let probe = null; // { until, frames, cpu, gaps }
    let stillTimer = 0;
    function setQuality(q, why) {
        quality = Math.max(0, Math.min(2, q));
        try { sessionStorage.setItem(QUALITY_KEY, String(quality)); } catch (e) {}
        if (why) console.info(`[living wallpaper] quality ${quality} (${why})`);
        if (canvas) canvas.dataset.quality = String(quality);
        if (running) { stop(); start(); }
    }

    function active() {
        if (failed) return false;
        const os = document.getElementById('os-layer');
        const desktop = document.getElementById('desktop');
        return !!(desktop && os && os.style.display !== 'none' && getSelectedWallpaper() === 'bliss' && !document.hidden);
    }

    // ── setup ────────────────────────────────────────────────────────────
    function loadImage(src) { return new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = src; }); }
    function makeTex(img) {
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        return t;
    }
    async function init() {
        if (ready || failed || canvas) return;
        const desktop = document.getElementById('desktop'); if (!desktop) return;
        canvas = document.createElement('canvas'); canvas.className = 'living-wallpaper';
        gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: 'low-power' });
        if (!gl) { failed = true; canvas = null; return; }
        const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
        try {
            prog = gl.createProgram();
            gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
            gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
            gl.useProgram(prog);
            const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
            const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
            ['uSky', 'uGround', 'uScale', 'uOffset', 'uRes', 'uTime', 'uDrift', 'uCover', 'uDark', 'uRain', 'uSnow', 'uSnowCover', 'uFog', 'uFlash', 'uNight', 'uGold', 'uFire', 'uFirePos', 'uMet', 'uStreak', 'uImpact', 'uBoom', 'uBurnR', 'uFireAmt', 'uSmoke', 'uChar', 'uRegrow', 'uSkyFire', 'uSteam', 'uCrater', 'uNoShock'].forEach(n => { uni[n] = gl.getUniformLocation(prog, n); });
            const [sky, ground] = await Promise.all([loadImage('./wallpaper/bliss_sky.jpg'), loadImage('./wallpaper/bliss_ground.webp')]);
            imgW = sky.naturalWidth; imgH = sky.naturalHeight;
            gl.activeTexture(gl.TEXTURE0); texSky = makeTex(sky);
            gl.activeTexture(gl.TEXTURE1); texGround = makeTex(ground);
            gl.uniform1i(uni.uSky, 0); gl.uniform1i(uni.uGround, 1);
            canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); failed = true; stop(); canvas?.remove(); });
            ready = true;
            snapToTargets();
            sync();
        } catch (error) {
            console.warn('[living wallpaper] off:', error);
            failed = true; canvas = null;
        }
    }

    // ── state ────────────────────────────────────────────────────────────
    function sunFactors() {
        // night 0..1 and golden hour 0..1 from the real Stockholm sun
        const now = World.now();
        const { sunrise, sunset, polar } = World.sunTimes(now);
        if (polar) return { night: polar === 'night' ? 1 : 0, gold: 0 };
        const min = d => (now - d) / 60000;
        const toRise = min(sunrise), toSet = min(sunset); // minutes since sunrise/sunset (negative = before)
        let night;
        if (toRise < -45 || toSet > 45) night = 1;
        else if (toRise < 25) night = Math.min(1, Math.max(0, (25 - toRise) / 70));
        else if (toSet > -25) night = Math.min(1, Math.max(0, (toSet + 25) / 70));
        else night = 0;
        const goldOf = m => Math.max(0, 1 - Math.abs(m) / 75);
        const gold = Math.max(goldOf(toRise - 20), goldOf(toSet + 20)) * (1 - night * 0.6);
        return { night, gold };
    }
    function retarget() {
        const kind = World.weather()?.kind || 'clear';
        target = TARGETS[kind] || TARGETS.clear;
    }
    function snapToTargets() {
        retarget();
        Object.assign(cur, { cover: target.cover, dark: target.dark, rain: target.rain, snow: target.snow, fog: target.fog, wind: target.wind });
        Object.assign(cur, sunFactors());
        if (target.snow) cur.snowCover = 0.35;
    }
    function ease(dt) {
        // storms roll in over ~40 s, clear up a little faster; snow settles over minutes
        const build = target.cover > cur.cover ? 1 / 40 : 1 / 28;
        ['cover', 'dark', 'fog', 'wind'].forEach(k => { cur[k] += (target[k] - cur[k]) * Math.min(1, dt * build * 2.2); });
        // rain and snow only start once the clouds are mostly there
        const ready = cur.cover > target.cover * 0.75 ? 1 : 0;
        cur.rain += (target.rain * ready - cur.rain) * Math.min(1, dt / 6);
        cur.snow += (target.snow * ready - cur.snow) * Math.min(1, dt / 6);
        cur.snowCover = Math.max(0, Math.min(1, cur.snowCover + (target.snow ? dt / 420 : -dt / 900)));
        const sun = sunFactors();
        cur.night += (sun.night - cur.night) * Math.min(1, dt / 4);
        cur.gold += (sun.gold - cur.gold) * Math.min(1, dt / 4);
        // lightning: queued flashes with a quick double-strike decay
        const now = performance.now();
        while (flashQueue.length && flashQueue[0] <= now) { flashQueue.shift(); cur.flash = 1; }
        cur.flash *= Math.pow(0.0008, dt);
    }

    // ── draw ─────────────────────────────────────────────────────────────
    function resize() {
        const desktop = document.getElementById('desktop'); if (!desktop || !canvas) return;
        const scale = Math.min(1, window.devicePixelRatio || 1) * (quality >= 1 ? 0.6 : 1);
        const w = Math.max(1, Math.round(desktop.clientWidth * scale)), h = Math.max(1, Math.round(desktop.clientHeight * scale));
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    }
    function draw() {
        resize();
        const w = canvas.width, h = canvas.height;
        gl.viewport(0, 0, w, h);
        // background-size: cover, centred
        const s = Math.max(w / imgW, h / imgH);
        const sx = w / (imgW * s), sy = h / (imgH * s);
        gl.uniform2f(uni.uScale, sx, sy); gl.uniform2f(uni.uOffset, (1 - sx) / 2, (1 - sy) / 2);
        gl.uniform2f(uni.uRes, w, h);
        gl.uniform1f(uni.uTime, time); gl.uniform1f(uni.uDrift, drift);
        gl.uniform1f(uni.uCover, cur.cover); gl.uniform1f(uni.uDark, cur.dark); gl.uniform1f(uni.uRain, cur.rain);
        gl.uniform1f(uni.uSnow, cur.snow); gl.uniform1f(uni.uSnowCover, cur.snowCover); gl.uniform1f(uni.uFog, cur.fog);
        gl.uniform1f(uni.uFlash, Math.min(1, cur.flash)); gl.uniform1f(uni.uNight, cur.night); gl.uniform1f(uni.uGold, cur.gold);
        gl.uniform1f(uni.uFire, fire.amount); gl.uniform2f(uni.uFirePos, fire.u, fire.v); fireDrawn = fire.amount;
        const m = meteor;
        gl.uniform1f(uni.uMet, m.on); gl.uniform1f(uni.uStreak, m.streak); gl.uniform1f(uni.uImpact, m.impact); gl.uniform1f(uni.uBoom, m.boom);
        gl.uniform1f(uni.uBurnR, m.burnR); gl.uniform1f(uni.uFireAmt, m.fireAmt); gl.uniform1f(uni.uSmoke, m.smoke); gl.uniform1f(uni.uChar, m.char);
        gl.uniform1f(uni.uRegrow, m.regrow); gl.uniform1f(uni.uSkyFire, m.skyFire); gl.uniform1f(uni.uSteam, m.steam); gl.uniform2f(uni.uCrater, m.u, m.v); gl.uniform1f(uni.uNoShock, m.noShock || 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    function frame(now) {
        if (!running) return;
        raf = requestAnimationFrame(frame);
        if (now - lastT < 41) return; // ~24 fps
        const gap = now - lastT;
        const dt = Math.min(0.25, gap / 1000); lastT = now;
        if (!active()) return;
        time += dt;
        drift += dt * 0.00012 * cur.wind; // a full screen of drift takes ~2 h in calm weather
        ease(dt);
        const t0 = performance.now();
        draw();
        if (probe) watchFrame(performance.now() - t0, gap, now);
    }
    // Slow when the draw call itself blocks (software rendering) for > 14 ms on
    // average, or when frames arrive less than ~16 times a second (target is 24).
    function watchFrame(cpu, gap, now) {
        probe.frames++; probe.cpu += cpu; probe.gaps.push(gap);
        if (now < probe.until) return;
        const avgCpu = probe.cpu / probe.frames;
        const gaps = probe.gaps.sort((a, b) => a - b), median = gaps[Math.floor(gaps.length / 2)] || 0;
        probe = null;
        if (quality < 2 && (avgCpu > 14 || median > 62)) setQuality(quality + 1, `draw ${avgCpu.toFixed(1)} ms, frame gap ${Math.round(median)} ms`);
    }
    function still() { if (!ready || !active()) return; ease(10); draw(); }

    function start() {
        if (!ready) return;
        if (World.prefs.reduceMotion()) { running = false; cancelAnimationFrame(raf); still(); return; }
        if (running) return;
        running = true; lastT = performance.now();
        if (quality >= 2) { // still mode: a fresh frame every 5 s
            still();
            stillTimer = setInterval(() => { if (!active()) return; time += 5; ease(5); draw(); }, 5000);
            return;
        }
        probe = { until: performance.now() + 4000, frames: 0, cpu: 0, gaps: [] };
        raf = requestAnimationFrame(frame);
    }
    function stop() { running = false; cancelAnimationFrame(raf); clearInterval(stillTimer); probe = null; }

    // Called on boot and whenever the wallpaper changes.
    function sync() {
        const desktop = document.getElementById('desktop');
        // Polish round 4 (U5): the "Living wallpaper" setting falls back to the still image.
        const on = desktop && getSelectedWallpaper() === 'bliss' && settingEnabled('living_wallpaper', true);
        if (!on) { stop(); canvas?.remove(); return; }
        if (!canvas && !failed) { init(); return; }
        if (!ready) return;
        if (canvas.parentElement !== desktop) desktop.prepend(canvas);
        retarget(); start(); still();
    }

    World.on('weather', () => { retarget(); if (!running) still(); });
    World.on('debug', () => { if (!running) still(); });
    World.on('minute', () => { if (!running) still(); });
    window.addEventListener('knoxia:lightning', () => {
        if (World.prefs.reduceScares() || World.prefs.reduceMotion()) return;
        const now = performance.now();
        flashQueue.push(now, now + 140 + Math.random() * 120);
    });
    window.addEventListener('resize', () => { if (ready && !running) still(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && ready) { lastT = performance.now(); } });
    window.addEventListener('knoxiaos:shutdown', () => { stop(); canvas?.remove(); });
    // Audit B8: some compositors leave a stale strip of a closed window over a
    // WebGL canvas. Nudging the canvas layer after the close animation repaints it.
    window.addEventListener('knoxia:window-closed', () => setTimeout(() => {
        if (!canvas?.isConnected) return;
        canvas.style.opacity = '0.999';
        requestAnimationFrame(() => requestAnimationFrame(() => { if (canvas) canvas.style.opacity = ''; }));
    }, 320));

    // For os/campfire.js: where an image point lands on screen (CSS px inside
    // #desktop, same cover-fit as the shader), the fire light, and whether the
    // wallpaper is animating (still mode redraws every 5 s).
    function mapImage(u, v) {
        const desk = document.getElementById('desktop');
        if (!desk) return null;
        const w = desk.clientWidth, h = desk.clientHeight;
        const s = Math.max(w / imgW, h / imgH);
        return { x: (u * imgW - imgW / 2) * s + w / 2, y: (v * imgH - imgH / 2) * s + h / 2, scale: s };
    }
    // When the wallpaper isn't animating (still mode, Reduce motion), the light is
    // redrawn only when it changes noticeably, so a burning fire costs nothing.
    let fireDrawn = -1;
    // os/meteor.js passes its state; redrawn right away when the wallpaper isn't animating.
    function setMeteor(state) {
        Object.assign(meteor, state);
        const animating = running && quality < 2 && !World.prefs.reduceMotion();
        if (ready && canvas?.isConnected && !animating) draw();
    }
    function setFire(amount, u, v) {
        fire.amount = Math.max(0, amount);
        if (u != null) { fire.u = u; fire.v = v; }
        const animating = running && quality < 2 && !World.prefs.reduceMotion();
        if (ready && canvas?.isConnected && !animating && Math.abs(fire.amount - fireDrawn) > 0.05) draw();
    }
    return { sync, get ready() { return ready; }, get quality() { return quality; }, get animating() { return running && quality < 2 && !World.prefs.reduceMotion(); },
             get night() { return cur.night; }, get active() { return !!canvas?.isConnected && ready; }, mapImage, setFire, setMeteor, setQuality, _state: cur };
})();

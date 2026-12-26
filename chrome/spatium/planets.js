/**
 * planets.js: draws the planets and their names.
 *
 * A planet is not a picture. It is a real sphere with a map of its ground wrapped around it:
 *
 *   1. map    Once, when a planet is first needed, the graphics card works out its whole ground
 *             (height, brightness, shine) and keeps it as a map with six square sides, like an
 *             unfolded box. This is the heavy part, so it is spread over the first few frames.
 *   2. show   Every frame, for each pixel, it works out which point of the sphere is there, looks
 *             that point up on the map, and lets the light fall on it. This is cheap, so planets
 *             can turn, tilt and pass through light and shadow at any frame rate.
 *
 * You see a planet from where the camera is. Close by you look down on it and its ring is wide open;
 * far away you look at it from the side and the ring is a thin line. See lookAt() in start.js.
 *
 * Names are pictures on the same canvas, so they glide with their planet. Normal page text jumps
 * from pixel to pixel.
 *
 * Each kind of ground is its own small program (TYPE below). One big program for all of them
 * would take many seconds to compile on Windows.
 *
 *   0 stormy gas giant   1 calm gas giant   2 living world   3 ice      4 volcanic
 *   5 thick cloud        6 desert           7 grey moon      8 dark moon
 *   9 not a planet: the clouds above a living world
 */

/* ---------- the ground: used once per planet, to make its map ---------- */
const GROUND = `
uniform float uSeed; /* makes each planet unique */
/* noise: vn is smooth random hills, fbm adds finer and finer layers of it, ridge makes sharp crests */
float h1(vec3 p){ p=fract(p*.1031+uSeed*.0137); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
const mat3 M=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=M*p*2.03; a*=.5; } return s; }
float ridge(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*(1.-abs(vn(p)*2.-1.)); p=M*p*2.1; a*=.5; } return s; }
/* one size of crater: dark floor, bright raised rim, soft rays */
float crater(vec3 p,float keep){ vec3 i=floor(p),f=fract(p); float s=0.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z),c=i+g; float k=h1(c+7.7); if(k>keep) continue;
    vec3 o=g+.5+(vec3(h1(c),h1(c+3.1),h1(c+5.3))-.5)*.7-f; float r=.2+.28*h1(c+9.2), d=length(o)/r;
    s+=(smoothstep(1.,.75,d)*-.8+smoothstep(.72,.98,d)*smoothstep(1.35,1.,d)*.9+smoothstep(2.4,1.,d)*.12)*(.4+.6*h1(c+2.)); }
  return s; }
/* x = brightness of the ground, y = height, z = gloss, w = own glow */
vec4 ground(vec3 q){

#if TYPE==0||TYPE==1
  { // gas giant: 0 stormy, 1 calm and pale
    float w=TYPE==0?1.:.35;
    vec3 s=vec3(q.x*1.6,q.y*4.,q.z*1.6); float turb=fbm(s*1.4)-.5, y=q.y+turb*.11*w;
    float b=vn(vec3(2.,y*8.,1.))*.5+vn(vec3(5.,y*19.,3.))*.3+vn(vec3(9.,y*41.,4.))*.2;
    float fil=fbm(vec3(q.x*3.+turb*2.5,y*22.,q.z*3.))-.5;
    float c=mix(.32,.92,smoothstep(.25,.75,b))+fil*.34*w;
    vec3 sp=normalize(vec3(.55,-.36,.75)); vec3 d=q-sp; float e=length(vec3(d.x*.62,d.y*1.35,d.z*.62))/.2;
    if(TYPE==0){ float sw=.5+.5*sin(e*9.-atan(d.y*2.,d.x)*2.); c=mix(c,mix(.9,.76,sw*smoothstep(0.,.8,e)),smoothstep(1.,.75,e)); c*=1.-.35*smoothstep(.16,0.,abs(e-1.08)); }
    c*=1.-.3*smoothstep(.72,1.,abs(q.y)); return vec4(c,0.,0.,0.); }

#elif TYPE==2
  { // living world: seas and coasts (its clouds are layer 9)
    float n=fbm(q*2.1)+.35*(fbm(q*7.)-.5), land=smoothstep(.5,.53,n), ice=smoothstep(.8,.9,abs(q.y)+(vn(q*9.)-.5)*.16);
    float c=mix(.09+.05*smoothstep(.36,.5,n),.3+.45*fbm(q*9.),land); c=mix(c,.92,ice);
    return vec4(c,land*(.05+.8*(n-.5)),(1.-land)*(1.-ice),0.); }

#elif TYPE==9
  { // the clouds of a living world
    vec3 w=q+.28*vec3(fbm(q*2.7+4.),fbm(q*2.7+8.),fbm(q*2.7+1.)); float c=smoothstep(.5,.74,fbm(w*vec3(2.4,4.4,2.4)+9.));
    return vec4(c*.92,c*.05,0.,0.); }

#elif TYPE==3
  { // ice shell with long cracks
    vec3 w=q+.22*vec3(fbm(q*2.),fbm(q*2.+5.),fbm(q*2.+9.)); float k=0.;
    for(int i=0;i<3;i++){ float f=1.7+float(i)*1.9; k=max(k,smoothstep(.055,.0,abs(vn(w*f+float(i)*7.)-.5))*(1.-float(i)*.24)); }
    float c=.72+.3*(fbm(q*5.)-.5)-k*.5-.22*smoothstep(.5,.7,fbm(q*1.7+3.)); return vec4(c,-k*.35+fbm(q*14.)*.08,.35,0.); }

#elif TYPE==4
  { // young volcanic world: dark crust, glowing seams
    vec3 w=q+.2*vec3(fbm(q*3.),fbm(q*3.+5.),fbm(q*3.+9.)); float n=vn(w*3.4), m=vn(w*7.6+4.);
    float s=smoothstep(.05,0.,abs(n-.5))*.9+smoothstep(.035,0.,abs(m-.5))*.5, act=smoothstep(.4,.62,fbm(q*1.6+2.));
    return vec4(.16+.22*fbm(q*6.),fbm(q*6.)*.7,.0,s*act); }

#elif TYPE==5
  { // thick swirling cloud
    vec3 w=vec3(q.x,q.y*1.7,q.z)+.5*vec3(fbm(q*1.6+0.),fbm(q*1.6+4.),fbm(q*1.6+8.)); float c=fbm(w*vec3(1.8,3.6,1.8)+fbm(w*3.)*.9);
    return vec4(.42+.75*smoothstep(.3,.75,c)*.75,c*.12,0.,0.); }

#elif TYPE==6
  { // desert: dark plains, canyon, polar cap
    float n=fbm(q*1.9+2.), d=fbm(vec3(q.x*6.,q.y*16.,q.z*6.)), cap=smoothstep(.83,.88,abs(q.y)+(vn(q*8.)-.5)*.12);
    float can=smoothstep(.035,0.,abs(q.y+.12+(fbm(q*4.)-.5)*.35))*smoothstep(.35,.6,fbm(q*1.3+6.));
    float c=mix(.24,.66,smoothstep(.36,.6,n))+(d-.5)*.22-can*.34; float cr=crater(q*4.5,.22); return vec4(mix(c+cr*.12,.97,cap),n*.5+cr*.2-can*.5,0.,0.); }

#else
  // cratered moon (7 grey, 8 dark)
  float m=smoothstep(.42,.62,fbm(q*1.5+1.)), c1=crater(q*2.3,.42),c2=crater(q*5.1+3.,.5),c3=crater(q*11.+7.,.5);
  float c=mix(.34,.72,m)+c1*.2+c2*.15+c3*.1+(fbm(q*12.)-.5)*.2; return vec4(TYPE==8?c*.55:c,c1*.42+c2*.24+c3*.11+fbm(q*7.)*.16,0.,0.);
#endif
}
`;
/* One side of the map. Red is brightness, green and blue are how the ground slopes, alpha is shine (or glow on a volcanic world). */
const MAP_SIDE = `
uniform mat3 uSide; uniform float uStep; varying vec2 vP;
void main() {
  vec3 q = normalize(uSide * vec3(vP, 1.)); vec4 g = ground(q); vec2 slope = vec2(0.);
  if (STEPS == 3) {
    vec3 tx = normalize(cross(vec3(0., 1., .01), q)), ty = cross(q, tx);
    slope = (vec2(ground(normalize(q + tx * uStep)).y, ground(normalize(q + ty * uStep)).y) - g.y) / uStep * .11;
  }
  gl_FragColor = vec4(g.x * .8, slope * .5 + .5, max(g.z, g.w));
}`;
/* How dense a ring is from its inner to its outer edge, with a dark gap at 62%. */
const RING_LINE = `
varying vec2 vP;
void main() { float x = vP.x * .5 + .5, r = 1.32 + x * .98;
  float d = .35 + .65 * vn(vec3(r * 15., 1., 2.)); d *= .65 + .35 * vn(vec3(r * 60., 4., 2.));
  d *= smoothstep(0., .1, x) * smoothstep(1., .95, x); d *= 1. - .93 * smoothstep(.018, .008, abs(x - .62)); d *= mix(.45, 1., smoothstep(.12, .3, x));
  gl_FragColor = vec4(d); }`;

/* ---------- one planet on the screen: used every frame ----------
   uR radius in pixels, uL direction of the light, uTurn how the planet is turned (its columns are its own
   x, y and z axis as you see them, so the second one is its pole), uCloudTurn the same for its clouds,
   uKind x air around it, y how soft the edge of the night is, z glows, w a gas giant or cloud world,
   uMoon a moon between the planet and the light (place and size), uA opacity, uLit brightness,
   uH how selected it is (0 to 1), uW width of the outline. Everything is measured in planet radiuses. */
const PLANET = SPATIUM.dots ? SPATIUM.dotPlanet : `
uniform samplerCube uMap, uCloud; uniform sampler2D uRingLine;
uniform float uR, uHalf, uRing, uCloudy, uLit, uA, uH, uW; uniform vec3 uL; uniform mat3 uTurn, uCloudTurn; uniform vec4 uKind, uMoon;
varying vec2 vP;
float ringAt(float r) { return r < 1.32 || r > 2.3 ? 0. : texture2D(uRingLine, vec2((r - 1.32) / .98, .5), -.5).x; }
/* distance from the middle in the plane of the ring; pole is never exactly from the side */
float inPlane(vec2 p, vec3 pole) { return length(vec3(p, -dot(pole.xy, p) / pole.z)); }
/* distance in pixels from the edge of the ring, below 0 inside it */
float fromRing(vec2 p, vec3 pole) {
  float r = inPlane(p, pole), g = max(.2, length(vec2(inPlane(p + vec2(.004, 0.), pole) - r, inPlane(p + vec2(0., .004), pole) - r)) / .004);
  return max(r - 2.3, 1.32 - r) / g * uR;
}
void main() {
  vec2 p = vP * uHalf; vec3 L = uL, pole = uTurn[1];
  pole.z = pole.z < 0. ? min(pole.z, -.035) : max(pole.z, .035);
  float r = length(p), px = 1.5 / uR, zs = sqrt(max(1. - r * r, 0.));
  vec3 n = r < 1. ? vec3(p, zs) : vec3(p / r, 0.);
  /* the ground: v * uTurn turns what you see back to the planet's own surface */
  vec3 q = n * uTurn; vec4 g = textureCube(uMap, q, -.5); float bright = g.x / .8, shine = g.w * (1. - uKind.z), glow = g.w * uKind.z;
  vec3 tx = normalize(cross(vec3(0., 1., .01), q)), ty = cross(q, tx);
  vec2 slope = g.yz * 2. - 1.;
  if (uCloudy > 0.) { /* clouds hang a little above the ground, turn at their own speed and drop a shadow */
    vec3 c = n * uCloudTurn; float cloud = textureCube(uCloud, c, -.5).x / .8, below = textureCube(uCloud, normalize(n + L * .035) * uCloudTurn).x / .8;
    bright = mix(bright * (1. - .55 * below), 1., cloud); shine *= 1. - cloud; slope *= 1. - cloud;
  }
  vec3 bump = normalize(n - uTurn * (tx * slope.x + ty * slope.y));
  /* sunlight, and what stands in its way */
  float facing = dot(n, L), day = pow(smoothstep(-uKind.y, 1., dot(bump, L)) * smoothstep(-uKind.y - .03, .12, facing), .82);
  if (uRing > 0.) { float t = -dot(pole, n) / dot(pole, L); if (t > 0.) day *= 1. - .8 * ringAt(length(n + L * t)); }
  if (uMoon.w > 0.) { vec3 to = uMoon.xyz - n; float along = dot(to, L); if (along > 0.) day *= mix(.06, 1., smoothstep(uMoon.w * .7, uMoon.w * 1.25, length(to - L * along))); }
  float c = bright * day * 1.2; if (uKind.w > 0.) c *= .5 + .42 * pow(zs, .45);
  c += shine * pow(max(dot(reflect(-L, n), vec3(0., 0., 1.)), 0.), 26.) * .85 * smoothstep(0., .2, facing);
  c += glow * (1.05 - .5 * day);
  c += uKind.x * pow(1. - zs, 2.6) * smoothstep(-.25, .7, facing);
  c += .035 * bright + .05 * pow(1. - zs, 3.); /* starlight: the night side is never completely black */
  float edge = smoothstep(1. + px * .5, 1. - px * .5, r);
  vec4 o = vec4(vec3(c) * edge, edge);
  if (r >= .97) o.rgb += uKind.x * .75 * exp((1. - r) * max(34., uR * .22)) * smoothstep(-.35, .8, dot(p / r, L.xy)) * (1. - o.a); /* air outside the edge */
  if (uRing > 0.) { /* the ring, in front or behind, with the planet's shadow on it */
    float z = -dot(pole.xy, p) / pole.z; vec3 P = vec3(p, z); float far = clamp(length(P), 1.321, 2.299), d = ringAt(far) * smoothstep(.5, -.5, fromRing(p, pole));
    float along = dot(P, L), sun = along < 0. ? smoothstep(.93, 1.05, sqrt(max(far * far - along * along, 0.))) : 1.;
    float light = (.2 + .62 * d) * (.04 + .96 * sun) * (.72 + .28 * abs(dot(pole, L))), a = d * .86;
    vec4 ring = vec4(vec3(light) * a, a); o = z > zs || r > 1. ? ring + o * (1. - a) : o + ring * (1. - o.a);
  }
  o.rgb = pow(clamp(o.rgb * uLit * (1. + .35 * uH), 0., 1.), vec3(.88));
  if (uH > .01) { float d = (r - 1.) * uR; if (uRing > 0.) d = min(d, fromRing(p, pole)); o = mix(o, vec4(1.), uH * smoothstep(-1., 0., d) * (1. - smoothstep(uW - .5, uW + .5, d))); } /* a white outline right on the edge */
  gl_FragColor = o * uA;
}`;

SPATIUM.planetStage = function () {
  const { gl, program, newBuffer, useBuffer } = SPATIUM;
  const SHARP = 2; // names are written twice as large as on screen, which keeps them sharp while they glide
  const PER_FRAME = 600000; // how many pixels of map may be made in one frame, so opening the page never stutters
  const CLOUDS = 9;
  //            air  soft glow gas
  const LOOK = [[0.26, 0.12, 0, 1], [0.26, 0.12, 0, 1], [0.55, 0.12, 0, 0], [0, 0.03, 0, 0], [0, 0.03, 1, 0], [0.42, 0.12, 0, 1], [0.1, 0.03, 0, 0], [0, 0.03, 0, 0], [0, 0.03, 0, 0]];

  const FLAT = "attribute vec2 a; varying vec2 vP; void main() { vP = a; gl_Position = vec4(a, 0., 1.); }";
  const kinds = {};
  const mapProgram = (type) => (kinds[type] ||= program(FLAT, `#define TYPE ${type}\n#define STEPS ${type < 2 || type === 5 || type === CLOUDS ? 1 : 3}\n` + GROUND + MAP_SIDE, ["a"]))();
  const ringProgram = program(FLAT, "#define TYPE 7\n" + GROUND + RING_LINE, ["a"]);

  /* puts a square on the screen: uBox = middle and half size in pixels */
  const PLACE = `
    attribute vec2 a; uniform vec4 uBox; uniform vec2 uWindow; varying vec2 vP;
    void main() { vP = a; gl_Position = vec4((uBox.xy + a * uBox.zw) / uWindow * 2. - 1., 0., 1.); }`;
  const showPlanet = program(PLACE, PLANET, ["a"]);
  /* The average of four points close together, so a name looks equally sharp wherever it is between two pixels. */
  const showName = program(PLACE, `
    uniform sampler2D uSheet; uniform vec2 uStep; uniform float uA; varying vec2 vP;
    vec4 at(float x, float y) { return texture2D(uSheet, vP * .5 + .5 + uStep * vec2(x, y)); }
    void main() { gl_FragColor = .25 * (at(-.5, -.5) + at(.5, -.5) + at(-.5, .5) + at(.5, .5)) * uA; }`, ["a"]);

  const square = newBuffer([-1, -1, 1, -1, -1, 1, 1, 1]);
  const paper = gl.createFramebuffer();
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  function newSheet(picture) {
    const sheet = { texture: gl.createTexture(), w: picture.width, h: picture.height };
    gl.bindTexture(gl.TEXTURE_2D, sheet.texture);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    for (const size of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, size, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    return sheet;
  }

  /* ---------- step 1: maps ---------- */
  /* the six sides: each lists the directions of its own x, its own y and straight ahead */
  const SIDES = [
    [0, 0, -1, 0, -1, 0, 1, 0, 0], [0, 0, 1, 0, -1, 0, -1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0],
    [1, 0, 0, 0, 0, -1, 0, -1, 0], [1, 0, 0, 0, -1, 0, 0, 0, 1], [-1, 0, 0, 0, -1, 0, 0, 0, -1],
  ];
  const maps = new Map(); // every map there is, so a planet and its folder view share one

  function newMap(target, wide, sides) {
    const texture = gl.createTexture();
    gl.bindTexture(target, texture);
    for (const side of sides) gl.texImage2D(side, 0, gl.RGBA, wide, target === gl.TEXTURE_2D ? 1 : wide, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const edge of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(target, edge, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return texture;
  }
  const cubeSides = SIDES.map((_, i) => gl.TEXTURE_CUBE_MAP_POSITIVE_X + i);
  const empty = newMap(gl.TEXTURE_CUBE_MAP, 1, cubeSides); // for planets without clouds
  gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
  const noRing = newMap(gl.TEXTURE_2D, 1, [gl.TEXTURE_2D]);
  gl.generateMipmap(gl.TEXTURE_2D);

  /* draws on a map instead of on the screen */
  function onMap(p, side, texture, wide, high, seed) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, paper);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, side, texture, 0);
    gl.viewport(0, 0, wide, high);
    gl.disable(gl.BLEND);
    gl.uniform1f(p.u.uSeed, seed);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /* The map of this ground, made side by side. Returns it once it is finished. */
  let spent = 0;
  function mapOf(type, seed, wide) {
    const key = [type, seed, wide].join();
    let map = maps.get(key);
    if (map?.done === 6) return map;
    const p = mapProgram(type);
    if (!p) return null;
    if (!map) maps.set(key, (map = { key, wide, done: 0, texture: newMap(gl.TEXTURE_CUBE_MAP, wide, cubeSides) }));
    gl.useProgram(p);
    gl.uniform1f(p.u.uStep, Math.max(0.008, 2 / wide));
    while (map.done < 6 && spent < PER_FRAME) {
      gl.uniformMatrix3fv(p.u.uSide, false, SIDES[map.done]);
      onMap(p, cubeSides[map.done++], map.texture, wide, wide, seed);
      spent += wide * wide;
    }
    if (map.done < 6) return null;
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, map.texture);
    gl.generateMipmap(gl.TEXTURE_CUBE_MAP); // smaller copies for when the planet is far away
    return map;
  }
  function ringOf(seed) {
    const key = "ring" + seed;
    if (maps.has(key)) return maps.get(key);
    const p = ringProgram();
    if (!p) return null;
    const map = { key, texture: newMap(gl.TEXTURE_2D, 512, [gl.TEXTURE_2D]) };
    maps.set(key, map);
    gl.useProgram(p);
    onMap(p, gl.TEXTURE_2D, map.texture, 512, 1, seed);
    gl.bindTexture(gl.TEXTURE_2D, map.texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    return map;
  }

  /* Gives a world the maps it needs. True when it has the right ones. */
  function prepare(w, ratio) {
    const need = (w.most || w.r) * ratio * 1.5; // most = the largest it will get
    const wide = need <= 64 ? 64 : need <= 128 ? 128 : need <= 256 ? 256 : need <= 512 ? 512 : 1024;
    if (w.map?.wide === wide && (!w.ring || w.ringLine)) return true;
    const map = mapOf(w.type, w.seed, wide), clouds = w.type === 2 ? mapOf(CLOUDS, w.seed, wide) : true, ring = w.ring ? ringOf(w.seed) : true;
    if (!map || !clouds || !ring) return false; // until then it keeps the map it had, if any
    Object.assign(w, { map, clouds: clouds.texture, ringLine: ring.texture });
    return true;
  }

  /* ---------- names ---------- */
  /* Makes a picture of a name (its sheet), with the font, size and line breaks that the page gives it. */
  function writeName(name, view) {
    if (name.window === view.key) return; // only a new window size can change it
    name.window = view.key;
    const ratio = view.ratio;
    const style = getComputedStyle(name.element), k = ratio * SHARP, pad = 12;
    const font = `${style.fontWeight} ${parseFloat(style.fontSize) * k}px ${style.fontFamily}`;
    if (name.sheet) gl.deleteTexture(name.sheet.texture);
    const w = name.element.offsetWidth, h = name.element.offsetHeight, tall = parseFloat(style.lineHeight);
    const canvas = document.createElement("canvas"), pen = canvas.getContext("2d"), space = parseFloat(style.letterSpacing) || 0;
    canvas.width = Math.ceil((w + pad * 2) * k);
    canvas.height = Math.ceil((h + pad * 2) * k);
    const lines = [""];
    pen.font = font;
    pen.letterSpacing = space * k + "px";
    pen.textBaseline = "middle";
    pen.fillStyle = "#fff";
    pen.shadowColor = "#000";
    const limit = (w - parseFloat(style.paddingLeft)) * k + 2;
    for (const word of name.element.textContent.split(" ")) {
      const longer = (lines.at(-1) + " " + word).trim();
      if (lines.at(-1) && pen.measureText(longer).width > limit) lines.push(word);
      else lines[lines.length - 1] = longer;
    }
    const top = h / 2 - ((lines.length - 1) * tall) / 2 + pad;
    for (const blur of [12, 9, 9, 6, 6, 3]) { // a dark edge keeps the name readable in front of stars and planets
      pen.shadowBlur = blur * k;
      lines.forEach((text, i) => {
        const wide = pen.measureText(text).width - space * k; // the last letter has empty space after it
        pen.fillText(text, (canvas.width - wide) / 2, (top + i * tall) * k);
      });
    }
    Object.assign(name, { w: w + pad * 2, h: h + pad * 2, sheet: newSheet(canvas) });
  }

  /* ---------- step 2: show ---------- */
  function box(p, view, x, y, halfW, halfH) {
    const k = view.ratio;
    gl.uniform2f(p.u.uWindow, view.W * k, view.H * k);
    gl.uniform4f(p.u.uBox, x * k, (view.H - y) * k, halfW * k, halfH * k);
  }
  function bind(place, target, texture) {
    gl.activeTexture(gl.TEXTURE0 + place);
    gl.bindTexture(target, texture);
  }

  return {
    /* Makes maps for worlds that need one. Call this before anything is drawn on the screen.
       Returns true when every world has its map. */
    prepare(worlds, view) {
      useBuffer(square, [2]);
      spent = 0;
      return worlds.map((w) => prepare(w, view.ratio)).every(Boolean);
    },

    /* Shows worlds, far ones first. Returns true when all of them are fully visible. */
    show(worlds, view) {
      const p = showPlanet();
      if (!p) return false;
      useBuffer(square, [2]);
      gl.useProgram(p);
      ["uMap", "uCloud", "uRingLine"].forEach((name, i) => gl.uniform1i(p.u[name], i));
      let done = true;
      for (const w of [...worlds].sort((a, b) => a.z - b.z)) {
        if (!w.map) {
          done = false;
          continue;
        }
        w.seen = Math.min(1, (w.seen || 0) + view.dt / 0.6); // fades in once its map is ready
        if (w.seen < 1) done = false;
        const alpha = w.a * w.seen, half = (w.ring ? 2.4 : 1.2) + 3 / w.r, r = w.r * view.ratio;
        if (alpha <= 0.002) continue;
        box(p, view, w.x, w.y, w.r * half, w.r * half);
        bind(0, gl.TEXTURE_CUBE_MAP, w.map.texture);
        bind(1, gl.TEXTURE_CUBE_MAP, w.clouds || empty);
        bind(2, gl.TEXTURE_2D, w.ringLine || noRing);
        gl.uniform1f(p.u.uHalf, half);
        gl.uniform1f(p.u.uR, r);
        // decided once for each planet, so its dots never jump
        if (SPATIUM.dots) gl.uniform1f(p.u.uDots, (w.dots ||= SPATIUM.dotCount(w.most || w.r)));
        gl.uniform1f(p.u.uRing, w.ring ? 1 : 0);
        gl.uniform1f(p.u.uCloudy, w.clouds ? 1 : 0);
        gl.uniform4f(p.u.uKind, ...(w.look || LOOK[w.type]));
        gl.uniform3f(p.u.uL, ...w.light);
        gl.uniform4f(p.u.uMoon, ...(w.moon || [0, 0, 0, 0]));
        gl.uniformMatrix3fv(p.u.uTurn, false, w.turn);
        gl.uniformMatrix3fv(p.u.uCloudTurn, false, w.cloudTurn || w.turn);
        gl.uniform1f(p.u.uLit, w.lit);
        gl.uniform1f(p.u.uA, alpha);
        gl.uniform1f(p.u.uH, w.hot);
        gl.uniform1f(p.u.uW, Math.max(1.6 * view.ratio, r * 0.03));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.activeTexture(gl.TEXTURE0);
      return done;
    },

    /* Shows the names, on top of everything. */
    showNames(names, view) {
      const p = showName();
      if (!p) return false;
      useBuffer(square, [2]);
      gl.useProgram(p);
      for (const n of names) {
        if (n.a <= 0.002) continue;
        writeName(n, view);
        box(p, view, n.x, n.y, n.w / 2, n.h / 2);
        gl.bindTexture(gl.TEXTURE_2D, n.sheet.texture);
        gl.uniform2f(p.u.uStep, 1 / (n.w * view.ratio * 2), 1 / (n.h * view.ratio * 2));
        gl.uniform1f(p.u.uA, n.a);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      return true;
    },

    /* Gives memory back: the names of these planets, and every map that none of the worlds in keep uses. */
    forget(planets, keep) {
      for (const p of planets) if (p.name?.sheet) gl.deleteTexture(p.name.sheet.texture);
      const used = new Set(keep.flatMap((w) => [w.map?.texture, w.clouds, w.ringLine]));
      for (const map of maps.values()) {
        if (used.has(map.texture)) continue;
        gl.deleteTexture(map.texture);
        maps.delete(map.key);
      }
    },
  };
};

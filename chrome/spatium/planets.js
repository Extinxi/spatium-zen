/**
 * planets.js: draws the planets and their names.
 *
 * A planet is not a picture. For each pixel the graphics card works out which point of a real
 * sphere is there, what the ground looks like at that point, and how the light falls on it.
 * That is why they turn, have true night sides and cast shadows on their rings.
 *
 * That is a lot of work, and a planet turns very slowly. So it happens in two steps:
 *
 *   1. paint  A planet is painted on its own hidden sheet at twice its size, and only again
 *             once it has turned about a third of a pixel. That is a few times a second.
 *   2. show   Every frame the finished sheets are put on the screen, which costs almost nothing.
 *             This is what makes the movement smooth at any frame rate.
 *
 * Names are sheets too, so they glide with their planet. Normal page text jumps from pixel to pixel.
 *
 * Each kind of planet is its own small program (TYPE below). One big program for all of them
 * would take many seconds to compile on Windows.
 *
 *   0 stormy gas giant   1 calm gas giant   2 living world   3 ice      4 volcanic
 *   5 thick cloud        6 desert           7 grey moon      8 dark moon
 *
 * Names in the shader: uC middle, uR radius, uL direction of the light, uSpin rotation,
 * uAxis lean, uSeed makes each planet unique, uRing has a ring.
 */
const PLANET_SHADER = `
uniform vec2 uC; uniform float uR,uSeed,uSpin,uAxis,uTime,uRing; uniform vec3 uL;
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
    float w=TYPE==0?1.:.35, t=uTime*.004;
    vec3 s=vec3(q.x*1.6+t,q.y*4.,q.z*1.6); float turb=fbm(s*1.4)-.5, y=q.y+turb*.11*w;
    float b=vn(vec3(2.,y*8.,1.))*.5+vn(vec3(5.,y*19.,3.))*.3+vn(vec3(9.,y*41.,4.))*.2;
    float fil=fbm(vec3(q.x*3.+turb*2.5,y*22.,q.z*3.))-.5;
    float c=mix(.32,.92,smoothstep(.25,.75,b))+fil*.34*w;
    vec3 sp=normalize(vec3(.55,-.36,.75)); vec3 d=q-sp; float e=length(vec3(d.x*.62,d.y*1.35,d.z*.62))/.2;
    if(TYPE==0){ float sw=.5+.5*sin(e*9.-atan(d.y*2.,d.x)*2.); c=mix(c,mix(.9,.76,sw*smoothstep(0.,.8,e)),smoothstep(1.,.75,e)); c*=1.-.35*smoothstep(.16,0.,abs(e-1.08)); }
    c*=1.-.3*smoothstep(.72,1.,abs(q.y)); return vec4(c,0.,0.,0.); }

#elif TYPE==2
  { // living world: seas, coasts, cloud
    float n=fbm(q*2.1)+.35*(fbm(q*7.)-.5), land=smoothstep(.5,.53,n), ice=smoothstep(.8,.9,abs(q.y)+(vn(q*9.)-.5)*.16);
    float c=mix(.09+.05*smoothstep(.36,.5,n),.3+.45*fbm(q*9.),land); c=mix(c,.92,ice);
    vec3 cq=q+.28*vec3(fbm(q*2.7+4.),fbm(q*2.7+8.),fbm(q*2.7+1.))+vec3(uTime*.003,0,0); float cl=smoothstep(.5,.74,fbm(cq*vec3(2.4,4.4,2.4)+9.));
    return vec4(mix(c,1.,cl*.92),land*(.05+.8*(n-.5))*(1.-cl)+cl*.05,(1.-land)*(1.-cl)*(1.-ice),0.); }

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
    vec3 w=vec3(q.x,q.y*1.7,q.z)+.5*vec3(fbm(q*1.6+uTime*.004),fbm(q*1.6+4.),fbm(q*1.6+8.)); float c=fbm(w*vec3(1.8,3.6,1.8)+fbm(w*3.)*.9);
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
/* turns a point on the visible side into a point on the planet's own surface: lean, nod, then spin */
vec3 body(vec3 n){ float a=uAxis,c=cos(a),s=sin(a); n.xy=vec2(c*n.x+s*n.y,-s*n.x+c*n.y); float t=.32; n.yz=vec2(cos(t)*n.y-sin(t)*n.z,sin(t)*n.y+cos(t)*n.z);
  c=cos(uSpin); s=sin(uSpin); n.xz=vec2(c*n.x-s*n.z,s*n.x+c*n.z); return n; }
/* how dense the ring is at distance r from the planet (1 = its surface), with a dark gap at 62% */
float ringD(float r){ if(r<1.32||r>2.3) return 0.; float x=(r-1.32)/.98;
  float d=.35+.65*vn(vec3(r*15.,1.,2.)); d*=.65+.35*vn(vec3(r*60.,4.,2.)); d*=smoothstep(0.,.1,x)*smoothstep(1.,.95,x); d*=1.-.93*smoothstep(.018,.008,abs(x-.62)); d*=mix(.45,1.,smoothstep(.12,.3,x)); return d; }
/* the colour at point p, where 0,0 is the middle and 1 is the edge of the planet:
   surface with bumps, sunlight, the ring's shadow on the planet, air around the edge,
   then the ring itself with the planet's shadow on it, in front or behind as it should be */
vec4 shade(vec2 p){
  float r2=dot(p,p), px=1.5/uR; vec4 o=vec4(0.); float zs=-9.; vec3 L=uL;
  vec3 m=vec3(-sin(uAxis)*.94,cos(uAxis)*.94,.34);
  float edge=smoothstep(1.+px*.5,1.-px*.5,sqrt(r2));
  if(r2<1.){ zs=sqrt(1.-r2); vec3 n=vec3(p,zs), q=body(n); vec4 g=vec4(0.); vec3 bn=n;
    float e=max(.012,1.2/uR); vec3 tx=normalize(cross(vec3(0,1,.01),n)),ty=cross(n,tx); vec2 hh=vec2(0.);
    for(int i=0;i<STEPS;i++){ vec4 v=ground(i==0?q:body(normalize(n+(i==1?tx:ty)*e))); if(i==0) g=v; else if(i==1) hh.x=v.y; else hh.y=v.y; }
    if(STEPS==3) bn=normalize(n-(tx*(hh.x-g.y)+ty*(hh.y-g.y))/e*.11);
    float nl=dot(bn,L), geo=dot(n,L), soft=(TYPE==5||TYPE<2||TYPE==2)?.12:.03;
    float d=smoothstep(-soft,1.,nl)*smoothstep(-soft-.03,.12,geo); d=pow(d,.82);
    if(uRing>0.){ float t=-dot(m,n)/dot(m,L); if(t>0.) d*=1.-.8*ringD(length(n+L*t)); }
    float c=g.x*d*(TYPE<2?1.02:1.2); if(TYPE<2||TYPE==5) c*=.55+.45*pow(zs,.45);
    c+=g.z*pow(max(dot(reflect(-L,n),vec3(0,0,1)),0.),26.)*.85*smoothstep(0.,.2,geo);
    c+=g.w*(1.05-.5*d);
    float air=TYPE==2?.55:(TYPE==5?.42:(TYPE<2?.26:0.)); c+=air*pow(1.-zs,2.6)*smoothstep(-.25,.7,geo);
    c+=.012+.02*pow(1.-zs,3.);
    o=vec4(vec3(c)*edge,edge); }
  float air=TYPE==2?.4:(TYPE==5?.32:(TYPE<2?.12:0.)); if(air>0.&&r2>=.97){ float r=sqrt(r2); float gl=air*exp(-(r-1.)*34.)*smoothstep(-.35,.8,dot(p/r,L.xy)); o.rgb+=gl*(1.-o.a); }
  if(uRing>0.){ float z=-(m.x*p.x+m.y*p.y)/m.z; vec3 P=vec3(p,z); float rr=length(P), d=ringD(rr);
    if(d>0.){ float along=dot(P,L), sh=1.; if(along<0.) sh=smoothstep(.93,1.05,sqrt(max(rr*rr-along*along,0.))); float br=(.2+.62*d)*(.04+.96*sh)*(.75+.25*abs(dot(m,L))); float al=d*.86;
      vec4 rg=vec4(vec3(br)*al,al); if(z>zs||r2>1.) o=rg+o*(1.-al); else o=o+rg*(1.-o.a); } }
  return o; }
void main(){ gl_FragColor=shade((gl_FragCoord.xy-uC)/uR); }`;

SPATIUM.planetStage = function () {
  const { gl, core, program, newBuffer, useBuffer } = SPATIUM;
  const SHARP = 2; // sheets are twice as large as on screen, which gives soft edges when they are shown
  const PER_FRAME = 700000; // how many pixels may be painted in one frame, so a busy frame never stutters

  const paintSheet = "attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }";
  const kinds = {};
  const paintProgram = (type) =>
    (kinds[type] ||= program(paintSheet, `#define TYPE ${type}\n#define STEPS ${type < 2 || type === 5 ? 1 : 3}\n` + PLANET_SHADER, ["a"]))();

  /* puts a sheet on the screen: uBox = middle and half size in pixels, uPart = the part of the sheet that is used */
  const PLACE = `
    attribute vec2 a; uniform vec4 uBox; uniform vec2 uWindow, uPart; varying vec2 vAt, vP;
    void main() { vP = a; vAt = (a * .5 + .5) * uPart;
      gl_Position = vec4((uBox.xy + a * uBox.zw) / uWindow * 2. - 1., 0., 1.); }`;
  /* The average of four points close together, so a sheet looks equally sharp wherever it is between two pixels. */
  const SOFT = `
    uniform sampler2D uSheet; uniform vec2 uStep; varying vec2 vAt, vP;
    vec4 soft() { return .25 * (texture2D(uSheet, vAt + uStep * vec2(-.5, -.5)) + texture2D(uSheet, vAt + uStep * vec2(.5, -.5))
      + texture2D(uSheet, vAt + uStep * vec2(-.5, .5)) + texture2D(uSheet, vAt + uStep * vec2(.5, .5))); }`;
  /* uHalf = half the box in pixels, uLit brightness, uA opacity, uH how selected it is (0 to 1), uW width of the outline */
  const showPlanet = program(PLACE, SOFT + `
    uniform float uHalf, uR, uAxis, uRing, uLit, uA, uH, uW;
    /* distance in pixels from the outside of the planet and its ring; 0 is exactly on the edge */
    float inPlane(vec2 p) { vec2 m = vec2(-sin(uAxis), cos(uAxis)) * .94; return length(vec3(p, -dot(m, p) / .34)); }
    float outside(vec2 p) { float d = length(p) - 1.;
      if (uRing > 0.) { float rr = inPlane(p), g = max(.2, length(vec2(inPlane(p + vec2(.004, 0.)) - rr, inPlane(p + vec2(0., .004)) - rr)) / .004);
        d = min(d, max(rr - 2.3, 1.32 - rr) / g); }
      return d * uR; }
    void main() {
      vec4 s = soft();
      s.rgb = pow(clamp(s.rgb * uLit * (1. + .35 * uH), 0., 1.), vec3(.88));
      if (uH > .01) { float d = outside(vP * uHalf / uR); s = mix(s, vec4(1.), uH * smoothstep(-1., 0., d) * (1. - smoothstep(uW - .5, uW + .5, d))); } // a white outline right on the edge
      gl_FragColor = s * uA;
    }`, ["a"]);
  const showName = program(PLACE, SOFT + "uniform float uA; void main() { gl_FragColor = soft() * uA; }", ["a"]);

  const square = newBuffer([-1, -1, 1, -1, -1, 1, 1, 1]);
  const paper = gl.createFramebuffer();
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  function newSheet(w, h, picture) {
    const sheet = { texture: gl.createTexture(), w, h };
    gl.bindTexture(gl.TEXTURE_2D, sheet.texture);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    for (const size of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, size, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    if (picture) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return sheet;
  }

  /* ---------- step 1: paint ---------- */
  const lightOn = (p) => {
    const x = core.x - p.x, y = p.y - core.y, far = Math.hypot(x, y) || 1;
    return [(x / far) * 0.82, (y / far) * 0.82, 0.572];
  };

  /* How badly a planet needs new paint: below 1 nobody can see a difference. */
  function wear(p, ratio, time) {
    const done = p.painted;
    if (!done) return Infinity;
    const light = lightOn(p), r = p.r * ratio;
    return Math.max(
      (Math.abs(p.spin - done.spin) * r) / 0.35, // turned a third of a pixel
      Math.abs(r / done.r - 1) / 0.02,
      (Math.hypot(light[0] - done.light[0], light[1] - done.light[1]) * r) / 0.35,
      Math.abs(time - done.time) / 2, // drifting clouds
    );
  }

  function paint(p, ratio, time) {
    const kind = paintProgram(p.type);
    if (!kind) return 0;
    const r = p.r * ratio, big = r * SHARP, half = Math.ceil(big * (p.ring ? 2.4 : 1.3)) + 4, size = half * 2;
    if (!p.sheet || p.sheet.w < size) {
      if (p.sheet) gl.deleteTexture(p.sheet.texture);
      const room = Math.min(Math.ceil(size * 1.3), gl.getParameter(gl.MAX_TEXTURE_SIZE)); // it will come closer later
      p.sheet = newSheet(room, room);
    }
    const light = lightOn(p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, paper);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, p.sheet.texture, 0);
    gl.viewport(0, 0, size, size);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.useProgram(kind);
    gl.uniform2f(kind.u.uC, half, half);
    gl.uniform1f(kind.u.uR, big);
    gl.uniform1f(kind.u.uSeed, p.seed);
    gl.uniform1f(kind.u.uSpin, p.spin);
    gl.uniform1f(kind.u.uAxis, p.axis);
    gl.uniform1f(kind.u.uTime, time % 4000);
    gl.uniform1f(kind.u.uRing, p.ring ? 1 : 0);
    gl.uniform3f(kind.u.uL, ...light);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    p.painted = { spin: p.spin, r, light, time, size, half };
    return size * size;
  }

  /* ---------- names ---------- */
  /* Writes a name on a sheet, with the font, size and line breaks that the page gives it. */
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
    Object.assign(name, { w: w + pad * 2, h: h + pad * 2, sheet: newSheet(canvas.width, canvas.height, canvas) });
  }

  /* ---------- step 2: show ---------- */
  function box(p, view, x, y, halfW, halfH, sheet, partW, partH) {
    const k = view.ratio;
    gl.bindTexture(gl.TEXTURE_2D, sheet.texture);
    gl.uniform2f(p.u.uWindow, view.W * k, view.H * k);
    gl.uniform4f(p.u.uBox, x * k, (view.H - y) * k, halfW * k, halfH * k);
    gl.uniform2f(p.u.uPart, partW / sheet.w, partH / sheet.h);
    gl.uniform2f(p.u.uStep, partW / sheet.w / (halfW * k * 4), partH / sheet.h / (halfH * k * 4));
  }

  return {
    /* Paints what needs it most. Call this before anything is drawn on the screen.
       Returns true when every planet is up to date. */
    paint(worlds, view) {
      useBuffer(square, [2]);
      const waiting = worlds.map((p) => [wear(p, view.ratio, view.time), p]).filter(([w]) => w >= 1).sort((a, b) => b[0] - a[0]);
      let painted = 0, left = waiting.length;
      for (const [, p] of waiting) {
        if (painted > PER_FRAME) break;
        const pixels = paint(p, view.ratio, view.time);
        if (pixels) left--;
        painted += pixels;
      }
      return !left;
    },

    /* Shows the worlds, far ones first, and then the names. Returns true when all of them are fully visible. */
    show(worlds, names, view) {
      useBuffer(square, [2]);
      let done = true;
      let p = showPlanet();
      if (!p) return false;
      gl.useProgram(p);
      for (const w of [...worlds].sort((a, b) => a.z - b.z)) {
        if (!w.painted) {
          done = false;
          continue;
        }
        w.seen = Math.min(1, (w.seen || 0) + view.dt / 0.6); // fades in once it is painted
        if (w.seen < 1) done = false;
        const alpha = w.a * w.seen;
        if (alpha <= 0.002) continue;
        const { size, half, r } = w.painted, grown = (w.r * view.ratio) / r, halfBox = (half / SHARP) * grown;
        box(p, view, w.x, w.y, halfBox / view.ratio, halfBox / view.ratio, w.sheet, size, size);
        gl.uniform1f(p.u.uHalf, halfBox);
        gl.uniform1f(p.u.uR, w.r * view.ratio);
        gl.uniform1f(p.u.uAxis, w.axis);
        gl.uniform1f(p.u.uRing, w.ring ? 1 : 0);
        gl.uniform1f(p.u.uLit, w.lit);
        gl.uniform1f(p.u.uA, alpha);
        gl.uniform1f(p.u.uH, w.hot);
        gl.uniform1f(p.u.uW, Math.max(1.6 * view.ratio, w.r * view.ratio * 0.03));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      p = showName();
      if (!p) return false;
      gl.useProgram(p);
      for (const n of names) {
        if (n.a <= 0.002) continue;
        writeName(n, view);
        box(p, view, n.x, n.y, n.w / 2, n.h / 2, n.sheet, n.sheet.w, n.sheet.h);
        gl.uniform1f(p.u.uA, n.a);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      return done;
    },

    /* gives the memory back */
    forget(planets) {
      for (const sheet of planets.flatMap((p) => [p.world.sheet, p.name?.sheet])) if (sheet) gl.deleteTexture(sheet.texture);
    },
  };
};

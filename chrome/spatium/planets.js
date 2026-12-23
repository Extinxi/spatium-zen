/**
 * planets.js: draws every planet with WebGL.
 *
 * A planet is not a picture. For each pixel the graphics card works out which point of a real
 * sphere is there, what the ground looks like at that point, and how the light from the galaxy
 * core falls on it. That is why they turn, have true night sides and cast shadows on their rings.
 *
 * Each kind of planet is its own small program (TYPE below). One big program for all of them
 * would take many seconds to compile on Windows.
 *
 *   0 stormy gas giant   1 calm gas giant   2 living world   3 ice      4 volcanic
 *   5 thick cloud        6 desert           7 grey moon      8 dark moon
 *
 * Names in the shader: uC middle, uR radius, uL direction of the light, uSpin rotation,
 * uAxis lean, uSeed makes each planet unique, uLit brightness, uA opacity, uRing has a ring,
 * uH how selected it is (0 to 1), uW width of the outline.
 */
const PLANET_SHADER = `
precision highp float;
uniform vec2 uC; uniform float uR,uSeed,uSpin,uAxis,uLit,uA,uTime,uRing; uniform vec3 uL; uniform float uH,uW;
float h1(vec3 p){ p=fract(p*.1031+uSeed*.0137); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
const mat3 M=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=M*p*2.03; a*=.5; } return s; }
float ridge(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*(1.-abs(vn(p)*2.-1.)); p=M*p*2.1; a*=.5; } return s; }
/* ---- noise: vn is smooth random hills, fbm adds finer and finer layers of it, ridge makes sharp crests ---- */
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
  float air=TYPE==2?.5:(TYPE==5?.4:(TYPE<2?.18:0.)); if(air>0.&&r2>=.97){ float r=sqrt(r2); float gl=air*exp(-(r-1.)*17.)*smoothstep(-.35,.8,dot(p/r,L.xy)); o.rgb+=gl*(1.-o.a); }
  if(uRing>0.){ float z=-(m.x*p.x+m.y*p.y)/m.z; vec3 P=vec3(p,z); float rr=length(P), d=ringD(rr);
    if(d>0.){ float along=dot(P,L), sh=1.; if(along<0.) sh=smoothstep(.93,1.05,sqrt(max(rr*rr-along*along,0.))); float br=(.2+.62*d)*(.04+.96*sh)*(.75+.25*abs(dot(m,L))); float al=d*.86;
      vec4 rg=vec4(vec3(br)*al,al); if(z>zs||r2>1.) o=rg+o*(1.-al); else o=o+rg*(1.-o.a); } }
  return o; }
/* distance in pixels from the outside of the planet and its ring; 0 is exactly on the edge */
float inPlane(vec2 p){ vec2 m=vec2(-sin(uAxis),cos(uAxis))*.94; return length(vec3(p,-dot(m,p)/.34)); }
float outside(vec2 p){ float d=length(p)-1.;
  if(uRing>0.){ float rr=inPlane(p), g=max(.2,length(vec2(inPlane(p+vec2(.004,0.))-rr,inPlane(p+vec2(0.,.004))-rr))/.004); d=min(d,max(rr-2.3,1.32-rr)/g); }
  return d*uR; }
/* four samples per pixel for smooth edges, then the outline of a selected planet */
void main(){ vec2 f=vec2(gl_FragCoord.x-uC.x,gl_FragCoord.y-uC.y); vec4 s=vec4(0.);
  for(int i=0;i<4;i++){ float k=float(i); s+=shade((f+vec2(mod(k,2.)-.5,floor(k*.5)-.5)*.5)/uR); } s*=.25;
  s.rgb=pow(clamp(s.rgb*uLit*(1.+.35*uH),0.,1.),vec3(.88));
  if(uH>.01){ float d=outside(f/uR); s=mix(s,vec4(1.),uH*smoothstep(-1.,0.,d)*(1.-smoothstep(uW-.5,uW+.5,d))); } // selected: a white outline right on the edge
  gl_FragColor=s*uA; }`;

/* draws a list of worlds on one see-through canvas; returns null if WebGL is off.
   Each kind compiles in the background and its worlds fade in once it is ready. */
SPATIUM.planetStage = function () {
  const c = document.createElement("canvas");
  c.className = "worlds";
  c.setAttribute("aria-hidden", "true");
  const gl = c.getContext("webgl", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const par = gl.getExtension("KHR_parallel_shader_compile"),
    kinds = {};
  let dead = false,
    before = performance.now();
  /* no usable graphics card: style.css then shows plain grey balls instead */
  const fail = (why) => {
    dead = true;
    c.remove();
    document.body.classList.add("nogl");
    console.warn("Planets fall back to plain CSS:", why);
  };
  const sh = (t, s) => {
    const o = gl.createShader(t);
    gl.shaderSource(o, s);
    gl.compileShader(o);
    return o;
  };
  const start = (type) => {
    const p = gl.createProgram(),
      fs = sh(
        gl.FRAGMENT_SHADER,
        `#define TYPE ${type}\n#define STEPS ${type < 2 || type === 5 ? 1 : 3}\n` + PLANET_SHADER,
      );
    gl.attachShader(
      p,
      sh(
        gl.VERTEX_SHADER,
        "attribute vec2 a;uniform vec4 uB;void main(){gl_Position=vec4(uB.xy+a*uB.zw,0.,1.);}",
      ),
    );
    gl.attachShader(p, fs);
    gl.bindAttribLocation(p, 0, "a");
    gl.linkProgram(p);
    return { p, fs, U: null };
  };
  /* the finished program for one kind of planet, or null while it is still compiling */
  const ready = (type) => {
    const k = kinds[type] || (kinds[type] = start(type));
    if (k.U) return k;
    if (par && !gl.getProgramParameter(k.p, par.COMPLETION_STATUS_KHR)) return null;
    if (!gl.getProgramParameter(k.p, gl.LINK_STATUS)) {
      fail(gl.getShaderInfoLog(k.fs) || gl.getProgramInfoLog(k.p));
      return null;
    }
    k.U = {};
    for (const n of [
      "uB",
      "uC",
      "uR",
      "uSeed",
      "uSpin",
      "uAxis",
      "uLit",
      "uA",
      "uTime",
      "uRing",
      "uL",
      "uH",
      "uW",
    ])
      k.U[n] = gl.getUniformLocation(k.p, n);
    return k;
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  c.addEventListener("webglcontextlost", () => fail("graphics context lost"));
  /* true when every world in the list could be drawn */
  return {
    draw(host, list, t) {
      if (dead) return true;
      if (c.parentNode !== host) host.prepend(c);
      const k = Math.min(devicePixelRatio || 1, 2),
        w = Math.round(innerWidth * k),
        h = Math.round(innerHeight * k);
      const now = performance.now(),
        step = Math.min(0.25, (now - before) / 600); // fade in over 0.6 seconds, whatever the frame rate is
      let all = true;
      before = now;
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const p of list) {
        const kind = ready(p.type);
        if (dead) return true;
        if (!kind) {
          all = false;
          continue;
        }
        p.seen = SPATIUM.reducedMotion ? 1 : Math.min(1, (p.seen || 0) + step);
        const alpha = p.a * p.seen;
        if (alpha <= 0) continue;
        const U = kind.U,
          r = p.r * k,
          x = p.x * k,
          y = h - p.y * k,
          e = r * (p.ring ? 2.4 : 1.3) + 6,
          dx = SPATIUM.core.x - p.x,
          dy = -(SPATIUM.core.y - p.y),
          l = Math.hypot(dx, dy) || 1;
        gl.useProgram(kind.p);
        gl.uniform4f(U.uB, (x / w) * 2 - 1, (y / h) * 2 - 1, (e / w) * 2, (e / h) * 2);
        gl.uniform2f(U.uC, x, y);
        gl.uniform1f(U.uR, r);
        gl.uniform1f(U.uSeed, p.seed);
        gl.uniform1f(U.uSpin, p.spin);
        gl.uniform1f(U.uAxis, p.axis);
        gl.uniform1f(U.uTime, t % 4000);
        gl.uniform1f(U.uLit, p.lit);
        gl.uniform1f(U.uA, alpha);
        gl.uniform1f(U.uRing, p.ring ? 1 : 0);
        gl.uniform1f(U.uH, p.hot || 0);
        gl.uniform1f(U.uW, Math.max(1.6 * k, r * 0.03));
        gl.uniform3f(U.uL, (dx / l) * 0.82, (dy / l) * 0.82, 0.572);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      return all;
    },
  };
};

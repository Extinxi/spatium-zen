/**
 * dots.js: the look "dots", called Spatium for Zen. Everything you see is made of loose dots, also the letters.
 *
 * It takes the place of two files that belong to Classic, and is used by start.js in the same way:
 *   SPATIUM.dotSky    instead of universe.js   a galaxy around the clock, a few far galaxies and very few stars
 *   SPATIUM.dotStage  instead of planets.js    the planets, and every word on the page
 *
 * A planet is a ball of up to 30,000 dots, each with its own place. Point at it and the dots gather into the
 * folder's symbol, or into the first letter of its name. Dots also give way to the pointer.
 * Where a dot belongs is decided once. After that the graphics card works out where it is from the time alone.
 *
 * You choose the look with style in config.js. Without it you get "classic". Boxes and sizes are in dots.css.
 */
window.SPATIUM = window.SPATIUM || {};

SPATIUM.dots = SPATIUM.settings.style === "dots";
document.documentElement.classList.toggle("dots", SPATIUM.dots);

/* Names are in capitals in Classic, and as you wrote them here. */
SPATIUM.written = (text) => (SPATIUM.dots ? text : text.toUpperCase());

/* ---------- what the sky and the planets share ---------- */
/* show() puts a dot on the screen. p is in page pixels and size in screen pixels. Dots smaller than about one and
   a half pixels are drawn at that size and dimmed instead, otherwise they flicker while they move. */
SPATIUM.dotStart = `
  attribute vec4 aP; attribute vec3 aTo;
  uniform vec2 uWindow; uniform float uRatio, uTime; uniform vec3 uPointer; varying float vLight, vSoft;
  const float PI = 3.14159265;
  void show(vec2 p, float size, float light, float give) {
    vec2 d = p - uPointer.xy; float wide = 34. + uWindow.y * .045, near = exp(-dot(d, d) / (wide * wide)) * uPointer.z;
    p += d * near * give; light *= 1. + near * .8;
    float drawn = clamp(size, 1.6, 9.); vLight = min(1., light * min(1., size * size / (drawn * drawn))); vSoft = 1. - min(.75, 1.5 / drawn);
    if (vLight < .012) { gl_Position = vec4(9., 9., 0., 1.); gl_PointSize = 1.; return; }
    gl_PointSize = drawn + .6; gl_Position = vec4(p.x / uWindow.x * 2. - 1., 1. - p.y / uWindow.y * 2., 0., 1.);
  }`;
SPATIUM.dotEnd = `
  varying float vLight, vSoft;
  void main() { gl_FragColor = vec4(vLight * smoothstep(1., vSoft, length(gl_PointCoord * 2. - 1.))); }`;

/* The same numbers every time, so a planet and the sky look the same in every tab. */
SPATIUM.randomFrom = function (seed) {
  let s = seed || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 1000003) / 1000003;
  };
};

SPATIUM.dotTools = function () {
  const { gl } = SPATIUM;
  const program = (body) => SPATIUM.program(SPATIUM.dotStart + body, SPATIUM.dotEnd, ["aP", "aTo"]);
  const buffer = (numbers) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, numbers, gl.STATIC_DRAW);
    return b;
  };
  /* four numbers per dot, and three more in a second list if it has one */
  const use = (first, second, size = 4) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, first);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0);
    if (second) {
      gl.bindBuffer(gl.ARRAY_BUFFER, second);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    } else gl.disableVertexAttribArray(1);
  };
  /* chooses a program and tells it about the window. Gives null while it is still being made. */
  const begin = (ready, view) => {
    const p = ready();
    if (!p) return null;
    gl.useProgram(p);
    gl.uniform2f(p.u.uWindow, view.W, view.H);
    gl.uniform1f(p.u.uRatio, view.ratio);
    gl.uniform1f(p.u.uTime, view.time);
    gl.uniform3f(p.u.uPointer, view.mouse.x, view.mouse.y, view.stir);
    return p;
  };
  return { program, buffer, use, begin };
};

/* ---------- the sky ---------- */
SPATIUM.dotSky = function () {
  const { gl, orbit } = SPATIUM, { program, buffer, use, begin } = SPATIUM.dotTools();
  const TAU = Math.PI * 2, random = SPATIUM.randomFrom(7);
  const list = (n, make) => {
    const a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) a.set(make(i), i * 4);
    return { count: n, buffer: buffer(a) };
  };

  /* few and small on purpose: place, how bright, and how close (close ones follow the camera more) */
  const stars = list(110, () => [random(), random(), random(), random()]);
  const starProgram = program(`uniform vec2 uLean; uniform float uOpen;
    void main() {
      vec2 at = fract(aP.xy + vec2(uTime * .00012 * (1. + aP.w), 0.)), p = (at * 1.1 - .05) * uWindow - uLean * (2. + 7. * aP.w);
      p = uWindow * .5 + (p - uWindow * .5) * (1. + uOpen * (.1 + .3 * aP.w));
      show(p, (.8 + 1.3 * aP.z * aP.z) * uRatio, (.16 + .6 * aP.z * aP.z * aP.z) * (.8 + .2 * sin(uTime * .7 + aP.w * 90.)) * (1. - .4 * uOpen), .35);
    }`);

  /* The galaxy the planets travel in: two arms of dust in the plane of their path. x = angle, y = distance from
     the clock (1 is on the path), z = height above the plane, w = a number of its own */
  const dust = list(38000, (i) => {
    const r = 0.34 + 1.05 * Math.pow(random(), 0.9), arm = (i % 2) * Math.PI + Math.log(r) * 2.5;
    return [i % 9 ? arm + (random() + random() + random() - 1.5) * 0.62 : random() * TAU, r, (random() + random() - 1) * 0.05 * (0.6 + r), random()];
  });
  const path = list(1100, (i) => [(i / 1100) * TAU, 1 + (random() - 0.5) * 0.004, 0, 0.3 + random() * 0.4]);
  const dustProgram = program(`uniform vec4 uPath, uQuiet; uniform vec3 uOrbit, uHot; uniform float uOpen, uLine; uniform vec2 uLean, uFly;
    void main() {
      float r = aP.y + .012 * sin(uTime * .35 + aP.w * 60.), a = aP.x + uOrbit.x + .05 * sin(uTime * .21 / r + aP.w * 40.);
      float depth = sin(a) * r, k = 1. / max(.16, 1. - uOrbit.z * depth);
      vec2 p = vec2(cos(a) * r * uPath.z, depth * uPath.w) * k; float c = cos(uOrbit.y), s = sin(uOrbit.y);
      p = uPath.xy + vec2(p.x * c - p.y * s, p.x * s + p.y * c) + vec2(0., aP.z * uPath.w * k);
      p = mix(p, uWindow * vec2(.5, .52) + (p - uFly) * (1. + 1.6 * k), uOpen);
      vec2 h = p - uHot.xy; float hot = uHot.z * exp(-dot(h, h) / (uWindow.y * uWindow.y * .022));
      p += h * hot * .1 * sin(length(h) * .09 - uTime * 4.);
      float edge = smoothstep(1.4, 1.02, r) * smoothstep(.32, .6, r), light = mix((.14 + .62 * aP.w * aP.w * aP.w) * edge, .4, uLine);
      light *= mix(1., .1, smoothstep(1.05, 1.75, k) * (1. - uLine));   // close to you the dust is so spread out that it would look like random stars
      light *= mix(.05, 1., smoothstep(.8, 1.7, length((p - uQuiet.xy) / uQuiet.zw)));   // hardly any dust behind the clock
      show(p, mix((.8 + .8 * aP.w) * min(k, 1.25), 1.2, uLine) * uRatio, light * (1. + 1.8 * hot) * (1. - .55 * uOpen), .5);
    }`);

  /* far galaxies, only there to give the space its depth */
  const spiral = list(3600, (i) => {
    const core = i % 3 === 0, r = core ? 0.2 * Math.pow(random(), 1.4) : 0.1 + 0.9 * Math.pow(random(), 0.9);
    return [(i % 2) * Math.PI + Math.log(r + 0.08) * 2.6 + (random() + random() - 1) * (core ? 3 : 0.85), r, (random() + random() - 1) * (core ? 0.09 : 0.025), random()];
  });
  const FAR = [[0.1, 0.15, 0.13, 1.08, -0.35, 1], [0.905, 0.12, 0.075, 0.95, 0.5, -1], [0.075, 0.86, 0.06, 1.2, 0.3, -1]]; // place, size, lean, roll, which way it turns
  const farProgram = program(`uniform vec4 uAt; uniform vec2 uTilt; uniform float uWay, uOpen, uFaint;
    void main() {
      float a = aP.x + uTime * .02 * uWay; vec3 p = vec3(cos(a) * aP.y, aP.z, sin(a) * aP.y);
      p.yz = vec2(p.y * cos(uTilt.x) - p.z * sin(uTilt.x), p.y * sin(uTilt.x) + p.z * cos(uTilt.x));
      p.xy = vec2(p.x * cos(uTilt.y) - p.y * sin(uTilt.y), p.x * sin(uTilt.y) + p.y * cos(uTilt.y)) / (1. + p.z * .25);
      show(uAt.xy + p.xy * uAt.z, (.8 + .8 * aP.w) * uRatio, (.12 + .5 * aP.w * aP.w) * (1.2 - aP.y) * uFaint * (1. - .5 * uOpen), .5);
    }`);

  /* a shooting star is a row of dots that thins out behind it */
  const tail = list(130, (i) => [Math.pow(i / 130, 1.6), random() - 0.5, random(), 0]);
  const tailProgram = program(`uniform vec4 uLine; uniform float uGlow;
    void main() {
      vec2 d = uLine.zw, side = vec2(-d.y, d.x) / length(d);
      show(uLine.xy - d * aP.x + side * aP.y * 7. * aP.x, (2.4 - 1.4 * aP.x) * uRatio, uGlow * (1. - aP.x) * (.4 + .6 * aP.z), .3);
    }`);

  let clock = 0, next = 6, shooting = [];
  const dots = (ready, what, view, more) => {
    const p = begin(ready, view);
    if (!p) return false;
    use(what.buffer);
    more(p.u);
    gl.drawArrays(gl.POINTS, 0, what.count);
    return true;
  };

  return {
    calm() {
      shooting = [];
    },
    draw(view) {
      const { W, H } = view, open = view.open, lean = view.lean;
      let done = dots(starProgram, stars, view, (u) => {
        gl.uniform2f(u.uLean, lean[0], lean[1]);
        gl.uniform1f(u.uOpen, open);
      });
      for (const [x, y, size, tilt, roll, way] of FAR)
        done = dots(farProgram, spiral, view, (u) => {
          const grow = 1 + open * 0.25, big = Math.min(H, W) * size * 1.25;
          gl.uniform4f(u.uAt, W * (0.5 + (x - 0.5) * grow) - lean[0] * 11, H * (0.5 + (y - 0.5) * grow) - lean[1] * 9, big * grow, 0);
          gl.uniform2f(u.uTilt, tilt + lean[1] * 0.1, roll);
          gl.uniform1f(u.uWay, way);
          gl.uniform1f(u.uOpen, open);
          gl.uniform1f(u.uFaint, size > 0.1 ? 1 : 0.8);
        }) && done;
      if (orbit.on)
        for (const what of [dust, path])
          done = dots(dustProgram, what, view, (u) => {
            gl.uniform4f(u.uPath, orbit.cx, orbit.cy, orbit.rx, orbit.ry * orbit.lift);
            gl.uniform3f(u.uOrbit, orbit.ang, orbit.tilt, orbit.e);
            gl.uniform4f(u.uQuiet, ...view.calm);
            gl.uniform3f(u.uHot, ...view.hot);
            gl.uniform2f(u.uFly, ...view.flyFrom);
            gl.uniform1f(u.uOpen, open);
            gl.uniform1f(u.uLine, what === path ? 1 : 0);
          }) && done;

      clock += view.dt;
      shooting = shooting.filter((s) => clock - s.from < s.life);
      if (view.moving && clock > next) {
        next = clock + 7 + random() * 11;
        const angle = 0.25 + random() * 0.35, way = random() < 0.5 ? -1 : 1;
        if (SPATIUM.choices.shooting) shooting.push({ x: 0.1 + random() * 0.8, y: random() * 0.4, dx: Math.cos(angle) * way, dy: Math.sin(angle), speed: 600 + random() * 500, long: 150 + random() * 160, from: clock, life: 1 + random() * 0.6 });
      }
      for (const s of shooting) {
        const k = (clock - s.from) / s.life, gone = s.speed * (W / 1920 + 0.4) * (clock - s.from), long = s.long * Math.min(1, k * 4);
        done = dots(tailProgram, tail, view, (u) => {
          gl.uniform4f(u.uLine, s.x * W + s.dx * gone, s.y * H + s.dy * gone, s.dx * long, s.dy * long);
          gl.uniform1f(u.uGlow, Math.sin(Math.min(1, k * 1.5) * Math.PI * 0.5) * (1 - Math.max(0, (k - 0.6) / 0.4)) * (1 - 0.6 * open));
        }) && done;
      }
      return done && !shooting.length;
    },
  };
};

/* ---------- letters and symbols ---------- */
/**
 * Places dots inside a drawing, at least gap apart. It starts in the middle of every stroke and works outwards, so
 * a thin letter becomes one row of beads and a thick one becomes several. Gives [x, y, x, y, ...] in page pixels.
 */
SPATIUM.beads = function (w, h, gap, paint) {
  const k = h > 60 ? 2 : 4, W = Math.max(1, Math.ceil(w * k)), H = Math.max(1, Math.ceil(h * k)), out = [];
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H }), pen = canvas.getContext("2d", { willReadFrequently: true });
  pen.scale(k, k);
  pen.fillStyle = pen.strokeStyle = "#fff";
  paint(pen);
  const { data } = pen.getImageData(0, 0, W, H), deep = new Float32Array(W * H), at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : deep[y * W + x]);
  for (let i = 0; i < W * H; i++) deep[i] = data[i * 4 + 3] > 110 ? 1e4 : 0;
  // how far each point is from the edge of its stroke: once down, once up
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (deep[y * W + x]) deep[y * W + x] = Math.min(at(x, y), at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.41, at(x + 1, y - 1) + 1.41);
  const inside = [];
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x;
    if (!deep[i]) continue;
    deep[i] = Math.min(deep[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.41, at(x - 1, y + 1) + 1.41);
    inside.push(i);
  }
  const random = SPATIUM.randomFrom(W * 7 + H), loose = h > 60 ? 9 : 0; // a large letter is filled loosely, a small one neatly
  for (const i of inside) deep[i] += random() * loose;
  inside.sort((a, b) => deep[b] - deep[a] || a - b);
  const far = gap * k, cell = far / Math.SQRT2, wide = Math.ceil(W / cell) + 1, taken = new Map();
  for (const i of inside) {
    const x = i % W, y = (i / W) | 0, cx = (x / cell) | 0, cy = (y / cell) | 0;
    let free = true;
    for (let dy = -2; dy <= 2 && free; dy++) for (let dx = -2; dx <= 2 && free; dx++) {
      const o = taken.get((cy + dy) * wide + cx + dx);
      if (o !== undefined && ((o % W) - x) ** 2 + (((o / W) | 0) - y) ** 2 < far * far) free = false;
    }
    if (!free) continue;
    taken.set(cy * wide + cx, i);
    out.push((x + 0.5) / k, (y + 0.5) / k);
  }
  return out;
};

/* ---------- the planets and the words ---------- */
SPATIUM.dotStage = function () {
  const { gl } = SPATIUM, { program, buffer, use, begin } = SPATIUM.dotTools();
  const TAU = Math.PI * 2, MOST = 30000;
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  /* A browser can refuse to let a page read its own drawing. Then the words stay normal text. */
  const canRead = (() => {
    const pen = document.createElement("canvas").getContext("2d");
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, 4, 4);
    const d = pen.getImageData(0, 0, 8, 4).data;
    return d[3] > 200 && d[4 * 7 + 3] < 50;
  })();
  document.documentElement.classList.toggle("lettersofdots", canRead);

  /* One ball for all planets. The dots are in an order where the first hundred, thousand or ten thousand are always
     spread evenly, so a planet can have exactly as many as its size needs, and more appear as you fly closer. */
  const ball = (() => {
    const a = new Float32Array(MOST * 4), random = SPATIUM.randomFrom(17);
    for (let i = 0; i < MOST; i++) {
      const loose = 0.9 / Math.sqrt(Math.max(i, 900)), y = Math.max(-1, Math.min(1, 1 - 2 * ((i * 0.7548776662) % 1) + (random() - 0.5) * loose)), t = ((i * 0.569840291) % 1) * TAU + (random() - 0.5) * loose * 3, r = Math.sqrt(1 - y * y);
      a.set([Math.cos(t) * r, y, Math.sin(t) * r, i], i * 4);
    }
    return buffer(a);
  })();
  const ring = (() => {
    const a = new Float32Array(MOST * 4), random = SPATIUM.randomFrom(23);
    for (let i = 0; i < MOST; i++) {
      let r;
      do r = Math.sqrt(1.74 + random() * 3.55); while ((r > 1.9 && r < 1.985) || random() > 0.45 + 0.55 * Math.sin(r * 17) ** 2);
      a.set([random() * TAU, r, (random() - 0.5) * 0.02, i], i * 4);
    }
    return buffer(a);
  })();
  const square = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));

  const WORLD = `
    uniform vec2 uAt; uniform float uDeep, uR, uMany, uForm, uHot, uA, uLit, uBand, uSeed; uniform vec3 uL; uniform vec4 uMoon; uniform mat3 uTurn;
    float own(float i) { return fract(sin(i * 12.9898) * 43758.5453); }
    float moonShade(vec3 n) { if (uMoon.w <= 0.) return 1.; vec3 to = uMoon.xyz - n; float along = dot(to, uL); return along > 0. ? mix(.12, 1., smoothstep(uMoon.w * .7, uMoon.w * 1.25, length(to - uL * along))) : 1.; }
    void put(vec3 P, float size, float light) { float k = 1. / (1. - P.z * uDeep); show(uAt + vec2(P.x, -P.y) * uR * k, size * k, light * uA * smoothstep(0., .12, 1. - aP.w / uMany), .42 * (1. - .6 * uForm)); }`;
  const ballProgram = program(WORLD + `
    float land(vec3 p) {
      float rough = sin(p.x * 3.1 + uSeed) * sin(p.y * 4.3 + uSeed * 1.7) + .6 * sin(p.z * 6.7 + uSeed * 2.3 + p.x * 2.) + .35 * sin(p.y * 13. + p.x * 9. + uSeed);
      float bands = sin(p.y * 11. + uSeed + .5 * sin(p.x * 3. + p.z * 2. + uTime * .05)) + .5 * sin(p.y * 27. + uSeed * 3. + .6 * sin(p.z * 5.));
      return mix(rough, bands, uBand);
    }
    void main() {
      float q = own(aP.w), h = land(aP.xyz); vec3 n = uTurn * aP.xyz;
      float day = smoothstep(-.18, .8, dot(n, uL)) * moonShade(n), rim = pow(1. - max(0., n.z), 3.), wave = .5 + .5 * sin(uTime * .55 + aP.x * 4. + aP.y * 3. + uSeed);
      float light = (.09 + day * (.3 + .8 * smoothstep(-.6, .8, h)) * (.86 + .28 * wave * q) + rim * .17) * uLit * smoothstep(-.06, .1, n.z);
      vec3 P = n * (1. + (1. - .8 * uBand) * .05 * max(0., h) + .01 * sin(uTime * 1.1 + q * 40.));
      if (q > .982) { float up = fract(q * 911. + uTime * .06); P *= 1. + .42 * up; light = max(light, .5 * day + .12) * (1. - up); }   // some always drift off
      float u = clamp(uForm * 1.5 - q * .5, 0., 1.); u = u * u * (3. - 2. * u);
      float g = .32 * sin(uTime * .9); vec3 to = aTo; to.xz = vec2(to.x * cos(g) + to.z * sin(g), to.z * cos(g) - to.x * sin(g));
      P = mix(P, to * 1.08, u) + normalize(P + .001) * sin(u * PI) * .5 * q;
      put(P, max(1.25, uR * sqrt(2. * PI / uMany) * mix(.98, .82, u)) * uRatio, mix(light * (1. + .35 * uHot), .5 + .5 * q, u));
    }`);
  const ringProgram = program(WORLD + `uniform float uSide;
    void main() {
      float q = own(aP.w), t = aP.x + uTime * .3 / pow(aP.y, 1.5), r = aP.y * (1. + .1 * uForm) + .006 * sin(uTime + q * 50.);
      vec3 P = uTurn * vec3(cos(t) * r, aP.z, sin(t) * r); float along = dot(P, uL), sun = along < 0. ? smoothstep(.9, 1.08, sqrt(max(0., dot(P, P) - along * along))) : 1.;
      put(P, max(1.2, uR * sqrt(9.5 / uMany) * .8) * uRatio, P.z * uSide < 0. ? 0. : (.1 + .75 * sun * (.35 + .65 * q)) * uLit * (1. + .3 * uHot) * (1. - .55 * uForm));
    }`);
  /* a black ball inside every planet, which hides what is behind it */
  const coreProgram = SPATIUM.program(`attribute vec2 aP; uniform vec2 uWindow; uniform vec3 uBall; varying vec2 vP;
    void main() { vP = aP * 1.04; vec2 p = uBall.xy + vP * uBall.z; gl_Position = vec4(p.x / uWindow.x * 2. - 1., 1. - p.y / uWindow.y * 2., 0., 1.); }`,
    `varying vec2 vP; uniform float uA; uniform vec3 uBack; void main() { gl_FragColor = vec4(uBack, 1.) * uA * smoothstep(1.0, .97, length(vP)); }`, ["aP"]);
  const wordProgram = program(`uniform vec2 uAt; uniform float uA, uU, uGather, uDot, uHot, uSway;
    void main() {
      float q = aTo.x, u = clamp(uU * 1.6 - q * .6, 0., 1.); u = u * u * (3. - 2. * u);
      vec2 p = mix(aP.xy, aP.zw, u), loose = vec2(sin(q * 91.), cos(q * 57.)); float g = clamp(uGather * 1.5 - q * .5, 0., 1.); g = 1. - g * g * (3. - 2. * g);
      p += loose * (sin(u * PI) * 16. + g * (18. + 30. * q)) + uSway * vec2(sin(uTime * .9 + q * 40.), cos(uTime * .8 + q * 60.));
      show(uAt + p, uDot * uRatio, uA * (1. - g) * (.88 + .12 * sin(uTime * 1.3 + q * 30. - aP.z * .03)) * (1. + .4 * uHot), .3);
    }`);

  /* the dots of a symbol or a letter, in planet radiuses */
  const shapes = new Map();
  function shapeOf(w) {
    const key = w.symbol || w.letter;
    if (!key || !canRead) return null;
    if (!shapes.has(key)) {
      const found = SPATIUM.beads(48, 48, 0.7, (pen) => {
        if (w.symbol) {
          const path = new Path2D(w.symbol);
          pen.scale(2, 2);
          Object.assign(pen, { lineWidth: 1.9, lineCap: "round", lineJoin: "round" });
          w.filled ? pen.fill(path, "evenodd") : pen.stroke(path);
        } else {
          Object.assign(pen, { font: `600 46px ${getComputedStyle(document.body).fontFamily}`, textAlign: "center", textBaseline: "alphabetic" });
          const m = pen.measureText(key);
          pen.fillText(key, 24, 24 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
        }
      });
      shapes.set(key, found);
    }
    return shapes.get(key);
  }
  function gather(w) { // where each dot of this planet goes when you point at it
    const S = shapeOf(w);
    if (!S?.length) return null;
    const many = Math.min(MOST, w.wide ? MOST : 16000), a = new Float32Array(many * 3), random = SPATIUM.randomFrom(w.seed + 5);
    for (let i = 0; i < many; i++) {
      const j = ((random() * S.length) / 2 | 0) * 2;
      a.set([(S[j] - 24 + (random() - 0.5) * 0.9) / 21, (24 - S[j + 1] + (random() - 0.5) * 0.9) / 21, (random() - 0.5) * 0.22], i * 3);
    }
    return { many, buffer: buffer(a) };
  }

  /* ---------- words ---------- */
  const glyphs = new Map(); // each digit of the clock is worked out once
  function linesOf(pen, text, limit) {
    const lines = [""];
    for (const word of text.split(" ")) {
      const longer = (lines.at(-1) + " " + word).trim();
      if (lines.at(-1) && pen.measureText(longer).width > limit) lines.push(word);
      else lines[lines.length - 1] = longer;
    }
    return lines;
  }
  const measure = document.createElement("canvas").getContext("2d");
  /* Works out the dots of a word, with the font, size, place and line breaks that the page gives it. */
  function write(t, view) {
    const el = t.element, field = el.localName === "input", text = field ? el.value || el.placeholder : el.textContent.trim();
    if (t.window === view.key && t.text === text) return;
    const old = t.text !== undefined && t.window === view.key && t.apart ? t : null;
    const style = getComputedStyle(el), size = parseFloat(style.fontSize), font = `${style.fontWeight} ${size}px ${style.fontFamily}`, space = parseFloat(style.letterSpacing) || 0;
    const w = el.offsetWidth, h = el.offsetHeight, left = parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth), tall = parseFloat(style.lineHeight) || size * 1.25;
    const gap = size > 60 ? Math.max(1.9, size / 62) : size > 28 ? Math.max(1.7, size / 34) : Math.max(1.35, size / 13);
    measure.font = font;
    measure.letterSpacing = space + "px";
    const dots = []; // x, y from the middle of the element, and which letter it belongs to
    const sample = (what, wide, high) => {
      const key = [what, font, space, gap].join("|");
      if (!glyphs.has(key) || !t.apart) {
        const found = SPATIUM.beads(wide, high, gap, (pen) => {
          Object.assign(pen, { font, letterSpacing: space + "px", textBaseline: "middle" });
          pen.fillText(what, 2, high / 2 + size * 0.03);
        });
        if (!t.apart) return found;
        glyphs.set(key, found);
      }
      return glyphs.get(key);
    };
    if (t.apart) { // letter by letter, so only what changes moves
      const whole = measure.measureText(text).width;
      [...text].forEach((c, i) => {
        const x = measure.measureText(text.slice(0, i)).width - whole / 2, S = sample(c, measure.measureText(c).width + 4, size * 1.1);
        for (let j = 0; j < S.length; j += 2) dots.push([x + S[j] - 2, S[j + 1] - size * 0.55, i]);
      });
    } else {
      const lines = field ? [text] : linesOf(measure, text, w - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + 2), from = style.textAlign === "center";
      lines.forEach((line, i) => {
        const wide = measure.measureText(line).width - space, S = sample(line, wide + 4, tall), x = from ? -wide / 2 : left - w / 2, y = (i - lines.length / 2) * tall;
        for (let j = 0; j < S.length; j += 2) dots.push([x + S[j] - 2, y + S[j + 1], 0]);
      });
    }
    const before = old?.dots, random = SPATIUM.randomFrom(text.length * 31 + 7), n = Math.max(dots.length, before?.length || 0), a = new Float32Array(n * 4), b = new Float32Array(n * 3);
    const same = before && [...text].map((c, i) => c === t.text[i]), letter = (list, i) => list.filter((d) => d[2] === i), groups = {};
    const other = (list, name, d) => { // a dot of the same letter in the other time; the same one when nothing changed
      const g = (groups[name + d[2]] ||= { all: letter(list, d[2]), n: 0 });
      return g.all.length ? g.all[same?.[d[2]] ? g.n++ % g.all.length : (random() * g.all.length) | 0] : d;
    };
    for (let i = 0; i < n; i++) {
      const to = dots[i] || other(dots, "to", before[i]), from = !before ? to : dots[i] ? other(before, "from", to) : before[i];
      a.set([from[0], from[1], to[0], to[1]], i * 4);
      b[i * 3] = random();
    }
    drop(t);
    Object.assign(t, { window: view.key, text, dots, count: n, first: buffer(a), second: buffer(b), size: gap * (size > 60 ? 1.05 : 1.22), sway: size > 28 ? 0.25 : 0.08, u: before ? 0 : 1, born: t.born ?? (SPATIUM.choices.motion ? 0 : 1), box: t.still ? el.getBoundingClientRect() : null });
  }
  const drop = (t) => {
    if (t.first) [t.first, t.second].forEach((b) => gl.deleteBuffer(b));
    t.first = null;
  };

  const GAS = [1, 1, 0, 0, 0, 0.75, 0.15, 0, 0]; // how much of a planet is bands, in the order of KINDS in start.js
  const back = [5 / 255, 5 / 255, 6 / 255];
  const programs = [ballProgram, ringProgram, coreProgram, wordProgram];

  function showWorld(w, view) {
    const alpha = w.a * (w.seen = Math.min(1, (w.seen || 0) + view.dt / 0.6));
    if (w.seen < 1) view.gliding = true;
    if (alpha <= 0.004) return;
    if (w.to === undefined) w.to = gather(w);
    w.form = view.glide(w.form || 0, w.to && (w.hot > 0.4 || w.shown) ? 1 : 0, 0.26);
    const many = Math.min(w.to ? w.to.many : MOST, Math.max(140, 3 * w.r * w.r)), rings = Math.min(MOST, Math.max(600, 3.6 * w.r * w.r));
    const world = (ready, first, second, count, side) => {
      const p = begin(ready, view), u = p.u;
      use(first, second);
      gl.uniform2f(u.uAt, w.x, w.y);
      for (const [name, value] of [["uR", w.r], ["uMany", count], ["uForm", w.form], ["uHot", w.hot], ["uA", alpha], ["uLit", w.lit], ["uBand", GAS[w.type]], ["uSeed", w.seed], ["uSide", side], ["uDeep", side ? 0.03 : 0.12]]) gl.uniform1f(u[name] ?? null, value);
      gl.uniform3f(u.uL, ...w.light);
      gl.uniform4f(u.uMoon, ...(w.moon || [0, 0, 0, 0]));
      gl.uniformMatrix3fv(u.uTurn, false, side ? w.seenAs : w.turn);
      gl.drawArrays(gl.POINTS, 0, Math.floor(count));
    };
    if (w.ring) world(ringProgram, ring, null, rings, -1);
    const core = coreProgram();
    gl.useProgram(core);
    use(square, null, 2);
    gl.uniform2f(core.u.uWindow, view.W, view.H);
    gl.uniform3f(core.u.uBall, w.x, w.y, w.r);
    gl.uniform3f(core.u.uBack, ...back);
    gl.uniform1f(core.u.uA, alpha * Math.max(0, 1 - w.form * 2.2));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    world(ballProgram, ball, w.to?.buffer, many, 0);
    if (w.ring) world(ringProgram, ring, null, rings, 1);
  }

  return {
    back,
    prepare: () => programs.map((p) => p()).every(Boolean),
    show(worlds, view) {
      if (!programs.every((p) => p())) return false;
      for (const w of [...worlds].sort((a, b) => a.z - b.z)) showWorld(w, view);
      return true;
    },
    /* names glide with their planet; words with still: true stay where the page has them */
    showNames(words, view) {
      if (!canRead) return true;
      const p = begin(wordProgram, view);
      if (!p) return false;
      for (const t of words) {
        if (t.a <= 0.004) continue;
        write(t, view);
        if (!t.count) continue;
        if (t.born < 1) { t.born = Math.min(1, t.born + view.dt / 1.1); view.gliding = true; }
        if (t.u < 1) { t.u = SPATIUM.choices.motion ? Math.min(1, t.u + view.dt / 1.2) : 1; view.gliding = true; }
        use(t.first, t.second);
        gl.uniform2f(p.u.uAt, t.box ? t.box.left + t.box.width / 2 : t.x, t.box ? t.box.top + t.box.height / 2 : t.y);
        gl.uniform1f(p.u.uA, Math.min(1, t.a));
        gl.uniform1f(p.u.uU, t.u);
        gl.uniform1f(p.u.uGather, t.born);
        gl.uniform1f(p.u.uDot, t.size);
        gl.uniform1f(p.u.uSway, t.sway);
        gl.uniform1f(p.u.uHot, t.hot || 0);
        gl.drawArrays(gl.POINTS, 0, t.count);
      }
      return true;
    },
    forgetWords: (words) => words.forEach(drop),
    /* gives memory back when a folder closes */
    forget(planets) {
      for (const { name, world } of planets) {
        drop(name);
        if (world.to) gl.deleteBuffer(world.to.buffer);
        world.to = undefined;
      }
    },
  };
};

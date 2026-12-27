/**
 * sky.js: the stars, the galaxy the planets travel in, loose dust close to you, and shooting stars.
 *
 * Where a star or a grain of dust belongs is decided once. After that the graphics card works out where it is from the
 * time and the camera alone, so the browser itself does almost nothing.
 */
SPATIUM.sky = function () {
  const { gl, orbit, camera } = SPATIUM, { program, buffer, use, begin } = SPATIUM.tools;
  const TAU = Math.PI * 2, random = SPATIUM.randomFrom(7);
  const list = (n, make) => {
    const a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) a.set(make(i), i * 4);
    return { all: n, buffer: buffer(a) };
  };
  const sphere = () => {
    const y = random() * 2 - 1, a = random() * TAU, r = Math.sqrt(1 - y * y);
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  const TURN = `uniform vec4 uTurn;   // the camera: cos and sin of up, cos and sin of sideways
    vec3 seen(vec3 p) { p.xz = vec2(p.x * uTurn.z - p.z * uTurn.w, p.x * uTurn.w + p.z * uTurn.z); return vec3(p.x, p.y * uTurn.x - p.z * uTurn.y, p.y * uTurn.y + p.z * uTurn.x); }
    `;

  /* The whole sky around you, as you see it far from any town: many faint stars and very few bright ones. For each step
     brighter there are about three times fewer, as in the real sky. Direction, and how rare its brightness is. You see
     about one in twenty at a time, and the rest when you turn. */
  const stars = list(60000, () => [...sphere(), random()]);
  const starProgram = program(TURN + `uniform float uOpen, uZoom;
    void main() {
      vec3 p = seen(aP.xyz); float q = own(aP.x * 91.7 + aP.y * 37.3);
      if (p.z > -.2) { show(vec2(-99.), 1., 0.); return; }
      float far = max(uWindow.x, uWindow.y * 1.2) * .95 * pow(uZoom, -.12) * (1. + uOpen * (.08 + .3 * q));
      float bright = min(1.2, .25 * pow(aP.w + .0004, -.3)), twinkle = 1. - .2 * bright * (.5 + .5 * sin(uTime * (1.1 + 2. * q) + q * 90.));
      show(uWindow * .5 + vec2(p.x, -p.y) / -p.z * far, (1.15 + 1.5 * bright * bright) * uRatio, bright * twinkle * (1. - .3 * uOpen));
    }`);

  /* The galaxy: two arms of dust in the plane of the planets, with a few small clusters of young stars in them.
     x = angle, y = distance from the clock (1 is on the path), z = height above the plane, w = a number of its own */
  const armAt = (r, arm) => arm * Math.PI + Math.log(r) * 2.5;
  const clusters = Array.from({ length: 22 }, (_, i) => { const r = 0.5 + 1.4 * random(); return [armAt(r, i % 2) + (random() - 0.5) * 0.5, r, (random() - 0.5) * 0.03]; });
  const dust = list(60000, (i) => {
    if (i % 14 === 0) { // a grain that belongs to a cluster
      const [a, r, h] = clusters[(i / 14 | 0) % clusters.length], [x, y, z] = sphere(), d = 0.055 * random() ** 1.7;
      return [a + (x * d) / r, r + z * d, h + y * d, 0.72 + 0.28 * random()];
    }
    const r = 0.34 + 1.75 * random() ** 1.15;
    return [i % 9 ? armAt(r, i % 2) + (random() + random() + random() - 1.5) * 0.62 : random() * TAU, r, (random() + random() - 1) * 0.06 * (0.5 + r), random()];
  });
  const path = list(1100, (i) => [(i / 1100) * TAU, 1 + (random() - 0.5) * 0.004, 0, 0.3 + random() * 0.4]);
  const dustProgram = program(`uniform vec4 uPlace, uLens, uQuiet; uniform vec3 uRoll; uniform float uOpen, uLine, uFree; uniform vec2 uFly;
    void main() {
      float r = aP.y + .012 * sin(uTime * .35 + aP.w * 60.), a = aP.x + uRoll.x + .05 * sin(uTime * .21 / r + aP.w * 40.), high = (aP.z + .006 * sin(uTime * .3 + aP.w * 80.)) * uPlace.z;
      float back = sin(a) * r * uPlace.w, away = uLens.y - back * uLens.w - high * uLens.z, k = uLens.x / max(.05 * uLens.x, away), near = k * uLens.y / uLens.x;
      vec2 p = vec2(cos(a) * r * uPlace.z, back * uLens.z - high * uLens.w) * k;
      p = uPlace.xy + vec2(p.x * uRoll.z - p.y * uRoll.y, p.x * uRoll.y + p.y * uRoll.z);
      p = mix(p, uWindow * vec2(.5, .52) + (p - uFly) * (1. + 1.6 * k), uOpen);
      float edge = smoothstep(2.1, 1.05, r) * smoothstep(.32, .6, r), light = mix((.2 + .8 * aP.w * aP.w * aP.w) * edge, .42, uLine) * smoothstep(.1, .3, away / uLens.x);
      light *= mix(1., .16, smoothstep(1.05, 1.75, near) * (1. - uLine) * (1. - uFree));   // close to you the dust is so spread out that it would look like random stars
      light *= mix(1., mix(.05, 1., smoothstep(.8, 1.7, length((p - uQuiet.xy) / uQuiet.zw))), 1. - uFree);   // hardly any dust behind the clock
      show(brushed(p, aP.w), mix((.8 + .8 * aP.w) * clamp(k, .8, 2.2), 1.2, uLine) * uRatio * clamp(uWindow.y / 1080., 1., 1.7), light * (1. - .5 * uOpen));
    }`);

  /* Dust that hangs in the air around you. It passes close by when you turn or fly, which gives the room its depth. */
  const motes = list(900, () => [random(), random(), random(), random()]);
  const moteProgram = program(TURN + `uniform vec3 uFrom;
    void main() {
      vec3 at = fract(aP.xyz - uFrom + vec3(uTime * .0016, .012 * sin(uTime * .1 + aP.w * 40.), 0.)) * 2. - 1., p = seen(at); float near = -p.z;
      if (near < .06) { show(vec2(-99.), 1., 0.); return; }
      vec2 q = uWindow * .5 + vec2(p.x, -p.y) / near * uWindow.x * .8;
      show(brushed(q, aP.w), (.9 + .5 * aP.w) / (near + .25) * uRatio, (.16 + .3 * aP.w) * smoothstep(1., .55, length(at)) * smoothstep(.06, .25, near));
    }`);

  /* a shooting star is a row of dots that thins out behind it */
  const tail = list(130, (i) => [(i / 130) ** 1.6, random() - 0.5, random(), 0]);
  const tailProgram = program(`uniform vec4 uLine; uniform float uGlow;
    void main() {
      vec2 d = uLine.zw, side = vec2(-d.y, d.x) / length(d);
      show(uLine.xy - d * aP.x + side * aP.y * 7. * aP.x, (2.4 - 1.4 * aP.x) * uRatio, uGlow * (1. - aP.x) * (.4 + .6 * aP.z));
    }`);

  let clock = 0, next = 5, shooting = [];
  const dots = (ready, what, share, view, more) => {
    const p = begin(ready, view);
    if (!p) return false;
    use(what.buffer);
    more(p.u);
    gl.drawArrays(gl.POINTS, 0, Math.min(what.all, Math.floor(what.all * share)));
    return true;
  };

  return {
    /* no half shooting star in a picture that stays */
    calm() {
      shooting = [];
    },
    draw(view, lens) {
      const { W, H, open } = view, turn = [lens.cos, lens.sin, Math.cos(camera.az), Math.sin(camera.az)], area = (W * H) / (1920 * 1080);
      let done = dots(starProgram, stars, Math.min(1, area * 1.05), view, (u) => { // equally close together on every screen
        gl.uniform4f(u.uTurn, ...turn);
        gl.uniform1f(u.uOpen, open);
        gl.uniform1f(u.uZoom, camera.zoom);
      });
      if (orbit.on)
        for (const what of [dust, path])
          done = dots(dustProgram, what, what === dust ? view.quality : 1, view, (u) => {
            gl.uniform4f(u.uPlace, lens.cx, lens.cy, lens.wide, lens.deep);
            gl.uniform4f(u.uLens, lens.F, lens.D, lens.sin, lens.cos);
            gl.uniform3f(u.uRoll, orbit.ang, lens.rollSin, lens.rollCos);
            gl.uniform4f(u.uQuiet, ...view.calm);
            gl.uniform2f(u.uFly, ...view.flyFrom);
            gl.uniform1f(u.uOpen, open);
            gl.uniform1f(u.uFree, view.free);
            gl.uniform1f(u.uLine, what === path ? 1 : 0);
          }) && done;
      done = dots(moteProgram, motes, Math.max(0.4, Math.min(1, area)), view, (u) => { // you hang in the middle of it, and move through it
        const [c, s, ca, sa] = turn, far = 0.5 * camera.zoom - 0.35 * open;
        gl.uniform4f(u.uTurn, ...turn);
        gl.uniform3f(u.uFrom, far * c * sa, far * s, far * c * ca);
      }) && done;

      clock += view.dt;
      shooting = shooting.filter((s) => clock - s.from < s.life);
      if (view.moving && clock > next) {
        next = clock + 6 + random() * 10;
        const angle = 0.25 + random() * 0.35, way = random() < 0.5 ? -1 : 1;
        if (SPATIUM.choices.shooting) shooting.push({ x: 0.1 + random() * 0.8, y: random() * 0.4, dx: Math.cos(angle) * way, dy: Math.sin(angle), speed: 600 + random() * 500, long: 150 + random() * 160, from: clock, life: 1 + random() * 0.6 });
      }
      for (const s of shooting) {
        const k = (clock - s.from) / s.life, gone = s.speed * (W / 1920 + 0.4) * (clock - s.from), long = s.long * Math.min(1, k * 4);
        done = dots(tailProgram, tail, 1, view, (u) => {
          gl.uniform4f(u.uLine, s.x * W + s.dx * gone, s.y * H + s.dy * gone, s.dx * long, s.dy * long);
          gl.uniform1f(u.uGlow, Math.sin(Math.min(1, k * 1.5) * Math.PI * 0.5) * (1 - Math.max(0, (k - 0.6) / 0.4)) * (1 - 0.6 * open));
        }) && done;
      }
      return done && !shooting.length;
    },
  };
};

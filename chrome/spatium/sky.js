/**
 * sky.js: the orbits the planets travel in, with light that glides along them, and shooting stars.
 *
 * The graphics card works out where everything is from the time and the camera alone, so the browser itself does
 * almost nothing.
 */
SPATIUM.sky = function () {
  const { gl, orbit, choices } = SPATIUM, { buffer, use, begin, onScreen } = SPATIUM.tools;
  const TAU = Math.PI * 2, random = SPATIUM.randomFrom(7);

  /* A circle around the clock, drawn as a thin ribbon: every point is there twice, once for each side of the line. */
  const STEPS = 480, circle = buffer(Array.from({ length: STEPS + 1 }, (_, i) => [(i / STEPS) * TAU, -1, (i / STEPS) * TAU, 1]).flat());
  const orbitProgram = SPATIUM.program(onScreen + `
    in vec2 aP; uniform vec4 uPlace, uLens, uQuiet; uniform vec3 uRoll, uLook; uniform vec2 uFly; uniform float uRatio, uTime, uR, uOpen, uFree, uFlat;
    out float vSide, vLight;
    vec3 at(float a) {   // where it is on screen, and how close
      if (uFlat > 0.) return vec3(uPlace.xy + vec2(cos(a), sin(a)) * uPlace.zw, 1.);
      float back = sin(a) * uR * uPlace.w, away = uLens.y - back * uLens.w, k = uLens.x / max(.06 * uLens.x, away);
      vec2 p = vec2(cos(a) * uR * uPlace.z, back * uLens.z) * k;
      p = uPlace.xy + vec2(p.x * uRoll.z - p.y * uRoll.y, p.x * uRoll.y + p.y * uRoll.z);
      return vec3(mix(p, uWindow * vec2(.5, .52) + (p - uFly) * (1. + 1.6 * k), uOpen), away / uLens.x);
    }
    void main() {
      vec3 p = at(aP.x); vec2 way = at(aP.x + .004).xy - at(aP.x - .004).xy; way /= max(1e-4, length(way));
      float wide = 1.1 + 1. / uRatio, behind = fract((uLook.z - aP.x) / 6.2831853 + uTime * uLook.y);   // behind: how far the light has gone past
      vSide = aP.y * wide * uRatio;
      vLight = uLook.x * (.45 + .55 * smoothstep(-1., 1., sin(aP.x))) + uLook.x * 1.6 * exp(-behind * 9.) * smoothstep(0., .015, behind);
      vLight *= smoothstep(.08, .3, p.z) * (1. - uOpen * (1. - uFlat));
      vLight *= mix(1., mix(.12, 1., smoothstep(.9, 1.7, length((p.xy - uQuiet.xy) / uQuiet.zw))), (1. - uFree) * (1. - uFlat));   // hardly a line behind the clock
      gl_Position = onScreen(p.xy + vec2(-way.y, way.x) * aP.y * wide);
    }`, `in float vSide, vLight; uniform float uRatio; out vec4 o;
    void main() { o = vec4(vLight * clamp(.55 * uRatio + .5 - abs(vSide), 0., 1.)); }`);
  /* how far out, how bright, how fast its light goes (turns in a second) and where that starts */
  const ORBITS = [[1, 0.34, 0.021, 0.4], [1.42, 0.15, -0.013, 2.5], [1.95, 0.11, 0.009, 4.4], [2.7, 0.08, -0.007, 1.1]];

  /* a shooting star is one thin line that gets thinner and darker behind it */
  const square = buffer([0, -1, 1, -1, 0, 1, 1, 1]);
  const tailProgram = SPATIUM.program(onScreen + `in vec2 aP; uniform vec4 uLine; out vec2 vP;
    void main() { vec2 d = uLine.zw; vP = aP; gl_Position = onScreen(uLine.xy - d * aP.x + vec2(-d.y, d.x) / length(d) * aP.y * 2.5); }`,
    `in vec2 vP; uniform float uGlow; out vec4 o; void main() { float left = 1. - vP.x; o = vec4(uGlow * left * left * smoothstep(1., .1, abs(vP.y) * (1. + 1.5 * vP.x)) * smoothstep(0., .015, vP.x)); }`);

  let clock = 0, next = 5, shooting = [];
  function ring(view, lens, [r, light, speed, start], flat) {
    const p = begin(orbitProgram, view), u = p?.u;
    if (!p) return false;
    use(circle, 2);
    gl.uniform4f(u.uPlace, ...(flat || [lens.cx, lens.cy, lens.wide, lens.deep]));
    gl.uniform4f(u.uLens, lens.F, lens.D, lens.sin, lens.cos);
    gl.uniform3f(u.uRoll, 0, lens.rollSin, lens.rollCos);
    gl.uniform4f(u.uQuiet, ...view.calm);
    gl.uniform3f(u.uLook, light, speed, start);
    gl.uniform2f(u.uFly, ...view.flyFrom);
    for (const [name, value] of [["uR", r], ["uOpen", view.open], ["uFree", view.free], ["uFlat", flat ? 1 : 0]]) gl.uniform1f(u[name], value);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, (STEPS + 1) * 2);
    return true;
  }

  return {
    /* no half shooting star in a picture that stays */
    calm() {
      shooting = [];
    },
    /* around: the path of the moons in an open folder, as [x, y, half its width, half its height, how bright] */
    draw(view, lens, around) {
      const { W, H, open } = view;
      let done = true;
      if (orbit.on && open < 1) for (const one of ORBITS) done = ring(view, lens, one) && done;
      if (around) done = ring(view, lens, [1, around[4], 0.03, 0.4], around.slice(0, 4)) && done;

      clock += view.dt;
      shooting = shooting.filter((s) => clock - s.from < s.life);
      if (view.moving && clock > next) {
        next = clock + 9 + random() * 14;
        const angle = 0.25 + random() * 0.35, way = random() < 0.5 ? -1 : 1;
        if (choices.shooting) shooting.push({ x: 0.1 + random() * 0.8, y: random() * 0.4, dx: Math.cos(angle) * way, dy: Math.sin(angle), speed: 600 + random() * 500, long: 170 + random() * 180, from: clock, life: 1 + random() * 0.6 });
      }
      for (const s of shooting) {
        const p = begin(tailProgram, view);
        if (!p) return false;
        const k = (clock - s.from) / s.life, gone = s.speed * (W / 1920 + 0.4) * (clock - s.from), long = s.long * Math.min(1, k * 4) + 1;
        use(square, 2);
        gl.uniform4f(p.u.uLine, s.x * W + s.dx * gone, s.y * H + s.dy * gone, s.dx * long, s.dy * long);
        gl.uniform1f(p.u.uGlow, 0.8 * Math.sin(Math.min(1, k * 1.5) * Math.PI * 0.5) * (1 - Math.max(0, (k - 0.6) / 0.4)) * (1 - 0.6 * open));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      return done && !shooting.length;
    },
  };
};

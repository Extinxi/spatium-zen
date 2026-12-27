/**
 * space.js: what the other files have in common: the canvas, the camera, the pointer's brush and the saved settings.
 *
 * Everything in space is made of loose dots, drawn by the graphics card on one canvas. sky.js draws the stars and the
 * galaxy, planets.js the planets, the clock and the names, and start.js decides where things are and when to draw.
 */
window.SPATIUM = window.SPATIUM || {};

/* The choices behind the settings wheel, remembered in this browser. Until you choose, motion is on unless your
   system asks for less movement. */
SPATIUM.choices = (() => {
  const choices = { motion: !matchMedia("(prefers-reduced-motion: reduce)").matches, shooting: true };
  try {
    Object.assign(choices, JSON.parse(localStorage.getItem("spatium") || "{}"));
  } catch {} // storage can be turned off; the choices then last until the page is closed
  return choices;
})();
SPATIUM.saveChoices = () => {
  try {
    localStorage.setItem("spatium", JSON.stringify(SPATIUM.choices));
  } catch {}
};

/* ---------- the camera ---------- */
/* The path the folders follow around the clock. ang = how far they have come, roll = how much the picture leans,
   e = how strong the perspective is. start.js adds cx, cy, rx and ry (its middle and size on screen) once it has
   measured the window. */
SPATIUM.orbit = { ang: 0.35, roll: -0.05, e: 0.36, on: false };

/* How you look at it. el and az are how far you have turned up and sideways, zoom how far away you are.
   All of them are 0, 0 and 1 when the page opens, and the clock and the search bar are then free of planets. */
SPATIUM.camera = { el: 0, az: 0, zoom: 1, sway: 0 };

/* The camera as numbers: deep = the path's size away from you, F = its focal length, D = how far away you are. */
SPATIUM.lens = function (camera = SPATIUM.camera, orbit = SPATIUM.orbit) {
  const base = Math.max(0.3, Math.min(0.75, Math.asin(Math.min(0.9, orbit.ry / orbit.rx)))), deep = orbit.ry / Math.sin(base), F = (deep * Math.cos(base)) / orbit.e;
  const el = Math.max(-1.3, Math.min(1.5, base + camera.el + camera.sway));
  return { cx: orbit.cx, cy: orbit.cy, wide: orbit.rx, deep, F, D: F * camera.zoom, base, el, sin: Math.sin(el), cos: Math.cos(el), rollSin: Math.sin(orbit.roll), rollCos: Math.cos(orbit.roll) };
};

/* Where a point on the path is on screen. Gives [x, y, k, near]: k is how many times as big things there are drawn,
   near the same without the zoom. sky.js uses the same formula on the graphics card for the dust. */
SPATIUM.onOrbit = function (lens, angle) {
  const back = Math.sin(angle) * lens.deep, away = Math.max(0.12 * lens.F, lens.D - back * lens.cos), k = lens.F / away;
  const x = Math.cos(angle) * lens.wide * k, y = back * lens.sin * k;
  return [lens.cx + x * lens.rollCos - y * lens.rollSin, lens.cy + x * lens.rollSin + y * lens.rollCos, k, (k * lens.D) / lens.F];
};

/* ---------- the canvas ---------- */
/* gl is null without a usable graphics card. style.css then shows plain planets. */
SPATIUM.gl = (() => {
  const canvas = document.getElementById("space"), options = { alpha: false, antialias: false, depth: false, powerPreference: "low-power" }; // every dot softens its own edge
  return canvas.getContext("webgl2", options) || canvas.getContext("webgl", options);
})();

/**
 * Compiles a program for the graphics card in the background.
 * Returns a function that gives the finished program, or null while it isn't ready.
 * The program knows its uniforms by name: program.u.uSize.
 */
SPATIUM.program = function (vertex, fragment) {
  const { gl } = SPATIUM, parallel = gl.getExtension("KHR_parallel_shader_compile"), program = gl.createProgram();
  const shaders = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([type, source]) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, "precision highp float;\n" + source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  ["aP", "aTo"].forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program);
  return () => {
    if (program.u) return program;
    if (gl.isContextLost()) return null;
    if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return null;
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(shaders.map((s) => gl.getShaderInfoLog(s)).join("\n") || gl.getProgramInfoLog(program));
    program.u = {};
    for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const { name } = gl.getActiveUniform(program, i);
      program.u[name] = gl.getUniformLocation(program, name);
    }
    return program;
  };
};

/* ---------- dots ---------- */
/**
 * What every program that draws dots starts with.
 *
 * show()    puts a dot on the screen. p is in page pixels and size in screen pixels. Dots smaller than about one and a
 *           half pixels are drawn at that size and dimmed instead, otherwise they flicker while they move.
 * brushed() moves a dot along with a moving pointer, each a little differently. When the pointer stops, uPush fades and
 *           the dots drift back. The stars don't use it: they are too far away to touch.
 */
SPATIUM.dotStart = `
  attribute vec4 aP; attribute vec3 aTo;
  uniform vec2 uWindow, uMouse, uPush; uniform float uRatio, uTime; varying float vLight, vSoft;
  const float PI = 3.14159265;
  float own(float i) { return fract(sin(i * 12.9898) * 43758.5453); }
  vec2 brushed(vec2 p, float q) {
    vec2 d = (p - uMouse) / (uWindow.y * .075); float a = fract(q * 17.) * 2. * PI, j = fract(q * 53.);
    return p + (uPush * (.15 + .85 * q * q) + length(uPush) * vec2(cos(a), sin(a)) * j * j * .7) * exp(-dot(d, d));
  }
  void show(vec2 p, float size, float light) {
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

SPATIUM.tools = {
  program: (body) => SPATIUM.program(SPATIUM.dotStart + body, SPATIUM.dotEnd),
  buffer(numbers) {
    const { gl } = SPATIUM, b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, numbers, gl.STATIC_DRAW);
    return b;
  },
  /* four numbers per dot, and three more in a second list if it has one */
  use(first, second, size = 4) {
    const { gl } = SPATIUM;
    gl.bindBuffer(gl.ARRAY_BUFFER, first);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0);
    if (!second) return gl.disableVertexAttribArray(1);
    gl.bindBuffer(gl.ARRAY_BUFFER, second);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
  },
  /* chooses a program and tells it about the window and the pointer. Gives null while it is still being made. */
  begin(ready, view) {
    const { gl } = SPATIUM, p = ready();
    if (!p) return null;
    gl.useProgram(p);
    gl.uniform2f(p.u.uWindow, view.W, view.H);
    gl.uniform1f(p.u.uRatio ?? null, view.ratio);
    gl.uniform1f(p.u.uTime ?? null, view.time);
    gl.uniform2f(p.u.uMouse ?? null, view.mouse.x, view.mouse.y);
    gl.uniform2f(p.u.uPush ?? null, ...view.push);
    return p;
  },
};

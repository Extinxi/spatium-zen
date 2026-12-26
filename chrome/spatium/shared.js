/**
 * shared.js: what the other files have in common: the canvas, the path and the saved settings.
 *
 * Everything on the start page is drawn by the graphics card on one canvas:
 * universe.js draws the sky, planets.js the planets and their names, and start.js decides when.
 */
window.SPATIUM = window.SPATIUM || {};

/* Where the middle of the galaxy is on screen. universe.js writes it. The light of the scene comes from
   that side of the window; see lightAt() in start.js. */
SPATIUM.core = { x: 0, y: 0 };

/* The path the folders follow around the clock, seen in perspective.
   ang = current angle, tilt = how much it leans, e = how strong the perspective is.
   lift = how far you look down on it (1 is normal; the look "dots" leans with the pointer).
   start.js adds cx, cy, rx and ry once it has measured the window. */
SPATIUM.orbit = { ang: 0.35, tilt: -0.05, e: 0.36, lift: 1, on: false };

/* A point on that path. Gives [x, y, k]. k is how close the point is, so everything there is drawn
   k times as big. The dust in universe.js uses the same formula on the graphics card. */
SPATIUM.onOrbit = function (angle) {
  const { cx, cy, rx, ry, tilt, e, lift } = SPATIUM.orbit;
  const depth = Math.sin(angle);
  const k = 1 / (1 - e * depth);
  const x = Math.cos(angle) * rx * k;
  const y = depth * ry * lift * k;
  return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt), k];
};

/* The choices behind the settings wheel, remembered in this browser. Until you choose,
   motion is on unless your system asks for less movement. */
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

/* The canvas. gl is null without a usable graphics card, and style.css then shows plain grey planets. */
const canvasOptions = {
  alpha: false,
  antialias: false, // every shape softens its own edges, which is cheaper and looks better
  depth: false,
  powerPreference: "low-power",
};
const space = document.getElementById("space");
SPATIUM.gl = space.getContext("webgl2", canvasOptions) || space.getContext("webgl", canvasOptions);

/**
 * Compiles a program for the graphics card in the background.
 * Returns a function that gives the finished program, or null while it isn't ready.
 * The program knows its uniforms by name: program.u.uSize.
 */
SPATIUM.program = function (vertex, fragment, attributes) {
  const gl = SPATIUM.gl;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const program = gl.createProgram();
  const shaders = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([type, source]) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, "precision highp float;\n" + source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  attributes.forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program);
  return () => {
    if (program.u) return program;
    if (gl.isContextLost()) return null;
    if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return null;
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(shaders.map((s) => gl.getShaderInfoLog(s)).join("\n") || gl.getProgramInfoLog(program));
    }
    program.u = {};
    for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const { name } = gl.getActiveUniform(program, i);
      program.u[name] = gl.getUniformLocation(program, name);
    }
    return program;
  };
};

/* Points the first attributes at a list of numbers. sizes says how many numbers each attribute takes. */
SPATIUM.useBuffer = function (buffer, sizes) {
  const gl = SPATIUM.gl;
  const stride = sizes.reduce((a, b) => a + b) * 4;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  let offset = 0;
  for (let i = 0; i < 2; i++) {
    if (!sizes[i]) {
      gl.disableVertexAttribArray(i);
      continue;
    }
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, sizes[i], gl.FLOAT, false, stride, offset);
    offset += sizes[i] * 4;
  }
};
SPATIUM.newBuffer = function (numbers) {
  const gl = SPATIUM.gl, buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(numbers), gl.STATIC_DRAW);
  return buffer;
};

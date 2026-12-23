/**
 * shared.js: the few values that the background and the planets must agree on.
 *
 * They are kept in one place so the scene is one world: the planets are lit from
 * where the galaxy core really is, and the dust travels on the planets' real path.
 */
window.SPATIUM = window.SPATIUM || {};

/* Where the galaxy core is on screen. universe.js writes it, planets.js uses it as the light. */
SPATIUM.core = { x: 0, y: 0 };

/* The path the folders follow around the clock, seen in perspective.
   ang = current angle, tilt = how much it leans, e = how strong the perspective is.
   start.js adds cx, cy, rx and ry once it has measured the window. */
SPATIUM.orbit = { ang: 0.35, tilt: -0.05, e: 0.36, on: false };

/* A point on that path: a = angle, m = distance from the middle (1 is on the path).
   Gives [x, y, k]. k is how close the point is, so everything there is drawn k times as big. */
SPATIUM.onOrbit = function (a, m = 1) {
  const { cx, cy, rx, ry, tilt, e } = SPATIUM.orbit;
  const depth = Math.sin(a) * m;
  const k = 1 / (1 - e * depth);
  const x = Math.cos(a) * m * rx * k;
  const y = depth * ry * k;
  return [
    cx + x * Math.cos(tilt) - y * Math.sin(tilt),
    cy + x * Math.sin(tilt) + y * Math.cos(tilt),
    k,
  ];
};

/* true when the system asks for less movement */
SPATIUM.reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * dots.js: the look "dots", called Spatium for Zen. A planet is a dark ball with dots spread evenly over it.
 *
 * It takes the same settings as the planet in planets.js, plus uDots: how many dots. Its letters and boxes are in dots.css.
 * You choose the look with style in config.js. Without it you get "classic".
 */
window.SPATIUM = window.SPATIUM || {};

SPATIUM.dots = SPATIUM.settings.style === "dots";
document.documentElement.classList.toggle("dots", SPATIUM.dots);

/* Names are in capitals in Classic, and as you wrote them here. */
SPATIUM.written = (text) => (SPATIUM.dots ? text : text.toUpperCase());

/* How many dots a planet gets: about six pixels apart, fewer and larger ones on a big planet. */
SPATIUM.dotCount = (r) => Math.round(Math.min(40000, Math.max(90, (12.57 * r ** 2) / Math.max(4.8, Math.min(13, r * 0.05)) ** 2)));

SPATIUM.dotPlanet = `
uniform samplerCube uMap, uCloud; uniform sampler2D uRingLine;
uniform float uR, uHalf, uRing, uCloudy, uLit, uA, uH, uW, uDots; uniform vec3 uL; uniform mat3 uTurn, uCloudTurn; uniform vec4 uKind, uMoon;
varying vec2 vP;
const float PI = 3.14159265, PHI = 1.61803399;
float ringAt(float r) { return r < 1.32 || r > 2.3 ? 0. : texture2D(uRingLine, vec2((r - 1.32) / .98, .5), -.5).x; }
/* fract(i * PHI), in two steps because a large number has too few decimals on the graphics card */
float turnOf(float i) { float h = floor(i / 256.); return fract(h * .21670106 + (i - h * 256.) * .61803399); }
/* The dot nearest to a point on the ball. The dots lie on a spiral with the golden angle between them, so they are
   equally far apart everywhere. Method: Keinert and others, Spherical Fibonacci Mapping, 2015. */
vec4 nearest(vec3 p, float n) {
  float m = 1. - 1. / n, angle = atan(p.y, p.x), high = p.z;
  float k = max(2., floor(log(n * PI * sqrt(5.) * max(1. - high * high, 1e-5)) / log(PHI * PHI))), f = pow(PHI, k) / sqrt(5.);
  vec2 F = vec2(floor(f + .5), floor(f * PHI + .5)), a = 2. * F / n, b = 2. * PI * (fract((F + 1.) * PHI) - (PHI - 1.));
  mat2 back = mat2(a.y, -a.x, b.y, -b.x) / (a.y * b.x - a.x * b.y);
  vec2 c = floor(back * vec2(angle, high - m)); vec4 best = vec4(0., 0., 1., 9.);
  for (int s = 0; s < 4; s++) {
    float i = dot(F, c + vec2(mod(float(s), 2.), floor(float(s) / 2.))), z = clamp(m - 2. * i / n, -1., 1.), t = 2. * PI * turnOf(i), w = sqrt(1. - z * z);
    vec3 q = vec3(cos(t) * w, sin(t) * w, z); float d = length(q - p); if (d < best.w) best = vec4(q, d);
  }
  return best;
}
void main() {
  vec2 p = vP * uHalf; vec3 L = uL, pole = uTurn[1];
  pole.z = pole.z < 0. ? min(pole.z, -.035) : max(pole.z, .035);
  float r = length(p), px = 1.5 / uR, zs = sqrt(max(1. - r * r, 0.)), gap = sqrt(4. * PI / uDots);
  float edge = smoothstep(1. + px * .5, 1. - px * .5, r); vec4 o = vec4(0., 0., 0., edge);
  if (r < 1.) {
    vec4 dot_ = nearest(vec3(p, zs) * uTurn, uDots); vec3 q = dot_.xyz, n = uTurn * q;
    vec4 g = textureCube(uMap, q); float bright = g.x / .8;
    if (uCloudy > 0.) bright = mix(bright, 1., textureCube(uCloud, n * uCloudTurn).x / .8);
    float day = smoothstep(-.12, .85, dot(n, L));
    if (uRing > 0.) { float t = -dot(pole, n) / dot(pole, L); if (t > 0.) day *= 1. - .8 * ringAt(length(n + L * t)); }
    if (uMoon.w > 0.) { vec3 to = uMoon.xyz - n; float along = dot(to, L); if (along > 0.) day *= mix(.1, 1., smoothstep(uMoon.w * .7, uMoon.w * 1.25, length(to - L * along))); }
    float light = .13 + .95 * day * (.3 + .8 * bright) + g.w * uKind.z * .9 + .3 * pow(1. - max(n.z, 0.), 3.);
    float size = gap * (.17 + .27 * clamp(light, 0., 1.)), soft = 1.1 / uR / max(zs, .3);
    o.rgb = vec3(clamp(light, 0., 1.) * smoothstep(size + soft, size - soft, dot_.w) * edge);
  }
  if (uRing > 0.) { /* the ring: rows of dots, in front of the planet or behind it, with the planet's shadow on it */
    float z = -dot(pole.xy, p) / pole.z, far = length(vec3(p, z)), row = floor((far - 1.32) / (gap * .8)), mid = 1.32 + (row + .5) * gap * .8;
    if (mid > 1.32 && mid < 2.3) {
      vec3 own = vec3(p, z) * uTurn; float many = floor(2. * PI * mid / (gap * .8)), t = atan(own.z, own.x) / (2. * PI) * many + fract(row * PHI) * many;
      float side = (fract(t) - .5) * 2. * PI * mid / many, out_ = far - mid, d = ringAt(mid), size = gap * (.12 + .24 * d), soft = 1.1 / uR;
      vec3 P = vec3(p, z) * mid / far; float along = dot(P, L), sun = along < 0. ? smoothstep(.93, 1.05, sqrt(max(mid * mid - along * along, 0.))) : 1.;
      float a = smoothstep(size + soft, size - soft, length(vec2(side, out_))) * smoothstep(.02, .3, abs(pole.z) + .1) * (.25 + .75 * d);
      vec4 ring = vec4(vec3((.16 + .74 * sun) * (.35 + .65 * d)) * a, a); o = z > zs || r > 1. ? ring + o * (1. - a) : o + ring * (1. - o.a);
    }
  }
  o.rgb = clamp(o.rgb * uLit * (1. + .5 * uH), 0., 1.);
  if (uH > .01) { float d = (r - 1.) * uR; o = mix(o, vec4(1.), uH * smoothstep(-1., 0., d) * (1. - smoothstep(uW - .5, uW + .5, d))); }
  gl_FragColor = o * uA;
}
`;

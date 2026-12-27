/**
 * planets.js: draws the planets, the clock and the names.
 *
 * A planet is a ball of up to 30,000 dots, each with its own place. Point at it and the dots gather into the folder's
 * symbol, or into the first letter of its name, and the ring goes along. The clock is made of dots too. Everything you
 * read, like names, is sharp text: a name is a picture on the same canvas, because browsers move normal text in whole
 * pixels, and slow text then bounces.
 */

/**
 * Places dots inside a drawing, at least gap apart. It starts in the middle of every stroke and works outwards, so a
 * thin line becomes one row of beads and a thick one becomes several. Gives [x, y, x, y, ...] in page pixels.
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
  const random = SPATIUM.randomFrom(W * 7 + H), loose = h > 60 ? 9 : 0; // a large digit is filled loosely, a small symbol neatly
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

SPATIUM.stage = function () {
  const { gl } = SPATIUM, { program, buffer, use, begin } = SPATIUM.tools;
  const TAU = Math.PI * 2, MOST = 30000, back = [5 / 255, 5 / 255, 6 / 255];
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  /* A browser can refuse to let a page read its own drawing. Then the clock stays normal text and planets stay planets. */
  const canRead = (() => {
    const pen = document.createElement("canvas").getContext("2d");
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, 4, 4);
    const d = pen.getImageData(0, 0, 8, 4).data;
    return d[3] > 200 && d[4 * 7 + 3] < 50;
  })();
  document.documentElement.classList.toggle("dotclock", canRead);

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
    uniform vec2 uAt; uniform float uDeep, uR, uMany, uForm, uHot, uA, uLit, uBand, uRough, uSeed; uniform vec3 uL; uniform vec4 uMoon; uniform mat3 uTurn;
    float moonShade(vec3 n) { if (uMoon.w <= 0.) return 1.; vec3 to = uMoon.xyz - n; float along = dot(to, uL); return along > 0. ? mix(.12, 1., smoothstep(uMoon.w * .7, uMoon.w * 1.25, length(to - uL * along))) : 1.; }
    float gathered(float q) { float u = clamp(uForm * 1.5 - q * .5, 0., 1.); return u * u * (3. - 2. * u); }
    vec3 symbol() { float g = .32 * sin(uTime * .9); return vec3(aTo.x * cos(g) + aTo.z * sin(g), aTo.y, aTo.z * cos(g) - aTo.x * sin(g)) * 1.08; }
    void put(vec3 P, float q, float size, float light) { float k = 1. / (1. - P.z * uDeep); show(brushed(uAt + vec2(P.x, -P.y) * uR * k, q), size * k, light * uA * smoothstep(0., .12, 1. - aP.w / uMany)); }`;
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
      vec3 P = n * (1. + uRough * max(0., h) + .012 * sin(uTime * 1.1 + q * 40.));
      if (q > .975) { float up = fract(q * 911. + uTime * .06); P *= 1. + .5 * up; light = max(light, .5 * day + .14) * (1. - up); }   // some always drift off
      float u = gathered(q);
      P = mix(P, symbol(), u) + normalize(P + .001) * sin(u * PI) * .5 * q;
      put(P, q, max(1.25, uR * sqrt(2. * PI / uMany) * mix(.98, .82, u)) * uRatio, mix(light * (1. + .35 * uHot), .5 + .5 * q, u));
    }`);
  const ringProgram = program(WORLD + `uniform float uSide;
    void main() {
      float q = own(aP.w), t = aP.x + uTime * .3 / pow(aP.y, 1.5), r = aP.y + .006 * sin(uTime + q * 50.), u = gathered(q);
      vec3 P = uTurn * vec3(cos(t) * r, aP.z, sin(t) * r); float along = dot(P, uL), here = P.z * uSide, sun = along < 0. ? smoothstep(.9, 1.08, sqrt(max(0., dot(P, P) - along * along))) : 1.;
      P = mix(P, symbol(), u) + normalize(P + .001) * sin(u * PI) * .35 * q;   // the ring becomes a part of the symbol
      put(P, q, max(1.2, uR * sqrt(9.5 / uMany) * .8) * uRatio, here < 0. ? 0. : mix((.1 + .75 * sun * (.35 + .65 * q)) * uLit * (1. + .3 * uHot), .5 + .5 * q, u));
    }`);
  /* a black ball inside every planet, which hides what is behind it */
  const coreProgram = SPATIUM.program(`attribute vec2 aP; uniform vec2 uWindow; uniform vec3 uBall; varying vec2 vP;
    void main() { vP = aP * 1.04; vec2 p = uBall.xy + vP * uBall.z; gl_Position = vec4(p.x / uWindow.x * 2. - 1., 1. - p.y / uWindow.y * 2., 0., 1.); }`,
    `varying vec2 vP; uniform float uA; uniform vec3 uBack; void main() { gl_FragColor = vec4(uBack, 1.) * uA * smoothstep(1.0, .97, length(vP)); }`);
  /* the clock. aP: where a dot was and where it goes, aTo: a number of its own, and 1 for the dots of the colon */
  const clockProgram = program(`uniform vec2 uAt; uniform float uA, uU, uGather, uDot, uScale;
    void main() {
      float q = aTo.x, u = clamp(uU * 1.6 - q * .6, 0., 1.); u = u * u * (3. - 2. * u);
      vec2 p = mix(aP.xy, aP.zw, u), loose = vec2(sin(q * 91.), cos(q * 57.)); float g = clamp(uGather * 1.5 - q * .5, 0., 1.); g = 1. - g * g * (3. - 2. * g);
      float light = (1. - g) * (.84 + .16 * sin(uTime * 1.3 + q * 30. - aP.z * .03)) * mix(1., .72 + .28 * sin(uTime * PI), aTo.y);
      p += loose * (sin(u * PI) * 16. + g * (24. + 60. * q)) + .45 * vec2(sin(uTime * .9 + q * 40.), cos(uTime * .8 + q * 60.));
      if (q > .972) { float up = fract(q * 911. + uTime * .07); p += (vec2(0., -26.) + loose * 14.) * up; light *= 1. - up; }   // some always drift off, as from the planets
      show(brushed(uAt + p * uScale, q), uDot * clamp(uScale, .6, 2.) * uRatio, uA * light);
    }`);
  const nameProgram = SPATIUM.program(`attribute vec2 aP; uniform vec2 uWindow; uniform vec4 uBox; varying vec2 vP;
    void main() { vP = aP; vec2 p = uBox.xy + aP * uBox.zw; gl_Position = vec4(p.x / uWindow.x * 2. - 1., 1. - p.y / uWindow.y * 2., 0., 1.); }`,
    `varying vec2 vP; uniform sampler2D uSheet; uniform vec2 uStep; uniform float uA;
    vec4 at(float x, float y) { return texture2D(uSheet, vP * .5 + .5 + uStep * vec2(x, y)); }
    void main() { gl_FragColor = .25 * (at(-.5, -.5) + at(.5, -.5) + at(-.5, .5) + at(.5, .5)) * uA; }`);
  const programs = [ballProgram, ringProgram, coreProgram, clockProgram, nameProgram];

  /* ---------- symbols ---------- */
  const shapes = new Map(); // the dots of a symbol or a letter
  function shapeOf(w) {
    const key = w.symbol || w.letter;
    if (!key || !canRead) return null;
    if (!shapes.has(key)) shapes.set(key, SPATIUM.beads(48, 48, 0.7, (pen) => {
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
    }));
    return shapes.get(key);
  }
  function gather(w) { // where each dot of this planet goes when you point at it, in planet radiuses
    const S = shapeOf(w);
    if (!S?.length) return null;
    const many = w.wide ? MOST : 16000, a = new Float32Array(many * 3), random = SPATIUM.randomFrom(w.seed + 5);
    for (let i = 0; i < many; i++) {
      const j = ((random() * S.length) / 2 | 0) * 2;
      a.set([(S[j] - 24 + (random() - 0.5) * 0.9) / 21, (24 - S[j + 1] + (random() - 0.5) * 0.9) / 21, (random() - 0.5) * 0.22], i * 3);
    }
    return { many, buffer: buffer(a) };
  }

  /* ---------- the planets ---------- */
  /* What makes the kinds different, in the order of KINDS in start.js: how much is bands, how hilly it is, how bright */
  const BANDS = [1, 1, 0, 0, 0, 0.75, 0.15, 0, 0], HILLS = [0.01, 0.006, 0.035, 0.02, 0.05, 0.008, 0.03, 0.03, 0.04], BRIGHT = [1, 0.95, 1, 1.2, 0.9, 1.1, 1, 0.95, 0.68];
  function showWorld(w, view) {
    w.seen = Math.min(1, (w.seen || 0) + view.dt / 0.6);
    if (w.seen < 1) view.gliding = true;
    const alpha = w.a * w.seen, room = w.r * 3;
    if (w.to === undefined) w.to = gather(w);
    w.form = view.glide(w.form || 0, w.to && (w.hot > 0.4 || w.shown) ? 1 : 0, 0.26);
    if (alpha <= 0.004 || w.x < -room || w.y < -room || w.x > view.W + room || w.y > view.H + room) return;
    const most = w.to ? w.to.many : MOST, size = w.r * w.r * view.quality, many = Math.min(most, Math.max(140, 3 * size)), rings = Math.min(most, Math.max(600, 3.6 * size));
    const dots = (ready, first, count, side) => {
      const p = begin(ready, view), u = p.u;
      use(first, w.to?.buffer);
      gl.uniform2f(u.uAt, w.x, w.y);
      for (const [name, value] of [["uR", w.r], ["uMany", count], ["uForm", w.form], ["uHot", w.hot], ["uA", alpha], ["uLit", w.lit * BRIGHT[w.type]], ["uBand", BANDS[w.type]], ["uRough", HILLS[w.type]], ["uSeed", w.seed], ["uSide", side], ["uDeep", side ? 0.03 : 0.12]]) gl.uniform1f(u[name] ?? null, value);
      gl.uniform3f(u.uL, ...w.light);
      gl.uniform4f(u.uMoon ?? null, ...(w.moon || [0, 0, 0, 0]));
      gl.uniformMatrix3fv(u.uTurn, false, side ? w.seenAs : w.turn);
      gl.drawArrays(gl.POINTS, 0, Math.floor(count));
    };
    if (w.ring) dots(ringProgram, ring, rings, -1);
    const core = begin(coreProgram, view);
    use(square, null, 2);
    gl.uniform3f(core.u.uBall, w.x, w.y, w.r);
    gl.uniform3f(core.u.uBack, ...back);
    gl.uniform1f(core.u.uA, alpha * Math.max(0, 1 - w.form * 2.2));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    dots(ballProgram, ball, many, 0);
    if (w.ring) dots(ringProgram, ring, rings, 1);
  }

  /* ---------- the clock ---------- */
  const digits = new Map(); // each digit is worked out once
  const measure = document.createElement("canvas").getContext("2d");
  let clock = null;
  /* Works out the dots of the time, digit by digit, so that only what changes moves. */
  function writeClock(el, view) {
    const text = el.textContent;
    if (clock?.window === view.key && clock.text === text) return;
    const old = clock?.window === view.key ? clock : null, style = getComputedStyle(el), size = parseFloat(style.fontSize), font = `${style.fontWeight} ${size}px ${style.fontFamily}`, gap = Math.max(1.9, size / 62);
    measure.font = font;
    const whole = measure.measureText(text).width, dots = []; // x, y from the middle, and which digit it belongs to
    [...text].forEach((c, i) => {
      const key = c + font, x = measure.measureText(text.slice(0, i)).width - whole / 2;
      if (!digits.has(key)) digits.set(key, SPATIUM.beads(measure.measureText(c).width + 4, size * 1.1, gap, (pen) => {
        Object.assign(pen, { font, textBaseline: "middle" });
        pen.fillText(c, 2, size * 0.58);
      }));
      const S = digits.get(key);
      for (let j = 0; j < S.length; j += 2) dots.push([x + S[j] - 2, S[j + 1] - size * 0.55, i]);
    });
    const before = old?.dots, random = SPATIUM.randomFrom(text.length * 31 + 7), n = Math.max(dots.length, before?.length || 0), a = new Float32Array(n * 4), b = new Float32Array(n * 3);
    const same = before && [...text].map((c, i) => c === old.text[i]), groups = {};
    const other = (list, name, d) => { // a dot of the same digit in the other time; the same one when nothing changed
      const g = (groups[name + d[2]] ||= { all: list.filter((o) => o[2] === d[2]), n: 0 });
      return g.all.length ? g.all[same[d[2]] ? g.n++ % g.all.length : (random() * g.all.length) | 0] : d;
    };
    for (let i = 0; i < n; i++) {
      const to = dots[i] || other(dots, "to", before[i]), from = !before ? to : dots[i] ? other(before, "from", to) : before[i];
      a.set([from[0], from[1], to[0], to[1]], i * 4);
      b.set([random(), text[to[2]] === ":" ? 1 : 0, 0], i * 3);
    }
    if (clock) for (const list of [clock.first, clock.second]) gl.deleteBuffer(list);
    const box = el.getBoundingClientRect();
    clock = { window: view.key, text, dots, count: n, first: buffer(a), second: buffer(b), size: gap * 1.05, u: before ? 0 : 1, born: clock?.born ?? (SPATIUM.choices.motion ? 0 : 1), x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }

  /* ---------- names ---------- */
  function writeName(name, view) {
    if (name.window === view.key) return; // only a new window size or font can change it
    name.window = view.key;
    const el = name.element, style = getComputedStyle(el), k = view.ratio * 2, pad = 12, space = parseFloat(style.letterSpacing) || 0; // twice as large as on screen, which keeps it sharp while it glides
    const w = el.offsetWidth, h = el.offsetHeight, tall = parseFloat(style.lineHeight), lines = [""], canvas = document.createElement("canvas"), pen = canvas.getContext("2d");
    canvas.width = Math.ceil((w + pad * 2) * k);
    canvas.height = Math.ceil((h + pad * 2) * k);
    Object.assign(pen, { font: `${style.fontWeight} ${parseFloat(style.fontSize) * k}px ${style.fontFamily}`, letterSpacing: space * k + "px", textBaseline: "middle", fillStyle: "#f2f2f0", shadowColor: "#050506" });
    for (const word of el.textContent.split(" ")) {
      const longer = (lines.at(-1) + " " + word).trim();
      if (lines.at(-1) && pen.measureText(longer).width > w * k + 2) lines.push(word);
      else lines[lines.length - 1] = longer;
    }
    const top = h / 2 - ((lines.length - 1) * tall) / 2 + pad;
    for (const blur of [12, 9, 6, 3]) { // a dark edge keeps the name readable in front of stars and planets
      pen.shadowBlur = blur * k;
      lines.forEach((text, i) => pen.fillText(text, (canvas.width - pen.measureText(text).width + space * k) / 2, (top + i * tall) * k));
    }
    if (name.sheet) gl.deleteTexture(name.sheet);
    name.sheet = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, name.sheet);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    for (const size of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, size, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    Object.assign(name, { w: w + pad * 2, h: h + pad * 2 });
  }

  return {
    back,
    ready: () => programs.map((p) => p()).every(Boolean),
    /* draws these planets, the farthest first */
    show(worlds, view) {
      for (const w of worlds.sort((a, b) => a.z - b.z)) showWorld(w, view);
    },
    /* lens: with the camera close by, the clock is large, as everything else is */
    showClock(el, a, view, lens) {
      if (!canRead || a <= 0.004) return;
      writeClock(el, view);
      if (clock.born < 1) { clock.born = Math.min(1, clock.born + view.dt / 1.3); view.gliding = true; }
      if (clock.u < 1) { clock.u = SPATIUM.choices.motion ? Math.min(1, clock.u + view.dt / 1.2) : 1; view.gliding = true; }
      const { u } = begin(clockProgram, view), k = lens.F / lens.D;
      use(clock.first, clock.second);
      gl.uniform2f(u.uAt, lens.cx + (clock.x - SPATIUM.orbit.cx) * k, lens.cy + (clock.y - SPATIUM.orbit.cy) * k);
      for (const [name, value] of [["uA", a], ["uU", clock.u], ["uGather", clock.born], ["uDot", clock.size], ["uScale", k]]) gl.uniform1f(u[name], value);
      gl.drawArrays(gl.POINTS, 0, clock.count);
    },
    showNames(names, view) {
      const p = begin(nameProgram, view);
      use(square, null, 2);
      for (const n of names) {
        if (n.a <= 0.004) continue;
        writeName(n, view);
        gl.bindTexture(gl.TEXTURE_2D, n.sheet);
        gl.uniform4f(p.u.uBox, n.x, n.y, n.w / 2, n.h / 2);
        gl.uniform2f(p.u.uStep, 1 / (n.w * view.ratio * 2), 1 / (n.h * view.ratio * 2));
        gl.uniform1f(p.u.uA, Math.min(1, n.a));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    },
    /* gives memory back when a folder closes */
    forget(planets) {
      for (const { name, world } of planets) {
        if (name.sheet) gl.deleteTexture(name.sheet);
        if (world.to) gl.deleteBuffer(world.to.buffer);
        name.sheet = name.window = world.to = undefined;
      }
    },
  };
};

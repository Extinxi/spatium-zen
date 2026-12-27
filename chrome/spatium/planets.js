/**
 * planets.js: draws the planets, the clock and the names.
 *
 * A planet is a ball of dark glass with a few thin, smooth lines around it, a little like a hologram: you also see the
 * lines on the far side. Point at it and it turns into a round button of glass with the folder's symbol, or with the
 * first letter of its name. The graphics card works out every pixel of a ball by itself, so its lines and edges are
 * just as sharp when it is small as when it fills the window.
 *
 * Names and the clock are pictures on the same canvas, because browsers move normal text in whole pixels, and slow
 * text then bounces.
 */
SPATIUM.stage = function () {
  const { gl } = SPATIUM, { buffer, use, begin, onScreen } = SPATIUM.tools;
  const back = [5 / 255, 5 / 255, 6 / 255];
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const square = buffer([-1, -1, 1, -1, -1, 1, 1, 1]);

  const ballProgram = SPATIUM.program(onScreen + `in vec2 aP; uniform vec3 uBall; uniform float uRoom; out vec2 vP;
    void main() { vP = aP * uRoom; gl_Position = onScreen(uBall.xy + vec2(vP.x, -vP.y) * uBall.z); }`, `
    in vec2 vP; out vec4 o;
    uniform float uPx, uA, uForm, uHot, uLit, uSeed, uRing, uFine; uniform int uKind; uniform vec3 uL; uniform vec4 uMoon; uniform mat3 uTurn, uSeenAs; uniform sampler2D uSign;

    /* a line where f passes a whole number, 1.3 pixels wide wherever it is. Where lines would run together they fade. */
    float lines(float f) { float w = max(fwidth(f), 1e-5); return clamp(1.15 - abs(fract(f - .5) - .5) / w, 0., 1.) * smoothstep(.42, .16, w); }
    float hills(vec3 p, float s) { return sin(p.x * 2.3 + s) * cos(p.y * 2.9 + s * 1.7) + .6 * sin(p.z * 3.4 + s * 2.3 + p.x * 1.6) + .3 * sin(p.y * 5.1 + p.z * 3. + s); }
    float bands(vec3 p, float many, float bend) { return asin(clamp(p.y, -1., 1.)) * many + bend * (sin(p.x * 2.6 + uSeed) + .6 * sin(p.z * 3.7 + uSeed * 2.)) + .5; }
    float craters(vec3 p, int many) {
      float all = 0.;
      for (int i = 0; i < many; i++) {
        float q = float(i) + uSeed, y = 1. - 2. * fract(q * .7548777 + .13), t = 6.2831853 * fract(q * .5698403), r = sqrt(1. - y * y), size = .16 + .26 * fract(q * .371);
        float d = acos(clamp(dot(p, vec3(cos(t) * r, y, sin(t) * r)), -1., 1.)) / size, w = max(fwidth(d), 1e-5);
        all = max(all, clamp(1.15 - abs(d - 1.) / w, 0., 1.) * smoothstep(.9, .3, w));
      }
      return all;
    }
    /* what makes the kinds different, in the order of KINDS in start.js */
    float pattern(vec3 p) {
      if (uKind == 0) return lines(bands(p, 2.7, .2));                                                    // storm
      if (uKind == 1) return lines(bands(p, 2., .05));                                                    // calm
      if (uKind == 2) return lines(hills(p, uSeed) * 1.25);                                                // living
      if (uKind == 3) return max(lines(atan(p.x, p.z) * 1.5915494), lines(bands(p, 1.5915494, 0.) - .5)); // ice: a globe with a net
      if (uKind == 4) return lines(hills(p * .9, uSeed) * 1.5 + .5);                                        // volcanic
      if (uKind == 5) return lines(bands(normalize(p + vec3(0., .35 * p.x, 0.)), 2.3, .35));               // cloud
      if (uKind == 6) return lines(bands(p, 2.3, .45));                                                   // desert
      return craters(p, uKind == 7 ? 6 : 4);                                                              // moon, darkmoon
    }
    float moonShade(vec3 n) { if (uMoon.w <= 0.) return 1.; vec3 to = uMoon.xyz - n; float along = dot(to, uL); return along > 0. ? mix(.35, 1., smoothstep(uMoon.w * .6, uMoon.w * 1.3, length(to - uL * along))) : 1.; }

    vec2 over(vec2 a, vec2 b) { return a + b * (1. - a.y); }   // x: light, y: how much it covers
    vec2 ring(float side) {   // side 1: the half in front, -1: the half behind
      vec3 up = uSeenAs[1]; float flat_ = up.z < 0. ? min(up.z, -.09) : max(up.z, .09), z = -dot(up.xy, vP) / flat_; vec3 P = vec3(vP, z);
      float r = length(P), w = max(fwidth(r), 1e-5), along = dot(P, uL), lit = mix(1., smoothstep(.8, 1.2, sqrt(max(0., dot(P, P) - along * along))), smoothstep(0., -.8, along));
      if (z * side < 0.) return vec2(0.);
      float band = smoothstep(1.46 - w, 1.46 + w, r) * smoothstep(2.12 + w, 2.12 - w, r) * (1. - .8 * (smoothstep(1.84 - w, 1.84 + w, r) * smoothstep(1.92 + w, 1.92 - w, r)));
      float edge = 0.;
      for (int i = 0; i < 4; i++) edge = max(edge, clamp(1.15 - abs(r - vec4(1.46, 1.84, 1.92, 2.12)[i]) / w, 0., 1.));
      edge *= smoothstep(.16, .04, w);
      float light = (band * .2 + edge * .5) * mix(.25, 1., lit) * (.75 + .5 * smoothstep(-1., 1., dot(P / r, uL)));
      return vec2(light * uLit, max(band * .5, light)) * (1. - uForm) * uRing;
    }
    void main() {
      float d = length(vP), cover = clamp((1. - d) / uPx + .5, 0., 1.), z = sqrt(max(0., 1. - d * d));
      vec3 n = vec3(vP, z) / max(1., d);
      float sun = dot(n, uL), day = smoothstep(-.35, 1., sun) * moonShade(n), rim = pow(1. - n.z, 3.5);
      float near = pattern(n * uTurn), far = pattern(vec3(n.xy, -n.z) * uTurn);

      /* the planet: dark glass, lighter where the light falls, with a soft shine and a thin edge like the search bar's */
      float glass = .045 + .27 * day * day + .13 * rim * (.3 + day) + .17 * pow(max(0., dot(n, normalize(uL + vec3(0., 0., 1.4)))), 12.) * day;
      float ink = uFine * smoothstep(.02, .3, n.z) * (near * (.24 + .6 * day) + far * .1 * (1. - .6 * day));
      float world = (glass + ink * (1. - glass)) * uLit * (1. + .25 * uHot);

      /* the button it turns into */
      vec2 at = vP / .74 * .5 + .5; float sign_ = texture(uSign, vec2(at.x, 1. - at.y)).a * step(max(abs(at.x - .5), abs(at.y - .5)), .5);
      float button = mix(.055, .17, smoothstep(-1., 1., .9 * vP.y - .25 * vP.x)) + .1 * rim * smoothstep(-.2, 1., vP.y); button = mix(button, .96, sign_ * smoothstep(.25, 1., uForm));

      float edge = clamp(1.35 - abs(d - 1. + uPx) / (uPx * 1.1), 0., 1.) * mix(.16 + .5 * day, .5, uForm) * mix(uLit, 1., uForm);
      float light = max(mix(world, button, uForm), edge);
      vec2 all = vec2(light, 1.) * cover;
      all += vec2(1., .0) * .2 * max(uForm, .0) * exp(-max(0., d - 1.) * 6.) * (1. - cover) * smoothstep(1.55, 1.2, d);   // the search bar's glow
      if (uRing > 0. && uForm < 1.) all = over(ring(1.), over(all, ring(-1.)));
      o = vec4(vec3(all.x), all.y) * uA;
    }`);
  const nameProgram = SPATIUM.program(onScreen + `in vec2 aP; uniform vec4 uBox; out vec2 vP; void main() { vP = aP; gl_Position = onScreen(uBox.xy + aP * uBox.zw); }`,
    `in vec2 vP; out vec4 o; uniform sampler2D uSheet; uniform vec2 uStep; uniform float uA;
    vec4 at(float x, float y) { return texture(uSheet, vP * .5 + .5 + uStep * vec2(x, y)); }
    void main() { o = .25 * (at(-.5, -.5) + at(.5, -.5) + at(-.5, .5) + at(.5, .5)) * uA; }`);
  const programs = [ballProgram, nameProgram];

  function texture(canvas, small) { // small: it is often drawn much smaller than it is
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, small ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    if (small) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }

  /* ---------- symbols ---------- */
  const signs = new Map(); // each symbol or letter is drawn once
  function signOf(w) {
    const key = w.symbol || w.letter;
    if (!signs.has(key)) {
      const canvas = Object.assign(document.createElement("canvas"), { width: 512, height: 512 }), pen = canvas.getContext("2d");
      pen.fillStyle = pen.strokeStyle = "#fff";
      if (w.symbol) {
        const path = new Path2D(w.symbol);
        pen.scale(512 / 24, 512 / 24);
        Object.assign(pen, { lineWidth: 1.7, lineCap: "round", lineJoin: "round" });
        w.filled ? pen.fill(path, "evenodd") : pen.stroke(path);
      } else {
        Object.assign(pen, { font: `500 420px ${getComputedStyle(document.body).fontFamily}`, textAlign: "center", textBaseline: "alphabetic" });
        const m = pen.measureText(key);
        pen.fillText(key, 256, 256 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
      }
      signs.set(key, texture(canvas, true));
    }
    return signs.get(key);
  }

  /* ---------- the planets ---------- */
  const BRIGHT = [1, 0.95, 1, 1.1, 0.9, 1.05, 1, 0.95, 0.7]; // in the order of KINDS in start.js
  function showWorld(w, view) {
    w.seen = Math.min(1, (w.seen || 0) + view.dt / 0.6);
    if (w.seen < 1) view.gliding = true;
    const alpha = w.a * w.seen, room = w.ring ? 2.25 : 1.6, wide = w.r * room;
    w.form = view.glide(w.form || 0, w.letter && (w.hot > 0.4 || w.shown) ? 1 : 0, 0.11);
    if (alpha <= 0.004 || w.x < -wide || w.y < -wide || w.x > view.W + wide || w.y > view.H + wide) return;
    const { u } = begin(ballProgram, view), r = w.r * (1 + 0.05 * w.form);
    use(square, 2);
    gl.uniform3f(u.uBall, w.x, w.y, r);
    gl.uniform1i(u.uKind, w.type);
    for (const [name, value] of [["uRoom", room], ["uPx", 1 / (r * view.ratio)], ["uA", alpha], ["uForm", w.form], ["uHot", w.hot], ["uLit", w.lit * BRIGHT[w.type]], ["uSeed", w.seed % 89], ["uRing", w.ring ? 1 : 0],
      ["uFine", Math.max(0, Math.min(1, (r - 7) / 14))]]) gl.uniform1f(u[name] ?? null, value); // a small moon is too small for lines
    gl.uniform3f(u.uL, ...w.light);
    gl.uniform4f(u.uMoon, ...(w.moon || [0, 0, 0, 0]));
    gl.uniformMatrix3fv(u.uTurn, false, w.turn);
    gl.uniformMatrix3fv(u.uSeenAs, false, w.seenAs);
    gl.bindTexture(gl.TEXTURE_2D, w.letter ? signOf(w) : null);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /* ---------- names, and the clock ---------- */
  function writeName(name, view) {
    const el = name.element, key = view.key + el.textContent;
    if (name.window === key) return; // only another text, window size or font can change it
    name.window = key;
    const style = getComputedStyle(el), k = view.ratio * 2, pad = 12, space = parseFloat(style.letterSpacing) || 0; // twice as large as on screen, which keeps it sharp while it glides
    const w = el.offsetWidth, h = el.offsetHeight, tall = parseFloat(style.lineHeight), lines = [""], canvas = document.createElement("canvas"), pen = canvas.getContext("2d");
    canvas.width = Math.ceil((w + pad * 2) * k);
    canvas.height = Math.ceil((h + pad * 2) * k);
    Object.assign(pen, { font: `${style.fontWeight} ${parseFloat(style.fontSize) * k}px ${style.fontFamily}`, letterSpacing: space * k + "px", textBaseline: "middle", fillStyle: "#f2f2f0", shadowColor: "#050506" });
    if (name.shine) { // the clock: light from above, as on the buttons
      const g = pen.createLinearGradient(0, canvas.height * 0.2, 0, canvas.height * 0.85);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(1, "#9a9aa2");
      pen.fillStyle = g;
    }
    for (const word of el.textContent.split(" ")) {
      const longer = (lines.at(-1) + " " + word).trim();
      if (lines.at(-1) && pen.measureText(longer).width > w * k + 2) lines.push(word);
      else lines[lines.length - 1] = longer;
    }
    const top = h / 2 - ((lines.length - 1) * tall) / 2 + pad;
    for (const blur of [12, 9, 6, 3]) { // a dark edge keeps the name readable in front of lines and planets
      pen.shadowBlur = blur * k;
      lines.forEach((text, i) => pen.fillText(text, (canvas.width - pen.measureText(text).width + space * k) / 2, (top + i * tall) * k));
    }
    if (name.sheet) gl.deleteTexture(name.sheet);
    Object.assign(name, { sheet: texture(canvas), w: w + pad * 2, h: h + pad * 2 });
  }
  let clock = null;

  return {
    back,
    ready: () => programs.map((p) => p()).every(Boolean),
    /* draws these planets, the farthest first */
    show(worlds, view) {
      for (const w of worlds.sort((a, b) => a.z - b.z)) showWorld(w, view);
    },
    /* lens: with the camera close by, the clock is large, as everything else is */
    showClock(el, a, view, lens) {
      if (a <= 0.004) return;
      if (clock?.key !== view.key) clock = { ...clock, element: el, shine: true, key: view.key, top: el.offsetParent.offsetTop + el.offsetTop + el.offsetHeight / 2 };
      const k = lens.F / lens.D;
      this.showNames([Object.assign(clock, { a, scale: k, x: lens.cx, y: lens.cy + (clock.top - SPATIUM.orbit.cy) * k })], view);
    },
    showNames(names, view) {
      const p = begin(nameProgram, view);
      use(square, 2);
      for (const n of names) {
        if (n.a <= 0.004) continue;
        writeName(n, view);
        const k = n.scale || 1;
        gl.bindTexture(gl.TEXTURE_2D, n.sheet);
        gl.uniform4f(p.u.uBox, n.x, n.y, (n.w / 2) * k, (n.h / 2) * k);
        gl.uniform2f(p.u.uStep, 1 / (n.w * view.ratio * 2), 1 / (n.h * view.ratio * 2));
        gl.uniform1f(p.u.uA, Math.min(1, n.a));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    },
    /* the font has arrived: write everything again */
    newFont() {
      signs.clear();
      if (clock) clock.key = clock.window = "";
    },
    /* gives memory back when a folder closes */
    forget(planets) {
      for (const { name } of planets) {
        if (name.sheet) gl.deleteTexture(name.sheet);
        name.sheet = name.window = undefined;
      }
    },
  };
};

/**
 * universe.js: the living background.
 *
 * What you see, from far to near:
 *   1. two spiral arms made of dust and stars, slowly turning around the upper left
 *   2. loose stars at many distances, drifting sideways
 *   3. now and then a star that flashes, or a shooting star
 *   4. dust that shares the planets' own path (see orbit in shared.js)
 *
 * Where every star is born is decided once, when the page opens. After that the graphics card works
 * out where each one is from the time alone, so 10,000 stars cost almost nothing.
 *
 * Nothing reacts to the mouse. When a folder opens, the camera flies a little way into the stars.
 */
SPATIUM.universe = function () {
  const { gl, orbit, core, program, newBuffer, useBuffer } = SPATIUM;
  const TAU = Math.PI * 2;

  /* A random generator with a fixed seed: the sky looks the same every time you open a tab. */
  let seed = 7;
  const random = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return ((seed >>> 0) % 1000003) / 1000003;
  };
  /* random number with a bell curve around 0, used to scatter dust around an arm */
  const gauss = () => Math.sqrt(-2 * Math.log(random() || 1e-6)) * Math.cos(TAU * random());

  /* ---------- the things in space (made once) ----------
     Every point is eight numbers: four for its place and four for its look
     (size, brightness, where its twinkle starts, how fast it twinkles; 0 = steady). */

  /* The galaxy is a flat disc in its own plane, far away. x = distance from the middle, y = angle,
     z = height above the disc, w = turning speed: the inner parts turn faster, as in a real galaxy.
     log(r) * 2.2 is what bends the arms into a spiral. */
  const galaxy = { z: 5200, tilt: 1.05, roll: -0.35 };
  const arms = [], bright = [], start = random() * TAU;
  const turning = (r) => 0.012 * Math.pow(1400 / (r + 600), 1.1);
  for (let i = 0; i < 7000; i++) {
    const t = Math.pow(random(), 0.7), r = 200 + t * 5200, onArm = i < 5600;
    const angle = onArm ? start + (i % 2) * Math.PI + Math.log(r / 200) * 2.2 + gauss() * (0.18 + t * 0.08) : random() * TAU;
    arms.push(r, angle, gauss() * 120 * (1 - t * 0.6), turning(r));
    arms.push(1.7 + random() * 1.5, ((onArm ? 0.85 : 0.35) + random() * 0.6) * (1 - r / 7500), 0, 0);
  }
  for (let i = 0; i < 1100; i++) {
    const r = 300 + Math.pow(random(), 0.8) * 5000;
    const star = [r, start + (i % 2) * Math.PI + Math.log(r / 200) * 2.2 + gauss() * 0.4, gauss() * 60, turning(r)];
    const size = 2.2 + Math.pow(random(), 2) * 3.2;
    arms.push(...star, size, 1.2, random() * TAU, (TAU / (2.5 + random() * 6)) * 1.6);
    if (size > 4) bright.push(star); // these can flash
  }

  /* loose stars around the camera: x, y, z = place, w = how fast it drifts */
  const loose = [];
  for (let i = 0; i < 1400; i++) {
    loose.push((random() * 2 - 1) * 3600, (random() * 2 - 1) * 2200, 250 + Math.pow(random(), 0.8) * 5200, 4 + random() * 9);
    loose.push(1.5 + Math.pow(random(), 3) * 3.4, 0.6 + random() * 0.7, random() * TAU, TAU / (3 + random() * 6));
  }

  /* dust on the planets' path: x = angle, y = distance from the middle (1 is on the path),
     z = height above it, w = speed compared with the planets */
  const trail = [];
  for (let i = 0; i < 520; i++) {
    trail.push(random() * TAU, 1 + gauss() * 0.045, gauss() * 7, 0.8 + random() * 0.5);
    trail.push(1.2 + random() * random() * 2, 0.18 + random() * 0.45, random() * TAU, 1.3);
  }

  /* ---------- the programs ---------- */
  /* What all points share. show() puts a point on the screen. Points smaller than about two pixels are drawn
     at two pixels and dimmed instead: otherwise they would flicker while they cross from pixel to pixel. */
  const COMMON = `
    attribute vec4 aPlace, aLook;
    uniform vec2 uWindow; uniform vec4 uQuiet; uniform float uRatio, uTime, uScale, uFocal, uOpen;
    varying float vLight;
    void show(vec2 p, float size, float light) {
      float twinkle = sin(uTime * aLook.w + aLook.z);
      light *= aLook.w > 0. ? .82 + .18 * twinkle : 1.;
      vec2 middle = p - uWindow * .5;
      float corner = smoothstep(min(uWindow.x, uWindow.y) * .45, length(uWindow) * .62, length(middle));
      light *= 1. - .45 * corner;                                                      // a little darker in the corners
      light *= 1. - uOpen * mix(.3, .7, smoothstep(0., .75, length(middle / uWindow))); // and behind an open folder
      vec2 text = abs(p - uQuiet.xy) / uQuiet.zw;
      light *= mix(.12, 1., smoothstep(.85, 1.15, max(text.x, text.y)));                // hardly any stars behind the date
      float px = size * uScale * uRatio, drawn = max(px, 2.2);
      vLight = min(1., light * px * px / (drawn * drawn) * 1.15);
      gl_PointSize = drawn;
      gl_Position = vec4(p.x / uWindow.x * 2. - 1., 1. - p.y / uWindow.y * 2., 0., 1.);
    }`;
  /* a crisp round star with no glow around it */
  const STAR = `
    varying float vLight;
    void main() { float a = vLight * smoothstep(1., .35, length(gl_PointCoord * 2. - 1.)); gl_FragColor = vec4(a); }`;
  const POINT = ["aPlace", "aLook"];

  const armProgram = program(COMMON + `
    uniform vec3 uGalaxy; uniform vec4 uTurn;
    void main() {
      float a = aPlace.y + uTime * aPlace.w;
      vec3 p = vec3(cos(a) * aPlace.x, aPlace.z, sin(a) * aPlace.x);
      p.yz = vec2(p.y * uTurn.x - p.z * uTurn.y, p.y * uTurn.y + p.z * uTurn.x);
      p.xy = vec2(p.x * uTurn.z - p.y * uTurn.w, p.x * uTurn.w + p.y * uTurn.z);
      p += uGalaxy;
      float near = uFocal / max(p.z, 60.);
      show(uWindow * .5 + p.xy * near, p.z < 60. ? 0. : aLook.x, aLook.y * min(1., near * 3.6));
    }`, STAR, POINT);
  const looseProgram = program(COMMON + `
    void main() {
      vec3 p = vec3(mod(aPlace.x + uTime * aPlace.w + 3600., 7200.) - 3600., aPlace.y + sin(uTime * .05 + aLook.z) * 30., aPlace.z);
      float near = uFocal / p.z;
      show(uWindow * .5 + p.xy * near, aLook.x * clamp(near * 2.2, .55, 2.), aLook.y * min(1., near * 3.));
    }`, STAR, POINT);
  const trailProgram = program(COMMON + `
    uniform vec4 uPath; uniform vec3 uOrbit;  // cx cy rx ry, then angle, lean and perspective
    void main() {
      float a = aPlace.x + uOrbit.x * aPlace.w, depth = sin(a) * aPlace.y, k = 1. / (1. - uOrbit.z * depth);
      vec2 p = vec2(cos(a) * aPlace.y * uPath.z, depth * uPath.w) * k;
      float c = cos(uOrbit.y), s = sin(uOrbit.y);
      p = uPath.xy + vec2(p.x * c - p.y * s, p.x * s + p.y * c);
      show(p + vec2(0., aPlace.z * k), aLook.x * k, aLook.y * min(1., k * k * .62) * (1. - .6 * uOpen));
    }`, STAR, POINT);
  /* a line of light that fades out: a shooting star, or one arm of a flash */
  const lineProgram = program(`
    attribute vec2 aPlace; uniform vec2 uWindow; uniform vec4 uLine; uniform float uWidth; varying vec2 vAt;
    void main() {
      vec2 d = uLine.zw - uLine.xy, side = normalize(vec2(-d.y, d.x));
      vAt = vec2(aPlace.x * .5 + .5, aPlace.y);
      vec2 p = uLine.xy + d * vAt.x + side * aPlace.y * uWidth;
      gl_Position = vec4(p.x / uWindow.x * 2. - 1., 1. - p.y / uWindow.y * 2., 0., 1.);
    }`, `
    varying vec2 vAt; uniform float uLight, uBoth;
    void main() {
      float along = uBoth > .5 ? 1. - abs(vAt.x * 2. - 1.) : vAt.x;
      gl_FragColor = vec4(uLight * along * along * smoothstep(1., .2, abs(vAt.y)));
    }`, ["aPlace"]);

  const buffers = { arms: newBuffer(arms), loose: newBuffer(loose), trail: newBuffer(trail), square: newBuffer([-1, -1, 1, -1, -1, 1, 1, 1]) };

  /* ---------- flashes and shooting stars ---------- */
  /* They run on their own clock, so one that has started finishes even when you turn motion off. */
  let clock = 0, nextFlash = 1, nextShooting = 3, flashes = [], shooting = [];
  function events(dt, moving) {
    clock += dt;
    flashes = flashes.filter((f) => clock - f.from < f.life);
    shooting = shooting.filter((s) => clock - s.from < s.life);
    if (!moving) return;
    if (clock > nextFlash) {
      flashes.push({ star: bright[Math.floor(random() * bright.length)], from: clock, life: 1.4, size: 8 + random() * 12 });
      nextFlash = clock + 1.6 + random() * 3.5;
    }
    if (clock > nextShooting) {
      const angle = 0.25 + random() * 0.35, left = random() < 0.5 ? -1 : 1;
      if (SPATIUM.choices.shooting)
        shooting.push({
          x: random() * 0.8 + 0.1, y: random() * 0.45, dx: Math.cos(angle) * left, dy: Math.sin(angle),
          speed: 700 + random() * 600, length: 120 + random() * 150, from: clock, life: 0.9 + random() * 0.6,
        });
      nextShooting = clock + (random() < 0.2 ? 0.4 : 3.5 + random() * 6);
    }
  }

  /* the same steps as in armProgram, for the few stars that flash */
  function onScreen([r, angle, height, speed], view) {
    const a = angle + view.time * speed;
    const z = Math.sin(a) * r, x = Math.cos(a) * r;
    const y = height * Math.cos(galaxy.tilt) - z * Math.sin(galaxy.tilt);
    const depth = galaxy.z + height * Math.sin(galaxy.tilt) + z * Math.cos(galaxy.tilt);
    const near = (view.focal * view.zoom) / Math.max(depth, 60);
    return [
      core.x + (x * Math.cos(galaxy.roll) - y * Math.sin(galaxy.roll)) * near + (core.x - view.W / 2) * (galaxy.z / depth - 1),
      core.y + (x * Math.sin(galaxy.roll) + y * Math.cos(galaxy.roll)) * near + (core.y - view.H / 2) * (galaxy.z / depth - 1),
    ];
  }

  /* ---------- one frame ---------- */
  function points(ready, buffer, count, view, more) {
    const p = ready();
    if (!p) return false;
    gl.useProgram(p);
    useBuffer(buffer, [4, 4]);
    gl.uniform2f(p.u.uWindow, view.W, view.H);
    gl.uniform1f(p.u.uRatio, view.ratio);
    gl.uniform1f(p.u.uTime, view.time);
    gl.uniform1f(p.u.uScale, view.scale);
    gl.uniform1f(p.u.uFocal, view.focal * view.zoom);
    gl.uniform1f(p.u.uOpen, view.open);
    gl.uniform4f(p.u.uQuiet, ...view.quiet);
    more?.(p.u);
    gl.drawArrays(gl.POINTS, 0, count);
    return true;
  }

  function line(p, view, from, to, width, light, both) {
    gl.uniform4f(p.u.uLine, ...from, ...to);
    gl.uniform1f(p.u.uWidth, Math.max(width * view.scale, 1.1 / view.ratio));
    gl.uniform1f(p.u.uLight, light);
    gl.uniform1f(p.u.uBoth, both ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  return {
    /* forget everything that is on its way, so the picture is clean when the page is left */
    calm() {
      flashes = [];
      shooting = [];
    },
    /* view: W, H and ratio of the window, time, open (0 home, 1 folder), dt and moving.
       between draws what is behind the planets' path but in front of the stars.
       Returns true when nothing is left to finish. */
    draw(view, between) {
      view.focal = Math.max(view.W, view.H) * 0.9;
      view.scale = Math.max(1, Math.min(view.H, view.W * 0.5625) / 950); // bigger stars on big screens
      core.x = view.W * 0.155; // the middle of the galaxy stays in the same part of the window whatever its shape is
      core.y = view.H * 0.115;
      events(view.dt, view.moving);

      view.zoom = 1 + 0.12 * view.open; // near stars rush past, the far galaxy hardly moves
      let done = points(armProgram, buffers.arms, arms.length / 8, view, (u) => {
        gl.uniform3f(u.uGalaxy, ((core.x - view.W / 2) / view.focal / view.zoom) * galaxy.z, ((core.y - view.H / 2) / view.focal / view.zoom) * galaxy.z, galaxy.z);
        gl.uniform4f(u.uTurn, Math.cos(galaxy.tilt), Math.sin(galaxy.tilt), Math.cos(galaxy.roll), Math.sin(galaxy.roll));
      });
      view.zoom = 1 + 0.6 * view.open;
      done = points(looseProgram, buffers.loose, loose.length / 8, view) && done;
      done = between() && done;
      if (orbit.on)
        done = points(trailProgram, buffers.trail, trail.length / 8, view, (u) => {
          gl.uniform4f(u.uPath, orbit.cx, orbit.cy, orbit.rx, orbit.ry);
          gl.uniform3f(u.uOrbit, orbit.ang, orbit.tilt, orbit.e);
        }) && done;

      const p = lineProgram();
      if (p && flashes.length + shooting.length) {
        gl.useProgram(p);
        useBuffer(buffers.square, [2]);
        gl.uniform2f(p.u.uWindow, view.W, view.H);
        const dim = 1 - 0.6 * view.open;
        for (const f of flashes) {
          view.zoom = 1 + 0.12 * view.open;
          const a = Math.sin(((clock - f.from) / f.life) * Math.PI), long = f.size * a * view.scale, [x, y] = onScreen(f.star, view);
          line(p, view, [x - long, y], [x + long, y], 0.8, a * dim, true);
          line(p, view, [x, y - long], [x, y + long], 0.8, a * dim, true);
        }
        for (const s of shooting) {
          const k = (clock - s.from) / s.life, gone = s.speed * (view.W / 1920 + 0.4) * (clock - s.from), long = s.length * view.scale;
          const x = s.x * view.W + s.dx * gone, y = s.y * view.H + s.dy * gone;
          const light = Math.sin(Math.min(k * 1.4, 1) * Math.PI * 0.5) * (1 - Math.max(0, (k - 0.7) / 0.3));
          line(p, view, [x - s.dx * long, y - s.dy * long], [x, y], 1.3, light * dim, false);
        }
      }
      return done && !!p && !flashes.length && !shooting.length;
    },
  };
};

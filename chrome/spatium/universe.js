/**
 * universe.js: the living background, drawn on one 2D canvas.
 *
 * What you see, from far to near:
 *   1. the galaxy core, which is also the light source for every planet
 *   2. two spiral arms made of dust and stars, slowly turning
 *   3. loose dust at many distances, drifting sideways
 *   4. now and then a star flash, a shooting star or a comet
 *   5. dust that shares the planets' own path (see orbit in shared.js)
 *
 * The camera never moves and nothing reacts to the mouse. All movement comes
 * from the clock value `t` (seconds), so a frame can be redrawn at any time.
 */
(function () {
  const TAU = Math.PI * 2;
  const orbit = SPATIUM.orbit;

  /* A random generator with a fixed seed: the sky looks the same every time you open a tab. */
  function seededRandom(seed) {
    let s = seed >>> 0 || 1;
    return () => {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return ((s >>> 0) % 1000003) / 1000003;
    };
  }
  const random = seededRandom(7);
  /* random number with a bell curve around 0, used to scatter dust around an arm */
  const gauss = () => {
    let u = 0,
      v = 0;
    while (!u) u = random();
    while (!v) v = random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  };
  const canvas = document.getElementById("space"),
    ctx = canvas.getContext("2d");
  /* window size, pixel ratio, focal length of the camera, and a size factor for big screens */
  let W,
    H,
    ratio,
    focal,
    px = 1;

  /* One soft dot, painted once. Copying a picture is far cheaper than making a gradient per star. */
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 64;
  {
    const g = sprite.getContext("2d"),
      gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.12, "rgba(255,255,255,.95)");
    gr.addColorStop(0.22, "rgba(255,255,255,.45)");
    gr.addColorStop(0.42, "rgba(255,255,255,.07)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  }
  /* a glowing dot at x,y with size s and opacity a */
  function dot(x, y, s, a) {
    if (a <= 0.01) return;
    ctx.globalAlpha = Math.min(a, 1);
    const d = s * 4;
    ctx.drawImage(sprite, x - d / 2, y - d / 2, d, d);
  }

  /* ---------- the things in space (made once) ---------- */
  /* The galaxy is a flat disc in its own plane, far away in the upper left. cx and cy are set in
     build() so the core sits in the same part of the window whatever its shape is. */
  const galaxy = { cx: -2100, cy: -1250, cz: 5200, tilt: 1.05, roll: -0.35 };
  const armDust = [],
    armStars = [],
    nearDust = [];
  {
    /* r = distance from the core, th = angle, y = height above the disc, b = brightness, s = size,
       g = glows, w = turning speed (the inner parts turn faster, as in a real galaxy).
       log(r) * 2.2 is what bends the arms into a spiral. */
    const ph = random() * TAU;
    for (let i = 0; i < 7000; i++) {
      const t = Math.pow(random(), 0.7),
        r = 200 + t * 5200,
        arm = i % 2,
        onArm = i < 5600;
      const th = onArm
        ? ph + arm * Math.PI + Math.log(r / 200) * 2.2 + gauss() * (0.18 + t * 0.08)
        : random() * TAU;
      armDust.push({
        r,
        th,
        y: gauss() * 120 * (1 - t * 0.6),
        b: (onArm ? 0.55 : 0.18) + random() * 0.4,
        s: 0.7 + random() * 1.3,
        g: onArm && random() < 0.16,
        w: 0.012 * Math.pow(1400 / (r + 600), 1.1),
      });
    }
    for (let i = 0; i < 1100; i++) {
      const t = Math.pow(random(), 0.8),
        r = 300 + t * 5000,
        arm = i % 2;
      armStars.push({
        r,
        th: ph + arm * Math.PI + Math.log(r / 200) * 2.2 + gauss() * 0.4,
        y: gauss() * 60,
        size: 0.9 + Math.pow(random(), 2) * 3,
        tw: random() * TAU,
        sp: TAU / (2.5 + random() * 6),
        w: 0.012 * Math.pow(1400 / (r + 600), 1.1),
      });
    }
    // free-floating glowing dust around the camera, true depth
    for (let i = 0; i < 1400; i++)
      nearDust.push({
        x: (random() * 2 - 1) * 3600,
        y: (random() * 2 - 1) * 2200,
        z: 250 + Math.pow(random(), 0.8) * 5200,
        s: 0.5 + Math.pow(random(), 3) * 2.4,
        b: 0.15 + random() * 0.55,
        tw: random() * TAU,
        sp: TAU / (3 + random() * 6),
        v: 4 + random() * 9,
      });
  }
  const orbitDust = [];
  for (let i = 0; i < 520; i++)
    orbitDust.push({
      a: random() * TAU,
      m: 1 + gauss() * 0.045,
      y: gauss() * 7,
      s: 0.5 + random() * random() * 1.5,
      b: 0.12 + random() * 0.4,
      w: 0.8 + random() * 0.5,
      tw: random() * TAU,
    });
  let vignette; // darker corners, painted once per window size

  /* runs at the start and every time the window changes size */
  function build() {
    ratio = Math.min(devicePixelRatio || 1, 1.5);
    W = innerWidth;
    H = innerHeight;
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    px = Math.max(1, Math.min(H, W * 0.5625) / 950);
    focal = Math.max(W, H) * 0.9;
    galaxy.cx = ((-0.345 * W) / focal) * galaxy.cz;
    galaxy.cy = ((-0.385 * H) / focal) * galaxy.cz;
    vignette = document.createElement("canvas");
    vignette.width = W;
    vignette.height = H;
    {
      const v = vignette.getContext("2d"),
        g = v.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.hypot(W, H) * 0.6);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,.6)");
      v.fillStyle = g;
      v.fillRect(0, 0, W, H);
    }
  }
  build();
  addEventListener("resize", build);

  /* 3D point to screen: [x, y, scale, distance]. The camera sits at 0,0,0 and looks along +z. */
  function project(x, y, z) {
    if (z < 60) return null;
    const f = focal / z;
    return [W / 2 + x * f, H / 2 + y * f, f, z];
  }
  /* A point on the galaxy disc to screen: turn it around the core, tilt the disc, then project. */
  const gct = Math.cos(galaxy.tilt),
    gst = Math.sin(galaxy.tilt),
    gcr = Math.cos(galaxy.roll),
    gsr = Math.sin(galaxy.roll);
  function projectGalaxy(r, a, y) {
    let x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    let y1 = y * gct - z * gst,
      z1 = y * gst + z * gct;
    const x2 = x * gcr - y1 * gsr,
      y2 = x * gsr + y1 * gcr;
    return project(galaxy.cx + x2, galaxy.cy + y2, galaxy.cz + z1);
  }

  /* ---------- events: flashes, shooting stars, comets ---------- */
  const flashes = [],
    shooters = [];
  let nextFlash = 0,
    nextShoot = 62,
    nextComet = 72,
    comet = null;
  const brightStars = [];
  /* starts a new event when its time has come */
  function events(t) {
    if (t > nextFlash && brightStars.length) {
      const s = brightStars[Math.floor(random() * brightStars.length)];
      flashes.push({ x: s[0], y: s[1], t0: t, life: 1.4, size: (14 + random() * 22) * px });
      nextFlash = t + 1.6 + random() * 3.5;
    }
    if (t > nextComet) {
      const d = random() < 0.5 ? 1 : -1;
      comet = {
        x: d > 0 ? -0.15 * W : 1.15 * W,
        y: H * (0.06 + random() * 0.3),
        dx: d,
        dy: 0.12 + random() * 0.16,
        v: W / 26,
        t0: t,
        life: 34,
        len: (150 + random() * 90) * px,
      };
      nextComet = t + 70 + random() * 80;
    }
    if (t > nextShoot) {
      const a = 0.25 + random() * 0.35 + (random() < 0.5 ? 0 : Math.PI - 0.6);
      shooters.push({
        x: random() * W * 0.8,
        y: random() * H * 0.45,
        dx: Math.cos(a),
        dy: Math.abs(Math.sin(a)),
        v: (700 + random() * 600) * (W / 1920 + 0.4),
        t0: t,
        life: 0.9 + random() * 0.6,
        len: (120 + random() * 150) * px,
      });
      if (random() < 0.2) nextShoot = t + 0.4;
      else nextShoot = t + 3.5 + random() * 6;
    }
  }
  function drawEvents(t) {
    /* k runs from 0 to 1 over the life of an event; at 1 it is removed */
    // a slow comet: small head and two thin tails, both pointing away from the galaxy core
    if (comet) {
      const c = comet,
        k = (t - c.t0) / c.life;
      if (k > 1) comet = null;
      else {
        const x = c.x + c.dx * c.v * (t - c.t0),
          y = c.y + c.dy * c.v * (t - c.t0),
          a = Math.sin(Math.min(1, k) * Math.PI),
          an = Math.atan2(y - SPATIUM.core.y, x - SPATIUM.core.x);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(an);
        for (const [len, w, al, bend] of [
          [c.len, c.len * 0.035, 0.22, 0.03],
          [c.len * 1.35, c.len * 0.012, 0.36, 0],
        ]) {
          const g = ctx.createLinearGradient(0, 0, len, 0);
          g.addColorStop(0, `rgba(255,255,255,${al * a})`);
          g.addColorStop(1, "rgba(255,255,255,0)");
          ctx.globalAlpha = 1;
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(0, -1.2 * px);
          ctx.quadraticCurveTo(len * 0.5, -w * 0.4 + len * bend, len, -w + len * bend * 2);
          ctx.lineTo(len, w + len * bend * 2);
          ctx.quadraticCurveTo(len * 0.5, w * 0.4 + len * bend, 0, 1.2 * px);
          ctx.fill();
        }
        ctx.restore();
        dot(x, y, 3.4 * px, a * 0.9);
        dot(x, y, 9 * px, a * 0.28);
      }
    }
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i],
        k = (t - f.t0) / f.life;
      if (k > 1) {
        flashes.splice(i, 1);
        continue;
      }
      const a = Math.sin(k * Math.PI),
        Lh = f.size * a;
      ctx.lineWidth = 1;
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
      ]) {
        const g = ctx.createLinearGradient(f.x - dx * Lh, f.y - dy * Lh, f.x + dx * Lh, f.y + dy * Lh);
        g.addColorStop(0, "rgba(255,255,255,0)");
        g.addColorStop(0.5, "rgba(255,255,255,1)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.globalAlpha = 0.75 * a;
        ctx.strokeStyle = g;
        ctx.beginPath();
        ctx.moveTo(f.x - dx * Lh, f.y - dy * Lh);
        ctx.lineTo(f.x + dx * Lh, f.y + dy * Lh);
        ctx.stroke();
      }
      dot(f.x, f.y, (2 + 3 * a) * px, a);
    }
    for (let i = shooters.length - 1; i >= 0; i--) {
      const s = shooters[i],
        k = (t - s.t0) / s.life;
      if (k < 0) continue;
      if (k > 1) {
        shooters.splice(i, 1);
        continue;
      }
      const d = s.v * (t - s.t0),
        hx = s.x + s.dx * d,
        hy = s.y + s.dy * d,
        a = Math.sin(Math.min(k * 1.4, 1) * Math.PI * 0.5) * (1 - Math.max(0, (k - 0.7) / 0.3));
      const g = ctx.createLinearGradient(hx, hy, hx - s.dx * s.len, hy - s.dy * s.len);
      g.addColorStop(0, "rgba(255,255,255,.95)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.globalAlpha = a;
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.6 * px;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx - s.dx * s.len, hy - s.dy * s.len);
      ctx.stroke();
      dot(hx, hy, 2.4 * px, a);
    }
  }

  /* ---------- one frame ---------- */
  function draw(t) {
    events(t);
    brightStars.length = 0;
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    // the galaxy core: a small bright point with a tight glow, and no haze around it
    {
      const c = project(galaxy.cx, galaxy.cy, galaxy.cz);
      if (c) {
        SPATIUM.core.x = c[0];
        SPATIUM.core.y = c[1];
        const br = 1 + 0.02 * Math.sin((t * TAU) / 9);
        ctx.save();
        ctx.translate(c[0], c[1]);
        ctx.rotate(galaxy.roll + 0.1);
        ctx.globalCompositeOperation = "lighter";
        for (const [rr, sq, a] of [
          [focal * 0.05, 0.7, 0.4],
          [focal * 0.014, 1, 0.95],
        ]) {
          ctx.save();
          ctx.scale(1, sq);
          const R0 = rr * br,
            g = ctx.createRadialGradient(0, 0, 0, 0, 0, R0);
          g.addColorStop(0, `rgba(255,255,255,${a})`);
          g.addColorStop(0.2, `rgba(255,255,255,${a * 0.5})`);
          g.addColorStop(0.5, `rgba(255,255,255,${a * 0.13})`);
          g.addColorStop(1, "rgba(255,255,255,0)");
          ctx.globalAlpha = 1;
          ctx.fillStyle = g;
          ctx.fillRect(-R0, -R0, R0 * 2, R0 * 2);
          ctx.restore();
        }
        ctx.restore();
      }
    }
    // spiral arms, turning
    ctx.fillStyle = "#fff";
    for (const p of armDust) {
      const q = projectGalaxy(p.r, p.th + t * p.w, p.y);
      if (!q) continue;
      const [x, y, f] = q;
      if (x < -10 || x > W + 10 || y < -10 || y > H + 10) continue;
      const al = p.b * Math.min(1, f * 3.2) * (1 - p.r / 6500);
      if (p.g) dot(x, y, p.s * px * 1.3, al * 0.5);
      else {
        ctx.globalAlpha = al;
        const s = p.s * px;
        ctx.fillRect(x, y, s, s);
      }
    }
    for (const s of armStars) {
      const q = projectGalaxy(s.r, s.th + t * s.w, s.y);
      if (!q) continue;
      const [x, y] = q;
      if (x < -10 || x > W + 10 || y < -10 || y > H + 10) continue;
      const tw = Math.sin(t * s.sp * 1.6 + s.tw),
        al = 0.6 + 0.26 * tw * Math.abs(tw);
      dot(x, y, s.size * 0.75 * px * (1 + 0.1 * tw), al);
      if (s.size > 2.4) brightStars.push([x, y]);
    }
    // floating dust with real depth (far first)
    for (const s of nearDust) {
      const q = project(((s.x + t * s.v + 3600) % 7200) - 3600, s.y + Math.sin(t * 0.05 + s.tw) * 30, s.z);
      if (!q) continue;
      const [x, y, f] = q;
      if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
      dot(
        x,
        y,
        s.s * Math.min(2.4, f * 2.2) * px,
        s.b * (0.75 + 0.25 * Math.sin(t * s.sp + s.tw)) * Math.min(1, f * 3),
      );
    }
    drawEvents(t);
    // dust on the planets' own path; it dims while a folder is open
    if (orbit.on) {
      ctx.fillStyle = "#fff";
      const lit = 1 - 0.75 * document.body.classList.contains("open");
      for (const g of orbitDust) {
        const [x, y, k] = SPATIUM.onOrbit(g.a + orbit.ang * g.w, g.m),
          s = g.s * k * px,
          near = Math.min(1, k * k * 0.62);
        ctx.globalAlpha = g.b * near * lit * (0.75 + 0.25 * Math.sin(t * 1.3 + g.tw));
        ctx.fillRect(x, y + g.y * k, s, s);
      }
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(vignette, 0, 0);
  }
  /* "Reduce motion" in the system settings gives one still picture. Otherwise about 30 frames a second. */
  if (SPATIUM.reducedMotion) {
    draw(60);
    addEventListener("resize", () => draw(60));
  } else {
    let last = 0;
    (function loop(ms) {
      requestAnimationFrame(loop);
      if (ms - last < 33) return;
      last = ms;
      draw(ms / 1000 + 60);
    })(0);
  }
})();

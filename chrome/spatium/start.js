/**
 * start.js: turns the folders in config.js into planets and handles everything you can click.
 *
 * Each planet is two things in the same spot: a normal HTML button (name, click, keyboard, screen
 * readers) and a world that planets.js draws. place() moves both together.
 *
 *   home view     the folders circle the clock
 *   folder view   one large planet, with its groups and links as moons
 */
(function () {
  const TAU = Math.PI * 2;
  const { settings, folders, orbit, reducedMotion } = SPATIUM;
  const $ = (id) => document.getElementById(id);
  const home = $("orbit"), ui = $("ui"), view = $("folder"), moonBox = $("moons"), linkRow = $("links"), back = $("back");
  const screenScale = () => Math.max(1, innerHeight / 1000); // larger planets on very tall screens

  /* ---------- texts and search from config.js ---------- */
  document.title = settings.title;
  back.textContent = "‹  " + settings.backText.toUpperCase();
  const form = $("search");
  form.action = settings.searchUrl;
  form.q.placeholder = settings.searchText;
  for (const [name, value] of Object.entries(settings.searchOptions || {})) {
    form.append(Object.assign(document.createElement("input"), { type: "hidden", name, value }));
  }

  /* ---------- making a planet ---------- */
  const KINDS = ["storm", "calm", "living", "ice", "volcanic", "cloud", "desert", "moon", "darkmoon"]; // the order is the TYPE number in planets.js
  const MOON_KINDS = [7, 3, 6, 8, 5, 4];

  /* The same name always gives the same number, so a planet looks the same every time. */
  function hash(text) {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return h >>> 0;
  }

  function makePlanet(name, isMoon, look = {}) {
    const h = hash(name);
    const chosen = KINDS.indexOf(look.kind);
    const type = isMoon ? MOON_KINDS[h % MOON_KINDS.length] : chosen >= 0 ? chosen : h % KINDS.length;
    const axis = look.tilt ?? (((h >>> 8) % 100) / 100 - 0.5) * 0.7;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "planet";
    button.setAttribute("aria-label", name);
    if (look.ring) {
      button.classList.add("ringed");
      button.style.setProperty("--tilt", -axis + "rad"); // so the ring can be clicked too
    }
    const ball = Object.assign(document.createElement("i"), { className: "ball" }); // only seen without WebGL
    const label = Object.assign(document.createElement("span"), { className: "label", textContent: name.toUpperCase() });
    button.append(ball, label);
    return {
      button, label,
      size: look.size || 84,
      world: {
        type, axis, ring: !!look.ring,
        seed: h % 997,
        spin0: ((h >>> 4) % 628) / 100, // where its turn starts
        rate: TAU / (90 + ((h >>> 12) % 80)), // one turn takes 90 to 170 seconds
        a: 1, hot: 0,
      },
    };
  }

  /* Puts the button and its world at x,y with size s. light = brightness, z = what is in front. */
  function place(planet, x, y, s, light, z) {
    const { button, world } = planet;
    button.style.width = button.style.height = s.toFixed(1) + "px";
    button.style.transform = `translate(${(x - s / 2).toFixed(1)}px,${(y - s / 2).toFixed(1)}px)`;
    button.style.zIndex = z;
    Object.assign(world, { x, y, r: s / 2, lit: light, z, spin: world.spin0 + time * world.rate });
    const selected = button.matches(":hover,:focus-visible,.on") ? 1 : 0;
    world.hot = reducedMotion ? selected : world.hot + (selected - world.hot) * 0.2; // the outline fades in
  }

  /* ---------- home view ---------- */
  const stage = SPATIUM.planetStage();
  if (!stage) document.body.classList.add("nogl");
  let time = 0, paused = false, last = performance.now();
  const born = last;

  const planets = folders.map((folder, i) => {
    const planet = makePlanet(folder.name, false, folder.planet);
    planet.button.style.animationDelay = 0.9 + i * 0.08 + "s";
    planet.button.addEventListener("click", () => openFolder(i));
    home.append(planet.button);
    return planet;
  });

  /* small moons that only decorate; they make a planet look like a place and not a button */
  const satellites = folders.flatMap((folder, i) =>
    (folder.planet?.satellites || []).map((s, n) => ({
      ...s, planet: planets[i], start: i * 2.1 + n * 2.6,
      world: { type: n % 2 ? 8 : 7, ring: false, axis: 0.1, seed: 200 + i * 37 + n, hot: 0 },
    })));

  /* the planets wait while you point at one, so it doesn't slide away from the mouse */
  const hold = (box, set) => {
    box.addEventListener("mouseover", (e) => { if (e.target.closest(".planet")) set(true); });
    box.addEventListener("mouseout", (e) => { if (e.target.closest(".planet")) set(false); });
  };
  hold(home, (on) => (paused = on));
  home.addEventListener("focusin", () => (paused = true));
  home.addEventListener("focusout", () => (paused = false));

  /**
   * Finds a path that fits this window.
   *
   * It starts with the best-looking path. If any planet or name would touch the clock, the date, the
   * search bar, its neighbour or the edge at any of 60 points of the turn, it tries again with a taller
   * or wider path, and then with smaller planets. The first path without a collision wins; in a very
   * narrow window the one with the fewest wins. This only runs when the window changes size.
   */
  let fit = { key: "", scale: 1 }, halfNames = [];
  function layout() {
    const W = innerWidth, H = innerHeight, key = [W, H, ui.offsetTop, ui.offsetHeight].join();
    if (key === fit.key) return fit.scale;
    const e = orbit.e;
    const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; // boxes are [left, top, right, bottom]
    const blocks = ["clock", "date", "searchbox"].map((id) => {
      const el = $(id), w = id === "searchbox" ? el.offsetWidth : Math.min(el.scrollWidth, el.offsetWidth), y = ui.offsetTop + el.offsetTop;
      return [W / 2 - w / 2 - 8, y - 4, W / 2 + w / 2 + 8, y + el.offsetHeight + 6];
    });
    const labels = planets.map((p) => [p.label.offsetWidth / 2, p.label.offsetHeight, p.world.ring]);
    halfNames = labels.map((l) => l[0]);

    // the best-looking path: k = planet scale, rx = half the width, then the top and bottom of the path
    const k0 = Math.min(screenScale(), W / 1000, Math.sqrt(W * H) / 1250);
    const middle = ui.offsetTop + ui.offsetHeight / 2, halfUi = ui.offsetHeight / 2;
    const rx0 = Math.min(W * 0.405, 1000 * screenScale());
    const half = Math.min(rx0 * 0.8, blocks[2][2] - W / 2 + 22 * k0);
    const room = 1 / Math.sqrt(1 - (half / rx0) ** 2); // an oval is lower at the sides, so it must be taller to clear the search bar
    const top0 = Math.max(48 * k0, middle - Math.max((halfUi + 82 * k0) * room, H * 0.2));
    const bottom0 = Math.min(H - 125 * k0, middle + Math.max((halfUi + 110 * k0) * room, H * 0.3));

    let best = null;
    const works = (k, rx, top, bottom) => {
      const ry = (bottom - top) / (1 / (1 + e) + 1 / (1 - e));
      const path = { cx: W / 2, cy: bottom - ry / (1 - e), rx: rx * Math.sqrt(1 - e * e), ry };
      Object.assign(orbit, path);
      const limit = best ? best.bad : Infinity;
      let bad = 0;
      for (let step = 0; step < 60 && bad < limit; step++) {
        let before = null;
        for (let i = 0; i <= planets.length; i++) { // <= so the last one is compared with the first
          const n = i % planets.length;
          const [x, y, near] = SPATIUM.onOrbit((step / 60) * TAU + (i * TAU) / planets.length);
          const r = planets[n].size * k * 0.36 * near, [lw, lh, ring] = labels[n], top = y + r + (ring ? 24 : 14);
          const ball = [x - r, y - r, x + r, y + r], name = [x - lw, top, x + lw, top + lh];
          const side = ring ? r * 2.1 : Math.max(r, lw * 0.8);
          if (x - side < 4 || x + side > W - 4 || name[3] > H - 4 || ball[1] < 4) bad++;
          for (const b of blocks) if (overlap(ball, b) || overlap(name, b)) bad++;
          if (before && planets.length > 1 && (overlap(name, before[1]) || overlap(name, before[0]) || overlap(ball, before[1]))) bad++;
          before = [ball, name];
        }
      }
      if (!best || bad < best.bad) best = { bad, k, path };
      return !bad;
    };
    search: for (const small of [1, 0.9, 0.8, 0.7, 0.6])
      for (const wide of [1, 1.06, 0.94, 0.86, 0.8])
        for (const up of [0, 0.25, 0.5, 0.75, 1])
          for (const down of [0, 0.2, 0.4, 0.7, 1]) {
            const k = k0 * small, highest = 30 * k + 4, lowest = H - 105 * k;
            if (works(k, rx0 * wide, top0 + (highest - top0) * up, bottom0 + (lowest - bottom0) * down)) break search;
          }
    Object.assign(orbit, best.path, { on: true });
    fit = { key, scale: best.k };
    return fit.scale;
  }

  function drawHome(now) {
    const k = layout();
    planets.forEach((planet, i) => {
      const angle = orbit.ang + (i * TAU) / planets.length;
      const depth = (Math.sin(angle) + 1) / 2; // 0 at the back, 1 at the front
      const [x, y, near] = SPATIUM.onOrbit(angle);
      planet.world.a = reducedMotion ? 1 : Math.min(1, Math.max(0, (now - born) / 1000 - 0.9 - i * 0.08)); // they appear one by one
      place(planet, x, y, planet.size * k * 0.72 * near, 0.6 + 0.5 * depth, 2 + Math.round(depth * 100) * 2);
      const w = halfNames[i] + 4;
      planet.label.style.opacity = (0.55 + 0.45 * depth).toFixed(2);
      planet.label.style.marginLeft = (Math.max(0, w - x) - Math.max(0, x + w - innerWidth)).toFixed(1) + "px"; // names stay inside the window
    });
    for (const s of satellites) {
      const p = s.planet.world, angle = s.start + (time * TAU) / s.seconds, d = p.r * s.distance;
      Object.assign(s.world, {
        x: p.x + Math.cos(angle) * d,
        y: p.y - Math.cos(angle) * d * p.axis + Math.sin(angle) * d * 0.3,
        r: Math.max(1.6, p.r * s.size * (1 + 0.12 * Math.sin(angle))),
        z: p.z + (Math.sin(angle) > 0 ? 1 : -1), // in front of its planet, then behind it
        lit: p.lit, a: p.a, spin: angle,
      });
    }
    return drawWorlds(home, [...planets, ...satellites]);
  }

  /* far worlds first, so near ones cover them; false means some are still compiling */
  function drawWorlds(box, list) {
    return stage?.draw(box, list.map((o) => o.world).sort((a, b) => a.z - b.z), time);
  }

  /* ---------- folder view ---------- */
  let open = false, big = null, moons = [], moonAngle = 0, moonsPaused = false, closing = 0;
  hold(moonBox, (on) => (moonsPaused = on));

  function openFolder(i) {
    const folder = folders[i];
    clearTimeout(closing);
    emptyFolder();
    open = true;
    moonsPaused = false;
    moonAngle = 0.5;
    document.body.classList.add("open");
    view.setAttribute("aria-hidden", "false");
    $("foldername").textContent = folder.name.toUpperCase();

    big = makePlanet(folder.name, false, folder.planet);
    big.world.spin0 = planets[i].world.spin0;
    big.button.tabIndex = -1;
    big.button.style.pointerEvents = "none";
    big.button.setAttribute("aria-hidden", "true");
    big.label.remove();
    moonBox.append(big.button);

    const items = [...(folder.groups || []), ...(folder.links || [])];
    moons = items.map((item, n) => {
      const moon = makePlanet(item.name, true);
      moon.isLink = !!item.url;
      moon.button.style.animation = `pop .7s ${n * 0.06}s ease both`;
      moon.button.addEventListener("click", () => {
        const only = item.url || (item.links.length === 1 && item.links[0].url);
        if (only) { location.href = only; return; }
        moons.forEach((m) => m.button.classList.toggle("on", m === moon));
        showLinks(item.links);
      });
      moonBox.append(moon.button);
      return moon;
    });
    setTimeout(() => { if (open) back.focus({ preventScroll: true }); }, 50);
  }

  function showLinks(links) {
    linkRow.replaceChildren(...links.map((link, n) => {
      const a = Object.assign(document.createElement("a"), { href: link.url, textContent: link.name });
      a.style.animationDelay = n * 0.04 + "s";
      return a;
    }));
  }

  function emptyFolder() {
    moonBox.replaceChildren();
    linkRow.replaceChildren();
    moons = [];
    big = null;
  }

  function closeFolder() {
    if (!open) return;
    open = paused = false;
    planets.forEach((p) => (p.world.seen = 0)); // fade in again
    document.body.classList.remove("open");
    view.setAttribute("aria-hidden", "true");
    back.blur();
    closing = setTimeout(emptyFolder, 600); // after the fade out in style.css
  }
  back.addEventListener("click", closeFolder);
  view.querySelector(".shade").addEventListener("click", closeFolder);
  moonBox.addEventListener("click", (e) => { if (e.target === moonBox) closeFolder(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") closeFolder(); });

  function drawFolder() {
    const cx = innerWidth / 2, cy = innerHeight * 0.52, n = moons.length;
    const size = Math.min(innerHeight * (big.world.ring ? 0.25 : 0.33), innerWidth * 0.26);
    const rx = Math.min(innerWidth * 0.38, Math.max(size * 1.75, (190 + n * 62) * screenScale())), ry = innerHeight * 0.2;
    place(big, cx, cy, size, 1.05, 50);
    moons.forEach((moon, i) => {
      const angle = moonAngle + (i * TAU) / n, up = Math.sin(angle), depth = (up + 1) / 2;
      place(moon, cx + Math.cos(angle) * rx, cy + up * ry, (moon.isLink ? 46 : 56) * screenScale() * (0.6 + 0.5 * depth), 0.6 + 0.5 * depth,
        depth > 0.5 ? 60 + Math.round(depth * 10) : Math.round(depth * 40) + 1); // the large planet is at 50
      moon.button.classList.toggle("up", up < 0); // names of the moons at the back go above them
    });
    return drawWorlds(moonBox, [big, ...moons]);
  }

  /* ---------- the loop ---------- */
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!reducedMotion) {
      time += dt;
      if (!paused) orbit.ang += (dt * TAU) / 200; // once around the clock in 200 seconds
      if (!moonsPaused) moonAngle += (dt * TAU) / 90;
    }
    return open ? drawFolder() : drawHome(now);
  }

  if (reducedMotion) {
    // nothing moves, so only draw when something changed (or while planets are still compiling)
    let waiting = 0;
    const ask = () => { waiting = waiting || requestAnimationFrame(still); };
    const still = () => { waiting = 0; if (frame(performance.now()) === false) ask(); };
    ask();
    for (const type of ["resize", "mouseover", "mouseout", "focusin", "focusout", "click", "keydown"]) addEventListener(type, ask);
  } else {
    let drawn = 0;
    (function loop(now) {
      requestAnimationFrame(loop);
      if (now - drawn < 30) return; // about 30 frames a second is enough and saves power
      drawn = now;
      frame(now);
    })(performance.now());
  }
})();

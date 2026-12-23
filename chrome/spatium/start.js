/**
 * start.js: turns the folders in config.js into planets and handles everything you can click.
 *
 * Each planet is two things in the same spot: a normal HTML button (click, keyboard, screen readers)
 * and a world that planets.js draws. place() moves both together.
 *
 *   home view     the folders circle the clock
 *   folder view   one large planet, with its groups and links as moons
 *
 * The last part decides when things move: never while you are somewhere else, and not at all
 * when motion is turned off with the settings wheel.
 */
(function () {
  const TAU = Math.PI * 2;
  const { settings, folders, orbit, choices } = SPATIUM;
  const $ = (id) => document.getElementById(id);
  const home = $("orbit"), ui = $("ui"), folderView = $("folder"), moonBox = $("moons"), linkRow = $("links"), back = $("back");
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
      name: { element: label, x: 0, y: 0, a: 0, shown: 1 },
      at: { x: -9999, y: 0, s: 0, z: 0 }, // where the button is now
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

  /* Puts the world at x,y with size s. light = brightness, z = what is in front.
     The button on top of it can't be seen, so it only follows when it is a whole pixel behind.
     That keeps the browser from working out the page again in every frame. */
  function place(planet, x, y, s, light, z) {
    const { button, world, at } = planet;
    if (Math.abs(at.x - x) + Math.abs(at.y - y) + Math.abs(at.s - s) > 1 || at.z !== z || view.settling) {
      Object.assign(at, { x, y, s, z });
      button.style.width = button.style.height = s.toFixed(1) + "px";
      button.style.transform = `translate(${(x - s / 2).toFixed(1)}px,${(y - s / 2).toFixed(1)}px)`;
      button.style.zIndex = z;
    }
    Object.assign(world, { x, y, r: s / 2, lit: light, z, spin: world.spin0 + view.time * world.rate });
    const selected = button.matches(":hover,:focus-visible,.on") ? 1 : 0;
    world.hot = glide(world.hot, selected, 0.06); // the outline fades in
  }

  /* Puts the name under its planet, or above it. */
  function placeName(planet, strength, above = false) {
    const { world, label, name } = planet;
    if (name.above === undefined) name.above = above;
    // a name that changes sides fades out first and comes back on the other side
    name.shown = glide(name.shown, name.above === above ? 1 : 0, 0.08);
    if (name.above !== above && name.shown < 0.02) name.above = above;
    const gap = world.ring ? 24 : 14, half = label.offsetHeight / 2, wide = label.offsetWidth / 2 + 4;
    name.x = Math.max(wide, Math.min(innerWidth - wide, world.x)); // names stay inside the window
    name.y = world.y + (name.above ? -1 : 1) * (world.r + gap + half);
    name.a = strength * name.shown * world.a * (world.seen || 0);
    if (!stage) label.style.opacity = strength;
  }

  /* Moves a value smoothly towards its goal, at the same pace at 30 and at 240 frames a second. */
  function glide(value, goal, seconds) {
    const next = goal + (value - goal) * Math.exp(-view.dt / seconds);
    if (Math.abs(next - goal) < 0.004) return goal;
    view.gliding = true;
    return next;
  }

  /* ---------- home view ---------- */
  /* what every part needs to know about this frame */
  const view = { W: 0, H: 0, ratio: 1, key: "", quiet: [0, 0, 1, 1], time: 60, dt: 0, open: 0, moving: true, gliding: false, settling: true };
  let paused = false, speed = 1, age = 0; // speed: 1 = the planets travel, 0 = they wait
  let sky = null, stage = null;
  if (SPATIUM.gl) {
    sky = SPATIUM.universe();
    stage = SPATIUM.planetStage();
  } else document.body.classList.add("nogl");

  const planets = folders.map((folder, i) => {
    const planet = makePlanet(folder.name, false, folder.planet);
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
  hold(home, (on) => { paused = on; wake(); });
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
  let fit = { key: "", scale: 1 };
  function layout() {
    const W = innerWidth, H = innerHeight, key = [W, H, ui.offsetTop, ui.offsetHeight].join();
    if (key === fit.key) return fit.scale;
    const e = orbit.e;
    const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; // boxes are [left, top, right, bottom]
    const blocks = ["clock", "date", "searchbox"].map((id) => {
      const el = $(id), w = id === "searchbox" ? el.offsetWidth : Math.min(el.scrollWidth, el.offsetWidth), y = ui.offsetTop + el.offsetTop;
      return [W / 2 - w / 2 - 8, y - 4, W / 2 + w / 2 + 8, y + el.offsetHeight + 6];
    });
    const gear = $("wheel");
    blocks.push([gear.offsetLeft - 4, gear.offsetTop - 4, W, H]);
    const labels = planets.map((p) => [p.label.offsetWidth / 2, p.label.offsetHeight, p.world.ring]);
    const [x1, y1, x2, y2] = blocks[1]; // the date: the sky keeps dark behind it
    view.quiet = [W / 2, (y1 + y2) / 2, (x2 - x1) / 2 + 14, (y2 - y1) / 2 + 8];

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

  /* Where everything in the home view is now. Fills the lists of what to draw. */
  function placeHome(worlds, names) {
    const k = layout(), here = 1 - view.open;
    planets.forEach((planet, i) => {
      const angle = orbit.ang + (i * TAU) / planets.length;
      const depth = (Math.sin(angle) + 1) / 2; // 0 at the back, 1 at the front
      const [x, y, near] = SPATIUM.onOrbit(angle);
      const arrived = choices.motion ? Math.min(1, Math.max(0, age * 1.6 - 0.5 - i * 0.1)) : 1; // they appear one by one
      if (arrived < 1) view.gliding = true;
      planet.world.a = here * arrived;
      place(planet, x, y, planet.size * k * 0.72 * near, 0.6 + 0.5 * depth, 2 + Math.round(depth * 100) * 2);
      placeName(planet, 0.55 + 0.45 * depth);
      worlds.push(planet.world);
      names.push(planet.name);
    });
    for (const s of satellites) {
      const p = s.planet.world, angle = s.start + (view.time * TAU) / s.seconds, d = p.r * s.distance;
      Object.assign(s.world, {
        x: p.x + Math.cos(angle) * d,
        y: p.y - Math.cos(angle) * d * p.axis + Math.sin(angle) * d * 0.3,
        r: Math.max(1.6, p.r * s.size * (1 + 0.12 * Math.sin(angle))),
        z: p.z + (Math.sin(angle) > 0 ? 1 : -1), // in front of its planet, then behind it
        lit: p.lit, a: p.a, spin: angle,
      });
      worlds.push(s.world);
    }
  }

  /* ---------- folder view ---------- */
  let open = false, big = null, moons = [], moonAngle = 0, moonsPaused = false, moonSpeed = 1, closing = 0;
  hold(moonBox, (on) => { moonsPaused = on; wake(); });

  function openFolder(i) {
    const folder = folders[i];
    clearTimeout(closing);
    emptyFolder();
    open = true;
    moonsPaused = false;
    moonAngle = 0.5;
    document.body.classList.add("open");
    folderView.setAttribute("aria-hidden", "false");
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
      moon.button.addEventListener("click", () => {
        const only = item.url || (item.links.length === 1 && item.links[0].url);
        if (only) { location.href = only; return; }
        moons.forEach((m) => m.button.classList.toggle("on", m === moon));
        wake();
        showLinks(item.links);
      });
      moonBox.append(moon.button);
      return moon;
    });
    setTimeout(() => { if (open) back.focus({ preventScroll: true }); }, 50);
    wake();
  }

  function showLinks(links) {
    linkRow.replaceChildren(...links.map((link, n) => {
      const a = Object.assign(document.createElement("a"), { href: link.url, textContent: link.name });
      a.style.animationDelay = n * 0.04 + "s";
      return a;
    }));
  }

  function emptyFolder() {
    stage?.forget([big, ...moons].filter(Boolean));
    moonBox.replaceChildren();
    linkRow.replaceChildren();
    moons = [];
    big = null;
  }

  function closeFolder() {
    if (!open) return;
    open = paused = false;
    document.body.classList.remove("open");
    folderView.setAttribute("aria-hidden", "true");
    back.blur();
    closing = setTimeout(emptyFolder, 900); // after it has faded out
    wake();
  }
  back.addEventListener("click", closeFolder);
  folderView.querySelector(".shade").addEventListener("click", closeFolder);
  moonBox.addEventListener("click", (e) => { if (e.target === moonBox) closeFolder(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") closeFolder(); });

  /* Where everything in the open folder is now. */
  function placeFolder(worlds, names) {
    const cx = innerWidth / 2, cy = innerHeight * 0.52, n = moons.length;
    const size = Math.min(innerHeight * (big.world.ring ? 0.25 : 0.33), innerWidth * 0.26);
    const rx = Math.min(innerWidth * 0.38, Math.max(size * 1.75, (190 + n * 62) * screenScale())), ry = innerHeight * 0.2;
    big.world.a = view.open;
    place(big, cx, cy, size, 1.05, 50);
    worlds.push(big.world);
    moons.forEach((moon, i) => {
      const angle = moonAngle + (i * TAU) / n, up = Math.sin(angle), depth = (up + 1) / 2;
      moon.world.a = view.open;
      place(moon, cx + Math.cos(angle) * rx, cy + up * ry, (moon.isLink ? 46 : 56) * screenScale() * (0.6 + 0.5 * depth), 0.6 + 0.5 * depth,
        depth > 0.5 ? 60 + Math.round(depth * 10) : Math.round(depth * 40) + 1); // the large planet is at 50
      placeName(moon, 0.7 + 0.3 * depth, up < 0); // names of the moons at the back go above them
      worlds.push(moon.world);
      names.push(moon.name);
    });
  }

  /* ---------- one frame ---------- */
  function draw(moving) {
    const { gl } = SPATIUM;
    view.moving = moving;
    view.gliding = false;
    const ratio = Math.min(devicePixelRatio || 1, 2), key = [innerWidth, innerHeight, ratio].join();
    view.settling = !moving || key !== view.key; // the buttons must be exactly right when nothing moves
    Object.assign(view, { W: innerWidth, H: innerHeight, ratio, key });
    age += view.dt;

    if (!moving && choices.motion) view.flow = 0; // you left: stop at once
    // turning motion off, or pointing at a planet, lets things glide to a stop
    const flow = (view.flow = glide(view.flow ?? (moving ? 1 : 0), moving ? 1 : 0, 0.18));
    speed = glide(speed, paused ? 0 : 1, 0.18);
    moonSpeed = glide(moonSpeed, moonsPaused ? 0 : 1, 0.18);
    view.time += view.dt * flow;
    orbit.ang += ((view.dt * TAU) / 200) * flow * speed; // once around the clock in 200 seconds
    moonAngle += ((view.dt * TAU) / 90) * flow * moonSpeed;
    view.open = choices.motion ? glide(view.open, open ? 1 : 0, 0.13) : +open;

    const worlds = [], names = [];
    if (view.open < 1) placeHome(worlds, names);
    if (big && view.open > 0) placeFolder(worlds, names);
    if (!gl) return !view.gliding;

    const w = Math.round(view.W * ratio), h = Math.round(view.H * ratio);
    if (gl.canvas.width !== w || gl.canvas.height !== h) Object.assign(gl.canvas, { width: w, height: h });
    const painted = stage.paint(worlds, view); // on hidden sheets, so before the screen is cleared
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const skyDone = sky.draw(view), shown = stage.show(worlds, names, view);
    return painted && skyDone && shown && !view.gliding;
  }

  /* ---------- when to draw ---------- */
  /* Things move only while you are here: the tab is open and you haven't clicked away from the page.
     While nothing moves, nothing is drawn, apart from what must finish or what you just pointed at. */
  let left = false, asked = 0, last = 0;
  const windowInFront = () => !document.documentElement.matches(":-moz-window-inactive");
  const moves = () => choices.motion && !left && !document.hidden && (document.hasFocus() || windowInFront());

  function loop(now) {
    asked = 0;
    const moving = moves();
    view.dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    SPATIUM.frames = (SPATIUM.frames || 0) + 1; // read by the tests
    let done;
    try {
      done = draw(moving);
    } catch (problem) { // a graphics card that can't run the programs
      console.warn("Spatium shows plain planets:", problem);
      plain();
      done = true;
    }
    last = moving || !done ? now : 0;
    if (moving || !done) wake();
  }
  function wake() {
    asked = asked || requestAnimationFrame(loop);
  }

  function leave() {
    left = true;
    sky?.calm(); // no half shooting star in the picture that stays
    view.flow = 0; // stop at once
    wake();
  }
  function comeBack() {
    if (document.hidden) return;
    left = false;
    wake();
  }
  addEventListener("blur", leave);
  addEventListener("focus", comeBack);
  addEventListener("pointerdown", comeBack);
  document.addEventListener("visibilitychange", () => (document.hidden ? leave() : comeBack()));
  for (const type of ["resize", "mouseover", "mouseout", "focusin", "focusout", "keydown"]) addEventListener(type, wake);

  /* Without a graphics card: plain grey planets and a still picture of the galaxy, both from style.css. */
  function plain() {
    SPATIUM.gl = sky = stage = null;
    document.body.classList.add("nogl");
    wake();
  }
  /* The card can be reset, for example after sleep. Everything on it is gone then, so start again. */
  $("space").addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (stage) plain(); });
  $("space").addEventListener("webglcontextrestored", () => location.reload());

  /* ---------- the settings wheel ---------- */
  const wheel = $("wheel"), panel = $("settings");
  const showPanel = (on) => {
    panel.hidden = !on;
    wheel.setAttribute("aria-expanded", on);
  };
  wheel.addEventListener("click", () => showPanel(panel.hidden));
  addEventListener("pointerdown", (e) => { if (!e.target.closest("#settings, #wheel")) showPanel(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { showPanel(false); wheel.focus(); e.stopImmediatePropagation(); } }, true);
  for (const box of panel.querySelectorAll("input")) {
    box.checked = choices[box.name];
    box.addEventListener("change", () => {
      choices[box.name] = box.checked;
      SPATIUM.saveChoices();
      applyChoices();
      wake();
    });
  }
  function applyChoices() {
    document.documentElement.classList.toggle("still", !choices.motion); // turns off the fades in style.css
    panel.querySelector("[name=shooting]").disabled = !choices.motion;
  }
  applyChoices();
  wake();
})();

/**
 * start.js: turns the folders in config.js into planets and handles everything you can click.
 *
 * Each planet is two things in the same spot: a normal HTML button (click, keyboard, screen readers)
 * and a world that planets.js draws. place() moves both together.
 *
 *   home view     the folders circle the clock
 *   folder view   one large planet, with its groups and links as moons
 *
 * The look "dots" uses the same places and clicks, but draws with dots.js. There the view leans a little with the
 * pointer, and you can drag or scroll to turn everything around the clock.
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
  back.textContent = "‹  " + SPATIUM.written(settings.backText);
  const form = $("search");
  form.action = settings.searchUrl;
  form.q.placeholder = settings.searchText;
  if (settings.searchInNewTab) { // the start page stays where it is, with an empty search bar
    form.target = "_blank";
    form.addEventListener("submit", (e) => {
      if (!form.q.value.trim()) return e.preventDefault();
      setTimeout(() => { form.q.value = ""; wake(); }, 50);
    });
  }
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
    if (!isMoon) button.dataset.folder = name;
    if (look.ring) {
      button.classList.add("ringed");
    }
    const ball = Object.assign(document.createElement("i"), { className: "ball" }); // only seen without WebGL
    const label = Object.assign(document.createElement("span"), { className: "label", textContent: SPATIUM.written(name) });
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
        rate: TAU / (30 + ((h >>> 12) % 31)), // one turn takes 30 to 60 seconds
        a: 1, hot: 0, light: [0, 0, 1],
        symbol: look.symbol, filled: look.symbolFilled, letter: name[0].toUpperCase(), // what the dots gather into
      },
    };
  }

  /* ---------- the camera and the light ----------
     The scene is a flat disc that you look down on from a little above, with the clock in the middle.
     depth is how close something is: 1 at the front of the disc, 0 in the middle, -1 at the back.
     side is how far to the right it is, from -1 to 1. */

  /* a after b, for matrices written column by column */
  const times = (a, b) => [0, 3, 6].flatMap((c) => [0, 1, 2].map((r) => a[r] * b[c] + a[r + 3] * b[c + 1] + a[r + 6] * b[c + 2]));
  const aroundX = (t) => [1, 0, 0, 0, Math.cos(t), Math.sin(t), 0, -Math.sin(t), Math.cos(t)];
  const aroundY = (t) => [Math.cos(t), 0, -Math.sin(t), 0, 1, 0, Math.sin(t), 0, Math.cos(t)];
  const aroundZ = (t) => [Math.cos(t), Math.sin(t), 0, -Math.sin(t), Math.cos(t), 0, 0, 0, 1];

  /* How you see something at that place. Close by you look down on it, far away you see it from the side,
     and on the left and right you see a different side of it. That is what makes rings open and close.
     The camera also sways a little, so slowly that you only notice that nothing looks flat. */
  function lookAt(side, depth) {
    const down = 0.33 + 0.26 * depth + 0.05 * Math.sin(view.time * 0.11) + 0.12 * view.lean[1], around = 0.6 * side + 0.08 * Math.sin(view.time * 0.07) - 0.22 * view.lean[0];
    return times(aroundX(down), aroundY(around));
  }

  /* How far below its planet a name must be, in pixels. Under a ring that is wide open it needs more room. */
  function nameGap(ringed, axis, side, depth, r) {
    if (!ringed) return 14;
    const down = 0.33 + 0.26 * depth + (SPATIUM.dots ? 0.14 : 0), z = Math.sin(axis) * Math.sin(0.6 * side);
    const up = Math.cos(axis) * Math.cos(down) - z * Math.sin(down), towards = Math.cos(axis) * Math.sin(down) + z * Math.cos(down);
    return 16 + Math.max(0, ((SPATIUM.dots ? 2.42 : 2.3) * Math.abs(towards)) / Math.hypot(up, towards) - 1) * r;
  }

  /* Direction of the light at x,y. The light hangs in the scene, to the upper left and a little in front of
     the middle. So planets at the back are almost fully lit, and at the front you see part of their night side. */
  function lightAt(x, y, depth) {
    if (SPATIUM.dots) { // here the clock is the sun, a little closer to you than the planets
      const to = [(view.open ? target.x ?? orbit.cx : orbit.cx) - x - innerWidth * 0.12, y - orbit.cy + innerHeight * 0.16, innerHeight * (0.62 - 0.3 * depth)], far = Math.hypot(...to) || 1;
      return to.map((n) => n / far);
    }
    const wide = Math.max(innerWidth * 0.36, innerHeight * 0.3);
    const to = [innerWidth * 0.155 - x, y - innerHeight * 0.115, (0.9 - depth) * wide], far = Math.hypot(...to) || 1;
    return to.map((n) => n / far);
  }

  /* Turns a world the way the camera sees it, and lights it. */
  function pose(world, side, depth, dim = 1) {
    const { x, y } = world;
    world.seenAs = times(lookAt(side, depth), aroundZ(world.axis));
    world.turn = times(world.seenAs, aroundY(world.spin));
    if (world.type === 2) world.cloudTurn = times(world.seenAs, aroundY(world.spin * 1.18)); // clouds overtake the ground
    world.light = lightAt(x, y, depth);
    world.moon = null;
    world.lit = dim;
  }

  /* Puts the world at x,y with size s. z = what is in front.
     The button on top of it can't be seen, so it only follows when it is a whole pixel behind.
     That keeps the browser from working out the page again in every frame. */
  function place(planet, x, y, s, z) {
    const { button, world, at } = planet;
    if (Math.abs(at.x - x) + Math.abs(at.y - y) + Math.abs(at.s - s) > 1 || at.z !== z || view.settling) {
      Object.assign(at, { x, y, s, z });
      button.style.width = button.style.height = s.toFixed(1) + "px";
      button.style.transform = `translate(${(x - s / 2).toFixed(1)}px,${(y - s / 2).toFixed(1)}px)`;
      button.style.zIndex = z;
    }
    Object.assign(world, { x, y, r: s / 2, z, spin: world.spin0 + view.time * world.rate });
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
    const gap = planet.gap || 14, half = label.offsetHeight / 2, wide = label.offsetWidth / 2 + 4;
    name.x = Math.max(wide, Math.min(innerWidth - wide, world.x)); // names stay inside the window
    name.y = world.y + (name.above ? -1 : 1) * (world.r + gap + half);
    name.a = strength * name.shown * (world.a < 1 ? world.a : 1) * (world.seen || 0);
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
  /* A planet at the front is drawn this many times as big as one halfway, and at the back that much smaller:
     about three and a half times from front to back. */
  const nearness = (k) => k ** 1.65;

  /* what every part needs to know about this frame */
  const view = { W: 0, H: 0, ratio: 1, key: "", quiet: [0, 0, 1, 1], time: 60, dt: 0, fly: 0, open: 0, moving: true, gliding: false, settling: true,
    mouse: { x: -999, y: -999, seen: -9 }, stir: 0, lean: [0, 0], hot: [0, 0, 0], calm: [0, 0, 1, 1], flyFrom: [0, 0], glide }; // these are for the look "dots"
  let paused = false, speed = 1, age = 0; // speed: 1 = the planets travel, 0 = they wait
  let sky = null, stage = null;
  if (SPATIUM.gl) {
    sky = SPATIUM.dots ? SPATIUM.dotSky() : SPATIUM.universe();
    stage = SPATIUM.dots ? SPATIUM.dotStage() : SPATIUM.planetStage();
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
      world: { type: n % 2 ? 8 : 7, ring: false, axis: 0.1, seed: 200 + i * 37 + n, hot: 0, light: [0, 0, 1] },
    })));

  /* One giant that is not a folder. It hangs far below the others with its night side towards you,
     and gives everything else its size. */
  const giant = { type: 0, axis: 0.5, ring: false, seed: 411, hot: 0, a: 1, z: 0, look: [0.05, 0.05, 0, 0] };
  function placeGiant() {
    const W = innerWidth, H = innerHeight, size = Math.max(H * 0.95, W * 0.5), away = 1 + 0.35 * view.open;
    Object.assign(giant, { x: W * (0.5 + 0.43 * away), y: H * 0.5 + (H * 0.27 + size) * away, r: size * away, most: Math.min(size, 700), spin: view.time * (TAU / 400) });
    pose(giant, 0.6, 0.3, 1.5 - 0.9 * view.open);
    giant.light = [-0.29, 0.29, -0.912]; // from behind, so only the edge is bright
  }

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
    const e = orbit.e, leaning = [orbit.tilt, orbit.lift];
    Object.assign(orbit, { tilt: -0.05, lift: 1 }); // measured from straight ahead
    const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; // boxes are [left, top, right, bottom]
    const blocks = ["clock", "date", "searchbox"].map((id) => {
      const el = $(id), w = id === "searchbox" ? el.offsetWidth : Math.min(el.scrollWidth, el.offsetWidth), y = ui.offsetTop + el.offsetTop;
      return [W / 2 - w / 2 - 8, y - 4, W / 2 + w / 2 + 8, y + el.offsetHeight + 6];
    });
    const gear = $("wheel");
    blocks.push([gear.offsetLeft - 4, gear.offsetTop - 4, W, H]);
    const labels = planets.map((p) => [p.label.offsetWidth / 2, p.label.offsetHeight, p.world.ring, p.world.axis]);
    const [x1, y1, x2, y2] = blocks[1]; // the date: the sky keeps dark behind it
    view.quiet = [W / 2, (y1 + y2) / 2, (x2 - x1) / 2 + 14, (y2 - y1) / 2 + 8];

    view.calm = [W / 2, (blocks[0][1] + blocks[2][3]) / 2, Math.max(x2 - x1, blocks[2][2] - blocks[2][0]) / 2, (blocks[2][3] - blocks[0][1]) / 2];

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
          const angle = (step / 60) * TAU + (i * TAU) / planets.length, [x, y, near] = SPATIUM.onOrbit(angle);
          const r = planets[n].size * k * 0.36 * nearness(near), [lw, lh, ring, axis] = labels[n];
          const top = y + r + nameGap(ring, axis, Math.cos(angle), Math.sin(angle), r);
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
    Object.assign(orbit, best.path, { on: true, tilt: leaning[0], lift: leaning[1] });
    fit = { key, scale: best.k };
    return fit.scale;
  }

  /* Where everything in the home view is now. Fills the lists of what to draw. */
  function placeHome(worlds, names) {
    const k = layout(), here = Math.max(0, 1 - view.open * 1.6);
    if (big) target.k = k;
    planets.forEach((planet, i) => {
      const angle = orbit.ang + (i * TAU) / planets.length;
      const depth = (Math.sin(angle) + 1) / 2; // 0 at the back, 1 at the front
      let [x, y, near] = SPATIUM.onOrbit(angle);
      let size = planet.size * k * 0.72 * nearness(near);
      planet.world.most = planet.size * k * 0.36 * nearness(1 / (1 - orbit.e));
      if (big && view.open > 0) [x, y, size] = flyPast(planet, x, y, size, near);
      const arrived = choices.motion ? Math.min(1, Math.max(0, age * 1.6 - 0.5 - i * 0.1)) : 1; // they appear one by one
      if (arrived < 1) view.gliding = true;
      planet.world.a = planet === target.planet ? 0 : here * arrived; // the open one is drawn by placeFolder
      place(planet, x, y, size, 2 + Math.round(depth * 100) * 2);
      pose(planet.world, Math.cos(angle), Math.sin(angle), 0.7 + 0.4 * depth);
      planet.gap = nameGap(planet.world.ring, planet.world.axis, Math.cos(angle), Math.sin(angle), size / 2);
      if (planet.world.ring && Math.abs((planet.at.gap || 0) - planet.gap) > 0.5) { // the ring can be clicked too, so the button follows its shape
        const [, , , right, up, towards] = planet.world.seenAs, css = planet.button.style;
        planet.at.gap = planet.gap;
        css.setProperty("--gap", planet.gap.toFixed(1) + "px");
        css.setProperty("--tilt", Math.atan2(right, up).toFixed(3) + "rad");
        css.setProperty("--flat", (50 - 115 * Math.abs(towards)).toFixed(1) + "%");
      }
      placeName(planet, SPATIUM.dots ? Math.min(1, 0.72 + 0.4 * depth + planet.world.hot) : 0.55 + 0.45 * depth);
      planet.name.hot = planet.world.hot;
      if (planet.world.hot > 0.4) Object.assign(view.hotGoal, { x, y, on: 1 });
      worlds.push(planet.world);
      names.push(planet.name);
    });
    for (const s of satellites) placeSatellite(s, s.planet.world, worlds);
  }

  /* A small moon travels in the plane of its planet's ring. It passes behind its planet, goes dark in the
     planet's shadow, and drops its own shadow on the planet when it comes between it and the light. */
  function placeSatellite(s, p, worlds) {
    const angle = s.start + (view.time * TAU) / s.seconds, d = s.distance, v = p.seenAs, L = p.light;
    const at = [0, 1, 2].map((i) => (v[i] * Math.cos(angle) + v[i + 6] * Math.sin(angle)) * d); // in planet radiuses
    const towards = at[0] * L[0] + at[1] * L[1] + at[2] * L[2], off = Math.hypot(...at.map((n, i) => n - L[i] * towards));
    const shadow = towards < 0 ? Math.min(1, Math.max(0.06, (off - 0.9) / 0.2)) : 1;
    Object.assign(s.world, {
      x: p.x + at[0] * p.r, y: p.y - at[1] * p.r,
      r: Math.max(1.6, p.r * s.size * (1 + 0.06 * at[2])),
      most: p.most && p.most * s.size * 1.2,
      z: p.z + (at[2] > 0 ? 1 : -1), // in front of its planet, then behind it
      a: p.a, spin: angle, turn: times(v, aroundY(-angle)), light: L, lit: p.lit * shadow, // the same side always faces the planet
    });
    p.moon = [...at, s.size];
    worlds.push(s.world);
  }

  /* ---------- folder view ---------- */
  let open = false, big = null, bigMoons = [], target = {}, // target: the planet the camera flies to
    moons = [], linkWords = [], moonAngle = 0, moonsPaused = false, moonSpeed = 1;
  hold(moonBox, (on) => { moonsPaused = on; wake(); });

  /* Opening a folder flies the camera to its planet. The planet moves to the middle and grows, and the others
     slide out of view around it: the closest ones fastest, as from the window of a train. */
  function flyPast(planet, x, y, size, near) {
    const t = view.open, faster = 1 + t * 2.2 * near;
    if (planet === target.planet) {
      Object.assign(target, { x, y, size });
      return [x, y, size];
    }
    const [fromX, fromY] = target.from, toX = fromX + (innerWidth / 2 - fromX) * t, toY = fromY + (innerHeight * 0.52 - fromY) * t;
    return [toX + (x - fromX) * faster, toY + (y - fromY) * faster, size * faster];
  }

  function openFolder(i) {
    const folder = folders[i];
    emptyFolder();
    open = true;
    moonsPaused = false;
    moonAngle = 0.5;
    document.body.classList.add("open");
    folderView.setAttribute("aria-hidden", "false");
    $("foldername").textContent = SPATIUM.written(folder.name);

    big = makePlanet(folder.name, false, folder.planet);
    big.world.wide = true; // it may have as many dots as it needs
    big.world.spin0 = planets[i].world.spin0;
    big.world.map = planets[i].world.map; // it already has a map; a finer one follows
    big.world.clouds = planets[i].world.clouds;
    big.world.ringLine = planets[i].world.ringLine;
    big.world.seen = 1;
    const { x, y, r } = planets[i].world, angle = orbit.ang + (i * TAU) / planets.length;
    target = { planet: planets[i], x, y, size: r * 2, from: [x, y], side: Math.cos(angle), depth: Math.sin(angle) };
    landed = 0;
    bigMoons = satellites.filter((s) => s.planet === planets[i]).map((s) => ({ ...s, world: { ...s.world, most: 0 } }));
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
    stage?.forgetWords?.(linkWords);
    linkRow.replaceChildren(...links.map((link, n) => {
      const a = Object.assign(document.createElement("a"), { href: link.url, textContent: link.name });
      a.style.animationDelay = n * 0.04 + "s";
      return a;
    }));
    linkWords = [...linkRow.children].map((element) => ({ element, still: true, a: 1 }));
  }

  function emptyFolder() {
    stage?.forget([big, ...moons].filter(Boolean), [giant, ...planets.map((p) => p.world), ...satellites.map((s) => s.world)]);
    moonBox.replaceChildren();
    linkRow.replaceChildren();
    stage?.forgetWords?.(linkWords);
    linkWords = [];
    moons = [];
    big = null;
    target = {};
  }

  function closeFolder() {
    if (!open) return;
    open = paused = false;
    document.body.classList.remove("open");
    folderView.setAttribute("aria-hidden", "true");
    back.blur();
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
    const t = view.open, mix = (a, b) => a + (b - a) * t, here = Math.max(0, t * 1.8 - 0.8); // the moons come last
    big.world.a = 1;
    big.world.most = size / 2;
    place(big, mix(target.x, cx), mix(target.y, cy), mix(target.size, size), 5000);
    pose(big.world, mix(target.side, 0), mix(target.depth, 0.1), mix(0.9 + 0.2 * target.depth, 1.05));
    // it shows its symbol when you arrive, and again when you point at it
    if (view.fly === 1 && view.moving) landed += view.dt;
    big.world.shown = open && choices.motion && ((view.fly > 0.55 && landed < 1.7) || (landed > 2.4 && Math.hypot(view.mouse.x - big.world.x, view.mouse.y - big.world.y) < big.world.r));
    worlds.push(big.world);
    for (const s of bigMoons) placeSatellite(s, big.world, worlds);
    moons.forEach((moon, i) => {
      const angle = moonAngle + (i * TAU) / n, up = Math.sin(angle), depth = (up + 1) / 2;
      moon.world.a = here;
      const spread = 0.55 + 0.45 * t;
      place(moon, big.world.x + Math.cos(angle) * rx * spread, big.world.y + up * ry * spread, (moon.isLink ? 46 : 56) * screenScale() * (0.5 + 0.68 * depth),
        depth > 0.5 ? 5010 + Math.round(depth * 10) : 4900 + Math.round(depth * 40)); // the large planet is at 5000
      pose(moon.world, Math.cos(angle), up, 0.7 + 0.4 * depth);
      placeName(moon, (0.7 + 0.3 * depth) * here, up < 0); // names of the moons at the back go above them
      moon.name.hot = moon.world.hot;
      worlds.push(moon.world);
      names.push(moon.name);
    });
  }

  /* ---------- only in the look "dots" ---------- */
  let landed = 0, push = 0, pull = null, dragged = false; // push: how fast you set everything turning
  const words = SPATIUM.dots ? { clock: { element: $("clock"), still: true, apart: true, hot: 0.6 }, date: { element: $("date"), still: true }, field: { element: form.q, still: true }, title: { element: $("foldername"), still: true }, back: { element: back, still: true } } : null;

  /* Follows the pointer: the view leans a little, dots give way, and the dust lights up around a planet you point at. */
  function follow(flow) {
    const m = view.mouse, here = flow > 0.5 && m.x > -1, x = here ? (m.x / innerWidth) * 2 - 1 : 0, y = here ? (m.y / innerHeight) * 2 - 1 : 0;
    if (flow > 0.5 || !choices.motion) {
      view.lean[0] = glide(view.lean[0], choices.motion ? x : 0, 0.7);
      view.lean[1] = glide(view.lean[1], choices.motion ? y : 0, 0.7);
    }
    view.stir = glide(view.stir, here && choices.motion && performance.now() / 1000 - m.seen < 0.5 ? 1 : 0, 0.28);
    orbit.tilt = -0.05 + 0.014 * view.lean[0];
    orbit.lift = 1 + 0.035 * view.lean[1];
    const goal = view.hotGoal || {};
    view.hot = [goal.x ?? view.hot[0], goal.y ?? view.hot[1], glide(view.hot[2], goal.on ? 1 : 0, 0.25)];
    view.hotGoal = {};
    view.flyFrom = target.from ? [target.x ?? target.from[0], target.y ?? target.from[1]] : [orbit.cx, orbit.cy];
    if (!pull) push = glide(push, 0, 0.7);
  }
  function placeWords() {
    const home = Math.max(0, 1 - view.open * 2), folder = Math.max(0, view.open * 2 - 1), field = words.field, busy = form.q.scrollWidth > form.q.clientWidth + 1;
    words.clock.a = home;
    words.date.a = home * 0.9;
    field.a = busy ? 0 : home * (form.q.value ? 1 : 0.65); // a very long search is shown as normal text
    form.q.classList.toggle("long", busy);
    words.title.a = words.back.a = folder;
    if (words.back.a) words.back.a = back.matches(":hover,:focus-visible") ? 1 : 0.7 * folder;
    for (const w of linkWords) {
      w.a = folder * 0.95;
      w.hot = glide(w.hot || 0, w.element.matches(":hover,:focus-visible") ? 1 : 0, 0.08);
    }
    return [...Object.values(words).filter((w) => w.element.textContent || w === field), ...linkWords];
  }
  if (SPATIUM.dots) {
    const turn = (dx) => { // things at the front follow your hand
      const by = -dx / (open ? innerWidth * 0.3 : orbit.rx * 1.5);
      open ? (moonAngle += by) : (orbit.ang += by);
      return by;
    };
    addEventListener("pointermove", (e) => {
      Object.assign(view.mouse, { x: e.clientX, y: e.clientY, seen: performance.now() / 1000 });
      if (!pull) return;
      const dx = e.clientX - pull.x, dt = Math.max(0.008, (e.timeStamp - pull.t) / 1000);
      if (!dragged && Math.abs(e.clientX - pull.from) < 6) return;
      dragged = true;
      push = push * 0.6 + (turn(dx) / dt) * 0.4;
      Object.assign(pull, { x: e.clientX, t: e.timeStamp });
      wake();
    });
    addEventListener("pointerdown", (e) => {
      dragged = false;
      if (e.button || e.target.closest?.("button, a, input, label, #settings")) return;
      pull = { x: e.clientX, from: e.clientX, t: e.timeStamp };
      push = 0;
      document.documentElement.classList.add("pulling");
    });
    for (const type of ["pointerup", "pointercancel", "blur"]) addEventListener(type, (e) => {
      if (pull && e.timeStamp - pull.t > 90) push = 0; // you held still before letting go
      pull = null;
      document.documentElement.classList.remove("pulling");
    });
    addEventListener("click", (e) => { if (dragged) { dragged = false; e.stopPropagation(); } }, true); // a drag is not a click
    addEventListener("wheel", (e) => {
      if (e.ctrlKey || e.target.closest?.("#settings")) return;
      push = Math.max(-2.2, Math.min(2.2, push + (e.deltaY || e.deltaX) * (e.deltaMode ? 0.02 : 0.0009)));
      wake();
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => Object.assign(view.mouse, { x: -999, y: -999 }));
    form.q.addEventListener("input", () => wake());
    document.fonts?.ready.then(() => { view.key = ""; for (const p of planets) p.name.window = ""; for (const w of Object.values(words)) w.window = ""; fit.key = ""; wake(); });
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
    if (SPATIUM.dots) follow(view.flow ?? 0);
    const flow = (view.flow = glide(view.flow ?? (moving ? 1 : 0), moving ? 1 : 0, 0.18));
    speed = glide(speed, paused ? 0 : 1, 0.18);
    moonSpeed = glide(moonSpeed, moonsPaused ? 0 : 1, 0.18);
    view.time += view.dt * flow;
    orbit.ang += ((view.dt * TAU) / 200) * flow * speed + (open || pull ? 0 : push * view.dt); // once around the clock in 200 seconds
    moonAngle += ((view.dt * TAU) / 90) * flow * moonSpeed + (open && !pull ? push * view.dt : 0);
    // the flight to a folder takes 0.9 seconds: it starts gently and lands gently
    const step = choices.motion ? view.dt / 0.9 : 1;
    view.fly = open ? Math.min(1, view.fly + step) : Math.max(0, view.fly - step);
    view.open = view.fly * view.fly * view.fly * (view.fly * (view.fly * 6 - 15) + 10);
    if (view.fly !== +open) view.gliding = true;
    if (big && !open && !view.fly) emptyFolder(); // the camera is back

    const worlds = [], names = [];
    if (!SPATIUM.dots) placeGiant();
    if (view.open < 1) placeHome(worlds, names);
    if (big && view.open > 0) placeFolder(worlds, names);
    if (!gl) return !view.gliding;

    const w = Math.round(view.W * ratio), h = Math.round(view.H * ratio);
    if (gl.canvas.width !== w || gl.canvas.height !== h) Object.assign(gl.canvas, { width: w, height: h });
    const ready = stage.prepare(SPATIUM.dots ? worlds : [...worlds, giant], view); // this draws on maps, so before the screen is cleared
    gl.viewport(0, 0, w, h);
    gl.clearColor(...(stage.back || [0, 0, 0]), 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const skyDone = sky.draw(view, () => stage.show([giant], view));
    const shown = stage.show(worlds, view) && stage.showNames(words ? [...names, ...placeWords()] : names, view);
    return ready && skyDone && shown && !view.gliding;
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

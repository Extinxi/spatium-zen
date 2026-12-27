/**
 * start.js: turns the folders in config.js into planets and handles everything you can do.
 *
 * Each planet is two things in the same spot: a normal HTML button or link (click, keyboard, screen readers) and a
 * world that planets.js draws. place() moves both together.
 *
 *   home view     the folders circle the clock
 *   free view     you have turned or zoomed away from it: the search bar makes room and you look around
 *   folder view   one large planet, with its groups and links as moons
 *
 * The last part decides when things move: only while you can see the page, and not at all when motion is turned off
 * with the settings wheel.
 */
(function () {
  const TAU = Math.PI * 2, { sin, cos, min, max, abs, hypot, round, exp, log } = Math;
  const { settings, folders, orbit, camera, choices, onOrbit } = SPATIUM;
  const $ = (id) => document.getElementById(id), root = document.documentElement, body = document.body;
  const home = $("orbit"), ui = $("ui"), folderView = $("folder"), moonBox = $("moons"), linkRow = $("links"), back = $("back"), form = $("search"), found = $("found");
  const clamp = (x, a, b) => min(b, max(a, x)), screenScale = () => max(1, innerHeight / 1000); // larger planets on very tall screens

  /* what every part needs to know about this frame */
  const view = {
    W: 0, H: 0, ratio: 1, key: "", time: 60, dt: 0, moving: true, gliding: false, settling: true,
    fly: 0, open: 0, free: 0, flyFrom: [0, 0], calm: [0, 0, 1, 1], // calm: the clock and the search bar, where the galaxy keeps dark
    mouse: { x: -999, y: -999 }, push: [0, 0], quality: 1, glide,
  };
  /* Moves a value smoothly towards its goal, at the same pace at 30 and at 240 frames a second. */
  function glide(value, goal, seconds) {
    const next = goal + (value - goal) * exp(-view.dt / seconds);
    if (abs(next - goal) < 0.0015) return goal;
    view.gliding = true;
    return next;
  }

  /* ---------- making a planet ---------- */
  const KINDS = ["storm", "calm", "living", "ice", "volcanic", "cloud", "desert", "moon", "darkmoon"]; // the order is the type number in planets.js
  const MOON_KINDS = [7, 3, 6, 8, 5, 4];

  /* The same name always gives the same number, so a planet looks the same every time. */
  function hash(text) {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return h >>> 0;
  }

  /* With a url it is a real link, so a middle click or Ctrl opens it in a new tab, and a right click gives the menu. */
  function makePlanet(name, isMoon, look = {}, url = "") {
    const h = hash(name), chosen = KINDS.indexOf(look.kind);
    const button = Object.assign(document.createElement(url ? "a" : "button"), url ? { href: url, draggable: false } : { type: "button" });
    button.className = look.ring ? "planet ringed" : "planet";
    button.setAttribute("aria-label", name);
    if (!isMoon) button.dataset.folder = name;
    const ball = Object.assign(document.createElement("i"), { className: "ball" }); // only seen without a graphics card
    const label = Object.assign(document.createElement("span"), { className: "label", textContent: name });
    button.append(ball, label);
    return {
      button, label,
      name: { element: label, x: 0, y: 0, a: 0, shown: 1 },
      at: { x: -9999, y: 0, s: 0, z: 0 }, // where the button is now
      size: look.size || 84,
      world: {
        type: isMoon ? MOON_KINDS[h % MOON_KINDS.length] : chosen >= 0 ? chosen : h % KINDS.length,
        axis: look.tilt ?? (((h >>> 8) % 100) / 100 - 0.5) * 0.7,
        ring: !!look.ring, seed: h % 997,
        spin0: ((h >>> 4) % 628) / 100, // where its turn starts
        rate: TAU / (30 + ((h >>> 12) % 31)), // one turn takes 30 to 60 seconds
        a: 1, hot: 0, light: [0, 0, 1],
        symbol: look.symbol, filled: look.symbolFilled, letter: name[0].toUpperCase(), // what the dots gather into
      },
    };
  }

  /* ---------- how you see it ---------- */
  /* The scene is a flat disc that you look down on from a little above, with the clock in the middle.
     depth is how close something is: 1 at the front of the disc, 0 in the middle, -1 at the back.
     side is how far to the right it is, from -1 to 1. */

  /* a after b, for matrices written column by column */
  const times = (a, b) => [0, 3, 6].flatMap((c) => [0, 1, 2].map((r) => a[r] * b[c] + a[r + 3] * b[c + 1] + a[r + 6] * b[c + 2]));
  const aroundX = (t) => [1, 0, 0, 0, cos(t), sin(t), 0, -sin(t), cos(t)];
  const aroundY = (t) => [cos(t), 0, -sin(t), 0, 1, 0, sin(t), 0, cos(t)];
  const aroundZ = (t) => [cos(t), sin(t), 0, -sin(t), cos(t), 0, 0, 0, 1];
  let lens = null; // the camera in this frame, see space.js

  /* Close by you look down on a planet, far away you see it from the side, and on the left and right you see a
     different side of it. That is what makes rings open and close. */
  const downOn = (depth) => 0.33 + 0.26 * depth + camera.el + 2 * camera.sway;

  /* How far below its planet a name must be, in pixels. Under a ring that is wide open it needs more room. */
  function nameGap(ringed, axis, side, down, r) {
    if (!ringed) return 14;
    const z = sin(axis) * sin(0.6 * side), up = cos(axis) * cos(down) - z * sin(down), towards = cos(axis) * sin(down) + z * cos(down);
    return 16 + max(0, (2.42 * abs(towards)) / hypot(up, towards) - 1) * r;
  }

  /* Turns a world the way you see it, and lights it. The clock is the sun, a little closer to you than the planets. */
  function pose(world, side, depth, dim = 1) {
    const { x, y } = world, middle = view.open ? target.x ?? orbit.cx : orbit.cx;
    const to = [middle - x - innerWidth * 0.12, y - orbit.cy + innerHeight * 0.16, innerHeight * (0.62 - 0.3 * depth)], far = hypot(...to) || 1;
    world.seenAs = times(times(aroundX(downOn(depth)), aroundY(0.6 * side)), aroundZ(world.axis));
    world.turn = times(world.seenAs, aroundY(world.spin));
    world.light = to.map((n) => n / far);
    world.moon = null;
    world.lit = dim;
  }

  /* Puts the world at x,y with size s. z = what is in front.
     The button on top of it can't be seen, so it only follows when it is a whole pixel behind.
     That keeps the browser from working out the page again in every frame. */
  function place(planet, x, y, s, z) {
    const { button, world, at } = planet;
    if (abs(at.x - x) + abs(at.y - y) + abs(at.s - s) > 1 || at.z !== z || view.settling) {
      Object.assign(at, { x, y, s, z });
      button.style.width = button.style.height = s.toFixed(1) + "px";
      button.style.transform = `translate(${(x - s / 2).toFixed(1)}px,${(y - s / 2).toFixed(1)}px)`;
      button.style.zIndex = z;
    }
    Object.assign(world, { x, y, r: s / 2, z, spin: world.spin0 + view.time * world.rate });
    world.hot = glide(world.hot, planet.called || button.matches(":hover,:focus-visible,.on") ? 1 : 0, 0.06);
  }

  /* Puts the name under its planet, or above it. */
  function placeName(planet, strength, above = false) {
    const { world, label, name } = planet;
    if (name.above === undefined) name.above = above;
    // a name that changes sides fades out first and comes back on the other side
    name.shown = glide(name.shown, name.above === above ? 1 : 0, 0.08);
    if (name.above !== above && name.shown < 0.02) name.above = above;
    if (!name.high || view.settling) Object.assign(name, { high: label.offsetHeight / 2, wide: label.offsetWidth / 2 + 4 });
    name.x = view.free > 0.5 ? world.x : clamp(world.x, name.wide, innerWidth - name.wide); // at home, names stay inside the window
    name.y = world.y + (name.above ? -1 : 1) * (world.r + (planet.gap || 14) + name.high);
    name.a = strength * name.shown * world.a * (world.seen || 0);
    if (!stage) label.style.opacity = strength;
  }

  /* ---------- home view ---------- */
  /* A planet at the front is drawn this many times as big as one halfway, and at the back that much smaller:
     about three and a half times from front to back. */
  const nearness = (k) => k ** 1.65;

  let paused = false, speed = 1, age = 0; // speed: 1 = the planets travel, 0 = they wait
  let sky = null, stage = null;
  if (SPATIUM.gl) [sky, stage] = [SPATIUM.sky(), SPATIUM.stage()];
  else body.classList.add("nogl");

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

  /* the planets wait while you point at one, so it doesn't slide away from the mouse */
  const hold = (box, set) => {
    box.addEventListener("mouseover", (e) => { if (e.target.closest(".planet")) set(true); });
    box.addEventListener("mouseout", (e) => { if (e.target.closest(".planet")) set(false); });
  };
  hold(home, (on) => { paused = on; near = 0; wake(); });
  home.addEventListener("focusin", () => (paused = true));
  home.addEventListener("focusout", () => (paused = false));

  /**
   * Finds a path that fits this window.
   *
   * It starts with the best-looking path. If any planet or name would touch the clock, the date, the search bar, its
   * neighbour or the edge at any of 60 points of the turn, it tries again with a taller or wider path, and then with
   * smaller planets. The first path without a collision wins; in a very narrow window the one with the fewest wins.
   * This only runs when the window changes size.
   */
  const SWAY = 0.011; // how far the camera sways by itself; the path must fit at both ends of it
  let fit = { key: "", scale: 1 };
  function layout() {
    const W = innerWidth, H = innerHeight, key = [W, H, ui.offsetTop, ui.offsetHeight].join();
    if (key === fit.key) return fit.scale;
    const { e } = orbit;
    const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; // boxes are [left, top, right, bottom]
    const blocks = ["clock", "date", "searchbox"].map((id) => {
      const el = $(id), w = id === "searchbox" ? el.offsetWidth : min(el.scrollWidth, el.offsetWidth), y = ui.offsetTop + el.offsetTop;
      return [W / 2 - w / 2 - 8, y - 4, W / 2 + w / 2 + 8, y + el.offsetHeight + 6];
    });
    const gear = $("wheel");
    blocks.push([gear.offsetLeft - 4, gear.offsetTop - 4, W, H]);
    const labels = planets.map((p) => [p.label.offsetWidth / 2, p.label.offsetHeight, p.world.ring, p.world.axis]);
    const [clock, date, search] = blocks;
    view.calm = [W / 2, (clock[1] + search[3]) / 2, max(date[2] - date[0], search[2] - search[0]) / 2, (search[3] - clock[1]) / 2];

    // the best-looking path: k = planet scale, rx = half the width, then the top and bottom of the path
    const k0 = min(screenScale(), W / 1000, Math.sqrt(W * H) / 1250);
    const middle = ui.offsetTop + ui.offsetHeight / 2, halfUi = ui.offsetHeight / 2;
    const rx0 = min(W * 0.405, 1000 * screenScale());
    const half = min(rx0 * 0.8, search[2] - W / 2 + 22 * k0);
    const room = 1 / Math.sqrt(1 - (half / rx0) ** 2); // an oval is lower at the sides, so it must be taller to clear the search bar
    const top0 = max(48 * k0, middle - max((halfUi + 82 * k0) * room, H * 0.2));
    const bottom0 = min(H - 125 * k0, middle + max((halfUi + 110 * k0) * room, H * 0.3));

    let best = null;
    const works = (k, rx, top, bottom) => {
      const ry = (bottom - top) / (1 / (1 + e) + 1 / (1 - e)), path = { cx: W / 2, cy: bottom - ry / (1 - e), rx: rx * Math.sqrt(1 - e * e), ry };
      Object.assign(orbit, path);
      const lenses = [-SWAY, SWAY].map((sway) => SPATIUM.lens({ el: 0, zoom: 1, sway })), limit = best ? best.bad : Infinity;
      let bad = 0;
      for (let step = 0; step < 60 && bad < limit; step++) {
        let before = null;
        for (let i = 0; i <= planets.length; i++) { // <= so the last one is compared with the first
          const n = i % planets.length, angle = (step / 60) * TAU + (i * TAU) / planets.length, [x, y, , near] = onOrbit(lenses[step % 2], angle);
          const r = planets[n].size * k * 0.36 * nearness(near), [lw, lh, ring, axis] = labels[n], depth = sin(angle);
          const under = y + r + nameGap(ring, axis, cos(angle), 0.33 + 0.26 * depth + 2 * SWAY, r);
          const ball = [x - r, y - r, x + r, y + r], name = [x - lw, under, x + lw, under + lh];
          const side = ring ? r * 2.1 : max(r, lw * 0.8);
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
  function placeHome(k, worlds, names) {
    const here = max(0, 1 - view.open * 1.6);
    planets.forEach((planet, i) => {
      const { world } = planet, angle = orbit.ang + (i * TAU) / planets.length, depth = (sin(angle) + 1) / 2; // depth: 0 at the back, 1 at the front
      let [x, y, close, near] = onOrbit(lens, angle), size = planet.size * k * 0.72 * nearness(near) * (close / near);
      if (big && view.open > 0) [x, y, size] = flyPast(planet, x, y, size, near);
      const arrived = choices.motion ? clamp(age * 1.6 - 0.3 - i * 0.08, 0, 1) : 1; // they appear one by one
      if (arrived < 1) view.gliding = true;
      planet.dim = glide(planet.dim ?? 1, calling && !planet.called ? 0.22 : 1, 0.12);
      world.a = planet === target.planet ? 0 : here * arrived * planet.dim * clamp((3.4 - close) * 2, 0, 1); // the open one is drawn by placeFolder, and one you fly through fades
      planet.button.style.visibility = world.a < 0.15 ? "hidden" : "";
      place(planet, x, y, size, 2 + round(depth * 100) * 2);
      pose(world, cos(angle), sin(angle), 0.7 + 0.4 * depth);
      planet.gap = nameGap(world.ring, world.axis, cos(angle), downOn(sin(angle)), size / 2);
      if (world.ring && abs((planet.at.gap || 0) - planet.gap) > 0.5) { // the ring can be clicked too, so the button follows its shape
        const [, , , right, up, towards] = world.seenAs, css = planet.button.style;
        planet.at.gap = planet.gap;
        css.setProperty("--gap", planet.gap.toFixed(1) + "px");
        css.setProperty("--tilt", Math.atan2(right, up).toFixed(3) + "rad");
        css.setProperty("--flat", (50 - 115 * abs(towards)).toFixed(1) + "%");
      }
      placeName(planet, min(1, 0.66 + 0.34 * depth + world.hot));
      worlds.push(world);
      names.push(planet.name);
    });
    for (const s of satellites) placeSatellite(s, s.planet.world, worlds);
  }

  /* A small moon travels in the plane of its planet's ring. It passes behind its planet, goes dark in the
     planet's shadow, and drops its own shadow on the planet when it comes between it and the light. */
  function placeSatellite(s, p, worlds) {
    const angle = s.start + (view.time * TAU) / s.seconds, d = s.distance, v = p.seenAs, L = p.light;
    const at = [0, 1, 2].map((i) => (v[i] * cos(angle) + v[i + 6] * sin(angle)) * d); // in planet radiuses
    const towards = at[0] * L[0] + at[1] * L[1] + at[2] * L[2], off = hypot(...at.map((n, i) => n - L[i] * towards));
    const shadow = towards < 0 ? clamp((off - 0.9) / 0.2, 0.06, 1) : 1;
    Object.assign(s.world, {
      x: p.x + at[0] * p.r, y: p.y - at[1] * p.r,
      r: max(1.6, p.r * s.size * (1 + 0.06 * at[2])),
      z: p.z + (at[2] > 0 ? 1 : -1), // in front of its planet, then behind it
      a: p.a, spin: angle, seenAs: v, turn: times(v, aroundY(-angle)), light: L, lit: p.lit * shadow, // the same side always faces the planet
    });
    p.moon = [...at, s.size];
    worlds.push(s.world);
  }

  /* ---------- folder view ---------- */
  let open = false, big = null, bigMoons = [], target = {}, // target: the planet the camera flies to
    moons = [], moonAngle = 0, moonsPaused = false, moonSpeed = 1, landed = 0;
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
    const folder = folders[i], { x, y, r, spin0 } = planets[i].world, angle = orbit.ang + (i * TAU) / planets.length;
    const items = [...(folder.groups || []), ...(folder.links || [])];
    emptyFolder();
    settle();
    open = true;
    moonsPaused = false;
    moonAngle = 0.5;
    landed = 0;
    body.classList.add("open");
    folderView.setAttribute("aria-hidden", "false");
    $("foldername").textContent = folder.name;
    $("inside").textContent = [[folder.groups, "group"], [folder.links, "link"]].filter(([list]) => list?.length).map(([list, what]) => `${list.length} ${what}${list.length > 1 ? "s" : ""}`).join(", ");

    big = makePlanet(folder.name, false, folder.planet);
    Object.assign(big.world, { wide: true, spin0, seen: 1 }); // wide: it may have as many dots as it needs
    target = { planet: planets[i], x, y, size: r * 2, from: [x, y], side: cos(angle), depth: sin(angle) };
    bigMoons = satellites.filter((s) => s.planet === planets[i]).map((s) => ({ ...s, world: { ...s.world, to: undefined } }));

    moons = items.map((item) => {
      const only = item.url || (item.links.length === 1 && item.links[0].url), moon = makePlanet(item.name, true, {}, only);
      if (!only) moon.button.addEventListener("click", () => {
        moons.forEach((m) => m.button.classList.toggle("on", m === moon));
        showLinks(item.links);
        wake();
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
    stage?.forget([...[big, ...moons].filter(Boolean), ...bigMoons.map((s) => ({ name: {}, world: s.world }))]);
    moonBox.replaceChildren();
    linkRow.replaceChildren();
    moons = bigMoons = [];
    big = null;
    target = {};
  }

  function closeFolder() {
    if (!open) return;
    open = paused = false;
    settle();
    body.classList.remove("open");
    folderView.setAttribute("aria-hidden", "true");
    back.blur();
    wake();
  }

  /* Where everything in the open folder is now. */
  function placeFolder(worlds, names) {
    const cx = innerWidth / 2, cy = innerHeight * 0.52, n = moons.length, t = view.open, zoom = 1 + (1 / camera.zoom - 1) * t;
    const size = min(innerHeight * (big.world.ring ? 0.25 : 0.33), innerWidth * 0.26) * zoom;
    const rx = min(innerWidth * 0.38, max(size * 1.75, (190 + n * 62) * screenScale())) * zoom, flat = (sin(0.45 + camera.el) / sin(0.45)) * innerHeight * 0.2 * zoom;
    const mix = (a, b) => a + (b - a) * t, here = max(0, t * 1.8 - 0.8); // the moons come last
    place(big, mix(target.x, cx), mix(target.y, cy), mix(target.size, size), 5000);
    pose(big.world, mix(target.side, 0), mix(target.depth, 0.1), mix(0.9 + 0.2 * target.depth, 1.05));
    // it shows its symbol when you arrive, and again when you point at it
    if (view.fly === 1 && view.moving) landed += view.dt;
    big.world.shown = open && choices.motion && ((view.fly > 0.55 && landed < 1.7) || (landed > 2.4 && hypot(view.mouse.x - big.world.x, view.mouse.y - big.world.y) < big.world.r));
    worlds.push(big.world);
    for (const s of bigMoons) placeSatellite(s, big.world, worlds);
    moons.forEach((moon, i) => {
      const angle = moonAngle + (i * TAU) / n, up = sin(angle), depth = (up + 1) / 2, spread = 0.55 + 0.45 * t, y = big.world.y + up * flat * spread;
      moon.world.a = here;
      place(moon, big.world.x + cos(angle) * rx * spread, y, (moon.button.href ? 46 : 56) * screenScale() * (0.5 + 0.68 * depth) * zoom,
        depth > 0.5 ? 5010 + round(depth * 10) : 4900 + round(depth * 40)); // the large planet is at 5000
      pose(moon.world, cos(angle), up, 0.7 + 0.4 * depth);
      placeName(moon, (0.7 + 0.3 * depth) * here, y < big.world.y); // names of the moons at the back go above them
      worlds.push(moon.world);
      names.push(moon.name);
    });
  }

  /* ---------- looking around ---------- */
  /* Drag to turn, scroll to fly closer or away. A small turn springs back by itself; after a larger one you stay where
     you are, until you press Back, Escape or a letter. */
  const goal = { el: 0, zoom: 1 };
  let spin = 0, pull = null, dragged = false, near = 0; // spin: how fast you set everything turning, near: how far you have scrolled towards the planet you point at
  const away = () => abs(goal.el) > 0.07 || abs(log(goal.zoom)) > 0.07;

  function settle() {
    Object.assign(goal, { el: 0, zoom: 1 });
    near = 0;
  }
  function follow() {
    const free = !open && away();
    if (!pull && !free && !open) goal.el = 0;
    body.classList.toggle("free", free);
    view.free = glide(view.free, free ? 1 : 0, 0.22);
    camera.el = glide(camera.el, goal.el, 0.16);
    camera.zoom = exp(glide(log(camera.zoom), log(goal.zoom), age < 2.5 ? 0.42 : 0.2));
    camera.sway = SWAY * (0.65 * sin(view.time * 0.21) + 0.35 * sin(view.time * 0.13 + 1));
    orbit.roll = -0.05 + 0.006 * sin(view.time * 0.17);
    view.push = view.push.map((p) => glide(p / 60, 0, 0.34) * 60); // the brushed dots drift back
    if (!pull) spin = glide(spin, 0, 0.7);
  }
  function turn(by) {
    open ? (moonAngle += by) : (orbit.ang += by);
    camera.az += by;
  }

  addEventListener("pointermove", (e) => {
    const { mouse, push } = view, dx = e.clientX - mouse.x, dy = e.clientY - mouse.y;
    if (choices.motion && mouse.x > -900) {
      const [x, y] = [push[0] + dx * 0.5, push[1] + dy * 0.5], most = min(1, (innerHeight * 0.045) / (hypot(x, y) || 1));
      view.push = [x * most, y * most];
      wake();
    }
    Object.assign(mouse, { x: e.clientX, y: e.clientY });
    if (!pull || (!dragged && hypot(e.clientX - pull.fromX, e.clientY - pull.fromY) < 6)) return;
    const seconds = max(0.008, (e.timeStamp - pull.t) / 1000), by = -(e.clientX - pull.x) / (open ? innerWidth * 0.3 : orbit.rx * 1.5); // things at the front follow your hand
    dragged = true;
    root.classList.add("pulling");
    turn(by);
    spin = spin * 0.6 + (by / seconds) * 0.4;
    goal.el = clamp(goal.el + (e.clientY - pull.y) * 0.0035, open ? -0.8 : -1.1, open ? 0.75 : 0.95);
    Object.assign(pull, { x: e.clientX, y: e.clientY, t: e.timeStamp });
    wake();
  });
  addEventListener("pointerdown", (e) => {
    dragged = false;
    if (e.button || e.target.closest?.("#ui > *, #back, #links, #settings, #wheel")) return;
    pull = { x: e.clientX, y: e.clientY, fromX: e.clientX, fromY: e.clientY, t: e.timeStamp };
    spin = 0;
  });
  for (const type of ["pointerup", "pointercancel", "blur"]) addEventListener(type, (e) => {
    if (pull && e.timeStamp - pull.t > 90) spin = 0; // you held still before letting go
    pull = null;
    root.classList.remove("pulling");
    setTimeout(() => (dragged = false)); // if no click came after it, the next one counts
  });
  addEventListener("dragstart", (e) => { if (e.target.closest?.(".planet")) e.preventDefault(); });
  addEventListener("click", (e) => { if (dragged) { dragged = false; e.preventDefault(); e.stopPropagation(); } }, true); // a drag is not a click
  addEventListener("wheel", (e) => {
    if (e.ctrlKey || e.target.closest?.("#settings, #found")) return;
    const by = clamp(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160), on = !open && e.target.closest?.("#orbit .planet");
    if (on && by < 0) { // towards a planet: you land on it
      near -= by;
      if (near > 260) openFolder(planets.findIndex((p) => p.button === on));
    } else if (open && by > 0 && goal.zoom >= 1.45) closeFolder(); // away from a folder: you leave it
    else goal.zoom = clamp(goal.zoom * exp(by * 0.0011), open ? 0.6 : 0.42, open ? 1.5 : 2.3);
    wake();
  }, { passive: true });
  root.addEventListener("pointerleave", () => Object.assign(view.mouse, { x: -999, y: -999 }));

  /* ---------- the search bar ---------- */
  /* It also finds your own links: they show under the bar while you type, and their planets take shape. Enter searches
     the web, or opens an address. Down and Enter opens the first link. */
  const links = folders.flatMap((folder, planet) => [
    ...(folder.links || []).map((l) => ({ ...l, planet, place: folder.name })),
    ...(folder.groups || []).flatMap((g) => g.links.map((l) => ({ ...l, planet, place: g.name === l.name ? folder.name : g.name }))),
  ]);
  const plain = (text) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  let calling = false; // you are typing something that is on one of the planets

  function lookFor() {
    const text = plain(form.q.value.trim()), score = (l) => { // 3: the name starts with it, 2: one of its words does, 1: its folder or address does
      const name = plain(l.name);
      return name.startsWith(text) ? 3 : name.split(/[\s.-]+/).some((w) => w.startsWith(text)) ? 2 : text.length > 1 && [plain(l.place), plain(folders[l.planet].name), l.url.replace(/^https?:\/\/(www\.)?/, "")].some((w) => w.startsWith(text)) ? 1 : 0;
    };
    const hits = text ? links.map((l) => [score(l), l]).filter(([s]) => s).sort((a, b) => b[0] - a[0]).slice(0, 5).map(([, l]) => l) : [];
    calling = hits.length > 0;
    planets.forEach((p, i) => (p.called = hits.some((l) => l.planet === i)));
    found.replaceChildren(...hits.map((l) => {
      const a = Object.assign(document.createElement("a"), { href: l.url, textContent: l.name });
      a.append(Object.assign(document.createElement("small"), { textContent: l.place }));
      return a;
    }));
    wake();
  }
  /* "example.com/page" or "localhost:3000", but not "3.5" or "what is node.js used for" */
  function addressIn(text) {
    if (/^https?:\/\/\S+$/i.test(text)) return text;
    return /^(localhost|([\w-]+\.)+[a-z]{2,})(:\d+)?([/?#]\S*)?$/i.test(text) && !/\.(js|py|ts|md|txt|css|html|json|exe|pdf|lua)$/i.test(text) ? "https://" + text : "";
  }
  function emptySearch() {
    form.q.value = "";
    lookFor();
  }

  document.title = settings.title;
  back.append(settings.backText);
  form.action = settings.searchUrl;
  form.q.placeholder = settings.searchText;
  for (const [name, value] of Object.entries(settings.searchOptions || {})) form.append(Object.assign(document.createElement("input"), { type: "hidden", name, value }));
  if (settings.searchInNewTab) form.target = "_blank"; // the start page stays where it is, with an empty search bar
  form.addEventListener("submit", (e) => {
    const text = form.q.value.trim(), address = addressIn(text);
    if (!text || address) e.preventDefault();
    if (address) Object.assign(document.createElement("a"), { href: address, target: form.target, rel: "noopener" }).click();
    if (settings.searchInNewTab) setTimeout(emptySearch, 50);
  });
  form.q.addEventListener("input", lookFor);
  found.addEventListener("click", () => setTimeout(emptySearch, 50));

  /* ---------- the keyboard ---------- */
  addEventListener("keydown", (e) => {
    const typing = e.target === form.q, listed = [...found.children], at = listed.indexOf(document.activeElement);
    if (e.key === "Escape") {
      if (open) closeFolder();
      else if (away()) goHome();
      else if (form.q.value) emptySearch(), form.q.focus();
    } else if (e.altKey && /^Digit[1-9]$/.test(e.code)) { // Alt and a number: that folder
      const i = +e.code[5] - 1;
      if (folders[i]) e.preventDefault(), openFolder(i);
    } else if (e.ctrlKey || e.altKey || e.metaKey) return;
    else if ((typing || at >= 0) && listed.length && /^Arrow(Down|Up)$/.test(e.key)) {
      e.preventDefault();
      (listed[at + (e.key === "ArrowDown" ? 1 : -1)] || form.q).focus();
    } else if (open && /^[1-9]$/.test(e.key)) (linkRow.children[e.key - 1] || moons[e.key - 1]?.button)?.click(); // a number: that link
    else if (open && /^Arrow/.test(e.key)) {
      const row = linkRow.contains(document.activeElement) ? [...linkRow.children] : moons.map((m) => m.button), way = /Right|Down/.test(e.key) ? 1 : -1, now = row.indexOf(document.activeElement);
      e.preventDefault();
      row[(now < 0 ? (way > 0 ? 0 : row.length - 1) : now + way + row.length) % row.length]?.focus();
    } else if (!typing && e.key.length === 1 && e.key !== " " && !e.target.closest?.("#settings")) { // a letter: you want to search
      goHome();
      form.q.focus();
    }
  });
  function goHome() {
    closeFolder();
    settle();
    wake();
  }
  back.addEventListener("click", goHome);
  folderView.querySelector(".shade").addEventListener("click", closeFolder);
  moonBox.addEventListener("click", (e) => { if (e.target === moonBox) closeFolder(); });

  /* ---------- one frame ---------- */
  function draw(moving) {
    const { gl } = SPATIUM, ratio = min(devicePixelRatio || 1, 2) * (view.quality < 1 ? 0.5 + view.quality / 2 : 1), key = [innerWidth, innerHeight, ratio].join();
    Object.assign(view, { moving, gliding: false, W: innerWidth, H: innerHeight, ratio, settling: !moving || key !== view.key, key }); // settling: the buttons must be exactly right when nothing moves
    age += view.dt;

    if (!moving && choices.motion) view.flow = 0; // you left: stop at once
    const flow = (view.flow = glide(view.flow ?? (moving ? 1 : 0), moving ? 1 : 0, 0.18)); // turning motion off lets things glide to a stop
    view.time += view.dt * flow;
    follow();
    speed = glide(speed, paused || calling ? 0 : 1, 0.18);
    moonSpeed = glide(moonSpeed, moonsPaused ? 0 : 1, 0.18);
    orbit.ang += ((view.dt * TAU) / 170) * flow * speed; // once around the clock in 170 seconds
    moonAngle += ((view.dt * TAU) / 80) * flow * moonSpeed;
    if (!pull) turn(spin * view.dt);
    // the flight to a folder takes 0.9 seconds: it starts gently and lands gently
    const step = choices.motion ? view.dt / 0.9 : 1;
    view.fly = open ? min(1, view.fly + step) : max(0, view.fly - step);
    view.open = view.fly ** 3 * (view.fly * (view.fly * 6 - 15) + 10);
    if (view.fly !== +open) view.gliding = true;
    if (big && !open && !view.fly) emptyFolder(); // the camera is back

    const worlds = [], names = [], k = layout();
    lens = SPATIUM.lens();
    lens.cy += (view.H * 0.5 - lens.cy) * 0.8 * view.free; // when you look around, the clock comes to the middle of the window
    view.flyFrom = target.from ? [target.x ?? target.from[0], target.y ?? target.from[1]] : [orbit.cx, orbit.cy];
    if (view.open < 1) placeHome(k, worlds, names);
    if (big && view.open > 0) placeFolder(worlds, names);
    if (!gl) return !view.gliding;

    const w = round(view.W * ratio), h = round(view.H * ratio);
    if (gl.canvas.width !== w || gl.canvas.height !== h) Object.assign(gl.canvas, { width: w, height: h });
    gl.viewport(0, 0, w, h);
    gl.clearColor(...stage.back, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const done = sky.draw(view, lens);
    if (!stage.ready()) return false;
    const inFront = (world) => world.z > 102; // closer to you than the clock
    stage.show(worlds.filter((world) => !inFront(world)), view);
    stage.showClock($("clock"), max(0, 1 - view.open * 2), view, lens);
    stage.show(worlds.filter(inFront), view);
    stage.showNames(names, view);
    return done && !view.gliding;
  }

  /* ---------- when to draw ---------- */
  /* Things move only while you can see them: the tab is open and Zen is the window in front. When you are busy in another
     part of Zen, such as the address bar, they move on at half the pace of drawing. While nothing moves, nothing is
     drawn, apart from what must finish or what you just did. */
  const seen = () => !document.hidden && (document.hasFocus() || !root.matches(":-moz-window-inactive"));
  const moves = () => choices.motion && seen();
  let asked = 0, last = 0, skipped = false, slow = 0, counted = 0;

  function loop(now) {
    asked = 0;
    const moving = moves();
    if (moving && !document.hasFocus() && !view.gliding && (skipped = !skipped)) return wake();
    view.dt = last ? min(0.05, (now - last) / 1000) : 0.016;
    if (moving && last && document.hasFocus()) keepUp(now - last);
    SPATIUM.frames = (SPATIUM.frames || 0) + 1; // read by the tests
    let done = true;
    try {
      done = draw(moving);
    } catch (problem) { // a graphics card that can't run the programs
      console.warn("Spatium shows plain planets:", problem);
      withoutDots();
    }
    last = moving || !done ? now : 0;
    if (moving || !done) wake();
  }
  function wake() {
    asked = asked || requestAnimationFrame(loop);
  }
  /* A computer that can't keep up gets fewer dots and a coarser picture, in at most three steps. */
  function keepUp(ms) {
    if (age < 3 || ms > 400) return;
    slow += ms > 27;
    if (++counted < 120) return;
    if (slow > 70 && view.quality > 0.4) view.quality -= 0.2;
    slow = counted = 0;
  }

  function look() { // you left or came back
    if (!moves()) {
      sky?.calm();
      view.push = [0, 0];
    }
    wake();
  }
  for (const type of ["blur", "focus"]) addEventListener(type, look);
  document.addEventListener("visibilitychange", look);
  /* Nothing tells the page when Zen comes to the front while you are in the address bar, so it asks now and then. */
  setInterval(() => { if (!asked && moves()) wake(); }, 700);
  for (const type of ["resize", "mouseover", "mouseout", "focusin", "focusout", "keydown", "pointerdown"]) addEventListener(type, wake);
  document.fonts?.ready.then(() => { view.key = fit.key = ""; for (const p of planets) p.name.window = ""; wake(); });

  /* Without a graphics card: plain grey planets, from style.css. */
  function withoutDots() {
    SPATIUM.gl = sky = stage = null;
    body.classList.add("nogl");
    wake();
  }
  /* The card can be reset, for example after sleep. Everything on it is gone then, so start again. */
  $("space").addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (stage) withoutDots(); });
  $("space").addEventListener("webglcontextrestored", () => location.reload());

  /* ---------- the settings wheel ---------- */
  const wheel = $("wheel"), panel = $("settings");
  const showPanel = (on) => {
    panel.hidden = !on;
    wheel.setAttribute("aria-expanded", on);
  };
  wheel.addEventListener("click", () => showPanel(panel.hidden));
  addEventListener("pointerdown", (e) => { if (!e.target.closest?.("#settings, #wheel")) showPanel(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { showPanel(false); wheel.focus(); e.stopImmediatePropagation(); } }, true);
  function applyChoices() {
    root.classList.toggle("still", !choices.motion); // turns off the fades in style.css
    panel.querySelector("[name=shooting]").disabled = !choices.motion;
  }
  for (const box of panel.querySelectorAll("input")) {
    box.checked = choices[box.name];
    box.addEventListener("change", () => {
      choices[box.name] = box.checked;
      SPATIUM.saveChoices();
      applyChoices();
      wake();
    });
  }

  applyChoices();
  if (choices.motion) camera.zoom = 1.5; // you arrive from a little farther away
  wake();
})();

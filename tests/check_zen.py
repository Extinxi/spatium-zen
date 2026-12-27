#!/usr/bin/env python3
"""Checks Spatium in a real Zen Browser. Usage:  python tests/check_zen.py /path/to/zen [page] [ways] [motion] [layout] [colours]

  page     every folder opens and closes, planets and rings can be clicked, the mouse doesn't move the view
  ways     dragging, scrolling, the keyboard and the search bar do what they should, and you always find back
  motion   everything stops when you change tabs or use the settings wheel, and starts again; in the address bar it moves on
  layout   at 44 points of the turn, in seven window shapes, no planet or name covers anything
  colours  opens Zen's menus, settings and built-in pages and looks for white areas and unreadable text

Without a name, all five run. Set MOZ_HEADLESS=1 to see no windows. On a server, start it with xvfb-run -s "-screen 0 2000x1950x24".
"""
import json
import sys
from zen_driver import ROOT, Zen

AUDIT = (ROOT / "tests/audit.js").read_text(encoding="utf-8")
MAIN = "const main = () => [...Services.wm.getEnumerator('navigator:browser')].find((w) => !w.document.documentElement.hasAttribute('zen-little-window'));"
SHAPES = [(1080, 1900), (1920, 1080), (1400, 900), (1280, 720), (960, 1060), (2000, 1000), (700, 1000)]
PAGES = ["about:preferences", "about:preferences#privacy", "about:addons", "about:config", "about:profiles", "about:support",
         "about:processes", "about:about", "about:downloads"]
# main buttons are white with black text on purpose, and so are switches that are on
INTENDED = ("button-background", "button#", "zen-settings-button-primary", "toggle-button", "primary")


def check_page(zen):
    r = json.loads(zen.run("""
      const out = {}, planets = [...document.querySelectorAll('#orbit .planet')], view = () =>
        ['#space', '#orbit', '#ui'].map((s) => getComputedStyle(document.querySelector(s)).transform).join();
      const before = view();
      for (let i = 0; i < 20; i++) document.dispatchEvent(new MouseEvent('mousemove', { clientX: i * 40, clientY: i * 30, bubbles: true }));
      await sleep(200);
      out.still = before === view();
      out.webgl = !document.body.classList.contains('nogl');
      out.unclickable = planets.filter((p) => { const r = p.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('.planet') !== p; }).length;
      out.rings = planets.filter((p) => { // a point on the ring, beside the planet
        if (!p.classList.contains('ringed')) return false;
        const r = p.getBoundingClientRect(), t = parseFloat(p.style.getPropertyValue('--tilt')) || 0, d = r.width * 0.95;
        return [-1, 1].every((side) => document.elementFromPoint(r.x + r.width / 2 + side * d * Math.cos(t), r.y + r.height / 2 + side * d * Math.sin(t))?.closest('.planet') !== p);
      }).length;
      out.folders = {};
      for (const p of planets) {
        p.click(); await sleep(120);
        out.folders[p.getAttribute('aria-label')] = document.querySelectorAll('#moons .planet').length - 1;
        dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); await sleep(60);
      }
      out.closed = false;
      for (let i = 0; i < 60 && !out.closed; i++) { // the camera flies back first, which takes longer on a slow computer
        await sleep(100);
        out.closed = !document.body.classList.contains('open') && !document.querySelector('#moons .planet');
      }
      return JSON.stringify(out);"""))
    print("  ", r)
    problems = [k for k in ("still", "closed", "webgl") if not r[k]]
    problems += [f"{n} has no moons" for n, c in r["folders"].items() if c < 1]
    if r["rings"]:
        problems.append(f"{r['rings']} rings can't be clicked")
    return problems + ([f"{r['unclickable']} planets can't be clicked"] if r["unclickable"] else [])


def check_ways(zen):
    r = json.loads(zen.run("""
      const out = {}, $ = (s) => document.querySelector(s), q = $('#search input'), has = (c) => document.body.classList.contains(c), { camera } = SPATIUM;
      const key = (k, more = {}, at = document.activeElement || document.body) => at.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...more }));
      const mouse = (type, x, y) => document.elementFromPoint(x, y).dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0 }));
      const type = (text) => { q.value = text; q.dispatchEvent(new Event('input')); }, seen = (e) => getComputedStyle(e).visibility === 'visible';
      const W = innerWidth, H = innerHeight, until = async (what) => { for (let i = 0; i < 60 && !what(); i++) await sleep(100); return !!what(); };
      out['at first the search bar shows and Back does not'] = seen($('#search')) && !seen($('#back'));
      const empty = [[W / 2, H - 30], [W * 0.3, H - 20], [W * 0.7, H - 20], [20, H - 20]].find(([x, y]) => !document.elementFromPoint(x, y).closest('.planet'));
      const drag = async (dx, dy) => { const [x, y] = empty; mouse('pointerdown', x, y); for (let i = 1; i <= 10; i++) { mouse('pointermove', x + dx * i / 10, Math.min(H - 2, y + dy * i / 10)); await sleep(16); } mouse('pointerup', x, y); };
      const az = camera.az; await drag(90, 0); await sleep(300);
      out['dragging sideways turns it'] = Math.abs(camera.az - az) > 0.05 && !has('free');
      await drag(0, -160);
      out['dragging up lifts you out, and Back appears'] = await until(() => has('free') && seen($('#back')) && !seen($('#search')));
      $('#back').click();
      out['Back brings you home'] = await until(() => !has('free') && seen($('#search')) && Math.abs(camera.el) < 0.01);
      const scroll = (dy, at = document.body) => at.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, bubbles: true }));
      for (let i = 0; i < 4; i++) scroll(100);
      out['scrolling flies away'] = await until(() => has('free') && camera.zoom > 1.3);
      key('Escape', {}, document.body);
      out['Escape brings you home'] = await until(() => !has('free') && Math.abs(camera.zoom - 1) < 0.01);
      const first = $('#orbit .planet'); for (let i = 0; i < 4; i++) scroll(-100, first);
      out['scrolling towards a planet lands on it'] = await until(() => has('open'));
      key('z', {}, document.body);
      out['a letter goes back to the search bar'] = await until(() => !has('open') && document.activeElement === q);
      key('2', { altKey: true, code: 'Digit2' });
      out['Alt and 2 opens the second folder'] = await until(() => has('open') && $('#foldername').textContent === SPATIUM.folders[1].name && document.activeElement === $('#back'));
      out['links are real links'] = [...document.querySelectorAll('#moons .planet')].every((m) => m.href === 'https://example.com/' || m.href === 'https://example.org/');
      key('ArrowRight');
      out['arrows go from link to link'] = document.activeElement === $('#moons .planet');
      key('Escape'); await until(() => !has('open') && !$('#moons .planet'));
      type('example link 2'); await sleep(200);
      out['the search bar finds your links'] = $('#found a')?.href === 'https://example.org/' && q.getBoundingClientRect().bottom < $('#found a').getBoundingClientRect().top;
      q.focus(); key('ArrowDown');
      out['Down goes to the first link'] = document.activeElement === $('#found a');
      type('zzz'); out['nothing is made up'] = !$('#found a');
      const went = []; const real = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { went.push(this.href); };
      const enter = async (text) => { type(text); const e = new Event('submit', { cancelable: true, bubbles: true }); $('#search').dispatchEvent(e); await sleep(80); return e.defaultPrevented; };
      const stopped = [await enter('example.com/page'), await enter('what is node.js'), await enter('3.5'), await enter('start.js'), await enter('')];
      HTMLAnchorElement.prototype.click = real;
      out['an address opens, words are searched for'] = went.join() === 'https://example.com/page' && stopped.join() === 'true,false,false,false,true';
      return JSON.stringify(out);"""))
    for what, right in r.items():
        print("  ", "ok " if right else "NO ", what)
    return [what for what, right in r.items() if not right]


def check_motion(zen):
    problems = []
    frames = lambda: zen.run("const f = SPATIUM.frames; await sleep(700); return SPATIUM.frames - f")

    def expect(what, moving):
        seen = frames()
        print(f"   {what}: {seen} frames in 0.7 seconds")
        if (seen > 3) != moving:
            problems.append(f"{what}: {seen} frames")

    focus = "const w = main(); w.focus(); w.gBrowser.selectedBrowser.focus(); await sleep(400); return 1"
    zen.run(MAIN + focus, browser=True)
    expect("on the page", True)
    zen.run(MAIN + "main().gURLBar.focus(); await sleep(400); return 1", browser=True)
    expect("in the address bar", True)
    zen.run(MAIN + focus, browser=True)
    expect("back on the page", True)
    zen.run(MAIN + "const b = main().gBrowser; b.selectedTab = b.addTrustedTab('about:blank'); await sleep(600); return 1", browser=True)
    expect("another tab is open", False)
    zen.run(MAIN + "const b = main().gBrowser; b.removeTab(b.selectedTab); await sleep(300);" + focus, browser=True)
    expect("back from the other tab", True)
    switch = "document.getElementById('wheel').click(); document.querySelector('#settings [name=motion]').click(); await sleep(2500); return 1"
    zen.run(switch)
    expect("motion turned off", False)
    zen.run("document.querySelector('#orbit .planet').click(); await sleep(1500); return 1")
    expect("a folder opened with motion off", False)
    zen.call("WebDriver:Refresh", {})
    zen.run("await sleep(5000); return 1")
    expect("still off after a reload", False)
    zen.run(switch)
    expect("motion turned on again", True)
    return problems


def check_layout(zen):
    problems = []
    for w, h in SHAPES:
        zen.run("window.resizeTo(args[0], args[1]); window.moveTo(0, 0); await sleep(700); return 1", w, h, browser=True)
        size, bad = zen.run("""
          const bad = {}, box = (e) => e.getBoundingClientRect(), count = (k) => (bad[k] = (bad[k] || 0) + 1);
          const overlap = (a, b, slack) => a.left < b.right - slack && a.right > b.left + slack && a.top < b.bottom - slack && a.bottom > b.top + slack;
          for (let k = 0; k < 44; k++) {
            SPATIUM.orbit.ang = (k / 44) * Math.PI * 2;
            for (const f = SPATIUM.frames; SPATIUM.frames < f + 2;) await sleep(8);
            const ui = ['clock', 'date', 'searchbox', 'wheel'].map((id) => [id, box(document.getElementById(id))]);
            const all = [...document.querySelectorAll('#orbit .planet')].map((e) => {
              const ball = box(e), n = box(e.querySelector('.label')); // names are pushed back inside the window, as in placeName()
              const push = Math.max(0, 4 - n.left) - Math.max(0, n.right - innerWidth + 4);
              return [ball, { left: n.left + push, right: n.right + push, top: n.top, bottom: n.bottom }];
            });
            all.forEach(([ball, name], i) => {
              for (const [id, r] of ui) { if (overlap(ball, r, 4)) count('planet on ' + id); if (overlap(name, r, 2)) count('name on ' + id); }
              if (name.left < 0 || name.right > innerWidth || name.bottom > innerHeight || ball.top < 0) count('outside the window');
              for (const [ball2, name2] of all.slice(i + 1)) { if (overlap(name, name2, 2)) count('name on name'); if (overlap(name, ball2, 3) || overlap(ball, name2, 3)) count('name on planet'); }
            });
          }
          return [innerWidth + 'x' + innerHeight, bad];""")
        print(f"   {size}: {bad or 'clear'}")
        problems += [f"{size} {k} x{n}" for k, n in bad.items()]
    return problems


def check_colours(zen):
    found = []

    def audit(code, *args):
        for line in zen.run(MAIN + AUDIT + code, *args, browser=True):
            if line.startswith("="):
                print("  ", line[1:])
            elif "LOWTEXT" in line or not any(ok in line for ok in INTENDED):
                found.append(line)

    audit("""if (!main()) { OpenBrowserWindow(); await sleep(3000); }
      const out = []; for (const w of Services.wm.getEnumerator('navigator:browser')) audit(w, 'window', out); return out;""")
    audit("""const w = main(), out = []; w.gZenUIManager.showToast('zen-share-link-copied-toast', { timeout: 1500 });
      await sleep(1000); audit(w, 'message', out); return out;""")
    audit("""const w = main(), d = w.document, out = [], skip = /pictureinpicture|drag|autoscroll/i; let opened = 0;
      for (const p of d.querySelectorAll('panel[id], menupopup[id]')) {
        if (p.parentElement?.closest('menupopup') || skip.test(p.id)) continue;
        try {
          p.openPopup(d.getElementById('browser'), { position: 'overlap', x: 60, y: 60 });
          for (let i = 0; i < 8 && p.state !== 'open'; i++) await sleep(25);
          if (p.state === 'open') {
            opened++;
            const only = { querySelectorAll: (q) => [p, ...p.querySelectorAll(q)], createElementNS: (...a) => d.createElementNS(...a) };
            audit({ document: only, getComputedStyle: (e) => w.getComputedStyle(e) }, p.id, out);
          }
          p.hidePopup();
        } catch (e) {}
      }
      return ['=' + opened + ' menus and panels opened', ...out];""")
    audit("""const s = main().ZenSettings.open(), out = []; await sleep(2000);
      const tabs = [...s.document.querySelectorAll('.zen-settings-category[data-pane]')];
      for (const t of tabs) { t.click(); await sleep(350); audit(s, 'settings', out); }
      s.close(); return ['=' + tabs.length + ' settings pages opened', ...out];""")
    for url in PAGES:
        audit("""const w = main(), out = [], t = w.gBrowser.addTrustedTab(args[0]); w.gBrowser.selectedTab = t; await sleep(1300);
          audit(t.linkedBrowser.contentWindow, args[0], out); w.gBrowser.removeTab(t); return ['=' + args[0] + ' opened', ...out];""", url)
    return found


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    checks = {"page": check_page, "ways": check_ways, "motion": check_motion, "layout": check_layout, "colours": check_colours}
    problems = []
    for name in sys.argv[2:] or checks:
        print(name)
        with Zen(sys.argv[1], port=2830 + list(checks).index(name)) as zen:
            zen.open((zen.profile / "chrome/spatium/index.html").as_uri())
            zen.run("await sleep(4000); return 1")
            problems += [f"{name}: {p}" for p in checks[name](zen)]
    print("\nAll checks passed." if not problems else "\nProblems:\n  " + "\n  ".join(problems))
    sys.exit(bool(problems))


if __name__ == "__main__":
    main()

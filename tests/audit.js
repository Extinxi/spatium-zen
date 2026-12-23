/**
 * audit.js: looks for the two mistakes a black theme can make.
 *
 *   BRIGHT   a surface that is light (a white box, a bar that kept the page's colour)
 *   LOWTEXT  text that is almost the same colour as what is behind it
 *
 * check_zen.py runs this inside Zen's own windows and pages. It works out the real colour behind each
 * element by stacking the see-through backgrounds of everything around it.
 */
function audit(win, name, out) {
  const cv = win.document
    .createElementNS("http://www.w3.org/1999/xhtml", "canvas")
    .getContext("2d", { willReadFrequently: true });
  cv.canvas.width = cv.canvas.height = 1;
  const rgba = (c) => {
    cv.clearRect(0, 0, 1, 1);
    cv.fillStyle = "#000";
    cv.fillStyle = c;
    cv.fillRect(0, 0, 1, 1);
    const d = cv.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  };
  const lum = (c) => 0.2126 * (c[0] / 255) ** 2.2 + 0.7152 * (c[1] / 255) ** 2.2 + 0.0722 * (c[2] / 255) ** 2.2;
  const id = (e) =>
    e.localName +
    (e.id ? "#" + e.id : "") +
    (typeof e.className == "string" && e.className ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
  const par = (e) => e.assignedSlot || e.parentElement || e.getRootNode()?.host;
  function bgOf(e) {
    let acc = [0, 0, 0, 0];
    while (e) {
      const s = win.getComputedStyle(e);
      if (s.backgroundClip === "text") {
        e = par(e); // this background only colours the letters
        continue;
      }
      const cs = [s.backgroundColor];
      const g = s.backgroundImage;
      if (g && g.includes("gradient")) {
        const m = g.match(/(rgba?\([^)]*\)|color\([^)]*\)|oklab\([^)]*\)|oklch\([^)]*\))/g);
        if (m) cs.unshift(m[m.length - 1]);
      }
      for (const c of cs) {
        const b = rgba(c),
          a = acc[3] + b[3] * (1 - acc[3]);
        if (b[3] > 0 && a > 0) {
          for (let i = 0; i < 3; i++) acc[i] = (acc[i] * acc[3] + b[i] * b[3] * (1 - acc[3])) / a;
          acc[3] = a;
        }
      }
      if (acc[3] > 0.98) break;
      e = par(e);
    }
    return acc;
  }
  const seen = new Set();
  (function walk(root) {
    for (const e of root.querySelectorAll("*")) {
      if (e.openOrClosedShadowRoot) walk(e.openOrClosedShadowRoot);
      const r = e.getBoundingClientRect();
      if (
        r.width < 6 ||
        r.height < 6 ||
        r.right < 0 ||
        r.bottom < 0 ||
        !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      )
        continue;
      const s = win.getComputedStyle(e);
      const own = rgba(s.backgroundColor);
      const g = s.backgroundImage.includes("gradient") && s.backgroundClip != "text";
      const b = own[3] > 0.25 || g ? bgOf(e) : null;
      if (b && b[3] * lum(b) > 0.3 && r.width * r.height > 250 && s.maskImage == "none") {
        const k = "BRIGHT " + id(e) + " " + b.slice(0, 3).map(Math.round) + " text " + s.color;
        if (!seen.has(k)) {
          seen.add(k);
          out.push(name + ": " + k + " " + Math.round(r.width) + "x" + Math.round(r.height));
        }
      }
      const t =
        [...e.childNodes].some((n) => n.nodeType == 3 && n.data.trim()) ||
        (["label", "description"].includes(e.localName) && (e.value || e.getAttribute("value")));
      if (t) {
        const f = rgba(s.color),
          bb = bgOf(e);
        const L1 = lum(f) * f[3] + lum(bb) * (1 - f[3]),
          L2 = lum(bb);
        const c = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
        if (c < 2.6) {
          const k =
            "LOWTEXT " +
            id(e) +
            " < " +
            id(par(e) || e) +
            " " +
            s.color +
            " on " +
            bb.slice(0, 3).map(Math.round) +
            " c=" +
            c.toFixed(1) +
            ' "' +
            (e.textContent || e.value || "").trim().slice(0, 30) +
            '"';
          if (!seen.has(k)) {
            seen.add(k);
            out.push(name + ": " + k);
          }
        }
      }
    }
  })(win.document);
}

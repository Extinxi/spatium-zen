#!/usr/bin/env python3
"""Writes chrome/spatium-icons.css: every symbol of the browser window, once as dots and once as a line.

    python tools/make_icons.py

A symbol is the d of an SVG path in a box of 24 by 24. The rules in spatium-browser.css use it as var(--line-NAME).
Besides the symbols there is a galaxy and a sky of stars, for what lies behind menus and tabs.
"""
import math
import random
from pathlib import Path
from urllib.parse import quote

ICONS = {
    "back": "M19 12H5M11 6l-6 6 6 6", "forward": "M5 12h14M13 6l6 6-6 6", "reload": "M19 12a7 7 0 1 1-2.2-5.1M19 4v4.6h-4.6",
    "close": "M6 6l12 12M18 6L6 18", "plus": "M12 5v14M5 12h14", "sidebar": "M4 5h16v14H4zM9.5 7v10", "menu": "M5 7h14M5 12h14M5 17h14",
    "right": "M9 6l6 6-6 6", "down": "M6 9l6 6 6-6", "search": "M10.5 5a5.5 5.5 0 1 0 .01 0M15 15l5 5", "window": "M4 5h16v14H4zM6 9.500h12",
    "mask": "M3 9c5-2 13-2 18 0-1 7-6 8-9 4-3 4-8 3-9-4z", "history": "M12 4a8 8 0 1 0 .01 0M12 8v4l3 2", "star": "M12 4l2.4 5 5.4.7-4 3.8 1 5.4-4.8-2.7-4.8 2.7 1-5.4-4-3.8 5.4-.700z",
    "download": "M12 4v11M7 11l5 5 5-5M5 20h14", "key": "M8 8a4 4 0 1 0 .01 0M12 12h8M18 14.500v2", "piece": "M5 8h4a2.2 2.2 0 1 1 4 0h5v4a2.2 2.2 0 1 1 0 4v4H5z",
    "print": "M7 9V4h10v5M5 9h14v7H5zM8 14h8v6H8z", "save": "M5 5h11l3 3v11H5zM8 5v5h7M8 19v-5h8v5", "translate": "M4 6h9M8.5 3.500v2M12 6c-1 4-4 6-8 8M6 9c1 2 3 4 5 5M12 20l4-9 4 9M14 17h4",
    "find": "M6 3h8l4 4v3M6 3v18h4M14 12a3.5 3.5 0 1 0 .01 0M16.5 18.500l3 3", "minus": "M5 12h14", "full": "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
    "sliders": "M4 8h8M18 8h2M15 5.500v5M4 16h2M12 16h8M9 13.500v5", "help": "M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 18h.01", "shelf": "M5 4v16M10 4v16M14 5l5 15",
    "split": "M4 5h16v14H4zM12 7v10", "folder": "M3 6h6l2 2h10v11H3z", "copy": "M8 8h12v12H8zM4 16V4h12", "pin": "M9 4h6l-1 6 3 3H7l3-3zM12 15v6",
    "sound": "M4 10v4h4l5 4V6L8 10zM17 9c1.5 2 1.5 4 0 6", "mute": "M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4", "trash": "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13",
    "pen": "M5 19l1-4L16 5l3 3L9 18z", "link": "M10 14l4-4M9 10l-3 3a3 3 0 0 0 5 5l3-3M15 14l3-3a3 3 0 0 0-5-5l-3 3", "share": "M12 15V4M8 8l4-4 4 4M5 12v8h14v-8",
    "lock": "M6 11h12v9H6zM8.5 9V8a3.5 3.5 0 0 1 7 0v1", "shield": "M12 3l8 3c0 7-3 12-8 15-5-3-8-8-8-15z", "undo": "M8 5L4 9l4 4M4 9h9a5 5 0 0 1 0 10H9",
    "code": "M8 8l-4 4 4 4M16 8l4 4-4 4", "moon": "M17 14a7 7 0 1 1-7-10 6 6 0 0 0 7 10z", "half": "M12 4a8 8 0 1 0 .01 0M12 7v10", "image": "M4 5h16v14H4zM6 16l3-4 3 3 3-3 3 4",
    "exit": "M10 4H5v16h5M10 12h10M16 8l4 4-4 4", "orbit": "M12 10a2 2 0 1 0 .01 0M12 4a8 8 0 1 0 .01 0", "play": "M8 5l11 7-11 7z", "pause": "M9 5v14M15 5v14", "next": "M6 5l9 7-9 7zM18 5v14", "prev": "M18 5l-9 7 9 7zM6 5v14",
}


# Moves a symbol to the middle of its box. "play" stays a little to the right: a triangle looks centred there.
SHIFT = {"moon": (1.7, 1), "sound": (0.9, 0), "undo": (1, 0), "piece": (-1.1, -0.4), "find": (-0.8, -0.3), "folder": (0, -0.5), "mask": (0, 0.6)}


def url(body, box="0 0 24 24"):
    return 'url("data:image/svg+xml,' + quote(f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='{box}'>{body}</svg>", safe=" ='/:;,.()<>") .replace("<", "%3C").replace(">", "%3E") + '")'


def galaxy(count=1500):
    """The sidebar's galaxy: two arms of dots, seen from above. style tilts and turns it."""
    r = random.Random(7)
    groups = {0.25: [], 0.5: [], 0.95: []}
    for i in range(count):
        core = i % 4 == 0
        far = 0.2 * r.random() ** 1.3 if core else 0.1 + 0.88 * r.random() ** 0.9
        angle = (i % 2) * math.pi + math.log(far + 0.08) * 2.6 + (r.random() + r.random() - 1) * (3 if core else 0.8)
        light = r.random() * (1.2 - far) + (0.3 if core else 0)
        groups[0.95 if light > 0.75 else 0.5 if light > 0.35 else 0.25].append(f"M{100 + 98 * far * math.cos(angle):.1f} {100 + 98 * far * math.sin(angle):.1f}h0")
    return "".join(f"<path d='{''.join(d)}' fill='none' stroke='#fff' stroke-opacity='{o}' stroke-width='{0.7 + o * 0.45:.2f}' stroke-linecap='round'/>" for o, d in groups.items())


def sky(count=210, size=420):
    """A piece of sky that can be laid side by side: about three times fewer stars for each step brighter."""
    r = random.Random(11)
    out = []
    for _ in range(count):
        light = min(1, 0.17 * (r.random() + 0.0004) ** -0.3)
        out.append(f"<circle cx='{r.random() * size:.0f}' cy='{r.random() * size:.0f}' r='{0.4 + 0.75 * light * light:.2f}' fill-opacity='{light:.2f}'/>")
    return "<g fill='#fff'>" + "".join(out) + "</g>"


def main():
    lines = ["/* Written by tools/make_icons.py. Change the symbols there, not here. */", ":root {"]
    for name, d in ICONS.items():
        both = "fill='none' stroke='#fff' stroke-linecap='round' stroke-linejoin='round'"
        move = f" transform='translate({SHIFT[name][0]} {SHIFT[name][1]})'" if name in SHIFT else ""
        lines.append(f"  --line-{name}: {url(f'''<path {both} stroke-width='1.7'{move} d='{d}'/>''')};")
    lines.append(f"  --spatium-galaxy: {url(galaxy(), '0 0 200 200')};")
    lines.append(f"  --spatium-sky: {url(sky(), '0 0 420 420')};")
    lines.append("}")
    out = Path(__file__).resolve().parent.parent / "chrome/spatium-icons.css"
    out.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    print(f"Wrote {out.name}: {len(ICONS)} symbols, {out.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()

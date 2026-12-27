#!/usr/bin/env python3
"""Quick checks that need no browser: balanced CSS, files that exist, working links in the docs, nothing loaded from the internet."""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
problems = []

for css in ROOT.glob("chrome/**/*.css"):
    text = css.read_text(encoding="utf-8")
    code = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    if "/*" in code or "*/" in code or code.count("{") != code.count("}"):
        problems.append(f"{css.name}: a comment or a brace is not closed")
    for link in re.findall(r'url\("([^"]+)"\)', code):
        if not re.match(r"(https?|about|file|data|chrome):", link) and not (css.parent / link).exists():
            problems.append(f"{css.name}: {link} does not exist")

page = ROOT / "chrome/spatium"
for link in re.findall(r'(?:src|href)="([^"]+)"', (page / "index.html").read_text(encoding="utf-8")):
    if link.startswith("http"):
        problems.append(f"index.html loads {link} from the internet")
    elif not (page / link).exists():
        problems.append(f"index.html: {link} does not exist")

# the base plate must stay neutral: only example links, and only the search engine besides them
for link in re.findall(r'url: "([^"]+)"', (page / "config.js").read_text(encoding="utf-8")):
    if not re.fullmatch(r"https://example\.(com|org|net)/", link):
        problems.append(f"config.js: {link} is not an example link")

# a moving pointer brushes everything made of dots, but never the stars: they are too far away to touch
sky = (page / "sky.js").read_text(encoding="utf-8")
if "brushed(" in sky.split("const starProgram")[1].split("`);")[0] or sky.count("brushed(") != 2:
    problems.append("sky.js: the pointer must move the dust and not the stars")

for doc in ROOT.glob("**/*.md"):
    for link in re.findall(r'\]\(([^)#\s]+)|(?:src|srcset)="([^"]+)"', doc.read_text(encoding="utf-8")):
        link = link[0] or link[1]
        if not link.startswith(("http", "mailto:")) and not (doc.parent / link).exists():
            problems.append(f"{doc.relative_to(ROOT)}: {link} does not exist")

print("\n".join(problems) or "All files are fine.")
sys.exit(bool(problems))

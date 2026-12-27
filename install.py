#!/usr/bin/env python3
"""Install, update or remove Spatium in your Zen Browser profile.

    python install.py             show what would change, write nothing
    python install.py --apply     install or update
    python install.py --remove    take Spatium out again and put your own files back

Your links in chrome/spatium/config.js are never overwritten. A theme you already had is kept
as *.before-spatium. Needs Python 3.8 or newer and nothing else.
"""
import argparse
import configparser
import filecmp
import os
import shutil
import sys
from pathlib import Path

SOURCE = Path(__file__).resolve().parent / "chrome"
BACKUP = ".before-spatium"
KEEP = Path("spatium/config.js")  # belongs to the user once it exists
MARK = "// Spatium: lets Zen read the chrome folder"
EXTRA = ("spatium-theme.css", "spatium-icons.css", "spatium-browser.css")  # loaded by userChrome.css
OLD = ("dots.css", "dots.js", "galaxy.svg", "shared.js", "universe.js", "stars.svg")  # in the spatium folder until 3.0
PREF = 'user_pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);'
MENU_MARK = "// Spatium: draws the menus itself, in place of the grey glass of Windows"
MENU_PREF = 'user_pref("widget.windows.mica.popups", 0);'

SETTINGS = [(MARK, PREF, "lets Zen read the chrome folder")]
if sys.platform == "win32":
    SETTINGS.append((MENU_MARK, MENU_PREF, "lets Spatium draw the menus"))


def zen_folder():
    """Where Zen keeps its profiles on this system."""
    home = Path.home()
    if sys.platform == "win32":
        places = [Path(os.environ.get("APPDATA", home / "AppData/Roaming")) / "zen"]
    elif sys.platform == "darwin":
        places = [home / "Library/Application Support/zen"]
    else:
        places = [home / ".zen", home / ".config/zen", home / ".var/app/app.zen_browser.zen/.zen",
                  home / ".var/app/app.zen_browser.zen/config/zen"]
    return next((p for p in places if (p / "profiles.ini").is_file()), None)


def default_profile(folder):
    """The profile Zen opens: named under [Install...], otherwise the one marked as default."""
    ini = configparser.ConfigParser(interpolation=None)
    ini.read(folder / "profiles.ini", encoding="utf-8")
    found = [ini[s]["Default"] for s in ini.sections() if s.startswith("Install") and ini[s].get("Default")]
    found += [ini[s]["Path"] for s in ini.sections() if s.startswith("Profile") and ini[s].get("Default") == "1"]
    for path in found:
        profile = folder / path  # an absolute path replaces the folder by itself
        if profile.is_dir():
            return profile
    return None


def install(profile, apply):
    chrome = profile / "chrome"
    changes = 0
    for source in sorted(p for p in SOURCE.rglob("*") if p.is_file()):
        name = source.relative_to(SOURCE)
        target = chrome / name
        if target.exists() and (name == KEEP or filecmp.cmp(source, target, shallow=False)):
            continue
        changes += 1
        print(("  write " if apply else "  would write ") + name.as_posix())
        if not apply:
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        backup = target.with_name(target.name + BACKUP)
        ours = (chrome / "spatium").is_dir() and "Spatium for Zen" in read(target)
        if target.exists() and not ours and not backup.exists() and name.parent == Path("."):
            shutil.copy2(target, backup)
            print(f"  kept your old {name.name} as {backup.name}")
        shutil.copy2(source, target)
    for name in OLD:
        if (chrome / "spatium" / name).is_file():
            changes += 1
            print(("  remove " if apply else "  would remove ") + f"spatium/{name}, which is no longer used")
            if apply:
                (chrome / "spatium" / name).unlink()
    user_js = profile / "user.js"
    for mark, pref, what in SETTINGS:
        if pref in read(user_js):
            continue
        changes += 1
        print(("  add" if apply else "  would add") + f" the setting that {what}, in user.js")
        if apply:
            text = read(user_js)
            user_js.write_text(text + ("" if not text or text.endswith("\n") else "\n") + f"{mark}\n{pref}\n", encoding="utf-8")
    if not changes:
        print("Already up to date.")
    elif not apply:
        print("Nothing was written. Run it again with --apply.")
    else:
        page = (chrome / "spatium/index.html").as_uri()
        print(f"\nDone. Restart Zen.\nStart page (put this in Settings > Home page):\n  {page}")


def remove(profile):
    chrome = profile / "chrome"
    for name in ("userChrome.css", "userContent.css"):
        target, backup = chrome / name, chrome / (name + BACKUP)
        if "Spatium for Zen" in read(target):
            target.unlink()
            print(f"  removed {name}")
        if backup.exists() and not target.exists():
            backup.rename(target)
            print(f"  put your old {name} back")
    for name in EXTRA:
        if (chrome / name).is_file():
            (chrome / name).unlink()
            print(f"  removed {name}")
    page = chrome / "spatium"
    if page.is_dir():
        if (page / "config.js").exists():
            shutil.copy2(page / "config.js", chrome / "spatium-config-backup.js")
            print("  saved your links as spatium-config-backup.js")
        shutil.rmtree(page)
        print("  removed the start page")
    user_js = profile / "user.js"
    for mark, pref, _ in SETTINGS:
        if mark in read(user_js):
            user_js.write_text(read(user_js).replace(f"{mark}\n{pref}\n", ""), encoding="utf-8")
            print(f"  removed a setting from user.js: {pref}")
    print("Done. Restart Zen.")


def read(path):
    return path.read_text(encoding="utf-8", errors="replace") if path.is_file() else ""


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    what = parser.add_mutually_exclusive_group()
    what.add_argument("--apply", action="store_true", help="write the files")
    what.add_argument("--remove", action="store_true", help="take Spatium out again")
    parser.add_argument("--profile", type=Path, help="profile folder, if the wrong one is found (see about:profiles)")
    args = parser.parse_args()
    profile = args.profile
    if not profile:
        folder = zen_folder()
        profile = folder and default_profile(folder)
    if not profile or not profile.is_dir():
        raise SystemExit("No Zen profile found. Open about:profiles in Zen, copy the Root Directory, and use --profile.")
    print(f"Zen profile: {profile}")
    remove(profile) if args.remove else install(profile, args.apply)


if __name__ == "__main__":
    main()

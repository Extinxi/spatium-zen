# Why it is built this way

**Black, white and grey only.** Colour then belongs to the pages you visit. It also makes mistakes easy to see: anything grey, blue or white in the window is a part the theme has missed.

**Real spheres instead of pictures.** The first planets were drawn pictures. They looked like stickers on top of the background, because their light came from nowhere and they couldn't turn. Now each one is calculated from the same light source as the galaxy.

**One small program per kind of planet.** A single program for all nine kinds took far too long to prepare on Windows, where the browser first translates it for the graphics driver. Now each kind is prepared in the background, and only the kinds you use.

**The view stands still.** An earlier version moved the universe with the mouse. It was distracting on a page you see many times a day. The life comes from the scene instead: a turning galaxy, drifting dust, flashes, shooting stars and comets.

**No nebula.** A version with glowing gas looked richer, but it was smoky and made the names harder to read. Clean black won.

**The outline follows the shape.** At first a circle appeared around the planet, with a gap. It ignored the rings, so it looked like a button. Now the outline lies on the edge of the planet and its ring, and pointing at the ring counts as pointing at the planet.

**The layout is searched for, not listed.** Fixed sizes for "tall" and "wide" would fail in split view and small windows. The page tests its own layout and picks one that fits.

**Links live in their own file.** You can update everything else without losing them, and you can share the theme without sharing your bookmarks.

**Plain files with no build step.** You can open any file, change it and reload. There is nothing to install, and nothing is loaded from the internet. The scripts are not modules, because Firefox blocks modules on pages opened from disk.

**A real browser as the test.** Colours in a browser theme can't be checked by reading the code. The tests open Zen's menus and settings and measure the colours that end up on screen. This is how the invisible text in Zen's messages was found.

**Source-available, not open source.** You can read, use and change everything. Uploading it elsewhere, selling it, or calling it your own is not allowed.

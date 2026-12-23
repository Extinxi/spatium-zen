# Why it is built this way

**Black, white and grey only.** Colour then belongs to the pages you visit. It also makes mistakes easy to see: anything grey, blue or white in the window is a part the theme has missed.

**Real spheres instead of pictures.** The first planets were drawn pictures. They looked like stickers on top of the background, because their light came from nowhere and they couldn't turn. Now each one is calculated and lit from the same side.

**One small program per kind of planet.** A single program for all nine kinds took far too long to prepare on Windows, where the browser first translates it for the graphics driver. Now each kind is prepared in the background, and only the kinds you use.

**The view stands still.** An earlier version moved the universe with the mouse. It was distracting on a page you see many times a day. The life comes from the scene instead: a turning galaxy, drifting stars, flashes and shooting stars.

**No haze and no glow.** A version with glowing gas looked richer, but it was smoky and made the names harder to read. The first release also had a glowing galaxy core and a slow comet. Both drew the eye to a blurry spot, so they are gone. Now the sky is crisp stars on black.

**The outline follows the shape.** At first a circle appeared around the planet, with a gap. It ignored the rings, so it looked like a button. Now the outline lies on the edge of the planet and its ring, and pointing at the ring counts as pointing at the planet.

**The layout is searched for, not listed.** Fixed sizes for "tall" and "wide" would fail in split view and small windows. The page tests its own layout and picks one that fits.

**Painted now and then, shown all the time.** Calculating every planet in every frame limited the page to 30 frames a second. Keeping finished planets on hidden sheets makes it smooth on fast screens and costs less than before.

**It stops when you look away.** Movement you don't see only uses power, and movement in the corner of your eye is distracting. The page stands still as soon as you click somewhere else.

**A base plate, not a finished page.** The folders have plain names and example links. A theme that comes with somebody else's favourites has to be cleaned out before you can use it.

**Links live in their own file.** You can update everything else without losing them, and you can share the theme without sharing your bookmarks.

**Plain files with no build step.** You can open any file, change it and reload. There is nothing to install, and nothing is loaded from the internet. The scripts are not modules, because Firefox blocks modules on pages opened from disk.

**A real browser as the test.** Colours in a browser theme can't be checked by reading the code. The tests open Zen's menus and settings and measure the colours that end up on screen. This is how the invisible text in Zen's messages was found.

**Source-available, not open source.** You can read, use and change everything. Uploading it elsewhere, selling it, or calling it your own is not allowed.

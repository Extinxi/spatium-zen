# Why it is built this way

**Black, white and grey only.** Colour then belongs to the pages you visit. It also makes mistakes easy to see: anything grey, blue or white in the window is a part the theme has missed.

**Real spheres instead of pictures.** The first planets were drawn pictures. They looked like stickers on top of the background, because their light came from nowhere and they couldn't turn. Now each one is calculated and lit by the same light.

**One small program per kind of planet.** A single program for all nine kinds took far too long to prepare on Windows, where the browser first translates it for the graphics driver. Now each kind is prepared in the background, and only the kinds that are on the page.

**The scene doesn't lean after the mouse.** Nothing follows or avoids the pointer. Only the planet you point at changes. Earlier versions moved the universe with the mouse, or let the pointer leave a path through the dots. Both were distracting on a page you see many times a day. The life comes from the scene instead: turning planets, a galaxy, drifting stars and shooting stars.

**No haze and no glow.** A version with glowing gas looked richer, but it was smoky and made the names harder to read. The first release also had a glowing galaxy core and a slow comet. Both drew the eye to a blurry spot, so they are gone. Now the sky is crisp stars on black.

**The outline follows the shape.** At first a circle appeared around the planet, with a gap. It ignored the rings, so it looked like a button. Now the outline lies on the edge of the planet and its ring, and pointing at the ring counts as pointing at the planet.

**The layout is searched for, not listed.** Fixed sizes for "tall" and "wide" would fail in split view and small windows. The page tests its own layout and picks one that fits.

**You see every planet from where you are.** Until 1.2 the planets turned, but so slowly that nobody noticed, and always seen from the same angle. They looked like flat pictures going around in a circle. Now rings open and close along the path, the light changes, and a planet at the front is much larger than one at the back.

**The ground is a map.** Calculating the ground in every frame was too slow, and keeping finished pictures only worked while planets hardly moved. A map of the ground is made once and then looked up, so planets can turn freely and the page still runs at full speed.

**It stops when you look away.** Movement you don't see only uses power, and movement in the corner of your eye is distracting. The page stands still as soon as you click somewhere else.

**A base plate, not a finished page.** The folders have plain names and example links. A theme that comes with somebody else's favourites has to be cleaned out before you can use it.

**Links live in their own file.** You can update everything else without losing them, and you can share the theme without sharing your bookmarks.

**Plain files with no build step.** You can open any file, change it and reload. There is nothing to install, and nothing is loaded from the internet. The scripts are not modules, because Firefox blocks modules on pages opened from disk.

**A real browser as the test.** Colours in a browser theme can't be checked by reading the code. The tests open Zen's menus and settings and measure the colours that end up on screen. This is how the invisible text in Zen's messages was found.

**Source-available, not open source.** You can read, use and change everything. Uploading it elsewhere, selling it, or calling it your own is not allowed.

**Dots are for what is far away.** What you read or press in the browser window is sharp and lies on a smooth bubble. An earlier version drew the small symbols in dots too, and they looked unclear.

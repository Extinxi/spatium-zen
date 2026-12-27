# Why it is built this way

**Black, white and grey only.** Colour then belongs to the pages you visit. It also makes mistakes easy to see: anything grey, blue or white in the window is a part the theme has missed.

**Nothing follows the pointer.** Earlier versions moved the universe with the mouse, let the pointer leave a path, or let it brush things along. All of it was distracting on a page you see many times a day. What answers now is what you can click: a planet you point at becomes a button.

**Smooth lines and no dots.** Until 3.0 planets, the clock and a galaxy were tens of thousands of dots. It was alive, and it was clutter. The search bar and the tabs, smooth and round, were the parts that looked right, so everything else now looks like them.

**No haze and no stars.** A version with glowing gas was smoky and made the names harder to read. The first release also had a glowing galaxy core and a slow comet, and both drew the eye to a blurry spot. Stars are dots, so they went with the rest. What gives the room its depth is the orbits.

**The layout is searched for, not listed.** Fixed sizes for "tall" and "wide" would fail in split view and small windows. The page tests its own layout and picks one that fits.

**A room, not a picture.** Until 1.2 the planets were always seen from the same angle and looked like flat pictures going around in a circle. Now there is a camera. Rings open and close along the path, a planet at the front is much larger than one at the back, and you can turn everything and fly through it.

**It stops when you can't see it.** Movement you don't see only uses power. Until 2.0 it also stopped as soon as you clicked in the address bar, which is where you often are when a new tab opens, so the page mostly stood still.

**A base plate, not a finished page.** The folders have plain names and example links. A theme that comes with somebody else's favourites has to be cleaned out before you can use it.

**Links live in their own file.** You can update everything else without losing them, and you can share the theme without sharing your bookmarks.

**Plain files with no build step.** You can open any file, change it and reload. There is nothing to install, and nothing is loaded from the internet. The scripts are not modules, because Firefox blocks modules on pages opened from disk.

**A real browser as the test.** Colours in a browser theme can't be checked by reading the code. The tests open Zen's menus and settings and measure the colours that end up on screen. This is how the invisible text in Zen's messages was found.

**Source-available, not open source.** You can read, use and change everything. Uploading it elsewhere, selling it, or calling it your own is not allowed.

**Lines for things, letters for reading.** Version 1.4 wrote every word in dots and drew the browser's symbols in them too, and they were harder to read. Names, the date, the search bar, buttons and links are plain text.

**One look.** Until 1.5 there was a second one, Spatium Classic, with planets that had ground and clouds. Everything had to be made and tested twice, and the two didn't belong together. It is still there in version 1.5.0.

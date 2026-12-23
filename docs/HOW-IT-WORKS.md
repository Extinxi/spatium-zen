# How it works

## The files

| File | What it does |
| --- | --- |
| `chrome/userChrome.css` | The browser window: sidebar, tabs, address bar, menus, split view, settings window |
| `chrome/userContent.css` | Pages inside the browser: built-in pages and a few websites |
| `chrome/spatium/config.js` | Your folders, links and texts |
| `chrome/spatium/index.html`, `style.css` | The start page and the look of everything that isn't drawn |
| `chrome/spatium/shared.js` | The canvas, the light, the path the planets follow, and the saved settings |
| `chrome/spatium/universe.js` | The sky |
| `chrome/spatium/planets.js` | Draws the planets and their names |
| `chrome/spatium/start.js` | Clicks, folders, layout, movement and the settings wheel |
| `chrome/spatium/clock.js` | Clock and date |
| `install.py` | Copies the files into your profile, and takes them out again |
| `tests/` | Checks that run in a real Zen |

## The theme

Zen is built on Firefox. Firefox reads two style files from a folder called `chrome` in your profile when it starts, if a setting allows it. That is why you restart after a change.

Zen's interface is itself a page with styles, and it keeps its colours in variables such as `--zen-colors-primary`. Spatium mostly gives those variables new values. One changed variable colours everything that uses it, including parts nobody thought of.

Some parts need more than that:

- **The bar above split pages.** Zen samples a colour from the web page and writes it straight onto the bar, so it turned white over YouTube. Rules marked `!important` in your own style file win over that.
- **Parts painted with the accent colour.** The accent colour here is white. Zen puts white text on some accent-coloured parts, which gave white boxes with invisible text. Section 18 of `userChrome.css` makes those black.
- **Gmail.** The page is inverted, so white becomes black, and its colours are turned back halfway around the colour wheel so that red stays red. Pictures are inverted a second time and look normal again.

## The start page

Everything you see in space is drawn by the graphics card on one canvas. On top of it are normal HTML elements: the clock, the search bar, the settings wheel, and one invisible button per planet. The button carries the click and the keyboard focus, so the page works without a mouse and with a screen reader.

### The sky

`universe.js` decides once where each of the 10,000 stars is born. After that a small program on the graphics card works out where every star is from the time alone. The browser itself does almost nothing per star.

A star smaller than two pixels is drawn at two pixels and dimmed instead. Otherwise it would flicker as it moves from one pixel to the next.

### One world

`shared.js` holds two things that everything uses:

- **The light.** Every planet is lit from the middle of the galaxy, in the upper left. You can't see the light itself.
- **The path.** `onOrbit(angle)` gives a place on the path in perspective. The planets use it, and so do 520 grains of dust that travel with them.

### How a planet is made

`planets.js` contains a program that runs once for every pixel of a planet:

1. Which point of a sphere is at this pixel? If none is, go on to the ring.
2. Turn that point by the planet's lean and rotation. This gives a fixed place on its surface.
3. Ask what the ground is like there. Layers of smooth random noise make clouds, coasts, cracks and craters.
4. Ask for the height at two points close by. The difference says how the ground slopes, so craters catch the light.
5. Work out how much light reaches it, including the shadow of the ring.
6. Add the glow of the air at the edge, then the ring, with the planet's shadow on it.

If the planet is selected, a white line is drawn where the distance to the outside of the planet and ring is just above zero. That is why the outline has no gap.

### Why it is smooth

The steps above are a lot of work, but a planet turns so slowly that the result hardly changes from frame to frame. So each planet is painted on a hidden sheet, and painted again only when it has turned a third of a pixel. Every frame just puts the finished sheets in their new places.

- The sheets are twice as large as they are shown, and four points are averaged for each pixel. The planets stay equally sharp wherever they are.
- No more than a set number of pixels is painted in one frame, so no frame takes much longer than the others.
- Names are sheets too. Browsers move normal text in whole pixels, which makes slow text bounce.
- The invisible buttons follow only when they are a pixel behind, so the browser doesn't have to work out the page again every frame.
- Every movement is measured in time and not in frames. It has the same speed at 60 and at 240 frames a second.

### When it stops

`start.js` draws a frame only when something moves. Everything stops, and no more frames are drawn, when:

- you click somewhere outside the page, such as the address bar, another half of a split view or another program
- you open another tab
- motion is turned off with the settings wheel, or your system asks for less movement and you haven't chosen anything else

A shooting star that is on its way when you leave is taken away, so the picture that stays is clean. With motion off, pointing at a planet and opening folders still work. Your choice is stored in the browser (`localStorage`).

### How the layout fits every window

A tall window, a wide one and half a split view need different paths. `layout()` in `start.js` starts with the best-looking path and follows it all the way around. If a planet or name would touch the clock, the search bar, its neighbour or the edge, it tries a taller or wider path, and then smaller planets. The first path without a collision is used. This happens only when the window changes size. Text sizes change with `@media` rules in `style.css`.

## When a new Zen version breaks something

Zen and Firefox rename variables now and then. When something turns grey, white or blue:

1. Open the Browser Toolbox (Ctrl+Shift+Alt+I) and point at the part. You may have to turn on browser debugging in the developer tools' settings first.
2. See which `--zen-` or `--` variable gives the colour.
3. Search for the old name in `userChrome.css` and change it. The variables are defined in `src/zen/common/styles` in [Zen's source](https://github.com/zen-browser/desktop).

`python tests/check_zen.py /path/to/zen colours` finds most of these by itself.

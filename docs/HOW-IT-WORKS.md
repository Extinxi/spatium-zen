# How it works

## The files

| File | What it does |
| --- | --- |
| `chrome/userChrome.css` | Loads the three files below, in that order. The last one wins |
| `chrome/spatium-theme.css` | The browser window in black: sidebar, tabs, address bar, menus, split view, settings window |
| `chrome/spatium-icons.css` | The symbols, a piece of sky and the small galaxy, as variables. Made by `tools/make_icons.py`, so don't edit it by hand |
| `chrome/spatium-browser.css` | Uses those symbols, and draws the round menus, tabs and buttons |
| `chrome/userContent.css` | Pages inside the browser: built-in pages and a few websites |
| `chrome/spatium/config.js` | Your folders, links and texts |
| `chrome/spatium/index.html`, `style.css` | The start page and the look of everything that isn't drawn |
| `chrome/spatium/shared.js` | The canvas, the path the planets follow, and the saved settings |
| `chrome/spatium/universe.js` | The sky |
| `chrome/spatium/planets.js` | Makes a map of each planet's ground, and draws the planets and their names |
| `chrome/spatium/dots.js`, `dots.css` | The look "dots": the planets, the galaxy, the stars and the letters |
| `chrome/spatium/start.js` | Clicks, folders, layout, the camera and the light, movement and the settings wheel |
| `chrome/spatium/clock.js` | Clock and date |
| `install.py` | Copies the files into your profile, and takes them out again |
| `tests/` | Checks that run in a real Zen |

## The theme

Zen is built on Firefox. Firefox reads two style files from a folder called `chrome` in your profile when it starts, if a setting allows it. That is why you restart after a change.

Zen's interface is itself a page with styles, and it keeps its colours in variables such as `--zen-colors-primary`. Spatium mostly gives those variables new values. One changed variable colours everything that uses it, including parts nobody thought of.

Some parts need more than that:

- **The bar above split pages.** Zen samples a colour from the web page and writes it straight onto the bar, so it turned white over YouTube. Rules marked `!important` in your own style file win over that.
- **Parts painted with the accent colour.** The accent colour here is white. Zen puts white text on some accent-coloured parts, which gave white boxes with invisible text. Section 18 of `spatium-theme.css` makes those black.
- **Gmail.** The page is inverted, so white becomes black, and its colours are turned back halfway around the colour wheel so that red stays red. Pictures are inverted a second time and look normal again.

### Symbols and menus

`tools/make_icons.py` draws each symbol as a thin line, and a piece of sky that can be laid side by side. Every symbol is a small picture inside the style file, so nothing is loaded from anywhere. A style in `userChrome.css` can't reach the box inside a menu (`::part(content)`), so the round boxes are set through the names Zen reads itself, such as `--panel-background-color`. Zen also draws corners as something between round and square; `corner-shape: round` makes them round.

## The start page

Everything you see in space is drawn by the graphics card on one canvas. On top of it are normal HTML elements: the clock, the search bar, the settings wheel, and one invisible button per planet. The button carries the click and the keyboard focus, so the page works without a mouse and with a screen reader.

### The look "dots"

`dots.js` draws everything as loose points on the graphics card:

- **Planets.** Up to 30,000 points on a ball, in an order where the first hundred, thousand or ten thousand are always spread evenly. A planet gets as many as its size needs, and more appear as you fly closer. When you point at it, each point moves to a place in the folder's symbol, and so do the points of the ring.
- **Letters.** The page writes a word where nobody sees it, measures how deep each spot lies inside a stroke, and puts dots there, deepest first and never closer than a set distance. The real text stays in the page, see-through, so screen readers and the keyboard work as before.
- **The sky.** Up to 9,000 stars, depending on the size of the window. As in the real sky, there are about three times fewer stars for each step brighter, so most are barely visible and a few stand out.

The rest of this chapter is about Classic, except the path, the layout and when it stops, which both looks share.

### The sky

`universe.js` decides once where each of the 10,000 stars is born. After that a small program on the graphics card works out where every star is from the time alone. The browser itself does almost nothing per star.

A star smaller than two pixels is drawn at two pixels and dimmed instead. Otherwise it would flicker as it moves from one pixel to the next.

### One world

Two things hold the scene together. The path is in `shared.js`, the light in `lightAt()` in `start.js`:

- **The light.** It hangs in the scene, to the upper left and a little in front of the clock. Planets at the back are almost fully lit. At the front you see part of their night side.
- **The path.** `onOrbit(angle)` gives a place on the path in perspective. The planets use it, and so do 520 grains of dust that travel with them.

### The camera

You look down on the scene from a little above. `lookAt()` in `start.js` works out how each planet is seen from there:

- Close by you look down on a planet, so its ring is wide open. Far away you see it from the side, and the ring is a thin line.
- On the left you see a different side of a planet than on the right.
- A planet at the front is about three and a half times as large as the same planet at the back.
- The camera sways very slightly by itself. In both looks it never follows the mouse. In the look "dots" you can drag or scroll to turn the path.
- When you open a folder, the camera flies to that planet. The others slide past, the closest ones fastest.

One giant planet in the lower corner is not a folder. It is there to give the others their size.

### How a planet is made

`planets.js` does this in two steps.

**The map, once per planet.** A small program works out the ground of the whole planet. Layers of smooth random noise make clouds, coasts, cracks and craters. It also asks for the height at two points close by, and the difference says how the ground slopes. The result is kept as a map with six square sides, like an unfolded box.

**The planet, every frame.** For each pixel:

1. Which point of a sphere is at this pixel? If none is, go on to the ring.
2. Turn that point by the planet's lean, its rotation and the place of the camera. This gives a fixed place on its surface.
3. Look that place up on the map. On a living world, the clouds are a second map that turns a little faster and casts a shadow on the ground.
4. Work out how much light reaches it, including the shadows of the ring and of a moon.
5. Add the glow of the air at the edge, then the ring, with the planet's shadow on it.

If the planet is selected, a white line is drawn where the distance to the outside of the planet and ring is just above zero. That is why the outline has no gap.

### Why it is smooth

Making the ground is the heavy part, and it happens only once. Looking it up is cheap, so every planet can turn in every frame.

- No more than a set number of map pixels is made in one frame, so opening the page doesn't stutter.
- Each map has smaller copies of itself. The graphics card picks the right one, so planets far away don't flicker.
- Names are pictures on the same canvas. Browsers move normal text in whole pixels, which makes slow text bounce.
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
3. Search for the old name in the `spatium-*.css` files and change it. The variables are defined in `src/zen/common/styles` in [Zen's source](https://github.com/zen-browser/desktop).

`python tests/check_zen.py /path/to/zen colours` finds most of these by itself.

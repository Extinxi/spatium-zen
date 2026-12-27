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
| `chrome/spatium/space.js` | The canvas, the camera, the pointer's brush and the saved settings |
| `chrome/spatium/sky.js` | The stars, the galaxy, the dust in the air and shooting stars |
| `chrome/spatium/planets.js` | The planets, the clock and the names |
| `chrome/spatium/start.js` | Clicks, folders, layout, the light, looking around, the search bar, the keyboard, movement and the settings wheel |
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

Everything you see in space is drawn by the graphics card on one canvas. On top of it are normal HTML elements: the date, the search bar, the settings wheel, and one invisible button or link per planet. It carries the click and the keyboard focus, so the page works without a mouse and with a screen reader.

### Dots

Where a dot belongs is decided once, when the page opens. After that a small program on the graphics card works out where it is from the time and the camera alone. The browser itself does almost nothing: about half a millisecond per frame.

- **Planets.** Up to 30,000 points on a ball, in an order where the first hundred, thousand or ten thousand are always spread evenly. A planet gets as many as its size needs, and more appear as you fly closer. When you point at it, each point moves to a place in the folder's symbol, and so do the points of the ring.
- **The clock.** The page writes each digit where nobody sees it, measures how deep each spot lies inside a stroke, and puts dots there, deepest first and never closer than a set distance. When the minute changes, only the digits that change move.
- **The galaxy.** 60,000 grains in two arms and 22 small clusters, in the same plane as the planets.
- **The sky.** 60,000 stars all around you, of which you see about one in twenty at a time. As in the real sky, there are about three times fewer stars for each step brighter, so most are barely visible and a few stand out.
- **Dust in the air.** 900 grains close to you. They pass by when you turn or fly, which is what makes the room feel deep.

A dot smaller than about one and a half pixels is drawn at that size and dimmed instead. Otherwise it would flicker as it moves from one pixel to the next.

### The brush

`brushed()` in `space.js` is used by everything made of dots, apart from the stars. While the pointer moves, dots near it are moved along, each a little differently, so it looks like dust and not like a dent. When the pointer stops, the push fades in about a second and the dots drift back. Nothing follows the pointer.

### The camera

`lens()` in `space.js` is the camera: how far you have turned up and sideways, and how far away you are. `onOrbit(angle)` gives a place on the planets' path as you see it. The graphics card uses the same formula for the dust, so they always lie in the same plane.

- **Home.** The page opens where the clock and the search bar are free of planets. The camera sways very slightly by itself.
- **Looking around.** Drag and scroll change the camera. After a small turn it springs back. After a larger one the search bar makes room, and you stay until you go back.
- **Each planet.** `pose()` in `start.js` turns it the way you see it. Close by you look down on it, so its ring is wide open. Far away you see it from the side, and the ring is a thin line. The clock is the sun.
- **Opening a folder** flies to that planet. The others slide past, the closest ones fastest.

### Why it is smooth

- Names are pictures on the same canvas. Browsers move normal text in whole pixels, which makes slow text bounce.
- The invisible buttons follow only when they are a pixel behind, so the browser doesn't have to work out the page again every frame.
- Every movement is measured in time and not in frames. It has the same speed at 60 and at 240 frames a second.
- If a computer can't keep up, `keepUp()` in `start.js` takes away dots and sharpness, in at most three steps.

### When it stops

`start.js` draws a frame only when something moves. No frames are drawn when:

- you open another tab
- another program is in front of Zen
- motion is turned off with the settings wheel, or your system asks for less movement and you haven't chosen anything else

While you are busy in another part of Zen, such as the address bar, only every second frame is drawn. With motion off, pointing at a planet and opening folders still work. Your choice is stored in the browser (`localStorage`).

### How the layout fits every window

A tall window, a wide one and half a split view need different paths. `layout()` in `start.js` starts with the best-looking path and follows it all the way around. If a planet or name would touch the clock, the search bar, its neighbour or the edge, it tries a taller or wider path, and then smaller planets. The first path without a collision is used. This happens only when the window changes size. Text sizes change with `@media` rules in `style.css`.

## When a new Zen version breaks something

Zen and Firefox rename variables now and then. When something turns grey, white or blue:

1. Open the Browser Toolbox (Ctrl+Shift+Alt+I) and point at the part. You may have to turn on browser debugging in the developer tools' settings first.
2. See which `--zen-` or `--` variable gives the colour.
3. Search for the old name in the `spatium-*.css` files and change it. The variables are defined in `src/zen/common/styles` in [Zen's source](https://github.com/zen-browser/desktop).

`python tests/check_zen.py /path/to/zen colours` finds most of these by itself.

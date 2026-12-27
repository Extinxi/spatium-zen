# Changelog

## 3.0.0 (27 December 2026)

No more dots. Everything is smooth, round and drawn with fine lines, like the search bar and the tabs already were.

- Planets are balls of clear glass with a few thin lines. Each kind has its own pattern, and rings are smooth discs
- Point at a planet and it becomes a round glass button with its symbol
- The galaxy, the dust and the stars are gone. In their place are thin orbits with a light gliding along them
- The clock is written in smooth numbers
- Shooting stars are one thin line
- The start page needs WebGL 2, which Zen has. Without it you get the plain list of folders, as before

The browser window:

- Holding the pointer at the top edge no longer brings Firefox's bar with bookmark folders. A small bubble with minimise, maximise and close comes down instead, and the page stays where it is. `docs/HOW-IT-WORKS.md` says how to get the bar back
- The sidebar that slides in is one round pane of glass, without the double frame, and the grey line across the window is gone
- No stars or galaxy in menus, the sidebar, the address bar, new tabs and DuckDuckGo
- Settings and other built-in pages: pictures of foxes and warning signs in grey, the chosen page is a bubble, and fields get a soft glow in place of a thick ring

Your own `config.js` keeps working. `install.py --apply` takes away `stars.svg`, which is not used any more.

## 2.0.0 (27 December 2026)

The start page is a place you can move around in, and it answers when you touch it.

- Everything made of dots moves when your mouse passes over it: the planets and their rings, the clock, the galaxy and the dust in the air. The dots are brushed along and drift back. The stars stay where they are
- Drag to turn the galaxy in every direction, and scroll to fly closer or away. Scroll towards a planet to land on it. **Back**, Esc or any letter brings you home
- A whole sky around you, a galaxy with small clusters of stars, and dust close by that passes when you turn
- The search bar finds your own links while you type, and their planets take shape. An address such as `example.com` opens straight away
- Keyboard: Alt and a number opens a folder, a number opens a link in it, arrows go from link to link. The settings wheel has the list
- Links are real links: a middle click opens one in a new tab, and a right click shows the menu
- Names, the date, the search bar, buttons and links are sharp text again. Only the clock is still written in dots
- An open folder has its name in the upper left corner, so nothing covers the view
- It moves on while you are in the address bar. It still stops in a hidden tab and behind other programs
- A computer that can't keep up gets fewer dots
- Fixed: after dragging outside the window, the next click was ignored

The browser window:

- The same greys, lines and corners everywhere, matching the start page
- Fixed: purple-grey boxes in `about:support`
- The small galaxy in the sidebar stands still when Zen is not in front, and three small animations are gone
- A third less code in the theme: rules for parts Zen no longer has, and rules that cancelled each other out
- New tabs and DuckDuckGo have stars in place of the galaxy picture

Gone: Spatium Classic, the look with ground and clouds. It is still in version 1.5.0. Your own `config.js` keeps working, and `style` in it no longer does anything. `install.py --apply` takes away the files that are not used any more.

## 1.5.1 (26 December 2026)

- The arrow on the button **Back** is as tall as the letters and level with them
- Centred: the settings wheel, and seven symbols in the browser window (moon, sound, undo, extensions, find, folder and private window)

## 1.5.0 (26 December 2026)

The start page, in the look **Spatium for Zen**:

- Nothing follows your pointer any more. The path through the dots is gone, and the clock and the names stay still
- The dust around a planet no longer ripples when you point at it
- A real sky: thousands of stars, most of them very faint and a few bright ones
- The search bar and the settings box are smooth bubbles

The browser window:

- Menus, tabs, buttons and the address bar are round bubbles, with stars behind the menus and the sidebar
- The symbols are clear lines, no longer dots
- Fixed: the symbols in Zen's main menu were far too big
- Fixed: the line between pinned and normal tabs was half dots, half line
- Settings, add-ons and Zen's other pages have the same round boxes
- `install.py` also sets `widget.windows.mica.popups` on Windows, which the menus need
- New help for searches that open in Zen's floating preview, in Troubleshooting

## 1.4.0 (26 December 2026)

The look **Spatium for Zen** is now dots all the way: the start page and the browser window around it.

The start page:

- The clock, the date, the names and the search bar are written in dots. The clock's dots walk to the next number
- Planets have many more dots, closer together. Point at one and its dots gather into a symbol, ring included. Set your own with `symbol` in `config.js`; without one you get the first letter
- Your pointer leaves a path through the dots, which closes again behind it
- Drag or scroll to send the planets around
- One galaxy lies around the clock, in the same plane as the planets, and there are far fewer background stars
- A search opens in a new tab. Turn that off with `searchInNewTab: false`
- `language` sets the language of the date
- The dark giant planet in the corner is only in Classic now

The browser window:

- 49 new symbols made of dots, in the toolbar, the menus and the sidebar
- Menus, tabs, buttons and the address bar light up with a field of dots when you point at them, and separators are rows of dots
- A small galaxy turns slowly at the bottom of the sidebar. It stands still if your system asks for less movement
- The theme is now four files. `userChrome.css` loads the other three, so delete the line for `spatium-browser.css` to go back to the plain window
- `install.py --remove` takes the new files out again

Your own `config.js` keeps working.

## 1.3.0 (26 December 2026)

A second look for the start page, **Spatium for Zen**: planets made of dots, and calm letters.

- Choose with `style` in `config.js`: `"dots"` or `"classic"`. New installs start with the dots
- Your own `config.js` keeps working and keeps Spatium Classic until you add the line `style: "dots",`
- The font Instrument Sans comes along for the new look. Nothing is loaded from the internet

## 1.2.1 (23 December 2026)

- YouTube's narrow menu is no longer cut to a thin strip when the add-on Zen Internet is installed. The fix from 1.1.1 made the menu shrink too far together with that add-on's "mini guide"

## 1.2.0 (23 December 2026)

The start page has real depth.

- You see each planet from a different angle as it travels, so rings open and close
- Planets turn about three times as fast. Clouds move separately from the ground
- Moons travel in the plane of the ring, pass behind their planet and cast shadows on it
- The light has a place in the scene: planets at the back are almost fully lit, and at the front you see their night side
- Planets at the front are about three and a half times as large as at the back
- A dark giant planet in the lower corner
- Opening a folder flies to its planet, and closing it flies back
- The table headings in `about:profiles` are no longer white
- Your own `config.js` keeps working

## 1.1.1 (23 December 2026)

- YouTube's narrow menu: the arrows no longer lie on top of the icons, and all icons are in one line

## 1.1.0 (23 December 2026)

- Runs at your screen's full frame rate instead of 30 frames a second. The sky and the planets are now drawn on one canvas by the graphics card
- Names glide with their planets and no longer bounce
- Everything stops when you click away or open another tab
- Settings wheel with switches for motion and shooting stars. The page also looks right when nothing moves
- Crisper, brighter stars. The glowing galaxy core and the comet are gone
- The folders are now a neutral base plate: Folder 1 to Folder 9 with example links. Texts are in plain English, and the Latin date is off until you turn it on
- Your own `config.js` from 1.0.0 keeps working

## 1.0.0 (23 December 2026)

First public version, tested with Zen 1.27.1b.

- Black theme for the whole browser, including split view, settings, messages and small windows
- Start page with a planet for every folder, small moons, and a living universe behind it
- White outline that follows the planet and its ring
- Layout that adapts to tall, wide and split windows
- Fixes for Gmail and Discord
- Installer with preview, backup and removal
- Tests that run in a real Zen Browser

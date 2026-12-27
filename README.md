<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg">
    <img src="docs/assets/logo.svg" alt="Spatium logo: a planet with a ring" width="96">
  </picture>
</p>

<h1 align="center">Spatium</h1>
<p align="center">A black space theme for <a href="https://zen-browser.app">Zen Browser</a>, with a start page where every folder is a planet.</p>

![The start page: nine planets made of dots circle the clock and the search bar in a galaxy](docs/assets/home.jpg)

## What it is

Spatium has two parts:

- **A theme.** The whole browser is black with white text: sidebar, tabs, menus, split view, settings and error pages. Menus, tabs and buttons are smooth, round bubbles with clear symbols. There are stars in the menus and the sidebar, and a small galaxy turns at the bottom.
- **A start page.** Every folder is a planet that circles the clock in a galaxy you can fly around in. Click a planet and its links become moons.

| Turn it and fly away from it | An open folder |
| --- | --- |
| ![The galaxy seen from above and from farther away](docs/assets/away.jpg) | ![A large planet with its links as moons](docs/assets/folder.jpg) |

It comes as a base plate: the folders are called Folder 1, Folder 2 and so on, with example links. You fill in your own names and websites in one file.

- **Made of dots.** Planets, rings, the clock, the galaxy and the dust in the air are tens of thousands of loose dots. Move your mouse over them and it brushes them along, and they drift back. Stars are too far away for that. Everything you read is sharp text.
- **Planets that answer.** Point at a planet and its dots gather into a symbol you choose, ring included.
- **Free to look around.** Drag to turn the galaxy, scroll to fly closer or away. Scroll towards a planet to land on it. **Back**, Esc or any letter brings you home.
- **A search bar that knows your links.** Type a few letters and your own links show under it, while their planets take shape. Enter searches the web, or opens an address like `example.com`.
- **Works from the keyboard.** Alt and a number opens a folder, a number opens a link in it, and the arrow keys go from link to link. A middle click opens a link in a new tab.
- **Quiet when you want it.** Nothing is drawn while the tab is hidden or another program is in front. The settings wheel in the corner has switches for motion and shooting stars.
- **Fits your window.** The path adapts to tall, wide and split windows, so no planet covers the clock or the search bar.

It runs at your screen's own frame rate. A computer that can't keep up gets fewer dots.

## Set it up

You need Zen Browser. Spatium was tested with Zen 1.28b.

### With the installer

This needs [Python](https://www.python.org/downloads/) 3.8 or newer.

1. Download the zip from [Releases](https://github.com/Extinxi/spatium-zen/releases/latest) and unpack it.
2. Open a terminal in that folder and run `python install.py`. It shows what it would do and writes nothing.
3. Run `python install.py --apply`. A theme you already had is kept as `*.before-spatium`.
4. Restart Zen.
5. The installer prints the address of the start page. Put it in Zen's settings as your home page.

### By hand

1. In Zen, open `about:config`, search for `toolkit.legacyUserProfileCustomizations.stylesheets` and set it to `true`. Without this, Zen ignores theme files. On Windows, also set `widget.windows.mica.popups` to `0`, so the menus get their round boxes. (`install.py` does both.)
2. Open `about:profiles`. Next to the profile that is in use, open the **Root Directory**.
3. If there is no folder called `chrome`, make one. If you already have a `userChrome.css` or `userContent.css` in it, keep a copy.
4. Copy everything inside this project's `chrome` folder into it.
5. Restart Zen.
6. Open `chrome/spatium/index.html` from your profile in Zen, copy the address, and set it as your home page.

Zen's dark mode should be on.

## Make it yours

Edit `chrome/spatium/config.js` in your profile with any text editor. It is the only file you need to touch.

1. Change `name: "Folder 1"` to what you want, for example `name: "Music"`.
2. Replace the example links with your own websites. Copy a line to add one, delete a line to remove one.
3. Do the same for the other folders. You can have more or fewer than nine.
4. Save, and reload the page.

```js
{
  name: "Music",
  planet: { kind: "storm", size: 116, ring: true, tilt: 0.42 },
  links: [
    { name: "My first link", url: "https://example.com/" },
    { name: "My second link", url: "https://example.org/" },
  ],
},
```

There are nine kinds of planets. The file explains every setting, including a symbol for each folder, the search engine, the texts and the language of the date.

Your folders and links stay on your computer. The page sends nothing anywhere, apart from what you type in the search bar.

## Update or remove

- **Update:** download the new version and run `python install.py --apply`. Your `config.js` is never overwritten. By hand, copy everything except `config.js`. The older look with ground and clouds, Spatium Classic, is in [version 1.5.0](https://github.com/Extinxi/spatium-zen/releases/tag/v1.5.0).
- **Remove:** run `python install.py --remove`. It puts your old theme back and saves your links. By hand, delete `userChrome.css`, `userContent.css`, the three `spatium-*.css` files and the `spatium` folder.

## What it changes on websites

Most websites keep their own look. These are the exceptions, each in its own block in `userContent.css` that you can delete:

| Site | Change |
| --- | --- |
| DuckDuckGo | Stars behind the results |
| Gmail | Turned black. Delete this block if you use Gmail's own dark theme, or it turns white |
| Discord | With the channel list closed, the mute, deafen and settings buttons are stacked so they don't cover the message box |
| YouTube | In the narrow menu, the icons are in one line and no arrows lie on top of them. Also works with the "mini guide" of the add-on Zen Internet |
| Text and picture files | Black behind them |

## What has been tested

| Checked | How |
| --- | --- |
| Menus, panels, settings and nine built-in pages have no white areas or unreadable text | Automatic, in Zen 1.28b on Windows |
| Every planet and its ring can be clicked, and folders open and close | Automatic, same version |
| Everything stops when you change tabs or turn motion off, and starts again | Automatic, same version |
| Dragging, scrolling, the keyboard and the search bar do what they should, and you always find back | Automatic, same version |
| No planet or name covers the clock, the search bar or another planet in seven window shapes | Automatic, at 44 points of the turn |
| The browser window's symbols and hover in menus and tabs | Looked at in pictures from Zen on Windows. The look of an open menu was checked on a copy, because Zen can't photograph its own menus |
| The Discord fix | On the real site, in a Chromium browser |
| The YouTube fix | On the real site without signing in, in a Chromium browser with Zen Internet's menu styles added, on a video page and the front page. In Zen on a stand-in page |
| The Gmail block | Only on a stand-in page |
| macOS | Not tested |

You can run the checks yourself: see [CONTRIBUTING.md](CONTRIBUTING.md).

Known limits: in windows narrower than about 500 pixels some names can touch. Without a working graphics card the planets become plain grey balls.

## Read more

- [How it works](docs/HOW-IT-WORKS.md): what each file does and how the planets are made
- [Why it is built this way](docs/DESIGN-CHOICES.md): the choices and what was tried first
- [Problems and fixes](docs/TROUBLESHOOTING.md)
- [Changelog](CHANGELOG.md)

## License

Spatium is free to use and change for yourself. You may not upload it somewhere else, sell it, or present it as your own. The code is public so you can read it and learn from it, but this is a source-available license and not an open source one. The full text is in [LICENSE.md](LICENSE.md).

Spatium is the browser half of the look in [Corvigilium](https://github.com/Extinxi/corvigilium-open), a personal assistant for Windows.

Spatium is an independent project and is not connected to Zen Browser or Mozilla.

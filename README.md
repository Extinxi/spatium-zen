<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg">
    <img src="docs/assets/logo.svg" alt="Spatium logo: a planet with a ring" width="96">
  </picture>
</p>

<h1 align="center">Spatium</h1>
<p align="center">A black space theme for <a href="https://zen-browser.app">Zen Browser</a>, with a start page where every folder is a planet.</p>

![The start page in the look Spatium for Zen: nine planets made of dots circle the clock and the search bar](docs/assets/dots-home.jpg)

## What it is

Spatium has two parts:

- **A theme.** The whole browser is black with white text: sidebar, tabs, menus, split view, settings and error pages. Menus, tabs and buttons are smooth, round bubbles with clear symbols. There are stars in the menus and the sidebar, and a small galaxy turns at the bottom.
- **A start page.** Every folder is a planet that circles the clock. Click one and its links become moons.

The start page has two looks. You choose with one word in `config.js`:

| Spatium for Zen, `style: "dots"` | Spatium Classic, `style: "classic"` |
| --- | --- |
| ![Planets made of dots](docs/assets/dots-home.jpg) | ![Planets with ground and clouds](docs/assets/home.jpg) |
| Everything is dots: planets, clock, names and galaxy. Point at a planet and it becomes a symbol | Planets with ground, clouds and craters, with capital letters |

It comes as a base plate: the folders are called Folder 1, Folder 2 and so on, with example links. You fill in your own names and websites in one file.

The planets are calculated, not drawn from pictures:

- **Depth.** You look down on planets close by and see far ones from the side, so their rings open and close as they travel. The closest are about three and a half times as large as the farthest.
- **Light and shadow.** Planets turn and have a night side. Rings and moons cast shadows, and clouds move above the ground.
- **A flight to every folder.** Click a planet and you fly to it, while the others slide past.
- **A living sky.** A galaxy turns slowly behind it all, with small shooting stars now and then. The sky has as many stars as a dark night, most of them very faint. With the dots, you can drag or scroll to send the planets around.
- **Quiet when you want it.** Everything stops as soon as you click away or change tabs. The settings wheel in the corner has switches for motion and shooting stars.
- **Fits your window.** The path adapts to tall, wide and split windows.
- **Clock, date and search bar.** You choose the search engine, whether a search opens in a new tab, and the language of the date, Latin included. Planets and folders also work with only the keyboard.

It is made to run at your screen's own frame rate.

Spatium Classic:

| Pointing at a planet | An open folder |
| --- | --- |
| ![A planet and its ring with a white outline](docs/assets/outline.jpg) | ![A large planet with two moons and a row of links](docs/assets/folder.jpg) |

| Zen's settings | A tall window |
| --- | --- |
| ![Zen's settings window in black](docs/assets/settings.jpg) | <img src="docs/assets/tall.jpg" alt="The start page in a tall window" width="300"> |

## Set it up

You need Zen Browser. Spatium was tested with Zen 1.27.1b.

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

There are nine kinds of planets. The file explains every setting, including the look, a symbol for each folder, the search engine, the texts and the language of the date.

Your folders and links stay on your computer. The page sends nothing anywhere, apart from what you type in the search bar.

## Update or remove

- **Update:** download the new version and run `python install.py --apply`. Your `config.js` is never overwritten. By hand, copy everything except `config.js`. If yours is from before 1.3, you keep Spatium Classic. To get the new look, add the line `style: "dots",` under `SPATIUM.settings = {`.
- **Remove:** run `python install.py --remove`. It puts your old theme back and saves your links. By hand, delete `userChrome.css`, `userContent.css`, the three `spatium-*.css` files and the `spatium` folder.

## What it changes on websites

Most websites keep their own look. These are the exceptions, each in its own block in `userContent.css` that you can delete:

| Site | Change |
| --- | --- |
| DuckDuckGo | A galaxy behind the results |
| Gmail | Turned black. Delete this block if you use Gmail's own dark theme, or it turns white |
| Discord | With the channel list closed, the mute, deafen and settings buttons are stacked so they don't cover the message box |
| YouTube | In the narrow menu, the icons are in one line and no arrows lie on top of them. Also works with the "mini guide" of the add-on Zen Internet |
| Text and picture files | Black behind them |

## What has been tested

| Checked | How |
| --- | --- |
| Menus, panels, settings and nine built-in pages have no white areas or unreadable text | Automatic, in Zen 1.27.1b on Windows and Linux |
| Every planet and its ring can be clicked, and folders open and close | Automatic, same version |
| Everything stops when you click away, change tabs or turn motion off, and starts again | Automatic, same version |
| No planet or name covers the clock, the search bar or another planet in seven window shapes | Automatic, at 44 points of the turn. Since 1.4 with both looks |
| The browser window's symbols and hover in menus and tabs | Looked at in pictures from Zen on Windows. The look of an open menu was checked on a copy, because Zen can't photograph its own menus |
| The Discord fix | On the real site, in a Chromium browser |
| The YouTube fix | On the real site without signing in, in a Chromium browser with Zen Internet's menu styles added, on a video page and the front page. In Zen on a stand-in page |
| The Gmail block | Only on a stand-in page |
| macOS | Not tested |

You can run the checks yourself: see [CONTRIBUTING.md](CONTRIBUTING.md).

Known limits: in windows narrower than about 500 pixels some names can touch. Without a working graphics card the planets become plain grey balls in front of a still galaxy.

## Read more

- [How it works](docs/HOW-IT-WORKS.md): what each file does and how the planets are made
- [Why it is built this way](docs/DESIGN-CHOICES.md): the choices and what was tried first
- [Problems and fixes](docs/TROUBLESHOOTING.md)
- [Changelog](CHANGELOG.md)

## License

Spatium is free to use and change for yourself. You may not upload it somewhere else, sell it, or present it as your own. The code is public so you can read it and learn from it, but this is a source-available license and not an open source one. The full text is in [LICENSE.md](LICENSE.md).

Spatium is an independent project and is not connected to Zen Browser or Mozilla.

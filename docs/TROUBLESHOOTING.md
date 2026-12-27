# Problems and fixes

**Nothing changed after installing.** Restart Zen fully, with all windows closed. Then check that `toolkit.legacyUserProfileCustomizations.stylesheets` is `true` in `about:config`, and that the files are in the profile marked as in use in `about:profiles`.

**A search opens in a floating preview, not in a tab.** Zen does that with links from a pinned or Essential tab (it calls it Glance). Open `about:config` and set `zen.glance.open-essential-external-links` to `false`. If you also want everything you type in the address bar to open in a new tab, set `browser.urlbar.openintab` to `true`.

**The menus are grey or square on Windows.** Set `widget.windows.mica.popups` to `0` in `about:config` and restart Zen.

**The installer picked the wrong profile.** Run it with `--profile` and the Root Directory from `about:profiles`:

```
python install.py --apply --profile "C:\path\to\the\profile"
```

**The planets are plain grey balls.** The page can't use WebGL. Check that hardware acceleration is on in Zen's settings, then look for the reason under Graphics in `about:support`.

**The page is black and empty.** There is probably a typing mistake in `config.js`, such as a missing comma. Press F12 and look at the Console. It names the line.

**Gmail is white.** You are using Gmail's own dark theme. Delete the Gmail block in `userContent.css`, or set Gmail back to its default theme.

**A website looks odd.** Add-ons that restyle websites, such as Zen Internet or Dark Reader, can clash with a block in `userContent.css`. Turn off the add-on for that site to see if it is the cause. If it is, delete the site's block or open an issue and name the add-on.

**Something in the browser is white, grey or blue.** Zen may have changed a name in an update. See the last part of [How it works](HOW-IT-WORKS.md), or open an issue with your Zen version and a screenshot.

**Everything stands still.** That is normal while another program is in front. If it stands still while you use Zen, open the settings wheel in the lower right corner and turn on Motion. It starts turned off if your system asks for less movement. On Windows, that setting is Accessibility > Visual effects > Animation effects.

**I flew away and can't find back.** Press Esc, or the button Back in the upper left corner.

**The movement isn't smooth.** The page makes its picture coarser by itself when a computer can't keep up. Check that hardware acceleration is on in Zen's settings. If the computer is busy with something heavy, turn off Motion with the settings wheel.

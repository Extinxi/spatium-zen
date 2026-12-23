# Problems and fixes

**Nothing changed after installing.** Restart Zen fully, with all windows closed. Then check that `toolkit.legacyUserProfileCustomizations.stylesheets` is `true` in `about:config`, and that the files are in the profile marked as in use in `about:profiles`.

**The installer picked the wrong profile.** Run it with `--profile` and the Root Directory from `about:profiles`:

```
python install.py --apply --profile "C:\path\to\the\profile"
```

**The planets are plain grey balls.** The page can't use WebGL. Check that hardware acceleration is on in Zen's settings, then look for the reason under Graphics in `about:support`.

**The page is black and empty.** There is probably a typing mistake in `config.js`, such as a missing comma. Press F12 and look at the Console. It names the line.

**Gmail is white.** You are using Gmail's own dark theme. Delete the Gmail block in `userContent.css`, or set Gmail back to its default theme.

**Something in the browser is white, grey or blue.** Zen may have changed a name in an update. See the last part of [How it works](HOW-IT-WORKS.md), or open an issue with your Zen version and a screenshot.

**Everything stands still.** Your system asks for less movement. On Windows, the setting is Accessibility > Visual effects > Animation effects.

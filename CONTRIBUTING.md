# Contributing

Bug reports and ideas are welcome. Pull requests are too. By sending one you allow it to be used in Spatium under its [license](LICENSE.md).

You may use GitHub's fork button to make a pull request. Please don't upload Spatium anywhere else.

## Before you send a change

1. Read [How it works](docs/HOW-IT-WORKS.md).
2. Run the checks. They start Zen with an empty profile, so yours isn't touched. You need Python 3.8 or newer.

   ```
   python tests/check_files.py
   python tests/check_zen.py /path/to/zen
   ```

   `check_zen.py` opens and closes windows for a few minutes. On a Linux server, put `xvfb-run -s "-screen 0 2000x1950x24"` in front. To keep the test windows hidden, set the environment variable `MOZ_HEADLESS` to `1`. It has been tried on Windows and Linux.
3. Look at the result in a tall and a wide window.

## Style

- Black, white and grey only.
- No libraries, no build step and nothing loaded from the internet.
- Say in a comment why something is needed when the code doesn't show it.
- Prefer changing one of Zen's variables to styling a single part.

# Credits

Spatium uses no libraries or pictures made by others, and one font.

## Font

- **Instrument Sans** by the Instrument Sans Project Authors, [on GitHub](https://github.com/Instrument/instrument-sans), for the look "dots". SIL Open Font License 1.1, in full in [instrument-sans-OFL.txt](chrome/spatium/instrument-sans-OFL.txt).

## Code

- **Hash without Sine** by David Hoskins, [on Shadertoy](https://www.shadertoy.com/view/4djSRW). The one-line random function `h1` in `chrome/spatium/planets.js` follows it. MIT license:

  > Copyright (c) 2014 David Hoskins.
  >
  > Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
  >
  > The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
  >
  > THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Ideas

- **Spherical Fibonacci Mapping** by Benjamin Keinert, Matthias Innmann, Michael Sänger and Marc Stamminger (2015) is the method that finds the nearest dot on a planet in `dots.js`.
- **Inigo Quilez** ([iquilezles.org](https://iquilezles.org/articles/)) made layered noise with a turned grid between the layers, and distance-based outlines, common knowledge in shader writing. `fbm` and `fromRing` in `planets.js` build on those ideas.
- **FNV-1a** by Glenn Fowler, Landon Curt Noll and Phong Vo turns a folder's name into a number, so it always gets the same planet.

## Built for

[Zen Browser](https://zen-browser.app), which is built on Firefox. The variable names in the CSS come from their source code, which is under the Mozilla Public License 2.0. No styles were copied from it.

Zen Browser, Firefox, Gmail, Discord, YouTube, DuckDuckGo and Zen Internet are names of their owners. Spatium is not connected to any of them.

Is a credit missing? Write to extinxi@proton.me.

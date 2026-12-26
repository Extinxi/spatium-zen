/**
 * clock.js: the clock and the date under it.
 * The date is in your own language, in the one you set with language in config.js, or in Latin with Roman numerals if latinDate is true in config.js.
 */
(function () {
  const c = document.getElementById("clock"),
    dt = document.getElementById("date");
  const LATIN = SPATIUM.settings.latinDate === true;
  const DIES = ["Solis", "Lunae", "Martis", "Mercurii", "Iovis", "Veneris", "Saturni"];
  const MENS = [
    "Ianuarii",
    "Februarii",
    "Martii",
    "Aprilis",
    "Maii",
    "Iunii",
    "Iulii",
    "Augusti",
    "Septembris",
    "Octobris",
    "Novembris",
    "Decembris",
  ];
  /* 2026 -> MMXXVI */
  function roman(n) {
    const v = [
      [1000, "M"],
      [900, "CM"],
      [500, "D"],
      [400, "CD"],
      [100, "C"],
      [90, "XC"],
      [50, "L"],
      [40, "XL"],
      [10, "X"],
      [9, "IX"],
      [5, "V"],
      [4, "IV"],
      [1, "I"],
    ];
    let s = "";
    for (const [a, b] of v) {
      while (n >= a) {
        s += b;
        n -= a;
      }
    }
    return s;
  }
  function tick() {
    const d = new Date();
    c.textContent = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    if (!LATIN) {
      dt.textContent = d.toLocaleDateString(SPATIUM.settings.language || undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      return;
    }
    dt.textContent =
      "Dies " +
      DIES[d.getDay()] +
      "  ·  " +
      roman(d.getDate()) +
      " " +
      MENS[d.getMonth()] +
      "  ·  " +
      roman(d.getFullYear());
  }
  /* The clock only changes once a minute, so it wakes up right after the next minute starts. */
  (function wait() {
    tick();
    setTimeout(wait, 60050 - (Date.now() % 60000));
  })();
  document.addEventListener("visibilitychange", tick);
})();

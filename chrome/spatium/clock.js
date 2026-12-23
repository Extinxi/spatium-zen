/**
 * clock.js: the clock and the date under it.
 * The date is in Latin with Roman numerals. Set latinDate to false in config.js for your own language.
 */
(function () {
  const c = document.getElementById("clock"),
    dt = document.getElementById("date");
  const LATIN = SPATIUM.settings.latinDate !== false;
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
      dt.textContent = d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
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
  tick();
  setInterval(tick, 1000);
})();

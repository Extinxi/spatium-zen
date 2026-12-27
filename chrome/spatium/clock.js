/**
 * clock.js: the clock and the date under it.
 * The date is in your own language, in the one you set with language in config.js, or in Latin with Roman numerals if
 * latinDate is true there.
 */
(function () {
  const clock = document.getElementById("clock"), date = document.getElementById("date"), { language, latinDate } = SPATIUM.settings;
  const DAYS = ["Solis", "Lunae", "Martis", "Mercurii", "Iovis", "Veneris", "Saturni"];
  const MONTHS = ["Ianuarii", "Februarii", "Martii", "Aprilis", "Maii", "Iunii", "Iulii", "Augusti", "Septembris", "Octobris", "Novembris", "Decembris"];
  const ROMAN = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  const roman = (n) => ROMAN.map(([value, letters]) => { const times = Math.floor(n / value); n %= value; return letters.repeat(times); }).join(""); // 2026 becomes MMXXVI

  function tick() {
    const d = new Date();
    clock.textContent = [d.getHours(), d.getMinutes()].map((n) => String(n).padStart(2, "0")).join(":");
    date.textContent = latinDate
      ? `Dies ${DAYS[d.getDay()]}  ·  ${roman(d.getDate())} ${MONTHS[d.getMonth()]}  ·  ${roman(d.getFullYear())}`
      : d.toLocaleDateString(language || undefined, { weekday: "long", day: "numeric", month: "long" });
  }
  /* The clock only changes once a minute, so it wakes up right after the next minute starts. */
  (function wait() {
    tick();
    setTimeout(wait, 60050 - (Date.now() % 60000));
  })();
  document.addEventListener("visibilitychange", tick);
})();

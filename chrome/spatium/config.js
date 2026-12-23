/**
 * config.js: your folders, links and texts. This is the only file you need to edit.
 *
 * Every folder is a planet. A folder can hold:
 *   groups  moons that open a row of links (a group with one link opens it straight away)
 *   links   moons that open their link straight away
 *
 * planet is optional. Without it, the folder gets a planet picked from its name.
 *   kind        "storm" | "calm" | "living" | "ice" | "volcanic" | "cloud" | "desert" | "moon" | "darkmoon"
 *   size        about 70 (small) to 125 (large)
 *   ring        true for a ring
 *   tilt        how much it leans, from about -0.5 to 0.5
 *   satellites  small moons that only decorate: { distance, size, seconds } where distance and size
 *               are measured in planet radiuses and seconds is the time for one turn
 *
 * Keep a copy of this file when you update Spatium.
 */
window.SPATIUM = window.SPATIUM || {};

SPATIUM.settings = {
  title: "Spatium", // name of the tab
  searchText: "Quaere", // grey text in the search bar (Latin for "search")
  backText: "Spatium", // button that closes a folder
  latinDate: true, // false: the date in your own language
  searchUrl: "https://duckduckgo.com/", // any search engine that takes ?q=
  // extra settings sent with each search; these make DuckDuckGo black. Use {} for other engines.
  searchOptions: { kae: "d", k1: "-1", k7: "000000", kj: "000000", k8: "d4d4d8", k9: "ffffff", kaa: "8d8d8d" },
};

SPATIUM.folders = [
  {
    name: "Media",
    planet: { kind: "living", size: 104, satellites: [{ distance: 1.75, size: 0.17, seconds: 26 }] },
    groups: [
      {
        name: "Video",
        links: [
          { name: "YouTube", url: "https://www.youtube.com/" },
          { name: "Vimeo", url: "https://vimeo.com/" },
        ],
      },
      { name: "Music", links: [{ name: "Bandcamp", url: "https://bandcamp.com/" }] },
    ],
  },
  {
    name: "News",
    planet: { kind: "cloud", size: 80 },
    links: [
      { name: "Hacker News", url: "https://news.ycombinator.com/" },
      { name: "Wikinews", url: "https://www.wikinews.org/" },
    ],
  },
  {
    name: "Games",
    planet: { kind: "storm", size: 116, ring: true, tilt: 0.42, satellites: [{ distance: 2.75, size: 0.1, seconds: 34 }] },
    links: [
      { name: "itch.io", url: "https://itch.io/" },
      { name: "Lichess", url: "https://lichess.org/" },
    ],
  },
  {
    name: "Code",
    planet: { kind: "volcanic", size: 84 },
    links: [
      { name: "GitHub", url: "https://github.com/" },
      { name: "MDN", url: "https://developer.mozilla.org/" },
    ],
  },
  {
    name: "Maps",
    planet: { kind: "desert", size: 88, satellites: [{ distance: 1.65, size: 0.1, seconds: 19 }] },
    links: [{ name: "OpenStreetMap", url: "https://www.openstreetmap.org/" }],
  },
  {
    name: "Work",
    planet: {
      kind: "storm",
      size: 122,
      tilt: -0.2,
      satellites: [
        { distance: 1.6, size: 0.09, seconds: 17 },
        { distance: 2.1, size: 0.13, seconds: 31 },
      ],
    },
    links: [
      { name: "Mail", url: "https://mail.proton.me/" },
      { name: "Calendar", url: "https://calendar.proton.me/" },
    ],
  },
  {
    name: "Study",
    planet: { kind: "moon", size: 76 },
    links: [
      { name: "Wikipedia", url: "https://www.wikipedia.org/" },
      { name: "Khan Academy", url: "https://www.khanacademy.org/" },
    ],
  },
  {
    name: "Books",
    planet: { kind: "calm", size: 96, ring: true, tilt: -0.38 },
    links: [
      { name: "Project Gutenberg", url: "https://www.gutenberg.org/" },
      { name: "Open Library", url: "https://openlibrary.org/" },
    ],
  },
  {
    name: "Archive",
    planet: { kind: "ice", size: 72 },
    links: [{ name: "Internet Archive", url: "https://archive.org/" }],
  },
];

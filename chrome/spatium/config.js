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
 *   symbol      what its dots gather into when you point at it: the d of an SVG path, drawn as a line in a box of
 *               24 by 24. Add symbolFilled: true for a filled one. Without it you get the first letter of the name.
 *               Only in the look "dots".
 *   satellites  small moons that only decorate: { distance, size, seconds } where distance and size
 *               are measured in planet radiuses and seconds is the time for one turn
 *
 * Keep a copy of this file when you update Spatium.
 */
window.SPATIUM = window.SPATIUM || {};

SPATIUM.settings = {
  style: "dots", // "dots": Spatium for Zen, planets made of dots. "classic": Spatium Classic, planets with ground and clouds
  title: "New tab", // name of the tab
  searchText: "Search", // grey text in the search bar
  backText: "Back", // button that closes a folder
  language: "", // language of the date, such as "en-GB". Empty: the language of your browser
  latinDate: false, // true: the date in Latin with Roman numerals
  searchUrl: "https://duckduckgo.com/", // any search engine that takes ?q=
  searchInNewTab: true, // true: a search opens in a new tab and the start page stays. false: it opens in this one
  // extra settings sent with each search; these make DuckDuckGo black. Use {} for other engines.
  searchOptions: { kae: "d", k1: "-1", k7: "000000", kj: "000000", k8: "d4d4d8", k9: "ffffff", kaa: "8d8d8d" },
};

/* Everything below is an example. Give the folders your own names and links, and remove or add as many as you like. */
SPATIUM.folders = [
  {
    name: "Folder 1",
    planet: { symbol: "M4 5h16v14H4zM10 9l5 3-5 3z", kind: "storm", size: 116, ring: true, tilt: 0.42, satellites: [{ distance: 2.75, size: 0.1, seconds: 34 }] },
    // a folder with groups: click a moon to see its row of links
    groups: [
      {
        name: "Group 1",
        links: [
          { name: "Example link 1", url: "https://example.com/" },
          { name: "Example link 2", url: "https://example.org/" },
          { name: "Example link 3", url: "https://example.net/" },
        ],
      },
      { name: "Group 2", links: [{ name: "Example link", url: "https://example.com/" }, { name: "Another link", url: "https://example.org/" }] },
    ],
  },
  {
    name: "Folder 2",
    planet: { symbol: "M4 5h16v11h-8l-4 4v-4H4z", kind: "living", size: 104, satellites: [{ distance: 1.75, size: 0.17, seconds: 26 }] },
    // a folder with links only: each moon opens its link straight away
    links: [
      { name: "Link 1", url: "https://example.com/" },
      { name: "Link 2", url: "https://example.org/" },
    ],
  },
  {
    name: "Folder 3",
    planet: { symbol: "M4 5h13v14H4zM17 9h3v10h-3M7 9h7M7 12h7M7 15h4", kind: "cloud", size: 80 },
    links: [
      { name: "Link 1", url: "https://example.com/" },
      { name: "Link 2", url: "https://example.org/" },
    ],
  },
  {
    name: "Folder 4",
    planet: { kind: "volcanic", size: 84 },
    links: [
      { name: "Link 1", url: "https://example.com/" },
      { name: "Link 2", url: "https://example.org/" },
    ],
  },
  {
    name: "Folder 5",
    planet: { kind: "desert", size: 88, satellites: [{ distance: 1.65, size: 0.1, seconds: 19 }] },
    links: [
      { name: "Link 1", url: "https://example.com/" },
      { name: "Link 2", url: "https://example.org/" },
    ],
  },
  {
    name: "Folder 6",
    planet: { kind: "moon", size: 76 },
    links: [
      { name: "Link 1", url: "https://example.com/" },
      { name: "Link 2", url: "https://example.org/" },
    ],
  },
  {
    name: "Folder 7",
    planet: { kind: "calm", size: 96, ring: true, tilt: -0.38 },
    links: [
      { name: "Link 1", url: "https://example.com/" },
      { name: "Link 2", url: "https://example.org/" },
    ],
  },
  {
    name: "Folder 8",
    planet: { kind: "ice", size: 72 },
    links: [
      { name: "Link 1", url: "https://example.com/" },
      { name: "Link 2", url: "https://example.org/" },
    ],
  },
  {
    name: "Folder 9",
    planet: { kind: "darkmoon", size: 82 },
    links: [
      { name: "Link 1", url: "https://example.com/" },
      { name: "Link 2", url: "https://example.org/" },
    ],
  },
];

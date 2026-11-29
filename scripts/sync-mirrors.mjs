// Rebuilds src/data/mirrors.json from the official pacman mirror list,
// https://blackarch.org/blackarch-mirrorlist (the blackarch-mirrorlist package).
//
// The list is a run of "# Country" headings, each followed by
// "#Server = <mirror>/$repo/os/$arch" lines. It has no rsync addresses, so the
// rsync addresses already in mirrors.json are kept for mirrors that are still
// listed, under the same country as that mirror.
//
// Usage: node scripts/sync-mirrors.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const SOURCE = "https://blackarch.org/blackarch-mirrorlist";
const OUTPUT = new URL("../src/data/mirrors.json", import.meta.url);

// The links end up as hrefs on the site, so only real mirror protocols are accepted.
const MIRROR_URL = /^(https?|ftp|ftpes|rsync|gopher):\/\//i;
// The mirror list names some countries differently from the rest of the site.
const COUNTRY_NAMES = { UK: "Great Britain", US: "United States", Korea: "South Korea" };

const response = await fetch(SOURCE);
if (!response.ok) throw new Error(`${SOURCE} returned ${response.status}`);
const lines = (await response.text()).split("\n");

const mirrors = {};
let country;
for (const line of lines.map((text) => text.trim())) {
  const server = line.match(/^#?\s*Server\s*=\s*(\S+)/i);
  if (server) {
    // "https://host/blackarch/$repo/os/$arch" -> "https://host/blackarch/"
    const url = server[1].replace(/\$repo.*$/, "");
    if (country && MIRROR_URL.test(url) && !mirrors[country].includes(url)) {
      mirrors[country].push(url);
    }
  } else if (/^#\s*\S/.test(line)) {
    const name = line.replace(/^#\s*/, "");
    country = COUNTRY_NAMES[name] ?? name;
    mirrors[country] ??= [];
  }
}

// Keep the rsync addresses of mirrors that are still in the list. A mirror's
// rsync host often differs from its web host (rsync.mirrorservice.org and
// www.mirrorservice.org), so they are matched by the domain that owns them.
const SECOND_LEVEL = new Set(["ac", "co", "com", "edu", "gov", "net", "org"]);
/** "rsync.linux.org.tr" -> "linux.org.tr", "www.mirrorservice.org" -> "mirrorservice.org" */
function siteOf(url) {
  const labels = new URL(url).hostname.toLowerCase().split(".");
  const ccSecondLevel = labels.at(-1).length === 2 && SECOND_LEVEL.has(labels.at(-2));
  return labels.slice(ccSecondLevel ? -3 : -2).join(".");
}
const sitesIn = Object.fromEntries(
  Object.entries(mirrors).map(([name, urls]) => [name, new Set(urls.map(siteOf))]),
);
const previous = existsSync(OUTPUT) ? JSON.parse(readFileSync(OUTPUT, "utf8")) : {};
for (const [previousCountry, urls] of Object.entries(previous)) {
  for (const url of urls.filter((url) => url.startsWith("rsync://"))) {
    const site = siteOf(url);
    const name = sitesIn[previousCountry]?.has(site)
      ? previousCountry
      : Object.keys(sitesIn).find((other) => sitesIn[other].has(site));
    if (name && !mirrors[name].includes(url)) mirrors[name].push(url);
  }
}

const sorted = Object.fromEntries(
  Object.entries(mirrors)
    .filter(([, urls]) => urls.length)
    .sort(([a], [b]) => a.localeCompare(b, "en")),
);
const total = Object.values(sorted).reduce((sum, urls) => sum + urls.length, 0);
// A partial download must never wipe the list.
if (total < 50) throw new Error(`Only ${total} mirrors found; refusing to continue.`);

writeFileSync(OUTPUT, JSON.stringify(sorted, null, 2) + "\n");
console.log(`${Object.keys(sorted).length} countries, ${total} mirrors -> src/data/mirrors.json`);

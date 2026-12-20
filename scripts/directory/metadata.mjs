// Whole sentences from the start of a summary, or null if the first cannot fit.
export function fitSentences(text, max) {
  let t = String(text || "").replace(/\s+/g, " ").trim();
  if (!/[.!?…]["'”’)\]]*$/.test(t)) t += ".";
  if (t.length <= max) return t;
  let out = "";
  // Look for endings, then slice from zero: embedded periods in domains,
  // filenames, versions and names such as Next.js must never discard a prefix.
  for (const ending of t.matchAll(/[.!?]+["'”’)\]]*(?=\s|$)/g)) {
    const end = ending.index + ending[0].length;
    if (end > max) break;
    const prefix = t.slice(0, end);
    // Be conservative around common English abbreviations and initials when
    // more text follows. An uncertain boundary should use the caller's normal
    // truncation fallback, not produce a fragment ending in "e.g." or "Dr.".
    if (/^\.["'”’)\]]*$/.test(ending[0]) && end < t.length &&
        /\b(?:(?:e\.g|i\.e|etc|vs|mr|mrs|ms|dr|prof|sr|jr|st|no|fig|dept|approx)|(?:[a-z]\.)*[a-z])\.["'”’)\]]*$/i.test(prefix)) continue;
    out = prefix;
  }
  return out || null;
}

// What a directory page's dateModified (and so its sitemap <lastmod>) follows.
//
// The date moves only when what a reader or a search result sees for that page
// changed: its title, its description and everything in <main>. Two values in
// <main> are identifiers of the whole dataset snapshot rather than of the page:
// the "Report version" hash and the snapshot id in the "Request a fresh review"
// link. Every first-party intake rewrites both on every listing, which used to
// re-date ~1,450 third-party pages whose review had not changed. Search engines
// stop trusting a sitemap whose lastmod moves without the content, so those two
// identifiers are left out of the comparison.
const VOLATILE = [
  [/Report version <code>[0-9a-f]{12}<\/code>/g, "Report version <code></code>"],
  [/(Snapshot%3A\+\d{4}-\d{2}-\d{2}\+%28)[0-9a-f]{32}(%29)/g, "$1$2"],
];

/** The parts of a page its date follows, or null when the page has no <main>. */
export function ownContent(html) {
  const main = html.match(/<main\b[\s\S]*<\/main>/)?.[0];
  if (!main) return null;
  const own = [html.match(/<title>[^<]*<\/title>/)?.[0], html.match(/<meta name="description" content="[^"]*">/)?.[0], main].join("\n");
  return VOLATILE.reduce((text, [re, to]) => text.replace(re, to), own);
}

/** True when the page should keep its committed date. */
export function sameOwnContent(before, after) {
  const a = ownContent(before);
  return a !== null && a === ownContent(after);
}

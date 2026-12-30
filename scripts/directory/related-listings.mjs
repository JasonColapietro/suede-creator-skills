// Which listings each listing page links to in "More <category> skills" and
// "More from <repository>". Each panel holds up to six links. The first few are
// the closest matches by wording and shared topics; the rest go to close
// matches that few other listings link to, so a good skill is not left with
// only its category row. Pure functions over the records
// scripts/build-directory.mjs builds. Install counts are not an input, so the
// weekly refresh leaves these panels as they are.

export const PANEL_SIZE = 6;
// How many of a panel's links are always its closest matches.
export const CLOSEST = 3;
// Listings that fewer than this many related panels link to go first.
export const MIN_RELATED = 6;
// Only a listing's CLOSE nearest candidates can give it one of those places.
export const CLOSE = 24;
// A link to another publisher has to be at least this close: more than the
// bonus for one shared topic, so the wording has to agree as well. A panel with
// fewer matches is shorter; it is never topped up with unrelated skills.
export const MIN_SIMILARITY = 0.12;
export const MIN_SCORE = 80;
// What each shared topic adds to the closeness of two skills.
const TOPIC_BONUS = 0.1;

export const hasListingPage = (s) => Boolean(s.featured || s.full_page);
// A skill whose folder left its publisher's repository keeps its listing, but
// other publishers' pages do not send readers to it.
export const isCurrent = (s) => !s.route || Boolean(s.route.dir);
export const isRecommendable = (s) => hasListingPage(s) && isCurrent(s) && s.score >= MIN_SCORE;

const STOP = new Set("a an and any are as at be by can do does for from get has have how if in into is it its more no not of on or other out so such than that the their them then these this to up use used user users uses using via want wants when which with within without you your agent agents claude code codex skill skills".split(" "));
const words = (text) => (String(text || "").toLowerCase().match(/[a-z0-9]+/g) || []).map((w) => (w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w)).filter((w) => w.length > 1 && !STOP.has(w));

// Cosine similarity of name and description, weighted so that words few
// listings use count for more, plus a small bonus for each shared topic.
export function similarityOf(skills, topicIds) {
  const counts = new Map(), seenIn = new Map();
  for (const s of skills) {
    const tf = new Map();
    for (const w of [...words(s.name), ...words(s.name), ...words(s.display_name), ...words(s.description)]) tf.set(w, (tf.get(w) || 0) + 1);
    counts.set(s.id, tf);
    for (const w of tf.keys()) seenIn.set(w, (seenIn.get(w) || 0) + 1);
  }
  const vectors = new Map();
  for (const [id, tf] of counts) {
    const v = new Map([...tf].map(([w, n]) => [w, (1 + Math.log(n)) * Math.log((1 + skills.length) / seenIn.get(w))]));
    const length = Math.sqrt([...v.values()].reduce((sum, x) => sum + x * x, 0)) || 1;
    for (const [w, x] of v) v.set(w, x / length);
    vectors.set(id, v);
  }
  return (a, b) => {
    const [x, y] = [vectors.get(a.id), vectors.get(b.id)];
    let dot = 0;
    for (const [w, n] of x.size < y.size ? x : y) dot += n * ((x.size < y.size ? y : x).get(w) || 0);
    const mine = new Set(topicIds(a));
    return dot + TOPIC_BONUS * Math.min(3, topicIds(b).filter((t) => mine.has(t)).length);
  };
}

// One panel for every source page. `candidates(s)` is the pool a page may link
// to, `taken(s)` the ids it links to already and `needs(s)` whether a listing
// can be moved up. `inbound` counts the related links each listing has so far
// and is updated as places are given out.
export function fillPanels(sources, { candidates, taken, similarity, inbound, needs, floor = 0, size = PANEL_SIZE }) {
  const ranked = new Map(), panel = new Map();
  for (const s of sources) {
    const skip = taken(s);
    ranked.set(s.id, candidates(s).filter((o) => o.id !== s.id && !skip.has(o.id)).map((o) => ({ s: o, sim: similarity(s, o) })).filter((m) => m.sim >= floor).sort((a, b) => b.sim - a.sim || a.s.id.localeCompare(b.s.id)));
    panel.set(s.id, new Map());
  }
  const add = (id, match) => {
    panel.get(id).set(match.s.id, match);
    inbound.set(match.s.id, (inbound.get(match.s.id) || 0) + 1);
  };
  for (const s of sources) for (const m of ranked.get(s.id).slice(0, Math.min(CLOSEST, size))) add(s.id, m);
  // Which pages a listing is a close match for, closest first.
  const closeTo = new Map();
  for (const s of sources) for (const m of ranked.get(s.id).slice(0, CLOSE)) {
    if (needs(m.s)) closeTo.set(m.s.id, [...(closeTo.get(m.s.id) || []), { page: s.id, match: m }]);
  }
  const short = [...closeTo].map(([id, pages]) => ({ id, pages: pages.sort((a, b) => b.match.sim - a.match.sim || a.page.localeCompare(b.page)) })).sort((a, b) => (inbound.get(a.id) || 0) - (inbound.get(b.id) || 0) || a.id.localeCompare(b.id));
  // One link at a time, so places run out evenly instead of by name.
  for (let level = 1; level <= MIN_RELATED; level += 1) for (const { id, pages } of short) {
    if ((inbound.get(id) || 0) >= level) continue;
    const free = pages.find(({ page }) => panel.get(page).size < size && !panel.get(page).has(id));
    if (free) add(free.page, free.match);
  }
  for (const s of sources) for (const m of ranked.get(s.id)) {
    if (panel.get(s.id).size >= size) break;
    if (!panel.get(s.id).has(m.s.id)) add(s.id, m);
  }
  return new Map([...panel].map(([id, picks]) => [id, [...picks.values()].sort((a, b) => b.sim - a.sim || a.s.id.localeCompare(b.s.id)).map((m) => m.s)]));
}

// Both panels for every listing page: { category, repository }, each a Map of
// skill id to the listings that page links to.
export function planRelated(skills, { topicIds, similar, isFirstParty }) {
  const pages = skills.filter(hasListingPage);
  const similarity = similarityOf(pages, topicIds);
  const inbound = new Map(), linked = new Map();
  for (const s of pages) {
    linked.set(s.id, new Set(similar(s).map((o) => o.id)));
    for (const id of linked.get(s.id)) inbound.set(id, (inbound.get(id) || 0) + 1);
  }
  const by = (key) => { const m = new Map(); for (const s of pages) m.set(key(s), [...(m.get(key(s)) || []), s]); return m; };
  const inRepo = by((s) => s.repo_slug), inCategory = by((s) => s.category);
  const third = pages.filter((s) => !isFirstParty(s));
  const taken = (s) => linked.get(s.id);
  const options = { taken, similarity, inbound, needs: (s) => isRecommendable(s) && !isFirstParty(s) };
  // A repository's own pages first: they are the closest relatives a skill has.
  // Suede's own skills can match on closeness but are never moved up.
  const repository = fillPanels(third, { ...options, needs: isCurrent, candidates: (s) => inRepo.get(s.repo_slug).filter((o) => isCurrent(o) || !isCurrent(s)) });
  const category = fillPanels(pages.filter((s) => s.featured), { ...options, floor: MIN_SIMILARITY, candidates: (s) => inCategory.get(s.category).filter((o) => o.repo_slug !== s.repo_slug && isRecommendable(o)) });
  return { category, repository };
}

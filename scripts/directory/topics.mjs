// Topic pages ("<Topic> skills for Claude Code and Codex") for the Agent
// Skills Directory: the subcategory and task layer that sits under the sixteen
// category directories, so a reader who browses by job, industry, format or
// tool finds a page for it. directory/topics.json holds the taxonomy (groups
// and topics with keyword patterns); this module decides which topics publish
// and which skills each one lists. Pure functions over the expanded skill
// records scripts/build-directory.mjs builds from directory/skills.json.
//
// Matching is deterministic: a skill belongs to a topic when its name (or
// display name) matches the topic's name pattern, when its folder path matches
// the optional path pattern, or when its summary (or, with scope "description",
// its whole description) matches the text pattern and its category is one the
// topic allows. Explicit exclusions remove skills that mention the topic only
// in passing. A skill can belong to several topics; the first match in
// topics.json order is its primary topic.

import fs from "node:fs";
import { hasListingPage, isCurrent } from "./related-listings.mjs";
import { byScore, isNamedFor, nameText, namedFirst } from "./named-first.mjs";
import { isFirstParty } from "./task-pages.mjs";

export const TOPIC_GATE = { minListed: 3 };
// Which published topic pages search engines are asked to index. A topic page
// is thin when it lists fewer than minListed skills AND fewer than
// minFullPages of them have a full graded directory page. Such a page is a
// short table of links out to GitHub: it has no top pick, no ranked answer and
// no skill page of its own to send a reader to. It still publishes for readers
// (the topics hub and every chip link to it) but carries noindex, follow and
// leaves the sitemap until a matching skill earns a full page or the topic
// reaches minListed skills.
//
// minListed is 5 because that is the size the task shortlists already require
// (TASK_GATE.minListed), and because of where the topics sit: in the
// 2026-12-18 snapshot 19 of 192 published topics list 3 or 4 skills, and the
// 10 of them with no full page are the shortest pages in the family. The 9
// that do have a full graded page keep a named top pick, its score and a link
// to its report, so they stay indexable. Every topic already carries its own
// intro and buying guide in topics.json, so editorial text does not separate
// thin pages from the rest and is not part of the rule.
export const TOPIC_INDEX_GATE = { minListed: 5, minFullPages: 1 };
// Topics listing fewer than TOPIC_SMALL_MAX skills get more of what the
// snapshot already knows about them: who publishes the skills, with links to
// each repository listing and publisher profile, and the rest of the topic's
// group when no other topic shares a skill with it. 8 is where the family's
// size distribution thins out (38 topics list 3 to 6 skills, 3 list 7).
export const TOPIC_SMALL_MAX = 8;
export const isThinTopic = (rows) => rows.length < TOPIC_INDEX_GATE.minListed && rows.filter((s) => s.featured).length < TOPIC_INDEX_GATE.minFullPages;
export const TOPIC_CHIPS_MAX = 6;
export const RELATED_TOPICS_MAX = 8;

const firstSentence = (t) => (String(t || "").replace(/\s+/g, " ").trim().match(/^.*?[.!?](?=\s|$)/) || [String(t || "")])[0];
const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function loadTopicConfig(file, categorySlugs) {
  const cfg = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!Array.isArray(cfg.groups) || !cfg.groups.length) throw new Error("topics.json: expected a groups array");
  if (!Array.isArray(cfg.topics) || !cfg.topics.length) throw new Error("topics.json: expected a topics array");
  const groupIds = new Set();
  for (const g of cfg.groups) {
    if (!ID_RE.test(g.id || "") || groupIds.has(g.id)) throw new Error(`topics.json: invalid or duplicate group id ${g.id}`);
    groupIds.add(g.id);
    for (const k of ["name", "intro"]) if (typeof g[k] !== "string" || !g[k].trim()) throw new Error(`topics.json: group ${g.id} needs ${k}`);
    if (/—/.test(`${g.name}${g.intro}`)) throw new Error(`topics.json: group ${g.id} contains an em dash`);
    for (const c of g.categories || []) if (!categorySlugs.has(c)) throw new Error(`topics.json: group ${g.id} names unknown category ${c}`);
    g.futurepedia = g.futurepedia || [];
  }
  const ids = new Set();
  const names = new Set();
  for (const t of cfg.topics) {
    if (!ID_RE.test(t.id || "") || ids.has(t.id)) throw new Error(`topics.json: invalid or duplicate topic id ${t.id}`);
    ids.add(t.id);
    if (typeof t.name !== "string" || !t.name.trim()) throw new Error(`topics.json: ${t.id} needs a name`);
    if (names.has(t.name.toLowerCase())) throw new Error(`topics.json: duplicate topic name ${t.name}`);
    names.add(t.name.toLowerCase());
    if (!groupIds.has(t.group)) throw new Error(`topics.json: ${t.id} names unknown group ${t.group}`);
    if (!t.name_re && !t.text_re && !t.path_re) throw new Error(`topics.json: ${t.id} needs name_re, path_re or text_re`);
    if (t.text_re && !(t.categories || []).length) throw new Error(`topics.json: ${t.id} text matches need a category allowlist`);
    for (const c of [...(t.categories || []), ...(t.nameCategories || [])]) if (!categorySlugs.has(c)) throw new Error(`topics.json: ${t.id} names unknown category ${c}`);
    if (t.scope && !["summary", "description"].includes(t.scope)) throw new Error(`topics.json: ${t.id} scope must be summary or description`);
    for (const k of ["intro", "noun"]) if (t[k] !== undefined && (typeof t[k] !== "string" || !t[k].trim())) throw new Error(`topics.json: ${t.id} ${k} must be text`);
    if (t.guide !== undefined && (!Array.isArray(t.guide) || t.guide.some((p) => typeof p !== "string" || !p.trim()))) throw new Error(`topics.json: ${t.id} guide must be a list of paragraphs`);
    if (/—/.test(`${t.name}${t.intro || ""}${t.noun || ""}${(t.guide || []).join("")}`)) throw new Error(`topics.json: ${t.id} contains an em dash`);
    t.futurepedia = t.futurepedia || [];
    t.noun = t.noun || t.name;
    t.nameRe = t.name_re ? new RegExp(t.name_re, "i") : null;
    t.pathRe = t.path_re ? new RegExp(t.path_re, "i") : null;
    t.textRe = t.text_re ? new RegExp(t.text_re, "i") : null;
    t.excludeSet = new Set((t.exclude || []).map((x) => x.toLowerCase()));
  }
  return cfg;
}

// Whether a skill's summary (or, with scope "description", its description)
// matches the topic's text pattern, in a category the topic allows.
function mentionsTopic(topic, s) {
  if (!topic.textRe || !topic.categories.includes(s.category)) return false;
  return topic.textRe.test(topic.scope === "description" ? String(s.description || "") : s.summary || firstSentence(s.description));
}

// Why a skill matched a topic, or null. "name" outranks "path" outranks "text".
export function topicMatch(topic, s) {
  if (topic.excludeSet.has(`${s.repo}/${s.slug}`.toLowerCase())) return null;
  const nameFits = !topic.nameCategories || topic.nameCategories.includes(s.category);
  if (topic.nameRe && nameFits && topic.nameRe.test(nameText(s))) return "name";
  if (topic.pathRe && nameFits && s.dir !== "." && topic.pathRe.test(String(s.dir).replace(/[-_/]+/g, " "))) return "path";
  return mentionsTopic(topic, s) ? "text" : null;
}

// Table order matches the category pages: full pages first, then by name.
const byListing = (a, b) => Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name) || a.repo.localeCompare(b.repo);

// Every topic with its matches, gate result and table rows, grouped.
export function planTopics(cfg, skills) {
  const topics = cfg.topics.map((topic) => {
    const reasons = new Map();
    for (const s of skills) {
      const r = topicMatch(topic, s);
      if (r) reasons.set(s.id, r);
    }
    const rows = skills.filter((s) => reasons.has(s.id)).sort(byListing);
    // The rows named for the topic, which every ranked list puts first
    // (named-first.mjs). The table itself keeps its own order.
    const named = new Set(rows.filter((s) => reasons.get(s.id) === "name" && isNamedFor(topic.nameRe, s, mentionsTopic(topic, s))).map((s) => s.id));
    const strong = rows.filter((s) => s.featured && s.score >= 80);
    const published = rows.length >= TOPIC_GATE.minListed;
    const categories = [...new Set(rows.map((s) => s.category))];
    return { topic, rows, reasons, named, strong, published, indexable: published && !isThinTopic(rows), categories };
  });
  const byGroup = new Map(cfg.groups.map((g) => [g.id, { group: g, topics: [] }]));
  for (const t of topics) byGroup.get(t.topic.group).topics.push(t);
  return { topics, groups: [...byGroup.values()] };
}

// The skills a topic page names first, one from each repository: the page's
// own ranked shortlist when it carries one (`shortlist`, the rows of the task
// the topic owns), so the summary and the shortlist never name different
// leaders, else its full pages in named-first order. Suede's own skills are
// never ranked.
export function topicLeaders(t, shortlist = null, n = 3) {
  const ranked = shortlist || t.rows.filter((s) => s.featured && !isFirstParty(s)).sort(namedFirst((s) => t.named.has(s.id), byScore));
  const leaders = [];
  for (const s of ranked) {
    if (leaders.some((o) => o.repo_slug === s.repo_slug)) continue;
    leaders.push(s);
    if (leaders.length === n) break;
  }
  return leaders;
}

// The topics that list a skill, in topics.json order; the first is primary.
export function topicsBySkill(plan) {
  const m = new Map();
  for (const t of plan.topics) {
    if (!t.published) continue;
    for (const s of t.rows) m.set(s.id, [...(m.get(s.id) || []), t]);
  }
  return m;
}

// Skills that share the most topics with `s` (then the highest score), from
// other repositories, for a "similar skills" panel. Any skill with its own page
// and a current source folder can appear.
export function similarByTopic(s, bySkill, max = 6) {
  const mine = bySkill.get(s.id) || [];
  if (!mine.length) return [];
  const counts = new Map();
  for (const t of mine) for (const o of t.rows) {
    if (o.id === s.id || o.repo_slug === s.repo_slug || !hasListingPage(o) || !isCurrent(o)) continue;
    counts.set(o.id, { s: o, n: (counts.get(o.id)?.n || 0) + 1 });
  }
  return [...counts.values()].sort((a, b) => b.n - a.n || b.s.score - a.s.score || a.s.id.localeCompare(b.s.id)).slice(0, max).map((x) => x.s);
}

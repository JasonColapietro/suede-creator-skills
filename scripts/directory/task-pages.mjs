// Task pages ("Claude Code skills for <job>") and "<skill> alternatives" pages
// for the Agent Skills Directory. Pure functions over the expanded skill
// records scripts/build-directory.mjs builds from directory/skills.json; the
// keyword map lives in directory/task-pages.json. The build renders the pages;
// this module decides which pages exist and which skills each one ranks.
//
// Matching is deterministic: a skill belongs to a job when its name matches the
// job's name pattern, or when its one-sentence summary (the first sentence of
// its description when it has no full page) matches the job's text pattern and
// its category is one the job allows (`nameCategories` narrows name matches
// the same way for broad words such as "review"). Explicit exclusions remove skills whose
// summary mentions the job only in passing.

import fs from "node:fs";
import { isNamedFor, nameText, namedFirst } from "./named-first.mjs";

// Suede publishes the directory, so its own skills never appear in a
// ranking or as an alternative: the directory promises neutrality.
export const FIRST_PARTY_REPOS = new Set(["jasoncolapietro/suede-creator-skills"]);
export const isFirstParty = (s) => FIRST_PARTY_REPOS.has(String(s.repo).toLowerCase()) || /^suede-ai\//i.test(String(s.repo));

export const TASK_GATE = { minListed: 5, minStrongPages: 3, strongScore: 80 };
// One page per search intent. A task shortlist and a topic page can match the
// same skills ("best Claude Code skills for SEO" and "SEO skills"), and two
// URLs then compete for one query. A job in task-pages.json names the topic
// that owns its intent with `owner`; the build renders the ranked shortlist on
// that topic page, sends /for/<id>/ there with a permanent redirect and points
// every internal link at the owner.
//
// The rule behind each `owner`, measured on a job's full match set against a
// topic's rows (Suede's own skills left out of both, as on every ranking): the
// job is a duplicate when the two sets are near-identical (Jaccard overlap of
// minJaccard or more) or when the topic already lists nearly every skill the
// job matched (coverage of minCoverage or more). A job below both figures for
// every topic is a distinct audience angle and keeps its own /for/ page.
// `owner` is declared rather than recomputed at build time so a weekly data
// refresh cannot flip a URL between a page and a redirect; run
// `node scripts/directory/task-owners.mjs` to compare the declarations with
// the current snapshot. OWNER_FLOOR is the overlap a declared owner must keep:
// below it the declaration is wrong and the build stops.
export const TASK_OWNER_RULE = { minJaccard: 0.6, minCoverage: 0.85 };
export const OWNER_FLOOR = { minCoverage: 0.5 };
export const TABLE_MAX = 15;
export const PER_REPO_MAX = 3;
export const ALTERNATIVES_MIN_PEERS = 3;
export const ALTERNATIVES_MAX = 8;

// "a" or "an" for a phrase, by how its first word is said rather than spelled.
// An acronym read letter by letter takes "an" when its first letter's name
// starts with a vowel sound (SEO, SQL, AWS, LLM, MCP, iOS, HTML) and "a"
// otherwise (PDF, UI); an acronym said as a word (RAG, SaaS) follows the word.
const VOWEL_SOUND_LETTERS = new Set([..."AEFHILMNORSX"]);
const WORD_ACRONYMS = new Set(["RAG", "SAAS", "NASA", "JSON", "YAML", "GIF", "JPEG", "SCSS", "SASS", "CRUD", "REST", "OAUTH", "WASM", "LAN", "SIM", "SOAP"]);
const CONSONANT_SOUND_WORDS = /^(?:uni(?!nstall|ndent|mport)|use|usu|uti|ura|ure|uro|eu|ewe|one\b|once\b|ubiq|ufo)/i;
const VOWEL_SOUND_WORDS = /^(?:hour|honest|honor|honour|heir)/i;
export function indefiniteArticle(phrase) {
  const word = String(phrase || "").trim().split(/[\s/-]+/)[0] || "";
  if (!word) return "a";
  if (/^\d/.test(word)) return /^(?:8|11|18)(?!\d)|^8\d/.test(word) ? "an" : "a";
  const letters = word.replace(/[^A-Za-z]/g, "");
  // Letter-by-letter acronyms: two or more capitals after an optional
  // lowercase prefix letter (iOS, eBPF), or a lone capital.
  const acronym = /^[a-z]?[A-Z]{2,}[a-z]*$/.test(letters) && !WORD_ACRONYMS.has(letters.toUpperCase()) || /^[A-Z]$/.test(letters);
  if (acronym) return VOWEL_SOUND_LETTERS.has(letters[0].toUpperCase()) ? "an" : "a";
  if (VOWEL_SOUND_WORDS.test(letters)) return "an";
  if (CONSONANT_SOUND_WORDS.test(letters)) return "a";
  return /^[aeiou]/i.test(letters) ? "an" : "a";
}
export const withArticle = (phrase) => `${indefiniteArticle(phrase)} ${phrase}`;

const firstSentence = (t) => (String(t || "").replace(/\s+/g, " ").trim().match(/^.*?[.!?](?=\s|$)/) || [String(t || "")])[0];

export function loadTaskConfig(file, categorySlugs) {
  const cfg = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!Array.isArray(cfg.jobs) || !cfg.jobs.length) throw new Error("task-pages.json: expected a jobs array");
  const ids = new Set();
  for (const j of cfg.jobs) {
    if (!/^[a-z0-9-]+$/.test(j.id) || ids.has(j.id)) throw new Error(`task-pages.json: invalid or duplicate id ${j.id}`);
    ids.add(j.id);
    for (const k of ["job", "topic", "noun", "name"]) if (typeof j[k] !== "string" || !j[k].trim()) throw new Error(`task-pages.json: ${j.id} needs ${k}`);
    if (/—/.test(`${j.job}${j.topic}${j.noun}`)) throw new Error(`task-pages.json: ${j.id} contains an em dash`);
    for (const c of [...(j.categories || []), ...(j.nameCategories || [])]) if (!categorySlugs.has(c)) throw new Error(`task-pages.json: ${j.id} names unknown category ${c}`);
    if (j.text && !(j.categories || []).length) throw new Error(`task-pages.json: ${j.id} text matches need a category allowlist`);
    if (j.owner !== undefined && (typeof j.owner !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(j.owner))) throw new Error(`task-pages.json: ${j.id} owner must be a topic id`);
    j.nameRe = new RegExp(j.name, "i");
    j.textRe = j.text ? new RegExp(j.text, "i") : null;
    j.excludeSet = new Set((j.exclude || []).map((x) => x.toLowerCase()));
  }
  return cfg;
}

// Whether a skill's one-sentence summary matches the job, in a category the job
// allows.
const mentionsJob = (job, s) => Boolean(job.textRe) && job.categories.includes(s.category) && job.textRe.test(s.summary || firstSentence(s.description));

// Why a skill matched, or null. "name" outranks "text" when two skills tie.
export function matchReason(job, s) {
  if (isFirstParty(s) || job.excludeSet.has(`${s.repo}/${s.slug}`.toLowerCase())) return null;
  const nameFits = !job.nameCategories || job.nameCategories.includes(s.category);
  if (nameFits && job.nameRe.test(nameText(s))) return "name";
  return mentionsJob(job, s) ? "text" : null;
}

// Score order with the shortlist's own tie-break. The match list and the
// alternatives pages use it as it is; a shortlist puts named skills first.
const rank = (a, b) =>
  b.s.score - a.s.score || (a.reason === "name" ? 0 : 1) - (b.reason === "name" ? 0 : 1) || Number(b.s.featured) - Number(a.s.featured) || b.s.lists.length - a.s.lists.length || a.s.id.localeCompare(b.s.id);

// Every job with its matches, gate result and the ranked table rows.
export function planTasks(cfg, skills) {
  return cfg.jobs.map((job) => {
    const matches = skills.map((s) => ({ s, reason: matchReason(job, s) })).filter((m) => m.reason).sort(rank);
    const strong = matches.filter((m) => m.s.featured && m.s.score >= TASK_GATE.strongScore);
    const published = matches.length >= TASK_GATE.minListed && strong.length >= TASK_GATE.minStrongPages;
    const named = new Set(matches.filter((m) => m.reason === "name" && isNamedFor(job.nameRe, m.s, mentionsJob(job, m.s))).map((m) => m.s.id));
    // The table puts skills named for the job first (named-first.mjs), then
    // caps each repository, so one large collection cannot fill a comparison
    // on its own.
    const perRepo = new Map();
    const rows = [];
    for (const m of [...matches].sort(namedFirst((x) => named.has(x.s.id), rank))) {
      const n = perRepo.get(m.s.repo_slug) || 0;
      if (n >= PER_REPO_MAX) continue;
      perRepo.set(m.s.repo_slug, n + 1);
      rows.push(m.s);
      if (rows.length === TABLE_MAX) break;
    }
    return { job, matches: matches.map((m) => m.s), reasons: new Map(matches.map((m) => [m.s.id, m.reason])), named, strong: strong.map((m) => m.s), published, rows };
  });
}

// How much of a task's match set a topic page already lists. `matches` is a
// planned task's full match list and `topicRows` a planned topic's rows.
export function taskTopicOverlap(matches, topicRows) {
  const a = new Set(matches.map((s) => s.id));
  const b = new Set(topicRows.filter((s) => !isFirstParty(s)).map((s) => s.id));
  let shared = 0;
  for (const id of a) if (b.has(id)) shared++;
  const union = a.size + b.size - shared;
  return { shared, jaccard: union ? shared / union : 0, coverage: a.size ? shared / a.size : 0 };
}
export const isDuplicateOverlap = (o) => o.jaccard >= TASK_OWNER_RULE.minJaccard || o.coverage >= TASK_OWNER_RULE.minCoverage;

// The topic that owns each consolidated task: a Map from job id to the planned
// topic. Throws when a declared owner is not a published topic, shares too few
// skills with the job, or is claimed by two jobs.
export function resolveTaskOwners(tasks, topics) {
  const byId = new Map(topics.filter((t) => t.published).map((t) => [t.topic.id, t]));
  const owners = new Map();
  const claimed = new Map();
  for (const t of tasks) {
    if (!t.published || !t.job.owner) continue;
    const topic = byId.get(t.job.owner);
    if (!topic) throw new Error(`task-pages.json: ${t.job.id} owner ${t.job.owner} is not a published topic`);
    if (claimed.has(topic.topic.id)) throw new Error(`task-pages.json: ${t.job.id} and ${claimed.get(topic.topic.id)} both name owner ${topic.topic.id}`);
    const o = taskTopicOverlap(t.matches, topic.rows);
    if (o.coverage < OWNER_FLOOR.minCoverage) throw new Error(`task-pages.json: ${t.job.id} shares ${o.shared} of ${t.matches.length} skills with owner ${topic.topic.id}; drop the owner or pick another topic`);
    claimed.set(topic.topic.id, t.job.id);
    owners.set(t.job.id, topic);
  }
  return owners;
}

// One alternatives page per full-page skill scoring 80 or more that matches a
// published task and has at least three full-page peers from other
// repositories in the same category and the same primary job. The primary job
// is the first published job, in task-pages.json order, whose name pattern
// matches the skill, else the first that matches its summary. Sharing a job
// and a category keeps peers to skills that do the same work. Eligibility
// reads every match, not only the capped task table (TABLE_MAX rows,
// PER_REPO_MAX per repository): the table cap keeps one collection from
// filling a ranking, and it should not decide which strong skills get an
// alternatives page.
export function planAlternatives(tasks) {
  const live = tasks.filter((t) => t.published);
  const primary = new Map();
  for (const pass of ["name", "text"]) {
    for (const t of live) {
      for (const s of t.matches) {
        if (!s.featured || s.score < TASK_GATE.strongScore || primary.has(s.id)) continue;
        if (pass === "name" && t.reasons.get(s.id) !== "name") continue;
        primary.set(s.id, t);
      }
    }
  }
  const out = [];
  for (const [id, t] of primary) {
    const s = t.matches.find((o) => o.id === id);
    const peers = t.matches.filter((o) => o.featured && o.repo_slug !== s.repo_slug && o.category === s.category);
    if (peers.length < ALTERNATIVES_MIN_PEERS) continue;
    // Peers in score order, one per repository first, so the list compares
    // publishers rather than one collection's siblings.
    const seen = new Set();
    const first = [];
    const rest = [];
    for (const o of peers) {
      (seen.has(o.repo_slug) ? rest : first).push(o);
      seen.add(o.repo_slug);
    }
    out.push({ s, task: t, peers: [...first, ...rest].slice(0, ALTERNATIVES_MAX).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)) });
  }
  return out.sort((a, b) => a.s.id.localeCompare(b.s.id));
}

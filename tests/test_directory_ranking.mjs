// The order of every ranked list for a job (scripts/directory/named-first.mjs):
// skills whose name or title matches the job come first, then the other
// matches, and each group keeps its score order and tie-break. Unit tests cover
// the rule, word boundaries included; page tests check that the summary, meta
// description, FAQ, structured data, tiles, task index and llms.txt line of
// every page in docs/directory/ name the leader the rule picks. Joined to
// `npm run test:directory` through an import in tests/test_directory_seo.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ORDER_RULE, byScore, isNamedFor, nameMatch, namedFirst } from "../scripts/directory/named-first.mjs";
import { loadTopicConfig, planTopics, topicLeaders } from "../scripts/directory/topics.mjs";
import { loadTaskConfig, planTasks, planAlternatives, resolveTaskOwners, isFirstParty, PER_REPO_MAX } from "../scripts/directory/task-pages.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const docs = path.join(repoRoot, "docs");
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "skill";
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&middot;/g, "·").replace(/&amp;/g, "&");
const text = (html) => decode(html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim());
const read = (rel) => fs.readFileSync(path.join(docs, rel, "index.html"), "utf8");
const label = (s) => s.display_name || s.name;

// A small expanded record, shaped like the build's.
function rec(over) {
  const repo = over.repo || `${over.name}/skills`;
  const slug = over.slug || over.name;
  return { repo, slug, name: over.name, display_name: null, dir: `skills/${slug}`, category: "marketing-seo", summary: "", description: "", featured: true, score: 90, lists: [], id: `${slugify(repo.split("/")[0])}/${slugify(repo.split("/")[1])}/${slug}`, repo_slug: repo.split("/").map(slugify).join("/"), ...over };
}
const CATS = new Set(["marketing-seo", "developer-tools"]);
function load(loader, name, value) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "suede-ranking-")), name);
  fs.writeFileSync(file, JSON.stringify(value));
  return loader(file, CATS);
}
const topicPlan = (topic, skills) => planTopics(load(loadTopicConfig, "topics.json", { groups: [{ id: "g", name: "G", intro: "Group." }], topics: [{ id: "t", name: "T", group: "g", ...topic }] }), skills).topics[0];
const taskPlan = (job, skills) => planTasks(load(loadTaskConfig, "task-pages.json", { jobs: [{ id: "t", job: "T", topic: "T", noun: "T", ...job }] }), skills)[0];
const names = (rows) => rows.map((s) => s.name);

// The live configuration and snapshot, expanded the way the build expands them.
const data = JSON.parse(fs.readFileSync(path.join(repoRoot, "directory", "skills.json"), "utf8"));
const skills = data.skills.map((c) => {
  const [owner, name] = c.repo.split("/");
  const repoSlug = `${slugify(owner)}/${slugify(name)}`;
  return { ...c, id: `${repoSlug}/${c.slug}`, owner, repo_slug: repoSlug, featured: Boolean(c.featured), lists: data.repos[c.repo].lists };
});
const categories = new Set(JSON.parse(fs.readFileSync(path.join(repoRoot, "directory", "categories.json"), "utf8")).map((c) => c.slug));
const topicConfig = loadTopicConfig(path.join(repoRoot, "directory", "topics.json"), categories);
const plan = planTopics(topicConfig, skills);
const topics = plan.topics.filter((t) => t.published);
const tasks = planTasks(loadTaskConfig(path.join(repoRoot, "directory", "task-pages.json"), categories), skills).filter((t) => t.published);
const owners = resolveTaskOwners(tasks, plan.topics);
const ownedBy = new Map([...owners].map(([id, t]) => [t.topic.id, tasks.find((k) => k.job.id === id)]));
const leaders = (t) => topicLeaders(t, ownedBy.get(t.topic.id)?.rows);

// ------------------------------------------------------------ the rule

test("a skill named for the job ranks ahead of a higher-scoring skill that only mentions it", () => {
  const rows = [
    rec({ name: "brand-setup", score: 99, summary: "Sets up a brand for an SEO project." }),
    rec({ name: "seo-audit", score: 80 }),
    rec({ name: "checker", display_name: "SEO Checker", score: 85 }),
    rec({ name: "planner", score: 97, summary: "Plans SEO work." }),
  ];
  const topic = topicPlan({ name_re: "\\bseo\\b", text_re: "\\bseo\\b", categories: ["marketing-seo"] }, rows);
  assert.deepEqual([...topic.named].sort(), [rows[1].id, rows[2].id].sort(), "a match in the name or in the title counts");
  assert.deepEqual(names(topicLeaders(topic, null, 4)), ["checker", "seo-audit", "brand-setup", "planner"]);
  const task = taskPlan({ name: "\\bseo\\b", text: "\\bseo\\b", categories: ["marketing-seo"] }, rows);
  assert.deepEqual(names(task.rows), ["checker", "seo-audit", "brand-setup", "planner"]);
  assert.deepEqual(names(task.matches), ["brand-setup", "planner", "checker", "seo-audit"], "the match list itself stays in score order");
});

test("inside each group the order is still score, then the list's own tie-break", () => {
  const rows = [
    rec({ name: "seo-c", score: 90, lists: [] }),
    rec({ name: "seo-b", score: 90, lists: ["x"] }),
    rec({ name: "seo-a", score: 90, lists: [] }),
    rec({ name: "seo-top", score: 91 }),
  ];
  const expected = ["seo-top", "seo-b", "seo-a", "seo-c"];
  const config = { name_re: "\\bseo\\b" };
  assert.deepEqual(names(topicLeaders(topicPlan(config, rows), null, 4)), expected);
  assert.deepEqual(names([...rows].sort(byScore)), expected, "all named: the plain score order");
  assert.deepEqual(names([...rows].sort(namedFirst(() => false, byScore))), expected, "none named: the plain score order");
  assert.deepEqual(names(taskPlan({ name: "\\bseo\\b" }, [...rows, rec({ name: "seo-listing", score: 90, featured: false })]).rows), ["seo-top", "seo-b", "seo-a", "seo-c", "seo-listing"], "a shortlist still prefers a full page on a tie");
});

test("short and ambiguous topic words match whole words only", () => {
  const re = (id) => topicConfig.topics.find((t) => t.id === id).nameRe;
  for (const [id, named, not] of [
    ["golang", ["go-ci", "write_go_tests"], ["google-calendar", "django-access-review", "mongo-helper", "goal-tracker", "cargo-audit"]],
    ["ads", ["ads", "ad-creative"], ["roadmap-planner", "loads-of-data", "add-feature", "leads-finder"]],
    ["ci-cd", ["ci-speedup", "go-ci"], ["citation-management", "pricing-advisor", "social-post"]],
    ["rag-retrieval", ["pinecone-rag"], ["storage-setup", "drag-and-drop", "fragment-shader"]],
    ["aws", ["aws-cdk", "s3-sync"], ["laws-and-policy", "drawsvg"]],
    ["evals", ["llm-evals"], ["medieval-story", "retrieval"]],
    ["rust", ["rust-best-practices"], ["trust-center", "frustration-log"]],
    ["seo", ["seo", "ai-seo"], ["museology"]],
  ]) {
    for (const name of named) assert.equal(nameMatch(re(id), rec({ name })), "word", `${id}: ${name}`);
    for (const name of not) assert.notEqual(nameMatch(re(id), rec({ name })), "word", `${id}: ${name}`);
  }
});

test("a match that starts inside a longer word counts only when the summary agrees", () => {
  const arize = /arize/i;
  assert.equal(nameMatch(arize, rec({ name: "arize-tracing" })), "word");
  assert.equal(nameMatch(arize, rec({ name: "hn-summarize" })), "inside", "summarize contains arize");
  assert.equal(nameMatch(arize, rec({ name: "hn-summarize", display_name: "Arize Digest" })), "word", "any match that starts a word is enough");
  assert.equal(nameMatch(arize, rec({ name: "tracing" })), null);
  assert.equal(nameMatch(null, rec({ name: "tracing" })), null);
  assert.equal(isNamedFor(arize, rec({ name: "hn-summarize" }), false), false);
  assert.equal(isNamedFor(/slop/i, rec({ name: "unslop" }), true), true);
  // On the live map: a summarizer is not named for agent observability, and
  // unslop, whose summary is about AI writing, is named for humanizing.
  const named = (id, name) => { const t = topics.find((x) => x.topic.id === id); return t.rows.filter((s) => s.name === name).map((s) => t.named.has(s.id)); };
  assert.deepEqual(named("agent-observability", "hn-summarize"), [false]);
  assert.deepEqual(named("ai-humanizer", "unslop"), [true]);
});

test("a folder match is not a name match", () => {
  const rows = [rec({ name: "helper", dir: "skills/seo/helper", score: 99 }), rec({ name: "seo-audit", score: 80 }), rec({ name: "seo-fix", score: 79 })];
  const t = topicPlan({ name_re: "\\bseo\\b", path_re: "\\bseo\\b" }, rows);
  assert.equal(t.reasons.get(rows[0].id), "path");
  assert.deepEqual(names(topicLeaders(t)), ["seo-audit", "seo-fix", "helper"]);
});

test("leaders come one from each repository, and Suede's own skills are never ranked", () => {
  const rows = [
    rec({ name: "seo-one", repo: "a/r", score: 95 }),
    rec({ name: "seo-two", repo: "a/r", score: 94 }),
    rec({ name: "suede-seo-audit", display_name: "Suede SEO Audit Skills", repo: "JasonColapietro/suede-creator-skills", score: 99 }),
    rec({ name: "seo-three", repo: "b/r", score: 80 }),
    rec({ name: "seo-no-page", repo: "c/r", score: 98, featured: false }),
  ];
  const config = { name_re: "\\bseo\\b" };
  const t = topicPlan(config, rows);
  assert.ok(t.named.has(rows[2].id), "the rule treats a Suede skill's name like any other; only the ranking leaves it out");
  assert.deepEqual(names(topicLeaders(t)), ["seo-one", "seo-three"]);
  assert.deepEqual(names(topicLeaders(t, [rows[4], rows[0], rows[1], rows[3]])), ["seo-no-page", "seo-one", "seo-three"], "a page with a shortlist takes its leaders from it");
  for (const x of topics) assert.ok(!leaders(x).some(isFirstParty), `${x.topic.id}: a Suede skill leads`);
  for (const k of tasks) assert.ok(!k.rows.some(isFirstParty), `${k.job.id}: a Suede skill reached a shortlist`);
});

test("a shortlist caps each repository after named skills move up", () => {
  const rows = [
    ...[99, 98, 97, 96].map((score) => rec({ name: `mention-${score}`, repo: "big/r", score, summary: "Helps with SEO." })),
    ...[90, 89, 88, 87].map((score) => rec({ name: `seo-${score}`, repo: "big/r", score })),
    rec({ name: "seo-other", repo: "small/r", score: 70 }),
  ];
  const t = taskPlan({ name: "\\bseo\\b", text: "\\bseo\\b", categories: ["marketing-seo"] }, rows);
  assert.equal(PER_REPO_MAX, 3);
  assert.deepEqual(names(t.rows), ["seo-90", "seo-89", "seo-88", "seo-other"]);
});

test("alternatives pages keep their score order", () => {
  for (const a of planAlternatives(tasks)) assert.deepEqual(a.peers.map((s) => s.score), a.peers.map((s) => s.score).sort((x, y) => y - x), a.s.id);
});

// ------------------------------------------------------------ the live lists

test("every shortlist and every topic's leaders follow the rule on the current snapshot", () => {
  const check = (id, rows, named) => {
    const split = rows.findIndex((s) => !named.has(s.id));
    const groups = split < 0 ? [rows] : [rows.slice(0, split), rows.slice(split)];
    assert.ok(!groups[1]?.some((s) => named.has(s.id)), `${id}: a named skill sits below a mention`);
    for (const g of groups) assert.deepEqual(g.map((s) => s.score), g.map((s) => s.score).sort((a, b) => b - a), `${id}: a group is out of score order`);
  };
  for (const k of tasks) check(`for/${k.job.id}`, k.rows, k.named);
  for (const t of topics.filter((x) => !ownedBy.has(x.topic.id))) check(t.topic.id, topicLeaders(t, null, 50), t.named);
  // The case that prompted the rule: a brand setup skill that mentions SEO
  // outscored every skill named for it.
  const seo = leaders(topics.find((t) => t.topic.id === "seo"));
  assert.ok(seo.length === 3 && seo.every((s) => /\bseo\b/i.test(s.name.replace(/-/g, " "))), names(seo).join(", "));
});

// ------------------------------------------------------------ the built pages

const faqOf = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((n) => n["@type"] === "FAQPage");
const metaOf = (html) => decode(html.match(/<meta name="description" content="([^"]*)"/)[1]);
// A leader named in a meta description: "X ranks first" or "First: X (95/100)".
const metaLeader = (d) => (d.match(/\. (\S(?:(?!\. ).)*?) ranks first \(/) || d.match(/ First: (.+?) \(\d+\/100\)/) || [])[1] || null;

test("a topic page's summary, meta description, FAQ and structured data name the same first skill", () => {
  let checked = 0;
  for (const t of topics) {
    const rel = `directory/topics/${t.topic.id}/`;
    const html = read(rel);
    const best = leaders(t);
    const summary = html.match(/<p class="answer"><b>First-ranked[\s\S]*?<\/p>/)?.[0];
    if (!best.length) { assert.equal(summary, undefined, `${rel}: no ranked skill, no summary`); continue; }
    checked++;
    const linked = [...summary.matchAll(/<a href="[^"]*"[^>]*>([^<]*)<\/a> from (\S+) \((\d+)\/100\)/g)].map((m) => [decode(m[1]), m[2], Number(m[3])]);
    assert.deepEqual(linked, best.map((s) => [label(s), s.repo, s.score]), `${rel}: summary`);
    const named = metaLeader(metaOf(html));
    if (named) assert.equal(named, label(best[0]), `${rel}: meta description`);
    const [question] = faqOf(html).mainEntity;
    assert.match(question.name, /^Which .+ skill ranks first\?$/, rel);
    assert.ok(question.acceptedAnswer.text.startsWith(`${label(best[0])} from ${best[0].repo} ranks first`) && question.acceptedAnswer.text.includes(ORDER_RULE), `${rel}: FAQ`);
    assert.ok(text(html).includes(question.acceptedAnswer.text), `${rel}: the FAQ answer is on the page`);
    const k = ownedBy.get(t.topic.id);
    if (k) assert.equal(best[0].id, k.rows[0].id, `${rel}: the summary and the shortlist lead with different skills`);
    assert.ok(text(html.replace(/<section class="panel faq"[\s\S]*?<\/section>/, "")).includes(ORDER_RULE), `${rel}: the order is stated beside the ranking`);
  }
  assert.ok(checked > 150, `only ${checked} topic pages rank a skill`);
});

test("no ranked page says the first skill is the highest-scoring one", () => {
  const pages = [...topics.map((t) => `directory/topics/${t.topic.id}/`), ...tasks.filter((t) => !t.job.owner).map((t) => `directory/for/${t.job.id}/`), "directory/for/"];
  // Publishers' own descriptions sit in desc cells and are not our claims.
  for (const rel of pages) assert.doesNotMatch(decode(read(rel).replace(/<td class="desc">[\s\S]*?<\/td>/g, "")), /highest-scoring|has the highest Suede Skill Check score|ranked by (?:the )?Suede Skill Check|leads at \d/i, rel);
});

test("task pages, the task index, the topic tiles and llms.txt name the first skill of each shortlist", () => {
  const index = read("directory/for/");
  const llms = fs.readFileSync(path.join(docs, "llms.txt"), "utf8");
  assert.ok(index.includes(ORDER_RULE.replace(/'/g, "&#39;")), "the task index states the order");
  assert.ok(llms.split("\n").find((l) => l.startsWith("- [Claude Code skills by task]")).includes(ORDER_RULE), "llms.txt states the order");
  for (const k of tasks) {
    const top = k.rows[0];
    const row = index.match(new RegExp(`<b>Best Claude Code skills for ${k.job.topic.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</b><span>Top pick: ([^<]*)`));
    assert.ok(row && decode(row[1]).startsWith(`${label(top)} (${top.score}/100)`), `task index: ${k.job.id}`);
    const line = llms.split("\n").find((l) => l.startsWith(`  - [Best Claude Code skills for ${k.job.topic}](`));
    assert.ok(line?.includes(`: ${label(top)} from ${top.repo} ranks first with ${top.score}/100;`), `llms.txt: ${k.job.id}`);
    const html = read(k.job.owner ? `directory/topics/${k.job.owner}/` : `directory/for/${k.job.id}/`);
    const table = html.match(/id="task-skills">[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/)[1];
    assert.deepEqual([...table.matchAll(/<td class="name"><a[^>]*>([^<]*)<\/a>/g)].map((m) => decode(m[1])), k.rows.map(label), `${k.job.id}: table order`);
  }
  const hub = read("directory/topics/");
  const tiles = [...hub.matchAll(/<a class="topic-tile" href="([^"]+)\/"[\s\S]*?<span class="tile-top-name">([^<]*)<\/span>/g)];
  assert.ok(tiles.length >= 10, `${tiles.length} tiles`);
  for (const [, id, name] of tiles) assert.equal(decode(name), label(leaders(topics.find((t) => t.topic.id === id))[0]), `tile: ${id}`);
});

// One page per search intent, and no thin page in the index.
//
// 1. A task shortlist whose skills a topic page already lists is consolidated
//    into that topic (`owner` in directory/task-pages.json, rule in
//    scripts/directory/task-pages.mjs): the shortlist renders on the topic
//    page, /for/<id>/ is a permanent redirect in vercel.json with a noindex
//    stub behind it, and no page links to the old address.
// 2. A topic page under TOPIC_INDEX_GATE (scripts/directory/topics.mjs)
//    publishes for readers but carries noindex, follow and leaves the sitemap.
//
// Unit tests cover the two rules; page tests read the committed output in
// docs/directory/. Joined to `npm run test:directory` through an import in
// tests/test_directory_seo.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadTopicConfig, planTopics, isThinTopic, TOPIC_GATE, TOPIC_INDEX_GATE, TOPIC_SMALL_MAX } from "../scripts/directory/topics.mjs";
import { loadTaskConfig, planTasks, resolveTaskOwners, taskTopicOverlap, isDuplicateOverlap, TASK_OWNER_RULE, OWNER_FLOOR, TASK_GATE } from "../scripts/directory/task-pages.mjs";
import { measureTaskOwners } from "../scripts/directory/task-owners.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const docs = path.join(repoRoot, "docs");
const BASE = "https://skills.suedeai.ai";
const NEW = "https://suedeai.directory";
const HOST = "suedeai.directory";

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "skill";
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&middot;/g, "·").replace(/&amp;/g, "&");
const read = (rel) => fs.readFileSync(path.join(docs, rel, "index.html"), "utf8");
const robots = (html) => (html.match(/<meta name="robots" content="([^"]*)"/) || [])[1] || "";
const canonical = (html) => (html.match(/<link rel="canonical" href="([^"]*)"/) || [])[1];
const live = (rel) => `${NEW}/${rel.replace(/^directory\//, "")}`;

const data = JSON.parse(fs.readFileSync(path.join(repoRoot, "directory", "skills.json"), "utf8"));
const skills = data.skills.map((c) => {
  const [owner, name] = c.repo.split("/");
  const repoSlug = `${slugify(owner)}/${slugify(name)}`;
  return { ...c, id: `${repoSlug}/${c.slug}`, owner, repo_slug: repoSlug, featured: Boolean(c.featured), lists: data.repos[c.repo].lists };
});
const categories = new Set(JSON.parse(fs.readFileSync(path.join(repoRoot, "directory", "categories.json"), "utf8")).map((c) => c.slug));
const topicPlan = planTopics(loadTopicConfig(path.join(repoRoot, "directory", "topics.json"), categories), skills);
const topics = topicPlan.topics.filter((t) => t.published);
const tasks = planTasks(loadTaskConfig(path.join(repoRoot, "directory", "task-pages.json"), categories), skills).filter((t) => t.published);
const owners = resolveTaskOwners(tasks, topicPlan.topics);
const owned = tasks.filter((t) => owners.has(t.job.id));
const kept = tasks.filter((t) => !owners.has(t.job.id));
const thin = topics.filter((t) => !t.indexable);
const vercel = JSON.parse(fs.readFileSync(path.join(repoRoot, "vercel.json"), "utf8"));
const forRules = vercel.redirects.filter((r) => /^\/for\//.test(r.source));
const sitemap = new Set([...fs.readFileSync(path.join(docs, "directory-sitemap.xml"), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));

function* indexFiles(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* indexFiles(p);
    else if (e.name === "index.html") yield p;
  }
}

// ------------------------------------------------------------ the two rules

test("the consolidation rule: near-identical skill sets, or a topic that already lists the task's skills", () => {
  assert.deepEqual(TASK_OWNER_RULE, { minJaccard: 0.6, minCoverage: 0.85 });
  assert.deepEqual(OWNER_FLOOR, { minCoverage: 0.5 });
  const sk = (id, repo = "o/r") => ({ id, repo });
  const ten = Array.from({ length: 10 }, (_, i) => sk(`s${i}`));
  // Identical sets.
  assert.deepEqual(taskTopicOverlap(ten, ten), { shared: 10, jaccard: 1, coverage: 1 });
  // The topic lists everything the task matched and much more: a subset is a duplicate.
  const wide = [...ten, ...Array.from({ length: 30 }, (_, i) => sk(`w${i}`))];
  const subset = taskTopicOverlap(ten, wide);
  assert.equal(subset.coverage, 1);
  assert.equal(subset.jaccard, 0.25);
  assert.ok(isDuplicateOverlap(subset));
  // Half the skills in common is a different angle.
  const half = taskTopicOverlap(ten, [...ten.slice(0, 5), ...Array.from({ length: 5 }, (_, i) => sk(`x${i}`))]);
  assert.equal(half.coverage, 0.5);
  assert.ok(!isDuplicateOverlap(half));
  // Suede's own skills are in no ranking, so they do not count toward overlap.
  const own = sk("own", "JasonColapietro/suede-creator-skills");
  assert.equal(taskTopicOverlap(ten, [...ten, own]).jaccard, 1);
});

test("a declared owner must be a published topic that shares the task's skills, claimed once", () => {
  const sk = (id) => ({ id, repo: "o/r" });
  const rows = Array.from({ length: 6 }, (_, i) => sk(`s${i}`));
  const task = (id, owner, matches = rows) => ({ job: { id, owner }, published: true, matches });
  const topic = (id, topicRows = rows, published = true) => ({ topic: { id }, rows: topicRows, published });
  assert.equal(resolveTaskOwners([task("a", "t")], [topic("t")]).get("a").topic.id, "t");
  assert.equal(resolveTaskOwners([task("a", undefined)], [topic("t")]).size, 0);
  assert.throws(() => resolveTaskOwners([task("a", "missing")], [topic("t")]), /not a published topic/);
  assert.throws(() => resolveTaskOwners([task("a", "t")], [topic("t", rows, false)]), /not a published topic/);
  assert.throws(() => resolveTaskOwners([task("a", "t")], [topic("t", [sk("z1"), sk("z2"), sk("z3")])]), /shares 0 of 6 skills/);
  assert.throws(() => resolveTaskOwners([task("a", "t"), task("b", "t")], [topic("t")]), /both name owner t/);
});

test("task-pages.json follows the consolidation rule on the current snapshot", () => {
  const measured = measureTaskOwners();
  assert.equal(measured.length, tasks.length);
  assert.ok(owned.length >= 1 && kept.length >= 1, "the snapshot should exercise both a consolidated task and a task with its own page");
  for (const m of measured) {
    if (m.owner) {
      // Declared owners are stable across data refreshes: they only have to
      // keep sharing most of the task's skills.
      assert.ok(m.declared, `${m.id}: owner ${m.owner} is not a published topic`);
      assert.ok(m.declared.coverage >= OWNER_FLOOR.minCoverage, `${m.id}: owner ${m.owner} lists only ${m.declared.shared} of ${m.matches} matched skills`);
    } else {
      // A task with its own /for/ page must be a distinct angle: no topic may
      // duplicate it. If this fails after a data refresh, name the topic as
      // the task's `owner` in directory/task-pages.json and add its redirect.
      assert.ok(!m.duplicate, `${m.id}: duplicates topic ${m.best.topic} (Jaccard ${m.best.jaccard.toFixed(2)}, coverage ${m.best.coverage.toFixed(2)}) but has no owner`);
    }
  }
});

test("the thin-topic rule: fewer than five listed skills and no full graded page", () => {
  assert.deepEqual(TOPIC_INDEX_GATE, { minListed: 5, minFullPages: 1 });
  assert.equal(TOPIC_INDEX_GATE.minListed, TASK_GATE.minListed, "the index gate reuses the size the task shortlists require");
  const row = (featured) => ({ featured });
  assert.equal(isThinTopic([row(false), row(false), row(false)]), true);
  assert.equal(isThinTopic([row(false), row(false), row(false), row(false)]), true);
  assert.equal(isThinTopic([row(true), row(false), row(false)]), false, "a full graded page keeps a small topic indexable");
  assert.equal(isThinTopic([row(false), row(false), row(false), row(false), row(false)]), false, "five listed skills keep a topic indexable");
  for (const t of topicPlan.topics) {
    const full = t.rows.filter((s) => s.featured).length;
    assert.equal(t.indexable, t.rows.length >= TOPIC_GATE.minListed && (t.rows.length >= 5 || full >= 1), t.topic.id);
  }
  assert.ok(thin.length >= 1 && thin.length < topics.length / 4, `${thin.length} of ${topics.length} topics are thin`);
});

// ------------------------------------------------------------ consolidated tasks

test("a consolidated task leaves a noindex redirect stub that names its owner as canonical", () => {
  for (const t of owned) {
    const html = read(`directory/for/${t.job.id}/`);
    const target = live(`directory/topics/${t.job.owner}/`);
    assert.equal(robots(html), "noindex, follow", `${t.job.id}: stub must not be indexed`);
    assert.equal(canonical(html), target, `${t.job.id}: stub canonical`);
    assert.match(html, new RegExp(`<meta http-equiv="refresh" content="0; url=${target.replace(/[.]/g, "\\.")}#shortlist">`), `${t.job.id}: stub refresh`);
    assert.ok(html.includes(`<a href="${target}#shortlist">`), `${t.job.id}: stub lacks a plain link to the owner`);
    assert.doesNotMatch(html, /—/);
  }
  for (const t of kept) {
    const html = read(`directory/for/${t.job.id}/`);
    assert.doesNotMatch(robots(html), /noindex/, `${t.job.id}: a distinct task page stays indexable`);
    assert.equal(canonical(html), live(`directory/for/${t.job.id}/`), `${t.job.id}: self-canonical`);
    assert.doesNotMatch(html, /http-equiv="refresh"/);
  }
});

test("the owner topic page carries the ranked shortlist and stays indexable and self-canonical", () => {
  for (const t of owned) {
    const rel = `directory/topics/${t.job.owner}/`;
    const html = read(rel);
    assert.doesNotMatch(robots(html), /noindex/, `${rel}: an owner must be indexable`);
    assert.equal(canonical(html), live(rel), `${rel}: self-canonical`);
    const section = (html.match(/<section class="panel" id="shortlist"[\s\S]*?<\/section>/) || [""])[0];
    assert.ok(section, `${rel}: no shortlist section for ${t.job.id}`);
    assert.equal((html.match(/id="shortlist"/g) || []).length, 1, `${rel}: one shortlist`);
    const top = t.rows[0];
    const text = decode(section.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "));
    assert.ok(text.includes(`Best Claude Code skills for ${t.job.topic}`), `${rel}: shortlist heading names the task`);
    assert.ok(text.includes(`${top.display_name || top.name} from ${top.repo}`) && text.includes(`${top.score}/100`), `${rel}: shortlist names the top pick and its score`);
    const tbody = (section.match(/<table class="skill-table compare-table" id="task-skills">[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/) || [])[1] || "";
    assert.equal((tbody.match(/<tr>/g) || []).length, t.rows.length, `${rel}: shortlist rows`);
    const scores = [...tbody.matchAll(/title="Suede Skill Check: (\d+)\/100/g)].map((m) => Number(m[1]));
    // The order itself is covered by tests/test_directory_ranking.mjs.
    assert.deepEqual(scores, t.rows.map((s) => s.score), `${rel}: shortlist out of order`);
    assert.doesNotMatch(section, /JasonColapietro\/suede-creator-skills/i, `${rel}: a Suede skill reached a ranking`);
    assert.ok(html.indexOf('id="shortlist"') < html.indexOf('id="all-title"'), `${rel}: the shortlist sits above the full list`);
  }
  // A topic that owns no task has no shortlist section.
  const owning = new Set(owned.map((t) => t.job.owner));
  for (const t of topics.filter((x) => !owning.has(x.topic.id))) assert.doesNotMatch(read(`directory/topics/${t.topic.id}/`), /id="shortlist"/, t.topic.id);
});

test("vercel.json redirects exactly the consolidated task URLs, permanently, to their owners", () => {
  assert.deepEqual(forRules.map((r) => r.source).sort(), owned.map((t) => `/for/${t.job.id}/`).sort());
  const sources = new Set(vercel.redirects.map((r) => r.source));
  for (const t of owned) {
    const rule = forRules.find((r) => r.source === `/for/${t.job.id}/`);
    assert.equal(rule.destination, `/topics/${t.job.owner}/`, t.job.id);
    assert.equal(rule.permanent, true, t.job.id);
    assert.deepEqual(rule.has, [{ type: "host", value: HOST }], `${t.job.id}: the rule belongs to the directory host`);
    assert.ok(!sources.has(rule.destination), `${t.job.id}: redirect chain through ${rule.destination}`);
    assert.ok(fs.existsSync(path.join(docs, "directory", "topics", t.job.owner, "index.html")), `${t.job.id}: destination page missing`);
  }
});

test("no page, feed or llms.txt line links to a redirected task URL", () => {
  const dead = new Set(owned.map((t) => `directory/for/${t.job.id}/`));
  const absolute = owned.flatMap((t) => [`${BASE}/directory/for/${t.job.id}/`, `${NEW}/for/${t.job.id}/`]);
  let checked = 0;
  for (const file of indexFiles(path.join(docs, "directory"))) {
    const rel = path.relative(docs, path.dirname(file)).split(path.sep).join("/") + "/";
    if (dead.has(rel)) continue;
    const html = fs.readFileSync(file, "utf8");
    if (!html.includes("for/")) continue;
    checked++;
    for (const m of html.matchAll(/href="([^"#?]*)/g)) {
      const h = m[1];
      if (!h || /^[a-z]+:/i.test(h) || h.startsWith("/")) continue;
      const to = path.posix.normalize(path.posix.join(rel, h)).replace(/\/?$/, "/");
      assert.ok(!dead.has(to), `${rel} links to redirected ${to}`);
    }
    for (const u of absolute) assert.ok(!html.includes(u), `${rel} names redirected ${u}`);
  }
  assert.ok(checked > 100, `only ${checked} pages checked`);
  for (const name of ["llms.txt", "directory-sitemap.xml", "sitemap.xml"]) {
    const text = fs.readFileSync(path.join(docs, name), "utf8");
    for (const u of absolute) assert.ok(!text.includes(u), `docs/${name} names redirected ${u}`);
  }
  const feed = fs.readFileSync(path.join(docs, "directory", "feed.xml"), "utf8");
  for (const u of absolute) assert.ok(!feed.includes(u), `feed.xml names redirected ${u}`);
});

// ------------------------------------------------------------ thin topics

test("a thin topic page publishes with noindex, follow and stays reachable from the topics hub", () => {
  const hub = read("directory/topics/");
  for (const t of thin) {
    const rel = `directory/topics/${t.topic.id}/`;
    const html = read(rel);
    assert.equal(robots(html), "noindex, follow", rel);
    assert.equal(canonical(html), live(rel), `${rel}: self-canonical`);
    assert.ok(hub.includes(`href="${t.topic.id}/"`), `topics hub lacks ${t.topic.id}`);
    assert.ok(!owned.some((k) => k.job.owner === t.topic.id), `${t.topic.id}: a thin topic cannot own a task`);
  }
  for (const t of topics.filter((x) => x.indexable)) {
    const rel = `directory/topics/${t.topic.id}/`;
    const html = read(rel);
    assert.match(robots(html), /^index, follow/, rel);
    assert.equal(canonical(html), live(rel), `${rel}: self-canonical`);
  }
});

test("small topic pages say who publishes their skills, from the snapshot", () => {
  for (const t of topics) {
    const rel = `directory/topics/${t.topic.id}/`;
    const html = read(rel);
    const panel = (html.match(/<section class="panel" aria-labelledby="topic-publishers-title">[\s\S]*?<\/section>/) || [""])[0];
    if (t.rows.length >= TOPIC_SMALL_MAX) {
      assert.equal(panel, "", `${rel}: the publishers panel is for small topics`);
      continue;
    }
    const repos = new Map();
    for (const s of t.rows) repos.set(s.repo, [...(repos.get(s.repo) || []), s]);
    assert.equal((panel.match(/class="link-row"/g) || []).length, repos.size, `${rel}: one row per repository`);
    for (const [repo, list] of repos) {
      const row = decode((panel.match(new RegExp(`<a class="link-row"[^>]*><b>${repo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</b><span>([\\s\\S]*?)</span></a>`)) || [])[1] || "");
      assert.ok(row, `${rel}: no row for ${repo}`);
      assert.ok(row.includes(`${list.length} skill${list.length === 1 ? "" : "s"} on this page`), `${rel}: ${repo} count`);
      assert.ok(row.includes(`${Math.max(...list.map((s) => s.score))}/100`), `${rel}: ${repo} best score`);
    }
    assert.match(html, /id="related-topics-title"/, `${rel}: a small topic links to other topics`);
  }
});

// ------------------------------------------------------------ sitemap

test("the sitemap lists no redirected or noindex page and every indexable topic and task page", () => {
  for (const t of owned) assert.ok(!sitemap.has(`${BASE}/directory/for/${t.job.id}/`), `redirected ${t.job.id} in the sitemap`);
  for (const t of thin) assert.ok(!sitemap.has(`${BASE}/directory/topics/${t.topic.id}/`), `thin ${t.topic.id} in the sitemap`);
  for (const t of kept) assert.ok(sitemap.has(`${BASE}/directory/for/${t.job.id}/`), `${t.job.id} missing from the sitemap`);
  for (const t of topics.filter((x) => x.indexable)) assert.ok(sitemap.has(`${BASE}/directory/topics/${t.topic.id}/`), `${t.topic.id} missing from the sitemap`);
  const redirected = new Set(vercel.redirects.filter((r) => r.has?.some((h) => h.value === HOST) && !r.source.includes(":")).map((r) => r.source));
  for (const loc of sitemap) {
    if (!loc.startsWith(`${BASE}/directory/`)) continue;
    const pathOnHost = loc.slice(`${BASE}/directory`.length);
    assert.ok(!redirected.has(pathOnHost), `${loc} is redirected on ${HOST}`);
    const file = path.join(docs, "directory", pathOnHost, "index.html");
    assert.ok(fs.existsSync(file), `${loc} has no page`);
    const html = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(robots(html), /noindex/, `${loc} is noindex`);
    assert.equal(canonical(html), `${NEW}${pathOnHost}`, `${loc}: canonical`);
  }
});

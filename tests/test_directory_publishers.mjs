// Publisher profiles, compact skill listings, saved comparisons and the
// internal links that reach them. Imported by tests/test_directory_seo.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(repoRoot, "docs", "directory");
const read = (rel) => fs.readFileSync(path.join(dir, rel, "index.html"), "utf8");
const jsonld = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
const title = (html) => html.match(/<title>([^<]*)<\/title>/)[1].replaceAll("&amp;", "&");
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "skill";

const data = JSON.parse(fs.readFileSync(path.join(repoRoot, "directory", "skills.json"), "utf8"));
const categories = JSON.parse(fs.readFileSync(path.join(repoRoot, "directory", "categories.json"), "utf8"));
const full = new Set(JSON.parse(fs.readFileSync(path.join(repoRoot, "directory", "growth", "full-pages.json"), "utf8")).skills);
const compact = data.skills.filter((s) => !s.featured && full.has(`${s.repo}/${s.slug}`.toLowerCase()));
const pageOf = (s) => `${s.repo.split("/").map(slug).join("/")}/${s.slug}`;
const firstParty = (s) => s.repo.toLowerCase() === "jasoncolapietro/suede-creator-skills";
const owners = new Map();
for (const s of data.skills) {
  const o = slug(s.repo.split("/")[0]);
  owners.set(o, [...(owners.get(o) || []), s]);
}
const profiled = [...owners].filter(([, rows]) => rows.length >= 2 && !rows.some(firstParty));
const profileDirs = fs.readdirSync(path.join(dir, "publishers"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
const sitemap = fs.readFileSync(path.join(repoRoot, "docs", "directory-sitemap.xml"), "utf8");

test("every publisher with two or more graded skills has a profile, and no thinner one does", () => {
  assert.ok(profiled.length > 50, `only ${profiled.length} publishers qualify`);
  assert.deepEqual(profileDirs, profiled.map(([o]) => o).sort());
});

test("publisher profiles state their own scores and carry ItemList and BreadcrumbList", () => {
  const hub = read("publishers");
  const titles = new Set();
  for (const [owner, rows] of profiled) {
    const html = read(`publishers/${owner}`);
    const scores = rows.map((s) => s.score);
    const avg = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
    const shown = Number.isInteger(avg) ? String(avg) : avg.toFixed(1);
    const t = title(html);
    assert.ok(t.length <= 60, `${owner}: title is ${t.length} characters`);
    assert.match(t, new RegExp(`${rows.length} Graded.*Avg(?: Score)? ${shown.replace(".", "\\.")}$`), `${owner}: ${t}`);
    assert.ok(!titles.has(t), `${owner}: duplicate title ${t}`);
    titles.add(t);
    const nodes = jsonld(html);
    const page = nodes.find((n) => n["@type"] === "CollectionPage");
    assert.equal(page.mainEntity["@type"], "ItemList", owner);
    assert.equal(page.mainEntity.numberOfItems, Math.min(rows.length, 100), owner);
    assert.equal(page.mainEntity.itemListElement.length, page.mainEntity.numberOfItems, owner);
    const crumbs = nodes.find((n) => n["@type"] === "BreadcrumbList");
    assert.deepEqual(crumbs.itemListElement.map((i) => i.name).slice(0, 2), ["Directory", "Publishers"], owner);
    assert.ok(nodes.some((n) => n["@type"] === "FAQPage"), `${owner}: FAQPage`);
    for (const id of ["scores-title", "top-title", "repos-title", "skills-title", "licenses-title"]) assert.ok(html.includes(`id="${id}"`), `${owner}: ${id}`);
    assert.ok(html.includes(`from ${Math.min(...scores)} to ${Math.max(...scores)}`), `${owner}: score range`);
    assert.ok(hub.includes(`href="${owner}/"`), `${owner}: not linked from the publishers hub`);
    assert.ok(sitemap.includes(`<loc>https://skills.suedeai.ai/directory/publishers/${owner}/</loc>`), `${owner}: not in the sitemap`);
  }
});

test("repository and skill pages link to their publisher profile", () => {
  for (const [owner, rows] of profiled) {
    const withPage = rows.find((s) => s.featured || full.has(`${s.repo}/${s.slug}`.toLowerCase()));
    if (withPage) assert.match(read(pageOf(withPage)), new RegExp(`<th scope="row">Publisher profile</th><td><a href="(?:\\.\\./)+publishers/${owner}/"`), pageOf(withPage));
    const repo = rows[0].repo.split("/").map(slug).join("/");
    if (fs.existsSync(path.join(dir, repo, "index.html"))) assert.match(read(repo), new RegExp(`href="(?:\\.\\./)+publishers/${owner}/"`), repo);
  }
});

test("compact skill pages carry the directory summary, facts and before-you-install blocks", () => {
  assert.ok(compact.length > 100, `only ${compact.length} compact listings`);
  const bySlug = new Map(categories.map((c) => [c.slug, c]));
  for (const s of compact) {
    const rel = pageOf(s);
    const html = read(rel);
    const cat = bySlug.get(s.category);
    for (const id of ["summary-title", "facts-title", "before-title"]) assert.ok(html.includes(`id="${id}"`), `${rel}: ${id}`);
    assert.ok(html.indexOf('id="summary-title"') < html.indexOf('id="badge"'), `${rel}: the summary leads the badge panel`);
    assert.ok(html.indexOf('id="facts-title"') < html.indexOf('id="badge"'), `${rel}: the facts lead the badge panel`);
    const eyebrow = html.match(/<div class="eyebrow">([^<]*)<\/div>/)[1];
    assert.ok(!eyebrow.includes(s.category), `${rel}: eyebrow shows the category slug`);
    assert.ok(eyebrow.includes(cat.label.replaceAll("&", "&amp;")), `${rel}: eyebrow lacks the category label`);
    const nodes = jsonld(html);
    const crumbs = nodes.find((n) => n["@type"] === "BreadcrumbList").itemListElement.map((i) => i.name);
    assert.equal(crumbs[1], cat.title, `${rel}: breadcrumb names the category`);
    assert.ok(!crumbs.slice(0, -1).includes(s.category), `${rel}: breadcrumb shows the category slug`);
    assert.ok(nodes.some((n) => n["@type"] === "FAQPage"), `${rel}: FAQPage`);
    // A panel never claims what the compact record does not hold.
    if (!s.install) assert.doesNotMatch(html, /Bundled scripts:<\/b> none|its files name no paid service/, `${rel}: unrecorded install facts`);
  }
});

test("skill pages are part of the WebSite, and only the home and methodology pages hold the full Organization", () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name === "index.html" ? [path.join(d, e.name)] : []));
  let repeated = 0;
  for (const file of walk(dir)) {
    const rel = path.relative(dir, file);
    if (rel === "index.html" || rel === path.join("methodology", "index.html")) continue;
    if (/"@type": "(?:PostalAddress|MerchantReturnPolicy)"/.test(fs.readFileSync(file, "utf8"))) repeated++;
  }
  assert.equal(repeated, 0, `${repeated} pages repeat the company's address and return policy`);
  for (const s of [...compact.slice(0, 40), ...data.skills.filter((x) => x.featured).slice(0, 40)]) {
    const page = jsonld(read(pageOf(s)))[0];
    assert.equal(page["@type"], "WebPage", pageOf(s));
    assert.equal(page.isPartOf["@type"], "WebSite", `${pageOf(s)}: isPartOf`);
    assert.equal(page.publisher["@id"], "https://suedeai.ai/#organization");
  }
});

test("saved comparisons carry FAQ and ItemList markup and are linked from both skills", () => {
  const pairs = JSON.parse(fs.readFileSync(path.join(dir, "comparisons.json"), "utf8"));
  assert.ok(pairs.length >= 20);
  for (const p of pairs) {
    const rel = p.href.replace(/^\/directory\//, "").replace(/\/$/, "");
    const html = read(rel);
    const nodes = jsonld(html);
    assert.equal(nodes[0].mainEntity["@type"], "ItemList", rel);
    assert.equal(nodes[0].mainEntity.itemListElement.length, 2, rel);
    assert.ok(nodes.some((n) => n["@type"] === "FAQPage"), `${rel}: FAQPage`);
    assert.match(html, /id="differences"/, rel);
    for (const row of ["Publisher", "License", "Install", "Bundled files", "Tool permissions declared"]) assert.ok(html.includes(`<td>${row}</td>`), `${rel}: ${row} row`);
    const name = rel.split("/").at(-1);
    for (const id of p.skills) assert.ok(read(id).includes(`compare/skills/${name}/"`), `${id} does not link ${name}`);
  }
});

test("alternatives titles name the skill, not the product it is named after", () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === "alternatives" ? [path.join(d, e.name)] : walk(path.join(d, e.name))) : []));
  const pages = walk(dir).filter((d) => !d.includes(`${path.sep}compare${path.sep}`) && !/name="robots" content="noindex, follow"/.test(fs.readFileSync(path.join(d, "index.html"), "utf8")));
  assert.ok(pages.length > 50);
  for (const d of pages) {
    const t = title(fs.readFileSync(path.join(d, "index.html"), "utf8"));
    assert.match(t, /skills? Alternatives\b/i, `${path.relative(dir, d)}: ${t}`);
    assert.ok(t.length <= 60, t);
  }
});

test("rated agents and recorded weeks are linked from hub pages", () => {
  const agents = fs.readdirSync(path.join(dir, "agents"), { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(dir, "agents", e.name, "report.json"))).map((e) => e.name);
  assert.ok(agents.length > 0);
  for (const hub of ["compare", "top", "ai-agents-llm", "publishers"]) {
    const html = read(hub);
    for (const a of [...agents, "ungraded"]) assert.ok(html.includes(`agents/${a}/"`), `${hub} does not link agents/${a}/`);
  }
  const weeks = fs.readdirSync(path.join(dir, "rising", "archive"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  assert.ok(weeks.length > 0);
  for (const hub of ["rising", "new", "top", "state-of-agent-skills"]) {
    const html = read(hub);
    for (const w of weeks) assert.ok(html.includes(`archive/${w}/"`), `${hub} does not link the ${w} week`);
  }
});

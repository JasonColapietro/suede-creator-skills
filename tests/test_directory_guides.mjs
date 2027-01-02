// The directory guides, the Skill AI-visibility check and the calls to action
// (all built by scripts/build-directory.mjs from directory/editorial/pages.json,
// directory/services-cta.json and directory/featured-projects.json). Every
// published guide must be uniquely titled, self-canonical and bylined to
// Jason Colapietro in its Article markup, and no guide, check page or CTA may
// link to an internal path that does not exist.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fillStackScores } from "../scripts/directory/editorial.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const docs = path.join(root, "docs");
const BASE = "https://skills.suedeai.ai";
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const manifest = JSON.parse(read("directory/editorial/pages.json"));
const cta = JSON.parse(read("directory/services-cta.json"));
const featured = JSON.parse(read("directory/featured-projects.json"));
const published = manifest.pages.filter((g) => g.status === "published");
const pageHtml = (rel) => fs.readFileSync(path.join(docs, rel, "index.html"), "utf8");
const jsonld = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

// An href on a page under docs/ resolved to a file, or null for other sites.
function resolve(fromRel, href) {
  const raw = decode(href);
  if (/^(mailto|tel|sms|javascript):/i.test(raw) || raw.startsWith("#")) return null;
  let target;
  if (/^https?:\/\//.test(raw)) {
    const u = new URL(raw);
    if (u.origin !== BASE) return null;
    target = { p: u.pathname.replace(/^\//, ""), frag: u.hash.slice(1) };
  } else {
    const [noHash, frag = ""] = raw.split("#");
    const clean = noHash.split("?")[0];
    const joined = clean.startsWith("/") ? clean.slice(1) : path.posix.normalize(path.posix.join(fromRel, clean));
    target = { p: clean === "" ? fromRel : joined === "." ? "" : joined + (clean.endsWith("/") && !joined.endsWith("/") ? "/" : ""), frag };
  }
  const file = target.p === "" || target.p.endsWith("/") ? `${target.p}index.html` : target.p;
  return { file, frag: target.frag };
}

function brokenLinks(fromRel, html) {
  const problems = [];
  for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
    const t = resolve(fromRel, href);
    if (!t) continue;
    const abs = path.join(docs, t.file);
    if (!fs.existsSync(abs)) problems.push(`${fromRel}: ${href} -> missing ${t.file}`);
    else if (t.frag && t.file.endsWith(".html") && !fs.readFileSync(abs, "utf8").includes(`id="${t.frag}"`)) problems.push(`${fromRel}: ${href} -> no #${t.frag}`);
  }
  return problems;
}

function* indexFiles(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* indexFiles(p);
    else if (e.name === "index.html") yield p;
  }
}

test("the editorial guides written to ship are published", () => {
  assert.ok(published.length >= 4, "every drafted guide is published");
  assert.ok(fs.existsSync(path.join(docs, "directory/guides/index.html")), "guides hub");
});

test("every guide page has a unique title, a self canonical and Article JSON-LD with its author", () => {
  const titles = new Map();
  for (const g of published) {
    const html = pageHtml(g.path);
    const title = decode(html.match(/<title>([^<]*)<\/title>/)[1]);
    assert.equal(title, g.title, `${g.id}: title from the manifest`);
    assert.ok(title.length <= 60, `${g.id}: title over 60 characters`);
    titles.set(title.toLowerCase(), [...(titles.get(title.toLowerCase()) || []), g.id]);
    assert.equal(html.match(/<link rel="canonical" href="([^"]*)"/)[1], `${BASE}/${g.path}`.replace(`${BASE}/directory`, "https://suedeai.directory"), `${g.id}: canonical points at suedeai.directory`);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${g.id}: one H1`);
    const blocks = jsonld(html);
    const article = blocks.find((b) => b["@type"] === "Article");
    assert.ok(article, `${g.id}: Article JSON-LD`);
    assert.equal(Object.hasOwn(article, "breadcrumb"), false, `${g.id}: breadcrumb belongs to the WebPage`);
    assert.equal(article.mainEntityOfPage.breadcrumb["@id"], `${BASE}/${g.path}#breadcrumb`);
    assert.equal(article.author["@type"], "Person");
    assert.equal(article.author.name, "Jason Colapietro");
    assert.equal(article.author["@id"], manifest.author["@id"]);
    assert.equal(article.publisher["@type"], "Organization");
    assert.equal(article.publisher["@id"], "https://suedeai.ai/#organization");
    assert.equal(article.publisher.name, "Suede");
    assert.equal(article.headline, g.h1);
    assert.equal(article.datePublished, g.date_published);
    // Generated figures change between editorial reviews. Keep checking the
    // visible Reviewed date against the manifest below for every guide.
    if (g.generator === "best-claude-skills") {
      const catalog = JSON.parse(read("directory/skills.json"));
      const latest = Object.values(catalog.repos)
        .map(r => r.assessment_date || catalog.generated).sort().at(-1);
      const modified = article.dateModified;
      assert.match(modified, /^\d{4}-\d{2}-\d{2}$/);
      assert.equal(new Date(modified).toISOString().slice(0, 10), modified);
      assert.ok(modified >= g.date_modified && modified >= latest, `${g.id}: generated figures must be current`);
      assert.ok(Date.parse(modified) <= Date.now() + 14 * 3600000, `${g.id}: future modification date`);
    } else {
      assert.equal(article.dateModified, g.date_modified, `${g.id}: editorial modification date`);
    }
    assert.ok(blocks.some((b) => b["@type"] === "BreadcrumbList" && b.itemListElement.at(-1).item === `${BASE}/${g.path}`), `${g.id}: breadcrumb`);
    // Google limits FAQ rich results and the site does not mark FAQs up
    // consistently, so the FAQ stays visible and unmarked.
    assert.ok(!blocks.some((b) => b["@type"] === "FAQPage"), `${g.id}: FAQPage markup`);
    if (/^## FAQ$/m.test(read(g.source))) assert.match(html, /<section class="panel faq"/, `${g.id}: visible FAQ`);
    // Byline and Reviewed date come from the manifest, once.
    assert.equal((html.match(/rel="author">Jason Colapietro<\/a>/g) || []).length, 1, `${g.id}: one byline`);
    assert.ok(html.includes(`Reviewed <time datetime="${g.date_modified}">`), `${g.id}: Reviewed date`);
    assert.doesNotMatch(html, /—/, `${g.id}: em dash in a guide`);
  }
  const hubTitle = decode(pageHtml("directory/guides/").match(/<title>([^<]*)<\/title>/)[1]).toLowerCase();
  titles.set(hubTitle, [...(titles.get(hubTitle) || []), "hub"]);
  assert.deepEqual([...titles].filter(([, v]) => v.length > 1), [], "duplicate guide titles");
});

test("the best SEO skills guide lists its picks as an ItemList of live listings", () => {
  const g = published.find((x) => x.id === "best-seo-skills");
  const list = jsonld(pageHtml(g.path)).find((b) => b["@type"] === "ItemList");
  assert.ok(list, "ItemList");
  const rows = read(g.source).split("\n").filter((l) => /^\| [^-|]/.test(l) && /\]\(/.test(l));
  assert.equal(list.itemListElement.length, rows.length);
  list.itemListElement.forEach((it, i) => {
    assert.equal(it.position, i + 1);
    const t = resolve("", it.url);
    assert.ok(t && fs.existsSync(path.join(docs, t.file)), `${it.name}: ${it.url}`);
  });
});

test("no guide, check page or CTA links to an internal path that does not exist", () => {
  const problems = [];
  for (const rel of ["directory/guides/", "directory/check/", ...published.map((g) => g.path)]) {
    const html = pageHtml(rel);
    problems.push(...brokenLinks(rel, (html.match(/<main\b[\s\S]*<\/main>/) || [""])[0]));
  }
  let ctaBlocks = 0;
  for (const file of indexFiles(path.join(docs, "directory"))) {
    const rel = path.relative(docs, path.dirname(file)).split(path.sep).join("/") + "/";
    const html = fs.readFileSync(file, "utf8");
    for (const [block] of html.matchAll(/<aside class="panel (?:svc-cta|cta-placement)[\s\S]*?<\/aside>/g)) {
      ctaBlocks++;
      problems.push(...brokenLinks(rel, block));
    }
  }
  assert.ok(ctaBlocks > 1000, `only ${ctaBlocks} CTA blocks found`);
  assert.deepEqual(problems.slice(0, 10), [], `${problems.length} broken internal links`);
});

test("calls to action stay out of third-party descriptions, install blocks and credits", () => {
  for (const file of indexFiles(path.join(docs, "directory"))) {
    const html = fs.readFileSync(file, "utf8");
    const quote = html.match(/<blockquote class="author-quote"[\s\S]*?<\/blockquote>/)?.[0] || "";
    const install = html.match(/<section class="panel" aria-labelledby="install-title">[\s\S]*?<\/section>/)?.[0] || "";
    const before = html.match(/<section class="panel" aria-labelledby="before-title">[\s\S]*?<\/section>/)?.[0] || "";
    const facts = html.match(/<section class="panel" aria-labelledby="facts-title">[\s\S]*?<\/section>/)?.[0] || "";
    for (const part of [quote, install, before, facts]) assert.doesNotMatch(part, /suedeai\.(agency|app)|data-cta=/, path.relative(docs, file));
  }
  for (const project of featured.projects) {
    const card = pageHtml("directory/featured/").split(`id="${project.id}"`)[1].split("</article>")[0];
    assert.doesNotMatch(card, /suedeai\.(agency|app)|data-cta=/, `${project.id} card`);
  }
});

test("variants awaiting offer confirmation stay out of the live build", () => {
  const held = cta.campaigns.flatMap((c) => c.variants.filter((v) => v.confirm_offer));
  assert.ok(held.length, "fixture: at least one held variant");
  for (const rel of ["directory/check/", "directory/", "directory/marketing-seo/", ...published.map((g) => g.path)]) {
    const html = pageHtml(rel);
    for (const v of held) assert.ok(!html.includes(v.button), `${rel}: "${v.button}" is live`);
  }
});

test("each guide is linked from the pages its manifest entry names", () => {
  for (const g of published) {
    for (const entry of g.link_from) {
      const m = entry.match(/^(directory\/(?:[a-z0-9-]+\/)*)/);
      if (!m) continue;
      const html = pageHtml(m[1]);
      const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((x) => resolve(m[1], x[1])).filter(Boolean).map((t) => t.file);
      assert.ok(hrefs.includes(`${g.path}index.html`), `${m[1]} does not link to ${g.id}`);
    }
  }
});

test("the check is static: it reads only the directory's own files and collects nothing", () => {
  const html = pageHtml("directory/check/");
  const js = fs.readFileSync(path.join(docs, "directory/check/check.js"), "utf8");
  assert.doesNotMatch(html, /<form[^>]*\baction=/i, "no form posts anywhere");
  assert.doesNotMatch(html, /<input[^>]*type="(email|tel)"/i, "no personal-data fields");
  assert.doesNotMatch(js, /https?:\/\/|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie|WebSocket/, "no outside requests or storage");
  const fetches = [...js.matchAll(/fetch\((.*?)\)\.then/g)].map((m) => m[1].trim());
  assert.deepEqual(fetches, ["base + 'search-index.json'", "local(s.report)"]);
  assert.ok(fs.existsSync(path.join(docs, "directory/search-index.json")));
});

test("sitemap and llms.txt carry the guides and the check", () => {
  const sitemap = fs.readFileSync(path.join(docs, "directory-sitemap.xml"), "utf8");
  const llms = fs.readFileSync(path.join(docs, "llms.txt"), "utf8");
  for (const rel of ["directory/guides/", "directory/check/", ...published.map((g) => g.path)]) {
    assert.ok(sitemap.includes(`<loc>${BASE}/${rel}</loc>`), `sitemap lacks ${rel}`);
    assert.ok(llms.includes(`](${BASE}/${rel})`), `llms.txt lacks ${rel}`);
  }
});

test("the featured page uses its editorial copy, nomination block and badge", () => {
  const html = pageHtml("directory/featured/");
  const page = featured.page;
  assert.equal(decode(html.match(/<title>([^<]*)<\/title>/)[1]), page.title);
  for (const text of [page.lede, page.intro, page.selection, page.nominate.headline, page.nominate.body, ...page.nominate.steps]) {
    assert.ok(decode(html).includes(text), `featured page lacks: ${text.slice(0, 40)}`);
  }
  assert.ok(html.includes(`data-cta-placement="${page.services_cta}"`), "services CTA after the projects");
  assert.ok(html.indexOf(`data-cta-placement="${page.services_cta}"`) > html.lastIndexOf("</article>"), "CTA renders after the project list");
  if (featured.featured_badge.status === "live") {
    assert.ok(fs.existsSync(path.join(docs, "directory/badges/featured.svg")));
    for (const p of featured.projects) {
      const snippet = featured.featured_badge.markdown_pattern.split("{id}").join(p.id);
      if (p.status === "pending") assert.ok(!decode(html).includes(snippet), `${p.id}: pending entries get no badge snippet`);
      else assert.ok(decode(html).includes(snippet), p.id);
    }
  }
});

test("the directory display brand is Suede Skills Directory", () => {
  for (const rel of ["directory/", "directory/featured/", "directory/methodology/", "directory/submit/"]) {
    const html = pageHtml(rel);
    // This named membership category is distinct from the Directory display brand.
    // Allow its exact kicker only; titles, metadata and all other copy keep the brand guard.
    const visibleCopy = html.replace(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, "");
    // Owner naming rule 2 (2026-12-21): the footer credit names the company in
    // the label form "Suede (Suede AI)"; that form and the sentence form are the
    // only Suede AI wording allowed.
    const brandCopy = (rel === "directory/featured/"
      ? visibleCopy.replaceAll('<p class="featured-kind">Suede Directory Member</p>', '')
      : visibleCopy).replace(/Suede \((?:also known as )?Suede AI\)/g, "Suede");
    assert.match(html, /<meta property="og:site_name" content="Suede Skills Directory">/, rel);
    assert.doesNotMatch(brandCopy, /Suede AI\b|Suede Directory\b|Suede Labs/, rel);
  }
  assert.match(fs.readFileSync(path.join(docs, "directory/badge.svg"), "utf8"), /Suede Skills Directory: listed/);
});


// Run the unmodified browser client through its public URL-query entry point.
// A second skill from the same repository detects an accidental chooser fallback.
async function runSkillCheck(query) {
  class Element {
    constructor() { this.children = []; this.hidden = false; this.textContent = ""; }
    setAttribute() {}
    appendChild(child) { this.children.push(child); }
  }
  const status = new Element(), results = new Element(), input = { value: "" };
  const form = new Element();
  form.querySelector = () => input;
  form.getAttribute = () => "../";
  form.addEventListener = () => {};
  const nodes = new Map([
    ['[data-skill-check]', form], ['[data-check-status]', status],
    ['[data-check-results]', results], ['[data-check-cta="listed"]', new Element()],
    ['[data-check-cta="missing"]', new Element()],
  ]);
  const first = { name: "Suede Ads Skills", slug: "suede-ads", repo: "JasonColapietro/suede-creator-skills", report: "/directory/suede-ads/report.json", href: "/directory/suede-ads/", label: "Marketing", license: "MIT" };
  const legacy = { name: "external-skill", repo: "publisher/skills", report: "/directory/external/report.json", href: "/directory/external/", label: "Writing", license: "MIT" };
  const requested = [];
  const context = {
    document: { querySelector: (selector) => nodes.get(selector),
      getElementById: () => ({ textContent: "{}" }), createElement: () => new Element(),
      createTextNode: (text) => ({ textContent: text }) },
    window: { location: { search: "?q=" + encodeURIComponent(query) } },
    URLSearchParams, URL,
    fetch: async (url) => {
      requested.push(url);
      return { ok: true, json: async () => url.endsWith("search-index.json")
        ? [first, { ...first, name: "Suede Analytics Skills", slug: "suede-analytics", report: "/directory/suede-analytics/report.json" }, legacy]
        : { quality: { score: 91, grade: "A", components: [] }, snapshot: { date: "2026-10-26" }, methodology: { version: "graded-v3" } } };
    },
  };
  vm.runInNewContext(read("scripts/directory/check-client.js"), context);
  for (let tick = 0; tick < 10; tick++) await new Promise(setImmediate);
  return { requested, status: status.textContent };
}

test("skill check resolves a public display name, stable slug and exact GitHub skill URL", async () => {
  for (const query of ["suede-ads", "Suede Ads Skills", "https://github.com/JasonColapietro/suede-creator-skills/tree/main/skills/suede-ads"]) {
    const output = await runSkillCheck(query);
    assert.deepEqual(output.requested, ["../search-index.json", "../suede-ads/report.json"], query);
    assert.equal(output.status, "Suede Ads Skills scores 91/100.", query);
  }
});

test("skill check preserves external skill identity without a display slug", async () => {
  const output = await runSkillCheck("external-skill");
  assert.deepEqual(output.requested, ["../search-index.json", "../external/report.json"]);
  assert.equal(output.status, "external-skill scores 91/100.");
});

for (const [page, destination, campaign] of [
  ["check", "/audit", "directory-skill-check"],
  ["guides/skill-ai-visibility", "/assessment", "directory-publisher-guide"],
  ["guides/best-seo-skills", "/assessment", "directory-seo-guide"],
  ["stacks/seo-and-ai-search", "/assessment", "directory-seo-stack"],
]) {
  test(`search handoff from ${page} reaches its offer with a distinct campaign`, () => {
    const html = pageHtml(`directory/${page}/`);
    const placement = page === "check"
      ? html.split('data-check-cta="listed"')[1].split("</div>")[0]
      : html;
    const links = [...placement.matchAll(/href="([^"]+)" data-cta="[^"]+"/g)]
      .map(([, href]) => new URL(decode(href), BASE))
      .filter((url) => url.origin === "https://suedeai.agency");
    assert.equal(links.length, 1);
    assert.equal(links[0].pathname, destination);
    assert.equal(links[0].searchParams.get("utm_campaign"), campaign);
    assert.equal(links[0].searchParams.get("utm_medium"), page === "check" ? "tool" : "guide");
  });
}

test("an unlisted skill still goes straight to the listing request", () => {
  const missing = pageHtml("directory/check/").split('data-check-cta="missing"')[1].split("</div>")[0];
  assert.match(missing, /href="\.\.\/submit\/"/);
  assert.doesNotMatch(missing, /suedeai\.agency/);
});

for (const [page, column] of [["guides/best-seo-skills", 3], ["stacks/seo-and-ai-search", 2]]) {
  test(`published scores in ${page} agree with the linked listings`, () => {
    const html = pageHtml(`directory/${page}/`);
    const listings = JSON.parse(read("docs/directory/search-index.json"));
    const rows = [...html.matchAll(/<tr>(<td[\s\S]*?)<\/tr>/g)];
    assert.ok(rows.length > 0);
    for (const [, row] of rows) {
      const href = row.match(/href="([^"]+)"/)[1];
      const target = new URL(href, `${BASE}/directory/${page}/`);
      const listing = listings.find(s => s.href === target.pathname + target.hash);
      assert.ok(listing, `Use the current listing URL for ${href}`);
      const cells = [...row.matchAll(/<td[^>]*>(.*?)<\/td>/g)];
      assert.equal(cells[column][1], `${listing.score} · ${listing.grade}`, href);
    }
  });
}

test("the homepage exposes the search and publishing resources outside collapsed panels", () => {
  const main = pageHtml("directory").split("<main")[1].split("</main>")[0];
  const visible = main.replace(/<details\b[^>]*>[\s\S]*?<\/details>/g, "");
  for (const href of ["guides/best-seo-skills/", "guides/skill-ai-visibility/", "check/", "stacks/seo-and-ai-search/"]) {
    assert.ok(visible.includes(`href="${href}"`), href);
  }
});

// Claude Code reads two pasted /plugin lines as one command and installs
// nothing, so a block a reader copies whole has to be the terminal form.
test("no copyable block on a directory page holds two /plugin commands", () => {
  const blocks = (html) => [...html.matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>|data-copy="([^"]*)"/g)].map((m) => decode((m[1] ?? m[2]).replace(/<[^>]+>/g, "").replace(/&#10;/g, "\n")));
  const pairs = (html) => blocks(html).filter((text) => (text.match(/(^|\n|→|&&)\s*(\$ )?\/plugin (marketplace add|install) /g) || []).length > 1);
  const add = "/plugin marketplace add a/b", install = "/plugin install c@d";
  for (const broken of [`<pre><code>${add}\n${install}</code></pre>`, `<pre>${add} &amp;&amp; ${install}</pre>`, `<b data-copy="${add}&#10;${install}">`]) assert.equal(pairs(broken).length, 1, broken);
  assert.deepEqual(pairs(`<pre>${add}</pre><pre>${install}</pre>`), [], "one command per block is fine");
  const pages = fs.readdirSync(path.join(docs, "directory"), { recursive: true }).filter((f) => String(f).endsWith("index.html"));
  assert.ok(pages.length > 1500, `read ${pages.length} pages`);
  for (const file of pages) assert.deepEqual(pairs(fs.readFileSync(path.join(docs, "directory", file), "utf8")), [], file);
});

test("the plugin install blocks are the terminal form, joined so both lines run", () => {
  const block = (rel, add) => [...pageHtml(rel).matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/g)].map((m) => decode(m[1].replace(/<[^>]+>/g, ""))).find((text) => text.includes(add));
  for (const name of ["docx", "pdf", "pptx", "xlsx"]) {
    assert.equal(block(`directory/anthropics/skills/${name}`, "marketplace add"), "claude plugin marketplace add anthropics/skills &&\n  claude plugin install document-skills@anthropic-agent-skills", name);
    const labels = [...pageHtml(`directory/anthropics/skills/${name}`).matchAll(/<div class="snippet-head"><span>([^<]*)<\/span>[\s\S]*?<pre[^>]*>([\s\S]*?)<\/pre>/g)].filter((m) => m[2].includes("claude plugin ")).map((m) => m[1]);
    assert.deepEqual(labels, ["Terminal"], `${name}: a terminal command is labelled Terminal`);
  }
  assert.equal(block("directory/anthropics/skills", "marketplace add"), block("directory/anthropics/skills/docx", "marketplace add"), "the collection page shows the command its text refers to");
  const entry = pageHtml("directory/plugins").match(/<article class="kind-entry" id="anthropic-agent-skills">[\s\S]*?<\/article>/)[0];
  assert.match(decode(entry), /claude plugin marketplace add anthropics\/skills &&\n  claude plugin install document-skills@anthropic-agent-skills/, "the marketplace is added before its plugin is installed");
  // Claude Code adds Anthropic's own marketplace itself; every other one has to
  // be added in the block that installs from it.
  const installs = [...pageHtml("directory/plugins").matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/g)].map((m) => decode(m[1].replace(/<[^>]+>/g, ""))).filter((text) => /plugin install \S+@(?!claude-plugins-official\b)/.test(text));
  assert.ok(installs.some((text) => text.includes("token-weather@claude-code-playground-mods")));
  for (const text of installs) assert.match(text, /plugin marketplace add \S+ &&\n\s*claude plugin install /, text);
  assert.equal(block("directory/guides/install-agent-skills", "marketplace add").trim(), "claude plugin marketplace add anthropics/claude-plugins-community &&\n  claude plugin install plugin-name@claude-community");
  assert.match(block("directory/plugins", "marketplace add owner/repo"), /^claude plugin marketplace add owner\/repo &&\n  claude plugin install plugin-name@marketplace-name\n/);
});

// The recommended stacks state scores in their tables, their prose, their
// descriptions and their markup. Each one is read from the built page and
// checked against the score on the skill's own listing.
const lastAt = (text, word) => [...text.matchAll(new RegExp(`(?<![\\w-])${word}(?![\\w-])`, "gi"))].at(-1)?.index ?? -1;

test("every score a stack article states is the one on the skill's listing", () => {
  const listings = new Map(JSON.parse(read("docs/directory/search-index.json")).map((row) => [row.id, row]));
  const snapshot = new Date(`${JSON.parse(read("directory/skills.json")).generated}T00:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  const llms = read("docs/llms.txt");
  const stacks = JSON.parse(read("directory/editorial/stacks.json")).stacks.filter((s) => s.status === "published");
  let stated = 0;
  for (const { id } of stacks) {
    const html = pageHtml(`directory/stacks/${id}`);
    const article = html.split('<div class="article">')[1].split("</main>")[0];
    const plain = (markup) => decode(markup.replace(/<[^>]+>/g, ""));
    const picks = [...article.matchAll(/<tr><td><a href="([^"]+)">([^<]+)<\/a><\/td><td>(.*?)<\/td><td>(\d+)(?:\/100| · ([A-F]))<\/td>/g)].map(([, href, name, repo, score, grade]) => {
      const { pathname, hash } = new URL(href, `${BASE}/directory/stacks/${id}/`);
      const listing = listings.get(`${pathname}${hash.slice(1)}`.replace(/^\/directory\/|\/$/g, ""));
      assert.ok(listing, `${id}: no listing for ${href}`);
      assert.equal(Number(score), listing.score, `${id}: the table gives ${name} ${score}, its listing ${listing.score}`);
      if (grade) assert.equal(grade, listing.grade, `${id}: ${name}`);
      return { name: decode(name), owner: plain(repo).split("/")[0], score: listing.score };
    });
    assert.ok(picks.length >= 4, `${id}: read ${picks.length} table rows`);
    stated += picks.length;
    if (article.includes("in score order")) {
      assert.deepEqual(picks.map((p) => p.score), picks.map((p) => p.score).sort((a, b) => b - a), `${id}: the table is not in score order`);
      assert.ok(article.includes(`directory snapshot of ${snapshot}`), `${id}: names another snapshot`);
    }

    // A score belongs to the skill named last before it. Two picks can share a
    // name, and the text then tells them apart by owner: "LambdaTest's (95/100)".
    const labels = picks.map((p) => ({ ...p, label: picks.filter((o) => o.name === p.name).length > 1 ? `${p.owner}'s` : p.name }));
    const description = decode(html.match(/<meta name="description" content="([^"]*)">/)[1]);
    const prose = article.replace(/<table[\s\S]*?<\/table>/g, "").match(/<(p|li|h2|h3)\b[^>]*>[\s\S]*?<\/\1>/g).map(plain);
    for (const text of [description, ...prose]) {
      for (const m of text.matchAll(/(\d+)\/100/g)) {
        const named = labels.map((p) => ({ ...p, at: lastAt(text.slice(0, m.index), p.label) })).sort((a, b) => b.at - a.at)[0];
        assert.ok(named.at >= 0, `${id}: whose score is ${m[0]} in "${text}"`);
        assert.equal(Number(m[1]), named.score, `${id}: gives ${named.label} ${m[0]}, its listing ${named.score}: "${text}"`);
        stated++;
      }
    }

    // "The highest score" has to name the one skill that has it.
    const best = labels.filter((p) => p.score === Math.max(...picks.map((o) => o.score))).map((p) => p.label);
    for (const sentence of prose.flatMap((text) => text.split(/(?<=[.!?])\s+/))) {
      const claim = sentence.search(/\b(highest|top|best)[- ]scor/i);
      if (claim < 0) continue;
      const [subject] = labels.map((p) => ({ ...p, at: lastAt(sentence.slice(0, claim), p.label) })).sort((a, b) => b.at - a.at);
      assert.deepEqual([subject.at >= 0 && subject.label], best, `${id}: "${sentence}"`);
    }

    const markup = jsonld(html).find((node) => node["@type"] === "Article");
    assert.equal(markup.description, description, `${id}: Article markup`);
    assert.ok(llms.includes(`/stacks/${id}/): ${description}\n`), `${id}: llms.txt`);
    assert.deepEqual(jsonld(html).find((node) => node["@type"] === "ItemList").itemListElement.map((item) => item.name), picks.map((p) => p.name), `${id}: ItemList order`);
  }
  assert.ok(stated > 80, `read ${stated} scores`);
});

// The description leads with the skill the article sends a reader to first, not
// with the one that happens to score highest. That is the skill its "only
// install one" answer names, or else the first one the short answer names.
test("a stack description names the article's own first pick first", () => {
  const text = (markup) => decode(markup.replace(/<[^>]+>/g, ""));
  let checked = 0;
  for (const { id } of JSON.parse(read("directory/editorial/stacks.json")).stacks.filter((s) => s.status === "published")) {
    const html = pageHtml(`directory/stacks/${id}`);
    const description = decode(html.match(/<meta name="description" content="([^"]*)">/)[1]);
    for (const name of ["og:description", "twitter:description"]) assert.equal(decode(html.match(new RegExp(`="${name}" content="([^"]*)"`))[1]), description, `${id}: ${name}`);
    const scored = [...description.matchAll(/([\w-]+) at \d+\/100/g)].map((m) => m[1]);
    if (!scored.length) continue;
    const answer = text(html.match(/<p class="answer guide-answer">([\s\S]*?)<\/p>/)[1]);
    const names = [...html.matchAll(/<tr><td><a href="[^"]+">([^<]+)<\/a><\/td>/g)].map((m) => decode(m[1]));
    const only = html.match(/<h3[^>]*>[^<]*only install one[^<]*<\/h3>\s*<p>([\s\S]*?)<\/p>/);
    const source = only ? text(only[1]) : answer;
    const [first] = names.map((name) => ({ name, at: source.search(new RegExp(`(?<![\\w-])${name}(?![\\w-])`)) })).filter((n) => n.at >= 0).sort((a, b) => a.at - b.at);
    assert.equal(description.match(/First pick: ([\w-]+) at \d+\/100/)?.[1], first.name, `${id}: the article sends readers to ${first.name} first, but its description says "${description}"`);
    assert.equal(scored[0], first.name, `${id}: "${description}"`);
    for (const name of scored) assert.ok(lastAt(answer, name) >= 0, `${id}: the description scores ${name}, which the short answer never mentions`);
    checked++;
  }
  assert.equal(checked, 8, "stack descriptions that state a score");
});

test("a typed score, a stale claim or an unknown skill stops the stack build", () => {
  const scores = { "a/b/one": { score: 90, grade: "A" }, "a/b/two": { score: 95, grade: "A" }, "a/b/three": { score: 95, grade: "A" } };
  const row = (id, shown = id) => `| [${id.split("/")[2]}](https://example.com/directory/${id}/) | a/b | {{score:${shown}}}/100 | Text. |`;
  const build = (over = {}, picks = scores) => fillStackScores(
    { source: "x.md", markdown: ["Two skills, in score order.", "", "| Skill | Repository | Score | What |", "| --- | --- | --- | --- |", row("a/b/one"), row("a/b/two"), over.row || "", "", over.text || ""].filter((line, i) => i < 6 || line).join("\n"), meta_description: over.meta || "Two skills. First pick: one at {{score:a/b/one}}/100.", summary: "Two skills." },
    { skill: (id) => picks[id], snapshot: "October 22, 2026" });
  const good = build({ text: "two is the highest-scoring pick at {{top:a/b/two}}/100 in the {{snapshot}} snapshot." });
  assert.equal(good.meta_description, "Two skills. First pick: one at 90/100.");
  assert.ok(good.markdown.indexOf("[two]") < good.markdown.indexOf("[one]"), "the table follows the scores");
  assert.match(good.markdown, /two is the highest-scoring pick at 95\/100 in the October 22, 2026 snapshot\.$/);
  assert.match(build({ text: "one scored 89/100 on November 2, 2026." }).markdown, /89\/100 on November 2, 2026/, "a dated score is a record and stays");
  assert.throws(() => build({ text: "one (90/100) is fast." }), /"90\/100" is typed/);
  assert.throws(() => build({ meta: "Two skills. First pick: one at 90/100." }), /is typed/);
  assert.throws(() => build({ text: "two is the top score in the set." }), /needs a \{\{top/);
  assert.throws(() => build({ text: "The highest score is {{top:a/b/one}}/100." }), /no longer the one highest/);
  assert.throws(() => build({ row: row("a/b/three"), text: "The highest score is {{top:a/b/two}}/100." }), /no longer the one highest/);
  assert.throws(() => build({ text: "{{score:a/b/gone}}/100" }), /no listing for a\/b\/gone/);
  assert.throws(() => build({ row: row("a/b/three", "a/b/one") }), /shows the score of a\/b\/one/);
  assert.throws(() => build({ text: "{{scores:a/b/one}}" }), /unknown token/);
});

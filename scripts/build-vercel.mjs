#!/usr/bin/env node
// Vercel build entry for both sites served from this repository.
//
//   SUEDE_SITE=directory node scripts/build-vercel.mjs   # https://suedeai.directory (default)
//   SUEDE_SITE=skills    node scripts/build-vercel.mjs   # https://skills.suedeai.ai
//
// Each Vercel project sets SUEDE_SITE; both write dist/out, the outputDirectory in
// vercel.json. The directory build is scripts/build-directory-site.mjs. The skills
// build serves docs/ the way GitHub Pages did, minus docs/directory/: those pages
// now live on suedeai.directory, and vercel.json 301s every /directory/ URL there.
// Links into the directory are rewritten to the new host and the directory's
// URLs leave the skills sitemap. Nothing under docs/ is modified.
//
// The live look of a skill page (theme, masthead, skill grid) is added here, not in
// docs/. buildSkills() ends with checkSkillPages(), so a skill that would go live
// without that look fails the build and the last good deployment stays up.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { completeCard } from "./social-card.mjs";
import { build as buildDirectory, completeEntity, injectAgentView, OLD, NEW } from "./build-directory-site.mjs";
import { copySignupScript, skillsForm, withEmailCapture } from "./email-capture.mjs";
import { copyVisitScript, withVisitCount } from "./visit-count.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TEXT = new Set([".html", ".xml", ".txt", ".json", ".js", ".svg"]);
const SKIP = new Set(["directory", "CNAME", ".nojekyll"]);
const ATTR_RE = /\b(href|src|action)="([^"]*)"/g;
const OLD_DIR_RE = /https:\/\/skills\.suedeai\.ai\/directory(?=[/"'\s<>)?#,\]}\\]|$)/g;

// A link on a skills.suedeai.ai page that points into /directory/ goes to suedeai.directory.
export function toDirectoryHost(value, pageUrl) {
  if (!value || /^(#|mailto:|tel:|data:|javascript:)/i.test(value)) return value;
  let u;
  try { u = new URL(value, pageUrl); } catch { return value; }
  if (u.origin !== OLD || !(u.pathname === "/directory" || u.pathname.startsWith("/directory/"))) return value;
  return `${NEW}${u.pathname.slice("/directory".length) || "/"}${u.search}${u.hash}`;
}

export function skillsText(text, ext, pageUrl) {
  let out = ext === ".html" ? text.replace(ATTR_RE, (_, a, v) => `${a}="${toDirectoryHost(v, pageUrl)}"`) : text;
  if (ext === ".xml" && path.basename(new URL(pageUrl).pathname) === "sitemap.xml") {
    out = out.replace(/  <url>\s*<loc>https:\/\/skills\.suedeai\.ai\/directory[\s\S]*?<\/url>\n/g, "");
  }
  if (ext === ".html") out = injectAgentView(completeCard(out));
  return out.replace(OLD_DIR_RE, NEW);
}

// Read the same rows and specialty names that drive the catalog's pack matrix.
// Render the smaller locator on detail pages without a client fetch or script.
function catalogPositions(root = ROOT) {
  const html = fs.readFileSync(path.join(root, "docs/skills/index.html"), "utf8");
  const names = new Map([...html.matchAll(/data-specialty="([a-z]+)" aria-hidden="true"><\/i>([^<]+)<\/a>/g)].map(([, id, name]) => [id, name]));
  const rows = [];
  for (const [, id, section] of html.matchAll(/<section class="spec" id="spec-([a-z]+)"([\s\S]*?)<\/section>/g)) {
    for (const [, file] of section.matchAll(/class="row" href="(?:\.\/)?([a-z0-9-]+\.html)"/g)) {
      rows.push({ id, file });
    }
  }
  return new Map(rows.map(({id, file}, index) => {
    if (!names.has(id)) throw new Error("Missing catalog specialty: " + id);
    const tiles = rows.map((r, i) => '<i class="pack-tile" data-specialty="' + r.id + '"' + (i === index ? ' data-current' : '') + '></i>').join("");
    return ["skills/" + file, `<figure class="pack-snapshot skill-position">
      <figcaption><strong>${index + 1}</strong> of ${rows.length} skills <a href="./#spec-${id}">${names.get(id)} ↗</a></figcaption>
      <div class="pack-matrix" aria-hidden="true">${tiles}</div>
    </figure>`];
  }));
}

// Structured data the pages leave to the build: an article's dateModified comes
// from the lastmod the sitemap already declares, its image from the page's own
// og:image, the Suede organization node gets the logo suedeai.directory already
// declares for it, and each page under /skills/, /blog/ or /book/ gets the
// BreadcrumbList its URL implies. Nothing is invented: every value is one the
// site already publishes.
const SECTIONS = { skills: "Skills", blog: "Blog", book: "Book" };
const ARTICLE_TYPES = new Set(["Article", "TechArticle", "BlogPosting"]);
const LD_RE = /(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g;
const ORG_ID = "https://suedeai.ai/#organization";
const ORG_LOGO = `${OLD}/assets/suede-ai-logo-transparent.webp`;

export function sitemapLastmods(xml) {
  return new Map([...xml.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map(([, loc, date]) => [loc, date]));
}

const decodeText = s => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();

export function enrichStructuredData(html, pageUrl, lastmods) {
  const canonical = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
  // Only a page that is its own canonical: retired stubs and aliases point elsewhere.
  if (!canonical || !canonical.startsWith(OLD + "/") || canonical !== pageUrl.replace(/(^|\/)index\.html$/, "$1")) return html;
  const ogImage = (html.match(/<meta property="og:image" content="([^"]+)"/) || [])[1];
  const lastmod = lastmods.get(canonical);
  let hasCrumbs = false;
  let label = null;
  html = html.replace(LD_RE, (all, open, text, close) => {
    let data;
    try { data = JSON.parse(text); } catch { return all; }
    const nodes = Array.isArray(data["@graph"]) ? data["@graph"] : [data];
    let changed = false;
    // The Suede organization node carries the same logo the directory declares
    // for it, and full company and founder nodes carry the estate canon facts.
    const addLogo = (n) => {
      if (!n || typeof n !== "object") return;
      if (Array.isArray(n)) return n.forEach(addLogo);
      if (n["@id"] === ORG_ID && n.name && !n.logo) { n.logo = ORG_LOGO; changed = true; }
      const complete = completeEntity(n);
      if (complete !== n) { Object.assign(n, complete); changed = true; }
      Object.values(n).forEach(addLogo);
    };
    addLogo(data);
    for (const node of nodes) {
      const types = [].concat(node["@type"] || []);
      if (types.includes("BreadcrumbList")) hasCrumbs = true;
      if (!types.some(t => ARTICLE_TYPES.has(t)) || node.url !== canonical) continue;
      label ??= node.name || node.headline;
      if (!node.dateModified && lastmod && (!node.datePublished || lastmod >= node.datePublished)) { node.dateModified = lastmod; changed = true; }
      if (!node.image && ogImage) { node.image = ogImage; changed = true; }
      if (!node.mainEntityOfPage) { node.mainEntityOfPage = canonical; changed = true; }
    }
    return changed ? open + "\n" + JSON.stringify(data, null, 2) + "\n" + close : all;
  });
  if (hasCrumbs) return html;
  const parts = canonical.slice(OLD.length + 1).split("/");
  const section = SECTIONS[parts[0]];
  if (!section || parts.length !== 2) return html;
  const items = [{ name: "Suede Skills", item: OLD + "/" }];
  if (parts[1] === "") items.push({ name: section });
  else {
    const task = html.match(/<span class="h1-task">([\s\S]*?)<\/span>/);
    const h1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/);
    const name = task ? decodeText(task[1]) : label || (h1 && decodeText(h1[1]));
    if (!name) return html;
    items.push({ name: section, item: `${OLD}/${parts[0]}/` }, { name });
  }
  const crumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": canonical + "#breadcrumb",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, ...(it.item ? { item: it.item } : {}) })),
  };
  return html.replace("</head>", `<script type="application/ld+json">\n${JSON.stringify(crumbs, null, 2)}\n</script>\n</head>`);
}

// Every skill page ends with copyable install commands. The first hero button goes
// there, so installing never starts with a trip off the page. Other hero buttons
// stay as secondary ones, and the install page is still in the nav and in the block.
export function leadWithInstall(html) {
  if (!html.includes('id="install-block-title"')) return html;
  return html.replace(/(<p class="lead">[\s\S]*?<\/p>\s*<p>)([\s\S]*?)(?=<\/p>)/, (all, before, buttons) => {
    const rest = [...buttons.matchAll(/<a class="button(?: secondary)?" href="([^"]+)">([\s\S]*?)<\/a>/g)].filter(([, href]) => href !== "../plugins.html");
    if (!rest.length) return all;
    return before + ['<a class="button" href="#install-block-title">Install this skill</a>',
      ...rest.map(([, href, label]) => `<a class="button secondary" href="${href}">${label}</a>`)].join(" ");
  });
}

function styleSkillsPage(html, position) {
  if (!/<h1\b/.test(html) || html.includes('class="shell directory"')) return html;
  const style = name => '<link rel="stylesheet" href="/assets/' + name + '.css">';
  const links = (position ? style("pack-masthead") + "\n" : "") + style("skills-theme");
  html = html.replace("</head>", links + "\n</head>").replaceAll("fonts/fraunces-var.woff2", "fonts/geist-var-latin.woff2");
  if (!position) return html;
  html = leadWithInstall(html);
  // Two illustrated skills already have a two-column hero. Keep their art.
  if (html.includes('<div class="hero-grid">')) return html.replace('</main>', position + '\n</main>');
  return html.replace(/(<main\b[^>]*>\s*)(<div class="eyebrow">[\s\S]*?<p class="lead">[\s\S]*?<\/p>\s*<p>[\s\S]*?<\/p>)/,
    (_, main, intro) => main + '<header class="skill-masthead"><div>' + intro + '</div>' + position + '</header>');
}

function copySkills(src, dest, relBase, positions, lastmods) {
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const rel = relBase ? `${relBase}/${e.name}` : e.name;
    if (!relBase && SKIP.has(e.name)) continue;
    const s = path.join(src, e.name);
    const d = path.join(dest, e.name);
    if (e.isDirectory()) { fs.mkdirSync(d, { recursive: true }); copySkills(s, d, rel, positions, lastmods); continue; }
    if (!e.isFile()) continue;
    const ext = path.extname(e.name).toLowerCase();
    if (TEXT.has(ext)) {
      const content = skillsText(fs.readFileSync(s, "utf8"), ext, `${OLD}/${rel}`);
      fs.writeFileSync(d, ext === ".html" && !rel.startsWith("assets/")
        ? withVisitCount(withEmailCapture(enrichStructuredData(styleSkillsPage(content, positions.get(rel)), `${OLD}/${rel}`, lastmods), "skills.suedeai.ai", skillsForm(rel)))
        : content);
    }
    else fs.copyFileSync(s, d);
  }
}

// Every skill in the pack, read from the skills/ folder rather than the catalog,
// so a skill the catalog forgot is still checked.
export function packSkills(root = ROOT) {
  return fs.readdirSync(path.join(root, "skills"), { withFileTypes: true })
    .filter(e => e.isDirectory() && fs.existsSync(path.join(root, "skills", e.name, "SKILL.md")))
    .map(e => e.name).sort();
}

// Throws unless every skill's built page carries the live design: the shared theme
// loaded last, the masthead, and the skill grid with only its own square marked.
export function checkSkillPages(out, skills) {
  const problems = [];
  const read = file => fs.existsSync(path.join(out, file)) ? fs.readFileSync(path.join(out, file), "utf8") : null;
  const theme = read("assets/skills-theme.css") || "";
  for (const rule of [".skill-masthead", ".skill-position", "--canvas:"]) {
    if (!theme.includes(rule)) problems.push(`assets/skills-theme.css: missing ${rule}`);
  }
  if (!(read("assets/pack-masthead.css") || "").includes(".pack-matrix")) problems.push("assets/pack-masthead.css: missing .pack-matrix");
  const catalog = read("skills/index.html") || "";
  const listed = [...catalog.matchAll(/class="row" href="(?:\.\/)?([a-z0-9-]+)\.html"/g)].map(([, name]) => name);
  for (const name of listed) if (!skills.includes(name)) problems.push(`skills/index.html: lists ${name}, which is not in skills/`);
  for (const name of skills) {
    const page = `skills/${name}.html`;
    const fail = why => problems.push(`${page}: ${why}`);
    const count = listed.filter(n => n === name).length;
    if (count !== 1) fail(`listed ${count} times in docs/skills/index.html, expected once`);
    const html = read(page);
    if (html === null) { fail("page is missing"); continue; }
    const [head, body = ""] = html.split("</head>");
    const styles = [...head.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>|<style\b/g)].map(([tag]) => (tag.match(/href="([^"]+)"/) || [])[1] || "inline");
    for (const file of ["/assets/pack-masthead.css", "/assets/skills-theme.css"]) {
      if (styles.filter(s => s === file).length !== 1) fail(`needs ${file} exactly once`);
    }
    if (styles.at(-1) !== "/assets/skills-theme.css") fail("the shared theme must load after every other style");
    const masthead = (body.match(/<header class="skill-masthead">([\s\S]*?)<\/header>/) || [])[1];
    // Illustrated pages keep their own two-column hero and carry the grid below it.
    if (!masthead && !body.includes('<div class="hero-grid">')) fail("masthead is missing");
    const hero = masthead ?? body;
    for (const [part, re] of [["skill label", /<div class="eyebrow">/], ["title", /<h1\b/], ["lead", /<p class="lead">/], ["skill grid", /<figure class="pack-snapshot skill-position">/]]) {
      if (!re.test(hero)) fail(`masthead has no ${part}`);
    }
    if (!/<a class="button" href="#install-block-title">/.test(hero) || !body.includes('id="install-block-title"')) fail("the first hero button must open the install commands on this page");
    const tiles = [...body.matchAll(/<i class="pack-tile" data-specialty="[a-z]+"( data-current)?><\/i>/g)];
    if (tiles.length !== skills.length) fail(`skill grid has ${tiles.length} squares for ${skills.length} skills`);
    const marked = tiles.flatMap((m, i) => m[1] ? [i] : []);
    if (marked.length !== 1 || marked[0] !== listed.indexOf(name)) fail("skill grid does not mark this skill's own square");
  }
  if (problems.length) {
    throw new Error(`${problems.length} problem(s) would publish a skill without the live page design:\n- ${problems.join("\n- ")}\n` +
      "Copy the hero markup of a current page under docs/skills/ and list the skill once in docs/skills/index.html.");
  }
}

export function buildSkills(out, root = ROOT) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  copySkills(path.join(root, "docs"), out, "", catalogPositions(root), sitemapLastmods(fs.readFileSync(path.join(root, "docs/sitemap.xml"), "utf8")));
  copySignupScript(out);
  copyVisitScript(out);
  checkSkillPages(out, packSkills(root));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const site = (process.env.SUEDE_SITE || "directory").toLowerCase();
  const out = path.join(ROOT, "dist/out");
  if (site === "skills") buildSkills(out);
  else if (site === "directory") buildDirectory(out);
  else throw new Error(`SUEDE_SITE must be "directory" or "skills", got "${site}"`);
  console.log(`Built ${site} site in dist/out`);
}

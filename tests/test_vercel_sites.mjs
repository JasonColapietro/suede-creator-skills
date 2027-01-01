// skills.suedeai.ai on Vercel: the pack site without /directory/, linking to suedeai.directory.
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkSocialCard } from "../scripts/social-card.mjs";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildSkills, leadWithInstall, packSkills, toDirectoryHost, skillsText, enrichStructuredData, sitemapLastmods } from "../scripts/build-vercel.mjs";
import { build as buildDirectory } from "../scripts/build-directory-site.mjs";
import { addCard, addInline, inlineForm, signupTag, SIGNUP_SCRIPT } from "../scripts/email-capture.mjs";
import { VISIT_SCRIPT, withVisitCount } from "../scripts/visit-count.mjs";
import vm from "node:vm";

const OLD = "https://skills.suedeai.ai";
const NEW = "https://suedeai.directory";
const vercel = JSON.parse(fs.readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));

test("every /directory URL 301s to the same path on suedeai.directory, from either host", () => {
  const r = vercel.redirects;
  assert.deepEqual(r.find((x) => x.source === "/directory/:path*"), { source: "/directory/:path*", destination: `${NEW}/:path*`, permanent: true });
  assert.deepEqual(r.find((x) => x.source === "/directory"), { source: "/directory", destination: `${NEW}/`, permanent: true });
  assert.equal(vercel.outputDirectory, "dist/out");
});

test("Costory's former collection, listings, reports and embedded badges resolve after the rename", () => {
  const former = "costory-io/costory-finops-mcp-skills";
  const current = "costory-io/finops-skills";
  const routes = ["", "badge.svg", "collection.json"];
  for (const slug of ["bigquery", "cost-change-investigation", "costory-finops", "virtual-dimensions"]) {
    for (const file of ["", "badge.svg", "score.svg", "report.json"]) routes.push(`${slug}/${file}`);
  }
  for (const prefix of ["/", "/directory/"]) {
    for (const suffix of routes) {
      // Vercel preserves the slash on page requests when trailingSlash is enabled.
      const requestedPath = prefix + former + "/" + suffix;
      const rule = vercel.redirects.find(r => {
        if (!suffix) return r.source === requestedPath;
        if (suffix.endsWith("/")) return r.source === prefix + former + "/:skill/";
        return r.source === prefix + former + "/:path*";
      });
      assert.ok(rule?.permanent, requestedPath);
      const target = new URL(rule.destination.replace(":skill/", suffix).replace(":path*", suffix));
      assert.equal(target.href, `${NEW}/${current}/${suffix}`);
      const file = `../docs/directory${target.pathname}${target.pathname.endsWith("/") ? "index.html" : ""}`;
      assert.ok(fs.existsSync(new URL(file, import.meta.url)), file);
    }
  }
});

test("links into the directory move to the new host; other links stay", () => {
  assert.equal(toDirectoryHost("directory/obra/superpowers/", `${OLD}/index.html`), `${NEW}/obra/superpowers/`);
  assert.equal(toDirectoryHost("/directory/", `${OLD}/skills/x.html`), `${NEW}/`);
  assert.equal(toDirectoryHost("../directory/marketing-seo/#top", `${OLD}/blog/post.html`), `${NEW}/marketing-seo/#top`);
  assert.equal(toDirectoryHost("guide.html", `${OLD}/index.html`), "guide.html");
  assert.equal(toDirectoryHost("https://github.com/x", `${OLD}/index.html`), "https://github.com/x");
});

test("skills-site directory links keep shared query state and fragments", () => {
  const tail = "?q=anthropics%2Fskills&pick=a&pick=b#results";
  for (const link of [`${OLD}/directory/check/${tail}`, `/directory/check/${tail}`, `directory/check/${tail}`]) {
    assert.equal(toDirectoryHost(link, `${OLD}/index.html`), `${NEW}/check/${tail}`);
  }
});

test("the sitemap drops directory URLs and keeps the rest", () => {
  const xml = `<urlset>\n  <url>\n    <loc>${OLD}/</loc>\n  </url>\n  <url>\n    <loc>${OLD}/directory/obra/</loc>\n  </url>\n</urlset>\n`;
  const out = skillsText(xml, ".xml", `${OLD}/sitemap.xml`);
  assert.ok(out.includes(`<loc>${OLD}/</loc>`));
  assert.ok(!out.includes("/directory/"));
});

test("the built skills site has no directory pages, no old directory URLs and no broken links", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "skills-site-"));
  try {
    buildSkills(out);
    const offers = fs.readFileSync(path.join(out, 'skills/suede-offers.html'), 'utf8');
    assert.ok(offers.includes('<title>Suede Offer Design Skills for Claude Code &amp; Codex</title>'));
    assert.ok(offers.includes('Build a service or course offer'));
    assert.ok(offers.includes('href="suede-pricing.html"'));
    assert.ok(!fs.existsSync(path.join(out, "directory")));
    assert.ok(!fs.existsSync(path.join(out, "CNAME")));
    for (const f of ["index.html", "404.html", "robots.txt", "sitemap.xml", "llms.txt", "assets/site.css"]) assert.ok(fs.existsSync(path.join(out, f)), f);
    const broken = [];
    const walk = (dir) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) { walk(p); continue; }
        if (!/\.(html|xml|txt|json)$/.test(e.name)) continue;
        const text = fs.readFileSync(p, "utf8");
        assert.ok(!text.includes(`${OLD}/directory`), `${path.relative(out, p)} still links to ${OLD}/directory`);
        if (!e.name.endsWith(".html")) continue;
        const rel = path.relative(out, p).split(path.sep).join("/");
        for (const m of text.matchAll(/\b(?:href|src|action)="([^"]*)"/g)) {
          if (!m[1] || /^(#|mailto:|tel:|data:|javascript:)/.test(m[1])) continue;
          const u = new URL(m[1], `${OLD}/${rel}`);
          if (u.origin !== OLD) continue;
          const t = path.join(out, decodeURIComponent(u.pathname));
          const ok = u.pathname.endsWith("/") ? fs.existsSync(path.join(t, "index.html")) : fs.existsSync(t) || fs.existsSync(path.join(t, "index.html"));
          if (!ok) broken.push(`${rel} -> ${u.pathname}`);
        }
      }
    };
    walk(out);
    assert.deepEqual(broken.slice(0, 10), []);
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});

test("Skills share artwork matches the catalog grid and the approved logo", () => {
  const read = file => fs.readFileSync(new URL("../" + file, import.meta.url), "utf8");
  const svg = read("docs/assets/og-image-v2.svg");
  checkSocialCard();
  const { skills, specialties } = JSON.parse(read("mcp/catalog.json"));
  const css = read("docs/assets/pack-masthead.css");
  assert.ok(!svg.includes("cipher-knot"), "Retired knot artwork");
  assert.match(svg, /<rect width="1200" height="630" fill="#000000"/);
  assert.match(svg, /data-approved-suede-mark="true" href="suede-ai-logo-transparent.png"/);
  assert.ok(svg.includes('id="skill-count">' + skills.length + '</text>'));
  const groups = [...svg.matchAll(/<g data-specialty="([^"]+)" fill="(#[a-f0-9]{6})">([\s\S]*?)<\/g>/g)];
  assert.equal(groups.length, 6);
  assert.deepEqual(groups.map(m => m[1]), specialties.map(s => s.key));
  for (const [, key, color, tiles] of groups) {
    assert.ok(css.includes('[data-specialty="' + key + '"] { --tile: ' + color + ';'), key);
    assert.equal((tiles.match(/<rect /g) || []).length, skills.filter(s => s.specialty === key).length, key);
  }
});

test("Skills share previews use the current rendered card and a content-based cache key", () => {
  const docs = new URL("../docs/", import.meta.url);
  const receipt = JSON.parse(fs.readFileSync(new URL("../scripts/social-card-digests.json", import.meta.url)));
  const digest = file => createHash("sha256").update(fs.readFileSync(new URL(file, docs))).digest("hex");
  for (const [file, hash] of Object.entries(receipt)) assert.equal(digest(file), hash, file);
  const png = digest("assets/og-image-v2.png");
  assert.equal(digest("assets/og-image-cypherpunk.png"), png);
  for (const rel of ["index.html", "skills/index.html", "guide.html", "skills/suede-code.html"]) {
    const html = skillsText(fs.readFileSync(new URL(rel, docs), "utf8"), ".html", OLD + "/" + rel);
    const og = new URL(html.match(/property="og:image" content="([^"]+)"/)[1]);
    assert.match(html, /property="og:image:alt" content="[^"]*one square per skill/);
    assert.equal(og.searchParams.get("v"), png.slice(0, 12), rel);
    assert.equal(html.match(/name="twitter:image" content="([^"]+)"/)[1], og.href);
    assert.equal(digest(og.pathname.slice(1)), png);
  }
});

test("both websites describe their social cards and use the shipped PNG dimensions", async () => {
  const { rewriteText } = await import("../scripts/build-directory-site.mjs");
  const docs = new URL("../docs/", import.meta.url);
  const samples = [
    ["directory/index.html", /one dot per skill/i],
    ["skills/suede-seo-audit.html", /open-source agent skills/i],
    ["skills/suede-release-linter.html", /music release linter/i],
    ["skills/suede-rights-passport.html", /rights passport/i],
    ["open-geo/index.html", /noindex/],
  ];
  for (const [rel, expected] of samples) {
    const original = fs.readFileSync(new URL(rel, docs), "utf8");
    const transform = rel.startsWith("directory/") ? rewriteText : skillsText;
    const deployed = transform(original, ".html", OLD + "/" + rel);
    const meta = key => {
      const prefix = key.startsWith("og:") ? "property" : "name";
      const tags = [...deployed.matchAll(new RegExp('<meta ' + prefix + '="' + key + '" content="([^"]+)"', 'g'))];
      assert.equal(tags.length, 1, rel + " " + key);
      return tags[0][1];
    };
    assert.match(meta("og:image:alt"), expected);
    assert.equal(meta("twitter:image:alt"), meta("og:image:alt"));
    assert.equal(meta("twitter:image"), meta("og:image"));
    const asset = new URL(meta("og:image")).pathname.slice(1);
    const bytes = fs.readFileSync(new URL(asset, docs));
    assert.equal(Number(meta("og:image:width")), bytes.readUInt32BE(16));
    assert.equal(Number(meta("og:image:height")), bytes.readUInt32BE(20));
    const repeated = transform(deployed, ".html", OLD + "/" + rel);
    assert.equal(repeated.match(/"og:image:alt"/g).length, 1);
    assert.equal(repeated.match(/"twitter:image:alt"/g).length, 1);
  }
});

test("card metadata leaves unrelated images and authored descriptions intact", () => {
  const image = OLD + "/assets/og-image-v2.png";
  const original = '<head><meta property="og:image" content="' + image + '"><meta property="og:image:alt" content="Original &amp; specific">' +
    '<meta name="twitter:card" content="summary"><meta name="twitter:image" content="https://example.org/other.png"></head>';
  const served = skillsText(original, ".html", OLD + "/page.html");
  assert.equal(served.match(/"og:image:alt"/g).length, 1);
  assert.ok(served.includes('content="Original &amp; specific"'));
  assert.ok(!served.includes("twitter:image:alt"));
  const external = '<head><meta property="og:image" content="https://example.org/assets/og-image-v2.png"></head>';
  assert.equal(skillsText(external, ".html", OLD + "/page.html"), external);
});

test("both builds add the agent-view switch once, only to full pages", async () => {
  const { injectAgentView, rewriteText, AGENT_VIEW_EDGE_TAG } = await import("../scripts/build-directory-site.mjs");
  const tag = '<script src="https://suedeai.ai/agent-view.js" defer></script>';
  const page = "<html><body><p>x</p></body></html>";
  const once = injectAgentView(page);
  assert.equal(once, `<html><body><p>x</p>${AGENT_VIEW_EDGE_TAG}\n${tag}\n</body></html>`);
  // The switch folds to an edge tab at every width, so it never sits over copy.
  assert.match(AGENT_VIEW_EDGE_TAG, /\.pill:not\(\.docked\)\{bottom:auto;top:62%/);
  assert.match(AGENT_VIEW_EDGE_TAG, /\.pill:not\(\.open\):not\(\.docked\) \.seg/);
  // The folded tab must stay easy to spot: a bright 2px edge and a drawn icon.
  assert.match(AGENT_VIEW_EDGE_TAG, /\.pill\.left:not\(\.open\):not\(\.docked\)\{border:2px solid #33ff66/);
  assert.match(AGENT_VIEW_EDGE_TAG, /\.tab::before\{content:\\"\\";[^}]*border-radius:50%/);
  assert.equal(injectAgentView(once), once);
  assert.equal(injectAgentView("<!-- verification -->"), "<!-- verification -->");
  assert.equal(skillsText(page, ".html", `${OLD}/index.html`).split("agent-view.js").length, 2);
  assert.equal(rewriteText(page, ".html", `${OLD}/directory/index.html`).split("agent-view.js").length, 2);
});

test("directory index.html aliases permanently consolidate without changing pack-site routes", () => {
  const root = vercel.redirects.find((r) => r.source === "/index.html");
  const nested = vercel.redirects.find((r) => r.source === "/:path+/index.html");
  assert.deepEqual(root, { source: "/index.html", destination: "/", permanent: true, has: [{ type: "host", value: "suedeai.directory" }] });
  assert.deepEqual(nested, { source: "/:path+/index.html", destination: "/:path*/", permanent: true, has: [{ type: "host", value: "suedeai.directory" }] });
  // Only literal index.html URLs match: assets, verification files, canonical
  // directory paths and the separate skills host retain their current routing.
  const matches = (host, pathname) => host === root.has[0].value &&
    (pathname === root.source || /^\/.+\/index\.html$/.test(pathname));
  for (const p of ["/index.html", "/featured/index.html", "/topics/seo/index.html"]) assert.ok(matches("suedeai.directory", p));
  for (const p of ["/", "/featured/", "/robots.txt", "/sitemap.xml", "/badges/featured.svg", "/google4b0bcf0a4950299c.html"]) assert.ok(!matches("suedeai.directory", p));
  assert.ok(!matches("skills.suedeai.ai", "/index.html"));
});

test("a skill page's first hero button opens the install commands and keeps every other link", () => {
  const page = (buttons) => `<p class="lead">Lead.</p>\n      <p>${buttons}</p><h2 id="install-block-title">Install this skill</h2>`;
  const install = '<a class="button" href="#install-block-title">Install this skill</a>';
  const folder = '<a class="button secondary" href="https://github.com/o/r">View skill folder</a>';
  const other = '<a class="button secondary" href="b.html">Pair</a>';
  assert.equal(leadWithInstall(page('<a class="button" href="https://github.com/o/r">View skill folder</a> <a class="button secondary" href="../plugins.html">Install options</a>')), page(`${install} ${folder}`));
  assert.equal(leadWithInstall(page('<a class="button" href="../plugins.html">Install the skill</a> ' + folder)), page(`${install} ${folder}`));
  assert.equal(leadWithInstall(page('<a class="button" href="https://github.com/o/r">View skill folder</a> ' + other)), page(`${install} ${folder} ${other}`));
  const noBlock = '<p class="lead">Lead.</p>\n<p><a class="button" href="x.html">X</a></p>';
  assert.equal(leadWithInstall(noBlock), noBlock);
});

test("each project's vercel.app alias 308s every path to its own domain", () => {
  const aliases = { "suedeai-skills.vercel.app": "https://skills.suedeai.ai", "suedeai-directory.vercel.app": NEW };
  for (const [host, origin] of Object.entries(aliases)) {
    const rules = vercel.redirects.filter((r) => r.has?.some((h) => h.type === "host" && h.value === host));
    // The root needs its own rule: on this project "/:path*" does not catch "/".
    assert.deepEqual(rules, [
      { source: "/", destination: `${origin}/`, permanent: true, has: [{ type: "host", value: host }] },
      { source: "/:path*", destination: `${origin}/:path*`, permanent: true, has: [{ type: "host", value: host }] },
    ], host);
  }
  // The canonical hosts carry no catch-all.
  for (const host of ["skills.suedeai.ai", "suedeai.directory"]) {
    assert.ok(!vercel.redirects.some((r) => (r.source === "/" || r.source === "/:path*") && r.has?.some((h) => h.value === host)), host);
  }
});

test("public Skills pages share the directory theme and each skill highlights its catalog position", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "skills-theme-"));
  try {
    buildSkills(out);
    const read = file => fs.readFileSync(path.join(out, file), "utf8");
    assert.ok(fs.existsSync(path.join(out, "assets/skills-theme.css")));
    for (const file of fs.readdirSync(out, { recursive: true }).filter(f => f.endsWith(".html"))) {
      const html = read(file);
      if (!file.startsWith("assets/") && /<h1\b/.test(html) && !html.includes('class="shell directory"')) {
        assert.equal(html.split('href="/assets/skills-theme.css"').length, 2, file);
      }
    }
    const rows = [...read("skills/index.html").matchAll(/class="row" href="(?:\.\/)?([^"]+\.html)"/g)];
    assert.ok(rows.length > 0);
    for (const [index, [, file]] of rows.entries()) {
      const html = read("skills/" + file);
      const tiles = [...html.matchAll(/<i class="pack-tile" data-specialty="[a-z]+"( data-current)?><\/i>/g)];
      assert.equal(tiles.length, rows.length, file);
      assert.deepEqual(tiles.flatMap((m, i) => m[1] ? [i] : []), [index], file);
    }
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});

test("the skills build stops when any skill would publish without the live page design", () => {
  const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "skills-guard-"));
  const root = path.join(tmp, "repo"), out = path.join(tmp, "out");
  const at = (...p) => path.join(root, ...p);
  const page = at("docs/skills/suede-design-guides.html");
  const swap = (file, from, to) => {
    const text = fs.readFileSync(file, "utf8");
    assert.ok(text.includes(from), `${path.basename(file)} no longer contains ${from}`);
    fs.writeFileSync(file, text.replace(from, to));
  };
  const reset = () => {
    fs.rmSync(root, { recursive: true, force: true });
    fs.cpSync(path.join(repo, "docs/skills"), at("docs/skills"), { recursive: true });
    fs.mkdirSync(at("docs/assets"));
    for (const css of ["site", "skill", "pack-masthead", "skills-theme"]) fs.copyFileSync(path.join(repo, `docs/assets/${css}.css`), at(`docs/assets/${css}.css`));
    fs.copyFileSync(path.join(repo, "docs/sitemap.xml"), at("docs/sitemap.xml"));
    for (const name of packSkills(repo)) {
      fs.mkdirSync(at("skills", name), { recursive: true });
      fs.writeFileSync(at("skills", name, "SKILL.md"), "");
    }
  };
  const breaks = {
    "a skill folder with no page": [() => { fs.mkdirSync(at("skills/suede-new")); fs.writeFileSync(at("skills/suede-new/SKILL.md"), ""); }, /suede-new\.html: page is missing/],
    "a deleted page": [() => fs.rmSync(page), /suede-design-guides\.html: page is missing/],
    "a page the catalog does not list": [() => swap(at("docs/skills/index.html"), 'class="row" href="./suede-design-guides.html"', 'class="row" href="./"'), /suede-design-guides\.html: listed 0 times/],
    "a page without a title": [() => fs.writeFileSync(page, fs.readFileSync(page, "utf8").replace(/<h1>[\s\S]*?<\/h1>/, "")), /suede-design-guides\.html: needs \/assets\/skills-theme\.css exactly once/],
    "a hand-made hero": [() => swap(page, '<div class="eyebrow">', '<div class="tag">'), /suede-design-guides\.html: masthead is missing/],
    "an emptied theme": [() => fs.writeFileSync(at("docs/assets/skills-theme.css"), ""), /skills-theme\.css: missing \.skill-masthead/],
  };
  try {
    reset();
    assert.doesNotThrow(() => buildSkills(out, root), "the current pages must build");
    for (const [name, [damage, message]] of Object.entries(breaks)) {
      reset();
      damage();
      assert.throws(() => buildSkills(out, root), message, name);
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test("every retired skill stub on the skills host is backed by a real 301 to its own meta-refresh target", () => {
  const dir = new URL("../docs/skills/", import.meta.url);
  const stubs = fs.readdirSync(dir).filter((f) => f.endsWith(".html")).sort().flatMap((name) => {
    const refresh = fs.readFileSync(new URL(name, dir), "utf8").match(/<meta http-equiv="refresh" content="0; url=([^"]+)">/);
    return refresh ? [[name, refresh[1]]] : [];
  });
  assert.ok(stubs.length > 0, "expected retired skill stubs in docs/skills");
  // Vercel runs redirects in order: these follow the directory's index.html rules.
  const after = vercel.redirects.findIndex((r) => r.source === "/:path+/index.html");
  for (const [name, target] of stubs) {
    assert.ok(target.startsWith(`${OLD}/`), `${name} refreshes off the skills host: ${target}`);
    const rules = vercel.redirects.filter((r) => r.source === `/skills/${name}`);
    assert.deepEqual(rules, [{ source: `/skills/${name}`, destination: target.slice(OLD.length), permanent: true, has: [{ type: "host", value: "skills.suedeai.ai" }] }], name);
    assert.ok(vercel.redirects.indexOf(rules[0]) > after, `${name} must follow the suedeai.directory index.html rules`);
  }
});

test("extensionless skill URLs on the skills host redirect to the skill page", () => {
  const host = [{ type: "host", value: "skills.suedeai.ai" }];
  const rules = vercel.redirects.filter((r) => r.source.startsWith("/skills/:slug"));
  // Both forms: the trailing-slash 308 may run before or after these rules.
  assert.deepEqual(rules, [
    { source: "/skills/:slug([a-z0-9-]+)", destination: "/skills/:slug.html", permanent: true, has: host },
    { source: "/skills/:slug([a-z0-9-]+)/", destination: "/skills/:slug.html", permanent: true, has: host },
  ]);
  // Retired stubs keep their own .html rules, ahead of the general one.
  const lastStub = Math.max(...vercel.redirects.map((r, i) => (/^\/skills\/[a-z0-9-]+\.html$/.test(r.source) ? i : -1)));
  assert.ok(vercel.redirects.indexOf(rules[0]) > lastStub);
  const slugOf = (pathname) => rules
    .map((r) => new RegExp(`^${r.source.replace(":slug([a-z0-9-]+)", "([a-z0-9-]+)")}$`).exec(pathname))
    .find(Boolean)?.[1];
  const dir = new URL("../docs/skills/", import.meta.url);
  const pages = fs.readdirSync(dir).filter((f) => f.endsWith(".html") && f !== "index.html");
  assert.ok(pages.includes("suede-ads.html"));
  for (const page of pages) {
    const slug = page.slice(0, -".html".length);
    for (const p of [`/skills/${slug}`, `/skills/${slug}/`]) assert.equal(slugOf(p), slug, p);
  }
  for (const p of ["/skills", "/skills/", "/skills/index.html", "/skills/suede-ads.html", "/skills/a/b/"]) assert.equal(slugOf(p), undefined, p);
  // No real folder sits under /skills/, so the rule cannot shadow one.
  assert.deepEqual(fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name), []);
});

// Vercel matches a `source` with path-to-regexp. The header rules use literal text,
// backslash escapes and plain (...) groups; anything else fails here instead of
// being matched differently from the edge.
const sourceRegExp = (source) => {
  let pattern = "";
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === "\\") { pattern += "\\" + source[++i]; continue; }
    if (c === "(") {
      const end = source.indexOf(")", i);
      assert.ok(end > i && !source.slice(i + 1, end).includes("("), `extend sourceRegExp to read ${source}`);
      pattern += source.slice(i, end + 1);
      i = end;
      continue;
    }
    assert.ok(!/[:{}?*+]/.test(c), `extend sourceRegExp to read ${source}`);
    pattern += c.replace(/[.^$|[\]/]/g, "\\$&");
  }
  return new RegExp(`^${pattern}$`, "i");
};
const headerRules = (pathname) => (vercel.headers ?? []).filter((rule) => sourceRegExp(rule.source).test(pathname));
// Every matching rule applies; for a repeated key the later rule wins.
const cacheControl = (pathname) => headerRules(pathname).flatMap((rule) => rule.headers)
  .filter((h) => h.key.toLowerCase() === "cache-control").at(-1)?.value;
const maxAge = (value) => Number(/(?:^|,)\s*max-age=(\d+)/.exec(value ?? "")?.[1] ?? 0);

test("fonts and images get a long browser cache; unhashed HTML, CSS and JS keep revalidating", () => {
  // Both builds copy docs/assets/ to /assets/; the directory adds its own favicons.
  const served = [];
  const walk = (dir, prefix) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) walk(new URL(`${e.name}/`, dir), `${prefix}${e.name}/`);
      else served.push(prefix + e.name);
    }
  };
  walk(new URL("../docs/assets/", import.meta.url), "/assets/");
  walk(new URL("../directory/assets/favicon/", import.meta.url), "/assets/favicon/");
  const fonts = served.filter((p) => p.startsWith("/assets/fonts/"));
  const images = served.filter((p) => /\.(png|jpe?g|webp|avif|gif|svg|ico)$/i.test(p));
  assert.ok(fonts.includes("/assets/fonts/geist-var-latin.woff2"));
  assert.ok(images.length > 0);
  for (const p of fonts) {
    assert.match(cacheControl(p) ?? "", /^public\b/, p);
    assert.ok(maxAge(cacheControl(p)) >= 30 * 86400, `${p}: ${cacheControl(p)}`);
  }
  for (const p of images) {
    assert.match(cacheControl(p) ?? "", /^public\b/, p);
    assert.ok(maxAge(cacheControl(p)) >= 7 * 86400, `${p}: ${cacheControl(p)}`);
  }
  // Their filenames carry no content hash, so a long cache would pair stale styles with new markup.
  const skillPages = fs.readdirSync(new URL("../docs/skills/", import.meta.url)).filter((f) => f.endsWith(".html")).map((f) => `/skills/${f}`);
  const revalidated = ["/assets/site.css", "/assets/directory.js", "/assets/cracked-devs.css", "/index.html", "/", "/skills/", ...skillPages,
    ...served.filter((p) => /\.(css|js|html)$/.test(p))];
  assert.ok(skillPages.includes("/skills/suede-code.html") && served.includes("/assets/directory.js"));
  for (const p of revalidated) assert.deepEqual(headerRules(p), [], `${p} must keep the default revalidating cache`);
});

const ldBlocks = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

test("every standalone TechArticle page states when it was first published", () => {
  const docs = new URL("../docs/", import.meta.url).pathname;
  const pages = ["copy.html", "plugins.html", ...fs.readdirSync(path.join(docs, "skills")).map((f) => `skills/${f}`)].filter((f) => f.endsWith(".html"));
  let checked = 0;
  for (const rel of pages) {
    const top = ldBlocks(fs.readFileSync(path.join(docs, rel), "utf8")).find((n) => n["@type"] === "TechArticle");
    if (!top) continue;
    checked++;
    // A new skill page takes the date its file is first committed (git log --diff-filter=A).
    assert.match(top.datePublished || "", /^\d{4}-\d{2}-\d{2}$/, `${rel}: add "datePublished" to its TechArticle JSON-LD`);
  }
  assert.ok(checked >= 80, `expected the skill pages, checked ${checked}`);
});

test("the skills build completes article dates, image and breadcrumbs from what the page already states", () => {
  const page = (canonical, ld, extra = "") => `<html><head><link rel="canonical" href="${canonical}"><meta property="og:image" content="${OLD}/assets/og.png"><script type="application/ld+json">${JSON.stringify(ld)}</script>${extra}</head><body><h1><span class="h1-task">Suede Example Skills</span> does a job.</h1></body></html>`;
  const url = `${OLD}/skills/suede-example.html`;
  const lastmods = sitemapLastmods(`<url>\n<loc>${url}</loc>\n<lastmod>2026-12-01</lastmod>\n</url>`);
  const out = enrichStructuredData(page(url, { "@context": "https://schema.org", "@type": "TechArticle", url, headline: "Suede Example Skills for Claude Code", datePublished: "2026-07-01",
    publisher: { "@type": "Organization", "@id": "https://suedeai.ai/#organization", name: "Suede" }, isPartOf: { "@id": "https://suedeai.ai/#organization" } }), url, lastmods);
  const [article, crumbs] = ldBlocks(out);
  assert.equal(article.publisher.logo, `${OLD}/assets/suede-ai-logo-transparent.webp`);
  assert.equal(article.isPartOf.logo, undefined, "a bare @id reference stays a reference");
  assert.equal(article.dateModified, "2026-12-01");
  assert.equal(article.image, `${OLD}/assets/og.png`);
  assert.equal(article.mainEntityOfPage, url);
  assert.deepEqual(crumbs.itemListElement.map((i) => [i.position, i.name, i.item]), [[1, "Suede Skills", `${OLD}/`], [2, "Skills", `${OLD}/skills/`], [3, "Suede Example Skills", undefined]]);
  // A lastmod older than the publish date is not trusted.
  const stale = ldBlocks(enrichStructuredData(page(url, { "@type": "TechArticle", url, headline: "x", datePublished: "2026-12-05" }), url, lastmods))[0];
  assert.equal(stale.dateModified, undefined);
  // An existing BreadcrumbList is kept as the only one.
  const own = page(url, { "@type": "TechArticle", url, headline: "x" }, `<script type="application/ld+json">{"@type":"BreadcrumbList","itemListElement":[]}</script>`);
  assert.equal(ldBlocks(enrichStructuredData(own, url, lastmods)).filter((b) => b["@type"] === "BreadcrumbList").length, 1);
  // A retired stub canonicalises elsewhere and is left alone.
  const stub = page(url, { "@type": "TechArticle", url, headline: "x" });
  assert.equal(enrichStructuredData(stub, `${OLD}/skills/old-name.html`, lastmods), stub);
});

test("built skill, blog and book pages carry breadcrumbs, and skill articles carry dates", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "skills-ld-"));
  try {
    buildSkills(out);
    for (const dir of ["skills", "blog", "book"]) {
      for (const f of fs.readdirSync(path.join(out, dir)).filter((x) => x.endsWith(".html"))) {
        const html = fs.readFileSync(path.join(out, dir, f), "utf8");
        if (/http-equiv="refresh"/.test(html)) continue;
        const blocks = ldBlocks(html);
        const crumbs = blocks.filter((b) => b["@type"] === "BreadcrumbList");
        assert.equal(crumbs.length, 1, `${dir}/${f}: one BreadcrumbList`);
        assert.equal(crumbs[0].itemListElement[1].name, { skills: "Skills", blog: "Blog", book: "Book" }[dir], `${dir}/${f}`);
        const article = blocks.find((b) => b["@type"] === "TechArticle");
        if (dir === "skills" && f !== "index.html") {
          assert.ok(article?.datePublished && article.dateModified >= article.datePublished, `${dir}/${f}: article dates`);
          assert.match(article.image, /^https:\/\//, `${dir}/${f}: article image`);
        }
      }
    }
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});

test("/agents.md and /AGENTS.md rewrite to each site's own llms.txt as noindex markdown", () => {
  for (const p of ["/agents.md", "/AGENTS.md"]) {
    const rules = vercel.rewrites.filter((r) => r.source === p);
    assert.equal(rules.length, 1, p);
    assert.equal(rules[0].destination, "/llms.txt", p);
    assert.ok(!rules[0].has, `${p} must not be host-bound: each project serves its own build's llms.txt`);
    const headers = Object.fromEntries(headerRules(p).flatMap((rule) => rule.headers).map((h) => [h.key, h.value]));
    assert.equal(headers["Content-Type"], "text/markdown; charset=utf-8", p);
    assert.equal(headers["X-Robots-Tag"], "noindex", p);
  }
  for (const site of ["skills", "directory"]) {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), `agents-md-${site}-`));
    try {
      (site === "skills" ? buildSkills : buildDirectory)(out);
      assert.ok(fs.existsSync(path.join(out, "llms.txt")), `${site} build serves /llms.txt`);
      assert.ok(!fs.existsSync(path.join(out, "agents.md")) && !fs.existsSync(path.join(out, "AGENTS.md")), `${site} build ships no agents.md copy`);
    } finally {
      fs.rmSync(out, { recursive: true, force: true });
    }
  }
});

test("both hosts state who Suede is: canon company and founder facts, official sites, and a same-host breadcrumb", async () => {
  const { rehomeWebsite, ORG_FACTS } = await import("../scripts/build-directory-site.mjs");
  const ld = (data) => `<script type="application/ld+json">\n${JSON.stringify(data)}\n</script>`;
  const parse = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const org = { "@type": "Organization", "@id": "https://suedeai.ai/#organization", name: "Suede", url: "https://suedeai.ai", sameAs: ["https://suedeai.org"] };
  const person = { "@type": "Person", "@id": "https://suedeai.ai/founder#person", name: "Jason Colapietro", sameAs: ["https://jasoncolapietro.com"] };
  const crumbs = { "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: `${OLD}/` },
    { "@type": "ListItem", position: 2, name: "Directory", item: `${NEW}/` },
  ] };
  const [page] = parse(rehomeWebsite(ld({ "@context": "https://schema.org", "@graph": [org, person, crumbs, { "@type": "Organization", "@id": org["@id"], name: "Suede" }] })));
  const [o, p, b, ref] = page["@graph"];
  assert.equal(o.disambiguatingDescription, "Suede's official sites are suedeai.ai, suedeai.agency, suedeai.org and their subdomains. It was founded in 2024 by Jason Colapietro.");
  assert.equal(o.foundingDate, "2024");
  assert.match(o.description, /AI engineering and digital marketing company/);
  assert.deepEqual(p.alternateName, ["Johnny Suede", "Jay Colapietro"]);
  assert.deepEqual(p.worksFor, { "@id": org["@id"] });
  assert.deepEqual(b.itemListElement, [{ "@type": "ListItem", position: 1, name: "Directory", item: `${NEW}/` }], "the directory trail stays on its own host");
  assert.deepEqual(ref, { "@type": "Organization", "@id": org["@id"], name: "Suede" }, "a bare @id reference stays a reference");
  // A fact a page already states is kept.
  const [kept] = parse(rehomeWebsite(ld({ ...org, foundingDate: "2025" })));
  assert.equal(kept.foundingDate, "2025");

  const pageUrl = `${OLD}/index.html`;
  const html = `<link rel="canonical" href="${OLD}/">\n${ld({ "@context": "https://schema.org", "@graph": [org, person] })}\n</head>`;
  const [skills] = parse(enrichStructuredData(html, pageUrl, new Map()));
  assert.equal(skills["@graph"][0].disambiguatingDescription, ORG_FACTS.disambiguatingDescription);
  assert.deepEqual(skills["@graph"][1].alternateName, ["Johnny Suede", "Jay Colapietro"]);

  const official = ORG_FACTS.disambiguatingDescription;
  const pack = fs.readFileSync(new URL("../docs/llms.txt", import.meta.url), "utf8");
  assert.ok(pack.includes(official), "skills.suedeai.ai/llms.txt names Suede's official sites");
  const founderRecord = pack.slice(pack.indexOf("## Founder record and coverage"));
  assert.ok(!founderRecord.includes(`${OLD}/skills/`), "skill links belong in the skill sections, not the founder record");
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "entity-directory-"));
  try {
    buildDirectory(out);
    const guide = fs.readFileSync(path.join(out, "llms.txt"), "utf8");
    assert.ok(guide.includes(official), "suedeai.directory/llms.txt names Suede's official sites");
    assert.ok(guide.includes("https://suedeai.ai/blog/suede-ap2-implementer-agentic-commerce"));
    const home = parse(fs.readFileSync(path.join(out, "index.html"), "utf8"));
    const trail = home.flatMap((d) => d["@graph"] || [d]).find((n) => n["@type"] === "BreadcrumbList");
    assert.ok(trail.itemListElement.every((it) => !it.item || it.item.startsWith(`${NEW}/`)), "the directory home trail names no other host");
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});

// The visit counter runs in a stand-in browser. No request leaves the test.
function runVisitCount({ hostname = "skills.suedeai.ai", nav = {}, copyFails = false, referrer = "" } = {}) {
  const loaded = [], written = [];
  let referrerAtLoad;
  const clipboard = { writeText: text => { written.push(text); return copyFails ? Promise.reject(new Error("denied")) : Promise.resolve(); } };
  const context = vm.createContext({
    URL, URLSearchParams, location: { hostname }, navigator: { clipboard, ...nav },
    document: { referrer, createElement: () => ({}), head: { appendChild: el => { loaded.push(el.src); referrerAtLoad = context.document.referrer; } } },
  });
  context.window = context;
  vm.runInContext(fs.readFileSync(VISIT_SCRIPT, "utf8"), context);
  const queue = () => [...(context.vaq || [])].map(args => [...args]);
  return { clipboard, loaded, written, referrerAtLoad, events: () => queue().filter(([type]) => type === "event").map(([, data]) => JSON.parse(JSON.stringify(data))),
    beforeSend: event => queue().find(([type]) => type === "beforeSend")[1](event), counting: () => "va" in context };
}

test("visit counting stays off outside the live site and for visitors who opt out", async () => {
  assert.deepEqual(runVisitCount().loaded, ["/_vercel/insights/script.js"]);
  for (const off of [{ hostname: "localhost" }, { hostname: "suedeai.directory" }, { hostname: "suedeai-skills-git-x.vercel.app" },
    { nav: { doNotTrack: "1" } }, { nav: { globalPrivacyControl: true } }]) {
    const page = runVisitCount(off);
    await page.clipboard.writeText("/plugin install suede-skills@suede");
    assert.deepEqual([page.loaded, page.counting(), page.written.length], [[], false, 1], JSON.stringify(off));
  }
});

test("a visit keeps plain campaign tags only, and an event keeps the path only", () => {
  const { beforeSend } = runVisitCount();
  const page = "https://skills.suedeai.ai/plugins.html";
  const tags = "?utm_source=news.letter&utm_medium=email&utm_campaign=jan-2027&utm_term=ci_gate&utm_content=v2";
  assert.equal(beforeSend({ type: "pageview", url: `${page}${tags}&email=a%40b.c&token=1#codex` }).url, page + tags);
  assert.equal(beforeSend({ type: "event", url: page + tags }).url, page);
  for (const value of ["jane%40example.com", "jane@example.com", "jane%2540example.com", "Jane+Doe", "Jane%20Doe", "x".repeat(65)]) {
    assert.equal(beforeSend({ type: "pageview", url: `${page}?utm_source=x&utm_content=${value}` }).url, `${page}?utm_source=x`, value);
  }
  assert.equal(beforeSend({ type: "pageview", url: `${page}?utm_email=jane&utm_id=7` }).url, page, "only the five standard tags");
});

test("a page path that holds an email address is not counted", () => {
  const { beforeSend } = runVisitCount();
  for (const type of ["pageview", "event"]) for (const name of ["jane@example.com", "jane%40example.com", "jane%2540example.com"]) {
    assert.equal(beforeSend({ type, url: `https://skills.suedeai.ai/u/${name}` }), null, `${type} ${name}`);
  }
});

test("Vercel's script finds the referring site, never the page there or its query", () => {
  for (const [referrer, sent] of [["https://ref.example/account?email=jane@example.com#x", "https://ref.example/"],
    ["android-app://com.example.reader/open?q=jane", "android-app://com.example.reader/"], ["", ""]]) {
    assert.equal(runVisitCount({ referrer }).referrerAtLoad, sent, referrer);
  }
});

test("copying an install command records the pack name and nothing else", async () => {
  const page = runVisitCount();
  const { installCommands } = await import("../scripts/lib/pack-ship.mjs");
  const plugins = JSON.parse(fs.readFileSync(new URL("../.claude-plugin/marketplace.json", import.meta.url), "utf8")).plugins.map(p => p.name);
  const counted = [
    ...Object.values(installCommands).map(text => [text, "suede-skills"]),
    ...plugins.flatMap(name => [[`/plugin install ${name}@suede`, name], [`claude plugin install ${name}@suede`, name]]),
    ["npx skills add JasonColapietro/suede-creator-skills --all", "suede-skills"],
    ["pipx install suede-creator-skills\nsuede-skills install", "suede-skills"],
    ["git clone https://github.com/JasonColapietro/suede-creator-skills.git && bash suede-creator-skills/install.sh", "suede-skills"],
  ];
  const ignored = ["my private text", "/plugin marketplace add JasonColapietro/suede-creator-skills", "claude plugin install other@market",
    "npx skills add JasonColapietro/suede-creator-skills --skill suede-ads", "Use suede-code to review my staged diff"];
  for (const text of [...counted.map(([text]) => text), ...ignored]) await page.clipboard.writeText(text);
  assert.deepEqual(page.events(), counted.map(([, pack]) => ({ name: "install_command_copied", data: { pack } })));
  assert.equal(page.written.length, counted.length + ignored.length, "every copy still happens");

  const denied = runVisitCount({ copyFails: true });
  await assert.rejects(denied.clipboard.writeText(counted[0][0]), /denied/);
  assert.deepEqual(denied.events(), [], "a failed copy is not counted");
});

test("the privacy note sits in the footer, once, and a page with nowhere to put it fails", () => {
  const page = "<html><head></head><body><main><p>x</p></main><footer><p>y</p></footer></body></html>";
  const once = withVisitCount(page);
  assert.ok(once.indexOf("<p data-visit-note") > once.indexOf("<footer>") && once.indexOf("<p data-visit-note") < once.indexOf("</footer>"));
  assert.equal(withVisitCount(once), once);
  assert.throws(() => withVisitCount("<html><head></head><body><p>x</p></body></html>"), /privacy note/);
});

// Email sign-up: the shared Suede script served from each site's own origin,
// the card on every page, inline forms on content pages, and the existing free
// downloads as lead magnets.
const readOut = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf8");
const tmpDir = name => fs.mkdtempSync(path.join(os.tmpdir(), name));
const CARD = '<script src="/email-signup.js" defer';

function htmlFiles(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return htmlFiles(p, base);
    return e.name.endsWith(".html") ? [path.relative(base, p).split(path.sep).join("/")] : [];
  });
}

test("the card tag names the site, the brand and the privacy policy, and is added once", () => {
  for (const site of ["suedeai.directory", "skills.suedeai.ai"]) {
    const tag = signupTag(site);
    assert.match(tag, new RegExp(`data-site="${site.replace(/\./g, "\\.")}"`));
    assert.match(tag, /data-name="Suede Skills/);
    assert.match(tag, /data-privacy="https:\/\/suedeai\.ai\/privacy"/);
    assert.doesNotMatch(tag, /Suede AI/);
  }
  const page = "<html><head><title>x</title></head><body><main><p>x</p></main></body></html>";
  const once = addCard(page, "suedeai.directory");
  assert.equal(once.split(CARD).length, 2);
  assert.equal(addCard(once, "suedeai.directory"), once);
  assert.equal(addCard('<meta http-equiv="refresh" content="0; url=/"></head><body>', "suedeai.directory").includes(CARD), false);
  const inline = addInline(page, { source: "home" });
  assert.ok(inline.indexOf("data-email-signup-inline") < inline.indexOf("</main>"));
  assert.equal(addInline(inline, { source: "home" }), inline);
  assert.match(inlineForm({ source: "x", rewardUrl: "/a.pdf", rewardLabel: "A" }), /data-reward-url="\/a\.pdf" data-reward-label="A"/);
});

test("the directory build ships the script byte for byte and puts the card on every page", () => {
  const out = tmpDir("dir-signup-");
  buildDirectory(out);
  assert.deepEqual(fs.readFileSync(path.join(out, "email-signup.js")), fs.readFileSync(SIGNUP_SCRIPT));
  const missing = htmlFiles(out).filter(rel => {
    const html = readOut(out, rel);
    if (/http-equiv="refresh"/i.test(html) || !/<body\b/i.test(html) || rel.startsWith("assets/")) return false;
    return html.split(CARD).length !== 2;
  });
  assert.deepEqual(missing, []);
  assert.match(readOut(out, "index.html"), /data-email-signup-inline data-source="home"/);
  assert.match(readOut(out, "rising/index.html"), /data-email-signup-inline data-source="rising"/);
  assert.match(readOut(out, "resend/resend-skills/react-email/index.html"), /data-email-signup-inline data-source="skill-detail"/);
  assert.match(readOut(out, "developer-tools/index.html"), /data-email-signup-inline data-source="listing"/);
  const state = readOut(out, "state-of-agent-skills/index.html");
  assert.match(state, /data-reward-url="\/state-of-agent-skills\/grades\.csv"/);
  assert.ok(fs.existsSync(path.join(out, "state-of-agent-skills/grades.csv")));
  assert.ok(state.indexOf("data-email-signup-inline") < state.indexOf('href="grades.csv" download'), "form sits above the existing download");
  // Visit counting belongs to skills.suedeai.ai. The directory has its own.
  assert.ok(!fs.existsSync(path.join(out, "visit-count.js")));
  assert.deepEqual(htmlFiles(out).filter(rel => /visit-count|_vercel\/insights/.test(readOut(out, rel))), []);
  // Listing owners' sign-in pages keep the card away and get no inline form.
  assert.match(readOut(out, "maker/index.html"), /data-skip="[^"]*\/maker\/\*"/);
  assert.doesNotMatch(readOut(out, "maker/index.html"), /data-email-signup-inline/);
});

test("the skills build puts the card on every page and gives the S-Tier PDF to book readers", () => {
  const out = tmpDir("skills-signup-");
  buildSkills(out);
  assert.deepEqual(fs.readFileSync(path.join(out, "email-signup.js")), fs.readFileSync(SIGNUP_SCRIPT));
  const missing = htmlFiles(out).filter(rel => {
    const html = readOut(out, rel);
    if (/http-equiv="refresh"/i.test(html) || !/<body\b/i.test(html) || rel.startsWith("assets/")) return false;
    return html.split(CARD).length !== 2;
  });
  assert.deepEqual(missing, []);
  // Every reader page counts the visit once and says so on the page.
  assert.deepEqual(fs.readFileSync(path.join(out, "visit-count.js")), fs.readFileSync(VISIT_SCRIPT));
  assert.deepEqual(htmlFiles(out).filter(rel => {
    const html = readOut(out, rel);
    const reader = !/http-equiv="refresh"/i.test(html) && /<body\b/i.test(html) && !rel.startsWith("assets/");
    const count = part => html.split(part).length - 1;
    return count('<script src="/visit-count.js" defer></script>') !== Number(reader) || count("<p data-visit-note") !== Number(reader);
  }), []);
  assert.match(readOut(out, "index.html"), /data-email-signup-inline data-source="home"/);
  // The lower copy button says where its commands go.
  const band = readOut(out, "index.html").match(/<section id="ship-band"[\s\S]*?<\/section>/)[0];
  assert.match(band.replace(/<[^>]*>/g, " "), /\bterminal\b/);
  assert.match(readOut(out, "open-geo/index.html"), /data-email-signup-inline data-source="open-geo"/);
  assert.match(readOut(out, "skills/suede-seo-audit.html"), /data-email-signup-inline data-source="skill-page"/);
  assert.match(readOut(out, "blog/why-breadth-is-free.html"), /data-email-signup-inline data-source="article-end"/);
  const book = readOut(out, "book/index.html");
  assert.match(book, /data-source="free-book"[^>]*data-reward-url="\/book\/s-tier\.pdf"/);
  assert.ok(book.indexOf("data-email-signup-inline") < book.indexOf('href="s-tier.pdf" download'), "form sits above the existing download");
  assert.match(readOut(out, "book/the-rules.html"), /data-source="free-chapter"[^>]*data-reward-url="\/book\/s-tier\.pdf"/);
  assert.ok(fs.existsSync(path.join(out, "book/s-tier.pdf")));
});

// skills.suedeai.ai on Vercel: the pack site without /directory/, linking to suedeai.directory.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildSkills, toDirectoryHost, skillsText } from "../scripts/build-vercel.mjs";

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

#!/usr/bin/env node
// Renders docs/bench/index.html, the SEO Skill Bench leaderboard, from the
// published directory dataset:
//
//   directory/skills.json    quality score (0-99), grade, checks, license
//   directory/installs.json  skills.sh install snapshot
//
// The bench ranks every listed skill in the directory's SEO and AI-search
// category whose name or description names an SEO, AEO or AI-search job.
// Suede's own skills appear in their own table and are never ranked, the same
// rule the directory's Top 100 and task pages follow.
//
//   node scripts/build-bench.mjs          # write the page
//   node scripts/build-bench.mjs --check  # exit 1 if the page would change

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SEO_KEYWORDS } from "./lib/seo-keywords.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "https://skills.suedeai.ai/";
const PAGE_URL = `${BASE}bench/`;
const DIRECTORY = "https://suedeai.directory/";
const REPO = "https://github.com/JasonColapietro/suede-creator-skills";
const REQUEST = `${REPO}/issues/new?template=directory-listing.yml`;
const OUT = path.join(repoRoot, "docs", "bench", "index.html");
const RANKED = 50;

const read = (rel) => JSON.parse(fs.readFileSync(path.join(repoRoot, rel), "utf8"));
const catalog = read("directory/skills.json");
const installs = read("directory/installs.json");

export const SEO_JOB =
  /\b(seo|aeo|search engine optimi[sz]ation|ai search|serps?|keyword research|backlinks?|llms\.txt|generative engine optimi[sz]ation|answer engine optimi[sz]ation|google search console|search rankings?|ai overviews?|schema markup|structured data|local search|technical audit)\b/i;
export const BENCH_CATEGORY = "marketing-seo";

const isSuede = (r) => r.repo.toLowerCase().startsWith("jasoncolapietro/");
export function benchPool(skills) {
  return skills.filter(
    (r) => r.category === BENCH_CATEGORY && SEO_JOB.test(`${r.name.replace(/-/g, " ")} ${r.description || ""}`)
  );
}

const installsOf = (r) => installs.skills[`${r.repo}/${r.name}`.toLowerCase()]?.installs ?? null;
const order = (a, b) =>
  b.score - a.score || (installsOf(b) ?? -1) - (installsOf(a) ?? -1) || a.name.localeCompare(b.name) || a.repo.localeCompare(b.repo);

const pool = benchPool(catalog.skills);
const ranked = pool.filter((r) => !isSuede(r)).sort(order);
const suede = pool.filter(isSuede).sort(order);
const top = ranked.slice(0, RANKED);
const publishers = new Set(ranked.map((r) => r.repo.toLowerCase())).size;

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fmt = (n) => (n == null ? "&ndash;" : n.toLocaleString("en-US"));
const longDate = (d) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

function skillHref(r) {
  const rel = `${r.repo.toLowerCase()}/${r.slug}/index.html`;
  if (fs.existsSync(path.join(repoRoot, "docs", "directory", rel))) return `${DIRECTORY}${r.repo.toLowerCase()}/${r.slug}/`;
  const dir = r.dir && r.dir !== "." ? `/tree/HEAD/${r.dir}` : "";
  return `https://github.com/${r.repo}${dir}`;
}

function row(r, rank) {
  const first = rank == null ? "" : `            <td class="bench-rank">${rank}</td>\n`;
  return [
    "          <tr>",
    `${first}            <th scope="row"><a href="${esc(skillHref(r))}" rel="noopener">${esc(r.name)}</a><span class="bench-desc">${esc((r.description || "").slice(0, 110))}${(r.description || "").length > 110 ? "&hellip;" : ""}</span></th>`,
    `            <td><a href="https://github.com/${esc(r.repo)}" rel="noopener">${esc(r.repo)}</a></td>`,
    `            <td class="bench-num">${r.score}</td>`,
    `            <td class="bench-num">${esc(r.grade)}</td>`,
    `            <td class="bench-num">${fmt(installsOf(r))}</td>`,
    `            <td>${esc(r.license || "None found")}</td>`,
    "          </tr>",
  ].join("\n");
}

const head = (withRank) =>
  [
    "          <tr>",
    withRank ? '            <th scope="col">#</th>' : "",
    '            <th scope="col">Skill</th>',
    '            <th scope="col">Publisher</th>',
    '            <th scope="col" class="bench-num">Score</th>',
    '            <th scope="col" class="bench-num">Grade</th>',
    '            <th scope="col" class="bench-num">Installs</th>',
    '            <th scope="col">License</th>',
    "          </tr>",
  ]
    .filter(Boolean)
    .join("\n");

const TITLE = "SEO Skill Bench: the open leaderboard of SEO agent skills";
const DESCRIPTION = `SEO Skill Bench ranks ${ranked.length} published SEO, AEO and AI search agent skills from ${publishers} publishers by quality score, with skills.sh installs.`;

export function renderPage() {
  const snapshot = catalog.generated;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${PAGE_URL}#page`,
    name: TITLE,
    description: DESCRIPTION,
    url: PAGE_URL,
    dateModified: installs.fetched,
    isPartOf: { "@id": `${BASE}#website` },
    author: { "@type": "Person", "@id": "https://suedeai.ai/founder#person", name: "Jason Colapietro" },
    mainEntity: {
      "@type": "ItemList",
      name: "SEO Skill Bench leaderboard",
      numberOfItems: top.length,
      itemListElement: top.map((r, i) => ({ "@type": "ListItem", position: i + 1, name: r.name, url: skillHref(r) })),
    },
  };
  const jsonLdText = JSON.stringify(jsonLd, null, 2).split("\n").map((l) => `      ${l}`).join("\n");
  const keywords = esc(SEO_KEYWORDS["bench/index.html"].join(", "));

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${esc(TITLE)}</title>
    <meta name="description" content="${esc(DESCRIPTION)}">
    <meta name="keywords" content="${keywords}">
    <meta name="author" content="Jason Colapietro">
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
    <link rel="canonical" href="${PAGE_URL}">
    <link rel="icon" href="../assets/favicon-64.png" type="image/png">
    <meta property="og:type" content="website">
    <meta property="og:title" content="SEO Skill Bench">
    <meta property="og:description" content="${esc(DESCRIPTION)}">
    <meta property="og:url" content="${PAGE_URL}">
    <meta property="og:image" content="https://skills.suedeai.ai/assets/og-image-v2.png">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="SEO Skill Bench">
    <meta name="twitter:description" content="${esc(DESCRIPTION)}">
    <meta name="twitter:image" content="https://skills.suedeai.ai/assets/og-image-v2.png">
    <script type="application/ld+json">
${jsonLdText}
    </script>
    <link rel="preload" href="../assets/fonts/fraunces-var.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="../assets/site.css">
    <link rel="stylesheet" href="../assets/prose.css">
    <style>
      .bench-wrap { overflow-x: auto; margin: 1.5rem 0 2.5rem; width: min(1120px, calc(100vw - 32px)); position: relative; left: 50%; transform: translateX(-50%); }
      .bench { width: 100%; border-collapse: collapse; font-size: 0.92rem; }
      .bench th, .bench td { text-align: left; vertical-align: top; padding: 0.55rem 0.6rem; border-bottom: 1px solid rgba(127,127,127,0.25); }
      .bench thead th { font-weight: 600; white-space: nowrap; }
      .bench tbody th { font-weight: 600; min-width: 14rem; }
      .bench-desc { display: block; font-weight: 400; opacity: 0.75; font-size: 0.85rem; margin-top: 0.2rem; }
      .bench-num, .bench-rank { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
    </style>
</head>
  <body>
<a class="skip-link" href="#main">Skip to content</a>

    <header class="nav">
      <nav class="nav-inner" aria-label="Main navigation">
        <a href="../" class="nav-logo" aria-label="Suede Skills home">
          <img src="../assets/suede-ai-logo-transparent.webp" alt="Suede" width="28" height="28" onerror="this.style.display='none'">
          <span class="nav-logo-wordmark">Suede <span>Creator Skills</span></span>
        </a>
        <details class="nav-disclosure" open>
      <summary class="nav-hamburger" aria-label="Open navigation menu">
        <span></span>
        <span></span>
        <span></span>
      </summary>
      <div class="nav-links">
          <a href="../">Home</a>
          <a href="../skills/">Skills</a>
          <a href="../guide.html">Guide</a>
          <a href="../book/">Book</a>
          <a href="../blog/">Blog</a>
          <a href="../copy.html">Copy Bank</a>
      <a href="../cracked.html" class="nav-cracked">Cracked Devs</a>
          <a href="../plugins.html" class="nav-cta">Install</a>
        </div>
    </details>
      </nav>
    </header>
    <main id="main" tabindex="-1" class="shell">
      <p class="eyebrow">SEO Skill Bench &middot; Updated ${esc(longDate(installs.fetched))}</p>
      <h1>SEO Skill Bench</h1>
      <p class="post-meta">${ranked.length} SEO, AEO and AI search skills from ${publishers} publishers, ranked.</p>

      <p class="lead">SEO Skill Bench is the open leaderboard of published SEO agent skills for Claude Code, Codex and every agent that reads SKILL.md. Each skill is scored on the same published 0&ndash;99 rubric as the <a href="${DIRECTORY}">Suede Directory</a>, so you can pick an SEO skill on evidence and check every number yourself.</p>

      <section id="leaderboard" aria-labelledby="leaderboard-heading">
        <h2 id="leaderboard-heading">Leaderboard: top ${top.length}</h2>
        <p>Ranked by quality score, then by skills.sh installs. Installs are the skills.sh snapshot of ${esc(longDate(installs.fetched))}.</p>
        <div class="bench-wrap">
        <table class="bench">
          <thead>
${head(true)}
          </thead>
          <tbody>
${top.map((r, i) => row(r, i + 1)).join("\n")}
          </tbody>
        </table>
        </div>
      </section>

      <section id="suede" aria-labelledby="suede-heading">
        <h2 id="suede-heading">Suede SEO Skills on the same rubric</h2>
        <p>Suede publishes the bench, so its own skills are scored on the same rubric and shown here, outside the ranking.</p>
        <div class="bench-wrap">
        <table class="bench">
          <thead>
${head(false)}
          </thead>
          <tbody>
${suede.map((r) => row(r, null)).join("\n")}
          </tbody>
        </table>
        </div>
      </section>

      <section id="method" aria-labelledby="method-heading">
        <h2 id="method-heading">How the bench scores</h2>
        <ul>
          <li><strong>Pool.</strong> Every skill listed in the directory's SEO category whose name or description names an SEO, AEO or AI search job: audits, keyword and SERP research, schema and structured data, backlinks, llms.txt and AI search visibility.</li>
          <li><strong>Score.</strong> The directory's 0&ndash;99 quality score from the ${esc(longDate(snapshot))} catalog snapshot, computed only from published fields: the SKILL.md checks, license, repository freshness and independent curated-list citations. The <a href="${DIRECTORY}methodology/">full method</a> is public, and every skill page links its report.</li>
          <li><strong>Installs.</strong> Counts published by <a href="https://skills.sh/" rel="noopener">skills.sh</a> for installs made with <code>npx skills add</code>.</li>
          <li><strong>Refresh.</strong> The page is generated from the directory dataset, so it updates with every catalog refresh.</li>
        </ul>
      </section>

      <section id="submit" aria-labelledby="submit-heading">
        <h2 id="submit-heading">Put your SEO skill on the bench</h2>
        <p>Publish your skill in a public GitHub repository with a license, then file a <a href="${REQUEST}" rel="noopener">directory listing request</a>. Accepted SEO skills join the bench on the next refresh.</p>
      </section>

      <div class="divider"></div>

      <p><a class="button" href="../plugins.html">Install Suede Skills</a> <a class="button secondary" href="${DIRECTORY}">Browse the directory</a></p>
    </main>
    <footer>
      <div class="footer-shell">
        <div class="footer-inner">
          <div class="footer-brand">
            <img src="../assets/suede-ai-logo-transparent.webp" alt="Suede" onerror="this.style.display='none'">
            <span>Built by <strong>Jason Colapietro</strong> / Suede</span>
          </div>
          <div class="footer-links">
            <a href="https://x.com/johnnysuede" target="_blank" rel="noopener">@johnnysuede</a>
            <span class="footer-divider" aria-hidden="true">|</span>
            <a href="https://suedeai.ai" target="_blank" rel="noopener">suedeai.ai</a>
            <span class="footer-divider" aria-hidden="true">|</span>
            <a href="${REPO}" target="_blank" rel="noopener">★ Star Suede Skills on GitHub</a>
          </div>
        </div>
      </div>
    </footer>
  <script>
  (function () {
    var box = document.querySelector('.nav-disclosure');
    if (!box) return;
    var summary = box.querySelector('summary');
    var mq = window.matchMedia('(max-width: 768px)');
    function collapseForViewport() { box.open = !mq.matches; }
    function syncLabel() {
      if (summary) summary.setAttribute('aria-label', box.open ? 'Close navigation menu' : 'Open navigation menu');
    }
    collapseForViewport();
    syncLabel();
    box.addEventListener('toggle', syncLabel);
    if (mq.addEventListener) mq.addEventListener('change', collapseForViewport);
    else if (mq.addListener) mq.addListener(collapseForViewport);
  })();
</script>
</body>
</html>
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const html = renderPage();
  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : null;
  if (process.argv.includes("--check")) {
    if (current !== html) {
      console.error("docs/bench/index.html is out of date. Run: node scripts/build-bench.mjs");
      process.exit(1);
    }
    console.log(`docs/bench/index.html is current (${ranked.length} ranked, ${suede.length} Suede reference skills).`);
  } else {
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, html);
    console.log(`Wrote docs/bench/index.html: ${ranked.length} ranked skills from ${publishers} publishers, ${suede.length} Suede reference skills.`);
  }
}

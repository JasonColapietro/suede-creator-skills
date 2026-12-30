#!/usr/bin/env node
// Renders book/*.md into docs/book/ as static HTML in the site's design
// language. Source of truth is the Markdown: never hand-edit docs/book/*.html,
// edit the chapter and re-run this script.
//
// The page manifest and Markdown renderer live in scripts/lib/book.mjs so the
// PDF build renders the same chapters from the same model.
//
// Usage:
//   node scripts/build-book-site.mjs          # write docs/book/
//   node scripts/build-book-site.mjs --check  # exit 1 if any page would change

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
  BASE,
  REPO,
  PUBLISHED,
  SKILL_COUNT,
  PAGES,
  PARTS,
  loadSources,
  renderMarkdown,
  repoRoot,
} from "./lib/book.mjs";
import { SEO_KEYWORDS } from "./lib/seo-keywords.mjs";

const outDir = path.join(repoRoot, "docs", "book");

// A chapter's dateModified is decided at write time, not render time: it is
// the date its rendered content last changed. Every chapter used to carry
// PUBLISHED as dateModified, so the skill index and the chapters that quote
// skill descriptions kept claiming 2026-08-10 through every release that
// changed them (record-audit.py in suede-seo, 2026-09-11). The rule: when
// the page renders identically to the committed page apart from this one
// field, the committed date stands; when its content changed, the date is
// today. --check therefore passes on a clean tree and fails, as it should,
// when a chapter needs regenerating. BOOK_DATES_FROM_GIT=1 seeds the dates
// once from each page's last commit, for the migration off the constant.
const DATE_MODIFIED_PLACEHOLDER = "__DATE_MODIFIED__";
const DATE_MODIFIED_RE = /"dateModified":\s*"([^"]*)"/;
const undated = (html) => html.replace(DATE_MODIFIED_RE, '"dateModified": ""');

function localToday() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function lastCommitDate(file) {
  const rel = path.relative(repoRoot, file);
  const log = spawnSync("git", ["-C", repoRoot, "log", "-1", "--format=%cs", "--", rel], { encoding: "utf8" });
  const date = (log.stdout || "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : localToday();
}

function dateModifiedFor(file, html, existing) {
  if (!DATE_MODIFIED_RE.test(html)) return null;
  if (process.env.BOOK_DATES_FROM_GIT) return lastCommitDate(file);
  if (existing !== null && undated(existing) === undated(html)) {
    const m = existing.match(DATE_MODIFIED_RE);
    if (m && m[1]) return m[1];
  }
  return localToday();
}
const checkOnly = process.argv.includes("--check");

// ------------------------------------------------------------------ shell

// Styles are linked, not inlined. The book shares docs/assets/site.css and
// prose.css with the blog, and adds its own chapter chrome in book.css, so a
// reader moving between chapters downloads the CSS once instead of once per
// page. This used to copy the <style> block out of a blog post at build time,
// which meant every chapter carried its own 12KB duplicate and the generator
// broke if that one post was ever restyled.
const STYLESHEETS = ["assets/site.css", "assets/prose.css", "assets/book.css"];

// Every book page must have an entry in scripts/lib/seo-keywords.mjs; a
// chapter added without one fails the build instead of shipping untagged.
function bookKeywords(file) {
  const list = SEO_KEYWORDS[`book/${file}`];
  if (!list || list.length === 0) {
    throw new Error(`scripts/lib/seo-keywords.mjs has no keywords for book/${file}`);
  }
  return list;
}

// Short summaries for search and sharing. Keep the chapter introductions in the text.
const chapterSummaries = new Map([
  ["anatomy-of-a-skill", "A real SKILL.md taken apart: frontmatter, routing description, body, bundled references and scripts, and the advisory gates that never block you."],
  ["getting-found", "Distribution as engineering: the shift from ranking to being cited, nine audit lanes, an A-F visibility grade, and why a page must be quotable to be cited."],
  ["taste-judgment-and-stopping", "Which decisions are yours, why a bug fix that becomes a refactor is a judgment failure, and how to tell finished from merely different."],
  ["design-and-copy-are-engineering", "Use design tokens, contrast checks and copy reviews to catch problems that only appear when you read and use a finished page."],
  ["evidence-or-it-did-not-ship", "Learn to verify a software release through three failures involving incomplete test logs, unreadable pages and a test file in production."],
  ["the-s-tier-ladder", "Compare five tiers of AI-assisted work. Use your own session history to see how you verify results, spot recurring mistakes and improve."],
]);

// <title> stays within 60 characters: full brand suffix, else short, else none.
function chapterTitle(page) {
  const base = `${page.label}. ${page.title}`;
  for (const suffix of [" | S-Tier, the builder's book", " | S-Tier", ""]) {
    if ((base + suffix).length <= 60) return base + suffix;
  }
  return base;
}

function shell({ title, description, keywords, canonical, jsonLd, body, depth }) {
  const up = depth === 0 ? "../" : "../";
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title}</title>
    <meta name="description" content="${description}">
    <meta name="keywords" content="${keywords.join(", ")}">
    <meta name="author" content="Jason Colapietro">
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
    <link rel="canonical" href="${canonical}">
    <link rel="icon" href="${up}assets/favicon-64.png" type="image/png">
    <link rel="preload" href="${up}assets/fonts/fraunces-var.woff2" as="font" type="font/woff2" crossorigin>
${STYLESHEETS.map((href) => `    <link rel="stylesheet" href="${up}${href}">`).join("\n")}
    <meta property="og:type" content="article">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${canonical}">
    <meta property="og:image" content="${BASE}/assets/og-image-v2.png">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${description}">
    <meta name="twitter:image" content="${BASE}/assets/og-image-v2.png">
    <script type="application/ld+json">
${JSON.stringify(jsonLd, null, 2)}
    </script>
  </head>
  <body>
<a class="skip-link" href="#main">Skip to content</a>

    <header class="nav">
      <nav class="nav-inner" aria-label="Main navigation">
        <a href="${up}" class="nav-logo" aria-label="Suede Skills home">
          <img src="${up}assets/suede-ai-logo-transparent.webp" alt="Suede" width="28" height="28" onerror="this.style.display='none'">
          <span class="nav-logo-wordmark">Suede <span>Creator Skills</span></span>
        </a>
        <details class="nav-disclosure" open>
          <summary class="nav-hamburger" aria-label="Open navigation menu">
            <span></span>
            <span></span>
            <span></span>
          </summary>
          <div class="nav-links">
          <a href="${up}">Home</a>
          <a href="${up}skills/">Skills</a>
          <a href="${up}directory/">Directory</a>
          <a href="${up}guide.html">Guide</a>
          <a href="./" aria-current="page">Book</a>
          <a href="${up}blog/">Blog</a>
          <a href="${up}copy.html">Copy Bank</a>
          <a href="${up}cracked.html" class="nav-cracked">Cracked Devs</a>
          <a href="${up}plugins.html" class="nav-cta">Install</a>
          </div>
        </details>
      </nav>
    </header>
    <main id="main" tabindex="-1" class="shell">
${body}
    </main>
    <section class="ship-strip" aria-label="Install the pack">
      <div class="ship-strip-shell">
        <p class="ship-strip-head">Proof is part of the release.</p>
        <p class="ship-strip-sub">First install takes two commands. After the marketplace is added, install is one. Every skill is plain Markdown.</p>
        <div class="ship-strip-row">
          <code><span class="prompt">$</span> /plugin marketplace add JasonColapietro/suede-creator-skills &rarr; /plugin install suede-skills@suede</code>
          <a href="${up}plugins.html">All install paths</a>
        </div>
      </div>
    </section>
    <footer>
      <div class="footer-shell">
        <p class="footer-note">Suede Skills is a ${SKILL_COUNT}-skill, open-source pack for Claude Code and OpenAI Codex: outcome-bound orchestration, code review with an A-F ship grade, AI evals, design and copy, SEO/AEO/AI EO, iOS and Android app shipping, and a creator toolkit for music rights and release prep. Original work is MIT licensed; adapted components retain their upstream notices.</p>
        <div class="footer-inner">
          <div class="footer-brand">
            <img src="${up}assets/suede-ai-logo-transparent.webp" alt="Suede" width="24" height="24" onerror="this.style.display='none'">
            <span>Built by <strong>Jason Colapietro</strong> / Suede (Suede AI)</span>
          </div>
          <div class="footer-links">
            <a href="https://x.com/johnnysuede" target="_blank" rel="noopener">@johnnysuede</a>
            <span class="footer-divider" aria-hidden="true">|</span>
            <a href="https://suedeai.ai" target="_blank" rel="noopener">suedeai.ai</a>
            <span class="footer-divider" aria-hidden="true">|</span>
            <a href="${REPO}" target="_blank" rel="noopener">★ Star Suede Skills on GitHub</a>
            <span class="footer-divider" aria-hidden="true">|</span>
            <a href="https://suedeai.ai/privacy" target="_blank" rel="noopener">Privacy</a>
            <span class="footer-divider" aria-hidden="true">|</span>
            <a href="https://suedeai.ai/contact" target="_blank" rel="noopener">Contact</a>
            <span class="footer-divider" aria-hidden="true">|</span>
            <a href="https://suedeai.app/" target="_blank" rel="noopener">Suede Agent Studio</a>
            <span class="footer-divider" aria-hidden="true">|</span>
            <a href="https://suedeai.app/features#product-sites-find" target="_blank" rel="noopener">Find customers</a>
            <span class="footer-divider" aria-hidden="true">|</span>
            <a href="https://suedeai.app/features#product-sites-answer" target="_blank" rel="noopener">Answer and book</a>
            <span class="footer-divider" aria-hidden="true">|</span>
            <a href="https://suedeai.app/features#product-sites-sell" target="_blank" rel="noopener">Sell and get paid</a>
            <span class="footer-divider" aria-hidden="true">|</span>
            <a href="https://suedeai.app/features#product-sites-grow" target="_blank" rel="noopener">Market and grow</a>
            <span class="footer-divider" aria-hidden="true">|</span>
            <a href="https://workflows.suedeai.app/" target="_blank" rel="noopener">AI workflow builder</a>
            <span class="footer-divider" aria-hidden="true">|</span>
            <a href="https://companies.suedeai.app/" target="_blank" rel="noopener">AI companies</a>
          </div>
        </div>
      </div>
    <div class="trendshift-recognition" style="width:250px;max-width:100%;margin:24px auto;text-align:center"><p style="margin:0 0 8px;font-size:13px">Suede Skills on Trendshift</p><a href="https://trendshift.io/repositories/82031?utm_source=trendshift-badge&amp;utm_medium=badge&amp;utm_campaign=badge-trendshift-82031" target="_blank" rel="noopener noreferrer"><img src="https://trendshift.io/api/badge/trendshift/repositories/82031/daily?language=Python" alt="JasonColapietro%2Fsuede-creator-skills | Trendshift" width="250" height="55" loading="lazy" style="display:block;max-width:100%;height:auto"/></a></div>
</footer>
    <script>
      // Mobile nav disclosure. The markup ships <details open> so a no-JS
      // visit still reaches every link; this collapses it at mobile widths
      // only and keeps the summary label in sync with the state.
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
        box.querySelectorAll('.nav-links a').forEach(function (link) {
          link.addEventListener('click', function () { if (mq.matches) box.open = false; });
        });
      })();
    </script>
  </body>
</html>
`;
}

// ------------------------------------------------------------------ build

const written = new Map();
const sources = loadSources();

// The print edition is optional: the site builds without it, and the download
// link only appears once scripts/build-book-pdf.mjs has produced the file. The
// label carries the page count rather than the byte size, because Chrome does
// not write byte-identical PDFs and a size in the markup would make the site
// check fail after every harmless rebuild.
const pdfPath = path.join(outDir, "s-tier.pdf");
const pdfPages = fs.existsSync(pdfPath)
  ? (fs.readFileSync(pdfPath).toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length
  : 0;
const pdfButton = pdfPages
  ? ` <a class="button secondary" href="s-tier.pdf" download>Download the PDF (${pdfPages} pages)</a>`
  : "";
const totalWords = sources.reduce((sum, page) => sum + page.words, 0);

sources.forEach((page, index) => {
  const prev = sources[index - 1];
  const next = sources[index + 1];
  const part = page.part ? PARTS[page.part] : null;
  const eyebrow = part ? `${part.name} &middot; ${page.label}` : page.label;
  const canonical = `${BASE}/book/${page.slug}.html`;

  const pager = [];
  if (prev) pager.push(`<a class="prev" href="${prev.slug}.html"><span class="dir">Previous</span><span class="to">${prev.label}. ${prev.title}</span></a>`);
  if (next) pager.push(`<a class="next" href="${next.slug}.html"><span class="dir">Next</span><span class="to">${next.label}. ${next.title}</span></a>`);

  const body = `      <p class="eyebrow">${eyebrow}</p>
      <h1>${page.title}</h1>
      <p class="post-meta">${page.dek}</p>
      <div class="book-meta"><span>${page.words.toLocaleString()} words</span><span>${page.minutes} min read</span><span><a href="./">S-Tier: contents</a></span></div>

      ${renderMarkdown(page.md)}

      <nav class="pager" aria-label="Chapter navigation">
        ${pager.join("\n        ")}
      </nav>`;

  const keywords = bookKeywords(`${page.slug}.html`);
  const html = shell({
    title: chapterTitle(page),
    description: chapterSummaries.get(page.slug) || page.dek,
    keywords,
    canonical,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Chapter",
      "@id": `${canonical}#chapter`,
      name: `${page.label}. ${page.title}`,
      headline: page.title,
      description: chapterSummaries.get(page.slug) || page.dek,
      keywords: keywords.join(", "),
      url: canonical,
      position: index + 1,
      wordCount: page.words,
      datePublished: PUBLISHED,
      dateModified: DATE_MODIFIED_PLACEHOLDER,
      inLanguage: "en",
      isPartOf: { "@type": "Book", "@id": `${BASE}/book/#book`, name: "S-Tier: The Builder's Book Behind the Suede Skills" },
      author: { "@type": "Person", "@id": "https://suedeai.ai/founder#person", name: "Jason Colapietro" },
      publisher: {
        "alternateName": ["Suede AI","Suede Labs"],
        "parentOrganization": {"@type":"Organization","@id":"https://jcinvestmentgroup.ventures/#organization","name":"JC Investment Group LLC","url":"https://jcinvestmentgroup.ventures/"},
        "address": {"@type":"PostalAddress","addressLocality":"Jupiter","addressRegion":"FL","addressCountry":"US"},
        "hasMerchantReturnPolicy": {"@type":"MerchantReturnPolicy","@id":"https://suedeai.ai/terms#money-back-policy","name":"90-day money-back policy","returnPolicyCategory":"https://schema.org/MerchantReturnFiniteReturnWindow","merchantReturnDays":90,"returnFees":"https://schema.org/FreeReturn","refundType":"https://schema.org/FullRefund","merchantReturnLink":"https://suedeai.ai/terms#money-back-policy"},
 "@type": "Organization", "@id": "https://suedeai.ai/#organization", name: "Suede", url: "https://suedeai.ai" },
      mainEntityOfPage: canonical,
    },
    body,
    depth: 1,
  });

  written.set(path.join(outDir, `${page.slug}.html`), html);
});

// ------------------------------------------------------------- index page

const tocGroups = [];
let current = null;
for (const page of sources) {
  const key = page.part ?? (page.label === "Front matter" ? "front" : "appendix");
  if (!current || current.key !== key) {
    current = { key, pages: [] };
    tocGroups.push(current);
  }
  current.pages.push(page);
}

const groupHeading = (group) => {
  if (group.key === "front") return "";
  if (group.key === "appendix") {
    return `      <div class="part-head"><p class="part-name">Appendices</p><h2 id="appendices">Reference</h2></div>
      <p class="part-blurb">The pack indexed by intent, and every rule the book argues for on one page.</p>\n`;
  }
  const part = PARTS[group.key];
  return `      <div class="part-head"><p class="part-name">${part.name}</p><h2 id="part-${group.key}">${part.title}</h2></div>
      <p class="part-blurb">${part.blurb}</p>\n`;
};

// The front-matter card is rendered separately in the index body, so drop its
// group here rather than slicing the joined string later: group markup already
// contains blank lines, and a string split would cut in the wrong place.
const toc = tocGroups
  .filter((group) => group.key !== "front")
  .map(
    (group) =>
      `${groupHeading(group)}      <div class="toc">
${group.pages
  .map(
    (p) => `        <a class="toc-row" href="${p.slug}.html">
          <span class="toc-num">${p.label} &middot; ${p.minutes} min</span>
          <h3 class="toc-title">${p.title}</h3>
          <p class="toc-dek">${p.dek}</p>
        </a>`
  )
  .join("\n")}
      </div>`
  )
  .join("\n\n");

const indexDek =
  "A free book on how agent skills work and how to get good with them. Fourteen chapters, grounded in a public " + SKILL_COUNT + "-skill repo you can check line by line.";

const indexBody = `      <p class="eyebrow">Book &middot; August 10, 2026</p>
      <h1>S-Tier</h1>
      <p class="post-meta">The builder's book behind the Suede Skills. Free, open source, and written against the same anti-slop rules the pack enforces.</p>

      <p class="lead">Most advice about building with agents stops at prompting. This goes past it: what a skill is mechanically, and how to run several without them colliding. Then evidence, which decides whether any of it counts. The last question is whether the work still comes back verified when you are not in the room.</p>

      <div class="stat-row">
        <div class="stat"><b>${totalWords.toLocaleString()}</b><span>words</span></div>
        <div class="stat"><b>14</b><span>chapters</span></div>
        <div class="stat"><b>${SKILL_COUNT}</b><span>skills referenced</span></div>
        <div class="stat"><b>MIT</b><span>licensed</span></div>
      </div>

      <p>Every claim in it points at a file in the public repo, so you can check the ones you doubt. Checking claims is most of what the book argues for, so please do. You do not need the pack installed to read it.</p>

      <p><a class="button" href="the-competence-gap.html">Start reading: Chapter 1</a> <a class="button secondary" href="${REPO}/blob/main/book/BOOK.md" target="_blank" rel="noopener">Read it as one Markdown file</a>${pdfButton}</p>

      <div class="divider"></div>

      <h2 id="contents">Contents</h2>
      <div class="toc">
        <a class="toc-row" href="front-matter.html">
          <span class="toc-num">Front matter &middot; ${sources[0].minutes} min</span>
          <h3 class="toc-title">Why this book exists</h3>
          <p class="toc-dek">${sources[0].dek}</p>
        </a>
      </div>

${toc}

      <div class="divider"></div>

      <h2 id="about">About the prose</h2>
      <p>The pack ships <code>suede-deslop</code>, a context-aware skill that finds or removes generic filler, manufactured emphasis, false agency, formulaic contrast, and metronomic rhythm without flattening deliberate voice. Publishing a book that tripped every rule in it would have been a poor advertisement.</p>
      <p>The book's house style uses no em dashes. Quoted repo material keeps its own punctuation, because editing a quotation to fit a style rule is the kind of small dishonesty this pack exists to catch.</p>
      <p>Source lives in <a href="${REPO}/tree/main/book" target="_blank" rel="noopener">book/</a>. Skill counts written into the prose are guarded by the repo's validator, so a chapter that goes stale fails the same way a stale meta tag does.</p>`;

written.set(
  path.join(outDir, "index.html"),
  shell({
    title: "S-Tier: The Builder's Book Behind the Suede Skills",
    description: indexDek,
    keywords: bookKeywords("index.html"),
    canonical: `${BASE}/book/`,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Book",
      "@id": `${BASE}/book/#book`,
      name: "S-Tier: The Builder's Book Behind the Suede Skills",
      description: indexDek,
      keywords: bookKeywords("index.html").join(", "),
      url: `${BASE}/book/`,
      inLanguage: "en",
      bookFormat: "https://schema.org/EBook",
      isAccessibleForFree: true,
      license: "https://opensource.org/licenses/MIT",
      // Chapter files are sections, not paginated book pages. Match the PDF
      // offered to readers; omit the count when no print edition is built.
      ...(pdfPages ? { numberOfPages: pdfPages } : {}),
      datePublished: PUBLISHED,
      author: { "@type": "Person", "@id": "https://suedeai.ai/founder#person", name: "Jason Colapietro" },
      publisher: {
        "alternateName": ["Suede AI","Suede Labs"],
        "parentOrganization": {"@type":"Organization","@id":"https://jcinvestmentgroup.ventures/#organization","name":"JC Investment Group LLC","url":"https://jcinvestmentgroup.ventures/"},
        "address": {"@type":"PostalAddress","addressLocality":"Jupiter","addressRegion":"FL","addressCountry":"US"},
        "hasMerchantReturnPolicy": {"@type":"MerchantReturnPolicy","@id":"https://suedeai.ai/terms#money-back-policy","name":"90-day money-back policy","returnPolicyCategory":"https://schema.org/MerchantReturnFiniteReturnWindow","merchantReturnDays":90,"returnFees":"https://schema.org/FreeReturn","refundType":"https://schema.org/FullRefund","merchantReturnLink":"https://suedeai.ai/terms#money-back-policy"},
 "@type": "Organization", "@id": "https://suedeai.ai/#organization", name: "Suede", url: "https://suedeai.ai" },
      hasPart: sources.map((p, i) => ({
        "@type": "Chapter",
        "@id": `${BASE}/book/${p.slug}.html#chapter`,
        name: `${p.label}. ${p.title}`,
        url: `${BASE}/book/${p.slug}.html`,
        position: i + 1,
      })),
    },
    body: indexBody,
    depth: 0,
  })
);

// ------------------------------------------------------------------ write

fs.mkdirSync(outDir, { recursive: true });
let changed = 0;
for (const [file, rendered] of written) {
  const existing = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
  const date = dateModifiedFor(file, rendered, existing);
  const html = date ? rendered.replace(DATE_MODIFIED_RE, `"dateModified": "${date}"`) : rendered;
  if (existing === html) continue;
  changed += 1;
  if (!checkOnly) fs.writeFileSync(file, html);
}

if (checkOnly) {
  if (changed > 0) {
    console.error(`docs/book is stale — ${changed} page(s) would change. Run: node scripts/build-book-site.mjs`);
    process.exit(1);
  }
  console.log(`docs/book is current — ${written.size} pages, ${totalWords.toLocaleString()} words.`);
} else {
  console.log(`docs/book written — ${written.size} pages (${changed} changed), ${totalWords.toLocaleString()} words.`);
}

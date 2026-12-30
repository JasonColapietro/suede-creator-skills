#!/usr/bin/env node
// Fills docs/marketing.html, the page for the suede-marketing plugin, from
// mcp/catalog.json: the skill list by lane, the matching ItemList markup, the
// count in the title and descriptions, and each <span data-marketing-count>.
// The rest of the page is written by hand.
//
// Usage:
//   node scripts/build-marketing-page.mjs          # write docs/marketing.html
//   node scripts/build-marketing-page.mjs --check  # exit 1 if it would change

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const page = path.join(repoRoot, "docs", "marketing.html");
const URL_BASE = "https://skills.suedeai.ai/";
const esc = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

export function marketingLanes(catalog) {
  const names = new Set(catalog.plugins.find((p) => p.name === "suede-marketing").skills);
  // Get found first: it is what most people come to the page for.
  const order = ["found", "demand", "revenue", "position", "craft"];
  const lanes = catalog.specialties
    .flatMap((s) => s.lanes.map((lane) => ({
      specialty: s.key,
      label: lane.label,
      skills: catalog.skills.filter((k) => names.has(k.name) && k.specialty === s.key && k.lane === lane.label),
    })))
    .filter((lane) => lane.skills.length)
    .sort((a, b) => order.indexOf(a.specialty) - order.indexOf(b.specialty));
  const placed = lanes.flatMap((lane) => lane.skills).length;
  if (placed !== names.size) throw new Error(`the catalog places ${placed} of ${names.size} suede-marketing skills in a lane`);
  return lanes;
}

function fill(html, id, body) {
  const re = new RegExp(`(<!-- ${id}:start[^>]*-->\\n)[\\s\\S]*?([ \\t]*<!-- ${id}:end -->)`);
  if (!re.test(html)) throw new Error(`docs/marketing.html has no ${id} block`);
  return html.replace(re, (_, start, end) => start + body + "\n" + end);
}

export function renderMarketing(html, catalog) {
  const lanes = marketingLanes(catalog);
  const skills = lanes.flatMap((lane) => lane.skills);
  const list = lanes.map((lane) => [
    `        <h3>${esc(lane.label)}</h3>`,
    `        <div class="links">`,
    ...lane.skills.map((s) => `          <a class="link-row" href="skills/${s.name}.html"><b>${esc(s.displayName)}</b><span>${esc(s.line)}</span></a>`),
    `        </div>`,
  ].join("\n")).join("\n");
  // In the body only marked numbers change, so copy can name other counts.
  const end = html.indexOf("</head>");
  html = html.slice(0, end).replace(/\b\d+(?= (?:marketing )?skills\b)/gi, String(skills.length)) +
    html.slice(end).replace(/(<span data-marketing-count>)\d+(?=<\/span>)/g, `$1${skills.length}`);
  const title = html.match(/<title>([\s\S]*?)<\/title>/)[1];
  const schema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${URL_BASE}marketing.html#page`,
    name: title,
    description: html.match(/<meta name="description" content="([^"]*)"/)[1],
    url: `${URL_BASE}marketing.html`,
    isPartOf: { "@id": `${URL_BASE}#website` },
    author: { "@type": "Person", "@id": "https://suedeai.ai/founder#person", name: "Jason Colapietro" },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: skills.length,
      itemListElement: skills.map((s, i) => ({ "@type": "ListItem", position: i + 1, name: s.displayName, url: `${URL_BASE}skills/${s.name}.html` })),
    },
  };
  html = fill(html, "marketing-schema", `    <script type="application/ld+json">\n${JSON.stringify(schema, null, 2).replaceAll("<", "\\u003c")}\n    </script>`);
  return fill(html, "marketing-skills", list);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const html = fs.readFileSync(page, "utf8");
  const next = renderMarketing(html, JSON.parse(fs.readFileSync(path.join(repoRoot, "mcp", "catalog.json"), "utf8")));
  if (process.argv.includes("--check")) {
    if (next !== html) { console.error("docs/marketing.html is stale. Run: node scripts/build-marketing-page.mjs"); process.exit(1); }
    console.log("docs/marketing.html is up to date.");
  } else {
    fs.writeFileSync(page, next);
    console.log("Wrote docs/marketing.html.");
  }
}

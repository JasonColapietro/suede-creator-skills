#!/usr/bin/env node
// One short line per skill, written for the person choosing it. Each skill's
// `line` in mcp/catalog.json is the source; this script puts it on every
// surface that shows one:
//
//   README.md               the skill tables between skills:start and skills:end
//   docs/skills/index.html  the row for each skill in the catalog
//   docs/index.html         the rows of the homepage catalog
//
// The PyPI command `suede-skills list` reads the same field from the catalog.
// SKILL.md descriptions are routing text for agents and are not touched here.
//
// Usage:
//   node scripts/build-skill-lines.mjs           # rewrite the lines
//   node scripts/build-skill-lines.mjs --check   # exit 1 if a surface is stale
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const MAX_LINE = 100;
const SKILLS_START = "<!-- skills:start -->";
const SKILLS_END = "<!-- skills:end -->";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const mdCell = (s) => String(s).replace(/\|/g, "\\|");

export function lineProblems(skills) {
  const problems = [];
  const owner = new Map();
  for (const { name, line } of skills) {
    if (typeof line !== "string" || !line.trim()) { problems.push(`${name}: needs a "line" in mcp/catalog.json`); continue; }
    if (line.length > MAX_LINE) problems.push(`${name}: line is ${line.length} characters, limit ${MAX_LINE}`);
    if (!line.endsWith(".")) problems.push(`${name}: line must end with a period`);
    if (/[\u2013\u2014]/.test(line)) problems.push(`${name}: line contains a dash the house style bans`);
    if (owner.has(line)) problems.push(`${name}: same line as ${owner.get(line)}`);
    owner.set(line, name);
  }
  return problems;
}

function exampleAsk(skill) {
  const m = skill.description.match(/["“]([^"”]{6,80})["”]/);
  if (!m) throw new Error(`${skill.name}: description has no quoted example request`);
  return m[1].replace(/[.]$/, "");
}

export function readmeWithLines(readme, { skills, specialties }) {
  const out = [SKILLS_START, "", specialties.map((s) => `[${s.label}](#spec-${s.key})`).join(" · "), ""];
  for (const s of specialties) {
    const laneOrder = s.lanes.map((l) => l.label);
    const rows = skills.filter((k) => k.specialty === s.key)
      .sort((a, b) => laneOrder.indexOf(a.lane) - laneOrder.indexOf(b.lane) || a.name.localeCompare(b.name));
    out.push(`<a name="spec-${s.key}"></a>`, "", `### ${s.label} · ${s.count}`, "", `*${s.summary}*`, "");
    out.push("| Skill | What it does for you | Try asking |", "|---|---|---|");
    for (const k of rows) out.push(`| [\`${k.name}\`](skills/${k.name}) | ${mdCell(k.line)} | “${mdCell(exampleAsk(k))}” |`);
    out.push("");
  }
  out.push(SKILLS_END);
  const a = readme.indexOf(SKILLS_START);
  const b = readme.indexOf(SKILLS_END);
  if (a < 0 || b < a) throw new Error("README.md is missing the skills:start / skills:end markers");
  return readme.slice(0, a) + out.join("\n") + readme.slice(b + SKILLS_END.length);
}

// Replaces the text of every row that `re` finds. Its groups are: everything up
// to the line, the skill name, the old line, and the closing tag.
function rewriteRows(html, re, lines, file) {
  const seen = [];
  const next = html.replace(re, (all, head, name, old, tail) => {
    if (!lines.has(name)) throw new Error(`${file}: row for ${name}, which is not in mcp/catalog.json`);
    seen.push(name);
    return head + esc(lines.get(name)) + tail;
  });
  if (!seen.length) throw new Error(`${file}: no skill rows found`);
  return { next, seen };
}

export function catalogPageWithLines(html, skills) {
  const lines = new Map(skills.map((s) => [s.name, s.line]));
  const { next, seen } = rewriteRows(html, /(<a class="row" href="(?:\.\/)?([a-z0-9-]+)\.html"><b>[^<]*<\/b><span>)([^<]*)(<\/span>)/g, lines, "docs/skills/index.html");
  const missing = skills.filter((s) => !seen.includes(s.name)).map((s) => s.name);
  if (missing.length) throw new Error(`docs/skills/index.html: no row for ${missing.join(", ")}`);
  return next;
}

export function homePageWithLines(html, skills) {
  const lines = new Map(skills.map((s) => [s.name, s.line]));
  return rewriteRows(html, /(<a class="catalog-row" href="skills\/([a-z0-9-]+)\.html">\s*<span class="catalog-skill">[^<]*<\/span>\s*<span class="catalog-desc">)([^<]*)(<\/span>)/g, lines, "docs/index.html").next;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check");
  const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
  const catalog = JSON.parse(read("mcp/catalog.json"));
  const problems = lineProblems(catalog.skills);
  if (problems.length) {
    console.error(problems.map((p) => `- ${p}`).join("\n"));
    process.exit(1);
  }
  const surfaces = {
    "README.md": (text) => readmeWithLines(text, catalog),
    "docs/skills/index.html": (text) => catalogPageWithLines(text, catalog.skills),
    "docs/index.html": (text) => homePageWithLines(text, catalog.skills),
  };
  let stale = 0;
  for (const [file, build] of Object.entries(surfaces)) {
    const now = read(file);
    const next = build(now);
    if (next === now) continue;
    stale++;
    if (check) console.error(`stale: ${file} (run npm run build:lines)`);
    else { fs.writeFileSync(path.join(ROOT, file), next); console.log(`wrote ${file}`); }
  }
  if (check && stale) process.exit(1);
  console.log(`${catalog.skills.length} skill lines ${check ? "current" : "in place"}`);
}

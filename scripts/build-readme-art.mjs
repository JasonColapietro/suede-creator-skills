#!/usr/bin/env node
// Generates the README artwork in docs/assets/readme/ from mcp/catalog.json:
//
//   hero.svg and hero-mobile.svg  catalog masthead and specialty matrix in two layouts
//   pack-map.svg      the six specialties with one tile per skill, lanes and every slug
//   how-it-works.svg  request -> NOT FOR routing -> one specialist -> evidence
//   ship-grade.svg    the suede-code A-F grade card (illustrative run)
//
// It also writes the README skill catalog between the skills:start and
// skills:end markers.
//
// Every number drawn here is read from the catalog, so the art cannot drift
// from the pack the way the old hand-drawn pack map did (it summed to 63).
//
// All five images share the catalog look set by the hero: the flat near-black
// canvas, Geist, the lime Suede pill, square tiles and the specialty colors
// from docs/assets/pack-masthead.css.
//
// GitHub renders README images through <img>, which cannot fetch web fonts, so
// each SVG embeds Geist (OFL, see licenses/) as base64 WOFF2, subset to exactly
// the glyphs that SVG uses.
// Subsetting needs fontTools: `python3 -m pip install fonttools brotli`.
//
// Usage:
//   node scripts/build-readme-art.mjs           # write the SVGs and README catalog
//   node scripts/build-readme-art.mjs --check   # exit 1 if any output would change
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(repoRoot, "docs", "assets", "readme");
const fontDir = path.join(repoRoot, "docs", "assets", "fonts");
const checkOnly = process.argv.includes("--check");

const catalog = JSON.parse(fs.readFileSync(path.join(repoRoot, "mcp", "catalog.json"), "utf8"));
const skills = catalog.skills;
const specialties = catalog.specialties;
const TOTAL = skills.length;

// The catalog tokens, as in docs/assets/skills-theme.css.
const T = {
  canvas: "#010102",
  paper: "#0f1011",
  line: "#34343a",
  hairline: "#23252a",
  track: "#1b1c1f",
  ink: "#f7f8f8",
  text: "#d0d6e0",
  body: "#b1b5bd",
  muted: "#8a8f98",
  lime: "#d9ff5c",
};

// One color per specialty, read from the stylesheet the site's matrix uses.
const tileColors = new Map([...fs.readFileSync(path.join(repoRoot, "docs/assets/pack-masthead.css"), "utf8")
  .matchAll(/\[data-specialty="([^"]+)"\]\s*\{\s*--tile:\s*(#[0-9a-f]{6});/gi)]
  .map(([, key, color]) => [key, color]));
function tileColor(key) {
  const color = tileColors.get(key);
  if (!color) throw new Error(`Missing catalog color for specialty ${key}`);
  return color;
}

const FONTS = {
  sans: { family: "SuedeSans", file: "geist-var-latin.woff2", stack: "-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif" },
};

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// One drawing context per SVG: records which glyphs each face draws so the
// embedded font can be subset to them.
function canvas() {
  const used = Object.fromEntries(Object.keys(FONTS).map((k) => [k, new Set()]));
  const attrs = (a) =>
    Object.entries(a)
      .filter(([, v]) => v !== undefined && v !== null && v !== false)
      .map(([k, v]) => `${k}="${esc(v)}"`)
      .join(" ");
  return {
    used,
    text(font, a, content) {
      for (const ch of String(content)) used[font].add(ch);
      const { ls, ...rest } = a;
      const tail = ls !== undefined ? ` letter-spacing="${ls}"` : "";
      return `<text class="f-${font}" ${attrs(rest)}${tail}>${esc(content)}</text>`;
    },
    // Rich text: [[font, content, extraAttrs?], ...] inside one <text>.
    spans(a, parts) {
      const inner = parts
        .map(([font, content, extra = {}]) => {
          for (const ch of String(content)) used[font].add(ch);
          return `<tspan class="f-${font}" ${attrs(extra)}>${esc(content)}</tspan>`;
        })
        .join("");
      return `<text ${attrs(a)}>${inner}</text>`;
    },
    attrs,
  };
}

let tmpDir;
function subsetFont(fontKey, chars) {
  if (!chars.size) return null;
  tmpDir ??= fs.mkdtempSync(path.join(os.tmpdir(), "readme-art-"));
  const out = path.join(tmpDir, `${fontKey}.woff2`);
  const text = [...chars, " "].join("");
  execFileSync("pyftsubset", [
    path.join(fontDir, FONTS[fontKey].file),
    `--text=${text}`,
    "--flavor=woff2",
    "--layout-features=kern,liga,tnum,lnum",
    "--no-hinting",
    "--desubroutinize",
    `--output-file=${out}`,
  ]);
  return fs.readFileSync(out).toString("base64");
}

function styleBlock(cv) {
  const faces = [];
  const rules = [];
  for (const [key, f] of Object.entries(FONTS)) {
    const b64 = subsetFont(key, cv.used[key]);
    if (!b64) continue;
    faces.push(
      `@font-face{font-family:${f.family};src:url(data:font/woff2;base64,${b64}) format("woff2");font-weight:100 900;font-style:normal}`
    );
    rules.push(`.f-${key}{font-family:${f.family},${f.stack};}`);
  }
  return `<style>${faces.join("")}${rules.join("")}</style>`;
}

function svgDoc(w, h, title, desc, body, cv) {
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t d">
  <title id="t">${esc(title)}</title>
  <desc id="d">${esc(desc)}</desc>
  ${styleBlock(cv)}
${body}
</svg>
`;
  return doc.replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n");
}

// The lime Suede chip from the catalog masthead, followed by the image's name.
// `width` is the pill's outer width: 122, plus the name's advance at 20px and
// weight 540, plus 16 of end padding.
const logo = fs.readFileSync(path.join(repoRoot, "docs/assets/favicon-64.png")).toString("base64");
function brandPill(cv, name, width) {
  return `<rect width="${width}" height="44" rx="22" fill="${T.paper}" stroke="${T.line}"/>
    <rect x="5" y="5" width="105" height="34" rx="17" fill="${T.lime}"/>
    <clipPath id="brand-icon"><circle cx="24" cy="22" r="12"/></clipPath>
    <image x="12" y="10" width="24" height="24" clip-path="url(#brand-icon)" href="data:image/png;base64,${logo}"/>
    ${cv.text("sans", { x: 43, y: 29, fill: T.canvas, "font-size": 20, "font-weight": 700 }, "Suede")}
    ${cv.text("sans", { x: 122, y: 29, fill: T.text, "font-size": 20, "font-weight": 540 }, name)}`;
}

// The three explainer images open the way the hero does: the pill, then a
// two-tone headline, at the hero's 44px margin on a 1200px canvas.
const W = 1200;
const PAD = 44;
function sectionHead(cv, { name, pillWidth, lead, rest, note }) {
  return `
  <rect width="${W}" height="__H__" rx="12" fill="${T.canvas}"/>
  <g transform="translate(${PAD} ${PAD})">
    ${brandPill(cv, name, pillWidth)}
  </g>
  ${note ? cv.text("sans", { x: W - PAD, y: 73, fill: T.body, "font-size": 19, "text-anchor": "end" }, note) : ""}
  ${cv.spans({ x: PAD - 2, y: 152, "font-size": 48, "font-weight": 600, "letter-spacing": -2.4 }, [
    ["sans", `${lead} `, { fill: T.ink }],
    ["sans", rest, { fill: T.muted }],
  ])}`;
}

// ---------------------------------------------------------------- hero.svg
function hero(mobile = false) {
  const cv = canvas();
  const width = mobile ? 440 : W;
  const chartTop = mobile ? 279 : 94;
  const columns = 16;
  const pitch = 25;
  const counts = specialties.map(({ key }) => skills.filter(skill => skill.specialty === key).length);
  const matrixHeight = Math.ceil(TOTAL / columns) * pitch;
  const legendY = matrixHeight + 66;
  const height = Math.max(mobile ? 548 : 372, chartTop + legendY + Math.ceil(specialties.length / 2) * 25 + 12);

  let tile = 0;
  const tiles = specialties.map(({ key, label }, index) => {
    const rects = [];
    for (let i = 0; i < counts[index]; i++, tile++) {
      rects.push(`<rect x="${(tile % columns) * pitch}" y="${Math.floor(tile / columns) * pitch}" width="22" height="22"/>`);
    }
    return `<g fill="${tileColor(key)}"><title>${esc(label)}: ${counts[index]}</title>${rects.join("")}</g>`;
  }).join("\n    ");

  const legend = specialties.map(({ key, label }, index) => {
    const x = (index % 2) * 201;
    const y = legendY + Math.floor(index / 2) * 25;
    return `<rect x="${x}" y="${y - 10}" width="10" height="10" fill="${tileColor(key)}"/>
    ${cv.text("sans", { x: x + 17, y, fill: T.text, "font-size": 16 }, label)}`;
  }).join("\n    ");

  const body = `
  <rect width="${width}" height="${height}" rx="12" fill="${T.canvas}"/>
  <g transform="${mobile ? "translate(22 23) scale(.88)" : `translate(${PAD} ${PAD})`}">
    ${brandPill(cv, "Skills Catalog", 268)}
  </g>
  <g class="hero-copy" transform="${mobile ? "translate(20 126)" : "translate(42 181)"}">
    ${cv.text("sans", { x: 0, y: 0, fill: T.ink, "font-size": mobile ? 48 : 69, "font-weight": 600, ls: mobile ? -2.4 : -3.8 }, "Find your next skill.")}
    ${cv.text("sans", { x: 0, y: mobile ? 53 : 77, fill: T.muted, "font-size": mobile ? 48 : 69, "font-weight": 600, ls: mobile ? -2.4 : -3.8 }, "Choose your pack.")}
  </g>
  <g transform="${mobile ? "translate(22 219)" : "translate(44 322)"}">
    ${cv.text("sans", { x: 0, y: 0, fill: T.body, "font-size": mobile ? 17.5 : 23 }, "Open-source skills for Claude Code and Codex.")}
  </g>
  <g class="hero-graph" transform="translate(${mobile ? 22 : 758} ${chartTop})">
    ${cv.text("sans", { id: "catalog-total", x: 0, y: 0, fill: T.ink, "font-size": mobile ? 38 : 50, "font-weight": 540, ls: -2.2 }, String(TOTAL))}
    ${cv.text("sans", { x: String(TOTAL).length * (mobile ? 21 : 28) + 9, y: -2, fill: T.body, "font-size": 19 }, "skills by specialty")}
    <g transform="translate(0 24)">
      ${tiles}
    </g>
    <g class="hero-legend">
      ${legend}
    </g>
  </g>`;

  const breakdown = specialties.map(({ label }, i) => `${label}: ${counts[i]}`).join(", ");
  return svgDoc(width, height, "Suede Skills Catalog",
    `Find your next skill. Choose your pack. ${TOTAL} open-source skills. Each square represents one skill. ${breakdown}.`,
    body, cv);
}

// ------------------------------------------------------------ pack-map.svg
function wrapTokens(tokens, maxChars) {
  const lines = [];
  let line = "";
  for (const t of tokens) {
    const next = line ? `${line} · ${t}` : t;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = t;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function packMap() {
  const cols = 2;
  const gap = 20;
  const inset = 28;
  const cardW = (W - PAD * 2 - gap * (cols - 1)) / cols;
  const skillLines = specialties.map(s => wrapTokens(
    skills.filter(k => k.specialty === s.key).map(k => k.name.replace(/^suede-/, "")).sort(),
    70
  ));
  const legendTop = 170;
  // Cards in a row share the height of the taller one.
  const naturalH = specialties.map((s, i) =>
    legendTop + s.lanes.length * 28 + 20 + (skillLines[i].length - 1) * 23 + 28
  );
  const rows = Math.ceil(specialties.length / cols);
  const rowH = Array.from({ length: rows }, (_, r) => Math.max(...naturalH.slice(r * cols, (r + 1) * cols)));
  const rowTop = rowH.map((_, r) => 226 + rowH.slice(0, r).reduce((sum, h) => sum + h + gap, 0));
  const H = rowTop.at(-1) + rowH.at(-1) + PAD;
  const cv = canvas();
  // One tile per skill in the specialty's color; lanes step down in strength.
  const laneStrength = [1, 0.58, 0.34];
  const tileSize = 18;
  const tilePitch = 21;
  const laneGap = 8;

  const cards = specialties
    .map((s, i) => {
      const cx = PAD + (i % cols) * (cardW + gap);
      const cy = rowTop[Math.floor(i / cols)];
      const cardH = rowH[Math.floor(i / cols)];
      const color = tileColor(s.key);
      let tx = cx + inset;
      const tiles = s.lanes
        .map((lane, li) => {
          const rects = [];
          for (let t = 0; t < lane.count; t++, tx += tilePitch) {
            rects.push(`<rect x="${tx}" y="${cy + 112}" width="${tileSize}" height="${tileSize}"/>`);
          }
          tx += laneGap;
          return `<g fill="${color}" fill-opacity="${laneStrength[li % laneStrength.length]}"><title>${esc(lane.label)}: ${lane.count}</title>${rects.join("")}</g>`;
        })
        .join("\n      ");
      const legend = s.lanes
        .map((lane, li) => {
          const ly = cy + legendTop + li * 28;
          return `
      <rect x="${cx + inset}" y="${ly - 10}" width="10" height="10" fill="${color}" fill-opacity="${laneStrength[li % laneStrength.length]}"/>
      ${cv.text("sans", { x: cx + inset + 17, y: ly, fill: T.text, "font-size": 16 }, lane.label)}
      ${cv.text("sans", { x: cx + cardW - inset, y: ly, fill: T.muted, "font-size": 16, "text-anchor": "end" }, String(lane.count))}`;
        })
        .join("");
      const slugTop = cy + legendTop + s.lanes.length * 28 + 20;
      const slugLines = skillLines[i]
        .map((line, li) => cv.text("sans", { x: cx + inset, y: slugTop + li * 23, fill: T.muted, "font-size": 14.5 }, line))
        .join("\n      ");
      return `
    <g>
      <rect x="${cx + 0.5}" y="${cy + 0.5}" width="${cardW - 1}" height="${cardH - 1}" rx="12" fill="${T.paper}" stroke="${T.line}"/>
      <rect x="${cx + inset}" y="${cy + 34}" width="16" height="16" fill="${color}"/>
      ${cv.text("sans", { x: cx + inset + 26, y: cy + 50, fill: T.ink, "font-size": 28, "font-weight": 600, ls: -1.1 }, s.label)}
      ${cv.text("sans", { x: cx + cardW - inset, y: cy + 54, fill: T.ink, "font-size": 44, "font-weight": 540, "text-anchor": "end", ls: -2 }, String(s.count))}
      ${cv.text("sans", { x: cx + inset, y: cy + 86, fill: T.body, "font-size": 17 }, s.summary)}
      ${tiles}
      ${legend}
      <path d="M${cx + inset} ${slugTop - 24.5}H${cx + cardW - inset}" stroke="${T.hairline}"/>
      ${slugLines}
    </g>`;
    })
    .join("");

  const body = `${sectionHead(cv, {
    name: "Pack map",
    pillWidth: 232,
    lead: "From first commit",
    rest: "to paying customer.",
    note: `${TOTAL} skills in ${specialties.length} specialties`,
  }).replace("__H__", H)}
  ${cv.text("sans", { x: PAD, y: 192, fill: T.body, "font-size": 19 }, "Every specialty, every lane, every skill in the pack. Slugs shown without the suede- prefix.")}
${cards}
`;

  return svgDoc(
    W,
    H,
    "The pack at a glance",
    `${TOTAL} skills in ${specialties.length} specialties: ` +
      specialties.map((s) => `${s.label} ${s.count} (${s.lanes.map((l) => `${l.label} ${l.count}`).join(", ")})`).join("; ") +
      ".",
    body,
    cv
  );
}

// -------------------------------------------------------- how-it-works.svg
function howItWorks() {
  const cv = canvas();
  const gap = 32;
  const n = 4;
  const nodeW = (W - PAD * 2 - gap * (n - 1)) / n;
  const nodeY = 188;
  const nodeH = 208;
  const H = nodeY + nodeH + 40 + PAD - 8;
  const steps = [
    {
      k: "Ask",
      title: "Say the job",
      lines: [["“audit this site", T.ink], ["for SEO”", T.ink]],
      foot: "plain words, no skill name",
    },
    {
      k: "Route",
      title: "NOT FOR decides",
      lines: [[`${TOTAL} descriptions, each`, T.text], ["naming its neighbors", T.text]],
      foot: "no two skills claim one job",
    },
    {
      k: "Load",
      title: "One specialist",
      lines: [["suede-seo-audit", T.lime], ["references load on demand", T.text]],
      foot: "the rest stay unread",
    },
    {
      k: "Prove",
      title: "Evidence back",
      lines: [["A–F lanes and", T.text], ["exact fixes", T.text]],
      foot: "report you can check",
    },
  ];

  const nodes = steps
    .map((s, i) => {
      const x = PAD + i * (nodeW + gap);
      const last = i === n - 1;
      return `
    <g>
      <rect x="${x + 0.5}" y="${nodeY + 0.5}" width="${nodeW - 1}" height="${nodeH - 1}" rx="12" fill="${T.paper}" stroke="${last ? T.lime : T.line}"/>
      <rect x="${x + 22}" y="${nodeY + 24}" width="22" height="22" fill="${T.lime}"/>
      ${cv.text("sans", { x: x + 33, y: nodeY + 40.5, fill: T.canvas, "font-size": 15, "font-weight": 700, "text-anchor": "middle" }, String(i + 1))}
      ${cv.text("sans", { x: x + 54, y: nodeY + 41, fill: T.text, "font-size": 16, "font-weight": 540 }, s.k)}
      ${cv.text("sans", { x: x + 21, y: nodeY + 88, fill: T.ink, "font-size": 26, "font-weight": 600, ls: -0.9 }, s.title)}
      ${s.lines.map(([t, fill], li) => cv.text("sans", { x: x + 22, y: nodeY + 122 + li * 24, fill, "font-size": 17 }, t)).join("\n      ")}
      <path d="M${x + 22} ${nodeY + 163.5}H${x + nodeW - 22}" stroke="${T.hairline}"/>
      ${cv.text("sans", { x: x + 22, y: nodeY + 187, fill: T.muted, "font-size": 15 }, s.foot)}
    </g>`;
    })
    .join("");

  const arrows = steps
    .slice(0, -1)
    .map((_, i) => {
      const xa = PAD + (i + 1) * nodeW + i * gap + 7;
      const xb = xa + gap - 14;
      const y = nodeY + nodeH / 2;
      return `<path d="M${xa} ${y}H${xb}M${xb - 6} ${y - 6}L${xb} ${y}L${xb - 6} ${y + 6}" fill="none" stroke="${T.muted}" stroke-width="1.5"/>`;
    })
    .join("\n  ");

  const body = `${sectionHead(cv, {
    name: "How it works",
    pillWidth: 260,
    lead: "One ask. One specialist.",
    rest: "Proof back.",
  }).replace("__H__", H)}
${nodes}
  ${arrows}
  ${cv.text("sans", { x: PAD, y: nodeY + nodeH + 40, fill: T.body, "font-size": 16 }, "Example: suede-seo-audit. Every skill follows the same path, from a page audit to a multi-agent repo change.")}`;

  return svgDoc(
    W,
    H,
    "How a request runs",
    "You describe the job in plain words. Each skill description ends with a NOT FOR clause naming its neighbors, so exactly one specialist claims it. That skill loads its references on demand and returns evidence: for suede-seo-audit, A to F lanes and exact fixes.",
    body,
    cv
  );
}

// ---------------------------------------------------------- ship-grade.svg
function shipGrade() {
  const cv = canvas();
  // One tile per step of the letter scale, so a lane's row is as long as its grade.
  const scale = ["F", "D−", "D", "D+", "C−", "C", "C+", "B−", "B", "B+", "A−", "A", "A+"];
  const lanes = [
    ["Correctness", "A"],
    ["Security & permissions", "B"],
    ["Data & state", "A−"],
    ["Domain truth", "B+"],
    ["UX & release behavior", "A−"],
    ["Tests & verification", "B"],
    ["Deploy readiness", "A"],
  ];
  // The weakest lane caps the grade, so the verdict is the lowest lane.
  const verdict = lanes.map(([, grade]) => grade).sort((a, b) => scale.indexOf(a) - scale.indexOf(b))[0];
  const gradeColor = (grade) => tileColor(grade.startsWith("A") ? "ship" : "found");
  const rowY = 204;
  const rowH = 36;
  const tilesX = 300;
  const pitch = 25;
  const rowsBottom = rowY + (lanes.length - 1) * rowH + 22;

  const rows = lanes
    .map(([label, grade], i) => {
      const y = rowY + i * rowH;
      const filled = scale.indexOf(grade) + 1;
      const tiles = (from, to) => {
        const rects = [];
        for (let t = from; t < to; t++) rects.push(`<rect x="${tilesX + t * pitch}" y="${y}" width="22" height="22"/>`);
        return rects.join("");
      };
      return `
    ${cv.text("sans", { x: PAD, y: y + 17, fill: T.text, "font-size": 18 }, label)}
    <g fill="${T.track}">${tiles(filled, scale.length)}</g>
    <g fill="${gradeColor(grade)}"><title>${esc(label)}: ${esc(grade)}</title>${tiles(0, filled)}</g>
    ${cv.text("sans", { x: tilesX + scale.length * pitch + 21, y: y + 17, fill: T.ink, "font-size": 18, "font-weight": 600 }, grade)}`;
    })
    .join("");

  const vx = 760;
  const vy = rowY - 14;
  const vw = W - PAD - vx;
  const vh = rowsBottom + 34 - vy;
  const stripY = vy + vh + 28;
  const H = stripY + 56 + PAD;
  const chipW = 98;
  const body = `${sectionHead(cv, {
    name: "Ship grade",
    pillWidth: 240,
    lead: "Seven lanes.",
    rest: "One verdict.",
    note: "suede-code, illustrative run",
  }).replace("__H__", H)}
${rows}
  ${cv.text("sans", { x: tilesX + 11, y: rowsBottom + 24, fill: T.muted, "font-size": 14, "text-anchor": "middle" }, scale[0])}
  ${cv.text("sans", { x: tilesX + (scale.length - 1) * pitch + 11, y: rowsBottom + 24, fill: T.muted, "font-size": 14, "text-anchor": "middle" }, scale.at(-1))}

  <rect x="${vx + 0.5}" y="${vy + 0.5}" width="${vw - 1}" height="${vh - 1}" rx="12" fill="${T.paper}" stroke="${T.line}"/>
  <rect x="${vx + 28}" y="${vy + 31}" width="10" height="10" fill="${gradeColor(verdict)}"/>
  ${cv.text("sans", { x: vx + 45, y: vy + 41, fill: T.text, "font-size": 16 }, "Ship verdict")}
  ${cv.text("sans", { x: vx + vw / 2, y: vy + 196, fill: T.ink, "font-size": 150, "font-weight": 600, "text-anchor": "middle", ls: -6 }, verdict)}
  ${cv.text("sans", { x: vx + vw / 2, y: vy + vh - 30, fill: T.body, "font-size": 16, "text-anchor": "middle" }, "the weakest lane caps the grade")}

  <rect x="${PAD + 0.5}" y="${stripY + 0.5}" width="${W - PAD * 2 - 1}" height="55" rx="12" fill="${T.paper}" stroke="${T.line}"/>
  <rect x="${PAD + 9}" y="${stripY + 9}" width="${chipW}" height="38" rx="19" fill="${tileColor("revenue")}"/>
  ${cv.text("sans", { x: PAD + 9 + chipW / 2, y: stripY + 33.5, fill: T.canvas, "font-size": 15, "font-weight": 700, "text-anchor": "middle" }, "Instant F")}
  ${cv.text("sans", { x: PAD + chipW + 25, y: stripY + 33.5, fill: T.text, "font-size": 16 }, "Hardcoded secret, or a permission check bypassable via a request param → grade locks to F, with the exact file and line.")}`;

  return svgDoc(
    W,
    H,
    "The A to F ship grade",
    "Seven graded lanes produce one ship verdict; the weakest lane caps the grade. Instant-F triggers such as a hardcoded secret lock the grade to F with the exact file and line.",
    body,
    cv
  );
}

const outputs = {
  "hero.svg": hero(),
  "hero-mobile.svg": hero(true),
  "pack-map.svg": packMap(),
  "how-it-works.svg": howItWorks(),
  "ship-grade.svg": shipGrade(),
};

// ------------------------------------------------- README skill catalog
// The README's skill list lives between <!-- skills:start --> and
// <!-- skills:end --> and is written from the catalog: one table per
// specialty, every skill with its lane and the example request quoted in its
// own description.
const SKILLS_START = "<!-- skills:start -->";
const SKILLS_END = "<!-- skills:end -->";
const mdCell = (s) => String(s).replace(/\|/g, "\\|");
function exampleAsk(skill) {
  const m = skill.description.match(/["“]([^"”]{6,80})["”]/);
  if (!m) throw new Error(`${skill.name}: description has no quoted example request`);
  return m[1].replace(/[.]$/, "");
}
function readmeCatalog() {
  const jumps = specialties.map((s) => `[${s.label}](#spec-${s.key})`);
  const out = [SKILLS_START, "", jumps.join(" · "), ""];
  for (const s of specialties) {
    const rows = skills.filter((k) => k.specialty === s.key);
    const laneOrder = s.lanes.map((l) => l.label);
    rows.sort((a, b) => laneOrder.indexOf(a.lane) - laneOrder.indexOf(b.lane) || a.name.localeCompare(b.name));
    out.push(`<a name="spec-${s.key}"></a>`, "");
    out.push(`### ${s.label} · ${s.count}`, "", `*${s.summary}*`, "");
    out.push("| Skill | Lane | Try asking |", "|---|---|---|");
    for (const k of rows) {
      out.push(`| [\`${k.name}\`](skills/${k.name}) | ${mdCell(k.lane)} | “${mdCell(exampleAsk(k))}” |`);
    }
    out.push("");
  }
  out.push(SKILLS_END);
  return out.join("\n");
}
const readmePath = path.join(repoRoot, "README.md");
const readme = fs.readFileSync(readmePath, "utf8");
const a = readme.indexOf(SKILLS_START);
const b = readme.indexOf(SKILLS_END);
if (a < 0 || b < a) throw new Error("README.md is missing the skills:start / skills:end markers");
const nextReadme = readme.slice(0, a) + readmeCatalog() + readme.slice(b + SKILLS_END.length);

let stale = 0;
if (checkOnly && nextReadme !== readme) {
  console.error("stale: README.md skill catalog (run node scripts/build-readme-art.mjs)");
  stale++;
} else if (!checkOnly) {
  fs.writeFileSync(readmePath, nextReadme);
  console.log("wrote README.md skill catalog");
}
for (const [name, svg] of Object.entries(outputs)) {
  const file = path.join(outDir, name);
  const current = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
  if (checkOnly) {
    if (current !== svg) {
      console.error(`stale: docs/assets/readme/${name} (run node scripts/build-readme-art.mjs)`);
      stale++;
    }
  } else {
    fs.writeFileSync(file, svg);
    console.log(`wrote docs/assets/readme/${name} (${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB)`);
  }
}
if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
if (stale) process.exit(1);

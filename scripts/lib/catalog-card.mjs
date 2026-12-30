// The public share card follows the catalog masthead. One tile per active skill.
import fs from "node:fs";

const read = file => fs.readFileSync(new URL("../../" + file, import.meta.url), "utf8");
const escape = value => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export function catalogCard() {
  const { skills, specialties } = JSON.parse(read("mcp/catalog.json"));
  const colors = new Map([...read("docs/assets/pack-masthead.css")
    .matchAll(/\[data-specialty="([^"]+)"\]\s*\{\s*--tile:\s*(#[0-9a-f]{6});/gi)]
    .map(([, key, color]) => [key, color]));
  const columns = 16;
  const pitch = Math.min(26, Math.floor(156 / Math.ceil(skills.length / columns)));
  let tile = 0;
  const grid = [], legend = [];
  for (const [index, { key, label }] of specialties.entries()) {
    const color = colors.get(key);
    if (!color) throw new Error("No catalog color for " + key);
    const squares = skills.filter(s => s.specialty === key).map(() => {
      const n = tile++;
      return `<rect x="${n % columns * pitch}" y="${Math.floor(n / columns) * pitch}" width="${pitch - 3}" height="${pitch - 3}"/>`;
    });
    grid.push(`<g data-specialty="${key}" fill="${color}">${squares.join("")}</g>`);
    const x = index % 2 * 212, y = Math.floor(index / 2) * 30;
    legend.push(`<rect x="${x}" y="${y - 12}" width="12" height="12" fill="${color}"/><text x="${x + 21}" y="${y}">${escape(label)}</text>`);
  }
  if (tile !== skills.length) throw new Error("Catalog specialty missing for a share card tile");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="title desc">
  <title id="title">Suede Skills Catalog</title>
  <desc id="desc">Open-source skills for Claude Code and Codex. Each colored square represents one skill in its specialty.</desc>
  <style>
    @font-face { font-family: Geist; src: url("fonts/geist-var-latin.woff2"); font-weight: 100 900; }
    text { font-family: Geist, sans-serif; }
  </style>
  <rect width="1200" height="630" fill="#000000"/>
  <g id="suede-mark">
    <image data-approved-suede-mark="true" href="suede-ai-logo-transparent.png" x="43" y="40" width="90" height="90"/>
  </g>
  <g fill="#f7f8f8">
    <text x="133" y="98" font-size="36" font-weight="610" letter-spacing="-1.45">Suede Skills</text>
    <g font-size="70" font-weight="600" letter-spacing="-3">
      <text x="60" y="280">Find your next skill.</text>
      <text x="60" y="358" fill="#8a8f98">Choose your pack.</text>
    </g>
    <g transform="translate(722 194)">
      <text font-size="54" font-weight="550" letter-spacing="-2.5" id="skill-count">${tile}</text>
      <text x="${String(tile).length * 31 + 10}" y="-3" fill="#b1b5bd" font-size="23">skills by specialty</text>
      <g transform="translate(0 25)">
        ${grid.join("\n        ")}
      </g>
      <g transform="translate(0 214)" fill="#d0d6e0" font-size="18">
        ${legend.join("\n        ")}
      </g>
    </g>
    <path d="M64 516H1136" stroke="#34343a" stroke-width="2"/>
    <text x="64" y="578" font-size="26" letter-spacing="-.5" fill="#d0d6e0">Open-source skills for Claude Code and Codex.</text>
    <text x="1136" y="578" text-anchor="end" fill="#d9ff5c" font-size="26" font-weight="540" letter-spacing="-.6">skills.suedeai.ai</text>
  </g>
</svg>
`;
}

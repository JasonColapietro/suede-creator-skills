// Both static sites ship local PNG previews. Preserve editorial descriptions;
// complete the metadata only when it belongs to the same image.
import { catalogCard } from "./lib/catalog-card.mjs";
import fs from "node:fs";
import { createHash } from "node:crypto";

const hashes = JSON.parse(fs.readFileSync(new URL("./social-card-digests.json", import.meta.url)));
const card = "assets/og-image-v2.png";
const aliases = new Set([card, "assets/og-image-cypherpunk.png"]);

export function checkSocialCard() {
  if (fs.readFileSync(new URL("../docs/assets/og-image-v2.svg", import.meta.url), "utf8") !== catalogCard()) {
    throw new Error("Social artwork differs from the catalog. Run node scripts/render-social-card.mjs.");
  }
  for (const [file, expected] of Object.entries(hashes)) {
    const bytes = fs.readFileSync(new URL("../docs/" + file, import.meta.url));
    if (createHash("sha256").update(bytes).digest("hex") !== expected) {
      throw new Error("Stale social card (" + file + "). Run node scripts/render-social-card.mjs.");
    }
  }
}

const descriptions = new Map([
  ["assets/social/directory-card-v2.png", "Suede’s directory shows one dot per skill, colored by grade, for Claude Code, Codex and Cursor."],
  ["assets/og-image-v2.png", "Suede Skills catalog with one square per skill, color-coded by specialty. Open-source agent skills for Claude Code and Codex."],
  ["assets/release-linter-preview.png", "Music Release Linter flags launch blockers in a Markdown report and a JSON file."],
  ["assets/rights-passport-preview.png", "Suede Rights Passport builds a transfer package with RIGHTS_PASSPORT.md and suede-intake.json."],
]);

const dimensions = new Map();
function pngSize(asset) {
  if (dimensions.has(asset)) return dimensions.get(asset);
  const file = new URL("../docs/" + asset, import.meta.url);
  if (!fs.existsSync(file)) return null;
  const bytes = fs.readFileSync(file);
  if (bytes.length < 24 || bytes.toString("hex", 0, 8) !== "89504e470d0a1a0a") return null;
  const size = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  dimensions.set(asset, size);
  return size;
}

export function completeCard(html) {
  // Change only our two shared images. Keep authored cards and unrelated URLs intact.
  html = html.replace(/(<meta (?:property="og:image"|name="twitter:image(?::src)?") content="https:\/\/skills\.suedeai\.ai\/)(assets\/[\w-]+\.png)(?:\?v=[\da-f]+)?"/g,
    (tag, prefix, asset) => aliases.has(asset) ? prefix + asset + "?v=" + hashes[card].slice(0, 12) + '"' : tag);
  const head = html.split("</head>", 1)[0];
  const image = head.match(/<meta property="og:image" content="(https:\/\/(?:skills\.suedeai\.ai|suedeai\.directory)\/((?:assets|open-geo)\/[\w/-]+\.png)(?:\?[^"]*)?)"[^>]*>/);
  if (!image) return html;
  const [tag, url, asset] = image;
  const size = pngSize(asset);
  if (!size) return html;
  const alt = head.match(/<meta property="og:image:alt" content="([^"]+)"/)?.[1] || descriptions.get(asset);
  const additions = [];
  if (!head.includes('property="og:image:width"')) additions.push('<meta property="og:image:width" content="' + size[0] + '">');
  if (!head.includes('property="og:image:height"')) additions.push('<meta property="og:image:height" content="' + size[1] + '">');
  if (alt && !head.includes('property="og:image:alt"')) additions.push('<meta property="og:image:alt" content="' + alt + '">');
  const twitter = head.match(/<meta name="twitter:image(?::src)?" content="([^"]+)"/)?.[1];
  if (head.includes('name="twitter:card"') && (!twitter || twitter === url)) {
    if (!twitter) additions.push('<meta name="twitter:image" content="' + url + '">');
    if (alt && !head.includes('name="twitter:image:alt"')) additions.push('<meta name="twitter:image:alt" content="' + alt + '">');
  }
  return additions.length ? html.replace(tag, () => [tag, ...additions].join("\n    ")) : html;
}

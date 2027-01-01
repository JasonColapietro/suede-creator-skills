// Run with the same Playwright installation as pack-ship preview.
import { createHash } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import { catalogCard } from "./lib/catalog-card.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const asset = file => new URL("../docs/assets/" + file, import.meta.url);
const digest = data => createHash("sha256").update(data).digest("hex");
const logo = "suede-ai-logo-transparent.png";
const mark = fs.readFileSync(asset(logo));
if (digest(mark) !== "83a7ee0317e4debe2e7b076c20ba067feb76a587f9e829dc6310ae4be4b44dfa") {
  throw new Error("Approved Suede mark hash mismatch");
}
const font = "fonts/geist-var-latin.woff2";
const geist = fs.readFileSync(asset(font));
const svg = catalogCard();
const art = svg.replace(logo, "data:image/png;base64," + mark.toString("base64"))
  .replace(font, "data:font/woff2;base64," + geist.toString("base64"));
const browser = await chromium.launch({ channel: process.env.SUEDE_CHROME_CHANNEL });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, offline: true });
  await page.setContent('<!doctype html><style>body{margin:0}svg{display:block}</style>' + art);
  await page.evaluate(async () => {
    const faces = await document.fonts.load("600 70px Geist");
    if (!faces.length) throw new Error("Missing catalog font");
    const mark = new Image();
    mark.src = document.querySelector("#suede-mark image").href.baseVal;
    await mark.decode();
  });
  const png = await page.screenshot();
  const outputs = { "og-image-v2.svg": svg, "og-image-v2.png": png, "og-image-cypherpunk.png": png };
  for (const [file, content] of Object.entries(outputs)) fs.writeFileSync(asset(file), content);
  const entries = Object.entries({ [logo]: mark, [font]: geist, ...outputs });
  const hashes = Object.fromEntries(entries.map(([file, data]) => ["assets/" + file, digest(data)]));
  fs.writeFileSync(new URL("./social-card-digests.json", import.meta.url), JSON.stringify(hashes, null, 2) + "\n");
} finally {
  await browser.close();
}

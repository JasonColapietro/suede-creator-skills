// Visit counting for skills.suedeai.ai, added at build time. The script is
// deployment/visit-count.js, served from the site's own origin. Every page that
// loads it also says so in the footer. suedeai.directory has its own analytics
// and does not use this.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isReaderPage } from "./email-capture.mjs";

export const VISIT_SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "deployment", "visit-count.js");
export const VISIT_PATH = "/visit-count.js";
const TAG = `<script src="${VISIT_PATH}" defer></script>`;
const NOTE = `<p data-visit-note style="max-width:62ch;margin:20px auto 0;padding:0 16px;font-size:13px;line-height:1.6;text-align:center">` +
  "We count page visits and copied install commands with Vercel Web Analytics, without cookies or names. " +
  "Turn on Do Not Track or Global Privacy Control and we count nothing. " +
  `<a href="https://suedeai.ai/privacy" target="_blank" rel="noopener" style="text-decoration:underline">What gets recorded</a></p>`;

export function withVisitCount(html) {
  if (!isReaderPage(html) || html.includes(TAG)) return html;
  const end = ["</footer>", "</main>"].map(tag => html.lastIndexOf(tag)).find(at => at >= 0);
  if (end === undefined) throw new Error("A page that counts visits needs a footer or main element for the privacy note");
  html = html.slice(0, end) + NOTE + "\n" + html.slice(end);
  return html.replace("</head>", () => TAG + "\n</head>");
}

export function copyVisitScript(out) {
  fs.copyFileSync(VISIT_SCRIPT, path.join(out, VISIT_PATH.slice(1)));
}

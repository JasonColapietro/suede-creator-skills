// Email sign-up on both sites built from this repository.
//
// The sign-up script is the shared Suede one, kept byte for byte in
// deployment/email-signup.js and served from each site's own origin at
// /email-signup.js. It posts to Suede's shared list; nothing here changes that.
//
//   - Every page gets the floating card: one <script> tag before </head>. The
//     card never blocks the page and one press closes it.
//   - Pages with a <main> get an always-visible inline form just before </main>
//     (above the footer). Where the site already gives something away for free,
//     the form hands it over once the address is saved: the S-Tier PDF on the
//     book, the grade data on State of Agent Skills. Those files stay linked as
//     before; the form only adds a way to get them with the weekly email.
//
// Nothing under docs/ is modified; the builds call these on the way out.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const SIGNUP_SCRIPT = path.join(ROOT, "deployment", "email-signup.js");
export const SIGNUP_PATH = "/email-signup.js";
const PRIVACY = "https://suedeai.ai/privacy";
const WEEKLY_TITLE = "Get the week's top new agent skills by email";
const WEEKLY_BODY = "One short weekly email with the new and rising agent skills for Claude Code, Codex and Cursor, graded. Free, unsubscribe any time.";

const SITES = {
  "suedeai.directory": {
    name: "Suede Skills Directory",
    cta: "Send me the weekly skills",
    // Listing owners sign in under /maker/ with a cookie the page cannot read.
    skip: "/sign-in*, /signin*, /sign-up*, /signup*, /login*, /log-in*, /register*, /join*, /auth/*, /account*, /checkout*, */login, */login/*, /maker/*",
  },
  "skills.suedeai.ai": {
    name: "Suede Skills",
    cta: "Send me the weekly skills",
  },
};

const esc = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const attrs = obj => Object.entries(obj).filter(([, v]) => v != null).map(([k, v]) => ` data-${k}="${esc(v)}"`).join("");

export function signupTag(site) {
  const s = SITES[site];
  if (!s) throw new Error(`No email sign-up settings for ${site}`);
  return `<script src="${SIGNUP_PATH}" defer${attrs({ site, name: s.name, privacy: PRIVACY, title: WEEKLY_TITLE, body: WEEKLY_BODY, cta: s.cta, skip: s.skip })}></script>`;
}

export function inlineForm(form) {
  const { source, title = WEEKLY_TITLE, body = WEEKLY_BODY, cta = "Send me the weekly skills", rewardUrl, rewardLabel } = form;
  return `<div data-email-signup-inline${attrs({ source, title, body, cta, "reward-url": rewardUrl, "reward-label": rewardLabel })}></div>`;
}

// Pages that are not pages a reader lands on: verification files, social
// card templates, redirect stubs.
export function isReaderPage(html) {
  return html.includes("</head>") && !/http-equiv="refresh"/i.test(html) && /<body\b/i.test(html);
}

export function addCard(html, site) {
  if (!isReaderPage(html) || html.includes(`src="${SIGNUP_PATH}"`)) return html;
  const i = html.indexOf("</head>");
  return `${html.slice(0, i)}${signupTag(site)}\n${html.slice(i)}`;
}

const BOOK_PDF = "/book/s-tier.pdf";
const BOOK_REWARD = {
  rewardUrl: BOOK_PDF,
  rewardLabel: "Download S-Tier (PDF)",
};

// Which inline form a skills.suedeai.ai page gets, by its path under docs/.
export function skillsForm(rel) {
  if (rel === "404.html" || rel.startsWith("assets/")) return null;
  if (rel === "index.html") return { source: "home" };
  if (rel === "book/index.html") return {
    source: "free-book", title: "Get S-Tier free, plus the weekly skills email",
    body: "Download the S-Tier PDF and get the week's top new agent skills by email. Free, unsubscribe any time.",
    cta: "Send me the book", ...BOOK_REWARD,
  };
  if (rel.startsWith("book/")) return {
    source: "free-chapter", title: "Take the whole book with you",
    body: "Get S-Tier as one PDF, plus the week's top new agent skills by email. Free, unsubscribe any time.",
    cta: "Send me the book", ...BOOK_REWARD,
  };
  if (rel === "blog/index.html") return { source: "blog" };
  if (rel.startsWith("blog/")) return { source: "article-end" };
  if (rel === "skills/index.html") return { source: "skills-catalog" };
  if (rel.startsWith("skills/")) return { source: "skill-page" };
  if (rel === "open-geo/index.html") return { source: "open-geo" };
  return { source: "page" };
}

// Which inline form a suedeai.directory page gets, by its path under docs/directory/.
export function directoryForm(rel, html) {
  if (rel === "404.html" || rel.startsWith("maker/")) return null;
  if (rel === "index.html") return { source: "home" };
  if (rel === "state-of-agent-skills/index.html") return {
    source: "state-of-agent-skills-data", title: "Get the State of Agent Skills grade data",
    body: "Download the grade data (CSV) and get the week's top new agent skills by email. Free, unsubscribe any time.",
    cta: "Send me the data", rewardUrl: "/state-of-agent-skills/grades.csv", rewardLabel: "Download the grade data (CSV)",
  };
  if (rel.startsWith("rising/")) return { source: "rising" };
  if (html.includes('href="report.json"')) return { source: "skill-detail" };
  if (html.includes('href="collection.json"')) return { source: "repo" };
  return { source: "listing" };
}

// Where the form goes: above the existing free download on a download page,
// otherwise at the end of the page's main content, above the footer.
const ANCHORS = {
  "free-book": /<p><a class="button" href="the-competence-gap\.html">/,
  "state-of-agent-skills-data": /<section class="panel"><h2>How the grades fall<\/h2>/,
};

export function addInline(html, form) {
  if (!form || !isReaderPage(html) || html.includes("data-email-signup-inline")) return html;
  const tag = inlineForm(form);
  const anchor = ANCHORS[form.source];
  const m = anchor && html.match(anchor);
  if (m) return html.slice(0, m.index) + tag + "\n      " + html.slice(m.index);
  const i = html.lastIndexOf("</main>");
  if (i < 0) return html;
  return `${html.slice(0, i)}${tag}\n    ${html.slice(i)}`;
}

export function withEmailCapture(html, site, form) {
  return addCard(addInline(html, form), site);
}

export function copySignupScript(out) {
  fs.copyFileSync(SIGNUP_SCRIPT, path.join(out, SIGNUP_PATH.slice(1)));
}

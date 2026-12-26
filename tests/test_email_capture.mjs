// Email sign-up on suedeai.directory and skills.suedeai.ai: the shared Suede
// script served from each site's own origin, the card on every page and inline
// forms on content pages, with the existing free downloads as lead magnets.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildSkills } from "../scripts/build-vercel.mjs";
import { build as buildDirectory } from "../scripts/build-directory-site.mjs";
import { addCard, addInline, inlineForm, signupTag, SIGNUP_SCRIPT } from "../scripts/email-capture.mjs";

const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf8");
const tmp = name => fs.mkdtempSync(path.join(os.tmpdir(), name));
const CARD = '<script src="/email-signup.js" defer';

function htmlFiles(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return htmlFiles(p, base);
    return e.name.endsWith(".html") ? [path.relative(base, p).split(path.sep).join("/")] : [];
  });
}

test("the card tag names the site, the brand and the privacy policy, and is added once", () => {
  for (const site of ["suedeai.directory", "skills.suedeai.ai"]) {
    const tag = signupTag(site);
    assert.match(tag, new RegExp(`data-site="${site.replace(/\./g, "\\.")}"`));
    assert.match(tag, /data-name="Suede Skills/);
    assert.match(tag, /data-privacy="https:\/\/suedeai\.ai\/privacy"/);
    assert.doesNotMatch(tag, /Suede AI/);
  }
  const page = "<html><head><title>x</title></head><body><main><p>x</p></main></body></html>";
  const once = addCard(page, "suedeai.directory");
  assert.equal(once.split(CARD).length, 2);
  assert.equal(addCard(once, "suedeai.directory"), once);
  assert.equal(addCard('<meta http-equiv="refresh" content="0; url=/"></head><body>', "suedeai.directory").includes(CARD), false);
  const inline = addInline(page, { source: "home" });
  assert.ok(inline.indexOf("data-email-signup-inline") < inline.indexOf("</main>"));
  assert.equal(addInline(inline, { source: "home" }), inline);
  assert.match(inlineForm({ source: "x", rewardUrl: "/a.pdf", rewardLabel: "A" }), /data-reward-url="\/a\.pdf" data-reward-label="A"/);
});

test("the directory build ships the script byte for byte and puts the card on every page", () => {
  const out = tmp("dir-signup-");
  buildDirectory(out);
  assert.deepEqual(fs.readFileSync(path.join(out, "email-signup.js")), fs.readFileSync(SIGNUP_SCRIPT));
  const missing = htmlFiles(out).filter(rel => {
    const html = read(out, rel);
    if (/http-equiv="refresh"/i.test(html) || !/<body\b/i.test(html) || rel.startsWith("assets/")) return false;
    return html.split(CARD).length !== 2;
  });
  assert.deepEqual(missing, []);
  assert.match(read(out, "index.html"), /data-email-signup-inline data-source="home"/);
  assert.match(read(out, "rising/index.html"), /data-email-signup-inline data-source="rising"/);
  assert.match(read(out, "resend/resend-skills/react-email/index.html"), /data-email-signup-inline data-source="skill-detail"/);
  assert.match(read(out, "developer-tools/index.html"), /data-email-signup-inline data-source="listing"/);
  const state = read(out, "state-of-agent-skills/index.html");
  assert.match(state, /data-reward-url="\/state-of-agent-skills\/grades\.csv"/);
  assert.ok(fs.existsSync(path.join(out, "state-of-agent-skills/grades.csv")));
  assert.ok(state.indexOf("data-email-signup-inline") < state.indexOf('href="grades.csv" download'), "form sits above the existing download");
  // Listing owners' sign-in pages keep the card away and get no inline form.
  assert.match(read(out, "maker/index.html"), /data-skip="[^"]*\/maker\/\*"/);
  assert.doesNotMatch(read(out, "maker/index.html"), /data-email-signup-inline/);
});

test("the skills build puts the card on every page and gives the S-Tier PDF to book readers", () => {
  const out = tmp("skills-signup-");
  buildSkills(out);
  assert.deepEqual(fs.readFileSync(path.join(out, "email-signup.js")), fs.readFileSync(SIGNUP_SCRIPT));
  const missing = htmlFiles(out).filter(rel => {
    const html = read(out, rel);
    if (/http-equiv="refresh"/i.test(html) || !/<body\b/i.test(html) || rel.startsWith("assets/")) return false;
    return html.split(CARD).length !== 2;
  });
  assert.deepEqual(missing, []);
  assert.match(read(out, "index.html"), /data-email-signup-inline data-source="home"/);
  assert.match(read(out, "open-geo/index.html"), /data-email-signup-inline data-source="open-geo"/);
  assert.match(read(out, "skills/suede-seo-audit.html"), /data-email-signup-inline data-source="skill-page"/);
  assert.match(read(out, "blog/why-breadth-is-free.html"), /data-email-signup-inline data-source="article-end"/);
  const book = read(out, "book/index.html");
  assert.match(book, /data-source="free-book"[^>]*data-reward-url="\/book\/s-tier\.pdf"/);
  assert.ok(book.indexOf("data-email-signup-inline") < book.indexOf('href="s-tier.pdf" download'), "form sits above the existing download");
  assert.match(read(out, "book/the-rules.html"), /data-source="free-chapter"[^>]*data-reward-url="\/book\/s-tier\.pdf"/);
  assert.ok(fs.existsSync(path.join(out, "book/s-tier.pdf")));
});

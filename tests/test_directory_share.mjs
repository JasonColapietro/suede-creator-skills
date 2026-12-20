// Every public Suede Skills Directory page carries one share row: the system
// share sheet where the browser has one (Messages, WhatsApp, Mail...), plain
// links to X, LinkedIn, Facebook, Messages (sms:) and email, and Copy link,
// all pointing at the page's own suedeai.directory address. Shared links need
// preview tags, so the same pages must carry Open Graph and Twitter card tags.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { build } from "../scripts/build-directory-site.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dirRoot = path.join(root, "docs", "directory");
const NEW = "https://suedeai.directory";

function htmlFiles(dir, base = dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...htmlFiles(p, base));
    else if (e.name.endsWith(".html")) out.push(path.relative(base, p).split(path.sep).join("/"));
  }
  return out;
}

const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].slice(1).map((m) => [m[1], m[2] === undefined ? "" : decode(m[2])]));
const meta = (html, key, value) => (html.match(new RegExp(`<meta ${key}="${value}" content="([^"]*)"`)) || [])[1];

// Pages with no address worth sharing: the maker workspace (private, signed-in
// tool, noindex), Google's ownership proofs, the raw social-card templates
// and the personal Saved list.
const EXEMPT = [/^maker\//, /^google[0-9a-f]+\.html$/, /^assets\/social\//, /^saved\/index\.html$/, /^404\.html$/];
const exempt = (rel) => EXEMPT.some((re) => re.test(rel));

// A consolidated task shortlist leaves a redirect stub at its old address
// (noindex, canonical on the owner topic, zero-delay refresh): the address it
// would share is the owner's, which carries its own share row.
const isRedirectStub = (file) => /<meta http-equiv="refresh" content="0; url=/.test(fs.readFileSync(file, "utf8"));
const pages = htmlFiles(dirRoot).filter((rel) => !exempt(rel) && !isRedirectStub(path.join(dirRoot, rel)));

test("every directory page has exactly one complete share row for its own address", () => {
  assert.ok(pages.length > 1000, `expected the full directory, found ${pages.length} pages`);
  for (const rel of pages) {
    const html = fs.readFileSync(path.join(dirRoot, rel), "utf8");
    const canonical = (html.match(/<link rel="canonical" href="([^"]+)">/) || [])[1];
    assert.ok(canonical, `${rel}: no canonical address`);
    const rows = [...html.matchAll(/<div class="share" data-share[^>]*>([\s\S]*?)<\/div>/g)];
    assert.equal(rows.length, 1, `${rel}: ${rows.length} share rows`);
    const [whole, inner] = rows[0];
    const open = attrs(whole.match(/<div[^>]*>/)[0]);
    assert.equal(open.role, "group", `${rel}: share row is not a labelled group`);
    assert.equal(open["aria-label"], "Share this page", `${rel}: share row label`);

    const native = inner.match(/<button[^>]*data-share-native[^>]*>/);
    assert.ok(native, `${rel}: no native share button`);
    const n = attrs(native[0]);
    assert.ok("hidden" in n, `${rel}: native share button must ship hidden for browsers without navigator.share`);
    assert.equal(n["data-share-url"], canonical, `${rel}: native share URL`);
    assert.ok(n["data-share-title"], `${rel}: native share has no text`);
    assert.ok(n["aria-label"], `${rel}: native share button has no accessible name`);

    const links = Object.fromEntries([...inner.matchAll(/<a\b([^>]*)>([^<]+)<\/a>/g)].map((m) => [m[2], attrs(`<a ${m[1]}>`)]));
    assert.deepEqual(Object.keys(links), ["X", "LinkedIn", "Facebook", "Messages", "Email"], `${rel}: share targets`);
    for (const [label, a] of Object.entries(links)) {
      assert.match(a["aria-label"] || "", new RegExp(`^Share .*${label === "Email" ? "email" : label}`), `${rel}: ${label} link name`);
      const web = /^https:/.test(a.href);
      assert.equal(a.target === "_blank", web, `${rel}: ${label} target`);
      if (web) assert.equal(a.rel, "noopener", `${rel}: ${label} rel`);
    }
    const q = (href) => new URL(href).searchParams;
    assert.equal(q(links.X.href).get("url"), canonical, `${rel}: X url`);
    assert.ok(q(links.X.href).get("text"), `${rel}: X text`);
    assert.equal(q(links.LinkedIn.href).get("url"), canonical, `${rel}: LinkedIn url`);
    assert.equal(q(links.Facebook.href).get("u"), canonical, `${rel}: Facebook url`);
    assert.match(links.Messages.href, /^sms:\?&body=/, `${rel}: Messages link`);
    assert.ok(decodeURIComponent(links.Messages.href.split("body=")[1]).endsWith(` ${canonical}`), `${rel}: Messages body lacks the address`);
    assert.match(links.Email.href, /^mailto:\?subject=[^&]+&body=/, `${rel}: Email link`);
    assert.ok(decodeURIComponent(links.Email.href.split("body=")[1]).endsWith(` ${canonical}`), `${rel}: Email body lacks the address`);

    const copy = (inner.match(/data-copy-url="([^"]*)"/) || [])[1];
    assert.equal(copy && decode(copy), canonical, `${rel}: copy link`);
    assert.ok(canonical.startsWith(`${NEW}/`), `${rel}: shares ${canonical}, not a suedeai.directory address`);
  }
});

test("every shareable directory page carries link-preview tags", () => {
  for (const rel of pages) {
    const html = fs.readFileSync(path.join(dirRoot, rel), "utf8");
    for (const [k, v] of [["property", "og:title"], ["property", "og:description"], ["property", "og:url"], ["property", "og:image"], ["name", "twitter:title"], ["name", "twitter:description"], ["name", "twitter:image"]]) {
      assert.ok(meta(html, k, v), `${rel}: no ${v}`);
    }
    assert.equal(meta(html, "name", "twitter:card"), "summary_large_image", `${rel}: twitter:card`);
  }
});

test("the served suedeai.directory site has a share row on every public page", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "directory-share-"));
  try {
    build(out, { env: {} });
    const served = htmlFiles(out).filter((rel) => !exempt(rel) && !isRedirectStub(path.join(out, rel)));
    assert.ok(served.length >= pages.length, "the site build dropped pages");
    const missing = served.filter((rel) => !/<div class="share" data-share /.test(fs.readFileSync(path.join(out, rel), "utf8")));
    assert.deepEqual(missing, [], "pages without a share row");
    for (const rel of served) {
      const html = fs.readFileSync(path.join(out, rel), "utf8");
      const alt = meta(html, "property", "og:image:alt");
      assert.ok(alt, rel + ": no description for the preview image");
      assert.equal(meta(html, "name", "twitter:image:alt"), alt, rel);
      assert.match(meta(html, "property", "og:image") || "", /^https:\/\/suedeai\.directory\//, `${rel}: og:image is not served from suedeai.directory`);
    }
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});

// directory.js against a minimal DOM: the native button appears only where
// navigator.share exists, sends the page's title and address, ignores a
// dismissed sheet and falls back to Copy link on any other failure.
function runScript({ share }) {
  const el = (data, extra = {}) => ({ dataset: data, hidden: true, textContent: "", listeners: {}, addEventListener(t, f) { this.listeners[t] = f; }, ...extra });
  const copy = el({ copyUrl: `${NEW}/top/` }, { clicks: 0, click() { this.clicks++; } });
  const native = el({ shareUrl: `${NEW}/top/`, shareTitle: "Top 100 Agent Skills" });
  native.parentElement = { querySelector: (s) => (s === "[data-copy-url]" ? copy : null) };
  const document = {
    title: "fallback",
    querySelectorAll: (s) => (s === "[data-share-native]" ? [native] : []),
    querySelector: () => null,
    getElementById: () => null,
    addEventListener() {},
    createElement: () => el({}),
  };
  const navigator = share ? { share } : {};
  const window = { localStorage: { getItem: () => null, setItem() {} }, addEventListener() {}, matchMedia: () => ({ matches: false }) };
  const ctx = { document, navigator, window, location: { href: `${NEW}/top/`, hash: "", search: "" }, history: { replaceState() {} }, setTimeout, clearTimeout, URL, URLSearchParams, console };
  vm.runInNewContext(fs.readFileSync(path.join(root, "docs", "assets", "directory.js"), "utf8"), ctx);
  return { native, copy };
}

test("the native share button stays hidden without navigator.share", () => {
  const { native } = runScript({ share: null });
  assert.equal(native.hidden, true);
  assert.equal(native.listeners.click, undefined);
});

test("the native share button opens the share sheet with the page's text and address", async () => {
  const calls = [];
  const { native, copy } = runScript({ share: async (data) => { calls.push(data); } });
  assert.equal(native.hidden, false);
  await native.listeners.click();
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [{ title: "Top 100 Agent Skills", text: "Top 100 Agent Skills", url: `${NEW}/top/` }]);
  assert.equal(copy.clicks, 0);
});

test("a dismissed share sheet does nothing; a failed one falls back to Copy link", async () => {
  const dismissed = runScript({ share: async () => { const e = new Error("closed"); e.name = "AbortError"; throw e; } });
  await dismissed.native.listeners.click();
  assert.equal(dismissed.copy.clicks, 0);
  const failed = runScript({ share: async () => { throw new Error("not allowed"); } });
  await failed.native.listeners.click();
  assert.equal(failed.copy.clicks, 1);
});

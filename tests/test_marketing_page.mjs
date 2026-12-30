// docs/marketing.html lists the suede-marketing plugin. The list, its ItemList
// markup and the counts come from mcp/catalog.json.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { marketingLanes, renderMarketing } from "../scripts/build-marketing-page.mjs";

const read = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");
const catalog = JSON.parse(read("mcp/catalog.json"));
const html = read("docs/marketing.html");
const plugin = JSON.parse(read(".claude-plugin/marketplace.json")).plugins.find((p) => p.name === "suede-marketing");
const names = plugin.skills.map((s) => s.split("/").pop()).sort();

test("the page lists every skill the plugin installs, once, and matches its markup", () => {
  const listed = [...html.slice(html.indexOf("<section id=\"skills\"")).matchAll(/<a class="link-row" href="skills\/([a-z0-9-]+)\.html">/g)].map((m) => m[1]);
  assert.deepEqual([...listed].sort(), names);
  const [, ld] = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  const list = JSON.parse(ld).mainEntity;
  assert.equal(list.numberOfItems, names.length);
  assert.deepEqual(list.itemListElement.map((i) => i.url), listed.map((n) => `https://skills.suedeai.ai/skills/${n}.html`));
  assert.equal(renderMarketing(html, catalog), html, "Run: node scripts/build-marketing-page.mjs");
});

test("every page that counts the marketing skills gives the plugin's number", () => {
  for (const [rel, re] of [
    ["docs/marketing.html", /<title>[^<]*?(\d+) Skills/],
    ["docs/index.html", /href="marketing\.html"[^>]*>(\d+) marketing skills/],
    ["docs/skills/index.html", /href="\.\.\/marketing\.html">.*?<span class="pack-skill-count">(\d+) skills/],
  ]) assert.equal(Number(read(rel).match(re)?.[1]), names.length, rel);
});

test("a marketing skill with no lane stops the build", () => {
  const broken = structuredClone(catalog);
  broken.skills.find((s) => s.name === "suede-ads").lane = "Unknown";
  assert.throws(() => marketingLanes(broken), /places \d+ of \d+/);
});

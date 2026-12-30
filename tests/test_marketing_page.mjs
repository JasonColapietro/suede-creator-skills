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

test("only marked counts follow the plugin, so the page can name another pack's size", () => {
  const other = html.replace("</main>", "<p>The full pack has 999 skills.</p></main>");
  const stale = other.replaceAll("<span data-marketing-count>56</span>", "<span data-marketing-count>12</span>").replace(/<title>[^<]*<\/title>/, (t) => t.replace(/\d+ Skills/, "12 Skills"));
  assert.notEqual(stale, other);
  const built = renderMarketing(stale, catalog);
  assert.ok(built.includes("The full pack has 999 skills."));
  assert.ok(!built.includes("<span data-marketing-count>12</span>"));
  assert.equal(Number(built.match(/<title>[^<]*?(\d+) Skills/)[1]), names.length);
});

test("the page credits as many adapted skills as NOTICE.md does", () => {
  const notice = read("NOTICE.md");
  const listed = (heading, re) => {
    const section = notice.split(/^## /m).find((s) => s.startsWith(`${heading}\n`));
    return [...new Set([...section.matchAll(re)].map((m) => m[1]))].filter((n) => names.includes(n));
  };
  assert.equal(Number(html.match(/Suede adapted (\d+) of the/)[1]), listed("marketingskills", /`(suede-[a-z0-9-]+)`/g).length);
  assert.deepEqual(listed("partnerships-skills", /`skills\/(suede-[a-z0-9-]+)\/`/g), ["suede-influencer-outreach"]);
  assert.match(html, /Suede Influencer Outreach from <a [^>]*partnerships-skills/);
});

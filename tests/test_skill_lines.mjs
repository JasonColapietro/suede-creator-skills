import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { catalogPageWithLines, homePageWithLines, lineProblems, MAX_LINE, readmeWithLines } from "../scripts/build-skill-lines.mjs";

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const catalog = JSON.parse(read("mcp/catalog.json"));

test("every skill has its own short line, and every surface shows it", () => {
  assert.deepEqual(lineProblems(catalog.skills), []);
  assert.equal(readmeWithLines(read("README.md"), catalog), read("README.md"));
  assert.equal(catalogPageWithLines(read("docs/skills/index.html"), catalog.skills), read("docs/skills/index.html"));
  assert.equal(homePageWithLines(read("docs/index.html"), catalog.skills), read("docs/index.html"));
});

test("a changed line reaches the README, the catalog page and the homepage", () => {
  const line = "Tell me <what> & why.";
  const skills = catalog.skills.map((s) => (s.name === "suede-copy" ? { ...s, line } : s));
  assert.ok(readmeWithLines(read("README.md"), { ...catalog, skills }).includes(`| ${line} |`));
  for (const html of [catalogPageWithLines(read("docs/skills/index.html"), skills), homePageWithLines(read("docs/index.html"), skills)]) {
    assert.equal(html.split("Tell me &lt;what&gt; &amp; why.").length, 2);
  }
});

test("missing, long, dashed, unfinished and repeated lines are reported", () => {
  const problems = lineProblems([
    { name: "a" },
    { name: "b", line: `${"x".repeat(MAX_LINE)}.` },
    { name: "c", line: "One \u2014 two." },
    { name: "d", line: "No period" },
    { name: "e", line: "Same." },
    { name: "f", line: "Same." },
  ]);
  assert.deepEqual(problems.map((p) => p.split(":")[0]), ["a", "b", "c", "d", "f"]);
});

test("a skill with no catalog row stops the build", () => {
  assert.throws(() => catalogPageWithLines(read("docs/skills/index.html"), [...catalog.skills, { name: "suede-new", line: "New." }]), /no row for suede-new/);
});

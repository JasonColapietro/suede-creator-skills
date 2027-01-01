// The skills-only upload for the OpenAI plugin directory, and the Claude
// directory icon. See scripts/build-openai-plugin.mjs and directory/plugin-distribution.md.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildManifest, verifyManifest, verifyStage, stage } from "../scripts/build-openai-plugin.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const codex = JSON.parse(fs.readFileSync(path.join(ROOT, ".codex-plugin", "plugin.json"), "utf8"));

test("the repo's Codex manifest is not itself a valid skills-only upload", () => {
  // Guards the reason the builder exists: the source ships a local MCP server.
  const problems = verifyManifest(codex);
  assert.ok(problems.some((p) => p.startsWith("mcpServers")), problems.join("; "));
});

test("the built manifest drops MCP, keeps the listing fields and adds a support URL", () => {
  const manifest = buildManifest(codex);
  assert.deepEqual(verifyManifest(manifest), []);
  assert.equal(manifest.mcpServers, undefined);
  assert.ok(!manifest.interface.capabilities.some((c) => /^mcp$/i.test(c)));
  assert.match(manifest.interface.supportURL, /^https:\/\//);
  assert.equal(manifest.version, codex.version);
  assert.equal(codex.mcpServers !== undefined, true, "builder must not mutate the source manifest");
});

test("the staged upload has every skill, its assets and no MCP config", () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "suede-openai-test-"));
  try {
    const target = path.join(base, "suede-skills");
    stage(target);
    assert.deepEqual(verifyStage(target), []);
    const staged = fs.readdirSync(path.join(target, "skills")).sort();
    const source = fs.readdirSync(path.join(ROOT, "skills")).sort();
    assert.deepEqual(staged, source);
    assert.ok(!fs.existsSync(path.join(target, ".mcp.json")));
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test("the Claude plugin manifest names a square icon of 512 to 2048 px under 2 MB", () => {
  // The Claude directory portal locks the listing icon the first time the plugin is saved.
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, ".claude-plugin", "plugin.json"), "utf8"));
  assert.ok(manifest.icon, "plugin.json has no icon");
  const file = path.join(ROOT, manifest.icon);
  const bytes = fs.readFileSync(file);
  assert.equal(bytes.subarray(1, 4).toString(), "PNG");
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  assert.equal(width, height);
  assert.ok(width >= 512 && width <= 2048, `icon is ${width}px`);
  assert.ok(bytes.length < 2 * 1024 * 1024);
});

test("the public subtitle fits the directory and rejects overlong replacements", () => {
  const manifest = buildManifest(codex);
  assert.ok(manifest.interface.shortDescription.length <= 30);
  manifest.interface.shortDescription = "a".repeat(31);
  assert.ok(verifyManifest(manifest).some(p => p.includes("shortDescription")));
});

test("rejects invalid YAML, empty instructions and oversized skill descriptions", () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "suede-invalid-"));
  try {
    const target = path.join(temp, "package");
    stage(target);
    const file = path.join(target, "skills", "suede-seo-audit", "SKILL.md");
    for (const [description, body] of [["[invalid", "Audit"], ["short", ""], ["x".repeat(1025), "Audit"]]) {
      fs.writeFileSync(file, `---\nname: suede-seo-audit\ndescription: ${description}\n---\n${body}`);
      assert.ok(verifyStage(target).some(p => p.includes("suede-seo-audit")));
    }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

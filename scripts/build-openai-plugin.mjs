#!/usr/bin/env node
// Stage and zip the skills-only upload for the OpenAI plugin directory
// (platform.openai.com/plugins, "Create plugin" > "Skills only").
//
// The rules come from developers.openai.com/plugins/deploy/submission (2027-01-01):
//   - a skills-only upload carries no MCP config: drop `mcpServers`, `.mcp.json`, `apps`
//   - lifecycle hooks must be removed
//   - the Codex manifest needs name, version, description, author.name and an
//     `interface` with displayName, shortDescription, longDescription,
//     developerName, category, capabilities, logo and composerIcon
//   - every skill is skills/<name>/SKILL.md with name and description
//
// Usage:
//   node scripts/build-openai-plugin.mjs            stage into dist/openai-plugin/ (gitignored) and write the zip
//   node scripts/build-openai-plugin.mjs --check    stage into a temp dir and verify, write nothing
//
// The zip is the file to upload. Nothing here submits anything.

import { load } from "js-yaml";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");

const REQUIRED_INTERFACE = [
  "displayName",
  "shortDescription",
  "longDescription",
  "developerName",
  "category",
  "capabilities",
  "logo",
  "composerIcon",
];
const DROPPED_KEYS = ["mcpServers", "apps", "hooks"];
const SUPPORT_URL = "https://github.com/JasonColapietro/suede-creator-skills/issues";
const ROOT_FILES = ["LICENSE", "NOTICE.md"];

export function buildManifest(source) {
  const manifest = structuredClone(source);
  delete manifest.documentationUrl;
  for (const key of DROPPED_KEYS) delete manifest[key];
  manifest.description = "Audit websites for search visibility, review code changes, and plan marketing campaigns with Suede Skills.";
  manifest.interface = {
    ...manifest.interface,
    shortDescription: "SEO, AI search and code review",
    longDescription: "Suede Skills helps founders, marketers and developers improve how customers find their sites. Audit a page for SEO and AI search visibility, rewrite conversion copy, or review a code change for release risks. Get prioritized fixes with evidence and next steps. Provide a URL, page text or project files to start. Live checks require access to the site, and some workflows need a local runtime or a connected account.",
    capabilities: ["SEO audits", "AI search visibility", "Conversion copy", "Code review", "Campaign planning"],
    defaultPrompt: [
      "Audit this page for SEO and AI search visibility. Rank the fixes by impact.",
      "Rewrite my landing page headline and explain the change.",
      "Review this code change and identify any release blockers.",
    ],
  };
  manifest.keywords = ["seo", "ai-search", "marketing", "conversion-copy", "code-review"];
  if (!manifest.interface.supportURL) manifest.interface.supportURL = SUPPORT_URL;
  return manifest;
}

export function verifyManifest(manifest) {
  const problems = [];
  for (const key of ["name", "version", "description"]) {
    if (typeof manifest[key] !== "string" || !manifest[key].trim()) problems.push(`missing ${key}`);
  }
  if (!manifest.author?.name) problems.push("missing author.name");
  for (const key of DROPPED_KEYS) {
    if (key in manifest) problems.push(`${key} must not ship in a skills-only upload`);
  }
  const ui = manifest.interface ?? {};
  if ([...(ui.capabilities ?? []), ...(manifest.keywords ?? [])].some((v) => /^mcp$/i.test(v))) {
    problems.push("a skills-only listing must not advertise MCP");
  }
  for (const [key, max] of Object.entries({ displayName: 30, shortDescription: 30, longDescription: 4000, developerName: 80 })) {
    if (typeof ui[key] !== "string" || !ui[key].trim() || ui[key].length > max) {
      problems.push(`interface.${key} must contain 1 to ${max} characters`);
    }
  }
  for (const key of REQUIRED_INTERFACE) {
    const value = ui[key];
    if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) {
      problems.push(`missing interface.${key}`);
    }
  }
  return problems;
}

export function verifyStage(stage) {
  const problems = [];
  const manifestPath = path.join(stage, ".codex-plugin", "plugin.json");
  if (!fs.existsSync(manifestPath)) return [".codex-plugin/plugin.json missing"];
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  problems.push(...verifyManifest(manifest));
  for (const key of ["logo", "composerIcon"]) {
    const rel = manifest.interface?.[key];
    if (rel && !fs.existsSync(path.join(stage, rel))) problems.push(`interface.${key} file ${rel} not in the upload`);
  }
  for (const rel of manifest.interface?.screenshots ?? []) {
    if (!fs.existsSync(path.join(stage, rel))) problems.push(`screenshot ${rel} not in the upload`);
  }
  for (const banned of [".mcp.json", "mcp.json", "hooks", ".claude-plugin"]) {
    if (fs.existsSync(path.join(stage, banned))) problems.push(`${banned} must not ship in a skills-only upload`);
  }
  const skillsDir = path.join(stage, "skills");
  const skills = fs.existsSync(skillsDir) ? fs.readdirSync(skillsDir) : [];
  if (skills.length === 0) problems.push("no skills staged");
  const seen = new Set();
  for (const name of skills) {
    const file = path.join(skillsDir, name, "SKILL.md");
    if (!fs.existsSync(file)) {
      problems.push(`skills/${name}/SKILL.md missing`);
      continue;
    }
    const parts = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(fs.readFileSync(file, "utf8"));
    const label = `skills/${name}/SKILL.md`;
    if (!parts || !parts[2].trim()) {
      problems.push(`${label} needs front matter and instructions`);
      continue;
    }
    try {
      const fm = load(parts[1]);
      if (fm?.name !== name || seen.has(fm.name) || `${manifest.name}:${name}`.length > 64) {
        problems.push(`${label} has an invalid skill identity`);
      }
      seen.add(fm?.name);
      if (typeof fm?.description !== "string" || !fm.description.trim() || fm.description.length > 1024) {
        problems.push(`${label} needs a description of 1 to 1024 characters`);
      }
    } catch (error) {
      problems.push(`${label} has invalid YAML: ${error.message}`);
    }
  }
  return problems;
}

export function stage(target) {
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(path.join(target, ".codex-plugin"), { recursive: true });
  const source = JSON.parse(fs.readFileSync(path.join(ROOT, ".codex-plugin", "plugin.json"), "utf8"));
  const manifest = buildManifest(source);
  fs.writeFileSync(path.join(target, ".codex-plugin", "plugin.json"), JSON.stringify(manifest, null, 2) + "\n");
  // Package only versioned skill files. Never sweep local outputs into the upload.
  const files = execFileSync("git", ["ls-files", "-z", "--", "skills", "licenses"], { cwd: ROOT, encoding: "utf8" });
  for (const rel of files.split("\0").filter(Boolean)) {
    const src = path.join(ROOT, rel);
    if (!fs.lstatSync(src).isFile()) throw new Error(`Expected a regular file: ${rel}`);
    fs.mkdirSync(path.dirname(path.join(target, rel)), { recursive: true });
    fs.copyFileSync(src, path.join(target, rel));
  }
  for (const file of ROOT_FILES) fs.copyFileSync(path.join(ROOT, file), path.join(target, file));
  const assets = [manifest.interface.logo, manifest.interface.composerIcon, ...(manifest.interface.screenshots ?? [])];
  for (const rel of assets.filter(Boolean)) {
    fs.mkdirSync(path.dirname(path.join(target, rel)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, rel), path.join(target, rel));
  }
  return manifest;
}

function main() {
  const base = CHECK ? fs.mkdtempSync(path.join(os.tmpdir(), "suede-openai-")) : path.join(ROOT, "dist", "openai-plugin");
  const target = path.join(base, "suede-skills");
  const manifest = stage(target);
  const problems = verifyStage(target);
  if (problems.length) {
    console.error("OpenAI skills-only upload is not ready:\n- " + problems.join("\n- "));
    process.exit(1);
  }
  const skillCount = fs.readdirSync(path.join(target, "skills")).length;
  if (CHECK) {
    fs.rmSync(base, { recursive: true, force: true });
    console.log(`OpenAI skills-only upload checks pass (${skillCount} skills, version ${manifest.version}).`);
    return;
  }
  const zip = path.join(base, `suede-skills-openai-${manifest.version}.zip`);
  fs.rmSync(zip, { force: true });
  execFileSync("zip", ["-qr", "-X", zip, "suede-skills"], { cwd: base });
  const mb = (fs.statSync(zip).size / 1024 / 1024).toFixed(1);
  console.log(`Wrote ${path.relative(ROOT, zip)} (${skillCount} skills, ${mb} MB). Upload it at platform.openai.com/plugins > Create plugin > Skills only.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();

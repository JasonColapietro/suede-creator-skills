#!/usr/bin/env node
// Keeps every bundled copy of a shared skill file byte-identical to its
// canonical file. Skills install one folder at a time, so each adopting skill
// ships its own copy instead of reading from another skill. Shared files include the collector, layout systems, motion QA, motion defaults and the CSS reader.
//
//   node scripts/sync-collectors.mjs          write the copies
//   node scripts/sync-collectors.mjs --check  exit 1 if any copy has drifted

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const CANONICAL = "skills/suede-reverse-engineer-anyone/scripts/collect.mjs";
export const COPIES = [
  "skills/suede-competitor-profiling/scripts/collect.mjs",
  "skills/suede-prospecting/scripts/collect.mjs",
  "skills/suede-aso/scripts/collect.mjs",
  "skills/suede-customer-research/scripts/collect.mjs",
];

export const LAYOUT_CANONICAL = "skills/suede-design-guides/references/layout-systems.md";
export const LAYOUT_COPIES = ["skills/suede-design/references/layout-systems.md"];

const SHARED = [
  { label: "Motion QA", canonical: "skills/suede-design/references/motion-qa.md",
    copies: ["skills/suede-component-lab/references/motion-qa.md"] },
  { label: "Motion defaults", canonical: "skills/suede-animation-tools/references/motion-defaults.md",
    copies: ["skills/suede-improve-animations/references/motion-defaults.md"] },
  { label: "CSS reader", canonical: "skills/suede-phone-fixes/scripts/css-rules.mjs",
    copies: ["skills/suede-improve-animations/scripts/css-rules.mjs"] },
  { label: "Collector", canonical: CANONICAL, copies: COPIES },
  { label: "Layout systems", canonical: LAYOUT_CANONICAL, copies: LAYOUT_COPIES },
];

export function driftedCopies(root = repoRoot, canonical = CANONICAL, copies = COPIES) {
  const source = fs.readFileSync(path.join(root, canonical));
  return copies.filter((copy) => {
    const target = path.join(root, copy);
    return !fs.existsSync(target) || !fs.readFileSync(target).equals(source);
  });
}

export function main(argv = process.argv.slice(2)) {
  const check = argv.includes("--check");
  let failed = false;
  for (const { label, canonical, copies } of SHARED) {
    const drifted = driftedCopies(repoRoot, canonical, copies);
    if (check) {
      for (const copy of drifted) process.stderr.write(`ERROR: ${copy} differs from ${canonical}\n`);
      if (drifted.length) failed = true;
      else process.stdout.write(`${label} copies current: ${copies.length} ${copies.length === 1 ? "copy" : "copies"} of ${canonical}\n`);
      continue;
    }
    const source = fs.readFileSync(path.join(repoRoot, canonical));
    for (const copy of drifted) {
      fs.mkdirSync(path.dirname(path.join(repoRoot, copy)), { recursive: true });
      fs.writeFileSync(path.join(repoRoot, copy), source);
      process.stdout.write(`wrote ${copy}\n`);
    }
    if (!drifted.length) process.stdout.write(`${label} copies already current.\n`);
  }
  if (failed) process.stderr.write("Edit the canonical file, then run `node scripts/sync-collectors.mjs` to rewrite the copies.\n");
  return failed ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();

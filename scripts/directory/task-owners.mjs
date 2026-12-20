#!/usr/bin/env node
// Tuning aid for the `owner` field in directory/task-pages.json: prints, for
// each published task, the topic that shares the most skills with it, the
// overlap figures and whether the declaration follows TASK_OWNER_RULE.
//
//   node scripts/directory/task-owners.mjs           # table
//   node scripts/directory/task-owners.mjs --check   # exit 1 when a declaration and the rule disagree
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadTopicConfig, planTopics } from "./topics.mjs";
import { loadTaskConfig, planTasks, taskTopicOverlap, isDuplicateOverlap, TASK_OWNER_RULE } from "./task-pages.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "skill";

// Every published task with its best-matching topic and the declared owner.
export function measureTaskOwners(root = repoRoot) {
  const data = JSON.parse(fs.readFileSync(path.join(root, "directory", "skills.json"), "utf8"));
  const categories = new Set(JSON.parse(fs.readFileSync(path.join(root, "directory", "categories.json"), "utf8")).map((c) => c.slug));
  const skills = data.skills.map((c) => {
    const [owner, name] = c.repo.split("/");
    const repoSlug = `${slugify(owner)}/${slugify(name)}`;
    return { ...c, id: `${repoSlug}/${c.slug}`, owner, repo_slug: repoSlug, featured: Boolean(c.featured), lists: data.repos[c.repo].lists };
  });
  const topics = planTopics(loadTopicConfig(path.join(root, "directory", "topics.json"), categories), skills).topics.filter((t) => t.published);
  const tasks = planTasks(loadTaskConfig(path.join(root, "directory", "task-pages.json"), categories), skills).filter((t) => t.published);
  return tasks.map((t) => {
    const ranked = topics.map((topic) => ({ topic: topic.topic.id, ...taskTopicOverlap(t.matches, topic.rows) })).sort((a, b) => b.jaccard - a.jaccard || b.coverage - a.coverage);
    const best = ranked.find(isDuplicateOverlap) || ranked[0];
    const declared = t.job.owner ? ranked.find((r) => r.topic === t.job.owner) || null : null;
    return { id: t.job.id, matches: t.matches.length, owner: t.job.owner || null, declared, best, duplicate: isDuplicateOverlap(best) };
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rows = measureTaskOwners();
  const drift = [];
  console.log(`Rule: consolidate when Jaccard >= ${TASK_OWNER_RULE.minJaccard} or coverage >= ${TASK_OWNER_RULE.minCoverage}.\n`);
  for (const r of rows) {
    const shown = r.declared || r.best;
    const ok = r.owner ? Boolean(r.declared) && isDuplicateOverlap(r.declared) : !r.duplicate;
    if (!ok) drift.push(r.id);
    console.log(`${ok ? " " : "!"} ${r.id.padEnd(16)} ${String(r.matches).padStart(4)} matches  ${(r.owner ? `owner ${r.owner}` : `own page; nearest ${r.best.topic}`).padEnd(42)} jaccard ${shown.jaccard.toFixed(2)}  coverage ${shown.coverage.toFixed(2)}`);
  }
  console.log(`\n${rows.filter((r) => r.owner).length} of ${rows.length} published tasks are consolidated into a topic page.`);
  if (drift.length) console.log(`Declaration and rule disagree for: ${drift.join(", ")}.`);
  if (process.argv.includes("--check") && drift.length) process.exit(1);
}

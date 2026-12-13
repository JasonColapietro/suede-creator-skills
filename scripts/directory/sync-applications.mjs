#!/usr/bin/env node
// Read public application issues only. Never execute submission content.
// Full pagination prevents silent loss as the issue tracker grows.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { importApplications, mergeApplicationHistory, validateApplications } from './applications.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const repo = 'JasonColapietro/suede-creator-skills';
const gh = args => JSON.parse(execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
const metadata = gh(['api', `repos/${repo}`]);
if (metadata.private !== false || metadata.full_name !== repo) throw new Error('Application source must be the canonical public repository');
const pages = gh(['api', '--paginate', '--slurp', `repos/${repo}/issues?state=all&per_page=100`]);
const issues = pages.flat();
// Empty or unexpectedly smaller results need a human check before replacing history.
const target = path.join(root, 'directory/applications.json');
const previous = fs.existsSync(target) ? JSON.parse(fs.readFileSync(target, 'utf8')) : null;
const isGone = number => {
  try { execFileSync('gh', ['api', `repos/${repo}/issues/${number}`], { stdio: 'pipe' }); return false; }
  catch (error) { return /HTTP 404|HTTP 410/.test(String(error.stderr)); }
};
const applications = mergeApplicationHistory(previous, importApplications(issues), isGone);
const data = validateApplications({schema_version: 1, updated: new Date().toISOString().slice(0, 10), applications});
fs.writeFileSync(target, JSON.stringify(data, null, 2) + '\n');
console.log(`Recorded ${data.applications.length} public application issues; no issue bodies or contacts copied.`);

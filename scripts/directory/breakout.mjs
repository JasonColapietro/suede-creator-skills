#!/usr/bin/env node
// Finds the week's breakout agent repositories: created in the last seven days
// and ranked by GitHub stars, for the Rising Skills newsletter.
//
//   GITHUB_TOKEN=... node scripts/directory/breakout.mjs   # writes directory/growth/breakout.json
//   node scripts/directory/breakout.mjs --check            # validates the committed file
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = path.join(root, 'directory/growth/breakout.json');
const HISTORY = path.join(root, 'directory/growth/breakout-history');
export const QUERIES = ['claude skills', 'agent skills', 'claude code', 'mcp server', 'ai agent', 'codex', 'cursor', 'n8n', 'ai automation', 'agentic'];

// Lures that impersonate tools to spread malware share a look: game cheats,
// trainers, cracks and keygens, or a description that names no real function.
const LURE = /\b(trainer|cheats?|crack(ed)?|keygen|activator|loader|injector|executor|spoofer|aimbot|unlocker|free[- ]download|mod menu|jailbreak)\b|破甲|破限|中转站/i;
// Pirated-software installers name a paid product next to setup wording.
const PAID_APP = /\b(adobe|acrobat|photoshop|illustrator|premiere|after effects|lightroom|autocad|sketchup|fl studio|ableton|microsoft office|office 365|filmora|capcut pro|coreldraw|cursor pro)\b/i;
const INSTALLER = /\b(setup|installer|desktop app|full version|license key|portable|20\d\d desktop|x64|x86|64-bit|\.exe)\b/i;
// Trial and quota resets for paid tools: the hook of the cracked-IDE lures.
const TRIAL_RESET = /\b(machine[- ]?id|trial (reset|bypass)|reset (the )?trial|quota (reset|bypass)|bypass (the )?(quota|trial)|telemetry (reset|bypass|patch))\b/i;
// A lure repository holds a README and a download link, so GitHub reports no
// language, or HTML, CSS or a notebook. When such a repository claims to be a
// Windows program, a desktop agent or an automation script, the program is
// somewhere else: behind the download.
const NO_CODE = new Set([null, undefined, '', 'HTML', 'CSS', 'Jupyter Notebook']);
const NATIVE_CLAIM = /\b(for windows|windows (1[01]|pc|app|desktop|client|build|version)|x64|x86|64-bit|\.exe|executable|installer|portable (build|version|edition|app)|desktop (app|agent|ai|client|assistant)|automation script)\b/i;
// A description that opens on a separator is a template with its product name
// left blank; one that is a run of search phrases is keyword stuffing.
const BLANK_NAME = /^\s*[:|·•–—-]/;
const stuffed = (d) => d.split(/\s[·•|]\s/).length >= 5;
// Repo names that clone and star-farm campaigns reuse week after week from
// fresh throwaway accounts (one copy at a time slips past the family rules).
const KNOWN_CAMPAIGN = /^(github-copilot-app|ai--manus2\.0|blender-ai-(copilot|mcp)[\w-]*)$/i;
// repo is a GitHub search item, or a saved breakout entry mapped to
// { full_name, description, language }.
export function isLikelyLure(repo) {
  if (KNOWN_CAMPAIGN.test(repo.full_name.split('/')[1] || '')) return true;
  const description = (repo.description || '').trim();
  const text = `${repo.full_name.replace(/[-_]/g, ' ')} ${description}`;
  // The Blender add-on campaign rotates repo names but posts from throwaway
  // accounts named word + birth year (okimesem1983, liebridunin1973).
  if (/blender/i.test(text) && /^[a-z]+(19[4-9]\d|200\d)$/i.test(repo.full_name.split('/')[0])) return true;
  // Bought stars arrive without forks: a real project with hundreds of stars
  // in its first week always picks up some.
  if (repo.stargazers_count >= 200 && repo.forks_count === 0) return true;
  if (NO_CODE.has(repo.language) && (NATIVE_CLAIM.test(text) || BLANK_NAME.test(description))) return true;
  return LURE.test(text) || TRIAL_RESET.test(text) || (PAID_APP.test(text) && INSTALLER.test(text)) || stuffed(description) || !description;
}

// The same check for an entry already saved in breakout.json or the history.
export const isLikelyLureEntry = (r) => isLikelyLure({ full_name: r.repo, description: r.description, language: r.language });

// Clone campaigns push one repo name from many throwaway accounts at once (nine
// "GitHub-Copilot-app" copies in one week). A name under two or more owners is
// dropped entirely: a real project's copies are forks, which are excluded anyway.
const repoName = (r) => r.full_name.split('/')[1].toLowerCase();
// Star farms vary the name instead ("blender-ai-copilot-flow", "-hub", "-lab")
// and land every copy on nearly the same count. Three or more owners whose
// names share a first word, with stars within 5% of each other, are a farm.
const ownerOf = (r) => r.full_name.split('/')[0].toLowerCase();
const firstWord = (r) => repoName(r).split(/[-_.]/)[0];
export function starFarmed(items) {
  const flagged = new Set();
  const groups = new Map();
  for (const r of items) groups.set(firstWord(r), [...(groups.get(firstWord(r)) || []), r]);
  for (const group of groups.values()) {
    for (const anchor of group) {
      const band = group.filter((r) => Math.abs(r.stargazers_count - anchor.stargazers_count) <= anchor.stargazers_count * 0.05);
      if (new Set(band.map(ownerOf)).size >= 3) band.forEach((r) => flagged.add(r.full_name));
    }
  }
  return flagged;
}
export function pickBreakouts(items, { limit = 12, since } = {}) {
  const seen = new Set();
  const owners = new Map();
  for (const r of items) owners.set(repoName(r), (owners.get(repoName(r)) || new Set()).add(ownerOf(r)));
  const farmed = starFarmed(items);
  return items
    .filter((r) => !r.fork && !r.archived && (!since || r.created_at.slice(0, 10) >= since) && !isLikelyLure(r) && owners.get(repoName(r)).size < 2 && !farmed.has(r.full_name))
    .sort((a, b) => b.stargazers_count - a.stargazers_count || a.full_name.localeCompare(b.full_name))
    .filter((r) => (seen.has(r.full_name.toLowerCase()) ? false : seen.add(r.full_name.toLowerCase())))
    .slice(0, limit)
    .map((r) => ({ repo: r.full_name, url: r.html_url, stars: r.stargazers_count, created: r.created_at.slice(0, 10),
      language: r.language || null, license: r.license?.spdx_id || null, description: (r.description || '').replace(/\s+/g, ' ').trim().slice(0, 220) }));
}

export function validateBreakout(doc) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(doc?.date || '') || !/^\d{4}-\d{2}-\d{2}$/.test(doc?.since || '') || !Array.isArray(doc.repos)) throw new Error('breakout.json: date, since and repos are required');
  for (const r of doc.repos) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(r.repo) || !r.url?.startsWith('https://github.com/') || !Number.isInteger(r.stars)) throw new Error(`breakout.json: bad entry ${r.repo}`);
  }
  return doc;
}

async function search(q, since) {
  const token = process.env.GITHUB_TOKEN;
  const url = `https://api.github.com/search/repositories?sort=stars&order=desc&per_page=30&q=${encodeURIComponent(`${q} created:>=${since}`)}`;
  const res = await fetch(url, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'suede-directory-breakout', ...(token ? { authorization: `Bearer ${token}` } : {}) }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`GitHub search returned HTTP ${res.status}`);
  await new Promise((r) => setTimeout(r, token ? 2200 : 6500));
  return (await res.json()).items || [];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    validateBreakout(JSON.parse(fs.readFileSync(FILE, 'utf8')));
    const latest = path.join(HISTORY, `${JSON.parse(fs.readFileSync(FILE, 'utf8')).date}.json`);
    if (!fs.existsSync(latest)) throw new Error('breakout-history is missing the latest week');
    console.log('breakout.json is valid');
  } else {
    const date = new Date().toISOString().slice(0, 10);
    const since = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
    const items = [];
    for (const q of QUERIES) items.push(...await search(q, since));
    const doc = validateBreakout({ date, since, source: 'https://api.github.com/search/repositories', repos: pickBreakouts(items, { since }) });
    fs.writeFileSync(FILE, JSON.stringify(doc, null, 2) + '\n');
    // Keep every week: the Rising Skills archive renders from this folder.
    fs.mkdirSync(HISTORY, { recursive: true });
    fs.writeFileSync(path.join(HISTORY, `${doc.date}.json`), JSON.stringify(doc, null, 2) + '\n');
    console.log(`Recorded ${doc.repos.length} breakout repositories created since ${since}.`);
  }
}

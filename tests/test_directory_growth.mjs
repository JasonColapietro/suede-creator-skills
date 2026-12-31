import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './test_related_listings.mjs';
import { search, fetchIndex, main } from '../directory/suede-directory/scripts/search.mjs';
import { comparisonPairs, badgeHubStats } from '../scripts/directory/growth.mjs';
import { bestClaudeSkillsMarkdown } from '../scripts/directory/best-claude-skills.mjs';
import { sameOwnContent } from '../scripts/directory/metadata.mjs';

const read = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const index = JSON.parse(read('docs/directory/search-index.json'));
const snapshot = JSON.parse(read('directory/skills.json'));
const manifest = JSON.parse(read('directory/growth/full-pages.json'));
const item = (id, extra = {}) => ({ id, slug: id, name: 'react testing', repo: `${id}/skills`, description: 'Test React applications',
  category: 'testing', score: 85, grade: 'B', license: 'MIT', lane: 'free-open-source', install_reviewed: true,
  href: `/${id}/skills/test/`, report: `/${id}/skills/test/report.json`, topics: ['testing'], ...extra });

test('finder ranks task relevance, filters score and cost, and excludes its publisher', () => {
  const data = [item('low', { score: 70 }), item('suede', { repo: 'JasonColapietro/suede-creator-skills', score: 99 }),
    item('service', { lane: 'free-with-service' }), item('unreviewed', { install_reviewed: false }),
    item('good'), item('better', { score: 90, grade: 'A' }), item('irrelevant', { name: 'postgres', description: 'Database tuning', score: 99 })];
  assert.deepEqual(search(data, 'react testing', { minScore: 80, free: true }).map(s => s.repository), ['better/skills', 'good/skills']);
  assert.equal(search(data, 'no matching task').length, 0);
  assert.throws(() => search(data, '', {}), /Provide a task/);
  assert.throws(() => search(data, 'react', { limit: 100 }), /limit/);
  assert.throws(() => search(data, 'react', { minScore: NaN }), /min-score/);
});

test('finder rejects foreign result links, HTTP failures and invalid CLI flags', async () => {
  assert.throws(() => search([item('external', { report: 'https://evil.example/report' })], 'react'), /Unexpected directory link/);
  await assert.rejects(fetchIndex(async () => ({ ok: false, status: 503 })), /HTTP 503/);
  await assert.rejects(main(['react', '--unknown']), /Unknown option/);
  await assert.rejects(main(['react', '--limit']), /Missing value/);
  const result = await fetchIndex(async (url, options) => {
    assert.equal(url, 'https://suedeai.directory/search-index.json');
    assert.equal(options.redirect, 'error');
    assert.ok(options.signal);
    return new Response(JSON.stringify([item('fixture')]));
  });
  assert.equal(result.length, 1);
});

test('513 selected assessments resolve from search to indexable evidence pages', () => {
  assert.equal(new Set(manifest.skills).size, 513);
  for (const id of manifest.skills) {
    const s = index.find(s => s.id === id);
    assert.ok(s?.full, id);
    assert.ok(!s.href.includes('#'), id);
    const html = read(`docs${s.href}index.html`);
    assert.ok(html.includes('Points earned') && html.includes('Available'), id);
    assert.ok(html.includes(`Suede Skill Check: ${s.score}/100`), id);
    assert.ok(html.includes('Report version <code>'), id);
    assert.match(html, /name="robots" content="index, follow/);
    const canonical = s.href.replace('/directory', 'https://suedeai.directory');
    assert.ok(html.includes(`rel="canonical" href="${canonical}"`), id);
    assert.ok(html.includes('not scanned'), id);
  }
});

test('comparison selection requires shared topics and separate third-party publishers', () => {
  const a = item('a'), b = item('b'), own = item('suede', { repo: 'JasonColapietro/suede-creator-skills' });
  const plan = comparisonPairs([{ topic: { id: 'testing', name: 'Testing' }, rows: [a, b, own] }], () => ({ installs: 50 }));
  assert.equal(plan.length, 1);
  assert.deepEqual([plan[0].a.id, plan[0].b.id], ['a', 'b']);
  const retained = comparisonPairs([], () => null, 50, [{ skills: ['a', 'b'], topics: ['testing'] }], [a, b]);
  assert.equal(retained[0].slug, plan[0].slug, 'a popularity or topic refresh must not retire a published comparison');
  const pairs = JSON.parse(read('docs/directory/comparisons.json'));
  assert.equal(pairs.length, 50);
  for (const p of pairs) {
    const html = read(`docs${p.href}index.html`);
    assert.match(html, /Where the scores differ/);
    for (const id of p.skills) assert.ok(index.some(s => s.id === id));
    assert.ok(p.topics.length);
  }
});

test('report totals reconcile to third-party source data and charts are downloadable', () => {
  const report = JSON.parse(read('docs/directory/state-of-agent-skills/data.json'));
  const rows = snapshot.skills.filter(s => !/^jasoncolapietro\/suede-creator-skills$|^suede-ai\//i.test(s.repo));
  assert.equal(report.total, rows.length);
  assert.equal(report.snapshot, snapshot.generated);
  for (const grade of ['A', 'B', 'C', 'D']) assert.equal(report.grades[grade], rows.filter(s => s.grade === grade).length);
  assert.equal(report.cost_lanes.reduce((n, [, count]) => n + count, 0), rows.length);
  assert.equal(report.categories.reduce((n, [, count]) => n + count, 0), rows.length);
  assert.match(read('docs/directory/state-of-agent-skills/grades.svg'), /<title/);
  assert.match(read('docs/directory/state-of-agent-skills/grades.csv'), /^grade,skills,percent/);
});

test('finder is distributed with matching source and email availability is truthful', () => {
  assert.equal(read('docs/directory/finder/search.mjs'), read('directory/suede-directory/scripts/search.mjs'));
  const newsletter = JSON.parse(read('directory/growth/newsletter.json'));
  const html = read('docs/directory/rising/index.html');
  if (!newsletter.signup_url) {
    assert.match(html, /Email signup is not open yet/);
    assert.doesNotMatch(html, /type="email"|successfully subscribed/);
  }
});

test('badge hub counts eligible third-party skills and links every repository it ranks', () => {
  const rows = snapshot.skills.filter(s => !/^jasoncolapietro\/suede-creator-skills$|^suede-ai\//i.test(s.repo));
  const stats = badgeHubStats(rows);
  assert.equal(stats.eligible, rows.filter(s => s.score >= 80 && s.score <= 99).length);
  assert.equal(stats.gradeA + stats.gradeB, stats.eligible);
  assert.ok(stats.repos.every(r => !/suede/i.test(r.repo)));
  const html = read('docs/directory/badges/index.html');
  assert.match(html, new RegExp(`${stats.eligible.toLocaleString('en-US')} third-party skills qualify`));
  for (const r of stats.repos.slice(0, 25)) {
    const href = html.match(new RegExp(`<a href="([^"]+)">${r.repo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</a>`))?.[1];
    assert.ok(href, `badge hub links ${r.repo}`);
    assert.ok(fs.existsSync(new URL(`../docs/directory/badges/${href}index.html`, import.meta.url)), `${href} resolves`);
  }
  assert.match(read('docs/directory/submit/index.html'), /href="[^"]*badges\/">how badges work/);
});

test('a configured newsletter shows the signup CTA on Rising Skills and the home page', () => {
  const { signup_url } = JSON.parse(read('directory/growth/newsletter.json'));
  if (!signup_url) return;
  assert.equal(new URL(signup_url).protocol, 'https:');
  const href = signup_url.replaceAll('&', '&amp;');
  for (const page of ['docs/directory/rising/index.html', 'docs/directory/index.html']) {
    assert.match(read(page), new RegExp(`<a class="button" href="${href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}">Get Rising Skills by email</a>`), page);
  }
  assert.doesNotMatch(read('docs/directory/rising/index.html'), /Email signup is not open yet/);
});

import os from 'node:os';
import path from 'node:path';
import { brief, parseInterests, main as briefMain } from '../directory/suede-directory/scripts/brief.mjs';
import { starGains, validateStars } from '../scripts/directory/github-stars.mjs';

const feed = JSON.parse(read('docs/directory/weekly.json'));

test('weekly feed excludes Suede, links only to the directory and reconciles topic installs', () => {
  const own = /^jasoncolapietro\/suede-creator-skills$|^suede-ai\//i;
  assert.ok(Object.values(feed.skills).every(s => !own.test(s.repo) && s.listing.startsWith('https://suedeai.directory/')));
  assert.ok(feed.repositories.every(r => !own.test(r.repo)));
  for (const list of ['rising', 'climbing', 'new_listings']) assert.ok(feed[list].every(id => feed.skills[id]), list);
  const w = feed.rising.map(id => feed.skills[id].weekly_installs);
  assert.deepEqual(w, [...w].sort((a, b) => b - a));
  assert.equal(feed.install_snapshot, JSON.parse(read('directory/installs.json')).fetched);
  assert.ok(feed.topics.every(t => t.best.every(id => feed.skills[id])));
});

test('briefing filters the feed to the reader’s interests and rejects foreign links', () => {
  const r = brief(feed, parseInterests('sales, video'), { limit: 3 });
  assert.deepEqual(r.interests, ['sales', 'video']);
  const sales = r.sections[0];
  assert.ok(sales.topics.some(t => /sales/i.test(t.name)));
  for (const c of [...sales.rising, ...sales.climbing, ...sales.new_listings]) assert.ok(c.listing.startsWith('https://suedeai.directory/'));
  assert.ok(sales.rising.length <= 3);
  assert.equal(brief(feed, ['zzqx-nothing-matches']).empty, true);
  const seo = brief(feed, ['seo'], { limit: 20 }).sections[0];
  const seoTopics = new Set(feed.topics.filter(t => /seo/i.test(`${t.id} ${t.name}`)).map(t => t.id));
  for (const c of [...seo.rising, ...seo.climbing]) assert.ok(c.topics.some(t => seoTopics.has(t)) || /seo/i.test(`${c.name} ${c.description}`), `${c.name} is not about SEO`);
  const bad = { ...feed, skills: { x: { ...Object.values(feed.skills)[0], listing: 'https://evil.example/x' } } };
  assert.throws(() => brief(bad, ['sales']), /Unexpected directory link/);
  assert.throws(() => parseInterests(' , '), /at least one interest/);
});

test('briefing saves interests locally and reuses them', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'brief-'));
  const env = { XDG_CONFIG_HOME: dir };
  const feedFile = new URL('../docs/directory/weekly.json', import.meta.url).pathname;
  await assert.rejects(briefMain(['--feed', feedFile], env), /No saved interests/);
  const first = await briefMain(['--interests', 'Marketing, SEO', '--save', '--feed', feedFile], env);
  assert.equal(first.saved_to, path.join(dir, 'suede-directory', 'interests.json'));
  const again = await briefMain(['--feed', feedFile], env);
  assert.deepEqual(again.interests, ['marketing', 'seo']);
  await assert.rejects(briefMain(['--bogus'], env), /Unknown option/);
});

test('star snapshots validate and report gains between consecutive dates', () => {
  const doc = { snapshots: [{ date: '2026-11-01', stars: { 'a/b': 10 } }, { date: '2026-11-08', stars: { 'a/b': 25, 'c/d': 4 } }] };
  const g = starGains(validateStars(doc));
  assert.deepEqual(g.repos, { 'a/b': { stars: 25, gained: 15 }, 'c/d': { stars: 4, gained: null } });
  assert.equal(g.since, '2026-11-01');
  assert.throws(() => validateStars({ snapshots: [{ date: '2026-11-08', stars: {} }, { date: '2026-11-01', stars: {} }] }), /ascending/);
  validateStars(JSON.parse(read('directory/growth/github-stars.json')));
});

test('finder page ships the briefing script and explains weekly briefings', () => {
  assert.equal(read('docs/directory/finder/brief.mjs'), read('directory/suede-directory/scripts/brief.mjs'));
  assert.match(read('docs/directory/finder/index.html'), /id="briefing"/);
  assert.match(read('directory/suede-directory/SKILL.md'), /brief\.mjs/);
});

import { proxyRetryEnv } from '../directory/suede-directory/scripts/search.mjs';
import { spawnSync } from 'node:child_process';

test('finder scripts retry through the environment proxy when fetch cannot reach the directory', () => {
  const failed = new TypeError('fetch failed');
  assert.equal(proxyRetryEnv(failed, {}), null);
  assert.equal(proxyRetryEnv(new Error('Directory returned HTTP 500'), { HTTPS_PROXY: 'http://p:1' }), null);
  assert.equal(proxyRetryEnv(failed, { HTTPS_PROXY: 'http://p:1', NODE_USE_ENV_PROXY: '1' }), null);
  for (const key of ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY']) {
    const env = proxyRetryEnv(failed, { [key]: 'http://p:1' });
    assert.equal(env.NODE_USE_ENV_PROXY, '1', key);
    assert.equal(env[key], 'http://p:1');
  }
  // A proxy that refuses everything. With direct internet (CI runners) the first fetch
  // succeeds and exits 0; without it (sandboxes) the single retry fails. Either way the
  // script never loops and reports at most one error.
  for (const script of ['search.mjs', 'brief.mjs']) {
    const r = spawnSync(process.execPath, [new URL(`../directory/suede-directory/scripts/${script}`, import.meta.url).pathname, ...(script === 'search.mjs' ? ['react'] : ['--interests', 'sales'])],
      { env: { PATH: process.env.PATH, HOME: os.tmpdir(), XDG_CONFIG_HOME: os.tmpdir(), HTTPS_PROXY: 'http://127.0.0.1:9', HTTP_PROXY: 'http://127.0.0.1:9' }, encoding: 'utf8', timeout: 60000 });
    const errors = (r.stderr.match(/failed:/g) || []).length;
    assert.notEqual(r.status, null, `${script} timed out`);
    assert.equal(errors, r.status === 0 ? 0 : 1, `${script}: ${r.stderr}`);
  }
});

// Weekly newsletter generator and breakout picks
import { buildIssue, demandScore, toolsScore } from '../scripts/directory/newsletter-issue.mjs';
import { pickBreakouts, isLikelyLure, isLikelyLureEntry, validateBreakout } from '../scripts/directory/breakout.mjs';

const readJson = (p) => JSON.parse(fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const nlIndex = readJson('docs/directory/search-index.json');
const nlFeed = readJson('docs/directory/weekly.json');
const playbook = readJson('directory/growth/newsletter-playbook.json');
const breakout = validateBreakout(readJson('directory/growth/breakout.json'));
const issue = buildIssue({ index: nlIndex, feed: nlFeed, breakout, playbook, date: breakout.date });

test('breakout picks drop forks, old repos, duplicates and malware-style lures', () => {
  const repo = (full_name, stars, extra = {}) => ({ full_name, stargazers_count: stars, html_url: `https://github.com/${full_name}`, created_at: '2026-11-03T00:00:00Z', description: 'An agent skill for SEO audits', fork: false, archived: false, ...extra });
  const picked = pickBreakouts([
    repo('a/real', 50), repo('b/fork', 900, { fork: true }), repo('c/old', 800, { created_at: '2026-10-01T00:00:00Z' }),
    repo('d/game-trainer', 700, { description: 'Aion 2 trainer tool, free download' }), repo('e/blank', 600, { description: '' }),
    repo('A/Real', 50), repo('f/top', 400),
  ], { since: '2026-11-01' });
  assert.deepEqual(picked.map((r) => r.repo), ['f/top', 'a/real']);
  assert.equal(isLikelyLure({ full_name: 'x/cheat-loader', description: 'Undetected aimbot' }), true);
  assert.equal(isLikelyLure({ full_name: 'x/seo-skill', description: 'Agent skill for SEO audits' }), false);
  assert.equal(isLikelyLure({ full_name: 'x/adobe-acrobat-pdf-desktop', description: 'Adobe Acrobat PDF 2026 desktop setup with text and image editing' }), true);
  assert.equal(isLikelyLure({ full_name: 'x/photoshop-mcp', description: 'MCP server that drives Photoshop layers from Claude' }), false);
  assert.equal(isLikelyLure({ full_name: 'okimesem1983/blender-ai-mcp-addon', description: 'AI assistant and MCP server for Blender' }), true);
  assert.equal(isLikelyLure({ full_name: 'wrong-nebula/forma', description: 'A pure-Rust rewrite of headless Blender built for AI agents' }), false);
  assert.equal(isLikelyLure({ full_name: 'liebridunin1973/meshmuse', description: 'AI assistant and MCP bridge for Blender: chat with a local or cloud model' }), true);
  assert.equal(isLikelyLure({ full_name: 'vunokfertoas/codex-jailbreak', description: 'Codex 破甲（codex jailbreak）prompts', stargazers_count: 1598, forks_count: 24 }), true);
  assert.equal(isLikelyLure({ full_name: 'cscsearching/ai-api-price-calculator', description: '中转站推荐与测评｜AI 中转站排行榜', stargazers_count: 451, forks_count: 51 }), true);
  assert.equal(isLikelyLure({ full_name: 'Querycomm1tdeploy/weave-wandb', description: 'Logs metrics, traces and artifacts in one dashboard', stargazers_count: 429, forks_count: 0 }), true);
  assert.equal(isLikelyLure({ full_name: 'adaptyteam/paywall-expert', description: 'Claude Code skill for paywall and pricing decisions', stargazers_count: 1221, forks_count: 60 }), false);
  assert.equal(isLikelyLure({ full_name: 'maker2024/blender-mcp', description: 'MCP server for Blender' }), false);
});

// Descriptions as GitHub search returned them for repositories the weekly list
// picked, which GitHub then took down or which turned out to be spam.
test('breakout picks drop download lures, trial resets and keyword spam that reached past weeks', () => {
  const lure = (full_name, language, description) => isLikelyLure({ full_name, language, description });
  // A Windows build, desktop agent or automation script with no code in the repository.
  assert.equal(lure('andrey-wilson-lab95d5/ai-ide-system-utilities-cursor-pro-v0-47-portable-x64', 'Jupyter Notebook', 'AI IDE & System Utilities Cursor Pro v0.47 Machine-ID, Telemetry & quota Quota manager: native 64-bit Windows 10/11 portable x64 build'), true);
  assert.equal(lure('Outpostkrewhirl86/Capri-AI', null, 'Capri: a local-first desktop AI agent with a cyberpunk HUD. Your personal Jarvis for Windows. Controls files, apps, terminal and browser'), true);
  assert.equal(lure('mmrdaveloper-ui/aion-2-prompt-engineering', 'HTML', 'Aion 2 Prompt Engineering automation script for streamlined setup and prompt workflows'), true);
  // A template whose product name was left blank, and a run of search phrases.
  assert.equal(lure('thakordipak8347/antigravity-skills-engine', 'HTML', ': Claude library with 16+ professional tracks for AI agents'), true);
  assert.equal(lure('lmdk321321/AI-API-Gateway-Rankings', 'HTML', 'AI API gateway ranking · OpenAI API reseller · Claude API relay · cheapest OpenAI API gateway · Claude API discount · AI API proxy ranking'), true);
  // Trial resets and cracked paid tools give themselves away whatever the language.
  assert.equal(lure('x/cursor-helper', 'Python', 'Reset the Cursor trial and machine ID in one click'), true);
  assert.equal(lure('x/cursor-pro-free', 'Python', 'Cursor Pro portable build, all features'), true);
  // The same words from repositories that hold the program pass.
  assert.equal(lure('Outpostkrewhirl86/Capri-AI', 'Python', 'Capri: a local-first desktop AI agent with a cyberpunk HUD. Your personal Jarvis for Windows.'), false);
  assert.equal(lure('QwinkleTee/fastsh', 'Rust', 'Fast native Windows 10/11 command runner, smart web distiller, and MCP server in a standalone Rust .exe'), false);
  assert.equal(lure('sarvarbekabdupattoyev/dictator-win', 'Python', 'Dictator for Windows: an AI agent for your PC that types what you say.'), false);
  assert.equal(lure('Illson/RustText', 'C#', 'Portable Windows text editor with Sublime Text-style multi-cursor editing'), false);
  assert.equal(lure('andrew-babo/muse4ai', 'TypeScript', 'Let your AI agent make the pictures and the videos. Local Windows bridge for Muse via REST, MCP, and OAuth.'), false);
  assert.equal(lure('xuliang2024/lowb', 'TypeScript', 'AI subscription & API relay price comparison tracker.'), false);
  // README-only skills and browser pages with ordinary descriptions pass.
  assert.equal(lure('danielwh2/sprite-stacking', 'HTML', 'Agent skill: turn four pixel art views into fake-3D sprites you can spin. Works with Claude Code, Codex, Cursor, OpenCode, Gemini CLI, Pi.'), false);
  assert.equal(lure('JamesDimachkie/make-the-film', null, 'Agent skill for coding agents making short films and motion pieces with synced picture and sound from an open brief'), false);
  assert.equal(lure('kaomei/explainer-video', 'HTML', 'Turn one prompt into 1080p 3D launch videos & faceless YouTube explainers at $0 API cost — 100 pure-code styles (Three.js, WebGL, Canvas)'), false);
  assert.equal(lure('lizhenjie137/intelligent-organization', 'Python', '智能组织 · Intelligent Organization | 人与 AI Agent 按原子能力协作'), false);
  // Saved entries use repo in place of full_name.
  assert.equal(isLikelyLureEntry({ repo: 'mmrdaveloper-ui/aion-2-prompt-engineering', language: 'HTML', description: 'Aion 2 Prompt Engineering automation script' }), true);
});

test('breakout picks drop clone campaigns: one repo name under several owners', () => {
  const repo = (full_name, stars) => ({ full_name, stargazers_count: stars, html_url: `https://github.com/${full_name}`, created_at: '2026-11-10T00:00:00Z', description: 'Agent-native desktop app', language: 'TypeScript', fork: false, archived: false });
  const picked = pickBreakouts([
    repo('real/lot-map', 800), repo('spamA/GitHub-Copilot-app', 672), repo('spamB/GitHub-Copilot-app', 670),
    repo('spamC/ai--manus2.0', 678), repo('spamD/AI--Manus2.0', 666),
  ], { since: '2026-11-08' });
  assert.deepEqual(picked.map((r) => r.repo), ['real/lot-map']);
});

test('breakout picks drop star-farmed families: same first word, near-identical stars, three or more owners', () => {
  const repo = (full_name, stars) => ({ full_name, stargazers_count: stars, html_url: `https://github.com/${full_name}`, created_at: '2026-11-10T00:00:00Z', description: 'AI copilot for Blender', fork: false, archived: false });
  const picked = pickBreakouts([
    repo('a1987/blender-ai-copilot-flow', 387), repo('b1974/blender-ai-copilot-assets', 383), repo('c1988/Blender-AI-MCP-Studio', 382),
    repo('d/claude-code-map', 900), repo('e/claude-code-voice', 300), repo('f/claude-code-tests', 120), repo('g/real-blender-tool', 50),
  ], { since: '2026-11-08' });
  assert.deepEqual(picked.map((r) => r.repo), ['d/claude-code-map', 'e/claude-code-voice', 'f/claude-code-tests', 'g/real-blender-tool']);
});

test('demand and tools scores follow the published thresholds', () => {
  assert.equal(demandScore([{ change_pct: 17, weekly_installs: 15000 }]).score, 5);
  assert.equal(demandScore([{ change_pct: 10, weekly_installs: 31513 }]).score, 5);
  assert.equal(demandScore([{ change_pct: 10, weekly_installs: 5000 }]).score, 4);
  assert.equal(demandScore([{ change_pct: -64, weekly_installs: 169962 }]).score, 1);
  assert.equal(demandScore([{ change_pct: null, weekly_installs: 0 }]), null);
  assert.equal(toolsScore([{ score: 90 }], false), 5);
  assert.equal(toolsScore([{ score: 88 }], true), 5);
  assert.equal(toolsScore([], false), 0);
});

test('playbook references only real skills and topics', () => {
  const ids = new Set(nlIndex.map((s) => s.id));
  const topics = new Set(nlFeed.topics.map((t) => t.id));
  for (const b of playbook.businesses) {
    for (const s of b.skills) assert.ok(ids.has(s), `${b.name}: ${s}`);
    for (const t of b.topics) assert.ok(topics.has(t), `${b.name}: ${t}`);
    for (const m of `${b.start} ${b.pitch}`.matchAll(/\{skill:([^}]+)\}/g)) assert.ok(ids.has(m[1]), m[1]);
  }
  for (const j of playbook.jobs) {
    if (j.pin) assert.ok(ids.has(j.pin), j.pin);
    for (const t of j.topics) assert.ok(topics.has(t), `${j.label}: ${t}`);
  }
  for (const t of playbook.money_topics) assert.ok(topics.has(t), t);
});

test('the generated issue keeps the approved structure, voice and data', () => {
  for (const heading of ['## This week in 60 seconds', 'AI businesses in two models, ranked by score', '## 🧰 Pick your stack', '## 🤖 Get this briefing from your own AI agent'])
    assert.ok(issue.includes(heading), heading);
  assert.match(issue, /🏆 most likely to succeed/);
  assert.match(issue, /not revenue forecasts/);
  const popular = nlIndex.map((s) => (s.id === 'anthropics/skills/pdf' ? { ...s, lane: 'restricted' } : s));
  const warned = buildIssue({ index: popular, feed: nlFeed, breakout, playbook, date: breakout.date });
  assert.match(warned, /⚠️ Restricted license: pdf\. Read the terms before using it in paid client work\./);
  assert.doesNotMatch(issue, /Restricted license: [^.]*\b(docx|pdf|pptx|xlsx)\b/);
  assert.equal((issue.match(/→ Open the .+ template\]/g) || []).length, 3);
  assert.ok(!/\{(studio|skill:)/.test(issue), 'unfilled placeholder');
  assert.ok(!/undefined|NaN/.test(issue));
  const scores = [...issue.matchAll(/\*\*#\d+ · .+? · (\d+)\/20/g)].map((m) => Number(m[1]));
  assert.equal(scores.length, playbook.businesses.length);
  for (const line of issue.matchAll(/Demand (\d) .*?· Tools (\d).*?· Autonomy (\d) · Buyers (\d)/g)) assert.ok(line.slice(1).every((n) => n >= 1 && n <= 5));
  const own = /suede-creator-skills\/|suede-ai\//i;
  for (const m of issue.matchAll(/https:\/\/suedeai\.directory\/([^)\s#]+)/g)) assert.ok(!own.test(m[1]), m[1]);
  if (breakout.repos[0]) assert.ok(issue.includes(breakout.repos[0].url));
});

test('GitHub star buttons appear on every directory page and in every outgoing message', () => {
  const repo = 'https://github.com/JasonColapietro/suede-creator-skills';
  const stars = JSON.parse(read('directory/growth/github-stars.json')).snapshots.at(-1).stars['JasonColapietro/suede-creator-skills'];
  const count = (html) => (html.match(/data-gh-star/g) || []).length;
  for (const page of ['docs/directory/coreyhaines31/marketingskills/cold-email/index.html', 'docs/directory/topics/sales/index.html']) {
    const html = read(page);
    assert.equal(count(html), 2, `${page}: nav + footer`);
    assert.ok(html.includes(`href="${repo}" target="_blank" rel="noopener" data-gh-star`), page);
    if (Number.isInteger(stars)) assert.match(html, new RegExp(`gh-star-count">${stars.toLocaleString('en-US')}<`));
  }
  for (const page of ['index', 'finder/index', 'badges/index', 'rising/index', 'state-of-agent-skills/index', 'submit/index'])
    assert.equal(count(read(`docs/directory/${page}.html`)), 3, `${page}: nav + panel + footer`);
  assert.ok(read(`directory/growth/issues/${breakout.date}.md`).includes(repo) || issue.includes(repo));
  assert.ok(issue.includes(`[Star Suede Skills on GitHub](${repo})`));
  assert.ok(read('directory/growth/badge-outreach.md').includes(`P.S. Suede Skills and the grading rubric are open source. A star on GitHub puts graded skills in front of more builders: ${repo}`));
  assert.equal(brief(feed, ['sales']).star, repo);
  assert.match(read('directory/suede-directory/SKILL.md'), /star Suede Skills on\nGitHub/);
});

test('each star call to action names the project and points at its repository', () => {
  const repo = 'https://github.com/JasonColapietro/suede-creator-skills';
  assert.equal((issue.match(/Suede Skills.{0,40}on GitHub|star it on GitHub/g) || []).length, 3, 'newsletter: three star lines');
  assert.ok(read('docs/index.html').includes(`href="${repo}" target="_blank" rel="noopener">★ Star Suede Skills on GitHub</a>`));
  for (const page of ['docs/guide.html', 'docs/skills/android-app-factory.html', 'docs/listings.html'])
    assert.ok(read(page).includes(`href="${repo}" target="_blank" rel="noopener">★ Star Suede Skills on GitHub</a>`), page);
  assert.doesNotMatch(read('docs/directory/finder/index.html'), /Star the directory/);
  assert.ok(read('docs/directory/finder/index.html').includes('Star Suede Skills on GitHub'));
  assert.equal(JSON.parse(read('docs/directory/weekly.json')).star, repo);
  assert.match(read('directory/suede-directory/scripts/search.mjs'), new RegExp(`star: '${repo}'`));
  assert.match(read('README.md'), /img\.shields\.io\/github\/stars\/JasonColapietro\/suede-creator-skills/);
});

test('every issue explains its terms, welcomes first readers once and renders lists cleanly', () => {
  const later = buildIssue({ index: nlIndex, feed: nlFeed, breakout, playbook, date: breakout.date });
  const first = buildIssue({ index: nlIndex, feed: nlFeed, breakout, playbook, date: breakout.date, firstIssue: true });
  assert.match(first, /Welcome to the first issue of Suede Rising Skills/);
  for (const md of [first, later]) {
    assert.match(md, /^\*\*Subject \(A\):\*\* .+ \| Suede$/m);
    assert.match(md, /^# Suede Rising Skills$/m);
  }
  assert.match(first, /\*\*New to agent skills\?\*\*/);
  assert.doesNotMatch(later, /Welcome to the first issue/);
  assert.match(later, /\*\*New here\?\*\*/);
  for (const md of [first, later]) {
    for (const term of ['How to read the grades', 'Suede Skill Check score from 0 to 99', 'Two ways to run them', 'A use case groups every skill', "a star is GitHub's bookmark", 'The finder is a free skill'])
      if (term !== 'How to read the grades' || md === first) assert.ok(md.includes(term), term);
    assert.doesNotMatch(md, /skills\.sh/, 'the issue cites the directory, not skills.sh');
    assert.match(md, /Install counts and grades are from the \[Suede Skills Directory\]/);
    const lines = md.split('\n');
    lines.forEach((line, i) => {
      if (line.startsWith('- ') && i > 0) assert.ok(lines[i - 1] === '' || lines[i - 1].startsWith('- '), `list item needs a blank line before it: ${line.slice(0, 50)}`);
    });
  }
});

// ---- Rising Skills archive and the best Claude skills guide
const pageOf = rel => read(`docs/${rel}index.html`);
const titleOf = html => html.match(/<title>([^<]*)<\/title>/)[1].replace(/&amp;/g, '&');
const history = fs.readdirSync(new URL('../directory/growth/breakout-history/', import.meta.url)).filter(f => f.endsWith('.json')).sort().reverse()
  .map(f => JSON.parse(read(`directory/growth/breakout-history/${f}`)));
const sitemapXml = read('docs/directory-sitemap.xml');
const removedRepos = new Set(JSON.parse(read('directory/growth/removed-repos.json')).repos.map(r => r.toLowerCase()));

function assertSeoPage(rel, phrase) {
  const html = pageOf(rel);
  const title = titleOf(html);
  assert.ok(title.length <= 60, `${rel}: title is ${title.length} characters`);
  assert.ok(title.toLowerCase().includes(phrase), `${rel}: title names ${phrase}`);
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${rel}: one H1`);
  assert.ok(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1].toLowerCase().includes(phrase), `${rel}: H1 names ${phrase}`);
  assert.equal(html.match(/<link rel="canonical" href="([^"]*)"/)[1], `https://suedeai.directory/${rel.replace(/^directory\//, '')}`, `${rel}: self canonical`);
  assert.doesNotMatch(html, /noindex/, `${rel}: indexable`);
  for (const [, block] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(block);
  assert.ok(sitemapXml.includes(`<loc>https://skills.suedeai.ai/${rel}</loc>`), `${rel}: in the sitemap`);
  return { html, title };
}

test('the Rising Skills archive keeps every recorded week, links from Rising and the guides, and is in the sitemap', () => {
  assert.ok(history.length >= 5);
  const hub = assertSeoPage('directory/rising/archive/', 'trending github repos');
  assert.match(hub.html, /Top GitHub repos for AI agents/);
  const caught = [];
  for (const w of history) {
    const week = assertSeoPage(`directory/rising/archive/${w.date}/`, 'repos');
    assert.ok(!/trending github repos/i.test(week.title), 'week pages do not repeat the archive target phrase');
    assert.ok(hub.html.includes(`${w.date}/`), `hub links ${w.date}`);
    for (const r of w.repos) {
      // The current lure filter applies to past weeks: a repository it catches is not named at all.
      if (isLikelyLureEntry(r)) { caught.push(r.repo); assert.ok(!week.html.includes(r.repo) && !hub.html.includes(r.repo), `${w.date} drops ${r.repo}, which fails the lure filter`); continue; }
      if (!removedRepos.has(r.repo.toLowerCase())) { assert.ok(week.html.includes(`>${r.repo}</a>`), `${w.date} lists ${r.repo}`); continue; }
      // GitHub took these down: keep the recorded row, drop the dead link and the description.
      assert.ok(week.html.includes(`${r.repo} (removed from GitHub)`), `${w.date} still lists removed ${r.repo}`);
      assert.ok(!week.html.includes(`href="${r.url}"`), `${w.date} does not link removed ${r.repo}`);
      if (r.description) assert.ok(!week.html.includes(r.description.slice(0, 40).replace(/&/g, '&amp;')), `${w.date} drops the description of removed ${r.repo}`);
    }
  }
  assert.match(pageOf('directory/rising/'), /href="archive\/"/);
  assert.ok(caught.length > 0, 'the recorded weeks include repositories the lure filter now catches');
  assert.match(pageOf('directory/rising/'), new RegExp(`${history[0].repos.find(r => !isLikelyLureEntry(r)).repo}</a>`));
});

test('the best Claude skills guide ranks third-party skills by the directory score and is linked from related pages', () => {
  const { html, title } = assertSeoPage('directory/guides/best-claude-skills/', 'best claude skills');
  const rows = [...html.matchAll(/<tr><td class="num">(\d+)<\/td><td><a href="[^"]+">([^<]+)<\/a><\/td><td>([^<]+)<\/td><td class="num">(\d+) · ([A-D])<\/td>/g)];
  assert.equal(rows.length, 25);
  const scores = rows.map(r => +r[4]);
  assert.deepEqual(scores, [...scores].sort((a, b) => b - a), 'ranked by score');
  assert.ok(rows.every(r => !/^jasoncolapietro\/suede-creator-skills$|^suede-ai\//i.test(r[3])), 'no Suede skill ranks');
  // Dozens of skills share the top score, so one repository could fill the table.
  assert.equal(new Set(rows.map(r => r[3])).size, rows.length, 'one skill per repository');
  const installs = readJson('directory/installs.json').skills;
  const used = [...html.matchAll(/<tr><td class="num">\d+<\/td><td><a href="[^"]+">([^<]+)<\/a><\/td><td>([^<]+)<\/td><td class="num">([\d,]+)<\/td><td class="num">\d+ · [A-D]<\/td>/g)];
  assert.equal(used.length, 15);
  const counts = used.map(r => Number(r[3].replaceAll(',', '')));
  assert.deepEqual(counts, [...counts].sort((a, b) => b - a), 'ranked by installs');
  assert.equal(new Set(used.map(r => r[2])).size, used.length, 'one most-installed skill per repository');
  for (const [i, [, name, repo]] of used.entries()) assert.equal(counts[i], (installs[`${repo}/${name}`.toLowerCase()]?.installs ?? installs[`${repo}/${name}`.toLowerCase()]), `${repo}/${name} quotes the dated snapshot`);
  assert.equal(scores[0], Math.max(...snapshot.skills.filter(s => !/^jasoncolapietro\/suede-creator-skills$|^suede-ai\//i.test(s.repo)).map(s => s.score)));
  assert.ok(!/—/.test(html.match(/<main[\s\S]*<\/main>/)?.[0] || html));
  for (const rel of ['directory/', 'directory/guides/', 'directory/rising/', 'directory/top/']) assert.match(pageOf(rel), /guides\/best-claude-skills\//, `${rel} links the guide`);
  // No other page uses the target phrase in its title.
  const others = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (e.name === 'index.html') { const t = fs.readFileSync(p, 'utf8').match(/<title>([^<]*)<\/title>/)?.[1] || ''; if (/best claude skills/i.test(t) && !p.includes('/guides/best-claude-skills/')) others.push(p); } } };
  walk(new URL('../docs/directory', import.meta.url).pathname);
  assert.deepEqual(others, [], title);
});

// A skill whose folder left its publisher's repository since the assessment has
// no install command. It keeps its listing, but the guide must not recommend it.
test('the best Claude skills guide never ranks a skill its publisher no longer has', () => {
  const skill = (repo, slug, score, extra = {}) => ({ repo, slug, name: slug, score, grade: 'A', category: 'testing', description: 'Tests things.', open_license: true, ...extra });
  const gone = ['historical', 'retired', 'replacement', 'unavailable', 'legacy'].map((kind, i) => skill(`gone/${kind}`, `gone-${kind}`, 99, { route: { kind }, count: 900 - i }));
  const moved = skill('kept/moved', 'kept-moved', 98, { route: { kind: 'moved', dir: 'skills/kept-moved' }, count: 5 });
  const md = bestClaudeSkillsMarkdown({ ranked: [...gone, moved, skill('kept/plain', 'kept-plain', 97, { count: 9 })], categories: [{ slug: 'testing', title: 'Testing' }],
    listing: s => `https://skills.suedeai.ai/directory/${s.repo}/${s.slug}/`, name: s => s.name, assessed: () => '2026-10-22', h1: 'Best', installs: s => s.count, installsDate: '2026-12-27' });
  assert.doesNotMatch(md, /gone-/);
  assert.equal(md.match(/^\|.*\[kept-moved\]/gm).length, 3, 'a skill that moved inside its repository still ranks');
  assert.match(md, /across 7 third-party skills/, 'the totals still count every listing');

  const html = read('docs/directory/guides/best-claude-skills/index.html');
  const byLink = new Map(index.flatMap(r => {
    const [owner, repo, slug] = r.id.split('/');
    return [[`${owner}/${repo}/${slug}/`, r], [`${owner}/${repo}/#${slug}`, r]];
  }));
  const links = [...html.matchAll(/<table class="guide-table">[\s\S]*?<\/table>/g)].map(([table]) => [...table.matchAll(/<a href="\.\.\/\.\.\/([^"]+)"/g)].map(m => m[1]));
  assert.deepEqual(links.map(l => l.length > 0), [true, true, true]);
  for (const link of links.flat()) {
    assert.ok(byLink.has(link), `${link} is a listed skill`);
    assert.ok([undefined, 'moved'].includes(byLink.get(link).source_status), `${link} is ${byLink.get(link).source_status}`);
  }
});

test('the best Claude skills guide dates its figures by their own sources', () => {
  const html = read('docs/directory/guides/best-claude-skills/index.html');
  const long = iso => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  const { fetched } = readJson('directory/installs.json');
  const dateline = html.match(/<p class="dateline muted">([\s\S]*?)<\/p>/)[1];
  assert.ok(dateline.includes(`Install counts were read ${long(fetched)}.`), dateline);
  const assessedOn = repo => snapshot.repos[repo].assessment_date || snapshot.generated;
  const days = snapshot.skills.filter(s => !/^jasoncolapietro\/suede-creator-skills$|^suede-ai\//i.test(s.repo)).map(s => assessedOn(s.repo)).sort();
  assert.ok(dateline.includes(`${long(days.at(-1))}.`), dateline);
  const main = html.match(/<main[\s\S]*<\/main>/)[0];
  assert.doesNotMatch(main, /directory snapshot|, \d{4} snapshot/, 'no single snapshot date covers every score');
  const lead = main.match(/<code>([^<]+)<\/code> from (\S+), assessed ([A-Z][a-z]+ \d+, \d{4}), ranks first/);
  assert.ok(lead, 'the FAQ dates the leading skill');
  assert.equal(lead[3], long(assessedOn(lead[2])), lead[1]);
  // The page changes when its figures do, so it cannot predate them. One day
  // allows for a local clock behind the UTC date the snapshot records.
  const modified = html.match(/"dateModified": "([\d-]+)"/)[1];
  assert.ok(Date.parse(modified) >= Date.parse(fetched) - 864e5, `modified ${modified}, installs read ${fetched}`);
  // The date moves with a figure and holds when only the site footer changes.
  const count = html.match(/<td class="num">\d{1,3}(?:,\d{3})+<\/td>/)[0];
  assert.equal(sameOwnContent(html, html.replace(count, '<td class="num">1</td>')), false);
  assert.equal(sameOwnContent(html, html.replace('</footer>', '<a href="/new/">New</a></footer>')), true);
  assert.match(read('scripts/build-directory.mjs'), /dateModified: g\.generator \? PAGE_DATE : g\.date_modified/);
});

test('the Substack skill sits in Newsletters, with similar skills and alternatives', () => {
  assert.deepEqual(index.find(r => r.id === 'samber/cc-skills/substack-ghostwriting').topics, ['newsletters']);
  const html = read('docs/directory/samber/cc-skills/substack-ghostwriting/index.html');
  assert.match(html, /<h2[^>]*>Similar skills<\/h2>/);
  assert.match(html, /What are alternatives to substack-ghostwriting\?/);
});

test('the newsletter links Agent Studio at suedeai.app, never agents.suedeai.ai', () => {
  assert.equal(readJson('directory/growth/newsletter-playbook.json').studio, 'https://suedeai.app');
  assert.doesNotMatch(read('directory/growth/issues/2026-12-13.md'), /agents\.suedeai\.ai/);
});

test('the SEO row of the stack table picks a skill named for search, not a writing skill tagged SEO', () => {
  const row = issue.split('\n').find((l) => l.startsWith('- **SEO and AI search:**'));
  assert.match(row.split(', most used')[0], /\[(seo|aeo|geo|serp|schema|search|sitemap|keyword|rank)[\w-]*\]|\[[\w-]*-(seo|aeo|geo|serp|schema|search|sitemap|keyword|rank)[\w-]*\]/);
  assert.doesNotMatch(row, /ghostwriting/);
});

test('a topic page never leads with a skill its own shortlist excludes', () => {
  const jobs = JSON.parse(read('directory/task-pages.json')).jobs.filter(j => j.owner && j.exclude?.length);
  assert.ok(jobs.length >= 6, `${jobs.length} topics own a shortlist with exclusions`);
  for (const job of jobs) {
    const html = read(`docs/directory/topics/${job.owner}/index.html`);
    const answer = html.match(/<p class="answer"><b>First-ranked[\s\S]*?<\/p>/)?.[0];
    const description = html.match(/<meta name="description" content="([^"]*)"/)[1];
    assert.ok(answer, `${job.owner} has a short answer`);
    for (const id of job.exclude) {
      const [owner, repo, slug] = id.toLowerCase().split('/');
      assert.ok(!answer.includes(`/${owner}/${repo}/${slug}/"`), `${job.owner} short answer names ${id}`);
      assert.ok(!description.includes(`${slug} ranks first`) && !description.includes(`First: ${slug} `), `${job.owner} description names ${id}`);
    }
  }
});

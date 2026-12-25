import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {benchPool, renderPage, TIERS, GRADES, tierFor, badgeSvg, anchorFor, skillHref, FEATURED_SUEDE} from '../scripts/build-bench.mjs';

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const catalog = JSON.parse(read('directory/skills.json'));
const html = read('docs/bench/index.html');

test('the committed bench page matches the generator', () => {
  assert.equal(html, renderPage());
  const r = spawnSync(process.execPath, ['scripts/build-bench.mjs', '--check'], {cwd: new URL('..', import.meta.url), encoding: 'utf8'});
  assert.equal(r.status, 0, r.stderr);
});

test('the bench is published at /bench/ and listed in the sitemap', () => {
  assert.match(html, /<link rel="canonical" href="https:\/\/skills\.suedeai\.ai\/bench\/">/);
  assert.match(read('docs/sitemap.xml'), /<loc>https:\/\/skills\.suedeai\.ai\/bench\/<\/loc>/);
  assert.equal((html.match(/<h1>/g) || []).length, 1);
});

test('the pool is SEO skills from the directory, and Suede skills are never ranked', () => {
  const pool = benchPool(catalog.skills);
  assert.ok(pool.length >= 20);
  assert.ok(pool.every(r => r.category === 'marketing-seo'));
  const board = html.split('id="leaderboard"')[1].split('id="suede"')[0];
  assert.ok(!/JasonColapietro\/suede-creator-skills/i.test(board), 'Suede skill in the ranked table');
  const ranks = [...board.matchAll(/class="bench-rank">(\d+)</g)].map(m => +m[1]);
  assert.deepEqual(ranks, ranks.map((_, i) => i + 1));
  const scores = [...board.matchAll(/<td class="bench-num">(\d+)<\/td>\s*<td class="bench-badge">/g)].map(m => +m[1]);
  assert.ok(scores.length === ranks.length && scores.every((s, i) => i === 0 || s <= scores[i - 1]), 'ranked by score');
  assert.match(html.split('id="suede"')[1], /suede-seo-audit/);
});

test('every skill on the bench earns a badge, tiered generously by rank', () => {
  assert.equal(tierFor(1).id, 'top-10');
  assert.equal(tierFor(10).id, 'top-10');
  assert.equal(tierFor(11).id, 'top-25');
  assert.equal(tierFor(50).id, 'top-50');
  assert.equal(tierFor(100).id, 'top-100');
  assert.equal(tierFor(101).id, 'benchmarked');
  assert.equal(tierFor(null).id, 'benchmarked');
  for (const t of TIERS) assert.equal(read(`docs/bench/badges/${t.id}.svg`), badgeSvg(t), t.id);
  const rows = [...html.matchAll(/<tr id="([^"]+)">([\s\S]*?)<\/tr>/g)];
  assert.equal(rows.length, benchPool(catalog.skills).length, 'every pooled skill has a row');
  for (const [, id, body] of rows) {
    const md = body.match(/data-md="([^"]+)"/)?.[1]?.replace(/&quot;/g, '"');
    assert.ok(md, `badge snippet for ${id}`);
    assert.ok(md.endsWith(`(https://skills.suedeai.ai/bench/#${id})`), `badge links to its own row: ${id}`);
    const tier = md.match(/bench\/badges\/([a-z0-9-]+)\.svg/)[1];
    assert.ok(body.includes(`src="badges/${tier}.svg"`), `shown badge matches snippet: ${id}`);
  }
  const ranked = [...html.split('id="leaderboard"')[1].split('id="badges"')[0].matchAll(/class="bench-rank">(\d+)<[\s\S]*?bench\/badges\/([a-z0-9-]+)\.svg/g)];
  for (const [, rank, tier] of ranked) assert.equal(tier, tierFor(+rank).id, `rank ${rank}`);
});

test('every A- and B-graded skill on the bench gets a grade badge', () => {
  for (const g of GRADES) assert.equal(read(`docs/bench/badges/${g.id}.svg`), badgeSvg(g), g.id);
  const pool = benchPool(catalog.skills);
  const ab = pool.filter(r => r.grade === 'A' || r.grade === 'B');
  assert.ok(ab.length > 0);
  for (const r of ab) {
    const id = anchorFor(r);
    const body = html.split(`<tr id="${id}">`)[1]?.split('</tr>')[0];
    assert.ok(body, `row for ${id}`);
    const badge = `grade-${r.grade.toLowerCase()}`;
    assert.ok(body.includes(`src="badges/${badge}.svg"`), `shown grade badge: ${id}`);
    const md = body.match(/data-md="([^"]+)"/)[1];
    assert.ok(md.includes(`bench/badges/${badge}.svg`), `copied grade badge: ${id}`);
  }
});

test('skills without a directory page link to the graded commit, not a moving branch', () => {
  const external = [...html.matchAll(/href="(https:\/\/github\.com\/[^"]+\/tree\/[^"]+)"/g)].map(m => m[1]);
  assert.ok(external.length > 0, 'the bench links some skills straight to GitHub');
  for (const url of external) {
    const [, repo, ref] = url.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/tree\/([^/]+)\//);
    assert.equal(ref, catalog.repos[repo]?.commit_sha, `${url} should be pinned to the commit the bench graded`);
  }
  assert.equal(skillHref({repo: 'example/missing', slug: 'x', dir: 'skills/x'}, {}), 'https://github.com/example/missing/tree/HEAD/skills/x');
});

test('the top Suede skills are featured above the leaderboard, outside the ranking', () => {
  const html = renderPage();
  const block = html.match(/<section id="suede-top"[\s\S]*?<\/section>/)?.[0];
  assert.ok(block, 'featured section is present');
  assert.ok(html.indexOf('id="suede-top"') < html.indexOf('id="leaderboard"'));
  const featured = [...block.matchAll(/<li><a href="#([^"]+)">/g)].map((m) => m[1]);
  assert.equal(featured.length, FEATURED_SUEDE);
  const suedeTable = html.slice(html.indexOf('<section id="suede" '));
  const rows = [...suedeTable.matchAll(/<tr id="([^"]+)">/g)].map((m) => m[1]);
  assert.deepEqual(featured, rows.slice(0, FEATURED_SUEDE), 'the picks are the top of the scored Suede table');
});

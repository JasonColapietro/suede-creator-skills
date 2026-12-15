import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {benchPool, renderPage} from '../scripts/build-bench.mjs';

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
  const scores = [...board.matchAll(/<td class="bench-num">(\d+)<\/td>\s*<td class="bench-num">[A-F][+-]?<\/td>/g)].map(m => +m[1]);
  assert.ok(scores.length === ranks.length && scores.every((s, i) => i === 0 || s <= scores[i - 1]), 'ranked by score');
  assert.match(html.split('id="suede"')[1], /suede-seo-audit/);
});

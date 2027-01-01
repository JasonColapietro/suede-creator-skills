// The links between listing pages. Run through test_directory_growth.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { fillPanels, planRelated, isRecommendable, PANEL_SIZE, MIN_RELATED, CLOSEST } from '../scripts/directory/related-listings.mjs';

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const skill = (repo, slug, extra = {}) => ({ id: `${repo}/${slug}`, repo, repo_slug: repo, slug, name: slug, description: '', category: 'testing', score: 90, featured: true, ...extra });
const plan = (skills, options = {}) => planRelated(skills, { topicIds: () => [], similar: () => [], isFirstParty: s => s.repo.startsWith('suede-ai/'), ...options });
const ids = list => list.map(s => s.id);

test('a listing links to the closest matches from other publishers and never to unrelated skills', () => {
  const page = skill('a/one', 'browser-tests', { description: 'Write Playwright browser tests for a checkout form.' });
  const close = skill('b/two', 'playwright-checks', { description: 'Run Playwright browser checks on a form.' });
  const unrelated = skill('c/three', 'tax-return', { description: 'Prepare an annual tax return.' });
  const { category } = plan([page, close, unrelated, skill('d/four', 'recipes', { description: 'Plan dinner recipes.' })]);
  assert.deepEqual(ids(category.get(page.id)), [close.id]);
});

test('one shared topic is not enough without any shared wording', () => {
  const page = skill('a/one', 'cost-report', { description: 'Break down a cloud invoice by team.' });
  const topicOnly = skill('b/two', 'market-watch', { description: 'Follow token prices on several blockchains.' });
  const close = skill('c/three', 'invoice-checks', { description: 'Compare a cloud invoice with last month.' });
  const { category } = plan([page, topicOnly, close], { topicIds: () => ['finance'] });
  assert.deepEqual(ids(category.get(page.id)), [close.id]);
});

test('a full page without the featured flag is linked, and a weak or withdrawn one is not', () => {
  const same = { description: 'Run Playwright browser tests.' };
  const page = skill('a/one', 'page', same);
  const full = skill('b/two', 'full', { ...same, featured: false, full_page: true });
  const moved = skill('c/three', 'moved', { ...same, route: { kind: 'moved', dir: 'skills/moved' } });
  const refused = [
    skill('d/four', 'row-only', { ...same, featured: false }), skill('e/five', 'low', { ...same, score: 79 }),
    ...['historical', 'retired', 'replacement', 'unavailable', 'legacy'].map(kind => skill(`f/${kind}`, kind, { ...same, route: { kind } })),
  ];
  const others = Array.from({ length: 40 }, (_, i) => skill(`g/${i}`, `other-${i}`, { description: 'Prepare an annual tax return.' }));
  const { category } = plan([page, full, moved, ...refused, ...others]);
  assert.deepEqual(ids(category.get(page.id)).sort(), [full.id, moved.id]);
  assert.deepEqual([full, moved, ...refused].map(isRecommendable), [true, true, ...refused.map(() => false)]);
});

test('close matches with few links are moved up; Suede skills never are', () => {
  // Twelve equally close skills. By closeness alone the first names would take
  // every place on every page and the last ones would get none.
  const group = Array.from({ length: 12 }, (_, i) => skill(`r${String(i).padStart(2, '0')}/x`, `s${i}`, { name: 'tests', description: 'Run Playwright browser tests.' }));
  const others = Array.from({ length: 12 }, (_, i) => skill(`z${i}/x`, `z${i}`, { category: 'other', description: `Topic number ${i} alone.` }));
  const own = skill('suede-ai/x', 'own', { name: 'tests', description: 'Run Playwright browser tests.' });
  const count = (category, id) => [...category.values()].filter(list => ids(list).includes(id)).length;
  const { category } = plan([...group, own, ...others]);
  for (const s of group) assert.ok(count(category, s.id) >= MIN_RELATED / 2, `${s.id} has ${count(category, s.id)}`);
  assert.equal(count(category, own.id), 0, 'closeness ties go by id, and need does not lift a Suede skill');
  for (const list of category.values()) assert.ok(list.length <= PANEL_SIZE);
});

test('the closest matches keep their places whatever the link counts are', () => {
  const pages = Array.from({ length: 9 }, (_, i) => skill(`p${i}/x`, `p${i}`));
  const similarity = (a, b) => 1 - Number(b.slug.slice(1)) / 10;
  const panels = fillPanels(pages, { candidates: () => pages, taken: () => new Set(), similarity, inbound: new Map(), needs: () => true });
  for (const s of pages) assert.deepEqual(ids(panels.get(s.id)).slice(0, CLOSEST), ids(pages.filter(o => o !== s)).slice(0, CLOSEST));
});

test('the published listings link by that rule', () => {
  const index = JSON.parse(read('docs/directory/search-index.json'));
  const byPath = new Map(index.map(r => [r.id.toLowerCase(), r]));
  const own = r => /^(jasoncolapietro\/suede-creator-skills|suede-ai\/)/i.test(r.id);
  const pages = index.filter(r => r.full && !own(r));
  const inbound = new Map(pages.map(r => [r.id, 0]));
  let toOwn = 0, rows = 0;
  for (const page of pages) {
    const html = read(`docs/directory/${page.id}/index.html`);
    const linked = new Set();
    for (const [, panel, body] of html.matchAll(/<h2 id="(similar|related|siblings)-title">([\s\S]*?)<\/section>/g)) {
      const links = [...body.matchAll(/<a class="link-row" href="([^"]+)"/g)].map(m => byPath.get(new URL(m[1], `https://example.test/${page.id}/`.toLowerCase()).pathname.slice(1, -1).toLowerCase()));
      assert.ok(links.length <= 6, `${page.id} ${panel}`);
      for (const r of links) {
        assert.ok(r, `${page.id} ${panel} links to a listing`);
        assert.ok(r.full, `${page.id} links to a page for ${r.id}`);
        if (panel !== 'siblings') {
          rows += 1; toOwn += own(r) ? 1 : 0;
          assert.ok([undefined, 'moved'].includes(r.source_status), `${page.id} recommends ${r.id}, ${r.source_status}`);
          if (panel === 'related') assert.ok(r.score >= 80, `${page.id} recommends ${r.id}, ${r.score}`);
        }
        linked.add(r.id);
      }
    }
    for (const id of linked) if (inbound.has(id)) inbound.set(id, inbound.get(id) + 1);
  }
  assert.ok(rows > 5000, `read ${rows} links`);
  assert.ok(toOwn / rows < 0.01, `${toOwn} of ${rows} links go to Suede's own skills`);
  const current = pages.filter(r => [undefined, 'moved'].includes(r.source_status));
  const alone = current.filter(r => inbound.get(r.id) < 3).map(r => r.id);
  assert.ok(alone.length <= current.length * 0.03, `${alone.length} of ${current.length} current listings have fewer than 3 links from other listings: ${alone.slice(0, 5)}`);
});

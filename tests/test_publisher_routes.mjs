import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { renderListing } from '../scripts/directory/listing-pages.mjs';
import { sourceRoute } from '../scripts/directory/source-routes.mjs';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const index = JSON.parse(read('docs/directory/search-index.json'));
const snapshot = JSON.parse(read('directory/skills.json'));

test('related listings give readers a direct choice based on their task', () => {
  for (const [id, related] of [
    ['googleworkspace/cli/gws-gmail-reply', 'googleworkspace/cli/gws-gmail-reply-all'],
    ['googleworkspace/cli/gws-drive', 'googleworkspace/cli/gws-drive-upload'],
    ['product-on-purpose/pm-skills/tool-design-sprint-readiness', 'product-on-purpose/pm-skills/tool-foundation-sprint-readiness'],
    ['coderabbitai/skills/code-review/alternatives', 'phuryn/pm-skills/code-review/alternatives'],
  ]) {
    const path = id + '/index.html';
    const page = renderListing(path, read('docs/directory/' + path));
    const block = page.match(/<section [^>]*id="task-choice"[\s\S]*?<\/section>/)?.[0];
    assert.ok(block, id);
    assert.ok(block.includes('href="/' + related + '/"'), related);
    assert.match(block, /<h2[^>]*>[^<]+<\/h2>/);
  }
});

test('a skill readers know by its package name keeps that name in the title and heading', () => {
  const title = html => html.match(/<title>([^<]*)<\/title>/)[1];
  for (const [slug, name, heading] of [
    ['grill-me', 'Grill Me', 'Grill Me: Plan and Design Interview'],
    ['grilling', 'Grilling', 'Grilling: Decision Stress Test'],
  ]) {
    const path = 'mattpocock/skills/' + slug + '/index.html';
    const html = renderListing(path, read('docs/directory/' + path));
    assert.equal(title(html), name + ' Skill for Claude Code | Matt Pocock');
    assert.ok(html.includes('<h1>' + heading + ' <span class="h1-sub">'), slug);
    const description = html.match(/<meta name="description" content="([^"]*)"/)[1];
    assert.ok(description.length >= 70 && description.length <= 155, slug + ' description is ' + description.length);
    assert.equal(JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).name, title(html));
  }
});

test('a skill that only calls other skills names them and links to a listing that has them', () => {
  for (const [slug, needs] of [['grill-me', ['grilling']], ['grill-with-docs', ['grilling', 'domain-modeling']]]) {
    const id = 'mattpocock/skills/' + slug;
    const choice = JSON.parse(read('directory/editorial/task-choices.json'))[id];
    if (!choice.source.includes('/blob/' + snapshot.repos['mattpocock/skills'].commit_sha + '/')) continue;
    const block = renderListing(id + '/index.html', read('docs/directory/' + id + '/index.html')).match(/<section [^>]*id="task-choice"[\s\S]*?<\/section>/)?.[0];
    for (const need of needs) {
      assert.ok(block?.includes(need), id + ' names ' + need);
      assert.ok(index.find(row => row.id === 'mattpocock/skills/' + need)?.full, need + ' has a listing');
    }
    assert.ok(needs.some(need => block.includes('href="/mattpocock/skills/' + need + '/"')), id);
  }
});

test('every published task choice points to a real comparison or review and its assessed source', () => {
  const choices = JSON.parse(read('directory/editorial/task-choices.json'));
  for (const [id, choice] of Object.entries(choices)) {
    const source = index.find(row => row.id === id.replace(/\/alternatives$/, ''));
    assert.ok(source?.full, id);
    const revision = snapshot.repos[source.repo].commit_sha;
    if (!choice.source.startsWith('https://github.com/' + source.repo + '/blob/' + revision + '/')) continue;
    const path = id + '/index.html';
    const html = renderListing(path, read('docs/directory/' + path));
    const section = html.match(/<section [^>]*id="task-choice"[\s\S]*?<\/section>/)?.[0];
    assert.ok(section?.includes('href="/' + choice.related + '/"'), id);
    assert.ok(section.includes('href="' + choice.source + '"'), id);
    assert.ok(read('docs/directory/' + choice.related + '/index.html').includes('<h1'), choice.related);
  }
});

test('moved design skills explain their output separately from the repository change', () => {
  for (const [slug, output] of [
    ['brandkit', 'brand board'],
    ['imagegen-frontend-mobile', 'onboarding'],
    ['imagegen-frontend-web', 'one horizontal image per section'],
  ]) {
    const id = 'leonxlnx/taste-skill/' + slug;
    const row = index.find(row => row.id === id);
    if (row?.source_status !== 'replacement') continue;
    const page = read('docs/directory/' + id + '/index.html');
    const lead = page.match(/<p class="lead">([^<]+)<\/p>/)?.[1];
    assert.ok(lead?.includes(output), id);
    assert.ok(!lead.includes('publisher moved'), id);
    assert.ok(page.includes('https://github.com/Leonxlnx/imagegen-skills/tree/main/skills/' + slug), id);
  }
});

test('stack commands only use install routes offered by the directory', () => {
  const allowed = new Set(index.filter(row => row.install).map(row => row.install.replaceAll("'", '')));
  const stacks = JSON.parse(read('directory/editorial/stacks.json')).stacks;
  const published = stacks.filter(item => item.status === 'published');
  assert.ok(published.length);
  for (const item of published) {
    const markdown = read(item.source);
    for (const [command] of markdown.matchAll(/^npx skills add .+$/gm)) {
      assert.ok(allowed.has(command.replaceAll("'", '')), item.source + ' - ' + command);
    }
  }
  const documents = read('docs/directory/stacks/documents-and-data/index.html');
  assert.ok(documents.includes('href="https://github.com/anthropics/skills/blob/main/README.md"'));
});

test('archived references do not reappear as live URLs in markup or editorial commands', () => {
  const unavailable = new Set();
  for (const row of index.filter(row => row.source_status === 'unavailable')) {
    unavailable.add(row.repo);
    const page = read('docs/directory/' + row.href.split('#')[0].replace(/^\/directory\//, '') + 'index.html');
    assert.ok(!page.toLowerCase().includes('https://github.com/' + row.repo.toLowerCase()), row.id);
    assert.ok(!page.includes('Read the publisher’s SKILL.md'), row.id);
  }
  const ui = read('docs/directory/stacks/ui-design/index.html');
  for (const repo of unavailable) assert.ok(!ui.includes('npx skills add https://github.com/' + repo));
  const search = read('docs/directory/stacks/seo-and-ai-search/index.html');
  const next = index.find(row => row.id === 'jeffallan/claude-skills/nextjs-developer');
  if (next?.source_status === 'moved') assert.ok(search.includes(next.install));
});

test('collection entries without their own page offer the same source guidance as the index', () => {
  const documents = new Map();
  for (const row of index.filter(row => row.source_status && !row.full)) {
    const [path, slug] = row.href.split('#');
    assert.equal(slug, row.id.split('/').at(-1));
    if (!documents.has(path)) documents.set(path, read('docs' + path + 'index.html'));
    const entry = documents.get(path).split('<tr id="' + slug + '"')[1]?.split('</tr>')[0];
    assert.ok(entry?.includes('class="source-update"'), row.id);
    assert.ok(entry.includes('<details class="row-source check-details"><summary>'), row.id);
    assert.ok(entry.includes('report.json'), row.id);
    if (row.publisher_setup_url) assert.ok(entry.includes('href="' + row.publisher_setup_url + '"'), row.id);
    if (row.install) {
      assert.ok(entry.includes(row.install), row.id);
      assert.ok(entry.includes('data-copy-target="row-install-' + slug + '"'), row.id);
    } else {
      assert.ok(!entry.includes('data-copy-target="row-install-'), row.id);
    }
  }
});

test('only a verified move keeps a folder command and the score stays with the assessed source', () => {
  const routes = new Set();
  for (const row of index.filter(item => item.source_status)) {
    const source = snapshot.skills.find(s => s.repo === row.repo && s.slug === row.id.split('/').at(-1));
    const route = sourceRoute(source, snapshot.repos[row.repo].commit_sha);
    assert.equal(route.kind, row.source_status);
    assert.equal(sourceRoute(source, '0'.repeat(40)), null);
    assert.equal(row.score, source.score);
    assert.equal(row.grade, source.grade);
    assert.equal(row.license, source.license);
    routes.add(route.kind);
    if (route.kind === 'moved') {
      assert.equal(row.install, 'npx skills add https://github.com/' + row.repo + '/tree/main/' + route.dir);
    } else {
      assert.equal(row.install, null, row.id);
    }
    if (!row.full) continue;
    const html = read('docs/directory/' + row.id + '/index.html');
    assert.ok(html.includes('id="install-title"'));
    assert.ok(html.includes('class="source-update"'));
    if (route.kind === 'unavailable') {
      assert.ok(!html.includes('href="https://github.com/' + row.repo + '/'));
      assert.ok(html.includes('report.json'));
    }
    if (row.install) assert.ok(html.includes(row.install));
    else assert.ok(!html.includes('data-copy-target="install-cli"'));
  }
  assert.ok(routes.size > 0);
});

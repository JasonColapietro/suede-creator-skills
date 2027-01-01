import './test_openai_plugin.mjs';
import './test_visibility_scope.mjs';
import './test_pack_ship.mjs';
import './test_founder_recognition.mjs';
import './test_creator_site_schema.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { syncFirstPartyPublic } from '../scripts/sync-first-party-public.mjs';
const { load } = createRequire(import.meta.url)('js-yaml');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(p, 'utf8');
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'suede-branding-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const dir of ['skills/suede-example', 'mcp', 'docs/skills']) fs.mkdirSync(path.join(root, dir), { recursive: true });
  fs.writeFileSync(path.join(root, 'skills/suede-example/SKILL.md'), '---\nname: suede-example\ndescription: Use when asked to inspect a workflow.\nmetadata:\n  display-name: Suede Example Skills\n---\n# Suede Example Skills\n');
  const catalog = { name: 'Suede Skills MCP', version: '1.2.3', specialties: [{ key: 'example', lanes: ['stable'] }], plugins: [{ name: 'suede-workflow-skills', displayName: 'Suede Workflow Skills', skills: ['suede-example'] }], skills: [{ name: 'suede-example', specialty: 'example', lane: 'stable', description: 'Old description', useWhen: 'Keep benefit' }] };
  fs.writeFileSync(path.join(root, 'mcp/catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
  const page = '<title>Old task</title><meta property="og:title" content="Old task"><meta name="twitter:title" content="Old task"><link rel="canonical" href="https://skills.suedeai.ai/skills/suede-example.html"><script type="application/ld+json">{"@type":"TechArticle","headline":"Old task","author":{"name":"Jason Colapietro"},"name":"Old article identity","isPartOf":{"name":"Suede Creator Skills"}}</script><h1><span class="h1-task">Old task</span> Benefit stays.</h1><p>Manual editorial copy stays.</p><code>suede-example</code>';
  fs.writeFileSync(path.join(root, 'docs/skills/suede-example.html'), page);
  fs.writeFileSync(path.join(root, 'docs/skills/retired.html'), '<title>Historical title</title>');
  fs.writeFileSync(path.join(root, 'docs/skills/index.html'), '<h1>Suede Creator Skills for founders</h1><a href="./suede-example.html"><b>suede-example</b><span>Benefit stays.</span></a><code>suede-example</code>');
  fs.writeFileSync(path.join(root, 'docs/llms.txt'), '- [Old](https://skills.suedeai.ai/skills/suede-example.html): Keep description.\n- [Other](https://skills.suedeai.ai/directory/)\n');
  const schema = { '@graph': [
    { '@type': 'WebSite', name: 'Suede Skills' },
    { '@type': 'ItemList', itemListElement: [
      { '@type': 'ListItem', name: 'Old', url: 'https://skills.suedeai.ai/skills/suede-example.html' },
      { '@type': 'ListItem', name: 'Other', url: 'https://example.com/skills/suede-example.html' },
    ] },
  ] };
  fs.writeFileSync(path.join(root, 'docs/index.html'), '<script type="application/ld+json">\n' + JSON.stringify(schema, null, 2) + '\n</script><p>Old</p>');
  return { root, catalog, page };
}
test('sync updates only the labels of first-party skill links in the source guide', t => {
  const { root } = fixture(t);
  const source = path.join(root, 'docs/llms.txt');
  const before = read(source);
  assert.ok(syncFirstPartyPublic(root, { check: true }).includes('docs/llms.txt'));
  assert.equal(read(source), before);
  syncFirstPartyPublic(root);
  assert.equal(read(source), before.replace('[Old]', '[Suede Example Skills]'));
  assert.deepEqual(syncFirstPartyPublic(root, { check: true }), []);
});

test('sync aligns homepage structured data with skill names and keeps the rest of the page intact', t => {
  const { root } = fixture(t);
  const home = path.join(root, 'docs/index.html');
  const before = read(home);
  assert.ok(syncFirstPartyPublic(root, { check: true }).includes('docs/index.html'));
  assert.equal(read(home), before);
  syncFirstPartyPublic(root);
  assert.equal(read(home), before.replace('"name": "Old"', '"name": "Suede Example Skills"'));
  assert.deepEqual(syncFirstPartyPublic(root, { check: true }), []);
});

test('search and share titles reflect the installers on the page', t => {
  const { root, page } = fixture(t);
  const file = path.join(root, 'docs/skills/suede-example.html');
  for (const labels of [[], ['Codex'], ['Claude Code'], ['Claude Code', 'Codex']]) {
    const buttons = labels.map(label => `<span class="install-label">${label}</span>`).join('');
    fs.writeFileSync(file, page + buttons);
    syncFirstPartyPublic(root);
    const html = read(file);
    const name = 'Suede Example Skills';
    const expected = labels.length ? name + ' for ' + labels.join(' & ') : name;
    const escaped = expected.replaceAll('&', '&amp;');
    assert.ok(html.includes(`<title>${escaped}</title>`), expected);
    assert.ok(html.includes(`property="og:title" content="${escaped}"`), expected);
    assert.ok(html.includes(`name="twitter:title" content="${escaped}"`), expected);
    assert.equal(JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).headline, expected);
    assert.ok(html.includes(`<span class="h1-task">${name}</span>`));
    assert.deepEqual(syncFirstPartyPublic(root, { check: true }), []);
  }
});

test('sync updates public identities while preserving machine routing and manual page copy', t => {
  const { root, catalog, page } = fixture(t);
  const before = read(path.join(root, 'mcp/catalog.json'));
  assert.ok(syncFirstPartyPublic(root, { check: true }).length > 0);
  assert.equal(read(path.join(root, 'mcp/catalog.json')), before, '--check must not write');
  syncFirstPartyPublic(root);
  const after = JSON.parse(read(path.join(root, 'mcp/catalog.json')));
  assert.equal(after.name, 'Suede Skills');
  assert.equal(fs.existsSync(path.join(root, 'skills/suede-example/agents/openai.yaml')), false, 'optional UI config is not invented');
  assert.deepEqual(after.specialties, catalog.specialties);
  assert.deepEqual(after.plugins.map(p => [p.name, p.skills]), catalog.plugins.map(p => [p.name, p.skills]));
  assert.deepEqual(after.skills.map(s => [s.name, s.specialty, s.lane, s.useWhen]), catalog.skills.map(s => [s.name, s.specialty, s.lane, s.useWhen]));
  assert.equal(after.skills[0].displayName, 'Suede Example Skills');
  assert.equal(after.skills[0].description, 'Use when asked to inspect a workflow.');
  const html = read(path.join(root, 'docs/skills/suede-example.html'));
  assert.match(html, /<span class="h1-task">Suede Example Skills<\/span> Benefit stays/);
  assert.match(html, /<title>Suede Example Skills<\/title>/);
  assert.ok(html.includes('<p>Manual editorial copy stays.</p><code>suede-example</code>'));
  assert.ok(html.includes(page.match(/<link rel="canonical"[^>]+>/)[0]));
  const ld = JSON.parse(html.match(/application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(ld.headline, 'Suede Example Skills');
  assert.equal(ld.author.name, 'Jason Colapietro');
  assert.equal(ld.name, 'Suede Example Skills');
  assert.equal(read(path.join(root, 'docs/skills/retired.html')), '<title>Historical title</title>');
  assert.match(read(path.join(root, 'docs/skills/index.html')), /<b>Suede Example Skills<\/b><span>Benefit stays/);
  assert.deepEqual(syncFirstPartyPublic(root, { check: true }), [], 'sync is idempotent');
});
test('installed UI labels synchronize without changing prompts, policy, or optional-file behavior', t => {
  const { root } = fixture(t);
  const relative = 'skills/suede-example/agents/openai.yaml';
  const target = path.join(root, relative);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const config = 'interface:\n  display_name: "Old UI label"\n  short_description: "Keep benefit"\n  default_prompt: "Use $suede-example on [target]."\npolicy:\n  allow_implicit_invocation: false\n';
  fs.writeFileSync(target, config);
  assert.ok(syncFirstPartyPublic(root, { check: true }).includes(relative));
  assert.equal(read(target), config, '--check never changes UI config');
  syncFirstPartyPublic(root);
  assert.equal(read(target), config.replace('"Old UI label"', '"Suede Example Skills"'));
  assert.deepEqual(syncFirstPartyPublic(root, { check: true }), []);
});
test('rejects an identity mismatch before writing any catalog or page', t => {
  const { root } = fixture(t); const file = path.join(root, 'skills/suede-example/SKILL.md');
  fs.writeFileSync(file, read(file).replace('name: suede-example', 'name: renamed-machine'));
  const before = read(path.join(root, 'mcp/catalog.json'));
  assert.throws(() => syncFirstPartyPublic(root), /identity|name/i);
  assert.equal(read(path.join(root, 'mcp/catalog.json')), before);
});
test('all active first-party sources, catalog entries, and public titles share their declared brand', () => {
  const catalog = JSON.parse(read(path.join(ROOT, 'mcp/catalog.json')));
  assert.equal(catalog.name, 'Suede Skills');
  const active = fs.readdirSync(path.join(ROOT, 'skills'))
    .filter(name => fs.existsSync(path.join(ROOT, 'skills', name, 'SKILL.md'))).sort();
  assert.deepEqual(catalog.skills.map(skill => skill.name).sort(), active);
  for (const name of ['suede-design', 'suede-component-lab', 'suede-interface-explain']) {
    assert.ok(active.includes(name), `missing interface owner: ${name}`);
  }
  const home = read(path.join(ROOT, 'docs/index.html'));
  const graph = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const listed = graph.find(node => node['@type'] === 'ItemList').itemListElement;
  assert.equal(listed.length, catalog.skills.length);
  const byUrl = new Map(listed.map(item => [item.url, item.name]));
  const discovery = read(path.join(ROOT, 'docs/llms.txt'));
  for (const skill of catalog.skills) {
    assert.equal(byUrl.get('https://skills.suedeai.ai/skills/' + skill.name + '.html'), skill.displayName);
    assert.ok(discovery.includes('[' + skill.displayName + '](https://skills.suedeai.ai/skills/' + skill.name + '.html)'), skill.name);
    const source = read(path.join(ROOT, 'skills', skill.name, 'SKILL.md'));
    const fm = load(source.match(/^---\n([\s\S]*?)\n---/)[1]);
    assert.equal(fm.name, skill.name);
    if (skill.name === 'suede-graph-flo-xr') assert.equal(fm.metadata['display-name'], 'Suede Graph Flo XR');
    else if (skill.name === 'open-web-foundation') assert.equal(fm.metadata['display-name'], 'The Open Web Foundation by Suede');
    else assert.match(fm.metadata['display-name'], /^Suede(?! AI\b| Labs\b)(?: .+)? Skills$/);
    assert.equal(skill.displayName, fm.metadata['display-name']);
    assert.equal(skill.description, fm.description);
    const agentConfig = path.join(ROOT, 'skills', skill.name, 'agents/openai.yaml');
    if (fs.existsSync(agentConfig)) assert.equal(load(read(agentConfig)).interface.display_name, skill.displayName, skill.name);
    const html = read(path.join(ROOT, 'docs/skills', skill.name + '.html'));
    assert.ok(html.includes(`<span class="h1-task">${skill.displayName.replaceAll('&', '&amp;')}</span>`), skill.name);
  }
  assert.deepEqual(syncFirstPartyPublic(ROOT, { check: true }), []);
});

// Cross-site linking (2026-12-05): every footer on skills.suedeai.ai and
// suedeai.directory links Suede Agent Studio and its four product clusters.
test('footers link Suede Agent Studio and its four product clusters', () => {
  const hrefs = ['https://suedeai.app/', ...['find', 'answer', 'sell', 'grow'].map(g => `https://suedeai.app/features#product-sites-${g}`)];
  const sources = ['scripts/build-directory.mjs', 'scripts/build-listings.mjs', 'scripts/build-book-site.mjs', 'docs/index.html', 'docs/guide.html', 'docs/plugins.html'];
  for (const file of sources) {
    const body = read(path.join(ROOT, file));
    for (const href of hrefs) assert.ok(body.includes(`href="${href}"`), `${file} misses ${href}`);
  }
});

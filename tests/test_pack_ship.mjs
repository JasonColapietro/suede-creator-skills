import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { versionReport, homepageLinkIssues, drift, inventoryIssues, themeIssues, receiptFor } from '../scripts/lib/pack-ship.mjs';

test('ship log warns ten commits early, including pending merges, with the existing inclusive limit', () => {
  for (const [distance, level] of [[29,'ok'], [30,'warn'], [40,'warn'], [41,'late']]) {
    assert.equal(drift(895, 895, distance, 0).level, level);
    assert.equal(drift(895, 895 - distance, null, 0).level, level);
    assert.equal(drift(895, 895 + distance, null, 0).level, level);
  }
  assert.equal(drift(895, 867, 28, 2).level, 'warn');
  assert.equal(drift(895, 855, 40, 1).level, 'late');
  assert.equal(drift(895, 936, null, 3).level, 'late');
});

test('pack inventory compares the entire source, including root files and scoped updates', () => {
  const hash = value => createHash('sha256').update(value).digest('hex');
  const receipt = { source_files: { 'README.md':hash('old'), 'skills/a/SKILL.md':hash('a'), 'skills/a/gone':hash('x') } };
  const current = new Map([['README.md',hash('new')], ['skills/a/SKILL.md',hash('a')], ['skills/a/extra',hash('y')]]);
  assert.deepEqual(inventoryIssues(receipt, [], current), ['changed README.md','added skills/a/extra','removed skills/a/gone']);
  current.delete('skills/a/extra');
  current.set('skills/a/gone', hash('x'));
  assert.deepEqual(inventoryIssues(receipt, [{source_files:{'README.md':hash('new')}}], current), []);
});

test('use exactly one intake matching the dataset revision, independent of filename order', () => {
  const files = [{source_revision:'b'}, {source_revision:'a'}];
  assert.equal(receiptFor(files,'b'), files[0]);
  assert.throws(() => receiptFor(files, 'c'));
  assert.throws(() => receiptFor([...files,files[0]], 'b'));
});

test('screenshots require a rendered current theme over HTTP and no overflow', () => {
  const good = { protocol:'http:', styles:['/assets/pack-masthead.css','/assets/skills-theme.css'],
    accent:'#d9ff5c', background:'rgb(1, 1, 2)', heading:'Geist, sans-serif', loaded:true, overflow:0 };
  assert.deepEqual(themeIssues(good, true), []);
  for (const bad of [{protocol:'file:'},{accent:'#ca8d22'},{heading:'Georgia'},{loaded:false},
    {styles:['/assets/skills-theme.css']},{styles:['/assets/pack-masthead.css']},{overflow:1},{background:'white'}]) {
    assert.ok(themeIssues({...good,...bad}, true).length);
  }
  assert.deepEqual(themeIssues({...good,styles:['/assets/skills-theme.css']}, false), []);
});

test('the homepage catalog needs one real link per skill, including rows and chips', () => {
  const row = '<a class="catalog-row" href="skills/one.html"><span>One</span></a>';
  const chip = '<a class="catalog-chip" href="skills/two.html">Two</a>';
  const check = links => homepageLinkIssues(`
    <script type="application/ld+json">{"url":"https://skills.suedeai.ai/skills/one.html"}</script>
    <section id="catalog"><details><summary>Browse</summary>
      <!-- ${row} -->${links}${chip}
    </details></section>
    <footer>${row}</footer>`, ['one', 'two']);
  assert.deepEqual(check(row), []);
  for (const broken of ['', row.replace('href=', 'data-href='), row.replace('<a ', '<a hidden '),
    row.replace('skills/', 'https://example.org/skills/'), row.replace('one.html', 'two.html')]) {
    assert.ok(check(broken).includes('missing homepage catalog link one'));
  }
  assert.deepEqual(check(row + row), ['duplicate homepage catalog link one']);
});

test('version drift uses the last VERSION change on main, including changes merged since then', t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'pack-version-'));
  t.after(() => fs.rmSync(cwd, { recursive:true, force:true }));
  const git = (...args) => execFileSync('git', ['-c', 'user.email=test@example.org', '-c',
    'user.name=Test', '-c', 'commit.gpgSign=false', ...args], { cwd, encoding:'utf8' }).trim();
  function write(file, value) {
    fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive:true });
    fs.writeFileSync(path.join(cwd, file), value);
  }
  function bump(version) {
    write('VERSION', version + '\n');
    for (const file of ['.claude-plugin/plugin.json', '.codex-plugin/plugin.json']) {
      write(file, JSON.stringify({version}));
    }
  }
  function land() {
    git('add', '.');
    git('commit', '-qm', 'fixture');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  }
  git('init', '-q');
  bump('0.20.1');
  write('skills/one/SKILL.md', 'original');
  write('skills/old/SKILL.md', 'old');
  land();
  write('docs/index.html', 'Updated copy');
  write('skills/one/CARD.md', 'Generated card');
  land();
  assert.equal(versionReport(cwd).warn, false);
  write('skills/one/references/example.md', 'new example');
  write('skills/one/scripts/helper.py', 'print(1)');
  land();
  assert.match(versionReport(cwd).message, /1 updated.*one/);
  write('skills/two/SKILL.md', 'new');
  fs.unlinkSync(path.join(cwd, 'skills/old/SKILL.md'));
  const report = versionReport(cwd);
  assert.equal(report.warn, true);
  assert.match(report.message, /0\.20\.1/);
  assert.match(report.message, /1 added.*two/);
  assert.match(report.message, /1 removed.*old/);
  write('VERSION', '0.20.2');
  assert.equal(versionReport(cwd).warn, true, 'a partial bump leaves plugin installs stale');
  bump('0.20.2');
  assert.equal(versionReport(cwd).warn, false);
  land();
  assert.equal(versionReport(cwd).warn, false);
  write('skills/one/SKILL.md', 'local edit');
  assert.equal(versionReport(cwd).warn, true);
});

test('skill pages include both first-install steps in the copyable commands', async () => {
  const { installerIssues, installIssues } = await import('../scripts/lib/pack-ship.mjs');
  const page = fs.readFileSync('docs/skills/suede-pack-ship.html', 'utf8');
  const installer = fs.readFileSync('docs/plugins.html', 'utf8');
  assert.deepEqual(installIssues(page), []);
  assert.deepEqual(installerIssues(installer), []);
  assert.ok(installerIssues(installer.replace('codex plugin marketplace add', 'wrong')).length);
  const setup = 'codex plugin marketplace add JasonColapietro/suede-creator-skills --ref main';
  for (const broken of [page.replace(setup, ''), page.replace('--ref main', '--ref wrong'),
    page.replace('codex plugin add suede-skills@suede-codex', ''), page.replace('data-install-copy', 'disabled')]) {
    assert.ok(installIssues(broken).length);
  }
});

test('catalog release summary follows homepage entries and links to the full history', async () => {
  const { syncCatalogLog } = await import('../scripts/lib/catalog-log.mjs');
  const home = fs.readFileSync('docs/index.html', 'utf8');
  const catalog = fs.readFileSync('docs/skills/index.html', 'utf8');
  assert.ok(syncCatalogLog(home, catalog) === catalog, 'catalog summary is stale');
  const changed = home.replace(/<h3 class="clog-title">[^<]*<\/h3>/, '<h3 class="clog-title">A new change</h3>');
  assert.match(syncCatalogLog(changed, catalog), /<h3 class="clog-title">A new change<\/h3>/);
  for (const stale of [catalog.replace(/class="clog-fresh">Version [^ ]+/, 'class="clog-fresh">Version 0.0.0'),
    catalog.replace(/class="clog-date">[\d-]+/, 'class="clog-date">2000-01-01'),
    catalog.replace(/class="clog-hash[^"]*" href="[^"]+"/, 'class="clog-hash" href="#wrong"'),
    catalog.replace(/(<a id="hero-shiplog"[^>]*href=")[^"]+/, '$1#changelog')]) {
    assert.ok(stale !== catalog, 'fixture must alter the catalog');
    assert.ok(syncCatalogLog(home, stale) === catalog, 'stale release must be repaired');
  }
});

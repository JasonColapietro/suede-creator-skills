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

// Claude Code reads two pasted /plugin lines as one command and installs nothing,
// so anything copied whole has to be the terminal form.
test('every install block, strip and copy button gives commands that work when pasted together', async () => {
  const { claudeInstall, installIssues, slashPairs, stripCommand } = await import('../scripts/lib/pack-ship.mjs');
  for (const plugin of ['suede-skills', 'suede-marketing']) {
    assert.deepEqual(claudeInstall(plugin).split('\n'), [
      'claude plugin marketplace add JasonColapietro/suede-creator-skills &&', `  claude plugin install ${plugin}@suede`]);
  }
  const add = '/plugin marketplace add a/b';
  for (const broken of [`<pre><code>${add}\n/plugin install c@d</code></pre>`, `data-copy="${add}&#10;/plugin install c@d"`,
    `var cmd='${add}\\n/plugin install c@d';`, `<code>${add} &rarr; /plugin install c@d</code>`,
    `<pre><span class="install-prompt">$</span> ${add}\n<span class="install-prompt">$</span> /plugin install c@d</pre>`]) {
    assert.equal(slashPairs(broken).length, 1, broken);
  }
  assert.deepEqual(slashPairs(`<pre>${add}</pre>\n<pre>/plugin install c@d</pre>`), [], 'separate steps are fine');

  // The directory has its own generator and tests.
  const pages = fs.globSync(['docs/**/*.{html,txt}', 'mcp/*']).filter(file => !file.startsWith('docs/directory/'));
  let blocks = 0, strips = 0;
  for (const file of pages) {
    const page = fs.readFileSync(file, 'utf8');
    const plugin = file === 'docs/marketing.html' ? 'suede-marketing' : 'suede-skills';
    assert.deepEqual(slashPairs(page), [], file);
    if (page.includes('class="install-block"')) { blocks++; assert.deepEqual(installIssues(page, plugin), [], file); }
    if (/class="ship-strip-row">\s*<code>/.test(page)) { strips++; assert.ok(page.includes(stripCommand(plugin)), file + ' strip command'); }
  }
  const skills = JSON.parse(fs.readFileSync('mcp/catalog.json', 'utf8')).skills.length;
  assert.equal(blocks, skills + 1, 'every skill page and the marketing page');
  assert.ok(strips > skills, 'strips found');

  const home = fs.readFileSync('docs/index.html', 'utf8');
  const shown = home.match(/<code id="install-cmd"[^>]*>([^<]*)<\/code>/)[1];
  const copied = [...home.matchAll(/var cmd='(claude [^']*)'/g)].map(match => match[1].replace('\\n', '\n'));
  assert.deepEqual([shown, ...copied].map(text => text.replaceAll('&amp;', '&')), Array(3).fill(claudeInstall()));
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

test('Pack Ship catches stale README artwork even with the correct headline total', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pack-readme-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const generator = 'scripts/build-readme-art.mjs';
  const folder = 'docs/assets/readme/';
  const graphics = ['hero.svg', 'hero-mobile.svg', 'pack-map.svg', 'how-it-works.svg', 'ship-grade.svg'];
  const file = name => path.join(root, name);
  for (const name of [generator, 'mcp/catalog.json', 'docs/assets/pack-masthead.css',
    'docs/assets/fonts/geist-var-latin.woff2', 'docs/assets/favicon-64.png', 'README.md']) {
    fs.mkdirSync(path.dirname(file(name)), {recursive: true});
    fs.copyFileSync(name, file(name));
  }
  const run = (...args) => execFileSync(process.execPath, args, {cwd:root, stdio:'pipe', encoding:'utf8'});
  const read = name => fs.readFileSync(file(name), 'utf8');
  const snapshot = () => [...graphics.map(name => read(folder + name)), read('README.md')];
  // Start with the committed assets. Neither a stale checkout nor a stale
  // generator should be able to bless itself by rendering before comparison.
  fs.mkdirSync(file(folder), {recursive:true});
  for (const name of graphics) fs.copyFileSync(folder + name, file(folder + name));
  run(generator, '--check');
  const fresh = snapshot();
  const {skills, specialties} = JSON.parse(read('mcp/catalog.json'));
  const corrupt = (name, pattern, replacement) => {
    const before = read(name);
    const after = before.replace(pattern, replacement);
    assert.ok(after !== before, name);
    fs.writeFileSync(file(name), after);
  };
  const tile = /<rect [^>]*width="22" height="22"\/>/g;
  for (const name of ['hero.svg', 'hero-mobile.svg']) {
    const svg = read(folder + name);
    assert.equal(svg.match(tile).length, skills.length);
    corrupt(folder + name, new RegExp(tile.source), '');
    assert.ok(read(folder + name).includes('>' + skills.length + '</text>'));
  }
  const map = read(folder + 'pack-map.svg');
  const slugs = [...map.matchAll(/<text [^>]*font-size="14.5">([^<]+)<\/text>/g)]
    .flatMap(match => match[1].split(' · '));
  assert.deepEqual(slugs.sort(), skills.map(skill => skill.name.replace(/^suede-/, '')).sort());
  for (const s of specialties) {
    const count = skills.filter(skill => skill.specialty === s.key).length;
    assert.ok(read('README.md').includes(s.label.replaceAll('&', 'and') + ' ' + count));
  }
  corrupt(folder + 'pack-map.svg', /pack-ship/, 'retired-skill');
  corrupt(folder + 'how-it-works.svg', /\d+ descriptions/, '0 descriptions');
  corrupt(folder + 'ship-grade.svg', /<rect [^>]*\/>/, '');
  corrupt('README.md', /Ship \d+, Craft/, 'Ship 999, Craft');
  const stale = snapshot();
  assert.throws(() => run(path.resolve('scripts/pack-ship.mjs'), 'check'), error => {
    for (const name of graphics) assert.ok(error.stderr.includes(folder + name), name);
    assert.match(error.stderr, /README\.md.*alt/);
    assert.match(error.stderr, /node scripts\/build-readme-art\.mjs/);
    return true;
  });
  assert.deepEqual(snapshot(), stale, 'the check must be read-only');
  run(generator);
  assert.deepEqual(snapshot(), fresh);
  fs.unlinkSync(file(folder + 'hero-mobile.svg'));
  assert.throws(() => run(generator, '--check'), /hero-mobile\.svg/);
  run(generator);
  run(generator, '--check');
});

test('Pack Ship verifies the real MCP tools and resources across every profile', async () => {
  const { auditProfiles } = await import('../scripts/lib/mcp-profiles.mjs');
  const catalog = JSON.parse(fs.readFileSync('mcp/catalog.json', 'utf8'));
  const marketplace = JSON.parse(fs.readFileSync('.claude-plugin/marketplace.json', 'utf8'));
  const { profiles, issues } = auditProfiles(catalog, marketplace);
  assert.deepEqual(profiles.sort(), [
    'all', 'artist', 'consumer', 'craft', 'creator', 'demand', 'found',
    'marketing', 'position', 'revenue', 'ship', 'workflow'
  ]);
  assert.deepEqual(issues, []);
});

test('Pack Ship rejects partial installs, inflated counts and a missing marketing skill independently', async () => {
  const { probeProfile, checkProfile } = await import('../scripts/lib/mcp-profiles.mjs');
  const catalog = JSON.parse(fs.readFileSync('mcp/catalog.json', 'utf8'));
  const bundle = catalog.plugins.find(p => p.name === 'suede-marketing');
  const expected = catalog.skills.filter(s => bundle.skills.includes(s.name));
  const good = probeProfile('marketing', expected.map(s => s.name));
  const clip = 'suede-clip-to-guide';
  assert.ok(expected.some(s => s.name === clip));
  const errors = mutate => {
    const replies = structuredClone(good);
    mutate(replies);
    const issues = [];
    checkProfile('marketing', expected, replies, issue => issues.push(issue));
    return issues.join('\n');
  };
  assert.equal(errors(() => {}), '');
  assert.match(errors(r => { r.codex.content[0].text = 'Restart Codex.'; }), /stale codex install/);
  assert.match(errors(r => { r.plugin.content[0].text = ''; }), /stale plugin install/);
  assert.match(errors(r => { r.codex.structuredContent.commands.profileCodex += ' skills/suede-code'; }), /stale profileCodex/);
  assert.match(errors(r => { r.groups.structuredContent.specialties[0].count++; }), /advertises/);
  assert.match(errors(r => { r.groups.structuredContent.specialties[0].lanes[0].count++; }), /advertises/);
  assert.match(errors(r => {
    r.skills.structuredContent.skills = r.skills.structuredContent.skills.filter(s => s.name !== clip);
  }), /missing suede-clip-to-guide/);
  assert.match(errors(r => { r['get/' + clip].isError = true; }), /get_suede_skill failed for suede-clip-to-guide/);
});

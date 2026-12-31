// Run at the checkout root. Only "prepare", "directory" and "preview" write files.
import fs from 'node:fs';
import { auditProfiles } from './lib/mcp-profiles.mjs';
import { checkSocialCard } from './social-card.mjs';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { syncCatalogLog } from './lib/catalog-log.mjs';
import { installerIssues, installIssues, versionReport, currentReceipt, drift, homepageLinkIssues, inventoryIssues, repo } from './lib/pack-ship.mjs';

const read = file => fs.readFileSync(file, 'utf8');
const json = file => JSON.parse(read(file));
const git = (...args) => execFileSync('git', args, { encoding:'utf8', maxBuffer:16*1024*1024 }).trimEnd();
const run = (cmd, ...args) => execFileSync(cmd, args, { stdio:'inherit' });
const build = task => run('npm', 'run', task);
const updates = () => json('directory/intake/first-party-listing-updates.json');

function checkRelease() {
  const html = read('docs/index.html');
  const entry = html.match(/<li class="clog-item"[^>]*>[\s\S]*?<\/li>/)?.[0];
  const advertised = html.match(/class="clog-spark-caption[^"]*">(\d+) commits/);
  if (!entry || !advertised) throw new Error('Changelog entry or sparkline count missing');
  if (git('rev-parse','--is-shallow-repository') === 'true') throw new Error('Changelog unknown. Fetch full origin/main history.');
  const main = 'origin/main';
  const count = range => Number(git('rev-list', '--count', range));
  let base = null;
  if (entry.includes('data-status="prepared"')) {
    const hash = entry.match(/clog-base"[^>]*>base ([0-9a-f]{7,40})</)?.[1];
    if (!hash) throw new Error('Prepared changelog entry has no base');
    git('merge-base', '--is-ancestor', hash, main);
    git('merge-base', '--is-ancestor', hash, 'HEAD');
    base = count(hash + '..' + main);
  }
  const ahead = count(main + '..HEAD');
  const synthetic = process.env.GITHUB_EVENT_NAME === 'pull_request' && process.env.GITHUB_SHA === git('rev-parse', 'HEAD');
  const pending = ahead + Number(ahead > 0 && !synthetic);
  const actual = count(main);
  const {level, worst} = drift(actual, Number(advertised[1]), base, pending);
  const warning = level === 'ok' ? '' : ' Run npm run build:shiplog and review the diff.';
  const prefix = warning && process.env.GITHUB_ACTIONS ? '::warning::' : '';
  console.log(prefix + 'Changelog ' + level + ' | main ' + actual + ', advertised ' + advertised[1] +
    ', prepared base lag ' + (base ?? 'n/a') + ', pending ' + pending + ', worst ' + worst + '/40.' + warning);
  const report = versionReport();
  console.log((report.warn && process.env.GITHUB_ACTIONS ? '::warning::' : '') + report.message);
  return level;
}

function registration() {
  const issues = [];
  const catalog = json('mcp/catalog.json');
  const audit = auditProfiles(catalog, json('.claude-plugin/marketplace.json'));
  issues.push(...audit.issues);
  if (!audit.issues.length) console.log('Verified membership, counts and install commands for ' + audit.profiles.length + ' MCP profiles.');
  const active = fs.readdirSync('skills').filter(name => fs.existsSync('skills/' + name + '/SKILL.md'));
  for (const [label, names] of [
    ['MCP catalog', catalog.skills.map(s => s.name)],
    ['directory allowlist', json('directory/inclusions.json').skills[repo]]
  ]) {
    for (const name of active) if (!names.includes(name)) issues.push('missing ' + label + ' entry ' + name);
    for (const name of names) if (!active.includes(name)) issues.push('retired ' + label + ' entry ' + name);
  }
  const home = read('docs/index.html'), catalogPage = read('docs/skills/index.html');
  const index = catalogPage.replaceAll('href="./', 'href="');
  issues.push(...installerIssues(read('docs/plugins.html')));
  if (syncCatalogLog(home, catalogPage) !== catalogPage) {
    issues.push('Catalog changelog differs from homepage. Run npm run build:shiplog.');
  }
  issues.push(...homepageLinkIssues(home, active));
  for (const name of active) {
    const file = 'docs/skills/' + name + '.html';
    if (!fs.existsSync(file)) issues.push('missing page ' + name);
    else issues.push(...installIssues(read(file)).map(issue => file + ': ' + issue));
    if (!home.includes('https://skills.suedeai.ai/skills/' + name + '.html"')) issues.push('missing homepage schema entry ' + name);
    if (!index.includes('href="' + name + '.html"')) issues.push('missing catalog link ' + name);
  }
  return { active, issues };
}

function requireRegistration() {
  const { issues } = registration();
  if (issues.length) throw new Error(issues.join('\n'));
}

function check() {
  run('node', 'scripts/build-readme-art.mjs', '--check');
  checkSocialCard();
  const level = checkRelease();
  run('node', 'scripts/generate-sitemap.mjs', '--check');
  const data = json('directory/skills.json');
  const receipt = currentReceipt('.', data);
  const files = new Map();
  const paths = git('ls-files', '-z', '--cached').split('\0');
  for (const file of paths) {
    if (!file || (file.includes('/') && !file.startsWith('skills/'))) continue;
    if (!fs.existsSync(file)) continue;
    if (fs.realpathSync(file) !== process.cwd() + '/' + file || !fs.lstatSync(file).isFile()) {
      throw new Error('Unsupported source path ' + file);
    }
    files.set(file, createHash('sha256').update(fs.readFileSync(file)).digest('hex'));
  }
  // Flag untracked additions without opening arbitrary local files.
  for (const file of git('ls-files', '-z', '--others', '--exclude-standard').split('\0')) {
    if (file && (!file.includes('/') || file.startsWith('skills/'))) files.set(file, null);
  }
  const issues = inventoryIssues(receipt, updates(), files);
  const own = data.skills.filter(s => s.repo === repo).map(s => s.name);
  const { active, issues: missing } = registration();
  for (const name of active) if (!own.includes(name)) issues.push('missing directory listing ' + name);
  for (const name of own) if (!active.includes(name)) issues.push('retired directory listing ' + name);
  if (issues.length) issues.push('Review source changes, commit them and run the directory phase.');
  if (missing.length || issues.length) throw new Error([...missing, ...issues].join('\n'));
  console.log(active.length + ' skills registered, ' + files.size + ' source files match the reviewed inventory.');
  if (level === 'late') process.exitCode = 1;
}

function prepare() {
  build('build:shiplog');
  requireRegistration();
  checkRelease();
  for (const task of ['sync:collectors','build:lines','build:cards','build:skills-sh','build:related']) build(task);
  run('node','scripts/sync-first-party-public.mjs');
  run('node','scripts/build-marketing-page.mjs');
  run('node', 'scripts/build-readme-art.mjs');
  // The fixer can flag stale generated book pages before the book is rebuilt.
  const result = spawnSync('npm', ['run','fix:counts'], {stdio:'inherit'});
  if (![0,1].includes(result.status)) throw result.error || new Error('Count fixer interrupted');
  checkSocialCard();
  build('build:book');
  run('node','scripts/build-bench.mjs');
  run('node','scripts/generate-sitemap.mjs');
  build('build:listings');
  run('node','scripts/validate-skill-pack.mjs','--strict');
}

function directory(citations, date) {
  if (!citations || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Expected directory <citations.json> YYYY-MM-DD');
  if (updates().length) throw new Error('Reconcile active listing updates before a full intake');
  const revision = git('rev-parse','HEAD');
  const target = 'directory/intake/' + date + '-' + revision.slice(0,10) + '-suede-skills.json';
  if (fs.existsSync(target) || json('directory/skills.json').repos[repo].commit_sha === revision) {
    throw new Error('Already reviewed ' + revision);
  }
  requireRegistration();
  run('python3','scripts/directory/first_party.py','--source',process.cwd(),'--revision',revision,
    '--citations',citations,'--assessment-date',date,'--receipt',target);
  build('build:directory');
  run('node','scripts/build-bench.mjs');
  run('node','scripts/generate-sitemap.mjs');
  run('node','--test','tests/test_first_party_scores.mjs','tests/test_govisit_directory.mjs');
  check();
}

const [command = 'check', ...args] = process.argv.slice(2);
try {
  if (command === 'check') check();
  else if (command === 'prepare') prepare();
  else if (command === 'directory') directory(...args);
  else if (command === 'preview') {
    const { preview } = await import('./lib/pack-preview.mjs');
    await preview(args);
  } else throw new Error('Expected check, prepare, directory or preview');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

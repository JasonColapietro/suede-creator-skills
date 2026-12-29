import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { costLane, skillFlags } from '../scripts/directory/facets.mjs';
import { qualityScore } from '../scripts/directory/badges.mjs';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const repo = 'inhotel-io/govisit-toolkit';
const data = JSON.parse(read('directory/skills.json'));
const scope = JSON.parse(read('directory/inclusions.json'));
const notes = JSON.parse(read('directory/notes.json'));
const skills = data.skills.filter((s) => s.repo === repo);
// Receipts written by scripts/directory/ingest-accepted.py, oldest first.
const automatedIntakes = () => fs.readdirSync(new URL('../directory/reviews/', import.meta.url))
  .filter((d) => /^\d{4}-\d\d-\d\d-accepted-applicants$/.test(d)).sort();
const laterFirstPartyIntakes = () => fs.readdirSync(new URL('../directory/intake/', import.meta.url))
  .filter((f) => /^\d{4}-\d\d-\d\d-(?:(?:[a-z]+|[a-f0-9]{10})-)?suede-skills\.json$/.test(f) && f > '2026-12-12-suede-skills.json').sort();

test('GoVisit scope freezes 25 canonical packages and excludes native copies', () => {
  assert.equal(skills.length, 25);
  assert.equal(new Set(skills.map((s) => s.name)).size, 25);
  assert.ok(!scope.skills[repo].includes('govisit-search-availability'));
  assert.deepEqual(new Set(skills.map((s) => s.name)), new Set(scope.skills[repo]));
  assert.deepEqual(scope.skill_roots[repo], ['skills']);
  assert.deepEqual(new Set(skills.map((s) => s.dir)), new Set(scope.skill_paths[repo]));
  assert.equal(data.repos[repo].commit_sha, 'b32a16693ec6beb70ac7066eb45fab3f817096eb');
  assert.equal(data.repos[repo].assessment_date, '2026-12-01');
  assert.equal(data.repos[repo].withheld, 1);
  assert.equal(skills.filter((s) => s.featured).length, 12);
  for (const s of skills) {
    assert.equal(s.dir, `skills/${s.name}`);
    assert.equal(s.license, 'MIT');
    assert.equal(s.security_scan_status, 'not_scanned');
    assert.equal(s.score, qualityScore(s, data.repos[repo], data.generated));
    assert.equal(costLane(s), 'free-with-service');
    assert.ok(skillFlags(s).includes('network'));
    assert.ok(!skillFlags(s).includes('no-setup'));
    assert.ok(!s.install.mcp);
    assert.deepEqual(s.install.hosts, ['govisit.ai']);
  }
});

test('publisher and separate data terms appear before installation on every GoVisit surface', () => {
  const repository = read(`docs/directory/${repo}/index.html`);
  assert.ok(repository.includes('GoVisit.ai / inHotel Sàrl'));
  assert.ok(repository.includes('Service and licensing'));
  assert.ok(!repository.includes(`npx skills add https://github.com/${repo}</code>`));
  assert.ok(read('awesome/publishers.md').includes('GoVisit.ai / inHotel Sàrl'));
  for (const s of skills) {
    const note = notes[`${repo}/${s.slug}`];
    const row = repository.split(`<tr id="${s.slug}" `)[1]?.split('</tr>')[0];
    assert.ok(row?.includes(note.notice), s.name);
    assert.ok(row.includes(note.source));
    assert.ok(read(`docs/directory/${s.category}/index.html`).includes(note.notice));
    assert.ok(read(`awesome/categories/${s.category}.md`).includes(note.notice));
    const report = JSON.parse(read(`docs/directory/${repo}/${s.slug}/report.json`));
    assert.equal(report.service_notice, note.notice);
    assert.equal(report.service_terms_url, note.source);
    assert.deepEqual(report.install.hosts, ['govisit.ai']);
    if (s.featured) {
      const page = read(`docs/directory/${repo}/${s.slug}/index.html`);
      assert.ok(page.includes(note.text));
      assert.ok(!page.includes('its scripts use an HTTP client'));
      assert.ok(page.includes('Source assessed'));
      assert.ok(page.includes('need credentials, an MCP server or network access?'));
      assert.ok(!page.includes('At the October 22, 2026 snapshot its files'));
      assert.ok(page.includes('At the December 1, 2026 assessment its files'));
      assert.ok(page.includes('December 1, 2026'));
      assert.ok(page.indexOf(note.text) < page.indexOf('id="install-cli"'));
    }
  }
});

test('scoped intake preserves every existing publisher record', () => {
  const receipt = JSON.parse(read('directory/reviews/2026-11-11-govisit/scoped-ingestion.json'));
  assert.equal(receipt.existing_before_sha256, receipt.existing_after_sha256);
  // First-party listings change through their own scoped intake
  // (scripts/directory/first_party.py), so compare only third-party records
  // against the 66 first-party listings present when GoVisit was ingested.
  const firstParty = 'JasonColapietro/suede-creator-skills';
  const firstPartyAtIntake = 66;
  // Later scoped ingestions add accepted repositories; their receipts list them.
  const later = new Set(['2026-11-20-accepted-skills', '2026-11-26-accepted-skills', '2026-11-26-kling', '2026-11-30-accepted-skills', ...automatedIntakes()].flatMap((d) => JSON.parse(read(`directory/reviews/${d}/scoped-ingestion.json`)).added_repositories));
  const additions = new Set(JSON.parse(read('directory/reviews/2026-12-01-costory/scoped-ingestion.json')).added_skills);
  const thirdParty = data.skills.filter((s) => s.repo !== repo && s.repo !== firstParty && !later.has(s.repo) && !additions.has(`${s.repo}/${s.slug}`)).length;
  assert.equal(receipt.unchanged_existing_skills, thirdParty + firstPartyAtIntake);
  assert.equal(receipt.unchanged_existing_repositories, Object.keys(data.repos).filter((r) => !later.has(r)).length - 1);
});


test('new GoVisit listings carry their assessment date without changing the global snapshot', () => {
  assert.equal(data.generated, '2026-10-22');
  const ledger = JSON.parse(read('directory/listed-since.json'));
  const added = new Set(JSON.parse(read('directory/reviews/2026-12-01-govisit/scoped-ingestion.json')).added_skills);
  assert.equal(added.size, 3);
  for (const s of skills) assert.equal(ledger.dates[`${repo}/${s.slug}`], added.has(s.name) ? '2026-12-01' : '2026-11-11', s.name);
});

test('legacy full pages do not render an empty source assessment field', () => {
  const old = data.skills.find((s) => s.featured && !data.repos[s.repo].assessment_date);
  const page = read(`docs/directory/${old.repo}/${old.slug}/index.html`);
  assert.ok(!page.includes('<dt>Source assessed</dt><dd></dd>'));
});

test('all 25 accepted GoVisit skills have directory detail pages and collection links', () => {
  const collection = read(`docs/directory/${repo}/index.html`);
  for (const s of skills) {
    const page = read(`docs/directory/${repo}/${s.slug}/index.html`);
    assert.ok(page.includes(`https://suedeai.directory/${repo}/${s.slug}/`), s.slug);
    assert.ok(collection.includes(`href="${s.slug}/"`), s.slug);
    assert.ok(page.includes(notes[`${repo}/${s.slug}`].text), s.slug);
  }
});

test('v0.2.4 refresh preserves every other record and pins the reviewed release', () => {
  const receipt = JSON.parse(read('directory/reviews/2026-12-01-govisit/scoped-ingestion.json'));
  assert.equal(receipt.source_revision, data.repos[repo].commit_sha);
  assert.equal(receipt.other_records_before_sha256, receipt.other_records_after_sha256);
  const appRea = JSON.parse(read('directory/intake/2026-12-03-suede-skills.json'));
  const integrated = JSON.parse(read('directory/intake/2026-12-03-integrated-suede-skills.json'));
  assert.equal(receipt.dataset_after_sha256, appRea.dataset_before_sha256);
  assert.equal(appRea.dataset_after_sha256, integrated.dataset_before_sha256);
  const rescore = JSON.parse(read('directory/intake/2026-12-09-graded-v3.json'));
  assert.equal(integrated.dataset_after_sha256, rescore.dataset_before_sha256);
  const simplifier = JSON.parse(read('directory/intake/2026-12-12-suede-skills.json'));
  assert.equal(rescore.dataset_after_sha256, simplifier.dataset_before_sha256);
  assert.equal(simplifier.external_before_sha256, simplifier.external_after_sha256);
  // Later first-party intakes and accepted applicants listed by the weekly
  // refresh chain on from here, each starting from the dataset the last one wrote.
  const steps = [
    ...laterFirstPartyIntakes().map((f) => [f, JSON.parse(read(`directory/intake/${f}`)), 'external']),
    ...automatedIntakes().map((d) => [d, JSON.parse(read(`directory/reviews/${d}/scoped-ingestion.json`)), 'existing']),
  ];
  let dataset = simplifier.dataset_after_sha256;
  while (steps.length) {
    const next = steps.findIndex(([, step]) => step.dataset_before_sha256 === dataset);
    assert.ok(next >= 0, `no intake continues from ${dataset}: ${steps.map(([name]) => name).join(', ')}`);
    const [[name, step, preserved]] = steps.splice(next, 1);
    assert.match(step[`${preserved}_before_sha256`] ?? '', /^[a-f0-9]{64}$/, name);
    assert.equal(step[`${preserved}_before_sha256`], step[`${preserved}_after_sha256`], name);
    dataset = step.dataset_after_sha256;
  }
  assert.equal(dataset, createHash('sha256').update(read('directory/skills.json')).digest('hex'));
  assert.equal(appRea.external_before_sha256, appRea.external_after_sha256);
  assert.equal(appRea.external_after_sha256, integrated.external_before_sha256);
  assert.equal(integrated.external_before_sha256, integrated.external_after_sha256);
  assert.deepEqual(receipt.accepted_names, [...scope.skills[repo]].sort());
  assert.deepEqual(receipt.removed_skills, []);
  assert.deepEqual(receipt.withheld_skills.map((w) => w.name), ['govisit-search-availability']);
  assert.equal(receipt.security_scan_status, 'not_scanned');
  assert.equal(receipt.runtime_tested, false);
  const feature = JSON.parse(read('directory/featured-projects.json')).projects.find((p) => p.id === 'govisit');
  assert.equal(feature.commit, receipt.source_revision);
  assert.equal(feature.review, 'directory/reviews/2026-12-01-govisit.md');
});

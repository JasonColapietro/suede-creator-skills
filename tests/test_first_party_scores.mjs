import test from 'node:test';
import { currentReceipt } from '../scripts/lib/pack-ship.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { load } from 'js-yaml';
import { qualityScore } from '../scripts/directory/badges.mjs';

const root = process.env.SUEDE_TEST_REPO_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');
const repo = 'JasonColapietro/suede-creator-skills';
const datasetText = read('directory/skills.json');
const data = JSON.parse(datasetText);
const historicalReceipt = read('directory/intake/2026-10-31-interface-quality.json');
const novemberReceipt = read('directory/intake/2026-11-26-suede-skills.json');
const appReaReceipt = read('directory/intake/2026-12-03-suede-skills.json');
const decemberIntegration = read('directory/intake/2026-12-03-integrated-suede-skills.json');
const simplifierReceipt = read('directory/intake/2026-12-12-suede-skills.json');
const edgeReceipt = read('directory/intake/2026-12-15-suede-skills.json');
const linksReceipt = read('directory/intake/2026-12-15-links-suede-skills.json');
const agentsReceipt = read('directory/intake/2026-12-18-suede-skills.json');
const redirectsReceipt = read('directory/intake/2026-12-18-redirects-suede-skills.json');
const refreshReceipt = read('directory/intake/2026-12-19-suede-skills.json');
const evidenceReceipt = read('directory/intake/2026-12-19-evidence-suede-skills.json');
const influencerReceipt = read('directory/intake/2026-12-20-suede-skills.json');
const healthcareReceipt = read('directory/intake/2026-12-22-suede-skills.json');
const namingReceipt = read('directory/intake/2026-12-23-suede-skills.json');
const foundationReceipt = read('directory/intake/2026-12-25-suede-skills.json');
const unslopReceipt = read('directory/intake/2026-12-25-unslop-suede-skills.json');
const layoutReceipt = read('directory/intake/2026-12-25-layout-suede-skills.json');
const guidesReceipt = read('directory/intake/2026-12-25-guides-suede-skills.json');
const retiredReceipt = read('directory/intake/2026-12-26-retired-suede-skills.json');
const installReceipt = read('directory/intake/2026-12-26-install-suede-skills.json');
const seoReceipt = read('directory/intake/2026-12-28-seo-suede-skills.json');
const upskillReceipt = read('directory/intake/2026-12-29-upskill-suede-skills.json');
const receipt = currentReceipt(root, data);
const updatePath = 'directory/intake/first-party-listing-updates.json';
const updates = fs.existsSync(path.join(root, updatePath)) ? JSON.parse(read(updatePath)) : [];
const updated = new Map(updates.map(update => [update.listing.slug, update]));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (args) => {
  try {
    return execFileSync('git', args, { cwd: root, maxBuffer: 8 * 1024 * 1024, env: { ...process.env, GIT_NO_LAZY_FETCH: '1' } });
  } catch (error) {
    throw new Error('Scoped review requires its pinned source objects locally. In a shallow clone, fetch the reviewed commit and its tree before testing.', { cause: error });
  }
};
const reportFor = slug => JSON.parse(read(`docs/directory/jasoncolapietro/suede-creator-skills/${slug}/report.json`));
const effective = skill => updated.get(skill.slug)?.listing || skill;
const active = fs.readdirSync(path.join(root, 'skills')).filter(name => fs.existsSync(path.join(root, 'skills', name, 'SKILL.md'))).sort();
const own = data.skills.filter(s => s.repo === repo);

test('every maintained first-party package has an actual directory score above 90', () => {
  assert.deepEqual(own.map(s => s.name).sort(), active, 'first-party listing inventory must match the maintained source distribution');
  for (const baseline of own) {
    const skill = effective(baseline);
    assert.equal(skill.score, qualityScore(skill, data.repos[repo], data.generated), skill.name);
    assert.ok(skill.score >= 91, `${skill.name}: ${skill.score}`);
    assert.equal(skill.grade, 'A');
    assert.equal(skill.checks, '11111111', skill.name);
    if (skill.slug === 'suede-graph-flo-xr') {
      assert.equal(skill.display_name, 'Suede Graph Flo XR');
    } else if (skill.slug === 'open-web-foundation') {
      assert.equal(skill.display_name, 'The Open Web Foundation by Suede');
    } else {
      assert.match(skill.display_name, /^Suede(?! AI\b| Labs\b)(?: .+)? Skills$/);
    }
  }
});

test('first-party reports and retained source inventories describe the exact reviewed source', () => {
  assert.ok(own.length > 0, 'first-party reports require actual listings');
  // Earlier intakes remain immutable even after their source revisions leave CI checkouts.
  assert.equal(sha256(historicalReceipt), '6083c907b8c72c9f609e5938c28d7fb2672ba29d226e20a14fcd05347b18107f');
  assert.equal(sha256(novemberReceipt), 'db40ed8a26881c2fc09be69f681f7a2b4b768605cadb301f2c6ac883ecddd57b');
  assert.equal(sha256(appReaReceipt), 'c1aeda1ed7a6c12d436294449df430cfa60b6f0b2f9e05786574c4adc3648165');
  assert.equal(sha256(edgeReceipt), '1938095ac88f6ff6d6794c3eb2c8dd31f37f2bc8baed54cbfffafe78db3a3ede');
  assert.equal(sha256(linksReceipt), '95b728ffaf96969ab2b6448e5d33b4af7562fde8ef5ccd2f89faa74d69287093');
  assert.equal(sha256(agentsReceipt), 'c68524650e561acfe38eebf9d79ef95d084d77027f3d66fa727610bf760fcf02');
  assert.equal(sha256(redirectsReceipt), '5c98ed7233f943c5f31fa2214be9ac136c451259459841064c7107d38caa589e');
  assert.equal(sha256(refreshReceipt), '04fa49b33622722308e8200f8a70620a18a0fc8abc8c6c228afa164775543f4a');
  assert.equal(sha256(evidenceReceipt), 'de972f86e258214e007bc228ea2c6306d523ed6b0b5e38bcce14fd9d651468f0');
  assert.equal(sha256(influencerReceipt), '436ea94e6caac3596aea8b36d33cc81c079bbe8be67a4121bcc650d750a14ddf');
  assert.equal(sha256(healthcareReceipt), 'cd2cfa90e489db89a664d2a80d34cd654467eee97406cccbfd93344a72b7cbfe');
  assert.equal(sha256(namingReceipt), 'e07f4dc50158a9ed9b966bc0676d8aa2c521d238a5e7827334ba7b9955d8f98b');
  assert.equal(sha256(foundationReceipt), 'cf64fb84b3f9c7f401ea345026f995670b89ff93c91deb1720abc1b1675d952c');
  assert.equal(sha256(unslopReceipt), '0f9db321474f7940be1fdb96a94ad4bd9d5ad44238b92c6d2c25c155bf9a4c4f');
  assert.equal(sha256(layoutReceipt), '3417501de3c4548afb161901ae8d5075a49b0165d0e1437305d0c4d8487a0c1c');
  assert.equal(sha256(guidesReceipt), '782af705a350e6375af68223f58aafa493421656d5bde4c3c5db89a06bced71c');
  assert.equal(sha256(decemberIntegration), '135ec8bcb98bf103d01f5961e7bcc64079a5a1b1a6078971ca8f5cf92f2575d8');
  assert.equal(sha256(simplifierReceipt), 'a0fa67eaf0592ae971c36e688affd1589bf065c4ed907ad88b2d926a6722e99b');
  assert.equal(sha256(read('directory/intake/2026-12-25-animation-suede-skills.json')), '57db0df74102e3d06ee582529063d7f656bc7642c508b154818c7764dd242894');
  assert.equal(sha256(retiredReceipt), '6ec1b437feb05bcaa220510cffe8da35933baaee8ffd342924c9736f1841900d');
  assert.equal(sha256(installReceipt), 'df0571f20b1d3389e35f979317139bb47ca31ead881dedd65f040c6fd39b15c8');
  assert.equal(sha256(seoReceipt), 'ada05e6611d75b99436723db4898ed000b3b8e5c5e7ee79eab88caa0a75e7398');
  assert.equal(sha256(upskillReceipt), '5179837ecdb7bcbf70a0a66ba4e1d17f8ba5f841dcfb7998a435f1060ff0cd07');
  assert.equal(receipt.external_before_sha256, receipt.external_after_sha256);
  assert.deepEqual(receipt.scope, active);
  assert.equal(git(['rev-parse', '--verify', receipt.source_revision + '^{commit}']).toString().trim(), receipt.source_revision);
  assert.equal(receipt.source_revision, data.repos[repo].commit_sha);
  assert.equal(receipt.assessment_date, data.repos[repo].assessment_date);
  assert.equal(updated.size, updates.length, 'each accepted listing may have only one active update');
  const expected = { ...receipt.source_files };
  const retained = git(['ls-tree', '-r', '--name-only', '-z', receipt.source_revision])
    .toString().split('\0').filter(file => file && (file.startsWith('skills/') || !file.includes('/')));
  assert.deepEqual(Object.keys(expected).sort(), retained.sort(), 'intake must inventory all root and skill files');
  for (const [relative, digest] of Object.entries(expected)) {
    assert.equal(sha256(git(['show', `${receipt.source_revision}:${relative}`])), digest, `pinned source ${relative}`);
  }
  const covered = new Map();
  for (const update of updates) {
    const { listing, source_revision: revision, source_files: files } = update;
    const baseline = own.find(s => s.slug === listing.slug);
    assert.ok(baseline, 'a revision cannot add a listing');
    for (const field of ['repo', 'name', 'slug', 'dir', 'featured']) {
      assert.equal(listing[field], baseline[field], `listing identity/route changed: ${field}`);
    }
    assert.equal(update.previous_source_revision, receipt.source_revision);
    assert.notEqual(revision, receipt.source_revision);
    assert.equal(git(['show', '-s', '--format=%cs', revision]).toString().trim(), update.source_commit_date || update.assessment_date);
    const skillFiles = git(['ls-tree', '-r', '--name-only', '-z', revision, '--', listing.dir + '/']).toString().split('\0').filter(Boolean);
    assert.deepEqual(Object.keys(files).filter(file => file.startsWith(listing.dir + '/')).sort(), skillFiles.sort(), 'the reassessment must cover the complete pinned skill package');
    for (const [relative, digest] of Object.entries(files)) {
      assert.ok(relative.startsWith(listing.dir + '/') || (Object.hasOwn(receipt.source_files, relative) && !relative.includes('/')), `out of scope: ${relative}`);
      if (covered.has(relative)) assert.equal(digest, covered.get(relative), relative);
      covered.set(relative, digest);
      assert.equal(sha256(git(['show', `${revision}:${relative}`])), digest, `updated pinned source ${relative}`);
      expected[relative] = digest;
    }
    const skillSource = read(`${listing.dir}/SKILL.md`).match(/^---\r?\n([\s\S]+?)\r?\n---(?:\r?\n|$)/);
    assert.equal(load(skillSource?.[1] || '').description, listing.description, 'use the pinned skill metadata, not an invented listing description');
  }
  for (const [relative, digest] of Object.entries(expected)) {
    assert.equal(sha256(fs.readFileSync(path.join(root, relative))), digest, relative);
  }
  for (const baseline of own) {
    const skill = effective(baseline);
    const update = updated.get(skill.slug);
    const report = reportFor(skill.slug);
    const revision = update?.source_revision || receipt.source_revision;
    assert.equal(report.skill.name, skill.name);
    assert.equal(report.skill.display_name, skill.display_name);
    assert.equal(report.source.revision, revision);
    assert.equal(report.source.assessment_date, update?.assessment_date || receipt.assessment_date);
    assert.equal(report.source.previous_revision, update?.previous_source_revision);
    assert.equal(report.source.listing_update_sha256, update ? sha256(JSON.stringify(update)) : undefined);
    assert.equal(report.snapshot.dataset_sha256, sha256(datasetText));
    assert.equal(report.snapshot.id, data.snapshot_id);
    assert.equal(report.quality.score, skill.score);
    assert.ok(report.source.skill_md_url.includes(`/blob/${revision}/skills/${skill.name}/SKILL.md`));
  }
});

test('the Upskill intake retains the five reviewed listings it absorbs', () => {
  const archive = read('directory/intake/2026-12-29-reconciled-listing-updates.json');
  assert.equal(archive, git(['show', JSON.parse(upskillReceipt).source_revision + ':' + updatePath]).toString());
  const reviews = JSON.parse(archive);
  assert.equal(reviews.length, 5);
  for (const review of reviews) {
    assert.equal(review.previous_source_revision, JSON.parse(seoReceipt).source_revision);
    assert.deepEqual(own.find(s => s.slug === review.listing.slug), review.listing);
  }
});

test('the integrated intake preserves the reviewed SEO audit package and score', () => {
  const archive = read('directory/intake/2026-12-03-reconciled-listing-updates.json');
  const integration = JSON.parse(decemberIntegration);
  assert.equal(archive, git(['show', `${integration.source_revision}:${updatePath}`]).toString());
  const [review] = JSON.parse(archive);
  assert.deepEqual(review.scope, ['suede-seo-audit']);
  assert.equal(review.source_revision, 'b51c849b17ab1d35de0477e8478dbcf4eef1cc92');
  assert.equal(review.repository, repo);
  // The archived review keeps its graded-v2 score; the catalog row carries the
  // same listing rescored with the current method.
  const { score: _score, grade: _grade, ...reviewed } = review.listing;
  const current = own.find(s => s.slug === review.listing.slug);
  const { score, grade, ...listed } = current;
  // Retiring the launch handoff replaced a single skill ID with two words.
  const [lines, words, files] = reviewed.size;
  const additions = ['references/discovery.md', 'scripts/fixtures/maps.json',
    'scripts/fixtures/sitemap.json', 'scripts/lib/discovery.mjs', 'scripts/tests/discovery.test.mjs'];
  const added = Object.keys(receipt.source_files)
    .filter(key => key.startsWith(current.dir + '/') && !Object.hasOwn(review.source_files, key));
  assert.deepEqual(added.sort(), additions.map(file => current.dir + '/' + file));
  assert.deepEqual(listed, { ...reviewed, size: [lines, words + 1, files + additions.length] });
  assert.equal(review.listing.score, 96);
  assert.equal(score, qualityScore(current, data.repos[repo], data.generated));
  assert.equal(grade, 'A');
  // The December 3 integration absorbed the reviewed package byte for byte. Later
  // intakes may revise the skill; the current receipt pins those bytes on its own.
  assert.deepEqual(Object.fromEntries(Object.entries(integration.source_files)
    .filter(([relative]) => relative.startsWith(review.listing.dir + '/'))), review.source_files);
  for (const [relative, digest] of Object.entries(review.source_files)) {
    assert.equal(sha256(git(['show', `${review.source_revision}:${relative}`])), digest, relative);
  }
});

test('the December 15 intake absorbs the Simplifier reassessment it retires', () => {
  const archive = read('directory/intake/2026-12-15-reconciled-listing-updates.json');
  assert.equal(archive, git(['show', `${JSON.parse(edgeReceipt).source_revision}:${updatePath}`]).toString());
  const [review] = JSON.parse(archive);
  assert.deepEqual(review.scope, ['suede-v2-simplifier']);
  assert.equal(review.previous_source_revision, JSON.parse(simplifierReceipt).source_revision);
  // The December 15 intake holds every reviewed byte. 0.20.9 revised the skill with a
  // security pass, so the current receipt pins the newer bytes on its own.
  const absorbed = JSON.parse(edgeReceipt).source_files;
  for (const [relative, digest] of Object.entries(review.source_files)) {
    assert.equal(absorbed[relative], digest, relative);
    assert.equal(receipt.source_files[relative], sha256(git(['show', `${receipt.source_revision}:${relative}`])), relative);
  }
  const added = Object.keys(receipt.source_files)
    .filter(key => key.startsWith(review.listing.dir + '/') && !Object.hasOwn(review.source_files, key));
  assert.deepEqual(added, [review.listing.dir + '/references/security-pass.md']);
  const { description: _was, size: [, , files], ...reviewed } = review.listing;
  const { description, size, ...listed } = own.find(s => s.slug === review.listing.slug);
  assert.deepEqual(listed, reviewed);
  assert.equal(size[2], files + 1);
  assert.match(description, /check my AI-built app for security holes/);
});

test('Graph Flo XR source reassessment replaces the stable catalog row without adding a listing', () => {
  const slug = 'suede-graph-flo-xr';
  const update = updated.get(slug);
  if (!update) return;
  const index = JSON.parse(read('docs/directory/search-index.json'));
  assert.equal(index.length, data.skills.length);
  const rows = index.filter(s => s.repo === repo && s.slug === slug);
  assert.equal(rows.length, 1);
  const [row] = rows;
  const href = `/directory/jasoncolapietro/suede-creator-skills/#${slug}`;
  assert.equal(row.href, href);
  assert.equal(row.full, false);
  assert.equal(row.method, data.score_method);
  assert.equal(row.score, qualityScore(update.listing, data.repos[repo], data.generated));
  const report = reportFor(slug);
  assert.equal(report.listing_url, `https://skills.suedeai.ai${href}`);
  assert.equal(report.source.branch, update.source_branch || 'main');
  assert.equal(report.source.repository_commit_date, update.source_commit_date || update.assessment_date);
  assert.equal(report.security_scan_status, 'not_scanned');
  const collection = JSON.parse(read('docs/directory/jasoncolapietro/suede-creator-skills/collection.json'));
  assert.equal(collection.listed_skill_count, own.length);
  assert.equal(collection.skills.filter(s => s.id.endsWith(`/${slug}`)).length, 1);
  assert.deepEqual(collection.skills.find(s => s.id.endsWith(`/${slug}`)).source, report.source);
});

test('the first-party collection uses its public name and useful category search terms', () => {
  const html = read('docs/directory/jasoncolapietro/suede-creator-skills/index.html');
  assert.match(html, /<h1>Suede Skills\b/);
  assert.match(html, /<title>Suede Skills:/);
  const keywords = html.match(/<meta name="keywords" content="([^"]+)"/)[1].split(', ');
  assert.ok(!/suede/i.test(keywords[0]));
  assert.equal(keywords.filter(k => /suede/i.test(k)).length, 1);
});

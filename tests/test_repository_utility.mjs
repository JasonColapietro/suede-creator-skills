import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sourceRoute, currentLicense } from '../scripts/directory/source-routes.mjs';

const read = (file) => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const data = JSON.parse(read('directory/skills.json'));
data.skills = data.skills.map(s => ({ ...s, ...currentLicense(s, data.repos[s.repo].commit_sha) }));
const routes = JSON.parse(read('directory/source-routes.json')).repositories;
const updatesPath = 'directory/intake/first-party-listing-updates.json';
const updates = new Map((fs.existsSync(new URL('../' + updatesPath, import.meta.url)) ? JSON.parse(read(updatesPath)) : [])
  .map(update => [`${update.repository}/${update.listing.slug}`, update]));
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const groups = Map.groupBy(data.skills.map(s => updates.get(`${s.repo}/${s.slug}`)?.listing || s), (s) => s.repo);
const published = [...groups].flatMap(([repo, skills]) => {
  const route = `directory/${repo.split('/').map(slug).join('/')}/`;
  try { return [{ repo, skills, route, html: read('docs/' + route + 'index.html') }]; }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
});

test('every published collection puts selection and installation utility before promotions', () => {
  assert.ok(published.length > 100);
  for (const { repo, skills, html } of published) {
    for (const id of ['collection-overview', 'choose-skill', 'collection-install', 'collection-compare']) {
      assert.ok(html.includes(`id="${id}"`), `${repo}: missing ${id}`);
      assert.ok(html.indexOf(`id="${id}"`) < html.indexOf('id="badge"'), `${repo}: ${id} follows badge promotion`);
    }
    if (skills.every(skill => {
      const route = sourceRoute(skill, data.repos[repo].commit_sha);
      return route && !route.dir;
    })) {
      assert.match(html, /Read the archived report/);
      assert.match(html, /Verify current availability/);
      assert.ok(!html.includes('data-copy-target="collection-install-'));
    } else {
      assert.match(html, /Select one skill/);
      assert.match(html, /Check the result/);
    }
    assert.match(html, /snapshot.*score|score.*snapshot/is);
  }
});

test('small collections expose every complete description, exact score evidence and source', () => {
  for (const { repo, skills, html } of published.filter((p) => p.skills.length <= 6)) {
    for (const skill of skills) {
      assert.ok(html.includes(escape(skill.description)), `${repo}/${skill.slug}: truncated description`);
      assert.ok(html.includes(`id="choice-${skill.slug}"`), `${repo}: no decision card for ${skill.slug}`);
      assert.ok(html.includes(`${skill.score}/100`));
      assert.ok(html.includes(`>${skill.slug}/report.json</a>`) || html.includes(`href="${skill.slug}/report.json"`), `${repo}: no exact report`);
      const rev = updates.get(`${repo}/${skill.slug}`)?.source_revision || data.repos[repo].commit_sha;
      if (rev) assert.ok(html.includes(`/blob/${rev}/`), `${repo}: source revision absent`);
    }
    // Generated HTML must not introduce duplicate controls or fragment targets.
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, `${repo}: duplicate element id`);
  }
});

test('single-skill pages explain real tasks and preserve scoped install and licensing behavior', () => {
  const digidai = published.find((p) => p.repo === 'Digidai/product-manager-skills').html;
  const vercel = published.find((p) => p.repo === 'vercel-labs/agent-browser').html;
  assert.match(digidai, /Example workflow: critique a PRD/);
  assert.match(digidai, /CC-BY-NC-SA-4\.0 allows non-commercial use/);
  assert.match(digidai, /Example request to adapt/);
  assert.match(vercel, /Example workflow: inspect a web journey/);
  assert.match(vercel, /agent-browser skills get core/);
  assert.match(vercel, /href="agent-browser\/">Read the full agent-browser review and install guide/);
  assert.match(vercel, /npx skills add https:\/\/github.com\/vercel-labs\/agent-browser\/tree\/main\/skills\/agent-browser/);
  for (const { repo, skills, html } of published) {
    if (skills.every((s) => /proprietary|all rights reserved/i.test(s.license))) {
      assert.ok(!html.includes('npx skills add'), `${repo}: generic copying command for restricted files`);
    }
    if (data.repos[repo].withheld || data.repos[repo].scoped_install || (skills.length > 1 && skills.some((s) => s.dir === '.'))) {
      assert.match(html, /Select one skill/, `${repo}: no scoped-install guidance`);
    }
  }
});

test('publisher moves and replacements stay separate from the scored release', () => {
  const index = JSON.parse(read('docs/directory/search-index.json'));
  for (const [id, target] of [
    ['leonxlnx/taste-skill/brandkit', 'https://github.com/Leonxlnx/imagegen-skills/tree/main/skills/brandkit'],
    ['leonxlnx/taste-skill/imagegen-frontend-mobile', 'https://github.com/Leonxlnx/imagegen-skills/tree/main/skills/imagegen-frontend-mobile'],
    ['leonxlnx/taste-skill/imagegen-frontend-web', 'https://github.com/Leonxlnx/imagegen-skills/tree/main/skills/imagegen-frontend-web'],
    ['apollographql/skills/apollo-connectors', 'https://github.com/apollographql/skills/tree/main/skills/graphos-factory'],
    ['apify/agent-skills/apify-generate-output-schema', 'https://github.com/apify/agent-skills/tree/main/skills/apify-actor-development'],
  ]) {
    const row = index.find(r => r.id === id);
    const source = data.skills.find(s => s.repo === row.repo && s.slug === id.split('/').at(-1));
    if (!source || !/^(Moved to |Deprecated)/i.test(source.description)) continue;
    const file = 'docs/directory/' + id;
    const collection = JSON.parse(read(file.slice(0, file.lastIndexOf('/')) + '/collection.json'));
    const record = collection.skills.find(s => s.id === id);
    assert.equal(row.install, null, id);
    assert.equal(record.install.skills_cli, null, id);
    assert.equal(record.install.publisher_setup_url, target, id);
    assert.equal(record.quality.score, source.score);
    assert.ok(record.source.skill_md_url.includes('/blob/' + data.repos[row.repo].commit_sha + '/'));
    if (row.full) {
      const html = read(file + '/index.html');
      assert.ok(html.includes('href="' + target + '"'), id);
      assert.doesNotMatch(html, /data-copy-target="install-cli"|id="install-(?:cli|codex|claude)"/);
      assert.ok(html.includes(record.source.skill_md_url), id);
      assert.ok(html.includes('id="install-title"'), id);
    }
  }
});

test('collection downloads cover every listed skill with exact evidence and usable install scope', () => {
  for (const { repo, route, skills, html } of published) {
    const manifest = JSON.parse(read('docs/' + route + 'collection.json'));
    assert.ok(html.includes('href="collection.json" download='), repo);
    assert.equal(manifest.repository, repo);
    assert.equal(manifest.snapshot.id, data.snapshot_id);
    assert.equal(manifest.listed_skill_count, skills.length);
    assert.equal(manifest.skills.length, skills.length);
    assert.equal(manifest.security_scan_status, 'not_scanned');
    for (const s of skills) {
      const record = manifest.skills.find((r) => r.id.endsWith('/' + s.slug));
      assert.ok(record, `${repo}/${s.slug}`);
      assert.equal(record.description, s.description.replace(/\bskills\.sh\b/gi, "…"));
      assert.equal(record.quality.score, s.score);
      const update = updates.get(`${repo}/${s.slug}`);
      assert.equal(record.source.revision, update?.source_revision || data.repos[repo].commit_sha || null);
      assert.ok(record.report_url.endsWith('/' + s.slug + '/report.json'));
      const checked = routes[repo];
      const active = checked?.revision === record.source.revision ? checked : null;
      const changed = active?.moved?.[s.dir];
      const archived = active && (active.unavailable || active.historical?.includes(s.dir) ||
        active.retired?.includes(s.slug) || active.superseded?.includes(s.slug) ||
        active.replacements?.[s.slug] || changed?.includes('/.legacy/') ||
        /^(Moved to |Deprecated)/i.test(s.description));
      if (archived || /proprietary|all rights reserved/i.test(s.license)) assert.equal(record.install.skills_cli, null, record.id);
      else {
        const argument = record.install.skills_cli.slice('npx skills add '.length);
        // Some real source folders contain parentheses and require shell quoting.
        const target = argument.startsWith("'") ? argument.slice(1, -1).replaceAll("'\\''", "'") : argument;
        assert.ok(target.startsWith('https://github.com/' + repo), `${repo}: wrong source repository`);
        if (s.dir !== '.') assert.ok(target.endsWith('/' + (changed || s.dir)), `${repo}: wrong skill folder`);
        if (update) assert.equal(target, `https://github.com/${repo}/tree/${update.source_branch || 'main'}/${s.dir}`);
      }
    }
  }
});

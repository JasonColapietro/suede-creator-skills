import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {featuredClaimTargets,skillTargets} from '../scripts/directory/maker-catalog.mjs';
const read = p => JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const inc=read('directory/inclusions.json'), labels=read('directory/labels.json');
const projects=read('directory/featured-projects.json').projects, listed=read('directory/skills.json').skills;
const cases=[
  ['platinum-seo-engine','popiliadam/platinum-seo-engine',11],
  ['cc-skills','samber/cc-skills',21],
  ['openhop','naorsabag/openhop',1],
  ['bm-skills','buildermethods/bm-skills',4],
];
for (const [id,repo,count] of cases) test('invited maker '+id+' is listed, featured and claimable',()=>{
  assert.ok(inc.repositories.includes(repo));
  const rows=listed.filter(s=>s.repo===repo);
  assert.equal(rows.length,count);
  const project=projects.find(p=>p.id===id);
  assert.equal(project?.repo,repo); assert.equal(project.status,undefined);
  const review=readFileSync(new URL('../'+project.review,import.meta.url),'utf8');
  assert.ok(review.includes(`github.com/${repo}/tree/${project.commit}`));
  for (const s of project.skills) assert.ok(rows.some(r=>r.slug===s.id),s.id);
  assert.ok(featuredClaimTargets.some(t=>t.id===id));
  assert.equal(skillTargets.filter(t=>t.repo===repo).length,count);
});
test('Platinum SEO Engine lists only its accepted SEO workflows, each with an English summary',()=>{
  const rows=listed.filter(s=>s.repo==='popiliadam/platinum-seo-engine');
  assert.deepEqual(rows.map(s=>s.name).sort(),[...inc.skills['popiliadam/platinum-seo-engine']].sort());
  assert.ok(!rows.some(s=>s.name==='scrapling-ops'));
  for (const s of rows) { assert.equal(s.category,'marketing-seo'); assert.ok(labels[`${s.repo}/${s.slug}`].summary); }
});
test('openhop sits in the section its invitation named',()=>{
  assert.equal(listed.find(s=>s.repo==='naorsabag/openhop').category,'documents-office');
});

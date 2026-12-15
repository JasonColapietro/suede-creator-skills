import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applicationStatus,validateApplications} from '../scripts/directory/applications.mjs';
const read = p => JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const register=validateApplications(read('directory/applications.json'));
const decisions=read('directory/application-decisions.json'), inc=read('directory/inclusions.json');
const designProject=['accessibility','agentic-design-systems','ai-component-metadata','build-my-designer-brain','business-kickoff-workshop','create-prd','extract-design-system','performance-review-360-peer','performance-review-manager','performance-review-self-assessment','pr-branch-naming','presentation','product-context-builder','reveal-pdf-check','setup-chromatic','ux-audit'];
const docsmith=['local-document-reader-and-invoice-field-extractor','csv-column-type-checker','dataset-reconciler','checksum-verified-pii-redactor-for-logs-and-transcripts'];
const cases=[
  [542,'taskade/skills','all',null],
  [547,'oleenwang/docsmith-skills',docsmith,docsmith],
  [553,'thedesignproject/agent-skills','all',designProject],
];
for (const [issue,repo,requested,accepted] of cases) test('accepted scope #'+issue,()=>{
  const app=register.applications.find(a=>a.issue===issue);
  assert.equal(app?.repo,repo); assert.deepEqual(app.scope,requested);
  const decision=decisions[issue]; assert.equal(decision?.scope_version,app.scope_version);
  assert.ok(applicationStatus(app,decision,{editorial:read('directory/featured-projects.json')}).review);
  const review=readFileSync(new URL('../'+decision.review, import.meta.url),'utf8');
  assert.match(review,new RegExp('issues/'+issue+'\\)'));
  assert.ok(inc.repositories.includes(repo));
  if (accepted) {
    assert.deepEqual(inc.skills[repo],accepted);
    assert.deepEqual(inc.skill_paths[repo],accepted.map(n=>'skills/'+n));
    for (const n of accepted) assert.ok(review.includes('/skills/'+n+'/SKILL.md'),n);
  } else assert.equal(inc.skills[repo],undefined);
});
test('redistributed third-party copies stay outside The Design Project scope',()=>{
  for (const n of ['frontend-design','web-design-guidelines','find-skills','writing-skills','marketing-psychology','figma-use','figma-generate-design','prompt-engineer','create-skill','caveman'])
    assert.ok(!inc.skills['thedesignproject/agent-skills'].includes(n),n);
});

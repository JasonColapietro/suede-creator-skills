import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applicationStatus,validateApplications} from '../scripts/directory/applications.mjs';
const read = p => JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const register=validateApplications(read('directory/applications.json'));
const decisions=read('directory/application-decisions.json'), inc=read('directory/inclusions.json');
const cases=[
  [578,'jeffreymooiweer/account-cleanup-skill',['account-cleanup'],['account-cleanup'],['/account-cleanup/SKILL.md']],
  [586,'designdetails-io/design-details-skill',['design-details'],['.'],['/SKILL.md']],
  [587,'remtion/agent-universe-mcp',['agent-universe'],['.'],['/SKILL.md']],
];
for (const [issue,repo,scope,paths,reviewed] of cases) test('accepted scope #'+issue,()=>{
  const app=register.applications.find(a=>a.issue===issue);
  assert.equal(app?.repo,repo); assert.deepEqual(app.scope,scope);
  const decision=decisions[issue]; assert.equal(decision?.scope_version,app.scope_version);
  assert.ok(applicationStatus(app,decision,{editorial:read('directory/featured-projects.json')}).review);
  const review=readFileSync(new URL('../'+decision.review, import.meta.url),'utf8');
  assert.match(review,new RegExp('issues/'+issue+'\\)'));
  for (const r of reviewed) assert.ok(review.includes(r),r);
  assert.ok(inc.repositories.includes(repo));
  if (paths) { assert.deepEqual(inc.skills[repo],scope); assert.deepEqual(inc.skill_paths[repo],paths); }
  else { assert.equal(inc.skills[repo],undefined); assert.equal(inc.skill_paths[repo],undefined); }
});
test('each accepted skill is listed once, under its accepted path',()=>{
  const skills=read('directory/skills.json').skills;
  for (const [,repo,scope,paths] of cases) {
    const rows=skills.filter(s=>s.repo===repo);
    assert.deepEqual(rows.map(s=>[s.name,s.dir]),[[scope[0],paths[0]]]);
  }
});

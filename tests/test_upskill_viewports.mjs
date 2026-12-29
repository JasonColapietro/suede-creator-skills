import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from 'js-yaml';

test('rank independent incidents once, filter one-offs and reject raw data', async () => {
  const { rank } = await import('../skills/suede-upskill/scripts/rank.mjs');
  const rows = [[1,1,1,2,1,1],[1,1,1,2,1,1],[1,2,2,1,0,0],[2,3,3,9,0,0],
    [3,4,4,1,0,0],[3,5,5,6,0,0],[4,6,1,0,0,0],[4,7,1,0,0,0]];
  assert.deepEqual(rank(rows), [
    {pattern:3, incidents:2, days:2, corrections:7, failures:0, fixes:0},
    {pattern:1, incidents:2, days:2, corrections:3, failures:1, fixes:1},
  ]);
  assert.throws(() => rank([[1,2,3,4,5,6,'private']]), /^Error: Invalid row 1$/);
  assert.throws(() => rank([[1,2,3,4,5,6],[2,2,3,4,5,6]]), /Conflict/);
  assert.throws(() => rank([[1,2,3,-1,5,6]]), /Invalid/);
});
test('upskill is explicit and the motion guide travels with both owners', () => {
  const read = file => readFileSync(new URL('../skills/'+file, import.meta.url),'utf8');
  assert.equal(load(read('suede-upskill/agents/openai.yaml')).policy.allow_implicit_invocation,false);
  assert.equal(read('suede-component-lab/references/motion-qa.md'), read('suede-design/references/motion-qa.md'));
});
test('viewport sweep checks edges, refines container crossings and restores the page on failure', async () => {
  const { sweep } = await import('../skills/suede-design/scripts/viewport.mjs');
  const original = {width:1100,height:900};
  let size = original;
  const page = {viewportSize:()=>size, setViewportSize:async s=>{size=s;},
    evaluate:async ()=>({containers:[size.width-32], overflow:size.width===767?9:0})};
  const options = {breakpoints:[768],containers:[{selector:'main',threshold:500}]};
  const results = await sweep(page,options);
  for (const w of [320,390,531,532,533,767,768,769,1920]) assert.ok(results.some(s=>s.width===w),String(w));
  assert.ok(results.some(s=>s.width===844 && s.height===390));
  assert.equal(results.find(s=>s.width===767).overflow,9);
  assert.deepEqual(size,original);
  await assert.rejects(sweep(page,{breakpoints:[NaN]}));
  page.evaluate = async ()=>{throw new Error('detached')};
  await assert.rejects(sweep(page,options),/detached/);
  assert.deepEqual(size,original);
});

test('screenshot failure removes the marker and preserves independent inline changes', async () => {
  const { capture } = await import('../skills/suede-design/scripts/viewport.mjs');
  const attrs = new Map([['style','height: 20px']]);
  const el = {
    getAttribute:key=>attrs.get(key) ?? null,
    setAttribute:(key,value)=>attrs.set(key,value),
    removeAttribute:key=>attrs.delete(key),
  };
  const target = {
    scrollIntoViewIfNeeded:async()=>{},
    elementHandle:async()=>({evaluate:async(fn,arg)=>fn(el,arg), dispose:async()=>{}}),
  };
  const page = {
    locator:()=>target,
    screenshot:async({style})=>{
      assert.match(style, /outline:3px solid #dc1745/);
      assert.equal(attrs.get('data-suede-viewport-mark'),'active');
      attrs.set('style','height: 30px');
      throw new Error('capture failed');
    },
  };
  await assert.rejects(capture(page,'button','before'), /capture failed/);
  assert.deepEqual([...attrs],[['style','height: 30px']]);
});

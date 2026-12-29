import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { drift, inventoryIssues, themeIssues, receiptFor } from '../scripts/lib/pack-ship.mjs';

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

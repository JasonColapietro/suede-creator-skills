import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const names = ['suede-design', 'suede-component-lab', 'suede-interface-explain'];
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const guidance = name => walk(path.join(root, 'skills', name))
  .filter(p => p.endsWith('.md') && !p.endsWith('CARD.md')).map(p => fs.readFileSync(p, 'utf8')).join('\n');

test('provenance survives installing each adapted skill folder alone', () => {
  const isolated = fs.mkdtempSync(path.join(os.tmpdir(), 'suede-provenance-'));
  try {
    for (const name of names) {
      const installed = path.join(isolated, name);
      fs.cpSync(path.join(root, 'skills', name), installed, { recursive: true });
      const provenance = fs.readFileSync(path.join(installed, 'SKILL.md'), 'utf8').split('## Provenance')[1];
      assert.ok(provenance, `${name}: provenance is present`);
      const links = [...provenance.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)].map(m => m[1]);
      assert.ok(links.length >= 2, `${name}: inventory and license links`);
      for (const link of links) {
        if (link.startsWith('https://')) {
          if (link === 'https://github.com/jakubkrehel/skills/tree/592aedc44d7d5b3e29740984252902f3e5402a1c') continue;
          assert.match(link, /^https:\/\/github\.com\/JasonColapietro\/suede-creator-skills\/blob\/[a-f0-9]{40}\/docs\/interface-quality-adaptation\.md$/);
        } else {
          const target = path.resolve(installed, link);
          assert.ok(target.startsWith(installed + path.sep), `${name}: ${link} leaves the standalone folder`);
          assert.ok(fs.existsSync(target), `${name}: ${link} travels with the folder`);
        }
      }
    }
  } finally {
    fs.rmSync(isolated, { recursive: true, force: true });
  }
});

// These are packaging and instruction-contract regressions, not model-behavior
// or rendered-interface tests. Independent scenario runs supply that evidence.
test('new entry points contain no executable or asset payload and preserve attribution', () => {
  for (const name of names) {
    assert.equal(read(`skills/${name}/LICENSE.jakubkrehel-skills-MIT.txt`), read('licenses/jakubkrehel-skills-MIT.txt'));
  }
  for (const name of names.slice(1)) {
    for (const file of walk(path.join(root, 'skills', name))) {
      assert.ok(/\.(md|yaml|txt)$/.test(file), `unexpected executable/asset: ${file}`);
      assert.ok(!fs.lstatSync(file).isSymbolicLink(), `unexpected link: ${file}`);
    }
    assert.match(read(`skills/${name}/agents/openai.yaml`), /allow_implicit_invocation:\s*false/);
  }
});

test('review contract retains scope, attribution, shared causes and rendered evidence boundaries', () => {
  const text = guidance('suede-design');
  for (const pattern of [/read.only/i, /base/i, /head/i, /introduced/i, /regression/i,
    /pre.existing/i, /shared/i, /root cause/i, /approved/i, /sales copy/i,
    /source.only/i, /recapture/i, /standards?/i, /conventions?/i, /suggestions?/i]) {
    assert.match(text, pattern);
  }
  assert.doesNotMatch(text, /at most 3 passes|compare both in one pass|never pure\s*#000/i);
});

test('component contract contains isolation, real components, representative states and safe cleanup', () => {
  const text = guidance('suede-component-lab');
  for (const pattern of [/import/i, /production component/i, /synthetic/i, /dev.only/i,
    /production (?:build|artifact)/i, /non.mutating/i, /payment/i, /booking/i,
    /lead/i, /analytics/i, /credential/i, /permission/i, /loading/i, /empty/i,
    /error/i, /success/i, /focus/i, /disabled/i, /cleanup|clean up/i,
    /unrelated/i, /recapture/i]) assert.match(text, pattern);
});

test('explanation contract separates source from render and evidence from authority', () => {
  const text = guidance('suede-interface-explain');
  for (const pattern of [/read.only/i, /source/i, /inference/i, /unknown/i,
    /viewport/i, /line/i, /source.only/i, /authority/i, /credential/i,
    /rebuild/i]) assert.match(text, pattern);
});

test('pinned provenance maps every upstream entry exactly once and excludes teardown execution', () => {
  const text = read('docs/interface-quality-adaptation.md');
  assert.match(text, /592aedc44d7d5b3e29740984252902f3e5402a1c/);
  for (const name of ['better-interface', 'better-accessibility', 'better-layout',
    'better-writing', 'better-typography', 'better-colors', 'better-ui',
    'interface-review', 'break', 'state-machine', 'variant', 'explain-interface',
    'build-design', 'teardown']) {
    assert.equal(text.split(`| \`${name}\` |`).length - 1, 1, name);
  }
  assert.match(text, /teardown[^\n]+Omit/i);
  assert.match(text, /no endorsement/i);
});

test('umbrella component fallback establishes isolation before imports or server startup', () => {
  const text = read('skills/suede-workflow-skills/references/condensed-workflows.md')
    .split('## Component Lab Workflow')[1].split('## Interface Explanation Workflow')[0].replace(/\s+/g, ' ');
  assert.match(text, /before importing[\s\S]{0,100}starting[\s\S]{0,40}server/i);
  for (const pattern of [/transitive/i, /import.time/i, /module/i, /server.side/i,
    /storage/i, /analytics/i, /credentials/i, /synthetic/i]) assert.match(text, pattern);
  assert.match(text, /request.blocking alone is insufficient/i);
  assert.match(text, /unresolved[\s\S]{0,80}stop execution/i);
  assert.match(text, /only after[\s\S]{0,80}isolation[\s\S]{0,80}import/i);
});

test('umbrella UI diff fallback records exact comparison scope and unavailable evidence', () => {
  const text = read('skills/suede-workflow-skills/references/condensed-workflows.md')
    .split('## Design Workflow')[1].split('## Component Lab Workflow')[0].replace(/\s+/g, ' ');
  assert.match(text, /resolve[\s\S]{0,100}base[\s\S]{0,100}head/i);
  assert.match(text, /working.tree inventory/i);
  for (const pattern of [/staged/i, /unstaged/i, /untracked/i, /introduced/i,
    /regression/i, /pre.existing/i, /shared[\s\S]{0,50}consumers/i]) assert.match(text, pattern);
  assert.match(text, /unavailable[\s\S]{0,100}attribution unknown/i);
  assert.match(text, /never invent[\s\S]{0,100}(?:ref|commit)/i);
  assert.match(text, /read.only/i);
});

test('loaded quality gates preserve deliberate styles and the interface evidence loop', () => {
  const text = read('skills/suede-workflow-skills/references/no-missed-quality-gates.md').replace(/\s+/g, ' ');
  const design = text.split('## Design Gate')[1].split('## Design-System Gate')[0];
  for (const pattern of [/existing[\s\S]{0,60}brand/i, /standards/i, /conventions/i,
    /suggestions/i, /read.only/i, /approved copy/i]) assert.match(design, pattern);
  assert.doesNotMatch(design, /tint neutrals|hierarchy ratio of at least 1\.25|Avoid lazy cards, nested cards|no viewport-based font scaling/i);
  const loop = text.split('## Agent-Team Loop Gate')[1];
  assert.match(loop, /for interface validation/i);
  assert.match(loop, /reproduce[\s\S]{0,100}authorized[\s\S]{0,100}recapture[\s\S]{0,100}inspect/i);
  assert.match(loop, /fixed pass count cannot substitute for evidence/i);
  assert.match(loop, /(?:other|non.interface) workflows[\s\S]{0,300}three/i);
  assert.match(text, /source.only[\s\S]{0,100}(?:rendered|visual) pass/i);
});

test('layout systems reference names one lead, traces every number and stays behind project rules', () => {
  const file = 'skills/suede-design-guides/references/layout-systems.md';
  const text = read(file);
  const [body, sources] = text.split('\n## Sources\n');
  const domains = {
    A: 'developer.apple.com', M: 'm3.material.io', F: 'fluent2.microsoft.design',
    C: 'carbondesignsystem.com', T: 'atlassian.design', D: 'ant.design', W: 'w3.org',
  };
  const listed = new Map([...sources.matchAll(/^- \*\*\[([A-Z]\d)\]\*\* (.+)$/gm)].map(m => [m[1], m[2]]));
  const cited = new Set([...body.matchAll(/\[([A-Z]\d)\]/g)].map(m => m[1]));
  assert.deepEqual([...cited].sort(), [...listed.keys()].sort(), 'every citation has a source and every source is used');
  assert.deepEqual([...new Set([...listed.keys()].map(k => k[0]))].sort(), Object.keys(domains).sort());
  for (const [key, line] of listed) {
    const urls = [...line.matchAll(/<(https:[^>]+)>/g)].map(m => new URL(m[1]));
    assert.ok(urls.length, `${key}: source page`);
    for (const url of urls) assert.equal(url.hostname.replace(/^www\./, ''), domains[key[0]], key);
  }
  for (const line of body.split('\n').filter(l => /^\| (?:Material 3|Fluent 2|Carbon|Atlassian|Ant Design|Apple)\b.*\d/.test(l))) {
    assert.match(line, /\[[A-Z]\d\]/, `uncited numbers: ${line}`);
  }
  assert.match(body, /One lead, at most one second/);
  assert.match(body, /Never average or merge scales/);
  assert.match(body, /not review criteria/);
  assert.ok(body.indexOf("The project's own `DESIGN.md`") < body.indexOf('A lead guide chosen'), 'project rules outrank a guide');
  assert.match(read('skills/suede-design/SKILL.md'), /references\/layout-systems\.md/);
  for (const name of ['design-laws', 'interface-layout', 'build-delivery']) {
    assert.match(read(`skills/suede-design/references/${name}.md`), /\(layout-systems\.md\)/, name);
  }
});

test('design guides skill works from its folder alone and claims no endorsement', () => {
  const dir = path.join(root, 'skills', 'suede-design-guides');
  for (const file of walk(dir)) assert.ok(/\.(md|yaml)$/.test(file), `unexpected executable/asset: ${file}`);
  for (const file of ['SKILL.md', 'references/layout-systems.md']) {
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    for (const [, link] of text.matchAll(/\]\(([^)]+)\)/g)) {
      if (/^https:/.test(link)) continue;
      const target = path.resolve(dir, path.dirname(file), link.split('#')[0]);
      assert.ok(target.startsWith(dir + path.sep) && fs.existsSync(target), `${file}: ${link} travels with the folder`);
    }
    assert.match(text.replace(/\s+/g, ' '), /did not make, review or endorse|none of them made, reviewed or endorsed/);
  }
  const text = read('skills/suede-design-guides/SKILL.md');
  assert.match(text, /Project rules win/);
  assert.match(text, /Reading the code alone is not a measurement/);
});

test('dashboard pass is reachable, keeps its limits and ships a console snippet that parses', () => {
  const skill = read('skills/suede-unslop-ui/SKILL.md');
  assert.match(skill, /\]\(references\/dashboard-pass\.md\)/);
  const pass = read('skills/suede-unslop-ui/references/dashboard-pass.md');
  const flat = pass.replace(/\s+/g, ' ');
  for (const pattern of [/nothing functional goes without the user's yes/i, /no number changes/i,
    /write the keep-list\.\*\* Record it before the first edit/i, /go through the keep-list on the finished screen/i,
    /compare every number/i, /a restyle and belongs to suede-design/i]) assert.match(flat, pattern);
  const snippet = pass.match(/```js\n([\s\S]*?)```/)?.[1];
  assert.ok(snippet, 'console snippet');
  const syntax = spawnSync(process.execPath, ['--check', '-'], { input: snippet, encoding: 'utf8' });
  assert.equal(syntax.status, 0, syntax.stderr);
  assert.doesNotMatch(snippet, /fetch|XMLHttpRequest|innerHTML|\.remove\(|localStorage/, 'the snippet only reads');
  // The two skills must agree on who owns a dashboard.
  assert.match(read('skills/suede-design/SKILL.md'), /NOT FOR: cleaning up a cluttered screen or dashboard that keeps its look \(use suede-unslop-ui\)/);
});

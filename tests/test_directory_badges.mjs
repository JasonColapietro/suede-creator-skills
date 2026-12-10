import test from 'node:test';
import assert from 'node:assert/strict';
import { SCORE_METHOD, letterGrade, qualityScore, structuralPass, listed, qualifies, listingTarget, badgePair, badgeMarkdown, badgeHtml, shieldSvg, promotionActive } from '../scripts/directory/badges.mjs';
const skill = { repo: 'Publisher/Skills', slug: 'sample', checks: '11111111', score: 95, grade: 'A', featured: true };
const now = new Date('2026-10-17T12:00:00Z');
const config = { enabled: true, ends_at: null };
const snapshot = { date: '2026-10-17', sha256: 'c'.repeat(64) };
const verified = { status: 'verified', repo: skill.repo, score: 95, target: listingTarget(skill), badges: badgePair(skill).map((b) => b.src), commit: 'a'.repeat(40), rendered_sha256: 'b'.repeat(64), dataset_sha256: snapshot.sha256, readme_path: 'README.md', verified_at: '2026-10-17T10:00:00Z' };
const gen = '2026-10-17';
const full = { checks: '11111111', description: `Builds things. Use it when asked to "build a thing". Not for deployment.${'x'.repeat(100)}`, size: [0, 1000, 0], kinds: 'rs', allowed_tools: 'Read', compatibility: 'Node 22' };
const fullRepo = { commit_date: '2026-10-10', lists: ['a', 'b', 'c', 'd'] };
const bare = { checks: '10000000', description: '', size: [0, 0, 0], kinds: '' };
const bareRepo = { commit_date: '2020-01-01', lists: [] };
const pts = (patch = {}, repo = {}) => qualityScore({ ...bare, ...patch }, { ...bareRepo, ...repo }, gen);
const daysAgo = (n) => new Date(Date.parse(gen) - n * 864e5).toISOString().slice(0, 10);
// graded-v3 floors for a bare listing: frontmatter 18, depth 3, recency 4, adoption 2.
const BASE = 18 + 3 + 4 + 2;
test('graded-v3 score caps at 99 and maps null to null', () => {
  assert.equal(SCORE_METHOD, 'graded-v3');
  assert.equal(qualityScore(full, fullRepo, gen), 99);
  assert.equal(qualityScore({ ...full, compatibility: '' }, fullRepo, gen), 99);
  assert.equal(qualityScore({ ...full, compatibility: '', allowed_tools: '' }, fullRepo, gen), 98);
  assert.equal(pts(), BASE);
  assert.equal(qualityScore(null, fullRepo, gen), null);
  [0, 7, 14, 21, 28, 35, 42, 49].forEach((score, n) => assert.equal(pts({ checks: '1' + '1'.repeat(n) + '0'.repeat(7 - n) }), BASE + score));
  assert.equal(pts({ checks: '01111111' }), BASE - 18 + 49, 'frontmatter earns 18');
});
test('description length, body depth, files and declared fields use their band boundaries', () => {
  for (const [n, p] of [[19, 0], [20, 3], [49, 3], [50, 5], [600, 5], [1024, 5], [1025, 3]]) {
    assert.equal(pts({ description: 'x'.repeat(n) }), BASE + p, `length ${n}`);
  }
  assert.equal(pts({ description: '\u{1F600}'.repeat(1024) }), BASE + 5, 'length counts code points');
  for (const [w, p] of [[99, 3], [100, 7], [4501, 7]]) {
    assert.equal(pts({ size: [0, w, 0] }), BASE - 3 + p, `words ${w}`);
  }
  for (const [kinds, p] of [['r', 1], ['s', 1], ['rsa', 2], ['a', 0]]) assert.equal(pts({ kinds }), BASE + p);
  for (const [v, p] of [['Read', 1], ['', 0], [undefined, 0], [null, 0]]) assert.equal(pts({ allowed_tools: v, compatibility: v }), BASE + 2 * p);
});
test('boundary and example regexes match the Python patterns', () => {
  const sig = (description) => pts({ description }) - pts({ description: 'x'.repeat([...description].length) });
  for (const [d, hit] of [['Not for deployment', true], ['Do NOT use for builds', true], ["Don't use here", true], ['dont use here', true], ['not intended for prod', true],
    ['Use the deploy skill instead.', true], ['use it. Instead', false], ['use x insteadly', false], ['cannot for', false], ['knot for', false], ['not form', false],
    ['énot for', false], ['NOT İNTENDED FOR', true], [`use ${'\u{1F600}'.repeat(59)} instead`, true], [`use ${'\u{1F600}'.repeat(60)} instead`, false]]) {
    assert.equal(sig(d), hit ? 3 : 0, d);
  }
  for (const [d, hit] of [['ask "build it"', true], ['ask “build it”', true], ["say 'ship'", true], ['"ab"', false], [`"${'x'.repeat(60)}"`, true], [`"${'x'.repeat(61)}"`, false], ['"\u{1F600}\u{1F600}"', false], [`"${'\u{1F600}'.repeat(60)}"`, true],
    ["says 'let's work on a track.'", true], ['says "my Newton iterations aren\'t converging."', true], ["It doesn't fit the user's needs.", false], ["it's working, what's next", false], ["a 'quote'd word", false], ["é'quoted'", false]]) {
    assert.equal(sig(d), hit ? 2 : 0, d);
  }
});
test('recency and adoption use whole-day and list-count boundaries', () => {
  for (const [n, p] of [[0, 8], [90, 8], [91, 6], [365, 6], [366, 4]]) assert.equal(pts({}, { commit_date: daysAgo(n) }), BASE - 4 + p, `${n} days`);
  assert.equal(pts({}, { commit_date: `${daysAgo(90)}T23:59:59Z` }), BASE + 4, 'only the date part counts');
  for (const [n, p] of [[0, 2], [1, 4], [2, 4], [9, 4]]) assert.equal(pts({}, { lists: Array(n).fill('x') }), BASE - 2 + p, `${n} lists`);
  assert.throws(() => pts({}, { commit_date: 'unknown' }));
});
test('letter grades run 0-99 and 100 is invalid', () => {
  for (const [n, g] of [[0,'D'], [69,'D'], [70,'C'], [79,'C'], [80,'B'], [89,'B'], [90,'A'], [99,'A']]) assert.equal(letterGrade(n), g);
  for (const n of [100, -1, 101, NaN, 90.5, '90', undefined, true]) assert.throws(() => letterGrade(n));
  assert.equal(letterGrade(null), null);
});
test('listing is structural and independent of the numeric score', () => {
  for (const [checks, pass] of [['11111111', true], ['11111110', true], ['10111111', true], ['01111111', false], ['11111100', false], ['10000000', false]]) {
    assert.equal(structuralPass(checks), pass, checks);
    assert.equal(structuralPass(Object.fromEntries(['frontmatter', 'name_format', 'name_matches_folder', 'description_length', 'description_trigger', 'concise_body', 'license', 'maintained'].map((id, i) => [id, checks[i] === '1']))), pass);
  }
  assert.equal(structuralPass('11111101'), true);
  assert.equal(listed({ checks: '11111101' }), false, 'license still required');
  const low = { ...skill, checks: '11111110', score: 72, grade: 'C' };
  assert.equal(pts({ checks: low.checks }) < 80, true);
  assert.equal(listed(low), true);
  assert.equal(qualifies(low), false);
  assert.throws(() => badgePair(low));
  assert.throws(() => badgeMarkdown(low));
  assert.equal(qualifies({ ...skill, checks: '11111110', score: 86, grade: 'B' }), true);
  assert.equal(qualifies({ ...skill, checks: '11111100', score: 86, grade: 'B' }), false);
  for (const patch of [{ score: 100 }, { score: 86 }, { score: 79, grade: 'C' }, { score: '95' }, { score: null }]) assert.equal(qualifies({ ...skill, ...patch }), false);
});
test('numeric and letter shields use preserved mark, gold at 90, and validated values', () => {
  for (const kind of ['score', 'grade']) {
    assert.match(shieldSvg(89, kind), /#c9bff3/);
    assert.match(shieldSvg(90, kind), /#ebc96d/);
    assert.match(shieldSvg(99, kind), /M86.40 202.96A113.10/);
    assert.throws(() => shieldSvg(79, kind));
    assert.throws(() => shieldSvg(100, kind));
  }
  assert.match(shieldSvg(86, 'score'), />86 \/ 100<\/text>/);
  assert.doesNotMatch(shieldSvg(86, 'score'), /SCORE/);
});
test('two distinct README badges link to the actual listing, including table rows', () => {
  assert.equal(new Set(badgePair(skill).map((b) => b.src)).size, 2);
  assert.equal(badgePair(skill)[0].alt, 'Suede Skill Check: 95/100');
  for (const s of [skill, { ...skill, featured: false }]) {
    assert.equal(badgeMarkdown(s).split(`](${listingTarget(s)})`).length - 1, 2);
    assert.equal(badgeHtml(s).split(`href="${listingTarget(s)}"`).length - 1, 2);
  }
  assert.match(listingTarget({ ...skill, featured: false }), /skills\/#sample$/);
});
test('promotion requires verified badge evidence, current score, gates, and admin window', () => {
  const active = (s = skill, r = verified, c = config) => promotionActive(s, r, c, snapshot, now);
  assert.equal(active(), true);
  assert.equal(active(skill, null), false);
  for (const patch of [{status:'pending'}, {badges:[]}, {score:86}, {repo:'other/skills'}, {target:'https://example.com'}, {commit:null}, {verified_at:'2026-10-16T12:00:00Z'}, {verified_at:'2026-10-18T12:00:00Z'}, {readme_path:'SKILL.md'}]) assert.equal(active(skill, {...verified,...patch}),false);
  assert.equal(active(skill, verified, { ...config, enabled: false }), false);
  assert.equal(active(skill, verified, { ...config, ends_at: '2026-10-17T12:00:00Z' }), false);
  assert.equal(active(skill, verified, { ...config, ends_at: 'invalid' }), false);
  for (const patch of [{checks:'01111111'}, {checks:'11111101',score:86,grade:'B'}, {score:null}, {score:100}, {score:86}, {checks:'11111110',score:72,grade:'C'}]) assert.equal(active({...skill,...patch}),false);
  const b = { ...skill, checks: '11111110', score: 86, grade: 'B' };
  assert.equal(active(b, { ...verified, score: 86, badges: badgePair(b).map((x) => x.src) }), true);
});
test('either numeric or letter badge qualifies, while invalid targets and stale evidence do not', () => {
  for (const badges of [[verified.badges[0]], [verified.badges[1]], verified.badges]) {
    const record = { ...verified, badges };
    assert.equal(promotionActive(skill, record, config, snapshot, now), true);
    assert.equal(promotionActive(skill, { ...record, target: 'https://example.com' }, config, snapshot, now), false);
    assert.equal(promotionActive(skill, { ...record, dataset_sha256: 'd'.repeat(64) }, config, snapshot, now), false);
    assert.equal(promotionActive(skill, { ...record, status: 'fetch_failed' }, config, snapshot, now), false);
  }
  for (const badges of [[], null, ['https://example.com/invalid.svg']]) {
    assert.equal(promotionActive(skill, { ...verified, badges }, config, snapshot, now), false);
  }
});
test('a later same-day dataset snapshot invalidates earlier README verification', () => {
  const refreshed = { ...snapshot, sha256: 'd'.repeat(64) };
  assert.equal(promotionActive(skill, verified, config, snapshot, now), true);
  assert.equal(promotionActive(skill, verified, config, refreshed, now), false);
  assert.equal(promotionActive(skill, { ...verified, dataset_sha256: refreshed.sha256 }, config, refreshed, now), true);
  for (const sha256 of [undefined, null, '', 'invalid']) {
    assert.equal(promotionActive(skill, { ...verified, dataset_sha256: sha256 }, config, snapshot, now), false);
    assert.equal(promotionActive(skill, { ...verified, dataset_sha256: sha256 }, config, { ...snapshot, sha256 }, now), false);
  }
  assert.equal(promotionActive(skill, undefined, config, refreshed, now), false);
});

test('reviewed website placements use the same score, target and snapshot rules as READMEs', () => {
  const { commit, readme_path, ...website } = verified;
  website.website_url = 'https://publisher.example/docs/sample';
  assert.equal(promotionActive(skill, website, config, snapshot, now), true);
  for (const patch of [{ website_url: 'README.md' }, { website_url: 'http://publisher.example/' },
    { website_url: 'https://owner:password@publisher.example/' }, { readme_path }, { commit }, { rendered_sha256: '' },
    { target: 'https://other.example/' }, { badges: [] }, { dataset_sha256: '' }]) {
    assert.equal(promotionActive(skill, { ...website, ...patch }, config, snapshot, now), false);
  }
});

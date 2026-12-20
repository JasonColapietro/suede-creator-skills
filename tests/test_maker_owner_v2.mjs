import test from 'node:test';
import assert from 'node:assert/strict';
import { createMakerOwnerService } from '../scripts/directory/maker-owner-v2.mjs';

const projects = [
  { id: 'project-a', name: 'Alpha', repo: 'Owner/Repo', site: 'https://old.example' },
  { id: 'project-b', name: 'Beta', repo: 'Owner/Repo' },
  { id: 'pending', repo: 'Owner/Repo', status: 'pending' },
  { id: 'held', repo: 'Owner/Repo', status: 'pending', claims: false },
];
const valid = { id: 20, full_name: 'Owner/Repo', owner: { id: 10, type: 'User' }, private: false };
const draft = { website: 'https://new.example.com/', socials: ['https://github.com/Owner'], statement: 'The maker statement.' };
function fixture(overrides = {}) {
  let repo = valid;
  let state = new Map();
  const opts = {
    site: 'directory', enabled: true, projects,
    github: { user: async session => ({ owner: 10, outsider: 11, mod: 12 })[session] || null, repository: async () => repo },
    isModerator: async user => user === 12,
    store: { transact: async (key, fn) => {
      const outcome = fn(structuredClone(state.get(key) || null));
      if (outcome.write) state.set(key, structuredClone(outcome.write));
      return structuredClone(outcome.result);
    } },
    ...overrides,
  };
  return { s: createMakerOwnerService(opts), repo: value => { repo = value; }, state, github: opts.github, store: opts.store };
}
const expectError = (promise, code) => assert.rejects(promise, { code });

test('misconfigured, explicitly disabled, or sibling site is fail-closed', () => {
  for (const opts of [{ site: 'skills' }, { enabled: false }, { github: null }, { isModerator: null }, { store: null }]) {
    assert.equal(fixture(opts).s, null);
  }
});
test('session and precise live listing required; read-only editorial content never prefills fields', async () => {
  const { s } = fixture();
  await expectError(s.get('bad', 'project-a'), 'sign_in_required');
  await expectError(s.get('owner', 'held'), 'listing_not_found');
  assert.equal((await s.get('owner', 'pending')).listing.id, 'pending');
  assert.deepEqual((await s.get('owner', 'project-a')).form, { website: '', socials: [], statement: '' });
  assert.equal((await s.get('owner', 'project-a')).listing.website, 'https://old.example');
});
test('claims require genuine GitHub account owner and are scoped to one listing even for a shared repo', async () => {
  const { s, repo } = fixture();
  await expectError(s.claim('outsider', 'project-a'), 'ownership_not_verified');
  repo({ ...valid, owner: { id: 10, type: 'Organization' } });
  await expectError(s.claim('owner', 'project-a'), 'ownership_not_verified');
  repo({ ...valid, full_name: 'Different/Repo' });
  await expectError(s.claim('owner', 'project-a'), 'ownership_not_verified');
  repo(valid);
  await s.claim('owner', 'project-a');
  assert.equal((await s.get('owner', 'project-a')).claimed, true);
  assert.equal((await s.get('owner', 'project-b')).claimed, false);
  await expectError(s.submit('owner', 'project-b', draft), 'ownership_not_verified');
});
test('submission allowlists fields, moderator approves exact current revision, outsiders cannot read or submit', async () => {
  const { s } = fixture();
  await s.claim('owner', 'project-a');
  for (const input of [{ ...draft, rating: 100 }, { ...draft, website: 'javascript:alert(1)' }, { ...draft, socials: ['https://127.0.0.1'] }, { ...draft, statement: '<b>pretend</b>' }]) {
    await expectError(s.submit('owner', 'project-a', input, (await s.get('owner','project-a')).editVersion), 'invalid_profile');
  }
  const v1 = await s.submit('owner', 'project-a', draft, (await s.get('owner','project-a')).editVersion);
  const v2 = await s.submit('owner', 'project-a', { ...draft, statement: 'New.' }, (await s.get('owner','project-a')).editVersion);
  assert.equal((await s.get('outsider', 'project-a')).revision, null);
  await expectError(s.submit('outsider', 'project-a', draft), 'ownership_not_verified');
  await expectError(s.review('owner', 'project-a', v2.version, 'approve'), 'moderator_required');
  await expectError(s.review('mod', 'project-a', v1.version, 'approve'), 'stale_revision');
  const approved = await s.review('mod', 'project-a', v2.version, 'approve');
  assert.equal(approved.status, 'approved');
  assert.equal(approved.profile.statement, 'New.');
  await expectError(s.review('mod', 'project-a', v2.version, 'approve'), 'stale_revision');
});
test('repository replacement invalidates a previously verified claim', async () => {
  const { s, repo } = fixture();
  await s.claim('owner', 'project-a');
  repo({ ...valid, id: 21 });
  await expectError(s.submit('owner', 'project-a', draft, (await s.get('owner','project-a')).editVersion), 'ownership_not_verified');
});
test('organization claim requires listing-bound server proof, not a blanket repository grant', async () => {
  const { s, repo } = fixture({ hasReviewedClaim: async evidence => evidence.listingId === 'project-a'
    && evidence.userId === 10 && evidence.repositoryId === 20 && evidence.ownerId === 50 });
  repo({ ...valid, owner: { id: 50, type: 'Organization' } });
  await s.claim('owner', 'project-a');
  await expectError(s.claim('owner', 'project-b'), 'ownership_not_verified');
  assert.equal((await s.submit('owner', 'project-a', draft, (await s.get('owner','project-a')).editVersion)).status, 'pending');
});

test('organization verification resolves only the catalog target and preserves a bound repository ID', async () => {
  const { s, repo, state, github } = fixture();
  const org = { id: 50, type: 'Organization', login: 'OWNER' };
  await expectError(s.organizationTarget('held'), 'listing_not_found');
  await expectError(s.organizationTarget('project-a'), 'ownership_not_verified');
  repo({ ...valid, owner: org });
  const target = { listingId: 'project-a', repositoryId: 20, ownerId: 50, organization: 'OWNER' };
  assert.deepEqual(await s.organizationTarget('project-a'), target);
  for (const invalid of [
    { ...valid, owner: org, private: true },
    { ...valid, owner: { ...org, login: 'Different' } },
    { ...valid, owner: { id: 50, type: 'Organization' } },
  ]) {
    repo(invalid);
    await expectError(s.organizationTarget('project-a'), 'ownership_not_verified');
  }
  state.set('project-a', { repoId: 20 });
  repo({ ...valid, id: 21, owner: org });
  await expectError(s.organizationTarget('project-a'), 'ownership_not_verified');
  repo({ moved: true });
  github.repositoryById = async id => ({ ...valid, id, owner: { ...org, login: 'Moved' }, full_name: 'Moved/Repo' });
  assert.deepEqual(await s.organizationTarget('project-a'), { ...target, organization: 'Moved' });
});

test('automatic organization claims require matching session and stored proof; moderation uses stored proof', async () => {
  const { s, repo, github, store } = fixture();
  const proof = { listingId: 'project-a', userId: 10, repositoryId: 20, ownerId: 50 };
  repo({ ...valid, owner: { id: 50, type: 'Organization', login: 'Owner' } });
  const matches = record => Object.keys(proof).every(key => record[key] === proof[key]);
  let stored = 'missing';
  let verifiedSession = null;
  store.orgClaimStatus = async record => matches(record) ? stored : 'missing';
  github.sessionOrgAdmin = async (session, record) => session === verifiedSession && matches(record);
  const claim = () => s.claim('owner', 'project-a');
  await expectError(claim(), 'organization_verification_required');
  stored = 'github_admin';
  await expectError(claim(), 'organization_verification_required');
  verifiedSession = 'owner';
  await expectError(s.claim('owner', 'project-b'), 'organization_verification_required');
  await expectError(s.claim('outsider', 'project-a'), 'organization_verification_required');
  await claim();
  const revision = await s.submit('owner', 'project-a', draft, 0);
  const request = await s.ask('owner', 'project-a', { kind: 're-review', note: 'Please review.' });
  verifiedSession = null;
  assert.equal((await s.get('owner', 'project-a')).revision, null);
  const review = await s.getForReview('mod', 'project-a');
  assert.equal(review.ownership, 'current');
  assert.equal(review.revision.version, revision.version);
  await s.resolveRequest('mod', 'project-a', { kind: request.kind, version: request.version, reply: 'Done.' });
  await s.review('mod', 'project-a', revision.version, 'approve');
  assert.deepEqual(await s.getApproved('project-a'), draft);
  await expectError(claim(), 'organization_verification_required');
  await expectError(s.submit('owner', 'project-a', draft, 0), 'organization_verification_required');
  await expectError(s.withdraw('owner', 'project-a', 0), 'organization_verification_required');
  await expectError(s.ask('owner', 'project-a', { kind: 'improvement', note: 'Please improve.' }), 'organization_verification_required');
  verifiedSession = 'owner';
  stored = 'expired';
  await expectError(claim(), 'organization_verification_required');
  assert.equal(await s.getApproved('project-a'), null);
  const expired = await s.getForReview('mod', 'project-a');
  assert.equal(expired.ownership, 'unavailable');
  assert.equal(expired.recovery, null);
  stored = 'provider_denied';
  await expectError(claim(), 'organization_verification_required');
  assert.equal((await s.getForReview('mod', 'project-a')).ownership, 'stale');
  stored = 'github_admin';
  await claim();
  stored = 'revoked';
  await expectError(claim(), 'ownership_not_verified');
  assert.equal((await s.getForReview('mod', 'project-a')).ownership, 'stale');
  stored = 'reviewed';
  verifiedSession = null;
  await claim();
  assert.equal((await s.get('owner', 'project-a')).claimed, true);
});
test('pending replacement or rejection does not alter last approved projection', async () => {
  const { s } = fixture();
  await s.claim('owner', 'project-a');
  const v1 = await s.submit('owner', 'project-a', draft, (await s.get('owner','project-a')).editVersion);
  await s.review('mod', 'project-a', v1.version, 'approve');
  const v2 = await s.submit('owner', 'project-a', { ...draft, statement: 'New pending.' }, (await s.get('owner','project-a')).editVersion);
  assert.deepEqual(await s.getApproved('project-a'), draft);
  await s.review('mod', 'project-a', v2.version, 'reject');
  assert.deepEqual(await s.getApproved('project-a'), draft);
});
test('revoked organization proof cannot yield a review approval', async () => {
  let verified = true;
  const { s, repo } = fixture({ hasReviewedClaim: async () => verified });
  repo({ ...valid, owner: { id: 50, type: 'Organization' } });
  await s.claim('owner', 'project-a');
  const revision = await s.submit('owner', 'project-a', draft, (await s.get('owner','project-a')).editVersion);
  await expectError(s.getForReview('outsider', 'project-a'), 'moderator_required');
  assert.equal((await s.getForReview('mod', 'project-a')).revision.version, revision.version);
  verified = false;
  await expectError(s.review('mod', 'project-a', revision.version, 'approve'), 'stale_revision');
  assert.equal(await s.getApproved('project-a'), null);
});
test('an editorially approved canonical repository alias preserves the stable listing ID', async () => {
  const { s, repo } = fixture({ projects: [{ ...projects[0], canonical_repo: 'Current/Repo' }] });
  assert.equal((await s.get('owner', 'project-a')).listing.repo, 'Current/Repo');
  await expectError(s.claim('owner', 'project-a'), 'ownership_not_verified');
  repo({ ...valid, full_name: 'Current/Repo' });
  await s.claim('owner', 'project-a');
  assert.equal((await s.get('owner', 'project-a')).listing.id, 'project-a');
});
test('transferred ownership redacts old private revision and removes approved projection', async () => {
  const { s, repo } = fixture();
  await s.claim('owner', 'project-a');
  const revision = await s.submit('owner', 'project-a', draft, (await s.get('owner','project-a')).editVersion);
  await s.review('mod', 'project-a', revision.version, 'approve');
  repo({ ...valid, owner: { id: 11, type: 'User' } });
  const stale = await s.get('owner', 'project-a');
  assert.equal(stale.claimed, false);
  assert.equal(stale.revision, null);
  assert.equal(await s.getApproved('project-a'), null);
  await expectError(s.claim('outsider', 'project-a'), 'listing_already_claimed');
});
test('revoked organization permission redacts existing revisions and removes previous public approval', async () => {
  let verified = true;
  const { s, repo } = fixture({ hasReviewedClaim: async () => verified });
  repo({ ...valid, owner: { id: 50, type: 'Organization' } });
  await s.claim('owner', 'project-a');
  const revision = await s.submit('owner', 'project-a', draft, (await s.get('owner','project-a')).editVersion);
  await s.review('mod', 'project-a', revision.version, 'approve');
  verified = false;
  const stale = await s.get('owner', 'project-a');
  assert.equal(stale.claimed, false);
  assert.equal(stale.revision, null);
  assert.equal(await s.getApproved('project-a'), null);
});
test('moderator cannot approve their own maker submission', async () => {
  const { s } = fixture({ isModerator: async user => user === 10 || user === 12 });
  await s.claim('owner', 'project-a');
  const revision = await s.submit('owner', 'project-a', draft, (await s.get('owner','project-a')).editVersion);
  await expectError(s.review('owner', 'project-a', revision.version, 'approve'), 'self_review_forbidden');
  assert.equal((await s.review('mod', 'project-a', revision.version, 'approve')).status, 'approved');
});

test('a catalog skill can be claimed and edited independently of sibling skills', async () => {
  const { makerCatalog, skillTargets } = await import('../scripts/directory/maker-catalog.mjs');
  const { buildFeaturedMakerProjection } = await import('../scripts/directory/maker-projection-v2.mjs');
  const [skill, sibling] = skillTargets.filter(entry => entry.repo === 'anthropics/skills');
  const { s, repo } = fixture({ projects: makerCatalog });
  repo({ ...valid, full_name: skill.repo });
  await expectError(s.claim('outsider', skill.id), 'ownership_not_verified');
  await s.claim('owner', skill.id);
  const submitted = await s.submit('owner', skill.id, draft, 0);
  assert.equal((await s.get('owner', sibling.id)).claimed, false);
  assert.equal(await s.getApproved(skill.id), null);
  await s.review('mod', skill.id, submitted.version, 'approve');
  const projection = await buildFeaturedMakerProjection(makerCatalog, id => s.getApproved(id), new Set([skill.id]));
  assert.deepEqual(projection.profiles.map(p => [p.listing, p.repository, p.statement]), [
    ['skill:' + skill.id, skill.repo, draft.statement],
  ]);
});

test('Costory retains its existing Featured and skill claim links after the repository rename', async () => {
  const { createHash } = await import('node:crypto');
  const { makerCatalog, skillTargets } = await import('../scripts/directory/maker-catalog.mjs');
  const current = 'costory-io/finops-skills';
  assert.equal(makerCatalog.find(t => t.id === 'costory').repo, current);
  for (const slug of ['bigquery', 'cost-change-investigation', 'costory-finops', 'virtual-dimensions']) {
    const original = `costory-io/costory-finops-mcp-skills/${slug}`;
    const id = 'skill-' + createHash('sha256').update(original).digest('hex');
    const target = skillTargets.find(t => t.id === id);
    assert.equal(target.repo, current);
    assert.equal(target.listingPath, `${current}/${slug}`);
  }
});

test('a new claim and each profile submission send one alert, a repeat claim sends none', async () => {
  const alerts = [];
  const { s } = fixture({ notify: async event => { alerts.push(event); } });
  await s.claim('owner', 'project-a');
  await s.claim('owner', 'project-a');
  assert.deepEqual(alerts, [{ type: 'claimed', listingId: 'project-a', name: 'Alpha', repo: 'Owner/Repo', user: 10 }]);
  const revision = await s.submit('owner', 'project-a', draft, (await s.get('owner', 'project-a')).editVersion);
  assert.deepEqual(alerts[1], { type: 'profile_submitted', listingId: 'project-a', name: 'Alpha', repo: 'Owner/Repo', user: 10, version: revision.version });
  assert.equal(alerts.length, 2);
});

test('a failed alert never blocks a claim or a profile submission', async () => {
  const { s } = fixture({ notify: async () => { throw new Error('mail down'); } });
  assert.equal(await s.claim('owner', 'project-a'), true);
  const revision = await s.submit('owner', 'project-a', draft, (await s.get('owner', 'project-a')).editVersion);
  assert.equal(revision.status, 'pending');
});

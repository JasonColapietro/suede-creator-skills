import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { createMakerRuntime } from '../scripts/directory/maker-runtime-v2.mjs';

const origin = 'https://suedeai.directory';
const req = (query, init) => new Request(origin + '/api/maker?' + query, init);
const url = 'https://github.com/login/oauth/access_token';
const fixture = (override = {}) => {
  const flows = new Map(), sessions = new Map(), calls = [];
  const providerToken = randomBytes(24).toString('base64url');
  const config = {
    enabled: true, site: 'directory', origin, clientId: 'fake-client', clientSecret: randomBytes(24).toString('hex'),
    store: { durable: true,
      async saveFlow(key, value) { flows.set(key, value); },
      async consumeFlow(key) { const value = flows.get(key); flows.delete(key); return value; },
      async saveSession(key, value) { sessions.set(key, value); },
      async readSession(key) { return sessions.get(key); },
      async deleteSession(key) { sessions.delete(key); } },
    makeService: ({ user }) => ({ async get(session, id) { return { user: await user(session), id }; } }),
    fetch: async (target, options) => {
      calls.push([target, options]);
      if (target === url) return Response.json({ access_token: providerToken, token_type: 'bearer', scope: '' });
      if (target === 'https://api.github.com/user') return Response.json({ id: 100, login: 'tester' });
      throw new Error('unexpected URL');
    }, ...override,
  };
  return { handle: createMakerRuntime(config), config, calls, sessions, providerToken };
};
const cookie = (response, name) => response.headers.getSetCookie()
  .find(value => value.startsWith(name + '=')).split(';')[0];

test('disabled, missing durable store, and wrong host never contact GitHub', async () => {
  for (const override of [{ enabled: false }, { store: null }, { site: 'skills' }]) {
    const { handle, calls } = fixture(override);
    assert.equal((await handle(req('action=sign-in&id=project-a'))).status, 503);
    assert.deepEqual(calls, []);
  }
  const { handle } = fixture();
  assert.equal((await handle(new Request('https://skills.suedeai.ai/api/maker?action=sign-in&id=project-a'))).status, 404);
  assert.equal((await handle(req('action=listing&id=project-a'))).status, 401);
  assert.equal((await handle(req('action=claim&id=project-a', { method: 'POST', headers: { origin: 'https://other.example' } }))).status, 403);
});
test('state cookie, S256 verifier, fixed GitHub endpoints, opaque session and logout', async () => {
  const { handle, calls, sessions, providerToken } = fixture();
  const start = await handle(req('action=sign-in&id=project-a'));
  assert.equal(start.status, 303);
  const auth = new URL(start.headers.get('Location'));
  assert.equal(auth.href.split('?')[0], 'https://github.com/login/oauth/authorize');
  assert.equal(auth.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(auth.searchParams.has('scope'), false);
  assert.match(start.headers.get('Set-Cookie'), /Secure; HttpOnly; SameSite=Lax/);
  const flow = cookie(start, '__Host-suede-maker-flow');
  const state = auth.searchParams.get('state');
  const wrong = await handle(req('action=callback&code=test&state=wrong', { headers: { cookie: flow } }));
  assert.equal(wrong.status, 303);
  assert.equal(wrong.headers.get('Location'), '/maker/?signin=failed');
  const callback = () => handle(req('action=callback&code=test&state=' + state, { headers: { cookie: flow } }));
  const done = await callback();
  assert.equal(done.status, 303);
  assert.equal(done.headers.get('Location'), '/maker/?id=project-a');
  assert.equal(done.headers.get('Cache-Control'), 'no-store');
  const replay = await callback();
  assert.equal(replay.status, 303);
  assert.equal(replay.headers.get('Location'), '/maker/?signin=failed');
  assert.equal(replay.headers.getSetCookie().some(value => value.startsWith('__Host-suede-maker-session=')), false);
  const session = cookie(done, '__Host-suede-maker-session');
  assert.equal(session.includes(providerToken), false);
  assert.equal([...sessions.keys()].includes(session.split('=')[1]), false);
  assert.equal(calls[0][0], url);
  assert.equal(calls[0][1].redirect, 'error');
  const params = calls[0][1].body;
  assert.equal(createHash('sha256').update(params.get('code_verifier')).digest('base64url'), auth.searchParams.get('code_challenge'));
  assert.equal(calls[1][0], 'https://api.github.com/user');
  assert.equal(calls[1][1].headers.Authorization, 'Bearer ' + providerToken);
  assert.deepEqual(await (await handle(req('action=listing&id=project-a', { headers: { cookie: session } }))).json(), { user: 100, id: 'project-a' });
  assert.equal((await handle(req('action=logout', { method: 'POST', headers: { cookie: session, origin } }))).status, 204);
  assert.equal((await handle(req('action=listing&id=project-a', { headers: { cookie: session } }))).status, 401);
});
test('rejects an over-scoped provider token without requesting identity or issuing a session', async () => {
  let attempts = 0;
  const { handle } = fixture({ fetch: async () => { attempts++; return Response.json({ token_type: 'bearer', access_token: randomBytes(24).toString('base64url'), scope: 'repo' }); } });
  const start = await handle(req('action=sign-in&id=project-a'));
  const state = new URL(start.headers.get('Location')).searchParams.get('state');
  const failed = await handle(req('action=callback&code=test&state=' + state, { headers: { cookie: cookie(start, '__Host-suede-maker-flow') } }));
  assert.equal(failed.status, 303);
  assert.equal(failed.headers.get('Location'), '/maker/?id=project-a&signin=failed');
  assert.equal(failed.headers.getSetCookie().some(value => value.startsWith('__Host-suede-maker-session=')), false);
  assert.equal(attempts, 1);
});
test('a cancelled GitHub sign-in returns to the listing without a session or token request', async () => {
  const { handle, calls } = fixture();
  const start = await handle(req('action=sign-in&id=project-a'));
  const state = new URL(start.headers.get('Location')).searchParams.get('state');
  const flow = cookie(start, '__Host-suede-maker-flow');
  const cancelled = await handle(req('action=callback&error=access_denied&error_description=%3Cscript%3E&state=' + state, { headers: { cookie: flow } }));
  assert.equal(cancelled.status, 303);
  assert.equal(cancelled.headers.get('Location'), '/maker/?id=project-a&signin=failed');
  assert.equal(cancelled.headers.getSetCookie().some(value => value.startsWith('__Host-suede-maker-session=')), false);
  assert.ok(cancelled.headers.getSetCookie().some(value => value.startsWith('__Host-suede-maker-flow=;') && value.includes('Max-Age=0')));
  assert.deepEqual(calls, []);
  // The flow is single use: a later code for the same state cannot complete sign-in.
  const late = await handle(req('action=callback&code=test&state=' + state, { headers: { cookie: flow } }));
  assert.equal(late.headers.get('Location'), '/maker/?signin=failed');
  assert.deepEqual(calls, []);
});

test('public repository lookup treats provider failures as unknown, not ownership revocation', async () => {
  const { fetchPublicMakerRepository } = await import('../scripts/directory/maker-runtime-v2.mjs');
  assert.equal(await fetchPublicMakerRepository('Owner/Repo', async () => new Response(null, { status: 404 })), null);
  await assert.rejects(fetchPublicMakerRepository('Owner/Repo', async () => new Response(null, { status: 429 })));
});

const orgTarget = { listingId: 'asoscan', repositoryId: 1298790512, ownerId: 304223027, organization: 'ASOScan' };
const proof = { listingId: orgTarget.listingId, userId: 6442958, repositoryId: orgTarget.repositoryId, ownerId: orgTarget.ownerId };
function orgFixture({ scope = 'read:org', membership = {}, recordResult = true, moved = false } = {}) {
  const base = fixture();
  const writes = [];
  const membershipCalls = [];
  let lookups = 0;
  const handle = createMakerRuntime({
    ...base.config,
    store: { ...base.config.store, recordOrgAdmin: async (...args) => { writes.push(args); return recordResult; } },
    makeService: github => ({
      organizationTarget: async () => (moved && lookups++ > 0 ? { ...orgTarget, ownerId: 1234 } : orgTarget),
      get: async session => ({
        user: await github.user(session),
        verified: await github.sessionOrgAdmin(session, proof),
        sibling: await github.sessionOrgAdmin(session, { ...proof, listingId: 'other' }),
        otherUser: await github.sessionOrgAdmin(session, { ...proof, userId: 12 }),
        replacement: await github.sessionOrgAdmin(session, { ...proof, repositoryId: 12 }),
        transferred: await github.sessionOrgAdmin(session, { ...proof, ownerId: 12 }),
      }),
    }),
    fetch: async (target, options) => {
      if (target === url) return Response.json({ access_token: base.providerToken, token_type: 'bearer', scope });
      if (target === 'https://api.github.com/user') return Response.json({ id: proof.userId });
      assert.equal(target, 'https://api.github.com/user/memberships/orgs/ASOScan');
      membershipCalls.push(options);
      if (membership instanceof Response) return membership;
      return Response.json({ state: 'active', role: 'admin', user: { id: proof.userId }, organization: { id: proof.ownerId }, ...membership });
    },
  });
  const signIn = async (extra = '&verify=org', callbackSuffix = 'code=test', baseId = proof.userId) => {
    const baseCookie = randomBytes(32).toString('base64url');
    base.sessions.set(createHash('sha256').update(baseCookie).digest('base64url'), { userId: baseId, expiresAt: Date.now() + 60000 });
    const headers = { cookie: '__Host-suede-maker-session=' + baseCookie };
    const start = await handle(req('action=sign-in&id=asoscan' + extra, { headers }));
    const auth = new URL(start.headers.get('Location'));
    const done = await handle(req('action=callback&' + callbackSuffix + '&state=' + auth.searchParams.get('state'),
      { headers: { cookie: cookie(start, '__Host-suede-maker-flow') + '; ' + headers.cookie } }));
    return { auth, done };
  };
  return { ...base, handle, signIn, writes, membershipCalls };
}

test('org opt-in verifies active admin, binds all four IDs to the rotated session and keeps the token out of storage', async () => {
  const f = orgFixture();
  const { auth, done } = await f.signIn();
  assert.equal(auth.searchParams.get('scope'), 'read:org');
  assert.equal(done.headers.get('Location'), '/maker/?id=asoscan&org=verified');
  assert.deepEqual(f.writes, [[proof, true]]);
  assert.equal(f.membershipCalls[0].headers.Authorization, 'Bearer ' + f.providerToken);
  assert.equal(f.membershipCalls[0].redirect, 'error');
  const listing = await f.handle(req('action=listing&id=asoscan', { headers: { cookie: cookie(done, '__Host-suede-maker-session') } }));
  assert.deepEqual(await listing.json(), { user: proof.userId, verified: true, sibling: false, otherUser: false, replacement: false, transferred: false });
  assert.ok(!JSON.stringify([...f.sessions.values()]).includes(f.providerToken));
});

test('member, pending, mismatched identity, unknown role, API outage, revoked proof and moved repo cannot attest an admin session', async () => {
  for (const [options, active] of [
    [{ membership: { role: 'member' } }, false], [{ membership: { role: 'billing_manager' } }, false],
    [{ membership: { state: 'pending' } }, false],
    [{ membership: { role: 'unknown' } }, null], [{ membership: { user: { id: 7 } } }, null],
    [{ membership: { organization: { id: 3 } } }, null], [{ membership: new Response(null, { status: 403 }) }, null],
    [{ scope: 'repo,read:org' }, null], [{ scope: '' }, null], [{ moved: true }, null], [{ recordResult: false }, true],
  ]) {
    const f = orgFixture(options);
    const { done } = await f.signIn();
    assert.equal(done.headers.get('Location'), '/maker/?id=asoscan&org=unverified');
    assert.deepEqual(f.writes, active === null ? [] : [[proof, active]]);
    assert.equal([...f.sessions.values()].some(session => session.orgAdmin), false);
  }
});

test('ordinary sign-in with a prior read:org grant never fetches membership, and cancelled org opt-in returns to the listing', async () => {
  const f = orgFixture();
  const { auth, done } = await f.signIn('');
  assert.equal(auth.searchParams.has('scope'), false);
  assert.equal(done.headers.get('Location'), '/maker/?id=asoscan');
  const cancelled = await f.signIn('&verify=org', 'error=access_denied');
  assert.equal(cancelled.done.headers.get('Location'), '/maker/?id=asoscan&org=unverified');
  assert.deepEqual(f.membershipCalls, []);
  assert.deepEqual(f.writes, []);
});

test('organization verification starts from a signed-in account and cannot switch identities during consent', async () => {
  let lookups = 0;
  const { handle } = fixture({ makeService: () => ({ organizationTarget: async () => { lookups++; return orgTarget; } }) });
  const start = await handle(req('action=sign-in&id=asoscan&verify=org'));
  assert.equal(start.headers.get('Location'), '/maker/?id=asoscan');
  assert.equal(lookups, 0);
  const f = orgFixture();
  const { done } = await f.signIn('&verify=org', 'code=test', 12345);
  assert.equal(done.headers.get('Location'), '/maker/?id=asoscan&org=unverified');
  assert.deepEqual(f.writes, []);
});

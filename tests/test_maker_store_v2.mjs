import { randomBytes } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMakerStore } from '../scripts/directory/maker-store-v2.mjs';
import { buildMakerHandler } from '../api/maker.mjs';

const fakeKey = 'sb_secret_' + randomBytes(24).toString('base64url');
const endpoint = 'https://projectref.supabase.co';
const config = { endpoint, key: fakeKey };
test('store refuses non-Supabase hosts and missing or publishable keys', () => {
  for (const options of [{ endpoint: 'https://supabase.co.other.com' }, { endpoint: endpoint + '/extra' }, { key: 'sb_publishable_key' }]) {
    assert.equal(createMakerStore({ ...config, ...options }), null);
  }
});
test('store makes exact scoped RPC calls without passing secret as a Bearer JWT', async () => {
  const seen = [];
  const store = createMakerStore({ ...config, fetch: async (url, init) => {
    seen.push([url, init]);
    return Response.json(url.endsWith('owner_read') ? null : true);
  } });
  assert.equal(store.durable, true);
  await store.saveFlow('digest', { expiresAt: 456 });
  assert.equal(await store.transact('listing', value => ({ write: { info: value }, result: 'saved' })), 'saved');
  assert.equal(seen[0][0], endpoint + '/rest/v1/rpc/maker_v2_flow_save');
  assert.equal(seen[0][1].headers.apikey, fakeKey);
  assert.equal(seen[0][1].headers.Authorization, undefined);
  assert.equal(seen[0][1].redirect, 'error');
  assert.deepEqual(JSON.parse(seen[2][1].body), { p_listing: 'listing', p_expected: 0, p_value: { info: null } });
});
test('store retries a lost CAS with fresh state and only returns a committed result', async () => {
  let reads = 0, writes = 0;
  const store = createMakerStore({ ...config, fetch: async url => {
    if (url.endsWith('owner_read')) return Response.json({ version: ++reads, value: { n: reads } });
    return Response.json(++writes > 1);
  } });
  assert.equal(await store.transact('listing', ({ n }) => ({ write: { n: n + 1 }, result: n + 1 })), 3);
  assert.equal(writes, 2);
});
test('mounted handler is disabled on default, missing settings, and sibling deployment', async () => {
  const req = new Request('https://suedeai.directory/api/maker/?action=sign-in&id=appie');
  for (const env of [{}, { SUEDE_SITE: 'skills', MAKER_V2_ENABLED: 'true' }, { SUEDE_SITE: 'directory', MAKER_V2_ENABLED: 'true' }]) {
    assert.equal((await buildMakerHandler(env)(req)).status, 503);
  }
});

test('GitHub administrator evidence and legacy fallback stay bound to the exact tuple', async () => {
  const calls = [];
  let response = () => Response.json('github_admin');
  const store = createMakerStore({ ...config, fetch: async (url, options) => {
    calls.push([url.split('/').pop(), JSON.parse(options.body)]);
    return response(url);
  } });
  const tuple = { listingId: 'sample', userId: 10, repositoryId: 20, ownerId: 30 };
  const payload = { p_listing: 'sample', p_user: 10, p_repo: 20, p_owner: 30 };
  assert.equal(await store.orgClaimStatus(tuple), 'github_admin');
  assert.equal(await store.hasReviewedClaim(tuple), true);
  response = () => Response.json('provider_denied');
  assert.equal(await store.orgClaimStatus(tuple), 'provider_denied');
  assert.equal(await store.hasReviewedClaim(tuple), false);
  response = () => Response.json(true);
  assert.equal(await store.recordOrgAdmin(tuple), true);
  assert.deepEqual(calls.pop(), ['maker_v2_record_org_admin', { ...payload, p_active: true }]);
  response = () => Response.json(false);
  assert.equal(await store.recordOrgAdmin(tuple, false), false);
  assert.deepEqual(calls.pop(), ['maker_v2_record_org_admin', { ...payload, p_active: false }]);
  response = url => url.endsWith('org_claim_status')
    ? Response.json({ code: 'PGRST202' }, { status: 404 })
    : Response.json(true);
  assert.equal(await store.orgClaimStatus(tuple), 'reviewed');
  assert.deepEqual(calls.slice(-2), [['maker_v2_org_claim_status', payload], ['maker_v2_has_reviewed_claim', payload]]);
  response = () => Response.json({ code: 'PGRST000' }, { status: 503 });
  await assert.rejects(store.orgClaimStatus(tuple));
});

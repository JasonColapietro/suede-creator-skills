import test from 'node:test';
import assert from 'node:assert/strict';
import { createMakerAlerts } from '../scripts/directory/maker-alerts-v2.mjs';

const env = { RESEND_API_KEY: 're_test', MAKER_V2_ALERT_TO: 'owner@example.com', MAKER_V2_ALERT_FROM: 'Suede Directory <alerts@example.com>' };

test('alerts stay off until the Resend key, inbox and sender are all set', () => {
  assert.equal(createMakerAlerts({}), null);
  for (const missing of Object.keys(env)) assert.equal(createMakerAlerts({ ...env, [missing]: '' }), null);
});

test('a claim alert emails the configured inbox through Resend with a link to the listing', async () => {
  const calls = [];
  const send = createMakerAlerts(env, async (target, options) => {
    calls.push([target, options]);
    return Response.json({ id: 'email-1' });
  });
  await send({ type: 'claimed', listingId: 'project-a', name: 'Alpha', repo: 'Owner/Repo', user: 10 });
  assert.equal(calls.length, 1);
  const [target, options] = calls[0];
  assert.equal(target, 'https://api.resend.com/emails');
  assert.equal(options.method, 'POST');
  assert.equal(options.headers.Authorization, 'Bearer re_test');
  const body = JSON.parse(options.body);
  assert.deepEqual(body.to, ['owner@example.com']);
  assert.equal(body.from, 'Suede Directory <alerts@example.com>');
  assert.equal(body.subject, 'Alpha was claimed on Suede Directory');
  assert.match(body.text, /https:\/\/github\.com\/Owner\/Repo/);
  assert.match(body.text, /https:\/\/suedeai\.directory\/maker\/\?id=project-a/);
  assert.match(body.text, /api\.github\.com\/user\/10/);
  assert.ok(options.signal instanceof AbortSignal);
});

test('a profile alert names the revision waiting for review', async () => {
  let sent;
  const send = createMakerAlerts(env, async (target, options) => { sent = JSON.parse(options.body); return Response.json({ id: 'email-2' }); });
  await send({ type: 'profile_submitted', listingId: 'project-a', name: 'Alpha', repo: 'Owner/Repo', user: 10, version: 3 });
  assert.equal(sent.subject, 'Alpha sent a profile for review on Suede Directory');
  assert.match(sent.text, /revision 3/);
});

test('a rejected send is reported as an error so the caller can log it', async () => {
  const send = createMakerAlerts(env, async () => new Response('nope', { status: 401 }));
  await assert.rejects(send({ type: 'claimed', listingId: 'project-a', name: 'Alpha', repo: 'Owner/Repo', user: 10 }));
});

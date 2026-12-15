import test from 'node:test';
import assert from 'node:assert/strict';
import { createMakerAlerts } from '../scripts/directory/maker-alerts-v2.mjs';

test('alerts stay off without a Resend key', () => {
  assert.equal(createMakerAlerts({}), null);
  assert.equal(createMakerAlerts({ RESEND_API_KEY: '' }), null);
});

test('a claim alert emails the owner inbox through Resend with a link to the listing', async () => {
  const calls = [];
  const send = createMakerAlerts({ RESEND_API_KEY: 're_test' }, async (target, options) => {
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
  assert.deepEqual(body.to, ['jason@suedeai.ai']);
  assert.match(body.from, /Suede Directory/);
  assert.equal(body.subject, 'Alpha was claimed on Suede Directory');
  assert.match(body.text, /Owner\/Repo/);
  assert.match(body.text, /https:\/\/github\.com\/Owner\/Repo/);
  assert.match(body.text, /https:\/\/suedeai\.directory\/maker\/\?id=project-a/);
  assert.match(body.text, /api\.github\.com\/user\/10/);
  assert.ok(options.signal instanceof AbortSignal);
});

test('a profile alert names the revision waiting for review and honors the configured inbox', async () => {
  let sent;
  const send = createMakerAlerts({ RESEND_API_KEY: 're_test', MAKER_V2_ALERT_TO: 'team@example.com', MAKER_V2_ALERT_FROM: 'Alerts <alerts@example.com>' },
    async (target, options) => { sent = JSON.parse(options.body); return Response.json({ id: 'email-2' }); });
  await send({ type: 'profile_submitted', listingId: 'project-a', name: 'Alpha', repo: 'Owner/Repo', user: 10, version: 3 });
  assert.deepEqual(sent.to, ['team@example.com']);
  assert.equal(sent.from, 'Alerts <alerts@example.com>');
  assert.equal(sent.subject, 'Alpha sent a profile for review on Suede Directory');
  assert.match(sent.text, /revision 3/);
});

test('a rejected send is reported as an error so the caller can log it', async () => {
  const send = createMakerAlerts({ RESEND_API_KEY: 're_test' }, async () => new Response('nope', { status: 401 }));
  await assert.rejects(send({ type: 'claimed', listingId: 'project-a', name: 'Alpha', repo: 'Owner/Repo', user: 10 }));
});

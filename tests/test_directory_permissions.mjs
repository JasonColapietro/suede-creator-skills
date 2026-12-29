import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { proxyRetryEnv as search } from '../directory/suede-directory/scripts/search.mjs';
import { main, interestsFile, proxyRetryEnv as brief } from '../directory/suede-directory/scripts/brief.mjs';

test('only proxy, trust and config settings reach the directory retry', () => {
  for (const retry of [search, brief]) {
    const inputs = { HTTPS_PROXY: 'http://proxy.invalid', no_proxy: 'localhost',
      XDG_CONFIG_HOME: '/tmp/demo', NODE_EXTRA_CA_CERTS: '/tmp/ca.pem',
      PRIVATE_DATA: 'test-only', NODE_OPTIONS: 'unused' };
    const env = retry(new Error('fetch failed'), inputs);
    assert.equal(env.PRIVATE_DATA, undefined);
    assert.equal(env.NODE_OPTIONS, undefined);
    for (const key of ['HTTPS_PROXY', 'no_proxy', 'XDG_CONFIG_HOME', 'NODE_EXTRA_CA_CERTS'])
      assert.equal(env[key], inputs[key]);
    assert.equal(retry(new Error('fetch failed'), env), null);
  }
});

test('interests stay private and saves do not follow a linked destination', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'brief-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const env = { XDG_CONFIG_HOME: dir };
  const feed = path.join(dir, 'feed.json');
  await fs.writeFile(feed, JSON.stringify({ skills: {}, topics: [], rising: [], climbing: [], new_listings: [] }));
  const save = (topic) => main(['--feed', feed, '--interests', topic, '--save'], env);
  await save('sales');
  const file = interestsFile(env);
  if (process.platform !== 'win32') {
    assert.equal((await fs.stat(file)).mode & 0o777, 0o600);
    assert.equal((await fs.stat(path.dirname(file))).mode & 0o777, 0o700);
    await fs.unlink(file);
    await fs.symlink(feed, file);
    await save('music');
    assert.deepEqual(JSON.parse(await fs.readFile(feed, 'utf8')).topics, []);
    assert.equal((await fs.lstat(file)).isSymbolicLink(), false);
  }
  assert.ok((await main(['--feed', feed], env)).interests.length);
});

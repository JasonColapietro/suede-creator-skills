import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { dirTransport } from '../skills/open-web-foundation/scripts/lib/collect.mjs';

test('offline scans keep local aliases inside the selected site', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'foundation-site-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const site = join(dir, 'public');
  mkdirSync(site);
  writeFileSync(join(dir, 'private.html'), 'outside');
  writeFileSync(join(site, 'index.html'), 'inside');
  symlinkSync('../private.html', join(site, 'external.html'));
  symlinkSync('..', join(site, 'other'));
  symlinkSync('index.html', join(site, 'internal.html'));
  const get = dirTransport(site);
  for (const path of ['/', '/internal']) {
    const url = 'https://example.org' + path;
    const response = await get(url);
    assert.equal(response.url, url);
    assert.equal(response.body.toString(), 'inside');
  }
  for (const path of ['/external', '/external.html', '/other/private.html']) {
    const response = await get('https://example.org' + path);
    assert.equal(response.status, 404);
    assert.equal(response.body.length, 0);
  }
});

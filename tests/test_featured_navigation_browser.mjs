import assert from 'node:assert/strict';
import path from 'node:path';

export async function verifyFeaturedOrder(page) {
  const expected = ['kling-global', 'platinum-seo-engine', 'cc-skills', 'openhop', 'bm-skills', 'vidmoat', 'ai-wrapped', 'instockfetch', 'akii', 'lead-scorer', 'alphasift', 'zeroai', 'scrapeatlas', 'aihot', 'asoscan', 'go-public', 'nexscope-amazon', 'nexscope-ecommerce', 'deed-page', 'resume-tribunal', 'siebly-crypto-exchange-api', 'tecadrise-bot', 'govisit', 'datacircle', 'resume-claim-guard', 'socratic-story-cartographer', 'agentswarm-work', 'cloudgpu', 'poptin-email-marketing', 'shiptopaid-lite', 'video-director', 'agent-qa', 'berlin-job-search', 'bulkpublish', 'empacer', 'frametell', 'inkroom', 'lfr', 'trong-hieu', 'geekflare', 'cisco-skill-scanner', 'opsibyte', 'extra-caffeine', 'costory', 'appie', 'coalwash', 'design-os', 'lava', 'arcmira'];
  assert.deepEqual(await page.locator('article.featured-project').evaluateAll((cards) => cards.map((card) => card.id)), expected);
  assert.deepEqual(await page.locator('.featured-jump a[href^="#"]').evaluateAll((links) => links.map((link) => link.hash.slice(1))), expected);
}

export async function verifyFeaturedNavigation(page, base, output, mount = '/directory') {
  const destination = mount + '/featured/';
  for (const width of [1280, 769, 768, 390, 320]) {
    await page.setViewportSize({ width, height: width > 768 ? 900 : 844 });
    for (const route of ['/', '/frontend-design/', '/agents/', '/featured/'].map(route => mount + route)) {
      await page.goto(base + route);
      const featured = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Featured Skills', exact: true, includeHidden: true });
      assert.equal(await featured.count(), 1, route + ' exposes Featured Skills in shared navigation');
      assert.equal(await featured.evaluate(el => new URL(el.href).pathname), destination);
      if (width <= 768) {
        await page.locator('.nav-hamburger').focus();
        await page.keyboard.press('Enter');
      }
      assert.ok(await featured.isVisible());
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route + ' has no overflow at ' + width);
      await featured.focus();
      assert.equal(await featured.evaluate(el => getComputedStyle(el).outlineStyle), 'solid');
      // A featured-page link reloads the same URL. Wait for the new document,
      // since waitForURL alone can resolve against the document being replaced.
      await Promise.all([
        page.waitForEvent('domcontentloaded'),
        page.keyboard.press('Enter'),
      ]);
      await page.waitForURL(base + destination);
      assert.match(await page.locator('h1').innerText(), /Featured/);
      await verifyFeaturedOrder(page);
    }
    await page.goto(base + mount + '/');
    const quickLink = page.locator('.home-masthead').getByRole('link', { name: 'Featured skills', exact: true });
    assert.ok(await quickLink.isVisible(), 'the homepage masthead exposes Featured skills');
    assert.equal(await quickLink.evaluate(el => new URL(el.href).pathname), destination);
    assert.ok(await quickLink.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight), 'Featured Skills appears in the first viewport at ' + width);
    if (width === 1280 || width === 390) {
      await page.evaluate(() => document.activeElement?.blur());
      await page.screenshot({ path: path.join(output, 'directory-featured-' + width + '.png') });
      if (width === 390) {
        await page.locator('.nav-hamburger').click();
        await page.screenshot({ path: path.join(output, 'directory-featured-menu-390.png') });
      }
    }
  }
  await page.goto(base + destination + '?sort=name');
  await verifyFeaturedOrder(page);
  await page.reload();
  await verifyFeaturedOrder(page);
  console.log('Featured navigation passed: exact local destination, shared desktop/mobile navigation, keyboard activation, first-viewport homepage link and 320–1280px reflow.');
}

export async function verifyFeaturedArtwork(page, base, output, mount = '/directory') {
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(base + mount + '/featured/');
    const images = page.locator('.featured-artwork-img');
    const links = await images.evaluateAll((entries) => entries.map((img) => {
      const id = img.closest('article').id;
      return { id, large: img.src, small: new URL(img.srcset.split(' ')[0], location.href).href, lazy: img.loading };
    }));
    assert.equal(links.length, 49);
    assert.equal(new Set(links.map((link) => link.large)).size, links.length);
    for (const img of links) {
      assert.ok(img.large.endsWith('/featured-artwork/' + img.id + '.webp'), img.id);
      assert.equal(img.lazy, 'lazy');
    }
    if (width === 1280) {
      for (const img of links) {
        for (const url of [img.large, img.small]) {
          const response = await page.request.get(url);
          assert.equal(response.status(), 200, url);
          assert.equal((await response.body()).toString('ascii', 8, 12), 'WEBP', url);
        }
      }
    }
    for (const id of ['kling-global', 'cloudgpu', 'arcmira']) {
      const card = page.locator('#' + id);
      const image = card.locator('.featured-artwork-img');
      await image.scrollIntoViewIfNeeded();
      await image.evaluate((img) => img.decode());
      const bounds = await image.boundingBox();
      assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width + 1, id + ' overflows at ' + width);
      assert.ok(await image.evaluate((img) => getComputedStyle(img).objectFit === 'contain'));
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Featured content has no overflow at ' + width);
    if (width !== 320) await page.locator('#kling-global').screenshot({ path: path.join(output, 'featured-artwork-' + width + '.png') });
  }
}

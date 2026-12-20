import assert from 'node:assert/strict';

// Hold the real webfont until after the initial jump. Disabling native scroll
// anchoring exposes the layout shift consistently, regardless of frame timing.
export async function verifyDelayedFontFragments(browser, base) {
  for (const entry of ['direct', 'scroll', 'hash']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    let resume;
    const paused = new Promise(resolve => { resume = resolve; });
    try {
      await page.addInitScript(() => {
        document.addEventListener('DOMContentLoaded', () => {
          document.documentElement.style.overflowAnchor = 'none';
        });
      });
      await page.route('**/assets/fonts/geist-var-latin.woff2', async route => {
        await paused;
        await route.continue();
      });
      await page.goto(base + '/?entry=' + entry + '#lane-found', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => {
        const lane = document.getElementById('lane-found');
        const { top } = lane.getBoundingClientRect();
        return lane.closest('details').open && top >= 0 && top < innerHeight / 2;
      });
      assert.equal(await page.evaluate(() => document.fonts.check('16px Geist')), false);
      if (entry === 'scroll') {
        await page.evaluate(() => scrollBy({ top: 700, behavior: 'instant' }));
      } else if (entry === 'hash') {
        await page.evaluate(() => { location.hash = 'lane-ship'; });
        await page.waitForFunction(() => document.activeElement.id === 'lane-ship');
      }
      const before = await page.evaluate(() => scrollY);
      // Measure when the font settles, before a later native fragment scroll
      // can hide a failed first jump.
      const probe = await page.evaluateHandle(() => ({
        settled: document.fonts.ready.then(() => ({
          top: document.getElementById('lane-found').getBoundingClientRect().top,
          y: scrollY,
          loaded: document.fonts.check('16px Geist'),
        })),
      }));
      resume();
      const { top, y, loaded } = await probe.evaluate(state => state.settled);
      assert.ok(loaded);
      if (entry === 'direct') {
        assert.ok(top >= 0 && top < 450, 'Initial fragment moved out of view after font load, top = ' + top);
      } else {
        assert.equal(y, before, 'Late font must respect ' + entry + ' navigation');
      }
    } finally {
      resume();
      await page.close();
    }
  }
}

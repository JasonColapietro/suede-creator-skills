import { chromium } from 'playwright';
const b = await chromium.launch(); const base = 'http://localhost:8125';
for (const [n, w, h] of [['desktop', 1440, 1000], ['phone', 390, 844]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, reducedMotion: 'reduce' }); const p = await c.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const shot = (name) => p.screenshot({ path: `out/${name}-${n}.png` });
  const to = async (sel) => { await p.locator(sel).first().evaluate(e => scrollTo(0, e.getBoundingClientRect().top + scrollY - 90)); await p.waitForTimeout(400); };
  await p.goto(base + '/skills/'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  await shot('catalog-top'); await to('#install-all'); await shot('catalog-install'); await to('#spec-ship'); await shot('catalog-lines'); await to('#lane-seo'); await shot('catalog-lines-2');
  console.log(n, 'catalog overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'rows', await p.locator('.row').count());
  await p.goto(base + '/'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500); await shot('home-top'); await to('#install'); await shot('home-install');
  console.log(n, 'home overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  await p.goto(base + '/plugins.html#any-agent'); await p.waitForTimeout(500); await shot('plugins');
  console.log(n, 'plugins overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  await p.goto(base + '/skills/suede-copy.html'); await p.waitForTimeout(500); await shot('skill-page');
  await c.route(/supabase\.co/, r => r.abort()); await p.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false })); await p.goto(base + '/skills/'); await p.evaluate(() => document.fonts.ready); await to('#install-all'); await p.waitForTimeout(15500); await shot('card-install');
  const host = await p.evaluate(() => [...document.querySelectorAll('*')].filter(e => e.shadowRoot && getComputedStyle(e).position === 'fixed').map(e => { const r = e.getBoundingClientRect(); return [e.tagName, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }));
  console.log(n, 'card', JSON.stringify(host), 'overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'install box', JSON.stringify(await p.locator('#install-all').first().boundingBox()));
  await p.keyboard.press('Escape'); await to('[data-email-signup-inline]'); await shot('inline-form');
  console.log(n, 'errors', JSON.stringify(errs)); await c.close();
}
await b.close();

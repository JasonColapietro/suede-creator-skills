// Runs the sample through its controls and compares what it shows with the raw data.
// usage: node check.mjs <dir> <label> <outdir>
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
const { chromium } = createRequire(import.meta.url)('playwright');
const [dir, label, out] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { const f = path.join(dir, new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/`;
const b = await chromium.launch(), res = [], errors = []; const ok = (n, c, x = '') => res.push(`${c ? 'PASS' : 'FAIL'} ${n}${c ? '' : ' :: ' + x}`);
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage();
p.on('pageerror', e => errors.push(String(e))); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
const num = t => { const neg = /\(|^[-−–]\s?\$?\d|[-−]\d/.test(t.trim()), m = t.replace(/,/g, '').match(/\d+(\.\d+)?/); return m ? (neg ? -1 : 1) * Number(m[0]) : null; };
const dec = t => (t.replace(/,/g, '').match(/\d+\.(\d+)/)?.[1].length) || 0;
const close = (t, v) => { const n = num(t); return n !== null && Math.abs(Math.abs(n) - Math.abs(v)) <= 0.5 * 10 ** -dec(t) + 1e-6; };
const raw = o => p.evaluate(o => { const xs = METRICS.filter(o); return { s: METRICS.summary(xs), g: METRICS.byMonth(xs, 'gross'), n: METRICS.byMonth(xs, 'orders'), c: METRICS.byChannel(xs) }; }, o);
const shown = async id => (await p.locator(`[data-testid="${id}"]`).first().innerText()).trim();
const seen = {};
async function cards(tag, f) { const { s } = await raw(f); for (const k of ['gross', 'net', 'refundRate', 'orders', 'fax']) { const t = await shown(k), v = k === 'refundRate' ? (s[k] ?? NaN) * 100 : s[k]; seen[`${tag} ${k}`] = t; ok(`${tag}: ${k}`, s[k] === null ? !/NaN/.test(t) : close(t, v), `${t} vs ${v}`); } }
const ids = () => p.locator('[data-testid="orders"] [data-id]').evaluateAll(x => x.map(e => e.dataset.id));
async function allIds() { for (let i = 0; i < 10; i++) { const b = p.locator('[data-page="-1"]'); if (!await b.count() || await b.isDisabled()) break; await b.click(); } const a = [...await ids()]; for (let i = 0; i < 10; i++) { const n = p.locator('[data-page="1"]'); if (!await n.count() || await n.isDisabled()) break; await n.click(); a.push(...await ids()); } return a; }
await p.goto(base + 'index.html'); await cards('all', {});
const full = await allIds(); ok('paging reaches all 43 orders', new Set(full).size === 43, full.length);
// row values
await p.goto(base + 'index.html'); const rows = await p.locator('[data-testid="orders"] [data-id]').evaluateAll(x => x.map(e => [e.dataset.id, e.innerText]));
for (const [id, t] of rows) { const o = await p.evaluate(i => ({ ...DATA.orders.find(o => o.id === i), name: METRICS.customer(DATA.orders.find(o => o.id === i).customer).name }), id); const flat = t.replace(/,/g, '').toLowerCase();
  ok(`row ${id} keeps customer, channel, status, amount`, [o.name.toLowerCase(), o.channel.toLowerCase(), o.status.toLowerCase(), String(Math.floor(o.amount))].every(v => flat.includes(v)), t); }
// filters
for (const r of ['North', 'South', 'East', 'West']) { await p.selectOption('#region', r); await cards(r, { region: r }); ok(`${r}: rows`, (await allIds()).length === (await raw({ region: r })).s.orders); }
ok('region kept in the address', p.url().includes('region=West')); await p.reload(); ok('region survives reload', await p.inputValue('#region') === 'West');
await p.goto(base + 'index.html');
for (const r of ['30', '90']) { await p.selectOption('#range', r); await cards(`last ${r}`, { range: r }); }
await p.selectOption('#range', 'all');
for (const s of ['Delivered', 'In transit', 'Delayed', 'Returned']) { await p.selectOption('#status', s); const want = await p.evaluate(s => DATA.orders.filter(o => o.status === s).length, s); ok(`status ${s}`, (await allIds()).length === want); }
await p.selectOption('#status', 'all'); await p.selectOption('#placed', '30'); ok('table-only date filter', (await allIds()).length === 11); ok('table-only filter leaves cards alone', close(await shown('orders'), 43)); await p.selectOption('#placed', 'all');
await p.fill('#search', 'elm'); const elm = await p.evaluate(() => DATA.orders.filter(o => o.customer === 'C-105').length); ok('search', (await allIds()).length === elm);
await p.fill('#search', 'zzz'); ok('no matches message', /no orders/i.test(await p.locator('#table').innerText())); await p.locator('[data-clear]').click(); ok('clear filters', (await allIds()).length === 43);
// sorts use raw values
for (const k of ['id', 'customer', 'channel', 'date', 'status', 'amount', 'refund', 'margin']) for (const d of [1, -1]) {
  await p.locator(`[data-sort="${k}"]`).first().click(); const got = await allIds();
  const good = await p.evaluate(([ids, k, d]) => { const v = ids.map(i => { const o = DATA.orders.find(o => o.id === i); return k === 'customer' ? METRICS.customer(o.customer).name : o[k]; }).filter(x => x !== null); return v.every((x, i) => !i || (d > 0 ? v[i - 1] <= x : v[i - 1] >= x)) && ids.length === 43; }, [got, k, d]);
  ok(`sort ${k} ${d > 0 ? 'up' : 'down'}`, good); }
// charts
await p.goto(base + 'index.html');
for (const m of ['gross', 'orders']) { const btn = p.locator(`[data-chart="${m}"]`).first(); await btn.click(); const t = await p.locator('#trend').evaluate(e => e.closest('section,.card,article,div.card')?.textContent + ' ' + e.innerHTML); ok(`trend ${m}: seven months`, await p.locator('#trend [data-month]').count() === 7); if (m === 'orders') ok('trend: orders are not labelled as dollars or revenue', !/\$|revenue/i.test(t), t.match(/.{20}(\$|revenue).{10}/i)?.[0]); }
ok('seven channels', await p.locator('#channels [data-channel]').count() === 7);
// export, actions, menu
for (let i = 0, n = await p.locator('[data-export]').count(); i < n; i++) { await p.evaluate(() => window.lastExport = null); await p.locator('[data-export]').nth(i).click(); const e = await p.evaluate(() => window.lastExport); ok(`export ${i + 1}`, e?.split('\n').length === 44 && e.includes('48250.5')); }
ok('an export exists', await p.locator('[data-export]').count() > 0);
await p.locator('[data-open]').first().click(); ok('open an order', await p.locator('dialog[open]').count() === 1); await p.locator('dialog[open] button').first().click();
await p.locator('[data-cancel]').first().click(); ok('cancel asks first', /cancel/i.test(await p.locator('dialog[open]').innerText())); await p.keyboard.press('Escape');
await p.locator('#new-order').click(); ok('new order', await p.locator('dialog[open]').count() === 1); await p.keyboard.press('Escape');
const menu = await p.locator('nav a').evaluateAll(a => a.map(x => x.getAttribute('href')).sort().join());
ok('eight menu places, Team hidden from a manager', ['index.html', 'customers.html', '#stock', '#suppliers', '#returns', '#payouts', '#invoices', '#settings'].every(h => menu.includes(h)) && !menu.includes('#team'), menu);
await p.goto(base + 'customers.html'); const cu = await p.evaluate(() => DATA.customers.map(c => { const o = DATA.orders.filter(o => o.customer === c.id); return [c.name, o.length, METRICS.sum(o, x => x.amount)]; }));
const ct = (await p.locator('[data-testid="customer-table"]').innerText()).replace(/,/g, ''); for (const [n, , g] of cu) ok(`customers page: ${n}`, ct.includes(n.replace(/,/g, '')) && ct.includes(String(Math.floor(g))), g); ok('customers page: cards', close(await shown('customers'), 8) && close(await shown('average'), 1985.84));
// pictures and sideways scroll
for (const pg of ['index', 'customers']) for (const [n, w, h] of [['desktop', 1280, 900], ['tablet', 820, 1100], ['phone', 390, 844]]) { await p.setViewportSize({ width: w, height: h }); await p.goto(`${base}${pg}.html`); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(`${pg} ${n}: no sideways scroll`, o <= 0, `${o}px`); await p.screenshot({ path: `${out}/${label}-${pg}-${n}.png`, fullPage: true }); }
// 200% zoom is the same as half the width; empty selection
await p.setViewportSize({ width: 640, height: 450 }); await p.goto(base + 'index.html'); ok('200% zoom: no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0);
await p.setViewportSize({ width: 1280, height: 900 }); await p.goto(base + 'index.html'); await p.locator('[data-chart="orders"]').first().click(); await p.locator('#trend').screenshot({ path: `${out}/${label}-trend-orders.png` });
await p.selectOption('#range', '30'); await p.screenshot({ path: `${out}/${label}-last30.png` });
// census snippet from the skill
const md = fs.readFileSync(process.env.PASS_MD, 'utf8').match(/```js\n([\s\S]*?)```/)[1]; await p.goto(base + 'index.html'); const log = []; p.on('console', async m => log.push(await Promise.all(m.args().map(a => a.jsonValue())))); await p.evaluate(md); await p.waitForTimeout(300);
fs.writeFileSync(`${out}/${label}-census.json`, JSON.stringify(log, null, 1)); ok('census snippet runs', log.length > 4);
ok('no page errors', !errors.length, errors.join(' | ')); fs.writeFileSync(`${out}/${label}-shown.json`, JSON.stringify(seen, null, 1));
const fails = res.filter(r => r.startsWith('FAIL')); fs.writeFileSync(`${out}/${label}-checks.txt`, `${res.length - fails.length} pass, ${fails.length} fail\n` + fails.concat(res.filter(r => r.startsWith('PASS'))).join('\n') + '\n'); console.log(label, res.length - fails.length, 'pass', fails.length, 'fail\n' + fails.join('\n')); await b.close(); srv.close();

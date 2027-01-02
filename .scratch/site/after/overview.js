const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const q = new URLSearchParams(location.search);
const state = { region: q.get('region') || 'all', range: q.get('range') || 'all', metric: 'gross', search: '', status: 'all', placed: 'all', sort: 'date', dir: -1, page: 0 };
const PER_PAGE = 10;
$('#side').outerHTML = UI.sidebar();
$('#region').value = state.region; $('#range').value = state.range;

const page = () => METRICS.filter(state);
const rows = () => {
  const term = state.search.trim().toLowerCase();
  const recent = state.placed === 'all' ? null : new Set(METRICS.filter({ range: state.placed }).map(o => o.id));
  const out = page().filter(o => (state.status === 'all' || o.status === state.status) && (!recent || recent.has(o.id)) &&
    (!term || (o.id + ' ' + METRICS.customer(o.customer).name).toLowerCase().includes(term)));
  const key = o => state.sort === 'customer' ? METRICS.customer(o.customer).name : o[state.sort];
  return out.sort((a, b) => {
    const x = key(a), y = key(b);
    if (x === null || y === null) return (x === null) - (y === null); // unknown margins last, both ways
    return (x < y ? -1 : x > y ? 1 : 0) * state.dir || (a.id < b.id ? -1 : 1);
  });
};

function cards() {
  const s = METRICS.summary(page()), p = METRICS.previous(state);
  // goodUp: is a rise good news?
  const trend = (k, goodUp) => {
    if (!p || !p[k] || s[k] === null) return null;
    const d = (s[k] - p[k]) / p[k];
    return { cls: (d >= 0) === goodUp ? 'good' : 'bad', text: (d >= 0 ? '▲ ' : '▼ ') + Math.abs(d * 100).toFixed(1) + '%', than: `vs previous ${state.range} days` };
  };
  const pct = n => n === null ? '–' : (n * 100).toFixed(2) + '%';
  $('#cards').innerHTML = [
    { id: 'gross', label: 'Gross sales', value: UI.money(s.gross), trend: trend('gross', true) },
    { id: 'net', label: 'Net sales', value: UI.money(s.net), trend: trend('net', true) },
    { id: 'refundRate', label: 'Refund rate', value: pct(s.refundRate), trend: trend('refundRate', false) },
    { id: 'orders', label: 'Orders', value: s.orders, trend: trend('orders', true) },
    { id: 'fax', label: 'Fax orders', value: s.fax },
  ].map(UI.metricCard).join('');
}

// Round steps from zero to just above the largest bar.
function axis(max, whole) {
  if (!max) return [0];
  const raw = max / 3, pow = 10 ** Math.floor(Math.log10(raw)), step = Math.max([1, 2, 5, 10].find(n => n * pow >= raw) * pow, whole ? 1 : 0);
  return Array.from({ length: Math.ceil(max / step - 1e-9) + 1 }, (_, i) => i * step);
}

function trendChart() {
  const orders = state.metric === 'orders', pts = METRICS.byMonth(page(), state.metric), title = (orders ? 'Orders' : 'Gross sales') + ' by month';
  const show = v => orders ? v + (v === 1 ? ' order' : ' orders') : UI.money(v), tick = v => orders ? String(v) : '$' + v.toLocaleString('en-US');
  // The days the page covers, to tell a part month from a full one and a missing month from one outside the range.
  const day = t => new Date(t).toISOString().slice(0, 10), from = state.range === 'all' ? pts[0].month + '-01' : day(Date.parse(DATA.today) - state.range * 864e5);
  const info = pts.map(p => {
    const first = p.month + '-01', last = day(Date.UTC(...p.month.split('-').map(Number), 0)), name = UI.date(first, { month: 'short', year: 'numeric' });
    const outside = last < from, part = first < from || last > DATA.today;
    return { ...p, name, outside, part, text: outside ? `${name}: outside the date range` : p.value === null ? `${name}: no data` : `${show(p.value)}, ${name}${part ? ' (part month)' : ''}` };
  });
  const ticks = axis(Math.max(...pts.map(p => p.value || 0)), orders), top = ticks.at(-1) || 1;
  const W = Math.max($('#trend').clientWidth, 240), H = 220, left = tick(ticks.at(-1)).length * 7 + 10, band = (W - left) / pts.length, bar = Math.min(48, band * 0.62), base = H - 24;
  const y = v => base - (v / top) * (base - 10), mid = i => left + band * (i + 0.5);
  $('#trend').innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="${title}. ${info.map(p => p.text).join('; ')}" data-testid="trend">
    ${ticks.map(t => `<line class="grid" x1="${left}" x2="${W}" y1="${y(t)}" y2="${y(t)}"/><text x="${left - 8}" y="${y(t) + 4}" text-anchor="end">${tick(t)}</text>`).join('')}
    ${info.map((p, i) => `<g data-month="${p.month}"><title>${p.text}</title>${p.value === null || p.outside ? '' : `<rect class="bar${p.part ? ' part' : ''}" x="${mid(i) - bar / 2}" y="${y(p.value)}" width="${bar}" height="${base - y(p.value)}"/>`}
    ${p.value === null && !p.outside ? `<text x="${mid(i)}" y="${base - 8}" text-anchor="middle">No data</text>` : ''}<text x="${mid(i)}" y="${H - 6}" text-anchor="middle">${p.name.slice(0, 3)}</text><rect x="${mid(i) - band / 2}" y="0" width="${band}" height="${H}" fill="transparent"/></g>`).join('')}</svg>`;
  $('#trend-title').textContent = title;
  $('#trend-note').textContent = `${UI.date(from)} to ${UI.date(DATA.today)}.${info.some(p => p.part && !p.outside) ? ' Lighter bars are part months.' : ''}`;
  $$('[data-chart]').forEach(b => b.setAttribute('aria-pressed', b.dataset.chart === state.metric));
}

function channelChart() {
  const cs = METRICS.byChannel(page()).sort((a, b) => b.value - a.value), max = Math.max(...cs.map(c => c.value)) || 1;
  $('#channels').innerHTML = `<ul class="channels">${cs.map(c => `<li data-channel="${c.channel}"><span>${c.channel}</span><span><i style="width:${c.value / max * 100}%"></i></span><b>${UI.money(c.value)}</b></li>`).join('')}</ul>`;
}

const COLS = [['id', 'Order'], ['customer', 'Customer'], ['channel', 'Channel'], ['date', 'Date'], ['status', 'Status'], ['amount', 'Amount', 'num'], ['refund', 'Refund', 'num'], ['margin', 'Margin', 'num']];
function heading([k, t, num]) {
  const on = state.sort === k, arrow = `<span class="arrow" aria-hidden="true">${on ? (state.dir > 0 ? '↑' : '↓') : ''}</span>`;
  return `<th class="${num || ''}"${on ? ` aria-sort="${state.dir > 0 ? 'ascending' : 'descending'}"` : ''}><button data-sort="${k}">${num ? arrow + t : t + arrow}</button></th>`;
}
function table() {
  const all = rows(), pages = Math.max(1, Math.ceil(all.length / PER_PAGE)), canCancel = DATA.user.role !== 'viewer';
  state.page = Math.min(state.page, pages - 1);
  const own = all.slice(state.page * PER_PAGE, (state.page + 1) * PER_PAGE);
  // The order number is the real button; a click anywhere else on the row does the same.
  $('#table').innerHTML = all.length ? `<div class="table-wrap"><table data-testid="orders"><thead><tr>${COLS.map(heading).join('')}${canCancel ? '<th aria-label="Actions"></th>' : ''}</tr></thead>
    <tbody>${own.map(o => `<tr data-id="${o.id}"><td><button class="row-link" data-open="${o.id}" aria-label="View ${o.id}">${o.id}</button></td><td class="name">${METRICS.customer(o.customer).name}</td><td class="nowrap">${o.channel}</td><td class="nowrap">${UI.date(o.date)}</td><td class="nowrap">${UI.status(o.status)}</td>
    <td class="num">${UI.money(o.amount)}</td><td class="num">${o.refund ? `(${UI.money(o.refund)})` : UI.money(0)}</td><td class="num">${o.margin === null ? '–' : (o.margin * 100).toFixed(1) + '%'}</td>
    ${canCancel ? `<td class="num"><button class="text-btn" data-cancel="${o.id}" aria-label="Cancel ${o.id}">Cancel</button></td>` : ''}</tr>`).join('')}</tbody></table></div>
    <div class="pager"><button class="btn quiet" data-page="-1" ${state.page ? '' : 'disabled'}>Previous</button><span>Page ${state.page + 1} of ${pages} (${all.length} orders)</span><button class="btn quiet" data-page="1" ${state.page < pages - 1 ? '' : 'disabled'}>Next</button></div>`
    : '<p>No orders match these filters. <button class="btn quiet" data-clear>Clear filters</button></p>';
}

function csv() {
  const text = [COLS.map(c => c[0]).join(','), ...rows().map(o => COLS.map(([k]) => o[k] ?? '').join(','))].join('\n');
  window.lastExport = text; // read by the tests
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = 'orders.csv'; a.click();
}
function render() {
  cards(); trendChart(); channelChart(); table();
  const u = new URLSearchParams(); for (const k of ['region', 'range']) if (state[k] !== 'all') u.set(k, state[k]);
  history.replaceState(null, '', u.size ? '?' + u : location.pathname);
}
for (const k of ['region', 'range', 'status', 'placed']) $('#' + k).addEventListener('change', e => { state[k] = e.target.value; state.page = 0; render(); });
$('#search').addEventListener('input', e => { state.search = e.target.value; state.page = 0; table(); });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-chart],[data-sort],[data-page],[data-open],[data-cancel],[data-clear],[data-export],#new-order,tr[data-id]'); if (!t) return;
  const d = t.dataset, open = d.open || d.id;
  if (d.chart) { state.metric = d.chart; trendChart(); }
  if (d.sort) { state.dir = state.sort === d.sort ? -state.dir : 1; state.sort = d.sort; table(); }
  if (d.page) { state.page += Number(d.page); table(); }
  if (d.clear !== undefined) { Object.assign(state, { search: '', status: 'all', placed: 'all', region: 'all', range: 'all' }); $('#search').value = ''; for (const k of ['status', 'placed', 'region', 'range']) $('#' + k).value = 'all'; render(); }
  if (d.export !== undefined) csv();
  if (open && !(d.id && String(getSelection()))) { const o = DATA.orders.find(x => x.id === open); $('#order').innerHTML = `<h2>${o.id}</h2><p>${METRICS.customer(o.customer).name}, ${UI.money(o.amount)}</p><form method="dialog"><button class="btn quiet">Close</button></form>`; $('#order').showModal(); }
  if (d.cancel) { $('#order').innerHTML = `<h2>Cancel ${d.cancel}?</h2><p>The customer is told by email. This can't be undone.</p><form method="dialog"><button class="btn">Keep order</button> <button class="btn quiet" value="cancel" disabled title="Off in this demo">Cancel order</button></form>`; $('#order').showModal(); }
  if (t.id === 'new-order') { $('#order').innerHTML = '<h2>New order</h2><p>Not part of this demo.</p><form method="dialog"><button class="btn quiet">Close</button></form>'; $('#order').showModal(); }
});
render();
// The chart is drawn to its box, so its labels keep their size on every screen.
let drawn = $('#trend').clientWidth;
new ResizeObserver(() => { if ($('#trend').clientWidth !== drawn) { drawn = $('#trend').clientWidth; trendChart(); } }).observe($('#trend'));

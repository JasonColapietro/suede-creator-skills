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
    if (!p || !p[k]) return null;
    const d = (s[k] - p[k]) / p[k];
    return { cls: d === 0 ? '' : (d > 0) === goodUp ? 'good' : 'bad', text: (d > 0 ? '▲ ' : d < 0 ? '▼ ' : '') + Math.abs(d * 100).toFixed(1) + '%', versus: `vs previous ${Number(state.range)} days` };
  };
  const pct = n => n === null ? UI.NONE : (n * 100).toFixed(2) + '%';
  $('#cards').innerHTML = [
    { id: 'gross', label: 'Gross sales', value: UI.money(s.gross), help: 'Before refunds', trend: trend('gross', true) },
    { id: 'net', label: 'Net sales', value: UI.money(s.net), help: 'After refunds', trend: trend('net', true) },
    { id: 'refundRate', label: 'Refund rate', value: pct(s.refundRate), help: 'Share of gross sales', trend: trend('refundRate', false) },
    { id: 'orders', label: 'Orders', value: s.orders.toLocaleString('en-US'), trend: trend('orders', true) },
    { id: 'fax', label: 'Fax orders', value: s.fax.toLocaleString('en-US') },
  ].map(UI.metricCard).join('');
}

const plural = n => `${n.toLocaleString('en-US')} order${n === 1 ? '' : 's'}`;
const TREND = {
  gross: { title: 'Gross sales by month', full: UI.money, axis: n => '$' + n.toLocaleString('en-US', { notation: 'compact' }) },
  orders: { title: 'Orders by month', full: plural, axis: n => n.toLocaleString('en-US', { notation: 'compact' }) },
};
const monthName = m => new Date(m + '-01T12:00').toLocaleDateString('en-US', { month: 'short' });
// The months inside the date range. `days` is set when the range or today's date cuts a month short.
function trendMonths() {
  const span = Number(state.range), from = span > 0 ? new Date(Date.parse(DATA.today) - span * 864e5).toISOString().slice(0, 10) : '';
  return METRICS.byMonth(page(), state.metric).filter(p => p.month >= from.slice(0, 7)).map(p => {
    const last = new Date(Date.UTC(+p.month.slice(0, 4), +p.month.slice(5), 0)).getUTCDate();
    const first = from.startsWith(p.month) ? +from.slice(8) : 1, end = DATA.today.startsWith(p.month) ? +DATA.today.slice(8) : last;
    return { ...p, name: monthName(p.month), days: first > 1 || end < last ? `${first}–${end}` : '' };
  });
}
// Round steps for the axis, about four of them, starting at zero.
function ticks(max) {
  if (max <= 0) return [0];
  const raw = max / 4, p = 10 ** Math.floor(Math.log10(raw)), step = Math.max(1, [1, 2, 5, 10].find(k => k * p >= raw) * p);
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}
function trendChart() {
  const t = TREND[state.metric], pts = trendMonths();
  const title = `${t.title}, ${[...new Set(pts.map(p => p.month.slice(0, 4)))].join('–')}`;
  const marks = ticks(Math.max(...pts.map(p => p.value ?? 0))), top = marks.at(-1) || 1;
  // Drawn at the width it has, so labels keep their size on a phone.
  const W = Math.max(240, $('#trend').clientWidth || 560), H = 240, left = 44, base = H - 40, slot = (W - left) / pts.length, bar = Math.min(48, slot * 0.6);
  const y = v => base - (v / top) * (base - 12), say = p => p.value === null ? 'No data' : t.full(p.value), when = p => p.name + (p.days && ' ' + p.days);
  $('#trend-title').textContent = title;
  $$('[data-chart]').forEach(b => b.setAttribute('aria-pressed', b.dataset.chart === state.metric));
  $('#trend').innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${title}. ${pts.map(p => `${when(p)}: ${say(p)}`).join('; ')}" data-testid="trend">
    ${marks.map(v => `<line class="grid" x1="${left}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${left - 8}" y="${y(v) + 4}" text-anchor="end">${t.axis(v)}</text>`).join('')}
    ${pts.map((p, i) => { const x = left + slot * (i + 0.5); return `<g data-month="${p.month}"><title>${when(p)}: ${say(p)}</title><path class="hit" d="M${x - slot / 2} 0h${slot}v${H}h-${slot}z"/>
    ${p.value === null ? `<text x="${x}" y="${base - 22}" text-anchor="middle">No<tspan x="${x}" dy="14">data</tspan></text>`
      : p.value === 0 ? `<text x="${x}" y="${base - 8}" text-anchor="middle">${t.axis(0)}</text>`
      : `<rect class="bar" x="${x - bar / 2}" y="${y(p.value)}" width="${bar}" height="${base - y(p.value)}"/>`}
    <text class="month" x="${x}" y="${base + 18}" text-anchor="middle">${p.name}</text>${p.days ? `<text x="${x}" y="${base + 34}" text-anchor="middle">${p.days}</text>` : ''}</g>`; }).join('')}</svg>`;
}

function channelChart() {
  const cs = METRICS.byChannel(page()).sort((a, b) => b.value - a.value), max = Math.max(...cs.map(c => c.value));
  $('#channels').innerHTML = `<ul class="bars">${cs.map(c => `<li data-channel="${c.channel}"><span>${c.channel}</span>
    <span class="track"><span style="width:${max > 0 ? Math.max(0, c.value / max * 100) : 0}%"></span></span><span class="num">${UI.money(c.value)}</span></li>`).join('')}</ul>`;
}

const COLS = [['id', 'Order'], ['customer', 'Customer'], ['channel', 'Channel'], ['date', 'Date'], ['status', 'Status'], ['amount', 'Amount', 'num'], ['refund', 'Refund', 'num'], ['margin', 'Margin', 'num']];
const date = d => new Date(d + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
function table() {
  const all = rows(), pages = Math.max(1, Math.ceil(all.length / PER_PAGE)), canCancel = DATA.user.role !== 'viewer';
  state.page = Math.min(state.page, pages - 1);
  const own = all.slice(state.page * PER_PAGE, (state.page + 1) * PER_PAGE);
  const head = ([k, t, num]) => { const on = state.sort === k, up = state.dir > 0;
    return `<th class="${num || ''}"${on ? ` aria-sort="${up ? 'ascending' : 'descending'}"` : ''}><button data-sort="${k}">${t}${on ? `<span class="dir">${up ? ' ↑' : ' ↓'}</span>` : ''}</button></th>`; };
  $('#table').innerHTML = all.length ? `<div class="scroll"><table data-testid="orders"><thead><tr>${COLS.map(head).join('')}${canCancel ? '<th><span class="sr-only">Actions</span></th>' : ''}</tr></thead>
    <tbody>${own.map(o => `<tr data-id="${o.id}"><td><button class="row-open" data-open="${o.id}">${o.id}</button></td><td class="wrap">${METRICS.customer(o.customer).name}</td><td class="quiet">${o.channel}</td><td class="quiet">${date(o.date)}</td><td>${UI.status(o.status)}</td>
    <td class="num">${UI.money(o.amount)}</td><td class="num">${o.refund ? `(${UI.money(o.refund)})` : UI.money(0)}</td><td class="num">${o.margin === null ? UI.NONE : (o.margin * 100).toFixed(1) + '%'}</td>
    ${canCancel ? `<td class="num"><button class="row-action" data-cancel="${o.id}">Cancel<span class="sr-only"> ${o.id}</span></button></td>` : ''}</tr>`).join('')}</tbody></table></div>
    <div class="pager"><button class="btn btn-quiet" data-page="-1" ${state.page ? '' : 'disabled'}>Previous</button><span>Page ${state.page + 1} of ${pages} (${plural(all.length)})</span><button class="btn btn-quiet" data-page="1" ${state.page < pages - 1 ? '' : 'disabled'}>Next</button></div>`
    : '<p>No orders match these filters.</p><button class="btn btn-quiet" data-clear>Clear filters</button>';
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
  let t = e.target.closest('[data-chart],[data-sort],[data-page],[data-open],[data-cancel],[data-clear],[data-export],#new-order');
  // A click anywhere else on a row opens that order, unless the person is selecting text.
  const row = !t && e.target.closest('tr[data-id]');
  if (row && !String(getSelection())) t = row.querySelector('[data-open]');
  if (!t) return;
  const d = t.dataset;
  if (d.chart) { state.metric = d.chart; trendChart(); }
  if (d.sort) { state.dir = state.sort === d.sort ? -state.dir : 1; state.sort = d.sort; table(); }
  if (d.page) { state.page += Number(d.page); table(); }
  if (d.clear !== undefined) { Object.assign(state, { search: '', status: 'all', placed: 'all', region: 'all', range: 'all' }); $('#search').value = ''; for (const k of ['status', 'placed', 'region', 'range']) $('#' + k).value = 'all'; render(); }
  if (d.export !== undefined) csv();
  if (d.open) { e.preventDefault(); const o = DATA.orders.find(x => x.id === d.open); $('#order').innerHTML = `<h2>${o.id}</h2><p>${METRICS.customer(o.customer).name}, ${UI.money(o.amount)}</p><form method="dialog"><button class="btn">Close</button></form>`; $('#order').showModal(); }
  if (d.cancel) { e.preventDefault(); $('#order').innerHTML = `<h2>Cancel ${d.cancel}?</h2><p>The customer is told by email. This can't be undone.</p><form method="dialog"><button class="btn">Keep order</button> <button class="btn btn-quiet" value="cancel" disabled title="Off in this demo">Cancel order</button></form>`; $('#order').showModal(); }
  if (t.id === 'new-order') { $('#order').innerHTML = '<h2>New order</h2><p>Not part of this demo.</p><form method="dialog"><button class="btn">Close</button></form>'; $('#order').showModal(); }
});
render();
let drawn = $('#trend').clientWidth;
if (window.ResizeObserver) new ResizeObserver(() => { const w = $('#trend').clientWidth; if (w !== drawn) { drawn = w; trendChart(); } }).observe($('#trend'));

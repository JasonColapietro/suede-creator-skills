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
    return { cls: (d >= 0) === goodUp ? 'good' : 'bad', text: (d >= 0 ? '▲ ' : '▼ ') + Math.abs(d * 100).toFixed(1) + '%' };
  };
  const pct = n => n === null ? 'NaN%' : (n * 100).toFixed(2) + '%';
  $('#cards').innerHTML = [
    { id: 'gross', icon: '💰', label: 'Gross sales', value: UI.money(s.gross), help: 'The total amount of sales you have made before refunds.', trend: trend('gross', true), tone: 'a' },
    { id: 'net', icon: '💵', label: 'Net sales', value: UI.money(s.net), help: 'The total amount of sales you have made after refunds.', trend: trend('net', true), tone: 'b' },
    { id: 'refundRate', icon: '↩️', label: 'Refund rate', value: pct(s.refundRate), help: 'The percentage of sales that were refunded.', trend: trend('refundRate', false), tone: 'c' },
    { id: 'orders', icon: '🛒', label: 'Orders', value: s.orders, help: 'The number of orders that you received.', trend: trend('orders', true), tone: 'd' },
    { id: 'fax', icon: '📠', label: 'Fax orders', value: s.fax, help: 'The number of orders that came in by fax.', tone: 'e' },
  ].map(UI.metricCard).join('');
}

function trendChart() {
  const pts = METRICS.byMonth(page(), state.metric), vals = pts.map(p => p.value || 0);
  const max = Math.max(...vals, 1), min = Math.min(...vals) * 0.9, W = 560, H = 220;
  const y = v => H - 24 - ((v - min) / (max - min || 1)) * (H - 50);
  $('#trend').innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Revenue over time" data-testid="trend">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6c5ce7"/><stop offset="1" stop-color="#00a8ff"/></linearGradient></defs>
    ${pts.map((p, i) => `<g data-month="${p.month}"><rect x="${20 + i * 77}" y="${y(p.value || 0)}" width="48" height="${H - 24 - y(p.value || 0)}" rx="10" fill="url(#g)"><title>$${p.value || 0}</title></rect>
    <text x="${44 + i * 77}" y="${H - 6}" text-anchor="middle" font-size="11">${p.month}</text></g>`).join('')}</svg>`;
}

function channelChart() {
  const cs = METRICS.byChannel(page()), total = cs.reduce((t, c) => t + c.value, 0), colors = ['#6c5ce7', '#00a8ff', '#e84393', '#fdcb6e', '#00b894', '#ff7675', '#636e72'];
  let a = -Math.PI / 2;
  const arcs = cs.map((c, i) => {
    const b = a + (total ? c.value / total : 0) * Math.PI * 2, p = (r, t) => `${100 + r * Math.cos(t)} ${100 + r * Math.sin(t)}`;
    const d = `M${p(90, a)}A90 90 0 ${b - a > Math.PI ? 1 : 0} 1 ${p(90, b)}L${p(52, b)}A52 52 0 ${b - a > Math.PI ? 1 : 0} 0 ${p(52, a)}Z`; a = b;
    return `<path d="${d}" fill="${colors[i]}"><title>${c.channel}: $${c.value}</title></path>`;
  });
  $('#channels').innerHTML = `<svg viewBox="0 0 200 200" width="180" role="img" aria-label="Sales by channel">${arcs.join('')}</svg>
    <div class="legend">${cs.map((c, i) => `<span style="border-color:${colors[i]}" data-channel="${c.channel}">${c.channel}</span>`).join('')}</div>`;
}

const COLS = [['id', 'Order'], ['customer', 'Customer'], ['channel', 'Channel'], ['date', 'Date'], ['status', 'Status'], ['amount', 'Amount'], ['refund', 'Refund'], ['margin', 'Margin']];
const date = (d, i) => i % 2 ? new Date(d + 'T12:00').toLocaleDateString('en-US') : d;
function table() {
  const all = rows(), pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
  state.page = Math.min(state.page, pages - 1);
  const own = all.slice(state.page * PER_PAGE, (state.page + 1) * PER_PAGE);
  $('#table').innerHTML = all.length ? `<table data-testid="orders"><thead><tr>${COLS.map(([k, t]) => `<th><button data-sort="${k}">${t}${state.sort === k ? (state.dir > 0 ? ' ↑' : ' ↓') : ''}</button></th>`).join('')}<th></th></tr></thead>
    <tbody>${own.map((o, i) => `<tr data-id="${o.id}"><td>${o.id}</td><td>${METRICS.customer(o.customer).name}</td><td>${o.channel}</td><td>${date(o.date, i)}</td><td>${UI.badge(o.status)}</td>
    <td>${UI.money(o.amount)}</td><td>${o.refund ? '($' + o.refund + ')' : '$0'}</td><td>${o.margin === null ? '0%' : o.margin * 100 + '%'}</td>
    <td><a href="#" data-open="${o.id}">View</a>${DATA.user.role !== 'viewer' ? ` <a href="#" data-cancel="${o.id}">Cancel</a>` : ''}</td></tr>`).join('')}</tbody></table>
    <div class="pager"><button class="btn" data-page="-1" ${state.page ? '' : 'disabled'}>Previous</button><span>Page ${state.page + 1} of ${pages} (${all.length} orders)</span><button class="btn" data-page="1" ${state.page < pages - 1 ? '' : 'disabled'}>Next</button></div>`
    : '<p>No orders match these filters. <button data-clear>Clear filters</button></p>';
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
  const t = e.target.closest('[data-chart],[data-sort],[data-page],[data-open],[data-cancel],[data-clear],[data-export],#new-order'); if (!t) return;
  const d = t.dataset;
  if (d.chart) { state.metric = d.chart; trendChart(); }
  if (d.sort) { state.dir = state.sort === d.sort ? -state.dir : 1; state.sort = d.sort; table(); }
  if (d.page) { state.page += Number(d.page); table(); }
  if (d.clear !== undefined) { Object.assign(state, { search: '', status: 'all', placed: 'all', region: 'all', range: 'all' }); $('#search').value = ''; for (const k of ['status', 'placed', 'region', 'range']) $('#' + k).value = 'all'; render(); }
  if (d.export !== undefined) csv();
  if (d.open) { e.preventDefault(); const o = DATA.orders.find(x => x.id === d.open); $('#order').innerHTML = `<h2>${o.id}</h2><p>${METRICS.customer(o.customer).name}, ${UI.money(o.amount)}</p><form method="dialog"><button class="btn">Close</button></form>`; $('#order').showModal(); }
  if (d.cancel) { e.preventDefault(); $('#order').innerHTML = `<h2>Cancel ${d.cancel}?</h2><p>The customer is told by email. This can't be undone.</p><form method="dialog"><button class="btn">Keep order</button> <button value="cancel" disabled title="Off in this demo">Cancel order</button></form>`; $('#order').showModal(); }
  if (t.id === 'new-order') { $('#order').innerHTML = '<h2>New order</h2><p>Not part of this demo.</p><form method="dialog"><button class="btn">Close</button></form>'; $('#order').showModal(); }
});
render();

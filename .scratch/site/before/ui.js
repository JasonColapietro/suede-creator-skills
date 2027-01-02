// Shared pieces used on every page.
window.UI = (() => {
  const nav = [
    ['index.html', '📊', 'Overview'], ['customers.html', '👥', 'Customers'], ['#stock', '📦', 'Stock'], ['#suppliers', '🚚', 'Suppliers'],
    ['#returns', '↩️', 'Returns'], ['#payouts', '💸', 'Payouts'], ['#invoices', '🧾', 'Invoices'], ['#team', '🧑‍💼', 'Team', 'admin'], ['#settings', '⚙️', 'Settings'],
  ];
  const sidebar = () => `<aside class="side"><div class="brand">Fernhill Supply</div>
    <p class="side-note">Everything you need to run your business, all in one place.</p>
    <nav>${nav.filter(n => !n[3] || n[3] === DATA.user.role).map(([h, i, t]) => `<a href="${h}"><span class="ico">${i}</span>${t}</a>`).join('')}</nav></aside>`;
  const badge = s => `<span class="badge b-${s.toLowerCase().replace(' ', '-')}">${s}</span>`;
  const metricCard = ({ id, icon, label, value, help, trend, tone }) => `<div class="card metric tone-${tone}" data-metric="${id}">
    <div class="tile">${icon}</div><div class="inner"><h3>${label}</h3><div class="value" data-testid="${id}">${value}</div>
    <p class="help">${help}</p>${trend ? `<div class="trend ${trend.cls}">${trend.text}</div>` : ''}</div></div>`;
  const money = n => '$' + n.toLocaleString('en-US');
  return { sidebar, badge, metricCard, money };
})();

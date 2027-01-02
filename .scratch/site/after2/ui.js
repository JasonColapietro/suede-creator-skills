// Shared pieces used on every page.
window.UI = (() => {
  const nav = [
    ['index.html', 'Overview'], ['customers.html', 'Customers'], ['#stock', 'Stock'], ['#suppliers', 'Suppliers'],
    ['#returns', 'Returns'], ['#payouts', 'Payouts'], ['#invoices', 'Invoices'], ['#team', 'Team', 'admin'], ['#settings', 'Settings'],
  ];
  const sidebar = () => {
    const here = location.pathname.split('/').pop() || 'index.html';
    return `<aside class="side"><div class="brand">Fernhill Supply</div>
    <nav aria-label="Main">${nav.filter(n => !n[2] || n[2] === DATA.user.role).map(([h, t]) => `<a href="${h}"${h === here ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav></aside>`;
  };
  // Only a delayed order needs someone to act, so only that one gets a badge.
  const status = s => s === 'Delayed' ? `<span class="badge">${s}</span>` : s;
  const metricCard = ({ id, label, value, help, trend }) => `<div class="card metric" data-metric="${id}">
    <h3>${label}</h3><div class="value" data-testid="${id}">${value}</div>
    ${help ? `<p class="help">${help}</p>` : ''}${trend ? `<div class="trend ${trend.cls}">${trend.text} <span>${trend.versus}</span></div>` : ''}</div>`;
  const NONE = '–'; // not known, as opposed to 0
  const money = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return { sidebar, status, metricCard, money, NONE };
})();

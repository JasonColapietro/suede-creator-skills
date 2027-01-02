// Shared pieces used on every page.
window.UI = (() => {
  const nav = [
    ['index.html', 'Overview'], ['customers.html', 'Customers'], ['#stock', 'Stock'], ['#suppliers', 'Suppliers'],
    ['#returns', 'Returns'], ['#payouts', 'Payouts'], ['#invoices', 'Invoices'], ['#team', 'Team', 'admin'], ['#settings', 'Settings'],
  ];
  const file = p => p.split('/').pop().replace(/\.html$/, '') || 'index';
  const sidebar = () => `<aside class="side"><div class="brand">Fernhill Supply</div>
    <button class="btn quiet menu-toggle" aria-expanded="false" aria-controls="menu">Menu</button>
    <nav id="menu">${nav.filter(n => !n[2] || n[2] === DATA.user.role).map(([h, t]) => `<a href="${h}"${h[0] !== '#' && file(h) === file(location.pathname) ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav></aside>`;
  // On a phone the menu folds behind its button.
  document.addEventListener('click', e => {
    const b = e.target.closest('.menu-toggle');
    if (b) b.setAttribute('aria-expanded', b.parentElement.classList.toggle('open'));
  });
  // A badge marks the exceptions. Every other status is plain text.
  const status = s => ['Delayed', 'Returned'].includes(s) ? `<span class="badge b-${s.toLowerCase()}">${s}</span>` : s;
  const metricCard = ({ id, label, value, help, trend }) => `<div class="card metric" data-metric="${id}">
    <h3>${label}</h3><div class="value" data-testid="${id}">${value}</div>
    ${help ? `<p class="help">${help}</p>` : ''}${trend ? `<div class="help"><span class="trend ${trend.cls}">${trend.text}</span> ${trend.than}</div>` : ''}</div>`;
  const money = n => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const date = (d, opts = { month: 'short', day: 'numeric', year: 'numeric' }) => new Date(d + 'T12:00').toLocaleDateString('en-US', opts);
  return { sidebar, status, metricCard, money, date };
})();

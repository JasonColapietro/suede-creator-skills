// Calculations. Shared by the overview, the customers page and the monthly finance email.
window.METRICS = (() => {
  const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const inRange = (o, range) => range === 'all' || days(o.date, DATA.today) <= Number(range);
  const customer = id => DATA.customers.find(c => c.id === id);
  const filter = ({ region = 'all', range = 'all' } = {}) =>
    DATA.orders.filter(o => (region === 'all' || customer(o.customer).region === region) && inRange(o, range));
  const sum = (xs, f) => Math.round(xs.reduce((t, x) => t + f(x), 0) * 100) / 100;
  const summary = xs => {
    const gross = sum(xs, o => o.amount), refunds = sum(xs, o => o.refund);
    return {
      gross, refunds, net: Math.round((gross - refunds) * 100) / 100, orders: xs.length,
      refundRate: gross ? refunds / gross : null, average: xs.length ? gross / xs.length : null,
      fax: xs.filter(o => o.channel === 'Fax').length,
    };
  };
  // Same length of time just before the selected range. "All time" has nothing to compare with.
  const previous = ({ region, range }) => range === 'all' ? null : summary(DATA.orders.filter(o =>
    (region === 'all' || customer(o.customer).region === region) &&
    days(o.date, DATA.today) > Number(range) && days(o.date, DATA.today) <= 2 * Number(range)));
  const byMonth = (xs, metric) => ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'].map(m => {
    const own = xs.filter(o => o.date.startsWith(m));
    return { month: m, value: m === '2026-09' ? null : metric === 'orders' ? own.length : sum(own, o => o.amount) };
  });
  const byChannel = xs => [...new Set(DATA.orders.map(o => o.channel))].map(c => ({ channel: c, value: sum(xs.filter(o => o.channel === c), o => o.amount) }));
  return { filter, summary, previous, byMonth, byChannel, customer, sum };
})();

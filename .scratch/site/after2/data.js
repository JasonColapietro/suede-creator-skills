// Made-up orders for a made-up shop. Seeded, so every load is the same.
window.DATA = (() => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const customers = [
    ['C-101', 'Alder & Finch', 'North'], ['C-102', 'Bramble Lane Nursery and Garden Supply Cooperative', 'South'],
    ['C-103', 'Corbin Mills', 'East'], ['C-104', 'Dovecote Books', 'West'], ['C-105', 'Elm Row', 'North'],
    ['C-106', 'Foxglove Studio', 'South'], ['C-107', 'Gable & Sons', 'East'], ['C-108', 'Harrow Tea', 'West'],
  ].map(([id, name, region]) => ({ id, name, region }));
  const channels = ['Web', 'Phone', 'Trade desk', 'Marketplace', 'Fax', 'Pop-up', 'Referral'];
  const statuses = ['Delivered', 'Delivered', 'Delivered', 'Delivered', 'In transit', 'In transit', 'Delayed', 'Returned'];
  const months = ['2026-06', '2026-07', '2026-08', '2026-10', '2026-11', '2026-12']; // no September: the old system was down
  const orders = [];
  months.forEach((m, mi) => {
    const count = m === '2026-12' ? 4 : 7 + (mi % 3);
    for (let i = 0; i < count; i++) {
      const c = customers[Math.floor(rnd() * customers.length)];
      const amount = Math.round(rnd() * 180000 + 1500) / 100;
      const status = statuses[Math.floor(rnd() * statuses.length)];
      orders.push({
        id: 'SO-' + (4001 + orders.length), customer: c.id, channel: channels[Math.floor(rnd() * channels.length)],
        date: m + '-' + String(1 + Math.floor(rnd() * (m === '2026-12' ? 9 : 27))).padStart(2, '0'),
        status, amount, refund: status === 'Returned' ? amount : rnd() > 0.85 ? Math.round(amount * 20) / 100 : 0,
        margin: rnd() > 0.9 ? null : Math.round((rnd() * 0.5 - 0.08) * 1000) / 1000,
      });
    }
  });
  orders[5].amount = 48250.5; orders[5].refund = 0;
  return { today: '2026-12-10', customers, orders, user: { name: 'Sam', role: 'manager' } };
})();

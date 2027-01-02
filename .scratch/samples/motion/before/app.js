const $ = (id) => document.getElementById(id);
let isAnimating = false;
$('account').addEventListener('click', () => {
  if (isAnimating) return;
  isAnimating = true;
  const open = $('menu').classList.toggle('open');
  $('account').setAttribute('aria-expanded', open);
  $('menu').addEventListener('transitionend', () => { isAnimating = false; }, { once: true });
});
$('save').addEventListener('click', () => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = 'Saved'; document.body.append(t); setTimeout(() => t.remove(), 2500); });
$('nav').addEventListener('click', () => $('side').classList.toggle('open'));
$('ask').addEventListener('click', () => $('dialog').classList.add('open'));
$('no').addEventListener('click', () => $('dialog').classList.remove('open'));
addEventListener('keydown', (e) => { if (e.key === 'k' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $('palette').classList.toggle('open'); } if (e.key === 'Escape') { $('palette').classList.remove('open'); $('dialog').classList.remove('open'); } });

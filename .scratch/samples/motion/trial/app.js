const $ = (id) => document.getElementById(id);
const setMenu = (open) => {
  if (!open && $('menu').contains(document.activeElement)) $('account').focus();
  $('menu').classList.toggle('open', open);
  $('account').setAttribute('aria-expanded', open);
};
$('account').addEventListener('click', () => setMenu(!$('menu').classList.contains('open')));

// One toast, reused. Saving again restarts its clock instead of stacking a second one.
const toast = document.createElement('div');
toast.className = 'toast';
toast.textContent = 'Saved';
document.body.append(toast);
let toastTimer;
$('save').addEventListener('click', () => { toast.classList.add('open'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('open'), 2500); });

$('nav').addEventListener('click', () => $('side').classList.toggle('open'));
const closeDialog = () => {
  if ($('dialog').contains(document.activeElement)) $('ask').focus();
  $('dialog').classList.remove('open');
};
$('ask').addEventListener('click', () => $('dialog').classList.add('open'));
$('no').addEventListener('click', closeDialog);
addEventListener('keydown', (e) => {
  if (e.key === 'k' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); if (!e.repeat) $('palette').classList.toggle('open'); }
  if (e.key === 'Escape') { $('palette').classList.remove('open'); closeDialog(); setMenu(false); }
});

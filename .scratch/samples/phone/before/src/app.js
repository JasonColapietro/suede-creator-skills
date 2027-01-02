const track = document.getElementById('track');
let startX = 0, offset = 0, moving = false;
track.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX - offset; moving = true; });
track.addEventListener('touchmove', (e) => { e.preventDefault(); if (moving) { offset = e.touches[0].clientX - startX; track.style.transform = `translateX(${offset}px)`; } }, { passive: false });
track.addEventListener('touchend', () => { moving = false; offset = Math.max(-504, Math.min(0, Math.round(offset / 252) * 252)); track.style.transform = `translateX(${offset}px)`; });
document.getElementById('order').addEventListener('submit', (e) => { e.preventDefault(); });

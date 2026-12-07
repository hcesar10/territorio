// Quick toasts (they go away by themselves) and the bottom sheet (modal for questions and details).
import { app, sheetEl, toastsEl } from './dom.js';

export function toast(txt, kind = '') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = txt;
  toastsEl.append(el);
  setTimeout(() => el.classList.add('leaving'), 3200);
  setTimeout(() => el.remove(), 3600);
}
export const clearToasts = () => { toastsEl.innerHTML = ''; };

let returnFocus = null; // button that opened the sheet: focus goes back to it (or to the equivalent one, if the screen redrew)
/** Opens the sheet with the given HTML; onOpen(el) binds the events of its buttons. */
export function openSheet(html, onOpen) {
  const activeEl = document.activeElement;
  if (activeEl && app.contains(activeEl)) { const at = [...activeEl.attributes].find((x) => x.name.startsWith('data-')); returnFocus = at ? `[${at.name}="${CSS.escape(at.value)}"]` : null; }
  sheetEl.innerHTML = `<div class="backdrop" data-close></div><div class="sheet" role="dialog" aria-modal="true"><div class="grabber"></div>${html}</div>`;
  sheetEl.className = 'open';
  sheetEl.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeSheet));
  onOpen?.(sheetEl);
  (sheetEl.querySelector('[autofocus]') || sheetEl.querySelector('button:not([data-close])') || sheetEl.querySelector('.sheet button'))?.focus(); // [autofocus] = the field to type in
}
export function closeSheet() {
  const sel = returnFocus; returnFocus = null;
  if (sel) setTimeout(() => { const at = document.activeElement; if (!sheetEl.className && (!at || at === document.body || sheetEl.contains(at))) app.querySelector(sel)?.focus(); }, 60);
  sheetEl.className = ''; setTimeout(() => { if (!sheetEl.className) sheetEl.innerHTML = ''; }, 220);
}

// ---------- drag down to close (that is what the grabber at the top says)
// Starts on the grabber, or anywhere on the sheet while it is scrolled to the top (dragging up is a normal scroll).
// Released past 30% of the height (or 140 px), or with a quick flick down, it closes; otherwise it slides back.
let drag = null, swallowClick = false;
const sheetBox = () => sheetEl.querySelector('.sheet');
function dragStart(y, fromGrabber, target) {
  const box = sheetBox();
  if (!sheetEl.className || !box) return;
  if (!fromGrabber && (box.scrollTop > 0 || target.closest('input, textarea, select'))) return;
  drag = { startY: y, startT: performance.now(), lastY: y, lastT: performance.now(), speed: 0, active: false, box };
}
function dragMove(y, e) {
  if (!drag) return;
  const dy = y - drag.startY;
  if (!drag.active) {
    if (dy < -4) { drag = null; return; } // going up: a scroll, not a drag
    if (dy < 8) return;
    drag.active = true;
    drag.box.style.transition = 'none';
  }
  if (e.cancelable) e.preventDefault();
  const now = performance.now();
  drag.speed = (y - drag.lastY) / Math.max(1, now - drag.lastT);
  drag.lastY = y; drag.lastT = now;
  drag.box.style.transform = `translateY(${Math.max(0, dy)}px)`;
  const backdrop = sheetEl.querySelector('.backdrop');
  if (backdrop) backdrop.style.opacity = String(Math.max(0, 1 - Math.max(0, dy) / drag.box.offsetHeight));
}
function dragEnd() {
  const d = drag; drag = null;
  if (!d?.active) return;
  const dy = d.lastY - d.startY, average = dy / Math.max(1, performance.now() - d.startT); // px per ms
  const close = dy > Math.min(140, d.box.offsetHeight * 0.3) || d.speed > 0.6 || (dy > 40 && average > 0.5); // far enough, or a flick
  const backdrop = sheetEl.querySelector('.backdrop');
  d.box.style.transition = '';
  if (backdrop) backdrop.style.opacity = '';
  if (close) { d.box.style.transform = 'translateY(100%)'; closeSheet(); } else d.box.style.transform = '';
  swallowClick = true; setTimeout(() => { swallowClick = false; }, 350); // the touch that ended a drag does not press a button
}
sheetEl.addEventListener('touchstart', (e) => dragStart(e.touches[0].clientY, !!e.target.closest('.grabber'), e.target), { passive: true });
sheetEl.addEventListener('touchmove', (e) => dragMove(e.touches[0].clientY, e), { passive: false });
sheetEl.addEventListener('touchend', dragEnd);
sheetEl.addEventListener('touchcancel', dragEnd);
sheetEl.addEventListener('click', (e) => { if (swallowClick) { e.preventDefault(); e.stopPropagation(); } }, true);
// mouse (computer): drag the grabber
sheetEl.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.target.closest('.grabber')) dragStart(e.clientY, true, e.target); });
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') dragMove(e.clientY, e); });
addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') dragEnd(); });

// Tab does not leave the open sheet (it is modal)
sheetEl.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab' || !sheetEl.className) return;
  const fs = [...sheetEl.querySelectorAll('.sheet button:not([disabled]), .sheet input:not([disabled]), .sheet textarea, .sheet select, .sheet a[href]')];
  if (!fs.length) return;
  const i = fs.indexOf(document.activeElement);
  if (e.shiftKey && i <= 0) { e.preventDefault(); fs[fs.length - 1].focus(); } else if (!e.shiftKey && i === fs.length - 1) { e.preventDefault(); fs[0].focus(); }
});
document.addEventListener('focusin', (e) => { if (sheetEl.className && !sheetEl.contains(e.target) && !document.getElementById('zoom')?.contains(e.target)) (sheetEl.querySelector('.sheet button') || sheetEl.querySelector('.sheet'))?.focus(); });
// Esc closes only the top layer: the sheet marks the key as used (defaultPrevented) and the zoomed map
// or the full map under it stay open.
addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheetEl.className) { e.preventDefault(); closeSheet(); } });

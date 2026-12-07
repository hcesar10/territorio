// Page clicks: each module registers its buttons (by data-* attribute) and a single document listener
// dispatches. Screens are HTML redrawn on each change, so binding events on each button would not survive.
// Rules: each selector belongs to one module only (no two owners for the same button), and clicks inside the
// bottom sheet do not come through here (the sheet binds its own events when it opens).
import { sheetEl } from './dom.js';

const clickHandlers = [];
let seesAll = '';
/** fn(el, event) runs when the person taps the nearest element that matches the selector. */
export function onClick(selector, fn) {
  clickHandlers.push([selector, fn]);
  seesAll = clickHandlers.map(([s]) => s).join(',');
}
document.addEventListener('click', (e) => {
  const el = seesAll && e.target.closest(seesAll);
  if (!el || sheetEl.contains(el)) return;
  for (const [s, fn] of clickHandlers) if (el.matches(s)) { fn(el, e); return; }
});

const keyboardSelectors = [];
/** Elements that are not <button> but act as one (role=button in the SVG): Enter and Space tap them. */
export function keyboardClickable(selector) { keyboardSelectors.push(selector); }
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && keyboardSelectors.some((s) => e.target.matches?.(s))) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
});

/** Form submitted (the real submit, which would reload the page, never happens). */
export function onSubmit(selector, fn) {
  document.addEventListener('submit', (e) => { const f = e.target.closest(selector); if (!f) return; e.preventDefault(); fn(f, e); });
}
/** Field changed (checkbox, select). */
export function onChange(selector, fn) {
  document.addEventListener('change', (e) => { const el = e.target.closest(selector); if (el) fn(el, e); });
}

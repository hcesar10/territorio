// Page roots (index.html) and escaping text into HTML.
export const $ = (s, r = document) => r.querySelector(s);
export const app = $('#app'), tabsEl = $('#tabs'), sheetEl = $('#sheet-root'), toastsEl = $('#toasts');
/** Text coming from data (name, street...) becomes safe text inside the HTML. */
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Is a bottom sheet open? */
export const sheetOpen = () => !!sheetEl.className;

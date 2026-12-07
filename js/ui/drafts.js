// What the person is typing survives when the screen redraws (internet dropped/came back, new data arrived)
// and when the app reloads for a new version (features/version.js keeps it in sessionStorage).
import { app } from './dom.js';

const fieldKey = (el) => `${el.form.dataset.key || el.form.dataset.form}:${el.name || el.id}`;
const fields = () => app.querySelectorAll('form[data-form] input, form[data-form] select');

export function saveTyped() {
  const g = { campos: {}, foco: null, botao: null };
  // focused button (month, view, group...): goes back to the equivalent one after the redraw
  const activeEl = document.activeElement;
  if (activeEl && app.contains(activeEl) && activeEl.tagName === 'BUTTON') {
    const at = [...activeEl.attributes].find((x) => x.name.startsWith('data-') && x.name !== 'data-close');
    if (at) g.botao = `button[${at.name}="${CSS.escape(at.value)}"]`;
  }
  fields().forEach((el) => {
    const k = fieldKey(el);
    g.campos[k] = el.type === 'checkbox' ? el.checked : el.value;
    if (el === document.activeElement) g.foco = { k, ini: el.selectionStart, fim: el.selectionEnd };
  });
  return g;
}
export function restoreTyped(g) {
  fields().forEach((el) => {
    const k = fieldKey(el);
    if (!(k in g.campos)) return;
    if (el.type === 'checkbox') el.checked = g.campos[k]; else el.value = g.campos[k];
    if (g.foco?.k === k) { el.focus(); try { el.setSelectionRange(g.foco.ini, g.foco.fim); } catch { /* field without selection */ } }
  });
  if (g.botao && (!document.activeElement || document.activeElement === document.body)) app.querySelector(g.botao)?.focus({ preventScroll: true });
}
/** Does the current screen have any field kept in g? */
export const hasFieldsOf = (g) => [...fields()].some((el) => fieldKey(el) in g.campos);

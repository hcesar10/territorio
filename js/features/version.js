// New app version. When a new version is published (GitHub Pages), the phone downloads it in the background.
// If the app has just opened and the person has not touched it yet, it applies by itself (one quick reload).
// Otherwise the "Versão nova" bar shows with the Atualizar button: one tap and done, no closing and reopening.
// What was typed goes along (draft in sessionStorage) and comes back after the reload. The password never goes.
import { $, app } from '../ui/dom.js';
import { ic } from '../ui/icons.js';
import { saveTyped, restoreTyped, hasFieldsOf } from '../ui/drafts.js';

let newWorker = null, touched = false, askedUpdate = false, draft = null, extras = () => ({});
const DRAFT_KEY = 'territorio.digitado'; // what was in the fields before updating comes back afterwards
const openedAt = Date.now();
['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => { touched = true; }, { once: true, capture: true }));

function applyVersion(manual = true) {
  if (!newWorker) return;
  const b = $('#update-bar button');
  if (b) { b.disabled = true; b.textContent = 'Atualizando…'; }
  askedUpdate = true;
  try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...saveTyped(), entrarNome: $('.login input[name=nome]', app)?.value || '', ...extras(), manual })); } catch { /* no space: go on */ } // the password never goes along
  newWorker.postMessage('atualizar'); // value kept: sw.js listens for it, and pages still on an older version send this same value
  setTimeout(() => location.reload(), 4000); // if the browser does not switch by itself, reload anyway
}
function versionReady(w) {
  newWorker = w;
  if (!touched && Date.now() - openedAt < 10e3) { applyVersion(false); return; } // nobody touched it yet (an open sheet can only be the app's own)
  if ($('#update-bar')) return;
  document.body.insertAdjacentHTML('beforeend', `<div id="update-bar" role="status">${ic('refresh')}<span><b>Versão nova</b>Toque para atualizar.</span><button class="btn" data-update-app>Atualizar</button></div>`);
  $('#update-bar button').addEventListener('click', () => applyVersion(true));
}

/** Registers the service worker and watches for a new version. saveAlso() = what else goes in the draft (e.g. the report month). */
export async function watchVersion(saveAlso) {
  if (saveAlso) extras = saveAlso;
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const hadVersion = !!navigator.serviceWorker.controller; // on the first visit there is no old version: nothing to switch
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if ((!hadVersion && !askedUpdate) || reloading) return; reloading = true; location.reload(); });
  const reg = await navigator.serviceWorker.register('sw.js');
  if (reg.waiting && hadVersion) versionReady(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const w = reg.installing;
    w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) versionReady(w); });
  });
  // looks for a new version on coming back to the app and every 30 minutes while it is open
  const checkUpdate = () => reg.update().catch(() => { /* offline: try later */ });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
  setInterval(checkUpdate, 30 * 60e3);
}

/** On start: the draft left by the update (or null). Read only once. */
export function readDraft() {
  try { draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null'); } catch { draft = null; }
  sessionStorage.removeItem(DRAFT_KEY);
  return draft;
}
/** After each render: if the screen has the draft's fields, restores what was typed (once). */
export function restoreDraft() {
  if (draft && app.querySelector('form[data-form]') && hasFieldsOf(draft)) { restoreTyped(draft); draft = null; }
}
export function discardDraft() { draft = null; }

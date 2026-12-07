// Strong reminder for the territory servant: no group may stay without a territory.
// On opening the app, on logging in, on coming back to the app and every half hour (at most every 3 h), with a phone notification.
import * as S from '../data/store.js';
import { canAssign, groupsWithoutTerritory } from '../data/queries.js';
import { $, esc, sheetOpen } from '../ui/dom.js';
import { ic } from '../ui/icons.js';
import { toast, openSheet, closeSheet } from '../ui/sheet.js';
import { onClick } from '../ui/actions.js';
import { go, render } from '../ui/nav.js';

const REMINDER_KEY = 'territorio.lembrete', INTERVAL = 3 * 3600e3;
let remindOnOpen = true; // on opening the app and on logging in, always (as soon as the registry is loaded)
/** Just logged in: the next reminder shows without waiting the 3 h. */
export function remindAgainOnLogin() { remindOnOpen = true; }
/** Reloaded by the Atualizar button: the alert does not cover what was restored (it comes back with the normal reminder). */
export function skipRemindOnOpen() { remindOnOpen = false; }

export async function remindAdmin(force = false) {
  if (!S.session || !canAssign()) return;
  const groupsWithNone = groupsWithoutTerritory();
  if (!groupsWithNone.length) return;
  if (remindOnOpen) { remindOnOpen = false; force = true; }
  if (!force && Date.now() - (+localStorage.getItem(REMINDER_KEY) || 0) < INTERVAL) return;
  localStorage.setItem(REMINDER_KEY, String(Date.now()));
  const bodyText = `${groupsWithNone.join(', ')} ${groupsWithNone.length === 1 ? 'está' : 'estão'} sem território designado. Nenhum grupo pode pregar sem território.`;
  const shortName = groupsWithNone.length === 1 ? 'Nenhum grupo pode pregar sem território designado.' : bodyText;
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      const op = { body: bodyText, tag: 'sem-territorio', renotify: true, requireInteraction: true, icon: 'icons/icon-192.png', data: { url: './index.html#designar' } };
      if (reg) await reg.showNotification('Grupo sem território!', op); else new Notification('Grupo sem território!', op);
    } catch (e) { console.warn('notificação', e); }
  }
  if (document.visibilityState === 'visible' && !sheetOpen()) {
    openSheet(`<div class="alert-strong big-alert">${ic('alert', 'ic big')}<div><b>${groupsWithNone.length === 1 ? `${esc(groupsWithNone[0])} está sem território!` : 'Grupos sem território!'}</b><span>${esc(shortName)}</span></div></div>
      <button class="btn big" data-go-assign>Designar agora</button><button class="btn light" data-close>Depois</button>`, (f) => {
      $('[data-go-assign]', f).addEventListener('click', () => { closeSheet(); go('designar'); });
    });
  }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') remindAdmin(); });
setInterval(() => remindAdmin(), 30 * 60e3);

// "Avisar também no celular" button of the red banner
onClick('[data-enable-alerts]', () => {
  Notification.requestPermission().then((p) => { if (p === 'granted') { toast('Avisos ligados neste celular.', 'ok'); localStorage.removeItem(REMINDER_KEY); remindAdmin(true); } render(); });
});

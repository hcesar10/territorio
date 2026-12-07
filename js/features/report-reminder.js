// Report reminder: from day 1 to 5 (CLOSE_DAY), whoever has not sent last month's sees the banner on every screen
// (and one phone notification a day, on opening, if allowed). No push with the app closed (the user's decision).
import * as S from '../data/store.js';
import { today } from '../data/queries.js';
import { reportWindow, CLOSE_DAY } from '../rules/report.js';
import { sheetOpen } from '../ui/dom.js';
import { ic } from '../ui/icons.js';
import { MONTHS, monthName } from '../ui/format.js';
import { nav, render } from '../ui/nav.js';

let reportReminder = { month: null, sent: null };
const REPORT_REMINDER_KEY = 'territorio.lembreteRel';

export function reportBanner() {
  const win = reportWindow(today()), d = today();
  if (nav.route === 'relatorio' || !win.open || d.getDate() > CLOSE_DAY || reportReminder.month !== win.month || reportReminder.sent !== false) return '';
  const missing = win.until.getDate() - d.getDate();
  return `<button class="banner-report" data-go="relatorio">${ic('report')}<span><b>Mande seu relatório de ${monthName(win.month)}</b>${missing ? `Até o dia ${CLOSE_DAY} · ${missing === 1 ? 'falta 1 dia' : `faltam ${missing} dias`}` : 'Hoje é o último dia'}</span>${ic('forward')}</button>`;
}
/** Just sent this month's report: the banner goes away. */
export function reportSent(month) { if (reportReminder.month === month) reportReminder.sent = true; }
/** On logout: the reminder of whoever left does not pass to the next person. */
export function resetReportReminder() { reportReminder = { month: null, sent: null }; }

export async function checkReport() {
  const win = reportWindow(today());
  if (!S.session || !win.open || today().getDate() > CLOSE_DAY) return;
  try {
    const r = await S.myReport(win.month);
    const before = reportReminder.sent;
    reportReminder = { month: win.month, sent: !!r }; // myReport also finds what was kept on the phone while offline
    if (reportReminder.sent !== before && !sheetOpen() && nav.route !== 'relatorio') render();
    const day = today().toDateString();
    if (!reportReminder.sent && 'Notification' in window && Notification.permission === 'granted' && localStorage.getItem(REPORT_REMINDER_KEY) !== day) {
      localStorage.setItem(REPORT_REMINDER_KEY, day);
      const reg = await navigator.serviceWorker?.getRegistration();
      const op = { body: `Mande até o dia ${CLOSE_DAY} de ${MONTHS[win.until.getMonth()]}.`, tag: 'relatorio', icon: 'icons/icon-192.png', data: { url: './index.html#relatorio' } };
      if (reg) await reg.showNotification(`Relatório de ${monthName(win.month)}`, op); else new Notification(`Relatório de ${monthName(win.month)}`, op);
    }
  } catch (e) { console.warn('lembrete do relatório', e); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkReport(); });

// Território — app entry (index.html loads only this file). Wires the pieces and starts the app.
// Where everything is:
//   data/     store (Firebase or demo), territories from the PDF (generated), questions about the current state
//   rules/    pure rules, no screen and no database (tested in ../../tests)
//   ui/       interface pieces: router, bottom sheet, clicks, header, icons, texts
//   screens/  one screen (or a big part of a screen) per file
//   features/ what is not a screen: install, new version, reminders, problem reports
import * as S from './data/store.js';
import { app, sheetOpen } from './ui/dom.js';
import { toast, openSheet, closeSheet } from './ui/sheet.js';
import { onClick } from './ui/actions.js';
import { nav, go, render } from './ui/nav.js';
import './ui/router.js';
import { showLogin } from './screens/login.js';
import { resetReport, chosenMonth, useMonth } from './screens/report.js';
import './screens/full-map.js';
import { remindAdmin, skipRemindOnOpen } from './features/admin-reminder.js';
import { checkReport } from './features/report-reminder.js';
import { watchVersion, readDraft, discardDraft } from './features/version.js';

/** Back to the login screen leaving nothing of whoever left (report, reminder, route). */
function backToLogin() { resetReport(); nav.route = ''; showLogin(); }

onClick('[data-logout]', () => {
  openSheet(`<h2>Sair do app?</h2><p class="muted">Para entrar de novo vai precisar do nome e da senha.</p>
      <button class="btn big danger" data-confirm>Sair</button><button class="btn light" data-close>Cancelar</button>`, (f) => {
    f.querySelector('[data-confirm]').addEventListener('click', async () => { closeSheet(); await S.logout(); backToLogin(); });
  });
});

// new data from the database (or the demo): redraw, unless a sheet is open on top
S.onDataChange((o) => {
  if (o === 'saiu') { toast('Sua sessão acabou. Entre de novo.'); return backToLogin(); }
  if (o === 'recusado') { toast('O servidor recusou uma marcação. Entre de novo e tente outra vez.', 'error'); return; }
  if (S.session && !sheetOpen()) render();
  if (o === 'cadastro') remindAdmin();
});
addEventListener('online', () => S.session && render());
addEventListener('offline', () => S.session && render());

// ---------- start
(async () => {
  try { await S.start(); } catch (e) { console.error(e); app.innerHTML = '<main class="screen"><div class="empty"><b>Não deu para abrir.</b><span class="muted">Confira a internet e abra de novo.</span></div></main>'; return; }
  nav.route = location.hash.slice(1) || 'lista';
  const draft = readDraft();
  if (draft?.relMes) useMonth(draft.relMes); // back to the month that was chosen in the Relatório tab
  const cameFromUpdate = !!draft?.manual; // only a tap on Atualizar: the automatic update on opening keeps the territory servant's "on opening" alert
  if (cameFromUpdate) skipRemindOnOpen();
  if (S.session) { go(nav.route, true); if (!cameFromUpdate) remindAdmin(); checkReport(); } else { showLogin('', draft?.entrarNome ? { nome: draft.entrarNome } : null); discardDraft(); }
})();

watchVersion(() => ({ relMes: chosenMonth() })).catch((e) => console.warn('service worker', e));

// "Avisar problema": a button always at hand in the top bar. The person writes what happened; the app attaches the
// screen, app version, screen size and browser. Only the admin master reads the reports (Painel tab).
import * as S from '../data/store.js';
import { esc } from '../ui/dom.js';
import { ic } from '../ui/icons.js';
import { toast, openSheet, closeSheet } from '../ui/sheet.js';
import { onClick } from '../ui/actions.js';
import { nav } from '../ui/nav.js';

export const reportButton = () => `<button class="problem-btn" data-report aria-label="Avisar um problema no app">${ic('message')}<span>Problema?</span></button>`;

/** App version, read from the service worker file (works offline: it comes from the cache). */
const appVersion = () => fetch('sw.js').then((r) => r.text()).then((t) => t.match(/territorio2-(\w+)/)?.[1] || '').catch(() => '');

function openReport() {
  openSheet(`<h2>Avisar um problema</h2>
    <p class="muted small">Conte o que aconteceu ou o que não funcionou. O aviso vai para o responsável pelo app, junto com a tela em que você está.</p>
    <form class="form" data-report-form novalidate>
      <label for="problem-text">O que aconteceu?</label>
      <textarea id="problem-text" name="texto" autofocus rows="5" maxlength="2000" placeholder="Ex.: toquei em Enviar relatório e não aconteceu nada"></textarea>
      <p class="error" data-report-error aria-live="polite"></p>
      <button class="btn big" type="submit">${ic('check')} Enviar aviso</button>
    </form>
    <button class="btn light" data-close>Cancelar</button>`, (f) => {
    const form = f.querySelector('[data-report-form]'), area = form.texto;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = area.value.trim();
      if (text.length < 3) { form.querySelector('[data-report-error]').textContent = 'Escreva o que aconteceu.'; area.focus(); return; }
      const context = { rota: nav.route || 'entrada', versao: await appVersion(), tela: `${innerWidth}x${innerHeight}`, navegador: navigator.userAgent.slice(0, 200) };
      const sent = S.reportProblem(text, context);
      closeSheet();
      toast(navigator.onLine ? 'Aviso enviado. Obrigado!' : 'Aviso guardado no celular: vai quando a internet voltar.', 'ok');
      sent.catch((err) => { console.warn('aviso de problema', err); toast('Não deu para enviar o aviso. Tente de novo.', 'error'); });
    });
  });
}
onClick('[data-report]', () => openReport());

/** Admin master (Painel): the list of reports, unsolved first. */
export function problemsBlock(list) {
  if (!list) return '<section class="card panel"><h2>Problemas avisados</h2><p class="muted">Carregando…</p></section>';
  const open = list.filter((p) => !p.resolvido), solved = list.length - open.length;
  const when = (d) => (d ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
  return `<section class="card panel"><h2>${ic('message')} Problemas avisados ${open.length ? `<span class="badge red">${open.length}</span>` : ''}</h2>
    ${open.length ? `<ul class="problems">${open.map((p) => `<li>
      <p>${esc(p.texto)}</p>
      <small class="muted">${esc(p.nome)}${p.grupo ? ` (${esc(p.grupo)})` : ''} · ${when(p.em)} · tela ${esc(p.rota || '?')} · versão ${esc(p.versao || '?')} · ${esc(p.tela || '')}</small>
      <button class="mini blue" data-resolve="${esc(p.id)}">Resolvido</button></li>`).join('')}</ul>` : '<p class="muted">Nenhum problema em aberto.</p>'}
    ${solved ? `<p class="muted small">${solved === 1 ? '1 já resolvido' : `${solved} já resolvidos`}.</p>` : ''}
  </section>`;
}

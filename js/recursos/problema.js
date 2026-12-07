// "Avisar problema": a button always at hand in the top bar. The person writes what happened; the app attaches the
// screen, app version, screen size and browser. Only the admin master reads the reports (Painel tab).
import * as S from '../dados/store.js';
import { esc } from '../ui/dom.js';
import { ic } from '../ui/icones.js';
import { avisar, folha, fechar } from '../ui/folha.js';
import { aoClicar } from '../ui/acoes.js';
import { nav } from '../ui/nav.js';

export const reportButton = () => `<button class="botao-problema" data-report aria-label="Avisar um problema no app">${ic('mensagem')}<span>Problema?</span></button>`;

/** App version, read from the service worker file (works offline: it comes from the cache). */
const appVersion = () => fetch('sw.js').then((r) => r.text()).then((t) => t.match(/territorio2-(\w+)/)?.[1] || '').catch(() => '');

function openReport() {
  folha(`<h2>Avisar um problema</h2>
    <p class="fraco pequeno">Conte o que aconteceu ou o que não funcionou. O aviso vai para o responsável pelo app, junto com a tela em que você está.</p>
    <form class="form" data-report-form novalidate>
      <label for="problema-texto">O que aconteceu?</label>
      <textarea id="problema-texto" name="texto" autofocus rows="5" maxlength="2000" placeholder="Ex.: toquei em Enviar relatório e não aconteceu nada"></textarea>
      <p class="erro" data-report-erro aria-live="polite"></p>
      <button class="botao grande" type="submit">${ic('check')} Enviar aviso</button>
    </form>
    <button class="botao claro" data-fechar>Cancelar</button>`, (f) => {
    const form = f.querySelector('[data-report-form]'), area = form.texto;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const texto = area.value.trim();
      if (texto.length < 3) { form.querySelector('[data-report-erro]').textContent = 'Escreva o que aconteceu.'; area.focus(); return; }
      const context = { rota: nav.rota || 'entrada', versao: await appVersion(), tela: `${innerWidth}x${innerHeight}`, navegador: navigator.userAgent.slice(0, 200) };
      const sent = S.reportProblem(texto, context);
      fechar();
      avisar(navigator.onLine ? 'Aviso enviado. Obrigado!' : 'Aviso guardado no celular: vai quando a internet voltar.', 'ok');
      sent.catch((err) => { console.warn('aviso de problema', err); avisar('Não deu para enviar o aviso. Tente de novo.', 'erro'); });
    });
  });
}
aoClicar('[data-report]', () => openReport());

/** Admin master (Painel): the list of reports, unsolved first. */
export function problemsBlock(list) {
  if (!list) return '<section class="cartao bloco"><h2>Problemas avisados</h2><p class="fraco">Carregando…</p></section>';
  const open = list.filter((p) => !p.resolvido), solved = list.length - open.length;
  const when = (d) => (d ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
  return `<section class="cartao bloco"><h2>${ic('mensagem')} Problemas avisados ${open.length ? `<span class="selo vermelho">${open.length}</span>` : ''}</h2>
    ${open.length ? `<ul class="problemas">${open.map((p) => `<li>
      <p>${esc(p.texto)}</p>
      <small class="fraco">${esc(p.nome)}${p.grupo ? ` (${esc(p.grupo)})` : ''} · ${when(p.em)} · tela ${esc(p.rota || '?')} · versão ${esc(p.versao || '?')} · ${esc(p.tela || '')}</small>
      <button class="mini azul" data-resolve="${esc(p.id)}">Resolvido</button></li>`).join('')}</ul>` : '<p class="fraco">Nenhum problema em aberto.</p>'}
    ${solved ? `<p class="fraco pequeno">${solved === 1 ? '1 já resolvido' : `${solved} já resolvidos`}.</p>` : ''}
  </section>`;
}

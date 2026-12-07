// Lembrete do relatório: do dia 1 ao 5 (FECHA), quem ainda não mandou o do mês anterior vê a faixa em todas as telas
// (e uma notificação do celular por dia, ao abrir, se deu permissão). Sem push com o app fechado (decisão do usuário).
import * as S from '../dados/store.js';
import { hoje } from '../dados/consultas.js';
import { janelaRelatorio, FECHA } from '../regras/relatorio.js';
import { folhaAberta } from '../ui/dom.js';
import { ic } from '../ui/icones.js';
import { MESES, nomeMes } from '../ui/formato.js';
import { nav, render } from '../ui/nav.js';

let lembreteRel = { mes: null, enviado: null };
const LEMBRETE_REL = 'territorio.lembreteRel';

export function faixaRelatorio() {
  const jan = janelaRelatorio(hoje()), d = hoje();
  if (nav.rota === 'relatorio' || !jan.aberta || d.getDate() > FECHA || lembreteRel.mes !== jan.mes || lembreteRel.enviado !== false) return '';
  const faltam = jan.ate.getDate() - d.getDate();
  return `<button class="faixa-rel" data-ir="relatorio">${ic('relatorio')}<span><b>Mande seu relatório de ${nomeMes(jan.mes)}</b>${faltam ? `Até o dia ${FECHA} · ${faltam === 1 ? 'falta 1 dia' : `faltam ${faltam} dias`}` : 'Hoje é o último dia'}</span>${ic('avancar')}</button>`;
}
/** Acabou de mandar o relatório deste mês: a faixa some. */
export function relatorioMandado(mes) { if (lembreteRel.mes === mes) lembreteRel.enviado = true; }
/** Ao sair: o lembrete de quem saiu não passa para o próximo. */
export function zerarLembreteRelatorio() { lembreteRel = { mes: null, enviado: null }; }

export async function conferirRelatorio() {
  const jan = janelaRelatorio(hoje());
  if (!S.sessao || !jan.aberta || hoje().getDate() > FECHA) return;
  try {
    const r = await S.meuRelatorio(jan.mes);
    const antes = lembreteRel.enviado;
    lembreteRel = { mes: jan.mes, enviado: !!r }; // meuRelatorio também acha o que ficou guardado no celular sem internet
    if (lembreteRel.enviado !== antes && !folhaAberta() && nav.rota !== 'relatorio') render();
    const dia = hoje().toDateString();
    if (!lembreteRel.enviado && 'Notification' in window && Notification.permission === 'granted' && localStorage.getItem(LEMBRETE_REL) !== dia) {
      localStorage.setItem(LEMBRETE_REL, dia);
      const reg = await navigator.serviceWorker?.getRegistration();
      const op = { body: `Mande até o dia ${FECHA} de ${MESES[jan.ate.getMonth()]}.`, tag: 'relatorio', icon: 'icons/icon-192.png', data: { url: './index.html#relatorio' } };
      if (reg) await reg.showNotification(`Relatório de ${nomeMes(jan.mes)}`, op); else new Notification(`Relatório de ${nomeMes(jan.mes)}`, op);
    }
  } catch (e) { console.warn('lembrete do relatório', e); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') conferirRelatorio(); });

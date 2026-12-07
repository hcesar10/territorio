// Como uma face é escrita para quem usa: rua + lado ímpar/par + "entre X e Y" (nunca "quadra 1 / face A").
import { esc } from './dom.js';
import { LADO_NOME } from '../dados/faces.js';
import { ladoDe } from '../dados/consultas.js';
import { FAIXAS } from '../regras/situacao.js';

export const nomeFace = (f) => `${esc(f.rua)} · lado ${LADO_NOME[ladoDe(f)]}`;
export const entreTxt = (f) => (f.entre.length === 2 ? `entre ${esc(f.entre[0])} e ${esc(f.entre[1])}` : f.entre.length ? `esquina com ${esc(f.entre[0])}` : '');
/** Selo da face: ÍMPAR ou PAR, na cor do tempo sem pregar. */
export const selo = (f, cls, grande = '') => `<span class="marca-face ${grande} ${cls}" aria-hidden="true">${ladoDe(f) === 'impar' ? 'ímpar' : 'par'}</span>`;
/** Legenda das cores (com ou sem o azul da noite). */
export const legenda = (comLista = true) => `<div class="legenda">${FAIXAS.map(([k, n, d]) => `<span><i class="${k}"></i><span><b>${n}</b><small>${d}</small></span></span>`).join('')}${comLista ? '<span><i class="aberta"></i><span><b>Para a noite</b><small>face do sol</small></span></span>' : ''}</div>`;

// History (#historico, territory servant only; no tab): the last 40 records. Read on opening.
import * as S from '../data/store.js';
import { territoryById, face, SIDE_NAME } from '../data/faces.js';
import { sideOf, canAssign } from '../data/queries.js';
import { daysSince } from '../rules/dates.js';
import { esc } from '../ui/dom.js';
import { shortDate, agoText, plural } from '../ui/format.js';
import { onClick } from '../ui/actions.js';
import { nav, render } from '../ui/nav.js';
import { pageHeader } from '../ui/header.js';

let historyRecords = null;
function renderHistory() {
  if (historyRecords === null) {
    S.loadRecords().then((r) => { historyRecords = r; if (nav.route === 'historico') render(); }).catch((e) => { console.warn(e); historyRecords = []; if (nav.route === 'historico') render(); });
  }
  const lines = (historyRecords || []).map((r) => {
    const who = `<b>${esc(r.nome)}</b>${r.grupo ? ` <span class="muted">(${esc(r.grupo)})</span>` : ''}`;
    const name = (id) => { const f = face(id); return f ? `${esc(f.rua)} (${SIDE_NAME[sideOf(f)]})` : esc(id); };
    let txt = '';
    if (r.acao === 'saida') txt = `marcou ${plural(r.feitas?.length || 0, 'face feita', 'faces feitas')} no ${esc(territoryById(r.territorio)?.nome || `território ${r.territorio}`)}${r.faces?.length ? ` e ${r.faces.length} para a noite` : ''}`;
    else if (r.acao === 'feita') { const day = r.dia?.toDate ? r.dia.toDate() : r.dia ? new Date(r.dia) : null; txt = `pregou em ${(r.faces || []).map(name).join(', ')}${day && daysSince(day) > 0 ? ` (no dia ${shortDate(day)})` : ''}`; }
    else if (r.acao === 'tirada') txt = `tirou da noite ${(r.faces || []).map(name).join(', ')}`;
    else if (r.acao === 'designado') txt = `designou o ${esc(territoryById(r.territorio)?.nome || `território ${r.territorio}`)}${r.para ? ` ao ${esc(r.para)}` : ''} (histórico zerado)`;
    else if (r.acao === 'noite') txt = `mandou para a noite ${(r.faces || []).map(name).join(', ')}`;
    else if (r.acao === 'desfeito') txt = `desfez o registro${r.de ? ` de ${esc(r.de)}` : ''} em ${(r.faces || []).map(name).join(', ')}`;
    else if (r.acao === 'revogado') txt = `revogou o ${esc(territoryById(r.territorio)?.nome || `território ${r.territorio}`)}${r.de ? ` do ${esc(r.de)}` : ''}`;
    return `<li><div>${who} ${txt}</div><span class="muted small">${r.em ? `${agoText(r.em)} · ${r.em.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ''}</span></li>`;
  }).join('');
  return `<main class="screen">
    ${pageHeader('Histórico')}
    ${historyRecords === null ? '<p class="muted center">Carregando…</p>' : lines ? `<ul class="card history">${lines}</ul>` : '<p class="muted center">Nada registrado ainda.</p>'}
    ${historyRecords ? '<button class="btn light" data-reload>Atualizar</button>' : ''}
  </main>`;
}

onClick('[data-reload]', () => { historyRecords = null; render(); });

export const page = { name: 'historico', canOpen: canAssign, render: renderHistory, onEnter: () => { historyRecords = null; } };

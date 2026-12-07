// Histórico (#historico, só o responsável; sem aba): os últimos 40 registros. Lido ao abrir.
import * as S from '../dados/store.js';
import { territorio, face, LADO_NOME } from '../dados/faces.js';
import { ladoDe, canDesignar } from '../dados/consultas.js';
import { dias } from '../regras/datas.js';
import { esc } from '../ui/dom.js';
import { dataCurta, haQuanto, plural } from '../ui/formato.js';
import { aoClicar } from '../ui/acoes.js';
import { nav, render } from '../ui/nav.js';
import { topo } from '../ui/topo.js';

let historico = null;
function telaHistorico() {
  if (historico === null) {
    S.carregarRegistros().then((r) => { historico = r; if (nav.rota === 'historico') render(); }).catch((e) => { console.warn(e); historico = []; if (nav.rota === 'historico') render(); });
  }
  const linhas = (historico || []).map((r) => {
    const quem = `<b>${esc(r.nome)}</b>${r.grupo ? ` <span class="fraco">(${esc(r.grupo)})</span>` : ''}`;
    const nome = (id) => { const f = face(id); return f ? `${esc(f.rua)} (${LADO_NOME[ladoDe(f)]})` : esc(id); };
    let txt = '';
    if (r.acao === 'saida') txt = `marcou ${plural(r.feitas?.length || 0, 'face feita', 'faces feitas')} no ${esc(territorio(r.territorio)?.nome || `território ${r.territorio}`)}${r.faces?.length ? ` e ${r.faces.length} para a noite` : ''}`;
    else if (r.acao === 'feita') { const dia = r.dia?.toDate ? r.dia.toDate() : r.dia ? new Date(r.dia) : null; txt = `pregou em ${(r.faces || []).map(nome).join(', ')}${dia && dias(dia) > 0 ? ` (no dia ${dataCurta(dia)})` : ''}`; }
    else if (r.acao === 'tirada') txt = `tirou da noite ${(r.faces || []).map(nome).join(', ')}`;
    else if (r.acao === 'designado') txt = `designou o ${esc(territorio(r.territorio)?.nome || `território ${r.territorio}`)}${r.para ? ` ao ${esc(r.para)}` : ''} (histórico zerado)`;
    else if (r.acao === 'noite') txt = `mandou para a noite ${(r.faces || []).map(nome).join(', ')}`;
    else if (r.acao === 'desfeito') txt = `desfez o registro${r.de ? ` de ${esc(r.de)}` : ''} em ${(r.faces || []).map(nome).join(', ')}`;
    else if (r.acao === 'revogado') txt = `revogou o ${esc(territorio(r.territorio)?.nome || `território ${r.territorio}`)}${r.de ? ` do ${esc(r.de)}` : ''}`;
    return `<li><div>${quem} ${txt}</div><span class="fraco pequeno">${r.em ? `${haQuanto(r.em)} · ${r.em.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ''}</span></li>`;
  }).join('');
  return `<main class="tela">
    ${topo('Histórico')}
    ${historico === null ? '<p class="fraco centro">Carregando…</p>' : linhas ? `<ul class="cartao historico">${linhas}</ul>` : '<p class="fraco centro">Nada registrado ainda.</p>'}
    ${historico ? '<button class="botao claro" data-recarregar>Atualizar</button>' : ''}
  </main>`;
}

aoClicar('[data-recarregar]', () => { historico = null; render(); });

export const tela = { nome: 'historico', pode: canDesignar, desenhar: telaHistorico, aoEntrar: () => { historico = null; } };

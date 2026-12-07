// Aba Territórios: em ordem numérica. Comum e chefe veem só os do grupo deles; o responsável vê todos
// (os do grupo dele em cima, destacados, e embaixo "Outros territórios").
// O botão "Ver mapa completo" abre os 18 sobre o mapa real (telas/mapa-completo.js).
import { TERRITORIOS } from '../dados/faces.js';
import { designacao, meuGrupo, resumo, veTodosTerritorios } from '../dados/consultas.js';
import { FAIXAS } from '../regras/situacao.js';
import { esc } from '../ui/dom.js';
import { ic } from '../ui/icones.js';
import { dataCurta } from '../ui/formato.js';
import { legenda } from '../ui/rotulos.js';
import { topo } from '../ui/topo.js';

export function telaTerritorios() {
  const ordem = [...TERRITORIOS].sort((a, b) => Number(a.id) - Number(b.id)); // ordem numérica, sem separar por bairro
  const g = meuGrupo(), todos = veTodosTerritorios();
  const meus = g ? ordem.filter((t) => designacao(t.id)?.grupo === g) : [], outros = todos ? ordem.filter((t) => !meus.includes(t)) : [];
  const cartao = (t, meu) => {
    const r = resumo(t), d = designacao(t.id);
    return `<button class="cartao terr-item ${meu ? 'meu' : g ? 'outro' : ''}" data-ir="mapa/${esc(t.id)}">
        <div class="terr-linha"><h2>${esc(t.nome)}</h2>${meu ? `<span class="selo seu">${ic('check')} Seu grupo</span>` : r.abertas ? `<span class="selo">${r.abertas} para a noite</span>` : ''}</div>
        <div class="barra" aria-label="${FAIXAS.map(([k, n]) => `${r.cont[k]} ${n.toLowerCase()}`).join(', ')}">${FAIXAS.map(([k]) => r.cont[k] ? `<i class="${k}" style="flex:${r.cont[k]}"></i>` : '').join('')}</div>
        <span class="pequeno ${d ? '' : 'livre'}">${d ? `${ic('bandeira')} ${meu ? 'Com o seu grupo' : `Do ${esc(d.grupo)}`} · desde ${dataCurta(d.desde)}` : 'Livre · sem grupo'} <span class="fraco">· ${esc(t.bairro)} · ${r.total} faces${meu && r.abertas ? ` · ${r.abertas} para a noite` : ''}</span></span>
      </button>`;
  };
  return `<main class="tela">
    ${topo('Territórios')}
    <button class="botao grande claro ver-mapa" data-mapa-completo>${ic('mapa')} Ver mapa completo</button>
    ${legenda()}
    ${g ? `<h3 class="sec sec-meu">${ic('bandeira')} Do seu grupo · ${esc(g)}</h3>
      ${meus.length ? meus.map((t) => cartao(t, true)).join('') : '<p class="aviso-terr">O seu grupo está sem território designado agora.</p>'}
      ${todos ? '<h3 class="sec">Outros territórios</h3>' : ''}` : ''}
    ${!g && !todos ? '<p class="aviso-terr">Seu nome não está em nenhum grupo do cadastro. Peça ao responsável pelos territórios para colocar você no seu grupo.</p>' : ''}
    ${!todos ? '<p class="fraco pequeno">As faces mandadas para a noite de outros territórios aparecem na aba Noite.</p>' : ''}
    ${outros.map((t) => cartao(t, false)).join('')}
  </main>`;
}

export const tela = { nome: 'territorios', desenhar: telaTerritorios };

// Aba Noite (ícone de lua): um cartão por território com faces mandadas para a noite;
// primeiro o que tem a face mandada há mais tempo. Tocar abre o território (lá se marca a face).
import * as S from '../dados/store.js';
import { TERRITORIOS } from '../dados/faces.js';
import { aberta, facesVivas } from '../dados/consultas.js';
import { esc } from '../ui/dom.js';
import { ic } from '../ui/icones.js';
import { topo } from '../ui/topo.js';

export function telaLista() {
  const grupos = [];
  for (const t of TERRITORIOS) {
    const fs = facesVivas(t).filter((f) => aberta(f.id));
    if (!fs.length) continue;
    const velha = Math.min(...fs.map((f) => S.faces.get(f.id)?.abertaEm?.getTime() ?? -Infinity));
    grupos.push({ t, n: fs.length, velha });
  }
  grupos.sort((a, b) => a.velha - b.velha);
  const total = grupos.reduce((s, g) => s + g.n, 0);
  return `<main class="tela">
    ${topo('Faces para a noite')}
    <section class="destaque"><b>${total}</b><span>${total === 1 ? 'face do sol esperando a noite' : 'faces do sol esperando a noite'}</span></section>
    ${total ? '<p class="fraco pequeno">Primeiro os territórios com face na noite há mais tempo. Toque para abrir o mapa.</p>' : `<div class="vazio">${ic('check', 'ic grande')}<b>Nenhuma face para a noite.</b><span class="fraco">Quando um chefe de grupo mandar uma face do sol para a noite, ela aparece aqui.</span></div>`}
    ${grupos.map(({ t, n }) => `<button class="cartao terr-item noite-item" data-ir="mapa/${esc(t.id)}">
        <div class="terr-linha"><h2>${esc(t.nome)}</h2>${ic('avancar')}</div>
        <span class="noite-qtd">${ic('lua')} ${n === 1 ? '1 face para fazer à noite' : `${n} faces para fazer à noite`}</span>
      </button>`).join('')}
  </main>`;
}

export const tela = { nome: 'lista', desenhar: telaLista };

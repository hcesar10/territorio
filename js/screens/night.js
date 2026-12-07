// "Noite" tab (moon icon): one card per territory with faces sent to the night;
// first the one with the face sent the longest ago. Tapping opens the territory (the face is marked there).
import * as S from '../data/store.js';
import { TERRITORIES } from '../data/faces.js';
import { atNight, liveFaces } from '../data/queries.js';
import { esc } from '../ui/dom.js';
import { ic } from '../ui/icons.js';
import { pageHeader } from '../ui/header.js';

export function renderNight() {
  const groups = [];
  for (const t of TERRITORIES) {
    const fs = liveFaces(t).filter((f) => atNight(f.id));
    if (!fs.length) continue;
    const oldest = Math.min(...fs.map((f) => S.faces.get(f.id)?.abertaEm?.getTime() ?? -Infinity));
    groups.push({ t, n: fs.length, velha: oldest });
  }
  groups.sort((a, b) => a.velha - b.velha);
  const total = groups.reduce((s, g) => s + g.n, 0);
  return `<main class="screen">
    ${pageHeader('Faces para a noite')}
    <section class="highlight"><b>${total}</b><span>${total === 1 ? 'face do sol esperando a noite' : 'faces do sol esperando a noite'}</span></section>
    ${total ? '<p class="muted small">Primeiro os territórios com face na noite há mais tempo. Toque para abrir o mapa.</p>' : `<div class="empty">${ic('check', 'ic big')}<b>Nenhuma face para a noite.</b><span class="muted">Quando um chefe de grupo mandar uma face do sol para a noite, ela aparece aqui.</span></div>`}
    ${groups.map(({ t, n }) => `<button class="card terr-item night-item" data-go="mapa/${esc(t.id)}">
        <div class="terr-row"><h2>${esc(t.nome)}</h2>${ic('forward')}</div>
        <span class="night-count">${ic('moon')} ${n === 1 ? '1 face para fazer à noite' : `${n} faces para fazer à noite`}</span>
      </button>`).join('')}
  </main>`;
}

export const page = { name: 'lista', render: renderNight };

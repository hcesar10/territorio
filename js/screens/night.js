// "Noite" tab (moon icon), in two parts (11/12): on top the territories designated to the Grupo Noite (whole territories,
// anyone marks their faces); below, the faces sent to the night: one card per territory, first the one with the face
// sent the longest ago. Whoever goes out at night chooses where to go. Tapping opens the territory (faces are marked there).
import * as S from '../data/store.js';
import { TERRITORIES } from '../data/faces.js';
import { atNight, liveFaces, summary, isNightTerritory } from '../data/queries.js';
import { BANDS } from '../rules/status.js';
import { esc } from '../ui/dom.js';
import { ic } from '../ui/icons.js';
import { plural } from '../ui/format.js';
import { pageHeader } from '../ui/header.js';

/** Card of a territory of the Grupo Noite: its colors (like the Territórios tab) and how many faces can be worked (green or gray). */
function nightTerritoryCard(t) {
  const r = summary(t), free = r.counts.workable + r.counts.never; // green (more than 30 days) and gray (no record): both can be worked
  return `<button class="card terr-item night-territory" data-go="mapa/${esc(t.id)}">
      <div class="terr-row"><h2>${esc(t.nome)}</h2>${ic('forward')}</div>
      <div class="bar" aria-label="${BANDS.map(([k, n]) => `${r.counts[k]} ${n.toLowerCase()}`).join(', ')}">${BANDS.map(([k]) => r.counts[k] ? `<i class="${k}" style="flex:${r.counts[k]}"></i>` : '').join('')}</div>
      <span class="small">${free ? `<b class="workable-text">${plural(free, 'face para', 'faces para')} trabalhar</b>` : '<b>Todas as faces foram feitas há pouco</b>'} <span class="muted">· ${esc(t.bairro)} · ${r.total} faces</span></span>
    </button>`;
}

export function renderNight() {
  const nightTerritories = TERRITORIES.filter((t) => isNightTerritory(t.id)).sort((a, b) => Number(a.id) - Number(b.id));
  const groups = [];
  for (const t of TERRITORIES) {
    const fs = liveFaces(t).filter((f) => atNight(f.id));
    if (!fs.length) continue;
    const oldest = Math.min(...fs.map((f) => S.faces.get(f.id)?.abertaEm?.getTime() ?? -Infinity));
    groups.push({ t, n: fs.length, velha: oldest });
  }
  groups.sort((a, b) => a.velha - b.velha);
  const total = groups.reduce((s, g) => s + g.n, 0);
  const territoriesPart = nightTerritories.length ? `<h3 class="sec night-sec">${ic('map')} Territórios da noite</h3>
    <p class="muted small">Território inteiro para trabalhar à noite. Toque para abrir o mapa e marcar as faces.</p>
    ${nightTerritories.map(nightTerritoryCard).join('')}
    <h3 class="sec night-sec">${ic('moon')} Faces deixadas para a noite</h3>` : '';
  return `<main class="screen">
    ${pageHeader(nightTerritories.length ? 'Noite' : 'Faces para a noite')}
    ${nightTerritories.length ? '<p class="night-choice">Escolha onde vai trabalhar hoje à noite: num <b>território da noite</b> ou nas <b>faces deixadas para a noite</b>.</p>' : ''}
    ${territoriesPart}
    <section class="highlight"><b>${total}</b><span>${total === 1 ? 'face do sol esperando a noite' : 'faces do sol esperando a noite'}</span></section>
    ${total ? '<p class="muted small">Primeiro os territórios com face na noite há mais tempo. Toque para abrir o mapa.</p>' : `<div class="empty">${ic('check', 'ic big')}<b>Nenhuma face para a noite.</b><span class="muted">Quando um chefe de grupo mandar uma face do sol para a noite, ela aparece aqui.</span></div>`}
    ${groups.map(({ t, n }) => `<button class="card terr-item night-item" data-go="mapa/${esc(t.id)}">
        <div class="terr-row"><h2>${esc(t.nome)}</h2>${ic('forward')}</div>
        <span class="night-count">${ic('moon')} ${n === 1 ? '1 face para fazer à noite' : `${n} faces para fazer à noite`}</span>
      </button>`).join('')}
  </main>`;
}

export const page = { name: 'lista', render: renderNight };

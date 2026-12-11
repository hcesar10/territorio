// "Territórios" tab: in numeric order. Common users and chefes see only their group's; the territory servant sees all
// (his group's on top, highlighted, and below "Outros territórios").
// The "Ver mapa completo" button opens the 18 on the real map (screens/full-map.js).
import { TERRITORIES } from '../data/faces.js';
import { assignmentOf, myGroup, summary, seesAllTerritories } from '../data/queries.js';
import { BANDS } from '../rules/status.js';
import { esc } from '../ui/dom.js';
import { ic } from '../ui/icons.js';
import { shortDate } from '../ui/format.js';
import { legend } from '../ui/labels.js';
import { pageHeader } from '../ui/header.js';

export function renderTerritories() {
  const sorted = [...TERRITORIES].sort((a, b) => Number(a.id) - Number(b.id)); // numeric order, not split by neighbourhood
  const g = myGroup(), seesAll = seesAllTerritories();
  const myTerritories = g ? sorted.filter((t) => assignmentOf(t.id)?.grupo === g) : [], others = seesAll ? sorted.filter((t) => !myTerritories.includes(t)) : [];
  const card = (t, mine) => {
    const r = summary(t), d = assignmentOf(t.id);
    return `<button class="card terr-item ${mine ? 'mine' : g ? 'other' : ''}" data-go="mapa/${esc(t.id)}">
        <div class="terr-row"><h2>${esc(t.nome)}</h2>${mine ? `<span class="badge yours">${ic('check')} Seu grupo</span>` : r.atNight ? `<span class="badge">${r.atNight} para a noite</span>` : ''}</div>
        <div class="bar" aria-label="${BANDS.map(([k, n]) => `${r.counts[k]} ${n.toLowerCase()}`).join(', ')}">${BANDS.map(([k]) => r.counts[k] ? `<i class="${k}" style="flex:${r.counts[k]}"></i>` : '').join('')}</div>
        <span class="small ${d ? '' : 'unassigned'}">${d ? `${ic('flag')} ${mine ? 'Com o seu grupo' : `Do ${esc(d.grupo)}`} · desde ${shortDate(d.desde)}` : 'Livre · sem grupo'} <span class="muted">· ${esc(t.bairro)} · ${r.total} faces${mine && r.atNight ? ` · ${r.atNight} para a noite` : ''}</span></span>
      </button>`;
  };
  return `<main class="screen">
    ${pageHeader('Territórios')}
    <button class="btn big light see-map" data-full-map>${ic('map')} Ver mapa completo</button>
    ${legend()}
    ${g ? `<h3 class="sec sec-mine">${ic('flag')} Do seu grupo · ${esc(g)}</h3>
      ${myTerritories.length ? myTerritories.map((t) => card(t, true)).join('') : '<p class="territory-note">O seu grupo está sem território designado agora.</p>'}
      ${seesAll ? '<h3 class="sec">Outros territórios</h3>' : ''}` : ''}
    ${!g && !seesAll ? '<p class="territory-note">Seu nome não está em nenhum grupo do cadastro. Peça ao responsável pelos territórios para colocar você no seu grupo.</p>' : ''}
    ${!seesAll ? '<p class="muted small">Os territórios do Grupo Noite e as faces mandadas para a noite de outros territórios aparecem na aba Noite.</p>' : ''}
    ${others.map((t) => card(t, false)).join('')}
  </main>`;
}

export const page = { name: 'territorios', render: renderTerritories };

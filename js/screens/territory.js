// Screen of a territory (#mapa/<id>): the map (or the list by street), the chefe's "Marcar as faces feitas hoje"
// and, right after, the question "Alguma face do sol para mandar para a noite?".
import * as S from '../data/store.js';
import { territoryById, facesOf } from '../data/faces.js';
import { atNight, liveFaces, summary, assignmentOf, canOpen, canMark, canDoChefeActions, sideOf, isNightTerritory } from '../data/queries.js';
import { ageBand } from '../rules/status.js';
import { esc } from '../ui/dom.js';
import { ic } from '../ui/icons.js';
import { plural, whenText } from '../ui/format.js';
import { faceName, betweenText, sideBadge, legend } from '../ui/labels.js';
import { toast } from '../ui/sheet.js';
import { onClick, keyboardClickable } from '../ui/actions.js';
import { nav, render } from '../ui/nav.js';
import { pageHeader, groupsAlert } from '../ui/header.js';
import { reportBanner } from '../features/report-reminder.js';
import { selection, selectionClass } from './selection.js';
import { mapSvg } from './map-svg.js';
import { openFaceSheet } from './face-sheet.js';
import { renderTerritories } from './territories.js';

let view = 'map'; // inside the territory: 'map' (from above, like the PDF) or 'list' (by street)
const viewToggle = () => `<div class="seg" role="tablist" aria-label="Visão">${[['map', 'map', 'Mapa'], ['list', 'list', 'Lista']].map(([v, i, n]) =>
  `<button role="tab" data-view="${v}" aria-selected="${view === v}">${ic(i)}${n}</button>`).join('')}</div>`;
const viewBody = (t) => (view === 'map' ? `<div class="card map-card">${mapSvg(t)}</div><div class="map-buttons"><button class="btn light zoom-btn" data-zoom-open="${esc(t.id)}">${ic('zoom-in')} Ampliar mapa</button>${selection.faces ? '' : `<button class="btn light zoom-btn" data-full-map="${esc(t.id)}">${ic('map')} Ver no mapa completo</button>`}</div>` : faceList(t));

function renderTerritory(id) {
  const t = territoryById(id);
  if (!t || !canOpen(t.id)) return renderTerritories(); // territory of another group without a face at night: stay on the list
  const r = summary(t);
  const backAttr = selection.faces ? 'data-cancel-selection' : 'data-go="territorios"'; // while marking: back = cancel the marking
  const headerHtml = `<div class="back-row"><button class="round" ${backAttr} aria-label="Voltar">${ic('back')}</button>
    <div><h1>${esc(t.nome)}</h1><span class="muted">${esc(t.bairro)} · ${r.total} faces · ${r.atNight} para a noite</span></div></div>`;
  if (selection.faces) {
    const n = selection.faces.size;
    return `<main class="screen mapa-tela selecting">
      ${headerHtml}
      ${selection.mode === 'done'
        ? '<div class="instruction done"><b>Toque nas faces que foram feitas hoje.</b><span>Só elas ganham a data de hoje. As outras ficam como estão.</span></div>'
        : `<div class="instruction">${ic('moon', 'ic big')}<div><b>Alguma face do sol para mandar para a noite?</b><span>Toque nas faces que não deu para fazer por causa do sol. Se não tiver nenhuma, toque em "Nenhuma".</span></div></div>`}
      ${viewToggle()}
      ${viewBody(t)}
    </main>
    <div class="fixed-footer">
      ${selection.mode === 'done'
        ? `<div class="pair"><button class="btn light" data-cancel-selection>Cancelar</button><button class="btn green" data-save-selection ${n ? '' : 'disabled'}>${ic('check')} Salvar · ${plural(n, 'feita', 'feitas')}</button></div>`
        : `<div class="pair"><button class="btn light" data-cancel-selection>Nenhuma</button><button class="btn" data-save-selection ${n ? '' : 'disabled'}>${ic('moon')} Mandar ${n ? `${n} ` : ''}para a noite</button></div>`}
    </div>`;
  }
  return `<main class="screen mapa-tela">
    ${pageHeader('', headerHtml, true)}
    ${viewToggle()}
    ${viewBody(t)}
    ${groupsAlert()}
    ${reportBanner()}
    ${isNightTerritory(t.id) ? `<p class="territory-note night-note">${ic('moon')} <span><b>Território da noite</b> (Grupo Noite): qualquer pessoa pode marcar as faces em que pregou.</span></p>` : ''}
    ${canDoChefeActions(t.id) ? `<button class="btn big green" data-mark-day="${esc(t.id)}">${ic('check')} Marcar as faces feitas hoje</button>` : canMark(t.id) ? '<p class="territory-note">Toque numa face para marcar que pregou nela.</p>' : `<p class="territory-note">${assignmentOf(t.id) ? `Este território é do <b>${esc(assignmentOf(t.id).grupo)}</b>.` : 'Este território não está designado a nenhum grupo.'} Aqui você só marca as faces que estiverem na noite (azul).</p>`}
    ${legend()}
    <p class="muted small center">Toque numa face para ver quando foi pregada pela última vez.</p>
  </main>`;
}
/** Faces of the territory grouped by street (the way one looks for them on the street). */
function faceList(t) {
  const byStreet = new Map();
  for (const f of liveFaces(t)) { if (!byStreet.has(f.rua)) byStreet.set(f.rua, []); byStreet.get(f.rua).push(f); }
  const streets = [...byStreet.entries()].sort((x, y) => x[0].localeCompare(y[0], 'pt-BR'));
  return `<section class="card blocks">${streets.map(([street, fs]) => `<div class="street-group"><h3 class="street-name">${esc(street)}</h3>
    ${fs.sort((x, y) => sideOf(x).localeCompare(sideOf(y)) || betweenText(x).localeCompare(betweenText(y), 'pt-BR')).map((f) => {
      const d = S.faces.get(f.id), marked = selection.faces ? selection.faces.has(f.id) : atNight(f.id);
      const cls = selection.faces ? selectionClass(f.id) : marked ? 'at-night' : ageBand(d);
      const stateText = selection.faces
        ? (selection.fixed.has(f.id) ? (atNight(f.id) ? 'já está na noite' : 'feita hoje') : marked ? (selection.mode === 'done' ? 'feita hoje' : '🌙 vai para a noite') : selection.mode === 'night' ? '☀️ face do sol?' : '')
        : marked ? 'para a noite' : d?.ultima ? whenText(d.ultima) : 'sem registro';
      return `<button class="face-btn${marked ? ' marked' : ''}" data-face="${esc(f.id)}" aria-pressed="${!!marked}">
        ${sideBadge(f, cls)}<span class="face-text"><span>${betweenText(f) || faceName(f)}</span>${stateText ? `<span class="small muted">${stateText}</span>` : ''}</span></button>`;
    }).join('')}</div>`).join('')}</section>`;
}

function saveSelection(tId) {
  const ids = [...selection.faces];
  if (!ids.length) return;
  if (selection.mode === 'done') {
    S.markDone(tId, ids);
    toast(`${plural(ids.length, 'face feita', 'faces feitas')} hoje. Obrigado!`, 'ok');
    if (canDoChefeActions(tId)) {
      // chefe: right after, the sun faces question
      selection.mode = 'night';
      selection.fixed = new Set([...ids, ...facesOf(territoryById(tId)).map((f) => f.id).filter(atNight)]);
      selection.faces = new Set();
      render(); scrollTo(0, 0);
      return;
    }
  } else {
    S.sendToNight(tId, ids);
    toast(`${plural(ids.length, 'face do sol mandada', 'faces do sol mandadas')} para a noite.`, 'ok');
  }
  selection.faces = null;
  render();
}

onClick('[data-view]', (el) => { view = el.dataset.view; render(); });
onClick('[data-mark-day]', () => { selection.faces = new Set(); selection.mode = 'done'; selection.fixed = new Set(); render(); scrollTo(0, 0); });
onClick('[data-save-selection]', () => saveSelection(nav.route.split('/')[1]));
onClick('[data-cancel-selection]', () => { selection.faces = null; render(); });
// tapping a face: while marking the day, toggles it; otherwise opens the face sheet
onClick('[data-face]', (el) => {
  const id = el.dataset.face;
  if (selection.faces) { if (!selection.fixed.has(id)) { selection.faces.has(id) ? selection.faces.delete(id) : selection.faces.add(id); render(); } return; }
  openFaceSheet(id);
});
keyboardClickable('g[data-face]'); // the SVG sides have role=button

export const page = {
  name: 'mapa',
  render: renderTerritory,
  hidesTabs: () => !!selection.faces, // marking the day: no tabs at the bottom (the footer has Cancelar and Salvar)
  onRouteChange: () => { selection.faces = null; },
};

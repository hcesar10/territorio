// "Designar" tab (territory servant): assign a territory to a group (resets its history), revoke
// and "Recolher todos", and the history of each territory (which group had it, from when to when).
// No group may stay without a territory: the red alert stays at the top of every screen. The Grupo Noite (fixed, no people)
// has its own card after the groups: it may stay without territory, and its territories show on the "Noite" tab.
import * as S from '../data/store.js';
import { TERRITORIES, territoryById } from '../data/faces.js';
import { assignmentOf, canAssign, NIGHT_GROUP, isNightGroup } from '../data/queries.js';
import { historyByTerritory } from '../rules/history.js';
import { $, esc, sheetEl } from '../ui/dom.js';
import { ic } from '../ui/icons.js';
import { shortDate, agoText, plural } from '../ui/format.js';
import { toast, openSheet, closeSheet } from '../ui/sheet.js';
import { onClick } from '../ui/actions.js';
import { pageHeader } from '../ui/header.js';

const historyButton = (t) => `<button class="mini gray" data-history="${esc(t.id)}" aria-label="Histórico do ${esc(t.nome)}">Histórico</button>`;

function renderAssign() {
  const assignments = S.registry.designacoes || {};
  const freeTerritories = TERRITORIES.filter((t) => !assignments[t.id]);
  const groups = S.registry.grupos;
  const assignedTerritories = TERRITORIES.filter((t) => assignments[t.id]).length;
  return `<main class="screen">
    ${pageHeader('Designações')}
    ${assignedTerritories ? `<button class="btn light danger-text" data-recall-all>${ic('flag')} Recolher todos os territórios (${assignedTerritories})</button>` : ''}
    ${groups.length ? '' : '<p class="muted">Cadastre os grupos na aba Cadastro primeiro.</p>'}
    ${groups.map((g) => groupCard(g, assignments)).join('')}
    ${groupCard(NIGHT_GROUP, assignments)}
    <section class="card panel"><h2>Territórios livres</h2>
      ${freeTerritories.length ? `<ul class="reg-list">${freeTerritories.map((t) => `<li><span class="reg-name">${esc(t.nome)}<small class="muted">${esc(t.bairro)}</small></span>${historyButton(t)}</li>`).join('')}</ul>` : '<p class="muted">Todos os territórios estão designados.</p>'}
    </section>
  </main>`;
}
function groupCard(g, assignments) {
  const ts = TERRITORIES.filter((t) => assignments[t.id]?.grupo === g), night = isNightGroup(g);
  const badge = ts.length ? `<span class="badge">${plural(ts.length, 'território', 'territórios')}</span>` : night ? '<span class="badge gray">nenhum agora</span>' : '<span class="badge red">SEM TERRITÓRIO</span>';
  return `<section class="card panel ${night ? 'night-group' : ts.length ? '' : 'no-territory'}">
        <div class="terr-row"><h2>${night ? ic('moon') : ''}${esc(g)}</h2>${badge}</div>
        ${night ? '<p class="muted small">Grupo fixo do app, sem pessoas e sem chefe. O território designado a ele aparece na aba Noite, e qualquer pessoa pode marcar as faces.</p>' : ''}
        ${ts.length ? `<ul class="reg-list">${ts.map((t) => `<li><span class="reg-name">${esc(t.nome)}<small class="muted">${esc(t.bairro)} · desde ${shortDate(assignments[t.id].desde)} (${agoText(assignments[t.id].desde)})</small></span>
          ${historyButton(t)}<button class="mini" data-revoke="${esc(t.id)}">Recolher</button></li>`).join('')}</ul>` : ''}
        <button class="btn ${ts.length || night ? 'light' : ''}" data-assign-group="${esc(g)}">${ic('plus')} Designar território</button>
      </section>`;
}
function recallAll() {
  const n = TERRITORIES.filter((t) => S.registry.designacoes?.[t.id]).length;
  openSheet(`<h2>Recolher todos os ${n} territórios?</h2>
    <p class="error">Todos os grupos vão ficar sem território, e nenhum grupo pode pregar assim até receber outro.</p>
    <p class="muted">Os territórios ficam livres. O histórico das faces continua.</p>
    <button class="btn big danger" data-confirm>Recolher todos</button><button class="btn light" data-close>Cancelar</button>`, (f) => {
    $('[data-confirm]', f).addEventListener('click', () => { closeSheet(); S.revokeAll(); toast('Todos os territórios foram recolhidos.', 'ok'); });
  });
}
function pickTerritory(g) {
  const assignments = S.registry.designacoes || {};
  const sorted = [...TERRITORIES].sort((a, b) => (!!assignments[a.id] - !!assignments[b.id]) || a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }));
  openSheet(`<h2>Designar ao ${esc(g)}</h2><p class="muted small">Escolha o território.</p>
    <div class="choices">${sorted.map((t) => `<button class="face-btn" data-pick="${esc(t.id)}"><span class="face-text"><b>${esc(t.nome)}</b><span class="small muted">${esc(t.bairro)} · ${assignments[t.id] ? `com o ${esc(assignments[t.id].grupo)}` : 'livre'}</span></span></button>`).join('')}</div>
    <button class="btn light" data-close>Cancelar</button>`, (el) => {
    el.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => confirmAssign(b.dataset.pick, g)));
  });
}
function confirmAssign(tId, g) {
  const t = territoryById(tId), before = assignmentOf(tId)?.grupo;
  openSheet(`<h2>Designar o ${esc(t.nome)} ao ${esc(g)}?</h2>
    ${before && before !== g ? `<p>Ele sai do <b>${esc(before)}</b>.</p>` : ''}
    ${isNightGroup(g) ? '<p>Ele vai aparecer na aba <b>Noite</b>, para quem sai à noite, e qualquer pessoa pode marcar as faces.</p>' : ''}
    <p class="muted">O histórico do território zera: todas as faces ficam cinza (sem registro) e saem da lista.</p>
    <button class="btn big" data-confirm>Designar</button><button class="btn light" data-close>Cancelar</button>`, (f) => {
    $('[data-confirm]', f).addEventListener('click', () => { closeSheet(); S.assignTo(tId, g); toast(`${t.nome} designado ao ${g}.`, 'ok'); });
  });
}
function confirmRevoke(tId) {
  const t = territoryById(tId), g = assignmentOf(tId)?.grupo;
  const remaining = TERRITORIES.filter((x) => x.id !== tId && assignmentOf(x.id)?.grupo === g).length;
  openSheet(`<h2>Recolher o ${esc(t.nome)} do ${esc(g)}?</h2>
    ${remaining || isNightGroup(g) ? '' : `<p class="error">O ${esc(g)} vai ficar sem nenhum território, e o grupo não pode pregar assim.</p>`}
    <p class="muted">O território fica livre. O histórico das faces continua.</p>
    <button class="btn big danger" data-confirm>Recolher</button><button class="btn light" data-close>Cancelar</button>`, (f) => {
    $('[data-confirm]', f).addEventListener('click', () => { closeSheet(); S.revoke(tId); toast(`${t.nome} agora está livre.`); });
  });
}

/** Sheet with the territory's periods, newest first. Read from the database on every opening (there are few records). */
async function showHistory(tId) {
  const t = territoryById(tId);
  openSheet(`<h2>Histórico do ${esc(t.nome)}</h2><p class="muted" data-hist-loading>Carregando…</p><button class="btn light" data-close>Fechar</button>`);
  let periods = null;
  try { periods = historyByTerritory(await S.assignmentRecords(), S.registry.designacoes || {})[tId] || []; } catch (e) { console.warn('histórico', e); }
  if (!sheetEl.querySelector('[data-hist-loading]')) return; // closed (or another sheet opened) while loading
  const day = (d) => (d ? d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '');
  const periodLine = (p) => {
    const whenText = p.since ? (p.until ? `de ${day(p.since)} até ${day(p.until)}` : `desde ${day(p.since)}`) : `até ${day(p.until)}`;
    const end = p.current ? '<span class="badge">com o grupo agora</span>' : p.end === 'recalled' ? '<span class="muted">recolhido</span>' : p.end === 'passed' ? `<span class="muted">passou para o ${esc(p.to)}</span>` : '';
    return `<li><b>${esc(p.group || 'Grupo sem nome')}</b><span>${whenText}</span>${end}</li>`;
  };
  openSheet(`<h2>Histórico do ${esc(t.nome)}</h2><p class="muted small">${esc(t.bairro)} · com qual grupo ficou e quando foi recolhido</p>
    ${periods === null ? '<p class="error">Não deu para carregar o histórico. Confira a internet e tente de novo.</p>'
      : periods.length ? `<ul class="history-list">${periods.map(periodLine).join('')}</ul>` : '<p class="muted">Este território ainda não foi designado a nenhum grupo.</p>'}
    <button class="btn light" data-close>Fechar</button>`);
}

onClick('[data-history]', (el) => showHistory(el.dataset.history));
onClick('[data-recall-all]', () => recallAll());
onClick('[data-assign-group]', (el) => pickTerritory(el.dataset.assignGroup));
onClick('[data-revoke]', (el) => confirmRevoke(el.dataset.revoke));

export const page = { name: 'designar', canOpen: canAssign, render: renderAssign };

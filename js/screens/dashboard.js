// "Painel" tab (territory servant and admin master): face status, work per week
// (8 weeks, read from `registros` when the tab opens) and territories and groups (stalled = no work for over 30 days).
import * as S from '../data/store.js';
import { TERRITORIES } from '../data/faces.js';
import { atNight, liveFaces, today } from '../data/queries.js';
import { DAY, startOfWeek } from '../rules/dates.js';
import { ageBand } from '../rules/status.js';
import { esc } from '../ui/dom.js';
import { ic } from '../ui/icons.js';
import { shortDate, agoText, plural } from '../ui/format.js';
import { onClick, keyboardClickable } from '../ui/actions.js';
import { nav, render } from '../ui/nav.js';
import { pageHeader } from '../ui/header.js';
import { isMaster, seesDashboard } from '../data/queries.js';
import { problemsBlock } from '../features/problem-report.js';

let dashboardData = null; // { records, updatedAt } — read when the tab opens
let problems = null; // admin master: the problem reports, read when the tab opens
const WEEKS = 8;
/** Bars of a single series (one color), with the value of the highest and the last; tapping a bar shows the week below. */
function barChart(data, color, seriesName) {
  const W = 320, H = 120, base = 100, barWidth = W / data.length, max = Math.max(1, ...data.map((d) => d.v));
  const highlight = new Set([data.length - 1, data.reduce((m, d, i) => (d.v > data[m].v ? i : m), 0)]);
  const bars = data.map((d, i) => {
    const h = Math.round((d.v / max) * 78), x = i * barWidth + barWidth * 0.18, w = barWidth * 0.64;
    const txt = `Semana de ${shortDate(d.s)}: ${plural(d.v, seriesName[0], seriesName[1])}`;
    return `<g class="bar-g" data-bar="${esc(txt)}" tabindex="0" role="button" aria-label="${esc(txt)}">
      <rect class="bar-hit" x="${i * barWidth}" y="0" width="${barWidth}" height="${H}"/>
      ${d.v ? `<path class="bar-v" style="fill:${color}" d="M${x} ${base} V${base - h + 4} q0 -4 4 -4 h${w - 8} q4 0 4 4 V${base} Z"/>` : `<line class="bar-zero" x1="${x}" x2="${x + w}" y1="${base}" y2="${base}"/>`}
      ${highlight.has(i) && d.v ? `<text class="bar-num" x="${x + w / 2}" y="${base - h - 5}">${d.v}</text>` : ''}
      <text class="bar-axis" x="${x + w / 2}" y="${H - 4}">${String(d.s.getDate()).padStart(2, '0')}/${String(d.s.getMonth() + 1).padStart(2, '0')}</text></g>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(seriesName[1])} por semana"><line class="bar-base" x1="0" x2="${W}" y1="${base}" y2="${base}"/>${bars}</svg>
    <p class="bar-caption muted small" aria-live="polite">Toque numa barra para ver a semana.</p>`;
}
function renderDashboard() {
  if (!dashboardData) {
    dashboardData = { records: null };
    if (isMaster()) { problems = null; S.listProblems().then((l) => { problems = l; if (nav.route === 'painel') render(); }).catch((e) => { console.warn('problemas', e); problems = []; if (nav.route === 'painel') render(); }); }
    S.recordsSince(WEEKS * 7).then((r) => { dashboardData = { records: r, updatedAt: new Date() }; if (nav.route === 'painel') render(); })
      .catch((e) => { console.warn('painel', e); dashboardData = { records: [], error: true }; if (nav.route === 'painel') render(); });
  }
  const assignments = S.registry.designacoes || {};
  // situação das faces (as mesmas cores do mapa)
  const counts = { workable: 0, soon: 0, recent: 0, never: 0 }; let nightCount = 0, total = 0;
  for (const t of TERRITORIES) for (const f of liveFaces(t)) { total++; if (atNight(f.id)) nightCount++; else counts[ageBand(S.faces.get(f.id))]++; }
  const statusRows = [['workable', 'Pode trabalhar', counts.workable], ['soon', 'Quase (16 a 30 dias)', counts.soon], ['recent', 'Não trabalhe (até 15 dias)', counts.recent], ['never', 'Sem registro', counts.never], ['at-night', 'Na noite', nightCount]];
  const assignedTerritories = TERRITORIES.filter((t) => assignments[t.id]);
  // trabalho por semana (registros dos últimos 56 dias)
  const regs = dashboardData.records || [];
  const s0 = startOfWeek(today()), weeks = Array.from({ length: WEEKS }, (_, i) => { const s = new Date(s0); s.setDate(s.getDate() - (WEEKS - 1 - i) * 7); return s; });
  const perWeek = (fn) => weeks.map((s, i) => { const end = weeks[i + 1] || new Date(8.64e15); return { s, v: regs.filter((r) => r.em >= s && r.em < end).reduce((n, r) => n + fn(r), 0) }; });
  const doneIn = (r) => (r.acao === 'saida' ? r.feitas?.length || 0 : r.acao === 'feita' ? r.faces?.length || 0 : 0);
  const nightIn = (r) => (r.acao === 'noite' || r.acao === 'saida' ? r.faces?.length || 0 : 0);
  const doneByWeek = perWeek(doneIn), nightByWeek = perWeek(nightIn);
  const thirtyDaysAgo = new Date(today().getTime() - 30 * DAY);
  const done30 = regs.filter((r) => r.em >= thirtyDaysAgo).reduce((n, r) => n + doneIn(r), 0);
  const byGroup = {};
  for (const r of regs) if (r.em >= thirtyDaysAgo && doneIn(r)) byGroup[r.grupo || 'Sem grupo'] = (byGroup[r.grupo || 'Sem grupo'] || 0) + doneIn(r);
  // territórios e grupos
  const territoryRows = assignedTerritories.map((t) => {
    const d = assignments[t.id], fs = liveFaces(t);
    const doneCount = fs.filter((f) => { const x = S.faces.get(f.id)?.ultima; return x && x >= d.desde; }).length;
    const lastWork = Math.max(0, ...fs.map((f) => S.faces.get(f.id)?.ultima?.getTime() || 0));
    const stalled = (lastWork ? today() - lastWork : today() - d.desde) > 30 * DAY;
    return { t, d, feitas: doneCount, n: fs.length, ult: lastWork ? new Date(lastWork) : null, parado: stalled };
  }).sort((a, b) => b.parado - a.parado || (a.ult || 0) - (b.ult || 0));
  const stalledCount = territoryRows.filter((x) => x.parado).length;
  const tile = (n, labelRef, extra = '') => `<div class="tile">${extra}<b>${n}</b><span>${labelRef}</span></div>`;
  return `<main class="screen">
    ${pageHeader('Painel')}
    ${isMaster() ? problemsBlock(problems) : ''}
    <div class="tiles">
      ${tile(total, 'faces no app')}
      ${tile(nightCount, 'na noite')}
      ${tile(`${assignedTerritories.length}/${TERRITORIES.length}`, 'territórios designados')}
      ${tile(dashboardData.records ? done30 : '…', 'faces feitas em 30 dias')}
    </div>
    <section class="card panel"><h2>Situação das faces</h2>
      <div class="bar big" role="img" aria-label="${statusRows.map(([, n, v]) => `${v} ${n.toLowerCase()}`).join(', ')}">${statusRows.map(([k, , v]) => (v ? `<i class="${k}" style="flex:${v}"></i>` : '')).join('')}</div>
      <ul class="status-list">${statusRows.map(([k, n, v]) => `<li><i class="dot ${k}"></i><span>${n}</span><b>${v}</b><span class="muted">${total ? Math.round((100 * v) / total) : 0}%</span></li>`).join('')}</ul>
    </section>
    <section class="card panel"><h2>Faces feitas por semana</h2>
      ${dashboardData.records ? barChart(doneByWeek, '#475569', ['face feita', 'faces feitas']) : '<p class="muted">Carregando…</p>'}
      ${Object.keys(byGroup).length ? `<p class="small">Nos últimos 30 dias: ${Object.entries(byGroup).sort((a, b) => b[1] - a[1]).map(([g, n]) => `<b>${esc(g)}</b> ${n}`).join(' · ')}</p>` : ''}
    </section>
    <section class="card panel"><h2>${ic('moon')} Mandadas para a noite por semana</h2>
      ${dashboardData.records ? barChart(nightByWeek, 'var(--blue)', ['face mandada', 'faces mandadas']) : '<p class="muted">Carregando…</p>'}
    </section>
    <section class="card panel"><h2>Territórios e grupos</h2>
      ${stalledCount ? `<p class="stalled-note">${ic('alert')} ${plural(stalledCount, 'território parado', 'territórios parados')} há mais de 30 dias</p>` : ''}
      ${territoryRows.length ? `<ul class="reg-list">${territoryRows.map((x) => `<li><button class="dash-territory" data-go="mapa/${esc(x.t.id)}">
        <span class="reg-name">${esc(x.t.nome)} <span class="muted">· ${esc(x.d.grupo)}</span>${x.parado ? ' <span class="badge red">parado</span>' : ''}
          <small class="muted">desde ${shortDate(x.d.desde)} (${agoText(x.d.desde)}) · último trabalho: ${x.ult ? agoText(x.ult) : 'nenhum'}</small></span>
        <span class="dash-pct"><b>${x.n ? Math.round((100 * x.feitas) / x.n) : 0}%</b><small class="muted">${x.feitas}/${x.n} feitas</small></span></button></li>`).join('')}</ul>` : '<p class="muted">Nenhum território designado.</p>'}
      ${TERRITORIES.length - assignedTerritories.length ? `<p class="muted small">${plural(TERRITORIES.length - assignedTerritories.length, 'território livre', 'territórios livres')} (veja na aba Designar).</p>` : ''}
    </section>
    ${dashboardData.records ? `<button class="btn light" data-dash-refresh>Atualizar o painel</button><p class="muted small center">Feitas = desde a designação de cada território. Atualizado ${agoText(dashboardData.updatedAt || new Date())}.</p>` : ''}
  </main>`;
}

// tocar numa barra: a semana aparece embaixo do gráfico
onClick('[data-bar]', (g) => { const leg = g.closest('section')?.querySelector('.bar-caption'); if (leg) leg.textContent = g.dataset.bar; g.closest('svg').querySelectorAll('.bar-g').forEach((x) => x.classList.toggle('sel', x === g)); });
onClick('[data-dash-refresh]', () => { dashboardData = null; render(); });
onClick('[data-resolve]', (el) => {
  const p = problems?.find((x) => x.id === el.dataset.resolve);
  if (p) p.resolvido = true;
  render();
  S.resolveProblem(el.dataset.resolve).catch((e) => { console.warn('resolver problema', e); if (p) p.resolvido = false; render(); });
});
keyboardClickable('[data-bar]');

export const page = { name: 'painel', canOpen: seesDashboard, render: renderDashboard, onEnter: () => { dashboardData = null; } };

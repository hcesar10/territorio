// "Relatório" tab: everyone sends their own (from day 25 to day 5, for the window's month); the chefe de grupo,
// the admin master and the territory servant marked as chefe also read their group's ("Do meu grupo" / "Dos grupos").
import * as S from '../data/store.js';
import { seesAllReports, myGroup, seesReports, today } from '../data/queries.js';
import { reportWindow, reportMonths, OPEN_DAY, CLOSE_DAY } from '../rules/report.js';
import { $, app, esc } from '../ui/dom.js';
import { ic } from '../ui/icons.js';
import { shortDate, plural, MONTHS, monthName, monthTitle, dayMonth } from '../ui/format.js';
import { toast, clearToasts } from '../ui/sheet.js';
import { onClick, onSubmit, onChange } from '../ui/actions.js';
import { nav, render } from '../ui/nav.js';
import { pageHeader } from '../ui/header.js';
import { reportSent, resetReportReminder } from '../features/report-reminder.js';

const NO_GROUP = '__sem_grupo__';
let reportMonth = null, reportView = 'mine';
// reportState.phase: loading | form | sending | pending (only on the phone) | sent (server confirmed) | read-error
let reportState = null;
// chefe / master view: the whole month, split by group by the registry
let groupReports = null; // { month, list: [] | null, error }
let reportGroup = null;
/** On logout (by the button or because the session dropped): nothing of the report of whoever left stays for the next person. */
export function resetReport() { reportState = null; groupReports = null; reportView = 'mine'; reportMonth = null; reportGroup = null; resetReportReminder(); }
function loadMyReport() {
  const month = reportMonth;
  reportState = { month, phase: 'loading' };
  S.myReport(month).then((r) => {
    if (reportState?.month !== month || reportState.phase !== 'loading') return;
    reportState = r ? { month, phase: r.pendente ? 'pending' : 'sent', data: r } : { month, phase: 'form' };
    if (nav.route === 'relatorio') render();
    if (r?.pendente) {
      // kept (from before or another screen): when the server answers, read again and show what counted
      const data = reportState.data;
      S.waitForWrites().then(() => { if (reportState?.month === month && reportState.data === data && reportState.phase === 'pending') { reportState = null; if (nav.route === 'relatorio') render(); } });
    }
  }).catch((e) => {
    console.warn('relatório', e);
    if (reportState?.month !== month || reportState.phase !== 'loading') return;
    reportState = e.code === 'permission-denied' ? { month, phase: 'read-error' } : { month, phase: 'form' }; // offline and nothing kept: let them fill it in
    if (nav.route === 'relatorio') render();
  });
}

function renderReport() {
  const win = reportWindow(today());
  const asChefe = seesReports();
  const months = asChefe && reportView === 'group' ? reportMonths(today()) : [win.month]; // the person's own report: only the window's month
  if (!reportMonth || !months.includes(reportMonth)) reportMonth = months[0];
  const segmented = (items, current, attr) => `<div class="seg" role="group">${items.map(([v, n]) => `<button type="button" ${attr}="${v}" aria-pressed="${v === current}">${n}</button>`).join('')}</div>`;
  const reportHeader = `${pageHeader('Relatório')}
    ${asChefe ? segmented([['mine', 'Meu relatório'], ['group', seesAllReports() ? 'Dos grupos' : 'Do meu grupo']], reportView, 'data-rel-view') : ''}
    ${months.length > 1 ? segmented(months.map((m) => [m, monthTitle(m)]), reportMonth, 'data-rel-month') : ''}`;
  if (asChefe && reportView === 'group') return `<main class="screen">${reportHeader}${groupReportsBlock()}</main>`;
  if (!reportState || reportState.month !== reportMonth) loadMyReport();
  const e = reportState, m = monthName(reportMonth);
  if (e.phase === 'loading') return `<main class="screen">${reportHeader}<p class="muted center">Carregando…</p></main>`;
  if (e.phase === 'read-error') {
    return `<main class="screen">${reportHeader}<section class="card panel error-card" role="alert"><h2>Não deu para abrir o seu relatório</h2>
      <p>Saia do app e entre de novo. Se continuar, avise o chefe do seu grupo.</p><button class="btn" data-rel-retry>Tentar de novo</button></section></main>`;
  }
  if (['sending', 'pending', 'sent'].includes(e.phase)) {
    const r = e.data;
    const whenText = r.enviadoEm ? `${shortDate(r.enviadoEm)} às ${r.enviadoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : '';
    const heading = {
      sent: `<span class="badge-ok">${ic('check', 'ic')}</span><div><h2 tabindex="-1" data-receipt-focus>Enviado!</h2><span class="receipt-month">Relatório de <b>${m}</b></span><span>por <b>${esc(r.nome)}</b>${whenText ? ` em ${whenText}` : ''}</span></div>`,
      pending: `${ic('cloud-off', 'ic big')}<div><h2 tabindex="-1" data-receipt-focus>Relatório de ${m} guardado no celular</h2><span><b>Ainda não foi enviado.</b> Vai enviar sozinho quando a internet voltar. Não precisa fazer de novo.</span></div>`,
      sending: `${ic('clock', 'ic big')}<div><h2 tabindex="-1" data-receipt-focus>Enviando o relatório de ${m}…</h2><span>Espere um pouco. Se a internet estiver fraca, ele fica guardado e vai sozinho.</span></div>`,
    }[e.phase];
    return `<main class="screen">${reportHeader}
      <section class="card receipt ${e.phase}" role="status" aria-live="polite">
        <div class="receipt-top">${heading}</div>
        <dl class="data-list">
          <dt>Participou no ministério</dt><dd>${r.participou ? 'Sim' : 'Não'}</dd>
          <dt>Estudos bíblicos</dt><dd>${r.estudos}</dd>
          <dt>Horas</dt><dd>${r.horas ?? '—'}</dd>
        </dl>
        ${e.phase === 'sending' || !win.open ? '' : '<button class="btn light" data-rel-fix>Corrigir</button>'}
        ${win.open ? '' : `<p class="muted small">O prazo acabou no dia ${CLOSE_DAY}. O de ${MONTHS[win.opensOn.getMonth()]} abre no dia ${dayMonth(win.opensOn)}.</p>`}
      </section>
    </main>`;
  }
  if (!win.open) {
    return `<main class="screen">${reportHeader}
      <section class="card panel report-closed">${ic('clock', 'ic big')}<div><h2>Envio fechado agora</h2>
        <p>O relatório só pode ser mandado do <b>dia ${OPEN_DAY} ao dia ${CLOSE_DAY}</b>.</p>
        <p>O de <b>${monthName(win.next)}</b> pode ser mandado de <b>${dayMonth(win.opensOn)}</b> até <b>${dayMonth(win.until)}</b>.</p>
        <p class="muted small">O de ${m} não foi enviado e o prazo acabou no dia ${CLOSE_DAY}.</p></div></section>
    </main>`;
  }
  // form (new, correcting or after a refusal)
  const v = e.data && (e.editing || e.sendError) ? e.data : { participou: true, estudos: 0, horas: null };
  const disabledAttr = v.participou ? '' : 'disabled';
  return `<main class="screen">${reportHeader}
    <p class="report-deadline">${ic('clock')}<span>Relatório de <b>${m}</b> · pode mandar até <b>${dayMonth(win.until)}</b></span></p>
    ${e.sendError ? '<div class="alert-strong" role="alert"><div><b>Não foi enviado.</b><span>O servidor não aceitou. Confira e toque em Enviar de novo. Se continuar, saia do app e entre de novo.</span></div></div>' : ''}
    <form class="card form report-form" data-form="relatorio" data-key="relatorio-${reportMonth}-${e.editing ? 'corrigir' : 'novo'}" novalidate>
      <label class="check-big"><input type="checkbox" name="participou" ${v.participou ? 'checked' : ''}><span>Participei de alguma forma no ministério durante o mês</span></label>
      <div class="field">
        <label for="rel-studies">Estudos bíblicos</label>
        <div class="stepper">
          <button type="button" class="round big sign" data-rel-step="-1" aria-label="Um estudo a menos" ${disabledAttr}>−</button>
          <input id="rel-studies" name="estudos" inputmode="numeric" autocomplete="off" value="${v.participou ? v.estudos : 0}" aria-describedby="rel-studies-error" ${disabledAttr}>
          <button type="button" class="round big sign" data-rel-step="1" aria-label="Um estudo a mais" ${disabledAttr}>+</button>
        </div>
        <p class="error" id="rel-studies-error" aria-live="polite"></p>
      </div>
      <div class="field">
        <label for="rel-hours">Horas <span class="muted">(se for pioneiro/a)</span></label>
        <input id="rel-hours" name="horas" inputmode="numeric" autocomplete="off" value="${v.participou ? v.horas ?? '' : ''}" placeholder="Deixe vazio se não for" aria-describedby="rel-hours-error" ${disabledAttr}>
        <p class="error" id="rel-hours-error" aria-live="polite"></p>
      </div>
      <p class="muted small" data-rel-hint ${v.participou ? 'hidden' : ''}>Quem não participou não informa estudos nem horas.</p>
      <button class="btn big" type="submit">${ic('check')} Enviar relatório de ${m}</button>
      ${e.editing ? '<button type="button" class="btn light" data-rel-cancel>Cancelar</button>' : ''}
    </form>
  </main>`;
}

// chefe / master view: reads the whole month and splits by group by the REGISTRY (so nobody disappears for sending without a group)
function groupReportsBlock() {
  const groups = S.registry.grupos;
  let g = myGroup(), picker = '';
  if (seesAllReports()) {
    const groupOptions = [...groups, NO_GROUP];
    if (!groupOptions.includes(reportGroup)) reportGroup = groupOptions[0];
    g = reportGroup;
    picker = `<div class="chips" role="group" aria-label="Grupo">${groupOptions.map((x) => `<button class="chip${x === g ? ' sel' : ''}" data-rel-group="${esc(x)}" aria-pressed="${x === g}">${x === NO_GROUP ? 'Sem grupo' : esc(x)}</button>`).join('')}</div>`;
  }
  if (!g) return '<p class="territory-note">Seu nome não está em nenhum grupo do cadastro. Peça ao responsável pelos territórios para colocar você no seu grupo.</p>';
  if (!groupReports || groupReports.month !== reportMonth) {
    const month = reportMonth;
    groupReports = { month, list: null, error: false };
    S.reportsOfMonth(month).then((l) => { if (groupReports?.month === month) { groupReports.list = l; if (nav.route === 'relatorio') render(); } })
      .catch((e) => { console.warn(e); if (groupReports?.month === month) { groupReports.error = true; if (nav.route === 'relatorio') render(); } });
  }
  if (groupReports.error) return `${picker}<section class="card panel error-card" role="alert"><h2>Não deu para carregar os relatórios</h2><p>Confira a internet. Se continuar, saia do app e entre de novo.</p><button class="btn" data-rel-refresh>Tentar de novo</button></section>`;
  if (!groupReports.list) return `${picker}<p class="muted center">Carregando…</p>`;
  const allReports = groupReports.list;
  const personKey = (p) => S.nameKey(p.nome);
  const inRegistry = new Set(S.registry.pessoas.filter((p) => groups.includes(p.grupo)).map(personKey));
  let received, missing = [];
  if (g === NO_GROUP) {
    received = allReports.filter((r) => !inRegistry.has(r.chave));
  } else {
    const members = S.registry.pessoas.filter((p) => p.grupo === g);
    const groupKeys = new Set(members.map(personKey));
    received = allReports.filter((r) => groupKeys.has(r.chave) || (r.grupo === g && !inRegistry.has(r.chave)));
    const sentKeys = new Set(allReports.map((r) => r.chave));
    missing = members.filter((p) => !sentKeys.has(personKey(p))).map((p) => p.nome).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }
  received.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const totals = received.reduce((s, r) => ({ est: s.est + (r.estudos || 0), hor: s.hor + (r.horas || 0), part: s.part + (r.participou ? 1 : 0) }), { est: 0, hor: 0, part: 0 });
  const title = g === NO_GROUP ? 'Sem grupo (fora do cadastro)' : esc(g);
  return `${picker}<section class="card panel">
      <div class="terr-row"><h2>${title} · ${monthName(reportMonth)}</h2><span class="badge">${plural(received.length, 'recebido', 'recebidos')}</span></div>
      ${g === NO_GROUP ? '<p class="muted small">Quem mandou o relatório com um nome que não está no cadastro. Cadastre a pessoa no grupo certo (aba Cadastro) que ela passa a aparecer lá.</p>' : ''}
      ${received.length ? `<p class="muted small">${totals.part} participaram · ${plural(totals.est, 'estudo', 'estudos')} · ${plural(totals.hor, 'hora', 'horas')}</p>
      <ul class="reg-list">${received.map((r) => `<li><span class="reg-name">${esc(r.nome)}<small class="muted">${r.participou ? 'Participou' : 'Não participou'} · ${plural(r.estudos, 'estudo', 'estudos')}${r.horas ? ` · ${plural(r.horas, 'hora', 'horas')}` : ''}</small></span></li>`).join('')}</ul>` : `<p class="muted">${g === NO_GROUP ? 'Nenhum relatório fora do cadastro.' : 'Ninguém do grupo enviou ainda.'}</p>`}
    </section>
    ${missing.length ? `<section class="card panel"><h2>Ainda não enviaram</h2><ul class="reg-list">${missing.map((n) => `<li><span class="reg-name">${esc(n)}</span></li>`).join('')}</ul></section>` : ''}
    <button class="btn light" data-rel-refresh>Atualizar</button>`;
}

/** Checks the fields; returns the values or null (and shows the message next to the field). */
function readReportForm(f) {
  const participated = f.participou.checked;
  if (!participated) return { mes: reportMonth, participou: false, estudos: 0, horas: null };
  const studiesTxt = f.estudos.value.trim(), hoursTxt = f.horas.value.trim();
  const studiesOk = /^\d{1,2}$/.test(studiesTxt), hoursOk = hoursTxt === '' || (/^\d{1,3}$/.test(hoursTxt) && +hoursTxt >= 1 && +hoursTxt <= 300);
  document.getElementById('rel-studies-error').textContent = studiesOk ? '' : 'Use um número inteiro de 0 a 99.';
  document.getElementById('rel-hours-error').textContent = hoursOk ? '' : 'Deixe vazio ou use um número inteiro de 1 a 300.';
  f.estudos.setAttribute('aria-invalid', String(!studiesOk));
  f.horas.setAttribute('aria-invalid', String(!hoursOk));
  if (!studiesOk || !hoursOk) { (studiesOk ? f.horas : f.estudos).focus(); return null; }
  return { mes: reportMonth, participou: true, estudos: +studiesTxt, horas: hoursTxt === '' ? null : +hoursTxt };
}
/** "Não participei": zeroes and disables studies and hours. Also runs after each redraw. */
function syncParticipated(f) {
  const participatedChecked = f.participou.checked;
  for (const el of [f.estudos, f.horas, ...f.querySelectorAll('[data-rel-step]')]) el.disabled = !participatedChecked;
  if (!participatedChecked) { f.estudos.value = '0'; f.horas.value = ''; f.querySelectorAll('.error').forEach((x) => { x.textContent = ''; }); }
  f.querySelector('[data-rel-hint]').hidden = participatedChecked;
}

onChange('[data-form="relatorio"] input[name="participou"]', (c) => syncParticipated(c.form));
onSubmit('[data-form="relatorio"]', (f) => {
  const v = readReportForm(f);
  if (!v) return;
  const win = reportWindow(today());
  if (!win.open || v.mes !== win.month) { toast(`O prazo deste relatório acabou. Ele só pode ser mandado do dia ${OPEN_DAY} ao dia ${CLOSE_DAY}.`, 'error'); reportState = null; render(); return; }
  clearToasts();
  reportSent(v.mes);
  const { data, confirmation } = S.sendReport(v);
  const month = v.mes;
  const focusReceipt = () => $('[data-receipt-focus]', app)?.focus({ preventScroll: true });
  reportState = { month, phase: navigator.onLine ? 'sending' : 'pendente', data, confirming: true };
  groupReports = null;
  render(); scrollTo(0, 0); focusReceipt();
  // weak internet: after 10 s without an answer, show that it was kept on the phone (and enable Corrigir)
  const timer = setTimeout(() => {
    if (reportState?.data === data && reportState.phase === 'sending') { reportState = { ...reportState, phase: 'pending' }; if (nav.route === 'relatorio') { render(); focusReceipt(); } }
  }, 10000);
  confirmation.then(() => {
    clearTimeout(timer);
    if (reportState?.month !== month || reportState.data !== data) return;
    reportState = { month, phase: 'sent', data };
    if (nav.route === 'relatorio') { render(); focusReceipt(); }
  }).catch((err) => {
    clearTimeout(timer);
    console.warn('relatório recusado', err);
    if (reportState?.month !== month || reportState.data !== data) return;
    clearToasts();
    reportState = { month, phase: 'form', editing: true, data, sendError: true };
    if (nav.route === 'relatorio') { render(); scrollTo(0, 0); $('.alert-strong', app)?.setAttribute('tabindex', '-1'); $('.alert-strong', app)?.focus({ preventScroll: true }); }
  });
});

onClick('[data-rel-view]', (el) => { reportView = el.dataset.relView; render(); $(`[data-rel-view="${reportView}"]`)?.focus(); });
onClick('[data-rel-group]', (el) => { reportGroup = el.dataset.relGroup; render(); $(`[data-rel-group="${CSS.escape(reportGroup)}"]`)?.focus(); });
onClick('[data-rel-month]', (el) => { reportMonth = el.dataset.relMonth; render(); $(`[data-rel-month="${reportMonth}"]`)?.focus(); });
onClick('[data-rel-retry]', () => { reportState = null; render(); });
onClick('[data-rel-step]', (el) => { const i = $('#rel-studies'); const n = Math.min(99, Math.max(0, (parseInt(i.value, 10) || 0) + Number(el.dataset.relStep))); i.value = n; $('#rel-studies-error').textContent = ''; });
onClick('[data-rel-fix]', () => { reportState = { month: reportState.month, phase: 'form', editing: true, data: reportState.data }; render(); $('#rel-studies:not(:disabled)')?.focus(); });
onClick('[data-rel-cancel]', () => { reportState = null; render(); });
onClick('[data-rel-refresh]', () => { groupReports = null; render(); });

/** The month chosen now (goes along when the app reloads for a new version). */
export const chosenMonth = () => reportMonth;
/** On start, after updating: back to the month that was chosen. */
export function useMonth(m) { reportMonth = m; }

export const page = {
  name: 'relatorio',
  render: renderReport,
  // on entering the tab: read again; if the last send was refused, stay on its month (the form comes back with what was typed)
  onEnter: () => { groupReports = null; if (reportState?.sendError) reportMonth = reportState.month; else { reportMonth = null; reportState = null; } },
  // "Não participei" disables studies and hours: also after each redraw
  afterRender: () => { const fr = $('[data-form="relatorio"]', app); if (fr) syncParticipated(fr); },
};

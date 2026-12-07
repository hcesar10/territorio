// Sheet of a face (tap a face on the map or the list): when it was preached, "Preguei nesta face" with the date,
// and the chefe actions (undo, night) and the territory servant's (fix side, delete/restore a face with no houses).
import * as S from '../data/store.js';
import { territoryById, face, SIDE_NAME } from '../data/faces.js';
import { canAssign, assignmentOf, isDeleted, sideOf, canMark, canDoChefeActions } from '../data/queries.js';
import { dayKey, fromDayKey } from '../rules/dates.js';
import { ageBand } from '../rules/status.js';
import { $, esc } from '../ui/dom.js';
import { ic } from '../ui/icons.js';
import { shortDate, agoText, whenText, relativeDay } from '../ui/format.js';
import { faceName, betweenText, sideBadge } from '../ui/labels.js';
import { toast, openSheet, closeSheet } from '../ui/sheet.js';

export function openFaceSheet(id) {
  const f = face(id), t = territoryById(f.t), d = S.faces.get(id);
  if (isDeleted(id)) { // only the territory servant sees the deleted face (dashed on the map): he can bring it back
    return openSheet(`<h2>${faceName(f)}</h2>${f.entre.length ? `<div>${betweenText(f)}</div>` : ''}<span class="muted">${esc(t.nome)} · ${esc(t.bairro)}</span>
      <p class="territory-note">Esta face foi <b>excluída</b> porque não tem casas. Ela não aparece para ninguém, nem na noite.</p>
      <button class="btn big" data-restore>Restaurar face</button><button class="btn light" data-close>Fechar</button>`, (el) => {
      $('[data-restore]', el).addEventListener('click', () => { closeSheet(); S.deleteFace(id, false); toast('Face restaurada.', 'ok'); });
    });
  }
  const atNightNow = d?.status === 'aberta';
  const today = new Date(), minDate = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate());
  let day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const extras = [], asChefe = canDoChefeActions(f.t);
  if (asChefe && d && 'antesUltima' in d && d.feitaPor) extras.push(`<button class="btn light danger-text" data-action="undo">Desfazer o registro de ${esc(d.feitaPor)} (${shortDate(d.ultima)})</button>`);
  if (asChefe) extras.push(atNightNow ? '<button class="btn light" data-action="take-off">Tirar da noite (sem marcar feita)</button>' : `<button class="btn light blue-text" data-action="to-night">${ic('moon')} Mandar para a noite (face do sol)</button>`);
  if (canAssign()) extras.push(`${S.registry.lados?.[id] ? '' : '<p class="muted small">O lado ímpar/par desta face ainda é provisório (não vem no cartão). Confira na rua e corrija se precisar.</p>'}<button class="btn light" data-action="side">Corrigir: esta face é do lado ${sideOf(f) === 'impar' ? 'par' : 'ímpar'}</button><button class="btn light danger-text" data-action="delete">Excluir face (não tem casas)</button>`);
  openSheet(`<div class="sheet-top">${sideBadge(f, atNightNow ? 'at-night' : ageBand(d), 'big')}<div><h2>${faceName(f)}</h2>${f.entre.length ? `<div>${betweenText(f)}</div>` : ''}<span class="muted">${esc(t.nome)} · ${esc(t.bairro)}</span></div></div>
    <dl class="data-list">
      <dt>Última vez pregada</dt><dd>${d?.ultima ? `${whenText(d.ultima)}${d.feitaPor ? ` · ${esc(d.feitaPor)}` : ''}` : 'Sem registro'}</dd>
      ${atNightNow ? `<dt>Para a noite</dt><dd>${agoText(d.abertaEm)}${d.abertaPor ? `, por ${esc(d.abertaPor)}${d.abertaGrupo ? ` (${esc(d.abertaGrupo)})` : ''}` : ''}</dd>` : ''}
    </dl>
    ${canMark(f.t) || atNightNow ? '' : `<p class="territory-note">Esta face é de um território ${assignmentOf(f.t) ? `do <b>${esc(assignmentOf(f.t).grupo)}</b>` : 'sem grupo'}. Você pode marcar quando ela for mandada para a noite.</p>`}
    <div class="preached" ${canMark(f.t) || atNightNow ? '' : 'hidden'}>
      <b>Quando você pregou nesta face?</b>
      <div class="stepper">
        <button class="round big" data-day-step="-1" aria-label="Um dia antes">${ic('back')}</button>
        <label class="data"><input type="date" data-data min="${dayKey(minDate)}" max="${dayKey(today)}" value="${dayKey(day)}" aria-label="Dia em que pregou"><span data-relday>hoje</span></label>
        <button class="round big" data-day-step="1" aria-label="Um dia depois" disabled>${ic('forward')}</button>
      </div>
      <button class="btn big" data-action="preached">${ic('check')} Preguei nesta face</button>
    </div>
    ${extras.join('')}
    <button class="btn light" data-close>Fechar</button>`, (el) => {
    const dateInput = $('[data-data]', el), relEl = $('[data-relday]', el), plusBtn = $('[data-day-step="1"]', el), minusBtn = $('[data-day-step="-1"]', el);
    const showDay = () => {
      if (day > today) day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      if (day < minDate) day = new Date(minDate);
      dateInput.value = dayKey(day); relEl.textContent = relativeDay(day);
      plusBtn.disabled = dayKey(day) === dayKey(today); minusBtn.disabled = dayKey(day) === dayKey(minDate);
    };
    el.querySelectorAll('[data-day-step]').forEach((b) => b.addEventListener('click', () => { day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + Number(b.dataset.dayStep)); showDay(); }));
    dateInput.addEventListener('change', () => { if (dateInput.value) day = fromDayKey(dateInput.value); showDay(); });
    showDay();
    el.querySelectorAll('[data-action]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.action;
      closeSheet();
      if (a === 'preached') {
        const correcting = asChefe && d?.ultima && day <= d.ultima;
        if (S.markPreached(id, day, asChefe)) toast(correcting ? `Data corrigida: ${relativeDay(day)}.` : `Anotado: ${relativeDay(day)}. Obrigado!`, 'ok');
        else toast(`Essa face já tem um registro mais recente (${shortDate(d.ultima)}). Nada mudou.`);
      }
      if (a === 'undo') { if (S.undo(id)) toast('Registro desfeito.', 'ok'); }
      if (a === 'take-off') { S.takeFromNight(id); toast('Face tirada da noite.'); }
      if (a === 'to-night') { S.putAtNight(id); toast('Face do sol mandada para a noite.', 'ok'); }
      if (a === 'delete') {
        return openSheet(`<h2>Excluir ${faceName(f)}?</h2><p class="muted">${f.entre.length ? `${betweenText(f)} · ` : ''}${esc(t.nome)}</p>
          <p>Use quando este lado <b>não tem casas</b>. A face some do mapa, da lista e da noite para todos. Você pode restaurar depois tocando nela no mapa (fica tracejada só para o responsável).</p>
          <button class="btn big danger" data-confirm>Excluir face</button><button class="btn light" data-close>Cancelar</button>`, (el2) => {
          $('[data-confirm]', el2).addEventListener('click', () => { closeSheet(); S.deleteFace(id, true); toast('Face excluída.', 'ok'); });
        });
      }
      if (a === 'side') { const updated = sideOf(f) === 'impar' ? 'par' : 'impar'; S.setSide(id, updated); toast(`Agora é lado ${SIDE_NAME[updated]}.`, 'ok'); }
    }));
  });
}

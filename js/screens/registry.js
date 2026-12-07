// "Cadastro" tab (territory servant): groups (with each one's color), people in a tab per group and the "chefe" box.
// The group of whoever logs in comes from here, by name (ignoring accents/case).
import * as S from '../data/store.js';
import { groupColor, GROUP_PALETTE, isMaster, isAdminLevel, canEditRegistry } from '../data/queries.js';
import { nameKey } from '../rules/names.js';
import { $, esc, sheetEl } from '../ui/dom.js';
import { ic } from '../ui/icons.js';
import { plural } from '../ui/format.js';
import { toast, openSheet, closeSheet } from '../ui/sheet.js';
import { onClick, onSubmit, onChange } from '../ui/actions.js';
import { pageHeader } from '../ui/header.js';
import { render } from '../ui/nav.js';

// People by group, one tab per group. Inside a tab: first whoever has a box ticked (chefe or an access),
// then everyone else in alphabetical order.
let activeGroup = null;
const personalAccesses = (p) => S.ACCESSES.filter((a) => p.acessos?.[a]);
const hasAccess = (p) => !!p.chefe || personalAccesses(p).length > 0;
const ACCESS_LABEL = { cadastro: 'cadastro', designar: 'designar', painel: 'painel', relatorios: 'todos os relatórios' };
/** Who may remove a person or change their group: the master always; the old level-password admin, if the person has no
 *  ticked access; whoever has the Cadastro access, if the person has no box ticked at all (accesses are the master's). */
const canEditPerson = (p) => isMaster() || (isAdminLevel() ? !personalAccesses(p).length : !hasAccess(p));
const byName = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
const COLOR_CHOICES = [...GROUP_PALETTE, '#0b8a8f', '#d84315', '#455a64', '#7cb342'];

function renderRegistry() {
  const { grupos: groups, pessoas: people } = S.registry;
  const all = people.map((p, i) => ({ ...p, i }));
  const noGroup = all.filter((p) => !groups.includes(p.grupo));
  const tabs = [...groups, ...(noGroup.length ? [''] : [])];
  if (!tabs.includes(activeGroup)) activeGroup = tabs[0] ?? null;
  const inTab = activeGroup === '' ? noGroup : all.filter((p) => p.grupo === activeGroup);
  const ordered = [...inTab.filter(hasAccess).sort(byName), ...inTab.filter((p) => !hasAccess(p)).sort(byName)];
  const groupOptions = (current) => `<option value="">Sem grupo</option>${groups.map((g) => `<option${g === current ? ' selected' : ''}>${esc(g)}</option>`).join('')}`;
  const tabBar = tabs.length ? `<div class="chips reg-tabs" role="tablist" aria-label="Grupos">${tabs.map((g) => {
    const n = g ? all.filter((p) => p.grupo === g).length : noGroup.length;
    return `<button class="chip${g === activeGroup ? ' sel' : ''}" role="tab" data-reg-tab="${esc(g)}" aria-selected="${g === activeGroup}">${g ? `<i class="color-dot" style="background:${groupColor(g)}"></i>` : ''}${g ? esc(g.replace(/^Grupo /, '')) : 'Sem grupo'} <span class="muted">${n}</span></button>`;
  }).join('')}</div>` : '';
  const badges = (p) => [...(p.chefe ? ['chefe'] : []), ...personalAccesses(p).map((a) => ACCESS_LABEL[a])].join(' · ');
  const row = (p) => `<li class="reg-person"><span class="reg-name">${esc(p.nome)}${isMaster() && badges(p) ? `<small class="muted">${badges(p)}</small>` : ''}</span>
        ${isMaster() ? `<button class="mini blue" data-accesses="${p.i}" aria-label="Acessos de ${esc(p.nome)}">Acessos</button>` : ''}
        ${canEditPerson(p) ? `<button class="mini" data-remove-person="${p.i}" aria-label="Remover ${esc(p.nome)}">Remover</button>` : ''}
        <div class="reg-ctrl"><label class="mini-check" title="Chefe do grupo"><input type="checkbox" data-leader="${p.i}" ${p.chefe ? 'checked' : ''} ${p.grupo && (isMaster() || isAdminLevel()) ? '' : 'disabled'} aria-label="${esc(p.nome)} é chefe do grupo"><span>chefe</span></label>
        <button class="reg-group" ${canEditPerson(p) ? '' : 'disabled'} data-pick-group="${p.i}" aria-label="Grupo de ${esc(p.nome)}: ${esc(p.grupo || 'sem grupo')}. Trocar"><span>${esc(p.grupo || 'Sem grupo')}</span>${ic('forward')}</button></div></li>`;
  const firstPlain = ordered.findIndex((p) => !hasAccess(p));
  const list = ordered.length ? `<ul class="reg-list">${ordered.map((p, k) => `${k === firstPlain && k > 0 ? '<li class="reg-divider" aria-hidden="true"></li>' : ''}${row(p)}`).join('')}</ul>` : '<p class="muted">Ninguém neste grupo ainda.</p>';
  return `<main class="screen">
    ${pageHeader('Cadastro')}
    <section class="card panel">
      <h2>Grupos</h2>
      ${groups.length ? `<ul class="reg-list">${groups.map((g) => `<li><button class="group-color" data-group-color="${esc(g)}" style="--c:${groupColor(g)}" aria-label="Cor do ${esc(g)} no mapa. Trocar"></button><span class="reg-name">${esc(g)}<small class="muted">${plural(people.filter((p) => p.grupo === g).length, 'pessoa', 'pessoas')}</small></span>
        <button class="mini" data-remove-group="${esc(g)}">Remover</button></li>`).join('')}</ul><p class="muted small">Toque na bolinha para escolher a cor do grupo no mapa completo.</p>` : '<p class="muted">Nenhum grupo ainda.</p>'}
      <form class="form-row" data-form="grupo"><input name="grupo" placeholder="Novo grupo" maxlength="40" autocapitalize="words"><button class="btn">Adicionar</button></form>
    </section>
    <section class="card panel">
      <h2>Pessoas</h2>
      <p class="muted small">Quando a pessoa entra no app com o mesmo nome, o grupo dela aparece sozinho. Marque <b>chefe</b> em quem é chefe do grupo: um responsável pelos territórios marcado como chefe também vê os relatórios do grupo.</p>
      <form class="form-reg" data-form="pessoa" data-key="pessoa-${esc(activeGroup || '')}">
        <input name="nome" placeholder="Nome da pessoa" maxlength="40" autocapitalize="words">
        <select name="grupo" aria-label="Grupo">${groupOptions(activeGroup || '')}</select>
        <button class="btn">Adicionar pessoa</button>
      </form>
      ${tabBar}
      ${people.length ? list : '<p class="muted">Nenhuma pessoa ainda.</p>'}
    </section>
  </main>`;
}
// ---------- accesses and PIN of a person (admin master only)
const LONG_PIN = ['cadastro', 'designar', 'relatorios']; // these need a 6-digit PIN; chefe and painel, 4 digits
const pinLength = (acc) => (LONG_PIN.some((a) => acc[a]) ? 6 : 4);
function newPin(length, taken) {
  for (;;) {
    const n = crypto.getRandomValues(new Uint32Array(1))[0] % 10 ** length;
    const pin = String(n).padStart(length, '0');
    if (!taken.includes(pin) && !/^(\d)\1+$/.test(pin)) return pin; // never repeated, never 0000/111111
  }
}
async function openAccesses(i) {
  const p = S.registry.pessoas[i];
  if (!p) return;
  openSheet(`<h2>Acessos de ${esc(p.nome)}</h2><p class="muted" data-acc-loading>Carregando…</p><button class="btn light" data-close>Fechar</button>`);
  let pins;
  try { pins = await S.getPins(); } catch (e) { console.warn('pins', e); pins = null; }
  if (!sheetEl.querySelector('[data-acc-loading]')) return; // closed while loading
  if (!pins) return openSheet('<h2>Não deu para abrir os acessos</h2><p>Confira a internet e tente de novo.</p><button class="btn light" data-close>Fechar</button>');
  const key = nameKey(p.nome), taken = Object.entries(pins).filter(([k]) => k !== key).map(([, v]) => v);
  let pin = pins[key] || null;
  const box = (name, label, help, checked, disabled = false) => `<label class="check-big access"><input type="checkbox" name="${name}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''}><span><b>${label}</b><small class="muted">${help}</small></span></label>`;
  openSheet(`<h2>Acessos de ${esc(p.nome)}</h2><p class="muted small">${esc(p.grupo || 'Sem grupo')}. Quem tem algum acesso entra com o nome e o PIN dele no campo Senha.</p>
    <form class="form acessos" data-accesses-form novalidate>
      ${box('chefe', 'Chefe de grupo', p.grupo ? 'marca as faces do dia, manda para a noite e vê os relatórios do grupo' : 'precisa estar num grupo', p.chefe, !p.grupo)}
      ${box('cadastro', 'Cadastro', 'grupos e pessoas', p.acessos?.cadastro)}
      ${box('designar', 'Designar', 'designa e recolhe territórios, vê todos os territórios, corrige lados', p.acessos?.designar)}
      ${box('painel', 'Painel', 'o painel com a situação das faces', p.acessos?.painel)}
      ${box('relatorios', 'Todos os relatórios', 'relatórios de todos os grupos', p.acessos?.relatorios)}
      <div class="pin-row"><span>PIN: <b data-pin>${pin || 'sem PIN'}</b></span>
        <button type="button" class="mini blue" data-pin-new>${pin ? 'Gerar outro' : 'Gerar PIN'}</button>
        <button type="button" class="mini" data-pin-remove ${pin ? '' : 'hidden'}>Tirar PIN</button></div>
      <button class="btn big" type="submit">${ic('check')} Salvar</button>
    </form>
    <button class="btn light" data-close>Cancelar</button>`, (f) => {
    const form = f.querySelector('[data-accesses-form]');
    const read = () => Object.fromEntries(S.ACCESSES.map((a) => [a, form[a].checked]));
    const show = () => { f.querySelector('[data-pin]').textContent = pin || 'sem PIN'; f.querySelector('[data-pin-remove]').hidden = !pin; f.querySelector('[data-pin-new]').textContent = pin ? 'Gerar outro' : 'Gerar PIN'; };
    f.querySelector('[data-pin-new]').addEventListener('click', () => { pin = newPin(pinLength(read()), taken); show(); });
    f.querySelector('[data-pin-remove]').addEventListener('click', () => { pin = null; show(); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const acc = read(), asChefe = !!p.grupo && form.chefe.checked;
      const any = asChefe || Object.values(acc).some(Boolean);
      if (any && (!pin || pin.length < pinLength(acc))) pin = newPin(pinLength(acc), taken); // needs a PIN (or a longer one)
      if (!any) pin = null; // no access left: the PIN is of no use
      const changedPin = pin !== (pins[key] || null);
      closeSheet();
      const c = S.registry;
      S.saveRegistry({ grupos: c.grupos, pessoas: c.pessoas.map((x) => (samePerson(x, p) ? { ...x, chefe: asChefe, acessos: acc } : x)) });
      if (changedPin) {
        try { await S.setPin(p.nome, pin); } catch (err) { console.warn('pin', err); toast('Não deu para gravar o PIN. Tente de novo.', 'error'); return; }
      }
      if (changedPin && pin) {
        openSheet(`<h2>PIN de ${esc(p.nome)}</h2><p class="pin-big">${pin}</p>
          <p>Entregue para ${esc(p.nome)}. Para entrar: no <b>nome</b>, ${esc(p.nome)}; na <b>senha</b>, esse PIN.</p>
          <p class="muted small">Você vê o PIN de novo em Acessos, se ${esc(p.nome)} esquecer.</p><button class="btn big" data-close>Pronto</button>`);
      } else toast(changedPin ? `PIN de ${p.nome} retirado.` : 'Acessos salvos.', 'ok');
    });
  });
}
const samePerson = (a, b) => S.sameName(a.nome, b.nome);

/** Sheet with the color choices for a group (used on the full map). */
function chooseColor(g) {
  const current = groupColor(g);
  openSheet(`<h2>Cor do ${esc(g)}</h2><p class="muted small">É a cor dos territórios do grupo no mapa completo.</p>
    <div class="color-choices">${COLOR_CHOICES.map((c) => `<button class="group-color big" data-color="${c}" style="--c:${c}" aria-label="Cor ${c}" aria-pressed="${c === current}">${c === current ? ic('check') : ''}</button>`).join('')}</div>
    <button class="btn light" data-close>Cancelar</button>`, (f) => {
    f.querySelectorAll('[data-color]').forEach((b) => b.addEventListener('click', () => {
      closeSheet();
      const c = S.registry;
      S.saveRegistry({ grupos: c.grupos, pessoas: c.pessoas, cores: { ...(c.cores || {}), [g]: b.dataset.color } });
      toast(`Cor do ${g} trocada.`, 'ok');
    }));
  });
}
function removeGroup(g) {
  const n = S.registry.pessoas.filter((p) => p.grupo === g).length;
  openSheet(`<h2>Remover o ${esc(g)}?</h2>${n ? `<p class="muted">${plural(n, 'pessoa fica', 'pessoas ficam')} sem grupo.</p>` : ''}
    <button class="btn big danger" data-confirm>Remover</button><button class="btn light" data-close>Cancelar</button>`, (f) => {
    $('[data-confirm]', f).addEventListener('click', () => {
      closeSheet();
      const c = S.registry;
      const colorsLeft = { ...(c.cores || {}) }; delete colorsLeft[g];
      S.saveRegistry({ grupos: c.grupos.filter((x) => x !== g), pessoas: c.pessoas.map((p) => (p.grupo === g ? { ...p, grupo: '' } : p)), cores: colorsLeft });
    });
  });
}
function pickGroup(i) {
  const c = S.registry, p = c.pessoas[i];
  if (!p) return;
  openSheet(`<h2>Grupo de ${esc(p.nome)}</h2>
    <div class="choices">${['', ...c.grupos].map((g) => `<button class="face-btn" data-new-group="${esc(g)}" aria-pressed="${(p.grupo || '') === g}"><span class="face-text"><b>${g ? esc(g) : 'Sem grupo'}</b></span>${(p.grupo || '') === g ? ic('check') : ''}</button>`).join('')}</div>
    <button class="btn light" data-close>Cancelar</button>`, (f) => {
    f.querySelectorAll('[data-new-group]').forEach((b) => b.addEventListener('click', () => {
      closeSheet();
      const g = b.dataset.newGroup, cc = S.registry;
      if ((cc.pessoas[i]?.grupo || '') === g) return;
      activeGroup = g; // the tab follows the person to the new group (set before saving: saving redraws the screen right away)
      S.saveRegistry({ grupos: cc.grupos, pessoas: cc.pessoas.map((x, j) => (j === i ? { ...x, grupo: g, chefe: g ? x.chefe : false } : x)) });
      toast(g ? `${p.nome} agora está no ${g}.` : `${p.nome} ficou sem grupo.`, 'ok');
    }));
  });
}
function removePerson(i) {
  const c = S.registry, p = c.pessoas[i];
  if (!p) return;
  openSheet(`<h2>Remover ${esc(p.nome)} do cadastro?</h2><p class="muted">A pessoa continua podendo entrar no app, só não aparece mais com grupo.</p>
    <button class="btn big danger" data-confirm>Remover</button><button class="btn light" data-close>Cancelar</button>`, (f) => {
    $('[data-confirm]', f).addEventListener('click', () => { closeSheet(); S.saveRegistry({ grupos: c.grupos, pessoas: c.pessoas.filter((_, j) => j !== i) }); });
  });
}

onSubmit('[data-form="grupo"], [data-form="pessoa"]', (f) => {
  const c = S.registry;
  if (f.dataset.form === 'grupo') {
    const g = f.grupo.value.trim().replace(/\s+/g, ' ');
    if (!g) return;
    if (c.grupos.some((x) => S.sameName(x, g))) { toast('Esse grupo já existe.'); return; }
    f.reset();
    S.saveRegistry({ grupos: [...c.grupos, g], pessoas: c.pessoas });
    toast(`${g} adicionado.`, 'ok');
  }
  if (f.dataset.form === 'pessoa') {
    const name = f.nome.value.trim().replace(/\s+/g, ' '), group = f.grupo.value;
    if (name.length < 2) { toast('Escreva o nome da pessoa.'); return; }
    if (c.pessoas.some((p) => S.sameName(p.nome, name))) { toast('Essa pessoa já está no cadastro.'); return; }
    f.reset();
    S.saveRegistry({ grupos: c.grupos, pessoas: [...c.pessoas, { nome: name, grupo: group }] });
    toast(`${name} cadastrado.`, 'ok');
  }
});
onChange('[data-leader]', (ch) => {
  const c = S.registry, i = +ch.dataset.leader;
  S.saveRegistry({ grupos: c.grupos, pessoas: c.pessoas.map((p, j) => (j === i ? { ...p, chefe: ch.checked } : p)) });
    toast(ch.checked ? `${c.pessoas[i].nome} agora é chefe do ${c.pessoas[i].grupo}.` : `${c.pessoas[i].nome} não é mais chefe.`, 'ok');
});
onClick('[data-accesses]', (el) => openAccesses(+el.dataset.accesses));
onClick('[data-reg-tab]', (el) => { activeGroup = el.dataset.regTab; render(); document.querySelector(`[data-reg-tab="${CSS.escape(activeGroup)}"]`)?.focus(); });
onClick('[data-group-color]', (el) => chooseColor(el.dataset.groupColor));
onClick('[data-remove-group]', (el) => removeGroup(el.dataset.removeGroup));
onClick('[data-remove-person]', (el) => removePerson(+el.dataset.removePerson));
onClick('[data-pick-group]', (el) => pickGroup(+el.dataset.pickGroup));

export const page = { name: 'cadastro', canOpen: canEditRegistry, render: renderRegistry };

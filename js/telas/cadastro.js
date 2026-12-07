// Aba Cadastro (responsável pelos territórios): grupos (com a cor de cada um), pessoas por aba de grupo e o check "chefe".
// O grupo de quem entra no app vem daqui, pelo nome (sem acento/maiúscula).
import * as S from '../dados/store.js';
import { groupColor, GROUP_PALETTE } from '../dados/consultas.js';
import { $, esc } from '../ui/dom.js';
import { ic } from '../ui/icones.js';
import { plural } from '../ui/formato.js';
import { avisar, folha, fechar } from '../ui/folha.js';
import { aoClicar, aoEnviar, aoAlterar } from '../ui/acoes.js';
import { topo } from '../ui/topo.js';
import { render } from '../ui/nav.js';

// Pessoas by group, one tab per group. Inside a tab: first whoever has a box ticked (chefe now; the other accesses
// later), then everyone else in alphabetical order.
let activeGroup = null;
const hasAccess = (p) => !!p.chefe;
const byName = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
const COLOR_CHOICES = [...GROUP_PALETTE, '#0b8a8f', '#d84315', '#455a64', '#7cb342'];

function telaCadastro() {
  const { grupos, pessoas } = S.cadastro;
  const all = pessoas.map((p, i) => ({ ...p, i }));
  const noGroup = all.filter((p) => !grupos.includes(p.grupo));
  const tabs = [...grupos, ...(noGroup.length ? [''] : [])];
  if (!tabs.includes(activeGroup)) activeGroup = tabs[0] ?? null;
  const inTab = activeGroup === '' ? noGroup : all.filter((p) => p.grupo === activeGroup);
  const ordered = [...inTab.filter(hasAccess).sort(byName), ...inTab.filter((p) => !hasAccess(p)).sort(byName)];
  const opcoes = (atual) => `<option value="">Sem grupo</option>${grupos.map((g) => `<option${g === atual ? ' selected' : ''}>${esc(g)}</option>`).join('')}`;
  const tabBar = tabs.length ? `<div class="chips cad-abas" role="tablist" aria-label="Grupos">${tabs.map((g) => {
    const n = g ? all.filter((p) => p.grupo === g).length : noGroup.length;
    return `<button class="chip${g === activeGroup ? ' sel' : ''}" role="tab" data-cad-tab="${esc(g)}" aria-selected="${g === activeGroup}">${g ? `<i class="ponto-cor" style="background:${groupColor(g)}"></i>` : ''}${g ? esc(g.replace(/^Grupo /, '')) : 'Sem grupo'} <span class="fraco">${n}</span></button>`;
  }).join('')}</div>` : '';
  const row = (p) => `<li class="cad-pessoa"><span class="cad-nome">${esc(p.nome)}</span>
        <button class="mini" data-tirar-pessoa="${p.i}" aria-label="Remover ${esc(p.nome)}">Remover</button>
        <div class="cad-ctrl"><label class="mini-check" title="Chefe do grupo"><input type="checkbox" data-chefe="${p.i}" ${p.chefe ? 'checked' : ''} ${p.grupo ? '' : 'disabled'} aria-label="${esc(p.nome)} é chefe do grupo"><span>chefe</span></label>
        <button class="cad-grupo" data-escolher-grupo="${p.i}" aria-label="Grupo de ${esc(p.nome)}: ${esc(p.grupo || 'sem grupo')}. Trocar"><span>${esc(p.grupo || 'Sem grupo')}</span>${ic('avancar')}</button></div></li>`;
  const firstPlain = ordered.findIndex((p) => !hasAccess(p));
  const list = ordered.length ? `<ul class="cad-lista">${ordered.map((p, k) => `${k === firstPlain && k > 0 ? '<li class="cad-divisa" aria-hidden="true"></li>' : ''}${row(p)}`).join('')}</ul>` : '<p class="fraco">Ninguém neste grupo ainda.</p>';
  return `<main class="tela">
    ${topo('Cadastro')}
    <section class="cartao bloco">
      <h2>Grupos</h2>
      ${grupos.length ? `<ul class="cad-lista">${grupos.map((g) => `<li><button class="cor-grupo" data-group-color="${esc(g)}" style="--c:${groupColor(g)}" aria-label="Cor do ${esc(g)} no mapa. Trocar"></button><span class="cad-nome">${esc(g)}<small class="fraco">${plural(pessoas.filter((p) => p.grupo === g).length, 'pessoa', 'pessoas')}</small></span>
        <button class="mini" data-tirar-grupo="${esc(g)}">Remover</button></li>`).join('')}</ul><p class="fraco pequeno">Toque na bolinha para escolher a cor do grupo no mapa completo.</p>` : '<p class="fraco">Nenhum grupo ainda.</p>'}
      <form class="linha-form" data-form="grupo"><input name="grupo" placeholder="Novo grupo" maxlength="40" autocapitalize="words"><button class="botao">Adicionar</button></form>
    </section>
    <section class="cartao bloco">
      <h2>Pessoas</h2>
      <p class="fraco pequeno">Quando a pessoa entra no app com o mesmo nome, o grupo dela aparece sozinho. Marque <b>chefe</b> em quem é chefe do grupo: um responsável pelos territórios marcado como chefe também vê os relatórios do grupo.</p>
      <form class="form-cad" data-form="pessoa" data-chave="pessoa-${esc(activeGroup || '')}">
        <input name="nome" placeholder="Nome da pessoa" maxlength="40" autocapitalize="words">
        <select name="grupo" aria-label="Grupo">${opcoes(activeGroup || '')}</select>
        <button class="botao">Adicionar pessoa</button>
      </form>
      ${tabBar}
      ${pessoas.length ? list : '<p class="fraco">Nenhuma pessoa ainda.</p>'}
    </section>
  </main>`;
}
/** Sheet with the color choices for a group (used on the full map). */
function chooseColor(g) {
  const atual = groupColor(g);
  folha(`<h2>Cor do ${esc(g)}</h2><p class="fraco pequeno">É a cor dos territórios do grupo no mapa completo.</p>
    <div class="cores-escolha">${COLOR_CHOICES.map((c) => `<button class="cor-grupo grande" data-cor="${c}" style="--c:${c}" aria-label="Cor ${c}" aria-pressed="${c === atual}">${c === atual ? ic('check') : ''}</button>`).join('')}</div>
    <button class="botao claro" data-fechar>Cancelar</button>`, (f) => {
    f.querySelectorAll('[data-cor]').forEach((b) => b.addEventListener('click', () => {
      fechar();
      const c = S.cadastro;
      S.salvarCadastro({ grupos: c.grupos, pessoas: c.pessoas, cores: { ...(c.cores || {}), [g]: b.dataset.cor } });
      avisar(`Cor do ${g} trocada.`, 'ok');
    }));
  });
}
function tirarGrupo(g) {
  const n = S.cadastro.pessoas.filter((p) => p.grupo === g).length;
  folha(`<h2>Remover o ${esc(g)}?</h2>${n ? `<p class="fraco">${plural(n, 'pessoa fica', 'pessoas ficam')} sem grupo.</p>` : ''}
    <button class="botao grande perigo" data-confirma>Remover</button><button class="botao claro" data-fechar>Cancelar</button>`, (f) => {
    $('[data-confirma]', f).addEventListener('click', () => {
      fechar();
      const c = S.cadastro;
      const cores = { ...(c.cores || {}) }; delete cores[g];
      S.salvarCadastro({ grupos: c.grupos.filter((x) => x !== g), pessoas: c.pessoas.map((p) => (p.grupo === g ? { ...p, grupo: '' } : p)), cores });
    });
  });
}
function escolherGrupo(i) {
  const c = S.cadastro, p = c.pessoas[i];
  if (!p) return;
  folha(`<h2>Grupo de ${esc(p.nome)}</h2>
    <div class="escolha">${['', ...c.grupos].map((g) => `<button class="face-btn" data-grupo-novo="${esc(g)}" aria-pressed="${(p.grupo || '') === g}"><span class="face-txt"><b>${g ? esc(g) : 'Sem grupo'}</b></span>${(p.grupo || '') === g ? ic('check') : ''}</button>`).join('')}</div>
    <button class="botao claro" data-fechar>Cancelar</button>`, (f) => {
    f.querySelectorAll('[data-grupo-novo]').forEach((b) => b.addEventListener('click', () => {
      fechar();
      const g = b.dataset.grupoNovo, cc = S.cadastro;
      if ((cc.pessoas[i]?.grupo || '') === g) return;
      activeGroup = g; // the tab follows the person to the new group (set before saving: saving redraws the screen right away)
      S.salvarCadastro({ grupos: cc.grupos, pessoas: cc.pessoas.map((x, j) => (j === i ? { ...x, grupo: g, chefe: g ? x.chefe : false } : x)) });
      avisar(g ? `${p.nome} agora está no ${g}.` : `${p.nome} ficou sem grupo.`, 'ok');
    }));
  });
}
function tirarPessoa(i) {
  const c = S.cadastro, p = c.pessoas[i];
  if (!p) return;
  folha(`<h2>Remover ${esc(p.nome)} do cadastro?</h2><p class="fraco">A pessoa continua podendo entrar no app, só não aparece mais com grupo.</p>
    <button class="botao grande perigo" data-confirma>Remover</button><button class="botao claro" data-fechar>Cancelar</button>`, (f) => {
    $('[data-confirma]', f).addEventListener('click', () => { fechar(); S.salvarCadastro({ grupos: c.grupos, pessoas: c.pessoas.filter((_, j) => j !== i) }); });
  });
}

aoEnviar('[data-form="grupo"], [data-form="pessoa"]', (f) => {
  const c = S.cadastro;
  if (f.dataset.form === 'grupo') {
    const g = f.grupo.value.trim().replace(/\s+/g, ' ');
    if (!g) return;
    if (c.grupos.some((x) => S.mesmoNome(x, g))) { avisar('Esse grupo já existe.'); return; }
    f.reset();
    S.salvarCadastro({ grupos: [...c.grupos, g], pessoas: c.pessoas });
    avisar(`${g} adicionado.`, 'ok');
  }
  if (f.dataset.form === 'pessoa') {
    const nome = f.nome.value.trim().replace(/\s+/g, ' '), grupo = f.grupo.value;
    if (nome.length < 2) { avisar('Escreva o nome da pessoa.'); return; }
    if (c.pessoas.some((p) => S.mesmoNome(p.nome, nome))) { avisar('Essa pessoa já está no cadastro.'); return; }
    f.reset();
    S.salvarCadastro({ grupos: c.grupos, pessoas: [...c.pessoas, { nome, grupo }] });
    avisar(`${nome} cadastrado.`, 'ok');
  }
});
aoAlterar('[data-chefe]', (ch) => {
  const c = S.cadastro, i = +ch.dataset.chefe;
  S.salvarCadastro({ grupos: c.grupos, pessoas: c.pessoas.map((p, j) => (j === i ? { ...p, chefe: ch.checked } : p)) });
    avisar(ch.checked ? `${c.pessoas[i].nome} agora é chefe do ${c.pessoas[i].grupo}.` : `${c.pessoas[i].nome} não é mais chefe.`, 'ok');
});
aoClicar('[data-cad-tab]', (el) => { activeGroup = el.dataset.cadTab; render(); document.querySelector(`[data-cad-tab="${CSS.escape(activeGroup)}"]`)?.focus(); });
aoClicar('[data-group-color]', (el) => chooseColor(el.dataset.groupColor));
aoClicar('[data-tirar-grupo]', (el) => tirarGrupo(el.dataset.tirarGrupo));
aoClicar('[data-tirar-pessoa]', (el) => tirarPessoa(+el.dataset.tirarPessoa));
aoClicar('[data-escolher-grupo]', (el) => escolherGrupo(+el.dataset.escolherGrupo));

export const tela = { nome: 'cadastro', soAdmin: true, desenhar: telaCadastro };

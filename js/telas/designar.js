// Aba Designar (responsável pelos territórios): designar território a grupo (zera o histórico dele), revogar
// e "Recolher todos", e o histórico de cada território (com qual grupo ficou, de quando até quando).
// Nenhum grupo pode ficar sem território: o alerta vermelho fica no topo de todas as telas.
import * as S from '../dados/store.js';
import { TERRITORIOS, territorio } from '../dados/faces.js';
import { designacao, canDesignar } from '../dados/consultas.js';
import { historicoPorTerritorio } from '../regras/historico.js';
import { $, esc, sobre } from '../ui/dom.js';
import { ic } from '../ui/icones.js';
import { dataCurta, haQuanto, plural } from '../ui/formato.js';
import { avisar, folha, fechar } from '../ui/folha.js';
import { aoClicar } from '../ui/acoes.js';
import { topo } from '../ui/topo.js';

const botaoHistorico = (t) => `<button class="mini cinza" data-historico="${esc(t.id)}" aria-label="Histórico do ${esc(t.nome)}">Histórico</button>`;

function telaDesignacoes() {
  const des = S.cadastro.designacoes || {};
  const livres = TERRITORIOS.filter((t) => !des[t.id]);
  const grupos = S.cadastro.grupos;
  const designados = TERRITORIOS.filter((t) => des[t.id]).length;
  return `<main class="tela">
    ${topo('Designações')}
    ${designados ? `<button class="botao claro perigo-txt" data-recolher-todos>${ic('bandeira')} Recolher todos os territórios (${designados})</button>` : ''}
    ${grupos.length ? '' : '<p class="fraco">Cadastre os grupos na aba Cadastro primeiro.</p>'}
    ${grupos.map((g) => {
      const ts = TERRITORIOS.filter((t) => des[t.id]?.grupo === g);
      return `<section class="cartao bloco ${ts.length ? '' : 'sem-terr'}">
        <div class="terr-linha"><h2>${esc(g)}</h2><span class="${ts.length ? 'selo' : 'selo vermelho'}">${ts.length ? plural(ts.length, 'território', 'territórios') : 'SEM TERRITÓRIO'}</span></div>
        ${ts.length ? `<ul class="cad-lista">${ts.map((t) => `<li><span class="cad-nome">${esc(t.nome)}<small class="fraco">${esc(t.bairro)} · desde ${dataCurta(des[t.id].desde)} (${haQuanto(des[t.id].desde)})</small></span>
          ${botaoHistorico(t)}<button class="mini" data-revogar="${esc(t.id)}">Revogar</button></li>`).join('')}</ul>` : ''}
        <button class="botao ${ts.length ? 'claro' : ''}" data-designar-grupo="${esc(g)}">${ic('mais')} Designar território</button>
      </section>`;
    }).join('')}
    <section class="cartao bloco"><h2>Territórios livres</h2>
      ${livres.length ? `<ul class="cad-lista">${livres.map((t) => `<li><span class="cad-nome">${esc(t.nome)}<small class="fraco">${esc(t.bairro)}</small></span>${botaoHistorico(t)}</li>`).join('')}</ul>` : '<p class="fraco">Todos os territórios estão designados.</p>'}
    </section>
  </main>`;
}
function recolherTodos() {
  const n = TERRITORIOS.filter((t) => S.cadastro.designacoes?.[t.id]).length;
  folha(`<h2>Recolher todos os ${n} territórios?</h2>
    <p class="erro">Todos os grupos vão ficar sem território, e nenhum grupo pode pregar assim até receber outro.</p>
    <p class="fraco">Os territórios ficam livres. O histórico das faces continua.</p>
    <button class="botao grande perigo" data-confirma>Recolher todos</button><button class="botao claro" data-fechar>Cancelar</button>`, (f) => {
    $('[data-confirma]', f).addEventListener('click', () => { fechar(); S.revogarTodos(); avisar('Todos os territórios foram recolhidos.', 'ok'); });
  });
}
function escolherTerritorio(g) {
  const des = S.cadastro.designacoes || {};
  const ordem = [...TERRITORIOS].sort((a, b) => (!!des[a.id] - !!des[b.id]) || a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }));
  folha(`<h2>Designar ao ${esc(g)}</h2><p class="fraco pequeno">Escolha o território.</p>
    <div class="escolha">${ordem.map((t) => `<button class="face-btn" data-escolher="${esc(t.id)}"><span class="face-txt"><b>${esc(t.nome)}</b><span class="pequeno fraco">${esc(t.bairro)} · ${des[t.id] ? `com o ${esc(des[t.id].grupo)}` : 'livre'}</span></span></button>`).join('')}</div>
    <button class="botao claro" data-fechar>Cancelar</button>`, (el) => {
    el.querySelectorAll('[data-escolher]').forEach((b) => b.addEventListener('click', () => confirmarDesignacao(b.dataset.escolher, g)));
  });
}
function confirmarDesignacao(tId, g) {
  const t = territorio(tId), antes = designacao(tId)?.grupo;
  folha(`<h2>Designar o ${esc(t.nome)} ao ${esc(g)}?</h2>
    ${antes && antes !== g ? `<p>Ele sai do <b>${esc(antes)}</b>.</p>` : ''}
    <p class="fraco">O histórico do território zera: todas as faces ficam cinza (sem registro) e saem da lista.</p>
    <button class="botao grande" data-confirma>Designar</button><button class="botao claro" data-fechar>Cancelar</button>`, (f) => {
    $('[data-confirma]', f).addEventListener('click', () => { fechar(); S.designarPara(tId, g); avisar(`${t.nome} designado ao ${g}.`, 'ok'); });
  });
}
function confirmarRevogar(tId) {
  const t = territorio(tId), g = designacao(tId)?.grupo;
  const sobra = TERRITORIOS.filter((x) => x.id !== tId && designacao(x.id)?.grupo === g).length;
  folha(`<h2>Revogar o ${esc(t.nome)} do ${esc(g)}?</h2>
    ${sobra ? '' : `<p class="erro">O ${esc(g)} vai ficar sem nenhum território, e o grupo não pode pregar assim.</p>`}
    <p class="fraco">O território fica livre. O histórico das faces continua.</p>
    <button class="botao grande perigo" data-confirma>Revogar</button><button class="botao claro" data-fechar>Cancelar</button>`, (f) => {
    $('[data-confirma]', f).addEventListener('click', () => { fechar(); S.revogar(tId); avisar(`${t.nome} agora está livre.`); });
  });
}

/** Folha com os períodos do território, do mais novo para o mais antigo. Lido do banco a cada abertura (são poucos registros). */
async function verHistorico(tId) {
  const t = territorio(tId);
  folha(`<h2>Histórico do ${esc(t.nome)}</h2><p class="fraco" data-hist-carregando>Carregando…</p><button class="botao claro" data-fechar>Fechar</button>`);
  let periodos = null;
  try { periodos = historicoPorTerritorio(await S.historicoDesignacoes(), S.cadastro.designacoes || {})[tId] || []; } catch (e) { console.warn('histórico', e); }
  if (!sobre.querySelector('[data-hist-carregando]')) return; // fechou (ou abriu outra folha) enquanto carregava
  const dia = (d) => (d ? d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '');
  const linha = (p) => {
    const quando = p.desde ? (p.ate ? `de ${dia(p.desde)} até ${dia(p.ate)}` : `desde ${dia(p.desde)}`) : `até ${dia(p.ate)}`;
    const fim = p.atual ? '<span class="selo">com o grupo agora</span>' : p.fim === 'recolhido' ? '<span class="fraco">recolhido</span>' : p.fim === 'passou' ? `<span class="fraco">passou para o ${esc(p.para)}</span>` : '';
    return `<li><b>${esc(p.grupo || 'Grupo sem nome')}</b><span>${quando}</span>${fim}</li>`;
  };
  folha(`<h2>Histórico do ${esc(t.nome)}</h2><p class="fraco pequeno">${esc(t.bairro)} · com qual grupo ficou e quando foi recolhido</p>
    ${periodos === null ? '<p class="erro">Não deu para carregar o histórico. Confira a internet e tente de novo.</p>'
      : periodos.length ? `<ul class="hist-lista">${periodos.map(linha).join('')}</ul>` : '<p class="fraco">Este território ainda não foi designado a nenhum grupo.</p>'}
    <button class="botao claro" data-fechar>Fechar</button>`);
}

aoClicar('[data-historico]', (el) => verHistorico(el.dataset.historico));
aoClicar('[data-recolher-todos]', () => recolherTodos());
aoClicar('[data-designar-grupo]', (el) => escolherTerritorio(el.dataset.designarGrupo));
aoClicar('[data-revogar]', (el) => confirmarRevogar(el.dataset.revogar));

export const tela = { nome: 'designar', pode: canDesignar, desenhar: telaDesignacoes };

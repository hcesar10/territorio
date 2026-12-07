// Aba Relatório: cada um manda o seu (do dia 25 ao dia 5, referente ao mês da janela); chefe de grupo,
// admin master e o responsável marcado como chefe também leem os do grupo ("Do meu grupo" / "Dos grupos").
import * as S from '../dados/store.js';
import { seesAllReports, meuGrupo, veRelatorios, hoje } from '../dados/consultas.js';
import { janelaRelatorio, mesesDoRelatorio, ABRE, FECHA } from '../regras/relatorio.js';
import { $, app, esc } from '../ui/dom.js';
import { ic } from '../ui/icones.js';
import { dataCurta, plural, MESES, nomeMes, Mes, diaMes } from '../ui/formato.js';
import { avisar, limparAvisos } from '../ui/folha.js';
import { aoClicar, aoEnviar, aoAlterar } from '../ui/acoes.js';
import { nav, render } from '../ui/nav.js';
import { topo } from '../ui/topo.js';
import { relatorioMandado, zerarLembreteRelatorio } from '../recursos/lembrete-relatorio.js';

const SEM_GRUPO = '__sem_grupo__';
let relMes = null, relVisao = 'meu';
// relEstado.fase: carregando | form | enviando | pendente (só no celular) | enviado (servidor confirmou) | erro-leitura
let relEstado = null;
// visão do chefe / master: o mês inteiro, separado por grupo pelo cadastro
let relLista = null; // { mes, lista: [] | null, erro }
let relGrupoEscolhido = null;
/** Ao sair (pelo botão ou porque a sessão caiu): nada do relatório de quem saiu fica para o próximo. */
export function zerarRelatorio() { relEstado = null; relLista = null; relVisao = 'meu'; relMes = null; relGrupoEscolhido = null; zerarLembreteRelatorio(); }
function carregarMeuRelatorio() {
  const mes = relMes;
  relEstado = { mes, fase: 'carregando' };
  S.meuRelatorio(mes).then((r) => {
    if (relEstado?.mes !== mes || relEstado.fase !== 'carregando') return;
    relEstado = r ? { mes, fase: r.pendente ? 'pendente' : 'enviado', dados: r } : { mes, fase: 'form' };
    if (nav.rota === 'relatorio') render();
    if (r?.pendente) {
      // ficou guardado (de antes ou de outra tela): quando o servidor responder, lê de novo e mostra o que valeu
      const dados = relEstado.dados;
      S.esperarEnvios().then(() => { if (relEstado?.mes === mes && relEstado.dados === dados && relEstado.fase === 'pendente') { relEstado = null; if (nav.rota === 'relatorio') render(); } });
    }
  }).catch((e) => {
    console.warn('relatório', e);
    if (relEstado?.mes !== mes || relEstado.fase !== 'carregando') return;
    relEstado = e.code === 'permission-denied' ? { mes, fase: 'erro-leitura' } : { mes, fase: 'form' }; // sem internet e sem nada guardado: deixa preencher
    if (nav.rota === 'relatorio') render();
  });
}

function telaRelatorio() {
  const jan = janelaRelatorio(hoje());
  const chefe = veRelatorios();
  const meses = chefe && relVisao === 'grupo' ? mesesDoRelatorio(hoje()) : [jan.mes]; // o próprio relatório: só o mês da janela
  if (!relMes || !meses.includes(relMes)) relMes = meses[0];
  const seg = (lista, atual, attr) => `<div class="seg" role="group">${lista.map(([v, n]) => `<button type="button" ${attr}="${v}" aria-pressed="${v === atual}">${n}</button>`).join('')}</div>`;
  const topoRel = `${topo('Relatório')}
    ${chefe ? seg([['meu', 'Meu relatório'], ['grupo', seesAllReports() ? 'Dos grupos' : 'Do meu grupo']], relVisao, 'data-rel-visao') : ''}
    ${meses.length > 1 ? seg(meses.map((m) => [m, Mes(m)]), relMes, 'data-rel-mes') : ''}`;
  if (chefe && relVisao === 'grupo') return `<main class="tela">${topoRel}${blocoDoGrupo()}</main>`;
  if (!relEstado || relEstado.mes !== relMes) carregarMeuRelatorio();
  const e = relEstado, m = nomeMes(relMes);
  if (e.fase === 'carregando') return `<main class="tela">${topoRel}<p class="fraco centro">Carregando…</p></main>`;
  if (e.fase === 'erro-leitura') {
    return `<main class="tela">${topoRel}<section class="cartao bloco erro-card" role="alert"><h2>Não deu para abrir o seu relatório</h2>
      <p>Saia do app e entre de novo. Se continuar, avise o chefe do seu grupo.</p><button class="botao" data-rel-tentar>Tentar de novo</button></section></main>`;
  }
  if (['enviando', 'pendente', 'enviado'].includes(e.fase)) {
    const r = e.dados;
    const quando = r.enviadoEm ? `${dataCurta(r.enviadoEm)} às ${r.enviadoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : '';
    const cab = {
      enviado: `<span class="selo-ok">${ic('check', 'ic')}</span><div><h2 tabindex="-1" data-foco-comp>Enviado!</h2><span class="comp-mes">Relatório de <b>${m}</b></span><span>por <b>${esc(r.nome)}</b>${quando ? ` em ${quando}` : ''}</span></div>`,
      pendente: `${ic('nuvem', 'ic grande')}<div><h2 tabindex="-1" data-foco-comp>Relatório de ${m} guardado no celular</h2><span><b>Ainda não foi enviado.</b> Vai enviar sozinho quando a internet voltar. Não precisa fazer de novo.</span></div>`,
      enviando: `${ic('relogio', 'ic grande')}<div><h2 tabindex="-1" data-foco-comp>Enviando o relatório de ${m}…</h2><span>Espere um pouco. Se a internet estiver fraca, ele fica guardado e vai sozinho.</span></div>`,
    }[e.fase];
    return `<main class="tela">${topoRel}
      <section class="cartao comprovante ${e.fase}" role="status" aria-live="polite">
        <div class="comp-topo">${cab}</div>
        <dl class="dados">
          <dt>Participou no ministério</dt><dd>${r.participou ? 'Sim' : 'Não'}</dd>
          <dt>Estudos bíblicos</dt><dd>${r.estudos}</dd>
          <dt>Horas</dt><dd>${r.horas ?? '—'}</dd>
        </dl>
        ${e.fase === 'enviando' || !jan.aberta ? '' : '<button class="botao claro" data-rel-corrigir>Corrigir</button>'}
        ${jan.aberta ? '' : `<p class="fraco pequeno">O prazo acabou no dia ${FECHA}. O de ${MESES[jan.abre.getMonth()]} abre no dia ${diaMes(jan.abre)}.</p>`}
      </section>
    </main>`;
  }
  if (!jan.aberta) {
    return `<main class="tela">${topoRel}
      <section class="cartao bloco rel-fechado">${ic('relogio', 'ic grande')}<div><h2>Envio fechado agora</h2>
        <p>O relatório só pode ser mandado do <b>dia ${ABRE} ao dia ${FECHA}</b>.</p>
        <p>O de <b>${nomeMes(jan.proximo)}</b> pode ser mandado de <b>${diaMes(jan.abre)}</b> até <b>${diaMes(jan.ate)}</b>.</p>
        <p class="fraco pequeno">O de ${m} não foi enviado e o prazo acabou no dia ${FECHA}.</p></div></section>
    </main>`;
  }
  // formulário (novo, corrigindo ou depois de uma recusa)
  const v = e.dados && (e.editando || e.erroEnvio) ? e.dados : { participou: true, estudos: 0, horas: null };
  const desl = v.participou ? '' : 'disabled';
  return `<main class="tela">${topoRel}
    <p class="prazo-rel">${ic('relogio')}<span>Relatório de <b>${m}</b> · pode mandar até <b>${diaMes(jan.ate)}</b></span></p>
    ${e.erroEnvio ? '<div class="alerta-forte" role="alert"><div><b>Não foi enviado.</b><span>O servidor não aceitou. Confira e toque em Enviar de novo. Se continuar, saia do app e entre de novo.</span></div></div>' : ''}
    <form class="cartao form rel" data-form="relatorio" data-chave="relatorio-${relMes}-${e.editando ? 'corrigir' : 'novo'}" novalidate>
      <label class="check-grande"><input type="checkbox" name="participou" ${v.participou ? 'checked' : ''}><span>Participei de alguma forma no ministério durante o mês</span></label>
      <div class="campo">
        <label for="rel-estudos">Estudos bíblicos</label>
        <div class="passo">
          <button type="button" class="redondo grande sinal" data-rel-passo="-1" aria-label="Um estudo a menos" ${desl}>−</button>
          <input id="rel-estudos" name="estudos" inputmode="numeric" autocomplete="off" value="${v.participou ? v.estudos : 0}" aria-describedby="rel-erro-estudos" ${desl}>
          <button type="button" class="redondo grande sinal" data-rel-passo="1" aria-label="Um estudo a mais" ${desl}>+</button>
        </div>
        <p class="erro" id="rel-erro-estudos" aria-live="polite"></p>
      </div>
      <div class="campo">
        <label for="rel-horas">Horas <span class="fraco">(se for pioneiro/a)</span></label>
        <input id="rel-horas" name="horas" inputmode="numeric" autocomplete="off" value="${v.participou ? v.horas ?? '' : ''}" placeholder="Deixe vazio se não for" aria-describedby="rel-erro-horas" ${desl}>
        <p class="erro" id="rel-erro-horas" aria-live="polite"></p>
      </div>
      <p class="fraco pequeno" data-rel-dica ${v.participou ? 'hidden' : ''}>Quem não participou não informa estudos nem horas.</p>
      <button class="botao grande" type="submit">${ic('check')} Enviar relatório de ${m}</button>
      ${e.editando ? '<button type="button" class="botao claro" data-rel-cancelar>Cancelar</button>' : ''}
    </form>
  </main>`;
}

// visão do chefe / master: lê o mês inteiro e separa por grupo pelo CADASTRO (assim ninguém some por ter mandado sem grupo)
function blocoDoGrupo() {
  const grupos = S.cadastro.grupos;
  let g = meuGrupo(), escolha = '';
  if (seesAllReports()) {
    const opcoes = [...grupos, SEM_GRUPO];
    if (!opcoes.includes(relGrupoEscolhido)) relGrupoEscolhido = opcoes[0];
    g = relGrupoEscolhido;
    escolha = `<div class="chips" role="group" aria-label="Grupo">${opcoes.map((x) => `<button class="chip${x === g ? ' sel' : ''}" data-rel-grupo="${esc(x)}" aria-pressed="${x === g}">${x === SEM_GRUPO ? 'Sem grupo' : esc(x)}</button>`).join('')}</div>`;
  }
  if (!g) return '<p class="aviso-terr">Seu nome não está em nenhum grupo do cadastro. Peça ao responsável pelos territórios para colocar você no seu grupo.</p>';
  if (!relLista || relLista.mes !== relMes) {
    const mes = relMes;
    relLista = { mes, lista: null, erro: false };
    S.relatoriosDoMes(mes).then((l) => { if (relLista?.mes === mes) { relLista.lista = l; if (nav.rota === 'relatorio') render(); } })
      .catch((e) => { console.warn(e); if (relLista?.mes === mes) { relLista.erro = true; if (nav.rota === 'relatorio') render(); } });
  }
  if (relLista.erro) return `${escolha}<section class="cartao bloco erro-card" role="alert"><h2>Não deu para carregar os relatórios</h2><p>Confira a internet. Se continuar, saia do app e entre de novo.</p><button class="botao" data-rel-atualizar>Tentar de novo</button></section>`;
  if (!relLista.lista) return `${escolha}<p class="fraco centro">Carregando…</p>`;
  const todos = relLista.lista;
  const chaveDe = (p) => S.chaveNome(p.nome);
  const doCadastro = new Set(S.cadastro.pessoas.filter((p) => grupos.includes(p.grupo)).map(chaveDe));
  let recebidos, faltam = [];
  if (g === SEM_GRUPO) {
    recebidos = todos.filter((r) => !doCadastro.has(r.chave));
  } else {
    const membros = S.cadastro.pessoas.filter((p) => p.grupo === g);
    const chavesG = new Set(membros.map(chaveDe));
    recebidos = todos.filter((r) => chavesG.has(r.chave) || (r.grupo === g && !doCadastro.has(r.chave)));
    const enviaram = new Set(todos.map((r) => r.chave));
    faltam = membros.filter((p) => !enviaram.has(chaveDe(p))).map((p) => p.nome).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }
  recebidos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const tot = recebidos.reduce((s, r) => ({ est: s.est + (r.estudos || 0), hor: s.hor + (r.horas || 0), part: s.part + (r.participou ? 1 : 0) }), { est: 0, hor: 0, part: 0 });
  const titulo = g === SEM_GRUPO ? 'Sem grupo (fora do cadastro)' : esc(g);
  return `${escolha}<section class="cartao bloco">
      <div class="terr-linha"><h2>${titulo} · ${nomeMes(relMes)}</h2><span class="selo">${plural(recebidos.length, 'recebido', 'recebidos')}</span></div>
      ${g === SEM_GRUPO ? '<p class="fraco pequeno">Quem mandou o relatório com um nome que não está no cadastro. Cadastre a pessoa no grupo certo (aba Cadastro) que ela passa a aparecer lá.</p>' : ''}
      ${recebidos.length ? `<p class="fraco pequeno">${tot.part} participaram · ${plural(tot.est, 'estudo', 'estudos')} · ${plural(tot.hor, 'hora', 'horas')}</p>
      <ul class="cad-lista">${recebidos.map((r) => `<li><span class="cad-nome">${esc(r.nome)}<small class="fraco">${r.participou ? 'Participou' : 'Não participou'} · ${plural(r.estudos, 'estudo', 'estudos')}${r.horas ? ` · ${plural(r.horas, 'hora', 'horas')}` : ''}</small></span></li>`).join('')}</ul>` : `<p class="fraco">${g === SEM_GRUPO ? 'Nenhum relatório fora do cadastro.' : 'Ninguém do grupo enviou ainda.'}</p>`}
    </section>
    ${faltam.length ? `<section class="cartao bloco"><h2>Ainda não enviaram</h2><ul class="cad-lista">${faltam.map((n) => `<li><span class="cad-nome">${esc(n)}</span></li>`).join('')}</ul></section>` : ''}
    <button class="botao claro" data-rel-atualizar>Atualizar</button>`;
}

/** Confere os campos; devolve os valores ou null (e mostra a mensagem ao lado do campo). */
function lerFormRelatorio(f) {
  const participou = f.participou.checked;
  if (!participou) return { mes: relMes, participou: false, estudos: 0, horas: null };
  const est = f.estudos.value.trim(), hor = f.horas.value.trim();
  const estOk = /^\d{1,2}$/.test(est), horOk = hor === '' || (/^\d{1,3}$/.test(hor) && +hor >= 1 && +hor <= 300);
  document.getElementById('rel-erro-estudos').textContent = estOk ? '' : 'Use um número inteiro de 0 a 99.';
  document.getElementById('rel-erro-horas').textContent = horOk ? '' : 'Deixe vazio ou use um número inteiro de 1 a 300.';
  f.estudos.setAttribute('aria-invalid', String(!estOk));
  f.horas.setAttribute('aria-invalid', String(!horOk));
  if (!estOk || !horOk) { (estOk ? f.horas : f.estudos).focus(); return null; }
  return { mes: relMes, participou: true, estudos: +est, horas: hor === '' ? null : +hor };
}
/** "Não participei": zera e desliga estudos e horas. Também roda depois de cada redesenho. */
function sincronizarParticipou(f) {
  const sim = f.participou.checked;
  for (const el of [f.estudos, f.horas, ...f.querySelectorAll('[data-rel-passo]')]) el.disabled = !sim;
  if (!sim) { f.estudos.value = '0'; f.horas.value = ''; f.querySelectorAll('.erro').forEach((x) => { x.textContent = ''; }); }
  f.querySelector('[data-rel-dica]').hidden = sim;
}

aoAlterar('[data-form="relatorio"] input[name="participou"]', (c) => sincronizarParticipou(c.form));
aoEnviar('[data-form="relatorio"]', (f) => {
  const v = lerFormRelatorio(f);
  if (!v) return;
  const jan = janelaRelatorio(hoje());
  if (!jan.aberta || v.mes !== jan.mes) { avisar(`O prazo deste relatório acabou. Ele só pode ser mandado do dia ${ABRE} ao dia ${FECHA}.`, 'erro'); relEstado = null; render(); return; }
  limparAvisos();
  relatorioMandado(v.mes);
  const { dados, confirmacao } = S.enviarRelatorio(v);
  const mes = v.mes;
  const focar = () => $('[data-foco-comp]', app)?.focus({ preventScroll: true });
  relEstado = { mes, fase: navigator.onLine ? 'enviando' : 'pendente', dados, confirmando: true };
  relLista = null;
  render(); scrollTo(0, 0); focar();
  // internet fraca: depois de 10 s sem resposta, mostra que ficou guardado no celular (e libera o Corrigir)
  const prazo = setTimeout(() => {
    if (relEstado?.dados === dados && relEstado.fase === 'enviando') { relEstado = { ...relEstado, fase: 'pendente' }; if (nav.rota === 'relatorio') { render(); focar(); } }
  }, 10000);
  confirmacao.then(() => {
    clearTimeout(prazo);
    if (relEstado?.mes !== mes || relEstado.dados !== dados) return;
    relEstado = { mes, fase: 'enviado', dados };
    if (nav.rota === 'relatorio') { render(); focar(); }
  }).catch((err) => {
    clearTimeout(prazo);
    console.warn('relatório recusado', err);
    if (relEstado?.mes !== mes || relEstado.dados !== dados) return;
    limparAvisos();
    relEstado = { mes, fase: 'form', editando: true, dados, erroEnvio: true };
    if (nav.rota === 'relatorio') { render(); scrollTo(0, 0); $('.alerta-forte', app)?.setAttribute('tabindex', '-1'); $('.alerta-forte', app)?.focus({ preventScroll: true }); }
  });
});

aoClicar('[data-rel-visao]', (el) => { relVisao = el.dataset.relVisao; render(); $(`[data-rel-visao="${relVisao}"]`)?.focus(); });
aoClicar('[data-rel-grupo]', (el) => { relGrupoEscolhido = el.dataset.relGrupo; render(); $(`[data-rel-grupo="${CSS.escape(relGrupoEscolhido)}"]`)?.focus(); });
aoClicar('[data-rel-mes]', (el) => { relMes = el.dataset.relMes; render(); $(`[data-rel-mes="${relMes}"]`)?.focus(); });
aoClicar('[data-rel-tentar]', () => { relEstado = null; render(); });
aoClicar('[data-rel-passo]', (el) => { const i = $('#rel-estudos'); const n = Math.min(99, Math.max(0, (parseInt(i.value, 10) || 0) + Number(el.dataset.relPasso))); i.value = n; $('#rel-erro-estudos').textContent = ''; });
aoClicar('[data-rel-corrigir]', () => { relEstado = { mes: relEstado.mes, fase: 'form', editando: true, dados: relEstado.dados }; render(); $('#rel-estudos:not(:disabled)')?.focus(); });
aoClicar('[data-rel-cancelar]', () => { relEstado = null; render(); });
aoClicar('[data-rel-atualizar]', () => { relLista = null; render(); });

/** O mês escolhido agora (vai junto quando o app recarrega para uma versão nova). */
export const mesEscolhido = () => relMes;
/** Na partida, depois de atualizar: volta no mês que estava escolhido. */
export function usarMes(m) { relMes = m; }

export const tela = {
  nome: 'relatorio',
  desenhar: telaRelatorio,
  // ao entrar na aba: relê; se o último envio foi recusado, continua no mês dele (o formulário volta com o que foi digitado)
  aoEntrar: () => { relLista = null; if (relEstado?.erroEnvio) relMes = relEstado.mes; else { relMes = null; relEstado = null; } },
  // "Não participei" desliga estudos e horas: vale também depois de cada redesenho
  depoisDeDesenhar: () => { const fr = $('[data-form="relatorio"]', app); if (fr) sincronizarParticipou(fr); },
};

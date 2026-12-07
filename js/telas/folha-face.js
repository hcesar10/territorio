// Folha de uma face (tocar numa face no mapa ou na lista): quando foi pregada, "Preguei nesta face" com a data,
// e as ações de chefe (desfazer, noite) e do responsável (corrigir lado, excluir/restaurar face sem casas).
import * as S from '../dados/store.js';
import { territorio, face, LADO_NOME } from '../dados/faces.js';
import { canDesignar, designacao, excluida, ladoDe, podeMarcar, podeRegistrar } from '../dados/consultas.js';
import { chaveDia, deChaveDia } from '../regras/datas.js';
import { faixa } from '../regras/situacao.js';
import { $, esc } from '../ui/dom.js';
import { ic } from '../ui/icones.js';
import { dataCurta, haQuanto, quando, relativo } from '../ui/formato.js';
import { nomeFace, entreTxt, selo } from '../ui/rotulos.js';
import { avisar, folha, fechar } from '../ui/folha.js';

export function folhaFace(id) {
  const f = face(id), t = territorio(f.t), d = S.faces.get(id);
  if (excluida(id)) { // só o responsável vê a face excluída (tracejada no mapa): pode trazer de volta
    return folha(`<h2>${nomeFace(f)}</h2>${f.entre.length ? `<div>${entreTxt(f)}</div>` : ''}<span class="fraco">${esc(t.nome)} · ${esc(t.bairro)}</span>
      <p class="aviso-terr">Esta face foi <b>excluída</b> porque não tem casas. Ela não aparece para ninguém, nem na noite.</p>
      <button class="botao grande" data-restaurar>Restaurar face</button><button class="botao claro" data-fechar>Fechar</button>`, (el) => {
      $('[data-restaurar]', el).addEventListener('click', () => { fechar(); S.excluirFace(id, false); avisar('Face restaurada.', 'ok'); });
    });
  }
  const naLista = d?.status === 'aberta';
  const hoje = new Date(), minimo = new Date(hoje.getFullYear() - 1, hoje.getMonth(), hoje.getDate());
  let dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const extras = [], chefe = podeRegistrar(f.t);
  if (chefe && d && 'antesUltima' in d && d.feitaPor) extras.push(`<button class="botao claro perigo-txt" data-acao="desfazer">Desfazer o registro de ${esc(d.feitaPor)} (${dataCurta(d.ultima)})</button>`);
  if (chefe) extras.push(naLista ? '<button class="botao claro" data-acao="tirar">Tirar da noite (sem marcar feita)</button>' : `<button class="botao claro azul-txt" data-acao="colocar">${ic('lua')} Mandar para a noite (face do sol)</button>`);
  if (canDesignar()) extras.push(`${S.cadastro.lados?.[id] ? '' : '<p class="fraco pequeno">O lado ímpar/par desta face ainda é provisório (não vem no cartão). Confira na rua e corrija se precisar.</p>'}<button class="botao claro" data-acao="lado">Corrigir: esta face é do lado ${ladoDe(f) === 'impar' ? 'par' : 'ímpar'}</button><button class="botao claro perigo-txt" data-acao="excluir">Excluir face (não tem casas)</button>`);
  folha(`<div class="folha-topo">${selo(f, naLista ? 'aberta' : faixa(d), 'grande')}<div><h2>${nomeFace(f)}</h2>${f.entre.length ? `<div>${entreTxt(f)}</div>` : ''}<span class="fraco">${esc(t.nome)} · ${esc(t.bairro)}</span></div></div>
    <dl class="dados">
      <dt>Última vez pregada</dt><dd>${d?.ultima ? `${quando(d.ultima)}${d.feitaPor ? ` · ${esc(d.feitaPor)}` : ''}` : 'Sem registro'}</dd>
      ${naLista ? `<dt>Para a noite</dt><dd>${haQuanto(d.abertaEm)}${d.abertaPor ? `, por ${esc(d.abertaPor)}${d.abertaGrupo ? ` (${esc(d.abertaGrupo)})` : ''}` : ''}</dd>` : ''}
    </dl>
    ${podeMarcar(f.t) || naLista ? '' : `<p class="aviso-terr">Esta face é de um território ${designacao(f.t) ? `do <b>${esc(designacao(f.t).grupo)}</b>` : 'sem grupo'}. Você pode marcar quando ela for mandada para a noite.</p>`}
    <div class="preguei" ${podeMarcar(f.t) || naLista ? '' : 'hidden'}>
      <b>Quando você pregou nesta face?</b>
      <div class="passo">
        <button class="redondo grande" data-dia="-1" aria-label="Um dia antes">${ic('voltar')}</button>
        <label class="data"><input type="date" data-data min="${chaveDia(minimo)}" max="${chaveDia(hoje)}" value="${chaveDia(dia)}" aria-label="Dia em que pregou"><span data-rel>hoje</span></label>
        <button class="redondo grande" data-dia="1" aria-label="Um dia depois" disabled>${ic('avancar')}</button>
      </div>
      <button class="botao grande" data-acao="preguei">${ic('check')} Preguei nesta face</button>
    </div>
    ${extras.join('')}
    <button class="botao claro" data-fechar>Fechar</button>`, (el) => {
    const entrada = $('[data-data]', el), rel = $('[data-rel]', el), mais = $('[data-dia="1"]', el), menos = $('[data-dia="-1"]', el);
    const mostrar = () => {
      if (dia > hoje) dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
      if (dia < minimo) dia = new Date(minimo);
      entrada.value = chaveDia(dia); rel.textContent = relativo(dia);
      mais.disabled = chaveDia(dia) === chaveDia(hoje); menos.disabled = chaveDia(dia) === chaveDia(minimo);
    };
    el.querySelectorAll('[data-dia]').forEach((b) => b.addEventListener('click', () => { dia = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate() + Number(b.dataset.dia)); mostrar(); }));
    entrada.addEventListener('change', () => { if (entrada.value) dia = deChaveDia(entrada.value); mostrar(); });
    mostrar();
    el.querySelectorAll('[data-acao]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.acao;
      fechar();
      if (a === 'preguei') {
        const corrigindo = chefe && d?.ultima && dia <= d.ultima;
        if (S.preguei(id, dia, chefe)) avisar(corrigindo ? `Data corrigida: ${relativo(dia)}.` : `Anotado: ${relativo(dia)}. Obrigado!`, 'ok');
        else avisar(`Essa face já tem um registro mais recente (${dataCurta(d.ultima)}). Nada mudou.`);
      }
      if (a === 'desfazer') { if (S.desfazer(id)) avisar('Registro desfeito.', 'ok'); }
      if (a === 'tirar') { S.tirarDaLista(id); avisar('Face tirada da noite.'); }
      if (a === 'colocar') { S.colocarNaLista(id); avisar('Face do sol mandada para a noite.', 'ok'); }
      if (a === 'excluir') {
        return folha(`<h2>Excluir ${nomeFace(f)}?</h2><p class="fraco">${f.entre.length ? `${entreTxt(f)} · ` : ''}${esc(t.nome)}</p>
          <p>Use quando este lado <b>não tem casas</b>. A face some do mapa, da lista e da noite para todos. Você pode restaurar depois tocando nela no mapa (fica tracejada só para o responsável).</p>
          <button class="botao grande perigo" data-confirma>Excluir face</button><button class="botao claro" data-fechar>Cancelar</button>`, (el2) => {
          $('[data-confirma]', el2).addEventListener('click', () => { fechar(); S.excluirFace(id, true); avisar('Face excluída.', 'ok'); });
        });
      }
      if (a === 'lado') { const novo = ladoDe(f) === 'impar' ? 'par' : 'impar'; S.trocarLado(id, novo); avisar(`Agora é lado ${LADO_NOME[novo]}.`, 'ok'); }
    }));
  });
}

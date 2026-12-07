// Topo das telas: nome, grupo, papel, botão Sair e as faixas (grupo sem território, relatório, instalar, demo, sem internet).
import * as S from '../dados/store.js';
import { canDesignar, isChefe, meuGrupo, gruposSem, nomeNivel } from '../dados/consultas.js';
import { esc } from './dom.js';
import { ic } from './icones.js';
import { nav } from './nav.js';
import { faixaRelatorio } from '../recursos/lembrete-relatorio.js';
import { faixaInstalar } from '../recursos/instalar.js';
import { reportButton } from '../recursos/problema.js';

/** Faixa vermelha: grupo sem território (o responsável vê sempre; o chefe, se for o grupo dele). */
export function alertaGrupos() {
  const sem = gruposSem();
  if (canDesignar() && sem.length) {
    return `<div class="alerta-forte" role="alert">${ic('alerta', 'ic grande')}<div><b>${sem.length === 1 ? `${esc(sem[0])} está sem território!` : `${sem.length} grupos sem território!`}</b>
      <span>${sem.length > 1 ? `${sem.map(esc).join(', ')}. ` : ''}Nenhum grupo pode pregar sem território designado.</span>
      ${nav.rota !== 'designar' ? '<button class="botao" data-ir="designar">Designar agora</button>' : ''}
      ${'Notification' in window && Notification.permission === 'default' ? '<button class="botao claro" data-ativar-avisos>Avisar também no celular</button>' : ''}</div></div>`;
  }
  if (!canDesignar() && isChefe() && meuGrupo() && sem.includes(meuGrupo())) {
    return `<div class="alerta-forte" role="alert">${ic('alerta', 'ic grande')}<div><b>O ${esc(meuGrupo())} está sem território.</b><span>Avise o servo de territórios: o grupo não pode pregar sem território designado.</span></div></div>`;
  }
  return '';
}

/** alertaAbaixo = a tela põe os alertas mais embaixo (no território, o mapa vem logo depois do título). */
export function topo(titulo, extra = '', alertaAbaixo = false) {
  const off = !navigator.onLine || S.pendentes;
  return `<header class="topo">
    <div><div class="rot">${esc(S.sessao.nome)}${S.grupoDe(S.sessao.nome) ? ` · ${esc(S.grupoDe(S.sessao.nome))}` : ''}${nomeNivel() ? ` · <b>${nomeNivel()}</b>` : ''}</div>${titulo ? `<h1>${titulo}</h1>` : ''}</div>
    <div class="topo-botoes">${reportButton()}<button class="redondo" data-sair aria-label="Sair">${ic('sair')}</button></div>
  </header>
  ${alertaAbaixo ? '' : alertaGrupos()}
  ${alertaAbaixo ? '' : faixaRelatorio()}
  ${faixaInstalar()}
  ${S.demo ? '<div class="faixa-demo">Modo demonstração: dados de exemplo, nada é gravado.</div>' : ''}
  ${off ? `<div class="faixa-off">${ic('nuvem')}<span>${navigator.onLine ? 'Enviando…' : 'Sem internet. O que você marcar vai ser enviado quando a conexão voltar.'}</span></div>` : ''}
  ${extra}`;
}

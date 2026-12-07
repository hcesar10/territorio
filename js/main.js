// Território — entrada do app (index.html carrega só este arquivo). Liga as peças e dá a partida.
// Onde está cada coisa:
//   dados/    store (Firebase ou demonstração), territórios do PDF (gerado), consultas sobre o estado atual
//   regras/   regras puras, sem tela e sem banco (testadas em ../../testes)
//   ui/       peças de interface: roteador, folha de baixo, cliques, topo, ícones, textos
//   telas/    uma tela (ou parte grande de tela) por arquivo
//   recursos/ o que não é tela: instalar, versão nova, lembretes
import * as S from './dados/store.js';
import { app, folhaAberta } from './ui/dom.js';
import { avisar, folha, fechar } from './ui/folha.js';
import { aoClicar } from './ui/acoes.js';
import { nav, ir, render } from './ui/nav.js';
import './ui/roteador.js';
import { telaEntrar } from './telas/entrar.js';
import { zerarRelatorio, mesEscolhido, usarMes } from './telas/relatorio.js';
import './telas/mapa-completo.js';
import { lembrarAdmin, naoLembrarAoAbrir } from './recursos/lembrete-admin.js';
import { conferirRelatorio } from './recursos/lembrete-relatorio.js';
import { vigiarVersao, lerRascunho, descartarRascunho } from './recursos/versao.js';

/** Volta para a entrada sem deixar nada de quem saiu (relatório, lembrete, rota). */
function voltarParaEntrar() { zerarRelatorio(); nav.rota = ''; telaEntrar(); }

aoClicar('[data-sair]', () => {
  folha(`<h2>Sair do app?</h2><p class="fraco">Para entrar de novo vai precisar do nome e da senha.</p>
      <button class="botao grande perigo" data-confirma>Sair</button><button class="botao claro" data-fechar>Cancelar</button>`, (f) => {
    f.querySelector('[data-confirma]').addEventListener('click', async () => { fechar(); await S.sair(); voltarParaEntrar(); });
  });
});

// dado novo do banco (ou da demonstração): redesenha, a não ser que haja uma folha aberta por cima
S.aoMudar((o) => {
  if (o === 'saiu') { avisar('Sua sessão acabou. Entre de novo.'); return voltarParaEntrar(); }
  if (o === 'recusado') { avisar('O servidor recusou uma marcação. Entre de novo e tente outra vez.', 'erro'); return; }
  if (S.sessao && !folhaAberta()) render();
  if (o === 'cadastro') lembrarAdmin();
});
addEventListener('online', () => S.sessao && render());
addEventListener('offline', () => S.sessao && render());

// ---------- partida
(async () => {
  try { await S.iniciar(); } catch (e) { console.error(e); app.innerHTML = '<main class="tela"><div class="vazio"><b>Não deu para abrir.</b><span class="fraco">Confira a internet e abra de novo.</span></div></main>'; return; }
  nav.rota = location.hash.slice(1) || 'lista';
  const rascunho = lerRascunho();
  if (rascunho?.relMes) usarMes(rascunho.relMes); // volta no mês que estava escolhido no Relatório
  const veioDeAtualizar = !!rascunho?.manual; // só o toque em Atualizar: a atualização sozinha ao abrir mantém o aviso "ao abrir" do admin
  if (veioDeAtualizar) naoLembrarAoAbrir();
  if (S.sessao) { ir(nav.rota, true); if (!veioDeAtualizar) lembrarAdmin(); conferirRelatorio(); } else { telaEntrar('', rascunho?.entrarNome ? { nome: rascunho.entrarNome } : null); descartarRascunho(); }
})();

vigiarVersao(() => ({ relMes: mesEscolhido() })).catch((e) => console.warn('service worker', e));

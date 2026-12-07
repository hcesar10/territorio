// Roteador: a rota fica no endereço (#lista, #mapa/02, #relatorio...). Cada tela é um módulo em telas/ com
//   { nome, desenhar(arg) → HTML, pode?() (who may open it), aoEntrar?(), aoTrocarDeRota?(), depoisDeDesenhar?(), escondeAbas?() }.
// Tela nova: crie o módulo, ponha em TELAS e, se tiver aba, em montarAbas.
import * as S from '../dados/store.js';
import { canCadastro, canDesignar, seesPainel } from '../dados/consultas.js';
import { app, abas } from './dom.js';
import { ic } from './icones.js';
import { aoClicar } from './acoes.js';
import { nav, ligarRoteador } from './nav.js';
import { guardarDigitado, devolverDigitado } from './digitado.js';
import { devolverRascunho } from '../recursos/versao.js';
import { telaEntrar } from '../telas/entrar.js';
import { depoisDeDesenhar as ampliado } from '../telas/ampliar.js';
import * as noite from '../telas/noite.js';
import * as territorios from '../telas/territorios.js';
import * as territorio from '../telas/territorio.js';
import * as relatorio from '../telas/relatorio.js';
import * as designar from '../telas/designar.js';
import * as cadastro from '../telas/cadastro.js';
import * as painel from '../telas/painel.js';
import * as historico from '../telas/historico.js';

const TELAS = Object.fromEntries([noite, territorios, territorio, relatorio, designar, cadastro, painel, historico].map((m) => [m.tela.nome, m.tela]));
/** A tela da rota; rota desconhecida ou tela que a pessoa não pode abrir: a Noite. */
const telaDe = (nome) => {
  const t = Object.hasOwn(TELAS, nome) ? TELAS[nome] : null;
  return t && (!t.pode || t.pode()) ? t : TELAS.lista;
};

function montarAbas() {
  const lista = [['lista', 'lua', 'Noite'], ['territorios', 'mapa', 'Territórios'], ['relatorio', 'relatorio', 'Relatório']];
  if (canDesignar()) lista.push(['designar', 'bandeira', 'Designar']);
  if (canCadastro()) lista.push(['cadastro', 'pessoas', 'Cadastro']);
  if (seesPainel()) lista.push(['painel', 'grafico', 'Painel']);
  const html = lista.map(([r, i, n]) => `<button data-ir="${r}">${ic(i)}<span>${n}</span></button>`).join('');
  if (abas.dataset.html !== html) { abas.innerHTML = html; abas.dataset.html = html; }
}

function render() {
  if (!S.sessao) return telaEntrar();
  const [nome, arg] = nav.rota.split('/');
  const tela = telaDe(nome);
  abas.hidden = !!tela.escondeAbas?.();
  montarAbas();
  const digitado = guardarDigitado();
  app.innerHTML = tela.desenhar(arg);
  devolverDigitado(digitado);
  devolverRascunho();
  ampliado(nome, arg);
  tela.depoisDeDesenhar?.();
  const ativa = nome === 'mapa' ? 'territorios' : nome;
  abas.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', b.dataset.ir === ativa ? 'page' : 'false'));
}

function ir(r, trocarHistorico) {
  if (r !== nav.rota) {
    for (const t of Object.values(TELAS)) t.aoTrocarDeRota?.();
    TELAS[r.split('/')[0]]?.aoEntrar?.();
  }
  nav.rota = r;
  const h = `#${r}`;
  if (location.hash !== h) (trocarHistorico ? history.replaceState : history.pushState).call(history, null, '', h);
  render();
  scrollTo(0, 0);
}

ligarRoteador({ render, ir });
addEventListener('popstate', () => { ir(location.hash.slice(1) || 'lista', true); });
aoClicar('[data-ir]', (el) => ir(el.dataset.ir));

// Versão nova do app. Quando sai uma versão nova (publicar no GitHub Pages), o celular baixa em segundo plano.
// Se o app acabou de abrir e a pessoa ainda não mexeu, aplica sozinho (um recarregar rápido).
// Senão aparece a barra "Versão nova do app" com o botão Atualizar: um toque e pronto, sem fechar e abrir.
// O que estava digitado vai junto (rascunho no sessionStorage) e volta depois do recarregar. A senha nunca vai.
import { $, app } from '../ui/dom.js';
import { ic } from '../ui/icones.js';
import { guardarDigitado, devolverDigitado, temCampoDe } from '../ui/digitado.js';

let swNovo = null, mexeu = false, pediuVersao = false, rascunho = null, extras = () => ({});
const DIGITADO = 'territorio.digitado'; // o que estava nos campos antes de atualizar volta depois
const abriuEm = Date.now();
['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => { mexeu = true; }, { once: true, capture: true }));

function aplicarVersao(manual = true) {
  if (!swNovo) return;
  const b = $('#atualizar button');
  if (b) { b.disabled = true; b.textContent = 'Atualizando…'; }
  pediuVersao = true;
  try { sessionStorage.setItem(DIGITADO, JSON.stringify({ ...guardarDigitado(), entrarNome: $('.entrar input[name=nome]', app)?.value || '', ...extras(), manual })); } catch { /* sem espaço: segue */ } // a senha nunca vai junto
  swNovo.postMessage('atualizar');
  setTimeout(() => location.reload(), 4000); // se o navegador não trocar sozinho, recarrega mesmo assim
}
function versaoPronta(w) {
  swNovo = w;
  if (!mexeu && Date.now() - abriuEm < 10e3) { aplicarVersao(false); return; } // ninguém mexeu ainda (folha aberta só pode ser do próprio app)
  if ($('#atualizar')) return;
  document.body.insertAdjacentHTML('beforeend', `<div id="atualizar" role="status">${ic('atualizar')}<span><b>Versão nova</b>Toque para atualizar.</span><button class="botao" data-atualizar-app>Atualizar</button></div>`);
  $('#atualizar button').addEventListener('click', () => aplicarVersao(true));
}

/** Liga o service worker e fica vigiando versão nova. guardarJunto() = o que mais vai no rascunho (ex.: o mês do relatório). */
export async function vigiarVersao(guardarJunto) {
  if (guardarJunto) extras = guardarJunto;
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const tinhaVersao = !!navigator.serviceWorker.controller; // na primeira visita não há versão velha: nada para trocar
  let recarregando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if ((!tinhaVersao && !pediuVersao) || recarregando) return; recarregando = true; location.reload(); });
  const reg = await navigator.serviceWorker.register('sw.js');
  if (reg.waiting && tinhaVersao) versaoPronta(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const w = reg.installing;
    w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) versaoPronta(w); });
  });
  // procura versão nova ao voltar para o app e a cada 30 minutos com ele aberto
  const procurar = () => reg.update().catch(() => { /* sem internet: tenta depois */ });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') procurar(); });
  setInterval(procurar, 30 * 60e3);
}

/** Na partida: o rascunho deixado pela atualização (ou null). Lido uma vez só. */
export function lerRascunho() {
  try { rascunho = JSON.parse(sessionStorage.getItem(DIGITADO) || 'null'); } catch { rascunho = null; }
  sessionStorage.removeItem(DIGITADO);
  return rascunho;
}
/** Depois de cada desenho: se a tela tem os campos do rascunho, devolve o que estava digitado (uma vez). */
export function devolverRascunho() {
  if (rascunho && app.querySelector('form[data-form]') && temCampoDe(rascunho)) { devolverDigitado(rascunho); rascunho = null; }
}
export function descartarRascunho() { rascunho = null; }

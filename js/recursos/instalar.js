// Instalar o app no celular.
// Android (Chrome): o navegador avisa que dá para instalar (beforeinstallprompt) e o botão abre a pergunta dele.
// iPhone: não existe esse aviso; o botão mostra o passo a passo do Safari (Compartilhar > Adicionar à Tela de Início).
import { DIA } from '../regras/datas.js';
import { $, app } from '../ui/dom.js';
import { ic } from '../ui/icones.js';
import { avisar, folha } from '../ui/folha.js';
import { aoClicar } from '../ui/acoes.js';

let pedidoInstalar = null;
const INSTALAR_DEPOIS = 'territorio.instalarDepois';
const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ehIPhone = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function faixaInstalar() {
  if (instalado() || (!pedidoInstalar && !ehIPhone())) return '';
  if (Date.now() - (+localStorage.getItem(INSTALAR_DEPOIS) || 0) < 3 * DIA) return '';
  return `<div class="faixa-instalar">${ic('baixar')}<span><b>Instale o app no celular</b>Abre direto da tela inicial, como um aplicativo.</span>
    <div class="faixa-botoes"><button class="botao" data-instalar>Instalar</button><button class="mini cinza" data-instalar-depois>Agora não</button></div></div>`;
}
/** Mostra ou tira a faixa de instalar sem redesenhar o que a pessoa está digitando. */
function atualizarFaixaInstalar() {
  const html = faixaInstalar(), atual = $('.faixa-instalar', app);
  if (!html) { atual?.remove(); return; }
  if (atual) return;
  const antes = $('.entrar form', app) || $('.topo', app)?.nextElementSibling;
  antes?.insertAdjacentHTML('beforebegin', html);
}
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedidoInstalar = e; atualizarFaixaInstalar(); });
addEventListener('appinstalled', () => { pedidoInstalar = null; atualizarFaixaInstalar(); avisar('App instalado. Abra pelo ícone Território na tela inicial.', 'ok'); });

aoClicar('[data-instalar-depois]', () => { localStorage.setItem(INSTALAR_DEPOIS, String(Date.now())); atualizarFaixaInstalar(); });
aoClicar('[data-instalar]', async () => {
  if (pedidoInstalar) {
    const p = pedidoInstalar; pedidoInstalar = null;
    try { await p.prompt(); await p.userChoice; } catch (err) { console.warn('instalar', err); }
    atualizarFaixaInstalar();
    return;
  }
  folha(`<h2>Instalar no iPhone</h2>
    <ol class="passos">
      <li>Toque em <b>Compartilhar</b> ${ic('compartilhar', 'ic em-linha')}. Se não estiver na barra, toque antes em <b>⋯</b> (iPhone mais novo).</li>
      <li>Role e toque em <b>Adicionar à Tela de Início</b>.</li>
      <li>Deixe <b>Abrir como app</b> ligado, se aparecer, e toque em <b>Adicionar</b>.</li>
      <li>Pronto: abra pelo ícone <b>Território</b> na tela inicial.</li>
    </ol>
    <button class="botao grande" data-fechar>Entendi</button>`);
});

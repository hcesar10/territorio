// Installing the app on the phone.
// Android (Chrome): the browser says the app can be installed (beforeinstallprompt) and the button opens its prompt.
// iPhone: there is no such event; the button shows the Safari steps (Share > Add to Home Screen).
import { DAY } from '../rules/dates.js';
import { $, app } from '../ui/dom.js';
import { ic } from '../ui/icons.js';
import { toast, openSheet } from '../ui/sheet.js';
import { onClick } from '../ui/actions.js';

let installPrompt = null;
const INSTALL_LATER_KEY = 'territorio.instalarDepois';
const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIPhone = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function installBanner() {
  if (isInstalled() || (!installPrompt && !isIPhone())) return '';
  if (Date.now() - (+localStorage.getItem(INSTALL_LATER_KEY) || 0) < 3 * DAY) return '';
  return `<div class="banner-install">${ic('download')}<span><b>Instale o app no celular</b>Abre direto da tela inicial, como um aplicativo.</span>
    <div class="banner-buttons"><button class="btn" data-install>Instalar</button><button class="mini gray" data-install-later>Agora não</button></div></div>`;
}
/** Shows or removes the install banner without redrawing what the person is typing. */
function updateInstallBanner() {
  const html = installBanner(), current = $('.banner-install', app);
  if (!html) { current?.remove(); return; }
  if (current) return;
  const before = $('.login form', app) || $('.top-bar', app)?.nextElementSibling;
  before?.insertAdjacentHTML('beforebegin', html);
}
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; updateInstallBanner(); });
addEventListener('appinstalled', () => { installPrompt = null; updateInstallBanner(); toast('App instalado. Abra pelo ícone Território na tela inicial.', 'ok'); });

onClick('[data-install-later]', () => { localStorage.setItem(INSTALL_LATER_KEY, String(Date.now())); updateInstallBanner(); });
onClick('[data-install]', async () => {
  if (installPrompt) {
    const p = installPrompt; installPrompt = null;
    try { await p.prompt(); await p.userChoice; } catch (err) { console.warn('instalar', err); }
    updateInstallBanner();
    return;
  }
  openSheet(`<h2>Instalar no iPhone</h2>
    <ol class="steps">
      <li>Toque em <b>Compartilhar</b> ${ic('share', 'ic inline')}. Se não estiver na barra, toque antes em <b>⋯</b> (iPhone mais novo).</li>
      <li>Role e toque em <b>Adicionar à Tela de Início</b>.</li>
      <li>Deixe <b>Abrir como app</b> ligado, se aparecer, e toque em <b>Adicionar</b>.</li>
      <li>Pronto: abra pelo ícone <b>Território</b> na tela inicial.</li>
    </ol>
    <button class="btn big" data-close>Entendi</button>`);
});

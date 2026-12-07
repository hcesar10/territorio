// Router: the route lives in the address (#lista, #mapa/02, #relatorio...). Each screen is a module in screens/ exporting
//   page = { name, render(arg) → HTML, canOpen?() (who may open it), onEnter?(), onRouteChange?(), afterRender?(), hidesTabs?() }.
// New screen: create the module, add it to SCREENS and, if it has a tab, to buildTabs.
import * as S from '../data/store.js';
import { canEditRegistry, canAssign, seesDashboard } from '../data/queries.js';
import { app, tabsEl } from './dom.js';
import { ic } from './icons.js';
import { onClick } from './actions.js';
import { nav, connectRouter } from './nav.js';
import { saveTyped, restoreTyped } from './drafts.js';
import { restoreDraft } from '../features/version.js';
import { showLogin } from '../screens/login.js';
import { afterRender as afterZoomRender } from '../screens/zoom.js';
import * as nightScreen from '../screens/night.js';
import * as territoriesScreen from '../screens/territories.js';
import * as territoryScreen from '../screens/territory.js';
import * as reportScreen from '../screens/report.js';
import * as assignScreen from '../screens/assign.js';
import * as registryScreen from '../screens/registry.js';
import * as dashboardScreen from '../screens/dashboard.js';
import * as historyScreen from '../screens/history.js';

const SCREENS = Object.fromEntries([nightScreen, territoriesScreen, territoryScreen, reportScreen, assignScreen, registryScreen, dashboardScreen, historyScreen].map((m) => [m.page.name, m.page]));
/** The screen of the route; unknown route or a screen the person may not open: the "Noite" screen. */
const screenFor = (name) => {
  const t = Object.hasOwn(SCREENS, name) ? SCREENS[name] : null;
  return t && (!t.canOpen || t.canOpen()) ? t : SCREENS.lista;
};

function buildTabs() {
  const items = [['lista', 'moon', 'Noite'], ['territorios', 'map', 'Territórios'], ['relatorio', 'report', 'Relatório']];
  if (canAssign()) items.push(['designar', 'flag', 'Designar']);
  if (canEditRegistry()) items.push(['cadastro', 'people', 'Cadastro']);
  if (seesDashboard()) items.push(['painel', 'chart', 'Painel']);
  const html = items.map(([r, i, n]) => `<button data-go="${r}">${ic(i)}<span>${n}</span></button>`).join('');
  if (tabsEl.dataset.html !== html) { tabsEl.innerHTML = html; tabsEl.dataset.html = html; }
}

function render() {
  if (!S.session) return showLogin();
  const [name, arg] = nav.route.split('/');
  const current = screenFor(name);
  tabsEl.hidden = !!current.hidesTabs?.();
  buildTabs();
  const typed = saveTyped();
  app.innerHTML = current.render(arg);
  restoreTyped(typed);
  restoreDraft();
  afterZoomRender(name, arg);
  current.afterRender?.();
  const activeTab = name === 'mapa' ? 'territorios' : name;
  tabsEl.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', b.dataset.go === activeTab ? 'page' : 'false'));
}

function go(r, replaceHistory) {
  if (r !== nav.route) {
    for (const t of Object.values(SCREENS)) t.onRouteChange?.();
    SCREENS[r.split('/')[0]]?.onEnter?.();
  }
  nav.route = r;
  const h = `#${r}`;
  if (location.hash !== h) (replaceHistory ? history.replaceState : history.pushState).call(history, null, '', h);
  render();
  scrollTo(0, 0);
}

connectRouter({ render, ir: go });
addEventListener('popstate', () => { go(location.hash.slice(1) || 'lista', true); });
onClick('[data-go]', (el) => go(el.dataset.go));

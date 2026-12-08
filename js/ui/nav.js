// Current route and the two navigation actions. The screens call render()/go() from here; the work is done
// by the router (ui/router.js), which connects at start. So no screen depends on the router (no import cycle).
export const nav = { route: '' }; // 'lista', 'territorios', 'mapa/02', 'relatorio'... (route names stay in Portuguese: they are in links and notifications)

let routerImpl = null;
export function connectRouter(r) { routerImpl = r; }
/** Redraws the current screen (new data, internet dropped/came back, something changed on the screen). */
export const render = () => routerImpl.render();
/** Goes to another screen. replaceHistory = replaces the history entry instead of adding one. */
export const go = (r, replaceHistory) => routerImpl.go(r, replaceHistory);

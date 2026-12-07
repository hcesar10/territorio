// Header of the screens: name, group, role, Sair button and the banners (group without territory, report, install, demo, offline).
import * as S from '../data/store.js';
import { canAssign, isChefe, myGroup, groupsWithoutTerritory, roleName } from '../data/queries.js';
import { esc } from './dom.js';
import { ic } from './icons.js';
import { nav } from './nav.js';
import { reportBanner } from '../features/report-reminder.js';
import { installBanner } from '../features/install.js';
import { reportButton } from '../features/problem-report.js';

/** Red banner: group without a territory (the territory servant always sees it; the chefe, if it is his group). */
export function groupsAlert() {
  const groupsWithNone = groupsWithoutTerritory();
  if (canAssign() && groupsWithNone.length) {
    return `<div class="alert-strong" role="alert">${ic('alert', 'ic big')}<div><b>${groupsWithNone.length === 1 ? `${esc(groupsWithNone[0])} está sem território!` : `${groupsWithNone.length} grupos sem território!`}</b>
      <span>${groupsWithNone.length > 1 ? `${groupsWithNone.map(esc).join(', ')}. ` : ''}Nenhum grupo pode pregar sem território designado.</span>
      ${nav.route !== 'designar' ? '<button class="btn" data-go="designar">Designar agora</button>' : ''}
      ${'Notification' in window && Notification.permission === 'default' ? '<button class="btn light" data-enable-alerts>Avisar também no celular</button>' : ''}</div></div>`;
  }
  if (!canAssign() && isChefe() && myGroup() && groupsWithNone.includes(myGroup())) {
    return `<div class="alert-strong" role="alert">${ic('alert', 'ic big')}<div><b>O ${esc(myGroup())} está sem território.</b><span>Avise o servo de territórios: o grupo não pode pregar sem território designado.</span></div></div>`;
  }
  return '';
}

/** alertsBelow = the screen puts the alerts further down (on the territory, the map comes right after the title). */
export function pageHeader(title, extra = '', alertsBelow = false) {
  const off = !navigator.onLine || S.pendingWrites;
  return `<header class="top-bar">
    <div><div class="caption">${esc(S.session.nome)}${S.groupOf(S.session.nome) ? ` · ${esc(S.groupOf(S.session.nome))}` : ''}${roleName() ? ` · <b>${roleName()}</b>` : ''}</div>${title ? `<h1>${title}</h1>` : ''}</div>
    <div class="top-buttons">${reportButton()}<button class="round" data-logout aria-label="Sair">${ic('logout')}</button></div>
  </header>
  ${alertsBelow ? '' : groupsAlert()}
  ${alertsBelow ? '' : reportBanner()}
  ${installBanner()}
  ${S.demo ? '<div class="banner-demo">Modo demonstração: dados de exemplo, nada é gravado.</div>' : ''}
  ${off ? `<div class="banner-offline">${ic('cloud-off')}<span>${navigator.onLine ? 'Enviando…' : 'Sem internet. O que você marcar vai ser enviado quando a conexão voltar.'}</span></div>` : ''}
  ${extra}`;
}

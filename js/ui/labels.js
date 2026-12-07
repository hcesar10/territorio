// How a face is written for the user: street + odd/even side + "between X and Y" (never "block 1 / face A").
import { esc } from './dom.js';
import { SIDE_NAME } from '../data/faces.js';
import { sideOf } from '../data/queries.js';
import { BANDS } from '../rules/status.js';

export const faceName = (f) => `${esc(f.rua)} · lado ${SIDE_NAME[sideOf(f)]}`;
export const betweenText = (f) => (f.entre.length === 2 ? `entre ${esc(f.entre[0])} e ${esc(f.entre[1])}` : f.entre.length ? `esquina com ${esc(f.entre[0])}` : '');
/** Face badge: ÍMPAR or PAR, in the color of the time without preaching. */
export const sideBadge = (f, cls, sizeClass = '') => `<span class="face-badge ${sizeClass} ${cls}" aria-hidden="true">${sideOf(f) === 'impar' ? 'ímpar' : 'par'}</span>`;
/** Color legend (with or without the night blue). */
export const legend = (withNight = true) => `<div class="legend">${BANDS.map(([k, n, d]) => `<span><i class="${k}"></i><span><b>${n}</b><small>${d}</small></span></span>`).join('')}${withNight ? '<span><i class="at-night"></i><span><b>Para a noite</b><small>face do sol</small></span></span>' : ''}</div>`;

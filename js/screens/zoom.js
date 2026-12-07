// "Ampliar mapa": the same territory map full screen, 2x bigger (street names twice as big), with + and −;
// the faces stay tappable. A wide map lies along the long side of the screen ("Deite o celular para a esquerda").
import { territoryById } from '../data/faces.js';
import { $, app, esc, sheetOpen } from '../ui/dom.js';
import { ic } from '../ui/icons.js';
import { onClick } from '../ui/actions.js';
import { mapSvg } from './map-svg.js';

let zoom = null; // { tId, level, rotated, portrait }: rotated = wide map lying along the long side of the screen (the person turns the phone sideways)
const LEVELS = [1, 1.5, 2, 2.5, 3, 4];
export const zoomOpen = () => !!zoom;

function drawZoom(recenter = false) {
  let el = document.getElementById('zoom');
  if (!zoom) { el?.remove(); document.body.classList.remove('with-zoom'); return; }
  const t = territoryById(zoom.tId);
  if (!t) { zoom = null; return drawZoom(); }
  if (!el) { el = document.createElement('div'); el.id = 'zoom'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `Mapa ampliado do ${t.nome}`); document.body.append(el); }
  const prevBody = el.querySelector('.zoom-body'), scroll = prevBody && !recenter ? [prevBody.scrollLeft, prevBody.scrollTop] : null;
  el.innerHTML = `<div class="zoom-top"><b title="${esc(t.nome)}">${esc(t.nome.replace(/^Território /, 'Terr. '))}</b><div class="zoom-buttons">
      <button class="round big sign" data-zoom="-1" aria-label="Diminuir" ${zoom.level <= LEVELS[0] ? 'disabled' : ''}>−</button>
      <button class="round big sign" data-zoom="1" aria-label="Aumentar" ${zoom.level >= LEVELS[LEVELS.length - 1] ? 'disabled' : ''}>+</button>
      <button class="round big" data-zoom-rotate aria-pressed="${!!zoom.rotated}" aria-label="${zoom.rotated ? 'Desvirar o mapa' : 'Virar o mapa de lado'}">${ic('rotate')}</button>
      <button class="btn" data-zoom-close>Fechar</button></div></div>
    ${zoom.rotated ? `<div class="zoom-hint">${ic('rotate')} Deite o celular para a esquerda para ler</div>` : ''}
    <div class="zoom-body"></div>`;
  document.body.classList.add('with-zoom');
  const c = el.querySelector('.zoom-body'), svg = mapSvg(t, zoom.level);
  if (zoom.rotated) {
    // lying: the long side of the map takes the screen height (level 1 = whole territory); the drawing is the same, only rotated 90°
    const [, , vw, vh] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    const base = Math.min(c.clientHeight - 24, (c.clientWidth - 24) * vw / vh); // nível 1: o desenho inteiro (com os nomes) cabe
    const wd = zoom.level * base, hd = wd * vh / vw;
    c.innerHTML = `<div class="zoom-map rotated" style="width:${hd}px;height:${wd}px"><div class="zoom-turn" style="width:${wd}px;transform:translateX(${hd}px) rotate(90deg)">${svg}</div></div>`;
  } else {
    // upright (or phone sideways without rotation): level 1 = the whole drawing fits in the width AND the height
    const [, , vw, vh] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    const base = Math.min(c.clientWidth - 24, (c.clientHeight - 24) * vw / vh);
    c.innerHTML = `<div class="zoom-map" style="width:${zoom.level * base + 24}px">${svg}</div>`;
  }
  // zoomed: strokes and outlines 30% thinner (the letters grow with the drawing; the stroke does not need to)
  const sv = c.querySelector('svg.map'), kk = parseFloat(sv?.style.getPropertyValue('--k'));
  if (kk) sv.style.setProperty('--k', (kk * 0.7).toFixed(3));
  if (scroll) { c.scrollLeft = scroll[0]; c.scrollTop = scroll[1]; return; }
  // opens with the blocks in the middle of the screen (not the middle of the drawing, which includes squares and margin names)
  c.scrollLeft = (c.scrollWidth - c.clientWidth) / 2; c.scrollTop = (c.scrollHeight - c.clientHeight) / 2;
  const qs = [...c.querySelectorAll('.block')].map((q) => q.getBoundingClientRect()), cr = c.getBoundingClientRect();
  if (qs.length) {
    c.scrollLeft += (Math.min(...qs.map((r) => r.left)) + Math.max(...qs.map((r) => r.right))) / 2 - (cr.left + cr.width / 2);
    c.scrollTop += (Math.min(...qs.map((r) => r.top)) + Math.max(...qs.map((r) => r.bottom))) / 2 - (cr.top + cr.height / 2);
  }
}
/** Does it fit bigger lying down? (phone upright and map wider than tall, so rotating grows the drawing by at least 15%) */
function lyingFitsBetter(vb) {
  if (!vb || innerHeight <= innerWidth) return false;
  const W = innerWidth - 24, H = innerHeight - 140;
  return Math.min(H / vb.width, W / vb.height) > 1.15 * Math.min(W / vb.width, H / vb.height);
}
function changeZoom(step) {
  const c = document.querySelector('#zoom .zoom-body'), i = LEVELS.indexOf(zoom.level), updated = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, i + step))];
  const cx = c ? (c.scrollLeft + c.clientWidth / 2) / c.scrollWidth : 0.5, cy = c ? (c.scrollTop + c.clientHeight / 2) / c.scrollHeight : 0.5;
  zoom.level = updated; drawZoom();
  const d = document.querySelector('#zoom .zoom-body'); d.scrollLeft = cx * d.scrollWidth - d.clientWidth / 2; d.scrollTop = cy * d.scrollHeight - d.clientHeight / 2; // keeps the center
}
/** After each screen render: left the territory, close the zoom; otherwise redraw it (the data may have changed). */
export function afterRender(name, arg) {
  if (zoom && (name !== 'mapa' || arg !== zoom.tId)) zoom = null;
  drawZoom();
}

// the screen turned (browser without portrait lock): the zoom is redone for the new position
addEventListener('resize', () => {
  if (!zoom || (innerHeight > innerWidth) === zoom.portrait) return;
  zoom.portrait = innerHeight > innerWidth;
  zoom.rotated = lyingFitsBetter($('.map-card svg.map', app)?.viewBox.baseVal); zoom.level = zoom.rotated || !zoom.portrait ? 1 : 2; drawZoom(true); // in landscape level 1 already takes the whole width
});
// Esc closes the zoom (unless a sheet was open on top: then Esc closes only the sheet)
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !sheetOpen() && zoom) { zoom = null; drawZoom(); } });

onClick('[data-zoom-open]', (el) => {
  const tz = territoryById(el.dataset.zoomOpen), mapBox = $('.map-card svg.map', app)?.viewBox.baseVal;
  const wide = lyingFitsBetter(mapBox);
  zoom = { tId: tz.id, level: wide || innerWidth > innerHeight ? 1 : 2, rotated: wide, portrait: innerHeight > innerWidth }; drawZoom(true);
  if (wide) { document.querySelector('#zoom [data-zoom-close]')?.focus(); return; }
  // fit the useful height: if there is room above and below, enlarge (up to 3x)
  const c = document.querySelector('#zoom .zoom-body'), m = c?.querySelector('svg.map');
  if (c && m) { const ideal = 2 * (c.clientHeight * 0.9) / m.getBoundingClientRect().height; const nv = [...LEVELS].reverse().find((n) => n <= Math.min(3, ideal)) || 2; if (nv > 2) { zoom.level = nv; drawZoom(true); } } // de novo no meio, no tamanho novo
  document.querySelector('#zoom [data-zoom-close]')?.focus();
});
onClick('[data-zoom]', (el) => changeZoom(Number(el.dataset.zoom)));
onClick('[data-zoom-rotate]', () => { zoom.rotated = !zoom.rotated; zoom.level = zoom.rotated ? 1 : 2; drawZoom(true); document.querySelector('#zoom [data-zoom-rotate]')?.focus(); });
onClick('[data-zoom-close]', () => { const id = zoom?.tId; zoom = null; drawZoom(); document.querySelector(`[data-zoom-open="${id}"]`)?.focus(); });

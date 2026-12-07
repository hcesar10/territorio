// "Ampliar mapa": o mesmo mapa do território em tela cheia, 2x maior (nomes de rua com o dobro do tamanho), com + e −;
// as faces continuam tocáveis. Mapa largo deita no comprido da tela ("Deite o celular para a esquerda").
import { territorio } from '../dados/faces.js';
import { $, app, esc, folhaAberta } from '../ui/dom.js';
import { ic } from '../ui/icones.js';
import { aoClicar } from '../ui/acoes.js';
import { mapaSVG } from './mapa-svg.js';

let zoom = null; // { tId, nivel, girado, retrato }: girado = mapa largo deitado no comprido da tela (a pessoa vira o celular de lado)
const NIVEIS = [1, 1.5, 2, 2.5, 3, 4];
export const zoomAberto = () => !!zoom;

function desenharZoom(centrar = false) {
  let el = document.getElementById('zoom');
  if (!zoom) { el?.remove(); document.body.classList.remove('com-zoom'); return; }
  const t = territorio(zoom.tId);
  if (!t) { zoom = null; return desenharZoom(); }
  if (!el) { el = document.createElement('div'); el.id = 'zoom'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `Mapa ampliado do ${t.nome}`); document.body.append(el); }
  const corpoAntes = el.querySelector('.zoom-corpo'), rol = corpoAntes && !centrar ? [corpoAntes.scrollLeft, corpoAntes.scrollTop] : null;
  el.innerHTML = `<div class="zoom-topo"><b title="${esc(t.nome)}">${esc(t.nome.replace(/^Território /, 'Terr. '))}</b><div class="zoom-botoes">
      <button class="redondo grande sinal" data-zoom="-1" aria-label="Diminuir" ${zoom.nivel <= NIVEIS[0] ? 'disabled' : ''}>−</button>
      <button class="redondo grande sinal" data-zoom="1" aria-label="Aumentar" ${zoom.nivel >= NIVEIS[NIVEIS.length - 1] ? 'disabled' : ''}>+</button>
      <button class="redondo grande" data-zoom-girar aria-pressed="${!!zoom.girado}" aria-label="${zoom.girado ? 'Desvirar o mapa' : 'Virar o mapa de lado'}">${ic('girar')}</button>
      <button class="botao" data-zoom-fechar>Fechar</button></div></div>
    ${zoom.girado ? `<div class="zoom-dica">${ic('girar')} Deite o celular para a esquerda para ler</div>` : ''}
    <div class="zoom-corpo"></div>`;
  document.body.classList.add('com-zoom');
  const c = el.querySelector('.zoom-corpo'), svg = mapaSVG(t, zoom.nivel);
  if (zoom.girado) {
    // deitado: o comprido do mapa ocupa a altura da tela (nível 1 = território inteiro); o desenho é o mesmo, só girado 90°
    const [, , vw, vh] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    const base = Math.min(c.clientHeight - 24, (c.clientWidth - 24) * vw / vh); // nível 1: o desenho inteiro (com os nomes) cabe
    const wd = zoom.nivel * base, hd = wd * vh / vw;
    c.innerHTML = `<div class="zoom-mapa girado" style="width:${hd}px;height:${wd}px"><div class="zoom-giro" style="width:${wd}px;transform:translateX(${hd}px) rotate(90deg)">${svg}</div></div>`;
  } else {
    // em pé (ou celular deitado sem giro): nível 1 = o desenho inteiro cabe na largura E na altura
    const [, , vw, vh] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    const base = Math.min(c.clientWidth - 24, (c.clientHeight - 24) * vw / vh);
    c.innerHTML = `<div class="zoom-mapa" style="width:${zoom.nivel * base + 24}px">${svg}</div>`;
  }
  // ampliado: traços e contornos 30% mais finos (as letras crescem junto com o desenho; o traço não precisa)
  const sv = c.querySelector('svg.mapa'), kk = parseFloat(sv?.style.getPropertyValue('--k'));
  if (kk) sv.style.setProperty('--k', (kk * 0.7).toFixed(3));
  if (rol) { c.scrollLeft = rol[0]; c.scrollTop = rol[1]; return; }
  // abre com as quadras no meio da tela (não o meio do desenho, que inclui praças e nomes da margem)
  c.scrollLeft = (c.scrollWidth - c.clientWidth) / 2; c.scrollTop = (c.scrollHeight - c.clientHeight) / 2;
  const qs = [...c.querySelectorAll('.quadra')].map((q) => q.getBoundingClientRect()), cr = c.getBoundingClientRect();
  if (qs.length) {
    c.scrollLeft += (Math.min(...qs.map((r) => r.left)) + Math.max(...qs.map((r) => r.right))) / 2 - (cr.left + cr.width / 2);
    c.scrollTop += (Math.min(...qs.map((r) => r.top)) + Math.max(...qs.map((r) => r.bottom))) / 2 - (cr.top + cr.height / 2);
  }
}
/** Deitado cabe maior? (celular em pé e mapa mais largo que alto, de modo que girar aumenta o desenho em pelo menos 15%) */
function deitarMelhor(vb) {
  if (!vb || innerHeight <= innerWidth) return false;
  const W = innerWidth - 24, H = innerHeight - 140;
  return Math.min(H / vb.width, W / vb.height) > 1.15 * Math.min(W / vb.width, H / vb.height);
}
function mudarZoom(passo) {
  const c = document.querySelector('#zoom .zoom-corpo'), i = NIVEIS.indexOf(zoom.nivel), novo = NIVEIS[Math.max(0, Math.min(NIVEIS.length - 1, i + passo))];
  const cx = c ? (c.scrollLeft + c.clientWidth / 2) / c.scrollWidth : 0.5, cy = c ? (c.scrollTop + c.clientHeight / 2) / c.scrollHeight : 0.5;
  zoom.nivel = novo; desenharZoom();
  const d = document.querySelector('#zoom .zoom-corpo'); d.scrollLeft = cx * d.scrollWidth - d.clientWidth / 2; d.scrollTop = cy * d.scrollHeight - d.clientHeight / 2; // mantém o centro
}
/** Depois de cada desenho da tela: saiu do território, fecha o ampliado; senão redesenha (os dados podem ter mudado). */
export function depoisDeDesenhar(nome, arg) {
  if (zoom && (nome !== 'mapa' || arg !== zoom.tId)) zoom = null;
  desenharZoom();
}

// virou a tela (navegador sem trava de retrato): o ampliado se refaz para a posição nova
addEventListener('resize', () => {
  if (!zoom || (innerHeight > innerWidth) === zoom.retrato) return;
  zoom.retrato = innerHeight > innerWidth;
  zoom.girado = deitarMelhor($('.mapa-cartao svg.mapa', app)?.viewBox.baseVal); zoom.nivel = zoom.girado || !zoom.retrato ? 1 : 2; desenharZoom(true); // em paisagem o nível 1 já ocupa a largura toda
});
// Esc fecha o ampliado (se não havia uma folha aberta por cima: aí o Esc fecha só a folha)
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !folhaAberta() && zoom) { zoom = null; desenharZoom(); } });

aoClicar('[data-ampliar]', (el) => {
  const tz = territorio(el.dataset.ampliar), caixa = $('.mapa-cartao svg.mapa', app)?.viewBox.baseVal;
  const largo = deitarMelhor(caixa);
  zoom = { tId: tz.id, nivel: largo || innerWidth > innerHeight ? 1 : 2, girado: largo, retrato: innerHeight > innerWidth }; desenharZoom(true);
  if (largo) { document.querySelector('#zoom [data-zoom-fechar]')?.focus(); return; }
  // enquadra na altura útil: se sobra espaço em cima e embaixo, aumenta (até 3x)
  const c = document.querySelector('#zoom .zoom-corpo'), m = c?.querySelector('svg.mapa');
  if (c && m) { const ideal = 2 * (c.clientHeight * 0.9) / m.getBoundingClientRect().height; const nv = [...NIVEIS].reverse().find((n) => n <= Math.min(3, ideal)) || 2; if (nv > 2) { zoom.nivel = nv; desenharZoom(true); } } // de novo no meio, no tamanho novo
  document.querySelector('#zoom [data-zoom-fechar]')?.focus();
});
aoClicar('[data-zoom]', (el) => mudarZoom(Number(el.dataset.zoom)));
aoClicar('[data-zoom-girar]', () => { zoom.girado = !zoom.girado; zoom.nivel = zoom.girado ? 1 : 2; desenharZoom(true); document.querySelector('#zoom [data-zoom-girar]')?.focus(); });
aoClicar('[data-zoom-fechar]', () => { const id = zoom?.tId; zoom = null; desenharZoom(); document.querySelector(`[data-ampliar="${id}"]`)?.focus(); });

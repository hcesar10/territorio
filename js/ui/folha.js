// Avisos rápidos (somem sozinhos) e a folha de baixo (janela modal das perguntas e detalhes).
import { app, sobre, avisos } from './dom.js';

export function avisar(txt, tipo = '') {
  const el = document.createElement('div');
  el.className = `aviso ${tipo}`;
  el.textContent = txt;
  avisos.append(el);
  setTimeout(() => el.classList.add('sai'), 3200);
  setTimeout(() => el.remove(), 3600);
}
export const limparAvisos = () => { avisos.innerHTML = ''; };

let voltarFoco = null; // botão que abriu a folha: o foco volta para ele (ou para o equivalente, se a tela se redesenhou)
/** Abre a folha com o HTML dado; aoAbrir(el) prende os eventos dos botões dela. */
export function folha(html, aoAbrir) {
  const ativo = document.activeElement;
  if (ativo && app.contains(ativo)) { const at = [...ativo.attributes].find((x) => x.name.startsWith('data-')); voltarFoco = at ? `[${at.name}="${CSS.escape(at.value)}"]` : null; }
  sobre.innerHTML = `<div class="fundo" data-fechar></div><div class="folha" role="dialog" aria-modal="true"><div class="pega"></div>${html}</div>`;
  sobre.className = 'aberto';
  sobre.querySelectorAll('[data-fechar]').forEach((b) => b.addEventListener('click', fechar));
  aoAbrir?.(sobre);
  (sobre.querySelector('[autofocus]') || sobre.querySelector('button:not([data-fechar])') || sobre.querySelector('.folha button'))?.focus(); // [autofocus] = the field to type in
}
export function fechar() {
  const sel = voltarFoco; voltarFoco = null;
  if (sel) setTimeout(() => { const at = document.activeElement; if (!sobre.className && (!at || at === document.body || sobre.contains(at))) app.querySelector(sel)?.focus(); }, 60);
  sobre.className = ''; setTimeout(() => { if (!sobre.className) sobre.innerHTML = ''; }, 220);
}

// Tab não sai da folha aberta (ela é modal)
sobre.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab' || !sobre.className) return;
  const fs = [...sobre.querySelectorAll('.folha button:not([disabled]), .folha input:not([disabled]), .folha textarea, .folha select, .folha a[href]')];
  if (!fs.length) return;
  const i = fs.indexOf(document.activeElement);
  if (e.shiftKey && i <= 0) { e.preventDefault(); fs[fs.length - 1].focus(); } else if (!e.shiftKey && i === fs.length - 1) { e.preventDefault(); fs[0].focus(); }
});
document.addEventListener('focusin', (e) => { if (sobre.className && !sobre.contains(e.target) && !document.getElementById('zoom')?.contains(e.target)) (sobre.querySelector('.folha button') || sobre.querySelector('.folha'))?.focus(); });
// Esc fecha só a camada de cima: a folha marca a tecla como usada (defaultPrevented) e o mapa ampliado
// ou o mapa completo por baixo dela continuam abertos.
addEventListener('keydown', (e) => { if (e.key === 'Escape' && sobre.className) { e.preventDefault(); fechar(); } });

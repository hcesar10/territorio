// Cliques da página: cada módulo registra os botões dele (por atributo data-*) e um único ouvinte no documento
// distribui. As telas são HTML redesenhado a cada mudança, então prender evento em cada botão não sobreviveria.
// Regras: cada seletor pertence a um módulo só (sem dois donos para o mesmo botão), e cliques dentro da
// folha de baixo não passam por aqui (a folha prende os eventos dela ao abrir).
import { sobre } from './dom.js';

const cliques = [];
let todos = '';
/** fn(el, evento) roda quando a pessoa toca no elemento mais próximo que casa com o seletor. */
export function aoClicar(seletor, fn) {
  cliques.push([seletor, fn]);
  todos = cliques.map(([s]) => s).join(',');
}
document.addEventListener('click', (e) => {
  const el = todos && e.target.closest(todos);
  if (!el || sobre.contains(el)) return;
  for (const [s, fn] of cliques) if (el.matches(s)) { fn(el, e); return; }
});

const teclaveis = [];
/** Elementos que não são <button> mas fazem papel de botão (role=button no SVG): Enter e Espaço tocam neles. */
export function comTeclado(seletor) { teclaveis.push(seletor); }
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && teclaveis.some((s) => e.target.matches?.(s))) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
});

/** Formulário enviado (o envio de verdade, que recarregaria a página, nunca acontece). */
export function aoEnviar(seletor, fn) {
  document.addEventListener('submit', (e) => { const f = e.target.closest(seletor); if (!f) return; e.preventDefault(); fn(f, e); });
}
/** Campo mudou (checkbox, select). */
export function aoAlterar(seletor, fn) {
  document.addEventListener('change', (e) => { const el = e.target.closest(seletor); if (el) fn(el, e); });
}

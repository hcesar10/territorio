// Raízes da página (index.html) e o escape de texto para HTML.
export const $ = (s, r = document) => r.querySelector(s);
export const app = $('#app'), abas = $('#abas'), sobre = $('#sobre'), avisos = $('#avisos');
/** Texto vindo de dado (nome, rua...) vira texto seguro dentro do HTML. */
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Tem uma folha de baixo aberta? */
export const folhaAberta = () => !!sobre.className;

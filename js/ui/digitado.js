// O que a pessoa está digitando sobrevive quando a tela se redesenha (internet caiu/voltou, chegou dado novo)
// e quando o app recarrega para uma versão nova (recursos/versao.js guarda isto no sessionStorage).
import { app } from './dom.js';

const chave = (el) => `${el.form.dataset.chave || el.form.dataset.form}:${el.name || el.id}`;
const campos = () => app.querySelectorAll('form[data-form] input, form[data-form] select');

export function guardarDigitado() {
  const g = { campos: {}, foco: null, botao: null };
  // botão com foco (mês, visão, grupo...): volta para o equivalente depois do redesenho
  const ativo = document.activeElement;
  if (ativo && app.contains(ativo) && ativo.tagName === 'BUTTON') {
    const at = [...ativo.attributes].find((x) => x.name.startsWith('data-') && x.name !== 'data-fechar');
    if (at) g.botao = `button[${at.name}="${CSS.escape(at.value)}"]`;
  }
  campos().forEach((el) => {
    const k = chave(el);
    g.campos[k] = el.type === 'checkbox' ? el.checked : el.value;
    if (el === document.activeElement) g.foco = { k, ini: el.selectionStart, fim: el.selectionEnd };
  });
  return g;
}
export function devolverDigitado(g) {
  campos().forEach((el) => {
    const k = chave(el);
    if (!(k in g.campos)) return;
    if (el.type === 'checkbox') el.checked = g.campos[k]; else el.value = g.campos[k];
    if (g.foco?.k === k) { el.focus(); try { el.setSelectionRange(g.foco.ini, g.foco.fim); } catch { /* campo sem seleção */ } }
  });
  if (g.botao && (!document.activeElement || document.activeElement === document.body)) app.querySelector(g.botao)?.focus({ preventScroll: true });
}
/** A tela atual tem algum campo que estava guardado em g? */
export const temCampoDe = (g) => [...campos()].some((el) => chave(el) in g.campos);

// Relatório do mês: janela de envio. Regra pura: testada em ../../../testes.
// A janela é garantida pela tela, não pelo servidor.
import { mesDe } from './datas.js';

/** Dia em que o envio abre (vale o mês que está acabando) e o último dia para mandar (vale o mês anterior). */
export const ABRE = 25, FECHA = 5;

/**
 * Só do dia 25 ao dia 5. De 1 a 5 vale o mês anterior; de 25 ao fim, o mês que está acabando.
 * Do dia 6 ao 24 o envio fica fechado (mes = o que acabou de fechar, proximo = o que abre no dia 25).
 */
export function janelaRelatorio(h) {
  const d = h.getDate(), y = h.getFullYear(), m = h.getMonth();
  if (d >= ABRE) return { aberta: true, mes: mesDe(new Date(y, m, 1)), ate: new Date(y, m + 1, FECHA) };
  if (d <= FECHA) return { aberta: true, mes: mesDe(new Date(y, m - 1, 1)), ate: new Date(y, m, FECHA) };
  return { aberta: false, mes: mesDe(new Date(y, m - 1, 1)), proximo: mesDe(new Date(y, m, 1)), abre: new Date(y, m, ABRE), ate: new Date(y, m + 1, FECHA) };
}
/** Meses que o chefe escolhe na visão do grupo: o anterior (padrão) e o atual. */
export const mesesDoRelatorio = (h) => [mesDe(new Date(h.getFullYear(), h.getMonth() - 1, 1)), mesDe(h)];

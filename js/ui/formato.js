// Datas e números escritos para quem lê ("hoje", "há 3 dias", "2 faces").
import { dias } from '../regras/datas.js';

export const dataCurta = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', ...(d.getFullYear() !== new Date().getFullYear() ? { year: '2-digit' } : {}) });
export function quando(d) {
  const n = dias(d);
  if (n == null) return 'nunca registrada';
  if (n === 0) return 'hoje';
  if (n === 1) return 'ontem';
  return `${dataCurta(d)} · ${n} dias`;
}
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
export const haQuanto = (d) => { const n = dias(d); return n === 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`; };
export const relativo = (d) => { const n = dias(d); return n === 0 ? 'hoje' : n === 1 ? 'ontem' : `${n} dias atrás`; };

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** 'AAAA-MM' → 'março'. */
export const nomeMes = (m) => MESES[Number(m.slice(5, 7)) - 1];
/** 'AAAA-MM' → 'Março'. */
export const Mes = (m) => nomeMes(m)[0].toUpperCase() + nomeMes(m).slice(1);
export const diaMes = (d) => `${d.getDate()} de ${MESES[d.getMonth()]}`;

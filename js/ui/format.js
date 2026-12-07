// Dates and numbers written for the reader ("hoje", "há 3 dias", "2 faces").
import { daysSince } from '../rules/dates.js';

export const shortDate = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', ...(d.getFullYear() !== new Date().getFullYear() ? { year: '2-digit' } : {}) });
export function whenText(d) {
  const n = daysSince(d);
  if (n == null) return 'nunca registrada';
  if (n === 0) return 'hoje';
  if (n === 1) return 'ontem';
  return `${shortDate(d)} · ${n} dias`;
}
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const agoText = (d) => { const n = daysSince(d); return n === 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`; };
export const relativeDay = (d) => { const n = daysSince(d); return n === 0 ? 'hoje' : n === 1 ? 'ontem' : `${n} dias atrás`; };

export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** 'YYYY-MM' → 'março'. */
export const monthName = (m) => MONTHS[Number(m.slice(5, 7)) - 1];
/** 'YYYY-MM' → 'Março'. */
export const monthTitle = (m) => monthName(m)[0].toUpperCase() + monthName(m).slice(1);
export const dayMonth = (d) => `${d.getDate()} de ${MONTHS[d.getMonth()]}`;

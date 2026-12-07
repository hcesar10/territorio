// Datas. Regras puras (sem tela, sem banco): testadas em ../../../testes.

export const DIA = 864e5;
export const inicioDoDia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
/** Dias inteiros desde a data (0 = hoje; nunca negativo), ou null sem data. */
export const dias = (d, agora = new Date()) => (d ? Math.max(0, Math.floor((inicioDoDia(agora) - inicioDoDia(d)) / DIA)) : null);
/** 'AAAA-MM' (chave do mês do relatório). */
export const mesDe = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
/** 'AAAA-MM-DD' no fuso do aparelho (valor do <input type="date">). */
export const chaveDia = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const deChaveDia = (k) => { const [a, m, d] = k.split('-').map(Number); return new Date(a, m - 1, d); };
/** Segunda-feira da semana da data, à meia-noite. */
export const inicioSemana = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

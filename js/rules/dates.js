// Dates. Pure rules (no screen, no database): tested in ../../../tests.

export const DAY = 864e5;
export const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
/** Whole days since the date (0 = today; never negative), or null without a date. */
export const daysSince = (d, now = new Date()) => (d ? Math.max(0, Math.floor((startOfDay(now) - startOfDay(d)) / DAY)) : null);
/** 'YYYY-MM' (key of the report month). */
export const monthOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
/** 'YYYY-MM-DD' in the device time zone (value of <input type="date">). */
export const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromDayKey = (k) => { const [a, m, d] = k.split('-').map(Number); return new Date(a, m - 1, d); };
/** Monday of the date's week, at midnight. */
export const startOfWeek = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

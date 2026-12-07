// Monthly report: sending window. Pure rule: tested in ../../../tests.
// The window is enforced by the screen, not by the server.
import { monthOf } from './dates.js';

/** Day the sending opens (for the month that is ending) and the last day to send (for the previous month). */
export const OPEN_DAY = 25, CLOSE_DAY = 5;

/**
 * Only from day 25 to day 5. From 1 to 5 it is the previous month; from 25 to the end, the month that is ending.
 * From day 6 to 24 the sending is closed (month = the one that just closed, next = the one that opens on day 25).
 */
export function reportWindow(h) {
  const d = h.getDate(), y = h.getFullYear(), m = h.getMonth();
  if (d >= OPEN_DAY) return { open: true, month: monthOf(new Date(y, m, 1)), until: new Date(y, m + 1, CLOSE_DAY) };
  if (d <= CLOSE_DAY) return { open: true, month: monthOf(new Date(y, m - 1, 1)), until: new Date(y, m, CLOSE_DAY) };
  return { open: false, month: monthOf(new Date(y, m - 1, 1)), next: monthOf(new Date(y, m, 1)), opensOn: new Date(y, m, OPEN_DAY), until: new Date(y, m + 1, CLOSE_DAY) };
}
/** Months the chefe picks in the group view: the previous one (default) and the current one. */
export const reportMonths = (h) => [monthOf(new Date(h.getFullYear(), h.getMonth() - 1, 1)), monthOf(h)];

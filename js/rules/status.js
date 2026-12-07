// Traffic light of the faces (colors chosen for older people). Pure rule: tested in ../../../tests.
import { daysSince } from './dates.js';

/** By the time since the last time: up to 15 days red (do not work), 16 to 30 yellow, over 30 green (may work); no record, gray. */
export function ageBand(face, now = new Date()) {
  const n = daysSince(face?.ultima, now);
  if (n == null) return 'never';
  return n <= 15 ? 'recent' : n <= 30 ? 'soon' : 'workable';
}
/** [class, name, explanation], in legend order. */
export const BANDS = [['workable', 'Pode trabalhar', 'mais de 30 dias'], ['soon', 'Quase', '16 a 30 dias'], ['recent', 'Não trabalhe', 'até 15 dias'], ['never', 'Sem registro', 'zerado']];

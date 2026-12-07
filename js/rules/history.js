// Assignment history of each territory: which group had it, from when to when, and how it ended.
// Pure rule (tested in ../../../tests). The source is the records the app writes when assigning and recalling:
//   { acao: 'designado', territorio, para, em }  ·  { acao: 'revogado', territorio, de, em }

/**
 * Periods of ONE territory, newest first:
 *   { group, since (Date|null), until (Date|null), end: 'recalled' | 'passed' | null, to?, current }
 * current = it is today's assignment (registry.designacoes). An assignment made before records existed
 * shows with the registry date; a recall without the assign record shows with since = null.
 */
export function periodsOfTerritory(records, current = null) {
  const items = [...records].sort((a, b) => a.em - b.em);
  const periods = [];
  let openPeriod = null;
  for (const r of items) {
    if (r.acao === 'designado') {
      if (openPeriod) Object.assign(openPeriod, { until: r.em, end: 'passed', to: r.para });
      openPeriod = { group: r.para, since: r.em, until: null, end: null, current: false };
      periods.push(openPeriod);
    } else if (r.acao === 'revogado') {
      if (openPeriod) { Object.assign(openPeriod, { until: r.em, end: 'recalled' }); openPeriod = null; }
      else periods.push({ group: r.de || '', since: null, until: r.em, end: 'recalled', current: false });
    }
  }
  if (current) {
    if (openPeriod && openPeriod.group === current.grupo) openPeriod.current = true;
    else periods.push({ group: current.grupo, since: current.desde || null, until: null, end: null, current: true });
  }
  return periods.reverse();
}

/** Every territory at once: { <territory id>: periods }. */
export function historyByTerritory(records, assignmentMap = {}) {
  const placeLabel = {};
  for (const r of records) if (r.territorio != null) (placeLabel[r.territorio] ||= []).push(r);
  const ids = new Set([...Object.keys(placeLabel), ...Object.keys(assignmentMap)]);
  return Object.fromEntries([...ids].map((id) => [id, periodsOfTerritory(placeLabel[id] || [], assignmentMap[id] || null)]));
}

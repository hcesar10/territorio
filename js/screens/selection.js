// "Marcar as faces feitas hoje": the faces tapped while the chefe records the day on the territory.
// It has its own module because the territory screen and the map drawing read the same state.
import { atNight } from '../data/queries.js';

export const selection = {
  faces: null, // Set of the tapped faces (null = not marking)
  mode: 'done', // 'done' (everyone) and then 'night' (chefe: sun faces)
  fixed: new Set(), // in night mode: the ones just done and the ones already at night (they do not change)
};
/** Class of the face while recording the day. */
export function selectionClass(id) {
  if (selection.fixed.has(id)) return atNight(id) ? 'at-night fixed' : 'done-today fixed';
  if (selection.faces.has(id)) return selection.mode === 'done' ? 'done-today' : 'at-night';
  return 'dimmed';
}

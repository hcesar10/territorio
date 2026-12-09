// Landmarks of the PDF cards (school, supermarket, traffic light…) on the territory map. White pins with a dark symbol:
// the map colors (red, yellow, green, blue) already mean how long ago a face was worked, so the pins never use them.
// A tap shows what the place is (only the kind: the cards do not name the places). The faces are what the map is for:
// only the middle of the pin head takes the tap (landmarkHitsSvg); the rest of the pin lets the tap through to the face under it.
import { LANDMARKS } from '../data/landmarks.js';
import { onClick, keyboardClickable } from '../ui/actions.js';
import { toast } from '../ui/sheet.js';

export const LANDMARK_NAME = {
  gym: 'Academia', daycare: 'Creche', supermarket: 'Supermercado', 'traffic-light': 'Semáforo',
  'building-supplies': 'Material de construção', 'gas-station': 'Posto de gasolina', bakery: 'Padaria', school: 'Escola',
  'soccer-field': 'Campo de futebol', 'snack-bar': 'Lanchonete', 'pet-shop': 'Pet shop', stationery: 'Papelaria', 'auto-repair': 'Oficina mecânica',
};

// symbols drawn in a 24-unit box; the head of the pin is the circle of radius 10 around (12, 12). g = filled, s = stroked
const SYMBOL = {
  gym: '<rect class="g" x="7.5" y="11" width="9" height="2"/><rect class="g" x="6" y="8.5" width="2" height="7" rx=".6"/><rect class="g" x="16" y="8.5" width="2" height="7" rx=".6"/><rect class="g" x="4.4" y="10" width="1.6" height="4" rx=".5"/><rect class="g" x="18" y="10" width="1.6" height="4" rx=".5"/>',
  daycare: '<circle class="g" cx="12" cy="8.2" r="2.3"/><path class="g" d="M7 11.4q5 2.4 10 0l.6 1.4q-1.8 1-3.3 1.3v3.6h-4.6v-3.6q-1.5-.3-3.3-1.3z"/>',
  supermarket: '<path class="s" d="M5.5 7.4h2l1.7 6.6h6.9l1.5-4.9h-9.5"/><circle class="g" cx="10" cy="16.4" r="1.2"/><circle class="g" cx="15.4" cy="16.4" r="1.2"/>',
  'building-supplies': '<rect class="g" x="5.6" y="6.8" width="6" height="2.8" rx=".4"/><rect class="g" x="12.4" y="6.8" width="6" height="2.8" rx=".4"/><rect class="g" x="5.6" y="10.6" width="2.6" height="2.8" rx=".4"/><rect class="g" x="9" y="10.6" width="6" height="2.8" rx=".4"/><rect class="g" x="15.8" y="10.6" width="2.6" height="2.8" rx=".4"/><rect class="g" x="5.6" y="14.4" width="6" height="2.8" rx=".4"/><rect class="g" x="12.4" y="14.4" width="6" height="2.8" rx=".4"/>',
  'gas-station': '<rect class="g" x="6.4" y="6.4" width="7" height="11" rx="1"/><rect class="w" x="7.8" y="7.8" width="4.2" height="3.2" rx=".4"/><path class="s" d="M13.4 9.4h1.6l1.8 1.8v4.6a1 1 0 0 0 2 0v-6l-1.6-1.6"/>',
  bakery: '<path class="g" d="M5.6 15.6q-.4-6.6 6.4-7.4q6.8.8 6.4 7.4z"/><path class="ws" d="M9 14l1.4-3M12 14l1.4-3M15 14l1.2-2.6"/>',
  school: '<path class="g" d="M12 6.4l7.6 3.8-7.6 3.8-7.6-3.8z"/><path class="g" d="M8.2 12.6v2.8q3.8 2.2 7.6 0v-2.8l-3.8 1.9z"/><path class="s" d="M18.6 10.8v4.4"/>',
  'soccer-field': '<rect class="s" x="7.2" y="5.8" width="9.6" height="12.4" rx=".6"/><path class="s" d="M7.2 12h9.6"/><circle class="s" cx="12" cy="12" r="2"/>',
  'snack-bar': '<path class="g" d="M6.4 11q0-4.6 5.6-4.6t5.6 4.6z"/><rect class="g" x="5.8" y="12" width="12.4" height="1.9" rx=".95"/><path class="g" d="M6.4 14.8h11.2v.9q0 1.7-1.7 1.7h-7.8q-1.7 0-1.7-1.7z"/>',
  'pet-shop': '<ellipse class="g" cx="12" cy="14.6" rx="3.4" ry="2.7"/><circle class="g" cx="7.9" cy="11" r="1.5"/><circle class="g" cx="10.5" cy="8.3" r="1.5"/><circle class="g" cx="13.5" cy="8.3" r="1.5"/><circle class="g" cx="16.1" cy="11" r="1.5"/>',
  stationery: '<rect class="s" x="6.6" y="5.8" width="4.2" height="12.4" rx=".5"/><path class="s" d="M6.6 8.6h1.8M6.6 11.4h1.8M6.6 14.2h1.8"/><path class="g" d="M13.4 6h3.8v9.4l-1.9 3-1.9-3z"/>',
  'auto-repair': '<path class="s thick" d="M7.4 16.6l6.4-6.4"/><circle class="g" cx="15.4" cy="8.6" r="3.2"/><rect class="w" x="14.6" y="4.6" width="1.6" height="4" transform="rotate(45 15.4 8.6)"/>',
};

/** SVG of the landmarks of territory t; scale = screen px per map unit (the pins keep the same size on every map). */
export function landmarksSvg(t, scale) {
  const list = LANDMARKS[t.id] || [];
  const h = 20 / scale, u = h / 32; // pin 20 px tall on the normal map ("Ampliar mapa" makes it bigger with the rest)
  return list.map((l) => {
    const [x, y] = l.at;
    const attrs = `class="landmark" aria-hidden="true"`; // only the picture: taps go to landmarkHitsSvg
    if (l.kind === 'traffic-light') { // no pin: a small traffic light, centered on its spot
      const s = (h * 0.75) / 24;
      return `<g ${attrs} data-kind="${l.kind}" transform="translate(${(x - 12 * s * 0.5).toFixed(1)} ${(y - 12 * s).toFixed(1)}) scale(${s.toFixed(3)})"><rect class="tl-body" x="0" y="0" width="12" height="24" rx="3"/><circle class="tl-red" cx="6" cy="5" r="2.4"/><circle class="tl-yellow" cx="6" cy="12" r="2.4"/><circle class="tl-green" cx="6" cy="19" r="2.4"/></g>`;
    }
    return `<g ${attrs} data-kind="${l.kind}" transform="translate(${(x - 12 * u).toFixed(1)} ${(y - 32 * u).toFixed(1)}) scale(${u.toFixed(3)})"><path class="pin" d="M12 31.5C9 27 2.5 19.5 2.5 12a9.5 9.5 0 0 1 19 0c0 7.5-6.5 15-9.5 19.5z"/>${SYMBOL[l.kind] || ''}</g>`;
  }).join('');
}
/** Tap spots of the landmarks: the middle of the pin head (drawn last, above the faces). */
export function landmarkHitsSvg(t, scale) {
  return landmarkObstacles(t, scale).map((o, i) => {
    const kind = LANDMARKS[t.id][i].kind;
    return `<circle class="landmark-hit" data-landmark="${kind}" role="button" tabindex="0" aria-label="${LANDMARK_NAME[kind] || 'Ponto de referência'}" cx="${o.c[0].toFixed(1)}" cy="${o.c[1].toFixed(1)}" r="${(o.r * 0.8).toFixed(1)}"/>`;
  }).join('');
}
/** Circles the street names must keep away from (the head of each pin; the traffic light). */
export function landmarkObstacles(t, scale) {
  const h = 20 / scale, u = h / 32;
  return (LANDMARKS[t.id] || []).map(({ kind, at: [x, y] }) => (kind === 'traffic-light' ? { c: [x, y], r: h * 0.42 } : { c: [x, y - 20 * u], r: 10.5 * u }));
}
/** Corners of the box the landmarks take (so the map grows to show them whole). */
export function landmarksBox(t, scale) {
  const h = 20 / scale;
  return (LANDMARKS[t.id] || []).flatMap(({ at: [x, y] }) => [[x - h * 0.4, y - h], [x + h * 0.4, y + h * 0.4]]);
}

onClick('[data-landmark]', (el) => toast(LANDMARK_NAME[el.dataset.landmark] || 'Ponto de referência'));
keyboardClickable('circle[data-landmark]');

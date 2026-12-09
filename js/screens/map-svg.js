// Drawing of a territory "from above", like on the PDF card: blocks, the colored stroke of each face and the name of
// each street once, in a free spot (or in the margin, with a guide line). Used on the territory screen and in "Ampliar mapa".
import * as S from '../data/store.js';
import { facesOf, pointsOf, SIDE_NAME, STREET_WIDTH } from '../data/faces.js';
import { canAssign, atNight, isDeleted, sideOf } from '../data/queries.js';
import { ageBand } from '../rules/status.js';
import { esc } from '../ui/dom.js';
import { selection, selectionClass } from './selection.js';
import { landmarksSvg, landmarksBox, landmarkObstacles, landmarkHitsSvg } from './landmarks.js';

/** SVG of the territory. factor: "Ampliar mapa" draws the same map bigger (the other inputs are the function's own). */
export function mapSvg(t, factor = 1, givenScale = 0, pass = 0) {
  const fs = facesOf(t), live = fs.filter((f) => !isDeleted(f.id)), drawn = canAssign() && !selection.faces ? fs : live;
  const allPoints = [...t.quadras.flatMap(pointsOf), ...(t.pracas || []).flat()];
  const streetWidth = t.rua || STREET_WIDTH; // street width on this map
  const xs = allPoints.map((p) => p[0]), ys = allPoints.map((p) => p[1]);
  const xq = t.quadras.flatMap(pointsOf).map((p) => p[0]); // scale by the blocks (a square does not change the font size)
  const k = Math.max(1, (Math.max(...xq) - Math.min(...xq)) / 420); // escala: mapa grande, traço e letra maiores
  const m = streetWidth / 2 + 12 * k;
  let x0 = Math.min(...xs) - m, y0 = Math.min(...ys) - m, w = Math.max(...xs) - x0 + m, hh = Math.max(...ys) - y0 + m;
  // how many screen px one map unit is worth (width of the map card; the SVG also stays under 62% of the height)
  const screenPx = Math.min(innerWidth || 360, 560) - 54; // screen (16+16) + map card (border and 10 px on each side)
  const scale = givenScale || Math.min(screenPx / w, (0.62 * (innerHeight || 760)) / hh); // the zoomed map uses the same drawing, only bigger (everything doubles)
  const minFont = 7.5 / scale; // no mapa normal, nenhum nome com menos de 7,5 px (o "Ampliar mapa" dobra isso)
  const squaresSvg = (t.pracas || []).map((p) => `<polygon class="square" points="${p.map((v) => v.join(',')).join(' ')}"/>`).join('');
  // the street lines of the card (edges and curves), thin and light: they give the paper's context without competing with the faces
  const streetLines = (t.ruas || []).map((l) => `<polyline class="s-line" points="${l.map((v) => v.join(',')).join(' ')}"/>`).join('');
  const blocksSvg = streetLines + squaresSvg + t.quadras.map((q) => `<polygon class="block" points="${pointsOf(q).map((v) => v.join(',')).join(' ')}"/>`).join('');
  // block thickness (≈ 2·area/perimeter): on a narrow block the "ímpar/par" does not fit and is left out (a tap shows it)
  const thickness = (P) => { let a = 0, per = 0; P.forEach((p, i) => { const q2 = P[(i + 1) % P.length]; a += p[0] * q2[1] - q2[0] * p[1]; per += Math.hypot(q2[0] - p[0], q2[1] - p[1]); }); return Math.abs(a) / per; }; // |soma| já é 2·área
  const baseFont = Math.max(minFont, Math.min(13 * k, streetWidth * 0.85));
  // the color stroke goes into the block enough for the street name (which can be taller than the street) not to touch it;
  // on a narrow block or strip, at most 30% of the thickness
  const baseInset = Math.max(5 * k, baseFont * 0.4 + 8 * k - streetWidth / 2); // com folga: a rua de dentro costuma ser um pouco mais estreita que a média
  const insetFor = (P) => Math.max(Math.min(5 * k, thickness(P) * 0.3), Math.min(baseInset, thickness(P) * 0.3));
  const lengthOf = (f) => Math.hypot(f.ate[0] - f.de[0], f.ate[1] - f.de[1]);
  const sides = [...drawn].sort((x, y) => lengthOf(y) - lengthOf(x)).map((f) => { // the short ones last = on top: they stay tappable
    const q = t.quadras.find((x) => x.id === f.q), P = pointsOf(q), c = centroid(P);
    const [a, b] = shrinkSegment(f.de, f.ate, c, k, insetFor(P));
    const marked = selection.faces ? selection.faces.has(f.id) : atNight(f.id);
    const cls = isDeleted(f.id) ? 'deleted' : selection.faces ? selectionClass(f.id) : marked ? 'at-night' : ageBand(S.faces.get(f.id));
    return `<g class="side ${cls}" data-face="${esc(f.id)}" role="button" tabindex="0" aria-label="${esc(`${f.rua}, lado ${SIDE_NAME[sideOf(f)]}`)}">
      <line class="hit" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>
      <line class="stroke" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>
</g>`; // ímpar/par is not written on the map (it only fit on a few blocks): it shows on the face sheet and in the list
  }).join('');
  // the name of each street ONCE, like on the card. First the streets that appear the most (summed length);
  // each name looks for a free spot on any side of its street; with no spot, a smaller font; otherwise it is left out (a tap shows it)
  const byStreet = new Map();
  for (const f of fs) {
    const segLen = Math.hypot(f.ate[0] - f.de[0], f.ate[1] - f.de[1]);
    if (!byStreet.has(f.rua)) byStreet.set(f.rua, { total: 0, lados: [] });
    const r = byStreet.get(f.rua); r.total += segLen; r.lados.push({ f, comp: segLen });
  }
  const slots = []; // segments of the labels already placed
  const pointSegDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1; const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)); return Math.hypot(a[0] + u * dx - p[0], a[1] + u * dy - p[1]); };
  const side = (o, p, q) => Math.sign((p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]));
  const cross = (a1, b1, a2, b2) => side(a1, b1, a2) !== side(a1, b1, b2) && side(a2, b2, a1) !== side(a2, b2, b1);
  const segDist = (a1, b1, a2, b2) => (cross(a1, b1, a2, b2) ? 0 : Math.min(pointSegDist(a1, a2, b2), pointSegDist(b1, a2, b2), pointSegDist(a2, a1, b1), pointSegDist(b2, a1, b1)));
  const cT = centroid(allPoints);
  // gap between two names: parallel ones need one font height; perpendicular, only half (the tip of one touches the middle of the other)
  const minGap = (a, b, fontSize, o) => { const u1 = [b[0] - a[0], b[1] - a[1]], u2 = [o.b[0] - o.a[0], o.b[1] - o.a[1]]; const L1 = Math.hypot(...u1) || 1, L2 = Math.hypot(...u2) || 1; const parallel = Math.abs((u1[0] * u2[0] + u1[1] * u2[1]) / (L1 * L2)) > 0.5; return parallel ? (fontSize + o.tam) * 0.55 : Math.max(fontSize, o.tam) * 0.62; };
  const edges = t.quadras.flatMap((q) => { const P = pointsOf(q); return P.map((p, i) => [p, P[(i + 1) % P.length]]); });
  const crossesBlock = (a, b) => edges.some(([p, q]) => cross(a, b, p, q));
  // a long name that does not fit: abbreviate the middle ("R. Grácia P. Molina"), instead of shrinking the font
  const LINK_WORDS = new Set(['de', 'da', 'do', 'dos', 'das', 'e']);
  const nameVariants = (n) => {
    const w2 = n.split(' '); if (w2.length <= 3) return [n];
    const mid = w2.slice(2, -1).map((x) => (LINK_WORDS.has(x.toLowerCase()) ? x : `${x[0]}.`));
    const v1 = [w2[0], w2[1], ...mid, w2[w2.length - 1]].join(' ');
    return [...new Set([n, v1])]; // only initials in the middle: no word of the name ever disappears (avoids confusion with another street)
  };
  // possible spots of a name along its own street, in order of preference
  function candidatesFor(name, r) {
    const shortName0 = abbreviate(name).replace(/^(R\. sem nome) \(.*\)$/, '$1');
    const sides = r.lados.map((l) => ({ ...l, meio: [(l.f.de[0] + l.f.ate[0]) / 2, (l.f.de[1] + l.f.ate[1]) / 2] }))
      .sort((x, y) => (y.comp - 0.15 * Math.hypot(y.meio[0] - cT[0], y.meio[1] - cT[1])) - (x.comp - 0.15 * Math.hypot(x.meio[0] - cT[0], x.meio[1] - cT[1])));
    const out = [];
    for (const shortName of nameVariants(shortName0)) { // without shrinking below the minimum: if it does not fit, abbreviate; otherwise it goes to the margin
      const half = shortName.length * baseFont * 0.31; // half the text (bold ≈ 0.62 of the font per character)
      for (const { f, comp: segLen } of sides.slice(0, 4)) {
        const q = t.quadras.find((x) => x.id === f.q), c = centroid(pointsOf(q));
        const u = [(f.ate[0] - f.de[0]) / segLen, (f.ate[1] - f.de[1]) / segLen];
        // in the middle of the street; then further on (the street goes on beyond the blocks); at last a bit to the side (over a square or block)
        const outside2 = Math.max(streetWidth / 2, baseFont * 0.4 + 1.5 * k); // afastado o bastante do traço (vale em rua de fora)
        const spots = [...[0.5, 0.35, 0.65, 0.2, 0.8, 0.05, 0.95, -0.15, 1.15, -0.3, 1.3].flatMap((fr) => [[fr, streetWidth / 2], [fr, outside2]]), // até um pouco além das quadras (mais longe parece outra rua)
          ...[0.5, 0.3, 0.7].map((fr) => [fr, streetWidth / 2 + baseFont * 1.1])];
        for (const [fr, offset] of spots) {
          const base = [f.de[0] + (f.ate[0] - f.de[0]) * fr, f.de[1] + (f.ate[1] - f.de[1]) * fr], pt = toward(base, c, -offset);
          out.push({ pt, a: [pt[0] - u[0] * half, pt[1] - u[1] * half], b: [pt[0] + u[0] * half, pt[1] + u[1] * half], tam: baseFont, ang: angle(f.de, f.ate), curto: shortName });
        }
      }
    }
    return { curto0: shortName0, lados: sides, out };
  }
  const conflicts = (c, o) => segDist(c.a, c.b, o.a, o.b) <= minGap(c.a, c.b, c.tam, o);
  // the name cannot sit on a face stroke (it hides the color, which is the main information) nor cover a small roundabout
  const strokes = live.map((f) => { const q = t.quadras.find((x) => x.id === f.q); const [a, b] = shrinkSegment(f.de, f.ate, centroid(pointsOf(q)), k, insetFor(pointsOf(q))); return { a, b }; });
  const smallSquares = (t.pracas || []).filter((pr) => { const xs3 = pr.map((p) => p[0]), ys3 = pr.map((p) => p[1]); return Math.max(Math.max(...xs3) - Math.min(...xs3), Math.max(...ys3) - Math.min(...ys3)) < streetWidth * 3; })
    .map((pr) => { const cp = centroid(pr); return { cp, raio: Math.max(...pr.map((p) => Math.hypot(p[0] - cp[0], p[1] - cp[1]))) }; });
  // nor cover a landmark pin, when its street has room for that (otherwise the name stays where it would be without the pins)
  const pins = landmarkObstacles(t, scale), clearOfPins = (c) => !avoidPins || pins.every((o) => pointSegDist(o.c, c.a, c.b) >= o.r + c.tam * 0.5);
  let avoidPins = true;
  const isClear = (c) => strokes.every((tr) => segDist(c.a, c.b, tr.a, tr.b) >= c.tam * 0.4 + 5 * k) && smallSquares.every((pq) => pointSegDist(pq.cp, c.a, c.b) >= pq.raio + c.tam * 0.45) && clearOfPins(c);
  // fine adjustment: the name sits halfway between the strokes of both sides of the street (the stroke of a thin strip goes less into the block
  // than that of the block across, so the middle of the street is not the middle between the strokes). Only if it stays free.
  const centerBetweenStrokes = (c) => {
    const ux = c.b[0] - c.a[0], uy = c.b[1] - c.a[1], L = Math.hypot(ux, uy) || 1, n = [-uy / L, ux / L];
    let above = Infinity, below = Infinity;
    for (const tr of strokes) {
      const d = segDist(c.a, c.b, tr.a, tr.b);
      if (d > c.tam * 2.5) continue;
      const side = ((tr.a[0] + tr.b[0]) / 2 - c.pt[0]) * n[0] + ((tr.a[1] + tr.b[1]) / 2 - c.pt[1]) * n[1];
      if (side > 0) above = Math.min(above, d); else below = Math.min(below, d);
    }
    if (!isFinite(above) || !isFinite(below)) return c;
    const m = Math.max(-c.tam * 0.4, Math.min(c.tam * 0.4, (above - below) / 2)), dx = n[0] * m, dy = n[1] * m;
    const updated = { ...c, pt: [c.pt[0] + dx, c.pt[1] + dy], a: [c.a[0] + dx, c.a[1] + dy], b: [c.b[0] + dx, c.b[1] + dy] };
    return slots.every((o) => !conflicts(updated, o)) && smallSquares.every((pq) => pointSegDist(pq.cp, updated.a, updated.b) >= pq.raio + c.tam * 0.45) && clearOfPins(updated) ? updated : c;
  };
  const placed = []; // names already placed on the street, with their alternative spots (for the fix-up)
  const placeLabel = (c, out) => { const slot = { a: c.a, b: c.b, tam: c.tam }; slots.push(slot); placed.push({ out, posto: slot, rot: c }); return c; };
  const streetLabels = [...byStreet.entries()].sort((x, y) => y[1].total - x[1].total).map(([name, r]) => {
    const { curto0: shortName0, lados: sides, out } = candidatesFor(name, r);
    // 1) and 2) on the street itself: first keeping away from the pins, then (no room) as if there were no pins
    const streetSpot = () => {
      // 1) a free spot on the street itself
      for (const c of out) if (isClear(c) && slots.every((o) => !conflicts(c, o))) return placeLabel({ ...centerBetweenStrokes(c), via: 'street' }, out);
      // 2) fix-up: if up to TWO placed names are in the way, they move to another free spot on their street, and this one goes in
      for (const c of out) {
        if (!isClear(c)) continue;
        const clashing = placed.filter((pl) => conflicts(c, pl.posto));
        if (!clashing.length || clashing.length > 2 || slots.some((o) => !clashing.some((pl) => pl.posto === o) && conflicts(c, o))) continue;
        const replacements = [];
        for (const pl of clashing) {
          const alt = pl.out.find((x) => isClear(x) && !conflicts(x, c) && replacements.every((n) => !conflicts(x, n)) && slots.every((o) => clashing.some((q) => q.posto === o) || !conflicts(x, o)));
          if (!alt) break;
          replacements.push(alt);
        }
        if (replacements.length !== clashing.length) continue;
        clashing.forEach((pl, i) => { Object.assign(pl.posto, { a: replacements[i].a, b: replacements[i].b, tam: replacements[i].tam }); Object.assign(pl.rot, replacements[i]); });
        return placeLabel({ ...c, via: 'swap' }, out);
      }
      return null;
    };
    let got = streetSpot();
    if (!got && pins.length) { avoidPins = false; got = streetSpot(); avoidPins = true; }
    if (got) return got;
    // 2½) short street next to a square: the name goes inside the square (on one or two lines), as maps do
    for (const pr of t.pracas || []) {
      const xs2 = pr.map((p) => p[0]), ys2 = pr.map((p) => p[1]), lx = Math.max(...xs2) - Math.min(...xs2), ly = Math.max(...ys2) - Math.min(...ys2), cp = centroid(pr);
      if (!sides.some(({ f }) => Math.min(...pr.map((p) => pointSegDist(p, f.de, f.ate))) < streetWidth * 1.5)) continue; // the square touches this street
      const words = shortName0.split(' '), mid = Math.ceil(words.length / 2);
      for (const lines of [[shortName0], [words.slice(0, mid).join(' '), words.slice(mid).join(' ')]]) {
        // inside the square the font may go down to the minimum to fit (it may go a bit past the edge, over the street itself)
        const squareFont = Math.min(baseFont, (lx * 1.45) / (Math.max(...lines.map((l) => l.length)) * 0.62), (ly * 0.96) / (lines.length * 1.15));
        if (squareFont < minFont * 0.97) continue; // rounding tolerance
        const segs = lines.map((l, i) => { const y = cp[1] + (i - (lines.length - 1) / 2) * squareFont * 1.15, m2 = l.length * squareFont * 0.31; return { a: [cp[0] - m2, y], b: [cp[0] + m2, y], tam: squareFont }; });
        if (segs.every((sg) => slots.every((o) => !conflicts(sg, o)))) {
          segs.forEach((sg) => slots.push(sg));
          return { pt: cp, a: segs[0].a, b: segs.at(-1).b, tam: squareFont, ang: '0', curto: lines.join(' '), linhas: lines, via: 'square' };
        }
      }
    }
    // 3) no spot on the street: the name goes to the map margin, with a thin line to the street (like paper maps)
    const { f: fl } = sides[0];
    const ql = t.quadras.find((x) => x.id === fl.q), target = toward([(fl.de[0] + fl.ate[0]) / 2, (fl.de[1] + fl.ate[1]) / 2], centroid(pointsOf(ql)), -streetWidth / 2);
    const bq = t.quadras.flatMap(pointsOf), bx0 = Math.min(...bq.map((p) => p[0])), bx1 = Math.max(...bq.map((p) => p[0])), by0 = Math.min(...bq.map((p) => p[1])), by1 = Math.max(...bq.map((p) => p[1]));
    const marginFont = baseFont;
    let margin = null, shortNameM = shortName0, halfM = 0;
    // 1st within the width of the blocks, without crossing a block; then crossing; last going past the width
    // (going past the width widens the map, which shrinks on screen: only when there is no other way)
    for (const [mayCrossBlock, frs] of [[false, [0, 1]], [true, [0, 1]], [true, [-0.6, 1.6]]]) {
      for (const v of nameVariants(shortName0)) {
        shortNameM = v; halfM = shortNameM.length * marginFont * 0.31;
        for (let fr = frs[0]; fr <= frs[1] + 0.0001; fr += 0.1) {
          for (const y of [by0 - streetWidth / 2 - marginFont * 1.6, by1 + streetWidth / 2 + marginFont * 1.6]) {
            const x = bx0 + halfM + (bx1 - bx0 - 2 * halfM) * fr, a = [x - halfM, y], b = [x + halfM, y];
            const tip = [x, y + (y < target[1] ? marginFont * 0.6 : -marginFont * 0.6)];
            const guideOk = mayCrossBlock || !crossesBlock(toward(target, tip, marginFont * 0.5), tip);
            if (guideOk && slots.every((o) => segDist(a, b, o.a, o.b) > minGap(a, b, marginFont, o) && segDist(target, tip, o.a, o.b) > o.tam * 0.6)) {
              const d = Math.hypot(x - target[0], y - target[1]);
              if (!margin || d < margin.d) margin = { d, pt: [x, y], a, b, ponta: tip };
            }
          }
        }
        if (margin) break;
      }
      if (margin) break;
    }
    if (margin) {
      slots.push({ a: margin.a, b: margin.b, tam: marginFont });
      slots.push({ a: target, b: margin.ponta, tam: marginFont * 0.3 }); // the guide line also takes room
      return { pt: margin.pt, a: margin.a, b: margin.b, tam: marginFont, ang: '0', curto: shortNameM, guia: [target, margin.ponta], via: 'margin' };
    }
    // 3½) on the street without crossing a name, even touching a stroke (better than crossing another name)
    for (const c of out) if (slots.every((o) => !conflicts(c, o))) return placeLabel({ ...c, via: 'on-stroke' }, out);
    // 4) last resort: the spot on the street that touches the others the least
    const best = out.reduce((m, c) => { const fo = Math.min(Infinity, ...slots.map((o) => segDist(c.a, c.b, o.a, o.b) - minGap(c.a, c.b, c.tam, o))); return !m || fo > m.fo ? { c, fo } : m; }, null).c;
    return placeLabel({ ...best, via: 'forced' }, out);
  });
  // name in two layers: the outline (street color) goes BEFORE the strokes and the letters AFTER.
  // So the outline separates the name from edges and squares, but never hides a face color, and no stroke covers a letter.
  const textSvg = (r, attrs) => `<text ${attrs} x="${r.pt[0]}" y="${r.pt[1]}" font-size="${r.tam.toFixed(1)}" transform="rotate(${r.ang} ${r.pt[0]} ${r.pt[1]})">${r.linhas && r.linhas.length > 1 ? r.linhas.map((l, i) => `<tspan x="${r.pt[0]}" dy="${i ? '1.15em' : `${-(r.linhas.length - 1) * 0.575}em`}">${esc(l)}</tspan>`).join('') : esc(r.curto)}</text>`;
  const halos = streetLabels.map((r) => textSvg(r, 'class="s-halo" aria-hidden="true"')).join('');
  const labelsSvg = streetLabels.map((r) => `${r.guia ? `<line class="guide" x1="${r.guia[0][0]}" y1="${r.guia[0][1]}" x2="${r.guia[1][0]}" y2="${r.guia[1][1]}"/>` : ''}${textSvg(r, `class="s-label" data-via="${r.via}"`)}`).join('');
  // the map grows to fit the whole names
  let x1 = x0 + w, y1 = y0 + hh;
  for (const r of streetLabels) for (const p of [r.a, r.b]) { const m2 = r.tam * 0.7; x0 = Math.min(x0, p[0] - m2); y0 = Math.min(y0, p[1] - m2); x1 = Math.max(x1, p[0] + m2); y1 = Math.max(y1, p[1] + m2); }
  for (const p of landmarksBox(t, scale)) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } // and the landmark pins
  w = x1 - x0; hh = y1 - y0;
  // did the margin names widen the map? then it shrinks on screen: redo once with the real scale (the font does not go below the minimum)
  const realScale = Math.min(screenPx / w, (0.62 * (innerHeight || 760)) / hh);
  if (pass < 4 && realScale < scale * 0.999) return mapSvg(t, factor, realScale * 0.96, pass + 1); // repeat until the scale settles
  return `<svg class="map" viewBox="${x0} ${y0} ${w} ${hh}" style="--k:${k.toFixed(2)}" role="img" aria-label="Mapa do ${esc(t.nome)}">${blocksSvg}${halos}${sides}${labelsSvg}${landmarksSvg(t, scale)}${landmarkHitsSvg(t, scale)}</svg>`; // outlines, strokes, the letters, the landmarks and their tap spots
}
/** Angle of the side, always with the text upright (between -90 and 90 degrees). */
function angle(a, b) { let g = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI; if (g > 90) g -= 180; if (g <= -90) g += 180; return g.toFixed(1); }
const abbreviate = (r) => r.replace(/^Rua /i, 'R. ').replace(/^Avenida /i, 'Av. ').replace(/^Travessa /i, 'Tv. ').replace(/^Alameda /i, 'Al. ');
const centroid = (p) => [p.reduce((s, v) => s + v[0], 0) / p.length, p.reduce((s, v) => s + v[1], 0) / p.length];
function toward(fromPt, toPt, dist) { const dx = toPt[0] - fromPt[0], dy = toPt[1] - fromPt[1], n = Math.hypot(dx, dy) || 1; return [fromPt[0] + (dx / n) * dist, fromPt[1] + (dy / n) * dist]; }
/** Shortens the side at the ends and pulls it a little inwards, so neighbour faces do not touch at the corner. */
function shrinkSegment(a, b, c, k = 1, inset = 5 * k) {
  // shorten at the ends (more when the stroke goes deeper into the block, so neighbours do not cross at the corner) and pull inwards
  const trim = Math.min(0.3, Math.max(Math.min(0.12, (14 * k) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)), inset / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1))), d = [b[0] - a[0], b[1] - a[1]];
  const a2 = [a[0] + d[0] * trim, a[1] + d[1] * trim], b2 = [b[0] - d[0] * trim, b[1] - d[1] * trim];
  const mid = [(a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2], m2 = toward(mid, c, inset), dx = m2[0] - mid[0], dy = m2[1] - mid[1];
  return [[a2[0] + dx, a2[1] + dy], [b2[0] + dx, b2[1] + dy]];
}

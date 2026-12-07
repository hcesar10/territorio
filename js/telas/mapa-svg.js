// Desenho de um território "de cima", como no cartão do PDF: quadras, traço colorido de cada face e o nome de
// cada rua uma vez, num lugar livre (ou na margem, com uma linha-guia). Usado na tela do território e no "Ampliar mapa".
import * as S from '../dados/store.js';
import { facesDo, pontosDa, LADO_NOME, RUA } from '../dados/faces.js';
import { canDesignar, aberta, excluida, ladoDe } from '../dados/consultas.js';
import { faixa } from '../regras/situacao.js';
import { esc } from '../ui/dom.js';
import { selecao, clsSel } from './selecao.js';

/** SVG do território. fator: o "Ampliar mapa" desenha o mesmo mapa maior (as outras entradas são da própria função). */
export function mapaSVG(t, fator = 1, escalaDada = 0, passada = 0) {
  const fs = facesDo(t), vivas = fs.filter((f) => !excluida(f.id)), desenhadas = canDesignar() && !selecao.faces ? fs : vivas;
  const todos = [...t.quadras.flatMap(pontosDa), ...(t.pracas || []).flat()];
  const rua = t.rua || RUA; // largura da rua neste mapa
  const xs = todos.map((p) => p[0]), ys = todos.map((p) => p[1]);
  const xq = t.quadras.flatMap(pontosDa).map((p) => p[0]); // escala pelas quadras (praça não muda o tamanho das letras)
  const k = Math.max(1, (Math.max(...xq) - Math.min(...xq)) / 420); // escala: mapa grande, traço e letra maiores
  const m = rua / 2 + 12 * k;
  let x0 = Math.min(...xs) - m, y0 = Math.min(...ys) - m, w = Math.max(...xs) - x0 + m, hh = Math.max(...ys) - y0 + m;
  // quantos px da tela vale 1 unidade do mapa (largura do cartão do mapa; o SVG também não passa de 62% da altura)
  const telaPx = Math.min(innerWidth || 360, 560) - 54; // tela (16+16) + cartão do mapa (borda e 10 px de cada lado)
  const escala = escalaDada || Math.min(telaPx / w, (0.62 * (innerHeight || 760)) / hh); // o ampliado usa o mesmo desenho, só maior (tudo dobra)
  const pisoLetra = 7.5 / escala; // no mapa normal, nenhum nome com menos de 7,5 px (o "Ampliar mapa" dobra isso)
  const pracas = (t.pracas || []).map((p) => `<polygon class="praca" points="${p.map((v) => v.join(',')).join(' ')}"/>`).join('');
  // as linhas de rua do cartão (bordas e curvas), finas e claras: dão o contexto do papel sem competir com as faces
  const linhasRua = (t.ruas || []).map((l) => `<polyline class="r-linha" points="${l.map((v) => v.join(',')).join(' ')}"/>`).join('');
  const quadras = linhasRua + pracas + t.quadras.map((q) => `<polygon class="quadra" points="${pontosDa(q).map((v) => v.join(',')).join(' ')}"/>`).join('');
  // espessura da quadra (≈ 2·área/perímetro): em quadra estreita o "ímpar/par" não cabe e fica de fora (o toque mostra)
  const espessura = (P) => { let a = 0, per = 0; P.forEach((p, i) => { const q2 = P[(i + 1) % P.length]; a += p[0] * q2[1] - q2[0] * p[1]; per += Math.hypot(q2[0] - p[0], q2[1] - p[1]); }); return Math.abs(a) / per; }; // |soma| já é 2·área
  const tam0 = Math.max(pisoLetra, Math.min(13 * k, rua * 0.85));
  // o traço da cor entra na quadra o bastante para o nome da rua (que pode ser mais alto que a rua) não encostar nele;
  // em quadra estreita ou faixa, no máximo 30% da espessura
  const recuoBase = Math.max(5 * k, tam0 * 0.4 + 8 * k - rua / 2); // com folga: a rua de dentro costuma ser um pouco mais estreita que a média
  const recuoDe = (P) => Math.max(Math.min(5 * k, espessura(P) * 0.3), Math.min(recuoBase, espessura(P) * 0.3));
  const compDe = (f) => Math.hypot(f.ate[0] - f.de[0], f.ate[1] - f.de[1]);
  const lados = [...desenhadas].sort((x, y) => compDe(y) - compDe(x)).map((f) => { // as curtas por último = por cima: continuam tocáveis
    const q = t.quadras.find((x) => x.id === f.q), P = pontosDa(q), c = centro(P);
    const [a, b] = recolher(f.de, f.ate, c, k, recuoDe(P));
    const marcado = selecao.faces ? selecao.faces.has(f.id) : aberta(f.id);
    const cls = excluida(f.id) ? 'excluida' : selecao.faces ? clsSel(f.id) : marcado ? 'aberta' : faixa(S.faces.get(f.id));
    return `<g class="lado ${cls}" data-face="${esc(f.id)}" role="button" tabindex="0" aria-label="${esc(`${f.rua}, lado ${LADO_NOME[ladoDe(f)]}`)}">
      <line class="toque" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>
      <line class="traco" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>
</g>`; // ímpar/par não vai escrito no mapa (só cabia em poucas quadras): aparece na folha da face e na lista
  }).join('');
  // nome de cada rua UMA vez, como no cartão. Primeiro as ruas que mais aparecem (comprimento somado);
  // cada nome procura um lugar livre em qualquer lado da sua rua; sem lugar, tenta letra menor; senão fica de fora (o toque mostra)
  const porRua = new Map();
  for (const f of fs) {
    const comp = Math.hypot(f.ate[0] - f.de[0], f.ate[1] - f.de[1]);
    if (!porRua.has(f.rua)) porRua.set(f.rua, { total: 0, lados: [] });
    const r = porRua.get(f.rua); r.total += comp; r.lados.push({ f, comp });
  }
  const postos = []; // segmentos dos rótulos já colocados
  const distSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1; const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)); return Math.hypot(a[0] + u * dx - p[0], a[1] + u * dy - p[1]); };
  const lado = (o, p, q) => Math.sign((p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]));
  const cruzam = (a1, b1, a2, b2) => lado(a1, b1, a2) !== lado(a1, b1, b2) && lado(a2, b2, a1) !== lado(a2, b2, b1);
  const segDist = (a1, b1, a2, b2) => (cruzam(a1, b1, a2, b2) ? 0 : Math.min(distSeg(a1, a2, b2), distSeg(b1, a2, b2), distSeg(a2, a1, b1), distSeg(b2, a1, b1)));
  const cT = centro(todos);
  // folga entre dois nomes: paralelos precisam de uma altura de letra; perpendiculares, só meia (a ponta de um encosta no meio do outro)
  const folgaMin = (a, b, tam, o) => { const u1 = [b[0] - a[0], b[1] - a[1]], u2 = [o.b[0] - o.a[0], o.b[1] - o.a[1]]; const L1 = Math.hypot(...u1) || 1, L2 = Math.hypot(...u2) || 1; const par = Math.abs((u1[0] * u2[0] + u1[1] * u2[1]) / (L1 * L2)) > 0.5; return par ? (tam + o.tam) * 0.55 : Math.max(tam, o.tam) * 0.62; };
  const arestas = t.quadras.flatMap((q) => { const P = pontosDa(q); return P.map((p, i) => [p, P[(i + 1) % P.length]]); });
  const cruzaQuadra = (a, b) => arestas.some(([p, q]) => cruzam(a, b, p, q));
  // nome comprido que não cabe: abrevia o meio ("R. Grácia P. Molina"), em vez de encolher a letra
  const LIGA = new Set(['de', 'da', 'do', 'dos', 'das', 'e']);
  const versoes = (n) => {
    const w2 = n.split(' '); if (w2.length <= 3) return [n];
    const meio = w2.slice(2, -1).map((x) => (LIGA.has(x.toLowerCase()) ? x : `${x[0]}.`));
    const v1 = [w2[0], w2[1], ...meio, w2[w2.length - 1]].join(' ');
    return [...new Set([n, v1])]; // só iniciais no meio: nunca some palavra do nome (evita confundir com outra rua)
  };
  // lugares possíveis de um nome dentro da própria rua, em ordem de preferência
  function candidatosDe(nome, r) {
    const curto0 = abreviar(nome).replace(/^(R\. sem nome) \(.*\)$/, '$1');
    const lados = r.lados.map((l) => ({ ...l, meio: [(l.f.de[0] + l.f.ate[0]) / 2, (l.f.de[1] + l.f.ate[1]) / 2] }))
      .sort((x, y) => (y.comp - 0.15 * Math.hypot(y.meio[0] - cT[0], y.meio[1] - cT[1])) - (x.comp - 0.15 * Math.hypot(x.meio[0] - cT[0], x.meio[1] - cT[1])));
    const out = [];
    for (const curto of versoes(curto0)) { // sem encolher abaixo do piso: se não couber, abrevia; senão vai para a margem
      const meia = curto.length * tam0 * 0.31; // metade do texto (negrito ≈ 0,62 da letra por caractere)
      for (const { f, comp } of lados.slice(0, 4)) {
        const q = t.quadras.find((x) => x.id === f.q), c = centro(pontosDa(q));
        const u = [(f.ate[0] - f.de[0]) / comp, (f.ate[1] - f.de[1]) / comp];
        // no meio da rua; depois mais adiante (a rua continua além das quadras); por fim um pouco ao lado (sobre praça ou quadra)
        const fora2 = Math.max(rua / 2, tam0 * 0.4 + 1.5 * k); // afastado o bastante do traço (vale em rua de fora)
        const lugares = [...[0.5, 0.35, 0.65, 0.2, 0.8, 0.05, 0.95, -0.15, 1.15, -0.3, 1.3].flatMap((fr) => [[fr, rua / 2], [fr, fora2]]), // até um pouco além das quadras (mais longe parece outra rua)
          ...[0.5, 0.3, 0.7].map((fr) => [fr, rua / 2 + tam0 * 1.1])];
        for (const [fr, desvio] of lugares) {
          const base = [f.de[0] + (f.ate[0] - f.de[0]) * fr, f.de[1] + (f.ate[1] - f.de[1]) * fr], pt = rumo(base, c, -desvio);
          out.push({ pt, a: [pt[0] - u[0] * meia, pt[1] - u[1] * meia], b: [pt[0] + u[0] * meia, pt[1] + u[1] * meia], tam: tam0, ang: angulo(f.de, f.ate), curto });
        }
      }
    }
    return { curto0, lados, out };
  }
  const conflita = (c, o) => segDist(c.a, c.b, o.a, o.b) <= folgaMin(c.a, c.b, c.tam, o);
  // o nome não pode sentar no traço de uma face (apaga a cor, que é a informação principal) nem cobrir rotatória pequena
  const tracos = vivas.map((f) => { const q = t.quadras.find((x) => x.id === f.q); const [a, b] = recolher(f.de, f.ate, centro(pontosDa(q)), k, recuoDe(pontosDa(q))); return { a, b }; });
  const pequenas = (t.pracas || []).filter((pr) => { const xs3 = pr.map((p) => p[0]), ys3 = pr.map((p) => p[1]); return Math.max(Math.max(...xs3) - Math.min(...xs3), Math.max(...ys3) - Math.min(...ys3)) < rua * 3; })
    .map((pr) => { const cp = centro(pr); return { cp, raio: Math.max(...pr.map((p) => Math.hypot(p[0] - cp[0], p[1] - cp[1]))) }; });
  const limpo = (c) => tracos.every((tr) => segDist(c.a, c.b, tr.a, tr.b) >= c.tam * 0.4 + 5 * k) && pequenas.every((pq) => distSeg(pq.cp, c.a, c.b) >= pq.raio + c.tam * 0.45);
  // ajuste fino: o nome fica no meio entre os traços dos dois lados da rua (o traço de uma faixa fina entra menos na quadra
  // que o da quadra em frente, então o meio da rua não é o meio entre os traços). Só se continuar livre.
  const centrarEntreTracos = (c) => {
    const ux = c.b[0] - c.a[0], uy = c.b[1] - c.a[1], L = Math.hypot(ux, uy) || 1, n = [-uy / L, ux / L];
    let cima = Infinity, baixo = Infinity;
    for (const tr of tracos) {
      const d = segDist(c.a, c.b, tr.a, tr.b);
      if (d > c.tam * 2.5) continue;
      const lado = ((tr.a[0] + tr.b[0]) / 2 - c.pt[0]) * n[0] + ((tr.a[1] + tr.b[1]) / 2 - c.pt[1]) * n[1];
      if (lado > 0) cima = Math.min(cima, d); else baixo = Math.min(baixo, d);
    }
    if (!isFinite(cima) || !isFinite(baixo)) return c;
    const m = Math.max(-c.tam * 0.4, Math.min(c.tam * 0.4, (cima - baixo) / 2)), dx = n[0] * m, dy = n[1] * m;
    const novo = { ...c, pt: [c.pt[0] + dx, c.pt[1] + dy], a: [c.a[0] + dx, c.a[1] + dy], b: [c.b[0] + dx, c.b[1] + dy] };
    return postos.every((o) => !conflita(novo, o)) && pequenas.every((pq) => distSeg(pq.cp, novo.a, novo.b) >= pq.raio + c.tam * 0.45) ? novo : c;
  };
  const colocados = []; // nomes já postos na rua, com os lados alternativos deles (para o conserto)
  const por = (c, out) => { const posto = { a: c.a, b: c.b, tam: c.tam }; postos.push(posto); colocados.push({ out, posto, rot: c }); return c; };
  const rotulos = [...porRua.entries()].sort((x, y) => y[1].total - x[1].total).map(([nome, r]) => {
    const { curto0, lados, out } = candidatosDe(nome, r);
    // 1) um lugar livre na própria rua
    for (const c of out) if (limpo(c) && postos.every((o) => !conflita(c, o))) return por({ ...centrarEntreTracos(c), via: 'rua' }, out);
    // 2) conserto: se até DOIS nomes já postos atrapalham, eles mudam para outro lugar livre na rua deles, e este entra
    for (const c of out) {
      if (!limpo(c)) continue;
      const bate = colocados.filter((pl) => conflita(c, pl.posto));
      if (!bate.length || bate.length > 2 || postos.some((o) => !bate.some((pl) => pl.posto === o) && conflita(c, o))) continue;
      const novos = [];
      for (const pl of bate) {
        const alt = pl.out.find((x) => limpo(x) && !conflita(x, c) && novos.every((n) => !conflita(x, n)) && postos.every((o) => bate.some((q) => q.posto === o) || !conflita(x, o)));
        if (!alt) break;
        novos.push(alt);
      }
      if (novos.length !== bate.length) continue;
      bate.forEach((pl, i) => { Object.assign(pl.posto, { a: novos[i].a, b: novos[i].b, tam: novos[i].tam }); Object.assign(pl.rot, novos[i]); });
      return por({ ...c, via: 'conserto' }, out);
    }
    // 2½) rua curta ao lado de uma praça: o nome vai dentro da praça (em uma ou duas linhas), como se faz nos mapas
    for (const pr of t.pracas || []) {
      const xs2 = pr.map((p) => p[0]), ys2 = pr.map((p) => p[1]), lx = Math.max(...xs2) - Math.min(...xs2), ly = Math.max(...ys2) - Math.min(...ys2), cp = centro(pr);
      if (!lados.some(({ f }) => Math.min(...pr.map((p) => distSeg(p, f.de, f.ate))) < rua * 1.5)) continue; // a praça encosta nesta rua
      const pal = curto0.split(' '), meio = Math.ceil(pal.length / 2);
      for (const linhas of [[curto0], [pal.slice(0, meio).join(' '), pal.slice(meio).join(' ')]]) {
        // dentro da praça a letra pode baixar até o piso para caber (pode passar um pouco da borda, sobre a própria rua)
        const tamP = Math.min(tam0, (lx * 1.45) / (Math.max(...linhas.map((l) => l.length)) * 0.62), (ly * 0.96) / (linhas.length * 1.15));
        if (tamP < pisoLetra * 0.97) continue; // tolerância de arredondamento
        const segs = linhas.map((l, i) => { const y = cp[1] + (i - (linhas.length - 1) / 2) * tamP * 1.15, m2 = l.length * tamP * 0.31; return { a: [cp[0] - m2, y], b: [cp[0] + m2, y], tam: tamP }; });
        if (segs.every((sg) => postos.every((o) => !conflita(sg, o)))) {
          segs.forEach((sg) => postos.push(sg));
          return { pt: cp, a: segs[0].a, b: segs.at(-1).b, tam: tamP, ang: '0', curto: linhas.join(' '), linhas, via: 'praca' };
        }
      }
    }
    // 3) sem lugar na rua: o nome vai para a margem do mapa, com uma linha fina até a rua (como nos mapas de papel)
    const { f: fl } = lados[0];
    const ql = t.quadras.find((x) => x.id === fl.q), alvo = rumo([(fl.de[0] + fl.ate[0]) / 2, (fl.de[1] + fl.ate[1]) / 2], centro(pontosDa(ql)), -rua / 2);
    const bq = t.quadras.flatMap(pontosDa), bx0 = Math.min(...bq.map((p) => p[0])), bx1 = Math.max(...bq.map((p) => p[0])), by0 = Math.min(...bq.map((p) => p[1])), by1 = Math.max(...bq.map((p) => p[1]));
    const tamM = tam0;
    let margem = null, curtoM = curto0, meiaM = 0;
    // 1º dentro da largura das quadras, sem atravessar quadra; depois atravessando; por último passando da largura
    // (passar da largura alarga o mapa, que encolhe na tela: só quando não tem outro jeito)
    for (const [podeCruzarQuadra, frs] of [[false, [0, 1]], [true, [0, 1]], [true, [-0.6, 1.6]]]) {
      for (const v of versoes(curto0)) {
        curtoM = v; meiaM = curtoM.length * tamM * 0.31;
        for (let fr = frs[0]; fr <= frs[1] + 0.0001; fr += 0.1) {
          for (const y of [by0 - rua / 2 - tamM * 1.6, by1 + rua / 2 + tamM * 1.6]) {
            const x = bx0 + meiaM + (bx1 - bx0 - 2 * meiaM) * fr, a = [x - meiaM, y], b = [x + meiaM, y];
            const ponta = [x, y + (y < alvo[1] ? tamM * 0.6 : -tamM * 0.6)];
            const guiaOk = podeCruzarQuadra || !cruzaQuadra(rumo(alvo, ponta, tamM * 0.5), ponta);
            if (guiaOk && postos.every((o) => segDist(a, b, o.a, o.b) > folgaMin(a, b, tamM, o) && segDist(alvo, ponta, o.a, o.b) > o.tam * 0.6)) {
              const d = Math.hypot(x - alvo[0], y - alvo[1]);
              if (!margem || d < margem.d) margem = { d, pt: [x, y], a, b, ponta };
            }
          }
        }
        if (margem) break;
      }
      if (margem) break;
    }
    if (margem) {
      postos.push({ a: margem.a, b: margem.b, tam: tamM });
      postos.push({ a: alvo, b: margem.ponta, tam: tamM * 0.3 }); // a linha-guia também ocupa lugar
      return { pt: margem.pt, a: margem.a, b: margem.b, tam: tamM, ang: '0', curto: curtoM, guia: [alvo, margem.ponta], via: 'margem' };
    }
    // 3½) na rua sem cruzar nome, mesmo encostando num traço (melhor que cruzar outro nome)
    for (const c of out) if (postos.every((o) => !conflita(c, o))) return por({ ...c, via: 'sobre-traco' }, out);
    // 4) último recurso: o lugar da rua que menos encosta nos outros
    const melhor = out.reduce((m, c) => { const fo = Math.min(Infinity, ...postos.map((o) => segDist(c.a, c.b, o.a, o.b) - folgaMin(c.a, c.b, c.tam, o))); return !m || fo > m.fo ? { c, fo } : m; }, null).c;
    return por({ ...melhor, via: 'forcado' }, out);
  });
  // nome em duas camadas: o contorno (cor da rua) vai ANTES dos traços e a letra DEPOIS.
  // Assim o contorno separa o nome das bordas e praças, mas nunca apaga a cor de uma face, e nenhum traço cobre letra.
  const textoDe = (r, attrs) => `<text ${attrs} x="${r.pt[0]}" y="${r.pt[1]}" font-size="${r.tam.toFixed(1)}" transform="rotate(${r.ang} ${r.pt[0]} ${r.pt[1]})">${r.linhas && r.linhas.length > 1 ? r.linhas.map((l, i) => `<tspan x="${r.pt[0]}" dy="${i ? '1.15em' : `${-(r.linhas.length - 1) * 0.575}em`}">${esc(l)}</tspan>`).join('') : esc(r.curto)}</text>`;
  const halos = rotulos.map((r) => textoDe(r, 'class="r-halo" aria-hidden="true"')).join('');
  const ruas = rotulos.map((r) => `${r.guia ? `<line class="guia" x1="${r.guia[0][0]}" y1="${r.guia[0][1]}" x2="${r.guia[1][0]}" y2="${r.guia[1][1]}"/>` : ''}${textoDe(r, `class="r-rot" data-via="${r.via}"`)}`).join('');
  // o mapa cresce para caber os nomes inteiros
  let x1 = x0 + w, y1 = y0 + hh;
  for (const r of rotulos) for (const p of [r.a, r.b]) { const m2 = r.tam * 0.7; x0 = Math.min(x0, p[0] - m2); y0 = Math.min(y0, p[1] - m2); x1 = Math.max(x1, p[0] + m2); y1 = Math.max(y1, p[1] + m2); }
  w = x1 - x0; hh = y1 - y0;
  // os nomes da margem alargaram o mapa? então ele encolhe na tela: refaz uma vez com a escala real (a letra não fica abaixo do piso)
  const escalaReal = Math.min(telaPx / w, (0.62 * (innerHeight || 760)) / hh);
  if (passada < 4 && escalaReal < escala * 0.999) return mapaSVG(t, fator, escalaReal * 0.96, passada + 1); // repete até a escala estabilizar
  return `<svg class="mapa" viewBox="${x0} ${y0} ${w} ${hh}" style="--k:${k.toFixed(2)}" role="img" aria-label="Mapa do ${esc(t.nome)}">${quadras}${halos}${lados}${ruas}</svg>`; // contornos, traços e por último as letras
}
/** Ângulo do lado, sempre com o texto de pé (entre -90 e 90 graus). */
function angulo(a, b) { let g = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI; if (g > 90) g -= 180; if (g <= -90) g += 180; return g.toFixed(1); }
const abreviar = (r) => r.replace(/^Rua /i, 'R. ').replace(/^Avenida /i, 'Av. ').replace(/^Travessa /i, 'Tv. ').replace(/^Alameda /i, 'Al. ');
const centro = (p) => [p.reduce((s, v) => s + v[0], 0) / p.length, p.reduce((s, v) => s + v[1], 0) / p.length];
function rumo(de, para, dist) { const dx = para[0] - de[0], dy = para[1] - de[1], n = Math.hypot(dx, dy) || 1; return [de[0] + (dx / n) * dist, de[1] + (dy / n) * dist]; }
/** Encurta o lado nas pontas e puxa um pouco para dentro, para as faces vizinhas não se encostarem na esquina. */
function recolher(a, b, c, k = 1, recuo = 5 * k) {
  // encurta nas pontas (mais quando o traço entra mais na quadra, para os vizinhos não se cruzarem na esquina) e puxa para dentro
  const enc = Math.min(0.3, Math.max(Math.min(0.12, (14 * k) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)), recuo / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1))), d = [b[0] - a[0], b[1] - a[1]];
  const a2 = [a[0] + d[0] * enc, a[1] + d[1] * enc], b2 = [b[0] - d[0] * enc, b[1] - d[1] * enc];
  const meio = [(a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2], m2 = rumo(meio, c, recuo), dx = m2[0] - meio[0], dy = m2[1] - meio[1];
  return [[a2[0] + dx, a2[1] + dy], [b2[0] + dx, b2[1] + dy]];
}

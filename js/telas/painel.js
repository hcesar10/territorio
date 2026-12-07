// Aba Painel (responsável pelos territórios e admin master): situação das faces, trabalho por semana
// (8 semanas, lidas de `registros` ao abrir a aba) e territórios e grupos (parado = sem trabalho há mais de 30 dias).
import * as S from '../dados/store.js';
import { TERRITORIOS } from '../dados/faces.js';
import { aberta, facesVivas, hoje } from '../dados/consultas.js';
import { DIA, inicioSemana } from '../regras/datas.js';
import { faixa } from '../regras/situacao.js';
import { esc } from '../ui/dom.js';
import { ic } from '../ui/icones.js';
import { dataCurta, haQuanto, plural } from '../ui/formato.js';
import { aoClicar, comTeclado } from '../ui/acoes.js';
import { nav, render } from '../ui/nav.js';
import { topo } from '../ui/topo.js';
import { master, seesPainel } from '../dados/consultas.js';
import { problemsBlock } from '../recursos/problema.js';

let painel = null; // { regs, quando } — lido ao abrir a aba
let problems = null; // admin master: the problem reports, read when the tab opens
const SEMANAS = 8;
/** Barras de uma série só (uma cor), com o valor da maior e da última; tocar numa barra mostra a semana embaixo. */
function barras(dados, cor, nomeSerie) {
  const W = 320, H = 120, base = 100, larg = W / dados.length, max = Math.max(1, ...dados.map((d) => d.v));
  const marcar = new Set([dados.length - 1, dados.reduce((m, d, i) => (d.v > dados[m].v ? i : m), 0)]);
  const bars = dados.map((d, i) => {
    const h = Math.round((d.v / max) * 78), x = i * larg + larg * 0.18, w = larg * 0.64;
    const txt = `Semana de ${dataCurta(d.s)}: ${plural(d.v, nomeSerie[0], nomeSerie[1])}`;
    return `<g class="barra-g" data-barra="${esc(txt)}" tabindex="0" role="button" aria-label="${esc(txt)}">
      <rect class="barra-toque" x="${i * larg}" y="0" width="${larg}" height="${H}"/>
      ${d.v ? `<path class="barra-v" style="fill:${cor}" d="M${x} ${base} V${base - h + 4} q0 -4 4 -4 h${w - 8} q4 0 4 4 V${base} Z"/>` : `<line class="barra-zero" x1="${x}" x2="${x + w}" y1="${base}" y2="${base}"/>`}
      ${marcar.has(i) && d.v ? `<text class="barra-num" x="${x + w / 2}" y="${base - h - 5}">${d.v}</text>` : ''}
      <text class="barra-eixo" x="${x + w / 2}" y="${H - 4}">${String(d.s.getDate()).padStart(2, '0')}/${String(d.s.getMonth() + 1).padStart(2, '0')}</text></g>`;
  }).join('');
  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(nomeSerie[1])} por semana"><line class="barra-base" x1="0" x2="${W}" y1="${base}" y2="${base}"/>${bars}</svg>
    <p class="barra-legenda fraco pequeno" aria-live="polite">Toque numa barra para ver a semana.</p>`;
}
function telaPainel() {
  if (!painel) {
    painel = { regs: null };
    if (master()) { problems = null; S.listProblems().then((l) => { problems = l; if (nav.rota === 'painel') render(); }).catch((e) => { console.warn('problemas', e); problems = []; if (nav.rota === 'painel') render(); }); }
    S.registrosDesde(SEMANAS * 7).then((r) => { painel = { regs: r, quando: new Date() }; if (nav.rota === 'painel') render(); })
      .catch((e) => { console.warn('painel', e); painel = { regs: [], erro: true }; if (nav.rota === 'painel') render(); });
  }
  const des = S.cadastro.designacoes || {};
  // situação das faces (as mesmas cores do mapa)
  const cont = { pode: 0, atencao: 0, nao: 0, nunca: 0 }; let noite = 0, total = 0;
  for (const t of TERRITORIOS) for (const f of facesVivas(t)) { total++; if (aberta(f.id)) noite++; else cont[faixa(S.faces.get(f.id))]++; }
  const situ = [['pode', 'Pode trabalhar', cont.pode], ['atencao', 'Quase (16 a 30 dias)', cont.atencao], ['nao', 'Não trabalhe (até 15 dias)', cont.nao], ['nunca', 'Sem registro', cont.nunca], ['aberta', 'Na noite', noite]];
  const designados = TERRITORIOS.filter((t) => des[t.id]);
  // trabalho por semana (registros dos últimos 56 dias)
  const regs = painel.regs || [];
  const s0 = inicioSemana(hoje()), semanas = Array.from({ length: SEMANAS }, (_, i) => { const s = new Date(s0); s.setDate(s.getDate() - (SEMANAS - 1 - i) * 7); return s; });
  const porSemana = (fn) => semanas.map((s, i) => { const fim = semanas[i + 1] || new Date(8.64e15); return { s, v: regs.filter((r) => r.em >= s && r.em < fim).reduce((n, r) => n + fn(r), 0) }; });
  const feitasDe = (r) => (r.acao === 'saida' ? r.feitas?.length || 0 : r.acao === 'feita' ? r.faces?.length || 0 : 0);
  const noiteDe = (r) => (r.acao === 'noite' || r.acao === 'saida' ? r.faces?.length || 0 : 0);
  const fSem = porSemana(feitasDe), nSem = porSemana(noiteDe);
  const trinta = new Date(hoje().getTime() - 30 * DIA);
  const feitas30 = regs.filter((r) => r.em >= trinta).reduce((n, r) => n + feitasDe(r), 0);
  const porGrupo = {};
  for (const r of regs) if (r.em >= trinta && feitasDe(r)) porGrupo[r.grupo || 'Sem grupo'] = (porGrupo[r.grupo || 'Sem grupo'] || 0) + feitasDe(r);
  // territórios e grupos
  const linhasT = designados.map((t) => {
    const d = des[t.id], fs = facesVivas(t);
    const feitas = fs.filter((f) => { const x = S.faces.get(f.id)?.ultima; return x && x >= d.desde; }).length;
    const ult = Math.max(0, ...fs.map((f) => S.faces.get(f.id)?.ultima?.getTime() || 0));
    const parado = (ult ? hoje() - ult : hoje() - d.desde) > 30 * DIA;
    return { t, d, feitas, n: fs.length, ult: ult ? new Date(ult) : null, parado };
  }).sort((a, b) => b.parado - a.parado || (a.ult || 0) - (b.ult || 0));
  const parados = linhasT.filter((x) => x.parado).length;
  const tile = (n, rot, extra = '') => `<div class="tile">${extra}<b>${n}</b><span>${rot}</span></div>`;
  return `<main class="tela">
    ${topo('Painel')}
    ${master() ? problemsBlock(problems) : ''}
    <div class="tiles">
      ${tile(total, 'faces no app')}
      ${tile(noite, 'na noite')}
      ${tile(`${designados.length}/${TERRITORIOS.length}`, 'territórios designados')}
      ${tile(painel.regs ? feitas30 : '…', 'faces feitas em 30 dias')}
    </div>
    <section class="cartao bloco"><h2>Situação das faces</h2>
      <div class="barra grande" role="img" aria-label="${situ.map(([, n, v]) => `${v} ${n.toLowerCase()}`).join(', ')}">${situ.map(([k, , v]) => (v ? `<i class="${k}" style="flex:${v}"></i>` : '')).join('')}</div>
      <ul class="situ">${situ.map(([k, n, v]) => `<li><i class="ponto ${k}"></i><span>${n}</span><b>${v}</b><span class="fraco">${total ? Math.round((100 * v) / total) : 0}%</span></li>`).join('')}</ul>
    </section>
    <section class="cartao bloco"><h2>Faces feitas por semana</h2>
      ${painel.regs ? barras(fSem, '#475569', ['face feita', 'faces feitas']) : '<p class="fraco">Carregando…</p>'}
      ${Object.keys(porGrupo).length ? `<p class="pequeno">Nos últimos 30 dias: ${Object.entries(porGrupo).sort((a, b) => b[1] - a[1]).map(([g, n]) => `<b>${esc(g)}</b> ${n}`).join(' · ')}</p>` : ''}
    </section>
    <section class="cartao bloco"><h2>${ic('lua')} Mandadas para a noite por semana</h2>
      ${painel.regs ? barras(nSem, 'var(--azul)', ['face mandada', 'faces mandadas']) : '<p class="fraco">Carregando…</p>'}
    </section>
    <section class="cartao bloco"><h2>Territórios e grupos</h2>
      ${parados ? `<p class="aviso-parado">${ic('alerta')} ${plural(parados, 'território parado', 'territórios parados')} há mais de 30 dias</p>` : ''}
      ${linhasT.length ? `<ul class="cad-lista">${linhasT.map((x) => `<li><button class="painel-terr" data-ir="mapa/${esc(x.t.id)}">
        <span class="cad-nome">${esc(x.t.nome)} <span class="fraco">· ${esc(x.d.grupo)}</span>${x.parado ? ' <span class="selo vermelho">parado</span>' : ''}
          <small class="fraco">desde ${dataCurta(x.d.desde)} (${haQuanto(x.d.desde)}) · último trabalho: ${x.ult ? haQuanto(x.ult) : 'nenhum'}</small></span>
        <span class="painel-pct"><b>${x.n ? Math.round((100 * x.feitas) / x.n) : 0}%</b><small class="fraco">${x.feitas}/${x.n} feitas</small></span></button></li>`).join('')}</ul>` : '<p class="fraco">Nenhum território designado.</p>'}
      ${TERRITORIOS.length - designados.length ? `<p class="fraco pequeno">${plural(TERRITORIOS.length - designados.length, 'território livre', 'territórios livres')} (veja na aba Designar).</p>` : ''}
    </section>
    ${painel.regs ? `<button class="botao claro" data-painel-atualizar>Atualizar o painel</button><p class="fraco pequeno centro">Feitas = desde a designação de cada território. Atualizado ${haQuanto(painel.quando || new Date())}.</p>` : ''}
  </main>`;
}

// tocar numa barra: a semana aparece embaixo do gráfico
aoClicar('[data-barra]', (g) => { const leg = g.closest('section')?.querySelector('.barra-legenda'); if (leg) leg.textContent = g.dataset.barra; g.closest('svg').querySelectorAll('.barra-g').forEach((x) => x.classList.toggle('sel', x === g)); });
aoClicar('[data-painel-atualizar]', () => { painel = null; render(); });
aoClicar('[data-resolve]', (el) => {
  const p = problems?.find((x) => x.id === el.dataset.resolve);
  if (p) p.resolvido = true;
  render();
  S.resolveProblem(el.dataset.resolve).catch((e) => { console.warn('resolver problema', e); if (p) p.resolvido = false; render(); });
});
comTeclado('[data-barra]');

export const tela = { nome: 'painel', pode: seesPainel, desenhar: telaPainel, aoEntrar: () => { painel = null; } };

// Tela de um território (#mapa/<id>): o mapa (ou a lista por rua), "Marcar as faces feitas hoje" do chefe
// e, logo depois, a pergunta "Alguma face do sol para mandar para a noite?".
import * as S from '../dados/store.js';
import { territorio, facesDo } from '../dados/faces.js';
import { aberta, facesVivas, resumo, designacao, podeAbrir, podeMarcar, podeRegistrar, ladoDe } from '../dados/consultas.js';
import { faixa } from '../regras/situacao.js';
import { esc } from '../ui/dom.js';
import { ic } from '../ui/icones.js';
import { plural, quando } from '../ui/formato.js';
import { nomeFace, entreTxt, selo, legenda } from '../ui/rotulos.js';
import { avisar } from '../ui/folha.js';
import { aoClicar, comTeclado } from '../ui/acoes.js';
import { nav, render } from '../ui/nav.js';
import { topo, alertaGrupos } from '../ui/topo.js';
import { faixaRelatorio } from '../recursos/lembrete-relatorio.js';
import { selecao, clsSel } from './selecao.js';
import { mapaSVG } from './mapa-svg.js';
import { folhaFace } from './folha-face.js';
import { telaTerritorios } from './territorios.js';

let visao = 'mapa'; // dentro do território: 'mapa' (de cima, como no PDF) ou 'lista' (por rua)
const alternar = () => `<div class="seg" role="tablist" aria-label="Visão">${[['mapa', 'mapa', 'Mapa'], ['lista', 'lista', 'Lista']].map(([v, i, n]) =>
  `<button role="tab" data-visao="${v}" aria-selected="${visao === v}">${ic(i)}${n}</button>`).join('')}</div>`;
const corpo = (t) => (visao === 'mapa' ? `<div class="cartao mapa-cartao">${mapaSVG(t)}</div><button class="botao claro ampliar" data-ampliar="${esc(t.id)}">${ic('lupa')} Ampliar mapa</button>` : chipsDeFaces(t));

function telaMapa(id) {
  const t = territorio(id);
  if (!t || !podeAbrir(t.id)) return telaTerritorios(); // território de outro grupo sem face na noite: fica na lista
  const r = resumo(t);
  const voltar = selecao.faces ? 'data-cancelar-saida' : 'data-ir="territorios"'; // marcando: voltar = cancelar a marcação
  const cabeca = `<div class="voltar-linha"><button class="redondo" ${voltar} aria-label="Voltar">${ic('voltar')}</button>
    <div><h1>${esc(t.nome)}</h1><span class="fraco">${esc(t.bairro)} · ${r.total} faces · ${r.abertas} para a noite</span></div></div>`;
  if (selecao.faces) {
    const n = selecao.faces.size;
    return `<main class="tela mapa-tela selecionando">
      ${cabeca}
      ${selecao.modo === 'feitas'
        ? '<div class="instrucao feitas"><b>Toque nas faces que foram feitas hoje.</b><span>Só elas ganham a data de hoje. As outras ficam como estão.</span></div>'
        : `<div class="instrucao">${ic('lua', 'ic grande')}<div><b>Alguma face do sol para mandar para a noite?</b><span>Toque nas faces que não deu para fazer por causa do sol. Se não tiver nenhuma, toque em "Nenhuma".</span></div></div>`}
      ${alternar()}
      ${corpo(t)}
    </main>
    <div class="rodape-fixo">
      ${selecao.modo === 'feitas'
        ? `<div class="dupla"><button class="botao claro" data-cancelar-saida>Cancelar</button><button class="botao verde" data-salvar-saida ${n ? '' : 'disabled'}>${ic('check')} Salvar · ${plural(n, 'feita', 'feitas')}</button></div>`
        : `<div class="dupla"><button class="botao claro" data-cancelar-saida>Nenhuma</button><button class="botao" data-salvar-saida ${n ? '' : 'disabled'}>${ic('lua')} Mandar ${n ? `${n} ` : ''}para a noite</button></div>`}
    </div>`;
  }
  return `<main class="tela mapa-tela">
    ${topo('', cabeca, true)}
    ${alternar()}
    ${corpo(t)}
    ${alertaGrupos()}
    ${faixaRelatorio()}
    ${podeRegistrar(t.id) ? `<button class="botao grande verde" data-saida="${esc(t.id)}">${ic('check')} Marcar as faces feitas hoje</button>` : podeMarcar(t.id) ? '<p class="aviso-terr">Toque numa face para marcar que pregou nela.</p>' : `<p class="aviso-terr">${designacao(t.id) ? `Este território é do <b>${esc(designacao(t.id).grupo)}</b>.` : 'Este território não está designado a nenhum grupo.'} Aqui você só marca as faces que estiverem na noite (azul).</p>`}
    ${legenda()}
    <p class="fraco pequeno centro">Toque numa face para ver quando foi pregada pela última vez.</p>
  </main>`;
}
/** Faces do território agrupadas por rua (o jeito que se procura na rua). */
function chipsDeFaces(t) {
  const porRua = new Map();
  for (const f of facesVivas(t)) { if (!porRua.has(f.rua)) porRua.set(f.rua, []); porRua.get(f.rua).push(f); }
  const ruas = [...porRua.entries()].sort((x, y) => x[0].localeCompare(y[0], 'pt-BR'));
  return `<section class="cartao quadras">${ruas.map(([rua, fs]) => `<div class="rua-bloco"><h3 class="rua-nome">${esc(rua)}</h3>
    ${fs.sort((x, y) => ladoDe(x).localeCompare(ladoDe(y)) || entreTxt(x).localeCompare(entreTxt(y), 'pt-BR')).map((f) => {
      const d = S.faces.get(f.id), marcado = selecao.faces ? selecao.faces.has(f.id) : aberta(f.id);
      const cls = selecao.faces ? clsSel(f.id) : marcado ? 'aberta' : faixa(d);
      const estado = selecao.faces
        ? (selecao.fixas.has(f.id) ? (aberta(f.id) ? 'já está na noite' : 'feita hoje') : marcado ? (selecao.modo === 'feitas' ? 'feita hoje' : '🌙 vai para a noite') : selecao.modo === 'noite' ? '☀️ face do sol?' : '')
        : marcado ? 'para a noite' : d?.ultima ? quando(d.ultima) : 'sem registro';
      return `<button class="face-btn${marcado ? ' marcado' : ''}" data-face="${esc(f.id)}" aria-pressed="${!!marcado}">
        ${selo(f, cls)}<span class="face-txt"><span>${entreTxt(f) || nomeFace(f)}</span>${estado ? `<span class="pequeno fraco">${estado}</span>` : ''}</span></button>`;
    }).join('')}</div>`).join('')}</section>`;
}

function salvarSaida(tId) {
  const ids = [...selecao.faces];
  if (!ids.length) return;
  if (selecao.modo === 'feitas') {
    S.marcarFeitas(tId, ids);
    avisar(`${plural(ids.length, 'face feita', 'faces feitas')} hoje. Obrigado!`, 'ok');
    if (podeRegistrar(tId)) {
      // chefe: em seguida, a pergunta das faces do sol
      selecao.modo = 'noite';
      selecao.fixas = new Set([...ids, ...facesDo(territorio(tId)).map((f) => f.id).filter(aberta)]);
      selecao.faces = new Set();
      render(); scrollTo(0, 0);
      return;
    }
  } else {
    S.mandarParaNoite(tId, ids);
    avisar(`${plural(ids.length, 'face do sol mandada', 'faces do sol mandadas')} para a noite.`, 'ok');
  }
  selecao.faces = null;
  render();
}

aoClicar('[data-visao]', (el) => { visao = el.dataset.visao; render(); });
aoClicar('[data-saida]', () => { selecao.faces = new Set(); selecao.modo = 'feitas'; selecao.fixas = new Set(); render(); scrollTo(0, 0); });
aoClicar('[data-salvar-saida]', () => salvarSaida(nav.rota.split('/')[1]));
aoClicar('[data-cancelar-saida]', () => { selecao.faces = null; render(); });
// tocar numa face: marcando o dia, liga/desliga; senão abre a folha da face
aoClicar('[data-face]', (el) => {
  const id = el.dataset.face;
  if (selecao.faces) { if (!selecao.fixas.has(id)) { selecao.faces.has(id) ? selecao.faces.delete(id) : selecao.faces.add(id); render(); } return; }
  folhaFace(id);
});
comTeclado('g[data-face]'); // os lados do SVG têm role=button

export const tela = {
  nome: 'mapa',
  desenhar: telaMapa,
  escondeAbas: () => !!selecao.faces, // marcando o dia: sem abas embaixo (o rodapé tem Cancelar e Salvar)
  aoTrocarDeRota: () => { selecao.faces = null; },
};

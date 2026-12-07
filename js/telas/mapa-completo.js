// Mapa completo: os 18 territórios sobre o mapa real (OpenStreetMap + Leaflet em vendor/leaflet).
// Geometria em dados/geo.js (GERADO por tools/geo.py). Each territory is painted with its GROUP color (chosen in the
// Cadastro tab; free territories gray) and its number is always written. Tocar no número ou numa quadra abre o território.
import * as S from '../dados/store.js';
import { territorio } from '../dados/faces.js';
import { designacao, meuGrupo, veTodosTerritorios, groupColor, FREE_COLOR } from '../dados/consultas.js';
import { $, app, esc, folhaAberta } from '../ui/dom.js';
import { ic } from '../ui/icones.js';
import { aoClicar } from '../ui/acoes.js';
import { ir } from '../ui/nav.js';
import { zoomAberto } from './ampliar.js';

let leaflet = null, mapaReal = null;
function carregarLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (leaflet) return leaflet;
  leaflet = new Promise((ok, erro) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/leaflet/leaflet.css'; document.head.append(css);
    const js = document.createElement('script'); js.src = 'vendor/leaflet/leaflet.js';
    js.onload = () => ok(window.L); js.onerror = () => { leaflet = null; erro(new Error('leaflet')); };
    document.head.append(js);
  });
  return leaflet;
}
/** Legend for whoever sees every territory: one colored dot per group, plus "Livre". */
const legendGroups = () => {
  const { grupos } = S.cadastro;
  return `<span class="mr-grupos">${grupos.map((g) => `<span><i style="background:${groupColor(g)}"></i>${esc(g.replace(/^Grupo /, ''))}</span>`).join('')}<span><i style="background:${FREE_COLOR}"></i>Livre</span></span>`;
};
async function abrirMapaCompleto() {
  fecharMapaCompleto();
  const g = meuGrupo(), todos = veTodosTerritorios(); // comum e chefe: só os territórios do grupo
  const el = document.createElement('div');
  el.id = 'mapa-real'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Mapa completo dos territórios');
  el.innerHTML = `<div class="zoom-topo"><b>Mapa dos territórios</b><button class="botao" data-mapa-fechar>Fechar</button></div>
    <div class="faixa-off mr-off" ${navigator.onLine ? 'hidden' : ''}>${ic('nuvem')}<span>Sem internet: as ruas do mapa não aparecem agora. Os territórios aparecem assim mesmo.</span></div>
    <div class="mr-mapa"><p class="fraco centro mr-carregando">Abrindo o mapa…</p></div>
    <div class="mr-rodape"><span>Toque num território para abrir.</span>${todos ? legendGroups() : ''}</div>`;
  document.body.append(el); document.body.classList.add('com-zoom');
  el.querySelector('[data-mapa-fechar]').focus();
  let L, GEO;
  try { [L, { GEO }] = await Promise.all([carregarLeaflet(), import('../dados/geo.js')]); } catch (e) {
    console.warn('mapa completo', e); el.querySelector('.mr-mapa').innerHTML = '<p class="erro centro mr-erro">Não deu para abrir o mapa agora. Feche e tente de novo; se continuar, atualize o app.</p>'; el.querySelector('.mr-rodape')?.remove(); return;
  }
  if (!document.body.contains(el)) return; // fechou enquanto carregava
  const caixa = el.querySelector('.mr-mapa'); caixa.innerHTML = '';
  const map = L.map(caixa, { zoomSnap: 0.25, tapTolerance: 20 });
  const ruasOSM = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  const tudo = L.latLngBounds([]), numeros = [], selosPraca = [];
  map.createPane('pracas').style.zIndex = 550; // acima das quadras, ABAIXO dos números (o selo nunca cobre um número)
  for (const [id, geo] of Object.entries(GEO)) {
    const t = territorio(id); if (!t || (!todos && designacao(id)?.grupo !== g)) continue;
    const cor = groupColor(designacao(id)?.grupo), meu = g && designacao(id)?.grupo === g;
    const abrir = () => { fecharMapaCompleto(); ir(`mapa/${id}`); };
    // praça grande: um selo "Praça" no meio do vão (o desenho do cartão cruzava ruas; e o OSM não mostra todas as praças)
    for (const [lat, lng, folga] of geo.pracas || []) selosPraca.push([L.marker([lat, lng], { pane: 'pracas', icon: L.divIcon({ className: 'mr-praca', html: '<span>Praça</span>', iconSize: null }), interactive: false, keyboard: false }), folga]);
    for (const q of geo.quadras) {
      const pol = L.polygon(q, { color: cor, weight: meu ? 4 : 2.5, fillColor: cor, fillOpacity: 0.22 }).addTo(map); // leve: os nomes das ruas aparecem por baixo
      pol.on('click', abrir); tudo.extend(pol.getBounds());
    }
    const marcador = L.marker(geo.rotulo, { icon: L.divIcon({ className: `mr-num${meu ? ' meu' : ''}`, html: `<span style="--c:${cor}">${Number(id)}</span>`, iconSize: [38, 38], iconAnchor: [19, 19] }), title: t.nome, alt: t.nome, keyboard: true })
      .addTo(map).on('click', abrir);
    numeros.push([marcador, abrir]);
  }
  if (!tudo.isValid()) { // comum ou chefe com o grupo sem território (ou sem grupo): nada para mostrar
    map.remove(); caixa.innerHTML = `<p class="fraco centro mr-erro">${g ? 'O seu grupo está sem território designado agora.' : 'Seu nome não está em nenhum grupo do cadastro.'}</p>`; el.querySelector('.mr-rodape')?.remove(); return;
  }
  map.fitBounds(tudo, { padding: [14, 14] });
  // teclado: Enter ou Espaço no número abre (o elemento do número só existe depois que o mapa tem posição)
  for (const [m, abrir] of numeros) m.getElement()?.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
  // afastado (vendo todos): números menores para não se encostarem; ao aproximar, voltam ao tamanho grande
  // aviso de sem internet também se a conexão cair com o mapa aberto ou se os quadrinhos do mapa não vierem
  const aviso = el.querySelector('.mr-off'), mostrarAviso = (sim) => { if (aviso) aviso.hidden = !sim; };
  // quadrinho que falhou é pedido de novo com o endereço dele (zoom inteiro): quando a internet volta e, se a volta for
  // instável, de novo depois de 2, 5, 10, 20 e 30 s enquanto o aparelho disser que está com internet
  const falharam = new Set(), ESPERAS = [2000, 5000, 10000, 20000, 30000];
  let tentativa = 0, relogio = null;
  const tentarDeNovo = () => {
    relogio = null;
    if (!navigator.onLine || !falharam.size || !document.body.contains(el)) return;
    const lote = [...falharam]; falharam.clear();
    for (const e of lote) if (e.tile.isConnected) e.tile.src = ruasOSM.getTileUrl(e.coords);
  };
  // depois das 5 primeiras, continua tentando a cada 30 s enquanto faltar quadrinho e o aparelho estiver com internet
  const agendar = () => { if (relogio || !navigator.onLine) return; relogio = setTimeout(tentarDeNovo, ESPERAS[Math.min(tentativa++, ESPERAS.length - 1)]); };
  ruasOSM.on('tileerror', (e) => { falharam.add(e); mostrarAviso(true); agendar(); });
  ruasOSM.on('tileload', () => { if (navigator.onLine) { mostrarAviso(false); tentativa = 0; } });
  // a internet voltou: busca de novo as ruas que faltaram
  // pede de novo só os quadrinhos que falharam, com o endereço deles (zoom inteiro); redraw() no zoom fracionado pedia quadrinhos que o OSM recusa
  el._rede = () => { mostrarAviso(!navigator.onLine); if (navigator.onLine) { tentativa = 0; clearTimeout(relogio); relogio = null; tentarDeNovo(); } };
  addEventListener('online', el._rede); addEventListener('offline', el._rede);
  const longe = map.getZoom() + 0.6, ajustar = () => {
    const afastado = map.getZoom() < longe; caixa.classList.toggle('mr-longe', afastado);
    map.eachLayer((l) => { if (l instanceof L.Polygon && l.options.interactive !== false) l.setStyle({ fillOpacity: afastado ? 0.5 : 0.22 }); });
    // selo "Praça" só quando cabe inteiro no vão da praça (metade do selo ~32 px; folga em metros vinda do geo.js)
    const mpp = 156543.03 * Math.cos((map.getCenter().lat * Math.PI) / 180) / 2 ** map.getZoom();
    for (const [m, folga] of selosPraca) { const cabe = folga / mpp >= 34; if (cabe && !map.hasLayer(m)) m.addTo(map); else if (!cabe && map.hasLayer(m)) m.remove(); }
  };
  map.on('zoomend', ajustar); ajustar();
  mapaReal = map;
  if (S.demo) window.__mapaReal = map; // só para os testes conferirem o encaixe
}
function fecharMapaCompleto() {
  mapaReal?.remove(); mapaReal = null;
  const el = document.getElementById('mapa-real');
  if (el?._rede) { removeEventListener('online', el._rede); removeEventListener('offline', el._rede); }
  if (el) { el.remove(); if (!zoomAberto()) document.body.classList.remove('com-zoom'); }
}

aoClicar('[data-mapa-completo]', () => abrirMapaCompleto());
aoClicar('[data-mapa-fechar]', () => { fecharMapaCompleto(); $('[data-mapa-completo]', app)?.focus(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && document.getElementById('mapa-real') && !folhaAberta()) fecharMapaCompleto(); });

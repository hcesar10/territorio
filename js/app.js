// Território — telas. Lista de faces disponíveis, mapa dos territórios, histórico.
import * as S from './store.js';
import { TERRITORIOS, territorio, facesDo, pontosDa, face, LADO_NOME, RUA } from './data.js';

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app'), abas = $('#abas'), sobre = $('#sobre'), avisos = $('#avisos');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- ícones (traço 2, 24x24)
const IC = {
  lista: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1.2"/><circle cx="3.5" cy="12" r="1.2"/><circle cx="3.5" cy="18" r="1.2"/>',
  mapa: '<path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5 9 4Z"/><path d="M9 4v13M15 6.5v13"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  voltar: '<path d="M15 5 8 12l7 7"/>',
  sair: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>',
  nuvem: '<path d="M7 18h10a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.1 9.5 4.25 4.25 0 0 0 7 18Z"/><path d="m4 4 16 16"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  relatorio: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h4"/>',
  lupa: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4.5-4.5M11 8v6M8 11h6"/>',
  lua: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>',
  avancar: '<path d="m9 5 7 7-7 7"/>',
  bandeira: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  alerta: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17.5v.01"/>',
  grafico: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  girar: '<path d="M20 12a8 8 0 0 0-13.7-5.6L4 9M4 4v5h5"/><rect x="7" y="11" width="10" height="7" rx="1.5"/>', // seta para a esquerda (o lado de deitar o celular)
  baixar: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  atualizar: '<path d="M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4"/>',
  compartilhar: '<path d="M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1"/>',
  pessoas: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
};
const ic = (n, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

// ---------- datas e cores
const DIA = 864e5;
const dias = (d) => (d ? Math.max(0, Math.floor((inicioDoDia(new Date()) - inicioDoDia(d)) / DIA)) : null);
const inicioDoDia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const dataCurta = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', ...(d.getFullYear() !== new Date().getFullYear() ? { year: '2-digit' } : {}) });
function quando(d) {
  const n = dias(d);
  if (n == null) return 'nunca registrada';
  if (n === 0) return 'hoje';
  if (n === 1) return 'ontem';
  return `${dataCurta(d)} · ${n} dias`;
}
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const haQuanto = (d) => { const n = dias(d); return n === 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`; };

/** Semáforo pelo tempo desde a última vez: até 15 dias vermelho (não trabalhe), 16 a 30 amarelo, mais de 30 verde (pode). */
function faixa(face) {
  const n = dias(face?.ultima);
  if (n == null) return 'nunca';
  return n <= 15 ? 'nao' : n <= 30 ? 'atencao' : 'pode';
}
const FAIXAS = [['pode', 'Pode trabalhar', 'mais de 30 dias'], ['atencao', 'Quase', '16 a 30 dias'], ['nao', 'Não trabalhe', 'até 15 dias'], ['nunca', 'Sem registro', 'zerado']];
const aberta = (id) => S.faces.get(id)?.status === 'aberta';
/** Lado da face (o admin pode corrigir o que veio do PDF). */
const ladoDe = (f) => S.cadastro.lados?.[f.id] || f.lado;
const nomeFace = (f) => `${esc(f.rua)} · lado ${LADO_NOME[ladoDe(f)]}`;
const entreTxt = (f) => (f.entre.length === 2 ? `entre ${esc(f.entre[0])} e ${esc(f.entre[1])}` : f.entre.length ? `esquina com ${esc(f.entre[0])}` : '');
/** Selo da face: ÍMPAR ou PAR, na cor do tempo sem pregar. */
const selo = (f, cls, grande = '') => `<span class="marca-face ${grande} ${cls}" aria-hidden="true">${ladoDe(f) === 'impar' ? 'ímpar' : 'par'}</span>`;
// níveis: comum ⊂ chefe de grupo ⊂ responsável pelos territórios (nível 'admin') ⊂ admin master
const master = () => S.sessao?.nivel === 'master';
const admin = () => S.sessao?.nivel === 'admin' || master(); // responsável pelos territórios (e o master)
const resp = () => S.sessao?.nivel === 'responsavel' || admin();
/** Relatórios dos outros: chefe de grupo, admin master, e o responsável que também é chefe no cadastro. */
const veRelatorios = () => master() || S.sessao?.nivel === 'responsavel' || (S.sessao?.nivel === 'admin' && S.ehChefeNoCadastro(S.sessao.nome));
const nomeNivel = () => (master() ? 'admin master' : admin() ? 'responsável pelos territórios' : resp() ? 'chefe de grupo' : '');

// ---------- avisos e folha de baixo
function avisar(txt, tipo = '') {
  const el = document.createElement('div');
  el.className = `aviso ${tipo}`;
  el.textContent = txt;
  avisos.append(el);
  setTimeout(() => el.classList.add('sai'), 3200);
  setTimeout(() => el.remove(), 3600);
}
const limparAvisos = () => { avisos.innerHTML = ''; };
let voltarFoco = null; // botão que abriu a folha: o foco volta para ele (ou para o equivalente, se a tela se redesenhou)
function folha(html, aoAbrir) {
  const ativo = document.activeElement;
  if (ativo && app.contains(ativo)) { const at = [...ativo.attributes].find((x) => x.name.startsWith('data-')); voltarFoco = at ? `[${at.name}="${CSS.escape(at.value)}"]` : null; }
  sobre.innerHTML = `<div class="fundo" data-fechar></div><div class="folha" role="dialog" aria-modal="true"><div class="pega"></div>${html}</div>`;
  sobre.className = 'aberto';
  sobre.querySelectorAll('[data-fechar]').forEach((b) => b.addEventListener('click', fechar));
  aoAbrir?.(sobre);
  (sobre.querySelector('button:not([data-fechar])') || sobre.querySelector('.folha button'))?.focus();
}
// Tab não sai da folha aberta (ela é modal)
sobre.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab' || !sobre.className) return;
  const fs = [...sobre.querySelectorAll('.folha button:not([disabled]), .folha input:not([disabled]), .folha select, .folha a[href]')];
  if (!fs.length) return;
  const i = fs.indexOf(document.activeElement);
  if (e.shiftKey && i <= 0) { e.preventDefault(); fs[fs.length - 1].focus(); } else if (!e.shiftKey && i === fs.length - 1) { e.preventDefault(); fs[0].focus(); }
});
document.addEventListener('focusin', (e) => { if (sobre.className && !sobre.contains(e.target) && !document.getElementById('zoom')?.contains(e.target)) (sobre.querySelector('.folha button') || sobre.querySelector('.folha'))?.focus(); });
function fechar() {
  const sel = voltarFoco; voltarFoco = null;
  if (sel) setTimeout(() => { const at = document.activeElement; if (!sobre.className && (!at || at === document.body || sobre.contains(at))) app.querySelector(sel)?.focus(); }, 60);
  sobre.className = ''; setTimeout(() => { if (!sobre.className) sobre.innerHTML = ''; }, 220); }
addEventListener('keydown', (e) => { if (e.key === 'Escape' && sobre.className) fechar(); else if (e.key === 'Escape' && zoom) { zoom = null; desenharZoom(); } });

// ---------- designações: nenhum grupo pode ficar sem território
const designacao = (tId) => S.cadastro.designacoes?.[tId] || null;
const gruposSem = () => S.cadastro.grupos.filter((g) => !Object.values(S.cadastro.designacoes || {}).some((d) => d.grupo === g));
const meuGrupo = () => S.grupoDe(S.sessao?.nome);
/** Chefe de grupo só mexe (saída, noite, desfazer, corrigir data) nos territórios do grupo dele; o admin, em todos. */
const doMeuGrupo = (tId) => !!meuGrupo() && designacao(tId)?.grupo === meuGrupo();
/** Marcar "feito" (uma face por vez): todo mundo, nos territórios do grupo dele (o admin, em todos). Faces na noite: qualquer um.
 *  Várias de uma vez ("Marcar as faces feitas hoje") e mandar para a noite: só chefe e admin. */
const podeMarcar = (tId) => admin() || doMeuGrupo(tId);
const podeRegistrar = (tId) => admin() || (resp() && doMeuGrupo(tId)); // ações de chefe
function alertaGrupos() {
  const sem = gruposSem();
  if (admin() && sem.length) {
    return `<div class="alerta-forte" role="alert">${ic('alerta', 'ic grande')}<div><b>${sem.length === 1 ? `${esc(sem[0])} está sem território!` : `${sem.length} grupos sem território!`}</b>
      <span>${sem.length > 1 ? `${sem.map(esc).join(', ')}. ` : ''}Nenhum grupo pode pregar sem território designado.</span>
      ${rota !== 'designar' ? '<button class="botao" data-ir="designar">Designar agora</button>' : ''}
      ${'Notification' in window && Notification.permission === 'default' ? '<button class="botao claro" data-ativar-avisos>Avisar também no celular</button>' : ''}</div></div>`;
  }
  if (!admin() && resp() && meuGrupo() && sem.includes(meuGrupo())) {
    return `<div class="alerta-forte" role="alert">${ic('alerta', 'ic grande')}<div><b>O ${esc(meuGrupo())} está sem território.</b><span>Avise o servo de territórios: o grupo não pode pregar sem território designado.</span></div></div>`;
  }
  return '';
}

// ---------- topo com nome e conexão
function topo(titulo, extra = '', alertaAbaixo = false) {
  const off = !navigator.onLine || S.pendentes;
  return `<header class="topo">
    <div><div class="rot">${esc(S.sessao.nome)}${S.grupoDe(S.sessao.nome) ? ` · ${esc(S.grupoDe(S.sessao.nome))}` : ''}${nomeNivel() ? ` · <b>${nomeNivel()}</b>` : ''}</div>${titulo ? `<h1>${titulo}</h1>` : ''}</div>
    <button class="redondo" data-sair aria-label="Sair">${ic('sair')}</button>
  </header>
  ${alertaAbaixo ? '' : alertaGrupos()}
  ${alertaAbaixo ? '' : faixaRelatorio()}
  ${faixaInstalar()}
  ${S.demo ? '<div class="faixa-demo">Modo demonstração: dados de exemplo, nada é gravado.</div>' : ''}
  ${off ? `<div class="faixa-off">${ic('nuvem')}<span>${navigator.onLine ? 'Enviando…' : 'Sem internet. O que você marcar vai ser enviado quando a conexão voltar.'}</span></div>` : ''}
  ${extra}`;
}

// ---------- entrar
function telaEntrar(erro = '', digitado = null) {
  abas.hidden = true;
  const ultimo = digitado ? digitado.nome : localStorage.getItem('territorio.nome') || '';
  app.innerHTML = `<main class="tela entrar">
    <div class="marca"><img src="icons/icon-192.png" width="76" height="76" alt=""><h1>Território</h1>
      <p class="fraco">As faces do sol, mandadas para a noite, para quem puder ir.</p></div>
    ${faixaInstalar()}
    <form class="cartao form" novalidate>
      <label>Seu nome<input name="nome" autocomplete="name" autocapitalize="words" required minlength="2" maxlength="40" value="${esc(ultimo)}"></label>
      <label>Senha<input name="senha" type="password" autocomplete="current-password" required></label>
      ${erro ? `<p class="erro" role="alert">${esc(erro)}</p>` : ''}
      <button class="botao grande" type="submit">Entrar</button>
    </form>
    ${S.demo ? '<p class="fraco pequeno centro">Demonstração: senha <b>1234</b> para todos, <b>0000</b> para chefes de grupo, <b>9999</b> para responsável pelos territórios, <b>1010</b> para admin master.</p>' : ''}
  </main>`;
  const form = $('form', app);
  (ultimo ? form.senha : form.nome).focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nome = form.nome.value.trim(), senha = form.senha.value;
    const dig = { nome };
    if (nome.length < 2) return telaEntrar('Escreva seu nome.', dig);
    // só letras (com ou sem acento), espaço, hífen e apóstrofo: o servidor confere igual, e assim dois nomes nunca viram a mesma chave
    if (!/^[A-Za-záàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ' .-]+$/.test(nome) || S.chaveNome(nome).replace(/-/g, '').length < 2) return telaEntrar('Escreva o nome só com letras (com ou sem acento), espaço, hífen ou apóstrofo.', dig);
    if (!senha) return telaEntrar('Escreva a senha.', dig);
    $('.erro', form)?.remove();
    const b = $('button', form); b.disabled = true; b.textContent = 'Entrando…';
    try {
      await S.entrar(nome, senha);
      localStorage.setItem('territorio.nome', nome);
      ir(location.hash.slice(1) || 'lista', true);
      lembrarAoAbrir = true; lembrarAdmin(); conferirRelatorio();
    } catch (err) {
      console.warn(err);
      telaEntrar(err.code === 'senha' ? 'Senha errada.' : err.code === 'sem-internet' ? 'Sem internet. Para entrar pela primeira vez precisa de conexão.' : 'Não deu para entrar agora. Tente de novo.', dig);
    }
  });
}

// ---------- lista de faces disponíveis
/** Faces que existem no app: sem as que o responsável excluiu (lado sem casas). */
const excluida = (id) => !!S.cadastro.excluidas?.[id];
const facesVivas = (t) => facesDo(t).filter((f) => !excluida(f.id));
function telaLista() {
  // um cartão por território com faces na noite; primeiro o que tem a face mandada para a noite há mais tempo
  const grupos = [];
  for (const t of TERRITORIOS) {
    const fs = facesVivas(t).filter((f) => aberta(f.id));
    if (!fs.length) continue;
    const velha = Math.min(...fs.map((f) => S.faces.get(f.id)?.abertaEm?.getTime() ?? -Infinity));
    grupos.push({ t, n: fs.length, velha });
  }
  grupos.sort((a, b) => a.velha - b.velha);
  const total = grupos.reduce((s, g) => s + g.n, 0);
  return `<main class="tela">
    ${topo('Faces para a noite')}
    <section class="destaque"><b>${total}</b><span>${total === 1 ? 'face do sol esperando a noite' : 'faces do sol esperando a noite'}</span></section>
    ${total ? '<p class="fraco pequeno">Primeiro os territórios com face na noite há mais tempo. Toque para abrir o mapa.</p>' : `<div class="vazio">${ic('check', 'ic grande')}<b>Nenhuma face para a noite.</b><span class="fraco">Quando um chefe de grupo mandar uma face do sol para a noite, ela aparece aqui.</span></div>`}
    ${grupos.map(({ t, n }) => `<button class="cartao terr-item noite-item" data-ir="mapa/${esc(t.id)}">
        <div class="terr-linha"><h2>${esc(t.nome)}</h2>${ic('avancar')}</div>
        <span class="noite-qtd">${ic('lua')} ${n === 1 ? '1 face para fazer à noite' : `${n} faces para fazer à noite`}</span>
      </button>`).join('')}
  </main>`;
}

// ---------- territórios
function resumo(t) {
  const fs = facesVivas(t), cont = { pode: 0, atencao: 0, nao: 0, nunca: 0 };
  let abertas = 0;
  for (const f of fs) { cont[faixa(S.faces.get(f.id))]++; if (aberta(f.id)) abertas++; }
  return { total: fs.length, cont, abertas };
}
function telaTerritorios() {
  const ordem = [...TERRITORIOS].sort((a, b) => Number(a.id) - Number(b.id)); // ordem numérica, sem separar por bairro
  const g = meuGrupo(), meus = g ? ordem.filter((t) => designacao(t.id)?.grupo === g) : [], outros = ordem.filter((t) => !meus.includes(t));
  const cartao = (t, meu) => {
    const r = resumo(t), d = designacao(t.id);
    return `<button class="cartao terr-item ${meu ? 'meu' : g ? 'outro' : ''}" data-ir="mapa/${esc(t.id)}">
        <div class="terr-linha"><h2>${esc(t.nome)}</h2>${meu ? `<span class="selo seu">${ic('check')} Seu grupo</span>` : r.abertas ? `<span class="selo">${r.abertas} para a noite</span>` : ''}</div>
        <div class="barra" aria-label="${FAIXAS.map(([k, n]) => `${r.cont[k]} ${n.toLowerCase()}`).join(', ')}">${FAIXAS.map(([k]) => r.cont[k] ? `<i class="${k}" style="flex:${r.cont[k]}"></i>` : '').join('')}</div>
        <span class="pequeno ${d ? '' : 'livre'}">${d ? `${ic('bandeira')} ${meu ? 'Com o seu grupo' : `Do ${esc(d.grupo)}`} · desde ${dataCurta(d.desde)}` : 'Livre · sem grupo'} <span class="fraco">· ${esc(t.bairro)} · ${r.total} faces${meu && r.abertas ? ` · ${r.abertas} para a noite` : ''}</span></span>
      </button>`;
  };
  return `<main class="tela">
    ${topo('Territórios')}
    <button class="botao grande claro ver-mapa" data-mapa-completo>${ic('mapa')} Ver mapa completo</button>
    ${legenda()}
    ${g ? `<h3 class="sec sec-meu">${ic('bandeira')} Do seu grupo · ${esc(g)}</h3>
      ${meus.length ? meus.map((t) => cartao(t, true)).join('') : '<p class="aviso-terr">O seu grupo está sem território designado agora.</p>'}
      <h3 class="sec">Outros territórios <span class="fraco">· você só marca as faces que estiverem na noite (azul)</span></h3>` : ''}
    ${outros.map((t) => cartao(t, false)).join('')}
  </main>`;
}
const legenda = (comLista = true) => `<div class="legenda">${FAIXAS.map(([k, n, d]) => `<span><i class="${k}"></i><span><b>${n}</b><small>${d}</small></span></span>`).join('')}${comLista ? '<span><i class="aberta"></i><span><b>Para a noite</b><small>face do sol</small></span></span>' : ''}</div>`;

// ---------- mapa de um território
let selecionando = null; // Set das faces tocadas no registro do dia
let modoSel = 'feitas'; // 'feitas' (todos) e depois 'noite' (chefe: faces do sol)
let fixas = new Set(); // no modo noite: as que acabaram de ser feitas e as que já estavam na noite (não mudam)
/** Classe da face durante o registro do dia. */
function clsSel(id) {
  if (fixas.has(id)) return aberta(id) ? 'aberta fixa' : 'feita-hoje fixa';
  if (selecionando.has(id)) return modoSel === 'feitas' ? 'feita-hoje' : 'aberta';
  return 'apagada';
}
let visao = 'mapa'; // dentro do território: 'mapa' (de cima, como no PDF) ou 'lista' (por rua)
const alternar = () => `<div class="seg" role="tablist" aria-label="Visão">${[['mapa', 'mapa', 'Mapa'], ['lista', 'lista', 'Lista']].map(([v, i, n]) =>
  `<button role="tab" data-visao="${v}" aria-selected="${visao === v}">${ic(i)}${n}</button>`).join('')}</div>`;
const corpo = (t) => (visao === 'mapa' ? `<div class="cartao mapa-cartao">${mapaSVG(t)}</div><button class="botao claro ampliar" data-ampliar="${esc(t.id)}">${ic('lupa')} Ampliar mapa</button>` : chipsDeFaces(t));

// "Ampliar mapa": o mesmo mapa em tela cheia, 2x maior (nomes de rua com o dobro do tamanho), com + e −; as faces continuam tocáveis
let zoom = null; // { tId, nivel, girado }: girado = mapa largo deitado no comprido da tela (a pessoa vira o celular de lado)
const NIVEIS = [1, 1.5, 2, 2.5, 3, 4];
function desenharZoom(centrar = false) {
  let el = document.getElementById('zoom');
  if (!zoom) { el?.remove(); document.body.classList.remove('com-zoom'); return; }
  const t = territorio(zoom.tId);
  if (!t) { zoom = null; return desenharZoom(); }
  if (!el) { el = document.createElement('div'); el.id = 'zoom'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `Mapa ampliado do ${t.nome}`); document.body.append(el); }
  const corpoAntes = el.querySelector('.zoom-corpo'), rol = corpoAntes && !centrar ? [corpoAntes.scrollLeft, corpoAntes.scrollTop] : null;
  el.innerHTML = `<div class="zoom-topo"><b title="${esc(t.nome)}">${esc(t.nome.replace(/^Território /, 'Terr. '))}</b><div class="zoom-botoes">
      <button class="redondo grande sinal" data-zoom="-1" aria-label="Diminuir" ${zoom.nivel <= NIVEIS[0] ? 'disabled' : ''}>−</button>
      <button class="redondo grande sinal" data-zoom="1" aria-label="Aumentar" ${zoom.nivel >= NIVEIS[NIVEIS.length - 1] ? 'disabled' : ''}>+</button>
      <button class="redondo grande" data-zoom-girar aria-pressed="${!!zoom.girado}" aria-label="${zoom.girado ? 'Desvirar o mapa' : 'Virar o mapa de lado'}">${ic('girar')}</button>
      <button class="botao" data-zoom-fechar>Fechar</button></div></div>
    ${zoom.girado ? `<div class="zoom-dica">${ic('girar')} Deite o celular para a esquerda para ler</div>` : ''}
    <div class="zoom-corpo"></div>`;
  document.body.classList.add('com-zoom');
  const c = el.querySelector('.zoom-corpo'), svg = mapaSVG(t, zoom.nivel);
  if (zoom.girado) {
    // deitado: o comprido do mapa ocupa a altura da tela (nível 1 = território inteiro); o desenho é o mesmo, só girado 90°
    const [, , vw, vh] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    const base = Math.min(c.clientHeight - 24, (c.clientWidth - 24) * vw / vh); // nível 1: o desenho inteiro (com os nomes) cabe
    const wd = zoom.nivel * base, hd = wd * vh / vw;
    c.innerHTML = `<div class="zoom-mapa girado" style="width:${hd}px;height:${wd}px"><div class="zoom-giro" style="width:${wd}px;transform:translateX(${hd}px) rotate(90deg)">${svg}</div></div>`;
  } else {
    // em pé (ou celular deitado sem giro): nível 1 = o desenho inteiro cabe na largura E na altura
    const [, , vw, vh] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    const base = Math.min(c.clientWidth - 24, (c.clientHeight - 24) * vw / vh);
    c.innerHTML = `<div class="zoom-mapa" style="width:${zoom.nivel * base + 24}px">${svg}</div>`;
  }
  // ampliado: traços e contornos 30% mais finos (as letras crescem junto com o desenho; o traço não precisa)
  const sv = c.querySelector('svg.mapa'), kk = parseFloat(sv?.style.getPropertyValue('--k'));
  if (kk) sv.style.setProperty('--k', (kk * 0.7).toFixed(3));
  if (rol) { c.scrollLeft = rol[0]; c.scrollTop = rol[1]; return; }
  // abre com as quadras no meio da tela (não o meio do desenho, que inclui praças e nomes da margem)
  c.scrollLeft = (c.scrollWidth - c.clientWidth) / 2; c.scrollTop = (c.scrollHeight - c.clientHeight) / 2;
  const qs = [...c.querySelectorAll('.quadra')].map((q) => q.getBoundingClientRect()), cr = c.getBoundingClientRect();
  if (qs.length) {
    c.scrollLeft += (Math.min(...qs.map((r) => r.left)) + Math.max(...qs.map((r) => r.right))) / 2 - (cr.left + cr.width / 2);
    c.scrollTop += (Math.min(...qs.map((r) => r.top)) + Math.max(...qs.map((r) => r.bottom))) / 2 - (cr.top + cr.height / 2);
  }
}
/** Deitado cabe maior? (celular em pé e mapa mais largo que alto, de modo que girar aumenta o desenho em pelo menos 15%) */
function deitarMelhor(vb) {
  if (!vb || innerHeight <= innerWidth) return false;
  const W = innerWidth - 24, H = innerHeight - 140;
  return Math.min(H / vb.width, W / vb.height) > 1.15 * Math.min(W / vb.width, H / vb.height);
}
// virou a tela (navegador sem trava de retrato): o ampliado se refaz para a posição nova
addEventListener('resize', () => {
  if (!zoom || (innerHeight > innerWidth) === zoom.retrato) return;
  zoom.retrato = innerHeight > innerWidth;
  zoom.girado = deitarMelhor($('.mapa-cartao svg.mapa', app)?.viewBox.baseVal); zoom.nivel = zoom.girado || !zoom.retrato ? 1 : 2; desenharZoom(true); // em paisagem o nível 1 já ocupa a largura toda
});
function mudarZoom(passo) {
  const c = document.querySelector('#zoom .zoom-corpo'), i = NIVEIS.indexOf(zoom.nivel), novo = NIVEIS[Math.max(0, Math.min(NIVEIS.length - 1, i + passo))];
  const cx = c ? (c.scrollLeft + c.clientWidth / 2) / c.scrollWidth : 0.5, cy = c ? (c.scrollTop + c.clientHeight / 2) / c.scrollHeight : 0.5;
  zoom.nivel = novo; desenharZoom();
  const d = document.querySelector('#zoom .zoom-corpo'); d.scrollLeft = cx * d.scrollWidth - d.clientWidth / 2; d.scrollTop = cy * d.scrollHeight - d.clientHeight / 2; // mantém o centro
}

function mapaSVG(t, fator = 1, escalaDada = 0, passada = 0) {
  const fs = facesDo(t), vivas = fs.filter((f) => !excluida(f.id)), desenhadas = admin() && !selecionando ? fs : vivas;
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
    const marcado = selecionando ? selecionando.has(f.id) : aberta(f.id);
    const cls = excluida(f.id) ? 'excluida' : selecionando ? clsSel(f.id) : marcado ? 'aberta' : faixa(S.faces.get(f.id));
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

function telaMapa(id) {
  const t = territorio(id);
  if (!t) return telaTerritorios();
  const r = resumo(t);
  const cabeca = `<div class="voltar-linha"><button class="redondo" data-ir="${selecionando ? `mapa/${esc(t.id)}` : 'territorios'}" data-cancelar aria-label="Voltar">${ic('voltar')}</button>
    <div><h1>${esc(t.nome)}</h1><span class="fraco">${esc(t.bairro)} · ${r.total} faces · ${r.abertas} para a noite</span></div></div>`;
  if (selecionando) {
    return `<main class="tela mapa-tela selecionando">
      ${cabeca}
      ${modoSel === 'feitas'
        ? '<div class="instrucao feitas"><b>Toque nas faces que foram feitas hoje.</b><span>Só elas ganham a data de hoje. As outras ficam como estão.</span></div>'
        : `<div class="instrucao">${ic('lua', 'ic grande')}<div><b>Alguma face do sol para mandar para a noite?</b><span>Toque nas faces que não deu para fazer por causa do sol. Se não tiver nenhuma, toque em "Nenhuma".</span></div></div>`}
      ${alternar()}
      ${corpo(t)}
    </main>
    <div class="rodape-fixo">
      ${modoSel === 'feitas'
        ? `<div class="dupla"><button class="botao claro" data-cancelar-saida>Cancelar</button><button class="botao verde" data-salvar-saida ${selecionando.size ? '' : 'disabled'}>${ic('check')} Salvar · ${plural(selecionando.size, 'feita', 'feitas')}</button></div>`
        : `<div class="dupla"><button class="botao claro" data-cancelar-saida>Nenhuma</button><button class="botao" data-salvar-saida ${selecionando.size ? '' : 'disabled'}>${ic('lua')} Mandar ${selecionando.size ? `${selecionando.size} ` : ''}para a noite</button></div>`}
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
      const d = S.faces.get(f.id), marcado = selecionando ? selecionando.has(f.id) : aberta(f.id);
      const cls = selecionando ? clsSel(f.id) : marcado ? 'aberta' : faixa(d);
      const estado = selecionando
        ? (fixas.has(f.id) ? (aberta(f.id) ? 'já está na noite' : 'feita hoje') : marcado ? (modoSel === 'feitas' ? 'feita hoje' : '🌙 vai para a noite') : modoSel === 'noite' ? '☀️ face do sol?' : '')
        : marcado ? 'para a noite' : d?.ultima ? quando(d.ultima) : 'sem registro';
      return `<button class="face-btn${marcado ? ' marcado' : ''}" data-face="${esc(f.id)}" aria-pressed="${!!marcado}">
        ${selo(f, cls)}<span class="face-txt"><span>${entreTxt(f) || nomeFace(f)}</span>${estado ? `<span class="pequeno fraco">${estado}</span>` : ''}</span></button>`;
    }).join('')}</div>`).join('')}</section>`;
}

const chaveDia = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const deChaveDia = (k) => { const [a, m, d] = k.split('-').map(Number); return new Date(a, m - 1, d); };
const relativo = (d) => { const n = dias(d); return n === 0 ? 'hoje' : n === 1 ? 'ontem' : `${n} dias atrás`; };

function folhaFace(id) {
  const f = face(id), t = territorio(f.t), d = S.faces.get(id);
  if (excluida(id)) { // só o responsável vê a face excluída (tracejada no mapa): pode trazer de volta
    return folha(`<h2>${nomeFace(f)}</h2>${f.entre.length ? `<div>${entreTxt(f)}</div>` : ''}<span class="fraco">${esc(t.nome)} · ${esc(t.bairro)}</span>
      <p class="aviso-terr">Esta face foi <b>excluída</b> porque não tem casas. Ela não aparece para ninguém, nem na noite.</p>
      <button class="botao grande" data-restaurar>Restaurar face</button><button class="botao claro" data-fechar>Fechar</button>`, (el) => {
      $('[data-restaurar]', el).addEventListener('click', () => { fechar(); S.excluirFace(id, false); avisar('Face restaurada.', 'ok'); });
    });
  }
  const naLista = d?.status === 'aberta';
  const hoje = new Date(), minimo = new Date(hoje.getFullYear() - 1, hoje.getMonth(), hoje.getDate());
  let dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const extras = [], chefe = podeRegistrar(f.t);
  if (chefe && d && 'antesUltima' in d && d.feitaPor) extras.push(`<button class="botao claro perigo-txt" data-acao="desfazer">Desfazer o registro de ${esc(d.feitaPor)} (${dataCurta(d.ultima)})</button>`);
  if (chefe) extras.push(naLista ? '<button class="botao claro" data-acao="tirar">Tirar da noite (sem marcar feita)</button>' : `<button class="botao claro azul-txt" data-acao="colocar">${ic('lua')} Mandar para a noite (face do sol)</button>`);
  if (admin()) extras.push(`${S.cadastro.lados?.[id] ? '' : '<p class="fraco pequeno">O lado ímpar/par desta face ainda é provisório (não vem no cartão). Confira na rua e corrija se precisar.</p>'}<button class="botao claro" data-acao="lado">Corrigir: esta face é do lado ${ladoDe(f) === 'impar' ? 'par' : 'ímpar'}</button><button class="botao claro perigo-txt" data-acao="excluir">Excluir face (não tem casas)</button>`);
  folha(`<div class="folha-topo">${selo(f, naLista ? 'aberta' : faixa(d), 'grande')}<div><h2>${nomeFace(f)}</h2>${f.entre.length ? `<div>${entreTxt(f)}</div>` : ''}<span class="fraco">${esc(t.nome)} · ${esc(t.bairro)}</span></div></div>
    <dl class="dados">
      <dt>Última vez pregada</dt><dd>${d?.ultima ? `${quando(d.ultima)}${d.feitaPor ? ` · ${esc(d.feitaPor)}` : ''}` : 'Sem registro'}</dd>
      ${naLista ? `<dt>Para a noite</dt><dd>${haQuanto(d.abertaEm)}${d.abertaPor ? `, por ${esc(d.abertaPor)}${d.abertaGrupo ? ` (${esc(d.abertaGrupo)})` : ''}` : ''}</dd>` : ''}
    </dl>
    ${podeMarcar(f.t) || naLista ? '' : `<p class="aviso-terr">Esta face é de um território ${designacao(f.t) ? `do <b>${esc(designacao(f.t).grupo)}</b>` : 'sem grupo'}. Você pode marcar quando ela for mandada para a noite.</p>`}
    <div class="preguei" ${podeMarcar(f.t) || naLista ? '' : 'hidden'}>
      <b>Quando você pregou nesta face?</b>
      <div class="passo">
        <button class="redondo grande" data-dia="-1" aria-label="Um dia antes">${ic('voltar')}</button>
        <label class="data"><input type="date" data-data min="${chaveDia(minimo)}" max="${chaveDia(hoje)}" value="${chaveDia(dia)}" aria-label="Dia em que pregou"><span data-rel>hoje</span></label>
        <button class="redondo grande" data-dia="1" aria-label="Um dia depois" disabled>${ic('avancar')}</button>
      </div>
      <button class="botao grande" data-acao="preguei">${ic('check')} Preguei nesta face</button>
    </div>
    ${extras.join('')}
    <button class="botao claro" data-fechar>Fechar</button>`, (el) => {
    const entrada = $('[data-data]', el), rel = $('[data-rel]', el), mais = $('[data-dia="1"]', el), menos = $('[data-dia="-1"]', el);
    const mostrar = () => {
      if (dia > hoje) dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
      if (dia < minimo) dia = new Date(minimo);
      entrada.value = chaveDia(dia); rel.textContent = relativo(dia);
      mais.disabled = chaveDia(dia) === chaveDia(hoje); menos.disabled = chaveDia(dia) === chaveDia(minimo);
    };
    el.querySelectorAll('[data-dia]').forEach((b) => b.addEventListener('click', () => { dia = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate() + Number(b.dataset.dia)); mostrar(); }));
    entrada.addEventListener('change', () => { if (entrada.value) dia = deChaveDia(entrada.value); mostrar(); });
    mostrar();
    el.querySelectorAll('[data-acao]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.acao;
      fechar();
      if (a === 'preguei') {
        const corrigindo = chefe && d?.ultima && dia <= d.ultima;
        if (S.preguei(id, dia, chefe)) avisar(corrigindo ? `Data corrigida: ${relativo(dia)}.` : `Anotado: ${relativo(dia)}. Obrigado!`, 'ok');
        else avisar(`Essa face já tem um registro mais recente (${dataCurta(d.ultima)}). Nada mudou.`);
      }
      if (a === 'desfazer') { if (S.desfazer(id)) avisar('Registro desfeito.', 'ok'); }
      if (a === 'tirar') { S.tirarDaLista(id); avisar('Face tirada da noite.'); }
      if (a === 'colocar') { S.colocarNaLista(id); avisar('Face do sol mandada para a noite.', 'ok'); }
      if (a === 'excluir') {
        return folha(`<h2>Excluir ${nomeFace(f)}?</h2><p class="fraco">${f.entre.length ? `${entreTxt(f)} · ` : ''}${esc(t.nome)}</p>
          <p>Use quando este lado <b>não tem casas</b>. A face some do mapa, da lista e da noite para todos. Você pode restaurar depois tocando nela no mapa (fica tracejada só para o responsável).</p>
          <button class="botao grande perigo" data-confirma>Excluir face</button><button class="botao claro" data-fechar>Cancelar</button>`, (el2) => {
          $('[data-confirma]', el2).addEventListener('click', () => { fechar(); S.excluirFace(id, true); avisar('Face excluída.', 'ok'); });
        });
      }
      if (a === 'lado') { const novo = ladoDe(f) === 'impar' ? 'par' : 'impar'; S.trocarLado(id, novo); avisar(`Agora é lado ${LADO_NOME[novo]}.`, 'ok'); }
    }));
  });
}

function salvarSaida(tId) {
  const ids = [...selecionando];
  if (!ids.length) return;
  if (modoSel === 'feitas') {
    S.marcarFeitas(tId, ids);
    avisar(`${plural(ids.length, 'face feita', 'faces feitas')} hoje. Obrigado!`, 'ok');
    if (podeRegistrar(tId)) {
      // chefe: em seguida, a pergunta das faces do sol
      modoSel = 'noite';
      fixas = new Set([...ids, ...facesDo(territorio(tId)).map((f) => f.id).filter(aberta)]);
      selecionando = new Set();
      render(); scrollTo(0, 0);
      return;
    }
  } else {
    S.mandarParaNoite(tId, ids);
    avisar(`${plural(ids.length, 'face do sol mandada', 'faces do sol mandadas')} para a noite.`, 'ok');
  }
  selecionando = null;
  render();
}

// ---------- mapa completo: os 18 territórios sobre o mapa real (OpenStreetMap). Geometria em js/geo.js (tools/geo.py).
// Vizinhos nunca têm a mesma cor (4 cores conferidas para daltonismo) e o número de cada um fica sempre escrito.
const CORES_TERR = ['#257de0', '#f47230', '#6a4ce2', '#00b894'];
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
async function abrirMapaCompleto() {
  fecharMapaCompleto();
  const g = meuGrupo();
  const el = document.createElement('div');
  el.id = 'mapa-real'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Mapa completo dos territórios');
  el.innerHTML = `<div class="zoom-topo"><b>Mapa dos territórios</b><button class="botao" data-mapa-fechar>Fechar</button></div>
    <div class="faixa-off mr-off" ${navigator.onLine ? 'hidden' : ''}>${ic('nuvem')}<span>Sem internet: as ruas do mapa não aparecem agora. Os territórios aparecem assim mesmo.</span></div>
    <div class="mr-mapa"><p class="fraco centro mr-carregando">Abrindo o mapa…</p></div>
    <div class="mr-rodape"><span>Toque num território para abrir.</span>${g ? '<span class="mr-leg"><span class="mr-seu">00</span> = do seu grupo</span>' : ''}</div>`;
  document.body.append(el); document.body.classList.add('com-zoom');
  el.querySelector('[data-mapa-fechar]').focus();
  let L, GEO;
  try { [L, { GEO }] = await Promise.all([carregarLeaflet(), import('./geo.js')]); } catch (e) {
    console.warn('mapa completo', e); el.querySelector('.mr-mapa').innerHTML = '<p class="erro centro mr-erro">Não deu para abrir o mapa agora. Feche e tente de novo; se continuar, atualize o app.</p>'; el.querySelector('.mr-rodape')?.remove(); return;
  }
  if (!document.body.contains(el)) return; // fechou enquanto carregava
  const caixa = el.querySelector('.mr-mapa'); caixa.innerHTML = '';
  const map = L.map(caixa, { zoomSnap: 0.25, tapTolerance: 20 });
  const ruasOSM = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  const tudo = L.latLngBounds([]), numeros = [], selosPraca = [];
  map.createPane('pracas').style.zIndex = 550; // acima das quadras, ABAIXO dos números (o selo nunca cobre um número)
  for (const [id, geo] of Object.entries(GEO)) {
    const t = territorio(id); if (!t) continue;
    const cor = CORES_TERR[geo.cor], meu = g && designacao(id)?.grupo === g;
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
  if (el) { el.remove(); if (!zoom) document.body.classList.remove('com-zoom'); }
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-mapa-completo]')) { abrirMapaCompleto(); return; }
  if (e.target.closest('[data-mapa-fechar]')) { fecharMapaCompleto(); $('[data-mapa-completo]', app)?.focus(); }
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.getElementById('mapa-real') && !sobre.className) fecharMapaCompleto(); });

// ---------- painel (responsável pelos territórios e admin master)
let painel = null; // { regs, quando } — lido ao abrir a aba
const SEMANAS = 8;
const inicioSemana = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }; // segunda-feira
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
    S.registrosDesde(SEMANAS * 7).then((r) => { painel = { regs: r, quando: new Date() }; if (rota === 'painel') render(); })
      .catch((e) => { console.warn('painel', e); painel = { regs: [], erro: true }; if (rota === 'painel') render(); });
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
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-barra]');
  if (g) { const leg = g.closest('section')?.querySelector('.barra-legenda'); if (leg) leg.textContent = g.dataset.barra; g.closest('svg').querySelectorAll('.barra-g').forEach((x) => x.classList.toggle('sel', x === g)); return; }
  if (e.target.closest('[data-painel-atualizar]')) { painel = null; render(); }
});
document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-barra]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });

// ---------- histórico
let historico = null;
function telaHistorico() {
  if (historico === null) {
    S.carregarRegistros().then((r) => { historico = r; if (rota === 'historico') render(); }).catch((e) => { console.warn(e); historico = []; if (rota === 'historico') render(); });
  }
  const linhas = (historico || []).map((r) => {
    const quem = `<b>${esc(r.nome)}</b>${r.grupo ? ` <span class="fraco">(${esc(r.grupo)})</span>` : ''}`;
    const nome = (id) => { const f = face(id); return f ? `${esc(f.rua)} (${LADO_NOME[ladoDe(f)]})` : esc(id); };
    let txt = '';
    if (r.acao === 'saida') txt = `marcou ${plural(r.feitas?.length || 0, 'face feita', 'faces feitas')} no ${esc(territorio(r.territorio)?.nome || `território ${r.territorio}`)}${r.faces?.length ? ` e ${r.faces.length} para a noite` : ''}`;
    else if (r.acao === 'feita') { const dia = r.dia?.toDate ? r.dia.toDate() : r.dia ? new Date(r.dia) : null; txt = `pregou em ${(r.faces || []).map(nome).join(', ')}${dia && dias(dia) > 0 ? ` (no dia ${dataCurta(dia)})` : ''}`; }
    else if (r.acao === 'tirada') txt = `tirou da noite ${(r.faces || []).map(nome).join(', ')}`;
    else if (r.acao === 'designado') txt = `designou o ${esc(territorio(r.territorio)?.nome || `território ${r.territorio}`)}${r.para ? ` ao ${esc(r.para)}` : ''} (histórico zerado)`;
    else if (r.acao === 'noite') txt = `mandou para a noite ${(r.faces || []).map(nome).join(', ')}`;
    else if (r.acao === 'desfeito') txt = `desfez o registro${r.de ? ` de ${esc(r.de)}` : ''} em ${(r.faces || []).map(nome).join(', ')}`;
    else if (r.acao === 'revogado') txt = `revogou o ${esc(territorio(r.territorio)?.nome || `território ${r.territorio}`)}${r.de ? ` do ${esc(r.de)}` : ''}`;
    return `<li><div>${quem} ${txt}</div><span class="fraco pequeno">${r.em ? `${haQuanto(r.em)} · ${r.em.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ''}</span></li>`;
  }).join('');
  return `<main class="tela">
    ${topo('Histórico')}
    ${historico === null ? '<p class="fraco centro">Carregando…</p>' : linhas ? `<ul class="cartao historico">${linhas}</ul>` : '<p class="fraco centro">Nada registrado ainda.</p>'}
    ${historico ? '<button class="botao claro" data-recarregar>Atualizar</button>' : ''}
  </main>`;
}

// ---------- relatório do mês (todos mandam o seu; leem os dos outros: chefe de grupo, admin master e o responsável marcado como chefe)
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const nomeMes = (m) => MESES[Number(m.slice(5, 7)) - 1];
const Mes = (m) => nomeMes(m)[0].toUpperCase() + nomeMes(m).slice(1);
// Janela do relatório: só do dia 25 ao dia 10. De 1 a 10 vale o mês anterior; de 25 ao fim, o mês que está acabando.
// Do dia 11 ao 24 o envio fica fechado. (No modo demonstração dá para fingir outro dia: localStorage 'territorio.hojeTeste'.)
const hoje = () => (S.demo && localStorage.getItem('territorio.hojeTeste') ? new Date(localStorage.getItem('territorio.hojeTeste')) : new Date());
function janelaRelatorio(h = hoje()) {
  const d = h.getDate(), y = h.getFullYear(), m = h.getMonth();
  if (d >= 25) return { aberta: true, mes: S.mesDe(new Date(y, m, 1)), ate: new Date(y, m + 1, 10) };
  if (d <= 10) return { aberta: true, mes: S.mesDe(new Date(y, m - 1, 1)), ate: new Date(y, m, 10) };
  return { aberta: false, mes: S.mesDe(new Date(y, m - 1, 1)), proximo: S.mesDe(new Date(y, m, 1)), abre: new Date(y, m, 25), ate: new Date(y, m + 1, 10) };
}
const diaMes = (d) => `${d.getDate()} de ${MESES[d.getMonth()]}`;
function mesesDoRelatorio() {
  const h = hoje();
  return [S.mesDe(new Date(h.getFullYear(), h.getMonth() - 1, 1)), S.mesDe(h)]; // o anterior (padrão) e o atual
}
const SEM_GRUPO = '__sem_grupo__';
let relMes = null, relVisao = 'meu';
// relEstado.fase: carregando | form | enviando | pendente (só no celular) | enviado (servidor confirmou) | erro-leitura
let relEstado = null;
/** Ao sair (pelo botão ou porque a sessão caiu): nada do relatório de quem saiu fica para o próximo. */
function zerarRelatorio() { relEstado = null; relLista = null; relVisao = 'meu'; relMes = null; relGrupoEscolhido = null; lembreteRel = { mes: null, enviado: null }; }
function carregarMeuRelatorio() {
  const mes = relMes;
  relEstado = { mes, fase: 'carregando' };
  S.meuRelatorio(mes).then((r) => {
    if (relEstado?.mes !== mes || relEstado.fase !== 'carregando') return;
    relEstado = r ? { mes, fase: r.pendente ? 'pendente' : 'enviado', dados: r } : { mes, fase: 'form' };
    if (rota === 'relatorio') render();
    if (r?.pendente) {
      // ficou guardado (de antes ou de outra tela): quando o servidor responder, lê de novo e mostra o que valeu
      const dados = relEstado.dados;
      S.esperarEnvios().then(() => { if (relEstado?.mes === mes && relEstado.dados === dados && relEstado.fase === 'pendente') { relEstado = null; if (rota === 'relatorio') render(); } });
    }
  }).catch((e) => {
    console.warn('relatório', e);
    if (relEstado?.mes !== mes || relEstado.fase !== 'carregando') return;
    relEstado = e.code === 'permission-denied' ? { mes, fase: 'erro-leitura' } : { mes, fase: 'form' }; // sem internet e sem nada guardado: deixa preencher
    if (rota === 'relatorio') render();
  });
}

function telaRelatorio() {
  const jan = janelaRelatorio();
  const chefe = veRelatorios();
  const meses = chefe && relVisao === 'grupo' ? mesesDoRelatorio() : [jan.mes]; // o próprio relatório: só o mês da janela
  if (!relMes || !meses.includes(relMes)) relMes = meses[0];
  const seg = (lista, atual, attr) => `<div class="seg" role="group">${lista.map(([v, n]) => `<button type="button" ${attr}="${v}" aria-pressed="${v === atual}">${n}</button>`).join('')}</div>`;
  const topoRel = `${topo('Relatório')}
    ${chefe ? seg([['meu', 'Meu relatório'], ['grupo', master() ? 'Dos grupos' : 'Do meu grupo']], relVisao, 'data-rel-visao') : ''}
    ${meses.length > 1 ? seg(meses.map((m) => [m, Mes(m)]), relMes, 'data-rel-mes') : ''}`;
  if (chefe && relVisao === 'grupo') return `<main class="tela">${topoRel}${blocoDoGrupo()}</main>`;
  if (!relEstado || relEstado.mes !== relMes) carregarMeuRelatorio();
  const e = relEstado, m = nomeMes(relMes);
  if (e.fase === 'carregando') return `<main class="tela">${topoRel}<p class="fraco centro">Carregando…</p></main>`;
  if (e.fase === 'erro-leitura') {
    return `<main class="tela">${topoRel}<section class="cartao bloco erro-card" role="alert"><h2>Não deu para abrir o seu relatório</h2>
      <p>Saia do app e entre de novo. Se continuar, avise o chefe do seu grupo.</p><button class="botao" data-rel-tentar>Tentar de novo</button></section></main>`;
  }
  if (['enviando', 'pendente', 'enviado'].includes(e.fase)) {
    const r = e.dados;
    const quando = r.enviadoEm ? `${dataCurta(r.enviadoEm)} às ${r.enviadoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : '';
    const cab = {
      enviado: `<span class="selo-ok">${ic('check', 'ic')}</span><div><h2 tabindex="-1" data-foco-comp>Enviado!</h2><span class="comp-mes">Relatório de <b>${m}</b></span><span>por <b>${esc(r.nome)}</b>${quando ? ` em ${quando}` : ''}</span></div>`,
      pendente: `${ic('nuvem', 'ic grande')}<div><h2 tabindex="-1" data-foco-comp>Relatório de ${m} guardado no celular</h2><span><b>Ainda não foi enviado.</b> Vai enviar sozinho quando a internet voltar. Não precisa fazer de novo.</span></div>`,
      enviando: `${ic('relogio', 'ic grande')}<div><h2 tabindex="-1" data-foco-comp>Enviando o relatório de ${m}…</h2><span>Espere um pouco. Se a internet estiver fraca, ele fica guardado e vai sozinho.</span></div>`,
    }[e.fase];
    return `<main class="tela">${topoRel}
      <section class="cartao comprovante ${e.fase}" role="status" aria-live="polite">
        <div class="comp-topo">${cab}</div>
        <dl class="dados">
          <dt>Participou no ministério</dt><dd>${r.participou ? 'Sim' : 'Não'}</dd>
          <dt>Estudos bíblicos</dt><dd>${r.estudos}</dd>
          <dt>Horas</dt><dd>${r.horas ?? '—'}</dd>
        </dl>
        ${e.fase === 'enviando' || !jan.aberta ? '' : '<button class="botao claro" data-rel-corrigir>Corrigir</button>'}
        ${jan.aberta ? '' : `<p class="fraco pequeno">O prazo acabou no dia 10. O de ${MESES[jan.abre.getMonth()]} abre no dia ${diaMes(jan.abre)}.</p>`}
      </section>
    </main>`;
  }
  if (!jan.aberta) {
    return `<main class="tela">${topoRel}
      <section class="cartao bloco rel-fechado">${ic('relogio', 'ic grande')}<div><h2>Envio fechado agora</h2>
        <p>O relatório só pode ser mandado do <b>dia 25 ao dia 10</b>.</p>
        <p>O de <b>${nomeMes(jan.proximo)}</b> pode ser mandado de <b>${diaMes(jan.abre)}</b> até <b>${diaMes(jan.ate)}</b>.</p>
        <p class="fraco pequeno">O de ${m} não foi enviado e o prazo acabou no dia 10.</p></div></section>
    </main>`;
  }
  // formulário (novo, corrigindo ou depois de uma recusa)
  const v = e.dados && (e.editando || e.erroEnvio) ? e.dados : { participou: true, estudos: 0, horas: null };
  const desl = v.participou ? '' : 'disabled';
  return `<main class="tela">${topoRel}
    <p class="prazo-rel">${ic('relogio')}<span>Relatório de <b>${m}</b> · pode mandar até <b>${diaMes(jan.ate)}</b></span></p>
    ${e.erroEnvio ? '<div class="alerta-forte" role="alert"><div><b>Não foi enviado.</b><span>O servidor não aceitou. Confira e toque em Enviar de novo. Se continuar, saia do app e entre de novo.</span></div></div>' : ''}
    <form class="cartao form rel" data-form="relatorio" data-chave="relatorio-${relMes}-${e.editando ? 'corrigir' : 'novo'}" novalidate>
      <label class="check-grande"><input type="checkbox" name="participou" ${v.participou ? 'checked' : ''}><span>Participei de alguma forma no ministério durante o mês</span></label>
      <div class="campo">
        <label for="rel-estudos">Estudos bíblicos</label>
        <div class="passo">
          <button type="button" class="redondo grande sinal" data-rel-passo="-1" aria-label="Um estudo a menos" ${desl}>−</button>
          <input id="rel-estudos" name="estudos" inputmode="numeric" autocomplete="off" value="${v.participou ? v.estudos : 0}" aria-describedby="rel-erro-estudos" ${desl}>
          <button type="button" class="redondo grande sinal" data-rel-passo="1" aria-label="Um estudo a mais" ${desl}>+</button>
        </div>
        <p class="erro" id="rel-erro-estudos" aria-live="polite"></p>
      </div>
      <div class="campo">
        <label for="rel-horas">Horas <span class="fraco">(se for pioneiro/a)</span></label>
        <input id="rel-horas" name="horas" inputmode="numeric" autocomplete="off" value="${v.participou ? v.horas ?? '' : ''}" placeholder="Deixe vazio se não for" aria-describedby="rel-erro-horas" ${desl}>
        <p class="erro" id="rel-erro-horas" aria-live="polite"></p>
      </div>
      <p class="fraco pequeno" data-rel-dica ${v.participou ? 'hidden' : ''}>Quem não participou não informa estudos nem horas.</p>
      <button class="botao grande" type="submit">${ic('check')} Enviar relatório de ${m}</button>
      ${e.editando ? '<button type="button" class="botao claro" data-rel-cancelar>Cancelar</button>' : ''}
    </form>
  </main>`;
}

// visão do chefe / master: lê o mês inteiro e separa por grupo pelo CADASTRO (assim ninguém some por ter mandado sem grupo)
let relLista = null; // { mes, lista: [] | null, erro }
let relGrupoEscolhido = null;
function blocoDoGrupo() {
  const grupos = S.cadastro.grupos;
  let g = meuGrupo(), escolha = '';
  if (master()) {
    const opcoes = [...grupos, SEM_GRUPO];
    if (!opcoes.includes(relGrupoEscolhido)) relGrupoEscolhido = opcoes[0];
    g = relGrupoEscolhido;
    escolha = `<div class="chips" role="group" aria-label="Grupo">${opcoes.map((x) => `<button class="chip${x === g ? ' sel' : ''}" data-rel-grupo="${esc(x)}" aria-pressed="${x === g}">${x === SEM_GRUPO ? 'Sem grupo' : esc(x)}</button>`).join('')}</div>`;
  }
  if (!g) return '<p class="aviso-terr">Seu nome não está em nenhum grupo do cadastro. Peça ao responsável pelos territórios para colocar você no seu grupo.</p>';
  if (!relLista || relLista.mes !== relMes) {
    const mes = relMes;
    relLista = { mes, lista: null, erro: false };
    S.relatoriosDoMes(mes).then((l) => { if (relLista?.mes === mes) { relLista.lista = l; if (rota === 'relatorio') render(); } })
      .catch((e) => { console.warn(e); if (relLista?.mes === mes) { relLista.erro = true; if (rota === 'relatorio') render(); } });
  }
  if (relLista.erro) return `${escolha}<section class="cartao bloco erro-card" role="alert"><h2>Não deu para carregar os relatórios</h2><p>Confira a internet. Se continuar, saia do app e entre de novo.</p><button class="botao" data-rel-atualizar>Tentar de novo</button></section>`;
  if (!relLista.lista) return `${escolha}<p class="fraco centro">Carregando…</p>`;
  const todos = relLista.lista;
  const chaveDe = (p) => S.chaveNome(p.nome);
  const doCadastro = new Set(S.cadastro.pessoas.filter((p) => grupos.includes(p.grupo)).map(chaveDe));
  let recebidos, faltam = [];
  if (g === SEM_GRUPO) {
    recebidos = todos.filter((r) => !doCadastro.has(r.chave));
  } else {
    const membros = S.cadastro.pessoas.filter((p) => p.grupo === g);
    const chavesG = new Set(membros.map(chaveDe));
    recebidos = todos.filter((r) => chavesG.has(r.chave) || (r.grupo === g && !doCadastro.has(r.chave)));
    const enviaram = new Set(todos.map((r) => r.chave));
    faltam = membros.filter((p) => !enviaram.has(chaveDe(p))).map((p) => p.nome).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }
  recebidos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const tot = recebidos.reduce((s, r) => ({ est: s.est + (r.estudos || 0), hor: s.hor + (r.horas || 0), part: s.part + (r.participou ? 1 : 0) }), { est: 0, hor: 0, part: 0 });
  const titulo = g === SEM_GRUPO ? 'Sem grupo (fora do cadastro)' : esc(g);
  return `${escolha}<section class="cartao bloco">
      <div class="terr-linha"><h2>${titulo} · ${nomeMes(relMes)}</h2><span class="selo">${plural(recebidos.length, 'recebido', 'recebidos')}</span></div>
      ${g === SEM_GRUPO ? '<p class="fraco pequeno">Quem mandou o relatório com um nome que não está no cadastro. Cadastre a pessoa no grupo certo (aba Cadastro) que ela passa a aparecer lá.</p>' : ''}
      ${recebidos.length ? `<p class="fraco pequeno">${tot.part} participaram · ${plural(tot.est, 'estudo', 'estudos')} · ${plural(tot.hor, 'hora', 'horas')}</p>
      <ul class="cad-lista">${recebidos.map((r) => `<li><span class="cad-nome">${esc(r.nome)}<small class="fraco">${r.participou ? 'Participou' : 'Não participou'} · ${plural(r.estudos, 'estudo', 'estudos')}${r.horas ? ` · ${plural(r.horas, 'hora', 'horas')}` : ''}</small></span></li>`).join('')}</ul>` : `<p class="fraco">${g === SEM_GRUPO ? 'Nenhum relatório fora do cadastro.' : 'Ninguém do grupo enviou ainda.'}</p>`}
    </section>
    ${faltam.length ? `<section class="cartao bloco"><h2>Ainda não enviaram</h2><ul class="cad-lista">${faltam.map((n) => `<li><span class="cad-nome">${esc(n)}</span></li>`).join('')}</ul></section>` : ''}
    <button class="botao claro" data-rel-atualizar>Atualizar</button>`;
}

/** Confere os campos; devolve os valores ou null (e mostra a mensagem ao lado do campo). */
function lerFormRelatorio(f) {
  const participou = f.participou.checked;
  if (!participou) return { mes: relMes, participou: false, estudos: 0, horas: null };
  const est = f.estudos.value.trim(), hor = f.horas.value.trim();
  const estOk = /^\d{1,2}$/.test(est), horOk = hor === '' || (/^\d{1,3}$/.test(hor) && +hor >= 1 && +hor <= 300);
  document.getElementById('rel-erro-estudos').textContent = estOk ? '' : 'Use um número inteiro de 0 a 99.';
  document.getElementById('rel-erro-horas').textContent = horOk ? '' : 'Deixe vazio ou use um número inteiro de 1 a 300.';
  f.estudos.setAttribute('aria-invalid', String(!estOk));
  f.horas.setAttribute('aria-invalid', String(!horOk));
  if (!estOk || !horOk) { (estOk ? f.horas : f.estudos).focus(); return null; }
  return { mes: relMes, participou: true, estudos: +est, horas: hor === '' ? null : +hor };
}
/** "Não participei": zera e desliga estudos e horas. Também roda depois de cada redesenho. */
function sincronizarParticipou(f) {
  const sim = f.participou.checked;
  for (const el of [f.estudos, f.horas, ...f.querySelectorAll('[data-rel-passo]')]) el.disabled = !sim;
  if (!sim) { f.estudos.value = '0'; f.horas.value = ''; f.querySelectorAll('.erro').forEach((x) => { x.textContent = ''; }); }
  f.querySelector('[data-rel-dica]').hidden = sim;
}
document.addEventListener('change', (e) => {
  const c = e.target.closest('[data-form="relatorio"] input[name="participou"]');
  if (c) sincronizarParticipou(c.form);
});
document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-form="relatorio"]');
  if (!f) return;
  e.preventDefault();
  const v = lerFormRelatorio(f);
  if (!v) return;
  const jan = janelaRelatorio();
  if (!jan.aberta || v.mes !== jan.mes) { avisar('O prazo deste relatório acabou. Ele só pode ser mandado do dia 25 ao dia 10.', 'erro'); relEstado = null; render(); return; }
  limparAvisos();
  if (lembreteRel.mes === v.mes) lembreteRel.enviado = true;
  const { dados, confirmacao } = S.enviarRelatorio(v);
  const mes = v.mes;
  const focar = () => $('[data-foco-comp]', app)?.focus({ preventScroll: true });
  relEstado = { mes, fase: navigator.onLine ? 'enviando' : 'pendente', dados, confirmando: true };
  relLista = null;
  render(); scrollTo(0, 0); focar();
  // internet fraca: depois de 10 s sem resposta, mostra que ficou guardado no celular (e libera o Corrigir)
  const prazo = setTimeout(() => {
    if (relEstado?.dados === dados && relEstado.fase === 'enviando') { relEstado = { ...relEstado, fase: 'pendente' }; if (rota === 'relatorio') { render(); focar(); } }
  }, 10000);
  confirmacao.then(() => {
    clearTimeout(prazo);
    if (relEstado?.mes !== mes || relEstado.dados !== dados) return;
    relEstado = { mes, fase: 'enviado', dados };
    if (rota === 'relatorio') { render(); focar(); }
  }).catch((err) => {
    clearTimeout(prazo);
    console.warn('relatório recusado', err);
    if (relEstado?.mes !== mes || relEstado.dados !== dados) return;
    limparAvisos();
    relEstado = { mes, fase: 'form', editando: true, dados, erroEnvio: true };
    if (rota === 'relatorio') { render(); scrollTo(0, 0); $('.alerta-forte', app)?.setAttribute('tabindex', '-1'); $('.alerta-forte', app)?.focus({ preventScroll: true }); }
  });
});

// ---------- admin: designar território e cadastro
function telaDesignacoes() {
  const des = S.cadastro.designacoes || {};
  const livres = TERRITORIOS.filter((t) => !des[t.id]);
  const grupos = S.cadastro.grupos;
  const designados = TERRITORIOS.filter((t) => des[t.id]).length;
  return `<main class="tela">
    ${topo('Designações')}
    ${designados ? `<button class="botao claro perigo-txt" data-recolher-todos>${ic('bandeira')} Recolher todos os territórios (${designados})</button>` : ''}
    ${grupos.length ? '' : '<p class="fraco">Cadastre os grupos na aba Cadastro primeiro.</p>'}
    ${grupos.map((g) => {
      const ts = TERRITORIOS.filter((t) => des[t.id]?.grupo === g);
      return `<section class="cartao bloco ${ts.length ? '' : 'sem-terr'}">
        <div class="terr-linha"><h2>${esc(g)}</h2><span class="${ts.length ? 'selo' : 'selo vermelho'}">${ts.length ? plural(ts.length, 'território', 'territórios') : 'SEM TERRITÓRIO'}</span></div>
        ${ts.length ? `<ul class="cad-lista">${ts.map((t) => `<li><span class="cad-nome">${esc(t.nome)}<small class="fraco">${esc(t.bairro)} · desde ${dataCurta(des[t.id].desde)} (${haQuanto(des[t.id].desde)})</small></span>
          <button class="mini" data-revogar="${esc(t.id)}">Revogar</button></li>`).join('')}</ul>` : ''}
        <button class="botao ${ts.length ? 'claro' : ''}" data-designar-grupo="${esc(g)}">${ic('mais')} Designar território</button>
      </section>`;
    }).join('')}
    <section class="cartao bloco"><h2>Territórios livres</h2>
      ${livres.length ? `<ul class="cad-lista">${livres.map((t) => `<li><span class="cad-nome">${esc(t.nome)}<small class="fraco">${esc(t.bairro)}</small></span></li>`).join('')}</ul>` : '<p class="fraco">Todos os territórios estão designados.</p>'}
    </section>
  </main>`;
}
function recolherTodos() {
  const n = TERRITORIOS.filter((t) => S.cadastro.designacoes?.[t.id]).length;
  folha(`<h2>Recolher todos os ${n} territórios?</h2>
    <p class="erro">Todos os grupos vão ficar sem território, e nenhum grupo pode pregar assim até receber outro.</p>
    <p class="fraco">Os territórios ficam livres. O histórico das faces continua.</p>
    <button class="botao grande perigo" data-confirma>Recolher todos</button><button class="botao claro" data-fechar>Cancelar</button>`, (f) => {
    $('[data-confirma]', f).addEventListener('click', () => { fechar(); S.revogarTodos(); avisar('Todos os territórios foram recolhidos.', 'ok'); });
  });
}
function escolherTerritorio(g) {
  const des = S.cadastro.designacoes || {};
  const ordem = [...TERRITORIOS].sort((a, b) => (!!des[a.id] - !!des[b.id]) || a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }));
  folha(`<h2>Designar ao ${esc(g)}</h2><p class="fraco pequeno">Escolha o território.</p>
    <div class="escolha">${ordem.map((t) => `<button class="face-btn" data-escolher="${esc(t.id)}"><span class="face-txt"><b>${esc(t.nome)}</b><span class="pequeno fraco">${esc(t.bairro)} · ${des[t.id] ? `com o ${esc(des[t.id].grupo)}` : 'livre'}</span></span></button>`).join('')}</div>
    <button class="botao claro" data-fechar>Cancelar</button>`, (el) => {
    el.querySelectorAll('[data-escolher]').forEach((b) => b.addEventListener('click', () => confirmarDesignacao(b.dataset.escolher, g)));
  });
}
function confirmarDesignacao(tId, g) {
  const t = territorio(tId), antes = designacao(tId)?.grupo;
  folha(`<h2>Designar o ${esc(t.nome)} ao ${esc(g)}?</h2>
    ${antes && antes !== g ? `<p>Ele sai do <b>${esc(antes)}</b>.</p>` : ''}
    <p class="fraco">O histórico do território zera: todas as faces ficam cinza (sem registro) e saem da lista.</p>
    <button class="botao grande" data-confirma>Designar</button><button class="botao claro" data-fechar>Cancelar</button>`, (f) => {
    $('[data-confirma]', f).addEventListener('click', () => { fechar(); S.designarPara(tId, g); avisar(`${t.nome} designado ao ${g}.`, 'ok'); });
  });
}
function confirmarRevogar(tId) {
  const t = territorio(tId), g = designacao(tId)?.grupo;
  const sobra = TERRITORIOS.filter((x) => x.id !== tId && designacao(x.id)?.grupo === g).length;
  folha(`<h2>Revogar o ${esc(t.nome)} do ${esc(g)}?</h2>
    ${sobra ? '' : `<p class="erro">O ${esc(g)} vai ficar sem nenhum território, e o grupo não pode pregar assim.</p>`}
    <p class="fraco">O território fica livre. O histórico das faces continua.</p>
    <button class="botao grande perigo" data-confirma>Revogar</button><button class="botao claro" data-fechar>Cancelar</button>`, (f) => {
    $('[data-confirma]', f).addEventListener('click', () => { fechar(); S.revogar(tId); avisar(`${t.nome} agora está livre.`); });
  });
}

// lembrete forte para o admin: ao abrir, ao voltar para o app e a cada meia hora (no máximo a cada 3 h), com notificação no celular
const LEMBRETE = 'territorio.lembrete', INTERVALO = 3 * 3600e3;
let lembrarAoAbrir = true; // ao abrir o app e ao entrar, sempre (assim que o cadastro estiver carregado)
async function lembrarAdmin(forcar = false) {
  if (!S.sessao || !admin()) return;
  const sem = gruposSem();
  if (!sem.length) return;
  if (lembrarAoAbrir) { lembrarAoAbrir = false; forcar = true; }
  if (!forcar && Date.now() - (+localStorage.getItem(LEMBRETE) || 0) < INTERVALO) return;
  localStorage.setItem(LEMBRETE, String(Date.now()));
  const corpo = `${sem.join(', ')} ${sem.length === 1 ? 'está' : 'estão'} sem território designado. Nenhum grupo pode pregar sem território.`;
  const curto = sem.length === 1 ? 'Nenhum grupo pode pregar sem território designado.' : corpo;
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      const op = { body: corpo, tag: 'sem-territorio', renotify: true, requireInteraction: true, icon: 'icons/icon-192.png', data: { url: './index.html#designar' } };
      if (reg) await reg.showNotification('Grupo sem território!', op); else new Notification('Grupo sem território!', op);
    } catch (e) { console.warn('notificação', e); }
  }
  if (document.visibilityState === 'visible' && !sobre.className) {
    folha(`<div class="alerta-forte grande-alerta">${ic('alerta', 'ic grande')}<div><b>${sem.length === 1 ? `${esc(sem[0])} está sem território!` : 'Grupos sem território!'}</b><span>${esc(curto)}</span></div></div>
      <button class="botao grande" data-ir-designar>Designar agora</button><button class="botao claro" data-fechar>Depois</button>`, (f) => {
      $('[data-ir-designar]', f).addEventListener('click', () => { fechar(); ir('designar'); });
    });
  }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') lembrarAdmin(); });
setInterval(() => lembrarAdmin(), 30 * 60e3);

function telaCadastro() {
  const { grupos, pessoas } = S.cadastro;
  const ordem = pessoas.map((p, i) => ({ ...p, i })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const opcoes = (atual) => `<option value="">Sem grupo</option>${grupos.map((g) => `<option${g === atual ? ' selected' : ''}>${esc(g)}</option>`).join('')}`;
  const blocos = [...grupos, ''].map((g) => {
    const ps = g ? ordem.filter((p) => p.grupo === g) : ordem.filter((p) => !grupos.includes(p.grupo));
    if (!ps.length) return '';
    return `<h3 class="rua-nome">${g ? esc(g) : 'Sem grupo'} <span class="fraco pequeno">· ${ps.length}</span></h3>
      <ul class="cad-lista">${ps.map((p) => `<li class="cad-pessoa"><span class="cad-nome">${esc(p.nome)}</span>
        <button class="mini" data-tirar-pessoa="${p.i}" aria-label="Remover ${esc(p.nome)}">Remover</button>
        <div class="cad-ctrl"><label class="mini-check" title="Chefe do grupo"><input type="checkbox" data-chefe="${p.i}" ${p.chefe ? 'checked' : ''} ${p.grupo ? '' : 'disabled'} aria-label="${esc(p.nome)} é chefe do grupo"><span>chefe</span></label>
        <button class="cad-grupo" data-escolher-grupo="${p.i}" aria-label="Grupo de ${esc(p.nome)}: ${esc(p.grupo || 'sem grupo')}. Trocar"><span>${esc(p.grupo || 'Sem grupo')}</span>${ic('avancar')}</button></div></li>`).join('')}</ul>`;
  }).join('');
  return `<main class="tela">
    ${topo('Cadastro')}
    <section class="cartao bloco">
      <h2>Grupos</h2>
      ${grupos.length ? `<ul class="cad-lista">${grupos.map((g) => `<li><span class="cad-nome">${esc(g)}<small class="fraco">${plural(pessoas.filter((p) => p.grupo === g).length, 'pessoa', 'pessoas')}</small></span>
        <button class="mini" data-tirar-grupo="${esc(g)}">Remover</button></li>`).join('')}</ul>` : '<p class="fraco">Nenhum grupo ainda.</p>'}
      <form class="linha-form" data-form="grupo"><input name="grupo" placeholder="Novo grupo" maxlength="40" autocapitalize="words"><button class="botao">Adicionar</button></form>
    </section>
    <section class="cartao bloco">
      <h2>Pessoas</h2>
      <p class="fraco pequeno">Quando a pessoa entra no app com o mesmo nome, o grupo dela aparece sozinho. Marque <b>chefe</b> em quem é chefe do grupo: um responsável pelos territórios marcado como chefe também vê os relatórios do grupo.</p>
      <form class="form-cad" data-form="pessoa">
        <input name="nome" placeholder="Nome da pessoa" maxlength="40" autocapitalize="words">
        <select name="grupo" aria-label="Grupo">${opcoes('')}</select>
        <button class="botao">Adicionar pessoa</button>
      </form>
      ${blocos || '<p class="fraco">Nenhuma pessoa ainda.</p>'}
    </section>
  </main>`;
}
function tirarGrupo(g) {
  const n = S.cadastro.pessoas.filter((p) => p.grupo === g).length;
  folha(`<h2>Remover o ${esc(g)}?</h2>${n ? `<p class="fraco">${plural(n, 'pessoa fica', 'pessoas ficam')} sem grupo.</p>` : ''}
    <button class="botao grande perigo" data-confirma>Remover</button><button class="botao claro" data-fechar>Cancelar</button>`, (f) => {
    $('[data-confirma]', f).addEventListener('click', () => {
      fechar();
      const c = S.cadastro;
      S.salvarCadastro({ grupos: c.grupos.filter((x) => x !== g), pessoas: c.pessoas.map((p) => (p.grupo === g ? { ...p, grupo: '' } : p)) });
    });
  });
}
function escolherGrupo(i) {
  const c = S.cadastro, p = c.pessoas[i];
  if (!p) return;
  folha(`<h2>Grupo de ${esc(p.nome)}</h2>
    <div class="escolha">${['', ...c.grupos].map((g) => `<button class="face-btn" data-grupo-novo="${esc(g)}" aria-pressed="${(p.grupo || '') === g}"><span class="face-txt"><b>${g ? esc(g) : 'Sem grupo'}</b></span>${(p.grupo || '') === g ? ic('check') : ''}</button>`).join('')}</div>
    <button class="botao claro" data-fechar>Cancelar</button>`, (f) => {
    f.querySelectorAll('[data-grupo-novo]').forEach((b) => b.addEventListener('click', () => {
      fechar();
      const g = b.dataset.grupoNovo, cc = S.cadastro;
      if ((cc.pessoas[i]?.grupo || '') === g) return;
      S.salvarCadastro({ grupos: cc.grupos, pessoas: cc.pessoas.map((x, j) => (j === i ? { ...x, grupo: g, chefe: g ? x.chefe : false } : x)) });
      avisar(g ? `${p.nome} agora está no ${g}.` : `${p.nome} ficou sem grupo.`, 'ok');
    }));
  });
}
function tirarPessoa(i) {
  const c = S.cadastro, p = c.pessoas[i];
  if (!p) return;
  folha(`<h2>Remover ${esc(p.nome)} do cadastro?</h2><p class="fraco">A pessoa continua podendo entrar no app, só não aparece mais com grupo.</p>
    <button class="botao grande perigo" data-confirma>Remover</button><button class="botao claro" data-fechar>Cancelar</button>`, (f) => {
    $('[data-confirma]', f).addEventListener('click', () => { fechar(); S.salvarCadastro({ grupos: c.grupos, pessoas: c.pessoas.filter((_, j) => j !== i) }); });
  });
}
document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-form]');
  if (!f) return;
  e.preventDefault();
  const c = S.cadastro;
  if (f.dataset.form === 'grupo') {
    const g = f.grupo.value.trim().replace(/\s+/g, ' ');
    if (!g) return;
    if (c.grupos.some((x) => S.mesmoNome(x, g))) { avisar('Esse grupo já existe.'); return; }
    f.reset();
    S.salvarCadastro({ grupos: [...c.grupos, g], pessoas: c.pessoas });
    avisar(`${g} adicionado.`, 'ok');
  }
  if (f.dataset.form === 'pessoa') {
    const nome = f.nome.value.trim().replace(/\s+/g, ' '), grupo = f.grupo.value;
    if (nome.length < 2) { avisar('Escreva o nome da pessoa.'); return; }
    if (c.pessoas.some((p) => S.mesmoNome(p.nome, nome))) { avisar('Essa pessoa já está no cadastro.'); return; }
    f.reset();
    S.salvarCadastro({ grupos: c.grupos, pessoas: [...c.pessoas, { nome, grupo }] });
    avisar(`${nome} cadastrado.`, 'ok');
  }
});
document.addEventListener('change', (e) => {
  const ch = e.target.closest('[data-chefe]');
  if (ch) {
    const c = S.cadastro, i = +ch.dataset.chefe;
    S.salvarCadastro({ grupos: c.grupos, pessoas: c.pessoas.map((p, j) => (j === i ? { ...p, chefe: ch.checked } : p)) });
    avisar(ch.checked ? `${c.pessoas[i].nome} agora é chefe do ${c.pessoas[i].grupo}.` : `${c.pessoas[i].nome} não é mais chefe.`, 'ok');
    return;
  }
});

// ---------- rotas
let rota = '';
// histórico: sem aba, vai virar o painel do admin (os registros continuam sendo gravados)
const TELAS = { lista: telaLista, territorios: telaTerritorios, relatorio: telaRelatorio, historico: () => (admin() ? telaHistorico() : telaLista()), cadastro: () => (admin() ? telaCadastro() : telaLista()), designar: () => (admin() ? telaDesignacoes() : telaLista()), painel: () => (admin() ? telaPainel() : telaLista()) };
function montarAbas() {
  const lista = [['lista', 'lua', 'Noite'], ['territorios', 'mapa', 'Territórios'], ['relatorio', 'relatorio', 'Relatório']];
  if (admin()) lista.push(['designar', 'bandeira', 'Designar'], ['cadastro', 'pessoas', 'Cadastro'], ['painel', 'grafico', 'Painel']);
  const html = lista.map(([r, i, n]) => `<button data-ir="${r}">${ic(i)}<span>${n}</span></button>`).join('');
  if (abas.dataset.html !== html) { abas.innerHTML = html; abas.dataset.html = html; }
}
/** O que a pessoa está digitando sobrevive quando a tela se redesenha (internet caiu/voltou, chegou dado novo). */
function guardarDigitado() {
  const g = { campos: {}, foco: null, botao: null };
  // botão com foco (mês, visão, grupo...): volta para o equivalente depois do redesenho
  const ativo = document.activeElement;
  if (ativo && app.contains(ativo) && ativo.tagName === 'BUTTON') {
    const at = [...ativo.attributes].find((x) => x.name.startsWith('data-') && x.name !== 'data-fechar');
    if (at) g.botao = `button[${at.name}="${CSS.escape(at.value)}"]`;
  }
  app.querySelectorAll('form[data-form] input, form[data-form] select').forEach((el) => {
    const f = el.form, k = `${f.dataset.chave || f.dataset.form}:${el.name || el.id}`;
    g.campos[k] = el.type === 'checkbox' ? el.checked : el.value;
    if (el === document.activeElement) g.foco = { k, ini: el.selectionStart, fim: el.selectionEnd };
  });
  return g;
}
function devolverDigitado(g) {
  app.querySelectorAll('form[data-form] input, form[data-form] select').forEach((el) => {
    const f = el.form, k = `${f.dataset.chave || f.dataset.form}:${el.name || el.id}`;
    if (!(k in g.campos)) return;
    if (el.type === 'checkbox') el.checked = g.campos[k]; else el.value = g.campos[k];
    if (g.foco?.k === k) { el.focus(); try { el.setSelectionRange(g.foco.ini, g.foco.fim); } catch { /* campo sem seleção */ } }
  });
  if (g.botao && (!document.activeElement || document.activeElement === document.body)) app.querySelector(g.botao)?.focus({ preventScroll: true });
}
function render() {
  if (!S.sessao) return telaEntrar();
  abas.hidden = !!selecionando;
  montarAbas();
  const [nome, arg] = rota.split('/');
  const digitado = guardarDigitado();
  app.innerHTML = nome === 'mapa' ? telaMapa(arg) : (TELAS[nome] || telaLista)();
  devolverDigitado(digitado);
  if (rascunho && app.querySelector('form[data-form]')) {
    const tem = [...app.querySelectorAll('form[data-form] input, form[data-form] select')].some((el) => `${el.form.dataset.chave || el.form.dataset.form}:${el.name || el.id}` in rascunho.campos);
    if (tem) { devolverDigitado(rascunho); rascunho = null; }
  }
  if (zoom && (nome !== 'mapa' || arg !== zoom.tId)) zoom = null; // saiu do território: fecha o ampliado
  desenharZoom();
  const fr = $('[data-form="relatorio"]', app);
  if (fr) sincronizarParticipou(fr);
  const ativa = nome === 'mapa' ? 'territorios' : nome;
  abas.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', b.dataset.ir === ativa ? 'page' : 'false'));
}
function ir(r, trocarHistorico) {
  if (r !== rota) { selecionando = null; if (r === 'historico') historico = null; if (r === 'painel') painel = null; if (r === 'relatorio') { relLista = null; if (relEstado?.erroEnvio) relMes = relEstado.mes; else { relMes = null; relEstado = null; } } }
  rota = r;
  const h = `#${r}`;
  if (location.hash !== h) (trocarHistorico ? history.replaceState : history.pushState).call(history, null, '', h);
  render();
  scrollTo(0, 0);
}
addEventListener('popstate', () => { ir(location.hash.slice(1) || 'lista', true); });

// cliques
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-ampliar],[data-zoom],[data-zoom-fechar],[data-zoom-girar],[data-rel-tentar],[data-rel-grupo],[data-rel-visao],[data-rel-mes],[data-rel-passo],[data-rel-corrigir],[data-rel-cancelar],[data-rel-atualizar],[data-ativar-avisos],[data-designar-grupo],[data-recolher-todos],[data-revogar],[data-tirar-grupo],[data-tirar-pessoa],[data-escolher-grupo],[data-visao],[data-ir],[data-face],[data-saida],[data-salvar-saida],[data-cancelar-saida],[data-sair],[data-recarregar]');
  if (!el || sobre.contains(el)) return;
  if (el.dataset.recolherTodos !== undefined) { recolherTodos(); return; }
  if (el.dataset.escolherGrupo) { escolherGrupo(+el.dataset.escolherGrupo); return; }
  if (el.dataset.visao) { visao = el.dataset.visao; render(); return; }
  if (el.dataset.relVisao) { relVisao = el.dataset.relVisao; render(); $(`[data-rel-visao="${relVisao}"]`)?.focus(); return; }
  if (el.dataset.relGrupo) { relGrupoEscolhido = el.dataset.relGrupo; render(); $(`[data-rel-grupo="${CSS.escape(relGrupoEscolhido)}"]`)?.focus(); return; }
  if (el.dataset.relTentar !== undefined) { relEstado = null; render(); return; }
  if (el.dataset.zoomGirar !== undefined) { zoom.girado = !zoom.girado; zoom.nivel = zoom.girado ? 1 : 2; desenharZoom(true); document.querySelector('#zoom [data-zoom-girar]')?.focus(); return; }
  if (el.dataset.ampliar) {
    const tz = territorio(el.dataset.ampliar), caixa = $('.mapa-cartao svg.mapa', app)?.viewBox.baseVal;
    const largo = deitarMelhor(caixa);
    zoom = { tId: tz.id, nivel: largo || innerWidth > innerHeight ? 1 : 2, girado: largo, retrato: innerHeight > innerWidth }; desenharZoom(true);
    if (largo) { document.querySelector('#zoom [data-zoom-fechar]')?.focus(); return; }
    // enquadra na altura útil: se sobra espaço em cima e embaixo, aumenta (até 3x)
    const c = document.querySelector('#zoom .zoom-corpo'), m = c?.querySelector('svg.mapa');
    if (c && m) { const ideal = 2 * (c.clientHeight * 0.9) / m.getBoundingClientRect().height; const nv = [...NIVEIS].reverse().find((n) => n <= Math.min(3, ideal)) || 2; if (nv > 2) { zoom.nivel = nv; desenharZoom(true); } } // de novo no meio, no tamanho novo
    document.querySelector('#zoom [data-zoom-fechar]')?.focus(); return;
  }
  if (el.dataset.zoom) { mudarZoom(Number(el.dataset.zoom)); return; }
  if (el.dataset.zoomFechar !== undefined) { const id = zoom?.tId; zoom = null; desenharZoom(); document.querySelector(`[data-ampliar="${id}"]`)?.focus(); return; }
  if (el.dataset.relMes) { relMes = el.dataset.relMes; render(); $(`[data-rel-mes="${relMes}"]`)?.focus(); return; }
  if (el.dataset.relPasso) { const i = $('#rel-estudos'); const n = Math.min(99, Math.max(0, (parseInt(i.value, 10) || 0) + Number(el.dataset.relPasso))); i.value = n; $('#rel-erro-estudos').textContent = ''; return; }
  if (el.dataset.relCorrigir !== undefined) { relEstado = { mes: relEstado.mes, fase: 'form', editando: true, dados: relEstado.dados }; render(); $('#rel-estudos:not(:disabled)')?.focus(); return; }
  if (el.dataset.relCancelar !== undefined) { relEstado = null; render(); return; }
  if (el.dataset.relAtualizar !== undefined) { relLista = null; render(); return; }
  if (el.dataset.designarGrupo !== undefined) return escolherTerritorio(el.dataset.designarGrupo);
  if (el.dataset.revogar) return confirmarRevogar(el.dataset.revogar);
  if (el.dataset.ativarAvisos !== undefined) { Notification.requestPermission().then((p) => { if (p === 'granted') { avisar('Avisos ligados neste celular.', 'ok'); localStorage.removeItem(LEMBRETE); lembrarAdmin(true); } render(); }); return; }
  if (el.dataset.tirarGrupo !== undefined) return tirarGrupo(el.dataset.tirarGrupo);
  if (el.dataset.tirarPessoa !== undefined) return tirarPessoa(+el.dataset.tirarPessoa);
  if (el.dataset.cancelarSaida !== undefined || (el.dataset.cancelar !== undefined && selecionando)) { selecionando = null; render(); return; }
  if (el.dataset.ir) return ir(el.dataset.ir);
  if (el.dataset.saida) { selecionando = new Set(); modoSel = 'feitas'; fixas = new Set(); render(); scrollTo(0, 0); return; }
  if (el.dataset.salvarSaida !== undefined) return salvarSaida(rota.split('/')[1]);
  if (el.dataset.recarregar !== undefined) { historico = null; render(); return; }
  if (el.dataset.sair !== undefined) {
    folha(`<h2>Sair do app?</h2><p class="fraco">Para entrar de novo vai precisar do nome e da senha.</p>
      <button class="botao grande perigo" data-confirma>Sair</button><button class="botao claro" data-fechar>Cancelar</button>`, (f) => {
      $('[data-confirma]', f).addEventListener('click', async () => { fechar(); await S.sair(); rota = ''; zerarRelatorio(); telaEntrar(); });
    });
    return;
  }
  if (el.dataset.face) {
    const id = el.dataset.face;
    if (selecionando) { if (!fixas.has(id)) { selecionando.has(id) ? selecionando.delete(id) : selecionando.add(id); render(); } return; }
    return folhaFace(id);
  }
});
// teclado no mapa (os lados do SVG têm role=button)
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('g[data-face]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
});

S.aoMudar((o) => {
  if (o === 'saiu') { zerarRelatorio(); rota = ''; avisar('Sua sessão acabou. Entre de novo.'); return telaEntrar(); }
  if (o === 'recusado') { avisar('O servidor recusou uma marcação. Entre de novo e tente outra vez.', 'erro'); return; }
  if (S.sessao && !sobre.className) render();
  if (o === 'cadastro') lembrarAdmin();
});
addEventListener('online', () => S.sessao && render());
addEventListener('offline', () => S.sessao && render());

// ---------- partida
(async () => {
  try { await S.iniciar(); } catch (e) { console.error(e); app.innerHTML = '<main class="tela"><div class="vazio"><b>Não deu para abrir.</b><span class="fraco">Confira a internet e abra de novo.</span></div></main>'; return; }
  rota = location.hash.slice(1) || 'lista';
  try { rascunho = JSON.parse(sessionStorage.getItem(DIGITADO) || 'null'); } catch { rascunho = null; }
  sessionStorage.removeItem(DIGITADO);
  if (rascunho?.relMes) relMes = rascunho.relMes; // volta no mês que estava escolhido no Relatório
  const veioDeAtualizar = !!rascunho?.manual; // só o toque em Atualizar: a atualização sozinha ao abrir mantém o aviso "ao abrir" do admin
  if (veioDeAtualizar) lembrarAoAbrir = false; // recarregou pelo Atualizar: o alerta do admin não cobre o que foi devolvido (volta no lembrete normal)
  if (S.sessao) { ir(rota, true); if (!veioDeAtualizar) lembrarAdmin(); conferirRelatorio(); } else { telaEntrar('', rascunho?.entrarNome ? { nome: rascunho.entrarNome } : null); rascunho = null; }
})();

// ---------- lembrete do relatório: do dia 1 ao 10, enquanto a pessoa não mandou o do mês anterior
let lembreteRel = { mes: null, enviado: null };
function faixaRelatorio() {
  const jan = janelaRelatorio(), d = hoje();
  if (rota === 'relatorio' || !jan.aberta || d.getDate() > 10 || lembreteRel.mes !== jan.mes || lembreteRel.enviado !== false) return '';
  const faltam = jan.ate.getDate() - d.getDate();
  return `<button class="faixa-rel" data-ir="relatorio">${ic('relatorio')}<span><b>Mande seu relatório de ${nomeMes(jan.mes)}</b>${faltam ? `Até o dia 10 · ${faltam === 1 ? 'falta 1 dia' : `faltam ${faltam} dias`}` : 'Hoje é o último dia'}</span>${ic('avancar')}</button>`;
}
const LEMBRETE_REL = 'territorio.lembreteRel';
async function conferirRelatorio() {
  const jan = janelaRelatorio();
  if (!S.sessao || !jan.aberta || hoje().getDate() > 10) return;
  try {
    const r = await S.meuRelatorio(jan.mes);
    const antes = lembreteRel.enviado;
    lembreteRel = { mes: jan.mes, enviado: !!r }; // meuRelatorio também acha o que ficou guardado no celular sem internet
    if (lembreteRel.enviado !== antes && !sobre.className && rota !== 'relatorio') render();
    const dia = hoje().toDateString();
    if (!lembreteRel.enviado && 'Notification' in window && Notification.permission === 'granted' && localStorage.getItem(LEMBRETE_REL) !== dia) {
      localStorage.setItem(LEMBRETE_REL, dia);
      const reg = await navigator.serviceWorker?.getRegistration();
      const op = { body: `Mande até o dia 10 de ${MESES[jan.ate.getMonth()]}.`, tag: 'relatorio', icon: 'icons/icon-192.png', data: { url: './index.html#relatorio' } };
      if (reg) await reg.showNotification(`Relatório de ${nomeMes(jan.mes)}`, op); else new Notification(`Relatório de ${nomeMes(jan.mes)}`, op);
    }
  } catch (e) { console.warn('lembrete do relatório', e); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') conferirRelatorio(); });

// ---------- instalar o app no celular
// Android (Chrome): o navegador avisa que dá para instalar (beforeinstallprompt) e o botão abre a pergunta dele.
// iPhone: não existe esse aviso; o botão mostra o passo a passo do Safari (Compartilhar > Adicionar à Tela de Início).
let pedidoInstalar = null;
const INSTALAR_DEPOIS = 'territorio.instalarDepois';
const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ehIPhone = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function faixaInstalar() {
  if (instalado() || (!pedidoInstalar && !ehIPhone())) return '';
  if (Date.now() - (+localStorage.getItem(INSTALAR_DEPOIS) || 0) < 3 * DIA) return '';
  return `<div class="faixa-instalar">${ic('baixar')}<span><b>Instale o app no celular</b>Abre direto da tela inicial, como um aplicativo.</span>
    <div class="faixa-botoes"><button class="botao" data-instalar>Instalar</button><button class="mini cinza" data-instalar-depois>Agora não</button></div></div>`;
}
/** Mostra ou tira a faixa de instalar sem redesenhar o que a pessoa está digitando. */
function atualizarFaixaInstalar() {
  const html = faixaInstalar(), atual = $('.faixa-instalar', app);
  if (!html) { atual?.remove(); return; }
  if (atual) return;
  const antes = $('.entrar form', app) || $('.topo', app)?.nextElementSibling;
  antes?.insertAdjacentHTML('beforebegin', html);
}
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedidoInstalar = e; atualizarFaixaInstalar(); });
addEventListener('appinstalled', () => { pedidoInstalar = null; atualizarFaixaInstalar(); avisar('App instalado. Abra pelo ícone Território na tela inicial.', 'ok'); });
document.addEventListener('click', async (e) => {
  if (e.target.closest('[data-instalar-depois]')) { localStorage.setItem(INSTALAR_DEPOIS, String(Date.now())); atualizarFaixaInstalar(); return; }
  if (!e.target.closest('[data-instalar]')) return;
  if (pedidoInstalar) {
    const p = pedidoInstalar; pedidoInstalar = null;
    try { await p.prompt(); await p.userChoice; } catch (err) { console.warn('instalar', err); }
    atualizarFaixaInstalar();
    return;
  }
  folha(`<h2>Instalar no iPhone</h2>
    <ol class="passos">
      <li>Toque em <b>Compartilhar</b> ${ic('compartilhar', 'ic em-linha')}. Se não estiver na barra, toque antes em <b>⋯</b> (iPhone mais novo).</li>
      <li>Role e toque em <b>Adicionar à Tela de Início</b>.</li>
      <li>Deixe <b>Abrir como app</b> ligado, se aparecer, e toque em <b>Adicionar</b>.</li>
      <li>Pronto: abra pelo ícone <b>Território</b> na tela inicial.</li>
    </ol>
    <button class="botao grande" data-fechar>Entendi</button>`);
});

// ---------- versão nova do app
// Quando sai uma versão nova (publicar no GitHub Pages), o celular baixa em segundo plano.
// Se o app acabou de abrir e a pessoa ainda não mexeu, aplica sozinho (um recarregar rápido).
// Senão aparece a barra "Versão nova do app" com o botão Atualizar: um toque e pronto, sem fechar e abrir.
let swNovo = null, mexeu = false, pediuVersao = false, rascunho = null;
const DIGITADO = 'territorio.digitado'; // o que estava nos campos antes de atualizar volta depois
const abriuEm = Date.now();
['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => { mexeu = true; }, { once: true, capture: true }));
function aplicarVersao(manual = true) {
  if (!swNovo) return;
  const b = $('#atualizar button');
  if (b) { b.disabled = true; b.textContent = 'Atualizando…'; }
  pediuVersao = true;
  try { sessionStorage.setItem(DIGITADO, JSON.stringify({ ...guardarDigitado(), entrarNome: $('.entrar input[name=nome]', app)?.value || '', relMes, manual })); } catch { /* sem espaço: segue */ } // a senha nunca vai junto
  swNovo.postMessage('atualizar');
  setTimeout(() => location.reload(), 4000); // se o navegador não trocar sozinho, recarrega mesmo assim
}
function versaoPronta(w) {
  swNovo = w;
  if (!mexeu && Date.now() - abriuEm < 10e3) { aplicarVersao(false); return; } // ninguém mexeu ainda (folha aberta só pode ser do próprio app)
  if ($('#atualizar')) return;
  document.body.insertAdjacentHTML('beforeend', `<div id="atualizar" role="status">${ic('atualizar')}<span><b>Versão nova</b>Toque para atualizar.</span><button class="botao" data-atualizar-app>Atualizar</button></div>`);
  $('#atualizar button').addEventListener('click', () => aplicarVersao(true));
}
async function vigiarVersao() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const tinhaVersao = !!navigator.serviceWorker.controller; // na primeira visita não há versão velha: nada para trocar
  let recarregando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if ((!tinhaVersao && !pediuVersao) || recarregando) return; recarregando = true; location.reload(); });
  const reg = await navigator.serviceWorker.register('sw.js');
  if (reg.waiting && tinhaVersao) versaoPronta(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const w = reg.installing;
    w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) versaoPronta(w); });
  });
  // procura versão nova ao voltar para o app e a cada 30 minutos com ele aberto
  const procurar = () => reg.update().catch(() => { /* sem internet: tenta depois */ });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') procurar(); });
  setInterval(procurar, 30 * 60e3);
}
vigiarVersao().catch((e) => console.warn('service worker', e));

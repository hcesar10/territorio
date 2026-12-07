// Dados compartilhados (camada de dados: nenhuma tela aqui). Com FIREBASE configurado, tudo vai para o Firestore e chega na hora para todo mundo;
// sem internet, o Firestore guarda no aparelho e envia quando a conexão voltar.
// Sem configuração, roda em modo demonstração (memória, dados de exemplo).
import { FIREBASE, SDK } from '../config.js';
import { chaveNome, mesmoNome } from '../regras/nomes.js';
import { mesDe } from '../regras/datas.js';
import { dadosDemo } from './demo.js';

export { chaveNome, mesDe }; // continuam saindo daqui (as receitas de teste usam S.chaveNome)

const LS = 'territorio.sessao';
export const demo = !FIREBASE;
export let sessao = null; // { nome, nivel: 'pregador' | 'responsavel' (chefe de grupo) | 'admin' (responsável pelos territórios) | 'master' | 'pessoal' (entrou com PIN: acessos marcados no Cadastro) }

// Cadastro feito pelo admin: grupos e pessoas. O grupo de quem entra sai daqui, pelo nome.
export let cadastro = { grupos: [], pessoas: [], designacoes: {}, lados: {}, excluidas: {} };
// pessoas: [{ nome, grupo }] · designacoes: { <território>: { grupo, desde } } · lados: { <face>: 'par' | 'impar' } (ajuste do admin)
export const grupoDe = (nome) => cadastro.pessoas.find((p) => mesmoNome(p.nome, nome))?.grupo || '';
export { mesmoNome };
/** A pessoa está marcada no cadastro como chefe do grupo dela? */
export const ehChefeNoCadastro = (nome) => cadastro.pessoas.some((p) => p.chefe && p.grupo && mesmoNome(p.nome, nome));
/** Accesses that can be ticked per person in the Cadastro tab (only the admin master ticks them; the chefe box is separate). */
export const ACESSOS = ['cadastro', 'designar', 'painel', 'relatorios'];
/** Writes whole territories (chefe actions) — same test as responsavel() in firestore.rules. */
const writesWhole = () => ['responsavel', 'admin', 'master'].includes(sessao?.nivel)
  || (sessao?.nivel === 'pessoal' && [...(cadastro.chefesChaves || []), ...(cadastro.acessosChaves?.designar || [])].includes(chaveNome(sessao.nome)));

let fb = null; // módulos do Firebase
let db = null, auth = null;

// ---------- estado local que a interface lê
export const faces = new Map(); // id -> { status, ultima: Date|null, abertaPor, abertaGrupo, abertaEm, feitaPor }
export let registros = [];
let avisar = () => {};
export function aoMudar(fn) { avisar = fn; }

const paraData = (v) => (v == null ? null : v.toDate ? v.toDate() : new Date(v));
// guarda também os valores crus (Timestamp), porque o "antes" de um registro precisa ser igual ao que está no banco
function lerFace(d) {
  return { ...d, ultima: paraData(d.ultima), abertaEm: paraData(d.abertaEm), feitaEm: paraData(d.feitaEm), ...('antesUltima' in d ? { antesUltima: paraData(d.antesUltima) } : {}),
    cru: { ultima: d.cru?.ultima ?? d.ultima ?? null, status: d.cru?.status ?? d.status ?? null, feitaPor: d.cru?.feitaPor ?? d.feitaPor ?? null } };
}
const APAGAR = Symbol('apagar'); // campo a remover da face

// ---------- início
export async function iniciar() {
  try { sessao = JSON.parse(localStorage.getItem(LS)); } catch { sessao = null; }
  if (demo) { semearDemo(); return; }
  const [app, fa, fs] = await Promise.all([import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`), import(`${SDK}/firebase-firestore.js`)]);
  fb = { ...fa, ...fs };
  const a = app.initializeApp(FIREBASE);
  auth = fa.getAuth(a);
  db = fs.initializeFirestore(a, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
  await new Promise((ok) => { const off = fa.onAuthStateChanged(auth, () => { off(); ok(); }); });
  if (sessao && !auth.currentUser) sessao = null; // perdeu o login anônimo: entra de novo
  if (sessao) ouvir();
}

// ---------- entrar e sair
const TEMPO = 15000;
const comPrazo = (p) => Promise.race([p, new Promise((_, n) => setTimeout(() => n(Object.assign(new Error('sem internet'), { code: 'sem-internet' })), TEMPO))]);

/** Entra com nome e senha. Devolve o nível. Erros: code 'senha' ou 'sem-internet'. */
export async function entrar(nome, senha) {
  nome = nome.trim().replace(/\s+/g, ' ');
  const grupo = '';
  if (demo) {
    const nivel = demoPins[chaveNome(nome)] === senha ? 'pessoal' : { 1234: 'pregador', '0000': 'responsavel', 9999: 'admin', 1010: 'master' }[senha];
    if (!nivel) throw Object.assign(new Error('senha'), { code: 'senha' });
    return guardar({ nome, nivel }).nivel;
  }
  if (!navigator.onLine) throw Object.assign(new Error('sem internet'), { code: 'sem-internet' });
  if (!auth.currentUser) await comPrazo(fb.signInAnonymously(auth));
  const ref = fb.doc(db, 'sessoes', auth.currentUser.uid);
  for (const nivel of ['pessoal', 'pregador', 'responsavel', 'admin', 'master']) { // 'pessoal' first: a PIN never matches a level password (the rules make sure)
    try {
      await comPrazo(fb.setDoc(ref, { nome, grupo, nivel, senha, em: fb.serverTimestamp() }));
      const s = guardar({ nome, nivel });
      ouvir();
      return s.nivel;
    } catch (e) {
      if (e.code !== 'permission-denied') throw e;
    }
  }
  throw Object.assign(new Error('senha'), { code: 'senha' });
}
function guardar(s) {
  sessao = s;
  localStorage.setItem(LS, JSON.stringify(s));
  return s;
}

export async function sair() {
  localStorage.removeItem(LS);
  sessao = null;
  pararDeOuvir();
  if (!demo && auth.currentUser) {
    try { await comPrazo(fb.deleteDoc(fb.doc(db, 'sessoes', auth.currentUser.uid))); } catch { /* sem internet: a sessão fica, tudo bem */ }
  }
}

// ---------- ouvir em tempo real
// Um documento por território (territorios/<id>.faces['<quadra>-<face>']): abrir o app lê só algumas dezenas.
let desligar = [];
export let pendentes = false; // há gravação esperando internet
function ouvir() {
  pararDeOuvir();
  desligar.push(fb.onSnapshot(fb.collection(db, 'territorios'), { includeMetadataChanges: true }, (snap) => {
    faces.clear();
    snap.forEach((d) => {
      const dados = d.data({ serverTimestamps: 'estimate' });
      for (const [k, v] of Object.entries(dados.faces || {})) faces.set(`${d.id}-${k}`, lerFace(v));
    });
    pendentes = snap.metadata.hasPendingWrites;
    avisar('faces');
  }, erroDeLeitura));
  desligar.push(fb.onSnapshot(fb.doc(db, 'config', 'cadastro'), (d) => {
    const x = d.exists() ? d.data() : {};
    const des = {};
    for (const [t, v] of Object.entries(x.designacoes || {})) des[t] = { grupo: v.grupo, desde: paraData(v.desde) };
    cadastro = { grupos: x.grupos || [], pessoas: x.pessoas || [], designacoes: des, lados: x.lados || {}, excluidas: x.excluidas || {}, chefesChaves: x.chefesChaves || [], acessosChaves: x.acessosChaves || {}, cores: x.cores || {} };
    avisar('cadastro');
  }, erroDeLeitura));
}

/** Admin: grava o cadastro inteiro (grupos, pessoas, designações e lados). */
export function salvarCadastro(novo, extra = null) {
  cadastro = {
    grupos: [...novo.grupos],
    pessoas: novo.pessoas.map((p) => {
      const acessos = Object.fromEntries(ACESSOS.filter((a) => p.acessos?.[a]).map((a) => [a, true]));
      return { nome: p.nome, grupo: p.grupo || '', chefe: !!p.chefe, ...(Object.keys(acessos).length ? { acessos } : {}) };
    }),
    designacoes: { ...(novo.designacoes ?? cadastro.designacoes) },
    lados: { ...(novo.lados ?? cadastro.lados) },
    excluidas: { ...(novo.excluidas ?? cadastro.excluidas ?? {}) }, // faces sem casas que o responsável tirou do app
  };
  // group colors (chosen in the Cadastro tab): only written when there is one, so saving still works under the old rules
  const colors = { ...(novo.cores ?? cadastro.cores ?? {}) };
  if (Object.keys(colors).length) cadastro.cores = colors;
  // chaves dos chefes de grupo: as regras do servidor usam para deixar o responsável que também é chefe ver os relatórios
  cadastro.chefesChaves = cadastro.pessoas.filter((p) => p.chefe && p.grupo).map((p) => chaveNome(p.nome));
  // keys of whoever has each access (the server rules read these). Only non-empty lists are written, and the field only
  // when there is one: so a save that does not touch any access leaves the field exactly as it was (the rules check that).
  const accessKeys = Object.fromEntries(ACESSOS.map((a) => [a, cadastro.pessoas.filter((p) => p.acessos?.[a]).map((p) => chaveNome(p.nome))]).filter(([, l]) => l.length));
  if (Object.keys(accessKeys).length) cadastro.acessosChaves = accessKeys;
  avisar('cadastro');
  if (demo) { if (extra) extra(null); return; }
  const lote = fb.writeBatch(db);
  lote.set(fb.doc(db, 'config', 'cadastro'), cadastro);
  if (extra) extra(lote);
  lote.commit().catch((e) => { console.warn('cadastro recusado', e); avisar('recusado'); });
}
const registro = (extra) => ({ uid: demo ? 'demo' : auth.currentUser.uid, nome: sessao.nome, grupo: grupoDe(sessao.nome), em: agora(), ...extra });
function anotar(lote, reg) {
  if (lote) lote.set(fb.doc(fb.collection(db, 'registros')), reg);
  else registros.unshift({ id: String(Math.random()), ...reg, em: new Date() });
}

/** Admin: designa o território a um grupo (sai de quem estava). O histórico do território zera: tudo fica sem registro e fora da lista. */
export function designarPara(tId, grupo) {
  const des = { ...cadastro.designacoes, [tId]: { grupo, desde: new Date() } };
  salvarCadastro({ ...cadastro, designacoes: des }, (lote) => {
    if (lote) lote.set(fb.doc(db, 'territorios', tId), { faces: {} });
    else { for (const id of [...faces.keys()]) if (id.startsWith(`${tId}-`)) faces.delete(id); avisar('faces'); }
    anotar(lote, registro({ acao: 'designado', territorio: tId, para: grupo }));
  });
}

/** Admin: tira o território do grupo (fica livre). O histórico das faces continua. */
export function revogar(tId) {
  const antes = cadastro.designacoes[tId]?.grupo || '';
  const des = { ...cadastro.designacoes };
  delete des[tId];
  salvarCadastro({ ...cadastro, designacoes: des }, (lote) => anotar(lote, registro({ acao: 'revogado', territorio: tId, de: antes })));
}

/** Admin: recolhe TODOS os territórios (todos ficam livres; um registro por território). */
export function revogarTodos() {
  const antes = Object.entries(cadastro.designacoes || {});
  salvarCadastro({ ...cadastro, designacoes: {} }, (lote) => { for (const [tId, v] of antes) anotar(lote, registro({ acao: 'revogado', territorio: tId, de: v.grupo || '' })); });
}

/** Admin: exclui (ou restaura) uma face que não tem casas: some do mapa, da lista e da noite para todos. */
export function excluirFace(id, excluir = true) {
  const ex = { ...(cadastro.excluidas || {}) };
  if (excluir) ex[id] = true; else delete ex[id];
  salvarCadastro({ ...cadastro, excluidas: ex });
}

/** Admin: acerta se a face é do lado par ou ímpar. */
export function trocarLado(id, lado) {
  salvarCadastro({ ...cadastro, lados: { ...cadastro.lados, [id]: lado } });
}
function pararDeOuvir() { desligar.forEach((f) => f()); desligar = []; }
function erroDeLeitura(e) {
  console.warn('leitura', e);
  if (e.code === 'permission-denied') sair().then(() => avisar('saiu'));
}

/** Histórico: lido só quando a aba abre (economiza leituras). */
export async function carregarRegistros() {
  if (demo) return registros;
  const q = fb.query(fb.collection(db, 'registros'), fb.orderBy('em', 'desc'), fb.limit(40));
  const snap = await fb.getDocs(q);
  registros = snap.docs.map((d) => ({ id: d.id, ...d.data(), em: paraData(d.data().em) }));
  return registros;
}

/** Painel: os registros dos últimos `dias` dias (feitas, noite, designações). */
export async function registrosDesde(dias) {
  const desde = new Date(Date.now() - dias * 864e5);
  if (demo) return registros.filter((r) => r.em >= desde);
  const q = fb.query(fb.collection(db, 'registros'), fb.where('em', '>=', fb.Timestamp.fromDate(desde)), fb.orderBy('em', 'desc'));
  const snap = await fb.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data(), em: paraData(d.data().em) }));
}

/** Histórico dos territórios: todos os registros de designar e recolher (poucos; filtro de um campo só, sem índice composto). */
export async function historicoDesignacoes() {
  if (demo) return registros.filter((r) => r.acao === 'designado' || r.acao === 'revogado');
  const snap = await fb.getDocs(fb.query(fb.collection(db, 'registros'), fb.where('acao', 'in', ['designado', 'revogado'])));
  return snap.docs.map((d) => ({ id: d.id, ...d.data(), em: paraData(d.data().em) }));
}

// ---------- personal PINs (segredos/pins = { <name key>: '4821' }): only the admin master reads and writes them
const demoPins = { rui: '4321', bia: '246810' };
export async function getPins() {
  if (demo) return { ...demoPins };
  const d = await fb.getDoc(fb.doc(db, 'segredos', 'pins'));
  return d.exists() ? d.data() : {};
}
/** Sets (pin = '1234') or removes (pin = null) the PIN of a person. */
export function setPin(nome, pin) {
  const k = chaveNome(nome);
  if (demo) { if (pin) demoPins[k] = pin; else delete demoPins[k]; return Promise.resolve(); }
  return fb.setDoc(fb.doc(db, 'segredos', 'pins'), { [k]: pin || fb.deleteField() }, { merge: true });
}

// ---------- problem reports ("Avisar problema" button): anyone logged in sends; only the admin master reads them
const demoProblems = [];
/** Sends a report. context = { rota, versao, tela, navegador }. Offline, Firestore keeps it and sends it when the connection is back. */
export function reportProblem(texto, context) {
  const base = { nome: sessao.nome, grupo: grupoDe(sessao.nome), nivel: sessao.nivel, texto, ...context, resolvido: false };
  if (demo) { demoProblems.unshift({ id: String(Date.now()), ...base, em: new Date() }); return Promise.resolve(); }
  return fb.addDoc(fb.collection(db, 'problemas'), { ...base, em: fb.serverTimestamp() });
}
/** Admin master: the latest 50 reports, newest first. */
export async function listProblems() {
  if (demo) return demoProblems.map((p) => ({ ...p }));
  const snap = await fb.getDocs(fb.query(fb.collection(db, 'problemas'), fb.orderBy('em', 'desc'), fb.limit(50)));
  return snap.docs.map((d) => { const x = d.data({ serverTimestamps: 'estimate' }); return { id: d.id, ...x, em: paraData(x.em) }; });
}
/** Admin master: marks a report as solved. */
export function resolveProblem(id) {
  if (demo) { const p = demoProblems.find((x) => x.id === id); if (p) p.resolvido = true; return Promise.resolve(); }
  return fb.updateDoc(fb.doc(db, 'problemas', id), { resolvido: true });
}

// ---------- ações
const agora = () => (demo ? new Date() : fb.Timestamp.now());
const partes = (id) => { const i = id.indexOf('-'); return { t: id.slice(0, i), k: id.slice(i + 1) }; };

/** mudancas: { id: dadosDaFace }. inteiro = responsável (mescla tudo); senão é a marcação de uma face só. */
function gravar(mudancas, registro, inteiro) {
  const reg = { uid: demo ? 'demo' : auth.currentUser.uid, nome: sessao.nome, grupo: grupoDe(sessao.nome), em: agora(), ...registro };
  // a tela muda na hora em qualquer modo
  if (demo) {
    for (const [id, d] of Object.entries(mudancas)) {
      const novo = { ...(faces.get(id) || {}), ...d, cru: undefined };
      for (const [k, v] of Object.entries(novo)) if (v === APAGAR) delete novo[k];
      faces.set(id, lerFace(novo));
    }
    registros.unshift({ id: String(Math.random()), ...reg });
    avisar('faces');
    return;
  }
  const porTerritorio = {};
  for (const [id, d] of Object.entries(mudancas)) {
    const { t, k } = partes(id);
    (porTerritorio[t] ||= {})[k] = Object.fromEntries(Object.entries(d).map(([c, v]) => [c, v === APAGAR ? fb.deleteField() : v]));
  }
  // cada lote escreve no máximo uma vez em cada território; usuário comum vai de 20 em 20 faces (`mud` = quais)
  const lotes = [fb.writeBatch(db)];
  for (const [t, fs] of Object.entries(porTerritorio)) {
    const ref = fb.doc(db, 'territorios', t);
    if (inteiro) { lotes[0].set(ref, { faces: fs }, { merge: true }); continue; }
    const ids = Object.keys(fs);
    for (let i = 0, n = 0; i < ids.length; i += 20, n++) {
      const parte = ids.slice(i, i + 20);
      if (!lotes[n]) lotes[n] = fb.writeBatch(db);
      lotes[n].set(ref, { faces: Object.fromEntries(parte.map((k) => [k, fs[k]])), mud: parte }, { merge: true });
    }
  }
  lotes[0].set(fb.doc(fb.collection(db, 'registros')), reg);
  // sem internet o commit só termina quando sincronizar: não espera, o cache já mostra a mudança
  for (const l of lotes) l.commit().catch((e) => { console.warn('gravação recusada', e); avisar('recusado'); });
}

/**
 * Qualquer pessoa: "preguei nesta face" no dia escolhido (hoje ou antes, nunca depois).
 * A face guarda só a data mais recente: um dia mais antigo que o registro atual não muda nada (devolve false).
 * Se a face estava na lista e o dia é antes de ela entrar na lista, ela continua na lista.
 */
export function preguei(id, dia, corrigir = false) {
  const hoje = new Date(), atual = faces.get(id);
  const mesmoDia = dia.toDateString() === hoje.toDateString();
  const quando = mesmoDia ? hoje : new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), 12);
  // usuário comum só avança a data; o chefe pode corrigir para trás
  if (atual?.ultima && quando <= atual.ultima && !(corrigir && writesWhole())) return false;
  const inicioDoDia = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const continuaNaLista = atual?.status === 'aberta' && atual.abertaEm && inicioDoDia(quando) < inicioDoDia(atual.abertaEm);
  const cru = atual?.cru || { ultima: null, status: null, feitaPor: null };
  const d = { ultima: demo ? quando : fb.Timestamp.fromDate(quando), feitaEm: agora(), feitaPor: sessao.nome,
    antesUltima: cru.ultima, antesStatus: cru.status, antesPor: cru.feitaPor }; // para o chefe poder desfazer
  if (!continuaNaLista) d.status = 'feita';
  gravar({ [id]: d }, { acao: 'feita', faces: [id], dia: d.ultima }, writesWhole());
  return true;
}

/** Chefe de grupo: desfaz o último "preguei" da face (volta a data, a situação e quem tinha feito antes). */
export function desfazer(id) {
  const a = faces.get(id);
  if (!a || !('antesUltima' in a)) return false;
  const d = { ultima: a.antesUltima ?? null, status: a.antesStatus || 'feita', feitaPor: a.antesPor ?? APAGAR, feitaEm: APAGAR,
    antesUltima: APAGAR, antesStatus: APAGAR, antesPor: APAGAR };
  gravar({ [id]: d }, { acao: 'desfeito', faces: [id], de: a.feitaPor || '' }, true);
  return true;
}

/** Todos: as faces (de um território) feitas hoje. Guarda o "antes" de cada uma, para o chefe poder desfazer. */
export function marcarFeitas(tId, ids) {
  const t = agora(), m = {};
  for (const id of ids) {
    const cru = faces.get(id)?.cru || { ultima: null, status: null, feitaPor: null };
    m[id] = { status: 'feita', ultima: t, feitaEm: t, feitaPor: sessao.nome, antesUltima: cru.ultima, antesStatus: cru.status, antesPor: cru.feitaPor };
  }
  gravar(m, { acao: 'saida', territorio: tId, faces: [], feitas: ids }, writesWhole());
}

/** Chefe de grupo: faces do sol mandadas para a noite. */
export function mandarParaNoite(tId, ids) {
  const t = agora(), m = {};
  for (const id of ids) m[id] = { status: 'aberta', abertaPor: sessao.nome, abertaGrupo: grupoDe(sessao.nome), abertaEm: t, ultima: faces.get(id)?.ultima ?? null };
  gravar(m, { acao: 'noite', territorio: tId, faces: ids }, true);
}

/** Responsável: tira da lista sem dizer que foi feita (ex.: colocou por engano). */
export function tirarDaLista(id) {
  return gravar({ [id]: { status: 'feita', ultima: faces.get(id)?.ultima ?? null } }, { acao: 'tirada', faces: [id] }, true);
}

/** Chefe de grupo: designa a face para a noite (azul). */
export function colocarNaLista(id) {
  const t = agora();
  return gravar({ [id]: { status: 'aberta', abertaPor: sessao.nome, abertaGrupo: grupoDe(sessao.nome), abertaEm: t, ultima: faces.get(id)?.ultima ?? null } }, { acao: 'noite', faces: [id] }, true);
}


// ---------- relatório do mês
// Um documento por pessoa por mês: relatorios/<AAAA-MM>_<chave do nome>. Mandar de novo substitui.
// A chave do nome (chaveNome) está em regras/nomes.js.
const idRelatorio = (mes, nome) => `${mes}_${chaveNome(nome)}`;
const relatoriosDemo = new Map();
const lerRelatorio = (x) => ({ ...x, enviadoEm: paraData(x.enviadoEm) });

/** O relatório da própria pessoa naquele mês, ou null. `pendente` = está só no celular, esperando a internet. */
export async function meuRelatorio(mes) {
  const id = idRelatorio(mes, sessao.nome);
  if (demo) return relatoriosDemo.get(id) || null;
  const d = await fb.getDoc(fb.doc(db, 'relatorios', id));
  return d.exists() ? { ...lerRelatorio(d.data({ serverTimestamps: 'estimate' })), pendente: d.metadata.hasPendingWrites } : null;
}

/**
 * Envia (ou substitui) o relatório do mês. Devolve { dados, confirmacao }:
 * `confirmacao` só termina quando o SERVIDOR aceitou (sem internet, espera a conexão voltar) e falha se ele recusar.
 */
export function enviarRelatorio({ mes, participou, estudos, horas }) {
  const base = { nome: sessao.nome, chave: chaveNome(sessao.nome), mes, participou: !!participou, estudos: participou ? estudos : 0, horas: participou ? horas ?? null : null, grupo: grupoDe(sessao.nome) };
  const id = idRelatorio(mes, sessao.nome);
  if (demo) {
    const r = lerRelatorio({ ...base, enviadoEm: new Date() });
    relatoriosDemo.set(id, r);
    return { dados: r, confirmacao: Promise.resolve() };
  }
  const confirmacao = fb.setDoc(fb.doc(db, 'relatorios', id), { ...base, enviadoEm: fb.serverTimestamp() });
  return { dados: { ...base, enviadoEm: new Date() }, confirmacao };
}

/** Termina quando tudo o que estava guardado no celular foi aceito (ou recusado) pelo servidor. */
export function esperarEnvios() {
  return demo ? Promise.resolve() : fb.waitForPendingWrites(db);
}

/** Chefe de grupo / admin master: todos os relatórios do mês (a tela separa por grupo). */
export async function relatoriosDoMes(mes) {
  if (demo) return [...relatoriosDemo.values()].filter((r) => r.mes === mes);
  const s = await fb.getDocs(fb.query(fb.collection(db, 'relatorios'), fb.where('mes', '==', mes)));
  return s.docs.map((d) => lerRelatorio(d.data({ serverTimestamps: 'estimate' })));
}

// ---------- demonstração (dados de exemplo em demo.js)
function semearDemo() {
  const d = dadosDemo();
  cadastro = d.cadastro;
  for (const [id, f] of d.faces) faces.set(id, lerFace(f));
  registros = d.registros;
}

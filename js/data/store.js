// Shared data (data layer: no screens here). With FIREBASE configured, everything goes to Firestore and reaches everyone at once;
// offline, Firestore keeps it on the device and sends it when the connection comes back.
// Without configuration, runs in demo mode (memory, sample data).
import { FIREBASE, SDK } from '../config.js';
import { nameKey, sameName } from '../rules/names.js';
import { monthOf } from '../rules/dates.js';
import { demoData } from './demo.js';

export { nameKey, monthOf }; // still exported from here (the test recipes use S.nameKey)

const SESSION_KEY = 'territorio.sessao';
export const demo = !FIREBASE;
export let session = null; // { nome, nivel: 'pregador' | 'responsavel' (chefe de grupo) | 'admin' (territory servant) | 'master' | 'pessoal' (entered with a PIN: accesses ticked in the Cadastro tab) }

// Registry kept by the territory servant: groups and people. The group of whoever logs in comes from here, by name.
export let registry = { grupos: [], pessoas: [], designacoes: {}, lados: {}, excluidas: {} };
// pessoas: [{ nome, grupo }] · designacoes: { <territory>: { grupo, desde } } · lados: { <face>: 'par' | 'impar' } (fixed by the territory servant)
export const groupOf = (name) => registry.pessoas.find((p) => sameName(p.nome, name))?.grupo || '';
export { sameName };
/** Is the person marked in the registry as chefe of their group? */
export const isChefeInRegistry = (name) => registry.pessoas.some((p) => p.chefe && p.grupo && sameName(p.nome, name));
/** Accesses that can be ticked per person in the Cadastro tab (only the admin master ticks them; the chefe box is separate). */
export const ACCESSES = ['cadastro', 'designar', 'painel', 'relatorios'];
/** Writes whole territories (chefe actions) — same test as responsavel() in firestore.rules. */
const writesWhole = () => ['responsavel', 'admin', 'master'].includes(session?.nivel)
  || (session?.nivel === 'pessoal' && [...(registry.chefesChaves || []), ...(registry.acessosChaves?.designar || [])].includes(nameKey(session.nome)));

let fb = null; // Firebase modules
let db = null, auth = null;

// ---------- local state the interface reads
export const faces = new Map(); // id -> { status, ultima: Date|null, abertaPor, abertaGrupo, abertaEm, feitaPor }
export let records = [];
let toast = () => {};
export function onDataChange(fn) { toast = fn; }

const toDate = (v) => (v == null ? null : v.toDate ? v.toDate() : new Date(v));
// also keeps the raw values (Timestamp), because the "before" of a record must equal what is in the database
function readFace(d) {
  return { ...d, ultima: toDate(d.ultima), abertaEm: toDate(d.abertaEm), feitaEm: toDate(d.feitaEm), ...('antesUltima' in d ? { antesUltima: toDate(d.antesUltima) } : {}),
    raw: { ultima: d.raw?.ultima ?? d.ultima ?? null, status: d.raw?.status ?? d.status ?? null, feitaPor: d.raw?.feitaPor ?? d.feitaPor ?? null } };
}
const DELETE = Symbol('apagar'); // field to remove from the face

// ---------- start
export async function start() {
  try { session = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { session = null; }
  if (demo) { seedDemo(); return; }
  const [app, fa, fs] = await Promise.all([import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`), import(`${SDK}/firebase-firestore.js`)]);
  fb = { ...fa, ...fs };
  const a = app.initializeApp(FIREBASE);
  auth = fa.getAuth(a);
  db = fs.initializeFirestore(a, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
  await new Promise((ok) => { const off = fa.onAuthStateChanged(auth, () => { off(); ok(); }); });
  if (session && !auth.currentUser) session = null; // lost the anonymous login: log in again
  if (session) listen();
}

// ---------- login and logout
const TIMEOUT_MS = 15000;
const withTimeout = (p) => Promise.race([p, new Promise((_, n) => setTimeout(() => n(Object.assign(new Error('sem internet'), { code: 'sem-internet' })), TIMEOUT_MS))]);

/** Logs in with name and password. Returns the level. Errors: code 'senha' or 'sem-internet'. */
export async function login(name, password) {
  name = name.trim().replace(/\s+/g, ' ');
  const group = '';
  if (demo) {
    const level = demoPins[nameKey(name)] === password ? 'pessoal' : { 1234: 'pregador', '0000': 'responsavel', 9999: 'admin', 1010: 'master' }[password];
    if (!level) throw Object.assign(new Error('senha'), { code: 'senha' });
    return saveSession({ nome: name, nivel: level }).nivel;
  }
  if (!navigator.onLine) throw Object.assign(new Error('sem internet'), { code: 'sem-internet' });
  if (!auth.currentUser) await withTimeout(fb.signInAnonymously(auth));
  const ref = fb.doc(db, 'sessoes', auth.currentUser.uid);
  for (const level of ['pessoal', 'pregador', 'responsavel', 'admin', 'master']) { // 'pessoal' first: a PIN never matches a level password (the rules make sure)
    try {
      await withTimeout(fb.setDoc(ref, { nome: name, grupo: group, nivel: level, senha: password, em: fb.serverTimestamp() }));
      const s = saveSession({ nome: name, nivel: level });
      listen();
      return s.nivel;
    } catch (e) {
      if (e.code !== 'permission-denied') throw e;
    }
  }
  throw Object.assign(new Error('senha'), { code: 'senha' });
}
function saveSession(s) {
  session = s;
  localStorage.setItem(SESSION_KEY, JSON.stringify(s));
  return s;
}

export async function logout() {
  localStorage.removeItem(SESSION_KEY);
  session = null;
  stopListening();
  if (!demo && auth.currentUser) {
    try { await withTimeout(fb.deleteDoc(fb.doc(db, 'sessoes', auth.currentUser.uid))); } catch { /* offline: the session stays, that is fine */ }
  }
}

// ---------- real-time listening
// One document per territory (territorios/<id>.faces['<block>-<face>']): opening the app reads only a few dozen.
let unsubscribers = [];
export let pendingWrites = false; // there is a write waiting for the internet
function listen() {
  stopListening();
  unsubscribers.push(fb.onSnapshot(fb.collection(db, 'territorios'), { includeMetadataChanges: true }, (snap) => {
    faces.clear();
    snap.forEach((d) => {
      const data = d.data({ serverTimestamps: 'estimate' });
      for (const [k, v] of Object.entries(data.faces || {})) faces.set(`${d.id}-${k}`, readFace(v));
    });
    pendingWrites = snap.metadata.hasPendingWrites;
    toast('faces');
  }, onReadError));
  unsubscribers.push(fb.onSnapshot(fb.doc(db, 'config', 'cadastro'), (d) => {
    const x = d.exists() ? d.data() : {};
    const assignments = {};
    for (const [t, v] of Object.entries(x.designacoes || {})) assignments[t] = { grupo: v.grupo, desde: toDate(v.desde) };
    registry = { grupos: x.grupos || [], pessoas: x.pessoas || [], designacoes: assignments, lados: x.lados || {}, excluidas: x.excluidas || {}, chefesChaves: x.chefesChaves || [], acessosChaves: x.acessosChaves || {}, cores: x.cores || {} };
    toast('cadastro');
  }, onReadError));
}

/** Territory servant: writes the whole registry (groups, people, assignments and sides). */
export function saveRegistry(updated, extra = null) {
  registry = {
    grupos: [...updated.grupos],
    pessoas: updated.pessoas.map((p) => {
      const accesses = Object.fromEntries(ACCESSES.filter((a) => p.acessos?.[a]).map((a) => [a, true]));
      return { nome: p.nome, grupo: p.grupo || '', chefe: !!p.chefe, ...(Object.keys(accesses).length ? { acessos: accesses } : {}) };
    }),
    designacoes: { ...(updated.designacoes ?? registry.designacoes) },
    lados: { ...(updated.lados ?? registry.lados) },
    excluidas: { ...(updated.excluidas ?? registry.excluidas ?? {}) }, // faces with no houses that the territory servant removed from the app
  };
  // group colors (chosen in the Cadastro tab): only written when there is one, so saving still works under the old rules
  const colors = { ...(updated.cores ?? registry.cores ?? {}) };
  if (Object.keys(colors).length) registry.cores = colors;
  // keys of the chefes de grupo: the server rules use them to let a territory servant who is also chefe read the reports
  registry.chefesChaves = registry.pessoas.filter((p) => p.chefe && p.grupo).map((p) => nameKey(p.nome));
  // keys of whoever has each access (the server rules read these). Only non-empty lists are written, and the field only
  // when there is one: so a save that does not touch any access leaves the field exactly as it was (the rules check that).
  const accessKeys = Object.fromEntries(ACCESSES.map((a) => [a, registry.pessoas.filter((p) => p.acessos?.[a]).map((p) => nameKey(p.nome))]).filter(([, l]) => l.length));
  if (Object.keys(accessKeys).length) registry.acessosChaves = accessKeys;
  toast('cadastro');
  if (demo) { if (extra) extra(null); return; }
  const batch = fb.writeBatch(db);
  batch.set(fb.doc(db, 'config', 'cadastro'), registry);
  if (extra) extra(batch);
  batch.commit().catch((e) => { console.warn('cadastro recusado', e); toast('recusado'); });
}
const record = (extra) => ({ uid: demo ? 'demo' : auth.currentUser.uid, nome: session.nome, grupo: groupOf(session.nome), em: now(), ...extra });
function logRecord(batch, reg) {
  if (batch) batch.set(fb.doc(fb.collection(db, 'registros')), reg);
  else records.unshift({ id: String(Math.random()), ...reg, em: new Date() });
}

/** Territory servant: assigns the territory to a group (it leaves the previous one). The territory history resets: no records, nothing at night. */
export function assignTo(tId, group) {
  const assignments = { ...registry.designacoes, [tId]: { grupo: group, desde: new Date() } };
  saveRegistry({ ...registry, designacoes: assignments }, (batch) => {
    if (batch) batch.set(fb.doc(db, 'territorios', tId), { faces: {} });
    else { for (const id of [...faces.keys()]) if (id.startsWith(`${tId}-`)) faces.delete(id); toast('faces'); }
    logRecord(batch, record({ acao: 'designado', territorio: tId, para: group }));
  });
}

/** Territory servant: takes the territory from the group (it becomes free). The face history stays. */
export function revoke(tId) {
  const before = registry.designacoes[tId]?.grupo || '';
  const assignments = { ...registry.designacoes };
  delete assignments[tId];
  saveRegistry({ ...registry, designacoes: assignments }, (batch) => logRecord(batch, record({ acao: 'revogado', territorio: tId, de: before })));
}

/** Territory servant: recalls ALL territories (all become free; one record per territory). */
export function revokeAll() {
  const before = Object.entries(registry.designacoes || {});
  saveRegistry({ ...registry, designacoes: {} }, (batch) => { for (const [tId, v] of before) logRecord(batch, record({ acao: 'revogado', territorio: tId, de: v.grupo || '' })); });
}

/** Territory servant: deletes (or restores) a face with no houses: it disappears from the map, the list and the night for everyone. */
export function deleteFace(id, remove = true) {
  const ex = { ...(registry.excluidas || {}) };
  if (remove) ex[id] = true; else delete ex[id];
  saveRegistry({ ...registry, excluidas: ex });
}

/** Territory servant: sets whether the face is on the even or odd side. */
export function setSide(id, side) {
  saveRegistry({ ...registry, lados: { ...registry.lados, [id]: side } });
}
function stopListening() { unsubscribers.forEach((f) => f()); unsubscribers = []; }
function onReadError(e) {
  console.warn('leitura', e);
  if (e.code === 'permission-denied') logout().then(() => toast('saiu'));
}

/** History: read only when the tab opens (saves reads). */
export async function loadRecords() {
  if (demo) return records;
  const q = fb.query(fb.collection(db, 'registros'), fb.orderBy('em', 'desc'), fb.limit(40));
  const snap = await fb.getDocs(q);
  records = snap.docs.map((d) => ({ id: d.id, ...d.data(), em: toDate(d.data().em) }));
  return records;
}

/** Painel: the records of the last `days` days (done, night, assignments). */
export async function recordsSince(daysSince) {
  const since = new Date(Date.now() - daysSince * 864e5);
  if (demo) return records.filter((r) => r.em >= since);
  const q = fb.query(fb.collection(db, 'registros'), fb.where('em', '>=', fb.Timestamp.fromDate(since)), fb.orderBy('em', 'desc'));
  const snap = await fb.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data(), em: toDate(d.data().em) }));
}

/** Territory history: every assign and recall record (few; single-field filter, no composite index). */
export async function assignmentRecords() {
  if (demo) return records.filter((r) => r.acao === 'designado' || r.acao === 'revogado');
  const snap = await fb.getDocs(fb.query(fb.collection(db, 'registros'), fb.where('acao', 'in', ['designado', 'revogado'])));
  return snap.docs.map((d) => ({ id: d.id, ...d.data(), em: toDate(d.data().em) }));
}

// ---------- personal PINs (segredos/pins = { <name key>: '4821' }): only the admin master reads and writes them
const demoPins = { rui: '4321', bia: '246810' };
export async function getPins() {
  if (demo) return { ...demoPins };
  const d = await fb.getDoc(fb.doc(db, 'segredos', 'pins'));
  return d.exists() ? d.data() : {};
}
/** Sets (pin = '1234') or removes (pin = null) the PIN of a person. */
export function setPin(name, pin) {
  const k = nameKey(name);
  if (demo) { if (pin) demoPins[k] = pin; else delete demoPins[k]; return Promise.resolve(); }
  return fb.setDoc(fb.doc(db, 'segredos', 'pins'), { [k]: pin || fb.deleteField() }, { merge: true });
}

// ---------- problem reports ("Avisar problema" button): anyone logged in sends; only the admin master reads them
const demoProblems = [];
/** Sends a report. context = { rota, versao, tela, navegador }. Offline, Firestore keeps it and sends it when the connection is back. */
export function reportProblem(text, context) {
  const base = { nome: session.nome, grupo: groupOf(session.nome), nivel: session.nivel, texto: text, ...context, resolvido: false };
  if (demo) { demoProblems.unshift({ id: String(Date.now()), ...base, em: new Date() }); return Promise.resolve(); }
  return fb.addDoc(fb.collection(db, 'problemas'), { ...base, em: fb.serverTimestamp() });
}
/** Admin master: the latest 50 reports, newest first. */
export async function listProblems() {
  if (demo) return demoProblems.map((p) => ({ ...p }));
  const snap = await fb.getDocs(fb.query(fb.collection(db, 'problemas'), fb.orderBy('em', 'desc'), fb.limit(50)));
  return snap.docs.map((d) => { const x = d.data({ serverTimestamps: 'estimate' }); return { id: d.id, ...x, em: toDate(x.em) }; });
}
/** Admin master: marks a report as solved. */
export function resolveProblem(id) {
  if (demo) { const p = demoProblems.find((x) => x.id === id); if (p) p.resolvido = true; return Promise.resolve(); }
  return fb.updateDoc(fb.doc(db, 'problemas', id), { resolvido: true });
}

// ---------- actions
const now = () => (demo ? new Date() : fb.Timestamp.now());
const splitId = (id) => { const i = id.indexOf('-'); return { t: id.slice(0, i), k: id.slice(i + 1) }; };

/** changes: { id: faceData }. whole = chefe/territory servant (merges everything); otherwise it is the marking of a single face. */
function writeChanges(changes, record, whole) {
  const reg = { uid: demo ? 'demo' : auth.currentUser.uid, nome: session.nome, grupo: groupOf(session.nome), em: now(), ...record };
  // the screen changes at once in any mode
  if (demo) {
    for (const [id, d] of Object.entries(changes)) {
      const updated = { ...(faces.get(id) || {}), ...d, raw: undefined };
      for (const [k, v] of Object.entries(updated)) if (v === DELETE) delete updated[k];
      faces.set(id, readFace(updated));
    }
    records.unshift({ id: String(Math.random()), ...reg });
    toast('faces');
    return;
  }
  const byTerritory = {};
  for (const [id, d] of Object.entries(changes)) {
    const { t, k } = splitId(id);
    (byTerritory[t] ||= {})[k] = Object.fromEntries(Object.entries(d).map(([c, v]) => [c, v === DELETE ? fb.deleteField() : v]));
  }
  // each batch writes each territory at most once; a common user goes 20 faces at a time (`mud` = which ones)
  const batches = [fb.writeBatch(db)];
  for (const [t, fs] of Object.entries(byTerritory)) {
    const ref = fb.doc(db, 'territorios', t);
    if (whole) { batches[0].set(ref, { faces: fs }, { merge: true }); continue; }
    const ids = Object.keys(fs);
    for (let i = 0, n = 0; i < ids.length; i += 20, n++) {
      const chunk = ids.slice(i, i + 20);
      if (!batches[n]) batches[n] = fb.writeBatch(db);
      batches[n].set(ref, { faces: Object.fromEntries(chunk.map((k) => [k, fs[k]])), mud: chunk }, { merge: true });
    }
  }
  batches[0].set(fb.doc(fb.collection(db, 'registros')), reg);
  // offline the commit only ends when it syncs: do not wait, the cache already shows the change
  for (const l of batches) l.commit().catch((e) => { console.warn('gravação recusada', e); toast('recusado'); });
}

/**
 * Anyone: "preguei nesta face" (I preached on this face) on the chosen day (today or before, never after).
 * The face keeps only the latest date: a day older than the current record changes nothing (returns false).
 * If the face was at night and the day is before it went to the night, it stays at night.
 */
export function markPreached(id, day, correct = false) {
  const today = new Date(), current = faces.get(id);
  const sameDay = day.toDateString() === today.toDateString();
  const markDate = sameDay ? today : new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12);
  // a common user only moves the date forward; the chefe may correct it backwards
  if (current?.ultima && markDate <= current.ultima && !(correct && writesWhole())) return false;
  const startOfDay = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const staysAtNight = current?.status === 'aberta' && current.abertaEm && startOfDay(markDate) < startOfDay(current.abertaEm);
  const raw = current?.raw || { ultima: null, status: null, feitaPor: null };
  const d = { ultima: demo ? markDate : fb.Timestamp.fromDate(markDate), feitaEm: now(), feitaPor: session.nome,
    antesUltima: raw.ultima, antesStatus: raw.status, antesPor: raw.feitaPor }; // so the chefe can undo
  if (!staysAtNight) d.status = 'feita';
  writeChanges({ [id]: d }, { acao: 'feita', faces: [id], dia: d.ultima }, writesWhole());
  return true;
}

/** Chefe de grupo: undoes the last "preguei" of the face (restores the date, the status and who had done it before). */
export function undo(id) {
  const a = faces.get(id);
  if (!a || !('antesUltima' in a)) return false;
  const d = { ultima: a.antesUltima ?? null, status: a.antesStatus || 'feita', feitaPor: a.antesPor ?? DELETE, feitaEm: DELETE,
    antesUltima: DELETE, antesStatus: DELETE, antesPor: DELETE };
  writeChanges({ [id]: d }, { acao: 'desfeito', faces: [id], de: a.feitaPor || '' }, true);
  return true;
}

/** Everyone: the faces (of one territory) done today. Keeps the "before" of each one, so the chefe can undo. */
export function markDone(tId, ids) {
  const t = now(), m = {};
  for (const id of ids) {
    const raw = faces.get(id)?.raw || { ultima: null, status: null, feitaPor: null };
    m[id] = { status: 'feita', ultima: t, feitaEm: t, feitaPor: session.nome, antesUltima: raw.ultima, antesStatus: raw.status, antesPor: raw.feitaPor };
  }
  writeChanges(m, { acao: 'saida', territorio: tId, faces: [], feitas: ids }, writesWhole());
}

/** Chefe de grupo: sun faces sent to the night. */
export function sendToNight(tId, ids) {
  const t = now(), m = {};
  for (const id of ids) m[id] = { status: 'aberta', abertaPor: session.nome, abertaGrupo: groupOf(session.nome), abertaEm: t, ultima: faces.get(id)?.ultima ?? null };
  writeChanges(m, { acao: 'noite', territorio: tId, faces: ids }, true);
}

/** Chefe/territory servant: takes a face from the night without saying it was done (e.g. sent by mistake). */
export function takeFromNight(id) {
  return writeChanges({ [id]: { status: 'feita', ultima: faces.get(id)?.ultima ?? null } }, { acao: 'tirada', faces: [id] }, true);
}

/** Chefe de grupo: sends the face to the night (blue). */
export function putAtNight(id) {
  const t = now();
  return writeChanges({ [id]: { status: 'aberta', abertaPor: session.nome, abertaGrupo: groupOf(session.nome), abertaEm: t, ultima: faces.get(id)?.ultima ?? null } }, { acao: 'noite', faces: [id] }, true);
}


// ---------- monthly report
// One document per person per month: relatorios/<YYYY-MM>_<name key>. Sending again replaces it.
// The name key (nameKey) is in rules/names.js.
const reportId = (month, name) => `${month}_${nameKey(name)}`;
const demoReports = new Map();
const readReport = (x) => ({ ...x, enviadoEm: toDate(x.enviadoEm) });

/** The person's own report for that month, or null. `pendente` = it is only on the phone, waiting for the internet. */
export async function myReport(month) {
  const id = reportId(month, session.nome);
  if (demo) return demoReports.get(id) || null;
  const d = await fb.getDoc(fb.doc(db, 'relatorios', id));
  return d.exists() ? { ...readReport(d.data({ serverTimestamps: 'estimate' })), pendente: d.metadata.hasPendingWrites } : null;
}

/**
 * Sends (or replaces) the monthly report. Returns { data, confirmation }:
 * `confirmation` only ends when the SERVER accepted it (offline, it waits for the connection) and fails if it refuses.
 */
export function sendReport({ mes: month, participou: participated, estudos: studies, horas: hours }) {
  const base = { nome: session.nome, chave: nameKey(session.nome), mes: month, participou: !!participated, estudos: participated ? studies : 0, horas: participated ? hours ?? null : null, grupo: groupOf(session.nome) };
  const id = reportId(month, session.nome);
  if (demo) {
    const r = readReport({ ...base, enviadoEm: new Date() });
    demoReports.set(id, r);
    return { data: r, confirmation: Promise.resolve() };
  }
  const confirmation = fb.setDoc(fb.doc(db, 'relatorios', id), { ...base, enviadoEm: fb.serverTimestamp() });
  return { data: { ...base, enviadoEm: new Date() }, confirmation };
}

/** Ends when everything kept on the phone was accepted (or refused) by the server. */
export function waitForWrites() {
  return demo ? Promise.resolve() : fb.waitForPendingWrites(db);
}

/** Chefe de grupo / admin master: every report of the month (the screen splits them by group). */
export async function reportsOfMonth(month) {
  if (demo) return [...demoReports.values()].filter((r) => r.mes === month);
  const s = await fb.getDocs(fb.query(fb.collection(db, 'relatorios'), fb.where('mes', '==', month)));
  return s.docs.map((d) => readReport(d.data({ serverTimestamps: 'estimate' })));
}

// ---------- demo (sample data in demo.js)
function seedDemo() {
  const d = demoData();
  registry = d.cadastro;
  for (const [id, f] of d.faces) faces.set(id, readFace(f));
  records = d.registros;
}

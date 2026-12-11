// Questions about the current state (session, registry and faces of the store). No HTML: the screens ask here.
import * as S from './store.js';
import { nameKey } from '../rules/names.js';
import { facesOf, territoryById } from './faces.js';
import { ageBand } from '../rules/status.js';

// ---------- roles: common ⊂ chefe de grupo ⊂ territory servant (level 'admin') ⊂ admin master
export const isMaster = () => S.session?.nivel === 'master';
export const isAdminLevel = () => S.session?.nivel === 'admin' || isMaster(); // territory servant (and the master)
export const isChefeLevel = () => S.session?.nivel === 'responsavel' || isAdminLevel();

// ---------- personal accesses (entered with a PIN: level 'pessoal'). Same tests as firestore.rules, which read
// registry.acessosChaves / chefesChaves; the old level passwords keep working alongside.
const personal = () => S.session?.nivel === 'pessoal';
const myKey = () => nameKey(S.session?.nome);
const personalHas = (access) => personal() && (S.registry.acessosChaves?.[access] || []).includes(myKey());
/** Chefe de grupo: by the level password, or by PIN with the chefe box ticked. */
export const isChefe = () => isChefeLevel() || (personal() && (S.registry.chefesChaves || []).includes(myKey()));
export const canEditRegistry = () => isAdminLevel() || personalHas('cadastro');
/** Designar = the "responsável pelos territórios" job: designate, sides, delete faces, every territory. */
export const canAssign = () => isAdminLevel() || personalHas('designar');
export const seesDashboard = () => isAdminLevel() || personalHas('painel');
/** Reports of every group (the chefe sees only his group's). */
export const seesAllReports = () => isMaster() || personalHas('relatorios');
/** Reports of others: all reports, the chefe de grupo, and the territory servant who is also chefe in the registry. */
export const seesReports = () => seesAllReports() || S.session?.nivel === 'responsavel' || ((S.session?.nivel === 'admin' || personal()) && S.isChefeInRegistry(S.session.nome));
const ACCESS_NAMES = { designar: 'territórios', cadastro: 'cadastro', painel: 'painel', relatorios: 'relatórios' };
export const roleName = () => {
  if (isMaster()) return 'admin master';
  if (isAdminLevel()) return 'responsável pelos territórios';
  if (isChefeLevel()) return 'chefe de grupo';
  if (!personal()) return '';
  return [...(isChefe() ? ['chefe de grupo'] : []), ...S.ACCESSES.filter(personalHas).map((a) => ACCESS_NAMES[a])].join(' · ');
};

// ---------- the Grupo Noite (11/12): a fixed group of the app, never in registry.grupos. No people, no chefe; the territory
// servant designates territories to it and they show on the "Noite" tab, where anyone marks their faces (one at a time;
// whoever has Designar, several). It never counts as a group without a territory.
export const NIGHT_GROUP = 'Grupo Noite';
export const NIGHT_COLOR = '#1b2a6b';
export const isNightGroup = (g) => !!g && nameKey(g) === nameKey(NIGHT_GROUP);
export const isNightTerritory = (tId) => isNightGroup(assignmentOf(tId)?.grupo);

// ---------- assignments: no group may stay without a territory
export const assignmentOf = (tId) => S.registry.designacoes?.[tId] || null;
export const groupsWithoutTerritory = () => S.registry.grupos.filter((g) => !Object.values(S.registry.designacoes || {}).some((d) => d.grupo === g));
export const myGroup = () => S.groupOf(S.session?.nome);
/** A chefe de grupo only acts (day marking, night, undo, fix date) on his group's territories; the territory servant, on all. */
export const inMyGroup = (tId) => !!myGroup() && assignmentOf(tId)?.grupo === myGroup();
/** Mark "done" (one face at a time): everyone, on their group's territories and on the Grupo Noite's (the territory servant, on all). Night faces: anyone.
 *  Several at once ("Marcar as faces feitas hoje") and sending to the night: only chefe and territory servant. */
export const canMark = (tId) => canAssign() || inMyGroup(tId) || isNightTerritory(tId);
export const canDoChefeActions = (tId) => canAssign() || (isChefe() && inMyGroup(tId)); // chefe actions

// ---------- territories a person sees: the territory servant sees all; the others, only their group's
// (and a territory of another group only when it has a face at night: the "Noite" tab keeps all). A screen limit, not a server one.
export const seesAllTerritories = () => canAssign();
export const canOpen = (tId) => seesAllTerritories() || inMyGroup(tId) || isNightTerritory(tId) || liveFaces(territoryById(tId)).some((f) => atNight(f.id));

// ---------- group colors (map, Cadastro). Default palette: the 4 colors checked for color blindness, then 2 more.
export const GROUP_PALETTE = ['#257de0', '#f47230', '#6a4ce2', '#00b894', '#c2185b', '#8d6e00'];
export const FREE_COLOR = '#8a8f98'; // territory with no group
/** Color of a group: the one chosen in the Cadastro tab, otherwise the palette color by the group's position. */
export function groupColor(group) {
  if (!group) return FREE_COLOR;
  if (isNightGroup(group)) return NIGHT_COLOR;
  const chosen = S.registry.cores?.[group];
  if (chosen) return chosen;
  const i = S.registry.grupos.indexOf(group);
  return GROUP_PALETTE[(i < 0 ? 0 : i) % GROUP_PALETTE.length];
}

// ---------- faces
export const atNight = (id) => S.faces.get(id)?.status === 'aberta';
/** Side of the face (the territory servant may fix what came from the PDF). */
export const sideOf = (f) => S.registry.lados?.[f.id] || f.lado;
/** Faces that exist in the app: without the ones the territory servant deleted (side with no houses). */
export const isDeleted = (id) => !!S.registry.excluidas?.[id];
export const liveFaces = (t) => facesOf(t).filter((f) => !isDeleted(f.id));
/** Count by color and how many are at night. */
export function summary(t) {
  const fs = liveFaces(t), counts = { workable: 0, soon: 0, recent: 0, never: 0 };
  let nightCount = 0;
  for (const f of fs) { counts[ageBand(S.faces.get(f.id))]++; if (atNight(f.id)) nightCount++; }
  return { total: fs.length, counts, atNight: nightCount };
}

/** Today. In demo mode another day can be faked: localStorage 'territorio.hojeTeste'. */
export const today = () => (S.demo && localStorage.getItem('territorio.hojeTeste') ? new Date(localStorage.getItem('territorio.hojeTeste')) : new Date());

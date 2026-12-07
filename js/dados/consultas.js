// Perguntas sobre o estado atual (sessão, cadastro e faces da store). Sem HTML: as telas perguntam aqui.
import * as S from './store.js';
import { facesDo, territorio } from './faces.js';
import { faixa } from '../regras/situacao.js';

// ---------- papéis: comum ⊂ chefe de grupo ⊂ responsável pelos territórios (nível 'admin') ⊂ admin master
export const master = () => S.sessao?.nivel === 'master';
export const admin = () => S.sessao?.nivel === 'admin' || master(); // responsável pelos territórios (e o master)
export const resp = () => S.sessao?.nivel === 'responsavel' || admin();
/** Relatórios dos outros: chefe de grupo, admin master, e o responsável que também é chefe no cadastro. */
export const veRelatorios = () => master() || S.sessao?.nivel === 'responsavel' || (S.sessao?.nivel === 'admin' && S.ehChefeNoCadastro(S.sessao.nome));
export const nomeNivel = () => (master() ? 'admin master' : admin() ? 'responsável pelos territórios' : resp() ? 'chefe de grupo' : '');

// ---------- designações: nenhum grupo pode ficar sem território
export const designacao = (tId) => S.cadastro.designacoes?.[tId] || null;
export const gruposSem = () => S.cadastro.grupos.filter((g) => !Object.values(S.cadastro.designacoes || {}).some((d) => d.grupo === g));
export const meuGrupo = () => S.grupoDe(S.sessao?.nome);
/** Chefe de grupo só mexe (saída, noite, desfazer, corrigir data) nos territórios do grupo dele; o admin, em todos. */
export const doMeuGrupo = (tId) => !!meuGrupo() && designacao(tId)?.grupo === meuGrupo();
/** Marcar "feito" (uma face por vez): todo mundo, nos territórios do grupo dele (o admin, em todos). Faces na noite: qualquer um.
 *  Várias de uma vez ("Marcar as faces feitas hoje") e mandar para a noite: só chefe e admin. */
export const podeMarcar = (tId) => admin() || doMeuGrupo(tId);
export const podeRegistrar = (tId) => admin() || (resp() && doMeuGrupo(tId)); // ações de chefe

// ---------- territórios que a pessoa enxerga: o responsável vê todos; os outros, só os do grupo
// (e um território de outro grupo só quando tem face na noite: a aba Noite continua com todos). Limite da tela, não do servidor.
export const veTodosTerritorios = () => admin();
export const podeAbrir = (tId) => veTodosTerritorios() || doMeuGrupo(tId) || facesVivas(territorio(tId)).some((f) => aberta(f.id));

// ---------- group colors (map, Cadastro). Default palette: the 4 colors checked for color blindness, then 2 more.
export const GROUP_PALETTE = ['#257de0', '#f47230', '#6a4ce2', '#00b894', '#c2185b', '#8d6e00'];
export const FREE_COLOR = '#8a8f98'; // territory with no group
/** Color of a group: the one chosen in the Cadastro tab, otherwise the palette color by the group's position. */
export function groupColor(group) {
  if (!group) return FREE_COLOR;
  const chosen = S.cadastro.cores?.[group];
  if (chosen) return chosen;
  const i = S.cadastro.grupos.indexOf(group);
  return GROUP_PALETTE[(i < 0 ? 0 : i) % GROUP_PALETTE.length];
}

// ---------- faces
export const aberta = (id) => S.faces.get(id)?.status === 'aberta';
/** Lado da face (o admin pode corrigir o que veio do PDF). */
export const ladoDe = (f) => S.cadastro.lados?.[f.id] || f.lado;
/** Faces que existem no app: sem as que o responsável excluiu (lado sem casas). */
export const excluida = (id) => !!S.cadastro.excluidas?.[id];
export const facesVivas = (t) => facesDo(t).filter((f) => !excluida(f.id));
/** Contagem por cor e quantas estão na noite. */
export function resumo(t) {
  const fs = facesVivas(t), cont = { pode: 0, atencao: 0, nao: 0, nunca: 0 };
  let abertas = 0;
  for (const f of fs) { cont[faixa(S.faces.get(f.id))]++; if (aberta(f.id)) abertas++; }
  return { total: fs.length, cont, abertas };
}

/** Hoje. No modo demonstração dá para fingir outro dia: localStorage 'territorio.hojeTeste'. */
export const hoje = () => (S.demo && localStorage.getItem('territorio.hojeTeste') ? new Date(localStorage.getItem('territorio.hojeTeste')) : new Date());

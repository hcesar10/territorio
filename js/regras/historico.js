// Histórico de designações de cada território: com qual grupo ficou, de quando até quando, e como acabou.
// Regra pura (testada em ../../../testes). A fonte são os registros que o app grava ao designar e ao recolher:
//   { acao: 'designado', territorio, para, em }  ·  { acao: 'revogado', territorio, de, em }

/**
 * Períodos de UM território, do mais novo para o mais antigo:
 *   { grupo, desde (Date|null), ate (Date|null), fim: 'recolhido' | 'passou' | null, para?, atual }
 * atual = é a designação de agora (cadastro.designacoes). Uma designação feita antes de existir registro
 * aparece com a data do cadastro; um recolhimento sem o registro do envio aparece com desde = null.
 */
export function periodosDoTerritorio(registros, atual = null) {
  const lista = [...registros].sort((a, b) => a.em - b.em);
  const periodos = [];
  let aberto = null;
  for (const r of lista) {
    if (r.acao === 'designado') {
      if (aberto) Object.assign(aberto, { ate: r.em, fim: 'passou', para: r.para });
      aberto = { grupo: r.para, desde: r.em, ate: null, fim: null, atual: false };
      periodos.push(aberto);
    } else if (r.acao === 'revogado') {
      if (aberto) { Object.assign(aberto, { ate: r.em, fim: 'recolhido' }); aberto = null; }
      else periodos.push({ grupo: r.de || '', desde: null, ate: r.em, fim: 'recolhido', atual: false });
    }
  }
  if (atual) {
    if (aberto && aberto.grupo === atual.grupo) aberto.atual = true;
    else periodos.push({ grupo: atual.grupo, desde: atual.desde || null, ate: null, fim: null, atual: true });
  }
  return periodos.reverse();
}

/** Todos os territórios de uma vez: { <id do território>: períodos }. */
export function historicoPorTerritorio(registros, designacoes = {}) {
  const por = {};
  for (const r of registros) if (r.territorio != null) (por[r.territorio] ||= []).push(r);
  const ids = new Set([...Object.keys(por), ...Object.keys(designacoes)]);
  return Object.fromEntries([...ids].map((id) => [id, periodosDoTerritorio(por[id] || [], designacoes[id] || null)]));
}

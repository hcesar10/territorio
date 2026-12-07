// Nomes de pessoas e grupos. Regras puras (sem tela, sem banco): testadas em ../../../testes.

/** Igual para comparar: sem acento, minúsculas, espaços únicos. */
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
export const mesmoNome = (a, b) => norm(a) === norm(b);

/**
 * Chave do nome no banco (relatorios/<AAAA-MM>_<chave>): minúsculas, sem acento, espaços viram "-".
 * Tem que ser calculada IGUAL à função chave() de firestore.rules: mudou uma, mude a outra.
 */
export function chaveNome(n) {
  return String(n || '').toLowerCase().trim()
    .replace(/[áàâãä]/g, 'a').replace(/[éèêë]/g, 'e').replace(/[íìîï]/g, 'i').replace(/[óòôõö]/g, 'o').replace(/[úùûü]/g, 'u')
    .replace(/ç/g, 'c').replace(/ñ/g, 'n').replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

/**
 * Nome aceito no login: só letras latinas (com ou sem acento), espaço, hífen e apóstrofo, e pelo menos 2 letras na chave.
 * O servidor confere igual, e assim dois nomes nunca viram a mesma chave.
 */
export const nomeValido = (nome) => /^[A-Za-záàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ' .-]+$/.test(nome) && chaveNome(nome).replace(/-/g, '').length >= 2;

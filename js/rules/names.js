// Names of people and groups. Pure rules (no screen, no database): tested in ../../../tests.

/** Equal for comparing: no accents, lowercase, single spaces. */
const normalizeName = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
export const sameName = (a, b) => normalizeName(a) === normalizeName(b);

/**
 * Name key in the database (relatorios/<YYYY-MM>_<key>): lowercase, no accents, spaces become "-".
 * It must be computed EXACTLY like the chave() function of firestore.rules: change one, change the other.
 */
export function nameKey(n) {
  return String(n || '').toLowerCase().trim()
    .replace(/[áàâãä]/g, 'a').replace(/[éèêë]/g, 'e').replace(/[íìîï]/g, 'i').replace(/[óòôõö]/g, 'o').replace(/[úùûü]/g, 'u')
    .replace(/ç/g, 'c').replace(/ñ/g, 'n').replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

/**
 * Name accepted at login: only Latin letters (with or without accents), space, hyphen and apostrophe, and at least 2 letters in the key.
 * The server checks the same, so two names never become the same key.
 */
export const isValidName = (name) => /^[A-Za-záàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ' .-]+$/.test(name) && nameKey(name).replace(/-/g, '').length >= 2;

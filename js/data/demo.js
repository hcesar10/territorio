// Sample data of the demo mode (config.js with FIREBASE = null). Nothing here goes to the database.
// Demo users: "Ana" (Grupo 1, territories 02 and 04), "Carlos" and "Teste" (Grupo 2), "Rui" (chefe of Grupo 1, PIN 4321),
// "Bia" (Grupo 2, Cadastro and Painel accesses, PIN 246810). The demo PINs live in store.js (demoPins).
import { TERRITORIES, facesOf, faceId } from './faces.js';

/** Registry, faces (raw data, the store converts it) and records spread over 8 weeks (for the Painel tab). */
export function demoData() {
  const day = 864e5, h = Date.now();
  const daysAgo = (n) => new Date(h - n * day);
  const registry = { grupos: ['Grupo 1', 'Grupo 2', 'Grupo 3'], pessoas: [{ nome: 'Ana', grupo: 'Grupo 1' }, { nome: 'Carlos', grupo: 'Grupo 2' }, { nome: 'Teste', grupo: 'Grupo 2' }, { nome: 'Rui', grupo: 'Grupo 1', chefe: true }, { nome: 'Bia', grupo: 'Grupo 2', acessos: { cadastro: true, painel: true } }], chefesChaves: ['rui'],
    acessosChaves: { cadastro: ['bia'], painel: ['bia'] },
    designacoes: { 1: { grupo: 'Grupo 2', desde: daysAgo(40) }, 2: { grupo: 'Grupo 1', desde: daysAgo(70) }, 4: { grupo: 'Grupo 1', desde: daysAgo(12) } }, lados: {}, excluidas: {} };
  const names = ['Ana', 'Carlos', 'Marta', 'João'];
  const faces = [];
  let i = 0;
  for (const t of TERRITORIES) {
    for (const f of facesOf(t)) {
      i++;
      const lastWork = i % 7 === 0 ? null : daysAgo((i * 11) % 50);
      const atNight = i % 5 === 1;
      faces.push([f.id, { t: f.t, q: f.q, f: f.f, status: atNight ? 'aberta' : 'feita', ultima: lastWork,
        abertaPor: atNight ? names[i % 4] : undefined, abertaGrupo: atNight ? `Grupo ${(i % 4) + 1}` : undefined, abertaEm: atNight ? daysAgo(i % 20) : undefined }]);
    }
  }
  const spread = [];
  const ids = TERRITORIES.flatMap((t) => facesOf(t).map((f) => f.id));
  for (let s = 0; s < 8; s++) for (let k = 0; k < (s * 7 + 5) % 6 + 2; k++) {
    const stamp = daysAgo(s * 7 + (k % 6) + 0.3), who = names[(s + k) % 4], g = `Grupo ${((s + k) % 3) + 1}`;
    spread.push({ id: `p${s}-${k}`, nome: who, grupo: g, acao: 'saida', territorio: String((s + k) % 18 + 1), faces: k % 3 ? [] : [ids[(s * 13 + k) % ids.length]], feitas: ids.slice((s * 17 + k * 5) % 200, (s * 17 + k * 5) % 200 + (k % 4) + 1), em: stamp });
  }
  const records = [
    ...spread,
    { id: 'r1', nome: 'Carlos', grupo: 'Grupo 2', acao: 'saida', territorio: '1', faces: [faceId('1', '1', 'A'), faceId('1', '2', 'C')], feitas: [faceId('1', '1', 'B')], em: daysAgo(1) },
    { id: 'r2', nome: 'Paula', grupo: '', acao: 'feita', faces: [faceId('2', '3', 'D')], em: daysAgo(2) },
  ];
  return { cadastro: registry, faces, registros: records };
}

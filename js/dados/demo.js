// Dados de exemplo do modo demonstração (config.js com FIREBASE = null). Nada daqui vai para o banco.
// Usuários do demo: "Ana" (Grupo 1, territórios 02 e 04), "Carlos" e "Teste" (Grupo 2), "Rui" (chefe do Grupo 1, PIN 4321),
// "Bia" (Grupo 2, acessos Cadastro e Painel, PIN 246810). Os PINs do demo ficam em store.js (demoPins).
import { TERRITORIOS, facesDo, idFace } from './faces.js';

/** Cadastro, faces (dados crus, a store converte) e registros espalhados por 8 semanas (para o Painel). */
export function dadosDemo() {
  const dia = 864e5, h = Date.now();
  const atras = (n) => new Date(h - n * dia);
  const cadastro = { grupos: ['Grupo 1', 'Grupo 2', 'Grupo 3'], pessoas: [{ nome: 'Ana', grupo: 'Grupo 1' }, { nome: 'Carlos', grupo: 'Grupo 2' }, { nome: 'Teste', grupo: 'Grupo 2' }, { nome: 'Rui', grupo: 'Grupo 1', chefe: true }, { nome: 'Bia', grupo: 'Grupo 2', acessos: { cadastro: true, painel: true } }], chefesChaves: ['rui'],
    acessosChaves: { cadastro: ['bia'], painel: ['bia'] },
    designacoes: { 1: { grupo: 'Grupo 2', desde: atras(40) }, 2: { grupo: 'Grupo 1', desde: atras(70) }, 4: { grupo: 'Grupo 1', desde: atras(12) } }, lados: {}, excluidas: {} };
  const nomes = ['Ana', 'Carlos', 'Marta', 'João'];
  const faces = [];
  let i = 0;
  for (const t of TERRITORIOS) {
    for (const f of facesDo(t)) {
      i++;
      const ult = i % 7 === 0 ? null : atras((i * 11) % 50);
      const aberta = i % 5 === 1;
      faces.push([f.id, { t: f.t, q: f.q, f: f.f, status: aberta ? 'aberta' : 'feita', ultima: ult,
        abertaPor: aberta ? nomes[i % 4] : undefined, abertaGrupo: aberta ? `Grupo ${(i % 4) + 1}` : undefined, abertaEm: aberta ? atras(i % 20) : undefined }]);
    }
  }
  const espalhados = [];
  const ids = TERRITORIOS.flatMap((t) => facesDo(t).map((f) => f.id));
  for (let s = 0; s < 8; s++) for (let k = 0; k < (s * 7 + 5) % 6 + 2; k++) {
    const em = atras(s * 7 + (k % 6) + 0.3), quem = nomes[(s + k) % 4], g = `Grupo ${((s + k) % 3) + 1}`;
    espalhados.push({ id: `p${s}-${k}`, nome: quem, grupo: g, acao: 'saida', territorio: String((s + k) % 18 + 1), faces: k % 3 ? [] : [ids[(s * 13 + k) % ids.length]], feitas: ids.slice((s * 17 + k * 5) % 200, (s * 17 + k * 5) % 200 + (k % 4) + 1), em });
  }
  const registros = [
    ...espalhados,
    { id: 'r1', nome: 'Carlos', grupo: 'Grupo 2', acao: 'saida', territorio: '1', faces: [idFace('1', '1', 'A'), idFace('1', '2', 'C')], feitas: [idFace('1', '1', 'B')], em: atras(1) },
    { id: 'r2', nome: 'Paula', grupo: '', acao: 'feita', faces: [idFace('2', '3', 'D')], em: atras(2) },
  ];
  return { cadastro, faces, registros };
}

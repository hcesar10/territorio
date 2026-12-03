// Territórios, quadras e faces. Por enquanto é EXEMPLO (ruas inventadas): troca pelos dados dos PDFs.
//
// Para quem usa, uma face é "rua + lado (ímpar ou par)", e o "entre X e Y" sai das faces vizinhas da quadra.
// Por dentro, cada quadra tem um id e cada face uma letra (A, B, C...) pela ordem: essa é a chave no banco,
// então não mude a ordem das faces de uma quadra depois que o app estiver em uso.
//
// Cada quadra é um polígono (pontos em ordem, sentido horário). A face i é o lado do ponto i ao ponto i+1.
// Sem `pontos`, a quadra vira um quadrado na posição `pos: [coluna, linha]`, e as faces são:
// 1ª em cima, 2ª à direita, 3ª embaixo, 4ª à esquerda.

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const par = (rua) => ({ rua, lado: 'par' }), impar = (rua) => ({ rua, lado: 'impar' });

/** Grade de quadras: ruas na horizontal (de cima para baixo) e na vertical (da esquerda para a direita). */
function grade(horizontais, verticais, pular = []) {
  const qs = [];
  let n = 0;
  for (let r = 0; r < horizontais.length - 1; r++) {
    for (let c = 0; c < verticais.length - 1; c++) {
      if (pular.includes(`${c},${r}`)) continue;
      n++;
      qs.push({ id: String(n), pos: [c, r], faces: [
        par(horizontais[r]), // em cima: a quadra fica do lado par da rua de cima
        par(verticais[c + 1]), // direita
        impar(horizontais[r + 1]), // embaixo
        impar(verticais[c]), // esquerda
      ] });
    }
  }
  return qs;
}

export const TERRITORIOS = [
  // exemplo no jeito dos PDFs: 2 quadras compridas, em pé, lado a lado, com a Rua Goiás no meio.
  // `rua` = largura da rua neste mapa (mesma unidade dos pontos).
  { id: '1', bairro: 'Bairro Exemplo', nome: 'Território 1', rua: 50, quadras: [
    { id: '1', pontos: [[0, 0], [140, 0], [140, 320], [0, 320]],
      faces: [par('Rua das Flores'), impar('Rua Goiás'), impar('Rua do Sol'), impar('Av. Brasil')] },
    { id: '2', pontos: [[190, 0], [330, 0], [330, 320], [190, 320]],
      faces: [par('Rua das Flores'), par('Rua Bahia'), impar('Rua do Sol'), par('Rua Goiás')] },
  ] },
  { id: '2', bairro: 'Bairro Exemplo', nome: 'Território 2',
    quadras: grade(['Rua da Paz', 'Rua das Palmeiras', 'Rua Ipê'], ['Av. Brasil', 'Rua Goiás', 'Rua Bahia']) },
  { id: '3', bairro: 'Bairro Exemplo', nome: 'Território 3', quadras: [
    // quadra com forma própria (como vai ficar com os PDFs): triângulo de 3 faces
    { id: '1', pontos: [[0, 0], [100, 0], [0, 100]], faces: [par('Rua Ipê'), par('Rua Diagonal'), impar('Av. Brasil')] },
    ...grade(['Rua Ipê', 'Rua Jacarandá', 'Rua Cedro'], ['Av. Brasil', 'Rua Goiás', 'Rua Bahia'], ['0,0']).map((q, i) => ({ ...q, id: String(i + 2) })),
  ] },
  { id: '4', bairro: 'Outro Bairro', nome: 'Território 4',
    quadras: grade(['Rua São Paulo', 'Rua Minas', 'Rua Paraná'], ['Rua 1', 'Rua 2', 'Rua 3', 'Rua 4', 'Rua 5']) },
];

export const idFace = (t, q, f) => `${t}-${q}-${f}`;
export const LADO_NOME = { impar: 'ímpar', par: 'par' };

// tamanho de uma quadra quadrada e da rua entre elas, em unidades do mapa
export const LADO = 100, RUA = 34;

/** Pontos do polígono de uma quadra. */
export function pontosDa(q) {
  if (q.pontos) return q.pontos;
  const x = q.pos[0] * (LADO + RUA), y = q.pos[1] * (LADO + RUA);
  return [[x, y], [x + LADO, y], [x + LADO, y + LADO], [x, y + LADO]];
}

/** Todas as faces de um território: id, quadra, letra, rua, lado, entre (ruas das pontas) e as pontas do lado no mapa. */
export function facesDo(t) {
  const lista = [];
  for (const q of t.quadras) {
    const p = pontosDa(q), n = q.faces.length;
    q.faces.forEach((fc, i) => {
      const f = LETRAS[i];
      const entre = [q.faces[(i - 1 + n) % n].rua, q.faces[(i + 1) % n].rua].filter((r) => r && r !== fc.rua);
      lista.push({ id: idFace(t.id, q.id, f), t: t.id, q: q.id, f, rua: fc.rua, lado: fc.lado, entre, de: p[i], ate: p[(i + 1) % p.length] });
    });
  }
  return lista;
}

export const territorio = (id) => TERRITORIOS.find((t) => t.id === id);

const indice = new Map();
for (const t of TERRITORIOS) for (const f of facesDo(t)) indice.set(f.id, f);
/** A face pelo id (com rua, lado e entre), ou undefined. */
export const face = (id) => indice.get(id);

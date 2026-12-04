// Territórios, quadras e faces. Os dados vêm do PDF dos cartões (js/territorios.js, gerado por tools/):
// não edite os territórios à mão, rode o conversor de novo.
//
// Para quem usa, uma face é "rua + lado (ímpar ou par)", e o "entre X e Y" sai das faces vizinhas da quadra.
// Por dentro, cada quadra tem um id e cada face uma letra (A, B, C...) pela ordem dos lados: essa é a chave no banco,
// então não mude a ordem das quadras nem dos pontos depois que o app estiver em uso.
// Uma face `null` é um lado sem casas para pregar (encostado numa praça, ou o lado de dentro de uma faixa).
import { TERRITORIOS } from './territorios.js';

export { TERRITORIOS };

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export const idFace = (t, q, f) => `${t}-${q}-${f}`;
export const LADO_NOME = { impar: 'ímpar', par: 'par' };

// largura padrão da rua no mapa, quando o território não diz
export const RUA = 34;

/** Pontos do polígono de uma quadra. */
export const pontosDa = (q) => q.pontos;

/** Todas as faces de um território: id, quadra, letra, rua, lado, entre (ruas das pontas) e as pontas do lado no mapa. */
export function facesDo(t) {
  const lista = [];
  for (const q of t.quadras) {
    const p = pontosDa(q), n = q.faces.length;
    q.faces.forEach((fc, i) => {
      if (!fc) return; // lado sem face
      const f = LETRAS[i];
      const viz = (d) => q.faces[(i + d + n) % n]?.rua || null; // só os lados vizinhos (as ruas que cruzam)
      const entre = [viz(-1), viz(1)].filter((r, j, a) => r && r !== fc.rua && a.indexOf(r) === j);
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

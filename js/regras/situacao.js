// Semáforo das faces (cores pensadas para gente mais velha). Regra pura: testada em ../../../testes.
import { dias } from './datas.js';

/** Pelo tempo desde a última vez: até 15 dias vermelho (não trabalhe), 16 a 30 amarelo, mais de 30 verde (pode); sem registro, cinza. */
export function faixa(face, agora = new Date()) {
  const n = dias(face?.ultima, agora);
  if (n == null) return 'nunca';
  return n <= 15 ? 'nao' : n <= 30 ? 'atencao' : 'pode';
}
/** [classe, nome, explicação], na ordem da legenda. */
export const FAIXAS = [['pode', 'Pode trabalhar', 'mais de 30 dias'], ['atencao', 'Quase', '16 a 30 dias'], ['nao', 'Não trabalhe', 'até 15 dias'], ['nunca', 'Sem registro', 'zerado']];

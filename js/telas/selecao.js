// "Marcar as faces feitas hoje": as faces tocadas enquanto o chefe registra o dia no território.
// Fica num módulo próprio porque a tela do território e o desenho do mapa leem o mesmo estado.
import { aberta } from '../dados/consultas.js';

export const selecao = {
  faces: null, // Set das faces tocadas (null = não está marcando)
  modo: 'feitas', // 'feitas' (todos) e depois 'noite' (chefe: faces do sol)
  fixas: new Set(), // no modo noite: as que acabaram de ser feitas e as que já estavam na noite (não mudam)
};
/** Classe da face durante o registro do dia. */
export function clsSel(id) {
  if (selecao.fixas.has(id)) return aberta(id) ? 'aberta fixa' : 'feita-hoje fixa';
  if (selecao.faces.has(id)) return selecao.modo === 'feitas' ? 'feita-hoje' : 'aberta';
  return 'apagada';
}

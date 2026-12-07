// Rota atual e as duas ações de navegação. As telas chamam render()/ir() daqui; quem faz o trabalho
// é o roteador (ui/roteador.js), que se liga no início. Assim nenhuma tela depende do roteador (sem ciclo).
export const nav = { rota: '' }; // 'lista', 'territorios', 'mapa/02', 'relatorio'...

let roteador = null;
export function ligarRoteador(r) { roteador = r; }
/** Redesenha a tela atual (dado novo, internet caiu/voltou, mudou algo na tela). */
export const render = () => roteador.render();
/** Vai para outra tela. trocarHistorico = substitui a entrada do histórico em vez de criar outra. */
export const ir = (r, trocarHistorico) => roteador.ir(r, trocarHistorico);

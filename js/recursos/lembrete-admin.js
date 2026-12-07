// Lembrete forte para o responsável pelos territórios: nenhum grupo pode ficar sem território.
// Ao abrir o app, ao entrar, ao voltar para o app e a cada meia hora (no máximo a cada 3 h), com notificação no celular.
import * as S from '../dados/store.js';
import { canDesignar, gruposSem } from '../dados/consultas.js';
import { $, esc, folhaAberta } from '../ui/dom.js';
import { ic } from '../ui/icones.js';
import { avisar, folha, fechar } from '../ui/folha.js';
import { aoClicar } from '../ui/acoes.js';
import { ir, render } from '../ui/nav.js';

const LEMBRETE = 'territorio.lembrete', INTERVALO = 3 * 3600e3;
let lembrarAoAbrir = true; // ao abrir o app e ao entrar, sempre (assim que o cadastro estiver carregado)
/** Acabou de entrar: o próximo lembrete aparece sem esperar as 3 h. */
export function lembrarDeNovoAoEntrar() { lembrarAoAbrir = true; }
/** Recarregou pelo botão Atualizar: o alerta não cobre o que foi devolvido (volta no lembrete normal). */
export function naoLembrarAoAbrir() { lembrarAoAbrir = false; }

export async function lembrarAdmin(forcar = false) {
  if (!S.sessao || !canDesignar()) return;
  const sem = gruposSem();
  if (!sem.length) return;
  if (lembrarAoAbrir) { lembrarAoAbrir = false; forcar = true; }
  if (!forcar && Date.now() - (+localStorage.getItem(LEMBRETE) || 0) < INTERVALO) return;
  localStorage.setItem(LEMBRETE, String(Date.now()));
  const corpo = `${sem.join(', ')} ${sem.length === 1 ? 'está' : 'estão'} sem território designado. Nenhum grupo pode pregar sem território.`;
  const curto = sem.length === 1 ? 'Nenhum grupo pode pregar sem território designado.' : corpo;
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      const op = { body: corpo, tag: 'sem-territorio', renotify: true, requireInteraction: true, icon: 'icons/icon-192.png', data: { url: './index.html#designar' } };
      if (reg) await reg.showNotification('Grupo sem território!', op); else new Notification('Grupo sem território!', op);
    } catch (e) { console.warn('notificação', e); }
  }
  if (document.visibilityState === 'visible' && !folhaAberta()) {
    folha(`<div class="alerta-forte grande-alerta">${ic('alerta', 'ic grande')}<div><b>${sem.length === 1 ? `${esc(sem[0])} está sem território!` : 'Grupos sem território!'}</b><span>${esc(curto)}</span></div></div>
      <button class="botao grande" data-ir-designar>Designar agora</button><button class="botao claro" data-fechar>Depois</button>`, (f) => {
      $('[data-ir-designar]', f).addEventListener('click', () => { fechar(); ir('designar'); });
    });
  }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') lembrarAdmin(); });
setInterval(() => lembrarAdmin(), 30 * 60e3);

// botão "Avisar também no celular" da faixa vermelha
aoClicar('[data-ativar-avisos]', () => {
  Notification.requestPermission().then((p) => { if (p === 'granted') { avisar('Avisos ligados neste celular.', 'ok'); localStorage.removeItem(LEMBRETE); lembrarAdmin(true); } render(); });
});

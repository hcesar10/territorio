// Login: name and password (the level comes from the password; the group, from the registry by name). Draws straight into #app, no tabs.
import * as S from '../data/store.js';
import { isValidName } from '../rules/names.js';
import { $, app, tabsEl, esc } from '../ui/dom.js';
import { go } from '../ui/nav.js';
import { installBanner } from '../features/install.js';
import { remindAdmin, remindAgainOnLogin } from '../features/admin-reminder.js';
import { checkReport } from '../features/report-reminder.js';

export function showLogin(errorMsg = '', typed = null) {
  tabsEl.hidden = true;
  const lastName = typed ? typed.nome : localStorage.getItem('territorio.nome') || '';
  app.innerHTML = `<main class="screen login">
    <div class="brand"><img src="icons/icon-192.png" width="76" height="76" alt=""><h1>Território</h1>
      <p class="muted">As faces do sol, mandadas para a noite, para quem puder ir.</p></div>
    ${installBanner()}
    <form class="card form" novalidate>
      <label>Seu nome<input name="nome" autocomplete="name" autocapitalize="words" required minlength="2" maxlength="40" value="${esc(lastName)}"></label>
      <label>Senha<input name="senha" type="password" autocomplete="current-password" required></label>
      ${errorMsg ? `<p class="error" role="alert">${esc(errorMsg)}</p>` : ''}
      <button class="btn big" type="submit">Entrar</button>
    </form>
    ${S.demo ? '<p class="muted small center">Demonstração: senha <b>1234</b> para todos, <b>0000</b> para chefes de grupo, <b>9999</b> para responsável pelos territórios, <b>1010</b> para admin master.</p>' : ''}
  </main>`;
  const form = $('form', app);
  (lastName ? form.senha : form.nome).focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = form.nome.value.trim(), password = form.senha.value;
    const typedNow = { nome: name };
    if (name.length < 2) return showLogin('Escreva seu nome.', typedNow);
    if (!isValidName(name)) return showLogin('Escreva o nome só com letras (com ou sem acento), espaço, hífen ou apóstrofo.', typedNow);
    if (!password) return showLogin('Escreva a senha.', typedNow);
    $('.error', form)?.remove();
    const b = $('button', form); b.disabled = true; b.textContent = 'Entrando…';
    try {
      await S.login(name, password);
      localStorage.setItem('territorio.nome', name);
      go(location.hash.slice(1) || 'lista', true);
      remindAgainOnLogin(); remindAdmin(); checkReport();
    } catch (err) {
      console.warn(err);
      showLogin(err.code === 'senha' ? 'Senha errada.' : err.code === 'sem-internet' ? 'Sem internet. Para entrar pela primeira vez precisa de conexão.' : 'Não deu para entrar agora. Tente de novo.', typedNow);
    }
  });
}

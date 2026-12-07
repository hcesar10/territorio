// Entrada: nome e senha (o nível sai da senha; o grupo, do Cadastro pelo nome). Desenha direto em #app, sem abas.
import * as S from '../dados/store.js';
import { nomeValido } from '../regras/nomes.js';
import { $, app, abas, esc } from '../ui/dom.js';
import { ir } from '../ui/nav.js';
import { faixaInstalar } from '../recursos/instalar.js';
import { lembrarAdmin, lembrarDeNovoAoEntrar } from '../recursos/lembrete-admin.js';
import { conferirRelatorio } from '../recursos/lembrete-relatorio.js';

export function telaEntrar(erro = '', digitado = null) {
  abas.hidden = true;
  const ultimo = digitado ? digitado.nome : localStorage.getItem('territorio.nome') || '';
  app.innerHTML = `<main class="tela entrar">
    <div class="marca"><img src="icons/icon-192.png" width="76" height="76" alt=""><h1>Território</h1>
      <p class="fraco">As faces do sol, mandadas para a noite, para quem puder ir.</p></div>
    ${faixaInstalar()}
    <form class="cartao form" novalidate>
      <label>Seu nome<input name="nome" autocomplete="name" autocapitalize="words" required minlength="2" maxlength="40" value="${esc(ultimo)}"></label>
      <label>Senha<input name="senha" type="password" autocomplete="current-password" required></label>
      ${erro ? `<p class="erro" role="alert">${esc(erro)}</p>` : ''}
      <button class="botao grande" type="submit">Entrar</button>
    </form>
    ${S.demo ? '<p class="fraco pequeno centro">Demonstração: senha <b>1234</b> para todos, <b>0000</b> para chefes de grupo, <b>9999</b> para responsável pelos territórios, <b>1010</b> para admin master.</p>' : ''}
  </main>`;
  const form = $('form', app);
  (ultimo ? form.senha : form.nome).focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nome = form.nome.value.trim(), senha = form.senha.value;
    const dig = { nome };
    if (nome.length < 2) return telaEntrar('Escreva seu nome.', dig);
    if (!nomeValido(nome)) return telaEntrar('Escreva o nome só com letras (com ou sem acento), espaço, hífen ou apóstrofo.', dig);
    if (!senha) return telaEntrar('Escreva a senha.', dig);
    $('.erro', form)?.remove();
    const b = $('button', form); b.disabled = true; b.textContent = 'Entrando…';
    try {
      await S.entrar(nome, senha);
      localStorage.setItem('territorio.nome', nome);
      ir(location.hash.slice(1) || 'lista', true);
      lembrarDeNovoAoEntrar(); lembrarAdmin(); conferirRelatorio();
    } catch (err) {
      console.warn(err);
      telaEntrar(err.code === 'senha' ? 'Senha errada.' : err.code === 'sem-internet' ? 'Sem internet. Para entrar pela primeira vez precisa de conexão.' : 'Não deu para entrar agora. Tente de novo.', dig);
    }
  });
}

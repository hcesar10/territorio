// Service worker: guarda o app (e o SDK do Firebase) na instalação para abrir sem internet.
// Modelo: o build.py troca a versão e a lista de arquivos e grava o sw.js.
// Os dados (Firestore) não passam por aqui: o próprio Firestore guarda o cache dele no aparelho.
const VERSAO = 'territorio2-989cac34fe'; // 'territorio2-': formato com o botão Atualizar (o antigo era 'territorio-')
const ARQUIVOS = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/config.js', 'js/dados/consultas.js', 'js/dados/demo.js', 'js/dados/faces.js', 'js/dados/geo.js', 'js/dados/store.js', 'js/dados/territorios.js', 'js/main.js', 'js/recursos/instalar.js', 'js/recursos/lembrete-admin.js', 'js/recursos/lembrete-relatorio.js', 'js/recursos/problema.js', 'js/recursos/versao.js', 'js/regras/datas.js', 'js/regras/historico.js', 'js/regras/nomes.js', 'js/regras/relatorio.js', 'js/regras/situacao.js', 'js/telas/ampliar.js', 'js/telas/cadastro.js', 'js/telas/designar.js', 'js/telas/entrar.js', 'js/telas/folha-face.js', 'js/telas/historico.js', 'js/telas/mapa-completo.js', 'js/telas/mapa-svg.js', 'js/telas/noite.js', 'js/telas/painel.js', 'js/telas/relatorio.js', 'js/telas/selecao.js', 'js/telas/territorio.js', 'js/telas/territorios.js', 'js/ui/acoes.js', 'js/ui/digitado.js', 'js/ui/dom.js', 'js/ui/folha.js', 'js/ui/formato.js', 'js/ui/icones.js', 'js/ui/nav.js', 'js/ui/roteador.js', 'js/ui/rotulos.js', 'js/ui/topo.js', 'icons/apple-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'vendor/leaflet/images/layers-2x.png', 'vendor/leaflet/images/layers.png', 'vendor/leaflet/images/marker-icon-2x.png', 'vendor/leaflet/images/marker-icon.png', 'vendor/leaflet/images/marker-shadow.png', 'vendor/leaflet/leaflet.css', 'vendor/leaflet/leaflet.js', 'https://www.gstatic.com/firebasejs/12.12.0/firebase-app.js', 'https://www.gstatic.com/firebasejs/12.12.0/firebase-auth.js', 'https://www.gstatic.com/firebasejs/12.12.0/firebase-firestore.js'];
const SDK = 'https://www.gstatic.com/firebasejs/';

// Versão nova: baixa tudo sem passar pelo cache do navegador (senão guardaria arquivo velho com o nome novo)
// e ESPERA. O app mostra "Atualizar" (ou aplica sozinho se acabou de abrir) e manda 'atualizar' para cá.
// Na primeira instalação não há versão velha, então ela já entra direto.
// Exceção, uma vez só: se a versão no aparelho é do formato antigo (o app de lá não sabe pedir 'atualizar'),
// esta assume sozinha e recarrega as telas abertas, para ninguém ficar preso na versão velha.
let migrando = false;
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSAO);
    await c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: 'reload' })));
    if ((await caches.keys()).some((k) => k.startsWith('territorio-'))) { migrando = true; await self.skipWaiting(); }
  })());
});
self.addEventListener('message', (e) => { if (e.data === 'atualizar') self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter((k) => k !== VERSAO).map((k) => caches.delete(k)));
    await self.clients.claim();
    if (migrando) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin && !req.url.startsWith(SDK)) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSAO);
    const guardado = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await cache.match('index.html') : null);
    return guardado || fetch(req);
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './index.html', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const aberto = cs.find((c) => c.url.startsWith(self.registration.scope));
    if (aberto) { aberto.navigate(url); return aberto.focus(); }
    return clients.openWindow(url);
  }));
});

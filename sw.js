// Service worker: guarda o app (e o SDK do Firebase) na instalação para abrir sem internet.
// Modelo: o build.py troca a versão e a lista de arquivos e grava o sw.js.
// Os dados (Firestore) não passam por aqui: o próprio Firestore guarda o cache dele no aparelho.
const VERSAO = 'territorio-52d634c62c';
const ARQUIVOS = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/app.js', 'js/config.js', 'js/data.js', 'js/store.js', 'icons/apple-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'https://www.gstatic.com/firebasejs/12.12.0/firebase-app.js', 'https://www.gstatic.com/firebasejs/12.12.0/firebase-auth.js', 'https://www.gstatic.com/firebasejs/12.12.0/firebase-firestore.js'];
const SDK = 'https://www.gstatic.com/firebasejs/';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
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

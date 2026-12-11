// Service worker: caches the app (and the Firebase SDK) on install, so it opens offline.
// Template: build.py fills in the version and the file list and writes sw.js.
// The data (Firestore) does not go through here: Firestore keeps its own cache on the device.
const VERSION = 'territorio2-1a665c6798'; // 'territorio2-': format with the Atualizar button (the old one was 'territorio-'); cache names on the phones, keep them
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/config.js', 'js/data/demo.js', 'js/data/faces.js', 'js/data/geo.js', 'js/data/landmarks.js', 'js/data/queries.js', 'js/data/store.js', 'js/data/territories.js', 'js/features/admin-reminder.js', 'js/features/install.js', 'js/features/problem-report.js', 'js/features/report-reminder.js', 'js/features/version.js', 'js/main.js', 'js/rules/dates.js', 'js/rules/history.js', 'js/rules/names.js', 'js/rules/report.js', 'js/rules/status.js', 'js/screens/assign.js', 'js/screens/dashboard.js', 'js/screens/face-sheet.js', 'js/screens/full-map.js', 'js/screens/history.js', 'js/screens/landmarks.js', 'js/screens/login.js', 'js/screens/map-svg.js', 'js/screens/night.js', 'js/screens/registry.js', 'js/screens/report.js', 'js/screens/selection.js', 'js/screens/territories.js', 'js/screens/territory.js', 'js/screens/zoom.js', 'js/ui/actions.js', 'js/ui/dom.js', 'js/ui/drafts.js', 'js/ui/format.js', 'js/ui/header.js', 'js/ui/icons.js', 'js/ui/labels.js', 'js/ui/nav.js', 'js/ui/router.js', 'js/ui/sheet.js', 'icons/apple-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'vendor/leaflet/images/layers-2x.png', 'vendor/leaflet/images/layers.png', 'vendor/leaflet/images/marker-icon-2x.png', 'vendor/leaflet/images/marker-icon.png', 'vendor/leaflet/images/marker-shadow.png', 'vendor/leaflet/leaflet.css', 'vendor/leaflet/leaflet.js', 'https://www.gstatic.com/firebasejs/12.12.0/firebase-app.js', 'https://www.gstatic.com/firebasejs/12.12.0/firebase-auth.js', 'https://www.gstatic.com/firebasejs/12.12.0/firebase-firestore.js'];
const SDK = 'https://www.gstatic.com/firebasejs/';

// New version: downloads everything bypassing the browser cache (otherwise it would keep an old file under the new name)
// and WAITS. The app shows "Atualizar" (or applies it by itself if it has just opened) and sends 'atualizar' here.
// On the first install there is no old version, so it takes over right away.
// One-time exception: if the version on the device has the old format (that app cannot ask 'atualizar'),
// this one takes over by itself and reloads the open pages, so nobody gets stuck on the old version.
let migrating = false;
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(FILES.map((u) => new Request(u, { cache: 'reload' })));
    if ((await caches.keys()).some((k) => k.startsWith('territorio-'))) { migrating = true; await self.skipWaiting(); }
  })());
});
self.addEventListener('message', (e) => { if (e.data === 'atualizar') self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
    if (migrating) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin && !req.url.startsWith(SDK)) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cached = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await cache.match('index.html') : null);
    return cached || fetch(req);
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

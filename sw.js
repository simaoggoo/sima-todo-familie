/* SIMA TODO Familie 0.3.3 – Offline-Zwischenspeicher: nur die eigenen Dateien (gleiche Herkunft), nie Microsoft-Anfragen. Stand 599135b247ad */
const C = 'sima-todo-familie-599135b247ad'; const D = ["./", "index.html", "app.js", "sima-ui.css", "familie.css", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png"];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(D)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== self.location.origin || u.search) return;
  e.respondWith(fetch(e.request).then(r => { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});

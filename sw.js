// Makes the site work offline. Pages and data: network first, so updates show up straight away. Photos: cache first.
const V = 'popote-v4', P = 'popote-photos-v1'; // same name in js/app.js
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/core.js', 'js/store.js', 'js/nutri.js', 'js/diary.js', 'js/pdf.js', 'data/recipes.json', 'data/ingredients.json', 'img/manifest.json', 'icons/sprite.svg', 'icons/icon-192.png', 'fonts/gabarito.woff2', 'fonts/figtree.woff2', 'fonts/figtree-400.ttf', 'fonts/figtree-700.ttf', 'vendor/jspdf.umd.min.js', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('popote') && x !== V && x !== P).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  const local = u.origin === location.origin, photo = u.host === 'upload.wikimedia.org' || (local && /\/img\/.+\.jpg$/.test(u.pathname));
  if (photo) return e.respondWith(caches.open(P).then(async c => { const h = await c.match(e.request); if (h) return h; const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()).catch(() => {}); return r; }));
  if (local) e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)).catch(() => {}); } return r; }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});

// Hors connexion : la page vient du réseau si possible, sinon de la dernière copie gardée.
const NOM = 'mon-sentier-4';
const FICHIERS = ['./', 'lecture.js?v=2', 'manifest.webmanifest', 'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png',
  'fonts/kalam-latin-400-normal.woff2', 'fonts/kalam-latin-700-normal.woff2',
  'fonts/nunito-latin-400-normal.woff2', 'fonts/nunito-latin-600-normal.woff2', 'fonts/nunito-latin-700-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(NOM).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(l => Promise.all(l.filter(n => n.startsWith('mon-sentier-') && n !== NOM).map(n => caches.delete(n))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  if (e.request.mode === 'navigate') {
    const garde = () => caches.match('./', { ignoreSearch: true });
    const reseau = fetch(e.request.url, { cache: 'no-cache' }).then(async r => { if (r.ok) (await caches.open(NOM)).put('./', r.clone()); return r; });
    const lent = new Promise(ok => setTimeout(ok, 3000)).then(garde).then(r => r || reseau);
    e.respondWith(Promise.race([reseau, lent]).catch(garde));
    e.waitUntil(reseau.catch(() => {}));
  } else e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(async x => {
    if (x.ok && e.request.url.includes('/vendor/')) (await caches.open(NOM)).put(e.request, x.clone()); // le lecteur de PDF, seulement s'il sert
    return x;
  })));
});

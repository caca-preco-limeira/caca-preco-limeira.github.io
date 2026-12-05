// Service worker do protótipo: app shell em cache, tiles e CDN com cache em tempo de execução.
const SHELL = 'caca-preco-v2';
const RUNTIME = 'caca-preco-rt-v1';
const ARQUIVOS = ['./', 'index.html', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'data/lojas.json', 'data/postos.json', 'data/limite.geojson'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== RUNTIME).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const local = new URL(e.request.url).origin === location.origin;
  if (local) {
    // rede primeiro (versão nova do protótipo), cache se estiver offline
    e.respondWith(fetch(e.request).then(r => {
      if (r.ok) { const copia = r.clone(); caches.open(SHELL).then(c => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request)));
    return;
  }
  // ponytail: cache de tiles sem limite de tamanho; pôr expiração/LRU se virar produto
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copia = r.clone(); caches.open(RUNTIME).then(c => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request)));
});

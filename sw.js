// Service worker do protótipo: casca do app em cache, tiles e CDN em cache de execução.
const SHELL = 'caca-preco-v4';
const RUNTIME = 'caca-preco-rt-v2';
const ARQUIVOS = ['./', 'index.html', 'app.css', 'app.js', 'manifest.webmanifest', 'favicon.svg', 'icon-32.png', 'icon-192.png',
  'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'fonts/rubik-latin.woff2', 'fonts/nunito-sans-latin.woff2',
  'vendor/maplibre-gl/maplibre-gl.js', 'vendor/maplibre-gl/maplibre-gl.css',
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
  const url = new URL(e.request.url);
  if (url.hostname === 'router.project-osrm.org') return;  // rota sempre da rede: cache de rota velha engana
  if (url.origin === location.origin) {
    // rede primeiro (versão nova do protótipo), cache se estiver offline; ?acao= e ?origem= caem na casca
    e.respondWith(fetch(e.request).then(r => {
      if (r.ok && !url.search) { const copia = r.clone(); caches.open(SHELL).then(c => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })));
    return;
  }
  // ponytail: cache de tiles sem limite de tamanho; pôr expiração/LRU se virar produto
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copia = r.clone(); caches.open(RUNTIME).then(c => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request)));
});

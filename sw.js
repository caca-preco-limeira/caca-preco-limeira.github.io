// Service worker do protótipo: casca do app em cache, tiles e CDN em cache de execução.
const SHELL = 'caca-preco-v5';
const RUNTIME = 'caca-preco-rt-v3';
const MAX_RUNTIME = 600;  // ponytail: teto simples por contagem (apaga os mais antigos); trocar por LRU de verdade se virar produto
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

async function guarda(nome, req, resp, limite) {
  try {
    const c = await caches.open(nome);
    await c.put(req, resp);
    if (limite) { const ks = await c.keys(); for (const k of ks.slice(0, Math.max(0, ks.length - limite))) await c.delete(k); }
  } catch (_) { /* cota cheia ou resposta parcial: segue sem guardar */ }
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.hostname === 'router.project-osrm.org') return;  // rota sempre da rede: cache de rota velha engana
  if (url.origin === location.origin) {
    // rede primeiro (versão nova do protótipo) com limite de 4 s; sem rede ou rede ruim, a casca guardada
    e.respondWith(fetch(e.request, { signal: AbortSignal.timeout(4000) }).then(r => {
      if (r.status === 200 && !url.search) e.waitUntil(guarda(SHELL, e.request, r.clone()));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })));
    return;
  }
  e.respondWith(fetch(e.request).then(r => {
    if (r.status === 200) e.waitUntil(guarda(RUNTIME, e.request, r.clone(), MAX_RUNTIME));
    return r;
  }).catch(() => caches.match(e.request)));
});

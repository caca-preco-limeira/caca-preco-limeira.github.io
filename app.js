'use strict';
// Caça Preço Limeira: protótipo de PWA para demonstração.
// REAL: comércios da Receita Federal (CNPJ ativo, localizados pelo CNEFE do IBGE) e do Overture Maps,
//       postos e preços de combustível da ANP, limite municipal do IBGE, prédios do Google Open Buildings.
// SIMULADO: preços de mercado, farmácia e pet (determinísticos por loja), o cupom, as ofertas do lojista e os prêmios.

const CENTRO = [-47.4017, -22.5646];          // Centro de Limeira (praça Toledo Barros, aprox.)
const RADAR = 150;                              // metros: alcance para confirmar preço
const VISIVEL = 450;                            // metros: pinos desenhados ao redor do jogador
const CACA = 3000;                              // metros: raio da caça ao preço
const MAX_PINOS_CACA = 40;                      // ofertas desenhadas na caça (o ranking mostra as melhores)
const VEL = 45;                                 // m/s ao andar no modo simulado (acelerado)
const MOVIMENTO = !matchMedia('(prefers-reduced-motion: reduce)').matches;

const CATS = {
  mercado:    { ico: 'shopping-cart', nome: 'Mercado' },
  padaria:    { ico: 'croissant', nome: 'Padaria' },
  acougue:    { ico: 'beef', nome: 'Açougue' },
  hortifruti: { ico: 'citrus', nome: 'Hortifrúti' },
  farmacia:   { ico: 'pill', nome: 'Farmácia' },
  pet:        { ico: 'paw-print', nome: 'Pet shop' },
  posto:      { ico: 'fuel', nome: 'Posto' },
};

// Cesta de demonstração. Preço-base de referência, só para gerar a simulação.
const PRODUTOS = [
  { id: 'GASOLINA', nome: 'Gasolina comum', un: 'L', cats: ['posto'], real: true },
  { id: 'ETANOL', nome: 'Etanol', un: 'L', cats: ['posto'], real: true },
  { id: 'GASOLINA ADITIVADA', nome: 'Gasolina aditivada', un: 'L', cats: ['posto'], real: true },
  { id: 'arroz', nome: 'Arroz tipo 1 5 kg', base: 26.9, cats: ['mercado'] },
  { id: 'feijao', nome: 'Feijão carioca 1 kg', base: 7.99, cats: ['mercado'] },
  { id: 'cafe', nome: 'Café torrado 500 g', base: 24.9, cats: ['mercado', 'padaria'] },
  { id: 'leite', nome: 'Leite UHT integral 1 L', base: 5.49, cats: ['mercado', 'padaria'] },
  { id: 'pao', nome: 'Pão francês (kg)', base: 16.9, cats: ['padaria', 'mercado'], generico: true },
  { id: 'manteiga', nome: 'Manteiga 200 g', base: 12.9, cats: ['mercado', 'padaria'] },
  { id: 'oleo', nome: 'Óleo de soja 900 ml', base: 7.49, cats: ['mercado'] },
  { id: 'acucar', nome: 'Açúcar refinado 1 kg', base: 4.99, cats: ['mercado'] },
  { id: 'ovos', nome: 'Ovos brancos (dúzia)', base: 11.9, cats: ['mercado', 'hortifruti'] },
  { id: 'macarrao', nome: 'Macarrão espaguete 500 g', base: 4.49, cats: ['mercado'] },
  { id: 'papel', nome: 'Papel higiênico 12 rolos', base: 21.9, cats: ['mercado'] },
  { id: 'sabao', nome: 'Sabão em pó 1,6 kg', base: 19.9, cats: ['mercado'] },
  { id: 'refri', nome: 'Refrigerante cola 2 L', base: 9.49, cats: ['mercado'] },
  { id: 'laranja', nome: 'Laranja pera (kg)', base: 3.99, cats: ['mercado', 'hortifruti'], generico: true },
  { id: 'banana', nome: 'Banana prata (kg)', base: 6.99, cats: ['mercado', 'hortifruti'], generico: true },
  { id: 'tomate', nome: 'Tomate (kg)', base: 7.99, cats: ['mercado', 'hortifruti'], generico: true },
  { id: 'batata', nome: 'Batata (kg)', base: 5.49, cats: ['mercado', 'hortifruti'], generico: true },
  { id: 'carne', nome: 'Carne moída (kg)', base: 39.9, cats: ['mercado', 'acougue'], generico: true },
  { id: 'contra', nome: 'Contrafilé (kg)', base: 54.9, cats: ['acougue', 'mercado'], generico: true },
  { id: 'frango', nome: 'Frango inteiro (kg)', base: 13.9, cats: ['acougue', 'mercado'], generico: true },
  { id: 'linguica', nome: 'Linguiça toscana (kg)', base: 24.9, cats: ['acougue'], generico: true },
  { id: 'dipirona', nome: 'Dipirona 500 mg 10 cp', base: 6.9, cats: ['farmacia'] },
  { id: 'paracetamol', nome: 'Paracetamol 750 mg 20 cp', base: 12.9, cats: ['farmacia'] },
  { id: 'protetor', nome: 'Protetor solar FPS 50 200 ml', base: 59.9, cats: ['farmacia'] },
  { id: 'fralda', nome: 'Fralda G 30 un', base: 59.9, cats: ['farmacia', 'mercado'] },
  { id: 'creme', nome: 'Creme dental 90 g', base: 4.99, cats: ['farmacia', 'mercado'] },
  { id: 'racao', nome: 'Ração cão adulto 15 kg', base: 139.9, cats: ['pet'] },
  { id: 'areia', nome: 'Areia para gato 4 kg', base: 19.9, cats: ['pet'] },
  { id: 'sache', nome: 'Sachê gato 85 g', base: 3.49, cats: ['pet', 'mercado'] },
];
const PROD = Object.fromEntries(PRODUTOS.map(p => [p.id, p]));
const PREMIOS = [
  { nivel: 2, titulo: 'Selo de Caçador(a)', desc: 'aparece no seu perfil' },
  { nivel: 3, titulo: 'Sorteio mensal', desc: 'concorre a vale-compras dos parceiros' },
  { nivel: 5, titulo: 'Desconto em lojas parceiras', desc: 'cupom de desconto direto no app' },
];

// ---------- utilidades ----------
const $ = id => document.getElementById(id);
const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const metros = d => d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ico = (nome, cls = 'i') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${nome}"/></svg>`;
const dataBR = iso => iso.split('-').reverse().join('/');
const fmtCnpj = c => c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
const quandoDias = n => n === 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`;
// nomes e ruas da ANP vêm em caixa alta: "AUTO POSTO MIRANTE-LIMEIRA LTDA" vira "Auto Posto Mirante-Limeira Ltda"
const MINUSC = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
const bonito = s => !s ? s : s === s.toUpperCase()
  ? s.toLowerCase().replace(/[\p{L}\d]+/gu, (w, i) => (i && MINUSC.has(w) ? w : w[0].toUpperCase() + w.slice(1)))
  : s.replace(/ (De|Da|Do|Das|Dos|E) /g, m => m.toLowerCase());  // "Comercio De Alimentos" vira "Comercio de Alimentos"

function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = hash(seed); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function dist([x1, y1], [x2, y2]) {
  const R = 6371000, r = Math.PI / 180, dy = (y2 - y1) * r, dx = (x2 - x1) * r;
  const a = Math.sin(dy / 2) ** 2 + Math.cos(y1 * r) * Math.cos(y2 * r) * Math.sin(dx / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
function rumo([x1, y1], [x2, y2]) {
  const r = Math.PI / 180, y = Math.sin((x2 - x1) * r) * Math.cos(y2 * r);
  const x = Math.cos(y1 * r) * Math.sin(y2 * r) - Math.sin(y1 * r) * Math.cos(y2 * r) * Math.cos((x2 - x1) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}
function desloca([x, y], m, graus) {
  const r = Math.PI / 180;
  return [x + m * Math.sin(graus * r) / (111320 * Math.cos(y * r)), y + m * Math.cos(graus * r) / 110540];
}
function circulo(c, m, n = 64) {
  const pts = Array.from({ length: n + 1 }, (_, i) => desloca(c, m, i * 360 / n));
  return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [pts] } };
}
const arred = v => Math.max(0.49, Math.floor(v) + (v % 1 < 0.5 ? 0.49 : 0.99));

// localStorage pode faltar (aba anônima de alguns navegadores): o protótipo segue sem salvar
function le(chave, padrao) { try { const v = localStorage.getItem(chave); return v === null ? padrao : JSON.parse(v); } catch (_) { return padrao; } }
function guarda(chave, valor) { try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (_) { /* sem armazenamento */ } }

// ---------- estado ----------
const salvo = le('cacapreco', {});
const estado = {
  pos: CENTRO, gpsReal: false, xp: salvo.xp || 0, cupons: salvo.cupons || 0,
  capturados: new Set(salvo.capturados || []), caca: null, ajustes: {}, andando: null, rumo: undefined,
};
const salva = () => guarda('cacapreco', { xp: estado.xp, cupons: estado.cupons, capturados: [...estado.capturados] });

let LOCAIS = [];          // lojas + postos, cada um com .p = [lon, lat]
const MEDIA = {};         // preço médio da cidade por produto

const cachePrecos = new Map();  // a simulação é determinística por loja: calcula uma vez só
function precos(loc) {
  if (estado.ajustes[loc.id]) return estado.ajustes[loc.id];
  let ps = cachePrecos.get(loc.id);
  if (ps) return ps;
  if (loc.c === 'posto') {
    ps = Object.entries(loc.precos || {}).filter(([k]) => PROD[k]).map(([k, v]) => ({ id: k, v: v.v, quando: v.data, real: true }));
  } else {
    const r = rng(loc.id + loc.n);
    const fator = 0.9 + r() * 0.2;  // loja mais cara ou mais barata no geral
    ps = PRODUTOS.filter(p => !p.real && p.cats.includes(loc.c) && r() < (p.cats[0] === loc.c ? 0.85 : 0.5))
      .map(p => ({ id: p.id, v: arred(p.base * fator * (0.88 + r() * 0.24)), dias: Math.floor(r() * 9) }));
  }
  cachePrecos.set(loc.id, ps);
  return ps;
}
const precoDe = (loc, id) => (precos(loc).find(x => x.id === id) || {}).v;
const temOferta = loc => !!estado.ajustes[loc.id]?.some(x => x.oferta);

// ---------- mapa ----------
const mapa = new maplibregl.Map({
  container: 'mapa', style: {
    version: 8,
    sources: {
      sat: { type: 'raster', tileSize: 256, maxzoom: 19,
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        attribution: 'Imagem © Esri, Maxar, Earthstar Geographics' },
      ruas: { type: 'raster', tileSize: 256, maxzoom: 19,
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}'] },
      nomes: { type: 'raster', tileSize: 256, maxzoom: 19,
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'] },
    },
    layers: [
      { id: 'sat', type: 'raster', source: 'sat' },
      { id: 'ruas', type: 'raster', source: 'ruas', paint: { 'raster-opacity': 0.75 } },
      { id: 'nomes', type: 'raster', source: 'nomes' },
    ],
  },
  center: CENTRO, zoom: 17, pitch: 62, bearing: -20, maxPitch: 75, attributionControl: { compact: true },
});

// Sem ouvinte, o MapLibre escreve no console cada tile que falhou. Tile de prédio ausente (404) é área sem prédio,
// e um tile de imagem que falha não para o app: o mapa segue com o que carregou.
let avisouRede = false;
mapa.on('error', () => {
  if (!avisouRede && !navigator.onLine) { avisouRede = true; toast('Sem conexão', 'o mapa mostra o que já foi carregado'); }
});

async function carrega() {
  const resp = await Promise.all(['data/lojas.json', 'data/postos.json', 'data/limite.geojson'].map(async u => {
    const r = await fetch(u);
    if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`);
    return r.json();
  }));
  const [lojas, postos, limite] = resp;
  LOCAIS = [...lojas, ...postos.map(p => ({ ...p, n: bonito(p.n), bandeira: bonito(p.bandeira) || p.bandeira, c: 'posto',
    a: `${bonito(p.rua)}, ${p.num} · ${bonito(p.bairro)}` }))]
    .map(l => ({ ...l, n: bonito(l.n), a: bonito(l.a), p: [l.x, l.y] }));
  for (const prod of PRODUTOS) {
    const vs = LOCAIS.map(l => precoDe(l, prod.id)).filter(Boolean);
    MEDIA[prod.id] = vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null;
  }
  return limite;
}

function erroCarga() {
  $('splashMsg').innerHTML = 'Não deu para carregar os dados de Limeira.<br>Confira a conexão e tente de novo.';
  if (!$('tentaDeNovo')) $('splash').insertAdjacentHTML('beforeend', '<button class="btn laranja" id="tentaDeNovo">Tentar de novo</button>');
  $('tentaDeNovo').onclick = () => location.reload();
}

const dados = carrega();  // baixa em paralelo com o estilo
dados.catch(erroCarga);
const pronto = Promise.all([dados, new Promise(r => mapa.once('load', r))]);
// Primeira visita: as boas-vindas abrem na hora, por cima da abertura, e a pessoa lê enquanto o mapa carrega.
const primeiraVez = !document.documentElement.classList.contains('voltou');  // marcado no <head>, antes da pintura
let jaPronto = false, escolhaBv = null;
// diálogo aberto (boas-vindas, cupom): o resto da tela sai do teclado e do leitor de tela
function travaFundo(sim) {
  for (const s of ['.faixa', '.hud', '#gps', '#busca', '#navbar', '.dock', '#mapa', '#folha']) document.querySelector(s).inert = sim;
  if (!sim) $('folha').inert = !$('folha').classList.contains('on');
}
if (primeiraVez) { travaFundo(true); requestAnimationFrame(() => $('bvTitulo').focus({ preventScroll: true })); }
else $('boasvindas').classList.remove('on');
function tiraSplash() {
  if (jaPronto) return;
  jaPronto = true;
  $('splash').classList.add('sai');
  setTimeout(() => $('splash').remove(), 500);
  if (!primeiraVez) { retomaGps(); executaAtalho(); } else if (escolhaBv !== null) aplicaEscolha();
}
pronto.then(tiraSplash).catch(() => { /* a mensagem de erro já está na abertura */ });
setTimeout(() => dados.then(tiraSplash, () => {}), 9000);  // rede lenta: abre sem esperar todas as imagens

mapa.once('style.load', async () => {
  let limite;
  try { limite = await dados; } catch (_) { return; }
  mapa.addSource('limite', { type: 'geojson', data: limite });
  mapa.addLayer({ id: 'limite', type: 'line', source: 'limite', paint: { 'line-color': '#FFBA5C', 'line-width': 3, 'line-dasharray': [2, 1.5] } });
  mapa.addSource('rota', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  mapa.addLayer({ id: 'rota-borda', type: 'line', source: 'rota', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#1A4FA3', 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 8, 18, 22] } });
  mapa.addLayer({ id: 'rota', type: 'line', source: 'rota', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#2F7BF6', 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 5, 18, 15] } });
  mapa.addSource('radar', { type: 'geojson', data: circulo(estado.pos, RADAR) });
  mapa.addSource('pulso', { type: 'geojson', data: circulo(estado.pos, 10) });
  mapa.addLayer({ id: 'radar', type: 'fill', source: 'radar', paint: { 'fill-color': '#FF961E', 'fill-opacity': 0.18 } });
  mapa.addLayer({ id: 'radar-borda', type: 'line', source: 'radar', paint: { 'line-color': '#FFBA5C', 'line-width': 3, 'line-opacity': 0.95 } });
  mapa.addLayer({ id: 'pulso', type: 'line', source: 'pulso', paint: { 'line-color': '#FBF6EA', 'line-width': 3, 'line-opacity': MOVIMENTO ? 0.7 : 0 } });
  mapa.addSource('locais', {
    type: 'geojson', data: {
      type: 'FeatureCollection', features: LOCAIS.map(l => ({ type: 'Feature', geometry: { type: 'Point', coordinates: l.p }, properties: {} })),
    },
  });
  mapa.addLayer({ id: 'locais', type: 'circle', source: 'locais', paint: {
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 2.2, 15, 4, 17, 5.5], 'circle-color': '#FBF6EA',
    'circle-stroke-color': '#143C2D', 'circle-stroke-width': 1.5, 'circle-opacity': 0.95,
  } });
  criaJogador();
  atualizaHud();
  montaChips();
  atualizaProximos();
  if (MOVIMENTO) requestAnimationFrame(animaRadar);
  if (le('modoMapa', 'sat') !== 'sat') setModo(le('modoMapa', 'sat'));  // a base 3D só baixa quando alguém pede o 3D
  // créditos do mapa recolhidos no ⓘ, para não cobrir os botões
  const recolhe = () => document.querySelector('.maplibregl-ctrl-attrib.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show');
  for (const ms of [2500, 6000]) setTimeout(recolhe, ms);
});

// ---------- vista 3D: base vetorial OpenFreeMap com prédios extrudados ----------
const RASTER = ['sat', 'ruas', 'nomes'];
let VETOR = [];
async function carregaVetorial() {
  const r = await fetch('https://tiles.openfreemap.org/styles/liberty');
  if (!r.ok) throw new Error(`estilo vetorial: HTTP ${r.status}`);
  const st = await r.json();
  mapa.setGlyphs(st.glyphs);
  mapa.setSprite(st.sprite);
  if (!mapa.getSource('openmaptiles')) mapa.addSource('openmaptiles', st.sources.openmaptiles);  // o relevo mundial (ne2_shaded) não serve na escala da cidade
  for (const l of st.layers) {
    if (/poi|housenumber/.test(l.id) || l.source === 'ne2_shaded' || /^building/.test(l.id)) continue;  // pinos no lugar de POI; prédios vêm do Google
    if (!mapa.getLayer('v-' + l.id)) mapa.addLayer({ ...l, id: 'v-' + l.id, layout: { ...(l.layout || {}), visibility: 'none' } }, 'limite');
    VETOR.push({ id: 'v-' + l.id, type: l.type, orig: l.id });
  }
  // prédios de Limeira: Google Open Buildings (+ Microsoft e OSM) com altura do Google 2.5D, tiles estáticos do próprio site
  if (!mapa.getSource('predios')) mapa.addSource('predios', { type: 'vector', tiles: [location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '') + 'tiles/predios/{z}/{x}/{y}.pbf'],
    minzoom: 13, maxzoom: 15, attribution: 'Prédios: Google Open Buildings' });
  if (!mapa.getLayer('v-predios')) mapa.addLayer({ id: 'v-predios', source: 'predios', 'source-layer': 'predios', type: 'fill-extrusion', minzoom: 13,
    layout: { visibility: 'none' }, paint: {
      'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.92,
      'fill-extrusion-color': ['interpolate', ['linear'], ['get', 'h'], 3, '#dfe3e8', 12, '#c9d1db', 30, '#aebbd0', 60, '#93a6c4'],
    } }, 'limite');
  VETOR.push({ id: 'v-predios', type: 'custom', orig: 'predios' });
  // tema de navegação: cinza claro, ruas brancas, prédios em volume
  const cor = (id, prop, v) => { try { mapa.setPaintProperty(id, prop, v); } catch (_) { /* camada sem a propriedade */ } };
  for (const { id, type, orig } of VETOR) {
    if (type === 'background') cor(id, 'background-color', '#eceff1');
    else if (type === 'fill' && /water/.test(orig)) cor(id, 'fill-color', '#a8d8f0');
    else if (type === 'fill' && /park|wood|grass|landcover/.test(orig)) cor(id, 'fill-color', '#cfe8c4');
    else if (type === 'fill' && /landuse|residential/.test(orig)) cor(id, 'fill-color', '#e6e9ec');
    else if (type === 'line' && /casing|outline/.test(orig) && /road|highway|bridge|tunnel/.test(orig)) cor(id, 'line-color', '#c4cad3');
    else if (type === 'line' && /road|highway|bridge|tunnel/.test(orig)) cor(id, 'line-color', '#ffffff');
  }
}

// três vistas: satélite plano, 3D sobre mapa (navegação) e 3D sobre satélite
const MODOS = {
  sat: { nome: 'Satélite', prox: '3d' },
  '3d': { nome: '3D sobre mapa', prox: '3dsat' },
  '3dsat': { nome: '3D sobre satélite', prox: 'sat' },
};
let modo = 'sat';
const em3d = () => modo !== 'sat';
let vetorial = null;  // promessa da base 3D (OpenFreeMap + prédios), baixada na primeira vez que o 3D é pedido
async function setModo(m, avisa) {
  if (!mapa.getLayer('radar')) return;  // estilo ainda carregando
  if (m !== 'sat' && !VETOR.length) {
    if (avisa) toast('Carregando a vista 3D…', 'prédios de Limeira');
    vetorial ??= carregaVetorial().catch(() => { VETOR = []; vetorial = null; });
    await vetorial;
  }
  modo = VETOR.length && MODOS[m] ? m : 'sat';
  guarda('modoMapa', modo);
  const satVis = modo !== '3d';
  for (const id of RASTER) mapa.setLayoutProperty(id, 'visibility', satVis ? 'visible' : 'none');
  for (const { id } of VETOR) mapa.setLayoutProperty(id, 'visibility', modo === '3d' || (modo === '3dsat' && id === 'v-predios') ? 'visible' : 'none');
  if (VETOR.length) {
    // sobre a foto, prédios num tom areia para a imagem aparecer entre eles
    mapa.setPaintProperty('v-predios', 'fill-extrusion-opacity', modo === '3dsat' ? 0.9 : 0.92);
    mapa.setPaintProperty('v-predios', 'fill-extrusion-color', modo === '3dsat'
      ? ['interpolate', ['linear'], ['get', 'h'], 3, '#efe6d8', 12, '#e3d6c2', 30, '#d2c3ac', 60, '#bfae95']
      : ['interpolate', ['linear'], ['get', 'h'], 3, '#dfe3e8', 12, '#c9d1db', 30, '#aebbd0', 60, '#93a6c4']);
  }
  mapa.setPaintProperty('radar', 'fill-opacity', modo === '3d' ? 0.07 : modo === '3dsat' ? 0.12 : 0.18);  // no 3D o radar não pode tingir o mapa
  $('btnModo').setAttribute('aria-label', `Vista: ${MODOS[modo].nome}. Trocar para ${MODOS[MODOS[modo].prox].nome}`);
  if (avisa) toast(MODOS[modo].nome, VETOR.length ? 'toque de novo para trocar a vista' : 'vista 3D indisponível agora');
  const pad = { top: em3d() ? Math.round(innerHeight * 0.35) : 0, bottom: 0, left: 0, right: 0 };
  if (em3d()) mapa.easeTo({ pitch: 70, zoom: 18, bearing: estado.rumo ?? mapa.getBearing(), padding: pad, duration: 900 });
  else mapa.easeTo({ pitch: 62, zoom: 17, padding: pad, duration: 900 });
}

// ---------- jogador ----------
let jogador;
function criaJogador() {
  const el = document.createElement('div');  // o MapLibre controla transform/position do elemento externo
  el.innerHTML = '<div class="jogador"><div class="cone"></div><div class="corpo"></div></div>';
  el.style.zIndex = 5;
  jogador = new maplibregl.Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'viewport' }).setLngLat(estado.pos).addTo(mapa);
}

function moveJogador(p, rumoGraus) {
  estado.pos = p;
  jogador?.setLngLat(p);
  if (rumoGraus !== undefined) { jogador?.setRotation(rumoGraus); estado.rumo = rumoGraus; }
  mapa.getSource('radar')?.setData(circulo(p, RADAR));
  // no 3D a câmera gira com o rumo (frente para cima), como navegação de carro; suave nas curvas
  if (em3d() && rumoGraus !== undefined && (!estado.caca || nav)) {
    const b = mapa.getBearing(), d = ((rumoGraus - b + 540) % 360) - 180;
    mapa.jumpTo({ center: p, bearing: b + d * (estado.andando ? 0.12 : 1) });
  } else if (!estado.caca || nav) mapa.jumpTo({ center: p });
  atualizaProximosLento();
  if (nav) atualizaNav();
}

// ---------- navegação: rota real pelas ruas (OSRM, perfil carro), linha azul e faixa de instrução ----------
const MANOBRA = { left: 'corner-up-left', 'sharp left': 'corner-up-left', 'slight left': 'arrow-up-left', right: 'corner-up-right',
  'sharp right': 'corner-up-right', 'slight right': 'arrow-up-right', straight: 'arrow-up', uturn: 'undo-2' };
const VERBO = { left: 'Vire à esquerda', 'sharp left': 'Vire à esquerda', 'slight left': 'Mantenha à esquerda', right: 'Vire à direita',
  'sharp right': 'Vire à direita', 'slight right': 'Mantenha à direita', straight: 'Siga em frente', uturn: 'Faça o retorno' };
let nav = null;

async function calculaRota(de, para) {
  try {
    const u = `https://router.project-osrm.org/route/v1/driving/${de[0]},${de[1]};${para[0]},${para[1]}?overview=full&geometries=geojson&steps=true`;
    const r = await fetch(u).then(x => x.json());
    if (r.code !== 'Ok') throw new Error(r.code);
    const rt = r.routes[0];
    let acc = 0;
    const passos = rt.legs[0].steps.map(st => { const o = { ini: acc, nome: st.name || 'via sem nome', tipo: st.maneuver.type, mod: st.maneuver.modifier }; acc += st.distance; return o; });
    return { coords: [de, ...rt.geometry.coordinates, para], passos, real: true };
  } catch (_) {  // ponytail: sem roteador, linha reta; o servidor público de demonstração do OSRM tem limite de uso
    return { coords: [de, para], passos: [{ ini: 0, nome: 'em linha reta', tipo: 'depart' }], real: false };
  }
}

let pedidoRota = 0;  // só a rota pedida por último vale (o OSRM pode responder fora de ordem)
async function navegaAte(loc) {
  fechaFolha();
  escondeCaca();  // o produto da caça continua escolhido: as etiquetas seguem no mapa durante a rota
  if (estado.andando) estado.andando.cancelado = true;
  const destino = desloca(loc.p, 15, rumo(loc.p, estado.pos)), meu = ++pedidoRota;
  const r = await calculaRota(estado.pos, destino);
  if (meu !== pedidoRota) return;
  const cum = [0];
  for (let i = 1; i < r.coords.length; i++) cum.push(cum[i - 1] + dist(r.coords[i - 1], r.coords[i]));
  nav = { ...r, cum, total: cum.at(-1), loc, i: 0 };
  mapa.getSource('rota').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: r.coords } });
  $('navbar').classList.add('on');
  document.body.classList.add('navegando');
  const k30 = cum.findIndex(c => c > 30), rb = rumo(r.coords[0], r.coords[k30 > 0 ? k30 : r.coords.length - 1]);  // direção dos primeiros 30 m
  jogador.setRotation(rb); estado.rumo = rb;
  if (em3d()) mapa.easeTo({ zoom: 18, pitch: 70, bearing: rb, duration: 700 });
  atualizaNav();
  if (!estado.gpsReal) percorre(nav);
}

function percorre(rt) {  // modo simulado: anda pela rota a VEL (acelerado), virando nas esquinas
  const t0 = performance.now();
  estado.andando = { cancelado: false };
  const passo = agora => {
    if (estado.andando?.cancelado || nav !== rt) return;
    const d = Math.min(rt.total, Math.max(0, (agora - t0) / 1000 * VEL * 0.6));  // o rAF pode vir com horário anterior a t0
    let i = rt.cum.findIndex(c => c > d); if (i < 1) i = rt.cum.length - 1;
    const a = rt.coords[i - 1], b = rt.coords[i], f = (d - rt.cum[i - 1]) / ((rt.cum[i] - rt.cum[i - 1]) || 1);
    moveJogador([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], rumo(a, b));
    if (d < rt.total) requestAnimationFrame(passo); else estado.andando = null;
  };
  requestAnimationFrame(passo);
}

function atualizaNav() {
  // progresso: ponto da rota mais próximo, procurando adiante do último
  let best = nav.i, bd = Infinity;
  for (let k = nav.i; k < Math.min(nav.coords.length, nav.i + 40); k++) { const dd = dist(estado.pos, nav.coords[k]); if (dd < bd) { bd = dd; best = k; } }
  nav.i = best;
  const feito = nav.cum[best], falta = nav.total - feito;
  if (falta < 20) {
    const loc = nav.loc; encerraNav();
    toast('Você chegou', loc.n); atualizaProximos(); setTimeout(() => abreLocal(loc), 700); return;
  }
  const prox = nav.passos.find(p => p.ini > feito + 5);
  const chegada = !prox || prox.tipo === 'arrive';
  const giro = prox && (prox.tipo === 'roundabout' || prox.tipo === 'rotary');
  const nomeIco = chegada ? 'flag' : giro ? 'rotate-cw' : MANOBRA[prox.mod] || 'arrow-up';
  const acao = chegada ? 'Chegada' : giro ? 'Na rotatória' : VERBO[prox.mod] || 'Siga';
  const html = `<div class="dist">${chegada ? metros(falta) : metros(prox.ini - feito)}</div>`
    + `<div class="rua">${esc(acao)}${chegada ? '' : `: ${esc(prox.nome)}`}</div>`;
  if (nav.html === html) return;  // atualizaNav roda a cada passo; o DOM só muda quando o texto muda
  nav.html = html;
  $('navIco').innerHTML = ico(nomeIco);
  $('navTxt').innerHTML = html;
  $('navSub').textContent = `${nav.loc.n} · faltam ${metros(falta)}${nav.real ? '' : ' (sem rota pelas ruas)'}`;
}

function encerraNav() {
  nav = null;
  if (estado.andando) estado.andando.cancelado = true;
  mapa.getSource('rota')?.setData({ type: 'FeatureCollection', features: [] });
  $('navbar').classList.remove('on');
  document.body.classList.remove('navegando');
}

function andaAte(alvo, aoChegar) {
  if (estado.gpsReal) return;
  const ini = estado.pos, total = dist(ini, alvo), r = rumo(ini, alvo), t0 = performance.now();
  const dur = Math.max(400, total / VEL * 1000);
  estado.andando = { cancelado: false };
  const passo = agora => {
    if (estado.andando?.cancelado) return;
    const f = Math.min(1, Math.max(0, (agora - t0) / dur));
    moveJogador([ini[0] + (alvo[0] - ini[0]) * f, ini[1] + (alvo[1] - ini[1]) * f], r);
    if (f < 1) requestAnimationFrame(passo); else { estado.andando = null; atualizaProximos(); aoChegar?.(); }
  };
  requestAnimationFrame(passo);
}

mapa.on('click', e => {
  if ($('folha').classList.contains('on')) { fechaFolha(); return; }  // toque no mapa primeiro fecha a folha
  $('dica').hidden = true;
  if (estado.gpsReal) return;  // com GPS real, o toque no mapa não move nem derruba a rota
  pedidoRota++;
  if (nav) encerraNav();
  if (estado.andando) estado.andando.cancelado = true;
  andaAte([e.lngLat.lng, e.lngLat.lat]);
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if ($('modal').classList.contains('on')) fechaModal();
    else if ($('folha').classList.contains('on')) fechaFolha();
    else if (!$('busca').hidden) fechaCaca();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const dir = { ArrowUp: 0, w: 0, ArrowRight: 90, d: 90, ArrowDown: 180, s: 180, ArrowLeft: 270, a: 270 }[e.key];
  const ocupado = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') || $('modal').classList.contains('on') || $('boasvindas').classList.contains('on') || $('folha').classList.contains('on');
  if (dir === undefined || estado.gpsReal || ocupado) return;
  e.preventDefault();
  $('dica').hidden = true;
  const g = (mapa.getBearing() + dir + 360) % 360;
  moveJogador(desloca(estado.pos, 12, g), g);
});

let t0radar = 0, ultPulso = 0;
function animaRadar(t) {  // pulso a ~20 quadros/s, parado com a aba oculta
  if (!t0radar) t0radar = t;
  if (t - ultPulso > 50 && !document.hidden) {
    ultPulso = t;
    const f = ((t - t0radar) % 2200) / 2200;
    mapa.getSource('pulso')?.setData(circulo(estado.pos, 10 + f * RADAR, 48));
    mapa.setPaintProperty('pulso', 'line-opacity', 0.75 * (1 - f));
  }
  requestAnimationFrame(animaRadar);
}

// ---------- pinos (comércios próximos ou ofertas da caça) ----------
const FORMA_PINO = '<svg class="forma" viewBox="0 0 36 44" aria-hidden="true"><path d="M18 42.5C16 39.5 2.5 29 2.5 17A15.5 15.5 0 0 1 33.5 17C33.5 29 20 39.5 18 42.5Z"/></svg>';
const marcadores = new Map();
let ultimo = 0;
function atualizaProximosLento() { const t = performance.now(); if (t - ultimo > 250) { ultimo = t; atualizaProximos(); } }

function atualizaProximos() {
  if (!LOCAIS.length || !jogador) return;
  const caca = estado.caca && ofertas(estado.caca);
  const alvo = caca ? new Map(caca.lista.slice(0, MAX_PINOS_CACA).map(o => [o.loc.id, o])) : null;
  const queremos = new Set();
  for (const l of LOCAIS) if (caca ? alvo.has(l.id) : dist(estado.pos, l.p) <= VISIVEL) queremos.add(l.id);
  for (const [id, m] of marcadores) if (!queremos.has(id)) { m.remove(); marcadores.delete(id); }
  for (const l of LOCAIS) {
    if (!queremos.has(l.id)) continue;
    let m = marcadores.get(l.id);
    if (!m) {
      const el = document.createElement('button');
      el.className = 'pino';
      el.addEventListener('click', ev => { ev.stopPropagation(); abreLocal(l); });
      m = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(l.p).addTo(mapa);
      marcadores.set(l.id, m);
    }
    const dl = dist(estado.pos, l.p), o = alvo?.get(l.id), melhor = !!o && o === caca.melhor, perto = dl <= RADAR;
    const ok = estado.capturados.has(l.id), of = temOferta(l);
    m._pri = melhor ? 1e6 : (o ? 5e5 - o.v * 100 : 0) + (of ? 3e5 : 0) + (perto ? 2e5 : 0) - dl;  // quem fica visível no aperto
    const chave = `${perto}|${ok}|${of}|${o ? o.v : ''}|${melhor}`;
    if (m._chave === chave) continue;  // só redesenha o pino que mudou
    const el = m.getElement(), novo = !m._chave;
    m._chave = chave;
    el.classList.toggle('perto', perto);
    el.classList.toggle('melhor', melhor);
    el.style.zIndex = melhor ? 3 : o ? 2 : 1;
    el.setAttribute('aria-label', `${l.n}, ${CATS[l.c].nome}${o ? `, ${brl(o.v)}${melhor ? ', o mais barato' : ''}` : ''}`);
    // a animação de entrada fica num filho: o transform do próprio elemento é do MapLibre
    el.innerHTML = `<span class="pino-in${novo ? ' aparece' : ''}">` + FORMA_PINO + ico(CATS[l.c].ico)
      + (ok ? `<span class="ok">${ico('check')}</span>` : '')
      + (of ? '<span class="of">oferta</span>' : '')
      + (o ? `<span class="etiqueta">${melhor ? ico('crown') : ''}${brl(o.v)}</span>` : '') + '</span>';
  }
  if (caca) mostraAlvo(caca);
  arruma();
}

// Pinos a menos de SEP px de um mais importante ficam ocultos (o ponto do mapa continua lá):
// tira a poluição do Centro e evita alvos de toque sobrepostos. ponytail: O(n²), n ≤ ~100 pinos na tela.
function arruma() {
  const sep = (estado.caca ? 64 : 40) ** 2, livres = [];
  const ordem = [...marcadores.values()].map(m => ({ m, p: mapa.project(m.getLngLat()) })).sort((a, b) => b.m._pri - a.m._pri);
  for (const { m, p } of ordem) {
    const livre = livres.every(q => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 > sep);
    m.getElement().classList.toggle('escondido', !livre);
    if (livre) livres.push(p);
  }
}
let ultArruma = 0;
mapa.on('move', () => { const t = performance.now(); if (t - ultArruma > 120) { ultArruma = t; arruma(); } });
mapa.on('moveend', arruma);

// ---------- caça ao preço ----------
function ofertas(id) {
  const lista = LOCAIS.map(loc => ({ loc, v: precoDe(loc, id), d: dist(estado.pos, loc.p) }))
    .filter(o => o.v && o.d <= CACA).sort((a, b) => a.v - b.v || a.d - b.d);
  return { id, lista, melhor: lista[0] };
}

function montaChips() {
  $('chips').innerHTML = PRODUTOS.map(p => `<button class="chip" data-id="${esc(p.id)}" aria-pressed="false">${p.real ? ico('fuel') : ''}${esc(p.nome)}</button>`).join('');
  $('chips').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    escolheProduto(estado.caca === b.dataset.id ? null : b.dataset.id);
  });
}

function escolheProduto(id) {
  estado.caca = id;
  for (const c of $('chips').children) c.setAttribute('aria-pressed', String(c.dataset.id === id));
  $('alvo').classList.toggle('on', !!id);
  // na caça, os pontos de fundo recuam para as etiquetas de preço aparecerem
  if (mapa.getLayer('locais')) {
    mapa.setPaintProperty('locais', 'circle-opacity', id ? 0.3 : 0.95);
    mapa.setPaintProperty('locais', 'circle-stroke-opacity', id ? 0.3 : 1);
  }
  if (id) enquadra(ofertas(id)); else mapa.easeTo({ zoom: 17, pitch: 62, duration: 800 });
  atualizaProximos();
}

// a caça mostra você e o mais barato na mesma tela, abaixo do cartão e acima da barra de baixo
function enquadra(c) {
  if (!c.melhor) { mapa.easeTo({ zoom: 14.2, pitch: 45, duration: 800 }); return; }
  const caixa = new maplibregl.LngLatBounds(estado.pos, estado.pos).extend(c.melhor.loc.p);
  const cam = mapa.cameraForBounds(caixa, { padding: { top: 250, bottom: 160, left: 60, right: 60 }, maxZoom: 16, bearing: mapa.getBearing() });
  if (cam) mapa.easeTo({ ...cam, pitch: 40, duration: 900 });
}

function abreCaca(id) {
  $('busca').hidden = false;
  $('btnCacar').setAttribute('aria-expanded', 'true');
  document.body.classList.add('cacando');
  if (id && Object.hasOwn(PROD, id)) escolheProduto(id);
  $('chips').querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
}
function escondeCaca() {
  $('busca').hidden = true;
  $('btnCacar').setAttribute('aria-expanded', 'false');
  document.body.classList.remove('cacando');
}
function fechaCaca() {
  escondeCaca();
  if (estado.caca) escolheProduto(null);
}

function mostraAlvo(c) {
  const p = PROD[c.id], m = c.melhor;
  if (!m) {
    $('alvo').classList.add('vazio');
    $('alvo').innerHTML = `<span>Nenhuma oferta de <b>${esc(p.nome)}</b> a até ${metros(CACA)} de você.</span>`;
    $('alvo').onclick = null;
    return;
  }
  $('alvo').classList.remove('vazio');
  const seta = (rumo(estado.pos, m.loc.p) - mapa.getBearing() + 360) % 360;
  const eco = MEDIA[c.id] ? MEDIA[c.id] - m.v : 0;
  $('alvo').innerHTML = `<span class="seta">${ico('seta').replace('class="i"', `class="i" style="transform:rotate(${seta.toFixed(0)}deg)"`)}</span>
    <span><small>Mais barato perto de você · ${metros(m.d)}</small><span class="preco">${brl(m.v)}${p.real ? '<small> /L</small>' : ''}</span>
    <span class="loja">${esc(m.loc.n)}</span>
    <small class="meta">${c.lista.length} lojas a até ${metros(CACA)} · média da cidade ${brl(MEDIA[c.id])}${eco > 0.005 ? ` · economia ${brl(eco)}` : ''} · ${p.real ? 'preço real ANP' : 'preço simulado'}</small></span>
    ${ico('chevron-right')}`;
  $('alvo').onclick = () => abreRanking(c);
}

function abreRanking(c) {
  const p = PROD[c.id];
  abreFolha(`<h2 id="folhaTitulo" tabindex="-1"><span class="cat-ico">${ico('target')}</span>${esc(p.nome)}</h2>
    <div class="sub">As ${Math.min(8, c.lista.length)} ofertas mais baratas a até ${metros(CACA)} de você · ${p.real ? 'preço real da ANP' : 'preços simulados'}</div>
    <ol class="ranking">${c.lista.slice(0, 8).map((o, i) => `<li><button data-i="${i}"><span class="pos">${i ? i + 1 : ico('crown')}</span>
      <span class="nome">${esc(o.loc.n)}<small>${esc(CATS[o.loc.c].nome)} · ${metros(o.d)}</small></span><span class="v">${brl(o.v)}</span></button></li>`).join('')}</ol>
    <div class="acoes"><button class="btn laranja" id="irMelhor">${ico('route')}Ir até o mais barato</button></div>`);
  $('folhaConteudo').querySelectorAll('button[data-i]').forEach(b => { b.onclick = () => abreLocal(c.lista[+b.dataset.i].loc); });
  $('irMelhor').onclick = () => navegaAte(c.melhor.loc);
}

// ---------- folhas (painéis de baixo) ----------
let focoAntes = null;
function abreFolha(html) {
  if (!$('folha').classList.contains('on')) focoAntes = document.activeElement;
  $('folhaConteudo').innerHTML = html;
  $('folha').scrollTop = 0;
  $('folha').inert = false;
  $('folha').classList.add('on');
  requestAnimationFrame(() => $('folhaTitulo')?.focus({ preventScroll: true }));
}
function fechaFolha() {
  if (!$('folha').classList.contains('on')) return;
  $('folha').classList.remove('on');
  $('folha').inert = true;
  if (focoAntes?.isConnected) focoAntes.focus({ preventScroll: true });
}
$('fechaFolha').onclick = fechaFolha;

// ---------- ficha do comércio ----------
function abreLocal(l) {
  const d = dist(estado.pos, l.p), ps = precos(l).slice()  // o produto caçado vem primeiro, o resto em ordem alfabética
    .sort((a, b) => (b.id === estado.caca) - (a.id === estado.caca) || PROD[a.id].nome.localeCompare(PROD[b.id].nome, 'pt-BR'));
  const real = l.c === 'posto' && l.bandeira !== undefined, perto = d <= RADAR, ja = estado.capturados.has(l.id);
  const linhas = ps.map(x => {
    const m = MEDIA[x.id], barato = m && x.v < m * 0.97;
    const quando = x.real ? `ANP, coleta de ${esc(dataBR(x.quando))}` : x.oferta ? 'oferta do lojista · agora' : x.agora ? 'confirmado agora por cupom' : quandoDias(x.dias || 0);
    return `<tr class="${barato ? 'barato' : ''}${estado.caca === x.id ? ' destaque' : ''}${x.oferta ? ' oferta' : ''}"><td>${esc(PROD[x.id].nome)}<small>${quando}${barato ? ' · <b>abaixo da média</b>' : ''}</small></td><td class="v">${brl(x.v)}${x.real ? '/L' : ''}</td></tr>`;
  }).join('');
  const selos = [
    real ? `<span class="selo real">${ico('badge-check')}preço real ANP</span>` : l.c === 'posto' ? '<span class="selo sim">fora da amostra da ANP</span>' : '<span class="selo sim">preços simulados</span>',
    l.f === 'rfb'
      ? (l.cnpj ? `<span class="selo real">CNPJ ativo ${esc(fmtCnpj(l.cnpj))}</span>` : `<span class="selo lgpd">${ico('shield-check')}MEI · dados pessoais protegidos</span>`)
      : real ? '<span class="selo real">endereço ANP + IBGE</span>' : '<span class="selo">local do Overture Maps</span>',
    ['cnefe_rua', 'cnefe_cep'].includes(l.geo) ? '<span class="selo">posição aproximada</span>' : '',
    temOferta(l) ? `<span class="selo sim">${ico('megaphone')}oferta publicada (demonstração)</span>` : '',
  ].join('');
  const acao = ja ? `<button class="btn" disabled>${ico('check')}Você já confirmou preços aqui</button>`
    : perto ? `<button class="btn laranja" id="captura">${ico('badge-check')}Confirmar preços aqui (+20 XP)</button>`
      : `<button class="btn" id="vai">${ico('route')}Rota até aqui · ${metros(d)}</button>`;
  abreFolha(`<h2 id="folhaTitulo" tabindex="-1"><span class="cat-ico">${ico(CATS[l.c].ico)}</span>${esc(l.n)}</h2>
    <div class="sub">${esc(CATS[l.c].nome)} · ${metros(d)} de você${l.a ? ` · ${esc(l.a)}` : ''}${l.bandeira ? ` · bandeira ${esc(l.bandeira)}` : ''}</div>
    <div class="selos">${selos}</div>
    ${linhas ? `<table class="precos">${linhas}</table>` : `<div class="vazio-msg">${ico('receipt')}Ainda sem preços aqui. Envie um cupom desta loja e ganhe pontos.</div>`}
    <div class="acoes">${acao}${l.c !== 'posto' ? `<button class="btn secundario peq" id="souDono">${ico('store')}Sou o dono desta loja</button>` : ''}</div>`);
  $('captura')?.addEventListener('click', () => { estado.capturados.add(l.id); ganhaXp(20, 'Preços confirmados!'); fechaFolha(); atualizaProximos(); });
  $('vai')?.addEventListener('click', () => navegaAte(l));
  $('souDono')?.addEventListener('click', () => abreLojista(l));
}

// ---------- painel do lojista (demonstração) ----------
function abreLojista(l) {
  const ps = precos(l).slice(0, 4);
  if (!ps.length) { toast('Loja sem produtos na cesta', 'escolha outra loja para a demonstração'); return; }
  abreFolha(`<h2 id="folhaTitulo" tabindex="-1"><span class="cat-ico">${ico('store')}</span>Painel do lojista</h2>
    <div class="sub">${esc(l.n)} · demonstração</div>
    <p>Publique ofertas: elas aparecem no mapa, com destaque, para quem caça preço perto da loja.</p>
    <form class="precos-lojista" id="formLojista" novalidate>${ps.map((x, i) => `<label for="pl${i}">${esc(PROD[x.id].nome)}<small>hoje ${brl(x.v)}</small>
      <span class="campo">R$<input id="pl${i}" data-id="${esc(x.id)}" inputmode="decimal" autocomplete="off" value="${arred(x.v * 0.92).toFixed(2).replace('.', ',')}" aria-label="Novo preço de ${esc(PROD[x.id].nome)}"></span></label>`).join('')}
      <div class="selos"><span class="selo sim">demonstração</span><span class="selo lgpd">${ico('shield-check')}no produto, acesso com CNPJ verificado</span></div>
      <div class="acoes"><button class="btn laranja" type="submit">${ico('megaphone')}Publicar ofertas</button></div></form>`);
  $('formLojista').onsubmit = e => {
    e.preventDefault();
    const novos = new Map();
    let erro = false;
    for (const inp of $('formLojista').querySelectorAll('input')) {
      const v = Number(inp.value.replace(/\s|R\$/g, '').replace(',', '.'));
      const valido = Number.isFinite(v) && v > 0 && v < 10000;
      inp.setAttribute('aria-invalid', String(!valido));
      if (!valido) erro = true; else novos.set(inp.dataset.id, Math.round(v * 100) / 100);
    }
    if (erro) { toast('Confira os preços', 'use valores como 12,90'); return; }
    const atual = precos(l), baixou = atual.filter(x => novos.has(x.id) && novos.get(x.id) < x.v);
    if (!baixou.length) { toast('Oferta é preço menor', 'baixe pelo menos um preço de hoje'); return; }
    const ids = new Set(baixou.map(x => x.id));
    estado.ajustes[l.id] = atual.map(x => ids.has(x.id) ? { ...x, v: novos.get(x.id), oferta: true, agora: true } : x);
    const n = baixou.length;
    fechaFolha();
    atualizaProximos();
    toast('Ofertas publicadas', `${n} ${n > 1 ? 'preços' : 'preço'} no mapa agora`);
    setTimeout(() => abreLocal(l), 900);
  };
}

// ---------- XP, perfil e prêmios ----------
function toast(titulo, sub, classe = '') {
  const t = $('toast');
  t.innerHTML = `${esc(titulo)}${sub ? `<small class="${classe}">${esc(sub)}</small>` : ''}`;
  t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400);
}
function ganhaXp(n, msg) {
  const antes = nivelDe(estado.xp);
  estado.xp += n; salva(); atualizaHud();
  navigator.vibrate?.(30);
  toast(nivelDe(estado.xp) > antes ? `Nível ${nivelDe(estado.xp)}!` : msg, `+${n} XP`, 'xp');
}
const nivelDe = xp => Math.floor(xp / 100) + 1;
function atualizaHud() {
  const nivel = nivelDe(estado.xp);
  $('nivel').textContent = nivel;
  $('nivelAnel').style.setProperty('--p', estado.xp % 100);
  $('xptxt').textContent = `${estado.xp} XP · nível ${nivel}`;
}

function abrePerfil() {
  const nivel = nivelDe(estado.xp);
  abreFolha(`<h2 id="folhaTitulo" tabindex="-1"><span class="cat-ico">${ico('trophy')}</span>Seu perfil</h2>
    <div class="sub">Nível ${nivel} · faltam ${100 - estado.xp % 100} XP para o nível ${nivel + 1}</div>
    <div class="estat"><div><b>${estado.xp}</b><span>pontos (XP)</span></div><div><b>${estado.capturados.size}</b><span>lojas confirmadas</span></div><div><b>${estado.cupons}</b><span>cupons enviados</span></div></div>
    <h3>Prêmios dos parceiros</h3>
    <ul class="premios">${PREMIOS.map(p => `<li class="${nivel >= p.nivel ? 'ok' : ''}"><span class="medalha">${ico(nivel >= p.nivel ? 'check' : 'gift')}</span>
      <span><b>Nível ${p.nivel} · ${esc(p.titulo)}</b><small>${esc(p.desc)}</small></span></li>`).join('')}</ul>
    <p class="sub">Exemplo para a demonstração: os prêmios dependem de acordo com os parceiros.</p>
    <p class="sub">Como ganhar pontos: cupom enviado +50 XP · preços confirmados numa loja +20 XP.</p>
    <div class="acoes"><button class="btn secundario peq" id="zerar">Recomeçar a demonstração</button></div>`);
  $('zerar').onclick = () => {
    Object.assign(estado, { xp: 0, cupons: 0, ajustes: {} });
    estado.capturados.clear();
    salva(); atualizaHud(); fechaFolha(); atualizaProximos();
    toast('Demonstração reiniciada', 'pontos e ofertas zerados');
  };
}

// ---------- cupom (simulação do fluxo NFC-e por QR code) ----------
function ean13(r) {
  const d = [7, 8, 9, ...Array.from({ length: 9 }, () => Math.floor(r() * 10))];
  const s = d.reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0);
  return d.join('') + ((10 - s % 10) % 10);
}
const CANTOS = '<svg class="cantos" viewBox="0 0 248 248" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"><path d="M18 62V30a12 12 0 0 1 12-12h32M186 18h32a12 12 0 0 1 12 12v32M230 186v32a12 12 0 0 1-12 12h-32M62 230H30a12 12 0 0 1-12-12v-32"/></svg>';

function abreModal(html) {
  focoAntesModal = document.activeElement;
  $('modal').innerHTML = html;
  $('modal').classList.add('on');
  travaFundo(true);
  requestAnimationFrame(() => $('modalTitulo')?.focus({ preventScroll: true }));
}
let focoAntesModal = null;
function fechaModal() {
  clearTimeout(abreCupom.t);
  $('modal').classList.remove('on');
  travaFundo(false);
  if (focoAntesModal?.isConnected) focoAntesModal.focus({ preventScroll: true });
}

function abreCupom() {
  fechaFolha();
  const loja = LOCAIS.filter(l => l.c === 'mercado').sort((a, b) => dist(estado.pos, a.p) - dist(estado.pos, b.p))[0];
  if (!loja) return;
  abreModal(`<h2 id="modalTitulo" tabindex="-1">Aponte para o QR code do cupom</h2>
    <p class="nota">A leitura acontece no seu celular. O CPF é descartado na leitura.</p>
    <div class="visor">${CANTOS}${ico('qr-code', 'qr')}</div>
    <button class="btn fantasma" id="cancela">Cancelar</button>`);
  $('cancela').onclick = fechaModal;
  abreCupom.t = setTimeout(() => {
    if (!$('modal').classList.contains('on')) return;
    const r = rng(loja.id + estado.xp), itens = precos(loja).filter(() => r() < 0.6).slice(0, 8)
      .map(x => ({ ...x, v: arred(x.v * (0.95 + r() * 0.08)), gtin: PROD[x.id].generico ? 'SEM GTIN' : ean13(r) }));
    const total = itens.reduce((a, x) => a + x.v, 0);
    $('modal').innerHTML = `<div class="ok-ico">${ico('check')}</div><h2 id="modalTitulo" tabindex="-1">Cupom lido</h2>
      <div class="cupom"><div class="cab"><b>${esc(loja.n.toUpperCase())}</b><br>CNPJ 00.000.000/0001-00 (exemplo)<br>NFC-e nº 000123 · série 1</div><div class="sep"></div>
      ${itens.map(x => `<div class="linha"><span>${esc(PROD[x.id].nome)}<br><span class="gtin">${x.gtin}</span></span><span>${brl(x.v)}</span></div>`).join('')}
      <div class="sep"></div><div class="linha"><b>TOTAL</b><b>${brl(total)}</b></div>
      <div class="linha riscado"><span>CONSUMIDOR CPF 123.456.789-00</span></div></div>
      <div class="selos"><span class="selo lgpd">${ico('shield-check')}CPF descartado</span><span class="selo sim">cupom de exemplo</span></div>
      <p class="exp">Vão para o mapa: produto, código de barras, preço, data e CNPJ da loja. Hortifrúti e açougue, sem código de barras, entram como produto genérico.</p>
      <button class="btn laranja" id="envia">${ico('check')}Enviar ${itens.length} preços (+50 XP)</button>`;
    $('modalTitulo').focus({ preventScroll: true });
    $('envia').onclick = () => {
      const novos = new Map(itens.map(x => [x.id, x]));
      estado.ajustes[loja.id] = precos(loja).map(x => novos.has(x.id) ? { ...x, v: novos.get(x.id).v, agora: true } : x);
      estado.cupons += 1;
      fechaModal();
      ganhaXp(50, `${itens.length} preços atualizados`);
      atualizaProximos();
      setTimeout(() => abreLocal(loja), 900);
    };
  }, 1800);
}

// ---------- fontes ----------
function abreFontes() {
  const n = c => LOCAIS.filter(l => l.c === c).length.toLocaleString('pt-BR');
  const rfb = LOCAIS.filter(l => l.f === 'rfb').length, ov = LOCAIS.filter(l => l.f === 'overture').length;
  const anp = LOCAIS.filter(l => l.c === 'posto' && l.bandeira !== undefined).length;
  const real = `<span class="selo real">real</span>`, sim = `<span class="selo sim">simulado</span>`;
  abreFolha(`<h2 id="folhaTitulo" tabindex="-1"><span class="cat-ico">${ico('info')}</span>De onde vêm os dados</h2>
    <div class="sub">Bases oficiais e abertas, com a fonte e a data de cada uma.</div>
    <ul class="fontes">
    <li>${real}<span><b>Comércios</b>: ${rfb.toLocaleString('pt-BR')} empresas ativas na Receita Federal (dados abertos do CNPJ, 2026-11), localizadas pelo endereço no CNEFE 2022 do IBGE, mais ${ov} locais só do Overture Maps (2026-11-18). São ${n('mercado')} mercados, ${n('padaria')} padarias, ${n('farmacia')} farmácias, ${n('pet')} pet shops, ${n('acougue')} açougues e ${n('hortifruti')} hortifrútis. MEI sem nome fantasia aparece só pela categoria e pela rua, sem nome, CNPJ nem número (LGPD).</span></li>
    <li>${real}<span><b>Combustível</b>: ANP, levantamento semanal de preços de 2026-11. ${anp} postos de Limeira com preço, endereço localizado pelo CNEFE 2022. Os demais postos da Receita aparecem sem preço.</span></li>
    <li>${real}<span><b>Limite municipal</b>: IBGE, malha municipal (código 3526902).</span></li>
    <li>${real}<span><b>Mapa</b>: imagem de satélite Esri World Imagery, com ruas e nomes da Esri (uso de demonstração; em produção, licença ou base aberta). Vista 3D com OpenFreeMap e OpenStreetMap.</span></li>
    <li>${real}<span><b>Prédios 3D</b>: 133 mil construções do Google Open Buildings (com Microsoft e OpenStreetMap, via Overture Maps) e altura do Google Open Buildings 2.5D (2023).</span></li>
    <li>${real}<span><b>Rotas</b>: OSRM sobre o OpenStreetMap (servidor público de demonstração).</span></li>
    <li>${sim}<span><b>Preços de mercado, farmácia e pet</b>: gerados para a demonstração. No produto, vêm dos cupons escaneados pelos usuários (QR code da NFC-e) e das notas cedidas pelos lojistas parceiros. Cupom, ofertas do lojista e prêmios também são de demonstração.</span></li>
    <li><span class="selo">GPS</span><span><b>Sua posição</b> fica no seu aparelho. Só quando você pede uma rota, o ponto de partida vai ao serviço público de rotas (OSRM). Fora de Limeira, o app faz um passeio simulado a partir do Centro.</span></li>
    </ul>`);
}

// ---------- GPS e boas-vindas ----------
let vigia = null, avisouFora = false;
function chipGps(texto, desligado) {
  $('gpsTxt').innerHTML = texto;
  $('gps').classList.toggle('desligado', !!desligado);
}
function modoSimulado(motivo) {
  estado.gpsReal = false;
  chipGps(motivo || 'Passeio simulado · <u>ativar GPS</u>', true);
  $('dica').textContent = matchMedia('(pointer: fine)').matches ? 'Clique no mapa ou use as setas para andar' : 'Toque no mapa para andar';
  $('dica').hidden = false;
}
function iniciaGps() {
  if (!navigator.geolocation) { modoSimulado('Sem GPS neste aparelho · passeio simulado'); return; }
  if (vigia !== null) return;
  chipGps('Buscando GPS…', true);
  vigia = navigator.geolocation.watchPosition(g => {
    const p = [g.coords.longitude, g.coords.latitude], longe = dist(p, CENTRO);
    if (longe > 15000) {
      if (!avisouFora) toast(`Você está a ${metros(longe)} de Limeira`, 'passeio simulado no Centro');
      avisouFora = true;
      modoSimulado('Fora de Limeira · passeio simulado');
      return;
    }
    if (estado.andando) estado.andando.cancelado = true;
    if (!estado.gpsReal) toast('GPS ativo', `precisão de ${Math.round(g.coords.accuracy)} m`);
    estado.gpsReal = true;
    $('dica').hidden = true;
    chipGps(`GPS ±${Math.round(g.coords.accuracy)} m`, false);
    moveJogador(p, Number.isFinite(g.coords.heading) ? g.coords.heading : undefined);
  }, e => {
    if (e.code !== 1 && estado.gpsReal) return;  // sinal fraco por um instante: segue com a última posição
    navigator.geolocation.clearWatch(vigia); vigia = null;
    toast('GPS indisponível', e.code === 1 ? 'permissão negada · passeio simulado' : 'passeio simulado');
    modoSimulado();
  }, { enableHighAccuracy: true, maximumAge: 2000 });
}
async function retomaGps() {
  try {
    const p = await navigator.permissions?.query({ name: 'geolocation' });
    if (p?.state === 'granted') { iniciaGps(); return; }
  } catch (_) { /* navegador sem a API de permissões */ }
  modoSimulado();
}
function fechaBoasVindas(comGps) {  // antes do mapa pronto, a abertura ("Carregando…") fica à vista até ele chegar
  guarda('cp-bv', true);
  escolhaBv = comGps;
  $('boasvindas').classList.remove('on');
  travaFundo(false);
  if (jaPronto) aplicaEscolha();
}
function aplicaEscolha() {
  if (escolhaBv) iniciaGps(); else modoSimulado();
  executaAtalho();
}
$('bvGps').onclick = () => fechaBoasVindas(true);
$('bvSimula').onclick = () => fechaBoasVindas(false);
$('gps').onclick = () => {
  if (estado.gpsReal) { $('btnCentro').click(); return; }
  if (avisouFora) { toast('Você está fora de Limeira', 'o protótipo cobre só o município'); return; }
  iniciaGps();
};

// atalhos do app instalado: ?acao=cacar[&produto=GASOLINA] ou ?acao=cupom
function executaAtalho() {
  const q = new URLSearchParams(location.search);
  if (q.get('acao') === 'cacar') abreCaca(q.get('produto') || undefined);
  else if (q.get('acao') === 'cupom') abreCupom();
}

// ---------- botões ----------
$('btnCacar').onclick = () => ($('busca').hidden ? abreCaca() : fechaCaca());
$('btnCupom').onclick = abreCupom;
$('btnFontes').onclick = abreFontes;
$('btnPerfil').onclick = abrePerfil;
$('btnCentro').onclick = () => mapa.easeTo(em3d() ? { center: estado.pos, zoom: 18, pitch: 70, bearing: estado.rumo ?? 0, duration: 600 } : { center: estado.pos, zoom: 17, pitch: 62, duration: 600 });
$('btnModo').onclick = () => setModo(MODOS[modo].prox, true);
$('navFecha').onclick = encerraNav;
mapa.on('rotate', () => estado.caca && atualizaProximosLento());

if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* sem cache offline, o app funciona igual */ });
}

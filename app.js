'use strict';
// Caça Preço Limeira: protótipo de PWA. Comércios (Overture Maps) e postos (ANP) reais;
// preços de mercado, farmácia e pet SIMULADOS de forma determinística por loja.

const CENTRO = [-47.4017, -22.5646];          // Centro de Limeira (praça Toledo Barros, aprox.)
const RADAR = 150;                              // metros: alcance para confirmar preço
const VISIVEL = 450;                            // metros: orbes desenhados ao redor do jogador
const CACA = 3000;                              // metros: raio da caça ao preço
const VEL = 45;                                 // m/s ao andar no modo simulado (acelerado)

const CATS = {
  mercado:    { ico: '🛒', cor: '#2f9e5b', nome: 'Mercado' },
  padaria:    { ico: '🥖', cor: '#c2410c', nome: 'Padaria' },
  acougue:    { ico: '🥩', cor: '#d9534f', nome: 'Açougue' },
  hortifruti: { ico: '🍊', cor: '#ff961e', nome: 'Hortifrúti' },
  farmacia:   { ico: '💊', cor: '#3b82f6', nome: 'Farmácia' },
  pet:        { ico: '🐾', cor: '#a16207', nome: 'Pet shop' },
  posto:      { ico: '⛽', cor: '#7c3aed', nome: 'Posto (preço ANP)' },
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

// ---------- utilidades ----------
const $ = id => document.getElementById(id);
const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const metros = d => d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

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

// ---------- estado ----------
const salvo = JSON.parse(localStorage.getItem('cacapreco') || '{}');
const estado = {
  pos: CENTRO, gpsReal: false, xp: salvo.xp || 0, capturados: new Set(salvo.capturados || []),
  caca: null, ajustes: {}, andando: null,
};
const salva = () => localStorage.setItem('cacapreco', JSON.stringify({ xp: estado.xp, capturados: [...estado.capturados] }));

let LOCAIS = [];          // lojas + postos, cada um com .p = [lon, lat]
const MEDIA = {};         // preço médio da cidade por produto

function precos(loc) {
  if (loc.c === 'posto') {
    return Object.entries(loc.precos).filter(([k]) => PROD[k])
      .map(([k, v]) => ({ id: k, v: v.v, quando: v.data, real: true }));
  }
  if (estado.ajustes[loc.id]) return estado.ajustes[loc.id];
  const r = rng(loc.id + loc.n);
  const fator = 0.9 + r() * 0.2;  // loja mais cara ou mais barata no geral
  return PRODUTOS.filter(p => !p.real && p.cats.includes(loc.c) && r() < (p.cats[0] === loc.c ? 0.85 : 0.5))
    .map(p => ({ id: p.id, v: arred(p.base * fator * (0.88 + r() * 0.24)), dias: Math.floor(r() * 9) }));
}
const precoDe = (loc, id) => (precos(loc).find(x => x.id === id) || {}).v;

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

async function carrega() {
  const [lojas, postos, limite] = await Promise.all(
    ['data/lojas.json', 'data/postos.json', 'data/limite.geojson'].map(u => fetch(u).then(r => r.json())));
  LOCAIS = [...lojas, ...postos.map(p => ({ ...p, c: 'posto', a: `${p.rua}, ${p.num} · ${p.bairro}` }))]
    .map(l => ({ ...l, p: [l.x, l.y] }));
  for (const prod of PRODUTOS) {
    const vs = LOCAIS.map(l => precoDe(l, prod.id)).filter(Boolean);
    MEDIA[prod.id] = vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null;
  }
  return limite;
}

const dados = carrega();  // baixa em paralelo com o estilo
mapa.once('style.load', async () => {
  const limite = await dados;
  mapa.addSource('limite', { type: 'geojson', data: limite });
  mapa.addLayer({ id: 'limite', type: 'line', source: 'limite', paint: { 'line-color': '#ffd27a', 'line-width': 3, 'line-dasharray': [2, 1.5] } });
  mapa.addSource('rota', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  mapa.addLayer({ id: 'rota-borda', type: 'line', source: 'rota', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#1a4fa3', 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 8, 18, 22] } });
  mapa.addLayer({ id: 'rota', type: 'line', source: 'rota', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#3d8bff', 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 5, 18, 15] } });
  mapa.addSource('radar', { type: 'geojson', data: circulo(estado.pos, RADAR) });
  mapa.addSource('pulso', { type: 'geojson', data: circulo(estado.pos, 10) });
  mapa.addLayer({ id: 'radar', type: 'fill', source: 'radar', paint: { 'fill-color': '#ff961e', 'fill-opacity': 0.22 } });
  mapa.addLayer({ id: 'radar-borda', type: 'line', source: 'radar', paint: { 'line-color': '#ffb347', 'line-width': 3, 'line-opacity': 0.95 } });
  mapa.addLayer({ id: 'pulso', type: 'line', source: 'pulso', paint: { 'line-color': '#ffffff', 'line-width': 3, 'line-opacity': 0.7 } });
  mapa.addSource('locais', {
    type: 'geojson', data: {
      type: 'FeatureCollection', features: LOCAIS.map(l => ({
        type: 'Feature', geometry: { type: 'Point', coordinates: l.p }, properties: { cor: CATS[l.c].cor },
      })),
    },
  });
  mapa.addLayer({ id: 'locais', type: 'circle', source: 'locais', paint: {
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 2.5, 16, 6], 'circle-color': ['get', 'cor'],
    'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5, 'circle-opacity': 0.9,
  } });
  criaJogador();
  atualizaHud();
  montaChips();
  atualizaProximos();
  requestAnimationFrame(animaRadar);
  iniciaGps();
  carregaVetorial().then(() => setModo(localStorage.getItem('modoMapa') || 'sat'));
  // créditos recolhidos no ⓘ do mapa, para não cobrir os botões
  // (o radar anima sem parar, então o mapa nunca fica 'idle': recolhe por tempo, depois que todas as fontes entraram)
  const recolhe = () => document.querySelector('.maplibregl-ctrl-attrib.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show');
  for (const ms of [2500, 6000]) setTimeout(recolhe, ms);
});

// ---------- modo 3D (estilo navegação): base vetorial OpenFreeMap com prédios extrudados ----------
const RASTER = ['sat', 'ruas', 'nomes'];
let VETOR = [];
async function carregaVetorial() {
  const st = await fetch('https://tiles.openfreemap.org/styles/liberty').then(r => r.json());
  mapa.setGlyphs(st.glyphs);
  mapa.setSprite(st.sprite);
  mapa.addSource('openmaptiles', st.sources.openmaptiles);  // o relevo mundial (ne2_shaded) não serve na escala da cidade
  for (const l of st.layers) {
    if (/poi|housenumber/.test(l.id) || l.source === 'ne2_shaded' || /^building/.test(l.id)) continue;  // orbes no lugar de POI; prédios vêm do Google
    mapa.addLayer({ ...l, id: 'v-' + l.id, layout: { ...(l.layout || {}), visibility: 'none' } }, 'limite');
    VETOR.push({ id: 'v-' + l.id, type: l.type, orig: l.id });
  }
  // prédios de Limeira: Google Open Buildings (+ Microsoft e OSM) com altura do Google 2.5D, tiles estáticos do próprio site
  mapa.addSource('predios', { type: 'vector', tiles: [location.href.replace(/[^/]*$/, '') + 'tiles/predios/{z}/{x}/{y}.pbf'],
    minzoom: 13, maxzoom: 15, attribution: 'Prédios: Google Open Buildings' });
  mapa.addLayer({ id: 'v-predios', source: 'predios', 'source-layer': 'predios', type: 'fill-extrusion', minzoom: 13,
    layout: { visibility: 'none' }, paint: {
      'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.92,
      'fill-extrusion-color': ['interpolate', ['linear'], ['get', 'h'], 3, '#dfe3e8', 12, '#c9d1db', 30, '#aebbd0', 60, '#93a6c4'],
    } }, 'limite');
  VETOR.push({ id: 'v-predios', type: 'custom', orig: 'predios' });
  // tema de navegação: cinza claro, ruas brancas, prédios em volume
  const cor = (id, prop, v) => { try { mapa.setPaintProperty(id, prop, v); } catch (_) { /* camada sem a prop */ } };
  for (const { id, type, orig } of VETOR) {
    if (type === 'background') cor(id, 'background-color', '#eceff1');
    else if (type === 'fill' && /water/.test(orig)) cor(id, 'fill-color', '#a8d8f0');
    else if (type === 'fill' && /park|wood|grass|landcover/.test(orig)) cor(id, 'fill-color', '#cfe8c4');
    else if (type === 'fill' && /landuse|residential/.test(orig)) cor(id, 'fill-color', '#e6e9ec');
    else if (type === 'fill' && orig === 'building') cor(id, 'fill-color', '#d5d9df');
    else if (type === 'fill-extrusion') { cor(id, 'fill-extrusion-color', '#d3d8e0'); cor(id, 'fill-extrusion-opacity', 0.92); }
    else if (type === 'line' && /casing|outline/.test(orig) && /road|highway|bridge|tunnel/.test(orig)) cor(id, 'line-color', '#c4cad3');
    else if (type === 'line' && /road|highway|bridge|tunnel/.test(orig)) cor(id, 'line-color', '#ffffff');
  }
}

// três vistas: satélite plano, 3D sobre mapa (navegação) e 3D sobre satélite
const MODOS = {
  sat:   { nome: 'Satélite', prox: '3d', ico: '🏙️' },
  '3d':  { nome: '3D sobre mapa', prox: '3dsat', ico: '🌎' },
  '3dsat': { nome: '3D sobre satélite', prox: 'sat', ico: '🛰️' },
};
let modo = 'sat';
const em3d = () => modo !== 'sat';
function setModo(m, avisa) {
  modo = VETOR.length && MODOS[m] ? m : 'sat';
  localStorage.setItem('modoMapa', modo);
  const satVis = modo !== '3d';
  for (const id of RASTER) mapa.setLayoutProperty(id, 'visibility', satVis ? 'visible' : 'none');
  for (const { id } of VETOR) mapa.setLayoutProperty(id, 'visibility', modo === '3d' || (modo === '3dsat' && id === 'v-predios') ? 'visible' : 'none');
  // sobre a foto, prédios num tom areia e um pouco transparentes para a imagem aparecer entre eles
  mapa.setPaintProperty('v-predios', 'fill-extrusion-opacity', modo === '3dsat' ? 0.9 : 0.92);
  mapa.setPaintProperty('v-predios', 'fill-extrusion-color', modo === '3dsat'
    ? ['interpolate', ['linear'], ['get', 'h'], 3, '#efe6d8', 12, '#e3d6c2', 30, '#d2c3ac', 60, '#bfae95']
    : ['interpolate', ['linear'], ['get', 'h'], 3, '#dfe3e8', 12, '#c9d1db', 30, '#aebbd0', 60, '#93a6c4']);
  mapa.setPaintProperty('radar', 'fill-opacity', modo === '3d' ? 0.07 : modo === '3dsat' ? 0.12 : 0.22);  // no 3D o radar não pode tingir o mapa
  $('btnModo').textContent = MODOS[modo].ico;
  $('btnModo').title = `Trocar para: ${MODOS[MODOS[modo].prox].nome}`;
  if (avisa) toast(MODOS[modo].nome, 'toque de novo para trocar a vista');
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
  jogador.setLngLat(p);
  if (rumoGraus !== undefined) { jogador.setRotation(rumoGraus); estado.rumo = rumoGraus; }
  mapa.getSource('radar')?.setData(circulo(p, RADAR));
  // no 3D a câmera gira com o rumo (frente para cima), como navegação de carro; suave nas curvas
  if (em3d() && rumoGraus !== undefined && (!estado.caca || nav)) {
    const b = mapa.getBearing(), d = ((rumoGraus - b + 540) % 360) - 180;
    mapa.jumpTo({ center: p, bearing: b + d * (estado.andando ? 0.12 : 1) });
  } else mapa.jumpTo({ center: p });
  atualizaProximosLento();
  if (nav) atualizaNav();
}

// ---------- navegação: rota real pelas ruas (OSRM, perfil carro), linha azul e faixa de instrução ----------
const MANOBRA = { left: '↰', 'sharp left': '↰', 'slight left': '↖', right: '↱', 'sharp right': '↱', 'slight right': '↗', straight: '↑', uturn: '↶' };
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
  } catch (_) {  // ponytail: sem roteador, linha reta; servidor público de demonstração do OSRM tem limite de uso
    return { coords: [de, para], passos: [{ ini: 0, nome: 'em linha reta', tipo: 'depart' }], real: false };
  }
}

async function navegaAte(loc) {
  fechaFolha();
  if (estado.andando) estado.andando.cancelado = true;
  const destino = desloca(loc.p, 15, rumo(loc.p, estado.pos));
  const r = await calculaRota(estado.pos, destino);
  const cum = [0];
  for (let i = 1; i < r.coords.length; i++) cum.push(cum[i - 1] + dist(r.coords[i - 1], r.coords[i]));
  nav = { ...r, cum, total: cum.at(-1), loc, i: 0 };
  mapa.getSource('rota').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: r.coords } });
  $('navbar').classList.add('on'); $('busca').classList.remove('on');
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
  const ic = prox ? (prox.tipo === 'arrive' ? '🏁' : MANOBRA[prox.mod] || '↑') : '🏁';
  const acao = prox ? (prox.tipo === 'arrive' ? 'Chegada' : prox.tipo === 'roundabout' || prox.tipo === 'rotary' ? 'Na rotatória' : VERBO[prox.mod] || 'Siga') : 'Chegada';
  $('navIco').textContent = ic;
  $('navTxt').innerHTML = `<b>${prox ? metros(prox.ini - feito) : metros(falta)}</b> · ${esc(acao)}${prox && prox.tipo !== 'arrive' ? `: ${esc(prox.nome)}` : ''}`;
  $('navSub').textContent = `${nav.loc.n} · faltam ${metros(falta)}${nav.real ? '' : ' (sem rota pelas ruas)'}`;
}

function encerraNav() {
  nav = null;
  if (estado.andando) estado.andando.cancelado = true;
  mapa.getSource('rota')?.setData({ type: 'FeatureCollection', features: [] });
  $('navbar').classList.remove('on');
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
  if (nav) encerraNav();
  if (estado.andando) estado.andando.cancelado = true;
  $('dica').style.display = 'none';
  andaAte([e.lngLat.lng, e.lngLat.lat]);
});

document.addEventListener('keydown', e => {
  const dir = { ArrowUp: 0, w: 0, ArrowRight: 90, d: 90, ArrowDown: 180, s: 180, ArrowLeft: 270, a: 270 }[e.key];
  if (dir === undefined || estado.gpsReal || document.activeElement?.tagName === 'INPUT') return;
  e.preventDefault();
  const g = (mapa.getBearing() + dir + 360) % 360;
  moveJogador(desloca(estado.pos, 12, g), g);
});

let t0radar = 0;
function animaRadar(t) {
  if (!t0radar) t0radar = t;
  const f = ((t - t0radar) % 2200) / 2200;
  mapa.getSource('pulso')?.setData(circulo(estado.pos, 10 + f * RADAR, 48));
  mapa.setPaintProperty('pulso', 'line-opacity', 0.8 * (1 - f));
  requestAnimationFrame(animaRadar);
}

// ---------- orbes (comércios próximos ou ofertas da caça) ----------
const marcadores = new Map();
let ultimo = 0;
function atualizaProximosLento() { const t = performance.now(); if (t - ultimo > 250) { ultimo = t; atualizaProximos(); } }

function atualizaProximos() {
  if (!LOCAIS.length) return;
  const caca = estado.caca && ofertas(estado.caca);
  const alvo = caca ? new Map(caca.lista.map(o => [o.loc.id, o])) : null;
  const queremos = new Set();
  for (const l of LOCAIS) {
    const d = dist(estado.pos, l.p);
    if (caca ? alvo.has(l.id) : d <= VISIVEL) queremos.add(l.id);
  }
  for (const [id, m] of marcadores) if (!queremos.has(id)) { m.remove(); marcadores.delete(id); }
  for (const l of LOCAIS) {
    if (!queremos.has(l.id)) continue;
    let m = marcadores.get(l.id);
    if (!m) {
      const el = document.createElement('div');
      el.innerHTML = '<div class="orbe"></div>';
      el.firstChild.style.setProperty('--cor', CATS[l.c].cor);
      el.addEventListener('click', ev => { ev.stopPropagation(); abreLocal(l); });
      m = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(l.p).addTo(mapa);
      marcadores.set(l.id, m);
    }
    const el = m.getElement().firstChild, d = dist(estado.pos, l.p), o = alvo?.get(l.id);
    el.classList.toggle('perto', d <= RADAR);
    el.classList.toggle('capturado', estado.capturados.has(l.id));
    el.innerHTML = CATS[l.c].ico + (o ? `<div class="etiqueta" style="--cor-et:${o.cor}">${brl(o.v)}</div>` : '')
      + (o && o === caca.melhor ? '<div class="coroa">👑</div>' : '');
  }
  if (caca) mostraAlvo(caca);
}

// ---------- caça ao preço ----------
function ofertas(id) {
  const lista = LOCAIS.map(loc => ({ loc, v: precoDe(loc, id), d: dist(estado.pos, loc.p) }))
    .filter(o => o.v && o.d <= CACA).sort((a, b) => a.v - b.v || a.d - b.d);
  const min = lista[0]?.v, max = lista.at(-1)?.v;
  for (const o of lista) {
    const f = max > min ? (o.v - min) / (max - min) : 0;
    o.cor = f < 0.34 ? '#1d8a3a' : f < 0.67 ? '#d68910' : '#c0392b';
  }
  return { id, lista, melhor: lista[0] };
}

function montaChips() {
  $('chips').innerHTML = PRODUTOS.map(p => `<button class="chip" data-id="${esc(p.id)}">${p.real ? '⛽ ' : ''}${esc(p.nome)}</button>`).join('');
  $('chips').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    estado.caca = estado.caca === b.dataset.id ? null : b.dataset.id;
    for (const c of $('chips').children) c.classList.toggle('ativo', c.dataset.id === estado.caca);
    $('alvo').classList.toggle('on', !!estado.caca);
    if (estado.caca) mapa.easeTo({ zoom: 14.2, pitch: 45, duration: 800 }); else mapa.easeTo({ zoom: 17, pitch: 62, duration: 800 });
    atualizaProximos();
  });
}

function mostraAlvo(c) {
  const p = PROD[c.id], m = c.melhor;
  if (!m) { $('alvo').innerHTML = `Nenhuma oferta de <b>${esc(p.nome)}</b> a até ${metros(CACA)}.`; return; }
  const seta = (rumo(estado.pos, m.loc.p) - mapa.getBearing() + 360) % 360;
  const eco = MEDIA[c.id] ? MEDIA[c.id] - m.v : 0;
  $('alvo').innerHTML = `<span class="seta" style="transform:rotate(${seta}deg)">➤</span>
    Mais barato perto de você: <b>${brl(m.v)}</b> em ${esc(m.loc.n)} · ${metros(m.d)}<br>
    <small>${c.lista.length} lojas a até ${metros(CACA)} · média da cidade ${brl(MEDIA[c.id])}${eco > 0.005 ? ` · economia ${brl(eco)}` : ''}
    · ${p.real ? '<span class="selo real">ANP real</span>' : '<span class="selo sim">simulado</span>'}</small>`;
  $('alvo').onclick = () => abreRanking(c);
}

function abreRanking(c) {
  const p = PROD[c.id];
  abreFolha(`<h2>🎯 ${esc(p.nome)}</h2><div class="sub">As 8 ofertas mais baratas a até ${metros(CACA)} de você</div>
    <ol class="ranking">${c.lista.slice(0, 8).map((o, i) => `<li><a href="#" data-i="${i}"><b>${brl(o.v)}</b> · ${esc(o.loc.n)}</a> <small>${metros(o.d)}</small></li>`).join('')}</ol>
    <button class="btn laranja" id="irMelhor">Ir até o mais barato</button>`);
  $('folhaConteudo').querySelectorAll('a[data-i]').forEach(a => a.onclick = e => { e.preventDefault(); abreLocal(c.lista[+a.dataset.i].loc); });
  $('irMelhor').onclick = () => navegaAte(c.melhor.loc);
}

// ---------- ficha do comércio ----------
function abreLocal(l) {
  const d = dist(estado.pos, l.p), ps = precos(l).slice().sort((a, b) => PROD[a.id].nome.localeCompare(PROD[b.id].nome));
  const real = l.c === 'posto' && l.bandeira !== undefined, perto = d <= RADAR, ja = estado.capturados.has(l.id);
  const linhas = ps.map(x => {
    const m = MEDIA[x.id], barato = m && x.v < m * 0.97;
    const quando = x.real ? `ANP, coleta ${x.quando.split('-').reverse().join('/')}` : x.agora ? 'confirmado agora por cupom' : `há ${x.dias || 0} dia(s)`;
    return `<tr class="${barato ? 'barato' : ''}${estado.caca === x.id ? ' caca' : ''}"><td>${esc(PROD[x.id].nome)}<br><small>${quando}${barato ? ' · abaixo da média' : ''}</small></td><td class="v">${brl(x.v)}${x.real ? '/L' : ''}</td></tr>`;
  }).join('');
  abreFolha(`<h2>${CATS[l.c].ico} ${esc(l.n)}</h2>
    <div class="sub">${esc(CATS[l.c].nome)} · ${metros(d)} de você${l.a ? ` · ${esc(l.a)}` : ''}${l.bandeira ? ` · bandeira ${esc(l.bandeira)}` : ''}</div>
    ${real ? '<span class="selo real">preço real ANP</span>' : l.c === 'posto' ? '<span class="selo sim">fora da amostra ANP</span>' : '<span class="selo sim">preços simulados</span>'}
    <span class="selo real">${l.cnpj && !real ? `CNPJ ativo na Receita: ${l.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')}` : `local real (${real ? 'ANP + CNEFE' : 'Overture Maps'})`}</span>
    ${['cnefe_rua', 'cnefe_cep'].includes(l.geo) ? '<span class="selo sim">posição aproximada</span>' : ''}
    <table class="precos">${linhas || '<tr><td>Ainda sem preços. Seja o primeiro a enviar um cupom daqui.</td></tr>'}</table>
    ${ja ? '<button class="btn" disabled>✓ Você já confirmou preços aqui</button>'
      : perto ? '<button class="btn laranja" id="captura">Confirmar preços aqui (+20 XP)</button>'
        : `<button class="btn" id="vai">Rota até aqui (faltam ${metros(d - RADAR)} para confirmar)</button>`}`);
  $('captura')?.addEventListener('click', () => { estado.capturados.add(l.id); ganhaXp(20, 'Preços confirmados!'); fechaFolha(); atualizaProximos(); });
  $('vai')?.addEventListener('click', () => {
    navegaAte(l);
  });
}

function abreFolha(html) { $('folhaConteudo').innerHTML = html; $('folha').classList.add('on'); }
function fechaFolha() { $('folha').classList.remove('on'); }
$('fechaFolha').onclick = fechaFolha;

// ---------- XP ----------
function toast(titulo, sub) {
  const t = $('toast'); t.innerHTML = `${esc(titulo)}<br><small>${esc(sub)}</small>`; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2200);
}
function ganhaXp(n, msg) { estado.xp += n; salva(); atualizaHud(); toast(msg, `+${n} XP`); }
function atualizaHud() {
  const nivel = Math.floor(estado.xp / 100) + 1;
  $('nivel').textContent = nivel;
  $('xpbar').style.width = `${estado.xp % 100}%`;
  $('xptxt').textContent = `${estado.xp} XP · nível ${nivel} · ${estado.capturados.size} lojas confirmadas`;
}

// ---------- cupom (simulação do fluxo NFC-e por QR code) ----------
function ean13(r) {
  const d = [7, 8, 9, ...Array.from({ length: 9 }, () => Math.floor(r() * 10))];
  const s = d.reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0);
  return d.join('') + ((10 - s % 10) % 10);
}

function abreCupom() {
  const loja = LOCAIS.filter(l => l.c === 'mercado').sort((a, b) => dist(estado.pos, a.p) - dist(estado.pos, b.p))[0];
  const m = $('modal');
  m.innerHTML = `<h2 style="text-align:center;margin:0">Aponte para o QR code do cupom</h2>
    <p style="text-align:center;font-size:13px;opacity:.8">A leitura acontece no seu celular. O CPF é descartado antes de enviar.</p>
    <div class="visor"></div><button class="btn" id="cancela">Cancelar</button>`;
  m.classList.add('on');
  $('cancela').onclick = () => m.classList.remove('on');
  setTimeout(() => {
    if (!m.classList.contains('on')) return;
    const r = rng(loja.id + estado.xp), itens = precos(loja).filter(() => r() < 0.6).slice(0, 8)
      .map(x => ({ ...x, v: arred(x.v * (0.95 + r() * 0.08)), gtin: PROD[x.id].generico ? 'SEM GTIN' : ean13(r) }));
    const total = itens.reduce((a, x) => a + x.v, 0);
    m.innerHTML = `<h2 style="text-align:center;margin:0">Cupom lido ✓</h2>
      <div class="cupom"><div style="text-align:center"><b>${esc(loja.n.toUpperCase())}</b><br>CNPJ 00.000.000/0001-00 (exemplo)<br>NFC-e nº 000123 · série 1<br>----------------------------------</div>
      ${itens.map(x => `<div class="linha"><span>${esc(PROD[x.id].nome)}<br><small>${x.gtin}</small></span><span>${brl(x.v)}</span></div>`).join('')}
      <div>----------------------------------</div><div class="linha"><b>TOTAL</b><b>${brl(total)}</b></div>
      <div class="linha riscado"><span>CONSUMIDOR CPF 123.456.789-00</span></div></div>
      <p style="text-align:center"><span class="selo lgpd">LGPD: CPF descartado no aparelho</span><span class="selo sim">cupom de exemplo</span></p>
      <p style="text-align:center;font-size:13px">Vai para o mapa: produto, código de barras, preço, data e CNPJ da loja. Itens sem código de barras (hortifrúti, açougue) entram como produto genérico.</p>
      <button class="btn laranja" id="envia">Enviar ${itens.length} preços (+50 XP)</button>`;
    $('envia').onclick = () => {
      const novos = new Map(itens.map(x => [x.id, x]));
      estado.ajustes[loja.id] = precos(loja).map(x => novos.has(x.id) ? { ...x, v: novos.get(x.id).v, agora: true } : x);
      m.classList.remove('on');
      ganhaXp(50, `${itens.length} preços atualizados`);
      atualizaProximos();
      setTimeout(() => abreLocal(loja), 900);
    };
  }, 1800);
}

// ---------- fontes ----------
function abreFontes() {
  const n = c => LOCAIS.filter(l => l.c === c).length;
  abreFolha(`<h2>De onde vêm os dados</h2><div class="sub">Tudo aberto e gratuito. Nada de API paga nem raspagem.</div>
    <ul class="fontes">
    <li><span class="selo real">real</span><b>Comércios</b>: ${LOCAIS.filter(l => l.f === 'rfb').length} CNPJs ativos da Receita Federal (dados abertos, 2026-11, por CNAE), localizados pelo endereço no CNEFE 2022 do IBGE, mais ${LOCAIS.filter(l => l.f === 'overture').length} locais só do Overture Maps (2026-11-18). Total: ${n('mercado')} mercados, ${n('padaria')} padarias, ${n('farmacia')} farmácias, ${n('pet')} pet shops, ${n('acougue')} açougues, ${n('hortifruti')} hortifrútis. Empresário individual sem nome fantasia aparece sem o nome da pessoa (LGPD).</li>
    <li><span class="selo real">real</span><b>Combustível</b>: ANP, levantamento semanal de preços, nov/2026. ${LOCAIS.filter(l => l.c === 'posto' && l.bandeira !== undefined).length} postos de Limeira com preço, endereço geocodificado pelo CNEFE 2022 do IBGE. Os demais postos da Receita aparecem sem preço.</li>
    <li><span class="selo real">real</span><b>Limite municipal</b>: IBGE, malha municipal (código 3526902).</li>
    <li><span class="selo real">real</span><b>Mapa base</b>: imagem de satélite Esri World Imagery com ruas e nomes da Esri (uso de demonstração; em produção exige conta ArcGIS ou troca por base aberta).</li>
    <li><span class="selo real">real</span><b>Prédios 3D</b>: 133 mil construções do Google Open Buildings (com Microsoft e OpenStreetMap, via Overture Maps), altura do Google Open Buildings 2.5D (2023). Aparecem no modo 3D.</li>
    <li><span class="selo real">real</span><b>Rotas</b>: OSRM sobre o OpenStreetMap (servidor público de demonstração).</li>
    <li><b>Sua posição</b>: GPS do aparelho. Fora de Limeira, o app simula um passeio a partir do Centro.</li>
    <li><span class="selo sim">simulado</span><b>Preços de mercado, farmácia e pet</b>: gerados para a demonstração. No produto real, vêm dos cupons escaneados pelos usuários (QR code da NFC-e) e dos arquivos de nota cedidos pelos lojistas parceiros.</li>
    </ul>`);
}

// ---------- botões ----------
$('btnCacar').onclick = () => { $('busca').classList.toggle('on'); if (!$('busca').classList.contains('on') && estado.caca) $('chips').querySelector('.ativo')?.click(); };
$('btnCupom').onclick = abreCupom;
$('btnFontes').onclick = abreFontes;
$('btnCentro').onclick = () => mapa.easeTo(em3d() ? { center: estado.pos, zoom: 18, pitch: 70, bearing: estado.rumo ?? 0, duration: 600 } : { center: estado.pos, zoom: 17, pitch: 62, duration: 600 });
$('btnModo').onclick = () => setModo(MODOS[modo].prox, true);

// GPS: liga ao abrir. Dentro de Limeira o jogador segue o GPS; fora, fica no modo simulado no Centro.
let avisouFora = false;
function iniciaGps() {
  if (!navigator.geolocation) return toast('Este aparelho não tem GPS disponível', 'modo simulado');
  navigator.geolocation.watchPosition(g => {
    const p = [g.coords.longitude, g.coords.latitude], longe = dist(p, CENTRO);
    if (longe > 15000) {
      if (!avisouFora) toast(`Você está a ${metros(longe)} de Limeira`, 'modo simulado no Centro');
      avisouFora = true; estado.gpsReal = false; $('gps').textContent = '📍 simulado'; return;
    }
    if (estado.andando) estado.andando.cancelado = true;
    if (!estado.gpsReal) toast('GPS ativo', `precisão ${Math.round(g.coords.accuracy)} m`);
    estado.gpsReal = true; $('gps').textContent = `📍 GPS ±${Math.round(g.coords.accuracy)} m`;
    moveJogador(p, Number.isFinite(g.coords.heading) ? g.coords.heading : undefined);
  }, e => { toast('GPS indisponível', e.code === 1 ? 'permissão negada · modo simulado' : 'modo simulado'); $('gps').textContent = '📍 simulado'; },
  { enableHighAccuracy: true, maximumAge: 2000 });
}
mapa.on('rotate', () => estado.caca && atualizaProximosLento());

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
$('navFecha').onclick = encerraNav;

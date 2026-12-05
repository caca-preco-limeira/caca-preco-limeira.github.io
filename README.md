# Caça Preço Limeira (protótipo)

O menor preço de Limeira, no mapa. PWA de demonstração: você anda pela cidade (GPS ou passeio simulado), escolhe um produto e vê quem vende mais barato perto, com rota até lá.

**No ar:** https://caca-preco-limeira.github.io · **no computador, em moldura de celular:** `/celular.html`

## O que é real e o que é simulado

| | Fonte |
|---|---|
| Comércios (2.403) | Receita Federal, dados abertos do CNPJ (2026-11), localizados pelo endereço no CNEFE 2022 do IBGE, e Overture Maps (2026-11-18) |
| Combustível (29 postos) | ANP, levantamento semanal de preços (2026-11) |
| Limite municipal | IBGE, malha municipal (3526902) |
| Prédios 3D (133 mil) | Google Open Buildings (com Microsoft e OpenStreetMap, via Overture) e altura do Google Open Buildings 2.5D (2023) |
| Rotas | OSRM sobre o OpenStreetMap (servidor público de demonstração) |
| Mapa | Esri World Imagery (uso de demonstração) e OpenFreeMap na vista 3D |
| **Simulado** | Preços de mercado, farmácia e pet, o cupom, as ofertas do lojista e os prêmios |

## Privacidade (LGPD)

- **Empresário individual e MEI:** aparecem sem CNPJ e sem número, com o ponto no meio da rua. MEI sem nome fantasia aparece só pela categoria.
- **Cupom de exemplo:** o CPF é descartado na leitura.
- **Sua posição** fica no aparelho. Ao pedir uma rota, o ponto de partida vai ao serviço público de rotas (OSRM).

## Como roda

- **Arquivos estáticos**, sem servidor nem banco: `index.html`, `app.css`, `app.js`, `sw.js` e `data/`.
- **MapLibre GL JS 5.24.1** hospedado em `vendor/` (licença BSD-3 em `vendor/maplibre-gl/LICENSE.txt`).
- **Fontes Rubik e Nunito Sans** em `fonts/` (licença OFL). **Ícones** Lucide (licença ISC) embutidos no `index.html`.
- **Service worker:** guarda a casca do app e os dados para abrir sem rede.
- **Atalhos do app instalado:** `?acao=cacar`, `?acao=cacar&produto=GASOLINA` e `?acao=cupom`.

Rodar localmente: `python -m http.server 8765` nesta pasta e abrir http://127.0.0.1:8765/.

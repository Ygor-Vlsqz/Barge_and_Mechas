// Xadrezinho do chão falhadinho (Ygor 2026-12-25): o padrão não pode
// ser tabuleiro perfeito no mapa inteiro. Lógica pura e determinística
// pela seed do mapa — host e cliente calculam igual, sem rede.
//
// - Fase invertida por nível de altura: se o nível de baixo começa
//   claro/escuro, o de cima começa escuro/claro ((gx+gy+layer) % 2).
// - Falhas em manchas de ~6 tiles invertem o padrão em ~18% da área.
// - Falha pontual: ~5% dos tiles viram sozinhos (quebra a perfeição
//   de perto, sem apagar a leitura do grid).
// - Tom por tile: brilho varia em degraus quantizados (cache de
//   variantes continua pequeno), claro e escuro respiram um pouco.
// - Folhagem do Ygor (sprites/tiles/foliage/foliageSprites_shaded.svg,
//   folha 16x4 de vetores branco/cinza sombreado) espalhada no lugar
//   das manchinhas: célula, posição, escala, espelho e giro sutil
//   determinísticos pela seed. O render tinge pela paleta do tile.

export function checkerHash(gx, gy, salt = 0, seed = 0) {
  let h = (gx * 374761393 + gy * 668265263 + salt * 974634211 + (seed || 0)) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) % 1000) / 1000;
}

export const CHECKER_PATCH = 6;        // tamanho da mancha de falha
export const CHECKER_PATCH_RATE = 0.18; // fração da área com padrão invertido
export const CHECKER_SINGLE_RATE = 0.05; // tiles que viram sozinhos
export const CHECKER_DARK = 0.92;       // brilho base da casa escura
export const CHECKER_SHADE_STEP = 0.018; // degrau de variação de tom
// Folha de folhagem do Ygor: grade 16x4, célula de 128, origem (182,221)
// no SVG. Células ocupadas (índice linha*16+coluna), conferidas no arquivo.
export const FOLIAGE_SHEET = { cols: 16, rows: 4, cell: 128, ox: 182, oy: 221 };
// Mapa ditado pelo Ygor (2026-12-25): gramas simples = falhadinho
// comum; plantas arredondadas em cima = tipo maior e mais raro.
// O SVG não traz IDs numerados (só gradientes) e a folha tem 52
// células ocupadas (0-51), então os números dele (52-65, da tela do
// pacote ordenado por nome) não batem com célula da folha — o mapa
// abaixo é pela forma, conferida na folha renderizada:
// comuns = tufos de grama (linha 0 col 14-15, linha 1 col 1 e 10,
// só tufos de grama); raras = arredondadas (linha 2 col 1, 2, 8, 9).
export const FOLIAGE_COMMON = [14, 15, 17, 26];
export const FOLIAGE_RARE = [33, 34, 40, 41];
export const FOLIAGE_RARE_RATE = 0.06; // arredondadas bem raras (Ygor: matinho pesado demais)
export const FOLIAGE_RATE = 0.18;      // fração dos tiles com 1 tufo (antes ~55%, até 2)

export function checkerTile(gx, gy, layer = 0, seed = 0) {
  const lvl = Math.max(0, Math.floor(Number(layer) || 0));
  // Fase oposta a cada nível de altura.
  let dark = ((gx + gy + lvl) % 2) !== 0;
  // Mancha grande invertida (mesma em todos os níveis: a oposição
  // entre níveis se mantém mesmo dentro da mancha).
  const patchFlaw = checkerHash(Math.floor(gx / CHECKER_PATCH),
    Math.floor(gy / CHECKER_PATCH), 7, seed) < CHECKER_PATCH_RATE;
  if (patchFlaw) dark = !dark;
  // Falha pontual tile a tile.
  if (checkerHash(gx, gy, 53, seed) < CHECKER_SINGLE_RATE) dark = !dark;
  // Tom: degrau -2..2 determinístico.
  const bucket = Math.floor(checkerHash(gx, gy, 59, seed) * 5) - 2;
  const brightness = Math.max(0.82, Math.min(1.08,
    (dark ? CHECKER_DARK : 1) + bucket * CHECKER_SHADE_STEP));
  // Folhagem: no máximo 1 tufo por tile, só em ~18% dos tiles
  // (Ygor 2026-12-25: quantidade grande demais, ficou pesado).
  const roll = checkerHash(gx, gy, 61, seed);
  const count = roll < FOLIAGE_RATE ? 1 : 0;
  const foliage = [];
  for (let i = 0; i < count; i++) {
    const rare = checkerHash(gx, gy, 101 + i, seed) < FOLIAGE_RARE_RATE;
    const pool = rare ? FOLIAGE_RARE : FOLIAGE_COMMON;
    const cellRoll = Math.floor(checkerHash(gx, gy, 89 + i, seed) * pool.length);
    foliage.push({
      cell: pool[Math.min(pool.length - 1, cellRoll)],
      rare,
      dx: (checkerHash(gx, gy, 67 + i, seed) - 0.5) * 0.56, // fração da meia-largura
      dy: (checkerHash(gx, gy, 71 + i, seed) - 0.5) * 0.5,  // fração da meia-altura
      scale: (rare ? 0.42 : 0.28) + checkerHash(gx, gy, 73 + i, seed) * (rare ? 0.12 : 0.2), // altura em fração da largura do tile; arredondada maior
      flip: checkerHash(gx, gy, 79 + i, seed) < 0.5,
      rot: (checkerHash(gx, gy, 83 + i, seed) - 0.5) * 0.24, // giro sutil (rad)
      alpha: 0.75 + checkerHash(gx, gy, 97 + i, seed) * 0.25, // tinta anterior, mais contrastante (Ygor 2026-12-25)
    });
  }
  return { dark, brightness, foliage, patchFlaw };
}

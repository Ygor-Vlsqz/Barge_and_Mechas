// ===================== BARCAÇA DE BLOCOS (Ygor 2026-12-26) =====================
// A barcaça agora é a construção que o Ygor montou no editor de níveis
// (construcao-castelo.json): plataforma 5x5 de building_center cercada de
// muralha castle_*, pontas de barca nos dois extremos do eixo y, e peças
// interativas por cima (crates nos cantos, block central = terminal,
// columnBlocks empilhados nas pontas). 42 peças, grade 11, centro (4,5).
// A estrutura é FIXA e conhecida dos dois lados: o pack de rede continua
// mandando só x/y/hp/escudo da barcaça — nenhum custo novo.
// Rotação de câmera: cada peça gira de verdade (posição no mundo via
// projeção girada + variante de sprite dir girada), sem espelhar sprite
// único como era o barge.svg 6x8.

export const BARGE_W = 5; // footprint: x de -2..2
export const BARGE_D = 9; // footprint: y de -4..4 (pontas da barca)
// A construção senta EM CIMA do chão (Z0), não dentro dele (Ygor
// 2026-12-27): a camada 0 da estrutura desenha um nível acima do tile
// do chão. BARGE_PIECES guarda a camada crua do JSON (0..2);
// bargePiecesAt entrega a camada de mundo (base + crua).
export const BARGE_BASE_Z = 1;
export const BARGE_TOP_Z = BARGE_BASE_Z + 3; // base + camadas 0..2 + topo
// Bloco interativo central (block em dx 0, dy -1): é o terminal.
export const BARGE_TERMINAL = { dx: 0, dy: -1 };

// [dx, dy, camada, base, dir, interativo?]
const RAW = [
  [0,-4,0,"castle_endRound","S"], [-2,-3,0,"castle_endRound","S"], [0,-3,0,"castle_end","N"],
  [2,-3,0,"castle_endRound","S"], [-2,-2,0,"castle_end","N"], [-1,-2,0,"building_center","N"],
  [0,-2,0,"building_center","N"], [1,-2,0,"building_center","N"], [2,-2,0,"castle_end","N"],
  [-2,-1,0,"building_center","N"], [-1,-1,0,"building_center","N"], [0,-1,0,"building_center","N"],
  [1,-1,0,"building_center","N"], [2,-1,0,"building_center","N"], [-2,0,0,"building_center","N"],
  [-1,0,0,"building_center","N"], [0,0,0,"building_center","N"], [1,0,0,"building_stack","N"],
  [2,0,0,"building_center","N"], [-2,1,0,"building_center","N"], [-1,1,0,"building_center","N"],
  [0,1,0,"building_center","N"], [1,1,0,"building_center","N"], [2,1,0,"building_center","N"],
  [-2,2,0,"castle_end","S"], [-1,2,0,"building_center","N"], [0,2,0,"building_center","N"],
  [1,2,0,"building_center","N"], [2,2,0,"castle_end","S"], [-2,3,0,"castle_endRound","N"],
  [0,3,0,"castle_end","S"], [2,3,0,"castle_endRound","N"], [0,4,0,"castle_endRound","N"],
  [0,-4,1,"columnBlocks","N",1], [-2,-3,1,"crate","N",1], [2,-3,1,"crate","N",1],
  [0,-1,1,"block","N",1], [-2,3,1,"crate","N",1], [2,3,1,"crate","N",1],
  [0,4,1,"columnBlocks","N",1], [0,-4,2,"columnBlocks","N",1], [0,4,2,"columnBlocks","N",1],
];

const OBJECT_BASES = new Set(["crate", "block", "columnBlocks"]);

export const BARGE_PIECES = RAW.map(([dx, dy, z, base, dir, interactive]) => ({
  dx, dy, z, base, dir, interactive: !!interactive,
  folder: OBJECT_BASES.has(base) ? "objects" : "tiles"
}));

// Peças em coordenadas de mundo (centro de cada bloco) pra uma barcaça.
export function bargePiecesAt(barge) {
  return BARGE_PIECES.map(piece => ({
    ...piece, x: barge.x + piece.dx, y: barge.y + piece.dy,
    z: BARGE_BASE_Z + piece.z
  }));
}

// Sprite da peça já com a direção girada pela câmera (mesma regra dos
// tiles do mapa: rotatedDirLetter de camera.js, passado por quem chama
// pra este módulo não depender da câmera).
export function bargePieceSprite(piece, rotatedDir) {
  return `sprites/${piece.folder}/${piece.base}_${rotatedDir}.png`;
}

export function bargeTerminalAt(barge) {
  return { x: barge.x + BARGE_TERMINAL.dx, y: barge.y + BARGE_TERMINAL.dy };
}

// Dentro do footprint (com folga opcional em tiles).
export function bargeContains(barge, x, y, pad = 0) {
  return Math.abs(x - barge.x) < (barge.w || BARGE_W) / 2 + pad
    && Math.abs(y - barge.y) < (barge.d || BARGE_D) / 2 + pad;
}

// Todos os sprites da estrutura nas 4 direções (preload da fase).
export function bargeSpritePaths() {
  const paths = new Set();
  for (const piece of BARGE_PIECES)
    for (const dir of "NESW") paths.add(bargePieceSprite(piece, dir));
  return [...paths];
}

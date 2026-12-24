// Escala dos sprites de mecha normalizada pela caixa alpha (bbox) de cada
// vista (Ygor 2026-12-24): o CORPO VISÍVEL ocupa o footprint (size.w tiles
// de largura na tela) em todas as vistas — frente e costas com a mesma
// largura visível, mesmo com padding transparente diferente em cada arquivo.
// Sem paliativo de porcentagem pra mecha grande: Teacher desenha 3 tiles,
// Islander crescido 4, Juggler 2 (footprint dele é 2x2).
//
// box = caixa alpha em frações do canvas do sprite ({ cx, top, bottom, w, h }),
// medida em runtime pelo spriteBox() do game.js (alpha > 12). Os sprites de
// mecha são quadrados (80x80 ou 160x160), então um único `canvas` (lado do
// quadrado desenhado) serve pros dois eixos sem distorcer.

export function mechDrawSize({ tiles, isoW, zoom, box }) {
  const visibleW = isoW * zoom * tiles; // largura do corpo na tela (px)
  const canvas = visibleW / Math.max(0.05, box?.w || 0.7);
  return { canvas, visibleW, visibleH: canvas * (box?.h || 0.88) };
}

// Prévia do lobby: mesma normalização, com largura visível fixa pra vista
// não "pular" de tamanho ao girar frente/costas. 140px cabe no canvas
// 320x240 da prévia mesmo na vista mais alta (Watcher frente: bbox 43x68,
// altura visível = 140 * 68/43 ≈ 221px).
export const LOBBY_PREVIEW_VISIBLE_W = 140;

export function previewDrawSize({ box, targetVisibleW = LOBBY_PREVIEW_VISIBLE_W }) {
  const canvas = targetVisibleW / Math.max(0.05, box?.w || 0.7);
  return { canvas, visibleW: targetVisibleW, visibleH: canvas * (box?.h || 0.88) };
}

// Escala dos sprites de mecha normalizada pela caixa alpha (bbox) do PAR
// frente/costas (Ygor 2026-12-24; par 2026-12-25): frente e costas do
// mesmo mecha desenham com o MESMO fator de escala — o mesmo tamanho de
// verdade, como foram desenhadas no arquivo (os dois PNGs têm o mesmo
// canvas, 80x80 ou 160x160). A vista mais larga ocupa o footprint
// (size.w tiles de largura na tela); a mais estreita fica proporcionalmente
// mais estreita, sem esticar. Normalizar cada vista sozinha pela própria
// largura fazia a vista estreita crescer inteira (Watcher frente +14%,
// Roamer costas +20%, Islander crescido costas +15%) e o mecha mudava de
// tamanho ao virar de costas. Sem paliativo de porcentagem pra mecha
// grande: Teacher desenha 3 tiles, Islander crescido 4, Juggler 2
// (footprint dele é 2x2).
//
// box/refBox = caixa alpha em frações do canvas do sprite
// ({ cx, top, bottom, w, h }) da vista desenhada e da vista irmã, medidas
// em runtime pelo spriteBox() do game.js (alpha > 12). Os sprites de mecha
// são quadrados, então um único `canvas` (lado do quadrado desenhado)
// serve pros dois eixos sem distorcer. Sem refBox (irmã ainda carregando),
// cai na normalização da própria vista até ela chegar — as duas são
// pré-carregadas no lobby, então isso é só o primeiro instante.

function pairCanvas(targetVisibleW, box, refBox) {
  const refW = Math.max(box?.w || 0, refBox?.w || 0);
  return targetVisibleW / Math.max(0.05, refW || 0.7);
}

export function mechDrawSize({ tiles, isoW, zoom, box, refBox }) {
  const targetW = isoW * zoom * tiles; // largura da vista mais larga (px)
  const canvas = pairCanvas(targetW, box, refBox);
  return {
    canvas,
    visibleW: canvas * (box?.w || 0.7),
    visibleH: canvas * (box?.h || 0.88)
  };
}

// Prévia do lobby/hangar: mesma escala do par, com a vista mais larga em
// largura visível fixa pra vista não "pular" de tamanho ao girar
// frente/costas. 140px cabe no canvas 320x240 da prévia mesmo na vista
// mais alta (Watcher frente: bbox 43x68, irmã 49 de largura, altura
// visível = 140 * 68/49 ≈ 194px).
export const LOBBY_PREVIEW_VISIBLE_W = 140;

export function previewDrawSize({ box, refBox, targetVisibleW = LOBBY_PREVIEW_VISIBLE_W }) {
  const canvas = pairCanvas(targetVisibleW, box, refBox);
  return {
    canvas,
    visibleW: canvas * (box?.w || 0.7),
    visibleH: canvas * (box?.h || 0.88)
  };
}

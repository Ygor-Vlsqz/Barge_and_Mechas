// Rastreio dos últimos inimigos da wave (Ygor 2026-12-25): às vezes
// sobram 1-3 inimigos perdidos (atrás de parede/água, longe) e a wave
// não avança porque ninguém sabe onde estão. Lógica pura, sem DOM: o
// render (game.js) alimenta posição na tela e tempo fora dela, e desenha
// setas na borda. Cada jogador calcula na própria tela — nada vai pra
// rede além do que o pack já manda (inimigos, toSpawn, pulseLeft).

export const TRACK_REMAINING = 3;   // restam <= 3 hostis: marca todos
export const TRACK_LOST_AFTER_S = 10; // fora da tela há >= 10s: perdido
export const TRACK_MAX_LOST = 3;    // teto de perdidos marcados por vez

const hostile = enemy =>
  enemy && (enemy.hp == null || enemy.hp > 0) &&
  !enemy.pacified && !enemy.capturedBy;

// Quais inimigos marcar agora. `enemies` vem com onScreen e
// offscreenFor (segundos fora da tela deste jogador) já calculados.
// Regras, sem poluir o meio da wave:
// - fim da wave: phase combat, nada mais pra nascer (toSpawn 0) e
//   restam <= TRACK_REMAINING hostis -> marca todos eles;
// - perdido: pulso atual já nasceu inteiro (pulseLeft 0) e o inimigo
//   está fora da tela há >= TRACK_LOST_AFTER_S -> marca os mais
//   próximos (até TRACK_MAX_LOST), mesmo com mais gente viva.
// Fora de combat, ninguém é marcado.
export function trackedEnemies({ enemies, phase, toSpawn = 0, pulseLeft = 0 }) {
  if (phase !== "combat") return [];
  const hostiles = (enemies || []).filter(hostile);
  if (!hostiles.length) return [];
  if (toSpawn <= 0 && hostiles.length <= TRACK_REMAINING) {
    return hostiles.map(enemy => ({ enemy, reason: "remaining" }));
  }
  if (pulseLeft > 0) return [];
  return hostiles
    .filter(enemy => !enemy.onScreen &&
      (enemy.offscreenFor || 0) >= TRACK_LOST_AFTER_S)
    .sort((a, b) => (a.dist ?? Infinity) - (b.dist ?? Infinity))
    .slice(0, TRACK_MAX_LOST)
    .map(enemy => ({ enemy, reason: "lost" }));
}

// Ponto na borda da tela (dentro da margem) na direção do alvo, a partir
// do centro: é onde a seta fica. Alvo já dentro da área segura volta
// como está (onScreen true). Direção em radianos na tela, pra girar a
// seta. Centro exato não tem direção: aponta pra cima.
export function edgePoint(point, viewW, viewH, margin = 56) {
  const cx = viewW / 2, cy = viewH / 2;
  let dx = point.x - cx, dy = point.y - cy;
  const len = Math.hypot(dx, dy);
  if (len < 0.001) { dx = 0; dy = -1; }
  else { dx /= len; dy /= len; }
  const t = Math.min(
    Math.abs(dx) > 0.01 ? (cx - margin) / Math.abs(dx) : Infinity,
    Math.abs(dy) > 0.01 ? (cy - margin) / Math.abs(dy) : Infinity);
  const onScreen = point.x >= margin && point.x <= viewW - margin &&
    point.y >= margin && point.y <= viewH - margin;
  return {
    x: onScreen ? point.x : cx + dx * t,
    y: onScreen ? point.y : cy + dy * t,
    angle: Math.atan2(dy, dx),
    onScreen
  };
}

// Seta pra barcaça (Ygor 2026-12-25): fora da tela, seta na borda
// apontando pra ela com a distância em tiles; entrou qualquer pedaço
// do footprint 6x8 na tela, some. `corners` são os cantos do footprint
// já projetados na tela deste jogador. Cor própria no render (ciano),
// diferente do vermelho de inimigo e do amarelo do pulso.
export function bargeMarker({ point, corners = [], viewW, viewH, margin = 56, dist = null }) {
  if (!point || !viewW || !viewH) return null;
  const pts = corners.length ? corners : [point];
  const minX = Math.min(...pts.map(p => p.x)), maxX = Math.max(...pts.map(p => p.x));
  const minY = Math.min(...pts.map(p => p.y)), maxY = Math.max(...pts.map(p => p.y));
  if (maxX >= 0 && minX <= viewW && maxY >= 0 && minY <= viewH) return null;
  const edge = edgePoint(point, viewW, viewH, margin);
  return { x: edge.x, y: edge.y, angle: edge.angle, dist };
}

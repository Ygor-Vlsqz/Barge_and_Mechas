// Árvores e pedras destrutíveis (Ygor 2026-12-25): atirar/bater até
// cair/quebrar. HP pela ÁREA do footprint (quantidade de quadros
// ocupados = size²): pedra 1000 HP por quadro (4x4 = 16 quadros =
// 16000 HP), árvore metade, 500 por quadro (4x4 = 8000 HP).
// Pedra quebrada rende Mat (material do ambiente — hoje o
// jogo só tem o Mat genérico, material por bioma ainda não existe)
// proporcional ao tamanho; árvore não rende nada.
// Lógica pura, sem DOM: mapgen cria hp/maxHp, world aplica dano no host,
// o pack leva só os danificados/quebrados e o cliente aplica no mapa dele
// (mesma seed = mesma ordem de decor, id é o índice).
export const ROCK_HP_PER_TILE = 1000;
export const TREE_HP_PER_TILE = 500;
// Assumido (aguardando o Ygor): 25 Mat por bloco de largura da pedra
// (0,5 = 13, 1 = 25, 4 = 100), pra todos os jogadores, como a carcaça.
export const ROCK_MAT_PER_TILE = 25;

export const isRock = deco => deco?.kind === "rocks";
export const decorMaxHp = deco => Math.round((deco?.size || 1) ** 2
  * (isRock(deco) ? ROCK_HP_PER_TILE : TREE_HP_PER_TILE));
export const rockMatReward = deco => isRock(deco)
  ? Math.round((deco.size || 1) * ROCK_MAT_PER_TILE) : 0;
export const decorBroken = deco => (deco?.hp ?? decorMaxHp(deco)) <= 0;

// Aplica dano; devolve { hp, broken, justBroke } ou null se já quebrado.
export function applyDecorDamage(deco, amount) {
  if (!deco || !(amount > 0)) return null;
  if (deco.hp == null) deco.hp = decorMaxHp(deco);
  if (deco.hp <= 0) return null;
  deco.hp = Math.max(0, deco.hp - amount);
  return { hp: deco.hp, broken: deco.hp <= 0, justBroke: deco.hp <= 0 };
}

// Pack: só quem apanhou (hp < maxHp), [id, hp] — quebrado vai com 0.
export function packDecorHp(decor) {
  const out = [];
  (decor || []).forEach((deco, id) => {
    const maxHp = deco.maxHp ?? decorMaxHp(deco);
    if (deco.hp != null && deco.hp < maxHp) out.push([id, Math.round(deco.hp)]);
  });
  return out;
}

// Cliente: aplica o pack no decor local. Devolve os ids cujo HP caiu
// (pra tremer na tela). Quem não veio no pack continua inteiro.
export function applyDecorHp(decor, entries) {
  const dropped = [];
  for (const [id, hp] of entries || []) {
    const deco = (decor || [])[id];
    if (!deco) continue;
    const before = deco.hp ?? deco.maxHp ?? decorMaxHp(deco);
    deco.hp = Math.max(0, hp);
    if (deco.hp < before) dropped.push(id);
  }
  return dropped;
}

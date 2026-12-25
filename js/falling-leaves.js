// Folhas caindo ao atirar/bater numa árvore (Ygor 2026-12-25): os
// sprites 78-89 do pacote dele são folhas soltas — uma delas cai,
// bem pequenininha pra não ficar esquisito. A folha SVG dele
// (sprites/tiles/foliage/foliageSprites_shaded.svg, grade 16x4) não
// traz IDs numerados, então o mapa é pela forma: as células de folha
// solta única são 30-39 (folha fina, oval, serrilhada, bordo...).
// Lógica pura, sem DOM: o render (game.js) tinge a célula pela
// paleta do bioma e desenha; host gera pelo dano, cliente gera ao
// ver o HP da árvore cair no pack — visual local, sem custo de rede.
export const LEAF_CELLS = [30, 31, 32, 33, 34, 35, 36, 37, 38, 39];
export const LEAF_MAX = 90;          // teto global de folhas vivas
export const LEAF_BURST = 3;         // folhas por acerto (contido)
export const LEAF_BURST_BROKE = 7;   // árvore caindo solta mais
export const LEAF_THROTTLE_MS = 140; // rajada segurada não vira nuvem
export const LEAF_SCALE = 0.13;      // largura em fração do tile: pequenininha

const isTree = deco => deco && deco.kind !== "rocks";

// Solta folhas da copa da árvore. Devolve quantas nasceram.
// rng/now injetáveis pra teste; throttle por árvore em deco._leafAt.
export function spawnLeaves(list, deco, { rng = Math.random, now = Date.now(), broke = false } = {}) {
  if (!isTree(deco) || !Array.isArray(list)) return 0;
  if (!broke && now - (deco._leafAt || 0) < LEAF_THROTTLE_MS) return 0;
  deco._leafAt = now;
  const size = deco.size || 1;
  const want = broke ? LEAF_BURST_BROKE : LEAF_BURST;
  let born = 0;
  for (let i = 0; i < want && list.length < LEAF_MAX; i++) {
    list.push({
      cell: LEAF_CELLS[Math.floor(rng() * LEAF_CELLS.length) % LEAF_CELLS.length],
      x: deco.x + (rng() - 0.5) * size * 0.9,
      y: deco.y + (rng() - 0.5) * size * 0.9,
      h: 0.9 + rng() * 0.9 * Math.min(2, size), // altura na copa (tiles)
      vx: (rng() - 0.5) * 0.35,
      vy: (rng() - 0.5) * 0.35,
      fall: 0.5 + rng() * 0.4,                  // tiles/s, cai devagar
      sway: rng() * Math.PI * 2,                // fase do balanço
      swayAmp: 0.25 + rng() * 0.3,
      rot: rng() * Math.PI * 2,
      vr: (rng() - 0.5) * 4,                    // giro enquanto cai
      scale: LEAF_SCALE * (0.8 + rng() * 0.5),
      flip: rng() < 0.5,
      ground: 0,                                // tempo já no chão (fade)
    });
    born++;
  }
  return born;
}

// Avança as folhas: caem balançando, giram, pousam e somem no chão.
export function updateLeaves(list, dt) {
  if (!Array.isArray(list) || !(dt > 0)) return list;
  for (let i = list.length - 1; i >= 0; i--) {
    const leaf = list[i];
    if (leaf.h > 0) {
      leaf.sway += dt * 3.2;
      leaf.x += (leaf.vx + Math.sin(leaf.sway) * leaf.swayAmp) * dt;
      leaf.y += (leaf.vy + Math.cos(leaf.sway * 0.8) * leaf.swayAmp * 0.6) * dt;
      leaf.h = Math.max(0, leaf.h - leaf.fall * dt);
      leaf.rot += leaf.vr * dt;
    } else {
      leaf.ground += dt;
      if (leaf.ground > 0.45) list.splice(i, 1); // some no chão
    }
  }
  return list;
}

export const leafAlpha = leaf =>
  leaf.h > 0 ? 0.95 : Math.max(0, 0.95 * (1 - leaf.ground / 0.45));

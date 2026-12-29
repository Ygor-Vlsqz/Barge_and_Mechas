// agroarea.js — Agroárea do lobby (Ygor 2026-12-28): áreas de cultivo
// de frutos, máximo 10. Módulo puro e testável: normalização do save,
// receita da área, plantar, colher e fertilizante. A tela fica no
// game.js; aqui só regra, sem DOM.
//
// Fruto hoje é só qualidade no cofre (vault.fruits): podre/perfeito/
// raro = nível 1/2/3 (ele confirmou que é exatamente isso). Sem tipo
// de fruto no código, a preferência de bioma é por qualidade, numa
// constante só — trocar o bioma preferido é editar a tabela abaixo.
import { BIOMES } from "./mapgen.js";

export const AGRO_MAX_AREAS = 10;
// Receita da área (Ygor 2026-12-28): 10 frutos podres + 500 materiais
// (300 genéricos + 200 do bioma). A área leva o nome do bioma.
export const AGRO_AREA_COST = { rottenFruits: 10, genericMat: 300, biomeMat: 200 };
// Tempo de cultivo: ele não definiu — assumido 30min, constante única
// pra ele aprovar/ajustar (mesma escala da remoção da lapidação).
export const AGRO_GROW_MS = 30 * 60 * 1000;
export const AGRO_HARVEST_MIN = 3;
export const AGRO_HARVEST_MAX = 7;
export const AGRO_UPGRADE_CHANCE = 0.25;          // subir de nível
export const AGRO_UPGRADE_CHANCE_PREFERRED = 0.5; // bioma certo: 25→50
// Fruto perfeito destruído vira 3 fertilizantes (Ygor 2026-12-28):
// +5% na chance do cultivo por 5 minutos, podendo usar de novo depois
// que acabar (não empilha enquanto está ativo).
export const FERTILIZER_PER_PERFECT_FRUIT = 3;
export const FERTILIZER_CHANCE_BONUS = 0.05;
// Fruto RARO destruído vira fertilizante POTENCIALIZADO (Ygor
// 2026-12-28): +10% em vez de +5% — mais frutos/frutos melhores
// conforme o plantado (raro plantado: sucesso vira fruto extra).
export const FERTILIZER_PLUS_PER_RARE_FRUIT = 3;
export const FERTILIZER_PLUS_CHANCE_BONUS = 0.10;
export const FERTILIZER_DURATION_MS = 5 * 60 * 1000;

export const FRUIT_QUALITIES = ["podre", "perfeito", "raro"];
export const FRUIT_LEVEL = { podre: 1, perfeito: 2, raro: 3 };
export const FRUIT_LABEL = { podre: "podre", perfeito: "perfeito", raro: "raro" };
// Bioma que cada qualidade prefere (assumido, ver cabeçalho): podre na
// decomposição do pântano, perfeito na planície de lagos, raro nos
// terraços. No bioma certo a colheita dobra (resultados 100% melhores)
// e a chance de subir de nível vai de 25% pra 50%.
export const FRUIT_PREFERRED_BIOME = {
  podre: "pantano",
  perfeito: "planicie_lagos",
  raro: "terracos",
};
export const fruitPreferredBiomeName = quality =>
  BIOMES[FRUIT_PREFERRED_BIOME[quality]]?.nome || FRUIT_PREFERRED_BIOME[quality];
export const isPreferredBiome = (quality, biome) =>
  FRUIT_PREFERRED_BIOME[quality] === biome;

const intAtLeast0 = value => Math.max(0, Math.floor(Number(value) || 0));

// Save antigo sem agroárea: lista vazia, fertilizante zero, frutos como
// já estavam (só saneia contagem). Área inválida (bioma que não existe,
// duplicada, além das 10) sai sem quebrar o resto do cofre.
export function normalizeAgroVault(vault) {
  if (!vault.fruits || typeof vault.fruits !== "object" || Array.isArray(vault.fruits))
    vault.fruits = {};
  for (const quality of FRUIT_QUALITIES)
    vault.fruits[quality] = intAtLeast0(vault.fruits[quality]);
  vault.fertilizers = intAtLeast0(vault.fertilizers);
  vault.fertilizersPlus = intAtLeast0(vault.fertilizersPlus);
  const seen = new Set();
  vault.agroAreas = (Array.isArray(vault.agroAreas) ? vault.agroAreas : [])
    .filter(area => area && typeof area === "object" && BIOMES[area.biome])
    .map(area => {
      let uid = typeof area.uid === "string" && area.uid ? area.uid : null;
      if (!uid || seen.has(uid)) uid = nextAgroUid(vault);
      seen.add(uid);
      const crop = area.crop && FRUIT_QUALITIES.includes(area.crop.quality)
        ? {
            quality: area.crop.quality,
            plantedAt: Number(area.crop.plantedAt) || 0,
            readyAt: Number(area.crop.readyAt) || 0,
          }
        : null;
      // Reusa o objeto da área: referência guardada por quem chamou
      // (criar -> plantar -> colher) continua valendo após normalizar.
      area.uid = uid;
      area.createdAt = Number(area.createdAt) || 0;
      area.crop = crop;
      area.fertilizerUntil = Number(area.fertilizerUntil) || 0;
      area.fertilizerBonus = [FERTILIZER_CHANCE_BONUS, FERTILIZER_PLUS_CHANCE_BONUS].includes(Number(area.fertilizerBonus)) ? Number(area.fertilizerBonus) : FERTILIZER_CHANCE_BONUS;
      return area;
    })
    .slice(0, AGRO_MAX_AREAS);
  return vault;
}

function nextAgroUid(vault) {
  vault.agroSeq = (Number(vault.agroSeq) || 0) + 1;
  return `agro#${vault.agroSeq}`;
}

export const findAgroArea = (vault, uid) =>
  (vault.agroAreas || []).find(area => area.uid === uid) || null;

// Dá pra criar área neste bioma? Motivo curto pra tela explicar sem
// cobrar nada quando não dá.
export function canCreateAgroArea(vault, biome) {
  normalizeAgroVault(vault);
  if (!BIOMES[biome]) return { ok: false, reason: "bioma-invalido" };
  if (vault.agroAreas.length >= AGRO_MAX_AREAS)
    return { ok: false, reason: "limite" };
  if ((vault.fruits.podre || 0) < AGRO_AREA_COST.rottenFruits)
    return { ok: false, reason: "frutos-podres" };
  if ((Number(vault.mat) || 0) < AGRO_AREA_COST.genericMat)
    return { ok: false, reason: "mat-generico" };
  if (intAtLeast0(vault.biomeMat?.[biome]) < AGRO_AREA_COST.biomeMat)
    return { ok: false, reason: "mat-bioma" };
  return { ok: true };
}

export function createAgroArea(vault, biome, now = Date.now()) {
  const check = canCreateAgroArea(vault, biome);
  if (!check.ok) return check;
  vault.fruits.podre -= AGRO_AREA_COST.rottenFruits;
  vault.mat -= AGRO_AREA_COST.genericMat;
  vault.biomeMat[biome] -= AGRO_AREA_COST.biomeMat;
  const area = {
    uid: nextAgroUid(vault), biome, createdAt: now,
    crop: null, fertilizerUntil: 0,
  };
  vault.agroAreas.push(area);
  return { ok: true, area };
}

// Planta 1 fruto do estoque na área vazia; colheita em AGRO_GROW_MS.
export function plantFruit(vault, areaUid, quality, now = Date.now()) {
  normalizeAgroVault(vault);
  const area = findAgroArea(vault, areaUid);
  if (!area) return { ok: false, reason: "sem-area" };
  if (!FRUIT_QUALITIES.includes(quality)) return { ok: false, reason: "qualidade-invalida" };
  if (area.crop) return { ok: false, reason: "ocupada" };
  if ((vault.fruits[quality] || 0) < 1) return { ok: false, reason: "sem-fruto" };
  vault.fruits[quality]--;
  area.crop = { quality, plantedAt: now, readyAt: now + AGRO_GROW_MS };
  return { ok: true, area };
}

export function agroCropState(area, now = Date.now()) {
  if (!area?.crop) return { state: "vazia", msLeft: 0 };
  const msLeft = Math.max(0, area.crop.readyAt - now);
  return { state: msLeft > 0 ? "crescendo" : "pronta", msLeft };
}

export const fertilizerActive = (area, now = Date.now()) =>
  !!area && (Number(area.fertilizerUntil) || 0) > now;

// Chance de cada fruto colhido nascer um nível acima do pai: 25%, 50%
// no bioma que ele prefere, +5 pontos com fertilizante ativo na área
// na hora da colheita.
export function agroUpgradeChance(area, quality, now = Date.now()) {
  const preferred = isPreferredBiome(quality, area?.biome);
  const fertilized = fertilizerActive(area, now);
  const fertilizerBonus = fertilized
    ? (Number(area.fertilizerBonus) || FERTILIZER_CHANCE_BONUS) : 0;
  const chance = (preferred ? AGRO_UPGRADE_CHANCE_PREFERRED : AGRO_UPGRADE_CHANCE)
    + fertilizerBonus;
  return { chance: Math.min(1, chance), preferred, fertilized, fertilizerBonus };
}

// Colhe a área pronta: 3–7 frutos (o dobro no bioma certo), cada um
// rolando a chance de subir de nível. Pai nível 3 (raro) não sobe:
// cada sucesso vira +1 fruto raro extra.
export function harvestAgroArea(vault, areaUid, now = Date.now(), rng = Math.random) {
  normalizeAgroVault(vault);
  const area = findAgroArea(vault, areaUid);
  if (!area) return { ok: false, reason: "sem-area" };
  if (!area.crop) return { ok: false, reason: "vazia" };
  if (agroCropState(area, now).state !== "pronta")
    return { ok: false, reason: "crescendo" };
  const parent = area.crop.quality;
  const { chance, preferred, fertilized } = agroUpgradeChance(area, parent, now);
  const roll = () => Math.max(0, Math.min(0.999999, Number(rng()) || 0));
  let count = AGRO_HARVEST_MIN
    + Math.floor(roll() * (AGRO_HARVEST_MAX - AGRO_HARVEST_MIN + 1));
  if (preferred) count *= 2; // resultados 100% melhores
  const byQuality = { podre: 0, perfeito: 0, raro: 0 };
  let extraFromLevel3 = 0;
  for (let i = 0; i < count; i++) {
    const upgraded = roll() < chance;
    if (upgraded && FRUIT_LEVEL[parent] >= 3) {
      byQuality.raro += 2; // o fruto em si + o extra no lugar do nível
      extraFromLevel3++;
    } else if (upgraded) {
      byQuality[FRUIT_QUALITIES[FRUIT_LEVEL[parent]]]++; // nível seguinte
    } else {
      byQuality[parent]++;
    }
  }
  const total = byQuality.podre + byQuality.perfeito + byQuality.raro;
  for (const quality of FRUIT_QUALITIES) vault.fruits[quality] += byQuality[quality];
  area.crop = null;
  return {
    ok: true, area, parent, total, byQuality,
    preferred, fertilized, chance, extraFromLevel3,
  };
}

// Destruir 1 fruto perfeito do estoque vira 3 fertilizantes.
export function destroyPerfectFruit(vault) {
  normalizeAgroVault(vault);
  if ((vault.fruits.perfeito || 0) < 1) return { ok: false, reason: "sem-perfeito" };
  vault.fruits.perfeito--;
  vault.fertilizers += FERTILIZER_PER_PERFECT_FRUIT;
  return { ok: true, gained: FERTILIZER_PER_PERFECT_FRUIT, fertilizers: vault.fertilizers };
}

export function destroyRareFruit(vault) {
  normalizeAgroVault(vault);
  if ((vault.fruits.raro || 0) < 1) return { ok: false, reason: "sem-raro" };
  vault.fruits.raro--;
  vault.fertilizersPlus += FERTILIZER_PLUS_PER_RARE_FRUIT;
  return { ok: true, gained: FERTILIZER_PLUS_PER_RARE_FRUIT, fertilizersPlus: vault.fertilizersPlus };
}

// Usa 1 fertilizante numa área com cultivo: comum +5%, potencializado
// +10%, por 5min. Ativo não empilha nem consome outro.
export function useFertilizer(vault, areaUid, now = Date.now(), plus = false) {
  normalizeAgroVault(vault);
  const area = findAgroArea(vault, areaUid);
  if (!area) return { ok: false, reason: "sem-area" };
  if (!area.crop) return { ok: false, reason: "sem-cultivo" };
  if (fertilizerActive(area, now)) return { ok: false, reason: "ja-ativo" };
  const stock = plus ? "fertilizersPlus" : "fertilizers";
  if ((vault[stock] || 0) < 1) return { ok: false, reason: "sem-fertilizante" };
  vault[stock]--;
  area.fertilizerUntil = now + FERTILIZER_DURATION_MS;
  area.fertilizerBonus = plus ? FERTILIZER_PLUS_CHANCE_BONUS : FERTILIZER_CHANCE_BONUS;
  return { ok: true, area, fertilizerUntil: area.fertilizerUntil, bonus: area.fertilizerBonus };
}

// ===== Extratos (Ygor 2026-12-28): usa planta/fruto, então a bancada
// fica na Agroárea, não no Biolaboratório. Receita fechada por ele:
// 100 Mat + 1 fruto. Perfeito (Nv.2) faz o base: +25% em 2 cristais
// aleatórios da build por 3min de missão. Raro (Nv.3) faz o puro:
// +50% em todos os cristais por 3min de missão. Se os 100 são
// genéricos nos dois ficou em dúvida na proposta — aqui é Mat
// genérico nos dois, constante única pra ele corrigir.
export const EXTRACT_COST_MAT = 100;
export const EXTRACT_DURATION_MS = 3 * 60 * 1000;
export const EXTRACTS = {
  base: { label: "Extrato base", fruit: "perfeito", pct: 25, crystals: 2 },
  puro: { label: "Extrato puro", fruit: "raro", pct: 50, crystals: Infinity },
};
export const EXTRACT_KINDS = Object.keys(EXTRACTS);

export function normalizeExtracts(vault) {
  if (!vault.extracts || typeof vault.extracts !== "object" || Array.isArray(vault.extracts))
    vault.extracts = {};
  for (const kind of EXTRACT_KINDS)
    vault.extracts[kind] = intAtLeast0(vault.extracts[kind]);
  const active = vault.activeExtract;
  vault.activeExtract = active && EXTRACTS[active.kind]
    ? {
        kind: active.kind,
        crystalUids: Array.isArray(active.crystalUids)
          ? active.crystalUids.filter(uid => typeof uid === "string") : [],
        durationMs: EXTRACT_DURATION_MS,
      }
    : null;
  return vault;
}

// O que falta pra preparar, sem consumir nada: a tela mostra a falta
// em linguagem de jogador e o botão fica bloqueado.
export function canPrepareExtract(vault, kind) {
  normalizeAgroVault(vault);
  normalizeExtracts(vault);
  const recipe = EXTRACTS[kind];
  if (!recipe) return { ok: false, reason: "tipo-invalido", missing: [] };
  const missing = [];
  if ((vault.fruits[recipe.fruit] || 0) < 1)
    missing.push({ what: "fruto", fruit: recipe.fruit, need: 1, have: vault.fruits[recipe.fruit] || 0 });
  if ((Number(vault.mat) || 0) < EXTRACT_COST_MAT)
    missing.push({ what: "mat", need: EXTRACT_COST_MAT, have: Math.floor(Number(vault.mat) || 0) });
  return missing.length
    ? { ok: false, reason: "falta-ingrediente", missing }
    : { ok: true, missing: [] };
}

export function prepareExtract(vault, kind) {
  const check = canPrepareExtract(vault, kind);
  if (!check.ok) return check;
  const recipe = EXTRACTS[kind];
  vault.fruits[recipe.fruit]--;
  vault.mat -= EXTRACT_COST_MAT;
  vault.extracts[kind]++;
  return { ok: true, kind, extracts: vault.extracts[kind] };
}

// Ativa 1 extrato preparado pra próxima expedição. No base, os 2
// cristais são sorteados na ativação entre os da build (uids que a
// tela passa: mecha + armas equipadas) e ficam gravados — o efeito
// não ressorteia a cada snapshot. Sem cristal na build não ativa e
// não consome: extrato sem cristal não tem onde agir.
export function activateExtract(vault, kind, buildCrystalUids = [], rng = Math.random) {
  normalizeExtracts(vault);
  const recipe = EXTRACTS[kind];
  if (!recipe) return { ok: false, reason: "tipo-invalido" };
  if (vault.activeExtract) return { ok: false, reason: "ja-ativo" };
  if ((vault.extracts[kind] || 0) < 1) return { ok: false, reason: "sem-extrato" };
  const uids = [...new Set((buildCrystalUids || []).filter(uid => typeof uid === "string" && uid))];
  if (!uids.length) return { ok: false, reason: "sem-cristal" };
  let chosen = [];
  if (kind === "base") {
    const pool = [...uids];
    while (chosen.length < Math.min(recipe.crystals, pool.length)) {
      const i = Math.floor(Math.max(0, Math.min(0.999999, Number(rng()) || 0)) * pool.length);
      chosen.push(pool.splice(i, 1)[0]);
    }
  }
  vault.extracts[kind]--;
  vault.activeExtract = { kind, crystalUids: chosen, durationMs: EXTRACT_DURATION_MS };
  return { ok: true, kind, crystalUids: chosen };
}

// Multiplicador do extrato ativo num cristal: puro vale pra todos,
// base só nos sorteados. Sem extrato ativo, 1 (nada muda).
export function extractMultFor(vault, crystalUid) {
  const active = vault?.activeExtract;
  if (!active || !EXTRACTS[active.kind]) return 1;
  if (active.kind === "puro") return 1 + EXTRACTS.puro.pct / 100;
  return (active.crystalUids || []).includes(crystalUid)
    ? 1 + EXTRACTS.base.pct / 100 : 1;
}

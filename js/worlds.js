// worlds.js — mundos/planetas da expedição (design Ygor 2026-12-25/26).
// Módulo puro e testável: geração do planeta (código letra-número tipo
// K-7, 1 bioma principal + até 3 outros), valores derivados exibidos na
// tela de seleção, split do Mat por bioma, lista de mundos visitados
// (FORA do cofre — registro local separado, pra "Revisitar mundo"),
// condição de embarque da viagem e plano de extração em grupo.
// Dificuldade/recompensa/cultivo/anomalia são derivados simples dos
// biomas. A dificuldade ESCALA o inimigo (Ygor 2026-12-26: mundo
// extremamente difícil não pode morrer com um tiro).
import { BIOMES } from "./mapgen.js";

export const BIOME_KEYS = Object.keys(BIOMES);
export const BIOME_MAT_RATIO = 0.3; // 30% (dentro dos 25–35% do design)
export const SAVE_WORLD_MIN_WAVE = 12; // extrair com 12+ ondas salva o mundo
export const VISITED_WORLDS_KEY = "mbarge_visited_worlds";
export const VISITED_WORLDS_MAX = 24;

export const ANOMALY_NAMES = {
  1: "Ruínas com elite",
  2: "Espécime raro",
  3: "Cultivo guardado",
  4: "Mecha aliado caído"
};

// RNG determinístico (mesma família do mapgen) pra gerar/testar mundos.
export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ===== Valores derivados dos biomas (só exibição) =====
// Peso: bioma principal 60%, os outros dividem 40%.
function weightedBiomes(biomes) {
  const rest = biomes.length - 1;
  return biomes.map((id, i) => ({
    id, biome: BIOMES[id],
    weight: i === 0 ? (rest ? 0.6 : 1) : 0.4 / rest
  }));
}

// Escala do inimigo pela dificuldade do mundo (1..5), declarada:
// HP = 1 + (d-1)*45%  (Extrema 5 => 2,8x), dano = 1 + (d-1)*25%
// (Extrema => 2x). Baixa (1) fica como sempre foi.
export function difficultyScale(difficulty) {
  const d = clamp(Number(difficulty) || 1, 1, 5);
  return { hp: 1 + (d - 1) * 0.45, dmg: 1 + (d - 1) * 0.25 };
}

export function worldDerived(biomes) {
  const parts = weightedBiomes(biomes);
  let difficulty = 0, water = 0, caves = 0;
  for (const { biome, weight } of parts) {
    const maxLevel = Math.max(...biome.levels);
    // Terreno alto/sem rampa/caverna = monstros e travessia mais duros.
    difficulty += weight * clamp(
      1 + maxLevel * 0.55 + (biome.clamp ? 0 : 0.7) + biome.caves * 0.12
      + (1 - biome.slope) * 0.5, 1, 5);
    water += weight * (biome.lakes + biome.rivers * 1.5);
    caves += weight * biome.caves;
  }
  difficulty = Math.round(clamp(difficulty, 1, 5) * 10) / 10;
  const difficultyLabel = difficulty < 2 ? "Baixa"
    : difficulty < 3 ? "Média" : difficulty < 4 ? "Alta" : "Extrema";
  // Recompensa estimada acompanha a dificuldade (exibição, sem efeito).
  const reward = Math.round(clamp(60 + difficulty * 22 + caves * 4, 60, 200));
  const rewardLabel = reward < 110 ? "Baixa" : reward < 145 ? "Média"
    : reward < 175 ? "Alta" : "Muito alta";
  // Cultivo gosta de água por perto (lagos/rios do bioma).
  const cultivoChance = Math.round(clamp(25 + water * 3.2, 20, 85));
  // Anomalia comum: caverna/ruína puxa elite/mecha; água puxa espécime;
  // cultivo fértil puxa cultivo guardado.
  const anomalyScores = {
    1: 1 + caves * 0.9,
    2: 1 + water * 0.22,
    3: cultivoChance / 28,
    4: 0.7 + caves * 0.55
  };
  const anomalyType = Number(Object.entries(anomalyScores)
    .sort((a, b) => b[1] - a[1])[0][0]);
  return {
    difficulty, difficultyLabel,
    reward, rewardLabel,
    cultivoChance,
    anomalyType, anomalyName: ANOMALY_NAMES[anomalyType]
  };
}

// ===== Geração / normalização do mundo =====
export function isValidWorldCode(code) {
  return typeof code === "string" && /^[A-Z]-\d{1,2}$/.test(code);
}

export function normalizeWorld(raw) {
  if (!raw || typeof raw !== "object") return null;
  const seen = new Set();
  const biomes = (Array.isArray(raw.biomes) ? raw.biomes : [raw.mainBiome])
    .filter(id => BIOMES[id] && !seen.has(id) && seen.add(id))
    .slice(0, 4);
  if (!biomes.length) return null;
  const code = isValidWorldCode(raw.code) ? raw.code : "?-?";
  const planet = raw.planet && typeof raw.planet === "object" ? raw.planet : {};
  return {
    code,
    biomes,
    mainBiome: biomes[0],
    // Visual do planeta (sprites/planets/): índices sorteados na geração;
    // mundo antigo/sem visual ganha um derivado estável do código.
    // Receita completa do renderizador único (planet-render.js);
    // mundo antigo sem nuvens/desvio/seed ganha derivado estável
    // dos outros campos lá, mantendo a mesma cara no Revisitar.
    planet: {
      noise: clamp(Math.floor(Number(planet.noise)) || 0, 0, 27),
      light: clamp(Math.floor(Number(planet.light)) || 0, 0, 10),
      sphere: clamp(Math.floor(Number(planet.sphere)) || 0, 0, 2),
      hue: ((Math.floor(Number(planet.hue)) || 0) % 360 + 360) % 360,
      ...(planet.cloudNoise !== undefined
        ? { cloudNoise: clamp(Math.floor(Number(planet.cloudNoise)) || 0, 0, 27) } : {}),
      ...(planet.hueShift !== undefined
        ? { hueShift: clamp(Math.floor(Number(planet.hueShift)) || 0, -35, 35) } : {}),
      ...(planet.seed !== undefined
        ? { seed: Math.floor(Number(planet.seed)) || 0 } : {})
    },
    ...worldDerived(biomes)
  };
}

export function generateWorld(rng = Math.random, excludeCodes = new Set()) {
  let code;
  do {
    code = `${"ABCDEFGHIJKLMNOPQRSTUVWXYZ"[Math.floor(rng() * 26)]}-${1 + Math.floor(rng() * 99)}`;
  } while (excludeCodes.has(code));
  const pool = [...BIOME_KEYS];
  const pick = () => pool.splice(Math.floor(rng() * pool.length), 1)[0];
  const biomes = [pick()];
  // Principal + até 3 outros (0 outros é raro; o comum é 1–3).
  const others = rng() < 0.12 ? 0 : 1 + Math.floor(rng() * 3);
  for (let i = 0; i < others; i++) biomes.push(pick());
  return normalizeWorld({
    code, biomes,
    planet: {
      noise: Math.floor(rng() * 28),
      light: Math.floor(rng() * 11),
      sphere: Math.floor(rng() * 3),
      hue: Math.floor(rng() * 360),
      cloudNoise: Math.floor(rng() * 28),
      hueShift: Math.floor(rng() * 71) - 35,
      seed: Math.floor(rng() * 1e9)
    }
  });
}

export function generateWorldChoices(count = 3, rng = Math.random, excludeCodes = []) {
  const taken = new Set(excludeCodes);
  const out = [];
  for (let i = 0; i < count; i++) {
    const world = generateWorld(rng, taken);
    taken.add(world.code);
    out.push(world);
  }
  return out;
}

// Mundo de reserva (host antigo sem mundo / área de testes): só o bioma.
export function worldForBiome(biome) {
  return normalizeWorld({ code: "?-?", biomes: [biome] });
}

// ===== Mat por bioma =====
// De cada coleta de Mat, 30% vira material do bioma atual e o resto
// continua Mat genérico. Total preservado (arredonda a parte do bioma).
export function splitMat(amount, biome) {
  const total = Math.max(0, Math.floor(Number(amount) || 0));
  if (!total || !BIOMES[biome]) return { generic: total, biomeAmount: 0, biome: null };
  const biomeAmount = Math.round(total * BIOME_MAT_RATIO);
  return { generic: total - biomeAmount, biomeAmount, biome };
}

export function addMatToInventory(inventory, amount, biome) {
  if (!inventory) return splitMat(amount, biome);
  const split = splitMat(amount, biome);
  inventory.mat = (Number(inventory.mat) || 0) + split.generic;
  if (split.biomeAmount > 0) {
    inventory.biomeMat = inventory.biomeMat || {};
    inventory.biomeMat[split.biome] =
      (Number(inventory.biomeMat[split.biome]) || 0) + split.biomeAmount;
  }
  return split;
}

export function biomeMatTotal(biomeMat) {
  return Object.values(biomeMat || {})
    .reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0);
}

// Soma biomeMat de origem num destino (cofre), ignorando bioma inválido.
export function mergeBiomeMat(target, source) {
  const out = target && typeof target === "object" ? target : {};
  for (const [biome, value] of Object.entries(source || {})) {
    if (!BIOMES[biome]) continue;
    const amount = Math.max(0, Math.floor(Number(value) || 0));
    if (amount) out[biome] = (Number(out[biome]) || 0) + amount;
  }
  return out;
}

export function biomeMatEntries(biomeMat) {
  return Object.entries(biomeMat || {})
    .filter(([biome, value]) => BIOMES[biome] && Number(value) > 0)
    .map(([biome, value]) => ({ biome, name: BIOMES[biome].nome, amount: Number(value) }))
    .sort((a, b) => b.amount - a.amount);
}

// ===== Mundos visitados ("Revisitar mundo", fora do cofre) =====
export function shouldSaveWorld(wave) {
  return (Number(wave) || 0) >= SAVE_WORLD_MIN_WAVE;
}

export function parseVisitedWorlds(json) {
  try {
    const raw = typeof json === "string" ? JSON.parse(json) : json;
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    return raw.map(normalizeWorld)
      .filter(world => world && isValidWorldCode(world.code)
        && !seen.has(world.code) && seen.add(world.code))
      .slice(0, VISITED_WORLDS_MAX);
  } catch {
    return [];
  }
}

// Entra na lista só extraindo com 12+ ondas; revisitar e extrair de novo
// atualiza a posição (mais recente primeiro), sem duplicar o código.
export function upsertVisitedWorld(list, world, wave) {
  const current = parseVisitedWorlds(list);
  const normalized = normalizeWorld(world);
  if (!normalized || !isValidWorldCode(normalized.code) || !shouldSaveWorld(wave))
    return current;
  return [normalized, ...current.filter(item => item.code !== normalized.code)]
    .slice(0, VISITED_WORLDS_MAX);
}

// ===== Extração em grupo =====
// votes: { [id]: "leave" | "stay" }. Quem não votou fica.
// Host votando extrair = host encerrando: todo mundo extrai junto.
// Senão, quem votou extrair sai junto (subgrupo) e o resto fica.
// Depois de extrair, quem manda na sala (solo, host que ficou com o
// grupo ou novo host do subgrupo) pode escolher outro mundo direto da
// tela de extração, sem passar pelo lobby. Cliente que entra na sala
// de outro não escolhe: a escolha do host vale pro grupo.
export function canChooseWorldAfterExtraction(group, isHost) {
  if (!group || group.role === "solo" || group.role === "host") return true;
  return group.role === "stay" && !!isHost;
}

export function extractionPlan(players, votes = {}, hostId = "host") {
  const ids = (players || []).map(player => player.id);
  const hostLeaving = votes[hostId] === "leave";
  const leaving = hostLeaving ? [...ids]
    : ids.filter(id => votes[id] === "leave");
  const staying = ids.filter(id => !leaving.includes(id));
  return {
    leaving, staying,
    mode: !leaving.length ? "none"
      : !staying.length ? "all" : "subset",
    hostLeaving
  };
}

// ===== Embarque da viagem =====
// Embarcado = ator ativo (mecha ou piloto) sobre o convés da própria
// barcaça (regra atual de embarque: pular pra cima do footprint 6x8).
export function playerBoarded(player, barges) {
  if (!player || player.respawn > 0) return false;
  const barge = (barges || [])[player.base || 0] || (barges || [])[0];
  if (!barge) return false;
  const actor = player.mode === "pilot" ? player.pilot : player;
  if (!actor) return false;
  const overDeck = Math.abs(actor.x - barge.x) < (barge.w || 6) / 2
    && Math.abs(actor.y - barge.y) < (barge.d || 8) / 2;
  return overDeck && (!!actor.onBarge || (actor.z || 0) > 0.5);
}

export function boardingStatus(players, barges) {
  const boarded = [], waiting = [];
  for (const player of players || []) {
    (playerBoarded(player, barges) ? boarded : waiting)
      .push({ id: player.id, name: player.name || "Piloto" });
  }
  return {
    boarded, waiting,
    allBoarded: (players || []).length > 0 && waiting.length === 0
  };
}

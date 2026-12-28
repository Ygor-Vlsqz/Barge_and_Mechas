// resource-packs.js — pacotes ganhos por wave (Ygor 2026-12-28).
// Módulo puro: sorteio, normalização do save e abertura. O pacote fica
// fechado no estoque/cofre até abrir (ou trocar depois); abrir credita
// Mat genérico, material do bioma ou partes aleatórias da cor do pacote.
import { BIOMES } from "./mapgen.js";
import { MOB_PARTS, MOB_COLORS } from "./weapons.js";

// Regras do Ygor (2026-12-28): por wave, quem contribuiu com pelo
// menos 10 carcaças ganha pacote de recursos com 100% de chance —
// 50% pacote de 10, 35% de 50, 15% de 100. A cada 3 waves, chance
// extra de 50% do bônus (pacote de partes): se vier, vem pra
// todos (um sorteio só, compartilhado).
export const RESOURCE_PACK_CHANCE = 1; // pra quem contribuiu
export const PARTS_PACK_CHANCE = 0.5;  // extra a cada 3 waves
export const RESOURCE_PACK_VALUES = [10, 50, 100];
export const RESOURCE_PACK_WEIGHTS = [0.5, 0.35, 0.15];
export const PARTS_PACK_VALUES = [5, 10, 20];
export const PACK_MIN_CARCASSES = 10;

const pick = (list, rng) => list[Math.min(list.length - 1,
  Math.floor(Math.max(0, Math.min(0.999999, rng())) * list.length))];

let packSeq = 0;
const nextPackUid = () =>
  `pack#${Date.now().toString(36)}-${(++packSeq).toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;

export function normalizePack(raw) {
  if (!raw || typeof raw !== "object") return null;
  const uid = typeof raw.uid === "string" && raw.uid ? raw.uid : nextPackUid();
  if (raw.kind === "resource") {
    const amount = RESOURCE_PACK_VALUES.includes(Number(raw.amount))
      ? Number(raw.amount) : null;
    if (!amount) return null;
    if (raw.resource === "biome" && BIOMES[raw.biome])
      return { uid, kind: "resource", amount, resource: "biome", biome: raw.biome };
    return { uid, kind: "resource", amount, resource: "generic" };
  }
  if (raw.kind === "parts") {
    const amount = PARTS_PACK_VALUES.includes(Number(raw.amount))
      ? Number(raw.amount) : null;
    if (!amount || !MOB_COLORS.includes(raw.color)) return null;
    return { uid, kind: "parts", amount, color: raw.color };
  }
  return null;
}

export function normalizePacks(raw) {
  const seen = new Set();
  return (Array.isArray(raw) ? raw : []).map(normalizePack)
    .filter(pack => pack && !seen.has(pack.uid) && seen.add(pack.uid));
}

const roll01 = rng => Math.max(0, Math.min(0.999999, Number(rng()) || 0));
export function rollResourcePackValue(rng = Math.random) {
  let roll = roll01(rng);
  for (let i = 0; i < RESOURCE_PACK_VALUES.length; i++) {
    roll -= RESOURCE_PACK_WEIGHTS[i];
    if (roll < 0) return RESOURCE_PACK_VALUES[i];
  }
  return RESOURCE_PACK_VALUES[RESOURCE_PACK_VALUES.length - 1];
}

// Bônus a cada 3 waves: um sorteio só pra todo mundo — 50% de vir
// pacote de partes (5/10/20 de uma cor); se vier, vem pra todos
// (cada jogador recebe a cópia dele, com uid próprio).
export function rollWavePartsBonus({ wave, rng = Math.random } = {}) {
  const w = Math.floor(Number(wave) || 0);
  if (w < 3 || w % 3 !== 0) return null;
  if (roll01(rng) >= PARTS_PACK_CHANCE) return null;
  return { kind: "parts",
    amount: pick(PARTS_PACK_VALUES, rng),
    color: pick(MOB_COLORS, rng) };
}
export const partsBonusPackFor = bonus =>
  bonus ? normalizePack({ ...bonus }) : null;

// Sorteio do fim da wave pra UM jogador: pacote de recursos é
// 100% pra quem contribuiu com pelo menos 10 carcaças na wave
// (genérico ou do bioma, meio a meio). O extra de partes entra
// aqui só quando includeParts (uso avulso/teste); no jogo ele é
// sorteado uma vez pra todos via rollWavePartsBonus.
export function rollWavePacks({ wave, biome = null, rng = Math.random,
  carcasses = 0, includeParts = true } = {}) {
  const packs = [];
  const w = Math.floor(Number(wave) || 0);
  if (w < 1) return packs;
  if (Math.floor(Number(carcasses) || 0) >= PACK_MIN_CARCASSES) {
    const amount = rollResourcePackValue(rng);
    const biomePack = !!BIOMES[biome] && roll01(rng) < 0.5;
    packs.push(normalizePack(biomePack
      ? { kind: "resource", amount, resource: "biome", biome }
      : { kind: "resource", amount, resource: "generic" }));
  }
  if (includeParts) {
    const bonus = rollWavePartsBonus({ wave: w, rng });
    if (bonus) packs.push(partsBonusPackFor(bonus));
  }
  return packs.filter(Boolean);
}

export const PACK_COLOR_LABEL = {
  pink: "rosa", red: "vermelho", blue: "azul", green: "verde", orange: "laranja"
};

export function packLabel(pack) {
  const p = normalizePack(pack);
  if (!p) return "pacote";
  if (p.kind === "parts")
    return `pacote de ${p.amount} partes ${PACK_COLOR_LABEL[p.color] || p.color}`;
  return p.resource === "biome"
    ? `pacote de ${p.amount} material de ${BIOMES[p.biome]?.nome || p.biome}`
    : `pacote de ${p.amount} Mat`;
}

// Abre um pacote do estoque/cofre (target.packs) e credita o conteúdo
// no mesmo alvo (mat / biomeMat / mobParts). Não achou = não mexe.
export function openPack(target, uid, rng = Math.random) {
  if (!target || !Array.isArray(target.packs)) return null;
  const index = target.packs.findIndex(pack => pack?.uid === uid);
  if (index < 0) return null;
  const pack = normalizePack(target.packs[index]);
  if (!pack) return null;
  target.packs.splice(index, 1);
  if (pack.kind === "resource" && pack.resource === "generic") {
    target.mat = (Number(target.mat) || 0) + pack.amount;
    return { pack, gained: { mat: pack.amount },
      text: `+${pack.amount} Mat` };
  }
  if (pack.kind === "resource") {
    target.biomeMat = target.biomeMat && typeof target.biomeMat === "object"
      ? target.biomeMat : {};
    target.biomeMat[pack.biome] =
      (Number(target.biomeMat[pack.biome]) || 0) + pack.amount;
    return { pack, gained: { biomeMat: { [pack.biome]: pack.amount } },
      text: `+${pack.amount} material de ${BIOMES[pack.biome]?.nome || pack.biome}` };
  }
  // Partes: a quantidade do pacote, tipos sorteados (peso do drop
  // normal), todos na cor do pacote.
  target.mobParts = target.mobParts && typeof target.mobParts === "object"
    ? target.mobParts : {};
  const totalWeight = MOB_PARTS.reduce((sum, part) => sum + part.weight, 0);
  const gained = {};
  for (let i = 0; i < pack.amount; i++) {
    let roll = rng() * totalWeight;
    const part = MOB_PARTS.find(item => (roll -= item.weight) < 0)
      || MOB_PARTS[MOB_PARTS.length - 1];
    const key = `${part.id}:${pack.color}`;
    target.mobParts[key] = (Number(target.mobParts[key]) || 0) + 1;
    gained[key] = (gained[key] || 0) + 1;
  }
  const names = Object.fromEntries(MOB_PARTS.map(part => [part.id, part.name]));
  const text = Object.entries(gained)
    .map(([key, qty]) => `${qty}× ${names[key.split(":")[0]] || key} ${PACK_COLOR_LABEL[pack.color]}`)
    .join(", ");
  return { pack, gained: { mobParts: gained }, text };
}

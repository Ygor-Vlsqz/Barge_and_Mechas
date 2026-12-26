// Lapidação de cristais (design-potencias-cristais.md) — lógica pura,
// sem DOM. Só cristal no estoque (availableCrystals) pode ser
// lapidado/fundido; aplicado em arma/mecha ou reservado na fila de
// fabricação é recusado com motivo claro. Custos debitam vault.mat.
//
// Regras do design:
// - perfuração (máx. 2): remove SÓ a potência escolhida e abre um
//   furo "o" (encaixa pérola). NÃO cria pérola nem gema — são coisas
//   separadas (Ygor 2026-12-26). Pérola/gema vêm de outra origem:
//   TODO design — proposta: drop de anomalia ou diagrama de cortar
//   gemas; ainda não ligado a nenhuma fonte, sem regra fechada.
//   grantSocketedItem() abaixo é a porta de entrada dessa origem
//   futura; engaste segue funcionando com itens já existentes;
// - purificação (máx. 2): remove a potência pra sempre, slot vira "-"
//   e as outras ficam +5% melhores;
// - refino: amplia +5% ou remove outra potência; purificação+refino
//   somam no máximo +15% no total;
// - slot "o" aceita pérola, slot "-" aceita gema;
// - polimento: +30% e trava modificações pra sempre;
// - fusão: 3 da mesma cor viram a qualidade seguinte; 3 perfeitos de
//   cores quentes → Obsidiana, frias → Opala, secundárias → Opaco,
//   primárias → Ágata (variantes nascem rutiladas, potências novas);
// - berloque do piloto: 1 → +2 → +4 = 7 pérolas, cada uma valendo
//   50% em cada contexto (mecha/tiro/corpo a corpo).
//
// Assumidos aqui (Ygor ainda não fechou; fácil de ajustar):
// - custos em Mat abaixo, por qualidade; engastar/desengastar e
//   pôr/tirar pérola do berloque são grátis (o berloque em si é caro);
// - cores quentes = vermelho/laranja/amarelo, frias =
//   azul/verde/roxo;
// - refino removendo conta como purificação: slot "-", potência
//   perdida, +5% nas outras (respeitando o teto) e consome um dos
//   2 usos de purificação — sem isso o refino furaria o limite;
// - precedência na fusão de 3 perfeitos: mesma cor primeiro, depois
//   quentes/frias, depois primárias/secundárias (ex.: verde+verde+
//   roxo é fria → Opala, não secundária → Opaco);
// - polido trava tudo, inclusive engastar/desengastar e fundir;
// - pérola/gema engastada vale pela própria força herdada, sem
//   multiplicar de novo pelo powerMult do cristal hospedeiro;
// - cristal com pérola/gema engastada não funde (não destrói o item);
// - cristal não revelado não lapida (potências ainda desconhecidas).

import {
  CRYSTAL_COLORS, CRYSTAL_QUALITIES, CRYSTAL_QUALITY_RULE,
  POTENCY_LETTERS, POTENCY_CONTEXTS, colorsForQuality,
  normalizeCrystal, normalizeSocketedItem, normalizeVaultCrystals,
  crystalModCounters, crystalBonusPct, deriveCrystalPowerMult,
  nextCrystalUid, syncCrystalCounts, usedCrystalUids,
  LAPIDATION_BONUS_CAP_PCT
} from "./crystals.js";

// Custos assumidos em Mat, por qualidade do cristal (fusão: pela
// qualidade dos 3 cristais consumidos). Berloque: custo de cada
// estágio de desbloqueio (0→1, 1→3, 3→7 pérolas), bem caro.
export const LAPIDATION_COSTS = {
  perfuracao: { aspero: 30, perfeito: 60, rutilado: 120 },
  purificacao: { aspero: 25, perfeito: 50, rutilado: 100 },
  refino: { aspero: 20, perfeito: 40, rutilado: 80 },
  polimento: { aspero: 50, perfeito: 100, rutilado: 200 },
  fusao: { aspero: 40, perfeito: 90 },
  berloqueUnlock: [300, 600, 1200]
};
export const LAPIDATION_LIMITS = {
  perfuracao: 2, purificacao: 2, bonusCapPct: LAPIDATION_BONUS_CAP_PCT
};
export const BERLOQUE_STAGES = [0, 1, 3, 7];
export const BERLOQUE_CONTEXT_FACTOR = 0.5;
// Assumido: quentes/frias pra fusão de variantes.
export const FUSION_WARM_COLORS = ["vermelho", "laranja", "amarelo"];
export const FUSION_COLD_COLORS = ["azul", "verde", "roxo"];

const fail = (code, reason) => ({ ok: false, code, reason });
const round4 = n => Math.round(n * 10000) / 10000;

// ===== Cofre: pérolas, gemas e berloque =====
// vault.pearls / vault.gems: itens soltos com uid.
// vault.berloque: { slots: 0|1|3|7, pearls: [pérolas equipadas] }.
export function normalizeLapidationVault(vault) {
  normalizeVaultCrystals(vault);
  if (!Array.isArray(vault.pearls)) vault.pearls = [];
  if (!Array.isArray(vault.gems)) vault.gems = [];
  if (!vault.berloque || typeof vault.berloque !== "object" || Array.isArray(vault.berloque))
    vault.berloque = { slots: 0, pearls: [] };
  if (!Array.isArray(vault.berloque.pearls)) vault.berloque.pearls = [];
  // slots só nos estágios 0/1/3/7 (valor estranho desce pro estágio válido)
  const rawSlots = Math.max(0, Math.floor(Number(vault.berloque.slots) || 0));
  vault.berloque.slots = [...BERLOQUE_STAGES].reverse().find(s => s <= rawSlots) ?? 0;

  const socketedUids = new Set();
  for (const crystal of vault.crystalItems)
    for (const slot of crystal.slots)
      if (slot.socketed?.uid) socketedUids.add(slot.socketed.uid);

  const seen = new Set(socketedUids);
  const cleanList = (list, kind) => {
    const out = [];
    for (const raw of list) {
      const item = normalizeSocketedItem(raw);
      if (!item || item.kind !== kind) continue;
      // uid repetido (já engastado/no berloque/na lista) é duplicata
      // de save: descarta a cópia solta em vez de inventar item novo.
      if (item.uid && seen.has(item.uid)) continue;
      if (!item.uid) item.uid = nextItemUid(vault, kind, seen);
      seen.add(item.uid);
      out.push(item);
    }
    return out;
  };
  // Pérola equipada no berloque não fica também na lista solta, e o
  // excedente além dos slots volta pra lista (nada se perde).
  const berloquePearls = cleanList(vault.berloque.pearls, "perola");
  vault.berloque.pearls = berloquePearls.slice(0, vault.berloque.slots);
  vault.pearls = [...berloquePearls.slice(vault.berloque.slots),
    ...cleanList(vault.pearls, "perola")];
  vault.gems = cleanList(vault.gems, "gema");
  // Sequências de uid acompanham o que já existe no save.
  for (const uid of seen) {
    const match = /^(perola|gema)#(\d+)$/.exec(uid);
    if (!match) continue;
    const field = match[1] === "perola" ? "pearlSeq" : "gemSeq";
    vault[field] = Math.max(Number(vault[field]) || 0, Number(match[2]));
  }
  return vault;
}

function nextItemUid(vault, kind, seen = new Set()) {
  const field = kind === "perola" ? "pearlSeq" : "gemSeq";
  let uid;
  do {
    vault[field] = (Number(vault[field]) || 0) + 1;
    uid = `${kind}#${vault[field]}`;
  } while (seen.has(uid));
  return uid;
}

function charge(vault, cost) {
  if (!Number.isFinite(vault.mat) || vault.mat < cost)
    return fail("sem-mat", `Mat insuficiente: precisa de ${cost}, tem ${Math.floor(vault.mat || 0)}`);
  vault.mat -= cost;
  return null;
}

// Cristal lapidável: revelado e não polido. (Estar no estoque é
// checado nas operações, que têm o cofre.)
export function canLapidate(crystal) {
  const c = normalizeCrystal(crystal);
  if (c.polished)
    return fail("polido", "cristal polido não pode mais ser modificado");
  if (c.revealed === false)
    return fail("nao-revelado", "cristal ainda não revelado");
  return { ok: true };
}

// Acha o cristal no estoque disponível; aplicado/reservado recusa
// com motivo próprio. Devolve a referência viva em crystalItems.
function findStockCrystal(vault, uid) {
  normalizeLapidationVault(vault);
  if (usedCrystalUids(vault).has(uid))
    return fail("indisponivel",
      "cristal aplicado ou reservado na fabricação: tire do item antes de lapidar");
  const crystal = vault.crystalItems.find(c => c.uid === uid);
  if (!crystal)
    return fail("nao-encontrado", "cristal não está no estoque");
  const check = canLapidate(crystal);
  if (!check.ok) return check;
  return { ok: true, crystal };
}

// Persiste o cristal mexido normalizado (potencies derivada,
// powerMult recalculado dos contadores) e devolve a cópia gravada.
function commitCrystal(vault, crystal) {
  const index = vault.crystalItems.findIndex(c => c.uid === crystal.uid);
  const saved = normalizeCrystal(crystal, vault);
  if (index >= 0) vault.crystalItems[index] = saved;
  syncCrystalCounts(vault);
  return saved;
}

function letterSlot(crystal, slotIndex) {
  const slot = crystal.slots[slotIndex];
  if (!slot) return fail("slot-invalido", "esse espaço não existe neste cristal");
  if (!slot.letter)
    return fail("slot-vazio", "esse espaço já está vazio, sem potência pra remover");
  return { ok: true, slot };
}

// ===== Perfuração / purificação / refino / polimento =====
// Perfurar: remove só a potência e abre o furo redondo "o".
// Não nasce pérola/gema daqui (coisas separadas).
export function perforate(vault, uid, slotIndex) {
  const found = findStockCrystal(vault, uid);
  if (!found.ok) return found;
  const { crystal } = found;
  const counters = crystalModCounters(crystal);
  if (counters.perfuracao >= LAPIDATION_LIMITS.perfuracao)
    return fail("limite-perfuracao",
      `dá pra perfurar no máximo ${LAPIDATION_LIMITS.perfuracao} vezes o mesmo cristal`);
  const target = letterSlot(crystal, slotIndex);
  if (!target.ok) return target;
  const cost = LAPIDATION_COSTS.perfuracao[crystal.quality];
  const chargeError = charge(vault, cost);
  if (chargeError) return chargeError;
  crystal.slots[slotIndex] = { hole: "o", socketed: null };
  crystal.mods = { ...crystal.mods, perfuracao: counters.perfuracao + 1 };
  return { ok: true, cost, crystal: commitCrystal(vault, crystal) };
}

// Porta de entrada de pérola/gema nova. TODO design (Ygor): a origem
// ainda não foi fechada — proposta é drop de anomalia ou diagrama de
// cortar gemas. Nada no jogo chama isto ainda; quando a origem for
// decidida, ela entrega o item por aqui e o engaste já funciona.
export function grantSocketedItem(vault, { kind, color, quality, letter, powerMult = 1 } = {}) {
  if (kind !== "perola" && kind !== "gema")
    return fail("tipo-invalido", "item é pérola ou gema");
  if (!CRYSTAL_COLORS[color] || !CRYSTAL_QUALITIES.includes(quality)
    || !POTENCY_LETTERS.includes(letter))
    return fail("item-invalido", "cor, qualidade ou potência inválida");
  normalizeLapidationVault(vault);
  const item = {
    uid: nextItemUid(vault, kind), kind, color, quality, letter,
    powerMult: Number(powerMult) > 0 ? Number(powerMult) : 1
  };
  (kind === "perola" ? vault.pearls : vault.gems).push(item);
  return { ok: true, item };
}

export function purify(vault, uid, slotIndex) {
  const found = findStockCrystal(vault, uid);
  if (!found.ok) return found;
  const { crystal } = found;
  const counters = crystalModCounters(crystal);
  if (counters.purificacao >= LAPIDATION_LIMITS.purificacao)
    return fail("limite-purificacao",
      `dá pra purificar no máximo ${LAPIDATION_LIMITS.purificacao} vezes o mesmo cristal`);
  const target = letterSlot(crystal, slotIndex);
  if (!target.ok) return target;
  const cost = LAPIDATION_COSTS.purificacao[crystal.quality];
  const chargeError = charge(vault, cost);
  if (chargeError) return chargeError;
  crystal.slots[slotIndex] = { hole: "-", socketed: null };
  crystal.mods = { ...crystal.mods, purificacao: counters.purificacao + 1 };
  return { ok: true, cost, crystal: commitCrystal(vault, crystal) };
}

// refine(vault, uid, { mode: "amplify" }) ou
// refine(vault, uid, { mode: "remove", slotIndex }).
export function refine(vault, uid, { mode, slotIndex } = {}) {
  if (mode !== "amplify" && mode !== "remove")
    return fail("modo-invalido", `refino é "amplify" ou "remove", não "${mode}"`);
  const found = findStockCrystal(vault, uid);
  if (!found.ok) return found;
  const { crystal } = found;
  const counters = crystalModCounters(crystal);
  if (mode === "amplify" && crystalBonusPct(crystal) >= LAPIDATION_LIMITS.bonusCapPct)
    return fail("teto-bonus",
      `as potências já estão no máximo de +${LAPIDATION_LIMITS.bonusCapPct}% de melhora`);
  if (mode === "remove") {
    if (counters.purificacao >= LAPIDATION_LIMITS.purificacao)
      return fail("limite-purificacao",
        "esse cristal já foi purificado o máximo de vezes");
    const target = letterSlot(crystal, slotIndex);
    if (!target.ok) return target;
  }
  const cost = LAPIDATION_COSTS.refino[crystal.quality];
  const chargeError = charge(vault, cost);
  if (chargeError) return chargeError;
  if (mode === "amplify") {
    crystal.mods = {
      ...crystal.mods,
      refino: counters.refino + 1,
      refinoAmplificacoes: counters.refinoAmplificacoes + 1
    };
  } else {
    crystal.slots[slotIndex] = { hole: "-", socketed: null };
    crystal.mods = {
      ...crystal.mods,
      refino: counters.refino + 1,
      refinoAmplificacoes: counters.refinoAmplificacoes,
      purificacao: counters.purificacao + 1
    };
  }
  return { ok: true, cost, crystal: commitCrystal(vault, crystal) };
}

export function polish(vault, uid) {
  const found = findStockCrystal(vault, uid);
  if (!found.ok) return found;
  const { crystal } = found;
  const cost = LAPIDATION_COSTS.polimento[crystal.quality];
  const chargeError = charge(vault, cost);
  if (chargeError) return chargeError;
  crystal.mods = { ...crystal.mods, polimento: true };
  crystal.polished = true;
  return { ok: true, cost, crystal: commitCrystal(vault, crystal) };
}

// ===== Engastar / desengastar =====
// Slot "o" aceita pérola, slot "-" aceita gema. Grátis (assumido).
export function socket(vault, uid, slotIndex, itemUid) {
  const found = findStockCrystal(vault, uid);
  if (!found.ok) return found;
  const { crystal } = found;
  const slot = crystal.slots[slotIndex];
  if (!slot) return fail("slot-invalido", "esse espaço não existe neste cristal");
  if (slot.letter)
    return fail("slot-ocupado", "esse espaço ainda tem uma potência — remova ela antes de encaixar outra coisa");
  if (slot.socketed)
    return fail("slot-ocupado", `aqui já tem uma ${slot.socketed.kind === "gema" ? "gema" : "pérola"} encaixada`);
  const kind = slot.hole === "o" ? "perola" : "gema";
  const list = kind === "perola" ? vault.pearls : vault.gems;
  const index = list.findIndex(item => item.uid === itemUid);
  if (index < 0) {
    const wrongList = kind === "perola" ? vault.gems : vault.pearls;
    if (wrongList.some(item => item.uid === itemUid))
      return fail("tipo-errado",
        slot.hole === "o" ? "no furo redondo encaixa pérola, não gema"
          : "no espaço purificado encaixa gema, não pérola");
    return fail("nao-encontrado", `essa ${kind === "gema" ? "gema" : "pérola"} não está no seu estoque`);
  }
  const [item] = list.splice(index, 1);
  crystal.slots[slotIndex] = { hole: slot.hole, socketed: item };
  return { ok: true, cost: 0, crystal: commitCrystal(vault, crystal), item };
}

export function unsocket(vault, uid, slotIndex) {
  const found = findStockCrystal(vault, uid);
  if (!found.ok) return found;
  const { crystal } = found;
  const slot = crystal.slots[slotIndex];
  if (!slot) return fail("slot-invalido", "esse espaço não existe neste cristal");
  if (!slot.socketed)
    return fail("slot-vazio", "não tem nada encaixado aqui pra tirar");
  const item = slot.socketed;
  crystal.slots[slotIndex] = { hole: slot.hole, socketed: null };
  (item.kind === "perola" ? vault.pearls : vault.gems).push(item);
  return { ok: true, cost: 0, crystal: commitCrystal(vault, crystal), item };
}

// ===== Fusão =====
function fusionResult(crystals) {
  const [first] = crystals;
  if (crystals.some(c => c.quality !== first.quality))
    return fail("qualidades-diferentes", "fusão pede 3 cristais da mesma qualidade");
  const colors = crystals.map(c => c.color);
  if (colors.every(color => color === first.color)) {
    const next = CRYSTAL_QUALITIES[CRYSTAL_QUALITIES.indexOf(first.quality) + 1];
    if (!next)
      return fail("qualidade-maxima", "cristal rutilado já é a qualidade máxima");
    return { ok: true, color: first.color, quality: next };
  }
  if (first.quality !== "perfeito")
    return fail("combinacao-invalida",
      "cores diferentes só fundem sendo 3 perfeitos (quentes/frias/primárias/secundárias)");
  // Precedência assumida: quentes/frias antes de primárias/secundárias.
  if (colors.every(color => FUSION_WARM_COLORS.includes(color)))
    return { ok: true, color: "obsidiana", quality: "rutilado" };
  if (colors.every(color => FUSION_COLD_COLORS.includes(color)))
    return { ok: true, color: "opala", quality: "rutilado" };
  if (colors.every(color => CRYSTAL_COLORS[color].group === "primaria"))
    return { ok: true, color: "agata", quality: "rutilado" };
  if (colors.every(color => CRYSTAL_COLORS[color].group === "secundaria"))
    return { ok: true, color: "opaco", quality: "rutilado" };
  return fail("combinacao-invalida",
    "combinação sem fusão: precisa ser 3 quentes, 3 frias, 3 primárias ou 3 secundárias");
}

export function fuseCrystals(vault, uids, rng = Math.random) {
  if (!Array.isArray(uids) || uids.length !== 3 || new Set(uids).size !== 3)
    return fail("quantidade-invalida", "fusão pede exatamente 3 cristais diferentes");
  const crystals = [];
  for (const uid of uids) {
    const found = findStockCrystal(vault, uid);
    if (!found.ok) return found;
    if (found.crystal.slots.some(slot => slot.socketed))
      return fail("com-engaste",
        "cristal com pérola/gema engastada não funde: desengaste antes");
    crystals.push(found.crystal);
  }
  const result = fusionResult(crystals);
  if (!result.ok) return result;
  if (!colorsForQuality(result.quality).includes(result.color))
    return fail("combinacao-invalida", "cor resultante não existe nessa qualidade");
  const cost = LAPIDATION_COSTS.fusao[crystals[0].quality];
  const chargeError = charge(vault, cost);
  if (chargeError) return chargeError;
  vault.crystalItems = vault.crystalItems.filter(c => !uids.includes(c.uid));
  const rule = CRYSTAL_QUALITY_RULE[result.quality];
  const potencies = Array.from({ length: rule.potencies },
    () => POTENCY_LETTERS[Math.min(POTENCY_LETTERS.length - 1,
      Math.floor(rng() * POTENCY_LETTERS.length))]);
  const crystal = {
    uid: nextCrystalUid(vault), color: result.color, quality: result.quality,
    potencies, slots: potencies.map(letter => ({ letter })),
    powerMult: 1, mods: {}, revealed: true
  };
  vault.crystalItems.push(crystal);
  syncCrystalCounts(vault);
  return { ok: true, cost, crystal, consumed: [...uids] };
}

// ===== Berloque do piloto =====
export function berloqueUnlock(vault) {
  normalizeLapidationVault(vault);
  const stage = BERLOQUE_STAGES.indexOf(vault.berloque.slots);
  if (stage < 0 || stage >= BERLOQUE_STAGES.length - 1)
    return fail("berloque-completo", "berloque já está completo com 7 pérolas");
  const cost = LAPIDATION_COSTS.berloqueUnlock[stage];
  const chargeError = charge(vault, cost);
  if (chargeError) return chargeError;
  vault.berloque.slots = BERLOQUE_STAGES[stage + 1];
  return { ok: true, cost, berloque: vault.berloque };
}

export function berloqueSocket(vault, pearlUid) {
  normalizeLapidationVault(vault);
  if (vault.berloque.slots === 0)
    return fail("berloque-bloqueado", "berloque ainda não desbloqueado");
  if (vault.berloque.pearls.length >= vault.berloque.slots)
    return fail("berloque-cheio",
      `berloque cheio (${vault.berloque.slots} pérolas): desbloqueie o próximo estágio`);
  const index = vault.pearls.findIndex(item => item.uid === pearlUid);
  if (index < 0)
    return fail("nao-encontrado", `pérola ${pearlUid} não está no estoque`);
  const [item] = vault.pearls.splice(index, 1);
  vault.berloque.pearls.push(item);
  return { ok: true, cost: 0, berloque: vault.berloque, item };
}

export function berloqueUnsocket(vault, pearlUid) {
  normalizeLapidationVault(vault);
  const index = vault.berloque.pearls.findIndex(item => item.uid === pearlUid);
  if (index < 0)
    return fail("nao-encontrado", `pérola ${pearlUid} não está no berloque`);
  const [item] = vault.berloque.pearls.splice(index, 1);
  vault.pearls.push(item);
  return { ok: true, cost: 0, berloque: vault.berloque, item };
}

// ===== Força e efeitos =====
export const crystalPowerMult = crystal => deriveCrystalPowerMult(crystal);

// Potências que valem de verdade: naturais presentes (com o
// powerMult do cristal) + engastadas (com cor/qualidade/força
// próprias). pct é o valor em pontos percentuais (ex.: 33 × 1,15).
export function effectivePotencies(crystal) {
  const c = normalizeCrystal(crystal);
  const out = [];
  c.slots.forEach((slot, slotIndex) => {
    if (slot.letter) {
      out.push({
        letter: slot.letter, color: c.color, quality: c.quality,
        powerMult: c.powerMult, source: "natural", slotIndex,
        pct: round4(CRYSTAL_QUALITY_RULE[c.quality].pct * c.powerMult)
      });
    } else if (slot.socketed) {
      const item = slot.socketed;
      out.push({
        letter: item.letter, color: item.color, quality: item.quality,
        powerMult: item.powerMult, source: item.kind, slotIndex,
        pct: round4(CRYSTAL_QUALITY_RULE[item.quality].pct * item.powerMult)
      });
    }
  });
  return out;
}

// Mapa cor → letra → contexto → chave de efeito, SÓ onde a potência
// da proposta v2 é percentual direto e incondicional. Fora do mapa
// (null/ausente): efeito especial, condicional, contagem ou sem % no
// texto — fica pra quando o Ygor fechar a tabela. Sinais: "cone" e
// "reload" positivos = mais fechado / mais rápido; "critChance" é em
// pontos percentuais; "damageReduction"/"allyDamageReduction"
// positivos = menos dano recebido.
export const POTENCY_EFFECT_KEYS = {
  amarelo: {
    a: { mech: "skillDmg", ranged: "dmg", melee: "thrownDmg" },
    c: { mech: "skillArea", ranged: "cone", melee: "meleeArc" },
    d: { mech: "eliteDmg", ranged: "eliteDmg", melee: "eliteDmg" },
    e: { mech: "skillRange", ranged: "range", melee: "meleeRange" }
  },
  vermelho: {
    a: { mech: "moveSpeed", ranged: "fireRate", melee: "attackSpeed" },
    b: { mech: "carryMoveSpeed", ranged: "projectileSpeed", melee: "meleeRecovery" },
    c: { mech: "energyRegen", ranged: "reload", melee: "guardMoveSpeed" },
    d: { mech: "mobilityCooldownRecovery", ranged: "swapSpeed", melee: "comboSpeed" },
    e: { mech: "mechEnterExitSpeed", ranged: "firstShotSpeed", melee: "meleeLunge" }
  },
  azul: {
    a: { mech: "hp", ranged: "mag", melee: "guardBar" },
    b: { mech: "energy", ranged: "projectiles", melee: "guardBlock" },
    c: { mech: "carry", ranged: "reloadAmmoBonus", melee: "guardArc" },
    d: { mech: "summonDuration", ranged: "ammoSaveChance", melee: "guardRegen" },
    e: { mech: "pickupRadius", ranged: "explosionArea", melee: "meleeKnockback" }
  },
  verde: {
    a: { mech: "hpRegen", ranged: "energyOnHit" },
    b: { mech: "shieldRegen", ranged: "killMagRefund", melee: "killGuardRefund" },
    c: { mech: "buffDuration", ranged: "statusDmg" },
    d: { mech: "cropYield", ranged: "matYield" }
  },
  laranja: {
    e: { mech: "allyMoveSpeed" }
  },
  roxo: {
    a: { mech: "critChance", ranged: "critChance", melee: "critChance" },
    b: { mech: "critDmg", ranged: "critDmg", melee: "critDmg" }
  },
  obsidiana: {
    a: { ranged: "specialDmg", melee: "specialDmg" },
    b: { mech: "signatureSkillDmg", ranged: "specialModeDmg", melee: "chargedDmg" },
    c: { ranged: "specialTriggerRate", melee: "specialTriggerRate" },
    d: { mech: "specialDuration", ranged: "specialEffectDuration", melee: "specialEffectDuration" }
  },
  opala: {
    a: { mech: "shieldHpPct" },
    b: { mech: "allyDamageReduction" },
    c: { mech: "damageReduction", ranged: "damageReduction", melee: "damageReduction" },
    e: { mech: "bargeShieldRegen" }
  },
  opaco: {
    b: { mech: "pickupRadius", ranged: "aimAssistRange", melee: "aimAssist" },
    c: { mech: "carcassProcessSpeed", melee: "weaponSwapSpeed" },
    e: { ranged: "mag" }
  }
  // agata: tudo dobra-regra/especial na proposta v2, sem % direto.
};

function aggregateEffects(entries, context) {
  const out = {};
  if (!POTENCY_CONTEXTS.includes(context)) return out;
  for (const entry of entries) {
    const key = POTENCY_EFFECT_KEYS[entry.color]?.[entry.letter]?.[context];
    if (!key) continue;
    out[key] = round4((out[key] || 0) + entry.pct);
  }
  return out;
}

// Soma os % por chave dos cristais dados, no contexto dado
// ("mech" | "ranged" | "melee"). Duplicatas somam cheio.
export function computeCrystalEffects(crystals, context) {
  return aggregateEffects(
    (crystals || []).flatMap(crystal => effectivePotencies(crystal)), context);
}

// Pérolas do berloque valem 50% em cada contexto, sempre ativas.
export function berloqueEffects(vault, context) {
  normalizeLapidationVault(vault);
  return aggregateEffects(vault.berloque.pearls.map(item => ({
    letter: item.letter, color: item.color,
    pct: round4(CRYSTAL_QUALITY_RULE[item.quality].pct
      * item.powerMult * BERLOQUE_CONTEXT_FACTOR)
  })), context);
}

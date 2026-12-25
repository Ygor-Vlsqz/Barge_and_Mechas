// Pacote A (v0.203): regras puras do arsenal/fabricação/desmanche e do
// dano flutuante crítico. Sem DOM aqui: dá pra testar headless e o
// game.js só desenha o resultado.

import { normalizeCrystal, returnCrystals } from "./crystals.js";

export const CRYSTAL_BONUS = { aspero: 0.03, perfeito: 0.06, rutilado: 0.12 };
export const GLAND_BONUS = { apatica: 0.02, perfeita: 0.04, mutagenica: 0.06 };
export const CRYSTAL_QUALITIES = ["aspero", "perfeito", "rutilado"];

// Capacidade de cristais por tamanho da arma, decidida por Ygor em
// 2026-12-25: pequena 1, média 2, grande 3; exaltada (X) não tem
// cristal próprio — usa os cristais do mecha.
export const WEAPON_CRYSTAL_CAPACITY = { P: 1, S: 1, M: 2, L: 3, X: 0 };
export function weaponCrystalCapacity(defOrSize) {
  const size = typeof defOrSize === "string" ? defOrSize : defOrSize?.size;
  return WEAPON_CRYSTAL_CAPACITY[size] ?? 1;
}
export function canApplyCrystalToCopy(def, copy) {
  return !!copy && (copy.crystals || []).length < weaponCrystalCapacity(def);
}
export function applyCrystalToCopy(def, copy, crystal) {
  if (!canApplyCrystalToCopy(def, copy) || !crystal) return false;
  copy.crystals = [...(copy.crystals || []), crystal];
  return true;
}
// "+" verdinho só onde há melhoramento de verdade (Ygor 2026-12-25):
// sem melhoramento, nenhum "+0%".
// Capacidade de cristais do MECHA por footprint (design 2026-12-22):
// pequeno (1x1) 2, médio (2x2) 4, grande (3x3) 6. Roamer 2x2 → 4,
// Juggler 3x3 → 6 (tamanhos corrigidos por Ygor em 2026-12-25).
export const MECH_CRYSTAL_HP_BONUS = { aspero: 0.02, perfeito: 0.04, rutilado: 0.08 };
export function mechCrystalCapacity(mechOrTiles) {
  const tiles = typeof mechOrTiles === "number" ? mechOrTiles
    : (mechOrTiles?.size?.w || 1);
  return tiles >= 3 ? 6 : tiles === 2 ? 4 : 2;
}
// Excedente de cristal no mecha volta pro estoque e o bônus de HP dele
// sai junto (nunca some). Idempotente.
export function trimMechCrystals(vault, mechs) {
  vault.mechCrystals = vault.mechCrystals || {};
  vault.mechBonus = vault.mechBonus || {};
  for (const [mechType, list] of Object.entries(vault.mechCrystals)) {
    if (!Array.isArray(list)) { vault.mechCrystals[mechType] = []; continue; }
    const capacity = mechCrystalCapacity(mechs?.[mechType]);
    if (list.length <= capacity) continue;
    const excess = list.slice(capacity);
    vault.mechCrystals[mechType] = list.slice(0, capacity);
    const bonus = vault.mechBonus[mechType] || (vault.mechBonus[mechType] = {});
    for (const c of excess)
      bonus.hp = Math.max(0, Math.round(
        ((bonus.hp || 0) - (MECH_CRYSTAL_HP_BONUS[c?.quality] || 0)) * 1e6) / 1e6);
    returnCrystals(vault, excess);
  }
  return vault;
}
export function improvementText(bonusFraction) {
  const pct = Math.round((Number(bonusFraction) || 0) * 100);
  return pct > 0 ? `+${pct}%` : "";
}

// Ícone próprio por recurso. Não há sprite de recurso no projeto
// (sprites/hud só tem botões), então emoji consistente em todo lugar.
export const RESOURCE_ICONS = {
  mat: "📦", crystal: "💎", gland: "🧬", fragment: "📐",
  part: "🧩", fruit: "🍎", relic: "🏺", planetary: "🪨"
};

// A arma cabe na config escolhida? Vale tamanho + tipo de alguma
// composição da config (ex.: Juggler A aceita 2×M ou 1×L). Não olha
// quantos slots já estão ocupados: a lista é de armas compatíveis,
// equipar continua barrado quando a config está cheia.
export function weaponFitsConfig(def, config) {
  if (!def || !config) return false;
  const kinds = config.weaponKind || ["ranged", "melee"];
  if (!kinds.includes(def.kind || "ranged")) return false;
  const compositions = Array.isArray(config.compositions)
    ? config.compositions
    : [{ slots: config.slots ?? 1, weaponSize: config.weaponSize || ["S"] }];
  return compositions.some(comp =>
    (comp.slots ?? 0) > 0 && ((comp.weaponSize || []).includes(def.size)
      || (def.size === "P" && (comp.weaponSize || []).includes("S")))); // P cabe em S
}

// Contador do quadrinho do arsenal: disponível/total (4/4 → 3/4 ao equipar).
export function copyCounter(owned, equipped) {
  const total = Math.max(0, owned | 0);
  const free = Math.max(0, Math.min(total, total - (equipped | 0)));
  return { free, total, text: `${free}/${total}` };
}

// Escolha de cristais da fabricação: lista de qualidades escolhida pelo
// jogador, até a capacidade da arma (sem glândula). Valida contra o
// estoque sem mexer nele.
export function crystalSelectionOk(selected, bag, capacity = 3) {
  if (!Array.isArray(selected) || selected.length > capacity) return false;
  const need = {};
  for (const quality of selected) {
    if (!CRYSTAL_QUALITIES.includes(quality)) return false;
    need[quality] = (need[quality] || 0) + 1;
    if (need[quality] > (bag?.[quality] || 0)) return false;
  }
  return true;
}

export function takeCrystals(bag, selected, capacity = 3) {
  if (!crystalSelectionOk(selected, bag, capacity)) return null;
  for (const quality of selected) bag[quality]--;
  return [...selected];
}

// Crítico: mantém a cor do dano, só ganha "!" por nível (1..3).
export const critSuffix = level =>
  "!".repeat(Math.max(0, Math.min(3, Math.floor(Number(level) || 0))));
export const damageFxText = (amount, critLevel = 0) =>
  `${Math.round(amount)}${critSuffix(critLevel)}`;

// ===== Cópias únicas de arma (Ygor 2026-12-25) =====
// Cada cópia é um item próprio: uid estável, cristais/glândulas dela e
// bônus dela. O loadout guarda { id, copy: uid }; formato antigo
// (string com o id) migra escolhendo uma cópia livre daquela arma.
export function copyBonus(copy) {
  if (!copy) return 0;
  let bonus = Number(copy.legacyBonus) || 0;
  for (const c of copy.crystals || [])
    bonus += CRYSTAL_BONUS[typeof c === "string" ? c : c?.quality] || 0;
  for (const q of copy.glands || []) bonus += GLAND_BONUS[q] || 0;
  return Math.round(bonus * 1e6) / 1e6;
}
export function nextCopyUid(vault, weaponId) {
  vault.weaponCopySeq = (Number(vault.weaponCopySeq) || 0) + 1;
  return `${weaponId}#${vault.weaponCopySeq}`;
}
export function syncWeaponBonus(vault) {
  vault.weaponBonus = vault.weaponBonus || {};
  for (const [id, copies] of Object.entries(vault.weaponCopies || {}))
    vault.weaponBonus[id] = Math.round(
      copies.reduce((sum, copy) => sum + copyBonus(copy), 0) * 1e6) / 1e6;
  return vault.weaponBonus;
}
// Normaliza cópias + loadouts sem perder arma/cristal:
// - cópia antiga sem registro vira cópia sem cristal (não inventa);
// - bônus antigo sem dono (weaponBonus maior que a soma dos registros)
//   fica como legacyBonus da primeira cópia, pra não sumir da expedição;
// - loadout antigo (string) ganha uma cópia; a mesma cópia pode estar
//   em mechas e configs diferentes (ele não usa dois mechas ao mesmo
//   tempo, Ygor 2026-12-25), mas nunca duplicada dentro da MESMA
//   config, que é a que vai pra expedição.
export function normalizeVaultWeapons(vault, known = () => true, weaponDefOf = null) {
  vault.arsenal = vault.arsenal && typeof vault.arsenal === "object" ? vault.arsenal : {};
  vault.weaponCopies = vault.weaponCopies && typeof vault.weaponCopies === "object"
    && !Array.isArray(vault.weaponCopies) ? vault.weaponCopies : {};
  vault.weaponBonus = vault.weaponBonus || {};
  vault.loadouts = vault.loadouts && typeof vault.loadouts === "object" ? vault.loadouts : {};
  for (const id of Object.keys(vault.arsenal)) if (!known(id)) delete vault.arsenal[id];
  for (const id of Object.keys(vault.weaponCopies)) if (!known(id)) delete vault.weaponCopies[id];
  for (const id of Object.keys(vault.weaponBonus)) if (!known(id)) delete vault.weaponBonus[id];
  const seenUids = new Set();
  for (const [id, ownedRaw] of Object.entries(vault.arsenal)) {
    const owned = Math.max(0, Math.floor(Number(ownedRaw) || 0));
    vault.arsenal[id] = owned;
    let copies = (Array.isArray(vault.weaponCopies[id]) ? vault.weaponCopies[id] : [])
      .filter(copy => copy && typeof copy === "object")
      .map(copy => ({
        uid: typeof copy.uid === "string" && copy.uid && !seenUids.has(copy.uid)
          ? copy.uid : nextCopyUid(vault, id),
        crystals: (Array.isArray(copy.crystals) ? copy.crystals : [])
          .map(raw => normalizeCrystal(raw, vault)),
        glands: Array.isArray(copy.glands) ? [...copy.glands] : [],
        paid: copy.paid && typeof copy.paid === "object" ? copy.paid : null,
        ...(Number(copy.legacyBonus) ? { legacyBonus: Number(copy.legacyBonus) } : {})
      }));
    copies.forEach(copy => { // uid repetido no save ganha uid novo
      if (seenUids.has(copy.uid)) copy.uid = nextCopyUid(vault, id);
      seenUids.add(copy.uid);
    });
    // Cópia além do possuído sai, mas cristal dela volta pro estoque.
    for (const extraCopy of copies.slice(owned))
      returnCrystals(vault, extraCopy.crystals || []);
    copies = copies.slice(0, owned);
    while (copies.length < owned)
      copies.push({ uid: nextCopyUid(vault, id), crystals: [], glands: [], paid: null });
    // Capacidade por tamanho (Ygor 2026-12-25): cristal excedente de
    // cópia antiga volta pro estoque com cor/potências, nunca some, e
    // o bônus dele sai do total (senão voltaria como legacyBonus).
    const def = typeof weaponDefOf === "function" ? weaponDefOf(id) : null;
    if (def) {
      const capacity = weaponCrystalCapacity(def);
      let excessBonus = 0;
      for (const copy of copies) {
        if ((copy.crystals || []).length <= capacity) continue;
        const excess = copy.crystals.slice(capacity);
        copy.crystals = copy.crystals.slice(0, capacity);
        excessBonus += excess.reduce(
          (sum, c) => sum + (CRYSTAL_BONUS[c?.quality] || 0), 0);
        returnCrystals(vault, excess);
      }
      if (excessBonus > 0 && Number(vault.weaponBonus[id]))
        vault.weaponBonus[id] = Math.max(0, Math.round(
          (vault.weaponBonus[id] - excessBonus) * 1e6) / 1e6);
    }
    // Bônus antigo sem registro: preserva na primeira cópia.
    const recorded = copies.reduce((sum, copy) => sum + copyBonus(copy), 0);
    const orphan = Math.round(((vault.weaponBonus[id] || 0) - recorded) * 1e6) / 1e6;
    if (orphan > 0 && copies.length)
      copies[0].legacyBonus = Math.round(((copies[0].legacyBonus || 0) + orphan) * 1e6) / 1e6;
    vault.weaponCopies[id] = copies;
  }
  for (const id of Object.keys(vault.weaponCopies))
    if (!(id in vault.arsenal)) vault.weaponCopies[id] = [];
  for (const mechType of Object.keys(vault.loadouts)) {
    if (!Array.isArray(vault.loadouts[mechType])) { delete vault.loadouts[mechType]; continue; }
    vault.loadouts[mechType] = vault.loadouts[mechType].map(loadout => {
      if (!Array.isArray(loadout)) return [];
      const used = new Set(); // trava só dentro desta config
      const out = [];
      for (const entry of loadout) {
        const id = typeof entry === "string" ? entry : entry?.id;
        if (!id || !known(id)) continue;
        const copies = vault.weaponCopies[id] || [];
        let copy = copies.find(c => c.uid === entry?.copy && !used.has(c.uid))
          || copies.find(c => !used.has(c.uid));
        if (!copy) continue; // sem cópia fora desta config: não duplica nela
        used.add(copy.uid);
        out.push({ id, copy: copy.uid });
      }
      return out;
    });
  }
  syncWeaponBonus(vault);
  return vault;
}
export function findCopy(vault, weaponId, uid) {
  return (vault.weaponCopies?.[weaponId] || []).find(copy => copy.uid === uid) || null;
}
export function copyEquippedPlaces(vault, uid) {
  const places = [];
  for (const [mechType, loadouts] of Object.entries(vault.loadouts || {}))
    for (let i = 0; i < (loadouts || []).length; i++)
      if ((loadouts[i] || []).some(entry => entry?.copy === uid))
        places.push({ mechType, configIndex: i });
  return places;
}
export function copyEquippedAt(vault, uid) {
  return copyEquippedPlaces(vault, uid)[0] || null;
}
export function copyInConfig(vault, mechType, configIndex, uid) {
  return (vault.loadouts?.[mechType]?.[configIndex] || [])
    .some(entry => entry?.copy === uid);
}
// Equipar com TODAS as regras reais (hangar e Arsenal): a arma tem que
// caber no tamanho/tipo/composição da config (weaponFitsConfig +
// canFitWeapons injetado de weapons.js pra não criar ciclo) e a cópia
// tem que existir e não estar já NESTA config (em outro mecha/config
// pode, ele não usa dois mechas ao mesmo tempo). Config trancada NÃO barra aqui: no
// Arsenal já dava pra equipar em config trancada, comportamento mantido.
export function equipCopyChecked(vault, mechType, configIndex, def, uid, config, canFitWeapons) {
  if (!def || !config) return { ok: false, reason: "sem-config" };
  if (!weaponFitsConfig(def, config)) return { ok: false, reason: "nao-cabe" };
  const loadout = vault.loadouts?.[mechType]?.[configIndex] || [];
  const ids = loadout.map(e => typeof e === "string" ? e : e?.id).filter(Boolean);
  if (typeof canFitWeapons === "function" && !canFitWeapons([...ids, def.id], config))
    return { ok: false, reason: "nao-cabe" };
  return equipWeaponCopy(vault, mechType, configIndex, def.id, uid);
}
export function equipWeaponCopy(vault, mechType, configIndex, weaponId, uid) {
  const copy = findCopy(vault, weaponId, uid);
  if (!copy) return { ok: false, reason: "sem-copia" };
  if (copyInConfig(vault, mechType, configIndex, uid))
    return { ok: false, reason: "ja-nesta-config" };
  vault.loadouts[mechType] = vault.loadouts[mechType] || [];
  const loadout = vault.loadouts[mechType][configIndex] || (vault.loadouts[mechType][configIndex] = []);
  loadout.push({ id: weaponId, copy: uid });
  return { ok: true };
}

// Desmanche de UMA cópia de arma. Muta o cofre e devolve o resumo.
// - Cópia com registro (fabricada a partir do Pacote A, ou que recebeu
//   cristal no arsenal): devolve os cristais/glândulas dela, o Mat e as
//   partes exatas pagas (cor incluída), e tira o bônus dela do total.
// - Cópia antiga sem registro: o save atual não guarda o que foi nela,
//   então devolve Mat + partes da receita (cor da receita quando ela
//   define; senão a cor determinística da arma) e NÃO inventa cristal:
//   bônus antigo continua no cofre pras outras cópias.
// A última cópia da pistola inicial não desmancha (o cofre a repõe ao
// abrir, viraria Mat infinito). Cópia equipada (pode estar em vários
// mechas/configs) sai de todas as configs ao desmanchar — a interface
// avisa onde ela estava antes de confirmar.
export function dismantleWeaponCopy(vault, def, recipe, fallbackColor, uid = null) {
  const owned = vault.arsenal?.[def.id] || 0;
  if (!def || owned <= 0) return { ok: false, reason: "sem-copia" };
  if (def.id === "blaster-a" && owned <= 1)
    return { ok: false, reason: "ultima-inicial" };
  const removedFrom = uid ? copyEquippedPlaces(vault, uid) : [];

  const copies = Array.isArray(vault.weaponCopies?.[def.id])
    ? vault.weaponCopies[def.id] : [];
  const recordIndex = uid ? copies.findIndex(copy => copy.uid === uid)
    : copies.length - 1;
  if (uid && recordIndex < 0) return { ok: false, reason: "sem-copia" };
  const record = recordIndex >= 0 ? copies[recordIndex] : null;

  const crystals = [...(record?.crystals || [])];
  const glands = [...(record?.glands || [])];
  const mat = record?.paid?.mat ?? recipe.mat;
  const parts = record?.paid?.parts?.length
    ? record.paid.parts.map(part => ({ ...part }))
    : recipe.parts.map(need => ({
        part: need.part, qty: need.qty, color: need.color || fallbackColor
      }));

  vault.arsenal[def.id] = owned - 1;
  if (record) copies.splice(recordIndex, 1);
  if (uid) for (const loadouts of Object.values(vault.loadouts || {}))
    for (let i = 0; i < (loadouts || []).length; i++)
      if (Array.isArray(loadouts[i]))
        loadouts[i] = loadouts[i].filter(entry => entry?.copy !== uid);
  vault.mat = (vault.mat || 0) + mat;
  vault.mobParts = vault.mobParts || {};
  for (const part of parts) {
    const key = `${part.part}:${part.color}`;
    vault.mobParts[key] = (vault.mobParts[key] || 0) + part.qty;
  }
  returnCrystals(vault, crystals);
  vault.glands = vault.glands || {};
  for (const quality of glands)
    vault.glands[quality] = (vault.glands[quality] || 0) + 1;

  // O bônus da cópia desmanchada sai junto (cristais dela + legacyBonus
  // dela, se houver); bônus antigo sem dono continua com as cópias que
  // sobraram, sem sumir nem ser inventado como cristal.
  if (vault.weaponCopies?.[def.id]) {
    const orphan = Math.round(((vault.weaponBonus?.[def.id] || 0)
      - copies.reduce((sum, copy) => sum + copyBonus(copy), 0)
      - (record ? copyBonus(record) : 0)) * 1e6) / 1e6;
    if (orphan > 0 && copies.length)
      copies[0].legacyBonus = Math.round(
        ((copies[0].legacyBonus || 0) + orphan) * 1e6) / 1e6;
    syncWeaponBonus(vault);
    if (orphan > 0 && !copies.length)
      vault.weaponBonus[def.id] = orphan;
  }

  return {
    ok: true, legacy: !record, paidKnown: !!record?.paid, removedFrom,
    returned: { mat, parts, crystals, glands }
  };
}

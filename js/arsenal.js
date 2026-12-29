// Pacote A (v0.203): regras puras do arsenal/fabricação/desmanche e do
// dano flutuante crítico. Sem DOM aqui: dá pra testar headless e o
// game.js só desenha o resultado.

import { catIcon } from "./category-icons.js";
import { normalizeCrystal, returnCrystals, nextCrystalUid,
  syncCrystalCounts, CRYSTAL_QUALITY_RULE, POTENCY_LETTERS,
  rollPotencyPct } from "./crystals.js";
import { GLAND_COPY_BONUS, glandQualityOf, returnGlands,
  glandPilotCount } from "./glands.js";

// Bônus genérico de cristal por qualidade ACABOU (Ygor
// 2026-12-28): cristal vale só pelas potências que tem nele, no
// valor guardado em cada uma. Constante zerada só pra leitura
// antiga não quebrar; nada soma isso mais.
export const CRYSTAL_BONUS = { aspero: 0, perfeito: 0, rutilado: 0 };
// Bônus por nível novo (apática/mutagênica/evoluída): mesmos
// valores de antes da migração das glândulas (Ygor 2026-12-28).
export const GLAND_BONUS = GLAND_COPY_BONUS;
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

// Aplicar cristal em arma pronta é MODIFICAÇÃO com tempo (Ygor
// 2026-12-28): 1h por trabalho (a proposta não tem tempo por
// qualidade), na fila limitada pelos pilotos desbloqueados —
// 1 executando, o resto esperando, vagas = pilotos. Durante o
// trabalho a arma SAI do mecha (todas as configs) e fica "em
// melhoramento": não equipa, não desmancha, cristal só vale
// quando termina.
//
// Tirar cristal equipado (arma OU mecha) também DEMORA e trava
// o dono enquanto isso (Ygor 2026-12-28): mesmo 1h de aplicar
// (suposição — ele disse "um pouquinho", sem número novo),
// mesma fila por piloto. Arma travada sai das configurações;
// mecha travado não joga. Ao terminar, o cristal volta ao
// cofre. Melhorar cristal equipado trava do mesmo jeito — esse
// trabalho mora na lapidação (js/lapidation.js), e as consultas
// de trava daqui enxergam ele também.
//
// Quando a arma que saiu das configurações fica pronta, o jogo
// oferece reequipar (Ygor 2026-12-28): o trabalho guarda de
// onde ela saiu (removedFrom) e a conclusão deixa uma oferta
// em vault.pendingReequip pra tela perguntar. Aceitando, volta
// pras mesmas configurações; recusando, fica guardada.
export const CRYSTAL_APPLY_MS = 3600000;
export const CRYSTAL_REMOVE_MS = CRYSTAL_APPLY_MS;
const HOST_JOB_KINDS = ["crystal-apply", "crystal-remove"];
export const crystalHostJobs = vault =>
  (vault.craftQueue || []).filter(job => HOST_JOB_KINDS.includes(job?.kind));
export const crystalApplyJobs = vault =>
  (vault.craftQueue || []).filter(job => job?.kind === "crystal-apply");

// Onde a cópia está equipada agora (antes de sair pras
// configurações) — é o que a oferta de reequipar restaura.
// Posição FIXA na montagem (Ygor 2026-12-28): cada entrada do
// loadout guarda slot (0 = posição 1). Tirou a da posição 1, a
// posição 1 fica vaga e a da 2 continua na 2 — nada desliza.
// Save antigo sem slot ganha a posição pela ordem que já tinha.
export const loadoutSlotOf = (entry, fallback = 0) =>
  Number.isInteger(entry?.slot) && entry.slot >= 0 ? entry.slot : fallback;
export function copyPlacesSnapshot(vault, copyUid) {
  const places = [];
  for (const [mechType, loadouts] of Object.entries(vault.loadouts || {}))
    for (let i = 0; i < (loadouts || []).length; i++)
      (loadouts[i] || []).forEach((entry, at) => {
        if (entry?.copy === copyUid)
          places.push({ mechType, configIndex: i,
            slot: loadoutSlotOf(entry, at) });
      });
  if (vault.pilotWeapon?.copy === copyUid)
    places.push({ pilot: true });
  return places;
}
function stripCopyFromLoadouts(vault, copyUid) {
  const places = copyPlacesSnapshot(vault, copyUid);
  for (const loadouts of Object.values(vault.loadouts || {}))
    for (let i = 0; i < (loadouts || []).length; i++)
      if (Array.isArray(loadouts[i]))
        loadouts[i] = loadouts[i].filter(entry => entry?.copy !== copyUid);
  if (vault.pilotWeapon?.copy === copyUid) vault.pilotWeapon = null;
  return places;
}
// Oferta de reequipar: uma por cópia, lugares sem repetir.
export function queueReequipOffer(vault, weaponId, copyUid, places) {
  const clean = [];
  for (const place of places || []) {
    if (place?.pilot) {
      if (!clean.some(p => p.pilot)) clean.push({ pilot: true });
      continue;
    }
    if (!place?.mechType || !Number.isInteger(place.configIndex)) continue;
    const slot = Number.isInteger(place.slot) && place.slot >= 0
      ? place.slot : null;
    if (!clean.some(p => p.mechType === place.mechType
        && p.configIndex === place.configIndex && p.slot === slot))
      clean.push({ mechType: place.mechType,
        configIndex: place.configIndex, slot });
  }
  if (!weaponId || !copyUid || !clean.length) return null;
  if (!findCopy(vault, weaponId, copyUid)) return null;
  vault.pendingReequip = (Array.isArray(vault.pendingReequip)
    ? vault.pendingReequip : [])
    .filter(offer => offer?.copyUid !== copyUid);
  const offer = { uid: `reequipar#${copyUid}`, weaponId, copyUid,
    places: clean, createdAt: Date.now() };
  vault.pendingReequip.push(offer);
  return offer;
}
export function pendingReequipOffers(vault) {
  return (Array.isArray(vault.pendingReequip) ? vault.pendingReequip : [])
    .filter(offer => offer?.copyUid
      && findCopy(vault, offer.weaponId, offer.copyUid)
      && !copyImprovingJob(vault, offer.copyUid));
}
// Aceitar: volta pras configurações de onde saiu. equipChecked
// (opcional) valida tamanho/tipo/composição por lugar — a tela
// injeta o equipCopyChecked com a config de cada lugar; sem ele,
// equipa direto onde ainda não está. Lugar que não couber fica
// de fora e volta no relatório (nada some em silêncio).
// places (opcional): só as configurações marcadas na caixinha
// voltam; sem places, todas. Não marcada = não volta naquela.
export function acceptReequipOffer(vault, offerUid,
    { equipChecked = null, places = null } = {}) {
  const offer = (vault.pendingReequip || [])
    .find(o => o?.uid === offerUid);
  if (!offer) return { ok: false, reason: "sem-oferta" };
  vault.pendingReequip = vault.pendingReequip.filter(o => o !== offer);
  const wanted = Array.isArray(places)
    ? (offer.places || []).filter(place => places.some(p =>
        place.pilot ? !!p.pilot
          : p.mechType === place.mechType
            && p.configIndex === place.configIndex
            && (p.slot == null || place.slot == null
              || p.slot === place.slot)))
    : (offer.places || []);
  const equipped = [], skipped = [];
  for (const place of wanted) {
    const result = typeof equipChecked === "function"
      ? equipChecked(place, offer)
      : place.pilot
        ? equipPilotWeaponCopy(vault, offer.weaponId, offer.copyUid)
        : equipWeaponCopy(vault, place.mechType, place.configIndex,
            offer.weaponId, offer.copyUid, place.slot);
    (result?.ok ? equipped : skipped).push(
      { ...place, reason: result?.reason || null });
  }
  return { ok: true, offer, equipped, skipped };
}
export function declineReequipOffer(vault, offerUid) {
  const before = (vault.pendingReequip || []).length;
  vault.pendingReequip = (vault.pendingReequip || [])
    .filter(o => o?.uid !== offerUid);
  return { ok: vault.pendingReequip.length < before };
}

// Trava de cristal equipado enxergando TODOS os trabalhos: fila
// do cofre (aplicar/tirar), lapidação (melhorar) e combinação
// (ingrediente que saiu de um dono). host: { type:"weapon",
// weaponId, copyUid } ou { type:"mech", mechType }.
const hostMatches = (host, other) => !!host && !!other
  && host.type === other.type
  && (host.type === "mech"
    ? host.mechType === other.mechType
    : host.copyUid === other.copyUid);
export function crystalHostLockJob(vault, host) {
  for (const job of crystalHostJobs(vault)) {
    const jobHost = job.host || (job.copyUid
      ? { type: "weapon", weaponId: job.targetId, copyUid: job.copyUid }
      : null);
    if (hostMatches(host, jobHost))
      return { ...job, lockKind: job.kind };
  }
  for (const job of vault.lapidationJobs || [])
    if (hostMatches(host, job.host))
      return { ...job, lockKind: "crystal-improve", kind: job.kind || "crystal-improve" };
  const fusionJobs = [
    ...(vault.fusionCylinders || []).map(c => c?.job).filter(Boolean),
    ...(vault.fusionQueue || [])];
  for (const job of fusionJobs)
    for (const ingredientHost of job.ingredientHosts || [])
      if (hostMatches(host, ingredientHost?.host))
        return { ...job, lockKind: "crystal-improve" };
  return null;
}
export const copyImprovingJob = (vault, copyUid) =>
  crystalHostLockJob(vault, { type: "weapon", copyUid });
export const mechCrystalLockJob = (vault, mechType) =>
  crystalHostLockJob(vault, { type: "mech", mechType });

function hostQueueSlot(vault) {
  const pilots = glandPilotCount(vault);
  const jobs = crystalHostJobs(vault);
  if (jobs.length >= pilots)
    return { ok: false, reason: "fila-cheia",
      message: pilots <= 1
        ? "Só há 1 piloto: um trabalho de cristal por vez, sem fila de espera. Desbloqueie outro piloto na campanha pra enfileirar."
        : `Fila de trabalhos de cristal cheia: ${pilots} vagas (1 por piloto desbloqueado), espera um terminar.` };
  return { ok: true, waiting: jobs.some(job => !job.waiting) };
}

export function enqueueCrystalApply(vault, def, copyUid, crystals,
    { now = Date.now(), jobUid = null } = {}) {
  const copy = findCopy(vault, def?.id, copyUid);
  if (!def || !copy) return { ok: false, reason: "sem-copia",
    message: "Essa cópia não está mais no cofre." };
  if (!crystals?.length) return { ok: false, reason: "sem-cristal",
    message: "Escolha pelo menos um cristal." };
  if (copyImprovingJob(vault, copyUid))
    return { ok: false, reason: "em-melhoramento",
      message: "Esta arma já está travada num trabalho de cristal — espera terminar." };
  const pending = crystalApplyJobs(vault)
    .filter(job => job.copyUid === copyUid)
    .reduce((sum, job) => sum + (job.crystals || []).length, 0);
  if ((copy.crystals || []).length + pending + crystals.length
      > weaponCrystalCapacity(def))
    return { ok: false, reason: "sem-espaco",
      message: `Esta arma já está no limite de ${weaponCrystalCapacity(def)} cristais (contando o que está em melhoramento).` };
  const slot = hostQueueSlot(vault);
  if (!slot.ok) return slot;
  // A arma sai do mecha: slot fica vazio até voltar pronta, e os
  // lugares ficam guardados pra oferta de reequipar.
  const removedFrom = stripCopyFromLoadouts(vault, copyUid);
  const job = { uid: jobUid, kind: "crystal-apply", targetId: def.id,
    copyUid, host: { type: "weapon", weaponId: def.id, copyUid },
    crystals: [...crystals], removedFrom, waiting: slot.waiting,
    enqueuedAt: now, startedAt: slot.waiting ? null : now,
    readyAt: slot.waiting ? null : now + CRYSTAL_APPLY_MS };
  (vault.craftQueue ||= []).push(job);
  return { ok: true, job, waiting: slot.waiting };
}

// Tirar um cristal equipado: entra na fila, o dono fica travado
// (arma fora das configurações, mecha sem jogar) e o cristal
// só volta ao cofre quando o trabalho termina.
export function enqueueCrystalRemoval(vault, host, crystalUid,
    { now = Date.now(), jobUid = null } = {}) {
  if (!host || !["weapon", "mech"].includes(host.type))
    return { ok: false, reason: "sem-dono",
      message: "Cristal sem dono pra tirar." };
  if (crystalHostLockJob(vault, host))
    return { ok: false, reason: "em-melhoramento",
      message: host.type === "mech"
        ? "Este mecha já está travado num trabalho de cristal — espera terminar."
        : "Esta arma já está travada num trabalho de cristal — espera terminar." };
  let list = null, targetId = null;
  if (host.type === "weapon") {
    const copy = findCopy(vault, host.weaponId, host.copyUid);
    if (!copy) return { ok: false, reason: "sem-copia",
      message: "Essa cópia não está mais no cofre." };
    list = copy.crystals || (copy.crystals = []);
    targetId = host.weaponId;
  } else {
    list = vault.mechCrystals?.[host.mechType] || null;
    targetId = host.mechType;
  }
  const index = (list || []).findIndex(c => c?.uid === crystalUid);
  if (index < 0) return { ok: false, reason: "sem-cristal",
    message: "Esse cristal não está equipado aí." };
  const slot = hostQueueSlot(vault);
  if (!slot.ok) return slot;
  const [crystal] = list.splice(index, 1);
  const removedFrom = host.type === "weapon"
    ? stripCopyFromLoadouts(vault, host.copyUid) : [];
  const job = { uid: jobUid, kind: "crystal-remove", targetId,
    copyUid: host.type === "weapon" ? host.copyUid : null,
    host: { ...host }, crystals: [crystal], removedFrom,
    waiting: slot.waiting, enqueuedAt: now,
    startedAt: slot.waiting ? null : now,
    readyAt: slot.waiting ? null : now + CRYSTAL_REMOVE_MS };
  (vault.craftQueue ||= []).push(job);
  syncCrystalCounts(vault);
  return { ok: true, job, waiting: slot.waiting };
}

// Conclui o que venceu e promove o próximo esperando (começa a
// contar 1h na hora da promoção). defsById resolve a capacidade.
// Arma que ficou pronta ganha oferta de reequipar nos lugares
// de onde saiu.
export function completeCrystalApplyJobs(vault, defsById, now = Date.now()) {
  let changed = false;
  for (;;) {
    const jobs = crystalHostJobs(vault);
    const due = jobs.find(job => !job.waiting
      && job.readyAt != null && job.readyAt <= now);
    if (!due) break;
    vault.craftQueue = vault.craftQueue.filter(job => job !== due);
    if (due.kind === "crystal-remove") {
      // Cristal tirado volta ao cofre, do jeitinho que estava.
      returnCrystals(vault, (due.crystals || [])
        .map(raw => normalizeCrystal(raw, vault)));
    } else {
      const def = defsById?.[due.targetId];
      const copy = findCopy(vault, due.targetId, due.copyUid);
      for (const raw of due.crystals || []) {
        const crystal = normalizeCrystal(raw, vault);
        if (!def || !copy || !applyCrystalToCopy(def, copy, crystal))
          returnCrystals(vault, [crystal]); // sem cópia/espaço: volta
      }
    }
    if (due.copyUid)
      queueReequipOffer(vault, due.targetId, due.copyUid, due.removedFrom);
    changed = true;
    const next = crystalHostJobs(vault).find(job => job.waiting);
    if (next) {
      next.waiting = false;
      next.startedAt = now;
      next.readyAt = now + (next.kind === "crystal-remove"
        ? CRYSTAL_REMOVE_MS : CRYSTAL_APPLY_MS);
    }
  }
  if (changed) syncWeaponBonus(vault);
  return changed;
}
export const completeCrystalHostJobs = completeCrystalApplyJobs;

export function cancelCrystalApply(vault, jobUid, now = Date.now()) {
  const job = crystalHostJobs(vault).find(j => j.uid === jobUid);
  if (!job) return { ok: false, reason: "sem-trabalho" };
  vault.craftQueue = vault.craftQueue.filter(j => j !== job);
  if (job.kind === "crystal-remove") {
    // Cancelou a retirada: o cristal volta pro dono (a arma não
    // reequipa sozinha — vira oferta, igual quando fica pronta).
    const host = job.host || {};
    let restored = false;
    if (host.type === "weapon") {
      const copy = findCopy(vault, host.weaponId, host.copyUid);
      if (copy) { (copy.crystals ||= []).push(...(job.crystals || [])); restored = true; }
    } else if (host.type === "mech") {
      (vault.mechCrystals[host.mechType] ||= []).push(...(job.crystals || []));
      restored = true;
    }
    if (!restored)
      returnCrystals(vault, (job.crystals || [])
        .map(raw => normalizeCrystal(raw, vault)));
    syncCrystalCounts(vault);
  } else {
    returnCrystals(vault, (job.crystals || [])
      .map(raw => normalizeCrystal(raw, vault)));
  }
  if (job.copyUid)
    queueReequipOffer(vault, job.targetId, job.copyUid, job.removedFrom);
  // Cancelou o que estava executando: o esperando começa agora.
  if (!job.waiting) {
    const next = crystalHostJobs(vault).find(j => j.waiting);
    if (next) {
      next.waiting = false;
      next.startedAt = now;
      next.readyAt = now + (next.kind === "crystal-remove"
        ? CRYSTAL_REMOVE_MS : CRYSTAL_APPLY_MS);
    }
  }
  return { ok: true, job };
}
export const cancelCrystalHostJob = cancelCrystalApply;
// "+" verdinho só onde há melhoramento de verdade (Ygor 2026-12-25):
// sem melhoramento, nenhum "+0%".
// Capacidade de cristais do MECHA por footprint (design 2026-12-22):
// pequeno (1x1) 2, médio (2x2) 4, grande (3x3) 6. Roamer 2x2 → 4,
// Juggler 3x3 → 6 (tamanhos corrigidos por Ygor em 2026-12-25).
// HP genérico de cristal no mecha também acabou: HP vem da
// potência azul ▲ do cristal, no valor dela. Zerado; a tabela
// antiga só serve pra descontar o que save velho já somou.
export const MECH_CRYSTAL_HP_BONUS = { aspero: 0, perfeito: 0, rutilado: 0 };
const LEGACY_MECH_CRYSTAL_HP = { aspero: 0.02, perfeito: 0.04, rutilado: 0.08 };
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
    returnCrystals(vault, excess);
  }
  return vault;
}
export function improvementText(bonusFraction) {
  const pct = Math.round((Number(bonusFraction) || 0) * 100);
  return pct > 0 ? `+${pct}%` : "";
}

// Ícone próprio por recurso: SVG de categoria escolhido pelo Ygor
// (game-icons.net); part/relic/planetary ainda sem ícone próprio.
export const RESOURCE_ICONS = {
  mat: catIcon("material"), crystal: catIcon("cristal"), gland: catIcon("glandula"),
  fragment: catIcon("diagrama"), part: "🧩", fruit: catIcon("fruta"),
  relic: "🏺", planetary: "🪨"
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
// Bônus de dano da cópia: só glândula. Cristal não dá bônus
// genérico mais (Ygor 2026-12-28) — ele vale pelas potências
// dele, aplicadas pelo computeCrystalEffects. legacyBonus de
// save antigo é ignorado (e apagado na migração).
export function copyBonus(copy) {
  if (!copy) return 0;
  let bonus = 0;
  for (const gland of copy.glands || []) bonus += GLAND_BONUS[glandQualityOf(gland)] || 0;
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
// - bônus antigo sem dono some (legado acabou, Ygor 2026-12-28);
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
        paid: copy.paid && typeof copy.paid === "object" ? copy.paid : null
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
      for (const copy of copies) {
        if ((copy.crystals || []).length <= capacity) continue;
        const excess = copy.crystals.slice(capacity);
        copy.crystals = copy.crystals.slice(0, capacity);
        returnCrystals(vault, excess);
      }
    }
    // Bônus antigo sem registro NÃO vira legacyBonus mais: o
    // legado acabou (Ygor 2026-12-28) e weaponBonus é recalculado
    // das cópias no syncWeaponBonus abaixo.
    vault.weaponCopies[id] = copies;
  }
  for (const id of Object.keys(vault.weaponCopies))
    if (!(id in vault.arsenal)) vault.weaponCopies[id] = [];
  for (const mechType of Object.keys(vault.loadouts)) {
    if (!Array.isArray(vault.loadouts[mechType])) { delete vault.loadouts[mechType]; continue; }
    vault.loadouts[mechType] = vault.loadouts[mechType].map(loadout => {
      if (!Array.isArray(loadout)) return [];
      const used = new Set(); // trava só dentro desta config
      const usedSlots = new Set();
      const out = [];
      loadout.forEach((entry, at) => {
        const id = typeof entry === "string" ? entry : entry?.id;
        if (!id || !known(id)) return;
        const copies = vault.weaponCopies[id] || [];
        let copy = copies.find(c => c.uid === entry?.copy && !used.has(c.uid))
          || copies.find(c => !used.has(c.uid));
        if (!copy) return; // sem cópia fora desta config: não duplica nela
        used.add(copy.uid);
        // Posição fixa: slot válido e livre fica; save antigo (sem
        // slot) ou slot repetido ganha a primeira posição vaga a
        // partir da ordem antiga, sem empurrar quem já tem lugar.
        let slot = loadoutSlotOf(entry, at);
        while (usedSlots.has(slot)) slot++;
        usedSlots.add(slot);
        out.push({ id, copy: copy.uid, slot });
      });
      return out.sort((a, b) => a.slot - b.slot);
    });
  }
  // Pistola própria do piloto (Ygor 2026-12-28): { id, copy } ou
  // null (= Blaster Alpha padrão). Só tiro pequeno (S/P) com cópia
  // existente; o resto volta pra padrão sem quebrar o save.
  {
    const pw = vault.pilotWeapon;
    const def = pw && typeof weaponDefOf === "function"
      ? weaponDefOf(pw.id) : null;
    vault.pilotWeapon = pw && known(pw.id)
      && findCopy(vault, pw.id, pw.copy)
      && (!def || isPilotPistolDef(def))
      ? { id: pw.id, copy: pw.copy } : null;
  }
  // Arma travada em trabalho de cristal não fica em configuração
  // nenhuma (save antigo pode ter guardado ela equipada).
  for (const loadouts of Object.values(vault.loadouts || {}))
    for (let i = 0; i < (loadouts || []).length; i++)
      if (Array.isArray(loadouts[i]))
        loadouts[i] = loadouts[i]
          .filter(entry => !copyImprovingJob(vault, entry?.copy));
  if (vault.pilotWeapon && copyImprovingJob(vault, vault.pilotWeapon.copy))
    vault.pilotWeapon = null;
  if (!Array.isArray(vault.pendingReequip)) vault.pendingReequip = [];
  vault.pendingReequip = vault.pendingReequip.filter(offer =>
    offer?.copyUid && findCopy(vault, offer.weaponId, offer.copyUid));
  syncWeaponBonus(vault);
  return vault;
}
export function findCopy(vault, weaponId, uid) {
  return (vault.weaponCopies?.[weaponId] || []).find(copy => copy.uid === uid) || null;
}
export function copyEquippedPlaces(vault, uid) {
  return copyPlacesSnapshot(vault, uid);
}
export function copyEquippedAt(vault, uid) {
  return copyEquippedPlaces(vault, uid)[0] || null;
}
export function copyInConfig(vault, mechType, configIndex, uid) {
  return (vault.loadouts?.[mechType]?.[configIndex] || [])
    .some(entry => entry?.copy === uid);
}
// Pistola do piloto: só arma de tiro pequena (S/P), a mesma
// regra que valia pra pistola que ia com ele ao ejetar.
export const isPilotPistolDef = def =>
  !!def && def.kind === "ranged" && (def.size === "S" || def.size === "P");
export function equipPilotWeaponCopy(vault, weaponId, uid, def = null) {
  if (!findCopy(vault, weaponId, uid))
    return { ok: false, reason: "sem-copia" };
  if (def && !isPilotPistolDef(def))
    return { ok: false, reason: "nao-e-pistola" };
  if (copyImprovingJob(vault, uid))
    return { ok: false, reason: "em-melhoramento" };
  vault.pilotWeapon = { id: weaponId, copy: uid };
  return { ok: true };
}
export function clearPilotWeapon(vault) {
  const had = !!vault.pilotWeapon;
  vault.pilotWeapon = null;
  return had;
}
// Equipar com TODAS as regras reais (hangar e Arsenal): a arma tem que
// caber no tamanho/tipo/composição da config (weaponFitsConfig +
// canFitWeapons injetado de weapons.js pra não criar ciclo) e a cópia
// tem que existir e não estar já NESTA config (em outro mecha/config
// pode, ele não usa dois mechas ao mesmo tempo). Config trancada NÃO barra aqui: no
// Arsenal já dava pra equipar em config trancada, comportamento mantido.
export function equipCopyChecked(vault, mechType, configIndex, def, uid, config, canFitWeapons, slot = null) {
  if (!def || !config) return { ok: false, reason: "sem-config" };
  if (!weaponFitsConfig(def, config)) return { ok: false, reason: "nao-cabe" };
  const loadout = vault.loadouts?.[mechType]?.[configIndex] || [];
  const ids = loadout.map(e => typeof e === "string" ? e : e?.id).filter(Boolean);
  if (typeof canFitWeapons === "function" && !canFitWeapons([...ids, def.id], config))
    return { ok: false, reason: "nao-cabe" };
  return equipWeaponCopy(vault, mechType, configIndex, def.id, uid, slot);
}
export function equipWeaponCopy(vault, mechType, configIndex, weaponId, uid, slot = null) {
  const copy = findCopy(vault, weaponId, uid);
  if (!copy) return { ok: false, reason: "sem-copia" };
  if (copyImprovingJob(vault, uid))
    return { ok: false, reason: "em-melhoramento" };
  if (copyInConfig(vault, mechType, configIndex, uid))
    return { ok: false, reason: "ja-nesta-config" };
  vault.loadouts[mechType] = vault.loadouts[mechType] || [];
  const loadout = vault.loadouts[mechType][configIndex] || (vault.loadouts[mechType][configIndex] = []);
  const taken = new Set(loadout.map((entry, at) => loadoutSlotOf(entry, at)));
  let at = Number.isInteger(slot) && slot >= 0 ? slot : 0;
  if (Number.isInteger(slot) && slot >= 0 && taken.has(at))
    return { ok: false, reason: "posicao-ocupada" };
  while (taken.has(at)) at++;
  loadout.push({ id: weaponId, copy: uid, slot: at });
  loadout.sort((a, b) => loadoutSlotOf(a) - loadoutSlotOf(b));
  return { ok: true, slot: at };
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
  if (uid && copyImprovingJob(vault, uid))
    return { ok: false, reason: "em-melhoramento" };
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
  if (uid && vault.pilotWeapon?.copy === uid) vault.pilotWeapon = null;
  vault.mat = (vault.mat || 0) + mat;
  vault.mobParts = vault.mobParts || {};
  for (const part of parts) {
    const key = `${part.part}:${part.color}`;
    vault.mobParts[key] = (vault.mobParts[key] || 0) + part.qty;
  }
  returnCrystals(vault, crystals);
  // A peça volta pro estoque como ela é (tipo/top dela), sem
  // virar contagem solta.
  returnGlands(vault, glands);

  // Bônus recalculado das cópias que sobraram (só glândula conta;
  // cristal vale pelas potências, sem legado).
  if (vault.weaponCopies?.[def.id]) syncWeaponBonus(vault);

  return {
    ok: true, legacy: !record, paidKnown: !!record?.paid, removedFrom,
    returned: { mat, parts, crystals, glands }
  };
}

// ===== Reset dos cristais antigos (Ygor 2026-12-28) =====
// Uma vez só: todo cristal que já existia no save é tirado de onde
// estiver (estoque, cópia de arma, mecha, fila de fabricação) e
// volta pro cofre como cristal NOVO aleatório, mesma cor e mesma
// qualidade. O bônus legado 3/6/12% some junto, e o HP genérico
// que cristal de mecha já tinha somado no mechBonus é descontado.
// Daí em diante cristal vale só pelas potências que tem nele, no
// valor guardado em cada uma. A marca crystalLegacyResetDone faz
// a migração rodar uma vez; save novo nasce com a marca e nenhum
// cristal futuro é resetado.
export function resetLegacyCrystals(vault, rng = Math.random) {
  if (vault.crystalLegacyResetDone) return { reset: 0, refunded: 0 };
  vault.crystalLegacyResetDone = true;
  if (!Array.isArray(vault.crystalItems)) vault.crystalItems = [];
  const roll01 = () => Math.max(0, Math.min(0.999999, Number(rng()) || 0));
  const freshLike = raw => {
    const old = normalizeCrystal(raw, vault, rng);
    const rule = CRYSTAL_QUALITY_RULE[old.quality];
    const slots = Array.from({ length: rule.potencies }, () => ({
      letter: POTENCY_LETTERS[
        Math.min(POTENCY_LETTERS.length - 1,
          Math.floor(roll01() * POTENCY_LETTERS.length))],
      pct: rollPotencyPct(old.quality, rng)
    }));
    return {
      uid: nextCrystalUid(vault), color: old.color, quality: old.quality,
      potencies: slots.map(slot => slot.letter), slots,
      powerMult: 1, mods: {}, revealed: true, novo: true
    };
  };
  let reset = 0;
  const resetList = list => {
    const out = [];
    for (const raw of list || []) { out.push(freshLike(raw)); reset++; }
    return out;
  };
  // Estoque.
  vault.crystalItems = resetList(vault.crystalItems);
  // Cópias de arma: cristal sai da arma e volta resetado pro cofre.
  for (const copies of Object.values(vault.weaponCopies || {}))
    for (const copy of copies || []) {
      if (!copy || typeof copy !== "object") continue;
      delete copy.legacyBonus;
      vault.crystalItems.push(...resetList(copy.crystals));
      copy.crystals = [];
    }
  // Mechas: idem, descontando o HP genérico já somado.
  vault.mechBonus = vault.mechBonus || {};
  for (const [mechType, list] of Object.entries(vault.mechCrystals || {})) {
    const bonus = vault.mechBonus[mechType];
    if (bonus && Number(bonus.hp))
      for (const raw of list || [])
        bonus.hp = Math.max(0, Math.round(
          (bonus.hp - (LEGACY_MECH_CRYSTAL_HP[raw?.quality] || 0)) * 1e6) / 1e6);
    vault.crystalItems.push(...resetList(list));
    vault.mechCrystals[mechType] = [];
  }
  // Fila de fabricação: cristal reservado volta resetado pro cofre;
  // a fabricação continua sem ele.
  for (const job of vault.craftQueue || []) {
    if (!job || typeof job !== "object" || !Array.isArray(job.crystals))
      continue;
    vault.crystalItems.push(...resetList(job.crystals));
    job.crystals = [];
  }
  // Remoção em andamento sobre cristal antigo: cancela e devolve o
  // custo (o cristal dela foi resetado e ganhou uid novo).
  let refunded = 0;
  for (const job of vault.lapidationJobs || []) {
    refunded += Math.max(0, Math.floor(Number(job?.cost) || 0));
  }
  if (Array.isArray(vault.lapidationJobs) && vault.lapidationJobs.length) {
    vault.mat = (Number(vault.mat) || 0) + refunded;
    vault.lapidationJobs = [];
  }
  syncCrystalCounts(vault);
  syncWeaponBonus(vault);
  return { reset, refunded };
}

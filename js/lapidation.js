// Lapidação de cristais (design-potencias-cristais.md) — lógica pura,
// sem DOM. Só cristal no estoque (availableCrystals) pode ser
// lapidado/fundido; aplicado em arma/mecha ou reservado na fila de
// fabricação é recusado com motivo claro. Custos debitam vault.mat.
//
// Regras do design:
// - perfuração (máx. 2): remove a potência escolhida e o cristal
//   fica SEM aquele slot (Ygor 2027-01-02: remoção não gera slot
//   novo). NÃO cria pérola na hora — são coisas separadas.
//   Perfurar NÃO amplifica as que sobram;
// - parte removida (Ygor 2026-12-26/27): potência tirada por
//   PERFURAÇÃO vira um fragmento guardado no estoque
//   (vault.crystalFragments), herdando cor/qualidade/forma e a
//   força que tinha no momento da perfuração (ex.: perfurou depois
//   de purificar 2×, a parte vale 50%). Na aba de partes, o
//   fragmento vira SÓ pérola (Ygor 2027-01-02: criação de gemas
//   excluída; gema antiga do save continua existindo/usável),
//   pagando transformarParte. É essa a origem de pérola;
// - purificação (máx. 2, Ygor 2026-12-27/28): remove a potência e
//   ela é PERDIDA pra sempre — não vira parte removida nem slot
//   novo (2027-01-02), e todas as que sobram melhoram pelo mesmo
//   valor sorteado, de +5 a +10 pontos. É a única
//   ação de retirar perdendo e amplificando: o "refinar removendo"
//   saiu por ser a mesma coisa. Cristal antigo com ampliação de
//   refino avulso mantém o bônus legado (crystals.js);
// - slot legado "o" aceita pérola, slot legado "-" aceita gema
//   antiga (não se cria gema nova nem furo novo);
// - polimento: +30% e trava modificações pra sempre;
// - combinação (nome único na tela, Ygor 2026-12-28): 2 como tinta;
//   3 da mesma cor viram a qualidade seguinte; 3 cores quentes →
//   Obsidiana, frias → Opala, secundárias → Opaco, primárias →
//   Ágata (a variante sai na qualidade dos 3 combinados —
//   áspera, perfeita ou rutilada; Ygor 2026-12-28). Potências do cristal novo são
//   HERDADAS com peso e cada uma nasce com valor próprio na faixa
//   da qualidade ±5, uma casa decimal. Combinar exige um
//   CILINDRO DE FUSÃO permanente livre (Ygor 2026-12-28): 1
//   combinação por vez em cada cilindro, e o cilindro só combina
//   a qualidade dele ou inferior. Sem cilindro livre da qualidade
//   certa não combina — espera um liberar ou usa outro;
// - cilindro de fusão: fabricar custa 5000 materiais (1000 de um
//   bioma + 1000 de outro bioma + o restante genérico, assumido
//   3000 de Mat) e 6 cristais da qualidade do cilindro; leva 6h
//   e acelera igual à fabricação (1000 Mat = -1h). O material de
//   bioma é o vault.biomeMat que já existia (30% da coleta) e
//   agora é gastável aqui (receita confirmada por ele em
//   2026-12-28: 3000 genérico + 1000 + 1000 de biomas, 6h);
// - cristal áspero SEM nenhuma modificação pode ser gasto pra
//   adiantar 30min de uma fila (remoção, fabricação ou cilindro,
//   fabricando ou combinando);
// - berloque do piloto: 1 → +2 → +4 = 7 pérolas, cada uma valendo
//   50% em cada contexto (mecha/tiro/corpo a corpo).
//
// Assumidos aqui (Ygor ainda não fechou; fácil de ajustar):
// - custos em Mat abaixo, por qualidade; engastar é grátis mas
//   DEFINITIVO (Ygor 2026-12-28): pérola/gema engastada não sai de
//   volta — pra liberar o furo tem que QUEBRAR a peça e perder a
//   potência dela. Pôr/tirar pérola do berloque continua grátis;
// - cores quentes = vermelho/laranja/amarelo, frias =
//   azul/verde/roxo;
// - refino removendo conta como purificação: slot "-", potência
//   perdida, +5% nas outras (respeitando o teto) e consome um dos
//   2 usos de purificação — sem isso o refino furaria o limite;
// - precedência na junção de 3 cores: mesma cor primeiro, depois
//   quentes/frias, depois primárias/secundárias (ex.: verde+verde+
//   roxo é fria → Opala, não secundária → Opaco);
// - polido trava tudo, inclusive engastar/quebrar engaste e fundir;
// - pérola/gema engastada vale pela própria força herdada, sem
//   multiplicar de novo pelo powerMult do cristal hospedeiro;
// - cristal com pérola/gema engastada não funde (não destrói o item);
// - cristal não revelado não lapida (potências ainda desconhecidas).

import {
  CRYSTAL_COLORS, CRYSTAL_QUALITIES, CRYSTAL_QUALITY_LABEL, CRYSTAL_QUALITY_RULE,
  POTENCY_LETTERS, POTENCY_CONTEXTS,
  normalizeCrystal, normalizeSocketedItem, normalizeVaultCrystals,
  crystalModCounters, crystalModCount, isDivergentCrystal,
  deriveCrystalPowerMult, crystalSlotPotencyPct,
  crystalBonusPct, rollPotencyPct, slotDivergentColor,
  nextCrystalUid, syncCrystalCounts, usedCrystalUids,
  LAPIDATION_BONUS_CAP_PCT
} from "./crystals.js";

// Custos assumidos em Mat, por qualidade do cristal (fusão: pela
// qualidade dos 3 cristais consumidos). Berloque: custo de cada
// estágio de desbloqueio (0→1, 1→3, 3→7 pérolas), bem caro.
export const LAPIDATION_COSTS = {
  perfuracao: { aspero: 30, perfeito: 60, rutilado: 120 },
  purificacao: { aspero: 25, perfeito: 50, rutilado: 100 },
  polimento: { aspero: 50, perfeito: 100, rutilado: 200 },
  // Combinar ×10 sobre a tabela assumida (Ygor 2026-12-28,
  // confirmado pra todas as qualidades).
  fusao: { aspero: 400, perfeito: 900, rutilado: 1500 },
  // Transformar parte removida em pérola/gema também ×10
  // (Ygor 2026-12-28): 150/300/600 por qualidade.
  transformarParte: { aspero: 150, perfeito: 300, rutilado: 600 },
  berloqueUnlock: [300, 600, 1200]
};
export const LAPIDATION_LIMITS = {
  perfuracao: 2, purificacao: 2, bonusCapPct: LAPIDATION_BONUS_CAP_PCT
};
export const BERLOQUE_STAGES = [0, 1, 3, 7];
// Remoção leva tempo (Ygor 2026-12-28): meia hora no áspero, 1h no
// perfeito, 2h no rutilado. Acelerar é igual à fabricação:
// 1000 Mat tira 1h do relógio.
export const LAPIDATION_REMOVAL_MS = {
  aspero: 30 * 60000, perfeito: 60 * 60000, rutilado: 120 * 60000
};
export const LAPIDATION_ACCELERATE_MAT = 1000;
export const LAPIDATION_ACCELERATE_MS = 3600000;
// Cilindro de fusão (Ygor 2026-12-28): permanente, 1 combinação
// por vez, só combina a qualidade dele ou inferior. Fabricar:
// 5000 materiais no total — 1000 de um bioma, 1000 de outro
// bioma e o restante assumido como 3000 de Mat genérico (ele só
// detalhou as duas parcelas de bioma) — mais 6 cristais da
// qualidade do cilindro. Fabricação leva 6h, acelerável igual à
// fabricação comum (1000 Mat = -1h) ou com áspero sem modificação.
export const FUSION_CYLINDER_COST = {
  totalMaterials: 5000, genericMat: 3000,
  biomeMatEach: 1000, biomeCount: 2, crystals: 6
};
export const FUSION_CYLINDER_BUILD_MS = 6 * 3600000;
// Tempo da combinação no cilindro (Ygor 2026-12-28): combinar 2
// leva o tempo da remoção pela qualidade dos ingredientes
// (áspero 30min, perfeito 1h, rutilado 2h); combinar 3 DOBRA
// (1h/2h/4h). Remoção mantém o tempo dela.
export const FUSION_COMBINE_MS = { ...LAPIDATION_REMOVAL_MS };
export const fusionCombineMs = (quality, count = 2) =>
  (FUSION_COMBINE_MS[quality] || FUSION_COMBINE_MS.aspero)
  * (Number(count) === 3 ? 2 : 1);
// Áspero sem nenhuma modificação gasto numa fila adianta 30min.
export const ROUGH_ACCELERATE_MS = 30 * 60000;
export const qualityRank = quality => CRYSTAL_QUALITIES.indexOf(quality);
export const BERLOQUE_CONTEXT_FACTOR = 0.5;
// Assumido: quentes/frias pra fusão de variantes.
export const FUSION_WARM_COLORS = ["vermelho", "laranja", "amarelo"];
export const FUSION_COLD_COLORS = ["azul", "verde", "roxo"];

const fail = (code, reason) => ({ ok: false, code, reason });
const round4 = n => Math.round(n * 10000) / 10000;

// ===== Cofre: pérolas, gemas e berloque =====
// vault.pearls / vault.gems: itens soltos com uid.
// vault.berloque: { slots: 0|1|3|7, pearls: [pérolas equipadas] }.

// ===== Cristal equipado: dono, trava e reequipar =====
// Melhorar cristal que está num mecha/arma trava o dono durante
// o trabalho (Ygor 2026-12-28): mecha não joga, arma sai das
// configurações (guardando de onde saiu pra oferta de
// reequipar quando ficar pronta). Um cristal, um lugar por vez.
export function normalizeCrystalHost(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (raw.type === "mech" && typeof raw.mechType === "string" && raw.mechType)
    return { type: "mech", mechType: raw.mechType };
  if (raw.type === "weapon" && typeof raw.copyUid === "string" && raw.copyUid)
    return { type: "weapon",
      weaponId: typeof raw.weaponId === "string" ? raw.weaponId : null,
      copyUid: raw.copyUid };
  return null;
}
function normalizeIngredientHosts(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap(entry => {
    const host = normalizeCrystalHost(entry?.host);
    if (!host) return [];
    return [{ crystalUid: entry.crystalUid || null, host,
      removedFrom: Array.isArray(entry.removedFrom)
        ? entry.removedFrom.filter(place => place?.pilot
            || (place?.mechType && Number.isInteger(place.configIndex)))
          .map(place => place.pilot ? { pilot: true }
            : { mechType: place.mechType, configIndex: place.configIndex,
                slot: Number.isInteger(place.slot) && place.slot >= 0
                  ? place.slot : null }) : [] }];
  });
}
// Onde o cristal está de verdade: estoque, mecha ou cópia de arma.
export function findCrystalPlace(vault, uid) {
  const stock = (vault.crystalItems || []).find(c => c?.uid === uid);
  if (stock) return { crystal: stock, host: null,
    list: vault.crystalItems };
  for (const [mechType, list] of Object.entries(vault.mechCrystals || {})) {
    const crystal = (list || []).find(c => c?.uid === uid);
    if (crystal) return { crystal,
      host: { type: "mech", mechType }, list };
  }
  for (const [weaponId, copies] of Object.entries(vault.weaponCopies || {}))
    for (const copy of copies || []) {
      const crystal = (copy.crystals || []).find(c => c?.uid === uid);
      if (crystal) return { crystal,
        host: { type: "weapon", weaponId, copyUid: copy.uid },
        list: copy.crystals, copy };
    }
  return null;
}
export const crystalHostOf = (vault, uid) =>
  findCrystalPlace(vault, uid)?.host || null;
const sameHost = (a, b) => !!a && !!b && a.type === b.type
  && (a.type === "mech" ? a.mechType === b.mechType
    : a.copyUid === b.copyUid);
// Dono já travado em algum trabalho? (fila do cofre, lapidação,
// combinação). Devolve o trabalho ou null.
export function crystalHostLock(vault, host) {
  if (!host) return null;
  for (const job of vault.craftQueue || []) {
    if (!["crystal-apply", "crystal-remove"].includes(job?.kind)) continue;
    const jobHost = normalizeCrystalHost(job.host) || (job.copyUid
      ? { type: "weapon", weaponId: job.targetId, copyUid: job.copyUid }
      : null);
    if (sameHost(host, jobHost)) return job;
  }
  for (const job of vault.lapidationJobs || [])
    if (sameHost(host, normalizeCrystalHost(job.host))) return job;
  const fusionJobs = [
    ...(vault.fusionCylinders || []).map(c => c?.job).filter(Boolean),
    ...(vault.fusionQueue || [])];
  for (const job of fusionJobs)
    for (const entry of job.ingredientHosts || [])
      if (sameHost(host, normalizeCrystalHost(entry?.host))) return job;
  return null;
}
// Tira a cópia de todas as configurações guardando os lugares.
function stripCopyPlaces(vault, copyUid) {
  // Posição fixa: guarda o slot de onde saiu em cada configuração
  // (e o lugar do piloto, se era a pistola dele).
  const places = [];
  for (const [mechType, loadouts] of Object.entries(vault.loadouts || {}))
    for (let i = 0; i < (loadouts || []).length; i++)
      (loadouts[i] || []).forEach((entry, at) => {
        if (entry?.copy === copyUid)
          places.push({ mechType, configIndex: i,
            slot: Number.isInteger(entry.slot) && entry.slot >= 0
              ? entry.slot : at });
      });
  if (vault.pilotWeapon?.copy === copyUid) places.push({ pilot: true });
  for (const loadouts of Object.values(vault.loadouts || {}))
    for (let i = 0; i < (loadouts || []).length; i++)
      if (Array.isArray(loadouts[i]))
        loadouts[i] = loadouts[i]
          .filter(entry => entry?.copy !== copyUid);
  if (vault.pilotWeapon?.copy === copyUid) vault.pilotWeapon = null;
  return places;
}
// Oferta de reequipar (mesmo formato do arsenal.js): a tela
// pergunta configuração por configuração.
function queueReequip(vault, weaponId, copyUid, places) {
  if (!weaponId || !copyUid || !places?.length) return null;
  const exists = (vault.weaponCopies?.[weaponId] || [])
    .some(copy => copy.uid === copyUid);
  if (!exists) return null;
  vault.pendingReequip = (Array.isArray(vault.pendingReequip)
    ? vault.pendingReequip : [])
    .filter(offer => offer?.copyUid !== copyUid);
  const offer = { uid: `reequipar#${copyUid}`, weaponId, copyUid,
    places: places.map(place => ({ ...place })), createdAt: Date.now() };
  vault.pendingReequip.push(offer);
  return offer;
}
// Tempo de melhorar cristal equipado quando a ação era
// instantânea no estoque (polir/encaixar/quebrar): 1h, o mesmo
// de aplicar/tirar (suposição, sem número novo).
export const EQUIPPED_IMPROVE_MS = 3600000;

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
  // Partes removidas guardadas: fragmento válido, sem uid repetido.
  if (!Array.isArray(vault.crystalFragments)) vault.crystalFragments = [];
  const fragSeen = new Set();
  vault.crystalFragments = vault.crystalFragments.flatMap(raw => {
    const frag = normalizeCrystalFragment(raw);
    if (!frag) return [];
    if (frag.uid && fragSeen.has(frag.uid)) return [];
    if (!frag.uid) frag.uid = nextFragmentUid(vault, fragSeen);
    fragSeen.add(frag.uid);
    return [frag];
  });
  for (const uid of fragSeen) {
    const match = /^parte#(\d+)$/.exec(uid);
    if (match)
      vault.fragmentSeq = Math.max(Number(vault.fragmentSeq) || 0, Number(match[1]));
  }
  // Remoções em andamento: cristal ocupado até o relógio zerar.
  if (!Array.isArray(vault.lapidationJobs)) vault.lapidationJobs = [];
  const jobSeen = new Set();
  vault.lapidationJobs = vault.lapidationJobs.flatMap(raw => {
    if (!raw || typeof raw !== "object") return [];
    if (!["perfuracao", "purificacao", "polimento", "encaixe",
        "quebra-engaste"].includes(raw.action)) return [];
    if (typeof raw.crystalUid !== "string" || !raw.crystalUid) return [];
    // Cristal equipado melhorando fica no dono (arma/mecha
    // travado) — o trabalho vale onde o cristal estiver.
    if (!findCrystalPlace(vault, raw.crystalUid)) return [];
    if (jobSeen.has(raw.crystalUid)) return [];
    const slotIndex = Math.floor(Number(raw.slotIndex));
    if (!Number.isFinite(slotIndex) || slotIndex < 0) return [];
    jobSeen.add(raw.crystalUid);
    // Reusa o objeto (referência de quem chamou continua valendo).
    Object.assign(raw, {
      uid: typeof raw.uid === "string" && raw.uid ? raw.uid : null,
      slotIndex,
      waiting: raw.waiting === true,
      enqueuedAt: Number(raw.enqueuedAt) || Number(raw.startedAt) || 0,
      durationMs: Number(raw.durationMs) > 0 ? Number(raw.durationMs) : null,
      startedAt: Number(raw.startedAt) || 0,
      readyAt: Number(raw.readyAt) || 0,
      cost: Math.max(0, Math.floor(Number(raw.cost) || 0)),
      host: normalizeCrystalHost(raw.host),
      itemUid: typeof raw.itemUid === "string" ? raw.itemUid : null
    });
    return [raw];
  });
  for (const job of vault.lapidationJobs) {
    if (!job.uid) job.uid = nextLapidationJobUid(vault);
    const match = /^lapidacao#(\d+)$/.exec(job.uid);
    if (match) vault.lapidationJobSeq =
      Math.max(Number(vault.lapidationJobSeq) || 0, Number(match[1]));
  }
  // Cilindros de fusão permanentes (save antigo não tem nenhum:
  // combinar fica bloqueado até fabricar o primeiro — nada é
  // concedido de graça na migração). Job de combinação guarda os
  // ingredientes consumidos e o cristal filho já sorteado; ele só
  // entra no estoque quando o relógio zera.
  if (!Array.isArray(vault.fusionCylinders)) vault.fusionCylinders = [];
  if (!vault.biomeMat || typeof vault.biomeMat !== "object"
      || Array.isArray(vault.biomeMat)) vault.biomeMat = {};
  const cylinderSeen = new Set();
  vault.fusionCylinders = vault.fusionCylinders.flatMap(raw => {
    if (!raw || typeof raw !== "object") return [];
    if (!CRYSTAL_QUALITIES.includes(raw.quality)) return [];
    let uid = typeof raw.uid === "string" && raw.uid ? raw.uid : null;
    if (!uid || cylinderSeen.has(uid)) uid = nextCylinderUid(vault, cylinderSeen);
    cylinderSeen.add(uid);
    // Reusa o objeto: quem guardou a referência (tela/teste) vê
    // o estado novo depois de normalizar de novo.
    const cylinder = raw;
    cylinder.uid = uid;
    cylinder.waiting = raw.waiting === true;
    cylinder.enqueuedAt = Number(raw.enqueuedAt) || Number(raw.startedAt) || 0;
    cylinder.buildDurationMs = Number(raw.buildDurationMs) > 0
      ? Number(raw.buildDurationMs) : FUSION_CYLINDER_BUILD_MS;
    cylinder.startedAt = Number(raw.startedAt) || 0;
    cylinder.readyAt = Number(raw.readyAt) || 0;
    cylinder.ready = !cylinder.waiting
      && (raw.ready === true || !(Number(raw.readyAt) > 0));
    cylinder.biomes = Array.isArray(raw.biomes)
      ? raw.biomes.filter(b => typeof b === "string" && b).slice(0, 2) : [];
    const rawJob = raw.job;
    cylinder.job = null;
    const job = rawJob;
    if (job && typeof job === "object"
        && Array.isArray(job.ingredients) && job.child
        && typeof job.child === "object") {
      cylinder.job = job;
      Object.assign(job, {
        uid: typeof job.uid === "string" && job.uid ? job.uid : `combinacao#${uid}`,
        waiting: job.waiting === true,
        enqueuedAt: Number(job.enqueuedAt) || Number(job.startedAt) || 0,
        durationMs: Number(job.durationMs) > 0 ? Number(job.durationMs) : null,
        startedAt: Number(job.startedAt) || 0,
        readyAt: Number(job.readyAt) || 0,
        cost: Math.max(0, Math.floor(Number(job.cost) || 0)),
        kind: typeof job.kind === "string" ? job.kind : null,
        path: typeof job.path === "string" ? job.path : null,
        ingredientQuality: CRYSTAL_QUALITIES.includes(job.ingredientQuality)
          ? job.ingredientQuality : raw.quality,
        ingredients: job.ingredients.map(c => normalizeCrystal(c)),
        child: normalizeCrystal(job.child),
        divergent: Array.isArray(job.divergent) ? job.divergent : [],
        inheritanceWeights: job.inheritanceWeights || null,
        inheritanceChances: job.inheritanceChances || null,
        ingredientHosts: normalizeIngredientHosts(job.ingredientHosts)
      });
    } else if (job && typeof job === "object"
        && Array.isArray(job.ingredients)) {
      // Job corrompido (sem filho): devolve os ingredientes ao
      // estoque em vez de sumir com eles.
      const stockUids = new Set(vault.crystalItems.map(c => c.uid));
      for (const rawIngredient of job.ingredients) {
        const ingredient = normalizeCrystal(rawIngredient);
        if (ingredient.uid && !stockUids.has(ingredient.uid)) {
          vault.crystalItems.push(ingredient);
          stockUids.add(ingredient.uid);
        }
      }
      syncCrystalCounts(vault);
    }
    return [cylinder];
  });
  for (const uid of cylinderSeen) {
    const match = /^cilindro#(\d+)$/.exec(uid);
    if (match) vault.fusionCylinderSeq =
      Math.max(Number(vault.fusionCylinderSeq) || 0, Number(match[1]));
  }
  // Combinações esperando na fila por piloto (ainda sem cilindro
  // atribuído): ingredientes e filho já sorteados, igual ao job
  // dentro do cilindro. Job corrompido devolve os ingredientes.
  if (!Array.isArray(vault.fusionQueue)) vault.fusionQueue = [];
  vault.fusionQueue = vault.fusionQueue.flatMap(raw => {
    if (!raw || typeof raw !== "object") return [];
    if (!Array.isArray(raw.ingredients)) return [];
    if (!raw.child || typeof raw.child !== "object") {
      const stockUids = new Set(vault.crystalItems.map(c => c.uid));
      for (const rawIngredient of raw.ingredients) {
        const ingredient = normalizeCrystal(rawIngredient);
        if (ingredient.uid && !stockUids.has(ingredient.uid)) {
          vault.crystalItems.push(ingredient);
          stockUids.add(ingredient.uid);
        }
      }
      syncCrystalCounts(vault);
      return [];
    }
    Object.assign(raw, {
      uid: typeof raw.uid === "string" && raw.uid ? raw.uid : null,
      waiting: true,
      enqueuedAt: Number(raw.enqueuedAt) || Number(raw.startedAt) || 0,
      durationMs: Number(raw.durationMs) > 0 ? Number(raw.durationMs) : null,
      startedAt: 0, readyAt: 0,
      cost: Math.max(0, Math.floor(Number(raw.cost) || 0)),
      kind: typeof raw.kind === "string" ? raw.kind : null,
      path: typeof raw.path === "string" ? raw.path : null,
      ingredientQuality: CRYSTAL_QUALITIES.includes(raw.ingredientQuality)
        ? raw.ingredientQuality : "aspero",
      ingredients: raw.ingredients.map(c => normalizeCrystal(c)),
      child: normalizeCrystal(raw.child),
      divergent: Array.isArray(raw.divergent) ? raw.divergent : [],
      inheritanceWeights: raw.inheritanceWeights || null,
      inheritanceChances: raw.inheritanceChances || null,
      preferredCylinderUid: typeof raw.preferredCylinderUid === "string"
        ? raw.preferredCylinderUid : null,
      ingredientHosts: normalizeIngredientHosts(raw.ingredientHosts)
    });
    if (!raw.uid) {
      vault.fusionJobSeq = (Number(vault.fusionJobSeq) || 0) + 1;
      raw.uid = `combinacao#${vault.fusionJobSeq}`;
    }
    return [raw];
  });
  // Sequências de uid acompanham o que já existe no save.
  for (const uid of seen) {
    const match = /^(perola|gema)#(\d+)$/.exec(uid);
    if (!match) continue;
    const field = match[1] === "perola" ? "pearlSeq" : "gemSeq";
    vault[field] = Math.max(Number(vault[field]) || 0, Number(match[2]));
  }
  return vault;
}

function nextLapidationJobUid(vault) {
  vault.lapidationJobSeq = (Number(vault.lapidationJobSeq) || 0) + 1;
  return `lapidacao#${vault.lapidationJobSeq}`;
}
function nextCylinderUid(vault, seen = new Set()) {
  let uid;
  do {
    vault.fusionCylinderSeq = (Number(vault.fusionCylinderSeq) || 0) + 1;
    uid = `cilindro#${vault.fusionCylinderSeq}`;
  } while (seen.has(uid));
  return uid;
}
export const lapidationJobFor = (vault, crystalUid) =>
  (vault.lapidationJobs || []).find(job => job.crystalUid === crystalUid) || null;

// ===== Fila por cilindro + espera por piloto (Ygor 2026-12-28) =====
// Cada cilindro pronto faz UMA combinação por vez, em paralelo
// com os outros (3 cilindros = 3 coisas fazendo, uma em cada);
// fabricar cilindro novo é trabalho próprio e NÃO trava os
// cilindros prontos; remoção executa uma por vez. O que os
// pilotos limitam é a ESPERA: esperando = pilotos − 1 no total
// (1 piloto = nada esperando; trabalho que pode começar já,
// começa).
// Hoje só existe 1 piloto no código: a contagem lê do save
// (unlockedPilots / pilotCount / unlockedPilotCount), default 1,
// sem inventar campanha.
export function unlockedPilotCount(vault) {
  if (Array.isArray(vault?.unlockedPilots))
    return Math.max(1, vault.unlockedPilots.length);
  const n = Math.floor(Number(vault?.pilotCount
    ?? vault?.unlockedPilotCount) || 0);
  return Math.max(1, n || 1);
}
export const lapidationWaitingCapacity = vault =>
  Math.max(0, unlockedPilotCount(vault) - 1);
export const lapidationQueueCapacity = lapidationWaitingCapacity;

// Trabalhos da lapidação em andamento ou esperando, em ordem de
// entrada. kind: "remocao" | "combinacao" | "cilindro" (fabricar).
export function lapidationWorkQueue(vault) {
  const work = [];
  for (const job of vault.lapidationJobs || [])
    work.push({ kind: "remocao", job, waiting: job.waiting === true,
      enqueuedAt: Number(job.enqueuedAt) || Number(job.startedAt) || 0 });
  for (const cylinder of vault.fusionCylinders || []) {
    if (!cylinder.ready)
      work.push({ kind: "cilindro", cylinder,
        waiting: cylinder.waiting === true,
        enqueuedAt: Number(cylinder.enqueuedAt)
          || Number(cylinder.startedAt) || 0 });
    if (cylinder.job)
      work.push({ kind: "combinacao", cylinder, job: cylinder.job,
        waiting: cylinder.job.waiting === true,
        enqueuedAt: Number(cylinder.job.enqueuedAt)
          || Number(cylinder.job.startedAt) || 0 });
  }
  for (const job of vault.fusionQueue || [])
    work.push({ kind: "combinacao", job, waiting: true,
      enqueuedAt: Number(job.enqueuedAt) || 0 });
  return work.sort((a, b) => a.enqueuedAt - b.enqueuedAt);
}
const executingWork = vault =>
  lapidationWorkQueue(vault).filter(entry => !entry.waiting);

export const lapidationWaitingCount = vault =>
  lapidationWorkQueue(vault).filter(entry => entry.waiting).length;

// Trabalho que NÃO pode começar já cabe na espera?
// Esperando = pilotos − 1 no total.
export function lapidationQueueSlot(vault) {
  const capacity = lapidationWaitingCapacity(vault);
  if (lapidationWaitingCount(vault) >= capacity)
    return fail("fila-cheia",
      capacity <= 0
        ? "só há 1 piloto: nada fica esperando na lapidação — o que pode começar já começa, o resto espera liberar. Desbloqueie outro piloto na campanha pra enfileirar."
        : `fila de espera cheia: ${capacity} esperando (pilotos − 1), espera um trabalho começar.`);
  return { ok: true, capacity, waiting: true };
}

// Fragmento = potência removida guardada, esperando virar pérola
// ou gema na aba de partes. Herda cor/qualidade/forma/força.
export function normalizeCrystalFragment(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (!CRYSTAL_COLORS[raw.color] || !CRYSTAL_QUALITIES.includes(raw.quality)
    || !POTENCY_LETTERS.includes(raw.letter)) return null;
  const fragment = {
    uid: typeof raw.uid === "string" && raw.uid ? raw.uid : null,
    color: raw.color, quality: raw.quality, letter: raw.letter,
    powerMult: Number(raw.powerMult) > 0 ? Number(raw.powerMult) : 1,
    origin: typeof raw.origin === "string" ? raw.origin : null,
    fromCrystalUid: typeof raw.fromCrystalUid === "string" ? raw.fromCrystalUid : null
  };
  if (raw.novo === true) fragment.novo = true;
  return fragment;
}
function nextFragmentUid(vault, seen = new Set()) {
  let uid;
  do {
    vault.fragmentSeq = (Number(vault.fragmentSeq) || 0) + 1;
    uid = `parte#${vault.fragmentSeq}`;
  } while (seen.has(uid));
  return uid;
}
// Guarda a potência que saiu do cristal como fragmento no estoque.
function stashRemovedPotency(vault, crystal, letter, origin, slot = null) {
  const fragment = {
    uid: nextFragmentUid(vault),
    // Perfurar a potência divergente: a parte sai na cor do pai e
    // com a força dela (base ×1,5 + bônus do momento).
    color: slotDivergentColor(slot) || crystal.color,
    quality: crystal.quality, letter,
    powerMult: slot
      ? crystalSlotPotencyPct(crystal, slot)
        / CRYSTAL_QUALITY_RULE[crystal.quality].pct
      : deriveCrystalPowerMult(crystal),
    origin, fromCrystalUid: crystal.uid, novo: true
  };
  // Parte recém-removida aparece primeiro na aba (Ygor 2026-12-27).
  vault.crystalFragments.unshift(fragment);
  return fragment;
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
  if (lapidationJobFor(vault, uid))
    return fail("ocupado",
      "cristal ocupado num trabalho em andamento: espera terminar ou acelera com Mat");
  const place = findCrystalPlace(vault, uid);
  if (!place) {
    if (usedCrystalUids(vault).has(uid))
      return fail("indisponivel",
        "cristal reservado na fabricação: espera ficar pronto pra lapidar");
    return fail("nao-encontrado", "cristal não está no estoque");
  }
  if (!place.host && usedCrystalUids(vault).has(uid))
    return fail("indisponivel",
      "cristal reservado na fabricação: espera ficar pronto pra lapidar");
  if (place.host && crystalHostLock(vault, place.host))
    return fail("ocupado",
      place.host.type === "mech"
        ? "este mecha já está travado num trabalho de cristal: espera terminar"
        : "esta arma já está travada num trabalho de cristal: espera terminar");
  const check = canLapidate(place.crystal);
  if (!check.ok) return check;
  return { ok: true, crystal: place.crystal, host: place.host,
    list: place.list };
}

// Persiste o cristal mexido normalizado (potencies derivada,
// powerMult recalculado dos contadores) e devolve a cópia gravada.
function commitCrystal(vault, crystal) {
  const saved = normalizeCrystal(crystal, vault);
  const place = findCrystalPlace(vault, crystal.uid);
  if (place) {
    const index = place.list.findIndex(c => c.uid === crystal.uid);
    if (index >= 0) place.list[index] = saved;
  }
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

// ===== Perfuração / purificação / polimento =====
// Perfurar: remove a potência e abre o furo redondo "o". Não nasce
// pérola/gema daqui (coisas separadas): a potência removida fica
// guardada como fragmento pra transformar depois na aba de partes.
function startRemoval(vault, uid, slotIndex, action, options = {}) {
  const found = findStockCrystal(vault, uid);
  if (!found.ok) return found;
  const { crystal } = found;
  const counters = crystalModCounters(crystal);
  if (counters[action] >= LAPIDATION_LIMITS[action])
    return fail(`limite-${action}`,
      action === "perfuracao"
        ? `dá pra perfurar no máximo ${LAPIDATION_LIMITS.perfuracao} vezes o mesmo cristal`
        : `dá pra purificar no máximo ${LAPIDATION_LIMITS.purificacao} vezes o mesmo cristal`);
  const target = letterSlot(crystal, slotIndex);
  if (!target.ok) return target;
  const executing = (vault.lapidationJobs || []).some(j => !j.waiting);
  const slot = executing ? lapidationQueueSlot(vault)
    : { ok: true, waiting: false };
  if (!slot.ok) return slot;
  const cost = LAPIDATION_COSTS[action][crystal.quality];
  const chargeError = charge(vault, cost);
  if (chargeError) return chargeError;
  const now = Number.isFinite(Number(options.now)) && options.now != null
    ? Number(options.now) : Date.now();
  const durationMs = LAPIDATION_REMOVAL_MS[crystal.quality];
  const host = found.host || null;
  const removedFrom = host?.type === "weapon"
    ? stripCopyPlaces(vault, host.copyUid) : [];
  const job = {
    uid: nextLapidationJobUid(vault), crystalUid: crystal.uid,
    action, slotIndex, waiting: slot.waiting, enqueuedAt: now, durationMs,
    startedAt: slot.waiting ? 0 : now,
    readyAt: slot.waiting ? 0 : now + durationMs, cost,
    host, removedFrom
  };
  vault.lapidationJobs.push(job);
  return { ok: true, queued: true, waiting: slot.waiting, cost, durationMs,
    readyAt: job.readyAt, job, crystal };
}

// Perfurar/purificar não é instantâneo: entra na fila de remoção e
// o cristal fica ocupado até readyAt (ou até acelerar com Mat).
export function perforate(vault, uid, slotIndex, options = {}) {
  return startRemoval(vault, uid, slotIndex, "perfuracao", options);
}
export function purify(vault, uid, slotIndex, options = {}) {
  return startRemoval(vault, uid, slotIndex, "purificacao", options);
}

function applyRemoval(vault, job, rng) {
  const place = findCrystalPlace(vault, job.crystalUid);
  const crystal = place?.crystal;
  if (!crystal) return fail("nao-encontrado", "cristal não está no estoque");
  if (job.action === "polimento") {
    crystal.mods = { ...crystal.mods, polimento: true };
    crystal.polished = true;
    return { ok: true, action: job.action, cost: job.cost,
      crystal: commitCrystal(vault, crystal) };
  }
  if (job.action === "encaixe" || job.action === "quebra-engaste") {
    const slot = crystal.slots[job.slotIndex];
    if (!slot) return fail("slot-invalido", "esse espaço não existe neste cristal");
    if (job.action === "quebra-engaste") {
      if (!slot.socketed)
        return fail("slot-vazio", "não tem nada encaixado aqui pra quebrar");
      const broken = slot.socketed;
      // Quebrar o engaste também não gera slot: o espaço some.
      crystal.slots.splice(job.slotIndex, 1);
      return { ok: true, action: job.action, cost: job.cost, broken,
        crystal: commitCrystal(vault, crystal) };
    }
    const kind = slot.hole === "o" ? "perola" : "gema";
    const list = kind === "perola" ? vault.pearls : vault.gems;
    const index = list.findIndex(item => item.uid === job.itemUid);
    if (index < 0 || slot.letter || slot.socketed)
      return fail("incompativel", "não deu pra encaixar: confere o espaço e a peça");
    const [item] = list.splice(index, 1);
    delete item.novo;
    crystal.slots[job.slotIndex] = { hole: slot.hole, socketed: item };
    return { ok: true, action: job.action, cost: job.cost, item,
      crystal: commitCrystal(vault, crystal) };
  }
  const check = canLapidate(crystal);
  if (!check.ok) return check;
  const counters = crystalModCounters(crystal);
  if (counters[job.action] >= LAPIDATION_LIMITS[job.action])
    return fail(`limite-${job.action}`, "limite dessa remoção já atingido");
  const target = letterSlot(crystal, job.slotIndex);
  if (!target.ok) return target;
  if (job.action === "perfuracao") {
    const fragment = stashRemovedPotency(vault, crystal,
      target.slot.letter, "perfuracao", target.slot);
    crystal.slots.splice(job.slotIndex, 1); // sem slot novo (Ygor)
    crystal.mods = { ...crystal.mods, perfuracao: counters.perfuracao + 1 };
    return { ok: true, action: job.action, cost: job.cost, fragment,
      crystal: commitCrystal(vault, crystal) };
  }
  const lostLetter = target.slot.letter;
  // Todas as restantes melhoram pelo mesmo valor sorteado
  // (+5 a +10, uma casa decimal) — inclusive a divergente.
  const roll = Math.min(0.999999, Math.max(0, Number(rng()) || 0));
  const bonusRoll = Math.round((5 + roll * 5) * 10) / 10;
  crystal.purifyBonusPct = Math.round(
    (crystalBonusPct(crystal) + bonusRoll) * 10) / 10;
  crystal.slots.splice(job.slotIndex, 1); // sem slot novo (Ygor)
  crystal.mods = { ...crystal.mods, purificacao: counters.purificacao + 1 };
  return { ok: true, action: job.action, cost: job.cost, lostLetter,
    bonusRoll, crystal: commitCrystal(vault, crystal) };
}

// Aplica as remoções vencidas (e avança a fila por piloto: o
// próximo esperando começa sozinho). Job que não dá mais pra
// aplicar (save mexido na mão) devolve o custo e sai da fila.
export function completeLapidationJobs(vault, now = Date.now(),
  rng = Math.random) {
  return advanceLapidationQueue(vault, now, rng).removals;
}

// Acelerar igual à fabricação: 1000 Mat = -1h. Se zerar, aplica já.
export function accelerateLapidationJob(vault, jobUid,
  now = Date.now(), rng = Math.random) {
  normalizeLapidationVault(vault);
  const job = vault.lapidationJobs.find(j => j.uid === jobUid);
  if (!job) return fail("nao-encontrado", "essa remoção não está em andamento");
  if (job.waiting)
    return fail("na-fila", "essa remoção ainda está esperando na fila: só dá pra acelerar a que está executando");
  const chargeError = charge(vault, LAPIDATION_ACCELERATE_MAT);
  if (chargeError) return chargeError;
  job.readyAt -= LAPIDATION_ACCELERATE_MS;
  const completed = completeLapidationJobs(vault, now, rng)
    .find(entry => entry.job.uid === jobUid) || null;
  return { ok: true, cost: LAPIDATION_ACCELERATE_MAT, job,
    readyAt: job.readyAt, completed };
}

// ===== Cilindros de fusão =====
// Estado derivado do relógio: fabricando (readyAt no futuro),
// ocupado (combinação em andamento) ou livre. Permanente: depois
// de pronto nunca some nem gasta.
export function fusionCylinderStatus(cylinder, now = Date.now()) {
  if (!cylinder) return "inexistente";
  if (cylinder.waiting || cylinder.job?.waiting) return "na-fila";
  if (!cylinder.ready && (Number(cylinder.readyAt) || 0) > now)
    return "fabricando";
  if (cylinder.job) return "ocupado";
  if (!cylinder.ready) return "fabricando";
  return "livre";
}
export function fusionCylinderTimerAt(cylinder, now = Date.now()) {
  const status = fusionCylinderStatus(cylinder, now);
  if (status === "fabricando") return Number(cylinder.readyAt) || 0;
  if (status === "ocupado") return Number(cylinder.job.readyAt) || 0;
  return null;
}

// Tem cilindro livre pra combinar essa qualidade? Prefere o de
// menor qualidade suficiente (não gasta o rutilado numa
// combinação áspera se há um áspero livre), depois o mais antigo.
export function fusionCylinderAvailability(vault, quality, now = Date.now()) {
  normalizeLapidationVault(vault);
  const cylinders = vault.fusionCylinders;
  const sufficient = cylinders
    .filter(c => qualityRank(c.quality) >= qualityRank(quality));
  const free = sufficient
    .filter(c => fusionCylinderStatus(c, now) === "livre")
    .sort((a, b) => qualityRank(a.quality) - qualityRank(b.quality)
      || (a.startedAt || 0) - (b.startedAt || 0));
  if (free.length) return { ok: true, cylinder: free[0] };
  const label = CRYSTAL_QUALITY_LABEL[quality] || quality;
  if (!cylinders.length)
    return fail("sem-cilindro",
      `combinar exige um cilindro de fusão: fabrique um de qualidade ${label} ou maior`);
  if (!sufficient.length)
    return fail("cilindro-qualidade",
      `nenhum cilindro alcança ${label}: o cilindro só combina a qualidade dele ou inferior`);
  if (sufficient.some(c => ["fabricando", "na-fila"]
      .includes(fusionCylinderStatus(c, now))))
    return fail("cilindro-fabricando",
      `o cilindro pra ${label} ainda está fabricando: espera ficar pronto ou acelera`);
  return fail("cilindro-ocupado",
    `cilindro ocupado combinando: espera liberar, acelera ou usa outro cilindro`);
}
export const freeFusionCylinder = (vault, quality, now = Date.now()) =>
  fusionCylinderAvailability(vault, quality, now).cylinder || null;

// Fabricar cilindro: 3000 Mat genérico + 1000 de material de um
// bioma + 1000 de outro bioma (5000 no total) + 6 cristais
// escolhidos da qualidade do cilindro. Tudo validado antes de
// debitar qualquer coisa — recusa não consome nada. Cristal com
// pérola/gema engastada não entra (não destrói o engaste);
// polido pode ser consumido como material, é escolha do jogador.
export function buildFusionCylinder(vault,
  { quality, crystalUids, biomes, now = Date.now() } = {}) {
  normalizeLapidationVault(vault);
  if (!CRYSTAL_QUALITIES.includes(quality))
    return fail("qualidade-invalida", "escolha a qualidade do cilindro");
  const cost = FUSION_CYLINDER_COST;
  if (!Array.isArray(crystalUids) || crystalUids.length !== cost.crystals
      || new Set(crystalUids).size !== cost.crystals)
    return fail("quantidade-invalida",
      `fabricar o cilindro consome ${cost.crystals} cristais ${CRYSTAL_QUALITY_LABEL[quality]}s escolhidos`);
  if (!Array.isArray(biomes) || biomes.length !== cost.biomeCount
      || new Set(biomes).size !== cost.biomeCount
      || biomes.some(b => typeof b !== "string" || !b))
    return fail("biomas-invalidos",
      `escolha ${cost.biomeCount} biomas diferentes (${cost.biomeMatEach} de material de cada um)`);
  const used = usedCrystalUids(vault);
  const crystals = [];
  for (const uid of crystalUids) {
    const crystal = vault.crystalItems.find(c => c.uid === uid);
    if (!crystal || used.has(uid) || crystalHostOf(vault, uid))
      return fail("indisponivel",
        "cristal aplicado, reservado ou fora do estoque não vira cilindro");
    if (crystal.quality !== quality)
      return fail("qualidade-diferente",
        `os ${cost.crystals} cristais precisam ser ${CRYSTAL_QUALITY_LABEL[quality]}s, igual ao cilindro`);
    if (crystal.revealed === false)
      return fail("nao-revelado", "cristal ainda não revelado não vira cilindro");
    if (crystal.slots.some(slot => slot.socketed))
      return fail("com-engaste",
        "cristal com pérola/gema engastada não vira cilindro: quebre o engaste antes (a peça se perde)");
    crystals.push(crystal);
  }
  if (!Number.isFinite(vault.mat) || vault.mat < cost.genericMat)
    return fail("sem-mat",
      `Mat genérico insuficiente: precisa de ${cost.genericMat}, tem ${Math.floor(vault.mat || 0)}`);
  for (const biome of biomes) {
    const have = Math.floor(Number(vault.biomeMat[biome]) || 0);
    if (have < cost.biomeMatEach)
      return fail("sem-material-bioma",
        `material de bioma insuficiente: precisa de ${cost.biomeMatEach} de cada um dos dois biomas escolhidos`);
  }
  // Fabricar é trabalho próprio: começa já e não impede usar
  // cilindro pronto (Ygor 2026-12-28).
  const slot = { ok: true, waiting: false };
  vault.mat -= cost.genericMat;
  for (const biome of biomes) vault.biomeMat[biome] -= cost.biomeMatEach;
  vault.crystalItems = vault.crystalItems
    .filter(c => !crystalUids.includes(c.uid));
  syncCrystalCounts(vault);
  const cylinder = {
    uid: nextCylinderUid(vault), quality,
    waiting: slot.waiting, enqueuedAt: now,
    buildDurationMs: FUSION_CYLINDER_BUILD_MS,
    startedAt: slot.waiting ? 0 : now,
    readyAt: slot.waiting ? 0 : now + FUSION_CYLINDER_BUILD_MS,
    ready: false, biomes: [...biomes], job: null
  };
  vault.fusionCylinders.push(cylinder);
  return { ok: true, waiting: slot.waiting, cylinder, cost: { ...cost },
    durationMs: FUSION_CYLINDER_BUILD_MS, readyAt: cylinder.readyAt,
    consumed: [...crystalUids],
    consumedCrystals: crystals.map(c => structuredClone(c)) };
}

// Avança a fila por piloto: conclui o que venceu (remoção,
// cilindro fabricado, combinação) e promove o próximo esperando,
// que começa sozinho no instante em que o anterior terminou
// (tempo offline conta). Só 1 executa por vez; trabalhos antigos
// em paralelo terminam nos relógios deles e a fila só promove
// quando nenhum estiver executando.
function promoteWaitingLapidationWork(vault, startAt) {
  let promoted = 0;
  for (const entry of lapidationWorkQueue(vault).filter(e => e.waiting)) {
    if (entry.kind === "remocao") {
      if ((vault.lapidationJobs || []).some(j => !j.waiting)) continue;
      const job = entry.job;
      const crystal = vault.crystalItems.find(c => c.uid === job.crystalUid);
      const duration = Number(job.durationMs) > 0 ? Number(job.durationMs)
        : LAPIDATION_REMOVAL_MS[crystal?.quality] || LAPIDATION_REMOVAL_MS.aspero;
      job.waiting = false; job.startedAt = startAt;
      job.readyAt = startAt + duration;
      promoted++;
      continue;
    }
    if (entry.kind === "cilindro") {
      // Fabricação esperando (save antigo): começa já, é trabalho
      // próprio e não trava cilindro pronto.
      const cylinder = entry.cylinder;
      cylinder.waiting = false; cylinder.startedAt = startAt;
      cylinder.readyAt = startAt
        + (Number(cylinder.buildDurationMs) || FUSION_CYLINDER_BUILD_MS);
      promoted++;
      continue;
    }
    if (entry.cylinder) { // job dentro de cilindro: só se ele liberou
      if (entry.cylinder.job !== entry.job) continue;
      const job = entry.job;
      job.waiting = false; job.startedAt = startAt;
      job.readyAt = startAt + (Number(job.durationMs) > 0
        ? Number(job.durationMs)
        : fusionCombineMs(job.ingredientQuality, job.ingredients?.length));
      promoted++;
      continue;
    }
    // Combinação esperando: entra no cilindro livre que alcançar
    // a qualidade (cada cilindro faz a sua, em paralelo).
    const job = entry.job;
    const cylinder = vault.fusionCylinders
      .filter(c => c.ready && !c.job
        && (!job.preferredCylinderUid || c.uid === job.preferredCylinderUid)
        && qualityRank(c.quality) >= qualityRank(job.ingredientQuality))
      .sort((a, b) => qualityRank(a.quality) - qualityRank(b.quality)
        || (a.startedAt || 0) - (b.startedAt || 0))[0];
    if (!cylinder) continue;
    vault.fusionQueue = vault.fusionQueue.filter(j => j.uid !== job.uid);
    job.waiting = false; job.startedAt = startAt;
    job.readyAt = startAt + (Number(job.durationMs) > 0
      ? Number(job.durationMs)
      : fusionCombineMs(job.ingredientQuality, job.ingredients?.length));
    cylinder.job = job;
    promoted++;
  }
  return promoted;
}

function advanceLapidationQueue(vault, now = Date.now(), rng = Math.random) {
  normalizeLapidationVault(vault);
  const removals = [], built = [], combinations = [];
  for (let guard = 0; guard < 200; guard++) {
    const due = [];
    for (const job of vault.lapidationJobs)
      if (!job.waiting && job.readyAt <= now)
        due.push({ kind: "remocao", job, readyAt: job.readyAt });
    for (const cylinder of vault.fusionCylinders) {
      if (!cylinder.ready && !cylinder.waiting && cylinder.readyAt <= now)
        due.push({ kind: "cilindro", cylinder, readyAt: cylinder.readyAt });
      const job = cylinder.job;
      if (job && !job.waiting && job.readyAt <= now)
        due.push({ kind: "combinacao", cylinder, job, readyAt: job.readyAt });
    }
    due.sort((a, b) => a.readyAt - b.readyAt);
    if (!due.length) {
      // Nada vencido: quem estava esperando e já pode começar
      // (cilindro livre, remoção livre) começa agora.
      if (promoteWaitingLapidationWork(vault, now)) continue;
      break;
    }
    const entry = due[0];
    if (entry.kind === "remocao") {
      vault.lapidationJobs = vault.lapidationJobs
        .filter(j => j.uid !== entry.job.uid);
      const result = applyRemoval(vault, entry.job, rng);
      if (!result.ok)
        vault.mat = (Number(vault.mat) || 0) + entry.job.cost;
      if (entry.job.host?.type === "weapon")
        queueReequip(vault, entry.job.host.weaponId,
          entry.job.host.copyUid, entry.job.removedFrom);
      removals.push({ job: entry.job, ...result });
    } else if (entry.kind === "cilindro") {
      entry.cylinder.ready = true;
      built.push(entry.cylinder);
    } else {
      const { cylinder, job } = entry;
      cylinder.job = null;
      for (const hostEntry of job.ingredientHosts || [])
        if (hostEntry.host?.type === "weapon")
          queueReequip(vault, hostEntry.host.weaponId,
            hostEntry.host.copyUid, hostEntry.removedFrom);
      const child = normalizeCrystal(job.child, vault);
      if (!vault.crystalItems.some(c => c.uid === child.uid))
        vault.crystalItems.push(child);
      syncCrystalCounts(vault);
      combinations.push({ ok: true, job, cylinder,
        cylinderUid: cylinder.uid, crystal: child,
        divergent: job.divergent || [],
        consumed: job.ingredients.map(c => c.uid),
        consumedCrystals: job.ingredients.map(c => structuredClone(c)),
        kind: job.kind, cost: job.cost,
        inheritanceWeights: job.inheritanceWeights,
        inheritanceChances: job.inheritanceChances });
    }
    // Quem esperava e pode começar entra quando este terminou.
    promoteWaitingLapidationWork(vault, entry.readyAt || now);
  }
  return { removals, built, combinations };
}

// Conclui o que venceu: cilindro fabricado vira "pronto" (uma vez,
// pra tela avisar) e combinação pronta entrega o cristal filho ao
// estoque e libera o cilindro. Também avança a fila por piloto.
export function completeFusionCylinders(vault, now = Date.now()) {
  const { built, combinations } = advanceLapidationQueue(vault, now);
  return { built, combinations };
}
export const completeFusionJobs = (vault, now = Date.now()) =>
  completeFusionCylinders(vault, now).combinations;

// Acelerar cilindro igual à fabricação: 1000 Mat = -1h, no timer
// que estiver correndo (fabricando ou combinando). Zerar conclui.
export function accelerateFusionCylinder(vault, cylinderUid,
  now = Date.now()) {
  normalizeLapidationVault(vault);
  completeFusionCylinders(vault, now);
  const cylinder = vault.fusionCylinders.find(c => c.uid === cylinderUid);
  if (!cylinder) return fail("nao-encontrado", "esse cilindro não existe");
  const status = fusionCylinderStatus(cylinder, now);
  if (status === "livre")
    return fail("cilindro-livre", "esse cilindro já está livre, sem fila pra adiantar");
  if (status === "na-fila")
    return fail("na-fila", "esse cilindro ainda está esperando na fila: só dá pra acelerar o trabalho que está executando");
  const chargeError = charge(vault, LAPIDATION_ACCELERATE_MAT);
  if (chargeError) return chargeError;
  if (status === "fabricando") cylinder.readyAt -= LAPIDATION_ACCELERATE_MS;
  else cylinder.job.readyAt -= LAPIDATION_ACCELERATE_MS;
  const done = completeFusionCylinders(vault, now);
  return { ok: true, cost: LAPIDATION_ACCELERATE_MAT, cylinder,
    status, readyAt: status === "fabricando"
      ? cylinder.readyAt : cylinder.job?.readyAt ?? now,
    built: done.built.find(c => c.uid === cylinderUid) || null,
    completed: done.combinations
      .find(entry => entry.cylinderUid === cylinderUid) || null };
}

// ===== Áspero sem modificação adianta fila em 30min =====
// "Sem nenhuma modificação" = áspero revelado, sem contador de
// modificação (perfuração/purificação/refino/berloque/origem de
// combinação/polimento), sem furo, sem engaste, sem potência
// divergente e sem bônus de purificação. Cristal novo (recém-
// ganho, ainda não visto) conta como sem modificação. Nome dado
// pelo jogador não é modificação do cristal e não bloqueia.
export function isUnmodifiedRoughCrystal(crystal) {
  if (!crystal || typeof crystal !== "object") return false;
  const c = normalizeCrystal(crystal);
  return c.quality === "aspero" && c.revealed !== false
    && crystalModCount(c) === 0
    && !isDivergentCrystal(c)
    && !(Number(c.purifyBonusPct) > 0)
    && c.slots.length === CRYSTAL_QUALITY_RULE.aspero.potencies
    && c.slots.every(slot => slot.letter && !slot.socketed && !slot.hole);
}
export function listRoughAccelerators(vault) {
  normalizeLapidationVault(vault);
  const used = usedCrystalUids(vault);
  return vault.crystalItems.filter(c =>
    !used.has(c.uid) && isUnmodifiedRoughCrystal(c));
}

// Gasta um áspero sem modificação pra adiantar 30min de uma fila:
// { kind: "remocao", jobUid } (perfuração/purificação),
// { kind: "cilindro", cylinderUid } (fabricando ou combinando) ou
// { kind: "fabricacao", jobUid } (fila de fabricação do cofre).
// Também aceita "remocao:<uid>" / "cilindro:<uid>" /
// "fabricacao:<uid>". Fila inválida ou já pronta recusa SEM
// consumir o cristal.
export function accelerateWithRoughCrystal(vault, target, roughUid,
  now = Date.now(), rng = Math.random) {
  normalizeLapidationVault(vault);
  const parsed = typeof target === "string"
    ? { kind: target.split(":")[0],
        jobUid: target.split(":").slice(1).join(":"),
        cylinderUid: target.split(":").slice(1).join(":") }
    : target || {};
  const kind = { remocao: "remocao", lapidacao: "remocao",
    cilindro: "cilindro", fabricacao: "fabricacao" }[parsed.kind];
  if (!kind) return fail("fila-invalida", "fila desconhecida pra adiantar");
  // Conclui o que já venceu antes de gastar cristal à toa.
  completeFusionCylinders(vault, now);
  completeLapidationJobs(vault, now, rng);
  let timer = null, cylinder = null, job = null;
  if (kind === "remocao") {
    job = vault.lapidationJobs.find(j => j.uid === parsed.jobUid);
    if (!job) return fail("nao-encontrado", "essa remoção não está em andamento");
    if (job.waiting)
      return fail("na-fila", "essa remoção ainda está esperando na fila: só dá pra adiantar a que está executando");
    timer = job;
  } else if (kind === "cilindro") {
    cylinder = vault.fusionCylinders
      .find(c => c.uid === (parsed.cylinderUid || parsed.jobUid));
    if (!cylinder) return fail("nao-encontrado", "esse cilindro não existe");
    const status = fusionCylinderStatus(cylinder, now);
    if (status === "livre")
      return fail("cilindro-livre", "esse cilindro já está livre, sem fila pra adiantar");
    if (status === "na-fila")
      return fail("na-fila", "esse cilindro ainda está esperando na fila: só dá pra adiantar o trabalho que está executando");
    timer = status === "fabricando" ? cylinder : cylinder.job;
    job = cylinder.job;
  } else {
    job = (vault.craftQueue || []).find(j => j && j.uid === parsed.jobUid);
    if (!job) return fail("nao-encontrado", "essa fabricação não está na fila");
    timer = job;
  }
  if (!(Number(timer.readyAt) > now))
    return fail("ja-pronto", "essa fila já terminou: nada pra adiantar");
  const rough = listRoughAccelerators(vault).find(c => c.uid === roughUid);
  if (!rough)
    return fail("aspero-invalido",
      "só cristal áspero sem nenhuma modificação adianta fila");
  vault.crystalItems = vault.crystalItems.filter(c => c.uid !== roughUid);
  syncCrystalCounts(vault);
  timer.readyAt -= ROUGH_ACCELERATE_MS;
  let completed = null, built = null;
  if (kind === "remocao")
    completed = completeLapidationJobs(vault, now, rng)
      .find(entry => entry.job.uid === job.uid) || null;
  else if (kind === "cilindro") {
    const done = completeFusionCylinders(vault, now);
    built = done.built.find(c => c.uid === cylinder.uid) || null;
    completed = done.combinations
      .find(entry => entry.cylinderUid === cylinder.uid) || null;
  }
  // Fabricação: quem entrega é completeCraftQueue da tela; aqui só
  // o relógio anda (readyAt pode ficar no passado = pronto).
  return { ok: true, kind, consumed: roughUid,
    consumedCrystal: structuredClone(rough),
    advancedMs: ROUGH_ACCELERATE_MS, readyAt: timer.readyAt,
    cylinder, job, built, completed };
}

// Porta de entrada de pérola nova. A origem fechada pelo Ygor
// (2026-12-26) é a parte removida: transformFragment() abaixo
// entrega o item por aqui. Criação de GEMAS excluída (Ygor
// 2027-01-02: "só criação de pérolas agora") — gema antiga do
// save continua no estoque e encaixável no slot legado "-".
export function grantSocketedItem(vault, { kind, color, quality, letter, powerMult = 1 } = {}) {
  if (kind === "gema")
    return fail("gema-excluida", "não se cria gema nova: só pérola agora");
  if (kind !== "perola")
    return fail("tipo-invalido", "item novo é só pérola");
  if (!CRYSTAL_COLORS[color] || !CRYSTAL_QUALITIES.includes(quality)
    || !POTENCY_LETTERS.includes(letter))
    return fail("item-invalido", "cor, qualidade ou potência inválida");
  normalizeLapidationVault(vault);
  const item = {
    uid: nextItemUid(vault, kind), kind, color, quality, letter,
    powerMult: Number(powerMult) > 0 ? Number(powerMult) : 1,
    novo: true
  };
  // Pérola/gema recém-criada entra no início do estoque, pra
  // aparecer de primeira na grade de encaixe (Ygor 2026-12-27).
  vault.pearls.unshift(item);
  return { ok: true, item };
}

// ===== Aba de partes: fragmento vira pérola =====
// Transformar consome o fragmento e entrega pérola (redondinha)
// herdando cor/qualidade/forma/força dele, pagando
// LAPIDATION_COSTS.transformarParte pela qualidade. Sem Mat ou
// fragmento inexistente: recusa sem consumir nada.
export function transformFragment(vault, fragmentUid, kind) {
  if (kind === "gema")
    return fail("gema-excluida", "não se cria gema nova: parte removida só vira pérola agora");
  if (kind !== "perola")
    return fail("tipo-invalido", "parte só vira pérola");
  normalizeLapidationVault(vault);
  const index = vault.crystalFragments.findIndex(f => f.uid === fragmentUid);
  if (index < 0)
    return fail("nao-encontrado", "essa parte removida não está no seu estoque");
  const fragment = vault.crystalFragments[index];
  const cost = LAPIDATION_COSTS.transformarParte[fragment.quality];
  const chargeError = charge(vault, cost);
  if (chargeError) return chargeError;
  vault.crystalFragments.splice(index, 1);
  const granted = grantSocketedItem(vault, {
    kind, color: fragment.color, quality: fragment.quality,
    letter: fragment.letter, powerMult: fragment.powerMult
  });
  if (!granted.ok) { // não deve acontecer: fragmento já normalizado
    vault.crystalFragments.splice(index, 0, fragment);
    vault.mat += cost;
    return granted;
  }
  return { ok: true, cost, fragment, item: granted.item };
}

// Ação instantânea no estoque vira trabalho com tempo quando o
// cristal está equipado: o dono fica travado até terminar.
function startEquippedJob(vault, found, action, slotIndex, cost,
    options = {}) {
  const executing = (vault.lapidationJobs || []).some(j => !j.waiting);
  const slot = executing ? lapidationQueueSlot(vault)
    : { ok: true, waiting: false };
  if (!slot.ok) return slot;
  const chargeError = charge(vault, cost);
  if (chargeError) return chargeError;
  const now = Number.isFinite(Number(options.now)) && options.now != null
    ? Number(options.now) : Date.now();
  const host = found.host;
  const removedFrom = host?.type === "weapon"
    ? stripCopyPlaces(vault, host.copyUid) : [];
  const job = {
    uid: nextLapidationJobUid(vault), crystalUid: found.crystal.uid,
    action, slotIndex, waiting: slot.waiting, enqueuedAt: now,
    durationMs: EQUIPPED_IMPROVE_MS,
    startedAt: slot.waiting ? 0 : now,
    readyAt: slot.waiting ? 0 : now + EQUIPPED_IMPROVE_MS, cost,
    host, removedFrom, itemUid: options.itemUid || null
  };
  vault.lapidationJobs.push(job);
  return { ok: true, queued: true, waiting: slot.waiting, cost,
    durationMs: EQUIPPED_IMPROVE_MS, readyAt: job.readyAt, job,
    crystal: found.crystal, host };
}

export function polish(vault, uid, options = {}) {
  const found = findStockCrystal(vault, uid);
  if (!found.ok) return found;
  const { crystal } = found;
  const cost = LAPIDATION_COSTS.polimento[crystal.quality];
  if (found.host)
    return startEquippedJob(vault, found, "polimento", 0, cost, options);
  const chargeError = charge(vault, cost);
  if (chargeError) return chargeError;
  crystal.mods = { ...crystal.mods, polimento: true };
  crystal.polished = true;
  return { ok: true, cost, crystal: commitCrystal(vault, crystal) };
}

// ===== Engastar (definitivo) / quebrar engaste =====
// Slot "o" aceita pérola, slot "-" aceita gema. Grátis (assumido).
export function socket(vault, uid, slotIndex, itemUid, options = {}) {
  const found = findStockCrystal(vault, uid);
  if (!found.ok) return found;
  const { crystal } = found;
  if (found.host) {
    const slot0 = crystal.slots[slotIndex];
    if (!slot0) return fail("slot-invalido", "esse espaço não existe neste cristal");
    if (slot0.letter || slot0.socketed)
      return fail("slot-ocupado", "esse espaço não está livre pra encaixar");
    const kind0 = slot0.hole === "o" ? "perola" : "gema";
    const list0 = kind0 === "perola" ? vault.pearls : vault.gems;
    if (!list0.some(item => item.uid === itemUid))
      return fail("nao-encontrado",
        `essa ${kind0 === "gema" ? "gema" : "pérola"} não está no seu estoque`);
    return startEquippedJob(vault, found, "encaixe", slotIndex, 0,
      { ...options, itemUid });
  }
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
  delete item.novo; // encaixou: já viu, não é mais novidade
  crystal.slots[slotIndex] = { hole: slot.hole, socketed: item };
  return { ok: true, cost: 0, crystal: commitCrystal(vault, crystal), item };
}

// Engaste é DEFINITIVO (Ygor 2026-12-28): pérola/gema engastada
// NÃO volta pro estoque. Pra liberar o furo tem que QUEBRAR a
// peça — ela e a potência dela se perdem pra sempre.
export function unsocket() {
  return fail("engaste-definitivo",
    "engaste é definitivo: a peça não volta pro estoque. Pra liberar o furo, quebre a pérola/gema engastada — ela e a potência dela se perdem.");
}
export function breakSocketed(vault, uid, slotIndex, options = {}) {
  const found = findStockCrystal(vault, uid);
  if (!found.ok) return found;
  const { crystal } = found;
  if (found.host) {
    if (!crystal.slots[slotIndex])
      return fail("slot-invalido", "esse espaço não existe neste cristal");
    if (!crystal.slots[slotIndex].socketed)
      return fail("slot-vazio", "não tem nada encaixado aqui pra quebrar");
    return startEquippedJob(vault, found, "quebra-engaste",
      slotIndex, 0, options);
  }
  const slot = crystal.slots[slotIndex];
  if (!slot) return fail("slot-invalido", "esse espaço não existe neste cristal");
  if (!slot.socketed)
    return fail("slot-vazio", "não tem nada encaixado aqui pra quebrar");
  const broken = slot.socketed;
  crystal.slots.splice(slotIndex, 1); // sem slot novo (Ygor)
  return { ok: true, cost: 0, broken,
    crystal: commitCrystal(vault, crystal) };
}

// ===== Fusão =====
// Mistura de 2 como tinta (Ygor 2026-12-26): primária + primária
// diferente = secundária, na MESMA qualidade dos pais (inclusive
// áspero, gerando secundária áspera que não nasce sozinha).
// Outras combinações de 2 NÃO misturam: mesma cor (subir pede 3),
// primária+secundária, secundária+secundária e variantes ficam fora.
export const PAINT_MIX = {
  "amarelo+azul": "verde", "azul+vermelho": "roxo", "amarelo+vermelho": "laranja"
};
export const paintMixColor = (a, b) =>
  PAINT_MIX[[a, b].sort().join("+")] || null;
// Três funções com nomes próprios (Ygor 2026-12-27): Fusão (2,
// tinta), Junção (3 cores -> variante) e Ascendência
// (3 iguais, mesma cor e qualidade -> qualidade maior).
// "subir"/"misturar"/"melhoria" são nomes internos antigos de
// ascendência/junção, aceitos como apelido.
export const FUSION_PATH_SIZE = { ascendencia: 3, melhoria: 3, juncao: 3, subir: 3, misturar: 3, tinta: 2 };
export const FUSION_PATH_KIND = { ascendencia: "subir", melhoria: "subir", juncao: "misturar",
  subir: "subir", misturar: "misturar", tinta: "tinta" };
// Qualidades permitidas por caminho: Fusão (2, tinta) e Junção
// (3 cores -> variante) aceitam áspero, perfeito e rutilado —
// sai na mesma qualidade dos pais (variante áspera/perfeita/
// rutilada, Ygor 2026-12-28). Ascendência (3 iguais) aceita
// áspero e perfeito — rutilado não sobe, já é a qualidade máxima.
export const FUSION_QUALITIES = ["aspero", "perfeito", "rutilado"];
export const JUNCTION_QUALITIES = ["aspero", "perfeito"];

function fusionResult(crystals) {
  if (crystals.length === 2) {
    const [a, b] = crystals;
    if (a.quality !== b.quality)
      return fail("qualidades-diferentes", "combinar 2 pede cristais da mesma qualidade");
    if (!FUSION_QUALITIES.includes(a.quality))
      return fail("qualidade-invalida", "combinar 2 aceita cristal áspero, perfeito ou rutilado");
    const color = paintMixColor(a.color, b.color);
    if (!color)
      return fail("combinacao-invalida",
        "combinar 2 só mistura primária com primária diferente: azul+amarelo=verde, vermelho+azul=roxo, vermelho+amarelo=laranja");
    return { ok: true, color, quality: a.quality };
  }
  const [first] = crystals;
  if (crystals.some(c => c.quality !== first.quality))
    return fail("qualidades-diferentes", "combinar 3 pede cristais da mesma qualidade");
  const colors = crystals.map(c => c.color);
  if (colors.every(color => color === first.color)) {
    const next = CRYSTAL_QUALITIES[CRYSTAL_QUALITIES.indexOf(first.quality) + 1];
    if (!next)
      return fail("qualidade-maxima",
        "3 iguais rutilados não sobem: rutilado já é a qualidade máxima");
    return { ok: true, color: first.color, quality: next };
  }
  // Junção (Ygor 2026-12-28): a variante sai na qualidade dos 3
  // combinados — 3 ásperos -> variante áspera, 3 perfeitos ->
  // perfeita, 3 rutilados -> rutilada.
  const junctionQuality = first.quality;
  // Precedência assumida: quentes/frias antes de primárias/secundárias.
  if (colors.every(color => FUSION_WARM_COLORS.includes(color)))
    return { ok: true, color: "obsidiana", quality: junctionQuality };
  if (colors.every(color => FUSION_COLD_COLORS.includes(color)))
    return { ok: true, color: "opala", quality: junctionQuality };
  if (colors.every(color => CRYSTAL_COLORS[color].group === "primaria"))
    return { ok: true, color: "agata", quality: junctionQuality };
  if (colors.every(color => CRYSTAL_COLORS[color].group === "secundaria"))
    return { ok: true, color: "opaco", quality: junctionQuality };
  return fail("combinacao-invalida",
    "essa combinação não fecha: precisa ser 3 iguais, 3 quentes, 3 frias, 3 primárias ou 3 secundárias");
}

// Prévia das três funções: Ascendência (3 iguais → mesma cor,
// qualidade acima), Junção (3 cores que combinam → variante
// Obsidiana/Opala/Ágata/Opaco, na qualidade dos 3) e Fusão (2 como
// tinta). A prévia diz o que SAI antes de confirmar, e
// fusionCandidates filtra quem combina com o que já foi escolhido
// dentro da função aberta.
export function fusionPreview(crystals, path = null) {
  if (!Array.isArray(crystals) || ![2, 3].includes(crystals.length))
    return fail("quantidade-invalida", "combinar pede 2 ou 3 cristais");
  const result = fusionResult(crystals.map(c => normalizeCrystal(c)));
  if (!result.ok) return result;
  const kind = crystals.length === 2 ? "tinta"
    : crystals.every(c => c.color === crystals[0].color) ? "subir" : "misturar";
  if (path && FUSION_PATH_KIND[path] !== kind)
    return fail("caminho-errado", kind === "tinta"
      ? "2 primárias diferentes misturam como tinta"
      : kind === "subir"
        ? "3 iguais sobem de qualidade"
        : "3 cores diferentes combinam como variante");
  return { ...result, kind,
    label: `${CRYSTAL_COLORS[result.color].label} ${CRYSTAL_QUALITY_LABEL[result.quality]}` };
}

// Cristal que pode entrar numa fusão: revelado, não polido, sem
// pérola/gema engastada (mesmas travas do fuseCrystals).
export function fusionEligible(crystal) {
  const c = normalizeCrystal(crystal);
  return c.revealed !== false && !c.polished
    && !c.slots.some(slot => slot.socketed);
}


// Ascendência (Ygor 2026-12-27): a grade só mostra quem está
// apto — cristal de um tipo (cor + qualidade) do qual o jogador
// tem 3 ou mais disponíveis (contando os já escolhidos). Tipo
// com só 2 nem aparece, desde a abertura da tela.
export function ascensionAptPool(selected, pool) {
  const counts = new Map();
  for (const c of [...(selected || []), ...(pool || [])]) {
    const key = `${c.color}|${c.quality}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return (pool || []).filter(c =>
    JUNCTION_QUALITIES.includes(c.quality)
    && (counts.get(`${c.color}|${c.quality}`) || 0) >= 3);
}

// Quem combina com os já escolhidos (0, 1 ou 2) num caminho: só
// entra quem ainda permite fechar um trio válido com o estoque que
// sobra. É o filtro da lista — clicou num, o resto some.
export function fusionCandidates(selected, available, path = null) {
  const sel = (selected || []).map(c => normalizeCrystal(c));
  const target = FUSION_PATH_SIZE[path] || 3;
  if (sel.length >= target) return [];
  const selUids = new Set(sel.map(c => c.uid));
  let pool = (available || []).map(c => normalizeCrystal(c))
    .filter(c => !selUids.has(c.uid) && fusionEligible(c));
  if (FUSION_PATH_KIND[path] === "subir") pool = ascensionAptPool(sel, pool);
  // Completar só depende de cor/qualidade: representantes por tipo,
  // com contagem, pra não varrer o estoque inteiro a cada clique.
  const types = new Map();
  for (const c of pool) {
    const key = `${c.color}|${c.quality}`;
    if (!types.has(key)) types.set(key, { sample: c, count: 0 });
    types.get(key).count++;
  }
  const typeList = [...types.values()];
  const canComplete = chosen => {
    const need = target - chosen.length;
    if (need === 0) return fusionPreview(chosen, path).ok;
    const used = new Map();
    for (const c of chosen.slice(sel.length)) {
      const key = `${c.color}|${c.quality}`;
      used.set(key, (used.get(key) || 0) + 1);
    }
    const walk = (start, picked) => {
      if (picked.length === need)
        return fusionPreview([...chosen, ...picked], path).ok;
      for (let i = start; i < typeList.length; i++) {
        const { sample, count } = typeList[i];
        const key = `${sample.color}|${sample.quality}`;
        if ((used.get(key) || 0) >= count) continue;
        used.set(key, (used.get(key) || 0) + 1);
        if (walk(i, [...picked, sample])) return true;
        used.set(key, used.get(key) - 1);
      }
      return false;
    };
    return walk(0, []);
  };
  return pool.filter(c => canComplete([...sel, c]));
}

// O que pode sair dos escolhidos até agora (prévia parcial): todos
// os resultados distintos alcançáveis completando o trio.
export function fusionOutcomes(selected, available, path = null) {
  const sel = (selected || []).map(c => normalizeCrystal(c));
  const target = FUSION_PATH_SIZE[path] || 3;
  if (sel.length === target) {
    const preview = fusionPreview(sel, path);
    return preview.ok ? [preview] : [];
  }
  const outcomes = new Map();
  const walk = chosen => {
    if (chosen.length === target) {
      const preview = fusionPreview(chosen, path);
      if (preview.ok) outcomes.set(`${preview.color}|${preview.quality}`, preview);
      return;
    }
    // Resultado só depende de cor/qualidade: um representante por tipo.
    const seenTypes = new Set();
    for (const c of fusionCandidates(chosen, available, path)) {
      const key = `${c.color}|${c.quality}`;
      if (seenTypes.has(key)) continue;
      seenTypes.add(key);
      walk([...chosen, c]);
    }
  };
  walk(sel);
  return [...outcomes.values()];
}

// Busca pelo resultado desejado (Ygor 2026-12-26): na fusão/
// junção o jogador digita o que quer CRIAR e a lista mostra os
// ingredientes que levam àquilo — "verde" na fusão (tinta) mostra
// azuis e amarelos, "laranja" mostra vermelhos e amarelos,
// "Obsidiana" na junção mostra as cores quentes; e
// depois de clicar numa peça, só sobra quem ainda fecha AQUELE
// resultado com os já escolhidos. Vale pra todo resultado: cor
// (com ou sem acento) e, se digitar, qualidade do cristal que sai
// ("verde rutilado" = azul+amarelo rutilados; "azul perfeito" na
// ascendência = 3 azuis ásperos). Só qualidade ("rutilado")
// também funciona. Sem cor nem qualidade na busca, devolve null e
// a tela cai na busca comum (nome/potência) sobre os combináveis.
const foldFusionText = text => String(text || "").toLowerCase()
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export function parseFusionDesired(query, path = null) {
  const words = foldFusionText(query).split(/[^a-z]+/).filter(Boolean);
  if (!words.length) return null;
  const color = Object.keys(CRYSTAL_COLORS).find(key =>
    words.includes(foldFusionText(key))
    || words.includes(foldFusionText(CRYSTAL_COLORS[key].label)));
  const quality = CRYSTAL_QUALITIES.find(key =>
    words.includes(foldFusionText(key))
    || words.includes(foldFusionText(CRYSTAL_QUALITY_LABEL[key])));
  if (!color && !quality) return null;
  const desired = { color: color || null, quality: quality || null, path };
  desired.label = [color ? CRYSTAL_COLORS[color].label : null,
    quality ? CRYSTAL_QUALITY_LABEL[quality] : null].filter(Boolean).join(" ");
  return desired;
}
// O resultado (cor/qualidade) bate com o desejado? Campo vazio no
// desejo aceita qualquer valor naquele campo.
const fusionMatchesDesired = (preview, desired) => preview.ok
  && (!desired.color || preview.color === desired.color)
  && (!desired.quality || preview.quality === desired.quality);
// Quem combina com os escolhidos E ainda consegue fechar o
// resultado desejado com o estoque que sobra. Mesma ideia de
// fusionCandidates, mas a conclusão precisa sair no resultado
// pedido — escolhido que não leva ao desejado esvazia a lista.
export function fusionCandidatesForResult(selected, available, path, desired) {
  if (!desired) return fusionCandidates(selected, available, path);
  const sel = (selected || []).map(c => normalizeCrystal(c));
  const target = FUSION_PATH_SIZE[path] || 3;
  if (sel.length >= target) return [];
  const selUids = new Set(sel.map(c => c.uid));
  let pool = (available || []).map(c => normalizeCrystal(c))
    .filter(c => !selUids.has(c.uid) && fusionEligible(c));
  if (FUSION_PATH_KIND[path] === "subir") pool = ascensionAptPool(sel, pool);
  // Conclusão só depende de cor/qualidade: representantes por tipo,
  // com contagem, respeitando quantos de cada tipo existem.
  const types = new Map();
  for (const c of pool) {
    const key = `${c.color}|${c.quality}`;
    if (!types.has(key)) types.set(key, { sample: c, count: 0 });
    types.get(key).count++;
  }
  const typeList = [...types.values()];
  const canCloseDesired = chosen => {
    const need = target - chosen.length;
    if (need === 0)
      return fusionMatchesDesired(fusionPreview(chosen, path), desired);
    const used = new Map();
    for (const c of chosen.slice(sel.length)) {
      const key = `${c.color}|${c.quality}`;
      used.set(key, (used.get(key) || 0) + 1);
    }
    const walk = (start, picked) => {
      if (picked.length === need)
        return fusionMatchesDesired(
          fusionPreview([...chosen, ...picked], path), desired);
      for (let i = start; i < typeList.length; i++) {
        const { sample, count } = typeList[i];
        const key = `${sample.color}|${sample.quality}`;
        if ((used.get(key) || 0) >= count) continue;
        used.set(key, (used.get(key) || 0) + 1);
        if (walk(i, [...picked, sample])) return true;
        used.set(key, used.get(key) - 1);
      }
      return false;
    };
    return walk(0, []);
  };
  return pool.filter(c => canCloseDesired([...sel, c]));
}

// Herança de potência na fusão (Ygor 2026-12-26): cada espaço do
// cristal novo é sorteado com peso por forma/letra:
//   peso(letra) = 1 + ocorrências da letra nos 3 cristais de entrada
// (contando só potências naturais ainda presentes). Base 1 mantém
// chance de novidade; repetição puxa o resultado pra perto dos pais.
// Ex.: forma aparecendo 4× nos pais → peso 5 de 17 ≈ 29% por espaço
// (sorteio puro seria 20%; forma ausente dos pais fica 1 de 17 ≈ 6%);
// os 3 cheios da mesma forma (12×) → 13 de 17 ≈ 76%.
export function fusionInheritanceWeights(crystals) {
  const weights = Object.fromEntries(POTENCY_LETTERS.map(l => [l, 1]));
  for (const raw of crystals || []) {
    const c = normalizeCrystal(raw);
    for (const slot of c.slots)
      if (slot.letter && weights[slot.letter] != null) weights[slot.letter]++;
  }
  return weights;
}
export function fusionPotencyChances(crystals) {
  const weights = fusionInheritanceWeights(crystals);
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  return Object.fromEntries(POTENCY_LETTERS.map(l => [l, weights[l] / total]));
}
function drawInheritedPotency(weights, rng) {
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  let roll = Math.min(0.999999, Math.max(0, rng())) * total;
  for (const letter of POTENCY_LETTERS) {
    roll -= weights[letter];
    if (roll < 0) return letter;
  }
  return POTENCY_LETTERS[POTENCY_LETTERS.length - 1];
}

// Cristal divergente (Ygor 2026-12-28): filho de fusão ou junção
// tem 5% de chance de nascer com uma ou duas potências herdadas
// de um pai — forma e cor do pai naquele espaço (ex.: 🔴+🟡 → 🟠
// com uma potência amarela). A força ×1,5 mora em crystals.js.
// Ascendência (3 iguais, mesma cor) e drop não rolam divergente.
export const DIVERGENT_CHANCE = 0.05;
export function rollDivergentSlots(slots, parents, childColor, rng = Math.random) {
  const roll = () => {
    const value = Number(rng());
    return Number.isFinite(value) ? Math.min(0.999999, Math.max(0, value)) : 0.999999;
  };
  if (roll() >= DIVERGENT_CHANCE) return [];
  const count = Math.min(slots.length, roll() < 0.5 ? 1 : 2);
  const parentSlots = (parents || []).flatMap(parent =>
    normalizeCrystal(parent).slots
      .filter(slot => slot.letter)
      .map(slot => ({ letter: slot.letter,
        color: slotDivergentColor(slot) || parent.color })))
    .filter(entry => entry.color !== childColor);
  if (!parentSlots.length) return [];
  const free = slots.map((_, index) => index);
  const divergent = [];
  for (let i = 0; i < count && free.length; i++) {
    const at = Math.min(free.length - 1, Math.floor(roll() * free.length));
    const slotIndex = free.splice(at, 1)[0];
    const inherited = parentSlots[
      Math.min(parentSlots.length - 1, Math.floor(roll() * parentSlots.length))];
    slots[slotIndex] = { ...slots[slotIndex], letter: inherited.letter,
      divergentColor: inherited.color };
    divergent.push({ slotIndex, letter: inherited.letter,
      color: inherited.color });
  }
  return divergent;
}

// Combinar entra na fila de um cilindro de fusão livre que
// alcance a qualidade dos ingredientes (1 por vez em cada um).
// Sem cilindro livre da qualidade certa recusa sem consumir nada
// — não há caminho instantâneo por fora. O filho é sorteado na
// entrada (herança/divergente dos pais) e só entra no estoque
// quando completeFusionCylinders conclui o job. Tempo: combinar
// 2 = tempo da remoção pela qualidade; combinar 3 = o dobro.
// Fila por piloto vale aqui também (ver lapidationQueueSlot).
export function fuseCrystals(vault, uids, rng = Math.random, path = null,
  options = {}) {
  if (!Array.isArray(uids) || ![2, 3].includes(uids.length)
    || new Set(uids).size !== uids.length)
    return fail("quantidade-invalida", "combinar pede 2 ou 3 cristais diferentes");
  const now = Number.isFinite(Number(options.now)) && options.now != null
    ? Number(options.now) : Date.now();
  normalizeLapidationVault(vault);
  completeFusionCylinders(vault, now);
  const crystals = [];
  const ingredientHosts = [];
  for (const uid of uids) {
    const found = findStockCrystal(vault, uid);
    if (!found.ok) return found;
    if (found.crystal.slots.some(slot => slot.socketed))
      return fail("com-engaste",
        "cristal com pérola/gema engastada não combina: quebre o engaste antes (a peça se perde)");
    crystals.push(found.crystal);
    if (found.host) ingredientHosts.push({ crystalUid: uid,
      host: found.host, removedFrom: [] });
  }
  // Dois cristais do mesmo dono na mesma combinação: o dono
  // trava uma vez só, mas sairiam dois trabalhos sobre ele.
  const hostKeys = ingredientHosts.map(e => e.host.type === "mech"
    ? `mech:${e.host.mechType}` : `weapon:${e.host.copyUid}`);
  if (new Set(hostKeys).size !== hostKeys.length)
    return fail("ocupado",
      "dois cristais do mesmo mecha/arma na mesma combinação não dá: um de cada vez");
  const result = fusionPreview(crystals, path);
  if (!result.ok) return result;
  const ingredientQuality = crystals[0].quality;
  // Fila por cilindro: cilindro livre que alcança a qualidade
  // executa já (em paralelo com os outros); sem cilindro livre,
  // espera se couber na espera (pilotos − 1).
  let cylinder = null;
  let waiting = false;
  if (options.cylinderUid) {
    cylinder = vault.fusionCylinders
      .find(c => c.uid === options.cylinderUid);
    if (!cylinder)
      return fail("sem-cilindro", "esse cilindro de fusão não existe");
    if (qualityRank(cylinder.quality) < qualityRank(ingredientQuality))
      return fail("cilindro-qualidade",
        `esse cilindro só combina até ${CRYSTAL_QUALITY_LABEL[cylinder.quality]}: `
        + `não alcança ${CRYSTAL_QUALITY_LABEL[ingredientQuality]}`);
    if (fusionCylinderStatus(cylinder, now) !== "livre") {
      const slot = lapidationQueueSlot(vault);
      if (!slot.ok) return slot;
      waiting = true;
    }
  } else {
    const availability = fusionCylinderAvailability(
      vault, ingredientQuality, now);
    if (availability.ok) cylinder = availability.cylinder;
    else if (["cilindro-ocupado", "cilindro-fabricando"]
        .includes(availability.code)) {
      const slot = lapidationQueueSlot(vault);
      if (!slot.ok) return slot;
      waiting = true;
    } else return availability;
  }
  const slot = { ok: true, waiting };
  // Tinta gera secundária e junção gera variante na qualidade dos
  // pais (cores que não nascem sozinhas nessa qualidade): exceção
  // declarada, é o ganho de misturar cedo (Ygor 2026-12-28).
  const cost = LAPIDATION_COSTS.fusao[ingredientQuality];
  const chargeError = charge(vault, cost);
  if (chargeError) return chargeError;
  vault.crystalItems = vault.crystalItems.filter(c => !uids.includes(c.uid));
  // Ingrediente equipado sai do dono agora; o dono fica travado
  // até a combinação terminar (arma fora das configurações).
  for (const entry of ingredientHosts) {
    const place = findCrystalPlace(vault, entry.crystalUid);
    if (place) {
      const at = place.list.findIndex(c => c.uid === entry.crystalUid);
      if (at >= 0) place.list.splice(at, 1);
    }
    if (entry.host.type === "weapon")
      entry.removedFrom = stripCopyPlaces(vault, entry.host.copyUid);
  }
  syncCrystalCounts(vault);
  const rule = CRYSTAL_QUALITY_RULE[result.quality];
  const inheritanceWeights = fusionInheritanceWeights(crystals);
  const potencies = Array.from({ length: rule.potencies },
    () => drawInheritedPotency(inheritanceWeights, rng));
  const slots = potencies.map(letter =>
    ({ letter, pct: rollPotencyPct(result.quality, rng) }));
  // Divergente só em fusão/junção, depois do sorteio comum das
  // potências (ascendência não rola).
  const divergent = result.kind === "subir" ? []
    : rollDivergentSlots(slots, crystals, result.color, rng);
  const crystal = {
    uid: nextCrystalUid(vault), color: result.color, quality: result.quality,
    potencies: slots.map(slot => slot.letter), slots,
    powerMult: 1, revealed: true, novo: true,
    // Origem registrada: nasceu de fusão (2, tinta), de junção
    // (3 cores) ou de ascendência (3 iguais) — conta como
    // modificação na ordem padrão da lista.
    mods: result.kind === "tinta" ? { fusao: 1 }
      : result.kind === "subir" ? { ascendencia: 1 } : { juncao: 1 }
  };
  syncCrystalCounts(vault);
  // Combinar 3 leva o dobro de combinar 2 (Ygor 2026-12-28).
  const durationMs = fusionCombineMs(ingredientQuality, crystals.length);
  vault.fusionJobSeq = (Number(vault.fusionJobSeq) || 0) + 1;
  const job = {
    uid: `combinacao#${vault.fusionJobSeq}`,
    waiting: slot.waiting, enqueuedAt: now, durationMs,
    startedAt: slot.waiting ? 0 : now,
    readyAt: slot.waiting ? 0 : now + durationMs, cost,
    kind: result.kind, path, ingredientQuality,
    ingredients: crystals.map(c => structuredClone(c)),
    child: crystal, divergent, inheritanceWeights,
    inheritanceChances: fusionPotencyChances(crystals),
    preferredCylinderUid: slot.waiting ? (options.cylinderUid || null) : null,
    ingredientHosts
  };
  if (slot.waiting) vault.fusionQueue.push(job);
  else cylinder.job = job;
  // consumedCrystals: retrato dos consumidos pra tela comparar o
  // que entrou com o que saiu quando a combinação terminar. O
  // filho em si só aparece na conclusão (completeFusionCylinders).
  return { ok: true, queued: true, waiting: slot.waiting, cost, cylinder,
    cylinderUid: cylinder?.uid || null,
    job, readyAt: job.readyAt, durationMs,
    preview: result, consumed: [...uids],
    consumedCrystals: crystals.map(c => structuredClone(c)),
    kind: result.kind, inheritanceWeights,
    inheritanceChances: job.inheritanceChances };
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
  delete item.novo;
  vault.berloque.pearls.push(item);
  return { ok: true, cost: 0, berloque: vault.berloque, item };
}

export function berloqueUnsocket(vault, pearlUid) {
  normalizeLapidationVault(vault);
  const index = vault.berloque.pearls.findIndex(item => item.uid === pearlUid);
  if (index < 0)
    return fail("nao-encontrado", `pérola ${pearlUid} não está no berloque`);
  const [item] = vault.berloque.pearls.splice(index, 1);
  delete item.novo;
  vault.pearls.push(item);
  return { ok: true, cost: 0, berloque: vault.berloque, item };
}

// ===== Força e efeitos =====
export const crystalPowerMult = crystal => deriveCrystalPowerMult(crystal);

// Potências que valem de verdade: naturais presentes (com o
// powerMult do cristal) + engastadas (com cor/qualidade/força
// próprias). pct é a força em % (ex.: rutilado purificado 2× = 50).
export function effectivePotencies(crystal) {
  const c = normalizeCrystal(crystal);
  const out = [];
  c.slots.forEach((slot, slotIndex) => {
    if (slot.letter) {
      const divergentColor = slotDivergentColor(slot);
      const pct = round4(crystalSlotPotencyPct(c, slot));
      out.push({
        letter: slot.letter, color: divergentColor || c.color,
        quality: c.quality,
        powerMult: pct / CRYSTAL_QUALITY_RULE[c.quality].pct,
        source: divergentColor ? "divergente" : "natural", slotIndex,
        divergent: !!divergentColor,
        ...(divergentColor ? { divergentColor } : {}),
        pct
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

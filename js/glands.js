// glands.js — glândulas como item individual mínimo (Ygor 2026-12-28).
// Módulo puro e testável: tipos, qualidades, migração do save antigo
// e contagens. O sistema completo de efeitos (proposta-glandulas.md)
// ainda NÃO está implementado: aqui só identidade da peça — tipo,
// qualidade e, na evoluída, o top Alpha/Beta/Ômega. O efeito aplicado
// continua sendo o bônus genérico que já existia, por nível.
//
// Migração do save antigo (regra dele, 2026-12-28 15:13): apática é
// nível 1, perfeita é nível 2, mutagênica é nível 3. Nas qualidades
// novas (apática/mutagênica/evoluída/hologênica) isso vira:
//   apática antiga    -> apática (nível 1)
//   perfeita antiga   -> mutagênica (nível 2)
//   mutagênica antiga -> evoluída (nível 3), top sorteado
// Glândula antiga não tinha tipo: ganha um sorteado entre os 8.
// Uma vez só, com marca no save; rodar de novo não remigra nem
// ressorteia tipo/top de quem já migrou.

export const GLAND_TYPES = [
  "toxofora", "sarcogena", "semioquimica", "quimiofagica",
  "esporifera", "sinaptomimetica", "ferrostea", "mioelastica",
];
export const GLAND_TYPE_LABEL = {
  toxofora: "toxófora",
  sarcogena: "sarcógena",
  semioquimica: "semioquímica",
  quimiofagica: "quimiofágica",
  esporifera: "esporífera",
  sinaptomimetica: "sinaptomimética",
  ferrostea: "ferróstea",
  mioelastica: "mioelástica",
};
export const GLAND_QUALITIES = ["apatica", "mutagenica", "evoluida", "hologenica"];
export const GLAND_LEVEL = { apatica: 1, mutagenica: 2, evoluida: 3, hologenica: 4 };
export const GLAND_QUALITY_LABEL = {
  apatica: "apática", mutagenica: "mutagênica",
  evoluida: "evoluída", hologenica: "hologênica",
};
export const GLAND_QUALITY_PLURAL = {
  apatica: "apáticas", mutagenica: "mutagênicas",
  evoluida: "evoluídas", hologenica: "hologênicas",
};
export const GLAND_TOPS = ["alpha", "beta", "omega"];
export const GLAND_FOCUSES = ["mecha", "piloto", "arma"];
export const GLAND_FOCUS_LABEL = { mecha: "mecha", piloto: "piloto", arma: "arma branca" };
export const GLAND_TOP_LABEL = { alpha: "Alpha", beta: "Beta", omega: "Ômega" };
// Qualidade antiga -> qualidade nova, pelo nível (regra dele acima).
export const LEGACY_GLAND_QUALITY = {
  apatica: "apatica", perfeita: "mutagenica", mutagenica: "evoluida",
};
// Bônus genérico que já existia, agora lido pelo nível novo:
// nível 1 apática +3% velocidade; nível 2 (era perfeita) +5% dano;
// nível 3 (era mutagênica) +5% vida e +3% velocidade. Hologênica
// não tem efeito aplicado ainda — não inventar número pra ela.
export const GLAND_MECH_EFFECT = {
  apatica: { spd: 0.03 },
  mutagenica: { dmg: 0.05 },
  evoluida: { hp: 0.05, spd: 0.03 },
};
// Bônus de dano em cópia de arma (era GLAND_BONUS do arsenal):
// mesmos valores por nível; hologênica fora até o sistema existir.
export const GLAND_COPY_BONUS = { apatica: 0.02, mutagenica: 0.04, evoluida: 0.06 };

const roll01 = rng => Math.max(0, Math.min(0.999999, Number(rng()) || 0));
const pick = (list, rng) => list[Math.floor(roll01(rng) * list.length)];

export function nextGlandUid(vault) {
  vault.glandSeq = (Number(vault.glandSeq) || 0) + 1;
  return `glandula#${vault.glandSeq}`;
}

// Qualidade de uma glândula guardada, aceitando o formato antigo
// (string com a qualidade) e o novo (objeto). Sem migração: string
// antiga lê pelo nível dela.
export function glandQualityOf(raw) {
  // String é formato antigo (lê pelo nível: mutagênica antiga é
  // nível 3); objeto já é formato novo, qualidade como está.
  if (typeof raw === "string")
    return LEGACY_GLAND_QUALITY[raw]
      || (GLAND_QUALITIES.includes(raw) ? raw : null);
  return GLAND_QUALITIES.includes(raw?.quality) ? raw.quality : null;
}
export const glandLabel = raw => {
  const quality = glandQualityOf(raw);
  if (!quality) return "glândula";
  const type = typeof raw === "object" && GLAND_TYPES.includes(raw?.type)
    ? GLAND_TYPE_LABEL[raw.type] : null;
  const top = (quality === "evoluida" || quality === "hologenica")
    && GLAND_TOPS.includes(raw?.top)
    ? GLAND_TOP_LABEL[raw.top] : null;
  return [type, GLAND_QUALITY_LABEL[quality], top].filter(Boolean).join(" ");
};

// Peça nova já no formato atual. Evoluída nasce com top sorteado;
// as outras qualidades não têm top.
export function makeGland(vault, quality, rng = Math.random, type = null, top = null) {
  const q = GLAND_QUALITIES.includes(quality) ? quality : "apatica";
  return {
    uid: nextGlandUid(vault),
    type: GLAND_TYPES.includes(type) ? type : pick(GLAND_TYPES, rng),
    quality: q,
    top: q === "evoluida" || q === "hologenica"
      ? (GLAND_TOPS.includes(top) ? top : q === "evoluida" ? pick(GLAND_TOPS, rng) : null)
      : null,
    ...(q === "mutagenica" ? { focus: pick(GLAND_FOCUSES, rng) } : {}),
  };
}

// Normaliza uma peça guardada sem perder nada: tipo/top que faltam
// são sorteados uma vez e ficam gravados na peça.
export function normalizeGland(vault, raw, rng = Math.random, { legacy = false } = {}) {
  const quality = legacy
    ? (LEGACY_GLAND_QUALITY[typeof raw === "string" ? raw : raw?.quality]
      || glandQualityOf(raw) || "apatica")
    : (glandQualityOf(raw) || "apatica");
  const gland = {
    uid: typeof raw?.uid === "string" && raw.uid ? raw.uid : nextGlandUid(vault),
    type: GLAND_TYPES.includes(raw?.type) ? raw.type : pick(GLAND_TYPES, rng),
    quality,
    top: quality === "evoluida"
      ? (GLAND_TOPS.includes(raw?.top) ? raw.top : pick(GLAND_TOPS, rng))
      : quality === "hologenica" && GLAND_TOPS.includes(raw?.top)
        ? raw.top : null,
  };
  // Beta que já aceitou a modificação (trocou o benefício) gira
  // 90° na forma (Ygor, 2026-12-28). Save antigo sem o campo é
  // Beta não modificada; só o true gravado conta.
  if (gland.top === "beta" && raw?.betaModified === true)
    gland.betaModified = true;
  // Foco da mutagênica (mecha/piloto/arma branca): a que dropa no
  // nível 2 nasce com foco sorteado (proposta); peça antiga sem foco
  // ganha um sorteado uma vez e fica gravado.
  if (GLAND_FOCUSES.includes(raw?.focus)) gland.focus = raw.focus;
  else if (quality === "mutagenica") gland.focus = pick(GLAND_FOCUSES, rng);
  return gland;
}

// vault.glands segue como contagem por qualidade (formato que o
// resto do jogo lê), sempre derivada das peças em vault.glandItems.
export function syncGlandCounts(vault) {
  if (!Array.isArray(vault.glandItems)) vault.glandItems = [];
  vault.glands = Object.fromEntries(GLAND_QUALITIES.map(q => [q, 0]));
  for (const gland of vault.glandItems)
    if (GLAND_QUALITIES.includes(gland?.quality)) vault.glands[gland.quality]++;
  return vault.glands;
}
export const glandCount = vault =>
  (Array.isArray(vault?.glandItems) ? vault.glandItems.length : 0);
export function glandCountsByType(vault) {
  const counts = Object.fromEntries(GLAND_TYPES.map(t => [t, 0]));
  for (const gland of vault?.glandItems || [])
    if (GLAND_TYPES.includes(gland?.type)) counts[gland.type]++;
  return counts;
}
export function glandCountsByTop(vault) {
  const counts = Object.fromEntries(GLAND_TOPS.map(t => [t, 0]));
  for (const gland of vault?.glandItems || [])
    if (gland?.quality === "evoluida" && GLAND_TOPS.includes(gland?.top))
      counts[gland.top]++;
  return counts;
}

// Ganha glândula nova (drop, dev, teste): peça com tipo sorteado.
export function grantGland(vault, quality, rng = Math.random) {
  if (!Array.isArray(vault.glandItems)) vault.glandItems = [];
  const gland = makeGland(vault, quality, rng);
  vault.glandItems.push(gland);
  syncGlandCounts(vault);
  return gland;
}
// Dev (Ygor 2026-12-28): gera glândula específica direto no cofre,
// tipo/qualidade/top escolhidos, sem sorteio de identidade.
export function grantSpecificGland(vault, { type, quality, top = null, qty = 1 } = {}, rng = Math.random) {
  if (!Array.isArray(vault.glandItems)) vault.glandItems = [];
  const n = Math.max(1, Math.min(99, Math.floor(Number(qty) || 1)));
  const made = [];
  for (let i = 0; i < n; i++) {
    const gland = makeGland(vault, quality, rng, type, top);
    vault.glandItems.push(gland); made.push(gland);
  }
  syncGlandCounts(vault);
  return made;
}
// Devolve peças pro estoque (desmanche de arma, fila cancelada):
// a peça volta como ela é, sem ressortear tipo/top.
export function returnGlands(vault, glands, rng = Math.random) {
  if (!Array.isArray(vault.glandItems)) vault.glandItems = [];
  for (const raw of glands || [])
    vault.glandItems.push(normalizeGland(vault, raw, rng));
  syncGlandCounts(vault);
  return vault.glandItems;
}
// Tira peças do estoque na ordem de qualidades pedida (fabricação
// pega a melhor primeiro, como já era). Sem estoque bastante pra
// tudo, não tira nada.
export function takeGlands(vault, qualities, qty) {
  const items = Array.isArray(vault.glandItems) ? vault.glandItems : [];
  const taken = [];
  const used = new Set();
  for (const quality of qualities || []) {
    for (const gland of items) {
      if (taken.length >= qty) break;
      if (gland.quality === quality && !used.has(gland.uid)) {
        used.add(gland.uid);
        taken.push(gland);
      }
    }
    if (taken.length >= qty) break;
  }
  if (taken.length < qty) return null;
  vault.glandItems = items.filter(gland => !used.has(gland.uid));
  syncGlandCounts(vault);
  return taken;
}
export const takeGlandOfQuality = (vault, quality) =>
  takeGlands(vault, [quality], 1)?.[0] || null;

// Migração uma vez só. Estoque antigo era contagem por qualidade
// (vault.glands) sem peça: cada unidade vira uma peça com tipo
// sorteado e a qualidade nova do nível dela. Glândula guardada em
// cópia de arma e na fila de fabricação (string antiga) vira peça
// no lugar, sem sair de onde está. Glândula já aplicada no mecha
// virou bônus genérico no mechBonus e não tem peça pra migrar —
// o bônus fica como está.
export function migrateLegacyGlands(vault, rng = Math.random) {
  if (!Array.isArray(vault.glandItems)) vault.glandItems = [];
  if (vault.glandLegacyMigrationDone) {
    // Já migrou: só saneia peça quebrada e ressincroniza a contagem,
    // sem ressortear tipo/top de ninguém.
    vault.glandItems = vault.glandItems
      .filter(gland => gland && typeof gland === "object")
      .map(gland => normalizeGland(vault, gland, rng));
    syncGlandCounts(vault);
    return { migrated: 0, alreadyDone: true };
  }
  vault.glandLegacyMigrationDone = true;
  let migrated = 0;
  const existing = vault.glandItems
    .filter(gland => gland && typeof gland === "object")
    .map(gland => { migrated++; return normalizeGland(vault, gland, rng, { legacy: true }); });
  // Contagem antiga só vira peça se ainda não havia peça nenhuma:
  // com peças, a contagem já é derivada delas (não duplicar).
  const fromCounts = [];
  if (!existing.length) {
    for (const [quality, rawCount] of Object.entries(vault.glands || {})) {
      const count = Math.max(0, Math.floor(Number(rawCount) || 0));
      const mapped = LEGACY_GLAND_QUALITY[quality]
        || (GLAND_QUALITIES.includes(quality) ? quality : null);
      if (!mapped) continue;
      for (let i = 0; i < count; i++) {
        fromCounts.push(makeGland(vault, mapped, rng));
        migrated++;
      }
    }
  }
  vault.glandItems = [...existing, ...fromCounts];
  // Cópias de arma e fila de fabricação: string antiga vira peça.
  const migrateList = list => (Array.isArray(list) ? list : []).map(raw => {
    if (raw && typeof raw === "object" && GLAND_QUALITIES.includes(raw.quality)
      && GLAND_TYPES.includes(raw.type)
      && (raw.quality !== "evoluida" || GLAND_TOPS.includes(raw.top)))
      return raw;
    migrated++;
    return normalizeGland(vault, raw, rng, { legacy: true });
  });
  for (const copies of Object.values(vault.weaponCopies || {}))
    for (const copy of copies || [])
      if (copy && typeof copy === "object") copy.glands = migrateList(copy.glands);
  for (const job of vault.craftQueue || [])
    if (job && typeof job === "object" && Array.isArray(job.glands))
      job.glands = migrateList(job.glands);
  syncGlandCounts(vault);
  return { migrated, alreadyDone: false };
}

// ===== Ações do Biolaboratório (Ygor 2026-12-28) =====
// Aplicar no mecha e tirar são funcionais com as regras já decididas;
// mutação/evolução/melhorar ficam visíveis mas bloqueadas enquanto a
// receita (material de bioma + parte específica, quantidades) e as
// façanhas não forem fechadas por ele — ver proposta-glandulas.md,
// "Receitas em dúvida". Nada de custo inventado aqui.
//
// Limite por tamanho (dele): pequeno 3, médio 5, grande 7, no máximo
// 2 do mesmo tipo no mesmo mecha. Tamanho lê do footprint: 1x1
// pequeno, 2x2 médio, 3x3+ grande.
export const GLAND_CAPACITY_BY_TILES = tiles =>
  tiles >= 3 ? 7 : tiles === 2 ? 5 : 3;
export const glandCapacityForMech = mech =>
  GLAND_CAPACITY_BY_TILES(mech?.size?.w || 1);
export const GLAND_MAX_SAME_TYPE = 2;
// Tirar glândula: sempre 1 hora, mecha parado (dele, 2026-12-28).
// Chance de ela morrer ao tirar, por nível: 10/15/20/25%.
export const GLAND_REMOVAL_MS = 60 * 60 * 1000;
export const GLAND_REMOVAL_DEATH_CHANCE = {
  apatica: 0.10, mutagenica: 0.15, evoluida: 0.20, hologenica: 0.25,
};

// Peças aplicadas por mecha (vault.mechGlands). Save antigo não tem:
// começa vazio — glândula aplicada antes virou bônus genérico sem
// peça e continua assim, sem inventar peça retroativa.
export function normalizeMechGlands(vault, rng = Math.random) {
  if (!vault.mechGlands || typeof vault.mechGlands !== "object" || Array.isArray(vault.mechGlands))
    vault.mechGlands = {};
  for (const mechType of Object.keys(vault.mechGlands)) {
    const list = Array.isArray(vault.mechGlands[mechType])
      ? vault.mechGlands[mechType] : [];
    vault.mechGlands[mechType] = list
      .filter(gland => gland && typeof gland === "object")
      .map(gland => normalizeGland(vault, gland, rng));
  }
  return vault.mechGlands;
}
export const mechGlandsOf = (vault, mechType) =>
  (Array.isArray(vault?.mechGlands?.[mechType]) ? vault.mechGlands[mechType] : []);

// Dá pra aplicar esta peça neste mecha? Motivo curto pra tela.
// Hologênica não aplica: efeito dela ainda não existe e consumir a
// peça por nada seria perder a glândula.
export function canApplyGland(vault, uid, mechType, mech) {
  normalizeMechGlands(vault);
  const gland = (vault.glandItems || []).find(item => item.uid === uid);
  if (!gland) return { ok: false, reason: "sem-peca" };
  if (!GLAND_MECH_EFFECT[gland.quality])
    return { ok: false, reason: "sem-efeito-ainda", gland };
  const applied = mechGlandsOf(vault, mechType);
  if (applied.length >= glandCapacityForMech(mech))
    return { ok: false, reason: "mecha-cheio", gland };
  if (applied.filter(item => item.type === gland.type).length >= GLAND_MAX_SAME_TYPE)
    return { ok: false, reason: "mesmo-tipo", gland };
  return { ok: true, gland };
}

// Aplica a peça escolhida no mecha: sai do estoque, entra na lista do
// mecha e soma o bônus genérico que já valia (efeito fino continua
// proposta, não troca aqui).
export function applyGlandToMech(vault, uid, mechType, mech) {
  const check = canApplyGland(vault, uid, mechType, mech);
  if (!check.ok) return check;
  const gland = check.gland;
  vault.glandItems = vault.glandItems.filter(item => item.uid !== uid);
  (vault.mechGlands[mechType] ||= []).push(gland);
  vault.mechBonus = vault.mechBonus || {};
  const bonus = vault.mechBonus[mechType] || (vault.mechBonus[mechType] = {});
  for (const [key, value] of Object.entries(GLAND_MECH_EFFECT[gland.quality]))
    bonus[key] = (bonus[key] || 0) + value;
  syncGlandCounts(vault);
  return { ok: true, gland };
}

// Conclui a retirada (depois da 1 hora na fila): desconta o bônus
// genérico e rola a chance de morte por nível. Viva, volta pro
// estoque como ela é; morta, some (50% dos recursos de melhoria
// voltariam — melhoria ainda não existe, então nada a devolver).
export function finishGlandRemoval(vault, mechType, uid, rng = Math.random) {
  normalizeMechGlands(vault);
  const applied = mechGlandsOf(vault, mechType);
  const gland = applied.find(item => item.uid === uid);
  if (!gland) return { ok: false, reason: "sem-peca" };
  vault.mechGlands[mechType] = applied.filter(item => item.uid !== uid);
  const bonus = vault.mechBonus?.[mechType];
  if (bonus)
    for (const [key, value] of Object.entries(GLAND_MECH_EFFECT[gland.quality] || {}))
      bonus[key] = Math.max(0, (bonus[key] || 0) - value);
  const died = roll01(rng) < (GLAND_REMOVAL_DEATH_CHANCE[gland.quality] || 0);
  if (!died) {
    if (!Array.isArray(vault.glandItems)) vault.glandItems = [];
    vault.glandItems.push(gland);
  }
  syncGlandCounts(vault);
  return { ok: true, gland, died };
}

// Estado da modificação da peça pra tela: o que ela pede e, se não
// dá pra enfileirar agora, o motivo em linguagem de jogador.
// Ingredientes são as peças concretas que seriam consumidas
// (a selecionada + as outras do mesmo tipo/qualidade).
export function glandUpgradeState(vault, uid) {
  const gland = (vault?.glandItems || []).find(item => item.uid === uid)
    || Object.values(vault?.mechGlands || {}).flat().find(item => item?.uid === uid);
  if (!gland) return null;
  const bayBlocked = hasGlandBay(vault) ? null
    : "Precisa de uma baia de laboratório: construir consome 2 cilindros de fusão + 3 glândulas do cofre.";
  const others = quality => (vault.glandItems || [])
    .filter(item => item.uid !== gland.uid && item.type === gland.type
      && item.quality === quality);
  if (gland.quality === "apatica") {
    const partner = others("apatica")[0] || null;
    return {
      action: "mutacao", label: "🧬 Mutação → mutagênica",
      detail: `Junta 2 apáticas ${GLAND_TYPE_LABEL[gland.type]}s na baia `
        + "e escolhe o foco: mecha, piloto ou arma branca.",
      ingredientUids: partner ? [gland.uid, partner.uid] : [gland.uid],
      needsFocus: true,
      blocked: bayBlocked || (partner ? null
        : `Falta outra apática ${GLAND_TYPE_LABEL[gland.type]} no cofre pra juntar.`),
    };
  }
  if (gland.quality === "mutagenica") {
    const partners = others("mutagenica").slice(0, 2);
    const top = partners.length === 2
      ? glandTopFromFocuses([gland, ...partners].map(g => g.focus)) : null;
    return {
      action: "evolucao", label: "🧬 Evolução → evoluída",
      detail: `Junta 3 mutagênicas ${GLAND_TYPE_LABEL[gland.type]}s na baia. `
        + "O top Alpha/Beta/Ômega sai dos focos das três"
        + (top ? ` — com estas, sai ${GLAND_TOP_LABEL[top]}.` : "."),
      ingredientUids: [gland.uid, ...partners.map(g => g.uid)],
      blocked: bayBlocked || (partners.length === 2 ? null
        : `Faltam mutagênicas ${GLAND_TYPE_LABEL[gland.type]}s: tem ${partners.length + 1} de 3.`),
    };
  }
  if (gland.quality === "evoluida") {
    const fruits = Math.floor(Number(vault.fruits?.raro) || 0);
    return {
      action: "hologenica", label: "🧬 Graduação → hologênica",
      detail: "Alimenta a evoluída com 3 frutos raros na baia.",
      ingredientUids: [gland.uid], fruitCost: { raro: 3 },
      blocked: bayBlocked || (fruits >= 3 ? null
        : `Faltam frutos raros: tem ${fruits} de 3.`),
    };
  }
  return {
    action: "melhorar", label: "🧬 Melhorar hologênica",
    detail: "Sobe o melhoramento da hologênica, 1 por façanha, até o nível 10.",
    ingredientUids: [gland.uid],
    blocked: bayBlocked || "Falta fechar as façanhas da graduação.",
  };
}

// Top da evoluída pelos focos das 3 mutagênicas (dele): todas no
// mesmo foco = Alpha; todas diferentes = Ômega; duas e uma = Beta.
export function glandTopFromFocuses(focuses) {
  const list = (focuses || []).filter(f => GLAND_FOCUSES.includes(f));
  if (list.length < 3) return "beta";
  const distinct = new Set(list).size;
  return distinct === 1 ? "alpha" : distinct === 3 ? "omega" : "beta";
}

// Baia de laboratório (Ygor 2026-12-28): nela dá pra fazer todos os
// tipos de modificação nas glândulas (mutação, evolução, graduação).
// Até 10 baias ao mesmo tempo; cada baia processa a própria fila, um
// trabalho por vez, na ordem. Construir cada baia consome 2 cilindros
// de fusão + 3 glândulas ESCOLHIDOS pelo jogador (Ygor 2026-12-28):
// nada sai automático. As 3 glândulas têm que ser da mesma qualidade
// do cilindro usado — qualidade 1 = apática, 2 = mutagênica,
// 3 = evoluída. Cilindro melhor = baia mais rápida: qualidade 2
// trabalha 10% mais rápido, qualidade 3, 30% mais rápido; cilindros
// diferentes valem pelo PIOR dos dois (e é essa qualidade que as
// glândulas têm que acompanhar). Só cilindro pronto e livre entra
// (fabricando ou combinando, não).
export const GLAND_BAY_COST = { cylinders: 2, glands: 3 };
export const GLAND_BAY_MAX = 10;
// Tempo de modificação na baia: ele não ditou ainda — proposta diz
// melhorar fora do mecha em 3 horas (dentro, 1 hora); a baia é fora,
// então 3h por trabalho, constante única pra ele ajustar.
export const GLAND_MODIFICATION_MS = 3 * 60 * 60 * 1000;
const CYLINDER_QUALITY_RANK = { aspero: 1, perfeito: 2, rutilado: 3 };
export const GLAND_BAY_SPEED_BONUS = { 1: 0, 2: 0.10, 3: 0.30 };
export const cylinderQualityRank = quality =>
  CYLINDER_QUALITY_RANK[quality] || 1;
// Qualidade de glândula que acompanha cada qualidade de cilindro.
export const GLAND_BAY_GLAND_QUALITY = { 1: "apatica", 2: "mutagenica", 3: "evoluida" };
export const glandBayQualityOf = bay =>
  Math.min(3, Math.max(1, Math.floor(Number(bay?.cylinderQuality) || 1)));
export const glandBaySpeedBonus = bay =>
  GLAND_BAY_SPEED_BONUS[glandBayQualityOf(bay)] || 0;
// "10% mais rápido" = tempo dividido por 1,10 (30% -> /1,30).
export const glandBayDurationMs = bay =>
  Math.round(GLAND_MODIFICATION_MS / (1 + glandBaySpeedBonus(bay)));

export function normalizeGlandBays(vault) {
  // Save com a baia única antiga (objeto) vira a primeira da lista.
  if (!Array.isArray(vault.glandBays)) {
    vault.glandBays = vault.glandBay && typeof vault.glandBay === "object"
      ? [{ uid: "baia#1", builtAt: Number(vault.glandBay.builtAt) || 0, queue: [] }]
      : vault.glandBay === true ? [{ uid: "baia#1", builtAt: 0, queue: [] }] : [];
  }
  delete vault.glandBay;
  const seen = new Set();
  vault.glandBays = vault.glandBays
    .filter(bay => bay && typeof bay === "object")
    .map(bay => {
      let uid = typeof bay.uid === "string" && bay.uid ? bay.uid : null;
      if (!uid || seen.has(uid)) uid = nextGlandBayUid(vault);
      seen.add(uid);
      bay.uid = uid;
      bay.builtAt = Number(bay.builtAt) || 0;
      // Baia antiga (antes da escolha): qualidade base, sem bônus.
      bay.cylinderQuality = glandBayQualityOf(bay);
      bay.cylinderQualities = (Array.isArray(bay.cylinderQualities)
        ? bay.cylinderQualities : [bay.cylinderQuality])
        .map(q => Math.min(3, Math.max(1, Math.floor(Number(q) || 1))));
      bay.queue = (Array.isArray(bay.queue) ? bay.queue : [])
        .filter(job => job && typeof job === "object"
          && ["mutacao", "evolucao", "hologenica"].includes(job.kind)
          && Array.isArray(job.ingredients));
      return bay;
    })
    .slice(0, GLAND_BAY_MAX);
  return vault.glandBays;
}
function nextGlandBayUid(vault) {
  vault.glandBaySeq = (Number(vault.glandBaySeq) || 0) + 1;
  return `baia#${vault.glandBaySeq}`;
}
export const glandBaysOf = vault => {
  normalizeGlandBays(vault);
  return vault.glandBays;
};
export const hasGlandBay = vault => glandBaysOf(vault).length > 0;

export function glandBayIngredients(vault) {
  const cylinders = (vault.fusionCylinders || [])
    .filter(c => c && c.ready === true && !c.job && !c.waiting)
    .sort((a, b) => cylinderQualityRank(a.quality)
      - cylinderQualityRank(b.quality));
  const glands = [...(vault.glandItems || [])]
    .sort((a, b) => (GLAND_LEVEL[a.quality] || 9) - (GLAND_LEVEL[b.quality] || 9));
  return { cylinders, glands };
}

// selection = { cylinderUids: [2], glandUids: [3] } escolhidos pelo
// jogador. Sem seleção, só diz o que falta e o que dá pra escolher.
export function canBuildGlandBay(vault, selection = null) {
  const bays = glandBaysOf(vault);
  const { cylinders: availableCylinders, glands: availableGlands } =
    glandBayIngredients(vault);
  if (bays.length >= GLAND_BAY_MAX)
    return { ok: false, reason: "limite-baias", missing: [],
      availableCylinders, availableGlands };
  const missing = [];
  if (availableCylinders.length < GLAND_BAY_COST.cylinders)
    missing.push({ what: "cilindro", need: GLAND_BAY_COST.cylinders,
      have: availableCylinders.length });
  if (availableGlands.length < GLAND_BAY_COST.glands)
    missing.push({ what: "glandula", need: GLAND_BAY_COST.glands,
      have: availableGlands.length });
  if (missing.length)
    return { ok: false, reason: "falta-ingrediente", missing,
      availableCylinders, availableGlands };
  if (!selection)
    return { ok: false, reason: "escolher-ingredientes", missing: [],
      availableCylinders, availableGlands };
  const pick = (uids, pool, need) => {
    if (!Array.isArray(uids) || uids.length !== need
      || new Set(uids).size !== need) return null;
    const found = uids.map(uid => pool.find(item => item.uid === uid));
    return found.every(Boolean) ? found : null;
  };
  const cylinders = pick(selection.cylinderUids, availableCylinders,
    GLAND_BAY_COST.cylinders);
  const glands = pick(selection.glandUids, availableGlands,
    GLAND_BAY_COST.glands);
  if (!cylinders || !glands)
    return { ok: false, reason: "escolha-invalida", missing: [],
      availableCylinders, availableGlands };
  const cylinderQualities = cylinders.map(c => cylinderQualityRank(c.quality));
  // Diferentes: vale o pior cilindro — velocidade e qualidade das
  // glândulas acompanham ele.
  const cylinderQuality = Math.min(...cylinderQualities);
  const glandQuality = GLAND_BAY_GLAND_QUALITY[cylinderQuality];
  if (glands.some(g => g.quality !== glandQuality))
    return { ok: false, reason: "glandula-qualidade-diferente", missing: [],
      availableCylinders, availableGlands, cylinders, glands,
      cylinderQualities, cylinderQuality, glandQuality };
  return { ok: true, missing: [], availableCylinders, availableGlands,
    cylinders, glands, cylinderQualities, cylinderQuality, glandQuality,
    speedBonus: GLAND_BAY_SPEED_BONUS[cylinderQuality] || 0 };
}

export function buildGlandBay(vault, selection = null, now = Date.now()) {
  const check = canBuildGlandBay(vault, selection);
  if (!check.ok) return check;
  const cylinderUids = new Set(check.cylinders.map(c => c.uid));
  const glandUids = new Set(check.glands.map(g => g.uid));
  vault.fusionCylinders = (vault.fusionCylinders || [])
    .filter(c => !cylinderUids.has(c.uid));
  vault.glandItems = (vault.glandItems || [])
    .filter(g => !glandUids.has(g.uid));
  const bay = { uid: nextGlandBayUid(vault), builtAt: now, queue: [],
    cylinderQuality: check.cylinderQuality,
    cylinderQualities: check.cylinderQualities };
  vault.glandBays.push(bay);
  syncGlandCounts(vault);
  return { ok: true, bay, consumedCylinders: check.cylinders,
    consumedGlands: check.glands, speedBonus: check.speedBonus };
}

// Quando a baia fica livre: fim do último trabalho da fila dela.
export const glandBayFreeAt = (bay, now = Date.now()) =>
  (bay?.queue || []).reduce((free, job) =>
    Math.max(free, Number(job.readyAt) || 0), now);

// Enfileira a modificação da peça na baia que libera primeiro.
// Ingredientes (e frutos da graduação) são consumidos na hora de
// enfileirar e ficam guardados no trabalho; o resultado só entra no
// cofre quando o relógio da fila zera.
// Pilotos desbloqueados na campanha: mesma leitura da fila da
// lapidação (unlockedPilotCount em lapidation.js), default 1.
export function glandPilotCount(vault) {
  if (Array.isArray(vault?.unlockedPilots))
    return Math.max(1, vault.unlockedPilots.length);
  const n = Math.floor(Number(vault?.pilotCount
    ?? vault?.unlockedPilotCount) || 0);
  return Math.max(1, n || 1);
}
// Conta da fila das baias (Ygor 2026-12-28): fazendo = nº de baias
// (uma coisa em cada), esperando = pilotos − 1 no total. Exemplo
// dele: 2 pilotos e 3 baias = 3 fazendo + 1 esperando; quando uma
// termina, a da fila entra automaticamente na baia livre. Com
// 1 piloto, nada esperando.
export function glandBayQueueState(vault) {
  const bays = glandBaysOf(vault);
  const pilots = glandPilotCount(vault);
  const jobs = bays.reduce((sum, bay) => sum + bay.queue.length, 0);
  const running = bays.filter(bay => bay.queue.length).length;
  const waitingCapacity = Math.max(0, pilots - 1);
  return {
    bays: bays.length, pilots, jobs, running,
    waiting: jobs - running, waitingCapacity,
    capacity: bays.length + waitingCapacity,
    full: jobs >= bays.length + waitingCapacity,
  };
}

export function enqueueGlandModification(vault, uid, { focus = null, now = Date.now() } = {}) {
  const plan = glandUpgradeState(vault, uid);
  if (!plan) return { ok: false, reason: "sem-peca" };
  if (plan.blocked) return { ok: false, reason: "bloqueado", blocked: plan.blocked, plan };
  if (plan.needsFocus && !GLAND_FOCUSES.includes(focus))
    return { ok: false, reason: "sem-foco", plan };
  const bays = glandBaysOf(vault);
  const queue = glandBayQueueState(vault);
  if (queue.full)
    return { ok: false, reason: "fila-cheia", plan, queue,
      blocked: queue.pilots <= 1
        ? `Fila das baias cheia: ${queue.bays} baia(s) fazendo e nada esperando com 1 piloto. Desbloqueie outro piloto na campanha pra enfileirar.`
        : `Fila das baias cheia: ${queue.bays} fazendo (1 por baia) + ${queue.waitingCapacity} esperando (${queue.pilots} pilotos). Espera uma terminar.` };
  // Vai pra baia que TERMINA primeiro: fila dela + velocidade dos
  // cilindros dela (baia rápida pode passar na frente da livre lenta).
  const bay = [...bays].sort((a, b) =>
    (glandBayFreeAt(a, now) + glandBayDurationMs(a))
    - (glandBayFreeAt(b, now) + glandBayDurationMs(b)))[0];
  const ingredientUids = new Set(plan.ingredientUids);
  const ingredients = (vault.glandItems || [])
    .filter(g => ingredientUids.has(g.uid));
  if (ingredients.length !== plan.ingredientUids.length)
    return { ok: false, reason: "sem-ingrediente", plan };
  if (plan.fruitCost) {
    for (const [quality, qty] of Object.entries(plan.fruitCost)) {
      if ((vault.fruits?.[quality] || 0) < qty)
        return { ok: false, reason: "sem-fruto", plan };
    }
    for (const [quality, qty] of Object.entries(plan.fruitCost))
      vault.fruits[quality] -= qty;
  }
  vault.glandItems = vault.glandItems.filter(g => !ingredientUids.has(g.uid));
  const startsAt = glandBayFreeAt(bay, now);
  const job = {
    uid: `modificacao#${(vault.glandJobSeq = (Number(vault.glandJobSeq) || 0) + 1)}`,
    kind: plan.action, focus: plan.needsFocus ? focus : null,
    ingredients, enqueuedAt: now, startsAt,
    durationMs: glandBayDurationMs(bay), speedBonus: glandBaySpeedBonus(bay),
    readyAt: startsAt + glandBayDurationMs(bay),
  };
  bay.queue.push(job);
  syncGlandCounts(vault);
  return { ok: true, bay, job, plan };
}

// Conclui os trabalhos vencidos de todas as baias, na ordem de cada
// fila: o resultado entra no cofre como peça nova do mesmo tipo.
export function completeGlandBays(vault, now = Date.now(), rng = Math.random) {
  const done = [];
  for (const bay of glandBaysOf(vault)) {
    while (bay.queue.length && (Number(bay.queue[0].readyAt) || 0) <= now) {
      const job = bay.queue.shift();
      const base = job.ingredients[0] || {};
      let result = null;
      if (job.kind === "mutacao") {
        result = { uid: nextGlandUid(vault), type: base.type,
          quality: "mutagenica", top: null,
          focus: GLAND_FOCUSES.includes(job.focus) ? job.focus : pick(GLAND_FOCUSES, rng) };
      } else if (job.kind === "evolucao") {
        result = { uid: nextGlandUid(vault), type: base.type,
          quality: "evoluida",
          top: glandTopFromFocuses(job.ingredients.map(g => g.focus)) };
      } else if (job.kind === "hologenica") {
        result = { uid: nextGlandUid(vault), type: base.type,
          quality: "hologenica", top: base.top || null,
          ...(base.focus ? { focus: base.focus } : {}) };
      }
      if (result) {
        if (!Array.isArray(vault.glandItems)) vault.glandItems = [];
        vault.glandItems.push(normalizeGland(vault, result, rng));
        done.push({ bay, job, result: vault.glandItems[vault.glandItems.length - 1] });
      }
    }
  }
  if (done.length) syncGlandCounts(vault);
  return done;
}

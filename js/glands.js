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
  const top = quality === "evoluida" && GLAND_TOPS.includes(raw?.top)
    ? GLAND_TOP_LABEL[raw.top] : null;
  return [type, GLAND_QUALITY_LABEL[quality], top].filter(Boolean).join(" ");
};

// Peça nova já no formato atual. Evoluída nasce com top sorteado;
// as outras qualidades não têm top.
export function makeGland(vault, quality, rng = Math.random, type = null) {
  const q = GLAND_QUALITIES.includes(quality) ? quality : "apatica";
  return {
    uid: nextGlandUid(vault),
    type: GLAND_TYPES.includes(type) ? type : pick(GLAND_TYPES, rng),
    quality: q,
    top: q === "evoluida" ? pick(GLAND_TOPS, rng) : null,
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
      : null,
  };
  // Beta que já aceitou a modificação (trocou o benefício) gira
  // 90° na forma (Ygor, 2026-12-28). Save antigo sem o campo é
  // Beta não modificada; só o true gravado conta.
  if (gland.top === "beta" && raw?.betaModified === true)
    gland.betaModified = true;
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

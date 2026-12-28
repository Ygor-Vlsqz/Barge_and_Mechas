// Lapidação de cristais (design-potencias-cristais.md) — lógica pura,
// sem DOM. Só cristal no estoque (availableCrystals) pode ser
// lapidado/fundido; aplicado em arma/mecha ou reservado na fila de
// fabricação é recusado com motivo claro. Custos debitam vault.mat.
//
// Regras do design:
// - perfuração (máx. 2): remove a potência escolhida e abre um
//   furo "o" (encaixa pérola). NÃO cria pérola nem gema na hora —
//   são coisas separadas (Ygor 2026-12-26). Perfurar NÃO amplifica
//   as que sobram;
// - parte removida (Ygor 2026-12-26/27): potência tirada por
//   PERFURAÇÃO vira um fragmento guardado no estoque
//   (vault.crystalFragments), herdando cor/qualidade/forma e a
//   força que tinha no momento da perfuração (ex.: perfurou depois
//   de purificar 2×, a parte vale 50%). Na aba de partes, o
//   fragmento vira pérola (redondinha, encaixa no furo "o" e no
//   berloque) ou gema (corte radiante, encaixa no espaço "-"),
//   pagando transformarParte. É essa a origem de pérola/gema;
// - purificação (máx. 2, Ygor 2026-12-27): remove a potência e ela
//   é PERDIDA pra sempre — não vira parte removida. Slot vira "-"
//   (encaixa gema) e cada purificação soma +10 pontos percentuais
//   à força das que sobram (rutilado 30% → 40% → 50%). É a única
//   ação de retirar perdendo e amplificando: o "refinar removendo"
//   saiu por ser a mesma coisa. Cristal antigo com ampliação de
//   refino avulso mantém o bônus legado (crystals.js);
// - slot "o" aceita pérola, slot "-" aceita gema;
// - polimento: +30% e trava modificações pra sempre;
// - fusão: 3 da mesma cor viram a qualidade seguinte; 3 perfeitos de
//   cores quentes → Obsidiana, frias → Opala, secundárias → Opaco,
//   primárias → Ágata (variantes nascem rutiladas). Potências do
//   cristal novo são HERDADAS com peso (Ygor 2026-12-26): cristais
//   parecidos geram cristal parecido, não sorteio puro;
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
  CRYSTAL_COLORS, CRYSTAL_QUALITIES, CRYSTAL_QUALITY_LABEL, CRYSTAL_QUALITY_RULE,
  POTENCY_LETTERS, POTENCY_CONTEXTS, colorsForQuality,
  normalizeCrystal, normalizeSocketedItem, normalizeVaultCrystals,
  crystalModCounters, deriveCrystalPowerMult,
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
  fusao: { aspero: 40, perfeito: 90, rutilado: 150 }, // rutilado: só mistura de 2 (tinta), custo assumido
  // Transformar parte removida em pérola/gema (assumido, Ygor ainda
  // não fechou): mais barato que remover, é só lapidar o fragmento.
  transformarParte: { aspero: 15, perfeito: 30, rutilado: 60 },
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
  // Sequências de uid acompanham o que já existe no save.
  for (const uid of seen) {
    const match = /^(perola|gema)#(\d+)$/.exec(uid);
    if (!match) continue;
    const field = match[1] === "perola" ? "pearlSeq" : "gemSeq";
    vault[field] = Math.max(Number(vault[field]) || 0, Number(match[2]));
  }
  return vault;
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
function stashRemovedPotency(vault, crystal, letter, origin) {
  const fragment = {
    uid: nextFragmentUid(vault), color: crystal.color,
    quality: crystal.quality, letter,
    powerMult: deriveCrystalPowerMult(crystal),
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

// ===== Perfuração / purificação / polimento =====
// Perfurar: remove a potência e abre o furo redondo "o". Não nasce
// pérola/gema daqui (coisas separadas): a potência removida fica
// guardada como fragmento pra transformar depois na aba de partes.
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
  const fragment = stashRemovedPotency(vault, crystal, target.slot.letter, "perfuracao");
  crystal.slots[slotIndex] = { hole: "o", socketed: null };
  crystal.mods = { ...crystal.mods, perfuracao: counters.perfuracao + 1 };
  return { ok: true, cost, fragment, crystal: commitCrystal(vault, crystal) };
}

// Porta de entrada de pérola/gema nova. A origem fechada pelo Ygor
// (2026-12-26) é a parte removida: transformFragment() abaixo
// entrega o item por aqui. Outra origem futura também pode usar.
export function grantSocketedItem(vault, { kind, color, quality, letter, powerMult = 1 } = {}) {
  if (kind !== "perola" && kind !== "gema")
    return fail("tipo-invalido", "item é pérola ou gema");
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
  (kind === "perola" ? vault.pearls : vault.gems).unshift(item);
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
  // Potência purificada é perdida pra sempre (Ygor 2026-12-27):
  // nada vai pra aba de partes removidas.
  const lostLetter = target.slot.letter;
  crystal.slots[slotIndex] = { hole: "-", socketed: null };
  crystal.mods = { ...crystal.mods, purificacao: counters.purificacao + 1 };
  return { ok: true, cost, lostLetter, crystal: commitCrystal(vault, crystal) };
}

// ===== Aba de partes: fragmento vira pérola ou gema =====
// Transformar consome o fragmento e entrega pérola (redondinha) ou
// gema (radiante) herdando cor/qualidade/forma/força dele, pagando
// LAPIDATION_COSTS.transformarParte pela qualidade. Sem Mat ou
// fragmento inexistente: recusa sem consumir nada.
export function transformFragment(vault, fragmentUid, kind) {
  if (kind !== "perola" && kind !== "gema")
    return fail("tipo-invalido", "parte vira pérola ou gema");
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
  delete item.novo; // encaixou: já viu, não é mais novidade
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
  delete item.novo;
  crystal.slots[slotIndex] = { hole: slot.hole, socketed: null };
  (item.kind === "perola" ? vault.pearls : vault.gems).push(item);
  return { ok: true, cost: 0, crystal: commitCrystal(vault, crystal), item };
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
// tinta), Junção (3 cores perfeitas -> variante) e Ascendência
// (3 iguais, mesma cor e qualidade -> qualidade maior).
// "subir"/"misturar"/"melhoria" são nomes internos antigos de
// ascendência/junção, aceitos como apelido.
export const FUSION_PATH_SIZE = { ascendencia: 3, melhoria: 3, juncao: 3, subir: 3, misturar: 3, tinta: 2 };
export const FUSION_PATH_KIND = { ascendencia: "subir", melhoria: "subir", juncao: "misturar",
  subir: "subir", misturar: "misturar", tinta: "tinta" };
// Qualidades permitidas por caminho (Ygor 2026-12-26): Fusão (2,
// tinta) aceita áspero, perfeito e rutilado — sai na mesma
// qualidade dos pais. Junção (3) aceita áspero e perfeito —
// rutilado não entra, porque subiria além da qualidade máxima
// (e misturar cores já pede 3 perfeitos).
export const FUSION_QUALITIES = ["aspero", "perfeito", "rutilado"];
export const JUNCTION_QUALITIES = ["aspero", "perfeito"];

function fusionResult(crystals) {
  if (crystals.length === 2) {
    const [a, b] = crystals;
    if (a.quality !== b.quality)
      return fail("qualidades-diferentes", "misturar como tinta pede 2 cristais da mesma qualidade");
    if (!FUSION_QUALITIES.includes(a.quality))
      return fail("qualidade-invalida", "fusão aceita cristal áspero, perfeito ou rutilado");
    const color = paintMixColor(a.color, b.color);
    if (!color)
      return fail("combinacao-invalida",
        "como tinta só mistura primária com primária diferente: azul+amarelo=verde, vermelho+azul=roxo, vermelho+amarelo=laranja");
    return { ok: true, color, quality: a.quality };
  }
  const [first] = crystals;
  if (crystals.some(c => c.quality !== first.quality))
    return fail("qualidades-diferentes", "junção e ascendência pedem 3 cristais da mesma qualidade");
  if (!JUNCTION_QUALITIES.includes(first.quality))
    return fail("qualidade-maxima",
      "junção e ascendência aceitam cristal áspero ou perfeito: rutilado já é a qualidade máxima, use a fusão de 2 com ele");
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

// Prévia das três funções: Ascendência (3 iguais → mesma cor,
// qualidade acima), Junção (3 perfeitos de cores que combinam →
// variante rutilada: Obsidiana/Opala/Ágata/Opaco) e Fusão (2 como
// tinta). A prévia diz o que SAI antes de confirmar, e
// fusionCandidates filtra quem combina com o que já foi escolhido
// dentro da função aberta.
export function fusionPreview(crystals, path = null) {
  if (!Array.isArray(crystals) || ![2, 3].includes(crystals.length))
    return fail("quantidade-invalida", "juntar pede 3 cristais, ou 2 pra misturar como tinta");
  const result = fusionResult(crystals.map(c => normalizeCrystal(c)));
  if (!result.ok) return result;
  const kind = crystals.length === 2 ? "tinta"
    : crystals.every(c => c.color === crystals[0].color) ? "subir" : "misturar";
  if (path && FUSION_PATH_KIND[path] !== kind)
    return fail("caminho-errado", kind === "tinta"
      ? "2 primárias diferentes é a fusão como tinta"
      : kind === "subir"
        ? "3 iguais é ascendência, não junção"
        : "cores diferentes é junção, não ascendência");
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

export function fuseCrystals(vault, uids, rng = Math.random, path = null) {
  if (!Array.isArray(uids) || ![2, 3].includes(uids.length)
    || new Set(uids).size !== uids.length)
    return fail("quantidade-invalida", "juntar pede 3 cristais diferentes, ou 2 pra misturar como tinta");
  const crystals = [];
  for (const uid of uids) {
    const found = findStockCrystal(vault, uid);
    if (!found.ok) return found;
    if (found.crystal.slots.some(slot => slot.socketed))
      return fail("com-engaste",
        "cristal com pérola/gema engastada não funde: desengaste antes");
    crystals.push(found.crystal);
  }
  const result = fusionPreview(crystals, path);
  if (!result.ok) return result;
  // Tinta pode gerar secundária áspera (não nasce sozinha): exceção
  // declarada, é o ganho de misturar cedo.
  if (result.kind !== "tinta"
    && !colorsForQuality(result.quality).includes(result.color))
    return fail("combinacao-invalida", "cor resultante não existe nessa qualidade");
  const cost = LAPIDATION_COSTS.fusao[crystals[0].quality];
  const chargeError = charge(vault, cost);
  if (chargeError) return chargeError;
  vault.crystalItems = vault.crystalItems.filter(c => !uids.includes(c.uid));
  const rule = CRYSTAL_QUALITY_RULE[result.quality];
  const inheritanceWeights = fusionInheritanceWeights(crystals);
  const potencies = Array.from({ length: rule.potencies },
    () => drawInheritedPotency(inheritanceWeights, rng));
  const crystal = {
    uid: nextCrystalUid(vault), color: result.color, quality: result.quality,
    potencies, slots: potencies.map(letter => ({ letter })),
    powerMult: 1, revealed: true, novo: true,
    // Origem registrada: nasceu de fusão (2, tinta), de junção
    // (3 cores) ou de ascendência (3 iguais) — conta como
    // modificação na ordem padrão da lista.
    mods: result.kind === "tinta" ? { fusao: 1 }
      : result.kind === "subir" ? { ascendencia: 1 } : { juncao: 1 }
  };
  vault.crystalItems.push(crystal);
  syncCrystalCounts(vault);
  // consumedCrystals: retrato dos 3 consumidos pra tela de resultado
  // comparar o que entrou com o que saiu.
  return { ok: true, cost, crystal, consumed: [...uids],
    consumedCrystals: crystals.map(c => structuredClone(c)),
    kind: result.kind, inheritanceWeights,
    inheritanceChances: fusionPotencyChances(crystals) };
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

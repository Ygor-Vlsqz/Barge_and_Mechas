// Cristais únicos com cor (Ygor 2026-12-25): cada cristal é uma peça
// própria — cor, qualidade e potências sorteadas. Sem DOM aqui.
//
// Regras desenhadas por Ygor (design-potencias-cristais.md):
// - áspero: 3 potências, base 10%, drop só de cores primárias;
// - perfeito: 4 potências, base 20%, drop primárias + secundárias;
// - rutilado: 5 potências, base 30%, drop de todas.
// Combinando 3, variante sai também áspera/perfeita (Ygor
// 2026-12-28) — colorsForQuality é só o nascimento por drop.
// Cada potência nasce com valor próprio na faixa base ±5, com uma
// casa decimal (Ygor 2026-12-28). Cristal antigo sem valor guardado
// assume a base da qualidade, sem quebrar save.
// Todas as potências do cristal valem, no valor guardado em cada
// uma (Ygor 2026-12-28): sem sorteio de potência ao aplicar e sem
// bônus genérico por qualidade — o legado 3/6/12% acabou. Pérola/
// gema engastada vale pelo valor dela (ex.: potência 10% + pérola
// 20% + pérola 60% = esses três efeitos, nesses valores).

export const CRYSTAL_QUALITIES = ["aspero", "perfeito", "rutilado"];
export const CRYSTAL_QUALITY_LABEL = {
  aspero: "áspero", perfeito: "perfeito", rutilado: "rutilado"
};
export const CRYSTAL_QUALITY_RULE = {
  aspero: { potencies: 3, pct: 10 },
  perfeito: { potencies: 4, pct: 20 },
  rutilado: { potencies: 5, pct: 30 }
};

export const CRYSTAL_COLORS = {
  vermelho: { label: "vermelho", emoji: "🔴", hex: "#ef4444", group: "primaria", focus: "velocidade" },
  azul: { label: "azul", emoji: "🔵", hex: "#3b82f6", group: "primaria", focus: "quantidade das coisas" },
  amarelo: { label: "amarelo", emoji: "🟡", hex: "#eab308", group: "primaria", focus: "dano" },
  verde: { label: "verde", emoji: "🟢", hex: "#22c55e", group: "secundaria", focus: "regeneração e crescimento" },
  roxo: { label: "roxo", emoji: "🟣", hex: "#a855f7", group: "secundaria", focus: "mágico/elemental" },
  laranja: { label: "laranja", emoji: "🟠", hex: "#f97316", group: "secundaria", focus: "funções inesperadas" },
  opala: { label: "Opala", emoji: "⚪", hex: "#e2e8f0", group: "variante", focus: "proteger você e os aliados" },
  obsidiana: { label: "Obsidiana", emoji: "⚫", hex: "#334155", group: "variante", focus: "potencializa o especial, pra mais dano" },
  opaco: { label: "Opaco", emoji: "🌫️", hex: "#94a3b8", group: "variante", focus: "capacidade e facilitar jogar" },
  agata: { label: "Ágata", emoji: "🪨", hex: "#d97706", group: "variante", focus: "qualidade de vida que dobra regras" }
};
export const CRYSTAL_COLOR_ORDER = Object.keys(CRYSTAL_COLORS);

export function colorsForQuality(quality) {
  const groups = quality === "aspero" ? ["primaria"]
    : quality === "perfeito" ? ["primaria", "secundaria"]
    : ["primaria", "secundaria", "variante"];
  return CRYSTAL_COLOR_ORDER.filter(color => groups.includes(CRYSTAL_COLORS[color].group));
}

export const POTENCY_LETTERS = ["a", "b", "c", "d", "e"];
// Jogador vê forma, não letra (Ygor 2026-12-26; direções
// 2026-12-28): a três pontas pra cima, b pra direita, c pra
// baixo, d estrela de quatro pontas (faísca), e pra esquerda.
// Círculo = pérola/furo "o".
// Letras seguem internas/save.
export const POTENCY_GLYPHS = { a: "▲", b: "▶", c: "▼", d: "✦", e: "◀" };
export const potencyGlyph = letter => POTENCY_GLYPHS[letter] || "?";
export const POTENCY_CONTEXTS = ["mech", "ranged", "melee"];
export const POTENCY_CONTEXT_LABEL = {
  mech: "no mecha", ranged: "em arma de tiro", melee: "em corpo a corpo"
};
// {p} = força da potência em % (base 10/20/30 pela qualidade,
// já amplificada pela purificação quando quem chama passa o pct).
// Textos da proposta v2.
export const POTENCY_TABLE = {
  amarelo: {
    a: ["dano das skills a distância +{p}%", "dano de tiro +{p}%", "dano do golpe arremessado/jogado +{p}%"],
    b: ["dano de skill contra alvo longe +{p}%", "dano aumenta com a distância do alvo (até +{p}%)", "golpe à distância (onda/arremesso) viaja {p}% mais longe"],
    c: ["raio/área das skills de dano +{p}%", "cone de precisão {p}% mais fechado", "arco do golpe +{p}% (acerta mais inimigos ao redor)"],
    d: ["dano de skill contra elites +{p}%", "dano contra elites +{p}%", "dano contra elites +{p}%"],
    e: ["skills de projétil voam {p}% mais longe", "alcance do tiro +{p}%", "alcance do golpe +{p}%"]
  },
  vermelho: {
    a: ["velocidade de movimento +{p}%", "cadência de tiro +{p}%", "velocidade de ataque +{p}%"],
    b: ["velocidade carregando carcaça +{p}%", "velocidade do projétil +{p}%", "recuperação após o golpe {p}% mais rápida"],
    c: ["regeneração de energia +{p}%", "recarga {p}% mais rápida", "velocidade andando defendendo +{p}%"],
    d: ["pulo e dash recarregam {p}% mais rápido", "trocar de arma/config {p}% mais rápido", "golpes seguidos {p}% mais rápidos"],
    e: ["entrar/sair do mecha {p}% mais rápido", "primeiro tiro após recarregar sai {p}% mais rápido", "avanço do golpe (passo junto) +{p}%"]
  },
  azul: {
    a: ["HP máximo +{p}%", "tamanho do pente +{p}% (mín. +1 bala)", "barra de defesa +{p}%"],
    b: ["energia máxima +{p}%", "fragmentos por tiro +{p}%", "% de dano que a defesa segura +{p}% (relativo)"],
    c: ["carrega +{p}% de carcaças (arredonda pra cima)", "recarga devolve {p}% de balas a mais no pente", "arco de defesa +{p}%"],
    d: ["drones/clones/ajudantes duram {p}% mais", "munição gasta tem {p}% de chance de não contar", "recuperação da barra de defesa +{p}%"],
    e: ["raio de coleta/ímã de carcaças +{p}%", "área de explosão do tiro +{p}%", "empurrão do golpe +{p}%"]
  },
  verde: {
    a: ["regeneração de HP +{p}%", "acertos regeneram energia {p}% mais rápido", "acertos curam um pouco (lifesteal leve)"],
    b: ["escudo regenera {p}% mais rápido", "matar devolve parte do pente ({p}% dele)", "matar recupera {p}% da barra de defesa"],
    c: ["buffs em você duram {p}% mais", "dano contra inimigo com efeito (queimando/congelado) +{p}%", "golpe aplica lentidão que cresce a cada acerto"],
    d: ["cultivo perto de você cresce/rende {p}% mais", "carcaça de mob morto por tiro rende +{p}% de Mat", "carcaça derrubada por golpe rende mais parte de mob"],
    e: ["HP máximo cresce durante a wave", "dano cresce enquanto acerta sem errar (até +{p}%)", "dano cresce a cada golpe seguido no mesmo alvo (até +{p}%)"]
  },
  laranja: {
    a: ["ao cair do pulo, onda que empurra mobs perto", "tiro que acerta parede/objeto ricocheteia 1 vez", "golpe que acerta o chão levanta poeira que cega mobs perto"],
    b: ["carcaça carregada pode ser arremessada como arma", "último tiro do pente explode em área pequena", "defender um tiro devolve ele como projétil seu"],
    c: ["dash atravessa mobs e deixa rastro que dá dano", "após acertar um tiro, o próximo golpe também dá o dano de um tiro", "golpe em carcaça a lança longe, derrubando mobs no caminho"],
    d: ["ao sair do mecha, ele continua atirando sozinho por 3s", "recarregar joga o pente velho como granadinha fraca", "após acertar um golpe, o próximo tiro também dá o dano de um golpe"],
    e: ["mobs pacificados/aliados perto ganham +{p}% de velocidade", "tiro mirado no chão vira mina que explode ao mob passar", "golpe carregado gira você e acerta em volta inteira (360°)"]
  },
  roxo: {
    a: ["skills têm chance de crítico (só via cristal)", "chance de crítico (só via cristal)", "chance de crítico (só via cristal)"],
    b: ["dano crítico das skills +{p}%", "dano crítico +{p}%", "dano crítico +{p}%"],
    c: ["skill de projétil perfura 1 inimigo", "tiros perfuram 1 inimigo", "golpe atravessa e acerta quem está atrás"],
    d: ["skills aplicam queimadura ou congelamento", "tiros têm chance de incendiar/congelar o alvo", "golpe deixa rastro elemental que dá dano por segundo"],
    e: ["crítico devolve energia", "crítico ricocheteia um raio pro inimigo mais perto", "crítico empurra longe e atordoa"]
  },
  obsidiana: {
    a: ["o especial do mecha ganha +1 unidade (clone, drone, mina, chakram; máx. +2)", "o especial da arma ganha +{p}% de dano", "o especial da arma fica {p}% mais forte"],
    b: ["dano da skill assinatura do mecha +{p}%", "dano do modo especial da config +{p}%", "dano do golpe especial/carregado +{p}%"],
    c: ["especial recarrega/custa {p}% menos energia", "especial da arma ativa {p}% mais vezes", "especial ativa {p}% mais vezes"],
    d: ["especial dura {p}% mais (clones, buffs, escravos, giro)", "efeito especial do tiro dura {p}% mais", "efeito especial do golpe dura {p}% mais"],
    e: ["especial também acerta em área ao redor do alvo", "especial acerta um alvo extra perto", "especial acerta um inimigo extra ao lado"]
  },
  opala: {
    a: ["escudo pessoal que regenera ({p}% do HP)", "acertar tiros gera escudo temporário pequeno", "defender gera escudo temporário pequeno"],
    b: ["aliados perto de você recebem {p}% menos dano", "tiro que acerta mob perto de aliado empurra o mob pra longe dele", "defender perto de aliado também protege ele"],
    c: ["dano recebido -{p}%", "dano recebido enquanto mira/atirando -{p}%", "dano recebido defendendo -{p}% a mais"],
    d: ["ao cair abaixo de {p}% de HP, escudo de emergência (1× por wave)", "recarregar gera escudo temporário", "barra de defesa quebrada gera escudo temporário"],
    e: ["barcaça perto de você regenera escudo {p}% mais rápido", "matar mob que estava batendo na barcaça repara um pouco dela", "golpe em mob perto da barcaça empurra ele pra longe dela"]
  },
  opaco: {
    a: ["coletar carcaça só passando por cima dela", "recarga automática ao guardar a arma", "coletar carcaça só passando por cima, mesmo defendendo"],
    b: ["ímã de carcaças e itens {p}% maior", "mira automática alcança {p}% mais longe", "golpe acerta com mira assistida {p}% maior"],
    c: ["processar/entregar carcaça na barcaça {p}% mais rápido", "trocar de arma mantém o pente como estava", "sacar/guardar a arma {p}% mais rápido"],
    d: ["inimigos demoram {p}% mais pra te notar", "atirar demora mais pra revelar sua posição", "matar sem ser notado mantém a furtividade"],
    e: ["carrega +1 carcaça", "pente +{p}% e recarga não cancela ao trocar de config", "barra de defesa não gasta ao defender tiro fraco"]
  },
  agata: {
    a: ["uma instância da skill 2 sem custo de energia por 1 minuto, fora do máximo", "após matar, trocar pra corpo a corpo faz a arma de tiro atirar sozinha por 5s", "após matar, trocar pra arma de tiro faz a corpo a corpo atacar sozinha perto por 5s"],
    b: ["carcaças perto são puxadas devagar pra você", "tiro acerta o alvo mais próximo da mira mesmo errando por pouco", "defender não te deixa lento"],
    c: ["usar o terminal de dentro do mecha", "trocar de arma mantém o pente e a recarga em andamento", "golpe acerta também atrás de você"],
    d: ["queda de altura não atordoa e pousar empurra mobs", "mirar não reduz sua velocidade", "defender andando pra trás sem virar"],
    e: ["aliados perto herdam sua velocidade de movimento", "último tiro do pente não gasta munição se matar", "matar com golpe devolve energia da skill"]
  }
};
export const POTENCY_TABLE_STATUS =
  "proposta v2 — aguardando revisão do Ygor (efeito fino ainda não aplicado)";

export const formatPotencyPct = value =>
  (Math.round(Number(value || 0) * 10) / 10).toFixed(1).replace(".", ",");
export function potencyText(color, letter, context, quality, pctOverride = null) {
  const cell = POTENCY_TABLE[color]?.[letter];
  if (!cell) return "";
  const index = Math.max(0, POTENCY_CONTEXTS.indexOf(context));
  const raw = Number.isFinite(Number(pctOverride)) && pctOverride !== null
    ? Number(pctOverride) : CRYSTAL_QUALITY_RULE[quality]?.pct ?? 0;
  return cell[index].replaceAll("{p}", formatPotencyPct(raw));
}

const pick = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

// ===== Lapidação: slots, furos e força (design-potencias-cristais.md) =====
// Cada posição do cristal é um slot: { letter } (potência natural
// presente) ou, só em save antigo, { hole: "o" | "-", socketed } —
// "o" era perfuração (aceita pérola), "-" era purificação (aceita
// gema legada); desde 2027-01-02 remover potência NÃO abre slot
// novo, o cristal fica sem aquele espaço. socketed é a
// pérola/gema engastada ou null. `potencies` continua derivada dos
// slots (só as letras naturais presentes), pra UI atual seguir
// funcionando. Cada slot natural guarda `pct`, o valor próprio com
// que aquela potência nasceu (base da qualidade ±5, uma casa
// decimal). Purificação (máx. 2) soma o MESMO valor sorteado de
// +5 a +10 pontos a todas as que sobram (Ygor 2026-12-28); o total
// acumulado mora em `purifyBonusPct`, pra divergente também ganhar
// exatamente o mesmo tanto. Polimento multiplica por 1,30.
// Pérola/gema engastada vale pela própria cor/qualidade/powerMult
// herdados na perfuração — NÃO multiplica de novo pela força do
// cristal hospedeiro (senão voltar pro mesmo cristal dobraria o bônus).
export const LAPIDATION_BONUS_CAP_PCT = 20;
export const LAPIDATION_BONUS_STEP_PCT = 10; // legado: purificação antiga
// Ampliação de refino avulso de save antigo (ação que não existe
// mais): cada uma continua valendo +5 pontos, sem passar do teto.
export const LEGACY_REFINE_BONUS_PCT = 5;
export const POLISH_MULT = 1.3;

const clampPowerMult = value => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.min(3, n) : 1;
};

// Pérola/gema solta (vault.pearls/vault.gems) ou engastada num slot:
// uma potência sozinha, com cor/qualidade/força herdadas da origem.
export function normalizeSocketedItem(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (raw.kind !== "perola" && raw.kind !== "gema") return null;
  if (!CRYSTAL_COLORS[raw.color]) return null;
  if (!CRYSTAL_QUALITIES.includes(raw.quality)) return null;
  if (!POTENCY_LETTERS.includes(raw.letter)) return null;
  const item = {
    kind: raw.kind, color: raw.color, quality: raw.quality,
    letter: raw.letter, powerMult: clampPowerMult(raw.powerMult)
  };
  if (typeof raw.uid === "string" && raw.uid) item.uid = raw.uid;
  if (raw.novo === true) item.novo = true;
  return item;
}

export const rollPotencyPct = (quality, rng = Math.random) => {
  const base = CRYSTAL_QUALITY_RULE[quality]?.pct ?? 10;
  const roll = Math.min(0.999999, Math.max(0, Number(rng()) || 0));
  return Math.round((base - 5 + roll * 10) * 10) / 10;
};
function normalizeSlot(raw, ownColor = null, quality = "aspero") {
  const base = CRYSTAL_QUALITY_RULE[quality]?.pct ?? 10;
  if (raw && typeof raw === "object" && POTENCY_LETTERS.includes(raw.letter)
    && raw.hole === undefined) {
    const rawPct = Number(raw.pct);
    const slot = { letter: raw.letter,
      pct: Number.isFinite(rawPct)
        ? Math.round(Math.min(base + 5, Math.max(base - 5, rawPct)) * 10) / 10
        : base };
    // Potência divergente (Ygor 2026-12-28): herdada de um pai na
    // fusão/junção, guarda a cor do pai no próprio espaço. Cor
    // desconhecida ou igual à do cristal não é divergência.
    if (CRYSTAL_COLORS[raw.divergentColor] && raw.divergentColor !== ownColor)
      slot.divergentColor = raw.divergentColor;
    return slot;
  }
  if (raw && typeof raw === "object" && (raw.hole === "o" || raw.hole === "-"))
    return { hole: raw.hole, socketed: normalizeSocketedItem(raw.socketed) };
  // Slot corrompido vira furo "-" vazio: nunca ressuscita potência.
  return { hole: "-", socketed: null };
}

// Contadores canônicos de modificação, lendo `mods` (objeto ou
// lista) e os campos soltos antigos. refinoAmplificacoes separa o
// refino que ampliou (+5%) do refino que removeu (conta como
// purificação); save antigo só com `refino` conta como ampliação.
export function crystalModCounters(raw) {
  const c = raw && typeof raw === "object" ? raw : {};
  const mods = c.mods && typeof c.mods === "object" && !Array.isArray(c.mods) ? c.mods : {};
  const list = Array.isArray(c.mods) ? c.mods : [];
  const count = (...fields) => {
    let n = 0;
    for (const field of fields) {
      const value = mods[field] ?? c[field];
      if (value === true) n = Math.max(n, 1);
      else if (Number(value) > 0) n = Math.max(n, Math.floor(Number(value)));
    }
    return n;
  };
  const listCount = key => list.filter(entry =>
    entry === key || entry?.type === key || entry?.kind === key).length;
  const refino = Math.max(count("refino", "refinos", "refinements"), listCount("refino"));
  const refinoAmplificacoes = mods.refinoAmplificacoes === undefined
    && c.refinoAmplificacoes === undefined
    ? refino
    : Math.min(refino, count("refinoAmplificacoes"));
  return {
    perfuracao: Math.max(count("perfuracao", "perfuracoes", "perforations"), listCount("perfuracao")),
    purificacao: Math.max(count("purificacao", "purificacoes", "purifications"), listCount("purificacao")),
    refino,
    refinoAmplificacoes,
    berloque: Math.max(count("berloque", "berloques"), listCount("berloque")),
    fusao: Math.max(count("fusao", "fusoes"), listCount("fusao")),
    juncao: Math.max(count("juncao", "juncoes"), listCount("juncao")),
    ascendencia: Math.max(count("ascendencia", "ascendencias"), listCount("ascendencia")),
    polimento: count("polimento", "polished", "polido") > 0 || listCount("polimento") > 0
  };
}

// Bônus acumulado das purificações, em pontos percentuais. Save
// novo guarda o total sorteado em purifyBonusPct; save antigo sem
// o campo mantém o que já tinha (+10 por purificação antiga e o
// legado do refino avulso, no teto antigo).
export const crystalBonusPct = raw => {
  const saved = Number(raw?.purifyBonusPct);
  if (Number.isFinite(saved) && saved >= 0)
    return Math.round(Math.min(30, saved) * 10) / 10;
  const counters = crystalModCounters(raw);
  return Math.min(LAPIDATION_BONUS_CAP_PCT,
    LAPIDATION_BONUS_STEP_PCT * Math.min(2, counters.purificacao)
    + LEGACY_REFINE_BONUS_PCT * counters.refinoAmplificacoes);
};

// Força de referência do cristal (base da qualidade + bônus).
// A força de verdade de cada potência é crystalSlotPotencyPct,
// porque cada uma nasce com valor próprio na faixa.
export function crystalPotencyPct(raw) {
  const quality = CRYSTAL_QUALITIES.includes(raw?.quality)
    ? raw.quality : "aspero";
  const counters = crystalModCounters(raw);
  const pct = CRYSTAL_QUALITY_RULE[quality].pct + crystalBonusPct(raw);
  return counters.polimento ? pct * POLISH_MULT : pct;
}

// Divergente (Ygor 2026-12-28): potência herdada de um pai na
// fusão/junção vale pela cor do pai e é 50% melhor — o ×1,5
// aplica sobre o valor sorteado daquela potência; a purificação
// soma o mesmo tanto que nas outras e o polimento multiplica.
export const DIVERGENT_POTENCY_MULT = 1.5;
export const slotDivergentColor = slot =>
  CRYSTAL_COLORS[slot?.divergentColor] ? slot.divergentColor : null;
export const crystalDivergentSlots = crystal =>
  (normalizeCrystal(crystal).slots || [])
    .map((slot, slotIndex) => ({ slot, slotIndex,
      color: slotDivergentColor(slot) }))
    .filter(entry => entry.slot.letter && entry.color);
export const isDivergentCrystal = crystal =>
  crystalDivergentSlots(crystal).length > 0;
export function crystalSlotPotencyPct(raw, slot) {
  const quality = CRYSTAL_QUALITIES.includes(raw?.quality)
    ? raw.quality : "aspero";
  const counters = crystalModCounters(raw);
  const own = Number(slot?.pct);
  const birth = Number.isFinite(own) ? own : CRYSTAL_QUALITY_RULE[quality].pct;
  const base = birth
    * (slotDivergentColor(slot) ? DIVERGENT_POTENCY_MULT : 1);
  const pct = base + crystalBonusPct(raw);
  return counters.polimento ? pct * POLISH_MULT : pct;
}

// powerMult é derivado dos contadores+polimento (o campo gravado é
// só cache): normalizar recalcula, então save editado não inventa
// força. É a razão força/base, pra parte removida e pérola/gema
// herdarem o % exato do momento da perfuração.
export function deriveCrystalPowerMult(raw) {
  const quality = CRYSTAL_QUALITIES.includes(raw?.quality)
    ? raw.quality : "aspero";
  return crystalPotencyPct(raw) / CRYSTAL_QUALITY_RULE[quality].pct;
}

// Sorteia cor válida pra qualidade + potências (duplicatas valem).
export function rollCrystal(quality, rng = Math.random) {
  const q = CRYSTAL_QUALITIES.includes(quality) ? quality : "aspero";
  const rule = CRYSTAL_QUALITY_RULE[q];
  const potencies = Array.from({ length: rule.potencies }, () => pick(POTENCY_LETTERS, rng));
  return {
    color: pick(colorsForQuality(q), rng),
    quality: q,
    potencies,
    slots: potencies.map(letter => ({ letter, pct: rollPotencyPct(q, rng) })),
    powerMult: 1,
    mods: {}
  };
}

export function nextCrystalUid(vault) {
  vault.crystalSeq = (Number(vault.crystalSeq) || 0) + 1;
  return `cristal#${vault.crystalSeq}`;
}

// Normaliza um registro de cristal. String antiga (só qualidade) ou
// objeto sem cor/potências ganha cor sorteada válida + potências —
// decisão do Ygor (2026-12-25): cristal existente não fica sem cor.
// Quem chama persiste o resultado, então o sorteio é uma vez só.
//
// Lapidação: se o registro já tem `slots`, eles mandam — furo "o"/"-"
// e pérola/gema engastada sobrevivem, potência removida NÃO
// ressuscita pra completar a contagem da qualidade, e `potencies`
// deriva das letras naturais presentes. Save antigo sem slots ganha
// slots a partir das potências (completando a contagem como antes).
export function normalizeCrystal(raw, vault = null, rng = Math.random) {
  const quality = typeof raw === "string" ? raw : raw?.quality;
  const q = CRYSTAL_QUALITIES.includes(quality) ? quality : "aspero";
  const rule = CRYSTAL_QUALITY_RULE[q];
  // Cor conhecida fica, mesmo fora do nascimento da qualidade:
  // fusão gera secundária, junção gera variante na qualidade dos pais e
  // ascendência sobe essas peças (Ygor 2026-12-28). Só cor
  // ausente/desconhecida sorteia uma válida pra qualidade.
  const color = raw && typeof raw === "object" && CRYSTAL_COLORS[raw.color]
    ? raw.color : pick(colorsForQuality(q), rng);
  let slots;
  if (raw && typeof raw === "object" && Array.isArray(raw.slots) && raw.slots.length) {
    slots = raw.slots.slice(0, rule.potencies).map(slot => normalizeSlot(slot, color, q));
    // Remoção não gera slot novo (Ygor 2027-01-02): cristal que
    // perdeu potência fica com menos espaços e pronto — NÃO
    // completa a contagem. Furo "o"/"-" de save antigo continua
    // existindo e usável (legado), só não nasce furo novo.
  } else {
    let potencies = raw && typeof raw === "object" && Array.isArray(raw.potencies)
      ? raw.potencies.filter(letter => POTENCY_LETTERS.includes(letter)) : [];
    while (potencies.length < rule.potencies) potencies.push(pick(POTENCY_LETTERS, rng));
    slots = potencies.slice(0, rule.potencies).map(letter => ({ letter, pct: rule.pct }));
  }
  const counters = crystalModCounters(raw);
  const mods = {};
  for (const key of ["perfuracao", "purificacao", "refino", "berloque", "fusao", "juncao", "ascendencia"])
    if (counters[key] > 0) mods[key] = counters[key];
  if (counters.refino > 0) mods.refinoAmplificacoes = counters.refinoAmplificacoes;
  if (counters.polimento) mods.polimento = true;
  const out = {
    uid: raw && typeof raw === "object" && typeof raw.uid === "string" && raw.uid
      ? raw.uid : (vault ? nextCrystalUid(vault) : null),
    color, quality: q,
    potencies: slots.filter(slot => slot.letter).map(slot => slot.letter),
    slots,
    powerMult: deriveCrystalPowerMult(raw),
    mods,
    revealed: raw && typeof raw === "object" ? raw.revealed !== false : true
  };
  if (counters.polimento) out.polished = true;
  // Nome dado pelo jogador e modificações já feitas na peça sobrevivem
  // à normalização — é o que organiza a lista de escolha e a busca
  // (Ygor 2026-12-25).
  if (raw && typeof raw === "object") {
    const name = typeof raw.name === "string" ? raw.name.trim().slice(0, 40) : "";
    if (name) out.name = name;
    for (const field of ["perfuracoes", "purificacoes", "refinos", "berloques",
      "perforations", "purifications", "refinements", "berloque"])
      if (Number(raw[field]) > 0) out[field] = Math.floor(Number(raw[field]));
    if (Number(raw.createdAt) > 0) out.createdAt = Number(raw.createdAt);
    // Recém-ganho e ainda não selecionado (Ygor 2026-12-27): fica
    // no início da grade até o jogador tocar nele. Save antigo sem
    // o campo não ganha "novo" de repente.
    if (raw.novo === true) out.novo = true;
    const purifyBonus = Number(raw.purifyBonusPct);
    if (Number.isFinite(purifyBonus) && purifyBonus >= 0)
      out.purifyBonusPct = Math.round(Math.min(30, purifyBonus) * 10) / 10;
  }
  return out;
}

// Padrão dos slots em formas: "▲ ○ — ◀", engastado entre
// parênteses — "▲ ○(▶) ▼(▼) ◀". Furo "o" vira ○, "-" vira —.
export function crystalSlotsText(crystal) {
  const c = normalizeCrystal(crystal);
  return c.slots.map(slot => slot.letter ? potencyGlyph(slot.letter)
    : slot.socketed
      ? `${slot.hole === "o" ? "○" : "■"}(${potencyGlyph(slot.socketed.letter)})`
      : slot.hole === "o" ? "○" : "—").join(" ");
}

// Modificações já feitas na peça (perfuração/purificação/refino/
// polimento/berloque). Aceita o registro em `mods` (objeto ou lista)
// e campos soltos, pra lapidação futura gravar do jeito que gravar.
const CRYSTAL_MOD_DEFS = [
  ["perfuracao", "perfuração", ["perfuracoes", "perforations", "perfuracao"]],
  ["purificacao", "purificação", ["purificacoes", "purifications", "purificacao"]],
  ["refino", "refino", ["refinos", "refinements", "refino"]],
  ["berloque", "berloque", ["berloques", "berloque"]],
  ["fusao", "nasceu de combinação de 2", ["fusoes", "fusao"]],
  ["juncao", "nasceu de combinação de 3 cores", ["juncoes", "juncao"]],
  ["ascendencia", "nasceu de combinação de 3 iguais", ["ascendencias", "ascendencia"]],
  ["polimento", "polimento", ["polished", "polido", "polimento"]]
];
export function crystalMods(raw) {
  const c = raw && typeof raw === "object" ? raw : {};
  const mods = c.mods && typeof c.mods === "object" ? c.mods : {};
  const list = Array.isArray(c.mods) ? c.mods : [];
  const out = [];
  for (const [key, label, fields] of CRYSTAL_MOD_DEFS) {
    let count = 0;
    for (const field of fields) {
      const value = mods[field] ?? c[field];
      if (value === true) count = Math.max(count, 1);
      else if (Number(value) > 0) count = Math.max(count, Math.floor(Number(value)));
    }
    count = Math.max(count, list.filter(entry =>
      entry === key || entry?.type === key || entry?.kind === key).length);
    if (count > 0) out.push({ key, label, count });
  }
  // Derivado do estado atual (save antigo sem contador não fica
  // atrás): furo aberto conta a perfuração/purificação que o abriu
  // (sem dobrar quando o contador já existe) e pérola/gema
  // engastada conta como modificação enquanto estiver encaixada.
  const slots = Array.isArray(c.slots) ? c.slots : [];
  const derived = [
    ["perfuracao", "perfuração", slots.filter(slot => slot?.hole === "o").length],
    ["purificacao", "purificação", slots.filter(slot => slot?.hole === "-").length],
    ["engaste", "engaste", slots.filter(slot => slot?.socketed).length]
  ];
  for (const [key, label, count] of derived) {
    if (!count) continue;
    const found = out.find(mod => mod.key === key);
    if (found) found.count = Math.max(found.count, count);
    else out.push({ key, label, count });
  }
  return out;
}
export const crystalModCount = crystal =>
  crystalMods(crystal).reduce((sum, mod) => sum + mod.count, 0);
export function crystalModsText(crystal) {
  const mods = crystalMods(crystal);
  if (!mods.length) return "sem modificações";
  return mods.map(mod => mod.count > 1 ? `${mod.label} ×${mod.count}` : mod.label).join(", ");
}
export const crystalName = crystal => {
  const name = typeof crystal?.name === "string" ? crystal.name.trim() : "";
  return name || null;
};

export function crystalLabel(crystal) {
  const c = normalizeCrystal(crystal);
  const base = `${CRYSTAL_COLORS[c.color].emoji} ${CRYSTAL_COLORS[c.color].label} `
    + CRYSTAL_QUALITY_LABEL[c.quality]
    + (isDivergentCrystal(c) ? " divergente" : "");
  return c.name ? `“${c.name}” (${base})` : base;
}
// No grid, cristal nomeado é SÓ o nome com o iconezinho da cor na
// frente (Ygor 2026-12-28): "🟣 Jonas", nada de "Jonas roxo perfeito".
export function crystalGridLabel(crystal) {
  const c = normalizeCrystal(crystal);
  return c.name ? `${CRYSTAL_COLORS[c.color].emoji} ${c.name}`
    : crystalLabel(c);
}
export function crystalPotenciesText(crystal) {
  const c = normalizeCrystal(crystal);
  const values = c.slots.map(slot => slot.letter
    ? `${potencyGlyph(slot.letter)} ${formatPotencyPct(crystalSlotPotencyPct(c, slot))}%`
    : slot.socketed
      ? `${slot.hole === "o" ? "○" : "■"} ${formatPotencyPct(
          CRYSTAL_QUALITY_RULE[slot.socketed.quality].pct * slot.socketed.powerMult)}%`
      : slot.hole === "o" ? "○" : "—");
  return `potências ${values.join(" · ")}`
    + (isDivergentCrystal(c) ? " · divergente" : "");
}
export const crystalGroupKey = crystal => {
  const c = normalizeCrystal(crystal);
  return `${c.color}|${c.quality}`;
};

// Agrupa por cor+qualidade pra exibição em quadrinhos coloridos:
// rutilado primeiro, depois perfeito, áspero; cor na ordem da tabela.
export function groupCrystals(items) {
  const groups = new Map();
  for (const raw of items || []) {
    const c = normalizeCrystal(raw);
    const key = `${c.color}|${c.quality}`;
    if (!groups.has(key)) groups.set(key, { key, color: c.color, quality: c.quality, count: 0 });
    groups.get(key).count++;
  }
  const qualityRank = { rutilado: 0, perfeito: 1, aspero: 2 };
  return [...groups.values()].sort((a, b) =>
    qualityRank[a.quality] - qualityRank[b.quality]
    || CRYSTAL_COLOR_ORDER.indexOf(a.color) - CRYSTAL_COLOR_ORDER.indexOf(b.color));
}

// ===== Estoque do cofre =====
// Fonte da verdade: vault.crystalItems (peças únicas). vault.crystals
// continua como contagem por qualidade, sincronizada, pro formato
// antigo continuar legível (fallback/downgrade e testes antigos).
export function syncCrystalCounts(vault) {
  vault.crystals = { aspero: 0, perfeito: 0, rutilado: 0 };
  for (const c of vault.crystalItems || []) vault.crystals[c.quality]++;
  return vault.crystals;
}

// Migração uma vez só: contagem antiga vira peças com cor sorteada
// válida pra qualidade; peças já existentes são normalizadas sem
// ressortear cor/potências válidas. Idempotente depois de persistido.
export function normalizeVaultCrystals(vault, rng = Math.random) {
  const hadItems = Array.isArray(vault.crystalItems);
  const items = hadItems
    ? vault.crystalItems.map(raw => normalizeCrystal(raw, vault, rng))
    : [];
  if (!hadItems) {
    for (const quality of CRYSTAL_QUALITIES) {
      const count = Math.max(0, Math.floor(Number(vault.crystals?.[quality]) || 0));
      for (let i = 0; i < count; i++)
        items.push({ uid: nextCrystalUid(vault), ...rollCrystal(quality, rng), revealed: true });
    }
  }
  // uid repetido no save ganha uid novo, sem perder a peça.
  const seen = new Set();
  for (const c of items) {
    if (!c.uid || seen.has(c.uid)) c.uid = nextCrystalUid(vault);
    seen.add(c.uid);
  }
  // Cristal já visto numa visita à lapidação não volta a ser novo
  // ao recarregar (Ygor 2026-12-28): o visto fica gravado por uid.
  const seenUids = new Set(Array.isArray(vault.crystalsSeenUids)
    ? vault.crystalsSeenUids : []);
  if (seenUids.size) for (const c of items)
    if (seenUids.has(c.uid)) delete c.novo;
  vault.crystalItems = items;
  syncCrystalCounts(vault);
  return vault;
}

export const crystalCount = vault => (vault.crystalItems || []).length;
export const pendingRevealCrystals = vault =>
  (vault.crystalItems || []).filter(c => c.revealed === false);

// Drop novo: ganha cor/qualidade/potências na hora e entra não
// revelado; a revelação acontece um por um ao voltar ao lobby.
export function grantCrystal(vault, quality, rng = Math.random) {
  normalizeVaultCrystals(vault, rng);
  const crystal = { uid: nextCrystalUid(vault), ...rollCrystal(quality, rng),
    revealed: false, novo: true };
  vault.crystalItems.push(crystal);
  syncCrystalCounts(vault);
  return crystal;
}

// Dev (Ygor 2026-12-28): cristal específico direto no cofre — cor,
// forma e qualidade escolhidas; todas as potências na forma pedida,
// valores sorteados na faixa da qualidade como num drop.
export function grantSpecificCrystal(vault, { color, letter, quality, qty = 1 } = {}, rng = Math.random) {
  normalizeVaultCrystals(vault, rng);
  const q = CRYSTAL_QUALITIES.includes(quality) ? quality : "aspero";
  const c = CRYSTAL_COLORS[color] ? color : pick(colorsForQuality(q), rng);
  const l = POTENCY_LETTERS.includes(letter) ? letter : "a";
  const rule = CRYSTAL_QUALITY_RULE[q];
  const n = Math.max(1, Math.min(99, Math.floor(Number(qty) || 1)));
  const made = [];
  for (let i = 0; i < n; i++) {
    const potencies = Array.from({ length: rule.potencies }, () => l);
    const crystal = { uid: nextCrystalUid(vault), color: c, quality: q,
      potencies, slots: potencies.map(x => ({ letter: x, pct: rollPotencyPct(q, rng) })),
      powerMult: 1, mods: {}, revealed: true, novo: true };
    vault.crystalItems.push(crystal); made.push(crystal);
  }
  syncCrystalCounts(vault);
  return made;
}
// Escolha por grupo (cor+qualidade): lista de chaves "cor|qualidade".
export function crystalGroupSelectionOk(selected, vault, capacity = 3) {
  if (!Array.isArray(selected) || selected.length > capacity) return false;
  const available = new Map(groupCrystals(vault.crystalItems).map(g => [g.key, g.count]));
  const need = new Map();
  for (const key of selected) {
    if (!available.has(key)) return false;
    need.set(key, (need.get(key) || 0) + 1);
    if (need.get(key) > available.get(key)) return false;
  }
  return true;
}

// Tira as peças escolhidas do estoque e devolve os objetos (a peça
// vai pra cópia de arma/mecha/fila com cor e potências dela).
export function takeCrystalGroups(vault, selected, capacity = 3) {
  if (!crystalGroupSelectionOk(selected, vault, capacity)) return null;
  const taken = [];
  for (const key of selected) {
    const index = vault.crystalItems.findIndex(c => crystalGroupKey(c) === key);
    taken.push(vault.crystalItems.splice(index, 1)[0]);
  }
  syncCrystalCounts(vault);
  return taken;
}

export function returnCrystals(vault, crystals) {
  normalizeVaultCrystals(vault);
  for (const raw of crystals || []) {
    const crystal = normalizeCrystal(raw, vault);
    delete crystal.novo; // voltou pro estoque, não é novidade
    // Cristal que já está no estoque não duplica (Ygor 2027-01-02:
    // cristal em mecha retorna ao jogador — uma vez, sem sumir
    // nem multiplicar, mesmo se a migração rodar de novo).
    if (crystal.uid && vault.crystalItems.some(c => c.uid === crystal.uid))
      continue;
    vault.crystalItems.push(crystal);
  }
  syncCrystalCounts(vault);
}

// Jogador tocou/selecionou o cristal na grade: deixa de ser novo e
// volta pra ordem normal da lista (Ygor 2026-12-27).
export function markCrystalSeen(vault, uid) {
  const crystal = (vault.crystalItems || []).find(c => c?.uid === uid);
  if (!crystal || crystal.novo !== true) return false;
  delete crystal.novo;
  return true;
}

// Abriu a lapidação e saiu: tudo que estava lá conta como visto,
// exclamação sai de todos sem clicar um por um (Ygor 2026-12-28).
// O visto é gravado JÁ NA ABERTURA, por uid (vault.crystalsSeenUids):
// sair pelo Fechar, clicando fora, voltando do Android, fechando o
// app ou indo pra outra área — nenhum caminho deixa o cristal novo
// de novo. O "novo" continua na peça durante a visita (exclamação e
// ordem da grade) e sai de vez ao fechar/recarregar. Cristal ganho
// DEPOIS da abertura não está no retrato e continua novo até a
// próxima visita.
const freshLists = vault => [vault.crystalItems, vault.pearls,
  vault.gems, vault.crystalFragments].filter(Array.isArray);
export function lapidationFreshUids(vault) {
  const uids = [];
  for (const list of freshLists(vault))
    for (const item of list)
      if (item?.novo === true && item.uid) uids.push(item.uid);
  return uids;
}
export function markLapidationVisitSeen(vault) {
  const fresh = lapidationFreshUids(vault);
  const seen = new Set(Array.isArray(vault.crystalsSeenUids)
    ? vault.crystalsSeenUids : []);
  for (const uid of fresh) seen.add(uid);
  // Poda: uid de peça que já saiu do cofre não precisa ficar.
  const alive = new Set();
  for (const list of freshLists(vault))
    for (const item of list) if (item?.uid) alive.add(item.uid);
  vault.crystalsSeenUids = [...seen].filter(uid => alive.has(uid));
  return fresh.length;
}
export function markAllCrystalsSeen(vault, uids = null) {
  const only = uids ? new Set(uids) : null;
  let count = 0;
  for (const list of freshLists(vault))
    for (const item of list)
      if (item?.novo === true && (!only || only.has(item.uid))) {
        delete item.novo; count++;
      }
  return count;
}

// ===== Escolha individual (Ygor 2026-12-25) =====
// Na fabricação/aplicar não é "qualidade aleatória": é cada cristal
// que ele tem, com o que já foi feito nele. Só aparece o disponível —
// cristal aplicado em arma/mecha ou reservado na fila de fabricação
// já saiu do estoque, e mesmo se um save duplicar o uid ele é
// excluído aqui. Ordem padrão: mais modificado primeiro.
export function usedCrystalUids(vault) {
  const used = new Set();
  const collect = list => {
    for (const raw of list || [])
      if (raw && typeof raw === "object" && raw.uid) used.add(raw.uid);
  };
  for (const copies of Object.values(vault.weaponCopies || {}))
    for (const copy of copies || []) collect(copy.crystals);
  for (const list of Object.values(vault.mechCrystals || {})) collect(list);
  // Cristal equipado num círculo/elo (2027-01-02) também está ocupado.
  for (const byCircle of Object.values(vault.circles || {}))
    for (const state of Object.values(byCircle || {})) {
      collect(Object.values(state?.slots || {}));
      if (state?.extra?.uid) used.add(state.extra.uid);
      if (state?.mixExtra?.uid) used.add(state.mixExtra.uid);
    }
  for (const job of vault.craftQueue || []) collect(job.crystals);
  // Cristal em remoção (perfuração/purificação com tempo) fica
  // ocupado: não aparece pra aplicar, combinar nem mexer de novo.
  for (const job of vault.lapidationJobs || [])
    if (job?.crystalUid) used.add(job.crystalUid);
  // Ingrediente dentro do cilindro de fusão também está ocupado
  // (ele sai do estoque ao entrar; isto cobre save duplicado).
  for (const cylinder of vault.fusionCylinders || [])
    collect(cylinder?.job?.ingredients);
  // Ingrediente de combinação esperando na fila por piloto também
  // está ocupado (saiu do estoque ao entrar na fila).
  for (const job of vault.fusionQueue || []) collect(job?.ingredients);
  return used;
}
export function availableCrystals(vault) {
  normalizeVaultCrystals(vault);
  const used = usedCrystalUids(vault);
  return vault.crystalItems.filter(c => !used.has(c.uid));
}

const QUALITY_RANK = { aspero: 0, perfeito: 1, rutilado: 2 };
const crystalRecency = crystal => {
  if (Number(crystal.createdAt) > 0) return Number(crystal.createdAt);
  const seq = Number(String(crystal.uid || "").split("#")[1]);
  return Number.isFinite(seq) ? seq : 0;
};
export const CRYSTAL_SORTS = ["padrao", "cor", "qualidade", "nome"];
// "padrao" (e o apelido antigo "modificacoes"): mais modificado
// primeiro — é a exibição padrão, pra onde o botão Padrão volta
// (Ygor 2026-12-27). Cristal novo (recém-ganho, ainda não
// selecionado) entra sempre no início da grade, em qualquer
// ordenação, pro jogador ver de primeira; entre os novos, o mais
// recente primeiro. Filtro de cor/busca continua valendo antes.
export function sortCrystals(items, mode = "padrao") {
  const byMods = (a, b) => crystalModCount(b) - crystalModCount(a)
    || QUALITY_RANK[b.quality] - QUALITY_RANK[a.quality]
    || crystalRecency(b) - crystalRecency(a);
  const sorted = [...(items || [])].map(raw => normalizeCrystal(raw));
  let byMode = byMods;
  if (mode === "cor")
    byMode = (a, b) =>
      CRYSTAL_COLOR_ORDER.indexOf(a.color) - CRYSTAL_COLOR_ORDER.indexOf(b.color)
      || byMods(a, b);
  else if (mode === "qualidade")
    byMode = (a, b) => QUALITY_RANK[b.quality] - QUALITY_RANK[a.quality]
      || crystalModCount(b) - crystalModCount(a)
      || crystalRecency(b) - crystalRecency(a);
  else if (mode === "nome") {
    const sortName = c => crystalName(c)
      || `${CRYSTAL_COLORS[c.color].label} ${CRYSTAL_QUALITY_LABEL[c.quality]}`;
    byMode = (a, b) => sortName(a).localeCompare(sortName(b), "pt-BR")
      || byMods(a, b);
  }
  sorted.sort((a, b) => {
    const aNew = a.novo === true, bNew = b.novo === true;
    if (aNew !== bNew) return aNew ? -1 : 1;
    if (aNew && bNew)
      return crystalRecency(b) - crystalRecency(a) || byMode(a, b);
    return byMode(a, b);
  });
  return sorted;
}

const foldText = text => String(text || "").toLowerCase()
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export function crystalMatchesSearch(crystal, query) {
  const needle = foldText(query).trim();
  if (!needle) return true;
  const c = normalizeCrystal(crystal);
  const socketed = c.slots.map(slot => slot.socketed).filter(Boolean);
  const haystack = foldText([
    c.name || "", CRYSTAL_COLORS[c.color].label, c.color,
    CRYSTAL_QUALITY_LABEL[c.quality], c.quality,
    c.potencies.join(" "), crystalSlotsText(c), crystalModsText(c),
    c.potencies.map(l => ({a:"triangulo",b:"dois triangulos",c:"losango",d:"pentagono",e:"hexagono"})[l]).join(" "),
    ...socketed.flatMap(item => [item.kind === "perola" ? "perola" : "gema",
      CRYSTAL_COLORS[item.color].label, item.letter]),
    ...c.potencies.flatMap(letter => POTENCY_CONTEXTS.map(context =>
      potencyText(c.color, letter, context, c.quality))),
    ...(isDivergentCrystal(c) ? ["divergente"] : []),
    ...crystalDivergentSlots(c).flatMap(({ slot, color }) => [
      CRYSTAL_COLORS[color].label, color,
      ...POTENCY_CONTEXTS.map(context =>
        potencyText(color, slot.letter, context, c.quality,
          crystalSlotPotencyPct(c, slot)))])
  ].join(" "));
  return needle.split(/\s+/).every(word => haystack.includes(word));
}

// Lista pronta pra tela de escolha: só disponíveis, filtrada pela
// busca e/ou pela cor/qualidade escolhida nos dropdowns, organizada
// do jeito que o jogador escolheu. Vazio/desconhecido = tudo.
export function listAvailableCrystals(vault,
  { sort = "padrao", query = "", color = "", quality = "",
    letter = "", onlyNew = false } = {}) {
  // Filtros combináveis (Ygor 2026-12-28): cor + qualidade + forma
  // + novo + busca ao mesmo tempo, um não apaga o outro.
  const colorFilter = CRYSTAL_COLORS[color] ? color : "";
  const qualityFilter = CRYSTAL_QUALITIES.includes(quality) ? quality : "";
  const letterFilter = POTENCY_LETTERS.includes(letter) ? letter : "";
  return sortCrystals(
    availableCrystals(vault).filter(c =>
      (!colorFilter || c.color === colorFilter)
      && (!qualityFilter || c.quality === qualityFilter)
      && (!letterFilter || (c.potencies || []).includes(letterFilter))
      && (!onlyNew || c.novo === true)
      && crystalMatchesSearch(c, query)), sort);
}

export function crystalSelectionOk(selectedUids, vault, capacity = 3) {
  if (!Array.isArray(selectedUids) || selectedUids.length > capacity) return false;
  if (new Set(selectedUids).size !== selectedUids.length) return false;
  const available = new Set(availableCrystals(vault).map(c => c.uid));
  return selectedUids.every(uid => available.has(uid));
}

// Tira exatamente as peças escolhidas (por uid) do estoque.
export function takeCrystalsByUid(vault, selectedUids, capacity = 3) {
  if (!crystalSelectionOk(selectedUids, vault, capacity)) return null;
  const taken = selectedUids.map(uid => {
    const index = vault.crystalItems.findIndex(c => c.uid === uid);
    return vault.crystalItems.splice(index, 1)[0];
  });
  syncCrystalCounts(vault);
  return taken;
}

// Nomear/renomear custa 10 Mat (Ygor 2026-12-28). Salvar o
// mesmo nome não cobra.
export const CRYSTAL_RENAME_COST = 10;
export function renameCrystalPaid(vault, uid, name) {
  const clean = String(name || "").trim().slice(0, 40);
  const places = [vault.crystalItems || []];
  for (const copies of Object.values(vault.weaponCopies || {}))
    for (const copy of copies || []) places.push(copy.crystals || []);
  for (const list of Object.values(vault.mechCrystals || {})) places.push(list || []);
  for (const job of vault.craftQueue || []) places.push(job.crystals || []);
  let found = null;
  for (const list of places)
    for (const crystal of list)
      if (crystal && typeof crystal === "object" && crystal.uid === uid)
        found = crystal;
  if (!found)
    return { ok: false, code: "sem-cristal", reason: "Cristal não encontrado." };
  if ((found.name || "") === clean)
    return { ok: true, cost: 0, crystal: found };
  if (!Number.isFinite(vault.mat) || vault.mat < CRYSTAL_RENAME_COST)
    return { ok: false, code: "sem-mat",
      reason: `Mat insuficiente: nomear custa ${CRYSTAL_RENAME_COST} Mat.` };
  vault.mat -= CRYSTAL_RENAME_COST;
  if (clean) found.name = clean;
  else delete found.name;
  return { ok: true, cost: CRYSTAL_RENAME_COST, crystal: found };
}

// Nome dado pelo jogador, persistido na peça onde ela estiver
// (estoque, cópia de arma, mecha ou fila). Nome vazio volta ao
// padrão cor+qualidade.
export function renameCrystal(vault, uid, name) {
  const clean = String(name || "").trim().slice(0, 40);
  const places = [vault.crystalItems || []];
  for (const copies of Object.values(vault.weaponCopies || {}))
    for (const copy of copies || []) places.push(copy.crystals || []);
  for (const list of Object.values(vault.mechCrystals || {})) places.push(list || []);
  for (const job of vault.craftQueue || []) places.push(job.crystals || []);
  for (const list of places)
    for (const crystal of list)
      if (crystal && typeof crystal === "object" && crystal.uid === uid) {
        if (clean) crystal.name = clean;
        else delete crystal.name;
        return crystal;
      }
  return null;
}

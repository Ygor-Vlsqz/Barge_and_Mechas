// circles.js — sistema de círculos/elos (design de Ygor, 2027-01-02).
// Substitui a mecânica antiga dos cristais (potências por peça):
// o cristal é só a cor, a função vem do slot. Cor aceita = ativa,
// cor fora da tabela do elo = inerte, secundária = latente até o
// nível 5 do mecha (exemplo da bomba do Watcher, generalizado —
// suposição reportada). Lapidação continua existindo pra melhorar
// a peça (qualidade), só não define mais o efeito equipado.
//
// Módulo puro/testável: definições dos elos, estado no cofre
// (vault.circles), sinergia, escadinha e cálculo de efeitos.
// A tela fica no game.js; a aplicação na simulação, no world.js
// via snapshot (crystalFx.byMech), como já era.
import { CRYSTAL_COLORS, CRYSTAL_COLOR_ORDER } from "./crystals.js";
import { GLAND_TYPES, GLAND_TYPE_LABEL, GLAND_LEVEL } from "./glands.js";
import { MECHS, skillUnlockLevel } from "./mechs.js";

export const CIRCLE_QUALITY_MULT = { aspero: 0.6, perfeito: 1, rutilado: 1.6 };
export const GLAND_QUALITY_MULT = { apatica: 0.6, mutagenica: 1, evoluida: 1.6, hologenica: 2.2 };
export const LATENT_LEVEL = 5; // secundárias pedem nível 5 (Watcher, Ygor)

// Escadinha/pirâmide (Ygor): 1 = ×1, 2 = ×2,5, 3 = ×4,5,
// incrementos 1, 1,5, 2, 2,5... total(n) = n + 0,5·n·(n−1)/2.
export const stairTotal = n => n <= 0 ? 0 : n + 0.25 * n * (n - 1);

export const colorGroup = color => CRYSTAL_COLORS[color]?.group || null;
// Combinações de primárias (tinta): vermelho+azul = roxo etc.
export const COLOR_COMBOS = {
  "azul+vermelho": "roxo", "amarelo+vermelho": "laranja", "amarelo+azul": "verde"
};
export const comboOf = (a, b) => COLOR_COMBOS[[a, b].sort().join("+")] || null;
// Famílias de combinação (Ygor 2027-01-02): primárias,
// secundárias, quentes e frias — as mesmas da junção na
// lapidação (FUSION_WARM_COLORS/FUSION_COLD_COLORS de
// lapidation.js; duplicadas aqui pra não criar import circular).
export const COLOR_FAMILIES = {
  primaria: ["vermelho", "azul", "amarelo"],
  secundaria: ["verde", "roxo", "laranja"],
  quentes: ["vermelho", "laranja", "amarelo"],
  frias: ["azul", "verde", "roxo"]
};
export const COLOR_FAMILY_LABEL = {
  primaria: "primárias", secundaria: "secundárias",
  quentes: "quentes", frias: "frias"
};
// O que dá pra FAZER com as cores presentes num elo, pelas
// receitas reais do jogo: tinta de 2 primárias diferentes
// (vermelho+azul = roxo), junção de 3 (quentes → Obsidiana,
// frias → Opala, primárias → Ágata, secundárias → Opaco) e
// ascendência de 3 iguais (mesma cor). Qualidade não entra:
// nos círculos o cristal é só a cor.
export function makeableColors(colors) {
  const present = (colors || []).filter(color => CRYSTAL_COLORS[color]);
  const out = new Set();
  for (const a of present) for (const b of present) {
    const mixed = comboOf(a, b);
    if (mixed) out.add(mixed);
  }
  const triples = [];
  for (let i = 0; i < present.length; i++)
    for (let j = i + 1; j < present.length; j++)
      for (let k = j + 1; k < present.length; k++)
        triples.push([present[i], present[j], present[k]]);
  for (const triple of triples) {
    if (triple.every(color => color === triple[0])) out.add(triple[0]);
    if (triple.every(color => COLOR_FAMILIES.quentes.includes(color)))
      out.add("obsidiana");
    if (triple.every(color => COLOR_FAMILIES.frias.includes(color)))
      out.add("opala");
    if (triple.every(color => colorGroup(color) === "primaria"))
      out.add("agata");
    if (triple.every(color => colorGroup(color) === "secundaria"))
      out.add("opaco");
  }
  return [...out];
}

// ===== Efeitos por elo =====
// Cada cor tem UMA função por elo (a função é do slot). base é a
// fração com cristal perfeito ×1; áspero/rutilado escalam pela
// qualidade e a mesma cor empilhada sobe na escadinha.
// Valores numéricos são PROPOSTA do assistente (Ygor ainda não
// fechou números), exceto a lógica da bomba do Watcher, que é dele.
const fx = (key, base, label) => ({ key, base, label });
const GENERIC = {
  basic: {
    vermelho: fx("spd", 0.08, "velocidade +8%"),
    amarelo: fx("skillDmg", 0.10, "dano de habilidade +10%"),
    azul: fx("hp", 0.08, "vida +8%"),
    verde: fx("regen", 0.002, "regenera 0,2% da vida/s"),
    roxo: fx("critChance", 0.05, "crítico +5%"),
    laranja: fx("eliteDmg", 0.10, "dano em elite +10%"),
    opala: fx("hp", 0.05, "vida +5%"),
    obsidiana: fx("skillDmg", 0.12, "dano de habilidade +12%"),
    opaco: fx("amplify", 0.20, "amplia os cristais do elo +20%"),
    agata: fx("eliteDmg", 0.08, "dano em elite +8%")
  },
  skill: {
    vermelho: fx("skillArea", 0.15, "área/alcance da habilidade +15%"),
    amarelo: fx("skillDmg", 0.15, "dano da habilidade +15%"),
    azul: fx("skillCount", 0.34, "quantidade da habilidade +"),
    verde: fx("skillDuration", 0.20, "duração da habilidade +20%"),
    roxo: fx("critChance", 0.06, "crítico da habilidade +6%"),
    laranja: fx("skillDmg", 0.10, "dano da habilidade +10%"),
    opala: fx("regen", 0.0015, "regenera 0,15% da vida/s"),
    obsidiana: fx("skillDmg", 0.18, "dano da habilidade +18%"),
    opaco: fx("amplify", 0.25, "amplia os cristais do elo +25%"),
    agata: fx("skillArea", 0.12, "área/alcance da habilidade +12%")
  },
  passive: {
    vermelho: fx("spd", 0.06, "velocidade +6%"),
    amarelo: fx("skillDmg", 0.08, "dano de habilidade +8%"),
    azul: fx("hp", 0.06, "vida +6%"),
    verde: fx("regen", 0.002, "regenera 0,2% da vida/s"),
    roxo: fx("critChance", 0.04, "crítico +4%"),
    laranja: fx("eliteDmg", 0.08, "dano em elite +8%"),
    opala: fx("hp", 0.05, "vida +5%"),
    obsidiana: fx("skillDmg", 0.10, "dano de habilidade +10%"),
    opaco: fx("amplify", 0.20, "amplia os cristais do elo +20%"),
    agata: fx("critDmg", 0.15, "dano crítico +15%")
  },
  weapons: {
    vermelho: fx("fireRate", 0.10, "cadência +10%"),
    amarelo: fx("dmg", 0.12, "dano das armas +12%"),
    azul: fx("mag", 0.25, "pente +25%"),
    verde: fx("reload", 0.15, "recarga +15%"),
    roxo: fx("critChance", 0.06, "crítico +6%"),
    laranja: fx("range", 0.15, "alcance +15%"),
    opala: fx("dmg", 0.06, "dano das armas +6%"),
    obsidiana: fx("eliteDmg", 0.15, "dano em elite +15%"),
    opaco: fx("amplify", 0.20, "amplia os cristais do elo +20%"),
    agata: fx("dmg", 0.08, "dano das armas +8%")
  },
  summon: {
    vermelho: fx("summonSpeed", 0.15, "invocação mais rápida +15%"),
    amarelo: fx("summonDmg", 0.15, "dano da invocação +15%"),
    azul: fx("summonCount", 0.34, "quantidade da invocação +"),
    verde: fx("summonLife", 0.25, "invocação dura +25%"),
    roxo: fx("critChance", 0.05, "crítico +5%"),
    laranja: fx("eliteDmg", 0.10, "dano em elite +10%"),
    opala: fx("summonHp", 0.20, "vida da invocação +20%"),
    obsidiana: fx("summonDmg", 0.18, "dano da invocação +18%"),
    opaco: fx("amplify", 0.25, "amplia os cristais do elo +25%"),
    agata: fx("summonSpeed", 0.10, "invocação mais rápida +10%")
  }
};
// Tabelas específicas (sobrescrevem a genérica do tipo de elo).
const SPECIFIC = {
  // Bomba do Watcher — lógica ditada por Ygor (2027-01-02).
  "Watcher:skill1": {
    vermelho: fx("bombRange", 0.25, "a bomba vai mais longe +25%"),
    amarelo: fx("bombDmg", 0.20, "mais dano +20%"),
    azul: fx("bombCount", 1, "uma bomba a mais"),
    verde: fx("bombBlast", 0.30, "primeira explosão maior +30%"),
    roxo: fx("mineArea", 0.30, "minas explodem em área maior +30%"),
    laranja: fx("mineChain", 1, "inimigo afetado pela mina explode ao morrer"),
    agata: fx("mineKnock", 0.6, "inimigos afetados são jogados longe causando dano"),
    opala: fx("mineHeal", 0.10, "cura parte do dano causado"),
    obsidiana: fx("bombStreak", 0.15, "dano mais alto ao usar em sequência"),
    opaco: fx("amplify", 0.25, "amplia os outros cristais ao redor +25%")
  },
  // Opressor — PROPOSTA do assistente seguindo as skills reais
  // dela, pra Ygor julgar (não é design fechado dele).
  "Opressor:passive": {
    vermelho: fx("spd", 0.06, "velocidade +6%"),
    amarelo: fx("passiveMultishot", 0.5, "primeiro tiro multiplicado +50% a mais"),
    azul: fx("hp", 0.06, "vida +6%"),
    verde: fx("regen", 0.002, "regenera 0,2% da vida/s"),
    roxo: fx("critChance", 0.04, "crítico +4%"),
    laranja: fx("eliteDmg", 0.08, "dano em elite +8%"),
    opala: fx("hp", 0.05, "vida +5%"),
    obsidiana: fx("passiveMultishot", 0.4, "primeiro tiro multiplicado +40% a mais"),
    opaco: fx("amplify", 0.20, "amplia os cristais do elo +20%"),
    agata: fx("critDmg", 0.15, "dano crítico +15%")
  },
  "Opressor:skill1": {
    vermelho: fx("buffDuration", 0.20, "buff dura +20%"),
    amarelo: fx("buffPower", 0.15, "buff mais forte +15%"),
    azul: fx("buffDuration", 0.15, "buff dura +15%"),
    verde: fx("regen", 0.002, "regenera 0,2% da vida/s"),
    roxo: fx("critChance", 0.05, "crítico +5%"),
    laranja: fx("eliteDmg", 0.10, "dano em elite +10%"),
    opala: fx("hp", 0.05, "vida +5%"),
    obsidiana: fx("buffPower", 0.18, "buff mais forte +18%"),
    opaco: fx("amplify", 0.25, "amplia os cristais do elo +25%"),
    agata: fx("buffDuration", 0.12, "buff dura +12%")
  },
  "Opressor:skill2": {
    vermelho: fx("buffDuration", 0.25, "giro estica os buffs +25% a mais"),
    amarelo: fx("buffPower", 0.15, "buff mais forte +15%"),
    azul: fx("buffDuration", 0.15, "giro estica os buffs +15% a mais"),
    verde: fx("regen", 0.002, "regenera 0,2% da vida/s"),
    roxo: fx("critChance", 0.05, "crítico +5%"),
    laranja: fx("eliteDmg", 0.10, "dano em elite +10%"),
    opala: fx("hp", 0.05, "vida +5%"),
    obsidiana: fx("buffPower", 0.18, "buff mais forte +18%"),
    opaco: fx("amplify", 0.25, "amplia os cristais do elo +25%"),
    agata: fx("spd", 0.05, "velocidade +5%")
  },
  "Opressor:skill3": {
    vermelho: fx("skillArea", 0.20, "ondas do giro alcançam +20%"),
    amarelo: fx("skillDmg", 0.20, "dano do giro +20%"),
    azul: fx("skillDuration", 0.20, "giro dura +20%"),
    verde: fx("regen", 0.0025, "regenera 0,25% da vida/s"),
    roxo: fx("critChance", 0.06, "crítico do giro +6%"),
    laranja: fx("eliteDmg", 0.12, "dano em elite +12%"),
    opala: fx("hp", 0.06, "vida +6%"),
    obsidiana: fx("skillDmg", 0.24, "dano do giro +24%"),
    opaco: fx("amplify", 0.25, "amplia os cristais do elo +25%"),
    agata: fx("skillArea", 0.12, "ondas do giro alcançam +12%")
  }
};
// Glândula no slot: função vem do tipo dela (proposta; efeitos
// finos das glândulas seguem em aberto com Ygor).
export const GLAND_SLOT_EFFECT = {
  toxofora: fx("eliteDmg", 0.08, "toxófora: dano em elite +8%"),
  sarcogena: fx("hp", 0.06, "sarcógena: vida +6%"),
  semioquimica: fx("spd", 0.06, "semioquímica: velocidade +6%"),
  quimiofagica: fx("skillDmg", 0.08, "quimiofágica: dano de habilidade +8%"),
  esporifera: fx("regen", 0.0015, "esporífera: regenera 0,15% da vida/s"),
  sinaptomimetica: fx("critChance", 0.04, "sinaptomimética: crítico +4%"),
  ferrostea: fx("hp", 0.08, "ferróstea: vida +8%"),
  mioelastica: fx("fireRate", 0.08, "mioelástica: cadência +8%")
};

// Matriz de glândulas (Ygor 2027-01-02): cada tipo ligado a uma
// função corporal; "A precisa de C pra B funcionar melhor".
// Formou o trio da linha num elo, abre slot de sinergia de
// glândula e a glândula nele vale 2. O ciclo abaixo é proposta
// do Cephalon a partir da fala dele — suposição pra ele corrigir.
export const GLAND_BODY_FUNCTION = {
  toxofora: "fígado", quimiofagica: "digestão",
  sarcogena: "tecido/regeneração", esporifera: "reprodução",
  semioquimica: "hormônio/feromônio", sinaptomimetica: "nervo",
  ferrostea: "osso/medula", mioelastica: "músculo/coração"
};
export const GLAND_MATRIX = [
  { needs: "toxofora", with: "quimiofagica", helps: "sarcogena" },
  { needs: "quimiofagica", with: "sarcogena", helps: "esporifera" },
  { needs: "sarcogena", with: "esporifera", helps: "semioquimica" },
  { needs: "esporifera", with: "semioquimica", helps: "sinaptomimetica" },
  { needs: "semioquimica", with: "sinaptomimetica", helps: "ferrostea" },
  { needs: "sinaptomimetica", with: "ferrostea", helps: "mioelastica" },
  { needs: "ferrostea", with: "mioelastica", helps: "toxofora" },
  { needs: "mioelastica", with: "toxofora", helps: "quimiofagica" }
];
export const glandMatrixRowText = row =>
  `${GLAND_TYPE_LABEL[row.needs]} (${GLAND_BODY_FUNCTION[row.needs]}) precisa de `
  + `${GLAND_TYPE_LABEL[row.with]} (${GLAND_BODY_FUNCTION[row.with]}) pra `
  + `${GLAND_TYPE_LABEL[row.helps]} (${GLAND_BODY_FUNCTION[row.helps]}) funcionar melhor`;
export function glandTrioFromTypes(types) {
  const present = new Set(types || []);
  return GLAND_MATRIX.find(row =>
    [row.needs, row.with, row.helps].every(type => present.has(type))) || null;
}
// 3 glândulas iguais também liberam outro slot (Ygor): a igual
// colocada nele vale por 2.
export function glandSameTypeFromTypes(types) {
  const counts = {};
  for (const type of types || []) counts[type] = (counts[type] || 0) + 1;
  return Object.entries(counts).find(([, count]) => count >= 3)?.[0] || null;
}

// Habilidades de invocação ganham elo menor aninhado (2 slots).
// Só onde a skill realmente invoca. Opressor NÃO invoca (correção
// do Ygor, 2027-01-02): os círculos dele são básico, skills 1/2/3,
// passiva e armas — peça que estava no elo aninhado dele volta
// livre ao estoque na normalização, sem perda.
const SUMMON_SKILLS = { Teacher: [1], Stinger: [1, 2] };

// Foco do mecha (Ygor 2027-01-02): "cristais" | "glandulas" |
// "mix". Focado NÃO é puro: elo de 4 = 3 do foco + 1 do outro,
// elo de 2 = 2 do foco, básico de 6 = 4 do foco + 2 do outro.
// Mix divide metade/metade. Por isso todo mecha aceita os dois
// tipos — o que muda é quantos slots de cada um cada elo tem.
export const mechAccepts = mech =>
  ["cristais", "glandulas", "mix"].includes(mech?.accepts) ? mech.accepts : "mix";
export const acceptsCrystals = () => true;
export const acceptsGlands = () => true;
// Divisão cristal/glândula de um elo com `total` slots.
export function slotSplit(mech, total) {
  const focus = mechAccepts(mech);
  if (focus === "mix") return { crystals: total / 2, glands: total / 2 };
  const focused = total === 6 ? 4 : total === 4 ? 3 : total;
  return focus === "cristais"
    ? { crystals: focused, glands: total - focused }
    : { crystals: total - focused, glands: focused };
}

// Elos do mecha, nas posições de relógio dele: skill1 11h,
// skill3 2h, skill2 4h (troca pedida em 2027-01-02; skill3 um
// pouco maior), passiva 9h toda dentro
// do verde grande, armas 7h solto. Slots iguais pra todos
// (Ygor): skill 4, passiva 2, exaltada/armas 4, básico 6,
// invocado 2; divisão pelo foco (slotSplit).
export function mechCircles(mech) {
  if (!mech) return [];
  const slots = total => {
    const { crystals, glands } = slotSplit(mech, total);
    return [
      ...Array.from({ length: crystals }, (_, i) => ({ id: `c${i}`, type: "crystal" })),
      ...Array.from({ length: glands }, (_, i) => ({ id: `g${i}`, type: "gland" }))
    ];
  };
  const circles = [{
    id: "basic", kind: "basic", label: "Básico", color: "#22c55e",
    clock: null, size: 1, slots: slots(6)
  }];
  const clock = { 1: 11, 2: 4, 3: 2 };
  for (const n of [1, 2, 3]) {
    const special = mech.specials?.[n];
    if (!special && n > 1 && !mech.specials?.[n - 1]) continue;
    circles.push({
      id: `skill${n}`, kind: "skill", skill: n,
      label: special?.name || `Habilidade ${n}`,
      color: "#3b82f6", clock: clock[n], size: n === 3 ? 1.18 : 1,
      unlockLevel: skillUnlockLevel(n), slots: slots(4)
    });
    if ((SUMMON_SKILLS[mech.id] || []).includes(n)) circles.push({
      id: `skill${n}-summon`, kind: "summon", skill: n, nestedIn: `skill${n}`,
      label: "Invocação", color: "#93c5fd", clock: clock[n], size: 0.55,
      unlockLevel: skillUnlockLevel(n), slots: slots(2)
    });
  }
  circles.push({
    id: "passive", kind: "passive",
    label: mech.passive?.name || "Passiva",
    color: "#a3e635", clock: 9, size: 0.62, insideBasic: true,
    slots: slots(2)
  });
  circles.push({
    id: "weapons", kind: "weapons", label: "Armas",
    color: "#ef4444", clock: 7, size: 0.95, slots: slots(4)
  });
  return circles;
}
export const circleById = (mech, circleId) =>
  mechCircles(mech).find(circle => circle.id === circleId) || null;

// ===== Links entre círculos adjacentes (Ygor 2027-01-02) =====
// Peça colocável ligando dois círculos adjacentes. Adjacência
// assumida pela geometria (anel de relógio 11→2→4→7→9→11, básico
// no meio ligado a skills/passiva, armas solto fora do básico,
// invocação só com a skill mãe) — suposição pra ele corrigir:
// skill1(11h) vizinha da passiva(9h) e da skill3(2h), como no
// exemplo dele de passar slot da skill1 pra passiva.
export const CIRCLE_ADJACENCY = {
  basic: ["skill1", "skill3", "skill2", "passive"],
  skill1: ["basic", "passive", "skill3"],
  skill3: ["basic", "skill1", "skill2"],
  skill2: ["basic", "skill3", "weapons"],
  weapons: ["skill2", "passive"],
  passive: ["basic", "weapons", "skill1"]
};
export const LINK_TYPES = ["alternador", "ativador", "espelho",
  "conversor", "parasita", "eco", "ponte"];
export const LINK_LABEL = {
  alternador: "Link alternador", ativador: "Link ativador",
  espelho: "Link espelho", conversor: "Link conversor",
  parasita: "Link parasita", eco: "Link eco", ponte: "Link ponte"
};
export const LINK_ICON = {
  alternador: "⇄", ativador: "⚡", espelho: "🪞", conversor: "🔀",
  parasita: "🦠", eco: "🔊", ponte: "🌉"
};
// Gatilho do ativador: exemplo dele (entregar 7 carcaças ao mesmo
// tempo → slots dos dois valem pros dois por 1 minuto).
export const ACTIVATOR_CARCASSES = 7;
export const ACTIVATOR_SECONDS = 60;
// Espelho (aprovado 2027-01-02): o círculo espelho copia as peças
// do vizinho valendo pela tabela DELE, com 25% da força (Ygor)
// (fração é suposição reportada). Ex.: amarelo perfeito na skill1
// do Opressor (+15% buff) com espelho na passiva (adjacente) rende
// também amarelo-da-passiva (+50% primeiro tiro multiplicado) × 0,25 = +12,5%.
export const MIRROR_FRACTION = 0.25;
// Ponte (Ygor 2027-01-02): colocada entre não-adjacentes, fica
// parada/latente sem fazer nada. Ela tem 2 slots próprios: o
// jogador põe 2 links IGUAIS ali dentro e aí a ponte ganha a
// função desses links, valendo entre os círculos dela. A ponte
// conta como 1 link no teto; os links dos slots dela não contam
// como conexão direta do círculo. 2 diferentes = continua latente.
export const BRIDGE_SLOTS = 2;
// Regra dele (2027-01-02): "cada círculo só conecta com 2", com
// correção dele em seguida: o círculo básico permite 3. Teto de
// links conectados por círculo, de qualquer tipo.
// Ponte conta 1 no teto (os 2 links dos slots dela não contam),
// então o teto não trava mais a ponte.
export const MAX_LINKS_PER_CIRCLE = 2;
export const maxLinksForCircle = circleId =>
  circleId === "basic" ? 3 : MAX_LINKS_PER_CIRCLE;
const pairKey = (a, b) => [a, b].sort().join("|");

export function adjacentCircleIds(mech, circleId) {
  const circles = mechCircles(mech);
  const ids = new Set(circles.map(c => c.id));
  const circle = circles.find(c => c.id === circleId);
  if (!circle) return [];
  if (circle.nestedIn) return [circle.nestedIn];
  const out = [...(CIRCLE_ADJACENCY[circleId] || [])];
  for (const c of circles) if (c.nestedIn === circleId) out.push(c.id);
  return out.filter(id => ids.has(id));
}
export const circlesAdjacent = (mech, a, b) =>
  a !== b && adjacentCircleIds(mech, a).includes(b);

// Estoque de links: peças com uid em vault.linkItems; colocada,
// a peça fica referenciada em vault.circleLinks[mechId]. Ganha-se
// fabricando na Fabricação (Ygor); dev também gera pra teste.
let linkSeq = 0;
export function grantLink(vault, type, qty = 1) {
  if (!LINK_TYPES.includes(type)) return [];
  vault.linkItems = Array.isArray(vault.linkItems) ? vault.linkItems : [];
  const made = [];
  for (let i = 0; i < Math.max(1, Math.min(99, Math.floor(qty) || 1)); i++) {
    const item = { uid: `link#${Date.now().toString(36)}-${++linkSeq}`, type };
    vault.linkItems.push(item); made.push(item);
  }
  return made;
}
// Fabricação de links (Ygor: "Fabricação"). Custo/tempo são
// SUPOSIÇÃO reportada, na escala dos dois primeiros (peça
// permanente e reutilizável): alternador/conversor 2000 Mat/2h,
// ativador/eco 3000/3h, espelho 2500/3h, parasita 4000/4h (o mais
// dramático) e ponte 1500/2h (1 peça; funcional pede ainda 2
// links iguais nos slots dela). Fila é a mesma da Fabricação.
export const LINK_CRAFT = {
  alternador: { mat: 2000, ms: 2 * 3600000 },
  ativador: { mat: 3000, ms: 3 * 3600000 },
  espelho: { mat: 2500, ms: 3 * 3600000 },
  conversor: { mat: 2000, ms: 2 * 3600000 },
  parasita: { mat: 4000, ms: 4 * 3600000 },
  eco: { mat: 3000, ms: 3 * 3600000 },
  ponte: { mat: 1500, ms: 2 * 3600000 }
};
export function startLinkCraft(vault, type, { now = Date.now(), uid = null } = {}) {
  const recipe = LINK_CRAFT[type];
  if (!recipe) return { ok: false, message: "Tipo de link desconhecido." };
  if ((vault.mat || 0) < recipe.mat)
    return { ok: false, message: `Falta Mat: ${LINK_LABEL[type]} custa ${recipe.mat} Mat.` };
  vault.mat -= recipe.mat;
  vault.craftQueue = Array.isArray(vault.craftQueue) ? vault.craftQueue : [];
  const job = { uid: uid || `fabricacao-link#${now}-${++linkSeq}`,
    kind: "link", targetId: type, paid: { mat: recipe.mat },
    startedAt: now, readyAt: now + recipe.ms };
  vault.craftQueue.push(job);
  return { ok: true, job };
}
export function completeLinkCrafts(vault, now = Date.now()) {
  if (!Array.isArray(vault.craftQueue)) return [];
  const done = [];
  vault.craftQueue = vault.craftQueue.filter(job => {
    if (job?.kind !== "link" || job.readyAt > now) return true;
    done.push(...grantLink(vault, job.targetId, 1));
    return false;
  });
  return done;
}
// Links efetivos: os colocados + o link virtual de ponte ativa
// (2 iguais nos slots). Pra teto/estoque valem os colocados.
export function circleLinksOf(vault, mechId) {
  normalizeCircles(vault);
  return MECHS[mechId] ? validLinks(vault, MECHS[mechId]).effectiveLinks : [];
}
const usedLinkUids = vault => {
  const used = new Set();
  for (const links of Object.values(vault.circleLinks || {}))
    for (const link of links || []) {
      used.add(link.uid);
      for (const slot of link.slots || []) if (slot?.uid) used.add(slot.uid);
    }
  return used;
};
export function freeLinkCount(vault, type) {
  normalizeCircles(vault);
  const used = usedLinkUids(vault);
  return (vault.linkItems || []).filter(i => i.type === type && !used.has(i.uid)).length;
}
// Estado da ponte: latente (0/1 slot, ou 2 diferentes) ou ativa
// com o tipo dos 2 links iguais.
export function bridgeState(link) {
  const slots = Array.isArray(link?.slots) ? link.slots : [];
  const filled = slots.filter(Boolean);
  const active = filled.length === BRIDGE_SLOTS
    && filled[0].type === filled[1].type && filled[0].type !== "ponte";
  return { filled: filled.length, active,
    type: active ? filled[0].type : null, slots };
}
// Links válidos de um mecha, na ordem colocada. Alternador só
// vale se o slot ainda está no doador (efetivo) e o doador mantém
// pelo menos 1 slot; conversor só se os slots guardados ainda têm
// os tipos de origem; inválido sai e a peça volta ao estoque
// livre. Ponte: só entre NÃO-adjacentes, 1 por par, latente até
// ter 2 links iguais nos 2 slots dela — aí vira um link virtual
// daquele tipo entre os círculos da ponte. Teto conta só os
// links colocados (ponte = 1; slots dela não contam).
function validLinks(vault, mech) {
  const items = new Map((vault.linkItems || []).map(i => [i.uid, i]));
  const usedItems = new Set();
  for (const [mechId, links] of Object.entries(vault.circleLinks || {}))
    if (mechId !== mech.id) for (const l of links || []) {
      usedItems.add(l.uid);
      for (const slot of l.slots || []) if (slot?.uid) usedItems.add(slot.uid);
    }
  const effective = mechCircles(mech).map(c => ({ ...c, slots: [...c.slots] }));
  const byId = id => effective.find(c => c.id === id);
  const candidates = [];
  const linkCount = {};
  const bridgePairs = new Set();
  for (const link of vault.circleLinks?.[mech.id] || []) {
    const item = items.get(link?.uid);
    if (!item || item.type !== link.type || usedItems.has(link.uid)) continue;
    if (!byId(link.from) || !byId(link.to) || link.from === link.to) continue;
    if (link.type === "ponte") {
      if (circlesAdjacent(mech, link.from, link.to)) continue;
      if (bridgePairs.has(pairKey(link.from, link.to))) continue;
    }
    // Teto de 2 links por círculo (básico 3): excedente limpa e a
    // peça volta ao estoque livre (os primeiros colocados ficam).
    if ((linkCount[link.from] || 0) >= maxLinksForCircle(link.from)
      || (linkCount[link.to] || 0) >= maxLinksForCircle(link.to)) continue;
    linkCount[link.from] = (linkCount[link.from] || 0) + 1;
    linkCount[link.to] = (linkCount[link.to] || 0) + 1;
    usedItems.add(link.uid);
    if (link.type === "ponte") {
      bridgePairs.add(pairKey(link.from, link.to));
      // Normaliza os 2 slots: entrada inválida/duplicada esvazia
      // e a peça volta livre; ponte antiga sem slots nasce latente.
      const raw = Array.isArray(link.slots) ? link.slots : [];
      link.slots = [0, 1].map(i => {
        const entry = raw[i];
        const inner = entry && items.get(entry.uid);
        if (!inner || inner.type !== entry.type || entry.type === "ponte"
          || usedItems.has(entry.uid)) return null;
        usedItems.add(entry.uid);
        return { uid: entry.uid, type: entry.type };
      });
    }
    candidates.push(link);
  }
  const out = [];
  const effectiveLinks = [];
  const parasitaCircles = new Set();
  // Aplica um link (direto ou virtual da ponte) nos círculos
  // efetivos; devolve false se ele não vale mais.
  const applyLink = link => {
    if (link.type === "alternador") {
      const donor = byId(link.from), recipient = byId(link.to);
      if (link.synergySlot) {
        // Mover o próprio slot de sinergia tudo bem (Ygor): ele
        // continua valendo como sinergia onde pousar, enquanto a
        // sinergia de origem estiver formada. Slot comum movido
        // NÃO conta pra sinergia do destino (ver contagens).
        if (!synergySlotOpenRaw(vault, mech, donor, link.synergySlot))
          return false;
        donor[`${link.synergySlot}MovedAway`] = true;
        recipient.slots.push({ id: `xfer-${link.uid}`,
          type: link.synergySlot === "extra" ? "crystal"
            : link.synergySlot === "glandExtra" ? "gland" : "any",
          transferredFrom: link.from, originalSlotId: link.synergySlot,
          synergySlot: link.synergySlot });
        return true;
      }
      const at = donor.slots.findIndex(slot => slot.id === link.slotId);
      if (at < 0 || donor.slots.length <= 1) return false;
      const [slot] = donor.slots.splice(at, 1);
      recipient.slots.push({ id: `xfer-${link.uid}`, type: slot.type,
        transferredFrom: link.from, originalSlotId: slot.id,
        ...(slot.synergySlot ? { synergySlot: slot.synergySlot } : {}) });
    } else if (link.type === "conversor") {
      const a = byId(link.from).slots.find(slot => slot.id === link.slotId);
      const b = byId(link.to).slots.find(slot => slot.id === link.toSlotId);
      if (!a || !b || a.type !== "crystal" || b.type !== "gland") return false;
      a.type = "gland"; a.convertedBy = link.uid;
      b.type = "crystal"; b.convertedBy = link.uid;
    } else if (link.type === "eco") {
      if (byId(link.from).kind !== "skill" || byId(link.to).kind !== "skill")
        return false;
    } else if (link.type === "parasita") {
      if (parasitaCircles.has(link.from) || parasitaCircles.has(link.to))
        return false;
      parasitaCircles.add(link.from); parasitaCircles.add(link.to);
      byId(link.from).parasitized = true;
      byId(link.to).doubled = true;
    }
    return true;
  };
  for (const link of candidates) {
    if (link.type === "ponte") {
      out.push(link);
      effectiveLinks.push(link);
      const state = bridgeState(link);
      if (state.active) {
        const virtual = { uid: `${link.uid}:inner`, type: state.type,
          from: link.from, to: link.to, viaBridge: link.uid,
          slotId: link.slotId || null, toSlotId: link.toSlotId || null,
          synergySlot: link.synergySlot || null };
        if (applyLink(virtual)) effectiveLinks.push(virtual);
      }
      continue;
    }
    if (!circlesAdjacent(mech, link.from, link.to)) continue;
    if (!applyLink(link)) continue;
    out.push(link);
    effectiveLinks.push(link);
  }
  return { links: out, effectiveLinks, effective };
}
// Quantos links já estão conectados num círculo (teto 2).
export function linksOnCircle(vault, mech, circleId) {
  normalizeCircles(vault);
  return (vault.circleLinks[mech.id] || [])
    .filter(l => l.from === circleId || l.to === circleId).length;
}
// Ponte do par (0 ou 1) e se ela está ativa (2 iguais nos slots).
export function ponteCount(vault, mech, a, b) {
  normalizeCircles(vault);
  return (vault.circleLinks[mech.id] || [])
    .filter(l => l.type === "ponte" && pairKey(l.from, l.to) === pairKey(a, b))
    .length;
}
export function bridgeComplete(vault, mech, a, b) {
  normalizeCircles(vault);
  const bridge = (vault.circleLinks[mech.id] || [])
    .find(l => l.type === "ponte" && pairKey(l.from, l.to) === pairKey(a, b));
  return !!bridge && bridgeState(bridge).active;
}
// Pares de eco em números de habilidade, pro snapshot da expedição.
export function ecoSkillPairs(vault, mech) {
  const byId = Object.fromEntries(mechCircles(mech).map(c => [c.id, c]));
  return circleLinksOf(vault, mech.id)
    .filter(l => l.type === "eco")
    .map(l => [byId[l.from]?.skill, byId[l.to]?.skill])
    .filter(([a, b]) => a && b && a !== b);
}
// ===== Combinação e cristal que conta como 2 (Ygor) =====
// "3 cores que pelo menos 2 fazem uma combinação entre si
// [primárias, secundárias, quentes, frias] liberam 1 cristal;
// se o cristal colocado é um que pode ser feito com os cristais
// naquele círculo, ele conta como 2. Cada cristal que conta
// como 2 libera um slot no círculo básico."
// Leitura aplicada (suposições reportadas):
// - O extra abre com 3+ cristais nos slots base e pelo menos 2
//   da mesma família — mesmo sem 3 do mesmo grupo (ex.:
//   vermelho+laranja+amarelo, 3 quentes, abre). A sinergia de
//   grupo de antes continua valendo igual.
// - No extra de combinação (sem grupo), funciona cristal de uma
//   família compartilhada por 2+ presentes, ou um que dá pra
//   fazer com os presentes. O resto fica inerte.
// - As correções dele não reabrem: 3 secundários extra só
//   secundário (Opaco da junção fica inerte ali) e 3 variantes
//   só variante; na sinergia primária, Ágata segue inerte.
// - Conta como 2 = vale por 2 cópias na escadinha e no efeito.
//   Libera o slot no básico de forma estrutural (mesmo latente
//   ou em elo bloqueado; o efeito dobrado só vale funcionando).
// - Slot liberado no básico não conta pra abrir sinergia nem
//   pra conta-como-2 (sem cascata); vale pelo efeito dele.
// Helpers "raw" leem o estado sem normalizar, pra effectiveCircles
// poder derivar os slots do básico sem recursão.
const rawState = (vault, mechId, circleId) =>
  vault.circles?.[mechId]?.[circleId] || null;
function presentColorsRaw(vault, mech, circle) {
  const state = rawState(vault, mech.id, circle.id);
  if (!state?.slots) return [];
  const seen = new Set(), colors = [];
  for (const slot of circle.slots) {
    // Slot movido por link não conta pra sinergia do destino (Ygor).
    if (slot.type !== "crystal" || slot.bonus || slot.transferredFrom) continue;
    const entry = state.slots[slot.id];
    if (entry?.kind !== "crystal" || seen.has(entry.uid)) continue;
    const crystal = crystalByUid(vault, entry.uid);
    if (!crystal) continue;
    seen.add(entry.uid);
    colors.push(crystal.color);
  }
  return colors;
}
// Tipos de glândula presentes nos slots próprios do elo (slot
// movido por link e slot liberado no básico não contam pra
// sinergia — sem cascata, igual cristal).
function presentGlandTypesRaw(vault, mech, circle) {
  const state = rawState(vault, mech.id, circle.id);
  if (!state?.slots) return [];
  const seen = new Set(), types = [];
  for (const slot of circle.slots) {
    if (slot.type !== "gland" || slot.bonus || slot.transferredFrom) continue;
    const entry = state.slots[slot.id];
    if (entry?.kind !== "gland" || seen.has(entry.uid)) continue;
    const gland = glandByUid(vault, entry.uid);
    if (!gland) continue;
    seen.add(entry.uid);
    types.push(gland.type);
  }
  return types;
}
export const glandTrioRaw = (vault, mech, circle) =>
  glandTrioFromTypes(presentGlandTypesRaw(vault, mech, circle));
export const glandSameTypeRaw = (vault, mech, circle) =>
  glandSameTypeFromTypes(presentGlandTypesRaw(vault, mech, circle));
// Qualquer 3 glândulas nos slots base liberam o extra (Ygor):
// trio da matriz ou 3 iguais com a igual no extra valem 2 e
// liberam 1 slot no básico; 3 diferentes sem conexão (sem trio
// e sem 3 iguais) contam 1 no extra, mas liberam 2 no básico.
export const glandExtraOpenFromTypes = types => (types || []).length >= 3;
export const glandExtraOpenRaw = (vault, mech, circle) =>
  glandExtraOpenFromTypes(presentGlandTypesRaw(vault, mech, circle));
// Glândula do extra vale 2: trio da matriz (qualquer uma) ou
// trio de iguais com a igual no extra. Sem conexão: conta 1,
// mas libera 2 slots de glândula no básico (correção do Ygor).
function glandExtraCountsAsRaw(vault, mech, circle, gland) {
  if (!gland) return 0;
  if (glandTrioRaw(vault, mech, circle)) return 2;
  return glandSameTypeRaw(vault, mech, circle) === gland.type ? 2 : 1;
}
// Sinergia de origem aberta? (pra validar slot de sinergia movido)
function synergySlotOpenRaw(vault, mech, circle, synergySlot) {
  if (synergySlot === "extra")
    return synergyInfoFromColors(presentColorsRaw(vault, mech, circle)).open;
  if (synergySlot === "glandExtra") return glandExtraOpenRaw(vault, mech, circle);
  if (synergySlot === "mixExtra") {
    const state = rawState(vault, mech.id, circle.id);
    let crystals = 0, glands = 0;
    for (const slot of circle.slots) {
      if (slot.bonus || slot.transferredFrom) continue;
      const entry = state?.slots?.[slot.id];
      if (entry?.kind === "crystal") crystals++;
      else if (entry?.kind === "gland") glands++;
    }
    return crystals >= 2 && glands >= 2;
  }
  return false;
}
export function synergyInfoFromColors(colors) {
  const present = (colors || []).filter(color => CRYSTAL_COLORS[color]);
  const groups = {};
  for (const color of present)
    groups[colorGroup(color)] = (groups[colorGroup(color)] || 0) + 1;
  const group = Object.entries(groups)
    .find(([, count]) => count >= 3)?.[0] || null;
  const families = Object.entries(COLOR_FAMILIES)
    .filter(([, members]) =>
      present.filter(color => members.includes(color)).length >= 2)
    .map(([family]) => family);
  // Combinação pede 3 cores presentes (fala dele), com pelo
  // menos 2 combinando entre si numa família.
  const combination = present.length >= 3 && families.length > 0;
  return { group, families, combination,
    open: !!group || combination, makeable: makeableColors(present) };
}
export function extraActiveFromColors(colors, color) {
  const info = synergyInfoFromColors(colors);
  if (!info.open || !CRYSTAL_COLORS[color]) return false;
  if (info.group === "secundaria") return colorGroup(color) === "secundaria";
  if (info.group === "variante") return colorGroup(color) === "variante";
  if (info.group === "primaria")
    return colorGroup(color) === "primaria"
      || colors.some(a => colors.some(b => comboOf(a, b) === color));
  return info.makeable.includes(color)
    || info.families.some(family => COLOR_FAMILIES[family].includes(color));
}
// 0 = inerte no extra, 1 = conta normal, 2 = conta como 2
// (dá pra fazer com os presentes e está dentro da regra).
export function extraCountsAsFromColors(colors, color) {
  if (!extraActiveFromColors(colors, color)) return 0;
  return makeableColors(colors).includes(color) ? 2 : 1;
}
function extraCountsAsRaw(vault, mech, circle) {
  const state = rawState(vault, mech.id, circle.id);
  const entry = state?.extra;
  if (entry?.kind !== "crystal") return 0;
  const crystal = crystalByUid(vault, entry.uid);
  if (!crystal) return 0;
  // Mesma peça não pode estar na base e no extra ao mesmo tempo.
  const baseUids = new Set(Object.values(state.slots || {})
    .map(item => item?.uid));
  if (baseUids.has(entry.uid)) return 0;
  return extraCountsAsFromColors(
    presentColorsRaw(vault, mech, circle), crystal.color);
}
// Elos cujo cristal do extra conta como 2 (cada um libera um
// slot de cristal no básico), inclusive slot de sinergia movido
// por link — ele continua valendo onde pousou (Ygor).
export function countsAsTwoCircles(vault, mech) {
  if (!mech) return [];
  normalizeLinkStock(vault);
  const circles = validLinks(vault, mech).effective;
  const sources = circles
    .filter(circle => extraCountsAsRaw(vault, mech, circle) === 2)
    .map(circle => circle.id);
  for (const circle of circles) {
    const state = rawState(vault, mech.id, circle.id);
    for (const slot of circle.slots) {
      if (slot.synergySlot !== "extra") continue;
      const entry = state?.slots?.[slot.id];
      const crystal = entry?.kind === "crystal"
        ? crystalByUid(vault, entry.uid) : null;
      const origin = circles.find(c => c.id === slot.transferredFrom);
      if (crystal && origin && extraCountsAsFromColors(
        presentColorsRaw(vault, mech, origin), crystal.color) === 2)
        sources.push(circle.id);
    }
  }
  return sources;
}
export const basicBonusSlotCount = (vault, mech) =>
  countsAsTwoCircles(vault, mech).length;
// Slots de glândula liberados no básico, um item por slot:
// vale-2 (trio da matriz ou igual no extra de 3 iguais) libera
// 1; sem conexão (3 diferentes, extra ocupado contando 1)
// libera 2. Sem cascata. Inclui slot de sinergia movido por
// link, que continua valendo onde pousou (Ygor).
export function glandBasicBonusSources(vault, mech) {
  if (!mech) return [];
  normalizeLinkStock(vault);
  const circles = validLinks(vault, mech).effective;
  const sources = [];
  const addFor = (sourceId, origin, gland) => {
    if (!gland) return;
    if (glandExtraCountsAsRaw(vault, mech, origin, gland) === 2)
      sources.push(sourceId);
    else if (!glandTrioRaw(vault, mech, origin)
      && !glandSameTypeRaw(vault, mech, origin)
      && glandExtraOpenRaw(vault, mech, origin))
      sources.push(sourceId, sourceId);
  };
  for (const circle of circles) {
    const state = rawState(vault, mech.id, circle.id);
    if (state?.glandExtra?.kind === "gland")
      addFor(circle.id, circle, glandByUid(vault, state.glandExtra.uid));
    for (const slot of circle.slots) {
      if (slot.synergySlot !== "glandExtra") continue;
      const entry = state?.slots?.[slot.id];
      const origin = circles.find(c => c.id === slot.transferredFrom);
      if (entry?.kind === "gland" && origin)
        addFor(circle.id, origin, glandByUid(vault, entry.uid));
    }
  }
  return sources;
}
export const glandBasicBonusSlotCount = (vault, mech) =>
  glandBasicBonusSources(vault, mech).length;

// Círculos com os slots já transferidos pelos alternadores, mais
// os slots liberados no básico por quem conta como 2 (cristal
// libera slot de cristal; glândula, slot de glândula).
export function effectiveCircles(vault, mech) {
  if (!mech) return [];
  normalizeLinkStock(vault);
  const circles = validLinks(vault, mech).effective;
  const basic = circles.find(circle => circle.id === "basic");
  if (basic) {
    countsAsTwoCircles(vault, mech).forEach((sourceId, i) =>
      basic.slots.push({ id: `bonus${i}`, type: "crystal",
        bonus: true, bonusFrom: sourceId }));
    glandBasicBonusSources(vault, mech).forEach((sourceId, i) =>
      basic.slots.push({ id: `gbonus${i}`, type: "gland",
        bonus: true, bonusFrom: sourceId }));
  }
  return circles;
}
export const effectiveCircleById = (vault, mech, circleId) =>
  effectiveCircles(vault, mech).find(c => c.id === circleId) || null;
function normalizeLinkStock(vault) {
  if (!Array.isArray(vault.linkItems)) vault.linkItems = [];
  const seen = new Set();
  vault.linkItems = vault.linkItems.filter(item =>
    item?.uid && LINK_TYPES.includes(item.type) && !seen.has(item.uid)
    && seen.add(item.uid));
  if (!vault.circleLinks || typeof vault.circleLinks !== "object")
    vault.circleLinks = {};
  for (const [mechId, links] of Object.entries(vault.circleLinks))
    if (!Array.isArray(links)) vault.circleLinks[mechId] = [];
}
export function placeLink(vault, mech,
  { type, from, to, slotId = null, level = 10 } = {}) {
  normalizeCircles(vault);
  const bonusBefore = bonusEntriesOf(vault, mech.id);
  if (!LINK_TYPES.includes(type)) return { ok: false, message: "Tipo de link desconhecido." };
  const fromCircle = effectiveCircleById(vault, mech, from);
  const toCircle = effectiveCircleById(vault, mech, to);
  if (!fromCircle || !toCircle || from === to)
    return { ok: false, message: "Escolha dois círculos diferentes." };
  if (linksOnCircle(vault, mech, from) >= maxLinksForCircle(from)
    || linksOnCircle(vault, mech, to) >= maxLinksForCircle(to))
    return { ok: false,
      message: "Cada círculo só conecta com 2 links (o básico, 3) — remova um antes." };
  if (type === "ponte") {
    if (circlesAdjacent(mech, from, to))
      return { ok: false, message: "Ponte é pra círculos que NÃO são adjacentes." };
    if (ponteCount(vault, mech, from, to) >= 1)
      return { ok: false, message: "Já tem uma ponte entre esses círculos: ponha 2 links iguais nos slots dela." };
  } else if (!circlesAdjacent(mech, from, to)) {
    return { ok: false, message: "Esses círculos não são adjacentes: use uma ponte e ponha 2 links iguais nos slots dela." };
  }
  if (type === "eco" && (fromCircle.kind !== "skill" || toCircle.kind !== "skill"))
    return { ok: false, message: "Eco só liga habilidade com habilidade." };
  if (type === "parasita") {
    // Só entre círculos funcionais (Ygor): skill bloqueada por
    // nível ou armas cinza sem exaltada não entra.
    if (circleLocked(mech, fromCircle, level) || circleLocked(mech, toCircle, level))
      return { ok: false, message: "Parasita só entre círculos funcionais (desbloqueados)." };
    const busy = circleLinksOf(vault, mech.id)
      .some(l => l.type === "parasita"
        && [l.from, l.to].some(id => id === from || id === to));
    if (busy) return { ok: false, message: "Um desses círculos já está num parasita." };
  }
  const used = usedLinkUids(vault);
  const item = (vault.linkItems || []).find(i => i.type === type && !used.has(i.uid));
  if (!item) return { ok: false, message: `Sem ${LINK_LABEL[type].toLowerCase()} no estoque.` };
  let moved = null, toSlotId = null, synergySlot = null;
  const ejected = [];
  if (type === "alternador") {
    const donor = fromCircle;
    if (["extra", "glandExtra", "mixExtra"].includes(slotId)) {
      // Mover o slot de sinergia: continua valendo onde pousar.
      if (donor[`${slotId}MovedAway`]
        || !synergySlotOpenRaw(vault, mech, donor, slotId))
        return { ok: false, message: "Esse slot de sinergia não está aberto aqui." };
      synergySlot = slotId;
      const donorState = circleState(vault, mech.id, from);
      moved = donorState[synergySlot] || null;
      donorState[synergySlot] = null;
      if (moved)
        circleState(vault, mech.id, to).slots[`xfer-${item.uid}`] = moved;
    } else {
      if (donor.slots.length <= 1)
        return { ok: false, message: "Esse elo precisa manter pelo menos 1 slot." };
      const slot = donor.slots.find(s => s.id === slotId && !s.bonus)
        || [...donor.slots].reverse()
          .find(s => !s.bonus && !circleState(vault, mech.id, from).slots[s.id])
        || [...donor.slots].reverse().find(s => !s.bonus);
      slotId = slot.id;
      // O slot vai como está, com a peça se houver (leitura reportada).
      // No destino dá pra interagir, mas ele não conta pra sinergia dali.
      const donorState = circleState(vault, mech.id, from);
      moved = donorState.slots[slotId] || null;
      if (moved) {
        delete donorState.slots[slotId];
        circleState(vault, mech.id, to).slots[`xfer-${item.uid}`] = moved;
      }
    }
  } else if (type === "conversor") {
    // Prefere slot vazio dos dois lados; peça que não combina com
    // o tipo novo sai e volta ao estoque livre, sem perda.
    const pick = (circle, circleId, want) =>
      circle.slots.find(s => s.id === slotId && s.type === want && !s.bonus)
      || [...circle.slots].reverse().find(s => s.type === want && !s.bonus
        && !circleState(vault, mech.id, circleId).slots[s.id])
      || [...circle.slots].reverse().find(s => s.type === want && !s.bonus);
    const a = pick(fromCircle, from, "crystal");
    const b = [...toCircle.slots].reverse().find(s => s.type === "gland"
        && !circleState(vault, mech.id, to).slots[s.id])
      || [...toCircle.slots].reverse().find(s => s.type === "gland");
    if (!a || !b)
      return { ok: false, message: "Conversor precisa de slot de cristal de um lado e de glândula do outro." };
    slotId = a.id; toSlotId = b.id;
    for (const [circleId, id] of [[from, slotId], [to, toSlotId]]) {
      const state = circleState(vault, mech.id, circleId);
      if (state.slots[id]) { ejected.push(state.slots[id]); delete state.slots[id]; }
    }
  }
  const link = { uid: item.uid, type, from, to,
    ...(type === "alternador" ? { slotId, ...(synergySlot ? { synergySlot } : {}) } : {}),
    ...(type === "conversor" ? { slotId, toSlotId } : {}),
    ...(type === "ponte" ? { slots: [null, null] } : {}) };
  (vault.circleLinks[mech.id] ||= []).push(link);
  // Transferir/converter pode desfazer sinergia: extras fecham.
  const closed = [];
  for (const id of [from, to]) {
    const circle = effectiveCircleById(vault, mech, id);
    const c1 = closeExtraIfNoSynergy(vault, mech, circle);
    const c2 = closeMixExtraIfNoSynergy(vault, mech, circle);
    const c3 = closeGlandExtraIfNoTrio(vault, mech, circle);
    if (c1) closed.push(c1); if (c2) closed.push(c2); if (c3) closed.push(c3);
  }
  return { ok: true, link, moved, ejected, extraClosed: closed,
    basicBonusSlots: basicBonusSlotCount(vault, mech),
    glandBasicBonusSlots: glandBasicBonusSlotCount(vault, mech),
    bonusClosed: settleBonusSlots(vault, mech, bonusBefore),
    ponte: type === "ponte" ? bridgeState(link) : null };
}
export function removeLink(vault, mech, uid) {
  normalizeCircles(vault);
  const bonusBefore = bonusEntriesOf(vault, mech.id);
  const links = vault.circleLinks[mech.id] || [];
  // Link dentro dos slots de uma ponte: sai do slot, ponte fica.
  for (const bridge of links) if (bridge.type === "ponte") {
    const slotIndex = (bridge.slots || []).findIndex(slot => slot?.uid === uid);
    if (slotIndex >= 0) return removeLinkFromBridge(vault, mech, bridge.uid, slotIndex);
  }
  const at = links.findIndex(l => l.uid === uid);
  if (at < 0) return { ok: false };
  // Lê a peça do slot transferido ANTES de tirar o link: depois
  // dele sair, a normalização limparia o slot xfer como inválido.
  const rawRecipient = vault.circles?.[mech.id]?.[links[at].to];
  const bridgeActive = links[at].type === "ponte"
    ? bridgeState(links[at]) : null;
  const rawMoved = links[at].type === "alternador"
    ? rawRecipient?.slots?.[`xfer-${uid}`] || null
    : bridgeActive?.type === "alternador"
      ? rawRecipient?.slots?.[`xfer-${uid}:inner`] || null : null;
  const rawConverted = links[at].type === "conversor"
    || bridgeActive?.type === "conversor"
    ? [[links[at].from, links[at].slotId], [links[at].to, links[at].toSlotId]]
      .map(([circleId, slotId]) =>
        vault.circles?.[mech.id]?.[circleId]?.slots?.[slotId] || null)
      .filter(Boolean)
    : [];
  const linksBefore = links.length;
  const [link] = links.splice(at, 1);
  let movedBack = null;
  // Tipos voltam ao original: peça que estava no slot convertido
  // não combina mais e volta ao estoque livre, sem perda.
  const ejected = rawConverted;
  if (link.type === "conversor" || bridgeActive?.type === "conversor")
    for (const [circleId, slotId] of [[link.from, link.slotId], [link.to, link.toSlotId]])
      if (slotId) delete circleState(vault, mech.id, circleId).slots[slotId];
  if (link.type === "alternador" || bridgeActive?.type === "alternador") {
    const recipientState = circleState(vault, mech.id, link.to);
    movedBack = rawMoved;
    delete recipientState.slots[`xfer-${uid}`];
    delete recipientState.slots[`xfer-${uid}:inner`];
    if (movedBack) {
      const donorState = circleState(vault, mech.id, link.from);
      // Slot original voltou a existir; se ocupado (save estranho),
      // a peça fica livre no estoque, sem perda.
      if (link.synergySlot) {
        if (!donorState[link.synergySlot]) donorState[link.synergySlot] = movedBack;
      } else if (!donorState.slots[link.slotId]) donorState.slots[link.slotId] = movedBack;
    }
  }
  const closed = [];
  for (const id of [link.from, link.to]) {
    const circle = effectiveCircleById(vault, mech, id);
    if (!circle) continue;
    const c1 = closeExtraIfNoSynergy(vault, mech, circle);
    const c2 = closeMixExtraIfNoSynergy(vault, mech, circle);
    const c3 = closeGlandExtraIfNoTrio(vault, mech, circle);
    if (c1) closed.push(c1); if (c2) closed.push(c2); if (c3) closed.push(c3);
  }
  normalizeCircles(vault);
  const linksCleaned = Math.max(0,
    linksBefore - 1 - (vault.circleLinks[mech.id] || []).length);
  // Remover a ponte devolve ela E os links dos slots ao estoque.
  const returnedUids = [link.uid,
    ...(link.type === "ponte"
      ? (link.slots || []).filter(Boolean).map(slot => slot.uid) : [])];
  return { ok: true, link, movedBack, ejected, extraClosed: closed,
    basicBonusSlots: basicBonusSlotCount(vault, mech),
    glandBasicBonusSlots: glandBasicBonusSlotCount(vault, mech),
    bonusClosed: settleBonusSlots(vault, mech, bonusBefore),
    linksCleaned, returnedUids };
}

// Põe um link num slot da ponte. Com 2 IGUAIS a ponte ativa e a
// função é a deles entre os círculos da ponte; 1 só ou 2
// diferentes = latente, sem fazer nada. Ponte dentro de ponte
// não entra. Os slots da ponte não contam no teto dos círculos.
export function placeLinkInBridge(vault, mech, bridgeUid, type,
  { level = 10, slotId = null } = {}) {
  normalizeCircles(vault);
  const bonusBefore = bonusEntriesOf(vault, mech.id);
  const bridge = (vault.circleLinks[mech.id] || [])
    .find(l => l.uid === bridgeUid && l.type === "ponte");
  if (!bridge) return { ok: false, message: "Ponte não encontrada." };
  if (!LINK_TYPES.includes(type) || type === "ponte")
    return { ok: false, message: "Nos slots da ponte entram links comuns, não outra ponte." };
  const slotIndex = bridge.slots.findIndex(slot => !slot);
  if (slotIndex < 0)
    return { ok: false, message: "Os 2 slots da ponte já estão cheios." };
  const fromCircle = effectiveCircleById(vault, mech, bridge.from);
  const toCircle = effectiveCircleById(vault, mech, bridge.to);
  if (type === "eco" && (fromCircle.kind !== "skill" || toCircle.kind !== "skill"))
    return { ok: false, message: "Eco só liga habilidade com habilidade." };
  if (type === "parasita") {
    if (circleLocked(mech, fromCircle, level) || circleLocked(mech, toCircle, level))
      return { ok: false, message: "Parasita só entre círculos funcionais (desbloqueados)." };
    const busy = circleLinksOf(vault, mech.id)
      .some(l => l.type === "parasita"
        && [l.from, l.to].some(id => id === bridge.from || id === bridge.to));
    if (busy) return { ok: false, message: "Um desses círculos já está num parasita." };
  }
  const used = usedLinkUids(vault);
  const item = (vault.linkItems || []).find(i => i.type === type && !used.has(i.uid));
  if (!item) return { ok: false, message: `Sem ${LINK_LABEL[type].toLowerCase()} no estoque.` };
  bridge.slots[slotIndex] = { uid: item.uid, type };
  const state = bridgeState(bridge);
  const ejected = [];
  let moved = null;
  if (state.active && type === "alternador"
    && ["extra", "glandExtra", "mixExtra"].includes(slotId)) {
    const donor = fromCircle;
    if (donor[`${slotId}MovedAway`]
      || !synergySlotOpenRaw(vault, mech, donor, slotId)) {
      bridge.slots[slotIndex] = null;
      return { ok: false, message: "Esse slot de sinergia não está aberto aqui." };
    }
    bridge.slotId = slotId; bridge.synergySlot = slotId;
    const donorState = circleState(vault, mech.id, bridge.from);
    moved = donorState[slotId] || null;
    donorState[slotId] = null;
    if (moved) circleState(vault, mech.id, bridge.to)
      .slots[`xfer-${bridge.uid}:inner`] = moved;
  } else if (state.active && type === "alternador") {
    const donor = fromCircle;
    if (donor.slots.length <= 1) {
      bridge.slots[slotIndex] = null;
      return { ok: false, message: "Esse elo precisa manter pelo menos 1 slot." };
    }
    const slot = [...donor.slots].reverse()
        .find(s => !s.bonus && !circleState(vault, mech.id, bridge.from).slots[s.id])
      || [...donor.slots].reverse().find(s => !s.bonus);
    bridge.slotId = slot.id;
    const donorState = circleState(vault, mech.id, bridge.from);
    moved = donorState.slots[slot.id] || null;
    if (moved) {
      delete donorState.slots[slot.id];
      circleState(vault, mech.id, bridge.to)
        .slots[`xfer-${bridge.uid}:inner`] = moved;
    }
  } else if (state.active && type === "conversor") {
    const a = [...fromCircle.slots].reverse().find(s => s.type === "crystal" && !s.bonus
        && !circleState(vault, mech.id, bridge.from).slots[s.id])
      || [...fromCircle.slots].reverse().find(s => s.type === "crystal" && !s.bonus);
    const b = [...toCircle.slots].reverse().find(s => s.type === "gland"
        && !circleState(vault, mech.id, bridge.to).slots[s.id])
      || [...toCircle.slots].reverse().find(s => s.type === "gland");
    if (!a || !b) {
      bridge.slots[slotIndex] = null;
      return { ok: false, message: "Conversor precisa de slot de cristal de um lado e de glândula do outro." };
    }
    bridge.slotId = a.id; bridge.toSlotId = b.id;
    for (const [circleId, id] of [[bridge.from, a.id], [bridge.to, b.id]]) {
      const circleSt = circleState(vault, mech.id, circleId);
      if (circleSt.slots[id]) { ejected.push(circleSt.slots[id]); delete circleSt.slots[id]; }
    }
  }
  const closed = [];
  if (state.active) for (const id of [bridge.from, bridge.to]) {
    const circle = effectiveCircleById(vault, mech, id);
    const c1 = closeExtraIfNoSynergy(vault, mech, circle);
    const c2 = closeMixExtraIfNoSynergy(vault, mech, circle);
    const c3 = closeGlandExtraIfNoTrio(vault, mech, circle);
    if (c1) closed.push(c1); if (c2) closed.push(c2); if (c3) closed.push(c3);
  }
  return { ok: true, bridge, slotIndex, item, moved, ejected,
    extraClosed: closed, basicBonusSlots: basicBonusSlotCount(vault, mech),
    glandBasicBonusSlots: glandBasicBonusSlotCount(vault, mech),
    bonusClosed: settleBonusSlots(vault, mech, bonusBefore),
    ponte: bridgeState(bridge) };
}
// Tira o link de um slot da ponte: ele volta ao estoque e a
// ponte volta a ficar latente (desfaz alternador/conversor).
export function removeLinkFromBridge(vault, mech, bridgeUid, slotIndex) {
  normalizeCircles(vault);
  const bonusBefore = bonusEntriesOf(vault, mech.id);
  const bridge = (vault.circleLinks[mech.id] || [])
    .find(l => l.uid === bridgeUid && l.type === "ponte");
  const entry = bridge?.slots?.[slotIndex];
  if (!bridge || !entry) return { ok: false };
  const wasActive = bridgeState(bridge);
  const rawMoved = wasActive.type === "alternador"
    ? vault.circles?.[mech.id]?.[bridge.to]?.slots?.[`xfer-${bridge.uid}:inner`] || null
    : null;
  const ejected = wasActive.type === "conversor"
    ? [[bridge.from, bridge.slotId], [bridge.to, bridge.toSlotId]]
      .map(([circleId, id]) =>
        vault.circles?.[mech.id]?.[circleId]?.slots?.[id] || null)
      .filter(Boolean)
    : [];
  bridge.slots[slotIndex] = null;
  let movedBack = null;
  if (wasActive.type === "conversor")
    for (const [circleId, id] of [[bridge.from, bridge.slotId], [bridge.to, bridge.toSlotId]])
      if (id) delete circleState(vault, mech.id, circleId).slots[id];
  if (wasActive.type === "alternador") {
    delete circleState(vault, mech.id, bridge.to)
      .slots[`xfer-${bridge.uid}:inner`];
    movedBack = rawMoved;
    if (movedBack && bridge.synergySlot) {
      const donorState = circleState(vault, mech.id, bridge.from);
      if (!donorState[bridge.synergySlot]) donorState[bridge.synergySlot] = movedBack;
    } else if (movedBack && bridge.slotId
      && !circleState(vault, mech.id, bridge.from).slots[bridge.slotId])
      circleState(vault, mech.id, bridge.from).slots[bridge.slotId] = movedBack;
  }
  delete bridge.slotId; delete bridge.toSlotId; delete bridge.synergySlot;
  const closed = [];
  for (const id of [bridge.from, bridge.to]) {
    const circle = effectiveCircleById(vault, mech, id);
    if (!circle) continue;
    const c1 = closeExtraIfNoSynergy(vault, mech, circle);
    const c2 = closeMixExtraIfNoSynergy(vault, mech, circle);
    const c3 = closeGlandExtraIfNoTrio(vault, mech, circle);
    if (c1) closed.push(c1); if (c2) closed.push(c2); if (c3) closed.push(c3);
  }
  normalizeCircles(vault);
  return { ok: true, bridge, removed: entry, movedBack, ejected,
    extraClosed: closed, basicBonusSlots: basicBonusSlotCount(vault, mech),
    glandBasicBonusSlots: glandBasicBonusSlotCount(vault, mech),
    bonusClosed: settleBonusSlots(vault, mech, bonusBefore),
    returnedUids: [entry.uid], ponte: bridgeState(bridge) };
}

export function circleEffectTable(mech, circle) {
  return SPECIFIC[`${mech?.id}:${circle.id}`] || GENERIC[circle.kind] || {};
}
// Armas cinza sem exaltada: mecha com config X ainda não liberada
// (nível 10) tem o elo de armas apagado e sem valer. Mecha sem X
// usa o elo pras armas normais (suposição reportada).
export function weaponsCircleLocked(mech, level) {
  const hasX = (mech?.configs || []).some(config => config.letter === "X");
  return hasX && level < 10;
}
export function circleLocked(mech, circle, level) {
  if (circle.kind === "weapons") return weaponsCircleLocked(mech, level);
  return circle.unlockLevel != null && level < circle.unlockLevel;
}

// ===== Estado no cofre =====
// vault.circles[mechId][circleId] = { slots: { c0: {kind, uid} },
// extra: {kind:"crystal", uid} | null }
// A peça continua no estoque (crystalItems/glandItems); o slot só
// guarda o uid, igual cristal equipado antigo.
export function normalizeCircles(vault) {
  if (!vault.circles || typeof vault.circles !== "object") vault.circles = {};
  normalizeLinkStock(vault);
  // Links inválidos saem antes de validar slots (peça volta livre).
  for (const mechId of Object.keys(vault.circleLinks))
    vault.circleLinks[mechId] = MECHS[mechId]
      ? validLinks(vault, MECHS[mechId]).links : [];
  const seen = new Set();
  // Peça equipada sempre vive no estoque; entrada apontando pra
  // uid que não existe mais é fantasma e limpa (slot libera).
  const inStock = {
    crystal: new Set((vault.crystalItems || []).map(c => c?.uid)),
    gland: new Set((vault.glandItems || []).map(g => g?.uid))
  };
  const ghost = entry => Array.isArray(entry?.kind === "crystal"
    ? vault.crystalItems : vault.glandItems)
    && !inStock[entry?.kind]?.has(entry?.uid);
  for (const [mechId, byCircle] of Object.entries(vault.circles)) {
    if (!byCircle || typeof byCircle !== "object") { vault.circles[mechId] = {}; continue; }
    const defs = MECHS[mechId] ? effectiveCircles(vault, MECHS[mechId]) : null;
    for (const [circleId, state] of Object.entries(byCircle)) {
      if (!state || typeof state !== "object") { byCircle[circleId] = { slots: {}, extra: null, mixExtra: null, glandExtra: null }; continue; }
      if (!state.slots || typeof state.slots !== "object") state.slots = {};
      if (!("extra" in state)) state.extra = null;
      if (!("mixExtra" in state)) state.mixExtra = null;
      if (!("glandExtra" in state)) state.glandExtra = null;
      const def = defs?.find(circle => circle.id === circleId);
      // Slot que não existe mais na divisão atual (ou tipo trocado,
      // ou peça duplicada): a entrada sai e a peça, que sempre
      // ficou no estoque, volta a ficar livre — sem perda.
      for (const [slotId, entry] of Object.entries(state.slots)) {
        const slot = def?.slots.find(item => item.id === slotId);
        if (!entry?.uid || !["crystal", "gland"].includes(entry.kind)
          || ghost(entry)
          || (defs && (!slot || (slot.type !== "any" && slot.type !== entry.kind))) || seen.has(entry.uid))
          delete state.slots[slotId];
        else seen.add(entry.uid);
      }
      const counts = { crystal: 0, gland: 0, groups: {}, colors: [], glandTypes: [] };
      for (const slot of def?.slots || []) {
        // Slot liberado no básico não abre sinergia (sem cascata)
        // e slot movido por link não conta pra sinergia do destino.
        if (slot.bonus || slot.transferredFrom) continue;
        const entry = state.slots[slot.id];
        if (!entry) continue;
        counts[entry.kind]++;
        if (entry.kind === "crystal") {
          const color = crystalByUid(vault, entry.uid)?.color;
          const group = colorGroup(color);
          if (group) counts.groups[group] = (counts.groups[group] || 0) + 1;
          if (color) counts.colors.push(color);
        } else if (entry.kind === "gland") {
          const type = glandByUid(vault, entry.uid)?.type;
          if (type) counts.glandTypes.push(type);
        }
      }
      // Extra só fica com sinergia aberta (3 do mesmo grupo ou
      // combinação de famílias); extra mix só fica com 2 cristais
      // + 2 glândulas. Fora disso fecha e a peça, que sempre ficou
      // no estoque, volta a ficar livre. Slot liberado no básico
      // que não existe mais na derivação também limpa assim.
      if (!state.extra?.uid || state.extra.kind !== "crystal" || ghost(state.extra)
        || seen.has(state.extra.uid)
        || (defs && !synergyInfoFromColors(counts.colors).open))
        state.extra = null;
      else seen.add(state.extra.uid);
      if (!state.mixExtra?.uid || !["crystal", "gland"].includes(state.mixExtra.kind)
        || ghost(state.mixExtra) || seen.has(state.mixExtra.uid)
        || (defs && !(counts.crystal >= 2 && counts.gland >= 2)))
        state.mixExtra = null;
      else seen.add(state.mixExtra.uid);
      // Extra de glândula fica com qualquer 3 glândulas na base:
      // trio/iguais valem 2 (1 slot no básico); diferentes sem
      // conexão contam 1 e liberam 2 slots no básico.
      if (!state.glandExtra?.uid || state.glandExtra.kind !== "gland"
        || ghost(state.glandExtra) || seen.has(state.glandExtra.uid)
        || (defs && !glandExtraOpenFromTypes(counts.glandTypes)))
        state.glandExtra = null;
      else seen.add(state.glandExtra.uid);
    }
  }
  return vault.circles;
}
export const circleState = (vault, mechId, circleId) => {
  normalizeCircles(vault);
  const byMech = vault.circles[mechId] ||= {};
  const state = byMech[circleId] ||= { slots: {}, extra: null, mixExtra: null, glandExtra: null };
  if (!state.slots) state.slots = {};
  if (!("extra" in state)) state.extra = null;
  if (!("mixExtra" in state)) state.mixExtra = null;
  if (!("glandExtra" in state)) state.glandExtra = null;
  return state;
};
export const crystalByUid = (vault, uid) =>
  (vault.crystalItems || []).find(item => item?.uid === uid) || null;
export const glandByUid = (vault, uid) =>
  (vault.glandItems || []).find(item => item?.uid === uid) || null;

// Onde cada peça está equipada nos círculos (pra não equipar 2x).
export function circleEquippedUids(vault) {
  normalizeCircles(vault);
  const used = new Set();
  for (const byCircle of Object.values(vault.circles))
    for (const state of Object.values(byCircle)) {
      for (const entry of Object.values(state.slots || {})) used.add(entry.uid);
      if (state.extra?.uid) used.add(state.extra.uid);
      if (state.mixExtra?.uid) used.add(state.mixExtra.uid);
      if (state.glandExtra?.uid) used.add(state.glandExtra.uid);
    }
  return used;
}
// Glândulas equipadas num mecha (capacidade/máx. 2 do mesmo tipo
// continuam valendo, contando círculos + aplicação antiga).
export function circleGlandsOf(vault, mechId) {
  normalizeCircles(vault);
  const out = [];
  for (const state of Object.values(vault.circles[mechId] || {}))
    for (const entry of [...Object.values(state.slots || {}), state.mixExtra, state.glandExtra])
      if (entry?.kind === "gland") {
        const gland = glandByUid(vault, entry.uid);
        if (gland) out.push(gland);
      }
  return out;
}

// Sinergia: 3 cristais do mesmo grupo nos slots base do elo
// abrem o slot extra. Retorna o grupo ou null.
export function synergyGroup(vault, mech, circle) {
  return synergyInfo(vault, mech, circle).group;
}
// Sinergia completa do elo: grupo (3 iguais de grupo), famílias
// combinando (2+ na mesma família entre 3+ cores) e o que dá
// pra fazer com os presentes. `open` = slot extra aberto.
export function synergyInfo(vault, mech, circle) {
  circle = effectiveCircleById(vault, mech, circle.id) || circle;
  circleState(vault, mech.id, circle.id); // normaliza o estado
  return synergyInfoFromColors(presentColorsRaw(vault, mech, circle));
}
export const combinationSynergy = (vault, mech, circle) =>
  synergyInfo(vault, mech, circle).combination;
// Trio da matriz de glândulas formado neste elo (ou null).
export function glandSynergy(vault, mech, circle) {
  circle = effectiveCircleById(vault, mech, circle.id) || circle;
  circleState(vault, mech.id, circle.id); // normaliza o estado
  return glandTrioRaw(vault, mech, circle);
}
// Tipo do trio de 3 iguais neste elo (ou null).
export function glandSameTypeSynergy(vault, mech, circle) {
  circle = effectiveCircleById(vault, mech, circle.id) || circle;
  circleState(vault, mech.id, circle.id);
  return glandSameTypeRaw(vault, mech, circle);
}
export function glandSynergyOpen(vault, mech, circle) {
  circle = effectiveCircleById(vault, mech, circle.id) || circle;
  circleState(vault, mech.id, circle.id);
  return glandExtraOpenRaw(vault, mech, circle);
}
// 3 diferentes sem conexão: extra conta 1, libera 2 no básico.
export const glandUnconnectedSynergy = (vault, mech, circle) =>
  glandSynergyOpen(vault, mech, circle)
  && !glandSynergy(vault, mech, circle)
  && !glandSameTypeSynergy(vault, mech, circle);
// Sinergia especial do mix (Ygor): 2 cristais + 2 glândulas nos
// slots base liberam slot extra que aceita cristal OU glândula.
// Vale onde couber 2+2 (mix skill/exaltada/básico; focado também
// monta no básico 4/2 — sem restrição inventada, reportado).
export function mixSynergy(vault, mech, circle) {
  circle = effectiveCircleById(vault, mech, circle.id) || circle;
  const state = circleState(vault, mech.id, circle.id);
  let crystals = 0, glands = 0;
  for (const slot of circle.slots) {
    if (slot.bonus || slot.transferredFrom) continue; // liberado/movido não abre sinergia mix
    const entry = state.slots[slot.id];
    if (entry?.kind === "crystal") crystals++;
    else if (entry?.kind === "gland") glands++;
  }
  return crystals >= 2 && glands >= 2;
}
// No extra entra qualquer cristal; tem função se estiver na
// regra, senão fica inerte (Ygor). Sinergia de secundárias só
// libera secundário no extra: primária que compõe uma presente
// fica inerte (correção dele, verde+verde+laranja). E 3
// variantes, mesma coisa: extra só pra variante. Combinação
// pra cima segue valendo na sinergia primária: vermelho+azul
// presentes liberam roxo no extra dela. Sem grupo, vale a
// combinação de famílias: funciona cristal de família
// compartilhada ou que dá pra fazer com os presentes — e esse
// último conta como 2, liberando slot no básico.
export function extraCrystalActive(vault, mech, circle, crystal) {
  return extraCountsAs(vault, mech, circle, crystal) > 0;
}
export function extraCountsAs(vault, mech, circle, crystal) {
  if (!crystal) return 0;
  circle = effectiveCircleById(vault, mech, circle.id) || circle;
  circleState(vault, mech.id, circle.id); // normaliza o estado
  return extraCountsAsFromColors(
    presentColorsRaw(vault, mech, circle), crystal.color);
}

// Estado de um slot preenchido: ativo / latente / inerte /
// bloqueado (elo cinza: habilidade não liberada ou armas sem exaltada).
export function slotStatus(vault, mech, circle, slotId, level) {
  circle = effectiveCircleById(vault, mech, circle.id) || circle;
  const state = circleState(vault, mech.id, circle.id);
  const isExtra = slotId === "extra";
  const isMixExtra = slotId === "mixExtra";
  const isGlandExtra = slotId === "glandExtra";
  const slotDef = circle.slots.find(slot => slot.id === slotId);
  const entry = isExtra ? state.extra : isMixExtra ? state.mixExtra
    : isGlandExtra ? state.glandExtra : state.slots[slotId];
  if (!entry) return { status: "empty" };
  const slotType = isExtra ? "crystal" : isMixExtra ? "any"
    : isGlandExtra ? "gland" : slotDef?.type;
  if (circleLocked(mech, circle, level))
    return { status: "blocked", entry,
      reason: circle.kind === "weapons" ? "sem arma exaltada ainda"
        : `libera no nível ${circle.unlockLevel}` };
  if (entry.kind === "gland") {
    const gland = glandByUid(vault, entry.uid);
    if (!gland) return { status: "empty" };
    // Glândula no slot de sinergia do trio vale 2 (inclusive
    // slot de sinergia movido por link, onde ele pousar).
    let countsAs = 1, unconnected = false;
    const origin = isGlandExtra ? circle
      : slotDef?.synergySlot === "glandExtra"
        ? effectiveCircleById(vault, mech, slotDef.transferredFrom) : null;
    if (origin) {
      countsAs = glandExtraCountsAsRaw(vault, mech, origin, gland);
      unconnected = countsAs === 1
        && !glandTrioRaw(vault, mech, origin)
        && !glandSameTypeRaw(vault, mech, origin)
        && glandExtraOpenRaw(vault, mech, origin);
    }
    const base = GLAND_SLOT_EFFECT[gland.type] || null;
    return { status: "active", entry, gland, countsAs,
      effect: base && countsAs === 2
        ? { ...base, label: `${base.label} • vale 2 (libera slot de glândula no básico)` }
        : base && unconnected
          ? { ...base, label: `${base.label} • conta 1 (libera 2 slots de glândula no básico)` }
          : base };
  }
  const crystal = crystalByUid(vault, entry.uid);
  if (!crystal) return { status: "empty" };
  const baseEffect = circleEffectTable(mech, circle)[crystal.color] || null;
  if (!baseEffect) return { status: "inert", entry, crystal, countsAs: 0,
    reason: "essa cor não faz nada neste elo" };
  // Cristal do extra que dá pra fazer com os presentes conta
  // como 2 (escadinha/efeito por 2 cópias) e libera um slot de
  // cristal no básico.
  let countsAs = isExtra ? extraCountsAs(vault, mech, circle, crystal) : 1;
  if (slotDef?.synergySlot === "extra") {
    const origin = effectiveCircleById(vault, mech, slotDef.transferredFrom);
    countsAs = origin ? extraCountsAsFromColors(
      presentColorsRaw(vault, mech, origin), crystal.color) : 0;
  }
  const effect = countsAs === 2
    ? { ...baseEffect,
        label: `${baseEffect.label} • conta como 2 (libera slot no básico)` }
    : baseEffect;
  if ((isExtra || slotDef?.synergySlot === "extra") && countsAs === 0)
    return { status: "inert", entry, crystal, effect: baseEffect, countsAs,
      reason: "fora da regra da sinergia" };
  if (colorGroup(crystal.color) === "secundaria" && level < LATENT_LEVEL)
    return { status: "latent", entry, crystal, effect, countsAs,
      reason: `latente: funciona no nível ${LATENT_LEVEL}`
        + (countsAs === 2 ? " • conta como 2 (libera slot no básico)" : "") };
  return { status: "active", entry, crystal, effect, countsAs };
}

// Slots liberados no básico antes/depois de uma mudança: slot
// que some desalojando cristal devolve a peça ao estoque livre
// (a entrada limpa na normalização; a peça sempre ficou lá).
const bonusEntriesOf = (vault, mechId) =>
  Object.entries(rawState(vault, mechId, "basic")?.slots || {})
    .filter(([slotId]) => /^(?:g?bonus)\d+$/.test(slotId))
    .map(([, entry]) => entry);
function settleBonusSlots(vault, mech, before) {
  normalizeCircles(vault);
  normalizeCircles(vault); // 2ª passada: extra limpo fecha o liberado
  const equipped = circleEquippedUids(vault);
  return before.filter(entry => entry?.uid && !equipped.has(entry.uid));
}

// Equipar/desequipar. Não consome a peça: ela fica no estoque,
// marcada como equipada (usedCrystalUids enxerga os círculos).
export function equipInCircle(vault, mech, circleId, slotId, kind, uid,
  { glandCapacity = Infinity, glandMaxSameType = 2 } = {}) {
  const circle = effectiveCircleById(vault, mech, circleId);
  if (!circle) return { ok: false, message: "Elo não encontrado." };
  const isExtra = slotId === "extra";
  const isMixExtra = slotId === "mixExtra";
  const isGlandExtra = slotId === "glandExtra";
  const slot = isExtra ? { id: "extra", type: "crystal" }
    : isMixExtra ? { id: "mixExtra", type: "any" }
    : isGlandExtra ? { id: "glandExtra", type: "gland" }
    : circle.slots.find(item => item.id === slotId);
  if (!slot) return { ok: false, message: "Slot não encontrado." };
  if (slot.type !== "any" && slot.type !== kind)
    return { ok: false, message: kind === "crystal"
      ? "Slot redondo é de glândula." : "Slot losango é de cristal." };
  const item = kind === "crystal" ? crystalByUid(vault, uid) : glandByUid(vault, uid);
  if (!item) return { ok: false, message: "Peça não encontrada no estoque." };
  if (isExtra && !synergyInfo(vault, mech, circle).open)
    return { ok: false, message: "O slot extra só abre com sinergia (3 do mesmo grupo ou 3 cores com 2 combinando)." };
  const bonusBefore = bonusEntriesOf(vault, mech.id);
  if (isMixExtra && !mixSynergy(vault, mech, circle))
    return { ok: false, message: "O slot extra mix só abre com 2 cristais + 2 glândulas." };
  if (isGlandExtra && !glandSynergyOpen(vault, mech, circle))
    return { ok: false, message: "O slot de sinergia de glândula só abre com 3 glândulas no elo." };
  const rawExtra = vault.circles?.[mech.id]?.[circleId]?.extra || null;
  const rawMixExtra = vault.circles?.[mech.id]?.[circleId]?.mixExtra || null;
  const rawGlandExtra = vault.circles?.[mech.id]?.[circleId]?.glandExtra || null;
  const state = circleState(vault, mech.id, circleId);
  const current = isExtra ? state.extra : isMixExtra ? state.mixExtra
    : isGlandExtra ? state.glandExtra : state.slots[slotId];
  // Mesma peça em outro lugar: sai de lá e vem pra cá (mover).
  for (const [otherCircleId, other] of Object.entries(vault.circles[mech.id] || {})) {
    for (const [otherSlotId, entry] of Object.entries(other.slots || {}))
      if (entry.uid === uid && !(otherCircleId === circleId && otherSlotId === slotId))
        delete other.slots[otherSlotId];
    if (other.extra?.uid === uid && !(otherCircleId === circleId && isExtra))
      other.extra = null;
    if (other.mixExtra?.uid === uid && !(otherCircleId === circleId && isMixExtra))
      other.mixExtra = null;
    if (other.glandExtra?.uid === uid && !(otherCircleId === circleId && isGlandExtra))
      other.glandExtra = null;
  }
  // Também não pode estar equipada em outro mecha.
  for (const [otherMechId, byCircle] of Object.entries(vault.circles)) {
    if (otherMechId === mech.id) continue;
    for (const other of Object.values(byCircle)) {
      for (const [otherSlotId, entry] of Object.entries(other.slots || {}))
        if (entry.uid === uid) delete other.slots[otherSlotId];
      if (other.extra?.uid === uid) other.extra = null;
      if (other.mixExtra?.uid === uid) other.mixExtra = null;
      if (other.glandExtra?.uid === uid) other.glandExtra = null;
    }
  }
  if (kind === "gland" && current?.uid !== uid) {
    const equipped = circleGlandsOf(vault, mech.id)
      .filter(gland => gland.uid !== current?.uid);
    if (equipped.length >= glandCapacity)
      return { ok: false, message: `Capacidade de glândulas cheia (${glandCapacity}).` };
    // Limite antigo de 2 do mesmo tipo: dentro dos círculos a
    // regra nova manda — 3 iguais no mesmo elo + a igual no extra
    // (teto 4 naquele elo). Fora disso, o limite antigo continua
    // valendo entre elos. Capacidade total não muda.
    const sameInCircle = presentGlandTypesRaw(vault, mech, circle)
      .filter(type => type === item.type).length
      - (current?.kind === "gland"
        && glandByUid(vault, current.uid)?.type === item.type
        && !isGlandExtra ? 1 : 0);
    const formingTrio = !slot.bonus && !slot.transferredFrom
      && (isGlandExtra
        ? glandSameTypeRaw(vault, mech, circle) === item.type
        : sameInCircle >= 2 && sameInCircle < 3);
    if (!formingTrio
      && equipped.filter(gland => gland.type === item.type).length >= glandMaxSameType)
      return { ok: false, message: `Máximo ${glandMaxSameType} glândulas do mesmo tipo (3 iguais no mesmo elo liberam sinergia).` };
  }
  const entry = { kind, uid };
  if (isExtra) state.extra = entry;
  else if (isMixExtra) state.mixExtra = entry;
  else if (isGlandExtra) state.glandExtra = entry;
  else state.slots[slotId] = entry;
  // Desfez a sinergia ao trocar peça base: extra fecha e a peça
  // volta ao estoque (suposição reportada — Ygor não definiu).
  const closed = closeExtraIfNoSynergy(vault, mech, circle)
    || closeMixExtraIfNoSynergy(vault, mech, circle)
    || closeGlandExtraIfNoTrio(vault, mech, circle)
    || (!isExtra && rawExtra && !state.extra ? rawExtra : null)
    || (!isMixExtra && rawMixExtra && !state.mixExtra ? rawMixExtra : null)
    || (!isGlandExtra && rawGlandExtra && !state.glandExtra ? rawGlandExtra : null);
  const bonusClosed = settleBonusSlots(vault, mech, bonusBefore);
  const info = synergyInfo(vault, mech, circle);
  // Mover a peça pode fechar o próprio slot (ex.: tirar o
  // conta-2 do extra pra pôr no slot que ele liberava): a peça
  // volta livre ao estoque, sem perda, e o retorno diz isso.
  const settledState = rawState(vault, mech.id, circleId);
  const settledEntry = isExtra ? settledState?.extra
    : isMixExtra ? settledState?.mixExtra
    : isGlandExtra ? settledState?.glandExtra : settledState?.slots?.[slotId];
  if (settledEntry?.uid !== uid)
    return { ok: false, bonusClosed,
      basicBonusSlots: basicBonusSlotCount(vault, mech),
    glandBasicBonusSlots: glandBasicBonusSlotCount(vault, mech),
      message: "Esse slot fechou com a mudança — a peça voltou ao estoque." };
  return { ok: true, replaced: current || null, synergy: info.group,
    combination: info.combination, synergyOpen: info.open,
    countsAs: isExtra && kind === "crystal"
      ? extraCountsAs(vault, mech, circle, item)
      : isGlandExtra ? glandExtraCountsAsRaw(vault, mech, circle, item) : 1,
    glandSynergy: glandSynergy(vault, mech, circle),
    glandUnconnectedSynergy: glandUnconnectedSynergy(vault, mech, circle),
    glandSameTypeSynergy: glandSameTypeSynergy(vault, mech, circle),
    basicBonusSlots: basicBonusSlotCount(vault, mech),
    glandBasicBonusSlots: glandBasicBonusSlotCount(vault, mech), bonusClosed,
    mixSynergy: mixSynergy(vault, mech, circle), extraClosed: closed };
}
export function unequipFromCircle(vault, mech, circleId, slotId) {
  const circle = effectiveCircleById(vault, mech, circleId);
  if (!circle) return { ok: false };
  const bonusBefore = bonusEntriesOf(vault, mech.id);
  const rawExtra = vault.circles?.[mech.id]?.[circleId]?.extra || null;
  const rawMixExtra = vault.circles?.[mech.id]?.[circleId]?.mixExtra || null;
  const rawGlandExtra = vault.circles?.[mech.id]?.[circleId]?.glandExtra || null;
  const state = circleState(vault, mech.id, circleId);
  const removed = slotId === "extra" ? state.extra
    : slotId === "mixExtra" ? state.mixExtra
    : slotId === "glandExtra" ? state.glandExtra : state.slots[slotId];
  if (slotId === "extra") state.extra = null;
  else if (slotId === "mixExtra") state.mixExtra = null;
  else if (slotId === "glandExtra") state.glandExtra = null;
  else delete state.slots[slotId];
  const closed = closeExtraIfNoSynergy(vault, mech, circle)
    || closeMixExtraIfNoSynergy(vault, mech, circle)
    || closeGlandExtraIfNoTrio(vault, mech, circle)
    || (slotId !== "extra" && rawExtra && !state.extra ? rawExtra : null)
    || (slotId !== "mixExtra" && rawMixExtra && !state.mixExtra ? rawMixExtra : null)
    || (slotId !== "glandExtra" && rawGlandExtra && !state.glandExtra ? rawGlandExtra : null);
  const bonusClosed = settleBonusSlots(vault, mech, bonusBefore);
  return { ok: true, removed: removed || null, extraClosed: closed,
    basicBonusSlots: basicBonusSlotCount(vault, mech),
    glandBasicBonusSlots: glandBasicBonusSlotCount(vault, mech), bonusClosed };
}
function closeExtraIfNoSynergy(vault, mech, circle) {
  const state = circleState(vault, mech.id, circle.id);
  if (state.extra && !synergyInfo(vault, mech, circle).open) {
    const closed = state.extra;
    state.extra = null;
    return closed;
  }
  return null;
}
function closeGlandExtraIfNoTrio(vault, mech, circle) {
  const state = circleState(vault, mech.id, circle.id);
  if (state.glandExtra && !glandSynergyOpen(vault, mech, circle)) {
    const closed = state.glandExtra;
    state.glandExtra = null;
    return closed;
  }
  return null;
}
function closeMixExtraIfNoSynergy(vault, mech, circle) {
  const state = circleState(vault, mech.id, circle.id);
  if (state.mixExtra && !mixSynergy(vault, mech, circle)) {
    const closed = state.mixExtra;
    state.mixExtra = null;
    return closed;
  }
  return null;
}

// ===== Cálculo de efeitos =====
// Devolve baldes prontos pro snapshot: mech/ranged/melee no
// formato que o world.js já lê, skills por número, passive e
// summon pros ganchos específicos, e summary pra tela Build atual.
export function computeCircleEffects(vault, mech, level, { activatorActive = false } = {}) {
  const out = {
    mech: {}, ranged: {}, melee: {}, passive: {}, summon: {},
    skills: { 1: {}, 2: {}, 3: {} }, summary: []
  };
  if (!mech) return out;
  const add = (bucket, key, value) => {
    if (!key || !Number.isFinite(value) || value === 0) return;
    bucket[key] = (bucket[key] || 0) + value;
  };
  const circles = effectiveCircles(vault, mech);
  const links = circleLinksOf(vault, mech.id);
  // Parasita: `from` apaga (×0), `to` dobra (×2).
  const parasiteScale = id => {
    let scale = 1;
    for (const link of links) if (link.type === "parasita") {
      if (link.from === id) scale = 0;
      if (link.to === id) scale = 2;
    }
    return scale;
  };
  // Coleta as peças de `source` valendo como se estivessem em
  // `effectCircle` (função é do slot/círculo). Normal: os dois são
  // o mesmo. Ativador ligado: cada lado também vale pelo outro.
  // Espelho: peças do vizinho valendo pela tabela do espelho,
  // com MIRROR_FRACTION da força.
  const applyCircle = (source, effectCircle, withSummary, scale = 1) => {
    if (circleLocked(mech, source, level) || circleLocked(mech, effectCircle, level)) {
      if (!withSummary) return;
      // Resumo ainda mostra bloqueado/inativo do elo de origem.
    }
    const state = circleState(vault, mech.id, source.id);
    const slotIds = [...source.slots.map(slot => slot.id),
      ...(state.extra ? ["extra"] : []),
      ...(state.mixExtra ? ["mixExtra"] : []),
      ...(state.glandExtra ? ["glandExtra"] : [])];
    const byColor = {};
    const glands = [];
    for (const slotId of slotIds) {
      const info = slotStatus(vault, mech, source, slotId, level);
      if (info.status === "empty") continue;
      // Efeito pela tabela do círculo onde o slot está valendo.
      let effect = info.effect || null;
      let status = info.status;
      if (info.crystal && effectCircle.id !== source.id) {
        effect = circleEffectTable(mech, effectCircle)[info.crystal.color] || null;
        if (status === "active" && !effect) status = "inert";
      }
      if (withSummary) {
        const name = info.crystal
          ? `${CRYSTAL_COLORS[info.crystal.color]?.label || info.crystal.color} ${info.crystal.quality}`
          : info.gland ? `${GLAND_TYPE_LABEL[info.gland.type]} ${info.gland.quality}` : "";
        out.summary.push({ circle: source.label, slotId, name,
          status: scale === 0 && info.status === "active" ? "blocked" : info.status,
          effect: info.effect?.label || "",
          reason: scale === 0 && info.status === "active"
            ? "apagado pelo link parasita" : info.reason || "" });
      }
      if (status !== "active" || !effect) continue;
      if (circleLocked(mech, effectCircle, level)) continue;
      const entry = { ...info, effect };
      if (info.crystal) (byColor[info.crystal.color] ||= []).push(entry);
      else if (info.gland) glands.push(entry);
    }
    let amplify = 0;
    const contributions = [];
    for (const infos of Object.values(byColor)) {
      const effect = infos[0].effect;
      // Conta como 2 entra como 2 cópias: pesa 2 na soma e na
      // escadinha (ex.: roxo conta-2 sozinho vale base ×2,5).
      const weight = infos.reduce((total, info) =>
        total + (info.countsAs || 1), 0);
      const sum = infos.reduce((total, info) =>
        total + effect.base * (CIRCLE_QUALITY_MULT[info.crystal.quality] ?? 1)
          * (info.countsAs || 1), 0);
      const value = sum * (stairTotal(weight) / weight);
      if (effect.key === "amplify") amplify += value;
      else contributions.push({ key: effect.key, value });
    }
    for (const info of glands)
      contributions.push({ key: info.effect.key,
        value: info.effect.base * (GLAND_QUALITY_MULT[info.gland.quality] ?? 1)
          * (info.countsAs || 1) });
    const circle = effectCircle;
    const bucket = circle.kind === "weapons" ? null
      : circle.kind === "skill" ? out.skills[circle.skill]
      : circle.kind === "summon" ? out.summon
      : circle.kind === "passive" ? out.passive : out.mech;
    for (const { key, value } of contributions) {
      const total = value * (1 + amplify) * scale;
      if (circle.kind === "weapons") {
        if (["dmg", "fireRate", "mag", "reload", "range", "critChance", "eliteDmg"].includes(key))
          add(out.ranged, key, total);
        if (key === "dmg") add(out.melee, "thrownDmg", total);
        if (key === "fireRate") add(out.melee, "atkSpeed", total);
        if (["critChance", "eliteDmg"].includes(key)) add(out.melee, key, total);
        if (["hp", "spd", "regen", "skillDmg"].includes(key)) add(out.mech, key, total);
      } else if (bucket) {
        add(bucket, key, total);
        if (circle.kind === "passive" && key !== "passiveMultishot")
          add(out.mech, key, total);
      }
    }
    if (withSummary && amplify > 0)
      out.summary.push({ circle: source.label, slotId: "amplify",
        name: "Opaca", status: "active",
        effect: `amplia o elo em +${Math.round(amplify * 100)}%`, reason: "" });
  };
  for (const circle of circles)
    applyCircle(circle, circle, true, parasiteScale(circle.id));
  const bonusSlots = circles.find(circle => circle.id === "basic")
    ?.slots.filter(slot => slot.bonus) || [];
  const crystalBonus = bonusSlots.filter(slot => slot.type === "crystal").length;
  const glandBonus = bonusSlots.filter(slot => slot.type === "gland").length;
  if (crystalBonus)
    out.summary.push({ circle: "Básico", slotId: "bonus-info",
      name: "✦ slot liberado", status: "active",
      effect: `${crystalBonus} slot(s) de cristal liberado(s) no básico `
        + "por cristal que conta como 2", reason: "" });
  if (glandBonus)
    out.summary.push({ circle: "Básico", slotId: "gbonus-info",
      name: "✦ slot liberado", status: "active",
      effect: `${glandBonus} slot(s) de glândula liberado(s) no básico `
        + "por sinergia de glândulas", reason: "" });
  const byId = id => circles.find(c => c.id === id);
  for (const link of links) {
    if (link.type === "espelho" && byId(link.from) && byId(link.to)) {
      // from = espelho (copia), to = vizinho copiado. Apagado não
      // copia nem é copiado; dobrado copia/dobra junto.
      const scale = MIRROR_FRACTION
        * parasiteScale(link.from) * (parasiteScale(link.to) === 0 ? 0 : 1);
      if (scale > 0) {
        applyCircle(byId(link.to), byId(link.from), false, scale);
        out.summary.push({ circle: byId(link.from).label, slotId: "espelho",
          name: "🪞 Link espelho", status: "active",
          effect: `copia 25% dos efeitos de ${byId(link.to).label} pela tabela deste elo`,
          reason: "" });
      }
    }
    if (link.type === "parasita" && byId(link.from) && byId(link.to))
      out.summary.push({ circle: byId(link.to).label, slotId: "parasita",
        name: "🦠 Link parasita", status: "active",
        effect: `${byId(link.from).label} apagado, este elo dobrado`, reason: "" });
  }
  if (activatorActive) {
    for (const link of links)
      if (link.type === "ativador" && byId(link.from) && byId(link.to)) {
        applyCircle(byId(link.from), byId(link.to), false,
          parasiteScale(link.from) === 0 ? 0 : 1);
        applyCircle(byId(link.to), byId(link.from), false,
          parasiteScale(link.to) === 0 ? 0 : 1);
      }
  }
  return out;
}

export const CIRCLE_COLOR_ORDER = CRYSTAL_COLOR_ORDER;
export { GLAND_TYPES, GLAND_LEVEL };

// Migração uma vez só (2027-01-02): cristal equipado no sistema
// antigo (mecha, cópia de arma) volta ao estoque sem perda;
// pérola do berloque volta pra lista solta; glândula aplicada no
// mecha vira peça no estoque e entra nos slots de glândula dos
// círculos até a capacidade (excedente fica no estoque, sem
// rolar morte). Bônus genérico antigo da glândula é descontado
// pra não somar duas vezes com o efeito do slot.
export function migrateLegacyToCircles(vault, mechs, { returnCrystals, glandCapacityForMech, glandMechEffect } = {}) {
  normalizeCircles(vault);
  if (vault.circlesMigrated) return { migrated: false };
  vault.circlesMigrated = true;
  let crystalsReturned = 0, glandsMoved = 0, pearlsReturned = 0;
  const giveBack = list => {
    // Cristal em mecha/arma retorna ao jogador (Ygor): entra no
    // estoque livre uma única vez — se já estava lá, não duplica;
    // sem callback, entra direto pra nunca sumir na migração.
    const inStock = new Set((vault.crystalItems || []).map(c => c?.uid));
    const items = (list || []).filter(item => item
      && !(item.uid && inStock.has(item.uid)));
    if (items.length && returnCrystals) returnCrystals(vault, items);
    else if (items.length) (vault.crystalItems ||= []).push(...items);
    crystalsReturned += items.length;
  };
  for (const mechId of Object.keys(vault.mechCrystals || {})) {
    giveBack(vault.mechCrystals[mechId]);
    vault.mechCrystals[mechId] = [];
  }
  for (const copies of Object.values(vault.weaponCopies || {}))
    for (const copy of copies || []) {
      giveBack(copy.crystals);
      copy.crystals = [];
      for (const gland of copy.glands || []) {
        if (gland && typeof gland === "object" && gland.uid
          && !(vault.glandItems || []).some(item => item.uid === gland.uid))
          (vault.glandItems ||= []).push(gland);
      }
      copy.glands = [];
    }
  if (vault.berloque?.pearls?.length) {
    vault.pearls = Array.isArray(vault.pearls) ? vault.pearls : [];
    for (const pearl of vault.berloque.pearls)
      if (pearl && !vault.pearls.some(item => item?.uid === pearl.uid)) {
        vault.pearls.push(pearl); pearlsReturned++;
      }
    vault.berloque.pearls = [];
  }
  for (const [mechId, applied] of Object.entries(vault.mechGlands || {})) {
    const mech = mechs?.[mechId];
    for (const gland of applied || []) {
      if (!gland?.uid) continue;
      if (!(vault.glandItems || []).some(item => item.uid === gland.uid))
        (vault.glandItems ||= []).push(gland);
      const bonus = vault.mechBonus?.[mechId];
      if (bonus && glandMechEffect)
        for (const [key, value] of Object.entries(glandMechEffect[gland.quality] || {}))
          bonus[key] = Math.max(0, (bonus[key] || 0) - value);
      if (mech && acceptsGlands(mech)) {
        const capacity = glandCapacityForMech ? glandCapacityForMech(mech) : 3;
        for (const circle of effectiveCircles(vault, mech)) {
          const glandSlot = circle.slots.find(slot => slot.type === "gland"
            && !circleState(vault, mechId, circle.id).slots[slot.id]);
          if (!glandSlot) continue;
          const result = equipInCircle(vault, mech, circle.id, glandSlot.id,
            "gland", gland.uid, { glandCapacity: capacity });
          if (result.ok) { glandsMoved++; break; }
        }
      }
    }
    vault.mechGlands[mechId] = [];
  }
  return { migrated: true, crystalsReturned, glandsMoved, pearlsReturned };
}

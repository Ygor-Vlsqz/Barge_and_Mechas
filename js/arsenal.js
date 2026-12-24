// Pacote A (v0.203): regras puras do arsenal/fabricação/desmanche e do
// dano flutuante crítico. Sem DOM aqui: dá pra testar headless e o
// game.js só desenha o resultado.

export const CRYSTAL_BONUS = { aspero: 0.03, perfeito: 0.06, rutilado: 0.12 };
export const GLAND_BONUS = { apatica: 0.02, perfeita: 0.04, mutagenica: 0.06 };
export const CRYSTAL_QUALITIES = ["aspero", "perfeito", "rutilado"];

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
// jogador (0 a 3, sem glândula). Valida contra o estoque sem mexer nele.
export function crystalSelectionOk(selected, bag) {
  if (!Array.isArray(selected) || selected.length > 3) return false;
  const need = {};
  for (const quality of selected) {
    if (!CRYSTAL_QUALITIES.includes(quality)) return false;
    need[quality] = (need[quality] || 0) + 1;
    if (need[quality] > (bag?.[quality] || 0)) return false;
  }
  return true;
}

export function takeCrystals(bag, selected) {
  if (!crystalSelectionOk(selected, bag)) return null;
  for (const quality of selected) bag[quality]--;
  return [...selected];
}

// Crítico: mantém a cor do dano, só ganha "!" por nível (1..3).
export const critSuffix = level =>
  "!".repeat(Math.max(0, Math.min(3, Math.floor(Number(level) || 0))));
export const damageFxText = (amount, critLevel = 0) =>
  `${Math.round(amount)}${critSuffix(critLevel)}`;

// Desmanche de UMA cópia de arma. Muta o cofre e devolve o resumo.
// - Cópia com registro (fabricada a partir do Pacote A, ou que recebeu
//   cristal no arsenal): devolve os cristais/glândulas dela, o Mat e as
//   partes exatas pagas (cor incluída), e tira o bônus dela do total.
// - Cópia antiga sem registro: o save atual não guarda o que foi nela,
//   então devolve Mat + partes da receita (cor da receita quando ela
//   define; senão a cor determinística da arma) e NÃO inventa cristal:
//   bônus antigo continua no cofre pras outras cópias.
// A última cópia da pistola inicial não desmancha (o cofre a repõe ao
// abrir, viraria Mat infinito). Equipada quem barra é a interface:
// só desmancha cópia livre.
export function dismantleWeaponCopy(vault, def, recipe, fallbackColor) {
  const owned = vault.arsenal?.[def.id] || 0;
  if (!def || owned <= 0) return { ok: false, reason: "sem-copia" };
  if (def.id === "blaster-a" && owned <= 1)
    return { ok: false, reason: "ultima-inicial" };

  const copies = Array.isArray(vault.weaponCopies?.[def.id])
    ? vault.weaponCopies[def.id] : [];
  const record = copies.length ? copies[copies.length - 1] : null;

  const crystals = [...(record?.crystals || [])];
  const glands = [...(record?.glands || [])];
  const mat = record?.paid?.mat ?? recipe.mat;
  const parts = record?.paid?.parts?.length
    ? record.paid.parts.map(part => ({ ...part }))
    : recipe.parts.map(need => ({
        part: need.part, qty: need.qty, color: need.color || fallbackColor
      }));

  vault.arsenal[def.id] = owned - 1;
  if (record) copies.pop();
  vault.mat = (vault.mat || 0) + mat;
  vault.mobParts = vault.mobParts || {};
  for (const part of parts) {
    const key = `${part.part}:${part.color}`;
    vault.mobParts[key] = (vault.mobParts[key] || 0) + part.qty;
  }
  vault.crystals = vault.crystals || {};
  for (const quality of crystals)
    vault.crystals[quality] = (vault.crystals[quality] || 0) + 1;
  vault.glands = vault.glands || {};
  for (const quality of glands)
    vault.glands[quality] = (vault.glands[quality] || 0) + 1;

  // O bônus da cópia desmanchada sai junto; o de cópia antiga sem
  // registro fica (não dá pra saber de qual cristal ele veio).
  if (record && vault.weaponBonus?.[def.id]) {
    let bonus = vault.weaponBonus[def.id];
    for (const quality of crystals) bonus -= CRYSTAL_BONUS[quality] || 0;
    for (const quality of glands) bonus -= GLAND_BONUS[quality] || 0;
    vault.weaponBonus[def.id] = Math.max(0, Math.round(bonus * 1e6) / 1e6);
  }

  return {
    ok: true, legacy: !record, paidKnown: !!record?.paid,
    returned: { mat, parts, crystals, glands }
  };
}

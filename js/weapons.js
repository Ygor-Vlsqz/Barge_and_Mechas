import MELEE_EDITOR_DATA from "./melee-weapons-data.js";

export const SIZES = {
  P: { id: "P", name: "Pistola" },
  S: { id: "S", name: "Pequena" },
  M: { id: "M", name: "Média" },
  L: { id: "L", name: "Grande" },
  X: { id: "X", name: "Gigante" }
};

// Fragmentos de diagrama necessários para liberar um modelo de cada tamanho.
export const DIAGRAM_FRAGMENTS = { S: 4, M: 5, L: 6, X: 7 };

// Partes de mob: tipo sorteado com raridade (peso), cor é a do mob.
export const MOB_PARTS = [
  { id: "escama", name: "Escama", weight: 50 },
  { id: "barbatana", name: "Barbatana", weight: 25 },
  { id: "dente", name: "Dente", weight: 15 },
  { id: "olho", name: "Olho", weight: 7 },
  { id: "cranio", name: "Crânio", weight: 3 }
];
export const MOB_COLORS = ["pink", "red", "blue", "green", "orange"];

// Receita de fabricação: Mat + partes. P/M aceitam qualquer cor;
// G/X exigem cor específica (determinística por arma).
export function weaponRecipe(def) {
  const mat = { S: 20, M: 35, L: 60, X: 100 }[def.size] ?? 35;
  let hash = 0;
  for (const ch of def.id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const color = MOB_COLORS[hash % MOB_COLORS.length];
  const parts = {
    S: [{ part: "escama", qty: 2 }],
    M: [{ part: "escama", qty: 2 }, { part: "dente", qty: 1 }],
    L: [{ part: "dente", qty: 2, color }, { part: "cranio", qty: 1, color }],
    X: [{ part: "cranio", qty: 2, color }, { part: "olho", qty: 2, color }]
  }[def.size] || [];
  return { mat, parts };
}

// coneDeg = cone de precisão total em graus (tiro aleatório dentro dele);
// bulletSprite longo (57px) por tipo: energia azul, cinético verde, explosivo vermelho.
export const WEAPONS = {
  "blaster-a": { id: "blaster-a", name: "Blaster Alpha", size: "S", kind: "ranged", sprite: "sprites/gun/blaster-a.png", bulletSprite: "sprites/effects/laserBlue12.png", type: "projectile", dmg: 14, fireRate: 0.22, range: 1.2, spd: 16, magSize: 120, reloadTime: 1.2, reloadType: "magazine", coneDeg: 4, tags: ["tech", "ranged", "energy"] },
  "blaster-b": { id: "blaster-b", name: "Blaster Beta (Shotgun)", size: "S", kind: "ranged", sprite: "sprites/gun/blaster-b.png", bulletSprite: "sprites/effects/laserRed14.png", type: "spread", count: 6, spreadAngle: 0.35, dmg: 6, fireRate: 0.55, range: 0.7, spd: 14, magSize: 60, reloadTime: 0.45, reloadType: "bullet", coneDeg: 40, tags: ["ranged", "explosive", "kinetic"] },
  "blaster-c": { id: "blaster-c", name: "Blaster Corrente", size: "S", kind: "ranged", sprite: "sprites/gun/blaster-c.png", bulletSprite: "sprites/effects/laserBlue12.png", type: "projectile", dmg: 9, fireRate: 0.12, range: 1.0, spd: 18, magSize: 200, reloadTime: 0.08, reloadType: "belt", coneDeg: 7, tags: ["tech", "ranged", "energy"] },
  "blaster-d": { id: "blaster-d", name: "Rifle Delta", size: "M", kind: "ranged", sprite: "sprites/gun/blaster-d.png", bulletSprite: "sprites/effects/laserGreen02.png", type: "projectile", dmg: 26, fireRate: 0.28, range: 1.6, spd: 20, magSize: 180, reloadTime: 1.6, reloadType: "magazine", coneDeg: 3, tags: ["tech", "ranged", "kinetic"] },
  "blaster-e": { id: "blaster-e", name: "Dispersor Eco", size: "M", kind: "ranged", sprite: "sprites/gun/blaster-e.png", bulletSprite: "sprites/effects/laserRed14.png", type: "spread", count: 8, spreadAngle: 0.42, dmg: 10, fireRate: 0.65, range: 0.9, spd: 15, magSize: 80, reloadTime: 0.4, reloadType: "bullet", coneDeg: 48, tags: ["ranged", "explosive", "kinetic"] },
  "blaster-f": { id: "blaster-f", name: "Lança-Granada Flak", size: "M", kind: "ranged", sprite: "sprites/gun/blaster-f.png", bulletSprite: "sprites/effects/laserRed12.png", type: "grenade", dmg: 48, aoe: 2.2, fireRate: 0.85, range: 1.3, spd: 11, magSize: 40, reloadTime: 0.55, reloadType: "bullet", coneDeg: 5, tags: ["heavy", "explosive", "area"] },
  "blaster-g": { id: "blaster-g", name: "Metralhadora Gatling", size: "M", kind: "ranged", sprite: "sprites/gun/blaster-g.png", bulletSprite: "sprites/effects/laserGreen02.png", type: "projectile", dmg: 13, fireRate: 0.09, range: 1.3, spd: 20, magSize: 450, reloadTime: 0.07, reloadType: "belt", coneDeg: 7, tags: ["tech", "ranged", "kinetic"] },
  "blaster-h": { id: "blaster-h", name: "Canhão Pesado H", size: "L", kind: "ranged", sprite: "sprites/gun/blaster-h.png", bulletSprite: "sprites/effects/laserGreen02.png", type: "projectile", dmg: 65, fireRate: 0.5, range: 2.0, spd: 24, pierce: 1, magSize: 100, reloadTime: 2.4, reloadType: "magazine", coneDeg: 2, tags: ["heavy", "ranged", "kinetic"] },
  "blaster-i": { id: "blaster-i", name: "Impactador Triplo", size: "L", kind: "ranged", sprite: "sprites/gun/blaster-i.png", bulletSprite: "sprites/effects/laserRed14.png", type: "spread", count: 10, spreadAngle: 0.48, dmg: 15, fireRate: 0.75, range: 1.1, spd: 16, magSize: 100, reloadTime: 0.35, reloadType: "bullet", coneDeg: 55, tags: ["ranged", "explosive", "kinetic"] },
  "blaster-j": { id: "blaster-j", name: "Morteiro Júpiter", size: "L", kind: "ranged", sprite: "sprites/gun/blaster-j.png", bulletSprite: "sprites/effects/laserRed12.png", type: "grenade", dmg: 95, aoe: 3.2, fireRate: 1.2, range: 1.6, spd: 9, magSize: 50, reloadTime: 2.8, reloadType: "magazine", coneDeg: 6, tags: ["heavy", "explosive", "area"] },
  "blaster-k": { id: "blaster-k", name: "Autocanhao Kinetic", size: "L", kind: "ranged", sprite: "sprites/gun/blaster-k.png", bulletSprite: "sprites/effects/laserGreen02.png", type: "projectile", dmg: 22, fireRate: 0.11, range: 1.5, spd: 22, magSize: 600, reloadTime: 0.06, reloadType: "belt", coneDeg: 6, tags: ["heavy", "ranged", "kinetic"] },
  "blaster-l": { id: "blaster-l", name: "Laser Lance L", size: "L", kind: "ranged", sprite: "sprites/gun/blaster-l.png", bulletSprite: "sprites/effects/laserBlue12.png", type: "projectile", dmg: 85, fireRate: 0.9, range: 2.4, spd: 28, pierce: 3, magSize: 60, reloadTime: 0.6, reloadType: "bullet", coneDeg: 1, tags: ["tech", "ranged", "energy"] },
  "blaster-m": { id: "blaster-m", name: "Magnum M", size: "M", kind: "ranged", sprite: "sprites/gun/blaster-m.png", bulletSprite: "sprites/effects/laserGreen02.png", type: "projectile", dmg: 38, fireRate: 0.4, range: 1.4, spd: 20, magSize: 80, reloadTime: 1.4, reloadType: "magazine", coneDeg: 3, tags: ["ranged", "kinetic", "explosive"] },
  "blaster-n": { id: "blaster-n", name: "Nova Cannon", size: "X", kind: "ranged", sprite: "sprites/gun/blaster-n.png", bulletSprite: "sprites/effects/laserRed12.png", type: "grenade", dmg: 180, aoe: 4.5, fireRate: 1.8, range: 2.2, spd: 10, magSize: 40, reloadTime: 3.5, reloadType: "magazine", coneDeg: 4, tags: ["heavy", "explosive", "area"] },
  "blaster-o": { id: "blaster-o", name: "Obliterador Flak", size: "X", kind: "ranged", sprite: "sprites/gun/blaster-o.png", bulletSprite: "sprites/effects/laserRed14.png", type: "spread", count: 14, spreadAngle: 0.55, dmg: 24, fireRate: 1.1, range: 1.3, spd: 16, magSize: 80, reloadTime: 0.5, reloadType: "bullet", coneDeg: 63, tags: ["heavy", "explosive", "area"] },
  "blaster-p": { id: "blaster-p", name: "Pulverizador Titan", size: "X", kind: "ranged", sprite: "sprites/gun/blaster-p.png", bulletSprite: "sprites/effects/laserGreen02.png", type: "projectile", dmg: 28, fireRate: 0.08, range: 1.8, spd: 24, magSize: 1000, reloadTime: 0.05, reloadType: "belt", coneDeg: 8, tags: ["heavy", "ranged", "kinetic"] },
  "blaster-q": { id: "blaster-q", name: "Quasar Sniper", size: "L", kind: "ranged", sprite: "sprites/gun/blaster-q.png", bulletSprite: "sprites/effects/laserBlue12.png", type: "projectile", dmg: 110, fireRate: 1.3, range: 2.8, spd: 32, pierce: 2, magSize: 50, reloadTime: 2.2, reloadType: "magazine", coneDeg: 0.5, tags: ["tech", "ranged", "energy"] },
  "blaster-r": { id: "blaster-r", name: "Railgun Ruína", size: "X", kind: "ranged", sprite: "sprites/gun/blaster-r.png", bulletSprite: "sprites/effects/laserBlue12.png", type: "projectile", dmg: 240, fireRate: 2.2, range: 3.2, spd: 36, pierce: 5, magSize: 30, reloadTime: 4.0, reloadType: "magazine", coneDeg: 0, tags: ["tech", "ranged", "energy"] },
  // Novas a pedido do Ygor (2026-12-25): 3 de cada tipo de tiro,
  // tamanhos S/M/L variados, NENHUMA X nova. Sprite/bala reutilizados
  // dos existentes; famílias de cor: roxo energia, vermelho pellet,
  // laranja feixe/objetos, verde experimental.
  "agulha-violeta": { id: "agulha-violeta", name: "Agulha Violeta", size: "S", kind: "ranged", sprite: "sprites/gun/blaster-c.png", bulletSprite: "sprites/effects/laserBlue12.png", type: "projectile", dmg: 11, fireRate: 0.16, range: 1.3, spd: 19, magSize: 160, reloadTime: 1.0, reloadType: "magazine", coneDeg: 5, tags: ["tech", "ranged", "energy"] },
  "carabina-verde-experimental": { id: "carabina-verde-experimental", name: "Carabina Verde Experimental", size: "M", kind: "ranged", sprite: "sprites/gun/blaster-d.png", bulletSprite: "sprites/effects/laserGreen02.png", type: "projectile", dmg: 30, fireRate: 0.32, range: 1.7, spd: 21, magSize: 150, reloadTime: 1.7, reloadType: "magazine", coneDeg: 3, tags: ["tech", "ranged", "kinetic"] },
  "lanca-violeta-de-energia": { id: "lanca-violeta-de-energia", name: "Lança Violeta de Energia", size: "L", kind: "ranged", sprite: "sprites/gun/blaster-l.png", bulletSprite: "sprites/effects/laserBlue12.png", type: "projectile", dmg: 95, fireRate: 1.0, range: 2.5, spd: 30, pierce: 2, magSize: 70, reloadTime: 0.7, reloadType: "bullet", coneDeg: 1, tags: ["tech", "ranged", "energy"] },
  "escopeta-rubra-de-pellets": { id: "escopeta-rubra-de-pellets", name: "Escopeta Rubra de Pellets", size: "S", kind: "ranged", sprite: "sprites/gun/blaster-b.png", bulletSprite: "sprites/effects/laserRed14.png", type: "spread", count: 7, spreadAngle: 0.38, dmg: 7, fireRate: 0.6, range: 0.75, spd: 14, magSize: 70, reloadTime: 0.45, reloadType: "bullet", coneDeg: 44, tags: ["ranged", "explosive", "kinetic"] },
  "dispersor-ambar": { id: "dispersor-ambar", name: "Dispersor Âmbar", size: "M", kind: "ranged", sprite: "sprites/gun/blaster-e.png", bulletSprite: "sprites/effects/laserRed14.png", type: "spread", count: 9, spreadAngle: 0.44, dmg: 11, fireRate: 0.7, range: 0.95, spd: 15, magSize: 90, reloadTime: 0.4, reloadType: "bullet", coneDeg: 50, tags: ["ranged", "explosive", "kinetic"] },
  "triturador-escarlate": { id: "triturador-escarlate", name: "Triturador Escarlate", size: "L", kind: "ranged", sprite: "sprites/gun/blaster-i.png", bulletSprite: "sprites/effects/laserRed14.png", type: "spread", count: 12, spreadAngle: 0.5, dmg: 16, fireRate: 0.85, range: 1.15, spd: 16, magSize: 110, reloadTime: 0.35, reloadType: "bullet", coneDeg: 58, tags: ["ranged", "explosive", "kinetic"] },
  "lancadora-verde-experimental": { id: "lancadora-verde-experimental", name: "Lançadora Verde Experimental", size: "S", kind: "ranged", sprite: "sprites/gun/blaster-f.png", bulletSprite: "sprites/effects/laserRed12.png", type: "grenade", dmg: 34, aoe: 1.8, fireRate: 0.7, range: 1.1, spd: 12, magSize: 50, reloadTime: 0.5, reloadType: "bullet", coneDeg: 5, tags: ["explosive", "area"] },
  "granadeira-ambar": { id: "granadeira-ambar", name: "Granadeira Âmbar", size: "M", kind: "ranged", sprite: "sprites/gun/blaster-j.png", bulletSprite: "sprites/effects/laserRed12.png", type: "grenade", dmg: 58, aoe: 2.5, fireRate: 0.95, range: 1.4, spd: 11, magSize: 45, reloadTime: 0.6, reloadType: "bullet", coneDeg: 5, tags: ["heavy", "explosive", "area"] },
  "morteiro-violeta": { id: "morteiro-violeta", name: "Morteiro Violeta", size: "L", kind: "ranged", sprite: "sprites/gun/blaster-n.png", bulletSprite: "sprites/effects/laserRed12.png", type: "grenade", dmg: 115, aoe: 3.6, fireRate: 1.4, range: 1.8, spd: 9, magSize: 55, reloadTime: 3.0, reloadType: "magazine", coneDeg: 6, tags: ["heavy", "explosive", "area"] }
};

// Configurações de armas por mecha ficam em mechs.js (MECHS[x].configs)
export const PILOT_CONFIG = {
  bonus: { dmg: 0.35, fireRate: 0.8, reloadSpd: 1.0 },
  slots: 1,
  weaponSize: ["S"],
  weaponKind: ["ranged", "melee"]
};

export function createWeaponInstance(weaponId) {
  const base = WEAPONS[weaponId] || WEAPONS["blaster-a"];
  return {
    id: base.id,
    ammo: base.magSize,
    maxAmmo: base.magSize,
    cooldown: 0,
    reloading: false,
    reloadProgress: 0,
    idleTimer: 0,
    active: true
  };
}

export function configCompositions(config) {
  if (!config) return [];
  if (Array.isArray(config.compositions)) return config.compositions;
  return [{ slots: config.slots ?? 1, weaponSize: config.weaponSize || ["S"] }];
}

export function canFitWeapons(weaponIds, config) {
  const kinds = config?.weaponKind || ["ranged", "melee"];
  const defs = weaponIds.map(id => WEAPONS[id]);
  if (defs.some(def => !def)) return false;
  if (defs.some(def => !kinds.includes(def.kind || "ranged"))) return false;
  return configCompositions(config).some(comp =>
    weaponIds.length <= comp.slots &&
    defs.every(def => comp.weaponSize.includes(def.size)
      || (def.size === "P" && comp.weaponSize.includes("S")))); // P (pistola) cabe em slot S
}

export function getWeaponTags(weaponIds) {
  const tags = new Set();
  for (const id of weaponIds || []) {
    const w = WEAPONS[id];
    if (w?.tags) w.tags.forEach(t => tags.add(t));
  }
  return [...tags];
}

// Tempo de fabricação (horas): P/M 1h, G/X 3h. Acelerar: 1000 Mat = -1h.
export const CRAFT_HOURS = { S: 1, M: 1, L: 3, X: 3 };
export const craftHours = def => CRAFT_HOURS[def?.size] ?? 1;
// Cone de precisão (graus, total): cada tiro sai em ângulo aleatório
// dentro do cone em torno da mira. Precisa = cone fechadinho ou zero;
// imprecisa/escopeta = cone maior. Ponto de extensão pra cristais:
// bonusPct (0..1) estreita o cone percentualmente, clamp mínimo 0 —
// quem equipar cristal de precisão seta player.coneBonusPct no futuro.
export function coneDegFor(def, bonusPct = 0) {
  if (!def || def.kind === "melee") return 0;
  const base = def.coneDeg ?? (def.type === "spread"
    ? (def.spreadAngle || 0) * 2 * 180 / Math.PI : 0);
  const bonus = Math.max(0, Math.min(1, bonusPct || 0));
  return Math.max(0, base * (1 - bonus));
}
// Ângulo de tiro exibido no arsenal (graus): cone total ou arco melee.
export function weaponAngleDeg(def) {
  if (!def) return 0;
  if (def.kind === "melee") return Math.round((def.arc || 0) * 180 / Math.PI);
  return Math.round(coneDegFor(def) * 10) / 10;
}

// ===== Melee: classificação (Ygor 2026-12-24) =====
// Tamanhos melee: S small, M medium, L large, X exalted. P não se
// cria: é a postura de pistola que já existe (Ygor 2026-12-24).
// Tipos e facções fabricantes abaixo; arco de ataque padrão por tipo e
// perfil de dano por distância são ASSUMIDOS (aguardando o Ygor): a arma
// do editor sobrescreve arco, aparo, dano por área e guarda.
export const MELEE_SIZES = {
  P: "Pistola", S: "Small", M: "Medium", L: "Large", X: "Exalted"
};
export const MELEE_FACTIONS = {
  roboticos: "Robóticos", ancestrais: "Ancestrais", exploradores: "Exploradores",
  // Fabricante alienígena (Ygor 2026-12-24): nome decidido por ele,
  // "Xenos". Trocar aqui muda código/UI inteiro — o id "forasteiros" fica.
  forasteiros: "Xenos"
};
// dist: multiplicador de dano por faixa do alcance (perto <=40%,
// meio <=75%, longe >75% do reach). Lança forte longe, faca forte perto.
export const MELEE_TYPES = {
  "faca":          { name: "Faca",          arcDeg: 70,  dist: [1.3, 1.0, 0.7] },
  "lamina-leve":   { name: "Lâmina leve",   arcDeg: 100, dist: [1.15, 1.0, 0.85] },
  "lamina-pesada": { name: "Lâmina pesada", arcDeg: 130, dist: [0.85, 1.0, 1.15] },
  "espada":        { name: "Espada",        arcDeg: 120, dist: [1.0, 1.1, 1.0] },
  "gancho":        { name: "Gancho",        arcDeg: 80,  dist: [0.8, 1.0, 1.25] },
  "arremesso":     { name: "Arremesso",     arcDeg: 60,  dist: [0.7, 0.9, 1.2] },
  "lanca":         { name: "Lança",         arcDeg: 50,  dist: [0.6, 0.9, 1.3] },
  "escudo":        { name: "Escudo",        arcDeg: 90,  dist: [1.1, 1.0, 0.8] },
  "baioneta":      { name: "Baioneta",      arcDeg: 45,  dist: [0.75, 1.0, 1.2] },
  "ferramental":   { name: "Ferramental",   arcDeg: 90,  dist: [1.0, 1.0, 1.0] },
  "machado":       { name: "Machado",       arcDeg: 110, dist: [0.85, 1.05, 1.15] },
  "perfurador":    { name: "Perfurador",    arcDeg: 40,  dist: [0.7, 1.0, 1.25] },
  "espinhos":      { name: "Espinhos",      arcDeg: 140, dist: [1.2, 1.0, 0.8] },
  "soqueiras":     { name: "Soqueiras",     arcDeg: 80,  dist: [1.35, 1.0, 0.65] },
  "martelos":      { name: "Martelos",      arcDeg: 140, dist: [0.8, 1.0, 1.2] },
  "hastes":        { name: "Hastes",        arcDeg: 100, dist: [0.85, 1.1, 1.05] }
};
export const meleeTypeOf = def => MELEE_TYPES[def?.meleeType] || null;
// Arco de ataque em graus: arcDeg da arma > arc (rad) existente > padrão do tipo.
export function attackArcDeg(def) {
  if (!def || def.kind !== "melee") return 0;
  if (def.arcDeg != null) return def.arcDeg;
  if (def.arc != null) return Math.round(def.arc * 180 / Math.PI);
  return meleeTypeOf(def)?.arcDeg ?? 90;
}
// Ângulo de aparo (Ygor 2026-12-24): padrão pela fórmula
// (180 - arco de ataque) / 2, mas a arma do editor pode trazer
// parryArcDeg próprio (ele pediu poder alterar manualmente).
export const parryArcDeg = def => def?.parryArcDeg != null
  ? Math.max(0, Math.min(360, Number(def.parryArcDeg) || 0))
  : Math.max(0, (180 - attackArcDeg(def)) / 2);
export const parryFormulaDeg = def =>
  Math.max(0, (180 - attackArcDeg(def)) / 2);
// Área de guarda por estado (editor): parado / andando / em guarda
// andando. Sem guardAngles na arma, vale o ângulo de aparo nos três.
export const GUARD_STATES = ["still", "walking", "guardWalking"];
export function guardAngleDeg(def, state = "still") {
  const angles = def?.guardAngles;
  if (angles && angles[state] != null)
    return Math.max(0, Math.min(360, Number(angles[state]) || 0));
  return parryArcDeg(def);
}
// Faixa de distância dentro do alcance: 0 perto, 1 meio, 2 longe.
export const meleeDistanceBand = (def, dist) => {
  const frac = def?.reach ? dist / def.reach : 0;
  return frac <= 0.4 ? 0 : frac <= 0.75 ? 1 : 2;
};
// Dano por área: distPct da arma do editor ([perto, meio, longe] em %)
// manda; sem ele, perfil assumido do tipo.
export const meleeDistanceFactor = (def, dist) => {
  const band = meleeDistanceBand(def, dist);
  if (Array.isArray(def?.distPct) && def.distPct[band] != null)
    return Math.max(0, Number(def.distPct[band]) || 0) / 100;
  return meleeTypeOf(def)?.dist[band] ?? 1;
};
// Afinidade mecha x tipo de melee (ASSUMIDA, pro Ygor corrigir):
// +15% de dano com arma de tipo afim.
export const MELEE_AFFINITY_BONUS = 0.15;
export const MECH_MELEE_AFFINITY = {
  Juggler: ["escudo", "martelos", "hastes"],
  Roamer: ["faca", "lamina-leve", "gancho"],
  Skipper: ["faca", "lamina-leve", "baioneta"],
  Watcher: ["lanca", "perfurador", "hastes"],
  Teacher: ["ferramental", "gancho", "espinhos"],
  Stinger: ["faca", "espinhos", "soqueiras"],
  Islander: ["hastes", "martelos", "lamina-pesada"],
  Opressor: ["arremesso", "lamina-leve", "gancho"]
};
export const mechHasAffinity = (mechType, def) =>
  !!def?.meleeType && (MECH_MELEE_AFFINITY[mechType] || []).includes(def.meleeType);
export const affinityFactor = (mechType, def) =>
  mechHasAffinity(mechType, def) ? 1 + MELEE_AFFINITY_BONUS : 1;
export const mechsWithAffinity = def => Object.keys(MECH_MELEE_AFFINITY)
  .filter(mechType => mechHasAffinity(mechType, def));

// ===== Armas do Editor de Armas Melee (Ygor 2026-12-24) =====
// As melee antigas (Lâmina Curta, Machado, Martelo, Espada) foram
// apagadas a pedido dele: as novas nascem no editor e entram pelo
// arquivo js/melee-weapons-data.js (exportado pelo editor). Tamanhos
// de criação só S/M/L/X — P é a postura de pistola que já existe.
// special (efeito especial) é guardado como anotação: ainda SEM
// efeito no jogo (o editor avisa isso na tela).
const slugify = text => String(text || "arma-melee").normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "arma-melee";
const num = (value, fallback, min, max) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};
export const MELEE_STEP_BASE_TIME = { S: 0.5, M: 1, L: 1.5, X: 2 };
// Sequências por contexto (editor, 2026-12-24): base é a principal;
// heavy/rising/falling/running vazias ou ausentes usam a base.
// Formato antigo (só `sequence`) importa como base.
export const MELEE_SEQUENCE_KEYS = ["base", "heavy", "rising", "falling", "running"];
export const MELEE_STEP_SHAPES = ["arc", "line", "triangle", "circleNear", "circleFar"];
// sweepStyle padrão: "progressive" (o golpe acerta ao longo do tempo,
// do perto pro longe). O formato antigo era instantâneo; sem o campo,
// vale progressive — "totalEnd" só quando o editor mandar explicitamente.
export const MELEE_SWEEP_STYLE_DEFAULT = "progressive";
function normalizeMeleeStep(step, index, { size, arcDeg, reach }) {
  const stepReach = num(step?.reach, reach, 0.5, 10);
  const shape = MELEE_STEP_SHAPES.includes(step?.shape) ? step.shape : "arc";
  // rotDeg é o nome novo; dirDeg antigo continua aceito como alias.
  const rotDeg = num(step?.rotDeg ?? step?.dirDeg, 0, -720, 720);
  return {
    // n = número # estável do golpe no editor: preservado como veio;
    // sem n (formato antigo), entra a posição na sequência (1, 2, 3...).
    n: Number.isFinite(Number(step?.n)) && step?.n != null ? Number(step.n) : index + 1,
    rotDeg,
    dirDeg: rotDeg, // alias de compatibilidade (código/testes antigos)
    shape,
    sweepStyle: step?.sweepStyle === "totalEnd" ? "totalEnd" : MELEE_SWEEP_STYLE_DEFAULT,
    arcDeg: num(step?.arcDeg, arcDeg, 5, 720),
    width: num(step?.width, 1, 0.2, 6),
    reach: stepReach,
    // Círculos: centro a centerDist do mecha (direção mira+rotDeg),
    // raio radius. near/far só mudam o padrão do editor; aqui, sem
    // centerDist, near = metade do alcance e far = alcance inteiro
    // (assumido, só pra JSON incompleto não quebrar).
    centerDist: num(step?.centerDist,
      shape === "circleFar" ? stepReach : stepReach / 2, 0, 12),
    radius: num(step?.radius, Math.max(0.6, stepReach / 2), 0.2, 10),
    dmgMult: num(step?.dmgMult, 1, 0, 5),
    // Sentido da varredura do golpe: "cw" horário, "ccw" anti-horário.
    sweep: step?.sweep === "ccw" ? "ccw" : "cw",
    // Tempo do golpe (s). Base por tamanho: S 0,5 / M 1 / L 1,5 /
    // X 2 (X assumido) — editor parte da base, golpe edita depois.
    time: num(step?.time, MELEE_STEP_BASE_TIME[size], 0.1, 10)
  };
}
export function normalizeMeleeWeapon(raw, takenIds = new Set()) {
  if (!raw || typeof raw !== "object") return null;
  const name = String(raw.name || "").trim();
  if (!name) return null;
  let id = slugify(raw.id || name);
  if (!id.startsWith("melee-")) id = "melee-" + id;
  let unique = id, suffix = 2;
  while (takenIds.has(unique) || WEAPONS[unique]) unique = `${id}-${suffix++}`;
  id = unique;
  const size = ["S", "M", "L", "X"].includes(raw.size) ? raw.size : "S";
  const meleeType = MELEE_TYPES[raw.meleeType] ? raw.meleeType : "faca";
  const faction = MELEE_FACTIONS[raw.faction] ? raw.faction : "exploradores";
  const arcDeg = num(raw.arcDeg, MELEE_TYPES[meleeType].arcDeg, 5, 720); // pode passar de 360 (giro + voltas)
  const reach = num(raw.reach, 2.2, 0.5, 8);
  const rawSequences = raw.sequences && typeof raw.sequences === "object"
    ? raw.sequences : {};
  const normalizeSeq = list => (Array.isArray(list) ? list : [])
    .slice(0, 12).map((step, i) => normalizeMeleeStep(step, i, { size, arcDeg, reach }));
  const sequences = {};
  for (const key of MELEE_SEQUENCE_KEYS) sequences[key] = normalizeSeq(rawSequences[key]);
  // Base: sequences.base > sequence antigo > golpe único padrão.
  if (!sequences.base.length)
    sequences.base = normalizeSeq(Array.isArray(raw.sequence) && raw.sequence.length
      ? raw.sequence : [{}]);
  const sequence = sequences.base;
  const throwableRaw = raw.throwable || {};
  return {
    id, name, size, kind: "melee", type: "melee", meleeType, faction,
    guardPct: num(raw.guardPct, { S: 50, M: 70, L: 85, X: 100 }[size], 0, 100),
    guardReflectPct: num(raw.guardReflectPct, 0, 0, 100),
    dmg: num(raw.dmg, 50, 1, 5000),
    // Cadência total = soma dos tempos da sequência BASE (documentado).
    fireRate: Math.round(sequences.base.reduce((sum, step) => sum + step.time, 0) * 100) / 100,
    reach, arcDeg, arc: arcDeg * Math.PI / 180,
    parryArcDeg: raw.parryArcDeg != null
      ? num(raw.parryArcDeg, Math.max(0, (180 - arcDeg) / 2), 0, 360) : null,
    knockback: num(raw.knockback, 4, 0, 30),
    distPct: Array.isArray(raw.distPct)
      ? [0, 1, 2].map(i => num(raw.distPct[i], 100, 0, 500)) : null,
    guardAngles: raw.guardAngles && typeof raw.guardAngles === "object" ? {
      still: num(raw.guardAngles.still, Math.max(0, (180 - arcDeg) / 2), 0, 360),
      walking: num(raw.guardAngles.walking, Math.max(0, (180 - arcDeg) / 2), 0, 360),
      guardWalking: num(raw.guardAngles.guardWalking, Math.max(0, (180 - arcDeg) / 2), 0, 360)
    } : null,
    sequences,
    sequence, // = sequences.base, por compatibilidade
    throwable: {
      enabled: !!throwableRaw.enabled,
      returns: throwableRaw.returns !== false,
      onNoReturn: ["cai", "quebra", "some"].includes(throwableRaw.onNoReturn)
        ? throwableRaw.onNoReturn : "cai",
      range: num(throwableRaw.range, 8, 2, 20),
      dmgMult: num(throwableRaw.dmgMult, 1, 0, 5)
    },
    special: raw.special && typeof raw.special === "object" ? {
      trigger: String(raw.special.trigger || ""),
      effect: String(raw.special.effect || ""),
      text: String(raw.special.text || "")
    } : null,
    fromEditor: true,
    magSize: 999, reloadTime: 0, reloadType: "none",
    tags: ["melee", "kinetic"]
  };
}
export function meleeDefsFromEditorJson(data) {
  const list = Array.isArray(data) ? data : (data?.weapons || []);
  const taken = new Set();
  const defs = [];
  for (const raw of list) {
    const def = normalizeMeleeWeapon(raw, taken);
    if (def) { taken.add(def.id); defs.push(def); }
  }
  return defs;
}
// Registra as armas do arquivo de dados no catálogo do jogo.
export const EDITOR_MELEE_DEFS = meleeDefsFromEditorJson(MELEE_EDITOR_DATA);
for (const def of EDITOR_MELEE_DEFS) WEAPONS[def.id] = def;

export const SIZES = {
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

export const WEAPONS = {
  "blaster-a": { id: "blaster-a", name: "Blaster Alpha", size: "S", kind: "ranged", sprite: "sprites/gun/blaster-a.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 14, fireRate: 0.22, range: 1.2, spd: 16, magSize: 120, reloadTime: 1.2, reloadType: "magazine", tags: ["tech", "ranged", "energy"] },
  "blaster-b": { id: "blaster-b", name: "Blaster Beta (Shotgun)", size: "S", kind: "ranged", sprite: "sprites/gun/blaster-b.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "spread", count: 4, spreadAngle: 0.26, dmg: 8, fireRate: 0.55, range: 0.7, spd: 14, magSize: 60, reloadTime: 0.45, reloadType: "bullet", tags: ["ranged", "explosive", "kinetic"] },
  "blaster-c": { id: "blaster-c", name: "Blaster Corrente", size: "S", kind: "ranged", sprite: "sprites/gun/blaster-c.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 9, fireRate: 0.12, range: 1.0, spd: 18, magSize: 200, reloadTime: 0.08, reloadType: "belt", tags: ["tech", "ranged", "energy"] },
  "blaster-d": { id: "blaster-d", name: "Rifle Delta", size: "M", kind: "ranged", sprite: "sprites/gun/blaster-d.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 26, fireRate: 0.28, range: 1.6, spd: 20, magSize: 180, reloadTime: 1.6, reloadType: "magazine", tags: ["tech", "ranged", "kinetic"] },
  "blaster-e": { id: "blaster-e", name: "Dispersor Eco", size: "M", kind: "ranged", sprite: "sprites/gun/blaster-e.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "spread", count: 6, spreadAngle: 0.35, dmg: 12, fireRate: 0.65, range: 0.9, spd: 15, magSize: 80, reloadTime: 0.4, reloadType: "bullet", tags: ["ranged", "explosive", "kinetic"] },
  "blaster-f": { id: "blaster-f", name: "Lança-Granada Flak", size: "M", kind: "ranged", sprite: "sprites/gun/blaster-f.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "grenade", dmg: 48, aoe: 2.2, fireRate: 0.85, range: 1.3, spd: 11, magSize: 40, reloadTime: 0.55, reloadType: "bullet", tags: ["heavy", "explosive", "area"] },
  "blaster-g": { id: "blaster-g", name: "Metralhadora Gatling", size: "M", kind: "ranged", sprite: "sprites/gun/blaster-g.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 13, fireRate: 0.09, range: 1.3, spd: 20, magSize: 450, reloadTime: 0.07, reloadType: "belt", tags: ["tech", "ranged", "kinetic"] },
  "blaster-h": { id: "blaster-h", name: "Canhão Pesado H", size: "L", kind: "ranged", sprite: "sprites/gun/blaster-h.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 65, fireRate: 0.5, range: 2.0, spd: 24, pierce: 1, magSize: 100, reloadTime: 2.4, reloadType: "magazine", tags: ["heavy", "ranged", "kinetic"] },
  "blaster-i": { id: "blaster-i", name: "Impactador Triplo", size: "L", kind: "ranged", sprite: "sprites/gun/blaster-i.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "spread", count: 8, spreadAngle: 0.4, dmg: 18, fireRate: 0.75, range: 1.1, spd: 16, magSize: 100, reloadTime: 0.35, reloadType: "bullet", tags: ["ranged", "explosive", "kinetic"] },
  "blaster-j": { id: "blaster-j", name: "Morteiro Júpiter", size: "L", kind: "ranged", sprite: "sprites/gun/blaster-j.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "grenade", dmg: 95, aoe: 3.2, fireRate: 1.2, range: 1.6, spd: 9, magSize: 50, reloadTime: 2.8, reloadType: "magazine", tags: ["heavy", "explosive", "area"] },
  "blaster-k": { id: "blaster-k", name: "Autocanhao Kinetic", size: "L", kind: "ranged", sprite: "sprites/gun/blaster-k.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 22, fireRate: 0.11, range: 1.5, spd: 22, magSize: 600, reloadTime: 0.06, reloadType: "belt", tags: ["heavy", "ranged", "kinetic"] },
  "blaster-l": { id: "blaster-l", name: "Laser Lance L", size: "L", kind: "ranged", sprite: "sprites/gun/blaster-l.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 85, fireRate: 0.9, range: 2.4, spd: 28, pierce: 3, magSize: 60, reloadTime: 0.6, reloadType: "bullet", tags: ["tech", "ranged", "energy"] },
  "blaster-m": { id: "blaster-m", name: "Magnum M", size: "M", kind: "ranged", sprite: "sprites/gun/blaster-m.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 38, fireRate: 0.4, range: 1.4, spd: 20, magSize: 80, reloadTime: 1.4, reloadType: "magazine", tags: ["ranged", "kinetic", "explosive"] },
  "blaster-n": { id: "blaster-n", name: "Nova Cannon", size: "X", kind: "ranged", sprite: "sprites/gun/blaster-n.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "grenade", dmg: 180, aoe: 4.5, fireRate: 1.8, range: 2.2, spd: 10, magSize: 40, reloadTime: 3.5, reloadType: "magazine", tags: ["heavy", "explosive", "area"] },
  "blaster-o": { id: "blaster-o", name: "Obliterador Flak", size: "X", kind: "ranged", sprite: "sprites/gun/blaster-o.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "spread", count: 14, spreadAngle: 0.55, dmg: 24, fireRate: 1.1, range: 1.3, spd: 16, magSize: 80, reloadTime: 0.5, reloadType: "bullet", tags: ["heavy", "explosive", "area"] },
  "blaster-p": { id: "blaster-p", name: "Pulverizador Titan", size: "X", kind: "ranged", sprite: "sprites/gun/blaster-p.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 28, fireRate: 0.08, range: 1.8, spd: 24, magSize: 1000, reloadTime: 0.05, reloadType: "belt", tags: ["heavy", "ranged", "kinetic"] },
  "blaster-q": { id: "blaster-q", name: "Quasar Sniper", size: "L", kind: "ranged", sprite: "sprites/gun/blaster-q.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 110, fireRate: 1.3, range: 2.8, spd: 32, pierce: 2, magSize: 50, reloadTime: 2.2, reloadType: "magazine", tags: ["tech", "ranged", "energy"] },
  "blaster-r": { id: "blaster-r", name: "Railgun Ruína", size: "X", kind: "ranged", sprite: "sprites/gun/blaster-r.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 240, fireRate: 2.2, range: 3.2, spd: 36, pierce: 5, magSize: 30, reloadTime: 4.0, reloadType: "magazine", tags: ["tech", "ranged", "energy"] },
  "melee-a": { id: "melee-a", name: "Lâmina Curta", size: "S", kind: "melee", type: "melee", dmg: 45, fireRate: 0.45, reach: 2.2, arc: 1.6, knockback: 3, magSize: 999, reloadTime: 0, reloadType: "none", tags: ["melee", "kinetic"] },
  "melee-b": { id: "melee-b", name: "Machado de Assalto", size: "M", kind: "melee", type: "melee", dmg: 95, fireRate: 0.75, reach: 2.6, arc: 1.9, knockback: 6, magSize: 999, reloadTime: 0, reloadType: "none", tags: ["melee", "kinetic", "heavy"] },
  "melee-c": { id: "melee-c", name: "Martelo Sísmico", size: "L", kind: "melee", type: "melee", dmg: 190, fireRate: 1.15, reach: 3.1, arc: 2.2, knockback: 11, magSize: 999, reloadTime: 0, reloadType: "none", tags: ["melee", "kinetic", "heavy", "area"] },
  "melee-d": { id: "melee-d", name: "Espada de Singularidade", size: "X", kind: "melee", type: "melee", dmg: 420, fireRate: 1.6, reach: 3.8, arc: 2.6, knockback: 18, magSize: 999, reloadTime: 0, reloadType: "none", tags: ["melee", "energy", "heavy"] }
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
    defs.every(def => comp.weaponSize.includes(def.size)));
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
// Ângulo de tiro exibido no arsenal (graus): spread total ou arco melee.
export function weaponAngleDeg(def) {
  if (!def) return 0;
  if (def.kind === "melee") return Math.round((def.arc || 0) * 180 / Math.PI);
  if (def.type === "spread") return Math.round((def.spreadAngle || 0) * 2 * 180 / Math.PI);
  return 0;
}

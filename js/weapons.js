export const SIZES = {
  S: { id: "S", name: "Pequena", cap: 1 },
  M: { id: "M", name: "Média",   cap: 2 },
  L: { id: "L", name: "Grande",  cap: 3 },
  X: { id: "X", name: "Gigante", cap: 4 }
};

export const WEAPONS = {
  "blaster-a": { id: "blaster-a", name: "Blaster Alpha", size: "S", sprite: "sprites/gun/blaster-a.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 14, fireRate: 0.22, range: 1.2, spd: 16, magSize: 120, reloadTime: 1.2, reloadType: "magazine", tags: ["tech", "ranged", "energy"] },
  "blaster-b": { id: "blaster-b", name: "Blaster Beta (Shotgun)", size: "S", sprite: "sprites/gun/blaster-b.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "spread", count: 4, spreadAngle: 0.26, dmg: 8, fireRate: 0.55, range: 0.7, spd: 14, magSize: 60, reloadTime: 0.45, reloadType: "bullet", tags: ["melee", "explosive", "kinetic"] },
  "blaster-c": { id: "blaster-c", name: "Blaster Corrente", size: "S", sprite: "sprites/gun/blaster-c.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 9, fireRate: 0.12, range: 1.0, spd: 18, magSize: 200, reloadTime: 0.08, reloadType: "belt", tags: ["tech", "ranged", "energy"] },
  "blaster-d": { id: "blaster-d", name: "Rifle Delta", size: "M", sprite: "sprites/gun/blaster-d.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 26, fireRate: 0.28, range: 1.6, spd: 20, magSize: 180, reloadTime: 1.6, reloadType: "magazine", tags: ["tech", "ranged", "kinetic"] },
  "blaster-e": { id: "blaster-e", name: "Dispersor Eco", size: "M", sprite: "sprites/gun/blaster-e.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "spread", count: 6, spreadAngle: 0.35, dmg: 12, fireRate: 0.65, range: 0.9, spd: 15, magSize: 80, reloadTime: 0.4, reloadType: "bullet", tags: ["melee", "explosive", "kinetic"] },
  "blaster-f": { id: "blaster-f", name: "Lança-Granada Flak", size: "M", sprite: "sprites/gun/blaster-f.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "grenade", dmg: 48, aoe: 2.2, fireRate: 0.85, range: 1.3, spd: 11, magSize: 40, reloadTime: 0.55, reloadType: "bullet", tags: ["heavy", "explosive", "area"] },
  "blaster-g": { id: "blaster-g", name: "Metralhadora Gatling", size: "M", sprite: "sprites/gun/blaster-g.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 13, fireRate: 0.09, range: 1.3, spd: 20, magSize: 450, reloadTime: 0.07, reloadType: "belt", tags: ["tech", "ranged", "kinetic"] },
  "blaster-h": { id: "blaster-h", name: "Canhão Pesado H", size: "L", sprite: "sprites/gun/blaster-h.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 65, fireRate: 0.5, range: 2.0, spd: 24, pierce: 1, magSize: 100, reloadTime: 2.4, reloadType: "magazine", tags: ["heavy", "ranged", "kinetic"] },
  "blaster-i": { id: "blaster-i", name: "Impactador Triplo", size: "L", sprite: "sprites/gun/blaster-i.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "spread", count: 8, spreadAngle: 0.4, dmg: 18, fireRate: 0.75, range: 1.1, spd: 16, magSize: 100, reloadTime: 0.35, reloadType: "bullet", tags: ["melee", "explosive", "kinetic"] },
  "blaster-j": { id: "blaster-j", name: "Morteiro Júpiter", size: "L", sprite: "sprites/gun/blaster-j.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "grenade", dmg: 95, aoe: 3.2, fireRate: 1.2, range: 1.6, spd: 9, magSize: 50, reloadTime: 2.8, reloadType: "magazine", tags: ["heavy", "explosive", "area"] },
  "blaster-k": { id: "blaster-k", name: "Autocanhao Kinetic", size: "L", sprite: "sprites/gun/blaster-k.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 22, fireRate: 0.11, range: 1.5, spd: 22, magSize: 600, reloadTime: 0.06, reloadType: "belt", tags: ["heavy", "ranged", "kinetic"] },
  "blaster-l": { id: "blaster-l", name: "Laser Lance L", size: "L", sprite: "sprites/gun/blaster-l.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 85, fireRate: 0.9, range: 2.4, spd: 28, pierce: 3, magSize: 60, reloadTime: 0.6, reloadType: "bullet", tags: ["tech", "ranged", "energy"] },
  "blaster-m": { id: "blaster-m", name: "Magnum M", size: "M", sprite: "sprites/gun/blaster-m.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 38, fireRate: 0.4, range: 1.4, spd: 20, magSize: 80, reloadTime: 1.4, reloadType: "magazine", tags: ["ranged", "kinetic", "explosive"] },
  "blaster-n": { id: "blaster-n", name: "Nova Cannon", size: "X", sprite: "sprites/gun/blaster-n.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "grenade", dmg: 180, aoe: 4.5, fireRate: 1.8, range: 2.2, spd: 10, magSize: 40, reloadTime: 3.5, reloadType: "magazine", tags: ["heavy", "explosive", "area"] },
  "blaster-o": { id: "blaster-o", name: "Obliterador Flak", size: "X", sprite: "sprites/gun/blaster-o.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "spread", count: 14, spreadAngle: 0.55, dmg: 24, fireRate: 1.1, range: 1.3, spd: 16, magSize: 80, reloadTime: 0.5, reloadType: "bullet", tags: ["heavy", "explosive", "area"] },
  "blaster-p": { id: "blaster-p", name: "Pulverizador Titan", size: "X", sprite: "sprites/gun/blaster-p.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 28, fireRate: 0.08, range: 1.8, spd: 24, magSize: 1000, reloadTime: 0.05, reloadType: "belt", tags: ["heavy", "ranged", "kinetic"] },
  "blaster-q": { id: "blaster-q", name: "Quasar Sniper", size: "L", sprite: "sprites/gun/blaster-q.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 110, fireRate: 1.3, range: 2.8, spd: 32, pierce: 2, magSize: 50, reloadTime: 2.2, reloadType: "magazine", tags: ["tech", "ranged", "energy"] },
  "blaster-r": { id: "blaster-r", name: "Railgun Ruína", size: "X", sprite: "sprites/gun/blaster-r.png", bulletSprite: "sprites/effects/laserBlue02.png", type: "projectile", dmg: 240, fireRate: 2.2, range: 3.2, spd: 36, pierce: 5, magSize: 30, reloadTime: 4.0, reloadType: "magazine", tags: ["tech", "ranged", "energy"] }
};

// Configurações de armas por mecha (usado em world.js)
export const PILOT_CONFIG = {
  bonus: { dmg: 0.35, fireRate: 0.8, reloadSpd: 1.0 },
  maxCapacity: 1,
  maxWeaponSize: "S",
  slots: 1
};

export const MECH_CONFIGS = {
  Watcher: [
    { bonus: { dmg: 1.0, fireRate: 1.0, reloadSpd: 1.0 }, maxCapacity: 2, maxWeaponSize: "M", slots: 1 }
  ],
  Teacher: [
    { bonus: { dmg: 0.9, fireRate: 1.1, reloadSpd: 1.1 }, maxCapacity: 2, maxWeaponSize: "M", slots: 1 }
  ],
  Stinger: [
    { bonus: { dmg: 1.15, fireRate: 1.15, reloadSpd: 1.0 }, maxCapacity: 3, maxWeaponSize: "M", slots: 2 }
  ],
  Islander: [
    { bonus: { dmg: 1.05, fireRate: 0.95, reloadSpd: 0.95 }, maxCapacity: 4, maxWeaponSize: "L", slots: 2 }
  ],
  Juggler: [
    { bonus: { dmg: 0.85, fireRate: 1.0, reloadSpd: 1.05 }, maxCapacity: 5, maxWeaponSize: "L", slots: 2 }
  ],
  Roamer: [
    { bonus: { dmg: 0.95, fireRate: 1.05, reloadSpd: 1.05 }, maxCapacity: 3, maxWeaponSize: "M", slots: 1 }
  ],
  Skipper: [
    { bonus: { dmg: 1.1, fireRate: 0.9, reloadSpd: 0.9 }, maxCapacity: 4, maxWeaponSize: "L", slots: 2 }
  ]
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

export function canFitWeapons(weaponIds, config) {
  let usedPoints = 0;
  const maxCap = config.maxCapacity;
  const maxAllowedSizePoints = SIZES[config.maxWeaponSize].cap;

  for (const id of weaponIds) {
    const w = WEAPONS[id];
    if (!w) return false;
    const pts = SIZES[w.size].cap;
    if (pts > maxAllowedSizePoints) return false;
    usedPoints += pts;
  }
  return usedPoints <= maxCap;
}

export function getWeaponTags(weaponIds) {
  const tags = new Set();
  for (const id of weaponIds || []) {
    const w = WEAPONS[id];
    if (w?.tags) w.tags.forEach(t => tags.add(t));
  }
  return [...tags];
}

import { getWeaponTags } from "./weapons.js";

// Definições dos mechas. As chaves são iguais às usadas no game.js e no lobby.
// accepts (círculos, Ygor 2027-01-02) = foco do mecha:
// "cristais" | "glandulas" | "mix". Focado ainda tem slots do
// outro tipo (3/1, 4/2); mix divide metade/metade. Lista dele:
// Juggler/Opressor mix, Roamer/Skipper/Watcher cristal,
// Teacher/Stinger/Islander glândulas.
export const MECHS = {
  Juggler: {
    id: "Juggler",
    name: "Juggler",
    accepts: "mix",
    sprites: {
      front: "sprites/actors/mechs/Aegis Front.png",
      back: "sprites/actors/mechs/Aegis Back.png",
      frontMask: "sprites/actors/mechs/Aegis Front.mask.png",
      backMask: "sprites/actors/mechs/Aegis Back.mask.png"
    },
    hp: 2200, speed: 3.6, damage: 20, rate: 0.11,
    difficulty: "normal", energy: 180,
    size: { w: 3, h: 3 }, // footprint 3x3 (Ygor 2026-12-25; sprite grandão)

    tags: ["heavy", "tank", "armor"],

    configs: [
      { letter: "A", name: "Baluarte Defensivo", slots: 4, weaponSize: ["S"], weaponKind: ["ranged", "melee"], fireMode: "cycle", bonus: { spd: 1.1, reloadSpd: 1.25 } },
      { letter: "B", name: "Artilharia Brutal", slots: 2, weaponSize: ["M"], weaponKind: ["ranged", "melee"], fireMode: "simultaneous", bonus: { dmg: 1.2, aoeRadius: 1.25, knockback: 1.5 } },
      { letter: "Y", name: "Cerco Pesado", slots: 1, weaponSize: ["L"], weaponKind: ["ranged"], fireMode: "single", reloadWhileInactive: 1, bonus: { dmg: 1.3 } }
    ],

    corpseAttractionMultiplier: 5,
    maxCarriedCorpses: 20,
    fireRateMultiplier(carriedCorpses = 0) {
      const count = Math.max(0, Math.min(20, carriedCorpses));
      return Math.max(0.2, 1 - count * 0.04);
    },

    canClimb: true,
    ignoresDifficultTerrain: true,

    specials: {
      1: {
        id: "raise_ground",
        name: "Erguer o chão",
        target: "mouse",
        cooldown: 5,
        effect: "Cria um bloco de terra na posição do mouse.",
        destroyedBy: "projectiles"
      },
      2: {
        id: "pull_or_push_enemies",
        name: "Atração e repulsão",
        target: "mouse",
        holdToRepel: true,
        holdTime: 0.4,
        mobileTarget: "point_in_front_of_mech",
        effect: "Toque: atrai inimigos para o alvo. Segure: repele."
      },
      3: {
        id: "magnet_blast",
        name: "Magnet Blast",
        target: "mouse",
        effect: "Bolha 5x5 junta inimigos; tiro nela acerta todos os presos; ao acabar explode repetindo o dano total."
      }
    }
  },

  Roamer: {
    id: "Roamer",
    name: "Roamer",
    accepts: "cristais",
    sprites: {
      front: "sprites/actors/mechs/Ace Front.png",
      back: "sprites/actors/mechs/Ace Back.png",
      frontMask: "sprites/actors/mechs/Ace Front.mask.svg",
      backMask: "sprites/actors/mechs/Ace Back.mask.svg"
    },
    hp: 2000, speed: 7.2, damage: 18, rate: 0.22,
    difficulty: "low", energy: 140,
    size: { w: 2, h: 2 }, // footprint 2x2 (Ygor 2026-12-25; sprite grandão, em 1x1 ficava fininho)

    tags: ["light", "fast", "tech"],

    configs: [
      { letter: "A", name: "Interceptor Veloz", slots: 2, weaponSize: ["S", "M"], weaponKind: ["ranged"], fireMode: "simultaneous", bonus: { spd: 1.1, fireRate: 1.25 } },
      { letter: "B", name: "Assalto Leve", slots: 2, weaponSize: ["S"], weaponKind: ["ranged"], fireMode: "simultaneous", bonus: { spd: 1.2, fireRate: 1.4, reloadSpd: 1.3, pierce: 1 } }
    ],

    movement: { flies: true, fastInStraightLines: true, slowInTurns: true },

    specials: {
      1: {
        id: "diving_attack",
        name: "Rasante",
        target: "direction",
        cooldown: 5,
        effect: "Avança em uma direção, afasta inimigos para os lados e causa dano."
      },
      2: {
        id: "capture_or_throw",
        name: "Capturar / arremessar",
        cooldown: 4,
        effect: "Captura e desabilita um inimigo vivo; ao usar novamente, arremessa-o."
      }
    }
  },

  Skipper: {
    id: "Skipper",
    name: "Skipper",
    accepts: "cristais",
    sprites: {
      front: "sprites/actors/mechs/Sniper Front.png",
      back: "sprites/actors/mechs/Sniper Back.png",
      frontMask: "sprites/actors/mechs/Sniper Front.mask.png",
      backMask: "sprites/actors/mechs/Sniper Back.mask.png"
    },

    hp: 2100, speed: 5.8, damage: 22, rate: 0.22,
    difficulty: "normal", energy: 160,
    size: { w: 2, h: 2 },

    tags: ["ranged", "tech", "energy"],

    configs: [
      { letter: "A", name: "Cerco Pesado", compositions: [{ slots: 2, weaponSize: ["M"] }, { slots: 1, weaponSize: ["L"] }], weaponKind: ["ranged"], fireMode: "alternate", bonus: { dmg: 1.3, knockback: 1.5 } },
      { letter: "B", name: "Titã Demolidor", slots: 1, weaponSize: ["X"], weaponKind: ["ranged"], fireMode: "single", bonus: { dmg: 1.6, fireRate: 0.8, aoeRadius: 1.4 } },
      { letter: "Y", name: "Salto Balístico", slots: 1, weaponSize: ["X"], weaponKind: ["ranged"], fireMode: "single", bonus: { dmg: 1.4, pierce: 99 } }
    ],

    weapon: { ignoresCover: true },

    specials: {
      1: { id: "jump_and_slam", name: "Salto de impacto", cooldown: 4, effect: "Salta e causa dano na área onde pousa." },
      2: { id: "high_damage_laser", name: "Laser", cooldown: 8, effect: "Dispara um laser de alto dano." }
    }
  },

  Watcher: {
    id: "Watcher",
    name: "Watcher",
    accepts: "cristais",
    sprites: {
      front: "sprites/actors/mechs/Assault Front.png",
      back: "sprites/actors/mechs/Assault Back.png",
      frontMask: "sprites/actors/mechs/Assault Front.mask.png",
      backMask: "sprites/actors/mechs/Assault Back.mask.png"
    },
    hp: 2400, speed: 4.2, damage: 20, rate: 0.22,
    difficulty: "low", energy: 150,
    size: { w: 1, h: 1 },

    tags: ["tech", "ranged", "explosive"],

    configs: [
      { letter: "A", name: "Tático Duplo", slots: 2, weaponSize: ["S", "M"], weaponKind: ["ranged"], fireMode: "simultaneous", bonus: { fireRate: 1.15, reloadSpd: 1.1 } },
      { letter: "B", name: "Atirador Pesado", slots: 1, weaponSize: ["L"], weaponKind: ["ranged"], fireMode: "single", bonus: { dmg: 1.35, range: 1.3, fireRate: 0.9 } },
      { letter: "Y", name: "Corrente Viva", slots: 1, weaponSize: ["S"], weaponKind: ["ranged"], fireMode: "single", bonus: { dmg: 1.1, range: 1.2 } }
    ],

    movement: { type: "normal" },

    specials: {
      1: { id: "bomb_to_mines", name: "Bomba de minas", cooldown: 7, effect: "Lança uma bomba que se divide em quatro minas." },
      2: { id: "heat_and_heal", name: "Liberação de calor", cooldown: 10, effect: "Causa dano ao redor e recupera a própria vida." }
    }
  },

  Teacher: {
    id: "Teacher",
    name: "Teacher",
    accepts: "glandulas",
    sprites: {
      front: "sprites/actors/mechs/Hive Front.png",
      back: "sprites/actors/mechs/Hive Back.png",
      frontMask: "sprites/actors/mechs/Hive Front.mask.png",
      backMask: "sprites/actors/mechs/Hive Back.mask.png"
    },
    hp: 1500, speed: 3.5, damage: 18, rate: 0.38,
    difficulty: "high", energy: 220,
    size: { w: 3, h: 3 },
    range: 0.85,

    tags: ["heavy", "tech", "drone", "support"],

    configs: [
      { letter: "A", name: "Colmeia Multi", slots: 4, weaponSize: ["S"], weaponKind: ["ranged"], fireMode: "doubleSequence", bonus: { fireRate: 0.8, reloadSpd: 1.2, droneDmg: 1.15 } },
      { letter: "B", name: "Guardião Pesado", slots: 1, weaponSize: ["L"], weaponKind: ["ranged"], fireMode: "single", reloadWhileInactive: 0.67, bonus: { dmg: 1.2, range: 1.1, droneHp: 1.25, aoeRadius: 1.3 } },
      { letter: "Y", name: "Pastor de Drones", slots: 1, weaponSize: ["M"], weaponKind: ["ranged"], fireMode: "drone", bonus: { droneDmg: 1.3 } }
    ],

    movement: { canClimbWalls: true },

    specials: {
      1: {
        id: "spawn_drones",
        name: "Prole",
        cost: { energy: 20 },
        cooldown: 3,
        count: 2,
        effect: "Só energia: libera 2 drones (máx. 4 no total, fora + guardados) que orbitam e atiram com o dano da arma da configuração Y. Drone novo custa o dobro da skill 1 comum; drone guardado dentro do Teacher sai por metade.",
        placeholder: { shape: "diamond", tint: "panels" }
      },
      2: {
        id: "fury_hive",
        name: "Fúria da Colmeia",
        cooldown: 10,
        duration: 5,
        effect: "Dobra a cadência de tiro atual e a velocidade de movimento por um tempo."
      }
    }
  },

  Stinger: {
    id: "Stinger",
    name: "Stinger",
    accepts: "glandulas",
    sprites: {
      front: "sprites/actors/mechs/Hornet Front.png",
      back: "sprites/actors/mechs/Hornet Back.png",
      frontMask: "sprites/actors/mechs/Hornet Front.mask.png",
      backMask: "sprites/actors/mechs/Hornet Back.mask.png"
    },
    cloneSprites: {
      front: "sprites/actors/mechs/Hornet Front.png",
      back: "sprites/actors/mechs/Hornet Back.png"
    },
    hp: 1300, speed: 4.7, damage: 23, rate: 0.26,
    difficulty: "normal", energy: 130,
    size: { w: 1, h: 1 },

    tags: ["light", "fast", "biologic", "melee"],

    configs: [
      { letter: "A", name: "Interceptor de Vespas", slots: 2, weaponSize: ["S", "M"], weaponKind: ["ranged", "melee"], fireMode: "simultaneous", bonus: { spd: 1.15, fireRate: 1.2, cloneLife: 1.3 } },
      { letter: "B", name: "Assalto Leve", slots: 2, weaponSize: ["S"], weaponKind: ["ranged", "melee"], fireMode: "simultaneous", bonus: { spd: 1.25, fireRate: 1.35, reloadSpd: 1.25, cloneDmg: 1.2 } }
    ],

    movement: { flies: true },

    specials: {
      1: {
        id: "bait_clone",
        name: "Isca Viva",
        cooldown: 8,
        effect: "Cria um clone que foge do jogador, atrai inimigos e explode ao morrer causando dano em área."
      },
      2: {
        id: "swarm_clones",
        name: "Enxame de Vespas",
        cooldown: 12,
        count: 3,
        effect: "Cria 3 clones que atacam os inimigos causando metade do dano do jogador."
      }
    }
  },

  Islander: {
    id: "Islander",
    name: "Islander",
    accepts: "glandulas",
    sprites: {
      front: "sprites/actors/mechs/Sentinel1 Front.png",
      back: "sprites/actors/mechs/Sentinel1 Back.png",
      frontMask: "sprites/actors/mechs/Sentinel1 Front.mask.png",
      backMask: "sprites/actors/mechs/Sentinel1 Back.mask.png",
      grownFront: "sprites/actors/mechs/Sentinel2 Front.png",
      grownBack: "sprites/actors/mechs/Sentinel2 Back.png",
      grownFrontMask: "sprites/actors/mechs/Sentinel2 Front.mask.png",
      grownBackMask: "sprites/actors/mechs/Sentinel2 Back.mask.png"
    },
    hp: 2200, speed: 3.2, damage: 26, rate: 0.42,
    difficulty: "low", energy: 200,
    size: { w: 2, h: 2 },
    grown: { hp: 8000, size: { w: 4, h: 4 } },

    tags: ["heavy", "tank", "armor", "spikes"],

    configs: [
      { letter: "A", name: "Bastião Médio", slots: 2, weaponSize: ["S", "M"], weaponKind: ["ranged", "melee"], fireMode: "simultaneous", autoForm: "small", bonus: { dmg: 1.1, hp: 1.15, knockback: 1.2 } },
      { letter: "B", name: "Titã Duplo", slots: 2, weaponSize: ["M", "L"], weaponKind: ["ranged", "melee"], fireMode: "simultaneous", autoForm: "grown", bonus: { dmg: 1.25, hp: 1.4, fireRate: 0.85 } },
      { letter: "Y", name: "Arma de Cerco", slots: 1, weaponSize: ["X"], weaponKind: ["ranged"], fireMode: "single", manualOnly: true, bonus: { dmg: 1.5 } }
    ],

    specials: {
      1: {
        id: "pacify",
        name: "Sopro Pacificador",
        cooldown: 12,
        maxTargets: 5,
        effect: "Até 5 inimigos próximos ficam passivos. Só voltam a atacar se forem atacados."
      },
      2: {
        id: "grow",
        name: "Crescimento",
        cooldown: 16,
        duration: 10,
        effect: "Dobra de tamanho, ganha HP extra e vira uma torre viva."
      }
    }
  }
  ,

  Opressor: {
    id: "Opressor",
    name: "Opressor",
    accepts: "mix",
    sprites: {
      front: "sprites/actors/mechs/Witch Front.png",
      back: "sprites/actors/mechs/Witch Back.png",
      frontMask: "sprites/actors/mechs/Witch Front.mask.png",
      backMask: "sprites/actors/mechs/Witch Back.mask.png"
    },
    hp: 1800, speed: 4.4, damage: 18, rate: 0.2,
    difficulty: "high", energy: 250,
    size: { w: 1, h: 1 },
    tags: ["tech", "energy", "area", "support"],
    // Identidade (Ygor 2026-12-24): mecha de energia (tem escudo) da
    // facção robótica (robôs autômatos/IAs). Registro apenas — sistema
    // de facções não reestruturado agora.
    faction: "robotica",
    energyMech: true,
    // Passiva (Ygor 2026-12-24): após um abate, o primeiro tiro de cada
    // arma de tiro da config atual sai com +300% de tiro múltiplo
    // (carga por arma, consumida ao atirar; chakram não recebe).
    passive: {
      id: "multishot_on_kill",
      name: "Primeiro tiro multiplicado",
      multishotPct: 300,
      effect: "Após um abate, o primeiro tiro de cada arma da configuração atual ganha +300% de tiro múltiplo."
    },
    configs: [
      { letter: "A", name: "Três Braços", slots: 3, weaponSize: ["S"], weaponKind: ["ranged", "melee"], fireMode: "simultaneous", bonus: {} },
      { letter: "B", name: "Opressão", slots: 3, weaponSize: ["S", "M"], weaponKind: ["ranged", "melee"], fireMode: "cycle", bonus: { dmg: 1.2, fireRate: 0.91, pierce: 1, spread: 1.8 } },
      { letter: "X", name: "Chakrams Exaltados", slots: 0, weaponSize: [], weaponKind: [], fireMode: "chakram", bonus: {} }
    ],
    specials: {
      1: { id: "buff_pill", name: "Pill de Buff", cooldown: 5,
        effect: "Tap: buff selecionado (calor/frio/recuperação). Hold: troca a seleção." },
      2: { id: "buff_spin", name: "Giro de Buffs", cooldown: 20,
        effect: "Dobra o tempo dos buffs; duplicatas viram auras." },
      3: { id: "death_spin", name: "Giro Mortal", cooldown: 30,
        effect: "Salta girando; mortos viram escravos que levam carcaças à barcaça." }
    }
  }
};

export const DEFAULT_MECH = "Teacher";
export const MECH_IDS = Object.keys(MECHS);

export const MECH_CONFIGS = Object.fromEntries(
  MECH_IDS.map(id => [id, MECHS[id].configs])
);

export const PILOT_CONFIG = {
  name: "Piloto",
  slots: 1,
  weaponSize: ["S"],
  weaponKind: ["ranged", "melee"],
  bonus: { dmg: 0.8, fireRate: 0.9, reloadSpd: 0.9 },
  tags: ["pilot", "light", "support"]
};

// Aceita "juggler", "Juggler", "JUGGLER"...
export function getMech(mechId) {
  if (!mechId) return null;
  if (MECHS[mechId]) return MECHS[mechId];
  const key = MECH_IDS.find(id => id.toLowerCase() === String(mechId).toLowerCase());
  return key ? MECHS[key] : null;
}

export function normalizeMechId(mechId) {
  return getMech(mechId)?.id ?? DEFAULT_MECH;
}

export function getMechConfig(mechId, index = 0) {
  const mech = getMech(mechId) || MECHS[DEFAULT_MECH];
  const list = mech?.configs || [];
  if (!list.length) return null;
  const safeIndex = ((index % list.length) + list.length) % list.length;
  return list[safeIndex];
}

// ========== HELPERS DE TAGS PARA UPGRADES ==========
export function getAllTags(mechType, weaponIds) {
  const mechTags = getMech(mechType)?.tags || [];
  return new Set([...mechTags, ...getWeaponTags(weaponIds)]);
}

export function upgradeCompatible(upgrade, mechType, weaponIds) {
  if (!upgrade.tags || upgrade.tags.length === 0) return true;
  const all = getAllTags(mechType, weaponIds);
  return upgrade.tags.some(tag => all.has(tag));
}

// ===== Progressão / energia (v0.192) =====
export const SKILL_COSTS = { 1: 10, 2: 25, 3: 50 };
export const SKILL_REPEAT_MULT = [1, 1, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.5, 3, 3.5];
// Curva barata (Ygor 2026-12-25): nível 1 com 100, +50 por nível
// (era 1000 + 500*level — material demais até o primeiro nível).
export const xpForNextLevel = level => level >= 10 ? Infinity : 100 + 50 * level;
export const attrPctForLevel = level => level >= 9 ? 1 : level >= 6 ? 0.75 : level >= 3 ? 0.5 : 0.25;
export const skillUnlockLevel = n => ({ 1: 1, 2: 4, 3: 7 })[n] ?? 99;
export const configUnlockLevel = letter => ({ A: 2, B: 5, Y: 8, X: 10 })[letter] ?? 2;
export function skillEnergyCost(n, repeatCount = 0, mechType = null, baseOverride = null) {
  const mult = SKILL_REPEAT_MULT[Math.min(repeatCount, SKILL_REPEAT_MULT.length - 1)];
  // Prole (Teacher, skill 1): sem custo de material/carcaças (Ygor
  // 2026-12-28); só energia, com a base dobrada (10 -> 20) e o
  // multiplicador de repetição aplicado sobre essa base dobrada.
  const base = baseOverride ?? (SKILL_COSTS[n] || 10) * (mechType === "Teacher" && n === 1 ? 2 : 1);
  return Math.ceil(base * mult);
}

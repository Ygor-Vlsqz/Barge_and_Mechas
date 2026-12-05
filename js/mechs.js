// Definições dos mechas. As chaves são iguais às usadas no game.js e no lobby.
export const MECHS = {
  Juggler: {
    id: "Juggler",
    name: "Juggler",
    sprites: {
      front: "sprites/actors/mechs/Aegis Front.png",
      back: "sprites/actors/mechs/Aegis Back.png",
      frontMask: "sprites/actors/mechs/Aegis Front.mask.png",
      backMask: "sprites/actors/mechs/Aegis Back.mask.png"
    },
    hp: 2200, speed: 3.6, damage: 20, rate: 0.11,
    size: { w: 3, h: 3 },

    tags: ["heavy", "tank", "armor"],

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
      }
    }
  },

  Roamer: {
    id: "Roamer",
    name: "Roamer",
    sprites: {
      front: "sprites/actors/mechs/Ace Front.png",
      back: "sprites/actors/mechs/Ace Back.png",
      frontMask: "sprites/actors/mechs/Ace Front.mask.png",
      backMask: "sprites/actors/mechs/Ace Back.mask.png"
    },
    hp: 2000, speed: 7.2, damage: 18, rate: 0.22,
    size: { w: 1, h: 1 },

    tags: ["light", "fast", "tech"],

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
    sprites: {
      front: "sprites/actors/mechs/Sniper Front.png",
      back: "sprites/actors/mechs/Sniper Back.png",
      frontMask: "sprites/actors/mechs/Sniper Front.mask.png",
      backMask: "sprites/actors/mechs/Sniper Back.mask.png"
    },

    hp: 2100, speed: 5.8, damage: 22, rate: 0.22,
    size: { w: 2, h: 2 },

    tags: ["ranged", "tech", "energy"],

    weapon: { ignoresCover: true },

    specials: {
      1: { id: "jump_and_slam", name: "Salto de impacto", cooldown: 4, effect: "Salta e causa dano na área onde pousa." },
      2: { id: "high_damage_laser", name: "Laser", cooldown: 8, effect: "Dispara um laser de alto dano." }
    }
  },

  Watcher: {
    id: "Watcher",
    name: "Watcher",
    sprites: {
      front: "sprites/actors/mechs/Assault Front.png",
      back: "sprites/actors/mechs/Assault Back.png",
      frontMask: "sprites/actors/mechs/Assault Front.mask.png",
      backMask: "sprites/actors/mechs/Assault Back.mask.png"
    },
    hp: 2400, speed: 4.2, damage: 20, rate: 0.22,
    size: { w: 1, h: 1 },

    tags: ["tech", "ranged", "explosive"],

    movement: { type: "normal" },

    specials: {
      1: { id: "bomb_to_mines", name: "Bomba de minas", cooldown: 7, effect: "Lança uma bomba que se divide em quatro minas." },
      2: { id: "heat_and_heal", name: "Liberação de calor", cooldown: 10, effect: "Causa dano ao redor e recupera a própria vida." }
    }
  },

  Teacher: {
    id: "Teacher",
    name: "Teacher",
    sprites: {
      front: "sprites/actors/mechs/Hive Front.png",
      back: "sprites/actors/mechs/Hive Back.png",
      frontMask: "sprites/actors/mechs/Hive Front.mask.png",
      backMask: "sprites/actors/mechs/Hive Back.mask.png"
    },
    hp: 1500, speed: 3.5, damage: 18, rate: 0.38,
    size: { w: 3, h: 3 },
    range: 0.85,

    tags: ["heavy", "tech", "drone", "support"],

    movement: { canClimbWalls: true },

    specials: {
      1: {
        id: "spawn_drones",
        name: "Prole",
        cost: { material: 50, corpsesValue: 50 },
        cooldown: 3,
        count: 2,
        effect: "Consome material equivalente a 50 e libera 2 drones que orbitam e atiram ao seu redor.",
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
    size: { w: 1, h: 1 },
    
    tags: ["light", "fast", "biologic", "melee"],
    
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
    size: { w: 2, h: 2 },
    grown: { hp: 8000, size: { w: 4, h: 4 } },

    tags: ["heavy", "tank", "armor", "spikes"],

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
};

export const DEFAULT_MECH = "Teacher";
export const MECH_IDS = Object.keys(MECHS);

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

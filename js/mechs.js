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
    }
,
    hp: 2400, speed: 4.2, damage: 20, rate: 0.22,

    movement: { type: "normal" },

    specials: {
      1: { id: "bomb_to_mines", name: "Bomba de minas", cooldown: 7, effect: "Lança uma bomba que se divide em quatro minas." },
      2: { id: "heat_and_heal", name: "Liberação de calor", cooldown: 10, effect: "Causa dano ao redor e recupera a própria vida." }
    }
  }
};

export const DEFAULT_MECH = "Watcher";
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

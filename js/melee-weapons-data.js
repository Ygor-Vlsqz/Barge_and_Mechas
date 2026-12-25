// Armas melee do jogo (js/weapons.js importa e registra no catálogo).
// Criadas a pedido do Ygor em 2026-12-25: 3 de cada um dos 16 tipos
// (48 no total, tamanhos S/M/L variados, nenhuma X nova), incluindo o
// escudo S "loqeador" (guardPct 80) que ele já tinha desenhado.
// Ele pode editar/criar mais no Editor de Armas Melee
// (editor-armas-melee.html): o editor exporta um
// "melee-weapons-data.js" prontinho — basta substituir este arquivo
// pelo exportado (mesmo nome, pasta js/). Também dá pra colar aqui o
// JSON exportado, mantendo o `export default` na frente.
// Formato: { version: 1, weapons: [ { id, name, size: "S|M|L|X",
//   meleeType, faction, dmg, fireRate, reach, arcDeg, parryArcDeg,
//   guardPct, guardReflectPct, knockback, distPct: [perto, meio, longe],
//   guardAngles: { still, walking, guardWalking },
//   sequences: { base: [step], heavy: [], rising: [], falling: [],
//     running: [] } (vazia/ausente = usa a base; formato antigo só
//     com `sequence: [step]` importa como base),
//   step = { n, shape: "arc"|"line"|"triangle"|"circleNear"|"circleFar",
//     sweepStyle: "progressive"|"totalEnd", rotDeg (dirDeg antigo vale
//     como alias), arcDeg, width, reach, centerDist, radius, dmgMult,
//     sweep: "cw"|"ccw", time },
//   throwable: { enabled, returns, onNoReturn, range, dmgMult },
//   special: { trigger, effect, text } } ] }
export default {
  "version": 1,
  "weapons": [
    {
      "id": "faca-violeta-de-pulso",
      "name": "Faca Violeta de Pulso",
      "size": "S",
      "meleeType": "faca",
      "faction": "roboticos",
      "dmg": 42,
      "fireRate": 1.5,
      "reach": 1.2,
      "arcDeg": 60,
      "parryArcDeg": 60,
      "guardPct": 29,
      "guardReflectPct": 0,
      "knockback": 2,
      "distPct": [
        130,
        100,
        70
      ],
      "guardAngles": {
        "still": 60,
        "walking": 40,
        "guardWalking": 80
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 60,
            "width": 0.8,
            "reach": 1.2,
            "dmgMult": 0.9,
            "sweep": "cw",
            "time": 0.5
          },
          {
            "n": 2,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": -15,
            "arcDeg": 60,
            "width": 0.8,
            "reach": 1.2,
            "dmgMult": 1,
            "sweep": "ccw",
            "time": 0.5
          },
          {
            "n": 3,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 60,
            "width": 0.8,
            "reach": 1.2,
            "dmgMult": 1.25,
            "sweep": "cw",
            "time": 0.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "faca-rubra-serrilhada",
      "name": "Faca Rubra Serrilhada",
      "size": "M",
      "meleeType": "faca",
      "faction": "ancestrais",
      "dmg": 62,
      "fireRate": 2,
      "reach": 1.4,
      "arcDeg": 70,
      "parryArcDeg": 55,
      "guardPct": 47,
      "guardReflectPct": 0,
      "knockback": 4,
      "distPct": [
        130,
        100,
        70
      ],
      "guardAngles": {
        "still": 55,
        "walking": 35,
        "guardWalking": 75
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 70,
            "width": 1,
            "reach": 1.4,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1
          },
          {
            "n": 2,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 70,
            "width": 1,
            "reach": 1.4,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "faca-ambar-de-assalto",
      "name": "Faca Âmbar de Assalto",
      "size": "L",
      "meleeType": "faca",
      "faction": "exploradores",
      "dmg": 92,
      "fireRate": 1.5,
      "reach": 1.7,
      "arcDeg": 80,
      "parryArcDeg": 50,
      "guardPct": 65,
      "guardReflectPct": 0,
      "knockback": 6,
      "distPct": [
        130,
        100,
        70
      ],
      "guardAngles": {
        "still": 50,
        "walking": 30,
        "guardWalking": 70
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 80,
            "width": 1.3,
            "reach": 1.7,
            "dmgMult": 1.3,
            "sweep": "cw",
            "time": 1.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "lamina-violeta-leve",
      "name": "Lâmina Violeta Leve",
      "size": "S",
      "meleeType": "lamina-leve",
      "faction": "ancestrais",
      "dmg": 40,
      "fireRate": 1.0,
      "reach": 1.7,
      "arcDeg": 100,
      "parryArcDeg": 40,
      "guardPct": 37,
      "guardReflectPct": 0,
      "knockback": 3,
      "distPct": [
        115,
        100,
        85
      ],
      "guardAngles": {
        "still": 40,
        "walking": 20,
        "guardWalking": 60
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 100,
            "width": 0.8,
            "reach": 1.7,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 0.5
          },
          {
            "n": 2,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 100,
            "width": 0.8,
            "reach": 1.7,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 0.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "lamina-verde-experimental",
      "name": "Lâmina Verde Experimental",
      "size": "M",
      "meleeType": "lamina-leve",
      "faction": "exploradores",
      "dmg": 66,
      "fireRate": 2,
      "reach": 1.9,
      "arcDeg": 110,
      "parryArcDeg": 35,
      "guardPct": 55,
      "guardReflectPct": 0,
      "knockback": 5,
      "distPct": [
        115,
        100,
        85
      ],
      "guardAngles": {
        "still": 35,
        "walking": 15,
        "guardWalking": 55
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 110,
            "width": 1,
            "reach": 1.9,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1
          },
          {
            "n": 2,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": -15,
            "arcDeg": 110,
            "width": 1,
            "reach": 1.9,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "lamina-ambar-cortante",
      "name": "Lâmina Âmbar Cortante",
      "size": "L",
      "meleeType": "lamina-leve",
      "faction": "forasteiros",
      "dmg": 98,
      "fireRate": 3.0,
      "reach": 2.2,
      "arcDeg": 90,
      "parryArcDeg": 45,
      "guardPct": 64,
      "guardReflectPct": 0,
      "knockback": 7,
      "distPct": [
        115,
        100,
        85
      ],
      "guardAngles": {
        "still": 45,
        "walking": 25,
        "guardWalking": 65
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 90,
            "width": 1.3,
            "reach": 2.2,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1.5
          },
          {
            "n": 2,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 90,
            "width": 1.3,
            "reach": 2.2,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "lamina-rubra-pesada",
      "name": "Lâmina Rubra Pesada",
      "size": "S",
      "meleeType": "lamina-pesada",
      "faction": "exploradores",
      "dmg": 52,
      "fireRate": 1.5,
      "reach": 2.2,
      "arcDeg": 140,
      "parryArcDeg": 20,
      "guardPct": 48,
      "guardReflectPct": 0,
      "knockback": 4,
      "distPct": [
        85,
        100,
        115
      ],
      "guardAngles": {
        "still": 20,
        "walking": 0,
        "guardWalking": 40
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 140,
            "width": 0.8,
            "reach": 2.2,
            "dmgMult": 0.9,
            "sweep": "cw",
            "time": 0.5
          },
          {
            "n": 2,
            "shape": "triangle",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 140,
            "width": 0.8,
            "reach": 2.2,
            "dmgMult": 1,
            "sweep": "ccw",
            "time": 0.5
          },
          {
            "n": 3,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 140,
            "width": 0.8,
            "reach": 2.2,
            "dmgMult": 1.25,
            "sweep": "cw",
            "time": 0.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "lamina-violeta-de-impacto",
      "name": "Lâmina Violeta de Impacto",
      "size": "M",
      "meleeType": "lamina-pesada",
      "faction": "forasteiros",
      "dmg": 80,
      "fireRate": 2,
      "reach": 2.4,
      "arcDeg": 120,
      "parryArcDeg": 30,
      "guardPct": 57,
      "guardReflectPct": 0,
      "knockback": 6,
      "distPct": [
        85,
        100,
        115
      ],
      "guardAngles": {
        "still": 30,
        "walking": 10,
        "guardWalking": 50
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "triangle",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 120,
            "width": 1,
            "reach": 2.4,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1
          },
          {
            "n": 2,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 120,
            "width": 1,
            "reach": 2.4,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "lamina-escarlate-colossal",
      "name": "Lâmina Escarlate Colossal",
      "size": "L",
      "meleeType": "lamina-pesada",
      "faction": "roboticos",
      "dmg": 128,
      "fireRate": 3.0,
      "reach": 2.7,
      "arcDeg": 130,
      "parryArcDeg": 25,
      "guardPct": 75,
      "guardReflectPct": 0,
      "knockback": 8,
      "distPct": [
        85,
        100,
        115
      ],
      "guardAngles": {
        "still": 25,
        "walking": 5,
        "guardWalking": 45
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 130,
            "width": 1.3,
            "reach": 2.7,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1.5
          },
          {
            "n": 2,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 130,
            "width": 1.3,
            "reach": 2.7,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "espada-violeta-curta",
      "name": "Espada Violeta Curta",
      "size": "S",
      "meleeType": "espada",
      "faction": "forasteiros",
      "dmg": 48,
      "fireRate": 1.0,
      "reach": 2.0,
      "arcDeg": 110,
      "parryArcDeg": 35,
      "guardPct": 39,
      "guardReflectPct": 0,
      "knockback": 3,
      "distPct": [
        100,
        110,
        100
      ],
      "guardAngles": {
        "still": 35,
        "walking": 15,
        "guardWalking": 55
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 110,
            "width": 0.8,
            "reach": 2.0,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 0.5
          },
          {
            "n": 2,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": -15,
            "arcDeg": 110,
            "width": 0.8,
            "reach": 2.0,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 0.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "espada-ambar-de-feixe",
      "name": "Espada Âmbar de Feixe",
      "size": "M",
      "meleeType": "espada",
      "faction": "roboticos",
      "dmg": 74,
      "fireRate": 2,
      "reach": 2.2,
      "arcDeg": 120,
      "parryArcDeg": 30,
      "guardPct": 57,
      "guardReflectPct": 0,
      "knockback": 5,
      "distPct": [
        100,
        110,
        100
      ],
      "guardAngles": {
        "still": 30,
        "walking": 10,
        "guardWalking": 50
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 120,
            "width": 1,
            "reach": 2.2,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1
          },
          {
            "n": 2,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 120,
            "width": 1,
            "reach": 2.2,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "espada-verde-experimental",
      "name": "Espada Verde Experimental",
      "size": "L",
      "meleeType": "espada",
      "faction": "ancestrais",
      "dmg": 112,
      "fireRate": 1.5,
      "reach": 2.5,
      "arcDeg": 130,
      "parryArcDeg": 25,
      "guardPct": 75,
      "guardReflectPct": 0,
      "knockback": 7,
      "distPct": [
        100,
        110,
        100
      ],
      "guardAngles": {
        "still": 25,
        "walking": 5,
        "guardWalking": 45
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 130,
            "width": 1.3,
            "reach": 2.5,
            "dmgMult": 1.3,
            "sweep": "cw",
            "time": 1.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "gancho-violeta-de-tracao",
      "name": "Gancho Violeta de Tração",
      "size": "S",
      "meleeType": "gancho",
      "faction": "roboticos",
      "dmg": 44,
      "fireRate": 1.5,
      "reach": 2.4,
      "arcDeg": 80,
      "parryArcDeg": 50,
      "guardPct": 35,
      "guardReflectPct": 0,
      "knockback": 4,
      "distPct": [
        80,
        100,
        125
      ],
      "guardAngles": {
        "still": 50,
        "walking": 30,
        "guardWalking": 70
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 80,
            "width": 0.8,
            "reach": 2.4,
            "dmgMult": 0.9,
            "sweep": "cw",
            "time": 0.5
          },
          {
            "n": 2,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 80,
            "width": 0.8,
            "reach": 2.4,
            "dmgMult": 1,
            "sweep": "ccw",
            "time": 0.5
          },
          {
            "n": 3,
            "shape": "circleFar",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 80,
            "width": 0.8,
            "reach": 2.4,
            "dmgMult": 1.25,
            "sweep": "cw",
            "time": 0.5,
            "centerDist": 2.4,
            "radius": 1.2
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      },
      "throwable": {
        "enabled": true,
        "returns": true,
        "onNoReturn": "cai",
        "range": 6,
        "dmgMult": 0.6
      }
    },
    {
      "id": "gancho-rubro-de-arrasto",
      "name": "Gancho Rubro de Arrasto",
      "size": "M",
      "meleeType": "gancho",
      "faction": "ancestrais",
      "dmg": 68,
      "fireRate": 2,
      "reach": 2.6,
      "arcDeg": 90,
      "parryArcDeg": 45,
      "guardPct": 53,
      "guardReflectPct": 0,
      "knockback": 6,
      "distPct": [
        80,
        100,
        125
      ],
      "guardAngles": {
        "still": 45,
        "walking": 25,
        "guardWalking": 65
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 90,
            "width": 1,
            "reach": 2.6,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1
          },
          {
            "n": 2,
            "shape": "circleFar",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 90,
            "width": 1,
            "reach": 2.6,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1,
            "centerDist": 2.6,
            "radius": 1.3
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "gancho-ambar-de-cerco",
      "name": "Gancho Âmbar de Cerco",
      "size": "L",
      "meleeType": "gancho",
      "faction": "exploradores",
      "dmg": 104,
      "fireRate": 3.0,
      "reach": 2.9,
      "arcDeg": 70,
      "parryArcDeg": 55,
      "guardPct": 62,
      "guardReflectPct": 0,
      "knockback": 8,
      "distPct": [
        80,
        100,
        125
      ],
      "guardAngles": {
        "still": 55,
        "walking": 35,
        "guardWalking": 75
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "circleFar",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 70,
            "width": 1.3,
            "reach": 2.9,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1.5,
            "centerDist": 2.9,
            "radius": 1.45
          },
          {
            "n": 2,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": -15,
            "arcDeg": 70,
            "width": 1.3,
            "reach": 2.9,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      },
      "throwable": {
        "enabled": true,
        "returns": true,
        "onNoReturn": "cai",
        "range": 10,
        "dmgMult": 0.6
      }
    },
    {
      "id": "disco-violeta-arremessavel",
      "name": "Disco Violeta Arremessável",
      "size": "S",
      "meleeType": "arremesso",
      "faction": "ancestrais",
      "dmg": 38,
      "fireRate": 1.0,
      "reach": 1.8,
      "arcDeg": 70,
      "parryArcDeg": 55,
      "guardPct": 33,
      "guardReflectPct": 0,
      "knockback": 3,
      "distPct": [
        70,
        90,
        120
      ],
      "guardAngles": {
        "still": 55,
        "walking": 35,
        "guardWalking": 75
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "circleFar",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 70,
            "width": 0.8,
            "reach": 1.8,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 0.5,
            "centerDist": 1.8,
            "radius": 0.9
          },
          {
            "n": 2,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 70,
            "width": 0.8,
            "reach": 1.8,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 0.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      },
      "throwable": {
        "enabled": true,
        "returns": true,
        "onNoReturn": "cai",
        "range": 6,
        "dmgMult": 0.8
      }
    },
    {
      "id": "bumerangue-rubro-de-pellets",
      "name": "Bumerangue Rubro de Pellets",
      "size": "M",
      "meleeType": "arremesso",
      "faction": "exploradores",
      "dmg": 60,
      "fireRate": 2,
      "reach": 2.0,
      "arcDeg": 50,
      "parryArcDeg": 65,
      "guardPct": 42,
      "guardReflectPct": 0,
      "knockback": 5,
      "distPct": [
        70,
        90,
        120
      ],
      "guardAngles": {
        "still": 65,
        "walking": 45,
        "guardWalking": 85
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 50,
            "width": 1,
            "reach": 2.0,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1
          },
          {
            "n": 2,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": -15,
            "arcDeg": 50,
            "width": 1,
            "reach": 2.0,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      },
      "throwable": {
        "enabled": true,
        "returns": true,
        "onNoReturn": "cai",
        "range": 8,
        "dmgMult": 0.8
      }
    },
    {
      "id": "chakram-ambar-de-cerco",
      "name": "Chakram Âmbar de Cerco",
      "size": "L",
      "meleeType": "arremesso",
      "faction": "forasteiros",
      "dmg": 96,
      "fireRate": 3.0,
      "reach": 2.3,
      "arcDeg": 60,
      "parryArcDeg": 60,
      "guardPct": 60,
      "guardReflectPct": 0,
      "knockback": 7,
      "distPct": [
        70,
        90,
        120
      ],
      "guardAngles": {
        "still": 60,
        "walking": 40,
        "guardWalking": 80
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 60,
            "width": 1.3,
            "reach": 2.3,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1.5
          },
          {
            "n": 2,
            "shape": "circleFar",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 60,
            "width": 1.3,
            "reach": 2.3,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1.5,
            "centerDist": 2.3,
            "radius": 1.15
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      },
      "throwable": {
        "enabled": true,
        "returns": false,
        "onNoReturn": "cai",
        "range": 10,
        "dmgMult": 0.8
      }
    },
    {
      "id": "lanca-violeta-curta",
      "name": "Lança Violeta Curta",
      "size": "S",
      "meleeType": "lanca",
      "faction": "exploradores",
      "dmg": 46,
      "fireRate": 1.5,
      "reach": 3.2,
      "arcDeg": 40,
      "parryArcDeg": 70,
      "guardPct": 37,
      "guardReflectPct": 0,
      "knockback": 4,
      "distPct": [
        60,
        90,
        130
      ],
      "guardAngles": {
        "still": 70,
        "walking": 50,
        "guardWalking": 90
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 40,
            "width": 0.8,
            "reach": 3.2,
            "dmgMult": 0.9,
            "sweep": "cw",
            "time": 0.5
          },
          {
            "n": 2,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": -15,
            "arcDeg": 40,
            "width": 0.8,
            "reach": 3.2,
            "dmgMult": 1,
            "sweep": "ccw",
            "time": 0.5
          },
          {
            "n": 3,
            "shape": "triangle",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 40,
            "width": 0.8,
            "reach": 3.2,
            "dmgMult": 1.25,
            "sweep": "cw",
            "time": 0.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "lanca-verde-experimental",
      "name": "Lança Verde Experimental",
      "size": "M",
      "meleeType": "lanca",
      "faction": "forasteiros",
      "dmg": 72,
      "fireRate": 2,
      "reach": 3.4,
      "arcDeg": 50,
      "parryArcDeg": 65,
      "guardPct": 55,
      "guardReflectPct": 0,
      "knockback": 6,
      "distPct": [
        60,
        90,
        130
      ],
      "guardAngles": {
        "still": 65,
        "walking": 45,
        "guardWalking": 85
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 50,
            "width": 1,
            "reach": 3.4,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1
          },
          {
            "n": 2,
            "shape": "triangle",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 50,
            "width": 1,
            "reach": 3.4,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "lanca-ambar-de-feixe",
      "name": "Lança Âmbar de Feixe",
      "size": "L",
      "meleeType": "lanca",
      "faction": "roboticos",
      "dmg": 118,
      "fireRate": 1.5,
      "reach": 3.7,
      "arcDeg": 60,
      "parryArcDeg": 60,
      "guardPct": 73,
      "guardReflectPct": 0,
      "knockback": 8,
      "distPct": [
        60,
        90,
        130
      ],
      "guardAngles": {
        "still": 60,
        "walking": 40,
        "guardWalking": 80
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "triangle",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 60,
            "width": 1.3,
            "reach": 3.7,
            "dmgMult": 1.3,
            "sweep": "cw",
            "time": 1.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "arcDeg": 90,
      "distPct": [
        100,
        80,
        60
      ],
      "dmg": 40,
      "faction": "exploradores",
      "fireRate": 1,
      "guardAngles": {
        "guardWalking": 200,
        "still": 180,
        "walking": 160
      },
      "guardPct": 80,
      "guardReflectPct": 0,
      "knockback": 1,
      "meleeType": "escudo",
      "name": "loqeador",
      "parryArcDeg": 180,
      "reach": 1.5,
      "sequence": [
        {
          "arcDeg": 90,
          "dirDeg": 0,
          "dmgMult": 1,
          "reach": 1,
          "shape": "line",
          "sweep": "cw",
          "time": 1,
          "width": 2
        }
      ],
      "size": "S",
      "special": {
        "effect": "",
        "text": "",
        "trigger": "nenhum"
      },
      "throwable": {
        "dmgMult": 0.5,
        "enabled": true,
        "onNoReturn": "cai",
        "range": 2,
        "returns": true
      }
    },
    {
      "id": "escudo-rubro-de-impacto",
      "name": "Escudo Rubro de Impacto",
      "size": "M",
      "meleeType": "escudo",
      "faction": "roboticos",
      "dmg": 58,
      "fireRate": 2,
      "reach": 1.6,
      "arcDeg": 100,
      "parryArcDeg": 40,
      "guardPct": 85,
      "guardReflectPct": 0,
      "knockback": 7,
      "distPct": [
        110,
        100,
        80
      ],
      "guardAngles": {
        "still": 40,
        "walking": 20,
        "guardWalking": 60
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "circleNear",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 100,
            "width": 1,
            "reach": 1.6,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1,
            "centerDist": 0.8,
            "radius": 0.8
          },
          {
            "n": 2,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 100,
            "width": 1,
            "reach": 1.6,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "escudo-violeta-de-energia",
      "name": "Escudo Violeta de Energia",
      "size": "L",
      "meleeType": "escudo",
      "faction": "forasteiros",
      "dmg": 90,
      "fireRate": 3.0,
      "reach": 1.9,
      "arcDeg": 80,
      "parryArcDeg": 50,
      "guardPct": 92,
      "guardReflectPct": 0,
      "knockback": 9,
      "distPct": [
        110,
        100,
        80
      ],
      "guardAngles": {
        "still": 50,
        "walking": 30,
        "guardWalking": 70
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 80,
            "width": 1.3,
            "reach": 1.9,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1.5
          },
          {
            "n": 2,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 80,
            "width": 1.3,
            "reach": 1.9,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      },
      "throwable": {
        "enabled": true,
        "returns": true,
        "onNoReturn": "cai",
        "range": 10,
        "dmgMult": 0.6
      }
    },
    {
      "id": "baioneta-violeta",
      "name": "Baioneta Violeta",
      "size": "S",
      "meleeType": "baioneta",
      "faction": "roboticos",
      "dmg": 44,
      "fireRate": 1.5,
      "reach": 2.2,
      "arcDeg": 55,
      "parryArcDeg": 62,
      "guardPct": 43,
      "guardReflectPct": 0,
      "knockback": 3,
      "distPct": [
        75,
        100,
        120
      ],
      "guardAngles": {
        "still": 62,
        "walking": 42,
        "guardWalking": 82
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 55,
            "width": 0.8,
            "reach": 2.2,
            "dmgMult": 0.9,
            "sweep": "cw",
            "time": 0.5
          },
          {
            "n": 2,
            "shape": "triangle",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 55,
            "width": 0.8,
            "reach": 2.2,
            "dmgMult": 1,
            "sweep": "ccw",
            "time": 0.5
          },
          {
            "n": 3,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": 15,
            "arcDeg": 55,
            "width": 0.8,
            "reach": 2.2,
            "dmgMult": 1.25,
            "sweep": "cw",
            "time": 0.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "baioneta-rubra-de-pellets",
      "name": "Baioneta Rubra de Pellets",
      "size": "M",
      "meleeType": "baioneta",
      "faction": "ancestrais",
      "dmg": 68,
      "fireRate": 2,
      "reach": 2.4,
      "arcDeg": 35,
      "parryArcDeg": 72,
      "guardPct": 52,
      "guardReflectPct": 0,
      "knockback": 5,
      "distPct": [
        75,
        100,
        120
      ],
      "guardAngles": {
        "still": 72,
        "walking": 52,
        "guardWalking": 92
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "triangle",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 35,
            "width": 1,
            "reach": 2.4,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1
          },
          {
            "n": 2,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": -15,
            "arcDeg": 35,
            "width": 1,
            "reach": 2.4,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "baioneta-ambar-longa",
      "name": "Baioneta Âmbar Longa",
      "size": "L",
      "meleeType": "baioneta",
      "faction": "exploradores",
      "dmg": 102,
      "fireRate": 3.0,
      "reach": 2.7,
      "arcDeg": 45,
      "parryArcDeg": 67,
      "guardPct": 70,
      "guardReflectPct": 0,
      "knockback": 7,
      "distPct": [
        75,
        100,
        120
      ],
      "guardAngles": {
        "still": 67,
        "walking": 47,
        "guardWalking": 87
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 45,
            "width": 1.3,
            "reach": 2.7,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1.5
          },
          {
            "n": 2,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": -15,
            "arcDeg": 45,
            "width": 1.3,
            "reach": 2.7,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "chave-violeta-de-plasma",
      "name": "Chave Violeta de Plasma",
      "size": "S",
      "meleeType": "ferramental",
      "faction": "ancestrais",
      "dmg": 40,
      "fireRate": 1.0,
      "reach": 1.8,
      "arcDeg": 80,
      "parryArcDeg": 50,
      "guardPct": 40,
      "guardReflectPct": 0,
      "knockback": 3,
      "distPct": [
        100,
        100,
        100
      ],
      "guardAngles": {
        "still": 50,
        "walking": 30,
        "guardWalking": 70
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 80,
            "width": 0.8,
            "reach": 1.8,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 0.5
          },
          {
            "n": 2,
            "shape": "circleNear",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 80,
            "width": 0.8,
            "reach": 1.8,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 0.5,
            "centerDist": 0.9,
            "radius": 0.9
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "serra-verde-experimental",
      "name": "Serra Verde Experimental",
      "size": "M",
      "meleeType": "ferramental",
      "faction": "exploradores",
      "dmg": 66,
      "fireRate": 2,
      "reach": 2.0,
      "arcDeg": 90,
      "parryArcDeg": 45,
      "guardPct": 58,
      "guardReflectPct": 0,
      "knockback": 5,
      "distPct": [
        100,
        100,
        100
      ],
      "guardAngles": {
        "still": 45,
        "walking": 25,
        "guardWalking": 65
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "circleNear",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 90,
            "width": 1,
            "reach": 2.0,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1,
            "centerDist": 1.0,
            "radius": 1.0
          },
          {
            "n": 2,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": -15,
            "arcDeg": 90,
            "width": 1,
            "reach": 2.0,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "broca-ambar-industrial",
      "name": "Broca Âmbar Industrial",
      "size": "L",
      "meleeType": "ferramental",
      "faction": "forasteiros",
      "dmg": 108,
      "fireRate": 1.5,
      "reach": 2.3,
      "arcDeg": 100,
      "parryArcDeg": 40,
      "guardPct": 76,
      "guardReflectPct": 0,
      "knockback": 7,
      "distPct": [
        100,
        100,
        100
      ],
      "guardAngles": {
        "still": 40,
        "walking": 20,
        "guardWalking": 60
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 100,
            "width": 1.3,
            "reach": 2.3,
            "dmgMult": 1.3,
            "sweep": "cw",
            "time": 1.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "machadinha-rubra",
      "name": "Machadinha Rubra",
      "size": "S",
      "meleeType": "machado",
      "faction": "exploradores",
      "dmg": 50,
      "fireRate": 1.5,
      "reach": 2.0,
      "arcDeg": 110,
      "parryArcDeg": 35,
      "guardPct": 42,
      "guardReflectPct": 0,
      "knockback": 4,
      "distPct": [
        85,
        105,
        115
      ],
      "guardAngles": {
        "still": 35,
        "walking": 15,
        "guardWalking": 55
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 110,
            "width": 0.8,
            "reach": 2.0,
            "dmgMult": 0.9,
            "sweep": "cw",
            "time": 0.5
          },
          {
            "n": 2,
            "shape": "triangle",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 110,
            "width": 0.8,
            "reach": 2.0,
            "dmgMult": 1,
            "sweep": "ccw",
            "time": 0.5
          },
          {
            "n": 3,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 110,
            "width": 0.8,
            "reach": 2.0,
            "dmgMult": 1.25,
            "sweep": "cw",
            "time": 0.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "machado-violeta-de-energia",
      "name": "Machado Violeta de Energia",
      "size": "M",
      "meleeType": "machado",
      "faction": "forasteiros",
      "dmg": 82,
      "fireRate": 2,
      "reach": 2.2,
      "arcDeg": 120,
      "parryArcDeg": 30,
      "guardPct": 60,
      "guardReflectPct": 0,
      "knockback": 6,
      "distPct": [
        85,
        105,
        115
      ],
      "guardAngles": {
        "still": 30,
        "walking": 10,
        "guardWalking": 50
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "triangle",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 120,
            "width": 1,
            "reach": 2.2,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1
          },
          {
            "n": 2,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 120,
            "width": 1,
            "reach": 2.2,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "machado-escarlate-de-cerco",
      "name": "Machado Escarlate de Cerco",
      "size": "L",
      "meleeType": "machado",
      "faction": "roboticos",
      "dmg": 132,
      "fireRate": 3.0,
      "reach": 2.5,
      "arcDeg": 100,
      "parryArcDeg": 40,
      "guardPct": 69,
      "guardReflectPct": 0,
      "knockback": 8,
      "distPct": [
        85,
        105,
        115
      ],
      "guardAngles": {
        "still": 40,
        "walking": 20,
        "guardWalking": 60
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 100,
            "width": 1.3,
            "reach": 2.5,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1.5
          },
          {
            "n": 2,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 100,
            "width": 1.3,
            "reach": 2.5,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "perfurador-violeta",
      "name": "Perfurador Violeta",
      "size": "S",
      "meleeType": "perfurador",
      "faction": "forasteiros",
      "dmg": 46,
      "fireRate": 1.0,
      "reach": 2.4,
      "arcDeg": 50,
      "parryArcDeg": 65,
      "guardPct": 38,
      "guardReflectPct": 0,
      "knockback": 3,
      "distPct": [
        70,
        100,
        125
      ],
      "guardAngles": {
        "still": 65,
        "walking": 45,
        "guardWalking": 85
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 50,
            "width": 0.8,
            "reach": 2.4,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 0.5
          },
          {
            "n": 2,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": -15,
            "arcDeg": 50,
            "width": 0.8,
            "reach": 2.4,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 0.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "perfurador-verde-experimental",
      "name": "Perfurador Verde Experimental",
      "size": "M",
      "meleeType": "perfurador",
      "faction": "roboticos",
      "dmg": 74,
      "fireRate": 2,
      "reach": 2.6,
      "arcDeg": 30,
      "parryArcDeg": 75,
      "guardPct": 47,
      "guardReflectPct": 0,
      "knockback": 5,
      "distPct": [
        70,
        100,
        125
      ],
      "guardAngles": {
        "still": 75,
        "walking": 55,
        "guardWalking": 95
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 30,
            "width": 1,
            "reach": 2.6,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1
          },
          {
            "n": 2,
            "shape": "triangle",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 30,
            "width": 1,
            "reach": 2.6,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "perfurador-ambar-de-feixe",
      "name": "Perfurador Âmbar de Feixe",
      "size": "L",
      "meleeType": "perfurador",
      "faction": "ancestrais",
      "dmg": 116,
      "fireRate": 3.0,
      "reach": 2.9,
      "arcDeg": 40,
      "parryArcDeg": 70,
      "guardPct": 65,
      "guardReflectPct": 0,
      "knockback": 7,
      "distPct": [
        70,
        100,
        125
      ],
      "guardAngles": {
        "still": 70,
        "walking": 50,
        "guardWalking": 90
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "triangle",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 40,
            "width": 1.3,
            "reach": 2.9,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1.5
          },
          {
            "n": 2,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": -15,
            "arcDeg": 40,
            "width": 1.3,
            "reach": 2.9,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "espinhos-rubros",
      "name": "Espinhos Rubros",
      "size": "S",
      "meleeType": "espinhos",
      "faction": "roboticos",
      "dmg": 42,
      "fireRate": 1.5,
      "reach": 1.6,
      "arcDeg": 130,
      "parryArcDeg": 25,
      "guardPct": 45,
      "guardReflectPct": 0,
      "knockback": 3,
      "distPct": [
        120,
        100,
        80
      ],
      "guardAngles": {
        "still": 25,
        "walking": 5,
        "guardWalking": 45
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "circleNear",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 130,
            "width": 0.8,
            "reach": 1.6,
            "dmgMult": 0.9,
            "sweep": "cw",
            "time": 0.5,
            "centerDist": 0.8,
            "radius": 0.8
          },
          {
            "n": 2,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 130,
            "width": 0.8,
            "reach": 1.6,
            "dmgMult": 1,
            "sweep": "ccw",
            "time": 0.5
          },
          {
            "n": 3,
            "shape": "circleNear",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 130,
            "width": 0.8,
            "reach": 1.6,
            "dmgMult": 1.25,
            "sweep": "cw",
            "time": 0.5,
            "centerDist": 0.8,
            "radius": 0.8
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "coroa-violeta-de-espinhos",
      "name": "Coroa Violeta de Espinhos",
      "size": "M",
      "meleeType": "espinhos",
      "faction": "ancestrais",
      "dmg": 68,
      "fireRate": 2,
      "reach": 1.8,
      "arcDeg": 140,
      "parryArcDeg": 20,
      "guardPct": 63,
      "guardReflectPct": 0,
      "knockback": 5,
      "distPct": [
        120,
        100,
        80
      ],
      "guardAngles": {
        "still": 20,
        "walking": 0,
        "guardWalking": 40
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 140,
            "width": 1,
            "reach": 1.8,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1
          },
          {
            "n": 2,
            "shape": "circleNear",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 140,
            "width": 1,
            "reach": 1.8,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1,
            "centerDist": 0.9,
            "radius": 0.9
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "manto-escarlate-de-espinhos",
      "name": "Manto Escarlate de Espinhos",
      "size": "L",
      "meleeType": "espinhos",
      "faction": "exploradores",
      "dmg": 100,
      "fireRate": 1.5,
      "reach": 2.1,
      "arcDeg": 150,
      "parryArcDeg": 15,
      "guardPct": 81,
      "guardReflectPct": 0,
      "knockback": 7,
      "distPct": [
        120,
        100,
        80
      ],
      "guardAngles": {
        "still": 15,
        "walking": 0,
        "guardWalking": 35
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "circleNear",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 150,
            "width": 1.3,
            "reach": 2.1,
            "dmgMult": 1.3,
            "sweep": "cw",
            "time": 1.5,
            "centerDist": 1.05,
            "radius": 1.05
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "soqueiras-violetas",
      "name": "Soqueiras Violetas",
      "size": "S",
      "meleeType": "soqueiras",
      "faction": "ancestrais",
      "dmg": 44,
      "fireRate": 1.0,
      "reach": 1.1,
      "arcDeg": 80,
      "parryArcDeg": 50,
      "guardPct": 35,
      "guardReflectPct": 0,
      "knockback": 4,
      "distPct": [
        135,
        100,
        65
      ],
      "guardAngles": {
        "still": 50,
        "walking": 30,
        "guardWalking": 70
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 80,
            "width": 0.8,
            "reach": 1.1,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 0.5
          },
          {
            "n": 2,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 80,
            "width": 0.8,
            "reach": 1.1,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 0.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "soqueiras-rubras-de-pellets",
      "name": "Soqueiras Rubras de Pellets",
      "size": "M",
      "meleeType": "soqueiras",
      "faction": "exploradores",
      "dmg": 70,
      "fireRate": 2,
      "reach": 1.3,
      "arcDeg": 90,
      "parryArcDeg": 45,
      "guardPct": 53,
      "guardReflectPct": 0,
      "knockback": 6,
      "distPct": [
        135,
        100,
        65
      ],
      "guardAngles": {
        "still": 45,
        "walking": 25,
        "guardWalking": 65
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 90,
            "width": 1,
            "reach": 1.3,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1
          },
          {
            "n": 2,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": -15,
            "arcDeg": 90,
            "width": 1,
            "reach": 1.3,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "punhos-ambar-de-impacto",
      "name": "Punhos Âmbar de Impacto",
      "size": "L",
      "meleeType": "soqueiras",
      "faction": "forasteiros",
      "dmg": 106,
      "fireRate": 3.0,
      "reach": 1.6,
      "arcDeg": 70,
      "parryArcDeg": 55,
      "guardPct": 62,
      "guardReflectPct": 0,
      "knockback": 8,
      "distPct": [
        135,
        100,
        65
      ],
      "guardAngles": {
        "still": 55,
        "walking": 35,
        "guardWalking": 75
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 70,
            "width": 1.3,
            "reach": 1.6,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1.5
          },
          {
            "n": 2,
            "shape": "line",
            "sweepStyle": "progressive",
            "rotDeg": -15,
            "arcDeg": 70,
            "width": 1.3,
            "reach": 1.6,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "martelo-violeta-de-pulso",
      "name": "Martelo Violeta de Pulso",
      "size": "S",
      "meleeType": "martelos",
      "faction": "exploradores",
      "dmg": 52,
      "fireRate": 1.5,
      "reach": 2.0,
      "arcDeg": 150,
      "parryArcDeg": 15,
      "guardPct": 48,
      "guardReflectPct": 0,
      "knockback": 5,
      "distPct": [
        80,
        100,
        120
      ],
      "guardAngles": {
        "still": 15,
        "walking": 0,
        "guardWalking": 35
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 150,
            "width": 0.8,
            "reach": 2.0,
            "dmgMult": 0.9,
            "sweep": "cw",
            "time": 0.5
          },
          {
            "n": 2,
            "shape": "circleFar",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 150,
            "width": 0.8,
            "reach": 2.0,
            "dmgMult": 1,
            "sweep": "ccw",
            "time": 0.5,
            "centerDist": 2.0,
            "radius": 1.0
          },
          {
            "n": 3,
            "shape": "triangle",
            "sweepStyle": "progressive",
            "rotDeg": 0,
            "arcDeg": 150,
            "width": 0.8,
            "reach": 2.0,
            "dmgMult": 1.25,
            "sweep": "cw",
            "time": 0.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "martelo-rubro-de-impacto",
      "name": "Martelo Rubro de Impacto",
      "size": "M",
      "meleeType": "martelos",
      "faction": "forasteiros",
      "dmg": 84,
      "fireRate": 2,
      "reach": 2.2,
      "arcDeg": 130,
      "parryArcDeg": 25,
      "guardPct": 57,
      "guardReflectPct": 0,
      "knockback": 7,
      "distPct": [
        80,
        100,
        120
      ],
      "guardAngles": {
        "still": 25,
        "walking": 5,
        "guardWalking": 45
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "circleFar",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 130,
            "width": 1,
            "reach": 2.2,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1,
            "centerDist": 2.2,
            "radius": 1.1
          },
          {
            "n": 2,
            "shape": "triangle",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 130,
            "width": 1,
            "reach": 2.2,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "martelo-ambar-sismico",
      "name": "Martelo Âmbar Sísmico",
      "size": "L",
      "meleeType": "martelos",
      "faction": "roboticos",
      "dmg": 138,
      "fireRate": 3.0,
      "reach": 2.5,
      "arcDeg": 140,
      "parryArcDeg": 20,
      "guardPct": 75,
      "guardReflectPct": 0,
      "knockback": 9,
      "distPct": [
        80,
        100,
        120
      ],
      "guardAngles": {
        "still": 20,
        "walking": 0,
        "guardWalking": 40
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "triangle",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 140,
            "width": 1.3,
            "reach": 2.5,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1.5
          },
          {
            "n": 2,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 140,
            "width": 1.3,
            "reach": 2.5,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "haste-violeta-curta",
      "name": "Haste Violeta Curta",
      "size": "S",
      "meleeType": "hastes",
      "faction": "forasteiros",
      "dmg": 44,
      "fireRate": 1.0,
      "reach": 2.8,
      "arcDeg": 90,
      "parryArcDeg": 45,
      "guardPct": 42,
      "guardReflectPct": 0,
      "knockback": 4,
      "distPct": [
        85,
        110,
        105
      ],
      "guardAngles": {
        "still": 45,
        "walking": 25,
        "guardWalking": 65
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 90,
            "width": 0.8,
            "reach": 2.8,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 0.5
          },
          {
            "n": 2,
            "shape": "circleFar",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 90,
            "width": 0.8,
            "reach": 2.8,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 0.5,
            "centerDist": 2.8,
            "radius": 1.4
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "haste-verde-experimental",
      "name": "Haste Verde Experimental",
      "size": "M",
      "meleeType": "hastes",
      "faction": "roboticos",
      "dmg": 70,
      "fireRate": 2,
      "reach": 3.0,
      "arcDeg": 100,
      "parryArcDeg": 40,
      "guardPct": 60,
      "guardReflectPct": 0,
      "knockback": 6,
      "distPct": [
        85,
        110,
        105
      ],
      "guardAngles": {
        "still": 40,
        "walking": 20,
        "guardWalking": 60
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "circleFar",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 100,
            "width": 1,
            "reach": 3.0,
            "dmgMult": 1,
            "sweep": "cw",
            "time": 1,
            "centerDist": 3.0,
            "radius": 1.5
          },
          {
            "n": 2,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": 30,
            "arcDeg": 100,
            "width": 1,
            "reach": 3.0,
            "dmgMult": 1.2,
            "sweep": "ccw",
            "time": 1
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    },
    {
      "id": "haste-ambar-de-feixe",
      "name": "Haste Âmbar de Feixe",
      "size": "L",
      "meleeType": "hastes",
      "faction": "ancestrais",
      "dmg": 110,
      "fireRate": 1.5,
      "reach": 3.3,
      "arcDeg": 110,
      "parryArcDeg": 35,
      "guardPct": 78,
      "guardReflectPct": 0,
      "knockback": 8,
      "distPct": [
        85,
        110,
        105
      ],
      "guardAngles": {
        "still": 35,
        "walking": 15,
        "guardWalking": 55
      },
      "sequences": {
        "base": [
          {
            "n": 1,
            "shape": "arc",
            "sweepStyle": "progressive",
            "rotDeg": -30,
            "arcDeg": 110,
            "width": 1.3,
            "reach": 3.3,
            "dmgMult": 1.3,
            "sweep": "cw",
            "time": 1.5
          }
        ],
        "heavy": [],
        "rising": [],
        "falling": [],
        "running": []
      }
    }
  ]
};

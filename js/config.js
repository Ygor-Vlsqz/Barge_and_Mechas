// ===================== CONFIGURAÇÃO GLOBAL =====================
export const ISO = { W: 220, H: 110, Z: 114, OFF: 118 };
export const DEV_CODE = "09041994";
export const SAVE_KEY = "mbarge_iso_v1";
// Área de testes (testes.html): cofre sandbox em chave separada. O modo
// teste nunca lê nem grava SAVE_KEY; o cofre real fica intocado.
export const TEST_SAVE_KEY = "mbarge_iso_v1_testes";
// Versão exibida no lobby = contagem de commits do GitHub (git rev-list --count HEAD).
// Atualizar a cada envio: o número é o total de commits incluindo o do próprio envio.
export const GAME_VERSION = "0.212";

// Cores do piloto: 5 pacotes de 8. Normais liberadas; os outros pacotes custam
// 10.000 Mat cada, compra separada da pintura do mecha.
export const PILOT_COLOR_PACKS = {
  normais: { name: "Normais", cost: 0, colors: [
    "#e63946", "#f4842c", "#e9c46a", "#43aa5b",
    "#2a9d8f", "#277da1", "#6d4c9f", "#d65a9e"
  ] },
  vibrantes: { name: "Vibrantes", cost: 10000, colors: [
    "#ff2a2a", "#ff7b00", "#ffe600", "#39ff5a",
    "#00f5d4", "#00a6ff", "#9d4dff", "#ff2ea6"
  ] },
  pasteis: { name: "Pastéis", cost: 10000, colors: [
    "#f6b8c1", "#f8cfa5", "#f7e7a3", "#b5e3b8",
    "#a8e0d8", "#a9cdee", "#cdbcec", "#f3c2dd"
  ] },
  escuras: { name: "Escuras", cost: 10000, colors: [
    "#7f1d2d", "#8a3b12", "#7a5c00", "#14532d",
    "#0b4f4a", "#173a6b", "#3b2364", "#701b4d"
  ] },
  realeza: { name: "Realeza", cost: 10000, colors: [
    "#d4af37", "#f0d782", "#c0c6d4", "#b08d57",
    "#a01030", "#0f8a5f", "#1e4fa3", "#7d4fc9"
  ] }
};
export const COLORS = PILOT_COLOR_PACKS.normais.colors;

export const PMAX = 60;
export const MW = 1.6;   // largura do mecha
export const PW = 0.5;   // largura do piloto

export const EDGES = ["toggle", "pickup", "drop", "special1", "jump", "mechPrev", "mechNext", "mechConfig"];
export const FISH = "sprites/actors/enemies/fish_";

export const PAINT_REGIONS = {
  panels: { label: "Painéis", mask: [0, 255, 0], cost: 1000 },
  frame: { label: "Estrutura", mask: [255, 0, 0], cost: 2500 },
  details: { label: "Detalhes", mask: [0, 0, 255], cost: 10000 }
};

// Pacotes de cores: base com 16; cada pacote extra +16 por 10.000 Mat.
// Sem preto puro (0,0,0): o mais escuro é quase-preto, pra manter definição.
export const PAINT_PACKS = {
  base: { name: "Base", cost: 0, colors: {
    red: [225, 55, 65], blue: [55, 120, 245], green: [65, 200, 95],
    purple: [155, 85, 220], cyan: [45, 205, 220], orange: [245, 135, 45],
    white: [245, 245, 245], pink: [235, 95, 170],
    yellow: [240, 210, 60], teal: [40, 180, 170], lime: [150, 220, 60],
    magenta: [220, 60, 200], brown: [140, 90, 55], grey: [140, 145, 155],
    navy: [35, 55, 130], olive: [120, 135, 60]
  } },
  pasteis: { name: "Pastéis", cost: 10000, colors: {
    pastel_rose: [248, 200, 210], pastel_peach: [250, 215, 180],
    pastel_lemon: [250, 240, 190], pastel_mint: [195, 240, 210],
    pastel_sky: [190, 225, 250], pastel_lilac: [220, 205, 245],
    pastel_blush: [245, 205, 225], pastel_cream: [250, 242, 220],
    pastel_sage: [205, 225, 200], pastel_powder: [200, 215, 240],
    pastel_coral: [250, 200, 185], pastel_butter: [248, 232, 170],
    pastel_aqua: [190, 240, 235], pastel_mauve: [225, 200, 220],
    pastel_sand: [235, 220, 195], pastel_ice: [225, 242, 250]
  } },
  sombras: { name: "Sombras", cost: 10000, colors: {
    quase_preto: [22, 22, 28], carvao: [45, 45, 52], grafite: [70, 72, 82],
    abismo: [25, 30, 55], vinho_escuro: [85, 25, 40], floresta_escura: [25, 60, 40],
    roxo_escuro: [60, 35, 90], azul_noite: [30, 45, 85], marrom_escuro: [70, 45, 30],
    cinza_ardosia: [85, 95, 110], verde_musgo: [70, 85, 50], ferrugem: [120, 60, 35],
    ameixa: [90, 45, 75], petroleo: [30, 70, 80], bronze_escuro: [110, 80, 45],
    fumaca: [105, 105, 115]
  } },
  vibrantes: { name: "Vibrantes", cost: 10000, colors: {
    neon_pink: [255, 45, 150], neon_green: [60, 255, 110], neon_blue: [40, 140, 255],
    neon_orange: [255, 130, 20], neon_yellow: [255, 230, 30], neon_purple: [180, 60, 255],
    neon_cyan: [30, 240, 255], neon_red: [255, 45, 45], chartreuse: [180, 255, 40],
    turquesa_viva: [30, 220, 190], coral_vivo: [255, 95, 80], violeta_vivo: [140, 80, 255],
    lima_viva: [120, 255, 60], rosa_choque: [255, 70, 190], azul_eletrico: [60, 90, 255],
    ambar_vivo: [255, 175, 30]
  } },
  realeza: { name: "Realeza", cost: 10000, colors: {
    ouro: [212, 175, 55], ouro_claro: [240, 215, 130], prata: [200, 205, 215],
    bronze: [170, 120, 70], rubi: [160, 20, 45], esmeralda: [20, 140, 85],
    safira: [30, 70, 180], ametista: [130, 80, 190], topazio: [230, 170, 60],
    perola: [240, 235, 225], jade: [70, 170, 140], granada: [120, 30, 40],
    turquesa_real: [60, 180, 190], opala: [215, 225, 235], cobre: [185, 115, 80],
    platina: [225, 228, 235]
  } }
};
export const PAINT_COLORS = Object.assign({}, ...Object.values(PAINT_PACKS).map(pack => pack.colors));

export const PAINT_KEYS = Object.keys(PAINT_REGIONS);
export const PAINT_CACHE_MAX = 24;

export const UPG = [
  { id: "dmg", name: "Calibre de Plasma", desc: "+15% dano", max: 6, cost: 20, w: 3, tags: ["ranged", "melee", "energy", "kinetic", "explosive", "drone", "support"] },
  { id: "rof", name: "Capacitor Rápido", desc: "+12% cadência", max: 5, cost: 20, w: 3, tags: ["ranged", "energy", "kinetic", "drone", "support"] },
  { id: "hull", name: "Chapas de Titânio", desc: "+40 HP do mecha", max: 6, cost: 22, w: 3, tags: ["heavy", "tank", "armor"] },
  { id: "speed", name: "Propulsores", desc: "+8% velocidade", max: 5, cost: 18, w: 3, tags: ["light", "fast", "tech"] },
  { id: "barge", name: "Anteparas", desc: "+500 HP da barcaça", max: 6, cost: 25, w: 3, tags: ["support", "tank", "heavy"] },
  { id: "regen", name: "Nanorreparo", desc: "Mecha regenera HP", max: 4, cost: 30, w: 2, tags: ["heavy", "tank", "armor", "support"] },
  { id: "turret", name: "Torreta da Barcaça", desc: "Barcaça atira sozinha", max: 4, cost: 35, w: 2, tags: ["tech", "ranged", "support"] },
  { id: "multi", name: "Canhão Múltiplo", desc: "+1 projétil", max: 3, cost: 40, w: 2, tags: ["ranged", "energy", "kinetic", "explosive"] },
  { id: "magnet", name: "Ímã de Sucata", desc: "Barcaça coleta carcaças", max: 5, cost: 30, w: 1, parts: 2, tags: ["heavy", "support", "tank"] },
  { id: "jump", name: "Saltadores Hidráulicos", desc: "Pulo mais alto", max: 3, cost: 30, w: 1, parts: 3, tags: ["light", "fast", "tech"] }
];

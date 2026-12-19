// ===================== CONFIGURAÇÃO GLOBAL =====================
export const ISO = { W: 220, H: 110, Z: 114, OFF: 118 };
export const DEV_CODE = "09041994";
export const SAVE_KEY = "mbarge_iso_v1";

export const COLORS = [
  "#38bdf8", "#f43f5e", "#22c55e", "#eab308",
  "#a855f7", "#f97316", "#14b8a6", "#ec4899",
  "#60a5fa", "#fb7185", "#4ade80", "#facc15",
  "#c084fc", "#fdba74", "#2dd4bf", "#f9a8d4",
  "#2563eb", "#e11d48", "#15803d", "#ca8a04",
  "#7e22ce", "#c2410c", "#0f766e", "#be185d",
  "#93c5fd", "#fda4af", "#a3e635", "#fde047",
  "#d8b4fe", "#fed7aa", "#5eead4", "#f0abfc"
];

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

export const PAINT_COLORS = {
  red: [225, 55, 65], blue: [55, 120, 245], green: [65, 200, 95],
  purple: [155, 85, 220], cyan: [45, 205, 220], orange: [245, 135, 45],
  white: [245, 245, 245], pink: [235, 95, 170]
};

export const PAINT_KEYS = Object.keys(PAINT_REGIONS);
export const PAINT_CACHE_MAX = 24;

export const UPG = [
  { id: "dmg", name: "Calibre de Plasma", desc: "+15% dano", max: 6, cost: 20, w: 3, tags: ["ranged", "melee", "energy", "kinetic", "explosive", "drone", "support"] },
  { id: "rof", name: "Capacitor Rápido", desc: "+12% cadência", max: 5, cost: 20, w: 3, tags: ["ranged", "energy", "kinetic", "drone", "support"] },
  { id: "hull", name: "Chapas de Titânio", desc: "+40 HP do mecha", max: 6, cost: 22, w: 3, tags: ["heavy", "tank", "armor"] },
  { id: "speed", name: "Propulsores", desc: "+8% velocidade", max: 5, cost: 18, w: 3, tags: ["light", "fast", "tech"] },
  { id: "barge", name: "Anteparas", desc: "+100 HP da barcaça", max: 6, cost: 25, w: 3, tags: ["support", "tank", "heavy"] },
  { id: "regen", name: "Nanorreparo", desc: "Mecha regenera HP", max: 4, cost: 30, w: 2, tags: ["heavy", "tank", "armor", "support"] },
  { id: "turret", name: "Torreta da Barcaça", desc: "Barcaça atira sozinha", max: 4, cost: 35, w: 2, tags: ["tech", "ranged", "support"] },
  { id: "multi", name: "Canhão Múltiplo", desc: "+1 projétil", max: 3, cost: 40, w: 2, tags: ["ranged", "energy", "kinetic", "explosive"] },
  { id: "magnet", name: "Ímã de Sucata", desc: "Barcaça coleta carcaças", max: 5, cost: 30, w: 1, parts: 2, tags: ["heavy", "support", "tank"] },
  { id: "jump", name: "Saltadores Hidráulicos", desc: "Pulo mais alto", max: 3, cost: 30, w: 1, parts: 3, tags: ["light", "fast", "tech"] }
];

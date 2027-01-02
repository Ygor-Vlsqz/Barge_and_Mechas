// audio.js — sons do jogo: arquivos de sounds/sfx onde combinam e
// sons gerados via WebAudio pras skills (sem arquivo externo).
// Tudo em try/catch: áudio nunca pode quebrar o jogo.

const MUTE_KEY = "mbarge_muted";
let muted = false;
try { muted = localStorage.getItem(MUTE_KEY) === "1"; } catch {}

let actx = null;
let master = null;
let noiseBuffer = null;

function ensureCtx() {
  if (actx) {
    if (actx.state === "suspended") actx.resume().catch(() => {});
    return actx;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    actx = new AC();
    master = actx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(actx.destination);
    const len = actx.sampleRate;
    noiseBuffer = actx.createBuffer(1, len, actx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  } catch { actx = null; }
  return actx;
}

// Desbloqueio no primeiro gesto (política de autoplay dos navegadores).
export function installAudioUnlock() {
  const unlock = () => { ensureCtx(); };
  addEventListener("pointerdown", unlock, { passive: true });
  addEventListener("keydown", unlock);
  addEventListener("touchstart", unlock, { passive: true });
}

export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem(MUTE_KEY, muted ? "1" : "0"); } catch {}
  if (master && actx) master.gain.setTargetAtTime(muted ? 0 : 0.5, actx.currentTime, 0.02);
  return muted;
}

// ---------- primitivas geradas ----------
function tone({ type = "sine", f0 = 440, f1 = null, dur = 0.25, vol = 0.25, delay = 0 }) {
  const ctx = ensureCtx(); if (!ctx || muted) return;
  try {
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur / 4));
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(master);
    osc.start(t); osc.stop(t + dur + 0.05);
  } catch {}
}

function noise({ dur = 0.3, vol = 0.25, delay = 0, type = "lowpass", f0 = 800, f1 = null, q = 0.8 }) {
  const ctx = ensureCtx(); if (!ctx || muted || !noiseBuffer) return;
  try {
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer; src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = type; filter.Q.value = q;
    filter.frequency.setValueAtTime(f0, t);
    if (f1) filter.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + Math.min(0.03, dur / 4));
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(master);
    src.start(t); src.stop(t + dur + 0.05);
  } catch {}
}

const chord = (freqs, opts = {}) => freqs.forEach((f, i) =>
  tone({ ...opts, f0: f, delay: (opts.delay || 0) + i * (opts.step || 0) }));

// ---------- arquivos existentes ----------
const FILES = {
  laser1: "sounds/sfx/sfx_laser1.ogg",
  laser2: "sounds/sfx/sfx_laser2.ogg",
  lose: "sounds/sfx/sfx_lose.ogg",
  shieldDown: "sounds/sfx/sfx_shieldDown.ogg",
  shieldUp: "sounds/sfx/sfx_shieldUp.ogg",
  twoTone: "sounds/sfx/sfx_twoTone.ogg",
  zap: "sounds/sfx/sfx_zap.ogg",
};
const fileCache = {};
function playFile(name, { vol = 0.4, rate = 1, maxMs = 0 } = {}) {
  if (muted) return;
  try {
    ensureCtx();
    if (!fileCache[name]) { fileCache[name] = new Audio(FILES[name]); fileCache[name].preload = "auto"; }
    const el = fileCache[name].cloneNode();
    el.volume = Math.max(0, Math.min(1, vol));
    el.playbackRate = rate;
    const p = el.play();
    if (p?.catch) p.catch(() => {});
    if (maxMs) setTimeout(() => { try { el.pause(); } catch {} }, maxMs);
  } catch {}
}

// Pré-carrega os arquivos de som sem tocar nada (carregar é permitido
// antes do gesto do usuário; tocar, não). Chamado na entrada da fase.
export function preloadSounds() {
  try {
    for (const name of Object.keys(FILES)) {
      if (!fileCache[name]) { fileCache[name] = new Audio(FILES[name]); fileCache[name].preload = "auto"; }
      fileCache[name].load?.();
    }
  } catch {}
}

let lastShotAt = 0, shotFlip = false;
export function playShot() {
  const now = performance.now();
  if (now - lastShotAt < 125) return; // máx ~8 tiros sonoros/s
  lastShotAt = now;
  shotFlip = !shotFlip;
  playFile(shotFlip ? "laser1" : "laser2",
    { vol: 0.13, rate: 0.95 + Math.random() * 0.13, maxMs: 240 });
}
export const playShieldUp = () => playFile("shieldUp", { vol: 0.35 });
export const playShieldDown = () => playFile("shieldDown", { vol: 0.4 });
export const playLose = () => playFile("lose", { vol: 0.5 });
export const playTwoTone = (vol = 0.3) => playFile("twoTone", { vol });
export const playZap = () => playFile("zap", { vol: 0.4 });

// ---------- skills por mecha (1/2/3) ----------
// Casadas com o efeito de cada skill em js/mechs.js. Skill 3 só existe
// hoje no Opressor; pros outros o som já fica pronto pro futuro.
const SKILL_SOUNDS = {
  Juggler: [
    () => { noise({ dur: 0.35, vol: 0.5, f0: 300, f1: 70 }); tone({ type: "sine", f0: 110, f1: 45, dur: 0.35, vol: 0.5 }); }, // erguer o chão: baque grave
    () => { tone({ type: "sine", f0: 220, f1: 660, dur: 0.35, vol: 0.22 }); noise({ dur: 0.35, vol: 0.12, type: "bandpass", f0: 500, f1: 1600, q: 2 }); }, // atração/repulsão
    () => { noise({ dur: 0.8, vol: 0.55, f0: 220, f1: 50 }); tone({ type: "triangle", f0: 80, f1: 38, dur: 0.8, vol: 0.55 }); },
  ],
  Roamer: [
    () => noise({ dur: 0.32, vol: 0.35, type: "bandpass", f0: 400, f1: 2400, q: 1.5 }), // rasante: whoosh
    () => { tone({ type: "square", f0: 180, f1: 90, dur: 0.15, vol: 0.18 }); noise({ dur: 0.18, vol: 0.2, type: "highpass", f0: 1200 }); }, // capturar/arremessar
    () => noise({ dur: 0.5, vol: 0.4, type: "bandpass", f0: 300, f1: 3200, q: 2 }),
  ],
  Skipper: [
    () => { tone({ type: "sine", f0: 300, f1: 900, dur: 0.28, vol: 0.2 }); noise({ dur: 0.4, vol: 0.5, f0: 500, f1: 60, delay: 0.3 }); tone({ f0: 90, f1: 40, dur: 0.4, vol: 0.5, delay: 0.3 }); }, // salto + impacto
    () => playZap(), // laser de alto dano: arquivo zap
    () => { tone({ type: "sawtooth", f0: 1200, f1: 200, dur: 0.6, vol: 0.18 }); noise({ dur: 0.5, vol: 0.3, f0: 900, f1: 80, delay: 0.45 }); },
  ],
  Watcher: [
    () => { tone({ type: "sine", f0: 700, f1: 350, dur: 0.25, vol: 0.18 }); [0, 1, 2, 3].forEach(i => tone({ type: "square", f0: 1400, dur: 0.06, vol: 0.1, delay: 0.28 + i * 0.09 })); }, // bomba de minas
    () => { noise({ dur: 0.55, vol: 0.25, type: "bandpass", f0: 900, f1: 300, q: 1 }); chord([392, 523, 659], { type: "triangle", dur: 0.6, vol: 0.14, step: 0.07 }); }, // calor + cura
    () => [880, 1175, 1568].forEach((f, i) => tone({ f0: f, dur: 0.18, vol: 0.14, delay: i * 0.1 })),
  ],
  Teacher: [
    () => [0, 1].forEach(i => { tone({ type: "square", f0: 990, f1: 1320, dur: 0.12, vol: 0.1, delay: i * 0.14 }); tone({ type: "square", f0: 1320, f1: 1760, dur: 0.12, vol: 0.08, delay: i * 0.14 + 0.06 }); }), // prole: drones nascendo
    () => { tone({ type: "sawtooth", f0: 160, f1: 320, dur: 0.7, vol: 0.12 }); tone({ type: "sawtooth", f0: 163, f1: 326, dur: 0.7, vol: 0.12 }); noise({ dur: 0.7, vol: 0.08, type: "bandpass", f0: 1200, f1: 2400, q: 3 }); }, // fúria da colmeia: zumbido
    () => [0, 1, 2, 3, 4].forEach(i => tone({ type: "square", f0: 800 + i * 160, dur: 0.1, vol: 0.08, delay: i * 0.07 })),
  ],
  Stinger: [
    () => { tone({ type: "sine", f0: 500, f1: 1000, dur: 0.16, vol: 0.2 }); tone({ type: "sine", f0: 1000, f1: 500, dur: 0.16, vol: 0.12, delay: 0.1 }); }, // isca viva: clone
    () => { [0, 1, 2].forEach(i => tone({ type: "sawtooth", f0: 220 + i * 35, f1: 440 + i * 35, dur: 0.55, vol: 0.07, delay: i * 0.08 })); noise({ dur: 0.55, vol: 0.07, type: "bandpass", f0: 1800, f1: 2600, q: 4 }); }, // enxame de vespas
    () => tone({ type: "sawtooth", f0: 1800, f1: 300, dur: 0.3, vol: 0.16 }),
  ],
  Islander: [
    () => chord([523, 659, 784], { type: "sine", dur: 0.9, vol: 0.13, step: 0.12 }), // sopro pacificador: sino suave
    () => { tone({ type: "triangle", f0: 65, f1: 130, dur: 1.0, vol: 0.4 }); noise({ dur: 1.0, vol: 0.18, f0: 200, f1: 90 }); }, // crescimento: inchaço grave
    () => { tone({ type: "triangle", f0: 55, f1: 82, dur: 1.2, vol: 0.45 }); chord([110, 165, 220], { type: "triangle", dur: 1.0, vol: 0.12, delay: 0.2 }); },
  ],
  Opressor: [
    (buffSel = 0) => { // pill de buff: calor sobe, frio cristaliza, recuperação acorde
      if (buffSel === 0) tone({ type: "sawtooth", f0: 300, f1: 900, dur: 0.3, vol: 0.14 });
      else if (buffSel === 1) [1568, 2093].forEach((f, i) => tone({ f0: f, dur: 0.35, vol: 0.12, delay: i * 0.08 }));
      else chord([440, 554, 659], { type: "triangle", dur: 0.5, vol: 0.13, step: 0.06 });
    },
    () => [440, 554, 659, 880].forEach((f, i) => tone({ type: "triangle", f0: f, dur: 0.22, vol: 0.16, delay: i * 0.09 })), // giro de buffs: arpejo
    () => { // giro mortal: rodopio serrilhado + vento
      tone({ type: "sawtooth", f0: 180, f1: 720, dur: 0.9, vol: 0.16 });
      tone({ type: "sawtooth", f0: 720, f1: 180, dur: 0.9, vol: 0.1, delay: 0.45 });
      noise({ dur: 1.1, vol: 0.22, type: "bandpass", f0: 600, f1: 2200, q: 2 });
    },
  ],
};

export function playSkill(mechType, n, buffSel = 0) {
  try {
    const fn = SKILL_SOUNDS[mechType]?.[n - 1];
    if (fn) fn(buffSel);
    else tone({ type: "triangle", f0: 440 + n * 110, f1: 660 + n * 110, dur: 0.3, vol: 0.18 });
  } catch {}
}

// Toque na potência do cristal (lapidação): sininho de cristal curto,
// parcial aguda bem baixinha pra dar o brilho de vidro. A forma dá a
// nota dentro da escala (a–e sobem) e a cor do cristal desloca o
// registro/frequência (decisão do Ygor, 2026-12-27): primárias no
// meio, secundárias um passo acima, variantes nos extremos —
// obsidiana/opaco graves, ágata/opala agudas. Deslocamento em semitons.
// Furo/pérola sem forma cai na posição; sem cor, registro do meio.
// A qualidade muda o timbre (decisão do Ygor, 2026-12-28): áspero soa
// mais grave (uma oitava abaixo, parciais abafadas), perfeito é o som
// de sempre, rutilado é mais sutil e cintilante (fundamental mais
// leve, parciais agudas brilhando mais e decaindo devagar, sem ficar
// mais alto). Qualidade desconhecida cai no perfeito.
const CRYSTAL_NOTES = { a: 1046.5, b: 1174.7, c: 1318.5, d: 1568, e: 1760 };
const CRYSTAL_COLOR_SEMITONES = {
  obsidiana: -12, opaco: -7,
  vermelho: -2, amarelo: 0, azul: 2,
  laranja: 4, verde: 5, roxo: 7,
  agata: 9, opala: 12
};
let lastCrystalTapAt = 0;
export function playCrystalTap(letter, index = 0, color = null, quality = null) {
  const now = performance.now();
  if (now - lastCrystalTapAt < 45) return; // toque repetido não vira metralhadora
  lastCrystalTapAt = now;
  const steps = Object.values(CRYSTAL_NOTES);
  const base = CRYSTAL_NOTES[letter]
    || steps[Math.abs(Number(index) || 0) % steps.length];
  const semis = CRYSTAL_COLOR_SEMITONES[color] || 0;
  const f0 = base * Math.pow(2, semis / 12);
  if (quality === "aspero") {
    // Grave e fechado: oitava abaixo, brilho quase sumindo.
    const g = f0 / 2;
    tone({ type: "sine", f0: g, dur: 0.6, vol: 0.16 });
    tone({ type: "sine", f0: g * 2.76, dur: 0.14, vol: 0.018 });
    tone({ type: "sine", f0: g * 5.4, dur: 0.05, vol: 0.004 });
  } else if (quality === "rutilado") {
    // Sutil e cintilante: fundamental mais leve, parciais agudas
    // relativamente mais presentes e com cauda fina mais longa.
    tone({ type: "sine", f0, dur: 0.7, vol: 0.13 });
    tone({ type: "sine", f0: f0 * 2.76, dur: 0.35, vol: 0.05 });
    tone({ type: "sine", f0: f0 * 5.4, dur: 0.18, vol: 0.025 });
    tone({ type: "sine", f0: f0 * 8.9, dur: 0.1, vol: 0.008 });
  } else {
    // Perfeito (e qualidade desconhecida): o som de sempre.
    tone({ type: "sine", f0, dur: 0.55, vol: 0.16 });
    tone({ type: "sine", f0: f0 * 2.76, dur: 0.22, vol: 0.045 });
    tone({ type: "sine", f0: f0 * 5.4, dur: 0.08, vol: 0.015 });
  }
}

// Clique seco: tentar atirar recarregando (arma vazia), sem cancelar recarga.
let lastDryClickAt = 0;
export function playDryClick() {
  const now = performance.now();
  if (now - lastDryClickAt < 250) return;
  lastDryClickAt = now;
  noise({ dur: 0.05, vol: 0.3, type: "highpass", f0: 2500 });
  tone({ type: "square", f0: 1800, f1: 900, dur: 0.04, vol: 0.12 });
}

// ===== Sons da tela de círculos (protótipo aprovado 2027-01-02) =====
// Nota pentatônica por cor do cristal; encaixe ativo em sequência
// sobe um semitom por vez (até 8). Glândula é plop gelatinoso,
// inerte/bloqueado é baque seco, cada elo tem sua base.
const CIRCLE_COLOR_NOTES = {
  vermelho: 523.25, amarelo: 587.33, azul: 659.25, verde: 783.99,
  roxo: 880, laranja: 1046.5, agata: 1174.66, opala: 1318.51,
  obsidiana: 392, opaco: 1567.98
};
const CIRCLE_RING_NOTES = {
  basic: 196, skill1: 261.63, skill2: 293.66, skill3: 329.63,
  weapons: 220, passive: 392
};
let circleEquipStreak = 0;
let circleEquipStreakAt = 0;
export function playCircleRing(circleId) {
  const base = CIRCLE_RING_NOTES[circleId] || 440;
  tone({ type: "triangle", f0: base, dur: 0.5, vol: 0.16 });
  tone({ type: "sine", f0: base * 1.5, dur: 0.45, vol: 0.1, delay: 0.06 });
  tone({ type: "sine", f0: base * 2, dur: 0.4, vol: 0.07, delay: 0.12 });
  noise({ dur: 0.25, vol: 0.03, type: "bandpass", f0: 2400 });
}
export function playCircleSlotOpen() {
  tone({ type: "sine", f0: 987.77, dur: 0.18, vol: 0.1 });
  tone({ type: "sine", f0: 1318.51, dur: 0.22, vol: 0.09, delay: 0.05 });
}
export function playCircleSlotClose() {
  tone({ type: "sine", f0: 659.25, dur: 0.16, vol: 0.09 });
  tone({ type: "sine", f0: 523.25, dur: 0.2, vol: 0.08, delay: 0.05 });
}
export function playCircleEquip(kind, status, color = null, quality = null) {
  if (!kind) { // remover
    tone({ type: "sine", f0: 660, f1: 330, dur: 0.25, vol: 0.12 });
    return;
  }
  if (kind === "gland") {
    tone({ type: "sine", f0: 320, f1: 140, dur: 0.16, vol: 0.2 });
    tone({ type: "sine", f0: 180, f1: 420, dur: 0.2, vol: 0.14, delay: 0.1 });
    noise({ dur: 0.15, vol: 0.05, type: "lowpass", f0: 700 });
    return;
  }
  const base = CIRCLE_COLOR_NOTES[color] || 659.25;
  if (status === "latent") {
    tone({ type: "sine", f0: base / 2, dur: 0.5, vol: 0.13 });
    tone({ type: "sine", f0: base / 2 * 1.189, dur: 0.5, vol: 0.1, delay: 0.14 });
    return;
  }
  if (status === "inert" || status === "blocked") {
    tone({ type: "triangle", f0: 110, f1: 82, dur: 0.22, vol: 0.2 });
    noise({ dur: 0.12, vol: 0.08, type: "lowpass", f0: 320 });
    return;
  }
  const now = performance.now();
  circleEquipStreak = now - circleEquipStreakAt < 4000
    ? Math.min(8, circleEquipStreak + 1) : 0;
  circleEquipStreakAt = now;
  const f = base * Math.pow(2, circleEquipStreak / 12);
  tone({ type: "sine", f0: f, dur: 0.5, vol: 0.22 });
  tone({ type: "sine", f0: f * 2, dur: 0.35, vol: 0.08 });
  tone({ type: "triangle", f0: f * 1.5, dur: 0.4, vol: 0.1, delay: 0.08 });
  noise({ dur: 0.12, vol: 0.04, type: "highpass", f0: 5200 });
}
export function playCircleFanfare() {
  [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
    tone({ type: "sine", f0: f, dur: 0.55, vol: 0.16, delay: i * 0.09 });
    tone({ type: "sine", f0: f * 2, dur: 0.3, vol: 0.05, delay: i * 0.09 });
  });
  noise({ dur: 0.4, vol: 0.04, type: "highpass", f0: 5200, delay: 0.3 });
}

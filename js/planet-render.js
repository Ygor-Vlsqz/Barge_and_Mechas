// planet-render.js — renderizador ÚNICO de planeta (Ygor 2026-12-26:
// fundo do lobby e tela Escolher mundo/Revisitar geram a aparência da
// mesma forma; os mundos podem ser diferentes, o método é o mesmo).
// Composição em canvas a partir da receita {noise, light, sphere, hue,
// cloudNoise, hueShift, seed}: gradiente da cor, ruído tingido, esfera,
// luz, borda de atmosfera e nuvens — camadas de sprites/planets/.
// Resultado cacheado por receita+tamanho: card de seleção e Revisitar
// reusam o mesmo desenho, e o fundo não recompõe à toa.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const intOr = (v, fallback) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? n : fallback;
};

// Receita completa e estável: campo faltando (mundo antigo salvo sem
// nuvens/desvio/seed) deriva dos outros campos, então o mesmo planeta
// sempre ganha a mesma cara — Revisitar não muda de aparência.
export function normalizePlanetDef(raw = {}) {
  const noise = clamp(intOr(raw.noise, 0), 0, 27);
  const light = clamp(intOr(raw.light, 0), 0, 10);
  const sphere = clamp(intOr(raw.sphere, 0), 0, 2);
  const hue = ((intOr(raw.hue, 0) % 360) + 360) % 360;
  const derived = (noise * 31 + light * 17 + sphere * 7 + hue) >>> 0;
  return {
    noise, light, sphere, hue,
    cloudNoise: clamp(intOr(raw.cloudNoise, derived % 28), 0, 27),
    hueShift: clamp(intOr(raw.hueShift, (derived % 71) - 35), -35, 35),
    seed: intOr(raw.seed, derived * 2654435761 >>> 0),
  };
}

export function planetDefKey(def, size) {
  const d = normalizePlanetDef(def);
  return [d.noise, d.light, d.sphere, d.hue, d.cloudNoise, d.hueShift, d.seed, size].join(":");
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const imageCache = new Map();
function loadImage(src) {
  if (!imageCache.has(src)) {
    imageCache.set(src, new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    }));
  }
  return imageCache.get(src);
}

// Tinge uma camada em degradê (alpha = forma) com uma cor sólida.
function tinted(img, color, size) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d");
  x.drawImage(img, 0, 0, size, size);
  x.globalCompositeOperation = "source-in";
  x.fillStyle = color;
  x.fillRect(0, 0, size, size);
  return c;
}

async function composePlanet(def, size) {
  const S = size;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  const clouds = document.createElement("canvas");
  clouds.width = clouds.height = S;
  const ctx = canvas.getContext("2d");
  const [noise, light, sphere, cloudNoise] = await Promise.all([
    loadImage(`sprites/planets/noise${String(def.noise).padStart(2, "0")}.png`),
    loadImage(`sprites/planets/light${def.light}.png`),
    loadImage(`sprites/planets/sphere${def.sphere}.png`),
    loadImage(`sprites/planets/noise${String(def.cloudNoise).padStart(2, "0")}.png`),
  ]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2);
  ctx.clip();
  const grad = ctx.createLinearGradient(0, 0, S * 0.3, S);
  grad.addColorStop(0, `hsl(${def.hue} 65% 42%)`);
  grad.addColorStop(1, `hsl(${def.hue} 70% 16%)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);
  if (noise) {
    ctx.globalAlpha = 0.9;
    ctx.drawImage(tinted(noise, `hsl(${def.hue + def.hueShift} 60% 68%)`, S), 0, 0);
    ctx.globalAlpha = 1;
  } else {
    // Sem o asset, manchas procedurais seguram o visual.
    const rng = mulberry32(def.seed);
    ctx.fillStyle = `hsl(${def.hue + def.hueShift} 60% 68% / 0.8)`;
    for (let i = 0; i < 26; i++) {
      ctx.beginPath();
      ctx.ellipse(rng() * S, rng() * S, 12 + rng() * S * 0.16, 8 + rng() * S * 0.1, rng() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (sphere) {
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = 0.7;
    ctx.drawImage(sphere, 0, 0, S, S);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
  if (light) {
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = 0.75;
    ctx.drawImage(light, 0, 0, S, S);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
  // Borda de atmosfera do lado iluminado.
  const rim = ctx.createRadialGradient(S / 2, S / 2, S * 0.42, S / 2, S / 2, S / 2);
  rim.addColorStop(0, "transparent");
  rim.addColorStop(0.92, "transparent");
  rim.addColorStop(1, `hsl(${def.hue} 90% 75% / 0.55)`);
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, S, S);
  ctx.restore();

  if (cloudNoise) {
    const cx = clouds.getContext("2d");
    cx.save();
    cx.beginPath();
    cx.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2);
    cx.clip();
    cx.globalAlpha = 0.5;
    cx.drawImage(tinted(cloudNoise, "#ffffff", S), 0, 0);
    cx.restore();
  }
  return { body: canvas, clouds };
}

const renderCache = new Map();
const RENDER_CACHE_MAX = 64;

// Desenha o planeta da receita no canvas dado. Com cloudCanvas, as
// nuvens vão separadas (parallax do fundo); sem, entram compostas no
// próprio planeta (card de seleção) com o mesmo visual.
export async function renderPlanet(canvas, def, { cloudCanvas = null } = {}) {
  if (!canvas) return;
  const size = canvas.width || 320;
  const normalized = normalizePlanetDef(def);
  const key = planetDefKey(normalized, size);
  if (!renderCache.has(key)) {
    if (renderCache.size >= RENDER_CACHE_MAX) renderCache.clear();
    renderCache.set(key, composePlanet(normalized, size));
  }
  const { body, clouds } = await renderCache.get(key);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(body, 0, 0);
  if (cloudCanvas) {
    const cx = cloudCanvas.getContext("2d");
    cx.clearRect(0, 0, size, size);
    cx.drawImage(clouds, 0, 0);
  } else {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.35;
    ctx.drawImage(clouds, 0, 0);
    ctx.restore();
  }
}

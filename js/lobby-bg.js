// Fundo do lobby: mundos gerados na hora, a cada abertura do lobby.
// Nada de imagem pré-gerada nem fundo em cache: seed nova sorteia planetas,
// paletas, posições e estrelas, e cada planeta é composto em canvas a partir
// das camadas em degradê de sprites/planets/ (noise colorizado + light).
// Parallax: rolar o painel e mover mouse/toque deslocam as camadas conforme
// a profundidade de cada uma.

const ANCHORS = [
  { x: 0.88, y: 0.04 }, { x: 0.06, y: 0.9 }, { x: 0.97, y: 0.6 },
  { x: 0.04, y: 0.16 }, { x: 0.8, y: 0.97 }, { x: 0.12, y: 0.46 },
  { x: 0.93, y: 0.3 }, { x: 0.2, y: 0.02 },
];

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

function loadImage(src) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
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

async function renderPlanet(canvas, cloudCanvas, def) {
  const S = canvas.width;
  const ctx = canvas.getContext("2d");
  const [noise, light, cloudNoise] = await Promise.all([
    loadImage(`sprites/planets/noise${String(def.noise).padStart(2, "0")}.png`),
    loadImage(`sprites/planets/light${def.light}.png`),
    loadImage(`sprites/planets/noise${String(def.cloudNoise).padStart(2, "0")}.png`),
  ]);
  ctx.clearRect(0, 0, S, S);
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

  if (cloudCanvas && cloudNoise) {
    const cx = cloudCanvas.getContext("2d");
    cx.clearRect(0, 0, S, S);
    cx.globalAlpha = 0.5;
    cx.drawImage(tinted(cloudNoise, "#ffffff", S), 0, 0);
  }
}

export function setupLobbyBackground(lobby) {
  if (!lobby || lobby.querySelector("#lobby-bg")) return;
  const style = document.createElement("style");
  style.textContent = `
    #lobby { background: radial-gradient(120% 90% at 80% 0%, #0d1b33 0%, #060911 55%, #03050c 100%); }
    #lobby > .box { position: relative; z-index: 1; background: rgba(15, 23, 42, 0.92); }
    #lobby-bg { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
    #lobby-bg .lb-layer { position: absolute; will-change: transform; }
    #lobby-bg .lb-stars { inset: -40px; }
    #lobby-bg .lb-nebula { border-radius: 50%; }
    #lobby-bg .lb-planet { transform: translate(-50%, -50%); }
    #lobby-bg .lb-planet .lb-halo {
      position: absolute; inset: -22%; border-radius: 50%;
    }
    #lobby-bg .lb-planet canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
    #lobby-bg .lb-clouds { border-radius: 50%; opacity: 0.35; mix-blend-mode: screen; }
  `;
  document.head.appendChild(style);

  const bg = document.createElement("div");
  bg.id = "lobby-bg";
  bg.setAttribute("aria-hidden", "true");
  lobby.prepend(bg);

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let layers = []; // { el, depth, base }
  let stars = [];
  let target = { x: 0, y: 0, scroll: 0 };
  let current = { x: 0, y: 0, scroll: 0 };
  let raf = 0;

  function drawStars(canvas) {
    const w = lobby.clientWidth + 80, h = lobby.clientHeight + 80;
    canvas.width = Math.max(2, Math.round(w / 2));
    canvas.height = Math.max(2, Math.round(h / 2));
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of stars) {
      ctx.globalAlpha = s.a;
      ctx.fillStyle = s.c;
      ctx.beginPath();
      ctx.arc(s.x * canvas.width, s.y * canvas.height, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Gera um fundo novo do zero. Chamado na abertura inicial e toda vez que
  // o lobby volta a aparecer — nunca reaproveita o anterior.
  function generate() {
    const rng = mulberry32((Math.random() * 4294967296) >>> 0);
    bg.replaceChildren();
    layers = [];

    stars = Array.from({ length: 240 }, () => ({
      x: rng(), y: rng(), r: rng() < 0.85 ? 0.7 : 1.3,
      a: 0.35 + rng() * 0.65, c: rng() < 0.2 ? "#bae6fd" : "#ffffff",
    }));
    const starCanvas = document.createElement("canvas");
    starCanvas.className = "lb-layer lb-stars";
    starCanvas.style.width = "calc(100% + 80px)";
    starCanvas.style.height = "calc(100% + 80px)";
    bg.appendChild(starCanvas);
    drawStars(starCanvas);
    layers.push({ el: starCanvas, depth: 0.07, base: "" });

    // Nebulosas suaves atrás dos planetas.
    for (let i = 0; i < 2; i++) {
      const neb = document.createElement("div");
      neb.className = "lb-layer lb-nebula";
      const hue = Math.floor(rng() * 360);
      const size = 55 + rng() * 40;
      neb.style.width = neb.style.height = `${size}vmax`;
      neb.style.left = `${rng() * 70 - 10}%`;
      neb.style.top = `${rng() * 70 - 10}%`;
      neb.style.background = `radial-gradient(circle, hsl(${hue} 80% 55% / 0.16), transparent 65%)`;
      bg.appendChild(neb);
      layers.push({ el: neb, depth: 0.12, base: "" });
    }

    const anchors = [...ANCHORS].sort(() => rng() - 0.5);
    const count = 4 + Math.floor(rng() * 3); // 4 a 6 mundos
    // 3 camadas de parallax bem separadas: longe (pequeno, mexe pouco),
    // meio e perto (grande, mexe muito). A ordem garante as 3 camadas
    // mesmo com 4 mundos; estrelas/nebulosas ficam atrás de todas.
    const bands = [
      { depth: 0.95, size: 62 }, { depth: 0.2, size: 18 },
      { depth: 0.52, size: 36 }, { depth: 0.26, size: 22 },
      { depth: 0.6, size: 42 }, { depth: 1.1, size: 74 },
    ];
    for (let i = 0; i < count; i++) {
      const band = bands[i];
      const depth = band.depth + (rng() - 0.5) * 0.08;
      const sizeVmin = band.size * (0.9 + rng() * 0.2); // perto = maior
      const hue = Math.floor(rng() * 360);
      const wrap = document.createElement("div");
      wrap.className = "lb-layer lb-planet";
      wrap.style.width = wrap.style.height = `${sizeVmin}vmin`;
      wrap.style.left = `${anchors[i].x * 100}%`;
      wrap.style.top = `${anchors[i].y * 100}%`;
      // Corpo do planeta SEMPRE opaco (Ygor 2026-12-25): profundidade
      // vem do tamanho/parallax e de um escurecimento dos de longe,
      // nunca de transparência. Halo e nuvens seguem translúcidos.
      wrap.style.opacity = "1";
      const halo = document.createElement("div");
      halo.className = "lb-halo";
      halo.style.background = `radial-gradient(circle, hsl(${hue} 90% 65% / 0.28), transparent 68%)`;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 320;
      canvas.style.opacity = "1";
      canvas.style.filter = `brightness(${Math.min(1, 0.72 + depth * 0.28).toFixed(2)})`;
      const clouds = document.createElement("canvas");
      clouds.className = "lb-clouds";
      clouds.width = clouds.height = 320;
      wrap.append(halo, canvas, clouds);
      bg.appendChild(wrap);
      layers.push({ el: wrap, depth, base: "translate(-50%, -50%) ", clouds });
      renderPlanet(canvas, clouds, {
        noise: Math.floor(rng() * 28),
        light: Math.floor(rng() * 11),
        cloudNoise: Math.floor(rng() * 28),
        hue, hueShift: Math.floor(rng() * 70) - 35,
        seed: Math.floor(rng() * 1e9),
      });
    }
    applyParallax();
  }

  function applyParallax() {
    for (const layer of layers) {
      // Movimento bem mais forte que o anterior (34/22/0.14): a camada
      // perto anda ~3x a longe. prefers-reduced-motion continua sem
      // listener nenhum, então nada se move pra quem pediu menos.
      const dx = current.x * layer.depth * 84;
      const dy = current.y * layer.depth * 56 - current.scroll * layer.depth * 0.38;
      layer.el.style.transform = `${layer.base}translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      if (layer.clouds) {
        // Nuvens deslizam um pouco mais que o planeta: profundidade dentro dele.
        layer.clouds.style.transform =
          `translate(${(current.x * layer.depth * 22).toFixed(1)}px, ${(current.y * layer.depth * 14).toFixed(1)}px)`;
      }
    }
  }

  function tick() {
    raf = 0;
    if (lobby.classList.contains("hide")) return;
    const k = 0.08;
    current.x += (target.x - current.x) * k;
    current.y += (target.y - current.y) * k;
    current.scroll += (target.scroll - current.scroll) * 0.18;
    applyParallax();
    const settled = Math.abs(target.x - current.x) < 0.001
      && Math.abs(target.y - current.y) < 0.001
      && Math.abs(target.scroll - current.scroll) < 0.5;
    if (!settled) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (!reduced && !raf) raf = requestAnimationFrame(tick); };

  if (!reduced) {
    lobby.addEventListener("pointermove", event => {
      target.x = (event.clientX / innerWidth) * 2 - 1;
      target.y = (event.clientY / innerHeight) * 2 - 1;
      wake();
    }, { passive: true });
    lobby.querySelector(".box")?.addEventListener("scroll", event => {
      target.scroll = event.target.scrollTop;
      wake();
    }, { passive: true });
  }
  addEventListener("resize", () => {
    const starCanvas = bg.querySelector(".lb-stars");
    if (starCanvas) drawStars(starCanvas);
  });

  // Reabriu o lobby = mundos novos, gerados na hora.
  let wasHidden = lobby.classList.contains("hide");
  new MutationObserver(() => {
    const hidden = lobby.classList.contains("hide");
    if (wasHidden && !hidden) generate();
    wasHidden = hidden;
  }).observe(lobby, { attributes: true, attributeFilter: ["class"] });

  generate();
}

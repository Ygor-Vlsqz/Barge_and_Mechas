import { Net } from "./net.js";
import { loadBase, generateMap } from "./mapgen.js";
import * as Fish from "./enemies.js";
import * as Wep from "./weapons.js";
import { MECHS } from "./mechs.js";
import { mobileHud } from "./mobile-hud.js";
import { createInputManager } from "./input-manager.js";
import { ISO, DEV_CODE, SAVE_KEY, EDGES, COLORS, PMAX, MW, PW, FISH, PAINT_REGIONS, PAINT_COLORS, PAINT_KEYS, PAINT_CACHE_MAX, UPG } from "./config.js";
import { createFactory, spawnMech, enterMech, updateFactory } from "./factory.js";
const factory = createFactory();

// Câmera e zoom precisam ser acessíveis ao input manager
window.__mbarge_cam = { x: 30, y: 30 };
window.__mbarge_zoom = 0.45;
const cam = window.__mbarge_cam;
let zoom = window.__mbarge_zoom;

const cv = document.getElementById("game");
if (!cv) throw new Error('Não encontrei <canvas id="game"> no HTML.');
const ctx = cv.getContext("2d");
const $ = id => document.getElementById(id);

let BASE = null, MAP = null, G = null, VIEW = null, ended = false;
let matchPaint = new Map();
const PAINT_CACHE = new Map();

const S = {
  myId: "host", online: false, isHost: true, code: null, roster: [],
  device: "pc", inputMode: "keyboard", selectedMech: "Watcher", paused: false,
  dev: { on: false, freeze: false, god: false, oneshot: false, nums: false, hitbox: false, fps: false }
};

let fps = 60;
let vault;
try {
  vault = JSON.parse(localStorage.getItem(SAVE_KEY) || '{"mat":0,"diag":0}');
} catch {
  vault = { mat: 0, diag: 0 };
}
const saveVault = () => localStorage.setItem(SAVE_KEY, JSON.stringify(vault));

// Rastreamento simples do mouse para o painel dev
const mouse = { x: 0, y: 0 };
cv.addEventListener("mousemove", e => { mouse.x = e.clientX; mouse.y = e.clientY; });

const WEAPON_SIZE_COSTS = { small: 2, medium: 3, large: 4, giant: 5 };
const DIAGRAM_SPRITES = {
  upgrade: "sprites/items/diagram_bronze.png",
  weapon: "sprites/items/diagram_silver.png",
  wild: "sprites/items/diagram_gold.png"
};

// Sprite da barcaça — ajuste o caminho se o arquivo tiver outro nome
const BARGE_SPRITE = "sprites/actors/barge.png";

// ===================== IMAGENS E PINTURA =====================
const IMG = new Map();

function img(file) {
  if (!IMG.has(file)) {
    const image = new Image();
    image.src = encodeURI(file);
    IMG.set(file, image);
  }
  const image = IMG.get(file);
  return image.complete && image.naturalWidth ? image : null;
}

function normalizePaintColors(colors) {
  return Object.fromEntries(PAINT_KEYS.map(region => {
    const value = colors?.[region];
    return [region, typeof value === "string" && Object.hasOwn(PAINT_COLORS, value) ? value : "original"];
  }));
}

function readVaultPaint() {
  const unlocked = Object.fromEntries(PAINT_KEYS.map(region => [
    region, vault.paint?.unlocked?.[region] === true
  ]));
  const colors = normalizePaintColors(vault.paint?.colors);
  for (const region of PAINT_KEYS) {
    if (!unlocked[region]) colors[region] = "original";
  }
  return { unlocked, colors };
}

function getPaintedMechSprite(image, path, colors, report) {
  const active = PAINT_KEYS.filter(region => Object.hasOwn(PAINT_COLORS, colors?.[region]));
  if (!active.length) {
    report?.("");
    return image;
  }

  const key = `${path}|${PAINT_KEYS.map(region => colors[region]).join("|")}`;
  if (PAINT_CACHE.has(key)) {
    const cached = PAINT_CACHE.get(key);
    PAINT_CACHE.delete(key);
    PAINT_CACHE.set(key, cached);
    report?.(cached.issue);
    return cached.sprite;
  }

  const maskPath = path.replace(/\.png$/i, ".mask.png");
  const maskName = maskPath.split("/").pop();
  const mask = img(maskPath);
  if (!mask) {
    report?.(IMG.get(maskPath)?.complete
      ? `Máscara não carregada: ${maskName}.`
      : `Carregando máscara: ${maskName}…`);
    return image;
  }
  if (mask.naturalWidth !== image.naturalWidth || mask.naturalHeight !== image.naturalHeight) {
    report?.(`A máscara ${maskName} precisa ter as mesmas dimensões do sprite.`);
    return image;
  }

  const painted = document.createElement("canvas");
  const maskCanvas = document.createElement("canvas");
  painted.width = maskCanvas.width = image.naturalWidth;
  painted.height = maskCanvas.height = image.naturalHeight;

  const paintCtx = painted.getContext("2d", { willReadFrequently: true });
  const maskCtx = maskCanvas.getContext("2d", { willReadFrequently: true });
  if (!paintCtx || !maskCtx) {
    report?.("Não foi possível preparar a pintura no navegador.");
    return image;
  }

  const palette = Array(3).fill(null);
  for (const region of active) {
    const channel = PAINT_REGIONS[region].mask.indexOf(255);
    palette[channel] = { region, color: PAINT_COLORS[colors[region]] };
  }

  const found = new Set();
  let sprite = image;
  let issue = "";
  try {
    paintCtx.drawImage(image, 0, 0);
    maskCtx.drawImage(mask, 0, 0);
    const pixels = paintCtx.getImageData(0, 0, painted.width, painted.height);
    const maskData = maskCtx.getImageData(0, 0, painted.width, painted.height).data;
    const data = pixels.data;

    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3] || !maskData[i + 3]) continue;
      const r = maskData[i], g = maskData[i + 1], b = maskData[i + 2];
      const channel = r >= 32 && r >= 2 * Math.max(g, b) ? 0
        : g >= 32 && g >= 2 * Math.max(r, b) ? 1
        : b >= 32 && b >= 2 * Math.max(r, g) ? 2 : -1;
      const paint = palette[channel];
      if (!paint) continue;
      found.add(paint.region);

      const brightness = Math.max(data[i], data[i + 1], data[i + 2]) / 255;
      const strength = maskData[i + 3] / 255;
      for (let c = 0; c < 3; c++) {
        const tinted = paint.color[c] * brightness;
        data[i + c] += (tinted - data[i + c]) * strength;
      }
    }
    if (found.size) {
      paintCtx.putImageData(pixels, 0, 0);
      sprite = painted;
    }
    const missing = active.filter(region => !found.has(region));
    if (missing.length) {
      const labels = missing.map(region => PAINT_REGIONS[region].label).join(", ");
      issue = `Sem marcação sobre o mecha em ${maskName}: ${labels}.`;
    }
  } catch (error) {
    issue = `Não foi possível ler a máscara ${maskName}.`;
    console.warn("Não foi possível aplicar a máscara:", path, error);
  }

  PAINT_CACHE.set(key, { sprite, issue });
  if (PAINT_CACHE.size > PAINT_CACHE_MAX) PAINT_CACHE.delete(PAINT_CACHE.keys().next().value);
  report?.(issue);
  return sprite;
}

function setupPaintPreview(panel) {
  const style = document.createElement("style");
  style.textContent = `
    #lobby > .box:has(#mech-paint-layout) { width: min(720px, 92vw); min-width: 0; }
    #mech-paint { min-inline-size: 0; }
    #mech-paint-layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; align-items: start; }
    #mech-paint-controls { display: grid; gap: 8px; min-width: 0; }
    #mech-paint-controls .paint-region { display: grid; gap: 6px; min-width: 0; }
    #mech-paint-controls select { width: 100%; min-width: 0; }
    #mech-paint-controls button { white-space: normal; }
    #mech-paint-controls button[hidden] { display: none; }
    #mech-paint-preview {
      display: grid; gap: 6px; min-width: 0; margin: 0; padding: 10px;
      border: 1px solid #334155; border-radius: 10px;
      background: radial-gradient(ellipse at center, #1e3a50, #0b1220 75%);
      text-align: center;
    }
    #mech-paint-preview figcaption { color: #bae6fd; font-weight: 700; }
    #mech-paint-preview canvas { display: block; width: 100%; height: auto; max-width: 280px; margin: 0 auto; touch-action: auto; }
    #mech-paint-preview-note { margin: 0; color: #fde68a; font-size: 12px; overflow-wrap: anywhere; }
    #mech-paint-preview-note[hidden] { display: none; }
    @media (max-width: 540px) {
      #mech-paint-layout { grid-template-columns: minmax(0, 1fr); }
      #mech-paint-preview { grid-row: 1; }
      #mech-paint-preview canvas { max-width: 190px; }
    }
  `;
  document.head.appendChild(style);

  const layout = document.createElement("div");
  layout.id = "mech-paint-layout";
  const controls = document.createElement("div");
  controls.id = "mech-paint-controls";
  const figure = document.createElement("figure");
  figure.id = "mech-paint-preview";
  const caption = document.createElement("figcaption");
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 240;
  canvas.setAttribute("aria-hidden", "true");
  const previewCtx = canvas.getContext("2d");

  const note = document.createElement("p");
  note.id = "mech-paint-preview-note";
  note.hidden = true;
  function report(message) {
    if (note.textContent !== message) note.textContent = message;
    note.hidden = !message;
  }

  figure.append(caption, canvas, note);
  layout.append(controls, figure);
  for (const card of panel.querySelectorAll("[data-paint-region]")) controls.appendChild(card);
  panel.insertBefore(layout, $("mech-paint-status"));

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const poses = [
    { label: "Nordeste", side: "back", flip: false },
    { label: "Sudeste", side: "front", flip: false },
    { label: "Sudoeste", side: "front", flip: true },
    { label: "Noroeste", side: "back", flip: true }
  ];
  const poseMs = 1000;
  const spriteSize = 214;
  let colors = normalizePaintColors();
  let raf = 0, visible = false, startedAt = null, lastDraw = -Infinity;
  caption.textContent = "Prévia do mecha";

  function draw(now) {
    raf = 0;
    if (!visible) return;
    if (now - lastDraw >= 32) {
      startedAt ??= now;
      lastDraw = now;
      const selected = $("sel-mech")?.value;
      const type = Object.hasOwn(MECHS, selected) ? selected : "Watcher";
      const mech = MECHS[type];
      const index = reducedMotion.matches ? 1 : Math.floor((now - startedAt) / poseMs) % poses.length;
      const pose = poses[index];
      const title = `${type} · ${pose.label}`;
      if (caption.textContent !== title) caption.textContent = title;

      img(mech.sprites.front);
      img(mech.sprites.back);
      const path = mech.sprites[pose.side];
      const image = img(path);
      previewCtx.clearRect(0, 0, canvas.width, canvas.height);
      if (image) {
        const sprite = getPaintedMechSprite(image, path, colors, report);
        previewCtx.save();
        previewCtx.translate(canvas.width / 2, canvas.height / 2);
        if (pose.flip) previewCtx.scale(-1, 1);
        previewCtx.drawImage(sprite, -spriteSize / 2, -spriteSize / 2, spriteSize, spriteSize);
        previewCtx.restore();
      } else {
        const filename = path.split("/").pop();
        report(IMG.get(path)?.complete ? `Sprite não carregado: ${filename}.` : `Carregando ${filename}…`);
      }
    }
    raf = requestAnimationFrame(draw);
  }

  if (previewCtx) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) {
        startedAt = null;
        lastDraw = -Infinity;
        raf = requestAnimationFrame(draw);
      } else if (!visible && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    observer.observe(figure);
  } else {
    caption.textContent = "Prévia indisponível";
  }

  return {
    setColors(nextColors) {
      colors = nextColors;
      lastDraw = -Infinity;
    }
  };
}

function bindPaintLobby() {
  const panel = $("mech-paint");
  if (!panel) return;

  const status = $("mech-paint-status");
  const formatMat = new Intl.NumberFormat("pt-BR");
  const preview = setupPaintPreview(panel);

  function refresh(message = "A pintura usa os materiais do seu Cofre.") {
    const paint = readVaultPaint();
    preview.setColors(paint.colors);
    $("v-mat").textContent = vault.mat;

    for (const region of PAINT_KEYS) {
      const select = panel.querySelector(`[data-paint-select="${region}"]`);
      const button = panel.querySelector(`[data-paint-buy="${region}"]`);
      const { cost } = PAINT_REGIONS[region];
      const unlocked = paint.unlocked[region];
      select.value = paint.colors[region];
      select.disabled = !unlocked;
      button.textContent = `Desbloquear — ${formatMat.format(cost)} Mat`;
      button.hidden = unlocked;
      button.disabled = unlocked || !Number.isFinite(vault.mat) || vault.mat < cost;
      button.title = !unlocked && button.disabled ? "Materiais insuficientes no Cofre" : "";
    }
    status.textContent = message;
  }

  function commit(paint, cost, message, syncColor) {
    const previousPaint = vault.paint;
    const previousMat = vault.mat;
    vault.paint = paint;
    vault.mat -= cost;

    try {
      saveVault();
    } catch (error) {
      vault.mat = previousMat;
      vault.paint = previousPaint;
      refresh("Não foi possível salvar a pintura. Nenhum material foi gasto.");
      console.warn("Falha ao salvar a pintura.", error);
      return;
    }
    refresh(message);
    if (syncColor && S.online && !S.isHost) sendMechChoice();
  }

  panel.addEventListener("click", event => {
    const region = event.target.closest("button[data-paint-buy]")?.dataset.paintBuy;
    if (!PAINT_KEYS.includes(region)) return;
    const { cost, label } = PAINT_REGIONS[region];
    const paint = readVaultPaint();
    if (paint.unlocked[region]) return;
    if (!Number.isFinite(vault.mat) || vault.mat < cost) {
      refresh("Materiais insuficientes no Cofre.");
      return;
    }
    paint.unlocked[region] = true;
    commit(paint, cost, `${label}: pintura desbloqueada.`, false);
  });

  panel.addEventListener("change", event => {
    const region = event.target.dataset.paintSelect;
    if (!PAINT_KEYS.includes(region)) return;
    const paint = readVaultPaint();
    const color = event.target.value;
    if (!paint.unlocked[region] || (color !== "original" && !Object.hasOwn(PAINT_COLORS, color))) {
      refresh();
      return;
    }
    paint.colors[region] = color;
    commit(paint, 0, `${PAINT_REGIONS[region].label}: cor salva.`, true);
  });
  refresh();
}

// ===================== CÂMERA ISO =====================
function w2s(x, y, z = 0) {
  return {
    x: ((x - y) - (cam.x - cam.y)) * ISO.W / 2 * zoom + cv.width / 2,
    y: ((x + y) - (cam.x + cam.y)) * ISO.H / 2 * zoom - z * ISO.Z * zoom + cv.height / 2
  };
}
const ws = (x, y, z = 0) => w2s(x, y, z + MAP.gz(x, y));
const dk = (x, y) => Math.floor(x) + Math.floor(y) + 1 + (MAP.gz(x, y) + 0.5) * 0.01;

function s2w(sx, sy) {
  const a = (sx - cv.width / 2) / (ISO.W / 2 * zoom) + (cam.x - cam.y);
  const b = (sy - cv.height / 2) / (ISO.H / 2 * zoom) + (cam.x + cam.y);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

// ===================== INTERFACE =====================
function buildUI() {
  if (!vault || typeof vault !== "object" || Array.isArray(vault)) vault = { mat: 0, diag: 0 };

  document.body.insertAdjacentHTML("beforeend", `
<div id="lobby" class="ov"><div class="box">
  <h1>MECHA <b>BARGE</b></h1>
  <div>Cofre: <b id="v-mat"></b> Mat • <b id="v-diag"></b> Diag</div>
  <input id="in-name" placeholder="Seu nome" maxlength="12">
  ${$("tpl-mech-paint")?.innerHTML ?? ""}
  <label for="sel-dev">Plataforma</label>
  <select id="sel-dev">
    <option value="auto">Dispositivo: Auto</option>
    <option value="pc">💻 PC</option>
    <option value="mobile">📱 Celular</option>
  </select>
  <label for="sel-input">Controle para esta guia</label>
  <select id="sel-input">
    <option value="keyboard">⌨️ Teclado</option>
    <option value="gamepad">🎮 Joystick</option>
  </select>
  <label for="sel-mech">Mecha</label>
  <select id="sel-mech">
    <option value="Watcher">Watcher</option>
    <option value="Juggler">Juggler</option>
    <option value="Roamer">Roamer</option>
    <option value="Skipper">Skipper</option>
    <option value="Teacher">Teacher</option>
    <option value="Stinger">Stinger</option>
    <option value="Islander">Islander</option>
  </select>
  <div class="row">
    <button id="b-solo">Jogar Solo</button>
    <button id="b-host">Criar Sala</button>
  </div>
  <div class="row">
    <input id="in-code" maxlength="4" placeholder="CÓDIGO">
    <button id="b-join">Entrar</button>
  </div>
  <div id="room"></div>
  <button id="b-start" class="hide">🚀 Iniciar Expedição</button>
  <label><input type="checkbox" id="chk-dev"> Mostrar opções Dev/Debug</label>
</div></div>
<div id="hud" class="hide">
  <span id="h-wave"></span>
  <span id="h-loot"></span>
  <span id="h-me"></span>
</div>
<div id="prompt" class="hide"></div>
<div id="log"></div>
<div id="vote" class="ov hide"><div class="box">
  <h2>Pausa entre ondas</h2>
  <p id="vote-info"></p>
  <div class="row">
    <button id="b-stay">✅ Ficar (Y / B3)</button>
    <button id="b-leave">🚀 Extrair (N / B2)</button>
  </div>
</div></div>
<div id="term" class="ov hide"><div class="box wide">
  <h2>Terminal da Barcaça</h2>
  <p id="term-info"></p>
  <div id="term-list" class="grid"></div>
  <div class="row">
    <button id="b-repair">🔧 Reparar +80 (20 Mat)</button>
    <button id="b-term-close">Fechar</button>
  </div>
</div></div>
<div id="pause" class="ov hide"><div class="box">
  <h2>Pausa</h2>
  <button id="b-resume">Continuar</button>
  <button id="b-quit">Sair da partida</button>
</div></div>
<div id="end" class="ov hide"><div class="box">
  <h2 id="end-t"></h2>
  <p id="end-d"></p>
  <button onclick="location.reload()">Voltar ao lobby</button>
</div></div>
<div id="devp" class="hide"></div>`);

  $("v-mat").textContent = vault.mat;
  $("v-diag").textContent = vault.diag;
  $("in-name").value = localStorage.getItem("mbarge_name") || "";
  $("sel-mech").value = S.selectedMech;
  bindPaintLobby();

  $("sel-input").onchange = e => S.inputMode = e.target.value;
  $("sel-mech").onchange = e => {
    S.selectedMech = e.target.value;
    if (S.online && !S.isHost) sendMechChoice();
  };
  $("b-solo").onclick = () => {
    readLobbySelection();
    S.online = false;
    S.isHost = true;
    S.roster = [{ id: "host", name: myName(), mechType: S.selectedMech }];
    startAsHost();
  };
  $("b-host").onclick = () => {
    readLobbySelection();
    S.online = true;
    S.isHost = true;
    S.code = genCode();
    S.roster = [{ id: "host", name: myName(), mechType: S.selectedMech }];
    Net.host(S.code);
    $("b-start").classList.remove("hide");
    renderRoom();
  };
  $("b-join").onclick = () => {
    const code = $("in-code").value.trim().toUpperCase();
    if (code.length !== 4) return alert("Código inválido");
    readLobbySelection();
    S.online = true;
    S.isHost = false;
    S.code = code;
    Net.join(code, myName());
    $("room").textContent = "Conectando...";
    setTimeout(sendMechChoice, 600);
  };
  $("b-start").onclick = startAsHost;
  $("chk-dev").onchange = e => {
    if (!e.target.checked) {
      S.dev.on = false;
      $("devp").classList.add("hide");
      return;
    }
    if (prompt("Código de acesso Dev:") !== DEV_CODE) {
      e.target.checked = false;
      return alert("Código inválido");
    }
    S.dev.on = true;
    buildDev();
  };
  $("b-stay").onclick = () => vote("stay");
  $("b-leave").onclick = () => vote("leave");
  $("b-repair").onclick = () => act({ t: "repair" });
  $("b-term-close").onclick = () => $("term").classList.add("hide");
  $("term-list").onclick = e => {
    const upgrade = e.target.dataset?.buy;
    if (upgrade) act({ t: "buy", u: upgrade });
  };
  $("b-resume").onclick = togglePause;
  $("b-quit").onclick = () => {
    $("pause").classList.add("hide");
    if (S.isHost) hostEnd();
    else {
      Net.peer?.destroy();
      showEnd("Você saiu", "Saiu no meio da onda: loot perdido.");
    }
  };
}

function readLobbySelection() {
  localStorage.setItem("mbarge_name", myName());
  const device = $("sel-dev")?.value || "auto";
  const isTouch = matchMedia("(pointer:coarse)").matches
    || navigator.maxTouchPoints > 0 || "ontouchstart" in window;
  S.device = device === "auto" ? (isTouch ? "mobile" : "pc") : device;
  S.inputMode = $("sel-input")?.value || "keyboard";
  S.selectedMech = $("sel-mech")?.value || "Watcher";
}

function sendMechChoice() {
  try {
    Net.send({ t: "mechSelect", mechType: S.selectedMech, paint: readVaultPaint().colors });
  } catch (error) {
    console.warn("A escolha do mecha ainda não pôde ser enviada.", error);
  }
}

const myName = () => ($("in-name").value.trim() || "Piloto").slice(0, 12);

function genCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 4 }, () => chars[Math.random() * chars.length | 0]).join("");
}

function renderRoom() {
  const room = $("room");
  room.replaceChildren();
  if (S.code) {
    const code = document.createElement("b");
    code.style.cssText = "color:#fbbf24;font-size:18px";
    code.textContent = S.code;
    room.append("Sala: ", code, ` (${S.roster.length}/8)`, document.createElement("br"));
  }
  S.roster.forEach((player, index) => {
    const row = document.createElement("div");
    row.style.color = COLORS[index] || "";
    row.textContent = `● ${player.name} — ${player.mechType || "Watcher"}${index === 0 ? " (host)" : ""}`;
    room.append(row);
  });
}

function log(message, color = "#cbd5e1") {
  const item = document.createElement("div");
  item.textContent = message;
  item.style.color = color;
  $("log").appendChild(item);
  setTimeout(() => item.remove(), 5000);
}

function say(message, color) {
  log(message, color);
  if (S.online && S.isHost) Net.broadcast({ t: "log", m: message, c: color });
}

function showEnd(title, description) {
  ended = true;
  $("end-t").textContent = title;
  $("end-d").textContent = description;
  $("end").classList.remove("hide");
}

function extracted(share) {
  vault.mat += share.mat;
  vault.diag += share.diag;
  saveVault();
  showEnd("🚀 Extração concluída!", `+${share.mat} Mat • +${share.diag} Diag • Ondas: ${VIEW?.wave || 0}`);
}

function togglePause() {
  if (!$("term").classList.contains("hide")) {
    $("term").classList.add("hide");
    return;
  }
  if (!MAP || ended) return;
  S.paused = !$("pause").classList.toggle("hide");
}

function toggleTerminal() {
  $("term").classList.toggle("hide");
  renderTerminal();
}

function act(message) {
  if (S.isHost) hostEvent({ ...message, id: S.myId });
  else Net.send(message);
}

function vote(choice) {
  if (VIEW?.phase === "vote" && !VIEW.votes[S.myId]) act({ t: "vote", c: choice });
}

// ===================== REDE =====================
Net.onEvent = data => S.isHost ? hostEvent(data) : clientEvent(data);
Net.onInput = (id, data) => {
  const player = G?.players.find(item => item.id === id);
  if (!player) return;
  const old = player.input || {};
  player.input = { ...data };
  for (const key of EDGES) player.input[key] = !!(data[key] || old[key]);
};
Net.onState = data => { VIEW = data; };

function syncRoster() {
  Net.broadcast({ t: "roster", roster: S.roster });
  renderRoom();
}

function hostEvent(data) {
  switch (data.t) {
    case "error":
      alert("Erro de rede: " + data.msg);
      break;
    case "hello": {
      if (G) return Net.sendTo(data.id, { t: "busy" });
      if (S.roster.length >= 8) return Net.sendTo(data.id, { t: "full" });
      S.roster.push({ id: data.id, name: (data.name || "Piloto").slice(0, 12), mechType: "Watcher" });
      syncRoster();
      break;
    }
    case "mechSelect": {
      const player = S.roster.find(item => item.id === data.id);
      const type = typeof data.mechType === "string" && Object.hasOwn(MECHS, data.mechType)
        ? data.mechType : "Watcher";
      if (player) {
        player.mechType = type;
        if (!G) player.paint = normalizePaintColors(data.paint);
      }
      const gamePlayer = G?.players.find(item => item.id === data.id);
      if (gamePlayer) gamePlayer.mechType = type;
      if (!G) syncRoster();
      break;
    }
    case "leave": {
      S.roster = S.roster.filter(item => item.id !== data.id);
      const player = G?.players.find(item => item.id === data.id);
      if (player) {
        dropTow(player);
        G.players = G.players.filter(item => item !== player);
        say(`${player.name} saiu da partida`, "#fbbf24");
      }
      if (!G) syncRoster();
      break;
    }
    case "vote":
      handleVote(data.id, data.c);
      break;
    case "buy":
      if (G) buy(data.u);
      break;
    case "repair": {
      if (!G || G.loot.mat < 20) break;
      const player = G.players.find(item => item.id === data.id);
      const barge = G.barges[player?.base || 0];
      if (!barge) break;
      G.loot.mat -= 20;
      barge.hp = Math.min(barge.maxHp, barge.hp + 80);
      break;
    }
    case "dev":
      devAction(data);
      break;
    case "devflag":
      if (data.k in S.dev) S.dev[data.k] = data.v;
      break;
  }
}

function clientEvent(data) {
  switch (data.t) {
    case "roster":
      S.roster = data.roster;
      renderRoom();
      break;
    case "start":
      S.myId = Net.myId;
      beginGame(data.seed, data.roster);
      break;
    case "log":
      log(data.m, data.c);
      break;
    case "hostEnding":
      log("⚠️ O host vai encerrar a partida em 5s! Seu loot será salvo.", "#fbbf24");
      break;
    case "extracted":
      extracted(data);
      Net.peer?.destroy();
      break;
    case "end":
      showEnd(data.title, data.desc);
      break;
    case "hostLeft":
      if (!ended) showEnd("📡 Conexão perdida", "O host saiu da partida.");
      break;
    case "full":
    case "busy":
      alert("Sala cheia ou partida já em andamento.");
      break;
    case "error":
      alert("Erro de rede: " + data.msg);
      break;
  }
}

// ===================== INÍCIO DA PARTIDA =====================
function startAsHost() {
  readLobbySelection();
  const host = S.roster.find(item => item.id === S.myId);
  if (host) {
    host.mechType = S.selectedMech;
    host.paint = readVaultPaint().colors;
  }
  const seed = Math.random() * 1e9 | 0;
  Net.broadcast({ t: "start", seed, roster: S.roster });
  beginGame(seed, S.roster);
}

function beginGame(seed, roster) {
  MAP = generateMap(BASE, roster.length, seed);
  matchPaint = new Map(roster.map(entry => [entry.id, normalizePaintColors(entry.paint)]));
  $("lobby").classList.add("hide");
  $("hud").classList.remove("hide");
  if (S.device === "mobile") mobileHud.enable();

  const localIndex = Math.max(0, roster.findIndex(item => item.id === S.myId));
  const baseIndex = Math.floor(localIndex / 4) % MAP.bases.length;
  const spawn = MAP.bases[baseIndex].spawns[localIndex % 4];
  cam.x = spawn.x;
  cam.y = spawn.y;

  log(`🗺️ Bioma: ${MAP.biomeName}`, "#7dd3fc");
  $("b-stay").textContent = S.device === "mobile" ? "✅ Ficar" : `✅ Ficar (${K().stay})`;
  $("b-leave").textContent = S.device === "mobile" ? "🚀 Extrair" : `🚀 Extrair (${K().leave})`;
  if (S.isHost) {
    G = newGame(roster);
    VIEW = pack();
  }
}

function newGame(roster) {
  Fish.enemies.length = 0;

  const game = {
    wave: 0, phase: "prep", timer: 5, toSpawn: 0, spawnT: 0, votes: {},
    loot: { mat: 15, diag: 0, weaponDiag: 0, wildDiag: 0 }, lvl: {}, parts: {},
    enemies: Fish.enemies, shots: [], carcasses: [], pickups: [], blocks: [], mines: [], fx: [],
    impacts: [], drones: [], clones: [],
    nid: 1, _t: []
  };

  game.barges = MAP.bases.map(base => ({
    x: base.barge.x, y: base.barge.y, hp: 50000, maxHp: 50000, size: 2, cd: 0
  }));

  game.players = roster.map((entry, index) => {
    const baseIndex = Math.floor(index / 4) % MAP.bases.length;
    const spawn = MAP.bases[baseIndex].spawns[index % 4] || MAP.bases[baseIndex].spawns[0];
    const mechType = Object.hasOwn(MECHS, entry.mechType) ? entry.mechType : "Watcher";
    const baseStats = MECHS[mechType];

    return {
      id: entry.id,
      name: entry.name,
      color: COLORS[index],
      base: baseIndex,
      mechType,
      mode: "mecha",
      x: spawn.x,
      y: spawn.y,
      z: 0,
      vz: 0,
      ang: -Math.PI / 2,
      aim: 0,
      hp: baseStats.hp,
      maxHp: baseStats.hp,
      wreck: 0,
      respawn: 0,
      pilot: { x: spawn.x, y: spawn.y, hp: PMAX, ang: 0 },
      cd: 0,
      specialCd: 0,
      special2Cd: 0,
      tow: [],
      captured: null,
      dash: 0,
      input: {},

      weaponConfigIndex: 0,
      unlockedBlueprints: ["blaster-a", "blaster-b"],
      equippedWeapons: [
        Wep.createWeaponInstance("blaster-a")
      ],
      furyHive: 0,
      grown: false,
      grownTimer: 0
    };
  });

  return game;
}

// ===================== SISTEMA DE ARMAS =====================
function getPlayerConfig(player) {
  if (player.mode === "pilot") return Wep.PILOT_CONFIG;
  const mechConfigs = Wep.MECH_CONFIGS[player.mechType] || Wep.MECH_CONFIGS["Watcher"];
  return mechConfigs[player.weaponConfigIndex || 0];
}

function updatePlayerWeapons(player, dt, isShooting) {
  const config = getPlayerConfig(player);
  const bonus = config.bonus || {};
  const reloadMultiplier = bonus.reloadSpd || 1.0;

  for (const inst of player.equippedWeapons) {
    const def = Wep.WEAPONS[inst.id];
    if (!def) continue;

    inst.cooldown = Math.max(0, inst.cooldown - dt);

    if (def.reloadType === "magazine") {
      if (inst.reloading) {
        inst.reloadProgress += dt * reloadMultiplier;
        if (inst.reloadProgress >= def.reloadTime) {
          inst.ammo = def.magSize;
          inst.reloading = false;
          inst.reloadProgress = 0;
        }
      }
    } else if (def.reloadType === "bullet") {
      if (inst.ammo < def.magSize) {
        inst.reloadProgress += dt * reloadMultiplier;
        if (inst.reloadProgress >= def.reloadTime) {
          inst.ammo++;
          inst.reloadProgress = 0;
        }
      }
    } else if (def.reloadType === "belt") {
      if (isShooting) {
        inst.idleTimer = 0;
      } else {
        inst.idleTimer += dt;
        if (inst.idleTimer >= 0.3 && inst.ammo < def.magSize) {
          inst.reloadProgress += dt * reloadMultiplier;
          if (inst.reloadProgress >= def.reloadTime) {
            inst.ammo++;
            inst.reloadProgress = 0;
          }
        }
      }
    }
  }
}

function fireEquippedWeapon(player, inst, aimAngle) {
  const def = Wep.WEAPONS[inst.id];
  const config = getPlayerConfig(player);
  const bonus = config.bonus || {};

  if (def.reloadType === "magazine" && inst.reloading) {
    fx(player.x, player.y, "TRAVADO", "#ef4444");
    inst.reloadProgress = 0;
    return;
  }

  if (inst.ammo <= 0) {
    if (def.reloadType === "magazine") {
      inst.reloading = true;
      inst.reloadProgress = 0;
    }
    return;
  }

  if (inst.cooldown > 0) return;

  const fireRateMult = bonus.fireRate || 1.0;
  inst.cooldown = def.fireRate / fireRateMult;
  inst.ammo--;

  const dmgMult = (bonus.dmg || 1.0) * (1 + 0.15 * L("dmg"));
  const dmg = Math.round(def.dmg * dmgMult);
  // altura absoluta do projétil = chão + altura do mecha
  const z0 = (MAP.gz ? MAP.gz(player.x, player.y) : 0) + (player.z || 0) + 0.5;
  const bulletSprite = def.bulletSprite || "sprites/effects/laserBlue02.png";

  if (def.type === "spread") {
    const half = (def.count - 1) / 2;
    for (let i = 0; i < def.count; i++) {
      const offset = half === 0 ? 0 : (i - half) * (def.spreadAngle / half);
      const angle = aimAngle + offset;
      G.shots.push({
        x: player.x, y: player.y, z0,
        vx: Math.cos(angle) * def.spd,
        vy: Math.sin(angle) * def.spd,
        dmg, life: def.range, f: "p", by: player.id,
        sprite: bulletSprite
      });
    }
  } else if (def.type === "grenade") {
    const aoeBonus = bonus.aoeRadius || 1.0;
    G.shots.push({
      x: player.x, y: player.y, z0,
      vx: Math.cos(aimAngle) * def.spd,
      vy: Math.sin(aimAngle) * def.spd,
      dmg, life: def.range, aoe: def.aoe * aoeBonus, f: "bomb", by: player.id,
      sprite: bulletSprite
    });
  } else {
    G.shots.push({
      x: player.x, y: player.y, z0,
      vx: Math.cos(aimAngle) * def.spd,
      vy: Math.sin(aimAngle) * def.spd,
      dmg, life: def.range, pierce: def.pierce || 0, f: "p", by: player.id,
      sprite: bulletSprite
    });
  }

  if (inst.ammo <= 0 && def.reloadType === "magazine") {
    inst.reloading = true;
    inst.reloadProgress = 0;
  }
}

function craftWeapon(player, weaponId) {
  const def = Wep.WEAPONS[weaponId];
  if (!def) return false;

  const size = def.size || "medium";
  const cost = WEAPON_SIZE_COSTS[size] ?? 3;

  const weaponDiag = G.loot.weaponDiag || 0;
  const wildDiag = G.loot.wildDiag || 0;
  const totalAvailable = weaponDiag + wildDiag;

  if (totalAvailable < cost) {
    say(`❌ Diagramas insuficientes para ${def.name} (Porte ${size}): precisa de ${cost}`, "#f87171");
    return false;
  }

  const usedWeaponDiag = Math.min(weaponDiag, cost);
  const usedWildDiag = cost - usedWeaponDiag;

  G.loot.weaponDiag -= usedWeaponDiag;
  G.loot.wildDiag -= usedWildDiag;

  if (!player.unlockedBlueprints.includes(weaponId)) {
    player.unlockedBlueprints.push(weaponId);
  }

  say(`🛠️ ${def.name} fabricada! (-${usedWeaponDiag} Prata, -${usedWildDiag} Curinga)`, "#38bdf8");
  return true;
}

// ===================== CONTROLES =====================
const myP = () => VIEW?.players.find(player => player.id === S.myId);
const actorV = player => player.mode === "mecha" ? player : player.pilot;

function mechWidth(type) {
  const mech = MECHS[type] || MECHS.Watcher;
  const w = mech.size?.w || 1;
  return Math.max(MW, w * 0.9);
}

function getLocalTags() {
  const me = myP();
  if (!me) return new Set();
  const mech = MECHS[me.mechType] || MECHS.Watcher;
  const tags = new Set(mech.tags || []);
  for (const w of me.weapons || []) {
    const def = Wep.WEAPONS[w.id];
    if (def?.tags) def.tags.forEach(t => tags.add(t));
  }
  return tags;
}

const inputManager = createInputManager({
  state: S,
  getView: () => VIEW,
  myP,
  actorV,
  onTerminal: toggleTerminal,
  onVoteStay: () => vote("stay"),
  onVoteLeave: () => vote("leave"),
  onPause: togglePause
});

const K = () => inputManager.hints();
const readInput = () => inputManager.read();
const clearEdges = () => inputManager.clear();

// ===================== SIMULAÇÃO DO HOST =====================
const L = id => G.lvl[id] || 0;

function stats(player) {
  const mech = MECHS[player.mechType] || MECHS.Watcher;
  const fireRateMult = player.furyHive > 0 ? 2.0 : 1.0;
  const speedMult = player.furyHive > 0 ? 1.5 : 1.0;
  return {
    dmg: mech.damage * (1 + 0.15 * L("dmg")),
    rof: mech.rate / (1 + 0.12 * L("rof")) / fireRateMult,
    hp: mech.hp + 40 * L("hull"),
    spd: mech.speed * (1 + 0.08 * L("speed")) * speedMult,
    shots: 1 + L("multi")
  };
}

function blocked(x, y, width, air, fromHeight, ignoreHeight = false) {
  const half = width / 2;
  if (x - half < 0.2 || y - half < 0.2 || x + half > MAP.w - 0.2 || y + half > MAP.h - 0.2) return true;
  if (!air) {
    for (let gx = Math.floor(x - half); gx <= Math.floor(x + half); gx++) {
      for (let gy = Math.floor(y - half); gy <= Math.floor(y + half); gy++) {
        if (MAP.isSolid(gx, gy)) return true;
        if (width >= MW && !ignoreHeight && MAP.rampWidth?.(gx, gy) === 1) return true;
        if (!ignoreHeight && fromHeight != null
          && Math.abs(MAP.gz(gx + 0.5, gy + 0.5) - fromHeight) > 0.6) return true;
      }
    }
  }
  for (const block of G.blocks) {
    if (block.hp > 0 && Math.abs(x - block.x) < half + 0.5 && Math.abs(y - block.y) < half + 0.5) return true;
  }
  for (const barge of G.barges) {
    const size = barge.size / 2;
    if (x + half > barge.x - size && x - half < barge.x + size
      && y + half > barge.y - size && y - half < barge.y + size) return true;
  }
  return false;
}

function move(object, dx, dy, width, air, ignoreHeight = false) {
  const fromHeight = air || ignoreHeight ? null : MAP.gz(object.x, object.y);
  if (!blocked(object.x + dx, object.y, width, air, fromHeight, ignoreHeight)) object.x += dx;
  if (!blocked(object.x, object.y + dy, width, air, fromHeight, ignoreHeight)) object.y += dy;
}

function fixPos(object, width) {
  if (!blocked(object.x, object.y, width, false, null)) return;
  for (let radius = 0.5; radius < 8; radius += 0.5) {
    for (let angle = 0; angle < 6.28; angle += 0.5) {
      const x = object.x + Math.cos(angle) * radius;
      const y = object.y + Math.sin(angle) * radius;
      if (!blocked(x, y, width, false, null)) {
        object.x = x;
        object.y = y;
        return;
      }
    }
  }
}

function pushOut(object, barge) {
  const half = barge.size / 2 + 0.8;
  const dx = object.x - barge.x, dy = object.y - barge.y;
  if (Math.abs(dx) >= half || Math.abs(dy) >= half) return;
  if (Math.abs(dx) > Math.abs(dy)) object.x = barge.x + Math.sign(dx || 1) * half;
  else object.y = barge.y + Math.sign(dy || 1) * half;
}

const nearBarge = (actor, extra) => G.barges.find(barge =>
  Math.abs(actor.x - barge.x) < barge.size / 2 + extra
  && Math.abs(actor.y - barge.y) < barge.size / 2 + extra);

function nearestEnemy(actor, radius) {
  let best = null, bestDistance = radius;
  for (const enemy of G.enemies) {
    if (enemy.capturedBy || enemy.hp <= 0) continue;
    const distance = Math.hypot(enemy.x - actor.x, enemy.y - actor.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = enemy;
    }
  }
  return best;
}

function towIds(player) {
  if (Array.isArray(player.tow)) return player.tow;
  return player.tow == null ? [] : [player.tow];
}

function dropTow(player) {
  for (const id of towIds(player)) {
    const carcass = G.carcasses.find(item => item.id === id);
    if (carcass) carcass.by = null;
  }
  player.tow = [];
}

function fx(x, y, text, color) {
  G.fx.push({ x, y, txt: text, c: color, t: 0.8 });
}

function damageEnemy(enemy, amount, color = "#fde047", by = null) {
  if (!enemy || enemy.hp <= 0) return;
  // Se o inimigo estava pacífico, qualquer dano o desperta
  if (enemy.pacified && by) {
    enemy.pacified = false;
    enemy.pacifiedBy = null;
  }
  const damage = S.dev.oneshot ? enemy.hp : amount;
  Fish.hurt(enemy, damage, by);
  fx(enemy.x, enemy.y, Math.round(damage), color);
}

function damageEnemiesInRadius(x, y, radius, amount, by = null) {
  for (const enemy of G.enemies) {
    if (!enemy.capturedBy && Math.hypot(enemy.x - x, enemy.y - y) <= radius) {
      damageEnemy(enemy, amount, "#fde047", by);
    }
  }
}

function pushEnemiesFrom(x, y, radius, force, damage = 0, by = null) {
  for (const enemy of G.enemies) {
    if (enemy.capturedBy) continue;
    const dx = enemy.x - x, dy = enemy.y - y;
    const distance = Math.hypot(dx, dy) || 0.01;
    if (distance > radius) continue;
    if (damage > 0) damageEnemy(enemy, damage, "#fde047", by);
    const amount = force * (1 - distance / radius);
    enemy.x += dx / distance * amount;
    enemy.y += dy / distance * amount;
  }
}

function update(dt) {
  G._t = [];
  for (const player of G.players) {
    if (player.respawn > 0) continue;
    const radius = player.mode === "mecha" ? (player.grown ? 1.8 : mechWidth(player.mechType) / 2) : PW / 2;
    if (player.mode === "mecha") G._t.push({ x: player.x, y: player.y, r: radius, k: "mecha", p: player });
    else G._t.push({ x: player.pilot.x, y: player.pilot.y, r: 0.3, k: "pilot", p: player });
  }
  for (const barge of G.barges) G._t.push({ x: barge.x, y: barge.y, r: barge.size / 2, k: "barge", ref: barge });
  updateBarges(dt);
  for (const player of G.players) updatePlayer(player, dt);
  updateDrones(dt);
  updateClones(dt);
  Fish.update(dt, FishWorld);
  updateShots(dt);
  updateImpacts(dt);
  updateMines(dt);
  updateLoot(dt);
  updateWaves(dt);
  G.blocks = G.blocks.filter(block => block.hp > 0 && (block.life -= dt) > 0);
  G.fx = G.fx.filter(effect => (effect.t -= dt) > 0);
}

function updateDrones(dt) {
  if (!G.drones) return;
  for (let i = G.drones.length - 1; i >= 0; i--) {
    const drone = G.drones[i];
    drone.life -= dt;
    if (drone.life <= 0) {
      G.drones.splice(i, 1);
      continue;
    }
    const owner = G.players.find(p => p.id === drone.owner);
    if (owner && owner.mode === "mecha") {
      drone.angle += drone.speed * dt;
      drone.x = owner.x + Math.cos(drone.angle) * drone.radius;
      drone.y = owner.y + Math.sin(drone.angle) * drone.radius;
      // Atira no inimigo mais próximo
      const target = nearestEnemy(drone, 6);
      if (target && (drone.shootCd || 0) <= 0) {
        drone.shootCd = 0.4;
        G.shots.push({
          x: drone.x, y: drone.y,
          z0: (MAP.gz ? MAP.gz(drone.x, drone.y) : 0) + 0.5,
          vx: Math.cos(drone.angle) * 12,
          vy: Math.sin(drone.angle) * 12,
          dmg: drone.dmg, f: "p", life: 0.7, by: owner.id
        });
      }
    }
    drone.shootCd = Math.max(0, (drone.shootCd || 0) - dt);
  }
}

function updateClones(dt) {
  if (!G.clones) return;
  for (let i = G.clones.length - 1; i >= 0; i--) {
    const clone = G.clones[i];
    clone.life -= dt;
    if (clone.life <= 0 || clone.hp <= 0) {
      if (clone.type === "bait" && clone.hp <= 0) {
        damageEnemiesInRadius(clone.x, clone.y, 2.5, 40, clone.owner);
        fx(clone.x, clone.y, "EXPLOSÃO", "#ef4444");
      }
      G.clones.splice(i, 1);
      continue;
    }
    const owner = G.players.find(p => p.id === clone.owner);
    if (!owner || owner.mode !== "mecha") continue;

    if (clone.type === "bait") {
      // Foge do jogador
      const dx = clone.x - owner.x, dy = clone.y - owner.y;
      const dist = Math.hypot(dx, dy) || 1;
      clone.ang = Math.atan2(dy / dist, dx / dist);
      move(clone, Math.cos(clone.ang) * 4 * dt, Math.sin(clone.ang) * 4 * dt, 0.6, false);
      // Atrai inimigos próximos
      for (const enemy of G.enemies) {
        if (enemy.capturedBy || enemy.hp <= 0) continue;
        const edx = clone.x - enemy.x, edy = clone.y - enemy.y;
        const edist = Math.hypot(edx, edy) || 1;
        if (edist < 6) {
          enemy.x += edx / edist * 0.25;
          enemy.y += edy / edist * 0.25;
        }
      }
    } else if (clone.type === "swarm") {
      // Persegue e ataca inimigos
      const target = nearestEnemy(clone, 8);
      if (target) {
        clone.ang = Math.atan2(target.y - clone.y, target.x - clone.x);
        move(clone, Math.cos(clone.ang) * 4.5 * dt, Math.sin(clone.ang) * 4.5 * dt, 0.6, false);
        if ((clone.shootCd || 0) <= 0 && Math.hypot(target.x - clone.x, target.y - clone.y) < 5) {
          clone.shootCd = 0.5;
          G.shots.push({
            x: clone.x, y: clone.y,
            z0: (MAP.gz ? MAP.gz(clone.x, clone.y) : 0) + 0.5,
            vx: Math.cos(clone.ang) * 14,
            vy: Math.sin(clone.ang) * 14,
            dmg: clone.dmg, f: "p", life: 0.6, by: clone.owner
          });
        }
      }
      clone.shootCd = Math.max(0, (clone.shootCd || 0) - dt);
    }
  }
}

function updatePlayer(player, dt) {
  const input = player.input || {};
  const mechType = Object.hasOwn(MECHS, player.mechType) ? player.mechType : "Watcher";
  const baseStats = MECHS[mechType] || MECHS.Watcher;
  const st = stats(player);

  // Teacher: fúria da colmeia
  if (player.furyHive > 0) player.furyHive -= dt;
  // Islander: crescimento
  if (player.grownTimer > 0) {
    player.grownTimer -= dt;
    if (player.grownTimer <= 0) {
      player.grown = false;
      player.maxHp = baseStats.hp;
      player.hp = Math.min(player.hp, player.maxHp);
    }
  }

  player.maxHp = st.hp;

  if (player.wreck > 0 && (player.wreck -= dt) <= 0) {
    player.wreck = 0;
    player.hp = Math.round(player.maxHp * 0.4);
    say(`🔧 Mecha de ${player.name} reiniciado`);
  }
  if (player.respawn > 0) {
    if ((player.respawn -= dt) <= 0) respawnPilot(player);
    for (const key of EDGES) input[key] = 0;
    return;
  }

  if (input.toggle) {
    if (player.mode === "mecha") {
      player.mode = "pilot";
      Object.assign(player.pilot, { x: player.x, y: player.y + 1.2 });
      fixPos(player.pilot, PW);
      dropTow(player);
    } else if (player.wreck <= 0 && Math.hypot(player.pilot.x - player.x, player.pilot.y - player.y) < 2.2) {
      player.mode = "mecha";
    }
  }

  const inMecha = player.mode === "mecha";
  const activeActor = inMecha ? player : player.pilot;
  const actorWidth = inMecha ? mechWidth(mechType) : PW;
  const ignoreHeight = inMecha && (mechType === "Juggler" || mechType === "Teacher");
  if (inMecha && input.special1 && player.specialCd <= 0) useSpecial1(player, input);
  if (inMecha && input.special2 && player.special2Cd <= 0) useSpecial2(player, input);
  if (inMecha && input.special2 && mechType === "Juggler") jugglerRepel(player, input, dt);
  player.specialCd = Math.max(0, player.specialCd - dt);
  player.special2Cd = Math.max(0, player.special2Cd - dt);

  if (inMecha && input.jump && player.z <= 0 && player.dash <= 0) {
    player.vz = 6 + L("jump") * 0.8;
  }
  if (inMecha && mechType === "Teacher" && input.jump && player.z <= 0) {
    // Teacher escala paredes: pulo mais baixo, mas permite agarrar em superfícies verticais (placeholder)
    player.vz = Math.max(player.vz, 5);
  }
  if (player.dash > 0) {
    player.dash -= dt;
    move(player, Math.cos(player.dashAngle) * 12 * dt, Math.sin(player.dashAngle) * 12 * dt, MW, true);
  }
  if (player.z > 0 || player.vz) {
    player.vz -= 18 * dt;
    player.z += player.vz * dt;
    if (player.z <= 0) {
      if (blocked(player.x, player.y, MW, false, null)) {
        player.z = 0.05;
        player.vz = 3;
      } else {
        player.z = 0;
        player.vz = 0;
        if (player.skipperLanding) {
          damageEnemiesInRadius(player.x, player.y, 2.8, st.dmg * 2.5, player.id);
          player.skipperLanding = false;
          fx(player.x, player.y, "IMPACTO", "#67e8f9");
        }
      }
    }
  }

  const isFlying = inMecha && (mechType === "Roamer" || mechType === "Stinger" || player.z > 0.15);
  const moving = Math.hypot(input.mx || 0, input.my || 0) > 0.05;
  let speed = (inMecha ? st.spd : 3.2) * (towIds(player).length ? 0.75 : 1);
  if (inMecha && mechType === "Roamer" && moving) {
    const desired = Math.atan2(input.my, input.mx);
    const turn = Math.abs(Math.atan2(Math.sin(desired - player.ang), Math.cos(desired - player.ang)));
    speed *= Math.max(0.35, 1 - turn / Math.PI * 0.65);
  }
  if (moving && player.dash <= 0) {
    move(activeActor, input.mx * speed * dt, input.my * speed * dt, actorWidth, isFlying, ignoreHeight);
    activeActor.ang = Math.atan2(input.my, input.mx);
    if (inMecha) player.ang = activeActor.ang;
  }

  if (mechType === "Roamer" && player.captured) {
    const captured = G.enemies.find(enemy => enemy.id === player.captured);
    if (captured) {
      captured.x = player.x + Math.cos(player.aim) * 1.5;
      captured.y = player.y + Math.sin(player.aim) * 1.5;
    } else player.captured = null;
  }

  const auto = nearestEnemy(activeActor, 10);
  player.aim = input.ax != null && (input.ax || input.ay)
    ? Math.atan2(input.ay, input.ax)
    : auto ? Math.atan2(auto.y - activeActor.y, auto.x - activeActor.x) : (activeActor.ang || 0);
  if (inMecha && L("regen") && player.hp > 0) {
    player.hp = Math.min(player.maxHp, player.hp + 1.5 * L("regen") * dt);
  }

  const carcassCount = towIds(player).length;
  const jugglerRateFactor = mechType === "Juggler" ? Math.max(0.2, 1 - carcassCount * 0.04) : 1;

  if (player.equippedWeapons && player.equippedWeapons.length > 0) {
    updatePlayerWeapons(player, dt, !!input.fire);

    if (input.fire && jugglerRateFactor > 0) {
      for (const inst of player.equippedWeapons) {
        if (inst.active) {
          fireEquippedWeapon(player, inst, player.aim);
        }
      }
    }
  } else {
    player.cd -= dt;
    if (input.fire && player.cd <= 0) {
      const angle = player.aim;
      G.shots.push({
        x: activeActor.x + Math.cos(angle) * 0.8,
        y: activeActor.y + Math.sin(angle) * 0.8,
        z0: (MAP.gz ? MAP.gz(activeActor.x, activeActor.y) : (player.layer ?? 0)) + (inMecha ? (player.z || 0) + 0.5 : 0.2),
        vx: Math.cos(angle) * 16,
        vy: Math.sin(angle) * 16,
        dmg: inMecha ? st.dmg : 6,
        f: "p",
        life: 0.9,
        ignoreTerrain: mechType === "Skipper" && inMecha,
        by: player.id
      });
      player.cd = inMecha ? st.rof / jugglerRateFactor : 0.35;
    }
  }

  if (input.pickup && inMecha) {
    const limit = mechType === "Juggler" ? 20 : 10;
    const ids = towIds(player);
    if (ids.length < limit) {
      const carcass = G.carcasses.find(item =>
        !item.by && Math.hypot(item.x - activeActor.x, item.y - activeActor.y) < 2.5);
      if (carcass) {
        carcass.by = player.id;
        ids.push(carcass.id);
        player.tow = ids;
      }
    }
  }
  if (input.drop) dropTow(player);

  const ids = towIds(player).filter(id => G.carcasses.some(item => item.id === id));
  ids.forEach((id, index) => {
    const carcass = G.carcasses.find(item => item.id === id);
    const angle = activeActor.ang || player.aim;
    const distance = 1.3 + index * 0.45;
    const targetX = activeActor.x - Math.cos(angle) * distance;
    const targetY = activeActor.y - Math.sin(angle) * distance;
    const blend = Math.min(1, 10 * dt);
    carcass.x += (targetX - carcass.x) * blend;
    carcass.y += (targetY - carcass.y) * blend;
  });
  player.tow = ids;

  if (!inMecha) {
    const barge = nearBarge(activeActor, 1.2);
    if (barge) barge.hp = Math.min(barge.maxHp, barge.hp + 12 * dt);
  }
  for (const key of EDGES) input[key] = 0;
}

function useSpecial1(player, input) {
  const type = player.mechType;
  const st = stats(player);
  const groundZ = (MAP.gz ? MAP.gz(player.x, player.y) : 0);
  if (type === "Teacher") {
    // Prole: consome carcaças equivalentes a 50 de material e libera 2 drones orbitais.
    let consumedValue = 0;
    const ids = towIds(player);
    const toConsume = [];
    for (const id of ids) {
      const carcass = G.carcasses.find(c => c.id === id);
      if (!carcass) continue;
      consumedValue += carcass.mat || 10;
      toConsume.push(id);
      if (consumedValue >= 50) break;
    }
    if (consumedValue < 50) {
      fx(player.x, player.y, "MATERIAL INSUFICIENTE", "#f87171");
      return;
    }
    G.carcasses = G.carcasses.filter(c => !toConsume.includes(c.id));
    player.tow = ids.filter(id => !toConsume.includes(id));
    for (let i = 0; i < 2; i++) {
      const angle = Math.random() * Math.PI * 2;
      G.drones.push({
        id: G.nid++,
        owner: player.id,
        x: player.x + Math.cos(angle) * 1.5,
        y: player.y + Math.sin(angle) * 1.5,
        angle,
        radius: 1.8 + i * 0.6,
        speed: 2 + i * 0.5,
        life: 20,
        dmg: st.dmg * 0.35,
        color: player.color
      });
    }
    player.specialCd = 3;
    fx(player.x, player.y, "PROLE", "#c084fc");
    return;
  } else if (type === "Stinger") {
    // Isca Viva: cria um clone que foge do jogador, atrai inimigos e explode ao morrer.
    const fleeAngle = player.aim + Math.PI;
    G.clones.push({
      id: G.nid++,
      owner: player.id,
      x: player.x,
      y: player.y,
      hp: st.hp * 0.4,
      maxHp: st.hp * 0.4,
      ang: fleeAngle,
      life: 10,
      type: "bait",
      color: player.color
    });
    player.specialCd = 8;
    fx(player.x, player.y, "ISCA VIVA", "#fbbf24");
    return;
  } else if (type === "Islander") {
    // Sopro Pacificador: até 5 inimigos próximos ficam passivos até serem atacados.
    let pacified = 0;
    for (const enemy of G.enemies) {
      if (enemy.capturedBy || enemy.hp <= 0) continue;
      if (Math.hypot(enemy.x - player.x, enemy.y - player.y) <= 5) {
        enemy.pacified = true;
        enemy.pacifiedBy = player.id;
        pacified++;
        if (pacified >= 5) break;
      }
    }
    player.specialCd = 12;
    fx(player.x, player.y, `PACIFICOU ${pacified}`, "#6ee7b7");
    return;
  } else if (type === "Juggler") {
    const target = getTargetPoint(player, input);
    const bx = Math.floor(target.x) + 0.5, by = Math.floor(target.y) + 0.5;
    if (MAP.isSolid(bx | 0, by | 0)) return;
    G.blocks.push({ id: G.nid++, x: bx, y: by, hp: 3, life: 20 });
    player.specialCd = 5;
    fx(bx, by, "BLOCO", "#a3e635");
  } else if (type === "Roamer") {
    player.dash = 0.45;
    player.dashAngle = player.aim;
    player.specialCd = 5;
    pushEnemiesFrom(player.x + Math.cos(player.aim) * 2, player.y + Math.sin(player.aim) * 2,
      3.5, 2.2, st.dmg * 1.5, player.id);
    fx(player.x, player.y, "RASANTE", "#38bdf8");
  } else if (type === "Skipper") {
    if (player.z <= 0) {
      player.vz = 8;
      player.skipperLanding = true;
      player.specialCd = 4;
    }
  } else if (type === "Watcher") {
    const direction = player.aim;
    G.shots.push({
      x: player.x, y: player.y, z0: groundZ + 0.5,
      vx: Math.cos(direction) * 9, vy: Math.sin(direction) * 9,
      f: "bomb", dmg: st.dmg * 1.2, life: 1.2, by: player.id
    });
    player.specialCd = 7;
  }
}

function useSpecial2(player, input) {
  const type = player.mechType;
  const st = stats(player);
  const groundZ = (MAP.gz ? MAP.gz(player.x, player.y) : 0);
  if (type === "Teacher") {
    // Fúria da Colmeia: dobra cadência e velocidade por um tempo.
    player.furyHive = 5;
    player.special2Cd = 10;
    fx(player.x, player.y, "FÚRIA DA COLMEIA", "#c084fc");
    return;
  } else if (type === "Stinger") {
    // Enxame de Vespas: cria 3 clones que atacam inimigos causando metade do dano.
    for (let i = 0; i < 3; i++) {
      const angle = player.aim + (i - 1) * 0.8;
      G.clones.push({
        id: G.nid++,
        owner: player.id,
        x: player.x + Math.cos(angle) * 1.2,
        y: player.y + Math.sin(angle) * 1.2,
        hp: st.hp * 0.25,
        maxHp: st.hp * 0.25,
        ang: angle,
        life: 8,
        type: "swarm",
        color: player.color,
        dmg: st.dmg * 0.5
      });
    }
    player.special2Cd = 12;
    fx(player.x, player.y, "ENXAME", "#fbbf24");
    return;
  } else if (type === "Islander") {
    // Crescimento: dobra o tamanho e ganha HP extra.
    player.grown = true;
    player.grownTimer = 10;
    const grownStats = MECHS.Islander?.grown || { hp: 8000 };
    player.maxHp = Math.max(player.maxHp, grownStats.hp);
    player.hp = Math.min(player.hp + grownStats.hp * 0.5, player.maxHp);
    player.special2Cd = 16;
    fx(player.x, player.y, "CRESCIMENTO", "#6ee7b7");
    return;
  } else if (type === "Juggler") {
    player.special2Cd = 0.25;
    jugglerAttract(player, input);
  } else if (type === "Roamer") {
    if (player.captured) {
      const enemy = G.enemies.find(item => item.id === player.captured);
      if (enemy) {
        enemy.capturedBy = null;
        enemy.x = player.x + Math.cos(player.aim) * 1.2;
        enemy.y = player.y + Math.sin(player.aim) * 1.2;
        enemy.kx = Math.cos(player.aim) * 12;
        enemy.ky = Math.sin(player.aim) * 12;
        damageEnemy(enemy, st.dmg * 2, "#7dd3fc", player.id);
      }
      player.captured = null;
      player.special2Cd = 4;
      return;
    }
    const enemy = nearestEnemy(player, 2.2);
    if (enemy) {
      player.captured = enemy.id;
      enemy.capturedBy = player.id;
      enemy.vx = 0;
      enemy.vy = 0;
      player.special2Cd = 1;
      fx(enemy.x, enemy.y, "CAPTURADO", "#7dd3fc");
    }
  } else if (type === "Skipper") {
    G.shots.push({
      x: player.x + Math.cos(player.aim) * 0.8, y: player.y + Math.sin(player.aim) * 0.8,
      z0: groundZ + (player.z || 0) + 0.5,
      vx: Math.cos(player.aim) * 24, vy: Math.sin(player.aim) * 24,
      f: "p", dmg: st.dmg * 5, life: 1.2, ignoreTerrain: true, pierce: 3, by: player.id
    });
    player.special2Cd = 8;
  } else if (type === "Watcher") {
    damageEnemiesInRadius(player.x, player.y, 3.2, st.dmg * 1.5, player.id);
    player.hp = Math.min(player.maxHp, player.hp + 55);
    player.special2Cd = 10;
    fx(player.x, player.y, "CALOR + REPARO", "#fb923c");
  }
}

function getTargetPoint(player, input) {
  if (input.targetX != null && input.targetY != null) return { x: input.targetX, y: input.targetY };
  return { x: player.x + Math.cos(player.aim) * 5, y: player.y + Math.sin(player.aim) * 5 };
}

function jugglerAttract(player, input) {
  const target = getTargetPoint(player, input);
  for (const enemy of G.enemies) {
    if (enemy.capturedBy) continue;
    const dx = target.x - enemy.x, dy = target.y - enemy.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance < 9) {
      enemy.x += dx / distance * 0.35;
      enemy.y += dy / distance * 0.35;
    }
  }
}

function jugglerRepel(player, input, dt) {
  const target = getTargetPoint(player, input);
  for (const enemy of G.enemies) {
    if (enemy.capturedBy) continue;
    const dx = enemy.x - target.x, dy = enemy.y - target.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance < 9) {
      enemy.x += dx / distance * 5 * dt;
      enemy.y += dy / distance * 5 * dt;
    }
  }
}

function respawnPilot(player) {
  const barge = G.barges[player.base];
  Object.assign(player.pilot, { x: barge.x, y: barge.y + barge.size / 2 + 0.6, hp: PMAX });
  fixPos(player.pilot, PW);
  player.mode = "pilot";
  player.respawn = 0;
}

function hurt(target, amount) {
  if (target.k !== "barge" && S.dev.god) return;
  fx(target.x, target.y, Math.round(amount), "#fca5a5");
  if (target.k === "barge") {
    target.ref.hp -= amount;
    if (target.ref.hp <= 0) gameOver();
    return;
  }
  const player = target.p;
  if (target.k === "mecha") {
    if (player.mode !== "mecha") return;
    player.hp -= amount;
    if (player.hp <= 0) {
      player.hp = 0;
      player.wreck = 12;
      player.mode = "pilot";
      dropTow(player);
      Object.assign(player.pilot, { x: player.x, y: player.y + 1.2 });
      fixPos(player.pilot, PW);
      say(`💥 Mecha de ${player.name} destruído! Reinicia em 12s`, "#f87171");
    }
  } else {
    if (player.respawn > 0) return;
    player.pilot.hp -= amount;
    if (player.pilot.hp <= 0) {
      player.respawn = 8;
      say(`☠️ ${player.name} caiu. Renasce na barcaça em 8s`, "#f87171");
    }
  }
}

function updateBarges(dt) {
  G.barges.forEach((barge, index) => {
    const players = G.players.filter(player => player.base === index);
    barge.size = Math.min(5, 2 + Math.floor(players.length / 2));
    barge.maxHp = 500 + 100 * L("barge");
    if (L("turret") && (barge.cd -= dt) <= 0) {
      const enemy = nearestEnemy(barge, 8);
      if (enemy) {
        const angle = Math.atan2(enemy.y - barge.y, enemy.x - barge.x);
        G.shots.push({
          x: barge.x, y: barge.y,
          z0: (MAP.gz ? MAP.gz(barge.x, barge.y) : 0) + 1,
          vx: Math.cos(angle) * 14, vy: Math.sin(angle) * 14,
          dmg: 8 * L("turret"), f: "p", life: 0.8
        });
        barge.cd = 0.7;
      }
    }
    for (const player of G.players) {
      pushOut(player, barge);
      pushOut(player.pilot, barge);
    }
  });
}

// ===================== INIMIGOS (enemies.js) =====================
const FishWorld = {
  get players() { return G._t; },
  get corpses() { return G.carcasses; },
  get shots() { return G.shots; },
  get frozen() { return S.dev.freeze; },
  damagePlayer: (target, dmg) => hurt(target, dmg),
  move: (e, dx, dy) => move(e, dx, dy, e.w, false),
  targetOf: id => G._t.find(t => t.p?.id === id),
  onDeath(e) {
    G.carcasses.push({
      id: G.nid++, x: e.x, y: e.y, by: null,
      type: e.type, elite: e.elite, food: 4, mat: Math.round(5 + e.drop * 2)
    });
    if (Math.random() < (e.elite ? 0.35 : 0.08)) {
      const roll = Math.random();
      const kind = roll < 0.10 ? "wild" : (roll < 0.55 ? "weapon" : "upgrade");
      G.pickups.push({ id: G.nid++, x: e.x + 0.4, y: e.y, kind });
    }
    for (const p of G.players) if (p.captured === e.id) p.captured = null;
  }
};

function spawnEnemy(type = null, at = null) {
  const barge = G.barges[Math.random() * G.barges.length | 0];
  Fish.spawnWaveEnemy({
    wave: G.wave,
    at,
    anchor: barge,
    map: MAP,
    isBlocked: blocked,
    fixPos,
    forcedType: type
  });
}

// ===================== TIROS, IMPACTOS E MINAS =====================
function spawnShotImpact(x, y, z = 0) {
  if (!G.impacts) G.impacts = [];
  // garante que o impacto nunca fique abaixo do chão
  const groundZ = MAP.gz ? MAP.gz(x, y) : 0;
  G.impacts.push({ x, y, z: Math.max(z, groundZ), t: 0.16, maxT: 0.16 });
}

function updateImpacts(dt) {
  if (!G.impacts) return;
  for (let i = G.impacts.length - 1; i >= 0; i--) {
    G.impacts[i].t -= dt;
    if (G.impacts[i].t <= 0) G.impacts.splice(i, 1);
  }
}

function updateShots(dt) {
  G.shots = G.shots.filter(shot => {
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    if ((shot.life -= dt) <= 0) return false;

    if (!shot.ignoreTerrain && MAP.isSolid(Math.floor(shot.x), Math.floor(shot.y))) {
      if (shot.f === "bomb") splitBomb(shot);
      spawnShotImpact(shot.x, shot.y, shot.z0 ?? 0);
      return false;
    }

    if (shot.f === "bomb") {
      const enemy = G.enemies.find(item =>
        !item.capturedBy && Math.hypot(item.x - shot.x, item.y - shot.y) < item.w / 2 + 0.3);
      if (enemy) {
        splitBomb(shot);
        spawnShotImpact(shot.x, shot.y, shot.z0 ?? 0);
        return false;
      }
      return true;
    }

    if (shot.f === "p") {
      const block = G.blocks.find(item => item.hp > 0 && Math.hypot(item.x - shot.x, item.y - shot.y) < 0.8);
      if (block) {
        block.hp -= 1;
        spawnShotImpact(shot.x, shot.y, shot.z0 ?? 0);
        return false;
      }
      const enemy = G.enemies.find(item => !item.capturedBy && item.hp > 0
        && Math.hypot(item.x - shot.x, item.y - shot.y) < item.w / 2 + 0.25);
      if (enemy) {
        damageEnemy(enemy, shot.dmg, "#fde047", shot.by);
        spawnShotImpact(shot.x, shot.y, shot.z0 ?? 0);
        if (shot.pierce > 0) {
          shot.pierce--;
          return true;
        }
        return false;
      }
    } else if (shot.f === "e") {
      const target = G._t.find(item => Math.hypot(item.x - shot.x, item.y - shot.y) < item.r + 0.2);
      if (target) {
        if (shot.aoe) {
          for (const t of G._t) {
            if (Math.hypot(t.x - shot.x, t.y - shot.y) <= shot.aoe + t.r) hurt(t, shot.dmg);
          }
          fx(shot.x, shot.y, "BOOM", "#ff8a2a");
        } else {
          hurt(target, shot.dmg);
        }
        spawnShotImpact(shot.x, shot.y, shot.z0 ?? 0);
        return false;
      }
    }
    return true;
  });
}

function splitBomb(bomb) {
  for (const [dx, dy] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) {
    G.mines.push({ x: bomb.x + dx, y: bomb.y + dy, dmg: bomb.dmg, radius: 1.4, life: 12, armed: 0.4, by: bomb.by });
  }
  fx(bomb.x, bomb.y, "MINAS", "#fb923c");
}

function updateMines(dt) {
  for (let index = G.mines.length - 1; index >= 0; index--) {
    const mine = G.mines[index];
    mine.life -= dt;
    mine.armed -= dt;
    if (mine.life <= 0) {
      G.mines.splice(index, 1);
      continue;
    }
    if (mine.armed <= 0) {
      const enemy = G.enemies.find(item =>
        !item.capturedBy && Math.hypot(item.x - mine.x, item.y - mine.y) < mine.radius);
      if (enemy) {
        damageEnemiesInRadius(mine.x, mine.y, mine.radius, mine.dmg, mine.by);
        G.mines.splice(index, 1);
      }
    }
  }
}

// ===================== CARCAÇAS, DROPS E UPGRADES =====================
function updateLoot(dt) {
  G.pickups = G.pickups.filter(pickup => {
    const collected = G.players.some(player => {
      const actor = actorV(player);
      return player.respawn <= 0 && Math.hypot(actor.x - pickup.x, actor.y - pickup.y) < 1.1;
    });
    if (collected) {
      onBlueprint(pickup.kind || "upgrade");
    }
    return !collected;
  });

  const magnetRadius = L("magnet") ? 3 + L("magnet") * 1.5 : 0;
  G.carcasses = G.carcasses.filter(carcass => {
    if (carcass.food <= 0) return false;
    for (const barge of G.barges) {
      const distance = Math.hypot(carcass.x - barge.x, carcass.y - barge.y) || 0.01;
      const edge = barge.size / 2;
      if (distance < edge + (carcass.by ? 1.4 : 0.9)) {
        const value = carcass.mat || 10;
        G.loot.mat += value;
        for (const player of G.players) player.tow = towIds(player).filter(id => id !== carcass.id);
        say(`📦 Carcaça processada +${value} Mat`, "#6ee7b7");
        return false;
      }
      if (!carcass.by && magnetRadius && distance < edge + magnetRadius) {
        carcass.x += (barge.x - carcass.x) / distance * 3 * dt;
        carcass.y += (barge.y - carcass.y) / distance * 3 * dt;
      }
    }
    return true;
  });
}

function onBlueprint(kind = "upgrade") {
  G.loot.weaponDiag = G.loot.weaponDiag || 0;
  G.loot.wildDiag = G.loot.wildDiag || 0;

  if (kind === "wild") {
    G.loot.wildDiag++;
    say("🌟 Diagrama Curinga obtido! (Pode substituir qualquer diagrama)", "#fbbf24");
    return;
  }

  if (kind === "weapon") {
    G.loot.weaponDiag++;
    say(`⚪ Diagrama de Arma coletado! Total: ${G.loot.weaponDiag}`, "#e2e8f0");
    return;
  }

  const pool = UPG.filter(upgrade => !G.lvl[upgrade.id]);
  if (!pool.length) {
    G.loot.mat += 25;
    say("📘 Diagrama convertido em 25 Mat");
    return;
  }
  let roll = Math.random() * pool.reduce((sum, upgrade) => sum + upgrade.w, 0);
  const upgrade = pool.find(item => (roll -= item.w) < 0) || pool[0];
  if (upgrade.parts) {
    G.parts[upgrade.id] = (G.parts[upgrade.id] || 0) + 1;
    if (G.parts[upgrade.id] >= upgrade.parts) {
      G.lvl[upgrade.id] = 1;
      say(`⭐ ${upgrade.name} desbloqueado!`, "#c084fc");
    } else {
      say(`🧩 Parte de ${upgrade.name} (${G.parts[upgrade.id]}/${upgrade.parts})`, "#c084fc");
    }
  } else {
    G.lvl[upgrade.id] = 1;
    say(`📘 ${upgrade.name} desbloqueado!`, "#c084fc");
  }
}

function buy(id) {
  const upgrade = UPG.find(item => item.id === id);
  const level = G.lvl[id] || 0;
  if (!upgrade || !level || level >= upgrade.max || G.loot.mat < upgrade.cost * level) return;
  G.loot.mat -= upgrade.cost * level;
  G.lvl[id] = level + 1;
  if (id === "hull") G.players.forEach(player => player.hp += 40);
  if (id === "barge") G.barges.forEach(barge => barge.hp += 100);
  say(`⬆️ ${upgrade.name} Nv.${level + 1}`, "#7dd3fc");
}

// ===================== ONDAS E VOTAÇÃO =====================
function startWave(number) {
  G.wave = number;
  G.phase = "combat";
  G.spawnT = 1;
  G.toSpawn = Math.round((5 + number * 3) * (0.6 + 0.4 * G.players.length));
  say(`⚠️ Onda ${number} iniciada!`, "#fbbf24");
}

function updateWaves(dt) {
  if (G.phase === "prep") {
    if ((G.timer -= dt) <= 0) startWave(G.wave + 1);
  } else if (G.phase === "combat") {
    if (G.toSpawn > 0 && (G.spawnT -= dt) <= 0) {
      spawnEnemy();
      G.toSpawn--;
      G.spawnT = Math.max(0.25, 1.1 - G.wave * 0.05);
    }
    if (G.toSpawn === 0 && !G.enemies.length) {
      if (G.wave % 3 === 0) {
        G.phase = "vote";
        G.timer = 45;
        G.votes = {};
        say("🗳️ Pausa longa: votem para ficar ou extrair", "#fbbf24");
      } else {
        G.phase = "prep";
        G.timer = 6;
        say(`✅ Onda ${G.wave} limpa`, "#6ee7b7");
      }
    }
  } else if (G.phase === "vote" && (G.timer -= dt) <= 0) endVote();
}

function handleVote(id, choice) {
  if (!G || G.phase !== "vote") return;
  if (choice === "leave") {
    if (id === S.myId) return hostEnd();
    const player = G.players.find(item => item.id === id);
    if (!player) return;
    const count = G.players.length;
    const share = { mat: Math.floor(G.loot.mat / count), diag: Math.floor(G.loot.diag / count) };
    G.loot.mat -= share.mat;
    G.loot.diag -= share.diag;
    dropTow(player);
    G.players = G.players.filter(item => item !== player);
    Net.sendTo(id, { t: "extracted", ...share });
    say(`🚀 ${player.name} extraiu com ${share.mat} Mat`, "#fbbf24");
  } else G.votes[id] = "stay";
  if (G.players.every(player => G.votes[player.id])) endVote();
}

function endVote() {
  G.phase = "prep";
  G.timer = 4;
  say("Todos ficaram. Próxima onda!", "#7dd3fc");
}

function hostEnd() {
  if (!G || G.ending) return;
  G.ending = true;
  say("⚠️ O host está encerrando a partida. Fim em 5s, o loot será dividido.", "#fbbf24");
  Net.broadcast({ t: "hostEnding" });

  setTimeout(() => {
    const count = G.players.length || 1;
    const share = { mat: Math.floor(G.loot.mat / count), diag: Math.floor(G.loot.diag / count) };
    G.players.forEach(player => {
      if (player.id !== S.myId) Net.sendTo(player.id, { t: "extracted", ...share });
    });
    G.over = true;
    extracted(share);
  }, S.online ? 5000 : 0);
}

function gameOver() {
  if (G.over) return;
  G.over = true;
  const message = { t: "end", title: "💀 Barcaça destruída", desc: `Loot perdido. Ondas: ${G.wave}` };
  Net.broadcast(message);
  showEnd(message.title, message.desc);
}

// ===================== FERRAMENTAS DEV =====================
function buildDev() {
  const panel = $("devp");
  panel.classList.remove("hide");
  panel.replaceChildren();

  const style = document.createElement("style");
  style.textContent = `
    #devp {
      position: fixed; top: 10px; right: 10px; z-index: 9999;
      max-height: 85vh; width: 280px; overflow-y: auto;
      background: rgba(15, 23, 42, 0.95); border: 2px solid #fbbf24;
      border-radius: 8px; padding: 10px; font-family: monospace; font-size: 11px;
      color: #f1f5f9; box-shadow: 0 4px 12px rgba(0,0,0,0.5);
    }
    #devp h4 { margin: 8px 0 4px; color: #38bdf8; border-bottom: 1px solid #334155; padding-bottom: 2px; }
    #devp .dev-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-bottom: 6px; }
    #devp label { display: flex; align-items: center; gap: 4px; cursor: pointer; }
    #devp button {
      background: #1e293b; color: #f8fafc; border: 1px solid #475569;
      padding: 4px 6px; border-radius: 4px; font-size: 10px; text-align: left;
      cursor: pointer;
    }
    #devp button:hover { background: #334155; border-color: #fbbf24; }
  `;
  panel.appendChild(style);

  const title = document.createElement("div");
  title.innerHTML = "<b style='color:#fbbf24;font-size:13px;'>🛠️ PAINEL DEV (Expedição)</b>";
  panel.appendChild(title);

  const flagsHeader = document.createElement("h4");
  flagsHeader.textContent = "⚡ Modos & Visores";
  panel.appendChild(flagsHeader);

  const flagsGrid = document.createElement("div");
  flagsGrid.className = "dev-grid";
  [
    ["god", "Invencível", 1],
    ["freeze", "Pausar Mobs", 1],
    ["oneshot", "1-Hit Kill", 1],
    ["nums", "Dano Flutuante"],
    ["hitbox", "Hitboxes"],
    ["fps", "Info / FPS"]
  ].forEach(([key, label, net]) => {
    const item = document.createElement("label");
    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = !!S.dev[key];
    check.onchange = e => {
      S.dev[key] = e.target.checked;
      if (net && !S.isHost) Net.send({ t: "devflag", k: key, v: e.target.checked });
    };
    item.append(check, label);
    flagsGrid.appendChild(item);
  });
  panel.appendChild(flagsGrid);

  const resHeader = document.createElement("h4");
  resHeader.textContent = "📦 Diagramas & Armamento";
  panel.appendChild(resHeader);

  const resGrid = document.createElement("div");
  resGrid.className = "dev-grid";
  [
    ["mat100", "+500 Mat"],
    ["diag_bronze", "🥉 Drop Bronze (Up)"],
    ["diag_silver", "🥈 Drop Prata (Arma)"],
    ["diag_gold", "🌟 Drop Curinga"],
    ["unlock_wep", "🔓 Todas Armas"],
    ["refill_ammo", "🔄 Recarregar Pente"],
    ["spawn_carcass", "🥩 Spawn Carcaça"],
    ["unlock_upg", "⬆️ Máx Upgrades"]
  ].forEach(([action, label]) => {
    const btn = document.createElement("button");
    btn.textContent = label;
    btn.onclick = () => {
      const pt = s2w(mouse.x, mouse.y);
      act({ t: "dev", a: action, x: pt.x, y: pt.y });
    };
    resGrid.appendChild(btn);
  });
  panel.appendChild(resGrid);

  const playHeader = document.createElement("h4");
  playHeader.textContent = "🚀 Jogador & Barcaça";
  panel.appendChild(playHeader);

  const playGrid = document.createElement("div");
  playGrid.className = "dev-grid";
  [
    ["healme", "💚 Curar Meu Mecha"],
    ["heal", "🚢 Curar Barcaça"],
    ["tp", "🌀 TP p/ Mouse"],
    ["kill", "💀 Matar Inimigos"],
    ["skip", "⏭️ Pular Onda"],
    ["vote", "🗳️ Forçar Votação"]
  ].forEach(([action, label]) => {
    const btn = document.createElement("button");
    btn.textContent = label;
    btn.onclick = () => {
      const pt = s2w(mouse.x, mouse.y);
      act({ t: "dev", a: action, x: pt.x, y: pt.y });
    };
    playGrid.appendChild(btn);
  });
  panel.appendChild(playGrid);

  const spawnHeader = document.createElement("h4");
  spawnHeader.textContent = "🐟 Inimigos (no cursor)";
  panel.appendChild(spawnHeader);

  const spawnGrid = document.createElement("div");
  spawnGrid.className = "dev-grid";
  [
    ["fish_pink", "🐟 Rosa"],
    ["fish_red", "🐟 Vermelho"],
    ["fish_blue", "🐟 Azul"],
    ["fish_green", "🐟 Verde"],
    ["fish_orange", "🐟 Laranja"],
    ["spawn5", "🌊 Onda +5 Mobs"]
  ].forEach(([action, label]) => {
    const btn = document.createElement("button");
    btn.textContent = label;
    btn.onclick = () => {
      const pt = s2w(mouse.x, mouse.y);
      act({ t: "dev", a: action, x: pt.x, y: pt.y });
    };
    spawnGrid.appendChild(btn);
  });
  panel.appendChild(spawnGrid);
}

function devAction(data) {
  if (!G) return;
  if (data.a.startsWith("fish_")) {
    return spawnEnemy(data.a.slice(5), { x: data.x, y: data.y });
  }

  const player = G.players.find(item => item.id === data.id);
  const actions = {
    spawn5: () => { for (let i = 0; i < 5; i++) spawnEnemy(); },
    kill: () => G.enemies.forEach(enemy => enemy.hp = 0),
    skip: () => { G.enemies.length = 0; G.toSpawn = 0; },
    vote: () => {
      G.wave = Math.max(3, Math.ceil(G.wave / 3) * 3);
      G.phase = "combat";
      G.enemies.length = 0;
      G.toSpawn = 0;
    },

    heal: () => G.barges.forEach(barge => barge.hp = barge.maxHp),
    healme: () => {
      if (player) {
        player.hp = player.maxHp;
        player.wreck = 0;
        player.pilot.hp = PMAX;
      }
    },
    tp: () => {
      if (player) {
        const actor = actorV(player);
        actor.x = data.x;
        actor.y = data.y;
      }
    },

    mat100: () => { G.loot.mat += 500; say("🛠️ DEV: +500 Mat adicionados", "#38bdf8"); },
    spawn_carcass: () => {
      G.carcasses.push({
        id: G.nid++,
        x: data.x,
        y: data.y,
        by: null,
        type: "pink",
        elite: false,
        food: 4,
        mat: 20
      });
      say("🥩 DEV: Carcaça gerada no mouse", "#6ee7b7");
    },

    diag_bronze: () => {
      G.pickups.push({ id: G.nid++, x: data.x, y: data.y, kind: "upgrade" });
      say("🥉 DEV: Diagrama Bronze (Upgrades) no cursor", "#d97706");
    },
    diag_silver: () => {
      G.pickups.push({ id: G.nid++, x: data.x, y: data.y, kind: "weapon" });
      say("🥈 DEV: Diagrama Prata (Arma) no cursor", "#e2e8f0");
    },
    diag_gold: () => {
      G.pickups.push({ id: G.nid++, x: data.x, y: data.y, kind: "wild" });
      say("🌟 DEV: Diagrama Curinga (Ouro) no cursor", "#fbbf24");
    },

    unlock_wep: () => {
      if (player && Wep?.WEAPONS) {
        player.unlockedBlueprints = Object.keys(Wep.WEAPONS);
        say("🔓 DEV: Todos os blueprints de armas liberados!", "#38bdf8");
      }
    },
    refill_ammo: () => {
      if (player?.equippedWeapons) {
        player.equippedWeapons.forEach(w => {
          w.ammo = w.maxAmmo ?? w.ammo;
          w.reloading = false;
          w.reloadProgress = 0;
        });
        say("🔄 DEV: Munição de todas as armas recarregada!", "#38bdf8");
      }
    },
    unlock_upg: () => {
      UPG.forEach(upgrade => G.lvl[upgrade.id] = upgrade.max);
      say("⬆️ DEV: Todos upgrades no nível máximo!", "#c084fc");
    }
  };

  actions[data.a]?.();
}

// ===================== SINCRONIZAÇÃO =====================
const r2 = number => Math.round(number * 100) / 100;

function pack() {
  return {
    t: "state",
    wave: G.wave,
    phase: G.phase,
    timer: G.timer,
    left: G.toSpawn + G.enemies.length,
    loot: G.loot,
    lvl: G.lvl,
    parts: G.parts,
    votes: G.votes,
    players: G.players.map(player => ({
      id: player.id,
      name: player.name,
      color: player.color,
      base: player.base,
      mechType: player.mechType,
      mode: player.mode,
      x: r2(player.x),
      y: r2(player.y),
      z: r2(player.z),
      aim: r2(player.aim),
      hp: Math.round(player.hp),
      maxHp: player.maxHp,
      wreck: player.wreck,
      respawn: player.respawn,
      specialCd: player.specialCd,
      special2Cd: player.special2Cd,
      captured: player.captured,
      pilot: { x: r2(player.pilot.x), y: r2(player.pilot.y), hp: Math.round(player.pilot.hp) },
      tow: towIds(player),
      weapons: (player.equippedWeapons || []).map(w => ({
        id: w.id,
        ammo: w.ammo,
        maxAmmo: w.maxAmmo,
        reloading: w.reloading
      }))
    })),

    enemies: G.enemies.map(enemy => ({
      id: enemy.id,
      type: enemy.type,
      elite: enemy.elite,
      face: enemy.face,
      x: r2(enemy.x),
      y: r2(enemy.y),
      w: enemy.w,
      hp: Math.round(enemy.hp),
      maxHp: Math.round(enemy.maxHp),
      capturedBy: enemy.capturedBy
    })),

    shots: G.shots.map(shot => ({
      x: r2(shot.x),
      y: r2(shot.y),
      z0: shot.z0 ?? 0,
      ang: Math.atan2(shot.vy, shot.vx),
      f: shot.f,
      aoe: shot.aoe ? 1 : 0,
      sprite: shot.sprite || null
    })),

    impacts: (G.impacts || []).map(imp => ({
      x: r2(imp.x),
      y: r2(imp.y),
      z: imp.z ?? 0,
      stage: imp.t > imp.maxT * 0.5 ? 8 : 9
    })),

    carcasses: G.carcasses.map(c => ({
      id: c.id,
      type: c.type,
      elite: c.elite,
      x: r2(c.x),
      y: r2(c.y)
    })),

    pickups: G.pickups.map(p => ({
      x: r2(p.x),
      y: r2(p.y),
      kind: p.kind || "upgrade"
    })),

    blocks: G.blocks.map(b => ({ x: b.x, y: b.y, hp: b.hp })),
    mines: G.mines.map(m => ({ x: m.x, y: m.y, life: m.life })),
    barges: G.barges.map(b => ({ x: b.x, y: b.y, hp: Math.round(b.hp), maxHp: b.maxHp, size: b.size })),
    fx: G.fx
  };
}

// ===================== DESENHO =====================
function diamond(x, y, width, height, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(x, y - height / 2);
  ctx.lineTo(x + width / 2, y);
  ctx.lineTo(x, y + height / 2);
  ctx.lineTo(x - width / 2, y);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function ell(x, y, radius, fill, z = 0) {
  const point = ws(x, y, z);
  ctx.beginPath();
  ctx.ellipse(point.x, point.y, radius * ISO.W / 2 * zoom * 1.41, radius * ISO.H / 2 * zoom * 1.41, 0, 0, 6.29);
  ctx.fillStyle = fill;
  ctx.fill();
}

function bar(x, y, fraction, color) {
  ctx.fillStyle = "#0008";
  ctx.fillRect(x - 20, y, 40, 5);
  ctx.fillStyle = color;
  ctx.fillRect(x - 20, y, 40 * Math.max(0, Math.min(1, fraction)), 5);
}

const offscreen = point =>
  point.x < -300 || point.x > cv.width + 300 || point.y < -400 || point.y > cv.height + 400;
const TILE_VARIANTS = new Map();
const TILE_VARIANTS_MAX = 64;

function getTileVariant(path, layer, image) {
  const key = `${path}|${layer}|${zoom.toFixed(3)}`;
  if (TILE_VARIANTS.has(key)) {
    const cached = TILE_VARIANTS.get(key);
    TILE_VARIANTS.delete(key);
    TILE_VARIANTS.set(key, cached);
    return cached;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(256 * zoom));
  canvas.height = Math.max(1, Math.ceil(352 * zoom));
  const tileContext = canvas.getContext("2d");
  if (!tileContext) return image;
  const hue = -Math.min(48, Math.max(0, layer) * 12);
  tileContext.filter = hue ? `hue-rotate(${hue}deg) saturate(1.15)` : "none";
  tileContext.drawImage(image, 0, 0, canvas.width, canvas.height);
  tileContext.filter = "none";
  TILE_VARIANTS.set(key, canvas);
  if (TILE_VARIANTS.size > TILE_VARIANTS_MAX) TILE_VARIANTS.delete(TILE_VARIANTS.keys().next().value);
  return canvas;
}

function drawTile(tile, gx, gy, z, alpha) {
  const point = w2s(gx + 0.5, gy + 0.5, z);
  if (offscreen(point)) return;
  const path = `sprites/tiles/${tile.base}_${tile.dir}.png`;
  const image = img(path);
  const height = ISO.H * zoom;
  const layer = Math.max(0, Number(z) || 0);
  const previousAlpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha;
  if (image) {
    const variant = getTileVariant(path, layer, image);
    const width = 256 * zoom, spriteHeight = 352 * zoom;
    ctx.drawImage(variant, point.x - width / 2,
      point.y + height / 2 + ISO.OFF * zoom - spriteHeight, width, spriteHeight);
  } else {
    diamond(point.x, point.y, ISO.W * zoom, height, layer > 0 ? "#8a7545" : "#2f5d3a", "#0003");
  }
  ctx.globalAlpha = previousAlpha;
}

function drawBarge(barge) {
  const point = ws(barge.x, barge.y);
  const lift = 2.5 * 114 * zoom;

  // desenha o sprite da barcaça (ou um placeholder se ainda não carregou)
  const image = img(BARGE_SPRITE);
  if (image) {
    const scale = Math.max(1, barge.size / 2);
    const size = 256 * zoom * scale;
    ctx.save();
    ctx.translate(point.x, point.y - size * 0.25);
    ctx.drawImage(image, -size / 2, -size / 2, size, size);
    ctx.restore();
  } else {
    const w = ISO.W * zoom * barge.size;
    const h = ISO.H * zoom * barge.size;
    diamond(point.x, point.y - ISO.Z * zoom * 0.3, w, h, "#475569", "#bae6fd");
  }

  ctx.fillStyle = "#fff";
  ctx.font = `bold ${Math.max(10, 16 * zoom * 2)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("BARCAÇA", point.x, point.y - lift);
  bar(point.x, point.y - lift + 8, barge.hp / barge.maxHp, "#38bdf8");
}

function drawMech(player) {
  const point = ws(player.x, player.y, player.z);
  const type = Object.hasOwn(MECHS, player.mechType) ? player.mechType : "Watcher";
  const mech = MECHS[type];
  const grown = type === "Islander" && player.grown && mech.sprites.grownFront;
  const cx = Math.cos(player.aim), cy = Math.sin(player.aim);
  const flip = cx - cy < 0;
  let path = cx + cy >= 0
    ? (grown ? mech.sprites.grownFront : mech.sprites.front)
    : (grown ? mech.sprites.grownBack : mech.sprites.back);
  let image = img(path);

  if (!image && path !== (grown ? mech.sprites.grownFront : mech.sprites.front)) {
    path = grown ? mech.sprites.grownFront : mech.sprites.front;
    image = img(path);
  }

  if (!image && path !== mech.sprites.front) {
    path = mech.sprites.front;
    image = img(path);
  }
  if (image) image = getPaintedMechSprite(image, path, matchPaint.get(player.id));

  ell(player.x, player.y, 0.85, player.color + "44");
  ctx.globalAlpha = player.wreck > 0 ? 0.4 : 1;
  const size = 256 * zoom * (player.grown ? 1.6 : 1);
  if (image) {
    ctx.save();
    ctx.translate(point.x, point.y - size * 0.25);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(image, -size / 2, -size / 2, size, size);
    ctx.restore();
  } else {
    diamond(point.x, point.y - size * 0.25, size * 0.6, size * 0.5, player.color, "#fff");
  }
  ctx.globalAlpha = 1;
  const target = ws(player.x + cx * 1.3, player.y + cy * 1.3, player.z + 0.3);
  ctx.strokeStyle = player.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(point.x, point.y - ISO.Z * zoom * 0.3);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = player.color;
  ctx.font = "bold 11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${player.name} • ${type}`, point.x, point.y - size * 0.8);
  bar(point.x, point.y - size * 0.78, player.hp / player.maxHp, "#22c55e");
}

function drawPilot(player) {
  if (player.respawn > 0) return;
  ell(player.pilot.x, player.pilot.y, 0.25, "#fbbf24");
  const point = ws(player.pilot.x, player.pilot.y, 0.3);
  ctx.beginPath();
  ctx.arc(point.x, point.y, 7, 0, 6.29);
  ctx.fillStyle = player.color;
  ctx.fill();
  bar(point.x, point.y - 18, player.pilot.hp / PMAX, "#fbbf24");
}

function drawCarcass(carcass) {
  const path = `${FISH}${carcass.type}_skeleton${carcass.elite ? "_outline" : ""}.png`;
  const image = carcass.type && img(path);
  if (!image || !image.complete || !image.naturalWidth) {
    return ell(carcass.x, carcass.y, 0.4, "#94a3b8");
  }
  const point = ws(carcass.x, carcass.y);
  const w = image.naturalWidth * zoom;
  const h = image.naturalHeight * zoom;
  ctx.drawImage(image, point.x - w / 2, point.y - h / 2, w, h);
}

function drawEnemy(enemy) {
  const point = ws(enemy.x, enemy.y);

  // Inimigos na água ficam translúcidos
  const inWater = MAP.isDifficult ? MAP.isDifficult(enemy.x, enemy.y) : false;
  const prevAlpha = ctx.globalAlpha;
  if (inWater) ctx.globalAlpha = 0.6;

  let path = `${FISH}${enemy.type}${enemy.elite ? "_outline" : ""}.png`;
  let image = img(path);

  if (!image && enemy.elite) {
    path = `${FISH}${enemy.type}.png`;
    image = img(path);
  }

  let top = point.y - 30;

  if (image && image.complete && image.naturalWidth > 0) {
    const w = image.naturalWidth * zoom;
    const h = image.naturalHeight * zoom;
    ctx.save();
    ctx.translate(point.x, point.y - h / 2);
    if (enemy.face > 0) ctx.scale(-1, 1);
    ctx.drawImage(image, -w / 2, -h / 2, w, h);
    ctx.restore();
    top = point.y - h - 6;
  } else {
    ell(enemy.x, enemy.y, (enemy.w || 0.8) / 2, "#ef4444");
  }

  if (enemy.hp < enemy.maxHp) {
    bar(point.x, top, enemy.hp / enemy.maxHp, "#f87171");
  }

  if (enemy.capturedBy) {
    ctx.fillStyle = "#7dd3fc";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CAPTURADO", point.x, top - 6);
  }
  if (enemy.pacified) {
    ctx.fillStyle = "#6ee7b7";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PACIFICADO", point.x, top - 18);
  }
  if (inWater) ctx.globalAlpha = prevAlpha;
}

function render() {
  ctx.fillStyle = "#0a0f1a";
  ctx.fillRect(0, 0, cv.width, cv.height);
  if (!MAP || !VIEW) return;
  const me = myP();
  const actor = me && actorV(me);
  if (actor) {
    cam.x += (actor.x - cam.x) * 0.12;
    cam.y += (actor.y - cam.y) * 0.12;
  }

  const kx = ISO.W / 2 * zoom, ky = ISO.H / 2 * zoom;
  const cameraSum = cam.x + cam.y, cameraDiff = cam.x - cam.y;
  const sumMin = Math.floor(cameraSum - cv.height / 2 / ky) - 3;
  const sumMax = Math.ceil(cameraSum + cv.height / 2 / ky) + 12;
  const diffMin = Math.floor(cameraDiff - cv.width / 2 / kx) - 3;
  const diffMax = Math.ceil(cameraDiff + cv.width / 2 / kx) + 3;

  const visible = (x, y) => {
    const sum = x + y, diff = x - y;
    return sum >= sumMin && sum <= sumMax && diff >= diffMin && diff <= diffMax;
  };
  for (let sum = Math.max(0, sumMin); sum <= Math.min(MAP.w + MAP.h - 2, sumMax); sum++) {
    const xMin = Math.max(0, sum - MAP.h + 1, Math.ceil((sum + diffMin) / 2));
    const xMax = Math.min(MAP.w - 1, sum, Math.floor((sum + diffMax) / 2));
    for (let x = xMin; x <= xMax; x++) {
      const tile = MAP.layers[0][sum - x][x];
      if (tile) drawTile(tile, x, sum - x, 0, 1);
    }
  }

  const list = [];
  const actorSum = actor ? actor.x + actor.y : 0, actorDiff = actor ? actor.x - actor.y : 0;
  for (const tile of MAP.upper) {
    if (!visible(tile.x, tile.y)) continue;
    const fade = actor && tile.d > actorSum + 0.5 && tile.d - actorSum < 4
      && Math.abs((tile.x - tile.y) - actorDiff) < 2.5;
    list.push([tile.d, () => drawTile(tile.c, tile.x, tile.y, tile.z, fade ? 0.35 : 1)]);
  }
  VIEW.barges.forEach(b => list.push([dk(b.x, b.y), () => drawBarge(b)]));
  VIEW.carcasses.forEach(c => list.push([dk(c.x, c.y), () => drawCarcass(c)]));
  VIEW.pickups.forEach(p => list.push([dk(p.x, p.y), () => {
    const point = ws(p.x, p.y, 0.2);
    const spritePath = DIAGRAM_SPRITES[p.kind] || DIAGRAM_SPRITES.upgrade;
    const image = img(spritePath);
    if (image) {
      const size = 32 * zoom;
      ctx.drawImage(image, point.x - size / 2, point.y - size / 2, size, size);
    } else {
      const fallbackColor = p.kind === "wild" ? "#eab308" : (p.kind === "weapon" ? "#e2e8f0" : "#d97706");
      ell(p.x, p.y, 0.3, fallbackColor);
    }
  }]));

  VIEW.blocks?.forEach(b => list.push([dk(b.x, b.y), () => {
    const point = ws(b.x, b.y, 1);
    const w = ISO.W * zoom * 0.9, h = ISO.H * zoom * 0.9;
    ctx.fillStyle = "#65a30d";
    ctx.fillRect(point.x - w/2, point.y - h/2 - ISO.Z * zoom * 0.5, w, ISO.Z * zoom * 0.5);
    ctx.fillStyle = "#84cc16";
    diamond(point.x, point.y - ISO.Z * zoom * 0.5, w, h, "#84cc16", "#0003");
  }]));

  VIEW.mines?.forEach(m => list.push([dk(m.x, m.y), () => ell(m.x, m.y, 0.25, "#fb923c")]));
  VIEW.enemies.forEach(e => list.push([dk(e.x, e.y), () => drawEnemy(e)]));
  VIEW.players.forEach(player => {
    list.push([dk(player.x, player.y), () => drawMech(player)]);
    if (player.mode === "pilot") list.push([dk(player.pilot.x, player.pilot.y), () => drawPilot(player)]);
  });
  G.drones?.forEach(d => list.push([dk(d.x, d.y), () => {
    ell(d.x, d.y, 0.35, d.color);
  }]));
  G.clones?.forEach(c => list.push([dk(c.x, c.y), () => {
    ell(c.x, c.y, 0.45, c.color + "aa");
  }]));

  VIEW.shots.forEach(shot => list.push([dk(shot.x, shot.y), () => {
    // garante que o tiro fique na altura do chão, mesmo se z0 não incluísse terreno
    const groundZ = MAP.gz ? MAP.gz(shot.x, shot.y) : 0;
    const point = w2s(shot.x, shot.y, Math.max(shot.z0 ?? 0, groundZ) + 0.35);

    if (shot.f === "p") {
      const spritePath = shot.sprite || "sprites/effects/laserBlue02.png";
      const image = img(spritePath);
      if (image) {
        const worldAngle = shot.ang ?? 0;
        const wx = Math.cos(worldAngle);
        const wy = Math.sin(worldAngle);
        const sx = (wx - wy) * (ISO.W / 2);
        const sy = (wx + wy) * (ISO.H / 2);
        const screenAngle = Math.atan2(sy, sx) + Math.PI / 2;

        ctx.save();
        ctx.translate(point.x, point.y);
        ctx.rotate(screenAngle);

        const w = (image.naturalWidth || 13) * zoom * 0.8;
        const h = (image.naturalHeight || 37) * zoom * 0.9;
        ctx.drawImage(image, -w / 2, -h / 2, w, h);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(point.x, point.y, 4, 0, 6.29);
        ctx.fillStyle = "#38bdf8";
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.arc(point.x, point.y, shot.f === "bomb" || shot.aoe ? 7 : 4, 0, 6.29);
      ctx.fillStyle = shot.f === "e" ? "#ff8a2a" : "#fb923c";
      ctx.fill();
    }
  }]));

  VIEW.impacts?.forEach(imp => list.push([dk(imp.x, imp.y), () => {
    const point = w2s(imp.x, imp.y, (imp.z ?? 0) + 0.35);
    const spriteName = imp.stage === 8 ? "laserBlue08.png" : "laserBlue09.png";
    const image = img(`sprites/effects/${spriteName}`);
    if (image) {
      const w = (image.naturalWidth || 48) * zoom * 0.85;
      const h = (image.naturalHeight || 46) * zoom * 0.6;
      ctx.drawImage(image, point.x - w / 2, point.y - h / 2, w, h);
    }
  }]));

  list.sort((a, b) => a[0] - b[0]).forEach(item => item[1]());

  if (S.dev.hitbox) {
    VIEW.players.forEach(player => {
      const active = actorV(player);
      const width = player.mode === "mecha" ? MW : PW;
      const point = ws(active.x, active.y);
      diamond(point.x, point.y, ISO.W * zoom * width, ISO.H * zoom * width, null, "#0f0");
    });
    VIEW.enemies.forEach(enemy => {
      const point = ws(enemy.x, enemy.y);
      diamond(point.x, point.y, ISO.W * zoom * enemy.w, ISO.H * zoom * enemy.w, null, "#f00");
    });
  }
  if (S.dev.nums) {
    VIEW.fx.forEach(effect => {
      const point = ws(effect.x, effect.y, 1 + (0.8 - effect.t));
      ctx.fillStyle = effect.c;
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(effect.txt, point.x, point.y);
    });
  }
  if (S.dev.fps) {
    ctx.fillStyle = "#0f0";
    ctx.font = "12px monospace";
    ctx.textAlign = "left";
    ctx.fillText(
      `FPS ${fps | 0} | inimigos ${VIEW.enemies.length} | tiros ${VIEW.shots.length} | mapa ${MAP.w}x${MAP.h} | ${MAP.biomeName}`,
      10, cv.height - 10
    );
  }
}

// ===================== HUD E TERMINAL =====================
let hudT = 0;

function updateHUD(dt) {
  if ((hudT -= dt) > 0) return;
  hudT = 0.15;
  const view = VIEW;
  if (!view) return;

  const phaseText = {
    prep: `próxima em ${Math.ceil(view.timer)}s`,
    combat: `inimigos: ${view.left}`,
    vote: `votação ${Math.ceil(view.timer)}s`
  }[view.phase];
  $("h-wave").textContent = `Onda ${view.wave} • ${phaseText}`;
  $("h-loot").textContent = `📦 ${view.loot.mat} Mat • 📘 ${view.loot.diag} Diag`;

  const me = myP();
  if (me) {
    const barge = view.barges[me.base];
    const mechName = me.mechType || "Watcher";

    let weaponText = "";
    if (me.weapons && me.weapons.length > 0) {
      weaponText = " • " + me.weapons.map(w => {
        const def = Wep.WEAPONS[w.id];
        const label = def?.name || w.id;
        if (w.reloading) return `⏳ ${label}: Recarregando...`;
        return `🔫 ${label}: ${w.ammo}/${w.maxAmmo}`;
      }).join(" | ");
    }

    $("h-me").textContent = me.respawn > 0
      ? `Renascendo em ${Math.ceil(me.respawn)}s`
      : `${mechName} ${me.hp}/${me.maxHp}${weaponText} • Traje ${me.pilot.hp}/${PMAX} • Barcaça ${barge.hp}/${barge.maxHp}`;

    const active = actorV(me);
    let promptText = "";
    if (me.mode === "pilot" && Math.hypot(me.x - active.x, me.y - active.y) < 2.2 && !me.wreck) {
      promptText = `${K().toggle} Entrar no mecha`;
    } else if (towIds(me).length) {
      promptText = `${K().drop} Soltar carcaça(s)`;
    } else if (me.mode === "mecha" && view.carcasses.some(item => Math.hypot(item.x - active.x, item.y - active.y) < 2)) {
      promptText = `${K().pickup} Rebocar carcaça`;
    } else if (Math.abs(active.x - barge.x) < barge.size / 2 + 1.6
      && Math.abs(active.y - barge.y) < barge.size / 2 + 1.6) {
      promptText = `${K().interact} Terminal da barcaça`;
    }
    $("prompt").textContent = promptText.trim();
    $("prompt").classList.toggle("hide", !promptText);
  }

  const showVote = view.phase === "vote" && !view.votes[S.myId] && !ended;
  $("vote").classList.toggle("hide", !showVote);
  if (showVote) {
    $("vote-info").textContent =
      `Ondas sobrevividas: ${view.wave}. Quem extrair leva sua parte do loot. Tempo: ${Math.ceil(view.timer)}s`
      + (S.isHost ? " — Você é o host: se extrair, a partida acaba para todos." : "");
  }
  if (!$("term").classList.contains("hide")) renderTerminal();
}

const TERMINAL_CARD_REFS = new Map();

function setupTerminalShop() {
  const term = $("term");
  const list = $("term-list");
  if (!term || !list) return false;
  if (list.dataset.shopReady === "true") return true;

  const style = document.createElement("style");
  style.textContent = `
    #term {
      padding: 12px;
      padding-top: max(12px, env(safe-area-inset-top, 0px));
      padding-left: max(12px, env(safe-area-inset-left, 0px));
      padding-right: max(12px, env(safe-area-inset-right, 0px));
      padding-bottom: max(12px, env(safe-area-inset-bottom, 0px));
    }
    #term > .box {
      width: min(100%, 760px); min-width: 0; min-height: 0; max-width: 100%;
      max-height: min(100%, 740px); padding: 16px; gap: 12px; overflow: hidden;
    }
    #term h2 { margin: 0; font-size: 20px; line-height: 1.2; }
    #term-info { margin: 0; color: #bae6fd; font-variant-numeric: tabular-nums; }
    #term-list {
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
      align-content: start; min-height: 0; overflow-y: auto;
      overscroll-behavior-y: contain; touch-action: pan-y;
    }
    #term .terminal-upgrade {
      display: flex; flex-direction: column; gap: 6px; min-width: 0;
      padding: 10px; border: 1px solid #334155; border-radius: 8px; overflow-wrap: anywhere;
    }
    #term .terminal-upgrade[data-state="ready"] { border-color: #38bdf8; }
    #term .terminal-upgrade[data-state="incompatible"] { border-color: #475569; background: #0f172a; opacity: 0.75; }
    #term .terminal-upgrade__title { margin: 0; font-size: 14px; }
    #term .terminal-upgrade__desc { margin: 0; color: #cbd5e1; }
    #term .terminal-upgrade__status { margin: auto 0 0; color: #cbd5e1; font-size: 12px; }
    #term > .box > .row { flex: 0 0 auto; flex-wrap: wrap; padding-top: 8px; border-top: 1px solid #334155; }
    #term button { min-height: 44px; white-space: normal; cursor: pointer; }
    #term button:focus-visible, #term-list:focus-visible { outline: 2px solid #7dd3fc; outline-offset: -2px; }
    #term button:disabled { cursor: default; }
    #term button[data-buy]:not(:disabled), #term #b-repair:not(:disabled) {
      background: #075985; border-color: #38bdf8; color: #fff;
    }
    #term button[data-buy]:disabled { background: #1e293b; border-color: #334155; color: #94a3b8; }
    #term #b-repair { flex: 2 1 140px; }
    #term #b-term-close { flex: 1 1 80px; }
    @media (max-width: 640px) {
      #term {
        align-items: flex-end;
        padding: 8px;
        padding-top: max(8px, env(safe-area-inset-top, 0px));
        padding-left: max(8px, env(safe-area-inset-left, 0px));
        padding-right: max(8px, env(safe-area-inset-right, 0px));
        padding-bottom: max(8px, env(safe-area-inset-bottom, 0px));
      }
      #term > .box { max-height: 100%; padding: 12px; gap: 8px; }
      #term h2 { font-size: 18px; }
      #term-list { grid-template-columns: 1fr; }
    }
  `;
  document.head.appendChild(style);
  list.tabIndex = 0;
  list.setAttribute("role", "region");
  list.setAttribute("aria-label", "Lista de melhorias da expedição");
  const cards = document.createDocumentFragment();

  for (const upgrade of UPG) {
    const card = document.createElement("article");
    card.className = "card terminal-upgrade";
    const title = document.createElement("h3");
    title.className = "terminal-upgrade__title";
    title.textContent = upgrade.name;
    const desc = document.createElement("p");
    desc.className = "terminal-upgrade__desc";
    desc.textContent = upgrade.desc;
    const status = document.createElement("p");
    status.className = "terminal-upgrade__status";
    status.id = `terminal-upgrade-status-${upgrade.id}`;
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.buy = upgrade.id;
    button.setAttribute("aria-describedby", status.id);
    card.append(title, desc, status, button);
    cards.appendChild(card);
    TERMINAL_CARD_REFS.set(upgrade.id, { card, status, button, signature: null });
  }
  list.replaceChildren(cards);
  list.dataset.shopReady = "true";
  return true;
}

function renderTerminal() {
  const view = VIEW;
  if (!view || !setupTerminalShop()) return;

  const { mat, diag } = view.loot;
  const info = $("term-info");
  const summary = `Materiais da expedição: ${mat} Mat • Diagramas: ${diag}`;
  if (info.textContent !== summary) info.textContent = summary;
  $("b-repair").disabled = mat < 20;

  const localTags = getLocalTags();

  for (const upgrade of UPG) {
    const { id, name, max, cost, tags } = upgrade;
    const refs = TERMINAL_CARD_REFS.get(id);
    const level = view.lvl[id] || 0;
    const parts = view.parts[id] || 0;
    const price = cost * level;
    const missingMat = level > 0 && level < max ? Math.max(0, price - mat) : 0;
    const compatible = !tags || tags.length === 0 || tags.some(t => localTags.has(t));
    const signature = `${level}|${parts}|${missingMat}|${compatible}`;
    if (refs.signature === signature) continue;
    refs.signature = signature;

    if (!level) {
      refs.card.dataset.state = "locked";
      refs.status.textContent = upgrade.parts
        ? `Bloqueada • Peças coletadas: ${parts}/${upgrade.parts}`
        : "Bloqueada • Encontre um diagrama";
      refs.button.hidden = true;
      refs.button.disabled = true;
    } else if (level >= max) {
      refs.card.dataset.state = "max";
      refs.status.textContent = `Nível ${level}/${max} • Nível máximo`;
      refs.button.hidden = true;
      refs.button.disabled = true;
    } else if (!compatible) {
      refs.card.dataset.state = "incompatible";
      refs.status.textContent = `Incompatível com seu mecha/armas atuais`;
      refs.button.textContent = `Melhorar — ${price} Mat`;
      refs.button.setAttribute("aria-label", `Melhorar ${name} por ${price} Mat (incompatível)`);
      refs.button.hidden = false;
      refs.button.disabled = true;
    } else {
      refs.card.dataset.state = missingMat ? "unavailable" : "ready";
      refs.status.textContent = missingMat ? `Nível ${level}/${max} • Faltam ${missingMat} Mat` : `Nível ${level}/${max}`;
      refs.button.textContent = `Melhorar — ${price} Mat`;
      refs.button.setAttribute("aria-label", `Melhorar ${name} por ${price} Mat`);
      refs.button.hidden = false;
      refs.button.disabled = missingMat > 0;
    }
  }
}

// ===================== LOOP E INICIALIZAÇÃO =====================
let last = performance.now();
let sendT = 0, broadcastT = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  fps = fps * 0.95 + (1 / Math.max(dt, 0.001)) * 0.05;

  if (MAP && !ended) {
    const input = readInput();
    if (S.isHost && G) {
      const me = G.players.find(player => player.id === S.myId);
      if (me) {
        const old = me.input || {};
        me.input = { ...input };
        for (const key of EDGES) me.input[key] = !!(input[key] || old[key]);
      }
      clearEdges();
      if (!(S.paused && !S.online) && !G.over) update(dt);
      VIEW = pack();
      if (S.online && (broadcastT += dt) > 0.05) {
        broadcastT = 0;
        Net.broadcast(VIEW);
      }
    } else if (!S.isHost && (sendT += dt) > 0.033) {
      sendT = 0;
      Net.sendInput(input);
      clearEdges();
    }
  }
  if (MAP) {
    render();
    updateHUD(dt);
  }
  requestAnimationFrame(frame);
}

function resize() {
  cv.width = innerWidth;
  cv.height = innerHeight;
  zoom = Math.max(0.25, Math.min(0.6, Math.min(cv.width, cv.height) / 1500));
  window.__mbarge_zoom = zoom;
}

addEventListener("resize", resize);

(async function boot() {
  resize();
  buildUI();
  try {
    BASE = await loadBase();
    const metrics = BASE.isoMetrics || {};
    ISO.W = metrics.ISO_W ?? ISO.W;
    ISO.H = metrics.ISO_H ?? ISO.H;
    ISO.Z = metrics.LAYER_STEP_Y ?? ISO.Z;
    ISO.OFF = metrics.spriteOffsetY ?? ISO.OFF;
  } catch (error) {
    alert(error.message);
  }
  requestAnimationFrame(frame);
})();

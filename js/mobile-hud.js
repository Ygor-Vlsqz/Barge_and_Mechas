// ===================== HUD MOBILE =====================
// Sprites separados em: sprites/hud/*.png
//
// A máscara de cooldown é um overlay escuro que sobe de baixo para cima.
// Se você tiver uma imagem de máscara própria, troque o background de .cd-mask.

import { skillIconUrl, hudIconUrl } from "./skill-icons.js";
import { spriteUrl } from "./svg-sprites.js";

const SPRITE_DIR = "sprites/hud/";

const SHAPE_SIZES = {
  button_bean:                  { w: 128, h:  84 },
  button_circle:                { w: 128, h: 128 },
  button_diamond_wide:          { w: 256, h: 128 },
  button_hexagon:               { w: 116, h: 128 },
  button_square_wide:           { w: 256, h: 128 },
  direction_left:               { w: 128, h: 128 },
  direction_right:              { w: 128, h: 128 },
  stick_pad:                    { w: 256, h: 256 },
  stick_nub:                    { w: 148, h: 148 },
  icon:                         { w:  96, h:  96 }
};

const MECH_CONFIG_ICONS = [
  "icon_button_a",
  "icon_button_b",
  "icon_button_x",
  "icon_button_y"
];

const CFG = {
  fire: {
    right: 215, bottom: 265, r: 90,
    pad: "joystick_circle_pad_c",
    padHighlight: "joystick_circle_pad_highlight",
    nub: "joystick_circle_nub_b",
    nubHighlight: "joystick_circle_nub_highlight",
    icon: "icon_crosshair"
  },
  move: {
    left: 160, bottom: 265, r: 90,
    pad: "joystick_hexagon_pad_b",
    padHighlight: "joystick_hexagon_pad_highlight",
    nub: "joystick_hexagon_nub_b",
    nubHighlight: "joystick_hexagon_nub_highlight"
  },
  orbit: 165,
  buttons: {
    // Ângulo entre os botões da órbita aumentado pra não se sobreporem.
    special1: { ang: -55, shape: "button_bean",         highlight: "button_bean_highlight",         icon: "icon_burst",        hold: true },
    special2: { ang:   0, shape: "button_bean",         highlight: "button_bean_highlight",         icon: "icon_fire",         hold: true },
    special3: { ang:  55, shape: "button_bean",         highlight: "button_bean_highlight",         icon: "icon_star",         hold: true },
    pickup:   { ang: -115, shape: "button_hexagon",     highlight: "button_hexagon_highlight",      iconUrl: "grab", hold: true }, // segurar = coletar em sequência
    drop:     { ang:  115, shape: "button_hexagon",     highlight: "button_hexagon_highlight",      iconUrl: "drop", iconTransform: "scaleY(-1)" },
    jump:     { ang: 180, shape: "button_diamond_wide", highlight: "button_diamond_highlight_wide", icon: "icon_jump" }
  },
  // Button Bean maior acima dos botões da órbita: ativa o modo corpo a corpo.
  melee: { shape: "button_bean", highlight: "button_bean_highlight", label: "⚔️" },
  // Câmera giratória: dois botões acima do joystick de movimento.
  camLeft:  { shape: "button_circle", highlight: "button_circle_highlight", icon: "icon_arrow_rotate", iconTransform: "scaleX(-1) rotate(-90deg)" },
  camRight: { shape: "button_circle", highlight: "button_circle_highlight", icon: "icon_arrow_rotate", iconTransform: "rotate(90deg)" },
  // Entrar/sair do mecha: à direita do stick de andar, fora da área dele
  // (antes caía dentro do stick, sobreposto). dx a partir do centro do
  // stick: raio do pad (128) + meia largura do bean (64) + folga.
  toggle: { dx: 208, dy: 0, shape: "button_bean", highlight: "button_bean_highlight", icon: "icon_steering_wheel" },
  topBar: {
    top: 140,
    gap: 16,
    prev:   { shape: "direction_left" },
    center: { shape: "button_square_wide", icon: MECH_CONFIG_ICONS[0] },
    next:   { shape: "direction_right" }
  }
};

const CSS = `
#mhud{position:fixed;inset:0;pointer-events:none;z-index:50;touch-action:none;display:none;--mhud-scale:1}
#mhud .mh{position:absolute;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;
  transform:translate(-50%,-50%) scale(var(--mhud-scale)) rotate(var(--r,0deg));background-repeat:no-repeat;
  display:flex;align-items:center;justify-content:center}
#mhud .mh .icon{position:absolute;left:50%;top:50%;width:96px;height:96px;z-index:2;transform:translate(-50%,-50%) rotate(calc(var(--r,0deg) * -1)) var(--icon-extra,translate(0,0)) scale(var(--icon-scale, 1));pointer-events:none;background-repeat:no-repeat;background-position:center;background-size:contain;transition:transform 0.15s ease,filter 0.15s ease}
#mhud .mh .cd-mask{position:absolute;left:0;right:0;bottom:0;height:0%;z-index:1;pointer-events:none;border-radius:inherit;
  background:linear-gradient(to top, rgba(20,20,30,0.82), rgba(20,20,30,0.55));
  /* se tiver imagem de máscara própria, troque a linha acima por:
     background:url(sprites/hud/sua-mascara.png) no-repeat bottom / 100% auto; */
}
#mhud .mh.not-ready{filter:saturate(0.35) brightness(0.7)}
#mhud .mh.on{filter:brightness(1.25) drop-shadow(0 0 8px #b447fd)}
#mhud .mh.carry{filter:drop-shadow(0 0 6px #22c55e)}
#mhud .mh.interact-ready{filter:brightness(2.1) saturate(0.15) drop-shadow(0 0 14px #ffffff)}
#mhud .mh.melee-on{filter:brightness(1.35) drop-shadow(0 0 14px #f59e0b)}
#mhud .mh.buff-heat .icon{filter:sepia(1) saturate(6) hue-rotate(-48deg) brightness(1.1) drop-shadow(0 0 10px #ef4444)}
#mhud .mh.buff-cold .icon{filter:sepia(1) saturate(5) hue-rotate(165deg) brightness(1.15) drop-shadow(0 0 10px #22d3ee)}
#mhud .mh.buff-regen .icon{filter:sepia(1) saturate(5) hue-rotate(72deg) brightness(1.1) drop-shadow(0 0 10px #22c55e)}
#mhud .mh .btn-label{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:64px;z-index:2;pointer-events:none;text-shadow:0 2px 6px #000}
/* Botões sempre por cima dos sticks: o joystick flutuante nasce onde o
   dedo tocou e não pode cobrir botão nenhum (entrar/sair do mecha). */
#mhud .stick{z-index:1}
#mhud .mh:not(.stick){z-index:2}
#mhud .stick{width:256px;height:256px}
#mhud .knob{position:absolute;width:148px;height:148px;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:none;background-repeat:no-repeat}
#mhud .button_bean{width:128px;height:84px;border-radius:42px}
#mhud .button_circle{width:128px;height:128px;border-radius:50%}
#mhud .button_hexagon{width:116px;height:128px;border-radius:16px}
#mhud .button_diamond_wide{width:256px;height:128px;border-radius:20px}
#mhud .button_square_wide{width:256px;height:128px;border-radius:20px}
#mhud .direction_left,#mhud .direction_right{width:128px;height:128px;border-radius:20px}
#mhud .mh-weapons{position:absolute;pointer-events:none;display:flex;gap:12px;align-items:center;justify-content:center;
  transform:translate(-50%,-50%) scale(var(--mhud-scale))}
#mhud .mh-weapon{position:relative;width:92px;height:92px;border-radius:18px;flex-shrink:0;
  border:3px solid rgba(255,255,255,0.35);box-shadow:0 4px 14px rgba(0,0,0,0.5);
  pointer-events:auto;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none}
#mhud .mh-weapon.reloading{border-color:#f59e0b;box-shadow:0 0 14px rgba(245,158,11,0.85)}
#mhud .mh-weapon img{position:absolute;left:50%;top:44%;width:90%;height:90%;object-fit:contain;
  transform:translate(-50%,-50%);image-rendering:pixelated;pointer-events:none}
#mhud .mh-weapon .fb{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);font-size:44px;pointer-events:none}
#mhud .mh-weapon .ammo{position:absolute;left:0;right:0;bottom:2px;text-align:center;color:#fff;
  font:800 20px system-ui,sans-serif;text-shadow:0 2px 4px #000;pointer-events:none}
/* Stick de ataque dividido no modo corpo a corpo: metade de cima =
   ataque normal, metade de baixo = pesado (onde o toque COMEÇA manda;
   arrastar depois mira normal). Só aparece em meleeMode. */
#mhud .fire-split{position:absolute;inset:0;z-index:3;pointer-events:none;display:none}
#mhud .melee-split .fire-split{display:block}
#mhud .fire-split .divider{position:absolute;left:8%;right:8%;top:50%;height:4px;margin-top:-2px;
  background:rgba(255,255,255,0.75);border-radius:2px;box-shadow:0 1px 6px #000}
#mhud .fire-split .half-label{position:absolute;left:50%;transform:translate(-50%,-50%);
  padding:2px 14px;border-radius:999px;background:rgba(10,14,24,0.72);color:#fff;
  font:800 30px system-ui,sans-serif;text-shadow:0 2px 6px #000;white-space:nowrap}
#mhud .fire-split .half-top{top:20%}
#mhud .fire-split .half-bottom{top:80%;color:#fbbf24}`;

const state = {
  move: { x: 0, y: 0 },
  aim: { x: 0, y: 0, on: false, heavy: false },
  edges: {}, held: {}, meleeMode: false,
  mechConfigs: [...MECH_CONFIG_ICONS],
  mechConfigIdx: 0
};

let root = null;
const els = {};
let moveStick = null;      // controlador do stick de andar (fixo ou flutuante)
let moveHome = { x: 0, y: 0 }; // posição padrão do stick de andar
let floating = null;       // { x, y } base do joystick flutuante ativo

function make(cls, parent = root) {
  const el = document.createElement("div");
  el.className = cls;
  parent.appendChild(el);
  return el;
}

function setImageSprite(el, name, size) {
  if (!name) return;
  el.style.backgroundImage = `url(${spriteUrl(`${SPRITE_DIR}${name}.png`)})`;
  el.style.backgroundPosition = "center";
  el.style.backgroundSize = "contain";
  el.style.backgroundRepeat = "no-repeat";
  if (size) {
    el.style.width = `${size.w}px`;
    el.style.height = `${size.h}px`;
  }
}

function stick(el, cfg, onMove, onEnd, onStart = null) {
  const knob = make("knob", el);
  setImageSprite(knob, cfg.nub, SHAPE_SIZES.stick_nub);
  let id = null;

  const getScale = () =>
    parseFloat(getComputedStyle(el).getPropertyValue("--mhud-scale")) ||
    parseFloat(getComputedStyle(root).getPropertyValue("--mhud-scale")) || 1;

  // Vetor a partir de um centro em coordenadas de tela (o centro do
  // elemento no stick fixo; o ponto do toque no flutuante).
  const updateFrom = (cx, cy, clientX, clientY) => {
    const scale = getScale();
    let dx = (clientX - cx) / scale;
    let dy = (clientY - cy) / scale;
    const d = Math.hypot(dx, dy);
    const r = cfg.r;
    if (d > r && r > 0) { dx = dx / d * r; dy = dy / d * r; }
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    onMove(dx / r, dy / r);
  };

  const update = e => {
    const b = el.getBoundingClientRect();
    updateFrom(b.left + b.width / 2, b.top + b.height / 2, e.clientX, e.clientY);
  };

  const press = () => {
    if (cfg.padHighlight) setImageSprite(el, cfg.padHighlight, SHAPE_SIZES.stick_pad);
    if (cfg.nubHighlight) setImageSprite(knob, cfg.nubHighlight, SHAPE_SIZES.stick_nub);
  };
  const release = () => {
    knob.style.transform = "";
    setImageSprite(el, cfg.pad, SHAPE_SIZES.stick_pad);
    setImageSprite(knob, cfg.nub, SHAPE_SIZES.stick_nub);
  };

  el.onpointerdown = e => {
    e.preventDefault();
    id = e.pointerId;
    el.setPointerCapture(id);
    press();
    if (onStart) onStart(e, el);
    update(e);
  };
  el.onpointermove = e => { if (e.pointerId === id) update(e); };
  el.onpointerup = el.onpointercancel = e => {
    if (e.pointerId !== id) return;
    id = null;
    release();
    onEnd();
  };

  return {
    knob, press, release, updateFrom,
    get activeId() { return id; },
    get scale() { return getScale(); }
  };
}

function updateMechConfigIcon() {
  const iconEl = els.mechConfig?.querySelector(".icon");
  const iconName = state.mechConfigs[state.mechConfigIdx];
  const iconSize = Number(iconEl?.dataset.size) || 96;
  if (iconEl && iconName) setImageSprite(iconEl, iconName, { w: iconSize, h: iconSize });
}

function button(name, cfg, onPress) {
  const el = make(`mh ${cfg.shape}`);
  const size = SHAPE_SIZES[cfg.shape];
  setImageSprite(el, cfg.shape, size);

  if (cfg.icon || cfg.iconUrl) {
    const icon = make("icon", el);
    // Ícone preenche o espaço do botão (centralizado pelo CSS), sem
    // ficar pequeno perdido no meio. Bean é baixo e gira na órbita, com
    // o ícone contra-girado: fração um pouco menor pra não vazar.
    const iconSize = Math.round(Math.min(size.w, size.h) *
      (cfg.shape === "button_bean" ? 0.8 : 0.88));
    icon.dataset.size = String(iconSize);
    if (cfg.iconUrl) {
      icon.style.backgroundImage = `url("${hudIconUrl(cfg.iconUrl)}")`;
      icon.style.width = `${iconSize}px`; icon.style.height = `${iconSize}px`;
    } else setImageSprite(icon, cfg.icon, { w: iconSize, h: iconSize });
    if (cfg.iconTransform) icon.style.setProperty("--icon-extra", cfg.iconTransform);
  }
  if (cfg.label) {
    const label = make("btn-label", el);
    label.textContent = cfg.label;
  }

  const mask = document.createElement("div");
  mask.className = "cd-mask";
  el.appendChild(mask);

  el.onpointerdown = e => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    el.classList.add("on");
    if (cfg.highlight) setImageSprite(el, cfg.highlight, size);
    state.edges[name] = true;
    if (cfg.hold) state.held[name] = true;
    if (onPress) onPress();
  };
  el.onpointerup = el.onpointercancel = () => {
    el.classList.remove("on");
    if (cfg.highlight) setImageSprite(el, cfg.shape, size);
    state.held[name] = false;
  };
  els[name] = el;
}

function build() {
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);

  root = document.createElement("div");
  root.id = "mhud";
  document.body.appendChild(root);

  els.move = make("mh stick");
  setImageSprite(els.move, CFG.move.pad, SHAPE_SIZES.stick_pad);
  moveStick = stick(els.move, CFG.move,
    (x, y) => { state.move.x = x; state.move.y = y; },
    () => { state.move.x = 0; state.move.y = 0; });

  els.fire = make("mh stick");
  setImageSprite(els.fire, CFG.fire.pad, SHAPE_SIZES.stick_pad);
  const fireIcon = make("icon", els.fire);
  setImageSprite(fireIcon, CFG.fire.icon, { w: 112, h: 112 });
  // Divisão visual normal/pesado (só visível em meleeMode).
  const split = make("fire-split", els.fire);
  const divider = make("divider", split);
  const topLabel = make("half-label half-top", split);
  topLabel.textContent = "⚔️";
  const bottomLabel = make("half-label half-bottom", split);
  bottomLabel.textContent = "🔨 +dano";
  els.fire.title = "Ataque: metade de cima normal, metade de baixo pesado (no corpo a corpo)";
  stick(els.fire, CFG.fire,
    (x, y) => { state.aim.x = x; state.aim.y = y; state.aim.on = true; },
    () => { state.aim.on = false; state.aim.heavy = false; },
    (e, el) => {
      // Toque começando na metade de baixo = pesado (só no melee);
      // a mira continua sendo o arrasto, sem mudar nada.
      const b = el.getBoundingClientRect();
      state.aim.heavy = !!state.meleeMode && e.clientY > b.top + b.height / 2;
    });

  for (const [name, cfg] of Object.entries(CFG.buttons)) button(name, cfg);
  button("toggle", CFG.toggle);
  button("camLeft", CFG.camLeft);
  button("camRight", CFG.camRight);
  for (const name of ["camLeft", "camRight"]) {
    els[name].style.transform =
      "translate(-50%,-50%) scale(calc(var(--mhud-scale) * 0.8))";
    els[name].title =
      name === "camLeft" ? "Girar câmera para a esquerda" : "Girar câmera para a direita";
  }
  button("melee", CFG.melee, () => {
    state.meleeMode = !state.meleeMode;
    els.melee?.classList.toggle("melee-on", state.meleeMode);
    els.fire?.classList.toggle("melee-split", state.meleeMode);
    if (!state.meleeMode) state.aim.heavy = false;
  });
  els.melee.style.transform =
    "translate(-50%,-50%) scale(calc(var(--mhud-scale) * 1.25))";

  button("mechPrev", CFG.topBar.prev, () => {
    if (!state.mechConfigs.length) return;
    state.mechConfigIdx = (state.mechConfigIdx - 1 + state.mechConfigs.length) % state.mechConfigs.length;
    updateMechConfigIcon();
  });
  button("mechConfig", CFG.topBar.center);
  button("mechNext", CFG.topBar.next, () => {
    if (!state.mechConfigs.length) return;
    state.mechConfigIdx = (state.mechConfigIdx + 1) % state.mechConfigs.length;
    updateMechConfigIcon();
  });
  updateMechConfigIcon();

  els.weapons = make("mh-weapons");

  addEventListener("resize", layout);
}

function place(el, x, y) {
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
}

function layout() {
  const W = innerWidth, H = innerHeight;
  const scale = Math.max(0.42, Math.min(1.1, Math.min(W / 1280, H / 720))); // celular deitado: encolhe em vez de sobrepor (Ygor)
  root.style.setProperty("--mhud-scale", scale.toFixed(3));

  const mx = CFG.move.left * scale, my = H - CFG.move.bottom * scale;
  moveHome = { x: mx, y: my };
  if (!floating) place(els.move, mx, my);

  const fx = W - CFG.fire.right * scale, fy = H - CFG.fire.bottom * scale;
  place(els.fire, fx, fy);

  const orbit = CFG.orbit * scale;
  for (const [name, cfg] of Object.entries(CFG.buttons)) {
    const a = cfg.ang * Math.PI / 180;
    const x = fx + orbit * Math.sin(a);
    const y = fy - orbit * Math.cos(a);
    place(els[name], x, y);
    els[name].style.setProperty("--r", `${cfg.shape.includes("bean") ? cfg.ang : 0}deg`);
  }

  // Button Bean de corpo a corpo: maior, acima dos botões da órbita.
  if (els.melee) place(els.melee, fx - 24 * scale, fy - orbit - 108 * scale);

  // Entrar/sair do mecha à direita do stick de andar, fora da área dele
  // (antes caía dentro do pad, sobreposto e atrapalhando o andar).
  place(els.toggle, mx + CFG.toggle.dx * scale, my + CFG.toggle.dy * scale);
  els.toggle.style.setProperty("--r", "0deg");

  // Girar câmera: fileira acima do stick de andar, botões de 128*0.8 —
  // sem cobrir stick nem toggle e sem sair da tela pela esquerda
  // (centro do stick a 160*scale da borda).
  if (els.camLeft) place(els.camLeft, mx - 75 * scale, my - 190 * scale);
  if (els.camRight) place(els.camRight, mx + 75 * scale, my - 190 * scale);

  const topY = CFG.topBar.top * scale;
  const topOffset = (128 + 64 + CFG.topBar.gap) * scale;
  place(els.mechPrev, W / 2 - topOffset, topY);
  place(els.mechConfig, W / 2, topY);
  place(els.mechNext, W / 2 + topOffset, topY);
  // Armas da config ativa logo abaixo do botão da config (128 de altura).
  if (els.weapons) place(els.weapons, W / 2, topY + (64 + 58) * scale);
}

function syncButtonReady(el, cooldownScale = 0.55) {
  if (!el) return;
  const inCooldown = (parseFloat(el.dataset.cd) || 0) > 0;
  const disabled = el.dataset.disabled === "1";
  const notReady = inCooldown || disabled;
  const icon = el.querySelector(".icon");
  if (icon) icon.style.setProperty("--icon-scale", notReady ? cooldownScale.toFixed(2) : "1");
  el.classList.toggle("not-ready", notReady);
}

// Botões das armas da config ativa, abaixo da letra da config.
// Preenchimento radial (cônico) só no fundo: fração = balas no pente;
// recarregando, enche pelo progresso da recarga. O gráfico da arma vai
// por cima, sempre inteiro, sem a máscara aplicada nele.
let weaponEls = [];
let weaponSignature = "";
function setWeapons(list, container) {
  const weapons = Array.isArray(list) ? list : [];
  const signature = weapons.map(w => w.id).join(",");
  if (signature !== weaponSignature) {
    weaponSignature = signature;
    container.replaceChildren();
    weaponEls = weapons.map((w, i) => {
      const el = document.createElement("div");
      el.className = "mh-weapon";
      el.title = `${w.name || w.id} — clique/toque pra recarregar`;
      // Clicar/tocar na arma recarrega aquela arma (Ygor 2026-12-28),
      // mesmo com bala no pente. Cheia ou já recarregando, o mundo
      // ignora. preventDefault pra não virar tiro/joystick flutuante.
      el.onpointerdown = e => {
        e.preventDefault();
        e.stopPropagation();
        state.reloadWeapon = i;
      };
      if (w.sprite) {
        const img = document.createElement("img");
        img.src = w.sprite;
        img.alt = w.name || w.id;
        img.onerror = () => { img.remove(); el.prepend(fallbackIcon(w)); };
        el.append(img);
      } else {
        el.append(fallbackIcon(w));
      }
      const ammo = document.createElement("div");
      ammo.className = "ammo";
      el.append(ammo);
      container.append(el);
      return el;
    });
  }
  weapons.forEach((w, i) => {
    const el = weaponEls[i];
    if (!el) return;
    const max = Math.max(1, w.maxAmmo || 1);
    const frac = w.reloading
      ? Math.max(0, Math.min(1, w.reloadFrac || 0))
      : Math.max(0, Math.min(1, (w.ammo || 0) / max));
    const color = w.reloading ? "#f59e0b" : frac <= 0.25 ? "#ef4444" : "#38bdf8";
    el.style.background =
      `conic-gradient(${color} ${frac * 360}deg, rgba(10,14,24,0.88) ${frac * 360}deg)`;
    el.classList.toggle("reloading", !!w.reloading);
    const ammo = el.querySelector(".ammo");
    if (ammo) ammo.textContent = w.kind === "melee" ? "∞"
      : w.reloading ? `⏳ ${w.ammo ?? 0}` : `${w.ammo ?? 0}`;
  });
}
function fallbackIcon(w) {
  const span = document.createElement("span");
  span.className = "fb";
  span.textContent = w.kind === "melee" ? "⚔️" : "🔫";
  return span;
}

export const mobileHud = {
  CFG,
  enable() {
    if (!root) build();
    root.style.display = "block";
    layout();
  },
  disable() {
    if (root) root.style.display = "none";
    this.floatMoveEnd();
    state.move.x = state.move.y = 0;
    state.aim.on = false; state.aim.heavy = false;
    state.edges = {}; state.held = {};
  },
  setInteractReady(ready) {
    els.pickup?.classList.toggle("interact-ready", !!ready);
  },
  setMeleeMode(on) {
    state.meleeMode = !!on;
    els.melee?.classList.toggle("melee-on", state.meleeMode);
    els.fire?.classList.toggle("melee-split", state.meleeMode);
    if (!state.meleeMode) state.aim.heavy = false;
  },
  // Opressor: ícone da skill 1 na cor do buff selecionado
  // (heat vermelho, cold azul/ciano, regen verde; null volta ao branco).
  // Ícones das skills do mecha atual (silhueta branca embutida);
  // sem ícone definido, volta ao ícone padrão do botão.
  setSkillIcons(mechType, buffType = null) {
    const sig = `${mechType}|${buffType || ""}`;
    if (this._skillIconSig === sig) return;
    this._skillIconSig = sig;
    [1, 2, 3].forEach(n => {
      const el = els["special" + n];
      const icon = el?.querySelector(".icon");
      if (!icon) return;
      const url = skillIconUrl(mechType, n, buffType);
      const iconSize = Number(icon.dataset.size) || 67;
      if (url) {
        icon.style.backgroundImage = `url("${url}")`;
        icon.style.width = `${iconSize}px`; icon.style.height = `${iconSize}px`;
        icon.style.backgroundSize = "contain";
        icon.style.backgroundPosition = "center";
        icon.style.backgroundRepeat = "no-repeat";
      } else {
        setImageSprite(icon, CFG.buttons["special" + n].icon,
          { w: iconSize, h: iconSize });
      }
    });
  },
  setSpecial1Buff(type) {
    const el = els.special1;
    if (!el) return;
    for (const t of ["heat", "cold", "regen"])
      el.classList.toggle(`buff-${t}`, type === t);
  },
  layout,
  setCarrying(n) { els.drop?.classList.toggle("carry", n > 0); },
  setWeapons(list) { if (els.weapons) setWeapons(list, els.weapons); },

  // fraction = 0 → pronto; 1 → cooldown cheio
  setCooldown(name, fraction) {
    const el = els[name];
    if (!el) return;
    const mask = el.querySelector(".cd-mask");
    const f = Math.max(0, Math.min(1, Number(fraction) || 0));
    el.dataset.cd = String(f);
    if (mask) mask.style.height = `${f * 100}%`;
    syncButtonReady(el);
  },

  setEnabled(name, enabled) {
    const el = els[name];
    if (!el) return;
    el.dataset.disabled = enabled ? "0" : "1";
    syncButtonReady(el);
  },

  setMechConfigs(list) {
    if (!Array.isArray(list) || !list.length) return;
    state.mechConfigs = list.map(item =>
      item.startsWith("icon_") ? item : `icon_button_${item.toLowerCase()}`
    );
    state.mechConfigIdx = Math.min(state.mechConfigIdx, state.mechConfigs.length - 1);
    updateMechConfigIcon();
  },

  setMechConfig(val) {
    if (typeof val === "number") {
      if (val >= 0 && val < state.mechConfigs.length) {
        state.mechConfigIdx = val;
        updateMechConfigIcon();
      }
      return;
    }
    const target = val.startsWith("icon_") ? val : `icon_button_${val.toLowerCase()}`;
    const idx = state.mechConfigs.indexOf(target);
    if (idx !== -1) {
      state.mechConfigIdx = idx;
      updateMechConfigIcon();
    }
  },

  // Joystick flutuante: nasce onde o dedo tocou (zona decidida em
  // floating-joystick.js); ao soltar, volta pra posição padrão.
  floatMoveStart(x, y) {
    if (!root || root.style.display === "none" || !els.move || !moveStick)
      return false;
    if (floating || moveStick.activeId !== null) return false;
    floating = { x, y };
    place(els.move, x, y);
    moveStick.press();
    state.move.x = 0; state.move.y = 0;
    return true;
  },
  floatMoveTo(x, y) {
    if (!floating || !moveStick) return;
    moveStick.updateFrom(floating.x, floating.y, x, y);
  },
  floatMoveEnd() {
    if (!floating) return;
    floating = null;
    state.move.x = 0; state.move.y = 0;
    moveStick?.release();
    if (els.move) place(els.move, moveHome.x, moveHome.y);
  },
  get floatingMove() { return !!floating; },

  read() {
    const out = {
      moveX: state.move.x, moveY: state.move.y,
      aimX: state.aim.x, aimY: state.aim.y,
      fire: state.aim.on,
      special1: !!state.held.special1,
      special2: !!state.held.special2,
      special3: !!state.held.special3,
      toggle: !!state.edges.toggle,
      camLeft: !!state.edges.camLeft,
      camRight: !!state.edges.camRight,
      pickup: !!state.edges.pickup,
      pickupHeld: !!state.held.pickup,
      drop: !!state.edges.drop,
      jump: !!state.edges.jump,
      mechPrev: !!state.edges.mechPrev,
      mechConfig: !!state.edges.mechConfig,
      mechNext: !!state.edges.mechNext,
      meleeMode: !!state.meleeMode,
      // Pesado: toque que começou na metade de baixo do stick de ataque.
      heavyAttack: !!(state.meleeMode && state.aim.on && state.aim.heavy),
      // Metade de baixo do analógico de movimento = defender andando.
      defend: !!state.meleeMode && state.move.y > 0.2,
      reloadWeapon: state.reloadWeapon ?? null,
      mechConfigIndex: state.mechConfigIdx,
      mechConfigIcon: state.mechConfigs[state.mechConfigIdx] || null
    };
    state.edges = {};
    state.reloadWeapon = null;
    return out;
  }
};

// ===================== HUD PC =====================
// Usa os mesmos sprites separados em: sprites/hud/*.png
// API compatível com mobileHud para alternar facilmente no game.js.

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
  icon:                         { w:  96, h:  96 }
};

const MECH_CONFIG_ICONS = [
  "icon_button_a",
  "icon_button_b",
  "icon_button_x",
  "icon_button_y"
];

const CFG = {
  topOffset: 14,
  bottomOffset: 16,
  buttons: {
    fire:     { shape: "button_circle",                                                      icon: "icon_crosshair",      key: "LMB",    codes: [],                   hold: true,  group: "combat" },
    // Ataque pesado melee: botão direito do mouse ou segurar F no
    // modo corpo a corpo (mais lento, +dano). Clicar aqui também vale.
    heavy:    { shape: "button_circle",                                                      label: "🔨",                key: "RMB",  codes: [],                   hold: true,  group: "combat" },
    special1: { shape: "button_bean",         highlight: "button_bean_highlight",            icon: "icon_burst",          key: "1",      codes: ["Digit1"],           hold: true,  group: "combat" },
    special2: { shape: "button_bean",         highlight: "button_bean_highlight",            icon: "icon_fire",           key: "2",      codes: ["Digit2"],           hold: true,  group: "combat" },
    special3: { shape: "button_bean",         highlight: "button_bean_highlight",            icon: "icon_star",           key: "3",      codes: ["Digit3"],           hold: true,  group: "combat" },
    jump:     { shape: "button_diamond_wide", highlight: "button_diamond_highlight_wide",    icon: "icon_jump",           key: "Espaço", codes: ["Space"],            hold: false, group: "move" },
    pickup:   { shape: "button_hexagon",      highlight: "button_hexagon_highlight",         iconUrl: "grab",   key: "Q",      codes: ["KeyQ"],             hold: true,  group: "util" }, // segurar = coletar em sequência
    drop:     { shape: "button_hexagon",      highlight: "button_hexagon_highlight",         iconUrl: "drop", iconTransform: "scaleY(-1)",   key: "E",      codes: ["KeyE"],             hold: false, group: "util" },
    // F quem escuta é o input-manager: fora do melee entra/sai do
    // mecha; dentro do meleeMode, F é o ataque pesado. codes vazio
    // aqui pra não disparar toggle junto com o pesado.
    toggle:   { shape: "button_bean",         highlight: "button_bean_highlight",            icon: "icon_steering_wheel", key: "F",      codes: [],                   hold: false, group: "util" },
    melee:    { shape: "button_bean",         highlight: "button_bean_highlight",            label: "⚔️",                key: "V",      codes: ["KeyV"],             hold: false, group: "combat" },
    // Câmera giratória local (R/T). codes vazio de propósito: quem escuta
    // R/T é o input-manager (gira na hora); aqui é só clique + selo da tecla.
    camLeft:  { shape: "button_circle",       highlight: "button_circle_highlight",          icon: "icon_arrow_rotate", iconTransform: "scaleX(-1) rotate(-90deg)",                 key: "R",      codes: [],                   hold: false, group: "cam" },
    camRight: { shape: "button_circle",       highlight: "button_circle_highlight",          icon: "icon_arrow_rotate", iconTransform: "rotate(90deg)",                 key: "T",      codes: [],                   hold: false, group: "cam" }
  },
  topBar: {
    prev:   { shape: "direction_left",  key: "Z", codes: ["KeyZ"], keyShift: 18 },
    center: { shape: "button_square_wide", key: "X", codes: ["KeyX"], icon: MECH_CONFIG_ICONS[0] },
    next:   { shape: "direction_right", key: "C", codes: ["KeyC"], keyShift: -18 }
  }
};

const CSS = `
#phud{position:fixed;inset:0;pointer-events:none;z-index:50;display:none;--phud-scale:0.55;font-family:system-ui,-apple-system,sans-serif}
#phud .phud-top{position:fixed;left:50%;top:14px;transform:translateX(-50%) scale(var(--phud-scale));transform-origin:top center;
  display:flex;align-items:center;gap:16px;pointer-events:none}
#phud .phud-bar{position:fixed;left:50%;bottom:16px;transform:translateX(-50%) scale(var(--phud-scale));transform-origin:bottom center;
  display:flex;align-items:center;gap:14px;padding:14px 20px;border-radius:30px;
  background:rgba(12,16,28,0.48);border:1px solid rgba(255,255,255,0.12);backdrop-filter:blur(6px);pointer-events:none}
#phud .phud-sep{width:2px;height:78px;background:rgba(255,255,255,0.14);border-radius:2px;margin:0 4px}
#phud .ph{position:relative;pointer-events:auto;cursor:pointer;user-select:none;-webkit-user-select:none;
  display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:transform 0.08s ease,filter 0.12s ease}
#phud .ph:hover{filter:brightness(1.1)}
#phud .ph .icon{position:absolute;left:50%;top:50%;width:96px;height:96px;
  transform:translate(-50%,-50%) var(--icon-extra,translate(0,0)) scale(var(--icon-scale,1));pointer-events:none;
  background-repeat:no-repeat;background-position:center;background-size:contain;transition:transform 0.15s ease,filter 0.15s ease}
#phud .ph .cd-mask{position:absolute;left:0;right:0;bottom:0;height:0%;pointer-events:none;border-radius:inherit;
  background:linear-gradient(to top,rgba(20,20,30,0.84),rgba(20,20,30,0.55))}
#phud .ph .key{position:absolute;left:50%;bottom:-14px;transform:translateX(-50%);
  padding:4px 12px;border-radius:10px;background:rgba(10,14,24,0.92);color:#e2e8f0;
  border:1px solid rgba(255,255,255,0.25);font-size:21px;font-weight:800;letter-spacing:0.4px;
  line-height:1.1;white-space:nowrap;pointer-events:none;box-shadow:0 3px 8px rgba(0,0,0,0.45)}
#phud .ph.not-ready{filter:saturate(0.35) brightness(0.7)}
#phud .ph.on{transform:scale(0.95);filter:brightness(1.25) drop-shadow(0 0 8px #b447fd)}
#phud .ph.carry{filter:drop-shadow(0 0 8px #22c55e)}
#phud .ph.interact-ready{filter:brightness(2.1) saturate(0.15) drop-shadow(0 0 14px #ffffff)}
#phud .ph.melee-on{filter:brightness(1.35) drop-shadow(0 0 14px #f59e0b)}
#phud .ph.buff-heat .icon{filter:sepia(1) saturate(6) hue-rotate(-48deg) brightness(1.1) drop-shadow(0 0 10px #ef4444)}
#phud .ph.buff-cold .icon{filter:sepia(1) saturate(5) hue-rotate(165deg) brightness(1.15) drop-shadow(0 0 10px #22d3ee)}
#phud .ph.buff-regen .icon{filter:sepia(1) saturate(5) hue-rotate(72deg) brightness(1.1) drop-shadow(0 0 10px #22c55e)}
#phud .ph .btn-label{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:52px;pointer-events:none;text-shadow:0 2px 6px #000}
#phud .button_bean{width:128px;height:84px;border-radius:42px}
#phud .button_circle{width:128px;height:128px;border-radius:50%}
#phud .button_hexagon{width:116px;height:128px;border-radius:16px}
#phud .button_diamond_wide{width:256px;height:128px;border-radius:20px}
#phud .button_square_wide{width:256px;height:128px;border-radius:20px}
#phud .direction_left,#phud .direction_right{width:128px;height:128px;border-radius:20px}
#phud .phud-top{flex-direction:column}
#phud .phud-top-row{display:flex;align-items:center;gap:16px}
#phud .phud-weapons{display:flex;gap:12px;align-items:center;justify-content:center;pointer-events:none}
#phud .mh-weapon{position:relative;width:92px;height:92px;border-radius:18px;flex-shrink:0;
  border:3px solid rgba(255,255,255,0.35);box-shadow:0 4px 14px rgba(0,0,0,0.5);
  pointer-events:auto;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none}
#phud .mh-weapon.reloading{border-color:#f59e0b;box-shadow:0 0 14px rgba(245,158,11,0.85)}
#phud .mh-weapon img{position:absolute;left:50%;top:44%;width:76%;height:76%;object-fit:contain;
  transform:translate(-50%,-50%);image-rendering:pixelated;pointer-events:none}
#phud .mh-weapon .fb{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);font-size:44px;pointer-events:none}
#phud .mh-weapon .ammo{position:absolute;left:0;right:0;bottom:2px;text-align:center;color:#fff;
  font:800 20px system-ui,sans-serif;text-shadow:0 2px 4px #000;pointer-events:none}`;

const state = {
  enabled: false,
  edges: {},
  held: {},
  mechConfigs: [...MECH_CONFIG_ICONS],
  mechConfigIdx: 0,
  meleeMode: false
};

let root = null;
let topEl = null;
let weaponsEl = null;
let barEl = null;
const els = {};
const cfgMap = {};
const codeMap = {};

function make(cls, parent) {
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

function updateMechConfigIcon() {
  const iconEl = els.mechConfig?.querySelector(".icon");
  const iconName = state.mechConfigs[state.mechConfigIdx];
  if (iconEl && iconName) setImageSprite(iconEl, iconName, { w: 76, h: 76 });
}

function cycleMechConfig(dir) {
  if (!state.mechConfigs.length) return;
  state.mechConfigIdx = (state.mechConfigIdx + dir + state.mechConfigs.length) % state.mechConfigs.length;
  updateMechConfigIcon();
}

function setButtonVisual(name, active) {
  const el = els[name];
  const cfg = cfgMap[name];
  if (!el || !cfg) return;
  el.classList.toggle("on", active);
  if (cfg.highlight) {
    setImageSprite(el, active ? cfg.highlight : cfg.shape, SHAPE_SIZES[cfg.shape]);
  }
}

function registerCodes(name, codes) {
  if (!Array.isArray(codes)) return;
  for (const code of codes) {
    if (!codeMap[code]) codeMap[code] = [];
    codeMap[code].push(name);
  }
}

function createButton(name, cfg, parent, onPress) {
  const el = make(`ph ${cfg.shape}`, parent);
  const size = SHAPE_SIZES[cfg.shape];
  setImageSprite(el, cfg.shape, size);

  if (cfg.icon || cfg.iconUrl) {
    const icon = make("icon", el);
    const shapeSize = SHAPE_SIZES[cfg.shape];
    const iconSize = Math.round(Math.min(shapeSize.w, shapeSize.h) * 0.6);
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

  if (cfg.key) {
    const badge = make("key", el);
    badge.textContent = cfg.key;
    // Z um pouco pra direita e C um pouco pra esquerda, centrados no
    // desenho da seta (Ygor 2026-12-26); X fica onde está.
    if (cfg.keyShift) badge.style.transform = `translateX(calc(-50% + ${cfg.keyShift}px))`;
  }

  cfgMap[name] = { ...cfg, onPress };
  registerCodes(name, cfg.codes);

  el.onpointerdown = e => {
    if (e.button !== 0) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    setButtonVisual(name, true);
    state.edges[name] = true;
    if (cfg.hold) state.held[name] = true;
    if (onPress) onPress();
  };
  el.onpointerup = el.onpointercancel = () => {
    setButtonVisual(name, false);
    state.held[name] = false;
  };

  els[name] = el;
}

function onKeyDown(e) {
  if (!state.enabled) return;
  if (e.target?.matches?.("input,textarea,select")) return;
  const names = codeMap[e.code];
  if (!names) return;
  for (const name of names) {
    const cfg = cfgMap[name];
    setButtonVisual(name, true);
    if (!e.repeat) {
      state.edges[name] = true;
      if (cfg?.onPress) cfg.onPress();
    }
    if (cfg?.hold) state.held[name] = true;
  }
}

function onKeyUp(e) {
  if (!state.enabled) return;
  const names = codeMap[e.code];
  if (!names) return;
  for (const name of names) {
    setButtonVisual(name, false);
    state.held[name] = false;
  }
}

function build() {
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);

  root = document.createElement("div");
  root.id = "phud";
  document.body.appendChild(root);

  topEl = make("phud-top", root);
  const topRow = make("phud-top-row", topEl);
  createButton("mechPrev", CFG.topBar.prev, topRow, () => cycleMechConfig(-1));
  createButton("mechConfig", CFG.topBar.center, topRow);
  createButton("mechNext", CFG.topBar.next, topRow, () => cycleMechConfig(1));
  updateMechConfigIcon();
  // Armas da config ativa logo abaixo da barra da config.
  weaponsEl = make("phud-weapons", topEl);

  barEl = make("phud-bar", root);
  let lastGroup = null;
  for (const [name, cfg] of Object.entries(CFG.buttons)) {
    if (lastGroup && cfg.group !== lastGroup) make("phud-sep", barEl);
    createButton(name, cfg, barEl, name === "melee" ? () => {
      state.meleeMode = !state.meleeMode;
      els.melee?.classList.toggle("melee-on", state.meleeMode);
    } : undefined);
    if (name === "melee" && els.melee) {
      els.melee.style.width = "186px";
      els.melee.style.height = "122px";
      els.melee.title = "Modo corpo a corpo (V). No melee: LMB ataque normal, RMB ou F ataque pesado (+dano, mais lento)";
    }
    if (name === "heavy" && els.heavy)
      els.heavy.title = "Ataque pesado, só no modo corpo a corpo (V): botão direito do mouse, ou segurar F já no melee (fora dele F entra/sai do mecha). Mais lento, +dano.";
    lastGroup = cfg.group;
  }

  addEventListener("resize", layout);
  addEventListener("keydown", onKeyDown);
  addEventListener("keyup", onKeyUp);
}

function layout() {
  if (!root) return;
  const W = innerWidth, H = innerHeight;
  const scale = Math.max(0.42, Math.min(0.68, Math.min(W / 1920, H / 1080) * 0.65));
  root.style.setProperty("--phud-scale", scale.toFixed(3));
  if (topEl) topEl.style.top = `${CFG.topOffset}px`;
  if (barEl) barEl.style.bottom = `${CFG.bottomOffset}px`;
}

function setIconScale(el, fraction, cooldownScale = 0.6) {
  const icon = el?.querySelector(".icon");
  if (!icon) return;
  const f = Math.max(0, Math.min(1, fraction));
  icon.style.setProperty("--icon-scale", f > 0 ? cooldownScale.toFixed(2) : "1");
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

export const pcHud = {
  CFG,
  enable() {
    if (!root) build();
    state.enabled = true;
    root.style.display = "block";
    layout();
  },
  disable() {
    state.enabled = false;
    state.edges = {};
    state.held = {};
    if (root) root.style.display = "none";
  },
  layout,
  setCarrying(n) { els.drop?.classList.toggle("carry", n > 0); },
  setInteractReady(ready) {
    els.pickup?.classList.toggle("interact-ready", !!ready);
  },
  setMeleeMode(on) {
    state.meleeMode = !!on;
    els.melee?.classList.toggle("melee-on", state.meleeMode);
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
      if (url) {
        icon.style.backgroundImage = `url("${url}")`;
        icon.style.backgroundSize = "78% 78%";
      } else {
        setImageSprite(icon, CFG.buttons["special" + n].icon, { w: 50, h: 50 });
        icon.style.backgroundSize = "contain";
      }
    });
  },
  setSpecial1Buff(type) {
    const el = els.special1;
    if (!el) return;
    for (const t of ["heat", "cold", "regen"])
      el.classList.toggle(`buff-${t}`, type === t);
  },
  setWeapons(list) { if (weaponsEl) setWeapons(list, weaponsEl); },

  // fraction = 0 → pronto; 1 → cooldown cheio
  setCooldown(name, fraction) {
    const el = els[name];
    if (!el) return;
    const mask = el.querySelector(".cd-mask");
    const f = Math.max(0, Math.min(1, fraction));
    if (mask) mask.style.height = `${f * 100}%`;
    setIconScale(el, f);
    el.classList.toggle("not-ready", f > 0);
  },

  setEnabled(name, enabled) {
    const el = els[name];
    if (!el) return;
    setIconScale(el, enabled ? 0 : 1);
    el.classList.toggle("not-ready", !enabled);
  },

  setActive(name, active) {
    setButtonVisual(name, !!active);
  },

  setKeyLabels(map) {
    if (!map) return;
    for (const [name, label] of Object.entries(map)) {
      const badge = els[name]?.querySelector(".key");
      if (badge) badge.textContent = label;
    }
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

  read() {
    const out = {
      fire: !!state.held.fire,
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
      heavyAttack: !!state.held.heavy,
      reloadWeapon: state.reloadWeapon ?? null,
      mechConfigIndex: state.mechConfigIdx,
      mechConfigIcon: state.mechConfigs[state.mechConfigIdx] || null
    };
    state.edges = {};
    state.reloadWeapon = null;
    return out;
  }
};

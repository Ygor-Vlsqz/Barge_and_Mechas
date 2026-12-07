// ===================== HUD MOBILE =====================
// Spritesheets usadas:
//   sprites/hud/icons-large.png
//   sprites/hud/style-d-large.png
//   sprites/hud/highlights-b-large.png
//
// A máscara de cooldown é um overlay escuro que sobe de baixo para cima.
// Se você tiver uma imagem de máscara própria, troque o background de .cd-mask.

const ASSET_PATHS = {
  icons: "sprites/hud/icons-large.png",
  style: "sprites/hud/style-d-large.png",
  highlight: "sprites/hud/highlights-b-large.png"
};

// --- atlas icons-large.png ---
const ICONS = {
  icon_arrow:          { x: 196, y: 588, w: 96, h: 96 },
  icon_arrow_curved:   { x: 490, y: 490, w: 96, h: 96 },
  icon_arrow_rotate:   { x: 490, y: 392, w: 96, h: 96 },
  icon_burst:          { x: 490, y: 294, w: 96, h: 96 },
  icon_button_a:       { x: 490, y: 196, w: 96, h: 96 },
  icon_button_b:       { x: 490, y:  98, w: 96, h: 96 },
  icon_button_l:       { x: 490, y:   0, w: 96, h: 96 },
  icon_button_r:       { x: 392, y: 588, w: 96, h: 96 },
  icon_button_x:       { x: 392, y: 490, w: 96, h: 96 },
  icon_button_y:       { x: 392, y: 392, w: 96, h: 96 },
  icon_checkmark:      { x: 392, y: 294, w: 96, h: 96 },
  icon_cog:            { x: 392, y: 196, w: 96, h: 96 },
  icon_cross:          { x: 392, y:  98, w: 96, h: 96 },
  icon_crosshair:      { x: 392, y:   0, w: 96, h: 96 },
  icon_fire:           { x: 294, y: 588, w: 96, h: 96 },
  icon_hand:           { x: 294, y: 490, w: 96, h: 96 },
  icon_jump:           { x: 294, y: 392, w: 96, h: 96 },
  icon_key:            { x: 294, y: 294, w: 96, h: 96 },
  icon_lock:           { x: 294, y: 196, w: 96, h: 96 },
  icon_menu:           { x: 294, y:  98, w: 96, h: 96 },
  icon_microphone:     { x: 294, y:   0, w: 96, h: 96 },
  icon_money:          { x: 490, y: 588, w: 96, h: 96 },
  icon_music:          { x: 196, y: 490, w: 96, h: 96 },
  icon_music_disabled: { x: 196, y: 392, w: 96, h: 96 },
  icon_pause:          { x: 196, y: 294, w: 96, h: 96 },
  icon_pedal:          { x: 196, y: 196, w: 96, h: 96 },
  icon_pedal_brake:    { x: 196, y:  98, w: 96, h: 96 },
  icon_play:           { x: 196, y:   0, w: 96, h: 96 },
  icon_save:           { x:  98, y: 588, w: 96, h: 96 },
  icon_search:         { x:  98, y: 490, w: 96, h: 96 },
  icon_shield:         { x:  98, y: 392, w: 96, h: 96 },
  icon_size_larger:    { x:  98, y: 294, w: 96, h: 96 },
  icon_size_smaller:   { x:  98, y: 196, w: 96, h: 96 },
  icon_skull:          { x:  98, y:  98, w: 96, h: 96 },
  icon_sound:          { x:  98, y:   0, w: 96, h: 96 },
  icon_sound_disabled: { x:   0, y: 588, w: 96, h: 96 },
  icon_star:           { x:   0, y: 490, w: 96, h: 96 },
  icon_steering_wheel: { x:   0, y: 392, w: 96, h: 96 },
  icon_sword:          { x:   0, y: 294, w: 96, h: 96 },
  icon_talk:           { x:   0, y: 196, w: 96, h: 96 },
  icon_target:         { x:   0, y:  98, w: 96, h: 96 },
  icon_wrench:         { x:   0, y:   0, w: 96, h: 96 }
};

// --- atlas style-d-large.png ---
const STYLE = {
  button_bean:             { x: 904, y: 1098, w: 128, h:  84 },
  button_circle:           { x: 1228, y: 780, w: 128, h: 128 },
  button_circle_wide:      { x: 258, y: 1290, w: 256, h: 128 },
  button_diamond:          { x: 1162, y: 650, w: 128, h: 128 },
  button_diamond_wide:     { x:   0, y: 1290, w: 256, h: 128 },
  button_hexagon:          { x: 1164, y: 1040, w: 116, h: 128 },
  button_hexagon_wide:     { x: 516, y: 1290, w: 256, h: 128 },
  button_square:           { x: 1162, y: 130, w: 128, h: 128 },
  button_square_wide:      { x: 774, y: 258, w: 256, h: 128 },
  direction_left:          { x: 1098, y: 780, w: 128, h: 128 },
  direction_right:         { x: 1034, y: 1164, w: 128, h: 128 },
  dpad:                    { x: 774, y: 388, w: 256, h: 256 },
  dpad_element_east:       { x: 1032, y: 650, w: 128, h: 128 },
  dpad_element_north:      { x: 1032, y: 520, w: 128, h: 128 },
  dpad_element_south:      { x: 1032, y: 390, w: 128, h: 128 },
  dpad_element_west:       { x: 1032, y: 260, w: 128, h: 128 },
  dpad_separate:           { x: 516, y: 258, w: 256, h: 256 },
  dpad_small:              { x: 774, y: 904, w: 192, h: 192 },
  joystick_circle_nub_a:   { x: 968, y: 904, w: 128, h: 128 },
  joystick_circle_nub_b:   { x: 1162, y: 520, w: 128, h: 128 },
  joystick_circle_nub_c:   { x: 1164, y: 910, w: 128, h: 128 },
  joystick_circle_pad_a:   { x: 516, y:   0, w: 256, h: 256 },
  joystick_circle_pad_b:   { x: 258, y:   0, w: 256, h: 256 },
  joystick_circle_pad_c:   { x:   0, y: 1032, w: 256, h: 256 },
  joystick_circle_pad_d:   { x: 774, y:   0, w: 256, h: 256 },
  joystick_hexagon_nub_a:  { x: 1032, y: 130, w: 128, h: 128 },
  joystick_hexagon_nub_b:  { x: 774, y: 1228, w: 128, h: 128 },
  joystick_hexagon_nub_c:  { x: 1032, y:   0, w: 128, h: 128 },
  joystick_hexagon_pad_a:  { x: 774, y: 646, w: 256, h: 256 },
  joystick_hexagon_pad_b:  { x: 516, y: 1032, w: 256, h: 256 },
  joystick_hexagon_pad_c:  { x: 516, y: 774, w: 256, h: 256 },
  joystick_hexagon_pad_d:  { x: 516, y: 516, w: 256, h: 256 },
  joystick_polygon_nub_a:  { x: 904, y: 1184, w: 128, h: 128 },
  joystick_polygon_nub_b:  { x: 774, y: 1098, w: 128, h: 128 },
  joystick_polygon_nub_c:  { x: 1162, y: 390, w: 128, h: 128 },
  joystick_polygon_pad_a:  { x: 258, y: 1032, w: 256, h: 256 },
  joystick_polygon_pad_b:  { x: 258, y: 774, w: 256, h: 256 },
  joystick_polygon_pad_c:  { x: 258, y: 516, w: 256, h: 256 },
  joystick_polygon_pad_d:  { x: 258, y: 258, w: 256, h: 256 },
  joystick_square_nub_a:   { x: 1162, y:   0, w: 128, h: 128 },
  joystick_square_nub_b:   { x: 1034, y: 1034, w: 128, h: 128 },
  joystick_square_nub_c:   { x: 1162, y: 260, w: 128, h: 128 },
  joystick_square_pad_a:   { x:   0, y: 774, w: 256, h: 256 },
  joystick_square_pad_b:   { x:   0, y: 516, w: 256, h: 256 },
  joystick_square_pad_c:   { x:   0, y: 258, w: 256, h: 256 },
  joystick_square_pad_d:   { x:   0, y:   0, w: 256, h: 256 }
};

// --- atlas highlights-b-large.png ---
const HIGHLIGHT = {
  button_bean_highlight:           { x: 516, y: 844, w: 128, h:  84 },
  button_circle_highlight:         { x: 776, y: 780, w: 128, h: 128 },
  button_circle_wide_highlight:    { x: 258, y: 258, w: 256, h: 128 },
  button_diamond_highlight:        { x: 776, y: 520, w: 128, h: 128 },
  button_diamond_highlight_wide:   { x:   0, y: 774, w: 256, h: 128 },
  button_hexagon_highlight:        { x: 840, y: 260, w: 116, h: 128 },
  button_hexagon_wide_highlight:   { x: 516, y: 130, w: 256, h: 128 },
  button_square_highlight:         { x: 774, y:   0, w: 128, h: 128 },
  button_square_wide_highlight:    { x: 516, y:   0, w: 256, h: 128 },
  direction_left_highlight:        { x: 646, y: 714, w: 128, h: 128 },
  direction_right_highlight:       { x: 646, y: 584, w: 128, h: 128 },
  dpad_element_east_highlight:     { x: 646, y: 454, w: 128, h: 128 },
  dpad_element_north_highlight:    { x: 516, y: 714, w: 128, h: 128 },
  dpad_element_south_highlight:    { x: 776, y: 650, w: 128, h: 128 },
  dpad_element_west_highlight:     { x: 776, y: 390, w: 128, h: 128 },
  dpad_highlight:                  { x:   0, y: 258, w: 256, h: 256 },
  dpad_separate_highlight:         { x: 258, y: 646, w: 256, h: 256 },
  dpad_small_highlight:            { x: 516, y: 260, w: 192, h: 192 },
  joystick_circle_nub_highlight:   { x: 516, y: 454, w: 128, h: 128 },
  joystick_circle_pad_highlight:   { x: 258, y: 388, w: 256, h: 256 },
  joystick_hexagon_nub_highlight:  { x: 516, y: 584, w: 128, h: 128 },
  joystick_hexagon_pad_highlight:  { x: 258, y:   0, w: 256, h: 256 },
  joystick_polygon_nub_highlight:  { x: 710, y: 260, w: 128, h: 128 },
  joystick_polygon_pad_highlight:  { x:   0, y: 516, w: 256, h: 256 },
  joystick_square_nub_highlight:   { x: 774, y: 130, w: 128, h: 128 },
  joystick_square_pad_highlight:   { x:   0, y:   0, w: 256, h: 256 }
};

const CFG = {
  fire:   { right: 200, bottom: 220, r: 90, pad: "joystick_circle_pad_d", nub: "joystick_circle_nub_b", icon: "icon_crosshair" },
  move:   { left: 160,  bottom: 220, r: 90, pad: "joystick_hexagon_pad_b", nub: "joystick_hexagon_nub_b" },
  orbit:  175,
  orbitMove: 175,
  buttons: {
    special1: { ang: -40, shape: "button_bean", highlight: "button_bean_highlight", icon: "icon_burst", hold: true },
    special2: { ang:   0, shape: "button_bean", highlight: "button_bean_highlight", icon: "icon_fire", hold: true },
    special3: { ang:  40, shape: "button_bean", highlight: "button_bean_highlight", icon: "icon_star", hold: true },
    pickup:   { ang: -90, shape: "button_hexagon", highlight: "button_hexagon_highlight", icon: "icon_arrow_curved" },
    drop:     { ang:  90, shape: "button_hexagon", highlight: "button_hexagon_highlight", icon: "icon_arrow_rotate" },
    jump:     { ang:  180, shape: "button_hexagon_wide", highlight: "button_hexagon_wide_highlight", icon: "icon_jump" }
  },
  toggle: { ang: -180, shape: "button_bean", highlight: "button_bean_highlight", icon: "icon_steering_wheel" }
};

const CSS = `
#mhud{position:fixed;inset:0;pointer-events:none;z-index:50;touch-action:none;display:none;--mhud-scale:1}
#mhud .mh{position:absolute;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;
  transform:translate(-50%,-50%) scale(var(--mhud-scale)) rotate(var(--r,0deg));background-repeat:no-repeat;
  display:flex;align-items:center;justify-content:center}
#mhud .mh .icon{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(calc(var(--r,0deg) * -1));pointer-events:none}
#mhud .mh .cd-mask{position:absolute;left:0;right:0;bottom:0;height:0%;pointer-events:none;border-radius:inherit;
  background:linear-gradient(to top, rgba(20,20,30,0.82), rgba(20,20,30,0.55));
}
#mhud .mh.not-ready{filter:saturate(0.35) brightness(0.7)}
#mhud .mh.on{filter:brightness(1.25) drop-shadow(0 0 8px #b447fd)}
#mhud .mh.carry{filter:drop-shadow(0 0 6px #22c55e)}
#mhud .stick{width:256px;height:256px}
#mhud .knob{position:absolute;width:128px;height:128px;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:none;background-repeat:no-repeat}
#mhud .button_bean{width:128px;height:84px;border-radius:42px}
#mhud .button_circle{width:128px;height:128px;border-radius:50%}
#mhud .button_hexagon{width:116px;height:128px;border-radius:16px}
#mhud .button_diamond_wide{width:256px;height:128px;border-radius:20px}`;


const state = {
  move: { x: 0, y: 0 },
  aim: { x: 0, y: 0, on: false },
  edges: {}, held: {}
};

let root = null;
const els = {};

function make(cls, parent = root) {
  const el = document.createElement("div");
  el.className = cls;
  parent.appendChild(el);
  return el;
}

function setImageSprite(el, name, size) {
  el.style.backgroundImage = `url(${SPRITE_DIR}${name}.png)`;
  el.style.backgroundPosition = "center";
  el.style.backgroundSize = "100% 100%";
  el.style.backgroundRepeat = "no-repeat";
  if (size) {
    el.style.width = `${size.w}px`;
    el.style.height = `${size.h}px`;
  }
}

function setIconSprite(el, name) {
  const s = ICONS[name];
  if (!s) return;
  el.style.backgroundImage = `url(${ASSET_PATHS.icons})`;
  el.style.backgroundPosition = `-${s.x}px -${s.y}px`;
  el.style.backgroundSize = "auto";
  el.style.backgroundRepeat = "no-repeat";
  el.style.width = `${s.w}px`;
  el.style.height = `${s.h}px`;
}

function stick(el, cfg, onMove, onEnd) {
  const knob = make("knob", el);
  setImageSprite(knob, cfg.nub, SHAPE_SIZES.stick_nub);
  let id = null;

  const getScale = () =>
    parseFloat(getComputedStyle(el).getPropertyValue("--mhud-scale")) ||
    parseFloat(getComputedStyle(root).getPropertyValue("--mhud-scale")) || 1;

  const update = e => {
    const scale = getScale();
    const b = el.getBoundingClientRect();
    const cx = b.left + b.width / 2;
    const cy = b.top + b.height / 2;
    let dx = (e.clientX - cx) / scale;
    let dy = (e.clientY - cy) / scale;
    const d = Math.hypot(dx, dy);
    const r = cfg.r;
    if (d > r && r > 0) { dx = dx / d * r; dy = dy / d * r; }
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    onMove(dx / r, dy / r);
  };

  el.onpointerdown = e => {
    e.preventDefault();
    id = e.pointerId;
    el.setPointerCapture(id);
    if (cfg.padHighlight) setImageSprite(el, cfg.padHighlight, SHAPE_SIZES.stick_pad);
    if (cfg.nubHighlight) setImageSprite(knob, cfg.nubHighlight, SHAPE_SIZES.stick_nub);
    update(e);
  };
  el.onpointermove = e => { if (e.pointerId === id) update(e); };
  el.onpointerup = el.onpointercancel = e => {
    if (e.pointerId !== id) return;
    id = null;
    knob.style.transform = "";
    setImageSprite(el, cfg.pad, SHAPE_SIZES.stick_pad);
    setImageSprite(knob, cfg.nub, SHAPE_SIZES.stick_nub);
    onEnd();
  };
}

function button(name, cfg) {
  const el = make(`mh ${cfg.shape}`);
  const icon = make("icon", el);
  const size = SHAPE_SIZES[cfg.shape];
  setImageSprite(el, cfg.shape, size);
  setIconSprite(icon, cfg.icon);

  const mask = document.createElement("div");
  mask.className = "cd-mask";
  el.appendChild(mask);

  el.onpointerdown = e => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    el.classList.add("on");
    setImageSprite(el, cfg.highlight, size);
    state.edges[name] = true;
    if (cfg.hold) state.held[name] = true;
  };
  el.onpointerup = el.onpointercancel = () => {
    el.classList.remove("on");
    setImageSprite(el, cfg.shape, size);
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
  stick(els.move, CFG.move,
    (x, y) => { state.move.x = x; state.move.y = y; },
    () => { state.move.x = 0; state.move.y = 0; });

  els.fire = make("mh stick");
  setImageSprite(els.fire, CFG.fire.pad, SHAPE_SIZES.stick_pad);
  const fireIcon = make("icon", els.fire);
  setIconSprite(fireIcon, CFG.fire.icon);
  stick(els.fire, CFG.fire,
    (x, y) => { state.aim.x = x; state.aim.y = y; state.aim.on = true; },
    () => { state.aim.on = false; });

  for (const [name, cfg] of Object.entries(CFG.buttons)) button(name, cfg);
  button("toggle", CFG.toggle);

  addEventListener("resize", layout);
}


function place(el, x, y) {
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
}

function layout() {
  const W = innerWidth, H = innerHeight;
  const scale = Math.max(0.55, Math.min(1.1, Math.min(W, H) / 1080));
  root.style.setProperty("--mhud-scale", scale.toFixed(3));

  const mx = CFG.move.left * scale, my = H - CFG.move.bottom * scale;
  place(els.move, mx, my);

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

  const orbitMove = CFG.orbitMove * scale;
  const tcfg = CFG.toggle;
  const ta = tcfg.ang * Math.PI / 180;
  place(els.toggle, mx + orbitMove * Math.sin(ta), my - orbitMove * Math.cos(ta));
  els.toggle.style.setProperty("--r", `${tcfg.shape.includes("bean") ? tcfg.ang : 0}deg`);
}

export const mobileHud = {
  CFG,
  enable() {
    if (!root) build();
    root.style.display = "block";
    layout();
  },
  disable() { if (root) root.style.display = "none"; },
  layout,
  setCarrying(n) { els.drop?.classList.toggle("carry", n > 0); },

  // fraction = 0 → pronto; 1 → cooldown cheio
  setCooldown(name, fraction) {
    const el = els[name];
    if (!el) return;
    const mask = el.querySelector(".cd-mask");
    if (!mask) return;
    const f = Math.max(0, Math.min(1, fraction));
    mask.style.height = `${f * 100}%`;
    el.classList.toggle("not-ready", f > 0);
  },

  setEnabled(name, enabled) {
    const el = els[name];
    if (!el) return;
    el.classList.toggle("not-ready", !enabled);
  },

  read() {
    const out = {
      moveX: state.move.x, moveY: state.move.y,
      aimX: state.aim.x, aimY: state.aim.y,
      fire: state.aim.on,
      special1: !!state.held.special1,
      special2: !!state.held.special2,
      special3: !!state.held.special3,
      toggle: !!state.edges.toggle,
      pickup: !!state.edges.pickup,
      drop: !!state.edges.drop,
      jump: !!state.edges.jump
    };
    state.edges = {};
    return out;
  }
};

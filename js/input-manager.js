import { pollGamepad } from "./gamepad.js";
import { mobileHud } from "./mobile-hud.js";
import { pcHud } from "./pc-hud.js";
import { EDGES, ISO } from "./config.js";
import { screenDirToWorld } from "./utils.js";

const KEY_TO_HUD = {
  f: "toggle",
  q: "pickup",
  e: "drop",
  "1": "special1",
  "2": "special2",
  "3": "special3",
  " ": "jump",
  z: "mechPrev",
  x: "mechConfig",
  c: "mechNext"
};

export function createInputManager({ state, getView, myP, actorV, onTerminal, onVoteStay, onVoteLeave, onPause }) {
  const keys = {};
  const mouse = { x: 0, y: 0, down: false, t: 0 };
  const edges = {
    toggle: 0, pickup: 0, drop: 0,
    special1: 0, special2: 0, special3: 0,
    jump: 0,
    mechPrev: 0, mechConfig: 0, mechNext: 0
  };

  let mobFire = false;
  let mobSpecial1 = false;
  let mobSpecial2 = false;
  let mobSpecial3 = false;

  pcHud.setKeyLabels({
    fire: "LMB",
    special1: "1",
    special2: "2",
    special3: "3",
    jump: "Espaço",
    pickup: "Q",
    drop: "E",
    toggle: "F",
    mechPrev: "Z",
    mechConfig: "X",
    mechNext: "C"
  });

  window.addEventListener("keydown", event => {
    if (typeof event.key !== "string") return;
    if (event.target?.tagName === "INPUT" || event.target?.tagName === "SELECT" || event.target?.tagName === "TEXTAREA") return;
    const key = event.key.toLowerCase();
    if (!keys[key]) {
      if (key === "f") edges.toggle = 1;
      if (key === "q") edges.pickup = 1;
      if (key === "e") edges.drop = 1;
      if (key === "1") edges.special1 = 1;
      if (key === "2") edges.special2 = 1;
      if (key === "3") edges.special3 = 1;
      if (key === " ") edges.jump = 1;
      if (key === "z") edges.mechPrev = 1;
      if (key === "x") edges.mechConfig = 1;
      if (key === "c") edges.mechNext = 1;
      if (key === "escape") onPause?.();
      if (key === "y") onVoteStay?.();
      if (key === "n") onVoteLeave?.();
      if (state.device === "pc" && KEY_TO_HUD[key]) pcHud.setActive(KEY_TO_HUD[key], true);
    }
    keys[key] = true;
    if (key === " ") event.preventDefault();
  });

  window.addEventListener("keyup", event => {
    if (typeof event.key !== "string") return;
    const key = event.key.toLowerCase();
    keys[key] = false;
    if (state.device === "pc" && KEY_TO_HUD[key]) pcHud.setActive(KEY_TO_HUD[key], false);
  });

  const cv = document.getElementById("game");
  if (cv) {
    cv.addEventListener("mousemove", event => {
      mouse.x = event.clientX;
      mouse.y = event.clientY;
      mouse.t = performance.now();
    });
    cv.addEventListener("mousedown", event => {
      if (event.button === 0) {
        mouse.down = true;
        if (state.device === "pc") pcHud.setActive("fire", true);
      }
      mouse.t = performance.now();
    });
    cv.addEventListener("contextmenu", event => event.preventDefault());
    cv.addEventListener("wheel", event => {
      event.preventDefault();
      // zoom é manipulado externamente para não criar dependência circular
      window.dispatchEvent(new CustomEvent("mbarge_zoom", { detail: event.deltaY < 0 ? 1.1 : 0.9 }));
    }, { passive: false });
  }

  window.addEventListener("mouseup", () => {
    mouse.down = false;
    if (state.device === "pc") pcHud.setActive("fire", false);
  });

  function K() {
    if (state.device === "mobile") {
      return { toggle: "", pickup: "", drop: "", interact: "", stay: "", leave: "" };
    }
    if (state.inputMode === "gamepad") {
      return { toggle: "(A)", pickup: "(Y)", drop: "(X)", interact: "(Y)", stay: "Y", leave: "X" };
    }
    return { toggle: "[F]", pickup: "[Q]", drop: "[E]", interact: "[Q]", stay: "Y", leave: "N" };
  }

  function read() {
    const gamepad = state.inputMode === "gamepad" ? pollGamepad() : null;
    const me = myP?.();
    const activeHud = state.device === "mobile" ? mobileHud : pcHud;

    activeHud.setCarrying(me ? (me.tow?.length || 0) : 0);
    const hud = activeHud.read();

    for (const key of EDGES) if (hud[key]) edges[key] = 1;
    for (const key of ["toggle", "pickup", "drop", "jump", "mechPrev", "mechConfig", "mechNext"]) {
      if (hud[key]) edges[key] = 1;
    }

    mobFire = !!hud.fire;
    mobSpecial1 = !!hud.special1;
    mobSpecial2 = !!hud.special2;
    mobSpecial3 = !!hud.special3;

    if (gamepad) {
      if (gamepad.toggleSuit) edges.toggle = 1;
      if (gamepad.special) edges.special1 = 1;
      if (gamepad.jump) edges.jump = 1;
      mobSpecial2 = mobSpecial2 || !!gamepad.special2;
      mobSpecial3 = mobSpecial3 || !!gamepad.special3;
      if (gamepad.pickup) {
        if (getView?.().phase === "vote") onVoteStay?.();
        else edges.pickup = 1;
      }
      if (gamepad.drop) {
        if (getView?.().phase === "vote") onVoteLeave?.();
        else edges.drop = 1;
      }
      if (gamepad.pause) onPause?.();
      if (gamepad.select) onTerminal?.();
    }

    const sx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0)
      + (hud.moveX || 0) + (gamepad?.moveX || 0);
    const sy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0)
      + (hud.moveY || 0) + (gamepad?.moveY || 0);
    const movement = screenDirToWorld(sx, sy, ISO.W, ISO.H);

    let ax = null, ay = null;
    if (me && state.device === "pc" && performance.now() - mouse.t < 3000) {
      const actor = actorV(me);
      const target = s2w(mouse.x, mouse.y);
      ax = target.x - actor.x;
      ay = target.y - actor.y;
    }
    if (state.device === "mobile" && hud.fire) {
      const aim = screenDirToWorld(hud.aimX, hud.aimY, ISO.W, ISO.H);
      ax = aim.x * 4;
      ay = aim.y * 4;
    }

    if (edges.pickup && me && getView?.()) {
      const actor = actorV(me);
      const view = getView();
      const barge = view.barges[me.base];
      const nearB = barge && Math.abs(actor.x - barge.x) < (barge.w || 6) / 2 + 1.6
        && Math.abs(actor.y - barge.y) < (barge.d || 8) / 2 + 1.6;
      const nearCarcass = view.carcasses.some(c => Math.hypot(c.x - actor.x, c.y - actor.y) < 2);
      if (nearB && me.mode === "pilot" && !nearCarcass && !me.tow?.length) {
        edges.pickup = 0;
        onTerminal?.();
      }
    }

    let targetX = null, targetY = null;
    if (me && ax != null) {
      const actor = actorV(me);
      targetX = actor.x + ax;
      targetY = actor.y + ay;
    }

    return {
      mx: movement.x, my: movement.y, ax, ay, targetX, targetY,
      fire: !!((mouse.down && state.device === "pc") || (state.device === "mobile" && mobFire) || gamepad?.fire),
      toggle: !!edges.toggle, pickup: !!edges.pickup, drop: !!edges.drop, slow: !!keys.control,
      jump: !!edges.jump,
      special1: !!(edges.special1 || mobSpecial1 || keys["1"] || gamepad?.special),
      special2: !!(edges.special2 || mobSpecial2 || keys["2"] || gamepad?.special2),
      special3: !!(edges.special3 || mobSpecial3 || keys["3"] || gamepad?.special3),
      meleeMode: !!hud.meleeMode,
      defend: !!(hud.defend || keys.shift), // PC: segurar Shift defendendo
      mechPrev: !!edges.mechPrev,
      mechConfig: !!edges.mechConfig,
      mechNext: !!edges.mechNext,
      mechConfigIndex: hud.mechConfigIndex ?? 0,
      mechConfigIcon: hud.mechConfigIcon ?? null
    };
  }

  function clear() {
    for (const key of Object.keys(edges)) edges[key] = 0;
    for (const key of EDGES) edges[key] = 0;
  }

  return { read, clear, hints: K };
}

// ========== helpers locais (dependem de ISO/cam, que ficam no game.js) ==========
function s2w(sx, sy) {
  const cv = document.getElementById("game");
  const cam = window.__mbarge_cam || { x: 30, y: 30 };
  const zoom = window.__mbarge_zoom || 0.65;
  const a = (sx - cv.width / 2) / (ISO.W / 2 * zoom) + (cam.x - cam.y);
  const b = (sy - cv.height / 2) / (ISO.H / 2 * zoom) + (cam.x + cam.y);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

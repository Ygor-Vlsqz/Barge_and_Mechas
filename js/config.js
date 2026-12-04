import { pollGamepad } from "./gamepad.js";
import { mobileHud } from "./mobile-hud.js";
import { EDGES } from "./config.js";
import { screenDirToWorld } from "./utils.js";
import { ISO } from "./config.js";

export function createInputManager({ state, getView, myP, actorV, onTerminal, onVoteStay, onVoteLeave, onPause }) {
  const keys = {};
  const mouse = { x: 0, y: 0, down: false, t: 0 };
  const edges = { toggle: 0, pickup: 0, drop: 0, special1: 0, jump: 0 };
  let mobFire = false;
  let mobSpecial2 = false;

  window.addEventListener("keydown", event => {
    if (typeof event.key !== "string") return;
    if (event.target?.tagName === "INPUT" || event.target?.tagName === "SELECT") return;
    const key = event.key.toLowerCase();
    if (!keys[key]) {
      if (key === "f") edges.toggle = 1;
      if (key === "q") edges.pickup = 1;
      if (key === "e") edges.drop = 1;
      if (key === "1") edges.special1 = 1;
      if (key === " ") edges.jump = 1;
      if (key === "escape") onPause?.();
      if (key === "y") onVoteStay?.();
      if (key === "n") onVoteLeave?.();
    }
    keys[key] = true;
    if (key === " ") event.preventDefault();
  });

  window.addEventListener("keyup", event => {
    if (typeof event.key === "string") keys[event.key.toLowerCase()] = false;
  });

  const cv = document.getElementById("game");
  if (cv) {
    cv.addEventListener("mousemove", event => {
      mouse.x = event.clientX;
      mouse.y = event.clientY;
      mouse.t = performance.now();
    });
    cv.addEventListener("mousedown", event => {
      if (event.button === 0) mouse.down = true;
      mouse.t = performance.now();
    });
    cv.addEventListener("contextmenu", event => event.preventDefault());
    cv.addEventListener("wheel", event => {
      event.preventDefault();
      // zoom é manipulado externamente para não criar dependência circular
      window.dispatchEvent(new CustomEvent("mbarge_zoom", { detail: event.deltaY < 0 ? 1.1 : 0.9 }));
    }, { passive: false });
  }

  window.addEventListener("mouseup", () => mouse.down = false);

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
    let hud = null;

    if (state.device === "mobile") {
      mobileHud.setCarrying(me ? (me.tow?.length || 0) : 0);
      hud = mobileHud.read();
      for (const key of EDGES) if (hud[key]) edges[key] = 1;
      mobFire = hud.fire;
      mobSpecial2 = hud.special2;
    }

    if (gamepad) {
      if (gamepad.toggleSuit) edges.toggle = 1;
      if (gamepad.special) edges.special1 = 1;
      if (gamepad.jump) edges.jump = 1;
      mobSpecial2 = !!gamepad.special2;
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
      + (hud?.moveX || 0) + (gamepad?.moveX || 0);
    const sy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0)
      + (hud?.moveY || 0) + (gamepad?.moveY || 0);
    const movement = screenDirToWorld(sx, sy, ISO.W, ISO.H);

    let ax = null, ay = null;
    if (me && state.device === "pc" && performance.now() - mouse.t < 3000) {
      const actor = actorV(me);
      const target = s2w(mouse.x, mouse.y);
      ax = target.x - actor.x;
      ay = target.y - actor.y;
    }
    if (hud?.fire) {
      const aim = screenDirToWorld(hud.aimX, hud.aimY, ISO.W, ISO.H);
      ax = aim.x * 4;
      ay = aim.y * 4;
    }

    if (edges.pickup && me && getView?.()) {
      const actor = actorV(me);
      const view = getView();
      const barge = view.barges[me.base];
      const nearB = barge && Math.abs(actor.x - barge.x) < barge.size / 2 + 1.6
        && Math.abs(actor.y - barge.y) < barge.size / 2 + 1.6;
      const nearCarcass = view.carcasses.some(c => Math.hypot(c.x - actor.x, c.y - actor.y) < 2);
      if (nearB && !nearCarcass && !me.tow?.length) {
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
      fire: !!((mouse.down && state.device === "pc") || mobFire || gamepad?.fire),
      toggle: !!edges.toggle, pickup: !!edges.pickup, drop: !!edges.drop,
      special1: !!edges.special1, jump: !!edges.jump,
      special2: !!(mobSpecial2 || keys["2"] || gamepad?.special2)
    };
  }

  function clear() {
    for (const key of EDGES) edges[key] = 0;
  }

  return { read, clear, hints: K };
}

// ========== helpers locais (dependem de ISO/cam, que ficam no game.js) ==========
function s2w(sx, sy) {
  const cv = document.getElementById("game");
  const cam = window.__mbarge_cam || { x: 30, y: 30 };
  const zoom = window.__mbarge_zoom || 0.45;
  const a = (sx - cv.width / 2) / (ISO.W / 2 * zoom) + (cam.x - cam.y);
  const b = (sy - cv.height / 2) / (ISO.H / 2 * zoom) + (cam.x + cam.y);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

export const EDGES = ["toggle", "pickup", "drop", "special1", "jump"];
export const FISH = "sprites/actors/menemies/fish_";

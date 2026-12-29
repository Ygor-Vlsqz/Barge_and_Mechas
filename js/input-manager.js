import { pollGamepad } from "./gamepad.js";
import { mobileHud } from "./mobile-hud.js";
import { pcHud } from "./pc-hud.js";
import { EDGES, ISO } from "./config.js";
import { normalizeCamRot, screenDirToWorld, screenToWorld } from "./camera.js";
import { BARGE_W, BARGE_D } from "./barge-structure.js";
import { attachPinchZoom } from "./pinch-zoom.js";
import { attachFloatingJoystick } from "./floating-joystick.js";

const KEY_TO_HUD = {
  r: "camLeft",
  t: "camRight",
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
  const mouse = { x: 0, y: 0, down: false, right: false, t: 0 };
  // Ataque pesado melee (PC): botão direito do mouse ou segurar F.
  // F fora do modo corpo a corpo continua sendo entrar/sair do mecha
  // (comportamento atual intacto); dentro do meleeMode, F vira pesado.
  let heavyKey = false;
  let lastMeleeMode = false;
  const edges = {
    toggle: 0, pickup: 0, drop: 0,
    special1: 0, special2: 0, special3: 0,
    jump: 0,
    mechPrev: 0, mechConfig: 0, mechNext: 0
  };

  // Câmera giratória LOCAL: R/T e os botões dos HUDs giram o ângulo deste
  // jogador. O ângulo fica em window.__mbarge_camRot (lido pelo render) e
  // NÃO entra no objeto de input — o host nunca fica sabendo.
  const camRot = () => normalizeCamRot(window.__mbarge_camRot || 0);
  const rotateCam = dir => { window.__mbarge_camRot = normalizeCamRot(camRot() + dir); };

  // Clique na arma da HUD pra recarregar: guarda até o envio/host
  // consumir (clear), senão clique entre envios do cliente se perde.
  let pendingReloadWeapon = null;
  let mobFire = false;
  let mobSpecial1 = false;
  let mobSpecial2 = false;
  let mobSpecial3 = false;

  pcHud.setKeyLabels({
    fire: "LMB",
    heavy: "RMB",
    special1: "1",
    special2: "2",
    special3: "3",
    jump: "Espaço",
    pickup: "Q",
    drop: "E",
    toggle: "F",
    mechPrev: "Z",
    mechConfig: "X",
    mechNext: "C",
    camLeft: "R",
    camRight: "T"
  });

  window.addEventListener("keydown", event => {
    if (typeof event.key !== "string") return;
    if (event.target?.tagName === "INPUT" || event.target?.tagName === "SELECT" || event.target?.tagName === "TEXTAREA") return;
    const key = event.key.toLowerCase();
    if (!keys[key]) {
      if (key === "r") rotateCam(-1);
      if (key === "t") rotateCam(1);
      if (key === "f") {
        if (lastMeleeMode) {
          heavyKey = true;
          if (state.device === "pc") pcHud.setActive("heavy", true);
        }
        else edges.toggle = 1;
      }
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
      if (state.device === "pc" && KEY_TO_HUD[key] && !(key === "f" && lastMeleeMode))
        pcHud.setActive(KEY_TO_HUD[key], true);
    }
    keys[key] = true;
    if (key === " ") event.preventDefault();
  });

  window.addEventListener("keyup", event => {
    if (typeof event.key !== "string") return;
    const key = event.key.toLowerCase();
    keys[key] = false;
    if (key === "f") {
      heavyKey = false;
      if (state.device === "pc" && !mouse.right) pcHud.setActive("heavy", false);
    }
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
      if (event.button === 2) {
        mouse.right = true; // ataque pesado (só vale em meleeMode)
        if (state.device === "pc") pcHud.setActive("heavy", true);
      }
      mouse.t = performance.now();
    });
    cv.addEventListener("contextmenu", event => event.preventDefault());
    cv.addEventListener("wheel", event => {
      event.preventDefault();
      // zoom é manipulado externamente para não criar dependência circular
      window.dispatchEvent(new CustomEvent("mbarge_zoom", { detail: event.deltaY < 0 ? 1.1 : 0.9 }));
    }, { passive: false });
    // Celular: pinça de dois dedos no canvas, mesmo evento e mesmos
    // limites da roda do mouse. Um dedo continua o controle normal.
    attachPinchZoom(cv, factor => {
      window.dispatchEvent(new CustomEvent("mbarge_zoom", { detail: factor }));
    });
    // Celular: toque na metade esquerda, dois terços de baixo, fora dos
    // controles, vira o joystick de andar onde o dedo tocou; soltar
    // devolve o stick pra posição padrão. Segundo dedo no canvas é
    // pinça: o flutuante encerra e o zoom assume (floating-joystick.js).
    attachFloatingJoystick(cv, {
      isEnabled: () => state.device === "mobile",
      onStart: (x, y) => mobileHud.floatMoveStart(x, y),
      onMove: (x, y) => mobileHud.floatMoveTo(x, y),
      onEnd: () => mobileHud.floatMoveEnd()
    });
  }

  window.addEventListener("mouseup", event => {
    if (event.button === 0) {
      mouse.down = false;
      if (state.device === "pc") pcHud.setActive("fire", false);
    }
    if (event.button === 2) {
      mouse.right = false;
      if (state.device === "pc") pcHud.setActive("heavy", false);
    }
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

    // Botões de girar a câmera (mobile acima do joystick; PC na barra):
    // consome aqui, local — não vira campo do input enviado ao host.
    if (hud.camLeft) rotateCam(-1);
    if (hud.camRight) rotateCam(1);

    for (const key of EDGES) if (hud[key]) edges[key] = 1;
    for (const key of ["toggle", "pickup", "drop", "jump", "mechPrev", "mechConfig", "mechNext"]) {
      if (hud[key]) edges[key] = 1;
    }

    if (hud.reloadWeapon != null) pendingReloadWeapon = hud.reloadWeapon;
    lastMeleeMode = !!hud.meleeMode;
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
    const movement = screenDirToWorld(sx, sy, ISO.W, ISO.H, camRot());

    let ax = null, ay = null;
    if (me && state.device === "pc" && performance.now() - mouse.t < 3000) {
      const actor = actorV(me);
      const target = s2w(mouse.x, mouse.y);
      ax = target.x - actor.x;
      ay = target.y - actor.y;
    }
    if (state.device === "mobile" && hud.fire) {
      const aim = screenDirToWorld(hud.aimX, hud.aimY, ISO.W, ISO.H, camRot());
      ax = aim.x * 4;
      ay = aim.y * 4;
    }

    if (edges.pickup && me && getView?.()) {
      const actor = actorV(me);
      const view = getView();
      const barge = view.barges[me.base];
      const nearB = barge && Math.abs(actor.x - barge.x) < (barge.w || BARGE_W) / 2 + 1.6
        && Math.abs(actor.y - barge.y) < (barge.d || BARGE_D) / 2 + 1.6;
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
      // Q virou liga/desliga da coleta automática (Ygor 2026-12-28):
      // o toque vai em pickup; segurar botão/gamepad ainda coleta no
      // alcance maior com a automática desligada.
      pickupHeld: !!(hud.pickupHeld
        || (gamepad?.pickupHold && getView?.().phase !== "vote")),
      jump: !!edges.jump,
      special1: !!(edges.special1 || mobSpecial1 || keys["1"] || gamepad?.special),
      special2: !!(edges.special2 || mobSpecial2 || keys["2"] || gamepad?.special2),
      special3: !!(edges.special3 || mobSpecial3 || keys["3"] || gamepad?.special3),
      meleeMode: !!hud.meleeMode,
      // Pesado: metade de baixo do stick (mobile) ou RMB/F (PC).
      // O mundo só usa em meleeMode com arma melee.
      heavyAttack: !!(hud.heavyAttack
        || (state.device === "pc" && (mouse.right || heavyKey))),
      defend: !!(hud.defend || keys.shift), // PC: segurar Shift defendendo
      reloadWeapon: pendingReloadWeapon,
      mechPrev: !!edges.mechPrev,
      mechConfig: !!edges.mechConfig,
      mechNext: !!edges.mechNext,
      mechConfigIndex: hud.mechConfigIndex ?? 0,
      mechConfigIcon: hud.mechConfigIcon ?? null
    };
  }

  function clear() {
    pendingReloadWeapon = null;
    for (const key of Object.keys(edges)) edges[key] = 0;
    for (const key of EDGES) edges[key] = 0;
  }

  return { read, clear, hints: K };
}

// ========== helpers locais (dependem de ISO/cam, que ficam no game.js) ==========
function s2w(sx, sy) {
  const cv = document.getElementById("game");
  const cam = window.__mbarge_cam || { x: 30, y: 30 };
  return screenToWorld(sx, sy, {
    camX: cam.x, camY: cam.y, zoom: window.__mbarge_zoom || 0.65,
    rot: normalizeCamRot(window.__mbarge_camRot || 0),
    viewW: cv.width, viewH: cv.height, iso: ISO
  });
}

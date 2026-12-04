import { pollGamepad } from "./gamepad.js";
import { mobileHud } from "./mobile-hud.js";

export function createInputManager(state, options) {
  const keys = {};
  const mouse = { x: 0, y: 0, down: false, t: 0 };
  const edges = { toggle: 0, pickup: 0, drop: 0, special1: 0, jump: 0 };
  let mobFire = false, mobSpecial2 = false;

  window.addEventListener("keydown", e => { /* ... */ });
  // ... mouse, gamepad, mobile ...

  return {
    read() {
      // retorna o mesmo objeto que readInput() devolve hoje
    },
    clear() { /* limpa edges */ }
  };
}

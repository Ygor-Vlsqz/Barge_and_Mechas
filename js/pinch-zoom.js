// Zoom de pinça (celular): dois dedos no canvas aproximam/afastam a
// câmera. Um dedo só não faz nada aqui — o controle normal (joysticks e
// botões do HUD, que ficam por cima do canvas) continua intacto, porque
// toque em cima de controle nem chega no canvas.
// O fator vai pelo mesmo caminho da roda do mouse no PC (evento
// "mbarge_zoom" no input-manager), com os mesmos limites no game.js.
export function attachPinchZoom(el, onZoomFactor) {
  const pointers = new Map(); // pointerId -> {x, y}
  let lastDist = null;

  const dist = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  const down = event => {
    if (event.pointerType === "mouse") return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    try { el.setPointerCapture?.(event.pointerId); } catch { /* sem captura, segue */ }
    if (pointers.size >= 2) {
      lastDist = dist();
      event.preventDefault();
    }
  };

  const move = event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size < 2) return;
    event.preventDefault();
    const d = dist();
    if (lastDist > 0 && d > 0) {
      const factor = d / lastDist;
      if (Number.isFinite(factor) && factor !== 1) onZoomFactor(factor);
    }
    lastDist = d;
  };

  const up = event => {
    if (!pointers.delete(event.pointerId)) return;
    // Sobrou pinça (3 dedos -> 2): nova base, sem salto de zoom.
    lastDist = pointers.size >= 2 ? dist() : null;
  };

  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);

  return () => {
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", up);
    el.removeEventListener("pointercancel", up);
    pointers.clear();
    lastDist = null;
  };
}

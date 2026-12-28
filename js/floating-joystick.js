// Joystick de movimento flutuante (celular): toque que começa na metade
// esquerda da tela, nos dois terços de baixo, fora dos controles do HUD
// (que ficam por cima do canvas, então toque em botão nem chega aqui),
// nasce como o joystick de andar naquele ponto. Arrastar move a partir
// dali; soltar encerra e o HUD devolve o stick pra posição padrão.
//
// Convivência com a pinça de zoom (pinch-zoom.js, mesmo canvas): se um
// segundo dedo desce no canvas enquanto o joystick flutuante está ativo,
// a pinça assume — o movimento zera na hora e o dedo que sobrar não
// vira joystick no meio do gesto. Pinça que já começou também não vira
// joystick: só nasce com nenhum outro dedo no canvas. Dedo em controle
// do HUD (tiro, habilidades) não passa por aqui, então andar flutuando
// e atirar com o outro polegar continua valendo.

// Zona do Ygor: metade esquerda, excluindo o terço de cima.
export function isFloatingJoystickZone(x, y, width, height) {
  return x < width / 2 && y > height / 3;
}

// Vetor do arrasto a partir da base, limitado a magnitude 1 — mesmo
// caminho do stick fixo (deslocamento / raio, cortado no raio).
export function joystickVector(baseX, baseY, x, y, radius) {
  if (!(radius > 0)) return { x: 0, y: 0 };
  let dx = (x - baseX) / radius;
  let dy = (y - baseY) / radius;
  const d = Math.hypot(dx, dy);
  if (d > 1) { dx /= d; dy /= d; }
  return { x: dx, y: dy };
}

// Liga no canvas. onStart(x, y) pode recusar (retornar false) — ex.:
// stick fixo já em uso ou HUD desligado. onMove(x, y) recebe a posição
// atual do dedo; quem desenha calcula o vetor com joystickVector.
export function attachFloatingJoystick(el, { onStart, onMove, onEnd, isEnabled, getSize }) {
  const pointers = new Map(); // pointerId -> {x, y} (só dedos no canvas)
  let activeId = null;        // dedo dono do joystick flutuante
  let suppressed = false;     // gesto virou pinça: ninguém vira joystick até soltar tudo

  const down = event => {
    if (event.pointerType === "mouse") return;
    const wasEmpty = pointers.size === 0;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (activeId !== null) {
      // Segundo dedo no canvas: a pinça assume sem salto e o movimento
      // para aqui — nada de andar enquanto dá zoom.
      activeId = null;
      suppressed = true;
      onEnd?.("pinch");
      return;
    }
    if (suppressed || !wasEmpty) { suppressed = true; return; }
    if (isEnabled && !isEnabled()) return;
    const { width, height } = getSize
      ? getSize()
      : { width: globalThis.innerWidth, height: globalThis.innerHeight };
    if (!isFloatingJoystickZone(event.clientX, event.clientY, width, height)) return;
    if (onStart && onStart(event.clientX, event.clientY) === false) return;
    activeId = event.pointerId;
    try { el.setPointerCapture?.(event.pointerId); } catch { /* sem captura, segue */ }
    event.preventDefault();
    onMove?.(event.clientX, event.clientY);
  };

  const move = event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (event.pointerId !== activeId) return;
    event.preventDefault();
    onMove?.(event.clientX, event.clientY);
  };

  const up = event => {
    if (!pointers.delete(event.pointerId)) return;
    if (event.pointerId === activeId) {
      activeId = null;
      onEnd?.("release");
    }
    if (pointers.size === 0) suppressed = false;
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
    if (activeId !== null) { activeId = null; onEnd?.("detach"); }
    pointers.clear();
    suppressed = false;
  };
}

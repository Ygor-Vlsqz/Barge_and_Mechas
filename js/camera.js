// ===================== CÂMERA GIRATÓRIA (LOCAL) =====================
// 4 ângulos de 90° por jogador. A rotação é SÓ de exibição/input local:
// nunca entra no pack de rede nem no input enviado ao host, e o estado do
// mundo (host) não sabe que ela existe — cada jogador vê do seu ângulo.
//
// Modelo: gira o delta de mundo em torno da câmera por múltiplos de 90°
// e projeta com a MESMA projeção isométrica de sempre. Todas as conversões
// (render, mira do mouse, joystick, setas, ordem de desenho, culling)
// passam por estas funções — nada de remendo por ângulo espalhado.
//
// Convenção: rot=1 gira a CENA no sentido horário na tela (um ponto a
// leste do centro, que aparecia no canto inferior direito, passa pro
// inferior esquerdo). Botão ↻ soma 1, botão ↺ subtrai 1.

export const CAM_ROT_STEPS = 4;

export function normalizeCamRot(rot) {
  const k = Math.round(Number(rot) || 0) % CAM_ROT_STEPS;
  return k < 0 ? k + CAM_ROT_STEPS : k;
}

// Gira um delta de mundo (dx, dy) pro espaço da câmera.
// k=0: (dx,dy) | k=1: (-dy,dx) | k=2: (-dx,-dy) | k=3: (dy,-dx)
export function rotateDelta(dx, dy, rot) {
  switch (normalizeCamRot(rot)) {
    case 1: return { x: -dy, y: dx };
    case 2: return { x: -dx, y: -dy };
    case 3: return { x: dy, y: -dx };
    default: return { x: dx, y: dy };
  }
}

// Inverso de rotateDelta: do espaço da câmera de volta pro mundo.
export function unrotateDelta(dx, dy, rot) {
  return rotateDelta(dx, dy, -normalizeCamRot(rot));
}

// Letra de direção dos sprites de tile (mapgen: N=+x, E=+y, S=-x, W=-y).
// Girando a câmera, a face do tile aponta pra outra direção NA TELA, então
// a variante exibida gira junto: N->E->S->W a cada passo de rot.
const DIR_LETTERS = "NESW";
export function rotatedDirLetter(dir, rot) {
  const index = DIR_LETTERS.indexOf(dir);
  if (index < 0) return dir;
  return DIR_LETTERS[(index + normalizeCamRot(rot)) % CAM_ROT_STEPS];
}

// Mundo -> tela. view = { camX, camY, camZ, zoom, rot, viewW, viewH, iso }
export function worldToScreen(x, y, z, view) {
  const { camX, camY, camZ = 0, zoom, rot, viewW, viewH, iso } = view;
  const r = rotateDelta(x - camX, y - camY, rot);
  return {
    x: (r.x - r.y) * iso.W / 2 * zoom + viewW / 2,
    y: (r.x + r.y) * iso.H / 2 * zoom - (z - camZ) * iso.Z * zoom + viewH / 2
  };
}

// Tela -> mundo, no plano z = camZ (inverso exato de worldToScreen).
export function screenToWorld(sx, sy, view) {
  const { camX, camY, zoom, rot, viewW, viewH, iso } = view;
  const a = (sx - viewW / 2) / (iso.W / 2 * zoom); // rx - ry
  const b = (sy - viewH / 2) / (iso.H / 2 * zoom); // rx + ry
  const d = unrotateDelta((a + b) / 2, (b - a) / 2, rot);
  return { x: camX + d.x, y: camY + d.y };
}

// Direção de tela (joystick/teclas/mira analógica) -> direção de mundo.
// Empurrar pra cima é pra cima na tela em qualquer ângulo. A magnitude é
// preservada (teto 1), igual à versão sem rotação de utils.js.
export function screenDirToWorld(sx, sy, isoW, isoH, rot = 0) {
  const magnitude = Math.min(1, Math.hypot(sx, sy));
  if (magnitude < 0.05) return { x: 0, y: 0 };
  const a = sx / (isoW / 2);
  const b = sy / (isoH / 2);
  const rx = (a + b) / 2;
  const ry = (b - a) / 2;
  const length = Math.hypot(rx, ry) || 1;
  return unrotateDelta((rx / length) * magnitude, (ry / length) * magnitude, rot);
}

// Direção de mundo -> direção na tela (seta do pulso, luzes da barcaça,
// ângulo do projétil). Sem normalizar: quem chama decide.
export function worldDirToScreen(dx, dy, rot = 0) {
  const r = rotateDelta(dx, dy, rot);
  return { x: r.x - r.y, y: (r.x + r.y) / 2 };
}

// Profundidade pro painter's algorithm: maior = mais perto da câmera
// (desenha depois). É a soma das coordenadas no espaço girado, com o mesmo
// floor da fórmula antiga — em rot=0 reproduz exatamente o dk/tile.d de
// antes (entidade: floor(x)+floor(y)+1; tile: x+y+1).
export function depthKey(x, y, rot = 0) {
  const r = rotateDelta(x, y, rot);
  return Math.floor(r.x) + Math.floor(r.y) + 1;
}

export function tileDepthKey(x, y, z, rot = 0) {
  return depthKey(x + 0.5, y + 0.5, rot) + (Number(z) || 0) * 0.01;
}

// Facing do mecha a partir do ângulo de mira no mundo. Inventário real do
// repo (2026-12-24): mecha só tem vista nomeada Front/Back (diagonal:
// frente = SE/SW com flip, costas = NE/NW com flip) — não existe vista
// norte/sul/leste/oeste nem lateral de mecha. Girando a direção da mira pro
// espaço da câmera, a mesma regra escolhe a vista certa nos 4 ângulos;
// `view`/`screenDir` nomeiam a vista escolhida.
export function facingForAim(aimAngle, rot = 0) {
  const r = rotateDelta(Math.cos(aimAngle), Math.sin(aimAngle), rot);
  const front = r.x + r.y >= 0;
  const flip = r.x - r.y < 0;
  return {
    front,
    flip,
    view: front ? "front" : "back",
    screenDir: `${front ? "S" : "N"}${flip ? "W" : "E"}`,
    screenX: r.x - r.y,
    screenY: (r.x + r.y) / 2
  };
}

// Facing do piloto: o repo tem 5 vistas numeradas (Human_0..4, Idle/Run/
// Pickup), conferidas visualmente: 0 = costas NE, 1 = perfil E, 2 = frente
// SE, 3 = frente S, 4 = frente SW. Com flip cobrem NW/W; norte reto (N)
// não tem vista própria e usa a de costas (0) do lado correspondente.
// Antes só 0/1/3 eram usadas. Atenção: Human_4_Run7..9 NÃO existem no
// repo (só Run0..6) — quem desenha limita o frame da vista 4.
const PILOT_VIEWS = [
  { screenDir: "NE", dir: 0, flip: false, cx: 0.894, cy: -0.447 },
  { screenDir: "E", dir: 1, flip: false, cx: 1, cy: 0 },
  { screenDir: "SE", dir: 2, flip: false, cx: 0.894, cy: 0.447 },
  { screenDir: "S", dir: 3, flip: false, cx: 0, cy: 1 },
  { screenDir: "SW", dir: 4, flip: false, cx: -0.894, cy: 0.447 },
  { screenDir: "W", dir: 1, flip: true, cx: -1, cy: 0 },
  { screenDir: "NW", dir: 0, flip: true, cx: -0.894, cy: -0.447 },
  { screenDir: "N", dir: 0, flip: null, cx: 0, cy: -1 } // flip pelo lado
];
export function pilotFacing(ang, rot = 0) {
  const r = rotateDelta(Math.cos(ang || 0), Math.sin(ang || 0), rot);
  const screenX = r.x - r.y;
  const screenY = (r.x + r.y) / 2;
  const len = Math.hypot(screenX, screenY) || 1;
  const ux = screenX / len, uy = screenY / len;
  let best = PILOT_VIEWS[3], bestDot = -Infinity;
  for (const view of PILOT_VIEWS) {
    const dot = ux * view.cx + uy * view.cy;
    if (dot > bestDot) { bestDot = dot; best = view; }
  }
  return {
    dir: best.dir,
    flip: best.flip ?? screenX < 0,
    screenDir: best.screenDir,
    screenX, screenY
  };
}

// Janela de tiles visíveis (culling) no espaço girado, com as mesmas
// margens de antes (sprites altos pedem folga embaixo: sumMax +12).
// Devolve também o retângulo em coordenadas de mundo pra varrer o mapa.
export function visibleWindow(view) {
  const { camX, camY, zoom, rot, viewW, viewH, iso } = view;
  const kx = iso.W / 2 * zoom, ky = iso.H / 2 * zoom;
  const rc = rotateDelta(camX, camY, rot);
  const cameraSum = rc.x + rc.y, cameraDiff = rc.x - rc.y;
  const sumMin = Math.floor(cameraSum - viewH / 2 / ky) - 3;
  const sumMax = Math.ceil(cameraSum + viewH / 2 / ky) + 12;
  const diffMin = Math.floor(cameraDiff - viewW / 2 / kx) - 3;
  const diffMax = Math.ceil(cameraDiff + viewW / 2 / kx) + 3;
  // Cantos (rx, ry) da janela -> mundo, pra limitar a varredura x/y.
  let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
  for (const sum of [sumMin, sumMax]) {
    for (const diff of [diffMin, diffMax]) {
      const w = unrotateDelta((sum + diff) / 2, (sum - diff) / 2, rot);
      xMin = Math.min(xMin, w.x); xMax = Math.max(xMax, w.x);
      yMin = Math.min(yMin, w.y); yMax = Math.max(yMax, w.y);
    }
  }
  return {
    sumMin, sumMax, diffMin, diffMax,
    xMin: Math.floor(xMin), xMax: Math.ceil(xMax),
    yMin: Math.floor(yMin), yMax: Math.ceil(yMax),
    isVisible(x, y) {
      const r = rotateDelta(x, y, rot);
      const sum = r.x + r.y, diff = r.x - r.y;
      return sum >= sumMin && sum <= sumMax && diff >= diffMin && diff <= diffMax;
    }
  };
}

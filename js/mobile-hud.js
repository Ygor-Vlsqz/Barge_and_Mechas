// HUD mobile desenhado em canvas próprio, por cima do jogo
const ATLAS = {
  style: { src: "sprites/hud/style-d-large.png", f: {
    padL: [516, 1032, 256, 256],   // joystick_hexagon_pad_b
    padR: [774, 0, 256, 256],      // joystick_circle_pad_d
    nub: [1162, 520, 128, 128],    // joystick_circle_nub_b
    bean: [904, 1098, 128, 84],
    circle_wide: [258, 1290, 256, 128],
    hexagon: [1164, 1040, 116, 128],
  }},
  hl: { src: "sprites/hud/highlights-b-large.png", f: {
    bean: [516, 844, 128, 84],
    circle_wide: [258, 258, 256, 128],
    hexagon: [840, 260, 116, 128],
    nub: [516, 454, 128, 128],
  }},
  icons: { src: "sprites/hud/icons-large.png", f: {
    steering: [0, 392, 96, 96], hand: [294, 490, 96, 96], arrow: [196, 588, 96, 96],
    jump: [294, 392, 96, 96], burst: [490, 294, 96, 96], star: [0, 490, 96, 96],
  }},
};
for (const a of Object.values(ATLAS)) { a.img = new Image(); a.img.src = a.src; }

const cv = document.createElement("canvas");
cv.style.cssText = "position:fixed;inset:0;width:100vw;height:100dvh;z-index:5;touch-action:none";
const ctx = cv.getContext("2d");

const st = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, fire: false, special2: false };
const taps = new Set();
const touches = new Map();
let E = {}, showDrop = false;

function layout() {
  const dpr = devicePixelRatio || 1, W = innerWidth, H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const s = Math.min(W, H) / 400, m = 20 * s, R = 70 * s;
  const jl = { x: m + R, y: H - m - R };
  const jr = { x: W - m - R, y: H - m - R - 50 * s };
  const bw = 90 * s, bh = 45 * s, hx = 52 * s, hy = jr.y + 10 * s;
  E = {
    move: { joy: 1, x: jl.x, y: jl.y, r: R, pad: "padL" },
    toggle: { x: jl.x, y: jl.y - R - 40 * s, w: 76 * s, h: 50 * s, g: "bean", icon: "steering" },
    aim: { joy: 1, x: jr.x, y: jr.y, r: R, pad: "padR" },
    special1: { x: jr.x - R * 0.95, y: jr.y - R * 1.15, w: bw, h: bh, g: "circle_wide", icon: "burst" },
    special2: { x: jr.x + R * 0.55, y: jr.y - R * 1.45, w: bw, h: bh, g: "circle_wide", icon: "star", hold: 1 },
    pickup: { x: jr.x - R - hx * (showDrop ? 2 : 0.9), y: hy, w: hx, h: hx * 1.1, g: "hexagon", icon: "hand" },
    jump: { x: jr.x, y: H - m - 22 * s, w: bw, h: bh, g: "circle_wide", icon: "jump" },
  };
  if (showDrop) E.drop = { x: jr.x - R - hx * 0.9, y: hy, w: hx, h: hx * 1.1, g: "hexagon", icon: "arrow" };
}

const hit = (x, y) => Object.keys(E).find(k => {
  const e = E[k];
  return e.joy ? Math.hypot(x - e.x, y - e.y) < e.r * 1.3
               : Math.abs(x - e.x) < e.w / 2 && Math.abs(y - e.y) < e.h / 2;
});

function joy(k, x, y) {
  const e = E[k], dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy), c = Math.min(d, e.r);
  e.nx = d ? dx / d * c / e.r : 0; e.ny = d ? dy / d * c / e.r : 0;
  if (k === "move") { st.moveX = e.nx; st.moveY = e.ny; }
  else { st.aimX = e.nx; st.aimY = e.ny; st.fire = c / e.r > 0.25; }
}

cv.addEventListener("pointerdown", ev => {
  const k = hit(ev.clientX, ev.clientY); if (!k) return;
  cv.setPointerCapture(ev.pointerId); touches.set(ev.pointerId, k);
  const e = E[k];
  if (e.joy) joy(k, ev.clientX, ev.clientY);
  else { e.down = true; if (e.hold) st.special2 = true; else taps.add(k); }
});
cv.addEventListener("pointermove", ev => {
  const k = touches.get(ev.pointerId);
  if (k && E[k]?.joy) joy(k, ev.clientX, ev.clientY);
});
const up = ev => {
  const k = touches.get(ev.pointerId); touches.delete(ev.pointerId);
  const e = E[k]; if (!e) return;
  if (e.joy) {
    e.nx = e.ny = 0;
    if (k === "move") st.moveX = st.moveY = 0; else st.fire = false;
  } else { e.down = false; if (e.hold) st.special2 = false; }
};
cv.addEventListener("pointerup", up);
cv.addEventListener("pointercancel", up);
addEventListener("resize", () => cv.isConnected && layout());

function spr(atlas, name, x, y, w, h, alpha = 1) {
  const a = ATLAS[atlas], f = a.f[name]; if (!f || !a.img.complete) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(a.img, f[0], f[1], f[2], f[3], x - w / 2, y - h / 2, w, h);
  ctx.globalAlpha = 1;
}

function draw() {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  for (const e of Object.values(E)) {
    if (e.joy) {
      spr("style", e.pad, e.x, e.y, e.r * 2, e.r * 2, 0.75);
      const nx = e.x + (e.nx || 0) * e.r, ny = e.y + (e.ny || 0) * e.r, ns = e.r * 0.9;
      spr("style", "nub", nx, ny, ns, ns);
      if (e.nx || e.ny) spr("hl", "nub", nx, ny, ns, ns);
    } else {
      spr("style", e.g, e.x, e.y, e.w, e.h, 0.85);
      if (e.down) spr("hl", e.g, e.x, e.y, e.w, e.h);
      const is = Math.min(e.w, e.h) * 0.6;
      spr("icons", e.icon, e.x, e.y, is, is);
    }
  }
}

export const mobileHud = {
  enable() { if (!cv.isConnected) { document.body.appendChild(cv); layout(); } },
  setCarrying(n) { const v = n > 0; if (v !== showDrop) { showDrop = v; layout(); } },
  read() {
    const out = { ...st };
    for (const k of taps) out[k] = true;
    taps.clear();
    draw();
    return out;
  },
};

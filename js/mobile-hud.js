// ===================== HUD MOBILE =====================
const CFG = {
  fire: { right: 190, bottom: 140, r: 70 },   // joystick de tiro
  move: { left: 140, bottom: 130, r: 70 },    // joystick de movimento
  orbit: 125,                                  // raio da órbita dos botões
  buttons: {
    special1: { ang: -20,  shape: "bean", icon: "★" },
    special2: { ang: 20,   shape: "bean", icon: "✦", hold: true },
    pickup:   { ang: -90,  shape: "hex",  icon: "✋" },
    drop:     { ang: 90,   shape: "hex",  icon: "➜" },
    jump:     { ang: -140, shape: "hex",  icon: "⏫" }
  },
  toggle: { left: 140, bottom: 270, icon: "⎈" }
};

const CSS = `
#mhud{position:fixed;inset:0;pointer-events:none;z-index:50;touch-action:none;display:none}
#mhud .mh{position:absolute;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;
  transform:translate(-50%,-50%) rotate(var(--r,0deg));border:4px solid #111;background:#ffffff55;
  display:flex;align-items:center;justify-content:center;font:bold 24px sans-serif;color:#fff;
  text-shadow:0 0 3px #000}
#mhud .mh span{transform:rotate(calc(var(--r,0deg) * -1))}
#mhud .stick{border-radius:50%}
#mhud .knob{position:absolute;width:40%;height:40%;left:30%;top:30%;border-radius:50%;
  border:3px solid #111;background:#0005;pointer-events:none}
#mhud .bean{width:88px;height:46px;border-radius:23px}
#mhud .hex{width:58px;height:58px;border-radius:16px}
#mhud .on{background:#fde047aa}
#mhud .carry{background:#22c55eaa}`;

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

function stick(el, r, onMove, onEnd) {
  const knob = make("knob", el);
  let id = null;

  const update = e => {
    const b = el.getBoundingClientRect();
    let dx = e.clientX - (b.left + b.width / 2);
    let dy = e.clientY - (b.top + b.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > r) { dx = dx / d * r; dy = dy / d * r; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    onMove(dx / r, dy / r);
  };

  el.onpointerdown = e => {
    e.preventDefault();
    id = e.pointerId;
    el.setPointerCapture(id);
    update(e);
  };
  el.onpointermove = e => { if (e.pointerId === id) update(e); };
  el.onpointerup = el.onpointercancel = e => {
    if (e.pointerId !== id) return;
    id = null;
    knob.style.transform = "";
    onEnd();
  };
}

function button(name, cfg) {
  const el = make(`mh ${cfg.shape || "hex"}`);
  el.innerHTML = `<span>${cfg.icon}</span>`;
  el.onpointerdown = e => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    el.classList.add("on");
    state.edges[name] = true;
    if (cfg.hold) state.held[name] = true;
  };
  el.onpointerup = el.onpointercancel = () => {
    el.classList.remove("on");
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
  stick(els.move, CFG.move.r,
    (x, y) => { state.move.x = x; state.move.y = y; },
    () => { state.move.x = 0; state.move.y = 0; });

  els.fire = make("mh stick");
  stick(els.fire, CFG.fire.r,
    (x, y) => { state.aim.x = x; state.aim.y = y; state.aim.on = true; },
    () => { state.aim.on = false; });

  for (const [name, cfg] of Object.entries(CFG.buttons)) button(name, cfg);
  button("toggle", { shape: "hex", icon: CFG.toggle.icon });

  addEventListener("resize", layout);
}

function place(el, x, y, size, rot = 0) {
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  if (size) { el.style.width = el.style.height = `${size}px`; }
  el.style.setProperty("--r", `${rot}deg`);
}

function layout() {
  const W = innerWidth, H = innerHeight;

  const mx = CFG.move.left, my = H - CFG.move.bottom;
  place(els.move, mx, my, CFG.move.r * 2);

  const fx = W - CFG.fire.right, fy = H - CFG.fire.bottom;
  place(els.fire, fx, fy, CFG.fire.r * 2);

  for (const [name, cfg] of Object.entries(CFG.buttons)) {
    const a = cfg.ang * Math.PI / 180;
    const x = fx + CFG.orbit * Math.sin(a);
    const y = fy - CFG.orbit * Math.cos(a);
    place(els[name], x, y, null, cfg.shape === "bean" ? cfg.ang : 0);
  }

  place(els.toggle, CFG.toggle.left, H - CFG.toggle.bottom);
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
  read() {
    const out = {
      moveX: state.move.x, moveY: state.move.y,
      aimX: state.aim.x, aimY: state.aim.y,
      fire: state.aim.on,
      special2: !!state.held.special2,
      toggle: !!state.edges.toggle,
      pickup: !!state.edges.pickup,
      drop: !!state.edges.drop,
      special1: !!state.edges.special1,
      jump: !!state.edges.jump
    };
    state.edges = {};
    return out;
  }
};

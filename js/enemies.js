const MAX_MULTIPLIER = 10;

// spd e range em tiles; cd = intervalo entre ataques; w = hitbox
const TYPES = {
  pink:   { hp: 30,  spd: 2.2, dmg: 6,  range: 0.9, cd: 0.6, drop: 1, w: 0.6, ai: swarm,
            bleedThreshold: 10, bleedAmount: 2, bleedColor: "#ddec0c" },
  red:    { hp: 260, spd: 1.4, dmg: 35, range: 6,   cd: 3.0, drop: 5, w: 1.4, ai: tank, aoe: 2,
            bleedThreshold: 25, bleedAmount: 3, bleedColor: "#37e615" },
  blue:   { hp: 80,  spd: 4.8, dmg: 12, range: 1.0, cd: 0.5, drop: 3, w: 0.8, ai: hitRun,
            bleedThreshold: 20, bleedAmount: 2, bleedColor: "#25d4eb" },
  green:  { hp: 160, spd: 2.6, dmg: 18, range: 1.1, cd: 0.9, drop: 5, w: 1.1, ai: passive,
            bleedThreshold: 20, bleedAmount: 2, bleedColor: "#b1bd0f" },
  orange: { hp: 70,  spd: 3.0, dmg: 10, range: 7,   cd: 1.4, drop: 3, w: 0.9, ai: ranged,
            bleedThreshold: 20, bleedAmount: 2, bleedColor: "#0c61c2" },
};

const ELITE = { hp: 1.8, dmg: 1.5, drop: 2 };

export const enemies = [];
let nid = 1;

function makeStats(base, m, elite) {
  const k = elite ? ELITE : { hp: 1, dmg: 1, drop: 1 };
  // Multiplicador só em HP, dano e drop (oculto do jogador).
  return { ...base, hp: base.hp * m * k.hp, dmg: base.dmg * m * k.dmg, drop: base.drop * m * k.drop };
}

export function spawn(type, x, y, elite = false, maxMul = MAX_MULTIPLIER) {
  const base = TYPES[type];
  if (!base) throw new Error(`Tipo de inimigo desconhecido: ${type}`);

  const m = 1 + Math.floor(Math.random() * Math.min(MAX_MULTIPLIER, maxMul));
  const T = makeStats(base, m, elite);

  const e = {
    id: nid++, type, x, y, w: base.w,
    vx: 0, vy: 0, kx: 0, ky: 0,
    elite, _multiplier: m, T,
    hp: T.hp, max: T.hp, maxHp: T.hp,
    dmg: T.dmg, drop: T.drop,
    cd: 0, state: "idle", t: 0, face: -1,
    provoked: null, capturedBy: null,

    // NOVO: sangramento
    bleedThreshold: base.bleedThreshold ?? 25,  // % de HP perdido para sangrar
    bleedAmount:    base.bleedAmount    ?? 1,   // splats por threshold
    bleedColor:     base.bleedColor     ?? "#cc0000"
  };

  enemies.push(e);
  return e;
}

export function spawnPinkGroup(x, y, n = 6, elite = false, maxMul) {
  for (let i = 0; i < n; i++) {
    spawn("pink", x + Math.random() * 2 - 1, y + Math.random() * 2 - 1, elite, maxMul);
  }
}

// attackerId = id do jogador que causou o dano (opcional)
export function hurt(e, amount, attackerId = null) {
  e.hp -= amount;
  if (attackerId) e.provoked = attackerId;

  if (e.type === "blue" && e.state === "attack") {
    e.state = "flee";
    e.t = 2;
  }
}

// ---------- utilitários ----------
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const reach = (e, p) => dist(e, p) - (p.r || 0);

const nearest = (e, list) =>
  list.reduce((best, p) => !best || reach(e, p) < reach(e, best) ? p : best, null);

function moveTo(e, target, speed, away = false) {
  const dx = target.x - e.x, dy = target.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const dir = away ? -1 : 1;
  e.vx = dx / d * speed * dir;
  e.vy = dy / d * speed * dir;
}

function melee(e, p, W) {
  if (reach(e, p) <= e.T.range && e.cd <= 0) {
    W.damagePlayer(p, e.dmg, e);
    e.cd = e.T.cd;
  }
}

function shoot(e, p, W, extra = {}) {
  if (e.cd > 0) return;
  const d = dist(e, p) || 1;

  W.shots.push({
    x: e.x, y: e.y,
    vx: (p.x - e.x) / d * 7,
    vy: (p.y - e.y) / d * 7,
    dmg: e.dmg, life: 1.5, f: "e", byEnemy: e.id,
    ...extra
  });

  e.cd = e.T.cd;
}

// ---------- comportamentos ----------
function swarm(e, W) {
  const p = nearest(e, W.players);
  if (!p) return;

  moveTo(e, p, e.T.spd);

  for (const o of enemies) {
    if (o !== e && o.type === "pink" && dist(e, o) < 0.6) {
      e.vx += (e.x - o.x) * 3;
      e.vy += (e.y - o.y) * 3;
    }
  }

  melee(e, p, W);
}

function tank(e, W) {
  const p = nearest(e, W.players);
  if (!p) return;

  if (reach(e, p) > e.T.range * 0.8) moveTo(e, p, e.T.spd);
  else e.vx = e.vy = 0;

  if (reach(e, p) <= e.T.range) shoot(e, p, W, { aoe: e.T.aoe, slow: true });
}

function hitRun(e, W) {
  const p = nearest(e, W.players);
  if (!p) return;

  if (e.state === "flee") {
    moveTo(e, p, e.T.spd, true);
    if ((e.t -= W.dt) <= 0) e.state = "attack";
    return;
  }

  e.state = "attack";
  moveTo(e, p, e.T.spd);

  if (reach(e, p) <= e.T.range && e.cd <= 0) {
    W.damagePlayer(p, e.dmg, e);
    e.cd = e.T.cd;
    e.state = "flee";
    e.t = 1.5 + Math.random();
  }
}

function passive(e, W) {
  if (e.state === "gone") {
    e.vx *= 1.02;
    e.vy *= 1.02;
    return;
  }

  const foe = e.provoked ? W.targetOf(e.provoked) : null;

  if (foe && e.hp < e.max * 0.3) {
    e.state = "gone";
    moveTo(e, foe, e.T.spd * 1.4, true);
    return;
  }

  if (foe) {
    moveTo(e, foe, e.T.spd);
    melee(e, foe, W);
    return;
  }

  const corpse = nearest(e, W.corpses.filter(c => !c.by));

  if (corpse && dist(e, corpse) < 8) {
    if (dist(e, corpse) < 0.5) {
      e.vx = e.vy = 0;
      corpse.food = (corpse.food ?? 4) - W.dt;
      e.hp = Math.min(e.max, e.hp + 15 * W.dt);
    } else {
      moveTo(e, corpse, e.T.spd * 0.7);
    }
    return;
  }

  if ((e.t -= W.dt) <= 0) {
    const a = Math.random() * Math.PI * 2;
    e.vx = Math.cos(a) * 0.8;
    e.vy = Math.sin(a) * 0.8;
    e.t = 2 + Math.random() * 2;
  }
}

function ranged(e, W) {
  const p = nearest(e, W.players);
  if (!p) return;

  if (e.hp < e.max * 0.35) {
    moveTo(e, p, e.T.spd * 1.5);
    melee(e, p, W);
    return;
  }

  const d = reach(e, p);
  const ideal = e.T.range * 0.8;

  if (d > e.T.range) moveTo(e, p, e.T.spd);
  else if (d < ideal - 1) moveTo(e, p, e.T.spd, true);
  else e.vx = e.vy = 0;

  if (d <= e.T.range) shoot(e, p, W);
}

// ---------- atualização (só no host) ----------
export function update(dt, W) {
  W.dt = dt;

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];

    if (e.hp <= 0) {
      W.onDeath(e);
      enemies.splice(i, 1);
      continue;
    }

    if (W.frozen || e.capturedBy) continue;

    e.cd -= dt;

    // Empurrão (ex.: arremesso do Roamer)
    if (e.kx || e.ky) {
      W.move(e, e.kx * dt, e.ky * dt);
      e.kx *= Math.max(0, 1 - dt * 3);
      e.ky *= Math.max(0, 1 - dt * 3);
      if (Math.hypot(e.kx, e.ky) < 0.3) e.kx = e.ky = 0;
      continue;
    }

    e.T.ai(e, W);
    W.move(e, e.vx * dt, e.vy * dt);

    // CORREÇÃO DE DIREÇÃO:
    // O renderer flipa quando enemy.face > 0. Se o sprite aponta para a direita,
    // precisamos flipar apenas quando o inimigo se move para a esquerda (vx < 0).
    if (Math.abs(e.vx) > 0.05) e.face = e.vx > 0 ? -1 : 1;

    if (e.state === "gone" && W.players.length
      && Math.min(...W.players.map(p => dist(e, p))) > 25) {
      enemies.splice(i, 1);
    }
  }
}

// ===================== POOL DE ONDAS E GERENCIAMENTO =====================

export const FISH_POOL = [
  { type: "pink",   w: 4, from: 1 },
  { type: "blue",   w: 3, from: 2 },
  { type: "orange", w: 3, from: 2 },
  { type: "green",  w: 2, from: 3 },
  { type: "red",    w: 1, from: 4 }
];

export function pickTypeForWave(wave = 1) {
  const pool = FISH_POOL.filter(f => wave >= f.from);
  let roll = Math.random() * pool.reduce((sum, f) => sum + f.w, 0);
  return (pool.find(f => (roll -= f.w) < 0) || pool[0]).type;
}

/**
 * Spawna um inimigo ou bando decentralizado, lidando com tentativas de mapa e posicionamento.
 */
export function spawnWaveEnemy({ wave, at = null, anchor = null, map = null, isBlocked = null, fixPos = null, forcedType = null, sectorAngle = null, minDistance = 0 }) {
  const type = forcedType || pickTypeForWave(wave);
  if (!TYPES[type]) return null;

  const elite = Math.random() < Math.min(0.4, 0.03 + wave * 0.02);
  const maxMul = Math.min(MAX_MULTIPLIER, 1 + Math.floor(wave / 2));

  // Se já tiver posição fixa definida (ex: clique do mouse em modo dev)
  if (at) {
    if (type === "pink") {
      const n = 2 + Math.min(3, wave >> 1);
      spawnPinkGroup(at.x, at.y, n, elite, maxMul);
      if (fixPos) enemies.slice(-n).forEach(e => fixPos(e, e.w));
    } else {
      const e = spawn(type, at.x, at.y, elite, maxMul);
      if (fixPos) fixPos(e, e.w);
    }
    return;
  }

  // Posição procedural ao redor da barcaça (anchor)
  if (!anchor || !map) return;
  const targetZ = map.gz ? map.gz(anchor.x, anchor.y) : 0;

  // Leva ocupa um ângulo/setor por vez (sectorAngle ± ~20°) e nasce a pelo
  // menos minDistance tiles da barcaça (40 nas ondas). Sem clamp: posição
  // fora do mapa ou perto demais é rejeitada, não puxada pra dentro.
  const baseDistance = Math.max(18, minDistance);
  for (let attempt = 0; attempt < 80; attempt++) {
    const angle = sectorAngle == null
      ? Math.random() * Math.PI * 2
      : sectorAngle + (Math.random() * 2 - 1) * 0.35;
    const distance = baseDistance + Math.random() * 8;
    const x = anchor.x + Math.cos(angle) * distance;
    const y = anchor.y + Math.sin(angle) * distance;
    if (x < 1.5 || y < 1.5 || x > map.w - 1.5 || y > map.h - 1.5) continue;
    if (Math.hypot(x - anchor.x, y - anchor.y) < minDistance) continue;

    if (isBlocked && isBlocked(x, y, 1, false, targetZ)) continue;

    if (type === "pink") {
      const n = 2 + Math.min(3, wave >> 1);
      spawnPinkGroup(x, y, n, elite, maxMul);
      if (fixPos) enemies.slice(-n).forEach(e => fixPos(e, e.w));
    } else {
      const e = spawn(type, x, y, elite, maxMul);
      if (fixPos) fixPos(e, e.w);
    }
    return;
  }
}

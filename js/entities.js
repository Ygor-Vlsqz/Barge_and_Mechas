import { normalizeAngle } from "./utils.js";

// ============================================================
// HELPERS DE JOGADOR
// ============================================================

export function actorV(player) {
  return player.mode === "mecha" ? player : player.pilot;
}

export function mechWidth(type, MECHS) {
  const mech = MECHS[type] || MECHS.Watcher;
  const w = mech.size?.w || 1;
  return Math.max(1.6, w * 0.9); // MW = 1.6
}

export function towIds(player) {
  if (Array.isArray(player.tow)) return player.tow;
  return player.tow == null ? [] : [player.tow];
}

export function dropTow(player, G) {
  for (const id of towIds(player)) {
    const carcass = G.carcasses.find(c => c.id === id);
    if (carcass) carcass.by = null;
  }
  player.tow = [];
}

export function getPlayerConfig(player, Wep) {
  if (player.mode === "pilot") return Wep.PILOT_CONFIG;
  const mechConfigs = Wep.MECH_CONFIGS[player.mechType] || Wep.MECH_CONFIGS.Watcher;
  return mechConfigs[player.weaponConfigIndex || 0];
}

// ============================================================
// CRIAÇÃO DO ESTADO DE ENTIDADES
// ============================================================

export function createPlayer(entry, index, bases, MECHS, Wep, COLORS, PMAX) {
  const baseIndex = Math.floor(index / 4) % bases.length;
  const spawn = bases[baseIndex].spawns[index % 4] || bases[baseIndex].spawns[0];
  const mechType = Object.hasOwn(MECHS, entry.mechType) ? entry.mechType : "Watcher";
  const baseStats = MECHS[mechType];

  return {
    id: entry.id,
    name: entry.name,
    color: COLORS[index],
    base: baseIndex,
    mechType,
    mode: "mecha",
    x: spawn.x,
    y: spawn.y,
    z: 0,
    vz: 0,
    ang: -Math.PI / 2,
    aim: 0,
    hp: baseStats.hp,
    maxHp: baseStats.hp,
    wreck: 0,
    respawn: 0,
    pilot: { x: spawn.x, y: spawn.y, hp: PMAX, ang: 0 },
    cd: 0,
    specialCd: 0,
    special2Cd: 0,
    tow: [],
    captured: null,
    dash: 0,
    dashAngle: 0,
    input: {},

    weaponConfigIndex: 0,
    unlockedBlueprints: ["blaster-a", "blaster-b"],
    equippedWeapons: [Wep.createWeaponInstance("blaster-a")],
    furyHive: 0,
    grown: false,
    grownTimer: 0,
    skipperLanding: false,

    storedDrones: [],    // drones guardados no mecha

    special1Recalled: false,

  };
}

export function createEntityState(roster, bases, MECHS, Wep, COLORS, PMAX) {
  return {
    wave: 0,
    phase: "prep",
    timer: 5,
    toSpawn: 0,
    spawnT: 0,
    votes: {},
    loot: { mat: 15, diag: 0, weaponDiag: 0, wildDiag: 0 },
    lvl: {},
    parts: {},
    enemies: [],
    shots: [],
    carcasses: [],
    pickups: [],
    blocks: [],
    mines: [],
    fx: [],
    impacts: [],
    drones: [],
    clones: [],
    players: roster.map((entry, i) => createPlayer(entry, i, bases, MECHS, Wep, COLORS, PMAX)),
    nid: 1,
    _t: []
  };
}

// ============================================================
// ESTATÍSTICAS E UTILITÁRIOS DE COMBATE
// ============================================================

function L(ctx, id) {
  return ctx.G.lvl[id] || 0;
}

export function stats(player, ctx) {
  const mech = ctx.MECHS[player.mechType] || ctx.MECHS.Watcher;
  const fireRateMult = player.furyHive > 0 ? 2.0 : 1.0;
  const speedMult = player.furyHive > 0 ? 1.5 : 1.0;

  let droneBonus = 1.0;
  if (player.mechType === "Teacher" && ctx.G?.drones) {
    const activeDrones = ctx.G.drones.filter(d => d.owner === player.id && d.active).length;
    droneBonus += activeDrones * 0.10;
  }

  return {
    dmg: mech.damage * (1 + 0.15 * L(ctx, "dmg")) * droneBonus,
    rof: mech.rate / (1 + 0.12 * L(ctx, "rof")) / fireRateMult / droneBonus,
    hp: mech.hp + 40 * L(ctx, "hull"),
    spd: mech.speed * (1 + 0.08 * L(ctx, "speed")) * speedMult * droneBonus,
    shots: 1 + L(ctx, "multi")
  };
}


export function nearestEnemy(G, actor, radius) {
  let best = null, bestDistance = radius;
  for (const enemy of G.enemies) {
    if (enemy.capturedBy || enemy.hp <= 0) continue;
    const distance = Math.hypot(enemy.x - actor.x, enemy.y - actor.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = enemy;
    }
  }
  return best;
}

export function damageEnemy(ctx, enemy, amount, color = "#fde047", by = null) {
  if (!enemy || enemy.hp <= 0) return;
  if (enemy.pacified && by) {
    enemy.pacified = false;
    enemy.pacifiedBy = null;
  }
  const damage = ctx.S.dev.oneshot ? enemy.hp : amount;
  ctx.Fish.hurt(enemy, damage, by);
  ctx.fx(enemy.x, enemy.y, Math.round(damage), color);
}

export function damageEnemiesInRadius(ctx, x, y, radius, amount, by = null) {
  for (const enemy of ctx.G.enemies) {
    if (!enemy.capturedBy && Math.hypot(enemy.x - x, enemy.y - y) <= radius) {
      damageEnemy(ctx, enemy, amount, "#fde047", by);
    }
  }
}

export function pushEnemiesFrom(ctx, x, y, radius, force, damage = 0, by = null) {
  for (const enemy of ctx.G.enemies) {
    if (enemy.capturedBy) continue;
    const dx = enemy.x - x, dy = enemy.y - y;
    const distance = Math.hypot(dx, dy) || 0.01;
    if (distance > radius) continue;
    if (damage > 0) damageEnemy(ctx, enemy, damage, "#fde047", by);
    const amount = force * (1 - distance / radius);
    enemy.x += dx / distance * amount;
    enemy.y += dy / distance * amount;
  }
}

export function hurt(ctx, target, amount) {
  if (target.k !== "barge" && ctx.S.dev.god) return;
  ctx.fx(target.x, target.y, Math.round(amount), "#fca5a5");
  if (target.k === "barge") {
    target.ref.hp -= amount;
    if (target.ref.hp <= 0) ctx.gameOver();
    return;
  }
  const player = target.p;
  if (target.k === "mecha") {
    if (player.mode !== "mecha") return;
    player.hp -= amount;
    if (player.hp <= 0) {
      player.hp = 0;
      player.wreck = 12;
      player.mode = "pilot";
      dropTow(player, ctx.G);
      Object.assign(player.pilot, { x: player.x, y: player.y + 1.2 });
      ctx.fixPos(player.pilot, 0.5); // PW
      ctx.say(`💥 Mecha de ${player.name} destruído! Reinicia em 12s`, "#f87171");
    }
  } else {
    if (player.respawn > 0) return;
    player.pilot.hp -= amount;
    if (player.pilot.hp <= 0) {
      player.respawn = 8;
      ctx.say(`☠️ ${player.name} caiu. Renasce na barcaça em 8s`, "#f87171");
    }
  }
}

// ============================================================
// ARMAS
// ============================================================

export function updatePlayerWeapons(player, dt, isShooting, Wep) {
  const config = getPlayerConfig(player, Wep);
  const bonus = config.bonus || {};
  const reloadMultiplier = bonus.reloadSpd || 1.0;

  for (const inst of player.equippedWeapons) {
    const def = Wep.WEAPONS[inst.id];
    if (!def) continue;

    inst.cooldown = Math.max(0, inst.cooldown - dt);

    if (def.reloadType === "magazine") {
      if (inst.reloading) {
        inst.reloadProgress += dt * reloadMultiplier;
        if (inst.reloadProgress >= def.reloadTime) {
          inst.ammo = def.magSize;
          inst.reloading = false;
          inst.reloadProgress = 0;
        }
      }
    } else if (def.reloadType === "bullet") {
      if (inst.ammo < def.magSize) {
        inst.reloadProgress += dt * reloadMultiplier;
        if (inst.reloadProgress >= def.reloadTime) {
          inst.ammo++;
          inst.reloadProgress = 0;
        }
      }
    } else if (def.reloadType === "belt") {
      if (isShooting) {
        inst.idleTimer = 0;
      } else {
        inst.idleTimer += dt;
        if (inst.idleTimer >= 0.3 && inst.ammo < def.magSize) {
          inst.reloadProgress += dt * reloadMultiplier;
          if (inst.reloadProgress >= def.reloadTime) {
            inst.ammo++;
            inst.reloadProgress = 0;
          }
        }
      }
    }
  }
}

export function fireEquippedWeapon(ctx, player, inst, aimAngle) {
  const def = ctx.Wep.WEAPONS[inst.id];
  const config = getPlayerConfig(player, ctx.Wep);
  const bonus = config.bonus || {};

  if (def.reloadType === "magazine" && inst.reloading) {
    ctx.fx(player.x, player.y, "TRAVADO", "#ef4444");
    inst.reloadProgress = 0;
    return;
  }

  if (inst.ammo <= 0) {
    if (def.reloadType === "magazine") {
      inst.reloading = true;
      inst.reloadProgress = 0;
    }
    return;
  }

  if (inst.cooldown > 0) return;

  const fireRateMult = bonus.fireRate || 1.0;
  inst.cooldown = def.fireRate / fireRateMult;
  inst.ammo--;

  const dmgMult = (bonus.dmg || 1.0) * (1 + 0.15 * L(ctx, "dmg"));
  const dmg = Math.round(def.dmg * dmgMult);
  const z0 = (ctx.MAP.gz ? ctx.MAP.gz(player.x, player.y) : 0) + (player.z || 0) + 0.5;
  const bulletSprite = def.bulletSprite || "sprites/effects/laserBlue02.png";

  const pushShot = shot => ctx.G.shots.push(shot);

  if (def.type === "spread") {
    const half = (def.count - 1) / 2;
    for (let i = 0; i < def.count; i++) {
      const offset = half === 0 ? 0 : (i - half) * (def.spreadAngle / half);
      const angle = aimAngle + offset;
      pushShot({
        x: player.x, y: player.y, z0,
        vx: Math.cos(angle) * def.spd,
        vy: Math.sin(angle) * def.spd,
        dmg, life: def.range, f: "p", by: player.id,
        sprite: bulletSprite
      });
    }
  } else if (def.type === "grenade") {
    const aoeBonus = bonus.aoeRadius || 1.0;
    pushShot({
      x: player.x, y: player.y, z0,
      vx: Math.cos(aimAngle) * def.spd,
      vy: Math.sin(aimAngle) * def.spd,
      dmg, life: def.range, aoe: def.aoe * aoeBonus, f: "bomb", by: player.id,
      sprite: bulletSprite
    });
  } else {
    pushShot({
      x: player.x, y: player.y, z0,
      vx: Math.cos(aimAngle) * def.spd,
      vy: Math.sin(aimAngle) * def.spd,
      dmg, life: def.range, pierce: def.pierce || 0, f: "p", by: player.id,
      sprite: bulletSprite
    });
  }

  if (inst.ammo <= 0 && def.reloadType === "magazine") {
    inst.reloading = true;
    inst.reloadProgress = 0;
  }
}

// ============================================================
// ESPECIAIS
// ============================================================

export function getTargetPoint(player, input) {
  if (input.targetX != null && input.targetY != null) return { x: input.targetX, y: input.targetY };
  return { x: player.x + Math.cos(player.aim) * 5, y: player.y + Math.sin(player.aim) * 5 };
}

export function jugglerAttract(ctx, player, input) {
  const target = getTargetPoint(player, input);
  for (const enemy of ctx.G.enemies) {
    if (enemy.capturedBy) continue;
    const dx = target.x - enemy.x, dy = target.y - enemy.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance < 9) {
      enemy.x += dx / distance * 0.35;
      enemy.y += dy / distance * 0.35;
    }
  }
}

export function jugglerRepel(ctx, player, input, dt) {
  const target = getTargetPoint(player, input);
  for (const enemy of ctx.G.enemies) {
    if (enemy.capturedBy) continue;
    const dx = enemy.x - target.x, dy = enemy.y - target.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance < 9) {
      enemy.x += dx / distance * 5 * dt;
      enemy.y += dy / distance * 5 * dt;
    }
  }
}

export function respawnPilot(player, G) {
  const barge = G.barges[player.base];
  Object.assign(player.pilot, { x: barge.x, y: barge.y + barge.size / 2 + 0.6, hp: ctx.PMAX });
  ctx.fixPos(player.pilot, 0.5); // PW
  player.mode = "pilot";
  player.respawn = 0;
}

export function useSpecial1(ctx, player, input) {
  const type = player.mechType;
  const st = stats(player, ctx);
  const groundZ = ctx.MAP.gz ? ctx.MAP.gz(player.x, player.y) : 0;

  switch (type) {
    case "Teacher": {
      let consumedValue = 0;
      const ids = towIds(player);
      const toConsume = [];
      for (const id of ids) {
        const carcass = ctx.G.carcasses.find(c => c.id === id);
        if (!carcass) continue;
        consumedValue += carcass.mat || 10;
        toConsume.push(id);
        if (consumedValue >= 50) break;
      }

      if (consumedValue < 50) {
        ctx.fx(player.x, player.y, "FALTA CARCAÇAS", "#f87171");
        return;
      }

      ctx.G.carcasses = ctx.G.carcasses.filter(c => !toConsume.includes(c.id));
      player.tow = ids.filter(id => !toConsume.includes(id));

      // Reactiva drones escondidos primeiro
      let spawned = 0;
      player.storedDrones = player.storedDrones || [];
      for (const stored of player.storedDrones) {
        const angle = Math.random() * Math.PI * 2;
        ctx.G.drones.push({
          ...stored,
          x: player.x + Math.cos(angle) * 1.5,
          y: player.y + Math.sin(angle) * 1.5,
          angle,
          radius: 1.8 + spawned * 0.6,
          speed: 2 + spawned * 0.5,
          active: true,
          stored: false
        });
        spawned++;
      }
      player.storedDrones = [];

      // Spawna novos drones até o máximo de 2
      const maxDrones = 6;
      for (let i = spawned; i < maxDrones; i++) {
        const angle = Math.random() * Math.PI * 2;
        ctx.G.drones.push({
          id: ctx.G.nid++,
          owner: player.id,
          x: player.x + Math.cos(angle) * 1.5,
          y: player.y + Math.sin(angle) * 1.5,
          angle,
          radius: 1.8 + i * 0.6,
          speed: 2 + i * 0.5,
          hp: 80,
          maxHp: 80,
          life: 20,
          dmg: st.dmg * 0.35,
          color: player.color,
          sprite: "sprites/actors/enemies/fish_green.png",
          fury: false,
          active: true,
          stored: false
        });
      }

      player.specialCd = 3;
      ctx.fx(player.x, player.y, "PROLE", "#c084fc");
      return;
    }

    case "Stinger": {
      const fleeAngle = player.aim + Math.PI;
      ctx.G.clones.push({
        id: ctx.G.nid++,
        owner: player.id,
        x: player.x,
        y: player.y,
        hp: st.hp * 0.4,
        maxHp: st.hp * 0.4,
        ang: fleeAngle,
        life: 10,
        type: "bait",
        color: player.color
      });
      player.specialCd = 8;
      ctx.fx(player.x, player.y, "ISCA VIVA", "#fbbf24");
      return;
    }
    case "Islander": {
      let pacified = 0;
      for (const enemy of ctx.G.enemies) {
        if (enemy.capturedBy || enemy.hp <= 0) continue;
        if (Math.hypot(enemy.x - player.x, enemy.y - player.y) <= 5) {
          enemy.pacified = true;
          enemy.pacifiedBy = player.id;
          pacified++;
          if (pacified >= 5) break;
        }
      }
      player.specialCd = 12;
      ctx.fx(player.x, player.y, `PACIFICOU ${pacified}`, "#6ee7b7");
      return;
    }
    case "Juggler": {
      const target = getTargetPoint(player, input);
      const bx = Math.floor(target.x) + 0.5, by = Math.floor(target.y) + 0.5;
      if (ctx.MAP.isSolid(bx | 0, by | 0)) return;
      ctx.G.blocks.push({ id: ctx.G.nid++, x: bx, y: by, hp: 3, life: 20 });
      player.specialCd = 5;
      ctx.fx(bx, by, "BLOCO", "#a3e635");
      return;
    }
    case "Roamer": {
      player.dash = 0.45;
      player.dashAngle = player.aim;
      player.specialCd = 5;
      pushEnemiesFrom(ctx, player.x + Math.cos(player.aim) * 2, player.y + Math.sin(player.aim) * 2,
        3.5, 2.2, st.dmg * 1.5, player.id);
      ctx.fx(player.x, player.y, "RASANTE", "#38bdf8");
      return;
    }
    case "Skipper": {
      if (player.z <= 0) {
        player.vz = 8;
        player.skipperLanding = true;
        player.specialCd = 4;
      }
      return;
    }
    case "Watcher": {
      const direction = player.aim;
      ctx.G.shots.push({
        x: player.x, y: player.y, z0: groundZ + 0.5,
        vx: Math.cos(direction) * 9, vy: Math.sin(direction) * 9,
        f: "bomb", dmg: st.dmg * 1.2, life: 1.2, by: player.id
      });
      player.specialCd = 7;
      return;
    }
  }
}

export function useSpecial2(ctx, player, input) {
  const type = player.mechType;
  const st = stats(player, ctx);
  const groundZ = ctx.MAP.gz ? ctx.MAP.gz(player.x, player.y) : 0;

  switch (type) {
    case "Teacher": {
      player.furyHive = 5;
      player.special2Cd = 10;
      ctx.fx(player.x, player.y, "FÚRIA DA COLMEIA", "#c084fc");

      // Promove 1 drone aleatório para versão fury
      const myDrones = ctx.G.drones.filter(d => d.owner === player.id && d.active && !d.fury);
      if (myDrones.length > 0) {
        const chosen = myDrones[Math.floor(Math.random() * myDrones.length)];
        chosen.fury = true;
        chosen.sprite = "sprites/actors/enemies/fish_grey_outline.png";
        chosen.maxHp = Math.round(chosen.maxHp * 1.5);
        chosen.hp = chosen.maxHp;
        chosen.dmg *= 1.5;
        chosen.speed *= 1.3;
        chosen.radius = Math.max(2.2, chosen.radius);
        ctx.fx(chosen.x, chosen.y, "DRONE FURY", "#fbbf24");
      }
      return;
    }

    case "Stinger": {
      for (let i = 0; i < 3; i++) {
        const angle = player.aim + (i - 1) * 0.8;
        ctx.G.clones.push({
          id: ctx.G.nid++,
          owner: player.id,
          x: player.x + Math.cos(angle) * 1.2,
          y: player.y + Math.sin(angle) * 1.2,
          hp: st.hp * 0.25,
          maxHp: st.hp * 0.25,
          ang: angle,
          life: 8,
          type: "swarm",
          color: player.color,
          dmg: st.dmg * 0.5
        });
      }
      player.special2Cd = 12;
      ctx.fx(player.x, player.y, "ENXAME", "#fbbf24");
      return;
    }
    case "Islander": {
      player.grown = true;
      player.grownTimer = 10;
      const grownStats = ctx.MECHS.Islander?.grown || { hp: 8000 };
      player.maxHp = Math.max(player.maxHp, grownStats.hp);
      player.hp = Math.min(player.hp + grownStats.hp * 0.5, player.maxHp);
      player.special2Cd = 16;
      ctx.fx(player.x, player.y, "CRESCIMENTO", "#6ee7b7");
      return;
    }
    case "Juggler": {
      player.special2Cd = 0.25;
      jugglerAttract(ctx, player, input);
      return;
    }
    case "Roamer": {
      if (player.captured) {
        const enemy = ctx.G.enemies.find(item => item.id === player.captured);
        if (enemy) {
          enemy.capturedBy = null;
          enemy.x = player.x + Math.cos(player.aim) * 1.2;
          enemy.y = player.y + Math.sin(player.aim) * 1.2;
          enemy.kx = Math.cos(player.aim) * 12;
          enemy.ky = Math.sin(player.aim) * 12;
          damageEnemy(ctx, enemy, st.dmg * 2, "#7dd3fc", player.id);
        }
        player.captured = null;
        player.special2Cd = 4;
        return;
      }
      const enemy = nearestEnemy(ctx.G, player, 2.2);
      if (enemy) {
        player.captured = enemy.id;
        enemy.capturedBy = player.id;
        enemy.vx = 0;
        enemy.vy = 0;
        player.special2Cd = 1;
        ctx.fx(enemy.x, enemy.y, "CAPTURADO", "#7dd3fc");
      }
      return;
    }
    case "Skipper": {
      ctx.G.shots.push({
        x: player.x + Math.cos(player.aim) * 0.8, y: player.y + Math.sin(player.aim) * 0.8,
        z0: groundZ + (player.z || 0) + 0.5,
        vx: Math.cos(player.aim) * 24, vy: Math.sin(player.aim) * 24,
        f: "p", dmg: st.dmg * 5, life: 1.2, ignoreTerrain: true, pierce: 3, by: player.id
      });
      player.special2Cd = 8;
      return;
    }
    case "Watcher": {
      damageEnemiesInRadius(ctx, player.x, player.y, 3.2, st.dmg * 1.5, player.id);
      player.hp = Math.min(player.maxHp, player.hp + 55);
      player.special2Cd = 10;
      ctx.fx(player.x, player.y, "CALOR + REPARO", "#fb923c");
      return;
    }
  }
}

// ============================================================
// UPDATE DO JOGADOR
// ============================================================

export function updatePlayer(ctx, player, dt) {
  const input = player.input || {};
  const mechType = Object.hasOwn(ctx.MECHS, player.mechType) ? player.mechType : "Watcher";
  const baseStats = ctx.MECHS[mechType] || ctx.MECHS.Watcher;
  const st = stats(player, ctx);

  if (player.furyHive > 0) player.furyHive -= dt;
  if (player.grownTimer > 0) {
    player.grownTimer -= dt;
    if (player.grownTimer <= 0) {
      player.grown = false;
      player.maxHp = baseStats.hp;
      player.hp = Math.min(player.hp, player.maxHp);
    }
  }

  player.maxHp = st.hp;

  if (player.wreck > 0 && (player.wreck -= dt) <= 0) {
    player.wreck = 0;
    player.hp = Math.round(player.maxHp * 0.4);
    ctx.say(`🔧 Mecha de ${player.name} reiniciado`);
  }
  if (player.respawn > 0) {
    if ((player.respawn -= dt) <= 0) respawnPilot(player, ctx.G);
    for (const key of ctx.EDGES) input[key] = 0;
    return;
  }

  if (input.toggle) {
    if (player.mode === "mecha") {
      player.mode = "pilot";
      Object.assign(player.pilot, { x: player.x, y: player.y + 1.2 });
      ctx.fixPos(player.pilot, 0.5);
      dropTow(player, ctx.G);
    } else if (player.wreck <= 0 && Math.hypot(player.pilot.x - player.x, player.pilot.y - player.y) < 2.2) {
      player.mode = "mecha";
    }
  }

  const inMecha = player.mode === "mecha";
  const activeActor = inMecha ? player : player.pilot;
  const actorWidth = inMecha ? mechWidth(mechType, ctx.MECHS) : 0.5; // PW
  const ignoreHeight = inMecha && (mechType === "Juggler" || mechType === "Teacher");

  if (inMecha && input.special1) {
  if (player.specialCd <= 0) {
    useSpecial1(ctx, player, input);
  } else if (player.mechType === "Teacher") {
    // Segurar especial 1 com cooldown ativo = recall
    player.special1Recalled = true;
  }
} else {
  player.special1Recalled = false;
}

  if (inMecha && input.special2 && player.special2Cd <= 0) useSpecial2(ctx, player, input);
  if (inMecha && input.special2 && mechType === "Juggler") jugglerRepel(ctx, player, input, dt);
  player.specialCd = Math.max(0, player.specialCd - dt);
  player.special2Cd = Math.max(0, player.special2Cd - dt);

  if (inMecha && input.jump && player.z <= 0 && player.dash <= 0) {
    player.vz = 6 + L(ctx, "jump") * 0.8;
  }
  if (inMecha && mechType === "Teacher" && input.jump && player.z <= 0) {
    player.vz = Math.max(player.vz, 5);
  }
  if (player.dash > 0) {
    player.dash -= dt;
    ctx.move(player, Math.cos(player.dashAngle) * 12 * dt, Math.sin(player.dashAngle) * 12 * dt, 1.6, true);
  }
  if (player.z > 0 || player.vz) {
    player.vz -= 18 * dt;
    player.z += player.vz * dt;
    if (player.z <= 0) {
      if (ctx.blocked(player.x, player.y, 1.6, false, null)) {
        player.z = 0.05;
        player.vz = 3;
      } else {
        player.z = 0;
        player.vz = 0;
        if (player.skipperLanding) {
          damageEnemiesInRadius(ctx, player.x, player.y, 2.8, st.dmg * 2.5, player.id);
          player.skipperLanding = false;
          ctx.fx(player.x, player.y, "IMPACTO", "#67e8f9");
        }
      }
    }
  }

  const isFlying = inMecha && (mechType === "Roamer" || mechType === "Stinger" || player.z > 0.15);
  const moving = Math.hypot(input.mx || 0, input.my || 0) > 0.05;
  let speed = (inMecha ? st.spd : 3.2) * (towIds(player).length ? 0.75 : 1);
  if (inMecha && mechType === "Roamer" && moving) {
    const desired = Math.atan2(input.my, input.mx);
    const turn = Math.abs(Math.atan2(Math.sin(desired - player.ang), Math.cos(desired - player.ang)));
    speed *= Math.max(0.35, 1 - turn / Math.PI * 0.65);
  }
  if (moving && player.dash <= 0) {
    ctx.move(activeActor, input.mx * speed * dt, input.my * speed * dt, actorWidth, isFlying, ignoreHeight);
    activeActor.ang = Math.atan2(input.my, input.mx);
    if (inMecha) player.ang = activeActor.ang;
  }

  if (mechType === "Roamer" && player.captured) {
    const captured = ctx.G.enemies.find(enemy => enemy.id === player.captured);
    if (captured) {
      captured.x = player.x + Math.cos(player.aim) * 1.5;
      captured.y = player.y + Math.sin(player.aim) * 1.5;
    } else player.captured = null;
  }

  const auto = nearestEnemy(ctx.G, activeActor, 10);
  player.aim = input.ax != null && (input.ax || input.ay)
    ? Math.atan2(input.ay, input.ax)
    : auto ? Math.atan2(auto.y - activeActor.y, auto.x - activeActor.x) : (activeActor.ang || 0);

  if (inMecha && L(ctx, "regen") && player.hp > 0) {
    player.hp = Math.min(player.maxHp, player.hp + 1.5 * L(ctx, "regen") * dt);
  }

  const carcassCount = towIds(player).length;
  const jugglerRateFactor = mechType === "Juggler" ? Math.max(0.2, 1 - carcassCount * 0.04) : 1;

  if (player.equippedWeapons && player.equippedWeapons.length > 0) {
    updatePlayerWeapons(player, dt, !!input.fire, ctx.Wep);

    if (input.fire && jugglerRateFactor > 0) {
      for (const inst of player.equippedWeapons) {
        if (inst.active) {
          fireEquippedWeapon(ctx, player, inst, player.aim);
        }
      }
    }
  } else {
    player.cd -= dt;
    if (input.fire && player.cd <= 0) {
      const angle = player.aim;
      ctx.G.shots.push({
        x: activeActor.x + Math.cos(angle) * 0.8,
        y: activeActor.y + Math.sin(angle) * 0.8,
        z0: (ctx.MAP.gz ? ctx.MAP.gz(activeActor.x, activeActor.y) : (player.layer ?? 0)) + (inMecha ? (player.z || 0) + 0.5 : 0.2),
        vx: Math.cos(angle) * 16,
        vy: Math.sin(angle) * 16,
        dmg: inMecha ? st.dmg : 6,
        f: "p",
        life: 0.9,
        ignoreTerrain: mechType === "Skipper" && inMecha,
        by: player.id
      });
      player.cd = inMecha ? st.rof / jugglerRateFactor : 0.35;
    }
  }

  if (input.pickup && inMecha) {
    const limit = mechType === "Juggler" ? 20 : 10;
    const ids = towIds(player);
    if (ids.length < limit) {
      const carcass = ctx.G.carcasses.find(item =>
        !item.by && Math.hypot(item.x - activeActor.x, item.y - activeActor.y) < 2.5);
      if (carcass) {
        carcass.by = player.id;
        ids.push(carcass.id);
        player.tow = ids;
      }
    }
  }
  if (input.drop) dropTow(player, ctx.G);

  const ids = towIds(player).filter(id => ctx.G.carcasses.some(item => item.id === id));
  ids.forEach((id, index) => {
    const carcass = ctx.G.carcasses.find(item => item.id === id);
    const angle = activeActor.ang || player.aim;
    const distance = 1.3 + index * 0.45;
    const targetX = activeActor.x - Math.cos(angle) * distance;
    const targetY = activeActor.y - Math.sin(angle) * distance;
    const blend = Math.min(1, 10 * dt);
    carcass.x += (targetX - carcass.x) * blend;
    carcass.y += (targetY - carcass.y) * blend;
  });
  player.tow = ids;

  if (!inMecha) {
    const barge = ctx.nearBarge(activeActor, 1.2);
    if (barge) barge.hp = Math.min(barge.maxHp, barge.hp + 12 * dt);
  }
  for (const key of ctx.EDGES) input[key] = 0;
}

// ============================================================
// DRONES E CLONES
// ============================================================

export function updateDrones(ctx, dt) {
  if (!ctx.G.drones) return;

  for (let i = ctx.G.drones.length - 1; i >= 0; i--) {
    const drone = ctx.G.drones[i];
    const owner = ctx.G.players.find(p => p.id === drone.owner);

    if (!owner || owner.mode !== "mecha") {
      ctx.G.drones.splice(i, 1);
      continue;
    }

    // Destruído
    if (drone.hp <= 0) {
      ctx.G.drones.splice(i, 1);
      ctx.fx(drone.x, drone.y, "DRONE DESTRUÍDO", "#ef4444");
      continue;
    }

    // Recall manual ao segurar especial 1
    if (owner.special1Recalled) {
      owner.storedDrones = owner.storedDrones || [];
      owner.storedDrones.push({
        id: drone.id,
        owner: drone.owner,
        hp: drone.hp,
        maxHp: drone.maxHp,
        dmg: drone.dmg,
        color: drone.color,
        sprite: drone.fury ? "sprites/actors/enemies/fish_green.png" : drone.sprite,
        fury: false
      });
      ctx.G.drones.splice(i, 1);
      continue;
    }

    // Tempo acabou: volta pro mecha e cura
    drone.life -= dt;
    if (drone.life <= 0) {
      owner.storedDrones = owner.storedDrones || [];
      owner.storedDrones.push({
        id: drone.id,
        owner: drone.owner,
        hp: Math.min(drone.maxHp, drone.hp + 30),
        maxHp: drone.maxHp,
        dmg: drone.dmg,
        color: drone.color,
        sprite: "sprites/actors/enemies/fish_green.png",
        fury: false
      });
      ctx.G.drones.splice(i, 1);
      continue;
    }

    // Bônus da Fúria da Colmeia nos drones
    const furyMult = owner.furyHive > 0 ? 2.0 : 1.0;

    drone.angle += drone.speed * furyMult * dt;
    drone.x = owner.x + Math.cos(drone.angle) * drone.radius;
    drone.y = owner.y + Math.sin(drone.angle) * drone.radius;

    const target = nearestEnemy(ctx.G, drone, 6);
    if (target && (drone.shootCd || 0) <= 0) {
      drone.shootCd = 0.4 / furyMult;
      ctx.G.shots.push({
        x: drone.x, y: drone.y,
        z0: (ctx.MAP.gz ? ctx.MAP.gz(drone.x, drone.y) : 0) + 0.5,
        vx: Math.cos(drone.angle) * 12,
        vy: Math.sin(drone.angle) * 12,
        dmg: drone.dmg * (drone.fury ? 1.5 : 1),
        f: "p", life: 0.7, by: owner.id
      });
    }

    drone.shootCd = Math.max(0, (drone.shootCd || 0) - dt);
  }
}


export function updateClones(ctx, dt) {
  if (!ctx.G.clones) return;
  for (let i = ctx.G.clones.length - 1; i >= 0; i--) {
    const clone = ctx.G.clones[i];
    clone.life -= dt;
    if (clone.life <= 0 || clone.hp <= 0) {
      if (clone.type === "bait" && clone.hp <= 0) {
        damageEnemiesInRadius(ctx, clone.x, clone.y, 2.5, 40, clone.owner);
        ctx.fx(clone.x, clone.y, "EXPLOSÃO", "#ef4444");
      }
      ctx.G.clones.splice(i, 1);
      continue;
    }
    const owner = ctx.G.players.find(p => p.id === clone.owner);
    if (!owner || owner.mode !== "mecha") continue;

    if (clone.type === "bait") {
      const dx = clone.x - owner.x, dy = clone.y - owner.y;
      const dist = Math.hypot(dx, dy) || 1;
      clone.ang = Math.atan2(dy / dist, dx / dist);
      ctx.move(clone, Math.cos(clone.ang) * 4 * dt, Math.sin(clone.ang) * 4 * dt, 0.6, false);
      for (const enemy of ctx.G.enemies) {
        if (enemy.capturedBy || enemy.hp <= 0) continue;
        const edx = clone.x - enemy.x, edy = clone.y - enemy.y;
        const edist = Math.hypot(edx, edy) || 1;
        if (edist < 6) {
          enemy.x += edx / edist * 0.25;
          enemy.y += edy / edist * 0.25;
        }
      }
    } else if (clone.type === "swarm") {
      const target = nearestEnemy(ctx.G, clone, 8);
      if (target) {
        clone.ang = Math.atan2(target.y - clone.y, target.x - clone.x);
        ctx.move(clone, Math.cos(clone.ang) * 4.5 * dt, Math.sin(clone.ang) * 4.5 * dt, 0.6, false);
        if ((clone.shootCd || 0) <= 0 && Math.hypot(target.x - clone.x, target.y - clone.y) < 5) {
          clone.shootCd = 0.5;
          ctx.G.shots.push({
            x: clone.x, y: clone.y,
            z0: (ctx.MAP.gz ? ctx.MAP.gz(clone.x, clone.y) : 0) + 0.5,
            vx: Math.cos(clone.ang) * 14,
            vy: Math.sin(clone.ang) * 14,
            dmg: clone.dmg, f: "p", life: 0.6, by: clone.owner
          });
        }
      }
      clone.shootCd = Math.max(0, (clone.shootCd || 0) - dt);
    }
  }
}

// ============================================================
// TIROS, MINAS E IMPACTOS
// ============================================================

export function spawnShotImpact(ctx, x, y, z = 0) {
  const groundZ = ctx.MAP.gz ? ctx.MAP.gz(x, y) : 0;
  ctx.G.impacts.push({ x, y, z: Math.max(z, groundZ), t: 0.16, maxT: 0.16 });
}

export function updateImpacts(ctx, dt) {
  if (!ctx.G.impacts) return;
  for (let i = ctx.G.impacts.length - 1; i >= 0; i--) {
    ctx.G.impacts[i].t -= dt;
    if (ctx.G.impacts[i].t <= 0) ctx.G.impacts.splice(i, 1);
  }
}

export function splitBomb(ctx, bomb) {
  for (const [dx, dy] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) {
    ctx.G.mines.push({ x: bomb.x + dx, y: bomb.y + dy, dmg: bomb.dmg, radius: 1.4, life: 12, armed: 0.4, by: bomb.by });
  }
  ctx.fx(bomb.x, bomb.y, "MINAS", "#fb923c");
}

export function updateMines(ctx, dt) {
  for (let i = ctx.G.mines.length - 1; i >= 0; i--) {
    const mine = ctx.G.mines[i];
    mine.life -= dt;
    mine.armed -= dt;
    if (mine.life <= 0) {
      ctx.G.mines.splice(i, 1);
      continue;
    }
    if (mine.armed <= 0) {
      const enemy = ctx.G.enemies.find(item =>
        !item.capturedBy && Math.hypot(item.x - mine.x, item.y - mine.y) < mine.radius);
      if (enemy) {
        damageEnemiesInRadius(ctx, mine.x, mine.y, mine.radius, mine.dmg, mine.by);
        ctx.G.mines.splice(i, 1);
      }
    }
  }
}

export function updateShots(ctx, dt) {
  ctx.G.shots = ctx.G.shots.filter(shot => {
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    if ((shot.life -= dt) <= 0) return false;

    if (!shot.ignoreTerrain && ctx.MAP.isSolid(Math.floor(shot.x), Math.floor(shot.y))) {
      if (shot.f === "bomb") splitBomb(ctx, shot);
      spawnShotImpact(ctx, shot.x, shot.y, shot.z0 ?? 0);
      return false;
    }

    if (shot.f === "bomb") {
      const enemy = ctx.G.enemies.find(item =>
        !item.capturedBy && Math.hypot(item.x - shot.x, item.y - shot.y) < item.w / 2 + 0.3);
      if (enemy) {
        splitBomb(ctx, shot);
        spawnShotImpact(ctx, shot.x, shot.y, shot.z0 ?? 0);
        return false;
      }
      return true;
    }

    if (shot.f === "p") {
      const block = ctx.G.blocks.find(item => item.hp > 0 && Math.hypot(item.x - shot.x, item.y - shot.y) < 0.8);
      if (block) {
        block.hp -= 1;
        spawnShotImpact(ctx, shot.x, shot.y, shot.z0 ?? 0);
        return false;
      }
      const enemy = ctx.G.enemies.find(item => !item.capturedBy && item.hp > 0
        && Math.hypot(item.x - shot.x, item.y - shot.y) < item.w / 2 + 0.25);
      if (enemy) {
        damageEnemy(ctx, enemy, shot.dmg, "#fde047", shot.by);
        spawnShotImpact(ctx, shot.x, shot.y, shot.z0 ?? 0);
        if (shot.pierce > 0) {
          shot.pierce--;
          return true;
        }
        return false;
      }
    } else if (shot.f === "e") {
      const target = ctx.G._t.find(item => Math.hypot(item.x - shot.x, item.y - shot.y) < item.r + 0.2);
      if (target) {
        if (shot.aoe) {
          for (const t of ctx.G._t) {
            if (Math.hypot(t.x - shot.x, t.y - shot.y) <= shot.aoe + t.r) hurt(ctx, t, shot.dmg);
          }
          ctx.fx(shot.x, shot.y, "BOOM", "#ff8a2a");
        } else {
          hurt(ctx, target, shot.dmg);
        }
        spawnShotImpact(ctx, shot.x, shot.y, shot.z0 ?? 0);
        return false;
      }
    }
    return true;
  });
}

// ============================================================
// CARCAÇAS, DROPS E UPGRADES
// ============================================================

export function onBlueprint(ctx, kind = "upgrade") {
  ctx.G.loot.weaponDiag = ctx.G.loot.weaponDiag || 0;
  ctx.G.loot.wildDiag = ctx.G.loot.wildDiag || 0;

  if (kind === "wild") {
    ctx.G.loot.wildDiag++;
    ctx.say("🌟 Diagrama Curinga obtido! (Pode substituir qualquer diagrama)", "#fbbf24");
    return;
  }

  if (kind === "weapon") {
    ctx.G.loot.weaponDiag++;
    ctx.say(`⚪ Diagrama de Arma coletado! Total: ${ctx.G.loot.weaponDiag}`, "#e2e8f0");
    return;
  }

  const pool = ctx.UPG.filter(upgrade => !ctx.G.lvl[upgrade.id]);
  if (!pool.length) {
    ctx.G.loot.mat += 25;
    ctx.say("📘 Diagrama convertido em 25 Mat");
    return;
  }
  let roll = Math.random() * pool.reduce((sum, upgrade) => sum + upgrade.w, 0);
  const upgrade = pool.find(item => (roll -= item.w) < 0) || pool[0];
  if (upgrade.parts) {
    ctx.G.parts[upgrade.id] = (ctx.G.parts[upgrade.id] || 0) + 1;
    if (ctx.G.parts[upgrade.id] >= upgrade.parts) {
      ctx.G.lvl[upgrade.id] = 1;
      ctx.say(`⭐ ${upgrade.name} desbloqueado!`, "#c084fc");
    } else {
      ctx.say(`🧩 Parte de ${upgrade.name} (${ctx.G.parts[upgrade.id]}/${upgrade.parts})`, "#c084fc");
    }
  } else {
    ctx.G.lvl[upgrade.id] = 1;
    ctx.say(`📘 ${name} desbloqueado!`, "#c084fc");
  }
}

export function updateLoot(ctx, dt) {
  ctx.G.pickups = ctx.G.pickups.filter(pickup => {
    const collected = ctx.G.players.some(player => {
      const actor = actorV(player);
      return player.respawn <= 0 && Math.hypot(actor.x - pickup.x, actor.y - pickup.y) < 1.1;
    });
    if (collected) onBlueprint(ctx, pickup.kind || "upgrade");
    return !collected;
  });

  const magnetRadius = L(ctx, "magnet") ? 3 + L(ctx, "magnet") * 1.5 : 0;
  ctx.G.carcasses = ctx.G.carcasses.filter(carcass => {
    if (carcass.food <= 0) return false;
    for (const barge of ctx.G.barges) {
      const distance = Math.hypot(carcass.x - barge.x, carcass.y - barge.y) || 0.01;
      const edge = barge.size / 2;
      if (distance < edge + (carcass.by ? 1.4 : 0.9)) {
        const value = carcass.mat || 10;
        ctx.G.loot.mat += value;
        for (const player of ctx.G.players) player.tow = towIds(player).filter(id => id !== carcass.id);
        ctx.say(`📦 Carcaça processada +${value} Mat`, "#6ee7b7");
        return false;
      }
      if (!carcass.by && magnetRadius && distance < edge + magnetRadius) {
        carcass.x += (barge.x - carcass.x) / distance * 3 * dt;
        carcass.y += (barge.y - carcass.y) / distance * 3 * dt;
      }
    }
    return true;
  });
}

// ============================================================
// INIMIGOS
// ============================================================

export function createFishWorld(ctx) {
  return {
    get players() { return ctx.G._t; },
    get corpses() { return ctx.G.carcasses; },
    get shots() { return ctx.G.shots; },
    get frozen() { return ctx.S.dev.freeze; },
    damagePlayer: (target, dmg) => hurt(ctx, target, dmg),
    move: (e, dx, dy) => ctx.move(e, dx, dy, e.w, false),
    targetOf: id => ctx.G._t.find(t => t.p?.id === id),
    onDeath(e) {
      ctx.G.carcasses.push({
        id: ctx.G.nid++, x: e.x, y: e.y, by: null,
        type: e.type, elite: e.elite, food: 4, mat: Math.round(5 + e.drop * 2)
      });
      if (Math.random() < (e.elite ? 0.35 : 0.08)) {
        const roll = Math.random();
        const kind = roll < 0.10 ? "wild" : (roll < 0.55 ? "weapon" : "upgrade");
        ctx.G.pickups.push({ id: ctx.G.nid++, x: e.x + 0.4, y: e.y, kind });
      }
      for (const p of ctx.G.players) if (p.captured === e.id) p.captured = null;
    }
  };
}

export function spawnEnemy(ctx, type = null, at = null) {
  const barge = ctx.G.barges[Math.random() * ctx.G.barges.length | 0];
  ctx.Fish.spawnWaveEnemy({
    wave: ctx.G.wave,
    at,
    anchor: barge,
    map: ctx.MAP,
    isBlocked: ctx.blocked,
    fixPos: ctx.fixPos,
    forcedType: type
  });
}

// ============================================================
// UPDATE GERAL DE ENTIDADES
// ============================================================

export function updateEntities(ctx, dt) {
  const G = ctx.G;

  // Rebuild collision targets
  G._t = [];
  for (const player of G.players) {
    if (player.respawn > 0) continue;
    const radius = player.mode === "mecha"
      ? (player.grown ? 1.8 : mechWidth(player.mechType, ctx.MECHS) / 2)
      : 0.25; // PW/2
    if (player.mode === "mecha") G._t.push({ x: player.x, y: player.y, r: radius, k: "mecha", p: player });
    else G._t.push({ x: player.pilot.x, y: player.pilot.y, r: 0.3, k: "pilot", p: player });
  }
  for (const barge of G.barges) G._t.push({ x: barge.x, y: barge.y, r: barge.size / 2, k: "barge", ref: barge });

  for (const player of G.players) updatePlayer(ctx, player, dt);
  updateDrones(ctx, dt);
  updateClones(ctx, dt);
  ctx.Fish.update(dt, createFishWorld(ctx));
  updateShots(ctx, dt);
  updateImpacts(ctx, dt);
  updateMines(ctx, dt);
  updateLoot(ctx, dt);

  G.blocks = G.blocks.filter(block => block.hp > 0 && (block.life -= dt) > 0);
  G.fx = G.fx.filter(effect => (effect.t -= dt) > 0);
}

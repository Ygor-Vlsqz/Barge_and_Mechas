import { UPG } from "./config.js";

// ============== Criação do estado da partida ==============

function sanitizeInventory(raw, Wep) {
  const num = value => Math.max(0, Math.min(999999, Math.floor(Number(value) || 0)));
  const fragments = raw?.diagFragments || {};
  const mobParts = {};
  for (const [key, value] of Object.entries(raw?.mobParts || {})) {
    if (/^[a-z]+:(pink|red|blue|green|orange)$/.test(key)) mobParts[key] = num(value);
  }
  const unlocked = Array.isArray(raw?.unlockedWeapons)
    ? raw.unlockedWeapons.filter(id => Wep.WEAPONS[id]) : [];
  // A expedição começa sem recursos: o cofre fica seguro no lobby.
  // Só os modelos já liberados vêm junto (para poder fabricar em campo).
  return {
    mat: 0, diag: 0, wildDiag: 0,
    diagFragments: { S: 0, M: 0, L: 0, X: 0 },
    mobParts: {},
    planetary: { rude: 0, normal: 0, special: 0 },
    unlockedWeapons: [...new Set(["blaster-a", "blaster-b", ...unlocked])]
  };
}

export function createGameState(roster, MAP, { Fish, Wep, MECHS, COLORS, PMAX }) {
  Fish.enemies.length = 0;

  const game = {
    wave: 0, phase: "prep", timer: 5, toSpawn: 0, spawnT: 0, votes: {},
    loot: { mat: 0, diag: 0 }, lvl: {}, parts: {},
    enemies: Fish.enemies, enemyMechs: [], shots: [], carcasses: [], pickups: [], blocks: [], mines: [], fx: [],
    impacts: [], drones: [], clones: [],
    splats: [],
    fertile: { nextWave: 4, area: null },
    nid: 1, _t: []
  };

  game.barges = MAP.bases.map(base => ({
    x: base.barge.x, y: base.barge.y, hp: 50000, maxHp: 50000, size: 2, cd: 0
  }));

  game.players = roster.map((entry, index) => {
    const baseIndex = Math.floor(index / 4) % MAP.bases.length;
    const spawn = MAP.bases[baseIndex].spawns[index % 4] || MAP.bases[baseIndex].spawns[0];
    const mechType = Object.hasOwn(MECHS, entry.mechType) ? entry.mechType : "Watcher";
    const baseStats = MECHS[mechType];
    const upgrades = entry.upgrades || {};
    const mechBonus = upgrades.mechBonus?.[mechType] || {};
    const maxHp = Math.round(baseStats.hp * (1 + (mechBonus.hp || 0)));
    const pilotMaxHp = Math.round(PMAX * (upgrades.fruitEffect === "perfeito" || upgrades.fruitEffect === "raro" ? 1.5 : 1));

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
      hp: maxHp,
      maxHp,
      upgrades,
      wreck: 0,
      respawn: 0,
      pilot: { x: spawn.x, y: spawn.y, hp: pilotMaxHp, maxHp: pilotMaxHp, ang: 0 },
      cd: 0,
      specialCd: 0,
      special2Cd: 0,
      tow: [],
      captured: null,
      dash: 0,
      input: {},

      weaponConfigIndex: 0,
      inventory: sanitizeInventory(entry.vault, Wep),
      craftedWeapons: [],
      // Um loadout por configuração, montado no lobby; A tem a pistola reserva.
      loadouts: (baseStats.configs || [{}]).map((config, i) => {
        const ids = (Array.isArray(entry.loadouts?.[i]) ? entry.loadouts[i] : [])
          .filter(id => Wep.WEAPONS[id]);
        const weapons = (Wep.canFitWeapons(ids, config) ? ids : [])
          .map(id => Wep.createWeaponInstance(id));
        if (i === 0 && !weapons.length) weapons.push(Wep.createWeaponInstance("blaster-a"));
        return weapons;
      }),
      furyHive: 0,
      grown: false,
      grownTimer: 0
    };
  });

  return game;
}

export function activeWeapons(player) {
  return player.loadouts?.[player.weaponConfigIndex || 0] || [];
}

// ============== Atualização do mundo ==============

export function updateWorld(ctx, dt) {
  const { G, MAP, Fish, Wep, MECHS, UPG, blocked, fixPos, move, mechWidth, fx, say } = ctx;

  // Helper de posicionamento compartilhado com enemies.js
  const FishWorld = {
    get players() { return G._t; },
    get corpses() { return G.carcasses; },
    get shots() { return G.shots; },
    get frozen() { return ctx.S.dev.freeze; },
    damagePlayer: (target, dmg) => hurt(ctx, target, dmg),
    move: (e, dx, dy) => move(e, dx, dy, e.w, false),
    targetOf: id => G._t.find(t => t.p?.id === id),
    onDeath(e) {
      if (G.fertile.area?.state === "feeding") G.fertile.area.kills++;
      G.carcasses.push({
        id: G.nid++, x: e.x, y: e.y, by: null,
        type: e.type, elite: e.elite, mul: e._multiplier || 1, food: 4, mat: Math.round(5 + e.drop * 2)
      });
      if (Math.random() < (e.elite ? 0.35 : 0.08)) {
        const roll = Math.random();
        const kind = roll < 0.10 ? "wild" : (roll < 0.55 ? "weapon" : "upgrade");
        const sizeRoll = Math.random();
        const size = sizeRoll < 0.45 ? "S" : sizeRoll < 0.8 ? "M" : "L";
        G.pickups.push({ id: G.nid++, x: e.x + 0.4, y: e.y, kind, size });
      }
      for (const p of G.players) if (p.captured === e.id) p.captured = null;
    }
  };

  G._t = [];
  for (const player of G.players) {
    if (player.respawn > 0) continue;
    const radius = player.mode === "mecha"
      ? (player.grown ? 1.8 : mechWidth(player.mechType) / 2)
      : ctx.PW / 2;
    if (player.mode === "mecha") G._t.push({ x: player.x, y: player.y, r: radius, k: "mecha", p: player });
    else G._t.push({ x: player.pilot.x, y: player.pilot.y, r: 0.3, k: "pilot", p: player });
  }
  const cropActive = G.fertile.area && ["feeding", "grace", "organize", "maturing"].includes(G.fertile.area.state);
  if (cropActive) {
    for (const furrow of G.fertile.area.furrows) {
      const alive = furrow.tiles.filter(tile => tile.hp > 0);
      if (!alive.length) continue;
      // Comem pelas beiradas: só as pontas vivas são alvo.
      for (const tile of [alive[0], alive[alive.length - 1]]) {
        G._t.push({ x: tile.x, y: tile.y, r: 0.5, k: "furrow", ref: tile, furrow });
      }
    }
  } else {
    for (const barge of G.barges) G._t.push({ x: barge.x, y: barge.y, r: barge.size / 2, k: "barge", ref: barge });
  }

  updateBarges(ctx, dt);
  for (const player of G.players) updatePlayer(ctx, player, dt);
  updateDrones(ctx, dt);
  updateClones(ctx, dt);
  Fish.update(dt, FishWorld);
  updateShots(ctx, dt);
  updateImpacts(ctx, dt);
  updateMines(ctx, dt);
  updateSplats(ctx, dt);
  updateLoot(ctx, dt);
  updateCrop(ctx, dt);
  updateEnemyMechs(ctx, dt);
  updateWaves(ctx, dt);

  G.blocks = G.blocks.filter(block => block.hp > 0 && (block.life -= dt) > 0);
  G.fx = G.fx.filter(effect => (effect.t -= dt) > 0);
}

function spawnBloodSplats(ctx, enemy, count) {
  const { G, MAP } = ctx;
  if (!G.splats) G.splats = [];
  const groundZ = MAP.gz ? MAP.gz(enemy.x, enemy.y) : 0;
  const series = ["b", "c", "d"];

  for (let i = 0; i < count; i++) {
    if (G.splats.length >= 120) G.splats.shift();
    const seriesName = series[Math.floor(Math.random() * series.length)];
    const maxFrame = seriesName === "b" ? 11 : seriesName === "c" ? 14 : 11;
    const frame = 1 + Math.floor(Math.random() * maxFrame);
    const offsetR = (Math.random() * enemy.w) / 2;
    const offsetA = Math.random() * Math.PI * 2;

    G.splats.push({
      id: G.nid++,
      x: enemy.x + Math.cos(offsetA) * offsetR,
      y: enemy.y + Math.sin(offsetA) * offsetR,
      z: groundZ,
      sprite: `sprites/effects/Splats/splat ${seriesName} (${frame}).png`,
      color: enemy.bleedColor || "#cc0000",
      angle: Math.random() * Math.PI * 2,
      scale: (enemy.w || 0.6) * (0.9 + Math.random() * 0.6),
      life: 5,
      maxLife: 5,
      flip: Math.random() < 0.5
    });
  }
}

function updateSplats(ctx, dt) {
  const { G } = ctx;
  if (!G.splats) return;
  for (let i = G.splats.length - 1; i >= 0; i--) {
    G.splats[i].life -= dt;
    if (G.splats[i].life <= 0) G.splats.splice(i, 1);
  }
}


// ============== Jogador ==============

function updatePlayer(ctx, player, dt) {
  const { G, MAP, Wep, MECHS, UPG, blocked, fixPos, move, mechWidth, fx, say } = ctx;
  const input = player.input || {};
  const mechType = Object.hasOwn(MECHS, player.mechType) ? player.mechType : "Watcher";
  const baseStats = MECHS[mechType] || MECHS.Watcher;
  const st = stats(ctx, player);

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
    say(`🔧 Mecha de ${player.name} reiniciado`);
  }
  if (player.respawn > 0) {
    if ((player.respawn -= dt) <= 0) respawnPilot(ctx, player);
    player.prevFire = !!input.fire;
  for (const key of ctx.EDGES) input[key] = 0;
    return;
  }

  if (input.toggle) {
    if (player.mode === "mecha") {
      player.mode = "pilot";
      Object.assign(player.pilot, { x: player.x, y: player.y + 1.2 });
      fixPos(player.pilot, ctx.PW);
      dropTow(ctx, player);
    } else if (player.wreck <= 0 && Math.hypot(player.pilot.x - player.x, player.pilot.y - player.y) < 2.2) {
      player.mode = "mecha";
    }
  }

  const inMecha = player.mode === "mecha";

  const mechConfigs = (ctx.MECHS[mechType] || ctx.MECHS.Watcher).configs || [];
  if (mechType === "Islander" && player.weaponConfigIndex !== 2) {
    // A/B automáticas pela forma; Y só ao tentar trocar de configuração.
    player.weaponConfigIndex = player.grown ? 1 : 0;
  }
  if (inMecha && (input.mechPrev || input.mechNext || input.mechConfig)) {
    if (mechType === "Islander") {
      player.weaponConfigIndex = player.weaponConfigIndex === 2 ? (player.grown ? 1 : 0) : 2;
      ctx.fx(player.x, player.y, mechConfigs[player.weaponConfigIndex].name, "#7dd3fc");
    } else if (mechConfigs.length > 1) {
      const dir = input.mechPrev ? -1 : 1;
      player.weaponConfigIndex =
        ((player.weaponConfigIndex || 0) + dir + mechConfigs.length) % mechConfigs.length;
      ctx.fx(player.x, player.y, mechConfigs[player.weaponConfigIndex].name, "#7dd3fc");
    }
  }

  const activeActor = inMecha ? player : player.pilot;
  const actorWidth = inMecha ? mechWidth(mechType) : ctx.PW;
  const ignoreHeight = inMecha && (mechType === "Juggler" || mechType === "Teacher");

  if (inMecha && input.special1 && player.specialCd <= 0) useSpecial1(ctx, player, input);
  if (inMecha && input.special2 && player.special2Cd <= 0) useSpecial2(ctx, player, input);
  if (inMecha && input.special2 && mechType === "Juggler") jugglerRepel(ctx, player, input, dt);

  player.specialCd = Math.max(0, player.specialCd - dt);
  player.special2Cd = Math.max(0, player.special2Cd - dt);

  if (inMecha && input.jump && player.z <= 0 && player.dash <= 0) {
    player.vz = (mechType === "Skipper" && player.weaponConfigIndex === 2 ? 11 : 6)
      + L(ctx, "jump") * 0.8;
    if (mechType === "Skipper") player.skipperJumped = true;
  }
  if (inMecha && mechType === "Teacher" && input.jump && player.z <= 0) {
    player.vz = Math.max(player.vz, 5);
  }

  if (player.dash > 0) {
    player.dash -= dt;
    move(player, Math.cos(player.dashAngle) * 12 * dt, Math.sin(player.dashAngle) * 12 * dt, ctx.MW, true);
  }

  if (player.z > 0 || player.vz) {
    player.vz -= 18 * dt;
    player.z += player.vz * dt;
    if (player.z <= 0) {
      if (blocked(player.x, player.y, ctx.MW, false, null)) {
        player.z = 0.05;
        player.vz = 3;
      } else {
        player.z = 0;
        player.vz = 0;
        if (player.skipperJumped) {
          player.skipperJumped = false;
          if (player.weaponConfigIndex === 1) player.skipperBuffShots = 10;
        }
        if (player.skipperLanding) {
          damageEnemiesInRadius(ctx, player.x, player.y, 2.8, st.dmg * 2.5, player.id);
          player.skipperLanding = false;
          fx(player.x, player.y, "IMPACTO", "#67e8f9");
        }
      }
    }
  }

  const isFlying = inMecha && (mechType === "Roamer" || mechType === "Stinger" || player.z > 0.15);
  const moving = Math.hypot(input.mx || 0, input.my || 0) > 0.05;
  player.pilot.moving = !inMecha && moving;
  const mechBonus = player.upgrades?.mechBonus?.[mechType] || {};
  let speed = (inMecha ? st.spd * (1 + (mechBonus.spd || 0))
    : 3.2 * (player.upgrades?.fruitEffect === "podre" || player.upgrades?.fruitEffect === "raro" ? 1.3 : 1))
    * (towIds(player).length ? 0.75 : 1);
  if (!inMecha && player.upgrades?.fruitEffect === "raro") {
    player.pilot.hp = Math.min(player.pilot.maxHp || ctx.PMAX, player.pilot.hp + 2 * dt);
  }
  if (inMecha && mechType === "Roamer" && moving) {
    const desired = Math.atan2(input.my, input.mx);
    const turn = Math.abs(Math.atan2(Math.sin(desired - player.ang), Math.cos(desired - player.ang)));
    speed *= Math.max(0.35, 1 - turn / Math.PI * 0.65);
  }

  const activeConfig = getPlayerConfig(ctx, player);
  if (inMecha && activeConfig.bonus?.spd) speed *= activeConfig.bonus.spd;
  if (inMecha && mechType === "Juggler" && player.weaponConfigIndex === 2
    && activeWeapons(player).some(inst => inst.reloading)) speed *= 0.55;
  const cannotWalk = inMecha && ((mechType === "Skipper" && player.weaponConfigIndex === 2)
    || (mechType === "Islander" && player.weaponConfigIndex === 2 && !player.grown));
  if (moving && player.dash <= 0 && !cannotWalk) {
    move(activeActor, input.mx * speed * dt, input.my * speed * dt, actorWidth, isFlying, ignoreHeight);
    activeActor.ang = Math.atan2(input.my, input.mx);
    if (inMecha) player.ang = activeActor.ang;
  }

  if (mechType === "Roamer" && player.captured) {
    const captured = G.enemies.find(enemy => enemy.id === player.captured);
    if (captured) {
      captured.x = player.x + Math.cos(player.aim) * 1.5;
      captured.y = player.y + Math.sin(player.aim) * 1.5;
    } else player.captured = null;
  }

  const auto = nearestEnemy(ctx, activeActor, 10);
  player.aim = input.ax != null && (input.ax || input.ay)
    ? Math.atan2(input.ay, input.ax)
    : auto ? Math.atan2(auto.y - activeActor.y, auto.x - activeActor.x) : (activeActor.ang || 0);

  if (inMecha && L(ctx, "regen") && player.hp > 0) {
    player.hp = Math.min(player.maxHp, player.hp + 1.5 * L(ctx, "regen") * dt);
  }

  const carcassCount = towIds(player).length;
  const jugglerRateFactor = mechType === "Juggler" ? Math.max(0.2, 1 - carcassCount * 0.04) : 1;

  const equipped = activeWeapons(player);
  updatePlayerWeapons(ctx, player, dt, !!input.fire);
  // Tiros pendentes (sequência dupla do Teacher A)
  if (player.pendingShots?.length) {
    for (const pending of player.pendingShots) pending.t -= dt;
    const ready = player.pendingShots.filter(pending => pending.t <= 0);
    player.pendingShots = player.pendingShots.filter(pending => pending.t > 0);
    for (const pending of ready) fireEquippedWeapon(ctx, player, pending.inst, pending.aim, true);
  }
  if (equipped.length > 0) {
    if (input.fire && jugglerRateFactor > 0) {
      const mode = activeConfig.fireMode || "simultaneous";
      if (mode === "cycle") {
        player.cycleIndex = (player.cycleIndex || 0) % equipped.length;
        const inst = equipped[player.cycleIndex];
        if (inst.active && inst.cooldown <= 0) {
          fireEquippedWeapon(ctx, player, inst, player.aim);
          player.cycleIndex = (player.cycleIndex + 1) % equipped.length;
        }
      } else if (mode === "alternate") {
        if (!player.prevFire) {
          player.altIndex = (player.altIndex || 0) % equipped.length;
          const inst = equipped[player.altIndex];
          if (inst.active) fireEquippedWeapon(ctx, player, inst, player.aim);
          player.altIndex = (player.altIndex + 1) % equipped.length;
        }
      } else if (mode === "drone") {
        // Teacher Y: em vez de atirar, ordena a posição do drone.
        if (!player.prevFire) orderDrone(ctx, player);
      } else {
        for (const inst of equipped) {
          if (!inst.active) continue;
          const fired = fireEquippedWeapon(ctx, player, inst, player.aim);
          if (fired && mode === "doubleSequence") {
            player.pendingShots = player.pendingShots || [];
            player.pendingShots.push({ inst, aim: player.aim, t: 0.18 });
          }
        }
      }
    }
  } else {
    player.cd -= dt;
    if (input.fire && player.cd <= 0) {
      const angle = player.aim;
      G.shots.push({
        x: activeActor.x + Math.cos(angle) * 0.8,
        y: activeActor.y + Math.sin(angle) * 0.8,
        z0: (MAP.gz ? MAP.gz(activeActor.x, activeActor.y) : (player.layer ?? 0)) + (inMecha ? (player.z || 0) + 0.5 : 0.2),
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
      const carcass = G.carcasses.find(item =>
        !item.by && Math.hypot(item.x - activeActor.x, item.y - activeActor.y) < 2.5);
      if (carcass) {
        carcass.by = player.id;
        ids.push(carcass.id);
        player.tow = ids;
      }
    }
  }
  if (!inMecha && input.pickup) {
    plowFertile(ctx, player);
    organizeCrop(ctx, player);
    harvestCrop(ctx, player);
    offerFruit(ctx, player);
  }
  if (input.drop) dropTow(ctx, player);

  const ids = towIds(player).filter(id => G.carcasses.some(item => item.id === id));
  ids.forEach((id, index) => {
    const carcass = G.carcasses.find(item => item.id === id);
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
    const barge = nearBarge(ctx, activeActor, 1.2);
    if (barge) barge.hp = Math.min(barge.maxHp, barge.hp + 12 * dt);
  }
  for (const key of ctx.EDGES) input[key] = 0;
}

function updatePlayerWeapons(ctx, player, dt, isShooting) {
  const { Wep, MECHS } = ctx;
  const configs = (MECHS[player.mechType] || MECHS.Watcher).configs || [];
  (player.loadouts || []).forEach((loadout, configIndex) => {
    const isActive = configIndex === (player.weaponConfigIndex || 0);
    const config = isActive && player.mode !== "pilot"
      ? getPlayerConfig(ctx, player)
      : configs[configIndex] || {};
    const bonus = config.bonus || {};
    const reloadMultiplier = (bonus.reloadSpd || 1.0) *
      (isActive ? 1 : (config.reloadWhileInactive ?? 1));

    for (const inst of loadout) {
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
        if (isActive && isShooting) {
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
  });
}

function getPlayerConfig(ctx, player) {
  const { Wep, MECHS } = ctx;
  if (player.mode === "pilot") return Wep.PILOT_CONFIG;
  const configs = (MECHS[player.mechType] || MECHS.Watcher).configs || [];
  if (!configs.length) return Wep.PILOT_CONFIG;
  const index = ((player.weaponConfigIndex || 0) % configs.length + configs.length) % configs.length;
  return configs[index];
}

function orderDrone(ctx, player) {
  const { G, say } = ctx;
  const tx = player.x + Math.cos(player.aim) * 6;
  const ty = player.y + Math.sin(player.aim) * 6;
  let drone = G.drones.find(item => item.owner === player.id && !item.inside);
  if (!drone) {
    drone = G.drones.find(item => item.owner === player.id);
    if (drone) { drone.inside = false; drone.x = player.x; drone.y = player.y; }
  }
  if (!drone) {
    drone = { id: G.nid++, owner: player.id, x: player.x, y: player.y,
      hp: 300, maxHp: 300, color: player.color, sprite: null, fury: 0, shootCd: 0 };
    G.drones.push(drone);
  }
  drone.orderX = tx; drone.orderY = ty;
  const weapon = activeWeapons(player)[0];
  if (weapon) drone.weaponId = weapon.id;
  say("🛸 Drone posicionado!", "#7dd3fc");
}

function fireEquippedWeapon(ctx, player, inst, aimAngle, isPending = false) {
  const { G, MAP, Wep, UPG, fx } = ctx;
  const def = Wep.WEAPONS[inst.id];
  const config = getPlayerConfig(ctx, player);
  const bonus = config.bonus || {};

  if (def.reloadType === "magazine" && inst.reloading) {
    fx(player.x, player.y, "TRAVADO", "#ef4444");
    inst.reloadProgress = 0;
    return false;
  }

  if (inst.ammo <= 0) {
    if (def.reloadType === "magazine") {
      inst.reloading = true;
      inst.reloadProgress = 0;
    }
    return false;
  }

  if (inst.cooldown > 0) return false;
  // Islander Y na forma pequena: só 10 tiros.
  if (player.mechType === "Islander" && player.weaponConfigIndex === 2 && !player.grown) {
    player.islanderYShots = (player.islanderYShots || 0);
    if (player.islanderYShots >= 10) return false;
    player.islanderYShots++;
  }

  let fireRateMult = bonus.fireRate || 1.0;
  if (player.mechType === "Roamer" && player.weaponConfigIndex === 0 && !towIds(player).length) {
    fireRateMult *= 1.35;
  }
  const nearbyEnemies = G.enemies.filter(enemy =>
    Math.hypot(enemy.x - player.x, enemy.y - player.y) < 10).length;
  if (player.mechType === "Watcher" && player.weaponConfigIndex === 1 && nearbyEnemies >= 5) {
    fireRateMult *= 1.5;
  }
  inst.cooldown = def.fireRate / fireRateMult;
  if (def.kind === "melee") {
    const dmg = Math.round(def.dmg * (bonus.dmg || 1) * (1 + 0.15 * L(ctx, "dmg")));
    for (const enemy of G.enemies) {
      const dx = enemy.x - player.x, dy = enemy.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > def.reach + enemy.w / 2) continue;
      const angleDiff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - aimAngle),
        Math.cos(Math.atan2(dy, dx) - aimAngle)));
      if (angleDiff > def.arc / 2) continue;
      damageEnemy(ctx, enemy, dmg, "#fbbf24", player.id);
      enemy.kx = (enemy.kx || 0) + Math.cos(aimAngle) * def.knockback;
      enemy.ky = (enemy.ky || 0) + Math.sin(aimAngle) * def.knockback;
    }
    for (const mech of G.enemyMechs || []) {
      if (Math.hypot(mech.x - player.x, mech.y - player.y) <= def.reach + 0.8) {
        mech.hp -= dmg;
        if (mech.hp <= 0) killEnemyMech(ctx, mech);
      }
    }
    fx(player.x + Math.cos(aimAngle) * def.reach * 0.6,
      player.y + Math.sin(aimAngle) * def.reach * 0.6, "⚔️", "#fbbf24");
    return;
  }
  inst.ammo--;

  const dmgMult = (bonus.dmg || 1.0) * (1 + 0.15 * L(ctx, "dmg"))
    * (1 + (player.upgrades?.weaponBonus?.[inst.id] || 0))
    * (1 + (player.upgrades?.mechBonus?.[player.mechType]?.dmg || 0));
  let dmg = Math.round(def.dmg * dmgMult);
  if (player.mechType === "Skipper" && player.skipperBuffShots > 0) {
    dmg = Math.round(dmg * 1.5);
    player.skipperBuffShots--;
  }
  if (player.mechType === "Watcher" && player.weaponConfigIndex === 2) {
    dmg = Math.round(dmg * (1 + (player.chainStacks || 0) * 0.02));
  }
  const shotTags = {
    pierceBonus: bonus.pierce || 0,
    chain: player.mechType === "Watcher" && player.weaponConfigIndex >= 1,
    chainY: player.mechType === "Watcher" && player.weaponConfigIndex === 2,
    jugglerB: player.mechType === "Juggler" && player.weaponConfigIndex === 1,
    watcherA: player.mechType === "Watcher" && player.weaponConfigIndex === 0,
    watcherCrowd: player.mechType === "Watcher" && player.weaponConfigIndex === 1 && nearbyEnemies >= 5
  };
  const z0 = (MAP.gz ? MAP.gz(player.x, player.y) : 0) + (player.z || 0) + 0.5;
  const bulletSprite = def.bulletSprite || "sprites/effects/laserBlue02.png";

  if (def.type === "spread") {
    const half = (def.count - 1) / 2;
    for (let i = 0; i < def.count; i++) {
      const offset = half === 0 ? 0 : (i - half) * (def.spreadAngle / half);
      const angle = aimAngle + offset;
      G.shots.push({
        x: player.x, y: player.y, z0,
        vx: Math.cos(angle) * def.spd,
        vy: Math.sin(angle) * def.spd,
        dmg, life: def.range * (bonus.range || 1), f: "p", by: player.id,
        pierce: (def.pierce || 0) + shotTags.pierceBonus, tags: shotTags,
        sprite: bulletSprite
      });
    }
  } else if (def.type === "grenade") {
    const aoeBonus = bonus.aoeRadius || 1.0;
    G.shots.push({
      x: player.x, y: player.y, z0,
      vx: Math.cos(aimAngle) * def.spd,
      vy: Math.sin(aimAngle) * def.spd,
      dmg, life: def.range * (bonus.range || 1), aoe: def.aoe * aoeBonus, f: "bomb", by: player.id,
      sprite: bulletSprite
    });
  } else {
    G.shots.push({
      x: player.x, y: player.y, z0,
      vx: Math.cos(aimAngle) * def.spd,
      vy: Math.sin(aimAngle) * def.spd,
      dmg, life: def.range * (bonus.range || 1), pierce: def.pierce || 0, f: "p", by: player.id,
      sprite: bulletSprite
    });
  }

  if (inst.ammo <= 0 && def.reloadType === "magazine") {
    inst.reloading = true;
    inst.reloadProgress = 0;
  }
  return true;
}

function useSpecial1(ctx, player, input) {
  const { G, MAP, MECHS, UPG, fx } = ctx;
  const type = player.mechType;
  const st = stats(ctx, player);
  const groundZ = (MAP.gz ? MAP.gz(player.x, player.y) : 0);

  switch (type) {
    case "Teacher": {
      let consumedValue = 0;
      const ids = towIds(player);
      const toConsume = [];
      for (const id of ids) {
        const carcass = G.carcasses.find(c => c.id === id);
        if (!carcass) continue;
        consumedValue += carcass.mat || 10;
        toConsume.push(id);
        if (consumedValue >= 50) break;
      }
      if (consumedValue < 50) {
        fx(player.x, player.y, "MATERIAL INSUFICIENTE", "#f87171");
        return;
      }
      G.carcasses = G.carcasses.filter(c => !toConsume.includes(c.id));
      player.tow = ids.filter(id => !toConsume.includes(id));
      for (let i = 0; i < 2; i++) {
        const angle = Math.random() * Math.PI * 2;
        G.drones.push({
          id: G.nid++,
          owner: player.id,
          x: player.x + Math.cos(angle) * 1.5,
          y: player.y + Math.sin(angle) * 1.5,
          angle,
          radius: 1.8 + i * 0.6,
          speed: 2 + i * 0.5,
          life: 20,
          dmg: st.dmg * 0.35,
          color: player.color,
          sprite: "sprites/actors/enemies/fish_grey.png"
        });
      }
      player.specialCd = 3;
      fx(player.x, player.y, "PROLE", "#c084fc");
      return;
    }
    case "Stinger": {
      const fleeAngle = player.aim + Math.PI;
      G.clones.push({
        id: G.nid++,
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
      fx(player.x, player.y, "ISCA VIVA", "#fbbf24");
      return;
    }
    case "Islander": {
      let pacified = 0;
      for (const enemy of G.enemies) {
        if (enemy.capturedBy || enemy.hp <= 0) continue;
        if (Math.hypot(enemy.x - player.x, enemy.y - player.y) <= 5) {
          enemy.pacified = true;
          enemy.pacifiedBy = player.id;
          pacified++;
          if (pacified >= 5) break;
        }
      }
      player.specialCd = 12;
      fx(player.x, player.y, `PACIFICOU ${pacified}`, "#6ee7b7");
      return;
    }
    case "Juggler": {
      const target = getTargetPoint(player, input);
      const bx = Math.floor(target.x) + 0.5, by = Math.floor(target.y) + 0.5;
      if (MAP.isSolid(bx | 0, by | 0)) return;
      G.blocks.push({ id: G.nid++, x: bx, y: by, hp: 3, life: 20 });
      player.specialCd = 5;
      fx(bx, by, "BLOCO", "#a3e635");
      return;
    }
    case "Roamer": {
      player.dash = 0.45;
      player.dashAngle = player.aim;
      player.specialCd = 5;
      pushEnemiesFrom(ctx, player.x + Math.cos(player.aim) * 2, player.y + Math.sin(player.aim) * 2,
        3.5, 2.2, st.dmg * 1.5, player.id);
      fx(player.x, player.y, "RASANTE", "#38bdf8");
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
      G.shots.push({
        x: player.x, y: player.y, z0: groundZ + 0.5,
        vx: Math.cos(direction) * 9, vy: Math.sin(direction) * 9,
        f: "bomb", dmg: st.dmg * 1.2, life: 1.2, by: player.id
      });
      player.specialCd = 7;
      return;
    }
  }
}

function useSpecial2(ctx, player, input) {
  const { G, MAP, MECHS, UPG, fx } = ctx;
  const type = player.mechType;
  const st = stats(ctx, player);
  const groundZ = (MAP.gz ? MAP.gz(player.x, player.y) : 0);

  switch (type) {
    case "Teacher": {
      player.furyHive = 5;
      player.special2Cd = 10;
      fx(player.x, player.y, "FÚRIA DA COLMEIA", "#c084fc");
      return;
    }
    case "Stinger": {
      for (let i = 0; i < 3; i++) {
        const angle = player.aim + (i - 1) * 0.8;
        G.clones.push({
          id: G.nid++,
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
      fx(player.x, player.y, "ENXAME", "#fbbf24");
      return;
    }
    case "Islander": {
      player.grown = true;
      player.grownTimer = 10;
      const grownStats = MECHS.Islander?.grown || { hp: 8000 };
      player.maxHp = Math.max(player.maxHp, grownStats.hp);
      player.hp = Math.min(player.hp + grownStats.hp * 0.5, player.maxHp);
      player.special2Cd = 16;
      fx(player.x, player.y, "CRESCIMENTO", "#6ee7b7");
      return;
    }
    case "Juggler": {
      player.special2Cd = 0.25;
      jugglerAttract(ctx, player, input);
      return;
    }
    case "Roamer": {
      if (player.captured) {
        const enemy = G.enemies.find(item => item.id === player.captured);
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
      const enemy = nearestEnemy(ctx, player, 2.2);
      if (enemy) {
        player.captured = enemy.id;
        enemy.capturedBy = player.id;
        enemy.vx = 0;
        enemy.vy = 0;
        player.special2Cd = 1;
        fx(enemy.x, enemy.y, "CAPTURADO", "#7dd3fc");
      }
      return;
    }
    case "Skipper": {
      G.shots.push({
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
      fx(player.x, player.y, "CALOR + REPARO", "#fb923c");
      return;
    }
  }
}

function jugglerAttract(ctx, player, input) {
  const { G } = ctx;
  const target = getTargetPoint(player, input);
  for (const enemy of G.enemies) {
    if (enemy.capturedBy) continue;
    const dx = target.x - enemy.x, dy = target.y - enemy.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance < 9) {
      enemy.x += dx / distance * 0.35;
      enemy.y += dy / distance * 0.35;
    }
  }
}

function jugglerRepel(ctx, player, input, dt) {
  const { G } = ctx;
  const target = getTargetPoint(player, input);
  for (const enemy of G.enemies) {
    if (enemy.capturedBy) continue;
    const dx = enemy.x - target.x, dy = enemy.y - target.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance < 9) {
      enemy.x += dx / distance * 5 * dt;
      enemy.y += dy / distance * 5 * dt;
    }
  }
}

function getTargetPoint(player, input) {
  if (input.targetX != null && input.targetY != null) return { x: input.targetX, y: input.targetY };
  return { x: player.x + Math.cos(player.aim) * 5, y: player.y + Math.sin(player.aim) * 5 };
}

function respawnPilot(ctx, player) {
  const { G } = ctx;
  const barge = G.barges[player.base];
  Object.assign(player.pilot, { x: barge.x, y: barge.y + barge.size / 2 + 0.6, hp: ctx.PMAX });
  ctx.fixPos(player.pilot, ctx.PW);
  player.mode = "pilot";
  player.respawn = 0;
}

function stats(ctx, player) {
  const { MECHS } = ctx;
  const mech = MECHS[player.mechType] || MECHS.Watcher;
  const fireRateMult = player.furyHive > 0 ? 2.0 : 1.0;
  const configBonus = getPlayerConfig(ctx, player).bonus || {};
  const speedMult = (player.furyHive > 0 ? 1.5 : 1.0) * (configBonus.spd || 1);
  return {
    dmg: mech.damage * (1 + 0.15 * L(ctx, "dmg")),
    rof: mech.rate / (1 + 0.12 * L(ctx, "rof")) / fireRateMult,
    hp: mech.hp + 40 * L(ctx, "hull"),
    spd: mech.speed * (1 + 0.08 * L(ctx, "speed")) * speedMult,
    shots: 1 + L(ctx, "multi")
  };
}

function L(ctx, id) {
  return ctx.G.lvl[id] || 0;
}

// ============== Barcaças ==============

function updateBarges(ctx, dt) {
  const { G, MAP } = ctx;
  G.barges.forEach((barge, index) => {
    const players = G.players.filter(player => player.base === index);
    barge.size = Math.min(5, 2 + Math.floor(players.length / 2));
    barge.maxHp = 500 + 100 * L(ctx, "barge");
    if (L(ctx, "turret") && (barge.cd -= dt) <= 0) {
      const enemy = nearestEnemy(ctx, barge, 8);
      if (enemy) {
        const angle = Math.atan2(enemy.y - barge.y, enemy.x - barge.x);
        G.shots.push({
          x: barge.x, y: barge.y,
          z0: (MAP.gz ? MAP.gz(barge.x, barge.y) : 0) + 1,
          vx: Math.cos(angle) * 14, vy: Math.sin(angle) * 14,
          dmg: 8 * L(ctx, "turret"), f: "p", life: 0.8
        });
        barge.cd = 0.7;
      }
    }
    for (const player of G.players) {
      ctx.pushOut(player, barge);
      ctx.pushOut(player.pilot, barge);
    }
  });
}

function nearBarge(ctx, actor, extra) {
  return ctx.G.barges.find(barge =>
    Math.abs(actor.x - barge.x) < barge.size / 2 + extra
    && Math.abs(actor.y - barge.y) < barge.size / 2 + extra);
}

function nearestEnemy(ctx, actor, radius) {
  let best = null, bestDistance = radius;
  for (const enemy of ctx.G.enemies) {
    if (enemy.capturedBy || enemy.hp <= 0) continue;
    const distance = Math.hypot(enemy.x - actor.x, enemy.y - actor.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = enemy;
    }
  }
  return best;
}

// ============== Drones, Clones, Tiros, Minas ==============

function updateDrones(ctx, dt) {
  const { G, MAP } = ctx;
  if (!G.drones) return;
  for (let i = G.drones.length - 1; i >= 0; i--) {
    const drone = G.drones[i];
    drone.life -= dt;
    if (drone.life <= 0) {
      G.drones.splice(i, 1);
      continue;
    }
    const owner = G.players.find(p => p.id === drone.owner);
    if (owner && owner.mode === "mecha") {
      drone.angle += drone.speed * dt;
      drone.x = owner.x + Math.cos(drone.angle) * drone.radius;
      drone.y = owner.y + Math.sin(drone.angle) * drone.radius;
      const target = nearestEnemy(ctx, drone, 6);
      if (target && (drone.shootCd || 0) <= 0) {
        drone.shootCd = 0.4;
        G.shots.push({
          x: drone.x, y: drone.y,
          z0: (MAP.gz ? MAP.gz(drone.x, drone.y) : 0) + 0.5,
          vx: Math.cos(drone.angle) * 12,
          vy: Math.sin(drone.angle) * 12,
          dmg: drone.dmg, f: "p", life: 0.7, by: owner.id
        });
      }
    }
    if (drone.orderX != null) {
      const dx = drone.orderX - drone.x, dy = drone.orderY - drone.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.3) ctx.move(drone, dx / dist * 5 * dt, dy / dist * 5 * dt, 0.5, true);
    }
    drone.shootCd = Math.max(0, (drone.shootCd || 0) - dt);
  }
}

function updateClones(ctx, dt) {
  const { G, MAP, fx } = ctx;
  if (!G.clones) return;
  for (let i = G.clones.length - 1; i >= 0; i--) {
    const clone = G.clones[i];
    clone.life -= dt;
    if (clone.life <= 0 || clone.hp <= 0) {
      if (clone.type === "bait" && clone.hp <= 0) {
        damageEnemiesInRadius(ctx, clone.x, clone.y, 2.5, 40, clone.owner);
        fx(clone.x, clone.y, "EXPLOSÃO", "#ef4444");
      }
      G.clones.splice(i, 1);
      continue;
    }
    const owner = G.players.find(p => p.id === clone.owner);
    if (!owner || owner.mode !== "mecha") continue;

    if (clone.type === "bait") {
      const dx = clone.x - owner.x, dy = clone.y - owner.y;
      const dist = Math.hypot(dx, dy) || 1;
      clone.ang = Math.atan2(dy / dist, dx / dist);
      ctx.move(clone, Math.cos(clone.ang) * 4 * dt, Math.sin(clone.ang) * 4 * dt, 0.6, false);
      for (const enemy of G.enemies) {
        if (enemy.capturedBy || enemy.hp <= 0) continue;
        const edx = clone.x - enemy.x, edy = clone.y - enemy.y;
        const edist = Math.hypot(edx, edy) || 1;
        if (edist < 6) {
          enemy.x += edx / edist * 0.25;
          enemy.y += edy / edist * 0.25;
        }
      }
    } else if (owner.mechType === "Stinger" && owner.weaponConfigIndex === 1) {
      const dx = owner.x - clone.x, dy = owner.y - clone.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist > 2) ctx.move(clone, dx / dist * 5 * dt, dy / dist * 5 * dt, 0.6, false);
      clone.shootCd = Math.max(0, (clone.shootCd || 0) - dt);
    } else if (clone.type === "swarm") {
      const target = nearestEnemy(ctx, clone, 8);
      if (target) {
        clone.ang = Math.atan2(target.y - clone.y, target.x - clone.x);
        ctx.move(clone, Math.cos(clone.ang) * 4.5 * dt, Math.sin(clone.ang) * 4.5 * dt, 0.6, false);
        if ((clone.shootCd || 0) <= 0 && Math.hypot(target.x - clone.x, target.y - clone.y) < 5) {
          clone.shootCd = 0.5;
          G.shots.push({
            x: clone.x, y: clone.y,
            z0: (MAP.gz ? MAP.gz(clone.x, clone.y) : 0) + 0.5,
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

function updateShots(ctx, dt) {
  const { G, MAP } = ctx;
  G.shots = G.shots.filter(shot => {
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    if ((shot.life -= dt) <= 0) return false;

    if (!shot.ignoreTerrain && MAP.isSolid(Math.floor(shot.x), Math.floor(shot.y))) {
      if (shot.f === "bomb") splitBomb(ctx, shot);
      spawnShotImpact(ctx, shot.x, shot.y, shot.z0 ?? 0);
      return false;
    }

    if (shot.f === "bomb") {
      const enemy = G.enemies.find(item =>
        !item.capturedBy && Math.hypot(item.x - shot.x, item.y - shot.y) < item.w / 2 + 0.3);
      if (enemy) {
        splitBomb(ctx, shot);
        spawnShotImpact(ctx, shot.x, shot.y, shot.z0 ?? 0);
        return false;
      }
      return true;
    }

    if (shot.f === "p") {
      const block = G.blocks.find(item => item.hp > 0 && Math.hypot(item.x - shot.x, item.y - shot.y) < 0.8);
      if (block) {
        block.hp -= 1;
        spawnShotImpact(ctx, shot.x, shot.y, shot.z0 ?? 0);
        return false;
      }
      const enemyMech = (G.enemyMechs || []).find(item => item.hp > 0
        && Math.hypot(item.x - shot.x, item.y - shot.y) < 1.1);
      if (enemyMech) {
        enemyMech.hp -= shot.dmg;
        ctx.fx(enemyMech.x, enemyMech.y, Math.round(shot.dmg), "#fca5a5");
        spawnShotImpact(ctx, shot.x, shot.y, shot.z0 ?? 0);
        if (enemyMech.hp <= 0) killEnemyMech(ctx, enemyMech);
        if (shot.pierce > 0) { shot.pierce--; return true; }
        return false;
      }
      const enemy = G.enemies.find(item => !item.capturedBy && item.hp > 0
        && Math.hypot(item.x - shot.x, item.y - shot.y) < item.w / 2 + 0.25);
      if (enemy) {
        let hitDmg = shot.dmg;
        if (shot.tags?.watcherA) {
          const clustered = G.enemies.some(other => other !== enemy && other.hp > 0
            && Math.hypot(other.x - enemy.x, other.y - enemy.y) < 3);
          if (clustered) hitDmg = Math.round(hitDmg * 1.4);
        }
        if (shot.tags?.watcherCrowd) hitDmg = Math.round(hitDmg * 1.3);
        const wasAlive = enemy.hp > 0;
        damageEnemy(ctx, enemy, hitDmg, "#fde047", shot.by);
        if (shot.tags?.jugglerB) {
          enemy.jugglerHits = (enemy.jugglerHits || 0) + 1;
          if (enemy.jugglerHits >= 2) {
            enemy.jugglerHits = 0;
            const ang = Math.atan2(shot.vy, shot.vx);
            enemy.kx = (enemy.kx || 0) + Math.cos(ang) * 14;
            enemy.ky = (enemy.ky || 0) + Math.sin(ang) * 14;
          }
        }
        if (shot.tags?.chain) {
          let current = enemy, chainDmg = hitDmg;
          const visited = new Set([enemy]);
          for (let jump = 0; jump < 4; jump++) {
            const next = G.enemies
              .filter(other => !visited.has(other) && other.hp > 0
                && Math.hypot(other.x - current.x, other.y - current.y) < 4)
              .sort((a, b) => Math.hypot(a.x - current.x, a.y - current.y)
                - Math.hypot(b.x - current.x, b.y - current.y))[0];
            if (!next) break;
            visited.add(next);
            chainDmg = Math.round(chainDmg * 0.7);
            damageEnemy(ctx, next, chainDmg, "#67e8f9", shot.by);
            current = next;
          }
          if (shot.tags.chainY && wasAlive && enemy.hp <= 0) {
            const owner = G.players.find(item => item.id === shot.by);
            if (owner) owner.chainStacks = Math.min(25, (owner.chainStacks || 0) + 1);
          }
        }
        spawnShotImpact(ctx, shot.x, shot.y, shot.z0 ?? 0);
        if (shot.pierce > 0) {
          shot.pierce--;
          return true;
        }
        return false;
      }
    } else if (shot.f === "e") {
      const target = G._t.find(item => Math.hypot(item.x - shot.x, item.y - shot.y) < item.r + 0.2);
      if (target) {
        if (shot.aoe) {
          for (const t of G._t) {
            if (Math.hypot(t.x - shot.x, t.y - shot.y) <= shot.aoe + t.r) hurt(ctx, t, shot.dmg);
          }
          fx(shot.x, shot.y, "BOOM", "#ff8a2a");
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

function splitBomb(ctx, bomb) {
  const { G, fx } = ctx;
  for (const [dx, dy] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) {
    G.mines.push({ x: bomb.x + dx, y: bomb.y + dy, dmg: bomb.dmg, radius: 1.4, life: 12, armed: 0.4, by: bomb.by });
  }
  fx(bomb.x, bomb.y, "MINAS", "#fb923c");
}

function updateImpacts(ctx, dt) {
  if (!ctx.G.impacts) return;
  for (let i = ctx.G.impacts.length - 1; i >= 0; i--) {
    ctx.G.impacts[i].t -= dt;
    if (ctx.G.impacts[i].t <= 0) ctx.G.impacts.splice(i, 1);
  }
}

function updateMines(ctx, dt) {
  const { G } = ctx;
  for (let index = G.mines.length - 1; index >= 0; index--) {
    const mine = G.mines[index];
    mine.life -= dt;
    mine.armed -= dt;
    if (mine.life <= 0) {
      G.mines.splice(index, 1);
      continue;
    }
    if (mine.armed <= 0) {
      const enemy = G.enemies.find(item =>
        !item.capturedBy && Math.hypot(item.x - mine.x, item.y - mine.y) < mine.radius);
      if (enemy) {
        damageEnemiesInRadius(ctx, mine.x, mine.y, mine.radius, mine.dmg, mine.by);
        G.mines.splice(index, 1);
      }
    }
  }
}

function spawnShotImpact(ctx, x, y, z = 0) {
  const { G, MAP } = ctx;
  if (!G.impacts) G.impacts = [];
  const groundZ = MAP.gz ? MAP.gz(x, y) : 0;
  G.impacts.push({ x, y, z: Math.max(z, groundZ), t: 0.16, maxT: 0.16 });
}


function damageEnemy(ctx, enemy, amount, color = "#fde047", by = null) {
  const { Fish, fx, S } = ctx;
  if (!enemy || enemy.hp <= 0) return;
  if (enemy.pacified && by) {
    enemy.pacified = false;
    enemy.pacifiedBy = null;
  }

  const damage = S.dev.oneshot ? enemy.hp : amount;

  // sangramento por threshold
  if (damage > 0 && enemy.bleedThreshold > 0 && enemy.bleedAmount > 0) {
    const beforeHp = enemy.hp;
    const afterHp  = Math.max(0, enemy.hp - damage);
    const step     = enemy.maxHp * (enemy.bleedThreshold / 100);
    const beforeT  = Math.floor((enemy.maxHp - beforeHp) / step);
    const afterT   = Math.floor((enemy.maxHp - afterHp)  / step);
    const crossed  = afterT - beforeT;
    if (crossed > 0) {
      spawnBloodSplats(ctx, enemy, crossed * enemy.bleedAmount);
    }
  }

  Fish.hurt(enemy, damage, by);
  fx(enemy.x, enemy.y, Math.round(damage), color);
}



function damageEnemiesInRadius(ctx, x, y, radius, amount, by = null) {
  for (const enemy of ctx.G.enemies) {
    if (!enemy.capturedBy && Math.hypot(enemy.x - x, enemy.y - y) <= radius) {
      damageEnemy(ctx, enemy, amount, "#fde047", by);
    }
  }
}

function pushEnemiesFrom(ctx, x, y, radius, force, damage = 0, by = null) {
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

// ============== Loot, drops e upgrades ==============

function updateLoot(ctx, dt) {
  const { G, UPG, fx, say } = ctx;

  G.pickups = G.pickups.filter(pickup => {
    const collected = G.players.some(player => {
      const actor = player.mode === "mecha" ? player : player.pilot;
      return player.respawn <= 0 && Math.hypot(actor.x - pickup.x, actor.y - pickup.y) < 1.1;
    });
    if (collected) {
      onBlueprint(ctx, pickup.kind || "upgrade", pickup.size);
    }
    return !collected;
  });

  const magnetRadius = L(ctx, "magnet") ? 3 + L(ctx, "magnet") * 1.5 : 0;
  G.carcasses = G.carcasses.filter(carcass => {
    if (carcass.food <= 0) return false;
    for (const barge of G.barges) {
      const distance = Math.hypot(carcass.x - barge.x, carcass.y - barge.y) || 0.01;
      const edge = barge.size / 2;
      if (distance < edge + (carcass.by ? 1.4 : 0.9)) {
        const value = carcass.mat || 10;
        for (const player of G.players) player.inventory.mat += value;
        rollMobParts(ctx, carcass);
        for (const player of G.players) player.tow = towIds(player).filter(id => id !== carcass.id);
        say(`📦 Carcaça processada +${value} Mat`, "#6ee7b7");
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

export function rollMobParts(ctx, carcass) {
  const { G, Wep, say } = ctx;
  const rolls = carcass.elite ? 2 : 1; // elite: 1 garantida + 1 rolagem extra
  for (let i = 0; i < rolls; i++) {
    const guaranteed = carcass.elite && i === 0;
    if (!guaranteed && Math.random() >= 0.4) continue;
    const totalWeight = Wep.MOB_PARTS.reduce((sum, part) => sum + part.weight, 0);
    let roll = Math.random() * totalWeight;
    const part = Wep.MOB_PARTS.find(item => (roll -= item.weight) < 0) || Wep.MOB_PARTS[0];
    const color = Wep.MOB_COLORS.includes(carcass.type) ? carcass.type : "pink";
    const key = `${part.id}:${color}`;
    for (const player of G.players) {
      player.inventory.mobParts[key] = (player.inventory.mobParts[key] || 0) + 1;
    }
    say(`🦴 Parte obtida: ${part.name} (${color})`, "#fbbf24");
  }
}

export function onBlueprint(ctx, kind = "upgrade", size = "S") {
  const { G, UPG, Wep, say } = ctx;

  if (kind === "wild") {
    for (const player of G.players) player.inventory.wildDiag++;
    say("🌟 Diagrama Curinga obtido para todos!", "#fbbf24");
    return;
  }

  if (kind === "weapon") {
    const fragSize = Wep.DIAGRAM_FRAGMENTS[size] ? size : "S";
    const needed = Wep.DIAGRAM_FRAGMENTS[fragSize];
    for (const player of G.players) player.inventory.diagFragments[fragSize]++;
    // Cada jogador completa a própria coleção; o modelo liberado é o mesmo pra todos.
    const completers = G.players.filter(player =>
      player.inventory.diagFragments[fragSize] + player.inventory.wildDiag >= needed);
    if (!completers.length) {
      const best = Math.max(...G.players.map(player =>
        player.inventory.diagFragments[fragSize] + player.inventory.wildDiag));
      say(`⚪ Fragmento de diagrama ${fragSize}: ${Math.min(best, needed)}/${needed}`, "#e2e8f0");
      return;
    }
    const locked = Object.values(Wep.WEAPONS).filter(def =>
      def.size === fragSize &&
      G.players.some(player => !player.inventory.unlockedWeapons.includes(def.id)));
    if (!locked.length) {
      for (const player of completers) {
        player.inventory.diagFragments[fragSize] = 0;
        player.inventory.mat += 25;
      }
      say(`📘 Todos os modelos ${fragSize} já liberados: +25 Mat`);
      return;
    }
    const def = locked[Math.floor(Math.random() * locked.length)];
    for (const player of completers) {
      const fromFragments = Math.min(player.inventory.diagFragments[fragSize], needed);
      player.inventory.diagFragments[fragSize] -= fromFragments;
      player.inventory.wildDiag -= needed - fromFragments;
    }
    for (const player of G.players) {
      if (!player.inventory.unlockedWeapons.includes(def.id)) {
        player.inventory.unlockedWeapons.push(def.id);
      }
    }
    say(`🔓 Modelo liberado para todos: ${def.name} (${fragSize})!`, "#38bdf8");
    return;
  }

  const pool = UPG.filter(upgrade => !G.lvl[upgrade.id]);
  if (!pool.length) {
    for (const player of G.players) player.inventory.mat += 25;
    say("📘 Diagrama convertido em 25 Mat para todos");
    return;
  }
  let roll = Math.random() * pool.reduce((sum, upgrade) => sum + upgrade.w, 0);
  const upgrade = pool.find(item => (roll -= item.w) < 0) || pool[0];
  if (upgrade.parts) {
    G.parts[upgrade.id] = (G.parts[upgrade.id] || 0) + 1;
    if (G.parts[upgrade.id] >= upgrade.parts) {
      G.lvl[upgrade.id] = 1;
      say(`⭐ ${upgrade.name} desbloqueado!`, "#c084fc");
    } else {
      say(`🧩 Parte de ${upgrade.name} (${G.parts[upgrade.id]}/${upgrade.parts})`, "#c084fc");
    }
  } else {
    G.lvl[upgrade.id] = 1;
    say(`📘 ${upgrade.name} desbloqueado!`, "#c084fc");
  }
}

export function buy(ctx, id, buyer = ctx.G.players[0]) {
  const { G, UPG, say } = ctx;
  const upgrade = UPG.find(item => item.id === id);
  const level = G.lvl[id] || 0;
  if (!upgrade || !level || level >= upgrade.max || !buyer ||
      buyer.inventory.mat < upgrade.cost * level) return;
  buyer.inventory.mat -= upgrade.cost * level;
  G.lvl[id] = level + 1;
  if (id === "hull") G.players.forEach(player => player.hp += 40);
  if (id === "barge") G.barges.forEach(barge => barge.hp += 100);
  say(`⬆️ ${upgrade.name} Nv.${level + 1}`, "#7dd3fc");
}

export function craftWeapon(ctx, player, weaponId, configIndex = player.weaponConfigIndex || 0) {
  const { G, Wep, MECHS, say } = ctx;
  const def = Wep.WEAPONS[weaponId];
  if (!def) return false;
  if (!player.inventory.unlockedWeapons.includes(weaponId)) {
    say(`🔒 Modelo não liberado: ${def.name}`, "#f87171");
    return false;
  }
  const config = (MECHS[player.mechType] || MECHS.Watcher).configs[configIndex];
  const loadout = player.loadouts[configIndex] || (player.loadouts[configIndex] = []);
  if (!config || !Wep.canFitWeapons([...loadout.map(w => w.id), weaponId], config)) {
    say(`❌ ${def.name} não cabe na configuração ${config?.letter || "?"}`, "#f87171");
    return false;
  }
  const recipe = Wep.weaponRecipe(def);
  if (player.inventory.mat < recipe.mat) {
    say(`❌ Mat insuficiente para ${def.name}: precisa de ${recipe.mat}`, "#f87171");
    return false;
  }
  // Planeja o consumo de partes antes de gastar qualquer coisa.
  const plan = [];
  for (const need of recipe.parts) {
    let remaining = need.qty;
    const colors = need.color ? [need.color] : Wep.MOB_COLORS;
    for (const color of colors) {
      if (!remaining) break;
      const key = `${need.part}:${color}`;
      const take = Math.min(player.inventory.mobParts[key] || 0, remaining);
      if (take > 0) { plan.push([key, take]); remaining -= take; }
    }
    if (remaining > 0) {
      say(`❌ Partes insuficientes para ${def.name}: ${need.part}${need.color ? ` (${need.color})` : ""}`, "#f87171");
      return false;
    }
  }
  player.inventory.mat -= recipe.mat;
  for (const [key, take] of plan) player.inventory.mobParts[key] -= take;
  loadout.push(Wep.createWeaponInstance(weaponId));
  player.craftedWeapons.push(weaponId);
  say(`🛠️ ${def.name} fabricada na configuração ${config.letter}! (-${recipe.mat} Mat)`, "#38bdf8");
  return true;
}

// ============== Cultivo fértil ==============
const WEAPON_WEIGHT = { S: 0.5, M: 1, L: 2, X: 4 };
export function cropRequirement(G, Wep) {
  const upgrades = Object.values(G.lvl).reduce((sum, level) => sum + level, 0);
  const weight = G.players.reduce((sum, player) =>
    sum + player.loadouts.flat().reduce((acc, weapon) =>
      acc + (WEAPON_WEIGHT[Wep.WEAPONS[weapon.id]?.size] || 0), 0), 0);
  return Math.ceil(10 + upgrades + weight / 2);
}

function spawnFertileArea(ctx) {
  const { G, MAP, say } = ctx;
  for (let attempt = 0; attempt < 40; attempt++) {
    const x = 6 + Math.random() * (MAP.w - 12);
    const y = 6 + Math.random() * (MAP.h - 12);
    if (G.barges.some(barge => Math.hypot(barge.x - x, barge.y - y) < 14)) continue;
    if (ctx.blocked(x, y, 2, false, 0)) continue;
    const kind = Math.random() < 0.3 ? "dome" : "dome_small";
    G.fertile.area = {
      x, y, kind, state: "dome", furrows: [], plowedBy: [],
      required: 0, timer: 0, grace: 0, spawned: 0, kills: 0, readyAnnounced: 0,
      maxFurrows: kind === "dome" ? 3 + (Math.random() * 3 | 0) : 0
    };
    say("🌱 Uma área de crescimento fértil brotou no mapa!", "#6ee7b7");
    return;
  }
}

function plowFertile(ctx, player) {
  const { G, Wep, say } = ctx;
  const area = G.fertile.area;
  if (!area || area.state === "mature") return;
  if (Math.hypot(player.pilot.x - area.x, player.pilot.y - area.y) > 3) return;
  if (area.plowedBy.includes(player.id)) return;

  let count;
  if (area.kind === "dome_small") count = 1 + (Math.random() * 2 | 0);
  else count = Math.max(0, area.maxFurrows - area.furrows.length);
  if (!count) return;
  area.plowedBy.push(player.id);

  if (!area.required) area.required = cropRequirement(G, Wep);
  for (let i = 0; i < count; i++) {
    const row = area.furrows.length;
    const tiles = [-1, 0, 1].map(offset => ({
      x: area.x + offset, y: area.y + row * 1.2, hp: 20000, maxHp: 20000
    }));
    area.furrows.push({ tiles, fed: 0, matGenerated: 0, partsWould: 0, destroyed: false, tier: null });
    area.timer += area.required * 3;
  }
  if (area.state === "dome") {
    area.state = "feeding";
    say("🚜 Cultivo iniciado! Os mobs esqueceram a barcaça...", "#6ee7b7");
  } else {
    say("🚜 Mais furrows arados!", "#6ee7b7");
  }
}

function feedCrop(ctx, carcass) {
  const { G, say } = ctx;
  const area = G.fertile.area;
  const alive = area.furrows.filter(furrow => !furrow.destroyed);
  const target = alive.find(furrow => furrow.fed < area.required)
    || alive.find(furrow => furrow.fed < area.required * 2);
  if (!target) return false;
  const mul = carcass.elite ? Math.max(1, carcass.mul || 1) : 1;
  target.fed += mul;
  target.carcasses = (target.carcasses || 0) + mul;
  target.matGenerated += (carcass.mat || 10) * mul;
  if (carcass.elite) target.partsWould += mul;
  else if (Math.random() < 0.4) target.partsWould++;
  const ready = alive.filter(furrow => furrow.fed >= area.required).length;
  if (ready > area.readyAnnounced) {
    area.readyAnnounced = ready;
    say(ready === 1 ? "🌱 Um cultivo pronto!" : ready === 2 ? "🌱 Outro cultivo pronto!" : "🌱 Mais um cultivo pronto!", "#6ee7b7");
  }
  return true;
}

function checkCropDestroyed(ctx) {
  const { G, say } = ctx;
  const area = G.fertile.area;
  if (!area || !area.furrows.length) return;
  if (!area.furrows.every(furrow => furrow.destroyed)) return;
  say("💀 Todos os cultivos caíram! Os mobs fogem e a onda recomeça.", "#f87171");
  for (const enemy of G.enemies) { enemy.state = "gone"; enemy.provoked = null; }
  G.fertile.area = null;
  G.fertile.nextWave = G.wave + 3 + (1 + (Math.random() * 5 | 0));
  G.phase = "combat";
  G.spawnT = 3;
  G.toSpawn = Math.round((4 + G.wave * 2) * (0.6 + 0.4 * G.players.length));
}

function tierOf(area, furrow) {
  return furrow.fed >= area.required * 2 ? "over"
    : furrow.fed >= area.required ? "enough"
    : furrow.fed >= area.required / 2 ? "little" : "insufficient";
}

function finishFeeding(ctx) {
  const { G, say } = ctx;
  const area = G.fertile.area;
  let notWell = 0, overfed = 0;
  for (const furrow of area.furrows) {
    if (furrow.destroyed) continue;
    furrow.tier = tierOf(area, furrow);
    if (furrow.tier === "little" || furrow.tier === "insufficient") notWell++;
    if (furrow.tier === "over") overfed++;
  }
  if (overfed) say(`🌾 Sobralimentação! ${overfed} cultivo(s) transbordando de vida...`, "#fbbf24");
  if (notWell) say(`🥀 ${notWell} cultivo(s) não foram bem alimentados.`, "#fca5a5");
  // Janela silenciosa: quem quiser pode mexer e propor outra distribuição.
  area.state = "organize";
  area.timer = 20;
  area.proposal = null;
  area.approvals = [];
}

// Redistribuições possíveis do total alimentado entre os furrows vivos.
function cropProposals(area) {
  const alive = area.furrows.filter(furrow => !furrow.destroyed);
  const total = alive.reduce((sum, furrow) => sum + furrow.fed, 0);
  const req = area.required;
  const proposals = [];
  // Concentrar: um no dobro, resto com pouco (metade), sobra no primeiro.
  if (alive.length > 1 && total >= req * 2) {
    const dist = alive.map((_, i) => i === 0 ? req * 2 : Math.floor(req / 2));
    let rest = total - dist.reduce((a, b) => a + b, 0);
    if (rest >= 0) { dist[0] += rest; proposals.push(dist); }
  }
  // Igualar todos.
  const each = Math.floor(total / alive.length);
  proposals.push(alive.map((_, i) => each + (i === 0 ? total - each * alive.length : 0)));
  return proposals;
}

function organizeCrop(ctx, player) {
  const { G } = ctx;
  const area = G.fertile.area;
  if (!area || area.state !== "organize") return;
  if (Math.hypot(player.pilot.x - area.x, player.pilot.y - area.y) > 4) return;
  const proposals = cropProposals(area);
  if (!area.proposal) {
    area.proposal = proposals[0];
    area.approvals = [player.id];
  } else if (!area.approvals.includes(player.id)) {
    area.approvals.push(player.id);
  } else {
    // Quem já aprovou e mexe de novo troca a proposta e zera os votos.
    const index = proposals.findIndex(dist =>
      JSON.stringify(dist) === JSON.stringify(area.proposal));
    area.proposal = proposals[(index + 1) % proposals.length];
    area.approvals = [player.id];
  }
  if (G.players.every(item => area.approvals.includes(item.id))) {
    const alive = area.furrows.filter(furrow => !furrow.destroyed);
    alive.forEach((furrow, i) => {
      const ratio = furrow.fed ? area.proposal[i] / furrow.fed : 0;
      furrow.matGenerated *= ratio;
      furrow.partsWould *= ratio;
      furrow.carcasses = area.proposal[i];
      furrow.fed = area.proposal[i];
      furrow.tier = tierOf(area, furrow);
    });
    area.proposal = null;
    area.approvals = [];
    startMaturing(ctx);
  }
}

function startMaturing(ctx) {
  const { G, say } = ctx;
  const area = G.fertile.area;
  const alive = area.furrows.filter(furrow => !furrow.destroyed);
  const groupTime = area.required * 3 * Math.max(1, alive.length);
  const worst = alive.some(furrow => furrow.tier === "over") ? "over"
    : alive.some(furrow => furrow.tier === "enough") ? "enough" : "little";
  area.state = "maturing";
  area.mechCalled = false;
  area.matureStage = worst === "over" ? 2 : 1;
  area.timer = worst === "little" ? groupTime : groupTime * 2;
  say("🌿 O cultivo está maturando. Defendam os furrows!", "#7dd3fc");
}

function harvestCrop(ctx, player) {
  const { G, Wep, say } = ctx;
  const area = G.fertile.area;
  if (!area || area.state !== "ready") return;
  const furrow = area.furrows.find(item => !item.destroyed && !item.harvested
    && item.tier !== "insufficient"
    && item.tiles.some(tile => tile.hp > 0 &&
      Math.hypot(tile.x - player.pilot.x, tile.y - player.pilot.y) < 2.2));
  if (!furrow) return;
  furrow.harvested = true;

  const formulas = {
    little: { base: 1, mul: 2, matDiv: 5, carcDiv: 7, planetary: "rude" },
    enough: { base: 5, mul: 2.3, matDiv: 9, carcDiv: 5, planetary: "normal" },
    over: { base: 20, mul: 3, matDiv: 7, carcDiv: 3, planetary: "special" }
  };
  const formula = formulas[furrow.tier] || formulas.little;
  const partsCount = Math.floor((formula.base + furrow.partsWould) * formula.mul
    + furrow.matGenerated / formula.matDiv);
  const planetaryCount = Math.floor((furrow.carcasses || furrow.fed) / formula.carcDiv);

  for (let i = 0; i < partsCount; i++) {
    const totalWeight = Wep.MOB_PARTS.reduce((sum, part) => sum + part.weight, 0);
    let roll = Math.random() * totalWeight;
    const part = Wep.MOB_PARTS.find(item => (roll -= item.weight) < 0) || Wep.MOB_PARTS[0];
    const color = Wep.MOB_COLORS[Math.random() * Wep.MOB_COLORS.length | 0];
    const key = `${part.id}:${color}`;
    for (const item of G.players) {
      item.inventory.mobParts[key] = (item.inventory.mobParts[key] || 0) + 1;
    }
  }
  for (const item of G.players) {
    item.inventory.planetary[formula.planetary] += planetaryCount;
  }
  say(`🌾 Colheita! +${partsCount} partes e +${planetaryCount} matéria-prima planetária para todos.`, "#6ee7b7");

  if (area.furrows.every(item => item.destroyed || item.harvested || item.tier === "insufficient")) {
    G.fertile.area = null;
    G.fertile.nextWave = G.wave + 3 + (1 + (Math.random() * 5 | 0));
  }
}

function updateCrop(ctx, dt) {
  const { G } = ctx;
  const area = G.fertile.area;
  if (!area || !["feeding", "grace", "organize", "maturing"].includes(area.state)) return;

  // Carcaças rebocadas até um furrow alimentam em segredo (sem Mat/partes).
  for (const player of G.players) {
    const actor = player.mode === "mecha" ? player : player.pilot;
    const near = area.furrows.some(furrow => !furrow.destroyed &&
      furrow.tiles.some(tile => tile.hp > 0 &&
        Math.hypot(tile.x - actor.x, tile.y - actor.y) < 2.2));
    if (!near) continue;
    for (const id of [...towIds(player)]) {
      const carcass = G.carcasses.find(item => item.id === id);
      if (carcass && feedCrop(ctx, carcass)) {
        G.carcasses = G.carcasses.filter(item => item.id !== id);
        player.tow = towIds(player).filter(item => item !== id);
      }
    }
  }

  if (area.state === "feeding") {
    area.timer -= dt;
    // Spawn garantido: o bastante pra alimentar todos; matando rápido, vem mais.
    const alive = area.furrows.filter(furrow => !furrow.destroyed).length;
    const needTotal = area.required * alive;
    const overTotal = needTotal * 2 + 5;
    const elapsedTarget = Math.min(overTotal,
      needTotal + Math.max(0, area.kills - needTotal * 0.5));
    area.spawnT = (area.spawnT || 0) - dt;
    if (area.spawned < elapsedTarget && area.spawnT <= 0 && G.enemies.length < 40) {
      spawnEnemy(ctx, null, { x: area.x + (Math.random() - 0.5) * 24, y: area.y + (Math.random() - 0.5) * 24 });
      area.spawned++;
      area.spawnT = 0.8;
    }
    if (area.timer <= 0) {
      area.state = "grace";
      area.grace = 30;
      ctx.say("🌱 Os mobs pararam de vir. Recolham as carcaças!", "#7dd3fc");
    }
  } else if (area.state === "grace") {
    if ((area.grace -= dt) <= 0) finishFeeding(ctx);
  } else if (area.state === "organize") {
    if ((area.timer -= dt) <= 0) startMaturing(ctx);
  } else if (area.state === "maturing") {
    area.timer -= dt;
    area.spawnT = (area.spawnT || 0) - dt;
    if (area.spawnT <= 0 && G.enemies.length < 40) {
      spawnEnemy(ctx, null, { x: area.x + (Math.random() - 0.5) * 24, y: area.y + (Math.random() - 0.5) * 24 });
      area.spawnT = 1.2;
    }
    const bestTier = area.furrows.some(furrow => !furrow.destroyed && furrow.tier === "over") ? "over"
      : area.furrows.some(furrow => !furrow.destroyed && furrow.tier === "enough") ? "enough" : "little";
    if (!area.mechCalled && area.timer < 15 && bestTier !== "little") {
      area.mechCalled = true;
      const count = Math.max(1, Math.ceil(G.players.length / 2));
      for (let i = 0; i < count; i++) spawnEnemyMech(ctx);
    }
    if (area.timer <= 0) {
      if (area.matureStage > 1) {
        area.matureStage--;
        const alive = area.furrows.filter(furrow => !furrow.destroyed).length;
        area.timer = area.required * 3 * Math.max(1, alive) * 2;
        area.mechCalled = true;
        const count = Math.max(1, Math.ceil(G.players.length / 2));
        for (let i = 0; i < count; i++) spawnEnemyMech(ctx);
        for (let i = 0; i < count; i++) spawnEnemyMech(ctx, { skill1: i === 0 });
        ctx.say("🌿 O cultivo pede mais tempo... e mais monstros vêm.", "#fbbf24");
      } else {
        area.state = "ready";
        ctx.say("🌾 Cultivo pronto para colher! Saiam dos mechas.", "#6ee7b7");
      }
    }
  }
}

function offerFruit(ctx, player) {
  const { G, MAP, say } = ctx;
  const offerings = player.upgrades?.offerings || {};
  const quality = ["raro", "perfeito", "podre"].find(item => offerings[item] > 0);
  if (!quality) return;
  const tile = MAP.layers[0]?.[Math.floor(player.pilot.y)]?.[Math.floor(player.pilot.x)];
  const nearWater = tile && String(tile.base).includes("water");
  if (!nearWater) return;
  offerings[quality]--;
  const count = { podre: 4, perfeito: 8, raro: 14 }[quality];
  for (let i = 0; i < count; i++) {
    spawnEnemy(ctx, null, { x: player.pilot.x + (Math.random() - 0.5) * 18,
      y: player.pilot.y + (Math.random() - 0.5) * 18 });
  }
  say(`🍎 Oferenda aceita! ${count} mobs famintos se aproximam...`, "#fbbf24");
}

// ============== Mechas inimigos do cultivo ==============
const BASIC_WEAPON = { S: "blaster-a", M: "blaster-d", L: "blaster-h", X: "blaster-n" };
export function enemyMechLoadout(mechType, MECHS) {
  const config = MECHS[mechType].configs[0];
  const order = ["S", "M", "L", "X"];
  const best = config.weaponSize.slice().sort((a, b) => order.indexOf(b) - order.indexOf(a))[0];
  const composition = config.compositions
    ? config.compositions.slice().sort((a, b) =>
        order.indexOf(b.weaponSize[0]) - order.indexOf(a.weaponSize[0]))[0]
    : config;
  const size = composition.weaponSize.includes(best) ? best : composition.weaponSize[0];
  return Array.from({ length: composition.slots }, () => BASIC_WEAPON[size]);
}

export function spawnEnemyMech(ctx, { skill1 = false } = {}) {
  const { G, MECHS, Wep, say } = ctx;
  const types = Object.keys(MECHS);
  const mechType = types[Math.random() * types.length | 0];
  const stats = MECHS[mechType];
  const area = G.fertile.area;
  const angle = Math.random() * Math.PI * 2;
  const mech = {
    id: G.nid++, mechType, skill1,
    x: (area?.x ?? 30) + Math.cos(angle) * 16,
    y: (area?.y ?? 30) + Math.sin(angle) * 16,
    hp: stats.hp, maxHp: stats.hp, aim: 0, cd: 1, skillCd: 6,
    weapons: enemyMechLoadout(mechType, MECHS).map(id => Wep.createWeaponInstance(id))
  };
  ctx.fixPos(mech, 1.2);
  G.enemyMechs.push(mech);
  say(`🤖 Um mecha inimigo ${mechType} foi atraído pelo cultivo!`, "#f87171");
  return mech;
}

function killEnemyMech(ctx, mech) {
  const { G, say } = ctx;
  G.enemyMechs = G.enemyMechs.filter(item => item !== mech);
  const normal = 2 + (Math.random() * 3 | 0); // até 4
  for (let i = 0; i < normal; i++) {
    const size = ["S", "M", "L"][Math.random() * 3 | 0];
    G.pickups.push({ id: G.nid++, x: mech.x + (Math.random() - 0.5) * 2,
      y: mech.y + (Math.random() - 0.5) * 2, kind: "weapon", size });
  }
  const xCount = 1 + (Math.random() * 2 | 0);
  for (let i = 0; i < xCount; i++) {
    G.pickups.push({ id: G.nid++, x: mech.x + (Math.random() - 0.5) * 2,
      y: mech.y + (Math.random() - 0.5) * 2, kind: "weapon", size: "X" });
  }
  say(`💥 Mecha inimigo destruído! Diagramas no chão, incluindo ${xCount} X!`, "#fbbf24");
}

function updateEnemyMechs(ctx, dt) {
  const { G, MECHS, Wep } = ctx;
  for (const mech of G.enemyMechs || []) {
    const stats = MECHS[mech.mechType];
    const targets = G.players.filter(player => player.mode === "mecha" && player.respawn <= 0 && !player.wreck);
    const target = targets.sort((a, b) =>
      Math.hypot(a.x - mech.x, a.y - mech.y) - Math.hypot(b.x - mech.x, b.y - mech.y))[0];
    if (!target) continue;
    const dx = target.x - mech.x, dy = target.y - mech.y;
    const dist = Math.hypot(dx, dy) || 1;
    mech.aim = Math.atan2(dy, dx);
    const ideal = 7;
    if (dist > ideal + 1) ctx.move(mech, dx / dist * stats.speed * dt, dy / dist * stats.speed * dt);
    else if (dist < ideal - 2) ctx.move(mech, -dx / dist * stats.speed * 0.7 * dt, -dy / dist * stats.speed * 0.7 * dt);
    ctx.fixPos(mech, 1.2);

    mech.cd -= dt;
    if (mech.cd <= 0 && dist < 14) {
      for (const weapon of mech.weapons) {
        const def = Wep.WEAPONS[weapon.id];
        const count = def.count || 1;
        for (let i = 0; i < count; i++) {
          const spread = count > 1 ? (i / (count - 1) - 0.5) * (def.spreadAngle || 0.3) : 0;
          const ang = mech.aim + spread;
          G.shots.push({
            x: mech.x, y: mech.y,
            vx: Math.cos(ang) * def.spd, vy: Math.sin(ang) * def.spd,
            dmg: def.dmg, life: def.range || 1.2, f: "e",
            aoe: def.aoe || 0, sprite: def.bulletSprite
          });
        }
      }
      const slowest = Math.max(...mech.weapons.map(w => Wep.WEAPONS[w.id].fireRate));
      mech.cd = Math.max(0.35, slowest);
    }

    if (mech.skill1 && (mech.skillCd -= dt) <= 0 && dist < 10) {
      // Skill 1 genérica: rajada circular.
      for (let i = 0; i < 12; i++) {
        const ang = i / 12 * Math.PI * 2;
        G.shots.push({ x: mech.x, y: mech.y, vx: Math.cos(ang) * 12, vy: Math.sin(ang) * 12,
          dmg: 25, life: 0.9, f: "e", sprite: "sprites/effects/laserBlue02.png" });
      }
      mech.skillCd = 8;
      ctx.say(`⚡ O mecha inimigo ${mech.mechType} usou a skill 1!`, "#c084fc");
    }
  }
}

// ============== Ondas e votação ==============

export function spawnEnemy(ctx, type = null, at = null) {
  const { G, MAP, Fish } = ctx;
  const barge = G.barges[Math.random() * G.barges.length | 0];
  Fish.spawnWaveEnemy({
    wave: G.wave,
    at,
    anchor: barge,
    map: MAP,
    isBlocked: ctx.blocked,
    fixPos: ctx.fixPos,
    forcedType: type
  });
}

function startWave(ctx, number) {
  const { G, say } = ctx;
  G.wave = number;
  G.phase = "combat";
  G.spawnT = 1;
  G.toSpawn = Math.round((4 + number * 2) * (0.6 + 0.4 * G.players.length));
  say(`⚠️ Onda ${number} iniciada!`, "#fbbf24");
  if (number >= G.fertile.nextWave && !G.fertile.area) spawnFertileArea(ctx);
}

function updateWaves(ctx, dt) {
  const { G, say } = ctx;
  if (G.phase === "prep") {
    if ((G.timer -= dt) <= 0) startWave(ctx, G.wave + 1);
  } else if (G.phase === "combat") {
    if (G.toSpawn > 0 && (G.spawnT -= dt) <= 0) {
      spawnEnemy(ctx);
      G.toSpawn--;
      G.spawnT = Math.max(0.35, 1.25 - G.wave * 0.05);
    }
    if (G.toSpawn === 0 && !G.enemies.length) {
      if (G.wave % 3 === 0) {
        G.phase = "vote";
        G.timer = 45;
        G.votes = {};
        say("🗳️ Pausa longa: votem para ficar ou extrair", "#fbbf24");
      } else {
        G.phase = "prep";
        G.timer = 6;
        say(`✅ Onda ${G.wave} limpa`, "#6ee7b7");
      }
    }
  } else if (G.phase === "vote" && (G.timer -= dt) <= 0) {
    endVote(ctx);
  }
}

export function unequipWeapon(ctx, player, configIndex, slotIndex) {
  const loadout = player.loadouts[configIndex];
  if (!loadout || !loadout[slotIndex]) return false;
  loadout.splice(slotIndex, 1);
  return true;
}

export function handleVote(ctx, id, choice) {
  const { G, Net, say } = ctx;
  if (!G || G.phase !== "vote") return;
  if (choice === "leave") {
    if (id === ctx.S.myId) return hostEnd(ctx);
    const player = G.players.find(item => item.id === id);
    if (!player) return;
    dropTow(ctx, player);
    G.players = G.players.filter(item => item !== player);
    Net.sendTo(id, { t: "extracted", inventory: player.inventory, craftedWeapons: player.craftedWeapons });
    say(`🚀 ${player.name} extraiu`, "#fbbf24");
  } else G.votes[id] = "stay";
  if (G.players.every(player => G.votes[player.id])) endVote(ctx);
}

export function endVote(ctx) {
  const { G, say } = ctx;
  G.phase = "prep";
  G.timer = 4;
  say("Todos ficaram. Próxima onda!", "#7dd3fc");
}

export function hostEnd(ctx) {
  const { G, Net, extracted, say, S } = ctx;
  if (!G || G.ending) return;
  G.ending = true;
  say("⚠️ O host está encerrando a partida. Fim em 5s, o loot será dividido.", "#fbbf24");
  Net.broadcast({ t: "hostEnding" });

  setTimeout(() => {
    G.players.forEach(player => {
      if (player.id !== S.myId) {
        Net.sendTo(player.id, { t: "extracted", inventory: player.inventory, craftedWeapons: player.craftedWeapons });
      }
    });
    G.over = true;
    const host = G.players.find(player => player.id === S.myId);
    extracted({ inventory: host?.inventory, craftedWeapons: host?.craftedWeapons });
  }, S.online ? 5000 : 0);
}

export function gameOver(ctx) {
  const { G, Net, showEnd } = ctx;
  if (G.over) return;
  G.over = true;
  const message = { t: "end", title: "💀 Barcaça destruída", desc: `Loot da expedição perdido. Ondas: ${G.wave}` };
  // Derrota: diagramas e armas fabricadas vêm junto; Mat e partes se perdem.
  G.players.forEach(player => {
    if (player.id !== ctx.S.myId) {
      Net.sendTo(player.id, { ...message, inventory: player.inventory,
        craftedWeapons: player.craftedWeapons, defeat: true });
    }
  });
  const host = G.players.find(player => player.id === ctx.S.myId);
  if (host) ctx.saveInventory?.(host.inventory, host.craftedWeapons, true);
  showEnd(message.title, message.desc);
}

// ============== Utilidades internas ==============

function hurt(ctx, target, amount) {
  const { G, S, fx, say } = ctx;
  if (target.k !== "barge" && S.dev.god) return;
  fx(target.x, target.y, Math.round(amount), "#fca5a5");
  if (target.k === "barge") {
    target.ref.hp -= amount;
    if (target.ref.hp <= 0) gameOver(ctx);
    return;
  }
  if (target.k === "furrow") {
    target.ref.hp -= amount;
    if (target.furrow.tiles.every(tile => tile.hp <= 0) && !target.furrow.destroyed) {
      target.furrow.destroyed = true;
      say("🥀 Um cultivo foi devorado...", "#f87171");
      checkCropDestroyed(ctx);
    }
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
      dropTow(ctx, player);
      Object.assign(player.pilot, { x: player.x, y: player.y + 1.2 });
      ctx.fixPos(player.pilot, ctx.PW);
      say(`💥 Mecha de ${player.name} destruído! Reinicia em 12s`, "#f87171");
    }
  } else {
    if (player.respawn > 0) return;
    player.pilot.hp -= amount;
    if (player.pilot.hp <= 0) {
      player.respawn = 8;
      say(`☠️ ${player.name} caiu. Renasce na barcaça em 8s`, "#f87171");
    }
  }
}

function towIds(player) {
  if (Array.isArray(player.tow)) return player.tow;
  return player.tow == null ? [] : [player.tow];
}

function dropTow(ctx, player) {
  for (const id of towIds(player)) {
    const carcass = ctx.G.carcasses.find(item => item.id === id);
    if (carcass) carcass.by = null;
  }
  player.tow = [];
}

// ============== Sincronização (pack) ==============

const r2 = number => Math.round(number * 100) / 100;

export function pack(ctx) {
  const { G, MAP } = ctx;
  return {
    t: "state",
    wave: G.wave,
    phase: G.phase,
    timer: G.timer,
    left: G.toSpawn + G.enemies.length,
    loot: G.loot,
    lvl: G.lvl,
    parts: G.parts,
    votes: G.votes,
    players: G.players.map(player => ({
      id: player.id,
      name: player.name,
      color: player.color,
      base: player.base,
      mechType: player.mechType,
      mode: player.mode,
      x: r2(player.x),
      y: r2(player.y),
      z: r2(player.z),
      aim: r2(player.aim),
      hp: Math.round(player.hp),
      maxHp: player.maxHp,
      wreck: player.wreck,
      respawn: player.respawn,
      specialCd: player.specialCd,
      special2Cd: player.special2Cd,
      captured: player.captured,
      grown: !!player.grown,
      weaponConfigIndex: player.weaponConfigIndex || 0,
      chainStacks: player.chainStacks || 0,
      pilot: { x: r2(player.pilot.x), y: r2(player.pilot.y), z: player.pilot.z || 0, hp: Math.round(player.pilot.hp),
        ang: r2(player.pilot.ang || 0), moving: !!player.pilot.moving },
      tow: towIds(player),
      weapons: activeWeapons(player).map(w => ({
        id: w.id,
        ammo: w.ammo,
        maxAmmo: w.maxAmmo,
        reloading: w.reloading
      })),
      loadouts: (player.loadouts || []).map(loadout => loadout.map(w => w.id)),
      unlockedBlueprints: player.inventory.unlockedWeapons, inventory: player.inventory
    })),

    enemies: G.enemies.map(enemy => ({
      id: enemy.id,
      type: enemy.type,
      elite: enemy.elite,
      face: enemy.face,
      x: r2(enemy.x),
      y: r2(enemy.y),
      w: enemy.w,
      hp: Math.round(enemy.hp),
      maxHp: Math.round(enemy.maxHp),
      capturedBy: enemy.capturedBy,
      pacified: !!enemy.pacified
    })),

    enemyMechs: (G.enemyMechs || []).map(mech => ({
      id: mech.id, mechType: mech.mechType, x: r2(mech.x), y: r2(mech.y),
      aim: r2(mech.aim), hp: Math.round(mech.hp), maxHp: mech.maxHp, skill1: mech.skill1
    })),
    drones: G.drones.map(d => ({
      id: d.id,
      owner: d.owner,
      x: d.x, y: d.y,
      hp: d.hp, maxHp: d.maxHp,
      color: d.color,
      sprite: d.sprite,
      fury: d.fury
    })),

    clones: (G.clones || []).map(c => ({
      id: c.id, owner: c.owner, x: r2(c.x), y: r2(c.y),
      hp: Math.round(c.hp), maxHp: Math.round(c.maxHp), color: c.color, type: c.type
    })),

    shots: G.shots.map(shot => ({
      x: r2(shot.x),
      y: r2(shot.y),
      z0: shot.z0 ?? 0,
      ang: Math.atan2(shot.vy, shot.vx),
      f: shot.f,
      aoe: shot.aoe ? 1 : 0,
      sprite: shot.sprite || null
    })),

    impacts: (G.impacts || []).map(imp => ({
      x: r2(imp.x),
      y: r2(imp.y),
      z: imp.z ?? 0,
      stage: imp.t > imp.maxT * 0.5 ? 8 : 9
    })),

    carcasses: G.carcasses.map(c => ({
      id: c.id,
      type: c.type,
      elite: c.elite,
      x: r2(c.x),
      y: r2(c.y)
    })),

    pickups: G.pickups.map(p => ({
      x: r2(p.x),
      y: r2(p.y),
      kind: p.kind || "upgrade"
    })),

    fertile: G.fertile.area ? {
      x: G.fertile.area.x, y: G.fertile.area.y, kind: G.fertile.area.kind,
      state: G.fertile.area.state,
      timer: Math.ceil(G.fertile.area.state === "grace" ? G.fertile.area.grace : G.fertile.area.timer || 0),
      furrows: G.fertile.area.furrows.map(furrow => ({
        destroyed: furrow.destroyed, tier: furrow.tier, harvested: !!furrow.harvested,
        tiles: furrow.tiles.map(tile => ({ x: tile.x, y: tile.y, hp: Math.max(0, Math.round(tile.hp)), maxHp: tile.maxHp }))
      }))
    } : null,
    blocks: G.blocks.map(b => ({ x: b.x, y: b.y, hp: b.hp })),
    mines: G.mines.map(m => ({ x: m.x, y: m.y, life: m.life })),
    barges: G.barges.map(b => ({ x: b.x, y: b.y, hp: Math.round(b.hp), maxHp: b.maxHp, size: b.size })),

    splats: (G.splats || []).map(s => ({
      x: r2(s.x),
      y: r2(s.y),
      z: s.z ?? 0,
      sprite: s.sprite,
      color: s.color,
      angle: r2(s.angle),
      scale: r2(s.scale),
      life: r2(s.life),
      maxLife: s.maxLife,
      flip: s.flip ? 1 : 0
    })),

    fx: G.fx
  };
}

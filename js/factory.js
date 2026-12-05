import { MECHS } from "./mechs.js";
import { dist } from "./utils.js";

let nextMechId = 1;

export function createFactory() {
  return {
    // mechas estacionados/disponíveis no mapa
    available: [],
    // mechas destruídos sendo rebocados
    towing: []
  };
}

export function spawnMech(factory, type, x, y, ownerId = null) {
  const def = MECHS[type];
  if (!def) return null;
  const mech = {
    id: `mech_${nextMechId++}`,
    type,
    ownerId,
    x,
    y,
    hp: def.hp,
    maxHp: def.hp,
    active: false, // true se o jogador está dentro
    destroyed: false
  };
  factory.available.push(mech);
  return mech;
}

export function enterMech(player, factory, mechId) {
  // guarda o mecha atual do jogador, se houver
  if (player.mech) {
    player.mech.active = false;
    player.mech.x = player.x;
    player.mech.y = player.y;
    factory.available.push(player.mech);
  }

  const idx = factory.available.findIndex(m => m.id === mechId && !m.destroyed);
  if (idx < 0) return false;

  const mech = factory.available.splice(idx, 1)[0];
  mech.active = true;
  player.mech = mech;
  player.mechType = mech.type;
  player.inMech = true;
  player.x = mech.x;
  player.y = mech.y;
  return true;
}

export function exitMech(player, factory) {
  if (!player.mech) return;
  player.mech.active = false;
  player.mech.x = player.x;
  player.mech.y = player.y;
  factory.available.push(player.mech);
  player.mech = null;
  player.inMech = false;
}

export function damageMech(player, factory, amount, barge) {
  if (!player.mech) return;
  player.mech.hp -= amount;
  if (player.mech.hp <= 0) {
    player.mech.hp = 0;
    destroyMech(player, factory, barge);
  }
}

function destroyMech(player, factory, barge) {
  if (!player.mech) return;
  const mech = player.mech;
  mech.active = false;
  mech.destroyed = true;
  player.mech = null;
  player.inMech = false;

  factory.towing.push({
    mech,
    target: barge,
    speed: 1.2
  });
}

export function updateFactory(factory, dt) {
  for (let i = factory.towing.length - 1; i >= 0; i--) {
    const t = factory.towing[i];
    const barge = t.target;
    const mech = t.mech;

    const d = dist(mech, barge);
    if (d < 1.5) {
      // chegou na barcaça, repara e libera
      mech.hp = mech.maxHp;
      mech.destroyed = false;
      mech.x = barge.x + (Math.random() - 0.5) * 3;
      mech.y = barge.y + (Math.random() - 0.5) * 3;
      factory.available.push(mech);
      factory.towing.splice(i, 1);
      continue;
    }

    const nx = (barge.x - mech.x) / d;
    const ny = (barge.y - mech.y) / d;
    mech.x += nx * t.speed * dt;
    mech.y += ny * t.speed * dt;
  }
}

export function getAvailableMechs(factory, ownerId) {
  return factory.available.filter(m => m.ownerId === ownerId);
}

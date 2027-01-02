import { UPG } from "./config.js";
import { attrPctForLevel, configUnlockLevel, skillUnlockLevel, skillEnergyCost, xpForNextLevel } from "./mechs.js";
import { parryArcDeg, guardAngleDeg } from "./weapons.js";
import { applyDecorDamage, decorBroken, isRock, packDecorHp, rockMatReward } from "./decor-hp.js";
import { addMatToInventory, boardingStatus, difficultyScale, extractionPlan, normalizeWorld } from "./worlds.js";
import { BARGE_W, BARGE_D, BARGE_BASE_Z } from "./barge-structure.js";
import { rollWavePacks, rollWavePartsBonus, partsBonusPackFor,
  packLabel, PACK_MIN_CARCASSES } from "./resource-packs.js";

// Coleta de Mat (Ygor 2026-12-26): 30% vira material do bioma atual
// (inventory.biomeMat), o resto é Mat genérico. Vale pra toda coleta
// que rende Mat pra todos; gasto continua só do Mat genérico.
export function grantMat(ctx, amount, players = ctx.G.players) {
  for (const player of players)
    addMatToInventory(player.inventory, amount, ctx.MAP?.biome);
}

// Contribuição de carcaças na wave (Ygor 2026-12-28): pacote de
// recursos da wave exige pelo menos 10 carcaças contribuídas pelo
// jogador (entregues na barcaça ou no cultivo, rebocadas por ele).
export function creditWaveCarcass(ctx, playerId, count = 1) {
  const player = ctx.G.players.find(entry => entry.id === playerId);
  if (player) player.waveCarcasses = (player.waveCarcasses || 0) + count;
  return player?.waveCarcasses || 0;
}

// ===== Pacote B (regras de movimento e carcaças) =====
// Valores assumidos, ajustáveis aqui num lugar só (aguardando o Ygor):
export const WATER_SPEED_FACTOR = 0.7; // água = terreno difícil: -30% (anda a 70%)
export const CROP_PULL_RADIUS = 5; // blocos; puxada inata do cultivo, sem cristal/ímã
export const CROP_PULL_SPEED = 3; // blocos/s, mesma velocidade da puxada do ímã
export const PICKUP_HOLD_INTERVAL = 0.25; // s entre carcaças ao segurar coletar (Ygor 2026-12-25)
// Valor da carcaça pra coleta/troca (Ygor 2026-12-24): SÓ o Mat que ela
// rende — sem bônus de elite nem da parte. (A parte garantida da elite e o
// multiplicador dela no cultivo continuam existindo; só não entram no valor.)
export function carcassValue(carcass) {
  if (!carcass) return 0;
  return carcass.mat || 10;
}
// Sobrecarga de carcaças (Ygor 2026-12-28): capacidade normal de hoje
// (10; Juggler 20), mas dá pra carregar até o dobro. Entre a capacidade
// e o dobro a velocidade cai proporcionalmente até 50% no dobro cheio;
// acima da capacidade não corre, só anda (com a lentidão aplicada).
export function carcassCapacity(mechType) {
  return mechType === "Juggler" ? 20 : 10;
}
export function carcassMaxLoad(mechType) {
  return carcassCapacity(mechType) * 2;
}
export function carcassLoadSpeedFactor(count, mechType) {
  const capacity = carcassCapacity(mechType);
  const load = Math.max(0, Math.floor(Number(count) || 0));
  if (load <= capacity) return 1;
  const over = Math.min(load, capacity * 2) - capacity;
  return 1 - 0.5 * (over / capacity);
}
export function carcassOverloaded(count, mechType) {
  return Math.max(0, Math.floor(Number(count) || 0)) > carcassCapacity(mechType);
}
export function canMechRun(count, mechType) {
  return !carcassOverloaded(count, mechType);
}
// Pedra menor que o mecha não trava: compara o tamanho da pedra (0,5–4
// blocos, mapgen) com o footprint do mecha em blocos (size.w: 1, 2 ou 3
// — Roamer é 2, Juggler e Teacher são 3;
// Islander crescido 4). Pedra igual ou maior continua bloqueando, e árvore
// bloqueia sempre (cobertura/colisão de árvore não mudam).
export function rockPassableForMech(deco, mechTiles) {
  if (decorBroken(deco)) return true; // quebrado não trava ninguém
  return deco?.kind === "rocks" && mechTiles > 0 && (deco.size || 1) < mechTiles;
}
// Árvore/pedra destrutível (Ygor 2026-12-25): dano de tiro/melee/área do
// jogador reduz o HP (fórmula em decor-hp.js); ao zerar quebra/cai, some
// colisão/cobertura e libera passagem. Pedra rende Mat pra todos,
// proporcional ao tamanho; árvore não rende nada. Host decide; o pack
// leva os HPs danificados pros clientes verem igual.
export function damageDecor(ctx, deco, amount) {
  const hit = applyDecorDamage(deco, amount);
  if (!hit) return null;
  deco.shakeUntil = Date.now() + 250; // tremida no render (host e cliente)
  // Árvore apanhando solta folha pequenininha (Ygor 2026-12-25);
  // visual local de cada tela — cliente gera ao ver o HP cair.
  if (!isRock(deco)) ctx.leafBurst?.(deco, hit.justBroke);
  if (!hit.justBroke) {
    ctx.fx(deco.x, deco.y, Math.round(amount), isRock(deco) ? "#d6d3d1" : "#86efac", { damage: true });
    return hit;
  }
  if (isRock(deco)) {
    const mat = rockMatReward(deco);
    grantMat(ctx, mat);
    ctx.fx(deco.x, deco.y, `🪨 +${mat} Mat`, "#6ee7b7", { important: true });
    ctx.say(`🪨 Pedra quebrada +${mat} Mat`, "#6ee7b7");
  } else {
    ctx.fx(deco.x, deco.y, "🌲💥", "#86efac", { important: true });
  }
  return hit;
}
// Footprint em blocos do mecha do jogador (pra pedra e distâncias de reboque).
export function mechTilesOf(ctx, player) {
  const mech = ctx.MECHS[player.mechType] || ctx.MECHS.Watcher;
  return player.grown && mech.grown?.size?.w ? mech.grown.size.w : (mech.size?.w || 1);
}

// ===== Progressão / energia (v0.192) =====
export const levelOf = player => Math.max(0, Math.min(10, player.level ?? 10));
export function unlockedConfigIndexes(ctx, player) {
  const configs = (ctx.MECHS[player.mechType] || ctx.MECHS.Watcher).configs || [];
  return configs.map((c, i) => i).filter(i => levelOf(player) >= configUnlockLevel(configs[i].letter));
}
// Prole (Teacher): máx. 4 drones no total (fora + guardados dentro
// dele); cada invocação solta até 2 — guardado sai por metade da
// energia, novo custa o valor normal dobrado (Ygor 2026-12-28).
// Custo por drone: novo 10, guardado 5 (par novo = 20, par guardado
// = 10, misto = 15), repetição sobre essa base.
export const TEACHER_DRONE_MAX = 4;
export function teacherDronePlan(ctx, player) {
  const drones = (ctx?.G?.drones || []).filter(d => d.owner === player.id);
  const stored = drones.filter(d => d.inside);
  const outside = drones.filter(d => !d.inside);
  const slots = Math.max(0, Math.min(2, TEACHER_DRONE_MAX - outside.length));
  const release = Math.min(slots, stored.length);
  const create = Math.min(slots - release, TEACHER_DRONE_MAX - drones.length);
  return { drones, stored, outside, release, create };
}
export function skillCost(ctx, player, n) {
  const repeat = player.skillRepeat?.last === n ? player.skillRepeat.count : 0;
  if (player.mechType === "Teacher" && n === 1 && ctx?.G) {
    const plan = teacherDronePlan(ctx, player);
    if (!plan.release && !plan.create) return Infinity; // 4 já fora
    return skillEnergyCost(n, repeat, player.mechType,
      plan.create * 10 + plan.release * 5);
  }
  return skillEnergyCost(n, repeat, player.mechType);
}
export function tryUseSkill(ctx, player, n) {
  if (levelOf(player) < skillUnlockLevel(n)) return false;
  const cost = skillCost(ctx, player, n);
  if (!Number.isFinite(cost) || (player.energy ?? 0) < cost) return false;
  player.energy -= cost;
  player.skillSeq = (player.skillSeq || 0) + 1; // cliente toca o som da skill ao ver mudar
  player.lastSkill = n;
  if (player.skillRepeat?.last === n) player.skillRepeat.count++;
  else player.skillRepeat = { last: n, count: 1 };
  return true;
}
export function awardXp(ctx, contributorId, points) {
  // Quem contribuiu ganha os pontos; os outros, metade.
  for (const player of ctx.G.players) {
    const gain = player.id === contributorId ? points : points / 2;
    if (!gain) continue;
    player.xp = (player.xp || 0) + gain;
    while (levelOf(player) < 10 && player.xp >= xpForNextLevel(levelOf(player))) {
      player.xp -= xpForNextLevel(levelOf(player));
      player.level = levelOf(player) + 1;
      const st = stats(ctx, player);
      const ratio = player.maxHp ? player.hp / player.maxHp : 1;
      player.maxHp = st.hp; player.hp = Math.max(1, Math.round(st.hp * ratio));
      ctx.say(`⭐ ${player.name} — ${player.mechType} nível ${player.level}!`, "#fbbf24");
      ctx.fx(player.x, player.y, `NÍVEL ${player.level}`, "#fbbf24");
    }
  }
}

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
    mat: 0, biomeMat: {}, diag: 0, wildDiag: 0,
    diagFragments: { S: 0, M: 0, L: 0, X: 0 },
    mobParts: {},
    packs: [], // pacotes fechados ganhos por wave (abrir/trocar depois)
    planetary: { rude: 0, normal: 0, special: 0 },
    unlockedWeapons: [...new Set(["blaster-a", "blaster-b", ...unlocked])],
    pendingDiag: 0
  };
}

export function createGameState(roster, MAP, { Fish, Wep, MECHS, COLORS, PMAX }, world = null) {
  Fish.enemies.length = 0;

  const game = {
    wave: 0, phase: "prep", timer: 5, toSpawn: 0, spawnT: 0, votes: {},
    // Pulsos da wave: direção/aviso sincronizados no pack pros clientes.
    pulseAngle: null, lastPulseAngle: null, pulseWarnT: 0, pulseLeft: 0,
    pulseIndex: 0, pulseCount: 0, pulseSizes: [], pulseBodies: 0, pulseAge: 0, waveTotal: 0,
    loot: { mat: 0, diag: 0 }, lvl: {}, parts: {},
    enemies: Fish.enemies, enemyMechs: [], shots: [], carcasses: [], pickups: [], blocks: [], mines: [], fx: [],
    impacts: [], drones: [], clones: [],
    splats: [],
    fertile: { nextWave: 4, area: null }, travel: { state: 'idle', votes: {} }, anomaly: null,
    // Planeta da expedição (código/biomas); vai no pack e nos dados da
    // extração pra salvar em "Revisitar mundo" com 12+ ondas.
    world: normalizeWorld(world), pills: [], chakrams: [], slaves: [], bubbles: [], thrownMelee: [], meleeSwings: [],
    nid: 1, _t: []
  };

  game.barges = MAP.bases.map(base => ({
    x: base.barge.x, y: base.barge.y, hp: 5000, maxHp: 5000, w: BARGE_W, d: BARGE_D, novelty: false, cd: 0,
    shield: 1000, maxShield: 1000, shieldCd: 0
  }));

  game.players = roster.map((entry, index) => {
    const baseIndex = Math.floor(index / 4) % MAP.bases.length;
    const spawn = MAP.bases[baseIndex].spawns[index % 4] || MAP.bases[baseIndex].spawns[0];
    const mechType = Object.hasOwn(MECHS, entry.mechType) ? entry.mechType : "Watcher";
    const baseStats = MECHS[mechType];
    const upgrades = entry.upgrades || {};
    const mechBonus = upgrades.mechBonus?.[mechType] || {};
    const progression = entry.progression || {};
    const level = Math.max(0, Math.min(10, Math.floor(progression.level ?? 10))); // sem registro = save antigo/teste: nível 10
    const maxHp = Math.round(baseStats.hp * attrPctForLevel(level) * (1 + (mechBonus.hp || 0))
      * (level >= 2 ? (baseStats.configs?.[0]?.bonus?.hp || 1) : 1));
    const pilotMaxHp = Math.round(PMAX * (upgrades.fruitEffect === "perfeito" || upgrades.fruitEffect === "raro" ? 1.5 : 1));
    // Instância de arma da cópia (bônus/fx/pente), reusada na
    // montagem e na pistola própria do piloto.
    const makeWeaponInst = e => {
      const inst = Wep.createWeaponInstance(e.id);
      if (Number.isInteger(e.slot) && e.slot >= 0) inst.slotIndex = e.slot;
      if (e.copy) {
        inst.copyUid = e.copy;
        const bonus = upgrades.weaponCopyBonus?.[e.copy];
        if (Number.isFinite(bonus)) inst.copyBonus = bonus;
        const fx = upgrades.weaponCopyFx?.[e.copy];
        if (fx) inst.crystalFx = fx;
      }
      const def = Wep.WEAPONS[e.id];
      const magPct = (inst.crystalFx?.ranged?.mag || 0)
        + (upgrades.crystalFx?.byMech?.[mechType]?.ranged?.mag || 0);
      if (def && magPct > 0) {
        inst.maxAmmo = Math.max(def.magSize + 1,
          Math.round(def.magSize * (1 + magPct)));
        inst.ammo = inst.maxAmmo;
      }
      return inst;
    };
    const pilotEntry = entry.pilotWeapon
      && Wep.WEAPONS[entry.pilotWeapon.id]
      ? { id: entry.pilotWeapon.id, copy: entry.pilotWeapon.copy || null }
      : null;
    const pilotWeapon = pilotEntry
      && Wep.WEAPONS[pilotEntry.id].kind === "ranged"
      && ["S", "P"].includes(Wep.WEAPONS[pilotEntry.id].size)
      ? makeWeaponInst(pilotEntry) : null;

    return {
      id: entry.id,
      name: entry.name,
      color: COLORS[index],
      pilotColor: /^#[0-9a-f]{6}$/i.test(entry.pilotColor || "") ? entry.pilotColor : "#94a3b8", // sem cor escolhida: neutro, não rosa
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
      crystalFx: upgrades.crystalFx || null,
      // Cone do berloque (amarelo c a 50%); o cone da cópia soma no
      // tiro, em fireEquippedWeapon via weaponFxOf.
      coneBonusPct: upgrades.crystalFx?.berloque?.ranged?.cone || 0,
      wreck: 0,
      respawn: 0,
      pilot: { x: spawn.x, y: spawn.y, z: 0, vz: 0, onBarge: false, hp: pilotMaxHp, maxHp: pilotMaxHp, ang: 0 },
      cd: 0,
      specialCd: 0,
      special2Cd: 0,
      level, xp: Math.max(0, Number(progression.xp) || 0),
      energy: baseStats.energy || 150, maxEnergy: baseStats.energy || 150,
      skillRepeat: { last: 0, count: 0 }, prevSkill: {}, skillSeq: 0, lastSkill: 0,
      pendingDiagrams: [], craftQueue: [],
      tow: [], towMechId: null, autoPickup: true,
      captured: null,
      dash: 0,
      input: {},

      weaponConfigIndex: 0,
      pilotWeapon,
      inventory: sanitizeInventory(entry.vault, Wep),
      craftedWeapons: [],
      // Um loadout por configuração, montado no lobby; A tem a pistola reserva.
      loadouts: (baseStats.configs || [{}]).map((config, i) => {
        if (level < configUnlockLevel(config.letter)) {
          // Sem config ainda: só a pistola, no slot da config A.
          if (i === 0 && level < 2) {
            const reserve = Wep.createWeaponInstance("blaster-a");
            reserve.slotIndex = 0;
            return [reserve];
          }
          return [];
        }
        // Loadout novo: { id, copy: uid, slot } (posição fixa);
        // antigo: string/sem slot = posição pela ordem.
        const entries = (Array.isArray(entry.loadouts?.[i]) ? entry.loadouts[i] : [])
          .map((e, at) => typeof e === "string" ? { id: e, slot: at }
            : { ...e, slot: Number.isInteger(e?.slot) && e.slot >= 0 ? e.slot : at })
          .filter(e => e && Wep.WEAPONS[e.id])
          .sort((a, b) => a.slot - b.slot);
        const ids = entries.map(e => e.id);
        const seenCopies = new Set();
        const weapons = (Wep.canFitWeapons(ids, config) ? entries : [])
          .filter(e => !e.copy || (!seenCopies.has(e.copy) && seenCopies.add(e.copy)))
          .map(makeWeaponInst);
        if (i === 0 && !weapons.length) {
          const reserve = Wep.createWeaponInstance("blaster-a");
          reserve.slotIndex = 0;
          weapons.push(reserve);
        }
        return weapons;
      }),
      furyHive: 0, circleActivatorT: 0,
      grown: false,
      grownTimer: 0
    };
  });

  return game;
}

// ===== Efeitos de cristal (lapidação) =====
// O snapshot do lobby (game.js upgradesSnapshot) manda frações já
// traduzidas de computeCrystalEffects: weaponCopyFx por cópia,
// crystalFx.berloque (50% por contexto) e crystalFx.byMech (skill +
// ranged/melee dos cristais do mecha, pra exaltada X). Sem snapshot
// (cliente antigo/teste), tudo zero e o jogo fica como era.
// Crítico roxo em camadas (design 2026-12-23): chance acima de 100%
// vira chance do próximo nível. Base assumida, aguardando o Ygor:
// cada nível dobra o dano (+100%) e roxo b soma pontos a esse extra.
export function rollCrystalCrit(chance = 0, critDmg = 0, rng = Math.random) {
  const total = Math.max(0, Number(chance) || 0);
  if (!total) return { level: 0, mult: 1 };
  let level = Math.floor(total);
  if (rng() < total - level) level++;
  const perLevel = 2 + Math.max(0, Number(critDmg) || 0);
  return { level, mult: Math.pow(perLevel, level) };
}
const berloqueFxOf = (player, context) =>
  player?.crystalFx?.berloque?.[context] || {};
const mechFxOf = player => {
  const base = player?.crystalFx?.byMech?.[player.mechType] || {};
  // Link ativador ligado: snapshot onde os slots dos dois círculos
  // linkados valem pros dois (calculado no lobby). Sem snapshot
  // (cliente antigo), base vazia e nada quebra.
  return player?.circleActivatorT > 0 && base.activator ? base.activator : base;
};
// Círculos (2027-01-02): efeitos por elo de habilidade/passiva/
// invocação, calculados no lobby e vindos no snapshot.
const circleSkillFx = (player, n) => mechFxOf(player).skills?.[n] || {};
const circlePassiveFx = player => mechFxOf(player).passive || {};
const circleSummonFx = player => mechFxOf(player).summon || {};
// Link eco (Ygor 2027-01-02): disparar uma habilidade linkada faz
// a outra ativar sozinha, grátis (sem custo de energia). Pares
// vêm no snapshot (byMech.eco = [[1,2],...]); sem snapshot, nada.
// Trava anti-loop: ativação de eco NÃO dispara outro eco.
function fireSkillEffect(ctx, player, n, input) {
  if (n === 1) {
    if (player.mechType === "Opressor")
      applyBuff(ctx, player, BUFF_TYPES[player.buffSel || 0], player.id);
    else useSpecial1(ctx, player, input);
  } else if (n === 2) useSpecial2(ctx, player, input);
  else if (n === 3 && player.mechType === "Juggler") {
    const target = getTargetPoint(player, input);
    ctx.G.bubbles = (ctx.G.bubbles || []).filter(b => b.owner !== player.id);
    ctx.G.bubbles.push({ id: ctx.G.nid++, owner: player.id, x: target.x, y: target.y,
      r: 2.5, t: 6, stored: 0, trappedIds: new Set() });
    ctx.fx(target.x, target.y, "🧲 BOLHA MAGNÉTICA", "#38bdf8");
  } else if (n === 3 && player.mechType === "Opressor" && player.deathSpin <= 0) {
    player.special3Cd = 0;
    player.vz = 8;
    player.deathSpin = 3 * (1 + (circleSkillFx(player, 3).skillDuration || 0));
    player.spinWaves = 6;
    player.spinWaveT = 0;
    player.shieldUnlocked = true;
    player.shieldBarsBroken = 0;
    const heal = player.maxHp * 0.25;
    const beforeHp = player.hp;
    player.hp = Math.min(player.maxHp, player.hp + heal);
    player.shield = Math.min(player.maxHp * 2,
      (player.shield || 0) + (heal - (player.hp - beforeHp)));
    recallChakrams(ctx, player);
    ctx.fx(player.x, player.y, "🌀 GIRO MORTAL", "#f0abfc");
  }
}
function triggerEco(ctx, player, n, input) {
  const pairs = player?.crystalFx?.byMech?.[player.mechType]?.eco || [];
  const fired = new Set();
  for (const [a, b] of pairs) {
    const target = a === n ? b : b === n ? a : null;
    if (!target || fired.has(target)
      || levelOf(player) < skillUnlockLevel(target)) continue;
    fired.add(target);
    ctx.fx(player.x, player.y, `🔊 ECO: habilidade ${target} grátis`, "#34d399");
    fireSkillEffect(ctx, player, target, input); // eco não dispara eco
  }
}
// Efeito da arma em uso: cristais da cópia + berloque do piloto +
// (exaltada X, que não tem cristal próprio) cristais do mecha.
function weaponFxOf(player, inst, def, context) {
  const out = {};
  const sources = [inst?.crystalFx?.[context], berloqueFxOf(player, context),
    mechFxOf(player)[context]]; // elo de armas: todas as armas
  for (const source of sources)
    for (const [key, value] of Object.entries(source || {}))
      out[key] = (out[key] || 0) + (Number(value) || 0);
  return out;
}

export function activeWeapons(player) {
  return player.loadouts?.[player.weaponConfigIndex || 0] || [];
}
// Recarga manual (Ygor 2026-12-28): clicar na arma da HUD recarrega
// aquela arma mesmo com bala no pente — mesma recarga de hoje, que
// antes só começava no pente vazio. Pente cheio, já recarregando ou
// arma corpo a corpo: clique não faz nada (não reinicia o progresso).
// Bullet/belt já repõem bala a bala sozinhas; o clique só marca o
// estado "recarregando" pra HUD mostrar, sem mudar o ritmo.
export function startManualReload(ctx, player, index) {
  const inst = activeWeapons(player)[index];
  if (!inst) return false;
  const def = ctx.Wep.WEAPONS[inst.id];
  if (!def || def.kind === "melee" || !def.reloadType) return false;
  const magSize = inst.maxAmmo || def.magSize;
  if (inst.reloading || inst.ammo >= magSize) return false;
  inst.reloading = true;
  inst.reloadProgress = 0;
  inst.reloadTotal = 0;
  return true;
}
// Pistola própria do piloto (Ygor 2026-12-28): equipada na área
// Piloto do lobby, vale ao ejetar sem depender da montagem. Sem
// pistola equipada (ou save/cliente antigo), Blaster Alpha padrão.
export function pilotWeaponOf(ctx, player) {
  const own = player.pilotWeapon;
  const def = own && ctx.Wep.WEAPONS[own.id];
  if (def && def.kind === "ranged" && (def.size === "S" || def.size === "P")) {
    player.pilot.weapon = own;
    return own;
  }
  if (!player.pilot.weapon || player.pilot.weapon.id !== "blaster-a"
    || activeWeapons(player).includes(player.pilot.weapon)
    || player.pilot.weapon === own)
    player.pilot.weapon = ctx.Wep.createWeaponInstance("blaster-a");
  return player.pilot.weapon;
}
// "Arma atual" do jogador (caça da aura, Ygor 2026-12-24): modo corpo a
// corpo em uso = melee; fora dele, ranged se a config ativa tem arma de
// tiro, senão melee. Piloto idem pelo modo. player.meleeMode é gravado
// do input em updatePlayer.
export function currentWeaponKindOf(ctx, player) {
  if (player.mode === "pilot") return "ranged"; // pistola própria
  if (player.meleeMode) return "melee";
  const kinds = activeWeapons(player).map(inst => ctx.Wep.WEAPONS[inst.id]?.kind);
  if (kinds.includes("ranged")) return "ranged";
  if (kinds.includes("melee")) return "melee";
  return player.mode === "mecha" ? "ranged" : "melee";
}

// Altura do convés da barcaça: quem pula e pousa sobre o footprint
// fica em cima dela (z = DECK_Z) e pode andar pelo convés e descer.
// A estrutura senta sobre o Z0 (BARGE_BASE_Z), então o convés é um
// nível acima do desenho antigo.
export const DECK_Z = BARGE_BASE_Z + 1.1;
export const BARGE_HEAL_PCT_PER_S = 0.02; // HP do mecha perto da barcaça
export function overBargeDeck(barge, actor) {
  return Math.abs(actor.x - barge.x) < (barge.w || BARGE_W) / 2
    && Math.abs(actor.y - barge.y) < (barge.d || BARGE_D) / 2;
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
    damagePlayer: (target, dmg, attacker) => hurt(ctx, target, dmg, attacker),
    move: (e, dx, dy) => move(e, dx, dy, e.w, false),
    // Sondas do steering da IA (enemies.js): obstáculo na altura do mob e
    // água (terreno difícil) como desvio preferencial.
    blockedAt: (x, y, w, e = null) => ctx.blocked(x, y, w, false, e?.tLevel ?? (MAP.gz ? MAP.gz(x, y) : 0)),
    // Pathfinding/escalada do mob: altura de origem explícita, sonda
    // ignorando altura (sólido/decor/barcaça seguem bloqueando), chão
    // e tile sólido de verdade (parede não se pula nem se escala).
    blockedFrom: (x, y, w, fromH) => ctx.blocked(x, y, w, false, fromH),
    blockedClimb: (x, y, w) => ctx.blocked(x, y, w, false, null, true),
    groundAt: (x, y, fromH = null) => MAP.gz ? MAP.gz(x, y, fromH) : 0,
    solidAt: (x, y) => MAP.isSolid ? MAP.isSolid(Math.floor(x), Math.floor(y)) : false,
    moveClimb: (e, dx, dy) => move(e, dx, dy, e.w, false, true),
    difficultAt: (x, y) => !!(MAP.isDifficult && MAP.isDifficult(Math.floor(x), Math.floor(y))),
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
      // Elite com aura morre: cai ícone de raio no chão (Ygor
      // 2026-12-24). Certo com aura ativa = garantido 20/30%; apagada ou
      // jeito errado = 25% de ícone bronze de 10% na primeira cor
      // (Fish.auraDropFor). Quem passar por cima pega — matador ou aliado.
      const drop = Fish.auraDropFor(e);
      if (drop) {
        G.pickups.push({ id: G.nid++, x: e.x, y: e.y, kind: "aura",
          aura: drop.aura, pct: drop.pct, tier: drop.tier,
          changing: drop.changing, life: Fish.AURA_PICKUP_T });
        const def = Fish.auraById(drop.aura);
        fx(e.x, e.y, `⚡ AURA ${def?.name?.toUpperCase() || ""} +${Math.round(drop.pct * 100)}%`,
          Fish.AURA_TIERS[drop.tier]?.hex || def?.hex || "#facc15", { important: true });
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
    const weaponKind = currentWeaponKindOf(ctx, player);
    if (player.mode === "mecha") G._t.push({ x: player.x, y: player.y, r: radius, k: "mecha", p: player, weaponKind });
    else G._t.push({ x: player.pilot.x, y: player.pilot.y, r: 0.3, k: "pilot", p: player, weaponKind });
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
    for (const barge of G.barges) G._t.push({ x: barge.x, y: barge.y, r: Math.max(barge.w, barge.d) / 2, k: "barge", ref: barge });
  }

  for (const player of G.players) {
    if (!player.craftQueue?.length) continue;
    const now = Date.now();
    player.craftQueue = player.craftQueue.filter(job => {
      if (job.readyAt > now) return true;
      const config = (MECHS[player.mechType] || MECHS.Watcher).configs[job.configIndex];
      const loadout = player.loadouts[job.configIndex] || (player.loadouts[job.configIndex] = []);
      if (config && Wep.canFitWeapons([...loadout.map(w => w.id), job.weaponId], config)) {
        const inst = Wep.createWeaponInstance(job.weaponId);
        const taken = new Set(loadout.map((w, at) =>
          Number.isInteger(w.slotIndex) ? w.slotIndex : at));
        inst.slotIndex = 0;
        while (taken.has(inst.slotIndex)) inst.slotIndex++;
        loadout.push(inst);
        loadout.sort((a, b) => (a.slotIndex ?? 0) - (b.slotIndex ?? 0));
      }
      player.craftedWeapons.push(job.weaponId);
      say(`🛠️ ${Wep.WEAPONS[job.weaponId]?.name || job.weaponId} pronta!`, "#38bdf8");
      for (const barge of G.barges) barge.novelty = true;
      return false;
    });
  }
  updateBarges(ctx, dt);
  for (const player of G.players) updatePlayer(ctx, player, dt);
  updateDrones(ctx, dt);
  updateClones(ctx, dt);
  Fish.update(dt, FishWorld);
  updateShots(ctx, dt);
  updateMeleeSwings(ctx, dt);
  updateThrownMelee(ctx, dt);
  updateImpacts(ctx, dt);
  updateMines(ctx, dt);
  updateSplats(ctx, dt);
  updateLoot(ctx, dt);
  updateCrop(ctx, dt);
  updateOpressor(ctx, dt);
  updateBubbles(ctx, dt);
  updateTravel(ctx, dt);
  updateAnomaly(ctx, dt);
  updateEnemyMechs(ctx, dt);
  updateWaves(ctx, dt);

  G.blocks = G.blocks.filter(block => { block.age = (block.age || 0) + dt; return block.hp > 0 && (block.life -= dt) > 0; });
  G.fx = G.fx.filter(effect => (effect.t -= dt) > 0);
}

function spawnBloodSplats(ctx, enemy, count) {
  const { G, MAP } = ctx;
  if (!G.splats) G.splats = [];
  const groundZ = enemy.tLevel ?? (MAP.gz ? MAP.gz(enemy.x, enemy.y) : 0);
  // Só séries que existem no repo: b (11 frames) e c (14). A série d
  // não tem arquivos e caía no fallback de elipse (Ygor 2026-12-22).
  const series = ["b", "c"];

  for (let i = 0; i < count; i++) {
    if (G.splats.length >= 120) G.splats.shift();
    const seriesName = series[Math.floor(Math.random() * series.length)];
    const maxFrame = seriesName === "b" ? 11 : 14;
    const frame = 1 + Math.floor(Math.random() * maxFrame);
    const offsetR = (Math.random() * enemy.w) / 2;
    const offsetA = Math.random() * Math.PI * 2;

    G.splats.push({
      id: G.nid++,
      // Sangue no tile embaixo do inimigo (Ygor 2026-12-28): o
      // deslocamento não cruza pro tile da frente, senão a profundidade
      // passa a do inimigo e o splat desenha POR CIMA dele.
      x: Math.min(Math.floor(enemy.x) + 0.88,
        Math.max(Math.floor(enemy.x) + 0.12, enemy.x + Math.cos(offsetA) * offsetR)),
      y: Math.min(Math.floor(enemy.y) + 0.88,
        Math.max(Math.floor(enemy.y) + 0.12, enemy.y + Math.sin(offsetA) * offsetR)),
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

// Barra de defesa do corpo a corpo (Ygor 2026-12-22): capacidade por
// tamanho da arma; bloqueando, a barra segura guardPct% do dano da arma
// (50–100%: menor defende menos, maior defende mais, exaltada 100%) e o
// resto passa pra vida. Arma com guardReflectPct devolve essa % do dano
// efetivamente defendido pra quem atacou (varia por arma, ~metade).
// A defesa só vale dentro do ÂNGULO DE APARO da arma ((180-ataque)/2,
// Ygor 2026-12-24): dano de fora do arco entra cheio,
// sem consumir barra nem refletir.
export const GUARD_CAP = { P: 150, S: 300, M: 600, L: 900, X: 1200 }; // P assumido
export const GUARD_REGEN_SECONDS = 8; // fora do corpo a corpo, enche em %
// Arma melee que manda na defesa: a de maior barra (empate: maior %).
export function guardWeaponFor(ctx, player) {
  const melee = activeWeapons(player)
    .map(inst => ctx.Wep.WEAPONS[inst.id])
    .filter(def => def?.kind === "melee");
  if (!melee.length) return null;
  return melee.sort((a, b) =>
    (GUARD_CAP[b.size] || 0) - (GUARD_CAP[a.size] || 0)
    || (b.guardPct || 0) - (a.guardPct || 0))[0];
}
export function guardCapacityFor(ctx, player) {
  const def = guardWeaponFor(ctx, player);
  return def ? (GUARD_CAP[def.size] || GUARD_CAP.S) : 0;
}
// Ângulo de aparo efetivo em graus: fórmula do Ygor (2026-12-24)
// aparo = (180 - arco de ataque) / 2 (weapons.js parryArcDeg).
// Ponto de extensão pros cristais: somam em player.guardArcBonusDeg.
export function guardArcDegFor(player, def, state = "still") {
  const base = def ? guardAngleDeg(def, state) : 90;
  return Math.max(0, Math.min(360, base + (player.guardArcBonusDeg || 0)));
}
// Estado da área de guarda (editor, Ygor 2026-12-24): parado
// (defendendo sem andar), andando (andando sem defender — área
// exibida, bloqueio só defendendo) e em guarda andando (defendendo
// e andando). Ângulos vêm de def.guardAngles; sem eles, aparo.
export function guardStateOf(input, defending) {
  const moving = Math.hypot(input?.mx || 0, input?.my || 0) > 0.05;
  if (defending && moving) return "guardWalking";
  if (moving && !defending) return "walking";
  return "still";
}
function resolveAttacker(G, attacker) {
  if (attacker == null) return null;
  if (typeof attacker === "object") return attacker;
  return G.enemies.find(e => e.id === attacker)
    || (G.enemyMechs || []).find(m => m.id === attacker) || null;
}
// Atacante dentro do arco frontal (direção da mira ± metade do arco)?
function attackerInGuardArc(player, foe) {
  if (!foe || foe.x == null || foe.y == null) return false;
  const arcRad = (player.guardArcDeg ?? 90) * Math.PI / 180;
  if (arcRad >= Math.PI * 2) return true;
  const toFoe = Math.atan2(foe.y - player.y, foe.x - player.x);
  const diff = Math.abs(Math.atan2(Math.sin(toFoe - (player.aim || 0)),
    Math.cos(toFoe - (player.aim || 0))));
  return diff <= arcRad / 2;
}
function syncGuard(ctx, player, dt, inMecha, input) {
  const def = inMecha ? guardWeaponFor(ctx, player) : null;
  const defendingNow = !!(inMecha && input.meleeMode && input.defend && (player.guard ?? 1) > 0);
  player.guardState = guardStateOf(input, defendingNow);
  if (def) {
    player.guardPct = def.guardPct ?? 50;
    player.guardReflectPct = def.guardReflectPct || 0;
    player.guardArcDeg = guardArcDegFor(player, def, player.guardState);
  }
  const cap = inMecha ? guardCapacityFor(ctx, player) : (player.guardMax || 0);
  if (cap && player.guardMax !== cap) {
    const frac = player.guardMax ? Math.max(0, Math.min(1, (player.guard || 0) / player.guardMax)) : 1;
    player.guardMax = cap;
    player.guard = cap * frac;
  }
  if (player.guard == null) player.guard = player.guardMax || 0;
  player.defending = !!(inMecha && input.meleeMode && input.defend && player.guard > 0);
  if (inMecha && !input.meleeMode && player.guardMax) {
    player.guard = Math.min(player.guardMax,
      player.guard + player.guardMax * dt / GUARD_REGEN_SECONDS);
  }
}
function recoverGuard(player, damageDealt) {
  if (player.guardMax) player.guard = Math.min(player.guardMax,
    (player.guard || 0) + damageDealt * 0.5);
}

// Chakrams da Opressor (Ygor 2026-12-22)
export const CHAKRAM = { max: 3, range: 6, speed: 9, returnSpeed: 11,
  impact: 90, stuckDps: 45, groundDps: 45, returnDps: 180, radius: 0.9,
  reloadLock: 0.8, leapRange: 6 };
function spawnChakram(ctx, player, ang, range = CHAKRAM.range) {
  const disc = { id: ctx.G.nid++, owner: player.id, x: player.x, y: player.y,
    ang, state: "out", travelled: 0, range, targetId: null, blockId: null };
  ctx.G.chakrams.push(disc);
  return disc;
}
function groundChakram(disc) {
  disc.state = "ground"; disc.targetId = null; disc.blockId = null;
  disc.x = Math.floor(disc.x) + 0.5; disc.y = Math.floor(disc.y) + 0.5;
}
function recallChakrams(ctx, player) {
  let any = false;
  for (const disc of ctx.G.chakrams) {
    if (disc.owner !== player.id || disc.state === "return") continue;
    disc.state = "return"; disc.targetId = null; disc.blockId = null; any = true;
  }
  if (any) player.chakramReloadT = CHAKRAM.reloadLock;
  return any;
}

function updatePlayer(ctx, player, dt) {
  const { G, MAP, Wep, MECHS, UPG, blocked, fixPos, move, mechWidth, fx, say } = ctx;
  const input = player.input || {};
  const mechType = Object.hasOwn(MECHS, player.mechType) ? player.mechType : "Watcher";
  const baseStats = MECHS[mechType] || MECHS.Watcher;
  const st = stats(ctx, player);

  if (player.furyHive > 0) player.furyHive -= dt;
  if (player.circleActivatorT > 0) player.circleActivatorT -= dt;
  if (player.grownTimer > 0) {
    player.grownTimer -= dt;
    if (player.grownTimer <= 0) {
      player.grown = false; // maxHp recalcula em stats() logo abaixo
    }
  }

  player.maxHp = st.hp;
  if (player.hp > player.maxHp) player.hp = player.maxHp;

  if (player.wreck > 0 && (player.wreck -= dt) <= 0) {
    player.wreck = 0;
    player.hp = Math.round(player.maxHp * 0.4);
    say(`🔧 Mecha de ${player.name} reiniciado`);
  }
  if (player.respawn > 0) {
    if ((player.respawn -= dt) <= 0) respawnPilot(ctx, player);
    player.prevFire = !!input.fire;
    input.reloadWeapon = null;
  for (const key of ctx.EDGES) input[key] = 0;
    return;
  }

  if (input.toggle) {
    if (player.mode === "mecha") {
      player.mode = "pilot";
      Object.assign(player.pilot, { x: player.x, y: player.y + 1.2,
        z: player.onBarge ? DECK_Z : 0, vz: 0, onBarge: !!player.onBarge,
        tLevel: player.tLevel });
      pilotWeaponOf(ctx, player);
      fixPos(player.pilot, ctx.PW);
      // Carcaças ficam com o mecha: piloto não leva, mecha não derruba.
      // O reboque continua ancorado no mecha (ver fim do updatePlayer).
    } else if (player.wreck <= 0 && Math.hypot(player.pilot.x - player.x, player.pilot.y - player.y) < 2.2) {
      player.mode = "mecha";
      // Reentrou no mecha: HP do piloto/traje volta a 100% (Ygor).
      player.pilot.hp = player.pilot.maxHp || ctx.PMAX;
    }
  }

  const inMecha = player.mode === "mecha";
  player.meleeMode = !!input.meleeMode;
  player.currentWeaponKind = currentWeaponKindOf(ctx, player);
  syncGuard(ctx, player, dt, inMecha, input);
  player.chakramReloadT = Math.max(0, (player.chakramReloadT || 0) - dt);
  player.dryClickCd = Math.max(0, (player.dryClickCd || 0) - dt);

  const mechConfigs = (ctx.MECHS[mechType] || ctx.MECHS.Watcher).configs || [];
  const unlockedIdx = unlockedConfigIndexes(ctx, player);
  if (!unlockedIdx.length) player.weaponConfigIndex = 0;
  else if (!unlockedIdx.includes(player.weaponConfigIndex)) player.weaponConfigIndex = unlockedIdx[0];
  if (mechType === "Islander" && player.weaponConfigIndex !== 2 && unlockedIdx.length) {
    player.weaponConfigIndex = unlockedIdx.includes(player.grown ? 1 : 0) ? (player.grown ? 1 : 0) : unlockedIdx[0];
  }
  if (inMecha && (input.mechPrev || input.mechNext || input.mechConfig) && unlockedIdx.length > 1) {
    if (mechType === "Islander" && unlockedIdx.includes(2)) {
      player.weaponConfigIndex = player.weaponConfigIndex === 2 ? (player.grown ? 1 : 0) : 2;
    } else {
      const dir = input.mechPrev ? -1 : 1;
      const pos = unlockedIdx.indexOf(player.weaponConfigIndex);
      player.weaponConfigIndex = unlockedIdx[(pos + dir + unlockedIdx.length) % unlockedIdx.length];
    }
    ctx.fx(player.x, player.y, mechConfigs[player.weaponConfigIndex].name, "#7dd3fc");
  }

  // Clique na arma da HUD: recarrega aquela arma da config ativa.
  if (input.reloadWeapon != null) {
    startManualReload(ctx, player, input.reloadWeapon);
    input.reloadWeapon = null;
  }

  const activeActor = inMecha ? player : player.pilot;
  const actorWidth = inMecha ? mechWidth(mechType) : ctx.PW;
  const ignoreHeight = inMecha && (mechType === "Juggler" || mechType === "Teacher");

  if (player.deathSpin > 0) { input.fire = false; input.toggle = false; }
  player.prevSkill = player.prevSkill || {};
  const skillEdge = n => !!input["special" + n] && !player.prevSkill[n];
  if (inMecha && mechType === "Opressor") opressorSkill1(ctx, player, input, dt);
  else if (inMecha && skillEdge(1) && tryUseSkill(ctx, player, 1)) {
    useSpecial1(ctx, player, input);
    triggerEco(ctx, player, 1, input);
  }
  if (inMecha && skillEdge(3) && (mechType === "Juggler"
    || (mechType === "Opressor" && player.deathSpin <= 0))
    && tryUseSkill(ctx, player, 3)) {
    fireSkillEffect(ctx, player, 3, input);
    triggerEco(ctx, player, 3, input);
  }
  player.special3Cd = Math.max(0, (player.special3Cd || 0) - dt);
  if (player.deathSpin > 0) {
    player.deathSpin -= dt;
    player.spinWaveT = (player.spinWaveT || 0) - dt;
    if (player.spinWaves > 0 && player.spinWaveT <= 0) {
      const heatWave = player.spinWaves % 2 === 0;
      player.spinWaves--;
      player.spinWaveT = 0.45;
      ctx.fx(player.x, player.y, heatWave ? "🔥 ONDA DE CALOR" : "❄️ ONDA DE FRIO",
        heatWave ? "#fb923c" : "#67e8f9");
      for (const enemy of G.enemies) {
        const sfx = circleSkillFx(player, 3);
        if (enemy.hp <= 0 || Math.hypot(enemy.x - player.x, enemy.y - player.y)
          > 4 * (1 + (sfx.skillArea || 0))) continue;
        if (heatWave) damageEnemy(ctx, enemy, 60 * (1 + (sfx.skillDmg || 0)), "#fb923c", player.id, 0, "other");
        else {
          enemy.slowTimer = Math.max(enemy.slowTimer || 0, 2.5);
          damageEnemy(ctx, enemy, 30 * (1 + (sfx.skillDmg || 0)), "#67e8f9", player.id, 0, "other");
        }
      }
    }
  }
  if (inMecha && skillEdge(2) && tryUseSkill(ctx, player, 2)) {
    useSpecial2(ctx, player, input);
    triggerEco(ctx, player, 2, input);
  }
  if (inMecha && input.special2 && mechType === "Juggler" && levelOf(player) >= 4 && player.energy > 0) {
    player.energy = Math.max(0, player.energy - 25 * dt); // repelir segurando drena
    jugglerRepel(ctx, player, input, dt);
  }
  player.prevSkill = { 1: !!input.special1, 2: !!input.special2, 3: !!input.special3 };
  player.specialCd = 0; player.special2Cd = 0; player.special3Cd = 0; // sem cooldown: energia manda
  // Regeneração dos círculos (verde/esporífera): fração do HP máx/s.
  if (inMecha && player.hp > 0 && (mechFxOf(player).regen || 0) > 0)
    player.hp = Math.min(player.maxHp,
      player.hp + player.maxHp * mechFxOf(player).regen * dt);
  // Energia regenera perto da barcaça se o escudo dela está regenerando ou cheio.
  {
    const barge = G.barges[player.base];
    const actor = inMecha ? player : player.pilot;
    if (barge && Math.abs(actor.x - barge.x) < (barge.w || BARGE_W) / 2 + 3
      && Math.abs(actor.y - barge.y) < (barge.d || BARGE_D) / 2 + 3
      && ((barge.shieldCd || 0) <= 0 || barge.shield >= barge.maxShield)) {
      player.energy = Math.min(player.maxEnergy || 150, (player.energy || 0) + 20 * dt);
    }
  }

  // Pulo parado: chakrams agarrados/no chão pulam pra outra coisa próxima.
  // Pulo se movendo: sem efeito especial (assumido, Ygor não definiu).
  if (inMecha && mechType === "Opressor" && input.jump && player.z <= 0
    && !(input.mx || input.my)) {
    for (const disc of G.chakrams) {
      if (disc.owner !== player.id || !["stuck", "ground"].includes(disc.state)) continue;
      const enemy = G.enemies.filter(item => item.hp > 0 && item.id !== disc.targetId
        && Math.hypot(item.x - disc.x, item.y - disc.y) <= CHAKRAM.leapRange)
        .sort((a, b) => Math.hypot(a.x - disc.x, a.y - disc.y)
          - Math.hypot(b.x - disc.x, b.y - disc.y))[0];
      const block = !enemy && (G.blocks || []).filter(item => item.hp > 0
        && item.id !== disc.blockId
        && Math.hypot(item.x - disc.x, item.y - disc.y) <= CHAKRAM.leapRange)
        .sort((a, b) => Math.hypot(a.x - disc.x, a.y - disc.y)
          - Math.hypot(b.x - disc.x, b.y - disc.y))[0];
      const goal = enemy || block;
      if (!goal) continue;
      disc.state = "leap";
      disc.leapTargetId = enemy ? enemy.id : null;
      disc.leapBlockId = block ? block.id : null;
      disc.targetId = null; disc.blockId = null;
    }
  }
  // Piloto pula (inclusive pra cima da barcaça).
  if (!inMecha && input.jump && (player.pilot.z || 0) <= (player.pilot.onBarge ? DECK_Z : 0) + 0.01
    && !player.pilot.vz) {
    player.pilot.vz = 7.5;
    player.pilot.onBarge = false;
  }
  if (!inMecha && (player.pilot.z > 0 || player.pilot.vz)) {
    const pilot = player.pilot;
    pilot.vz -= 18 * dt;
    pilot.z += pilot.vz * dt;
    const deck = G.barges.find(barge => overBargeDeck(barge, pilot));
    if (deck && pilot.vz <= 0 && pilot.z <= DECK_Z && pilot.z > DECK_Z - 0.75) {
      pilot.z = DECK_Z; pilot.vz = 0; pilot.onBarge = true;
    } else if (pilot.z <= 0) {
      pilot.z = 0; pilot.vz = 0; pilot.onBarge = false;
    } else if (!deck) {
      pilot.onBarge = false;
    }
  }
  if (!inMecha && player.pilot.onBarge) {
    const deck = G.barges.find(barge => overBargeDeck(barge, player.pilot));
    if (!deck) { player.pilot.onBarge = false; player.pilot.vz = 0; }
    else player.pilot.z = DECK_Z;
  }
  if (inMecha && input.jump && player.z <= (player.onBarge ? DECK_Z : 0) + 0.01 && player.dash <= 0) {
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
    const deck = G.barges.find(barge => overBargeDeck(barge, player));
    if (deck && player.vz <= 0 && player.z <= DECK_Z && player.z > DECK_Z - 1.25) {
      player.z = DECK_Z; player.vz = 0; player.onBarge = true;
    } else if (player.z <= 0) {
      player.onBarge = false;
      if (blocked(player.x, player.y, ctx.MW, false, null, false,
        { mechTiles: mechTilesOf(ctx, player) })) {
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
          damageEnemiesInRadius(ctx, player.x, player.y, 2.8, st.dmg * 2.5, player.id, "melee");
          player.skipperLanding = false;
          fx(player.x, player.y, "IMPACTO", "#67e8f9");
        }
      }
    }
  }

  const isFlying = inMecha
    ? (mechType === "Roamer" || mechType === "Stinger" || player.z > 0.15)
    : ((player.pilot.z || 0) > 0.15 || !!player.pilot.onBarge);
  const moving = Math.hypot(input.mx || 0, input.my || 0) > 0.05;
  player.pilot.moving = !inMecha && moving;
  const mechBonus = player.upgrades?.mechBonus?.[mechType] || {};
  // Carga de carcaças: até a capacidade, velocidade cheia; sobrecarga
  // até o dobro cai proporcionalmente até 50% e desliga o correr.
  // Rebocar o mecha caído de um colega continua a 75% (regra própria).
  const carcassLoad = inMecha ? towIds(player).length : 0;
  player.carcassLoad = carcassLoad;
  player.carcassCapacity = carcassCapacity(mechType);
  player.overloaded = inMecha && carcassOverloaded(carcassLoad, mechType);
  player.canRun = !player.overloaded;
  let speed = (inMecha ? st.spd * (1 + (mechBonus.spd || 0))
    : 3.2 * (player.upgrades?.fruitEffect === "podre" || player.upgrades?.fruitEffect === "raro" ? 1.3 : 1))
    * (inMecha ? carcassLoadSpeedFactor(carcassLoad, mechType) : 1)
    * (inMecha && player.towMechId ? 0.75 : 1); // reboque é do mecha, não do piloto
  // Água = terreno difícil (-30%: anda a 70%, Ygor 2026-12-24). Exceções:
  // quem voa (Roamer/Stinger, ou pulando — isFlying), Juggler
  // (ignoresDifficultTerrain na definição dele) e quem está no convés.
  // Piloto a pé segue a mesma regra dos 70%.
  // isDifficult espera coordenada de tile inteira.
  if (!isFlying && !(inMecha && baseStats.ignoresDifficultTerrain)
    && MAP.isDifficult?.(Math.floor(activeActor.x), Math.floor(activeActor.y)))
    speed *= WATER_SPEED_FACTOR;
  if (!inMecha && player.upgrades?.fruitEffect === "raro") {
    player.pilot.hp = Math.min(player.pilot.maxHp || ctx.PMAX, player.pilot.hp + 2 * dt);
  }
  if (inMecha && mechType === "Roamer" && moving) {
    const desired = Math.atan2(input.my, input.mx);
    const turn = Math.abs(Math.atan2(Math.sin(desired - player.ang), Math.cos(desired - player.ang)));
    speed *= Math.max(0.35, 1 - turn / Math.PI * 0.65);
  }

  if (player.defending) speed *= 0.55; // defendendo anda, não corre
  const activeConfig = getPlayerConfig(ctx, player);
  if (inMecha && activeConfig.bonus?.spd) speed *= activeConfig.bonus.spd;
  if (player.aura?.id === "vermelho") speed *= 1 + (player.aura.pct ?? 0.2); // aura vermelha: +20/30% velocidade
  if (inMecha && mechType === "Juggler" && player.weaponConfigIndex === 2
    && activeWeapons(player).some(inst => inst.reloading)) speed *= 0.55;
  const cannotWalk = inMecha && ((mechType === "Skipper" && player.weaponConfigIndex === 2)
    || (mechType === "Islander" && player.weaponConfigIndex === 2 && !player.grown));
  if (moving && player.dash <= 0 && !cannotWalk) {
    move(activeActor, input.mx * speed * dt, input.my * speed * dt, actorWidth, isFlying, ignoreHeight,
      inMecha ? { mechTiles: mechTilesOf(ctx, player) } : null);
    activeActor.ang = Math.atan2(input.my, input.mx);
    if (inMecha) player.ang = activeActor.ang;
  }
  // Fração da velocidade máxima nominal (pro contexto "correndo" da
  // sequência melee): velocidade real deste tick (com penalidades de
  // água/defesa/reboque e magnitude do input; dash conta 12) dividida
  // pela velocidade máxima do mecha (stats + bônus de config/aura).
  // Voo (Roamer/Stinger) entra igual: quem manda é a velocidade.
  {
    const maxSpeed = Math.max(0.01, st.spd * (1 + (mechBonus.spd || 0))
      * (activeConfig.bonus?.spd || 1)
      * (player.aura?.id === "vermelho" ? 1 + (player.aura.pct ?? 0.2) : 1));
    const actualSpeed = !inMecha ? 0
      : player.dash > 0 ? 12
      : moving && !cannotWalk ? Math.hypot(input.mx || 0, input.my || 0) * speed
      : 0;
    player.meleeSpeedFrac = actualSpeed / maxSpeed;
  }

  if (mechType === "Roamer" && player.captured) {
    const captured = G.enemies.find(enemy => enemy.id === player.captured);
    if (captured) {
      captured.x = player.x + Math.cos(player.aim) * 1.5;
      captured.y = player.y + Math.sin(player.aim) * 1.5;
    } else player.captured = null;
  }

  if (inMecha && player.onBarge && !G.barges.some(barge => overBargeDeck(barge, player))) {
    player.onBarge = false; player.vz = 0;
  }
  const auto = nearestEnemy(ctx, activeActor, 10);
  // Defendendo, a mira NÃO auto-gira pro atacante (senão o arco frontal
  // não faria sentido): só a mira manual muda a direção da defesa.
  player.aim = input.ax != null && (input.ax || input.ay)
    ? Math.atan2(input.ay, input.ax)
    : player.defending ? player.aim
    : auto ? Math.atan2(auto.y - activeActor.y, auto.x - activeActor.x) : (activeActor.ang || 0);

  if (inMecha && L(ctx, "regen") && player.hp > 0) {
    player.hp = Math.min(player.maxHp, player.hp + 1.5 * L(ctx, "regen") * dt);
  }
  // Perto da barcaça o mecha recupera vida (Ygor 2026-12-27): mesmo
  // raio da energia (footprint + 3), 2% do HP máximo por segundo —
  // voltar pra base conserta, sem cura instantânea que quebre a wave.
  // Quebrado não recupera: reinicia nos 40% de sempre.
  if (player.hp > 0 && player.wreck <= 0) {
    const barge = G.barges[player.base];
    if (barge && Math.abs(player.x - barge.x) < (barge.w || BARGE_W) / 2 + 3
      && Math.abs(player.y - barge.y) < (barge.d || BARGE_D) / 2 + 3) {
      player.hp = Math.min(player.maxHp,
        player.hp + player.maxHp * BARGE_HEAL_PCT_PER_S * dt);
    }
  }

  const carcassCount = towIds(player).length;
  const jugglerRateFactor = mechType === "Juggler" ? Math.max(0.2, 1 - carcassCount * 0.04) : 1;

  const equipped = inMecha ? activeWeapons(player) : [];
  updatePlayerWeapons(ctx, player, dt, !!input.fire && inMecha);
  // Tiros pendentes (sequência dupla do Teacher A)
  if (inMecha && player.pendingShots?.length) {
    for (const pending of player.pendingShots) pending.t -= dt;
    const ready = player.pendingShots.filter(pending => pending.t <= 0);
    player.pendingShots = player.pendingShots.filter(pending => pending.t > 0);
    for (const pending of ready) fireEquippedWeapon(ctx, player, pending.inst, pending.aim, true);
  }
    if ((input.fire || input.heavyAttack) && inMecha && input.meleeMode) {
      // Modo corpo a corpo: atirar usa só as armas melee da config ativa;
      // sem melee equipada, golpe básico do mecha. Ataque pesado
      // (heavyAttack) só vale aqui, com arma melee: sem arma melee ele
      // não dispara nem o golpe básico (comportamento atual intacto).
      const meleeWeapons = equipped.filter(inst => ctx.Wep.WEAPONS[inst.id]?.kind === "melee");
      if (meleeWeapons.length) {
        for (const inst of meleeWeapons) {
          if (inst.active) fireEquippedWeapon(ctx, player, inst, player.aim);
        }
      } else if (input.fire && (player.meleeCd = Math.max(0, (player.meleeCd || 0) - dt)) <= 0) {
        player.meleeCd = 0.45;
        for (const enemy of G.enemies) {
          const dx = enemy.x - player.x, dy = enemy.y - player.y;
          if (Math.hypot(dx, dy) > 2.2 + enemy.w / 2) continue;
          const diff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - player.aim),
            Math.cos(Math.atan2(dy, dx) - player.aim)));
          if (diff > 0.8) continue;
          damageEnemy(ctx, enemy, 35, "#fbbf24", player.id, 0, "melee");
          recoverGuard(player, 35);
          enemy.kx = (enemy.kx || 0) + Math.cos(player.aim) * 4;
          enemy.ky = (enemy.ky || 0) + Math.sin(player.aim) * 4;
        }
        // Golpe básico também bate em árvore/pedra na frente.
        if (ctx.MAP.decorNear) for (const deco of ctx.MAP.decorNear(player.x, player.y, 4.5)) {
          if (decorBroken(deco)) continue;
          const dx = deco.x - player.x, dy = deco.y - player.y;
          if (Math.hypot(dx, dy) > 2.2 + (deco.size || 1) / 2) continue;
          const diff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - player.aim),
            Math.cos(Math.atan2(dy, dx) - player.aim)));
          if (diff > 0.8) continue;
          damageDecor(ctx, deco, 35);
          recoverGuard(player, 35);
        }
        // Flash da área do golpe básico (só visual; dano já aplicado
        // acima, updateMeleeSwings ignora visualOnly).
        (G.meleeSwings ||= []).push({ id: G.nid++, owner: player.id,
          def: null, key: "base", heavy: false, visualOnly: true,
          x: player.x, y: player.y, aim: player.aim, t: 0, duration: 0.28,
          step: { shape: "arc", arcDeg: 92, reach: 2.2, sweep: "cw", rotDeg: 0 } });
      }
    } else if (input.fire && inMecha && mechType === "Opressor" && player.weaponConfigIndex === 2) {
      const mine = G.chakrams.filter(disc => disc.owner === player.id);
      player.cd -= dt;
      if (mine.length >= CHAKRAM.max) {
        // Tentou atirar com os 3 fora (novo aperto): recarrega puxando todos.
        if (!player.prevFire) recallChakrams(ctx, player);
      } else if (player.cd <= 0 && !(player.chakramReloadT > 0)
        && !mine.some(disc => disc.state === "return")) {
        spawnChakram(ctx, player, player.aim);
        player.cd = 0.4;
      }
    } else if (input.fire && equipped.length) {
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
        if (mechType === "Opressor" && player.weaponConfigIndex === 0
          && equipped.every(inst => inst.ammo <= 0 && !inst.reloading)) {
          const slowest = Math.max(...equipped.map(inst =>
            ctx.Wep.WEAPONS[inst.id]?.reloadTime || 1));
          for (const inst of equipped) {
            inst.reloading = true;
            inst.reloadProgress = 0; inst.reloadTotal = 0;
            inst.reloadTotal = slowest * 1.2;
          }
        }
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
  } else if (!inMecha) {
    // Piloto a pé atira com a pistola própria dele (ou Blaster
    // Alpha padrão sem nenhuma equipada): dano/cadência/velocidade/pente da arma.
    const inst = pilotWeaponOf(ctx, player);
    const def = ctx.Wep.WEAPONS[inst.id];
    inst.cooldown = Math.max(0, (inst.cooldown || 0) - dt);
    if (inst.reloading) {
      inst.reloadProgress = (inst.reloadProgress || 0) + dt;
      if (inst.reloadProgress >= (def.reloadTime || 1)) {
        inst.reloading = false; inst.ammo = inst.maxAmmo;
      }
    }
    if (input.fire && inst.cooldown <= 0 && !inst.reloading) {
      if (inst.ammo <= 0) { inst.reloading = true; inst.reloadProgress = 0; }
      else {
        inst.ammo--; inst.cooldown = def.fireRate || 0.35;
        const angle = player.aim;
        const count = def.type === "spread" ? (def.count || 1) : 1;
        for (let i = 0; i < count; i++) {
          const a = angle + (count > 1
            ? (i / (count - 1) - 0.5) * (def.spreadAngle || 0.3) : 0);
          G.shots.push({
            x: activeActor.x + Math.cos(a) * 0.4,
            y: activeActor.y + Math.sin(a) * 0.4,
            z0: (activeActor.tLevel ?? MAP.gz(activeActor.x, activeActor.y)) + 0.2,
            vx: Math.cos(a) * (def.spd || 16),
            vy: Math.sin(a) * (def.spd || 16),
            dmg: def.dmg || 6, f: "p", life: def.range || 0.9,
            sprite: def.bulletSprite || null, by: player.id
          });
        }
        if (inst.ammo <= 0) { inst.reloading = true; inst.reloadProgress = 0; }
      }
    }
  } else {
    player.cd -= dt;
    if (input.fire && player.cd <= 0) {
      const angle = player.aim;
      G.shots.push({
        x: activeActor.x + Math.cos(angle) * 0.8,
        y: activeActor.y + Math.sin(angle) * 0.8,
        z0: (activeActor.tLevel ?? (MAP.gz ? MAP.gz(activeActor.x, activeActor.y) : 0)) + (player.z || 0) + 0.5,
        vx: Math.cos(angle) * 16,
        vy: Math.sin(angle) * 16,
        dmg: st.dmg,
        f: "p",
        life: 0.9,
        ignoreTerrain: mechType === "Skipper",
        by: player.id
      });
      player.cd = st.rof / jugglerRateFactor;
    }
  }

  // Coleta automática de carcaças (Ygor 2026-12-28): passar por cima
  // pega, uma por vez a cada PICKUP_HOLD_INTERVAL; Q (pickup) liga e
  // desliga. Segurar o botão (pickupHeld) continua coletando no alcance
  // maior mesmo com a automática desligada. E (drop) solta, como antes.
  if (inMecha && input.pickup) {
    player.autoPickup = player.autoPickup === false;
    fx(player.x, player.y,
      player.autoPickup ? "🧲 Coleta automática ligada" : "🧲 Coleta automática desligada",
      player.autoPickup ? "#6ee7b7" : "#fbbf24");
  }
  const autoPickup = inMecha && player.autoPickup !== false;
  if (inMecha && (autoPickup || input.pickupHeld)) {
    player.pickupHoldT = (player.pickupHoldT || 0) - dt;
    if (player.pickupHoldT <= 0) {
      player.pickupHoldT = PICKUP_HOLD_INTERVAL;
      // Teto de coleta = dobro da capacidade (sobrecarga, Ygor
      // 2026-12-28); a troca automática só entra lotado no dobro.
      const capacity = carcassCapacity(mechType);
      const limit = carcassMaxLoad(mechType);
      const ids = towIds(player).filter(id => G.carcasses.some(item => item.id === id));
      // Coleta prioriza a carcaça de maior valor ao alcance (empate: a mais
      // perto). Lotado, troca automática: se a nova valer mais que a carregada
      // de menor valor, a menor sai (fica onde está) e a nova entra.
      // Automática só ao passar por cima (pegada do mecha + folga);
      // segurar alcança 2,5, como antes.
      const pickupRadius = input.pickupHeld
        ? 2.5 : mechTilesOf(ctx, player) / 2 + 0.6;
      const candidate = G.carcasses
        .filter(item => !item.by
          && Math.hypot(item.x - activeActor.x, item.y - activeActor.y) < pickupRadius)
        .sort((a, b) => carcassValue(b) - carcassValue(a)
          || Math.hypot(a.x - activeActor.x, a.y - activeActor.y)
            - Math.hypot(b.x - activeActor.x, b.y - activeActor.y))[0];
      if (candidate && ids.length < limit) {
        candidate.by = player.id;
        ids.push(candidate.id);
        player.tow = ids;
        const over = ids.length > capacity;
        fx(candidate.x, candidate.y,
          `🪝 ${ids.length}/${capacity}${over ? " ⚠️ sobrecarga" : ""}`,
          over ? (ids.length >= limit ? "#f87171" : "#fbbf24") : "#6ee7b7");
      } else if (candidate && ids.length >= limit) {
        const carried = ids.map(id => G.carcasses.find(item => item.id === id));
        const lowest = carried.reduce((min, item) =>
          carcassValue(item) < carcassValue(min) ? item : min, carried[0]);
        if (lowest && carcassValue(candidate) > carcassValue(lowest)) {
          lowest.by = null;
          candidate.by = player.id;
          player.tow = ids.filter(id => id !== lowest.id).concat(candidate.id);
          fx(candidate.x, candidate.y, `🪝 ${limit}/${capacity} ⚠️ sobrecarga`, "#f87171");
        }
      }
    }
  } else {
    player.pickupHoldT = 0;
  }
  if (!inMecha && input.pickup) {
    plowFertile(ctx, player);
    organizeCrop(ctx, player);
    harvestCrop(ctx, player);
    offerFruit(ctx, player);
  }
  if (input.drop && inMecha && player.towMechId) player.towMechId = null;
  if (input.drop && inMecha) {
    // Solta na direção encarada/mirada: mira manual quando há (mouse no PC,
    // joystick de tiro no celular); sem mira manual, a direção que o mecha
    // está encarando (último movimento) — nunca a mira automática no inimigo,
    // que fazia soltar atrás ao apontar pra barcaça.
    const angle = input.ax != null && (input.ax || input.ay)
      ? Math.atan2(input.ay, input.ax)
      : (player.ang ?? player.aim);
    dropTow(ctx, player, angle);
  }

  // Reboque ancorado no MECHA (atrás dele), mesmo com o piloto fora:
  // as carcaças esperam no mecha, não seguem o piloto.
  const ids = towIds(player).filter(id => G.carcasses.some(item => item.id === id));
  ids.forEach((id, index) => {
    const carcass = G.carcasses.find(item => item.id === id);
    const angle = player.ang ?? player.aim;
    const distance = Math.max(1.3, mechTilesOf(ctx, player) / 2 + 0.3) + index * 0.45;
    const targetX = player.x - Math.cos(angle) * distance;
    const targetY = player.y - Math.sin(angle) * distance;
    const blend = Math.min(1, 10 * dt);
    carcass.x += (targetX - carcass.x) * blend;
    carcass.y += (targetY - carcass.y) * blend;
  });
  player.tow = ids;

  // Rebocar o mecha caído de um colega (Ygor 2026-12-27): encostar e
  // apertar coletar engata; ele arrasta atrás igual carcaça; chegando
  // na barcaça do dono, volta a funcionar com HP cheio e o dono entra
  // de novo. Soltar (drop) desengata. Posição/wreck já vão no pack,
  // então o cliente vê o reboque sem formato novo.
  if (inMecha && !player.towMechId && (autoPickup || input.pickupHeld)) {
    const fallen = G.players.find(other => other.id !== player.id
      && other.wreck > 0 && other.mode === "pilot"
      && !G.players.some(p => p.towMechId === other.id)
      && Math.hypot(other.x - player.x, other.y - player.y) < 2.5);
    if (fallen) {
      player.towMechId = fallen.id;
      say(`🪝 ${player.name} rebocando o mecha de ${fallen.name}`, "#7dd3fc");
    }
  }
  if (player.towMechId) {
    const fallen = G.players.find(other => other.id === player.towMechId);
    if (!inMecha || player.wreck > 0 || !fallen || fallen.wreck <= 0) {
      player.towMechId = null;
    } else {
      const angle = player.ang ?? player.aim;
      const distance = Math.max(1.8, mechTilesOf(ctx, player) / 2 + 1.2);
      const blend = Math.min(1, 10 * dt);
      fallen.x += (player.x - Math.cos(angle) * distance - fallen.x) * blend;
      fallen.y += (player.y - Math.sin(angle) * distance - fallen.y) * blend;
      fallen.tLevel = player.tLevel;
      const home = G.barges[fallen.base];
      if (home && Math.abs(fallen.x - home.x) < (home.w || BARGE_W) / 2 + 1.2
        && Math.abs(fallen.y - home.y) < (home.d || BARGE_D) / 2 + 1.2) {
        fallen.wreck = 0;
        fallen.hp = fallen.maxHp;
        player.towMechId = null;
        say(`🤖 Mecha de ${fallen.name} de volta na barcaça`, "#7dd3fc");
      }
    }
  }

  if (!inMecha) {
    const barge = nearBarge(ctx, activeActor, 1.2);
    if (barge) barge.hp = Math.min(barge.maxHp, barge.hp + 12 * dt);
    // Mecha quebrou e o piloto chegou na barcaça: gera o mecha dele
    // de novo ali, HP cheio, mesma configuração (Ygor 2026-12-27).
    // É o mesmo mecha movido/gerado de novo — nunca um segundo. Só
    // com wreck ativo: sair do mecha por vontade não teleporta nada.
    if (barge && player.wreck > 0 && player.respawn <= 0) {
      player.wreck = 0;
      player.hp = player.maxHp;
      player.x = player.pilot.x;
      player.y = player.pilot.y;
      player.onBarge = !!player.pilot.onBarge;
      player.z = player.onBarge ? DECK_Z : 0;
      player.vz = 0;
      player.mode = "mecha";
      player.pilot.hp = player.pilot.maxHp || ctx.PMAX;
      say(`🤖 Mecha de ${player.name} gerado de novo na barcaça`, "#7dd3fc");
    }
  }
  player.prevFire = !!input.fire;
  input.reloadWeapon = null;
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
    const baseReloadMultiplier = (bonus.reloadSpd || 1.0) *
      (isActive ? 1 : (config.reloadWhileInactive ?? 1));

    for (const inst of loadout) {
      const def = Wep.WEAPONS[inst.id];
      if (!def) continue;
      // Recarga mais rápida (vermelho c da cópia + berloque).
      const reloadMultiplier = baseReloadMultiplier
        * (1 + (weaponFxOf(player, inst, def, "ranged").reload || 0));
      const magSize = inst.maxAmmo || def.magSize;
      inst.cooldown = Math.max(0, inst.cooldown - dt);
      if (def.reloadType === "magazine") {
        if (inst.reloading) {
          inst.reloadProgress += dt * reloadMultiplier;
          if (inst.reloadProgress >= (inst.reloadTotal || def.reloadTime)) {
            inst.ammo = magSize;
            inst.reloading = false;
            inst.reloadProgress = 0; inst.reloadTotal = 0;
          }
        }
      } else if (def.reloadType === "bullet") {
        if (inst.ammo >= magSize) inst.reloading = false;
        if (inst.ammo < magSize) {
          inst.reloadProgress += dt * reloadMultiplier;
          if (inst.reloadProgress >= (inst.reloadTotal || def.reloadTime)) {
            inst.ammo++;
            inst.reloadProgress = 0; inst.reloadTotal = 0;
          }
        }
      } else if (def.reloadType === "belt") {
        if (inst.ammo >= magSize) inst.reloading = false;
        if (isActive && isShooting) {
          inst.idleTimer = 0;
        } else {
          inst.idleTimer += dt;
          if (inst.idleTimer >= 0.3 && inst.ammo < magSize) {
            inst.reloadProgress += dt * reloadMultiplier;
            if (inst.reloadProgress >= (inst.reloadTotal || def.reloadTime)) {
              inst.ammo++;
              inst.reloadProgress = 0; inst.reloadTotal = 0;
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
  if (!configs.length || levelOf(player) < 2)
    return { letter: "—", name: "Sem configuração", slots: 1, weaponSize: ["S"], weaponKind: ["ranged", "melee"], fireMode: "single", bonus: {} };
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
      angle: 0, radius: 1.8, speed: 2, life: 20,
      dmg: teacherDroneDamage(ctx, player),
      hp: 300, maxHp: 300, color: player.color, sprite: null, fury: 0, shootCd: 0 };
    G.drones.push(drone);
  }
  drone.orderX = tx; drone.orderY = ty;
  const weapon = activeWeapons(player)[0];
  if (weapon) drone.weaponId = weapon.id;
  say("🛸 Drone posicionado!", "#7dd3fc");
}


// Pontos de saída (muzzle): círculo na altura do peito girando com a mira.
// 1 arma centro, 2 esquerda/direita, 3 centro+lados, 4 dois pares;
// Opressor (configs A/B) exceção: 2 de um lado e 1 do outro.
// Retorna deslocamentos laterais normalizados (-1..1).
export function muzzleOffsets(count, mechType = null, configIndex = 0) {
  if (count <= 1) return [0];
  if (mechType === "Opressor" && count === 3 && configIndex <= 1)
    return [-1, -0.45, 1];
  if (count === 2) return [-1, 1];
  if (count === 3) return [-1, 0, 1];
  if (count === 4) return [-1, -0.35, 0.35, 1];
  return Array.from({ length: count }, (_, i) => -1 + 2 * i / (count - 1));
}
const MUZZLE_RADIUS = 0.55; // tiles pro lado do centro
const MUZZLE_FORWARD = 0.45; // tiles à frente (altura do peito, z0 já +0.5)
const MUZZLE_CONVERGE = 8; // tiros convergem levemente pro ponto de mira
export function muzzleFor(actor, aimAngle, index, count, mechType = null, configIndex = 0) {
  const lateral = (muzzleOffsets(count, mechType, configIndex)[index] || 0) * MUZZLE_RADIUS;
  const fx = Math.cos(aimAngle), fy = Math.sin(aimAngle);
  const x = actor.x + fx * MUZZLE_FORWARD - fy * lateral;
  const y = actor.y + fy * MUZZLE_FORWARD + fx * lateral;
  const tx = actor.x + fx * MUZZLE_CONVERGE, ty = actor.y + fy * MUZZLE_CONVERGE;
  return { x, y, angle: Math.atan2(ty - y, tx - x), lateral };
}
// Ângulo aleatório dentro do cone de precisão da arma (cristal futuro
// estreita via player.coneBonusPct, ver coneDegFor em weapons.js).
function coneAngle(Wep, def, baseAngle, bonusPct = 0) {
  const half = Wep.coneDegFor(def, bonusPct) * Math.PI / 360;
  return baseAngle + (Math.random() * 2 - 1) * half;
}

// ===== Tiro múltiplo (multishot) e passiva da Opressor =====
// Passiva (Ygor 2026-12-24): após um abate, o PRIMEIRO tiro de cada arma
// de tiro da config atual sai com +300% de tiro múltiplo. Não é duração:
// cada arma guarda a carga (inst.opressorPassive) até atirar aquela arma;
// abate novo recarrega as armas da config do momento do abate. Chakram
// NÃO recebe (é exaltada corpo a corpo, não tiro; config X não tem arma
// de tiro, então abate nela não carrega nada — leitura sinalizada).
// Ordem de cálculo (Ygor): bônus de multishot que ela já tem primeiro
// (upgrade "multi": +100% por nível, +1 projétil), depois o +300% da
// passiva somado por cima: total% = existente% + passiva%. Projéteis =
// base × (1 + total%); fração vira chance de +1 projétil (regra do
// design de multishot fracionado). Ex.: base 1, multi nv.1, passiva:
// 1 × (1 + 1 + 3) = 5 projéteis. Escopeta base 6 só passiva: 24.
// Nota: o upgrade "multi" existia mas stats.shots nunca era aplicado no
// tiro — agora é (correção sinalizada no relatório).
export const OPRESSOR_PASSIVE_MULTISHOT = 3; // +300%
export function multishotCount(base, existingPct = 0, passivePct = 0, rng = Math.random) {
  const exact = base * (1 + existingPct + passivePct);
  const whole = Math.floor(exact);
  return whole + (rng() < exact - whole ? 1 : 0);
}
export const existingMultishotPct = (ctx, player) => L(ctx, "multi") * 1;
// Carrega a passiva nas armas de tiro da config atual. Retorna quantas.
export function grantOpressorPassive(ctx, player) {
  if (!player || player.mechType !== "Opressor") return 0;
  let charged = 0;
  for (const inst of activeWeapons(player)) {
    if (ctx.Wep.WEAPONS[inst.id]?.kind === "melee") continue;
    inst.opressorPassive = true;
    charged++;
  }
  return charged;
}
export const passiveChargesOf = (ctx, player) =>
  activeWeapons(player).filter(inst => inst.opressorPassive).length;


// ===== Golpe melee: sequências por contexto, timing, arremesso =====
// Arma do editor tem sequências por contexto (base/heavy/rising/
// falling/running; vazia usa a base): cada ataque usa o próximo golpe
// da sequência do contexto atual, com índice próprio por contexto
// (inst.seqIndex é um objeto por chave, pra não misturar).
// O golpe NÃO é instantâneo: ao atacar nasce um swing pendente
// (G.meleeSwings) com duração = tempo do golpe (x2 se pesado), posição
// e direção TRAVADAS no início (o mecha pode andar/mirar depois que a
// área fica onde o golpe começou — leitura documentada). Alvos são
// avaliados a cada tick contra a área travada, na posição atual deles:
// - progressive (padrão): alvo é atingido quando o progresso
//   t/duração alcança distDoMecha/reach (0..1; círculos usam
//   dist/(centerDist+radius)) — perto apanha antes de longe;
// - totalEnd: todos os alvos da área são atingidos no fim da duração.
// Cada alvo apanha uma vez por passada (arco >360 mantém as passadas
// extras, aplicadas juntas no momento do acerto). Dano por área/
// afinidade/knockback/recuperação de guarda valem como antes, no
// momento do acerto. Se ao fim ninguém foi atingido e a arma é
// arremessável, arremessa no fim (da posição/direção travadas).
// Multiplayer: dano é autoritativo no host como sempre; o pack leva
// só o mínimo do swing (dono/arma/posição/direção/progresso/pesado)
// pra cliente poder desenhar — cliente não calcula dano de swing.
// Valores ASSUMIDOS (aguardando o Ygor), num lugar só:
export const HEAVY_MELEE_DMG_MULT = 1.5; // pesado: +50% de dano
export const HEAVY_MELEE_TIME_MULT = 2; // pesado: tempo dobrado (metade da velocidade)
export const MELEE_RUN_SPEED_FRAC = 0.8; // correndo = acima de 80% da velocidade máxima
export const MELEE_SEQUENCE_KEYS = ["base", "heavy", "rising", "falling", "running"];
// Contexto do ataque: pesado > subindo > caindo > correndo > base.
// No ar = z acima do chão (convés da barcaça não conta como ar).
// Correndo usa player.meleeSpeedFrac (updatePlayer); voo conta pela
// velocidade, igual ao chão.
export function meleeContextOf(player, heavy = false) {
  if (heavy) return "heavy";
  const airborne = (player?.z || 0) > 0.05 && !player?.onBarge;
  if (airborne && (player.vz || 0) > 0) return "rising";
  if (airborne) return "falling";
  // Sobrecarregado de carcaças não corre, só anda (Ygor 2026-12-28):
  // mesmo com velocidade alta logo acima da capacidade, o contexto
  // "correndo" fica desligado até entregar e voltar pra capacidade.
  if (player?.canRun === false || player?.overloaded) return "base";
  if ((player?.meleeSpeedFrac || 0) > MELEE_RUN_SPEED_FRAC) return "running";
  return "base";
}
// Sequência efetiva do contexto: a do contexto, ou a base se vazia.
export function meleeSequenceOf(def, key = "base") {
  const sequences = def?.sequences || {};
  const own = Array.isArray(sequences[key]) && sequences[key].length
    ? sequences[key] : null;
  if (own) return own;
  if (Array.isArray(sequences.base) && sequences.base.length) return sequences.base;
  if (Array.isArray(def?.sequence) && def.sequence.length) return def.sequence;
  return null;
}
export function meleeStepOf(def, index = 0, key = "base") {
  const sequence = meleeSequenceOf(def, key);
  if (!sequence) return { n: 1, rotDeg: 0, dirDeg: 0, shape: "arc",
    sweepStyle: "progressive",
    arcDeg: def?.arcDeg ?? ((def?.arc || 1.6) * 180 / Math.PI),
    width: 1, reach: def?.reach || 2.2, centerDist: (def?.reach || 2.2) / 2,
    radius: Math.max(0.6, (def?.reach || 2.2) / 2), dmgMult: 1, sweep: "cw",
    time: def?.fireRate ?? 0.5 };
  return sequence[((index % sequence.length) + sequence.length) % sequence.length];
}
const stepRotRad = (step, aimAngle) =>
  aimAngle + (step.rotDeg ?? step.dirDeg ?? 0) * Math.PI / 180;
// Alvo dentro da área do golpe? Retorna quantas passadas ele toma.
// Formas: arc (setor; >360 acerta tudo ao redor e o excedente é uma
// SEGUNDA passada no setor excedente da varredura), line (retângulo
// width x reach), triangle (ápice no mecha, base width na frente a
// reach), circleNear/circleFar (círculo de raio radius com centro a
// centerDist na direção mira+rotDeg). Tudo girado por rotDeg.
export function meleeStepPasses(step, aimAngle, dx, dy, targetRadius = 0) {
  const dir = stepRotRad(step, aimAngle);
  const dist = Math.hypot(dx, dy);
  const along = dx * Math.cos(dir) + dy * Math.sin(dir);
  const side = -dx * Math.sin(dir) + dy * Math.cos(dir);
  if (step.shape === "line") {
    return along >= -targetRadius && along <= step.reach + targetRadius
      && Math.abs(side) <= (step.width || 1) / 2 + targetRadius ? 1 : 0;
  }
  if (step.shape === "triangle") {
    if (along < -targetRadius || along > step.reach + targetRadius) return 0;
    const frac = Math.max(0, Math.min(1, step.reach ? along / step.reach : 0));
    return Math.abs(side) <= (step.width || 1) / 2 * frac + targetRadius ? 1 : 0;
  }
  if (step.shape === "circleNear" || step.shape === "circleFar") {
    const cx = Math.cos(dir) * (step.centerDist || 0);
    const cy = Math.sin(dir) * (step.centerDist || 0);
    return Math.hypot(dx - cx, dy - cy) <= (step.radius || 0) + targetRadius ? 1 : 0;
  }
  if (dist > step.reach + targetRadius) return 0;
  const arcDeg = step.arcDeg || 90;
  const sign = step.sweep === "ccw" ? -1 : 1;
  // Posição do alvo ao longo da varredura, em graus desde a borda inicial.
  const start = dir - sign * Math.min(arcDeg, 360) * Math.PI / 360;
  let rel = (Math.atan2(dy, dx) - start) * sign * 180 / Math.PI;
  rel = ((rel % 360) + 360) % 360;
  if (arcDeg <= 360) return rel <= arcDeg ? 1 : 0;
  return 1 + (rel < arcDeg - 360 ? 1 : 0) + (arcDeg > 720 ? 1 : 0);
}
export function meleeStepHit(step, aimAngle, dx, dy, targetRadius = 0) {
  return meleeStepPasses(step, aimAngle, dx, dy, targetRadius) > 0
    ? Math.hypot(dx, dy) : -1;
}
// Progresso (0..1) em que o alvo apanha num golpe progressive:
// distância ao mecha normalizada pelo alcance da forma.
export function meleeHitTimingFrac(step, dx, dy) {
  const dist = Math.hypot(dx, dy);
  const span = (step.shape === "circleNear" || step.shape === "circleFar")
    ? (step.centerDist || 0) + (step.radius || 0)
    : (step.reach || 0);
  if (!span) return 0;
  return Math.max(0, Math.min(1, dist / span));
}
// Começa o golpe: cria o swing pendente e devolve a duração (s), ou
// false se a arma está fora/quebrada. Quem chama põe o cooldown.
function swingMelee(ctx, player, inst, def, bonus, aimAngle, heavy = false) {
  const { G, Wep, fx } = ctx;
  if (inst.thrown || inst.broken) return false;
  // Uma arma, um swing por vez: segurar o botão não sobrepõe golpe
  // novo no anterior (o cooldown já segura, isto é a trava do arremesso).
  if ((G.meleeSwings || []).some(swing => swing.inst === inst)) return false;
  const key = meleeContextOf(player, heavy);
  // Índice por contexto (migra o número antigo pra base).
  if (typeof inst.seqIndex === "number") inst.seqIndex = { base: inst.seqIndex };
  inst.seqIndex ||= {};
  const step = meleeStepOf(def, inst.seqIndex[key] || 0, key);
  inst.seqIndex[key] = (inst.seqIndex[key] || 0) + 1;
  const crystalFx = weaponFxOf(player, inst, def, "melee");
  // Velocidade de ataque (vermelho a): golpe e cooldown encurtam juntos.
  const duration = (step.time ?? def.fireRate ?? 0.5)
    * (heavy ? HEAVY_MELEE_TIME_MULT : 1) / (1 + (crystalFx.atkSpeed || 0));
  const baseDmg = def.dmg * (bonus.dmg || 1) * (1 + 0.15 * L(ctx, "dmg"))
    * (1 + (Number.isFinite(inst.copyBonus) ? inst.copyBonus
        : player.upgrades?.weaponBonus?.[inst.id] || 0))
    * (1 + (player.upgrades?.mechBonus?.[player.mechType]?.dmg || 0))
    * Wep.affinityFactor(player.mechType, def) * (step.dmgMult ?? 1)
    * (heavy ? HEAVY_MELEE_DMG_MULT : 1);
  const swing = {
    id: G.nid++, owner: player.id, player, inst, def, step, key, heavy,
    x: player.x, y: player.y, aim: aimAngle, // travados no início
    t: 0, duration, baseDmg, hitAny: false, hitIds: new Set(),
    critChance: crystalFx.critChance || 0, critDmg: crystalFx.critDmg || 0,
    eliteDmg: crystalFx.eliteDmg || 0
  };
  (G.meleeSwings ||= []).push(swing);
  // Feedback visual: flash da área desenhado a partir do swing
  // (game.js drawMeleeSwing), sincronizado pelo pack.
  return duration;
}
// Aplica o acerto de um alvo (inimigo ou mecha inimigo) no momento certo.
function applySwingHit(ctx, swing, target, passes, isMech) {
  const { Wep } = ctx;
  const { player, def, step } = swing;
  const dx = target.x - swing.x, dy = target.y - swing.y;
  const baseHit = Math.round(swing.baseDmg
    * Wep.meleeDistanceFactor(def, Math.hypot(dx, dy)));
  swing.hitAny = true;
  if (isMech) {
    const crit = rollCrystalCrit(swing.critChance, swing.critDmg);
    const dmg = Math.round(baseHit * crit.mult);
    target.hp -= dmg * passes;
    recoverGuard(player, dmg * passes);
    if (target.hp <= 0) { grantOpressorPassive(ctx, player); killEnemyMech(ctx, target); }
    return;
  }
  let total = 0;
  for (let pass = 0; pass < passes; pass++) {
    // Crítico roxo rola por alvo/passada; amarelo d só contra elite.
    const crit = rollCrystalCrit(swing.critChance, swing.critDmg);
    const dmg = Math.round(baseHit * crit.mult
      * (target.elite ? 1 + (swing.eliteDmg || 0) : 1));
    total += dmg;
    damageEnemy(ctx, target, dmg, "#fbbf24", player.id, crit.level, "melee");
  }
  recoverGuard(player, total);
  const dir = stepRotRad(step, swing.aim);
  target.kx = (target.kx || 0) + Math.cos(dir) * (def.knockback || 0);
  target.ky = (target.ky || 0) + Math.sin(dir) * (def.knockback || 0);
}
// Tick dos swings pendentes (perto do arremesso, no updateWorld).
export function updateMeleeSwings(ctx, dt) {
  const { G } = ctx;
  if (!G.meleeSwings?.length) return;
  for (const swing of [...G.meleeSwings]) {
    swing.t += dt;
    const progress = swing.duration > 0
      ? Math.min(1, swing.t / swing.duration) : 1;
    const done = swing.t >= swing.duration;
    if (swing.visualOnly) { if (done) swing.dead = true; continue; }
    // totalEnd: nada antes do fim; progressive: acerta ao longo do tempo.
    if (swing.step.sweepStyle !== "totalEnd" || done) {
      const check = (target, radius, isMech) => {
        const tag = (isMech ? "m" : "e") + target.id;
        if (swing.hitIds.has(tag) || target.hp <= 0) return;
        // Mesma camada: melee dentro da caverna alcança quem está
        // dentro; não atravessa teto/parede pra quem está em cima.
        const owner = G.players.find(pl => pl.id === swing.owner);
        const ownerLevel = owner?.tLevel ?? ctx.MAP.gz(swing.x, swing.y);
        const targetLevel = target.tLevel ?? ctx.MAP.gz(target.x, target.y);
        if (Math.abs(targetLevel - ownerLevel) > 1.1) return;
        const dx = target.x - swing.x, dy = target.y - swing.y;
        const passes = meleeStepPasses(swing.step, swing.aim, dx, dy, radius);
        if (!passes) return;
        if (swing.step.sweepStyle !== "totalEnd"
          && progress < meleeHitTimingFrac(swing.step, dx, dy)) return;
        swing.hitIds.add(tag);
        applySwingHit(ctx, swing, target, passes, isMech);
      };
      for (const enemy of G.enemies) check(enemy, enemy.w / 2, false);
      for (const mech of G.enemyMechs || []) check(mech, 0.8, true);
      // Bater em árvore/pedra também quebra (mesma área/timing do golpe).
      if (ctx.MAP.decorNear) {
        const reach = (swing.step.reach || 2.2) + (swing.step.radius || 0) + 2.2;
        for (const deco of ctx.MAP.decorNear(swing.x, swing.y, reach)) {
          if (decorBroken(deco)) continue;
          const tag = "d" + (deco.id ?? `${deco.x},${deco.y}`);
          if (swing.hitIds.has(tag)) continue;
          const dx = deco.x - swing.x, dy = deco.y - swing.y;
          const passes = meleeStepPasses(swing.step, swing.aim, dx, dy, (deco.size || 1) / 2);
          if (!passes) continue;
          if (swing.step.sweepStyle !== "totalEnd"
            && progress < meleeHitTimingFrac(swing.step, dx, dy)) continue;
          swing.hitIds.add(tag);
          swing.hitAny = true;
          const dmg = Math.round(swing.baseDmg
            * ctx.Wep.meleeDistanceFactor(swing.def, Math.hypot(dx, dy)));
          damageDecor(ctx, deco, dmg * passes);
          recoverGuard(swing.player, dmg * passes);
        }
      }
    }
    if (done) {
      swing.dead = true;
      // Arremesso (editor): golpe que não acertou ninguém arremessa a
      // arma no fim do swing, da posição/direção travadas.
      if (!swing.hitAny && swing.def.throwable?.enabled && !swing.inst.thrown)
        throwMelee(ctx, swing.player, swing.inst, swing.def, swing.aim,
          swing.baseDmg, swing);
    }
  }
  G.meleeSwings = G.meleeSwings.filter(swing => !swing.dead);
}
// Arma arremessada: voa, acerta o primeiro inimigo (dano melee) e
// volta pra mão (returns) ou não volta: "cai" fica no chão pra pegar
// passando por cima, "quebra" fica inutilizável na expedição,
// "some" sai da config na expedição. Enquanto fora, não dá pra usar.
export function throwMelee(ctx, player, inst, def, aimAngle, baseDmg, origin = null) {
  const { G } = ctx;
  inst.thrown = true;
  const crystalFx = weaponFxOf(player, inst, def, "melee");
  const item = { id: G.nid++, owner: player.id, weaponId: def.id, inst,
    x: origin?.x ?? player.x, y: origin?.y ?? player.y,
    vx: Math.cos(aimAngle) * 14,
    vy: Math.sin(aimAngle) * 14, state: "out",
    travelled: 0, range: def.throwable.range || 8,
    // Amarelo a corpo a corpo: dano do golpe arremessado.
    dmg: Math.round((baseDmg ?? def.dmg) * (def.throwable.dmgMult ?? 1)
      * (1 + (crystalFx.thrownDmg || 0))),
    critChance: crystalFx.critChance || 0, critDmg: crystalFx.critDmg || 0,
    eliteDmg: crystalFx.eliteDmg || 0 };
  (G.thrownMelee ||= []).push(item);
  return item;
}
function settleThrown(ctx, item, owner) {
  const def = ctx.Wep.WEAPONS[item.weaponId];
  if (def?.throwable?.returns) { item.state = "return"; return; }
  const fate = def?.throwable?.onNoReturn || "cai";
  if (fate === "cai") { item.state = "dropped"; item.vx = item.vy = 0; return; }
  if (fate === "quebra") { item.inst.broken = true; item.inst.thrown = false; item.dead = true; return; }
  // "some": sai da config do jogador nesta expedição.
  if (owner) for (const loadout of owner.loadouts || []) {
    const at = loadout.indexOf(item.inst);
    if (at >= 0) loadout.splice(at, 1);
  }
  item.dead = true;
}
export function updateThrownMelee(ctx, dt) {
  const { G } = ctx;
  if (!G.thrownMelee?.length) return;
  for (const item of G.thrownMelee) {
    const owner = G.players.find(pl => pl.id === item.owner);
    if (item.state === "dropped") {
      if (owner && Math.hypot(owner.x - item.x, owner.y - item.y) < 1.2) {
        item.inst.thrown = false; item.dead = true;
        ctx.fx(item.x, item.y, "🗡️", "#fbbf24");
      }
      continue;
    }
    if (item.state === "return") {
      if (!owner) { item.dead = true; continue; }
      const dx = owner.x - item.x, dy = owner.y - item.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) { item.inst.thrown = false; item.dead = true; continue; }
      item.x += dx / dist * 16 * dt;
      item.y += dy / dist * 16 * dt;
      continue;
    }
    // "out": voando pra longe.
    item.x += item.vx * dt;
    item.y += item.vy * dt;
    item.travelled += Math.hypot(item.vx, item.vy) * dt;
    const enemy = G.enemies.find(e => e.hp > 0 && !e.capturedBy
      && Math.hypot(e.x - item.x, e.y - item.y) < e.w / 2 + 0.4);
    const mech = !enemy && (G.enemyMechs || []).find(m => m.hp > 0
      && Math.hypot(m.x - item.x, m.y - item.y) < 1.1);
    // Arremesso também bate em árvore/pedra no caminho.
    const deco = !enemy && !mech && ctx.MAP.decorNear
      ? ctx.MAP.decorNear(item.x, item.y, 2.2).find(d => !decorBroken(d)
        && Math.abs(item.x - d.x) < (d.size || 1) / 2 + 0.2
        && Math.abs(item.y - d.y) < (d.size || 1) / 2 + 0.2)
      : null;
    if (deco) {
      damageDecor(ctx, deco, item.dmg);
      if (owner) recoverGuard(owner, item.dmg);
      settleThrown(ctx, item, owner);
    } else
    if (enemy) {
      const crit = rollCrystalCrit(item.critChance, item.critDmg);
      const dmg = Math.round(item.dmg * crit.mult
        * (enemy.elite ? 1 + (item.eliteDmg || 0) : 1));
      damageEnemy(ctx, enemy, dmg, "#fbbf24", item.owner, crit.level, "melee");
      if (owner) recoverGuard(owner, dmg);
      settleThrown(ctx, item, owner);
    } else if (mech) {
      mech.hp -= Math.round(item.dmg
        * rollCrystalCrit(item.critChance, item.critDmg).mult);
      if (owner) recoverGuard(owner, item.dmg);
      if (mech.hp <= 0) { grantOpressorPassive(ctx, owner); killEnemyMech(ctx, mech); }
      settleThrown(ctx, item, owner);
    } else if (item.travelled >= item.range) {
      settleThrown(ctx, item, owner);
    }
  }
  G.thrownMelee = G.thrownMelee.filter(item => !item.dead);
}

function fireEquippedWeapon(ctx, player, inst, aimAngle, isPending = false) {
  const { G, MAP, Wep, UPG, fx } = ctx;
  const def = Wep.WEAPONS[inst.id];
  const config = getPlayerConfig(ctx, player);
  const bonus = config.bonus || {};

  if (def.reloadType === "magazine" && inst.reloading) {
    // Recarga NÃO cancela ao tentar atirar: só clique seco (throttle 0,25s),
    // sincronizado via dryClickSeq pro cliente tocar o som.
    if (!(player.dryClickCd > 0)) {
      player.dryClickCd = 0.25;
      player.dryClickSeq = (player.dryClickSeq || 0) + 1;
    }
    return false;
  }

  if (inst.ammo <= 0) {
    if (def.reloadType === "magazine") {
      inst.reloading = true;
      inst.reloadProgress = 0; inst.reloadTotal = 0;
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
  if (def.kind === "melee") {
    // Ataque pesado só em meleeMode com arma melee (fora disso, o
    // botão pesado não faz nada e o comportamento atual fica intacto).
    const heavy = !!(player.input?.heavyAttack && player.input?.meleeMode);
    // Cooldown = tempo do golpe usado (x2 se pesado). O multiplicador
    // de cadência da config não encurta golpe melee: senão o próximo
    // swing começaria antes deste terminar.
    const duration = swingMelee(ctx, player, inst, def, bonus, aimAngle, heavy);
    if (duration === false) return false;
    inst.cooldown = duration;
    return true;
  }
  // Efeitos da cópia + berloque (+ mecha, se exaltada): cadência
  // (vermelho a), dano (amarelo a), cone (amarelo c — já inclui o
  // coneBonusPct do berloque), alcance (amarelo e), velocidade do
  // projétil (vermelho b) e crítico/elite que viajam no tiro.
  const crystalFx = weaponFxOf(player, inst, def, "ranged");
  fireRateMult *= 1 + (crystalFx.fireRate || 0);
  inst.cooldown = def.fireRate / fireRateMult;
  inst.ammo--;

  const dmgMult = (bonus.dmg || 1.0) * (1 + 0.15 * L(ctx, "dmg"))
    * (1 + (Number.isFinite(inst.copyBonus) ? inst.copyBonus
        : player.upgrades?.weaponBonus?.[inst.id] || 0))
    * (1 + (player.upgrades?.mechBonus?.[player.mechType]?.dmg || 0))
    * (1 + (crystalFx.dmg || 0));
  let dmg = Math.round(def.dmg * dmgMult * attrPctForLevel(levelOf(player)));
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
  const z0 = (player.tLevel ?? (MAP.gz ? MAP.gz(player.x, player.y) : 0)) + (player.z || 0) + 0.5;
  const bulletSprite = def.bulletSprite || "sprites/effects/laserBlue12.png";
  // Ponto de saída desta arma entre as de tiro equipadas na config ativa.
  const rangedEquipped = activeWeapons(player)
    .filter(w => Wep.WEAPONS[w.id]?.kind !== "melee");
  const muzzle = muzzleFor(player, aimAngle,
    Math.max(0, rangedEquipped.indexOf(inst)), Math.max(1, rangedEquipped.length),
    player.mechType, player.weaponConfigIndex || 0);

  // Tiro múltiplo: bônus existente primeiro, passiva da Opressor depois
  // (consome a carga desta arma só quando o tiro realmente sai).
  const passivePct = inst.opressorPassive
    ? OPRESSOR_PASSIVE_MULTISHOT + (circlePassiveFx(player).passiveMultishot || 0) : 0;
  if (passivePct) inst.opressorPassive = false;
  const projectileCount = base => multishotCount(base,
    existingMultishotPct(ctx, player), passivePct);

  if (def.type === "spread") {
    for (let i = 0; i < projectileCount(def.count); i++) {
      // Fragmentos aleatórios dentro do cone (não leque determinístico).
      const angle = coneAngle(Wep, def, muzzle.angle, crystalFx.cone || 0);
      G.shots.push({
        x: muzzle.x, y: muzzle.y, z0,
        vx: Math.cos(angle) * def.spd * (1 + (crystalFx.projectileSpeed || 0)),
        vy: Math.sin(angle) * def.spd * (1 + (crystalFx.projectileSpeed || 0)),
        dmg, life: def.range * (bonus.range || 1) * (1 + (crystalFx.range || 0)),
        f: "p", by: player.id,
        critChance: crystalFx.critChance || 0, critDmg: crystalFx.critDmg || 0,
        eliteDmg: crystalFx.eliteDmg || 0,
        pierce: (def.pierce || 0) + shotTags.pierceBonus, tags: shotTags,
        sprite: bulletSprite, ignoreCover: player.mechType === "Skipper", ignoreTerrain: player.mechType === "Skipper"
      });
    }
  } else if (def.type === "grenade") {
    const aoeBonus = bonus.aoeRadius || 1.0;
    for (let i = 0; i < projectileCount(1); i++) {
      const angle = coneAngle(Wep, def, muzzle.angle, crystalFx.cone || 0);
      G.shots.push({
        x: muzzle.x, y: muzzle.y, z0,
        vx: Math.cos(angle) * def.spd * (1 + (crystalFx.projectileSpeed || 0)),
        vy: Math.sin(angle) * def.spd * (1 + (crystalFx.projectileSpeed || 0)),
        dmg, life: def.range * (bonus.range || 1) * (1 + (crystalFx.range || 0)),
        aoe: def.aoe * aoeBonus, f: "bomb", by: player.id,
        critChance: crystalFx.critChance || 0, critDmg: crystalFx.critDmg || 0,
        eliteDmg: crystalFx.eliteDmg || 0,
        sprite: bulletSprite
      });
    }
  } else {
    for (let i = 0; i < projectileCount(1); i++) {
      const angle = coneAngle(Wep, def, muzzle.angle, crystalFx.cone || 0);
      G.shots.push({
        x: muzzle.x, y: muzzle.y, z0,
        vx: Math.cos(angle) * def.spd * (1 + (crystalFx.projectileSpeed || 0)),
        vy: Math.sin(angle) * def.spd * (1 + (crystalFx.projectileSpeed || 0)),
        dmg, life: def.range * (bonus.range || 1) * (1 + (crystalFx.range || 0)),
        pierce: def.pierce || 0, f: "p", by: player.id,
        critChance: crystalFx.critChance || 0, critDmg: crystalFx.critDmg || 0,
        eliteDmg: crystalFx.eliteDmg || 0,
        sprite: bulletSprite
      });
    }
  }

  if (inst.ammo <= 0 && def.reloadType === "magazine") {
    inst.reloading = true;
    inst.reloadProgress = 0; inst.reloadTotal = 0;
  }
  return true;
}

// Dano do tiro do drone do Teacher (Ygor 2026-12-28): dano efetivo
// da arma equipada na configuração Y (Pastor de Drones) — mesma conta
// do tiro dela (bônus da config Y, upgrade de dano, cópia, bônus do
// mecha, cristal da cópia/berloque, atributo por nível) — vezes o
// droneDmg da configuração vigente. Sem arma no Y: fallback antigo,
// 35% do dano base do mecha, ainda com o droneDmg vigente.
export function teacherDroneDamage(ctx, player) {
  const droneDmg = getPlayerConfig(ctx, player).bonus?.droneDmg || 1;
  const configs = (ctx.MECHS.Teacher?.configs) || [];
  const yIndex = configs.findIndex(c => c.letter === "Y");
  const inst = yIndex >= 0 ? player.loadouts?.[yIndex]?.[0] : null;
  const def = inst ? ctx.Wep?.WEAPONS[inst.id] : null;
  if (!inst || !def) return stats(ctx, player).dmg * 0.35 * droneDmg;
  const crystalFx = weaponFxOf(player, inst, def, "ranged");
  const dmgMult = ((configs[yIndex].bonus || {}).dmg || 1)
    * (1 + 0.15 * L(ctx, "dmg"))
    * (1 + (Number.isFinite(inst.copyBonus) ? inst.copyBonus
        : player.upgrades?.weaponBonus?.[inst.id] || 0))
    * (1 + (player.upgrades?.mechBonus?.[player.mechType]?.dmg || 0))
    * (1 + (crystalFx.dmg || 0));
  return Math.round(def.dmg * dmgMult * attrPctForLevel(levelOf(player))) * droneDmg;
}

function useSpecial1(ctx, player, input) {
  const { G, MAP, MECHS, UPG, fx } = ctx;
  const type = player.mechType;
  const st = stats(ctx, player);
  const groundZ = (player.tLevel ?? (MAP.gz ? MAP.gz(player.x, player.y) : 0));

  switch (type) {
    case "Teacher": {
      // Prole: só energia, sem carcaças. Solta até 2: primeiro os
      // guardados (metade do custo, já cobrado em skillCost), depois
      // novos até o teto de 4 no total (Ygor 2026-12-28).
      const plan = teacherDronePlan(ctx, player);
      const dmg = teacherDroneDamage(ctx, player);
      let orbit = plan.outside.length;
      const place = drone => {
        const angle = Math.random() * Math.PI * 2;
        drone.inside = false;
        drone.x = player.x + Math.cos(angle) * 1.5;
        drone.y = player.y + Math.sin(angle) * 1.5;
        drone.angle = angle;
        drone.radius = 1.8 + (orbit % 4) * 0.6;
        drone.speed = 2 + (orbit % 4) * 0.5;
        const sfx = circleSummonFx(player);
        drone.life = 20 * (1 + (sfx.summonLife || 0));
        drone.dmg = dmg * (1 + (sfx.summonDmg || 0));
        drone.speed *= 1 + (sfx.summonSpeed || 0);
        drone.orderX = null; drone.orderY = null;
        orbit++;
      };
      plan.stored.slice(0, plan.release).forEach(place);
      for (let i = 0; i < plan.create; i++) {
        const drone = {
          id: G.nid++, owner: player.id, x: player.x, y: player.y,
          color: player.color,
          sprite: "sprites/actors/enemies/fish_grey.png"
        };
        place(drone);
        G.drones.push(drone);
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
      G.blocks.push({ id: G.nid++, x: bx, y: by, hp: 3, life: 20, age: 0 });
      player.specialCd = 5;
      fx(bx, by, "BLOCO", "#a3e635");
      // Bloco erguido dentro da bolha CHUTA a bolha ~5 quadrinhos pra
      // direção oposta, levando quem está preso junto (design do Ygor).
      for (const bubble of G.bubbles || []) {
        if (Math.hypot(bubble.x - bx, bubble.y - by) > bubble.r) continue;
        const ang = Math.atan2(bubble.y - player.y, bubble.x - player.x);
        const dx = Math.cos(ang) * 5, dy = Math.sin(ang) * 5;
        for (const enemy of G.enemies) {
          if (enemy.hp > 0 && Math.hypot(enemy.x - bubble.x, enemy.y - bubble.y) <= bubble.r + 1) {
            enemy.x += dx; enemy.y += dy;
          }
        }
        bubble.x += dx; bubble.y += dy;
        fx(bubble.x, bubble.y, "🧲 BOLHA CHUTADA", "#38bdf8");
      }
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
      // Bomba pelos círculos (lógica de Ygor): vermelho mais longe,
      // amarelo mais dano, azul bomba a mais; secundárias nv.5 e
      // variantes vão grudadas na bomba pras minas herdarem.
      const bfx = circleSkillFx(player, 1);
      player.bombStreak = (player.bombStreak || 0) + 1;
      const streakMult = 1 + (bfx.bombStreak || 0)
        * Math.min(5, player.bombStreak - 1);
      const count = 1 + Math.floor(bfx.bombCount || 0)
        + (Math.random() < ((bfx.bombCount || 0) % 1) ? 1 : 0);
      for (let i = 0; i < count; i++) {
        const direction = player.aim + (i - (count - 1) / 2) * 0.18;
        G.shots.push({
          x: player.x, y: player.y, z0: groundZ + 0.5,
          vx: Math.cos(direction) * 9 * (1 + (bfx.bombRange || 0) / 2),
          vy: Math.sin(direction) * 9 * (1 + (bfx.bombRange || 0) / 2),
          f: "bomb", dmg: st.dmg * 1.2 * (1 + (bfx.bombDmg || 0)) * streakMult,
          life: 1.2 * (1 + (bfx.bombRange || 0) / 2), by: player.id,
          circleBomb: { blast: bfx.bombBlast || 0, mineArea: bfx.mineArea || 0,
            chain: bfx.mineChain || 0, knock: bfx.mineKnock || 0,
            heal: bfx.mineHeal || 0 }
        });
      }
      player.specialCd = 7;
      return;
    }
  }
}

function useSpecial2(ctx, player, input) {
  const { G, MAP, MECHS, UPG, fx } = ctx;
  const type = player.mechType;
  const st = stats(ctx, player);
  const groundZ = (player.tLevel ?? (MAP.gz ? MAP.gz(player.x, player.y) : 0));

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
          damageEnemy(ctx, enemy, st.dmg * 2, "#7dd3fc", player.id, 0, "other");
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
    case "Opressor": {
      player.special2Cd = 20;
      if (!(player.buffs || []).length) {
        fx(player.x, player.y, "SEM BUFFS — use a skill 1 antes", "#f0abfc");
        return;
      }
      const stretch = 2 * (1 + (circleSkillFx(player, 2).buffDuration || 0));
      for (const buff of player.buffs || []) buff.t *= stretch;
      const types = new Set((player.buffs || []).map(buff => buff.type));
      if (types.size === 3 && player.weaponConfigIndex === 2) {
        // Momento especial: lança 3 chakrams ao redor dela de uma vez.
        G.chakrams = G.chakrams.filter(disc => disc.owner !== player.id);
        player.chakramReloadT = 0;
        for (let i = 0; i < CHAKRAM.max; i++)
          spawnChakram(ctx, player, player.aim + i * Math.PI * 2 / 3, 4);
      }
      fx(player.x, player.y, "🌀 BUFFS DOBRADOS", "#f0abfc");
      return;
    }
    case "Watcher": {
      damageEnemiesInRadius(ctx, player.x, player.y, 3.2, st.dmg * 1.5, player.id, "other");
      player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.15);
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
  Object.assign(player.pilot, { x: barge.x, y: barge.y + barge.d / 2 + 0.6, hp: ctx.PMAX });
  ctx.fixPos(player.pilot, ctx.PW);
  player.mode = "pilot";
  player.respawn = 0;
}

// HP máximo num cálculo só (bug 2026-12-20, corrigido 2026-12-27):
// (base × nível + Chapas) × cristal/glândula (mechBonus.hp) × bônus de
// HP da configuração (Islander A 1,15 / B 1,4) × aura azul. Islander
// crescido: teto de pelo menos os 8.000 da forma crescida enquanto
// durar. updatePlayer reaplica todo frame e corta o HP atual se o
// teto cair; teto que sobe não cura de graça (level-up e aura azul
// escalam proporcionalmente nos seus próprios pontos).
export function mechMaxHp(ctx, player) {
  const mech = ctx.MECHS[player.mechType] || ctx.MECHS.Watcher;
  // Config do MECHA mesmo com piloto fora dele (getPlayerConfig
  // devolveria a do piloto e o teto cairia ao sair do mecha).
  const configs = mech.configs || [];
  const configBonus = (levelOf(player) >= 2 && configs.length
    ? configs[((player.weaponConfigIndex || 0) % configs.length + configs.length) % configs.length]
    : {}).bonus || {};
  const pct = attrPctForLevel(levelOf(player));
  const computed = Math.round((mech.hp * pct + 40 * L(ctx, "hull"))
    * (1 + (player.upgrades?.mechBonus?.[player.mechType]?.hp || 0))
    * (configBonus.hp || 1)
    * (player.aura?.id === "azul" ? 1 + (player.aura.pct ?? 0.2) : 1));
  return player.grown && mech.grown?.hp ? Math.max(computed, mech.grown.hp) : computed;
}
function stats(ctx, player) {
  const { MECHS } = ctx;
  const mech = MECHS[player.mechType] || MECHS.Watcher;
  const fireRateMult = player.furyHive > 0 ? 2.0 : 1.0;
  const configBonus = getPlayerConfig(ctx, player).bonus || {};
  const speedMult = (player.furyHive > 0 ? 1.5 : 1.0) * (configBonus.spd || 1);
  const pct = attrPctForLevel(levelOf(player));
  return {
    // Base do dano das habilidades; bônus de dano do mecha vale aqui
    // e nas armas de tiro/corpo a corpo (Ygor 2026-12-25).
    dmg: mech.damage * pct * (1 + 0.15 * L(ctx, "dmg"))
      * (1 + (player.upgrades?.mechBonus?.[player.mechType]?.dmg || 0))
      * (1 + (mechFxOf(player).skillDmg || 0)), // já inclui berloque
    rof: mech.rate / (1 + 0.12 * L(ctx, "rof")) / fireRateMult,
    hp: mechMaxHp(ctx, player),
    // Velocidade escala mais suave (50% + 50% do atributo) pra não travar o jogo.
    spd: mech.speed * (0.5 + 0.5 * pct) * (1 + 0.08 * L(ctx, "speed")) * speedMult
      * (1 + (mechFxOf(player).spd || 0)),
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
    barge.w = BARGE_W; barge.d = BARGE_D; // footprint da estrutura de blocos 5x9
    barge.maxHp = 5000 + 500 * L(ctx, "barge");
    barge.hp = Math.min(barge.hp, barge.maxHp);
    // Escudo da barcaça: regenera após 2s sem tomar dano.
    barge.maxShield = 1000;
    if (barge.shield == null) barge.shield = barge.maxShield;
    barge.shieldCd = Math.max(0, (barge.shieldCd || 0) - dt);
    if (barge.shieldCd <= 0) {
      barge.shield = Math.min(barge.maxShield, barge.shield + 80 * dt);
    }
    if (L(ctx, "turret") && (barge.cd -= dt) <= 0) {
      const enemy = nearestEnemy(ctx, barge, 8);
      if (enemy) {
        const angle = Math.atan2(enemy.y - barge.y, enemy.x - barge.x);
        G.shots.push({
          x: barge.x, y: barge.y,
          z0: (MAP.gz ? MAP.gz(barge.x, barge.y) : 0) + BARGE_BASE_Z + 1,
          vx: Math.cos(angle) * 14, vy: Math.sin(angle) * 14,
          dmg: 8 * L(ctx, "turret"), f: "p", life: 0.8
        });
        barge.cd = 0.7;
      }
    }
    for (const player of G.players) {
      // Subir na barcaça (Ygor 2026-12-26): de mecha também, não só a pé.
      // Quem está no ar sobre o convés não é expulso pelo pushOut — o
      // pouso (updatePlayer) marca onBarge. Antes o pushOut rodava com
      // z < DECK_Z durante todo o pulo do mecha (altura máx. ~1,0) e
      // jogava ele pra fora antes de pousar; só o piloto (pulo mais alto)
      // conseguia ficar.
      const climbing = actor => overBargeDeck(barge, actor)
        && ((actor.z || 0) > 0.35 || (actor.vz || 0) > 0);
      if (!player.onBarge && (player.z || 0) < DECK_Z && !climbing(player))
        ctx.pushOut(player, barge);
      if (!player.pilot.onBarge && (player.pilot.z || 0) < DECK_Z && !climbing(player.pilot))
        ctx.pushOut(player.pilot, barge);
    }
  });
}

function nearBarge(ctx, actor, extra) {
  return ctx.G.barges.find(barge =>
    Math.abs(actor.x - barge.x) < (barge.w || BARGE_W) / 2 + extra
    && Math.abs(actor.y - barge.y) < (barge.d || BARGE_D) / 2 + extra);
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
    const owner = G.players.find(p => p.id === drone.owner);
    if (drone.inside) { // guardado dentro do Teacher: não orbita nem atira
      if (owner) { drone.x = owner.x; drone.y = owner.y; }
      continue;
    }
    drone.life -= dt;
    if (drone.life <= 0) {
      // Vida acabou: volta pra dentro do Teacher (guardado), não some.
      drone.inside = true;
      drone.orderX = null; drone.orderY = null;
      if (owner) { drone.x = owner.x; drone.y = owner.y; }
      continue;
    }
    if (owner?.mechType === "Teacher")
      drone.dmg = teacherDroneDamage(ctx, owner);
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
        damageEnemiesInRadius(ctx, clone.x, clone.y, 2.5, 40, clone.owner, "other");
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
            z0: (clone.tLevel ?? (MAP.gz ? MAP.gz(clone.x, clone.y) : 0)) + 0.5,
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

// Bolha magnética do Juggler (skill 3): puxa quem está dentro ou a até
// 1 bloco da borda pro centro e segura; tiros que cruzam a bolha são
// interceptados em updateShots. No fim, explode repetindo o dano total.
function updateBubbles(ctx, dt) {
  const { G, fx } = ctx;
  G.bubbles = (G.bubbles || []).filter(bubble => {
    bubble.t -= dt;
    for (const enemy of G.enemies) {
      if (enemy.hp <= 0 || enemy.capturedBy) continue;
      const dx = bubble.x - enemy.x, dy = bubble.y - enemy.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= bubble.r + 1) {
        bubble.trappedIds.add(enemy.id);
        if (dist > 0.4) {
          const pull = Math.min(dist, 6 * dt);
          enemy.x += dx / dist * pull;
          enemy.y += dy / dist * pull;
        }
        enemy.kx = 0; enemy.ky = 0;
      }
    }
    if (bubble.t > 0) return true;
    // Explosão final: repete o dano total em cada inimigo ainda preso.
    const trapped = G.enemies.filter(e => e.hp > 0
      && Math.hypot(e.x - bubble.x, e.y - bubble.y) <= bubble.r + 1);
    fx(bubble.x, bubble.y, `💥 MAGNET BLAST ${Math.round(bubble.stored)}`, "#38bdf8");
    if (bubble.stored > 0) {
      for (const enemy of trapped)
        damageEnemy(ctx, enemy, bubble.stored, "#38bdf8", bubble.owner, 0, "other");
    }
    return false;
  });
}

function updateShots(ctx, dt) {
  const { G, MAP } = ctx;
  G.shots = G.shots.filter(shot => {
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    if ((shot.life -= dt) <= 0) return false;

    if (!shot.ignoreTerrain && MAP.shotBlocked
      ? MAP.shotBlocked(shot.x, shot.y, shot.z0 ?? 0)
      : (!shot.ignoreTerrain && MAP.gz && MAP.gz(shot.x, shot.y) > (shot.z0 ?? 0) + 0.1)) {
      // Bala reta na altura de quem atirou: bate no morro/parede da
      // caverna, voa livre dentro dela e sobre o teto.
      if (shot.f === "bomb") splitBomb(ctx, shot);
      spawnShotImpact(ctx, shot.x, shot.y, shot.z0 ?? 0);
      return false;
    }
    if (!shot.ignoreCover && MAP.decorNear) {
      // Cobertura: árvore bloqueia sempre; pedra bloqueia alvo menor que ela.
      let targetWidth = 1.6;
      if (shot.f === "p" || shot.f === "bomb") {
        const cand = G.enemies.filter(e => e.hp > 0)
          .sort((a, b) => Math.hypot(a.x - shot.x, a.y - shot.y) - Math.hypot(b.x - shot.x, b.y - shot.y))[0];
        if (cand) targetWidth = cand.w || 0.6;
      } else {
        const cand = G._t?.filter(t => t.k === "mecha" || t.k === "pilot")
          .sort((a, b) => Math.hypot(a.x - shot.x, a.y - shot.y) - Math.hypot(b.x - shot.x, b.y - shot.y))[0];
        if (cand) targetWidth = cand.k === "pilot" ? 0.5 : 1.6;
      }
      // Tiro do jogador acerta qualquer árvore/pedra no caminho (dá pra
      // atirar nela pra quebrar, mesmo pedra pequena); tiro inimigo segue
      // a regra de cobertura (pedra só protege alvo menor que ela).
      const cover = MAP.decorNear(shot.x, shot.y, 2.2).find(d =>
        !decorBroken(d)
        && Math.abs(shot.x - d.x) < (d.size || 1) / 2 && Math.abs(shot.y - d.y) < (d.size || 1) / 2
        && (shot.f === "p" || shot.f === "bomb"
          || d.kind !== "rocks" || (d.size || 1) > targetWidth));
      if (cover) {
        // Tiro do jogador bate na cobertura e desgasta (árvore/pedra
        // destrutível); tiro inimigo só é bloqueado, não quebra cobertura.
        if (shot.f === "p" || shot.f === "bomb") damageDecor(ctx, cover, shot.dmg || 0);
        if (shot.f === "bomb") splitBomb(ctx, shot);
        spawnShotImpact(ctx, shot.x, shot.y, shot.z0 ?? 0);
        return false;
      }
    }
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

    // Bolha do Juggler: tiro que cruza a bolha acerta TODOS os presos
    // (dano cheio em cada um) e alimenta a explosão final. Tiro inimigo
    // também: fere quem está dentro e não sai do outro lado.
    const bubbleHit = (G.bubbles || []).find(b =>
      Math.hypot(b.x - shot.x, b.y - shot.y) <= b.r);
    if (bubbleHit && (shot.f === "p" || shot.f === "e")) {
      const trapped = G.enemies.filter(e => e.hp > 0 && !e.capturedBy
        && Math.hypot(e.x - bubbleHit.x, e.y - bubbleHit.y) <= bubbleHit.r + 1);
      if (trapped.length) {
        bubbleHit.stored += (shot.dmg || 0) * trapped.length;
        for (const enemy of trapped)
          damageEnemy(ctx, enemy, shot.dmg || 0, "#7dd3fc",
            shot.f === "p" ? shot.by : bubbleHit.owner, 0, "ranged");
        spawnShotImpact(ctx, shot.x, shot.y, shot.z0 ?? 0);
        return false;
      }
      if (shot.f === "e") return false; // tiro inimigo não atravessa a bolha
    }

    if (shot.f === "p") {
      const block = G.blocks.find(item => item.hp > 0 && Math.hypot(item.x - shot.x, item.y - shot.y) < 0.8);
      if (block) {
        block.hp -= 1;
        spawnShotImpact(ctx, shot.x, shot.y, shot.z0 ?? 0);
        return false;
      }
      const enemyMech = (G.enemyMechs || []).find(item => item.hp > 0
        && Math.hypot(item.x - shot.x, item.y - shot.y)
          < Math.max(1.1, (MECHS[item.mechType]?.size?.w || 1) * 0.45));
      if (enemyMech) {
        const crit = rollCrystalCrit(shot.critChance, shot.critDmg);
        const shotDmg = Math.round(shot.dmg * crit.mult);
        enemyMech.hp -= shotDmg;
        ctx.fx(enemyMech.x, enemyMech.y, shotDmg, "#fca5a5",
          { damage: true, crit: Math.max(shot.crit || 0, crit.level) });
        spawnShotImpact(ctx, shot.x, shot.y, shot.z0 ?? 0);
        if (enemyMech.hp <= 0) {
          grantOpressorPassive(ctx, G.players.find(pl => pl.id === shot.by));
          killEnemyMech(ctx, enemyMech);
        }
        if (shot.pierce > 0) { shot.pierce--; return true; }
        return false;
      }
      const enemy = G.enemies.find(item => !item.capturedBy && item.hp > 0
        && Math.abs((item.tLevel ?? MAP.gz(item.x, item.y)) + 0.5 - (shot.z0 ?? 0)) < 1.6
        && Math.hypot(item.x - shot.x, item.y - shot.y) < item.w / 2 + 0.25);
      if (enemy) {
        let hitDmg = shot.dmg;
        if (shot.tags?.watcherA) {
          const clustered = G.enemies.some(other => other !== enemy && other.hp > 0
            && Math.hypot(other.x - enemy.x, other.y - enemy.y) < 3);
          if (clustered) hitDmg = Math.round(hitDmg * 1.4);
        }
        if (shot.tags?.watcherCrowd) hitDmg = Math.round(hitDmg * 1.3);
        const crit = rollCrystalCrit(shot.critChance, shot.critDmg);
        hitDmg = Math.round(hitDmg * crit.mult
          * (enemy.elite ? 1 + (shot.eliteDmg || 0) : 1));
        const wasAlive = enemy.hp > 0;
        damageEnemy(ctx, enemy, hitDmg, "#fde047", shot.by,
          Math.max(shot.crit || 0, crit.level), "ranged");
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
            damageEnemy(ctx, next, chainDmg, "#67e8f9", shot.by, 0, "ranged");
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
      const target = G._t.find(item => Math.hypot(item.x - shot.x, item.y - shot.y) < item.r + 0.2
        && Math.abs(((item.p ? (item.k === "pilot" ? item.p.pilot.tLevel : item.p.tLevel) : null)
          ?? MAP.gz(item.x, item.y)) + 0.5 - (shot.z0 ?? 0)) < 1.6);
      if (target) {
        if (shot.aoe) {
          for (const t of G._t) {
            if (Math.hypot(t.x - shot.x, t.y - shot.y) <= shot.aoe + t.r)
              hurt(ctx, t, shot.dmg, shot.byEnemy ?? shot.byEnemyMech);
          }
          fx(shot.x, shot.y, "BOOM", "#ff8a2a");
        } else {
          hurt(ctx, target, shot.dmg, shot.byEnemy ?? shot.byEnemyMech);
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
  const cb = bomb.circleBomb || {};
  // Verde (nv.5): primeira explosão maior, ao se dividir.
  if (cb.blast > 0)
    damageEnemiesInRadius(ctx, bomb.x, bomb.y, 1.8 * (1 + cb.blast),
      bomb.dmg, bomb.by, "ranged");
  for (let i = 0; i < 4; i++) {
    const ang = Math.random() * Math.PI * 2, dist = 1 + Math.random(); // 1 a 2 blocos
    G.mines.push({ x: bomb.x + Math.cos(ang) * dist, y: bomb.y + Math.sin(ang) * dist,
      dmg: bomb.dmg, radius: 1.4 * (1 + (cb.mineArea || 0)), life: 12, armed: 0.4,
      by: bomb.by, circleMine: cb });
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
        const cm = mine.circleMine || {};
        const before = G.enemies.filter(item => item.hp > 0
          && Math.hypot(item.x - mine.x, item.y - mine.y) <= mine.radius);
        damageEnemiesInRadius(ctx, mine.x, mine.y, mine.radius, mine.dmg, mine.by, "ranged");
        // Ágata: joga longe causando dano. Opala: cura parte do dano.
        // Laranja (nv.5): afetado que morre explode.
        for (const item of before) {
          if (cm.knock > 0 && item.hp > 0) {
            const dx = item.x - mine.x, dy = item.y - mine.y;
            const dist = Math.hypot(dx, dy) || 1;
            item.kx = (item.kx || 0) + dx / dist * 10 * cm.knock;
            item.ky = (item.ky || 0) + dy / dist * 10 * cm.knock;
            damageEnemy(ctx, item, mine.dmg * 0.5 * cm.knock, "#d97706", mine.by, 0, "ranged");
          }
          if (cm.chain > 0 && item.hp <= 0)
            damageEnemiesInRadius(ctx, item.x, item.y, 1.6, mine.dmg * 0.6, mine.by, "ranged");
        }
        if (cm.heal > 0) {
          const owner = G.players.find(pl => pl.id === mine.by);
          if (owner) owner.hp = Math.min(owner.maxHp,
            owner.hp + mine.dmg * before.length * cm.heal);
        }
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


// ===== Aura dos elites e aura no jogador =====
// Elite com aura: cor fria vulnerável a corpo a corpo, quente a tiro
// (enemies.js AURA_COLORS). Dano errado entra a 45% (Ygor 2026-12-24:
// leitura "elite toma 45% do dano"). Nem todo elite tem aura. Aura fixa
// (não muda de cor) = bônus de 20%; aura que muda de cor = 30% (Ygor).
// O bônus NÃO transfere ao acertar: elite com aura que morre derruba um
// ícone de raio no chão (onDeath); quem passar por cima pega — quem
// matou ou um aliado — por 10s. Aura no jogador = UM bônus de cristal
// daquela cor a 20/30%, autônomo (cristais ainda não existem no código):
// azul HP máximo, verde regeneração, roxo crítico, vermelho velocidade,
// laranja explosão em área, amarelo dano (tudo a 20% ou 30%).
// kind do dano: "melee" | "ranged" | "other" (skill/área/ambiente: dano
// cheio). Chakram conta como melee (lâmina de contato — assumido);
// mina/granada/chain contam como ranged; reflexo de defesa conta como
// melee; escravo bate melee; resto é "other".
export function setPlayerAura(ctx, player, auraDef, pct = ctx.Fish.AURA_FIXED_BONUS) {
  const oldMax = player.maxHp || stats(ctx, player).hp;
  player.aura = auraDef
    ? { id: auraDef.id, name: auraDef.name, hex: auraDef.hex, pct,
        tier: ctx.Fish.auraTierForPct(pct).id,
        temp: auraDef.temp, bonus: ctx.Fish.auraBonusText(auraDef, pct),
        t: ctx.Fish.AURA_PLAYER_T }
    : null;
  const newMax = stats(ctx, player).hp;
  player.maxHp = newMax;
  // HP atual escala junto (azul entra/sai sem curar nem matar).
  if (oldMax > 0 && newMax !== oldMax)
    player.hp = Math.max(1, Math.round(player.hp * newMax / oldMax));
  return player.aura;
}
// Rolagem do crítico da aura roxa (exportada pra teste determinístico).
export function rollAuraCrit(player, rng = Math.random) {
  return player?.aura?.id === "roxo" && rng() < (player.aura.pct ?? 0.2);
}

// critLevel 0..3 atravessa até o texto flutuante ("!" por nível, mesma
// cor — Pacote A). A aura roxa gera critLevel 1 de verdade.
function damageEnemy(ctx, enemy, amount, color = "#fde047", by = null, critLevel = 0, kind = "other", crystalSkillFx = true) {
  const { Fish, fx, S, G } = ctx;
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

  const attacker = G.players.find(player => player.id === by);
  let finalDamage = damage;
  // Aura do jogador: amarelo +20/30% dano; roxo crítico (tiro/melee).
  if (attacker?.aura?.id === "amarelo") finalDamage *= 1 + (attacker.aura.pct ?? 0.2);
  if ((kind === "melee" || kind === "ranged") && rollAuraCrit(attacker)) {
    finalDamage *= 1 + (attacker.aura.pct ?? 0.2);
    critLevel = Math.max(critLevel, 1);
  }
  // Crítico roxo de skill + amarelo d contra elite, dos cristais do
  // mecha/berloque. Tiro e melee já rolaram na fonte (cópia da arma);
  // a explosão da aura laranja chama com crystalSkillFx=false pra
  // não rolar de novo em cima do dano já calculado.
  if (kind === "other" && crystalSkillFx && attacker) {
    const skillFx = mechFxOf(attacker);
    const crit = rollCrystalCrit(skillFx.critChance, skillFx.critDmg);
    finalDamage *= crit.mult;
    critLevel = Math.max(critLevel, crit.level);
    if (enemy.elite) finalDamage *= 1 + (skillFx.eliteDmg || 0);
  }
  // Aura do elite: dano errado entra a 45%; dano certo entra cheio
  // (bônus só via ícone de raio ao matar — onDeath/updateLoot).
  const eliteAura = enemy.elite && enemy.aura ? Fish.auraById(enemy.aura) : null;
  const auraHit = eliteAura && (kind === "melee" || kind === "ranged")
    ? (kind === eliteAura.vuln ? "right" : "wrong") : null;
  if (auraHit === "wrong") finalDamage *= Fish.AURA_WRONG_FACTOR;
  if (attacker) {
    finalDamage *= 1 + 0.15 * buffCount(attacker, "heat");
    if (buffCount(attacker, "cold")) enemy.slowTimer = Math.max(enemy.slowTimer || 0, 1.5);
    if (attacker.mechType === "Opressor" && buffCount(attacker, "regen") >= 2) {
      const heal = finalDamage * 0.2;
      const before = attacker.hp;
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
      const excess = heal - (attacker.hp - before);
      if (excess > 0 && attacker.shieldUnlocked) {
        attacker.shield = Math.min(attacker.maxHp * (2 - (attacker.shieldBarsBroken || 0)),
          (attacker.shield || 0) + excess);
      } else if (excess > 0) {
        for (const ally of G.players) {
          if (ally !== attacker && Math.hypot(ally.x - attacker.x, ally.y - attacker.y) < 5) {
            ally.hp = Math.min(ally.maxHp, ally.hp + excess);
          }
        }
      }
    }
  }
  if (attacker?.mechType === "Opressor" && attacker.deathSpin > 0) {
    const heal = finalDamage * 0.25;
    const beforeHp = attacker.hp;
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
    attacker.shield = Math.min(attacker.maxHp * (2 - (attacker.shieldBarsBroken || 0)),
      (attacker.shield || 0) + (heal - (attacker.hp - beforeHp)));
  }
  // Aura: conta o que cada jogador fez e registra o golpe final
  // (tipo certo/errado + aura ativa ou apagada) pra queda do ícone.
  if (enemy.elite && enemy.auraHas) {
    Fish.recordAuraHit(enemy, by, kind, finalDamage);
    if (enemy.hp - finalDamage <= 0)
      enemy.auraDeath = { kind, by, auraId: enemy.aura || null,
        right: auraHit === "right" };
  }
  Fish.hurt(enemy, finalDamage, by);
  fx(enemy.x, enemy.y, Math.round(finalDamage), color, { damage: true, crit: critLevel });
  if (attacker?.aura?.id === "laranja" && kind !== "other") {
    // Laranja (inesperado): acerto explode 20/30% do dano nos vizinhos.
    for (const other of [...G.enemies]) {
      if (other !== enemy && other.hp > 0
        && Math.hypot(other.x - enemy.x, other.y - enemy.y) <= 2.2)
        damageEnemy(ctx, other, finalDamage * (attacker.aura.pct ?? 0.2), "#fb923c", by, 0, "other", false);
    }
  }
  if (enemy.hp <= 0 && attacker) grantOpressorPassive(ctx, attacker);
  if (enemy.hp <= 0 && attacker?.mechType === "Opressor") {
    if (buffCount(attacker, "heat") >= 2) {
      for (const other of G.enemies) {
        if (other !== enemy && other.hp > 0
          && Math.hypot(other.x - enemy.x, other.y - enemy.y) < 2.5) {
          Fish.hurt(other, finalDamage * 0.5, by);
        }
      }
      fx(enemy.x, enemy.y, "💥", "#fb923c");
    }
    if (attacker.deathSpin > 0) {
      G.slaves.push({ id: G.nid++, x: enemy.x, y: enemy.y, owner: attacker.id,
        life: 30, type: enemy.type });
      fx(enemy.x, enemy.y, "⛓️ ESCRAVO", "#9ca3af");
    }
  }
}



function damageEnemiesInRadius(ctx, x, y, radius, amount, by = null, kind = "other") {
  for (const enemy of ctx.G.enemies) {
    if (!enemy.capturedBy && Math.hypot(enemy.x - x, enemy.y - y) <= radius) {
      damageEnemy(ctx, enemy, amount, "#fde047", by, 0, kind);
    }
  }
  // Habilidade/mina em área também desgasta árvore/pedra dentro dela.
  if (ctx.MAP.decorNear) for (const deco of ctx.MAP.decorNear(x, y, radius + 2.2)) {
    if (decorBroken(deco)) continue;
    if (Math.hypot(deco.x - x, deco.y - y) <= radius + (deco.size || 1) / 2)
      damageDecor(ctx, deco, amount);
  }
}

function pushEnemiesFrom(ctx, x, y, radius, force, damage = 0, by = null) {
  for (const enemy of ctx.G.enemies) {
    if (enemy.capturedBy) continue;
    const dx = enemy.x - x, dy = enemy.y - y;
    const distance = Math.hypot(dx, dy) || 0.01;
    if (distance > radius) continue;
    if (damage > 0) damageEnemy(ctx, enemy, damage, "#fde047", by, 0, "other");
    const amount = force * (1 - distance / radius);
    enemy.x += dx / distance * amount;
    enemy.y += dy / distance * amount;
  }
}

// ============== Loot, drops e upgrades ==============

function updateLoot(ctx, dt) {
  const { G, UPG, fx, say } = ctx;

  G.pickups = G.pickups.filter(pickup => {
    // Ícone de raio da aura expira no chão (AURA_PICKUP_T, assumido).
    if (pickup.kind === "aura" && (pickup.life -= dt) <= 0) return false;
    const collector = G.players.find(player => {
      const actor = player.mode === "mecha" ? player : player.pilot;
      return player.respawn <= 0 && Math.hypot(actor.x - pickup.x, actor.y - pickup.y) < 1.1;
    });
    if (collector) {
      if (pickup.kind === "aura") {
        // Passar por cima pega o buff: quem matou ou um aliado (Ygor).
        const def = ctx.Fish.auraById(pickup.aura);
        if (def) {
          setPlayerAura(ctx, collector, def, pickup.pct);
          fx(collector.x, collector.y,
            `⚡ AURA ${def.name.toUpperCase()} +${Math.round(pickup.pct * 100)}%`,
            def.hex, { important: true });
        }
      } else onBlueprint(ctx, pickup.kind || "upgrade", pickup.size);
    }
    return !collector;
  });

  const magnetRadius = L(ctx, "magnet") ? 3 + L(ctx, "magnet") * 1.5 : 0;
  // Cultivo puxa carcaças sozinho (inato, sem cristal) num raio de
  // CROP_PULL_RADIUS blocos do furrow da vez, enquanto está comendo
  // (feeding + grace). O ímã da barcaça continua puxando de mais longe pro
  // cultivo, como antes. Alvo é o furrow da vez na ordem de alimentação
  // (um até o bastante, depois até o dobro); cultivo cheio (dobro em todos)
  // não puxa mais. Carcaça rebocada não é roubada da mão de ninguém.
  const cropArea = ["feeding", "grace"].includes(G.fertile.area?.state)
    ? G.fertile.area : null;
  const cropAlive = cropArea ? cropArea.furrows.filter(f => !f.destroyed) : [];
  const cropTarget = cropAlive.find(f => f.fed < cropArea.required)
    || cropAlive.find(f => f.fed < cropArea.required * 2) || null;
  const cropPoint = cropTarget
    ? cropTarget.tiles[Math.floor(cropTarget.tiles.length / 2)] : null;
  const deliveredNow = {}; // entregas neste tick, por jogador
  G.carcasses = G.carcasses.filter(carcass => {
    if (carcass.food <= 0) return false;
    if (cropPoint && !carcass.by) {
      const dx = cropPoint.x - carcass.x, dy = cropPoint.y - carcass.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1.3) return !feedCrop(ctx, carcass);
      if (dist <= CROP_PULL_RADIUS || (magnetRadius && dist < magnetRadius)) {
        carcass.x += dx / (dist || 0.01) * CROP_PULL_SPEED * dt;
        carcass.y += dy / (dist || 0.01) * CROP_PULL_SPEED * dt;
        return true;
      }
    }
    for (const barge of G.barges) {
      // Distância até a borda do retângulo 6x8 (0 dentro do casco).
      const rectDx = Math.max(Math.abs(carcass.x - barge.x) - (barge.w || BARGE_W) / 2, 0);
      const rectDy = Math.max(Math.abs(carcass.y - barge.y) - (barge.d || BARGE_D) / 2, 0);
      const distance = Math.hypot(rectDx, rectDy);
      const centerDistance = Math.hypot(carcass.x - barge.x, carcass.y - barge.y) || 0.01;
      if (distance < (carcass.by ? 1.4 : 0.9)) {
        if (carcass.by) deliveredNow[carcass.by] = (deliveredNow[carcass.by] || 0) + 1;
        const value = carcass.mat || 10;
        awardXp(ctx, carcass.by, value);
        creditWaveCarcass(ctx, carcass.by);
        grantMat(ctx, value);
        rollMobParts(ctx, carcass);
        for (const player of G.players) player.tow = towIds(player).filter(id => id !== carcass.id);
        say(`📦 Carcaça processada +${value} Mat`, "#fbbf24"); // âmbar: verde sumia no chão verde
        return false;
      }
      if (!carcass.by && magnetRadius && distance < magnetRadius) {
        carcass.x += (barge.x - carcass.x) / centerDistance * 3 * dt;
        carcass.y += (barge.y - carcass.y) / centerDistance * 3 * dt;
      }
    }
    return true;
  });
  // Link ativador (Ygor): entregar 7 carcaças ao mesmo tempo liga
  // os slots dos dois círculos linkados valendo pros dois por
  // 1 minuto. Só pra quem tem ativador no snapshot.
  for (const [playerId, count] of Object.entries(deliveredNow)) {
    if (count < 7) continue;
    const player = G.players.find(item => item.id === playerId);
    if (player?.crystalFx?.byMech?.[player.mechType]?.activator) {
      player.circleActivatorT = 60;
      fx(player.x, player.y, "⚡ LINK ATIVADOR: círculos somando por 1 min", "#fbbf24",
        { important: true });
      say("⚡ Link ativador ligado por 1 minuto!", "#fbbf24");
    }
  }
}


// DEV: recolhe tudo do mapa de uma vez — carcaças processadas como se
// entregues na barcaça (Mat pra todos, XP de quem rebocava, rolagem de
// partes) e pickups coletados (diagrama pela regra normal, aura em quem
// apertou o botão). Sem duplicar: limpa as listas depois de creditar.
export function collectAllLoot(ctx, collector = ctx.G.players[0]) {
  const { G } = ctx;
  const quiet = { ...ctx, say: () => {} };
  let mat = 0;
  const carcasses = G.carcasses.length;
  for (const carcass of G.carcasses) {
    const value = carcass.mat || 10;
    mat += value;
    awardXp(quiet, carcass.by || collector?.id, value);
    creditWaveCarcass(ctx, carcass.by || collector?.id);
    for (const player of G.players) player.inventory.mat += value;
    rollMobParts(quiet, carcass);
  }
  G.carcasses = [];
  for (const player of G.players) player.tow = [];
  let diagrams = 0, auras = 0;
  for (const pickup of G.pickups) {
    if (pickup.kind === "aura") {
      const def = ctx.Fish.auraById(pickup.aura);
      if (def && collector) { setPlayerAura(quiet, collector, def, pickup.pct); auras++; }
    } else { onBlueprint(quiet, pickup.kind || "upgrade", pickup.size); diagrams++; }
  }
  G.pickups = [];
  return { carcasses, mat, diagrams, auras };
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
  // Diagramas de batalha (arma/curinga) NÃO se revelam em missão: ficam
  // pendentes (fora do inventory, pra não vazar no pack) e só revelam ao
  // sair da missão (saveInventory no cliente). Upgrade continua imediato,
  // porque afeta a partida em andamento.
  if (kind === "wild" || kind === "weapon") {
    const fragSize = kind === "wild" ? "wild" : (Wep.DIAGRAM_FRAGMENTS[size] ? size : "S");
    for (const player of G.players) {
      player.pendingDiagrams = player.pendingDiagrams || [];
      player.pendingDiagrams.push({ kind, size: fragSize });
      player.inventory.pendingDiag = (player.inventory.pendingDiag || 0) + 1;
    }
    say("📘 Diagrama guardado — só revela ao sair da missão", "#e2e8f0");
    return;
  }
  const pool = UPG.filter(upgrade => !G.lvl[upgrade.id]);
  if (!pool.length) {
    grantMat(ctx, 25);
    say("📘 Diagrama convertido em 25 Mat para todos");
    return;
  }
  let roll = Math.random() * pool.reduce((sum, upgrade) => sum + upgrade.w, 0);
  const upgrade = pool.find(item => (roll -= item.w) < 0) || pool[0];
  if (upgrade.parts) {
    G.parts[upgrade.id] = (G.parts[upgrade.id] || 0) + 1;
    if (G.parts[upgrade.id] >= upgrade.parts) {
      G.lvl[upgrade.id] = 1;
      for (const barge of G.barges) barge.novelty = true;
      say(`⭐ ${upgrade.name} desbloqueado!`, "#c084fc");
    } else {
      say(`🧩 Parte de ${upgrade.name} (${G.parts[upgrade.id]}/${upgrade.parts})`, "#c084fc");
    }
  } else {
    G.lvl[upgrade.id] = 1;
    for (const barge of G.barges) barge.novelty = true;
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
  if (id === "barge") G.barges.forEach(barge => barge.hp += 500);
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
  const hours = Wep.craftHours ? Wep.craftHours(def) : 1;
  player.craftQueue = player.craftQueue || [];
  player.craftQueue.push({ weaponId, configIndex, readyAt: Date.now() + hours * 3600000 });
  say(`🛠️ ${def.name} em fabricação (${hours}h) — acelere com 1000 Mat = -1h`, "#38bdf8");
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
  // Furrow novo entra com fome: os avisos de "bastante/dobro" podem voltar.
  area.enoughAnnounced = false;
  area.doubleAnnounced = false;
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
  awardXp(ctx, carcass.by, (carcass.mat || 10) * mul);
  creditWaveCarcass(ctx, carcass.by);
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
  // Transições do conjunto (só uma vez cada, sem spam): todos comeram o
  // bastante, depois todos no dobro. Arar furrow novo reseta os avisos.
  if (alive.length && alive.every(furrow => furrow.fed >= area.required * 2)) {
    if (!area.doubleAnnounced) {
      area.doubleAnnounced = true;
      area.enoughAnnounced = true;
      say("🌾 Os cultivos atingiram o dobro de alimentação!", "#fbbf24");
    }
  } else if (alive.length && alive.every(furrow => furrow.fed >= area.required)
    && !area.enoughAnnounced) {
    area.enoughAnnounced = true;
    say("🌱 Os cultivos não precisam de mais alimentação.", "#6ee7b7");
  }
  return true;
}

// Cultivo (furrow) comido totalmente: 5 mobs próximos viram elite
// (Ygor 2026-12-24). Raio assumido: 10 tiles do centro do furrow;
// promove os não-elite vivos mais perto (pacificado fica de fora).
export const CROP_ELITE_RADIUS = 10;
export function promoteNearCrop(ctx, furrow) {
  const cx = furrow.tiles.reduce((a, t) => a + t.x, 0) / furrow.tiles.length;
  const cy = furrow.tiles.reduce((a, t) => a + t.y, 0) / furrow.tiles.length;
  const near = ctx.G.enemies
    .filter(e => e.hp > 0 && !e.elite && !e.pacified
      && Math.hypot(e.x - cx, e.y - cy) <= CROP_ELITE_RADIUS)
    .sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))
    .slice(0, 5);
  let promoted = 0;
  for (const e of near) if (ctx.Fish.promoteElite(e)) promoted++;
  if (promoted) ctx.say(`👹 O cultivo devorado enfureceu ${promoted} mob(s): viraram ELITE!`, "#f87171");
  return promoted;
}

function checkCropDestroyed(ctx) {
  const { G, say } = ctx;
  const area = G.fertile.area;
  if (!area || !area.furrows.length) return;
  if (!area.furrows.every(furrow => furrow.destroyed)) return;
  say("💀 Todos os cultivos caíram! Os mobs fogem e a onda recomeça.", "#f87171");
  // Elite não foge (inclui os promovidos pelo cultivo comido): fica.
  for (const enemy of G.enemies) {
    if (!enemy.elite) { enemy.state = "gone"; enemy.provoked = null; }
  }
  G.fertile.area = null;
  G.fertile.nextWave = G.wave + 3 + (1 + (Math.random() * 5 | 0));
  G.phase = "combat";
  setupWavePulses(ctx, Math.round((4 + G.wave * 2) * (0.6 + 0.4 * G.players.length)));
  beginPulse(ctx, 4); // recomeço também avisa a direção antes de nascer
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
  // Vale a posição da carcaça (que fica no mecha): piloto a pé perto do
  // furrow, com o mecha e a carga longe, não alimenta à distância.
  for (const player of G.players) {
    for (const id of [...towIds(player)]) {
      const carcass = G.carcasses.find(item => item.id === id);
      if (!carcass) continue;
      const near = area.furrows.some(furrow => !furrow.destroyed &&
        furrow.tiles.some(tile => tile.hp > 0 &&
          Math.hypot(tile.x - carcass.x, tile.y - carcass.y) < 2.2));
      if (near && feedCrop(ctx, carcass)) {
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
  const order = ["P", "S", "M", "L", "X"];
  // Config com compositions (Skipper A) não tem weaponSize no topo.
  const sizes = config.weaponSize
    || (config.compositions || []).flatMap(c => c.weaponSize || []);
  const best = sizes.slice().sort((a, b) => order.indexOf(b) - order.indexOf(a))[0] || "S";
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
    hp: Math.round(stats.hp * difficultyScale(G.world?.difficulty).hp),
    maxHp: Math.round(stats.hp * difficultyScale(G.world?.difficulty).hp), aim: 0, cd: 1, skillCd: 6,
    weapons: enemyMechLoadout(mechType, MECHS).map(id => Wep.createWeaponInstance(id))
  };
  ctx.fixPos(mech, Math.max(1.2, (stats.size?.w || 1) * 0.9), { mechTiles: stats.size?.w || 1 });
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
    const mechW = Math.max(1.2, (stats.size?.w || 1) * 0.9);
    const moveOpts = { mechTiles: stats.size?.w || 1 };
    if (dist > ideal + 1) ctx.move(mech, dx / dist * stats.speed * dt, dy / dist * stats.speed * dt, mechW, !!stats.movement?.flies, false, moveOpts);
    else if (dist < ideal - 2) ctx.move(mech, -dx / dist * stats.speed * 0.7 * dt, -dy / dist * stats.speed * 0.7 * dt, mechW, !!stats.movement?.flies, false, moveOpts);
    ctx.fixPos(mech, Math.max(1.2, (stats.size?.w || 1) * 0.9), { mechTiles: stats.size?.w || 1 });

    mech.cd -= dt;
    if (mech.cd <= 0 && dist < 14) {
      mech.weapons.forEach((weapon, weaponIndex) => {
        const def = Wep.WEAPONS[weapon.id];
        const count = def.count || 1;
        const muzzle = muzzleFor(mech, mech.aim, weaponIndex,
          mech.weapons.length, mech.mechType, 0);
        for (let i = 0; i < count; i++) {
          const ang = coneAngle(Wep, def, muzzle.angle);
          G.shots.push({
            x: muzzle.x, y: muzzle.y,
            vx: Math.cos(ang) * def.spd, vy: Math.sin(ang) * def.spd,
            dmg: def.dmg, life: def.range || 1.2, f: "e", byEnemyMech: mech.id,
            aoe: def.aoe || 0, sprite: def.bulletSprite
          });
        }
      });
      const slowest = Math.max(...mech.weapons.map(w => Wep.WEAPONS[w.id].fireRate));
      mech.cd = Math.max(0.35, slowest);
    }

    if (mech.skill1 && (mech.skillCd -= dt) <= 0 && dist < 10) {
      // Skill 1 genérica: rajada circular.
      for (let i = 0; i < 12; i++) {
        const ang = i / 12 * Math.PI * 2;
        G.shots.push({ x: mech.x, y: mech.y, vx: Math.cos(ang) * 12, vy: Math.sin(ang) * 12,
          dmg: 25, life: 0.9, f: "e", byEnemyMech: mech.id, sprite: "sprites/effects/laserBlue02.png" });
      }
      mech.skillCd = 8;
      ctx.say(`⚡ O mecha inimigo ${mech.mechType} usou a skill 1!`, "#c084fc");
    }
  }
}

// ============== Viagem da barcaça ==============
const BIOME_KEYS = ["planicie_lagos", "colinas_rios", "pedregal", "canions_rios",
  "montanhas_cavernas", "pantano", "planalto", "arquipelago", "mesas", "dunas",
  "terracos", "labirinto", "tundra"];
export function requestTravelSearch(ctx) {
  const { G, say } = ctx;
  if (G.travel.state !== "idle") return;
  G.travel = { state: "searching", foundAtWave: G.wave + 1 + (Math.random() * 4 | 0), votes: {} };
  say("🧭 A barcaça está procurando um novo local...", "#7dd3fc");
}
export function travelVote(ctx, playerId, choice) {
  const { G, say, S } = ctx;
  const travel = G.travel;
  if (!["found", "anomaly"].includes(travel.state)) return;
  travel.votes[playerId] = choice;
  const votes = Object.values(travel.votes);
  const yes = votes.filter(v => v === "yes").length;
  const no = votes.filter(v => v === "no").length;
  const allVoted = G.players.every(player => travel.votes[player.id]);
  if (!allVoted && yes <= G.players.length / 2 && no <= G.players.length / 2) return;
  let accepted = yes > no;
  if (yes === no) accepted = travel.votes[S.myId] === "yes"; // empate: host decide
  if (travel.state === "found") {
    if (accepted) beginBoarding(ctx);
    else { G.travel = { state: "idle", votes: {} }; requestTravelSearch(ctx); }
  } else {
    travel.state = "traveling";
    travel.votes = {};
    if (accepted) startAnomaly(ctx, travel.anomalyType);
    else { travel.anomalyT = 18; say("🧭 Anomalia ignorada.", "#94a3b8"); }
  }
}
// Viagem aceita (Ygor 2026-12-26): NADA de teleporte. Cada jogador vai
// andando até a barcaça por si só (dá tempo de coletar mais alguma
// coisa); a viagem só começa quando TODOS estiverem embarcados no
// convés da própria barcaça. Espera indefinida, sem teleporte forçado:
// o host pode cancelar a viagem (cancelTravel) e o jogo volta pra
// preparação da próxima onda. Aceitar a viagem encerra o combate da
// onda atual (inimigos somem), como já era ao partir.
export function beginBoarding(ctx) {
  const { G, say } = ctx;
  G.travel.state = "boarding";
  G.travel.votes = {};
  G.phase = "boarding";
  G.enemies.length = 0; G.toSpawn = 0; clearPulse(G);
  const { waiting } = boardingStatus(G.players, G.barges);
  say(`🚢 Viagem aceita! Vão andando até a barcaça e pulem pro convés. Aguardando na barcaça: ${waiting.map(p => p.name).join(", ") || "ninguém"}`, "#7dd3fc");
}

export function cancelTravel(ctx, playerId) {
  const { G, say, S } = ctx;
  if (!G || G.travel.state !== "boarding" || playerId !== S.myId) return false;
  G.travel = { state: "idle", votes: {} };
  G.phase = "prep"; G.timer = 6;
  say("🧭 Viagem cancelada pelo host. Preparando a próxima onda.", "#fbbf24");
  return true;
}

function departTravel(ctx) {
  const { G, say } = ctx;
  G.travel.state = "departing";
  G.travel.timer = 60;
  G.travel.anomalyT = 15;
  G.travel.votes = {};
  G.phase = "travel";
  G.enemies.length = 0; G.toSpawn = 0; clearPulse(G);
  for (const player of G.players) {
    const barge = G.barges[player.base] || G.barges[0];
    player.mode = "pilot";
    player.x = barge.x; player.y = barge.y;
    player.pilot.x = barge.x; player.pilot.y = barge.y;
    dropTow(ctx, player);
  }
  say("🚢 Todos a bordo! A barcaça se ergueu e parte para a borda do mapa...", "#7dd3fc");
}
function loadTravelMap(ctx) {
  const { G, Net, say } = ctx;
  const seed = Math.random() * 1e9 | 0;
  G.travel.state = "traveling";
  G.travel.stage = 1;
  G.travel.anomaliesLeft = 1 + (Math.random() * 2 | 0);
  G.travel.anomalyT = 12;
  Net.broadcast({ t: "newMap", seed, biome: ctx.MAP.biome, travel: true });
  ctx.onNewMap?.(seed, ctx.MAP.biome, true);
  say("🗺️ A barcaça atravessa a região. Fiquem no convés — anomalias podem surgir.", "#7dd3fc");
}
function loadApproachMap(ctx) {
  const { G, Net, say } = ctx;
  const seed = Math.random() * 1e9 | 0;
  G.travel.stage = 2;
  G.travel.timer = 45;
  G.travel.anomaliesLeft = Math.random() * 2 | 0;
  G.travel.anomalyT = 15;
  Net.broadcast({ t: "newMap", seed, biome: G.travel.biome, travel: true });
  ctx.onNewMap?.(seed, G.travel.biome, true);
  say("🗺️ Já estamos no bioma do destino. Aproximando do local...", "#7dd3fc");
}
function finishTravel(ctx) {
  const { G, Net, say } = ctx;
  const biome = G.travel.biome;
  const seed = Math.random() * 1e9 | 0;
  G.travel = { state: "idle", votes: {} };
  G.phase = "prep"; G.timer = 6; G.wave = 0; clearPulse(G);
  G.enemies.length = 0; G.carcasses = []; G.pickups = [];
  G.fertile = { nextWave: 4, area: null };
  Net.broadcast({ t: "newMap", seed, biome });
  ctx.onNewMap?.(seed, biome);
  say("⚓ Chegamos ao novo local!", "#6ee7b7");
}
export function updateTravel(ctx, dt) {
  const { G, MAP, say } = ctx;
  const travel = G.travel;
  if (travel.state === "searching" && G.wave >= travel.foundAtWave && G.phase === "combat") {
    travel.state = "found";
    // Destino dentro do planeta: outro bioma dele, se houver; senão,
    // qualquer um dos 13 (planeta de um bioma só / sem mundo).
    const planetBiomes = (G.world?.biomes || []).filter(biome => biome !== MAP.biome);
    travel.biome = planetBiomes.length
      ? planetBiomes[Math.random() * planetBiomes.length | 0]
      : BIOME_KEYS[Math.random() * BIOME_KEYS.length | 0];
    travel.votes = {};
    say(`🧭 Novo local encontrado: ${travel.biome}! Aceitar a viagem?`, "#fbbf24");
    return;
  }
  if (travel.state === "boarding") {
    // Só parte com todo mundo no convés; quem falta aparece no pack
    // (travel.waiting) pra tela de todos. Sem timer, sem teleporte.
    if (boardingStatus(G.players, G.barges).allBoarded) departTravel(ctx);
    return;
  }
  if (travel.state === "departing") {
    const barge = G.barges[0];
    barge.x += dt * 3;
    for (const player of G.players) {
      player.mode = "pilot";
      player.x = barge.x; player.y = barge.y;
      player.pilot.x = barge.x; player.pilot.y = barge.y;
    }
    if (barge.x >= MAP.w - 2) loadTravelMap(ctx);
    return;
  }
  if (travel.state !== "traveling") return;

  const barge = G.barges[0];
  barge.x += dt * 1.2;
  if (barge.x > MAP.w - 6) barge.x = 6;
  // Convés 5x7: pilotos ficam sobre a barcaça.
  for (const player of G.players) {
    player.pilot.x = Math.max(barge.x - 2.5, Math.min(barge.x + 2.5, player.pilot.x + dt * 1.2));
    player.pilot.y = Math.max(barge.y - 3.5, Math.min(barge.y + 3.5, player.pilot.y));
    player.x = barge.x; player.y = barge.y;
  }
  // Mobs passam sem atacar; raramente um fraco ataca.
  travel.spawnT = (travel.spawnT || 0) - dt;
  if (travel.spawnT <= 0 && G.enemies.length < 12) {
    spawnEnemy(ctx, null, { x: barge.x + 14, y: barge.y + (Math.random() - 0.5) * 16 });
    const enemy = G.enemies[G.enemies.length - 1];
    if (enemy && Math.random() < 0.85) { enemy.pacified = true; enemy.state = "gone"; }
    else if (enemy) { enemy.hp *= 0.4; enemy.maxHp *= 0.4; enemy.dmg *= 0.4; }
    travel.spawnT = 3;
  }
  // Barcaça atira sozinha.
  travel.shootT = (travel.shootT || 0) - dt;
  const target = G.enemies.find(enemy => !enemy.pacified && enemy.hp > 0);
  if (target && travel.shootT <= 0) {
    const ang = Math.atan2(target.y - barge.y, target.x - barge.x);
    G.shots.push({ x: barge.x, y: barge.y, vx: Math.cos(ang) * 16, vy: Math.sin(ang) * 16,
      dmg: 40, life: 1.2, f: "p", by: "barge", sprite: "sprites/effects/laserBlue02.png" });
    travel.shootT = 0.6;
  }
  // Anomalias detectadas durante a viagem.
  travel.anomalyT -= dt;
  if (travel.anomalyT <= 0 && !G.anomaly && travel.anomaliesLeft > 0) {
    travel.anomaliesLeft--;
    travel.state = "anomaly";
    travel.anomalyType = 1 + (Math.random() * 4 | 0);
    travel.votes = {};
    say(`📡 Anomalia detectada (tipo ${travel.anomalyType})! Investigar?`, "#c084fc");
    return;
  }
  travel.timer -= dt;
  if (travel.timer <= 0 && !G.anomaly) {
    if (travel.stage === 1) loadApproachMap(ctx);
    else finishTravel(ctx);
  }
}

// ============== Anomalias ==============
function startAnomaly(ctx, type) {
  const { G, say } = ctx;
  const barge = G.barges[0];
  const x = Math.min(ctx.MAP.w - 10, barge.x + 18), y = barge.y;
  G.anomaly = { type, x, y, timer: 180, tracks: 0, seen: false };
  if (type === 1 || type === 4) {
    // Ruínas: corredores e salões com blocos de muro.
    for (let i = 0; i < 28; i++) {
      G.blocks.push({ x: x + (i % 7) * 2 - 6, y: y + Math.floor(i / 7) * 3 - 4,
        hp: 9999, life: 9999, age: 99 });
    }
  }
  if (type === 1) {
    spawnEnemy(ctx, "red", { x: x + 4, y });
    const elite = G.enemies[G.enemies.length - 1];
    if (elite) {
      elite.elite = true; elite.hp *= 3; elite.maxHp *= 3;
      elite.anomalyElite = true;
      elite.senses = [["see", "hear"], ["see", "smell"], ["smell", "hear"]][Math.random() * 3 | 0];
      elite.knowsExact = Math.random() < 0.5;
      elite.belief = { x, y };
      elite.screamT = 20;
    }
    for (let i = 0; i < 4; i++) {
      spawnEnemy(ctx, "pink", { x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 10 });
      const passive = G.enemies[G.enemies.length - 1];
      if (passive) { passive.pacified = true; passive.anomalyPassive = true; }
    }
    say("🏛️ Ruínas detectadas. Algo grande mora aí dentro...", "#c084fc");
  } else if (type === 2) {
    G.anomaly.specimen = { x: x + 6, y: y + 4, plant: Math.random() < 0.5 };
    G.anomaly.needTracks = 5;
    say(G.anomaly.specimen.plant
      ? "🌲 Espécime raro de planta nas proximidades. Rastreiem!"
      : "🐟 Espécime raro (fish brown) nas proximidades. Rastreiem!", "#c084fc");
  } else if (type === 3) {
    G.fertile.area = { x, y, kind: "dome", state: "ready", required: 10,
      timer: 0, grace: 0, spawned: 0, kills: 0, readyAnnounced: 0, maxFurrows: 4,
      plowedBy: [],
      furrows: [0, 1, 2, 3].map(row => ({
        tiles: [-1, 0, 1].map(offset => ({ x: x + offset, y: y + row * 1.2, hp: 20000, maxHp: 20000 })),
        fed: 20, carcasses: 20, matGenerated: 300, partsWould: 10,
        destroyed: false, tier: ["little", "enough", "over"][Math.random() * 3 | 0], harvested: false,
        anomalyCrop: true
      })) };
    for (let i = 0; i < 6; i++) {
      spawnEnemy(ctx, null, { x: x + (Math.random() - 0.5) * 12, y: y + (Math.random() - 0.5) * 12 });
      const mob = G.enemies[G.enemies.length - 1];
      if (mob) { mob.hp *= 0.5; mob.maxHp *= 0.5; mob.noHpBar = true; }
    }
    if (Math.random() < 0.6) {
      const mech = spawnEnemyMech(ctx);
      mech.hp *= 0.5; mech.maxHp *= 0.5; mech.noHpBar = true;
    }
    say("🌾 Um cultivo prontinho... mas guardado. Colham rápido ao serem vistos!", "#c084fc");
  } else if (type === 4) {
    G.anomaly.extraction = { x: x + 3, y };
    say("🤖 Mecha aliado caído nas ruínas. Chamem a extração dele!", "#c084fc");
  }
  // Jogadores descem a pé perto da anomalia.
  for (const player of G.players) {
    player.mode = "pilot";
    player.pilot.x = x - 8; player.pilot.y = y;
    player.exosuit = { charge: 60, active: 0 };
  }
}

function endAnomaly(ctx, message) {
  const { G, say } = ctx;
  say(message, "#6ee7b7");
  G.anomaly = null;
  if (G.travel.state === "traveling") G.travel.anomalyT = 18;
}

function updateAnomaly(ctx, dt) {
  const { G, say, fx } = ctx;
  const anomaly = G.anomaly;
  if (!anomaly) return;
  anomaly.timer -= dt;
  if (anomaly.timer <= 0) return endAnomaly(ctx, "📡 A anomalia se dissipou.");

  for (const player of G.players) {
    const pilot = player.pilot;
    // Exosuit: recarrega andando, dura o que tiver de carga.
    player.exosuit = player.exosuit || { charge: 60, active: 0 };
    if (player.exosuit.active > 0) player.exosuit.active -= dt;
    else if (pilot.moving) player.exosuit.charge = Math.min(60, player.exosuit.charge + dt / 3);

    if (player.downed) {
      const ally = G.players.find(other => other !== player && !other.downed
        && Math.hypot(other.pilot.x - pilot.x, other.pilot.y - pilot.y) < 2
        && other.input?.special2);
      if (ally) {
        player.downed = false;
        pilot.hp = Math.round((pilot.maxHp || ctx.PMAX) * 0.5);
        say(`🩹 ${player.name} foi levantado!`, "#6ee7b7");
      }
      continue;
    }
    // Habilidades do piloto na anomalia.
    if (player.input?.special1 && !player.prevSpecial1) {
      fx(pilot.x, pilot.y, "📡", "#67e8f9");
      const target = anomaly.specimen || anomaly.extraction || anomaly;
      for (let i = 1; i <= 4; i++) {
        fx(pilot.x + (target.x - pilot.x) * i / 5, pilot.y + (target.y - pilot.y) * i / 5, "➤", "#67e8f9");
      }
      if (anomaly.type === 2 && Math.hypot(anomaly.specimen.x - pilot.x, anomaly.specimen.y - pilot.y) < 6) {
        anomaly.tracks++;
        anomaly.specimen.x += (Math.random() - 0.5) * 14;
        anomaly.specimen.y += (Math.random() - 0.5) * 14;
        say(`📡 Rastro ${anomaly.tracks}/${anomaly.needTracks} do espécime!`, "#67e8f9");
        if (anomaly.tracks >= anomaly.needTracks) {
          grantMat(ctx, 150);
          return endAnomaly(ctx, "🏆 Espécime raro catalogado! +150 Mat para todos.");
        }
      }
    }
    if (player.input?.special2 && !player.prevSpecial2) {
      fx(pilot.x, pilot.y, "📸", "#e2e8f0");
      if (anomaly.type === 4 && Math.hypot(anomaly.extraction.x - pilot.x, anomaly.extraction.y - pilot.y) < 3) {
        const types = Object.keys(ctx.MECHS);
        const mechType = types[Math.random() * types.length | 0];
        const upgrades = G.players.reduce((sum, item) =>
          sum + Object.values(item.upgrades?.mechBonus?.[item.mechType] || {})
            .reduce((a, b) => a + b, 0), 0);
        G.alliedMech = { mechType, x: anomaly.x, y: anomaly.y,
          hp: ctx.MECHS[mechType].hp * (1 + upgrades), maxHp: ctx.MECHS[mechType].hp * (1 + upgrades),
          aim: 0, cd: 0, pilotId: null };
        for (const item of G.players) {
          grantMat(ctx, 100, [item]);
          const key = "escama:pink";
          item.inventory.mobParts[key] = (item.inventory.mobParts[key] || 0) + 5;
        }
        say(`🤖 Mecha aliado ${mechType} extraído! Ele patrulha a barcaça.`, "#6ee7b7");
        return endAnomaly(ctx, "🤖 Extração do mecha aliado concluída!");
      }
    }
    if (player.input?.jump && !player.prevJump && player.exosuit.charge >= 20
      && player.exosuit.active <= 0) {
      player.exosuit.active = Math.min(60, player.exosuit.charge);
      player.exosuit.charge = 0;
      pilot.hp = pilot.maxHp || ctx.PMAX;
      say(`🦾 ${player.name} ativou a exosuit!`, "#fbbf24");
    }
    player.prevSpecial1 = !!player.input?.special1;
    player.prevSpecial2 = !!player.input?.special2;
    player.prevJump = !!player.input?.jump;
    // Pegadas (Control = devagar, sem pegadas; rio abafa)
    if (pilot.moving && !player.input?.slow) {
      anomaly.footprints = anomaly.footprints || [];
      anomaly.footprints.push({ x: pilot.x, y: pilot.y, t: 30, by: player.id });
      if (anomaly.footprints.length > 200) anomaly.footprints.shift();
    }
  }
  if (anomaly.footprints) {
    for (const print of anomaly.footprints) print.t -= dt;
    anomaly.footprints = anomaly.footprints.filter(print => print.t > 0);
  }

  // Elite das ruínas: sentidos + crença + grito.
  const elite = G.enemies.find(enemy => enemy.anomalyElite && enemy.hp > 0);
  if (anomaly.type === 1 && !elite && !anomaly.eliteRespawnT) {
    anomaly.eliteRespawnT = 60;
  }
  if (anomaly.eliteRespawnT) {
    anomaly.eliteRespawnT -= dt;
    if (anomaly.eliteRespawnT <= 0) {
      anomaly.eliteRespawnT = 0;
      spawnEnemy(ctx, "red", { x: anomaly.x + 6, y: anomaly.y });
      const next = G.enemies[G.enemies.length - 1];
      if (next) { next.elite = true; next.hp *= 3; next.maxHp *= 3; next.anomalyElite = true;
        next.senses = ["see", "hear"]; next.belief = { x: anomaly.x, y: anomaly.y }; next.screamT = 20; }
      say("👹 Outro elite despertou nas ruínas...", "#f87171");
    }
  }
  if (elite) {
    const nearestPilot = G.players.filter(player => !player.downed)
      .sort((a, b) => Math.hypot(a.pilot.x - elite.x, a.pilot.y - elite.y)
        - Math.hypot(b.pilot.x - elite.x, b.pilot.y - elite.y))[0];
    if (nearestPilot) {
      const pilot = nearestPilot.pilot;
      const dist = Math.hypot(pilot.x - elite.x, pilot.y - elite.y);
      const noisy = pilot.moving && !nearestPilot.input?.slow;
      const sensed = (elite.senses.includes("see") && dist < 7)
        || (elite.senses.includes("hear") && noisy && dist < 10)
        || (elite.senses.includes("smell") && dist < 4)
        || nearestPilot.exosuit?.active > 0;
      if (sensed || elite.knowsExact) elite.belief = { x: pilot.x, y: pilot.y };
      else if (anomaly.footprints?.length && elite.senses.includes("smell")) {
        const print = anomaly.footprints[anomaly.footprints.length - 1];
        elite.belief = { x: print.x, y: print.y };
      }
      elite.screamT -= dt;
      if (elite.screamT <= 0) {
        elite.screamT = 25;
        fx(elite.x, elite.y, "👹💬", "#f87171");
        if (!elite.knowsExact && Math.random() < 0.5) {
          elite.belief = { x: pilot.x + (Math.random() - 0.5) * 8, y: pilot.y + (Math.random() - 0.5) * 8 };
        }
      }
      const dx = elite.belief.x - elite.x, dy = elite.belief.y - elite.y;
      const beliefDist = Math.hypot(dx, dy) || 1;
      ctx.move(elite, dx / beliefDist * 2.6 * dt, dy / beliefDist * 2.6 * dt, elite.w, false);
      if (dist < 1.2 && (elite.cd || 0) <= 0) {
        elite.cd = 1.2;
        if (nearestPilot.exosuit?.active > 0) {
          pilot.hp -= 30;
          if (pilot.hp <= 0) { nearestPilot.downed = true; pilot.hp = 1; }
        } else {
          nearestPilot.downed = true;
          pilot.hp = 1;
          say(`💀 ${nearestPilot.name} caiu! Um aliado pode escanear para levantar.`, "#f87171");
        }
      }
      elite.cd = Math.max(0, (elite.cd || 0) - dt);
    }
  }
  // Passivos denunciam posição ao serem atacados (provoked) e fogem.
  for (const enemy of G.enemies) {
    if (enemy.anomalyPassive && enemy.provoked && !enemy.denounced) {
      enemy.denounced = true;
      const attacker = G.players.find(player => player.id === enemy.provoked);
      if (attacker && elite) elite.belief = { x: attacker.pilot.x, y: attacker.pilot.y };
      enemy.state = "gone";
    }
  }
  // Cultivo guardado: visto = relógio correndo.
  if (anomaly.type === 3 && !anomaly.seen) {
    const seen = G.players.some(player =>
      Math.hypot(player.pilot.x - anomaly.x, player.pilot.y - anomaly.y) < 8);
    if (seen) {
      anomaly.seen = true;
      anomaly.timer = Math.min(anomaly.timer, 90);
      say("⏰ Vocês foram vistos! 90s para colher!", "#fbbf24");
    }
  }
  if (anomaly.type === 3 && G.fertile.area?.furrows.every(f => f.harvested || f.destroyed)) {
    G.fertile.area = null;
    return endAnomaly(ctx, "🌾 Cultivo guardado totalmente colhido!");
  }
  // Mecha aliado patrulha e atira quando a barcaça está fixa.
  if (G.alliedMech && G.travel.state !== "traveling") {
    const ally = G.alliedMech;
    const barge = G.barges[0];
    const ang = performance.now() / 4000;
    ally.x = barge.x + Math.cos(ang) * 6;
    ally.y = barge.y + Math.sin(ang) * 6;
    ally.cd -= dt;
    const target = G.enemies.find(enemy => enemy.hp > 0 && !enemy.pacified);
    if (target && ally.cd <= 0) {
      const shotAng = Math.atan2(target.y - ally.y, target.x - ally.x);
      G.shots.push({ x: ally.x, y: ally.y, vx: Math.cos(shotAng) * 16, vy: Math.sin(shotAng) * 16,
        dmg: 35, life: 1, f: "p", by: "ally", sprite: "sprites/effects/laserBlue02.png" });
      ally.cd = 0.5;
    }
  }
}

// ============== Opressor: buffs, chakrams, escravos ==============
const BUFF_TYPES = ["heat", "cold", "regen"];
const BUFF_LABEL = { heat: "🔥 Calor", cold: "❄️ Frio", regen: "💚 Recuperação" };
function buffCount(player, type) {
  return (player.buffs || []).filter(buff => buff.type === type).length;
}
function applyBuff(ctx, player, type, fromId) {
  player.buffs = player.buffs || [];
  if (player.buffs.length >= 3) {
    const oldest = player.buffs.shift();
    ctx.G.pills.push({ id: ctx.G.nid++, x: player.x, y: player.y,
      type: oldest.type, from: oldest.from, life: 30 });
  }
  const bfx = circleSkillFx(player, 1);
  player.buffs.push({ type, from: fromId,
    t: 20 * (1 + (bfx.buffDuration || 0)), power: 1 + (bfx.buffPower || 0) });
  ctx.fx(player.x, player.y, BUFF_LABEL[type], "#f0abfc");
}
function opressorSkill1(ctx, player, input, dt) {
  player.buffSel = player.buffSel || 0;
  if (input.special1) {
    player.buffHold = (player.buffHold || 0) + dt;
    if (player.buffHold > 0.4 && !player.buffHoldDone) {
      player.buffHoldDone = true;
      player.buffSel = (player.buffSel + 1) % 3;
      ctx.fx(player.x, player.y, BUFF_LABEL[BUFF_TYPES[player.buffSel]], "#f0abfc");
    }
  } else {
    if (player.buffHold > 0 && !player.buffHoldDone) {
      const type = BUFF_TYPES[player.buffSel];
      if (tryUseSkill(ctx, player, 1)) {
        applyBuff(ctx, player, type, player.id);
        triggerEco(ctx, player, 1, input);
      }
    }
    player.buffHold = 0;
    player.buffHoldDone = false;
  }
}
function updateOpressor(ctx, dt) {
  const { G, fx } = ctx;
  for (const player of G.players) {
    // Aura de elite no jogador: 10s; verde regenera 20/30% do HP máx.
    // no período; ao expirar, azul devolve o HP máximo (escalando).
    if (player.aura) {
      if (player.aura.id === "verde" && player.hp > 0)
        player.hp = Math.min(player.maxHp,
          player.hp + player.maxHp * (player.aura.pct ?? 0.2) / ctx.Fish.AURA_PLAYER_T * dt);
      player.aura.t -= dt;
      if (player.aura.t <= 0) setPlayerAura(ctx, player, null);
    }
    player.buffs = (player.buffs || []).filter(buff => (buff.t -= dt) > 0);
    const heat = buffCount(player, "heat");
    const cold = buffCount(player, "cold");
    const regen = buffCount(player, "regen");
    if (regen) {
      const heal = dt * 12 * regen
        * (1 + (circleSkillFx(player, 1).buffPower || 0));
      const beforeHp = player.hp;
      player.hp = Math.min(player.maxHp, player.hp + heal);
      if (player.shieldUnlocked) {
        player.shield = Math.min(player.maxHp * (2 - (player.shieldBarsBroken || 0)),
          (player.shield || 0) + (heal - (player.hp - beforeHp)));
      }
    }
    if (player.mechType === "Opressor") {
      if (heat >= 2) {
        for (const enemy of G.enemies) {
          if (enemy.hp > 0 && Math.hypot(enemy.x - player.x, enemy.y - player.y) < 3) {
            damageEnemy(ctx, enemy, 25 * dt
              * (1 + (circleSkillFx(player, 1).buffPower || 0)), "#fb923c", player.id, 0, "other");
          }
        }
      }
      if (cold >= 2) {
        for (const enemy of G.enemies) {
          if (enemy.hp > 0 && Math.hypot(enemy.x - player.x, enemy.y - player.y) < 4) {
            enemy.slowTimer = Math.max(enemy.slowTimer || 0, enemy.state === "gone" ? 1 : 0.4);
          }
        }
      }
    }
    // Pegar pill do chão (Opressor não pega).
    if (player.mechType !== "Opressor" && player.mode === "mecha") {
      const pill = G.pills.find(item =>
        Math.hypot(item.x - player.x, item.y - player.y) < 1.2);
      if (pill) {
        G.pills = G.pills.filter(item => item !== pill);
        applyBuff(ctx, player, pill.type, pill.from);
      }
    }
  }
  for (const pill of G.pills) pill.life -= dt;
  G.pills = G.pills.filter(pill => pill.life > 0);

  // Chakrams: sempre agarrados (mob/objeto/parede) ou no chão, meio do bloco.
  for (const disc of G.chakrams) {
    const owner = G.players.find(player => player.id === disc.owner);
    if (!owner) { disc.dead = true; continue; }
    if (disc.state === "out") {
      let remaining = CHAKRAM.speed * dt;
      while (remaining > 0 && disc.state === "out") {
        const step = Math.min(0.2, remaining);
        remaining -= step;
        disc.x += Math.cos(disc.ang) * step;
        disc.y += Math.sin(disc.ang) * step;
        disc.travelled += step;
        const enemy = G.enemies.find(item => item.hp > 0
          && Math.hypot(item.x - disc.x, item.y - disc.y) < CHAKRAM.radius + (item.w || 1) / 4);
        if (enemy) {
          damageEnemy(ctx, enemy, CHAKRAM.impact, "#f0abfc", disc.owner, 0, "melee");
          if (enemy.hp > 0) {
            disc.state = "stuck"; disc.targetId = enemy.id;
            disc.x = enemy.x; disc.y = enemy.y;
          } else groundChakram(disc);
          break;
        }
        const block = (G.blocks || []).find(item => item.hp > 0
          && Math.hypot(item.x - disc.x, item.y - disc.y) < 0.7);
        if (block) { disc.state = "stuck"; disc.blockId = block.id; disc.x = block.x; disc.y = block.y; break; }
        if (ctx.MAP.isSolid(disc.x | 0, disc.y | 0)) { disc.state = "stuck"; break; } // cravado na parede
        if (disc.travelled >= disc.range) { groundChakram(disc); break; }
      }
    } else if (disc.state === "leap") {
      const goal = disc.leapTargetId != null
        ? G.enemies.find(item => item.id === disc.leapTargetId && item.hp > 0)
        : (G.blocks || []).find(item => item.id === disc.leapBlockId && item.hp > 0);
      if (!goal) { groundChakram(disc); continue; }
      const dist = Math.hypot(goal.x - disc.x, goal.y - disc.y);
      const step = CHAKRAM.returnSpeed * dt;
      if (dist <= Math.max(step, 0.5)) {
        disc.x = goal.x; disc.y = goal.y;
        if (disc.leapTargetId != null) {
          damageEnemy(ctx, goal, CHAKRAM.impact, "#f0abfc", disc.owner, 0, "melee");
          if (goal.hp > 0) { disc.state = "stuck"; disc.targetId = goal.id; }
          else groundChakram(disc);
        } else { disc.state = "stuck"; disc.blockId = goal.id; }
        disc.leapTargetId = null; disc.leapBlockId = null;
      } else {
        disc.x += (goal.x - disc.x) / dist * step;
        disc.y += (goal.y - disc.y) / dist * step;
      }
    } else if (disc.state === "stuck") {
      if (disc.targetId != null) {
        const enemy = G.enemies.find(item => item.id === disc.targetId);
        if (!enemy || enemy.hp <= 0) groundChakram(disc);
        else {
          disc.x = enemy.x; disc.y = enemy.y;
          damageEnemy(ctx, enemy, CHAKRAM.stuckDps * dt, "#f0abfc", disc.owner, 0, "melee");
          if (enemy.hp <= 0) groundChakram(disc);
        }
      } else if (disc.blockId != null) {
        const block = (G.blocks || []).find(item => item.id === disc.blockId);
        if (!block || block.hp <= 0) groundChakram(disc);
        else { disc.x = block.x; disc.y = block.y; block.hp -= CHAKRAM.stuckDps * dt; }
      }
      // cravado em parede: fica parado até pulo parado/recarga
    } else if (disc.state === "ground") {
      for (const enemy of G.enemies) {
        if (enemy.hp > 0 && Math.hypot(enemy.x - disc.x, enemy.y - disc.y) < CHAKRAM.radius) {
          damageEnemy(ctx, enemy, CHAKRAM.groundDps * dt, "#f0abfc", disc.owner, 0, "melee");
        }
      }
    } else if (disc.state === "return") {
      // Volta atravessando paredes/obstáculos, dando dano no caminho.
      const dist = Math.hypot(owner.x - disc.x, owner.y - disc.y);
      const step = CHAKRAM.returnSpeed * dt;
      if (dist > 0.01) {
        disc.x += (owner.x - disc.x) / dist * Math.min(step, dist);
        disc.y += (owner.y - disc.y) / dist * Math.min(step, dist);
      }
      for (const enemy of G.enemies) {
        if (enemy.hp > 0 && Math.hypot(enemy.x - disc.x, enemy.y - disc.y) < CHAKRAM.radius) {
          damageEnemy(ctx, enemy, CHAKRAM.returnDps * dt, "#f0abfc", disc.owner, 0, "melee");
        }
      }
      if (dist < 1) disc.dead = true;
    }
  }
  G.chakrams = G.chakrams.filter(disc => !disc.dead);

  // Escravos do Giro Mortal
  for (const slave of G.slaves) {
    slave.life -= dt;
    const target = slave.life > 12
      ? G.enemies.find(enemy => enemy.hp > 0)
      : null;
    if (target) {
      const ang = Math.atan2(target.y - slave.y, target.x - slave.x);
      slave.x += Math.cos(ang) * 1.6 * dt;
      slave.y += Math.sin(ang) * 1.6 * dt;
      if (Math.hypot(target.x - slave.x, target.y - slave.y) < 1) {
        damageEnemy(ctx, target, 20 * dt, "#9ca3af", slave.owner, 0, "melee");
      }
    } else {
      if (!slave.carcassId) {
        const carcass = G.carcasses.find(item => !item.by);
        if (carcass) slave.carcassId = carcass.id;
      }
      const carcass = G.carcasses.find(item => item.id === slave.carcassId);
      const barge = G.barges[0];
      const goal = carcass && Math.hypot(carcass.x - slave.x, carcass.y - slave.y) > 1
        ? carcass : barge;
      const ang = Math.atan2(goal.y - slave.y, goal.x - slave.x);
      slave.x += Math.cos(ang) * 1.4 * dt;
      slave.y += Math.sin(ang) * 1.4 * dt;
      for (const found of G.carcasses) {
        if (!found.by && Math.hypot(found.x - slave.x, found.y - slave.y) < 1.5) {
          found.by = "slave";
          slave.dragging = slave.dragging || [];
          if (!slave.dragging.includes(found.id)) slave.dragging.push(found.id);
        }
      }
      for (const id of slave.dragging || []) {
        const dragged = G.carcasses.find(item => item.id === id);
        if (dragged) { dragged.x = slave.x; dragged.y = slave.y; }
      }
      if (carcass && Math.hypot(barge.x - slave.x, barge.y - slave.y) < 2.5) {
        carcass.by = null;
        slave.carcassId = null;
      }
    }
  }
  for (const slave of G.slaves) {
    if (slave.life <= 0 && slave.carcassId) {
      const carcass = G.carcasses.find(item => item.id === slave.carcassId);
      if (carcass && carcass.by === "slave") carcass.by = null;
    }
  }
  G.slaves = G.slaves.filter(slave => slave.life > 0);
}

// ============== Ondas e votação ==============

export function spawnEnemy(ctx, type = null, at = null, opts = {}) {
  const { G, MAP, Fish } = ctx;
  const barge = G.barges[Math.random() * G.barges.length | 0];
  const before = G.enemies.length;
  Fish.spawnWaveEnemy({
    wave: G.wave,
    at,
    anchor: barge,
    map: MAP,
    isBlocked: ctx.blocked,
    fixPos: ctx.fixPos,
    forcedType: type,
    forcedElite: opts.elite ?? null,
    // Ondas: um ângulo/setor por leva, nascendo a 40+ tiles da barcaça.
    // Spawns com posição fixa (cultivo, viagem, anomalia, dev) não usam isto.
    sectorAngle: at ? null : (G.pulseAngle ?? G.spawnAngle ?? null),
    minDistance: at ? 0 : 40
  });
  // Dificuldade do mundo escala HP/dano (Ygor 2026-12-26).
  const scale = difficultyScale(G.world?.difficulty);
  if (scale.hp !== 1 || scale.dmg !== 1) {
    for (const enemy of G.enemies.slice(before)) {
      enemy.hp *= scale.hp; enemy.max *= scale.hp; enemy.maxHp *= scale.hp;
      enemy.dmg *= scale.dmg;
      if (enemy.T) { enemy.T.hp *= scale.hp; enemy.T.dmg *= scale.dmg; }
    }
  }
  // Corpos nascidos pela wave (sem posição fixa) contam pro teto de vivos
  // e pro limiar de transição do pulso; cultivo/viagem/anomalia não.
  if (!at) {
    for (const enemy of G.enemies.slice(before)) {
      enemy.fromWave = true;
      enemy.pulseIndex = G.pulseIndex || 0;
    }
  }
  return G.enemies.length - before;
}

// Ângulo do pulso: sorteado entre os setores de onde dá pra nascer a 40+
// tiles sem sair do mapa (barcaça pode estar perto de um canto), evitando
// repetir quase a mesma direção do pulso anterior quando há alternativa.
function chooseSpawnAngle(ctx, avoidAngle = null) {
  const { G, MAP } = ctx;
  const barge = G.barges[0];
  if (!barge || !MAP) return Math.random() * Math.PI * 2;
  const feasible = [];
  for (let i = 0; i < 36; i++) {
    const angle = i / 36 * Math.PI * 2;
    const x = barge.x + Math.cos(angle) * 44;
    const y = barge.y + Math.sin(angle) * 44;
    if (x > 2 && y > 2 && x < MAP.w - 2 && y < MAP.h - 2) feasible.push(angle);
  }
  if (!feasible.length) {
    return Math.atan2(MAP.h / 2 - barge.y, MAP.w / 2 - barge.x);
  }
  let pool = feasible;
  if (avoidAngle != null) {
    const far = feasible.filter(angle => {
      const diff = Math.abs(((angle - avoidAngle) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
      return diff > 0.7; // ~40°: direção visivelmente outra
    });
    if (far.length) pool = far;
  }
  return pool[Math.random() * pool.length | 0]
    + (Math.random() * 2 - 1) * 0.15;
}

// ===== Pulsos da wave (ritmo aprovado por Ygor em 2026-12-22) =====
// A wave é dividida em pulsos, um por direção. Antes de cada pulso há um
// aviso (luz da barcaça + seta na borda) com a direção já sorteada; dentro
// do pulso os spawns são espaçados e há teto de vivos da wave; o próximo
// pulso só avisa depois que a maior parte do anterior foi limpa (ou no
// timeout anti-trava, se algum mob ficar preso longe).
const PULSE_WARN_T = 5;        // segundos de aviso antes de cada pulso
const PULSE_TIMEOUT_T = 30;    // força o próximo pulso após esse tempo
const pulseSizeFor = (wave, players) =>
  Math.max(4, Math.min(8, 4 + Math.floor((wave - 1) / 4) + (players - 1)));
const pulseSpawnInterval = wave => Math.max(0.8, 2.0 - wave * 0.06);
const pulseAliveCap = players => 10 + 4 * Math.max(0, players - 1);
const compassOf = angle => {
  const names = ["leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste", "norte", "nordeste"];
  return names[Math.round(((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI / 4)) % 8];
};

function clearPulse(G) {
  G.lastPulseAngle = G.pulseAngle ?? G.lastPulseAngle ?? null;
  G.pulseAngle = null; G.spawnAngle = null;
  G.pulseWarnT = 0; G.pulseLeft = 0; G.pulseIndex = 0; G.pulseCount = 0;
  G.pulseSizes = []; G.pulseBodies = 0; G.pulseAge = 0;
}

// Divide o total da wave em pulsos de tamanho parecido (sem pulso final
// de 1 evento: 6 eventos com tamanho-alvo 4 viram 3+3, não 4+2).
function setupWavePulses(ctx, total) {
  const { G } = ctx;
  G.toSpawn = total;
  G.waveTotal = total; // total da onda: barrinha de restantes (sem número)
  const size = pulseSizeFor(Math.max(1, G.wave), G.players.length);
  G.pulseCount = Math.max(1, Math.ceil(total / size));
  G.pulseSizes = [];
  let rest = total;
  for (let i = 0; i < G.pulseCount; i++) {
    const take = Math.ceil(rest / (G.pulseCount - i));
    G.pulseSizes.push(take);
    rest -= take;
  }
  G.pulseIndex = 0;
}

function beginPulse(ctx, warnT = PULSE_WARN_T, angle = null) {
  const { G, say } = ctx;
  G.pulseAngle = angle ?? chooseSpawnAngle(ctx, G.lastPulseAngle);
  G.spawnAngle = G.pulseAngle;
  G.pulseLeft = G.pulseSizes[G.pulseIndex] || 0;
  G.pulseBodies = 0;
  G.pulseAge = 0;
  G.pulseWarnT = warnT;
  G.spawnT = 0.4; // primeiro spawn logo após o aviso acabar
  say(`⚠️ Pulso ${G.pulseIndex + 1}/${G.pulseCount} vindo do ${compassOf(G.pulseAngle)}!`, "#fbbf24");
}

const waveAlive = (G, pulseIndex = null) => G.enemies.filter(enemy =>
  enemy.fromWave && !enemy.capturedBy && enemy.state !== "gone" &&
  (pulseIndex == null || enemy.pulseIndex === pulseIndex)).length;

// Exportada pra área de testes iniciar uma wave específica pelo mesmo
// caminho da wave normal (pulsos, aviso, cultivo).
export function startWave(ctx, number) {
  const { G, say } = ctx;
  const prepAngle = G.pulseAngle; // direção já avisada durante o prep
  G.wave = number;
  for (const player of G.players) player.waveCarcasses = 0;
  G.phase = "combat";
  setupWavePulses(ctx, Math.round((4 + number * 2) * (0.6 + 0.4 * G.players.length)));
  say(`⚠️ Onda ${number} iniciada!`, "#fbbf24");
  beginPulse(ctx, 0, prepAngle); // aviso do 1º pulso foi o próprio prep
  if (number >= G.fertile.nextWave && !G.fertile.area) spawnFertileArea(ctx);
}

function updateWaves(ctx, dt) {
  const { G, say } = ctx;
  if (G.phase === "prep") {
    // Aviso do primeiro pulso aproveita o prep: a direção é sorteada (e
    // sincronizada) quando faltam ~5s, pra luz/seta apontarem antes.
    if (G.pulseAngle == null && G.timer <= PULSE_WARN_T) {
      G.pulseAngle = chooseSpawnAngle(ctx, G.lastPulseAngle);
      G.spawnAngle = G.pulseAngle;
    }
    G.pulseWarnT = G.pulseAngle == null ? 0 : Math.max(0, G.timer);
    if ((G.timer -= dt) <= 0) startWave(ctx, G.wave + 1);
  } else if (G.phase === "combat") {
    if (G.pulseWarnT > 0) {
      G.pulseWarnT = Math.max(0, G.pulseWarnT - dt);
    } else if (G.pulseCount > 0) {
      G.pulseAge += dt;
      if (G.pulseLeft > 0 && (G.spawnT -= dt) <= 0 &&
          waveAlive(G) < pulseAliveCap(G.players.length)) {
        G.pulseBodies += spawnEnemy(ctx);
        G.toSpawn--;
        G.pulseLeft--;
        G.spawnT = pulseSpawnInterval(G.wave);
      }
      // Próximo pulso: spawns deste acabaram E sobrou pouca coisa viva
      // dele (≤25% dos corpos, mínimo 2) — ou timeout anti-trava.
      if (G.pulseLeft === 0 && G.toSpawn > 0) {
        const threshold = Math.max(2, Math.ceil(G.pulseBodies * 0.25));
        if (waveAlive(G, G.pulseIndex) <= threshold || G.pulseAge >= PULSE_TIMEOUT_T) {
          G.lastPulseAngle = G.pulseAngle;
          G.pulseIndex++;
          beginPulse(ctx);
        }
      }
    }
    if (G.toSpawn === 0 && !G.enemies.length) {
      clearPulse(G);
      // Pacotes da wave (Ygor 2026-12-28): pacote de recursos é
      // 100% pra quem contribuiu com pelo menos 10 carcaças na
      // wave (50% de 10, 35% de 50, 15% de 100). A cada 3 waves o
      // bônus de partes é um sorteio só: 50% de vir, e se vier
      // vem pra todos. Ficam fechados no inventário e vão pro
      // cofre ao extrair.
      const partsBonus = rollWavePartsBonus({ wave: G.wave });
      for (const player of G.players) {
        const packs = rollWavePacks({ wave: G.wave, biome: ctx.MAP?.biome,
          carcasses: player.waveCarcasses || 0, includeParts: false });
        if (partsBonus) packs.push(partsBonusPackFor(partsBonus));
        if (!packs.length) {
          say(`🎁 ${player.name} ficou sem pacote: contribuiu `
            + `${player.waveCarcasses || 0}/${PACK_MIN_CARCASSES} carcaças nesta wave`, "#94a3b8");
          continue;
        }
        (player.inventory.packs ||= []).push(...packs);
        say(`🎁 ${player.name} ganhou ${packs.map(packLabel).join(" + ")}`, "#fbbf24");
      }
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

export function accelerateCraft(ctx, player) {
  const job = player.craftQueue?.[0];
  if (!job || player.inventory.mat < 1000) return false;
  player.inventory.mat -= 1000;
  job.readyAt -= 3600000;
  ctx.say("⏩ Fabricação acelerada em 1h (-1000 Mat)", "#38bdf8");
  return true;
}
export function unequipWeapon(ctx, player, configIndex, slotIndex) {
  const loadout = player.loadouts[configIndex];
  if (!loadout) return false;
  // slotIndex é a POSIÇÃO fixa; cliente antigo mandava o índice da
  // lista, que coincide quando não há vaga antes.
  let at = loadout.findIndex(w => w.slotIndex === slotIndex);
  if (at < 0) at = slotIndex;
  if (!loadout[at]) return false;
  loadout.splice(at, 1); // as outras ficam nas posições delas
  return true;
}

// Dados da saída de um jogador: inventário + onda/mundo da expedição
// (wave/world decidem o "Revisitar mundo" no cliente) + grupo de retorno.
function extractionData(ctx, player, group) {
  return {
    inventory: player?.inventory,
    craftedWeapons: player?.craftedWeapons,
    pendingDiagrams: player?.pendingDiagrams || [],
    progression: player ? { mechType: player.mechType, level: levelOf(player), xp: player.xp || 0 } : null,
    wave: ctx.G.wave,
    world: ctx.G.world || null,
    group
  };
}

// Votos de extrair são COLETADOS na pausa (Ygor 2026-12-26): ninguém
// sai na hora. Dá pra trocar o voto até todo mundo votar ou o tempo
// acabar; aí quem concordou sair volta JUNTO pra um lobby, sem reload:
// - todos (ou o host encerrando): mesma sala/grupo, host continua host;
// - subgrupo de clientes (host fica): o primeiro que sai vira host de
//   uma sala nova e os demais entram automaticamente pelo código;
// - quem fica continua a expedição (próxima onda).
export function handleVote(ctx, id, choice) {
  const { G } = ctx;
  if (!G || G.phase !== "vote") return;
  if (!G.players.some(player => player.id === id)) return;
  G.votes[id] = choice === "leave" ? "leave" : "stay";
  if (G.players.every(player => G.votes[player.id])) endVote(ctx);
}

export function endVote(ctx) {
  const { G, Net, say, S } = ctx;
  if (!G || G.phase !== "vote") return;
  const plan = extractionPlan(G.players, G.votes, S.myId);
  G.votes = {};
  if (plan.mode === "none") {
    G.phase = "prep";
    G.timer = 4;
    say("Todos ficaram. Próxima onda!", "#7dd3fc");
    return;
  }
  const leaving = G.players.filter(player => plan.leaving.includes(player.id));
  if (plan.mode === "all") {
    // Grupo inteiro volta junto pra mesma sala (host continua host).
    G.over = true;
    const group = { role: "stay", names: leaving.map(player => player.name) };
    for (const player of leaving)
      if (player.id !== S.myId)
        Net.sendTo(player.id, { t: "extracted", ...extractionData(ctx, player, group) });
    ctx.onExtractionGroup?.(plan.leaving, plan.staying, plan.mode);
    const host = leaving.find(player => player.id === S.myId);
    say("🚀 Extração do grupo inteiro — voltando juntos pro lobby.", "#fbbf24");
    ctx.extracted(extractionData(ctx, host, group));
    return;
  }
  // Subgrupo sai junto pra uma sala nova; o host e quem ficou seguem.
  const code = ctx.genRoomCode ? ctx.genRoomCode(6) : "EXTRAI";
  const names = leaving.map(player => player.name);
  leaving.forEach((player, index) => {
    dropTow(ctx, player);
    Net.sendTo(player.id, { t: "extracted",
      ...extractionData(ctx, player,
        { role: index === 0 ? "host" : "join", code, names }) });
  });
  G.players = G.players.filter(player => !plan.leaving.includes(player.id));
  ctx.onExtractionGroup?.(plan.leaving, plan.staying, plan.mode);
  G.phase = "prep";
  G.timer = 4;
  say(`🚀 ${names.join(", ")} extraiu(ram) junto(s) e voltou(aram) pro lobby. Próxima onda!`, "#fbbf24");
}

export function hostEnd(ctx) {
  const { G, Net, extracted, say, S } = ctx;
  if (!G || G.ending) return;
  G.ending = true;
  say("⚠️ O host está encerrando a partida. Fim em 5s, o loot será dividido.", "#fbbf24");
  Net.broadcast({ t: "hostEnding" });

  setTimeout(() => {
    if (G.over) return;
    G.over = true;
    const group = { role: "stay", names: G.players.map(player => player.name) };
    G.players.forEach(player => {
      if (player.id !== S.myId) {
        Net.sendTo(player.id, { t: "extracted", ...extractionData(ctx, player, group) });
      }
    });
    ctx.onExtractionGroup?.(G.players.map(player => player.id), [], "all");
    const host = G.players.find(player => player.id === S.myId);
    extracted(extractionData(ctx, host, group));
  }, S.online ? 5000 : 0);
}

export function gameOver(ctx) {
  const { G, Net, showEnd } = ctx;
  if (G.over) return;
  G.over = true;
  const message = { t: "end", title: "💀 Barcaça destruída", desc: `Loot da expedição perdido. Ondas: ${G.wave}` };
  // Derrota: diagramas e armas fabricadas vêm junto; Mat, material de
  // bioma e partes se perdem. O grupo volta junto pra mesma sala.
  const group = { role: "stay", names: G.players.map(player => player.name) };
  G.players.forEach(player => {
    if (player.id !== ctx.S.myId) {
      Net.sendTo(player.id, { ...message, ...extractionData(ctx, player, group), defeat: true });
    }
  });
  ctx.onExtractionGroup?.(G.players.map(player => player.id), [], "all");
  const host = G.players.find(player => player.id === ctx.S.myId);
  if (host) ctx.saveInventory?.(host.inventory, host.craftedWeapons, true, host.pendingDiagrams || [], { mechType: host.mechType, level: levelOf(host), xp: host.xp || 0 });
  showEnd(message.title, message.desc, group);
}

// ============== Utilidades internas ==============

function hurt(ctx, target, amount, attacker = null, critLevel = 0) {
  const { G, S, fx, say } = ctx;
  if (target.k !== "barge" && S.dev.god) return;
  fx(target.x, target.y, Math.round(amount), "#fca5a5", { damage: true, crit: critLevel });
  if (target.k === "barge") {
    if (G.travel.state === "traveling") return;
    const barge = target.ref;
    barge.shieldCd = 2;
    if (barge.shield > 0) {
      const absorbed = Math.min(barge.shield, amount);
      barge.shield -= absorbed;
      amount -= absorbed;
    }
    barge.hp -= amount;
    if (barge.hp <= 0) gameOver(ctx);
    return;
  }
  if (target.k === "furrow") {
    target.ref.hp -= amount;
    if (target.furrow.tiles.every(tile => tile.hp <= 0) && !target.furrow.destroyed) {
      target.furrow.destroyed = true;
      say("🥀 Um cultivo foi devorado...", "#f87171");
      promoteNearCrop(ctx, target.furrow);
      checkCropDestroyed(ctx);
    }
    return;
  }
  const player = target.p;
  if (target.k === "mecha") {
    if (player.mode !== "mecha") return;
    const foe = resolveAttacker(G, attacker);
    if (player.defending && player.guard > 0 && attackerInGuardArc(player, foe)) {
      // Barra segura guardPct% do dano (arma manda: 50–100%); o resto
      // passa pra vida, e se a barra não aguentar, o excedente também.
      // Fora do arco frontal não entra aqui: dano cheio, barra intacta.
      const absorbed = Math.min(player.guard,
        amount * Math.max(0, Math.min(100, player.guardPct ?? 50)) / 100);
      player.guard -= absorbed;
      amount -= absorbed;
      if (player.guard <= 0) { player.guard = 0; player.defending = false; }
      // Reflexão: guardReflectPct% do que a barra efetivamente defendeu
      // volta pra quem atacou (mob ou mecha inimigo).
      if (absorbed > 0 && player.guardReflectPct > 0 && foe) {
        const reflected = absorbed * player.guardReflectPct / 100;
        if (foe.hp > 0) {
          if ((G.enemyMechs || []).includes(foe)) {
            foe.hp -= reflected;
            fx(foe.x, foe.y, Math.round(reflected), "#f0abfc", { damage: true });
            if (foe.hp <= 0) killEnemyMech(ctx, foe);
          } else {
            damageEnemy(ctx, foe, reflected, "#f0abfc", player.id, 0, "melee");
          }
        }
      }
    }
    if (player.shield > 0) {
      const absorbed = Math.min(player.shield, amount);
      player.shield -= absorbed;
      amount -= absorbed;
      player.shieldBarsBroken = player.shield >= player.maxHp ? 0
        : player.shield > 0 ? 1 : 2;
    }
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

// angle != null: botão de soltar — carcaças na frente do mecha, na direção
// encarada/mirada (quem chama resolve o ângulo). Sem ângulo (morte, viagem,
// extração): só desgruda, onde estiverem.
function dropTow(ctx, player, angle = null) {
  towIds(player).forEach((id, index) => {
    const carcass = ctx.G.carcasses.find(item => item.id === id);
    if (!carcass) return;
    carcass.by = null;
    if (angle != null) {
      const distance = Math.max(1.8, mechTilesOf(ctx, player) / 2 + 0.8) + index * 0.6;
      carcass.x = player.x + Math.cos(angle) * distance;
      carcass.y = player.y + Math.sin(angle) * distance;
    }
  });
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
    waveTotal: G.waveTotal || 0,
    toSpawn: G.toSpawn,
    pulseAngle: G.pulseAngle == null ? null : r2(G.pulseAngle),
    pulseWarnT: r2(G.pulseWarnT || 0),
    pulseLeft: G.pulseLeft || 0,
    pulseIndex: G.pulseIndex || 0,
    pulseCount: G.pulseCount || 0,
    loot: G.loot,
    lvl: G.lvl,
    parts: G.parts,
    votes: G.votes,
    players: G.players.map(player => ({
      id: player.id,
      name: player.name,
      color: player.color,
      pilotColor: player.pilotColor || player.color,
      base: player.base,
      mechType: player.mechType,
      mode: player.mode,
      x: r2(player.x),
      y: r2(player.y),
      z: r2(player.z),
      gz: r2(player.tLevel ?? MAP.gz(player.x, player.y)),
      aim: r2(player.aim),
      hp: Math.round(player.hp),
      maxHp: player.maxHp,
      wreck: player.wreck,
      respawn: player.respawn,
      specialCd: player.specialCd,
      special2Cd: player.special2Cd, shield: Math.round(player.shield || 0), shieldBarsBroken: player.shieldBarsBroken || 0,
      captured: player.captured,
      grown: !!player.grown,
      weaponConfigIndex: player.weaponConfigIndex || 0,
      chainStacks: player.chainStacks || 0,
      aura: player.aura ? { id: player.aura.id, name: player.aura.name,
        hex: player.aura.hex, temp: player.aura.temp, bonus: player.aura.bonus,
        pct: player.aura.pct ?? null, tier: player.aura.tier || null,
        t: r2(Math.max(0, player.aura.t)) } : null,
      passiveCharges: passiveChargesOf(ctx, player),
      buffs: (player.buffs || []).map(buff => ({ type: buff.type, t: r2(Math.max(0, buff.t)) })),
      buffSel: player.buffSel || 0, skillSeq: player.skillSeq || 0, lastSkill: player.lastSkill || 0,
      dryClickSeq: player.dryClickSeq || 0,
      guard: Math.round(player.guard || 0), guardMax: player.guardMax || 0,
      guardPct: player.guardPct ?? null, guardReflectPct: player.guardReflectPct || 0,
      guardArcDeg: player.guardArcDeg ?? null,
      defending: !!player.defending,
      level: levelOf(player), xp: Math.round(player.xp || 0),
      xpNext: levelOf(player) >= 10 ? null : xpForNextLevel(levelOf(player)),
      energy: Math.round(player.energy || 0), maxEnergy: player.maxEnergy || 150,
      skillCosts: [1, 2, 3].map(n => skillCost(ctx, player, n)),
      craftQueue: (player.craftQueue || []).map(j => ({ weaponId: j.weaponId, readyAt: j.readyAt })),
      pilot: { x: r2(player.pilot.x), y: r2(player.pilot.y), z: r2(player.pilot.z || 0),
        gz: r2(player.pilot.tLevel ?? MAP.gz(player.pilot.x, player.pilot.y)),
        onBarge: !!player.pilot.onBarge, hp: Math.round(player.pilot.hp),
        weapon: pilotWeaponOf(ctx, player).id,
        ang: r2(player.pilot.ang || 0), moving: !!player.pilot.moving },
      tow: towIds(player), autoPickup: player.autoPickup !== false,
      carcassCapacity: carcassCapacity(player.mechType),
      overloaded: carcassOverloaded(towIds(player).length, player.mechType),
      canRun: canMechRun(towIds(player).length, player.mechType),
      weapons: activeWeapons(player).map(w => {
        const def = ctx.Wep?.WEAPONS[w.id];
        const reloadTotal = w.reloadTotal || def?.reloadTime || 0;
        // Fração da máscara radial do HUD durante a recarga: parte das
        // balas que já estavam no pente e enche até o cheio — não zera
        // ao clicar (parecia que a arma tinha descarregado, Ygor
        // 2026-12-28). Bullet/belt repõem bala a bala: a fração é o
        // pente enchendo, não o ciclo de cada bala girando.
        const mag = Math.max(1, w.maxAmmo || def?.magSize || 1);
        const ammoFrac = Math.max(0, Math.min(1, (w.ammo || 0) / mag));
        const step = reloadTotal > 0
          ? Math.max(0, Math.min(1, (w.reloadProgress || 0) / reloadTotal))
          : 0;
        const reloadFrac = def?.reloadType === "magazine"
          ? ammoFrac + (1 - ammoFrac) * step
          : Math.min(1, ammoFrac + step / mag);
        return {
          id: w.id,
          ammo: w.ammo,
          maxAmmo: w.maxAmmo,
          reloading: w.reloading,
          reloadFrac
        };
      }),
      loadouts: (player.loadouts || []).map(loadout => loadout.map((w, at) => ({ id: w.id, slot: Number.isInteger(w.slotIndex) ? w.slotIndex : at }))),
      unlockedBlueprints: player.inventory.unlockedWeapons, inventory: player.inventory
    })),

    enemies: G.enemies.map(enemy => ({
      id: enemy.id,
      type: enemy.type,
      elite: enemy.elite,
      leader: !!enemy.leader,
      aura: enemy.aura ? (ctx.Fish.auraById(enemy.aura)?.hex || null) : null,
      auraTemp: enemy.aura ? (ctx.Fish.auraById(enemy.aura)?.temp || null) : null,
      auraChanging: enemy.aura ? !!enemy.auraChanging : null,
      face: enemy.face,
      x: r2(enemy.x),
      y: r2(enemy.y),
      gz: r2(enemy.tLevel ?? MAP.gz(enemy.x, enemy.y)),
      w: enemy.w,
      hp: Math.round(enemy.hp),
      maxHp: Math.round(enemy.maxHp),
      capturedBy: enemy.capturedBy,
      hop: enemy.hopT > 0 ? r2(enemy.hopT) : 0,
      pacified: !!enemy.pacified
    })),

    pills: (G.pills || []).map(pill => ({ x: r2(pill.x), y: r2(pill.y), type: pill.type })),
    bubbles: (G.bubbles || []).map(b => ({ x: r2(b.x), y: r2(b.y), r: b.r,
      stored: Math.round(b.stored),
      trapped: G.enemies.filter(e => e.hp > 0
        && Math.hypot(e.x - b.x, e.y - b.y) <= b.r + 1).length })),
    chakrams: (G.chakrams || []).map(disc => ({ id: disc.id, owner: disc.owner, x: r2(disc.x), y: r2(disc.y), state: disc.state })),
    thrownMelee: (G.thrownMelee || []).map(item => ({ id: item.id, owner: item.owner, weaponId: item.weaponId, x: r2(item.x), y: r2(item.y), state: item.state })),
    // Swing melee pendente: só o mínimo pra desenhar no cliente
    // (dano é autoritativo no host; cliente não recalcula acerto).
    meleeSwings: (G.meleeSwings || []).map(swing => ({ id: swing.id, owner: swing.owner,
      weaponId: swing.def?.id || null, x: r2(swing.x), y: r2(swing.y), aim: r2(swing.aim),
      key: swing.key, heavy: !!swing.heavy,
      // Forma do golpe pro cliente desenhar o flash da área (Ygor
      // 2026-12-26): setor/alcance reais, sem recalcular acerto.
      shape: swing.step?.shape || "arc", reach: r2(swing.step?.reach || 2.2),
      arcDeg: Math.round(swing.step?.arcDeg || 90), width: r2(swing.step?.width || 1),
      radius: r2(swing.step?.radius || 0), centerDist: r2(swing.step?.centerDist || 0),
      rotDeg: Math.round(swing.step?.rotDeg ?? swing.step?.dirDeg ?? 0),
      sweep: swing.step?.sweep || "cw",
      progress: r2(swing.duration > 0 ? Math.min(1, swing.t / swing.duration) : 1) })),
    slaves: (G.slaves || []).map(slave => ({ x: r2(slave.x), y: r2(slave.y), type: slave.type })),
    alliedMech: G.alliedMech ? { mechType: G.alliedMech.mechType, x: r2(G.alliedMech.x),
      y: r2(G.alliedMech.y), hp: Math.round(G.alliedMech.hp), maxHp: Math.round(G.alliedMech.maxHp) } : null,
    enemyMechs: (G.enemyMechs || []).map(mech => ({
      id: mech.id, mechType: mech.mechType, x: r2(mech.x), y: r2(mech.y),
      aim: r2(mech.aim), hp: Math.round(mech.hp), maxHp: mech.maxHp, skill1: mech.skill1
    })),
    drones: G.drones.filter(d => !d.inside).map(d => ({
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
      kind: p.kind || "upgrade",
      aura: p.kind === "aura" ? p.aura : null,
      auraHex: p.kind === "aura" ? (ctx.Fish.auraById(p.aura)?.hex || "#facc15") : null,
      pct: p.kind === "aura" ? p.pct : null,
      tier: p.kind === "aura" ? (p.tier || ctx.Fish.auraTierForPct(p.pct || 0).id) : null,
      tierHex: p.kind === "aura" ? ctx.Fish.AURA_TIERS[p.tier || ctx.Fish.auraTierForPct(p.pct || 0).id].hex : null,
      life: p.kind === "aura" ? r2(Math.max(0, p.life || 0)) : null
    })),

    world: G.world || null,
    biome: MAP.biome || null,
    travel: { state: G.travel.state, biome: G.travel.biome || null,
      timer: Math.ceil(G.travel.timer || 0), anomalyType: G.travel.anomalyType || null,
      ...(G.travel.state === "boarding"
        ? (() => { const st = boardingStatus(G.players, G.barges);
            return { waiting: st.waiting.map(p => p.name),
              boarded: st.boarded.map(p => p.name) }; })()
        : { waiting: [], boarded: [] }) },
    anomaly: G.anomaly ? { type: G.anomaly.type, x: G.anomaly.x, y: G.anomaly.y,
      timer: Math.ceil(G.anomaly.timer || 0), tracks: G.anomaly.tracks || 0,
      specimen: G.anomaly.specimen ? { x: r2(G.anomaly.specimen.x), y: r2(G.anomaly.specimen.y) } : null } : null,
    fertile: G.fertile.area ? {
      x: G.fertile.area.x, y: G.fertile.area.y, kind: G.fertile.area.kind,
      state: G.fertile.area.state,
      timer: Math.ceil(G.fertile.area.state === "grace" ? G.fertile.area.grace : G.fertile.area.timer || 0),
      furrows: G.fertile.area.furrows.map(furrow => ({
        destroyed: furrow.destroyed, tier: furrow.tier, harvested: !!furrow.harvested,
        tiles: furrow.tiles.map(tile => ({ x: tile.x, y: tile.y, hp: Math.max(0, Math.round(tile.hp)), maxHp: tile.maxHp }))
      }))
    } : null,
    blocks: G.blocks.map(b => ({ x: b.x, y: b.y, hp: b.hp, age: r2(Math.min(2, b.age ?? 99)) })),
    mines: G.mines.map(m => ({ x: m.x, y: m.y, life: m.life })),
    barges: G.barges.map(b => ({ x: b.x, y: b.y, hp: Math.round(b.hp), maxHp: b.maxHp,
      shield: Math.round(b.shield || 0), maxShield: b.maxShield || 1000,
      w: b.w || 6, d: b.d || 8, novelty: !!b.novelty })),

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

    // Árvores/pedras danificadas/quebradas: [id, hp] (id = índice no
    // decor da mesma seed); cliente aplica no mapa local dele.
    decorHp: packDecorHp(MAP.decor),

    fx: G.fx
  };
}

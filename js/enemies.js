// Inimigos (mobs) e IA — roda só no host (world.js chama Fish.update).
//
// IA (2026-12-24, pedido do Ygor "tudo isso"; valores ASSUMIDOS marcados):
// - Desvio de obstáculos: steering barato (7 sondas à frente) + detecção de
//   travamento com desvio lateral temporário. Sem pathfinding. Regra de
//   pedra do mob: pedra bloqueia mob sempre (blocked() sem mechTiles —
//   pedra menor que o mecha só libera o MECHA, Pacote B); árvore bloqueia;
//   água não bloqueia nem lentifica mob (são peixes), mas o steering
//   prefere rota seca; terreno/altura bloqueia via blocked() (fromHeight).
// - Flanco: parte dos mobs (flankSide ±1 sorteado no spawn) aproxima por
//   ponto lateral que converge ao chegar perto; resto vai de frente.
// - Aggro por proximidade: jogador (mecha/piloto) dentro do raio do tipo
//   vira alvo mesmo se barcaça/furrow estiver mais perto. Verde (passivo)
//   não ataca por proximidade: só afasta se encostarem nele.
// - Fuga com HP baixo: mob MELEE (range <= 1.5: rosa/azul/verde) NUNCA
//   foge por HP baixo (Ygor 2026-12-24) — fica e luta. Só o laranja
//   (atirador) recua atirando com HP <35% (kite, ASSUMIDO); vermelho
//   NUNCA foge; elite e líder NUNCA fogem. Azul (Ygor 2026-12-24): sem
//   perigo fica batendo sem recuar; confrontado (tomou dano de jogador),
//   persegue quem bateu nele até o fim — memória permanente, sem recuo.
// - Separação do jogador (Ygor 2026-12-24): mob não fica sobreposto ao
//   jogador (mesmo tile = jogador não acerta). Após mover, é empurrado
//   pra distância mínima = raio do jogador + metade do corpo do mob +
//   PLAYER_SEPARATION_GAP; continua dentro do alcance melee, então
//   segue batendo. Separação leve entre mobs também (não empilhar).
// - Memória de agressor: quem causou dano é o alvo por AGGRO_MEMORY_T
//   segundos (renova a cada dano); depois volta ao alvo normal. Exceção:
//   azul confrontado guarda o agressor pra sempre (até um dos dois morrer).
// - Líder: bando rosa sempre tem 1 líder; spawn de pulso de wave de outros
//   tipos (exceto verde) tem LEADER_CHANCE de nascer líder e adotar até 6
//   mobs próximos sem líder; mob novo perto de líder vivo entra no grupo.
//   Grupo usa o alvo do líder (exceto agressor próprio ou jogador colado)
//   e ganha buff leve perto dele (+15% velocidade, +10% dano — ASSUMIDO).
//   Líder: +60% HP, +20% dano, corpo 35% maior (ASSUMIDO), nunca foge,
//   vai de frente (grupo flanqueia). Visual: coroa + anel dourado
//   tracejado (aura de elite é brilho colorido — não confunde).
//   Morte do líder: grupo perde o buff na hora, dispersa por
//   LEADER_DISPERSE_T segundos (cada um pra um lado, sem atacar) e depois
//   volta a atacar normalmente (Ygor 2026-12-24: dispersão temporária).
// - Rosa misto: elite é sorteado por mob do bando, não pro bando inteiro
//   (forcedElite da área de testes continua mandando em todos).
// - Pacificado (Islander/anomalia) agora é respeitado pela IA: não persegue
//   nem ataca, só vagueia devagar e afasta de quem encosta. Antes a flag
//   existia mas a IA ignorava (comportamento sem sentido corrigido).
// - slowTimer (frio da Opressor) agora lentifica de verdade: 40% mais
//   lento enquanto dura (ASSUMIDO; antes era setado e nunca lido).
const MAX_MULTIPLIER = 10;

export const AGGRO_MEMORY_T = 6;      // s lembrando quem causou dano (assumido)
export const FLEE_T = 3;              // s fugindo antes de voltar (assumido)
export const FLEE_CD = 9;             // s até poder fugir de novo (assumido)
export const FLANK_CHANCE = 0.45;     // fração que flanqueia (assumido)
export const LEADER_CHANCE = 0.22;    // spawn solo de wave virar líder (assumido)
export const LEADER_RADIUS = 12;      // tiles: buff/coordenação do líder
export const LEADER_MAX_FOLLOWERS = 6;
export const LEADER_BUFF_SPEED = 1.15; // assumido
export const LEADER_BUFF_DMG = 1.10;   // assumido
export const LEADER_DISPERSE_T = 4;    // s disperso após morte do líder (assumido)
export const SLOW_FACTOR = 0.6;        // velocidade com slowTimer ativo (assumido)
export const PLAYER_SEPARATION_GAP = 0.1; // folga além dos corpos (assumido)

// Aura dos elites (Ygor 2026-12-24): cor fria = vulnerável a corpo a
// corpo; cor quente = vulnerável a tiro. Cores são as dos cristais.
// Classificação fria/quente das secundárias é ASSUMIDA: verde e roxo
// frias, laranja quente. Variantes (obsidiana/opala/opaco/ágata) não são
// cores de aura. Dano errado: elite toma 45% (Ygor). Nem todo elite tem
// aura (AURA_ELITE_CHANCE, assumido). Aura fixa (não muda de cor) dá
// bônus de 20%; aura que muda de cor dá 30% (Ygor 2026-12-24). O bônus
// NÃO transfere ao acertar: ao morrer, o elite com aura derruba um ícone
// de raio no chão; quem passar por cima (quem matou ou aliado) pega o
// bônus por 10s — ver world.js.
export const AURA_WRONG_FACTOR = 0.45; // dano errado entra a 45% (Ygor)
export const AURA_PLAYER_T = 10;       // s de aura no jogador (Ygor)
export const AURA_CYCLE_T = 14;        // s com a mesma cor antes de apagar (assumido)
export const AURA_OFF_T = 4;           // s sem aura entre cores (assumido)
export const AURA_ELITE_CHANCE = 0.4;  // fração dos elites com aura (assumido)
export const AURA_CHANGING_CHANCE = 0.5; // das auras, fração que muda de cor (assumido)
export const AURA_FIXED_BONUS = 0.2;   // bônus da aura fixa (Ygor)
export const AURA_CHANGING_BONUS = 0.3; // bônus da aura que muda (Ygor)
export const AURA_PICKUP_T = 20;       // s do ícone de raio no chão (assumido)
export const AURA_REDUCED_BONUS = 0.1; // bônus reduzido: apagada/jeito errado (Ygor)
export const AURA_REDUCED_CHANCE = 0.25; // chance do ícone reduzido (Ygor)
export const AURA_HUNT_RADIUS = 14;    // tiles: caça a quem está com arma errada (assumido)
// Tier do ícone pelo bônus (Ygor 2026-12-24): bronze 10, prata 20, ouro 30.
export const AURA_TIERS = {
  bronze: { id: "bronze", name: "Bronze", hex: "#cd7f32" },
  prata:  { id: "prata",  name: "Prata",  hex: "#d7dde8" },
  ouro:   { id: "ouro",   name: "Ouro",   hex: "#ffd700" }
};
export const auraTierForPct = pct =>
  pct >= 0.3 ? AURA_TIERS.ouro : pct >= 0.2 ? AURA_TIERS.prata : AURA_TIERS.bronze;
export const AURA_COLORS = [
  { id: "azul",    name: "Azul",    hex: "#38bdf8", temp: "cold", vuln: "melee",
    bonus: "HP máximo" },
  { id: "verde",   name: "Verde",   hex: "#34d399", temp: "cold", vuln: "melee",
    bonus: "regeneração de HP" },
  { id: "roxo",    name: "Roxo",    hex: "#a78bfa", temp: "cold", vuln: "melee",
    bonus: "chance de crítico" },
  { id: "vermelho", name: "Vermelho", hex: "#f87171", temp: "warm", vuln: "ranged",
    bonus: "velocidade de movimento" },
  { id: "laranja", name: "Laranja", hex: "#fb923c", temp: "warm", vuln: "ranged",
    bonus: "explosão em área nos acertos" },
  { id: "amarelo", name: "Amarelo", hex: "#facc15", temp: "warm", vuln: "ranged",
    bonus: "dano" }
];
export const auraById = id => AURA_COLORS.find(a => a.id === id) || null;
export const auraBonusPct = e => e?.auraChanging ? AURA_CHANGING_BONUS : AURA_FIXED_BONUS;
export function auraBonusText(def, pct) {
  const p = Math.round(pct * 100);
  return def.id === "verde" ? `regenera ${p}% do HP máximo em 10s`
    : def.id === "roxo" ? `${p}% de chance de crítico (+${p}% de dano)`
    : def.id === "laranja" ? `acertos explodem: ${p}% do dano em área`
    : `+${p}% ${def.bonus}`;
}
// Rola se o elite tem aura e se ela muda de cor (uma vez por elite).
export function rollEliteAura(e, rng = Math.random) {
  e.auraRolled = true;
  e.auraHas = rng() < AURA_ELITE_CHANCE;
  e.auraChanging = e.auraHas && rng() < AURA_CHANGING_CHANCE;
  e.firstAuraId = null; e.auraLedger = {}; e.auraDeath = null;
  if (e.auraHas) assignAura(e, null); else { e.aura = null; e.auraOffT = 0; }
  return e.auraHas;
}

// Sorteia aura nova (diferente da anterior quando dá) e liga no mob.
export function assignAura(e, excludeId = e.lastAuraId) {
  const pool = AURA_COLORS.filter(a => a.id !== excludeId);
  const aura = pool[Math.floor(Math.random() * pool.length)];
  e.aura = aura.id;
  e.lastAuraId = aura.id;
  if (!e.firstAuraId) e.firstAuraId = aura.id; // primeira cor (queda apagada)
  e.auraT = AURA_CYCLE_T;
  e.auraOffT = 0;
  return aura;
}

// Registro do que cada jogador fez no mob com aura (Ygor 2026-12-24):
// por jogador, acertos/dano certos e errados (relativos à aura ativa no
// momento; aura apagada conta só por tipo, sem certo/errado).
export function recordAuraHit(e, playerId, kind, amount) {
  if (!e?.auraHas || !playerId || (kind !== "melee" && kind !== "ranged")) return null;
  const led = (e.auraLedger ||= {})[playerId]
    ||= { right: 0, wrong: 0, rightDmg: 0, wrongDmg: 0, melee: 0, ranged: 0, lastKind: null };
  led[kind]++; led.lastKind = kind;
  const def = e.aura ? auraById(e.aura) : null;
  if (def) {
    if (kind === def.vuln) { led.right++; led.rightDmg += amount || 0; }
    else { led.wrong++; led.wrongDmg += amount || 0; }
  }
  return led;
}
// Queda do ícone ao morrer (Ygor 2026-12-24): aura ativa + golpe final
// do tipo certo = garantido (20% fixa / 30% que muda). Aura apagada ou
// golpe final do tipo errado (incl. "other"/desconhecido) = 25% de
// chance de ícone de 10% na PRIMEIRA cor da aura. Sem aura: nada.
export function auraDropFor(e, rng = Math.random) {
  if (!e?.elite || !e.auraHas) return null;
  const death = e.auraDeath || {};
  const activeId = death.auraId ?? e.aura;
  if (activeId && death.right) {
    const pct = auraBonusPct(e);
    return { aura: activeId, pct, tier: auraTierForPct(pct).id, changing: !!e.auraChanging };
  }
  if (rng() >= AURA_REDUCED_CHANCE) return null;
  const aura = e.firstAuraId || e.lastAuraId || activeId;
  if (!aura) return null;
  return { aura, pct: AURA_REDUCED_BONUS, tier: "bronze", changing: !!e.auraChanging };
}
// Alvo da caça da aura: jogador com a arma ATUAL do tipo errado pra aura
// ativa, dentro de AURA_HUNT_RADIUS. Entre eles, quem mais errou (ledger:
// dano errado - dano certo); empate/sem ledger: o mais perto. "Arma
// atual" vem no alvo (t.weaponKind ou t.p.currentWeaponKind): modo corpo
// a corpo em uso = melee; fora dele, tiro se a config tem arma de tiro,
// senão melee (ver world.js currentWeaponKindOf).
export function auraHuntTarget(e, players) {
  if (!e?.elite || !e.aura) return null;
  const def = auraById(e.aura);
  if (!def) return null;
  const wrongKind = def.vuln === "melee" ? "ranged" : "melee";
  const cands = (players || []).filter(t => isPlayerTarget(t)
    && (t.weaponKind || t.p?.currentWeaponKind) === wrongKind
    && dist(e, t) <= AURA_HUNT_RADIUS);
  if (!cands.length) return null;
  const score = t => {
    const led = e.auraLedger?.[t.p?.id];
    return led ? led.wrongDmg - led.rightDmg : 0;
  };
  return cands.sort((a, b) => score(b) - score(a) || dist(e, a) - dist(e, b))[0];
}

// spd e range em tiles; cd = intervalo entre ataques; w = hitbox
// aggro = raio (tiles) em que jogador próximo vira alvo; fleeHp = fração
// de HP em que foge (0 = nunca; elite/líder nunca, mesmo com fleeHp > 0).
const TYPES = {
  pink:   { hp: 30,  spd: 2.2, dmg: 6,  range: 0.9, cd: 0.6, drop: 1, w: 0.6, ai: swarm,
            aggro: 6, fleeHp: 0, // melee não foge (Ygor)
            bleedThreshold: 10, bleedAmount: 2, bleedColor: "#ddec0c" },
  red:    { hp: 260, spd: 1.4, dmg: 35, range: 6,   cd: 3.0, drop: 5, w: 1.4, ai: tank, aoe: 2,
            aggro: 9, fleeHp: 0,
            bleedThreshold: 25, bleedAmount: 3, bleedColor: "#37e615" },
  blue:   { hp: 80,  spd: 4.8, dmg: 12, range: 1.0, cd: 0.5, drop: 3, w: 0.8, ai: hitRun,
            aggro: 7, fleeHp: 0, // melee não foge (Ygor)
            bleedThreshold: 20, bleedAmount: 2, bleedColor: "#25d4eb" },
  green:  { hp: 160, spd: 2.6, dmg: 18, range: 1.1, cd: 0.9, drop: 5, w: 1.1, ai: passive,
            aggro: 2.5, fleeHp: 0, // melee não foge (Ygor)
            bleedThreshold: 20, bleedAmount: 2, bleedColor: "#b1bd0f" },
  orange: { hp: 70,  spd: 3.0, dmg: 10, range: 7,   cd: 1.4, drop: 3, w: 0.9, ai: ranged,
            aggro: 8, fleeHp: 0.35,
            bleedThreshold: 20, bleedAmount: 2, bleedColor: "#0c61c2" },
};

const ELITE = { hp: 1.8, dmg: 1.5, drop: 2 };

// Tipos de mob existentes (pra área de testes montar o seletor).
export const ENEMY_TYPES = Object.keys(TYPES);
// Perfil de IA por tipo (pra teste/documentação sem expor as funções).
export const isMeleeType = type => (TYPES[type]?.range ?? 99) <= 1.5;
export const ENEMY_AI_PROFILE = Object.fromEntries(Object.entries(TYPES)
  .map(([type, T]) => [type, { aggro: T.aggro, fleeHp: T.fleeHp, melee: isMeleeType(type) }]));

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
    // IA: flanco, agressor, fuga, líder, dispersão, travamento.
    flankSide: Math.random() < FLANK_CHANCE ? (Math.random() < 0.5 ? -1 : 1) : 0,
    aggroId: null, aggroT: 0,
    fleeT: 0, fleeCd: 0,
    leader: false, leaderId: null, leaderBuff: false, aiTarget: null,
    dispersedT: 0, scatterAng: 0,
    stuckT: 0, detourT: 0, detourSide: Math.random() < 0.5 ? -1 : 1,
    lastX: x, lastY: y,
    // Aura de elite (só fração dos elites; auraHas/auraChanging sorteados).
    aura: null, auraT: 0, auraOffT: 0, lastAuraId: null,
    auraHas: false, auraChanging: false, auraRolled: false,
    firstAuraId: null, auraLedger: {}, auraDeath: null,

    // Sangramento
    bleedThreshold: base.bleedThreshold ?? 25,  // % de HP perdido para sangrar
    bleedAmount:    base.bleedAmount    ?? 1,   // splats por threshold
    bleedColor:     base.bleedColor     ?? "#cc0000"
  };
  if (elite) rollEliteAura(e);

  enemies.push(e);
  return e;
}

// elite: true = todos elite (área de testes), false = nenhum,
// número 0..1 = probabilidade por mob (bando misto da wave).
export function spawnPinkGroup(x, y, n = 6, elite = false, maxMul) {
  const spawned = [];
  for (let i = 0; i < n; i++) {
    const isElite = typeof elite === "number" ? Math.random() < elite : !!elite;
    spawned.push(spawn("pink", x + Math.random() * 2 - 1, y + Math.random() * 2 - 1, isElite, maxMul));
  }
  // Bando rosa sempre tem líder: prefere um não-elite (coroa ≠ aura).
  const leader = spawned.find(e => !e.elite) || spawned[0];
  if (leader && spawned.length > 1) {
    makeLeader(leader);
    for (const e of spawned) if (e !== leader) e.leaderId = leader.id;
  }
  return spawned;
}

export function makeLeader(e) {
  if (e.leader) return e;
  e.leader = true;
  e.leaderId = null;
  e.flankSide = 0; // líder vai de frente; o grupo flanqueia
  e.hp *= 1.6; e.max *= 1.6; e.maxHp *= 1.6;
  e.dmg *= 1.2;
  e.w = Math.round(e.w * 1.35 * 100) / 100;
  return e;
}

// Promove mob vivo a elite (cultivo comido: 5 próximos viram elite).
// Stats de elite aplicados sobre os atuais preservando a fração de HP;
// aura sorteada como num elite que nasceu elite. Já elite: não duplica.
export function promoteElite(e, rng = Math.random) {
  if (!e || e.elite || e.hp <= 0) return false;
  e.elite = true;
  e.hp *= ELITE.hp; e.max *= ELITE.hp; e.maxHp *= ELITE.hp;
  e.dmg *= ELITE.dmg; e.drop *= ELITE.drop;
  if (e.T) { e.T.hp *= ELITE.hp; e.T.dmg *= ELITE.dmg; e.T.drop *= ELITE.drop; }
  rollEliteAura(e, rng);
  return true;
}

const followersOf = leader => enemies.filter(e => e.leaderId === leader.id && e.hp > 0);

// Morte do líder: buff some (recalculado no update), grupo dispersa por
// LEADER_DISPERSE_T e depois volta a atacar. Chamado antes do onDeath.
export function onLeaderDeath(leader) {
  for (const e of followersOf(leader)) {
    e.leaderId = null;
    e.leaderBuff = false;
    e.dispersedT = LEADER_DISPERSE_T;
    e.scatterAng = Math.atan2(e.y - leader.y, e.x - leader.x)
      + (Math.random() * 2 - 1) * 0.9;
    if (!e.aggroPermanent) { e.aggroId = null; e.aggroT = 0; e.provoked = null; }
    if (!e.flankSide) e.flankSide = Math.random() < 0.5 ? -1 : 1;
  }
}

// attackerId = id do jogador que causou o dano (opcional)
export function hurt(e, amount, attackerId = null) {
  e.hp -= amount;
  if (attackerId) {
    e.provoked = attackerId;
    e.aggroId = attackerId;      // memória de agressor (tempo limitado)
    e.aggroT = AGGRO_MEMORY_T;
    if (e.type === "blue") {
      // Confrontado: vai em quem bateu nele até o fim (Ygor 2026-12-24).
      e.aggroPermanent = true;
      e.aggroT = Infinity;
      if (e.state === "flee") e.state = "attack";
    }
    if (e.pacified) { e.pacified = false; e.pacifiedBy = null; }
  }
}

// ---------- utilitários ----------
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const reach = (e, p) => dist(e, p) - (p.r || 0);
const hpFrac = e => e.hp / (e.maxHp || e.max || 1);
const isPlayerTarget = t => t && (t.k === "mecha" || t.k === "pilot");

const nearest = (e, list) =>
  list.reduce((best, p) => !best || reach(e, p) < reach(e, best) ? p : best, null);

function speedOf(e, speed) {
  return speed * (e.leaderBuff ? LEADER_BUFF_SPEED : 1);
}

function moveTo(e, target, speed, away = false) {
  const dx = target.x - e.x, dy = target.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const dir = away ? -1 : 1;
  const s = speedOf(e, speed);
  e.vx = dx / d * s * dir;
  e.vy = dy / d * s * dir;
}

// Aproximação com flanco: mira num ponto lateral do alvo que converge
// conforme chega perto (longe: desvia ~3 tiles pro lado; perto: direto).
function approach(e, target, speed) {
  const d = dist(e, target);
  if (!e.flankSide || d <= 3) return moveTo(e, target, speed);
  const dx = (target.x - e.x) / (d || 1), dy = (target.y - e.y) / (d || 1);
  const offset = Math.min(3, (d - 3) * 0.5) * e.flankSide;
  moveTo(e, { x: target.x - dy * offset, y: target.y + dx * offset }, speed);
}

function melee(e, p, W) {
  // Mesma camada: mob dentro da caverna bate em quem está dentro,
  // não em quem está sobre o teto (e vice-versa).
  const targetLevel = p.p ? (p.k === "pilot" ? p.p.pilot.tLevel : p.p.tLevel) : null;
  if (targetLevel != null && e.tLevel != null
    && Math.abs(targetLevel - e.tLevel) > 1.1) return;
  if (reach(e, p) <= e.T.range && e.cd <= 0) {
    W.damagePlayer(p, e.dmg * (e.leaderBuff ? LEADER_BUFF_DMG : 1), e);
    e.cd = e.T.cd;
  }
}

function shoot(e, p, W, extra = {}) {
  if (e.cd > 0) return;
  const d = dist(e, p) || 1;

  W.shots.push({
    x: e.x, y: e.y, z0: (e.tLevel ?? 0) + 0.5,
    vx: (p.x - e.x) / d * 7,
    vy: (p.y - e.y) / d * 7,
    dmg: e.dmg * (e.leaderBuff ? LEADER_BUFF_DMG : 1),
    life: 1.5, f: "e", byEnemy: e.id,
    ...extra
  });

  e.cd = e.T.cd;
}

// Escolha de alvo, em ordem: agressor lembrado > jogador colado >
// alvo do líder > jogador dentro do aggro > mais perto (barcaça/furrow/
// jogador). Verde passivo não usa isto (só provocado ou fuga).
export function chooseTarget(e, W) {
  const list = W.players || [];
  if (!list.length) return null;

  if (e.aggroId != null && e.aggroT > 0) {
    const foe = list.find(t => t.p && t.p.id === e.aggroId);
    if (foe && (e.aggroPermanent || dist(e, foe) <= 35)) return foe;
    if (e.aggroPermanent) {
      // Agressor fora de cena (respawn): espera por ele, sem esquecer —
      // cai nas regras normais só enquanto ele não está no campo.
    } else { e.aggroId = null; e.aggroT = 0; }
  }

  const players = list.filter(isPlayerTarget);
  const nearPlayer = players.length ? nearest(e, players) : null;

  // Mob com aura caça quem está com a arma errada pra ele (Ygor): passa
  // na frente de líder/furrow/barcaça; agressor permanente (azul) manda mais.
  const hunt = auraHuntTarget(e, players);
  if (hunt) return hunt;

  // Jogador colado: ninguém ignora (nem seguidor de líder).
  if (nearPlayer && reach(e, nearPlayer) <= Math.max(1.6, e.T.aggro * 0.4)) return nearPlayer;

  // Grupo usa o alvo do líder enquanto estiver perto dele.
  if (e.leaderId != null) {
    const leader = enemies.find(o => o.id === e.leaderId && o.hp > 0);
    if (leader && dist(e, leader) <= LEADER_RADIUS && leader.aiTarget) {
      const shared = list.find(t => t === leader.aiTarget
        || (t.p && leader.aiTarget.p && t.p.id === leader.aiTarget.p.id)
        || (t.ref && leader.aiTarget.ref && t.ref === leader.aiTarget.ref));
      if (shared) return shared;
    }
  }

  if (nearPlayer && reach(e, nearPlayer) <= e.T.aggro) return nearPlayer;
  // Cultivo ativo: sem agressor/jogador no aggro, o alvo é o furrow
  // (mob come o cultivo; jogador longe não desvia o bando).
  const furrows = list.filter(t => t.k === "furrow");
  if (furrows.length) return nearest(e, furrows);
  return nearest(e, list);
}

// Fuga por HP baixo: só atirador (laranja tem kite próprio em ranged()).
// Melee nunca foge por HP (Ygor 2026-12-24), elite/líder também não.
const canFlee = e => !e.elite && !e.leader && e.T.fleeHp > 0
  && !isMeleeType(e.type) && e.type !== "orange";

// ---------- comportamentos ----------
function swarm(e, W) {
  const p = chooseTarget(e, W);
  if (!p) return;
  e.aiTarget = p;

  approach(e, p, e.T.spd);

  for (const o of enemies) {
    if (o !== e && o.type === "pink" && dist(e, o) < 0.6) {
      e.vx += (e.x - o.x) * 3;
      e.vy += (e.y - o.y) * 3;
    }
  }

  melee(e, p, W);
}

function tank(e, W) {
  const p = chooseTarget(e, W);
  if (!p) return;
  e.aiTarget = p;

  if (reach(e, p) > e.T.range * 0.8) approach(e, p, e.T.spd);
  else e.vx = e.vy = 0;

  if (reach(e, p) <= e.T.range) shoot(e, p, W, { aoe: e.T.aoe, slow: true });
}

function hitRun(e, W) {
  // Azul (Ygor 2026-12-24): sem perigo fica batendo, sem recuo
  // hit-and-run; confrontado, o alvo é quem bateu nele (chooseTarget
  // com aggroPermanent) e ele bate até o fim, sem fugir.
  const p = chooseTarget(e, W);
  if (!p) return;
  e.aiTarget = p;
  e.state = "attack";
  approach(e, p, e.T.spd);
  melee(e, p, W);
}

function passive(e, W) {
  if (e.state === "gone") {
    e.vx *= 1.02;
    e.vy *= 1.02;
    return;
  }

  const foe = (e.provoked && e.aggroT > 0 ? W.targetOf(e.provoked) : null)
    || auraHuntTarget(e, W.players || []); // elite verde com aura também caça

  if (foe && !isMeleeType(e.type) && hpFrac(e) < e.T.fleeHp && !e.elite && !e.leader) {
    e.state = "gone";
    moveTo(e, foe, e.T.spd * 1.4, true);
    return;
  }

  if (foe) {
    e.aiTarget = foe;
    approach(e, foe, e.T.spd);
    melee(e, foe, W);
    return;
  }

  // Não provocado: jogador encostado assusta (afasta, sem atacar) —
  // identidade passiva mantida, mas não ignora quem está do lado.
  const nearPlayer = nearest(e, (W.players || []).filter(isPlayerTarget));
  if (nearPlayer && dist(e, nearPlayer) < e.T.aggro) {
    moveTo(e, nearPlayer, e.T.spd * 0.9, true);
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
  const p = chooseTarget(e, W);
  if (!p) return;
  e.aiTarget = p;

  // HP baixo: recua atirando (kite). Antes ele corria pra cima pra bater
  // de perto — comportamento sem sentido pra um atirador.
  if (hpFrac(e) < e.T.fleeHp && !e.elite && !e.leader) {
    moveTo(e, p, e.T.spd * 1.25, true);
    if (reach(e, p) <= e.T.range) shoot(e, p, W);
    return;
  }

  const d = reach(e, p);
  const ideal = e.T.range * 0.8;

  if (d > e.T.range) approach(e, p, e.T.spd);
  else if (d < ideal - 1) moveTo(e, p, e.T.spd, true);
  else if (e.flankSide) {
    // Na faixa ideal, orbita pro lado do flanco em vez de ficar parado.
    const dx = (p.x - e.x) / (dist(e, p) || 1), dy = (p.y - e.y) / (dist(e, p) || 1);
    const s = speedOf(e, e.T.spd * 0.55) * e.flankSide;
    e.vx = -dy * s;
    e.vy = dx * s;
  } else e.vx = e.vy = 0;

  if (d <= e.T.range) shoot(e, p, W);
}


// ===== Pathfinding local + escalada + saída de canto (Ygor, 2026-12-25) =====
// Steering sozinho prendia mob atrás de parede longa/platô/água/canto.
// Agora: sem progresso rumo ao alvo por PATH_TRIGGER_T, A* em grade de
// tiles (raio limitado, orçamento de nós por mob) contorna o obstáculo;
// degrau de até 1 nível é escalável (custo alto, anda devagar); parede
// de verdade (tile sólido) e barcaça nunca são atravessadas; tiro
// inimigo segue bloqueado por cobertura (nada aqui mexe em tiro).
// Sem rota e preso por HOP_TRIGGER_T: pula por cima de decor baixo
// (árvore/pedra) pra um pouso livre — nunca por cima de tile sólido.
export const PATH_TRIGGER_T = 1.1;   // s sem progresso até planejar rota
export const PATH_REPLAN_T = 2.5;    // s entre replanejamentos
export const PATH_MAX_NODES = 2600;  // orçamento do A* por mob (beco longo precisa)
export const PATH_MAX_DIST = 42;     // tiles: além disso, steering aproxima
export const CLIMB_MAX_STEP = 1.01;  // níveis escaláveis de uma vez
export const HOP_TRIGGER_T = 2.6;    // s preso sem rota até pular o decor
export const HOP_CD_T = 4;           // s entre pulos
const PATH_DIRS = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];

const groundOf = (W, x, y, fromH = null) => W.groundAt ? W.groundAt(x, y, fromH) : 0;
// Livre pra pisar vindo de fromH? Com escalada, altura não bloqueia
// (sólido/decor/barcaça continuam bloqueando via blockedClimb).
function tileFree(e, W, gx, gy, fromH, climb) {
  const cx = gx + 0.5, cy = gy + 0.5;
  if (climb && W.blockedClimb) return !W.blockedClimb(cx, cy, e.w);
  if (W.blockedFrom) return !W.blockedFrom(cx, cy, e.w, fromH);
  return !W.blockedAt?.(cx, cy, e.w, e);
}

export function findPath(e, W, target) {
  if (!target || !W.blockedAt) return null;
  const sx = Math.floor(e.x), sy = Math.floor(e.y);
  const goalDist = Math.max(1.1, (target.r || 0) + e.w / 2 + 0.25);
  const key = (x, y, h) => x + "," + y + "," + Math.round((h || 0) * 2);
  const open = [{ x: sx, y: sy, h: e.tLevel ?? groundOf(W, e.x, e.y), g: 0, f: Math.hypot(target.x - e.x, target.y - e.y), from: null, climb: false }];
  const best = new Map([[key(sx, sy, open[0].h), open[0]]]);
  let nodes = 0, found = null, bestNode = open[0], bestH = open[0].f;
  while (open.length && nodes < PATH_MAX_NODES) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open.splice(bi, 1)[0];
    nodes++;
    const curHdist = Math.hypot(cur.x + 0.5 - target.x, cur.y + 0.5 - target.y);
    if (curHdist < bestH) { bestH = curHdist; bestNode = cur; }
    if (curHdist <= goalDist) { found = cur; break; }
    const curH = cur.h ?? groundOf(W, cur.x + 0.5, cur.y + 0.5);
    for (const [dx, dy] of PATH_DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (Math.hypot(nx - sx, ny - sy) > PATH_MAX_DIST) continue;
      const nH = groundOf(W, nx + 0.5, ny + 0.5, curH);
      const step = Math.abs(nH - curH);
      const climb = step > 0.6;
      if (step > CLIMB_MAX_STEP) continue;              // paredão: não escala
      if (!tileFree(e, W, nx, ny, curH, climb)) continue;
      if (dx && dy && (!tileFree(e, W, cur.x + dx, cur.y, curH, climb)
                    || !tileFree(e, W, cur.x, cur.y + dy, curH, climb))) continue; // sem cortar canto
      // Beco sem saída custa caro (Ygor 2026-12-26: mob entrava em
      // lugar sem saída e ficava perdido): tile com <=1 vizinho livre
      // (que não é o alvo) é penalizado; tile recém-visitado também,
      // pra não ficar indo e voltando no mesmo beco.
      let freeNb = 0;
      for (const [ox, oy] of PATH_DIRS)
        if (tileFree(e, W, nx + ox, ny + oy, nH, false)) freeNb++;
      const nearGoal = Math.hypot(nx + 0.5 - target.x, ny + 0.5 - target.y) <= goalDist + 1;
      const deadEnd = freeNb <= 2 && !nearGoal ? 2.5 : 0;
      const recent = e.recentTiles?.get(nx + "," + ny) ? 0.9 : 0;
      const cost = Math.hypot(dx, dy) + (climb ? 3 : 0) + deadEnd + recent
        + (W.difficultAt?.(nx + 0.5, ny + 0.5) ? 0.6 : 0); // água: atravessa, prefere seco
      const g = cur.g + cost;
      const old = best.get(key(nx, ny, nH));
      if (old && old.g <= g) continue;
      const node = { x: nx, y: ny, h: nH, g, climb,
        f: g + Math.hypot(nx + 0.5 - target.x, ny + 0.5 - target.y), from: cur };
      best.set(key(nx, ny, nH), node);
      open.push(node);
    }
  }
  // Sem rota completa (orçamento/distância): rota parcial até o ponto
  // mais perto do alvo já é progresso — melhor que ficar preso.
  if (!found && bestNode && bestH < Math.hypot(target.x - e.x, target.y - e.y) - 2)
    found = bestNode;
  if (!found) return null;
  const path = [];
  for (let n = found; n && (n.x !== sx || n.y !== sy); n = n.from)
    path.unshift({ x: n.x + 0.5, y: n.y + 0.5, climb: n.climb });
  return path.length ? path : null;
}

// Saída de beco/canto/caverna: BFS até o tile "aberto" mais perto
// (>=5 vizinhos livres), sem atravessar parede nem escalar paredão.
export function findEscapePath(e, W) {
  if (!W.blockedAt) return null;
  const sx = Math.floor(e.x), sy = Math.floor(e.y);
  const h0 = e.tLevel ?? groundOf(W, e.x, e.y);
  const openTile = (x, y, h) => {
    let free = 0;
    for (const [ox, oy] of PATH_DIRS)
      if (tileFree(e, W, x + ox, y + oy, h, false)) free++;
    return free >= 5;
  };
  if (openTile(sx, sy, h0)) return null; // já está em lugar aberto
  const seen = new Map([[sx + "," + sy, null]]);
  const queue = [{ x: sx, y: sy, h: h0, from: null }];
  let found = null;
  while (queue.length && seen.size < 900) {
    const cur = queue.shift();
    if ((cur.x !== sx || cur.y !== sy) && openTile(cur.x, cur.y, cur.h)) { found = cur; break; }
    for (const [dx, dy] of PATH_DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy, k = nx + "," + ny;
      if (seen.has(k) || Math.hypot(nx - sx, ny - sy) > 16) continue;
      const nH = groundOf(W, nx + 0.5, ny + 0.5, cur.h);
      if (Math.abs(nH - cur.h) > CLIMB_MAX_STEP) continue;
      if (!tileFree(e, W, nx, ny, cur.h, Math.abs(nH - cur.h) > 0.6)) continue;
      const node = { x: nx, y: ny, h: nH, from: cur, climb: Math.abs(nH - cur.h) > 0.6 };
      seen.set(k, node); queue.push(node);
    }
  }
  if (!found) return null;
  const path = [];
  for (let n = found; n && (n.x !== sx || n.y !== sy); n = n.from)
    path.unshift({ x: n.x + 0.5, y: n.y + 0.5, climb: n.climb });
  return path.length ? path : null;
}

// Segue a rota planejada; devolve true se assumiu o movimento.
function followPath(e, W, dt) {
  if (!e.path?.length) return false;
  e.pathT = (e.pathT || 0) - dt;
  const target = e.aiTarget;
  if (!e.escapePath && (e.pathT <= 0 || !target
      || Math.hypot(target.x - e.pathGoalX, target.y - e.pathGoalY) > 4)) {
    e.path = target ? findPath(e, W, target) : null;
    e.pathT = PATH_REPLAN_T;
    if (target) { e.pathGoalX = target.x; e.pathGoalY = target.y; }
    if (!e.path) return false;
  }
  while (e.path.length && Math.hypot(e.path[0].x - e.x, e.path[0].y - e.y) < 0.42)
    e.path.shift();
  const wp = e.path[0];
  if (!wp) { e.path = null; e.escapePath = false; e.progressD = null; e.noProgressT = 0; return false; }
  const speed = Math.hypot(e.vx, e.vy) || speedOf(e, e.T.spd);
  e.climbing = !!wp.climb || Math.abs(groundOf(W, wp.x, wp.y, e.tLevel) - (e.tLevel ?? groundOf(W, e.x, e.y))) > 0.6;
  moveTo(e, wp, (e.climbing ? speed * 0.55 : speed) / (e.leaderBuff ? LEADER_BUFF_SPEED : 1));
  return true;
}

// Pulo de saída: pouso livre do outro lado de decor baixo, sem tile
// sólido no caminho e sem subir mais de 1 nível.
function tryHop(e, W) {
  if ((e.hopCd || 0) > 0 || !W.solidAt) return false;
  const target = e.aiTarget;
  let best = null, bestScore = -Infinity;
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    for (const r of [1.6, 2.2]) {
      const x = e.x + Math.cos(a) * r, y = e.y + Math.sin(a) * r;
      if (W.solidAt(x, y) || W.solidAt((e.x + x) / 2, (e.y + y) / 2)) continue;
      if (Math.abs(groundOf(W, x, y, e.tLevel) - (e.tLevel ?? groundOf(W, e.x, e.y))) > CLIMB_MAX_STEP) continue;
      if (!tileFree(e, W, Math.floor(x), Math.floor(y), e.tLevel ?? groundOf(W, e.x, e.y), true)) continue;
      const score = target ? -Math.hypot(x - target.x, y - target.y) : r;
      if (score > bestScore) { bestScore = score; best = { x, y }; }
    }
  }
  if (!best) return false;
  e.hopFromX = e.x; e.hopFromY = e.y; e.hopToX = best.x; e.hopToY = best.y;
  e.hopT = 0.0001; e.hopCd = HOP_CD_T; e.path = null; e.noProgressT = 0;
  return true;
}

// Steering de desvio: sonda direções giradas em torno da desejada e fica
// com a melhor livre. Água é penalidade leve (prefere seco, atravessa se
// precisar). Durante detourT (travou), prefere o lado do desvio.
const STEER_ANGLES = [0, 0.6, -0.6, 1.2, -1.2, 1.57, -1.57, 1.9, -1.9];
function steer(e, W) {
  const speed = Math.hypot(e.vx, e.vy);
  if (speed < 0.05 || !W.blockedAt) return;
  const baseAng = Math.atan2(e.vy, e.vx);
  const look = Math.min(1.4, 0.55 + speed * 0.18);
  const inWater = W.difficultAt ? W.difficultAt(e.x, e.y) : false;
  // Sonda em duas distâncias: uma só pula por cima de parede fina
  // (tile sólido/decor pequeno) e o mob trava no canto.
  const probeBlocked = ang => [0.45, 1].some(f =>
    W.blockedAt(e.x + Math.cos(ang) * look * f, e.y + Math.sin(ang) * look * f, e.w, e));
  // Frente bloqueada: segue a parede pro lado do desvio até achar vão;
  // se o lado escolhido não resolve em ~3s, troca de lado.
  const aheadBlocked = probeBlocked(baseAng);
  if (aheadBlocked) {
    e.detourT = Math.max(e.detourT, 0.6);
    e.detourAge = (e.detourAge || 0) + (W.dt || 0);
    if (e.detourAge > 3) { e.detourAge = 0; e.detourSide = -e.detourSide; }
  } else if (e.detourT <= 0) e.detourAge = 0;
  let best = null, bestScore = -Infinity;
  for (const off of STEER_ANGLES) {
    const ang = baseAng + off;
    const px = e.x + Math.cos(ang) * look, py = e.y + Math.sin(ang) * look;
    let score = Math.cos(off);
    if (probeBlocked(ang)) score -= 10;
    else if (!inWater && W.difficultAt && W.difficultAt(px, py)) score -= 0.35;
    if (e.detourT > 0 && off !== 0)
      score += (Math.abs(off) >= 1.2 ? 1.2 : 0.8) * Math.sign(off) * e.detourSide;
    if (score > bestScore) { bestScore = score; best = ang; }
  }
  if (best != null && best !== baseAng) {
    e.vx = Math.cos(best) * speed;
    e.vy = Math.sin(best) * speed;
  }
}

// Separação: mob fora do corpo do jogador (mecha/piloto; barcaça e
// furrow ficam de fora — mob precisa encostar pra bater neles) e
// separação leve entre mobs. Empurra via W.move (respeita bloqueio);
// se a parede impedir, fica o mais longe que der naquele eixo.
export const playerSeparationDist = (e, t) =>
  (t.r || 0) + e.w / 2 + PLAYER_SEPARATION_GAP;
function separate(e, W) {
  for (const t of (W.players || []).filter(isPlayerTarget)) {
    const min = playerSeparationDist(e, t);
    let dx = e.x - t.x, dy = e.y - t.y;
    let d = Math.hypot(dx, dy);
    if (d >= min) continue;
    if (d < 1e-6) { // exatamente sobreposto: sai numa direção estável
      const a = (e.id * 2.399963) % (Math.PI * 2);
      dx = Math.cos(a); dy = Math.sin(a); d = 1;
    }
    W.move(e, dx / d * (min - Math.hypot(e.x - t.x, e.y - t.y)),
              dy / d * (min - Math.hypot(e.x - t.x, e.y - t.y)));
  }
  for (const o of enemies) {
    if (o === e || o.hp <= 0) continue;
    const min = (e.w + o.w) / 2 * 0.8; // leve: pode agrupar, não empilhar
    const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy);
    if (d >= min || d < 1e-6) continue;
    W.move(e, dx / d * (min - d) / 2, dy / d * (min - d) / 2);
  }
}

// ---------- atualização (só no host) ----------
export function update(dt, W) {
  W.dt = dt;

  // Buff/coordenação do líder: seguidor perto de líder vivo.
  for (const e of enemies) {
    e.leaderBuff = false;
    if (e.leaderId != null && e.hp > 0) {
      const leader = enemies.find(o => o.id === e.leaderId);
      // Líder morto mas ainda na lista: não desliga aqui — a dispersão
      // acontece no tratamento da morte (onLeaderDeath), logo abaixo.
      if (!leader) e.leaderId = null;
      else if (leader.hp > 0 && dist(e, leader) <= LEADER_RADIUS) e.leaderBuff = true;
    }
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];

    if (e.hp <= 0) {
      if (e.leader) onLeaderDeath(e);
      W.onDeath(e);
      enemies.splice(i, 1);
      continue;
    }

    if (W.frozen || e.capturedBy) continue;

    e.cd -= dt;
    if (e.aggroT > 0 && (e.aggroT -= dt) <= 0) {
      if (e.provoked === e.aggroId) e.provoked = null;
      e.aggroId = null;
    }
    e.fleeCd = Math.max(0, e.fleeCd - dt);
    e.detourT = Math.max(0, e.detourT - dt);
    if (e.slowTimer > 0) e.slowTimer -= dt;

    // Aura do elite: só a fração sorteada tem. Fixa nunca muda de cor;
    // a que muda faz o ciclo cor -> sem aura -> cor diferente. Elite
    // criado depois do spawn (anomalia) sorteia aqui na 1ª passagem.
    if (e.elite) {
      if (!e.auraRolled) rollEliteAura(e);
      else if (e.auraHas && e.auraChanging) {
        if (e.aura && (e.auraT -= dt) <= 0) {
          e.aura = null;
          e.auraOffT = AURA_OFF_T;
        } else if (!e.aura && e.auraOffT > 0 && (e.auraOffT -= dt) <= 0) {
          assignAura(e);
        }
      } else if (e.auraHas && !e.aura) assignAura(e, e.lastAuraId);
    } else if (e.aura) e.aura = null;

    // Empurrão (ex.: arremesso do Roamer)
    if (e.kx || e.ky) {
      W.move(e, e.kx * dt, e.ky * dt);
      e.kx *= Math.max(0, 1 - dt * 3);
      e.ky *= Math.max(0, 1 - dt * 3);
      if (Math.hypot(e.kx, e.ky) < 0.3) e.kx = e.ky = 0;
      separate(e, W);
      e.lastX = e.x; e.lastY = e.y;
      continue;
    }

    if (e.pacified) {
      // Pacífico: vagueia devagar, afasta de quem encosta, não ataca.
      const nearPlayer = nearest(e, (W.players || []).filter(isPlayerTarget));
      if (nearPlayer && dist(e, nearPlayer) < 2.5) moveTo(e, nearPlayer, e.T.spd * 0.8, true);
      else if ((e.t -= dt) <= 0) {
        const a = Math.random() * Math.PI * 2;
        e.vx = Math.cos(a) * 0.5;
        e.vy = Math.sin(a) * 0.5;
        e.t = 2 + Math.random() * 2;
      }
    } else if (e.dispersedT > 0) {
      // Líder morreu: dispersa sem atacar, depois volta ao normal.
      e.dispersedT -= dt;
      const s = e.T.spd * 1.15;
      e.vx = Math.cos(e.scatterAng) * s;
      e.vy = Math.sin(e.scatterAng) * s;
    } else if (e.fleeT > 0 || (canFlee(e) && hpFrac(e) < e.T.fleeHp && e.fleeCd <= 0
        && nearest(e, (W.players || []).filter(isPlayerTarget))
        && dist(e, nearest(e, (W.players || []).filter(isPlayerTarget))) < 10)) {
      // Fuga temporária (rosa/azul): afasta da ameaça e depois volta.
      if (e.fleeT <= 0) { e.fleeT = FLEE_T; e.fleeCd = FLEE_CD; }
      e.fleeT -= dt;
      const threat = (e.aggroId != null && W.targetOf(e.aggroId))
        || nearest(e, (W.players || []).filter(isPlayerTarget));
      if (threat) moveTo(e, threat, e.T.spd * 1.25, true);
      if (e.fleeT <= 0) e.state = "attack";
    } else {
      e.T.ai(e, W);
    }

    if (e.slowTimer > 0) { e.vx *= SLOW_FACTOR; e.vy *= SLOW_FACTOR; }
    e.hopCd = Math.max(0, (e.hopCd || 0) - dt);

    // Pulando por cima do decor: interpola até o pouso (já validado
    // livre e sem tile sólido no caminho); host decide, cliente vê a
    // posição no pack, com hop pra desenhar o arco.
    if (e.hopT > 0) {
      e.hopT = Math.min(1, e.hopT + dt / 0.38);
      const k = e.hopT;
      e.x = e.hopFromX + (e.hopToX - e.hopFromX) * k;
      e.y = e.hopFromY + (e.hopToY - e.hopFromY) * k;
      e.vx = e.vy = 0;
      if (e.hopT >= 1) e.hopT = 0;
      separate(e, W);
      e.lastX = e.x; e.lastY = e.y;
      if (Math.abs(e.hopToX - e.hopFromX) > 0.05) e.face = e.hopToX > e.hopFromX ? -1 : 1;
      continue;
    }

    // Sem progresso rumo ao alvo (parede longa, platô, canto): planeja
    // rota A* e segue; sem rota e preso, pula o decor.
    const tgt = e.aiTarget;
    const wantMove = Math.hypot(e.vx, e.vy) > 0.2 && tgt && !e.pacified && e.dispersedT <= 0;
    if (wantMove) {
      const dNow = dist(e, tgt);
      if (e.progressD == null || dNow < e.progressD - 0.25) {
        e.progressD = dNow; e.noProgressT = 0;
      } else e.noProgressT = (e.noProgressT || 0) + dt;
      // Memória curta de tiles visitados: penaliza voltar pro beco.
      e.recentT = (e.recentT || 0) - dt;
      if (e.recentT <= 0) {
        e.recentT = 0.5;
        e.recentTiles = e.recentTiles || new Map();
        e.recentTiles.set(Math.floor(e.x) + "," + Math.floor(e.y), 1);
        if (e.recentTiles.size > 40)
          e.recentTiles.delete(e.recentTiles.keys().next().value);
      }
      if (!e.path && e.noProgressT > PATH_TRIGGER_T && dNow > (tgt.r || 0) + 1) {
        e.path = findPath(e, W, tgt);
        e.escapePath = false;
        e.pathT = PATH_REPLAN_T; e.pathGoalX = tgt.x; e.pathGoalY = tgt.y;
        if (!e.path && e.noProgressT > HOP_TRIGGER_T && !tryHop(e, W)) {
          // Sem rota e sem pulo: sai do beco/canto/caverna até lugar
          // aberto e tenta de novo de lá (não fica perdido).
          e.path = findEscapePath(e, W);
          e.escapePath = !!e.path;
          if (e.path) { e.pathT = PATH_REPLAN_T * 4; e.noProgressT = 0; }
        }
      }
    } else { e.noProgressT = 0; e.progressD = null; if (!tgt) e.path = null; }

    const onPath = wantMove && followPath(e, W, dt);
    if (!onPath) { e.climbing = false; steer(e, W); }

    const expected = Math.hypot(e.vx, e.vy) * dt;
    if (e.climbing && W.moveClimb) W.moveClimb(e, e.vx * dt, e.vy * dt);
    else W.move(e, e.vx * dt, e.vy * dt);
    separate(e, W);
    const moved = Math.hypot(e.x - e.lastX, e.y - e.lastY);
    e.lastX = e.x; e.lastY = e.y;
    // Travou querendo andar: desvio lateral temporário pro outro lado.
    if (expected > 0.02 && moved < expected * 0.3 && e.state !== "gone") {
      e.stuckT += dt;
      if (e.stuckT > 0.7) {
        e.stuckT = 0;
        e.detourT = 1.1;
        e.detourSide = -e.detourSide;
      }
    } else e.stuckT = Math.max(0, e.stuckT - dt * 2);

    // Renderer flipa quando enemy.face > 0 (sprite aponta pra direita).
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

// Líder de spawn solo (só pulso de wave, sem posição fixa; verde não
// lidera) + adoção de grupo / entrada em grupo existente.
function maybeLeader(e, type) {
  if (type !== "green" && Math.random() < LEADER_CHANCE) {
    makeLeader(e);
    let adopted = 0;
    for (const o of enemies) {
      if (adopted >= LEADER_MAX_FOLLOWERS) break;
      if (o !== e && !o.leader && o.leaderId == null && !o.pacified
        && o.hp > 0 && dist(e, o) <= 16) {
        o.leaderId = e.id;
        adopted++;
      }
    }
    return;
  }
  const leader = enemies.find(o => o !== e && o.leader && o.hp > 0
    && dist(e, o) <= LEADER_RADIUS && followersOf(o).length < LEADER_MAX_FOLLOWERS);
  if (leader) e.leaderId = leader.id;
}

/**
 * Spawna um inimigo ou bando decentralizado, lidando com tentativas de mapa e posicionamento.
 */
export function spawnWaveEnemy({ wave, at = null, anchor = null, map = null, isBlocked = null, fixPos = null, forcedType = null, sectorAngle = null, minDistance = 0, forcedElite = null }) {
  const type = forcedType || pickTypeForWave(wave);
  if (!TYPES[type]) return null;

  // forcedElite (área de testes): true/false manda em todos; null =
  // sorteio normal. Rosa: probabilidade por mob (bando misto).
  const eliteP = Math.min(0.4, 0.03 + wave * 0.02);
  const elite = forcedElite ?? (Math.random() < eliteP);
  const pinkElite = forcedElite ?? eliteP;
  const maxMul = Math.min(MAX_MULTIPLIER, 1 + Math.floor(wave / 2));

  const place = (x, y) => {
    if (type === "pink") {
      const n = 2 + Math.min(3, wave >> 1);
      const spawned = spawnPinkGroup(x, y, n, pinkElite, maxMul);
      if (fixPos) spawned.forEach(e => fixPos(e, e.w));
    } else {
      const e = spawn(type, x, y, elite, maxMul);
      if (fixPos) fixPos(e, e.w);
      if (!at) maybeLeader(e, type);
    }
  };

  // Se já tiver posição fixa definida (ex: clique do mouse em modo dev)
  if (at) {
    place(at.x, at.y);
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

    place(x, y);
    return;
  }
}

// test-mode.js — Área de testes (testes.html).
//
// Só entra em cena quando a página define window.__TEST_MODE__ = true
// antes de carregar js/game.js (só testes.html faz isso; index.html não).
// O game.js, nesse modo, usa um cofre sandbox em chave separada
// (TEST_SAVE_KEY) e desliga o multiplayer: aqui é solo/local.
//
// As ações reaproveitam os caminhos reais do jogo via deps injetadas
// pelo game.js: devAction (spawn/cura/pular onda/upgrades), onNewMap
// (regenerar bioma), createGameState (mecha/nível com skills/configs),
// startWave (wave específica) e a flag dev god (invencível).

export const MOB_LABELS = {
  pink: "🐟 Rosa (bando)", red: "🐟 Vermelho (tanque)", blue: "🐟 Azul (rápido)",
  green: "🐟 Verde (passivo)", orange: "🐟 Laranja (atirador)"
};

// Valores do botão "Encher recursos" (mínimos garantidos, não soma).
export const TEST_FILL = { mat: 100000, each: 99, weaponCopies: 4 };

const clampLevel = level => Math.max(0, Math.min(10, Math.floor(Number(level) || 0)));

import { grantCrystal } from "./crystals.js";
import { grantGland } from "./glands.js";

export function createTestActions(deps) {
  const log = deps.log || (() => {});
  const needGame = () => {
    if (deps.getGame()) return true;
    log("🧪 Inicie o solo primeiro (botão no topo do painel ou no lobby).", "#fbbf24");
    return false;
  };

  return {
    // Bioma: em partida regenera o mapa na hora (onNewMap real, volta
    // pro spawn da barcaça em modo mecha); no lobby fica pendente e o
    // próximo solo já nasce nele.
    setBiome(biomeId) {
      if (!deps.biomeIds.includes(biomeId)) return false;
      const G = deps.getGame();
      if (G) {
        G.enemies.length = 0;
        G.enemyMechs.length = 0;
        G.shots.length = 0;
        G.carcasses.length = 0;
        G.pickups.length = 0;
        deps.regenerateMap(biomeId);
        log(`🧪 Bioma trocado ao vivo: ${biomeId}`, "#7dd3fc");
      } else {
        deps.setPendingBiome(biomeId);
        log(`🧪 Próximo solo nasce em: ${biomeId}`, "#7dd3fc");
      }
      return true;
    },

    // Mecha + nível 0–10: grava no cofre sandbox (posse + progressão,
    // então lobby/cofre/fabricação enxergam) e, em partida, reconstrói
    // o jogador pelo createGameState real — HP/energia/loadouts e
    // travas de skill/config saem das regras normais do nível.
    // Posição, inventário da expedição e modo (piloto/mecha) ficam.
    applyMechLevel(mechType, level) {
      if (!deps.mechIds.includes(mechType)) return false;
      const lvl = clampLevel(level);
      const vault = deps.vault;
      if (!vault.ownedMechs.includes(mechType)) vault.ownedMechs.push(mechType);
      vault.mechProgress[mechType] = { level: lvl, xp: 0 };
      deps.saveVault();
      deps.setSelectedMech(mechType);
      deps.refreshLobby();
      const player = deps.getPlayer();
      if (deps.getGame() && player) {
        const fresh = deps.rebuildPlayer(mechType, lvl);
        if (fresh) {
          for (const key of ["mechType", "level", "xp", "hp", "maxHp", "energy",
            "maxEnergy", "loadouts", "weaponConfigIndex", "skillRepeat",
            "prevSkill", "grown", "grownTimer", "furyHive", "upgrades"])
            player[key] = fresh[key];
          player.wreck = 0;
          player.respawn = 0;
          player.cd = 0;
        }
      }
      log(`🧪 ${mechType} nível ${lvl} aplicado`, "#7dd3fc");
      return true;
    },

    // Mob específico perto do jogador, pelo devAction fish_* existente
    // (rosa nasce em bando, como no dev). Elite forçado ou normal.
    spawnMob(type, elite = false) {
      if (!deps.mobTypes.includes(type) || !needGame()) return false;
      const player = deps.getPlayer();
      const actor = player.mode === "mecha" ? player : player.pilot;
      deps.devAction({ a: `fish_${type}`, x: actor.x + 7, y: actor.y,
        elite: !!elite, id: deps.myId });
      log(`🧪 Mob ${type}${elite ? " elite" : ""} spawnado`, "#7dd3fc");
      return true;
    },

    // Limpa mobs e mechas inimigos vivos (sem loot). Não mexe no
    // restante da wave: os próximos pulsos continuam vindo.
    clearMobs() {
      if (!needGame()) return false;
      const G = deps.getGame();
      const n = G.enemies.length + G.enemyMechs.length;
      G.enemies.length = 0;
      G.enemyMechs.length = 0;
      log(`🧪 ${n} mob(s) limpos`, "#7dd3fc");
      return true;
    },

    // Pular a wave atual: em combate usa o dev skip existente (limpa
    // mobs e spawns restantes; o jogo fecha a wave e segue o fluxo
    // normal prep/votação). Em prep/votação, adianta o relógio.
    skipWave() {
      if (!needGame()) return false;
      const G = deps.getGame();
      if (G.phase === "combat") deps.devAction({ a: "skip", id: deps.myId });
      else G.timer = Math.min(G.timer, 0.01);
      log("🧪 Wave pulada", "#7dd3fc");
      return true;
    },

    // Iniciar uma wave específica pelo startWave real (pulsos etc.).
    startWaveAt(number) {
      if (!needGame()) return false;
      const n = Math.max(1, Math.min(999, Math.floor(Number(number) || 1)));
      const G = deps.getGame();
      G.enemies.length = 0;
      G.enemyMechs.length = 0;
      G.toSpawn = 0;
      deps.startWave(n);
      log(`🧪 Wave ${n} iniciada`, "#7dd3fc");
      return true;
    },

    // Enche cofre sandbox + inventário da expedição (se em partida):
    // Mat, cristais, glândulas, frutos, fragmentos, partes, armas e
    // mechas liberados. Só grava via saveVault, que no modo teste
    // aponta pra chave sandbox.
    fillResources() {
      const { mat, each, weaponCopies } = TEST_FILL;
      const vault = deps.vault;
      vault.mat = Math.max(vault.mat || 0, mat);
      for (const size of ["S", "M", "L", "X"])
        vault.diagFragments[size] = Math.max(vault.diagFragments[size] || 0, each);
      vault.wildDiag = Math.max(vault.wildDiag || 0, each);
      for (const q of deps.fill.crystalQ)
        while ((vault.crystals[q] || 0) < each) grantCrystal(vault, q).revealed = true;
      for (const q of deps.fill.glandQ)
        while ((vault.glands?.[q] || 0) < each) grantGland(vault, q);
      for (const q of deps.fill.fruitQ) vault.fruits[q] = Math.max(vault.fruits[q] || 0, each);
      for (const part of deps.fill.mobParts)
        for (const color of deps.fill.mobColors) {
          const key = `${part}:${color}`;
          vault.mobParts[key] = Math.max(vault.mobParts[key] || 0, each);
        }
      vault.unlockedWeapons = [...deps.fill.weaponIds];
      for (const id of deps.fill.weaponIds)
        vault.arsenal[id] = Math.max(vault.arsenal[id] || 0, weaponCopies);
      vault.ownedMechs = [...deps.mechIds];
      deps.saveVault();
      deps.refreshLobby();
      const player = deps.getPlayer();
      if (deps.getGame() && player) {
        const inv = player.inventory;
        inv.mat = Math.max(inv.mat || 0, mat);
        for (const size of ["S", "M", "L", "X"])
          inv.diagFragments[size] = Math.max(inv.diagFragments[size] || 0, each);
        inv.wildDiag = Math.max(inv.wildDiag || 0, each);
        for (const kind of ["rude", "normal", "special"])
          inv.planetary[kind] = Math.max(inv.planetary[kind] || 0, each);
        for (const part of deps.fill.mobParts)
          for (const color of deps.fill.mobColors) {
            const key = `${part}:${color}`;
            inv.mobParts[key] = Math.max(inv.mobParts[key] || 0, each);
          }
        inv.unlockedWeapons = [...deps.fill.weaponIds];
      }
      log("🧪 Recursos enchidos (cofre de testes)", "#7dd3fc");
      return true;
    },

    // Invencível = flag dev god existente (protege mecha e piloto;
    // a barcaça continua tomando dano, como no dev normal).
    setGod(on) {
      deps.setGod(!!on);
      log(`🧪 Invencível ${on ? "LIGADO" : "desligado"}`, "#7dd3fc");
      return !!on;
    },

    heal() {
      if (!needGame()) return false;
      deps.devAction({ a: "healme", id: deps.myId });
      deps.devAction({ a: "heal", id: deps.myId });
      log("🧪 Mecha, piloto e barcaça curados", "#7dd3fc");
      return true;
    },

    fullEnergy() {
      if (!needGame()) return false;
      const player = deps.getPlayer();
      player.energy = player.maxEnergy || player.energy;
      player.prevSkill = {}; // zera cooldowns das skills junto
      log("🧪 Energia cheia + cooldowns zerados", "#7dd3fc");
      return true;
    },

    maxUpgrades() {
      if (!needGame()) return false;
      deps.devAction({ a: "unlock_upg", id: deps.myId });
      return true;
    }
  };
}

// ===================== PAINEL (celular primeiro) =====================
// Botão recolhível no canto; aberto vira uma folha rolável com botões
// grandes (≥48px). env: { version, biomes, mechs, mobTypes, actions,
// getStatus, startSolo, backToLobby }.
export function buildTestPanel(env, doc = globalThis.document) {
  const style = doc.createElement("style");
  style.textContent = `
    #testp { position: fixed; top: 64px; left: 8px; z-index: 9998;
      font-family: system-ui, sans-serif; }
    #testp-btn { min-height: 48px; padding: 10px 16px; border-radius: 14px;
      background: linear-gradient(135deg, #0e7490, #164e63); color: #fff;
      border: 1px solid rgba(255,255,255,.3); font-weight: 800; font-size: 15px;
      box-shadow: 0 4px 14px rgba(0,0,0,.45); cursor: pointer; }
    #testp-sheet { display: none; margin-top: 8px; width: min(94vw, 420px);
      max-height: calc(100dvh - 140px); overflow-y: auto; border-radius: 16px;
      background: rgba(8,15,26,.97); border: 1px solid rgba(255,255,255,.16);
      box-shadow: 0 12px 40px rgba(0,0,0,.55); padding: 12px; color: #e2e8f0; }
    #testp-sheet.open { display: block; }
    #testp h3 { margin: 14px 0 6px; font-size: 13px; text-transform: uppercase;
      letter-spacing: .6px; color: #7dd3fc; }
    #testp h3:first-of-type { margin-top: 4px; }
    #testp .tp-note { font-size: 13px; color: #94a3b8; margin: 4px 0; }
    #testp .tp-status { font-size: 14px; font-weight: 700; margin: 2px 0 6px; }
    #testp .tp-row { display: flex; gap: 8px; margin: 6px 0; }
    #testp select, #testp input { flex: 1; min-width: 0; min-height: 48px;
      font-size: 16px; border-radius: 10px; padding: 8px; }
    #testp button.tp-act { flex: 1; min-height: 48px; border-radius: 10px;
      background: #0369a1; color: #fff; border: none; font-size: 15px;
      font-weight: 700; cursor: pointer; padding: 8px; }
    #testp button.tp-act:active { filter: brightness(.85); }
    #testp button.tp-danger { background: #b91c1c; }
    #testp button.tp-on { background: #15803d; }
  `;
  doc.head.appendChild(style);

  const root = doc.createElement("div");
  root.id = "testp";
  const toggle = doc.createElement("button");
  toggle.id = "testp-btn";
  toggle.type = "button";
  toggle.textContent = "🧪 TESTES ▼";
  const sheet = doc.createElement("div");
  sheet.id = "testp-sheet";
  root.append(toggle, sheet);

  const el = (tag, text, cls) => {
    const node = doc.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const select = options => {
    const sel = doc.createElement("select");
    for (const [value, label] of options) {
      const opt = doc.createElement("option");
      opt.value = value;
      opt.textContent = label;
      sel.appendChild(opt);
    }
    return sel;
  };
  const row = (...nodes) => {
    const div = el("div", null, "tp-row");
    div.append(...nodes);
    sheet.appendChild(div);
    return div;
  };
  const actBtn = (label, fn, cls = "") => {
    const btn = el("button", label, `tp-act ${cls}`.trim());
    btn.type = "button";
    btn.onclick = () => { fn(); refresh(); };
    return btn;
  };

  sheet.appendChild(el("div", `🧪 Área de testes • Mecha Barge v${env.version}`, "tp-status"));
  const status = el("div", "", "tp-status");
  sheet.appendChild(status);
  sheet.appendChild(el("p",
    "Cofre de testes separado: seu cofre real não é mexido. "
    + "Multiplayer desligado nesta página (solo/local).", "tp-note"));

  sheet.appendChild(el("h3", "Partida"));
  row(actBtn("▶️ Iniciar solo", () => env.startSolo()),
      actBtn("🏠 Voltar ao lobby", () => env.backToLobby()));

  sheet.appendChild(el("h3", "Bioma"));
  const biomeSel = select(env.biomes.map(b => [b.id, b.name]));
  row(biomeSel, actBtn("Trocar", () => env.actions.setBiome(biomeSel.value)));
  sheet.appendChild(el("p",
    "Em partida regenera o mapa na hora (você volta pro spawn da barcaça). "
    + "No lobby, o próximo solo já nasce no bioma escolhido.", "tp-note"));

  sheet.appendChild(el("h3", "Mecha e nível"));
  const mechSel = select(env.mechs.map(m => [m.id, m.name]));
  const levelSel = select(Array.from({ length: 11 }, (_, i) => [String(i), `Nível ${i}`]));
  row(mechSel, levelSel);
  row(actBtn("Aplicar mecha + nível",
    () => env.actions.applyMechLevel(mechSel.value, Number(levelSel.value))));
  sheet.appendChild(el("p",
    "Skills: 1 no nível 1, 2 no 4, 3 no 7. Configs: A no 2, B no 5, "
    + "Y no 8, X no 10 (regras normais do jogo).", "tp-note"));

  sheet.appendChild(el("h3", "Mobs"));
  const mobSel = select(env.mobTypes.map(t => [t, MOB_LABELS[t] || t]));
  let elite = false;
  const eliteBtn = actBtn("Elite: desligado", () => {
    elite = !elite;
    eliteBtn.textContent = elite ? "⭐ Elite: LIGADO" : "Elite: desligado";
    eliteBtn.classList.toggle("tp-on", elite);
  });
  row(mobSel, eliteBtn);
  row(actBtn("Spawnar mob", () => env.actions.spawnMob(mobSel.value, elite)),
      actBtn("🧹 Limpar mobs", () => env.actions.clearMobs(), "tp-danger"));

  sheet.appendChild(el("h3", "Wave"));
  const waveInput = doc.createElement("input");
  waveInput.type = "number";
  waveInput.min = "1";
  waveInput.max = "999";
  waveInput.value = "1";
  waveInput.inputMode = "numeric";
  row(waveInput, actBtn("Iniciar wave",
    () => env.actions.startWaveAt(Number(waveInput.value))));
  row(actBtn("⏭️ Pular wave atual", () => env.actions.skipWave()));

  sheet.appendChild(el("h3", "Recursos"));
  row(actBtn("💰 Encher recursos", () => env.actions.fillResources()),
      actBtn("⬆️ Upgrades máx", () => env.actions.maxUpgrades()));
  sheet.appendChild(el("p",
    "Mat, cristais, glândulas, fragmentos e partes no cofre de testes "
    + "(e no inventário, se estiver em partida). Armas e mechas liberados.", "tp-note"));

  sheet.appendChild(el("h3", "Você"));
  const godBtn = actBtn("🛡️ Invencível: desligado", () => {
    env.actions.setGod(!env.getStatus().god);
  });
  row(godBtn);
  row(actBtn("💚 Curar tudo", () => env.actions.heal()),
      actBtn("🔋 Energia cheia", () => env.actions.fullEnergy()));

  function refresh() {
    const s = env.getStatus();
    status.textContent = s.inGame
      ? `${s.mechType} Nv.${s.level} • ${s.biomeName || "—"} • `
        + `Onda ${s.wave} (${s.phase}) • mobs: ${s.mobs}`
      : `No lobby${s.pendingBiome ? ` • próximo bioma: ${s.pendingBiome}` : ""}`;
    godBtn.textContent = s.god ? "🛡️ Invencível: LIGADO" : "🛡️ Invencível: desligado";
    godBtn.classList.toggle("tp-on", !!s.god);
    if (s.mechType) mechSel.value = s.mechType;
    if (s.level != null) levelSel.value = String(s.level);
    if (s.biomeId) biomeSel.value = s.biomeId;
    else if (s.pendingBiome) biomeSel.value = s.pendingBiome;
  }

  toggle.onclick = () => {
    const open = sheet.classList.toggle("open");
    toggle.textContent = open ? "🧪 TESTES ▲" : "🧪 TESTES ▼";
    if (open) refresh();
  };
  refresh();
  return root;
}

// ui.js — orquestrador de interface do Mecha Barge
// Responsável por: HUD, painéis, dicas, mensagens, votação, fim de jogo.
// Não substitui terminal-ui.js nem lobby-ui.js; integra ambos.

import { createTerminalUI } from "./terminal-ui.js";
import { createLobbyUI } from "./lobby-ui.js";
import { mobileHud } from "./mobile-hud.js";
import { COLORS } from "./config.js";
import { r2 } from "./utils.js";

const $ = id => document.getElementById(id);

export function createUI({ state, getGame, getMe, onTerminal, onVoteStay, onVoteLeave, onPause, onResume, onRestart }) {
  const terminal = createTerminalUI({
    state,
    onBuy: (id) => buyUpgrade(id),
    onRepair: () => repairMech(),
    onClose: () => setPanel(null)
  });

  const lobby = createLobbyUI({
    state,
    beginGame: (seed, roster) => {
      if (window.__mbarge_beginGame) window.__mbarge_beginGame(seed, roster);
    },
    handleVote: (id, c) => {
      if (window.__mbarge_handleVote) window.__mbarge_handleVote(id, c);
    },
    buy: (u) => {
      if (window.__mbarge_buy) window.__mbarge_buy(u);
    },
    dropTow: (p) => {
      if (window.__mbarge_dropTow) window.__mbarge_dropTow(p);
    },
    devAction: (d) => {
      if (window.__mbarge_devAction) window.__mbarge_devAction(d);
    },
    say: (m, c) => say(m, c),
    log: (m, c) => log(m, c),
    showEnd: (t, d) => showEnd(t, d),
    extracted: (d) => extracted(d),
    ended: false
  });

  const panels = new Map();
  let activePanel = null;
  let messageQueue = [];
  let lastMessageTime = 0;

  function $(id) {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement("div");
      el.id = id;
      document.body.appendChild(el);
    }
    return el;
  }

  function ensureStructure() {
    if ($("ui-root")) return $("ui-root");

    const root = document.createElement("div");
    root.id = "ui-root";
    root.innerHTML = `
      <div id="hud" class="hud">
        <div id="hud-top" class="hud-top"></div>
        <div id="hud-center" class="hud-center"></div>
        <div id="hud-bottom" class="hud-bottom"></div>
      </div>
      <div id="panel-layer" class="panel-layer"></div>
      <div id="toast-layer" class="toast-layer"></div>
      <div id="vote-panel" class="vote-panel" style="display:none;">
        <h3>Extrair barcaça?</h3>
        <p id="vote-text">Inimigos restantes: 0</p>
        <div class="vote-buttons">
          <button id="vote-stay">Ficar [Y]</button>
          <button id="vote-leave">Sair [N]</button>
        </div>
      </div>
      <div id="end-screen" class="end-screen" style="display:none;">
        <h2 id="end-title">Fim de Jogo</h2>
        <p id="end-reason"></p>
        <button id="end-restart">Reiniciar</button>
      </div>
    `;
    document.body.appendChild(root);
    return root;
  }

  function setPanel(name) {
    activePanel = name;
    const layer = $("panel-layer");
    layer.innerHTML = "";

    if (name === "terminal") {
      layer.appendChild(terminal.root());
      terminal.show();
      return;
    }
    if (name === "pause") {
      layer.innerHTML = `
        <div class="modal">
          <h2>Pausado</h2>
          <button id="btn-resume">Continuar</button>
          <button id="btn-restart">Reiniciar</button>
        </div>
      `;
      $("btn-resume").onclick = () => { onResume?.(); setPanel(null); };
      $("btn-restart").onclick = () => { onRestart?.(); setPanel(null); };
      return;
    }
    terminal.hide();
  }

  function showTerminal() {
    const me = getMe();
    const G = getGame();
    if (!me || !G) return;
    terminal.open(me, G.barges[me.base]);
    setPanel("terminal");
  }

  function toggleTerminal() {
    if (activePanel === "terminal") setPanel(null);
    else showTerminal();
  }

  function showPause() {
    if (activePanel === "pause") return;
    setPanel("pause");
  }

  function hidePanels() {
    setPanel(null);
  }

  function say(text, color = "#e2e8f0") {
    const layer = $("toast-layer");
    const el = document.createElement("div");
    el.className = "toast";
    el.style.color = color;
    el.textContent = text;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function log(text, color = "#94a3b8") {
    const G = getGame();
    if (G?.log) {
      G.log.push({ t: performance.now(), text, color });
      if (G.log.length > 50) G.log.shift();
    }
  }

  function extracted(data) {
    say(`Sucata extraída: ${data.scrap}`, "#facc15");
  }

  function showEnd(title, reason) {
    $("end-screen").style.display = "flex";
    $("end-title").textContent = title;
    $("end-reason").textContent = reason;
    $("end-restart").onclick = () => { onRestart?.(); $("end-screen").style.display = "none"; };
  }

  function updateHUD() {
    const G = getGame();
    const me = getMe();
    const top = $("hud-top");
    const bottom = $("hud-bottom");

    if (!G || !me) {
      top.innerHTML = "";
      bottom.innerHTML = "";
      return;
    }

    const barge = G.barges[me.base];
    const actor = me.inMech ? me : me.pilot;
    const maxHp = me.inMech ? (me.mech?.maxHp || 1) : 100;
    const hp = me.inMech ? (me.mech?.hp || 0) : (me.pilot?.hp || 0);

    top.innerHTML = `
      <div class="hud-block">
        <span class="hud-label">Barcaça</span>
        <div class="bar"><div class="bar-fill" style="width:${(barge.hp / barge.maxHp * 100).toFixed(0)}%;background:#38bdf8"></div></div>
        <span class="hud-value">${Math.ceil(barge.hp)}/${barge.maxHp}</span>
      </div>
      <div class="hud-block">
        <span class="hud-label">${me.inMech ? "Mecha" : "Piloto"}</span>
        <div class="bar"><div class="bar-fill" style="width:${(hp / maxHp * 100).toFixed(0)}%;background:${hp < maxHp * 0.3 ? "#f43f5e" : "#22c55e"}"></div></div>
        <span class="hud-value">${Math.ceil(hp)}/${maxHp}</span>
      </div>
      <div class="hud-block">
        <span class="hud-label">Sucata</span>
        <span class="hud-value">${Math.floor(me.scrap || 0)}</span>
      </div>
    `;

    const hints = inputHints();
    bottom.innerHTML = `
      <div class="hud-hints">
        <span>Terminal ${hints.toggle}</span>
        <span>Pegar ${hints.pickup}</span>
        <span>Soltar ${hints.drop}</span>
        <span>Especial ${hints.special1}</span>
        <span>Pular ${hints.jump}</span>
      </div>
    `;

    if (state.device === "mobile") {
      mobileHud.update({ hp, maxHp, scrap: me.scrap || 0 });
    }
  }

  function inputHints() {
    if (state.device === "mobile") {
      return { toggle: "", pickup: "", drop: "", interact: "", stay: "", leave: "" };
    }
    if (state.inputMode === "gamepad") {
      return { toggle: "(A)", pickup: "(Y)", drop: "(X)", interact: "(Y)", stay: "Y", leave: "X", special1: "(RB)", jump: "(A)" };
    }
    return { toggle: "[F]", pickup: "[Q]", drop: "[E]", interact: "[Q]", stay: "Y", leave: "N", special1: "[1]", jump: "[ESP]" };
  }

  function showVote(remaining) {
    const panel = $("vote-panel");
    panel.style.display = "flex";
    $("vote-text").textContent = `Inimigos restantes: ${remaining}`;
  }

  function hideVote() {
    $("vote-panel").style.display = "none";
  }

  function updateVoteTimer(seconds) {
    if ($("vote-panel").style.display === "none") return;
    const text = $("vote-text").textContent.split(" | ")[0];
    $("vote-text").textContent = `${text} | ${seconds.toFixed(0)}s`;
  }

  function update() {
    ensureStructure();
    terminal.update();
    lobby.update();
    updateHUD();
  }

  function bindGlobalEvents() {
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        if (activePanel) hidePanels();
        else onPause?.();
      }
    });
    $("vote-stay").onclick = () => onVoteStay?.();
    $("vote-leave").onclick = () => onVoteLeave?.();
  }

  ensureStructure();
  bindGlobalEvents();

  return {
    terminal,
    lobby,
    showTerminal,
    toggleTerminal,
    showPause,
    hidePanels,
    showVote,
    hideVote,
    updateVoteTimer,
    say,
    log,
    extracted,
    showEnd,
    update,
    get activePanel() { return activePanel; }
  };
}

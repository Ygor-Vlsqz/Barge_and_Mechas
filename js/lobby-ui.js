import { Net } from "./net.js";
import { MECHS } from "./mechs.js";
import { normalizePaintColors } from "./utils.js";

export function createLobbyUI({ state, beginGame, handleVote, buy, dropTow, devAction, say, log, showEnd, extracted, ended }) {
  function syncRoster() {
    Net.broadcast({ t: "roster", roster: state.roster });
    renderRoom();
  }

  function hostEvent(data) {
    switch (data.t) {
      case "error":
        alert("Erro de rede: " + data.msg);
        break;
      case "hello": {
        if (state.G) return Net.sendTo(data.id, { t: "busy" });
        if (state.roster.length >= 8) return Net.sendTo(data.id, { t: "full" });
        state.roster.push({ id: data.id, name: (data.name || "Piloto").slice(0, 12), mechType: "Watcher" });
        syncRoster();
        break;
      }
      case "mechSelect": {
        const player = state.roster.find(item => item.id === data.id);
        const type = typeof data.mechType === "string" && Object.hasOwn(MECHS, data.mechType)
          ? data.mechType : "Watcher";
        if (player) {
          player.mechType = type;
          if (!state.G) player.paint = normalizePaintColors(data.paint);
        }
        const gamePlayer = state.G?.players.find(item => item.id === data.id);
        if (gamePlayer) gamePlayer.mechType = type;
        if (!state.G) syncRoster();
        break;
      }
      case "leave": {
        state.roster = state.roster.filter(item => item.id !== data.id);
        const player = state.G?.players.find(item => item.id === data.id);
        if (player) {
          dropTow?.(player);
          state.G.players = state.G.players.filter(item => item !== player);
          say?.(`${player.name} saiu da partida`, "#fbbf24");
        }
        if (!state.G) syncRoster();
        break;
      }
      case "vote":
        handleVote?.(data.id, data.c);
        break;
      case "buy":
        if (state.G) buy?.(data.u);
        break;
      case "repair": {
        if (!state.G || state.G.loot.mat < 20) break;
        const player = state.G.players.find(item => item.id === data.id);
        const barge = state.G.barges[player?.base || 0];
        if (!barge) break;
        state.G.loot.mat -= 20;
        barge.hp = Math.min(barge.maxHp, barge.hp + 80);
        break;
      }
      case "dev":
        devAction?.(data);
        break;
      case "devflag":
        if (data.k in state.dev) state.dev[data.k] = data.v;
        break;
    }
  }

  function clientEvent(data) {
    switch (data.t) {
      case "roster":
        state.roster = data.roster;
        renderRoom();
        break;
      case "start":
        state.myId = Net.myId;
        beginGame?.(data.seed, data.roster);
        break;
      case "log":
        log?.(data.m, data.c);
        break;
      case "hostEnding":
        log?.("⚠️ O host vai encerrar a partida em 5s! Seu loot será salvo.", "#fbbf24");
        break;
      case "extracted":
        extracted?.(data);
        Net.peer?.destroy();
        break;
      case "end":
        showEnd?.(data.title, data.desc);
        break;
      case "hostLeft":
        if (!ended) showEnd?.("📡 Conexão perdida", "O host saiu da partida.");
        break;
      case "full":
      case "busy":
        alert("Sala cheia ou partida já em andamento.");
        break;
      case "error":
        alert("Erro de rede: " + data.msg);
        break;
    }
  }

  return { syncRoster, hostEvent, clientEvent };
}

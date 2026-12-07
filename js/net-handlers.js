
function syncRoster() {
  Net.broadcast({ t: "roster", roster: S.roster });
  renderRoom();
}

function hostEvent(data) {
  switch (data.t) {
    case "error":
      alert("Erro de rede: " + data.msg);
      break;
    case "hello": {
      if (G) return Net.sendTo(data.id, { t: "busy" });
      if (S.roster.length >= 8) return Net.sendTo(data.id, { t: "full" });
      S.roster.push({ id: data.id, name: (data.name || "Piloto").slice(0, 12), mechType: "Watcher" });
      syncRoster();
      break;
    }
    case "mechSelect": {
      const player = S.roster.find(item => item.id === data.id);
      const type = typeof data.mechType === "string" && Object.hasOwn(MECHS, data.mechType)
        ? data.mechType : "Watcher";
      if (player) {
        player.mechType = type;
        if (!G) player.paint = normalizePaintColors(data.paint);
      }
      const gamePlayer = G?.players.find(item => item.id === data.id);
      if (gamePlayer) gamePlayer.mechType = type;
      if (!G) syncRoster();
      break;
    }
    case "leave": {
      S.roster = S.roster.filter(item => item.id !== data.id);
      const player = G?.players.find(item => item.id === data.id);
      if (player) {
        dropTow(player);
        G.players = G.players.filter(item => item !== player);
        say(`${player.name} saiu da partida`, "#fbbf24");
      }
      if (!G) syncRoster();
      break;
    }
    case "vote":
      handleVote(data.id, data.c);
      break;
    case "buy":
      if (G) buy(data.u);
      break;
    case "repair": {
      if (!G || G.loot.mat < 20) break;
      const player = G.players.find(item => item.id === data.id);
      const barge = G.barges[player?.base || 0];
      if (!barge) break;
      G.loot.mat -= 20;
      barge.hp = Math.min(barge.maxHp, barge.hp + 80);
      break;
    }
    case "dev":
      devAction(data);
      break;
    case "devflag":
      if (data.k in S.dev) S.dev[data.k] = data.v;
      break;
  }
}

function clientEvent(data) {
  switch (data.t) {
    case "roster":
      S.roster = data.roster;
      renderRoom();
      break;
    case "start":
      S.myId = Net.myId;
      beginGame(data.seed, data.roster);
      break;
    case "log":
      log(data.m, data.c);
      break;
    case "hostEnding":
      log("⚠️ O host vai encerrar a partida em 5s! Seu loot será salvo.", "#fbbf24");
      break;
    case "extracted":
      extracted(data);
      Net.peer?.destroy();
      break;
    case "end":
      showEnd(data.title, data.desc);
      break;
    case "hostLeft":
      if (!ended) showEnd("📡 Conexão perdida", "O host saiu da partida.");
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

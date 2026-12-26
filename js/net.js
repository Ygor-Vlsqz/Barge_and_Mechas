// Rede entre jogadores (PeerJS/WebRTC).
// Sem config ICE, dois celulares no mesmo Wi-Fi com isolamento de clientes
// (AP isolation, típico de bar) ou atrás de NAT restritivo não se enxergam
// e a conexão trava em "Conectando...". STUN público + TURN público
// gratuito (Open Relay/Metered, credenciais públicas por design): quando o
// caminho direto não existe, o tráfego passa pelo relay (80/443, UDP/TCP).
export const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun2.l.google.com:19302" },
  {
    urls: [
      "turn:openrelay.metered.ca:80",
      "turn:openrelay.metered.ca:443",
      "turn:openrelay.metered.ca:443?transport=tcp",
      "turns:openrelay.metered.ca:443?transport=tcp"
    ],
    username: "openrelayproject",
    credential: "openrelayproject"
  }
];

export const JOIN_TIMEOUT_MS = 15000;

export const NET_ERROR_MESSAGES = {
  "peer-unavailable": "Sala não encontrada — confira o código e se o host já criou a sala.",
  "network": "Sem conexão com o servidor de salas — confira sua internet e tente de novo.",
  "server-error": "O servidor de salas falhou — tente de novo em instantes.",
  "socket-error": "A conexão com o servidor de salas caiu — tente de novo.",
  "socket-closed": "A conexão com o servidor de salas caiu — tente de novo.",
  "unavailable-id": "Esse código de sala já está em uso.",
  "invalid-id": "Código de sala inválido.",
  "invalid-key": "Chave de rede inválida.",
  "ssl-unavailable": "Conexão segura indisponível neste navegador.",
  "browser-incompatible": "Este navegador não suporta o multiplayer (WebRTC).",
  "disconnected": "Conexão com o servidor de salas perdida — tentando reconectar...",
  "timeout": "Não consegui conectar — tente de novo ou troque de rede (ex.: um no Wi-Fi e outro nos dados móveis)."
};

export function netErrorMessage(type) {
  return NET_ERROR_MESSAGES[type] || ("Erro de rede: " + type);
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function genCode() {
  return Array.from({ length: 4 }, () => CODE_CHARS[Math.random() * CODE_CHARS.length | 0]).join("");
}

export const Net = {
  peer: null, conns: new Map(), hostConn: null, myId: null,
  onInput: null, onState: null, onEvent: null,
  _gen: 0,
  _joinTimer: null,

  _peerOptions() {
    return { config: { iceServers: ICE_SERVERS } };
  },

  _destroyPeer() {
    this._gen++;
    clearTimeout(this._joinTimer);
    this._joinTimer = null;
    try { this.peer?.destroy(); } catch {}
    this.peer = null;
    this.conns.clear();
    this.hostConn = null;
  },

  _watchDisconnect(peer, gen) {
    peer.on("disconnected", () => {
      if (gen !== this._gen || peer.destroyed) return;
      try { peer.reconnect(); } catch {}
    });
  },

  host(code, retries = 5) {
    this._destroyPeer();
    const gen = this._gen;
    const peer = this.peer = new Peer("mbarge-" + code, this._peerOptions());
    this._watchDisconnect(peer, gen);
    peer.on("open", () => {
      if (gen !== this._gen) return;
      this.onEvent?.({ t: "ready", code });
    });
    peer.on("error", e => {
      if (gen !== this._gen) return;
      if (e.type === "unavailable-id" && retries > 0) return this.host(genCode(), retries - 1);
      this.onEvent?.({ t: "error", msg: netErrorMessage(e.type), code: e.type });
    });
    peer.on("connection", c => {
      c.on("open", () => {
        if (this.conns.size >= 7) { c.send({ t: "full" }); setTimeout(() => c.close(), 300); return; }
        this.conns.set(c.peer, c);
      });
      c.on("data", d => d.t === "input" ? this.onInput?.(c.peer, d) : this.onEvent?.({ ...d, id: c.peer }));
      c.on("close", () => { if (this.conns.delete(c.peer)) this.onEvent?.({ t: "leave", id: c.peer }); });
    });
  },

  join(code, name) {
    this._destroyPeer();
    const gen = this._gen;
    const peer = this.peer = new Peer(this._peerOptions());
    this._watchDisconnect(peer, gen);
    this._joinTimer = setTimeout(() => {
      if (gen !== this._gen || this.hostConn?.open) return;
      this.onEvent?.({ t: "error", msg: netErrorMessage("timeout"), code: "timeout" });
    }, JOIN_TIMEOUT_MS);
    peer.on("error", e => {
      if (gen !== this._gen) return;
      clearTimeout(this._joinTimer);
      this.onEvent?.({ t: "error", msg: netErrorMessage(e.type), code: e.type });
    });
    peer.on("open", id => {
      if (gen !== this._gen) return;
      this.myId = id;
      const c = this.hostConn = peer.connect("mbarge-" + code, { reliable: true });
      c.on("open", () => {
        clearTimeout(this._joinTimer);
        c.send({ t: "hello", name });
        this.onEvent?.({ t: "joined" });
      });
      c.on("error", e => {
        if (gen !== this._gen) return;
        clearTimeout(this._joinTimer);
        this.onEvent?.({ t: "error", msg: netErrorMessage(e?.type || "timeout"), code: e?.type || "timeout" });
      });
      c.on("data", d => d.t === "state" ? this.onState?.(d) : this.onEvent?.(d));
      c.on("close", () => { if (gen === this._gen) this.onEvent?.({ t: "hostLeft" }); });
    });
  },

  broadcast(m) { this.conns.forEach(c => c.open && c.send(m)); },
  sendTo(id, m) { const c = this.conns.get(id); c?.open && c.send(m); },
  sendInput(i) { this.hostConn?.open && this.hostConn.send({ ...i, t: "input" }); },
  send(m) { this.hostConn?.open && this.hostConn.send(m); }
};

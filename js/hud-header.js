// Header da expedição + botão de tela cheia (Ygor, 2026-12-25).
// Modelo puro e testável: o game.js só desenha o que sai daqui.

const clamp01 = v => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

// view: { wave, phase, timer, left, pulseWarnT, pulseIndex, pulseCount }
// Informação de pulso (quantos vêm, em quanto tempo) é só do dev
// (Ygor 2026-12-27): o jogador não teria como saber. O pulso continua
// existindo por dentro; na tela do jogador, combate é só combate.
export function waveHeaderModel(view = {}, dev = false) {
  const wave = Math.max(0, view.wave | 0);
  const timer = Math.max(0, Math.ceil(view.timer || 0));
  const pulseCount = Math.max(0, view.pulseCount | 0);
  const pulseIndex = Math.max(0, Math.min(pulseCount, view.pulseIndex | 0));
  if (view.phase === "prep") {
    return {
      wave, phase: "prep", phaseLabel: wave ? "Preparar" : "Chegando",
      main: `${timer}s`, sub: wave ? `onda ${wave + 1} a caminho` : "primeira onda a caminho",
      frac: clamp01(1 - (view.timer || 0) / 6), tone: "prep", enemies: null,
      pulseIndex, pulseCount
    };
  }
  if (view.phase === "boarding") {
    const waiting = view.travel?.waiting || [];
    return {
      wave, phase: "boarding", phaseLabel: "Embarque",
      main: waiting.length ? `Falta${waiting.length > 1 ? "m" : ""}: ${waiting.join(", ")}` : "Todos a bordo",
      sub: "vão andando até a barcaça",
      frac: 0, tone: "vote", enemies: null,
      pulseIndex, pulseCount
    };
  }
  if (view.phase === "travel") {
    return {
      wave, phase: "travel", phaseLabel: "Viagem",
      main: "A caminho", sub: "fiquem no convés",
      frac: 0, tone: "prep", enemies: null,
      pulseIndex, pulseCount
    };
  }
  if (view.phase === "vote") {
    return {
      wave, phase: "vote", phaseLabel: "Votação",
      main: `${timer}s`, sub: "ficar ou extrair",
      frac: clamp01((view.timer || 0) / 45), tone: "vote", enemies: null,
      pulseIndex, pulseCount
    };
  }
  const left = Math.max(0, view.left | 0);
  const warn = dev && view.pulseWarnT > 0;
  // Ygor 2026-12-26: não mostrar QUANTOS inimigos restam — só a
  // barrinha de que ainda existem (fração do total da onda).
  const total = Math.max(left, view.waveTotal | 0);
  return {
    wave, phase: "combat",
    phaseLabel: warn ? `Pulso ${pulseIndex + 1}/${Math.max(1, pulseCount)}` : "Em combate",
    main: left > 0 ? "👾" : "✅", sub: left > 0 ? "inimigos por aí" : "área limpa",
    warn: warn ? `⚠️ pulso em ${Math.ceil(view.pulseWarnT)}s` : "",
    frac: total ? clamp01(left / total) : 0,
    tone: warn ? "warn" : "combat", enemies: left > 0, pulseIndex, pulseCount
  };
}

export const barFrac = (value, max) =>
  clamp01((Number(value) || 0) / Math.max(1, Number(max) || 1));

// ===== Painel da onda recolhível (dropdown lateral, Ygor 2026-12-25) =====
// Aba fixa na borda esquerda: clicar recolhe o painel, clicar de novo volta.
// A preferência fica no localStorage; a animação é do CSS (.collapsed).
export const WAVE_PANEL_KEY = "mbarge-wave-panel-collapsed";

export function wavePanelCollapsed(storage) {
  try { return storage?.getItem(WAVE_PANEL_KEY) === "1"; } catch { return false; }
}

export function installWavePanelToggle(doc = globalThis.document, storage) {
  const panel = doc?.getElementById?.("h-wave");
  const btn = doc?.getElementById?.("b-wave-toggle");
  if (!panel || !btn || btn.dataset?.wired) return null;
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch { storage = null; } }
  let collapsed = wavePanelCollapsed(storage);
  // Celular deitado (tela baixa): sem preferência salva, começa recolhido
  // pra NADA sobrepor os botões de skill (regra do Ygor 2026-12-26).
  try {
    if (storage?.getItem(WAVE_PANEL_KEY) == null
        && (globalThis.innerHeight || 999) <= 500) collapsed = true;
  } catch { /* segue o padrão */ }
  const apply = () => {
    panel.classList.toggle("collapsed", collapsed);
    panel.setAttribute("aria-hidden", collapsed ? "true" : "false");
    btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
    const label = collapsed ? "Mostrar painel da onda" : "Recolher painel da onda";
    btn.setAttribute("aria-label", label);
    btn.title = label;
  };
  const toggle = () => {
    collapsed = !collapsed;
    try { storage?.setItem(WAVE_PANEL_KEY, collapsed ? "1" : "0"); } catch { /* sem persistir */ }
    apply();
    return collapsed;
  };
  btn.addEventListener("click", toggle);
  if (btn.dataset) btn.dataset.wired = "1";
  apply();
  return { toggle, isCollapsed: () => collapsed };
}

// ===== Tela cheia =====
export function fullscreenSupported(doc = globalThis.document) {
  const el = doc?.documentElement;
  return !!(el && (el.requestFullscreen || el.webkitRequestFullscreen));
}
export function isFullscreen(doc = globalThis.document) {
  return !!(doc && (doc.fullscreenElement || doc.webkitFullscreenElement));
}
// Dentro do aplicativo Android a WebView já roda em tela cheia imersiva,
// então o botão é obsoleto (Ygor 2026-12-27, testando o app 1.0). O app
// injeta a ponte AndroidDiag (diagnóstico) e serve de appassets...; os
// dois servem de marcador, sem precisar de APK novo. Reserva: PWA instalado
// (display-mode standalone/fullscreen) também já está em tela cheia.
export function inNativeApp(win = globalThis) {
  if (!win) return false;
  if (win.__BARGE_APP__ || win.AndroidDiag) return true;
  if (win.location?.hostname === "appassets.androidplatform.net") return true;
  try {
    return !!win.matchMedia?.("(display-mode: standalone), (display-mode: fullscreen)")?.matches;
  } catch { return false; }
}
// Mostra o botão só fora da tela cheia e com suporte (some no iPhone Safari,
// onde elemento não entra em fullscreen; lá o jogo já roda em 100dvh) e
// fora do aplicativo Android. No navegador comum (Pages/PC) aparece igual.
export function fullscreenButtonVisible(doc = globalThis.document, win = globalThis) {
  return fullscreenSupported(doc) && !isFullscreen(doc) && !inNativeApp(win);
}

export async function enterFullscreen(doc = globalThis.document, nav = globalThis.navigator) {
  const el = doc?.documentElement;
  if (!el || isFullscreen(doc)) return false;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: "hide" });
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    else return false;
  } catch {
    try { await el.requestFullscreen?.(); } catch { return false; }
  }
  // Sem travar orientação (Ygor 2026-12-27): virando o celular o jogo
  // acompanha — de lado em paisagem, em pé em retrato. Solta qualquer
  // trava antiga que uma versão anterior tenha deixado nesta sessão.
  try { nav?.orientation?.unlock?.(); } catch { /* sem trava */ }
  return isFullscreen(doc);
}

export function installFullscreenButton(doc = globalThis.document) {
  if (!doc?.body || doc.getElementById?.("b-fullscreen")) return null;
  const btn = doc.createElement("button");
  btn.id = "b-fullscreen";
  btn.type = "button";
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none"'
    + ' stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">'
    + '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  btn.title = "Tela cheia";
  btn.setAttribute("aria-label", "Colocar o jogo em tela cheia");
  const sync = () => btn.classList.toggle("hide", !fullscreenButtonVisible(doc));
  btn.addEventListener("click", async () => { await enterFullscreen(doc); sync(); });
  doc.addEventListener?.("fullscreenchange", sync);
  doc.addEventListener?.("webkitfullscreenchange", sync);
  doc.body.appendChild(btn);
  sync();
  return btn;
}

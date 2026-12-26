// Estado dev persistente (Ygor, 2026-12-25): quem ativou com o código
// continua com as opções ativas ao trocar de tela e recarregar, com o
// botão DEV visível mostrando quantas estão ligadas. Quem nunca ativou
// não tem nada gravado e não vê painel nenhum. Desmarcar de propósito
// apaga a persistência.
export const DEV_STATE_KEY = "mbarge-dev-state";
export const DEV_FLAGS = ["god", "freeze", "oneshot", "nums", "hitbox", "fps", "allowClients"];

export function loadDevState(storage) {
  try {
    const raw = storage?.getItem(DEV_STATE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.on !== true) return null;
    const flags = {};
    for (const k of DEV_FLAGS) flags[k] = data.flags?.[k] === true;
    return { on: true, flags };
  } catch { return null; }
}

export function saveDevState(storage, dev) {
  try {
    if (!dev?.on) { storage?.removeItem(DEV_STATE_KEY); return false; }
    const flags = {};
    for (const k of DEV_FLAGS) flags[k] = dev[k] === true;
    storage?.setItem(DEV_STATE_KEY, JSON.stringify({ on: true, flags }));
    return true;
  } catch { return false; }
}

export function clearDevState(storage) {
  try { storage?.removeItem(DEV_STATE_KEY); } catch { /* sem storage */ }
}

export const activeDevFlags = dev => DEV_FLAGS.filter(k => dev?.[k] === true);

// account-backup.js — conta local exportável (Ygor 2026-12-28).
// Sem servidor: o arquivo JSON é o backup da conta deste aparelho.
// Módulo puro/testável; a tela (Sobre) só chama estas funções.
export const ACCOUNT_FORMAT = "mecha-barge-conta";
export const ACCOUNT_FORMAT_VERSION = 1;

const isPlainObject = value =>
  !!value && typeof value === "object" && !Array.isArray(value);
const cloneJson = value => JSON.parse(JSON.stringify(value));

// Soma simples pra pegar arquivo cortado/corrompido na cópia. Não é
// segurança (não impede edição), só integridade do backup.
function checksum(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export function accountFileName(date = new Date()) {
  const pad = n => String(n).padStart(2, "0");
  return `mecha-barge-conta-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    + `-${pad(date.getHours())}${pad(date.getMinutes())}.json`;
}

export function buildAccountExport({
  vault, visitedWorlds = [], playerName = "", muted = false,
  wavePanelCollapsed = false, gameVersion = "", exportedAt = new Date()
} = {}) {
  if (!isPlainObject(vault)) throw new Error("Save atual inválido pra exportar.");
  const payload = {
    vault: cloneJson(vault),
    visitedWorlds: Array.isArray(visitedWorlds) ? cloneJson(visitedWorlds) : [],
    settings: {
      playerName: String(playerName || "").slice(0, 12),
      muted: muted === true,
      wavePanelCollapsed: wavePanelCollapsed === true
    }
  };
  return {
    format: ACCOUNT_FORMAT,
    formatVersion: ACCOUNT_FORMAT_VERSION,
    game: "Mecha Barge",
    gameVersion: String(gameVersion || ""),
    exportedAt: exportedAt instanceof Date ? exportedAt.toISOString() : String(exportedAt || ""),
    checksum: checksum(JSON.stringify(payload)),
    ...payload
  };
}

export const serializeAccountExport = account => JSON.stringify(account, null, 2);

const VAULT_OBJECT_FIELDS = [
  "diagFragments", "mobParts", "biomeMat", "arsenal", "loadouts",
  "crystals", "mechCrystals", "glands", "fruits", "weaponBonus",
  "mechBonus", "mechProgress", "offerings", "mechGlands",
  "extracts", "activeExtract", "glandBays", "pilotWeapon",
  "circles", "circleLinks"
];
const VAULT_ARRAY_FIELDS = [
  "packs", "unlockedWeapons", "craftQueue", "unlockedMechBlueprints", "ownedMechs",
  "glandItems", "linkItems", "crystalItems"
];

function invalid(reason) {
  return { ok: false, reason };
}

export function parseAccountImport(text) {
  let data;
  try { data = JSON.parse(String(text || "")); }
  catch { return invalid("Esse arquivo não é um backup válido da conta (JSON ilegível)."); }
  if (!isPlainObject(data) || data.format !== ACCOUNT_FORMAT)
    return invalid("Esse arquivo não é um backup da conta do Mecha Barge.");
  if (!Number.isInteger(data.formatVersion) || data.formatVersion < 1)
    return invalid("Backup sem versão de formato reconhecível.");
  if (data.formatVersion > ACCOUNT_FORMAT_VERSION)
    return invalid("Esse backup foi feito numa versão mais nova do jogo. Atualize o jogo antes de importar.");
  if (!isPlainObject(data.vault))
    return invalid("Backup sem o cofre do jogador.");
  for (const field of VAULT_OBJECT_FIELDS)
    if (data.vault[field] !== undefined && !isPlainObject(data.vault[field]))
      return invalid(`Backup com campo inválido no cofre (${field}).`);
  for (const field of VAULT_ARRAY_FIELDS)
    if (data.vault[field] !== undefined && !Array.isArray(data.vault[field]))
      return invalid(`Backup com campo inválido no cofre (${field}).`);
  for (const field of ["mat", "diag"])
    if (data.vault[field] !== undefined
        && !Number.isFinite(Number(data.vault[field])))
      return invalid(`Backup com número inválido no cofre (${field}).`);
  if (data.visitedWorlds !== undefined
      && (!Array.isArray(data.visitedWorlds)
        || data.visitedWorlds.some(world => !isPlainObject(world))))
    return invalid("Backup com a lista de mundos visitados inválida.");
  if (data.settings !== undefined && !isPlainObject(data.settings))
    return invalid("Backup com configurações inválidas.");

  const payload = {
    vault: data.vault,
    visitedWorlds: Array.isArray(data.visitedWorlds) ? data.visitedWorlds : [],
    settings: {
      playerName: String(data.settings?.playerName || "").slice(0, 21),
      muted: data.settings?.muted === true,
      wavePanelCollapsed: data.settings?.wavePanelCollapsed === true
    }
  };
  if (data.checksum !== undefined
      && data.checksum !== checksum(JSON.stringify(payload)))
    return invalid("Esse backup parece corrompido ou cortado. Exporte de novo e tente outra vez.");

  return {
    ok: true,
    account: {
      formatVersion: data.formatVersion,
      gameVersion: String(data.gameVersion || ""),
      exportedAt: String(data.exportedAt || ""),
      ...cloneJson(payload)
    }
  };
}

// Só grava com confirmed=true (segundo toque na tela). Sem confirmação,
// não toca em nada. Se uma gravação falhar no meio, tenta voltar os
// valores antigos pra não deixar o save metade novo, metade velho.
export function applyAccountImport(storage, account, keys, { confirmed = false } = {}) {
  if (!confirmed) return { ok: false, reason: "needs-confirmation" };
  if (!storage || !isPlainObject(account?.vault) || !keys?.vault)
    return { ok: false, reason: "invalid" };

  const writes = [
    [keys.vault, JSON.stringify(account.vault)],
    [keys.visitedWorlds, JSON.stringify(account.visitedWorlds || [])],
    [keys.playerName, String(account.settings?.playerName || "")],
    [keys.muted, account.settings?.muted ? "1" : "0"],
    [keys.wavePanelCollapsed, account.settings?.wavePanelCollapsed ? "1" : "0"]
  ].filter(([key]) => !!key);

  const previous = writes.map(([key]) => {
    try { return [key, storage.getItem(key)]; } catch { return [key, null]; }
  });
  try {
    for (const [key, value] of writes) storage.setItem(key, value);
  } catch {
    for (const [key, value] of previous) {
      try {
        if (value == null) storage.removeItem?.(key);
        else storage.setItem(key, value);
      } catch { /* melhor esforço */ }
    }
    return { ok: false, reason: "storage" };
  }
  return { ok: true };
}

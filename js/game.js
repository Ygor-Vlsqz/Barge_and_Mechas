import { Net } from "./net.js";
import { createSnapshotBuffer } from "./interpolation.js";
import { loadBase, generateMap, BIOMES, caveLayerAlpha, discoverTiles } from "./mapgen.js";
import * as Fish from "./enemies.js";
import * as Wep from "./weapons.js";
import { MECHS, configUnlockLevel, skillUnlockLevel } from "./mechs.js";
import { mobileHud } from "./mobile-hud.js";
import { pcHud } from "./pc-hud.js";

const activeHud = () => S.device === "mobile" ? mobileHud : pcHud;

import { createInputManager } from "./input-manager.js";
import { setupLobbyBackground } from "./lobby-bg.js";
import { renderPlanet } from "./planet-render.js";
import { mechDrawSize, previewDrawSize } from "./sprite-scale.js";
import { trackedEnemies, edgePoint, bargeMarker } from "./enemy-tracker.js";
import { waveHeaderModel, barFrac, installFullscreenButton, installWavePanelToggle, inNativeApp, WAVE_PANEL_KEY } from "./hud-header.js";
import { loadDevState, saveDevState, clearDevState, activeDevFlags } from "./dev-state.js";
import { applyDecorHp, decorBroken } from "./decor-hp.js";
import { checkerTile, FOLIAGE_SHEET } from "./checkerboard.js";
import { spawnLeaves, updateLeaves, leafAlpha } from "./falling-leaves.js";
import { lobbyPreloadPaths, phasePreloadPaths, createPreloadQueue } from "./preload.js";
import { SKILL_ICONS } from "./skill-icons.js";
import { catIcon } from "./category-icons.js";
import { spriteUrl } from "./svg-sprites.js";
import { hasWeapon3D, mountWeapon3D, unmountWeapon3D, mountGland3D, unmountGland3D, mountCrystal3D, unmountCrystal3D, glandBestForItems, weaponBlueprintImage, weaponColorImage } from "./weapon-3d.js";
import { createTestActions, buildTestPanel } from "./test-mode.js";
import { BARGE_W, BARGE_D, BARGE_BASE_Z, BARGE_TOP_Z, bargePiecesAt, bargePieceSprite, bargeTerminalAt } from "./barge-structure.js";
import {
  normalizeCamRot, rotatedDirLetter, worldToScreen, screenToWorld,
  worldDirToScreen, depthKey, tileDepthKey, facingForAim, pilotFacing, visibleWindow
} from "./camera.js";
import {
  GLAND_BONUS, RESOURCE_ICONS, weaponFitsConfig, copyCounter,
  resetLegacyCrystals,
  critSuffix, dismantleWeaponCopy,
  normalizeVaultWeapons, findCopy, copyBonus, copyEquippedAt, copyEquippedPlaces, copyInConfig,
  equipWeaponCopy, equipCopyChecked, nextCopyUid, syncWeaponBonus,
  loadoutSlotOf, isPilotPistolDef, equipPilotWeaponCopy, clearPilotWeapon,
  weaponCrystalCapacity, canApplyCrystalToCopy, applyCrystalToCopy,
  enqueueCrystalApply, completeCrystalApplyJobs, cancelCrystalApply,
  enqueueCrystalRemoval, mechCrystalLockJob, pendingReequipOffers,
  acceptReequipOffer, declineReequipOffer,
  copyImprovingJob, CRYSTAL_APPLY_MS, CRYSTAL_REMOVE_MS,
  improvementText, mechCrystalCapacity, trimMechCrystals
} from "./arsenal.js";
import {
  CRYSTAL_COLORS, CRYSTAL_COLOR_ORDER, CRYSTAL_QUALITIES, CRYSTAL_QUALITY_LABEL,
  normalizeCrystal, normalizeVaultCrystals, grantCrystal, grantSpecificCrystal, POTENCY_LETTERS, POTENCY_GLYPHS,
  crystalLabel, crystalGridLabel, crystalName, crystalPotenciesText, crystalCount, pendingRevealCrystals,
  crystalModsText, listAvailableCrystals, availableCrystals, groupCrystals,
  crystalSelectionOk, crystalMatchesSearch, sortCrystals,
  takeCrystalsByUid, renameCrystalPaid, CRYSTAL_RENAME_COST, potencyText, formatPotencyPct, returnCrystals, potencyGlyph, slotDivergentColor,
  markCrystalSeen, markAllCrystalsSeen, markLapidationVisitSeen,
  lapidationFreshUids
} from "./crystals.js";
import { crystalSvg, potencyShapeName, potencyIconSvg, socketedItemSvg } from "./crystal-shapes.js";
// Lapidação (frente paralela cria js/lapidation.js com esta API):
// custos, ações por slot, fusão, berloque e o cálculo de efeitos
// {chave: pct} por contexto. A tela e a ligação dos efeitos são daqui.
import {
  LAPIDATION_COSTS, canLapidate, perforate, purify, polish,
  socket, breakSocketed, fuseCrystals, fusionPreview, fusionCandidates,
  fusionOutcomes, parseFusionDesired, fusionCandidatesForResult,
  berloqueUnlock, berloqueSocket,
  berloqueUnsocket, transformFragment, effectivePotencies,
  computeCrystalEffects, berloqueEffects, normalizeLapidationVault,
  completeLapidationJobs, accelerateLapidationJob,
  LAPIDATION_REMOVAL_MS, LAPIDATION_ACCELERATE_MAT,
  buildFusionCylinder, completeFusionCylinders,
  accelerateFusionCylinder, fusionCylinderStatus,
  fusionCylinderAvailability, FUSION_CYLINDER_COST,
  FUSION_CYLINDER_BUILD_MS, fusionCombineMs, unlockedPilotCount,
  lapidationQueueSlot,
  listRoughAccelerators, accelerateWithRoughCrystal,
  ROUGH_ACCELERATE_MS
} from "./lapidation.js";
import {
  installAudioUnlock, isMuted, toggleMute, playSkill, playShot,
  playShieldUp, playShieldDown, playLose, playTwoTone, playDryClick, preloadSounds,
  playCrystalTap, playCircleRing, playCircleEquip, playCircleFanfare,
  playCircleSlotOpen, playCircleSlotClose
} from "./audio.js";
import {
  ISO, DEV_CODE, SAVE_KEY, TEST_SAVE_KEY, GAME_VERSION, EDGES, COLORS, PMAX, MW, PW, FISH,
  PAINT_REGIONS, PAINT_COLORS, PAINT_KEYS, PAINT_CACHE_MAX, PAINT_PACKS, PILOT_COLOR_PACKS, UPG
} from "./config.js";
import {
  createGameState, updateWorld, pack, rockPassableForMech,
  carcassCapacity, carcassMaxLoad,
  spawnEnemy, buy, onBlueprint, collectAllLoot,
  handleVote, endVote, hostEnd, gameOver, craftWeapon, unequipWeapon, spawnEnemyMech, requestTravelSearch, travelVote, cancelTravel, accelerateCraft, startWave
} from "./world.js";
import {
  VISITED_WORLDS_KEY, generateWorldChoices, normalizeWorld, worldForBiome,
  parseVisitedWorlds, upsertVisitedWorld, shouldSaveWorld,
  mergeBiomeMat, biomeMatTotal, biomeMatEntries,
  canChooseWorldAfterExtraction
} from "./worlds.js";
import { normalizePacks, packLabel, openPack } from "./resource-packs.js";
import { campaignWorldChoices } from "./campaign.js";
import {
  accountFileName, buildAccountExport, serializeAccountExport,
  parseAccountImport, applyAccountImport
} from "./account-backup.js";
import { openMenuHelp, ensureMenuSeen, menuNovelties, markMenuSeen, ensureWelcomeSeen, markWelcomeSeen } from "./menu-help.js";
import {
  AGRO_MAX_AREAS, AGRO_AREA_COST, AGRO_GROW_MS, FRUIT_QUALITIES, FRUIT_LEVEL,
  FERTILIZER_PER_PERFECT_FRUIT, FERTILIZER_PLUS_PER_RARE_FRUIT, normalizeAgroVault, canCreateAgroArea,
  createAgroArea, plantFruit, agroCropState, agroUpgradeChance,
  harvestAgroArea, destroyPerfectFruit, destroyRareFruit, useFertilizer, fertilizerActive,
  isPreferredBiome, fruitPreferredBiomeName,
  EXTRACTS, EXTRACT_KINDS, EXTRACT_COST_MAT, normalizeExtracts,
  canPrepareExtract, prepareExtract, activateExtract, extractMultFor
} from "./agroarea.js";
import {
  mechCircles, circleById, circleState, slotStatus, synergyGroup, synergyInfo,
  equipInCircle, unequipFromCircle, computeCircleEffects,
  migrateLegacyToCircles, normalizeCircles, circleLocked,
  acceptsCrystals, acceptsGlands, CIRCLE_COLOR_ORDER,
  effectiveCircles, mixSynergy, adjacentCircleIds, circleLinksOf,
  placeLink, removeLink, freeLinkCount, grantLink, LINK_LABEL,
  LINK_CRAFT, startLinkCraft, completeLinkCrafts,
  LINK_TYPES, LINK_ICON, bridgeState, placeLinkInBridge,
  removeLinkFromBridge, ecoSkillPairs,
  linksOnCircle, maxLinksForCircle, glandSynergy, glandSameTypeSynergy,
  glandSynergyOpen, glandUnconnectedSynergy,
  GLAND_MATRIX, GLAND_BODY_FUNCTION, glandMatrixRowText
} from "./circles.js";
import {
  GLAND_TYPES, GLAND_TYPE_LABEL, GLAND_QUALITIES, GLAND_QUALITY_LABEL,
  GLAND_QUALITY_PLURAL, GLAND_MECH_EFFECT, glandLabel, glandQualityOf,
  migrateLegacyGlands, grantGland, grantSpecificGland, GLAND_TOPS, GLAND_TOP_LABEL, takeGlands, takeGlandOfQuality,
  glandCountsByType, syncGlandCounts, normalizeMechGlands, mechGlandsOf,
  glandCapacityForMech, canApplyGland, applyGlandToMech,
  finishGlandRemoval, glandUpgradeState, GLAND_REMOVAL_MS,
  GLAND_BAY_COST, GLAND_BAY_MAX, GLAND_FOCUSES, GLAND_FOCUS_LABEL,
  hasGlandBay, canBuildGlandBay, buildGlandBay, glandBaysOf,
  enqueueGlandModification, completeGlandBays, GLAND_MODIFICATION_MS,
  glandBayQueueState, glandBayQualityOf, glandBaySpeedBonus,
  glandBayDurationMs, GLAND_BAY_GLAND_QUALITY, cylinderQualityRank,
  GLAND_REMOVAL_DEATH_CHANCE, GLAND_LEVEL,
} from "./glands.js";


// Câmera e zoom precisam ser acessíveis ao input manager
window.__mbarge_cam = { x: 30, y: 30 };
window.__mbarge_zoom = 0.65;
// Câmera giratória: ângulo LOCAL deste jogador (0-3, passos de 90°).
// Nunca vai pro pack de rede nem pro input do host — quem gira é o
// input-manager (botões/teclas), quem lê é o render e a mira.
window.__mbarge_camRot = 0;
const camRot = () => normalizeCamRot(window.__mbarge_camRot || 0);
const cam = window.__mbarge_cam;
let zoom = window.__mbarge_zoom;
// Zoom manual escolhido pelo jogador (vale no mecha). No piloto a câmera
// aproxima pra 1.5x dele com transição suave e volta ao sair, sem perder
// o zoom manual. window.__mbarge_zoom sempre reflete o zoom atual, que é
// o que a mira (input-manager) usa pra converter clique em mundo.
let baseZoom = null;

const cv = document.getElementById("game");
if (!cv) throw new Error('Não encontrei <canvas id="game"> no HTML.');
const ctx = cv.getContext("2d");
const $ = id => document.getElementById(id);

let BASE = null, MAP = null, G = null, VIEW = null, ended = false;
const snapshotBuffer = createSnapshotBuffer(); // cliente: sem pulo entre snapshots
let matchPaint = new Map();
const PAINT_CACHE = new Map();
const PAINT_MISSING_WARNED = new Set();

const S = {
  myId: "host", online: false, isHost: true, code: null, roster: [], world: null,
  device: "pc", inputMode: "keyboard", selectedMech: "Watcher", paused: false,
  dev: { on: false, freeze: false, god: false, oneshot: false, nums: false, hitbox: false, fps: false,
    allowClients: false, allowedByHost: false }
};

let fps = 60;
// Área de testes: só liga com a flag explícita que testes.html define
// antes de carregar este script. No index.html ela nunca existe, então
// jogador normal não vê painel nem ganha poderes. No modo teste o
// cofre é um sandbox em chave separada (TEST_SAVE_KEY): a chave real
// (SAVE_KEY) não é lida nem gravada.
const TEST_MODE = typeof window !== "undefined" && window.__TEST_MODE__ === true;
const ACTIVE_SAVE_KEY = TEST_MODE ? TEST_SAVE_KEY : SAVE_KEY;
const NAME_KEY = TEST_MODE ? "mbarge_name_testes" : "mbarge_name";
let pendingTestBiome = null; // bioma escolhido no lobby de testes
let vault;
let hadSave = false;
try {
  const rawSave = localStorage.getItem(ACTIVE_SAVE_KEY);
  hadSave = rawSave != null;
  vault = JSON.parse(rawSave || '{"mat":0,"diag":0}');
} catch {
  vault = { mat: 0, diag: 0 };
}
if (!vault || typeof vault !== "object" || Array.isArray(vault)) vault = { mat: 0, diag: 0 };
vault.mat = Number(vault.mat) || 0;
vault.diag = Number(vault.diag) || 0;
vault.wildDiag = Number(vault.wildDiag) || 0;
vault.diagFragments = { S: 0, M: 0, L: 0, X: 0, ...(vault.diagFragments || {}) };
vault.mobParts = vault.mobParts || {};
vault.packs = normalizePacks(vault.packs); // pacotes fechados (abrir/trocar)
vault.biomeMat = mergeBiomeMat({}, vault.biomeMat); // material por bioma (30% da coleta)
delete vault.worlds; // mundo visitado NÃO fica no cofre (registro separado)
vault.unlockedWeapons = Array.isArray(vault.unlockedWeapons) ? vault.unlockedWeapons : [];
vault.arsenal = vault.arsenal && typeof vault.arsenal === "object" ? vault.arsenal : {};
if (!vault.arsenal["blaster-a"]) vault.arsenal["blaster-a"] = 1;
vault.loadouts = vault.loadouts && typeof vault.loadouts === "object" ? vault.loadouts : {};
vault.crystals = vault.crystals || {};
// Cristal único com cor (Ygor 2026-12-25): contagem antiga vira peças
// com cor sorteada válida pra qualidade, uma vez só (persistido logo
// abaixo, depois que saveVault existe). vault.crystals segue como
// contagem por qualidade sincronizada, pro formato antigo.
normalizeVaultCrystals(vault);
normalizeLapidationVault(vault); // pérolas, gemas, berloque e cilindros
// Combinação que terminou com o jogo fechado entrega o cristal
// filho já na abertura (save antigo sem cilindro: nada acontece).
completeFusionCylinders(vault);
vault.mechCrystals = vault.mechCrystals && typeof vault.mechCrystals === "object"
  ? vault.mechCrystals : {};
for (const mechType of Object.keys(vault.mechCrystals))
  vault.mechCrystals[mechType] = (Array.isArray(vault.mechCrystals[mechType])
    ? vault.mechCrystals[mechType] : []).map(raw => normalizeCrystal(raw, vault));
vault.glands = vault.glands || {};
vault.fruits = vault.fruits || {};
normalizeAgroVault(vault); // agroárea/fertilizantes (save antigo: vazio)
vault.weaponBonus = vault.weaponBonus || {};
// Cópias únicas de arma (Ygor 2026-12-25): cada cópia tem uid próprio e
// os cristais dela; loadout guarda { id, copy }. Save antigo (contagem +
// loadout de strings) migra sem perder arma/cristal/bônus — ver
// normalizeVaultWeapons em arsenal.js. Arma que não existe mais (melee
// antigas apagadas) sai do cofre sem quebrar nada.
normalizeVaultWeapons(vault, id => !!Wep.WEAPONS[id], id => Wep.WEAPONS[id]);
{
  const known = id => !!Wep.WEAPONS[id];
  vault.unlockedWeapons = vault.unlockedWeapons.filter(known);
  if (Array.isArray(vault.craftQueue))
    vault.craftQueue = vault.craftQueue.filter(job =>
      job?.kind !== "weapon" || known(job.targetId));
}
vault.mechBonus = vault.mechBonus || {};
// Reset dos cristais antigos (Ygor 2026-12-28), uma vez só: saem
// de onde estiverem e voltam pro cofre como cristal novo
// aleatório da mesma cor/qualidade; bônus legado some.
resetLegacyCrystals(vault);
trimMechCrystals(vault, MECHS); // capacidade por footprint; excedente volta
vault.fruitEffect = vault.fruitEffect || null;
vault.offerings = vault.offerings || {};
vault.pilotColor = /^#[0-9a-f]{6}$/i.test(vault.pilotColor || "") ? vault.pilotColor : "#94a3b8"; // neutro sem escolha
// v0.192: fila de fabricação, progressão e posse de mechas.
// Save antigo (com progresso) mantém todos os mechas nível 10; save novo
// começa com Watcher nível 0 e os outros via diagrama X + fabricação.
vault.craftQueue = Array.isArray(vault.craftQueue) ? vault.craftQueue : [];
// Cada fabricação ganha uid (save antigo inclusive): é o endereço
// da fila pra acelerar com áspero sem modificação.
for (const job of vault.craftQueue)
  if (job && typeof job === "object" && !job.uid) job.uid = nextCraftJobUid();
// Glândulas antigas migram uma vez só pro sistema novo (Ygor
// 2026-12-28): apática nível 1, perfeita nível 2 vira mutagênica,
// mutagênica nível 3 vira evoluída com top sorteado; tipo sorteado
// entre os 8. Persistido no saveVault() logo abaixo.
migrateLegacyGlands(vault);
normalizeMechGlands(vault); // peças aplicadas por mecha (save antigo: vazio)
// Círculos substituem a mecânica antiga dos cristais (Ygor
// 2027-01-02): equipado antigo volta ao estoque, glândula aplicada
// entra nos slots dos elos. Uma vez só, sem perda silenciosa.
normalizeCircles(vault);
migrateLegacyToCircles(vault, MECHS, { returnCrystals,
  glandCapacityForMech, glandMechEffect: GLAND_MECH_EFFECT });
normalizeExtracts(vault); // extratos preparados/ativo (save antigo: zero)
glandBaysOf(vault); // baias de laboratório (save antigo: nenhuma)
vault.unlockedMechBlueprints = Array.isArray(vault.unlockedMechBlueprints) ? vault.unlockedMechBlueprints : [];
{
  const hadProgress = vault.mat > 0 || vault.diag > 0 || vault.unlockedWeapons.length > 0
    || Object.keys(vault.loadouts || {}).length > 0;
  if (!vault.mechProgress || typeof vault.mechProgress !== "object") {
    vault.mechProgress = {};
    for (const id of Object.keys(MECHS))
      vault.mechProgress[id] = hadProgress ? { level: 10, xp: 0 } : { level: 0, xp: 0 };
  }
  if (!Array.isArray(vault.ownedMechs) || !vault.ownedMechs.length)
    vault.ownedMechs = hadProgress ? Object.keys(MECHS) : ["Watcher"];
}
const progressionOf = mechType => vault.mechProgress[mechType] || { level: 0, xp: 0 };
// Último mecha usado volta ao abrir o lobby (Ygor 2026-12-25), se ainda
// for válido/possuído; senão Watcher (ou o primeiro possuído).
const validSelectedMech = mechType =>
  MECHS[mechType] && vault.ownedMechs.includes(mechType) ? mechType
    : vault.ownedMechs.includes("Watcher") ? "Watcher"
    : vault.ownedMechs[0] || "Watcher";
S.selectedMech = validSelectedMech(vault.selectedMech);
vault.selectedMech = S.selectedMech;
function persistSelectedMech() {
  S.selectedMech = validSelectedMech(S.selectedMech);
  vault.selectedMech = S.selectedMech;
  saveVault();
}
const saveVault = () => localStorage.setItem(ACTIVE_SAVE_KEY, JSON.stringify(vault));
// Mundos visitados ("Revisitar mundo"): registro local SEPARADO do
// cofre (Ygor 2026-12-26). Entra ao extrair com 12+ ondas.
const VISITED_KEY = TEST_MODE ? VISITED_WORLDS_KEY + "_testes" : VISITED_WORLDS_KEY;
const loadVisitedWorlds = () => {
  try { return parseVisitedWorlds(localStorage.getItem(VISITED_KEY)); }
  catch { return []; }
};
function recordVisitedWorld(world, wave) {
  const before = loadVisitedWorlds();
  const after = upsertVisitedWorld(before, world, wave);
  if (after.length !== before.length || after[0]?.code !== before[0]?.code) {
    try { localStorage.setItem(VISITED_KEY, JSON.stringify(after)); } catch {}
    return normalizeWorld(world);
  }
  return null;
}
ensureMenuSeen(vault, loadVisitedWorlds().map(w => w.code));
const showWelcome = ensureWelcomeSeen(vault, hadSave);
saveVault(); // persiste a migração dos cristais (cor sorteada uma vez só)
const vaultSnapshot = () => JSON.parse(JSON.stringify({
  mat: vault.mat, biomeMat: vault.biomeMat, diag: vault.diag, wildDiag: vault.wildDiag,
  diagFragments: vault.diagFragments, mobParts: vault.mobParts,
  unlockedWeapons: vault.unlockedWeapons
}));
// Soma os ganhos da expedição ao cofre. Na derrota, Mat e partes se perdem;
// diagramas (fragmentos/modelos) e armas fabricadas vêm junto.
let lastReveal = [];
function revealDiagrams(pending = []) {
  const messages = [];
  for (const item of pending || []) {
    if (item.kind === "wild") vault.wildDiag++;
    else if (item.size) vault.diagFragments[item.size] = (vault.diagFragments[item.size] || 0) + 1;
  }
  for (const size of ["S", "M", "L", "X"]) {
    const needed = Wep.DIAGRAM_FRAGMENTS[size];
    while ((vault.diagFragments[size] || 0) + vault.wildDiag >= needed) {
      const fromFrag = Math.min(vault.diagFragments[size] || 0, needed);
      vault.diagFragments[size] -= fromFrag;
      vault.wildDiag -= needed - fromFrag;
      if (size === "X") {
        // Diagrama X: mecha ou arma exaltada, sorteado entre os travados.
        const lockedMechs = Object.keys(MECHS).filter(id =>
          !vault.ownedMechs.includes(id) && !vault.unlockedMechBlueprints.includes(id));
        const lockedWeapons = Object.values(Wep.WEAPONS).filter(d =>
          d.size === "X" && !vault.unlockedWeapons.includes(d.id));
        const pool = [...lockedMechs.map(id => ({ kind: "mech", id })),
          ...lockedWeapons.map(d => ({ kind: "weapon", id: d.id }))];
        if (!pool.length) { vault.mat += 25; messages.push("Diagrama X completo: +25 Mat"); continue; }
        const pick = pool[Math.floor(Math.random() * pool.length)];
        if (pick.kind === "mech") {
          vault.unlockedMechBlueprints.push(pick.id);
          messages.push(`🔓 Diagrama X revelado: mecha ${pick.id} (fabrique na área de fabricação)`);
        } else {
          vault.unlockedWeapons.push(pick.id);
          messages.push(`🔓 Diagrama X revelado: ${Wep.WEAPONS[pick.id].name} (exaltada)`);
        }
        continue;
      }
      const locked = Object.values(Wep.WEAPONS).filter(d =>
        d.size === size && !vault.unlockedWeapons.includes(d.id));
      if (!locked.length) { vault.mat += 25; messages.push(`Diagrama ${size} completo: +25 Mat`); continue; }
      const def = locked[Math.floor(Math.random() * locked.length)];
      vault.unlockedWeapons.push(def.id);
      messages.push(`🔓 Diagrama revelado: ${def.name} (${SIZE_LABEL[size]})`);
    }
  }
  return messages;
}
function saveInventory(inventory, craftedWeapons = [], defeat = false, pendingDiagrams = [], progression = null) {
  if (!inventory) return;
  if (!defeat) {
    vault.mat += Number(inventory.mat) || 0;
    mergeBiomeMat(vault.biomeMat, inventory.biomeMat);
    vault.diag += Number(inventory.diag) || 0;
    for (const [key, value] of Object.entries(inventory.mobParts || {})) {
      vault.mobParts[key] = (vault.mobParts[key] || 0) + (Number(value) || 0);
    }
    // Pacotes fechados vão pro cofre como estão (abrir/trocar depois);
    // na derrota se perdem junto com Mat e partes.
    vault.packs = normalizePacks([...(vault.packs || []),
      ...normalizePacks(inventory.packs)]);
  }
  vault.wildDiag += Number(inventory.wildDiag) || 0;
  for (const size of ["S", "M", "L", "X"]) {
    vault.diagFragments[size] =
      (vault.diagFragments[size] || 0) + (Number(inventory.diagFragments?.[size]) || 0);
  }
  for (const id of inventory.unlockedWeapons || []) {
    if (Wep.WEAPONS[id] && !vault.unlockedWeapons.includes(id)) {
      vault.unlockedWeapons.push(id);
    }
  }
  const qualities = {
    rude: { crystals: "aspero", glands: "apatica", fruits: "podre" },
    normal: { crystals: "perfeito", glands: "mutagenica", fruits: "perfeito" },
    special: { crystals: "rutilado", glands: "evoluida", fruits: "raro" }
  };
  for (const [origin, count] of Object.entries(inventory.planetary || {})) {
    for (let i = 0; i < (Number(count) || 0); i++) {
      const kind = ["crystals", "glands", "fruits"][Math.random() * 3 | 0];
      const quality = qualities[origin]?.[kind];
      if (!quality) continue;
      // Cristal novo nasce peça única com cor e potências, ainda não
      // revelado: a revelação é um por um ao voltar ao lobby.
      if (kind === "crystals") grantCrystal(vault, quality);
      else if (kind === "glands") grantGland(vault, quality);
      else vault[kind][quality] = (vault[kind][quality] || 0) + 1;
    }
  }
  for (const id of craftedWeapons || []) {
    if (Wep.WEAPONS[id]) {
      vault.arsenal[id] = (vault.arsenal[id] || 0) + 1;
      (vault.weaponCopies[id] ||= []).push(
        { uid: nextCopyUid(vault, id), crystals: [], glands: [], paid: null });
    }
  }
  lastReveal = revealDiagrams(pendingDiagrams);
  if (progression?.mechType && MECHS[progression.mechType]) {
    const cur = progressionOf(progression.mechType);
    if (progression.level > cur.level
      || (progression.level === cur.level && progression.xp > cur.xp))
      vault.mechProgress[progression.mechType] = { level: progression.level, xp: progression.xp };
  }
  saveVault();
}

const mouse = { x: 0, y: 0 };
cv.addEventListener("mousemove", e => { mouse.x = e.clientX; mouse.y = e.clientY; });

const WEAPON_SIZE_COSTS = { small: 2, medium: 3, large: 4, giant: 5 };
const DIAGRAM_SPRITES = { upgrade: "sprites/objects/crate-small.png", weapon: "sprites/objects/crate-medium.png", wild: "sprites/objects/crate-wide.png" };


const ZOOM_MIN = 0.25;
const ZOOM_MAX = 1.5;

window.addEventListener("mbarge_zoom", e => {
  const current = baseZoom ?? zoom;
  baseZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, current * e.detail));
});

function updateZoom(dt) {
  if (baseZoom === null) baseZoom = zoom;
  const me = typeof myP === "function" ? myP() : null;
  const target = Math.min(ZOOM_MAX * 1.5,
    baseZoom * (me?.mode === "pilot" ? 1.5 : 1));
  zoom += (target - zoom) * Math.min(1, dt * 4);
  if (Math.abs(target - zoom) < 0.0005) zoom = target;
  window.__mbarge_zoom = zoom;
}

// ===================== CONTEXTO COMPARTILHADO COM WORLD.JS =====================
function getGameCtx() {
  return {
    G, S, MAP,
    Fish, Wep, MECHS, UPG,
    Net,
    blocked, fixPos, pushOut, move,
    mechWidth,
    fx, say, extracted, showEnd, saveInventory,
    genRoomCode: length => genCode(length),
    // Subgrupo que extraiu sai do roster da sala; grupo inteiro
    // (mode "all") mantém sala/roster pra voltar junto pro lobby.
    onExtractionGroup: (leavingIds, stayingIds, mode) => {
      if (mode !== "subset") return;
      S.roster = S.roster.filter(item => !leavingIds.includes(item.id));
      syncRoster();
    },
    leafBurst: (deco, broke) => spawnLeaves(FALLING_LEAVES, deco, { broke }),
    onNewMap: (seed, biome, travel) => {
      MAP = generateMap(BASE, G.players.length, seed, biome);
      preloadPhase(MAP);
      G.barges = MAP.bases.map(base => ({ x: base.barge.x, y: base.barge.y,
        hp: Math.min(G.barges[0]?.hp ?? 5000, 5000 + 500 * (G.lvl.barge || 0)), maxHp: 5000 + 500 * (G.lvl.barge || 0), w: 6, d: 8, novelty: !!G.barges[0]?.novelty, cd: 0,
        shield: G.barges[0]?.shield ?? 1000, maxShield: 1000, shieldCd: G.barges[0]?.shieldCd || 0 }));
      G.players.forEach((player, index) => {
        const spawn = MAP.bases[Math.floor(index / 4) % MAP.bases.length].spawns[index % 4];
        player.mode = travel ? "pilot" : "mecha"; player.x = spawn.x; player.y = spawn.y;
        player.pilot.x = spawn.x; player.pilot.y = spawn.y;
      });
      log(`🗺️ Novo bioma: ${MAP.biomeName}`, "#7dd3fc");
    },
    EDGES, PW, MW, PMAX
  };
}

// ===================== IMAGENS E PINTURA =====================
const IMG = new Map();

function img(file) {
  if (!IMG.has(file)) {
    const image = new Image();
    image.src = encodeURI(spriteUrl(file));
    IMG.set(file, image);
  }
  const image = IMG.get(file);
  return image.complete && image.naturalWidth ? image : null;
}

// Pré-carregamento progressivo (tempo ocioso) reaproveitando o cache img():
// lobby ao abrir, fase a cada mapa novo. Listas derivadas das definições
// em js/preload.js. Fundo do lobby continua gerado na hora com seed nova —
// pré-carregar as camadas de planeta só aquece o cache do navegador.
const preloadQueue = createPreloadQueue({ load: path => img(path), batch: 6 });
let lobbyPreloaded = false;
function preloadLobby() {
  if (lobbyPreloaded) return;
  lobbyPreloaded = true;
  const { critical, background } = lobbyPreloadPaths({ mechs: MECHS, weapons: Wep.WEAPONS });
  preloadQueue.add(critical, background);
  // Ícones de skill são data-URI embutidos: decodifica antes de aparecerem.
  try {
    for (const icon of Object.values(SKILL_ICONS)) {
      const image = new Image();
      image.src = icon.url;
      image.decode?.().catch(() => {});
    }
  } catch {}
}
function preloadPhase(map) {
  if (!map) return;
  const { tiles, actors, effects } = phasePreloadPaths({ map, weapons: Wep.WEAPONS, fishPrefix: FISH });
  preloadQueue.add(tiles, actors, effects);
  preloadSounds();
}

function normalizePaintColors(colors) {
  return Object.fromEntries(PAINT_KEYS.map(region => {
    const value = colors?.[region];
    return [region, typeof value === "string" && Object.hasOwn(PAINT_COLORS, value) ? value : "original"];
  }));
}

function readVaultPaint() {
  const unlocked = Object.fromEntries(PAINT_KEYS.map(region => [
    region, vault.paint?.unlocked?.[region] === true
  ]));
  const colors = normalizePaintColors(vault.paint?.colors);
  for (const region of PAINT_KEYS) {
    if (!unlocked[region]) colors[region] = "original";
  }
  // Pacotes comprados são permanentes (igual aos do piloto). Recuperação:
  // uma cor de pacote extra já aplicada só pôde ser escolhida com o
  // pacote comprado, então ela prova a posse mesmo se um save antigo
  // perdeu a lista de pacotes — sem inventar compra nova.
  const packs = new Set((Array.isArray(vault.paint?.packs) ? vault.paint.packs : [])
    .filter(packId => packId !== "base" && Object.hasOwn(PAINT_PACKS, packId)));
  for (const color of Object.values(vault.paint?.colors || {})) {
    for (const [packId, pack] of Object.entries(PAINT_PACKS)) {
      if (packId !== "base" && Object.hasOwn(pack.colors, color)) packs.add(packId);
    }
  }
  return { unlocked, colors, packs: [...packs] };
}

function getPaintedMechSprite(image, path, colors, report) {
  const active = PAINT_KEYS.filter(region => Object.hasOwn(PAINT_COLORS, colors?.[region]));
  if (!active.length) {
    report?.("");
    return image;
  }

  const key = `${path}|${PAINT_KEYS.map(region => colors[region]).join("|")}`;
  if (PAINT_CACHE.has(key)) {
    const cached = PAINT_CACHE.get(key);
    PAINT_CACHE.delete(key);
    PAINT_CACHE.set(key, cached);
    report?.(cached.issue);
    return cached.sprite;
  }

  // Máscaras corrigidas embutidas como texto (SVG com PNG em base64, igual à barcaça):
  // a rota de envio só aceita UTF-8, então o .mask.png binário não subiria.
  const EMBEDDED_MASKS = {
    "sprites/actors/mechs/Ace Front.png": "sprites/actors/mechs/Ace Front.mask.svg",
    "sprites/actors/mechs/Ace Back.png": "sprites/actors/mechs/Ace Back.mask.svg"
  };
  const maskPath = EMBEDDED_MASKS[path] || path.replace(/\.png$/i, ".mask.png");
  const mask = img(maskPath);
  if (!mask) {
    report?.(IMG.get(maskPath)?.complete
      ? "Não foi possível preparar a pintura desta vista."
      : "Preparando a pintura…");
    return image;
  }
  if (mask.naturalWidth !== image.naturalWidth || mask.naturalHeight !== image.naturalHeight) {
    report?.("Não foi possível preparar a pintura desta vista.");
    return image;
  }

  const painted = document.createElement("canvas");
  const maskCanvas = document.createElement("canvas");
  painted.width = maskCanvas.width = image.naturalWidth;
  painted.height = maskCanvas.height = image.naturalHeight;

  const paintCtx = painted.getContext("2d", { willReadFrequently: true });
  const maskCtx = maskCanvas.getContext("2d", { willReadFrequently: true });
  if (!paintCtx || !maskCtx) {
    report?.("Não foi possível preparar a pintura no navegador.");
    return image;
  }

  const palette = Array(3).fill(null);
  for (const region of active) {
    const channel = PAINT_REGIONS[region].mask.indexOf(255);
    palette[channel] = { region, color: PAINT_COLORS[colors[region]] };
  }

  const found = new Set();
  let sprite = image;
  let issue = "";
  try {
    paintCtx.drawImage(image, 0, 0);
    maskCtx.drawImage(mask, 0, 0);
    const pixels = paintCtx.getImageData(0, 0, painted.width, painted.height);
    const maskData = maskCtx.getImageData(0, 0, painted.width, painted.height).data;
    const data = pixels.data;

    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3] || !maskData[i + 3]) continue;
      const r = maskData[i], g = maskData[i + 1], b = maskData[i + 2];
      const channel = r >= 32 && r >= 2 * Math.max(g, b) ? 0
        : g >= 32 && g >= 2 * Math.max(r, b) ? 1
        : b >= 32 && b >= 2 * Math.max(r, g) ? 2 : -1;
      const paint = palette[channel];
      if (!paint) continue;
      found.add(paint.region);

      const brightness = Math.max(data[i], data[i + 1], data[i + 2]) / 255;
      const strength = maskData[i + 3] / 255;
      for (let c = 0; c < 3; c++) {
        const tinted = paint.color[c] * brightness;
        data[i + c] += (tinted - data[i + c]) * strength;
      }
    }
    if (found.size) {
      paintCtx.putImageData(pixels, 0, 0);
      sprite = painted;
    }
    const missing = active.filter(region => !found.has(region));
    for (const region of missing) {
      const warnKey = `${path}|${region}`;
      if (PAINT_MISSING_WARNED.has(warnKey)) continue;
      PAINT_MISSING_WARNED.add(warnKey);
      console.warn(`Pintura: região ${PAINT_REGIONS[region].label} ausente na máscara de ${path}.`);
    }
  } catch (error) {
    issue = "Não foi possível preparar a pintura desta vista.";
    console.warn("Não foi possível aplicar a máscara:", path, error);
  }

  PAINT_CACHE.set(key, { sprite, issue });
  if (PAINT_CACHE.size > PAINT_CACHE_MAX) PAINT_CACHE.delete(PAINT_CACHE.keys().next().value);
  report?.(issue);
  return sprite;
}

function setupPaintPreview(panel) {
  const style = document.createElement("style");
  style.textContent = `
    #lobby > .box:has(#mech-paint-layout) { width: min(860px, 94vw); min-width: 0; }
    #mech-paint { min-inline-size: 0; }
    /* PC: coluna de pintura compacta, área do mecha bem maior. */
    #mech-paint-layout { display: grid; grid-template-columns: minmax(230px, 0.85fr) minmax(0, 1.6fr); gap: 12px; align-items: start; }
    #mech-paint-controls { display: grid; gap: 8px; min-width: 0; }
    #mech-paint-controls .paint-region { display: grid; gap: 6px; min-width: 0; }
    #mech-paint-controls button[data-paint-pick] { width: 100%; min-width: 0; }
    #mech-paint-controls button { white-space: normal; }
    #mech-paint-controls button[hidden] { display: none; }
    #mech-paint-preview {
      display: grid; gap: 6px; min-width: 0; margin: 0; padding: 10px;
      border: 1px solid #334155; border-radius: 10px;
      background: radial-gradient(ellipse at center, #1e3a50, #0b1220 75%);
      text-align: center;
    }
    #mech-paint-preview canvas { display: block; width: 100%; height: auto; max-width: 460px; margin: 0 auto; touch-action: auto; }
    #mech-paint-preview-note { margin: 0; color: #fde68a; font-size: 12px; overflow-wrap: anywhere; }
    #mech-paint-preview-note[hidden] { display: none; }
    @media (max-width: 540px) {
      #mech-paint-layout { grid-template-columns: minmax(0, 1fr); }
      #mech-paint-preview { grid-row: 1; }
      #mech-paint-preview canvas { max-width: 190px; }
    }
  `;
  document.head.appendChild(style);

  const layout = document.createElement("div");
  layout.id = "mech-paint-layout";
  const controls = document.createElement("div");
  controls.id = "mech-paint-controls";
  const figure = document.createElement("figure");
  figure.id = "mech-paint-preview";
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 380;
  canvas.setAttribute("aria-hidden", "true");
  const previewCtx = canvas.getContext("2d");

  const sizeNote = document.createElement("p");
  sizeNote.id = "mech-paint-size";
  sizeNote.style.cssText = "margin:0;color:#93c5fd;font-size:13px;font-weight:700";
  const note = document.createElement("p");
  note.id = "mech-paint-preview-note";
  note.hidden = true;
  function report(message) {
    if (note.textContent !== message) note.textContent = message;
    note.hidden = !message;
  }

  figure.append(canvas, sizeNote, note);
  layout.append(controls, figure);
  for (const card of panel.querySelectorAll("[data-paint-region]")) controls.appendChild(card);
  panel.insertBefore(layout, $("mech-paint-status"));

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  // A prévia gira pelas 4 vistas diagonais SEM mostrar nome do mecha nem
  // direção (Ygor 2026-12-24) — nome continua só no seletor de mecha.
  const poses = [
    { side: "back", flip: false },
    { side: "front", flip: false },
    { side: "front", flip: true },
    { side: "back", flip: true }
  ];
  const poseMs = 1000;
  let colors = normalizePaintColors();
  let raf = 0, visible = false, startedAt = null, lastDraw = -Infinity;

  function draw(now) {
    raf = 0;
    if (!visible) return;
    if (now - lastDraw >= 32) {
      startedAt ??= now;
      lastDraw = now;
      const selected = $("sel-mech")?.value;
      const type = Object.hasOwn(MECHS, selected) ? selected : "Watcher";
      const mech = MECHS[type];
      const index = reducedMotion.matches ? 1 : Math.floor((now - startedAt) / poseMs) % poses.length;
      const pose = poses[index];

      const frontImage = img(mech.sprites.front);
      const backImage = img(mech.sprites.back);
      const path = mech.sprites[pose.side];
      const image = img(path);
      const refPath = mech.sprites[pose.side === "front" ? "back" : "front"];
      const refImage = pose.side === "front" ? backImage : frontImage;
      previewCtx.clearRect(0, 0, canvas.width, canvas.height);
      // Chão quadriculado isométrico marcando o footprint real do mecha
      // (1x1, 2x2, 3x3): cada quadradinho é 1 tile do jogo.
      const fp = mech.size || { w: 1, h: 1 };
      const sizeText = `Tamanho no chão: ${fp.w}×${fp.h}`;
      if (sizeNote.textContent !== sizeText) sizeNote.textContent = sizeText;
      const visibleW = 190;
      const tileW = visibleW / Math.max(1, fp.w), tileH = tileW / 2;
      const floorCx = canvas.width / 2, floorCy = canvas.height * 0.78;
      for (let gy = 0; gy < fp.h; gy++) for (let gx = 0; gx < fp.w; gx++) {
        const cx = floorCx + (gx - gy) * tileW / 2
          - (fp.w - fp.h) * tileW / 4;
        const cy = floorCy + (gx + gy - (fp.w + fp.h - 2) / 2) * tileH / 2;
        previewCtx.beginPath();
        previewCtx.moveTo(cx, cy - tileH / 2);
        previewCtx.lineTo(cx + tileW / 2, cy);
        previewCtx.lineTo(cx, cy + tileH / 2);
        previewCtx.lineTo(cx - tileW / 2, cy);
        previewCtx.closePath();
        previewCtx.fillStyle = (gx + gy) % 2
          ? "rgba(56,189,248,0.20)" : "rgba(226,232,240,0.16)";
        previewCtx.fill();
        previewCtx.strokeStyle = "rgba(125,211,252,0.55)";
        previewCtx.stroke();
      }
      if (image) {
        const sprite = getPaintedMechSprite(image, path, colors, report);
        // Mesmo fator de escala nas duas vistas (bbox alpha do par
        // frente/costas): o mecha não muda de tamanho ao girar a prévia.
        // A vista mais larga ocupa o footprint e senta no quadriculado.
        const box = spriteBox(image, path);
        const refBox = refImage ? spriteBox(refImage, refPath) : null;
        const { canvas: spriteSize } =
          previewDrawSize({ box, refBox, targetVisibleW: visibleW });
        previewCtx.save();
        previewCtx.translate(floorCx, floorCy + tileH * 0.35);
        if (pose.flip) previewCtx.scale(-1, 1);
        previewCtx.drawImage(sprite, -spriteSize * box.cx,
          -spriteSize * box.bottom, spriteSize, spriteSize);
        previewCtx.restore();
      } else {
        const filename = path.split("/").pop();
        report(IMG.get(path)?.complete ? `Sprite não carregado: ${filename}.` : `Carregando ${filename}…`);
      }
    }
    raf = requestAnimationFrame(draw);
  }

  if (previewCtx) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) {
        startedAt = null;
        lastDraw = -Infinity;
        raf = requestAnimationFrame(draw);
      } else if (!visible && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    observer.observe(figure);
  } else {
    report("Prévia indisponível");
  }

  return {
    setColors(nextColors) {
      colors = nextColors;
      lastDraw = -Infinity;
    }
  };
}

function packColorStrip(colors) {
  const step = 100 / colors.length;
  const stops = colors.map((color, index) =>
    `${color} ${index * step}% ${(index + 1) * step}%`).join(",");
  return `<span class="pack-colors" style="background:linear-gradient(90deg,${stops})"></span>`;
}


// Seletor de cores próprio em grade: o <select> nativo no Android abre a lista
// do sistema sem mostrar cor nenhuma (quadradinhos brancos "Cor 1..16").
function openColorPicker({ title, groups, current, original = false, onPick }) {
  document.getElementById("color-picker")?.remove();
  const ov = document.createElement("div");
  ov.id = "color-picker";
  ov.className = "ov";
  const cell = (value, bg, label) =>
    `<button type="button" class="cp-color${value === current ? " sel" : ""}" data-cp-value="${value}" title="${label}" aria-label="${label}" style="background:${bg}">${value === current ? "✓" : ""}</button>`;
  ov.innerHTML = `<div class="box"><h2>${title}</h2>` +
    (original ? `<button type="button" class="cp-color cp-original${current === "original" ? " sel" : ""}" data-cp-value="original">Original${current === "original" ? " ✓" : ""}</button>` : "") +
    groups.map(group => `<p class="cp-pack">${group.name}</p><div class="cp-grid">` +
      group.colors.map(c => cell(c.value, c.bg, c.label)).join("") + "</div>").join("") +
    `<button type="button" data-cp-close>Fechar</button></div>`;
  ov.querySelector("[data-detail-slots]")?.append(copySlotsEl(mechType, def, copy));
  const close = () => ov.remove();
  ov.querySelector("[data-detail-help]").onclick = () => openMenuHelp("arsenal");
  ov.addEventListener("click", event => {
    if (event.target === ov || event.target.closest("[data-cp-close]")) return close();
    const value = event.target.closest("[data-cp-value]")?.dataset.cpValue;
    if (value == null) return;
    close();
    onPick(value);
  });
  document.body.appendChild(ov);
}

function bindPaintLobby() {
  const panel = $("mech-paint");
  if (!panel) return;

  const status = $("mech-paint-status");
  const formatMat = new Intl.NumberFormat("pt-BR");
  const preview = setupPaintPreview(panel);

  function refresh(message = "A pintura usa os materiais do seu Cofre.") {
    const paint = readVaultPaint();
    preview.setColors(paint.colors);
    const _vm = $("v-mat"); if (_vm) _vm.textContent = vault.mat;

    for (const region of PAINT_KEYS) {
      const pick = panel.querySelector(`[data-paint-pick="${region}"]`);
      const current = paint.colors[region];
      const button = panel.querySelector(`[data-paint-buy="${region}"]`);
      const { cost } = PAINT_REGIONS[region];
      const unlocked = paint.unlocked[region];
      pick.textContent = current === "original" ? "Original ▾" : `${current.replaceAll("_", " ")} ▾`;
      const swatch = panel.querySelector(`[data-paint-swatch="${region}"]`);
      if (swatch) {
        swatch.style.background = current === "original" ? "" : `rgb(${PAINT_COLORS[current].join(",")})`;
        swatch.disabled = !unlocked;
      }
      pick.disabled = !unlocked;
      button.textContent = `Desbloquear — ${formatMat.format(cost)} Mat`;
      button.hidden = unlocked;
      button.disabled = unlocked || !Number.isFinite(vault.mat) || vault.mat < cost;
      button.title = !unlocked && button.disabled ? "Materiais insuficientes no Cofre" : "";
    }
    // Pacote já comprado aparece liberado, sem preço.
    if (typeof packsRow !== "undefined" && packsRow) {
      const ownedPacks = new Set(paint.packs || []);
      for (const button of packsRow.querySelectorAll("[data-pack-buy]")) {
        const pack = PAINT_PACKS[button.dataset.packBuy];
        const owned = ownedPacks.has(button.dataset.packBuy);
        button.classList.toggle("owned", owned);
        button.disabled = owned;
        button.innerHTML = owned
          ? `🎨 ${pack.name} — liberado ✓${packColorStrip(Object.values(pack.colors).map(rgb => `rgb(${rgb.join(",")})`))}`
          : `🎨 ${pack.name} — ${pack.cost} Mat${packColorStrip(Object.values(pack.colors).map(rgb => `rgb(${rgb.join(",")})`))}`;
      }
    }
    status.textContent = message;
  }

  function commit(paint, cost, message, syncColor) {
    const previousPaint = vault.paint;
    const previousMat = vault.mat;
    // Preserva packs e qualquer outro campo já salvo: escolher cor ou
    // desbloquear região nunca apaga pacote comprado.
    vault.paint = { ...previousPaint, ...paint,
      packs: [...(paint.packs ?? previousPaint?.packs ?? [])] };
    vault.mat -= cost;

    try {
      saveVault();
    } catch (error) {
      vault.mat = previousMat;
      vault.paint = previousPaint;
      refresh("Não foi possível salvar a pintura. Nenhum material foi gasto.");
      console.warn("Falha ao salvar a pintura.", error);
      return;
    }
    refresh(message);
    if (syncColor && S.online && !S.isHost) sendMechChoice();
  }

  const packsRow = document.createElement("div");
  packsRow.className = "row";
  packsRow.innerHTML = Object.entries(PAINT_PACKS)
    .filter(([, pack]) => pack.cost > 0)
    .map(([packId, pack]) =>
      `<button data-pack-buy="${packId}">🎨 ${pack.name} — ${pack.cost} Mat${packColorStrip(Object.values(pack.colors).map(rgb => `rgb(${rgb.join(",")})`))}</button>`).join("");
  panel.appendChild(packsRow);

  panel.addEventListener("click", event => {
    const packId = event.target.closest("button[data-pack-buy]")?.dataset.packBuy;
    if (packId && PAINT_PACKS[packId]) {
      const owned = new Set(readVaultPaint().packs);
      if (owned.has(packId)) return;
      if (vault.mat < PAINT_PACKS[packId].cost) {
        refresh("Materiais insuficientes no Cofre.");
        return;
      }
      vault.paint = { ...vault.paint, packs: [...owned, packId] };
      vault.mat -= PAINT_PACKS[packId].cost;
      saveVault();
      refresh(`🎨 Pacote ${PAINT_PACKS[packId].name} desbloqueado: +16 cores!`);
      return;
    }
    // Quadrado colorido e dropdown abrem o mesmo seletor.
    const pickRegion = event.target.closest("button[data-paint-pick]")?.dataset.paintPick
      || event.target.closest("button[data-paint-swatch]")?.dataset.paintSwatch;
    if (PAINT_KEYS.includes(pickRegion)) {
      const paint = readVaultPaint();
      if (!paint.unlocked[pickRegion]) return;
      const ownedPacks = new Set(["base", ...readVaultPaint().packs]);
      openColorPicker({
        title: `Cor — ${PAINT_REGIONS[pickRegion].label}`,
        original: true,
        current: paint.colors[pickRegion],
        groups: Object.entries(PAINT_PACKS)
          .filter(([packId]) => ownedPacks.has(packId))
          .map(([, pack]) => ({ name: pack.name, colors: Object.entries(pack.colors).map(([color, rgb]) =>
            ({ value: color, bg: `rgb(${rgb.join(",")})`, label: color.replaceAll("_", " ") })) })),
        onPick: color => {
          if (color !== "original" && !Object.hasOwn(PAINT_COLORS, color)) return refresh();
          const next = readVaultPaint();
          next.colors[pickRegion] = color;
          commit(next, 0, `${PAINT_REGIONS[pickRegion].label}: cor salva.`, true);
        }
      });
      return;
    }
    const region = event.target.closest("button[data-paint-buy]")?.dataset.paintBuy;
    if (!PAINT_KEYS.includes(region)) return;
    const { cost, label } = PAINT_REGIONS[region];
    const paint = readVaultPaint();
    if (paint.unlocked[region]) return;
    if (!Number.isFinite(vault.mat) || vault.mat < cost) {
      refresh("Materiais insuficientes no Cofre.");
      return;
    }
    paint.unlocked[region] = true;
    commit(paint, cost, `${label}: pintura desbloqueada.`, false);
  });

  refresh();
}

// ===================== CÂMERA ISO =====================
const camView = () => ({
  camX: cam.x, camY: cam.y, camZ: cam.z || 0, zoom, rot: camRot(),
  viewW: cv.width, viewH: cv.height, iso: ISO
});
function w2s(x, y, z = 0) {
  return worldToScreen(x, y, z, camView());
}
// ws com nível explícito: entidade na caverna/teto desenha na superfície
// dela (tLevel/gz do pack), não no chão mais baixo da célula.
const ws = (x, y, z = 0, level = null) =>
  w2s(x, y, z + (level != null ? level : MAP.gz(x, y)));

function s2w(sx, sy) {
  return screenToWorld(sx, sy, camView());
}

// ===================== COFRE / ARSENAL =====================
const SIZE_LABEL = { P: "Pistola", S: "P", M: "M", L: "G", X: "X" };
const PART_LABEL = Object.fromEntries(Wep.MOB_PARTS.map(part => [part.id, part.name]));
const COLOR_LABEL = { pink: "rosa", red: "vermelho", blue: "azul", green: "verde", orange: "laranja" };
let vaultConfigIndex = 0;
let termConfigIndex = 0;

// Texto dos encaixes da config. Config com compositions (Skipper A:
// 2×M ou 1×G) não tem slots/weaponSize no topo — ler direto quebrava
// a abertura do Inventário/Arsenal com o Skipper selecionado.
function configSlotsText(config) {
  const sizes = comp => (comp.weaponSize || [])
    .map(size => SIZE_LABEL[size] || size).join("/");
  if (config.slots != null && !Array.isArray(config.compositions))
    return `${config.slots} slots ${sizes(config)}`.trim();
  return Wep.configCompositions(config)
    .map(comp => `${comp.slots} slot${comp.slots === 1 ? "" : "s"} ${sizes(comp)}`.trim())
    .join(" ou ");
}

function mechLoadouts(mechType) {
  const configs = MECHS[mechType].configs;
  if (!Array.isArray(vault.loadouts[mechType])) vault.loadouts[mechType] = [];
  configs.forEach((_, index) => {
    if (!Array.isArray(vault.loadouts[mechType][index])) vault.loadouts[mechType][index] = [];
  });
  return vault.loadouts[mechType];
}
const loadoutIds = loadout => (loadout || []).map(entry =>
  typeof entry === "string" ? entry : entry?.id).filter(Boolean);
// Posições fixas da montagem: quantas colunas desenhar (a maior
// composição da config, ou até a última posição ocupada).
const configPositionCount = (config, loadout) => Math.max(0,
  ...Wep.configCompositions(config).map(comp => comp.slots || 0),
  ...(loadout || []).map((entry, at) => loadoutSlotOf(entry, at) + 1));
const entryAtSlot = (loadout, slot) => (loadout || [])
  .find((entry, at) => loadoutSlotOf(entry, at) === slot) || null;
const equippedCount = (mechType, weaponId) =>
  mechLoadouts(mechType).flat().filter(entry => entry?.id === weaponId).length;
const freeCopies = (mechType, weaponId) =>
  (vault.weaponCopies[weaponId] || [])
    .filter(copy => !copyEquippedAt(vault, copy.uid)).length;

// Gráfico da arma (def.sprite); melee/sem sprite cai num ícone de reserva.
function weaponIcon(def) {
  if (def?.sprite) {
    const img = document.createElement("img");
    img.className = "weapon-icon";
    img.src = def.sprite;
    img.alt = def.name;
    img.onerror = () => img.replaceWith(weaponIcon(null));
    return img;
  }
  const span = document.createElement("span");
  span.className = "weapon-icon weapon-icon-fallback";
  span.innerHTML = catIcon(def?.kind === "melee" ? "melee" : "tiro", "22px");
  return span;
}

// Atributos um por linha: ÚNICA fonte pras três telas — arsenal
// (weaponStatsEl), fabricação (weaponStatsEl) e terminal
// (weaponStatsText, que junta estas linhas). Retorno do arremesso
// (volta/não volta) sai daqui nos três lugares.
function weaponStatsLines(def) {
  const angle = Wep.weaponAngleDeg(def);
  if (def.kind === "melee") return [
    `Dano ${def.dmg}`,
    `Tipo ${Wep.meleeTypeOf(def)?.name || "—"} • Tamanho ${def.size} (${Wep.MELEE_SIZES[def.size] || def.size})`,
    `Facção fabricante: ${Wep.MELEE_FACTIONS[def.faction] || "—"}`,
    `Alcance ${def.reach}`,
    `Arco de ataque ${Wep.attackArcDeg(def)}°`,
    `🛡️ Defende ${def.guardPct ?? 50}% • Ângulo de aparo ${Wep.parryArcDeg(def)}°`,
    ...(def.distPct ? [`Dano por área: perto ${def.distPct[0]}% • meio ${def.distPct[1]}% • longe ${def.distPct[2]}%`] : []),
    ...(def.guardAngles ? [`Guarda: parado ${def.guardAngles.still}° • andando ${def.guardAngles.walking}° • em guarda andando ${def.guardAngles.guardWalking}°`] : []),
    ...(() => {
      const labels = { base: "base", heavy: "pesado", rising: "subindo",
        falling: "caindo", running: "correndo" };
      const parts = Object.entries(labels)
        .filter(([key]) => def.sequences?.[key]?.length)
        .map(([key, label]) => `${label} ${def.sequences[key].length}`);
      return parts.length > 1 || (def.sequence?.length > 1)
        ? [`Sequências de golpes: ${parts.join(" • ") || `base ${def.sequence.length}`}`] : [];
    })(),
    ...(def.throwable?.enabled ? [`🗡️ Arremessável (${def.throwable.returns ? "volta pra mão" : "não volta: " + def.throwable.onNoReturn})`] : []),
    ...(def.guardReflectPct ? [`↩️ Reflete ${def.guardReflectPct}% do defendido`] : []),
    ...(Wep.mechsWithAffinity(def).length
      ? [`⭐ Afinidade (+${Math.round(Wep.MELEE_AFFINITY_BONUS * 100)}% dano): ${Wep.mechsWithAffinity(def).join(", ")}`] : [])
  ];
  const dmg = def.type === "spread"
    ? `Dano ${def.dmg}×${def.count} projéteis (${def.dmg * def.count} se acertar tudo)`
    : `Dano ${def.dmg}`;
  return [
    dmg,
    `Cone de precisão ${angle}°`,
    `Cadência ${def.fireRate}s`,
    `Pente ${def.magSize}`,
    ...(def.aoe ? [`Área ${def.aoe}`] : []),
    ...(def.pierce ? [`Perfura ${def.pierce}`] : [])
  ];
}
function weaponStatsEl(def) {
  const box = document.createElement("div");
  box.className = "weapon-stats";
  for (const line of weaponStatsLines(def)) {
    const row = document.createElement("div");
    row.textContent = line;
    box.append(row);
  }
  return box;
}
// Contador de cópias disponível/total (4/4 → 3/4 ao equipar).
function copyCounterBadge(owned, equipped) {
  const badge = document.createElement("span");
  badge.className = "weapon-count";
  badge.textContent = copyCounter(owned, equipped).text;
  badge.title = "Cópias disponíveis / total";
  return badge;
}
// Ícone em quadrinho com o contador no canto.
function weaponIconBox(def, owned, equipped) {
  const box = document.createElement("span");
  box.className = "weapon-icon-box";
  box.append(weaponIcon(def), copyCounterBadge(owned, equipped));
  return box;
}
// Blueprint 3D (fabricação): folha azul, nome grande no centro em
// cima, arma de lado em linhas brancas, tipo embaixo. Só a arma
// selecionada monta o canvas 3D (um renderer reaproveitado).
const weaponTypeLabel = def => def.kind === "melee" ? "CORPO A CORPO"
  : { P: "PISTOLA", S: "PISTOLA", M: "ARMA MÉDIA", L: "ARMA GRANDE", X: "ARMA EXALTADA" }[def.size] || "ARMA";

// Espaços de cristal da arma seguem a capacidade do tamanho
// (Ygor 2026-12-27: pequena 1, média 2, grande 3, exaltada 0 — usa
// os do mecha). Círculo de glândula SÓ em arma corpo a corpo
// (Ygor 2026-12-28): arma de tiro não encaixa glândula. Cópia
// antiga de tiro que já tinha glândula continua mostrando a dela
// (dado existente não some), só não oferece espaço vazio.
// Vazio = contorno tracejado; ocupado = preenchido na cor do cristal.
// Cópia antiga com mais cristais que a capacidade mostra todos os
// que já estão aplicados (nunca esconde melhoramento existente).
const CRYSTAL_SLOT_COLORS = {
  vermelho: "#e11d48", azul: "#2563eb", amarelo: "#eab308",
  verde: "#16a34a", roxo: "#9333ea", laranja: "#ea580c",
  opala: "#f0abfc", obsidiana: "#232733", opaco: "#6b7280", agata: "#d97706",
  aspero: "#9aa3b2", perfeito: "#38bdf8", rutilado: "#a855f7"
};
const CRYSTAL_SLOT_LABEL = { aspero: "áspero", perfeito: "perfeito", rutilado: "rutilado" };
function crystalSlotsEl(def, crystals = [], glands = [], opts = {}) {
  const capacity = weaponCrystalCapacity(def);
  const row = document.createElement("div");
  row.className = "crystal-slots";
  const melee = def.kind === "melee";
  row.title = capacity > 0
    ? `Espaços pra cristal (${capacity})${melee ? " e glândula (1)" : ""}`
    : `Sem espaço de cristal próprio (usa os do mecha)${melee ? " • glândula (1)" : ""}`;
  const update = (nextCrystals = [], nextGlands = []) => {
    row.replaceChildren();
    const shown = Math.max(capacity, nextCrystals.length);
    for (let i = 0; i < shown; i++) {
      const crystal = nextCrystals[i];
      const slot = document.createElement(opts.onCrystalSlot ? "button" : "span");
      if (opts.onCrystalSlot) slot.type = "button";
      const quality = typeof crystal === "string" ? crystal : crystal?.quality;
      const color = typeof crystal === "object" ? crystal?.color : null;
      slot.className = "crystal-slot" + (crystal ? " filled" : "")
        + (opts.onCrystalSlot ? " clickable" : "");
      slot.dataset.crystalSlot = crystal ? "filled" : "empty";
      if (crystal) {
        slot.style.background = CRYSTAL_SLOT_COLORS[color]
          || CRYSTAL_SLOT_COLORS[quality] || "#38bdf8";
        // Cristalzinho desenhado dentro do espacinho (Ygor
        // 2026-12-28): visual, sem texto explicativo.
        if (typeof crystal === "object" && crystal.color)
          slot.innerHTML = `<span class="crystal-slot-art">${crystalSvg(normalizeCrystal(crystal, vault), { width: 15, floating: false })}</span>`;
        slot.title = crystal && typeof crystal === "object"
          ? crystalLabel(normalizeCrystal(crystal, vault))
          : `Cristal ${CRYSTAL_SLOT_LABEL[quality] || quality || ""}${color ? " " + color : ""}`;
        slot.setAttribute("aria-label", slot.title);
      } else {
        slot.title = "Espaço de cristal vazio — toque pra colocar";
        slot.setAttribute("aria-label", slot.title);
      }
      if (opts.onCrystalSlot)
        slot.onclick = event => { event.stopPropagation(); opts.onCrystalSlot(crystal || null, i); };
      row.append(slot);
    }
    if (melee || nextGlands[0]) {
      const gland = document.createElement(opts.onGlandSlot ? "button" : "span");
      if (opts.onGlandSlot) gland.type = "button";
      gland.className = "gland-slot" + (nextGlands[0] ? " filled" : "")
        + (opts.onGlandSlot ? " clickable" : "");
      gland.dataset.glandSlot = nextGlands[0] ? "filled" : "empty";
      gland.title = nextGlands[0] ? `Glândula ${glandLabel(nextGlands[0])}` : "Espaço de glândula vazio";
      gland.setAttribute("aria-label", gland.title);
      if (opts.onGlandSlot)
        gland.onclick = event => { event.stopPropagation(); opts.onGlandSlot(nextGlands[0] || null); };
      row.append(gland);
    }
  };
  update(crystals, glands);
  return { row, update };
}
function blueprintEl(def) {
  const sheet = document.createElement("div");
  sheet.className = "weapon-blueprint";
  const name = document.createElement("div");
  name.className = "weapon-blueprint-name";
  name.textContent = def.name.toUpperCase();
  // Nome sempre numa fileira só (Ygor 2026-12-28: "Mag/num M"
  // quebrava): fonte encolhe conforme o comprimento do nome.
  name.style.setProperty("--chars", String(Math.max(6, def.name.length)));
  const stage = document.createElement("div");
  stage.className = "weapon-3d-stage";
  stage.append(weaponIcon(def)); // sprite até selecionar / se o 3D falhar
  const type = document.createElement("div");
  type.className = "weapon-blueprint-type";
  type.textContent = weaponTypeLabel(def);
  const slots = crystalSlotsEl(def);
  sheet.append(name, stage, type, slots.row);
  sheet.title = "Diagrama da arma";
  // Diagrama em linhas brancas pra toda arma com modelo, sem
  // precisar tocar (Ygor 2026-12-28).
  queueMicrotask(() => weaponBlueprintImage(def).then(url => {
    if (!url || !stage.isConnected) return;
    const img = document.createElement("img");
    img.className = "weapon-blueprint-img";
    img.alt = `Diagrama: ${def.name}`;
    img.src = url;
    stage.replaceChildren(img);
  }));
  return { sheet, stage, slots };
}
function spinStageEl(def) {
  const stage = document.createElement("div");
  stage.className = "weapon-3d-stage weapon-3d-spin";
  stage.append(weaponIcon(def));
  stage.title = "Toque pra girar em 3D";
  stage.onclick = () => mountWeapon3D(stage, def, "spin",
    () => stage.replaceChildren(weaponIcon(def)));
  return stage;
}

// Recurso legível: ícone próprio + número grande.
const resChip = (icon, label, value) =>
  `<span class="res-chip" title="${label}">${icon} <b>${value}</b> ${label}</span>`;

function recipeText(def) {
  const recipe = Wep.weaponRecipe(def);
  const parts = recipe.parts.map(need =>
    `${need.qty}× ${PART_LABEL[need.part] || need.part}${need.color ? " " + COLOR_LABEL[need.color] : ""}`);
  return `${recipe.mat} Mat${parts.length ? " + " + parts.join(" + ") : ""}`;
}
function weaponStatsText(def) {
  return weaponStatsLines(def).join(" • ");
}
function partsHave(mobParts, need) {
  const colors = need.color ? [need.color] : Wep.MOB_COLORS;
  return colors.reduce((sum, color) => sum + (mobParts[`${need.part}:${color}`] || 0), 0);
}
function canAfford(mat, mobParts, def) {
  const recipe = Wep.weaponRecipe(def);
  return mat >= recipe.mat && recipe.parts.every(need => partsHave(mobParts, need) >= need.qty);
}
function payRecipe(matHolder, mobParts, def) {
  const recipe = Wep.weaponRecipe(def);
  matHolder.mat -= recipe.mat;
  const paid = { mat: recipe.mat, parts: [] };
  for (const need of recipe.parts) {
    let remaining = need.qty;
    for (const color of need.color ? [need.color] : Wep.MOB_COLORS) {
      if (!remaining) break;
      const key = `${need.part}:${color}`;
      const take = Math.min(mobParts[key] || 0, remaining);
      if (take > 0) paid.parts.push({ part: need.part, color, qty: take });
      mobParts[key] = (mobParts[key] || 0) - take;
      remaining -= take;
    }
  }
  return paid;
}
function fragmentsText(fragments, wildDiag = 0) {
  return ["S", "M", "L", "X"].map(size =>
    `${SIZE_LABEL[size]} ${Math.min((fragments?.[size] || 0) + wildDiag, Wep.DIAGRAM_FRAGMENTS[size])}/${Wep.DIAGRAM_FRAGMENTS[size]}`
  ).join(" • ");
}
function partsText(mobParts) {
  const entries = Object.entries(mobParts || {}).filter(([, qty]) => qty > 0);
  if (!entries.length) return "nenhuma parte";
  return entries.map(([key, qty]) => {
    const [part, color] = key.split(":");
    return `${qty}× ${PART_LABEL[part] || part} ${COLOR_LABEL[color] || color}`;
  }).join(", ");
}
// Cada parte no seu quadrinho (Ygor 2026-12-25): cor da parte, nome e
// quantidade, grade compacta — nada de textão com vírgulas.
const PART_COLOR_HEX = { pink: "#f472b6", red: "#ef4444", blue: "#3b82f6",
  green: "#22c55e", orange: "#f97316" };
function partsChipsHtml(mobParts) {
  const partOrder = Wep.MOB_PARTS.map(part => part.id);
  const entries = Object.entries(mobParts || {})
    .filter(([, qty]) => qty > 0)
    .sort(([a], [b]) => {
      const [pa, ca] = a.split(":"), [pb, cb] = b.split(":");
      return partOrder.indexOf(pa) - partOrder.indexOf(pb)
        || Wep.MOB_COLORS.indexOf(ca) - Wep.MOB_COLORS.indexOf(cb);
    });
  if (!entries.length) return `<div class="part-chip">nenhuma parte</div>`;
  return entries.map(([key, qty]) => {
    const [part, color] = key.split(":");
    return `<span class="part-chip"><span class="part-dot" `
      + `style="background:${PART_COLOR_HEX[color] || "#94a3b8"}"></span>`
      + `<b>${qty}×</b> ${PART_LABEL[part] || part} ${COLOR_LABEL[color] || color}</span>`;
  }).join("");
}
function partsBlockHtml(mobParts) {
  return `<div class="parts-title">🧩 Partes</div>`
    + `<div class="parts-grid">${partsChipsHtml(mobParts)}</div>`;
}

const escapeHtml = text => String(text ?? "")
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;");

// Aviso flutuante do lobby (Ygor 2026-12-27): aparece, avisa e some
// sozinho em poucos segundos, sem precisar clicar e sem bloquear o
// toque no que está atrás. Aviso novo substitui o anterior (nunca
// empilha). Serve lapidação, fabricação e os outros recados do lobby
// que antes eram alert() ou banner parado na tela.
let toastEl = null, toastTimer = null;
function showToast(message, ms = 3500) {
  if (!toastEl) {
    toastEl = document.createElement("div");
    toastEl.id = "lobby-toast";
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");
    toastEl.style.cssText = "position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom, 0px));"
      + "transform:translate(-50%, 12px);z-index:200;max-width:min(92vw, 520px);"
      + "padding:12px 18px;border-radius:16px;pointer-events:none;text-align:center;"
      + "color:#bbf7d0;font-weight:800;font-size:15px;line-height:1.35;"
      + "border:1px solid #22c55e88;background:rgba(6,24,14,.92);"
      + "box-shadow:0 14px 40px rgba(0,0,0,.55);opacity:0;"
      + "transition:opacity .35s ease, transform .35s ease;";
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = message;
  // Reinicia a animação mesmo se já estava visível.
  toastEl.style.opacity = "0";
  toastEl.style.transform = "translate(-50%, 12px)";
  requestAnimationFrame(() => {
    toastEl.style.opacity = "1";
    toastEl.style.transform = "translate(-50%, 0)";
  });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.style.opacity = "0";
    toastEl.style.transform = "translate(-50%, 12px)";
  }, ms);
}

// Card de cristal aplicado (mecha/cópia): mesmo desenho em grade
// da lista de disponíveis — cristal em cima, nome e potências
// embaixo (Ygor 2026-12-27: cristais sempre em grid).
function crystalCardHtml(crystal, subHtml, extraHtml = "") {
  const c = normalizeCrystal(crystal, vault);
  return `<div class="crystal-row"><span class="crystal-mini">`
    + `${crystalSvg(c, { width: 30 })}</span>`
    + `<span class="crystal-main"><b>${escapeHtml(crystalLabel(c))}</b>`
    + `<span class="copy-sub">${subHtml}</span></span>${extraHtml}</div>`;
}

// Lista individual de cristais (Ygor 2026-12-25): cada peça que ele
// tem, com cor, qualidade, potências e o que já foi feito nela. Só
// disponíveis (aplicado/reservado não aparece), mais modificado
// primeiro, com organizar por cor/qualidade/nome e busca — inclusive
// pelo nome que ele deu ao cristal. capacity > 0 vira seletor
// (fabricação/aplicar). Renomear é só na lapidação (Ygor
// 2026-12-27): aqui o nome já dado só aparece no card.
// Cristal recém-ganho (Ygor 2026-12-27): exclamação no card e
// primeiro lugar na grade até o jogador selecionar ele.
const crystalNewBadge = crystal => crystal?.novo
  ? `<span class="crystal-new-badge" aria-label="Cristal novo" title="Novo">!</span>` : "";

// Grade de cristais só com o desenho (Ygor 2026-12-28): pelo
// desenho ele já sabe áspero/perfeito/rutilado, então nada de
// texto embaixo — só o nome que ele deu, quando tiver. Cristal
// equipado ganha o desenhinho de onde está (🤖 mecha, 🔫 arma,
// 🧑 piloto); o nome do dono vai no title, sem texto longo.
const crystalHostBadge = crystal => crystal?.hostIcon
  ? `<span class="crystal-host-badge" role="img" `
    + `aria-label="Equipado: ${escapeHtml(crystal.hostLabel || "")}" `
    + `title="${escapeHtml(crystal.hostLabel || "")}">${crystal.hostIcon}</span>` : "";
const crystalGridNameHtml = crystal => crystalName(crystal)
  ? `<span class="crystal-grid-name">${escapeHtml(crystalGridLabel(crystal))}</span>` : "";


// Bônus do cristal em linguagem de jogador (Ygor 2026-12-28):
// cada forminha ▲▶▼✦◀ com o que faz nos 3 contextos e o valor,
// reaproveitando as descrições de Ver cristais. Vai no tooltip
// (mouse) e no detalhe do selecionado (celular).
function crystalBonusLines(crystal) {
  const c = normalizeCrystal(crystal, vault);
  const lines = [];
  try {
    for (const eff of effectivePotencies(c)) {
      const fx = [["mech", catIcon("mecha")], ["ranged", catIcon("tiro")], ["melee", catIcon("melee")]]
        .map(([context, ico]) => `${ico} ${potencyText(eff.color, eff.letter, context, eff.quality, eff.pct)}`)
        .filter(line => line.trim().length > 2);
      if (fx.length) lines.push(`${potencyGlyph(eff.letter)} ${fx.join(" · ")}`);
    }
  } catch { /* sem bônus legível: tooltip fica só com o nome */ }
  return lines;
}
function crystalBonusTooltip(crystal) {
  const lines = crystalBonusLines(crystal);
  return [crystalLabel(crystal), ...lines].join("\n");
}
function crystalBonusHtml(crystal) {
  const lines = crystalBonusLines(crystal);
  if (!lines.length) return "";
  return `<span class="crystal-bonus-detail"><b>${escapeHtml(crystalLabel(crystal))} — bônus:</b>`
    + lines.map(line => `<span>${escapeHtml(line)}</span>`).join("") + `</span>`;
}
function createCrystalBrowser({ capacity = 0, bonusText = null, onChange = null } = {}) {
  const el = document.createElement("div");
  el.className = "crystal-browser";
  const controls = document.createElement("div");
  controls.className = "crystal-controls";
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "🔎 Buscar cristal (nome, cor, potência…)";
  search.setAttribute("aria-label", "Buscar cristal");
  const sort = document.createElement("select");
  sort.setAttribute("aria-label", "Organizar cristais");
  for (const [value, label] of [["padrao", "Padrão (mais modificados)"],
      ["cor", "Por cor ▾"], ["qualidade", "Por qualidade ▾"], ["nome", "Por nome"]])
    sort.add(new Option(label, value));
  // "Por cor" abre a escolha da cor (Ygor 2026-12-27): dropdown
  // com bolinha + nome; "Todas as cores" volta a mostrar tudo.
  const colorSelect = document.createElement("select");
  colorSelect.className = "crystal-color-filter";
  colorSelect.setAttribute("aria-label", "Filtrar cristais por cor");
  colorSelect.add(new Option("🌈 Todas as cores", ""));
  for (const color of CRYSTAL_COLOR_ORDER)
    colorSelect.add(new Option(
      `${CRYSTAL_COLORS[color].emoji} ${CRYSTAL_COLORS[color].label}`, color));
  // Filtros combináveis sempre visíveis (Ygor 2026-12-28): cor +
  // qualidade + forma + novo ao mesmo tempo.
  // "Por qualidade" abre a escolha da qualidade (Ygor 2026-12-28),
  // no mesmo padrão do dropdown de cores.
  const qualitySelect = document.createElement("select");
  qualitySelect.className = "crystal-quality-filter";
  qualitySelect.setAttribute("aria-label", "Filtrar cristais por qualidade");
  qualitySelect.add(new Option("💎 Todas as qualidades", ""));
  for (const quality of CRYSTAL_QUALITIES)
    qualitySelect.add(new Option(
      `${{ aspero: "◆", perfeito: "◇", rutilado: "✦" }[quality]} ${CRYSTAL_QUALITY_LABEL[quality]}`,
      quality));
  const letterSelect = document.createElement("select");
  letterSelect.className = "crystal-letter-filter";
  letterSelect.setAttribute("aria-label", "Filtrar cristais por forma");
  letterSelect.add(new Option("⬟ Todas as formas", ""));
  for (const letter of POTENCY_LETTERS)
    letterSelect.add(new Option(`${potencyGlyph(letter)} Forma ${potencyGlyph(letter)}`, letter));
  const newToggle = document.createElement("button");
  newToggle.type = "button";
  newToggle.className = "filter-toggle";
  newToggle.textContent = "❗ Só novos";
  newToggle.setAttribute("aria-pressed", "false");
  let onlyNew = false;
  // Sair dos filtros (Ygor 2026-12-27): volta pra exibição padrão
  // (mais modificado primeiro), limpando cor e ordenação especial.
  const reset = document.createElement("button");
  reset.type = "button";
  reset.className = "crystal-reset";
  reset.textContent = "↩ Padrão";
  reset.setAttribute("aria-label", "Voltar à exibição padrão dos cristais");
  controls.classList.add("filter-bar");
  controls.append(search, sort, colorSelect, qualitySelect, letterSelect, newToggle, reset);
  const head = document.createElement("div");
  head.className = "crystal-browser-head";
  const detail = document.createElement("div");
  detail.className = "crystal-browser-detail";
  detail.setAttribute("aria-live", "polite");
  const list = document.createElement("div");
  list.className = "crystal-list";
  el.append(controls, head, list, detail);
  const selected = new Set();
  const render = () => {
    const colorFilter = colorSelect.value;
    const qualityFilter = qualitySelect.value;
    const items = listAvailableCrystals(vault,
      { sort: sort.value, query: search.value, color: colorFilter,
        quality: qualityFilter, letter: letterSelect.value, onlyNew });
    // Seleção que deixou de estar disponível sai sozinha.
    const availableUids = new Set(listAvailableCrystals(vault).map(c => c.uid));
    for (const uid of [...selected])
      if (!availableUids.has(uid)) selected.delete(uid);
    const colorNote = [colorFilter
        ? `${CRYSTAL_COLORS[colorFilter].emoji} ${CRYSTAL_COLORS[colorFilter].label}` : "",
      qualityFilter ? CRYSTAL_QUALITY_LABEL[qualityFilter] : "",
      letterSelect.value ? `forma ${potencyGlyph(letterSelect.value)}` : "",
      onlyNew ? "novos" : ""].filter(Boolean).join(" + ");
    const filterNote = colorNote ? ` (${colorNote})` : "";
    detail.innerHTML = [...selected]
      .map(uid => items.find(c => c.uid === uid)
        || listAvailableCrystals(vault).find(c => c.uid === uid))
      .filter(Boolean).map(crystalBonusHtml).join("");
    detail.hidden = !detail.innerHTML;
    head.textContent = capacity > 0
      ? `${catIcon("cristal")} Cristais disponíveis${filterNote}: ${items.length} — escolha até ${capacity} (${selected.size} escolhido${selected.size === 1 ? "" : "s"})`
      : `${catIcon("cristal")} Cristais disponíveis${filterNote}: ${items.length}`;
    list.replaceChildren();
    if (!items.length) {
      const empty = document.createElement("div");
      empty.textContent = search.value.trim() || colorFilter || qualityFilter || letterSelect.value || onlyNew
        ? "Nenhum cristal disponível com essa busca/filtro."
        : "Nenhum cristal disponível.";
      list.append(empty);
      return;
    }
    for (const crystal of items) {
      // Só o desenho (+ nome dado, se tiver): bônus e potências
      // ficam no tooltip e no detalhe do selecionado.
      const main = crystalNewBadge(crystal) + crystalHostBadge(crystal)
        + `<span class="crystal-mini">${crystalSvg(crystal, { width: 96, selected: selected.has(crystal.uid) })}</span>`
        + crystalGridNameHtml(crystal);
      if (capacity > 0) {
        const row = document.createElement("button");
        row.type = "button";
        row.className = "crystal-row" + (selected.has(crystal.uid) ? " sel" : "");
        row.setAttribute("aria-pressed", selected.has(crystal.uid) ? "true" : "false");
        row.disabled = !selected.has(crystal.uid) && selected.size >= capacity;
        row.title = crystalBonusTooltip(crystal);
        row.innerHTML = main
          + `<span class="crystal-check">${selected.has(crystal.uid) ? "✓" : ""}</span>`;
        row.onclick = () => {
          if (selected.has(crystal.uid)) selected.delete(crystal.uid);
          else if (selected.size < capacity) selected.add(crystal.uid);
          // Selecionou, viu: sai do início da grade na próxima vez.
          if (markCrystalSeen(vault, crystal.uid)) saveVault();
          render();
          onChange?.([...selected]);
        };
        list.append(row);
      } else {
        const row = document.createElement("div");
        row.className = "crystal-row";
        row.title = crystalBonusTooltip(crystal);
        row.innerHTML = main;
        // Sem seleção: tocar no card marca como visto.
        row.onclick = () => {
          if (markCrystalSeen(vault, crystal.uid)) { saveVault(); render(); }
        };
        list.append(row);
      }
    }
  };
  search.oninput = render;
  sort.onchange = render;
  colorSelect.onchange = render;
  qualitySelect.onchange = render;
  letterSelect.onchange = render;
  newToggle.onclick = () => {
    onlyNew = !onlyNew;
    newToggle.classList.toggle("sel", onlyNew);
    newToggle.setAttribute("aria-pressed", String(onlyNew));
    render();
  };
  reset.onclick = () => {
    sort.value = "padrao";
    colorSelect.value = "";
    qualitySelect.value = "";
    letterSelect.value = "";
    search.value = "";
    onlyNew = false;
    newToggle.classList.remove("sel");
    render();
  };
  render();
  return { el, selectedUids: () => [...selected], refresh: render,
    clearSelection: () => { selected.clear(); render(); onChange?.([]); } };
}

// Cofre (Ygor 2026-12-27): cristal aqui é só resumo por tipo —
// quantidade de cada cor+qualidade, no mesmo quadrinho das partes
// (escama rosa, escama vermelha…). Nada de grade individual nem
// renomear aqui; a peça em si (nomeada/modificada) continua na
// lapidação e nos seletores de fabricação/aplicar. Grupo com
// cristal novo ganha a exclamação, que sai ao selecionar a peça
// numa dessas telas.
function crystalsSummaryHtml() {
  const available = availableCrystals(vault);
  const fresh = new Map();
  for (const c of available)
    if (c.novo) fresh.set(`${c.color}|${c.quality}`,
      (fresh.get(`${c.color}|${c.quality}`) || 0) + 1);
  const groups = groupCrystals(available);
  const chips = groups.length ? groups.map(group => {
    const sample = { color: group.color, quality: group.quality,
      potencies: ["a", "b", "c", "d", "e"] };
    const isNew = fresh.get(group.key) || 0;
    return `<span class="part-chip crystal-summary-chip" style="position:relative">`
      + (isNew ? `<span class="crystal-new-badge" aria-label="${isNew} novo(s)" title="Novo">!</span>` : "")
      + `<span class="crystal-summary-art">${crystalSvg(sample, { width: 16, floating: false })}</span>`
      + `<b>${group.count}×</b> ${CRYSTAL_COLORS[group.color].label} `
      + `${CRYSTAL_QUALITY_LABEL[group.quality]}</span>`;
  }).join("") : `<div class="part-chip">nenhum cristal</div>`;
  return `<div class="parts-title">${catIcon("cristal")} Cristais disponíveis</div>`
    + `<div class="parts-grid">${chips}</div>`;
}

function planetaryText() {
  const label = { rutilado: "rutilado", perfeito: "perfeito", aspero: "áspero",
    mutagenica: "mutagênica", evoluida: "evoluída",
    hologenica: "hologênica", apatica: "apática",
    raro: "raro", podre: "podre" };
  const group = (icon, name, bag) => {
    const entries = Object.entries(bag || {}).filter(([, qty]) => qty > 0);
    if (!entries.length) return "";
    return `<div class="parts-title">${icon} ${name}</div><div class="parts-grid">`
      + entries.map(([q, qty]) =>
          `<span class="part-chip"><b>${qty}×</b> ${label[q] || q}</span>`).join("")
      + `</div>`;
  };
  return crystalsSummaryHtml()
    + group(catIcon("glandula"), "Glândulas", vault.glands)
    + group(catIcon("fruta"), "Frutos", vault.fruits);
}


// ===== Biolaboratório e Agroárea (lobby, Ygor 2026-12-28) =====
// Ordem das abas pedida por ele: lapidação, biolaboratório, agroárea.
// Biolaboratório hoje é o estoque de glândulas/frutos do cofre; extrato
// ainda não tem sistema no código, então fica a casca avisando que está
// em preparação (nada de inventar receita). Agroárea é o cultivo de
// frutos: regras puras em js/agroarea.js, aqui só a tela.
let agroTimer = null;
const fmtCountdown = ms => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};
const fruitStockChips = () => FRUIT_QUALITIES.map(quality =>
  `<span class="part-chip">${catIcon("fruta")} <b>${vault.fruits[quality] || 0}×</b> ${quality} `
  + `(Nv.${FRUIT_LEVEL[quality]})</span>`).join("");

let biolabSelectedGlandUid = null;
// Escolha dos ingredientes da baia nova (Ygor 2026-12-28): o jogador
// escolhe os 2 cilindros e as 3 glândulas; nada sai automático.
const bayBuildSelection = { cylinders: new Set(), glands: new Set() };
const biolabFilter = { type: "", quality: "", top: "", focus: "", query: "" };
// Guias no topo igual à Lapidação (Ygor 2026-12-28): primeira guia
// mostra o que tem disponível, as outras são pra interagir.
let biolabTab = "ver", agroTab = "ver", craftTab = "ver";
const areaTabsHtml = (area, tabs, current) =>
  `<div class="lap-tabs" role="tablist" aria-label="${area}">`
  + tabs.map(([tab, label]) => `<button type="button" role="tab" class="lap-tab${current === tab ? " sel" : ""}" data-area-tab="${area}:${tab}">${label}</button>`).join("")
  + `</div>`;
const wireAreaTabs = render => document.querySelectorAll("[data-area-tab]").forEach(button => {
  button.onclick = () => {
    const [area, tab] = button.dataset.areaTab.split(":");
    if (area === "biolab") biolabTab = tab;
    else if (area === "agro") agroTab = tab;
    else if (area === "craft") craftTab = tab;
    render();
  };
});
function renderBiolab() {
  normalizeAgroVault(vault);
  normalizeMechGlands(vault);
  syncGlandCounts(vault);
  completeCraftQueue(); // retirada de glândula vencida conclui aqui
  completeGlandBays(vault); // modificação vencida entrega a peça
  const mechType = MECHS[S.selectedMech] ? S.selectedMech : "Watcher";
  const mech = MECHS[mechType];
  const items = vault.glandItems || [];
  if (!items.some(g => g.uid === biolabSelectedGlandUid)) {
    // Sem clique ainda, abre na melhor peça do estoque; clicando no
    // grid, a 3D de cima passa a ser a peça clicada (Ygor 2026-12-28).
    const rank = g => (GLAND_LEVEL[g.quality] || 0) * 10
      + ({ alpha: 3, beta: 2, omega: 1 }[g.top] || 0);
    biolabSelectedGlandUid = [...items].sort((a, b) => rank(b) - rank(a))[0]?.uid || null;
  }
  const selected = items.find(g => g.uid === biolabSelectedGlandUid) || null;
  // Forma 3D segue a peça selecionada; sem peça, a melhor do estoque
  // (e sem nenhuma, apática sarcógena de enfeite, como já era).
  const glandBest = selected
    ? glandBestForItems([selected]) : glandBestForItems(items);
  const glandForm = glandBest.form;
  const glandFormLabel = {
    "evoluida-alpha": "evoluída Alpha", "evoluida-beta": "evoluída Beta",
    "evoluida-beta-modificada": "evoluída Beta modificada",
    "evoluida-omega": "evoluída Ômega", mutagenica: "mutagênica",
  }[glandForm] || "apática";
  const glandCounts = GLAND_QUALITIES.map(quality =>
    `<span class="part-chip">${catIcon("glandula")} <b>${vault.glands[quality] || 0}×</b> ${GLAND_QUALITY_PLURAL[quality]}</span>`).join("");
  const byType = glandCountsByType(vault);
  const typeCounts = GLAND_TYPES.map(type =>
    `<span class="part-chip"><b>${byType[type]}×</b> ${GLAND_TYPE_LABEL[type]}</span>`).join("");
  // Baia de modificação (Ygor 2026-12-28): sem ela, mutação/evolução
  // bloqueadas. Construir consome 2 cilindros + 3 glândulas ESCOLHIDOS
  // pelo jogador; glândula da mesma qualidade do cilindro (1 apática,
  // 2 mutagênica, 3 evoluída); cilindro qualidade 2 = baia 10% mais
  // rápida, qualidade 3 = 30%; diferentes valem pelo pior.
  const baySelection = { cylinderUids: [...bayBuildSelection.cylinders],
    glandUids: [...bayBuildSelection.glands] };
  const bayCheck = canBuildGlandBay(vault, baySelection);
  const availCyl = bayCheck.availableCylinders || [];
  const availGlands = bayCheck.availableGlands || [];
  for (const uid of [...bayBuildSelection.cylinders])
    if (!availCyl.some(c => c.uid === uid)) bayBuildSelection.cylinders.delete(uid);
  for (const uid of [...bayBuildSelection.glands])
    if (!availGlands.some(g => g.uid === uid)) bayBuildSelection.glands.delete(uid);
  const chosenCyl = availCyl.filter(c => bayBuildSelection.cylinders.has(c.uid));
  const bayQuality = chosenCyl.length
    ? Math.min(...chosenCyl.map(c => cylinderQualityRank(c.quality))) : null;
  const bayGlandQuality = bayQuality ? GLAND_BAY_GLAND_QUALITY[bayQuality] : null;
  const baySpeedPct = bayQuality ? Math.round(glandBaySpeedBonus({ cylinderQuality: bayQuality }) * 100) : 0;
  const bayMissing = (bayCheck.missing || []).map(m => m.what === "cilindro"
    ? `cilindros de fusão prontos e livres: tem ${m.have}, precisa de ${m.need}`
    : `glândulas no cofre: tem ${m.have}, precisa de ${m.need}`).join(" • ");
  const bays = glandBaysOf(vault);
  const queueState = glandBayQueueState(vault);
  const jobLabel = job => ({
    mutacao: "Mutação → mutagênica", evolucao: "Evolução → evoluída",
    hologenica: "Graduação → hologênica",
  }[job.kind] || job.kind);
  const bayCards = bays.map((bay, index) => {
    const jobs = bay.queue.map((job, jobIndex) =>
      `<div>${jobIndex === 0 ? "▶️ Fazendo" : "⏳ Esperando"}: ${escapeHtml(jobLabel(job))} `
      + `(${job.ingredients.map(g => escapeHtml(glandLabel(g))).join(" + ")})`
      + `${job.focus ? ` • foco ${escapeHtml(GLAND_FOCUS_LABEL[job.focus] || job.focus)}` : ""}`
      + ` — pronto em <b>${fmtRemaining(job.readyAt - Date.now())}</b></div>`).join("");
    const pct = Math.round(glandBaySpeedBonus(bay) * 100);
    return `<div class="agro-card"><div class="agro-card-title">${catIcon("baia")} Baia ${index + 1} `
      + `• cilindro qualidade ${glandBayQualityOf(bay)}${pct ? ` • ${pct}% mais rápida` : ""}</div>`
      + (jobs || `<div>Baia livre — nenhuma modificação rodando.</div>`) + `</div>`;
  }).join("");
  const cylLabel = c => `Cilindro até ${CRYSTAL_QUALITY_LABEL[c.quality] || c.quality} (qualidade ${cylinderQualityRank(c.quality)})`;
  const cylPicker = availCyl.length ? `<div class="gland-grid">` + availCyl.map(c => {
    const on = bayBuildSelection.cylinders.has(c.uid);
    return `<button type="button" class="gland-grid-cell${on ? " gland-grid-selected" : ""}" `
      + `data-bay-pick-cylinder="${escapeHtml(c.uid)}" aria-pressed="${on}">`
      + `<span class="gland-grid-icon">${on ? "✅" : "🧪"}</span>`
      + `<span class="gland-grid-name">${escapeHtml(cylLabel(c))}</span>`
      + `<span class="gland-grid-level">${{ 1: "velocidade normal", 2: "10% mais rápida", 3: "30% mais rápida" }[cylinderQualityRank(c.quality)]}</span></button>`;
  }).join("") + `</div>` : `<p class="agro-hint">Nenhum cilindro pronto e livre.</p>`;
  const glandPicker = availGlands.length ? `<div class="gland-grid">` + availGlands.map(g => {
    const on = bayBuildSelection.glands.has(g.uid);
    const fits = bayGlandQuality && g.quality === bayGlandQuality;
    return `<button type="button" class="gland-grid-cell${on ? " gland-grid-selected" : ""}" `
      + `data-bay-pick-gland="${escapeHtml(g.uid)}" aria-pressed="${on}" ${fits || on ? "" : "disabled"}>`
      + `<span class="gland-grid-icon">${on ? "✅" : "🧬"}</span>`
      + `<span class="gland-grid-name">${escapeHtml(glandLabel(g))}</span>`
      + `<span class="gland-grid-level">Nv.${GLAND_LEVEL[g.quality]}${bayGlandQuality && !fits ? " • qualidade diferente" : ""}</span></button>`;
  }).join("") + `</div>` : `<p class="agro-hint">Nenhuma glândula no cofre.</p>`;
  const bayHtml = `<div class="parts-title">${catIcon("baia")} Baias de laboratório (${bays.length}/${GLAND_BAY_MAX})</div>`
    + `<p class="agro-hint">É na baia que dá pra fazer todos os tipos de modificação nas glândulas. `
    + `Cada baia faz uma coisa por vez; a fila de espera é pilotos − 1 `
    + `(${queueState.pilots} piloto(s): ${queueState.bays} fazendo + ${queueState.waitingCapacity} esperando). `
    + `Cada modificação leva ${GLAND_MODIFICATION_MS / 3600000}h na baia de qualidade 1; `
    + `qualidade 2 é 10% mais rápida e qualidade 3, 30%.</p>`
    + (bays.length ? `<div class="agro-grid">${bayCards}</div>` : "")
    + `<div class="agro-card${bays.length ? "" : " agro-shell"}">`
    + `<div class="agro-card-title">➕ Construir baia</div>`
    + `<div>Escolha <b>${GLAND_BAY_COST.cylinders} cilindros de fusão</b> e `
    + `<b>${GLAND_BAY_COST.glands} glândulas da mesma qualidade do cilindro</b> `
    + `(qualidade 1 = apáticas, 2 = mutagênicas, 3 = evoluídas). `
    + `Cilindros diferentes valem pelo pior. Pode ter até ${GLAND_BAY_MAX} baias.</div>`
    + `<div class="parts-title">${catIcon("cilindro")} Cilindros (${bayBuildSelection.cylinders.size}/${GLAND_BAY_COST.cylinders})</div>`
    + cylPicker
    + `<div class="parts-title">${catIcon("glandula")} Glândulas (${bayBuildSelection.glands.size}/${GLAND_BAY_COST.glands})`
    + `${bayGlandQuality ? ` — ${GLAND_QUALITY_PLURAL[bayGlandQuality]}` : " — escolha os cilindros primeiro"}</div>`
    + glandPicker
    + (bayQuality ? `<div class="agro-hint">Baia resultante: qualidade ${bayQuality}`
      + `${baySpeedPct ? `, ${baySpeedPct}% mais rápida` : ", velocidade normal"}`
      + ` — modificação em ${fmtRemaining(glandBayDurationMs({ cylinderQuality: bayQuality }))}.</div>` : "")
    + (bayCheck.reason === "limite-baias"
      ? `<div class="agro-hint">Limite de ${GLAND_BAY_MAX} baias atingido.</div>`
      : bayMissing ? `<div class="agro-hint">Falta: ${escapeHtml(bayMissing)}.</div>`
      : bayCheck.reason === "glandula-qualidade-diferente"
        ? `<div class="agro-hint">⚠️ As glândulas têm que ser ${GLAND_QUALITY_PLURAL[bayGlandQuality]} (mesma qualidade do pior cilindro).</div>` : "")
    + `<button type="button" class="agro-btn" data-biolab-build-bay ${bayCheck.ok ? "" : "disabled"}>`
    + `${catIcon("baia")} Construir baia com os escolhidos</button></div>`;
  // Lista das peças do cofre, selecionável: tocar escolhe e a forma
  // 3D + as ações seguem a escolhida.
  const visibleItems = items.filter(gland =>
    (!biolabFilter.type || gland.type === biolabFilter.type)
    && (!biolabFilter.quality || gland.quality === biolabFilter.quality)
    && (!biolabFilter.top || gland.top === biolabFilter.top)
    && (!biolabFilter.focus || gland.focus === biolabFilter.focus)
    && (!biolabFilter.query
      || glandLabel(gland).toLowerCase().includes(biolabFilter.query.toLowerCase())));
  const pieceList = visibleItems.length ? visibleItems.map(gland =>
    `<button type="button" class="gland-grid-cell${gland.uid === biolabSelectedGlandUid ? " gland-grid-selected" : ""}" `
    + `data-biolab-gland="${escapeHtml(gland.uid)}" aria-pressed="${gland.uid === biolabSelectedGlandUid}" `
    + `aria-label="${escapeHtml(glandLabel(gland))}">`
    + `<span class="gland-grid-icon">${catIcon("glandula","20px")}</span>`
    + `<span class="gland-grid-name">${escapeHtml(glandLabel(gland))}</span>`
    + `<span class="gland-grid-level">Nv.${GLAND_LEVEL[gland.quality]}`
    + `${gland.focus ? ` • ${escapeHtml(GLAND_FOCUS_LABEL[gland.focus] || gland.focus)}` : ""}`
    + `${gland.betaModified ? " • modificada" : ""}</span></button>`).join("")
    : `<p>${items.length ? "Nenhuma glândula com esses filtros." : "Nenhuma glândula no cofre ainda."}</p>`;
  let actionsHtml = "";
  if (selected) {
    const applyCheck = canApplyGland(vault, selected.uid, mechType, mech);
    const applyReason = {
      "sem-efeito-ainda": "Hologênica ainda não tem efeito aplicado — aplicar agora perderia a peça.",
      "mecha-cheio": `${mechType} já está com o máximo de glândulas (${glandCapacityForMech(mech)} pelo tamanho dele).`,
      "mesmo-tipo": `${mechType} já tem 2 glândulas ${GLAND_TYPE_LABEL[selected.type]}s (máximo do mesmo tipo).`,
    }[applyCheck.reason] || "";
    const upgrade = glandUpgradeState(vault, selected.uid);
    actionsHtml = `<div class="parts-title">${catIcon("glandula")} ${escapeHtml(glandLabel(selected))}</div>`
      + `<div class="agro-card"><div class="agro-card-title">Ações nesta glândula</div>`
      + `<button type="button" class="agro-btn" data-biolab-apply>`
      + `${catIcon("mecha")} Equipar nos círculos do ${escapeHtml(mechType)}<span>Glândula agora vai no slot redondo de um elo (capacidade ${glandCapacityForMech(mech)} pelo tamanho).</span></button>`
      + (upgrade ? (upgrade.blocked
        ? `<button type="button" class="agro-btn" disabled>${escapeHtml(upgrade.label)}`
          + `<span>${escapeHtml(upgrade.detail)}</span>`
          + `<span>🔒 ${escapeHtml(upgrade.blocked)}</span></button>`
        : upgrade.needsFocus
          ? GLAND_FOCUSES.map(focus =>
              `<button type="button" class="agro-btn" data-biolab-modify data-biolab-focus="${focus}">`
              + `${escapeHtml(upgrade.label)} — foco ${escapeHtml(GLAND_FOCUS_LABEL[focus])}`
              + `<span>${escapeHtml(upgrade.detail)} Vai pra baia que terminar primeiro (tempo conforme a qualidade dela).</span></button>`).join("")
          : `<button type="button" class="agro-btn" data-biolab-modify>${escapeHtml(upgrade.label)}`
            + `<span>${escapeHtml(upgrade.detail)} Vai pra baia que terminar primeiro (tempo conforme a qualidade dela).</span></button>`) : "")
      + `</div>`;
  }
  // Peças já aplicadas no mecha escolhido: tirar leva 1 hora (fila)
  // e tem chance de a glândula morrer, por nível.
  const applied = mechGlandsOf(vault, mechType);
  const removing = new Set((vault.craftQueue || [])
    .filter(job => job.kind === "gland-removal" && job.targetId === mechType)
    .map(job => job.glandUid));
  const appliedHtml = applied.length
    ? `<div class="parts-title">${catIcon("mecha")} No ${escapeHtml(mechType)} (${applied.length}/${glandCapacityForMech(mech)})</div>`
      + applied.map(gland => {
          const death = Math.round((GLAND_REMOVAL_DEATH_CHANCE[gland.quality] || 0) * 100);
          return `<div class="agro-card"><div class="agro-card-title">${catIcon("glandula")} ${escapeHtml(glandLabel(gland))}</div>`
            + (removing.has(gland.uid)
              ? `<div>⏳ Tirando… volta pra cá quando a hora passar.</div>`
              : `<button type="button" class="agro-btn" data-biolab-remove="${escapeHtml(gland.uid)}">`
                + `↩️ Tirar do ${escapeHtml(mechType)}<span>Leva 1 hora e ela tem ${death}% de chance de morrer ao sair.</span></button>`)
            + `</div>`;
        }).join("")
    : "";
  const biolabTabs = areaTabsHtml("biolab",
    [["ver", "👀 Ver glândulas"], ["modificar", "🧬 Modificar / aplicar"],
     ["baias", `${catIcon("baia")} Baias de laboratório`]], biolabTab);
  const biolabStage = `<div class="gland-3d-stage" id="biolab-gland-stage" role="img" `
    + `aria-label="Glândula ${glandFormLabel} girando e pulsando">`
    + `<span class="gland-3d-fallback">${catIcon("glandula","64px")}</span></div>`;
  $("biolab-body").innerHTML = biolabTabs + (biolabTab === "baias" ? bayHtml
    : `<div class="biolab-layout">` + biolabStage
    + `<div class="biolab-content">`
    + (biolabTab === "modificar"
      ? (selected ? actionsHtml + appliedHtml
          : `<p>Nenhuma glândula no cofre ainda.</p>`)
      : `<div class="parts-title">${catIcon("glandula")} Suas glândulas (${visibleItems.length} de ${items.length}) — toque pra ver em 3D</div>`
    + `<div class="filter-bar">
        <input type="search" id="biolab-filter-query" placeholder="🔎 Buscar glândula…" value="${escapeHtml(biolabFilter.query)}" aria-label="Buscar glândula">
        <select id="biolab-filter-type" aria-label="Filtrar por tipo"><option value="">🧬 Todos os tipos</option>${GLAND_TYPES.map(t => `<option value="${t}"${biolabFilter.type === t ? " selected" : ""}>${GLAND_TYPE_LABEL[t]}</option>`).join("")}</select>
        <select id="biolab-filter-quality" aria-label="Filtrar por qualidade"><option value="">Todas as qualidades</option>${GLAND_QUALITIES.map(q => `<option value="${q}"${biolabFilter.quality === q ? " selected" : ""}>${GLAND_QUALITY_LABEL[q]}</option>`).join("")}</select>
        <select id="biolab-filter-top" aria-label="Filtrar por top"><option value="">Todos os tops</option>${GLAND_TOPS.map(t => `<option value="${t}"${biolabFilter.top === t ? " selected" : ""}>${GLAND_TOP_LABEL[t]}</option>`).join("")}</select>
        <select id="biolab-filter-focus" aria-label="Filtrar por foco"><option value="">Todos os focos</option>${GLAND_FOCUSES.map(f => `<option value="${f}"${biolabFilter.focus === f ? " selected" : ""}>Foco: ${GLAND_FOCUS_LABEL[f]}</option>`).join("")}</select>
      </div>`
    + `<div class="gland-grid">${pieceList}</div>`
    + `<div class="parts-title">${catIcon("glandula")} Por qualidade</div>`
    + `<div class="parts-grid">${glandCounts}</div>`
    + `<div class="parts-title">${catIcon("glandula")} Por tipo</div>`
    + `<div class="parts-grid">${typeCounts}</div>`
    + `<p class="agro-hint">Pra aplicar ou modificar, abra a guia “Modificar / aplicar”.</p>`))
    + `</div></div>`;
  wireAreaTabs(renderBiolab);
  for (const [id, key] of [["biolab-filter-type", "type"],
      ["biolab-filter-quality", "quality"], ["biolab-filter-top", "top"],
      ["biolab-filter-focus", "focus"]]) {
    const el = $(id);
    if (el) el.onchange = () => { biolabFilter[key] = el.value; renderBiolab(); };
  }
  const biolabQuery = $("biolab-filter-query");
  if (biolabQuery) biolabQuery.oninput = () => {
    biolabFilter.query = biolabQuery.value; renderBiolab();
    const again = $("biolab-filter-query");
    again?.focus(); again?.setSelectionRange(again.value.length, again.value.length);
  };
  document.querySelectorAll("[data-biolab-gland]").forEach(button => {
    button.onclick = () => {
      biolabSelectedGlandUid = button.dataset.biolabGland;
      renderBiolab();
    };
  });
  document.querySelectorAll("[data-bay-pick-cylinder]").forEach(button => {
    button.onclick = () => {
      const uid = button.dataset.bayPickCylinder;
      if (bayBuildSelection.cylinders.has(uid)) bayBuildSelection.cylinders.delete(uid);
      else if (bayBuildSelection.cylinders.size < GLAND_BAY_COST.cylinders)
        bayBuildSelection.cylinders.add(uid);
      renderBiolab();
    };
  });
  document.querySelectorAll("[data-bay-pick-gland]").forEach(button => {
    button.onclick = () => {
      const uid = button.dataset.bayPickGland;
      if (bayBuildSelection.glands.has(uid)) bayBuildSelection.glands.delete(uid);
      else if (bayBuildSelection.glands.size < GLAND_BAY_COST.glands)
        bayBuildSelection.glands.add(uid);
      renderBiolab();
    };
  });
  const bayBtn = document.querySelector("[data-biolab-build-bay]");
  if (bayBtn) bayBtn.onclick = () => {
    const selection = { cylinderUids: [...bayBuildSelection.cylinders],
      glandUids: [...bayBuildSelection.glands] };
    const check = canBuildGlandBay(vault, selection);
    if (!check.ok) { renderBiolab(); return; }
    if (!confirm(`Construir a baia consumindo os escolhidos?\n`
      + check.cylinders.map(c => `🧪 Cilindro até ${CRYSTAL_QUALITY_LABEL[c.quality]}`).join("\n") + "\n"
      + check.glands.map(g => `🧬 ${glandLabel(g)}`).join("\n")
      + `\nBaia qualidade ${check.cylinderQuality}`
      + `${check.speedBonus ? ` (${Math.round(check.speedBonus * 100)}% mais rápida)` : ""}.`)) return;
    const result = buildGlandBay(vault, selection);
    if (!result.ok) { renderBiolab(); return; }
    bayBuildSelection.cylinders.clear(); bayBuildSelection.glands.clear();
    saveVault(); renderBiolab(); refreshLobbyMechs();
    showToast(`🛠️ Baia de laboratório construída! (${glandBaysOf(vault).length}/${GLAND_BAY_MAX})`);
  };
  document.querySelectorAll("[data-biolab-modify]").forEach(button => {
    button.onclick = () => {
      if (!selected) return;
      const result = enqueueGlandModification(vault, selected.uid,
        { focus: button.dataset.biolabFocus || null });
      if (!result.ok) {
        showToast(result.blocked || "🧬 Não deu pra enfileirar a modificação.");
        renderBiolab();
        return;
      }
      biolabSelectedGlandUid = null;
      saveVault(); renderBiolab(); refreshLobbyMechs();
      showToast(`🛠️ Modificação na fila da baia — pronta em ${fmtRemaining(result.job.readyAt - Date.now())}.`);
    };
  });
  const applyBtn = document.querySelector("[data-biolab-apply]");
  if (applyBtn && selected) applyBtn.onclick = () => openCirclesScreen(mechType);
  document.querySelectorAll("[data-biolab-remove]").forEach(button => {
    button.onclick = () => {
      const gland = mechGlandsOf(vault, mechType)
        .find(item => item.uid === button.dataset.biolabRemove);
      if (!gland) return;
      const death = Math.round((GLAND_REMOVAL_DEATH_CHANCE[gland.quality] || 0) * 100);
      if (!confirm(`Tirar a ${glandLabel(gland)} do ${mechType}? Leva 1 hora `
        + `e ela tem ${death}% de chance de morrer ao sair.`)) return;
      vault.craftQueue.push({
        uid: nextCraftJobUid(), kind: "gland-removal",
        targetId: mechType, glandUid: gland.uid,
        readyAt: Date.now() + GLAND_REMOVAL_MS,
      });
      saveVault(); renderBiolab();
      showToast("⏳ Tirando a glândula — pronta em 1 hora.");
    };
  });
  const stage = $("biolab-gland-stage");
  if (stage) queueMicrotask(() => {
    if ($("biolab").classList.contains("hide") || !stage.isConnected) return;
    mountGland3D(stage, glandForm,
      () => { stage.innerHTML = `<span class="gland-3d-fallback">${catIcon("glandula","64px")}</span>`; },
      glandBest.type);
  });
}

const agroFilter = { biome: "", quality: "", state: "", query: "" };
function renderAgroarea() {
  normalizeAgroVault(vault);
  const now = Date.now();
  const areas = vault.agroAreas;
  const biomeName = biome => BIOMES[biome]?.nome || biome;
  // Nome da área é o do bioma; repetido ganha número pra não confundir.
  const areaTitle = (area, index) => {
    const same = areas.filter(other => other.biome === area.biome);
    return same.length > 1
      ? `${biomeName(area.biome)} ${same.indexOf(area) + 1}` : biomeName(area.biome);
  };
  const visibleAreas = areas.filter(area => {
    const { state } = agroCropState(area, now);
    return (!agroFilter.biome || area.biome === agroFilter.biome)
      && (!agroFilter.quality || area.crop?.quality === agroFilter.quality)
      && (!agroFilter.state || state === agroFilter.state)
      && (!agroFilter.query
        || biomeName(area.biome).toLowerCase().includes(agroFilter.query.toLowerCase()));
  });
  const areaCards = visibleAreas.map(area => {
    const index = areas.indexOf(area);
    const { state, msLeft } = agroCropState(area, now);
    let body = "";
    if (state === "vazia") {
      body = `<div>Área vazia — plante 1 fruto (colhe em ${AGRO_GROW_MS / 60000}min):</div>`
        + FRUIT_QUALITIES.map(quality => {
            const preferred = isPreferredBiome(quality, area.biome);
            const chance = Math.round(
              agroUpgradeChance(area, quality, now).chance * 100);
            return `<button type="button" class="agro-btn" data-agro-plant="${area.uid}" `
              + `data-agro-quality="${quality}" ${(vault.fruits[quality] || 0) > 0 ? "" : "disabled"}>`
              + `${catIcon("fruta")} Plantar ${quality} Nv.${FRUIT_LEVEL[quality]} (tem ${vault.fruits[quality] || 0})`
              + `${preferred ? " ⭐ bioma certo: colhe o dobro" : ""} • ${chance}% de subir de nível</button>`;
          }).join("")
        + `<div class="agro-hint">⭐ Cada fruto prefere um bioma: `
        + FRUIT_QUALITIES.map(q => `${q} → ${fruitPreferredBiomeName(q)}`).join(" • ")
        + `</div>`;
    } else {
      const quality = area.crop.quality;
      const { chance, preferred, fertilized } = agroUpgradeChance(area, quality, now);
      const grown = Math.min(1, Math.max(0,
        (now - area.crop.plantedAt) / Math.max(1, area.crop.readyAt - area.crop.plantedAt)));
      body = `<div>${catIcon("fruta")} Fruto ${quality} Nv.${FRUIT_LEVEL[quality]}`
        + `${preferred ? " ⭐ no bioma certo (colhe o dobro)" : ""}</div>`
        + (state === "pronta"
          ? `<div class="agro-ready">${catIcon("cultivo")} Pronto pra colher! ${Math.round(chance * 100)}% de cada fruto subir de nível${fertilized ? " (fertilizante ativo)" : ""}</div>`
            + `<button type="button" class="agro-btn agro-harvest" data-agro-harvest="${area.uid}">${catIcon("cultivo")} Colher</button>`
          : `<div>🌱 Crescendo… pronto em <b data-agro-countdown="${area.crop.readyAt}">${fmtCountdown(msLeft)}</b></div>`
            + `<div class="agro-progress"><span style="width:${Math.round(grown * 100)}%"></span></div>`)
        + (fertilizerActive(area, now)
          ? `<button type="button" class="agro-btn" disabled data-agro-countdown="${area.fertilizerUntil}" data-agro-countdown-prefix="🧪 Fertilizante ativo: +${Math.round((area.fertilizerBonus || 0.05) * 100)}% por mais ">🧪 Fertilizante ativo: +${Math.round((area.fertilizerBonus || 0.05) * 100)}% por mais ${fmtCountdown(area.fertilizerUntil - now)}</button>`
          : `<button type="button" class="agro-btn" data-agro-fertilize="${area.uid}" `
            + `${(vault.fertilizers || 0) > 0 ? "" : "disabled"}>`
            + `${catIcon("fertilizante")} Usar fertilizante (+5% por 5min) • tem ${vault.fertilizers || 0}</button>`
            + `<button type="button" class="agro-btn" data-agro-fertilize-plus="${area.uid}" `
            + `${(vault.fertilizersPlus || 0) > 0 ? "" : "disabled"}>`
            + `${catIcon("fertilizante")} Usar fertilizante potencializado (+10% por 5min) • tem ${vault.fertilizersPlus || 0}</button>`);
    }
    return `<div class="agro-card"><div class="agro-card-title">${catIcon("cultivo")} ${escapeHtml(areaTitle(area, index))}</div>${body}</div>`;
  }).join("");
  const full = areas.length >= AGRO_MAX_AREAS;
  const createButtons = Object.keys(BIOMES).map(biome => {
    const check = canCreateAgroArea(vault, biome);
    const biomeMat = Math.floor(Number(vault.biomeMat?.[biome]) || 0);
    // O que falta pra ESTE bioma, item a item — botão apagado sem
    // explicação lia como bug ("não tem como criar", Ygor 2026-12-28).
    const falta = [];
    if ((vault.fruits.podre || 0) < AGRO_AREA_COST.rottenFruits)
      falta.push(`${AGRO_AREA_COST.rottenFruits - (vault.fruits.podre || 0)} frutos podres`);
    if ((Number(vault.mat) || 0) < AGRO_AREA_COST.genericMat)
      falta.push(`${AGRO_AREA_COST.genericMat - (Number(vault.mat) || 0)} Mat`);
    if (biomeMat < AGRO_AREA_COST.biomeMat)
      falta.push(`${AGRO_AREA_COST.biomeMat - biomeMat} de material de ${biomeName(biome)}`);
    return `<button type="button" class="agro-btn agro-create" data-agro-create="${biome}" `
      + `${check.ok ? "" : "disabled"}>${catIcon("cultivo")} Criar área de ${escapeHtml(biomeName(biome))}`
      + `<span>🪨 material de ${escapeHtml(biomeName(biome))}: você tem ${biomeMat} de ${AGRO_AREA_COST.biomeMat}</span>`
      + (check.ok ? `<span>✅ Dá pra criar agora</span>`
        : falta.length ? `<span>❌ Falta: ${escapeHtml(falta.join(" + "))}</span>` : "")
      + `</button>`;
  }).join("");
  normalizeExtracts(vault);
  const extractCards = EXTRACT_KINDS.map(kind => {
    const recipe = EXTRACTS[kind];
    const check = canPrepareExtract(vault, kind);
    const missing = (check.missing || []).map(m => m.what === "fruto"
      ? `1 fruto ${m.fruit} Nv.${FRUIT_LEVEL[m.fruit]} (tem ${m.have})`
      : `${m.need} Mat (tem ${m.have})`).join(" + ");
    const effect = kind === "base"
      ? `+${recipe.pct}% no efeito de ${recipe.crystals} cristais aleatórios da build por 3min de missão`
      : `+${recipe.pct}% no efeito de todos os cristais da build por 3min de missão`;
    return `<div class="agro-card"><div class="agro-card-title">🧪 ${recipe.label} `
      + `(tem ${vault.extracts[kind]})</div>`
      + `<div>${effect}.</div>`
      + `<button type="button" class="agro-btn" data-agro-extract-prepare="${kind}" ${check.ok ? "" : "disabled"}>`
      + `🧪 Preparar (${EXTRACT_COST_MAT} Mat + 1 fruto ${recipe.fruit} Nv.${FRUIT_LEVEL[recipe.fruit]})`
      + (missing ? `<span>Falta: ${escapeHtml(missing)}</span>` : "") + `</button>`
      + `<button type="button" class="agro-btn" data-agro-extract-activate="${kind}" `
      + `${vault.extracts[kind] > 0 && !vault.activeExtract ? "" : "disabled"}>`
      + `▶️ Usar na próxima expedição<span>${vault.activeExtract
          ? `Já tem ${EXTRACTS[vault.activeExtract.kind].label.toLowerCase()} ativo pra próxima expedição.`
          : "Ativa um preparado; o relógio só conta em missão."}</span></button></div>`;
  }).join("");
  const agroTabs = areaTabsHtml("agro",
    [["ver", "👀 Ver disponível"], ["cultivar", `${catIcon("cultivo")} Cultivar`],
     ["extratos", "🧪 Extratos e fertilizantes"]], agroTab);
  const stockHtml = `<div class="parts-title">${catIcon("fruta")} Frutos e fertilizantes</div>`
    + `<div class="parts-grid">${fruitStockChips()}`
    + `<span class="part-chip">${catIcon("fertilizante")} <b>${vault.fertilizers || 0}×</b> fertilizantes</span>`
    + `<span class="part-chip">${catIcon("fertilizante")} <b>${vault.fertilizersPlus || 0}×</b> fertilizantes potencializados</span>`
    + `<span class="part-chip">🧪 <b>${vault.extracts.base}</b> extrato base</span>`
    + `<span class="part-chip">🧪 <b>${vault.extracts.puro}</b> extrato puro</span></div>`;
  const areasSummary = areas.length
    ? `<div class="agro-grid">` + areas.map((area, index) => {
        const { state, msLeft } = agroCropState(area, now);
        return `<div class="agro-card"><div class="agro-card-title">${catIcon("cultivo")} ${escapeHtml(areaTitle(area, index))}</div>`
          + `<div>${state === "vazia" ? "Vazia — pronta pra plantar"
              : state === "pronta" ? "✅ Pronta pra colher"
              : `🌱 Crescendo — pronto em ${fmtCountdown(msLeft)}`}</div></div>`;
      }).join("") + `</div>`
    : `<p>Nenhuma área ainda — crie na guia “Cultivar”.</p>`;
  const verHtml = stockHtml
    + `<div class="parts-title">${catIcon("cultivo")} Suas áreas (${areas.length}/${AGRO_MAX_AREAS})</div>`
    + areasSummary;
  const cultivarHtml = `<div class="parts-title">${catIcon("cultivo")} Suas áreas (${visibleAreas.length} de ${areas.length}/${AGRO_MAX_AREAS})</div>`
    + `<div class="filter-bar">
        <input type="search" id="agro-filter-query" placeholder="🔎 Buscar área/bioma…" value="${escapeHtml(agroFilter.query)}" aria-label="Buscar área">
        <select id="agro-filter-biome" aria-label="Filtrar por bioma"><option value="">🌍 Todos os biomas</option>${Object.keys(BIOMES).map(b => `<option value="${b}"${agroFilter.biome === b ? " selected" : ""}>${escapeHtml(biomeName(b))}</option>`).join("")}</select>
        <select id="agro-filter-quality" aria-label="Filtrar por qualidade do fruto"><option value="">🍎 Todas as qualidades</option>${FRUIT_QUALITIES.map(q => `<option value="${q}"${agroFilter.quality === q ? " selected" : ""}>Fruto ${q} Nv.${FRUIT_LEVEL[q]}</option>`).join("")}</select>
        <select id="agro-filter-state" aria-label="Filtrar por estado"><option value="">Todos os estados</option><option value="vazia"${agroFilter.state === "vazia" ? " selected" : ""}>Vazia</option><option value="crescendo"${agroFilter.state === "crescendo" ? " selected" : ""}>Crescendo</option><option value="pronta"${agroFilter.state === "pronta" ? " selected" : ""}>Pronta pra colher</option></select>
      </div>`
    + (areas.length ? (visibleAreas.length ? `<div class="agro-grid">${areaCards}</div>`
        : `<p>Nenhuma área com esses filtros.</p>`)
      : `<p>Nenhuma área ainda. Crie a primeira aqui embaixo.</p>`)
    + `<div class="parts-title">${catIcon("cultivo")} Criar área de cultivo</div>`
    + `<p>Cada área custa <b>${AGRO_AREA_COST.rottenFruits} frutos podres</b> (você tem ${vault.fruits.podre || 0}) `
    + `+ <b>${AGRO_AREA_COST.genericMat} Mat</b> (você tem ${vault.mat}) `
    + `+ <b>${AGRO_AREA_COST.biomeMat} de material do bioma</b> da área. `
    + `Material de bioma vem da coleta: 30% do que você coleta num bioma vira material daquele bioma ao extrair. `
    + `Sem os três itens, o botão daquele bioma fica apagado e diz o que falta.`
    + `${full ? ` <b>Limite de ${AGRO_MAX_AREAS} áreas atingido.</b>` : ""}</p>`
    + `<div class="agro-grid">${createButtons}</div>`;
  const extratosHtml = `<div class="parts-title">🧪 Extratos</div>`
    + `<p class="agro-hint">Extrato usa fruto, então a bancada fica aqui na Agroárea. `
    + `Receita: ${EXTRACT_COST_MAT} Mat + 1 fruto — perfeito faz o base, raro faz o puro.</p>`
    + `<div class="agro-grid">${extractCards}</div>`
    + stockHtml
    + `<button type="button" class="agro-btn" data-agro-destroy-perfect `
    + `${(vault.fruits.perfeito || 0) > 0 ? "" : "disabled"}>`
    + `♻️ Destruir 1 fruto perfeito → ${FERTILIZER_PER_PERFECT_FRUIT} fertilizantes</button>`
    + `<button type="button" class="agro-btn" data-agro-destroy-rare `
    + `${(vault.fruits.raro || 0) > 0 ? "" : "disabled"}>`
    + `♻️ Destruir 1 fruto raro → ${FERTILIZER_PLUS_PER_RARE_FRUIT} fertilizantes potencializados</button>`
    + `<p class="agro-hint">Fertilizante soma +5% na chance por 5 minutos; o potencializado (de fruto raro) soma +10% — mais frutos ou frutos melhores, conforme o plantado.</p>`;
  $("agroarea-body").innerHTML = agroTabs
    + (agroTab === "cultivar" ? cultivarHtml
      : agroTab === "extratos" ? extratosHtml : verHtml);
  wireAreaTabs(renderAgroarea);
  for (const [id, key] of [["agro-filter-biome", "biome"],
      ["agro-filter-quality", "quality"], ["agro-filter-state", "state"]]) {
    const el = $(id);
    if (el) el.onchange = () => { agroFilter[key] = el.value; renderAgroarea(); };
  }
  const agroQuery = $("agro-filter-query");
  if (agroQuery) agroQuery.oninput = () => {
    agroFilter.query = agroQuery.value; renderAgroarea();
    const again = $("agro-filter-query");
    again?.focus(); again?.setSelectionRange(again.value.length, again.value.length);
  };
  const after = message => {
    saveVault();
    renderAgroarea();
    refreshLobbyMechs();
    if (message) showToast(message);
  };
  document.querySelectorAll("[data-agro-create]").forEach(button => {
    button.onclick = () => {
      const result = createAgroArea(vault, button.dataset.agroCreate);
      if (!result.ok) return;
      after(`🌱 Área de ${biomeName(result.area.biome)} criada!`);
    };
  });
  document.querySelectorAll("[data-agro-plant]").forEach(button => {
    button.onclick = () => {
      const result = plantFruit(vault, button.dataset.agroPlant,
        button.dataset.agroQuality);
      if (!result.ok) return;
      after(`🍎 Fruto ${button.dataset.agroQuality} plantado — colhe em ${AGRO_GROW_MS / 60000}min.`);
    };
  });
  document.querySelectorAll("[data-agro-harvest]").forEach(button => {
    button.onclick = () => {
      const result = harvestAgroArea(vault, button.dataset.agroHarvest);
      if (!result.ok) return;
      const detail = FRUIT_QUALITIES.filter(q => result.byQuality[q] > 0)
        .map(q => `${result.byQuality[q]}× ${q}`).join(" + ");
      after(`🌾 Colheu ${result.total} frutos: ${detail}`
        + `${result.preferred ? " ⭐ bioma certo!" : ""}`);
      markMenuSeenAndRefresh("agroarea");
    };
  });
  document.querySelectorAll("[data-agro-fertilize]").forEach(button => {
    button.onclick = () => {
      const result = useFertilizer(vault, button.dataset.agroFertilize);
      if (!result.ok) return;
      after("🧪 Fertilizante ativo: +5% na chance por 5 minutos.");
    };
  });
  document.querySelectorAll("[data-agro-fertilize-plus]").forEach(button => {
    button.onclick = () => {
      const result = useFertilizer(vault, button.dataset.agroFertilizePlus, Date.now(), true);
      if (!result.ok) return;
      after("✨ Fertilizante potencializado ativo: +10% na chance por 5 minutos.");
    };
  });
  document.querySelectorAll("[data-agro-extract-prepare]").forEach(button => {
    button.onclick = () => {
      const result = prepareExtract(vault, button.dataset.agroExtractPrepare);
      if (!result.ok) { renderAgroarea(); return; }
      after(`🧪 ${EXTRACTS[result.kind].label} preparado! (tem ${result.extracts})`);
    };
  });
  document.querySelectorAll("[data-agro-extract-activate]").forEach(button => {
    button.onclick = () => {
      const mechType = MECHS[S.selectedMech] ? S.selectedMech : "Watcher";
      const buildUids = Object.values(vault.circles?.[mechType] || {})
        .flatMap(state => [...Object.values(state?.slots || {}),
          ...(state?.extra ? [state.extra] : [])])
        .filter(entry => entry.kind === "crystal")
        .map(entry => entry.uid).filter(Boolean);
      const result = activateExtract(vault, button.dataset.agroExtractActivate, buildUids);
      if (!result.ok) {
        showToast(result.reason === "sem-cristal"
          ? "🧪 Sem cristal na build, o extrato não tem onde agir — nada foi consumido."
          : "🧪 Não deu pra ativar o extrato agora.");
        renderAgroarea();
        return;
      }
      after(`🧪 ${EXTRACTS[result.kind].label} ativo pra próxima expedição!`);
    };
  });
  const destroyBtn = document.querySelector("[data-agro-destroy-perfect]");
  if (destroyBtn) destroyBtn.onclick = () => {
    if (!confirm(`Destruir 1 fruto perfeito e ganhar ${FERTILIZER_PER_PERFECT_FRUIT} fertilizantes?`))
      return;
    const result = destroyPerfectFruit(vault);
    if (!result.ok) return;
    after(`♻️ Fruto perfeito destruído: +${result.gained} fertilizantes (tem ${result.fertilizers}).`);
  };
  const destroyRareBtn = document.querySelector("[data-agro-destroy-rare]");
  if (destroyRareBtn) destroyRareBtn.onclick = () => {
    if (!confirm(`Destruir 1 fruto raro e ganhar ${FERTILIZER_PLUS_PER_RARE_FRUIT} fertilizantes potencializados?`))
      return;
    const result = destroyRareFruit(vault);
    if (!result.ok) return;
    after(`♻️ Fruto raro destruído: +${result.gained} fertilizantes potencializados (tem ${result.fertilizersPlus}).`);
  };
}

// ===== Efeitos de cristal ligados na simulação =====
// computeCrystalEffects(cristais, contexto) devolve {chave: pct}
// (10/20/30% por potência, já com purificação/pérolas engastadas).
// Aqui traduzimos só as chaves com gancho real e seguro no world.js
// pra frações semânticas; o resto da tabela continua só mostrado na
// tela de lapidação (proposta), sem inventar balanceamento.
// Aceita chave "cor-letra" e apelidos semânticos, pra não depender
// do nome exato que a lapidação escolher.
const fxKeyNorm = key => String(key)
  .replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase()
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[\s_.:]+/g, "-");
function fxPct(effects, aliases) {
  if (!effects || typeof effects !== "object") return 0;
  const byKey = {};
  for (const [key, value] of Object.entries(effects))
    if (Number.isFinite(Number(value))) byKey[fxKeyNorm(key)] = Number(value);
  for (const alias of aliases)
    if (alias in byKey) return byKey[alias];
  return 0;
}
function semanticCrystalFx(crystals, context, effectsOverride = null) {
  let effects = effectsOverride || {};
  if (!effectsOverride) {
    try { effects = computeCrystalEffects(crystals || [], context) || {}; }
    catch (error) { console.warn("computeCrystalEffects falhou.", error); }
  }
  const get = (...aliases) => fxPct(effects, aliases) / 100;
  // Chaves de POTENCY_EFFECT_KEYS (lapidation.js); apelidos só de reserva.
  if (context === "ranged") return {
    dmg: get("dmg", "amarelo-a"),
    cone: get("cone", "amarelo-c"),
    fireRate: get("fire-rate", "vermelho-a"),
    reload: get("reload", "vermelho-c"),
    mag: get("mag", "azul-a"),
    range: get("range", "amarelo-e"),
    projectileSpeed: get("projectile-speed", "vermelho-b"),
    eliteDmg: get("elite-dmg", "amarelo-d"),
    critChance: get("crit-chance", "roxo-a"),
    critDmg: get("crit-dmg", "roxo-b")
  };
  if (context === "melee") return {
    atkSpeed: get("attack-speed", "vermelho-a"),
    thrownDmg: get("thrown-dmg", "amarelo-a"),
    eliteDmg: get("elite-dmg", "amarelo-d"),
    critChance: get("crit-chance", "roxo-a"),
    critDmg: get("crit-dmg", "roxo-b")
  };
  return { // mech
    skillDmg: get("skill-dmg", "amarelo-a"),
    hp: get("hp", "azul-a"),
    spd: get("move-speed", "vermelho-a"),
    eliteDmg: get("elite-dmg", "amarelo-d"),
    critChance: get("crit-chance", "roxo-a"),
    critDmg: get("crit-dmg", "roxo-b")
  };
}
// Pérola do berloque vira "cristal de 1 potência" pro cálculo e entra
// a 50% em cada contexto (design 2026-12-23: berloque aplica nos 3
// contextos com metade do buff). Pérola já engastada num cristal não
// passa aqui: quem soma é o computeCrystalEffects do próprio cristal.
const pearlLetter = pearl =>
  pearl?.letter || pearl?.potency || pearl?.potencia
  || (Array.isArray(pearl?.potencies) ? pearl.potencies[0] : null)
  || pearl?.slots?.find(slot => slot?.letter)?.letter || null;
function berloquePearls() {
  const raw = vault.berloque?.pearls || [];
  return raw.map(entry => {
    if (!entry) return null;
    if (typeof entry === "string")
      return (vault.pearls || []).find(pearl => pearl?.uid === entry) || null;
    return entry;
  }).filter(Boolean);
}
function berloqueFx(context) {
  // berloqueEffects já aplica os 50% por contexto (design 2026-12-23).
  try { return semanticCrystalFx(null, context, berloqueEffects(vault, context)); }
  catch (error) {
    console.warn("berloqueEffects falhou.", error);
    return semanticCrystalFx(null, context, {});
  }
}
const addFx = (a, b) => {
  const out = { ...a };
  for (const [key, value] of Object.entries(b || {}))
    out[key] = (out[key] || 0) + (Number(value) || 0);
  return out;
};

// Extrato ativo escala a potência dos cristais atingidos só no
// snapshot da expedição (clone — o cofre não muda). Base: os 2
// sorteados na ativação; puro: todos. Duração de 3min de missão
// ainda não expira no meio da expedição: o efeito entra no snapshot
// inteiro (limite conhecido, reportado).
const extractScaledCrystals = crystals => (crystals || []).map(crystal => {
  const mult = extractMultFor(vault, crystal?.uid);
  if (mult === 1 || !crystal || typeof crystal !== "object") return crystal;
  const clone = JSON.parse(JSON.stringify(crystal));
  for (const slot of clone.slots || []) {
    if (slot.letter && Number.isFinite(Number(slot.pct)))
      slot.pct = Number(slot.pct) * mult;
    if (slot.socketed && Number.isFinite(Number(slot.socketed.powerMult)))
      slot.socketed.powerMult = Number(slot.socketed.powerMult) * mult;
  }
  return clone;
});
const upgradesSnapshot = () => {
  normalizeVaultWeapons(vault, id => !!Wep.WEAPONS[id], id => Wep.WEAPONS[id]);
  // Bônus por cópia (uid): é o da cópia equipada que vale na expedição.
  // weaponBonus (total por modelo) vai junto como fallback pra formato
  // antigo de loadout/cliente.
  const weaponCopyBonus = {};
  const weaponCopyFx = {};
  for (const copies of Object.values(vault.weaponCopies))
    for (const copy of copies) {
      weaponCopyBonus[copy.uid] = copyBonus(copy);
      // Efeito fino das potências da cópia (amarelo a/c, vermelho
      // a/c, azul a, roxo a/b), por contexto da arma.
      // Círculos (2027-01-02): cristal na cópia da arma não vale
      // mais — o efeito vem do elo de armas do mecha.
      weaponCopyFx[copy.uid] = { ranged: {}, melee: {} };
    }
  const snapshot = JSON.parse(JSON.stringify({
    weaponBonus: vault.weaponBonus, weaponCopyBonus, weaponCopyFx,
    mechBonus: vault.mechBonus,
    fruitEffect: vault.fruitEffect, offerings: vault.offerings
  }));
  // Cristais do mecha + berloque: HP (azul a) e velocidade (vermelho
  // a) entram no mechBonus DA CÓPIA do snapshot (o cofre não muda —
  // senão somaria de novo a cada expedição); dano de skill e crítico
  // de skill vão separados, porque mechBonus.dmg também vale pras
  // armas e amarelo a no mecha é só skill. ranged/melee dos cristais
  // do mecha vão junto pra arma exaltada (X não tem cristal próprio,
  // usa os do mecha — design 2026-12-22).
  // Círculos (2027-01-02): efeitos vêm dos elos de cada mecha.
  // Berloque não aplica mais (pérolas voltaram ao estoque na
  // migração); balde vazio mantém compatibilidade com cliente
  // antigo que lê crystalFx.berloque.
  const berloque = { mech: {}, ranged: {}, melee: {} };
  snapshot.crystalFx = { berloque, byMech: {} };
  const fxShape = fx => ({
    skillDmg: fx.mech.skillDmg || 0,
    eliteDmg: fx.mech.eliteDmg || 0,
    critChance: fx.mech.critChance || 0,
    critDmg: fx.mech.critDmg || 0,
    regen: fx.mech.regen || 0,
    spd: fx.mech.spd || 0,
    ranged: fx.ranged, melee: fx.melee,
    skills: fx.skills, passive: fx.passive, summon: fx.summon
  });
  for (const mechType of Object.keys(MECHS)) {
    const level = progressionOf(mechType).level;
    const fx = computeCircleEffects(vault, MECHS[mechType], level);
    snapshot.crystalFx.byMech[mechType] = fxShape(fx);
    // Link ativador: snapshot com os slots valendo pros dois
    // círculos; o world liga por 1 min ao entregar 7 carcaças
    // ao mesmo tempo (exemplo do Ygor).
    if (circleLinksOf(vault, mechType).some(link => link.type === "ativador"))
      snapshot.crystalFx.byMech[mechType].activator = fxShape(
        computeCircleEffects(vault, MECHS[mechType], level, { activatorActive: true }));
    // Link eco: pares de habilidades pro world ativar a outra grátis.
    const eco = ecoSkillPairs(vault, MECHS[mechType]);
    if (eco.length) snapshot.crystalFx.byMech[mechType].eco = eco;
    if (fx.mech.hp) {
      const bonus = snapshot.mechBonus[mechType]
        || (snapshot.mechBonus[mechType] = {});
      bonus.hp = (bonus.hp || 0) + fx.mech.hp;
    }
  }
  return snapshot;
};

function renderVaultUpgrades() {
  const box = $("vault-upgrades");
  box.replaceChildren();
  const mechType = MECHS[S.selectedMech] ? S.selectedMech : "Watcher";
  const mech = MECHS[mechType];
  const bonus = vault.mechBonus[mechType] || {};
  const title = document.createElement("div");
  title.innerHTML = `<b>Dados do ${mechType}</b>`
    + (vault.fruitEffect ? ` • Fruto ativo: ${vault.fruitEffect}` : "")
    + (Object.values(vault.offerings).some(qty => qty > 0)
      ? ` • Oferendas: ${Object.entries(vault.offerings).filter(([, q]) => q > 0).map(([q, qty]) => `${qty} ${q}`).join(", ")}` : "");
  box.append(title);
  // Cada dado com o quanto foi melhorado na frente, "+" verdinho —
  // só onde há melhoramento de verdade, sem "+0%" (Ygor 2026-12-25).
  // O 20 do Watcher é a base do dano das habilidades (stats().dmg em
  // world.js multiplica esse valor); mecha não tem "dano básico"
  // próprio. O bônus de dano do mecha vale pra habilidade e pras
  // armas de tiro e corpo a corpo.
  const stats = document.createElement("div");
  stats.className = "mech-stat-grid";
  const stat = (label, base, bonusFraction) => {
    const up = improvementText(bonusFraction);
    return `<span class="mech-stat">${label} <b>${base}</b>`
      + (up ? ` <span class="bonus-up">${up}</span>` : "") + `</span>`;
  };
  stats.innerHTML =
    stat("❤️ Vida", mech.hp, bonus.hp)
    + stat("⚔️ Dano de habilidades", mech.damage, bonus.dmg)
    + stat("🏃 Velocidade", mech.speed, bonus.spd)
    + `<span class="mech-stat">⚡ Energia <b>${mech.energy}</b></span>`
    + `<span class="mech-stat">📐 Tamanho <b>${mech.size.w}×${mech.size.h}</b></span>`;
  box.append(stats);

  const addButton = (label, enabled, action) => {
    const button = document.createElement("button");
    button.textContent = label;
    button.disabled = !enabled;
    button.onclick = () => { action(); saveVault(); renderVault(); };
    box.append(button);
  };
  // Círculos (2027-01-02): cristal e glândula equipam nos elos.
  const circleFx = computeCircleEffects(vault, mech, progressionOf(mechType).level);
  const activeCount = circleFx.summary.filter(item => item.status === "active").length;
  const line = document.createElement("div");
  line.innerHTML = `◯ Círculos do ${mech.name}: <b>${activeCount} efeito(s) ativo(s)</b>`
    + (circleFx.summary.length
      ? `<div class="crystal-list">` + circleFx.summary.map(item =>
          `<div class="crystal-row"><span class="crystal-main"><b>${escapeHtml(item.circle)}</b> `
          + `${escapeHtml(item.name)} — ${escapeHtml(item.effect || item.reason || item.status)}`
          + `</span></div>`).join("") + `</div>`
      : " — nenhum slot preenchido ainda.");
  box.append(line);
  addButton(`◯ Abrir os círculos do ${mech.name}`, true,
    () => openCirclesScreen(mechType));
  for (const quality of ["podre", "perfeito", "raro"]) {
    addButton(`🍎 Comer fruto ${quality}`, vault.fruits[quality] > 0, () => {
      vault.fruits[quality]--;
      vault.fruitEffect = quality;
    });
    addButton(`🍎 Levar fruto ${quality} de oferenda`, vault.fruits[quality] > 0, () => {
      vault.fruits[quality]--;
      vault.offerings[quality] = (vault.offerings[quality] || 0) + 1;
    });
  }
}


// ===== Área de fabricação (lobby): fila com tempo persistida no cofre =====
const CRYSTAL_Q = ["rutilado", "perfeito", "aspero"];
// Ordem de consumo na fabricação (melhor primeiro, como já era).
// Hologênica fica fora: sem efeito aplicado ainda, não queima.
const GLAND_Q = ["evoluida", "mutagenica", "apatica"];
function ingredientCount(bag, qualities) {
  return qualities.reduce((a, q) => a + (bag[q] || 0), 0);
}
function nextCraftJobUid() {
  vault.craftSeq = (Number(vault.craftSeq) || 0) + 1;
  return `fabricacao#${vault.craftSeq}`;
}
let craftRoughTarget = null; // uid da fabricação esperando escolha do áspero
function completeCraftQueue() {
  const now = Date.now();
  // Modificação de cristal vencida entra na arma e promove a fila.
  let changed = completeCrystalApplyJobs(vault, Wep.WEAPONS, now);
  if (completeLinkCrafts(vault, now).length) changed = true;
  vault.craftQueue = vault.craftQueue.filter(job => {
    if (job.kind === "crystal-apply" || job.kind === "crystal-remove") return true; // tratado acima
    if (job.readyAt > now) return true;
    changed = true;
    if (job.kind === "gland-removal") {
      // Tirar glândula (1 hora): rola a chance de morte por nível;
      // viva volta pro cofre, morta some. Bônus genérico descontado.
      finishGlandRemoval(vault, job.targetId, job.glandUid);
    } else if (job.kind === "weapon") {
      vault.arsenal[job.targetId] = (vault.arsenal[job.targetId] || 0) + 1;
      // Registro da cópia pro desmanche devolver o que estava nela.
      // Fila antiga com glândula continua valendo (só não entra mais).
      // Círculos (2027-01-02): cristal/glândula da fila antiga
      // voltam ao estoque; a cópia nasce sem peça equipada.
      returnCrystals(vault, (job.crystals || [])
        .map(raw => normalizeCrystal(raw, vault)));
      for (const gland of job.glands || [])
        if (gland?.uid && !(vault.glandItems || []).some(item => item.uid === gland.uid))
          (vault.glandItems ||= []).push(gland);
      (vault.weaponCopies[job.targetId] ||= []).push({
        uid: nextCopyUid(vault, job.targetId),
        crystals: [], glands: [],
        paid: job.paid || null
      });
      syncWeaponBonus(vault);
    } else if (job.kind === "mech") {
      if (!vault.ownedMechs.includes(job.targetId)) vault.ownedMechs.push(job.targetId);
      vault.mechBonus[job.targetId] = vault.mechBonus[job.targetId] || {};
      // Círculos (2027-01-02): ingredientes da fila antiga voltam
      // ao estoque pra equipar nos elos, sem bônus genérico.
      returnCrystals(vault, (job.crystals || [])
        .map(raw => normalizeCrystal(raw, vault)));
      for (const gland of job.glands || [])
        if (gland?.uid && !(vault.glandItems || []).some(item => item.uid === gland.uid))
          (vault.glandItems ||= []).push(gland);
    }
    return false;
  });
  if (changed) saveVault();
  return changed;
}
function fmtRemaining(ms) {
  if (ms <= 0) return "pronto";
  const h = Math.floor(ms / 3600000), m = Math.ceil((ms % 3600000) / 60000);
  return h ? `${h}h${String(m).padStart(2, "0")}` : `${m}min`;
}
// Trava de cristal equipado (Ygor 2026-12-28): tirar/melhorar
// demora e o dono fica travado — arma fora das configurações,
// mecha sem jogar — até o trabalho terminar.
function hostLockText(job, hostName) {
  if (!job) return "";
  const what = job.kind === "crystal-remove" ? "tirando cristal"
    : job.kind === "crystal-apply" ? "em melhoramento"
    : job.action === "polimento" ? "polindo cristal"
    : job.action === "purificacao" ? "purificando cristal"
    : job.action === "perfuracao" ? "perfurando cristal"
    : "melhorando cristal";
  return job.waiting
    ? `🔒 ${hostName} travado (${what}, esperando na fila)`
    : `🔒 ${hostName} travado (${what} — faltam ${fmtRemaining((job.readyAt || 0) - Date.now())})`;
}
const mechLockJob = mechType => {
  completeCraftQueue();
  return mechCrystalLockJob(vault, mechType);
};
function guardMechPlayable() {
  readLobbySelection();
  const job = mechLockJob(S.selectedMech);
  if (!job) return true;
  showToast(hostLockText(job, MECHS[S.selectedMech]?.name || S.selectedMech)
    + " — espera terminar ou escolhe outro mecha.");
  refreshLobbyMechs();
  return false;
}
// Arma pronta que saiu das configurações: oferece reequipar,
// uma caixinha por configuração de onde ela saiu (Ygor
// 2026-12-28). Marcou, volta naquela; não marcou, não volta.
function maybeShowReequipOffer() {
  if (document.getElementById("reequip-offer")) return;
  if ($("lobby")?.classList.contains("hide")) return;
  if (!$("lapidation")?.classList.contains("hide")) return;
  completeCraftQueue();
  const offer = pendingReequipOffers(vault)[0];
  if (!offer) return;
  const def = Wep.WEAPONS[offer.weaponId];
  if (!def) { declineReequipOffer(vault, offer.uid); saveVault(); return; }
  const ov = document.createElement("div");
  ov.id = "reequip-offer";
  ov.className = "ov";
  ov.innerHTML = `<div class="box">
    <h2>🛠️ ${escapeHtml(def.name)} ficou pronta</h2>
    <p>Você gostaria de reequipar a arma? Marque as configurações
    pra onde ela volta:</p>
    ${(offer.places || []).map((place, i) => {
      if (place.pilot) return `<label class="reequip-place"><input type="checkbox"
        data-reequip-place="${i}" checked>
        🔫 Piloto — pistola própria</label>`;
      const mech = MECHS[place.mechType];
      const letter = mech?.configs[place.configIndex]?.letter
        || String(place.configIndex + 1);
      return `<label class="reequip-place"><input type="checkbox"
        data-reequip-place="${i}" checked>
        ${escapeHtml(mech?.name || place.mechType)} — configuração ${escapeHtml(letter)} posição ${(place.slot ?? 0) + 1}</label>`;
    }).join("")}
    <div class="reequip-actions">
      <button type="button" data-reequip-yes>✔️ Reequipar nas marcadas</button>
      <button type="button" data-reequip-no>Não, deixar guardada</button>
    </div>
  </div>`;
  ov.onclick = event => {
    if (event.target.closest("[data-reequip-no]")) {
      declineReequipOffer(vault, offer.uid);
      saveVault(); ov.remove(); refreshLobbyMechs();
      showToast(`${def.name} ficou guardada no cofre.`);
      maybeShowReequipOffer();
      return;
    }
    if (!event.target.closest("[data-reequip-yes]")) return;
    const places = [...ov.querySelectorAll("[data-reequip-place]")]
      .filter(input => input.checked)
      .map(input => offer.places[Number(input.dataset.reequipPlace)]);
    const result = acceptReequipOffer(vault, offer.uid, {
      places,
      equipChecked: place => {
        if (place.pilot)
          return equipPilotWeaponCopy(vault, def.id, offer.copyUid, def);
        const config = MECHS[place.mechType]?.configs[place.configIndex];
        return config
          ? equipCopyChecked(vault, place.mechType, place.configIndex,
              def, offer.copyUid, config, Wep.canFitWeapons, place.slot)
          : { ok: false, reason: "sem-config" };
      }
    });
    saveVault(); ov.remove(); refreshLobbyMechs();
    if (!$("hangar-panel")?.classList.contains("hide")) renderHangarPanel();
    showToast(result.equipped.length
      ? `✔️ ${def.name} de volta em ${result.equipped.length} configuração(ões).`
        + (result.skipped.length
          ? ` ${result.skipped.length} não coube(m) agora.` : "")
      : `${def.name} ficou guardada no cofre.`);
    maybeShowReequipOffer();
  };
  document.body.appendChild(ov);
}
// Seletor de cristais recolhido num <details>, pra lista individual
// não pesar em cada cartão de fabricação.
function crystalPickerDetails(capacity, bonusText, onChange = null) {
  const details = document.createElement("details");
  details.className = "crystal-picks";
  const summary = document.createElement("summary");
  summary.innerHTML = `${catIcon("cristal")} Escolher cristais (até ${capacity})`;
  const picker = createCrystalBrowser({ capacity, bonusText, onChange });
  details.append(summary, picker.el);
  return { details, picker };
}
function renderCraft() {
  completeCraftQueue();
  const info = $("craft-info"), queue = $("craft-queue"),
    weapons = $("craft-weapons"), mechs = $("craft-mechs"), linksEl = $("craft-links");
  if (!info) return;
  $("craft-tabs").innerHTML = areaTabsHtml("craft",
    [["ver", "👀 Ver disponível"], ["armas", "🔫 Fabricar armas"],
     ["mechas", "🤖 Fabricar mechas"], ["links", "🔗 Fabricar links"]], craftTab);
  wireAreaTabs(renderCraft);
  for (const tab of ["ver", "armas", "mechas", "links"])
    $(`craft-tab-${tab}`)?.classList.toggle("hide", craftTab !== tab);
  info.innerHTML = `<span class="res-bar">`
    + resChip(RESOURCE_ICONS.mat, "Mat", vault.mat)
    + resChip(RESOURCE_ICONS.crystal, "cristais", crystalCount(vault))
    + resChip(RESOURCE_ICONS.gland, "glândulas", ingredientCount(vault.glands, GLAND_Q))
    + resChip(RESOURCE_ICONS.fragment, "fragmentos", fragmentsText(vault.diagFragments, vault.wildDiag))
    + resChip("⏩", "acelerar", "1000 Mat = -1h")
    + resChip(catIcon("cristal"), "áspero sem modificação", "-30min numa fila")
    + `</span>`;
  queue.replaceChildren();
  if (!vault.craftQueue.length) queue.innerHTML = `<p class="agro-hint">Nada em andamento agora — fabrique nas guias acima.</p>`;
  const roughStock = listRoughAccelerators(vault);
  vault.craftQueue.forEach((job, index) => {
    const row = document.createElement("div");
    row.className = "card job-card";
    const name = job.kind === "link" ? `🔗 ${LINK_LABEL[job.targetId] || "Link"}`
      : job.kind === "weapon" ? Wep.WEAPONS[job.targetId]?.name
      : job.kind === "gland-removal" ? `tirar glândula do ${job.targetId}`
      : job.kind === "crystal-apply"
        ? `${Wep.WEAPONS[job.targetId]?.name || job.targetId} em melhoramento (💎 ${(job.crystals || []).map(c => crystalLabel(normalizeCrystal(c, vault))).join(" + ")})`
        : job.kind === "crystal-remove"
          ? job.host?.type === "mech"
            ? `${MECHS[job.targetId]?.name || job.targetId} travado tirando cristal (💎 ${(job.crystals || []).map(c => crystalLabel(normalizeCrystal(c, vault))).join(" + ")})`
            : `${Wep.WEAPONS[job.targetId]?.name || job.targetId} travada tirando cristal (💎 ${(job.crystals || []).map(c => crystalLabel(normalizeCrystal(c, vault))).join(" + ")})`
          : job.targetId;
    row.textContent = job.waiting
      ? `⏳ ${name} — esperando na fila (começa quando a modificação atual terminar) `
      : `🛠️ ${name} — faltam ${fmtRemaining(job.readyAt - Date.now())} `;
    if (job.kind === "crystal-apply" || job.kind === "crystal-remove") {
      const cancel = document.createElement("button");
      cancel.textContent = job.kind === "crystal-remove"
        ? "✖ Cancelar (cristal fica no dono)" : "✖ Cancelar (cristal volta)";
      cancel.onclick = () => {
        if (cancelCrystalApply(vault, job.uid).ok) {
          saveVault(); renderCraft(); refreshLobbyMechs();
          showToast(job.kind === "crystal-remove"
            ? "Retirada cancelada: cristal ficou no dono, liberado."
            : "Modificação cancelada: cristal de volta no cofre, arma liberada.");
        }
      };
      row.append(cancel);
    }
    const acc = document.createElement("button");
    acc.textContent = "⏩ Acelerar 1h (1000 Mat)";
    acc.disabled = vault.mat < 1000 || job.waiting;
    acc.onclick = () => {
      if (vault.mat < 1000) return;
      vault.mat -= 1000;
      vault.craftQueue[index].readyAt -= 3600000;
      saveVault(); renderCraft(); refreshLobbyMechs();
    };
    row.append(acc);
    // Áspero sem nenhuma modificação adianta 30min: toca, escolhe
    // qual áspero gasta (lista só com os sem modificação).
    const roughBtn = document.createElement("button");
    roughBtn.textContent = `💎 Áspero sem modificação -${ROUGH_ACCELERATE_MS / 60000}min (${roughStock.length})`;
    roughBtn.disabled = !roughStock.length || job.waiting;
    roughBtn.onclick = () => {
      craftRoughTarget = craftRoughTarget === job.uid ? null : job.uid;
      renderCraft();
    };
    row.append(roughBtn);
    if (craftRoughTarget === job.uid && roughStock.length) {
      const picker = document.createElement("div");
      picker.className = "rough-picker";
      const hint = document.createElement("div");
      hint.textContent = "Gastar qual áspero sem modificação pra adiantar 30min?";
      picker.append(hint);
      for (const rough of roughStock) {
        const pick = document.createElement("button");
        pick.textContent = `Gastar ${crystalLabel(rough)} — ${crystalPotenciesText(rough)}`;
        pick.onclick = () => {
          const result = accelerateWithRoughCrystal(vault,
            { kind: "fabricacao", jobUid: job.uid }, rough.uid);
          craftRoughTarget = null;
          if (!result.ok) { showToast(result.reason); renderCraft(); return; }
          completeCraftQueue();
          saveVault(); renderCraft(); refreshLobbyMechs();
          showToast("💎 Áspero gasto: fabricação adiantada em 30min.");
        };
        picker.append(pick);
      }
      row.append(picker);
    }
    if (job.kind === "weapon")
      row.append(crystalSlotsEl(Wep.WEAPONS[job.targetId], job.crystals || [], job.glands || []).row);
    const jobDef = (job.kind === "weapon" || job.kind === "crystal-apply"
        || (job.kind === "crystal-remove" && job.host?.type === "weapon"))
      ? Wep.WEAPONS[job.targetId] : null;
    if (hasWeapon3D(jobDef)) {
      // Em andamento: só o wireframe AZUL da arma (Ygor 2026-12-28),
      // nada de modelo cinza.
      const stage = document.createElement("div");
      stage.className = "weapon-3d-stage job-wireframe";
      row.append(stage);
      queueMicrotask(() => weaponBlueprintImage(jobDef, 0x38bdf8).then(url => {
        if (!url || !stage.isConnected) return;
        const img = document.createElement("img");
        img.className = "weapon-blueprint-img";
        img.alt = `Wireframe: ${jobDef.name}`;
        img.src = url;
        stage.replaceChildren(img);
      }));
    }
    queue.append(row);
  });
  weapons.replaceChildren();
  // Jogador novo (sem diagrama liberado): a tela explica o caminho em
  // vez de mostrar só um cartão que ele ainda não pode pagar.
  if (!vault.unlockedWeapons.length) {
    const hint = document.createElement("div");
    hint.className = "card craft-hint";
    hint.textContent = "📘 Aqui você fabrica cópias das armas cujo diagrama já liberou. "
      + "Fragmentos de diagrama caem na expedição e só revelam ao sair da missão: "
      + `juntando ${Wep.DIAGRAM_FRAGMENTS.S} de um tamanho, um modelo daquele tamanho libera. `
      + "A Blaster Alpha já vem liberada — a receita dela pede Mat e partes de carcaça, "
      + "que você coleta na expedição.";
    weapons.append(hint);
  }
  const craftQuery = ($("craft-filter-query")?.value || "").trim().toLowerCase();
  const craftKind = $("craft-filter-kind")?.value || "";
  const craftSize = $("craft-filter-size")?.value || "";
  Object.values(Wep.WEAPONS)
    .filter(def => vault.unlockedWeapons.includes(def.id) || def.id === "blaster-a")
    .filter(def => (!craftKind || def.kind === craftKind)
      && (!craftSize || def.size === craftSize)
      && (!craftQuery || def.name.toLowerCase().includes(craftQuery)))
    .forEach(def => {
      const card = document.createElement("div"); card.className = "card arsenal-card";
      const title = document.createElement("b");
      title.textContent = `${def.name} (${SIZE_LABEL[def.size]}) — ${Wep.craftHours(def)}h`;
      const capacity = 0; // círculos: cristal vai no elo, não na fabricação
      const line = document.createElement("div");
      line.textContent = `Receita: ${recipeText(def)} • Cópias: ${vault.arsenal[def.id] || 0}`
        + " • Cristal vai nos círculos do mecha";
      // Espaços de cristal do cartão acompanham a escolha no seletor.
      const blueprint = hasWeapon3D(def) ? blueprintEl(def) : null;
      const slots = blueprint ? blueprint.slots : crystalSlotsEl(def);
      const refreshSlots = uids => {
        const byUid = new Map(listAvailableCrystals(vault).map(c => [c.uid, c]));
        slots.update(uids.map(uid => byUid.get(uid)).filter(Boolean));
      };
      // Arma não usa glândula. Cristais individuais até a capacidade
      // do tamanho (pequena 1, média 2, grande 3, exaltada 0 — usa os
      // do mecha), quem escolhe é o jogador, peça por peça.
      const { details: picks, picker } = capacity > 0
        ? crystalPickerDetails(capacity,
            c => crystalPotenciesText(c), refreshSlots)
        : { details: document.createElement("div"), picker: null };
      const btn = document.createElement("button");
      const afford = canAfford(vault.mat, vault.mobParts, def);
      btn.disabled = !afford;
      btn.textContent = afford ? "Fabricar" : `Falta material (${recipeText(def)})`;
      btn.onclick = () => {
        const chosen = picker ? picker.selectedUids() : [];
        if (!canAfford(vault.mat, vault.mobParts, def)) return;
        if (!crystalSelectionOk(chosen, vault, capacity)) {
          showToast("Cristais insuficientes pra essa escolha.");
          return;
        }
        const paid = payRecipe(vault, vault.mobParts, def);
        const crystals = takeCrystalsByUid(vault, chosen, capacity);
        vault.craftQueue.push({ uid: nextCraftJobUid(), kind: "weapon", targetId: def.id, crystals,
          glands: [], paid,
          startedAt: Date.now(), readyAt: Date.now() + Wep.craftHours(def) * 3600000 });
        saveVault(); renderCraft();
        showToast(`🛠️ Fabricando ${def.name} — fica pronta em ${Wep.craftHours(def)}h.`);
      };
      if (blueprint) {
        card.append(blueprint.sheet, title, weaponStatsEl(def), line, picks, btn);
      } else {
        card.append(weaponIcon(def), title, weaponStatsEl(def), line, slots.row, picks, btn);
      }
      weapons.append(card);
    });
  mechs.replaceChildren();
  Object.values(MECHS).forEach(mech => {
    const owned = vault.ownedMechs.includes(mech.id);
    const blueprint = vault.unlockedMechBlueprints.includes(mech.id);
    const prog = progressionOf(mech.id);
    const card = document.createElement("div"); card.className = "card";
    const title = document.createElement("b");
    title.textContent = `${mech.name} — dificuldade ${mech.difficulty} • energia ${mech.energy}`
      + ` • nível ${prog.level} • ${owned ? "seu" : blueprint ? "diagrama liberado" : "🔒 sem diagrama X"}`;
    const line = document.createElement("div");
    line.textContent = "Fabricação 5h • cristal e glândula equipam nos círculos do mecha"
      + (owned ? " (reforja)" : "");
    const mechRoom = 0; // círculos: sem cristal na fabricação
    const { details: cPicks, picker: cPicker } = mechRoom > 0
      ? crystalPickerDetails(Math.min(3, mechRoom),
          c => crystalPotenciesText(c))
      : { details: document.createElement("div"), picker: null };
    const gSel = document.createElement("select");
    [0].forEach(n => gSel.add(new Option("🧬 glândula equipa nos círculos", n)));
    const btn = document.createElement("button");
    btn.textContent = owned ? "Reforjar (5h)" : "Fabricar mecha (5h)";
    btn.disabled = !owned && !blueprint;
    btn.onclick = () => {
      const chosen = cPicker ? cPicker.selectedUids() : [];
      const ng = +gSel.value;
      if (!crystalSelectionOk(chosen, vault, 3)
        || (vault.mechCrystals[mech.id] || []).length + chosen.length
          > mechCrystalCapacity(mech)
        || ingredientCount(vault.glands, GLAND_Q) < ng) {
        showToast(`Capacidade de cristais do ${mech.name}: ${mechCrystalCapacity(mech)}.`);
        return;
      }
      const crystals = takeCrystalsByUid(vault, chosen, 3);
      const glands = takeGlands(vault, GLAND_Q, ng) || [];
      vault.craftQueue.push({ uid: nextCraftJobUid(), kind: "mech", targetId: mech.id, crystals, glands,
        startedAt: Date.now(), readyAt: Date.now() + 5 * 3600000 });
      saveVault(); renderCraft();
      showToast(`🛠️ ${owned ? "Reforjando" : "Fabricando"} ${mech.name} — fica pronto em 5h.`);
    };
    card.append(title, line, cPicks, gSel, btn);
    mechs.append(card);
  });
  if (linksEl) {
    linksEl.replaceChildren();
    const placed = Object.values(vault.circleLinks || {}).flat();
    const LINK_DESC = {
      alternador: "Passa 1 slot de um círculo pra outro adjacente (empilha: 2 links = 2 slots).",
      ativador: "Ao entregar 7 carcaças ao mesmo tempo, os slots dos dois círculos linkados valem pros dois por 1 minuto.",
      espelho: "Um círculo copia 25% dos efeitos do vizinho, valendo pela tabela dele. Ex.: amarelo perfeito na habilidade 1 da Opressor (+15% buff mais forte) com espelho na passiva rende também +12,5% de primeiro tiro multiplicado.",
      conversor: "Troca o tipo de um slot de cada lado: um losango vira círculo e um círculo vira losango (troca uma glândula com um cristal).",
      parasita: "Um círculo apaga (fica pequenininho e branco, efeitos zerados) e o outro dobra. Só entre círculos funcionais.",
      eco: "Disparar uma habilidade linkada ativa a outra sozinha, grátis.",
      ponte: "Liga círculos que não são adjacentes e fica latente, sem fazer nada. Ela tem 2 slots: ponha 2 links iguais ali dentro e a ponte ganha a função deles entre os dois círculos."
    };
    for (const type of LINK_TYPES) {
      const recipe = LINK_CRAFT[type];
      const card = document.createElement("div"); card.className = "card";
      const title = document.createElement("b");
      title.textContent = `${LINK_ICON[type]} ${LINK_LABEL[type]} — ${fmtRemaining(recipe.ms)}`;
      const line = document.createElement("div");
      line.textContent = LINK_DESC[type]
        + ` Receita: ${recipe.mat} Mat • No estoque: ${freeLinkCount(vault, type)}`
        + ` • Colocados: ${placed.filter(l => l.type === type).length}`;
      const btn = document.createElement("button");
      btn.disabled = vault.mat < recipe.mat;
      btn.textContent = btn.disabled
        ? `Falta material (${recipe.mat} Mat)` : `Fabricar (${recipe.mat} Mat)`;
      btn.onclick = () => {
        const result = startLinkCraft(vault, type, { uid: nextCraftJobUid() });
        if (!result.ok) { showToast(result.message); return; }
        saveVault(); renderCraft();
        showToast(`🛠️ Fabricando ${LINK_LABEL[type].toLowerCase()} — pronto em ${fmtRemaining(recipe.ms)}.`);
      };
      card.append(title, line, btn);
      linksEl.append(card);
    }
  }
}
// Exclamação de novidade (Ygor 2026-12-27): "!" no botão do menu que
// ganhou coisa nova; abrir o menu marca como visto e o "!" sai.
const MENU_BADGE_BUTTONS = {
  montagem: "b-hangar-configs", arsenal: "b-vault", fabricacao: "b-craft",
  lapidacao: "b-lapidation", biolaboratorio: "b-biolab",
  agroarea: "b-agroarea", mundo: "b-solo",
};
const visitedWorldCodes = () => loadVisitedWorlds().map(w => w.code);
function refreshMenuBadges() {
  const novelties = menuNovelties(vault, visitedWorldCodes());
  for (const [key, id] of Object.entries(MENU_BADGE_BUTTONS)) {
    const btn = $(id);
    if (!btn) continue;
    let badge = btn.querySelector(".menu-new-badge");
    if (novelties[key] && !badge) {
      badge = document.createElement("span");
      badge.className = "menu-new-badge";
      badge.textContent = "!";
      badge.setAttribute("aria-label", "Novidade");
      btn.appendChild(badge);
    } else if (!novelties[key] && badge) badge.remove();
  }
}
function markMenuSeenAndRefresh(key) {
  if (markMenuSeen(vault, key, visitedWorldCodes())) saveVault();
  refreshMenuBadges();
}
function refreshLobbyMechs() {
  const sel = $("sel-mech");
  if (!sel) return;
  Array.from(sel.options || []).forEach(opt => {
    const mech = MECHS[opt.value];
    const owned = vault.ownedMechs.includes(opt.value);
    opt.disabled = !owned;
    opt.textContent = mech
      ? `${mech.name} Nv.${progressionOf(opt.value).level}${owned ? "" : " 🔒"}${mechCrystalLockJob(vault, opt.value) ? " 🔒 travado" : ""}`
      : opt.value;
  });
  if (MECHS[S.selectedMech] && vault.ownedMechs.includes(S.selectedMech))
    sel.value = S.selectedMech;
  if (sel.selectedOptions?.[0]?.disabled) {
    sel.value = validSelectedMech(sel.value);
    S.selectedMech = sel.value;
    vault.selectedMech = sel.value;
  }
  const info = $("mech-info");
  if (info) {
    const mech = MECHS[sel.value], prog = progressionOf(sel.value);
    const lockJob = mech ? mechCrystalLockJob(vault, sel.value) : null;
    info.textContent = mech
      ? `${mech.name}: dificuldade ${mech.difficulty} • energia ${mech.energy} • nível ${prog.level}/10`
        + ` • atributos ${prog.level >= 9 ? 100 : prog.level >= 6 ? 75 : prog.level >= 3 ? 50 : 25}%`
        + (lockJob ? ` • ${hostLockText(lockJob, mech.name)}` : "")
      : "";
  }
  const vmat = $("v-mat"); if (vmat) vmat.textContent = vault.mat;
  const vdiag = $("v-diag"); if (vdiag) vdiag.textContent = vault.diag;
  const vcrystals = $("v-crystals");
  if (vcrystals) vcrystals.textContent = crystalCount(vault);
  const vglands = $("v-glands");
  if (vglands) vglands.textContent = ingredientCount(vault.glands, GLAND_Q);
  const vfruits = $("v-fruits");
  if (vfruits) vfruits.textContent = Object.values(vault.fruits || {}).reduce((a, b) => a + (Number(b) || 0), 0);
  const dots = $("hangar-dots");
  if (dots) dots.innerHTML = Object.keys(MECHS).map(id =>
    `<span class="hangar-dot${id === sel.value ? " on" : ""}${vault.ownedMechs.includes(id) ? "" : " locked"}"></span>`).join("");
  refreshMenuBadges();
  maybeShowReequipOffer();
}

function copyCrystalsText(copy) {
  const parts = [
    ...(copy?.crystals || []).map(c => crystalLabel(c)),
    ...(copy?.glands || []).map(gland => `🧬 ${glandLabel(gland)}`)
  ];
  return parts.length ? parts.join(" • ") : "sem cristal";
}
function copyBonusText(copy) {
  // Sem frase explicativa (Ygor 2026-12-28): o espacinho visual
  // mostra o cristal; aqui só o bônus em % quando ele existe.
  const pct = Math.round(copyBonus(copy) * 100);
  return pct ? `+${pct}% dano` : "";
}
// Espacinhos clicáveis da cópia: vazio abre a janelinha de
// escolher cristal; cheio abre o detalhe da arma.
function copySlotsEl(mechType, def, copy) {
  // Círculos (2027-01-02): arma não tem mais espacinho de cristal;
  // o efeito vem do elo de armas do mecha.
  const row = document.createElement("div");
  row.className = "copy-circle-link";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = "◯ Círculos";
  btn.title = "Abrir os círculos do mecha";
  btn.onclick = () => openCirclesScreen(mechType);
  row.append(btn);
  return row;
}
// Onde a cópia está equipada (pode ser vários mechas/configs).
function copyPlacesText(uid) {
  const improving = copyImprovingJob(vault, uid);
  if (improving) return hostLockText(improving, "arma");
  const places = copyEquippedPlaces(vault, uid);
  if (!places.length) return "livre";
  return "equipada em " + places.map(at => at.pilot
    ? "Piloto"
    : `${at.mechType} ${MECHS[at.mechType]?.configs[at.configIndex]?.letter || ""} posição ${(at.slot ?? 0) + 1}`).join(", ");
}

// Janelinha de escolher cristal pra instalar numa cópia (grid +
// filtros combináveis). Abre do detalhe da arma e direto do
// espacinho vazio na Montagem (Ygor 2026-12-28).
function openCrystalPickerWindow(mechType, def, uid, onDone = null, opts = {}) {
  // Círculos (2027-01-02): cristal não instala mais na arma.
  openCirclesScreen(mechType);
  return true;
}
// Detalhe de UMA cópia: atributos, cristais dela e ações nela.
function openWeaponDetail(mechType, def, uid) {
  document.getElementById("weapon-detail")?.remove();
  normalizeVaultWeapons(vault, id => !!Wep.WEAPONS[id], id => Wep.WEAPONS[id]);
  const copy = findCopy(vault, def.id, uid);
  if (!copy) return;
  const mech = MECHS[mechType];
  const config = mech.configs[vaultConfigIndex] || mech.configs[0];
  const loadouts = mechLoadouts(mechType);
  const at = copyEquippedAt(vault, uid);
  const inThisConfig = copyInConfig(vault, mechType, vaultConfigIndex, uid);
  const bonus = copyBonus(copy);
  completeCraftQueue();
  const improvingJob = copyImprovingJob(vault, uid);
  const ov = document.createElement("div");
  ov.id = "weapon-detail";
  ov.className = "ov";
  const crystalLines = [
    ...(copy.crystals || []).map(raw => {
      const c = normalizeCrystal(raw, vault);
      return crystalCardHtml(c,
        `${escapeHtml(crystalPotenciesText(c))} • ${escapeHtml(crystalModsText(c))}`)
        + (improvingJob ? "" : `<button type="button" data-detail-remove-crystal="${escapeHtml(c.uid)}">💎 Tirar este cristal (${fmtRemaining(CRYSTAL_REMOVE_MS)} — arma travada, fora das configurações)</button>`);
    }),
    ...(copy.glands || []).map(gland =>
      `<div class="crystal-row"><span class="crystal-main"><b>🧬 Glândula ${glandLabel(gland)}</b>`
      + `<span class="copy-sub"><span class="bonus-up">+${Math.round((GLAND_BONUS[glandQualityOf(gland)] || 0) * 100)}% dano</span></span></span></div>`),
  ];
  ov.innerHTML = `<div class="box">
    <h2>${def.name}</h2>
    <div>${improvingJob ? escapeHtml(hostLockText(improvingJob, def.name)) + " — fora das configurações até ficar pronta" : at ? copyPlacesText(uid) : "Livre no cofre"}</div>
    ${improvingJob && improvingJob.crystals?.length ? `<div>💎 ${improvingJob.crystals.map(c => escapeHtml(crystalLabel(normalizeCrystal(c, vault)))).join(" + ")}</div>` : ""}
    ${improvingJob && ["crystal-apply", "crystal-remove"].includes(improvingJob.kind) ? `<button type="button" data-detail-cancel-apply>✖ Cancelar (${improvingJob.kind === "crystal-remove" ? "cristal fica na arma" : "cristal volta ao cofre"})</button>` : ""}
    <div class="weapon-stats">${weaponStatsLines(def).map(line => `<div>${line}</div>`).join("")}</div>
    <div><b>Melhoramento vem dos círculos do mecha</b></div>
    ${crystalLines.length
      ? `<div class="crystal-list crystal-applied-list">${crystalLines.join("")}</div>`
      : ""}
    <div>Dano com melhoramento: <b>${Math.round(def.dmg * (1 + bonus))}</b>`
    + (improvementText(bonus)
      ? ` <span class="bonus-up">${improvementText(bonus)}</span>` : "") + `</div>
    <div data-detail-slots></div>
    <div data-detail-crystal-picker></div>
    <button type="button" data-detail-equip>Equipar esta cópia na ${config.letter}</button>
    <button type="button" data-detail-dismantle>♻️ Desmanchar 1 cópia</button>
    <div class="menu-foot"><button type="button" data-detail-close class="menu-foot-close">Fechar</button><button type="button" class="menu-help-btn" data-detail-help aria-label="Ajuda: Inventário / Arsenal">?</button></div>
  </div>`;
  const close = () => ov.remove();
  const equipBtn = ov.querySelector("[data-detail-equip]");
  equipBtn.disabled = !!improvingJob || inThisConfig
    || !Wep.canFitWeapons([...loadoutIds(loadouts[vaultConfigIndex]), def.id], config);
  equipBtn.title = improvingJob ? "Travada: volta quando o trabalho de cristal terminar"
    : inThisConfig ? "Esta cópia já está nesta config" : "";
  const detailRoom = Math.max(0,
    weaponCrystalCapacity(def) - (copy.crystals || []).length);
  // Ao clicar num cristal, Aplicar/Selecionar outro aparecem logo
  // abaixo do grid, sem descer a página (Ygor 2026-12-28).
  // Escolher cristal pra instalar: JANELINHA própria com grid e
  // filtros combináveis dentro (Ygor 2026-12-28), não lista
  // um embaixo do outro na tela da arma.
  const pickerHost = ov.querySelector("[data-detail-crystal-picker]");
  if (!improvingJob) {
    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.textContent = "◯ Abrir os círculos do mecha";
    openBtn.title = "Cristal agora vai nos elos do mecha, não na arma";
    openBtn.onclick = () => openCrystalPickerWindow(mechType, def, uid);
    pickerHost.append(openBtn);
  }
  const dismantleBtn = ov.querySelector("[data-detail-dismantle]");
  dismantleBtn.disabled = !!improvingJob
    || (def.id === "blaster-a" && (vault.arsenal[def.id] || 0) <= 1);
  dismantleBtn.title = at ? "Sai de todas as configs ao desmanchar" : "";
  let detailDownOutside = false;
  ov.addEventListener("pointerdown", event => {
    detailDownOutside = event.target === ov;
  });
  ov.addEventListener("click", event => {
    if ((detailDownOutside && event.target === ov)
      || event.target.closest("[data-detail-close]")) return close();
    if (event.target.closest("[data-detail-equip]")) {
      const result = equipWeaponCopy(vault, mechType, vaultConfigIndex, def.id, uid);
      if (result.ok) { saveVault(); close(); renderVault(); }
      return;
    }
    const removeCrystalBtn = event.target.closest("[data-detail-remove-crystal]");
    if (removeCrystalBtn) {
      if (!confirm(`Tirar esse cristal da ${def.name}? Leva ${fmtRemaining(CRYSTAL_REMOVE_MS)} e a arma fica travada, fora das configurações, até terminar. Depois o cristal volta ao cofre e o jogo oferece reequipar a arma.`)) return;
      const result = enqueueCrystalRemoval(vault,
        { type: "weapon", weaponId: def.id, copyUid: uid },
        removeCrystalBtn.dataset.detailRemoveCrystal,
        { jobUid: nextCraftJobUid() });
      if (!result.ok) { showToast(result.message); return; }
      saveVault(); close(); renderVault(); refreshLobbyMechs();
      showToast(result.waiting
        ? `⏳ ${def.name} travada esperando na fila pra tirar o cristal.`
        : `🔒 Tirando o cristal da ${def.name} — ${fmtRemaining(CRYSTAL_REMOVE_MS)}, arma travada.`);
      openWeaponDetail(mechType, def, uid);
      return;
    }
    if (event.target.closest("[data-detail-cancel-apply]")) {
      if (improvingJob && cancelCrystalApply(vault, improvingJob.uid).ok) {
        saveVault(); close(); renderVault(); refreshLobbyMechs();
        showToast(improvingJob.kind === "crystal-remove"
          ? "Retirada cancelada: cristal ficou na arma, liberada."
          : "Modificação cancelada: cristal de volta no cofre, arma liberada.");
        openWeaponDetail(mechType, def, uid);
      }
      return;
    }
    if (event.target.closest("[data-detail-dismantle]")) {
      const back = [...(copy.crystals || []).map(c => `💎 cristal ${crystalLabel(c)}`),
        ...(copy.glands || []).map(gland => `🧬 glândula ${glandLabel(gland)}`)];
      const recipe = Wep.weaponRecipe(def);
      const summary = `Desmanchar esta cópia de ${def.name}?\n`
        + (at ? `Ela sai de: ${copyPlacesText(uid).replace("equipada em ", "")}.\n` : "")
        + `Volta na hora: ${copy.paid?.mat ?? recipe.mat} Mat + partes da receita`
        + (back.length ? ` + ${back.join(" + ")}` : "");
      if (!confirm(summary)) return;
      let hash = 0;
      for (const ch of def.id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
      const result = dismantleWeaponCopy(
        vault, def, recipe, Wep.MOB_COLORS[hash % Wep.MOB_COLORS.length], uid);
      if (!result.ok) return;
      saveVault(); close(); renderVault();
    }
  });
  document.body.appendChild(ov);
}

// Cristal revelado: ao voltar ao lobby, os cristais novos aparecem
// um por um (cor, qualidade e potências), como Ygor pediu.
function showCrystalReveal() {
  const pending = pendingRevealCrystals(vault);
  if (!pending.length || document.getElementById("crystal-reveal")) return;
  const crystal = pending[0];
  const color = CRYSTAL_COLORS[crystal.color];
  const ov = document.createElement("div");
  ov.id = "crystal-reveal";
  ov.className = "ov";
  ov.innerHTML = `<div class="box" style="text-align:center">
    ${crystalSvg(crystal, { width: 110 })}
    <h2>Cristal revelado!</h2>
    <div><span class="part-dot" style="background:${color.hex};display:inline-block"></span>
      <b>${color.label} ${CRYSTAL_QUALITY_LABEL[crystal.quality]}</b></div>
    <div>${color.focus}</div>
    <div>${crystalPotenciesText(crystal)}</div>
    <div>${crystal.potencies.map(letter =>
      `<span class="part-chip"><b>${potencyGlyph(letter)}</b> ${potencyText(crystal.color, letter, "mech", crystal.quality)}</span>`).join(" ")}</div>
    <button type="button" data-reveal-next>${pending.length > 1
      ? `Próximo cristal (${pending.length - 1} restantes)` : "Guardar no cofre"}</button>
  </div>`;
  ov.querySelector("[data-reveal-next]").onclick = () => {
    crystal.revealed = true;
    saveVault();
    ov.remove();
    refreshLobbyMechs();
    showCrystalReveal();
  };
  document.body.appendChild(ov);
}

// Pacotes fechados no cofre: abrir é um toque; guardar também vale
// (troca depois). Sem pacote, nada aparece.
function packsBlockHtml() {
  const packs = normalizePacks(vault.packs);
  vault.packs = packs;
  if (!packs.length) return "";
  return `<div>🎁 Pacotes fechados (${packs.length})</div>`
    + `<div class="parts-grid">` + packs.map(pack =>
      `<button type="button" class="part-chip" data-open-pack="${pack.uid}" `
      + `title="Abrir agora (ou guarde pra trocar)">${packLabel(pack)} — abrir</button>`
    ).join("") + `</div>`;
}

function renderVault() {
  normalizeVaultWeapons(vault, id => !!Wep.WEAPONS[id], id => Wep.WEAPONS[id]);
  const mechType = MECHS[S.selectedMech] ? S.selectedMech : "Watcher";
  const mech = MECHS[mechType];
  const loadouts = mechLoadouts(mechType);
  const prog = progressionOf(mechType);
  $("vault-info").innerHTML =
    `<div>${mechType} [${mech.difficulty}] nível ${prog.level}/10 • energia ${mech.energy}</div>`
    + `<span class="res-bar">`
    + resChip(RESOURCE_ICONS.mat, "Mat", vault.mat)
    + resChip(RESOURCE_ICONS.crystal, "cristais", crystalCount(vault))
    + resChip(RESOURCE_ICONS.gland, "glândulas", ingredientCount(vault.glands, GLAND_Q))
    + resChip(RESOURCE_ICONS.fragment, "fragmentos", fragmentsText(vault.diagFragments, vault.wildDiag))
    + (vault.diag > 0 ? resChip(RESOURCE_ICONS.relic, "Diag antigos", vault.diag) : "")
    + `</span>`
    + (biomeMatEntries(vault.biomeMat).length
      ? `<div>🪨 Material de bioma: ${biomeMatEntries(vault.biomeMat)
          .map(entry => `${entry.name} <b>${entry.amount}</b>`).join(" • ")}</div>`
      : "")
    + partsBlockHtml(vault.mobParts)
    + packsBlockHtml()
    + planetaryText();
  document.querySelectorAll("[data-open-pack]").forEach(button => {
    button.onclick = () => {
      const result = openPack(vault, button.dataset.openPack);
      if (!result) return;
      saveVault();
      renderVault();
      showToast(`🎁 ${packLabel(result.pack)} aberto: ${result.text}`);
    };
  });

  renderVaultUpgrades();
  const configsBox = $("vault-configs");
  configsBox.replaceChildren();
  mech.configs.forEach((config, index) => {
    const card = document.createElement("div");
    card.className = "card" + (index === vaultConfigIndex ? " sel" : "");
    const title = document.createElement("b");
    const lockedCfg = prog.level < configUnlockLevel(config.letter);
    title.textContent = `${config.letter} — ${config.name} (${loadouts[index].length}/${configSlotsText(config)})`
      + (lockedCfg ? ` 🔒 nível ${configUnlockLevel(config.letter)}` : "");
    card.append(title);
    // Posições fixas: vaga continua vaga, ninguém desliza.
    for (let slot = 0; slot < configPositionCount(config, loadouts[index]); slot++) {
      const entry = entryAtSlot(loadouts[index], slot);
      if (!entry) {
        const row = document.createElement("div");
        row.className = "weapon-row";
        row.textContent = `Posição ${slot + 1} — vaga`;
        card.append(row);
        continue;
      }
      const def = Wep.WEAPONS[entry.id];
      const copy = findCopy(vault, entry.id, entry.copy);
      const row = document.createElement("div");
      row.className = "weapon-row";
      const open = document.createElement("button");
      open.type = "button";
      open.className = "weapon-open";
      open.append(weaponIcon(def));
      const label = document.createElement("span");
      label.innerHTML = `<b>${def?.name || entry.id}</b>`
        + (copyBonusText(copy) ? ` <span class="bonus-up">${copyBonusText(copy)}</span>` : "");
      open.append(label);
      open.onclick = () => openWeaponDetail(mechType, def, entry.copy);
      const remove = document.createElement("button");
      remove.type = "button"; remove.className = "hangar-remove";
      remove.textContent = "Remover";
      remove.onclick = () => {
        const at = loadouts[index].indexOf(entry);
        if (at >= 0) loadouts[index].splice(at, 1);
        saveVault(); renderVault();
      };
      row.append(open, copySlotsEl(mechType, def, copy), remove);
      card.append(row);
    }
    const select = document.createElement("button");
    select.textContent = lockedCfg ? `🔒 Libera no nível ${configUnlockLevel(config.letter)}`
      : index === vaultConfigIndex ? "Config selecionada" : "Selecionar config";
    select.disabled = lockedCfg || index === vaultConfigIndex;
    select.onclick = () => { vaultConfigIndex = index; renderVault(); };
    card.append(select);
    configsBox.append(card);
  });

  const sizeFilter = $("vault-filter-size").value;
  const kindFilter = $("vault-filter-kind").value;
  const search = $("vault-filter-search").value.trim().toLowerCase();
  const list = $("vault-list");
  list.replaceChildren();
  if (!mech.configs[vaultConfigIndex]) vaultConfigIndex = 0;
  const config = mech.configs[vaultConfigIndex];
  Object.values(Wep.WEAPONS)
    .filter(def => vault.unlockedWeapons.includes(def.id) || def.id === "blaster-a")
    // Só armas que cabem na config (slot) escolhida.
    .filter(def => weaponFitsConfig(def, config))
    .filter(def => !sizeFilter || def.size === sizeFilter)
    .filter(def => !kindFilter || def.kind === kindFilter)
    .filter(def => !search || def.name.toLowerCase().includes(search))
    .forEach(def => {
      const card = document.createElement("div");
      card.className = "card arsenal-card";
      const copies = vault.weaponCopies[def.id] || [];
      const owned = copies.length;
      const equipped = copies.filter(copy => copyEquippedAt(vault, copy.uid)).length;
      const title = document.createElement("b");
      title.textContent = `${def.name} (${SIZE_LABEL[def.size]} • ${def.kind === "melee" ? "corpo a corpo" : "distância"})`;
      const info = document.createElement("div");
      info.textContent = `Receita: ${recipeText(def)} • Fabricação: ${Wep.craftHours(def)}h`;
      // Cada cópia é um item único clicável, com os cristais dela.
      const copyList = document.createElement("div");
      copyList.className = "copy-list";
      if (!copies.length) {
        const empty = document.createElement("div");
        empty.textContent = "Nenhuma cópia ainda — fabrique na Área de Fabricação.";
        copyList.append(empty);
      }
      copies.forEach((copy, i) => {
        const at = copyEquippedAt(vault, copy.uid);
        const button = document.createElement("div");
        button.className = "weapon-copy";
        const openCopy = document.createElement("button");
        openCopy.type = "button";
        openCopy.className = "weapon-copy-open";
        openCopy.append(weaponIcon(def));
        const main = document.createElement("span");
        main.className = "copy-main";
        main.innerHTML = `<b>Cópia ${i + 1}</b>`
          + (at ? ` <span class="equipped-badge" title="${escapeHtml(copyPlacesText(copy.uid))}">E</span>` : "")
          + (copyBonusText(copy) ? ` <span class="bonus-up">${copyBonusText(copy)}</span>` : "");
        openCopy.append(main);
        openCopy.onclick = () => openWeaponDetail(mechType, def, copy.uid);
        button.append(openCopy, copySlotsEl(mechType, def, copy));
        copyList.append(button);
      });
      const lastCopy = copies[copies.length - 1];
      const slots = crystalSlotsEl(def, lastCopy?.crystals || [], lastCopy?.glands || []);
      if (hasWeapon3D(def) && owned > 0) {
        // Sem ícone 2D duplicado embaixo (Ygor 2026-12-27): a arma
        // em 3D ocupa o espaço, grande, e o contador de cópias fica
        // como selo no canto do palco. Se o 3D falhar, o sprite
        // volta dentro do palco (fallback do mountWeapon3D).
        const stage = spinStageEl(def);
        stage.classList.add("arsenal-3d-stage");
        // Todas nas cores delas já ao abrir (Ygor 2026-12-28):
        // foto colorida do modelo; tocar gira em 3D.
        queueMicrotask(() => weaponColorImage(def).then(url => {
          if (!url || !stage.isConnected || stage.querySelector("canvas")) return;
          const img = document.createElement("img");
          img.className = "weapon-blueprint-img";
          img.alt = def.name;
          img.src = url;
          stage.replaceChildren(img);
        }));
        const wrap = document.createElement("div");
        wrap.className = "weapon-3d-wrap";
        wrap.append(stage, copyCounterBadge(owned, equipped));
        card.append(wrap, title, slots.row,
          weaponStatsEl(def), info, copyList);
        const spin = () => mountWeapon3D(stage, def, "spin",
          () => stage.replaceChildren(weaponIcon(def)));
        card.addEventListener("click", spin);
        if (!list.querySelector(".weapon-3d-canvas")) queueMicrotask(spin);
      } else {
        card.append(weaponIconBox(def, owned, equipped), title, slots.row,
          weaponStatsEl(def), info, copyList);
      }
      list.append(card);
    });
  if (!list.children.length)
    list.textContent = `Nenhuma arma que caiba na config ${config.letter} com esses filtros.`;
}


// ===================== HANGAR (lobby novo, Ygor 2026-12-25) =====================
// Prioridade dele: configurações/arsenal primeiro, fabricação depois,
// aparência por último. Só áreas que existem: lapidação não entra.
// Equipar usa as mesmas regras do Arsenal (equipCopyChecked): arma que
// não cabe no tamanho/composição da config não entra, cópia equipada
// em outro mecha/config aparece disponível (ele não usa dois mechas
// ao mesmo tempo), duplicar só é barrado dentro da mesma config,
// config trancada equipa como já era.
let hangarTrayConfig = -1;
let hangarTraySlot = null;
// Guiazinha P/M/G da bandeja (Ygor 2026-12-28): config que aceita
// mais de um tamanho ganha abas pra filtrar as armas que cabem.
// null = Todas. Pistola (P) entra na guia P junto das pequenas (S).
let hangarTraySize = null;
const traySizeOf = def => def?.size === "P" ? "S" : def?.size;
function hangarSparks(x, y) {
  for (let i = 0; i < 14; i++) {
    const el = document.createElement("div");
    el.className = "hangar-spark"; el.textContent = "✦";
    el.style.left = x + "px"; el.style.top = y + "px";
    el.style.color = i % 3 ? "#fbbf24" : "#fff7ed";
    const a = Math.random() * 6.28, d = 50 + Math.random() * 90;
    el.style.setProperty("--dx", Math.cos(a) * d + "px");
    el.style.setProperty("--dy", Math.sin(a) * d - 40 + "px");
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 850);
  }
}
function renderHangarPanel() {
  const body = $("hangar-panel-body");
  if (!body) return;
  normalizeVaultWeapons(vault, id => !!Wep.WEAPONS[id], id => Wep.WEAPONS[id]);
  const mechType = MECHS[S.selectedMech] ? S.selectedMech : "Watcher";
  const mech = MECHS[mechType];
  const prog = progressionOf(mechType);
  const loadouts = mechLoadouts(mechType);
  body.replaceChildren();
  const title = document.createElement("h2");
  title.innerHTML = `${catIcon("montagem","22px")} Montagem — ${escapeHtml(mech.name)}`;
  const sub = document.createElement("p");
  sub.className = "hangar-panel-sub";
  sub.textContent = `Nível ${prog.level}/10 • cristal e glândula equipam nos círculos`;
  body.append(title, sub);
  mech.configs.forEach((config, index) => {
    const locked = prog.level < configUnlockLevel(config.letter);
    const card = document.createElement("div");
    card.className = "card hangar-config" + (index === vaultConfigIndex ? " sel" : "");
    const head = document.createElement("b");
    head.textContent = `${config.letter} — ${config.name} (${loadouts[index].length}/${configSlotsText(config)})`
      + (locked ? ` 🔒 nível ${configUnlockLevel(config.letter)}` : "");
    card.append(head);
    const slots = document.createElement("div");
    slots.className = "hangar-slots";
    // Posições fixas (Ygor 2026-12-28): tirou a da posição 1, a 1
    // fica vaga e a da 2 continua na 2. O + da vaga equipa NELA.
    const ids = loadoutIds(loadouts[index]);
    const trayCopies = [];
    for (const def of Object.values(Wep.WEAPONS)) {
      if (!(vault.unlockedWeapons.includes(def.id) || def.id === "blaster-a")) continue;
      if (!weaponFitsConfig(def, config)) continue;
      if (!Wep.canFitWeapons([...ids, def.id], config)) continue;
      for (const copy of vault.weaponCopies[def.id] || [])
        if (!copyInConfig(vault, mechType, index, copy.uid))
          trayCopies.push({ def, copy });
    }
    for (let slot = 0; slot < configPositionCount(config, loadouts[index]); slot++) {
      const entry = entryAtSlot(loadouts[index], slot);
      const col = document.createElement("div");
      col.className = "hangar-slot-col";
      if (!entry) {
        const add = document.createElement("button");
        add.type = "button"; add.className = "hangar-slot";
        add.innerHTML = `<span class="hangar-plus">+</span>`;
        add.title = `Equipar arma na posição ${slot + 1} da config ${config.letter}`;
        add.disabled = !trayCopies.length;
        add.onclick = () => {
          const same = hangarTrayConfig === index && hangarTraySlot === slot;
          hangarTrayConfig = same ? -1 : index;
          hangarTraySlot = same ? null : slot;
          hangarTraySize = null;
          renderHangarPanel();
        };
        const name = document.createElement("div");
        name.className = "hangar-slot-name";
        name.textContent = `Posição ${slot + 1} vaga`;
        col.append(add, name);
        slots.append(col);
        continue;
      }
      const def = Wep.WEAPONS[entry.id];
      const copy = findCopy(vault, entry.id, entry.copy);
      const open = document.createElement("button");
      open.type = "button"; open.className = "hangar-slot full";
      open.title = def?.name || entry.id;
      open.append(weaponIcon(def));
      open.onclick = () => { vaultConfigIndex = index; openWeaponDetail(mechType, def, entry.copy); };
      const name = document.createElement("div");
      name.className = "hangar-slot-name";
      name.innerHTML = `Posição ${slot + 1}<br>${def?.name || entry.id}`
        + (copyBonusText(copy) ? `<br><span class="bonus-up">${copyBonusText(copy)}</span>` : "");
      const remove = document.createElement("button");
      remove.type = "button"; remove.className = "hangar-remove";
      remove.textContent = "Remover";
      remove.onclick = () => {
        const at = loadouts[index].indexOf(entry);
        if (at >= 0) loadouts[index].splice(at, 1);
        saveVault(); renderHangarPanel();
        if (S.online && !S.isHost) sendMechChoice();
      };
      col.append(open, name, copySlotsEl(mechType, def, copy), remove);
      slots.append(col);
    }
    card.append(slots);
    if (hangarTrayConfig === index && trayCopies.length) {
      const tray = document.createElement("div");
      tray.className = "hangar-tray";
      const trayTitle = document.createElement("div");
      trayTitle.className = "hangar-tray-title";
      trayTitle.textContent = hangarTraySlot != null
        ? `Armas que cabem na posição ${hangarTraySlot + 1} da ${config.letter}:`
        : `Armas que cabem na ${config.letter}:`;
      tray.append(trayTitle);
      // Guiazinha P/M/G: só quando a config aceita mais de um
      // tamanho entre as armas que cabem agora.
      const traySizes = ["S", "M", "L", "X"].filter(size =>
        trayCopies.some(({ def }) => traySizeOf(def) === size));
      if (hangarTraySize && !traySizes.includes(hangarTraySize))
        hangarTraySize = null;
      if (traySizes.length > 1) {
        const tabs = document.createElement("div");
        tabs.className = "hangar-tray-tabs";
        tabs.setAttribute("role", "tablist");
        const mkTab = (size, label) => {
          const tab = document.createElement("button");
          tab.type = "button";
          tab.className = "hangar-tray-tab"
            + (hangarTraySize === size ? " sel" : "");
          tab.setAttribute("role", "tab");
          tab.setAttribute("aria-selected", hangarTraySize === size);
          tab.dataset.traySize = size || "";
          tab.textContent = label;
          tab.onclick = () => { hangarTraySize = size; renderHangarPanel(); };
          tabs.append(tab);
        };
        mkTab(null, `Todas (${trayCopies.length})`);
        for (const size of traySizes)
          mkTab(size, `${SIZE_LABEL[size]} (${trayCopies
            .filter(({ def }) => traySizeOf(def) === size).length})`);
        tray.append(tabs);
      }
      for (const { def, copy } of trayCopies
        .filter(({ def }) => !hangarTraySize
          || traySizeOf(def) === hangarTraySize)) {
        const item = document.createElement("div");
        item.className = "hangar-tray-item";
        const equip = document.createElement("button");
        equip.type = "button"; equip.className = "hangar-tray-equip";
        equip.append(weaponIcon(def));
        const label = document.createElement("span");
        label.innerHTML = `<b>${def.name}</b> <span class="hangar-size-badge">${SIZE_LABEL[traySizeOf(def)] || def.size}</span>`
          + (copyBonusText(copy) ? ` <span class="bonus-up">${copyBonusText(copy)}</span>` : "")
          + `<span class="copy-sub">${copyPlacesText(copy.uid)}</span>`;
        equip.append(label);
        item.append(equip, copySlotsEl(mechType, def, copy));
        equip.onclick = event => {
          const result = equipCopyChecked(
            vault, mechType, index, def, copy.uid, config,
            Wep.canFitWeapons, hangarTraySlot);
          if (!result.ok) return;
          vaultConfigIndex = index;
          hangarTrayConfig = -1; hangarTraySlot = null; hangarTraySize = null;
          saveVault();
          hangarSparks(event.clientX, event.clientY);
          renderHangarPanel();
          if (S.online && !S.isHost) sendMechChoice();
        };
        tray.append(item);
      }
      card.append(tray);
    }
    const select = document.createElement("button");
    select.type = "button";
    select.textContent = locked ? `🔒 Libera no nível ${configUnlockLevel(config.letter)}`
      : index === vaultConfigIndex ? "Config selecionada" : "Selecionar config";
    select.disabled = locked || index === vaultConfigIndex;
    select.onclick = () => { vaultConfigIndex = index; renderHangarPanel(); };
    card.append(select);
    body.append(card);
  });
  const openCircles = document.createElement("button");
  openCircles.type = "button"; openCircles.className = "hangar-big";
  openCircles.textContent = "◯ Círculos do mecha (cristais e glândulas)";
  openCircles.onclick = () => openCirclesScreen(mechType);
  body.append(openCircles);
  const openVault = document.createElement("button");
  openVault.type = "button"; openVault.className = "hangar-big";
  openVault.innerHTML = `${catIcon("cofre","20px")} Abrir o Cofre`;
  openVault.onclick = () => $("b-vault")?.click();
  body.append(openVault);
}
let hangarPanelHistory = false;
function openHangarPanel() {
  readLobbySelection();
  // Voltar do Android/navegador fecha o painel em vez de sair do app:
  // abrir empurra um estado, o popstate fecha (Ygor 2026-12-27).
  if (!hangarPanelHistory) {
    try { history.pushState({ hangarPanel: true }, ""); hangarPanelHistory = true; } catch {}
  }
  hangarTrayConfig = -1;
  hangarTraySlot = null;
  hangarTraySize = null;
  markMenuSeenAndRefresh("montagem");
  try { renderHangarPanel(); }
  catch (error) { console.warn("Falha ao desenhar as configurações.", error); }
  $("hangar-panel")?.classList.remove("hide");
}
function closeHangarPanel(fromPopState = false) {
  $("hangar-panel")?.classList.add("hide");
  if (hangarPanelHistory) {
    hangarPanelHistory = false;
    if (!fromPopState) { try { history.back(); } catch {} }
  }
  refreshLobbyMechs();
  if (S.online && !S.isHost) sendMechChoice();
}
// ===== Tela dos círculos/elos (Ygor 2027-01-02) =====
// Anéis etéreos nas posições de relógio dele, passiva toda dentro
// do verde grande, nomes fora com tracinho, slot losango=cristal
// e redondo=glândula, opções do slot na frente (cor → qualidade),
// sons e brilhinhos, Build atual e legenda nos cards de ajuda.
let circlesSelected = "basic";
let circlesLinkType = "alternador";
let circlesLabelMode = "nomes"; // "nomes" | "icones" (protótipo)
let circlesAmbientTimer = null;
let circlesPendingFx = null;
// Cena transplantada do protótipo aprovado (2027-01-02): SVG
// 720×640 sem moldura sobre o holograma, laços orgânicos etéreos
// entrelaçados, rótulos fora com tracinho cotovelado + subtítulo,
// slots do elo selecionado sobre o anel, painel de vidro à
// direita, Build atual e cards de ajuda embaixo. Só apresentação:
// regras, slots e save são os mesmos da v0.259.
// Posições do protótipo; skill 3 às 2h (maior) e skill 2 às 4h,
// como ele trocou pensando nos links. Opressor não invoca: sem
// elo aninhado pra ele (correção dele, 2027-01-02).
const CIRCLE_FORM = {
  basic:   { cx: 360, cy: 320, r: 160, color: "#2ed573", light: "#8dffba",
    sx: 1.04, sy: .97, rot: -4, tube: 16,
    waves: [[.045, 2, .7], [.035, 3, 2.1], [.02, 5, 4]] },
  skill1:  { cx: 255, cy: 138, r: 82, color: "#3fa9ff", light: "#b5e2ff",
    sx: .87, sy: 1.17, rot: -14, tube: 12,
    waves: [[.05, 2, 1.2], [.03, 3, 3.4]] },
  skill3:  { cx: 542, cy: 215, r: 95, color: "#3fa9ff", light: "#b5e2ff",
    sx: 1.17, sy: .88, rot: 13, tube: 13,
    waves: [[.05, 2, 4.2], [.035, 3, 1.1]] },
  skill2:  { cx: 555, cy: 433, r: 82, color: "#3fa9ff", light: "#b5e2ff",
    sx: 1.19, sy: .83, rot: -17, tube: 12,
    waves: [[.055, 2, 2.6], [.03, 4, .5]] },
  weapons: { cx: 225, cy: 554, r: 82, color: "#ff2e4d", light: "#ffa3b5",
    sx: 1.06, sy: .95, rot: 19, tube: 12,
    waves: [[.06, 3, .9], [.03, 5, 2.8]] },
  passive: { cx: 275, cy: 320, r: 44, color: "#b6f34a", light: "#eaffb5",
    sx: 1.15, sy: .92, rot: -3, tube: 10,
    waves: [[.03, 2, 1.9]] },
  summon:  { cx: 0, cy: 0, r: 40, color: "#38e1ff", light: "#c8f6ff",
    sx: 1.12, sy: .9, rot: -6, tube: 8,
    waves: [[.03, 2, 2.4]] }
};
const CIRCLE_LABEL_POS = {
  basic:   { x: 360, y: 612, anchor: "middle", angle: 62, elbow: [412, 550], end: [362, 588] },
  skill1:  { x: 16, y: 132, anchor: "start", angle: 155, elbow: [152, 168], end: [82, 160] },
  skill3:  { x: 704, y: 56, anchor: "end", angle: -95, elbow: [540, 98], end: [518, 64] },
  skill2:  { x: 704, y: 578, anchor: "end", angle: 38, elbow: [602, 544], end: [562, 570] },
  weapons: { x: 16, y: 430, anchor: "start", angle: 165, elbow: [108, 502], end: [72, 452] },
  passive: { x: 275, y: 404, anchor: "middle", angle: 90, elbow: [275, 374], end: [275, 386] }
};
const CIRCLE_SLOT_ANGLES = {
  basic: [-92, -45, -2, 45, 85, 135], skill1: [-165, -85, -5, 125],
  skill3: [-150, -70, 55, 120], skill2: [-60, 0, 60, 130],
  weapons: [-50, 40, 130, 220], passive: [180, 0], summon: [-90, 90]
};
const CIRCLE_EXTRA_ANGLE = { skill1: 60, skill3: 65, skill2: -125, weapons: -80, passive: 90 };
const GLAND_BUBBLE_HEX = {
  toxofora: "#a3b83a", sarcogena: "#3fae6a", semioquimica: "#e07b2a",
  quimiofagica: "#e8a33d", esporifera: "#e88bb0", sinaptomimetica: "#e05a41",
  ferrostea: "#e8e0c0", mioelastica: "#9fd0e8"
};
function circleForm(circle) {
  if (circle.nestedIn) {
    const parent = CIRCLE_FORM[circle.nestedIn] || CIRCLE_FORM.basic;
    return { ...CIRCLE_FORM.summon, cx: parent.cx + 33, cy: parent.cy + 3 };
  }
  return CIRCLE_FORM[circle.id] || CIRCLE_FORM.basic;
}
// Ponto do laço orgânico num ângulo (graus): raio modulado pelas
// senoides do protótipo, achatado/esticado e girado.
function circleFormPoint(form, deg, scale = 1) {
  const a = deg * Math.PI / 180;
  let m = 1;
  for (const [amp, freq, phase] of form.waves)
    m += amp * Math.sin(freq * a + phase);
  const x = Math.cos(a) * form.r * m * form.sx * scale;
  const y = Math.sin(a) * form.r * m * form.sy * scale;
  const rot = form.rot * Math.PI / 180;
  return [form.cx + x * Math.cos(rot) - y * Math.sin(rot),
    form.cy + x * Math.sin(rot) + y * Math.cos(rot)];
}
// Curva fechada Catmull-Rom → Bézier por 30 pontos (protótipo).
function circleFormPath(form, scale = 1, fromDeg = null, toDeg = null) {
  const pts = [];
  if (fromDeg === null) {
    for (let i = 0; i < 30; i++) pts.push(circleFormPoint(form, i * 12, scale));
  } else {
    for (let d = fromDeg; d <= toDeg; d += 2) pts.push(circleFormPoint(form, d, scale));
  }
  const n = pts.length;
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  const last = fromDeg === null ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i % n];
    const p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return fromDeg === null ? d + " Z" : d;
}
function circleParticles(form, seedText) {
  let seed = 0;
  for (const ch of seedText) seed = (seed * 31 + ch.charCodeAt(0)) % 997;
  const count = form.r > 100 ? 36 : form.r > 60 ? 26 : 16;
  let out = "";
  for (let k = 0; k < count; k++) {
    const deg = k * 137.5 + seed * 7;
    const scale = 1 + ((k * 37 + seed) % 17 - 8) / 100;
    const [x, y] = circleFormPoint(form, deg, scale);
    const r = .9 + ((k * 53 + seed) % 100) / 100 * 1.65;
    out += `<circle class="circle-particle" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}"
      fill="${k % 4 === 0 ? "#ffffff" : form.light}" style="animation-delay:${(k % 9) * .42}s"/>`;
  }
  return out;
}
// Um laço etéreo completo: preenchimento, névoa, eco orbitando,
// halo/difuso/anel desfocados, fios tracejados marchando nos dois
// sentidos, filamento claro e partículas (11 camadas do protótipo).
function circleLoopSvg(circle, form, color, light, selected, locked) {
  const tube = form.tube;
  const path = scale => circleFormPath(form, scale);
  return `<g class="circle-loop${selected ? " sel" : ""}${locked ? " locked" : ""}"
      data-circle="${circle.id}" style="--ring:${color};--ring-light:${light}">
    <path class="cl-fill" d="${path(1)}" fill="url(#circle-fill-${circle.id})"/>
    <path class="cl-mist" d="${path(.9)}" fill="none" stroke="${color}"
      stroke-width="${tube}" filter="url(#circle-blur-12)"/>
    <path class="cl-echo" d="${path(1.1)}" fill="none" stroke="${color}"
      stroke-width="1.4" stroke-dasharray="2 9"/>
    <path class="cl-halo" d="${path(1)}" fill="none" stroke="${color}"
      stroke-width="${tube + 30}" filter="url(#circle-blur-12)"/>
    <path class="cl-diffuse" d="${path(1)}" fill="none" stroke="${color}"
      stroke-width="${tube + 9}" filter="url(#circle-blur-6)"/>
    <path class="cl-ring" d="${path(1)}" fill="none" stroke="${color}"
      stroke-width="${(tube * .55).toFixed(1)}" filter="url(#circle-blur-3)"/>
    <path class="cl-thread-out" d="${path(1.045)}" fill="none" stroke="${light}"
      stroke-width="1.8" stroke-dasharray="34 18 7 26" filter="url(#circle-blur-1)"/>
    <path class="cl-thread-in" d="${path(.955)}" fill="none" stroke="${light}"
      stroke-width="1.6" stroke-dasharray="9 22 42 16" filter="url(#circle-blur-1)"/>
    <path class="cl-filament" d="${path(1)}" fill="none" stroke="${light}"
      stroke-width="2" filter="url(#circle-blur-1)"/>
    ${circleParticles(form, circle.id)}
  </g>`;
}
// Entrelaçamento: trecho do básico redesenhado por cima de cada
// azul num cruzamento (o outro cruzamento o azul passa por cima).
function circleInterlaceSvg(skillForm) {
  const basic = CIRCLE_FORM.basic;
  const dx = skillForm.cx - basic.cx, dy = skillForm.cy - basic.cy;
  const dist = Math.hypot(dx, dy);
  const a = (basic.r ** 2 - skillForm.r ** 2 + dist ** 2) / (2 * dist);
  const h = Math.sqrt(Math.max(0, basic.r ** 2 - a ** 2));
  const xm = basic.cx + a * dx / dist, ym = basic.cy + a * dy / dist;
  const px = xm - dy * h / dist, py = ym + dx * h / dist;
  const deg = Math.atan2(py - basic.cy, px - basic.cx) * 180 / Math.PI;
  const seg = circleFormPath(basic, 1, deg - 11, deg + 11);
  const tube = basic.tube;
  return `<g class="circle-interlace" style="--ring:${basic.color}">
    <path d="${seg}" fill="none" stroke="${basic.color}" stroke-width="${tube + 30}"
      opacity=".2" filter="url(#circle-blur-12)"/>
    <path d="${seg}" fill="none" stroke="${basic.color}" stroke-width="${tube + 9}"
      opacity=".38" filter="url(#circle-blur-6)"/>
    <path d="${seg}" fill="none" stroke="${basic.color}" stroke-width="${(tube * .55).toFixed(1)}"
      opacity=".5" filter="url(#circle-blur-3)"/>
    <path d="${seg}" fill="none" stroke="${basic.light}" stroke-width="2"
      opacity=".85" filter="url(#circle-blur-1)"/>
  </g>`;
}
function circleSubtitle(mech, circle, locked) {
  if (locked)
    return circle.kind === "weapons" ? "SEM ARMA EXALTADA"
      : `DESBLOQUEIA NO NÍVEL ${circle.unlockLevel}`;
  if (circle.parasitized) return "APAGADO PELO PARASITA";
  if (circle.doubled) return "DOBRADO PELO PARASITA";
  switch (circle.kind) {
    case "basic": return "ATRIBUTOS DO MECHA";
    case "skill": {
      const effect = mech.specials?.[circle.skill]?.effect || "";
      return effect ? effect.replace(/\.$/, "").toUpperCase().slice(0, 42)
        : `HABILIDADE ${circle.skill}`;
    }
    case "summon": return "A COISA INVOCADA";
    case "passive": return (mech.passive?.effect || "PASSIVA")
      .replace(/\.$/, "").toUpperCase().slice(0, 42);
    case "weapons": return "ARMAS + ARMA EXALTADA";
    default: return "";
  }
}
function circleTitle(circle) {
  if (circle.kind === "skill") return `${circle.skill} · ${circle.label}`;
  if (circle.kind === "weapons") return "Armas + Exaltada";
  return circle.label;
}
const CIRCLE_ICON = {
  basic: `<path d="M0,-14 L10,0 L0,14 L-10,0 Z"/><circle r="3.5"/>`,
  skill1: `<rect x="-13" y="-5" width="26" height="10" rx="5" transform="rotate(-30)"/><line x1="-3" y1="-8" x2="3" y2="8" transform="rotate(-30)"/>`,
  skill2: `<path d="M-12,6 A13,13 0 1,1 10,-8"/><path d="M10,-15 L10,-6 L1,-8"/>`,
  skill3: `<circle r="13" stroke-dasharray="4 5"/><circle r="8" stroke-dasharray="3 4"/><circle r="3.5"/>`,
  weapons: `<circle r="12"/><path d="M0,-12 L0,12 M-10,-6 L10,6 M-10,6 L10,-6"/>`,
  passive: `<circle r="11"/><path d="M0,-16 L0,-7 M0,7 L0,16 M-16,0 L-7,0 M7,0 L16,0"/>`,
  summon: `<rect x="-7" y="-4" width="14" height="8" rx="3"/><circle cx="-13" cy="-10" r="4"/><circle cx="13" cy="-10" r="4"/><circle cx="-13" cy="10" r="4"/><circle cx="13" cy="10" r="4"/>`
};
// Brilhinhos do protótipo: estrela de 4 pontas voando radial.
const CIRCLE_STAR = "M0,-11 L2.6,-2.6 L11,0 L2.6,2.6 L0,11 L-2.6,2.6 L-11,0 L-2.6,-2.6 Z";
function circleSparkles(layer, x, y, colors, count, reach) {
  if (!layer || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const NS = "http://www.w3.org/2000/svg";
  for (let i = 0; i < count && layer.childElementCount < 130; i++) {
    const star = document.createElementNS(NS, "path");
    star.setAttribute("d", CIRCLE_STAR);
    const color = colors[i % colors.length];
    star.setAttribute("fill", color);
    star.style.filter = `drop-shadow(0 0 6px ${color})`;
    layer.appendChild(star);
    const a = Math.random() * Math.PI * 2;
    const dist = reach * (.35 + Math.random() * .85);
    const dx = Math.cos(a) * dist, dy = Math.sin(a) * dist - 22;
    const scale = .45 + Math.random() * .95;
    const anim = star.animate([
      { transform: `translate(${x}px,${y}px) scale(${scale}) rotate(0deg)`, opacity: 1 },
      { transform: `translate(${x + dx}px,${y + dy + 34}px) scale(0) rotate(${(Math.random() * 260 - 130).toFixed(0)}deg)`, opacity: 0 }
    ], { duration: 650 + Math.random() * 550, easing: "cubic-bezier(.17,.84,.44,1)" });
    anim.onfinish = () => star.remove();
  }
}
function circleFloatText(layer, x, y, text, color) {
  if (!layer || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const NS = "http://www.w3.org/2000/svg";
  const el = document.createElementNS(NS, "text");
  el.setAttribute("x", x); el.setAttribute("y", y);
  el.setAttribute("text-anchor", "middle");
  el.setAttribute("class", "circle-float-text");
  el.setAttribute("fill", color);
  el.textContent = text;
  layer.appendChild(el);
  const anim = el.animate([
    { transform: "translateY(0)", opacity: 1 },
    { transform: "translateY(-52px)", opacity: 0 }
  ], { duration: 1150, easing: "ease-out" });
  anim.onfinish = () => el.remove();
}
function openCirclesScreen(mechType = S.selectedMech) {
  document.getElementById("circles-screen")?.remove();
  if (circlesAmbientTimer) { clearInterval(circlesAmbientTimer); circlesAmbientTimer = null; }
  const mech = MECHS[mechType] || MECHS.Watcher;
  const level = progressionOf(mech.id).level;
  const circles = effectiveCircles(vault, mech);
  if (!circles.some(circle => circle.id === circlesSelected))
    circlesSelected = "basic";
  const ov = document.createElement("div");
  ov.id = "circles-screen";
  ov.className = "ov circles-ov";
  const fx = computeCircleEffects(vault, mech, level);
  const selected = circles.find(circle => circle.id === circlesSelected) || circles[0];
  const state = circleState(vault, mech.id, selected.id);
  const synergy = synergyGroup(vault, mech, selected);
  const combo = synergyInfo(vault, mech, selected);
  const mix = mixSynergy(vault, mech, selected);
  const trio = glandSynergy(vault, mech, selected);
  const sameTrio = glandSameTypeSynergy(vault, mech, selected);
  const glandOpen = glandSynergyOpen(vault, mech, selected);
  const glandUnconnected = glandUnconnectedSynergy(vault, mech, selected);
  const slotIds = [...selected.slots.map(slot => slot.id),
    ...((combo.open || state.extra) && !selected.extraMovedAway ? ["extra"] : []),
    ...((mix || state.mixExtra) && !selected.mixExtraMovedAway ? ["mixExtra"] : []),
    ...((glandOpen || state.glandExtra) && !selected.glandExtraMovedAway ? ["glandExtra"] : [])];
  const slotDefOf = slotId => slotId === "extra" ? { id: "extra", type: "crystal" }
    : slotId === "mixExtra" ? { id: "mixExtra", type: "any" }
    : slotId === "glandExtra" ? { id: "glandExtra", type: "gland" }
    : selected.slots.find(item => item.id === slotId);
  const isSynergySlot = slotId => ["extra", "mixExtra", "glandExtra"].includes(slotId)
    || slotDefOf(slotId)?.synergySlot;
  const pieceName = info => info.crystal
    ? `${CRYSTAL_COLORS[info.crystal.color]?.label} ${CRYSTAL_QUALITY_LABEL[info.crystal.quality]}`
    : info.gland ? `${GLAND_TYPE_LABEL[info.gland.type]} ${GLAND_QUALITY_LABEL[info.gland.quality]}`
    : null;
  const STATUS_PILL = { active: "ATIVO", latent: "LATENTE", inert: "INERTE",
    empty: "VAZIO", blocked: "BLOQUEADO" };
  // Painel direito: slot-linhas de vidro com gema/bolha e selo.
  const slotsHtml = slotIds.map(slotId => {
    const slot = slotDefOf(slotId);
    const info = slotStatus(vault, mech, selected, slotId, level);
    const hex = info.crystal ? CRYSTAL_COLORS[info.crystal.color]?.hex
      : info.gland ? GLAND_BUBBLE_HEX[info.gland.type] || "#c86bff" : "transparent";
    const name = pieceName(info)
      || (slot.type === "crystal" ? "Slot de cristal"
        : slot.type === "any" ? "Slot mix: cristal ou glândula" : "Slot de glândula");
    const extraTag = slotId === "extra"
      ? `✦ extra da sinergia${info.countsAs === 2 ? " • conta como 2" : ""} — `
      : slotId === "glandExtra"
        ? `✦ sinergia de glândula${info.countsAs === 2 ? " • vale 2" : info.status !== "empty" ? " • conta 1" : glandUnconnected ? " • conta 1, libera 2 no básico (sem conexão)" : ""} — `
      : slotId === "mixExtra" ? "✦ extra mix 2+2 — "
      : slot.synergySlot ? `✦ slot de sinergia movido${info.countsAs === 2 ? " • vale 2" : ""} — `
      : slot.transferredFrom ? "⇄ slot movido por link (não conta pra sinergia daqui) — "
      : slot.bonus ? "✦ slot liberado no básico — " : "";
    return `<button type="button" class="circle-slot-row ${slot.type} ${info.status}${isSynergySlot(slotId) ? " extra" : ""}"
        data-circle-slot="${slotId}" style="--slot:${hex}">
      <span class="circle-slot-gem ${info.crystal ? "crystal" : info.gland ? "gland" : slot.type}"></span>
      <span class="circle-slot-texts"><b>${extraTag}${escapeHtml(name)}</b>
        <small>${info.status === "empty" ? "toque pra equipar"
          : escapeHtml(info.effect?.label || info.reason || info.status)}</small></span>
      <span class="circle-pill ${info.status}">${isSynergySlot(slotId) && info.status !== "empty" ? "SINERGIA" : STATUS_PILL[info.status] || info.status}</span>
    </button>`;
  }).join("");
  // Clicar num círculo mostra o que está nele antes dos links (Ygor).
  const previewRows = slotIds.map(slotId => {
    const info = slotStatus(vault, mech, selected, slotId, level);
    if (info.status === "empty") return "";
    const name = info.crystal
      ? `${CRYSTAL_COLORS[info.crystal.color]?.label} ${CRYSTAL_QUALITY_LABEL[info.crystal.quality]}`
      : info.gland ? `${GLAND_TYPE_LABEL[info.gland.type]} (${GLAND_BODY_FUNCTION[info.gland.type]}) ${GLAND_QUALITY_LABEL[info.gland.quality]}` : "";
    return `<div class="circles-build-row ${info.status}"><b>${escapeHtml(name)}</b> — ${escapeHtml(info.effect?.label || info.reason || info.status)}</div>`;
  }).filter(Boolean).join("");
  const previewHtml = `<div class="circle-preview"><b>O que está neste círculo</b>`
    + (previewRows || `<div class="circle-synergy-hint">Nada equipado aqui ainda.</div>`)
    + `</div>`;
  const links = circleLinksOf(vault, mech.id);
  const labelOf = id => circles.find(c => c.id === id)?.label || id;
  const touching = links.filter(l => l.from === selected.id || l.to === selected.id);
  const linkRow = link => {
    const arrow = ["alternador", "espelho", "parasita"].includes(link.type) ? "→" : "↔";
    if (link.viaBridge) return `<div class="circle-link-row">
      <span>🌉 ${LINK_ICON[link.type]} ${escapeHtml(LINK_LABEL[link.type])} pela ponte:
        ${escapeHtml(labelOf(link.from))} ${arrow} ${escapeHtml(labelOf(link.to))} (ativa)</span>
    </div>`;
    let ponte = "", bridgeSlots = "";
    if (link.type === "ponte") {
      const bridge = bridgeState(link);
      ponte = bridge.active
        ? ` (ativa: 2 ${LINK_LABEL[bridge.type].replace("Link ", "")} nos slots)`
        : ` (latente ${bridge.filled}/2 — ponha 2 links iguais nos slots)`;
      bridgeSlots = `<div class="circle-bridge-slots">${[0, 1].map(i => {
        const slot = link.slots?.[i];
        return slot
          ? `<span>${LINK_ICON[slot.type]} ${escapeHtml(LINK_LABEL[slot.type])}
              <button type="button" data-bridge-remove="${escapeHtml(link.uid)}:${i}">Tirar do slot</button></span>`
          : `<span>slot vazio <button type="button" data-bridge-fill="${escapeHtml(link.uid)}"
              ${circlesLinkType === "ponte" || !freeLinkCount(vault, circlesLinkType) ? "disabled" : ""}>
              Pôr ${LINK_ICON[circlesLinkType]} ${escapeHtml(LINK_LABEL[circlesLinkType].replace("Link ", ""))} aqui</button></span>`;
      }).join("")}</div>`;
    }
    return `<div class="circle-link-row">
      <span>${LINK_ICON[link.type]} ${escapeHtml(LINK_LABEL[link.type])}:
        ${escapeHtml(labelOf(link.from))} ${arrow} ${escapeHtml(labelOf(link.to))}${ponte}</span>
      <button type="button" data-remove-link="${escapeHtml(link.uid)}">Remover link</button>
      ${bridgeSlots}
    </div>`;
  };
  const adjacent = adjacentCircleIds(mech, selected.id);
  const targets = circlesLinkType === "ponte"
    ? circles.map(c => c.id).filter(id => id !== selected.id
      && !adjacent.includes(id) && !c_nested(id))
    : adjacent;
  function c_nested(id) {
    return !!circles.find(c => c.id === id)?.nestedIn || !!selected.nestedIn;
  }
  const stock = freeLinkCount(vault, circlesLinkType)
    && linksOnCircle(vault, mech, selected.id) < maxLinksForCircle(selected.id);
  const placeBtn = (from, to, label, slotId = "") =>
    `<button type="button" data-place-link="${circlesLinkType}"
      data-link-from="${from}" data-link-to="${to}" data-link-slot="${slotId}" ${stock ? "" : "disabled"}>${label}</button>`;
  const actionsFor = otherId => {
    const other = labelOf(otherId);
    switch (circlesLinkType) {
      case "alternador": {
        let html = placeBtn(selected.id, otherId, `⇄ Doar 1 slot pra ${escapeHtml(other)}`)
          + placeBtn(otherId, selected.id, `⇄ Receber 1 slot de ${escapeHtml(other)}`);
        if (combo.open && !selected.extraMovedAway)
          html += placeBtn(selected.id, otherId, `⇄✦ Mover slot de sinergia de cristal pra ${escapeHtml(other)}`, "extra");
        if (glandOpen && !selected.glandExtraMovedAway)
          html += placeBtn(selected.id, otherId, `⇄✦ Mover slot de sinergia de glândula pra ${escapeHtml(other)}`, "glandExtra");
        if (mix && !selected.mixExtraMovedAway)
          html += placeBtn(selected.id, otherId, `⇄✦ Mover slot extra mix pra ${escapeHtml(other)}`, "mixExtra");
        return html;
      }
      case "ativador": return placeBtn(selected.id, otherId, `⚡ Ativador com ${escapeHtml(other)}`);
      case "espelho": return placeBtn(selected.id, otherId, `🪞 Este elo copia 25% de ${escapeHtml(other)}`)
        + placeBtn(otherId, selected.id, `🪞 ${escapeHtml(other)} copia 25% deste elo`);
      case "conversor": return placeBtn(selected.id, otherId, `🔀 Trocar tipo de slot com ${escapeHtml(other)}`)
        + placeBtn(otherId, selected.id, `🔀 Trocar tipo de slot (inverso) com ${escapeHtml(other)}`);
      case "parasita": return placeBtn(selected.id, otherId, `🦠 Apagar este elo pra dobrar ${escapeHtml(other)}`)
        + placeBtn(otherId, selected.id, `🦠 Apagar ${escapeHtml(other)} pra dobrar este elo`);
      case "eco": return circles.find(c => c.id === otherId)?.kind === "skill"
        && selected.kind === "skill"
        ? placeBtn(selected.id, otherId, `🔊 Eco com ${escapeHtml(other)}`) : "";
      case "ponte": return placeBtn(selected.id, otherId,
        `🌉 Ponte latente com ${escapeHtml(other)} (2 slots pra links iguais)`);
      default: return "";
    }
  };
  const actionsHtml = targets.map(actionsFor).join("");
  const linksHtml = `<div class="circle-links">
      <b>🔗 Links deste elo (${linksOnCircle(vault, mech, selected.id)}/${maxLinksForCircle(selected.id)})</b>
      <span class="circle-synergy-hint">estoque: ${LINK_TYPES
        .map(t => `${LINK_ICON[t]} ×${freeLinkCount(vault, t)}`).join(" • ")}
        (fabrica na Fabricação)</span>
      ${touching.length ? touching.map(linkRow).join("")
        : "<div class=\"circle-synergy-hint\">Nenhum link aqui ainda.</div>"}
      <div class="circle-link-types">${LINK_TYPES.map(t =>
        `<button type="button" data-link-type="${t}"
          class="${t === circlesLinkType ? "sel" : ""}">${LINK_ICON[t]} ${escapeHtml(LINK_LABEL[t].replace("Link ", ""))}</button>`).join("")}
      </div>
      <div class="circle-link-actions">${actionsHtml
        || `<span class="circle-synergy-hint">${circlesLinkType === "eco"
          ? "Eco só liga habilidade com habilidade: selecione uma habilidade."
          : "Sem alvo válido pra esse link aqui."}</span>`}
      </div>
    </div>`;
  // ---- Cena SVG do protótipo ----
  const formOf = circle => circleForm(circle);
  const colorOf = circle => {
    const form = formOf(circle);
    if (circle.parasitized) return ["#f8fafc", "#ffffff"];
    if (circleLocked(mech, circle, level)) return ["#7d8aa5", "#cfd6e2"];
    return [form.color, form.light];
  };
  const defs = `<defs>
    <filter id="circle-blur-12" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="12"/></filter>
    <filter id="circle-blur-6" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="6"/></filter>
    <filter id="circle-blur-3" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3"/></filter>
    <filter id="circle-blur-1" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.2"/></filter>
    ${circles.map(circle => {
      const [color] = colorOf(circle);
      return `<radialGradient id="circle-fill-${circle.id}" cx=".5" cy=".42" r=".65">
        <stop offset="0" stop-color="${color}" stop-opacity=".11"/>
        <stop offset=".7" stop-color="${color}" stop-opacity=".035"/>
        <stop offset="1" stop-color="${color}" stop-opacity="0"/>
      </radialGradient>`;
    }).join("")}
  </defs>`;
  // Ordem de desenho: básico primeiro, azuis por cima, armas,
  // passiva por último; entrelaçamento do básico sobre os azuis.
  const drawOrder = ["basic", "skill1", "skill3", "skill2", "weapons", "passive"];
  const ordered = [...circles].sort((a, b) =>
    (a.nestedIn ? 2.5 : drawOrder.indexOf(a.id))
    - (b.nestedIn ? 2.5 : drawOrder.indexOf(b.id)));
  const loopsHtml = ordered.map(circle => {
    const [color, light] = colorOf(circle);
    const form = formOf(circle);
    const shrunk = circle.parasitized
      ? { ...form, r: form.r * .42 } : form;
    return circleLoopSvg(circle, shrunk, color, light,
      circle.id === circlesSelected, circleLocked(mech, circle, level));
  }).join("");
  const interlaceHtml = circles
    .filter(circle => circle.kind === "skill")
    .map(circle => circleInterlaceSvg(formOf(circle))).join("");
  const linkLines = links.map(link => {
    const a = formOf(circles.find(c => c.id === link.from) || { id: link.from });
    const b = formOf(circles.find(c => c.id === link.to) || { id: link.to });
    const inert = link.type === "ponte" && !bridgeState(link).active;
    return `<line x1="${a.cx}" y1="${a.cy}" x2="${b.cx}" y2="${b.cy}"
      class="circle-link-line ${link.type}${inert ? " inert" : ""}"/>`;
  }).join("");
  const labelsHtml = circlesLabelMode === "nomes" ? circles.map(circle => {
    const form = formOf(circle);
    const [color] = colorOf(circle);
    const locked = circleLocked(mech, circle, level);
    const pos = circle.nestedIn
      ? { x: 704, y: form.cy + 74, anchor: "end", angle: 0,
          elbow: [form.cx + form.r + 27, form.cy + 30], end: [form.cx + form.r + 5, form.cy + 66] }
      : CIRCLE_LABEL_POS[circle.id];
    if (!pos) return "";
    const [px, py] = circleFormPoint(form, pos.angle);
    const titleSize = circle.nestedIn ? 15
      : ["skill1", "weapons"].includes(circle.id) ? 17 : 19;
    return `<g class="circle-label-g" data-circle="${circle.id}" style="--ring:${color}">
      <polyline class="circle-label-line" points="${px.toFixed(1)},${py.toFixed(1)} ${pos.elbow[0]},${pos.elbow[1]} ${pos.end[0]},${pos.end[1]}"/>
      <circle class="circle-label-halo" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5.5"/>
      <circle class="circle-label-dot" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.6"/>
      <text class="circle-label-name" x="${pos.x}" y="${pos.y}" text-anchor="${pos.anchor}"
        font-size="${titleSize}">${escapeHtml(circleTitle(circle).toUpperCase())}</text>
      <text class="circle-label-sub" x="${pos.x}" y="${pos.y + 16}" text-anchor="${pos.anchor}"
        >${escapeHtml(circleSubtitle(mech, circle, locked))}</text>
    </g>`;
  }).join("") : circles.map(circle => {
    const form = formOf(circle);
    const [color] = colorOf(circle);
    const icon = CIRCLE_ICON[circle.nestedIn ? "summon" : circle.id] || CIRCLE_ICON.basic;
    return `<g class="circle-icon-g" data-circle="${circle.id}" style="--ring:${color}"
      transform="translate(${form.cx},${form.cy - 16})">${icon}</g>`;
  }).join("");
  // Slots só do elo selecionado, sobre o anel (protótipo).
  const selForm = formOf(selected);
  const angles = CIRCLE_SLOT_ANGLES[selected.nestedIn ? "summon" : selected.id] || [];
  const sceneSlotsHtml = slotIds.map((slotId, i) => {
    const slot = slotDefOf(slotId);
    const info = slotStatus(vault, mech, selected, slotId, level);
    const synergySlot = isSynergySlot(slotId);
    let x, y;
    if (slotId === "extra" && selected.id === "basic") { x = selForm.cx; y = selForm.cy; }
    else if (synergySlot && !slot.synergySlot) {
      const deg = CIRCLE_EXTRA_ANGLE[selected.id] ?? (angles[i] ?? 0);
      [x, y] = circleFormPoint(selForm, deg);
    } else {
      const deg = angles[selected.slots.findIndex(s => s.id === slotId)] ?? (i * 60);
      [x, y] = circleFormPoint(selForm, deg);
    }
    const hex = info.crystal ? CRYSTAL_COLORS[info.crystal.color]?.hex
      : info.gland ? GLAND_BUBBLE_HEX[info.gland.type] || "#c86bff" : "transparent";
    const inner = info.crystal
      ? { aspero: 14, perfeito: 16, rutilado: 18 }[info.crystal.quality] || 16
      : info.gland
        ? { apatica: 11.5, mutagenica: 13.5, evoluida: 15, hologenica: 16 }[info.gland.quality] || 13.5
        : 13;
    const shape = slot.type === "gland"
      ? `<circle class="cs-outer" r="22"/><circle class="cs-inner gland-bubble" r="${inner}"
           fill="${hex}"/><circle class="cs-shine" cx="-4.5" cy="-4.5" r="4"/>`
      : `<path class="cs-outer" d="M0,-23 L23,0 L0,23 L-23,0 Z"/>
         <path class="cs-inner" d="M0,-${inner} L${inner},0 L0,${inner} L-${inner},0 Z"
           fill="${hex}"/>`;
    const seal = info.status === "latent" ? "NV 5"
      : info.status === "inert" ? "INERTE"
      : info.status === "blocked" ? "BLOQUEADO" : "";
    return `<g class="circle-scene-slot ${slot.type} ${info.status}${synergySlot ? " synergy-slot" : ""}"
        data-circle-slot="${slotId}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})"
        style="--slot:${hex};animation-delay:${i * 70}ms">
      ${shape}
      ${seal ? `<text class="cs-seal" y="38">${seal}</text>` : ""}
      ${synergySlot ? `<text class="cs-synergy" y="-32">SINERGIA</text>` : ""}
    </g>`;
  }).join("");
  const synergyBox = [
    synergy ? `✦ sinergia ${escapeHtml(synergy)} — slot extra aberto` : "",
    !synergy && combo.combination ? "✦ combinação — slot extra aberto; cristal que dá pra fazer com os presentes conta como 2 e libera slot no básico" : "",
    mix ? "✦ sinergia mix 2+2 — slot extra cristal ou glândula" : "",
    trio ? `✦ trio de glândulas — ${escapeHtml(glandMatrixRowText(trio))}; glândula do slot de sinergia vale 2` : "",
    sameTrio ? `✦ 3 ${escapeHtml(GLAND_TYPE_LABEL[sameTrio])}s iguais — slot de sinergia aberto; outra igual nele vale por 2` : "",
    glandUnconnected ? "✦ 3 glândulas sem conexão — a do extra conta 1 só, mas libera 2 slots de glândula no básico" : ""
  ].filter(Boolean).map(text => `<div class="circle-synergy-box">${text}</div>`).join("");
  const helpCards = [
    ["Como ler os slots", `
      <div><span class="help-gem crystal"></span> losango = cristal &nbsp; <span class="help-gem gland"></span> círculo = glândula</div>
      <div><b class="st-active">Ativa</b> funciona agora • <b class="st-latent">latente</b> espera o nível 5 • <b class="st-inert">inerte</b> sem efeito neste elo • <b class="st-synergy">sinergia</b> slot extra dourado • <b class="st-blocked">bloqueado</b> elo ainda fechado</div>`],
    ["Os elos", `
      <div>O círculo <b>básico</b> verde é o mecha; os azuis são as <b>habilidades</b> (a 3 é um pouco maior, é a mais forte); o verde-limão dentro do básico é a <b>passiva</b>; o vermelho solto é <b>armas + exaltada</b> — cinza enquanto a exaltada não desbloqueia.</div>`],
    ["O cristal é só a cor", `
      <div>O cristal não tem função própria: quem manda é o <b>slot</b>. A mesma cor faz coisas diferentes em elos diferentes, e em alguns ela é inerte ou latente.</div>`],
    ["Qualidade e escadinha", `
      <div>Áspero, perfeito e rutilado mudam a força. Mesma cor empilhada no mesmo elo sobe em <b>escadinha</b>: ×1, ×2,5, ×4,5 — empilhar vale mais que espalhar.</div>`],
    ["Sinergia", `
      <div>3 cristais do mesmo grupo, ou 3 cores com pelo menos 2 combinando entre si (primárias, secundárias, quentes, frias), abrem slot extra. Se o cristal do extra é um que dá pra fazer com os cristais do elo (vermelho+azul faz roxo; 3 quentes fazem Obsidiana), ele <b>conta como 2</b> na escadinha e libera um slot de cristal no círculo básico. 2 cristais + 2 glândulas abrem o extra mix, que aceita os dois.</div>`],
    ["Matriz de glândulas", `
      <div>🧬 Cada tipo é uma função do corpo. Qualquer 3 glândulas abrem slot extra de glândula (maior): trio da matriz vale 2 e libera slot de glândula no básico; 3 iguais, outra igual vale por 2; 3 diferentes sem conexão, a do extra conta 1 só e libera 2 slots de glândula no básico:<br>${GLAND_MATRIX.map(row => escapeHtml(glandMatrixRowText(row))).join("<br>")}</div>`],
    ["Links", `
      <div>🔗 <b>Alternador</b> passa 1 slot pro adjacente: no destino dá pra interagir com ele, mas ele não conta pra sinergia de lá. Mover o próprio slot de sinergia tudo bem — ele continua valendo onde pousar. <b>Ativador</b>: entregar 7 carcaças ao mesmo tempo faz os slots dos dois valerem pros dois por 1 minuto. <b>Conversor</b> troca o tipo de um slot de cada lado. <b>Parasita</b> apaga um elo (pequenininho e branco) e dobra o outro. <b>Eco</b>: disparar uma habilidade ativa a outra grátis. <b>Ponte</b> liga não-adjacentes e fica latente: ponha 2 links iguais nos 2 slots dela pra ela ganhar a função deles.</div>
      <div>🪞 <b>Espelho</b>: um elo copia 25% dos efeitos do vizinho, valendo pela tabela dele. Exemplo: amarelo perfeito na habilidade 1 da Opressor vale +15% de buff mais forte; com espelho na passiva, esse amarelo rende também pela tabela da passiva (+8% dano de habilidade) com 25% da força (Ygor) = <b>+4%</b> a mais.</div>`]
  ].map(([title, body]) => `<section class="card circles-help-card"><h3>${title}</h3>${body}</section>`).join("");
  ov.innerHTML = `
    <div class="circles-bg" aria-hidden="true">
      ${mech.sprites?.front ? `<img class="circles-hologram" src="${escapeHtml(mech.sprites.front)}" alt="" draggable="false">
      <img class="circles-hologram scan" src="${escapeHtml(mech.sprites.front)}" alt="" draggable="false">` : ""}
      <div class="circles-vignette"></div>
    </div>
    <div class="box wide circles-box">
    <div class="circles-topbar">
      <h2>◯ Círculos — ${escapeHtml(mech.name)} <small>nível ${level}/10 • foco ${mech.accepts === "cristais" ? "cristais" : mech.accepts === "glandulas" ? "glândulas" : "mix (metade/metade)"}</small></h2>
      <div class="circles-toggles">
        <span>Identificação</span>
        <button type="button" data-circles-labels="nomes" class="${circlesLabelMode === "nomes" ? "sel" : ""}">Nomes com tracinho</button>
        <button type="button" data-circles-labels="icones" class="${circlesLabelMode === "icones" ? "sel" : ""}">Só ícones</button>
        <button type="button" data-circles-sound>${isMuted() ? "🔇 Som desligado" : "🔊 Som ligado"}</button>
      </div>
    </div>
    <div class="circles-main">
      <div class="circles-stage">
        <svg class="circles-scene" viewBox="0 0 720 640" role="img"
          aria-label="Círculos do ${escapeHtml(mech.name)}">
          ${defs}
          <g class="circle-link-layer">${linkLines}</g>
          ${loopsHtml}
          ${interlaceHtml}
          ${labelsHtml}
          <g class="circle-scene-slots">${sceneSlotsHtml}</g>
          <g class="circle-sparkle-layer"></g>
        </svg>
      </div>
      <div class="circles-selected" style="--ring:${colorOf(selected)[0]}">
        <h3 class="circles-selected-title">${escapeHtml(circleTitle(selected))}${circleLocked(mech, selected, level)
          ? ` <small>· ${selected.kind === "weapons" ? "sem arma exaltada" : `desbloqueia no nível ${selected.unlockLevel}`}</small>` : ""}</h3>
        <div class="circles-selected-desc">${escapeHtml(circleSubtitle(mech, selected, circleLocked(mech, selected, level)).toLowerCase())}</div>
        ${synergyBox}
        ${!combo.open && !mix && !glandOpen ? `<span class="circle-synergy-hint">3 cristais do mesmo grupo, ou 3 cores com 2 combinando (primárias, secundárias, quentes, frias), abrem slot extra; 2 cristais + 2 glândulas abrem o extra mix; qualquer 3 glândulas abrem slot extra de glândula (trio da matriz ou 3 iguais valem 2; diferentes sem conexão contam 1 e liberam 2 slots no básico)</span>` : ""}
        <div class="circle-slots-title">Slots de melhoria · ${slotIds.length}</div>
        <div class="circle-slots">${slotsHtml}</div>
        ${previewHtml}
        ${linksHtml}
        <div class="circles-panel-foot">Toque num slot — no elo ou na lista — e as opções abrem na frente da cena.</div>
      </div>
    </div>
    <section class="card circles-build">
      <h3>Build atual</h3>
      ${fx.summary.length ? `<div class="circles-build-cols">${[["active", "ATIVOS"], ["latent", "LATENTES"], ["inert", "INERTES"]].map(([st, label]) => {
          const rows = fx.summary.filter(item => item.status === st
            || (st === "inert" && item.status === "blocked"));
          return `<div class="circles-build-col ${st}"><b>${label} · ${rows.length}</b>${rows.map(item =>
            `<div class="circles-build-row ${item.status}"><b>${escapeHtml(item.circle)}</b> `
            + `${escapeHtml(item.name)} — ${escapeHtml(item.effect || item.reason || item.status)}</div>`).join("")}</div>`;
        }).join("")}</div>`
        : "<div>Nenhum slot preenchido ainda. Toque num elo, depois num slot.</div>"}
    </section>
    <div class="circles-help-grid">${helpCards}</div>
    <div class="menu-foot"><button type="button" data-circles-close class="menu-foot-close">Fechar</button></div>
  </div>`;
  ov.addEventListener("click", event => {
    if (event.target === ov || event.target.closest("[data-circles-close]")) {
      if (circlesAmbientTimer) { clearInterval(circlesAmbientTimer); circlesAmbientTimer = null; }
      ov.remove();
      refreshLobbyMechs();
      return;
    }
    const labelBtn = event.target.closest("[data-circles-labels]");
    if (labelBtn) {
      circlesLabelMode = labelBtn.dataset.circlesLabels;
      playCircleSlotOpen();
      openCirclesScreen(mech.id);
      return;
    }
    if (event.target.closest("[data-circles-sound]")) {
      toggleMute();
      openCirclesScreen(mech.id);
      return;
    }
    const slotBtn = event.target.closest("[data-circle-slot]");
    if (slotBtn) {
      playCircleSlotOpen();
      openCircleSlotPicker(mech, selected, slotBtn.dataset.circleSlot, event);
      return;
    }
    const ring = event.target.closest("[data-circle]");
    if (ring) {
      circlesSelected = ring.dataset.circle;
      const picked = circles.find(c => c.id === circlesSelected);
      playCircleRing(circlesSelected);
      const form = circleForm(picked);
      circlesPendingFx = { x: form.cx, y: form.cy,
        colors: [form.color, "#ffffff"], count: 16, reach: form.r * .75 };
      openCirclesScreen(mech.id);
      return;
    }
    const typeBtn = event.target.closest("[data-link-type]");
    if (typeBtn) {
      circlesLinkType = typeBtn.dataset.linkType;
      playCrystalTap(null, 2);
      openCirclesScreen(mech.id);
      return;
    }
    const placeBtn = event.target.closest("[data-place-link]");
    if (placeBtn) {
      const result = placeLink(vault, mech, { type: placeBtn.dataset.placeLink,
        from: placeBtn.dataset.linkFrom, to: placeBtn.dataset.linkTo,
        slotId: placeBtn.dataset.linkSlot || null, level });
      if (!result.ok) { showToast(result.message); return; }
      saveVault(); playCrystalTap(null, 4); hangarSparks(event.clientX, event.clientY);
      const placedMsg = {
        alternador: "⇄ Link alternador colocado: 1 slot passou pro outro elo.",
        ativador: "⚡ Link ativador colocado: entregue 7 carcaças ao mesmo tempo pra ligar.",
        espelho: "🪞 Link espelho colocado: 25% dos efeitos do vizinho, pela tabela do espelho.",
        conversor: "🔀 Link conversor colocado: um slot de cada lado trocou de tipo."
          + (result.ejected?.length ? " Peça que não combinava voltou ao estoque." : ""),
        parasita: "🦠 Link parasita colocado: um elo apagou e o outro dobrou.",
        eco: "🔊 Link eco colocado: disparar uma habilidade ativa a outra grátis.",
        ponte: "🌉 Ponte colocada e latente: ponha 2 links iguais nos slots dela pra ativar."
      };
      showToast(placedMsg[result.link.type] || "Link colocado.");
      openCirclesScreen(mech.id);
      if (S.online && !S.isHost) sendMechChoice();
      return;
    }
    const bridgeFillBtn = event.target.closest("[data-bridge-fill]");
    if (bridgeFillBtn) {
      const result = placeLinkInBridge(vault, mech,
        bridgeFillBtn.dataset.bridgeFill, circlesLinkType, { level });
      if (!result.ok) { showToast(result.message); return; }
      saveVault(); playCrystalTap(null, 4); hangarSparks(event.clientX, event.clientY);
      showToast(result.ponte.active
        ? `🌉 Ponte ativa: 2 links iguais, função de ${LINK_LABEL[result.ponte.type].toLowerCase()} entre os círculos.`
        : `🌉 Link no slot da ponte (${result.ponte.filled}/2): ainda latente, precisa de 2 iguais.`);
      openCirclesScreen(mech.id);
      if (S.online && !S.isHost) sendMechChoice();
      return;
    }
    const bridgeRemoveBtn = event.target.closest("[data-bridge-remove]");
    if (bridgeRemoveBtn) {
      const [bridgeUid, slotIndex] = bridgeRemoveBtn.dataset.bridgeRemove.split(":");
      const result = removeLinkFromBridge(vault, mech, bridgeUid, Number(slotIndex));
      if (result.ok) {
        saveVault(); playCrystalTap(null, 1);
        showToast("Link tirado do slot da ponte — voltou ao estoque, ponte latente.");
        openCirclesScreen(mech.id);
        if (S.online && !S.isHost) sendMechChoice();
      }
      return;
    }
    const removeBtn = event.target.closest("[data-remove-link]");
    if (removeBtn) {
      const result = removeLink(vault, mech, removeBtn.dataset.removeLink);
      if (result.ok) {
        saveVault(); playCrystalTap(null, 1);
        showToast("Link removido — a peça voltou ao estoque."
          + (result.ejected?.length ? " Peça do slot convertido também voltou." : "")
          + (result.returnedUids?.length > 1 ? " Os links dos slots da ponte também voltaram ao estoque." : ""));
        openCirclesScreen(mech.id);
        if (S.online && !S.isHost) sendMechChoice();
      }
    }
  });
  document.body.appendChild(ov);
  // Parallax/tilt leve do protótipo (só ponteiro fino) e poeira
  // ambiente de brilhinhos; efeito pendente (seleção/encaixe)
  // dispara na cena nova.
  const stage = ov.querySelector(".circles-stage");
  const scene = ov.querySelector(".circles-scene");
  const sparkleLayer = ov.querySelector(".circle-sparkle-layer");
  if (stage && scene && matchMedia("(pointer: fine)").matches
      && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    stage.addEventListener("pointermove", event => {
      const rect = stage.getBoundingClientRect();
      const dx = (event.clientX - rect.left) / rect.width - .5;
      const dy = (event.clientY - rect.top) / rect.height - .5;
      scene.style.transform = `rotateY(${(dx * 7).toFixed(2)}deg) rotateX(${(-dy * 5).toFixed(2)}deg)`;
      ov.style.setProperty("--bgx", `${(-dx * 18).toFixed(1)}px`);
      ov.style.setProperty("--bgy", `${(-dy * 12).toFixed(1)}px`);
    });
    stage.addEventListener("pointerleave", () => {
      scene.style.transform = "";
      ov.style.setProperty("--bgx", "0px");
      ov.style.setProperty("--bgy", "0px");
    });
  }
  if (sparkleLayer && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    circlesAmbientTimer = setInterval(() => {
      if (!document.body.contains(ov)) {
        clearInterval(circlesAmbientTimer); circlesAmbientTimer = null; return;
      }
      circleSparkles(sparkleLayer, 60 + Math.random() * 600,
        60 + Math.random() * 520,
        ["#ffffff", "#b6f34a", "#3fa9ff", "#ffd98a"], 2, 26);
    }, 850);
  }
  if (circlesPendingFx && sparkleLayer) {
    const fx = circlesPendingFx;
    circlesPendingFx = null;
    circleSparkles(sparkleLayer, fx.x, fx.y, fx.colors, fx.count, fx.reach);
    if (fx.text) circleFloatText(sparkleLayer, fx.x, fx.y - 30, fx.text, fx.colors[0]);
    if (fx.fanfare) playCircleFanfare();
  }
}
// Opções do slot na frente, tela temporária: primeiro a cor
// (ou tipo da glândula), depois a qualidade que o jogador tem,
// depois a peça exata.
function openCircleSlotPicker(mech, circle, slotId, event = null) {
  document.getElementById("circle-slot-picker")?.remove();
  const level = progressionOf(mech.id).level;
  const info = slotStatus(vault, mech, circle, slotId, level);
  const slotType = slotId === "extra" ? "crystal" : slotId === "mixExtra" ? "any"
    : slotId === "glandExtra" ? "gland"
    : circle.slots.find(slot => slot.id === slotId)?.type;
  const win = document.createElement("div");
  win.id = "circle-slot-picker";
  win.className = "ov circle-picker-ov";
  const currentName = info.crystal
    ? `${CRYSTAL_COLORS[info.crystal.color]?.label} ${CRYSTAL_QUALITY_LABEL[info.crystal.quality]}`
    : info.gland ? `${GLAND_TYPE_LABEL[info.gland.type]} ${GLAND_QUALITY_LABEL[info.gland.quality]}`
    : null;
  const form = circleForm(circle);
  win.innerHTML = `<div class="box wide circle-picker-box" style="--ring:${form.color}">
    <div class="circle-picker-head">
      <div><h2>${escapeHtml(circleTitle(circle))}</h2>
      <div class="circle-picker-sub">${slotType === "crystal" ? "Slot de cristal" : slotType === "any" ? "Slot mix: cristal ou glândula" : "Slot de glândula"}${slotId === "extra" ? " (extra da sinergia)" : slotId === "glandExtra" ? " (sinergia de glândula)" : slotId === "mixExtra" ? " (extra mix 2+2)" : /^(?:g?bonus)\d+$/.test(slotId) ? " (slot liberado no básico)" : ""} · ${currentName ? `agora com ${escapeHtml(currentName)}` : "vazio"}</div></div>
      <button type="button" data-circle-picker-close class="circle-picker-x" aria-label="Fechar">×</button>
    </div>
    ${currentName ? `<div class="circle-picker-current">Equipado: <b>${escapeHtml(currentName)}</b> — ${escapeHtml(info.effect?.label || info.reason || "")}</div>` : ""}
    <div data-circle-picker-body></div>
    ${currentName ? `<button type="button" data-circle-unequip class="circle-picker-remove">Remover do slot (volta ao estoque)</button>` : ""}
  </div>`;
  const body = win.querySelector("[data-circle-picker-body]");
  const done = (message, color = null, quality = null, kind = null) => {
    saveVault();
    const after = slotStatus(vault, mech, circle, slotId, level);
    const status = kind ? after.status : "removed";
    playCircleEquip(kind, status, color, quality);
    const synergyOpened = /Sinergia!|conta como 2|vale 2/.test(message || "");
    circlesPendingFx = { x: form.cx, y: form.cy,
      colors: [color ? CRYSTAL_COLORS[color]?.hex : kind === "gland" ? "#c86bff" : "#94a3b8",
        "#ffffff", form.color],
      count: status === "active" ? 24 : status === "latent" ? 10 : 7,
      reach: status === "active" ? 78 : 40,
      text: synergyOpened ? "SINERGIA" : status === "active" ? "ATIVO"
        : status === "latent" ? "LATENTE" : status === "inert" ? "INERTE" : null,
      fanfare: synergyOpened };
    win.remove();
    openCirclesScreen(mech.id);
    if (S.online && !S.isHost) sendMechChoice();
    if (message) showToast(message);
  };
  const closePicker = () => { playCircleSlotClose(); win.remove(); };
  win.querySelector("[data-circle-picker-close]").onclick = closePicker;
  win.addEventListener("click", e => { if (e.target === win) closePicker(); });
  win.addEventListener("keydown", e => { if (e.key === "Escape") closePicker(); });
  win.querySelector("[data-circle-unequip]")?.addEventListener("click", () => {
    const result = unequipFromCircle(vault, mech, circle.id, slotId);
    done(result.extraClosed
      ? "Tirado. A sinergia desfez e o slot extra fechou — a peça dele voltou ao estoque."
        + (result.bonusClosed?.length
          ? " O slot liberado no básico fechou e o cristal dele voltou ao estoque." : "")
      : result.bonusClosed?.length
        ? "Tirado. O slot liberado no básico fechou e o cristal dele voltou ao estoque."
        : "Tirado — voltou ao estoque.");
  });
  const renderKind = kind => {
  if (kind === "crystal") {
    if (!acceptsCrystals(mech)) {
      body.innerHTML = "<p>Esse mecha só aceita glândulas.</p>";
    } else {
      const available = availableCrystals(vault);
      const current = info.crystal;
      const pool = current && !available.some(c => c.uid === current.uid)
        ? [...available, current] : available;
      if (!pool.length) body.innerHTML = "<p>Sem cristal no estoque. Cristais caem na expedição e melhoram na Lapidação.</p>";
      else {
        body.innerHTML = "<p>1) Escolha a cor:</p><div class=\"circle-picker-grid\">"
          + CIRCLE_COLOR_ORDER.map(color => {
            const count = pool.filter(c => c.color === color).length;
            return `<button type="button" data-pick-color="${color}" ${count ? "" : "disabled"}>
              <span class="part-dot" style="background:${CRYSTAL_COLORS[color].hex};display:inline-block"></span>
              ${escapeHtml(CRYSTAL_COLORS[color].label)} (${count})</button>`;
          }).join("") + "</div><div data-pick-quality></div>";
        body.querySelectorAll("[data-pick-color]").forEach(btn => {
          btn.onclick = () => {
            const color = btn.dataset.pickColor;
            playCrystalTap(null, CIRCLE_COLOR_ORDER.indexOf(color), color);
            const host = body.querySelector("[data-pick-quality]");
            host.innerHTML = "<p>2) Escolha a qualidade que você tem:</p>"
              + "<div class=\"circle-picker-grid\">"
              + ["aspero", "perfeito", "rutilado"].map(quality => {
                const pieces = pool.filter(c => c.color === color && c.quality === quality);
                return `<button type="button" data-pick-quality-btn="${quality}" ${pieces.length ? "" : "disabled"}>
                  ${CRYSTAL_QUALITY_LABEL[quality]} (${pieces.length})</button>`;
              }).join("") + "</div><div data-pick-piece></div>";
            host.querySelectorAll("[data-pick-quality-btn]").forEach(qBtn => {
              qBtn.onclick = () => {
                const quality = qBtn.dataset.pickQualityBtn;
                const pieces = pool.filter(c => c.color === color && c.quality === quality);
                const pieceHost = host.querySelector("[data-pick-piece]");
                pieceHost.innerHTML = "<p>3) Qual peça?</p><div class=\"circle-picker-grid\">"
                  + pieces.map(piece => `<button type="button" data-pick-piece-btn="${escapeHtml(piece.uid)}">
                      ${escapeHtml(crystalLabel(piece))}${piece.uid === current?.uid ? " (equipada)" : ""}</button>`).join("")
                  + "</div>";
                pieceHost.querySelectorAll("[data-pick-piece-btn]").forEach(pBtn => {
                  pBtn.onclick = () => {
                    const result = equipInCircle(vault, mech, circle.id, slotId,
                      "crystal", pBtn.dataset.pickPieceBtn);
                    if (!result.ok) { showToast(result.message); return; }
                    done(result.countsAs === 2
                      ? "✦ Esse cristal conta como 2 — liberou um slot de cristal no básico!"
                      : result.synergyOpen && slotId !== "extra"
                        ? "✦ Sinergia! Slot extra aberto neste elo."
                        : result.bonusClosed?.length
                          ? "Cristal equipado. O slot liberado no básico fechou e o cristal dele voltou ao estoque."
                          : "Cristal equipado no elo.", color, quality, "crystal");
                  };
                });
              };
            });
          };
        });
      }
    }
  } else if (!acceptsGlands(mech)) {
    body.innerHTML = "<p>Esse mecha só aceita cristais.</p>";
  } else {
    const equippedElsewhere = new Set();
    for (const byCircle of Object.values(vault.circles || {}))
      for (const state of Object.values(byCircle || {}))
        for (const entry of [...Object.values(state?.slots || {}), state?.mixExtra, state?.glandExtra])
          if (entry?.kind === "gland") equippedElsewhere.add(entry.uid);
    const current = info.gland;
    const pool = (vault.glandItems || []).filter(gland =>
      !equippedElsewhere.has(gland.uid) || gland.uid === current?.uid);
    if (!pool.length) body.innerHTML = "<p>Sem glândula livre no estoque. Elas caem na expedição e melhoram no Biolaboratório.</p>";
    else {
      body.innerHTML = "<p>1) Escolha o tipo:</p><div class=\"circle-picker-grid\">"
        + GLAND_TYPES.map(type => {
          const count = pool.filter(g => g.type === type).length;
          return `<button type="button" data-pick-gland-type="${type}" ${count ? "" : "disabled"}>
            ● ${escapeHtml(GLAND_TYPE_LABEL[type])} (${count})</button>`;
        }).join("") + "</div><div data-pick-gland-quality></div>";
      body.querySelectorAll("[data-pick-gland-type]").forEach(btn => {
        btn.onclick = () => {
          const type = btn.dataset.pickGlandType;
          const host = body.querySelector("[data-pick-gland-quality]");
          host.innerHTML = "<p>2) Escolha a qualidade que você tem:</p>"
            + "<div class=\"circle-picker-grid\">"
            + ["apatica", "mutagenica", "evoluida", "hologenica"].map(quality => {
              const pieces = pool.filter(g => g.type === type && g.quality === quality);
              return `<button type="button" data-pick-gland-quality-btn="${quality}" ${pieces.length ? "" : "disabled"}>
                ${GLAND_QUALITY_LABEL[quality]} (${pieces.length})</button>`;
            }).join("") + "</div><div data-pick-gland-piece></div>";
          host.querySelectorAll("[data-pick-gland-quality-btn]").forEach(qBtn => {
            qBtn.onclick = () => {
              const quality = qBtn.dataset.pickGlandQualityBtn;
              const pieces = pool.filter(g => g.type === type && g.quality === quality);
              const pieceHost = host.querySelector("[data-pick-gland-piece]");
              pieceHost.innerHTML = "<p>3) Qual peça?</p><div class=\"circle-picker-grid\">"
                + pieces.map(piece => `<button type="button" data-pick-gland-piece-btn="${escapeHtml(piece.uid)}">
                    ${escapeHtml(glandLabel(piece))}${piece.uid === current?.uid ? " (equipada)" : ""}</button>`).join("")
                + "</div>";
              pieceHost.querySelectorAll("[data-pick-gland-piece-btn]").forEach(pBtn => {
                pBtn.onclick = () => {
                  const capacity = glandCapacityForMech(mech)
                    - mechGlandsOf(vault, mech.id).length;
                  const result = equipInCircle(vault, mech, circle.id, slotId,
                    "gland", pBtn.dataset.pickGlandPieceBtn,
                    { glandCapacity: capacity });
                  if (!result.ok) { showToast(result.message); return; }
                  done(result.countsAs === 2
                    ? "✦ Essa glândula vale 2 — liberou um slot de glândula no básico!"
                    : slotId === "glandExtra"
                      ? result.glandUnconnectedSynergy
                      ? "✦ Glândula no extra conta 1 só, mas liberou 2 slots de glândula no básico!"
                      : "✦ Glândula no extra conta 1 só (sem conexão que valha 2)."
                      : result.glandSynergy || result.glandSameTypeSynergy
                      ? "✦ Sinergia de glândulas formada! Slot de sinergia aberto."
                      : "Glândula equipada no elo.", null, quality, "gland");
                };
              });
            };
          });
        };
      });
    }
  }
  };
  if (slotType === "any") {
    body.innerHTML = "<p>Esse slot mix aceita os dois. O que vai nele?</p>"
      + "<div class=\"circle-picker-grid\">"
      + "<button type=\"button\" data-pick-kind=\"crystal\">◆ Cristal</button>"
      + "<button type=\"button\" data-pick-kind=\"gland\">● Glândula</button></div>";
    body.querySelectorAll("[data-pick-kind]").forEach(btn =>
      btn.onclick = () => renderKind(btn.dataset.pickKind));
  } else renderKind(slotType);
  document.body.appendChild(win);
}

// Área PILOTO (Ygor 2026-12-28): a pistola própria dele, equipada
// aqui e pronto — ao ejetar é ela, sem depender da montagem. Sem
// nenhuma equipada, Blaster Alpha padrão. O berloque do piloto
// também mora aqui (saiu da lapidação, Ygor 2026-12-28).
let pilotBerloquePick = false;
let pilotBerloqueUnlockArmed = false;
function renderPilotPanel() {
  const body = $("pilot-panel-body");
  if (!body) return;
  normalizeVaultWeapons(vault, id => !!Wep.WEAPONS[id], id => Wep.WEAPONS[id]);
  normalizeLapidationVault(vault);
  body.replaceChildren();
  const title = document.createElement("h2");
  title.innerHTML = `${catIcon("piloto","22px")} Piloto`;
  const sub = document.createElement("p");
  sub.className = "hangar-panel-sub";
  sub.textContent = "A pistola que você usa a pé, fora do mecha.";
  body.append(title, sub);
  const current = vault.pilotWeapon;
  const currentDef = current ? Wep.WEAPONS[current.id] : null;
  const now = document.createElement("div");
  now.className = "card hangar-config sel";
  now.innerHTML = currentDef
    ? `<b>Equipada: ${escapeHtml(currentDef.name)}</b>`
    : `<b>Equipada: Blaster Alpha (padrão)</b><div>Escolha uma pistola do cofre abaixo pra trocar.</div>`;
  const equippedDef = currentDef || Wep.WEAPONS["blaster-a"];
  if (equippedDef && hasWeapon3D(equippedDef)) {
    // Equipada girando em 3D, igual ao arsenal/cofre (Ygor 2026-12-28).
    const stage = spinStageEl(equippedDef);
    stage.classList.add("arsenal-3d-stage");
    now.append(stage);
    queueMicrotask(() => mountWeapon3D(stage, equippedDef, "spin",
      () => stage.replaceChildren(weaponIcon(equippedDef))));
  }
  if (currentDef) {
    const copy = findCopy(vault, current.id, current.copy);
    now.append(copySlotsEl(S.selectedMech, currentDef, copy));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Tirar (volta pra Blaster Alpha padrão)";
    remove.onclick = () => {
      clearPilotWeapon(vault);
      saveVault(); renderPilotPanel(); refreshLobbyMechs();
      if (S.online && !S.isHost) sendMechChoice();
    };
    now.append(remove);
  }
  body.append(now);
  // Círculos (2027-01-02): berloque não aplica mais; pérolas
  // ficam no estoque pra lapidação. Melhoramento do piloto/mecha
  // agora mora nos elos.
  const circlesCard = document.createElement("section");
  circlesCard.className = "card hangar-config";
  circlesCard.innerHTML = "<h3>◯ Círculos do mecha</h3>"
    + "<p>Cristal e glândula equipam nos elos do mecha — básico, "
    + "habilidades, passiva e armas. Pérolas ficam no estoque pra Lapidação.</p>";
  const openCircles = document.createElement("button");
  openCircles.type = "button";
  openCircles.textContent = "◯ Abrir os círculos";
  openCircles.onclick = () => openCirclesScreen(S.selectedMech);
  circlesCard.append(openCircles);
  body.append(circlesCard);
  let any = false;
  for (const def of Object.values(Wep.WEAPONS)) {
    if (!isPilotPistolDef(def)) continue;
    if (!(vault.unlockedWeapons.includes(def.id) || def.id === "blaster-a")) continue;
    for (const [i, copy] of (vault.weaponCopies[def.id] || []).entries()) {
      any = true;
      const equipped = current?.copy === copy.uid;
      const improving = copyImprovingJob(vault, copy.uid);
      const card = document.createElement("div");
      card.className = "card hangar-config" + (equipped ? " sel" : "");
      const head = document.createElement("b");
      head.innerHTML = `${escapeHtml(def.name)} — cópia ${i + 1}`
        + (equipped ? ` <span class="equipped-badge" title="Equipada no piloto">E</span>` : "");
      const line = document.createElement("div");
      line.textContent = improving
        ? hostLockText(improving, def.name)
        : copyPlacesText(copy.uid);
      const equip = document.createElement("button");
      equip.type = "button";
      equip.textContent = equipped ? "Equipada" : "Equipar no piloto";
      equip.disabled = equipped || !!improving;
      equip.onclick = () => {
        const result = equipPilotWeaponCopy(vault, def.id, copy.uid, def);
        if (!result.ok) return;
        saveVault(); renderPilotPanel(); refreshLobbyMechs();
        if (S.online && !S.isHost) sendMechChoice();
        showToast(`🔫 ${def.name} é a pistola do piloto.`);
      };
      card.append(head, weaponStatsEl(def), line,
        copySlotsEl(S.selectedMech, def, copy), equip);
      body.append(card);
    }
  }
  if (!any) {
    const empty = document.createElement("p");
    empty.textContent = "Nenhuma pistola no cofre ainda — fabrique uma pequena de tiro na Fabricação.";
    body.append(empty);
  }
}
function openPilotPanel() {
  $("hangar-looks")?.classList.add("hide");
  $("lobby")?.classList.remove("looks-open");
  $("hangar-pilot-preview")?.classList.add("hide");
  if (!$("hangar-panel")?.classList.contains("hide")) closeHangarPanel();
  try { renderPilotPanel(); }
  catch (error) { console.warn("Falha ao desenhar a área do piloto.", error); }
  $("pilot-panel")?.classList.remove("hide");
}
function closePilotPanel() {
  $("pilot-panel")?.classList.add("hide");
  refreshLobbyMechs();
  if (S.online && !S.isHost) sendMechChoice();
}
function cycleHangarMech(step) {
  const owned = Object.keys(MECHS).filter(id => vault.ownedMechs.includes(id));
  if (!owned.length) return;
  const at = Math.max(0, owned.indexOf(S.selectedMech));
  const next = owned[(at + step + owned.length) % owned.length];
  S.selectedMech = next;
  persistSelectedMech();
  const sel = $("sel-mech");
  if (sel) sel.value = next;
  refreshLobbyMechs();
  if (!$("hangar-panel")?.classList.contains("hide")) renderHangarPanel();
  const looksName = $("looks-mech-name");
  if (looksName && !$("hangar-looks")?.classList.contains("hide"))
    looksName.textContent = `${MECHS[next].name} nível ${progressionOf(next).level}/10 • pintura do mecha e aparência do piloto`;
  if (S.online && !S.isHost) sendMechChoice();
}

// ===================== LAPIDAÇÃO =====================
// Tela própria, cristal por cristal, sem mecha no meio (Ygor
// 2026-12-25): cristal grande no centro, slots de potência em volta,
// ações por slot e custos em Mat. Só cristal DISPONÍVEL aparece
// (listAvailableCrystals) — aplicado em arma/mecha ou reservado na
// fabricação fica fora, com aviso na tela. As regras/custos são de
// js/lapidation.js; aqui é só desenho + chamar a API e persistir.
const cylinderIconSvg = (size = 18) =>
  `<svg class="cyl-icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">`
  + `<rect x="7" y="2.5" width="10" height="19" rx="5" fill="rgba(148,197,255,.18)" stroke="#9fb6c9" stroke-width="1.6"/>`
  + `<path d="M12 6.5 L15.5 12 L12 17.5 L8.5 12 Z" fill="#7dd3fc" stroke="#e0f2fe" stroke-width=".8"/>`
  + `<path d="M7 6.5 h10 M7 17.5 h10" stroke="#9fb6c9" stroke-width="1.2"/></svg>`;
// Trabalho de cristal em andamento: quadradinho com os cristais
// formando um X (2), triângulo (3) ou um só no centro, girando.
const crystalWorkBoxHtml = (crystals, spinning = true) => {
  const list = (crystals || []).slice(0, 3);
  const pos = list.length === 1 ? [[50, 50]]
    : list.length === 2 ? [[26, 26], [74, 74]]
    : [[50, 22], [24, 72], [76, 72]];
  return `<span class="crystal-work-box" aria-hidden="true">`
    + `<span class="crystal-work-x${spinning ? " spinning" : ""}">`
    + list.map((c, i) => `<span class="crystal-work-item" `
      + `style="left:${pos[i][0]}%;top:${pos[i][1]}%">`
      + `${crystalSvg(normalizeCrystal(c, vault), { width: 26 })}</span>`).join("")
    + `</span></span>`;
};
const lapState = {
  uid: null, slot: 0, query: "", sort: "padrao",
  colorFilter: "", colorMenuOpen: false,
  qualityFilter: "", qualityMenuOpen: false,
  letterFilter: "", onlyNew: false,
  fuseMode: false, fuseCount: null, fuseQuality: null,
  fuseSel: new Set(), msg: "", armed: null, fuseGradeOpen: false,
  fuseResult: null, tab: "ver", detailContext: "mech",
  // Cilindro novo: qualidade, 2 biomas e 6 cristais escolhidos.
  cylQuality: null, cylBiomes: new Set(), cylSel: new Set(), cylBuildOpen: false,
  // Fila esperando a escolha do áspero: "remocao:<uid>" ou
  // "cilindro:<uid>".
  roughTarget: null
};
// "Padrão" é a saída dos filtros (Ygor 2026-12-27): mais
// modificado primeiro, sem cor escolhida nem ordenação especial.
const LAP_SORTS = [["padrao", "↩ Padrão"], ["cor", "Por cor"],
  ["qualidade", "Por qualidade"], ["nome", "Por nome"]];
const LAP_REASONS = {
  "sem-mat": "Mat insuficiente.", "mat-insuficiente": "Mat insuficiente.",
  "polido": "Cristal polido: não pode mais ser modificado.",
  "sem-cristal": "Cristal não encontrado (talvez já aplicado/reservado).",
  "slot-invalido": "Esse espaço não existe neste cristal.", "incompativel": "Isso não encaixa aqui.",
  "limite": "Limite dessa modificação já atingido.",
  "fusao-invalida": "Combinação inválida: 2 primárias diferentes, 3 iguais ou 3 cores que misturam.",
  "ocupado": "Cristal ocupado numa remoção em andamento."
};
// Custo em Mat de uma ação (LAPIDATION_COSTS): perfuração/
// purificação/polimento/fusão custam por qualidade do
// cristal; berloqueUnlock é lista por estágio (0→1, 1→3, 3→7).
// Engastar é grátis mas definitivo (quebrar perde a peça); berloque pôr/tirar é grátis.
function lapCost(action, quality = null, stage = 0) {
  const value = LAPIDATION_COSTS?.[action];
  if (Array.isArray(value)) return value[stage] ?? null;
  if (value && typeof value === "object")
    return quality && Number.isFinite(Number(value[quality]))
      ? Number(value[quality]) : null;
  return Number.isFinite(Number(value)) ? Number(value) : null;
}
const lapCostText = (action, quality, stage) => {
  const cost = lapCost(action, quality, stage);
  return cost == null ? "custo em Mat" : `${cost} Mat`;
};
const lapAffordable = (action, quality, stage) => {
  const cost = lapCost(action, quality, stage);
  return cost == null || vault.mat >= cost;
};
// Slots exibidos: os gravados pela lapidação, ou as potências cruas
// de cristal ainda sem modificação.
function lapSlots(crystal) {
  if (Array.isArray(crystal?.slots) && crystal.slots.length)
    return crystal.slots;
  return (crystal?.potencies || []).map(letter => ({ letter }));
}
const lapSlotSocketed = slot =>
  slot?.socketed && typeof slot.socketed === "object" ? slot.socketed : null;
function lapItemLabel(item, kind) {
  if (!item) return kind === "gema" ? "gema" : "pérola";
  const color = CRYSTAL_COLORS[item.color];
  const letter = pearlLetter(item);
  const name = typeof item.name === "string" && item.name.trim()
    ? `“${item.name.trim()}” ` : "";
  return `${kind === "gema" ? "■" : "⚪"} ${name}${color ? color.label : item.color || ""}`
    + `${item.quality ? " " + (CRYSTAL_QUALITY_LABEL[item.quality] || item.quality) : ""}`
    + `${letter ? " · potência " + potencyGlyph(letter) : ""}`
    + `${item.quality ? ` · vale ${Math.round(({ aspero: 10, perfeito: 20, rutilado: 30 }[item.quality] || 0) * (item.powerMult || 1) * 10) / 10}%` : ""}`;
}
function lapCanModify(crystal) {
  try {
    const result = canLapidate(crystal);
    if (result === false) return { ok: false, reason: "Este cristal não pode ser modificado agora." };
    if (result && typeof result === "object" && result.ok === false)
      return { ok: false, reason: result.reason || LAP_REASONS[result.code] || "Não pode modificar." };
  } catch { /* sem trava legível: a ação em si valida */ }
  return { ok: true };
}
// Executa uma ação da API: sucesso persiste o save na hora (mesma
// função das outras telas) e redesenha; recusa vira recado na tela.
function lapDo(action, successMsg) {
  let result;
  try { result = action(); }
  catch (error) {
    console.warn("Ação de lapidação falhou.", error);
    showToast("Não deu pra fazer isso agora.");
    renderLapidation();
    return false;
  }
  if (result === false || result?.ok === false) {
    showToast(result?.reason || LAP_REASONS[result?.code]
      || "Não deu pra fazer isso.");
    lapState.armed = null;
    renderLapidation();
    return false;
  }
  lapState.msg = null;
  if (successMsg) showToast(successMsg);
  lapState.armed = null;
  saveVault();
  renderLapidation();
  refreshLobbyMechs();
  return result || true;
}
// Ação destrutiva/permanente: primeiro toque arma ("confirmar?"),
// segundo executa. Sem diálogo nativo, alcançável no celular.
function lapArmedButton(key, label, disabled = false) {
  const armed = lapState.armed === key;
  return `<button type="button" class="lap-action${armed ? " armed" : ""}" `
    + `data-lap="${key}" ${disabled ? "disabled" : ""}>`
    + `${armed ? "⚠️ Confirmar? " : ""}${label}</button>`;
}

function renderLapidation() {
  const body = $("lap-body");
  if (!body) return;
  // Guias no topo (Ygor 2026-12-28): Ver, Purificar, Perfurar,
  // Combinar, Polir — combinar é a guia, não um modo escondido.
  if (!["ver", "purificar", "perfurar", "combinar", "polir", "partes"]
      .includes(lapState.tab)) lapState.tab = "ver";
  lapState.fuseMode = lapState.tab === "combinar";
  normalizeLapidationVault(vault);
  const finishedJobs = completeLapidationJobs(vault);
  if (finishedJobs.length) {
    saveVault();
    const done = finishedJobs[finishedJobs.length - 1];
    lapState.msg = done.ok
      ? done.action === "purificacao"
        ? `Purificação pronta: as outras potências ganharam +${String(done.bonusRoll).replace(".", ",")} pontos.`
        : done.action === "perfuracao"
          ? "Perfuração pronta: a parte que saiu está na aba Partes removidas."
          : "Trabalho pronto: cristal melhorado e dono liberado."
      : "Um trabalho não pôde ser aplicado e o custo voltou.";
  }
  // Cilindro que terminou de fabricar/combinar: combinação pronta
  // abre a tela do cristal filho, igual à combinação antiga.
  const finishedCylinders = completeFusionCylinders(vault);
  if (finishedCylinders.built.length || finishedCylinders.combinations.length) {
    saveVault();
    const done = finishedCylinders.combinations[
      finishedCylinders.combinations.length - 1];
    if (done) {
      lapState.fuseResult = done;
      lapState.uid = done.crystal.uid;
      lapState.msg = `Combinação pronta: saiu ${crystalLabel(done.crystal)}.`;
    } else {
      lapState.msg = "Cilindro de fusão pronto pra combinar.";
    }
  }
  const searchWasFocused = document.activeElement?.id === "lap-search";
  const prevList = body.querySelector(".lap-list");
  const prevListScroll = prevList
    ? { top: prevList.scrollTop, left: prevList.scrollLeft } : null;
  const panelBox = body.closest(".box");
  const prevPanelScroll = panelBox ? panelBox.scrollTop : null;
  // Filtros combináveis (Ygor 2026-12-28): cor + qualidade +
  // forma + novo + busca juntos, ordenação separada.
  // Cristal equipado também lapida (Ygor 2026-12-28): melhorar
  // ele trava o dono (mecha não joga, arma sai das
  // configurações) até o trabalho terminar.
  const equippedCrystals = [];
  for (const [mechType, byCircle] of Object.entries(vault.circles || {}))
    for (const [circleId, state] of Object.entries(byCircle || {}))
      for (const entry of [...Object.values(state?.slots || {}),
        ...(state?.extra ? [state.extra] : [])]) {
        if (entry.kind !== "crystal") continue;
        const raw = (vault.crystalItems || []).find(c => c.uid === entry.uid);
        if (!raw) continue;
        equippedCrystals.push({ ...normalizeCrystal(raw, vault),
          hostIcon: catIcon("mecha","16px"), hostContext: "mech",
          hostLabel: `nos círculos do ${MECHS[mechType]?.name || mechType} (${circleId})` });
      }
  const equippedUids = new Set(equippedCrystals.map(c => c.uid));
  const lapFilter = c =>
    (!lapState.colorFilter || c.color === lapState.colorFilter)
    && (!lapState.qualityFilter || c.quality === lapState.qualityFilter)
    && (!lapState.letterFilter || (c.potencies || []).includes(lapState.letterFilter))
    && (!lapState.onlyNew || c.novo === true)
    && crystalMatchesSearch(c, lapState.query);
  const items = sortCrystals([
    ...listAvailableCrystals(vault,
      { sort: lapState.sort, query: lapState.query,
        color: lapState.colorFilter, quality: lapState.qualityFilter,
        letter: lapState.letterFilter, onlyNew: lapState.onlyNew }),
    ...equippedCrystals.filter(lapFilter)], lapState.sort)
    .map(c => equippedCrystals.find(e => e.uid === c.uid) || c);
  const allAvailable = [...listAvailableCrystals(vault), ...equippedCrystals];
  if (!allAvailable.some(c => c.uid === lapState.uid))
    lapState.uid = allAvailable[0]?.uid || null;
  // Filtro ativo: o palco acompanha a lista filtrada.
  if (!lapState.fuseMode
      && (lapState.colorFilter || lapState.qualityFilter
        || lapState.letterFilter || lapState.onlyNew)
      && items.length && !items.some(c => c.uid === lapState.uid)) {
    lapState.uid = items[0].uid;
    lapState.slot = 0;
  }
  for (const uid of [...lapState.fuseSel])
    if (!allAvailable.some(c => c.uid === uid)) lapState.fuseSel.delete(uid);
  const crystal = allAvailable.find(c => c.uid === lapState.uid) || null;
  // Pérola/gema nova primeiro na grade de encaixe (Ygor 2026-12-27).
  const newFirst = list => [...list].sort((a, b) =>
    (b?.novo === true) - (a?.novo === true));
  const pearls = newFirst(Array.isArray(vault.pearls) ? vault.pearls : []);
  const gems = newFirst(Array.isArray(vault.gems) ? vault.gems : []);
  const berloqueCapacity = Number(vault.berloque?.slots) || 0;
  const berloqueIn = berloquePearls();
  const berloqueUids = new Set(berloqueIn.map(pearl => pearl.uid));
  const freePearls = pearls.filter(pearl => !berloqueUids.has(pearl?.uid));

  let stageHtml = `<div class="lap-empty">Nenhum cristal pra lapidar.<br>`
    + `Cristal reservado na fabricação não aparece aqui.</div>`;
  if (crystal) {
    const color = CRYSTAL_COLORS[crystal.color];
    const slots = lapSlots(crystal);
    lapState.slot = Math.min(Math.max(0, lapState.slot), slots.length - 1);
    const slot = slots[lapState.slot] || {};
    const socketed = lapSlotSocketed(slot);
    const can = lapCanModify(crystal);
    const polished = !!(crystal.polished || crystal.polido
      || crystal.mods?.polished || crystal.mods?.polimento);
    // Potências iguais agrupadas: clicar na linha seleciona TODAS
    // as iguais no cristal, não só a primeira (Ygor 2026-12-28).
    const slotGroupKey = entry => {
      const sock = lapSlotSocketed(entry);
      if (entry.letter) return `natural|${slotDivergentColor(entry) || crystal.color}|${entry.letter}`;
      if (sock) return `socket|${sock.kind}|${sock.color}|${pearlLetter(sock)}`;
      return `hole|${entry.hole}`;
    };
    const selectedGroupIndices = slots
      .map((entry, index) => slotGroupKey(entry) === slotGroupKey(slots[lapState.slot] || {}) ? index : -1)
      .filter(index => index >= 0);
    // Espaços clicáveis sobre os compartimentos do hexágono comprido.
    const slotButtons = slots.map((entry, index) => {
      const sock = lapSlotSocketed(entry);
      const face = entry.letter ? potencyGlyph(entry.letter)
        : sock ? potencyGlyph(pearlLetter(sock)) : entry.hole === "o" ? "○" : "—";
      const top = (30 + index * 44 + 22) / (60 + slots.length * 44) * 100;
      const isSel = selectedGroupIndices.includes(index);
      // Sobre o cristal 3D (que substitui o desenho), a potência
      // aparece aqui: um desenho só, dourado selecionada/branco
      // não, com brilhozinho girando nas pontas da selecionada.
      const faceHtml = entry.letter
        ? `<span class="lap-slot-face">${potencyIconSvg(entry.letter, isSel ? "#fbbf24" : "rgba(255,255,255,.92)", 36)}`
          + (isSel ? `<i class="lap-tip-sparkle s1">✦</i><i class="lap-tip-sparkle s2">✦</i>` : "")
          + `</span>`
        : `<b>${face}</b>`;
      return `<button type="button" class="lap-slot${isSel ? " sel" : ""}`
        + `${entry.hole && !sock ? " hole" : ""}${sock ? " socketed" : ""}" `
        + `data-lap-slot="${index}" aria-label="Espaço ${index + 1}: ${face}" `
        + `style="top:${top}%">${faceHtml}</button>`;
    }).join("");
    let detailHtml = "";
    if (slot.letter && lapState.tab !== "ver") {
      const divergentColor = slotDivergentColor(slot);
      detailHtml = `<h3>Potência ${potencyGlyph(slot.letter)} ${potencyShapeName(slot.letter)} — ${color.label} `
        + `${CRYSTAL_QUALITY_LABEL[crystal.quality]}`
        + (divergentColor
          ? ` · divergente ${CRYSTAL_COLORS[divergentColor].label} (50% mais forte)` : "")
        + `</h3>`
        // Remoção na ordem que deixa o cristal mais forte:
        // purificar primeiro (as outras ganham +5 a +10 pontos),
        // perfurar depois (a parte sai já mais forte). Remoção
        // leva tempo por qualidade e o cristal fica ocupado.
        + `<div class="lap-actions">`
        + (lapState.tab === "purificar" ? lapArmedButton("purify",
          `✨ Purificar cristal (${fmtRemaining(LAPIDATION_REMOVAL_MS[crystal.quality])}): tira esta potência e ela some pra sempre, as outras ganham o mesmo tanto sorteado, de +5 a +10 pontos, e o cristal fica sem esse slot (${lapCostText("purificacao", crystal.quality)})`,
          !can.ok || !lapAffordable("purificacao", crystal.quality)) : "")
        + (lapState.tab === "perfurar" ? lapArmedButton("perforate",
          `⛏️ Perfurar cristal (${fmtRemaining(LAPIDATION_REMOVAL_MS[crystal.quality])}): tira esta potência (a parte fica guardada na aba Partes removidas) e o cristal fica sem esse slot (a parte vira pérola na aba Partes) (${lapCostText("perfuracao", crystal.quality)})`,
          !can.ok || !lapAffordable("perfuracao", crystal.quality)) : "")
        + `</div>`;
    } else if (socketed) {
      const letter = pearlLetter(socketed);
      detailHtml = `<h3>Aqui está encaixada: ${escapeHtml(lapItemLabel(socketed, slot.hole === "-" ? "gema" : "perola"))}</h3>`
        + `<p>Engaste é definitivo: ela não volta pro estoque. Pra liberar o furo, só quebrando — a peça e a potência dela se perdem.</p>`
        + `<div class="lap-actions">`
        + lapArmedButton("break-socket",
            `💥 Quebrar ${slot.hole === "-" ? "a gema" : "a pérola"} engastada (perde a peça e a potência, e o espaço some)`,
            !can.ok)
        + `</div>`;
    } else if (slot.hole) {
      const isPearlSlot = slot.hole === "o";
      const stock = isPearlSlot ? freePearls : gems;
      detailHtml = `<h3>${isPearlSlot ? "Furo redondo vazio — aqui encaixa uma pérola" : "Espaço antigo vazio — aqui encaixa uma gema antiga (não se cria gema nova)"}</h3>`
        + (stock.length
          ? `<div class="lap-stock">${stock.map(item =>
              `<button type="button" class="lap-action" data-lap-socket="${escapeHtml(item.uid || "")}" `
              + `${can.ok && item.uid ? "" : "disabled"}>${lapState.armed === `socket:${item.uid}` ? "⚠️ Confirmar? " : ""}${item.novo ? "❗ Novo — " : ""}Encaixar aqui: ${escapeHtml(lapItemLabel(item, isPearlSlot ? "perola" : "gema"))}`
              + ` (grátis, definitivo)</button>`).join("")}</div>`
          + `<p>⚠️ Engastar é definitivo: depois não dá pra tirar de volta — pra liberar o furo, só quebrando a peça e perdendo a potência dela.</p>`
          : `<p>Você ainda não tem ${isPearlSlot ? "pérola" : "gema"} pra encaixar aqui. `
            + `${isPearlSlot ? "Transforme uma parte removida em pérola na aba 🧩 Partes removidas." : "Gema não se cria mais: só gema antiga do seu estoque encaixa aqui."}</p>`);
    }
    // Detalhe redesenhado (Ygor 2026-12-28): título sem emoji,
    // nome dado/campo de nomear em cima do desenho, desenho
    // ocupando a areazinha, potências iguais agrupadas com a
    // porcentagem somada e uma descrição só. Livre escolhe o
    // contexto pelos ícones; equipado mostra só o contexto do dono.
    const cap = text => text ? text[0].toLocaleUpperCase("pt-BR") + text.slice(1) : text;
    const detailTitle = `${cap(color.label)} ${cap(CRYSTAL_QUALITY_LABEL[crystal.quality])}`
      + (slots.some(entry => slotDivergentColor(entry)) ? " Divergente" : "");
    const detailContext = crystal.hostContext || lapState.detailContext || "mech";
    const effBySlot = new Map();
    try {
      for (const entry of effectivePotencies(crystal))
        if (entry && typeof entry === "object") effBySlot.set(entry.slotIndex, entry);
    } catch { /* força é detalhe da linha */ }
    const potencyGroups = [];
    const groupByKey = new Map();
    slots.forEach((entry, index) => {
      const sock = lapSlotSocketed(entry);
      const eff = effBySlot.get(index);
      let group;
      if (entry.letter) {
        const divergentColor = slotDivergentColor(entry);
        const itemColor = eff?.color || divergentColor || crystal.color;
        const key = `natural|${itemColor}|${entry.letter}`;
        group = groupByKey.get(key);
        if (!group) {
          group = { key, indices: [], pct: 0, color: itemColor,
            quality: crystal.quality, letter: entry.letter,
            icon: divergentColor
              ? potencyIconSvg(entry.letter,
                  CRYSTAL_COLORS[divergentColor].hex, 38, color.hex)
              : potencyIconSvg(entry.letter, color.hex, 38) };
          groupByKey.set(key, group); potencyGroups.push(group);
        }
      } else if (sock) {
        const letter = pearlLetter(sock);
        const key = `socket|${sock.kind}|${sock.color}|${letter}`;
        group = groupByKey.get(key);
        if (!group) {
          group = { key, indices: [], pct: 0, color: sock.color,
            quality: sock.quality, letter,
            icon: socketedItemSvg(sock, { size: 38 }) };
          groupByKey.set(key, group); potencyGroups.push(group);
        }
      } else {
        group = { key: `hole|${index}`, indices: [], pct: null,
          hole: entry.hole,
          icon: `<span class="lap-potency-hole">${entry.hole === "o" ? "○" : "—"}</span>` };
        potencyGroups.push(group);
      }
      group.indices.push(index);
      if (group.pct != null) group.pct += Number(eff?.pct) || 0;
    });
    const contextButtons = crystal.hostContext ? "" : `
      <div class="lap-contexts" role="group" aria-label="Ver efeito onde">
        ${[["mech", catIcon("mecha","20px"), "Mecha"], ["ranged", catIcon("tiro","20px"), "Tiro"],
           ["melee", catIcon("melee","20px"), "Branca"]].map(([context, ico, label]) =>
          `<button type="button" class="lap-context${detailContext === context ? " sel" : ""}" `
          + `data-lap-detail-context="${context}" aria-pressed="${detailContext === context}" `
          + `title="Ver no ${label.toLocaleLowerCase("pt-BR")}">${ico}<span>${label}</span></button>`).join("")}
      </div>`;
    const potencyListHtml = contextButtons + `<div class="lap-potency-list">`
      + potencyGroups.map(group => {
          const selected = group.indices.includes(lapState.slot);
          const slotIndex = selected ? lapState.slot : group.indices[0];
          const fx = group.hole
            ? `<span class="lap-potency-fx">${group.hole === "o"
                ? "Aqui encaixa uma pérola." : "Aqui encaixa uma gema antiga."}</span>`
            : `<b class="lap-potency-pct">${formatPotencyPct(group.pct)}%</b>`
              + `<span class="lap-potency-fx">${escapeHtml(potencyText(
                  group.color, group.letter, detailContext,
                  group.quality, group.pct))}</span>`;
          return `<button type="button" class="lap-potency-row${selected ? " sel" : ""}" `
            + `data-lap-slot="${slotIndex}" data-lap-slot-group="${group.indices.join(",")}" `
            + `aria-pressed="${selected}">`
            + `<span class="lap-potency-ico">${group.icon}</span>`
            + `<span class="lap-potency-main">${fx}</span></button>`;
        }).join("")
      + `</div>`
      + `<p class="lap-color-focus"><b>${escapeHtml(cap(color.label))}:</b> `
      + `${escapeHtml(color.focus)}.</p>`;
    const renameHtml = `<div class="lap-rename lap-rename-top">
      <input id="lap-name-input" class="crystal-name-input" maxlength="40"
        placeholder="Nomear cristal…" value="${escapeHtml(crystal.name || "")}"
        aria-label="Nome deste cristal">
      <button type="button" class="lap-rename-btn" data-lap="rename"
        ${vault.mat >= CRYSTAL_RENAME_COST ? "" : "disabled"}
        title="Nomear cristal">🏷️ ${CRYSTAL_RENAME_COST} Mat</button>
    </div>`;
    stageHtml = `
    <div class="lap-arena" style="--lap-glow:${color.hex}">
      <div class="lap-pedestal">
        ${renameHtml}
        <div class="lap-ring" aria-hidden="true"></div>
        <div class="lap-stage" data-crystal-3d="${escapeHtml(crystal.uid)}">
          <div class="lap-crystal-3d">${crystalSvg(crystal, { width: 190, selectedSlots: selectedGroupIndices })}</div>
          ${slotButtons}
        </div>
        <div class="lap-shadow" aria-hidden="true"></div>
        <div class="lap-crystal-name">${escapeHtml(detailTitle)}</div>
        <div class="lap-crystal-sub">${escapeHtml(crystalModsText(crystal))}`
      + `${crystal.hostLabel ? ` • ${escapeHtml(crystal.hostLabel)} — melhorar trava o dono até terminar` : ""}`
      + `${polished ? " • ✨ polido (sem mudar mais nada)" : ""}</div>
      </div>
      <div class="lap-potency-col">
    ${potencyListHtml}
      </div>
      <div class="lap-dock${can.ok && !detailHtml && lapState.tab !== "polir" ? " hide" : ""}">
    ${can.ok ? "" : `<div class="lap-warn">${escapeHtml(can.reason)}</div>`}
    <div class="lap-detail">${detailHtml}</div>
    ${lapState.tab === "polir" ? `<div class="lap-crystal-actions">
      ${lapArmedButton("polish",
        `✨ Polir cristal: potências 30% mais fortes, mas depois disso não dá pra mudar mais nada nele (${lapCostText("polimento", crystal.quality)})`,
        !can.ok || polished || !lapAffordable("polimento", crystal.quality))}
    </div>` : ""}
      </div>
    </div>`;
  }

  // Juntar/misturar (Ygor 2026-12-26): clicou num cristal, a lista
  // só mostra quem combina com ele; a bandeja mostra os 3 espaços e
  // a prévia do que sai antes de confirmar.
  const fuseSelected = [...lapState.fuseSel]
    .map(uid => allAvailable.find(c => c.uid === uid)).filter(Boolean);
  // Busca pelo resultado desejado (Ygor 2026-12-26): digitou
  // "verde" na fusão, a lista mostra azuis e amarelos; digitou
  // "Obsidiana" na junção, mostra as quentes — e clicando numa
  // peça, só sobra quem fecha aquele resultado. Busca sem cor/
  // qualidade (nome, potência) filtra os combináveis do jeito comum.
  const fusePath = lapState.fuseCount === 2 ? "tinta" : null;
  const fusePool = lapState.fuseQuality
    ? allAvailable.filter(c => c.quality === lapState.fuseQuality) : [];
  const fuseDesired = lapState.fuseMode && lapState.fuseQuality
    ? parseFusionDesired(lapState.query, fusePath) : null;
  const fuseCandidates = lapState.fuseMode && lapState.fuseQuality
    ? fusionCandidatesForResult(fuseSelected, fusePool,
        fusePath, fuseDesired)
        .filter(c => fuseDesired || !lapState.query.trim()
          || crystalMatchesSearch(c, lapState.query))
    : [];
  const fuseCandidateUids = new Set(fuseCandidates.map(c => c.uid));
  // Fusão/Junção (Ygor 2026-12-26): peça que não combina some da
  // lista de verdade — não fica desabilitada. A lista visível sai
  // de allAvailable (sem a busca antiga filtrando candidato pra
  // fora nem escondendo escolhido), mantendo a ordem escolhida:
  // só os já escolhidos (pra poder tirar) + quem combina com eles.
  // Com 2 escolhidos na junção, sobra só a terceira opção que
  // fecha a combinação (ex.: azul+roxo → quem fecha as frias;
  // azul+azul subindo → outro azul); na fusão de 2, idem.
  const fuseVisibleItems = lapState.fuseMode
    ? (lapState.fuseQuality
      ? sortCrystals(allAvailable
          .filter(i => i.quality === lapState.fuseQuality
            && (lapState.fuseSel.has(i.uid)
              || fuseCandidateUids.has(i.uid))), lapState.sort)
          .map(c => allAvailable.find(e => e.uid === c.uid) || c)
      : [])
    : items;
  const fuseTarget = lapState.fuseCount || 2;
  const fusePreview = lapState.fuseQuality
      && fuseSelected.length === fuseTarget
    ? fusionPreview(fuseSelected, fusePath) : null;
  const fuseOutcomes = lapState.fuseMode && lapState.fuseQuality
      && fuseSelected.length < fuseTarget
    ? fusionOutcomes(fuseSelected, fusePool, fusePath) : [];
  const fuseQuality = fuseSelected[0]?.quality || null;
  const fuseTraySlot = index => {
    const picked = fuseSelected[index];
    return picked
      ? `<button type="button" class="lap-fuse-slot filled" data-lap-crystal="${escapeHtml(picked.uid)}" `
        + `title="Toque pra tirar da bandeja"><span class="crystal-mini">`
        + `${crystalSvg(picked, { width: 34, selected: true })}</span>`
        + `<b>${escapeHtml(crystalGridLabel(picked))}</b><span>✕ tirar</span></button>`
      : `<button type="button" class="lap-fuse-slot empty" data-lap-fuse-slot="${index}">`
        + `<b>${index + 1}º cristal</b><span>tocar pra escolher</span></button>`;
  };
  const fuseResultHtml = fusePreview?.ok
    ? `<div class="lap-fuse-result"><span class="crystal-mini">`
      + `${crystalSvg({ color: fusePreview.color, quality: fusePreview.quality,
          potencies: ["a", "b", "c", "d", "e"].slice(0,
            fusePreview.quality === "aspero" ? 3 : fusePreview.quality === "perfeito" ? 4 : 5),
          revealed: true }, { width: 52 })}</span>`
      + `<span class="lap-fuse-result-main"><b>Sai: ${escapeHtml(fusePreview.label)}</b>`
      + `<span>potências puxam pras dos escolhidos`
      + `${fusePreview.kind === "subir" ? "" : " · 5% de chance de nascer divergente"}</span></span></div>`
    : `<div class="lap-fuse-result empty"><b>${fuseSelected.length
        ? "Pode sair:" : "O que pode sair:"}</b>`
      + (fuseOutcomes.length
        ? `<span class="lap-fuse-outcomes">${fuseOutcomes.map(o =>
            `<button type="button" class="lap-fuse-chip" data-lap-desired="${escapeHtml(o.label)}" `
            + `title="Buscar só os ingredientes pra criar ${escapeHtml(o.label)}">`
            + `${CRYSTAL_COLORS[o.color].emoji} ${escapeHtml(o.label)}</button>`).join("")}</span>`
        : `<span>nenhuma combinação com o que você tem — tente outra função</span>`)
      + `</div>`;

  // Resultado da fusão em destaque (Ygor 2026-12-26): terminou de
  // juntar/misturar, o cristal concluído aparece grande, com as
  // potências e a comparação com os 3 consumidos.
  const fr = lapState.fuseResult;
  const fuseDoneHtml = fr?.crystal ? (() => {
    const done = fr.crystal;
    const parents = fr.consumedCrystals || [];
    const parentLetters = parents.map(c =>
      (c.slots || []).map(slot => slot.letter).filter(Boolean));
    const inParents = letter =>
      parentLetters.filter(letters => letters.includes(letter)).length;
    const pctOf = slot => Math.round(
      (slot.pct || { aspero: 10, perfeito: 20, rutilado: 30 }[done.quality] || 0)
      * (slotDivergentColor(slot) ? 1.5 : 1) * 10) / 10;
    const potencyRows = (done.slots || []).filter(slot => slot.letter).map(slot => {
      const letter = slot.letter;
      const divergentColor = slotDivergentColor(slot);
      const n = inParents(letter);
      return `<div class="lap-potency"><span>${potencyGlyph(letter)} ${potencyShapeName(letter)}`
        + `${divergentColor ? ` · divergente ${CRYSTAL_COLORS[divergentColor].label}` : ""}</span>`
        + `<b>${String(pctOf(slot).toFixed(1)).replace(".", ",")}%${divergentColor ? " · 🧬 herdada do pai" : n >= 2 ? ` · 🧬 herdada de ${n} dos ${parents.length}` : n === 1 ? ` · veio de 1 dos ${parents.length}` : " · ✨ novidade"}</b></div>`;
    }).join("");
    const parentCards = parents.map(c =>
      `<div class="lap-fuse-parent"><span class="crystal-mini">`
      + `${crystalSvg(c, { width: 40, selected: true })}</span>`
      + `<b>${escapeHtml(crystalLabel(c))}</b>`
      + `<span>${escapeHtml(crystalPotenciesText(c))}</span></div>`).join("");
    return `<section class="lap-section lap-fuse-done" aria-live="polite">
      <h3>🎉 Cristal pronto: ${escapeHtml(crystalLabel(done))}</h3>
      <div class="lap-fuse-done-grid">
        <div class="lap-fuse-done-stage" style="--lap-glow:${CRYSTAL_COLORS[done.color].hex}">
          ${crystalSvg(done, { width: 190 })}
          <div class="lap-crystal-name">${escapeHtml(crystalLabel(done))}</div>
          <div class="lap-crystal-sub">${escapeHtml(crystalPotenciesText(done))}</div>
        </div>
        <div>
          <p>Os ${parents.length} viraram este. Potências dele:</p>
          ${potencyRows}
          <p>Comparando com os ${parents.length} que entraram:</p>
          <div class="lap-fuse-parents">${parentCards}</div>
          <button type="button" class="lap-action" data-lap="fuse-result-close">✔️ Beleza, ver o cristal</button>
        </div>
      </div>
    </section>`;
  })() : "";
  // Combinação (Ygor 2026-12-28): um nome só. Clicou, escolhe
  // combinar 2 ou 3, depois a qualidade, e aí a grade mostra só
  // os cristais disponíveis pra usar. Sem textão.
  const fuseQualities = lapState.fuseCount === 3
    ? ["aspero", "perfeito"] : CRYSTAL_QUALITIES;
  // Combinar exige cilindro que alcance a qualidade; se já há
  // trabalho executando e há vaga na fila por piloto, a
  // combinação espera na fila em vez de travar.
  const fuseCylinder = lapState.fuseQuality
    ? fusionCylinderAvailability(vault, lapState.fuseQuality) : null;
  const fuseSlot = lapidationQueueSlot(vault);
  const fuseSufficient = lapState.fuseQuality && (vault.fusionCylinders || [])
    .some(c => CRYSTAL_QUALITIES.indexOf(c.quality)
      >= CRYSTAL_QUALITIES.indexOf(lapState.fuseQuality));
  const fuseWillWait = !!(fuseCylinder && !fuseCylinder.ok && fuseSufficient);
  const fuseBlocked = fuseWillWait && !fuseSlot.ok ? fuseSlot
    : fuseCylinder && !fuseCylinder.ok && !fuseSufficient ? fuseCylinder : null;
  const fuseHtml = lapState.fuseMode ? `
    <section class="lap-section lap-fuse">
      <div class="lap-fuse-head">
        <h3>🧬 Combinação</h3>
        <span>${!lapState.fuseCount ? "quantos cristais quer combinar?"
          : !lapState.fuseQuality ? "qual qualidade quer usar?"
          : `escolha ${fuseTarget} cristais na grade`}</span>
        <button type="button" class="lap-fuse-back"
          data-lap-tab="ver">✕ Voltar</button>
      </div>
      <div class="lap-combine-steps" role="group" aria-label="Quantos cristais combinar">
        ${[2, 3].map(count => `<button type="button" class="lap-sort${lapState.fuseCount === count ? " sel" : ""}" data-lap-combine-count="${count}">Combinar ${count}</button>`).join("")}
      </div>
      ${lapState.fuseCount ? `<div class="lap-combine-steps" role="group" aria-label="Qualidade dos cristais">
        ${fuseQualities.map(quality => `<button type="button" class="lap-sort${lapState.fuseQuality === quality ? " sel" : ""}" data-lap-combine-quality="${quality}">${CRYSTAL_QUALITY_LABEL[quality]}</button>`).join("")}
      </div>` : ""}
      ${lapState.fuseQuality ? `
      <div class="lap-fuse-tray">
        ${Array.from({ length: fuseTarget }, (_, i) => i).map(fuseTraySlot).join('<span class="lap-fuse-plus">+</span>')}
      </div>
      <div class="lap-fuse-arrow" aria-hidden="true">⬇</div>
      ${fuseResultHtml}
      ${fuseBlocked
        ? `<div class="lap-warn">${cylinderIconSvg(15)} ${escapeHtml(fuseBlocked.reason)}</div>` : ""}
      ${fuseWillWait && fuseSlot.ok
        ? `<div class="lap-warn">⏳ Cilindro ocupado/fabricando: esta combinação espera na fila dele e começa sozinha quando liberar (esperando = pilotos − 1).</div>` : ""}
      ${lapArmedButton("fuse",
        fusePreview?.ok
          ? `Combinar os ${fuseTarget} no cilindro e criar ${fusePreview.label} (${fmtRemaining(fusionCombineMs(fuseQuality, fuseTarget))}, ${lapCostText("fusao", fuseQuality)})`
          : `Escolha ${fuseTarget} cristais que combinam (${fuseSelected.length}/${fuseTarget})`,
        !fusePreview?.ok || !lapAffordable("fusao", fuseQuality)
          || !!fuseBlocked)}` : ""}
    </section>` : "";

  // Aba de partes removidas (Ygor 2026-12-26): potência tirada do
  // cristal fica guardada como fragmento; aqui ela vira só pérola
  // (2027-01-02, sem criação de gemas), herdando cor/qualidade/forma.
  const fragments = Array.isArray(vault.crystalFragments)
    ? vault.crystalFragments : [];
  const fragOrigin = { perfuracao: "saiu perfurando",
    purificacao: "saiu purificando (antes da regra nova)",
    refino: "saiu refinando (antes da regra nova)" };
  const fragmentsHtml = `
    <section class="lap-section lap-fragments">
      <h3>🧩 Partes removidas — ${fragments.length} guardada${fragments.length === 1 ? "" : "s"}</h3>
      <p>Quando você <b>perfura</b> um cristal, a potência que sai fica guardada
      aqui como uma parte dele, com a força que ela tinha. Transforme cada
      parte em <b>pérola</b> redondinha (encaixa no berloque e em furo antigo),
      mantendo a
      cor, a qualidade, a forma e a força dela. Potência purificada some
      pra sempre e não aparece aqui.</p>
      ${fragments.length ? `<div class="lap-frag-grid">${fragments.map(frag => {
        const cost = lapCost("transformarParte", frag.quality);
        const affordable = lapAffordable("transformarParte", frag.quality);
        return `<div class="lap-frag-card">
          <div class="lap-frag-previews">
            <span>${socketedItemSvg({ ...frag, kind: "perola" }, { size: 64 })}<small>pérola</small></span>
          </div>
          <b>${frag.novo ? "❗ Novo — " : ""}${escapeHtml(CRYSTAL_COLORS[frag.color]?.label || frag.color)} `
          + `${escapeHtml(CRYSTAL_QUALITY_LABEL[frag.quality] || frag.quality)} · `
          + `potência ${potencyGlyph(frag.letter)} ${potencyShapeName(frag.letter)}</b>
          <span>${escapeHtml(fragOrigin[frag.origin] || "parte guardada")}`
          + ` · vale ${Math.round(({ aspero: 10, perfeito: 20, rutilado: 30 }[frag.quality] || 0) * (frag.powerMult || 1) * 10) / 10}%</span>
          <div class="lap-frag-actions">
            <button type="button" class="lap-action" data-lap-fragment-perola="${escapeHtml(frag.uid)}" ${affordable ? "" : "disabled"}>⚪ Virar pérola (${cost} Mat)</button>
          </div>
        </div>`;
      }).join("")}</div>`
      : `<div class="lap-empty">Nenhuma parte guardada ainda.<br>`
        + `Perfure uma potência de um cristal `
        + `e a parte que sair aparece aqui pra virar pérola.</div>`}
    </section>`;

  const roughStock = listRoughAccelerators(vault);
  const roughButton = target => `<button type="button" class="lap-action" `
    + `data-rough-target="${escapeHtml(target)}" ${roughStock.length ? "" : "disabled"}>`
    + `💎 Áspero sem modificação -${ROUGH_ACCELERATE_MS / 60000}min (${roughStock.length})</button>`;
  const lapJobs = vault.lapidationJobs || [];
  const lapJobsHtml = lapJobs.length ? `
    <section class="lap-section lap-jobs">
      <h3>⏳ Trabalho de cristal em andamento</h3>
      ${lapJobs.map(job => {
        const busy = allAvailable.find(c => c.uid === job.crystalUid)
          || vault.crystalItems.find(c => c.uid === job.crystalUid);
        const actionLabel = { purificacao: "✨ Purificando",
          perfuracao: "⛏️ Perfurando", polimento: "✨ Polindo",
          encaixe: "💎 Encaixando", "quebra-engaste": "💥 Quebrando engaste"
        }[job.action] || "🛠️ Melhorando";
        return `<div class="lap-job">${busy ? crystalWorkBoxHtml([busy], !job.waiting) : ""}<span>${actionLabel} `
          + `${escapeHtml(busy ? crystalLabel(busy) : "cristal")} — `
          + (job.waiting
            ? `⏳ esperando na fila (começa sozinho quando o trabalho atual terminar). `
            : `faltam ${fmtRemaining(job.readyAt - Date.now())}. `)
          + (job.host
            ? `🔒 ${job.host.type === "mech" ? (MECHS[job.host.mechType]?.name || job.host.mechType) : (Wep.WEAPONS[job.host.weaponId]?.name || "arma")} travado até terminar.</span>`
            : `Ele fica ocupado até terminar.</span>`)
          + (job.waiting ? "" :
            `<button type="button" class="lap-action" data-lap-job-accelerate="${escapeHtml(job.uid)}" `
            + `${vault.mat >= LAPIDATION_ACCELERATE_MAT ? "" : "disabled"}>⏩ Acelerar 1h (${LAPIDATION_ACCELERATE_MAT} Mat)</button>`
            + roughButton(`remocao:${job.uid}`)) + `</div>`;
      }).join("")}
    </section>` : "";

  // Cilindros de fusão: permanentes, 1 combinação por vez, só a
  // qualidade deles ou inferior. Fabricar novo: escolher
  // qualidade, 2 biomas (1000 de material de cada) e 6 cristais
  // da qualidade; mais 3000 Mat genérico (5000 materiais no
  // total), 6h de fabricação.
  const cylinders = vault.fusionCylinders || [];
  const cylCost = FUSION_CYLINDER_COST;
  for (const uid of [...lapState.cylSel])
    if (!allAvailable.some(c => c.uid === uid
        && c.quality === lapState.cylQuality)) lapState.cylSel.delete(uid);
  const cylCandidates = lapState.cylQuality
    ? allAvailable.filter(c => !equippedUids.has(c.uid)
        && c.quality === lapState.cylQuality
        && c.revealed !== false
        && !c.slots.some(slot => slot.socketed)) : [];
  const cylBiomeEntries = Object.entries(BIOMES).map(([biome, info]) => ({
    biome, name: info.nome,
    amount: Math.floor(Number(vault.biomeMat?.[biome]) || 0)
  }));
  const cylReady = lapState.cylQuality
    && lapState.cylBiomes.size === cylCost.biomeCount
    && lapState.cylSel.size === cylCost.crystals
    && vault.mat >= cylCost.genericMat;
  const cylindersHtml = `
    <section class="lap-section lap-cylinders">
      <h3>${cylinderIconSvg(20)} Cilindros de fusão — ${cylinders.length}</h3>
      <p>Combinar exige um cilindro que alcance a qualidade, só a dele ou inferior. `
      + `O cilindro é permanente e cada um faz a sua combinação em paralelo. `
      + `Esperando na fila: até ${Math.max(0, unlockedPilotCount(vault) - 1)} (pilotos − 1).</p>
      ${(vault.fusionQueue || []).map(job =>
        `<div class="lap-job">${crystalWorkBoxHtml(job.ingredients, false)}<span>🧬 Combinação de ${job.ingredients.length} cristais `
        + `${CRYSTAL_QUALITY_LABEL[job.ingredientQuality]}s — ⏳ esperando na fila `
        + `(começa sozinha quando liberar, leva ${fmtRemaining(job.durationMs || fusionCombineMs(job.ingredientQuality, job.ingredients.length))})</span></div>`).join("")}
      ${cylinders.length ? cylinders.map(cylinder => {
        const status = fusionCylinderStatus(cylinder);
        const timerAt = status === "fabricando" ? cylinder.readyAt
          : status === "ocupado" ? cylinder.job.readyAt : null;
        const statusText = status === "livre" ? "✅ livre"
          : status === "na-fila"
            ? "⏳ esperando na fila (começa sozinho quando liberar)"
          : status === "fabricando"
            ? `🛠️ fabricando — faltam ${fmtRemaining(timerAt - Date.now())}`
            : `🧬 ocupado combinando ${cylinder.job.ingredients.length} cristais `
              + `${CRYSTAL_QUALITY_LABEL[cylinder.job.ingredientQuality]}s — faltam ${fmtRemaining(timerAt - Date.now())}`;
        return `<div class="lap-job">`
          + (status === "ocupado" ? crystalWorkBoxHtml(cylinder.job.ingredients) : "")
          + `<span>${cylinderIconSvg()} Cilindro até `
          + `${CRYSTAL_QUALITY_LABEL[cylinder.quality]} — ${statusText}</span>`
          + (timerAt ? `<button type="button" class="lap-action" `
            + `data-cyl-accelerate="${escapeHtml(cylinder.uid)}" `
            + `${vault.mat >= LAPIDATION_ACCELERATE_MAT ? "" : "disabled"}>`
            + `⏩ Acelerar 1h (${LAPIDATION_ACCELERATE_MAT} Mat)</button>`
            + roughButton(`cilindro:${cylinder.uid}`) : "")
          + `</div>`;
      }).join("") : `<div class="lap-empty">Nenhum cilindro ainda — sem cilindro não dá pra combinar. Fabrique o primeiro abaixo.</div>`}
      <button type="button" class="lap-action" data-cyl-build-open="1">${cylinderIconSvg(15)} Fabricar cilindro novo — ${fmtRemaining(FUSION_CYLINDER_BUILD_MS)}</button>
      ${lapState.cylBuildOpen ? `<div class="ov cyl-build-ov"><div class="box">
      <h3>${cylinderIconSvg(20)} Fabricar cilindro novo — ${fmtRemaining(FUSION_CYLINDER_BUILD_MS)}</h3>
      <p>Custa ${cylCost.totalMaterials} materiais (${cylCost.genericMat} Mat genérico `
      + `+ ${cylCost.biomeMatEach} de um bioma + ${cylCost.biomeMatEach} de outro bioma) `
      + `e ${cylCost.crystals} cristais da qualidade do cilindro, consumidos na hora.</p>
      <div class="lap-combine-steps" role="group" aria-label="Qualidade do cilindro">
        ${CRYSTAL_QUALITIES.map(quality => `<button type="button" class="lap-sort${lapState.cylQuality === quality ? " sel" : ""}" data-cyl-quality="${quality}">Até ${CRYSTAL_QUALITY_LABEL[quality]}</button>`).join("")}
      </div>
      ${lapState.cylQuality ? `
      <p>Escolha ${cylCost.biomeCount} biomas (${lapState.cylBiomes.size}/${cylCost.biomeCount}) — ${cylCost.biomeMatEach} de material de cada:</p>
      <div class="lap-cyl-biomes">
        ${cylBiomeEntries.map(entry => {
          const selected = lapState.cylBiomes.has(entry.biome);
          const disabled = !selected && (entry.amount < cylCost.biomeMatEach
            || lapState.cylBiomes.size >= cylCost.biomeCount);
          return `<button type="button" class="lap-sort${selected ? " sel" : ""}" `
            + `data-cyl-biome="${escapeHtml(entry.biome)}" ${disabled ? "disabled" : ""}>`
            + `${selected ? "✓ " : ""}${escapeHtml(entry.name)} — tem ${entry.amount}</button>`;
        }).join("")}
      </div>
      <p>Escolha ${cylCost.crystals} cristais ${CRYSTAL_QUALITY_LABEL[lapState.cylQuality]}s pra consumir (${lapState.cylSel.size}/${cylCost.crystals}):</p>
      <div class="lap-cyl-crystals">
        ${cylCandidates.length ? cylCandidates.map(item => {
          const selected = lapState.cylSel.has(item.uid);
          const disabled = !selected && lapState.cylSel.size >= cylCost.crystals;
          return `<button type="button" class="lap-sort${selected ? " sel" : ""}" `
            + `data-cyl-crystal="${escapeHtml(item.uid)}" ${disabled ? "disabled" : ""}>`
            + `${selected ? "✓ " : ""}${escapeHtml(crystalLabel(item))} — ${escapeHtml(crystalModsText(item))}</button>`;
        }).join("") : `<span>Nenhum cristal ${CRYSTAL_QUALITY_LABEL[lapState.cylQuality]} disponível pra consumir.</span>`}
      </div>
      ${lapArmedButton("cyl-build",
        `Fabricar cilindro até ${CRYSTAL_QUALITY_LABEL[lapState.cylQuality]} `
        + `(${cylCost.genericMat} Mat + ${cylCost.biomeMatEach}+${cylCost.biomeMatEach} de bioma `
        + `+ ${cylCost.crystals} cristais, ${fmtRemaining(FUSION_CYLINDER_BUILD_MS)})`,
        !cylReady)}` : ""}
      <div class="menu-foot"><button type="button" class="menu-foot-close" data-cyl-build-close="1">Fechar</button></div>
      </div></div>` : ""}
    </section>`;

  // Escolha do áspero que vai ser gasto na fila tocada.
  const roughPickerHtml = lapState.roughTarget && roughStock.length ? `
    <section class="lap-section lap-rough-picker">
      <h3>💎 Gastar áspero sem modificação — adianta ${ROUGH_ACCELERATE_MS / 60000}min</h3>
      <div class="lap-stock">
        ${roughStock.map(item => `<button type="button" class="lap-action" `
          + `data-rough-use="${escapeHtml(item.uid)}">Gastar ${escapeHtml(crystalLabel(item))} `
          + `— ${escapeHtml(crystalPotenciesText(item))}</button>`).join("")}
      </div>
      <button type="button" class="lap-action" data-rough-cancel="1">✕ Não gastar</button>
    </section>` : "";

  body.innerHTML = `
    <div class="lap-head">
      <span class="res-chip">📦 <b>${vault.mat}</b> Mat</span>
      <span class="res-chip">🪨 <b>${biomeMatTotal(vault.biomeMat)}</b> material de bioma</span>
      <span class="res-chip">${cylinderIconSvg(15)} <b>${cylinders.length}</b> cilindros</span>
      <span class="res-chip">💎 <b>${allAvailable.length}</b> disponíveis</span>
      <span class="res-chip">⚪ <b>${pearls.length}</b> pérolas</span>
      <span class="res-chip">■ <b>${gems.length}</b> gemas</span>
      <span class="res-chip">🧩 <b>${fragments.length}</b> partes</span>
    </div>
    <div class="lap-tabs" role="tablist" aria-label="Lapidação">
      ${[["ver", "💎 Ver cristais"], ["purificar", "✨ Purificar cristais"],
        ["perfurar", "⛏️ Perfurar cristais"], ["combinar", "🧬 Combinar cristais"],
        ["polir", "✨ Polir cristais"],
        ["partes", `🧩 Partes removidas (${fragments.length})`]]
        .map(([tab, label]) => `<button type="button" role="tab" class="lap-tab${lapState.tab === tab ? " sel" : ""}" data-lap-tab="${tab}">${label}</button>`).join("")}
    </div>
    <div class="lap-warn">Cristal equipado aparece com o dono dele: `
    + `melhorar trava o mecha/arma até o trabalho terminar.</div>
    <div class="lap-msg-slot">${lapState.msg ? `<div class="lap-msg" aria-live="polite">${escapeHtml(lapState.msg)}</div>` : ""}</div>
    ${lapJobsHtml}
    ${roughPickerHtml}
    ${lapState.tab === "combinar" ? cylindersHtml : ""}
    ${lapState.tab === "partes" ? fragmentsHtml : `
    ${fuseHtml}
    ${lapState.fuseMode && !lapState.fuseGradeOpen ? "" : `
    <div class="lap-grid${lapState.fuseMode ? " lap-grid-fuse" : ""}">
      <div class="lap-list-col">
        <input id="lap-search" type="search" placeholder="${lapState.fuseMode
          ? "🎯 O que você quer criar? (verde, Obsidiana, azul perfeito…)"
          : "🔎 Buscar cristal (nome, cor, potência…)"}"
          aria-label="${lapState.fuseMode ? "Buscar pelo cristal que você quer criar" : "Buscar cristal"}" value="${escapeHtml(lapState.query)}">
        <div class="lap-sorts" role="group" aria-label="Organizar cristais">
          ${LAP_SORTS.map(([value, label]) => {
            const text = value === "cor"
              ? `Por cor${lapState.colorFilter
                  ? `: ${CRYSTAL_COLORS[lapState.colorFilter].label}` : ""} ▾`
              : value === "qualidade"
                ? `Por qualidade${lapState.qualityFilter
                    ? `: ${CRYSTAL_QUALITY_LABEL[lapState.qualityFilter]}` : ""} ▾`
                : label;
            return `<button type="button" class="lap-sort${lapState.sort === value ? " sel" : ""}" `
              + `data-lap-sort="${value}"`
              + `${value === "cor"
                  ? ` aria-haspopup="listbox" aria-expanded="${lapState.colorMenuOpen}"`
                  : value === "qualidade"
                    ? ` aria-haspopup="listbox" aria-expanded="${lapState.qualityMenuOpen}"` : ""}`
              + `>${escapeHtml(text)}</button>`;
          }).join("")}
        </div>
        <div class="filter-bar">
          <select id="lap-letter-filter" aria-label="Filtrar por forma">
            <option value="">⬟ Todas as formas</option>
            ${POTENCY_LETTERS.map(l => `<option value="${l}"${lapState.letterFilter === l ? " selected" : ""}>${potencyGlyph(l)} Forma ${potencyGlyph(l)}</option>`).join("")}
          </select>
          <button type="button" class="filter-toggle${lapState.onlyNew ? " sel" : ""}" data-lap-only-new="1" aria-pressed="${lapState.onlyNew}">❗ Só novos</button>
          ${(lapState.colorFilter || lapState.qualityFilter || lapState.letterFilter || lapState.onlyNew || lapState.query)
            ? `<button type="button" class="filter-toggle" data-lap-clear-filters="1">✕ Limpar filtros</button>` : ""}
        </div>
        ${lapState.colorMenuOpen ? `<div class="lap-color-menu" role="listbox"
            aria-label="Escolher cor do cristal">
          <button type="button" role="option" class="lap-color-option lap-color-all`
            + `${!lapState.colorFilter ? " sel" : ""}" data-lap-color=""
            aria-selected="${!lapState.colorFilter}">
            <span class="lap-color-dot lap-color-dot-all" aria-hidden="true"></span>
            <span>Todas as cores</span>${!lapState.colorFilter ? "<b>✓</b>" : ""}
          </button>
          ${CRYSTAL_COLOR_ORDER.map(color => {
            const info = CRYSTAL_COLORS[color];
            const selected = lapState.colorFilter === color;
            return `<button type="button" role="option" `
              + `class="lap-color-option${selected ? " sel" : ""}" `
              + `data-lap-color="${color}" aria-selected="${selected}">`
              + `<span class="lap-color-dot" style="background:${info.hex}" aria-hidden="true"></span>`
              + `<span>${escapeHtml(info.label)}</span>${selected ? "<b>✓</b>" : ""}</button>`;
          }).join("")}
        </div>` : ""}
        ${lapState.qualityMenuOpen ? `<div class="lap-color-menu lap-quality-menu" role="listbox"
            aria-label="Escolher qualidade do cristal">
          <button type="button" role="option" class="lap-color-option lap-color-all`
            + `${!lapState.qualityFilter ? " sel" : ""}" data-lap-quality=""
            aria-selected="${!lapState.qualityFilter}">
            <span class="lap-color-dot lap-color-dot-all" aria-hidden="true"></span>
            <span>Todas as qualidades</span>${!lapState.qualityFilter ? "<b>✓</b>" : ""}
          </button>
          ${CRYSTAL_QUALITIES.map(quality => {
            const selected = lapState.qualityFilter === quality;
            const info = { aspero: ["#a8a29e", "3 potências · 5,0–15,0%"],
              perfeito: ["#7dd3fc", "4 potências · 15,0–25,0%"],
              rutilado: ["#fbbf24", "5 potências · 25,0–35,0%"] }[quality];
            return `<button type="button" role="option" `
              + `class="lap-color-option${selected ? " sel" : ""}" `
              + `data-lap-quality="${quality}" aria-selected="${selected}">`
              + `<span class="lap-color-dot" style="background:${info[0]}" aria-hidden="true"></span>`
              + `<span>${CRYSTAL_QUALITY_LABEL[quality]} · ${info[1]}</span>${selected ? "<b>✓</b>" : ""}</button>`;
          }).join("")}
        </div>` : ""}
        ${lapState.fuseMode && lapState.fuseQuality ? `<div class="lap-fuse-note">${fuseDesired
          ? `🎯 Querendo criar ${escapeHtml(fuseDesired.label)}: `
            + (fuseSelected.length
              ? "só quem fecha esse resultado com os escolhidos"
              : "só os ingredientes que levam a esse resultado")
            + ` <button type="button" class="lap-desired-clear" data-lap-desired-clear="1">✕ limpar</button>`
          : fuseSelected.length
            ? `Mostrando só quem combina com o${fuseSelected.length > 1 ? "s escolhidos" : " escolhido"}`
            : "Mostrando só quem dá pra combinar"}`
          + ` (${fuseVisibleItems.length} de ${fusePool.length})</div>` : ""}
        <div class="lap-list">
          ${fuseVisibleItems.length ? fuseVisibleItems.map(item => {
            const color = CRYSTAL_COLORS[item.color];
            const inFuse = lapState.fuseSel.has(item.uid);
            return `<button type="button" class="crystal-row`
              + `${item.uid === lapState.uid && !lapState.fuseMode ? " sel" : ""}`
              + `${inFuse ? " sel" : ""}${lapState.fuseMode && !inFuse ? " combinavel" : ""}" data-lap-crystal="${escapeHtml(item.uid)}" title="${escapeHtml(crystalLabel(item))} — ${escapeHtml(crystalPotenciesText(item))} • ${escapeHtml(crystalModsText(item))}${item.hostLabel ? ` • ${escapeHtml(item.hostLabel)}` : ""}">`
              + crystalNewBadge(item) + crystalHostBadge(item)
              + `<span class="crystal-mini">${crystalSvg(item, { width: 45, selected: inFuse || (item.uid === lapState.uid && !lapState.fuseMode) })}</span>`
              + crystalGridNameHtml(item)
              + `<span class="crystal-check">${lapState.fuseMode ? (inFuse ? "✓" : "＋") : ""}</span></button>`;
          }).join("") : `<div>${lapState.fuseMode
            ? fuseDesired
              ? `Nenhum cristal aqui leva a ${escapeHtml(fuseDesired.label)}`
                + `${fuseSelected.length ? " com os já escolhidos — tire um da bandeja ou limpe a busca." : " com o que você tem — limpe a busca."}`
              : !lapState.fuseQuality
                ? "Escolha quantos combinar e a qualidade pra ver os cristais disponíveis."
                : "Nenhum cristal combina com os escolhidos — tire um da bandeja ou troque a qualidade."
            : `Nenhum cristal disponível${lapState.query.trim() || lapState.colorFilter || lapState.qualityFilter ? " com essa busca/filtro" : ""}.`}</div>`}
        </div>
      </div>
      ${lapState.fuseMode ? "" : `<div class="lap-stage-col">${stageHtml}</div>`}
    </div>`}
    ${fuseDoneHtml}
    `}`;

  // Restaura o scroll onde estava: selecionar cristal não pode
  // fazer a lista nem o painel pularem.
  const newList = body.querySelector(".lap-list");
  if (newList && prevListScroll) {
    newList.scrollTop = prevListScroll.top;
    newList.scrollLeft = prevListScroll.left;
  }
  if (panelBox && prevPanelScroll != null)
    panelBox.scrollTop = prevPanelScroll;
  const crystalStage = body.querySelector("[data-crystal-3d]");
  if (crystalStage && !lapState.fuseMode) {
    const shown = [...listAvailableCrystals(vault),
      ...(vault.crystalItems || [])]
      .find(c => c.uid === crystalStage.dataset.crystal3d);
    const holder = crystalStage.querySelector(".lap-crystal-3d");
    if (shown && holder) queueMicrotask(() => {
      if (!holder.isConnected) return; // fechar desmonta; hide nao bloqueia
      mountCrystal3D(holder, { ...shown, polished: !!(shown.polished || shown.polido || shown.mods?.polished || shown.mods?.polimento) }, CRYSTAL_COLORS[shown.color], () => {});
    });
  }
  const letterFilterEl = $("lap-letter-filter");
  if (letterFilterEl) letterFilterEl.onchange = () => {
    lapState.letterFilter = letterFilterEl.value; renderLapidation();
  };
  const search = $("lap-search");
  if (search) {
    search.oninput = () => { lapState.query = search.value; renderLapidation(); };
    if (searchWasFocused) {
      search.focus();
      search.setSelectionRange(search.value.length, search.value.length);
    }
  }
  body.onclick = event => {
    const target = event.target.closest("button");
    if (!target || target.disabled) return;
    const crystalUid = target.dataset.lapCrystal;
    if (crystalUid) {
      // Tocou no cristal novo: viu, sai do início da grade.
      if (markCrystalSeen(vault, crystalUid)) saveVault();
      if (lapState.fuseMode) {
        if (lapState.fuseSel.has(crystalUid)) lapState.fuseSel.delete(crystalUid);
        else if (lapState.fuseSel.size < (lapState.fuseCount || 2)) {
          const sel = [...listAvailableCrystals(vault),
            ...(vault.crystalItems || [])]
            .filter(c => lapState.fuseSel.has(c.uid));
          const path = lapState.fuseCount === 2 ? "tinta" : null;
          const desired = parseFusionDesired(lapState.query, path);
          const combinavel = fusionCandidatesForResult(sel,
            listAvailableCrystals(vault, { quality: lapState.fuseQuality }),
            path, desired)
            .some(c => c.uid === crystalUid);
          if (!combinavel) {
            showToast(desired
              ? `Esse não leva a ${desired.label} com os escolhidos — a lista só mostra quem fecha esse resultado.`
              : "Esse não combina com os escolhidos — a lista só mostra quem combina.");
            renderLapidation();
            return;
          }
          lapState.fuseSel.add(crystalUid);
        }
        lapState.armed = null;
      } else {
        lapState.uid = crystalUid;
        lapState.slot = 0;
        lapState.armed = null;
      }
      renderLapidation();
      return;
    }
    if (target.dataset.lapDesired || target.dataset.lapDesiredClear) {
      lapState.query = target.dataset.lapDesired || "";
      lapState.armed = null;
      renderLapidation();
      return;
    }
    if (target.dataset.lapOnlyNew) {
      lapState.onlyNew = !lapState.onlyNew;
      renderLapidation(); return;
    }
    if (target.dataset.lapClearFilters) {
      lapState.colorFilter = ""; lapState.qualityFilter = "";
      lapState.letterFilter = ""; lapState.onlyNew = false;
      lapState.query = ""; lapState.sort = "padrao";
      renderLapidation(); return;
    }
    if (target.dataset.lapColor != null) {
      lapState.colorFilter = CRYSTAL_COLORS[target.dataset.lapColor]
        ? target.dataset.lapColor : "";
      lapState.colorMenuOpen = false;
      lapState.armed = null;
      renderLapidation();
      return;
    }
    if (target.dataset.lapQuality != null) {
      lapState.qualityFilter = CRYSTAL_QUALITIES.includes(target.dataset.lapQuality)
        ? target.dataset.lapQuality : "";
      lapState.qualityMenuOpen = false;
      lapState.armed = null;
      renderLapidation();
      return;
    }
    if (target.dataset.lapSort) {
      // Combinável: abrir o menu de cor não apaga a qualidade
      // escolhida, e vice-versa (Ygor 2026-12-28).
      if (target.dataset.lapSort === "cor") {
        lapState.qualityMenuOpen = false;
        lapState.colorMenuOpen = !lapState.colorMenuOpen;
      } else if (target.dataset.lapSort === "qualidade") {
        lapState.colorMenuOpen = false;
        lapState.qualityMenuOpen = !lapState.qualityMenuOpen;
      } else if (target.dataset.lapSort === "padrao") {
        lapState.sort = "padrao";
        lapState.colorFilter = ""; lapState.qualityFilter = "";
        lapState.letterFilter = ""; lapState.onlyNew = false;
        lapState.colorMenuOpen = false; lapState.qualityMenuOpen = false;
      } else {
        lapState.sort = target.dataset.lapSort;
        lapState.colorMenuOpen = false; lapState.qualityMenuOpen = false;
      }
      renderLapidation();
      return;
    }
    if (target.dataset.lapCombineCount) {
      lapState.fuseCount = Number(target.dataset.lapCombineCount);
      lapState.fuseQuality = null;
      lapState.fuseSel.clear();
      lapState.query = "";
      lapState.armed = null;
      renderLapidation();
      return;
    }
    if (target.dataset.lapCombineQuality) {
      lapState.fuseQuality = target.dataset.lapCombineQuality;
      lapState.fuseSel.clear();
      lapState.query = "";
      lapState.armed = null;
      renderLapidation();
      return;
    }
    if (target.dataset.lapJobAccelerate) {
      const jobUid = target.dataset.lapJobAccelerate;
      lapDo(() => accelerateLapidationJob(vault, jobUid),
        "Remoção acelerada em 1h.");
      return;
    }
    if (target.dataset.cylBuildOpen) {
      lapState.cylBuildOpen = true;
      renderLapidation();
      return;
    }
    if (target.dataset.cylBuildClose
        || target.classList?.contains("cyl-build-ov")) {
      lapState.cylBuildOpen = false;
      lapState.armed = null;
      renderLapidation();
      return;
    }
    if (target.dataset.cylQuality) {
      lapState.cylQuality = target.dataset.cylQuality;
      lapState.cylSel.clear();
      lapState.armed = null;
      renderLapidation();
      return;
    }
    if (target.dataset.cylBiome) {
      const biome = target.dataset.cylBiome;
      if (lapState.cylBiomes.has(biome)) lapState.cylBiomes.delete(biome);
      else if (lapState.cylBiomes.size < FUSION_CYLINDER_COST.biomeCount)
        lapState.cylBiomes.add(biome);
      lapState.armed = null;
      renderLapidation();
      return;
    }
    if (target.dataset.cylCrystal) {
      const crystalUid = target.dataset.cylCrystal;
      if (lapState.cylSel.has(crystalUid)) lapState.cylSel.delete(crystalUid);
      else if (lapState.cylSel.size < FUSION_CYLINDER_COST.crystals)
        lapState.cylSel.add(crystalUid);
      lapState.armed = null;
      renderLapidation();
      return;
    }
    if (target.dataset.cylAccelerate) {
      const cylinderUid = target.dataset.cylAccelerate;
      lapDo(() => accelerateFusionCylinder(vault, cylinderUid),
        "Cilindro acelerado em 1h.");
      return;
    }
    if (target.dataset.roughTarget) {
      lapState.roughTarget = lapState.roughTarget === target.dataset.roughTarget
        ? null : target.dataset.roughTarget;
      lapState.armed = null;
      renderLapidation();
      return;
    }
    if (target.dataset.roughCancel) {
      lapState.roughTarget = null;
      renderLapidation();
      return;
    }
    if (target.dataset.roughUse) {
      const roughUid = target.dataset.roughUse;
      const roughTarget = lapState.roughTarget;
      lapState.roughTarget = null;
      lapDo(() => accelerateWithRoughCrystal(vault, roughTarget, roughUid),
        `Áspero gasto: fila adiantada em ${ROUGH_ACCELERATE_MS / 60000}min.`);
      return;
    }
    if (target.dataset.lapTab) {
      lapState.tab = target.dataset.lapTab;
      lapState.armed = null;
      if (lapState.tab !== "combinar") lapState.fuseGradeOpen = false;
      renderLapidation();
      return;
    }
    if (target.dataset.lapFuseSlot != null) {
      lapState.fuseGradeOpen = true;
      renderLapidation();
      body.querySelector(".lap-list-col")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (target.dataset.lapFragmentPerola) {
      lapDo(() => transformFragment(vault, target.dataset.lapFragmentPerola, "perola"),
        "Parte transformada em pérola: ela já está no seu estoque pra encaixar.");
      return;
    }
    if (target.dataset.lapDetailContext) {
      lapState.detailContext = target.dataset.lapDetailContext;
      renderLapidation();
      return;
    }
    if (target.dataset.lapSlot != null) {
      const group = String(target.dataset.lapSlotGroup || "")
        .split(",").map(Number).filter(Number.isInteger);
      // Linha agrupada: tocar de novo alterna entre as potências
      // iguais, pra purificar/perfurar a que ele quer.
      lapState.slot = group.length > 1 && group.includes(lapState.slot)
        ? group[(group.indexOf(lapState.slot) + 1) % group.length]
        : Number(target.dataset.lapSlot) || 0;
      lapState.armed = null;
      // Sininho de cristal ao tocar na potência (compartimento ou linha
      // da lista, os dois usam data-lap-slot): nota pela forma do espaço,
      // registro/frequência pela cor e timbre pela qualidade do cristal.
      try {
        const crystal = listAvailableCrystals(vault)
          .find(c => c.uid === lapState.uid);
        const entry = lapSlots(crystal)[lapState.slot] || {};
        const sock = lapSlotSocketed(entry);
        playCrystalTap(entry.letter || (sock ? pearlLetter(sock) : null),
          lapState.slot,
          slotDivergentColor(entry) || crystal?.color || null,
          crystal?.quality || null);
      } catch { /* som nunca quebra a seleção */ }
      renderLapidation();
      return;
    }
    if (target.dataset.lapSocket) {
      const itemUid = target.dataset.lapSocket;
      // Engaste definitivo: primeiro toque avisa, segundo encaixa.
      if (lapState.armed !== `socket:${itemUid}`) {
        lapState.armed = `socket:${itemUid}`;
        lapState.msg = "⚠️ Engastar é definitivo: a peça não volta pro estoque — pra liberar o furo depois, só quebrando e perdendo a potência. Toque de novo pra encaixar.";
        renderLapidation();
        return;
      }
      lapState.armed = null;
      lapDo(() => socket(vault, lapState.uid, lapState.slot, itemUid),
        "Encaixado no cristal (definitivo).");
      return;
    }
    const action = target.dataset.lap;
    if (!action) return;
    // Ações armadas: primeiro toque confirma, segundo executa.
    const armedActions = ["perforate", "purify",
      "polish", "fuse", "cyl-build", "break-socket"];
    if (armedActions.includes(action) && lapState.armed !== action) {
      lapState.armed = action;
      lapState.msg = action === "polish"
        ? "Polir é pra sempre: depois disso o cristal não pode mais ser modificado. Toque de novo pra confirmar."
        : action === "break-socket"
          ? "⚠️ Quebrar perde a peça engastada e a potência dela pra sempre, liberando o furo. Toque de novo pra confirmar."
          : "Toque de novo pra confirmar.";
      renderLapidation();
      return;
    }
    const uid = lapState.uid, slotIndex = lapState.slot;
    if (action === "perforate")
      lapDo(() => perforate(vault, uid, slotIndex),
        "Perfuração começou: o cristal fica ocupado até terminar (dá pra acelerar com Mat).");
    else if (action === "purify")
      lapDo(() => purify(vault, uid, slotIndex),
        "Purificação começou: o cristal fica ocupado até terminar (dá pra acelerar com Mat).");
    else if (action === "rename") {
      const input = body.querySelector("#lap-name-input");
      lapDo(() => renameCrystalPaid(vault, uid, input?.value || ""),
        "Cristal nomeado.");
    } else if (action === "break-socket")
      lapDo(() => breakSocketed(vault, uid, slotIndex),
        "Peça engastada quebrada: a potência dela se perdeu e o furo liberou.");
    else if (action === "polish")
      lapDo(() => polish(vault, uid),
        "Cristal polido: potências 30% mais fortes e sem poder mudar mais nada nele.");
    else if (action === "combine") {
      lapState.tab = "combinar";
      lapState.fuseCount = null;
      lapState.fuseQuality = null;
      lapState.fuseSel.clear();
      lapState.query = "";
      lapState.colorMenuOpen = false;
      lapState.qualityMenuOpen = false;
      lapState.armed = null;
      renderLapidation();
    } else if (action === "cyl-build") {
      const build = {
        quality: lapState.cylQuality,
        crystalUids: [...lapState.cylSel],
        biomes: [...lapState.cylBiomes]
      };
      if (lapDo(() => buildFusionCylinder(vault, build),
        `Cilindro fabricando: pronto em ${fmtRemaining(FUSION_CYLINDER_BUILD_MS)}.`)) {
        lapState.cylQuality = null;
        lapState.cylSel.clear();
        lapState.cylBiomes.clear();
        lapState.cylBuildOpen = false;
        renderLapidation();
      }
    } else if (action === "fuse") {
      const uids = [...lapState.fuseSel];
      const path = lapState.fuseCount === 2 ? "tinta" : null;
      const preview = fusionPreview(
        [...listAvailableCrystals(vault),
          ...(vault.crystalItems || [])]
          .filter(c => uids.includes(c.uid)), path);
      let fuseResult = null;
      if (lapDo(() => (fuseResult = fuseCrystals(vault, uids, Math.random, path)),
        preview.ok
          ? `Combinação de ${preview.label} no cilindro: leva ${fmtRemaining(fusionCombineMs(lapState.fuseQuality, uids.length))} executando (se entrou na fila, começa sozinha quando liberar).`
          : "Combinando no cilindro.")) {
        lapState.fuseMode = false;
        lapState.fuseCount = null;
        lapState.fuseQuality = null;
        lapState.fuseSel.clear();
        lapState.query = "";
        lapState.fuseResult = null;
        renderLapidation();
        body.querySelector(".lap-cylinders")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    } else if (action === "fuse-result-close") {
      lapState.fuseResult = null;
      renderLapidation();
    }
  };
}
const LAPIDATION_CSS = `
#lapidation .box { width: min(1180px, 97vw); max-height: 94vh; overflow-y: auto;
  background: radial-gradient(900px 520px at 62% 18%, #1e2a52 0%, #0b1020 55%, #070a14 100%);
  border: 1px solid #3b4a7a; border-radius: 22px;
  box-shadow: 0 24px 70px rgba(0,0,0,.65), inset 0 1px 0 rgba(255,255,255,.08); }
#lapidation h2 { letter-spacing: .04em; text-shadow: 0 0 18px rgba(96,165,250,.55); }
.lap-head { display:flex; flex-wrap:wrap; gap:6px; margin:6px 0; }
.lap-warn { color:#fcd34d; font-size:13px; margin:4px 0; }
.lap-msg-slot { min-height:46px; }
.lap-msg { color:#bbf7d0; font-weight:800; margin:8px 0; padding:10px 14px;
  border-radius:14px; border:1px solid #22c55e88;
  background: linear-gradient(90deg, rgba(34,197,94,.22), rgba(34,197,94,.05));
  animation: lap-pop .45s ease-out; }
@keyframes lap-pop { from { transform: scale(.96); opacity: 0; } to { transform: none; opacity: 1; } }
/* Ordem da tela (Ygor 2026-12-27): primeiro a grade de cristais
   disponíveis, com busca e filtros junto dela; depois o palco,
   com o cristal à esquerda e as potências à direita. */
.lap-grid { display:grid; grid-template-columns:minmax(0,1fr); gap:16px; align-items:start; }
.lap-grid-fuse { grid-template-columns:minmax(0,1fr); }
.reequip-place { display:flex; gap:10px; align-items:center; padding:10px 12px; margin:6px 0; border:1px solid rgba(148,197,255,.35); border-radius:12px; cursor:pointer; }
.reequip-place input { width:22px; height:22px; }
/* Reequipar x deixar guardada: mesmo tamanho e negrito (Ygor 2026-12-28). */
.reequip-actions { display:flex; gap:10px; margin-top:12px; }
.reequip-actions button { flex:1 1 0; min-width:0; min-height:52px; border-radius:14px;
  font-size:17px; font-weight:800; cursor:pointer; }
.lap-list-col { display:grid; gap:8px; min-width:0; padding:12px; border-radius:18px;
  background: rgba(15,23,42,.55); border:1px solid rgba(100,116,180,.35);
  backdrop-filter: blur(6px); }
#lap-search { min-height:46px; width:100%; border-radius:12px; }
.lap-sorts { display:flex; flex-wrap:wrap; gap:6px; }
.lap-sort { flex:1 1 150px; min-height:44px; border-radius:12px; }
.lap-sort.sel { border-color:#4ade80; box-shadow:inset 0 0 0 1px #4ade80, 0 0 12px rgba(74,222,128,.35); }
/* Dropdown de cor no fluxo da coluna: não cobre a lista nem trava
   a tela; rola por dentro se a altura apertar. */
.lap-color-menu { display:grid; grid-template-columns:repeat(auto-fill, minmax(180px, 1fr));
  gap:6px; max-height:300px; overflow-y:auto; padding:8px; border-radius:14px;
  background:rgba(8,12,24,.92); border:1px solid rgba(100,116,180,.55);
  box-shadow:0 14px 34px rgba(0,0,0,.45); scrollbar-gutter:stable; }
.lap-color-option { display:flex; align-items:center; gap:9px; min-height:48px;
  min-width:0; padding:8px 10px; border-radius:12px; text-align:left; }
.lap-color-option span:nth-child(2) { flex:1; min-width:0; overflow:hidden;
  text-overflow:ellipsis; white-space:nowrap; }
.lap-color-option.sel { border-color:#4ade80;
  box-shadow:inset 0 0 0 1px #4ade80, 0 0 12px rgba(74,222,128,.3); }
.lap-color-all { grid-column:1 / -1; font-weight:800; }
.lap-color-dot { flex:0 0 20px; width:20px; height:20px; border-radius:50%;
  border:2px solid rgba(255,255,255,.75); box-shadow:0 0 9px rgba(255,255,255,.25); }
.lap-color-dot-all { background:conic-gradient(#ef4444, #f97316, #eab308,
  #22c55e, #3b82f6, #a855f7, #ef4444); }
/* Grade de cristais (Ygor 2026-12-27): em vez da fila única,
   cards em várias colunas aproveitando a largura — vale pra
   fusão, junção e pra bandeja principal, que é a mesma lista.
   Altura fixa + scrollbar-gutter: filtrar não faz a lista pular. */
.lap-list { display:grid; grid-template-columns:repeat(auto-fill,minmax(104px,1fr));
  gap:8px; height:min(44vh,420px); align-content:start; overflow-y:auto; padding-right:2px; scrollbar-gutter:stable; }
.lap-list > div { grid-column:1 / -1; }
.lap-list .crystal-row { position:relative; flex-direction:column; align-items:center;
  justify-content:flex-start; text-align:center; gap:4px; width:auto;
  height:auto; min-height:112px; max-height:none; padding:10px 8px 8px;
  border-radius:16px; transition: transform .15s, box-shadow .15s; }
/* Só o desenho, 50% maior (Ygor 2026-12-28): 54 → 81 de altura. */
.lap-list .crystal-mini { flex:0 0 81px; width:48px; height:81px; }
.lap-list .crystal-mini svg { max-width:48px; max-height:81px; }
.lap-list .crystal-main { width:100%; }
.lap-list .crystal-main b { white-space:normal; display:-webkit-box;
  -webkit-line-clamp:2; -webkit-box-orient:vertical; font-size:14px; line-height:1.2; }
.lap-list .crystal-check { position:absolute; top:6px; right:8px; min-width:0; }
.lap-list .crystal-row:hover { transform: translateY(-2px); }
.lap-list .crystal-row.sel { border-color:#fbbf24;
  box-shadow: 0 0 0 1px #fbbf24, 0 8px 24px rgba(251,191,36,.25); }
.lap-stage-col { min-width:0; }
.lap-arena { display:grid; grid-template-columns:minmax(220px,260px) minmax(0,1fr); gap:16px; align-items:start; }
.lap-potency-col { min-width:0; }
.lap-pedestal { position:relative; text-align:center; padding:18px 8px 14px;
  border-radius:24px; overflow:hidden;
  background:
    radial-gradient(240px 130px at 50% 30%, color-mix(in srgb, var(--lap-glow) 38%, transparent), transparent 70%),
    linear-gradient(180deg, rgba(30,41,82,.55), rgba(8,12,24,.75));
  border:1px solid rgba(120,140,220,.35); }
.lap-ring { position:absolute; left:50%; top:40%; width:200px; height:200px;
  transform:translate(-50%,-50%); border-radius:50%; pointer-events:none; opacity:.5;
  background: conic-gradient(from 0deg, transparent 0 70%, var(--lap-glow) 82%, transparent 96%);
  -webkit-mask: radial-gradient(closest-side, transparent 72%, #000 73%, #000 78%, transparent 79%);
          mask: radial-gradient(closest-side, transparent 72%, #000 73%, #000 78%, transparent 79%);
  animation: lap-spin 9s linear infinite; }
@keyframes lap-spin { to { transform:translate(-50%,-50%) rotate(360deg); } }
.lap-stage { position:relative; width:min(100%,190px); margin:0 auto;
  animation: lap-float 3.6s ease-in-out infinite; }
@keyframes lap-float { 0%,100% { transform:translateY(0); } 50% { transform:translateY(-9px); } }
.lap-shadow { width:90px; height:16px; margin:2px auto 8px; border-radius:50%;
  background: radial-gradient(closest-side, rgba(0,0,0,.65), transparent);
  animation: lap-shadow 3.6s ease-in-out infinite; }
@keyframes lap-shadow { 0%,100% { transform:scaleX(1); opacity:.9; } 50% { transform:scaleX(.82); opacity:.6; } }
.lap-slot { position:absolute; left:50%; transform:translate(-50%,-50%);
  width:84%; height:15%; min-height:36px; display:grid; place-items:center;
  font-size:20px; background:transparent; border:none; color:transparent;
  cursor:pointer; -webkit-tap-highlight-color:transparent; }
.lap-slot b { opacity:0; }
/* Seleção sem quadrinho (Ygor 2026-12-27): quem brilha é a
   própria forma no SVG (data-selected-glow), não uma caixa. */
.lap-slot:focus-visible { outline:none;
  background:radial-gradient(ellipse closest-side, rgba(251,191,36,.35), transparent); }
@keyframes lap-pulse { 0%,100% { box-shadow:0 0 14px rgba(251,191,36,.35); }
  50% { box-shadow:0 0 28px rgba(251,191,36,.65); } }
.lap-crystal-name { font-size:20px; font-weight:900; letter-spacing:.02em;
  text-shadow:0 0 16px var(--lap-glow); }
.lap-crystal-sub, .lap-effective { color:#a5c4fc; font-size:13px; margin-top:4px; }
.lap-potency-list { display:grid; gap:8px; }
.lap-potency-list h3 { margin:2px 0 2px; font-size:17px; }
.lap-potency-row { display:flex; gap:10px; align-items:flex-start; text-align:left;
  width:100%; padding:10px 12px; border-radius:16px; cursor:pointer;
  background:rgba(15,23,42,.55); border:1px solid rgba(100,116,180,.3);
  color:#e2e8f0; font:inherit; }
.lap-potency-row.sel { background:rgba(251,191,36,.10);
  border-color:rgba(251,191,36,.55); }
.lap-potency-ico { flex:0 0 38px; display:grid; place-items:center; }
.lap-potency-row.sel .lap-potency-ico svg,
.lap-potency-row.sel .lap-potency-hole {
  filter:drop-shadow(0 0 5px #fbbf24) drop-shadow(0 0 11px rgba(251,191,36,.85)); }
.lap-potency-hole { font-size:26px; line-height:38px; color:#cbd5e1; }
/* Um contexto por vez, potências iguais agrupadas (Ygor 2026-12-28). */
.lap-stage svg { width:100%; height:auto; display:block; }
.lap-crystal-3d { width:100%; aspect-ratio:190/240; }
.lap-crystal-3d canvas { width:100%; height:100%; display:block; }
.lap-stage .lap-slot { z-index:2; }
.lap-slot-face { opacity:0; position:relative; display:grid; place-items:center;
  pointer-events:none; }
.lap-crystal-3d:has(canvas) ~ .lap-slot .lap-slot-face { opacity:1; }
.lap-slot.sel .lap-slot-face svg { filter:drop-shadow(0 0 5px rgba(251,191,36,.8)); }
.lap-tip-sparkle { position:absolute; font-style:normal; color:#fde68a;
  font-size:13px; line-height:1; animation:lap-sparkle-spin 3.4s linear infinite; }
.lap-tip-sparkle.s1 { top:-4px; left:50%; margin-left:-6px; }
.lap-tip-sparkle.s2 { bottom:-4px; left:50%; margin-left:-6px; animation-duration:4.1s; }
@keyframes lap-sparkle-spin { from { transform:rotate(0deg) scale(1); }
  50% { transform:rotate(180deg) scale(1.35); }
  to { transform:rotate(360deg) scale(1); } }
.lap-contexts { display:flex; gap:8px; margin-bottom:10px; }
.lap-context { flex:1; min-height:52px; border-radius:16px; cursor:pointer;
  display:flex; align-items:center; justify-content:center; gap:7px;
  font:inherit; font-size:22px; font-weight:800; color:#cbd5e1;
  background:rgba(15,23,42,.55); border:1px solid rgba(100,116,180,.35); }
.lap-context span { font-size:14px; }
.lap-context.sel { color:#fde68a; border-color:rgba(251,191,36,.65);
  background:rgba(251,191,36,.12); box-shadow:0 0 16px rgba(251,191,36,.25); }
.lap-potency-main { flex:1; min-width:0; display:flex;
  align-items:baseline; gap:10px; }
.lap-potency-pct { font-size:19px; white-space:nowrap; color:#fde68a; }
.lap-color-focus { margin:12px 2px 0; color:#a5c4fc; font-size:14px;
  line-height:1.5; }
.lap-color-focus b { color:#e2e8f0; }
.lap-potency-fx { display:block; min-width:0; overflow-wrap:anywhere;
  font-size:13.5px; line-height:1.4; color:#c7d7f5; }
.lap-dock { grid-column:1 / -1; min-width:0; padding:16px; border-radius:24px;
  background: linear-gradient(165deg, rgba(30,41,82,.72), rgba(10,15,30,.85));
  border:1px solid rgba(120,140,220,.4); backdrop-filter: blur(8px);
  box-shadow: 0 18px 44px rgba(0,0,0,.45); }
.lap-detail { text-align:left; }
.lap-detail h3 { margin:2px 0 10px; font-size:19px; }
.lap-potency { display:flex; gap:8px; justify-content:space-between; padding:8px 10px;
  margin-bottom:6px; border-radius:12px; background:rgba(15,23,42,.65);
  border:1px solid rgba(100,116,180,.3); }
.lap-potency span { white-space:nowrap; color:#bae6fd; }
.lap-actions, .lap-crystal-actions { display:grid; gap:9px; margin-top:12px; }
/* Pérolas/gemas pra encaixar também em grade, não em fila. */
.lap-stock { display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr));
  gap:9px; margin-top:12px; }
.lap-rename { display:flex; gap:8px; flex-wrap:nowrap; }
.lap-rename-top { position:relative; z-index:1; margin-bottom:10px; }
.lap-rename-top .crystal-name-input { min-width:0; text-align:center;
  font-weight:800; }
.lap-rename-btn { flex:0 0 auto; min-height:44px; border-radius:12px;
  padding:0 12px; font-weight:800; cursor:pointer; }
.lap-rename .crystal-name-input { flex:1; max-width:none; }
.lap-action { min-height:54px; border-radius:16px; padding:10px 14px; text-align:left;
  font-weight:700; line-height:1.35; transition: transform .13s, box-shadow .13s; }
.lap-action:hover:not(:disabled) { transform:translateY(-2px);
  box-shadow:0 10px 26px rgba(59,130,246,.35); }
.lap-action:active:not(:disabled) { transform:scale(.985); }
.lap-action.armed { border-color:#f87171; color:#fecaca;
  background:linear-gradient(90deg, rgba(248,113,113,.28), rgba(248,113,113,.08));
  box-shadow:0 0 0 1px #f87171, 0 0 24px rgba(248,113,113,.45);
  animation: lap-pulse 1.2s ease-in-out infinite; }
.lap-fuse-note { color:#86efac; font-size:13px; font-weight:700; height:54px; overflow:hidden; }
.lap-fuse .lap-action { width:100%; }
.crystal-check { flex:0 0 22px; text-align:center; }
.lap-list .crystal-row.combinavel { border-color:#22c55e;
  box-shadow: 0 0 0 1px rgba(34,197,94,.65), 0 6px 18px rgba(34,197,94,.18); }
/* Fusão/junção vertical (Ygor 2026-12-27): escolhidos lado a
   lado, seta pra baixo, resultado embaixo. O painel gruda no
   topo do painel rolável pra resultado e botão ficarem à vista
   enquanto escolhe na grade, sem rolar a tela toda. */
.lap-section.lap-fuse { position:sticky; top:8px; z-index:6; margin:0 0 16px;
  background:linear-gradient(165deg, #1c2950, #0a0f1e);
  box-shadow:0 18px 44px rgba(0,0,0,.55); }
.lap-fuse-head { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
.lap-fuse-head h3 { margin:0; font-size:19px; }
.lap-combine-steps { display:flex; flex-wrap:wrap; gap:8px; margin:12px 0 0; }
.lap-combine-steps .lap-sort { flex:1 1 140px; }
.lap-job { display:flex; flex-wrap:wrap; gap:10px; align-items:center; }
.crystal-work-box { position:relative; flex:0 0 64px; width:64px; height:64px;
  border:1.5px solid rgba(148,197,255,.55); border-radius:10px;
  background:rgba(56,89,122,.25); overflow:hidden; }
.crystal-work-x { position:absolute; inset:0; }
.crystal-work-x.spinning { animation:crystal-work-spin 3.2s linear infinite; }
.crystal-work-item { position:absolute; transform:translate(-50%,-50%); line-height:0; }
@keyframes crystal-work-spin { from { transform:rotate(0deg); } to { transform:rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .crystal-work-x.spinning { animation:none; } }
.lap-job span { flex:1 1 260px; }
.lap-job .lap-action { flex:0 1 280px; }
/* Cilindros: listas de escolha rolam por dentro, alvos grandes. */
.lap-cylinders h4 { margin:16px 0 4px; }
.lap-cyl-biomes, .lap-cyl-crystals { display:grid; gap:6px;
  grid-template-columns:repeat(auto-fill,minmax(190px,1fr));
  max-height:220px; overflow-y:auto; padding-right:2px;
  scrollbar-gutter:stable; }
.lap-cyl-biomes .lap-sort, .lap-cyl-crystals .lap-sort {
  min-height:48px; text-align:left; }
.rough-picker { display:grid; gap:6px; margin-top:8px; }
.rough-picker button { min-height:48px; text-align:left; }
.lap-fuse-head span { color:#a5c4fc; font-size:13px; font-weight:700; }
.lap-fuse-back { margin-left:auto; min-height:44px; padding:6px 14px;
  border-radius:999px; font-weight:800; }
.lap-fuse-tray { display:flex; flex-wrap:nowrap; align-items:stretch; gap:8px; margin:12px 0 0; }
.lap-fuse-slot { flex:1 1 0; min-width:0; height:118px; overflow:hidden; border-radius:18px; padding:8px;
  display:grid; place-items:center; gap:2px; text-align:center; font-weight:700;
  background:rgba(15,23,42,.65); border:2px dashed rgba(148,163,184,.45); color:#cbd5e1; }
.lap-fuse-slot b { font-size:14px; line-height:1.2; overflow-wrap:anywhere; }
.lap-fuse-slot.filled { border-style:solid; border-color:#fbbf24; color:#fff;
  box-shadow:0 0 18px rgba(251,191,36,.28); }
.lap-fuse-slot span { font-size:12px; color:#a5c4fc; }
.lap-fuse-slot .crystal-mini, .lap-fuse-result .crystal-mini, .lap-fuse-parent .crystal-mini { height:56px; flex-basis:32px; width:32px; }
.lap-fuse-slot .crystal-mini svg, .lap-fuse-result .crystal-mini svg, .lap-fuse-parent .crystal-mini svg { max-height:56px; max-width:32px; }
.lap-fuse-plus { align-self:center; flex:0 0 auto; font-size:20px; font-weight:900; color:#fbbf24; }
.lap-fuse-arrow { text-align:center; font-size:26px; line-height:1.15;
  font-weight:900; color:#fbbf24; margin:4px 0;
  animation: lap-fuse-bounce 1.6s ease-in-out infinite; }
@keyframes lap-fuse-bounce { 0%,100% { transform:translateY(0); }
  50% { transform:translateY(4px); } }
.lap-fuse-result { min-height:84px; overflow:hidden; border-radius:18px; padding:10px 14px;
  display:flex; flex-wrap:wrap; align-items:center; justify-content:center;
  gap:6px 12px; text-align:center; margin-bottom:12px;
  background:linear-gradient(165deg, rgba(120,80,10,.35), rgba(15,23,42,.7));
  border:2px solid #fbbf24; box-shadow:0 0 24px rgba(251,191,36,.30); }
.lap-fuse-result-main { display:grid; gap:2px; text-align:left; }
.lap-fuse-result-main b { font-size:17px; }
.lap-fuse-result.empty { border-style:dashed; border-color:rgba(251,191,36,.55); }
.lap-fuse-result span { font-size:12px; color:#fde68a; }
.lap-fuse-outcomes { display:flex; flex-wrap:wrap; gap:6px; justify-content:center; }
.lap-fuse-chip { min-height:40px; padding:6px 12px; border-radius:999px; font-weight:800; color:#fff !important;
  background:rgba(251,191,36,.22); border:1px solid rgba(251,191,36,.6); cursor:pointer; }
.lap-desired-clear { min-height:32px; padding:2px 10px; border-radius:999px; font-weight:800; }
.lap-fuse-done { border-color:#fbbf24; box-shadow:0 0 34px rgba(251,191,36,.35);
  animation: lap-pop .5s ease-out; }
.lap-fuse-done-grid { display:grid; grid-template-columns:minmax(210px,280px) 1fr; gap:18px; align-items:start; }
.lap-fuse-done-stage { text-align:center; padding:18px 8px; border-radius:24px;
  background: radial-gradient(220px 150px at 50% 32%, color-mix(in srgb, var(--lap-glow) 42%, transparent), transparent 72%),
    linear-gradient(180deg, rgba(30,41,82,.55), rgba(8,12,24,.75));
  border:1px solid rgba(251,191,36,.55); }
.lap-fuse-done-stage svg { animation: lap-float 3.6s ease-in-out infinite; }
.lap-fuse-parents { display:flex; flex-wrap:wrap; gap:10px; margin:8px 0 12px; }
.lap-fuse-parent { flex:1 1 130px; display:grid; place-items:center; gap:2px; text-align:center;
  padding:10px; border-radius:16px; background:rgba(15,23,42,.65);
  border:1px solid rgba(100,116,180,.35); opacity:.92; }
.lap-fuse-parent span { font-size:12px; color:#a5c4fc; }
@media (max-width:640px) { .lap-fuse-done-grid { grid-template-columns:1fr; } }
.lap-section { margin-top:16px; padding:16px; border-radius:22px;
  background: linear-gradient(165deg, rgba(30,41,82,.6), rgba(10,15,30,.85));
  border:1px solid rgba(120,140,220,.35); }
.lap-tabs { display:flex; flex-wrap:wrap; gap:8px; margin:8px 0; }
.lap-tab { flex:1 1 180px; min-height:52px; border-radius:16px; font-weight:800; font-size:16px; }
.lap-tab.sel { border-color:#fbbf24; box-shadow:0 0 0 1px #fbbf24, 0 8px 24px rgba(251,191,36,.25); }
.lap-frag-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(240px,1fr)); gap:12px; margin-top:12px; }
.lap-frag-card { display:grid; gap:8px; place-items:center; text-align:center; padding:14px;
  border-radius:18px; background:rgba(15,23,42,.65); border:1px solid rgba(100,116,180,.35); }
.lap-frag-card span { font-size:12px; color:#a5c4fc; }
.lap-frag-previews { display:flex; align-items:center; gap:10px; }
.lap-frag-previews span { display:grid; place-items:center; gap:2px; }
.lap-frag-ou { font-weight:800; color:#fde68a !important; }
.lap-frag-actions { display:grid; gap:8px; width:100%; }
.lap-empty { padding:40px 16px; color:#cbd5e1; line-height:1.6; text-align:center;
  border-radius:24px; border:1px dashed rgba(120,140,220,.45);
  background:rgba(15,23,42,.5); }
@media (max-width:900px) {
  /* Celular empilha na mesma ordem: grade/busca, cristal,
     potências e ações — nada de palco antes da grade. */
  .lap-grid, .lap-grid-fuse { grid-template-columns:minmax(0,1fr); }
  .lap-list { grid-template-columns:repeat(auto-fill,minmax(84px,1fr));
    height:min(48vh,440px); padding-bottom:6px; }
  .lap-list .crystal-row { min-height:108px; }
  .lap-list .crystal-main b { font-size:13px; }
  .lap-list .crystal-main .copy-sub { font-size:11.5px; }
  .lap-stock { grid-template-columns:repeat(auto-fill,minmax(102px,1fr)); }
}
@media (max-width:640px) {
  .lap-color-menu { grid-template-columns:repeat(2, minmax(0, 1fr)); }
  .lap-arena { grid-template-columns:minmax(0,1fr); }
  .lap-potency-row { gap:6px; padding:9px; }
  .lap-potency-ico { flex-basis:30px; }
  .lap-potency-main { gap:6px; }
  .lap-potency-fx { font-size:12px; line-height:1.35; }
  .lap-potency-fx + .lap-potency-fx { padding-left:6px; }
  .lap-potency-fx i { font-size:11px; }
  .lap-stage { width:105px; }
  .lap-slot { width:88px; height:44px; }
  .lap-fuse { padding:12px; }
  .lap-fuse-slot { height:100px; }
  .lap-fuse-result { min-height:72px; }
}
/* Celular de lado (Ygor 2026-12-28): duas colunas — grade de
   cristais (busca/filtros junto) de um lado, cristal com o que
   as potências fazem e as ações do outro. A ordem de cima pra
   baixo continua título, materiais/contagens e depois o resto;
   aqui só compacta o cabeçalho pra sobrar altura pras colunas.
   Cada coluna rola por dentro (a lista já rolava; o palco ganha
   rolagem própria) e gruda no topo quando o painel rola, sem
   sobrepor nada e mantendo os alvos de toque. */
@media (orientation:landscape) and (max-height:600px) {
  #lapidation .box { width:min(1180px,98vw); max-height:96vh; padding:12px 14px; gap:6px; }
  #lapidation h2 { margin:0; font-size:20px; }
  .lap-head { margin:0; }
  .lap-tabs { margin:0; }
  .lap-tab { min-height:44px; }
  .lap-warn { margin:0; font-size:12px; }
  .lap-msg-slot { min-height:0; }
  .lap-grid, .lap-grid-fuse {
    grid-template-columns:minmax(280px,40%) minmax(0,1fr); gap:12px; }
  .lap-list-col { position:sticky; top:0; padding:10px; }
  .lap-sort { flex:1 1 calc(50% - 3px); min-height:44px; }
  .lap-list { grid-template-columns:repeat(auto-fill,minmax(96px,1fr));
    height:calc(96vh - 272px); min-height:118px; }
  .lap-stage-col { position:sticky; top:0;
    max-height:calc(96vh - 24px); overflow-y:auto; padding-right:2px;
    scrollbar-gutter:stable; }
  .lap-arena { grid-template-columns:minmax(132px,160px) minmax(0,1fr); gap:10px; }
  .lap-potency-row { gap:6px; padding:8px; }
  .lap-potency-ico { flex-basis:30px; }
  .lap-potency-main { gap:6px; }
  .lap-potency-fx { font-size:12px; line-height:1.35; }
  .lap-potency-fx + .lap-potency-fx { padding-left:6px; }
  .lap-potency-fx i { font-size:11px; }
  .lap-pedestal { padding:10px 4px; }
  .lap-ring { width:150px; height:150px; }
  .lap-crystal-name { font-size:17px; }
  .lap-dock { padding:12px; }
  .lap-action { min-height:48px; }
  .lap-section { margin-top:12px; padding:12px; }
}
@media (prefers-reduced-motion: reduce) {
  .lap-stage, .lap-ring, .lap-shadow, .lap-action.armed, .lap-msg, .lap-fuse-done, .lap-fuse-done-stage svg,
  .lap-fuse-arrow { animation:none; }
}
`;

// ===================== INTERFACE =====================
function buildUI() {
  if (!document.getElementById("lapidation-css")) {
    const style = document.createElement("style");
    style.id = "lapidation-css";
    style.textContent = LAPIDATION_CSS;
    document.head.appendChild(style);
  }

  if (!document.getElementById("worlds-css")) {
    const style = document.createElement("style");
    style.id = "worlds-css";
    style.textContent = `
#world-select, #mode-select { z-index: 35; }
#mode-select .box { width: min(720px, 96vw); }
#mode-select h2 { margin: 0; font-size: 22px; }
.mode-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
.mode-card { display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center;
  padding: 22px 16px; border-radius: 18px; border: 1px solid #334155;
  background: linear-gradient(170deg, #16213d, #0a0f1e); color: #e2e8f0; cursor: pointer; min-height: 44px; }
.mode-card:active, .mode-card:focus-visible { border-color: #fbbf24; box-shadow: 0 0 16px #fbbf2455; }
.mode-ico { font-size: 52px; line-height: 1; }
.mode-name { font-size: 24px; font-weight: 900; letter-spacing: .04em; }
.mode-desc { color: #93c5fd; font-size: 14px; line-height: 1.45; }
#world-select .box { width: min(880px, 96vw); }
#world-select h2 { margin: 0; font-size: 22px; }
#world-select .world-sub { margin: 0; color: #93c5fd; }
.world-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; }
.world-card { display: flex; flex-direction: column; gap: 6px; text-align: left; padding: 12px;
  border-radius: 16px; border: 1px solid #334155; background: linear-gradient(170deg, #16213d, #0a0f1e);
  color: #e2e8f0; cursor: pointer; min-height: 44px; }
.world-card:active, .world-card:focus-visible { border-color: #fbbf24; box-shadow: 0 0 16px #fbbf2455; }
.world-planet { position: relative; width: 104px; height: 104px; margin: 2px auto; border-radius: 50%;
  overflow: hidden; background: radial-gradient(circle at 35% 32%, #38bdf8, #1e3a5f 62%, #060911);
  box-shadow: 0 10px 26px #000a, inset -18px -12px 34px #000c; }
.world-planet canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.world-code { font-size: 22px; font-weight: 900; text-align: center; letter-spacing: .06em; }
.world-biomes { color: #bae6fd; font-weight: 700; text-align: center; }
.world-stats { display: grid; gap: 2px; font-size: 13px; color: #cbd5e1; }
.world-stats b { color: #fff; }
#travel-boarding { position: fixed; left: 50%; bottom: max(96px, env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%); z-index: 45; max-width: min(92vw, 560px); text-align: center;
  background: linear-gradient(160deg, rgba(16,28,52,.94), rgba(6,10,22,.9));
  border: 1px solid rgba(251,191,36,.65); border-radius: 14px; padding: 10px 14px;
  box-shadow: 0 8px 26px rgba(0,0,0,.55); font-weight: 700; }
#travel-boarding button { margin-left: 8px; min-height: 40px; }
#vote-info { white-space: pre-line; }
`;
    document.head.appendChild(style);
  }

  document.body.insertAdjacentHTML("beforeend", `
<div id="lobby" class="ov">
  <h1 id="game-title">MECHA <b>BARGE</b></h1>
  <div class="box hangar-box">
  <div id="hangar-top">
    <input id="in-name" placeholder="Seu nome" maxlength="12">
    <div class="res-bar" id="hangar-res"><span class="res-chip" title="Materiais">${catIcon("material")} <b id="v-mat"></b> Mat</span> <span class="res-chip" title="Diagramas">${catIcon("diagrama")} <b id="v-diag"></b> Diag</span> <span class="res-chip" title="Cristais">${catIcon("cristal")} <b id="v-crystals"></b> cristais</span> <span class="res-chip" title="Glândulas">${catIcon("glandula")} <b id="v-glands"></b> glândulas</span> <span class="res-chip" title="Frutos">${catIcon("fruta")} <b id="v-fruits"></b> frutos</span></div>
  </div>
  <div id="hangar-main">
    <nav id="hangar-rail" class="hangar-rail" aria-label="Áreas do hangar">
      <button type="button" id="b-hangar-configs"><span class="rail-ico">${catIcon("montagem","28px")}</span>Montagem</button>
      <button type="button" id="b-hangar-looks"><span class="rail-ico">${catIcon("aparencia","28px")}</span>Aparência</button>
      <button type="button" id="b-pilot"><span class="rail-ico">${catIcon("piloto","28px")}</span>Piloto</button>
      <button type="button" id="b-vault"><span class="rail-ico">${catIcon("cofre","28px")}</span>Cofre</button>
    </nav>
    <section id="hangar-stage" aria-label="Hangar do mecha">
      <div id="hangar-hint">Toque no mecha pra ver as configurações</div>
      <button type="button" class="hangar-arrow" id="hangar-prev" aria-label="Mecha anterior">‹</button>
      <div id="hangar-stage-slot"></div>
      <figure id="hangar-pilot-preview" class="hide" aria-label="Prévia do piloto">
        <canvas id="hangar-pilot-canvas" width="160" height="220" aria-hidden="true"></canvas>
        <figcaption>Piloto</figcaption>
      </figure>
      <button type="button" class="hangar-arrow" id="hangar-next" aria-label="Próximo mecha">›</button>
      <div id="mech-info"></div>
      <label class="hangar-mech-label" for="sel-mech">Mecha</label>
      <select id="sel-mech">
        <option value="Watcher">Watcher</option>
        <option value="Juggler">Juggler</option>
        <option value="Roamer">Roamer</option>
        <option value="Skipper">Skipper</option>
        <option value="Teacher">Teacher</option>
        <option value="Stinger">Stinger</option>
        <option value="Islander">Islander</option>
        <option value="Opressor">Opressor</option>
      </select>
      <div id="hangar-dots"></div>
    </section>
    <nav id="hangar-rail-right" class="hangar-rail" aria-label="Áreas do hangar">
      <button type="button" id="b-craft"><span class="rail-ico">${catIcon("fabricacao","28px")}</span>Fabricação</button>
      <button type="button" id="b-lapidation"><span class="rail-ico">${catIcon("lapidacao","28px")}</span>Lapidação</button>
      <button type="button" id="b-biolab"><span class="rail-ico">${catIcon("biolab","28px")}</span>Biolaboratório</button>
      <button type="button" id="b-agroarea"><span class="rail-ico">${catIcon("agroarea","28px")}</span>Agroárea</button>
    </nav>
  </div>
  <aside id="hangar-panel" class="hide" aria-label="Montagem do mecha">
    <div class="hangar-panel-head"><button type="button" id="hangar-panel-close" aria-label="Voltar">← Voltar</button></div>
    <div id="hangar-panel-body"></div>
    <div class="menu-foot menu-foot--panel"><button type="button" id="b-montagem-close" class="menu-foot-close">Fechar</button><button type="button" class="menu-help-btn" data-menu-help="montagem" aria-label="Ajuda: Montagem">?</button></div>
  </aside>
  <aside id="pilot-panel" class="hide" aria-label="Piloto">
    <div class="hangar-panel-head"><button type="button" id="pilot-panel-close" aria-label="Voltar">← Voltar</button></div>
    <div id="pilot-panel-body"></div>
    <div class="menu-foot menu-foot--panel"><button type="button" id="b-pilot-close" class="menu-foot-close">Fechar</button><button type="button" class="menu-help-btn" data-menu-help="piloto" aria-label="Ajuda: Piloto">?</button></div>
  </aside>
  <aside id="hangar-looks" class="hide" aria-label="Aparência">
    <div class="hangar-panel-head"><button type="button" id="looks-panel-close" aria-label="Voltar">← Voltar</button></div>
    <h2>${catIcon("aparencia","24px")} Aparência</h2>
    <p class="hangar-panel-sub" id="looks-mech-name"></p>
    ${$("tpl-mech-paint")?.innerHTML ?? ""}
    <fieldset id="pilot-looks">
      <legend>Aparência do piloto</legend>
      <label for="btn-pilot-color">Cor do piloto</label>
      <div class="row"><button type="button" class="color-swatch" id="pilot-color-swatch" aria-label="Escolher cor do piloto"></button><button type="button" id="btn-pilot-color" style="flex:1;min-height:44px;min-width:0">Escolher cor ▾</button></div>
      <div class="row" id="pilot-color-packs"></div>
    </fieldset>
    <div class="menu-foot menu-foot--panel"><button type="button" id="b-looks-close" class="menu-foot-close">Fechar</button><button type="button" class="menu-help-btn" data-menu-help="aparencia" aria-label="Ajuda: Aparência">?</button></div>
  </aside>
  <div id="hangar-play">
    <button id="b-solo">▶ JOGAR (Solo)</button>
    <button id="b-host">👥 Criar Sala</button>
  </div>
  <div class="row" id="hangar-join">
    <input id="in-code" maxlength="6" placeholder="CÓDIGO">
    <button id="b-join">Entrar em time</button>
  </div>
  <div id="room"></div>
  <button id="b-start" class="hide">🚀 Iniciar Expedição</button>
  <details id="hangar-settings">
    <summary>Plataforma, controle e Dev</summary>
    <label for="sel-dev">Plataforma</label>
    <select id="sel-dev">
      <option value="auto">Dispositivo: Auto</option>
      <option value="pc">💻 PC</option>
      <option value="mobile">📱 Celular</option>
    </select>
    <label for="sel-input">Controle para esta guia</label>
    <select id="sel-input">
      <option value="keyboard">⌨️ Teclado</option>
      <option value="gamepad">🎮 Joystick</option>
    </select>
    <label><input type="checkbox" id="chk-dev"> Mostrar opções Dev/Debug</label>
  </details>
  <button type="button" id="b-about" title="Sobre o jogo">Mecha Barge v${GAME_VERSION}</button>
</div></div>
<div id="mode-select" class="ov hide"><div class="box">
  <h2>🎮 Escolher modo</h2>
  <div class="mode-grid">
    <button type="button" class="mode-card" id="b-mode-campaign">
      <span class="mode-ico" aria-hidden="true">🗺️</span>
      <span class="mode-name">Campanha</span>
      <span class="mode-desc">A jornada da barcaça, mundo a mundo.</span>
    </button>
    <button type="button" class="mode-card" id="b-mode-expedition">
      <span class="mode-ico" aria-hidden="true">🪐</span>
      <span class="mode-name">Expedição Comum</span>
      <span class="mode-desc">Escolha um mundo e extraia o que conseguir.</span>
    </button>
  </div>
  <div class="menu-foot"><button id="b-mode-cancel" class="menu-foot-close">Voltar</button></div>
</div></div>
<div id="world-select" class="ov hide"><div class="box">
  <h2 id="world-select-title">🪐 Escolher mundo</h2>
  <p class="world-sub" id="world-select-sub">A escolha do host vale pro grupo inteiro.</p>
  <div class="world-grid" id="world-choices"></div>
  <div id="world-visited-section">
  <h3 style="margin:8px 0 0">↩️ Revisitar mundo</h3>
  <p class="world-sub">Mundos já visitados (extraiu com 12+ ondas). Mesmo código e biomas, terreno novo.</p>
  <div class="world-grid" id="world-visited"></div>
  </div>
  <div class="menu-foot"><button id="b-world-cancel" class="menu-foot-close">Voltar</button><button type="button" class="menu-help-btn" data-menu-help="mundo" aria-label="Ajuda: Escolher mundo">?</button></div>
</div></div>
<div id="travel-boarding" class="hide"><span id="travel-boarding-text"></span><button id="b-travel-cancel" class="hide">Cancelar viagem</button></div>
<div id="about" class="ov hide"><div class="box" style="width:min(560px,92vw);font-size:15px;line-height:1.5">
  <h2 style="margin:0">ℹ️ Sobre o Mecha Barge</h2>
  <p style="margin:0">Jogo isométrico de mechas: defenda a barcaça em ondas, colete carcaças,
  cultive, fabrique armas e evolua seus mechas — solo ou em grupo de até 8 jogadores.</p>
  <p style="margin:0">Feito por <b>Ygor</b>.</p>
  <h3 style="margin:6px 0 0">Redes sociais</h3>
  <div style="display:flex;flex-direction:column;gap:4px">
    <a href="https://www.instagram.com/ygor.velasquez" target="_blank" rel="noopener" style="color:#7dd3fc">📷 Instagram: @ygor.velasquez</a>
    <a href="https://www.facebook.com/profile.php?id=100003974570593" target="_blank" rel="noopener" style="color:#7dd3fc">👍 Facebook: Ygor Velasquez</a>
    <a href="https://www.threads.com/@ygor.velasquez" target="_blank" rel="noopener" style="color:#7dd3fc">🧵 Threads: @ygor.velasquez</a>
  </div>
  <h3 style="margin:6px 0 0">💾 Conta local</h3>
  <p style="margin:0">Sua conta fica só neste aparelho. Sem backup, não há recuperação se perder o aparelho — exportar é o backup.</p>
  <div style="display:flex;gap:8px;flex-wrap:wrap">
    <button type="button" id="b-account-export" style="flex:1 1 180px;min-height:52px">⬇️ Exportar conta</button>
    <button type="button" id="b-account-import" style="flex:1 1 180px;min-height:52px">⬆️ Importar conta</button>
  </div>
  <input type="file" id="in-account-file" accept=".json,.txt,application/json,text/plain" class="hide" aria-label="Arquivo de backup da conta">
  <p id="account-backup-status" role="status" aria-live="polite" style="margin:0;min-height:1.4em"></p>
  <div id="account-import-confirm" class="hide" style="border:1px solid #f59e0b;border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:8px">
    <p id="account-import-summary" style="margin:0"></p>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button type="button" id="b-account-import-confirm" style="flex:1 1 180px;min-height:52px">Substituir save atual</button>
      <button type="button" id="b-account-import-cancel" style="flex:1 1 140px;min-height:52px">Cancelar</button>
    </div>
  </div>
  <h3 style="margin:6px 0 0">Créditos</h3>
  <ul style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px">
    <li>Gráficos: <a href="https://kenney.nl" target="_blank" rel="noopener" style="color:#7dd3fc">Kenney</a> (kenney.nl)</li>
    <li>Ícones das habilidades e categorias: <a href="https://game-icons.net" target="_blank" rel="noopener" style="color:#7dd3fc">game-icons.net</a> — Lorc, Delapouite, Skoll e Caro Asercion (CC BY 3.0)</li>
    <li>Efeitos sonoros: arquivos de som do projeto e sons gerados no próprio jogo</li>
  </ul>
  <div class="menu-foot"><button id="b-about-close" class="menu-foot-close">Fechar</button><button type="button" class="menu-help-btn" data-menu-help="sobre" aria-label="Ajuda: Sobre">?</button></div>
</div></div>
<div id="hud" class="hide">
  <div id="h-wave" class="hud-plate"></div>
  <button id="b-wave-toggle" type="button" aria-controls="h-wave" aria-expanded="true" aria-label="Recolher painel da onda" title="Recolher painel da onda"><span aria-hidden="true">‹</span></button>
  <div id="h-loot"></div>
  <div id="h-me" class="hud-plate"></div>
</div>
<div id="prompt" class="hide"></div>
<div id="log"></div>
<div id="vote" class="ov hide"><div class="box">
  <h2>Pausa entre ondas</h2>
  <p id="vote-info"></p>
  <div class="row">
    <button id="b-stay">✅ Ficar (Y / B3)</button>
    <button id="b-leave">🚀 Extrair (N / B2)</button>
  </div>
</div></div>
<div id="vault" class="ov hide"><div class="box wide">
  <h2>${catIcon("cofre","24px")} Cofre</h2>
  <p id="vault-info"></p>
  <div class="row">
    <select id="vault-filter-size">
      <option value="">Todos os tamanhos</option>
      <option value="S">Pequenas (P)</option>
      <option value="M">Médias (M)</option>
      <option value="L">Grandes (G)</option>
      <option value="X">Exaltadas (X)</option>
    </select>
    <select id="vault-filter-kind">
      <option value="">Todos os tipos</option>
      <option value="ranged">Distância</option>
      <option value="melee">Corpo a corpo</option>
    </select>
    <input id="vault-filter-search" placeholder="Buscar arma">
  </div>
  <div id="vault-upgrades"></div>
  <div id="vault-configs" class="grid"></div>
  <div id="vault-list" class="grid"></div>
  <div class="menu-foot"><button id="b-vault-close" class="menu-foot-close">Fechar</button><button type="button" class="menu-help-btn" data-menu-help="arsenal" aria-label="Ajuda: Inventário / Arsenal">?</button></div>
</div></div>
<div id="craft" class="ov hide"><div class="box wide">
  <h2>${catIcon("fabricacao","24px")} Área de Fabricação</h2>
  <div id="craft-tabs"></div>
  <div id="craft-tab-ver">
  <p id="craft-info"></p>
  <h3>Em andamento</h3>
  <div id="craft-queue"></div>
  </div>
  <div id="craft-tab-armas" class="hide">
  <h3>Armas (P/M 1h • G/X 3h • até 3 cristais escolhidos por você)</h3>
  <div class="filter-bar">
    <input type="search" id="craft-filter-query" placeholder="🔎 Buscar arma…" aria-label="Buscar arma">
    <select id="craft-filter-kind" aria-label="Filtrar por tipo">
      <option value="">Todos os tipos</option>
      <option value="ranged">🔫 Tiro</option>
      <option value="melee">⚔️ Corpo a corpo</option>
    </select>
    <select id="craft-filter-size" aria-label="Filtrar por tamanho">
      <option value="">Todos os tamanhos</option>
      <option value="S">Pequenas</option><option value="M">Médias</option>
      <option value="L">Grandes</option><option value="X">Exaltadas</option>
    </select>
  </div>
  <div id="craft-weapons" class="grid"></div>
  </div>
  <div id="craft-tab-links" class="hide">
    <p class="agro-hint">Links ligam círculos adjacentes do mecha (tela Círculos, na Montagem). A peça é permanente: remover o link devolve ela ao estoque.</p>
    <div id="craft-links" class="grid"></div>
  </div>
  <div id="craft-tab-mechas" class="hide">
  <h3>Mechas (5h • até 3 glândulas + 3 cristais)</h3>
  <div id="craft-mechs" class="grid"></div>
  </div>
  <div class="menu-foot"><button id="b-craft-close" class="menu-foot-close">Fechar</button><button type="button" class="menu-help-btn" data-menu-help="fabricacao" aria-label="Ajuda: Fabricação">?</button></div>
</div></div>
<div id="lapidation" class="ov hide"><div class="box wide">
  <h2>${catIcon("lapidacao","24px")} Lapidação</h2>
  <div id="lap-body"></div>
  <div class="menu-foot"><button id="b-lapidation-close" class="menu-foot-close">Fechar</button><button type="button" class="menu-help-btn" data-menu-help="lapidacao" aria-label="Ajuda: Lapidação">?</button></div>
</div></div>
<div id="biolab" class="ov hide"><div class="box wide">
  <h2>${catIcon("biolab","24px")} Biolaboratório</h2>
  <div id="biolab-body"></div>
  <div class="menu-foot"><button id="b-biolab-close" class="menu-foot-close">Fechar</button><button type="button" class="menu-help-btn" data-menu-help="biolaboratorio" aria-label="Ajuda: Biolaboratório">?</button></div>
</div></div>
<div id="agroarea" class="ov hide"><div class="box wide">
  <h2>${catIcon("agroarea","24px")} Agroárea</h2>
  <div id="agroarea-body"></div>
  <div class="menu-foot"><button id="b-agroarea-close" class="menu-foot-close">Fechar</button><button type="button" class="menu-help-btn" data-menu-help="agroarea" aria-label="Ajuda: Agroárea">?</button></div>
</div></div>
<div id="term" class="ov hide"><div class="box wide">
  <h2>Terminal da Barcaça</h2>
  <p id="term-info"></p>
  <div class="row">
    <button id="b-tab-upgrades">Upgrades</button>
    <button id="b-tab-weapons">Armas</button>
  </div>
  <div id="term-list" class="grid"></div>
  <div id="term-weapons" class="hide"></div>
  <div class="row">
    <button id="b-repair">🔧 Reparar +80 (20 Mat)</button>
    <button id="b-travel">🧭 Procurar novo local</button>
    <button id="b-term-close">Fechar</button>
  </div>
</div></div>
<div id="travel-vote" class="ov hide"><div class="box">
  <h2 id="travel-vote-title"></h2>
  <p id="travel-vote-info"></p>
  <div class="row">
    <button id="b-travel-yes">✅ Sim</button>
    <button id="b-travel-no">❌ Não</button>
  </div>
</div></div>
<div id="pause" class="ov hide"><div class="box">
  <h2>Pausa</h2>
  <button id="b-resume">Continuar</button>
  <button id="b-quit">Sair da partida</button>
</div></div>
<div id="end" class="ov hide"><div class="box">
  <h2 id="end-t"></h2>
  <p id="end-d"></p>
  <div class="row">
    <button id="b-end-lobby">Voltar ao lobby</button>
    <button id="b-end-world" class="hide">🪐 Entrar em outro mundo</button>
  </div>
</div></div>
<div id="devp" class="hide"></div>`);

  const _vm = $("v-mat"); if (_vm) _vm.textContent = vault.mat;
  $("v-diag").textContent = vault.diag;
  $("in-name").value = localStorage.getItem(NAME_KEY) || "";
  $("sel-mech").value = S.selectedMech;
  // Prévia do piloto no palco, embaixo do mecha, só com a Aparência
  // aberta (Ygor 2026-12-28): mesmo sprite/cor do jogo, ao vivo.
  function drawHangarPilotPreview() {
    const canvas = $("hangar-pilot-canvas");
    const ctx2 = canvas?.getContext("2d");
    if (!ctx2) return;
    ctx2.clearRect(0, 0, canvas.width, canvas.height);
    ctx2.beginPath();
    ctx2.ellipse(canvas.width / 2, canvas.height - 18, 44, 12, 0, 0, 6.29);
    ctx2.fillStyle = (vault.pilotColor || "#94a3b8") + "66";
    ctx2.fill();
    const path = "sprites/actors/agent/Human_0_Idle0.png";
    const raw = img(path);
    if (!raw) {
      ctx2.beginPath();
      ctx2.arc(canvas.width / 2, canvas.height / 2, 34, 0, 6.29);
      ctx2.fillStyle = vault.pilotColor || "#94a3b8";
      ctx2.fill();
      // Sprite ainda carregando: redesenha quando chegar, se seguir aberta.
      const pending = IMG.get(path);
      if (pending && !pending.dataset.looksRetry) {
        pending.dataset.looksRetry = "1";
        pending.addEventListener("load", () => {
          delete pending.dataset.looksRetry;
          if (!$("hangar-looks")?.classList.contains("hide")) drawHangarPilotPreview();
        }, { once: true });
      }
      return;
    }
    const sprite = tintedPilot(raw, path, vault.pilotColor || "#94a3b8");
    // Corpo ocupa o centro do canvas 256×512: recorta pra piloto legível.
    const sw = raw.naturalWidth / 2, sh = raw.naturalHeight;
    const dh = canvas.height - 24, dw = dh * (sw / sh);
    ctx2.drawImage(sprite, raw.naturalWidth / 4, 0, sw, sh,
      (canvas.width - dw) / 2, 4, dw, dh);
  }
  function refreshPilotColors() {
    const owned = new Set(["normais", ...(vault.pilotColorPacks || [])]);
    const ownedColors = Object.entries(PILOT_COLOR_PACKS)
      .filter(([packId]) => owned.has(packId))
      .flatMap(([, pack]) => pack.colors);
    if (!ownedColors.includes(vault.pilotColor) && vault.pilotColor !== "#94a3b8") vault.pilotColor = "#94a3b8";
    $("pilot-color-swatch").style.background = vault.pilotColor;
    drawHangarPilotPreview();
    $("pilot-color-packs").innerHTML = Object.entries(PILOT_COLOR_PACKS)
      .filter(([packId, pack]) => pack.cost > 0 && !owned.has(packId))
      .map(([packId, pack]) =>
        `<button data-pilot-pack-buy="${packId}" ${vault.mat < pack.cost ? "disabled" : ""}>🎨 Piloto ${pack.name} — ${pack.cost} Mat${packColorStrip(pack.colors)}</button>`).join("");
    const _vm = $("v-mat"); if (_vm) _vm.textContent = vault.mat;
  }
  const openPilotColorPicker = () => {
    const owned = new Set(["normais", ...(vault.pilotColorPacks || [])]);
    openColorPicker({
      title: "Cor do piloto",
      current: vault.pilotColor,
      groups: Object.entries(PILOT_COLOR_PACKS)
        .filter(([packId]) => owned.has(packId))
        .map(([, pack]) => ({ name: pack.name, colors: pack.colors.map((color, index) =>
          ({ value: color, bg: color, label: `${pack.name} ${index + 1}` })) })),
      onPick: color => {
        vault.pilotColor = color;
        $("pilot-color-swatch").style.background = vault.pilotColor;
        drawHangarPilotPreview();
        saveVault();
        if (S.online && !S.isHost) sendMechChoice();
      }
    });
  };
  $("btn-pilot-color").onclick = openPilotColorPicker;
  $("pilot-color-swatch").onclick = openPilotColorPicker;
  $("pilot-color-packs").onclick = event => {
    const packId = event.target.closest("button[data-pilot-pack-buy]")?.dataset.pilotPackBuy;
    const pack = PILOT_COLOR_PACKS[packId];
    if (!pack || vault.mat < pack.cost) return;
    vault.pilotColorPacks = [...new Set([...(vault.pilotColorPacks || []), packId])];
    vault.mat -= pack.cost;
    saveVault();
    refreshPilotColors();
  };
  refreshPilotColors();
  bindPaintLobby();
  // Hangar: a prévia pintada (com quadriculado do footprint) vira o
  // mecha grande do palco; tocar nela abre as configurações.
  const stageSlot = $("hangar-stage-slot");
  const previewFigure = $("mech-paint-preview");
  if (stageSlot && previewFigure) {
    stageSlot.appendChild(previewFigure);
    previewFigure.title = "Ver configurações";
    previewFigure.addEventListener("click", () => { closeLooks(); openHangarPanel(); });
  }
  // Aparência: painel deslizando da direita, igual à Montagem, com o
  // mecha menor no palco à esquerda e o piloto junto dele (Ygor
  // 2026-12-28). Pintura e cor do piloto editam ali, prévia ao vivo.
  function updateLooksTitle() {
    const mech = MECHS[S.selectedMech];
    const el = $("looks-mech-name");
    if (el && mech) el.textContent = `${mech.name} nível ${progressionOf(S.selectedMech).level}/10 • pintura do mecha e aparência do piloto`;
  }
  function openLooks() {
    if (!$("hangar-panel")?.classList.contains("hide")) closeHangarPanel();
    updateLooksTitle();
    $("hangar-looks").classList.remove("hide");
    $("lobby")?.classList.add("looks-open");
    $("hangar-pilot-preview")?.classList.remove("hide");
    drawHangarPilotPreview();
  }
  function closeLooks() {
    $("hangar-looks").classList.add("hide");
    $("lobby")?.classList.remove("looks-open");
    $("hangar-pilot-preview")?.classList.add("hide");
  }
  $("b-hangar-configs").onclick = () => { closeLooks(); closePilotPanel(); openHangarPanel(); };
  $("b-pilot").onclick = () => { closeLooks(); openPilotPanel(); };
  $("pilot-panel-close").onclick = () => closePilotPanel();
  $("b-pilot-close").onclick = () => closePilotPanel();
  $("hangar-panel-close").onclick = () => closeHangarPanel();
  $("b-montagem-close").onclick = () => closeHangarPanel();
  $("b-looks-close").onclick = closeLooks;
  $("looks-panel-close").onclick = closeLooks;
  document.querySelectorAll("[data-menu-help]").forEach(btn => {
    btn.onclick = () => openMenuHelp(btn.dataset.menuHelp);
  });
  window.addEventListener("popstate", () => { if (hangarPanelHistory) closeHangarPanel(true); });
  $("hangar-prev").onclick = () => cycleHangarMech(-1);
  $("hangar-next").onclick = () => cycleHangarMech(1);
  $("b-hangar-looks").onclick = () => {
    closePilotPanel();
    if ($("hangar-looks").classList.contains("hide")) openLooks();
    else closeLooks();
  };
  setupLobbyBackground($("lobby"));
  preloadLobby();

  $("sel-input").onchange = e => S.inputMode = e.target.value;
  $("sel-mech").onchange = e => {
    S.selectedMech = e.target.value;
    persistSelectedMech();
    refreshLobbyMechs();
    if (!$("hangar-panel")?.classList.contains("hide")) renderHangarPanel();
    if (!$("hangar-looks")?.classList.contains("hide")) updateLooksTitle();
    if (S.online && !S.isHost) sendMechChoice();
  };
  $("b-solo").onclick = () => {
    if (!$("lapidation").classList.contains("hide")) closeLapidation();
    if (!guardMechPlayable()) return;
    clearPendingGroupJoin();
    S.online = false;
    S.isHost = true;
    S.myId = "host";
    S.code = null;
    S.roster = [{ id: "host", name: myName(), mechType: S.selectedMech, pilotColor: vault.pilotColor, vault: vaultSnapshot(), loadouts: mechLoadouts(S.selectedMech), pilotWeapon: vault.pilotWeapon, upgrades: upgradesSnapshot(), progression: progressionOf(S.selectedMech) }];
    // Solo: primeiro o modo (Campanha ou Expedição Comum), depois
    // o mundo. Área de testes com bioma pula direto, como antes.
    if (TEST_MODE && pendingTestBiome) openWorldSelect();
    else openModeSelect();
  };
  $("b-mode-expedition").onclick = () => {
    $("mode-select").classList.add("hide");
    openWorldSelect();
  };
  $("b-mode-campaign").onclick = () => {
    $("mode-select").classList.add("hide");
    openCampaignWorldSelect();
  };
  $("b-mode-cancel").onclick = () => $("mode-select").classList.add("hide");
  $("b-host").onclick = () => {
    if (!$("lapidation").classList.contains("hide")) closeLapidation();
    if (!guardMechPlayable()) return;
    clearPendingGroupJoin();
    S.myId = "host";
    S.online = true;
    S.isHost = true;
    S.code = genCode();
    S.roster = [{ id: "host", name: myName(), mechType: S.selectedMech }];
    Net.host(S.code);
    $("b-start").classList.remove("hide");
    renderRoom();
  };
  $("b-join").onclick = () => {
    clearPendingGroupJoin();
    const code = $("in-code").value.trim().toUpperCase();
    if (code.length < 4 || code.length > 6) return showToast("Código inválido");
    readLobbySelection();
    S.online = true;
    S.isHost = false;
    S.code = code;
    Net.join(code, myName());
    $("room").textContent = "Conectando...";
    setTimeout(sendMechChoice, 600);
  };
  $("b-start").onclick = () => { if (guardMechPlayable()) openWorldSelect(); };
  $("b-world-cancel").onclick = () => {
    $("world-select").classList.add("hide");
    if (worldSelectMode === "campaign") openModeSelect();
  };
  $("world-choices").onclick = event => pickWorldCard(event, pendingWorldChoices);
  $("world-visited").onclick = event => pickWorldCard(event, pendingVisitedChoices);
  $("b-end-lobby").onclick = () => returnToLobby();
  $("b-end-world").onclick = () => {
    // Extraiu e quer seguir: volta ao lobby por baixo (grupo/sala
    // preservados) e abre Escolher mundo direto, sem clique extra.
    returnToLobby();
    openWorldSelect();
  };
  $("b-travel-cancel").onclick = () => act({ t: "travelCancel" });
  $("chk-dev").onchange = e => {
    if (!e.target.checked) {
      // Desmarcar de propósito desliga e apaga a persistência.
      S.dev.on = false;
      S.dev.own = false;
      clearDevState(localStorage);
      $("devp").classList.add("hide");
      return;
    }
    if (!(!S.isHost && S.dev.allowedByHost) && prompt("Código de acesso Dev:") !== DEV_CODE) {
      e.target.checked = false;
      return showToast("Código inválido");
    }
    S.dev.on = true;
    S.dev.own = true; // ativou com o código: persiste entre telas/reload
    saveDevState(localStorage, S.dev);
    buildDev();
  };
  $("b-stay").onclick = () => vote("stay");
  $("b-leave").onclick = () => vote("leave");
  $("b-repair").onclick = () => act({ t: "repair" });
  $("b-travel").onclick = () => act({ t: "travelSearch" });
  $("b-travel-yes").onclick = () => { act({ t: "travelVote", c: "yes" }); $("travel-vote").classList.add("hide"); };
  $("b-travel-no").onclick = () => { act({ t: "travelVote", c: "no" }); $("travel-vote").classList.add("hide"); };
  completeCraftQueue();
  refreshLobbyMechs();
  showCrystalReveal();
  const craftTimer = setInterval(() => {
    const craftDone = completeCraftQueue();
    const cylDone = completeFusionCylinders(vault);
    if (cylDone.built.length || cylDone.combinations.length) {
      saveVault();
      const done = cylDone.combinations[cylDone.combinations.length - 1];
      if (done) {
        lapState.fuseResult = done;
        lapState.uid = done.crystal.uid;
        showToast(`🧬 Combinação pronta: saiu ${crystalLabel(done.crystal)}.`);
      } else showToast("Cilindro de fusão pronto pra combinar.");
      if (!$("lapidation").classList.contains("hide")) renderLapidation();
    }
    if (craftDone) { refreshLobbyMechs(); if (!$("craft").classList.contains("hide")) renderCraft(); }
  }, 30000);
  craftTimer.unref?.();
  // Clicar fora da caixa fecha a área (Ygor 2026-12-25), com o mesmo
  // comportamento do botão Fechar. Arrastar rolagem começando dentro
  // não fecha: só fecha se o toque começou E terminou fora.
  const closeOnOutside = (overlay, close) => {
    let downOutside = false;
    overlay.addEventListener("pointerdown", e => {
      downOutside = e.target === overlay;
    });
    overlay.addEventListener("click", e => {
      if (downOutside && e.target === overlay) close();
      downOutside = false;
    });
  };
  const closeAbout = () => $("about").classList.add("hide");
  $("b-about").onclick = () => $("about").classList.remove("hide");
  $("b-about-close").onclick = closeAbout;
  closeOnOutside($("about"), closeAbout);

  // Conta local exportável (Ygor 2026-12-28): arquivo JSON com o save
  // inteiro é o backup. Exportar tenta compartilhar o arquivo; no
  // navegador baixa; no aplicativo (WebView sem download de blob
  // garantido) cai pra compartilhar/copiar o texto do backup.
  const accountStatus = message => { $("account-backup-status").textContent = message; };
  let pendingAccountImport = null;
  const clearPendingAccountImport = () => {
    pendingAccountImport = null;
    $("account-import-confirm").classList.add("hide");
    $("in-account-file").value = "";
  };
  $("b-account-export").onclick = async () => {
    try {
      saveVault();
      const now = new Date();
      const account = buildAccountExport({
        vault,
        visitedWorlds: loadVisitedWorlds(),
        playerName: $("in-name").value,
        muted: isMuted(),
        wavePanelCollapsed: (() => {
          try { return localStorage.getItem(WAVE_PANEL_KEY) === "1"; } catch { return false; }
        })(),
        gameVersion: GAME_VERSION,
        exportedAt: now
      });
      const text = serializeAccountExport(account);
      const fileName = accountFileName(now);
      const file = typeof File !== "undefined"
        ? new File([text], fileName, { type: "application/json" }) : null;
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Conta do Mecha Barge" });
        accountStatus("Backup pronto pra guardar onde você quiser.");
        return;
      }
      if (!inNativeApp()) {
        const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        accountStatus(`Backup baixado: ${fileName}`);
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: "Conta do Mecha Barge", text });
        accountStatus("Backup pronto pra guardar onde você quiser.");
        return;
      }
      await navigator.clipboard.writeText(text);
      accountStatus("Backup copiado. Cole num arquivo de texto e guarde — ele é a sua conta.");
    } catch (error) {
      if (error?.name === "AbortError") return; // jogador cancelou o compartilhar
      accountStatus("Não deu pra exportar agora. Tente de novo.");
    }
  };
  $("b-account-import").onclick = () => $("in-account-file").click();
  $("in-account-file").onchange = async event => {
    const file = event.target.files?.[0];
    clearPendingAccountImport();
    if (!file) return;
    try {
      const parsed = parseAccountImport(await file.text());
      if (!parsed.ok) {
        accountStatus(parsed.reason);
        showToast(parsed.reason, 5000);
        return;
      }
      pendingAccountImport = parsed.account;
      const when = pendingAccountImport.exportedAt
        ? new Date(pendingAccountImport.exportedAt).toLocaleString("pt-BR") : "data desconhecida";
      $("account-import-summary").textContent =
        `Backup de ${when}. Importar substitui o save atual deste aparelho pelo do arquivo. `
        + "Se quiser guardar o atual, cancele e exporte antes.";
      $("account-import-confirm").classList.remove("hide");
      accountStatus("Confira e confirme pra substituir o save atual.");
    } catch {
      accountStatus("Não deu pra ler esse arquivo. O save atual não foi mexido.");
    }
  };
  $("b-account-import-cancel").onclick = () => {
    clearPendingAccountImport();
    accountStatus("Importação cancelada. O save atual não foi mexido.");
  };
  $("b-account-import-confirm").onclick = () => {
    if (!pendingAccountImport) return;
    const result = applyAccountImport(localStorage, pendingAccountImport, {
      vault: ACTIVE_SAVE_KEY,
      visitedWorlds: VISITED_KEY,
      playerName: NAME_KEY,
      muted: "mbarge_muted",
      wavePanelCollapsed: WAVE_PANEL_KEY
    }, { confirmed: true });
    if (!result.ok) {
      accountStatus("Não deu pra gravar o backup neste aparelho. O save atual foi mantido.");
      return;
    }
    clearPendingAccountImport();
    accountStatus("Conta importada. Recarregando o jogo…");
    setTimeout(() => location.reload(), 600);
  };
  const closeCraft = () => {
    $("craft").classList.add("hide"); unmountWeapon3D(); refreshLobbyMechs();
    if (S.online && !S.isHost) sendMechChoice();
  };
  $("b-craft").onclick = () => {
    if (!$("lapidation").classList.contains("hide")) closeLapidation(); readLobbySelection(); renderCraft(); $("craft").classList.remove("hide"); markMenuSeenAndRefresh("fabricacao"); };
  $("b-craft-close").onclick = closeCraft;
  for (const id of ["craft-filter-kind", "craft-filter-size"]) {
    const el = $(id);
    if (el) el.onchange = renderCraft;
  }
  const craftQueryEl = $("craft-filter-query");
  if (craftQueryEl) craftQueryEl.oninput = () => {
    renderCraft();
    const again = $("craft-filter-query");
    again?.focus(); again?.setSelectionRange(again.value.length, again.value.length);
  };
  closeOnOutside($("craft"), closeCraft);
  let lapFreshAtOpen = [];
  const closeLapidation = () => {
    // Saiu da lapidação: cristal novo que estava lá conta como
    // visto (só o retrato da abertura — ganho durante a visita
    // continua novo até a próxima).
    if (markAllCrystalsSeen(vault, lapFreshAtOpen)) saveVault();
    lapFreshAtOpen = [];
    lapState.cylBuildOpen = false;
    unmountCrystal3D();
    $("lapidation").classList.add("hide"); refreshLobbyMechs();
    if (S.online && !S.isHost) sendMechChoice();
  };
  $("b-lapidation").onclick = () => {
    readLobbySelection();
    // Tirar o hide ANTES de desenhar: o cristal 3D monta no render
    // e desistia por achar a janela ainda escondida (Ygor nao via).
    $("lapidation").classList.remove("hide");
    try { renderLapidation(); }
    catch (error) { console.warn("Falha ao desenhar a Lapidação.", error); }
    // Visto gravado já na abertura (por uid): sair por qualquer
    // caminho — Fechar, fora, voltar do Android, fechar o app,
    // outra área — não deixa o cristal novo de novo.
    lapFreshAtOpen = lapidationFreshUids(vault);
    if (markLapidationVisitSeen(vault)) saveVault();
    markMenuSeenAndRefresh("lapidacao");
  };
  // Sair sem fechar a janela também conta como visita encerrada.
  window.addEventListener("pagehide", () => {
    if (!$("lapidation").classList.contains("hide")
        && markAllCrystalsSeen(vault, lapFreshAtOpen)) saveVault();
  });
  $("b-lapidation-close").onclick = closeLapidation;
  closeOnOutside($("lapidation"), closeLapidation);
  const closeBiolab = () => {
    $("biolab").classList.add("hide"); unmountGland3D(); refreshLobbyMechs();
    if (S.online && !S.isHost) sendMechChoice();
  };
  $("b-biolab").onclick = () => {
    if (!$("lapidation").classList.contains("hide")) closeLapidation();
    readLobbySelection();
    try { renderBiolab(); }
    catch (error) { console.warn("Falha ao desenhar o Biolaboratório.", error); }
    $("biolab").classList.remove("hide");
    markMenuSeenAndRefresh("biolaboratorio");
  };
  $("b-biolab-close").onclick = closeBiolab;
  closeOnOutside($("biolab"), closeBiolab);
  const closeAgroarea = () => {
    $("agroarea").classList.add("hide");
    if (agroTimer) { clearInterval(agroTimer); agroTimer = null; }
    refreshLobbyMechs();
    if (S.online && !S.isHost) sendMechChoice();
  };
  $("b-agroarea").onclick = () => {
    if (!$("lapidation").classList.contains("hide")) closeLapidation();
    readLobbySelection();
    try { renderAgroarea(); }
    catch (error) { console.warn("Falha ao desenhar a Agroárea.", error); }
    $("agroarea").classList.remove("hide");
    markMenuSeenAndRefresh("agroarea");
    // Contagem regressiva do cultivo/fertilizante enquanto a tela
    // está aberta; fecha a tela, o relógio para junto.
    if (agroTimer) clearInterval(agroTimer);
    agroTimer = setInterval(() => {
      if ($("agroarea").classList.contains("hide")) {
        clearInterval(agroTimer); agroTimer = null; return;
      }
      // Só o relógio anda a cada segundo (reconstruir a tela comeria o
      // toque); quando um cultivo fica pronto ou o fertilizante acaba,
      // aí sim redesenha pra trocar os botões.
      let virada = false;
      document.querySelectorAll("[data-agro-countdown]").forEach(el => {
        const left = Number(el.dataset.agroCountdown) - Date.now();
        if (left <= 0) virada = true;
        else el.textContent = (el.dataset.agroCountdownPrefix || "")
          + fmtCountdown(left);
      });
      if (virada) renderAgroarea();
    }, 1000);
  };
  $("b-agroarea-close").onclick = closeAgroarea;
  closeOnOutside($("agroarea"), closeAgroarea);
  $("b-vault").onclick = () => {
    if (!$("lapidation").classList.contains("hide")) closeLapidation();
    readLobbySelection();
    vaultConfigIndex = 0;
    // Abrir sempre: se alguma parte falhar ao desenhar, o erro vai pro
    // console e a área abre mesmo assim (nada de botão morto).
    try { renderVault(); }
    catch (error) { console.warn("Falha ao desenhar o Inventário/Arsenal.", error); }
    $("vault").classList.remove("hide");
    markMenuSeenAndRefresh("arsenal");
  };
  const closeVault = () => {
    $("vault").classList.add("hide"); unmountWeapon3D();
    const _vm = $("v-mat"); if (_vm) _vm.textContent = vault.mat;
    if (S.online && !S.isHost) sendMechChoice();
  };
  $("b-vault-close").onclick = closeVault;
  closeOnOutside($("vault"), closeVault);
  for (const id of ["vault-filter-size", "vault-filter-kind"]) {
    $(id).onchange = renderVault;
  }
  $("vault-filter-search").oninput = renderVault;
  $("b-tab-upgrades").onclick = () => {
    $("term-list").classList.remove("hide");
    $("term-weapons").classList.add("hide");
  };
  $("b-tab-weapons").onclick = () => {
    $("term-list").classList.add("hide");
    $("term-weapons").classList.remove("hide");
    termWeaponsSignature = "";
    renderTerminalWeapons();
  };
  const closeTerm = () => $("term").classList.add("hide");
  $("b-term-close").onclick = closeTerm;
  closeOnOutside($("term"), closeTerm);
  $("term-list").onclick = e => {
    const upgrade = e.target.dataset?.buy;
    if (upgrade) act({ t: "buy", u: upgrade });
  };
  $("b-resume").onclick = togglePause;
  $("b-quit").onclick = () => {
    $("pause").classList.add("hide");
    if (S.isHost) hostEnd(getGameCtx());
    else {
      Net.peer?.destroy();
      showEnd("Você saiu", "Saiu no meio da onda: loot perdido.", { role: "solo" });
    }
  };
}

function readLobbySelection() {
  localStorage.setItem(NAME_KEY, myName());
  const device = $("sel-dev")?.value || "auto";
  const isTouch = matchMedia("(pointer:coarse)").matches
    || navigator.maxTouchPoints > 0 || "ontouchstart" in window;
  S.device = device === "auto" ? (isTouch ? "mobile" : "pc") : device;
  S.inputMode = $("sel-input")?.value || "keyboard";
  S.selectedMech = $("sel-mech")?.value || S.selectedMech || "Watcher";
  persistSelectedMech();
}

function sendMechChoice() {
  try {
    Net.send({ t: "mechSelect", mechType: S.selectedMech, pilotColor: vault.pilotColor, paint: readVaultPaint().colors, vault: vaultSnapshot(), loadouts: mechLoadouts(S.selectedMech), pilotWeapon: vault.pilotWeapon, upgrades: upgradesSnapshot(), progression: progressionOf(S.selectedMech) });
  } catch (error) {
    console.warn("A escolha do mecha ainda não pôde ser enviada.", error);
  }
}

const myName = () => ($("in-name").value.trim() || "Piloto").slice(0, 12);

function genCode(length = 4) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length }, () => chars[Math.random() * chars.length | 0]).join("");
}

function renderRoom() {
  const room = $("room");
  room.replaceChildren();
  if (S.code) {
    const code = document.createElement("b");
    code.style.cssText = "color:#fbbf24;font-size:18px";
    code.textContent = S.code;
    room.append("Sala: ", code, ` (${S.roster.length}/8)`, document.createElement("br"));
  }
  S.roster.forEach((player, index) => {
    const row = document.createElement("div");
    row.style.color = COLORS[index] || "";
    row.textContent = `● ${player.name} — ${player.mechType || "Watcher"}${index === 0 ? " (host)" : ""}`;
    room.append(row);
  });
}

// Sons a partir do estado sincronizado: skillSeq muda quando qualquer
// jogador usa skill; tiros amigáveis novos disparam o laser (com throttle
// no módulo de áudio); escudo da barcaça sobe/cai; aviso de pulso só apita no dev.
const audioSeen = { skillSeq: new Map(), dryClickSeq: new Map(), shots: 0, shield: null, pulseWarn: 0 };
let wreckSeen = 0;
function observeWreckHint(view) {
  const me = (view?.players || []).find(player => player.id === S.myId);
  const wreck = me?.wreck || 0;
  if (wreck > 0 && wreckSeen <= 0 && (vault.wreckHintsShown || 0) < 3) {
    vault.wreckHintsShown = (vault.wreckHintsShown || 0) + 1;
    saveVault();
    showToast("💥 Mecha quebrado — você saiu a pé, só com a pistola. "
      + "Volte pra barcaça pra gerar seu mecha de novo, com HP cheio; "
      + "ou fique por perto: ele reinicia sozinho em 12s onde quebrou. "
      + "A pé você atira e pega itens, perto da barcaça o mecha "
      + "recupera vida, e um colega pode rebocar seu mecha caído "
      + "até lá.", 9000);
  }
  wreckSeen = wreck;
}
function observeAudioState(view) {
  if (!view || ended) return;
  try {
    for (const player of view.players || []) {
      const prev = audioSeen.skillSeq.get(player.id);
      if (prev != null && (player.skillSeq || 0) > prev)
        playSkill(player.mechType, player.lastSkill || 1, player.buffSel || 0);
      audioSeen.skillSeq.set(player.id, player.skillSeq || 0);
      const prevClick = audioSeen.dryClickSeq.get(player.id);
      if (prevClick != null && (player.dryClickSeq || 0) > prevClick) playDryClick();
      audioSeen.dryClickSeq.set(player.id, player.dryClickSeq || 0);
    }
    const friendlyShots = (view.shots || []).filter(shot => shot.f === "p").length;
    if (friendlyShots > audioSeen.shots) playShot();
    audioSeen.shots = friendlyShots;
    const me = (view.players || []).find(player => player.id === S.myId);
    const barge = view.barges?.[me?.base ?? 0];
    if (barge) {
      if (audioSeen.shield != null) {
        if (audioSeen.shield <= 0 && barge.shield > 0) playShieldUp();
        else if (audioSeen.shield > 0 && barge.shield <= 0) playShieldDown();
      }
      audioSeen.shield = barge.shield;
    }
    const warn = view.pulseWarnT || 0;
    if (S.dev.on && warn > 0 && audioSeen.pulseWarn <= 0) playTwoTone(0.18);
    audioSeen.pulseWarn = warn;
  } catch {}
}

function log(message, color = "#cbd5e1") {
  const item = document.createElement("div");
  item.textContent = message;
  item.style.color = color;
  $("log").appendChild(item);
  setTimeout(() => item.remove(), 5000);
}

function say(message, color) {
  log(message, color);
  if (S.online && S.isHost) Net.broadcast({ t: "log", m: message, c: color });
}

// Grupo de retorno pendente (tela final -> lobby, sem reload):
// { role: "stay" } mesma sala · { role: "host"|"join", code } sala nova
// do subgrupo que extraiu · { role: "solo" } lobby sozinho.
let pendingReturnGroup = { role: "solo" };
let pendingGroupJoin = null; // { code, tries, timer } entrada automática
let pendingWorldChoices = [];
let worldSelectMode = "expedition"; // "expedition" | "campaign"
let pendingVisitedChoices = [];

function showEnd(title, description, group = null, { otherWorld = false } = {}) {
  if (!ended) {
    if (/destruída|saiu|perdida/i.test(title)) playLose();
    else if (/extração/i.test(title)) playTwoTone(0.4);
  }
  ended = true;
  if (group) pendingReturnGroup = group;
  mobileHud.disable();
  pcHud.disable();
  $("end-t").textContent = title;
  $("end-d").textContent = description;
  $("b-end-world")?.classList.toggle("hide", !otherWorld);
  $("end").classList.remove("hide");
  // Expedição acabou nesta tela: limpa o estado pra lobby poder
  // receber gente e iniciar outra sem reload (conexão fica de pé).
  G = null;
  VIEW = null;
  snapshotBuffer.clear();
  MAP = null;
}

function extracted(data) {
  const wave = Number(data?.wave) || 0;
  const world = normalizeWorld(data?.world) || S.world;
  saveInventory(data?.inventory, data?.craftedWeapons, false, data?.pendingDiagrams, data?.progression);
  // 12+ ondas: o mundo entra em "Revisitar mundo" (registro separado
  // do cofre), pro host e pros clientes que extraíram.
  const savedWorld = recordVisitedWorld(world, wave);
  const biomeGained = biomeMatTotal(data?.inventory?.biomeMat);
  showEnd("🚀 Extração concluída!",
    `Cofre salvo: ${vault.mat} Mat`
    + (biomeGained ? ` • +${biomeGained} material de bioma` : "")
    + ` • Ondas: ${wave}`
    + (world ? ` • Mundo ${world.code}` : "")
    + (savedWorld ? ` • ${savedWorld.code} entrou em Revisitar mundo` : "")
    + (normalizePacks(data?.inventory?.packs).length
      ? ` • 🎁 ${normalizePacks(data.inventory.packs).map(packLabel).join(" + ")} no cofre` : "")
    + (lastReveal.length ? ` • ${lastReveal.join(" • ")}` : ""),
    data?.group || { role: S.online ? "stay" : "solo" },
    { otherWorld: canChooseWorldAfterExtraction(
        data?.group || { role: S.online ? "stay" : "solo" }, S.isHost) });
  refreshLobbyMechs();
}

function clearPendingGroupJoin() {
  if (pendingGroupJoin?.timer) clearTimeout(pendingGroupJoin.timer);
  pendingGroupJoin = null;
}

// Entrada automática na sala nova do subgrupo: o novo host pode ainda
// não ter clicado "Voltar ao lobby", então tenta de novo por ~60s
// (sem teleporte de sala: quem não entrar vê o erro e entra pelo código).
function joinGroupRoom(code, tries = 0) {
  pendingGroupJoin = { code, tries, timer: null };
  S.online = true;
  S.isHost = false;
  S.code = code;
  Net.join(code, myName());
  $("room").textContent = `Voltando pro lobby do grupo (sala ${code})...`;
}

function retryGroupJoin() {
  if (!pendingGroupJoin) return false;
  const { code, tries } = pendingGroupJoin;
  if (tries >= 40) { clearPendingGroupJoin(); return false; }
  pendingGroupJoin.timer = setTimeout(() => joinGroupRoom(code, tries + 1), 1500);
  return true;
}

// Volta pro lobby SEM reload, preservando o grupo conforme a extração.
function returnToLobby() {
  const group = pendingReturnGroup || { role: "solo" };
  pendingReturnGroup = { role: "solo" };
  ended = false;
  S.paused = false;
  G = null;
  VIEW = null;
  snapshotBuffer.clear();
  MAP = null;
  for (const id of ["end", "hud", "vote", "travel-vote", "travel-boarding", "term", "pause", "world-select", "mode-select"])
    $(id)?.classList.add("hide");
  mobileHud.disable();
  pcHud.disable();
  $("lobby").classList.remove("hide");
  completeCraftQueue();
  refreshLobbyMechs();
  showCrystalReveal();

  if (group.role === "host" && group.code) {
    // Primeiro do subgrupo que extraiu: host da sala nova; os demais
    // entram automaticamente pelo mesmo código. Sem retry de código
    // (retries=0): trocar o código quebraria a entrada dos outros.
    S.online = true;
    S.isHost = true;
    S.myId = "host";
    S.code = group.code;
    S.roster = [{ id: "host", name: myName(), mechType: S.selectedMech }];
    Net.host(group.code, 0);
    $("b-start").classList.remove("hide");
    renderRoom();
    log(`👥 Sala nova do grupo: ${group.code} — os outros entram automaticamente.`, "#7dd3fc");
    return;
  }
  if (group.role === "join" && group.code) {
    $("b-start").classList.add("hide");
    joinGroupRoom(group.code);
    return;
  }
  if (group.role === "stay" && S.online) {
    // Mesma sala/grupo: conexão e roster preservados, host continua
    // host. Cliente reenvia a escolha (cofre/loadout atualizados).
    $("b-start").classList.toggle("hide", !S.isHost);
    renderRoom();
    if (S.isHost) syncRoster();
    else sendMechChoice();
    return;
  }
  // Solo (ou conexão perdida): lobby sozinho, pronto pra outra.
  clearPendingGroupJoin();
  S.online = false;
  S.isHost = true;
  S.myId = "host";
  S.code = null;
  S.roster = [{ id: "host", name: myName(), mechType: S.selectedMech }];
  $("b-start").classList.add("hide");
  renderRoom();
}

// ===== Seleção de mundo (tela intermediária após o lobby) =====
function worldCardHtml(world, index, visited) {
  const esc = text => String(text).replace(/[&<>"]/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const [main, ...others] = world.biomes;
  return `<button type="button" class="world-card" data-world-index="${index}">
    <span class="world-planet" aria-hidden="true"><canvas width="208" height="208"></canvas></span>
    <span class="world-code">${visited ? "↩️ " : "🪐 "}${esc(world.code)}</span>
    <span class="world-biomes">${esc(BIOMES[main]?.nome || main)}${others.length
      ? ` <small>+ ${others.map(id => esc(BIOMES[id]?.nome || id)).join(", ")}</small>` : ""}</span>
    <span class="world-stats">
      <span>👹 Dificuldade dos monstros: <b>${world.difficultyLabel} (${world.difficulty}/5)</b></span>
      <span>🎁 Recompensas: <b>${world.rewardLabel}</b></span>
      <span>🌱 Chance de cultivo: <b>${world.cultivoChance}%</b></span>
      <span>📡 Anomalia comum: <b>${esc(world.anomalyName)}</b></span>
    </span>
  </button>`;
}

function openModeSelect() {
  $("mode-select").classList.remove("hide");
}

function openWorldSelect() {
  // Área de testes com bioma escolhido: entra direto naquele bioma.
  if (TEST_MODE && pendingTestBiome) {
    startAsHost(worldForBiome(pendingTestBiome));
    return;
  }
  worldSelectMode = "expedition";
  $("world-select-title").textContent = "🪐 Escolher mundo";
  $("world-visited-section").classList.remove("hide");
  const visited = loadVisitedWorlds();
  pendingVisitedChoices = visited;
  pendingWorldChoices = generateWorldChoices(3, Math.random,
    visited.map(world => world.code));
  $("world-choices").innerHTML =
    pendingWorldChoices.map((world, i) => worldCardHtml(world, i, false)).join("");
  $("world-visited").innerHTML = visited.length
    ? visited.map((world, i) => worldCardHtml(world, i, true)).join("")
    : `<p class="world-sub">Nenhum mundo visitado ainda — extraia com 12+ ondas pra um mundo entrar aqui.</p>`;
  // Aparência pelo renderizador único (planet-render.js), o mesmo do
  // fundo do lobby: receita guardada, Revisitar mantém a mesma cara.
  const paintPlanets = (containerId, worlds) => {
    document.querySelectorAll(`#${containerId} .world-planet canvas`)
      .forEach((canvas, i) => { if (worlds[i]) renderPlanet(canvas, worlds[i].planet); });
  };
  paintPlanets("world-choices", pendingWorldChoices);
  paintPlanets("world-visited", visited);
  $("world-select-sub").textContent = S.online
    ? "A escolha do host vale pro grupo inteiro."
    : "Escolha o planeta da expedição.";
  $("world-select").classList.remove("hide");
  markMenuSeenAndRefresh("mundo");
}

// Campanha: por enquanto um único mundo de opção (estrutura em
// campaign.js, pronta pro Ygor detalhar). Mesma tela de cards da
// expedição comum, sem a seção de revisitar.
function openCampaignWorldSelect() {
  worldSelectMode = "campaign";
  pendingWorldChoices = campaignWorldChoices();
  pendingVisitedChoices = [];
  $("world-select-title").textContent = "🗺️ Campanha";
  $("world-select-sub").textContent =
    pendingWorldChoices[0]?.campaignDescription || "Escolha o mundo da campanha.";
  $("world-visited-section").classList.add("hide");
  $("world-choices").innerHTML =
    pendingWorldChoices.map((world, i) => worldCardHtml(world, i, false)).join("");
  document.querySelectorAll("#world-choices .world-planet canvas")
    .forEach((canvas, i) => {
      if (pendingWorldChoices[i]) renderPlanet(canvas, pendingWorldChoices[i].planet);
    });
  $("world-select").classList.remove("hide");
}

function pickWorldCard(event, choices) {
  const card = event.target.closest?.("[data-world-index]");
  const world = choices[Number(card?.dataset?.worldIndex)];
  if (!world) return;
  $("world-select").classList.add("hide");
  startAsHost(world);
}

function togglePause() {
  if (!$("term").classList.contains("hide")) {
    $("term").classList.add("hide");
    return;
  }
  if (!MAP || ended) return;
  S.paused = !$("pause").classList.toggle("hide");
}

function canUseTerminal() {
  const me = myP();
  if (!me || me.mode !== "pilot" || me.respawn > 0) return false;
  const barge = VIEW.barges[me.base];
  return !!barge
    && Math.abs(me.pilot.x - barge.x) < (barge.w || 6) / 2 + 1.6
    && Math.abs(me.pilot.y - barge.y) < (barge.d || 8) / 2 + 1.6;
}

function toggleTerminal() {
  const term = $("term");
  if (!term.classList.contains("hide")) {
    term.classList.add("hide");
    return;
  }
  if (!VIEW) return;
  if (!canUseTerminal()) {
    const me = myP();
    log(me && me.mode === "mecha"
      ? "🚶 Saia do mecha para usar o terminal da barcaça."
      : "🚢 Aproxime-se da barcaça a pé para usar o terminal.", "#fbbf24");
    return;
  }
  term.classList.remove("hide");
  activeHud().disable();
  updateHUD._controlsOn = false;
  act({ t: "terminalOpen" }); // apaga a luz roxa de novidade
  renderTerminal();
}

function canUseBarge(player) {
  if (!G || player.mode !== "pilot" || player.respawn > 0) return false;
  const barge = G.barges[player.base];
  return !!barge
    && Math.abs(player.pilot.x - barge.x) < (barge.w || 6) / 2 + 1.6
    && Math.abs(player.pilot.y - barge.y) < (barge.d || 8) / 2 + 1.6;
}

function act(message) {
  if (S.isHost) hostEvent({ ...message, id: S.myId });
  else Net.send(message);
}

function vote(choice) {
  // Votos coletados na pausa: dá pra trocar até a resolução.
  if (VIEW?.phase === "vote") act({ t: "vote", c: choice });
}

// ===================== REDE =====================
Net.onEvent = data => S.isHost ? hostEvent(data) : clientEvent(data);
Net.onInput = (id, data) => {
  const player = G?.players.find(item => item.id === id);
  if (!player) return;
  const old = player.input || {};
  player.input = { ...data };
  for (const key of EDGES) player.input[key] = !!(data[key] || old[key]);
  player.input.reloadWeapon = data.reloadWeapon ?? old.reloadWeapon ?? null;
};
Net.onState = data => {
  snapshotBuffer.push(data);
  VIEW = snapshotBuffer.sample() || data;
  // Árvore/pedra quebrada no host quebra aqui também (mesma seed/id);
  // HP que caiu treme na tela do cliente.
  if (MAP?.decor && data.decorHp) {
    for (const id of applyDecorHp(MAP.decor, data.decorHp)) {
      const deco = MAP.decor[id];
      if (!deco) continue;
      deco.shakeUntil = Date.now() + 250;
      // Folha caindo também na tela do cliente (visual local).
      if (deco.kind !== "rocks")
        spawnLeaves(FALLING_LEAVES, deco, { broke: decorBroken(deco) });
    }
  }
  observeAudioState(VIEW);
  observeWreckHint(VIEW);
};

function syncRoster() {
  Net.broadcast({ t: "roster", roster: S.roster });
  renderRoom();
}

function hostEvent(data) {
  switch (data.t) {
    case "ready":
      S.code = data.code;
      renderRoom();
      break;
    case "error":
      $("room").textContent = "⚠️ " + data.msg;
      break;
    case "hello": {
      if (G) return Net.sendTo(data.id, { t: "busy" });
      if (S.roster.length >= 8) return Net.sendTo(data.id, { t: "full" });
      S.roster.push({ id: data.id, name: (data.name || "Piloto").slice(0, 12), mechType: "Watcher" });
      syncRoster();
      Net.sendTo(data.id, { t: "devPermission", allowed: S.dev.allowClients });
      break;
    }
    case "mechSelect": {
      const player = S.roster.find(item => item.id === data.id);
      const type = typeof data.mechType === "string" && Object.hasOwn(MECHS, data.mechType)
        ? data.mechType : "Watcher";
      if (player) {
        player.mechType = type;
        if (!G) {
          if (/^#[0-9a-f]{6}$/i.test(data.pilotColor || "")) player.pilotColor = data.pilotColor;
          player.paint = normalizePaintColors(data.paint);
          if (data.vault) player.vault = data.vault;
          if (Array.isArray(data.loadouts)) player.loadouts = data.loadouts;
          player.pilotWeapon = data.pilotWeapon
            && typeof data.pilotWeapon.id === "string"
            ? { id: data.pilotWeapon.id, copy: data.pilotWeapon.copy || null }
            : null;
          if (data.upgrades) player.upgrades = data.upgrades;
          if (data.progression) player.progression = { level: Math.max(0, Math.min(10, data.progression.level | 0)), xp: Math.max(0, Number(data.progression.xp) || 0) };
        }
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
      handleVote(getGameCtx(), data.id, data.c);
      break;
    case "terminalOpen": {
      const player = G?.players.find(item => item.id === data.id);
      if (player && canUseBarge(player) && G.barges[player.base]) {
        G.barges[player.base].novelty = false;
      }
      break;
    }
    case "buy": {
      const buyer = G?.players.find(item => item.id === data.id);
      if (buyer && canUseBarge(buyer)) buy(getGameCtx(), data.u, buyer);
      break;
    }
    case "craft": {
      const player = G?.players.find(item => item.id === data.id);
      if (player && canUseBarge(player)) {
        craftWeapon(getGameCtx(), player, data.weaponId, data.configIndex | 0);
      }
      break;
    }
    case "craftAccelerate": {
      const player = G?.players.find(item => item.id === data.id);
      if (player && canUseBarge(player)) accelerateCraft(getGameCtx(), player);
      break;
    }
    case "unequip": {
      const player = G?.players.find(item => item.id === data.id);
      if (player && canUseBarge(player)) {
        unequipWeapon(getGameCtx(), player, data.configIndex | 0, data.slotIndex | 0);
      }
      break;
    }
    case "travelSearch":
      requestTravelSearch(getGameCtx());
      break;
    case "travelVote":
      travelVote(getGameCtx(), data.id, data.c);
      break;
    case "travelCancel":
      cancelTravel(getGameCtx(), data.id);
      break;
    case "repair": {
      if (!G) break;
      const player = G.players.find(item => item.id === data.id);
      const barge = G.barges[player?.base || 0];
      if (!barge || !player || !canUseBarge(player) || player.inventory.mat < 20) break;
      player.inventory.mat -= 20;
      barge.hp = Math.min(barge.maxHp, barge.hp + 80);
      break;
    }
    case "dev":
      if (data.id === S.myId || S.dev.allowClients) devAction(data);
      break;
    case "devflag":
      if ((data.id === S.myId || S.dev.allowClients)
        && ["god", "freeze", "oneshot"].includes(data.k)) S.dev[data.k] = !!data.v;
      break;
  }
}

function clientEvent(data) {
  switch (data.t) {
    case "joined":
      clearPendingGroupJoin();
      if (Net.myId) S.myId = Net.myId;
      sendMechChoice();
      break;
    case "roster":
      S.roster = data.roster;
      renderRoom();
      break;
    case "start":
      S.myId = Net.myId;
      beginGame(data.seed, data.roster, data.world);
      break;
    case "newMap":
      MAP = generateMap(BASE, S.roster.length, data.seed, data.biome);
      preloadPhase(MAP);
      log(`🗺️ Novo bioma: ${MAP.biomeName}`, "#7dd3fc");
      break;
    case "log":
      log(data.m, data.c);
      break;
    case "hostEnding":
      log("⚠️ O host vai encerrar a partida em 5s! Seu loot será salvo.", "#fbbf24");
      break;
    case "extracted":
      // Sem destruir a conexão: o grupo volta junto pro lobby
      // (mesma sala, ou sala nova do subgrupo — ver returnToLobby).
      extracted(data);
      break;
    case "end":
      saveInventory(data.inventory, data.craftedWeapons, data.defeat, data.pendingDiagrams, data.progression);
      showEnd(data.title, data.desc + (lastReveal.length ? ` • ${lastReveal.join(" • ")}` : ""),
        data.group || { role: "stay" });
      refreshLobbyMechs();
      break;
    case "devPermission": {
      S.dev.allowedByHost = !!data.allowed;
      const chk = $("chk-dev");
      if (S.dev.allowedByHost) {
        log("🛠️ O host permitiu comandos dev para os jogadores.", "#c084fc");
        if (chk) chk.checked = true;
        S.dev.on = true; // permissão do host não vira ativação própria persistente
        buildDev();
        // Flags restauradas (god/freeze/oneshot) valem no host: reenvia.
        for (const k of ["god", "freeze", "oneshot"])
          if (S.dev[k]) Net.send({ t: "devflag", k, v: true });
      } else {
        log("🛠️ O host revogou a permissão de comandos dev.", "#fbbf24");
        if (!S.dev.own) {
          if (chk) chk.checked = false;
          S.dev.on = false;
          $("devp")?.classList.add("hide");
        }
      }
      break;
    }
    case "hostLeft":
      if (!ended) showEnd("📡 Conexão perdida", "O host saiu da partida.", { role: "solo" });
      break;
    case "full":
    case "busy":
      showToast("Sala cheia ou partida já em andamento.");
      break;
    case "error":
      // Entrada automática na sala do grupo: o novo host pode ainda
      // não ter voltado ao lobby — tenta de novo antes de desistir.
      if (pendingGroupJoin && retryGroupJoin()) {
        $("room").textContent = `Voltando pro lobby do grupo (sala ${pendingGroupJoin.code})...`;
        break;
      }
      $("room").textContent = "⚠️ " + data.msg + " Toque em Entrar em time pra tentar de novo.";
      break;
  }
}

// ===================== INÍCIO DA PARTIDA =====================
function startAsHost(world = null) {
  if (!guardMechPlayable()) return;
  readLobbySelection();
  const chosenWorld = normalizeWorld(world)
    || (TEST_MODE && pendingTestBiome ? worldForBiome(pendingTestBiome) : null)
    || generateWorldChoices(1)[0];
  const host = S.roster.find(item => item.id === S.myId);
  if (host) {
    host.mechType = S.selectedMech;
    host.pilotColor = vault.pilotColor;
    host.paint = readVaultPaint().colors;
    host.vault = vaultSnapshot();
    host.loadouts = mechLoadouts(S.selectedMech);
    host.pilotWeapon = vault.pilotWeapon;
    host.upgrades = upgradesSnapshot();
    host.progression = progressionOf(S.selectedMech);
  }
  const seed = Math.random() * 1e9 | 0;
  // Escolha do host vale pro grupo: mundo vai no start e cada cliente
  // gera o mesmo mapa (seed) no bioma principal do planeta.
  Net.broadcast({ t: "start", seed, roster: S.roster, world: chosenWorld });
  Net.broadcast({ t: "devPermission", allowed: S.dev.allowClients });
  beginGame(seed, S.roster, chosenWorld);
}

async function beginGame(seed, roster, world = null) {
  // Tiles descobertos na pasta antes de gerar: mesmo mapa pra todo o
  // grupo, e tile de paleta sem sprite cai no fallback (nunca buraco).
  const tiles = await discoverTiles();
  if (BASE && !BASE.tiles) BASE.tiles = tiles;
  S.world = normalizeWorld(world)
    || (TEST_MODE && pendingTestBiome ? worldForBiome(pendingTestBiome) : null);
  S.roster = roster;
  ended = false;
  // Extrato ativo foi consumido nesta expedição (snapshot já tirado).
  if (vault.activeExtract) { vault.activeExtract = null; saveVault(); }
  MAP = generateMap(BASE, roster.length, seed,
    S.world?.mainBiome || (TEST_MODE ? (pendingTestBiome || undefined) : undefined));
  if (!S.world) S.world = worldForBiome(MAP.biome);
  preloadPhase(MAP);
  matchPaint = new Map(roster.map(entry => [entry.id, normalizePaintColors(entry.paint)]));
  for (const id of ["lobby", "end", "world-select", "vote", "travel-vote", "travel-boarding", "pause"])
    $(id)?.classList.add("hide");
  $("hud").classList.remove("hide");
  mobileHud.disable();
  pcHud.disable();
  activeHud().enable();
  updateHUD._controlsOn = true;


  const localIndex = Math.max(0, roster.findIndex(item => item.id === S.myId));
  const baseIndex = Math.floor(localIndex / 4) % MAP.bases.length;
  const spawn = MAP.bases[baseIndex].spawns[localIndex % 4];
  cam.x = spawn.x;
  cam.y = spawn.y;
  cam.z = 0;
  window.__mbarge_camRot = 0; // partida nova começa no ângulo padrão

  log(`🪐 Mundo ${S.world.code} — ${MAP.biomeName}`, "#7dd3fc");
  $("b-stay").textContent = S.device === "mobile" ? "✅ Ficar" : `✅ Ficar (${K().stay})`;
  $("b-leave").textContent = S.device === "mobile" ? "🚀 Extrair" : `🚀 Extrair (${K().leave})`;
  if (S.isHost) {
    G = createGameState(roster, MAP, { Fish, Wep, MECHS, COLORS, PMAX }, S.world);
    VIEW = pack(getGameCtx());
  }
}

// ===================== CONTROLES =====================
const myP = () => VIEW?.players.find(player => player.id === S.myId);
const actorV = player => player.mode === "mecha" ? player : player.pilot;

function mechWidth(type) {
  const mech = MECHS[type] || MECHS.Watcher;
  const w = mech.size?.w || 1;
  return Math.max(MW, w * 0.9);
}

const inputManager = createInputManager({
  state: S,
  getView: () => VIEW,
  myP,
  actorV,
  onTerminal: toggleTerminal,
  onVoteStay: () => vote("stay"),
  onVoteLeave: () => vote("leave"),
  onPause: togglePause
});

const K = () => inputManager.hints();
const readInput = () => inputManager.read();
const clearEdges = () => inputManager.clear();

// ===================== FÍSICA E UTILITÁRIOS DO MUNDO =====================
// opts.mechTiles: footprint do mecha em blocos (size.w). Pedra menor que o
// mecha não trava o movimento dele (todos os mechas); pedra igual/maior e
// árvores continuam bloqueando. Sem opts (piloto, mob, clone), nada muda.
function blocked(x, y, width, air, fromHeight, ignoreHeight = false, opts = null) {
  const half = width / 2;
  if (x - half < 0.2 || y - half < 0.2 || x + half > MAP.w - 0.2 || y + half > MAP.h - 0.2) return true;
  if (!air) {
    // Altura livre da caverna (Ygor 2026-12-26): mecha maior que a
    // caverna não entra — Juggler 3x3 em caverna de 2 blocos barra
    // na boca, sem encolher nem teleportar. Vale pela célula do
    // centro: quina encostando em caverna vizinha baixa não barra
    // quem está numa caverna alta. Piloto e corredor aberto passam.
    if (!ignoreHeight && fromHeight != null && opts?.mechTiles > 0 && MAP.caveAt) {
      const cave = MAP.caveAt(x, y, fromHeight);
      if (cave?.hasRoof && Math.abs(fromHeight - cave.floor) <= 0.6
        && opts.mechTiles > cave.clearance) return true;
    }
    // Canto do footprint com folga no terreno: mecha de 1,6 encostando
    // na parede da boca da caverna não trava pela quina.
    const th = Math.max(0.1, half - 0.6); // folga de quina pro mecha grande passar na boca/curva da caverna
    for (let gx = Math.floor(x - th); gx <= Math.floor(x + th); gx++) {
      for (let gy = Math.floor(y - th); gy <= Math.floor(y + th); gy++) {
        if (MAP.isSolid(gx, gy)) return true;
        if (width >= MW && !ignoreHeight && MAP.rampWidth?.(gx, gy) === 1) return true;
        // Colisão por camada (caverna, Ygor 2026-12-26): a célula só
        // bloqueia se não há superfície andável perto do nível de quem
        // anda. Dentro da caverna, parede (sem superfície no nível)
        // bloqueia e o chão passa; sobre o teto, o teto é o chão.
        // Colina aberta tem uma superfície só: comportamento igual.
        if (!ignoreHeight && fromHeight != null && MAP.surfaceNear
          && MAP.surfaceNear(gx + 0.5, gy + 0.5, fromHeight, 0.6) == null) return true;
        if (!ignoreHeight && fromHeight != null && !MAP.surfaceNear
          && Math.abs(MAP.gz(gx + 0.5, gy + 0.5) - fromHeight) > 0.6) return true;
      }
    }
  }
  if (!air && MAP.decorNear) {
    for (const deco of MAP.decorNear(x, y, half + 2.2)) {
      if (decorBroken(deco)) continue; // quebrada libera passagem
      if (rockPassableForMech(deco, opts?.mechTiles)) continue;
      const dh = (deco.size || 1) / 2;
      if (Math.abs(x - deco.x) < half + dh && Math.abs(y - deco.y) < half + dh) return true;
    }
  }
  for (const block of G.blocks) {
    if (block.hp > 0 && Math.abs(x - block.x) < half + 0.5 && Math.abs(y - block.y) < half + 0.5) return true;
  }
  for (const barge of air ? [] : G.barges) {
    const halfW = (barge.w || 6) / 2, halfD = (barge.d || 8) / 2;
    if (x + half > barge.x - halfW && x - half < barge.x + halfW
      && y + half > barge.y - halfD && y - half < barge.y + halfD) return true;
  }
  return false;
}

function move(object, dx, dy, width, air, ignoreHeight = false, opts = null) {
  // Nível do terreno da entidade (tLevel): nasce no gz da posição e
  // acompanha a superfície pisada — entrar na caverna mantém o nível do
  // chão dela, andar no teto mantém o do teto. Sem isso o gz único
  // puxava quem entrava pro topo (ou pra baixo) da caverna.
  if (object.tLevel == null) object.tLevel = MAP.gz(object.x, object.y);
  const fromHeight = air || ignoreHeight ? null : object.tLevel;
  if (!blocked(object.x + dx, object.y, width, air, fromHeight, ignoreHeight, opts)) object.x += dx;
  if (!blocked(object.x, object.y + dy, width, air, fromHeight, ignoreHeight, opts)) object.y += dy;
  if (MAP.surfaceNear) {
    // Escalada (mob, ignoreHeight) aceita degrau de 1; andando normal,
    // só o degrau que a colisão já deixou passar. Voando, pousa na
    // superfície mais alta sob ele (teto, não chão da caverna).
    const tol = ignoreHeight ? 1.1 : 0.6;
    const near = air
      ? (MAP.surfacesAt(object.x, object.y).at(-1) ?? object.tLevel)
      : MAP.surfaceNear(object.x, object.y, object.tLevel, tol);
    if (near != null) object.tLevel = near;
  }
}

function fixPos(object, width, opts = null) {
  // Desentala no MESMO nível: sem isso o fixPos podia jogar quem estava
  // na boca da caverna pra cima do teto (era parte do "pula pro topo").
  const level = object.tLevel ?? MAP.gz(object.x, object.y);
  if (!blocked(object.x, object.y, width, false, level, false, opts)) return;
  for (let radius = 0.5; radius < 8; radius += 0.5) {
    for (let angle = 0; angle < 6.28; angle += 0.5) {
      const x = object.x + Math.cos(angle) * radius;
      const y = object.y + Math.sin(angle) * radius;
      if (!blocked(x, y, width, false, level, false, opts)) {
        object.tLevel = MAP.surfaceNear?.(x, y, level, 0.6) ?? level;
        object.x = x;
        object.y = y;
        return;
      }
    }
  }
}

function pushOut(object, barge) {
  const halfW = (barge.w || 6) / 2 + 0.8, halfD = (barge.d || 8) / 2 + 0.8;
  const dx = object.x - barge.x, dy = object.y - barge.y;
  if (Math.abs(dx) >= halfW || Math.abs(dy) >= halfD) return;
  // Sai pela borda mais perto do retângulo 6x8.
  if (halfW - Math.abs(dx) < halfD - Math.abs(dy)) {
    object.x = barge.x + Math.sign(dx || 1) * halfW;
  } else {
    object.y = barge.y + Math.sign(dy || 1) * halfD;
  }
}

function towIds(player) {
  if (Array.isArray(player.tow)) return player.tow;
  return player.tow == null ? [] : [player.tow];
}

function dropTow(player) {
  for (const id of towIds(player)) {
    const carcass = G.carcasses.find(item => item.id === id);
    if (carcass) carcass.by = null;
  }
  player.tow = [];
}

// Texto flutuante. Dano (opts.damage) aparece pra todo jogador por
// padrão; opts.crit = nível de crítico 0..3 (o sistema de crítico em si
// ainda não existe — o campo já viaja no evento e no pack pro cliente).
function fx(x, y, text, color, opts = {}) {
  G.fx.push({ x, y, txt: text, c: color, t: 0.8,
    damage: !!opts.damage,
    important: !!opts.important,
    crit: Math.max(0, Math.min(3, Math.floor(Number(opts.crit) || 0))) });
}

// ===================== FERRAMENTAS DEV =====================
let devDropdownOpen = false;

function buildDev() {
  const panel = $("devp");
  panel.classList.remove("hide");
  panel.replaceChildren();

  const style = document.createElement("style");
  style.textContent = `
    #devp {
      position: fixed;
      top: 12px;
      right: 12px;
      z-index: 9999;
      font-family: system-ui, -apple-system, sans-serif;
      pointer-events: none;
    }
    #devp * { pointer-events: auto; }

    #dev-btn {
      padding: 10px 16px;
      border-radius: 14px;
      background: linear-gradient(135deg, #7e22ce, #4c1d95);
      color: #fff;
      border: 1px solid rgba(255,255,255,0.25);
      font-weight: 800;
      font-size: 14px;
      box-shadow: 0 4px 14px rgba(0,0,0,0.45);
      cursor: pointer;
      user-select: none;
      -webkit-user-select: none;
      transition: transform 0.08s ease, filter 0.12s ease;
    }
    #dev-btn:active { transform: scale(0.95); }

    #dev-dropdown {
      position: absolute;
      top: calc(100% + 8px);
      right: 0;
      width: min(82vw, 320px);
      max-height: min(70vh, 420px);
      overflow-y: auto;
      border-radius: 16px;
      background: rgba(12, 16, 28, 0.96);
      border: 1px solid rgba(255,255,255,0.14);
      box-shadow: 0 12px 40px rgba(0,0,0,0.55);
      backdrop-filter: blur(10px);
      padding: 10px 0;
      display: none;
      transform-origin: top right;
    }
    #dev-dropdown.open { display: block; }

    .dev-group {
      padding: 8px 14px;
      border-bottom: 1px solid rgba(255,255,255,0.08);
    }
    .dev-group:last-child { border-bottom: none; }
    .dev-group-title {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #94a3b8;
      margin-bottom: 6px;
      font-weight: 700;
    }
    .dev-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 7px 0;
    }
    .dev-label { font-size: 13px; color: #e2e8f0; }
    .dev-toggle {
      width: 46px;
      height: 26px;
      border-radius: 13px;
      background: #334155;
      position: relative;
      cursor: pointer;
      transition: background 0.15s ease;
      flex-shrink: 0;
    }
    .dev-toggle.on { background: #22c55e; }
    .dev-toggle::after {
      content: "";
      position: absolute;
      top: 3px;
      left: 3px;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: #fff;
      transition: transform 0.15s ease;
    }
    .dev-toggle.on::after { transform: translateX(20px); }
    .dev-btn {
      width: 100%;
      padding: 8px 12px;
      border-radius: 10px;
      background: #3b82f6;
      color: #fff;
      border: none;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      text-align: center;
      margin: 3px 0;
    }
    .dev-btn:active { filter: brightness(0.9); }
    .dev-btn.danger { background: #ef4444; }
    .dev-selects { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0; }
    .dev-selects select, .dev-selects input {
      flex: 1 1 30%; min-width: 0; padding: 7px; border-radius: 8px;
      background: #1e293b; color: #e2e8f0; border: 1px solid rgba(255,255,255,0.18);
      font-size: 13px;
    }

    .dev-close-mobile {
      display: none;
      width: 100%;
      padding: 12px;
      margin-top: 6px;
      border: none;
      border-top: 1px solid rgba(255,255,255,0.12);
      background: transparent;
      color: #94a3b8;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }

    @media (pointer: coarse), (max-width: 640px) {
      #devp { top: auto; bottom: 12px; right: 12px; }
      #dev-dropdown {
        position: fixed;
        inset: auto 12px 12px 12px;
        top: auto;
        width: auto;
        max-height: 60vh;
        border-radius: 20px;
        transform-origin: bottom center;
      }
      .dev-close-mobile { display: block; }
    }
  `;
  panel.appendChild(style);

  const btn = document.createElement("button");
  btn.id = "dev-btn";
  btn.setAttribute("aria-haspopup", "true");
  btn.onclick = e => {
    e.stopPropagation();
    toggleDevDropdown();
  };
  panel.appendChild(btn);

  const dropdown = document.createElement("div");
  dropdown.id = "dev-dropdown";

  const groups = {
    flags: {
      title: "⚡ Modos & Visores",
      items: [
        { id: "god", label: "Invencível", type: "toggle", net: true },
        { id: "freeze", label: "Pausar Mobs", type: "toggle", net: true },
        { id: "oneshot", label: "1-Hit Kill", type: "toggle", net: true },
        { id: "nums", label: "Dano Flutuante", type: "toggle" },
        { id: "hitbox", label: "Hitboxes", type: "toggle" },
        { id: "fps", label: "Info / FPS", type: "toggle" },
        ...(S.isHost ? [{ id: "allowClients", label: "Permitir dev dos jogadores", type: "toggle" }] : [])
      ]
    },
    resources: {
      title: "📦 Diagramas & Armamento",
      items: [
        { id: "mat100", label: "+500 Mat", type: "button" },
        { id: "diag_bronze", label: "🥉 Drop Bronze (Up)", type: "button" },
        { id: "diag_silver", label: "🥈 Drop Prata (Arma)", type: "button" },
        { id: "diag_gold", label: "🌟 Drop Curinga", type: "button" },
        { id: "unlock_wep", label: "🔓 Todas Armas", type: "button" },
        { id: "refill_ammo", label: "🔄 Recarregar Pente", type: "button" },
        { id: "spawn_carcass", label: "🥩 Spawn Carcaça", type: "button" },
        { id: "collect_all", label: "🧲 Recolher Tudo do Mapa", type: "button" },
        { id: "unlock_upg", label: "⬆️ Máx Upgrades", type: "button" }
      ]
    },
    player: {
      title: "🚀 Jogador & Barcaça",
      items: [
        { id: "healme", label: "💚 Curar Meu Mecha", type: "button" },
        { id: "heal", label: "🚢 Curar Barcaça", type: "button" },
        { id: "tp", label: "🌀 TP p/ Mouse", type: "button" },
        { id: "kill", label: "💀 Matar Inimigos", type: "button", danger: true },
        { id: "skip", label: "⏭️ Pular Onda", type: "button", danger: true },
        { id: "vote", label: "🗳️ Forçar Votação", type: "button", danger: true }
      ]
    },
    crop: {
      title: "🌱 Cultivo & Planetários",
      items: [
        { id: "dev_parts", label: "+5 Partes de cada", type: "button" },
        { id: "dev_planet_rude", label: "+5 Matéria Rude", type: "button" },
        { id: "dev_planet_normal", label: "+5 Matéria Normal", type: "button" },
        { id: "dev_planet_special", label: "+5 Matéria Especial", type: "button" },
        { id: "dev_fertile", label: "🌱 Spawn Área Fértil", type: "button" },
        { id: "dev_feed", label: "🌾 Alimentar Cultivo", type: "button" },
        { id: "dev_mature", label: "⏩ Maturar Agora", type: "button" },
        { id: "dev_mech", label: "🤖 Spawn Mecha Inimigo", type: "button" },
        { id: "dev_mech_skill", label: "⚡ Mecha c/ Skill 1", type: "button" }
      ]
    },
    lobby: {
      title: "🏠 Lobby / Cofre",
      items: [
        { id: "lobby_mat", label: "+5000 Mat (cofre)", type: "button", lobby: true },
        { id: "lobby_parts", label: "+10 Partes de cada (cofre)", type: "button", lobby: true },
        { id: "lobby_planet", label: "+5 Cristais/Glândulas/Frutos", type: "button", lobby: true },
        { id: "lobby_frag", label: "+7 Fragmentos de cada tamanho", type: "button", lobby: true },
        { id: "lobby_unlock", label: "🔓 Liberar armas e mechas", type: "button", lobby: true },
        { id: "lobby_level", label: "⭐ Mecha selecionado nível 10", type: "button", lobby: true },
        { id: "lobby_craft_done", label: "⏩ Concluir fabricações/cilindros/cultivos", type: "button", lobby: true }
      ]
    },
    enemies: {
      title: "🐟 Inimigos (no cursor)",
      items: [
        { id: "fish_pink", label: "🐟 Rosa", type: "button" },
        { id: "fish_red", label: "🐟 Vermelho", type: "button" },
        { id: "fish_blue", label: "🐟 Azul", type: "button" },
        { id: "fish_green", label: "🐟 Verde", type: "button" },
        { id: "fish_orange", label: "🐟 Laranja", type: "button" },
        { id: "spawn5", label: "🌊 Onda +5 Mobs", type: "button" }
      ]
    }
  };

  for (const group of Object.values(groups)) {
    const grp = document.createElement("div");
    grp.className = "dev-group";
    const title = document.createElement("div");
    title.className = "dev-group-title";
    title.textContent = group.title;
    grp.appendChild(title);

    for (const item of group.items) {
      if (item.type === "toggle") {
        const row = document.createElement("div");
        row.className = "dev-row";
        const label = document.createElement("label");
        label.className = "dev-label";
        label.textContent = item.label;
        const toggle = document.createElement("div");
        toggle.className = "dev-toggle";
        toggle.dataset.id = item.id;
        if (S.dev[item.id]) toggle.classList.add("on");
        toggle.onclick = () => {
          toggle.classList.toggle("on");
          S.dev[item.id] = toggle.classList.contains("on");
          if (S.dev.own) saveDevState(localStorage, S.dev);
          paintDevButton();
          if (item.net && !S.isHost) Net.send({ t: "devflag", k: item.id, v: S.dev[item.id] });
          if (item.id === "allowClients" && S.isHost) {
            Net.broadcast({ t: "devPermission", allowed: S.dev.allowClients });
            say(S.dev.allowClients
              ? "🛠️ Host permitiu comandos dev para todos os jogadores."
              : "🛠️ Host revogou a permissão de comandos dev.", "#c084fc");
          }
        };
        row.append(label, toggle);
        grp.appendChild(row);
      } else {
        const btn = document.createElement("button");
        btn.className = `dev-btn${item.danger ? " danger" : ""}`;
        btn.textContent = item.label;
        btn.onclick = () => {
          if (item.lobby) return devLobbyAction(item.id);
          const pt = s2w(mouse.x, mouse.y);
          act({ t: "dev", a: item.id, x: pt.x, y: pt.y });
        };
        grp.appendChild(btn);
      }
    }
    dropdown.appendChild(grp);
  }

  // Geradores específicos (dev): glândula e cristal escolhidos.
  {
    const grp = document.createElement("div"); grp.className = "dev-group";
    const title = document.createElement("div"); title.className = "dev-group-title";
    title.textContent = "🧬 Gerar específico (cofre)"; grp.appendChild(title);
    const mkSelect = (options, label) => {
      const sel = document.createElement("select"); sel.setAttribute("aria-label", label);
      for (const [value, text] of options) {
        const opt = document.createElement("option");
        opt.value = value; opt.textContent = text; sel.appendChild(opt);
      }
      return sel;
    };
    const mkQty = () => {
      const input = document.createElement("input");
      input.type = "number"; input.min = "1"; input.max = "99"; input.value = "1";
      input.setAttribute("aria-label", "Quantidade"); return input;
    };
    const refresh = () => { saveVault(); completeCraftQueue(); refreshLobbyMechs();
      if (!$("vault").classList.contains("hide")) renderVault();
      if (!$("biolab").classList.contains("hide")) renderBiolab(); };
    const gType = mkSelect(GLAND_TYPES.map(t => [t, GLAND_TYPE_LABEL[t]]), "Tipo da glândula");
    const gQuality = mkSelect([
      ["apatica", "apática"], ["mutagenica", "mutagênica"],
      ...GLAND_TOPS.map(t => [`evoluida:${t}`, `evoluída ${GLAND_TOP_LABEL[t]}`]),
      ...GLAND_TOPS.map(t => [`hologenica:${t}`, `hologênica ${GLAND_TOP_LABEL[t]}`]),
    ], "Qualidade da glândula");
    const gQty = mkQty();
    const gRow = document.createElement("div"); gRow.className = "dev-selects";
    gRow.append(gType, gQuality, gQty); grp.appendChild(gRow);
    const gBtn = document.createElement("button"); gBtn.className = "dev-btn";
    gBtn.textContent = "🧬 Gerar glândula";
    gBtn.onclick = () => {
      const [quality, top] = gQuality.value.split(":");
      const made = grantSpecificGland(vault,
        { type: gType.value, quality, top: top || null, qty: gQty.value });
      refresh();
      log(`🛠️ DEV: ${made.length}× glândula ${glandLabel(made[0])} no cofre`, "#c084fc");
    };
    grp.appendChild(gBtn);
    const cColor = mkSelect(CRYSTAL_COLOR_ORDER.map(c =>
      [c, `${CRYSTAL_COLORS[c].emoji} ${CRYSTAL_COLORS[c].label}`]), "Cor do cristal");
    const cShape = mkSelect(POTENCY_LETTERS.map(l => [l, POTENCY_GLYPHS[l]]), "Forma do cristal");
    const cQuality = mkSelect(CRYSTAL_QUALITIES.map(q =>
      [q, CRYSTAL_QUALITY_LABEL[q]]), "Qualidade do cristal");
    const cQty = mkQty();
    const cRow = document.createElement("div"); cRow.className = "dev-selects";
    cRow.append(cColor, cShape, cQuality, cQty); grp.appendChild(cRow);
    const cBtn = document.createElement("button"); cBtn.className = "dev-btn";
    cBtn.textContent = "💎 Gerar cristal";
    cBtn.onclick = () => {
      const made = grantSpecificCrystal(vault,
        { color: cColor.value, letter: cShape.value, quality: cQuality.value, qty: cQty.value });
      refresh();
      log(`🛠️ DEV: ${made.length}× cristal ${crystalLabel(made[0])} ${POTENCY_GLYPHS[cShape.value]} no cofre`, "#c084fc");
    };
    grp.appendChild(cBtn);
    const linkRow = document.createElement("div"); linkRow.className = "dev-selects";
    for (const type of LINK_TYPES) {
      const btn = document.createElement("button"); btn.className = "dev-btn";
      btn.textContent = `${LINK_ICON[type]} Gerar ${LINK_LABEL[type].toLowerCase()}`;
      btn.onclick = () => {
        grantLink(vault, type, 1); refresh();
        log(`🛠️ DEV: ${LINK_LABEL[type]} no estoque`, "#c084fc");
      };
      linkRow.appendChild(btn);
    }
    grp.appendChild(linkRow);
    const bBiome = mkSelect(Object.entries(BIOMES).map(([biome, info]) =>
      [biome, info.nome || biome]), "Bioma do material");
    const bQty = mkQty(); bQty.value = "1000"; bQty.max = "99999";
    const bRow = document.createElement("div"); bRow.className = "dev-selects";
    bRow.append(bBiome, bQty); grp.appendChild(bRow);
    const bBtn = document.createElement("button"); bBtn.className = "dev-btn";
    bBtn.textContent = "🌿 Gerar material de bioma";
    bBtn.onclick = () => {
      const qty = Math.max(1, Math.min(99999, Math.floor(Number(bQty.value) || 1)));
      vault.biomeMat = vault.biomeMat || {};
      vault.biomeMat[bBiome.value] = (vault.biomeMat[bBiome.value] || 0) + qty;
      refresh();
      if (!$("agroarea").classList.contains("hide")) renderAgroarea();
      log(`🛠️ DEV: +${qty} material de ${BIOMES[bBiome.value]?.nome || bBiome.value} no cofre`, "#c084fc");
    };
    grp.appendChild(bBtn);
    dropdown.appendChild(grp);
  }

  const closeMobile = document.createElement("button");
  closeMobile.className = "dev-close-mobile";
  closeMobile.textContent = "Fechar";
  closeMobile.onclick = () => setDevDropdown(false);
  dropdown.appendChild(closeMobile);

  panel.appendChild(dropdown);
  paintDevButton();

  if (panel.dataset.listenerBound) return;
  panel.dataset.listenerBound = "1";
  document.addEventListener("pointerdown", e => {
    if (!devDropdownOpen) return;
    if (panel.contains(e.target)) return;
    setDevDropdown(false);
  });
}

function paintDevButton() {
  const btn = $("dev-btn");
  if (!btn) return;
  const active = activeDevFlags(S.dev);
  btn.textContent = `DEV${active.length ? ` ●${active.length}` : ""} ${devDropdownOpen ? "▲" : "▼"}`;
  btn.title = active.length
    ? `Opções dev ativas: ${active.join(", ")}`
    : "Opções dev ativas (nenhuma opção ligada)";
  btn.setAttribute("aria-expanded", devDropdownOpen ? "true" : "false");
}
function setDevDropdown(open) {
  devDropdownOpen = open;
  const dropdown = $("dev-dropdown");
  if (dropdown) dropdown.classList.toggle("open", open);
  paintDevButton();
}
// Restaura dev de quem já ativou com o código: painel visível, opções como
// estavam, sem pedir código de novo. Sem estado gravado, nada aparece.
function restoreDevState() {
  const saved = loadDevState(localStorage);
  if (!saved) return false;
  Object.assign(S.dev, saved.flags, { on: true, own: true });
  const chk = $("chk-dev");
  if (chk) chk.checked = true;
  buildDev();
  return true;
}

function toggleDevDropdown() {
  setDevDropdown(!devDropdownOpen);
}

function devLobbyAction(id) {
  // Dev no lobby: mexe só no cofre do próprio jogador, sem passar pelo host.
  if (id === "lobby_mat") vault.mat += 5000;
  else if (id === "lobby_parts")
    for (const part of Wep.MOB_PARTS) for (const color of Wep.MOB_COLORS)
      vault.mobParts[`${part.id}:${color}`] = (vault.mobParts[`${part.id}:${color}`] || 0) + 10;
  else if (id === "lobby_planet") {
    for (const q of CRYSTAL_Q)
      for (let i = 0; i < 5; i++) grantCrystal(vault, q).revealed = true;
    for (const q of GLAND_Q) for (let i = 0; i < 5; i++) grantGland(vault, q);
    for (const q of ["podre", "perfeito", "raro"]) vault.fruits[q] = (vault.fruits[q] || 0) + 5;
    for (const biome of Object.keys(BIOMES))
      vault.biomeMat[biome] = (vault.biomeMat[biome] || 0) + 1000;
  } else if (id === "lobby_frag")
    for (const size of ["S", "M", "L", "X"]) vault.diagFragments[size] += 7;
  else if (id === "lobby_unlock") {
    vault.unlockedWeapons = Object.keys(Wep.WEAPONS);
    vault.ownedMechs = Object.keys(MECHS);
  } else if (id === "lobby_level") {
    readLobbySelection();
    vault.mechProgress[S.selectedMech] = { level: 10, xp: 0 };
    if (!vault.ownedMechs.includes(S.selectedMech)) vault.ownedMechs.push(S.selectedMech);
  } else if (id === "lobby_craft_done") {
    vault.craftQueue.forEach(job => job.readyAt = 0);
    for (const cylinder of vault.fusionCylinders || []) {
      cylinder.readyAt = 0;
      if (cylinder.job) cylinder.job.readyAt = 0;
    }
    completeFusionCylinders(vault);
    for (const area of vault.agroAreas || [])
      if (area.crop) area.crop.readyAt = 0;
  }
  saveVault();
  completeCraftQueue();
  refreshLobbyMechs();
  if (!$("vault").classList.contains("hide")) renderVault();
  if (!$("craft").classList.contains("hide")) renderCraft();
  if (!$("agroarea").classList.contains("hide")) renderAgroarea();
  if (!$("biolab").classList.contains("hide")) renderBiolab();
  log("🛠️ DEV lobby aplicado", "#c084fc");
}
function devAction(data) {
  if (!G || typeof data?.a !== "string") return;
  data = { ...data,
    x: Number.isFinite(data.x) ? data.x : 0,
    y: Number.isFinite(data.y) ? data.y : 0 };
  if (data.a.startsWith("fish_")) {
    return spawnEnemy(getGameCtx(), data.a.slice(5), { x: data.x, y: data.y },
      { elite: data.elite ?? null });
  }

  const player = G.players.find(item => item.id === data.id);
  const actions = {
    spawn5: () => { for (let i = 0; i < 5; i++) spawnEnemy(getGameCtx()); },
    kill: () => G.enemies.forEach(enemy => enemy.hp = 0),
    skip: () => { G.enemies.length = 0; G.toSpawn = 0; },
    vote: () => {
      G.wave = Math.max(3, Math.ceil(G.wave / 3) * 3);
      G.phase = "combat";
      G.enemies.length = 0;
      G.toSpawn = 0;
    },

    heal: () => G.barges.forEach(barge => barge.hp = barge.maxHp),
    healme: () => {
      if (player) {
        player.hp = player.maxHp;
        player.wreck = 0;
        player.pilot.hp = PMAX;
      }
    },
    tp: () => {
      if (player) {
        const actor = actorV(player);
        actor.x = data.x;
        actor.y = data.y;
      }
    },

    mat100: () => { G.players.forEach(p => p.inventory.mat += 500); say("🛠️ DEV: +500 Mat adicionados", "#38bdf8"); },
    spawn_carcass: () => {
      G.carcasses.push({
        id: G.nid++,
        x: data.x,
        y: data.y,
        by: null,
        type: "pink",
        elite: false,
        food: 4,
        mat: 20
      });
      say("🥩 DEV: Carcaça gerada no mouse", "#6ee7b7");
    },

    collect_all: () => {
      const r = collectAllLoot(getGameCtx(), player);
      say(`🧲 DEV: recolhido tudo — ${r.carcasses} carcaças (+${r.mat} Mat), ${r.diagrams} diagramas${r.auras ? `, ${r.auras} aura(s)` : ""}`, "#6ee7b7");
    },
    diag_bronze: () => {
      G.pickups.push({ id: G.nid++, x: data.x, y: data.y, kind: "upgrade" });
      say("🥉 DEV: Diagrama Bronze (Upgrades) no cursor", "#d97706");
    },
    diag_silver: () => {
      G.pickups.push({ id: G.nid++, x: data.x, y: data.y, kind: "weapon" });
      say("🥈 DEV: Diagrama Prata (Arma) no cursor", "#e2e8f0");
    },
    diag_gold: () => {
      G.pickups.push({ id: G.nid++, x: data.x, y: data.y, kind: "wild" });
      say("🌟 DEV: Diagrama Curinga (Ouro) no cursor", "#fbbf24");
    },

    unlock_wep: () => {
      if (player && Wep?.WEAPONS) {
        player.inventory.unlockedWeapons = Object.keys(Wep.WEAPONS);
        say("🔓 DEV: Todos os blueprints de armas liberados!", "#38bdf8");
      }
    },
    refill_ammo: () => {
      if (player?.loadouts) {
        player.loadouts.flat().forEach(w => {
          w.ammo = w.maxAmmo ?? w.ammo;
          w.reloading = false;
          w.reloadProgress = 0;
        });
        say("🔄 DEV: Munição de todas as armas recarregada!", "#38bdf8");
      }
    },
    dev_parts: () => {
      for (const p of G.players) {
        for (const part of Wep.MOB_PARTS) {
          for (const color of Wep.MOB_COLORS) {
            const key = `${part.id}:${color}`;
            p.inventory.mobParts[key] = (p.inventory.mobParts[key] || 0) + 5;
          }
        }
      }
      say("🛠️ DEV: +5 partes de cada tipo e cor para todos", "#38bdf8");
    },
    dev_planet_rude: () => { G.players.forEach(p => p.inventory.planetary.rude += 5); say("🛠️ DEV: +5 matéria rude", "#38bdf8"); },
    dev_planet_normal: () => { G.players.forEach(p => p.inventory.planetary.normal += 5); say("🛠️ DEV: +5 matéria normal", "#38bdf8"); },
    dev_planet_special: () => { G.players.forEach(p => p.inventory.planetary.special += 5); say("🛠️ DEV: +5 matéria especial", "#38bdf8"); },
    dev_fertile: () => {
      G.fertile.area = { x: data.x, y: data.y, kind: "dome", state: "dome", furrows: [],
        plowedBy: [], required: 0, timer: 0, grace: 0, spawned: 0, kills: 0,
        readyAnnounced: 0, maxFurrows: 5 };
      say("🌱 DEV: Área fértil criada no cursor", "#6ee7b7");
    },
    dev_feed: () => {
      const area = G.fertile.area;
      if (!area?.furrows.length) return say("🛠️ DEV: nenhum cultivo ativo", "#f87171");
      const target = area.furrows.every(f => f.destroyed || f.fed >= area.required)
        ? area.required * 2 : area.required;
      for (const furrow of area.furrows) {
        if (furrow.destroyed) continue;
        furrow.fed = Math.max(furrow.fed, target);
        furrow.carcasses = Math.max(furrow.carcasses || 0, target);
        furrow.matGenerated = Math.max(furrow.matGenerated, target * 15);
        furrow.partsWould = Math.max(furrow.partsWould, Math.floor(target / 2));
      }
      say(`🌾 DEV: cultivo alimentado até ${target}`, "#6ee7b7");
    },
    dev_mature: () => {
      const area = G.fertile.area;
      if (!area) return say("🛠️ DEV: nenhum cultivo ativo", "#f87171");
      if (area.state === "feeding") area.timer = 0.01;
      else if (area.state === "grace") area.grace = 0.01;
      else if (area.state === "organize" || area.state === "maturing") area.timer = 0.01;
      say("⏩ DEV: tempo do cultivo pulado", "#38bdf8");
    },
    dev_mech: () => spawnEnemyMech(getGameCtx()),
    dev_mech_skill: () => spawnEnemyMech(getGameCtx(), { skill1: true }),
    unlock_upg: () => {
      UPG.forEach(upgrade => G.lvl[upgrade.id] = upgrade.max);
      say("⬆️ DEV: Todos upgrades no nível máximo!", "#c084fc");
    }
  };

  actions[data.a]?.();
}

// ===================== DESENHO =====================
function diamond(x, y, width, height, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(x, y - height / 2);
  ctx.lineTo(x + width / 2, y);
  ctx.lineTo(x, y + height / 2);
  ctx.lineTo(x - width / 2, y);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function ell(x, y, radius, fill, z = 0, level = null) {
  const point = ws(x, y, z, level);
  ctx.beginPath();
  ctx.ellipse(point.x, point.y, radius * ISO.W / 2 * zoom * 1.41, radius * ISO.H / 2 * zoom * 1.41, 0, 0, 6.29);
  ctx.fillStyle = fill;
  ctx.fill();
}


// Flash da área do golpe corpo a corpo (Ygor 2026-12-26): setor no
// chão na forma real do golpe (arco/linha/triângulo/círculo) +
// sprite slash_03 varrendo na direção, desvanecendo com o progresso.
// Vem do pack (VIEW.meleeSwings), então vale pro dono e pros outros.
function drawMeleeSwing(swing) {
  const p = Math.max(0, Math.min(1, swing.progress || 0));
  const alpha = Math.sin(Math.PI * Math.min(1, p * 1.12));
  if (alpha <= 0.02) return;
  const dir = (swing.aim || 0) + (swing.rotDeg || 0) * Math.PI / 180;
  const reach = swing.reach || 2.2;
  const sign = swing.sweep === "ccw" ? -1 : 1;
  const pt = (dx, dy) => ws(swing.x + dx, swing.y + dy, 0.06);
  const along = (dist, side = 0) => pt(
    Math.cos(dir) * dist - Math.sin(dir) * side,
    Math.sin(dir) * dist + Math.cos(dir) * side);
  // Contorno da área em pontos do mundo -> tela (projeção iso real).
  let pts = [];
  if (swing.shape === "line") {
    const w = (swing.width || 1) / 2;
    pts = [along(0, -w), along(reach, -w), along(reach, w), along(0, w)];
  } else if (swing.shape === "triangle") {
    const w = (swing.width || 1) / 2;
    pts = [along(0), along(reach, -w), along(reach, w)];
  } else if (swing.shape === "circleNear" || swing.shape === "circleFar") {
    for (let i = 0; i <= 24; i++) {
      const a = i / 24 * Math.PI * 2;
      pts.push(pt(Math.cos(dir) * (swing.centerDist || 0) + Math.cos(a) * (swing.radius || 1),
                  Math.sin(dir) * (swing.centerDist || 0) + Math.sin(a) * (swing.radius || 1)));
    }
  } else {
    const arc = Math.min(swing.arcDeg || 90, 360) * Math.PI / 180;
    const start = dir - sign * arc / 2;
    pts = [pt(0, 0)];
    const steps = Math.max(8, Math.round(arc * 14));
    for (let i = 0; i <= steps; i++) {
      const a = start + sign * arc * i / steps;
      pts.push(pt(Math.cos(a) * reach, Math.sin(a) * reach));
    }
  }
  ctx.save();
  ctx.beginPath();
  pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y));
  ctx.closePath();
  ctx.fillStyle = swing.heavy
    ? `rgba(251,146,60,${(0.30 * alpha).toFixed(3)})`
    : `rgba(251,191,36,${(0.24 * alpha).toFixed(3)})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(255,240,200,${(0.75 * alpha).toFixed(3)})`;
  ctx.lineWidth = Math.max(1.5, 2.5 * zoom);
  ctx.stroke();
  // Slash varrendo: ângulo atual da varredura (arco) ou direção do
  // golpe (outras formas), sprite existente girado pra tela.
  const arcDeg = Math.min(swing.arcDeg || 90, 360);
  const cur = swing.shape === "arc" || !swing.shape
    ? dir + sign * (arcDeg * p - arcDeg / 2) * Math.PI / 180 : dir;
  const dist = (swing.shape === "circleNear" || swing.shape === "circleFar")
    ? (swing.centerDist || 0) : reach * 0.62;
  const center = pt(Math.cos(cur) * dist, Math.sin(cur) * dist);
  const image = img("sprites/effects/slash_03.png");
  if (image) {
    const ds = worldDirToScreen(Math.cos(cur), Math.sin(cur), camRot());
    const ang = Math.atan2(ds.y * ISO.H, ds.x * ISO.W / 2);
    const size = Math.max(48, reach * ISO.W * zoom * 0.85);
    ctx.globalAlpha = 0.9 * alpha;
    ctx.translate(center.x, center.y - 18 * zoom);
    ctx.rotate(ang);
    if (sign < 0) ctx.scale(1, -1);
    ctx.drawImage(image, -size / 2, -size / 2, size, size);
  }
  ctx.restore();
}

// Anel no chão (aura de elite/jogador, líder): elipse iso só contorno.
function ring(x, y, radius, color, width = 2.5, dashed = false, level = null) {
  const point = ws(x, y, 0, level);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(point.x, point.y, radius * ISO.W / 2 * zoom * 1.41,
    radius * ISO.H / 2 * zoom * 1.41, 0, 0, 6.29);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dashed) ctx.setLineDash([7, 5]);
  ctx.stroke();
  ctx.restore();
}

function bar(x, y, fraction, color, width = 40) {
  ctx.fillStyle = "#0008";
  ctx.fillRect(x - width / 2, y, width, 5);
  ctx.fillStyle = color;
  ctx.fillRect(x - width / 2, y, width * Math.max(0, Math.min(1, fraction)), 5);
}

const offscreen = point =>
  point.x < -300 || point.x > cv.width + 300 || point.y < -400 || point.y > cv.height + 400;
const TILE_VARIANTS = new Map();
const TILE_VARIANTS_MAX = 128;

// Variante do próprio sprite do tile: tom por camada (hue) e, no xadrez,
// o brilho da casa (escura ~8% mais escura, com variação falhadinha por
// tile em degraus — ver checkerboard.js), sem véu por cima.
function getTileVariant(path, layer, image, brightness = 1, waterTint = null, bridgeTint = null) {
  const key = `${path}|${layer}|${brightness.toFixed(3)}|${waterTint || ""}|${bridgeTint || ""}|${zoom.toFixed(3)}`;
  if (TILE_VARIANTS.has(key)) {
    const cached = TILE_VARIANTS.get(key);
    TILE_VARIANTS.delete(key);
    TILE_VARIANTS.set(key, cached);
    return cached;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(256 * zoom));
  canvas.height = Math.max(1, Math.ceil(352 * zoom));
  const tileContext = canvas.getContext("2d");
  if (!tileContext) return image;
  const hue = -Math.min(48, Math.max(0, layer) * 12);
  const filters = [];
  if (hue) filters.push(`hue-rotate(${hue}deg) saturate(1.15)`);
  if (brightness !== 1) filters.push(`brightness(${brightness.toFixed(3)})`);
  if (waterTint) filters.push(waterTint); // cor da água do bioma (mapgen: agua)
  tileContext.filter = filters.length ? filters.join(" ") : "none";
  tileContext.drawImage(image, 0, 0, canvas.width, canvas.height);
  tileContext.filter = "none";
  if (bridgeTint) {
    // Ponte sobre o rio: o sprite traz a água azul padrão embutida.
    // Tingir o tile inteiro pintaria a madeira junto, então só os
    // pixels azuis (água: azul domina) recebem o filtro do bioma —
    // mesma cor do rio/lago ao redor (Ygor 2026-12-25, tundra branquinha).
    try {
      const tinted = document.createElement("canvas");
      tinted.width = canvas.width; tinted.height = canvas.height;
      const tintContext = tinted.getContext("2d", { willReadFrequently: true });
      tintContext.filter = bridgeTint;
      tintContext.drawImage(image, 0, 0, canvas.width, canvas.height);
      const base = tileContext.getImageData(0, 0, canvas.width, canvas.height);
      const over = tintContext.getImageData(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < base.data.length; i += 4) {
        const r = base.data[i], g = base.data[i + 1], b = base.data[i + 2];
        if (base.data[i + 3] > 12 && b > r + 20 && b >= g) {
          base.data[i] = over.data[i];
          base.data[i + 1] = over.data[i + 1];
          base.data[i + 2] = over.data[i + 2];
        }
      }
      tileContext.putImageData(base, 0, 0);
    } catch {}
  }
  TILE_VARIANTS.set(key, canvas);
  if (TILE_VARIANTS.size > TILE_VARIANTS_MAX) TILE_VARIANTS.delete(TILE_VARIANTS.keys().next().value);
  return canvas;
}

// Hash determinístico por tile (falhas do xadrez, gotinhas do lago).
function tileHash(gx, gy, salt = 0) {
  let h = (gx * 374761393 + gy * 668265263 + salt * 974634211 + (MAP.seed || 0)) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) % 1000) / 1000;
}


// Folhagem do xadrez (Ygor 2026-12-25): folha SVG 16x4 de vetores
// branco/cinza sombreado; cada célula vira canvas tingido (multiply)
// pela paleta do tile, com cache — desenhar é só drawImage.
// Tintas anteriores, mais contrastantes (Ygor 2026-12-25: manter a
// tinta de antes, só a quantidade nova reduzida).
const FOLIAGE_TINTS = [
  [/^grass/, "#4a8a3a"], [/^dirt/, "#77803c"], [/^sand/, "#9a9a58"],
  [/^stone/, "#64755a"], [/^snow/, "#c3d4cc"],
];
const FOLIAGE_CACHE = new Map();
// Folhas soltas caindo da árvore apanhando (falling-leaves.js):
// partículas locais desta tela, bem pequenininhas.
const FALLING_LEAVES = [];
function foliageSprite(cell, base) {
  const tint = (FOLIAGE_TINTS.find(([re]) => re.test(base || "")) || [null, "#5d8452"])[1];
  const key = cell + "|" + tint;
  if (FOLIAGE_CACHE.has(key)) {
    const hit = FOLIAGE_CACHE.get(key);
    FOLIAGE_CACHE.delete(key); FOLIAGE_CACHE.set(key, hit);
    return hit;
  }
  const sheet = img("sprites/tiles/foliage/foliageSprites_shaded.svg");
  if (!sheet) return null;
  const { cols, cell: cs } = FOLIAGE_SHEET;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d");
  // viewBox do SVG começa na origem da grade: célula direto em px da folha.
  c.drawImage(sheet, (cell % cols) * cs, Math.floor(cell / cols) * cs, cs, cs, 0, 0, 64, 64);
  c.globalCompositeOperation = "multiply";
  c.fillStyle = tint;
  c.fillRect(0, 0, 64, 64);
  c.globalCompositeOperation = "destination-in";
  c.drawImage(sheet, (cell % cols) * cs, Math.floor(cell / cols) * cs, cs, cs, 0, 0, 64, 64);
  if (FOLIAGE_CACHE.size >= 64) FOLIAGE_CACHE.delete(FOLIAGE_CACHE.keys().next().value);
  FOLIAGE_CACHE.set(key, canvas);
  return canvas;
}

function drawTile(tile, gx, gy, z) {
  const point = w2s(gx + 0.5, gy + 0.5, z);
  if (offscreen(point)) return;
  const path = `sprites/tiles/${tile.base}_${rotatedDirLetter(tile.dir, camRot())}.png`;
  const image = img(path);
  const height = ISO.H * zoom;
  const layer = Math.max(0, Number(z) || 0);
  const wk = MAP.waterKind ? MAP.waterKind[gy * MAP.w + gx] : 0;
  const isTop = !MAP.layers[layer + 1]?.[gy]?.[gx];
  // Xadrez só no chão plano de topo (bloco/centro): borda, subida de
  // colina, rampa e água ficam de fora. Falhadinho (checkerboard.js):
  // manchas invertidas, falha pontual, tom variando tile a tile e fase
  // oposta a cada nível de altura — nada de tabuleiro perfeito.
  const flatTop = isTop && wk === 0 && /(_block|_center)$/.test(tile.base)
    && !/^(building|water)_/.test(tile.base) && !(MAP.rampWidth?.(gx, gy) > 0);
  const checker = flatTop ? checkerTile(gx, gy, layer, MAP.seed || 0) : null;
  const dark = !!checker?.dark;
  // Offset do Level Editor: water_center desce 12px (× zoom), igual lá
  // ((spriteOffsetY + waterOffsetY) * zoom, waterOffsetY padrão 12).
  const waterDy = tile.base === "water_center" ? 12 * zoom : 0;
  // Cor da água por bioma: mesmo sprite, tingido (lago e rio compartilham).
  // Ponte: só a água embaixo tinge (madeira não), com o mesmo filtro.
  const isBridge = /Bridge/i.test(tile.base) &&
    !!(MAP.bridgeWater && MAP.bridgeWater[gy * MAP.w + gx]);
  const agua = (wk > 0 || isBridge) && isTop ? MAP.waterStyle : null;
  const waterTint = agua && wk > 0
    ? `hue-rotate(${agua.hue}deg) saturate(${agua.sat}) brightness(${agua.bright})` : null;
  const bridgeTint = agua && isBridge
    ? `hue-rotate(${agua.hue}deg) saturate(${agua.sat}) brightness(${agua.bright})` : null;
  if (image) {
    const variant = getTileVariant(path, layer, image, checker ? checker.brightness : 1, waterTint, bridgeTint);
    const width = 256 * zoom, spriteHeight = 352 * zoom;
    ctx.drawImage(variant, point.x - width / 2,
      point.y + height / 2 + ISO.OFF * zoom + waterDy - spriteHeight, width, spriteHeight);
  } else {
    diamond(point.x, point.y, ISO.W * zoom, height,
      dark ? "#274e31" : layer > 0 ? "#8a7545" : "#2f5d3a", "#0003");
  }
  if (checker?.foliage.length) {
    // Folhagem do Ygor no lugar das manchinhas: vetor branco/cinza
    // tingido pela paleta do tile, tufo ancorado na base.
    for (const fo of checker.foliage) {
      const spr = foliageSprite(fo.cell, tile.base);
      if (!spr) continue;
      const fh = fo.scale * ISO.W * zoom, fw = fh;
      ctx.save();
      ctx.globalAlpha = fo.alpha * (ctx.globalAlpha ?? 1);
      ctx.translate(point.x + fo.dx * ISO.W * zoom * 0.5,
        point.y + fo.dy * height * 0.5 + fh * 0.42);
      ctx.rotate(fo.rot);
      if (fo.flip) ctx.scale(-1, 1);
      ctx.drawImage(spr, -fw / 2, -fh, fw, fh);
      ctx.restore();
    }
  }
  const tNow = performance.now() / 1000;
  if ((wk === 2 || isBridge) && isTop) {
    // Correnteza sem feixe de luz: bolhas/brilho fluindo na direção do
    // rio. Cada bolha nasce atrás, atravessa o tile no sentido da
    // correnteza e some — posição determinística por tile + tempo.
    const flow = MAP.waterFlow ? MAP.waterFlow[gy * MAP.w + gx] : -1;
    let vec;
    if (flow >= 0) {
      const [fdx, fdy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][flow];
      const sv = worldDirToScreen(fdx, fdy, camRot());
      vec = [sv.x, sv.y];
    } else {
      const dir = MAP.waterDir?.[gy * MAP.w + gx];
      const old = { N: [1, -0.5], S: [-1, 0.5], E: [1, 0.5], W: [-1, -0.5] }[rotatedDirLetter(dir, camRot())] || [1, 0.5];
      vec = [-old[0], -old[1]]; // antes fluía ao contrário do rio
    }
    const perp = [-vec[1], vec[0]];
    for (let i = 0; i < 3; i++) {
      const speed = (0.55 + tileHash(gx, gy, 31 + i) * 0.5) * (agua?.speed ?? 1);
      const along = ((tNow * speed + tileHash(gx, gy, 37 + i)) % 1) * 2 - 1;
      const side = (tileHash(gx, gy, 41 + i) - 0.5) * 0.7;
      const fade = 1 - Math.abs(along);
      const bx = point.x + (vec[0] * along + perp[0] * side) * ISO.W * zoom * 0.30;
      const by = point.y + waterDy + (vec[1] * along + perp[1] * side) * ISO.H * zoom * 0.60;
      const r = Math.max(1.8, ISO.W * zoom * (0.028 + tileHash(gx, gy, 43 + i) * 0.03));
      ctx.strokeStyle = `rgba(${agua?.sparkle || "225,246,255"},${(0.85 * (agua?.alpha ?? 1) * fade).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, r * 0.45);
      ctx.beginPath();
      ctx.ellipse(bx, by, r, r * 0.55, 0, 0, 6.29);
      ctx.stroke();
      ctx.fillStyle = `rgba(${agua?.sparkle || "225,246,255"},${(0.35 * (agua?.alpha ?? 1) * fade).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(bx - r * 0.3, by - r * 0.2, r * 0.35, r * 0.2, 0, 0, 6.29);
      ctx.fill();
    }
  } else if (wk === 1 && isTop) {
    // Lago: bolhas bem mais visíveis (antes quase sumiam) — mais tiles,
    // mais bolhas, anel + brilho, piscando suave.
    if (tileHash(gx, gy, 13) < (agua?.density ?? 0.55)) {
      const drops = tileHash(gx, gy, 17) < 0.45 ? 3 : 2;
      for (let i = 0; i < drops; i++) {
        const ox = (tileHash(gx, gy, 19 + i) - 0.5) * ISO.W * zoom * 0.55;
        const oy = (tileHash(gx, gy, 23 + i) - 0.5) * height * 0.55;
        const tw = (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(tNow * (agua?.twinkle ?? 1.6) + tileHash(gx, gy, 29 + i) * 6.28))) * (agua?.alpha ?? 1);
        const r = Math.max(2.2, ISO.W * zoom * (0.04 + tileHash(gx, gy, 47 + i) * 0.035));
        ctx.strokeStyle = `rgba(${agua?.sparkle || "230,248,255"},${(0.95 * tw).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, r * 0.4);
        ctx.beginPath();
        ctx.ellipse(point.x + ox, point.y + waterDy + oy, r, r * 0.55, 0, 0, 6.29);
        ctx.stroke();
        ctx.fillStyle = `rgba(${agua?.sparkle || "230,248,255"},${(0.5 * tw).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(point.x + ox - r * 0.3, point.y + waterDy + oy - r * 0.2,
          r * 0.38, r * 0.22, 0, 0, 6.29);
        ctx.fill();
      }
    }
    const shore = [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy]) => {
      const nx = gx + dx, ny = gy + dy;
      return nx < 0 || ny < 0 || nx >= MAP.w || ny >= MAP.h || !MAP.waterKind[ny * MAP.w + nx];
    });
    if (shore) diamond(point.x, point.y + waterDy, ISO.W * zoom * 0.92, height * 0.92, `rgba(${agua?.sparkle || "220,245,255"},0.10)`, null);
  }
}

// Flash/strobo: estouro de luz com raios e brilho, não ponto sólido.
function drawFlash(x, y, color, radius, phase) {
  const r = radius; // tamanho fixo: só gira, não cresce/encolhe (Ygor)
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6);
  glow.addColorStop(0, color);
  glow.addColorStop(0.35, color + "88");
  glow.addColorStop(1, color + "00");
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.6, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, r * 0.16);
  ctx.globalAlpha = 1;
  for (let i = 0; i < 4; i++) {
    const angle = phase * 0.15 + i * Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(angle) * r * 1.7, y - Math.sin(angle) * r * 1.7);
    ctx.lineTo(x + Math.cos(angle) * r * 1.7, y + Math.sin(angle) * r * 1.7);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1.5, r * 0.28), 0, 6.29);
  ctx.fill();
  ctx.restore();
}

function drawBargePiece(barge, piece) {
  const groundH = MAP.gz(barge.x, barge.y);
  const point = w2s(piece.x, piece.y, groundH + piece.z);
  if (offscreen(point)) return;
  const image = img(bargePieceSprite(piece, rotatedDirLetter(piece.dir, camRot())));
  if (!image) {
    diamond(point.x, point.y, ISO.W * zoom, ISO.H * zoom, "#475569", "#bae6fd");
    return;
  }
  // Mesma âncora do Level Editor/drawTile: tamanho natural x zoom
  // (tile 256x352, objeto 256x512), base no canto de baixo do bloco.
  const width = image.naturalWidth * zoom, height = image.naturalHeight * zoom;
  ctx.drawImage(image, point.x - width / 2,
    point.y + ISO.H * zoom / 2 + ISO.OFF * zoom - height, width, height);
}

function drawBargeOverlay(barge) {
  const point = ws(barge.x, barge.y);
  const bw = barge.w || BARGE_W, bd = barge.d || BARGE_D;
  const width = (bw + bd) * ISO.W / 2 * zoom;
  const baseY = point.y + (bw + bd) * ISO.H / 4 * zoom;
  // Topo visual: peça mais alta (coluna camada 2, sprite de objeto).
  const topPoint = ws(barge.x, barge.y - 4, BARGE_BASE_Z + 2);
  const topY = Math.min(point.y - BARGE_TOP_Z * ISO.Z * zoom,
    topPoint.y + ISO.H * zoom / 2 + ISO.OFF * zoom - 512 * zoom);

  // Marcador do terminal: bloco interativo central, anel ciano pulsando.
  const term = bargeTerminalAt(barge);
  const termPoint = ws(term.x, term.y, BARGE_BASE_Z + 1);
  const pulse = 0.6 + 0.4 * Math.sin(performance.now() / 220);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = "#22d3ee";
  ctx.lineWidth = Math.max(1.5, 3 * zoom);
  ctx.beginPath();
  ctx.ellipse(termPoint.x, termPoint.y - 40 * zoom, 26 * zoom, 13 * zoom, 0, 0, 6.29);
  ctx.stroke();
  ctx.fillStyle = "#a5f3fc";
  ctx.font = `bold ${Math.max(11, 22 * zoom)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("⌨", termPoint.x, termPoint.y - 52 * zoom);
  ctx.restore();

  // Escudo ao redor da estrutura, opacidade pelo nível.
  const shieldFrac = Math.max(0, Math.min(1,
    (barge.shield || 0) / (barge.maxShield || 1000)));
  if (shieldFrac > 0) {
    const shieldImage = img("sprites/effects/shield1.png");
    if (shieldImage) {
      ctx.save();
      ctx.globalAlpha = 0.18 + 0.5 * shieldFrac;
      const shieldW = width * 1.05;
      const shieldH = (baseY - topY) * 1.02;
      ctx.drawImage(shieldImage, point.x - shieldW / 2,
        baseY - shieldH, shieldW, shieldH);
      ctx.restore();
    }
  }

  // Luzes de estado em flash nas pontas/colunas da estrutura.
  // Prioridade: vermelha > amarela > roxa (mesma regra de antes).
  const hostiles = (VIEW?.enemies || []).filter(enemy =>
    !enemy.pacified && Math.hypot(enemy.x - barge.x, enemy.y - barge.y) <= 16);
  const hostileNear = hostiles.some(enemy =>
    Math.hypot(enemy.x - barge.x, enemy.y - barge.y) <= 8);
  const pulseComing = S.dev.on && VIEW?.pulseAngle != null &&
    (VIEW.pulseWarnT > 0 || VIEW.pulseLeft > 0) &&
    (VIEW.phase === "prep" || VIEW.phase === "combat");
  const light = barge.hp < barge.maxHp * 0.25 ? "#ff2222"
    : (hostileNear || pulseComing) ? "#ffcc00"
    : barge.novelty ? "#bb55ff" : null;
  if (light) {
    const t = performance.now() / 140;
    let dirX = 0, dirY = 0;
    for (const enemy of hostiles) {
      const dx = enemy.x - barge.x, dy = enemy.y - barge.y;
      const dist = Math.hypot(dx, dy) || 1;
      const weight = 1 / Math.max(2, dist);
      dirX += dx / dist * weight;
      dirY += dy / dist * weight;
    }
    if (pulseComing && !hostileNear) {
      dirX = Math.cos(VIEW.pulseAngle); dirY = Math.sin(VIEW.pulseAngle);
    }
    ({ x: dirX, y: dirY } = worldDirToScreen(dirX, dirY, camRot()));
    const dirLen = Math.hypot(dirX, dirY);
    if (dirLen > 0) { dirX /= dirLen; dirY /= dirLen; }
    // Pontas das colunas e cantos das crates, em coordenadas da estrutura.
    const spots = [[0, -4, 2], [0, 4, 2], [-2, -3, 1], [2, -3, 1], [-2, 3, 1], [2, 3, 1]];
    spots.forEach(([dx, dy, z], index) => {
      const spot = ws(barge.x + dx, barge.y + dy, BARGE_BASE_Z + z + 0.6);
      const alignment = dirLen > 0
        ? Math.max(0, (spot.x - point.x) / width * dirX + (spot.y - point.y) / width * dirY) : 0;
      drawFlash(spot.x, spot.y - 90 * zoom, light,
        Math.max(6, width * 0.022), t + index * 1.7);
    });
  }

  ctx.fillStyle = "#fff";
  ctx.font = `bold ${Math.max(10, 16 * zoom * 2)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(0,0,0,0.65)";
  ctx.strokeText("BARCAÇA", point.x, topY - 14);
  ctx.fillText("BARCAÇA", point.x, topY - 14);
  bar(point.x, topY - 8, barge.hp / barge.maxHp, "#38bdf8");
  if ((barge.maxShield || 0) > 0) {
    bar(point.x, topY - 15, shieldFrac, "#67e8f9");
  }
}

// Caixa visual (alpha) do sprite, em frações do canvas: os sprites têm
// padding transparente variável, então a escala é calibrada pelo corpo.
const SPRITE_BOX_CACHE = new Map();
function spriteBox(image, path) {
  if (SPRITE_BOX_CACHE.has(path)) return SPRITE_BOX_CACHE.get(path);
  let box = { cx: 0.5, top: 0.08, bottom: 0.96, w: 0.7, h: 0.88 };
  try {
    const w = image.naturalWidth || image.width, h = image.naturalHeight || image.height;
    if (w && h) {
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const c = canvas.getContext("2d", { willReadFrequently: true });
      c.drawImage(image, 0, 0);
      const data = c.getImageData(0, 0, w, h).data;
      let x0 = w, x1 = -1, y0 = h, y1 = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 12) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
      if (x1 >= x0 && y1 >= y0) box = {
        cx: (x0 + x1 + 1) / 2 / w, top: y0 / h, bottom: (y1 + 1) / h,
        w: (x1 - x0 + 1) / w, h: (y1 - y0 + 1) / h
      };
    }
  } catch {}
  SPRITE_BOX_CACHE.set(path, box);
  return box;
}

const NAMEPLATES = []; // nameplates do frame, desenhados em overlay
function drawMech(player) {
  const point = ws(player.x, player.y, player.z, player.gz ?? null);
  const type = Object.hasOwn(MECHS, player.mechType) ? player.mechType : "Watcher";
  const mech = MECHS[type];
  const grown = type === "Islander" && player.grown && mech.sprites.grownFront;
  const cx = Math.cos(player.aim), cy = Math.sin(player.aim);
  const facing = facingForAim(player.aim, camRot());
  const flip = facing.flip;
  let path = facing.front
    ? (grown ? mech.sprites.grownFront : mech.sprites.front)
    : (grown ? mech.sprites.grownBack : mech.sprites.back);
  let image = img(path);

  if (!image && path !== (grown ? mech.sprites.grownFront : mech.sprites.front)) {
    path = grown ? mech.sprites.grownFront : mech.sprites.front;
    image = img(path);
  }

  if (!image && path !== mech.sprites.front) {
    path = mech.sprites.front;
    image = img(path);
  }
  const rawImage = image;
  if (image) image = getPaintedMechSprite(image, path, matchPaint.get(player.id));

  // Regra dos tiles (Ygor 2026-12-24; par 2026-12-25): frente e costas
  // desenham com o MESMO fator de escala, normalizado pela bbox alpha do
  // par — a vista mais larga ocupa size.w tiles (Roamer 2, Juggler/Teacher 3,
  // Islander crescido 4) e a estreita fica proporcional, sem o mecha
  // crescer/encolher ao virar de costas. Sem paliativo de 75% pra mecha
  // grande. A vista irmã é pedida aqui pra escala já nascer do par.
  const tiles = player.grown && mech.grown?.size?.w
    ? mech.grown.size.w : (mech.size?.w || 1);
  const box = rawImage ? spriteBox(rawImage, path)
    : { cx: 0.5, top: 0.08, bottom: 0.96, w: 0.7, h: 0.88 };
  const pairFront = grown ? mech.sprites.grownFront : mech.sprites.front;
  const pairBack = grown ? mech.sprites.grownBack : mech.sprites.back;
  const refPath = path === pairFront ? pairBack : pairFront;
  const refImage = refPath && refPath !== path ? img(refPath) : null;
  const refBox = refImage ? spriteBox(refImage, refPath) : null;
  const { canvas: size, visibleW, visibleH: bodyH } =
    mechDrawSize({ tiles, isoW: ISO.W, zoom, box, refBox });
  const feetY = point.y + ISO.H * zoom * 0.18;
  const topY = feetY - bodyH;

  // Sombra = 90% do footprint (Ygor 2026-12-26), no nível (gz) do mecha.
  ell(player.x, player.y, Math.max(0.42, tiles / Math.SQRT2) * 0.9, player.color + "44", 0, player.gz ?? null);
  if (player.aura) {
    const pulse = 0.8 + 0.2 * Math.sin(performance.now() / 180);
    ell(player.x, player.y, Math.max(0.55, tiles * 0.78), player.aura.hex + "2e", 0, player.gz ?? null);
    ring(player.x, player.y, Math.max(0.55, tiles * 0.78) * pulse, player.aura.hex, 3, false, player.gz ?? null);
  }
  for (const [i, buff] of (player.buffs || []).entries()) {
    const color = { heat: "#fb923c", cold: "#22d3ee", regen: "#4ade80" }[buff.type];
    if (!color) continue;
    const pulse = 0.9 + 0.1 * Math.sin(performance.now() / 200 + i);
    ring(player.x, player.y, (Math.max(0.6, tiles * 0.62) + i * 0.22) * pulse, color, 3, false, player.gz ?? null);
  }
  // Arco frontal de defesa: setor âmbar no chão enquanto defende.
  if (player.defending && player.guardArcDeg) {
    const half = player.guardArcDeg * Math.PI / 360;
    const r = tiles * 0.75 + 0.45;
    ctx.beginPath();
    const c0 = ws(player.x, player.y, player.z, player.gz ?? null);
    ctx.moveTo(c0.x, c0.y);
    for (let i = 0; i <= 16; i++) {
      const a = player.aim - half + (2 * half * i) / 16;
      const q = ws(player.x + Math.cos(a) * r, player.y + Math.sin(a) * r, player.z, player.gz ?? null);
      ctx.lineTo(q.x, q.y);
    }
    ctx.closePath();
    ctx.fillStyle = "rgba(245,158,11,0.18)";
    ctx.fill();
    ctx.strokeStyle = "rgba(245,158,11,0.55)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  ctx.globalAlpha = player.wreck > 0 ? 0.4 : 1;
  if (image) {
    ctx.save();
    ctx.translate(point.x, feetY);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(image, -size * box.cx, -size * box.bottom, size, size);
    ctx.restore();
  } else {
    diamond(point.x, feetY - bodyH / 2, visibleW, bodyH * 0.6, player.color, "#fff");
  }
  ctx.globalAlpha = 1;
  const target = ws(player.x + cx * 1.3, player.y + cy * 1.3, player.z + 0.3, player.gz ?? null);
  ctx.strokeStyle = player.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(point.x, feetY - bodyH * 0.45);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.lineWidth = 1;
  // Nome/barras acompanham o tamanho do corpo (barra fixa de 40px sumia
  // num mecha de 3 tiles) e o nome sobe acima das barras de escudo, sem
  // sobrepor.
  const barW = Math.max(40, Math.min(110, visibleW * 0.35));
  const shieldBars = player.shield > 0 ? (player.shield > player.maxHp ? 2 : 1) : 0;
  // Nameplate em overlay (print do Ygor, 2026-12-25): desenhado DEPOIS
  // da lista de profundidade, sempre inteiro acima do sprite — tile do
  // platô na frente não corta nome nem barra pela metade. topY já é o
  // topo visível do corpo (bbox alpha, footprint 3x3 incluso).
  NAMEPLATES.push(() => {
    ctx.fillStyle = player.color;
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0,0,0,0.65)";
    const buffIcons = (player.buffs || []).map(buff =>
      ({ heat: "🔥", cold: "❄️", regen: "💚" }[buff.type] || "")).join("");
    const label = (player.name ? `${player.name} • ${type}` : type)
      + (buffIcons ? ` ${buffIcons}` : "")
      + (player.passiveCharges ? ` ✖4×${player.passiveCharges}` : "");
    ctx.strokeText(label, point.x, topY - 14 - shieldBars * 7);
    ctx.fillText(label, point.x, topY - 14 - shieldBars * 7);
    ctx.lineWidth = 1;
    bar(point.x, topY - 10, player.hp / player.maxHp, "#22c55e", barW);
    if (player.guardMax > 0) {
      bar(point.x, topY - 3, Math.max(0, player.guard || 0) / player.guardMax,
        player.defending ? "#f59e0b" : "#92400e", barW);
    }
    if (player.shield > 0) {
      bar(point.x, topY - 17,
        Math.min(1, player.shield / player.maxHp), "#67e8f9", barW);
      if (player.shield > player.maxHp) {
        bar(point.x, topY - 24,
          Math.min(1, (player.shield - player.maxHp) / player.maxHp), "#a5f3fc", barW);
      }
    }
  });
}

const PILOT_TINT_CACHE = new Map();
function tintedPilot(image, path, color) {
  const key = `${path}|${color}`;
  if (PILOT_TINT_CACHE.has(key)) return PILOT_TINT_CACHE.get(key);
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth || 256;
  canvas.height = image.naturalHeight || 512;
  const tintCtx = canvas.getContext("2d");
  if (!tintCtx) return image;
  tintCtx.drawImage(image, 0, 0);
  // Sprite base é rosa/roxo: tingir por cima deixava rosa. Dessatura
  // pela luminância e aplica a cor escolhida (neutra = cinza).
  try {
    const data = tintCtx.getImageData(0, 0, canvas.width, canvas.height);
    const [cr, cg, cb] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) || 148);
    for (let i = 0; i < data.data.length; i += 4) {
      if (!data.data[i + 3]) continue;
      const lum = 0.299 * data.data[i] + 0.587 * data.data[i + 1] + 0.114 * data.data[i + 2];
      const k = lum / 140;
      data.data[i] = Math.min(255, cr * k);
      data.data[i + 1] = Math.min(255, cg * k);
      data.data[i + 2] = Math.min(255, cb * k);
    }
    tintCtx.putImageData(data, 0, 0);
  } catch {
    tintCtx.globalCompositeOperation = "source-atop";
    tintCtx.globalAlpha = 0.45;
    tintCtx.fillStyle = color;
    tintCtx.fillRect(0, 0, canvas.width, canvas.height);
  }
  if (PILOT_TINT_CACHE.size > 64) PILOT_TINT_CACHE.clear();
  PILOT_TINT_CACHE.set(key, canvas);
  return canvas;
}

// Animação de corrida do piloto pela distância andada (não por relógio):
// guarda posição anterior e distância acumulada por jogador, então o pé
// acompanha o chão em qualquer velocidade e no multiplayer também.
const PILOT_ANIM = new Map();
const PILOT_STRIDE = 0.35; // tiles por frame (ciclo de 10 = 3.5 tiles)
function pilotRunFrame(player) {
  const pilot = player.pilot;
  let anim = PILOT_ANIM.get(player.id);
  if (!anim) {
    anim = { x: pilot.x, y: pilot.y, dist: 0 };
    PILOT_ANIM.set(player.id, anim);
  }
  const step = Math.hypot(pilot.x - anim.x, pilot.y - anim.y);
  if (step < 2) anim.dist += step; // teleporte/respawn não conta como passo
  anim.x = pilot.x; anim.y = pilot.y;
  return Math.floor(anim.dist / PILOT_STRIDE) % 10;
}

function drawPilot(player) {
  if (player.respawn > 0) return;
  const pilot = player.pilot;
  const pilotColor = player.pilotColor || player.color;
  const point = ws(pilot.x, pilot.y, pilot.z || 0, pilot.gz ?? null);
  // Piloto a 50% da altura original (Ygor 2026-12-26, corrigindo o
  // 1/3 da prévia): boneco pequeno perto do mecha, sombra/anel
  // acompanham. Colisão/velocidade/interação não mudam — só desenho.
  const PILOT_SCALE = 0.5;
  ell(pilot.x, pilot.y, 0.35 * PILOT_SCALE + 0.08, pilotColor + "66", 0, pilot.gz ?? null);
  if (player.aura) ring(pilot.x, pilot.y, 0.5 * PILOT_SCALE + 0.1, player.aura.hex, 3, false, pilot.gz ?? null);

  // Direção na tela a partir do ângulo no mundo, já com a câmera girada
  const { dir, flip } = pilotFacing(pilot.ang || 0, camRot());
  // Vista 4 (SW) só tem Run0..6 no repo: limita o frame pra não pedir
  // Human_4_Run7..9 (inexistentes) e cair no círculo de fallback.
  const frame = pilot.moving ? pilotRunFrame(player) % (dir === 4 ? 7 : 10) : 0;
  if (!pilot.moving) pilotRunFrame(player); // mantém a posição anterior em dia
  const anim = pilot.moving ? `Run${frame}` : "Idle0";
  const pilotPath = `sprites/actors/agent/Human_${dir}_${anim}.png`;
  const rawImage = img(pilotPath);
  const image = rawImage ? tintedPilot(rawImage, pilotPath, pilotColor) : null;

  if (!image) {
    ctx.beginPath();
    ctx.arc(point.x, point.y - ISO.H * zoom * 0.55 * PILOT_SCALE, Math.max(3, ISO.W * zoom * 0.16 * PILOT_SCALE), 0, 6.29);
    ctx.fillStyle = pilotColor;
    ctx.fill();
    bar(point.x, point.y - ISO.H * zoom * 1.15 * PILOT_SCALE - 8, pilot.hp / PMAX, "#fbbf24", 32);
    return;
  }

  // Antes: meio bloco de largura visual. Agora metade disso (altura
  // 50% da original). O corpo é ~25% da largura do canvas 256x512
  // (idle 22%, corrida 29%), pés a ~89% da altura.
  const w = 0.5 * ISO.W * zoom / 0.25 * PILOT_SCALE;
  const h = w * 2;
  const feetY = point.y + ISO.H * zoom * 0.18;
  ctx.save();
  ctx.translate(point.x, feetY);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(image, -w / 2, -h * 0.89, w, h);
  ctx.restore();
  bar(point.x, feetY - h * 0.89 - 8, pilot.hp / PMAX, "#fbbf24", 32);
}

function drawCarcass(carcass) {
  const path = `${FISH}${carcass.type}_skeleton${carcass.elite ? "_outline" : ""}.png`;
  const image = carcass.type && img(path);
  if (!image || !image.complete || !image.naturalWidth) {
    return ell(carcass.x, carcass.y, 0.4, "#94a3b8");
  }
  const point = ws(carcass.x, carcass.y);
  const w = ISO.W * zoom * 0.85;
  const h = w * (image.naturalHeight / image.naturalWidth);
  if (camRot() % 2 === 1) {
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.scale(-1, 1);
    ctx.drawImage(image, -w / 2, -h / 2, w, h);
    ctx.restore();
  } else {
    ctx.drawImage(image, point.x - w / 2, point.y - h / 2, w, h);
  }
}

// Direção de movimento do mob derivada localmente (o pack só traz face,
// que é sinal de vx no mundo — insuficiente com a câmera girada).
const ENEMY_DIR = new Map();
function enemyScreenFlip(enemy) {
  let track = ENEMY_DIR.get(enemy.id);
  if (!track) {
    track = { x: enemy.x, y: enemy.y, dx: enemy.face > 0 ? -1 : 1, dy: 0 };
    ENEMY_DIR.set(enemy.id, track);
    if (ENEMY_DIR.size > 600) ENEMY_DIR.clear();
  }
  const stepX = enemy.x - track.x, stepY = enemy.y - track.y;
  const step = Math.hypot(stepX, stepY);
  if (step > 3) { track.dx = enemy.face > 0 ? -1 : 1; track.dy = 0; } // teleporte/id reusado
  else if (step > 0.02) { track.dx = stepX; track.dy = stepY; }
  track.x = enemy.x; track.y = enemy.y;
  // Sprite aponta pra direita: espelha quando anda pra esquerda NA TELA.
  return worldDirToScreen(track.dx, track.dy, camRot()).x < 0;
}

function drawEnemy(enemy) {
  const point = ws(enemy.x, enemy.y, 0, enemy.gz ?? null);
  if (enemy.hop > 0) point.y -= Math.sin(enemy.hop * Math.PI) * 30 * zoom; // arco do pulo sobre o decor
  // Aura do elite: brilho + anel na cor da aura (fria = corpo a corpo,
  // quente = tiro; ícone acima da barra ensina o dano certo). Líder:
  // anel dourado tracejado + coroa — visual distinto da aura.
  if (enemy.aura) {
    const pulse = 0.75 + 0.25 * Math.sin(performance.now() / 180 + enemy.id);
    ell(enemy.x, enemy.y, (enemy.w || 0.6) * 0.95, enemy.aura + "33", 0, enemy.gz ?? null);
    ring(enemy.x, enemy.y, (enemy.w || 0.6) * 0.95 * pulse, enemy.aura, 3, false, enemy.gz ?? null);
  }
  if (enemy.leader) ring(enemy.x, enemy.y, (enemy.w || 0.6) * 0.85, "#fbbf24", 2.5, true, enemy.gz ?? null);
  const inWater = MAP.isDifficult ? MAP.isDifficult(enemy.x, enemy.y) : false;
  const prevAlpha = ctx.globalAlpha;
  if (inWater) ctx.globalAlpha = 0.6;

  let path = `${FISH}${enemy.type}${enemy.elite ? "_outline" : ""}.png`;
  let image = img(path);

  if (!image && enemy.elite) {
    path = `${FISH}${enemy.type}.png`;
    image = img(path);
  }

  let top = point.y - 30;

  if (image && image.complete && image.naturalWidth > 0) {
    // Tamanho visual proporcional à hitbox (enemy.w em tiles)
    const w = ISO.W * zoom * (enemy.w || 0.6) * 1.3;
    const h = w * (image.naturalHeight / image.naturalWidth);
    ctx.save();
    ctx.translate(point.x, point.y - h / 2);
    if (enemyScreenFlip(enemy)) ctx.scale(-1, 1);
    ctx.drawImage(image, -w / 2, -h / 2, w, h);
    ctx.restore();
    top = point.y - h - 6;
  } else {
    ell(enemy.x, enemy.y, (enemy.w || 0.8) / 2, "#ef4444");
  }

  if (enemy.hp < enemy.maxHp) {
    bar(point.x, top, enemy.hp / enemy.maxHp, "#f87171");
  }

  if (enemy.aura) {
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    // ↻ = aura que muda de cor (bônus 30%); sem ↻ é fixa (20%).
    ctx.fillText((enemy.auraTemp === "cold" ? "⚔️" : "🔫")
      + (enemy.auraChanging ? "↻" : ""), point.x, top - 6);
  }
  if (enemy.leader) {
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("👑", point.x, top - (enemy.aura ? 22 : 6));
  }
  if (enemy.capturedBy) {
    ctx.fillStyle = "#7dd3fc";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CAPTURADO", point.x, top - 6);
  }
  if (enemy.pacified) {
    ctx.fillStyle = "#6ee7b7";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PACIFICADO", point.x, top - 18);
  }
  if (inWater) ctx.globalAlpha = prevAlpha;
}

const SPLAT_CACHE = new Map();

function tintedSplat(image, path, color) {
  const key = `${path}|${color}`;
  if (SPLAT_CACHE.has(key)) {
    const cached = SPLAT_CACHE.get(key);
    SPLAT_CACHE.delete(key);
    SPLAT_CACHE.set(key, cached);
    return cached;
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const tintCtx = canvas.getContext("2d");
  if (!tintCtx) return image;
  tintCtx.drawImage(image, 0, 0, 256, 256);
  tintCtx.globalCompositeOperation = "source-in";
  tintCtx.fillStyle = color;
  tintCtx.fillRect(0, 0, 256, 256);
  SPLAT_CACHE.set(key, canvas);
  if (SPLAT_CACHE.size > 80) SPLAT_CACHE.delete(SPLAT_CACHE.keys().next().value);
  return canvas;
}

function drawSplat(splat) {
  const point = ws(splat.x, splat.y, splat.z ?? 0);
  const image = splat.sprite ? img(splat.sprite) : null;
  if (!image) return ell(splat.x, splat.y, 0.3, splat.color || "#cc0000");
  const alpha = (splat.life > 1 ? 1 : Math.max(0, splat.life)) * 0.85;
  // Largura em tiles (scale vem do tamanho do inimigo), achatado 2:1 no chão iso
  const w = ISO.W * zoom * (splat.scale || 0.7);
  const h = w / 2;
  const previousAlpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha;
  ctx.save();
  ctx.translate(point.x, point.y);
  if (!!splat.flip !== (camRot() % 2 === 1)) ctx.scale(-1, 1);
  ctx.drawImage(tintedSplat(image, splat.sprite, splat.color || "#cc0000"), -w / 2, -h / 2, w, h);
  ctx.restore();
  ctx.globalAlpha = previousAlpha;
}

// Profundidade no espaço girado (em rot=0 é a fórmula antiga exata).
const dk = (x, y) => depthKey(x, y, camRot()) + (MAP.gz(x, y) + 0.5) * 0.01;
// Entidade grande (Juggler 3x3, Roamer 2x2): profundidade pelo canto da
// frente do footprint, não pelo centro — senão o tile do platô sob a
// frente do corpo desenha depois e corta o mecha (print 2026-12-25).
// Tile genuinamente à frente do footprint continua desenhando depois.
const entityDepth = (x, y, tiles) => dk(x, y) + Math.max(0, (tiles || 1) - 1) * 2.05;
const mechTilesOf = p => (p.grown && MECHS[p.mechType]?.grown?.size?.w)
  || MECHS[p.mechType]?.size?.w || 1;

function render() {
  ctx.fillStyle = "#0a0f1a";
  ctx.fillRect(0, 0, cv.width, cv.height);
  if (!MAP || !VIEW) return;
  const me = myP();
  const actor = me && actorV(me);
  if (actor) {
    cam.x += (actor.x - cam.x) * 0.12;
    cam.y += (actor.y - cam.y) * 0.12;
    const actorZ = (actor.gz ?? MAP.gz(actor.x, actor.y))
      + (me.mode === "mecha" ? (me.z || 0) : (me.pilot.z || 0));
    cam.z = (cam.z || 0) + (actorZ - (cam.z || 0)) * 0.12;
  }

  // Culling e ordem de desenho no espaço girado: a janela visível gira
  // junto, e o chão é desenhado de trás pra frente no ângulo atual.
  const win = visibleWindow(camView());
  const visible = (x, y) => win.isVisible(x, y);
  const ground = [];
  for (let y = Math.max(0, win.yMin); y <= Math.min(MAP.h - 1, win.yMax); y++) {
    for (let x = Math.max(0, win.xMin); x <= Math.min(MAP.w - 1, win.xMax); x++) {
      if (!visible(x, y)) continue;
      const tile = MAP.layers[0][y][x];
      if (tile) ground.push([tileDepthKey(x, y, 0, camRot()), tile, x, y]);
    }
  }
  ground.sort((a, b) => a[0] - b[0]);
  for (const [, tile, x, y] of ground) drawTile(tile, x, y, 0);

  // Caverna (Ygor 2026-12-26): transparência por camada RELATIVA ao
  // nível do jogador local dentro dela — exemplo do Ygor: Z0 chão,
  // mecha na Z1 normal, Z2/Z3 acima invisíveis, a camada inteira
  // (não só o teto). Vale pra caverna dele e pras paredes
  // ao redor dela; só pra ele, cada jogador/câmera decide pela própria
  // posição. Colina aberta não muda nada.
  const actorLevel = actor ? (actor.gz ?? MAP.gz(actor.x, actor.y)) : null;
  const caveInside = actor && MAP.inCave?.(actor.x, actor.y, actorLevel)
    ? MAP.caveAt(actor.x, actor.y, actorLevel) : null;
  let caveCells = null, caveLayerCells = null;
  if (caveInside) {
    caveCells = new Set();
    const seen = new Set(), queue = [[Math.floor(actor.x), Math.floor(actor.y)]];
    while (queue.length && seen.size < 2400) {
      const [cx, cy] = queue.pop(), key = cy * MAP.w + cx;
      if (seen.has(key)) continue;
      seen.add(key);
      const c = MAP.caveAt(cx + 0.5, cy + 0.5, caveInside.floor);
      // Piso vizinho (±1, rampa/degrau dentro da caverna) é a mesma
      // caverna: sem isso o teto sobre essas células continuava visível.
      if (!c || Math.abs(c.floor - caveInside.floor) > 1) continue;
      caveCells.add(key);
      queue.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
    // Paredes ao redor entram na regra: parede baixa (Z1) normal,
    // parede alta e teto (Z2/Z3) somem, igual ao exemplo dele.
    caveLayerCells = new Set(caveCells);
    for (const key of caveCells) {
      const cx = key % MAP.w, cy = (key / MAP.w) | 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (nx >= 0 && ny >= 0 && nx < MAP.w && ny < MAP.h)
          caveLayerCells.add(ny * MAP.w + nx);
      }
    }
  }
  const list = [];
  for (const tile of MAP.upper) {
    if (!visible(tile.x, tile.y)) continue;
    const alpha = caveLayerCells?.has(tile.y * MAP.w + tile.x)
      ? caveLayerAlpha(tile.z, caveInside.floor) : 1;
    if (alpha <= 0) continue; // Z2/Z3 acima do mecha: invisível inteira
    list.push([tileDepthKey(tile.x, tile.y, tile.z, camRot()), () => {
      if (alpha >= 1) return drawTile(tile.c, tile.x, tile.y, tile.z);
      const previousAlpha = ctx.globalAlpha;
      ctx.globalAlpha = previousAlpha * alpha;
      drawTile(tile.c, tile.x, tile.y, tile.z);
      ctx.globalAlpha = previousAlpha;
    }]);
  }
  if (caveInside) {
    // Chão da caverna escurecido por inteiro, tom um pouco azulado
    // (Ygor 2026-12-26), sem esconder mob nem loot.
    for (const key of caveCells) {
      const cx = key % MAP.w, cy = (key / MAP.w) | 0;
      if (!visible(cx, cy)) continue;
      list.push([tileDepthKey(cx, cy, caveInside.floor, camRot()) + 0.005, () => {
        const point = w2s(cx + 0.5, cy + 0.5, caveInside.floor);
        diamond(point.x, point.y, ISO.W * zoom, ISO.H * zoom,
          "rgba(12,26,66,0.42)", null);
      }]);
    }
  }
  if (VIEW.fertile) {
    const area = VIEW.fertile;
    if (area.state === "dome") {
      list.push([dk(area.x, area.y) + 0.45, () => {
        const point = ws(area.x, area.y);
        const image = img(`sprites/tiles/${area.kind}_${rotatedDirLetter("S", camRot())}.png`);
        const width = ISO.W * zoom * 2;
        if (image) {
          const height = width * image.height / image.width;
          // Base visível do sprite (bbox ~335/352) no canto de baixo do chão.
          const baseY = point.y + ISO.H * zoom / 2;
          ctx.drawImage(image, point.x - width / 2, baseY - height * 0.95, width, height);
        } else ell(area.x, area.y, 1, "#6ee7b7");
      }]);
    }
    area.furrows.forEach(furrow => {
      furrow.tiles.forEach((tile, index) => {
        if (tile.hp <= 0) return;
        // Uma linha no eixo x: furrow_end em CADA PONTA (end-furrow-end),
        // com a ponta arredondada pra fora — _N na ponta inicial (noroeste
        // na tela), _S na final (sudeste) e furrow_N no meio. Antes tudo
        // era _E e as pontas ficavam dos lados da linha.
        const last = furrow.tiles.length - 1;
        const [furrowBase, furrowDir] = furrow.harvested ? ["furrow", "N"]
          : area.state === "ready" && furrow.tier !== "insufficient" ? ["furrow_cropWheat", "N"]
          : area.state === "maturing" || area.state === "ready" ? ["furrow_crop", "N"]
          : index === 0 ? ["furrow_end", "N"]
          : index === last ? ["furrow_end", "S"] : ["furrow", "N"];
        const sprite = `${furrowBase}_${rotatedDirLetter(furrowDir, camRot())}`;
        list.push([dk(tile.x, tile.y) + 0.45, () => {
          const point = ws(tile.x, tile.y);
          const image = img(`sprites/tiles/${sprite}.png`);
          const size = ISO.W * zoom * 1.4;
          if (image) {
            const height = size * image.height / image.width;
            // Por cima do chão: base visível (~337/352) ancorada no canto
            // de baixo do tile, sem afundar nem distorcer a proporção.
            const baseY = point.y + ISO.H * zoom / 2;
            ctx.drawImage(image, point.x - size / 2, baseY - height * 0.96, size, height);
          } else ell(tile.x, tile.y, 0.5, "#65a30d");
          if (tile.hp < tile.maxHp) {
            ctx.fillStyle = "#000a";
            ctx.fillRect(point.x - 20, point.y - size * 0.75, 40, 5);
            ctx.fillStyle = "#6ee7b7";
            ctx.fillRect(point.x - 20, point.y - size * 0.75, 40 * tile.hp / tile.maxHp, 5);
          }
        }]);
      });
    });
  }
  // Árvores/pedras: colidem/cobertura, sprite escala com o tamanho; ordem de
  // profundidade (atrás de quem está ao norte, na frente de quem está ao sul).
  for (const deco of MAP.decor || []) {
    if (!visible(Math.floor(deco.x), Math.floor(deco.y))) continue;
    // Decor segue a camada da caverna: no teto some junto com ela.
    const decoAlpha = caveLayerCells?.has(Math.floor(deco.y) * MAP.w + Math.floor(deco.x))
      ? caveLayerAlpha(deco.z || 0, caveInside.floor) : 1;
    if (decoAlpha <= 0) continue;
    list.push([depthKey(deco.x, deco.y, camRot()) + (deco.z || 0) * 0.01, () => {
      const previousAlpha = ctx.globalAlpha;
      ctx.globalAlpha = previousAlpha * decoAlpha;
      if (decorBroken(deco)) {
        // Quebrada: só o resto no chão (entulho/toco), sem colisão.
        ell(deco.x, deco.y, (deco.size || 1) * 0.32,
          deco.kind === "rocks" ? "rgba(120,113,108,0.55)" : "rgba(101,67,33,0.55)");
        ctx.globalAlpha = previousAlpha;
        return;
      }
      const point = ws(deco.x, deco.y); // ws já soma a altura do chão
      const image = img(`sprites/tiles/${deco.kind}_${rotatedDirLetter(deco.dir, camRot())}.png`);
      if (!image) { ctx.globalAlpha = previousAlpha; return; }
      const size = ISO.W * zoom * (deco.size || (deco.kind === "rocks" ? 1.1 : 1.5)) * (deco.kind === "rocks" ? 1.05 : 1.35);
      const height = size * image.height / image.width;
      const baseY = point.y + ISO.H * zoom / 2;
      // Tremida ao apanhar + rachaduras conforme o HP cai (sem barrinha
      // de HP — Ygor 2026-12-25: não mostrar HP de árvore nem de pedra).
      const shaking = (deco.shakeUntil || 0) > Date.now();
      const shakeX = shaking ? Math.sin(Date.now() / 28) * 3 * zoom : 0;
      ctx.drawImage(image, point.x - size / 2 + shakeX, baseY - height * 0.96, size, height);
      const maxHp = deco.maxHp || deco.hp;
      if (maxHp && deco.hp < maxHp) {
        const frac = Math.max(0, deco.hp / maxHp);
        if (frac < 0.66) { // rachaduras
          ctx.strokeStyle = "rgba(20,16,12,0.65)";
          ctx.lineWidth = Math.max(1, 2 * zoom);
          const cracks = frac < 0.33 ? 3 : 1;
          for (let i = 0; i < cracks; i++) {
            const cx = point.x + shakeX + (i - 1) * size * 0.18;
            ctx.beginPath();
            ctx.moveTo(cx, baseY - height * 0.75);
            ctx.lineTo(cx + size * 0.08, baseY - height * 0.5);
            ctx.lineTo(cx - size * 0.05, baseY - height * 0.28);
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = previousAlpha;
    }]);
  }
  for (const barge of VIEW.barges) {
    for (const piece of bargePiecesAt(barge)) {
      if (!visible(Math.floor(piece.x), Math.floor(piece.y))) continue;
      list.push([depthKey(piece.x, piece.y, camRot()) + piece.z * 0.01,
        () => drawBargePiece(barge, piece)]);
    }
    list.push([dk(barge.x, barge.y), () => NAMEPLATES.push(() => drawBargeOverlay(barge))]);
  }
  VIEW.carcasses.forEach(c => list.push([dk(c.x, c.y), () => drawCarcass(c)]));
  VIEW.pickups.forEach(p => list.push([dk(p.x, p.y), () => {
    const point = ws(p.x, p.y, 0.2);
    if (p.kind === "aura") {
      // Ícone de raio da aura no chão: tier pelo bônus (Ygor: bronze
      // 10% / prata 20% / ouro 30%) — anel externo e ⚡ na cor do tier,
      // anel interno na cor da aura, percentual legível. Passar pega.
      const pulse = 0.85 + 0.15 * Math.sin(performance.now() / 160);
      const tierHex = p.tierHex || "#facc15";
      ell(p.x, p.y, 0.6 * pulse, tierHex + "33");
      ring(p.x, p.y, 0.6 * pulse, tierHex, 4);
      ring(p.x, p.y, 0.42 * pulse, p.auraHex || tierHex, 3);
      ctx.font = `bold ${Math.round(52 * zoom)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = Math.max(2, 4 * zoom);
      ctx.strokeStyle = "rgba(0,0,0,0.65)";
      ctx.strokeText("⚡", point.x, point.y + 18 * zoom);
      ctx.fillStyle = tierHex;
      ctx.fillText("⚡", point.x, point.y + 18 * zoom);
      if (p.pct) {
        ctx.font = `bold ${Math.max(11, Math.round(20 * zoom))}px sans-serif`;
        ctx.strokeText(`+${Math.round(p.pct * 100)}%`, point.x, point.y + 46 * zoom);
        ctx.fillStyle = tierHex;
        ctx.fillText(`+${Math.round(p.pct * 100)}%`, point.x, point.y + 46 * zoom);
      }
      return;
    }
    const spritePath = DIAGRAM_SPRITES[p.kind] || DIAGRAM_SPRITES.upgrade;
    const image = img(spritePath);
    if (image) {
      // Crate bem maior (Ygor: ícone muito pequeno): 32 -> 96 (x zoom),
      // ~44% da largura do tile, legível sem cobrir o tile inteiro.
      const size = 96 * zoom;
      ctx.drawImage(image, point.x - size / 2, point.y - size / 2, size, size);
    } else {
      const fallbackColor = p.kind === "wild" ? "#eab308" : (p.kind === "weapon" ? "#e2e8f0" : "#d97706");
      ell(p.x, p.y, 0.45, fallbackColor);
    }
  }]));

  VIEW.blocks?.forEach(b => list.push([dk(b.x, b.y), () => {
    // Bloco de terra do Juggler (e muros de ruína, mesmo G.blocks): sprite
    // de bloco de terra que já existe (grass_block), desenhado como um tile
    // da camada seguinte (gz + 1), com a mesma fórmula do drawTile, subindo
    // do chão nos primeiros ~0,3s (age vem no pack; ruína nasce age 99).
    const point = ws(b.x, b.y, 1); // camada seguinte sobre o chão do tile
    const age = b.age ?? 99;
    const t = Math.min(1, age / 0.3);
    const rise = ISO.Z * zoom * (1 - (1 - t) * (1 - t)); // ease-out
    const sink = ISO.Z * zoom - rise; // começa 1 camada abaixo e sobe
    const image = img(`sprites/tiles/grass_block_${rotatedDirLetter("S", camRot())}.png`);
    const width = 256 * zoom, spriteHeight = 352 * zoom;
    const drawY = point.y + ISO.H * zoom / 2 + ISO.OFF * zoom - spriteHeight + sink;
    if (image) {
      ctx.drawImage(image, point.x - width / 2, drawY, width, spriteHeight);
    } else {
      diamond(point.x, point.y + sink, ISO.W * zoom, ISO.H * zoom, "#79b83a", "#0003");
    }
    if (b.hp != null && b.hp <= 2) { // rachadura quando apanhou, no topo do bloco
      const topY = drawY + spriteHeight * 0.455; // centro do diamante do topo
      const w = ISO.W * zoom, h = ISO.H * zoom;
      ctx.strokeStyle = "rgba(40,25,10,0.55)";
      ctx.beginPath();
      ctx.moveTo(point.x - w * 0.18, topY - h * 0.1);
      ctx.lineTo(point.x, topY + h * 0.12);
      ctx.lineTo(point.x + w * 0.15, topY - h * 0.05);
      ctx.stroke();
    }
  }]));

  VIEW.mines?.forEach(m => list.push([dk(m.x, m.y), () => {
    const image = img("sprites/gun/grenade-b.png"), point = w2s(m.x, m.y, 0);
    if (image) { const size = 30 * zoom; ctx.drawImage(image, point.x - size / 2, point.y - size / 2, size, size); }
    else ell(m.x, m.y, 0.25, "#fb923c");
  }]));
  VIEW.enemies.forEach(e => list.push([entityDepth(e.x, e.y, e.w), () => drawEnemy(e)]));
  (VIEW.bubbles || []).forEach(bubble => list.push([dk(bubble.x, bubble.y) + 0.4, () => {
    // Bolha magnética do Juggler (skill 3): círculo 5x5 pulsante com
    // contagem de presos e dano acumulado — o jogador VÊ a skill agindo.
    const pulse = 0.92 + 0.08 * Math.sin(performance.now() / 160);
    ell(bubble.x, bubble.y, 2.5 * pulse, "rgba(56,189,248,0.16)");
    ring(bubble.x, bubble.y, 2.5 * pulse, "#38bdf8", 3);
    ring(bubble.x, bubble.y, 1.6 * pulse, "rgba(125,211,252,0.6)", 2, true);
    const point = ws(bubble.x, bubble.y, 1.2);
    ctx.font = "bold 15px sans-serif"; ctx.textAlign = "center";
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.65)";
    const label = `🧲 ${bubble.trapped} · ${Math.round(bubble.stored)}`;
    ctx.strokeText(label, point.x, point.y);
    ctx.fillStyle = "#bae6fd"; ctx.fillText(label, point.x, point.y);
    ctx.lineWidth = 1;
  }]));
  (VIEW.pills || []).forEach(pill => list.push([dk(pill.x, pill.y), () => {
    const image = img(`sprites/effects/pill_${pill.type === "heat" ? "red" : pill.type === "cold" ? "blue" : "green"}.png`);
    const point = ws(pill.x, pill.y);
    if (image) ctx.drawImage(image, point.x - 14 * zoom, point.y - 14 * zoom, 28 * zoom, 28 * zoom);
    else ell(pill.x, pill.y, 0.3, "#f0abfc");
  }]));
  (VIEW.chakrams || []).forEach(disc => list.push([dk(disc.x, disc.y), () => {
    const point = ws(disc.x, disc.y, 0.35);
    ctx.strokeStyle = disc.state === "ground" ? "#a21caf" : "#e879f9";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(point.x, point.y, Math.max(6, 14 * zoom), 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }]));
  (VIEW.slaves || []).forEach(slave => list.push([dk(slave.x, slave.y), () =>
    ell(slave.x, slave.y, 0.55, "#6b7280")]));
  (VIEW.meleeSwings || []).forEach(swing => list.push([dk(swing.x, swing.y) + 0.01, () => drawMeleeSwing(swing)]));
  (VIEW.thrownMelee || []).forEach(item => list.push([dk(item.x, item.y), () => {
    const point = ws(item.x, item.y, item.state === "dropped" ? 0 : 0.4);
    if (item.state === "dropped") {
      ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(point.x, point.y, 26 * zoom, 13 * zoom, 0, 0, Math.PI * 2);
      ctx.stroke(); ctx.lineWidth = 1;
    }
    ctx.font = `${Math.max(14, 30 * zoom)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("🗡️", point.x, point.y);
  }]));
  if (VIEW.alliedMech) list.push([entityDepth(VIEW.alliedMech.x, VIEW.alliedMech.y, mechTilesOf(VIEW.alliedMech)), () =>
    drawMech({ ...VIEW.alliedMech, color: "#22c55e", mode: "mecha", wreck: 0, grown: false, aim: 0, id: "ally" })]);
  if (VIEW.anomaly?.specimen) list.push([dk(VIEW.anomaly.specimen.x, VIEW.anomaly.specimen.y), () =>
    ell(VIEW.anomaly.specimen.x, VIEW.anomaly.specimen.y, 0.6, "#92400e")]);
  (VIEW.enemyMechs || []).forEach(mech => list.push([entityDepth(mech.x, mech.y, mechTilesOf(mech)), () =>
    drawMech({ ...mech, color: "#ef4444", mode: "mecha", wreck: 0, grown: false, id: "enemy-" + mech.id })]));
  VIEW.players.forEach(player => {
    list.push([entityDepth(player.x, player.y, mechTilesOf(player)), () => drawMech(player)]);
    if (player.mode === "pilot") list.push([dk(player.pilot.x, player.pilot.y), () => drawPilot(player)]);
  });
  VIEW.splats?.forEach(splat => list.push([
    tileDepthKey(Math.floor(splat.x), Math.floor(splat.y), splat.z ?? 0, camRot()) + 0.002,
    () => drawSplat(splat)]));
  VIEW.drones?.forEach(d => list.push([dk(d.x, d.y), () => ell(d.x, d.y, 0.35, d.color)]));
  VIEW.clones?.forEach(c => list.push([dk(c.x, c.y), () => ell(c.x, c.y, 0.45, c.color + "aa")]));

  VIEW.shots.forEach(shot => list.push([dk(shot.x, shot.y), () => {
    const groundZ = MAP.gz ? MAP.gz(shot.x, shot.y) : 0;
    const point = w2s(shot.x, shot.y, (shot.z0 ?? groundZ) + 0.35); // bala reta: não sobe/desce morro

    if (shot.f === "p") {
      const spritePath = shot.sprite || "sprites/effects/laserBlue02.png";
      const image = img(spritePath);
      if (image) {
        const worldAngle = shot.ang ?? 0;
        const dirScreen = worldDirToScreen(Math.cos(worldAngle), Math.sin(worldAngle), camRot());
        const sx = dirScreen.x * (ISO.W / 2);
        const sy = dirScreen.y * ISO.H;
        const screenAngle = Math.atan2(sy, sx) + Math.PI / 2;

        // Rastro curto atrás do projétil, cor pelo tipo do feixe.
        const beamColor = spritePath.includes("Green") ? "#4ade80"
          : spritePath.includes("Red") ? "#f87171" : "#38bdf8";
        const dirLen = Math.hypot(sx, sy) || 1;
        const trail = 54 * zoom;
        const grad = ctx.createLinearGradient(point.x, point.y,
          point.x - sx / dirLen * trail, point.y - sy / dirLen * trail);
        grad.addColorStop(0, beamColor + "cc");
        grad.addColorStop(1, beamColor + "00");
        ctx.save();
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(2, 5 * zoom);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(point.x, point.y);
        ctx.lineTo(point.x - sx / dirLen * trail, point.y - sy / dirLen * trail);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.translate(point.x, point.y);
        ctx.rotate(screenAngle);

        const w = (image.naturalWidth || 13) * zoom * 0.8;
        const h = (image.naturalHeight || 57) * zoom * 1.05;
        ctx.drawImage(image, -w / 2, -h / 2, w, h);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(point.x, point.y, 4, 0, 6.29);
        ctx.fillStyle = "#38bdf8";
        ctx.fill();
      }
    } else if (shot.f === "bomb" || shot.aoe) {
      const image = img("sprites/gun/grenade-a.png");
      if (image) {
        const size = 36 * zoom;
        ctx.drawImage(image, point.x - size / 2, point.y - size / 2, size, size);
      } else {
        ctx.beginPath(); ctx.arc(point.x, point.y, 7, 0, 6.29);
        ctx.fillStyle = "#fb923c"; ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 4, 0, 6.29);
      ctx.fillStyle = shot.f === "e" ? "#ff8a2a" : "#fb923c";
      ctx.fill();
    }
  }]));

  VIEW.impacts?.forEach(imp => list.push([dk(imp.x, imp.y), () => {
    const point = w2s(imp.x, imp.y, (imp.z ?? 0) + 0.35);
    const spriteName = imp.stage === 8 ? "laserBlue08.png" : "laserBlue09.png";
    const image = img(`sprites/effects/${spriteName}`);
    if (image) {
      const w = (image.naturalWidth || 48) * zoom * 0.85;
      const h = (image.naturalHeight || 46) * zoom * 0.6;
      ctx.drawImage(image, point.x - w / 2, point.y - h / 2, w, h);
    }
  }]));

  // Folhas caindo da árvore: célula de folha solta do Ygor, tingida
  // pelo chão embaixo, balançando/girando até pousar e sumir.
  for (const leaf of FALLING_LEAVES) {
    if (!visible(Math.floor(leaf.x), Math.floor(leaf.y))) continue;
    list.push([depthKey(leaf.x, leaf.y, camRot()) + 0.02, () => {
      const base = MAP.layers[0][Math.floor(leaf.y)]?.[Math.floor(leaf.x)]?.base;
      const spr = foliageSprite(leaf.cell, base);
      if (!spr) return;
      const point = ws(leaf.x, leaf.y, leaf.h);
      const size = leaf.scale * ISO.W * zoom;
      ctx.save();
      ctx.globalAlpha = leafAlpha(leaf);
      ctx.translate(point.x, point.y);
      ctx.rotate(leaf.rot);
      if (leaf.flip) ctx.scale(-1, 1);
      ctx.drawImage(spr, -size / 2, -size / 2, size, size);
      ctx.restore();
    }]);
  }

  NAMEPLATES.length = 0;
  list.sort((a, b) => a[0] - b[0]).forEach(item => item[1]());
  for (const plate of NAMEPLATES) plate(); // nome/HP sempre por cima

  if (S.dev.on) drawPulseArrow(); // direção do pulso: só dev
  drawEnemyTracker();
  drawBargeArrow();
  if (S.dev.hitbox) {
    VIEW.players.forEach(player => {
      const active = actorV(player);
      const width = player.mode === "mecha" ? MW : PW;
      const point = ws(active.x, active.y);
      diamond(point.x, point.y, ISO.W * zoom * width, ISO.H * zoom * width, null, "#0f0");
    });
    VIEW.enemies.forEach(enemy => {
      const point = ws(enemy.x, enemy.y, 0, enemy.gz ?? null);
      diamond(point.x, point.y, ISO.W * zoom * enemy.w, ISO.H * zoom * enemy.w, null, "#f00");
    });
  }
  // Dano flutuante ligado por padrão pra todos (não é mais só dev).
  // O toggle dev "Dano Flutuante" agora só soma os outros textos (IMPACTO…).
  VIEW.fx.forEach(effect => {
    if (!effect.damage && !effect.important && !S.dev.nums) return;
    const crit = Math.max(0, Math.min(3, Math.floor(Number(effect.crit) || 0)));
    const point = ws(effect.x, effect.y, 1 + (0.8 - effect.t));
    ctx.font = `bold ${14 + crit * 3}px sans-serif`;
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0,0,0,0.65)";
    const text = `${effect.txt}${critSuffix(crit)}`;
    ctx.strokeText(text, point.x, point.y);
    ctx.fillStyle = effect.c; // crítico mantém a cor do dano
    ctx.fillText(text, point.x, point.y);
  });
  if (S.dev.fps) {
    ctx.fillStyle = "#0f0";
    ctx.font = "12px monospace";
    ctx.textAlign = "left";
    ctx.fillText(
      `FPS ${fps | 0} | inimigos ${VIEW.enemies.length} | tiros ${VIEW.shots.length} | mapa ${MAP.w}x${MAP.h} | ${MAP.biomeName}`,
      10, cv.height - 10
    );
  }
}


// Seta na borda da tela apontando de onde o próximo pulso vem. Aparece
// durante o aviso (forte, pulsando) e enquanto o pulso ainda nasce
// (discreta). Fica dentro da área segura, sem cobrir os controles.
function drawPulseArrow() {
  if (!VIEW || VIEW.pulseAngle == null) return;
  if (VIEW.phase !== "prep" && VIEW.phase !== "combat") return;
  const warning = VIEW.pulseWarnT > 0;
  if (!warning && !(VIEW.pulseLeft > 0)) return;
  const dirScreen = worldDirToScreen(Math.cos(VIEW.pulseAngle), Math.sin(VIEW.pulseAngle), camRot());
  let sx = dirScreen.x, sy = dirScreen.y; // mundo -> tela, com a câmera girada
  const len = Math.hypot(sx, sy) || 1;
  sx /= len; sy /= len;
  const margin = 56;
  const cx = cv.width / 2, cy = cv.height / 2;
  const t = Math.min(
    Math.abs(sx) > 0.01 ? (cx - margin) / Math.abs(sx) : Infinity,
    Math.abs(sy) > 0.01 ? (cy - margin) / Math.abs(sy) : Infinity);
  const x = cx + sx * t, y = cy + sy * t;
  const pulse = warning ? 0.75 + 0.25 * Math.sin(performance.now() / 160) : 0.45;
  const size = warning ? 22 : 16;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(sy, sx));
  ctx.globalAlpha = pulse;
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.7, -size * 0.62);
  ctx.lineTo(-size * 0.25, 0);
  ctx.lineTo(-size * 0.7, size * 0.62);
  ctx.closePath();
  ctx.fillStyle = "#ffcc00";
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "rgba(0,0,0,0.65)";
  ctx.stroke();
  ctx.restore();
}

// Rastreio dos últimos inimigos (Ygor 2026-12-25): sobrando <= 3 hostis
// sem nada pra nascer, ou inimigo fora da tela há tempo demais, seta
// vermelha pulsando na borda apontando pra cada um, com a distância em
// tiles. Na tela, marcador sobre o inimigo (vale atrás de parede/água:
// desenhado por cima do mundo). Cada jogador vê o da própria tela/câmera;
// host e cliente usam o mesmo VIEW do pack. Regras em enemy-tracker.js.
const enemyLastSeenAt = new Map(); // id -> performance.now() da última vez na tela
function drawEnemyTracker() {
  if (!VIEW || VIEW.phase !== "combat") { enemyLastSeenAt.clear(); return; }
  const now = performance.now();
  const me = myP();
  const actor = me && actorV(me);
  const margin = 56;
  const aliveIds = new Set();
  const enriched = (VIEW.enemies || []).map(enemy => {
    aliveIds.add(enemy.id);
    const point = ws(enemy.x, enemy.y, 0, enemy.gz ?? null);
    const onScreen = point.x >= margin && point.x <= cv.width - margin &&
      point.y >= margin && point.y <= cv.height - margin;
    if (onScreen) enemyLastSeenAt.set(enemy.id, now);
    else if (!enemyLastSeenAt.has(enemy.id)) enemyLastSeenAt.set(enemy.id, now);
    return {
      ...enemy, point, onScreen,
      offscreenFor: onScreen ? 0 : (now - enemyLastSeenAt.get(enemy.id)) / 1000,
      dist: actor ? Math.hypot(enemy.x - actor.x, enemy.y - actor.y) : null
    };
  });
  for (const id of enemyLastSeenAt.keys()) {
    if (!aliveIds.has(id)) enemyLastSeenAt.delete(id);
  }
  const tracked = trackedEnemies({
    enemies: enriched, phase: VIEW.phase,
    toSpawn: VIEW.toSpawn ?? 0, pulseLeft: VIEW.pulseLeft ?? 0
  });
  if (!tracked.length) return;
  const pulse = 0.7 + 0.3 * Math.sin(now / 150);
  for (const { enemy } of tracked) {
    const edge = edgePoint(enemy.point, cv.width, cv.height, margin);
    ctx.save();
    ctx.globalAlpha = pulse;
    if (edge.onScreen) {
      // Marcador sobre o inimigo: triângulo apontando pra baixo, quicando.
      const bob = Math.sin(now / 150) * 4;
      const x = enemy.point.x, y = enemy.point.y - 64 * zoom - 14 + bob;
      ctx.beginPath();
      ctx.moveTo(x, y + 12);
      ctx.lineTo(x - 9, y - 4);
      ctx.lineTo(x + 9, y - 4);
      ctx.closePath();
      ctx.fillStyle = "#ef4444";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(0,0,0,0.65)";
      ctx.stroke();
    } else {
      ctx.translate(edge.x, edge.y);
      ctx.rotate(edge.angle);
      const size = 20;
      ctx.beginPath();
      ctx.moveTo(size, 0);
      ctx.lineTo(-size * 0.7, -size * 0.62);
      ctx.lineTo(-size * 0.25, 0);
      ctx.lineTo(-size * 0.7, size * 0.62);
      ctx.closePath();
      ctx.fillStyle = "#ef4444";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "rgba(0,0,0,0.65)";
      ctx.stroke();
      ctx.rotate(-edge.angle);
      if (enemy.dist != null) {
        ctx.font = "bold 12px sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(0,0,0,0.65)";
        const label = `${Math.round(enemy.dist)}`;
        ctx.strokeText(label, 0, size + 12);
        ctx.fillStyle = "#fecaca";
        ctx.fillText(label, 0, size + 12);
      }
    }
    ctx.restore();
  }
}

// Seta pra barcaça (Ygor 2026-12-25): fora da tela, seta ciano na
// borda apontando pra barcaça da base do jogador, com a distância em
// tiles; qualquer pedaço dela na tela, some. Cada jogador calcula na
// própria câmera — a posição já vem no pack (VIEW.barges).
function drawBargeArrow() {
  if (!VIEW?.barges?.length) return;
  const me = myP();
  const barge = VIEW.barges[me?.base ?? 0] || VIEW.barges[0];
  if (!barge) return;
  const actor = me && actorV(me);
  const hw = (barge.w || 6) / 2, hd = (barge.d || 8) / 2;
  const marker = bargeMarker({
    point: ws(barge.x, barge.y),
    corners: [
      ws(barge.x - hw, barge.y - hd), ws(barge.x + hw, barge.y - hd),
      ws(barge.x - hw, barge.y + hd), ws(barge.x + hw, barge.y + hd)
    ],
    viewW: cv.width, viewH: cv.height, margin: 56,
    dist: actor ? Math.hypot(barge.x - actor.x, barge.y - actor.y) : null
  });
  if (!marker) return;
  const pulse = 0.75 + 0.25 * Math.sin(performance.now() / 220);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.translate(marker.x, marker.y);
  ctx.rotate(marker.angle);
  const size = 20;
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.7, -size * 0.62);
  ctx.lineTo(-size * 0.25, 0);
  ctx.lineTo(-size * 0.7, size * 0.62);
  ctx.closePath();
  ctx.fillStyle = "#22d3ee";
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "rgba(0,0,0,0.65)";
  ctx.stroke();
  ctx.rotate(-marker.angle);
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "center";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(0,0,0,0.65)";
  const label = marker.dist != null ? `⚓ ${Math.round(marker.dist)}` : "⚓";
  ctx.strokeText(label, 0, size + 12);
  ctx.fillStyle = "#a5f3fc";
  ctx.fillText(label, 0, size + 12);
  ctx.restore();
}

// ===================== HUD E TERMINAL =====================
let hudT = 0;

function updateHUD(dt) {
  if ((hudT -= dt) > 0) return;
  hudT = 0.15;
  const view = VIEW;
  if (!view) return;

  const wm = waveHeaderModel(view, S.dev.on);
  $("h-wave").innerHTML =
    `<div class="hw-num"><small>ONDA</small><b>${wm.wave}</b></div>`
    + `<div class="hw-mid"><span class="hw-phase tone-${wm.tone}">${wm.phaseLabel}</span>`
    + `<div class="hw-main">${wm.main} <small>${wm.sub}</small></div>`
    + (wm.warn ? `<div class="hw-warn">${wm.warn}</div>` : "")
    + `<div class="hw-bar"><i style="width:${Math.round(wm.frac * 100)}%"></i></div></div>`;
  const myInventory = view.players.find(player => player.id === S.myId)?.inventory;
  if (myInventory) {
    const parts = Object.values(myInventory.mobParts || {}).reduce((a, b) => a + b, 0);
    const planetary = Object.values(myInventory.planetary || {}).reduce((a, b) => a + b, 0);
    const biomeMat = biomeMatTotal(myInventory.biomeMat);
    $("h-loot").innerHTML = `<span class="res-bar">`
      + resChip(RESOURCE_ICONS.mat, "Mat", myInventory.mat)
      + (biomeMat ? resChip("🪨", "mat. de bioma", biomeMat) : "")
      + resChip(RESOURCE_ICONS.part, "partes", parts)
      + (myInventory.pendingDiag
          ? resChip(RESOURCE_ICONS.fragment, "diagramas", myInventory.pendingDiag) : "")
      + (planetary ? resChip(RESOURCE_ICONS.planetary, "matéria-prima", planetary) : "")
      + `</span>`;
  } else $("h-loot").textContent = "";

  const me = myP();
  if (me) {
    const barge = view.barges[me.base];
    const mechName = me.mechType || "Watcher";
    const towCount = towIds(me).length;
    const inMecha = me.mode === "mecha" && me.respawn <= 0;

    const esc = t => String(t).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
    const bar = (cls, name, val, max, extra = "") =>
      `<div class="hm-row"><span class="hm-head"><span class="hm-name">${name}</span>`
      + `<span class="hm-val">${Math.ceil(val)}/${max}${extra}</span></span>`
      + `<span class="hm-bar ${cls}${barFrac(val, max) <= 0.25 && cls === "hp" ? " low" : ""}">`
      + `<i style="width:${Math.round(barFrac(val, max) * 100)}%"></i></span></div>`;
    // Sem linhas de nível/arma/munição (Ygor 2026-12-26): nível vai junto
    // do nome do mecha e a munição já aparece nos botões das armas.
    const chips = [];
    // Info rápida sem poluir (Ygor 2026-12-26): config ativa, carcaças
    // rebocadas e tamanho do time — o resto já está nas barras/botões.
    const cfgLetter = MECHS[mechName]?.configs[me.weaponConfigIndex || 0]?.letter;
    if (cfgLetter) chips.push(`Config ${cfgLetter}`);
    if (towCount) {
      // Carga x capacidade; sobrecarga (acima da capacidade, até o
      // dobro) em amarelo, e vermelha no dobro cheio (Ygor 2026-12-28).
      const capacity = me.carcassCapacity || carcassCapacity(mechName);
      const maxLoad = carcassMaxLoad(mechName);
      const over = towCount > capacity;
      chips.push({
        text: `🐟 Carcaças ${towCount}/${capacity}${over ? " ⚠️ sobrecarga" : ""}`,
        cls: over ? (towCount >= maxLoad ? "overload-full" : "overload") : ""
      });
    }
    if (view.players.length > 1) chips.push(`👥 ${view.players.length} jogadores`);
    if (me.mode === "pilot") {
      const pw = (me.weapons || []).find(w => w.id === me.pilot.weapon);
      const label = esc(Wep.WEAPONS[me.pilot.weapon || "blaster-a"]?.name || me.pilot.weapon || "blaster-a");
      chips.push(pw ? (pw.reloading ? `⏳ ${label}: recarregando` : `🔫 ${label} ${pw.ammo}/${pw.maxAmmo}`) : `🔫 ${label}`);
    }
    for (const buff of me.buffs || []) {
      const label = { heat: "🔥 Calor", cold: "❄️ Frio", regen: "💚 Recuperação" }[buff.type] || buff.type;
      chips.push(`${label} ${Math.ceil(buff.t)}s`);
    }
    if (me.chainStacks) chips.push(`⚡ Corrente ×${me.chainStacks}`);
    if (me.aura) chips.push(`✨ Aura ${esc(me.aura.name)} (${esc(me.aura.bonus)}) ${Math.ceil(me.aura.t)}s`);
    if (me.passiveCharges) chips.push(`✖4 Passiva: ${me.passiveCharges} arma(s) carregada(s)`);
    if (me.guardMax) chips.push(`⚔️ Defesa ${me.guard || 0}/${me.guardMax}`
      + (me.guardPct != null ? ` (${me.guardPct}%${me.guardArcDeg ? `/${me.guardArcDeg}°` : ""}${me.guardReflectPct ? ` ↩️${me.guardReflectPct}%` : ""})` : ""));
    $("h-me").innerHTML = me.respawn > 0
      ? `<div class="hm-respawn">Renascendo em ${Math.ceil(me.respawn)}s</div>`
      // Ordem do Ygor (2026-12-26): Barcaça no topo, mecha com nível,
      // Escudo, Energia. Traje só quando o piloto está sendo usado.
      : bar("barge", "Barcaça", barge.hp, barge.maxHp)
        + bar("hp", `${esc(mechName)} Nv.${me.level ?? 10}`, me.hp, me.maxHp)
        + (me.mode === "pilot" ? bar("pilot", "Traje", me.pilot.hp, PMAX) : "")
        + bar("shield", "🛡️ Escudo", barge.shield || 0, barge.maxShield || 1000)
        + bar("energy", "🔋 Energia", me.energy ?? 0, me.maxEnergy ?? 150)
        + `<div class="hm-chips">${chips.map(c => typeof c === "string"
            ? `<span class="hm-chip">${c}</span>`
            : `<span class="hm-chip ${c.cls || ""}">${c.text}</span>`).join("")}</div>`;

    const boarding = view.travel?.state === "boarding";
    $("travel-boarding").classList.toggle("hide", !boarding);
    if (boarding) {
      const waiting = view.travel.waiting || [];
      $("travel-boarding-text").textContent =
        `🚢 Aguardando na barcaça: ${waiting.join(", ") || "ninguém"}`
        + ` — vão andando até ela e pulem pro convés. A viagem só começa com todos a bordo.`;
      $("b-travel-cancel").classList.toggle("hide", !S.isHost);
    }
    const travelState = view.travel?.state;
    if (travelState === "found" || travelState === "anomaly") {
      $("travel-vote-title").textContent = travelState === "found"
        ? "🧭 Novo local encontrado!" : `📡 Anomalia tipo ${view.travel.anomalyType}!`;
      $("travel-vote-info").textContent = travelState === "found"
        ? `Bioma: ${view.travel.biome}. Viajar para lá?`
        : "Investigar a anomalia?";
      $("travel-vote").classList.remove("hide");
    } else {
      $("travel-vote").classList.add("hide");
    }
    const active = actorV(me);
    let promptText = "";
    if (me.mode === "pilot" && Math.hypot(me.x - active.x, me.y - active.y) < 2.2 && !me.wreck) {
      promptText = `${K().toggle} Entrar no mecha`;
    } else if (towCount && me.mode === "mecha") {
      promptText = `${K().drop} Soltar carcaça(s)`;
    } else if (me.mode === "mecha" && view.carcasses.some(item => Math.hypot(item.x - active.x, item.y - active.y) < 2)) {
      promptText = me.autoPickup === false
        ? `${K().pickup} Ligar coleta automática de carcaças`
        : `🧲 Coleta automática ligada — ${K().pickup} desliga`;
    } else if (view.fertile?.state === "dome" && me.mode === "pilot"
      && Math.hypot(view.fertile.x - active.x, view.fertile.y - active.y) < 3) {
      promptText = `${K().interact} Arar a área fértil`;
    } else if (view.fertile?.state === "ready" && me.mode === "pilot") {
      promptText = `${K().interact} Colher cultivo`;
    } else if (view.fertile && ["feeding", "grace", "maturing"].includes(view.fertile.state)) {
      promptText = `🌱 Cultivo: ${view.fertile.timer}s`;
    } else if (Math.abs(active.x - barge.x) < (barge.w || 6) / 2 + 1.6
      && Math.abs(active.y - barge.y) < (barge.d || 8) / 2 + 1.6) {
      promptText = me.mode === "pilot"
        ? `${K().interact} Terminal da barcaça`
        : `${K().toggle} Sair do mecha para usar a barcaça`;
    }
    $("prompt").textContent = promptText.trim();
    $("prompt").classList.toggle("hide", !promptText);

    const hud = activeHud();
    const mainWep = me.weapons?.[0];
    const fireCd = mainWep?.reloading
      ? (typeof mainWep.reloadProgress === "number" ? Math.max(0.05, 1 - mainWep.reloadProgress) : 1)
      : 0;

    const mechConfigs = MECHS[me.mechType]?.configs || [];
    if (hud._configMech !== me.mechType) {
      hud._configMech = me.mechType;
      hud.setMechConfigs(mechConfigs.map(config => (config.letter || "A").toLowerCase()));
    }
    hud.setMechConfig(me.weaponConfigIndex || 0);
    hud.setWeapons?.((me.weapons || []).map(w => {
      const def = Wep.WEAPONS[w.id];
      return {
        id: w.id, name: def?.name || w.id, sprite: def?.sprite || null,
        kind: def?.kind || "ranged",
        ammo: w.ammo, maxAmmo: w.maxAmmo || def?.magSize || 1,
        reloading: !!w.reloading, reloadFrac: w.reloadFrac || 0
      };
    }));
    hud.setCarrying(towCount);
    hud.setInteractReady?.(canUseTerminal());
    hud.setEnabled("pickup", true);
    hud.setEnabled("jump", true);
    hud.setSpecial1Buff?.(me.mechType === "Opressor"
      ? ["heat", "cold", "regen"][me.buffSel || 0] : null);
    hud.setSkillIcons?.(me.mechType,
      me.mechType === "Opressor" ? ["heat", "cold", "regen"][me.buffSel || 0] : null);
    [1, 2, 3].forEach(n => {
      const cost = me.skillCosts?.[n - 1] ?? [10, 25, 50][n - 1];
      hud.setEnabled("special" + n,
        inMecha && (me.level ?? 10) >= skillUnlockLevel(n) && (me.energy ?? 0) >= cost);
    });
    hud.setCooldown("fire", fireCd);
  }

  const showVote = view.phase === "vote" && !ended;
  $("vote").classList.toggle("hide", !showVote);
  if (showVote) {
    const names = choice => view.players
      .filter(player => view.votes[player.id] === choice)
      .map(player => player.name).join(", ");
    const waitingVote = view.players
      .filter(player => !view.votes[player.id])
      .map(player => player.name).join(", ");
    $("vote-info").textContent =
      `Ondas sobrevividas: ${view.wave}. Os votos são coletados: quem concordar em extrair volta junto pro lobby (sem reload), quem ficar continua. Tempo: ${Math.ceil(view.timer)}s`
      + `\n🚀 Extrair: ${names("leave") || "—"} · ✅ Ficar: ${names("stay") || "—"}`
      + (waitingVote ? ` · ⏳ Falta votar: ${waitingVote}` : "")
      + (S.isHost ? "\nVocê é o host: se votar extrair, todo mundo extrai junto pra mesma sala." : "");
  }
  const termOpen = !$("term").classList.contains("hide");
  if (termOpen) {
    if (canUseTerminal()) renderTerminal();
    else $("term").classList.add("hide");
  }
  // Controles de movimentar/usar somem com o menu da barcaça ativo.
  const controlsVisible = $("term").classList.contains("hide") && !ended && !!MAP;
  if (controlsVisible && !updateHUD._controlsOn) {
    activeHud().enable();
    updateHUD._controlsOn = true;
  } else if (!controlsVisible && updateHUD._controlsOn) {
    activeHud().disable();
    updateHUD._controlsOn = false;
  }
}


const TERMINAL_CARD_REFS = new Map();

function setupTerminalShop() {
  const term = $("term");
  const list = $("term-list");
  if (!term || !list) return false;

  if (list.dataset.shopReady === "true") return true;

  const style = document.createElement("style");
  style.textContent = `
    #term {
      padding: 12px;
      padding-top: max(12px, env(safe-area-inset-top, 0px));
      padding-left: max(12px, env(safe-area-inset-left, 0px));
      padding-right: max(12px, env(safe-area-inset-right, 0px));
      padding-bottom: max(12px, env(safe-area-inset-bottom, 0px));
    }
    #term > .box {
      width: min(100%, 760px); min-width: 0; min-height: 0; max-width: 100%;
      max-height: min(100%, 740px); padding: 16px; gap: 12px; overflow: hidden;
    }
    #term h2 { margin: 0; font-size: 20px; line-height: 1.2; }
    #term-info { margin: 0; color: #bae6fd; font-variant-numeric: tabular-nums; }
    #term-list {
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
      align-content: start; min-height: 0; overflow-y: auto;
      overscroll-behavior-y: contain; touch-action: pan-y;
    }
    #term-weapons {
      display: flex; flex-direction: column; gap: 10px;
      min-height: 0; overflow-y: auto; overscroll-behavior-y: contain;
      touch-action: pan-y; -webkit-overflow-scrolling: touch; padding-right: 2px;
    }
    #term-weapons.hide { display: none; }
    #term .terminal-upgrade {
      display: flex; flex-direction: column; gap: 6px; min-width: 0;
      padding: 10px; border: 1px solid #334155; border-radius: 8px; overflow-wrap: anywhere;
    }
    #term .terminal-upgrade[data-state="ready"] { border-color: #38bdf8; }
    #term .terminal-upgrade[data-state="incompatible"] { border-color: #475569; background: #0f172a; opacity: 0.75; }
    #term .terminal-upgrade__title { margin: 0; font-size: 14px; }
    #term .terminal-upgrade__desc { margin: 0; color: #cbd5e1; }
    #term .terminal-upgrade__status { margin: auto 0 0; color: #cbd5e1; font-size: 12px; }
    #term > .box > .row { flex: 0 0 auto; flex-wrap: wrap; padding-top: 8px; border-top: 1px solid #334155; }
    #term button { min-height: 44px; white-space: normal; cursor: pointer; }
    #term button:focus-visible, #term-list:focus-visible { outline: 2px solid #7dd3fc; outline-offset: -2px; }
    #term button:disabled { cursor: default; }
    #term button[data-buy]:not(:disabled), #term #b-repair:not(:disabled) {
      background: #075985; border-color: #38bdf8; color: #fff;
    }
    #term button[data-buy]:disabled { background: #1e293b; border-color: #334155; color: #94a3b8; }
    #term #b-repair { flex: 2 1 140px; }
    #term #b-term-close { flex: 1 1 80px; }
    @media (max-width: 640px) {
      #term {
        align-items: flex-end;
        padding: 8px;
        padding-top: max(8px, env(safe-area-inset-top, 0px));
        padding-left: max(8px, env(safe-area-inset-left, 0px));
        padding-right: max(8px, env(safe-area-inset-right, 0px));
        padding-bottom: max(8px, env(safe-area-inset-bottom, 0px));
      }
      #term > .box { max-height: 100%; padding: 12px; gap: 8px; }
      #term h2 { font-size: 18px; }
      #term-list { grid-template-columns: 1fr; }
    }
  `;
  document.head.appendChild(style);
  list.tabIndex = 0;
  list.setAttribute("role", "region");
  list.setAttribute("aria-label", "Lista de melhorias da expedição");
  const cards = document.createDocumentFragment();

  for (const upgrade of UPG) {
    const card = document.createElement("article");
    card.className = "card terminal-upgrade";
    const title = document.createElement("h3");
    title.className = "terminal-upgrade__title";
    title.textContent = upgrade.name;
    const desc = document.createElement("p");
    desc.className = "terminal-upgrade__desc";
    desc.textContent = upgrade.desc;
    const status = document.createElement("p");
    status.className = "terminal-upgrade__status";
    status.id = `terminal-upgrade-status-${upgrade.id}`;
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.buy = upgrade.id;
    button.setAttribute("aria-describedby", status.id);
    card.append(title, desc, status, button);
    cards.appendChild(card);
    TERMINAL_CARD_REFS.set(upgrade.id, { card, status, button, signature: null });
  }
  list.replaceChildren(cards);
  list.dataset.shopReady = "true";
  return true;
}

let termWeaponsSignature = "";
function renderTerminalWeapons() {
  const me = myP();
  const box = $("term-weapons");
  if (!me || box.classList.contains("hide")) return;
  const signature = JSON.stringify([me.mechType, me.loadouts, me.inventory, termConfigIndex]);
  if (signature === termWeaponsSignature) return;
  termWeaponsSignature = signature;

  const mech = MECHS[me.mechType] || MECHS.Watcher;
  const inventory = me.inventory;
  box.replaceChildren();
  const info = document.createElement("p");
  info.innerHTML =
    `Expedição: ${inventory.mat} Mat • Diagramas guardados (revelam ao sair): ${inventory.pendingDiag || 0}`
    + ((me.craftQueue || []).length
      ? ` • Em fabricação: ${me.craftQueue.map(j => `${Wep.WEAPONS[j.weaponId]?.name} (${fmtRemaining(j.readyAt - Date.now())})`).join(", ")}` : "")
    + partsBlockHtml(inventory.mobParts);
  box.append(info);
  if ((me.craftQueue || []).length) {
    const acc = document.createElement("button");
    acc.textContent = "⏩ Acelerar fabricação 1h (1000 Mat)";
    acc.disabled = inventory.mat < 1000;
    acc.onclick = () => act({ t: "craftAccelerate" });
    box.append(acc);
  }

  mech.configs.forEach((config, index) => {
    const card = document.createElement("div");
    card.className = "card" + (index === termConfigIndex ? " sel" : "");
    const title = document.createElement("b");
    title.textContent = `${config.letter} — ${config.name} (${me.loadouts[index].length}/${configSlotsText(config)})`;
    card.append(title);
    const entries = (me.loadouts[index] || []).map((entry, at) =>
      typeof entry === "string" ? { id: entry, slot: at }
        : { id: entry.id, slot: Number.isInteger(entry.slot) ? entry.slot : at });
    const positions = Math.max(0,
      ...Wep.configCompositions(config).map(comp => comp.slots || 0),
      ...entries.map(entry => entry.slot + 1));
    for (let slot = 0; slot < positions; slot++) {
      const entry = entries.find(e => e.slot === slot);
      const row = document.createElement("div");
      row.className = "weapon-row";
      if (!entry) {
        row.textContent = `Posição ${slot + 1} — vaga`;
        card.append(row);
        continue;
      }
      const weaponId = entry.id;
      row.append(weaponIcon(Wep.WEAPONS[weaponId]));
      const label = document.createElement("span");
      label.textContent = `Posição ${slot + 1}: ${Wep.WEAPONS[weaponId]?.name || weaponId} — ${Wep.WEAPONS[weaponId] ? weaponStatsText(Wep.WEAPONS[weaponId]) : ""}`;
      row.append(label);
      const remove = document.createElement("button");
      remove.type = "button"; remove.className = "hangar-remove";
      remove.textContent = "Remover";
      remove.onclick = () => act({ t: "unequip", configIndex: index, slotIndex: slot });
      row.append(remove);
      card.append(row);
    }
    const select = document.createElement("button");
    select.textContent = index === termConfigIndex ? "Config selecionada" : "Selecionar config";
    select.disabled = index === termConfigIndex;
    select.onclick = () => { termConfigIndex = index; termWeaponsSignature = ""; renderTerminalWeapons(); };
    card.append(select);
    box.append(card);
  });

  const config = mech.configs[termConfigIndex];
  Object.values(Wep.WEAPONS)
    .filter(def => inventory.unlockedWeapons.includes(def.id))
    .forEach(def => {
      const card = document.createElement("div");
      card.className = "card";
      const title = document.createElement("b");
      title.textContent = `${def.name} (${SIZE_LABEL[def.size]})`;
      const infoLine = document.createElement("div");
      infoLine.textContent = `${weaponStatsText(def)} • Receita: ${recipeText(def)} • ${Wep.craftHours(def)}h`;
      const craft = document.createElement("button");
      craft.textContent = `Fabricar na ${config.letter} (${Wep.craftHours(def)}h)`;
      craft.disabled = !canAfford(inventory.mat, inventory.mobParts, def) ||
        !Wep.canFitWeapons([...(me.loadouts[termConfigIndex] || [])
          .map(entry => typeof entry === "string" ? entry : entry.id), def.id], config);
      craft.onclick = () => act({ t: "craft", weaponId: def.id, configIndex: termConfigIndex });
      card.append(weaponIcon(def), title, infoLine, craft);
      box.append(card);
    });
}

function renderTerminal() {
  const view = VIEW;
  if (!view || !setupTerminalShop()) return;

  renderTerminalWeapons();
  const mat = myP()?.inventory?.mat || 0;
  const info = $("term-info");
  const biomeMat = biomeMatTotal(myP()?.inventory?.biomeMat);
  const summary = `Seu cofre: ${mat} Mat`
    + (biomeMat ? ` • ${biomeMat} material de bioma` : "")
    + ` • Mundo ${S.world?.code || VIEW?.world?.code || "—"} • Bioma: ${MAP?.biomeName || "—"}`;
  if (info.textContent !== summary) info.textContent = summary;
  $("b-repair").disabled = mat < 20;

  const localTags = new Set();
  const me = myP();
  if (me) {
    const mech = MECHS[me.mechType] || MECHS.Watcher;
    (mech.tags || []).forEach(t => localTags.add(t));
    for (const w of me.weapons || []) {
      const def = Wep.WEAPONS[w.id];
      if (def?.tags) def.tags.forEach(t => localTags.add(t));
    }
  }

  for (const upgrade of UPG) {
    const { id, name, max, cost, tags } = upgrade;
    const refs = TERMINAL_CARD_REFS.get(id);
    const level = view.lvl[id] || 0;
    const parts = view.parts[id] || 0;
    const price = cost * level;
    const missingMat = level > 0 && level < max ? Math.max(0, price - mat) : 0;
    const compatible = !tags || tags.length === 0 || tags.some(t => localTags.has(t));
    const signature = `${level}|${parts}|${missingMat}|${compatible}`;
    if (refs.signature === signature) continue;
    refs.signature = signature;

    if (!level) {
      refs.card.dataset.state = "locked";
      refs.status.textContent = upgrade.parts
        ? `Bloqueada • Peças coletadas: ${parts}/${upgrade.parts}`
        : "Bloqueada • Encontre um diagrama";
      refs.button.hidden = true;
      refs.button.disabled = true;
    } else if (level >= max) {
      refs.card.dataset.state = "max";
      refs.status.textContent = `Nível ${level}/${max} • Nível máximo`;
      refs.button.hidden = true;
      refs.button.disabled = true;
    } else if (!compatible) {
      refs.card.dataset.state = "incompatible";
      refs.status.textContent = `Incompatível com seu mecha/armas atuais`;
      refs.button.textContent = `Melhorar — ${price} Mat`;
      refs.button.setAttribute("aria-label", `Melhorar ${name} por ${price} Mat (incompatível)`);
      refs.button.hidden = false;
      refs.button.disabled = true;
    } else {
      refs.card.dataset.state = missingMat ? "unavailable" : "ready";
      refs.status.textContent = missingMat ? `Nível ${level}/${max} • Faltam ${missingMat} Mat` : `Nível ${level}/${max}`;
      refs.button.textContent = `Melhorar — ${price} Mat`;
      refs.button.setAttribute("aria-label", `Melhorar ${name} por ${price} Mat`);
      refs.button.hidden = false;
      refs.button.disabled = missingMat > 0;
    }
  }
}

// ===================== LOOP E INICIALIZAÇÃO =====================
let last = performance.now();
let sendT = 0, broadcastT = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  fps = fps * 0.95 + (1 / Math.max(dt, 0.001)) * 0.05;

  if (MAP && !ended) {
    const input = readInput();
    if (S.isHost && G) {
      const me = G.players.find(player => player.id === S.myId);
      if (me) {
        const old = me.input || {};
        me.input = { ...input };
        for (const key of EDGES) me.input[key] = !!(input[key] || old[key]);
        // Clique de recarga (índice da arma) sobrevive até o mundo
        // consumir; índice 0 é válido, não pode virar boolean.
        me.input.reloadWeapon = input.reloadWeapon ?? old.reloadWeapon ?? null;
      }
      clearEdges();
      if (!(S.paused && !S.online) && !G.over) updateWorld(getGameCtx(), dt);
      VIEW = pack(getGameCtx());
      observeAudioState(VIEW);
  observeWreckHint(VIEW);
      if (S.online && (broadcastT += dt) > 0.05) {
        broadcastT = 0;
        Net.broadcast(VIEW);
      }
    } else if (!S.isHost) {
      // Desenha interpolado entre snapshots (movimento liso).
      const sampled = snapshotBuffer.sample(now);
      if (sampled) VIEW = sampled;
      if ((sendT += dt) > 0.033) {
        sendT = 0;
        Net.sendInput(input);
        clearEdges();
      }
    }
  }
  updateZoom(dt);
  updateLeaves(FALLING_LEAVES, dt);
  if (MAP) {
    render();
    updateHUD(dt);
  }
  requestAnimationFrame(frame);
}

function resize() {
  cv.width = innerWidth;
  cv.height = innerHeight;
  // Só o primeiro resize define o zoom; girar/redimensionar a tela não
  // reseta o zoom manual nem o zoom do piloto.
  if (baseZoom === null) {
    zoom = 0.65; // câmera mais perto (antes ~0,45); zoom manual ajusta daí
    baseZoom = zoom;
    window.__mbarge_zoom = zoom;
  }
}

addEventListener("resize", resize);
installFullscreenButton();
installWavePanelToggle();

// Área de testes: painel + ações ligadas nos caminhos reais do jogo.
// Só é chamada em TEST_MODE (testes.html). Multiplayer desligado aqui:
// solo/local, pra poder nenhum vazar pra partida de verdade.
function setupTestPanel() {
  for (const id of ["b-host", "b-join", "in-code"]) {
    const node = $(id);
    if (node) { node.disabled = true; node.title = "Multiplayer desligado na área de testes"; }
  }
  const actions = createTestActions({
    biomeIds: Object.keys(BIOMES),
    mechIds: Object.keys(MECHS),
    mobTypes: Fish.ENEMY_TYPES,
    vault,
    saveVault,
    log,
    myId: S.myId,
    getGame: () => G,
    getPlayer: () => G?.players.find(player => player.id === S.myId) || null,
    setPendingBiome: biome => { pendingTestBiome = biome; },
    regenerateMap: biome => {
      pendingTestBiome = biome;
      getGameCtx().onNewMap(Math.random() * 1e9 | 0, biome, false);
    },
    rebuildPlayer: (mechType, level) => {
      // createGameState limpa Fish.enemies: guarda e devolve os mobs.
      const saved = [...Fish.enemies];
      const fresh = createGameState([{
        id: S.myId, name: myName(), mechType, pilotColor: vault.pilotColor,
        vault: vaultSnapshot(), loadouts: mechLoadouts(mechType),
        pilotWeapon: vault.pilotWeapon,
        upgrades: upgradesSnapshot(), progression: { level, xp: 0 }
      }], MAP, { Fish, Wep, MECHS, COLORS, PMAX }).players[0];
      Fish.enemies.length = 0;
      Fish.enemies.push(...saved);
      return fresh;
    },
    setSelectedMech: mechType => {
      S.selectedMech = mechType;
      persistSelectedMech();
      const sel = $("sel-mech");
      if (sel) sel.value = mechType;
    },
    refreshLobby: () => {
      refreshLobbyMechs();
      if (!$("vault").classList.contains("hide")) renderVault();
      if (!$("craft").classList.contains("hide")) renderCraft();
    },
    devAction,
    grantCrystal: quality => { grantCrystal(vault, quality).revealed = true; },
    startWave: number => startWave(getGameCtx(), number),
    setGod: on => { S.dev.god = on; },
    fill: {
      crystalQ: CRYSTAL_Q, glandQ: GLAND_Q, fruitQ: ["podre", "perfeito", "raro"],
      mobParts: Wep.MOB_PARTS.map(part => part.id), mobColors: Wep.MOB_COLORS,
      weaponIds: Object.keys(Wep.WEAPONS)
    }
  });
  document.body.appendChild(buildTestPanel({
    version: GAME_VERSION,
    biomes: Object.entries(BIOMES).map(([id, biome]) => ({ id, name: biome.nome })),
    mechs: Object.values(MECHS).map(mech => ({ id: mech.id, name: mech.name })),
    mobTypes: Fish.ENEMY_TYPES,
    actions,
    getStatus: () => {
      const player = G?.players.find(item => item.id === S.myId);
      return {
        inGame: !!G, god: S.dev.god, pendingBiome: pendingTestBiome,
        biomeId: MAP?.biome || null, biomeName: MAP?.biomeName || null,
        wave: G?.wave ?? 0, phase: G?.phase || "lobby",
        mobs: G ? G.enemies.length + G.enemyMechs.length : 0,
        mechType: player?.mechType || S.selectedMech,
        level: player?.level ?? progressionOf(S.selectedMech).level
      };
    },
    startSolo: () => {
      if (G) return log("🧪 Já está em partida. Volte ao lobby pra recomeçar.", "#fbbf24");
      $("b-solo").click();
    },
    backToLobby: () => { pendingReturnGroup = { role: "solo" }; returnToLobby(); }
  }));
  log("🧪 Área de testes ativa — cofre separado, multiplayer desligado.", "#7dd3fc");
}

(async function boot() {
  resize();
  buildUI();
  // Primeira vez: cards de boas-vindas sobre o lobby; fechar marca
  // como visto no save e não aparece de novo.
  if (showWelcome && !TEST_MODE)
    openMenuHelp("bemvindo", document, {
      onClose: () => { if (markWelcomeSeen(vault)) saveVault(); },
    });
  restoreDevState();
  if (TEST_MODE) setupTestPanel();
  installAudioUnlock();
  const muteBtn = document.createElement("button");
  muteBtn.id = "mute-btn";
  muteBtn.type = "button";
  muteBtn.title = "Som ligado/desligado";
  muteBtn.setAttribute("aria-label", "Som ligado/desligado");
  muteBtn.style.cssText = "position:fixed;top:8px;right:96px;z-index:60;"
    + "width:40px;height:40px;border-radius:10px;font-size:18px;cursor:pointer;";
  const paintMute = () => { muteBtn.textContent = isMuted() ? "🔇" : "🔊"; };
  paintMute();
  muteBtn.onclick = e => { e.stopPropagation(); toggleMute(); paintMute(); };
  document.body.appendChild(muteBtn);
  try {
    const [baseLoaded, tilesFound] = await Promise.all([loadBase(), discoverTiles()]);
    BASE = baseLoaded;
    if (!BASE.tiles) BASE.tiles = tilesFound;
    const metrics = BASE.isoMetrics || {};
    ISO.W = metrics.ISO_W ?? ISO.W;
    ISO.H = metrics.ISO_H ?? ISO.H;
    ISO.Z = metrics.LAYER_STEP_Y ?? ISO.Z;
    ISO.OFF = metrics.spriteOffsetY ?? ISO.OFF;
  } catch (error) {
    alert(error.message);
  }
  requestAnimationFrame(frame);
})();

// Itens elegíveis pra troca entre jogadores (desenho do Ygor,
// 2026-12-28): a troca em si ainda não está implementada — aqui fica
// pronto o que pode entrar nela. Cristais/glândulas/frutos/pacotes/
// pérola/gema/potência removida já eram do desenho; entram também
// BAIA de laboratório, CILINDRO de fusão e ÁREA DE CULTIVO, desde
// que NÃO estejam em uso: baia com trabalho na fila, cilindro
// fabricando/combinando e área com fruto plantado ou fertilizante
// ativo ficam de fora até liberarem.
import { glandBaysOf, glandBayQualityOf, glandBaySpeedBonus } from "./glands.js";
import { normalizeAgroVault } from "./agroarea.js";
import { BIOMES } from "./mapgen.js";

export const TRADE_MAX_PER_SIDE = 10;

export function tradeableBays(vault, now = Date.now()) {
  return glandBaysOf(vault)
    .filter(bay => !(bay.queue || []).length)
    .map(bay => ({ kind: "baia", uid: bay.uid,
      cylinderQuality: glandBayQualityOf(bay),
      speedBonus: glandBaySpeedBonus(bay),
      label: `Baia de laboratório qualidade ${glandBayQualityOf(bay)}` }));
}
export function tradeableCylinders(vault) {
  return (vault.fusionCylinders || [])
    .filter(c => c && c.ready === true && !c.job && !c.waiting)
    .map(c => ({ kind: "cilindro", uid: c.uid, quality: c.quality,
      label: `Cilindro de fusão até ${c.quality}` }));
}
export function tradeableAgroAreas(vault, now = Date.now()) {
  normalizeAgroVault(vault);
  return (vault.agroAreas || [])
    .filter(area => !area.crop && (Number(area.fertilizerUntil) || 0) <= now)
    .map(area => ({ kind: "area-cultivo", uid: area.uid, biome: area.biome,
      label: `Área de cultivo (${BIOMES[area.biome]?.nome || area.biome})` }));
}
// Só os três tipos novos por enquanto; os demais itens do desenho
// entram aqui quando a tela de troca existir.
export function tradeableStructures(vault, now = Date.now()) {
  return [...tradeableBays(vault, now), ...tradeableCylinders(vault),
    ...tradeableAgroAreas(vault, now)];
}
export const isTradeableStructure = (vault, kind, uid, now = Date.now()) =>
  tradeableStructures(vault, now).some(item => item.kind === kind && item.uid === uid);

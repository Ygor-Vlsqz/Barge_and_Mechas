// Campanha (Ygor 2026-12-28): estrutura pronta pra ele preencher.
// Por enquanto um único mundo de opção, sem conteúdo de campanha
// inventado: cada entrada aqui vira um card na escolha de mundo da
// Campanha. Pra detalhar um mundo depois, é preencher os campos da
// entrada (nome, descrição, biomas/código fixos) e acrescentar
// entradas novas na lista — a tela já mostra todas.
import { generateWorld, normalizeWorld } from "./worlds.js";

export const CAMPAIGN_WORLDS = [
  {
    id: "campanha-1",
    name: "Mundo da Campanha",
    description: "O mundo da campanha. O que tem nele, o Ygor detalha depois.",
    // Sem biomas/código fixos ainda: o mundo é gerado como o da
    // expedição comum, só que é a única opção da lista.
    code: null,
    biomes: null,
  },
];

// Mundos oferecidos na Campanha, no mesmo formato dos cards da
// expedição comum (worldCardHtml/startAsHost), com o nome e a
// descrição da entrada da campanha junto.
export function campaignWorldChoices(rng = Math.random) {
  return CAMPAIGN_WORLDS.map(entry => {
    const world = entry.biomes?.length
      ? normalizeWorld({ code: entry.code, biomes: entry.biomes })
      : generateWorld(rng);
    return {
      ...world,
      campaignId: entry.id,
      campaignName: entry.name,
      campaignDescription: entry.description,
    };
  }).filter(Boolean);
}

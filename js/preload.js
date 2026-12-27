import { bargeSpritePaths } from "./barge-structure.js";

// Pré-carregamento de assets: lobby e fase.
// Objetivo: nada pipocar carregando na tela. As listas são derivadas das
// definições reais (MECHS, WEAPONS, mapa gerado), nunca de uma lista solta
// que desatualiza. Quem carrega é o cache img() do game.js — aqui só
// decidimos O QUE e em que ORDEM, e a fila anda em tempo ocioso
// (requestIdleCallback) pra não travar lobby nem fase.

const uniq = list => [...new Set(list.filter(Boolean))];

// Lobby: o que pode ser mostrado antes de entrar na fase.
// critical = aparece no lobby/arsenal/fabricação; background = camadas dos
// mundos do fundo (gerado na hora com seed nova — pré-carregar as camadas
// não fixa o fundo, só evita espera na composição; o sorteio continua).
export function lobbyPreloadPaths({ mechs, weapons }) {
  const critical = [];
  for (const mech of Object.values(mechs || {})) {
    const s = mech.sprites || {};
    critical.push(s.front, s.back, s.frontMask, s.backMask,
      s.grownFront, s.grownBack, s.grownFrontMask, s.grownBackMask);
  }
  for (const weapon of Object.values(weapons || {})) critical.push(weapon.sprite);
  critical.push(
    ...bargeSpritePaths(),
    "sprites/objects/crate-small.png",
    "sprites/objects/crate-medium.png",
    "sprites/objects/crate-wide.png",
  );
  const background = [];
  for (let i = 0; i < 28; i++) background.push(`sprites/planets/noise${String(i).padStart(2, "0")}.png`);
  for (let i = 0; i < 11; i++) background.push(`sprites/planets/light${i}.png`);
  for (let i = 0; i < 3; i++) background.push(`sprites/planets/sphere${i}.png`);
  return { critical: uniq(critical), background: uniq(background) };
}

// Fase: derivado do mapa gerado (tiles e decoração que realmente existem
// nele) + atores/efeitos que a expedição pode mostrar. Grupos em ordem de
// prioridade: chão primeiro (é o que aparece na entrada), resto depois.
export function phasePreloadPaths({ map, weapons, fishPrefix = "sprites/actors/enemies/fish_" }) {
  const tiles = new Set();
  // Câmera giratória: a variante exibida gira com o ângulo, então pré-carrega
  // as 4 direções de cada base usada no mapa (todas existem no repo).
  const addTileAllDirs = base => {
    for (const dir of "NESW") tiles.add(`sprites/tiles/${base}_${dir}.png`);
  };
  for (const layer of map?.layers || []) {
    for (const row of layer || []) {
      for (const cell of row || []) {
        if (cell?.base && cell?.dir) addTileAllDirs(cell.base);
      }
    }
  }
  for (const deco of map?.decor || []) {
    if (deco?.kind && deco?.dir) addTileAllDirs(deco.kind);
  }
  // Cultivo: domo e furrows nascem durante a fase, fora das camadas do mapa.
  for (const kind of ["dome", "dome_small", "furrow", "furrow_crop", "furrow_cropWheat", "furrow_end"]) {
    for (const dir of "NESW") tiles.add(`sprites/tiles/${kind}_${dir}.png`);
  }
  // Bloco de terra do Juggler/ruínas: sprite grass_block, pode nascer em
  // qualquer mapa mesmo se o bioma não usa esse tile no chão.
  addTileAllDirs("grass_block");

  const actors = [];
  // Piloto: 5 vistas (0 costas NE, 1 perfil E, 2 frente SE, 3 frente S,
  // 4 frente SW; flip cobre NW/W). Human_4_Run7..9 não existem no repo.
  for (const dir of [0, 1, 2, 3, 4]) {
    actors.push(`sprites/actors/agent/Human_${dir}_Idle0.png`);
    const frames = dir === 4 ? 7 : 10;
    for (let f = 0; f < frames; f++) actors.push(`sprites/actors/agent/Human_${dir}_Run${f}.png`);
  }
  for (const color of ["pink", "blue", "orange", "green", "red"]) {
    actors.push(`${fishPrefix}${color}.png`, `${fishPrefix}${color}_outline.png`,
      `${fishPrefix}${color}_skeleton.png`, `${fishPrefix}${color}_skeleton_outline.png`);
  }
  actors.push(`${fishPrefix}grey.png`, ...bargeSpritePaths());

  const effects = [];
  for (const weapon of Object.values(weapons || {})) effects.push(weapon.bulletSprite);
  effects.push(
    "sprites/effects/laserBlue02.png",
    "sprites/effects/laserBlue08.png",
    "sprites/effects/laserBlue09.png",
    "sprites/effects/shield1.png",
    "sprites/effects/pill_red.png",
    "sprites/effects/pill_blue.png",
    "sprites/effects/pill_green.png",
    "sprites/objects/crate-small.png",
    "sprites/objects/crate-medium.png",
    "sprites/objects/crate-wide.png",
  );
  // Splats: séries b (11) e c (14), as únicas que existem no repo e as
  // únicas sorteadas em world.js.
  for (let f = 1; f <= 11; f++) effects.push(`sprites/effects/Splats/splat b (${f}).png`);
  for (let f = 1; f <= 14; f++) effects.push(`sprites/effects/Splats/splat c (${f}).png`);

  return { tiles: uniq([...tiles]), actors: uniq(actors), effects: uniq(effects) };
}

// Fila progressiva: dispara `batch` itens por fatia de tempo ocioso.
// load(path) é quem realmente carrega (cache img() no game.js).
// Dedupe entre chamadas: caminho já enfileirado/carregado não volta.
export function createPreloadQueue({ load, batch = 6, schedule } = {}) {
  const seen = new Set();
  const pending = [];
  let scheduled = false;
  const idle = schedule || (cb => {
    if (typeof requestIdleCallback === "function") requestIdleCallback(cb, { timeout: 500 });
    else setTimeout(cb, 50);
  });
  function pump() {
    scheduled = false;
    let n = batch;
    while (n-- > 0 && pending.length) {
      try { load(pending.shift()); } catch {}
    }
    if (pending.length && !scheduled) { scheduled = true; idle(pump); }
  }
  return {
    // Grupos entram na ordem dada: primeiro grupo = maior prioridade.
    add(...groups) {
      for (const group of groups) {
        for (const path of group || []) {
          if (path && !seen.has(path)) { seen.add(path); pending.push(path); }
        }
      }
      if (pending.length && !scheduled) { scheduled = true; idle(pump); }
    },
    get pendingCount() { return pending.length; },
    get seenCount() { return seen.size; },
  };
}

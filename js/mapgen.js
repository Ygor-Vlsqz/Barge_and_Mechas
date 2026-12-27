/* mapgen.js — gerador procedural: biomas, níveis, paredões, rampas, lagos, rios e cavernas */
import { decorMaxHp } from "./decor-hp.js";

(function (root) {
  'use strict';

  const MAX_LAYERS = 9, MAX_H = MAX_LAYERS - 1;
  // 0:+gx(↘) 1:+gy(↙) 2:-gx(↖) 3:-gy(↗)
  const OFF = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const opp = d => (d + 2) & 3, bit = d => 1 << d;

  // ===== Tabelas validadas no editor =====
  const DIR4 = ['N', 'E', 'S', 'W']; // End: lado conectado | Slope: lado que desce
  const RIVER_BY_MASK = {
    5: ['grass_river', 'N'], 10: ['grass_river', 'E'],
    3: ['grass_riverBend', 'N'], 6: ['grass_riverBend', 'E'], 12: ['grass_riverBend', 'S'], 9: ['grass_riverBend', 'W'],
    11: ['grass_riverSplit', 'N'], 7: ['grass_riverSplit', 'E'], 14: ['grass_riverSplit', 'S'], 13: ['grass_riverSplit', 'W'],
    15: ['grass_riverCrossing', 'N'],
    1: ['grass_riverEnd', 'N'], 2: ['grass_riverEnd', 'E'], 4: ['grass_riverEnd', 'S'], 8: ['grass_riverEnd', 'W'],
  };
  const WATER_EDGE  = { 3: 'N', 0: 'E', 1: 'S', 2: 'W' };  // lado da terra
  const WATER_RIVER = { 3: 'E', 0: 'S', 1: 'W', 2: 'N' };  // lado por onde o rio entra
  const CONCAVE = { 12: 'N', 9: 'E', 3: 'S', 6: 'W' };     // terra em 2 lados ortogonais
  const CONVEX  = { '-1,-1': 'N', '1,-1': 'E', '1,1': 'S', '-1,1': 'W' }; // terra só na diagonal

  // ===== Autotile de bordas (regra validada no Level Editor) =====
  // dir = lado onde o terreno é mais baixo. Chave: "dy,dx"
  const AT_DIR = { '-1,0': 'W', '1,0': 'E', '0,-1': 'S', '0,1': 'N', '-1,-1': 'S', '-1,1': 'W', '1,1': 'N', '1,-1': 'E' };
  const EDGE_SETS = {
    cliff: { edge: 'cliff_top',   outer: 'cliff_topCorner',   inner: 'cliff_topCornerInner' },
    dirt:  { edge: 'cliff',       outer: 'cliff_corner',      inner: 'cliff_cornerInner' },
    slope: { edge: 'grass_slope', outer: 'grass_slopeConvex', inner: 'grass_slopeConcave' },
  };
  function classify(hg, W, H, x, y) {
    const v = hg[y * W + x];
    const low = (dy, dx) => {
      const nx = x + dx, ny = y + dy;
      return nx >= 0 && ny >= 0 && nx < W && ny < H && hg[ny * W + nx] < v;
    };
    const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([a, b]) => low(a, b));
    const diag = [[-1, -1], [-1, 1], [1, 1], [1, -1]].filter(([a, b]) => low(a, b));
    if (!ortho.length) {
      if (!diag.length) return { kind: 'center' };
      return diag.length === 1 ? { kind: 'inner', dir: AT_DIR[diag[0].join()] } : null;
    }
    if (ortho.length === 1) {
      const [dr, dc] = ortho[0];
      const ok = diag.every(([a, b]) => (dr && a === dr) || (dc && b === dc));
      return ok ? { kind: 'edge', dir: AT_DIR[`${dr},${dc}`] } : null;
    }
    if (ortho.length === 2) {
      const dr = ortho.find(o => o[0])?.[0], dc = ortho.find(o => o[1])?.[1];
      if (!dr || !dc) return null; // lados opostos: sem tile
      const ok = diag.every(([a, b]) => a === dr || b === dc);
      return ok ? { kind: 'outer', dir: AT_DIR[`${dr},${dc}`] } : null;
    }
    return null;
  }

  // ===== Biomas =====
  // levels: níveis possíveis do terreno | clamp: true = só rampas, false = permite paredões
  // slope: chance de uma face de platô ganhar rampa
  const BIOMES = {
    planicie_lagos:     { nome: 'Planície de Lagos',    levels: [0,0,0,0,1],       scale: .035, clamp: true,  edge: 'slope', slope: .9,  lakes: 7,  lakeR: [3,7], rivers: 2, trib: .3, bridge: .10, caves: 0, pal: 'grass', agua: { hue: -12, sat: 1.05, bright: 1.02, sparkle: '225,246,255', alpha: .9,  speed: 1,   twinkle: 1.6, density: .55 } },
    colinas_rios:       { nome: 'Colinas e Rios',       levels: [0,0,1,1,2,3],     scale: .05,  clamp: true,  edge: 'slope', slope: .8,  lakes: 2,  lakeR: [3,5], rivers: 5, trib: .6, bridge: .12, caves: 0, pal: 'grass', agua: { hue: -18, sat: 1.1,  bright: 1.0,  sparkle: '220,248,240', alpha: .9,  speed: 1.15,twinkle: 1.8, density: .5 } },
    pedregal:           { nome: 'Pedregal e Paredões',  levels: [0,1,1,2,3,3,4],   scale: .07,  clamp: false, edge: 'cliff', slope: .25, lakes: 1,  lakeR: [2,4], rivers: 1, trib: .2, bridge: .05, caves: 2, pal: 'rock', agua: { hue: -6,  sat: .75,  bright: .95,  sparkle: '215,232,245', alpha: .8,  speed: .9,  twinkle: 1.3, density: .4 }  },
    canions_rios:       { nome: 'Cânions e Rios',       levels: [0,0,0,2,3,3],     scale: .045, clamp: false, edge: 'dirt',  slope: .15, lakes: 1,  lakeR: [3,5], rivers: 5, trib: .5, bridge: .15, caves: 1, pal: 'sand', agua: { hue: -42, sat: 1.0,  bright: 1.02, sparkle: '215,250,235', alpha: .9,  speed: 1.1, twinkle: 1.7, density: .45 }  },
    montanhas_cavernas: { nome: 'Montanhas e Cavernas', levels: [0,0,1,2,3,4,4],   scale: .04,  clamp: true,  edge: 'mix',   slope: .6,  lakes: 1,  lakeR: [2,4], rivers: 2, trib: .3, bridge: .05, caves: 6, pal: 'rock', agua: { hue: -22, sat: .9,   bright: 1.08, sparkle: '230,248,255', alpha: .9,  speed: 1.2, twinkle: 1.5, density: .45 }  },
    pantano:            { nome: 'Pântano',              levels: [0],               scale: .06,  clamp: true,  edge: 'slope', slope: 0,   lakes: 14, lakeR: [2,4], rivers: 8, trib: .8, bridge: .20, caves: 0, pal: 'dirt', agua: { hue: -72, sat: .65,  bright: .78,  sparkle: '195,232,175', alpha: .5,  speed: .35, twinkle: .7,  density: .35 }  },
    planalto:           { nome: 'Planaltos',            levels: [0,0,2,2,2,3],     scale: .03,  clamp: false, edge: 'cliff', slope: .5,  lakes: 4,  lakeR: [3,6], rivers: 3, trib: .4, bridge: .10, caves: 2, pal: 'grass', agua: { hue: -15, sat: 1.0,  bright: 1.04, sparkle: '225,246,255', alpha: .9,  speed: 1,   twinkle: 1.6, density: .5 } },
    arquipelago:        { nome: 'Arquipélago',          levels: [0,0,0,1,1,2],     scale: .05,  clamp: true,  edge: 'slope', slope: .7,  lakes: 18, lakeR: [4,8], rivers: 3, trib: .4, bridge: .25, caves: 0, pal: 'sand', agua: { hue: -28, sat: 1.25, bright: 1.12, sparkle: '255,255,255', alpha: 1,   speed: 1.5, twinkle: 3.2, density: .8 }  },
    mesas:              { nome: 'Mesas do Deserto',     levels: [0,0,0,0,3,3],     scale: .04,  clamp: false, edge: 'dirt',  slope: .35, lakes: 0,  lakeR: [2,3], rivers: 1, trib: .1, bridge: .05, caves: 3, pal: 'sand', agua: { hue: -55, sat: .95,  bright: 1.0,  sparkle: '220,250,225', alpha: .85, speed: .8,  twinkle: 1.4, density: .45 }  },
    dunas:              { nome: 'Dunas',                levels: [0,0,1,1,2],       scale: .08,  clamp: true,  edge: 'slope', slope: 1,   lakes: 1,  lakeR: [2,3], rivers: 0, trib: 0,  bridge: 0,   caves: 0, pal: 'sand', agua: { hue: -58, sat: .9,   bright: 1.03, sparkle: '225,252,228', alpha: .85, speed: .7,  twinkle: 1.3, density: .5 }  },
    terracos:           { nome: 'Terraços',             levels: [0,1,2,3,4],       scale: .025, clamp: true,  edge: 'mix',   slope: .9,  lakes: 2,  lakeR: [2,4], rivers: 2, trib: .3, bridge: .10, caves: 1, pal: 'grass', agua: { hue: -48, sat: 1.1,  bright: 1.0,  sparkle: '215,252,232', alpha: .9,  speed: 1.05,twinkle: 1.9, density: .55 } },
    labirinto:          { nome: 'Labirinto de Rocha',   levels: [0,0,3,3],         scale: .11,  clamp: false, edge: 'cliff', slope: .4,  lakes: 0,  lakeR: [2,3], rivers: 0, trib: 0,  bridge: 0,   caves: 4, pal: 'rock', agua: { hue: -32, sat: .8,   bright: .85,  sparkle: '205,238,240', alpha: .7,  speed: .85, twinkle: 1.1, density: .4 }  },
    tundra:             { nome: 'Tundra Gelada',        levels: [0,0,0,1,2,2],     scale: .045, clamp: true,  edge: 'mix',   slope: .6,  lakes: 6,  lakeR: [3,6], rivers: 2, trib: .3, bridge: .10, caves: 1, pal: 'snow', agua: { hue: -10, sat: .35,  bright: 1.25, sparkle: '235,248,255', alpha: .8,  speed: .5,  twinkle: .9,  density: .3 }  },
  };

  // Lista de candidatos: usa o 1º que existir em availableTiles; o último é o fallback
  const PALETTES = {
    grass: { top: ['grass_block'], fill: ['dirt_block', 'grass_block'], slope: ['grass_slope'], cave: ['dirt_center', 'grass_center'] },
    rock:  { top: ['stone_block', 'grass_block'], fill: ['stone_block', 'grass_block'], slope: ['stone_slope', 'grass_slope'], cave: ['stone_center', 'grass_center'] },
    sand:  { top: ['sand_block', 'grass_block'], fill: ['sand_block', 'dirt_block', 'grass_block'], slope: ['sand_slope', 'grass_slope'], cave: ['sand_center', 'grass_center'] },
    dirt:  { top: ['dirt_block', 'grass_block'], fill: ['dirt_block', 'grass_block'], slope: ['dirt_slope', 'grass_slope'], cave: ['dirt_center', 'grass_center'] },
    snow:  { top: ['snow_block', 'stone_block', 'grass_block'], fill: ['snow_block', 'stone_block', 'grass_block'], slope: ['snow_slope', 'stone_slope', 'grass_slope'], cave: ['stone_center', 'grass_center'] },
  };

  // ===== Regras das rampas =====
  const RAMP_MARGIN = 3;    // bordas mínimas de cada lado da rampa
  const RAMP_WIDE = 0.6;    // chance da rampa ter 2 tiles (mecha passa); senão 1 (só piloto)

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function makeNoise(rng) {
    const g = new Float32Array(256 * 256);
    for (let i = 0; i < g.length; i++) g[i] = rng();
    const v = (x, y) => g[((y & 255) << 8) + (x & 255)];
    const s = t => t * t * (3 - 2 * t);
    const n = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = s(x - xi), yf = s(y - yi);
      const a = v(xi, yi), b = v(xi + 1, yi), c = v(xi, yi + 1), d = v(xi + 1, yi + 1);
      return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
    };
    return (x, y) => {
      let t = 0, amp = 1, f = 1, sum = 0;
      for (let o = 0; o < 4; o++) { t += n(x * f, y * f) * amp; sum += amp; amp *= .5; f *= 2; }
      return t / sum;
    };
  }

  function generate(opts = {}) {
    const players = Math.max(1, opts.players | 0 || 1);
    const seed = (opts.seed ?? Math.floor(Math.random() * 2 ** 31)) >>> 0;
    const rng = mulberry32(seed);
    const R = (a, b) => a + Math.floor(rng() * (b - a + 1));
    const keys = Object.keys(BIOMES);
    const biome = BIOMES[opts.biome] ? opts.biome : keys[Math.floor(rng() * keys.length)];
    const B = BIOMES[biome];

    // Tamanho: dobro do anterior (mínimo 120 + 120*jogadores; solo 240x240,
    // um dos eixos pode ser até 50% maior). Features escalam por AREA_K,
    // renderização já é recortada pela câmera, então o custo é na geração.
    const base = (20 + 20 * players) * 6;
    let W = base, H = base;
    if (opts.exactSize) {
      // Editor de níveis (Ygor 2026-12-27): tamanho exato da grade,
      // menor que o mínimo de jogo. Só o editor passa esta opção;
      // o jogo segue no tamanho de sempre.
      W = Math.max(4, opts.width | 0 || base);
      H = Math.max(4, opts.height | 0 || base);
    } else {
      const ext = Math.round(base * rng() * .5);
      if (rng() < .5) W += ext; else H += ext;
      if (opts.width) W = Math.max(base, opts.width | 0);
      if (opts.height) H = Math.max(base, opts.height | 0);
    }

    const N = W * H, AREA_K = N / 2500;
    const idx = (x, y) => y * W + x;
    const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
    const okCell = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1;

    const hgt = new Int8Array(N), lake = new Uint8Array(N), riv = new Uint8Array(N);
    const rslope = new Uint8Array(N), bridge = new Uint8Array(N), reserved = new Uint8Array(N);
    const rivFlow = new Int8Array(N).fill(-1); // direção da correnteza por célula (0..3 = OFF), da nascente pra foz
    const rampW = new Uint8Array(N), cave = new Int8Array(N).fill(-1), cave2 = new Int8Array(N).fill(-1);
    const caveH = new Int8Array(N).fill(2), cave2H = new Int8Array(N).fill(2); // altura livre (blocos)
    const mouth = new Map();
    const noise = makeNoise(rng);

    // ---------- 1. Relevo ----------
    const raw = new Float32Array(N); let mn = 1, mx = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = noise(x * B.scale, y * B.scale); raw[idx(x, y)] = v;
      if (v < mn) mn = v; if (v > mx) mx = v;
    }
    const L = B.levels;
    for (let i = 0; i < N; i++) {
      const t = (raw[i] - mn) / (mx - mn || 1);
      hgt[i] = Math.min(MAX_H, L[Math.min(L.length - 1, Math.floor(t * L.length))]);
    }
    // remove pilares e buracos isolados
    for (let p = 0; p < 3; p++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = idx(x, y), cnt = {}; let same = 0;
      for (const [ox, oy] of OFF) {
        if (!inB(x + ox, y + oy)) continue;
        const hh = hgt[idx(x + ox, y + oy)];
        if (hh === hgt[c]) same++;
        cnt[hh] = (cnt[hh] || 0) + 1;
      }
      if (same < 2) { let best = hgt[c], bc = -1; for (const k in cnt) if (cnt[k] > bc) { bc = cnt[k]; best = +k; } hgt[c] = best; }
    }
    // suaviza (clamp) + rebaixa células sem tile válido, até estabilizar
    let ch = true;
    while (ch) {
      ch = false;
      if (B.clamp) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (const [ox, oy] of OFF) {
        if (!inB(x + ox, y + oy)) continue;
        const c = idx(x, y), n = idx(x + ox, y + oy);
        if (hgt[c] > hgt[n] + 1) { hgt[c] = hgt[n] + 1; ch = true; }
      }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const c = idx(x, y);
        if (hgt[c] > 0 && !classify(hgt, W, H, x, y)) { hgt[c]--; ch = true; }
      }
    }
    const edgeStyle = h => B.edge === 'mix' ? (h === 1 ? 'slope' : 'cliff') : (B.edge || 'cliff');

    // ---------- 2. Cavernas (design do Ygor 2026-12-26) ----------
    // Exemplo dele: Z0 é o chão onde o mecha pisa, mecha fica na Z1,
    // Z2/Z3 acima são invisíveis pra quem está dentro. Altura livre
    // ch (2 ou 3 blocos): vazio f+1..f+ch, teto em f+ch+1..h. Mecha
    // de 1 ou 2 de lado entra em caverna de 2; mecha de 3 (Juggler)
    // só entra em caverna de 3 ou mais — sem encolher nem teleportar.
    // Sobre o teto é o patamar superior: onde há altura, uma segunda
    // caverna empilha igual sobre o teto da primeira.
    function tunnel(x, y, d, f, ch) {
      const cells = [], len = R(8, 24), roof = f + ch + 1;
      const mark = c => {
        if (cave[c] < 0) { cave[c] = f; caveH[c] = ch; cells.push(c); }
        if (hgt[c] >= roof + 3 && roof + 3 <= MAX_H && cave2[c] < 0) { cave2[c] = roof; cave2H[c] = 2; }
      };
      for (let s = 0; s < len; s++) {
        if (!okCell(x, y)) break;
        const c = idx(x, y);
        if (hgt[c] < f + 3) break;
        // Caverna alta (3) sob morro de 2: levanta o teto pra altura
        // livre existir de verdade, senão Juggler nunca acha caverna.
        if (hgt[c] < roof) hgt[c] = roof;
        mark(c);
        // Alarga pros dois lados sempre: túnel precisa de ~3 tiles
        // de largura pro mecha grande (Juggler 2,7) passar nas curvas
        // sem travar na quina — era parte do "não consigo entrar".
        for (const p of [(d + 1) & 3, (d + 3) & 3]) {
          const px = x + OFF[p][0], py = y + OFF[p][1];
          if (okCell(px, py) && hgt[idx(px, py)] >= f && cave[idx(px, py)] < 0) mark(idx(px, py));
        }
        if (rng() < .2) d = (d + (rng() < .5 ? 1 : 3)) & 3;
        x += OFF[d][0]; y += OFF[d][1];
      }
      if (cells.length < 4) { cells.forEach(c => { cave[c] = -1; cave2[c] = -1; }); return false; }
      return true;
    }
    const nCaves = Math.round(B.caves * AREA_K);
    for (let t = 0, made = 0; t < nCaves * 60 && made < nCaves; t++) {
      const x = R(2, W - 3), y = R(2, H - 3), e = idx(x, y);
      if (cave[e] >= 0 || reserved[e]) continue;
      const f = hgt[e];
      const ch = rng() < .45 ? 3 : 2, roof = f + ch + 1;
      let placed = false;
      for (const d of [0, 1, 2, 3].sort(() => rng() - .5)) {
      // Boca: anda na direção até achar teto de verdade (h >= f+3).
      // Em bioma com clamp (montanhas) o vizinho imediato é só f+1 —
      // exigir f+3 colado na boca fazia caverna nenhuma nascer lá.
      // As células do caminho viram corredor de entrada aberto.
      let sx = x, sy = y, corridor = [];
      for (let step = 0; step < 7; step++) {
        sx += OFF[d][0]; sy += OFF[d][1];
        if (!okCell(sx, sy)) { corridor = null; break; }
        const c = idx(sx, sy);
        if (cave[c] >= 0) { corridor = null; break; }
        if (hgt[c] >= f + 3) break;
        if (hgt[c] < f) { corridor = null; break; }
        corridor.push(c);
        if (step === 6) corridor = null;
      }
      if (!corridor) continue;
      const before = new Set();
      for (let i = 0; i < N; i++) if (cave[i] >= 0) before.add(i);
      if (!tunnel(sx, sy, d, f, ch)) continue;
      const tunnelCells = [];
      for (let i = 0; i < N; i++) if (cave[i] >= 0 && !before.has(i)) tunnelCells.push(i);
      corridor.forEach(c => {
        if (cave[c] < 0) { cave[c] = f; caveH[c] = ch; }
        // corredor também largo: laterais viram entrada aberta
        const cx = c % W, cy = (c / W) | 0;
        for (const [ox, oy] of OFF) {
          if (!okCell(cx + ox, cy + oy)) continue;
          const n = idx(cx + ox, cy + oy);
          if (cave[n] < 0 && hgt[n] >= f) { cave[n] = f; caveH[n] = ch; }
        }
      });
      // Caverna dupla (patamar superior do Ygor): parte das cavernas
      // ganha morro próprio — teto vira chão da caverna de cima
      // (f+3), parede f+4/f+5, teto f+6. O anel ao redor sobe a f+3
      // pra dar acesso andando à boca da caverna superior.
      if (rng() < .35 && roof + 3 <= MAX_H) {
        const fresh = tunnelCells; // corredor de entrada NÃO sobe
        for (const c of fresh) {
          if (hgt[c] < roof + 3) hgt[c] = roof + 3;
          cave2[c] = roof; cave2H[c] = 2;
          const cx = c % W, cy = (c / W) | 0;
          for (const [ox, oy] of OFF) {
            if (!inB(cx + ox, cy + oy)) continue;
            const n = idx(cx + ox, cy + oy);
            if (cave[n] < 0 && n !== e && hgt[n] < roof) hgt[n] = roof;
          }
        }
      }
      // Clareira na boca: vizinhos do corredor rebaixam pro nível da
      // entrada, senão mecha grande trava no footprint antes de entrar.
      for (const c of [e, ...corridor]) {
        const cx = c % W, cy = (c / W) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!inB(cx + dx, cy + dy)) continue;
          const n = idx(cx + dx, cy + dy);
          if (cave[n] < 0 && !reserved[n] && hgt[n] > f) hgt[n] = f;
        }
      }
      reserved[e] = 1; made++; placed = true; break;
      }
      void placed;
    }

    // ---------- 3. Lagos ----------
    const isL = (x, y) => inB(x, y) && lake[idx(x, y)] === 1;
    function lakeTile(x, y) {
      let m = 0;
      for (let d = 0; d < 4; d++) if (!isL(x + OFF[d][0], y + OFF[d][1])) m |= bit(d);
      const dl = [];
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) if (!isL(x + sx, y + sy)) dl.push([sx, sy]);
      if (m === 0) {
        if (!dl.length) return ['water_center', 'N'];
        if (dl.length === 1) return ['grass_waterConvex', CONVEX[dl[0].join(',')]];
        return null;
      }
      if ((m & (m - 1)) === 0) { // borda simples
        const d = Math.log2(m) | 0, [lx, ly] = OFF[d];
        for (const [sx, sy] of dl) if (lx !== 0 ? sx !== lx : sy !== ly) return null;
        return ['grass_water', WATER_EDGE[d], d];
      }
      if (CONCAVE[m]) { // canto externo
        let cx = 0, cy = 0;
        for (let d = 0; d < 4; d++) if (m & bit(d)) { cx += OFF[d][0]; cy += OFF[d][1]; }
        for (const [sx, sy] of dl) if (sx === -cx && sy === -cy) return null;
        return ['grass_waterConcave', CONCAVE[m]];
      }
      return null;
    }
    function cleanLakes() {
      let ch = true;
      while (ch) {
        ch = false;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const c = idx(x, y);
          if (lake[c] && !lakeTile(x, y)) { lake[c] = 0; ch = true; }
        }
      }
    }
    const nLakes = B.lakes ? Math.max(1, Math.round(B.lakes * AREA_K)) : 0;
    // Mapa pequeno do editor: raio do lago limitado pra caber na grade
    // (em tamanho de jogo o limite nunca aperta e nada muda).
    const lakeFit = Math.floor((Math.min(W, H) - 6) / 2);
    for (let k = 0; k < nLakes && lakeFit >= 2; k++) for (let t = 0; t < 30; t++) {
      const r = R(Math.min(B.lakeR[0], lakeFit), Math.min(B.lakeR[1], lakeFit)), cx = R(r + 2, W - r - 3), cy = R(r + 2, H - r - 3);
      const c0 = idx(cx, cy);
      if (lake[c0] || cave[c0] >= 0) continue;
      const lh = hgt[c0], rx = r * (.7 + rng() * .6), ry = r * (.7 + rng() * .6), o = rng() * 100;
      let cnt = 0;
      for (let y = cy - r - 1; y <= cy + r + 1; y++) for (let x = cx - r - 1; x <= cx + r + 1; x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        if (dx * dx + dy * dy > .75 + .5 * noise(x * .25 + o, y * .25)) continue;
        if (!okCell(x, y)) continue;
        const c = idx(x, y);
        if (hgt[c] !== lh || cave[c] >= 0) continue;
        let ok = true;
        for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1; i++) {
          if (!inB(x + i, y + j)) continue;
          const n = idx(x + i, y + j);
          if (hgt[n] < lh || cave[n] >= 0) { ok = false; break; }
        }
        if (ok) { lake[c] = 1; cnt++; }
      }
      if (cnt >= 4) break;
    }
    cleanLakes();

    // ---------- 4. Rios (traçados de trás pra frente: da foz até a nascente) ----------
    function freeFor(n, from) {
      if (lake[n] || riv[n] || cave[n] >= 0 || reserved[n]) return false;
      const x = n % W, y = (n / W) | 0;
      for (const [ox, oy] of OFF) {
        if (!inB(x + ox, y + oy)) continue;
        const m = idx(x + ox, y + oy);
        if (m !== from && (riv[m] || lake[m])) return false;
      }
      return true;
    }
    function walk(s, fromDir, heading, minLen) {
      const path = [s]; riv[s] |= bit(fromDir); rivFlow[s] = fromDir;
      let cur = s, from = fromDir;
      const len = R(minLen, minLen * 4);
      for (let step = 0; step < len; step++) {
        const cx = cur % W, cy = (cur / W) | 0;
        const perp = [(heading + 1) & 3, (heading + 3) & 3];
        if (rng() < .5) perp.reverse();
        const cand = rng() < .7 ? [heading, ...perp] : [...perp, heading];
        let moved = false;
        for (const d of cand) {
          if (d === from) continue;
          const nx = cx + OFF[d][0], ny = cy + OFF[d][1];
          if (!okCell(nx, ny)) continue;
          const n = idx(nx, ny);
          if (!freeFor(n, cur)) continue;
          const dh = hgt[n] - hgt[cur];
          if (dh === 1) { // rampa de rio: precisa ser reta e não pode emendar em outra rampa
            const prev = path[path.length - 2];
            if (from !== opp(d) || path.length < 2 || rslope[prev] || hgt[n] > MAX_H) continue;
            rslope[cur] = from + 1;
          } else if (dh !== 0) continue;
          riv[cur] |= bit(d); riv[n] |= bit(opp(d)); rivFlow[n] = opp(d);
          from = opp(d); heading = d; cur = n; path.push(n); moved = true;
          break;
        }
        if (!moved) break;
      }
      if (path.length < minLen) { path.forEach(p => { riv[p] = 0; rslope[p] = 0; rivFlow[p] = -1; }); return null; }
      return path;
    }
    function branch(path) {
      if (path.length < 6) return;
      for (let t = 0; t < 10; t++) {
        const c = path[R(2, path.length - 3)];
        if (rslope[c] || (riv[c] !== 5 && riv[c] !== 10)) continue;
        const d = riv[c] === 5 ? (rng() < .5 ? 1 : 3) : (rng() < .5 ? 0 : 2);
        const x = c % W + OFF[d][0], y = ((c / W) | 0) + OFF[d][1];
        if (!okCell(x, y)) continue;
        const n = idx(x, y);
        if (!freeFor(n, c) || hgt[n] !== hgt[c]) continue;
        riv[c] |= bit(d);
        if (walk(n, opp(d), d, 5)) return;
        riv[c] &= ~bit(d);
      }
    }
    const lakeEdges = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!lake[idx(x, y)]) continue;
      const t = lakeTile(x, y);
      if (t && t[0] === 'grass_water') lakeEdges.push({ x, y, d: t[2] });
    }
    const nRiv = Math.round(B.rivers * AREA_K);
    for (let k = 0, t = 0; k < nRiv && t < nRiv * 30; t++) {
      let path = null;
      if (lakeEdges.length && rng() < .6) {
        const e = lakeEdges[R(0, lakeEdges.length - 1)], c = idx(e.x, e.y);
        const sx = e.x + OFF[e.d][0], sy = e.y + OFF[e.d][1];
        if (!okCell(sx, sy) || mouth.has(c)) continue;
        const s = idx(sx, sy);
        if (!freeFor(s, c) || hgt[s] !== hgt[c]) continue;
        path = walk(s, opp(e.d), e.d, 6);
        if (path) mouth.set(c, e.d);
      } else { // rio que sai pela borda do mapa
        const side = R(0, 3);
        const [x, y] = [[0, R(2, H - 3)], [R(2, W - 3), 0], [W - 1, R(2, H - 3)], [R(2, W - 3), H - 1]][side];
        const s = idx(x, y);
        if (!freeFor(s, -1)) continue;
        path = walk(s, opp(side), side, 8);
      }
      if (path) { if (rng() < B.trib) branch(path); k++; }
    }
    // Foz no lago: a célula da boca também corre pra dentro do lago.
    for (const [c, d] of mouth) rivFlow[c] = opp(d);
    // Pontes: metade da chance e distância mínima de 12 tiles entre elas,
    // pra não agrupar várias pontes no mesmo trecho de rio.
    const bridgePts = [];
    for (let c = 0; c < N; c++) {
      if ((riv[c] !== 5 && riv[c] !== 10) || rslope[c] || rng() >= B.bridge / 2) continue;
      const bx = c % W, by = (c / W) | 0;
      if (bridgePts.some(([px, py]) => Math.hypot(px - bx, py - by) < 12)) continue;
      bridge[c] = 1; bridgePts.push([bx, by]);
    }

    // ---------- 5. Rampas de terreno (substituem a borda na MESMA fileira) ----------
    // Uma célula serve se é borda reta do platô, virada para d, com desnível de 1.
    const blockedCell = c => lake[c] || riv[c] || cave[c] >= 0 || reserved[c];
    function rampOK(x, y, d) {
      const c = idx(x, y), h = hgt[c];
      if (h <= 0 || blockedCell(c) || edgeStyle(h) === 'slope') return false;
      const nx = x + OFF[d][0], ny = y + OFF[d][1];
      if (!inB(nx, ny)) return false;
      const n = idx(nx, ny);
      if (hgt[n] !== h - 1 || blockedCell(n)) return false;
      const t = classify(hgt, W, H, x, y);
      return !!t && t.kind === 'edge' && t.dir === DIR4[d];
    }
    function placeRamp(run) {
      const w = rng() < RAMP_WIDE ? 2 : 1;
      if (run.length < w + RAMP_MARGIN * 2 || rng() >= B.slope) return;
      const free = run.length - w - RAMP_MARGIN * 2;
      const start = RAMP_MARGIN + Math.floor(rng() * (free + 1));
      for (let k = start; k < start + w; k++) rampW[run[k]] = w;
    }
    if (B.slope > 0) for (let d = 0; d < 4; d++) {
      const alongY = OFF[d][0] !== 0;          // face voltada para ±x corre ao longo de y
      const lines = alongY ? W : H, len = alongY ? H : W;
      for (let a = 0; a < lines; a++) {
        let run = [];
        for (let b = 0; b <= len; b++) {
          const x = alongY ? a : b, y = alongY ? b : a;
          const good = b < len && rampOK(x, y, d);
          const c = good ? idx(x, y) : -1;
          if (good && run.length && hgt[c] === hgt[run[0]]) { run.push(c); continue; }
          placeRamp(run);
          run = good ? [c] : [];
        }
      }
    }

    // ---------- 6. Monta as camadas ----------
    const P = PALETTES[B.pal];
    const avail = opts.availableTiles ? new Set(opts.availableTiles) : null;
    const pick = l => { if (avail) for (const t of l) if (avail.has(t)) return t; return l[l.length - 1]; };
    const T = { top: pick(P.top), fill: pick(P.fill), slope: pick(P.slope), cave: pick(P.cave) };
    const layers = Array.from({ length: MAX_LAYERS }, () => Array.from({ length: H }, () => Array(W).fill(null)));
    const put = (z, x, y, base, dir = 'S') => { if (z < MAX_LAYERS) layers[z][y][x] = { base, dir }; };

    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = idx(x, y), h = hgt[c];
      if (cave[c] >= 0) {
        const f = cave[c], roof = f + caveH[c] + 1;
        for (let z = 0; z < f; z++) put(z, x, y, T.fill);
        put(f, x, y, T.cave);
        // vazio f+1..f+ch; teto roof..h. Com caverna superior, o teto
        // é o chão dela e o vazio dela fica acima dele.
        if (cave2[c] >= 0) {
          const roof2 = cave2[c] + cave2H[c] + 1;
          put(cave2[c], x, y, T.cave);
          for (let z = roof2; z < h; z++) put(z, x, y, T.fill);
          put(h, x, y, T.top);
        } else if (h >= roof) {
          for (let z = roof; z < h; z++) put(z, x, y, T.fill);
          put(h, x, y, T.top);
        }
        // h < roof: corredor de entrada aberto, sem teto sobre a cabeça.
        continue;
      }
      for (let z = 0; z < h; z++) put(z, x, y, T.fill);
      if (lake[c]) {
        const t = mouth.has(c) ? ['grass_waterRiver', WATER_RIVER[mouth.get(c)]] : lakeTile(x, y);
        put(h, x, y, t[0], t[1]);
      } else if (rslope[c]) {
        put(h, x, y, T.top);
        put(h + 1, x, y, 'grass_riverSlope', DIR4[rslope[c] - 1]);
      } else if (riv[c]) {
        let [b, d] = RIVER_BY_MASK[riv[c]];
        if (bridge[c]) b = 'grass_riverBridge';
        else if (b === 'grass_riverEnd' && rng() < .4) b = 'grass_riverEndSquare';
        put(h, x, y, b, d);
      } else {
        const t = h > 0 ? classify(hgt, W, H, x, y) : null;
        if (!t || t.kind === 'center') put(h, x, y, T.top);
        else if (rampW[c] && t.kind === 'edge') put(h, x, y, T.slope, t.dir); // rampa no lugar da borda
        else put(h, x, y, EDGE_SETS[edgeStyle(h)][t.kind], t.dir);
      }
    }

    return {
      version: 1, gridSize: Math.max(W, H), gridW: W, gridH: H, maxLayers: MAX_LAYERS,
      biome, biomeName: B.nome, seed, players, layers, rampW, rivFlow, cave, cave2, caveH, cave2H, agua: B.agua || null,
    };
  }

  // Todos os nomes que alguma paleta pode pedir (top/fill/slope/cave),
  // pra descoberta automática sondar a pasta sem duplicar a lista.
  const PALETTE_TILES = [...new Set(Object.values(PALETTES).flatMap(p => Object.values(p).flat()))];

  const api = { generate, BIOMES, PALETTES, PALETTE_TILES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MapGen = api;
})(typeof window !== 'undefined' ? window : globalThis);

// ===================== FORMATO DO JOGO (ES module) =====================
const MG = globalThis.MapGen;
const isWater = b => /water|river/i.test(b) && !/Bridge/i.test(b);
const isSlope = b => /slope/i.test(b) && !/river/i.test(b);

export async function loadBase(url = "base.json") {
  try { const r = await fetch(url); if (r.ok) return await r.json(); } catch {}
  return {};
}

// Lista de biomas existentes (id -> { nome, ... }), pra área de testes
// montar o seletor sem duplicar a tabela.
export const BIOMES = MG.BIOMES;
export const PALETTES = MG.PALETTES;
export const PALETTE_TILES = MG.PALETTE_TILES;

// ===== Descoberta automática de tiles (Ygor 2026-12-27) =====
// Sprite novo em sprites/tiles/ entra sozinho: sonda quais candidatos
// existem de verdade (carrega <base>_S.png) e só esses vão pra
// availableTiles; quem não existe cai no fallback da paleta, nunca
// vira buraco no mapa. Resultado cacheado por caminho, então sondar
// de novo (editor + jogo) não recarrega imagem. Determinístico dado
// o mesmo repo: todo jogador gera o mesmo mapa.
const probeCache = new Map(); // caminho -> Promise<boolean>
let discoveredTiles = null;   // última lista descoberta (paleta do jogo)

function probeSprite(path) {
  if (!probeCache.has(path)) {
    probeCache.set(path, new Promise(resolve => {
      if (typeof Image === "undefined") return resolve(false);
      const img = new Image();
      const timer = setTimeout(() => resolve(false), 8000);
      img.onload = () => { clearTimeout(timer); resolve(true); };
      img.onerror = () => { clearTimeout(timer); resolve(false); };
      img.src = path;
    }));
  }
  return probeCache.get(path);
}

// candidates: nomes de tile; pathFor(base) -> caminho do sprite a sondar
// (editor passa o spritePath dele, que conhece objects/ e ângulo único).
export async function discoverTiles(candidates = PALETTE_TILES, pathFor = base => `sprites/tiles/${base}_S.png`) {
  const uniq = [...new Set(candidates)];
  const found = await Promise.all(uniq.map(async base => (await probeSprite(pathFor(base))) ? base : null));
  const list = found.filter(Boolean);
  if (candidates === PALETTE_TILES) discoveredTiles = list;
  return list;
}

// Camadas da caverna pra quem está dentro (exemplo do Ygor
// 2026-12-26, vale a regra mais recente): Z0 chão, mecha na Z1
// exibida normal (parede baixa junto), Z2 e Z3 acima totalmente
// invisíveis — a camada inteira, não só o teto. floor = Z0, então
// tile z <= floor+1 aparece e z >= floor+2 some.
export const caveLayerAlpha = (z, floor) => z <= floor + 1 ? 1 : 0;

export function generateMap(base, players, seed, biome) {
  // Sem lista explícita, usa a descoberta automática; se ela ainda não
  // rodou, lista vazia = só fallback da paleta (nunca tile sem sprite).
  const t = base?.tiles;
  const avail = Array.isArray(t) ? t : t ? Object.keys(t) : (discoveredTiles ?? []);
  const m = MG.generate({ players, seed, biome, availableTiles: avail });
  const W = m.gridW, H = m.gridH, Ls = m.layers, NL = Ls.length;
  const ground = new Float32Array(W * H), solid = new Uint8Array(W * H), difficult = new Uint8Array(W * H), upper = [];
  const waterKind = new Uint8Array(W * H); // 0 seco, 1 lago, 2 rio
  const waterDir = new Array(W * H).fill(null);
  const waterFlow = new Int8Array(W * H).fill(-1); // correnteza: 0:+x 1:+y 2:-x 3:-y (nascente -> foz)
  const bridgeWater = new Uint8Array(W * H); // ponte sobre rio: água embaixo, chão andável
  const rampW = m.rampW || new Uint8Array(W * H);
  // Caverna (Ygor 2026-12-26): uma célula pode ter MAIS DE UMA superfície
  // andável — chão da caverna em f e teto/patamar em h (e caverna
  // superior em f+3). O gz único antigo só enxergava a primeira, então
  // quem andava no teto era desenhado/medido no chão da caverna e a
  // entrada brigava com a altura do platô ("pula pro topo"). Agora cada
  // entidade carrega o nível dela (tLevel) e o mapa responde a superfície
  // perto daquele nível.
  const caveFloor = m.cave || new Int8Array(W * H).fill(-1);
  const caveFloor2 = m.cave2 || new Int8Array(W * H).fill(-1);
  const caveClear = m.caveH || new Int8Array(W * H).fill(2);
  const caveClear2 = m.cave2H || new Int8Array(W * H).fill(2);
  const surfaces = new Array(W * H); // alturas andáveis por célula, crescentes

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ci = y * W + x;
    for (let z = 1; z < NL; z++) {
      const c = Ls[z][y][x];
      if (c) upper.push({ x, y, z, c, d: x + y + 1 + z * 0.01,
        // Tile de teto de caverna: some pra quem está dentro dela.
        // caveRoofs = pisos das cavernas que este tile cobre (o chão da
        // caverna de cima é o teto da de baixo).
        caveRoofs: [[caveFloor[ci], caveClear[ci]], [caveFloor2[ci], caveClear2[ci]]].filter(([f, ch]) => f >= 0 && z >= f + ch + 1).map(([f]) => f) });
    }
    const surf = [];
    for (let z = 0; z < NL; z++) {
      const c = Ls[z][y][x];
      if (c && !(z + 1 < NL && Ls[z + 1][y][x])) surf.push(isSlope(c.base) ? z - 0.5 : z);
    }
    surfaces[ci] = surf;
    let top = null, g = 0;
    for (let z = 0; z < NL; z++) { // chão = 1º tile com vazio acima (cavernas/rampas)
      const c = Ls[z][y][x];
      if (c && !(z + 1 < NL && Ls[z + 1][y][x])) { top = c; g = isSlope(c.base) ? z - 0.5 : z; break; }
    }
    ground[y * W + x] = g;
    if (!top) solid[y * W + x] = 1;
    else if (isWater(top.base)) {
      difficult[y * W + x] = 1;
      waterKind[y * W + x] = /river/i.test(top.base) ? 2 : 1;
      waterDir[y * W + x] = top.dir || null;
      if (m.rivFlow) waterFlow[y * W + x] = m.rivFlow[y * W + x];
    } else if (/Bridge/i.test(top.base)) {
      // Ponte: andável (sem difficult), mas a água embaixo é a do rio que
      // ela cruza — cor/brilho/fluxo do bioma no render (Ygor 2026-12-25).
      bridgeWater[y * W + x] = 1;
      waterDir[y * W + x] = top.dir || null;
      if (m.rivFlow) waterFlow[y * W + x] = m.rivFlow[y * W + x];
    }
  }

  upper.sort((a, b) => a.d - b.d); // ordenado uma vez só

  const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const isSolid = (x, y) => !inB(x, y) || solid[y * W + x] === 1;
  const isDifficult = (x, y) => inB(x, y) && difficult[y * W + x] === 1;
  const surfacesAt = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    return inB(ix, iy) ? surfaces[iy * W + ix] : [];
  };
  // Superfície andável perto de fromH (degrau de até tol); null se a
  // célula é parede/penhasco naquele nível — é a colisão por camada:
  // dentro da caverna a parede bloqueia, no teto o teto é o chão.
  const surfaceNear = (x, y, fromH, tol = 0.6) => {
    let best = null, bd = Infinity;
    for (const h of surfacesAt(x, y)) {
      const d = Math.abs(h - fromH);
      if (d <= tol && d < bd) { bd = d; best = h; }
    }
    return best;
  };
  // gz(x, y, fromH?): sem fromH mantém o chão mais baixo (compatível);
  // com fromH, a superfície do nível de quem pergunta.
  const gz = (x, y, fromH = null) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    if (!inB(ix, iy)) return 0;
    if (fromH != null) {
      const near = surfaceNear(x, y, fromH, 1.1);
      if (near != null) return near;
    }
    return ground[iy * W + ix];
  };
  // Caverna da célula no nível de quem pergunta: { floor, roof } ou null.
  const caveAt = (x, y, fromH = null) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    if (!inB(ix, iy)) return null;
    const ci = iy * W + ix, f = caveFloor[ci], f2 = caveFloor2[ci];
    if (f < 0) return null;
    const surf = surfaces[ci];
    const roof = surf.length ? surf[surf.length - 1] : f + caveClear[ci] + 1;
    // clearance = altura livre em blocos; hasRoof false = corredor
    // aberto (sem teto, qualquer tamanho passa pela boca).
    if (f2 >= 0 && fromH != null && fromH > f + 1.5)
      return { floor: f2, roof, upper: true, clearance: caveClear2[ci],
        hasRoof: surf.some(h => h >= f2 + caveClear2[ci] + 1) };
    return { floor: f, roof: f2 >= 0 ? f2 : roof, upper: false,
      clearance: caveClear[ci],
      hasRoof: surf.some(h => h >= f + caveClear[ci] + 1) };
  };
  // Tiro na altura z0 bate no terreno? Dentro da caverna o vão entre
  // chão e teto é livre; parede (superfície única acima do tiro) e o
  // teto visto de fora bloqueiam. Colina aberta: igual ao regra antiga
  // (superfície acima do tiro bloqueia).
  const shotBlocked = (x, y, z0) => {
    const surf = surfacesAt(x, y);
    if (!surf.length) return true;
    let below = null;
    for (const h of surf) if (h <= z0 + 0.1) below = h;
    if (below == null) return true; // tiro dentro da terra/parede
    const above = surf.find(h => h > below);
    return above != null && z0 >= above - 0.1;
  };
  const inCave = (x, y, level) => {
    const cave = caveAt(x, y, level);
    if (!cave || level == null || !cave.hasRoof) return false;
    // Dentro = nível no vão entre chão e teto (não só colado no chão):
    // teto fino / nível medido um bloco acima não pode fazer o teto
    // continuar visível pra quem já entrou (Ygor 2026-12-26).
    return level >= cave.floor - 0.6
      && level < cave.floor + cave.clearance + 0.6;
  };
  const rampWidth = (x, y) => { const ix = x | 0, iy = y | 0; return inB(ix, iy) ? rampW[iy * W + ix] : 0; };

  // Bases: área plana 11x11 sem água, o mais longe possível umas das outras
  let s = (m.seed >>> 0) || 1;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const R = 5, cand = [];
  for (let cy = R + 1; cy < H - R - 1; cy += 2) for (let cx = R + 1; cx < W - R - 1; cx += 2) {
    const h0 = ground[cy * W + cx]; let ok = Number.isInteger(h0);
    for (let y = cy - R; y <= cy + R && ok; y++) for (let x = cx - R; x <= cx + R; x++)
      if (solid[y * W + x] || difficult[y * W + x] || caveFloor[y * W + x] >= 0 || ground[y * W + x] !== h0) { ok = false; break; }
    if (ok) cand.push([cx, cy]);
  }
  if (!cand.length) cand.push([W >> 1, H >> 1]);
  const nb = Math.max(1, Math.ceil(players / 4));
  // Barcaça longe da borda: prefere a região central (25%–75% de W/H);
  // se não houver candidato suficiente, relaxa a margem progressivamente.
  let pool = cand;
  for (const margin of [0.25, 0.15, 0.05, 0]) {
    pool = cand.filter(([cx, cy]) =>
      cx >= W * margin && cx <= W * (1 - margin) && cy >= H * margin && cy <= H * (1 - margin));
    if (pool.length >= nb) break;
  }
  if (!pool.length) pool = cand;
  const picked = [pool[Math.floor(rnd() * pool.length)]];
  while (picked.length < nb) {
    let best = pool[0], bd = -1;
    for (const c of pool) {
      const d = Math.min(...picked.map(p => Math.hypot(p[0] - c[0], p[1] - c[1])));
      if (d > bd) { bd = d; best = c; }
    }
    picked.push(best);
  }
  // Chão reto onde a barcaça fica: aplaina a área 11x11 da base (embaixo e
  // ao redor do casco 6x8) na altura do centro, sem água/rampa/sólido.
  const baseHeights = picked.map(([cx, cy]) =>
    Math.max(0, Math.min(NL - 1, Math.round(ground[cy * W + cx] || 0))));
  const bases = picked.map(([cx, cy], bi) => {
    const h = baseHeights[bi];
    const topTile = Ls[h]?.[cy]?.[cx] || { base: "grass_block", dir: "S" };
    for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) {
      if (!inB(x, y)) continue;
      for (let z = 0; z < NL; z++)
        Ls[z][y][x] = z < h ? (Ls[z][cy][cx] || topTile) : z === h ? topTile : null;
      ground[y * W + x] = h;
      solid[y * W + x] = 0; difficult[y * W + x] = 0; rampW[y * W + x] = 0; waterKind[y * W + x] = 0; waterFlow[y * W + x] = -1; bridgeWater[y * W + x] = 0; caveFloor[y * W + x] = -1; caveFloor2[y * W + x] = -1; surfaces[y * W + x] = [h];
    }
    const bx = cx + 0.5, by = cy + 0.5;
    return { barge: { x: bx, y: by }, spawns: [[4.5, 0], [-4.5, 0], [0, 5.5], [0, -5.5]].map(([dx, dy]) => ({ x: bx + dx, y: by + dy })) };
  });
  // Tiles altos removidos pelo aplainamento saem da lista de desenho.
  const upperFlat = upper.filter(t => !picked.some(([cx, cy], bi) =>
    Math.abs(t.x - cx) <= R && Math.abs(t.y - cy) <= R && t.z > baseHeights[bi]));

  // Decoração (árvores/pedras): lista separada, NÃO é tile, mas COLIDE e
  // serve de cobertura (v0.192). Pedras 0,5–4 blocos (maioria 0,5–1,
  // 3–4 raras), árvores 1–2. Tamanho = footprint + altura de cobertura.
  // Espaçadas, footprint inteiro em chão plano/seco, fora da base 11x11.
  // Sorteada pela mesma seed: host e cliente veem igual; tipo por bioma.
  const DECOR_BY_BIOME = {
    tundra: ["tree_pine", "tree_pineLarge", "rocks"],
    pedregal: ["rocks", "rocks", "tree_pine"],
    mesas: ["rocks", "rocks", "tree"],
    dunas: ["rocks", "tree"],
    canions_rios: ["rocks", "tree"],
    labirinto: ["rocks", "rocks"],
    montanhas_cavernas: ["rocks", "tree_pine", "tree_pineLarge"],
    pantano: ["tree", "trees", "rocks"],
    arquipelago: ["tree", "trees", "rocks"],
    planicie_lagos: ["tree", "trees", "rocks"],
    colinas_rios: ["tree", "trees", "tree_pine"],
    planalto: ["tree", "rocks", "tree_pine"],
    terracos: ["tree", "trees", "rocks"],
  };
  const decorKinds = DECOR_BY_BIOME[m.biome] || ["tree", "rocks"];
  const decor = [];
  const decorTarget = Math.round(W * H / 90);
  const decorGrid = new Map(); // índice espacial p/ colisão/cobertura
  const gridKey = (x, y) => `${Math.floor(x / 4)},${Math.floor(y / 4)}`;
  for (let t = 0; t < decorTarget * 60 && decor.length < decorTarget; t++) {
    const x = 1 + Math.floor(rnd() * (W - 2)), y = 1 + Math.floor(rnd() * (H - 2));
    const c = y * W + x;
    if (solid[c] || difficult[c] || rampW[c] || caveFloor[c] >= 0 || !Number.isInteger(ground[c])) continue;
    if (picked.some(([cx, cy]) => Math.abs(x - cx) <= R + 1 && Math.abs(y - cy) <= R + 1)) continue;
    const kind = decorKinds[Math.floor(rnd() * decorKinds.length)];
    const isRock = kind === "rocks";
    let size;
    if (isRock) { const r = rnd(); size = r < 0.72 ? 0.5 + rnd() * 0.5 : r < 0.92 ? 1 + rnd() : r < 0.98 ? 2 + rnd() : 3 + rnd(); }
    else size = 1 + rnd(); // árvores 1–2
    size = Math.round(size * 2) / 2;
    const cx = x + 0.5, cy = y + 0.5, half = size / 2;
    // Footprint inteiro plano/seco/sem rampa/sólido e longe da base.
    let ok = true;
    for (let gy = Math.floor(cy - half); gy <= Math.floor(cy + half) && ok; gy++)
      for (let gx = Math.floor(cx - half); gx <= Math.floor(cx + half); gx++) {
        if (!inB(gx, gy)) { ok = false; break; }
        const cc = gy * W + gx;
        if (solid[cc] || difficult[cc] || rampW[cc] || ground[cc] !== ground[c]) { ok = false; break; }
        if (picked.some(([bx, by]) => Math.abs(gx - bx) <= R + 1 && Math.abs(gy - by) <= R + 1)) { ok = false; break; }
      }
    if (!ok) continue;
    // Espaçamento: nada colado (folga de 1 bloco entre footprints).
    let crowded = false;
    for (let gy = Math.floor((cy - half - 3.5) / 4); gy <= Math.floor((cy + half + 3.5) / 4) && !crowded; gy++)
      for (let gx = Math.floor((cx - half - 3.5) / 4); gx <= Math.floor((cx + half + 3.5) / 4); gx++)
        for (const d of decorGrid.get(`${gx},${gy}`) || [])
          if (Math.abs(d.x - cx) < (d.size + size) / 2 + 1 && Math.abs(d.y - cy) < (d.size + size) / 2 + 1) crowded = true;
    if (crowded) continue;
    const deco = { x: cx, y: cy, z: ground[c], kind, size,
      dir: "NESW"[Math.floor(rnd() * 4)] };
    // Destrutível (Ygor 2026-12-25): id = índice (mesma seed nos dois
    // lados), HP pela área — pedra 1000/quadro, árvore 500/quadro.
    deco.id = decor.length;
    deco.maxHp = decorMaxHp(deco);
    deco.hp = deco.maxHp;
    decor.push(deco);
    const key = gridKey(cx, cy);
    if (!decorGrid.has(key)) decorGrid.set(key, []);
    decorGrid.get(key).push(deco);
  }
  const decorNear = (x, y, radius = 2) => {
    const out = [];
    for (let gy = Math.floor((y - radius) / 4); gy <= Math.floor((y + radius) / 4); gy++)
      for (let gx = Math.floor((x - radius) / 4); gx <= Math.floor((x + radius) / 4); gx++)
        for (const d of decorGrid.get(`${gx},${gy}`) || []) out.push(d);
    return out;
  };

  return {
    w: W, h: H, layers: Ls, upper: upperFlat, decor, decorNear, waterKind, waterDir, waterFlow, bridgeWater, waterStyle: m.agua || null, solid, difficult, ground, isSolid, isDifficult, gz, surfacesAt, surfaceNear, caveAt, inCave, shotBlocked, caveFloor, caveFloor2, rampWidth, bases,
    biome: m.biome, biomeName: m.biomeName, seed: m.seed
  };
}

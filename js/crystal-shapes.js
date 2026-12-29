// Formas das potências (Ygor 2026-12-26): jogador não vê letra
// a/b/c/d/e, vê forma. Mapeamento fixo:
// Direções (Ygor 2026-12-28, jogando a v0.225): três pontas
// apontando pra cada lado + a de quatro pontas:
//   a = estrela de três pontas pra cima ▲
//   b = estrela de três pontas pra direita ▶
//   c = estrela de três pontas pra baixo ▼
//   d = estrela de quatro pontas, faísca ✦
//   e = estrela de três pontas pra esquerda ◀
//       O contorno do cristal
//       inteiro continua o hexágono comprido de sempre.
// O círculo ● fica pra pérola / furo de perfuração "o".
// Letras continuam internas no código e no save.
import { CRYSTAL_COLORS, normalizeCrystal, potencyGlyph, slotDivergentColor } from "./crystals.js";
export { potencyGlyph };

export const POTENCY_SHAPES = {
  a: { name: "estrela de três pontas pra cima", glyph: "▲" },
  b: { name: "estrela de três pontas pra direita", glyph: "▶" },
  c: { name: "estrela de três pontas pra baixo", glyph: "▼" },
  d: { name: "estrela de quatro pontas", glyph: "✦" },
  e: { name: "estrela de três pontas pra esquerda", glyph: "◀" }
};
export const potencyShapeName = letter => POTENCY_SHAPES[letter]?.name || "forma";

// Fios do rutilado por família da cor (Ygor 2026-12-27): dourado em
// tudo sumia no cristal amarelo. Primária rutilada = fios de cobre
// (tom avermelhado escuro, lê no vermelho/azul e principalmente no
// amarelo); secundária = fios prateados (prata clara, lê no
// verde/roxo/laranja); variante rutilada fica dourada (áspera/
// perfeita não tem fio, igual às outras cores). Vale pras agulhas E pra borda do rutilado, no
// cristal inteiro, na pérola e na gema. Áspero/perfeito não mudam.
export const RUTILADO_WIRE = {
  primaria: { name: "cobre", hex: "#8c4a2f" },
  secundaria: { name: "prata", hex: "#aeb6c2" },
  variante: { name: "dourado", hex: "#fbbf24" }
};
export const rutiladoWire = color =>
  RUTILADO_WIRE[CRYSTAL_COLORS[color]?.group] || RUTILADO_WIRE.variante;

// Ícone-constelação (Ygor 2026-12-26): a forma é desenhada como
// constelação — estrelinhas nos vértices ligadas por linhas finas,
// com preenchimento bem clarinho só pra forma se reconhecer.
const star = (x, y, r, fill) =>
  `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${fill}"/>`
  + `<path d="M${x.toFixed(1)},${(y - r * 2.6).toFixed(1)} L${x.toFixed(1)},${(y + r * 2.6).toFixed(1)} `
  + `M${(x - r * 2.6).toFixed(1)},${y.toFixed(1)} L${(x + r * 2.6).toFixed(1)},${y.toFixed(1)}" `
  + `stroke="${fill}" stroke-width="1" opacity=".75"/>`;
const constellation = (pts, fill, close = true) => {
  const line = [...pts, ...(close ? [pts[0]] : [])]
    .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (close ? `<polygon points="${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}" `
      + `fill="${fill}" opacity=".16" stroke="none"/>` : "")
    + `<polyline points="${line}" fill="none" stroke="${fill}" stroke-width="1.7" `
    + `stroke-linejoin="round" stroke-linecap="round" opacity=".95"/>`
    + pts.map(([x, y]) => star(x, y, 2.1, fill)).join("");
};
const polyPts = (cx, cy, r, sides, rot = -Math.PI / 2) =>
  Array.from({ length: sides }, (_, i) => {
    const a = rot + i * 2 * Math.PI / sides;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });

// Estrela de faísca (Ygor 2026-12-27): pontas finas com os lados
// curvos pra dentro, constelação com estrelinha em cada ponta.
const sparkle = (cx, cy, r, tips, fill, rot = -Math.PI / 2) => {
  const tipPts = polyPts(cx, cy, r, tips, rot);
  const waist = polyPts(cx, cy, r * 0.2, tips, rot + Math.PI / tips);
  const path = tipPts.map(([x, y], i) => {
    const [wx, wy] = waist[i];
    const [nx, ny] = tipPts[(i + 1) % tips];
    return `${i ? "" : `M${x.toFixed(1)},${y.toFixed(1)} `}`
      + `Q${wx.toFixed(1)},${wy.toFixed(1)} ${nx.toFixed(1)},${ny.toFixed(1)}`;
  }).join(" ") + " Z";
  return `<path data-sparkle="${tips}" d="${path}" fill="${fill}" fill-opacity=".16" stroke="${fill}" `
    + `stroke-width="1.7" stroke-linejoin="round"/>`
    + tipPts.map(([x, y]) => star(x, y, 2.1, fill)).join("");
};

// Desenha a forma da potência centrada em (cx,cy), raio r, como
// constelação de pontos e linhas.
export function potencyShapeSvg(letter, cx, cy, r, fill) {
  switch (letter) {
    // Três pontas apontando pra cada direção (Ygor 2026-12-28):
    // a cima, b direita, c baixo, e esquerda; d quatro pontas.
    case "a": return sparkle(cx, cy, r * 1.08, 3, fill);
    case "b": return sparkle(cx, cy, r * 1.08, 3, fill, 0);
    case "c": return sparkle(cx, cy, r * 1.08, 3, fill, Math.PI / 2);
    case "d": return sparkle(cx, cy, r * 1.08, 4, fill);
    case "e": return sparkle(cx, cy, r * 1.08, 3, fill, Math.PI);
    default: return constellation(polyPts(cx, cy, r * 0.8, 8, 0), fill);
  }
}


// Ícone solto da forma, pras listas (lapidação): mesmo desenho da
// constelação, na cor dada. Selecionado, quem chama põe
// drop-shadow no SVG e o brilho segue o formato da forma.
export function potencyIconSvg(letter, fill = "#fff", size = 38, fromFill = null) {
  // Divergente: a forma vem em degradê da cor do cristal pra cor
  // do pai (Ygor 2026-12-28), sem quadrinho ao redor.
  const uid = `pd${Math.random().toString(36).slice(2, 8)}`;
  const paint = fromFill ? `url(#${uid})` : fill;
  return `<svg viewBox="0 0 40 40" width="${size}" height="${size}" role="img" `
    + `aria-label="${potencyShapeName(letter)}${fromFill ? " divergente" : ""}" style="display:block">`
    + (fromFill ? `<defs><linearGradient id="${uid}" x1="0" y1="0" x2="1" y2="1">`
      + `<stop offset="0" stop-color="${fromFill}"/>`
      + `<stop offset="1" stop-color="${fill}"/></linearGradient></defs>` : "")
    + potencyShapeSvg(letter, 20, 20, 14, paint) + `</svg>`;
}

// Ágata (Ygor 2026-12-26): círculos concêntricos ENTRE SI, com centro
// próprio deslocado — NÃO concêntricos com o contorno do cristal.
// As bandas circulares são recortadas pela borda da peça (clip), igual
// ágata de verdade cortada. Tons de caramelo/marrom/creme.
const AGATE_BANDS = [
  "#92400e", "#fde68a", "#b45309", "#78350f", "#f59e0b",
  "#fef3c7", "#9a3412", "#d97706", "#451a03", "#fbbf24",
  "#92400e", "#fef3c7", "#b45309", "#78350f"
];
// Bandas do cristal: círculos de mesmo centro (deslocado do centro do
// cristal, pra cima e pra esquerda), raios encolhendo.
function agateCrystalBands(H, tipH) {
  const cx = 68, cy = H * 0.36; // centro à direita do cristal (Ygor)
  const radii = [1.05, 0.93, 0.82, 0.72, 0.63, 0.54, 0.46, 0.38, 0.31, 0.24, 0.18, 0.12, 0.07];
  return `<g data-agate-bands="concentric-circles">` + radii.map((s, i) =>
    `<circle cx="${cx}" cy="${cy.toFixed(1)}" r="${(H * s).toFixed(1)}" fill="${AGATE_BANDS[i % AGATE_BANDS.length]}" opacity=".94"/>`
  ).join("") + `</g>`;
}
// Bandas da gema/pérola de ágata: mesmos círculos concêntricos com
// centro próprio deslocado, recortados pela forma da peça.
function agateItemBands(kind, cx, cy, r) {
  const ccx = cx - r * 1.05, ccy = cy - r * 0.25; // centro à esquerda, meio pra fora da peça (Ygor)
  const radii = [2.9, 2.55, 2.22, 1.92, 1.64, 1.38, 1.14, 0.92, 0.72, 0.54, 0.38, 0.24, 0.12];
  return `<g data-agate-bands="concentric-circles">` + radii.map((s, i) =>
    `<circle cx="${ccx.toFixed(1)}" cy="${ccy.toFixed(1)}" r="${(r * s).toFixed(1)}" fill="${AGATE_BANDS[(i + 2) % AGATE_BANDS.length]}" opacity=".94"/>`
  ).join("") + `</g>`;
}

// Gema e pérola por qualidade (Ygor 2026-12-26): gema no corte
// RADIANTE (quadrado de cantos cortados, referência que ele mandou),
// pérola redondinha mesmo, na cor do item, forma-constelação dentro.
// Áspera: só pontinhos (pérola continua redonda). Perfeita: limpa,
// com brilho. Rutilada: fios por dentro e borda na cor do metal da
// família (cobre primária, prata secundária, dourado variante).
// Contorno radiante: octógono de lados retos, cantos cortados a
// ~38% do raio; mesa interna menor ligada aos cantos = facetas.
const radiantPts = (cx, cy, r, jitter = 0) => {
  const k = r * 0.62; // onde o corte do canto começa
  const raw = [
    [cx - k, cy - r], [cx + k, cy - r], [cx + r, cy - k], [cx + r, cy + k],
    [cx + k, cy + r], [cx - k, cy + r], [cx - r, cy + k], [cx - r, cy - k]
  ];
  return raw.map(([x, y], i) => jitter
    ? [x + ((i * 7) % 3 - 1) * jitter, y + ((i * 5) % 3 - 1) * jitter]
    : [x, y]);
};
const ptsAttr = pts => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
export function socketedItemGroup(item, cx, cy, r) {
  const hex = CRYSTAL_COLORS[item.color]?.hex || "#fff";
  const q = item.quality || "perfeito";
  const uid = `si${Math.random().toString(36).slice(2, 8)}`;
  const radiant = radiantPts(cx, cy, r, q === "aspero" ? r * 0.045 : 0);
  const shape = item.kind === "perola"
    ? `<circle data-pearl="round" cx="${cx}" cy="${cy}" r="${r}" fill="${hex}"/>`
    : `<polygon data-gem-cut="radiante" points="${ptsAttr(radiant)}" fill="${hex}"/>`;
  const clipShape = item.kind === "perola"
    ? `<circle cx="${cx}" cy="${cy}" r="${r}"/>`
    : `<polygon points="${ptsAttr(radiant)}"/>`;
  // Facetas do radiante: mesa octogonal menor + linhas dos cantos
  // até ela, clarinhas por cima da cor (não na pérola).
  const facets = item.kind === "perola" ? "" : (() => {
    const table = radiantPts(cx, cy, r * 0.58);
    const lines = radiant.map(([x, y], i) =>
      `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${table[i][0].toFixed(1)}" y2="${table[i][1].toFixed(1)}" stroke="rgba(255,255,255,.5)" stroke-width="${Math.max(.8, r * .035)}"/>`).join("");
    return `<g data-radiant-facets="1">${lines}`
      + `<polygon points="${ptsAttr(table)}" fill="rgba(255,255,255,.16)" stroke="rgba(255,255,255,.55)" stroke-width="${Math.max(.8, r * .035)}" stroke-linejoin="round"/></g>`;
  })();
  // Áspero (Ygor 2026-12-26): só pontinhos, sem tracinhos (vazavam).
  // Na gema, imperfeições DESORGANIZADAS: aglomerados, vazios e
  // tamanhos/opacidades irregulares, sem grade nem espaçamento padrão.
  const roughGemSpecks = [
    [-.71,-.58,.075,.42,0],[-.63,-.49,.032,.28,1],[-.55,-.66,.045,.35,0],
    [-.38,-.31,.026,.22,0],[-.18,-.72,.058,.38,1],[-.07,-.55,.024,.3,0],
    [.16,-.64,.082,.46,0],[.28,-.51,.031,.25,1],[.57,-.38,.04,.33,0],
    [.72,-.18,.066,.4,1],[.49,-.08,.023,.2,0],[.63,.13,.036,.3,0],
    [.38,.31,.09,.44,0],[.51,.43,.028,.26,1],[.22,.58,.047,.34,0],
    [.03,.39,.025,.24,1],[-.14,.66,.07,.41,0],[-.29,.52,.033,.29,1],
    [-.58,.38,.052,.37,0],[-.72,.16,.027,.23,1],[-.44,.03,.078,.45,0],
    [-.31,-.12,.029,.27,1],[.05,-.18,.04,.31,0],[.18,.04,.024,.21,1],
    [-.02,.78,.035,.3,0],[.78,.48,.045,.36,1],[-.79,-.25,.038,.32,0]
  ];
  const rough = q !== "aspero" ? ""
    : item.kind === "gema"
      ? `<g data-rough-gem="disorganized-specks">` + roughGemSpecks.map(([dx,dy,s,o,light]) =>
          `<circle cx="${(cx+dx*r).toFixed(1)}" cy="${(cy+dy*r).toFixed(1)}" r="${(s*r).toFixed(1)}" fill="${light ? `rgba(255,255,255,${o})` : `rgba(0,0,0,${o})`}"/>`
        ).join("") + `</g>`
      : Array.from({length:34},(_,i)=>{
          const x=cx-r*.82+((i*29)%(r*1.6)), y=cy-r*.82+((i*41)%(r*1.6));
          return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r*.03+(i%4)*r*.018).toFixed(1)}" fill="${i%4?"rgba(0,0,0,.3)":"rgba(255,255,255,.35)"}"/>`;
        }).join("");
  // Rutilado: agulhas na diagonal, espalhadas pela peça inteira e
  // em sentidos variados (não concentradas numa direção só), no
  // metal da família da cor (cobre/prata/dourado).
  const wire = rutiladoWire(item.color);
  const golden = q === "rutilado" ? `<g data-rutilado-wire="${wire.name}">`
    + Array.from({length:16},(_,i)=>{
      const x=cx-r*.88+((i*37)%(r*1.7)), y=cy-r*.9+((i*53)%(r*1.55));
      const dx=(i%3-1)*r*.22+(i%2?r*.14:-r*.1), dy=r*(.34+(i%4)*.13);
      return `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x+dx).toFixed(1)}" y2="${(y+dy).toFixed(1)}" stroke="${wire.hex}" stroke-width="${i%3?Math.max(.8,r*.035):Math.max(1.2,r*.06)}" opacity=".9" stroke-linecap="round"/>`;
    }).join("") + `</g>` : "";
  const shine = q === "perfeito"
    ? `<ellipse cx="${(cx-r*.38).toFixed(1)}" cy="${(cy-r*.45).toFixed(1)}" rx="${(r*.34).toFixed(1)}" ry="${(r*.18).toFixed(1)}" fill="rgba(255,255,255,.55)" transform="rotate(-28 ${cx} ${cy})"/>` : "";
  const border = q === "rutilado" ? wire.hex : "rgba(0,0,0,.45)";
  return `<defs><clipPath id="${uid}">${clipShape}</clipPath></defs>`
    + shape.replace('fill=', `stroke="${border}" stroke-width="${Math.max(1.4,r*.09)}" stroke-linejoin="round" fill=`)
    + `<g clip-path="url(#${uid})">${item.color === "agata" ? agateItemBands(item.kind, cx, cy, r) : ""}${facets}${rough}${golden}${shine}</g>`
    + potencyShapeSvg(item.letter || "a", cx, cy, r*.56, "rgba(255,255,255,.95)");
}
export function socketedItemSvg(item, { size = 72 } = {}) {
  const label = `${item.kind === "gema" ? "Gema" : "Pérola"} ${item.quality || ""}`;
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="${label}" style="display:block">`
    + socketedItemGroup(item, 50, 50, 42) + `</svg>`;
}

// Cristal inteiro: grande hexágono comprido (vertical), dividido em
// 3/4/5 compartimentos conforme a qualidade, cada um com a forma da
// potência dentro. Lapidação aparece no desenho:
// - furo "o" vazio: círculo vazado tracejado (aceita pérola);
// - furo "-" vazio: compartimento escuro com risco (purificado);
// - pérola engastada: círculo cheio na cor original dela + forma dentro
//   (Ygor gostou); gema engastada: corte radiante na cor dela idem;
// - qualidade no desenho: áspero com borda irregular e textura rugosa,
//   perfeito limpo/normal, rutilado com fios do metal da família
//   por dentro (cobre primária, prata secundária, dourado variante);
// - polido: brilho diagonal + faíscas SÓ dentro da borda (clip);
//   força maior = halo mais forte.
// Potências flutuam de leve enquanto o cristal não está aplicado nem
// selecionado (Ygor 2026-12-26); selecionado/aplicado, param. Quem
// chama passa floating:false (ou selected/applied) nesses casos, e um
// selectedSlot >= 0 já conta como selecionado.
export function crystalSvg(rawCrystal,
  { width = 150, selectedSlot = -1, selectedSlots = null, floating = true, selected = false, applied = false } = {}) {
  const selectedSet = new Set(selectedSlots || (selectedSlot >= 0 ? [selectedSlot] : []));
  const floats = floating && !selected && !applied && !selectedSet.size;
  const c = normalizeCrystal(rawCrystal);
  const color = CRYSTAL_COLORS[c.color];
  const n = c.slots.length;
  const W = 100, compH = 44, tipH = 30;
  const H = tipH * 2 + compH * n;
  const polished = !!(c.polished || c.mods?.polimento);
  const glow = Math.max(0, Math.min(1, (c.powerMult - 1) / 0.5));
  const uid = `cg${Math.random().toString(36).slice(2, 8)}`;
  // Áspero: contorno quebrado/irregular. Perfeito e rutilado: limpo.
  const outline = c.quality === "aspero"
    ? `50,3 67,14 81,19 92,${tipH} 89,${tipH + 26} 93,${tipH + 52} 90,${H / 2} `
      + `93,${H - tipH - 40} 89,${H - tipH - 14} 92,${H - tipH} 77,${H - 17} 63,${H - 10} `
      + `50,${H - 3} 38,${H - 12} 23,${H - 16} 8,${H - tipH} 12,${H - tipH - 30} `
      + `8,${H / 2 + 18} 12,${H / 2 - 22} 9,${tipH + 34} 13,${tipH + 10} 8,${tipH} 25,17 38,11`
    : `50,2 92,${tipH} 92,${H - tipH} 50,${H - 2} 8,${H - tipH} 8,${tipH}`;
  // Polido (Ygor 2026-12-26): ponta de cima e de baixo mantidas, as
  // outras quatro pontas do hexágono mais arredondadas.
  const outlineShape = polished
    ? `<path data-polished-outline="rounded-sides" d="M50,2 L77,19 Q92,${tipH} 92,${tipH + 17} `
      + `L92,${H - tipH - 17} Q92,${H - tipH} 77,${H - 19} L50,${H - 2} L23,${H - 19} `
      + `Q8,${H - tipH} 8,${H - tipH - 17} L8,${tipH + 17} Q8,${tipH} 23,19 Z"/>`
    : `<polygon points="${outline}"/>`;
  let inner = "";
  c.slots.forEach((slot, i) => {
    const y0 = tipH + i * compH, cy = y0 + compH / 2;
    if (i > 0) inner += `<line x1="14" y1="${y0}" x2="86" y2="${y0}" stroke="rgba(255,255,255,.35)" stroke-width="1.4"/>`;
    // Ágata: véu escuro atrás de cada espaço pras formas lerem sobre
    // as bandas claras de creme.
    if (c.color === "agata")
      inner += `<ellipse cx="50" cy="${cy}" rx="25" ry="19" fill="rgba(30,15,5,.42)"/>`;
    // Compartimento divergente: faixa em degradê da cor do cristal
    // pra cor do pai, recortada pela borda como o resto (clip).
    const divergentColor = slot.letter ? slotDivergentColor(slot) : null;
    if (divergentColor)
      inner += `<defs><linearGradient id="${uid}d${i}" x1="0" y1="0" x2="1" y2="1">`
        + `<stop offset="0" stop-color="${color.hex}"/>`
        + `<stop offset="1" stop-color="${CRYSTAL_COLORS[divergentColor].hex}"/>`
        + `</linearGradient></defs>`
        + `<rect data-divergent-slot="${divergentColor}" x="8" y="${y0}" width="84" `
        + `height="${compH}" fill="url(#${uid}d${i})" opacity=".88"/>`;
    // Selecionado (Ygor 2026-12-27): sem quadrinho ao redor — só a
    // própria forma/peça brilhando no formato dela, em dourado.
    const isSelected = selectedSet.has(i);
    if (isSelected && !slot.letter) {
      const glowStyle = `style="filter:drop-shadow(0 0 5px #fbbf24) drop-shadow(0 0 11px rgba(251,191,36,.85))"`;
      if (slot.socketed)
        inner += `<g data-selected-glow="shape" ${glowStyle}>`
          + (slot.socketed.kind === "perola"
            ? `<circle cx="50" cy="${cy}" r="18.5" fill="none" stroke="#fbbf24" stroke-width="3"/>`
            : `<polygon points="${ptsAttr(radiantPts(50, cy, 18.5))}" fill="none" stroke="#fbbf24" stroke-width="3" stroke-linejoin="round"/>`)
          + `</g>`;
      else if (slot.hole === "o")
        inner += `<g data-selected-glow="shape" ${glowStyle}>`
          + `<circle cx="50" cy="${cy}" r="16" fill="none" stroke="#fbbf24" stroke-width="3"/></g>`;
      else
        inner += `<g data-selected-glow="shape" ${glowStyle}>`
          + `<rect x="28" y="${cy - 4}" width="44" height="8" rx="4" fill="none" stroke="#fbbf24" stroke-width="3"/></g>`;
    }
    // Cada potência flutua no seu ritmo (duração/atraso por espaço).
    const wrapFloat = svg => floats
      ? `<g class="crystal-potency-float" style="animation-duration:${(3.1 + (i % 4) * 0.45).toFixed(2)}s;animation-delay:${(-i * 0.7).toFixed(2)}s">${svg}</g>`
      : svg;
    if (slot.letter) {
      // Um desenho só (Ygor 2026-12-28): dourado se selecionada,
      // branco se não — nada de branco + dourado por cima. Nas
      // pontas da selecionada, brilhozinho girando de leve.
      const fill = isSelected ? "#fbbf24" : "rgba(255,255,255,.92)";
      let desenho = potencyShapeSvg(slot.letter, 50, cy, 15, fill);
      if (isSelected) {
        const rot = { a: -Math.PI / 2, b: 0, c: Math.PI / 2,
          d: -Math.PI / 2, e: Math.PI }[slot.letter] ?? -Math.PI / 2;
        const tips = slot.letter === "d" ? 4 : 3;
        desenho = `<g data-selected-potency="gold" style="filter:drop-shadow(0 0 5px rgba(251,191,36,.8))">`
          + desenho + polyPts(50, cy, 15 * 1.08, tips, rot).map(([x, y], k) =>
            `<g data-tip-sparkle="${k}"><path d="M${x.toFixed(1)},${(y - 5).toFixed(1)} `
            + `Q${x.toFixed(1)},${y.toFixed(1)} ${(x + 5).toFixed(1)},${y.toFixed(1)} `
            + `Q${x.toFixed(1)},${y.toFixed(1)} ${x.toFixed(1)},${(y + 5).toFixed(1)} `
            + `Q${x.toFixed(1)},${y.toFixed(1)} ${(x - 5).toFixed(1)},${y.toFixed(1)} `
            + `Q${x.toFixed(1)},${y.toFixed(1)} ${x.toFixed(1)},${(y - 5).toFixed(1)} Z" `
            + `fill="#fde68a"><animateTransform attributeName="transform" type="rotate" `
            + `from="0 ${x.toFixed(1)} ${y.toFixed(1)}" to="360 ${x.toFixed(1)} ${y.toFixed(1)}" `
            + `dur="${(3.2 + k * 0.7).toFixed(1)}s" repeatCount="indefinite"/></path></g>`).join("")
          + `</g>`;
      }
      inner += wrapFloat(desenho);
    } else if (slot.socketed) {
      inner += wrapFloat(socketedItemGroup(slot.socketed, 50, cy, 17));
    } else if (slot.hole === "o") {
      inner += `<circle cx="50" cy="${cy}" r="14" fill="rgba(0,0,0,.35)" stroke="rgba(255,255,255,.8)" stroke-width="2" stroke-dasharray="5 4"/>`;
    } else {
      inner += `<rect x="30" y="${cy - 3}" width="40" height="6" rx="3" fill="rgba(0,0,0,.45)"/>`;
    }
  });
  // Textura do áspero: só pontinhos (Ygor 2026-12-26 — os tracinhos
  // às vezes vazavam pra fora; pontinho não vaza).
  const rough = c.quality === "aspero"
    ? Array.from({ length: 64 }, (_, i) => {
        const x = 15 + ((i * 37) % 70), y = 12 + ((i * 53) % (H - 24));
        return `<circle cx="${x}" cy="${y}" r="${(0.9 + (i % 4) * 0.55).toFixed(2)}" `
          + `fill="${i % 4 ? "rgba(0,0,0,.28)" : "rgba(255,255,255,.32)"}"/>`;
      }).join("")
    : "";
  // Rutilado: agulhas na diagonal, espalhadas pelo cristal inteiro
  // (largura e altura toda) e em sentidos variados — não
  // concentradas numa direção só (Ygor 2026-12-26) — no metal da
  // família da cor: cobre primária, prata secundária, dourado só
  // nas variantes (Ygor 2026-12-27; dourado sumia no amarelo).
  const wire = rutiladoWire(c.color);
  const golden = c.quality === "rutilado"
    ? `<g data-rutilado-wire="${wire.name}">`
      + Array.from({ length: 20 }, (_, i) => {
        const x = 13 + ((i * 31) % 74), y = 10 + ((i * 47) % Math.max(24, H - 44));
        const dx = (i % 3 - 1) * 7 + (i % 2 ? 5 : -4), dy = 15 + (i % 4) * 7;
        return `<line x1="${x}" y1="${y}" x2="${x + dx}" y2="${y + dy}" `
          + `stroke="${wire.hex}" stroke-width="${i % 3 ? 1.3 : 2.2}" opacity=".9" stroke-linecap="round"/>`;
      }).join("") + `</g>`
    : "";
  // Faíscas do polido ficam dentro do clip (nunca fora da borda).
  const sparkles = polished
    ? [[32, tipH + 14], [68, H / 2], [36, H - tipH - 14]].map(([x, y]) =>
      `<path d="M${x},${y - 8} L${x + 2.4},${y - 2.4} L${x + 8},${y} L${x + 2.4},${y + 2.4} L${x},${y + 8} L${x - 2.4},${y + 2.4} L${x - 8},${y} L${x - 2.4},${y - 2.4} Z" fill="#fff" opacity=".95"/>`).join("")
    : "";
  return `<svg viewBox="0 0 ${W} ${H}" width="${width}" height="${Math.round(width * H / W)}" role="img" `
    + `aria-label="Cristal ${color.label}${c.slots.some(slot => slotDivergentColor(slot)) ? " divergente" : ""} com ${n} espaços" style="display:block;margin:auto;`
    + `filter:drop-shadow(0 0 ${4 + glow * 14}px ${color.hex})">`
    + `<defs><linearGradient id="${uid}" x1="0" y1="0" x2="1" y2="1">`
    + `<stop offset="0" stop-color="${color.hex}"/><stop offset=".55" stop-color="${color.hex}" stop-opacity=".72"/>`
    + `<stop offset="1" stop-color="#0f172a" stop-opacity=".85"/></linearGradient>`
    + `<clipPath id="${uid}c">${outlineShape}</clipPath></defs>`
    + (floats ? `<style>@keyframes crystal-potency-float{0%,100%{transform:translate(0,0) rotate(-1.3deg)}`
      + `50%{transform:translate(0,-2.4px) rotate(1.3deg)}}`
      + `.crystal-potency-float{transform-box:fill-box;transform-origin:center;`
      + `animation-name:crystal-potency-float;animation-timing-function:ease-in-out;animation-iteration-count:infinite}`
      + `@media (prefers-reduced-motion: reduce){.crystal-potency-float{animation:none}}</style>` : "")
    + outlineShape.replace("/>", ` fill="url(#${uid})" data-quality="${c.quality}" `
      + `stroke="${c.quality === "rutilado" ? wire.hex : "rgba(255,255,255,.65)"}" `
      + `stroke-width="2.4" stroke-linejoin="round"/>`)
    + `<g clip-path="url(#${uid}c)">${c.color === "agata" ? agateCrystalBands(H, tipH) : ""}${rough}${golden}${inner}`
    + (polished ? `<polygon points="18,0 46,0 20,${H} -6,${H}" fill="rgba(255,255,255,.28)"/>${sparkles}` : "")
    + `</g></svg>`;
}

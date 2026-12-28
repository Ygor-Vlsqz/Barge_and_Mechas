// Ajuda dos menus do lobby (Ygor 2026-12-27): todo menu aberto tem,
// bem no final, botão de fechar e do lado um "?" que abre esta
// telinha com a explicação em pequenos cards — um por vez, setinha
// pra ir e voltar, indicador 1/3. Nada de textão de uma vez.
//
// Os textos descrevem só o que o jogo já faz hoje (conferido no
// código): reforjar existe pra mecha que já é seu, não pra arma.
import {
  CRYSTAL_COLORS, CRYSTAL_COLOR_ORDER, POTENCY_LETTERS,
  POTENCY_CONTEXTS, potencyText,
} from "./crystals.js";
import { potencyIconSvg, potencyShapeName } from "./crystal-shapes.js";

export const MENU_HELP = {
  // Primeira abertura (Ygor 2026-12-27): quem abre pela primeira vez
  // não sabe o que fazer. Mesmos cards curtos da ajuda, uma vez só.
  bemvindo: {
    title: "👋 Bem-vindo à barcaça",
    cards: [
      { t: "O que é o jogo", b: "Você pilota um mecha que defende a barcaça: ela pousa num mundo, os bichos vêm em ondas e você segura o lugar." },
      { t: "Antes de sair", b: "Na Montagem você escolhe as armas do mecha. No começo você tem o Watcher e a Blaster Alpha — já dá pra jogar." },
      { t: "Apertar JOGAR", b: "Aperte JOGAR pra descer no mundo. Defenda a barcaça das ondas: se ela cair, a expedição acaba." },
      { t: "Coletar e voltar", b: "Bicho morto deixa carcaça: colete e entregue na barcaça pra virar material. Entre ondas, vote pra extrair e voltar com o loot." },
    ],
  },
  montagem: {
    title: "🛠️ Montagem",
    cards: [
      { t: "O que é", b: "Aqui você monta o conjunto de armas do mecha escolhido: o que ele leva pra expedição." },
      { t: "Equipar e tirar", b: "Toque no + pra equipar uma arma que caiba naquela montagem. Pra tirar, toque em Remover embaixo da arma." },
      { t: "Várias montagens", b: "Cada mecha tem montagens A, B, Y e X, que liberam conforme o mecha sobe de nível. A selecionada é a que vale." },
      { t: "A pistola do piloto", b: "A linha 🔫 Piloto mostra a arma que você usa a pé, fora do mecha. Sem nenhuma equipada, vai a Blaster Alpha padrão." },
    ],
  },
  arsenal: {
    title: "🎒 Inventário / Arsenal",
    cards: [
      { t: "O que é", b: "Tudo que você guardou: suas armas, materiais, cristais e glândulas, e os dados do mecha escolhido." },
      { t: "Cada arma é única", b: "Cada cópia tem os próprios cristais. Toque numa cópia pra ver os detalhes dela e equipar na montagem selecionada." },
      { t: "Achar a arma", b: "Use os filtros de tamanho e tipo, ou a busca pelo nome. Só aparecem armas que cabem na montagem selecionada." },
      { t: "Melhorar o mecha", b: "No topo dá pra aplicar cristais e glândulas direto no mecha, e comer ou levar frutos de oferenda." },
    ],
  },
  fabricacao: {
    title: "🛠️ Fabricação",
    cards: [
      { t: "O que é", b: "Essa é a tela de fabricação: aqui você fabrica armas e mechas novos." },
      { t: "Diagramas", b: "Só dá pra fabricar arma cujo diagrama já liberou. Fragmentos de diagrama caem na expedição e revelam ao sair da missão." },
      { t: "Cristais na receita", b: "Antes de fabricar, escolha os cristais que vão na arma: pequena leva 1, média 2, grande 3. A exaltada usa os cristais do mecha." },
      { t: "Tempo e reforja", b: "Fabricar leva tempo (dá pra acelerar com Mat). Mecha que já é seu pode ser reforjado: os ingredientes viram bônus." },
    ],
  },
  lapidacao: {
    title: "💎 Lapidação",
    cards: [
      // Cores primeiro (Ygor 2026-12-27): antes de fundir/juntar/
      // ascender, o jogador vê quais cristais existem — as 10 cores,
      // cada uma tocável, abrindo as potências daquela cor.
      { t: "As cores que existem", colors: true, b: "Aqui você trabalha os seus cristais: cada um guarda potências que melhoram armas e mechas. São 10 cores — toque numa pra ver as potências dela." },
      { t: "Fusão, junção e ascendência", b: "Primeiro pegue o cristal da cor que você quer. Fusão mistura 2 como tinta (azul + amarelo = verde), junção mistura 3 cores perfeitas e ascendência junta 3 iguais num melhor." },
      { t: "Mexer num cristal", b: "Com o cristal certo na mão: potência vale 10/20/30% (áspero/perfeito/rutilado). Purificar primeiro: ela some e as outras ganham +10%. Perfurar depois: guarda a parte mais forte." },
      { t: "Partes removidas", b: "Potência tirada perfurando fica guardada com a força que tinha e pode virar uma pérola ou uma gema. Potência purificada some pra sempre." },
    ],
  },
  aparencia: {
    title: "🎨 Aparência",
    cards: [
      { t: "O que é", b: "Aqui você pinta o mecha escolhido e escolhe a cor do piloto." },
      { t: "Partes da pintura", b: "Painéis, estrutura e detalhes pintam separados. Cada parte desbloqueia com Mat, uma vez só." },
      { t: "Pacotes de cor", b: "Cores novas vêm em pacotes. Comprou um pacote, as cores dele ficam suas pra usar quando quiser." },
    ],
  },
  sobre: {
    title: "ℹ️ Sobre",
    cards: [
      { t: "O jogo", b: "Defenda a barcaça em ondas, colete carcaças, fabrique armas e evolua seus mechas — solo ou em grupo de até 8." },
      { t: "Por onde começar", b: "Monte as armas na Montagem, aperte JOGAR e extraia pra voltar com o loot. O resto você descobre no ? de cada menu." },
    ],
  },
  mundo: {
    title: "🪐 Escolher mundo",
    cards: [
      { t: "O que é", b: "Escolha o planeta da expedição. Cada cartão mostra os biomas e o que aquele mundo oferece." },
      { t: "Revisitar", b: "Mundo onde você extraiu com 12 ou mais ondas fica guardado pra revisitar: mesmo código e biomas, terreno novo." },
      { t: "Em grupo", b: "Jogando em grupo, a escolha do host vale pra todo mundo." },
    ],
  },
};

let helpEl = null;
let helpState = { key: null, index: 0, color: null };
let helpOnClose = null;
let helpRefs = null;

function buildHelp(doc) {
  const overlay = doc.createElement("div");
  overlay.id = "menu-help";
  overlay.className = "menu-help hide";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  const card = doc.createElement("div");
  card.className = "menu-help-card";
  const title = doc.createElement("h2");
  title.className = "menu-help-title";
  const cardTitle = doc.createElement("h3");
  cardTitle.className = "menu-help-card-title";
  const body = doc.createElement("p");
  body.className = "menu-help-body";
  // Área extra do card de cores da lapidação: grade das 10 cores ou,
  // com uma cor escolhida, a lista das potências dela.
  const extra = doc.createElement("div");
  extra.className = "menu-help-extra";
  const nav = doc.createElement("div");
  nav.className = "menu-help-nav";
  const prev = doc.createElement("button");
  prev.type = "button";
  prev.className = "menu-help-arrow";
  prev.textContent = "‹";
  prev.setAttribute("aria-label", "Card anterior");
  const pos = doc.createElement("span");
  pos.className = "menu-help-pos";
  const next = doc.createElement("button");
  next.type = "button";
  next.className = "menu-help-arrow";
  next.textContent = "›";
  next.setAttribute("aria-label", "Próximo card");
  nav.append(prev, pos, next);
  const close = doc.createElement("button");
  close.type = "button";
  close.className = "menu-help-close";
  close.textContent = "Fechar";
  card.append(title, cardTitle, body, extra, nav, close);
  overlay.append(card);
  doc.body.appendChild(overlay);

  const clearExtra = () => {
    extra.innerHTML = "";
    if (Array.isArray(extra.children)) extra.children.length = 0;
  };
  // Grade das 10 cores, cada uma tocável (alvo grande no celular).
  const renderColors = () => {
    clearExtra();
    const grid = doc.createElement("div");
    grid.className = "menu-help-colors";
    for (const color of CRYSTAL_COLOR_ORDER) {
      const info = CRYSTAL_COLORS[color];
      const btn = doc.createElement("button");
      btn.type = "button";
      btn.className = "menu-help-color";
      btn.setAttribute("data-help-color", color);
      btn.setAttribute("aria-label", `Potências do cristal ${info.label}`);
      const dot = doc.createElement("span");
      dot.className = "menu-help-dot";
      dot.setAttribute("style", `background:${info.hex}`);
      const label = doc.createElement("span");
      label.textContent = info.label;
      btn.append(dot, label);
      btn.onclick = () => { helpState.color = color; render(); };
      grid.append(btn);
    }
    extra.append(grid);
  };
  // Lista das potências da cor escolhida: as 5 formas com o desenho
  // novo e o efeito nos 3 contextos, texto da tabela do jogo
  // (potencyText) com a força base 10/20/30% por qualidade.
  const renderColorPotencies = color => {
    clearExtra();
    const info = CRYSTAL_COLORS[color];
    const back = doc.createElement("button");
    back.type = "button";
    back.className = "menu-help-back";
    back.textContent = "← Todas as cores";
    back.onclick = () => { helpState.color = null; render(); };
    const list = doc.createElement("div");
    list.className = "menu-help-potencies";
    const icons = { mech: "🤖", ranged: "🔫", melee: "⚔️" };
    for (const letter of POTENCY_LETTERS) {
      const row = doc.createElement("div");
      row.className = "menu-help-potency";
      row.setAttribute("data-help-potency", letter);
      const ico = doc.createElement("span");
      ico.className = "menu-help-potency-ico";
      ico.innerHTML = potencyIconSvg(letter, info.hex, 34);
      const main = doc.createElement("span");
      main.className = "menu-help-potency-main";
      const name = doc.createElement("b");
      name.textContent = potencyShapeName(letter);
      main.append(name);
      for (const context of POTENCY_CONTEXTS) {
        const fx = doc.createElement("span");
        fx.className = "menu-help-potency-fx";
        // {p} da tabela vira a força base das 3 qualidades.
        fx.textContent = `${icons[context]} `
          + potencyText(color, letter, context, "rutilado")
            .replaceAll("30%", "10/20/30%");
        main.append(fx);
      }
      row.append(ico, main);
      list.append(row);
    }
    extra.append(back, list);
  };
  const render = () => {
    const help = MENU_HELP[helpState.key];
    if (!help) return;
    const i = Math.max(0, Math.min(helpState.index, help.cards.length - 1));
    helpState.index = i;
    const cardDef = help.cards[i];
    if (!cardDef.colors || !CRYSTAL_COLORS[helpState.color])
      helpState.color = null;
    title.textContent = help.title;
    if (cardDef.colors && helpState.color) {
      const info = CRYSTAL_COLORS[helpState.color];
      cardTitle.textContent = `${info.emoji} Cristal ${info.label}`;
      const nasce = info.group === "primaria" ? "nasce áspero, perfeito e rutilado"
        : info.group === "secundaria" ? "nasce perfeito e rutilado"
        : "só existe rutilado";
      body.textContent = `Foco: ${info.focus}; ${nasce}. `
        + "Potência vale 10% no áspero, 20% no perfeito e 30% no rutilado.";
      renderColorPotencies(helpState.color);
    } else {
      cardTitle.textContent = cardDef.t;
      body.textContent = cardDef.b;
      if (cardDef.colors) renderColors();
      else clearExtra();
    }
    pos.textContent = `${i + 1}/${help.cards.length}`;
    prev.disabled = i === 0;
    next.disabled = i === help.cards.length - 1;
  };
  prev.onclick = () => { helpState.index--; helpState.color = null; render(); };
  next.onclick = () => { helpState.index++; helpState.color = null; render(); };
  close.onclick = () => closeMenuHelp();
  // Tocar fora do cartão fecha, igual aos outros menus do lobby.
  let downOutside = false;
  overlay.addEventListener?.("pointerdown", e => { downOutside = e.target === overlay; });
  overlay.addEventListener?.("click", e => {
    if (downOutside && e.target === overlay) closeMenuHelp();
    downOutside = false;
  });
  helpRefs = { overlay, title, cardTitle, body, extra, pos, prev, next, close, render };
  return helpRefs;
}

export function openMenuHelp(key, doc = document, opts = {}) {
  if (!MENU_HELP[key]) return false;
  if (!helpEl || helpEl.ownerDocument !== doc) {
    helpRefs = buildHelp(doc);
    helpEl = helpRefs.overlay;
    helpEl.ownerDocument = doc;
  }
  helpState = { key, index: 0, color: null };
  helpOnClose = typeof opts.onClose === "function" ? opts.onClose : null;
  helpRefs.render();
  helpEl.classList.remove("hide");
  return true;
}

export function closeMenuHelp() {
  helpEl?.classList.add("hide");
  const onClose = helpOnClose;
  helpOnClose = null;
  onClose?.();
}

// Boas-vindas: mostra só na primeira abertura. Save que já existia
// quando o campo nasceu entra como já visto (não interrompe quem já
// joga); save novo nasce não visto e só marca ao fechar os cards.
export function ensureWelcomeSeen(vault, hadSave) {
  if (typeof vault.welcomeSeen !== "boolean")
    vault.welcomeSeen = !!hadSave;
  return !vault.welcomeSeen;
}
export function markWelcomeSeen(vault) {
  const changed = vault.welcomeSeen !== true;
  vault.welcomeSeen = true;
  return changed;
}

// Só pros testes headless conferirem estado sem navegador.
export const __menuHelpForTest = () => ({ el: helpEl, refs: helpRefs, state: helpState });

// ===== Exclamação de novidade nos menus do lobby (Ygor 2026-12-27) =====
// Ganhou coisa nova que abre opção num menu (cristal, diagrama, cópia
// de arma, mecha, mundo salvo), o botão daquele menu ganha um "!".
// Abrir o menu e ver já conta como visto: sai sem clicar item a item.
// O visto mora no cofre (vault.menuSeen). Save antigo sem o campo:
// o que já existe entra como visto na primeira leitura — só o que
// chegar depois ganha exclamação, nunca tudo de uma vez.
export function menuNoveltyIds(vault, visitedWorldCodes = []) {
  const copies = Object.values(vault.weaponCopies || {})
    .flatMap(list => (Array.isArray(list) ? list : []).map(c => c?.uid).filter(Boolean));
  return {
    montagem: [...(vault.ownedMechs || [])],
    arsenal: copies,
    fabricacao: [
      ...(vault.unlockedWeapons || []),
      ...(vault.unlockedMechBlueprints || []).map(id => `mecha:${id}`),
    ],
    lapidacao: (vault.crystalItems || []).map(c => c?.uid).filter(Boolean),
    mundo: [...visitedWorldCodes],
  };
}

// Garante vault.menuSeen. Retorna true se acabou de criar (primeira
// leitura: existente = visto). Chaves novas que surgirem depois
// também nascem como vistas, pelo mesmo motivo.
export function ensureMenuSeen(vault, visitedWorldCodes = []) {
  const ids = menuNoveltyIds(vault, visitedWorldCodes);
  let created = false;
  if (!vault.menuSeen || typeof vault.menuSeen !== "object" || Array.isArray(vault.menuSeen)) {
    vault.menuSeen = {};
    created = true;
  }
  for (const [key, list] of Object.entries(ids)) {
    if (!Array.isArray(vault.menuSeen[key])) {
      vault.menuSeen[key] = [...list];
      created = true;
    }
  }
  return created;
}

// Quais menus têm novidade não vista agora.
export function menuNovelties(vault, visitedWorldCodes = []) {
  ensureMenuSeen(vault, visitedWorldCodes);
  const ids = menuNoveltyIds(vault, visitedWorldCodes);
  const out = {};
  for (const [key, list] of Object.entries(ids)) {
    const seen = new Set(vault.menuSeen[key]);
    out[key] = list.some(id => !seen.has(id));
  }
  return out;
}

// Abrir o menu = viu. Marca tudo daquele menu como visto (e poda ids
// que não existem mais, pra lista não crescer pra sempre).
export function markMenuSeen(vault, key, visitedWorldCodes = []) {
  ensureMenuSeen(vault, visitedWorldCodes);
  const ids = menuNoveltyIds(vault, visitedWorldCodes);
  if (!(key in ids)) return false;
  vault.menuSeen[key] = [...ids[key]];
  return true;
}

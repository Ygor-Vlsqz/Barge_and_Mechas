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
      { t: "Coletar e voltar", b: "Passar por cima de carcaça coleta sozinho (Q liga/desliga; E solta). Entregue na barcaça pra virar material. Até o dobro da capacidade dá, mas sobrecarregado fica lento e não corre. Entre ondas, vote pra extrair." },
    ],
  },
  montagem: {
    title: "🛠️ Montagem",
    cards: [
      { t: "O que é", b: "Aqui você monta o conjunto de armas do mecha escolhido: o que ele leva pra expedição." },
      { t: "Equipar e tirar", b: "Toque no + pra equipar uma arma que caiba naquela montagem. Pra tirar, toque em Remover embaixo da arma." },
      { t: "Várias montagens", b: "Cada mecha tem montagens A, B, Y e X, que liberam conforme o mecha sobe de nível. A selecionada é a que vale." },
      { t: "Posições fixas", b: "Cada arma tem a posição dela: tirou a da posição 1, ela fica vaga e a da 2 continua na 2. Toque no + da vaga pra equipar nela." },
      { t: "Círculos", b: "Botão Círculos do mecha: elos do básico (6 slots), habilidades e armas (4), passiva e invocação (2). Mix divide metade/metade; focado em cristal ou glândula tem maioria do foco e minoria do outro. Losango é slot de cristal, círculo é slot de glândula. O cristal é só a cor — a função vem do slot: ativa funciona agora, latente espera o nível 5, inerte não faz nada naquele elo." },
      { t: "Escadinha e sinergia", b: "Mesma cor no mesmo elo sobe em escadinha: ×1, ×2,5, ×4,5. Três cristais do mesmo grupo (primários, secundários ou variantes), ou 3 cores com pelo menos 2 combinando entre si (primárias, secundárias, quentes, frias), abrem um slot extra. No extra funciona cristal do mesmo grupo ou combinação dos presentes (vermelho+azul libera roxo); sinergia de secundárias só libera secundário e a de variantes só libera variante — os outros grupos ali ficam inertes. Se o cristal do extra é um que dá pra fazer com os cristais do elo, ele conta como 2 na escadinha e libera um slot de cristal no círculo básico; cada cristal que conta como 2 libera um slot." },
      { t: "Matriz de glândulas", b: "Cada glândula é uma função do corpo: toxófora fígado, quimiofágica digestão, sarcógena tecido/regeneração, esporífera reprodução, semioquímica hormônio/feromônio, sinaptomimética nervo, ferróstea osso/medula, mioelástica músculo/coração. A matriz é um ciclo de ajuda: toxófora precisa de quimiofágica pra sarcógena funcionar melhor; quimiofágica precisa de sarcógena pra esporífera; sarcógena precisa de esporífera pra semioquímica; esporífera precisa de semioquímica pra sinaptomimética; semioquímica precisa de sinaptomimética pra ferróstea; sinaptomimética precisa de ferróstea pra mioelástica; ferróstea precisa de mioelástica pra toxófora; mioelástica precisa de toxófora pra quimiofágica. Qualquer 3 glândulas num elo abrem o slot extra de glândula (um pouco maior). Formou um trio da matriz, a glândula colocada nele vale 2 e libera um slot de glândula no círculo básico. 3 glândulas iguais também liberam esse slot, e outra igual colocada nele vale por 2. Já 3 diferentes sem conexão liberam o slot com a glândula nele contando 1 só, mas aí liberam 2 slots de glândula no círculo básico — dentro dos círculos isso passa por cima do limite antigo de 2 do mesmo tipo (3 no elo + a do extra)." },
      { t: "Sinergia mix e links", b: "2 cristais + 2 glândulas no mesmo elo abrem o slot extra mix, que aceita cristal ou glândula. Links se fabricam na Fabricação e ligam círculos adjacentes: alternador passa 1 slot (empilha) — no destino dá pra interagir com o slot movido, mas ele não conta pra sinergia de lá; mover o próprio slot de sinergia tudo bem, ele continua valendo onde pousar; ativador faz os slots dos dois valerem pros dois por 1 minuto ao entregar 7 carcaças ao mesmo tempo; espelho copia 25% dos efeitos do vizinho pela tabela do elo espelho (ex.: amarelo perfeito na habilidade 1 da Opressor, +15% buff mais forte, com espelho na passiva rende também +12,5% de primeiro tiro multiplicado); conversor troca o tipo de um slot de cada lado; parasita apaga um elo (pequenininho e branco) e dobra o outro, só entre círculos funcionais; eco faz disparar uma habilidade ativar a outra grátis; ponte liga não-adjacentes e fica latente: ponha 2 links iguais nos 2 slots dela pra ela ganhar a função deles (a ponte conta 1 no teto de links)." },
    ],
  },
  piloto: {
    title: "🔫 Piloto",
    cards: [
      { t: "A pistola dele", b: "O piloto tem uma pistola própria: é ela que você usa a pé, fora do mecha, sem depender da montagem." },
      { t: "Trocar", b: "Escolha uma pistola pequena de tiro do cofre e toque em Equipar no piloto. Sem nenhuma equipada, vai a Blaster Alpha padrão." },
    ],
  },
  arsenal: {
    title: "🎒 Inventário / Arsenal",
    cards: [
      { t: "O que é", b: "Tudo que você guardou: suas armas, materiais, cristais e glândulas, e os dados do mecha escolhido." },
      { t: "Cada arma é única", b: "Toque numa cópia pra ver os detalhes dela e equipar na montagem selecionada. Cristal não vai mais na arma: vai nos círculos do mecha." },
      { t: "Achar a arma", b: "Use os filtros de tamanho e tipo, ou a busca pelo nome. Só aparecem armas que cabem na montagem selecionada." },
      { t: "Melhorar o mecha", b: "No topo, o botão dos círculos abre os elos do mecha pra equipar cristal e glândula. Também dá pra comer ou levar frutos de oferenda." },
    ],
  },
  fabricacao: {
    title: "🛠️ Fabricação",
    cards: [
      { t: "O que é", b: "Essa é a tela de fabricação: aqui você fabrica armas e mechas novos." },
      { t: "Diagramas", b: "Só dá pra fabricar arma cujo diagrama já liberou. Fragmentos de diagrama caem na expedição e revelam ao sair da missão." },
      { t: "Cristais", b: "Cristal não entra mais na receita nem na arma: ele equipa nos círculos do mecha, na Montagem." },
      { t: "Tempo e reforja", b: "Fabricar leva tempo: acelera com Mat ou gastando áspero sem modificação (-30min). Mecha seu pode ser reforjado: ingredientes viram bônus." },
    ],
  },
  lapidacao: {
    title: "💎 Lapidação",
    cards: [
      // Cores primeiro (Ygor 2026-12-27): antes de fundir/juntar/
      // ascender, o jogador vê quais cristais existem — as 10 cores,
      // cada uma tocável, abrindo as potências daquela cor.
      { t: "As cores que existem", colors: true, b: "Aqui você lapida e melhora os seus cristais. O efeito de equipar vem dos círculos do mecha: o cristal é só a cor, a função é do slot. São 10 cores." },
      { t: "Combinação", b: "Guia Combinar cristais, no cilindro de fusão: 2 misturam como tinta; 3 cores viram variante; 3 iguais sobem de qualidade. 5% divergente. Combinar 3 leva o dobro. Cada cilindro faz a sua em paralelo." },
      { t: "Mexer num cristal", b: "Faixa 5,0–15,0 / 15,0–25,0 / 25,0–35,0%. Purificar: some, outras +5 a +10. Áspero sem modificação adianta fila em 30min." },
      { t: "Partes removidas", b: "Parte perfurada fica guardada e só vira pérola (não se cria gema nova; gema antiga continua valendo). Remover potência não abre slot novo: o cristal fica sem aquele espaço." },
    ],
  },
  biolaboratorio: {
    title: "🧬 Biolaboratório",
    cards: [
      { t: "O que é", b: "Aqui você mexe nas suas glândulas: escolhe a peça, aplica no mecha e tira depois. Extrato é na Agroárea, porque usa fruto." },
      { t: "Glândulas", b: "Glândula equipa no slot redondo dos círculos do mecha; a função vem do tipo dela e a qualidade escala a força. A contagem por tipo fica no Biolaboratório." },
      { t: "Usar", b: "Toque numa glândula do grid pra ver ela em 3D. Pra equipar, abra os círculos do mecha: capacidade pequeno 3, médio 5, grande 7, máx. 2 do mesmo tipo." },
      { t: "Baia de laboratório", b: "2 apáticas viram mutagênica, 3 mutagênicas evoluída, evoluída + 3 raros hologênica. Baia: 2 cilindros + 3 glândulas da mesma qualidade, você escolhe; q2 10% e q3 30% mais rápida." },
    ],
  },
  agroarea: {
    title: "🌱 Agroárea",
    cards: [
      { t: "O que é", b: "Cultive frutos nas suas áreas: plante 1 fruto e colha vários depois de 30 minutos." },
      { t: "Criar área", b: "Cada área custa 10 frutos podres + 300 Mat + 200 de material do bioma. Máximo de 10 áreas." },
      { t: "Colheita", b: "Colhe 3–7 frutos, cada um com 25% de subir de nível: podre, perfeito, raro. Pai nível 3 dá fruto extra." },
      { t: "Bioma certo e extrato", b: "Bioma certo colhe o dobro e chance 50%; fertilizante +5% por 5min. Extrato: 100 Mat + fruto, base +25% em 2 cristais, puro +50% em todos, 3min." },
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
  // (potencyText) com a faixa de força de cada qualidade.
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
            .replaceAll("30,0%", "5,0–15,0 / 15,0–25,0 / 25,0–35,0%");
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
        + "Cada potência nasce na faixa da qualidade: 5,0–15,0% no áspero, 15,0–25,0% no perfeito e 25,0–35,0% no rutilado.";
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
export function menuNoveltyIds(vault, visitedWorldCodes = [], now = Date.now()) {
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
    // Biolaboratório: qualidade de glândula que chegou pela primeira
    // vez. Agroárea: cultivo pronto pra colher (some ao abrir e ver).
    biolaboratorio: ["apatica", "mutagenica", "evoluida", "hologenica"]
      .filter(q => (vault.glands?.[q] || 0) > 0).map(q => `glandula:${q}`),
    agroarea: (Array.isArray(vault.agroAreas) ? vault.agroAreas : [])
      .filter(area => area?.crop && (Number(area.crop.readyAt) || 0) <= now)
      .map(area => `pronta:${area.uid}:${area.crop.plantedAt}`),
    mundo: [...visitedWorldCodes],
  };
}

// Garante vault.menuSeen. Retorna true se acabou de criar (primeira
// leitura: existente = visto). Chaves novas que surgirem depois
// também nascem como vistas, pelo mesmo motivo.
export function ensureMenuSeen(vault, visitedWorldCodes = [], now = Date.now()) {
  const ids = menuNoveltyIds(vault, visitedWorldCodes, now);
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
export function menuNovelties(vault, visitedWorldCodes = [], now = Date.now()) {
  ensureMenuSeen(vault, visitedWorldCodes, now);
  const ids = menuNoveltyIds(vault, visitedWorldCodes, now);
  const out = {};
  for (const [key, list] of Object.entries(ids)) {
    const seen = new Set(vault.menuSeen[key]);
    out[key] = list.some(id => !seen.has(id));
  }
  return out;
}

// Abrir o menu = viu. Marca tudo daquele menu como visto (e poda ids
// que não existem mais, pra lista não crescer pra sempre).
export function markMenuSeen(vault, key, visitedWorldCodes = [], now = Date.now()) {
  ensureMenuSeen(vault, visitedWorldCodes, now);
  const ids = menuNoveltyIds(vault, visitedWorldCodes, now);
  if (!(key in ids)) return false;
  vault.menuSeen[key] = [...ids[key]];
  return true;
}

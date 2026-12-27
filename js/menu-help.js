// Ajuda dos menus do lobby (Ygor 2026-12-27): todo menu aberto tem,
// bem no final, botão de fechar e do lado um "?" que abre esta
// telinha com a explicação em pequenos cards — um por vez, setinha
// pra ir e voltar, indicador 1/3. Nada de textão de uma vez.
//
// Os textos descrevem só o que o jogo já faz hoje (conferido no
// código): reforjar existe pra mecha que já é seu, não pra arma.

export const MENU_HELP = {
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
      { t: "O que é", b: "Aqui você trabalha os seus cristais: cada um guarda potências que melhoram armas e mechas." },
      { t: "Mexer num cristal", b: "Toque num cristal e numa potência pra perfurar, purificar ou refinar. Também dá pra polir e dar nome ao cristal." },
      { t: "Fundir e juntar", b: "Fusão mistura 2 cristais como tinta (azul + amarelo = verde). Junção usa 3 pra subir a qualidade ou criar cores raras." },
      { t: "Partes removidas", b: "Potência tirada de um cristal não some: ela fica guardada e pode virar uma pérola ou uma gema." },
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
let helpState = { key: null, index: 0 };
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
  card.append(title, cardTitle, body, nav, close);
  overlay.append(card);
  doc.body.appendChild(overlay);

  const render = () => {
    const help = MENU_HELP[helpState.key];
    if (!help) return;
    const i = Math.max(0, Math.min(helpState.index, help.cards.length - 1));
    helpState.index = i;
    title.textContent = help.title;
    cardTitle.textContent = help.cards[i].t;
    body.textContent = help.cards[i].b;
    pos.textContent = `${i + 1}/${help.cards.length}`;
    prev.disabled = i === 0;
    next.disabled = i === help.cards.length - 1;
  };
  prev.onclick = () => { helpState.index--; render(); };
  next.onclick = () => { helpState.index++; render(); };
  close.onclick = () => closeMenuHelp();
  // Tocar fora do cartão fecha, igual aos outros menus do lobby.
  let downOutside = false;
  overlay.addEventListener?.("pointerdown", e => { downOutside = e.target === overlay; });
  overlay.addEventListener?.("click", e => {
    if (downOutside && e.target === overlay) closeMenuHelp();
    downOutside = false;
  });
  helpRefs = { overlay, title, cardTitle, body, pos, prev, next, close, render };
  return helpRefs;
}

export function openMenuHelp(key, doc = document) {
  if (!MENU_HELP[key]) return false;
  if (!helpEl || helpEl.ownerDocument !== doc) {
    helpRefs = buildHelp(doc);
    helpEl = helpRefs.overlay;
    helpEl.ownerDocument = doc;
  }
  helpState = { key, index: 0 };
  helpRefs.render();
  helpEl.classList.remove("hide");
  return true;
}

export function closeMenuHelp() {
  helpEl?.classList.add("hide");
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

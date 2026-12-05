import { UPG } from "./config.js";
import { MECHS, MECH_IDS } from "./mechs.js";

const $ = id => document.getElementById(id);

export function createTerminalUI({ state, getPlayer, getBarge, onBuy, onRepair, onCraftMech, onCraftWeapon, onPaint, onClose }) {
  let open = false;
  let tab = "barge";

  function toggle() {
    open = !open;
    const el = $("terminal");
    if (!el) return;
    el.style.display = open ? "flex" : "none";
    if (open) render();
  }

  function close() {
    open = false;
    const el = $("terminal");
    if (el) el.style.display = "none";
    onClose?.();
  }

  function setTab(name) {
    tab = name;
    render();
  }

  function render() {
    if (!open) return;
    const player = getPlayer?.();
    const barge = getBarge?.();
    const loot = state?.loot?.mat || 0;

    const lootEl = $("terminal-loot");
    if (lootEl) lootEl.textContent = `Sucata: ${loot}`;

    const tabsEl = $("terminal-tabs");
    if (tabsEl) {
      tabsEl.innerHTML = ["barge", "mech", "weapons", "suit", "factory"]
        .map(t => `
          <button class="tab-btn ${t === tab ? "active" : ""}" data-tab="${t}">
            ${labelTab(t)}
          </button>
        `).join("");
      tabsEl.querySelectorAll("button").forEach(btn => {
        btn.onclick = () => setTab(btn.dataset.tab);
      });
    }

    const body = $("terminal-body");
    if (!body) return;
    body.innerHTML = "";

    switch (tab) {
      case "barge": renderBarge(body, player, barge, loot); break;
      case "mech": renderMech(body, player, loot); break;
      case "weapons": renderWeapons(body, player, loot); break;
      case "suit": renderSuit(body, player, loot); break;
      case "factory": renderFactory(body, player, loot); break;
    }
  }

  function labelTab(t) {
    return {
      barge: "Barcaça",
      mech: "Mecha",
      weapons: "Armas",
      suit: "Traje",
      factory: "Fábrica"
    }[t];
  }

  function renderBarge(body, player, barge, loot) {
    body.innerHTML = `<h3>Melhorias da Barcaça</h3>`;
    for (const upg of UPG.filter(u => u.tags.includes("support") || u.tags.includes("tank") || u.tags.includes("heavy"))) {
      const lvl = player?.upgrades?.[upg.id] || 0;
      if (lvl >= upg.max) continue;
      body.appendChild(row(upg, lvl, loot, () => onBuy?.("barge", upg.id)));
    }
    const repairBtn = document.createElement("button");
    repairBtn.textContent = `Reparar Barcaça (-20 sucata)`;
    repairBtn.disabled = loot < 20 || !barge || barge.hp >= barge.maxHp;
    repairBtn.onclick = () => onRepair?.();
    body.appendChild(repairBtn);
  }

  function renderMech(body, player, loot) {
    body.innerHTML = `<h3>Melhorias do Mecha</h3>`;
    const mechType = player?.mechType || "Watcher";
    const tags = MECHS[mechType]?.tags || [];
    for (const upg of UPG) {
      if (!upg.tags.some(t => tags.includes(t))) continue;
      const lvl = player?.upgrades?.[upg.id] || 0;
      if (lvl >= upg.max) continue;
      body.appendChild(row(upg, lvl, loot, () => onBuy?.("mech", upg.id)));
    }
  }

  function renderWeapons(body, player, loot) {
    body.innerHTML = `<h3>Armas</h3><p>Lista de armas equipadas e disponíveis.</p>`;
  }

  function renderSuit(body, player, loot) {
    body.innerHTML = `<h3>Traje do Piloto</h3><p>Personalização visual do piloto.</p>`;
  }

  function renderFactory(body, player, loot) {
    body.innerHTML = `<h3>Fábrica</h3><p>Crie novos mechas e armas.</p>`;

    const available = player?.availableMechs || [];
    const list = document.createElement("div");
    list.innerHTML = `<h4>Mechas Disponíveis (${available.length})</h4>`;
    for (const m of available) {
      const div = document.createElement("div");
      div.className = "factory-row";
      div.innerHTML = `<span>${m.type} — ${Math.round(m.hp)}/${m.maxHp} HP</span>`;
      const enter = document.createElement("button");
      enter.textContent = "Entrar";
      enter.disabled = m.hp <= 0;
      enter.onclick = () => onCraftMech?.("enter", m.id);
      div.appendChild(enter);
      list.appendChild(div);
    }
    body.appendChild(list);

    const craft = document.createElement("div");
    craft.innerHTML = `<h4>Criar Mecha</h4>`;
    const select = document.createElement("select");
    select.innerHTML = MECH_IDS.map(id => `<option value="${id}">${MECHS[id].name}</option>`).join("");
    const btn = document.createElement("button");
    btn.textContent = "Criar (-100 sucata)";
    btn.onclick = () => onCraftMech?.("create", select.value);
    craft.appendChild(select);
    craft.appendChild(btn);
    body.appendChild(craft);

    const craftWeapon = document.createElement("div");
    craftWeapon.innerHTML = `<h4>Criar Arma</h4>`;
    const weapInput = document.createElement("input");
    weapInput.placeholder = "Tipo de arma";
    const weapBtn = document.createElement("button");
    weapBtn.textContent = "Criar (-50 sucata)";
    weapBtn.onclick = () => onCraftWeapon?.(weapInput.value);
    craftWeapon.appendChild(weapInput);
    craftWeapon.appendChild(weapBtn);
    body.appendChild(craftWeapon);
  }

  function row(upg, lvl, loot, onClick) {
    const div = document.createElement("div");
    div.className = "terminal-row";
    div.innerHTML = `
      <span class="name">${upg.name}</span>
      <span class="desc">${upg.desc}</span>
      <span class="meta">Nv ${lvl}/${upg.max} — ${upg.cost} sucata</span>
    `;
    const btn = document.createElement("button");
    btn.textContent = "Comprar";
    btn.disabled = loot < upg.cost;
    btn.onclick = onClick;
    div.appendChild(btn);
    return div;
  }

  return { toggle, close, render };
}

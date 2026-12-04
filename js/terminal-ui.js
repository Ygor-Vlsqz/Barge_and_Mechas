import { UPG } from "./config.js";

const $ = id => document.getElementById(id);

export function createTerminalUI({ state, onBuy, onRepair, onPaint, onClose }) {
  let open = false;

  function toggle(player, barge) {
    open = !open;
    const el = $("terminal");
    if (!el) return;
    el.style.display = open ? "flex" : "none";
    if (open) render(player, barge);
  }

  function close() {
    open = false;
    const el = $("terminal");
    if (el) el.style.display = "none";
    onClose?.();
  }

  function render(player, barge) {
    const lootEl = $("terminal-loot");
    const listEl = $("terminal-upgrades");
    if (lootEl) lootEl.textContent = `Sucata: ${state?.loot?.mat || 0}`;
    if (!listEl) return;

    listEl.innerHTML = "";
    for (const upg of UPG) {
      const lvl = player?.upgrades?.[upg.id] || 0;
      if (lvl >= upg.max) continue;

      const row = document.createElement("div");
      row.className = "terminal-row";
      row.innerHTML = `
        <span class="name">${upg.name}</span>
        <span class="desc">${upg.desc}</span>
        <span class="meta">Nv ${lvl}/${upg.max} — ${upg.cost} sucata</span>
        <button data-id="${upg.id}">Comprar</button>
      `;
      const btn = row.querySelector("button");
      btn.disabled = (state?.loot?.mat || 0) < upg.cost;
      btn.onclick = () => onBuy?.(upg.id);
      listEl.appendChild(row);
    }

    const repairBtn = $("terminal-repair");
    if (repairBtn) {
      repairBtn.disabled = (state?.loot?.mat || 0) < 20 || !barge || barge.hp >= barge.maxHp;
      repairBtn.onclick = () => onRepair?.();
    }
  }

  return { toggle, close, render };
}

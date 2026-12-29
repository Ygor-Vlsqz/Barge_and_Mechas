// Interpolação de snapshots no cliente (Ygor 2026-12-28): o host
// manda estado a ~20Hz e quem não é host via o mecha pulando de
// posição em posição. Guardamos os dois últimos snapshots e
// desenhamos ~100ms atrás, interpolando posição/rotação entre eles.
export const INTERP_DELAY_MS = 100;
const SNAP_DIST = 3; // teleporte/respawn: não desliza pelo mapa

const lerp = (a, b, t) => a + (b - a) * t;
export function lerpAngle(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
function lerpEntity(prev, curr, t, fields, angleFields = []) {
  if (!prev) return curr;
  if (Math.hypot(curr.x - prev.x, curr.y - prev.y) > SNAP_DIST) return curr;
  const out = { ...curr };
  for (const f of fields)
    if (Number.isFinite(prev[f]) && Number.isFinite(curr[f])) out[f] = lerp(prev[f], curr[f], t);
  for (const f of angleFields)
    if (Number.isFinite(prev[f]) && Number.isFinite(curr[f])) out[f] = lerpAngle(prev[f], curr[f], t);
  return out;
}
const byId = list => new Map((list || []).map(e => [e.id, e]));
function lerpList(prevList, currList, t, fields, angleFields) {
  const prev = byId(prevList);
  return (currList || []).map(e => lerpEntity(prev.get(e.id), e, t, fields, angleFields));
}

export function interpolateState(prev, curr, t) {
  if (!prev || t >= 1) return curr;
  const out = { ...curr };
  out.players = (curr.players || []).map(p => {
    const q = byId(prev.players).get(p.id);
    const merged = lerpEntity(q, p, t, ["x", "y", "z", "gz"], ["aim"]);
    if (q?.pilot && p.pilot)
      merged.pilot = lerpEntity(q.pilot, p.pilot, t, ["x", "y", "z", "gz"], ["ang"]);
    return merged;
  });
  out.enemies = lerpList(prev.enemies, curr.enemies, t, ["x", "y", "gz"], ["face"]);
  out.enemyMechs = lerpList(prev.enemyMechs, curr.enemyMechs, t, ["x", "y", "z", "gz"], ["aim"]);
  out.drones = lerpList(prev.drones, curr.drones, t, ["x", "y"]);
  out.clones = lerpList(prev.clones, curr.clones, t, ["x", "y"]);
  if (prev.alliedMech && curr.alliedMech)
    out.alliedMech = lerpEntity(prev.alliedMech, curr.alliedMech, t, ["x", "y", "z", "gz"], ["aim"]);
  return out;
}

export function createSnapshotBuffer(delayMs = INTERP_DELAY_MS) {
  let snaps = [];
  return {
    push(data, now = performance.now()) {
      snaps.push({ t: now, data });
      if (snaps.length > 4) snaps = snaps.slice(-4);
    },
    clear() { snaps = []; },
    sample(now = performance.now()) {
      if (!snaps.length) return null;
      const renderT = now - delayMs;
      let prev = null, curr = snaps[snaps.length - 1];
      for (let i = snaps.length - 1; i >= 0; i--) {
        if (snaps[i].t <= renderT) { prev = snaps[i]; curr = snaps[i + 1] || snaps[i]; break; }
      }
      if (!prev || prev === curr) return curr.data;
      const span = Math.max(1, curr.t - prev.t);
      return interpolateState(prev.data, curr.data,
        Math.max(0, Math.min(1, (renderT - prev.t) / span)));
    },
  };
}

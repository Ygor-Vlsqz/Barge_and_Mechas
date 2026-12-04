export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const r2 = number => Math.round(number * 100) / 100;

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function seededRandom(seed) {
  let state = (Number(seed) >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function normalizeAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export function screenDirToWorld(sx, sy, ISO_W, ISO_H) {
  const magnitude = Math.min(1, Math.hypot(sx, sy));
  if (magnitude < 0.05) return { x: 0, y: 0 };
  const a = sx / (ISO_W / 2);
  const b = sy / (ISO_H / 2);
  const x = (a + b) / 2;
  const y = (b - a) / 2;
  const length = Math.hypot(x, y) || 1;
  return { x: (x / length) * magnitude, y: (y / length) * magnitude };
}

export function createWorld(seed, roster) {
  return {
    map: generateMap(BASE, roster.length, seed),
    players: [...],
    barges: [...],
    enemies: Fish.enemies,
    shots: [],
    // ...
  };
}

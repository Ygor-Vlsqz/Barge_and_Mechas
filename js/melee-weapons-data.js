// Armas melee criadas pelo Ygor no Editor de Armas Melee
// (editor-armas-melee.html). ESTE é o arquivo que entra no jogo:
// o editor exporta um "melee-weapons-data.js" prontinho — basta
// substituir este arquivo pelo exportado (mesmo nome, pasta js/) que
// as armas aparecem no arsenal/fabricação. Também dá pra colar aqui
// o JSON exportado, mantendo o `export default` na frente.
// Formato: { version: 1, weapons: [ { id, name, size: "S|M|L|X",
//   meleeType, faction, dmg, fireRate, reach, arcDeg, parryArcDeg,
//   guardPct, guardReflectPct, knockback, distPct: [perto, meio, longe],
//   guardAngles: { still, walking, guardWalking },
//   sequences: { base: [step], heavy: [], rising: [], falling: [],
//     running: [] } (vazia/ausente = usa a base; formato antigo só
//     com `sequence: [step]` importa como base),
//   step = { n, shape: "arc"|"line"|"triangle"|"circleNear"|"circleFar",
//     sweepStyle: "progressive"|"totalEnd", rotDeg (dirDeg antigo vale
//     como alias), arcDeg, width, reach, centerDist, radius, dmgMult,
//     sweep: "cw"|"ccw", time },
//   throwable: { enabled, returns, onNoReturn, range, dmgMult },
//   special: { trigger, effect, text } } ] }
// Vazio por decisão do Ygor (2026-12-24): as melee antigas foram
// apagadas e as novas nascem no editor.
export default { version: 1, weapons: [] };

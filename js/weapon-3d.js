// Armas 3D e glândula 3D do Biolaboratório (Three.js via CDN,
// importmap no index.html).
// Um único renderer/canvas reaproveitado: montar em outro lugar
// desmonta o anterior — nunca um WebGL context por arma da lista,
// nem um segundo pra glândula.
// Cores chapadas da paleta original por coluna UV, sem textura.
// Modelos GLB que o Ygor subiu em sprites/gun/ (2026-12-25).
// Arma nova que reutiliza sprite de blaster usa o modelo do sprite.
export const WEAPON_3D_IDS = new Set([
  "blaster-a", "blaster-b", "blaster-c", "blaster-d", "blaster-e",
  "blaster-f", "blaster-g", "blaster-h", "blaster-i", "blaster-j",
  "blaster-k", "blaster-l", "blaster-m", "blaster-n", "blaster-o",
  "blaster-p", "blaster-q", "blaster-r"
]);
export function weapon3DModelId(def) {
  if (!def) return null;
  if (WEAPON_3D_IDS.has(def.id)) return def.id;
  const fromSprite = /sprites\/gun\/([a-z0-9-]+)\.png$/i.exec(def.sprite || "")?.[1];
  return WEAPON_3D_IDS.has(fromSprite) ? fromSprite : null;
}
export const hasWeapon3D = def => !!weapon3DModelId(def);

// ===== Glândula em metaballs (forma do Ygor no Blender, 2026-12-28) =====
// Recriada dos parâmetros dos scripts glandula-apatica.py e
// glandula-mutagenica.py, sem arquivo externo. Coordenadas já no
// espaço do Three (Y pra cima; no Blender era Z pra cima).
// Cor por tipo de glândula (Ygor 2026-12-28): cor de órgão de
// verdade, sem vibrante — o que se veria dentro de um ser vivo.
// A 3D usa a cor do tipo da melhor peça do estoque; as camadas do
// material (manchas de tecido, veias, brilho úmido) vão por cima.
export const GLAND_TYPE_COLORS = {
  // Paleta do Ygor (2026-12-28), tons de órgão, nada vibrante:
  // toxófora: verde bem verde com um pouco amarelado
  toxofora:       { grande: "#66802f", pequena: "#a8ad5a", veia: "#35451a" },
  // sarcógena: verde escura com detalhes roxos
  sarcogena:      { grande: "#2f5d43", pequena: "#7a5a7d", veia: "#50304f" },
  // semioquímica: laranja com um pouquinho de verde
  semioquimica:   { grande: "#b06a2c", pequena: "#8a8f4d", veia: "#5f3a1a" },
  // quimiofágica: laranja com amarelo
  quimiofagica:   { grande: "#b5712a", pequena: "#d9a84e", veia: "#633d16" },
  // esporífera: rosa com amarelo
  esporifera:     { grande: "#b06a7a", pequena: "#d9b36a", veia: "#63303e" },
  // sinaptomimética: avermelhada com laranja
  sinaptomimetica:{ grande: "#a04a38", pequena: "#c47a45", veia: "#57241c" },
  // ferróstea: branca com amarelado (osso)
  ferrostea:      { grande: "#d8cdb4", pequena: "#e6d9a8", veia: "#8a7648" },
  // mioelástica: azul clarinho esbranquiçado
  mioelastica:    { grande: "#a8c4cc", pequena: "#d3e2e2", veia: "#5d7d88" },
};
export const glandColorsForType = type =>
  GLAND_TYPE_COLORS[type] || GLAND_TYPE_COLORS.sarcogena;
// Sem peça no estoque, a base é a sarcógena da paleta dele.
export const GLAND_3D_COLORS = GLAND_TYPE_COLORS.sarcogena;
export const GLAND_SHAPE = {
  raioGrande: 1.2,     // escala 1.2: mínimo que conecta nas pequenas
  raioPequena: 0.55,
  distancia: 1.15,     // pequenas até o centro da grande delas
  distanciaPartes: 1.2,
  pulso: 0.11,     // metade do inicial: crescimento contido (Ygor, 2026-12-28)
  periodoMs: 2000,     // 48 frames do Blender a 24fps
};
// Pulso tipo coração: só cresce a partir do tamanho mínimo e volta
// até ele, NUNCA encolhe abaixo (fator sempre >= 1), senão a grande
// desconecta das pontinhas e parece célula se dividindo.
export const glandPulseFactor = fase =>
  1 + GLAND_SHAPE.pulso * (0.5 + 0.5 * Math.sin(fase));
// Forma mostrada conforme o estoque: evoluída/hologênica mostra a
// de três partes (uma grande pra cada mutagênica que entrou nela),
// no desenho do top da melhor peça; senão, tendo mutagênica, a de
// duas partes; senão a apática (base). Tops (Ygor, 2026-12-28):
// Ômega três iguais em rodízio; Alfa dominante 40% maior no meio,
// com 8 pontinhas equidistantes nos cantos de um cubo, e as
// menores opostas a 180° uma da outra, com 3 pontinhas pra fora
// em crista cada;
// Beta três grandes numa FILA RETA no eixo da fila, sem
// deslocamento de profundidade (Ygor, 2026-12-28), pontinhas
// em triângulo no plano da fila, nas pontas uma pra cima e
// duas pra baixo, no meio invertido. A forma muda com a
// modificação dela (Ygor, 2026-12-28): ao gerar é esse
// primeiro jeito; quando a oferta de modificação vier e o
// jogador aceitar trocar o benefício, ela gira 90° — o
// triângulo vai pro plano perpendicular (forma
// "evoluida-beta-modificada", peça com betaModified), e as
// pontinhas das duas de fora viram vértices de um tetraedro
// apontando pra dentro da fila (sem pontinha virada pro
// meio), um pouquinho mais afastadas.
// pulsando
// rápido tipo vibrando
// (Ygor, 2026-12-28; antes era igual à Ômega). Sem top conhecido (só contagem, ou hologênica sem top
// gravado), cai na Ômega, que é o desenho genérico da evoluída.
export const GLAND_EVOLVED_FORMS = ["evoluida-alpha", "evoluida-beta",
  "evoluida-beta-modificada", "evoluida-omega"];
export const isBetaGlandForm = form =>
  form === "evoluida-beta" || form === "evoluida-beta-modificada";
export const isEvolvedGlandForm = form =>
  form === "evoluida" || GLAND_EVOLVED_FORMS.includes(form);
export function glandFormForCounts(glands) {
  const tem = q => Math.max(0, Number(glands?.[q]) || 0) > 0;
  if (tem("evoluida") || tem("hologenica")) return "evoluida-omega";
  return tem("mutagenica") ? "mutagenica" : "apatica";
}
// Melhor peça manda na forma: hologênica acima de evoluída; entre
// evoluídas, o maior top na ordem Alpha > Beta > Ômega. Hologênica
// ainda não grava top: se houver evoluída com top no estoque, usa
// esse top; senão Ômega.
const GLAND_TOP_RANK = { alpha: 3, beta: 2, omega: 1 };
export function glandBestForItems(items) {
  let bestQuality = 0, bestTop = null, bestModified = false, bestType = null;
  for (const gland of items || []) {
    const quality = gland?.quality === "hologenica" ? 4
      : gland?.quality === "evoluida" ? 3
      : gland?.quality === "mutagenica" ? 2
      : gland?.quality === "apatica" ? 1 : 0;
    if (quality > bestQuality) {
      bestQuality = quality;
      bestType = GLAND_TYPE_COLORS[gland?.type] ? gland.type : null;
    }
    if (gland?.quality === "evoluida" && GLAND_TOP_RANK[gland?.top]
        && (!bestTop || GLAND_TOP_RANK[gland.top] > GLAND_TOP_RANK[bestTop]
          // Entre Betas, a modificada manda na forma: é a que
          // já girou 90° ao trocar o benefício.
          || (gland.top === "beta" && bestTop === "beta"
            && gland.betaModified === true && !bestModified))) {
      bestTop = gland.top;
      // Save antigo sem o campo lê como não modificada.
      bestModified = gland.betaModified === true;
      if (GLAND_TYPE_COLORS[gland?.type]) bestType = gland.type;
    }
  }
  const form = bestQuality >= 3
    ? (bestTop === "beta" && bestModified
        ? "evoluida-beta-modificada" : `evoluida-${bestTop || "omega"}`)
    : bestQuality === 2 ? "mutagenica" : "apatica";
  return { form, type: bestType, quality: bestQuality, top: bestTop };
}
export const glandFormForItems = items => glandBestForItems(items).form;
// Alfa: a parte grande dá DOIS pulsos crescentes por ciclo, tipo
// coração (Ygor, 2026-12-28) — cresce, recua um pouco, cresce mais
// (segunda batida maior que a primeira), diminui e descansa no
// tamanho mínimo até o ciclo repetir. Envelope por trechos com
// suavização nas pontas, pra batida não ter quina.
// Igual ao script aprovado (glandula-alfa.py): ciclo de 72 frames
// a 24fps = 3s, duas batidas gaussianas — centros em 0,18 (força
// 0,55) e 0,42 (força 1), largura 0,09 — e descanso no mínimo.
export const ALFA_PERIODO_S = 3;
export function glandAlphaPulseFactor(t = 0) {
  const u = ((t % ALFA_PERIODO_S) + ALFA_PERIODO_S) % ALFA_PERIODO_S
    / ALFA_PERIODO_S;
  let batida = 0;
  for (const [centro, forca] of [[0.18, 0.55], [0.42, 1.0]]) {
    const d = Math.min(Math.abs(u - centro), 1 - Math.abs(u - centro));
    batida = Math.max(batida, forca * Math.exp(-((d / 0.09) ** 2)));
  }
  return 1 + GLAND_SHAPE.pulso * batida;
}
// Fator de pulso de cada parte no instante t (segundos), na ordem
// dos centros. É a mesma conta das bolinhas e do uPulse do shader,
// pra veia ficar ancorada na superfície enquanto a forma pulsa.
export function glandPulseFactors(form, t = 0) {
  const fase = 2 * Math.PI * t / (GLAND_SHAPE.periodoMs / 1000);
  if (form === "mutagenica")
    return [glandPulseFactor(fase), glandPulseFactor(fase + Math.PI), 1];
  if (form === "evoluida-alpha") {
    // Dominante com dois pulsos crescentes tipo coração; base 40%
    // maior garante que ela é a maior mesmo no descanso. Só a do
    // meio pulsa: as duas de fora não fazem nada, paradas no
    // tamanho mínimo (decisão final do Ygor, 2026-12-28).
    return [glandAlphaPulseFactor(t), 1, 1];
  }
  if (isBetaGlandForm(form)) {
    // Fluxo indo e voltando pela fila (Ygor, 2026-12-28): fecha
    // a primeira, a segunda abre, fecha, a terceira abre, fecha,
    // a do meio abre e volta — picos em 1, 2, 3, 2, 1, 2, 3...
    // (onda pingue-pongue). Ciclo de 4 batidas no ritmo rápido
    // de antes; a do meio bate duas vezes por ciclo, as pontas
    // uma. Cada pico é uma corcova suave a partir do mínimo.
    const passo = ((t * 16 / (GLAND_SHAPE.periodoMs / 1000)) % 4 + 4) % 4;
    const picos = [[0], [1, 3], [2]];
    return picos.map(centros => {
      let altura = 0;
      for (const centro of centros) {
        let d = Math.abs(passo - centro);
        d = Math.min(d, 4 - d);
        altura = Math.max(altura, Math.exp(-((d / 0.45) ** 2)));
      }
      return 1 + GLAND_SHAPE.pulso * altura;
    });
  }
  if (isEvolvedGlandForm(form)) // Ômega: rodízio de 120°
    return [0, 1, 2].map(i => glandPulseFactor(fase - i * 2 * Math.PI / 3));
  return [glandPulseFactor(fase), 1, 1];
}
// Centros das partes grandes de cada forma (espaço do Three).
// Ômega: triângulo deitado no plano XZ, lado distanciaPartes.
// Beta: três numa FILA RETA no eixo da fila, todas em z = 0,
// sem diagonal (correção do Ygor, 2026-12-28). Alfa:
// dominante NO MEIO e as duas menores a 180° uma da outra, uma
// de cada lado.
export function glandPartCenters(form) {
  if (form === "mutagenica") {
    const meia = GLAND_SHAPE.distanciaPartes / 2;
    return [[-meia, 0, 0], [meia, 0, 0]];
  }
  if (form === "evoluida-alpha") {
    // Menores mais perto da do meio: centros a ±1.1 (Ygor,
    // 2026-12-28), em vez dos ±1.2 das outras evoluídas.
    return [[0, 0, 0], [-1.1, 0, 0], [1.1, 0, 0]];
  }
  if (isBetaGlandForm(form)) {
    const d = GLAND_SHAPE.distanciaPartes;
    return [[-d, 0, 0], [0, 0, 0], [d, 0, 0]];
  }
  if (isEvolvedGlandForm(form)) {
    const r = GLAND_SHAPE.distanciaPartes / Math.sqrt(3);
    return [0, 1, 2].map(i => {
      const ang = Math.PI / 2 + i * 2 * Math.PI / 3;
      return [r * Math.cos(ang), 0, r * Math.sin(ang)];
    });
  }
  return [[0, 0, 0]];
}
const girarXBlender = ([x, y, z], graus) => {
  const a = graus * Math.PI / 180;
  return [x, y * Math.cos(a) - z * Math.sin(a),
    y * Math.sin(a) + z * Math.cos(a)];
};
// Blender (Z pra cima) -> Three (Y pra cima).
const blenderParaThree = ([x, y, z]) => [x, z, -y];
// Bolinhas da forma no instante t (segundos): posição, raio e papel
// (grande/pequena/ponte). As pequenas acompanham o pulso da grande
// delas, afastando e voltando junto, pra nunca desconectar.
export function glandBalls(form, t = 0) {
  const { raioGrande, raioPequena, distancia, distanciaPartes } = GLAND_SHAPE;
  const fase = 2 * Math.PI * t / (GLAND_SHAPE.periodoMs / 1000);
  const balls = [];
  const parte = (centro, direcoes, fator) => {
    balls.push({ x: centro[0], y: centro[1], z: centro[2],
      radius: raioGrande * fator, kind: "grande" });
    for (const d of direcoes) {
      const [x, y, z] = blenderParaThree(d);
      balls.push({ x: centro[0] + x * distancia * fator,
        y: centro[1] + y * distancia * fator,
        z: centro[2] + z * distancia * fator,
        radius: raioPequena, kind: "pequena" });
    }
  };
  const parteThree = (centro, direcoes, fator, escala = 1, escalaDistancia = escala, escalaPequena = 1) => {
    balls.push({ x: centro[0], y: centro[1], z: centro[2],
      radius: raioGrande * escala * fator, kind: "grande" });
    direcoes.forEach((d, k) => {
      balls.push({ x: centro[0] + d[0] * distancia * escalaDistancia * fator,
        y: centro[1] + d[1] * distancia * escalaDistancia * fator,
        z: centro[2] + d[2] * distancia * escalaDistancia * fator,
        radius: raioPequena * (Array.isArray(escalaPequena)
          ? escalaPequena[k] : escalaPequena), kind: "pequena" });
    });
  };
  if (isEvolvedGlandForm(form)) {
    // Evoluída: três grandes e pontezinha entre pares. O desenho
    // muda por top (Ygor, 2026-12-28): Ômega três iguais em
    // triângulo, 3 pontinhas por parte, pulso em rodízio de 120°;
    // Beta três numa fila reta, pontinhas equidistantes em
    // triângulo no plano da fila (pontas uma pra cima e duas
    // pra baixo, meio invertido), vibrando rápido; modificada,
    // o triângulo gira 90° pro plano perpendicular; Alfa
    // dominante 40% maior NO MEIO, com 8 pontinhas equidistantes
    // nos cantos de um cubo, e as menores opostas a 180°, com 3
    // pontinhas pra fora em crista cada e ponte só ligando cada
    // menor à do meio.
    const centros = glandPartCenters(form);
    const fatores = glandPulseFactors(form, t);
    const norm = v => { const l = Math.hypot(...v); return v.map(c => c / l); };
    centros.forEach((centro, i) => {
      const fora = norm([centro[0], 0, centro[2]]);
      const lado = [-fora[2], 0, fora[0]];
      const mistura = (a, b, c) => norm([
        fora[0] * a + lado[0] * b, c, fora[2] * a + lado[2] * b]);
      // Pontinhas em CRISTA pra fora (Ygor, 2026-12-28): fila na
      // profundidade (ao longo do lado da parte), a do meio mais
      // alta e as das pontas mais baixas, todas apontando pra fora
      // e pra cima — nada de pontinha solta pra trás ou pra baixo.
      // Na parte de cima a crista aponta pra cima; nas dos lados,
      // pro lado de cada uma (o "fora" de cada parte).
      const crista = () => [0.3, 0.75, 0.3].map((altura, k) =>
        mistura(0.85, (k - 1) * 0.6, altura));
      if (form === "evoluida-alpha" && i === 0) {
        // Dominante no meio com OITO pontinhas equidistantes, nos
        // cantos de um cubo (Ygor, 2026-12-28): direções
        // (±1, ±1, ±1) normalizadas, distância acompanhando os
        // 40% a mais dela pra pontinha aparecer e nunca
        // desconectar no pulso.
        const cubo = [];
        for (const sx of [-1, 1]) for (const sy of [-1, 1])
          for (const sz of [-1, 1]) cubo.push(norm([sx, sy, sz]));
        parteThree(centro, cubo, fatores[i], 1.4, 1.1); // script: distancia 1,1x, nao 1,4x
      } else if (form === "evoluida-alpha") {
        // Menores bem menores que a dominante (Ygor, 2026-12-28):
        // base 0.65x (raio 0.78). Das três pontinhas, a do meio
        // fica 0.75x o raio normal e as dos lados diminuem pra
        // 0.55x; as três mais perto da bola a que pertencem
        // (distância 0.65x a normal), senão desconectam. Três
        // pontinhas pra fora em crista, pro lado de cada uma:
        // fila na profundidade, a do meio mais alta e ângulo mais
        // afastado entre si (deslocamento lateral 0.95), pra não
        // formar duas patinhas pro lado.
        const sinal = Math.sign(centro[0]);
        // Script aprovado: direcao = para_fora*altura + lado*desloc
        // (Blender y=desloc -> Three z=-desloc), SEM componente pra
        // cima: crista deitada apontando pra fora, nao levantada.
        const cristaFora = [[-0.95, 0.92], [0, 1], [0.95, 0.92]]
          .map(([desloc, altura]) => norm([sinal * altura, 0, -desloc]));
        parteThree(centro, cristaFora, fatores[i], 0.65, 0.65,
          [0.55, 0.75, 0.55]);
      } else if (isBetaGlandForm(form)) {
        // Três pontinhas EQUIDISTANTES perto da bola delas
        // (distância 0.85x a normal), formando um TRIÂNGULO
        // (Ygor, 2026-12-28). Ao gerar, no plano da fila
        // (XY, z = 0 em relação à parte); modificada, cada
        // glândula gira 90° e o triângulo vai pro plano
        // perpendicular (ZY, x = 0). Nas pontas, uma pra
        // cima e duas pra baixo (triângulo apontando pra
        // cima); no meio, invertido, uma pra baixo e duas
        // pra cima.
        // Na modificada, as pontinhas das duas DE FORA deixam
        // de ser centralizadas nela (Ygor, 2026-12-28): viram
        // os vértices de um tetraedro apontando pra DENTRO da
        // fila — a ponta do tetraedro é a direção virada pro
        // meio, que fica sem pontinha, e as três ficam no
        // anel oposto (uma pra cima e duas pra baixo), mais
        // próximas da bolinha delas (distância 0.95).
        // A do meio continua como está.
        const sinalY = i === 1 ? -1 : 1;
        const lado = Math.sqrt(3) / 2;
        const girada = form === "evoluida-beta-modificada";
        if (girada && i !== 1) {
          const paraFora = Math.sign(centro[0]);
          const anel = Math.sqrt(8) / 3;
          const tetra = [90, 210, 330].map(graus => {
            const ang = graus * Math.PI / 180;
            return [paraFora / 3, anel * Math.sin(ang),
              anel * Math.cos(ang)];
          });
          parteThree(centro, tetra, fatores[i], 1, 0.95 / 1.15);
        } else {
          const trio = [
            [0, sinalY, 0],
            girada ? [0, -sinalY / 2, -lado] : [-lado, -sinalY / 2, 0],
            girada ? [0, -sinalY / 2, lado] : [lado, -sinalY / 2, 0],
          ];
          parteThree(centro, trio, fatores[i], 1, 0.85);
        }
      } else
        parteThree(centro, crista(), fatores[i]);
    });
    // Alfa: ponte só de cada menor pra do meio (nada ligando as
    // duas menores entre si, que estão opostas). Beta: ponte só
    // entre vizinhas da fila. Ômega: ponte entre cada par do
    // triângulo.
    const pares = form === "evoluida-alpha" ? [[0, 1], [0, 2]]
      : isBetaGlandForm(form) ? [[0, 1], [1, 2]]
      : [[0, 1], [1, 2], [2, 0]];
    for (const [ia, ib] of pares) {
      const a = centros[ia], b = centros[ib];
      balls.push({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2,
        z: (a[2] + b[2]) / 2,
        // Ponte da Alfa no script: raioPequena*1,4 (outras: 1,15).
        radius: raioPequena * (form === "evoluida-alpha" ? 1.4 : 1.15),
        kind: "ponte" });
    }
    return balls;
  }
  if (form !== "mutagenica") {
    // Apática: 4 pequenas nos vértices de um tetraedro regular,
    // equidistantes entre si.
    const s = 1 / Math.sqrt(3);
    parte([0, 0, 0],
      [[s, s, s], [s, -s, -s], [-s, s, -s], [-s, -s, s]],
      glandPulseFactor(fase));
    return balls;
  }
  // Mutagênica (Ygor, 2026-12-28): duas grandes lado a lado,
  // 4 pontinhas pra cima apontando nas diagonais (2 por grande,
  // pra fora/frente e pra fora/trás) e 2 pra baixo, uma embaixo
  // de cada grande apontando direto pra baixo. Vale pra todos
  // os tipos; a cor é que muda.
  const meia = distanciaPartes / 2;
  const norm = v => { const l = Math.hypot(...v); return v.map(c => c / l); };
  const dirsDaParte = sinal => [
    [0, -1, 0],
    norm([sinal * 0.55, 0.65, 0.55]),
    norm([sinal * 0.55, 0.65, -0.55]),
  ];
  // Pulso alternado: uma fecha enquanto a outra abre, sempre
  // acima do tamanho mínimo.
  // Grandes maiores (1,45 em vez de 1,2; Ygor, 2026-12-28),
  // distância das pontinhas mantida (escalaDistancia 1).
  parteThree([-meia, 0, 0], dirsDaParte(-1), glandPulseFactor(fase), 1.45 / 1.2, 1);
  parteThree([meia, 0, 0], dirsDaParte(1), glandPulseFactor(fase + Math.PI), 1.45 / 1.2, 1);
  balls.push({ x: 0, y: 0, z: 0, radius: raioPequena * 1.15, kind: "ponte" });
  return balls;
}

const PALETTE = ["#865CD2", "#3E3E46", "#696F86", "#9DA4C4", "#C1C1D8"];

let THREE = null, GLTFLoader = null, renderer = null, scene = null, camera = null;
let current = null; // {container, model, mode, raf, token}
const modelCache = new Map();

async function ensureThree() {
  if (THREE) return;
  THREE = await import("three");
  ({ GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js"));
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  scene.add(new THREE.AmbientLight(0xffffff, 0.8));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(3, 5, 2);
  scene.add(sun);
}

async function loadModel(id) {
  if (!modelCache.has(id)) {
    modelCache.set(id, new Promise((resolve, reject) => {
      new GLTFLoader().load(`sprites/gun/${id}.glb`, gltf => {
        const model = gltf.scene;
        model.traverse(obj => {
          if (!obj.isMesh) return;
          const uv = obj.geometry.attributes.uv;
          const pos = obj.geometry.attributes.position;
          const colors = new Float32Array(pos.count * 3);
          for (let i = 0; i < pos.count; i++) {
            const col = uv ? Math.min(4, Math.floor(uv.getX(i) * 5)) : 3;
            const c = new THREE.Color(PALETTE[col]);
            colors.set([c.r, c.g, c.b], i * 3);
          }
          obj.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
          obj.userData.colorMaterial = new THREE.MeshLambertMaterial({
            vertexColors: true, flatShading: true });
          // Blueprint: arestas reais do modelo, linhas brancas.
          const edges = new THREE.LineSegments(
            new THREE.EdgesGeometry(obj.geometry, 24),
            new THREE.LineBasicMaterial({ color: 0xf0f8ff }));
          edges.userData.isBlueprintEdges = true;
          obj.add(edges);
        });
        const box = new THREE.Box3().setFromObject(model);
        model.position.sub(box.getCenter(new THREE.Vector3()));
        const size = box.getSize(new THREE.Vector3());
        model.userData.radius = Math.max(size.x, size.y, size.z) / 2 || 1;
        resolve(model);
      }, undefined, reject);
    }));
  }
  return modelCache.get(id);
}

export function unmountWeapon3D() {
  if (!current) return;
  cancelAnimationFrame(current.raf);
  if (current.model) {
    scene?.remove(current.model);
    current.dispose?.();
  }
  renderer?.domElement.remove();
  current = null;
}
// Fechar o Biolaboratório para só a glândula (se uma arma estiver
// montada em outro lugar, ela não é problema daqui).
export function unmountGland3D() {
  if (current?.kind === "gland") unmountWeapon3D();
}
export const gland3DMounted = () => current?.kind === "gland";

// mode: "blueprint" (de lado, linhas brancas, parado) ou
//       "spin" (colorida girando). onFail: fallback pro sprite.
export async function mountWeapon3D(container, def, mode, onFail, blueprintColor = null, opts = {}) {
  if (!hasWeapon3D(def) || !container) { onFail?.(); return; }
  const token = {};
  unmountWeapon3D();
  current = { container, model: null, mode, kind: "weapon", raf: 0, token, blueprintColor, snapshot: !!opts.snapshot };
  try {
    await ensureThree();
    const model = await loadModel(weapon3DModelId(def));
    if (current?.token !== token || !container.isConnected) return;
    current.model = model;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    const blueprint = mode === "blueprint";
    model.traverse(obj => {
      if (obj.isMesh) {
        obj.material = blueprint
          ? new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true })
          : obj.userData.colorMaterial;
      }
      if (obj.userData.isBlueprintEdges) {
        obj.visible = blueprint;
        if (blueprint && current.blueprintColor)
          obj.material = new THREE.LineBasicMaterial({ color: current.blueprintColor });
      }
    });
    model.rotation.set(0, 0, 0);
    scene.add(model);
    const canvas = renderer.domElement;
    canvas.className = "weapon-3d-canvas";
    container.replaceChildren(canvas);
    const resize = () => {
      const w = container.clientWidth || 300, h = container.clientHeight || 200;
      renderer.setSize(w, h, false);
      const aspect = w / h, r = model.userData.radius * 1.15;
      camera.left = -r * aspect; camera.right = r * aspect;
      camera.top = r; camera.bottom = -r;
      camera.updateProjectionMatrix();
    };
    resize();
    let az = Math.PI / 4;
    const frame = () => {
      if (current?.token !== token) return;
      if (blueprint) {
        // De lado, como deitada na mesa: elevação 0, vista lateral.
        camera.position.set(10, 0, 0);
      } else {
        az += 0.015;
        const el = 35.26 * Math.PI / 180;
        camera.position.set(
          10 * Math.cos(el) * Math.sin(az),
          10 * Math.sin(el),
          10 * Math.cos(el) * Math.cos(az));
      }
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      if (!blueprint) current.raf = requestAnimationFrame(frame);
    };
    frame();
    if (blueprint) requestAnimationFrame(() => { resize(); frame(); });
  } catch (error) {
    console.warn("weapon-3d: fallback pro sprite", def.id, error);
    if (current?.token === token) { unmountWeapon3D(); onFail?.(); }
  }
}


// Glândula girando e pulsando no palco do Biolaboratório, no mesmo
// renderer/canvas das armas. A forma é um campo de metaballs de
// verdade (união suave das esferas dos scripts do Blender) avaliado
// por raymarching num quad: funde organicamente como no Blender,
// com a grande de uma cor e as pontinhas de outra (a cor de cada
// ponto é a do grupo que domina ali), sem arquivo externo e sem
// malha pra recalcular a cada frame no celular.
const GLAND_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;
const GLAND_FRAGMENT = `
  precision highp float;
  varying vec2 vUv;
  uniform vec4 uBalls[19];   // xyz = centro já girado, w = raio
  uniform float uKind[19];   // 0 = grande/ponte, 1 = pequena
  uniform int uCount;
  uniform float uAspect;
  uniform float uExtent;    // meia-altura visível, em unidades da forma
  uniform vec3 uColorGrande;
  uniform vec3 uColorPequena;
  uniform vec3 uColorVeia;
  uniform vec3 uColorEscura; // tecido fundo (manchas)
  uniform vec3 uColorClara;  // tecido claro (manchas/brilho)
  uniform mat3 uInvRot;  // volta o ponto pro espaço da forma (veia grudada)
  uniform vec3 uPulse;      // fator do pulso de cada parte (até 3)
  uniform vec3 uCentros[3]; // centro de cada parte, espaço da forma
  uniform int uPartes;      // 1 apática, 2 mutagênica, 3 evoluída
  float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }
  // Distância ao campo, separada por grupo de cor.
  vec2 field(vec3 p) {
    float dGrande = 1e5;
    float dPequena = 1e5;
    for (int i = 0; i < 19; i++) {
      if (i >= uCount) break;
      float d = length(p - uBalls[i].xyz) - uBalls[i].w;
      if (uKind[i] < 0.5) dGrande = smin(dGrande, d, 0.45);
      else dPequena = smin(dPequena, d, 0.45);
    }
    return vec2(dGrande, dPequena);
  }
  float sdf(vec3 p) {
    vec2 d = field(p);
    return smin(d.x, d.y, 0.45);
  }
  vec3 normal(vec3 p) {
    float e = 0.012;
    vec2 k = vec2(1.0, -1.0);
    return normalize(
      k.xyy * sdf(p + k.xyy * e) + k.yyx * sdf(p + k.yyx * e) +
      k.yxy * sdf(p + k.yxy * e) + k.xxx * sdf(p + k.xxx * e));
  }
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  vec3 hash3(vec3 p) {
    return vec3(hash(p), hash(p + 19.19), hash(p + 47.47));
  }
  float ruido(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
          mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
          mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  float fbm(vec3 p) {
    return ruido(p) * 0.65 + ruido(p * 2.3 + 13.1) * 0.35;
  }
  // Comprimento da veia (a "Color Ramp" do Ygor): ruído em escala
  // grande com rampa suave decide onde a veia chega e onde some na
  // base, em trechos, em vez de rede uniforme cobrindo tudo.
  float comprimentoVeia(vec3 p, float mixPequena) {
    float campo = fbm(p * 0.85 + vec3(4.7, 9.2, 1.3));
    float limiar = mix(0.34, 0.48, mixPequena);
    return smoothstep(limiar, limiar + 0.24, campo);
  }
  // Veia ramificada: distância até a borda da célula de Voronoi
  // (F2-F1 perto de zero) diz pra onde ela vai; as coordenadas são
  // distorcidas por ruído em duas oitavas (domain warp) antes do
  // Voronoi, pra entortar e ramificar como raiz/árvore em vez de
  // favo anguloso. 1 = veia cheia, 0 = sem veia.
  float veias(vec3 p, float escala) {
    vec3 warp = vec3(fbm(p * 1.35), fbm(p * 1.35 + 31.7),
                     fbm(p * 1.35 + 57.3)) - 0.5;
    vec3 warpFino = vec3(ruido(p * 3.1 + 7.7), ruido(p * 3.1 + 23.9),
                         ruido(p * 3.1 + 41.3)) - 0.5;
    vec3 q = p * escala + warp * 1.35 + warpFino * 0.35;
    vec3 celula = floor(q);
    float f1 = 8.0;
    float f2 = 8.0;
    for (int x = -1; x <= 1; x++)
    for (int y = -1; y <= 1; y++)
    for (int z = -1; z <= 1; z++) {
      vec3 g = vec3(float(x), float(y), float(z));
      vec3 ponto = g + hash3(celula + g);
      float d = length(ponto - fract(q));
      if (d < f1) { f2 = f1; f1 = d; }
      else if (d < f2) { f2 = d; }
    }
    float borda = f2 - f1;
    float grossa = smoothstep(0.16, 0.015, borda);
    float fina = smoothstep(0.42, 0.05, borda) * 0.35;
    return clamp(grossa + fina, 0.0, 1.0);
  }
  void main() {
    vec2 xy = vec2((vUv.x * 2.0 - 1.0) * uAspect, vUv.y * 2.0 - 1.0) * uExtent;
    vec3 ro = vec3(xy, 7.0);
    vec3 rd = vec3(0.0, 0.0, -1.0);
    float t = 0.0;
    float hit = -1.0;
    for (int i = 0; i < 56; i++) {
      vec3 p = ro + rd * t;
      float d = sdf(p);
      if (d < 0.004) { hit = t; break; }
      t += max(d * 0.85, 0.015);
      if (t > 14.0) break;
    }
    if (hit < 0.0) discard;
    vec3 p = ro + rd * hit;
    vec3 n = normal(p);
    vec2 d = field(p);
    // Cor do grupo dominante no ponto, com transição curta no pescoço.
    float mixPequena = smoothstep(-0.10, 0.10, d.x - d.y);
    vec3 base = mix(uColorGrande, uColorPequena, mixPequena);
    // Veias no espaço da forma (giram junto, sem nadar na superfície):
    // mais densas e fortes na grande, espaçadas nas pontinhas. O ponto
    // é desfeito do pulso em volta do centro da parte dele, então a
    // veia fica ancorada no mesmo lugar da superfície enquanto a
    // forma cresce e volta (sem isso ela nadava pelo desenho).
    vec3 localBruto = uInvRot * p;
    // Parte dona do ponto por peso suave da distância aos centros:
    // perto de uma grande vale o pulso dela; nas pontes o peso
    // mistura as vizinhas sem costura no desenho da veia.
    float somaPeso = 0.0;
    float fatorPulso = 0.0;
    vec3 centroParte = vec3(0.0);
    for (int i = 0; i < 3; i++) {
      if (i >= uPartes) break;
      vec3 delta = localBruto - uCentros[i];
      float peso = 1.0 / (0.25 + dot(delta, delta));
      somaPeso += peso;
      fatorPulso += peso * uPulse[i];
      centroParte += peso * uCentros[i];
    }
    fatorPulso /= somaPeso;
    centroParte /= somaPeso;
    vec3 local = centroParte + (localBruto - centroParte) / fatorPulso;
    // ===== Material em camadas (Ygor 2026-12-28) =====
    // Camada 1: base de órgão na cor do tipo (uColorGrande/Pequena).
    // Camada 2: manchas/variação de tecido — fbm em duas escalas
    // mistura tecido fundo e tecido claro sobre a base, com
    // granulação fina, pra não ler cor chapada nem branca.
    float mancha = fbm(local * 1.6 + 3.1);
    float manchaFina = ruido(local * 7.0 + 11.7);
    vec3 tecido = mix(uColorEscura, uColorClara,
      smoothstep(0.25, 0.8, mancha));
    base = mix(base, tecido, 0.55);
    base *= 0.92 + 0.16 * manchaFina;
    // Camada 3: veias em raiz por cima, pulsando junto com a forma:
    // no pico do pulso elas engrossam e escurecem (sangue passando),
    // no repouso afinam de volta.
    float pulso01 = clamp((fatorPulso - 1.0) / 0.11, 0.0, 1.0);
    float escalaVeia = mix(2.5, 1.75, mixPequena);
    float forcaVeia = mix(0.92, 0.62, mixPequena) * (0.82 + 0.30 * pulso01);
    float veia = veias(local, escalaVeia) * forcaVeia
      * comprimentoVeia(local, mixPequena);
    vec3 corVeia = uColorVeia * (0.85 + 0.35 * pulso01);
    base = mix(base, corVeia, clamp(veia, 0.0, 1.0));
    // Camada 4: luz de tecido vivo — difusa com wrap (translucidez),
    // contraluz avermelhada atravessando a borda, brilho úmido
    // especular e véu de umidade na silhueta. Normal levemente
    // perturbada por ruído fino: superfície orgânica, não esfera lisa.
    vec3 nOrg = normalize(n + 0.10 * vec3(
      ruido(local * 6.0) - 0.5,
      ruido(local * 6.0 + 19.1) - 0.5,
      ruido(local * 6.0 + 37.7) - 0.5));
    vec3 luz = normalize(vec3(-0.45, 0.75, 0.65));
    float difusa = clamp((dot(nOrg, luz) + 0.55) / 1.55, 0.0, 1.0);
    vec3 vista = vec3(0.0, 0.0, 1.0);
    float atraves = pow(clamp(dot(vista, -luz) * 0.5 + 0.5, 0.0, 1.0), 3.0)
      * pow(1.0 - max(dot(nOrg, vista), 0.0), 2.0);
    float brilhoUmido = pow(max(dot(reflect(-luz, nOrg), vista), 0.0), 90.0);
    float veu = pow(1.0 - max(dot(nOrg, vista), 0.0), 3.0);
    vec3 cor = base * (0.38 + 0.74 * difusa)
      + atraves * uColorClara * 0.35
      + brilhoUmido * mix(vec3(1.0), uColorClara, 0.45) * 0.55
      + veu * uColorClara * 0.22;
    gl_FragColor = vec4(cor, 1.0);
  }`;

export async function mountGland3D(container, form, onFail, type = null) {
  if (!container) { onFail?.(); return; }
  const token = {};
  unmountWeapon3D();
  current = { container, model: null, mode: "gland", kind: "gland",
    form: form === "mutagenica" || isEvolvedGlandForm(form)
      ? (form === "evoluida" ? "evoluida-omega" : form) : "apatica",
    raf: 0, token };
  try {
    await ensureThree();
    if (current?.token !== token || !container.isConnected) return;
    const cores = glandColorsForType(type);
    const uniforms = {
      uBalls: { value: Array.from({ length: 19 }, () => new THREE.Vector4()) },
      uKind: { value: new Array(19).fill(0) },
      uCount: { value: 0 },
      uAspect: { value: 1 },
      uExtent: { value: 2.2 },
      uColorGrande: { value: new THREE.Color(cores.grande) },
      uColorPequena: { value: new THREE.Color(cores.pequena) },
      uColorVeia: { value: new THREE.Color(cores.veia) },
      // Manchas de tecido derivadas da cor do tipo: fundo escuro
      // avermelhado e claro rosado, sem sair da família da cor.
      uColorEscura: { value: new THREE.Color(cores.grande)
        .multiplyScalar(0.55).lerp(new THREE.Color("#4a1418"), 0.35) },
      uColorClara: { value: new THREE.Color(cores.pequena)
        .lerp(new THREE.Color("#e8b4a6"), 0.35) },
      uInvRot: { value: new THREE.Matrix3() },
      uPulse: { value: new THREE.Vector3(1, 1, 1) },
      uCentros: { value: [0, 1, 2].map(i => {
        const c = glandPartCenters(current.form)[i] || [0, 0, 0];
        return new THREE.Vector3(c[0], c[1], c[2]);
      }) },
      uPartes: { value: glandPartCenters(current.form).length },
    };
    const material = new THREE.ShaderMaterial({
      vertexShader: GLAND_VERTEX, fragmentShader: GLAND_FRAGMENT,
      uniforms, transparent: true, depthTest: false, depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    current.model = quad;
    current.dispose = () => { quad.geometry.dispose(); material.dispose(); };
    scene.add(quad);
    // Raymarching por pixel: resolução modesta pro celular.
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    const canvas = renderer.domElement;
    canvas.className = "weapon-3d-canvas gland-3d-canvas";
    container.replaceChildren(canvas);
    let lastW = 0, lastH = 0;
    const resize = () => {
      const w = container.clientWidth || 300, h = container.clientHeight || 220;
      if (w === lastW && h === lastH) return;
      lastW = w; lastH = h;
      renderer.setSize(w, h, false);
      const aspect = w / h;
      uniforms.uAspect.value = aspect;
      // Cabe a forma inteira: mutagênica é mais larga que alta;
      // Ômega triângulo deitado; Beta fila reta, larga;
      // Alfa deitada e larga, dominante no meio e menores
      // opostas dos lados.
      const evoluida = isEvolvedGlandForm(current.form);
      const meiaLargura = isBetaGlandForm(current.form) ? 2.8
        : current.form === "evoluida-alpha" ? 2.6
        : evoluida ? 2.35
        : current.form === "mutagenica" ? 2.45 : 2.05;
      const meiaAltura = isBetaGlandForm(current.form) ? 1.9
        : current.form === "evoluida-alpha" ? 2.2
        : evoluida ? 2.2
        : current.form === "mutagenica" ? 1.95 : 2.05;
      uniforms.uExtent.value = Math.max(meiaAltura, meiaLargura / aspect);
      camera.left = -aspect; camera.right = aspect;
      camera.top = 1; camera.bottom = -1;
      camera.position.set(0, 0, 10);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
    };
    const start = performance.now();
    const frame = now => {
      if (current?.token !== token) return;
      if (!container.isConnected) { unmountGland3D(); return; }
      resize();
      const t = (now - start) / 1000;
      const balls = glandBalls(current.form, t);
      // Gira devagar, como a arma do arsenal, com leve inclinação.
      const az = t * 0.55, tilt = 0.42;
      const ca = Math.cos(az), sa = Math.sin(az);
      const ct = Math.cos(tilt), st = Math.sin(tilt);
      balls.forEach((ball, i) => {
        const x = ball.x * ca + ball.z * sa;
        const z0 = -ball.x * sa + ball.z * ca;
        const y = ball.y * ct - z0 * st;
        const z = ball.y * st + z0 * ct;
        uniforms.uBalls.value[i].set(x, y, z, ball.radius);
        uniforms.uKind.value[i] = ball.kind === "pequena" ? 1 : 0;
      });
      uniforms.uCount.value = balls.length;
      // Pulso por parte na mesma conta das bolinhas (rodízio,
      // dominante, vibração da Beta...), pra veia ancorar.
      const fatoresPulso = glandPulseFactors(current.form, t);
      uniforms.uPulse.value.set(...fatoresPulso);
      // Rotação aplicada às bolinhas, transposta = inversa dela:
      // o shader usa pra desenhar as veias grudadas na forma.
      uniforms.uInvRot.value.set(
        ca, sa * st, -sa * ct,
        0, ct, st,
        sa, -ca * st, ca * ct);
      renderer.render(scene, camera);
      current.raf = requestAnimationFrame(frame);
    };
    current.raf = requestAnimationFrame(frame);
  } catch (error) {
    console.warn("gland-3d: fallback pro emoji", error);
    if (current?.token === token) { unmountWeapon3D(); onFail?.(); }
  }
}

// Diagrama em linhas brancas de TODAS as armas (Ygor 2026-12-28):
// um renderer só não monta a lista inteira, então cada diagrama é
// renderizado uma vez, capturado como imagem e reaproveitado —
// Dispersor Eco, Gatling, Laser Lance e todas as outras mostram o
// desenho igual à Magnum. Fila sequencial pra não brigar pelo
// renderer com a arma girando/glândula.
const blueprintCache = new Map();
let blueprintQueue = Promise.resolve();
export function weaponBlueprintImage(def, color = null) {
  return weaponSnapshotImage(def, "blueprint", color);
}
// Foto colorida da arma (cofre: todas nas cores delas, Ygor
// 2026-12-28) — mesmo cache/fila do diagrama.
export function weaponColorImage(def) {
  return weaponSnapshotImage(def, "spin", null);
}
function weaponSnapshotImage(def, mode, color) {
  const id = weapon3DModelId(def);
  if (!id) return Promise.resolve(null);
  const cacheKey = `${mode}|${id}` + (color ? `|${color}` : "");
  if (blueprintCache.has(cacheKey)) return blueprintCache.get(cacheKey);
  const job = blueprintQueue.then(async () => {
    const holder = document.createElement("div");
    holder.style.cssText = "position:fixed;left:-9999px;top:0;width:600px;height:340px";
    document.body.appendChild(holder);
    try {
      // Foto de bastidor nao rouba o renderer de quem esta na tela
      // (cristal da lapidacao, glandula, arma girando): espera liberar.
      while (current && !current.snapshot && current.container?.isConnected
        && (current.kind === "crystal" || current.kind === "gland"))
        await new Promise(r => setTimeout(r, 400));
      const token = await mountWeapon3D(holder, def, mode, () => {}, color,
        { snapshot: true });
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const canvas = holder.querySelector("canvas");
      return canvas ? canvas.toDataURL("image/png") : null;
    } catch { return null; }
    finally {
      if (current?.snapshot) unmountWeapon3D();
      holder.remove();
    }
  });
  blueprintCache.set(cacheKey, job);
  blueprintQueue = job.then(() => {}, () => {});
  return job;
}

// Cristal 3D da lapidação (forma aprovada pelo Ygor no Blender,
// 2026-12-28; script cristais-todos.py): prisma 4 lados primárias,
// 5 secundárias, 6 variantes; áspero irregular fosco; perfeito
// faces alinhadas; rutilado anel de baixo girado metade da face,
// meio de triângulos e fios metálicos internos; polido (qualquer
// qualidade) = pupila de gato. Semitransparente, girando no palco
// do detalhe. A grade segue 2D leve.
export const CRYSTAL_3D_SIDES = { primaria: 4, secundaria: 5, variante: 6 };
export const CRYSTAL_3D_METAL = {
  primaria: "#b87333",   // cobre
  secundaria: "#aeb6c2", // prata acinzentada
  variante: "#d4a017",   // dourado
};
export function crystal3DSpec(group, quality, polished = false) {
  return {
    sides: CRYSTAL_3D_SIDES[group] || 4,
    metal: CRYSTAL_3D_METAL[group] || CRYSTAL_3D_METAL.primaria,
    irregular: quality === "aspero" && !polished,
    twisted: quality === "rutilado",
    threads: quality === "rutilado",
    polished: !!polished,
    alpha: quality === "aspero" && !polished ? 0.70 : 0.45,
    roughness: quality === "aspero" && !polished ? 0.85 : 0.08,
  };
}
export function unmountCrystal3D() {
  if (current?.kind === "crystal") unmountWeapon3D();
}

function crystalGeometry(spec, seedText) {
  let seed = 2166136261;
  for (const ch of String(seedText || "cristal"))
    seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  const rng = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822519);
    seed ^= seed >>> 13;
    return ((seed >>> 0) % 10000) / 10000;
  };
  const positions = [];
  const tri = (a, b, c) => positions.push(...a, ...b, ...c);
  const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  if (spec.polished) {
    // Pupila de gato: lente vertical pontuda, barriga no meio,
    // fina de frente pra trás.
    const seg = 24, altura = 1.08, aneis = [];
    for (let passo = 1; passo < 8; passo++) {
      const f = passo / 8, perfil = Math.sin(f * Math.PI) ** 0.65;
      const anel = [];
      for (let i = 0; i < seg; i++) {
        const ang = i * 2 * Math.PI / seg;
        anel.push([Math.cos(ang) * 0.52 * perfil,
          Math.sin(ang) * 0.52 * 0.55 * perfil, -altura + 2 * altura * f]);
      }
      aneis.push(anel);
    }
    for (let k = 0; k < aneis.length - 1; k++)
      for (let i = 0; i < seg; i++) {
        const j = (i + 1) % seg;
        quad(aneis[k][i], aneis[k][j], aneis[k + 1][j], aneis[k + 1][i]);
      }
    const topo = [0, 0, altura], base = [0, 0, -altura];
    const ultimo = aneis[aneis.length - 1];
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      tri(ultimo[j], ultimo[i], topo);
      tri(aneis[0][i], aneis[0][j], base);
    }
  } else {
    const lados = spec.sides, raio = 0.52, meia = 0.525, ponta = 0.55;
    const giro = Math.PI / lados;
    const jitter = () => spec.irregular ? (rng() - 0.5) * 0.2 : 0;
    const cima = [], baixo = [];
    for (let i = 0; i < lados; i++) {
      const ang = giro + i * 2 * Math.PI / lados;
      cima.push([Math.cos(ang) * raio + jitter(), Math.sin(ang) * raio + jitter(), meia + jitter()]);
      const angB = ang + (spec.twisted ? Math.PI / lados : 0);
      baixo.push([Math.cos(angB) * raio + jitter(), Math.sin(angB) * raio + jitter(), -meia + jitter()]);
    }
    const pc = [jitter(), jitter(), meia + ponta + jitter()];
    const pb = [jitter(), jitter(), -meia - ponta + jitter()];
    for (let i = 0; i < lados; i++) {
      const j = (i + 1) % lados;
      if (spec.twisted) { tri(cima[i], cima[j], baixo[i]); tri(cima[j], baixo[j], baixo[i]); }
      else quad(cima[i], cima[j], baixo[j], baixo[i]);
      tri(cima[j], cima[i], pc);
      tri(baixo[i], baixo[j], pb);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  // Eixo do Blender (Z pra cima) -> tela (Y pra cima).
  geo.rotateX(-Math.PI / 2);
  return { geo, rng };
}

export async function mountCrystal3D(container, crystal, color, onFail) {
  if (!container || !crystal || !color) { onFail?.(); return; }
  const token = {};
  unmountWeapon3D();
  current = { container, model: null, mode: "crystal", kind: "crystal", raf: 0, token };
  try {
    await ensureThree();
    if (current?.token !== token || !container.isConnected) return;
    const spec = crystal3DSpec(color.group, crystal.quality, crystal.polished);
    const group = new THREE.Group();
    const { geo, rng } = crystalGeometry(spec, crystal.uid);
    const material = new THREE.MeshStandardMaterial({
      color: color.hex, transparent: true, opacity: spec.alpha,
      roughness: spec.roughness, metalness: 0.05,
      emissive: color.hex, emissiveIntensity: 0.38,
      flatShading: !spec.polished, depthWrite: false, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, material);
    mesh.renderOrder = 2;
    group.add(mesh);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo, 18),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }));
    edges.renderOrder = 3;
    group.add(edges);
    let threadGeo = null, threadMat = null;
    if (spec.threads) {
      const pts = [];
      for (let k = 0; k < 14; k++) {
        const cx = (rng() - 0.5) * 0.1, cz = (rng() - 0.5) * 0.1;
        const cy = (rng() - 0.5) * 0.64;
        const dx = (rng() - 0.5) * 0.3, dz = (rng() - 0.5) * 0.3;
        const dy = 0.42;
        pts.push(cx - dx, cy - dy, cz - dz, cx + dx, cy + dy, cz + dz);
      }
      threadGeo = new THREE.BufferGeometry();
      threadGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      threadMat = new THREE.LineBasicMaterial({ color: spec.metal, transparent: true, opacity: 0.95 });
      const threads = new THREE.LineSegments(threadGeo, threadMat);
      threads.renderOrder = 1;
      group.add(threads);
    }
    current.model = group;
    current.dispose = () => {
      geo.dispose(); material.dispose();
      edges.geometry.dispose(); edges.material.dispose();
      threadGeo?.dispose(); threadMat?.dispose();
    };
    scene.add(group);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    const canvas = renderer.domElement;
    canvas.className = "weapon-3d-canvas crystal-3d-canvas";
    canvas.setAttribute("aria-hidden", "true");
    container.replaceChildren(canvas);
    const resize = () => {
      const w = container.clientWidth || 190, h = container.clientHeight || 240;
      renderer.setSize(w, h, false);
      const aspect = w / h, r = 1.32;
      camera.left = -r * aspect; camera.right = r * aspect;
      camera.top = r; camera.bottom = -r;
      camera.position.set(0, 0.6, 10);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
    };
    resize();
    const start = performance.now();
    const frame = now => {
      if (current?.token !== token) return;
      if (!container.isConnected) { unmountCrystal3D(); return; }
      resize();
      const t = (now - start) / 1000;
      group.rotation.y = t * 0.7;
      group.rotation.x = 0.14;
      group.position.y = Math.sin(t * 1.7) * 0.05;
      renderer.render(scene, camera);
      current.raf = requestAnimationFrame(frame);
    };
    current.raf = requestAnimationFrame(frame);
  } catch (error) {
    console.warn("crystal-3d: fallback pro desenho", error);
    if (current?.token === token) { unmountWeapon3D(); onFail?.(); }
  }
}

import { ISO, FISH, MW, PW } from "./config.js";

export function createRenderer({ canvas, ctx, getCam, getZoom, img }) {
  if (!canvas || !ctx) throw new Error("renderer-game.js: canvas e ctx são obrigatórios");

  const TILE_VARIANTS = new Map();
  const TILE_VARIANTS_MAX = 64;

  // ===================== helpers de coordenadas =====================
  function w2s(x, y, z = 0) {
    const cam = getCam();
    const zoom = getZoom();
    return {
      x: ((x - y) - (cam.x - cam.y)) * ISO.W / 2 * zoom + canvas.width / 2,
      y: ((x + y) - (cam.x + cam.y)) * ISO.H / 2 * zoom - z * ISO.Z * zoom + canvas.height / 2
    };
  }

  function ws(x, y, z = 0) {
    const map = getMap();
    return w2s(x, y, z + (map?.gz ? map.gz(x, y) : 0));
  }

  function dk(x, y) {
    const map = getMap();
    return Math.floor(x) + Math.floor(y) + 1 + ((map?.gz ? map.gz(x, y) : 0) + 0.5) * 0.01;
  }

  // ===================== primitivas =====================
  function offscreen(point) {
    return point.x < -300 || point.x > canvas.width + 300 || point.y < -400 || point.y > canvas.height + 400;
  }

  function diamond(x, y, width, height, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x, y - height / 2);
    ctx.lineTo(x + width / 2, y);
    ctx.lineTo(x, y + height / 2);
    ctx.lineTo(x - width / 2, y);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function ell(x, y, radius, fill, z = 0) {
    const point = ws(x, y, z);
    const zoom = getZoom();
    ctx.beginPath();
    ctx.ellipse(point.x, point.y, radius * ISO.W / 2 * zoom * 1.41, radius * ISO.H / 2 * zoom * 1.41, 0, 0, 6.29);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function bar(x, y, fraction, color) {
    ctx.fillStyle = "#0008";
    ctx.fillRect(x - 20, y, 40, 5);
    ctx.fillStyle = color;
    ctx.fillRect(x - 20, y, 40 * Math.max(0, Math.min(1, fraction)), 5);
  }

  // ===================== tiles =====================
  function getTileVariant(path, layer, image) {
    const zoom = getZoom();
    const key = `${path}|${layer}|${zoom.toFixed(3)}`;
    if (TILE_VARIANTS.has(key)) {
      const cached = TILE_VARIANTS.get(key);
      TILE_VARIANTS.delete(key);
      TILE_VARIANTS.set(key, cached);
      return cached;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(256 * zoom));
    canvas.height = Math.max(1, Math.ceil(352 * zoom));
    const tileContext = canvas.getContext("2d");
    if (!tileContext) return image;
    const hue = -Math.min(48, Math.max(0, layer) * 12);
    tileContext.filter = hue ? `hue-rotate(${hue}deg) saturate(1.15)` : "none";
    tileContext.drawImage(image, 0, 0, canvas.width, canvas.height);
    tileContext.filter = "none";
    TILE_VARIANTS.set(key, canvas);
    if (TILE_VARIANTS.size > TILE_VARIANTS_MAX) TILE_VARIANTS.delete(TILE_VARIANTS.keys().next().value);
    return canvas;
  }

  function drawTile(tile, gx, gy, z, alpha) {
    const point = w2s(gx + 0.5, gy + 0.5, z);
    if (offscreen(point)) return;
    const path = `sprites/tiles/${tile.base}_${tile.dir}.png`;
    const image = img(path);
    const height = ISO.H * getZoom();
    const layer = Math.max(0, Number(z) || 0);
    const previousAlpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha;
    if (image) {
      const variant = getTileVariant(path, layer, image);
      const zoom = getZoom();
      const width = 256 * zoom, spriteHeight = 352 * zoom;
      ctx.drawImage(variant, point.x - width / 2,
        point.y + height / 2 + ISO.OFF * zoom - spriteHeight, width, spriteHeight);
    } else {
      diamond(point.x, point.y, ISO.W * getZoom(), height, layer > 0 ? "#8a7545" : "#2f5d3a", "#0003");
    }
    ctx.globalAlpha = previousAlpha;
  }

  // ===================== entidades =====================
  function drawBarge(barge) {
    const point = ws(barge.x, barge.y);
    const zoom = getZoom();
    const lift = 2.5 * ISO.Z * zoom;

    const image = img(BARGE_SPRITE);
    if (image) {
      const scale = Math.max(1, barge.size / 2);
      const size = 256 * zoom * scale;
      ctx.save();
      ctx.translate(point.x, point.y - size * 0.25);
      ctx.drawImage(image, -size / 2, -size / 2, size, size);
      ctx.restore();
    } else {
      const w = ISO.W * zoom * barge.size;
      const h = ISO.H * zoom * barge.size;
      diamond(point.x, point.y - ISO.Z * zoom * 0.3, w, h, "#475569", "#bae6fd");
    }

    ctx.fillStyle = "#fff";
    ctx.font = `bold ${Math.max(10, 16 * zoom * 2)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("BARCAÇA", point.x, point.y - lift);
    bar(point.x, point.y - lift + 8, barge.hp / barge.maxHp, "#38bdf8");
  }

  function drawMech(player, MECHS, matchPaint, getPaintedMechSprite) {
      const point = ws(player.x, player.y, player.z);
      const zoom = getZoom();
      const type = Object.hasOwn(MECHS, player.mechType) ? player.mechType : "Watcher";
      const mech = MECHS[type];
      const grown = type === "Islander" && player.grown && mech.sprites.grownFront;

      // Tamanho real ocupado no grid (ex: 3x3 usa 3 como base)
      const tileFoot = Math.max(mech.size?.w || 1, mech.size?.h || 1);

      const cx = Math.cos(player.aim), cy = Math.sin(player.aim);
      const flip = cx - cy < 0;
      let path = cx + cy >= 0
        ? (grown ? mech.sprites.grownFront : mech.sprites.front)
        : (grown ? mech.sprites.grownBack : mech.sprites.back);
      let image = img(path);

      if (!image && path !== (grown ? mech.sprites.grownFront : mech.sprites.front)) {
        path = grown ? mech.sprites.grownFront : mech.sprites.front;
        image = img(path);
      }
      if (!image && path !== mech.sprites.front) {
        path = mech.sprites.front;
        image = img(path);
      }
      if (image && getPaintedMechSprite) {
        image = getPaintedMechSprite(image, path, matchPaint?.get(player.id));
      }

      // Sombra proporcional ao tamanho ocupado no chão
      ell(player.x, player.y, 0.85 * tileFoot, player.color + "44");

      ctx.globalAlpha = player.wreck > 0 ? 0.4 : 1;

      // Sprite escala com tileFoot e com o grown do Islander
      const size = 256 * zoom * tileFoot * (player.grown ? 1.6 : 1);

      if (image) {
        ctx.save();
        ctx.translate(point.x, point.y - size * 0.25);
        if (flip) ctx.scale(-1, 1);
        ctx.drawImage(image, -size / 2, -size / 2, size, size);
        ctx.restore();
      } else {
        diamond(point.x, point.y - size * 0.25, size * 0.6, size * 0.5, player.color, "#fff");
      }
      ctx.globalAlpha = 1;

      const target = ws(player.x + cx * 1.3, player.y + cy * 1.3, player.z + 0.3);
      ctx.strokeStyle = player.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(point.x, point.y - ISO.Z * zoom * 0.3);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.lineWidth = 1;

      ctx.fillStyle = player.color;
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${player.name} • ${type}`, point.x, point.y - size * 0.8);
      bar(point.x, point.y - size * 0.78, player.hp / player.maxHp, "#22c55e");
  }


  function drawPilot(player) {
    if (player.respawn > 0) return;
    ell(player.pilot.x, player.pilot.y, 0.25, "#fbbf24");
    const point = ws(player.pilot.x, player.pilot.y, 0.3);
    ctx.beginPath();
    ctx.arc(point.x, point.y, 7, 0, 6.29);
    ctx.fillStyle = player.color;
    ctx.fill();
    bar(point.x, point.y - 18, player.pilot.hp / 60, "#fbbf24");
  }

  function drawCarcass(carcass) {
    const path = `${FISH}${carcass.type}_skeleton${carcass.elite ? "_outline" : ""}.png`;
    const image = carcass.type && img(path);
    if (!image || !image.complete || !image.naturalWidth) {
      return ell(carcass.x, carcass.y, 0.4, "#94a3b8");
    }
    const point = ws(carcass.x, carcass.y);
    const zoom = getZoom();
    const w = image.naturalWidth * zoom;
    const h = image.naturalHeight * zoom;
    ctx.drawImage(image, point.x - w / 2, point.y - h / 2, w, h);
  }

  function drawEnemy(enemy) {
    const point = ws(enemy.x, enemy.y);
    const map = getMap();
    const inWater = map?.isDifficult ? map.isDifficult(enemy.x, enemy.y) : false;
    const prevAlpha = ctx.globalAlpha;
    if (inWater) ctx.globalAlpha = 0.6;

    let path = `${FISH}${enemy.type}${enemy.elite ? "_outline" : ""}.png`;
    let image = img(path);

    if (!image && enemy.elite) {
      path = `${FISH}${enemy.type}.png`;
      image = img(path);
    }

    let top = point.y - 30;

    if (image && image.complete && image.naturalWidth > 0) {
      const zoom = getZoom();
      const w = image.naturalWidth * zoom;
      const h = image.naturalHeight * zoom;
      ctx.save();
      ctx.translate(point.x, point.y - h / 2);
      if (enemy.face > 0) ctx.scale(-1, 1);
      ctx.drawImage(image, -w / 2, -h / 2, w, h);
      ctx.restore();
      top = point.y - h - 6;
    } else {
      ell(enemy.x, enemy.y, (enemy.w || 0.8) / 2, "#ef4444");
    }

    if (enemy.hp < enemy.maxHp) {
      bar(point.x, top, enemy.hp / enemy.maxHp, "#f87171");
    }

    ctx.fillStyle = "#7dd3fc";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    if (enemy.capturedBy) ctx.fillText("CAPTURADO", point.x, top - 6);
    ctx.fillStyle = "#6ee7b7";
    if (enemy.pacified) ctx.fillText("PACIFICADO", point.x, top - 18);

    if (inWater) ctx.globalAlpha = prevAlpha;
  }

  function drawDrone(drone) {
    const point = ws(drone.x, drone.y);
    const path = drone.sprite || "sprites/actors/enemies/fish_green.png";
    const image = img(path);

    if (image && image.complete && image.naturalWidth > 0) {
      const w = image.naturalWidth * zoom;
      const h = image.naturalHeight * zoom;
      ctx.save();
      ctx.translate(point.x, point.y - h / 2);
      ctx.drawImage(image, -w / 2, -h / 2, w, h);
      ctx.restore();

      if (drone.hp < drone.maxHp) {
        bar(point.x, point.y - h - 6, drone.hp / drone.maxHp, "#fbbf24");
      }
    } else {
      ell(drone.x, drone.y, 0.35, drone.color || "#fbbf24");
    }
  }


  // ===================== render principal =====================
  function renderFrame({ view, map, me, actor, dev, fps, getPaintedMechSprite, matchPaint, MECHS, DIAGRAM_SPRITES }) {
    ctx.fillStyle = "#0a0f1a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!map || !view) return;

    // câmera suave
    const cam = getCam();
    if (actor) {
      cam.x += (actor.x - cam.x) * 0.12;
      cam.y += (actor.y - cam.y) * 0.12;
    }

    const zoom = getZoom();
    const kx = ISO.W / 2 * zoom, ky = ISO.H / 2 * zoom;
    const cameraSum = cam.x + cam.y, cameraDiff = cam.x - cam.y;
    const sumMin = Math.floor(cameraSum - canvas.height / 2 / ky) - 3;
    const sumMax = Math.ceil(cameraSum + canvas.height / 2 / ky) + 12;
    const diffMin = Math.floor(cameraDiff - canvas.width / 2 / kx) - 3;
    const diffMax = Math.ceil(cameraDiff + canvas.width / 2 / kx) + 3;

    const visible = (x, y) => {
      const sum = x + y, diff = x - y;
      return sum >= sumMin && sum <= sumMax && diff >= diffMin && diff <= diffMax;
    };

    // chão
    for (let sum = Math.max(0, sumMin); sum <= Math.min(map.w + map.h - 2, sumMax); sum++) {
      const xMin = Math.max(0, sum - map.h + 1, Math.ceil((sum + diffMin) / 2));
      const xMax = Math.min(map.w - 1, sum, Math.floor((sum + diffMax) / 2));
      for (let x = xMin; x <= xMax; x++) {
        const tile = map.layers[0][sum - x][x];
        if (tile) drawTile(tile, x, sum - x, 0, 1);
      }
    }

    // fila de desenho ordenada
    const list = [];
    const actorSum = actor ? actor.x + actor.y : 0;
    const actorDiff = actor ? actor.x - actor.y : 0;

    for (const tile of map.upper || []) {
      if (!visible(tile.x, tile.y)) continue;
      const fade = actor && tile.d > actorSum + 0.5 && tile.d - actorSum < 4
        && Math.abs((tile.x - tile.y) - actorDiff) < 2.5;
      list.push([tile.d, () => drawTile(tile.c, tile.x, tile.y, tile.z, fade ? 0.35 : 1)]);
    }

    view.barges.forEach(b => list.push([dk(b.x, b.y), () => drawBarge(b)]));
    view.carcasses.forEach(c => list.push([dk(c.x, c.y), () => drawCarcass(c)]));

    view.pickups.forEach(p => list.push([dk(p.x, p.y), () => {
      const point = ws(p.x, p.y, 0.2);
      const spritePath = DIAGRAM_SPRITES?.[p.kind] || DIAGRAM_SPRITES?.upgrade;
      const image = img(spritePath);
      if (image) {
        const size = 32 * zoom;
        ctx.drawImage(image, point.x - size / 2, point.y - size / 2, size, size);
      } else {
        const fallbackColor = p.kind === "wild" ? "#eab308" : (p.kind === "weapon" ? "#e2e8f0" : "#d97706");
        ell(p.x, p.y, 0.3, fallbackColor);
      }
    }]));

    view.blocks?.forEach(b => list.push([dk(b.x, b.y), () => {
      const point = ws(b.x, b.y, 1);
      const w = ISO.W * zoom * 0.9, h = ISO.H * zoom * 0.9;
      ctx.fillStyle = "#65a30d";
      ctx.fillRect(point.x - w / 2, point.y - h / 2 - ISO.Z * zoom * 0.5, w, ISO.Z * zoom * 0.5);
      ctx.fillStyle = "#84cc16";
      diamond(point.x, point.y - ISO.Z * zoom * 0.5, w, h, "#84cc16", "#0003");
    }]));

    view.mines?.forEach(m => list.push([dk(m.x, m.y), () => ell(m.x, m.y, 0.25, "#fb923c")]));

    view.splats?.forEach(s => list.push([dk(s.x, s.y), () => drawSplat(s)]));

    view.enemies.forEach(e => list.push([dk(e.x, e.y), () => drawEnemy(e)]));


    view.enemies.forEach(e => list.push([dk(e.x, e.y), () => drawEnemy(e)]));

    view.players.forEach(player => {
      list.push([dk(player.x, player.y), () => drawMech(player, MECHS, matchPaint, getPaintedMechSprite)]);
      if (player.mode === "pilot") {
        list.push([dk(player.pilot.x, player.pilot.y), () => drawPilot(player)]);
      }
    });

    VIEW.drones?.forEach(d => list.push([dk(d.x, d.y), () => drawDrone(d)]));

    view.clones?.forEach(c => list.push([dk(c.x, c.y), () => ell(c.x, c.y, 0.45, c.color + "aa")]));

    view.shots.forEach(shot => list.push([dk(shot.x, shot.y), () => {
      const groundZ = map.gz ? map.gz(shot.x, shot.y) : 0;
      const point = w2s(shot.x, shot.y, Math.max(shot.z0 ?? 0, groundZ) + 0.35);
      if (shot.f === "p") {
        const spritePath = shot.sprite || "sprites/effects/laserBlue02.png";
        const image = img(spritePath);
        if (image) {
          const worldAngle = shot.ang ?? 0;
          const wx = Math.cos(worldAngle);
          const wy = Math.sin(worldAngle);
          const sx = (wx - wy) * (ISO.W / 2);
          const sy = (wx + wy) * (ISO.H / 2);
          const screenAngle = Math.atan2(sy, sx) + Math.PI / 2;
          ctx.save();
          ctx.translate(point.x, point.y);
          ctx.rotate(screenAngle);
          const w = (image.naturalWidth || 13) * zoom * 0.8;
          const h = (image.naturalHeight || 37) * zoom * 0.9;
          ctx.drawImage(image, -w / 2, -h / 2, w, h);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(point.x, point.y, 4, 0, 6.29);
          ctx.fillStyle = "#38bdf8";
          ctx.fill();
        }
      } else {
        ctx.beginPath();
        ctx.arc(point.x, point.y, shot.f === "bomb" || shot.aoe ? 7 : 4, 0, 6.29);
        ctx.fillStyle = shot.f === "e" ? "#ff8a2a" : "#fb923c";
        ctx.fill();
      }
    }]));

    view.impacts?.forEach(imp => list.push([dk(imp.x, imp.y), () => {
      const point = w2s(imp.x, imp.y, (imp.z ?? 0) + 0.35);
      const spriteName = imp.stage === 8 ? "laserBlue08.png" : "laserBlue09.png";
      const image = img(`sprites/effects/${spriteName}`);
      if (image) {
        const w = (image.naturalWidth || 48) * zoom * 0.85;
        const h = (image.naturalHeight || 46) * zoom * 0.6;
        ctx.drawImage(image, point.x - w / 2, point.y - h / 2, w, h);
      }
    }]));

    list.sort((a, b) => a[0] - b[0]).forEach(item => item[1]());

    // debug
    if (dev?.hitbox) {
      view.players.forEach(player => {
        const active = player.mode === "mecha" ? player : player.pilot;
        const width = player.mode === "mecha" ? MW : PW;
        const point = ws(active.x, active.y);
        diamond(point.x, point.y, ISO.W * zoom * width, ISO.H * zoom * width, null, "#0f0");
      });
      view.enemies.forEach(enemy => {
        const point = ws(enemy.x, enemy.y);
        diamond(point.x, point.y, ISO.W * zoom * enemy.w, ISO.H * zoom * enemy.w, null, "#f00");
      });
    }
    if (dev?.nums) {
      view.fx.forEach(effect => {
        const point = ws(effect.x, effect.y, 1 + (0.8 - effect.t));
        ctx.fillStyle = effect.c;
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(effect.txt, point.x, point.y);
      });
    }
    if (dev?.fps) {
      ctx.fillStyle = "#0f0";
      ctx.font = "12px monospace";
      ctx.textAlign = "left";
      ctx.fillText(
        `FPS ${fps | 0} | inimigos ${view.enemies.length} | tiros ${view.shots.length} | mapa ${map.w}x${map.h} | ${map.biomeName}`,
        10, canvas.height - 10
      );
    }
  }

  function drawSplat(splat) {
    const point = ws(splat.x, splat.y, splat.z ?? 0);
    const image = img(splat.sprite);
    const zoom = getZoom();

    // Fade no último 1 segundo (5s total: 4s opaco + 1s sumindo)
    const alpha = splat.life > 1 ? 1 : Math.max(0, splat.life);

    const prevAlpha = ctx.globalAlpha;
    const prevComposite = ctx.globalCompositeOperation;

    ctx.globalAlpha = alpha;

    if (image && image.complete && image.naturalWidth > 0) {
      const baseW = image.naturalWidth * zoom * (splat.scale || 1);
      const baseH = image.naturalHeight * zoom * (splat.scale || 1);

      ctx.save();
      ctx.translate(point.x, point.y);
      if (splat.flip) ctx.scale(-1, 1);
      ctx.rotate(splat.angle || 0);
      ctx.drawImage(image, -baseW / 2, -baseH / 2, baseW, baseH);

      // Coloriza o splat com a cor do inimigo
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = splat.color || "#cc0000";
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillRect(-baseW / 2, -baseH / 2, baseW, baseH);
      ctx.restore();
    } else {
      ell(splat.x, splat.y, 0.3, splat.color || "#cc0000");
    }

    ctx.globalAlpha = prevAlpha;
    ctx.globalCompositeOperation = prevComposite;
  }

  return { renderFrame };
}

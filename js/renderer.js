import { ISO, FISH, PMAX } from "./config.js";
import { MECHS } from "./mechs.js";

export function createRenderer({ ctx, zoom, ws, w2s, img, bar, ell, diamond, offscreen, getPaintedMechSprite, getTileVariant, matchPaint }) {
  function drawTile(tile, gx, gy, z, alpha) {
    const point = w2s(gx + 0.5, gy + 0.5, z);
    if (offscreen(point)) return;
    const path = `sprites/tiles/${tile.base}_${tile.dir}.png`;
    const image = img(path);
    const height = ISO.H * zoom;
    const layer = Math.max(0, Number(z) || 0);
    const previousAlpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha;
    if (image) {
      const variant = getTileVariant(path, layer, image);
      const width = 256 * zoom, spriteHeight = 352 * zoom;
      ctx.drawImage(variant, point.x - width / 2,
        point.y + height / 2 + ISO.OFF * zoom - spriteHeight, width, spriteHeight);
    } else {
      diamond(point.x, point.y, ISO.W * zoom, height, layer > 0 ? "#8a7545" : "#2f5d3a", "#0003");
    }
    ctx.globalAlpha = previousAlpha;
  }

  function drawBarge(barge) {
    const point = ws(barge.x, barge.y);
    const lift = 2.5 * 114 * zoom;
    ctx.fillStyle = "#fff";
    ctx.font = `bold ${Math.max(10, 16 * zoom * 2)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("BARCAÇA", point.x, point.y - lift);
    bar(point.x, point.y - lift + 8, barge.hp / barge.maxHp, "#38bdf8");
  }

  function drawMech(player) {
    const point = ws(player.x, player.y, player.z);
    const size = 256 * zoom;
    const type = Object.hasOwn(MECHS, player.mechType) ? player.mechType : "Watcher";
    const mech = MECHS[type];
    const cx = Math.cos(player.aim), cy = Math.sin(player.aim);
    const flip = cx - cy < 0;
    let path = cx + cy >= 0 ? mech.sprites.front : mech.sprites.back;
    let image = img(path);

    if (!image && path !== mech.sprites.front) {
      path = mech.sprites.front;
      image = img(path);
    }
    if (image) image = getPaintedMechSprite(image, path, matchPaint.get(player.id));

    ell(player.x, player.y, 0.85, player.color + "44");
    ctx.globalAlpha = player.wreck > 0 ? 0.4 : 1;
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
    bar(point.x, point.y - 18, player.pilot.hp / PMAX, "#fbbf24");
  }

  function drawCarcass(carcass) {
    const path = `${FISH}${carcass.type}_skeleton${carcass.elite ? "_outline" : ""}.png`;
    const image = carcass.type && img(path);
    if (!image || !image.complete || !image.naturalWidth) {
      return ell(carcass.x, carcass.y, 0.4, "#94a3b8");
    }
    const point = ws(carcass.x, carcass.y);
    const w = image.naturalWidth * zoom;
    const h = image.naturalHeight * zoom;
    ctx.drawImage(image, point.x - w / 2, point.y - h / 2, w, h);
  }

  function drawEnemy(enemy) {
    const point = ws(enemy.x, enemy.y);

    let path = `${FISH}${enemy.type}${enemy.elite ? "_outline" : ""}.png`;
    let image = img(path);

    if (!image && enemy.elite) {
      path = `${FISH}${enemy.type}.png`;
      image = img(path);
    }

    let top = point.y - 30;

    if (image && image.complete && image.naturalWidth > 0) {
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

    if (enemy.capturedBy) {
      ctx.fillStyle = "#7dd3fc";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("CAPTURADO", point.x, top - 6);
    }
  }

  return { drawTile, drawBarge, drawMech, drawPilot, drawCarcass, drawEnemy };
}

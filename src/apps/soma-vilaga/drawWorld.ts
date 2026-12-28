import { drawGroundShadow, TILT_Y, worldToScreen, type Camera } from './projection';
import type { Animal, GrassPatch, Particle, PlayerState, Vehicle, WorldObject } from './types';
import { WORLD_CONFIG } from './worldData';

function isVisibleInCam(
  wx: number,
  wy: number,
  margin: number,
  cam: Camera
): boolean {
  const halfViewW = (cam.width * 0.5) / cam.zoom + margin;
  const halfViewH = (cam.height * 0.5) / (TILT_Y * cam.zoom) + margin;
  return (
    Math.abs(wx - cam.x) <= halfViewW && Math.abs(wy - cam.y) <= halfViewH
  );
}

export const EARTH_ROAD_SEGMENTS: Array<[number, number, number, number]> = [
  [-15500, 0, 15500, 0],
  [0, -10500, 0, 10500],
  [-11500, -8200, 11800, -7900],
  [-11200, 8400, 11500, 8100],
  [-11500, -8200, -11200, 8400],
  [11800, -7900, 11500, 8100],
  [-4600, -3200, 4800, -3100],
  [-4600, 3400, 4500, 3300],
  [-4500, -3200, -4600, 3400],
  [4800, -3100, 4500, 3300],
  [-750, -620, 920, -680],
];

/**
 * A megdöntött sík terep (fű, ösvény, rács, külső szegély) kirajzolása.
 */
export function drawTerrain(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  grassPatches: GrassPatch[],
  time: number
) {
  const { width, height } = cam;

  // Külső háttér (a pálya szélén túl)
  ctx.fillStyle = '#4d9b47';
  ctx.fillRect(0, 0, width, height);

  // A sík pálya téglalapja a megdöntött nézetben
  const topLeft = worldToScreen(-WORLD_CONFIG.halfW, -WORLD_CONFIG.halfH, 0, cam);
  const bottomRight = worldToScreen(WORLD_CONFIG.halfW, WORLD_CONFIG.halfH, 0, cam);
  const worldW = bottomRight.x - topLeft.x;
  const worldH = bottomRight.y - topLeft.y;

  // Napfényes fű alap
  const grassGrad = ctx.createLinearGradient(topLeft.x, topLeft.y, topLeft.x, bottomRight.y);
  grassGrad.addColorStop(0, '#8ad876');
  grassGrad.addColorStop(0.5, '#7acc66');
  grassGrad.addColorStop(1, '#6abf58');

  ctx.fillStyle = grassGrad;
  ctx.beginPath();
  ctx.roundRect(topLeft.x, topLeft.y, worldW, worldH, 28 * cam.zoom);
  ctx.fill();

  // Finom megdöntött perspektíva-rács (csak a látható tartományban)
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 1.5;
  const gridStep = 140;
  const viewHalfW = (cam.width * 0.5) / cam.zoom + gridStep;
  const viewHalfH = (cam.height * 0.5) / (TILT_Y * cam.zoom) + gridStep;
  const minGx = Math.max(
    -WORLD_CONFIG.halfW + gridStep,
    Math.floor((cam.x - viewHalfW) / gridStep) * gridStep
  );
  const maxGx = Math.min(
    WORLD_CONFIG.halfW - gridStep,
    Math.ceil((cam.x + viewHalfW) / gridStep) * gridStep
  );
  const minGy = Math.max(
    -WORLD_CONFIG.halfH + gridStep,
    Math.floor((cam.y - viewHalfH) / gridStep) * gridStep
  );
  const maxGy = Math.min(
    WORLD_CONFIG.halfH - gridStep,
    Math.ceil((cam.y + viewHalfH) / gridStep) * gridStep
  );

  for (let gx = minGx; gx <= maxGx; gx += gridStep) {
    const p1 = worldToScreen(gx, Math.max(-WORLD_CONFIG.halfH, minGy), 0, cam);
    const p2 = worldToScreen(gx, Math.min(WORLD_CONFIG.halfH, maxGy), 0, cam);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  for (let gy = minGy; gy <= maxGy; gy += gridStep) {
    const p1 = worldToScreen(Math.max(-WORLD_CONFIG.halfW, minGx), gy, 0, cam);
    const p2 = worldToScreen(Math.min(WORLD_CONFIG.halfW, maxGx), gy, 0, cam);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  ctx.restore();

  // Puha fűfoltok (csak a láthatók)
  for (const patch of grassPatches) {
    if (!isVisibleInCam(patch.x, patch.y, patch.radiusX + 40, cam)) continue;
    const p = worldToScreen(patch.x, patch.y, 0, cam);
    ctx.fillStyle = patch.color;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.ellipse(
      p.x,
      p.y,
      patch.radiusX * cam.zoom,
      patch.radiusY * TILT_Y * cam.zoom,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Központi aszfaltos autóutak és városi körgyűrűk (szaggatott felezővonallal!)
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 62 * cam.zoom;
  for (const [x1, y1, x2, y2] of EARTH_ROAD_SEGMENTS) {
    const p1 = worldToScreen(x1, y1, 0, cam);
    const p2 = worldToScreen(x2, y2, 0, cam);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3 * cam.zoom;
  ctx.setLineDash([18 * cam.zoom, 16 * cam.zoom]);
  for (const [x1, y1, x2, y2] of EARTH_ROAD_SEGMENTS) {
    const p1 = worldToScreen(x1, y1, 0, cam);
    const p2 = worldToScreen(x2, y2, 0, cam);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  ctx.restore();

  // Központi homokos/köves sétány (kereszt alakú + kör alakú tér)
  const center = worldToScreen(0, 0, 0, cam);
  ctx.save();
  ctx.fillStyle = '#e7d3a3';
  ctx.strokeStyle = '#d4bc84';
  ctx.lineWidth = 4 * cam.zoom;

  // Központi tér
  ctx.beginPath();
  ctx.ellipse(center.x, center.y, 175 * cam.zoom, 175 * TILT_Y * cam.zoom, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Vízszintes ösvény
  const pathH = 68 * TILT_Y * cam.zoom;
  const pLeft = worldToScreen(-1280, 0, 0, cam);
  const pRight = worldToScreen(1280, 0, 0, cam);
  ctx.beginPath();
  ctx.roundRect(pLeft.x, pLeft.y - pathH * 0.5, pRight.x - pLeft.x, pathH, pathH * 0.5);
  ctx.fill();

  // Függőleges ösvény
  const pathW = 76 * cam.zoom;
  const pTop = worldToScreen(0, -840, 0, cam);
  const pBot = worldToScreen(0, 840, 0, cam);
  ctx.beginPath();
  ctx.roundRect(pTop.x - pathW * 0.5, pTop.y, pathW, pBot.y - pTop.y, pathW * 0.5);
  ctx.fill();
  ctx.restore();

  // Kerítés összekötő lécek a pálya szélén
  drawFenceRails(ctx, cam);

  // Apró lengedező fűszálak a látható részeken
  ctx.save();
  ctx.strokeStyle = '#4e9f44';
  ctx.lineWidth = 2 * cam.zoom;
  ctx.lineCap = 'round';
  const sway = Math.sin(time * 2.4) * 3 * cam.zoom;
  const startI = Math.max(-22, Math.floor((cam.x - viewHalfW) / 240));
  const endI = Math.min(22, Math.ceil((cam.x + viewHalfW) / 240));
  const startJ = Math.max(-18, Math.floor((cam.y - viewHalfH) / 220));
  const endJ = Math.min(18, Math.ceil((cam.y + viewHalfH) / 220));
  for (let i = startI; i <= endI; i++) {
    for (let j = startJ; j <= endJ; j++) {
      if (i === 0 && j === 0) continue;
      const gx = i * 240 + ((j * 73) % 60);
      const gy = j * 220 + ((i * 59) % 50);
      const gp = worldToScreen(gx, gy, 0, cam);
      ctx.beginPath();
      ctx.moveTo(gp.x, gp.y);
      ctx.lineTo(gp.x - 4 * cam.zoom + sway, gp.y - 10 * cam.zoom);
      ctx.moveTo(gp.x + 4 * cam.zoom, gp.y + 1 * cam.zoom);
      ctx.lineTo(gp.x + 7 * cam.zoom + sway, gp.y - 9 * cam.zoom);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawFenceRails(ctx: CanvasRenderingContext2D, cam: Camera) {
  const hw = WORLD_CONFIG.halfW - 45;
  const hh = WORLD_CONFIG.halfH - 45;
  const tl = worldToScreen(-hw, -hh, 24, cam);
  const tr = worldToScreen(hw, -hh, 24, cam);
  const bl = worldToScreen(-hw, hh, 24, cam);
  const br = worldToScreen(hw, hh, 24, cam);

  ctx.save();
  ctx.strokeStyle = '#b47b44';
  ctx.lineWidth = 7 * cam.zoom;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tl.x, tl.y);
  ctx.lineTo(tr.x, tr.y);
  ctx.lineTo(br.x, br.y);
  ctx.lineTo(bl.x, bl.y);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

/**
 * Egy adott világ-objektum kirajzolása 2.5D-ben.
 */
export function drawWorldObject(
  ctx: CanvasRenderingContext2D,
  obj: WorldObject,
  cam: Camera,
  time: number
) {
  const margin = obj.kind === 'skyscraper' ? 380 : obj.radius + 140;
  if (!isVisibleInCam(obj.x, obj.y, margin, cam)) return;
  const z = cam.zoom;
  const base = worldToScreen(obj.x, obj.y, obj.z, cam);

  switch (obj.kind) {
    case 'pond': {
      const rx = obj.radius * z;
      const ry = obj.radius * TILT_Y * z;
      // Part / homokos perem
      ctx.fillStyle = '#d6c28f';
      ctx.beginPath();
      ctx.ellipse(base.x, base.y, rx + 12 * z, ry + 8 * z, 0, 0, Math.PI * 2);
      ctx.fill();

      // Víz
      const waterGrad = ctx.createRadialGradient(
        base.x - rx * 0.2,
        base.y - ry * 0.2,
        10 * z,
        base.x,
        base.y,
        rx
      );
      waterGrad.addColorStop(0, '#38bdf8');
      waterGrad.addColorStop(1, '#0284c7');
      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.ellipse(base.x, base.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Animált hullámgyűrű
      const ripple = ((time * 0.5) % 1);
      ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - ripple) * 0.45})`;
      ctx.lineWidth = 2 * z;
      ctx.beginPath();
      ctx.ellipse(
        base.x + 24 * z,
        base.y - 10 * z,
        (16 + ripple * 45) * z,
        (16 + ripple * 45) * TILT_Y * z,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();

      // Tavirózsa levelek
      const pads = [
        { dx: -55, dy: -20, r: 18 },
        { dx: 45, dy: 25, r: 15 },
      ];
      for (const pad of pads) {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.ellipse(
          base.x + pad.dx * z,
          base.y + pad.dy * TILT_Y * z,
          pad.r * z,
          pad.r * TILT_Y * z,
          0,
          0.2,
          Math.PI * 1.85
        );
        ctx.lineTo(base.x + pad.dx * z, base.y + pad.dy * TILT_Y * z);
        ctx.fill();
      }
      break;
    }

    case 'tree': {
      drawGroundShadow(ctx, obj.x, obj.y, 48, 0, cam, 0.25);
      // Törzs
      const trunkW = 24 * z;
      const trunkH = 54 * z;
      ctx.fillStyle = '#8b5a2b';
      ctx.beginPath();
      ctx.roundRect(base.x - trunkW * 0.5, base.y - trunkH, trunkW, trunkH + 4 * z, 6 * z);
      ctx.fill();

      // Lombkorona rétegek
      const sway = Math.sin(time * 1.7 + obj.x * 0.01) * 2.5 * z;
      const crownColors =
        obj.variant === 1
          ? ['#16a34a', '#22c55e', '#4ade80']
          : obj.variant === 2
            ? ['#15803d', '#16a34a', '#4ade80']
            : ['#15803d', '#22c55e', '#86efac'];

      const layers = [
        { dy: 64, rx: 56, ry: 44, c: crownColors[0] },
        { dy: 96, rx: 48, ry: 38, c: crownColors[1] },
        { dy: 124, rx: 34, ry: 28, c: crownColors[2] },
      ];
      for (const l of layers) {
        ctx.fillStyle = l.c;
        ctx.beginPath();
        ctx.ellipse(base.x + sway, base.y - l.dy * z, l.rx * z, l.ry * z, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'crate': {
      drawGroundShadow(ctx, obj.x, obj.y, obj.radius * 1.25, obj.z, cam, 0.25);
      const w = obj.radius * 1.85 * z;
      const d = obj.radius * 1.45 * TILT_Y * z;
      const h = obj.height * z;
      const topY = base.y - h;

      // Elülső oldal
      ctx.fillStyle = '#c28143';
      ctx.strokeStyle = '#7c4d21';
      ctx.lineWidth = 2.5 * z;
      ctx.beginPath();
      ctx.roundRect(base.x - w * 0.5, topY, w, h, 4 * z);
      ctx.fill();
      ctx.stroke();

      // Átlós léc az elején
      ctx.beginPath();
      ctx.moveTo(base.x - w * 0.42, topY + 5 * z);
      ctx.lineTo(base.x + w * 0.42, topY + h - 5 * z);
      ctx.stroke();

      // Teteje (megdöntött sík)
      ctx.fillStyle = '#dfa05e';
      ctx.beginPath();
      ctx.roundRect(base.x - w * 0.5, topY - d * 0.55, w, d, 4 * z);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'rock': {
      drawGroundShadow(ctx, obj.x, obj.y, obj.radius * 1.1, obj.z, cam, 0.24);
      const rx = obj.radius * z;
      const ry = obj.radius * TILT_Y * z;
      const h = obj.height * z;

      // Szikla oldala
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.ellipse(base.x, base.y - h * 0.35, rx, ry + h * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      // Lapos, ráugorható teteje
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.ellipse(base.x, base.y - h * 0.85, rx * 0.86, ry * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fényfolt
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(base.x - rx * 0.22, base.y - h * 0.92, rx * 0.35, ry * 0.3, -0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'trampoline': {
      drawGroundShadow(ctx, obj.x, obj.y, obj.radius * 1.05, 0, cam, 0.25);
      const bounceOffset = Math.sin((obj.bounceAnim ?? 0) * Math.PI) * 8 * z;
      const rx = obj.radius * z;
      const ry = obj.radius * TILT_Y * z;
      const h = obj.height * z - bounceOffset;

      // Fém keret oldala
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.ellipse(base.x, base.y - h * 0.35, rx, ry + h * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Színes szegély
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(base.x, base.y - h, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rugalmas belső ugrófelület
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.ellipse(base.x, base.y - h, rx * 0.76, ry * 0.76, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fel-nyíl ikon a közepén
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 3 * z;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(base.x - 10 * z, base.y - h + 3 * z);
      ctx.lineTo(base.x, base.y - h - 6 * z);
      ctx.lineTo(base.x + 10 * z, base.y - h + 3 * z);
      ctx.stroke();
      break;
    }

    case 'ball': {
      drawGroundShadow(ctx, obj.x, obj.y, obj.radius * 0.95, obj.z, cam, 0.28);
      const r = obj.radius * z;
      const cy = base.y - r * 0.85;
      const ballColor = obj.color ?? '#ef4444';

      ctx.save();
      ctx.translate(base.x, cy);

      // Labda alap
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Forgó színes csík
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.clip();

      const roll = obj.rollAngle ?? 0;
      ctx.rotate(roll);
      ctx.fillStyle = ballColor;
      ctx.fillRect(-r, -r * 0.42, r * 2, r * 0.84);

      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, -r * 0.75, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Kontúr és fényfolt
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.lineWidth = 2 * z;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(-r * 0.32, -r * 0.32, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'bush': {
      drawGroundShadow(ctx, obj.x, obj.y, obj.radius * 1.1, 0, cam, 0.2);
      const r = obj.radius * z;
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(base.x - r * 0.45, base.y - r * 0.45, r * 0.65, 0, Math.PI * 2);
      ctx.arc(base.x + r * 0.45, base.y - r * 0.45, r * 0.62, 0, Math.PI * 2);
      ctx.arc(base.x, base.y - r * 0.78, r * 0.75, 0, Math.PI * 2);
      ctx.fill();

      // Bogyók
      ctx.fillStyle = obj.variant === 1 ? '#fb7185' : '#facc15';
      ctx.beginPath();
      ctx.arc(base.x - r * 0.3, base.y - r * 0.75, 4 * z, 0, Math.PI * 2);
      ctx.arc(base.x + r * 0.35, base.y - r * 0.55, 4 * z, 0, Math.PI * 2);
      ctx.arc(base.x + r * 0.05, base.y - r * 0.95, 3.5 * z, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'flower': {
      const sway = Math.sin(time * 2.8 + obj.x) * 2.5 * z;
      // Szár
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 2.5 * z;
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(base.x + sway, base.y - 12 * z);
      ctx.stroke();

      // Szirmok
      const fx = base.x + sway;
      const fy = base.y - 13 * z;
      ctx.fillStyle = obj.color ?? '#f472b6';
      for (let a = 0; a < 5; a++) {
        const ang = (a / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(ang) * 5 * z, fy + Math.sin(ang) * 4 * z, 3.8 * z, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(fx, fy, 3.2 * z, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'bench': {
      drawGroundShadow(ctx, obj.x, obj.y, 46, 0, cam, 0.22);
      const w = 82 * z;
      // Lábak
      ctx.fillStyle = '#475569';
      ctx.fillRect(base.x - w * 0.42, base.y - 18 * z, 7 * z, 18 * z);
      ctx.fillRect(base.x + w * 0.34, base.y - 18 * z, 7 * z, 18 * z);
      // Ülőke
      ctx.fillStyle = '#c28143';
      ctx.strokeStyle = '#7c4d21';
      ctx.lineWidth = 2 * z;
      ctx.beginPath();
      ctx.roundRect(base.x - w * 0.5, base.y - 24 * z, w, 14 * z, 4 * z);
      ctx.fill();
      ctx.stroke();
      // Háttámla
      ctx.fillStyle = '#d99352';
      ctx.beginPath();
      ctx.roundRect(base.x - w * 0.5, base.y - 44 * z, w, 14 * z, 4 * z);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'signpost': {
      drawGroundShadow(ctx, obj.x, obj.y, 18, 0, cam, 0.2);
      ctx.fillStyle = '#7c4d21';
      ctx.fillRect(base.x - 4 * z, base.y - 62 * z, 8 * z, 62 * z);

      ctx.fillStyle = '#e7c288';
      ctx.strokeStyle = '#7c4d21';
      ctx.lineWidth = 2 * z;
      ctx.beginPath();
      ctx.roundRect(base.x - 48 * z, base.y - 72 * z, 96 * z, 28 * z, 6 * z);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#451a03';
      ctx.font = `bold ${Math.round(12 * z)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(obj.label ?? 'Soma világa', base.x, base.y - 58 * z);
      break;
    }

    case 'fence': {
      drawGroundShadow(ctx, obj.x, obj.y, 12, 0, cam, 0.18);
      ctx.fillStyle = '#9a6332';
      ctx.strokeStyle = '#6b421f';
      ctx.lineWidth = 2 * z;
      ctx.beginPath();
      ctx.roundRect(base.x - 7 * z, base.y - 40 * z, 14 * z, 42 * z, 4 * z);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'house': {
      drawGroundShadow(ctx, obj.x, obj.y, 68, 0, cam, 0.28);
      const w = 112 * z;
      const h = 64 * z;
      const roofColor = obj.color ?? '#ef4444';

      // Fal
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.5 * z;
      ctx.beginPath();
      ctx.roundRect(base.x - w * 0.5, base.y - h, w, h + 4 * z, 6 * z);
      ctx.fill();
      ctx.stroke();

      // Ajtó
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.roundRect(base.x - 13 * z, base.y - 36 * z, 26 * z, 40 * z, [8 * z, 8 * z, 0, 0]);
      ctx.fill();
      ctx.stroke();

      // Ablakok
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.roundRect(base.x - 42 * z, base.y - 42 * z, 20 * z, 20 * z, 4 * z);
      ctx.roundRect(base.x + 22 * z, base.y - 42 * z, 20 * z, 20 * z, 4 * z);
      ctx.fill();
      ctx.stroke();

      // Tető
      ctx.fillStyle = roofColor;
      ctx.beginPath();
      ctx.moveTo(base.x - w * 0.58, base.y - h + 4 * z);
      ctx.lineTo(base.x, base.y - h - 46 * z);
      ctx.lineTo(base.x + w * 0.58, base.y - h + 4 * z);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'campfire': {
      drawGroundShadow(ctx, obj.x, obj.y, 26, 0, cam, 0.22);
      // Farönkök
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2 * z;
      for (const ang of [-0.45, 0.45]) {
        ctx.save();
        ctx.translate(base.x, base.y - 4 * z);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.roundRect(-22 * z, -5 * z, 44 * z, 10 * z, 4 * z);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Animált lángok
      const flicker = Math.sin(time * 12 + obj.x) * 3 * z;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(base.x, base.y - 18 * z, 13 * z, (20 + flicker * 0.4) * z, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.ellipse(
        base.x + flicker * 0.2,
        base.y - 15 * z,
        7.5 * z,
        (13 - flicker * 0.3) * z,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      break;
    }

    case 'star': {
      drawGroundShadow(ctx, obj.x, obj.y, 16, obj.z, cam, 0.2);
      const bob = Math.sin(time * 3.5 + obj.x * 0.01) * 5 * z;
      const sx = base.x;
      const sy = base.y - 14 * z + bob;
      const outerR = 16 * z;
      const innerR = 7.5 * z;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 2 * z;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const px = Math.cos(ang) * r;
        const py = Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'crater': {
      const rx = obj.radius * z;
      const ry = obj.radius * TILT_Y * z;
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3 * z;
      ctx.beginPath();
      ctx.ellipse(base.x, base.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(base.x, base.y + 3 * z, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'crystal': {
      drawGroundShadow(ctx, obj.x, obj.y, 26, 0, cam, 0.28);
      const col = obj.color ?? '#a855f7';
      const h = obj.height * z;
      ctx.fillStyle = col;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8 * z;
      // Középső kristály
      ctx.beginPath();
      ctx.moveTo(base.x - 14 * z, base.y);
      ctx.lineTo(base.x - 8 * z, base.y - h * 0.75);
      ctx.lineTo(base.x, base.y - h);
      ctx.lineTo(base.x + 10 * z, base.y - h * 0.7);
      ctx.lineTo(base.x + 14 * z, base.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Kis oldalsó kristály
      ctx.beginPath();
      ctx.moveTo(base.x + 10 * z, base.y);
      ctx.lineTo(base.x + 18 * z, base.y - h * 0.48);
      ctx.lineTo(base.x + 24 * z, base.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'spaceplant': {
      const col = obj.color ?? '#34d399';
      const sway = Math.sin(time * 2.5 + obj.x) * 3 * z;
      ctx.strokeStyle = '#065f46';
      ctx.lineWidth = 3 * z;
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(base.x + sway, base.y - 22 * z);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(base.x + sway, base.y - 24 * z, 15 * z, 9 * z, 0, Math.PI, 0);
      ctx.fill();
      break;
    }

    case 'mall': {
      drawGroundShadow(ctx, obj.x, obj.y, 105, 0, cam, 0.3);
      const w = 186 * z;
      const h = 92 * z;
      // Főépület
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3 * z;
      ctx.beginPath();
      ctx.roundRect(base.x - w * 0.5, base.y - h, w, h + 4 * z, 10 * z);
      ctx.fill();
      ctx.stroke();

      // Színes tetőszegély
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.roundRect(base.x - w * 0.52, base.y - h - 18 * z, w * 1.04, 24 * z, 8 * z);
      ctx.fill();
      ctx.stroke();

      // Üveg bejárat
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.roundRect(base.x - 28 * z, base.y - 46 * z, 56 * z, 50 * z, [8 * z, 8 * z, 0, 0]);
      ctx.fill();
      ctx.stroke();

      // Felirat
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.round(13 * z)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🛍️ SOMA PLÁZA', base.x, base.y - h - 6 * z);
      break;
    }

    case 'salon':
    case 'shop':
    case 'petshop':
    case 'buffet':
    case 'restaurant': {
      drawGroundShadow(ctx, obj.x, obj.y, 68, 0, cam, 0.28);
      const isSalon = obj.kind === 'salon';
      const isPet = obj.kind === 'petshop';
      const isBuffet = obj.kind === 'buffet';
      const isRest = obj.kind === 'restaurant';
      const accent = isSalon
        ? '#ec4899'
        : isPet
          ? '#10b981'
          : isBuffet
            ? '#f97316'
            : isRest
              ? '#e11d48'
              : (obj.color ?? '#3b82f6');
      const w = (isRest ? 132 : 118) * z;
      const h = (isRest ? 74 : 68) * z;

      ctx.fillStyle = isSalon
        ? '#fdf2f8'
        : isPet
          ? '#ecfdf5'
          : isBuffet
            ? '#fff7ed'
            : isRest
              ? '#fff1f2'
              : '#f8fafc';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.5 * z;
      ctx.beginPath();
      ctx.roundRect(base.x - w * 0.5, base.y - h, w, h + 4 * z, 8 * z);
      ctx.fill();
      ctx.stroke();

      // Napellenző
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(base.x - w * 0.54, base.y - h - 14 * z, w * 1.08, 22 * z, 6 * z);
      ctx.fill();
      ctx.stroke();

      // Ajtó
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.roundRect(base.x - 16 * z, base.y - 38 * z, 32 * z, 42 * z, [6 * z, 6 * z, 0, 0]);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.round(11.5 * z)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const icon = isSalon ? '💅' : isPet ? '🐾' : isBuffet ? '🌭' : isRest ? '🍕' : '🏪';
      ctx.fillText(
        `${icon} ${obj.label ?? 'Bolt'}`,
        base.x,
        base.y - h - 3 * z
      );
      break;
    }

    case 'villa': {
      drawGroundShadow(ctx, obj.x, obj.y, 120, 0, cam, 0.32);
      const w = 210 * z;
      const h = 104 * z;
      // Fehér márvány falak
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3 * z;
      ctx.beginPath();
      ctx.roundRect(base.x - w * 0.5, base.y - h, w, h + 4 * z, 10 * z);
      ctx.fill();
      ctx.stroke();

      // Arany tetőszegély
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.roundRect(base.x - w * 0.54, base.y - h - 22 * z, w * 1.08, 26 * z, 8 * z);
      ctx.fill();
      ctx.stroke();

      // Oszlopok és nagy üvegajtó
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(base.x - 46 * z, base.y - 54 * z, 12 * z, 54 * z);
      ctx.fillRect(base.x + 34 * z, base.y - 54 * z, 12 * z, 54 * z);

      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.roundRect(base.x - 28 * z, base.y - 52 * z, 56 * z, 56 * z, [10 * z, 10 * z, 0, 0]);
      ctx.fill();
      ctx.stroke();

      // Emeleti erkély ablakok
      ctx.beginPath();
      ctx.roundRect(base.x - 84 * z, base.y - 82 * z, 34 * z, 28 * z, 5 * z);
      ctx.roundRect(base.x + 50 * z, base.y - 82 * z, 34 * z, 28 * z, 5 * z);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#451a03';
      ctx.font = `bold ${Math.round(13 * z)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏰 Saját Luxusvilla', base.x, base.y - h - 9 * z);
      break;
    }

    case 'pool': {
      const rx = obj.radius * z;
      const ry = obj.radius * TILT_Y * z;
      // Fehér csempe perem
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3 * z;
      ctx.beginPath();
      ctx.roundRect(base.x - rx, base.y - ry, rx * 2, ry * 2, 16 * z);
      ctx.fill();
      ctx.stroke();

      // Türkiz medencevíz
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.roundRect(
        base.x - rx * 0.88,
        base.y - ry * 0.84,
        rx * 1.76,
        ry * 1.68,
        12 * z
      );
      ctx.fill();

      // Úszógumi a medencében
      const bob = Math.sin(time * 2.5) * 3 * z;
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 7 * z;
      ctx.beginPath();
      ctx.ellipse(base.x + 32 * z, base.y + bob, 16 * z, 11 * z, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'skyscraper': {
      drawGroundShadow(ctx, obj.x, obj.y, 72, 0, cam, 0.34);
      const w = 96 * z;
      const h = obj.height * z;
      const col = obj.color ?? '#475569';

      // Torony test
      ctx.fillStyle = col;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5 * z;
      ctx.beginPath();
      ctx.roundRect(base.x - w * 0.5, base.y - h, w, h + 4 * z, 6 * z);
      ctx.fill();
      ctx.stroke();

      // Ablaksorok
      ctx.fillStyle = '#bae6fd';
      const rows = Math.max(4, Math.floor(obj.height / 30));
      for (let r = 0; r < rows; r++) {
        const wy = base.y - h + (18 + r * 26) * z;
        for (let c = -1; c <= 1; c++) {
          ctx.fillRect(base.x + c * 24 * z - 8 * z, wy, 16 * z, 14 * z);
        }
      }

      // Tetőantenna
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3 * z;
      ctx.beginPath();
      ctx.moveTo(base.x, base.y - h);
      ctx.lineTo(base.x, base.y - h - 28 * z);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(base.x, base.y - h - 30 * z, 4 * z, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'spacedome': {
      drawGroundShadow(ctx, obj.x, obj.y, 85, 0, cam, 0.32);
      const rx = obj.radius * z;
      const ry = obj.radius * TILT_Y * z;

      // Alapgyűrű
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3 * z;
      ctx.beginPath();
      ctx.ellipse(base.x, base.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Átlátszó üvegkupola
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.beginPath();
      ctx.arc(base.x, base.y - 4 * z, rx * 0.92, Math.PI, 0);
      ctx.fill();
      ctx.stroke();

      // Fényes csillogás
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath();
      ctx.ellipse(base.x - rx * 0.3, base.y - rx * 0.45, rx * 0.22, rx * 0.1, -0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
}

export function drawParticles(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  cam: Camera
) {
  for (const pt of particles) {
    const p = worldToScreen(pt.x, pt.y, pt.z, cam);
    ctx.save();
    ctx.globalAlpha = pt.alpha * (pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, pt.size * cam.zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Munka célpont (világító gyűrű + ikon) kirajzolása a talajra.
 */
export function drawJobTarget(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  icon: string,
  cam: Camera,
  time: number
) {
  if (!isVisibleInCam(wx, wy, 120, cam)) return;
  const z = cam.zoom;
  const pos = worldToScreen(wx, wy, 0, cam);
  const pulse = 1 + Math.sin(time * 5) * 0.14;

  ctx.save();
  ctx.fillStyle = 'rgba(34, 197, 94, 0.25)';
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 3 * z;
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y, 44 * pulse * z, 44 * TILT_Y * pulse * z, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const bob = Math.sin(time * 4) * 5 * z;
  ctx.font = `${Math.round(24 * z)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon, pos.x, pos.y - 26 * z + bob);
  ctx.restore();
}

/**
 * 2.5D jármű kirajzolása (kisautó, traktor, quad), benne a sofőrrel, ha Soma vezet.
 */
export function drawVehicle(
  ctx: CanvasRenderingContext2D,
  veh: Vehicle,
  cam: Camera,
  driver: PlayerState | null,
  isNearby: boolean
) {
  const z = cam.zoom;
  drawGroundShadow(ctx, veh.x, veh.y, veh.radius * 1.15, veh.z, cam, 0.28);

  const base = worldToScreen(veh.x, veh.y, veh.z, cam);
  const speed = Math.hypot(veh.vx, veh.vy);
  const motorBounce = speed > 10 ? Math.sin(veh.bouncePhase) * 2.2 * z : 0;

  // Ha közel van Soma, finom kiemelő gyűrű a földön
  if (isNearby && !driver) {
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
    ctx.lineWidth = 3 * z;
    ctx.setLineDash([7 * z, 5 * z]);
    ctx.beginPath();
    ctx.ellipse(
      base.x,
      base.y,
      (veh.radius + 14) * z,
      (veh.radius + 14) * TILT_Y * z,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(base.x, base.y + motorBounce);
  ctx.scale(z, z);

  // Jármű iránya (balra vagy jobbra néz-e vízszintesen)
  const cos = Math.cos(veh.angle);
  const sin = Math.sin(veh.angle);
  const flipX = cos < -0.15 ? -1 : 1;
  const tilt = sin * 0.12;
  ctx.rotate(tilt);
  ctx.scale(flipX, 1);

  if (veh.kind === 'car') {
    // Kerekek
    for (const wx of [-22, 22]) {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(wx, -8, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(wx, -8, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Karosszéria alja
    ctx.fillStyle = veh.color;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-36, -28, 72, 20, 9);
    ctx.fill();
    ctx.stroke();

    // Nyitott kabin / szélvédő
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.roundRect(6, -42, 16, 16, 4);
    ctx.fill();
    ctx.stroke();

    // Fényszóró
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(33, -20, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (veh.kind === 'tractor') {
    // Nagy hátsó kerék + kis első kerék
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(-20, -13, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(-20, -13, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(24, -7, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(24, -7, 4, 0, Math.PI * 2);
    ctx.fill();

    // Traktor test
    ctx.fillStyle = veh.color;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-32, -34, 62, 22, 7);
    ctx.fill();
    ctx.stroke();

    // Kipufogó cső
    ctx.fillStyle = '#475569';
    ctx.fillRect(16, -48, 6, 16);

    // Fényszóró
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(29, -24, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (veh.kind === 'quad') {
    // Quad
    for (const wx of [-19, 19]) {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(wx, -9, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(wx, -9, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = veh.color;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-28, -26, 56, 16, 7);
    ctx.fill();
    ctx.stroke();

    // Kormány
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(12, -26);
    ctx.lineTo(16, -38);
    ctx.stroke();
  } else if (veh.kind === 'supercar') {
    // Porsche / Ferrari / Lamborghini sportkocsi!
    // Hátsó spoiler
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-38, -28, 12, 4);
    ctx.fillRect(-34, -24, 4, 8);

    // Kerekek (sportos felni)
    for (const wx of [-23, 23]) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(wx, -7, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(wx, -7, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Áramvonalas karosszéria
    ctx.fillStyle = veh.color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-36, -10);
    ctx.lineTo(-34, -22);
    ctx.lineTo(-10, -32);
    ctx.lineTo(14, -30);
    ctx.lineTo(38, -18);
    ctx.lineTo(38, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sötétített sport szélvédő
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-6, -30);
    ctx.lineTo(12, -28);
    ctx.lineTo(22, -20);
    ctx.lineTo(-8, -20);
    ctx.closePath();
    ctx.fill();

    // Fényszóró
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(35, -16, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (veh.kind === 'flyingcar') {
    // Repülőautó világító hajtóművekkel!
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(-20, -4, 9, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(20, -4, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = veh.color;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-36, -24, 72, 18, 9);
    ctx.fill();
    ctx.stroke();

    // Üvegkupola
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.arc(4, -24, 15, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
  }

  // Ha Soma vezeti a járművet, kilátszik a feje és a válla!
  if (driver) {
    const seatX = veh.kind === 'tractor' ? -8 : -4;
    const seatY = veh.kind === 'quad' ? -30 : -33;
    const headBob = driver.headOffX * 5;

    ctx.save();
    ctx.translate(seatX + headBob, seatY);

    // Váll / törzs teteje
    ctx.fillStyle = driver.color;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-11, -4, 22, 12, 6);
    ctx.fill();
    ctx.stroke();

    // Fej
    ctx.beginPath();
    ctx.ellipse(0, -14, 14, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Vidám szemek és mosoly
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(2, -16, 3.3, 0, Math.PI * 2);
    ctx.arc(10, -16, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(3, -16, 1.7, 0, Math.PI * 2);
    ctx.arc(11, -16, 1.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(6, -11, 3.2, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.restore();
  } else if (veh.npcDriverColor) {
    // Ha NPC vezeti az autót, kilátszik az ő feje is!
    const seatX = veh.kind === 'tractor' ? -8 : -4;
    const seatY = veh.kind === 'quad' ? -30 : -33;
    ctx.save();
    ctx.translate(seatX, seatY);
    ctx.fillStyle = veh.npcDriverColor;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-10, -4, 20, 11, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(0, -13, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(3, -14, 1.5, 0, Math.PI * 2);
    ctx.arc(8, -14, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Madarak, kacsák, bárányok és nyuszik kirajzolása 2.5D-ben.
 */
export function drawAnimal(
  ctx: CanvasRenderingContext2D,
  animal: Animal,
  cam: Camera,
  time: number,
  rider: PlayerState | null = null,
  isNearby = false
) {
  if (!isVisibleInCam(animal.x, animal.y, 140, cam)) return;
  const z = cam.zoom;
  const flipX = Math.cos(animal.facing) < -0.1 ? -1 : 1;

  if (animal.kind === 'horse' || animal.kind === 'bear') {
    drawGroundShadow(ctx, animal.x, animal.y, 34, animal.z, cam, 0.28);
    const pos = worldToScreen(animal.x, animal.y, animal.z, cam);

    if (isNearby && !rider) {
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
      ctx.lineWidth = 3 * z;
      ctx.setLineDash([7 * z, 5 * z]);
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y, 44 * z, 44 * TILT_Y * z, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const spd = Math.hypot(animal.vx, animal.vy);
    const gallop = spd > 15 ? Math.sin(time * 14 + animal.phase) : 0;
    const bounce = Math.abs(gallop) * 3.5 * z;

    ctx.save();
    ctx.translate(pos.x, pos.y - bounce);
    ctx.scale(z * flipX, z);

    if (animal.kind === 'horse') {
      // Lábak
      ctx.strokeStyle = animal.color === '#f8fafc' ? '#94a3b8' : '#1e293b';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      for (const [lx, swing] of [
        [-16, gallop * 6],
        [-9, -gallop * 6],
        [12, -gallop * 6],
        [18, gallop * 6],
      ]) {
        ctx.beginPath();
        ctx.moveTo(lx, -18);
        ctx.lineTo(lx + swing, 0);
        ctx.stroke();
      }

      // Farok
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-24, -28);
      ctx.quadraticCurveTo(-34, -22, -31, -10);
      ctx.stroke();

      // Test
      ctx.fillStyle = animal.color;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-26, -38, 52, 22, 11);
      ctx.fill();
      ctx.stroke();

      // Nyak és fej
      ctx.beginPath();
      ctx.roundRect(14, -56, 15, 24, 6);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(28, -54, 12, 7.5, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Sörény és fülek
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(11, -57, 6, 18, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(24, -62, 3, 0, Math.PI * 2);
      ctx.fill();

      // Szem
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(28, -56, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Szelíd mackó
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      for (const [lx, swing] of [
        [-15, gallop * 5],
        [-7, -gallop * 5],
        [10, -gallop * 5],
        [17, gallop * 5],
      ]) {
        ctx.beginPath();
        ctx.moveTo(lx, -16);
        ctx.lineTo(lx + swing, 0);
        ctx.stroke();
      }

      // Mackó test
      ctx.fillStyle = animal.color;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -28, 28, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Mackó fej és kerek fülek
      ctx.beginPath();
      ctx.arc(21, -46, 8, 0, Math.PI * 2);
      ctx.arc(31, -46, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(25, -36, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pofa és orr
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.ellipse(33, -34, 6, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(36, -35, 2.5, 0, Math.PI * 2);
      ctx.arc(27, -39, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ha Soma lovagol rajta, a hátán ül és lötyög!
    if (rider) {
      const headBob = rider.headOffX * 5;
      ctx.save();
      ctx.translate(-2 + headBob, -42);

      // Lábak lelógva az állat oldalán
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(3, 14);
      ctx.stroke();

      // Törzs
      ctx.fillStyle = rider.color;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-11, -18, 22, 20, 8);
      ctx.fill();
      ctx.stroke();

      // Fej
      ctx.beginPath();
      ctx.ellipse(0, -29, 13.5, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Szemek és mosoly
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(2, -31, 3.2, 0, Math.PI * 2);
      ctx.arc(10, -31, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(3, -31, 1.6, 0, Math.PI * 2);
      ctx.arc(11, -31, 1.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(6, -26, 3.2, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
    return;
  }

  if (animal.kind === 'npc') {
    drawGroundShadow(ctx, animal.x, animal.y, 16, animal.z, cam, 0.22);
    const pos = worldToScreen(animal.x, animal.y, animal.z, cam);
    const spd = Math.hypot(animal.vx, animal.vy);
    const swing = spd > 10 ? Math.sin(time * 10 + animal.phase) * 5 : 0;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(z * flipX, z);

    // Lábak
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.lineTo(-4 + swing, 0);
    ctx.moveTo(4, -12);
    ctx.lineTo(4 - swing, 0);
    ctx.stroke();

    // Póló / törzs
    ctx.fillStyle = animal.color;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-10, -30, 20, 19, 7);
    ctx.fill();
    ctx.stroke();

    // Fej
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(0, -39, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Szemek
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(3, -40, 1.5, 0, Math.PI * 2);
    ctx.arc(7, -40, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (animal.kind === 'spacejelly') {
    drawGroundShadow(ctx, animal.x, animal.y, 16, animal.z, cam, 0.2);
    const pos = worldToScreen(animal.x, animal.y, animal.z, cam);
    const bob = Math.sin(time * 3 + animal.phase) * 6 * z;
    ctx.save();
    ctx.translate(pos.x, pos.y + bob);
    ctx.scale(z, z);

    ctx.strokeStyle = animal.color;
    ctx.lineWidth = 2.5;
    for (const tx of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.moveTo(tx, 0);
      ctx.quadraticCurveTo(tx + Math.sin(time * 6 + tx) * 4, 10, tx, 18);
      ctx.stroke();
    }
    ctx.fillStyle = animal.color;
    ctx.beginPath();
    ctx.arc(0, 0, 13, Math.PI, 0);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (animal.kind === 'ufo') {
    drawGroundShadow(ctx, animal.x, animal.y, 20, animal.z, cam, 0.2);
    const pos = worldToScreen(animal.x, animal.y, animal.z, cam);
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(z, z);

    // Üvegkupola
    ctx.fillStyle = '#bae6fd';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -5, 10, Math.PI, 0);
    ctx.fill();
    ctx.stroke();

    // Csészealj
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.ellipse(0, -2, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fények
    ctx.fillStyle = '#facc15';
    for (const lx of [-10, 0, 10]) {
      ctx.beginPath();
      ctx.arc(lx, -2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (animal.kind === 'alien') {
    drawGroundShadow(ctx, animal.x, animal.y, 16, animal.z, cam, 0.24);
    const pos = worldToScreen(animal.x, animal.y, animal.z, cam);
    const bob = Math.sin(time * 5 + animal.phase) * 3 * z;
    ctx.save();
    ctx.translate(pos.x, pos.y + bob);
    ctx.scale(z * flipX, z);

    // Test
    ctx.fillStyle = animal.color;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-10, -24, 20, 22, 9);
    ctx.fill();
    ctx.stroke();

    // Antenna
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(0, -33);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, -35, 3, 0, Math.PI * 2);
    ctx.fill();

    // Nagy űrlény szemek (3 db!)
    for (const [ex, ey] of [
      [-4, -15],
      [4, -15],
      [0, -20],
    ]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex, ey, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ex + 0.6, ey, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (animal.kind === 'bird') {
    drawGroundShadow(ctx, animal.x, animal.y, 12, animal.z, cam, 0.18);
    const pos = worldToScreen(animal.x, animal.y, animal.z, cam);
    const flap = Math.sin(time * 14 + animal.phase) * 9;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(z * flipX, z);

    // Szárnyak
    ctx.strokeStyle = animal.color;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, -flap);
    ctx.quadraticCurveTo(-4, -4 - flap * 0.4, 0, 0);
    ctx.quadraticCurveTo(4, -4 - flap * 0.4, 10, -flap);
    ctx.stroke();

    // Test és csőr
    ctx.fillStyle = animal.color;
    ctx.beginPath();
    ctx.ellipse(0, 1, 6.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(10, 1.5);
    ctx.lineTo(6, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  if (animal.kind === 'duck') {
    const pos = worldToScreen(animal.x, animal.y, animal.z, cam);
    const bob = Math.sin(time * 4 + animal.phase) * 1.5 * z;
    ctx.save();
    ctx.translate(pos.x, pos.y + bob);
    ctx.scale(z * flipX, z);

    // Vízgyűrű a kacsa körül
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 1, 14, 8, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Test
    ctx.fillStyle = animal.color;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, -5, 11, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fej
    ctx.beginPath();
    ctx.arc(7, -13, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Csőr és szem
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(13, -12, 4, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(9, -14.5, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (animal.kind === 'sheep') {
    drawGroundShadow(ctx, animal.x, animal.y, 18, animal.z, cam, 0.22);
    const pos = worldToScreen(animal.x, animal.y, animal.z, cam);
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(z * flipX, z);

    // Lábak
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    for (const lx of [-8, -3, 5, 9]) {
      ctx.beginPath();
      ctx.moveTo(lx, -7);
      ctx.lineTo(lx, 0);
      ctx.stroke();
    }

    // Gyapjas test
    ctx.fillStyle = animal.color;
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.8;
    for (const [cx, cy, r] of [
      [-6, -13, 8.5],
      [4, -14, 9],
      [-1, -18, 8.5],
      [7, -10, 7],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Sötét fej és fül
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.ellipse(13, -14, 6.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(15, -15, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Nyuszi
  drawGroundShadow(ctx, animal.x, animal.y, 11, animal.z, cam, 0.2);
  const pos = worldToScreen(animal.x, animal.y, animal.z, cam);
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.scale(z * flipX, z);

  // Pamut farok
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-9, -6, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Test
  ctx.fillStyle = animal.color;
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.ellipse(0, -6, 9, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fej
  ctx.beginPath();
  ctx.arc(6, -12, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hosszú fülek
  ctx.beginPath();
  ctx.ellipse(4, -21, 2.2, 5.5, -0.15, 0, Math.PI * 2);
  ctx.ellipse(8, -21, 2.2, 5.5, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Szem és rózsaszín orr
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(8, -13, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.arc(11.2, -11.5, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

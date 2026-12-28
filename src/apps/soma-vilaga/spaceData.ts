import { drawGroundShadow, TILT_Y, worldToScreen, type Camera } from './projection';
import type { Animal, Vehicle, WorldConfig, WorldObject } from './types';

export const SPACE_CONFIG: WorldConfig = {
  width: 16000,
  height: 12000,
  halfW: 8000,
  halfH: 6000,
};

function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createSpaceObjects(): WorldObject[] {
  const objects: WorldObject[] = [];
  let idCounter = 1;
  const nextId = (p: string) => `sp-${p}-${idCounter++}`;
  const rand = seededRandom(7777);

  // Visszatérő rakéta az űr-bázis közepén
  objects.push({
    id: 'space-rocket',
    kind: 'rocket',
    x: 0,
    y: -90,
    z: 0,
    radius: 44,
    height: 150,
  });

  // Űr-tábla
  objects.push({
    id: nextId('sign'),
    kind: 'signpost',
    x: 130,
    y: -140,
    z: 0,
    radius: 16,
    height: 74,
    label: 'Holdbázis',
  });

  // Űr-boltok és Űr-büfék a központban
  objects.push({
    id: 'sp-shop-fashion',
    kind: 'shop',
    x: -340,
    y: -240,
    z: 0,
    radius: 58,
    height: 105,
    label: 'Űr-Divatbolt',
    color: '#8b5cf6',
  });
  objects.push({
    id: 'sp-buffet',
    kind: 'buffet',
    x: 340,
    y: -240,
    z: 0,
    radius: 56,
    height: 98,
    label: 'Űr-Büfé',
    color: '#06b6d4',
  });
  objects.push({
    id: 'sp-salon',
    kind: 'salon',
    x: -340,
    y: 220,
    z: 0,
    radius: 64,
    height: 110,
    label: 'Űr-Szalon',
  });
  objects.push({
    id: 'sp-petshop',
    kind: 'petshop',
    x: 340,
    y: 220,
    z: 0,
    radius: 58,
    height: 105,
    label: 'Űr-Kedvencbolt',
    color: '#10b981',
  });

  // Űrvárosok (kupolák + neon felhőkarcolók!)
  const spaceCities = [
    { x: 0, y: -850 },
    { x: -2600, y: -1800 },
    { x: 2800, y: -1700 },
    { x: -2700, y: 2000 },
    { x: 2600, y: 1900 },
  ];
  for (const sc of spaceCities) {
    objects.push({
      id: nextId('dome'),
      kind: 'spacedome',
      x: sc.x,
      y: sc.y,
      z: 0,
      radius: 78,
      height: 110,
      color: '#38bdf8',
    });
    for (const [ox, oy, h] of [
      [-180, -140, 230],
      [180, -140, 250],
      [-170, 140, 200],
      [170, 140, 220],
    ]) {
      objects.push({
        id: nextId('sky'),
        kind: 'skyscraper',
        x: sc.x + ox,
        y: sc.y + oy,
        z: 0,
        radius: 54,
        height: h,
        color: '#312e81',
      });
    }
  }

  // Kráterek (átjárható, fényes holdkráterek)
  for (let i = 0; i < 42; i++) {
    const cx = (rand() - 0.5) * (SPACE_CONFIG.width - 1000);
    const cy = (rand() - 0.5) * (SPACE_CONFIG.height - 1000);
    if (Math.hypot(cx, cy) < 350) continue;
    objects.push({
      id: nextId('crater'),
      kind: 'crater',
      x: cx,
      y: cy,
      z: 0,
      radius: 75 + rand() * 85,
      height: 4,
      passable: true,
    });
  }

  // Világító űrkristályok
  const crystalColors = ['#a855f7', '#06b6d4', '#ec4899', '#38bdf8'];
  for (let i = 0; i < 140; i++) {
    const kx = (rand() - 0.5) * (SPACE_CONFIG.width - 600);
    const ky = (rand() - 0.5) * (SPACE_CONFIG.height - 600);
    if (Math.hypot(kx, ky) < 320) continue;
    objects.push({
      id: nextId('crystal'),
      kind: 'crystal',
      x: kx,
      y: ky,
      z: 0,
      radius: 26,
      height: 70 + (i % 3) * 18,
      color: crystalColors[i % crystalColors.length],
    });
  }

  // Űrnövények (világító gombák/növények)
  for (let i = 0; i < 110; i++) {
    const px = (rand() - 0.5) * (SPACE_CONFIG.width - 500);
    const py = (rand() - 0.5) * (SPACE_CONFIG.height - 500);
    if (Math.hypot(px, py) < 280) continue;
    objects.push({
      id: nextId('spaceplant'),
      kind: 'spaceplant',
      x: px,
      y: py,
      z: 0,
      radius: 18,
      height: 36,
      passable: true,
      color: i % 2 === 0 ? '#34d399' : '#f472b6',
    });
  }

  // Antigravitációs ugrópadok (trambulinok)
  for (let i = 0; i < 16; i++) {
    const tx = i === 0 ? -240 : (rand() - 0.5) * (SPACE_CONFIG.width - 1200);
    const ty = i === 0 ? 70 : (rand() - 0.5) * (SPACE_CONFIG.height - 1200);
    objects.push({
      id: nextId('trampoline'),
      kind: 'trampoline',
      x: tx,
      y: ty,
      z: 0,
      radius: 56,
      height: 22,
      standable: true,
      bounceAnim: 0,
    });
  }

  // Holdsziklák (rájuk lehet ugrani)
  for (let i = 0; i < 45; i++) {
    const rx = (rand() - 0.5) * (SPACE_CONFIG.width - 900);
    const ry = (rand() - 0.5) * (SPACE_CONFIG.height - 900);
    if (Math.hypot(rx, ry) < 350) continue;
    objects.push({
      id: nextId('rock'),
      kind: 'rock',
      x: rx,
      y: ry,
      z: 0,
      radius: 46 + rand() * 20,
      height: 34 + rand() * 16,
      standable: true,
      variant: i % 3,
    });
  }

  // Gyűjthető űrcsillagok
  for (let i = 0; i < 30; i++) {
    const sx = (rand() - 0.5) * (SPACE_CONFIG.width - 1000);
    const sy = (rand() - 0.5) * (SPACE_CONFIG.height - 1000);
    objects.push({
      id: nextId('star'),
      kind: 'star',
      x: sx,
      y: sy,
      z: 18,
      radius: 22,
      height: 36,
      passable: true,
    });
  }

  // Energiakerítés oszlopok a szélén
  const hw = SPACE_CONFIG.halfW - 45;
  const hh = SPACE_CONFIG.halfH - 45;
  const step = 280;
  for (let x = -hw; x <= hw; x += step) {
    objects.push({ id: nextId('fence'), kind: 'fence', x, y: -hh, z: 0, radius: 12, height: 44 });
    objects.push({ id: nextId('fence'), kind: 'fence', x, y: hh, z: 0, radius: 12, height: 44 });
  }
  for (let y = -hh + step; y < hh; y += step) {
    objects.push({ id: nextId('fence'), kind: 'fence', x: -hw, y, z: 0, radius: 12, height: 44 });
    objects.push({ id: nextId('fence'), kind: 'fence', x: hw, y, z: 0, radius: 12, height: 44 });
  }

  return objects;
}

export function createSpaceVehicles(): Vehicle[] {
  return [
    {
      id: 'sp-rover-1',
      kind: 'quad',
      name: 'Holdjáró',
      x: 210,
      y: 60,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 0,
      radius: 30,
      maxSpeed: 620,
      accel: 2100,
      color: '#e2e8f0',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'sp-rover-2',
      kind: 'car',
      name: 'Űrsikló',
      x: -2400,
      y: -1600,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 0.8,
      radius: 34,
      maxSpeed: 660,
      accel: 2200,
      color: '#38bdf8',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'sp-rover-3',
      kind: 'quad',
      name: 'Neon űrquad',
      x: 2600,
      y: 1800,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 2.5,
      radius: 30,
      maxSpeed: 620,
      accel: 2100,
      color: '#a855f7',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    // Repülőautók az űrben!
    {
      id: 'sp-fly-1',
      kind: 'flyingcar',
      name: 'Űr-Porsche',
      x: -160,
      y: 120,
      z: 22,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 0,
      radius: 34,
      maxSpeed: 880,
      accel: 2800,
      color: '#38bdf8',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'sp-fly-2',
      kind: 'flyingcar',
      name: 'Neon Repülőautó',
      x: 170,
      y: 140,
      z: 22,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 3.1,
      radius: 34,
      maxSpeed: 880,
      accel: 2800,
      color: '#ec4899',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'sp-fly-3',
      kind: 'flyingcar',
      name: 'Arany Űrsikló',
      x: 0,
      y: -650,
      z: 22,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 1.5,
      radius: 34,
      maxSpeed: 900,
      accel: 2900,
      color: '#facc15',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'sp-fly-4',
      kind: 'flyingcar',
      name: 'Lila Repülőautó',
      x: -2450,
      y: -1650,
      z: 22,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 0.4,
      radius: 34,
      maxSpeed: 880,
      accel: 2800,
      color: '#a855f7',
      wheelSpin: 0,
      bouncePhase: 0,
    },
  ];
}

export function createSpaceAnimals(): Animal[] {
  const animals: Animal[] = [];
  const rand = seededRandom(8888);
  let idx = 1;

  // Barátságos űrlények
  const alienColors = ['#4ade80', '#a78bfa', '#22d3ee', '#f472b6'];
  for (let i = 0; i < 56; i++) {
    const ax = (rand() - 0.5) * (SPACE_CONFIG.width - 1000);
    const ay = (rand() - 0.5) * (SPACE_CONFIG.height - 1000);
    animals.push({
      id: `alien-${idx++}`,
      kind: 'alien',
      x: ax,
      y: ay,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: rand() * Math.PI * 2,
      homeX: ax,
      homeY: ay,
      wanderTimer: rand() * 3,
      phase: rand() * Math.PI * 2,
      color: alienColors[i % alienColors.length],
    });
  }

  // Világító űr-medúzák
  const jellyColors = ['#22d3ee', '#f472b6', '#c084fc', '#fde047'];
  for (let i = 0; i < 26; i++) {
    const jx = (rand() - 0.5) * (SPACE_CONFIG.width - 1000);
    const jy = (rand() - 0.5) * (SPACE_CONFIG.height - 1000);
    animals.push({
      id: `jelly-${idx++}`,
      kind: 'spacejelly',
      x: jx,
      y: jy,
      z: 36 + rand() * 25,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: rand() * Math.PI * 2,
      homeX: jx,
      homeY: jy,
      wanderTimer: rand() * 3,
      phase: rand() * Math.PI * 2,
      color: jellyColors[i % jellyColors.length],
    });
  }

  // Mini UFO-k az űrégen
  for (let i = 0; i < 28; i++) {
    const ux = (rand() - 0.5) * (SPACE_CONFIG.width - 1200);
    const uy = (rand() - 0.5) * (SPACE_CONFIG.height - 1200);
    animals.push({
      id: `ufo-${idx++}`,
      kind: 'ufo',
      x: ux,
      y: uy,
      z: 95 + rand() * 45,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: rand() * Math.PI * 2,
      homeX: ux,
      homeY: uy,
      wanderTimer: 0,
      phase: rand() * Math.PI * 2,
      color: '#38bdf8',
    });
  }

  return animals;
}

/**
 * A megdöntött 2.5D holdfelszín és csillagos űr háttér kirajzolása.
 */
export function drawSpaceTerrain(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  time: number
) {
  const { width, height } = cam;

  // Mély űr háttér
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#040714');
  bgGrad.addColorStop(1, '#111936');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Csillagok a háttérben (kamera-függő parallaxis)
  ctx.save();
  for (let i = 0; i < 75; i++) {
    const sx = ((i * 397 - cam.x * 0.08) % width + width) % width;
    const sy = ((i * 251 - cam.y * 0.05) % height + height) % height;
    const twinkle = 0.45 + Math.sin(time * 2.5 + i) * 0.4;
    ctx.fillStyle = `rgba(255, 255, 255, ${twinkle.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, (i % 3 === 0 ? 2.1 : 1.2), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Távoli gyűrűs bolygó a jobb felső sarokban
  ctx.save();
  const px = width * 0.82;
  const py = height * 0.16;
  ctx.fillStyle = '#a855f7';
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.arc(px, py, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e9d5ff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(px, py, 58, 13, -0.25, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Holdfelszín téglalap
  const tl = worldToScreen(-SPACE_CONFIG.halfW, -SPACE_CONFIG.halfH, 0, cam);
  const br = worldToScreen(SPACE_CONFIG.halfW, SPACE_CONFIG.halfH, 0, cam);
  const worldW = br.x - tl.x;
  const worldH = br.y - tl.y;

  const moonGrad = ctx.createLinearGradient(tl.x, tl.y, tl.x, br.y);
  moonGrad.addColorStop(0, '#334155');
  moonGrad.addColorStop(0.5, '#475569');
  moonGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = moonGrad;
  ctx.beginPath();
  ctx.roundRect(tl.x, tl.y, worldW, worldH, 28 * cam.zoom);
  ctx.fill();

  // Neon ciánkék rács a holdfelszínen
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1.5;
  const gridStep = 160;
  const viewHalfW = (cam.width * 0.5) / cam.zoom + gridStep;
  const viewHalfH = (cam.height * 0.5) / (TILT_Y * cam.zoom) + gridStep;
  const minGx = Math.max(-SPACE_CONFIG.halfW + gridStep, Math.floor((cam.x - viewHalfW) / gridStep) * gridStep);
  const maxGx = Math.min(SPACE_CONFIG.halfW - gridStep, Math.ceil((cam.x + viewHalfW) / gridStep) * gridStep);
  const minGy = Math.max(-SPACE_CONFIG.halfH + gridStep, Math.floor((cam.y - viewHalfH) / gridStep) * gridStep);
  const maxGy = Math.min(SPACE_CONFIG.halfH - gridStep, Math.ceil((cam.y + viewHalfH) / gridStep) * gridStep);

  for (let gx = minGx; gx <= maxGx; gx += gridStep) {
    const p1 = worldToScreen(gx, Math.max(-SPACE_CONFIG.halfH, minGy), 0, cam);
    const p2 = worldToScreen(gx, Math.min(SPACE_CONFIG.halfH, maxGy), 0, cam);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  for (let gy = minGy; gy <= maxGy; gy += gridStep) {
    const p1 = worldToScreen(Math.max(-SPACE_CONFIG.halfW, minGx), gy, 0, cam);
    const p2 = worldToScreen(Math.min(SPACE_CONFIG.halfW, maxGx), gy, 0, cam);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  ctx.restore();

  // Központi holdbázis kilövő-tér + neon űr-autóutak
  ctx.save();
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 46 * cam.zoom;
  ctx.lineCap = 'round';
  const rL = worldToScreen(-4500, 0, 0, cam);
  const rR = worldToScreen(4500, 0, 0, cam);
  const rT = worldToScreen(0, -3500, 0, cam);
  const rB = worldToScreen(0, 3500, 0, cam);
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.moveTo(rL.x, rL.y);
  ctx.lineTo(rR.x, rR.y);
  ctx.moveTo(rT.x, rT.y);
  ctx.lineTo(rB.x, rB.y);
  ctx.stroke();
  ctx.restore();

  const center = worldToScreen(0, 0, 0, cam);
  ctx.save();
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3 * cam.zoom;
  ctx.beginPath();
  ctx.ellipse(center.x, center.y, 195 * cam.zoom, 195 * TILT_Y * cam.zoom, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * 2.5D Űrrakéta kirajzolása kilövőállással és lángokkal.
 */
export function drawRocket(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  wz: number,
  cam: Camera,
  time: number,
  isLaunching: boolean,
  isNearby: boolean
) {
  const z = cam.zoom;
  drawGroundShadow(ctx, wx, wy, 56, wz, cam, 0.32);

  // Kilövőállás a talajon
  const pad = worldToScreen(wx, wy, 0, cam);
  ctx.save();
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3 * z;
  ctx.beginPath();
  ctx.ellipse(pad.x, pad.y, 64 * z, 64 * TILT_Y * z, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (isNearby && !isLaunching) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.95)';
    ctx.lineWidth = 3 * z;
    ctx.setLineDash([8 * z, 6 * z]);
    ctx.beginPath();
    ctx.ellipse(pad.x, pad.y, 78 * z, 78 * TILT_Y * z, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  const shakeX = isLaunching ? (Math.random() - 0.5) * 6 * z : 0;
  const base = worldToScreen(wx, wy, wz, cam);

  ctx.save();
  ctx.translate(base.x + shakeX, base.y);
  ctx.scale(z, z);

  // Lángok felszálláskor
  if (isLaunching) {
    const flameLen = 45 + Math.sin(time * 45) * 18;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(-16, -8);
    ctx.lineTo(0, flameLen);
    ctx.lineTo(16, -8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(-9, -8);
    ctx.lineTo(0, flameLen * 0.65);
    ctx.lineTo(9, -8);
    ctx.closePath();
    ctx.fill();
  }

  // Rakéta szárnyak (piros)
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-24, -22);
  ctx.lineTo(-42, 0);
  ctx.lineTo(-22, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(24, -22);
  ctx.lineTo(42, 0);
  ctx.lineTo(22, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rakéta törzs (fehér-ezüst)
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(0, -68, 28, 66, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Piros orrkúp
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, -68, 28, 66, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(-35, -140, 70, 38);
  ctx.restore();

  // Kerek ablak
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(0, -76, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(-4, -80, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

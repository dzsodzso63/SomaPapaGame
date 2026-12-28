import { PRESET_TRANSFORMERS } from './transformersCatalog';
import { generatePlanetWorld } from './spaceWorlds';
import {
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type AnimalKind,
  type BridgeRect,
  type BuildingKind,
  type EnergonCrystal,
  type EvilBase,
  type EvilTransformer,
  type RoadSegment,
  type SecretAgentNpc,
  type StreetPoop,
  type TrafficCar,
  type TransformerHouse,
  type TransformersWorld,
  type TreeKind,
  type WorldAnimal,
  type WorldBuilding,
  type WorldRock,
  type WorldTree,
} from './types';

// Deterministic-friendly PRNG helper
function createRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function getRiverCenterX(y: number): number {
  return 2820 + Math.sin(y * 0.0014) * 140 + Math.cos(y * 0.0006) * 70;
}

export function getRiverHalfWidth(y: number): number {
  return 105 + Math.sin(y * 0.002) * 18;
}

export function isPointInRiver(x: number, y: number, bridges: BridgeRect[]): boolean {
  for (const b of bridges) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      return false;
    }
  }
  const cx = getRiverCenterX(y);
  const hw = getRiverHalfWidth(y);
  return Math.abs(x - cx) < hw;
}

export function createInitialWorld(seed = 2026): TransformersWorld {
  const rand = createRng(seed);

  const cityEndX = 2580;
  const roadWidth = 110;

  // Horizontal and vertical city roads
  const hRoadYs = [650, 1450, 2250, 3050, 3950, 4850];
  const vRoadXs = [550, 1250, 1950, 2450];

  const roads: RoadSegment[] = [];
  for (const y of hRoadYs) {
    roads.push({
      x: 120,
      y: y - roadWidth / 2,
      w: cityEndX - 120,
      h: roadWidth,
      axis: 'h',
    });
  }
  for (const x of vRoadXs) {
    roads.push({
      x: x - roadWidth / 2,
      y: 120,
      w: roadWidth,
      h: WORLD_HEIGHT - 240,
      axis: 'v',
    });
  }

  // 3 wide bridges across the river into the forest
  const bridgeYs = [1450, 3050, 4850];
  const bridges: BridgeRect[] = bridgeYs.map((by) => ({
    x: cityEndX - 40,
    y: by - 70,
    w: 560,
    h: 140,
  }));

  // Extend main roads slightly over bridges into forest trailheads
  for (const by of bridgeYs) {
    roads.push({
      x: cityEndX,
      y: by - roadWidth / 2,
      w: 520,
      h: roadWidth,
      axis: 'h',
    });
  }

  const parkRect = { x: 640, y: 2340, w: 520, h: 620 };

  const overlapsRoadOrPark = (x: number, y: number, w: number, h: number, pad = 24): boolean => {
    const rx = x - pad;
    const ry = y - pad;
    const rw = w + pad * 2;
    const rh = h + pad * 2;

    if (
      rx < parkRect.x + parkRect.w &&
      rx + rw > parkRect.x &&
      ry < parkRect.y + parkRect.h &&
      ry + rh > parkRect.y
    ) {
      return true;
    }

    for (const r of roads) {
      if (rx < r.x + r.w && rx + rw > r.x && ry < r.y + r.h && ry + rh > r.y) {
        return true;
      }
    }
    return false;
  };

  // Generate city buildings inside blocks
  const buildings: WorldBuilding[] = [];
  const wallPalette = [
    '#475569',
    '#64748b',
    '#334155',
    '#7c2d12',
    '#9a3412',
    '#1e3a8a',
    '#312e81',
    '#713f12',
    '#3f3f46',
  ];
  const roofPalette = ['#1e293b', '#334155', '#475569', '#57534e', '#1e1b4b', '#451a03'];
  const kinds: BuildingKind[] = ['skyscraper', 'apartment', 'shop', 'house', 'tower', 'garage'];

  let bId = 1;
  const xBlocks = [
    [160, 460],
    [640, 1160],
    [1340, 1860],
    [2040, 2360],
  ];
  const yBlocks = [
    [160, 560],
    [740, 1360],
    [1540, 2160],
    [2340, 2960],
    [3140, 3860],
    [4040, 4760],
    [4940, 5660],
  ];

  for (const [bx0, bx1] of xBlocks) {
    for (const [by0, by1] of yBlocks) {
      const blockW = bx1 - bx0;
      const blockH = by1 - by0;
      const count = blockW > 380 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const bw = 110 + rand() * Math.min(130, blockW * 0.45);
        const bh = 110 + rand() * Math.min(150, blockH * 0.35);
        const bx = bx0 + rand() * Math.max(10, blockW - bw);
        const by = by0 + rand() * Math.max(10, blockH - bh);

        if (overlapsRoadOrPark(bx, by, bw, bh, 18)) continue;

        let overlapsBuilding = false;
        for (const other of buildings) {
          if (
            bx < other.x + other.w + 22 &&
            bx + bw + 22 > other.x &&
            by < other.y + other.h + 22 &&
            by + bh + 22 > other.y
          ) {
            overlapsBuilding = true;
            break;
          }
        }
        if (overlapsBuilding) continue;

        const kind = kinds[Math.floor(rand() * kinds.length)];
        const height3d =
          kind === 'skyscraper' || kind === 'tower'
            ? 44 + rand() * 34
            : kind === 'apartment'
              ? 28 + rand() * 18
              : 16 + rand() * 12;

        buildings.push({
          id: bId++,
          x: bx,
          y: by,
          w: bw,
          h: bh,
          height3d,
          kind,
          wallColor: wallPalette[Math.floor(rand() * wallPalette.length)],
          roofColor: roofPalette[Math.floor(rand() * roofPalette.length)],
          windowSeed: Math.floor(rand() * 10000),
        });
      }
    }
  }

  // Give every Transformer its own dedicated House in the City!
  const transformerHouses: TransformerHouse[] = [];
  PRESET_TRANSFORMERS.forEach((tf, idx) => {
    const b = buildings[idx % buildings.length];
    if (!b) return;
    b.roofColor = tf.primaryColor;
    b.kind = 'house';
    transformerHouses.push({
      id: idx + 1,
      ownerId: tf.id,
      ownerName: tf.name,
      color: tf.primaryColor,
      x: b.x,
      y: b.y,
      w: b.w,
      h: b.h,
    });
  });

  // Friendly Secret Agent City Defenders
  const secretAgents: SecretAgentNpc[] = [];
  for (let i = 0; i < 12; i++) {
    const tf = PRESET_TRANSFORMERS[i % PRESET_TRANSFORMERS.length];
    const ax = 300 + rand() * (cityEndX - 500);
    const ay = 350 + rand() * (WORLD_HEIGHT - 700);
    secretAgents.push({
      id: i + 1,
      name: `Ügynök (${tf.name})`,
      x: ax,
      y: ay,
      angle: rand() * Math.PI * 2,
      color: tf.primaryColor,
      homeX: ax,
      homeY: ay,
      timer: 1 + rand() * 3,
    });
  }

  // Lots of colorful civilian people across the city, park, and world
  const civilianNames = [
    'Anna', 'Bence', 'Lili', 'Máté', 'Zsófi', 'Dávid', 'Peti', 'Kata',
    'Marci', 'Sára', 'Gergő', 'Emma', 'Dani', 'Nóri', 'Balázs', 'Hanna',
    'Tomi', 'Réka', 'Áron', 'Luca', 'Levi', 'Dóra', 'Ádám', 'Jázmin',
    'Bálint', 'Zsani', 'Kristóf', 'Fanni', 'Olivér', 'Maja',
  ];
  const shirtColors = [
    '#ef4444', '#f97316', '#f59e0b', '#10b981', '#06b6d4',
    '#3b82f6', '#8b5cf6', '#ec4899', '#84cc16', '#14b8a6',
  ];
  const hairColors = ['#1e293b', '#78350f', '#d97706', '#facc15', '#991b1b', '#475569'];
  for (let i = 0; i < 140; i++) {
    // 80% in the city & park, 20% exploring the forest/meadows
    const inCity = i < 112;
    const cx = inCity
      ? 220 + rand() * (cityEndX - 380)
      : 3000 + rand() * (WORLD_WIDTH - 3250);
    const cy = 220 + rand() * (WORLD_HEIGHT - 440);
    secretAgents.push({
      id: 100 + i,
      name: civilianNames[i % civilianNames.length],
      x: cx,
      y: cy,
      angle: rand() * Math.PI * 2,
      color: shirtColors[Math.floor(rand() * shirtColors.length)],
      hairColor: hairColors[Math.floor(rand() * hairColors.length)],
      homeX: cx,
      homeY: cy,
      timer: 1 + rand() * 3,
      isCivilian: true,
    });
  }

  // Generate Trees: City Park trees + Great Forest trees
  const trees: WorldTree[] = [];
  let tId = 1;
  const treeKinds: TreeKind[] = ['pine', 'oak', 'birch', 'bush'];
  const pineColors = ['#166534', '#15803d', '#14532d', '#1e6b3a'];
  const oakColors = ['#22c55e', '#16a34a', '#4d7c0f', '#65a30d'];
  const birchColors = ['#84cc16', '#a3e635', '#eab308'];

  const pickTreeTint = (kind: TreeKind) => {
    if (kind === 'pine') return pineColors[Math.floor(rand() * pineColors.length)];
    if (kind === 'birch') return birchColors[Math.floor(rand() * birchColors.length)];
    return oakColors[Math.floor(rand() * oakColors.length)];
  };

  // Park trees
  for (let i = 0; i < 34; i++) {
    const tx = parkRect.x + 35 + rand() * (parkRect.w - 70);
    const ty = parkRect.y + 35 + rand() * (parkRect.h - 70);
    // Leave fountain center clear
    if (Math.hypot(tx - (parkRect.x + parkRect.w / 2), ty - (parkRect.y + parkRect.h / 2)) < 95) {
      continue;
    }
    const kind: TreeKind = rand() < 0.6 ? 'oak' : 'bush';
    trees.push({
      id: tId++,
      x: tx,
      y: ty,
      radius: kind === 'bush' ? 16 + rand() * 8 : 26 + rand() * 14,
      kind,
      tint: pickTreeTint(kind),
      swayOffset: rand() * Math.PI * 2,
    });
  }

  // Huge Meadow & Enclosed Palace inside the forest
  const palX = 4160;
  const palY = 2560;
  const palW = 980;
  const palH = 980;
  const wallT = 46;
  const gateSize = 180;
  const evilBase: EvilBase = {
    meadowX: 3840,
    meadowY: 2280,
    meadowW: 1620,
    meadowH: 1540,
    x: palX,
    y: palY,
    w: palW,
    h: palH,
    walls: [
      // North solid wall
      { x: palX, y: palY, w: palW, h: wallT },
      // East solid wall
      { x: palX + palW - wallT, y: palY, w: wallT, h: palH },
      // West wall with center entrance gate
      { x: palX, y: palY, w: wallT, h: (palH - gateSize) / 2 },
      { x: palX, y: palY + (palH + gateSize) / 2, w: wallT, h: (palH - gateSize) / 2 },
      // South wall with center gate
      { x: palX, y: palY + palH - wallT, w: (palW - gateSize) / 2, h: wallT },
      { x: palX + (palW + gateSize) / 2, y: palY + palH - wallT, w: (palW - gateSize) / 2, h: wallT },
    ],
  };

  // Forest trees (east of river, plus a few along riverbank)
  for (let i = 0; i < 660; i++) {
    const tx = 3040 + rand() * (WORLD_WIDTH - 3180);
    const ty = 140 + rand() * (WORLD_HEIGHT - 280);

    // Keep the Great Meadow clear of dense random trees
    if (
      tx > evilBase.meadowX + 40 &&
      tx < evilBase.meadowX + evilBase.meadowW - 40 &&
      ty > evilBase.meadowY + 40 &&
      ty < evilBase.meadowY + evilBase.meadowH - 40
    ) {
      continue;
    }

    // Keep bridge trailheads clear
    let nearBridgeRoad = false;
    for (const by of bridgeYs) {
      if (tx < 3350 && Math.abs(ty - by) < 110) {
        nearBridgeRoad = true;
        break;
      }
    }
    if (nearBridgeRoad) continue;

    // Keep river clear
    if (Math.abs(tx - getRiverCenterX(ty)) < getRiverHalfWidth(ty) + 45) continue;

    // Natural forest clearings
    const clearingNoise = Math.sin(tx * 0.0022) * Math.cos(ty * 0.0022);
    if (clearingNoise > 0.62 && rand() < 0.85) continue;

    const kind = treeKinds[Math.floor(rand() * treeKinds.length)];
    const radius = kind === 'bush' ? 15 + rand() * 10 : 26 + rand() * 20;

    // Avoid tight overlaps
    let tooClose = false;
    for (let j = Math.max(0, trees.length - 40); j < trees.length; j++) {
      const other = trees[j];
      if (Math.hypot(tx - other.x, ty - other.y) < radius + other.radius - 6) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    trees.push({
      id: tId++,
      x: tx,
      y: ty,
      radius,
      kind,
      tint: pickTreeTint(kind),
      swayOffset: rand() * Math.PI * 2,
    });
  }

  // Tactical cover rocks inside the Palace courtyard & Great Meadow
  const rocks: WorldRock[] = [];
  let rId = 1;
  // Rocks inside the enclosed Palace courtyard so you can hide behind them!
  const palaceRockSpots = [
    [palX + 180, palY + 210],
    [palX + 490, palY + 180],
    [palX + 790, palY + 210],
    [palX + 220, palY + 490],
    [palX + 760, palY + 490],
    [palX + 180, palY + 770],
    [palX + 490, palY + 790],
    [palX + 790, palY + 770],
    [palX + 350, palY + 350],
    [palX + 630, palY + 350],
    [palX + 350, palY + 630],
    [palX + 630, palY + 630],
  ];
  for (const [rx, ry] of palaceRockSpots) {
    rocks.push({
      id: rId++,
      x: rx,
      y: ry,
      radius: 30 + rand() * 10,
      variant: Math.floor(rand() * 3),
    });
  }
  // Rocks in the meadow outside the Palace
  for (let i = 0; i < 20; i++) {
    const rx = evilBase.meadowX + 70 + rand() * (evilBase.meadowW - 140);
    const ry = evilBase.meadowY + 70 + rand() * (evilBase.meadowH - 140);
    if (
      rx > evilBase.x - 60 &&
      rx < evilBase.x + evilBase.w + 60 &&
      ry > evilBase.y - 60 &&
      ry < evilBase.y + evilBase.h + 60
    ) {
      continue;
    }
    rocks.push({
      id: rId++,
      x: rx,
      y: ry,
      radius: 26 + rand() * 14,
      variant: Math.floor(rand() * 3),
    });
  }
  // Additional rocks scattered in the forest
  for (let i = 0; i < 20; i++) {
    const rx = 3150 + rand() * 2600;
    const ry = 250 + rand() * 5500;
    if (Math.abs(rx - getRiverCenterX(ry)) < getRiverHalfWidth(ry) + 60) continue;
    rocks.push({
      id: rId++,
      x: rx,
      y: ry,
      radius: 24 + rand() * 12,
      variant: Math.floor(rand() * 3),
    });
  }
  // Cover trees in the meadow (away from the base)
  for (let i = 0; i < 16; i++) {
    const tx = evilBase.meadowX + 100 + rand() * (evilBase.meadowW - 200);
    const ty = evilBase.meadowY + 100 + rand() * (evilBase.meadowH - 200);
    if (
      tx > evilBase.x - 90 &&
      tx < evilBase.x + evilBase.w + 90 &&
      ty > evilBase.y - 90 &&
      ty < evilBase.y + evilBase.h + 90
    ) {
      continue;
    }
    const kind: TreeKind = rand() < 0.5 ? 'oak' : 'pine';
    trees.push({
      id: tId++,
      x: tx,
      y: ty,
      radius: 30 + rand() * 10,
      kind,
      tint: pickTreeTint(kind),
      swayOffset: rand() * Math.PI * 2,
    });
  }

  // 9 Stationary Evil Transformers guarding the Palace (360-degree radar!)
  const evilConfigs = [
    { name: 'Palota Őr 1', ox: 320, oy: 210, color: '#1e1b4b', accent: '#ef4444' },
    { name: 'Palota Őr 2', ox: 660, oy: 210, color: '#581c87', accent: '#f43f5e' },
    { name: 'Fővezér Őr', ox: 490, oy: 490, color: '#7f1d1d', accent: '#fde047' },
    { name: 'Vaspusztító', ox: 310, oy: 770, color: '#3f3f46', accent: '#ef4444' },
    { name: 'Árnyék Vadász', ox: 670, oy: 770, color: '#4c1d95', accent: '#fb7185' },
    { name: 'Keleti Őrszem', ox: 820, oy: 490, color: '#312e81', accent: '#ef4444' },
    { name: 'Nyugati Kapuőr', ox: 120, oy: 340, color: '#581c87', accent: '#ef4444' },
    { name: 'Déli Kapuőr', ox: 640, oy: 860, color: '#1e1b4b', accent: '#f43f5e' },
    { name: 'Külső Felderítő', ox: -130, oy: 490, color: '#4c1d95', accent: '#ef4444' },
  ];
  const evilBots: EvilTransformer[] = [];
  let evilId = 1;
  evilConfigs.forEach((cfg) => {
    for (let copy = 0; copy < 3; copy++) {
      const spreadAngle = (Math.PI * 2 * copy) / 3;
      const spreadDist = copy === 0 ? 0 : 150;
      const px = evilBase.x + cfg.ox + Math.cos(spreadAngle) * spreadDist;
      const py = evilBase.y + cfg.oy + Math.sin(spreadAngle) * spreadDist;
      evilBots.push({
        id: evilId++,
        name: `${cfg.name} #${copy + 1}`,
        x: px,
        y: py,
        vx: 0,
        vy: 0,
        angle: rand() * Math.PI * 2,
        radarAngle: rand() * Math.PI * 2,
        radarRange: 340,
        radarFov: Math.PI * 0.36,
        primaryColor: cfg.color,
        accentColor: cfg.accent,
        patrolCenterX: px,
        patrolCenterY: py,
        patrolRadius: 180,
        state: 'patrol',
        shootCooldown: 0.8 + rand() * 0.6,
        hp: 10,
        maxHp: 10,
        respawnTimer: 0,
      });
    }
  });

  // River points for rendering
  const riverPoints: { x: number; y: number }[] = [];
  for (let y = -100; y <= WORLD_HEIGHT + 100; y += 60) {
    riverPoints.push({ x: getRiverCenterX(y), y });
  }

  // Generate Animals!
  const animals: WorldAnimal[] = [];
  let aId = 1;

  const spawnAnimal = (kind: AnimalKind, x: number, y: number) => {
    const speedMap: Record<AnimalKind, number> = {
      deer: 85,
      fox: 105,
      rabbit: 95,
      wolf: 115,
      bear: 65,
      bird: 145,
      dog: 90,
      fish: 45,
    };
    const scaleMap: Record<AnimalKind, number> = {
      deer: 1.05,
      fox: 0.78,
      rabbit: 0.56,
      wolf: 0.95,
      bear: 1.35,
      bird: 0.7,
      dog: 0.75,
      fish: 0.65,
    };
    const angle = rand() * Math.PI * 2;
    animals.push({
      id: aId++,
      kind,
      x,
      y,
      vx: Math.cos(angle) * 20,
      vy: Math.sin(angle) * 20,
      angle,
      speed: speedMap[kind],
      homeX: x,
      homeY: y,
      state: kind === 'bird' ? 'fly' : 'wander',
      stateTimer: 1 + rand() * 4,
      animPhase: rand() * Math.PI * 2,
      scale: scaleMap[kind] * (0.9 + rand() * 0.25),
      fleeCooldown: 0,
    });
  };

  // Forest animals: deer, foxes, rabbits, wolves, bears
  for (let i = 0; i < 24; i++) {
    spawnAnimal('deer', 3250 + rand() * 2400, 300 + rand() * 5400);
  }
  for (let i = 0; i < 20; i++) {
    spawnAnimal('rabbit', 3150 + rand() * 2500, 300 + rand() * 5400);
  }
  for (let i = 0; i < 16; i++) {
    spawnAnimal('fox', 3200 + rand() * 2450, 300 + rand() * 5400);
  }
  for (let i = 0; i < 12; i++) {
    spawnAnimal('wolf', 3900 + rand() * 1800, 400 + rand() * 5200);
  }
  for (let i = 0; i < 10; i++) {
    spawnAnimal('bear', 3300 + rand() * 2200, 400 + rand() * 5200);
  }
  // Park dogs
  for (let i = 0; i < 8; i++) {
    spawnAnimal('dog', parkRect.x + 60 + rand() * (parkRect.w - 120), parkRect.y + 60 + rand() * (parkRect.h - 120));
  }
  // Birds flying across whole world
  for (let i = 0; i < 40; i++) {
    spawnAnimal('bird', 300 + rand() * (WORLD_WIDTH - 600), 300 + rand() * (WORLD_HEIGHT - 600));
  }

  // Energon Crystals across city, bridges & forest
  const energon: EnergonCrystal[] = [];
  for (let i = 0; i < 48; i++) {
    let ex: number;
    let ey: number;
    if (i < 16) {
      // City roads / park
      if (i < 4) {
        ex = parkRect.x + 80 + rand() * (parkRect.w - 160);
        ey = parkRect.y + 80 + rand() * (parkRect.h - 160);
      } else {
        const road = roads[Math.floor(rand() * hRoadYs.length)];
        ex = 220 + rand() * (cityEndX - 350);
        ey = road.y + road.h / 2 + (rand() - 0.5) * 40;
      }
    } else if (i < 22) {
      // Bridges
      const b = bridges[i % bridges.length];
      ex = b.x + 80 + rand() * (b.w - 160);
      ey = b.y + b.h / 2;
    } else {
      // Forest
      ex = 3200 + rand() * 2500;
      ey = 280 + rand() * (WORLD_HEIGHT - 560);
    }

    energon.push({
      id: i + 1,
      x: ex,
      y: ey,
      collected: false,
      respawnTimer: 0,
      pulseOffset: rand() * Math.PI * 2,
      value: 1,
    });
  }

  // Ambient traffic cars on city roads
  const trafficColors = ['#e11d48', '#2563eb', '#f59e0b', '#10b981', '#e2e8f0', '#6366f1', '#f97316'];
  const traffic: TrafficCar[] = [];
  let cId = 1;
  for (const ry of hRoadYs) {
    for (let i = 0; i < 3; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      traffic.push({
        id: cId++,
        x: 200 + rand() * (cityEndX - 300),
        y: ry + (dir === 1 ? 24 : -24),
        axis: 'h',
        dir,
        speed: 110 + rand() * 65,
        color: trafficColors[Math.floor(rand() * trafficColors.length)],
        laneCoord: ry + (dir === 1 ? 24 : -24),
      });
    }
  }
  for (const rx of vRoadXs) {
    for (let i = 0; i < 3; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      traffic.push({
        id: cId++,
        x: rx + (dir === 1 ? -24 : 24),
        y: 250 + rand() * (WORLD_HEIGHT - 500),
        axis: 'v',
        dir,
        speed: 110 + rand() * 65,
        color: trafficColors[Math.floor(rand() * trafficColors.length)],
        laneCoord: rx + (dir === 1 ? -24 : 24),
      });
    }
  }

  // Bouncing street poops on city roads that also shoot at the player!
  const streetPoops: StreetPoop[] = [];
  for (let i = 0; i < 18; i++) {
    const onHorizontal = i % 2 === 0;
    const px = onHorizontal
      ? 240 + rand() * (cityEndX - 420)
      : vRoadXs[Math.floor(rand() * vRoadXs.length)] + (rand() - 0.5) * 32;
    const py = onHorizontal
      ? hRoadYs[Math.floor(rand() * hRoadYs.length)] + (rand() - 0.5) * 32
      : 260 + rand() * (WORLD_HEIGHT - 520);
    const moveAng = rand() * Math.PI * 2;
    const moveSpd = 35 + rand() * 45;
    streetPoops.push({
      id: i + 1,
      x: px,
      y: py,
      vx: Math.cos(moveAng) * moveSpd,
      vy: Math.sin(moveAng) * moveSpd,
      hopPhase: rand() * Math.PI * 2,
      hopSpeed: 5 + rand() * 3.5,
      shootCooldown: 1.4 + rand() * 2.0,
      hp: 2,
      maxHp: 2,
      respawnTimer: 0,
    });
  }

  return {
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    cityEndX,
    riverCenterX: 2820,
    riverPoints,
    roads,
    bridges,
    parkRect,
    evilBase,
    transformerHouses,
    secretAgents,
    rocks,
    evilBots,
    trees,
    buildings,
    animals,
    energon,
    traffic,
    streetPoops,
    earthRocket: { x: 2230, y: 2980 },
    currentPlanet: 'earth',
    spaceWorlds: {
      moon: generatePlanetWorld('moon'),
      mars: generatePlanetWorld('mars'),
      candy: generatePlanetWorld('candy'),
      ice: generatePlanetWorld('ice'),
      cybertron: generatePlanetWorld('cybertron'),
    },
    particles: [],
    projectiles: [],
    floatingTexts: [],
    player: {
      x: 2350,
      y: 3050,
      vx: 0,
      vy: 0,
      angle: 0,
      mode: 'robot',
      transformProgress: 0,
      transformDir: 0,
      boostEnergy: 100,
      isBoosting: false,
      walkPhase: 0,
      specialCooldown: 0,
      energonCount: 0,
      animalsGreeted: 0,
      score: 0,
      isFlying: false,
      isSwimming: false,
      isHiding: false,
      canHideNear: false,
      lives: 5,
      maxLives: 5,
      invulnTimer: 0,
      shieldTimer: 0,
      altitude: 0,
      jumpZ: 0,
      jumpVz: 0,
    },
    timeOfDay: 0.28, // pleasant daytime start
    autoDayNight: true,
    elapsed: 0,
  };
}

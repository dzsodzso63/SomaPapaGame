import type { Animal, GrassPatch, Vehicle, WorldConfig, WorldObject } from './types';

export const WORLD_CONFIG: WorldConfig = {
  width: 44000,
  height: 33000,
  halfW: 22000,
  halfH: 16500,
};

export const CHARACTER_COLORS = [
  { name: 'Napocska', hex: '#facc15' },
  { name: 'Égkék', hex: '#38bdf8' },
  { name: 'Málna', hex: '#fb7185' },
  { name: 'Menta', hex: '#34d399' },
  { name: 'Levendula', hex: '#a78bfa' },
  { name: 'Mandarin', hex: '#fb923c' },
];

// Determinisztikus álvéletlen generátor, hogy a hatalmas világ mindig ugyanúgy nézzen ki
function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createGrassPatches(): GrassPatch[] {
  const patches: GrassPatch[] = [
    { x: 0, y: 40, radiusX: 380, radiusY: 260, color: '#82cf6e' },
  ];
  const rand = seededRandom(42);
  const colors = ['#74c365', '#72bf6a', '#78c667', '#6fbd63'];
  for (let i = 0; i < 220; i++) {
    patches.push({
      x: (rand() - 0.5) * (WORLD_CONFIG.width - 800),
      y: (rand() - 0.5) * (WORLD_CONFIG.height - 800),
      radiusX: 220 + rand() * 260,
      radiusY: 160 + rand() * 180,
      color: colors[i % colors.length],
    });
  }
  return patches;
}

export function createInitialWorldObjects(): WorldObject[] {
  const objects: WorldObject[] = [];
  let idCounter = 1;
  const nextId = (prefix: string) => `${prefix}-${idCounter++}`;

  // Kerti tó a jobb alsó részen
  objects.push({
    id: nextId('pond'),
    kind: 'pond',
    x: 430,
    y: 260,
    z: 0,
    radius: 175,
    height: 4,
    passable: true,
  });

  // Űrrakéta a térkép közepén!
  objects.push({
    id: 'earth-rocket',
    kind: 'rocket',
    x: 0,
    y: -90,
    z: 0,
    radius: 44,
    height: 150,
  });

  // Pláza, Szépségszalon és Boltok a városban!
  objects.push({
    id: 'building-mall',
    kind: 'mall',
    x: -360,
    y: -260,
    z: 0,
    radius: 95,
    height: 145,
    label: 'SOMA PLÁZA',
  });

  objects.push({
    id: 'building-salon',
    kind: 'salon',
    x: 340,
    y: -240,
    z: 0,
    radius: 64,
    height: 110,
    label: 'Szépségszalon',
  });

  objects.push({
    id: 'building-shop-1',
    kind: 'shop',
    x: -340,
    y: 260,
    z: 0,
    radius: 58,
    height: 105,
    label: 'Divatbolt',
    color: '#3b82f6',
  });

  objects.push({
    id: 'building-petshop',
    kind: 'petshop',
    x: 340,
    y: 40,
    z: 0,
    radius: 58,
    height: 105,
    label: 'Kis kedvenc bolt',
    color: '#10b981',
  });

  // Saját Luxusvilla + Medence!
  objects.push({
    id: 'my-luxury-villa',
    kind: 'villa',
    x: 0,
    y: 440,
    z: 0,
    radius: 105,
    height: 150,
    label: 'Saját Luxusvilla',
    color: '#facc15',
  });

  objects.push({
    id: 'villa-pool',
    kind: 'pool',
    x: 245,
    y: 455,
    z: 0,
    radius: 120,
    height: 4,
    passable: true,
  });

  // Büfék és Éttermek!
  objects.push({
    id: 'building-buffet-1',
    kind: 'buffet',
    x: -200,
    y: 260,
    z: 0,
    radius: 56,
    height: 98,
    label: 'Soma Büfé',
    color: '#f97316',
  });

  objects.push({
    id: 'building-restaurant-1',
    kind: 'restaurant',
    x: 190,
    y: -250,
    z: 0,
    radius: 64,
    height: 112,
    label: 'Pizza Étterem',
    color: '#e11d48',
  });

  objects.push({
    id: 'building-buffet-2',
    kind: 'buffet',
    x: -2200,
    y: 1400,
    z: 0,
    radius: 56,
    height: 98,
    label: 'Erdei Büfé',
    color: '#f97316',
  });

  objects.push({
    id: 'building-restaurant-2',
    kind: 'restaurant',
    x: 2600,
    y: 1600,
    z: 0,
    radius: 64,
    height: 112,
    label: 'Tóparti Étterem',
    color: '#e11d48',
  });

  objects.push({
    id: 'building-shop-2',
    kind: 'shop',
    x: 2400,
    y: -1400,
    z: 0,
    radius: 58,
    height: 105,
    label: 'Játékbolt',
    color: '#f59e0b',
  });

  // Trambulin a központ közelében
  objects.push({
    id: nextId('trampoline'),
    kind: 'trampoline',
    x: -210,
    y: 80,
    z: 0,
    radius: 56,
    height: 22,
    standable: true,
    bounceAnim: 0,
  });

  // Második trambulin távolabb
  objects.push({
    id: nextId('trampoline'),
    kind: 'trampoline',
    x: 620,
    y: -260,
    z: 0,
    radius: 52,
    height: 22,
    standable: true,
    bounceAnim: 0,
  });

  // Guruló strandlabda
  objects.push({
    id: nextId('ball'),
    kind: 'ball',
    x: 130,
    y: 110,
    z: 0,
    radius: 30,
    height: 60,
    vx: 0,
    vy: 0,
    vz: 0,
    rollAngle: 0,
    color: '#ef4444',
  });

  // Második kisebb kék labda
  objects.push({
    id: nextId('ball'),
    kind: 'ball',
    x: -360,
    y: -140,
    z: 0,
    radius: 24,
    height: 48,
    vx: 0,
    vy: 0,
    vz: 0,
    rollAngle: 0,
    color: '#3b82f6',
  });

  // Faládák, amikre fel lehet ugrani
  const cratePositions = [
    { x: 210, y: -120, h: 46 },
    { x: 265, y: -120, h: 46 },
    { x: 238, y: -172, h: 72 },
    { x: -420, y: 220, h: 48 },
    { x: -475, y: 240, h: 48 },
  ];
  for (const c of cratePositions) {
    objects.push({
      id: nextId('crate'),
      kind: 'crate',
      x: c.x,
      y: c.y,
      z: 0,
      radius: 28,
      height: c.h,
      standable: true,
    });
  }

  // Lapos sziklák (fel lehet ugrani rájuk)
  const rocks = [
    { x: -160, y: -270, r: 46, h: 32 },
    { x: 420, y: -420, r: 54, h: 38 },
    { x: -680, y: 40, r: 48, h: 34 },
    { x: 160, y: 430, r: 42, h: 28 },
  ];
  for (const r of rocks) {
    objects.push({
      id: nextId('rock'),
      kind: 'rock',
      x: r.x,
      y: r.y,
      z: 0,
      radius: r.r,
      height: r.h,
      standable: true,
      variant: idCounter % 3,
    });
  }

  // Pad és útjelző tábla a központban
  objects.push({
    id: nextId('bench'),
    kind: 'bench',
    x: -40,
    y: -155,
    z: 0,
    radius: 44,
    height: 32,
    standable: true,
  });

  objects.push({
    id: nextId('signpost'),
    kind: 'signpost',
    x: 95,
    y: -155,
    z: 0,
    radius: 16,
    height: 74,
    label: 'Soma világa',
  });

  // Fák a pálya szélén és elszórva
  const treeCoords = [
    [-1420, -920],
    [-1080, -960],
    [-640, -940],
    [-180, -950],
    [320, -930],
    [780, -960],
    [1220, -880],
    [1460, -540],
    [1480, -120],
    [1440, 360],
    [1380, 820],
    [980, 960],
    [520, 940],
    [-80, 960],
    [-580, 940],
    [-1060, 910],
    [-1420, 780],
    [-1480, 320],
    [-1450, -240],
    [-980, -420],
    [-460, -320],
    [480, -80],
    [980, -240],
    [-860, 380],
  ];
  for (let i = 0; i < treeCoords.length; i++) {
    const [tx, ty] = treeCoords[i];
    objects.push({
      id: nextId('tree'),
      kind: 'tree',
      x: tx,
      y: ty,
      z: 0,
      radius: 26,
      height: 140 + (i % 3) * 18,
      variant: i % 3,
    });
  }

  // Bokrok
  const bushCoords = [
    [-720, -420],
    [-310, -430],
    [290, -470],
    [720, -340],
    [710, 420],
    [-280, 460],
    [-720, 320],
  ];
  for (let i = 0; i < bushCoords.length; i++) {
    objects.push({
      id: nextId('bush'),
      kind: 'bush',
      x: bushCoords[i][0],
      y: bushCoords[i][1],
      z: 0,
      radius: 30,
      height: 36,
      variant: i % 2,
    });
  }

  // Virágok (átjárható, színes részletek)
  const flowerColors = ['#f472b6', '#facc15', '#c084fc', '#fb7185', '#60a5fa'];
  const flowerCoords = [
    [-120, 190],
    [-95, 220],
    [180, 220],
    [215, 250],
    [-320, -40],
    [320, -220],
    [-550, 160],
    [60, -330],
    [-190, 390],
    [520, 480],
    [-640, -180],
    [680, 60],
  ];
  for (let i = 0; i < flowerCoords.length; i++) {
    objects.push({
      id: nextId('flower'),
      kind: 'flower',
      x: flowerCoords[i][0],
      y: flowerCoords[i][1],
      z: 0,
      radius: 14,
      height: 16,
      passable: true,
      color: flowerColors[i % flowerColors.length],
    });
  }

  // Központi felhőkarcolók közvetlenül a kezdőterület körül, hogy azonnal látszódjanak!
  const centralSkyscrapers = [
    [-250, -360, 220, '#38bdf8'],
    [250, -360, 260, '#818cf8'],
    [-540, -80, 240, '#64748b'],
    [540, -80, 280, '#0ea5e9'],
    [-520, 220, 200, '#475569'],
    [520, 220, 230, '#38bdf8'],
  ] as const;
  for (let i = 0; i < centralSkyscrapers.length; i++) {
    const [sx, sy, sh, sc] = centralSkyscrapers[i];
    objects.push({
      id: nextId('sky-center'),
      kind: 'skyscraper',
      x: sx,
      y: sy,
      z: 0,
      radius: 54,
      height: sh,
      color: sc,
      variant: i % 3,
    });
  }

  // Városok és jó sok Felhőkarcoló!
  const cityCenters = [
    { x: -750, y: -620 },
    { x: 920, y: -680 },
    { x: -4500, y: -3200 },
    { x: 4800, y: -3100 },
    { x: -4600, y: 3400 },
    { x: 4500, y: 3300 },
    { x: -11500, y: -8200 },
    { x: 11800, y: -7900 },
    { x: -11200, y: 8400 },
    { x: 11500, y: 8100 },
    { x: 0, y: -9200 },
    { x: 0, y: 9200 },
    { x: -14500, y: 0 },
    { x: 14500, y: 0 },
  ];
  const skyscraperColors = ['#38bdf8', '#64748b', '#818cf8', '#0ea5e9', '#475569'];
  for (const cc of cityCenters) {
    const offsets = [
      [-180, -160, 220],
      [170, -160, 270],
      [-170, 160, 200],
      [180, 150, 250],
      [0, -270, 310],
      [-310, 0, 240],
      [310, 0, 260],
      [0, 260, 210],
    ];
    for (let i = 0; i < offsets.length; i++) {
      objects.push({
        id: nextId('sky'),
        kind: 'skyscraper',
        x: cc.x + offsets[i][0],
        y: cc.y + offsets[i][1],
        z: 0,
        radius: 54,
        height: offsets[i][2],
        color: skyscraperColors[(i + Math.abs(cc.x)) % skyscraperColors.length],
        variant: i % 3,
      });
    }
  }

  // Nagyobb világ szétszórt tavakkal, fákkal, sziklákkal, trambulinokkal és virágokkal
  const rand = seededRandom(1337);

  // Extra tavak a távolabbi részeken
  const extraPonds = [
    { x: -2400, y: -1500, r: 240 },
    { x: 2800, y: -1800, r: 220 },
    { x: -2900, y: 2100, r: 260 },
    { x: 3200, y: 1900, r: 210 },
    { x: 0, y: -2900, r: 230 },
    { x: -6400, y: -4200, r: 280 },
    { x: 6600, y: -3900, r: 250 },
    { x: -6800, y: 4500, r: 270 },
    { x: 6200, y: 4200, r: 260 },
    { x: -10800, y: -7400, r: 300 },
    { x: 11200, y: -7100, r: 280 },
    { x: -11000, y: 7600, r: 290 },
    { x: 10900, y: 7300, r: 280 },
  ];
  for (const ep of extraPonds) {
    objects.push({
      id: nextId('pond'),
      kind: 'pond',
      x: ep.x,
      y: ep.y,
      z: 0,
      radius: ep.r,
      height: 4,
      passable: true,
    });
  }

  // Extra trambulinok, ládacsoportok, padok, táblák és labdák a nagy világban
  const scenicLabels = [
    'Napfény rét',
    'Kacsa-tó',
    'Nagy tölgyes',
    'Ugráló domb',
    'Virágoskert',
    'Északi kilátó',
  ];
  for (let i = 0; i < extraPonds.length; i++) {
    const ep = extraPonds[i];
    // Minden tó mellé egy pad és egy tábla
    objects.push({
      id: nextId('bench'),
      kind: 'bench',
      x: ep.x - ep.r - 70,
      y: ep.y + 20,
      z: 0,
      radius: 44,
      height: 32,
      standable: true,
    });
    objects.push({
      id: nextId('signpost'),
      kind: 'signpost',
      x: ep.x + ep.r + 65,
      y: ep.y - 30,
      z: 0,
      radius: 16,
      height: 74,
      label: scenicLabels[i % scenicLabels.length],
    });
  }

  // További padok elszórva a világban
  for (let i = 0; i < 24; i++) {
    const bx = (rand() - 0.5) * (WORLD_CONFIG.width - 1400);
    const by = (rand() - 0.5) * (WORLD_CONFIG.height - 1400);
    if (Math.hypot(bx, by) < 600) continue;
    if (extraPonds.some((ep) => Math.hypot(bx - ep.x, by - ep.y) < ep.r + 80)) continue;
    objects.push({
      id: nextId('bench'),
      kind: 'bench',
      x: bx,
      y: by,
      z: 0,
      radius: 44,
      height: 32,
      standable: true,
    });
  }

  // Hangulatos kis házikók elszórva a világban
  const houseColors = ['#ef4444', '#3b82f6', '#eab308', '#10b981', '#a855f7', '#f97316'];
  const houseCoords = [
    [-950, -520],
    [1350, -780],
    [-1600, 1200],
    [2200, 1100],
    [-4600, -2800],
    [4800, -2600],
    [-4900, 3100],
    [4500, 2900],
    [0, 4800],
  ];
  for (let i = 0; i < houseCoords.length; i++) {
    objects.push({
      id: nextId('house'),
      kind: 'house',
      x: houseCoords[i][0],
      y: houseCoords[i][1],
      z: 0,
      radius: 62,
      height: 110,
      color: houseColors[i % houseColors.length],
    });
  }

  // Tábortüzek a pihenőhelyeken
  const campfireCoords = [
    [-680, 360],
    [1150, -520],
    [-2100, -1100],
    [2500, -1450],
    [-2500, 1750],
    [2900, 1550],
    [-5800, -3500],
    [5900, 3600],
  ];
  for (const [fx, fy] of campfireCoords) {
    objects.push({
      id: nextId('campfire'),
      kind: 'campfire',
      x: fx,
      y: fy,
      z: 0,
      radius: 24,
      height: 28,
    });
  }

  // Gyűjthető aranycsillagok a hatalmas világban
  for (let i = 0; i < 84; i++) {
    const sx = (rand() - 0.5) * (WORLD_CONFIG.width - 1200);
    const sy = (rand() - 0.5) * (WORLD_CONFIG.height - 1200);
    objects.push({
      id: nextId('star'),
      kind: 'star',
      x: sx,
      y: sy,
      z: 16,
      radius: 22,
      height: 36,
      passable: true,
    });
  }

  // Extra labdák a nagy világ különböző részein
  const extraBallColors = ['#10b981', '#f97316', '#a855f7', '#ec4899', '#06b6d4', '#eab308'];
  for (let i = 0; i < 6; i++) {
    objects.push({
      id: nextId('ball'),
      kind: 'ball',
      x: (rand() - 0.5) * (WORLD_CONFIG.width - 2000),
      y: (rand() - 0.5) * (WORLD_CONFIG.height - 2000),
      z: 0,
      radius: 28,
      height: 56,
      vx: 0,
      vy: 0,
      vz: 0,
      rollAngle: 0,
      color: extraBallColors[i % extraBallColors.length],
    });
  }

  for (let i = 0; i < 24; i++) {
    const tx = (rand() - 0.5) * (WORLD_CONFIG.width - 1200);
    const ty = (rand() - 0.5) * (WORLD_CONFIG.height - 1200);
    if (Math.hypot(tx, ty) < 700) continue;
    objects.push({
      id: nextId('trampoline'),
      kind: 'trampoline',
      x: tx,
      y: ty,
      z: 0,
      radius: 54,
      height: 22,
      standable: true,
      bounceAnim: 0,
    });
  }

  for (let i = 0; i < 60; i++) {
    const cx = (rand() - 0.5) * (WORLD_CONFIG.width - 1000);
    const cy = (rand() - 0.5) * (WORLD_CONFIG.height - 1000);
    if (Math.hypot(cx, cy) < 650) continue;
    objects.push({
      id: nextId('crate'),
      kind: 'crate',
      x: cx,
      y: cy,
      z: 0,
      radius: 28,
      height: 48,
      standable: true,
    });
  }

  for (let i = 0; i < 72; i++) {
    const rx = (rand() - 0.5) * (WORLD_CONFIG.width - 900);
    const ry = (rand() - 0.5) * (WORLD_CONFIG.height - 900);
    if (Math.hypot(rx, ry) < 650) continue;
    objects.push({
      id: nextId('rock'),
      kind: 'rock',
      x: rx,
      y: ry,
      z: 0,
      radius: 44 + rand() * 18,
      height: 30 + rand() * 14,
      standable: true,
      variant: i % 3,
    });
  }

  // Sok fa elszórva a hatalmas réten
  for (let i = 0; i < 560; i++) {
    const tx = (rand() - 0.5) * (WORLD_CONFIG.width - 420);
    const ty = (rand() - 0.5) * (WORLD_CONFIG.height - 420);
    if (Math.hypot(tx, ty) < 550) continue;
    // Ne kerüljön pont egy tó közepébe
    if (extraPonds.some((ep) => Math.hypot(tx - ep.x, ty - ep.y) < ep.r + 50)) continue;
    objects.push({
      id: nextId('tree'),
      kind: 'tree',
      x: tx,
      y: ty,
      z: 0,
      radius: 26,
      height: 140 + (i % 3) * 18,
      variant: i % 3,
    });
  }

  for (let i = 0; i < 260; i++) {
    const bx = (rand() - 0.5) * (WORLD_CONFIG.width - 500);
    const by = (rand() - 0.5) * (WORLD_CONFIG.height - 500);
    if (Math.hypot(bx, by) < 550) continue;
    if (extraPonds.some((ep) => Math.hypot(bx - ep.x, by - ep.y) < ep.r + 30)) continue;
    objects.push({
      id: nextId('bush'),
      kind: 'bush',
      x: bx,
      y: by,
      z: 0,
      radius: 30,
      height: 36,
      variant: i % 2,
    });
  }

  for (let i = 0; i < 850; i++) {
    const fx = (rand() - 0.5) * (WORLD_CONFIG.width - 400);
    const fy = (rand() - 0.5) * (WORLD_CONFIG.height - 400);
    if (extraPonds.some((ep) => Math.hypot(fx - ep.x, fy - ep.y) < ep.r + 15)) continue;
    objects.push({
      id: nextId('flower'),
      kind: 'flower',
      x: fx,
      y: fy,
      z: 0,
      radius: 14,
      height: 16,
      passable: true,
      color: flowerColors[i % flowerColors.length],
    });
  }

  // Kerítésoszlopok a határ mentén
  const hw = WORLD_CONFIG.halfW - 45;
  const hh = WORLD_CONFIG.halfH - 45;
  const step = 220;
  for (let x = -hw; x <= hw; x += step) {
    objects.push({
      id: nextId('fence'),
      kind: 'fence',
      x,
      y: -hh,
      z: 0,
      radius: 12,
      height: 44,
    });
    objects.push({
      id: nextId('fence'),
      kind: 'fence',
      x,
      y: hh,
      z: 0,
      radius: 12,
      height: 44,
    });
  }
  for (let y = -hh + step; y < hh; y += step) {
    objects.push({
      id: nextId('fence'),
      kind: 'fence',
      x: -hw,
      y,
      z: 0,
      radius: 12,
      height: 44,
    });
    objects.push({
      id: nextId('fence'),
      kind: 'fence',
      x: hw,
      y,
      z: 0,
      radius: 12,
      height: 44,
    });
  }

  return objects;
}

export function createInitialVehicles(): Vehicle[] {
  return [
    {
      id: 'veh-car',
      kind: 'car',
      name: 'Piros kisautó',
      x: -140,
      y: -40,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 0,
      radius: 34,
      maxSpeed: 500,
      accel: 1650,
      color: '#ef4444',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-tractor',
      kind: 'tractor',
      name: 'Sárga traktor',
      x: 260,
      y: -260,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: Math.PI * 0.75,
      radius: 36,
      maxSpeed: 360,
      accel: 1200,
      color: '#eab308',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-quad',
      kind: 'quad',
      name: 'Kék quad',
      x: -380,
      y: 340,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: -Math.PI * 0.25,
      radius: 28,
      maxSpeed: 560,
      accel: 1950,
      color: '#0ea5e9',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-car-green',
      kind: 'car',
      name: 'Zöld kisautó',
      x: -2100,
      y: -1200,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 0.4,
      radius: 34,
      maxSpeed: 510,
      accel: 1700,
      color: '#22c55e',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-quad-purple',
      kind: 'quad',
      name: 'Lila quad',
      x: 2450,
      y: -1550,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 2.2,
      radius: 28,
      maxSpeed: 560,
      accel: 1950,
      color: '#a855f7',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-tractor-orange',
      kind: 'tractor',
      name: 'Narancs traktor',
      x: -2550,
      y: 1850,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: -0.6,
      radius: 36,
      maxSpeed: 370,
      accel: 1250,
      color: '#f97316',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-car-pink',
      kind: 'car',
      name: 'Rózsaszín kisautó',
      x: 2850,
      y: 1650,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 3.1,
      radius: 34,
      maxSpeed: 510,
      accel: 1700,
      color: '#ec4899',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-quad-yellow',
      kind: 'quad',
      name: 'Arany quad',
      x: -5900,
      y: -3800,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 0.2,
      radius: 28,
      maxSpeed: 580,
      accel: 2000,
      color: '#facc15',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-car-cyan',
      kind: 'car',
      name: 'Türkiz kisautó',
      x: 6100,
      y: -3500,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 2.5,
      radius: 34,
      maxSpeed: 520,
      accel: 1750,
      color: '#06b6d4',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-tractor-green',
      kind: 'tractor',
      name: 'Zöld traktor',
      x: -6200,
      y: 4100,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: -0.4,
      radius: 36,
      maxSpeed: 380,
      accel: 1300,
      color: '#16a34a',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-quad-red',
      kind: 'quad',
      name: 'Piros quad',
      x: 5800,
      y: 3800,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 2.9,
      radius: 28,
      maxSpeed: 580,
      accel: 2000,
      color: '#ef4444',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-car-blue2',
      kind: 'car',
      name: 'Kék kisautó',
      x: 420,
      y: -180,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 1.5,
      radius: 34,
      maxSpeed: 520,
      accel: 1750,
      color: '#2563eb',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-car-yellow',
      kind: 'car',
      name: 'Citrom kisautó',
      x: -10200,
      y: -6900,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 0.5,
      radius: 34,
      maxSpeed: 520,
      accel: 1750,
      color: '#facc15',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-quad-lime',
      kind: 'quad',
      name: 'Lime quad',
      x: 10500,
      y: -6600,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 2.1,
      radius: 28,
      maxSpeed: 580,
      accel: 2000,
      color: '#84cc16',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-tractor-blue',
      kind: 'tractor',
      name: 'Kék traktor',
      x: -10300,
      y: 7100,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: -0.3,
      radius: 36,
      maxSpeed: 390,
      accel: 1350,
      color: '#3b82f6',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-car-orange',
      kind: 'car',
      name: 'Narancs kisautó',
      x: 10200,
      y: 6800,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 3.0,
      radius: 34,
      maxSpeed: 520,
      accel: 1750,
      color: '#f97316',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-quad-pink',
      kind: 'quad',
      name: 'Rózsaszín quad',
      x: 0,
      y: 4500,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: -1.5,
      radius: 28,
      maxSpeed: 580,
      accel: 2000,
      color: '#f472b6',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-car-mint',
      kind: 'car',
      name: 'Menta kisautó',
      x: 0,
      y: -4500,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 1.5,
      radius: 34,
      maxSpeed: 520,
      accel: 1750,
      color: '#34d399',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    // Szuperautók (Porsche, Ferrari, Lamborghini, Sportkupé)!
    {
      id: 'veh-porsche-1',
      kind: 'supercar',
      name: 'Porsche 911',
      x: -110,
      y: 170,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 0,
      radius: 35,
      maxSpeed: 820,
      accel: 2600,
      color: '#facc15',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-ferrari-1',
      kind: 'supercar',
      name: 'Piros Ferrari',
      x: 180,
      y: 180,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 3.14,
      radius: 35,
      maxSpeed: 840,
      accel: 2700,
      color: '#dc2626',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-lambo-1',
      kind: 'supercar',
      name: 'Neon Lamborghini',
      x: -680,
      y: -460,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 0.4,
      radius: 35,
      maxSpeed: 850,
      accel: 2750,
      color: '#84cc16',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-porsche-2',
      kind: 'supercar',
      name: 'Fehér Porsche',
      x: 880,
      y: -480,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 2.2,
      radius: 35,
      maxSpeed: 820,
      accel: 2600,
      color: '#f8fafc',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-sport-cyan',
      kind: 'supercar',
      name: 'Kék Sportkupé',
      x: -4400,
      y: -3000,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 0,
      radius: 35,
      maxSpeed: 810,
      accel: 2550,
      color: '#0ea5e9',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-sport-purple',
      kind: 'supercar',
      name: 'Lila Szuperautó',
      x: 4700,
      y: -2900,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 1.8,
      radius: 35,
      maxSpeed: 830,
      accel: 2650,
      color: '#9333ea',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-porsche-3',
      kind: 'supercar',
      name: 'Narancs Porsche',
      x: 4400,
      y: 3100,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 2.7,
      radius: 35,
      maxSpeed: 820,
      accel: 2600,
      color: '#f97316',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    {
      id: 'veh-ferrari-2',
      kind: 'supercar',
      name: 'Fekete Sportautó',
      x: -4500,
      y: 3200,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: -0.5,
      radius: 35,
      maxSpeed: 840,
      accel: 2700,
      color: '#1e293b',
      wheelSpin: 0,
      bouncePhase: 0,
    },
    // Önállóan közlekedő NPC autók (emberek ülnek bennük, de átveheted őket!)
    {
      id: 'veh-npc-1',
      kind: 'car',
      name: 'Városi Taxi',
      x: -600,
      y: 0,
      z: 0,
      vx: 220,
      vy: 0,
      vz: 0,
      angle: 0,
      radius: 34,
      maxSpeed: 520,
      accel: 1750,
      color: '#facc15',
      wheelSpin: 0,
      bouncePhase: 0,
      npcDriverColor: '#3b82f6',
      npcTimer: 4,
    },
    {
      id: 'veh-npc-2',
      kind: 'supercar',
      name: 'Kék Porsche',
      x: 0,
      y: -520,
      z: 0,
      vx: 0,
      vy: 260,
      vz: 0,
      angle: 1.57,
      radius: 35,
      maxSpeed: 820,
      accel: 2600,
      color: '#2563eb',
      wheelSpin: 0,
      bouncePhase: 0,
      npcDriverColor: '#ec4899',
      npcTimer: 5,
    },
    {
      id: 'veh-npc-3',
      kind: 'car',
      name: 'Piros Városi Autó',
      x: -4200,
      y: -3200,
      z: 0,
      vx: 240,
      vy: 0,
      vz: 0,
      angle: 0,
      radius: 34,
      maxSpeed: 520,
      accel: 1750,
      color: '#ef4444',
      wheelSpin: 0,
      bouncePhase: 0,
      npcDriverColor: '#22c55e',
      npcTimer: 6,
    },
    {
      id: 'veh-npc-4',
      kind: 'supercar',
      name: 'Ezüst Porsche',
      x: 4200,
      y: 3300,
      z: 0,
      vx: -250,
      vy: 0,
      vz: 0,
      angle: 3.14,
      radius: 35,
      maxSpeed: 820,
      accel: 2600,
      color: '#cbd5e1',
      wheelSpin: 0,
      bouncePhase: 0,
      npcDriverColor: '#f97316',
      npcTimer: 4,
    },
    {
      id: 'veh-npc-5',
      kind: 'car',
      name: 'Zöld Kisautó',
      x: 0,
      y: -9000,
      z: 0,
      vx: 210,
      vy: 0,
      vz: 0,
      angle: 0,
      radius: 34,
      maxSpeed: 520,
      accel: 1750,
      color: '#10b981',
      wheelSpin: 0,
      bouncePhase: 0,
      npcDriverColor: '#a855f7',
      npcTimer: 5,
    },
  ];
}

export function createInitialAnimals(): Animal[] {
  const animals: Animal[] = [];
  const rand = seededRandom(9001);
  let idx = 1;

  // Madarak az égen
  const birdColors = ['#38bdf8', '#f472b6', '#facc15', '#fb923c', '#ffffff'];
  for (let i = 0; i < 84; i++) {
    const hx = (rand() - 0.5) * (WORLD_CONFIG.width - 1200);
    const hy = (rand() - 0.5) * (WORLD_CONFIG.height - 1200);
    animals.push({
      id: `bird-${idx++}`,
      kind: 'bird',
      x: hx,
      y: hy,
      z: 85 + rand() * 55,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: rand() * Math.PI * 2,
      homeX: hx,
      homeY: hy,
      wanderTimer: rand() * 5,
      phase: rand() * Math.PI * 2,
      color: birdColors[i % birdColors.length],
    });
  }

  // Kacsák a tavaknál
  const pondCenters = [
    { x: 430, y: 260 },
    { x: -2400, y: -1500 },
    { x: 2800, y: -1800 },
    { x: -2900, y: 2100 },
    { x: 3200, y: 1900 },
    { x: 0, y: -2900 },
    { x: -6400, y: -4200 },
    { x: 6600, y: -3900 },
    { x: -6800, y: 4500 },
    { x: 6200, y: 4200 },
  ];
  for (const pc of pondCenters) {
    for (let d = 0; d < 2; d++) {
      const dx = pc.x + (rand() - 0.5) * 140;
      const dy = pc.y + (rand() - 0.5) * 100;
      animals.push({
        id: `duck-${idx++}`,
        kind: 'duck',
        x: dx,
        y: dy,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        facing: rand() * Math.PI * 2,
        homeX: pc.x,
        homeY: pc.y,
        wanderTimer: rand() * 3,
        phase: rand() * Math.PI * 2,
        color: d === 0 ? '#fef08a' : '#ffffff',
      });
    }
  }

  // Bárányok a réten
  for (let i = 0; i < 65; i++) {
    const sx = (rand() - 0.5) * (WORLD_CONFIG.width - 1000);
    const sy = (rand() - 0.5) * (WORLD_CONFIG.height - 1000);
    animals.push({
      id: `sheep-${idx++}`,
      kind: 'sheep',
      x: sx,
      y: sy,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: rand() * Math.PI * 2,
      homeX: sx,
      homeY: sy,
      wanderTimer: rand() * 4,
      phase: rand() * Math.PI * 2,
      color: i % 5 === 0 ? '#e2e8f0' : '#ffffff',
    });
  }

  // Nyuszik a bokrok és virágok között
  const bunnyColors = ['#f8fafc', '#e7d3b5', '#cbd5e1'];
  for (let i = 0; i < 65; i++) {
    const bx = (rand() - 0.5) * (WORLD_CONFIG.width - 1000);
    const by = (rand() - 0.5) * (WORLD_CONFIG.height - 1000);
    animals.push({
      id: `bunny-${idx++}`,
      kind: 'bunny',
      x: bx,
      y: by,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: rand() * Math.PI * 2,
      homeX: bx,
      homeY: by,
      wanderTimer: rand() * 3,
      phase: rand() * Math.PI * 2,
      color: bunnyColors[i % bunnyColors.length],
    });
  }

  // Nagy, megülhető állatok (lovak és szelíd mackók)
  const rideables: Array<{
    kind: 'horse' | 'bear';
    name: string;
    x: number;
    y: number;
    color: string;
  }> = [
    { kind: 'horse', name: 'Barna ló', x: 160, y: -220, color: '#9a5b25' },
    { kind: 'horse', name: 'Fehér ló', x: -340, y: 260, color: '#f8fafc' },
    { kind: 'bear', name: 'Szelíd mackó', x: -620, y: -120, color: '#78350f' },
    { kind: 'horse', name: 'Fekete paripa', x: 1950, y: 950, color: '#334155' },
    { kind: 'horse', name: 'Arany póni', x: -2150, y: -1350, color: '#d97706' },
    { kind: 'bear', name: 'Jegesmaci', x: 2550, y: -1650, color: '#e2e8f0' },
    { kind: 'horse', name: 'Barna ló', x: -2700, y: 1950, color: '#9a5b25' },
    { kind: 'bear', name: 'Szelíd mackó', x: 5200, y: 2400, color: '#78350f' },
    { kind: 'horse', name: 'Fehér ló', x: -6100, y: -3900, color: '#f8fafc' },
    { kind: 'horse', name: 'Arany póni', x: 6300, y: -3700, color: '#d97706' },
    { kind: 'bear', name: 'Szelíd mackó', x: -9800, y: -6400, color: '#78350f' },
    { kind: 'horse', name: 'Fekete paripa', x: 9900, y: 6500, color: '#334155' },
  ];
  for (const r of rideables) {
    animals.push({
      id: `ride-${idx++}`,
      kind: r.kind,
      name: r.name,
      rideable: true,
      x: r.x,
      y: r.y,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: rand() * Math.PI * 2,
      homeX: r.x,
      homeY: r.y,
      wanderTimer: rand() * 3,
      phase: rand() * Math.PI * 2,
      color: r.color,
    });
  }

  // Véletlenszerűen sétálgató emberek (NPC-k), hogy ne legyél egyedül!
  const npcShirtColors = ['#ef4444', '#3b82f6', '#22c55e', '#facc15', '#ec4899', '#a855f7', '#f97316'];
  // 16 ember közvetlenül a kezdőterület körül, hogy rögtön látszódjanak!
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const dist = 110 + (i % 3) * 80;
    const nx = Math.cos(ang) * dist;
    const ny = Math.sin(ang) * dist;
    animals.push({
      id: `npc-near-${idx++}`,
      kind: 'npc',
      x: nx,
      y: ny,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: rand() * Math.PI * 2,
      homeX: 0,
      homeY: 40,
      wanderTimer: rand() * 1.5,
      phase: rand() * Math.PI * 2,
      color: npcShirtColors[i % npcShirtColors.length],
    });
  }
  const npcSpots = [
    [0, 0],
    [-320, -180],
    [320, -180],
    [-250, 240],
    [250, 240],
    [-750, -620],
    [920, -680],
    [-4500, -3200],
    [4800, -3100],
    [-4600, 3400],
    [4500, 3300],
  ];
  for (let i = 0; i < 84; i++) {
    const spot = npcSpots[i % npcSpots.length];
    const nx = spot[0] + (rand() - 0.5) * 420;
    const ny = spot[1] + (rand() - 0.5) * 320;
    animals.push({
      id: `npc-${idx++}`,
      kind: 'npc',
      x: nx,
      y: ny,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: rand() * Math.PI * 2,
      homeX: spot[0],
      homeY: spot[1],
      wanderTimer: rand() * 2,
      phase: rand() * Math.PI * 2,
      color: npcShirtColors[i % npcShirtColors.length],
    });
  }

  return animals;
}

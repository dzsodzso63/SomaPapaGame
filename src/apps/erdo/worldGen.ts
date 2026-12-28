import {
  CAMPFIRE_X,
  CAMPFIRE_Y,
  CAMP_CENTER_X,
  CAMP_CENTER_Y,
  STREAM_X,
  TENT_X,
  TENT_Y,
  WORKBENCH_X,
  WORKBENCH_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type Firefly,
  type ForageNode,
  type GamePhase,
  type GameWorld,
  type Mountain,
  type ResourceKind,
  type Rock,
  type Tree,
} from './types';

export function getStreamCenterX(y: number): number {
  return STREAM_X + Math.sin(y * 0.0065) * 48 + Math.cos(y * 0.003) * 22;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

export function createInitialWorld(phase: GamePhase, bestDays: number): GameWorld {
  let nextId = 1;
  const trees: Tree[] = [];
  const rocks: Rock[] = [];
  const mountains: Mountain[] = [];
  const nodes: ForageNode[] = [];
  const fireflies: Firefly[] = [];

  const isInClearing = (x: number, y: number, pad = 0) =>
    dist(x, y, CAMP_CENTER_X, CAMP_CENTER_Y) < 195 + pad;

  const isNearStream = (x: number, y: number, pad = 55) =>
    Math.abs(x - getStreamCenterX(y)) < pad;

  const isTooCloseToMountain = (x: number, y: number, pad = 24) =>
    mountains.some((m) => dist(x, y, m.x, m.y) < m.radius + pad);

  const isTooCloseToTree = (x: number, y: number, minD: number) =>
    trees.some((t) => dist(x, y, t.x, t.y) < minD);

  const isTooCloseToCampProp = (x: number, y: number) =>
    dist(x, y, CAMPFIRE_X, CAMPFIRE_Y) < 62 ||
    dist(x, y, TENT_X, TENT_Y) < 78 ||
    dist(x, y, WORKBENCH_X, WORKBENCH_Y) < 62;

  // Rocky hills / mountains for stone mining
  const mountainSeeds = [
    { x: CAMP_CENTER_X - 270, y: CAMP_CENTER_Y - 190, r: 58, h: 66 },
    { x: CAMP_CENTER_X + 260, y: CAMP_CENTER_Y - 220, r: 64, h: 74 },
    { x: 260, y: 240, r: 72, h: 82 },
    { x: 460, y: 920, r: 62, h: 70 },
    { x: 1080, y: 220, r: 68, h: 78 },
    { x: 1060, y: 960, r: 60, h: 68 },
    { x: 240, y: 620, r: 66, h: 74 },
  ];

  for (const ms of mountainSeeds) {
    mountains.push({
      id: nextId++,
      x: ms.x,
      y: ms.y,
      radius: ms.r,
      height: ms.h,
      stoneLeft: 4,
      maxStone: 4,
      respawnTimer: 0,
    });
  }

  // Dense border trees around the world edges so the forest feels endless
  for (let i = 0; i < 240; i++) {
    const x = 45 + Math.random() * (WORLD_WIDTH - 90);
    const y = 45 + Math.random() * (WORLD_HEIGHT - 90);
    if (isInClearing(x, y, 25)) continue;
    if (isNearStream(x, y, 68)) continue;
    if (isTooCloseToMountain(x, y, 28)) continue;
    if (isTooCloseToTree(x, y, 74)) continue;

    const kinds: Tree['kind'][] = ['pine', 'oak', 'birch'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    trees.push({
      id: nextId++,
      x,
      y,
      radius: 17,
      kind,
      scale: 0.86 + Math.random() * 0.38,
      swayOffset: Math.random() * Math.PI * 2,
      chopCooldown: 0,
    });
  }

  // Decorative rocks
  for (let i = 0; i < 24; i++) {
    const x = 70 + Math.random() * (WORLD_WIDTH - 140);
    const y = 70 + Math.random() * (WORLD_HEIGHT - 140);
    if (isTooCloseToCampProp(x, y)) continue;
    if (isInClearing(x, y, -35)) continue;
    if (Math.abs(x - getStreamCenterX(y)) < 36) continue;
    if (isTooCloseToMountain(x, y, 24)) continue;
    if (isTooCloseToTree(x, y, 42)) continue;
    rocks.push({
      id: nextId++,
      x,
      y,
      radius: 13 + Math.random() * 7,
      variant: Math.floor(Math.random() * 3),
    });
  }

  const spawnNode = (kind: ResourceKind, count: number) => {
    let placed = 0;
    let attempts = 0;
    while (placed < count && attempts < 400) {
      attempts++;
      const x = 80 + Math.random() * (WORLD_WIDTH - 280);
      const y = 80 + Math.random() * (WORLD_HEIGHT - 160);
      if (isTooCloseToCampProp(x, y)) continue;
      if (isInClearing(x, y, -20)) continue;
      if (isNearStream(x, y, 52)) continue;
      if (isTooCloseToMountain(x, y, 24)) continue;
      if (isTooCloseToTree(x, y, 36)) continue;
      if (nodes.some((n) => dist(x, y, n.x, n.y) < 46)) continue;

      nodes.push({
        id: nextId++,
        kind,
        x,
        y,
        available: true,
        respawnTimer: 0,
        variant: Math.floor(Math.random() * 3),
      });
      placed++;
    }
  };

  spawnNode('berry_bush', 20);
  spawnNode('mushroom', 16);
  spawnNode('nut', 14);
  spawnNode('stick', 20);

  // Fishing spots right along the western bank of the stream
  const fishYs = [200, 460, 740, 1000];
  for (const fy of fishYs) {
    const fx = getStreamCenterX(fy) - 42;
    nodes.push({
      id: nextId++,
      kind: 'fish_spot',
      x: fx,
      y: fy,
      available: true,
      respawnTimer: 0,
      variant: 0,
    });
  }

  // Fireflies for dusk & night atmosphere
  for (let i = 0; i < 36; i++) {
    fireflies.push({
      x: 60 + Math.random() * (WORLD_WIDTH - 120),
      y: 60 + Math.random() * (WORLD_HEIGHT - 120),
      phase: Math.random() * Math.PI * 2,
      speed: 0.7 + Math.random() * 0.9,
      radius: 14 + Math.random() * 24,
    });
  }

  return {
    phase,
    player: {
      x: CAMP_CENTER_X - 4,
      y: CAMP_CENTER_Y + 62,
      vx: 0,
      vy: 0,
      facingX: 0,
      facingY: 1,
      walkCycle: 0,
      actionTimer: 0,
      targetX: null,
      targetY: null,
    },
    trees,
    rocks,
    mountains,
    dugHoles: [],
    nodes,
    particles: [],
    floatingTexts: [],
    fireflies,
    inventory: {
      berry: 2,
      mushroom: 0,
      nut: 1,
      fish: 0,
      root: 0,
      cooked_meal: 0,
      stick: 2,
      stone: 0,
      dirt: 0,
    },
    tools: {
      pickaxe: false,
      axe: false,
      shovel: false,
    },
    health: 100,
    hunger: 88,
    energy: 95,
    fire: 82,
    day: 1,
    timeOfDay: 0.14, // Morning sunlight
    elapsed: 0,
    isResting: false,
    restTimer: 0,
    nextId,
    emberTimer: 0,
    bestDays,
    causeOfDeath: '',
  };
}

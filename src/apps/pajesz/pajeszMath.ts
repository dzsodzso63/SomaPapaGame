import type {
  DyeSwatch,
  FallingClip,
  GrowthSpeed,
  HairNode,
  HairStrand,
  PajeszWorldState,
  Particle,
  PointerState,
  ToolDefinition,
  ToolId,
} from './types';

export const WORLD_WIDTH = 900;
export const WORLD_HEIGHT = 520;

export const HEAD_CENTER_X = 395;
export const HEAD_CENTER_Y = 210;

export const SEGMENT_LENGTH = 9;
export const MAX_NODES_PER_STRAND = 44; // ~396 px max hossz
export const MIN_NODES_PER_STRAND = 2;  // Mindig marad pici borosta, amiből visszanő

export const DEFAULT_HAIR_COLOR = '#2c1d12';

export const TOOLS: ToolDefinition[] = [
  {
    id: 'razor',
    name: 'Borotva',
    icon: '🪒',
    hint: 'Húzd végig a pajeszon a gyors borotváláshoz!',
  },
  {
    id: 'scissors',
    name: 'Olló',
    icon: '✂️',
    hint: 'Vágj bele pontosan ott, ahol áthúzod az ollót!',
  },
  {
    id: 'comb',
    name: 'Fésű',
    icon: '🪮',
    hint: 'Fésüld simára és formázd kedvedre a szálakat!',
  },
  {
    id: 'dye',
    name: 'Színező',
    icon: '🎨',
    hint: 'Válassz színt, és fesd be a pajeszt akár szivárványosra!',
  },
  {
    id: 'curler',
    name: 'Göndörítő',
    icon: '🌀',
    hint: 'Húzd át rajta, hogy vicces dugóhúzó tincseket kapj!',
  },
  {
    id: 'straightener',
    name: 'Hajvasaló',
    icon: '📏',
    hint: 'Egyenesítsd ki a göndör pajesz-tincseket!',
  },
  {
    id: 'dryer',
    name: 'Hajszárító',
    icon: '💨',
    hint: 'Fújd meg meleg levegővel – nézd, hogy lobog!',
  },
  {
    id: 'gel',
    name: 'Hajzselé',
    icon: '🧴',
    hint: 'Fixáld le a formát zselével, hogy úgy maradjon!',
  },
  {
    id: 'serum',
    name: 'Növesztő',
    icon: '🧪',
    hint: 'Csoda szérum: turbó sebességre kapcsolja a növekedést!',
  },
];

export const DYE_SWATCHES: DyeSwatch[] = [
  { id: 'black', name: 'Fekete', color: '#1a1512' },
  { id: 'brown', name: 'Barna', color: '#4a2e1b' },
  { id: 'blonde', name: 'Szőke', color: '#e6b84c' },
  { id: 'ginger', name: 'Vörös', color: '#c84b1f' },
  { id: 'pink', name: 'Pink', color: '#ec4899' },
  { id: 'blue', name: 'Kék', color: '#2563eb' },
  { id: 'green', name: 'Zöld', color: '#10b981' },
  { id: 'purple', name: 'Lila', color: '#8b5cf6' },
  { id: 'white', name: 'Ősz', color: '#cbd5e1' },
  { id: 'rainbow', name: 'Szivárvány', color: 'rainbow', isRainbow: true },
];

export const GROWTH_SPEED_MULTIPLIERS: Record<GrowthSpeed, number> = {
  pause: 0,
  normal: 1,
  fast: 2.6,
  turbo: 5.5,
};

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function createNode(x: number, y: number, color: string): HairNode {
  return { x, y, oldX: x, oldY: y, color };
}

export function createInitialStrands(baseColor = DEFAULT_HAIR_COLOR): HairStrand[] {
  const strands: HairStrand[] = [];
  let id = 0;

  // Pajesz zóna a fül előtt, a halántéktól az állkapocs vonaláig (3 oszlop x 11 sor)
  const rows = 11;
  const cols = 3;

  for (let r = 0; r < rows; r++) {
    const t = r / (rows - 1); // 0 = halánték, 1 = pajesz alja
    for (let c = 0; c < cols; c++) {
      const colFrac = c / (cols - 1);
      // Enyhén ívelt pajesz sáv
      const curveX = Math.sin(t * Math.PI * 0.8) * 10;
      const anchorX = 348 + colFrac * 24 + curveX + (Math.random() - 0.5) * 3;
      const anchorY = 148 + t * 88 + (Math.random() - 0.5) * 3;

      const initialNodesCount = 6 + Math.floor(Math.random() * 4) + (r > 6 ? 2 : 0);
      const baseAngle = Math.PI * 0.5 + (colFrac - 0.3) * 0.14 + (Math.random() - 0.5) * 0.08;

      const nodes: HairNode[] = [];
      for (let i = 0; i < initialNodesCount; i++) {
        const nx = anchorX + Math.cos(baseAngle) * i * SEGMENT_LENGTH;
        const ny = anchorY + Math.sin(baseAngle) * i * SEGMENT_LENGTH;
        nodes.push(createNode(nx, ny, baseColor));
      }

      strands.push({
        id: id++,
        anchorX,
        anchorY,
        baseAngle,
        thickness: 3.1 + Math.random() * 1.4,
        curliness: 0.12 + Math.random() * 0.12,
        gel: 0,
        shine: 0,
        curlPhase: Math.random() * Math.PI * 2,
        growthRate: 0.85 + Math.random() * 0.35,
        growthProgress: Math.random() * 0.8,
        nodes,
      });
    }
  }

  return strands;
}

export function createInitialWorldState(): PajeszWorldState {
  return {
    time: 0,
    strands: createInitialStrands(),
    clips: [],
    particles: [],
    mood: 'happy',
    moodTimer: 0,
    blinkTimer: 2.5,
    isBlinking: false,
    totalCutCount: 0,
    rainbowHue: 0,
  };
}

/** Távolság egy ponttól egy szakaszhoz */
function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function spawnClip(
  clips: FallingClip[],
  x: number,
  y: number,
  color: string,
  thickness: number,
): void {
  if (clips.length > 180) clips.shift();
  clips.push({
    x,
    y,
    vx: (Math.random() - 0.5) * 90,
    vy: -30 - Math.random() * 55,
    angle: Math.random() * Math.PI * 2,
    vAngle: (Math.random() - 0.5) * 10,
    length: 7 + Math.random() * 8,
    thickness,
    color,
    life: 0,
    maxLife: 1.4 + Math.random() * 0.8,
  });
}

function spawnParticle(
  particles: Particle[],
  p: Omit<Particle, 'life'>,
): void {
  if (particles.length > 140) particles.shift();
  particles.push({ ...p, life: 0 });
}

/** Folyamatos szőrnövesztés */
function growStrands(
  strands: HairStrand[],
  dt: number,
  speedMult: number,
): void {
  if (speedMult <= 0) return;

  for (const strand of strands) {
    if (strand.nodes.length >= MAX_NODES_PER_STRAND) continue;

    // Alap sebesség: ~1.3 szegmens / mp normál módban
    strand.growthProgress += dt * 1.15 * strand.growthRate * speedMult;

    while (
      strand.growthProgress >= 1 &&
      strand.nodes.length < MAX_NODES_PER_STRAND
    ) {
      strand.growthProgress -= 1;
      const last = strand.nodes[strand.nodes.length - 1];
      const prev = strand.nodes[strand.nodes.length - 2] ?? last;
      const dx = last.x - prev.x;
      const dy = last.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = last.x + (dx / len) * SEGMENT_LENGTH * 0.7;
      const ny = last.y + (dy / len) * SEGMENT_LENGTH * 0.7 + 2;

      // Az új növekvő tő vagy vég örökli a szomszéd színét (a növekedés a tövénél természetes,
      // de ha a végét növesztjük, az is látványos - itt a végét hosszabbítjuk, hogy a festett csík lejjebb csússzon vagy megtartsa a színt)
      strand.nodes.push(createNode(nx, ny, last.color));
    }
  }
}

/** Verlet fizika + göndörség + zselé + hajszárító szél */
function simulateHairPhysics(
  world: PajeszWorldState,
  dt: number,
  pointer: PointerState,
  activeTool: ToolId,
): void {
  const gravity = 430;
  const isDryerBlowing = activeTool === 'dryer' && pointer.isDown;

  // Hajszárító széliránya (jobbra-lefelé vagy az egér irányából a pajesz felé)
  const dryerDirX = pointer.x < HEAD_CENTER_X ? 1 : -1;
  const dryerDirY = pointer.y < 230 ? 0.35 : -0.25;

  for (const strand of world.strands) {
    const nodes = strand.nodes;
    if (nodes.length === 0) continue;

    // 0. csomópont mindig rögzítve van a bőrhöz
    nodes[0].x = strand.anchorX;
    nodes[0].y = strand.anchorY;
    nodes[0].oldX = strand.anchorX;
    nodes[0].oldY = strand.anchorY;

    // Zselé csökkenti a gravitációt és növeli a csillapítást
    const damping = 0.91 - strand.gel * 0.16;
    const effGravity = gravity * (1 - strand.gel * 0.88);

    for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i];
      const vx = (n.x - n.oldX) * damping;
      const vy = (n.y - n.oldY) * damping;

      n.oldX = n.x;
      n.oldY = n.y;

      let ax = 0;
      let ay = effGravity;

      // Enyhe természetes göndör hullámzás erő
      if (strand.curliness > 0.15) {
        const wave = Math.sin(i * 0.9 + strand.curlPhase) * strand.curliness * 260;
        ax += wave * (1 - strand.gel * 0.7);
      }

      // Hajszárító szélhatás
      if (isDryerBlowing) {
        const dist = Math.hypot(n.x - pointer.x, n.y - pointer.y);
        if (dist < 260) {
          const strength = (1 - dist / 260) * 2400;
          const flutter = Math.sin(world.time * 28 + i + strand.id) * 420;
          ax += dryerDirX * strength + flutter;
          ay += dryerDirY * strength * 0.6 + Math.cos(world.time * 22 + strand.id) * 260;
        }
      }

      n.x += vx + ax * dt * dt;
      n.y += vy + ay * dt * dt;
    }

    // Távolság-kényszerek megoldása (5 iteráció a stabilitásért)
    const iterations = 5;
    for (let iter = 0; iter < iterations; iter++) {
      nodes[0].x = strand.anchorX;
      nodes[0].y = strand.anchorY;

      for (let i = 0; i < nodes.length - 1; i++) {
        const a = nodes[i];
        const b = nodes[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        // Göndörségnél kicsit összébb húzódik a látszólagos szegmenshossz
        const targetLen = SEGMENT_LENGTH * (1 - strand.curliness * 0.18);
        const diff = (dist - targetLen) / dist;

        if (i === 0) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {
          a.x += dx * diff * 0.5;
          a.y += dy * diff * 0.5;
          b.x -= dx * diff * 0.5;
          b.y -= dy * diff * 0.5;
        }
      }
    }

    // Enyhe korlát, hogy ne lógjon ki a vászon alján túlra
    for (let i = 1; i < nodes.length; i++) {
      if (nodes[i].y > WORLD_HEIGHT - 8) {
        nodes[i].y = WORLD_HEIGHT - 8;
      }
    }
  }
}

export interface ToolActionResult {
  cutCount: number;
  combed: boolean;
  dyed: boolean;
  curled: boolean;
  straightened: boolean;
  gelled: boolean;
  serumed: boolean;
  drying: boolean;
}

function applyToolInteraction(
  world: PajeszWorldState,
  activeTool: ToolId,
  pointer: PointerState,
  selectedColor: string,
  isRainbow: boolean,
  dt: number,
): ToolActionResult {
  const result: ToolActionResult = {
    cutCount: 0,
    combed: false,
    dyed: false,
    curled: false,
    straightened: false,
    gelled: false,
    serumed: false,
    drying: false,
  };

  if (!pointer.isDown) return result;

  const moveDx = pointer.x - pointer.prevX;
  const moveDy = pointer.y - pointer.prevY;
  const moveDist = Math.hypot(moveDx, moveDy);

  // Hajszárító folyamatos részecskék
  if (activeTool === 'dryer') {
    result.drying = true;
    world.mood = 'windy';
    world.moodTimer = 0.4;
    if (Math.random() < 0.75) {
      const dirX = pointer.x < HEAD_CENTER_X ? 1 : -1;
      spawnParticle(world.particles, {
        x: pointer.x + (Math.random() - 0.5) * 18,
        y: pointer.y + (Math.random() - 0.5) * 18,
        vx: dirX * (220 + Math.random() * 140),
        vy: (Math.random() - 0.5) * 60,
        radius: 2 + Math.random() * 3,
        color: 'rgba(255, 255, 255, 0.7)',
        alpha: 0.75,
        maxLife: 0.45,
        kind: 'wind',
      });
    }
    return result;
  }

  const toolRadius =
    activeTool === 'razor'
      ? 24
      : activeTool === 'scissors'
        ? 16
        : activeTool === 'comb'
          ? 32
          : 26;

  for (const strand of world.strands) {
    const nodes = strand.nodes;

    if (activeTool === 'razor' || activeTool === 'scissors') {
      // Keresünk egy vágási pontot (alulról felfelé vagy az első találatnál)
      for (let i = MIN_NODES_PER_STRAND; i < nodes.length; i++) {
        const a = nodes[i - 1];
        const b = nodes[i];
        const d = distToSegment(pointer.x, pointer.y, a.x, a.y, b.x, b.y);
        if (d <= toolRadius) {
          // Levágjuk az i-től kezdődő csomópontokat
          const removed = nodes.splice(i);
          result.cutCount += removed.length;
          world.totalCutCount += removed.length;
          for (let k = 0; k < removed.length; k += 2) {
            spawnClip(
              world.clips,
              removed[k].x,
              removed[k].y,
              removed[k].color,
              strand.thickness,
            );
          }
          world.mood = activeTool === 'razor' ? 'tickled' : 'surprised';
          world.moodTimer = 0.65;
          break;
        }
      }
      continue;
    }

    // Egyéb eszközök minden közeli csomópontra hatnak
    let strandTouched = false;
    for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i];
      const d = Math.hypot(n.x - pointer.x, n.y - pointer.y);
      if (d > toolRadius) continue;

      strandTouched = true;
      const falloff = 1 - d / toolRadius;

      switch (activeTool) {
        case 'comb': {
          result.combed = true;
          // Húzás irányába simítja a szálat
          n.x += moveDx * 0.55 * falloff;
          n.y += moveDy * 0.55 * falloff;
          n.oldX = n.x - moveDx * 0.2;
          n.oldY = n.y - moveDy * 0.2;
          strand.curliness = Math.max(0.04, strand.curliness - 0.12 * dt);
          world.mood = 'relaxed';
          world.moodTimer = 0.7;
          break;
        }
        case 'dye': {
          result.dyed = true;
          const color = isRainbow
            ? `hsl(${Math.round((world.rainbowHue + i * 18) % 360)}, 88%, 55%)`
            : selectedColor;
          n.color = color;
          world.mood = 'happy';
          world.moodTimer = 0.6;
          if (Math.random() < 0.08) {
            spawnParticle(world.particles, {
              x: n.x,
              y: n.y,
              vx: (Math.random() - 0.5) * 40,
              vy: 20 + Math.random() * 40,
              radius: 2.5,
              color,
              alpha: 0.9,
              maxLife: 0.5,
              kind: 'drop',
            });
          }
          break;
        }
        case 'curler': {
          result.curled = true;
          strand.curliness = Math.min(1, strand.curliness + 1.4 * dt);
          world.mood = 'surprised';
          world.moodTimer = 0.6;
          if (Math.random() < 0.06) {
            spawnParticle(world.particles, {
              x: n.x,
              y: n.y,
              vx: (Math.random() - 0.5) * 25,
              vy: -25 - Math.random() * 35,
              radius: 4 + Math.random() * 4,
              color: '#f1f5f9',
              alpha: 0.65,
              maxLife: 0.65,
              kind: 'steam',
            });
          }
          break;
        }
        case 'straightener': {
          result.straightened = true;
          strand.curliness = Math.max(0, strand.curliness - 1.8 * dt);
          // Enyhén lefelé húzza
          n.y += 40 * dt * falloff;
          world.mood = 'proud';
          world.moodTimer = 0.6;
          if (Math.random() < 0.05) {
            spawnParticle(world.particles, {
              x: n.x,
              y: n.y,
              vx: (Math.random() - 0.5) * 20,
              vy: -20 - Math.random() * 25,
              radius: 3.5,
              color: '#e2e8f0',
              alpha: 0.55,
              maxLife: 0.5,
              kind: 'steam',
            });
          }
          break;
        }
        case 'gel': {
          result.gelled = true;
          strand.gel = Math.min(1, strand.gel + 1.6 * dt);
          strand.shine = Math.min(1, strand.shine + 1.8 * dt);
          // Zselézés közben is formázható
          if (moveDist > 0.5) {
            n.x += moveDx * 0.45 * falloff;
            n.y += moveDy * 0.45 * falloff;
            n.oldX = n.x;
            n.oldY = n.y;
          }
          world.mood = 'proud';
          world.moodTimer = 0.8;
          if (Math.random() < 0.06) {
            spawnParticle(world.particles, {
              x: n.x,
              y: n.y,
              vx: (Math.random() - 0.5) * 20,
              vy: -15 - Math.random() * 20,
              radius: 2.5,
              color: '#bae6fd',
              alpha: 0.9,
              maxLife: 0.5,
              kind: 'sparkle',
            });
          }
          break;
        }
        case 'serum': {
          result.serumed = true;
          strand.growthProgress += dt * 11;
          strand.shine = Math.min(1, strand.shine + 0.8 * dt);
          world.mood = 'surprised';
          world.moodTimer = 0.7;
          if (Math.random() < 0.09) {
            spawnParticle(world.particles, {
              x: n.x,
              y: n.y,
              vx: (Math.random() - 0.5) * 35,
              vy: -30 - Math.random() * 35,
              radius: 2.5 + Math.random() * 2,
              color: '#4ade80',
              alpha: 0.95,
              maxLife: 0.6,
              kind: 'sparkle',
            });
          }
          break;
        }
      }
    }

    if (strandTouched && activeTool === 'dye') {
      world.rainbowHue = (world.rainbowHue + dt * 90) % 360;
    }
  }

  return result;
}

/** Hulló hajdarabok és részecskék frissítése */
function updateEffects(world: PajeszWorldState, dt: number): void {
  for (let i = world.clips.length - 1; i >= 0; i--) {
    const c = world.clips[i];
    c.life += dt;
    if (c.life >= c.maxLife || c.y > WORLD_HEIGHT + 20) {
      world.clips.splice(i, 1);
      continue;
    }
    c.vy += 420 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.angle += c.vAngle * dt;
  }

  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      world.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

export function stepPajeszWorld(
  world: PajeszWorldState,
  dt: number,
  growthSpeed: GrowthSpeed,
  activeTool: ToolId,
  pointer: PointerState,
  selectedColor: string,
  isRainbow: boolean,
): ToolActionResult {
  const safeDt = Math.min(dt, 0.05);
  world.time += safeDt;

  // Pislogás időzítő
  world.blinkTimer -= safeDt;
  if (world.blinkTimer <= 0) {
    if (world.isBlinking) {
      world.isBlinking = false;
      world.blinkTimer = 2.2 + Math.random() * 3.0;
    } else {
      world.isBlinking = true;
      world.blinkTimer = 0.13;
    }
  }

  // Hangulat visszaállása
  if (world.moodTimer > 0) {
    world.moodTimer -= safeDt;
    if (world.moodTimer <= 0) {
      world.mood = 'happy';
    }
  }

  growStrands(world.strands, safeDt, GROWTH_SPEED_MULTIPLIERS[growthSpeed]);

  const actionResult = applyToolInteraction(
    world,
    activeTool,
    pointer,
    selectedColor,
    isRainbow,
    safeDt,
  );

  simulateHairPhysics(world, safeDt, pointer, activeTool);
  updateEffects(world, safeDt);

  return actionResult;
}

/** Átlagos pajesz hossz centiméterben (játékos mérőszám) */
export function getAverageLengthCm(strands: HairStrand[]): number {
  if (strands.length === 0) return 0;
  let totalNodes = 0;
  for (const s of strands) {
    totalNodes += Math.max(0, s.nodes.length - MIN_NODES_PER_STRAND);
  }
  const avgNodes = totalNodes / strands.length;
  return Math.round(avgNodes * 0.65 * 10) / 10;
}

/** Pajesz megmosása (szín, zselé, göndörség visszaállítása természetesre) */
export function washPajesz(world: PajeszWorldState): void {
  for (const strand of world.strands) {
    strand.curliness = 0.14;
    strand.gel = 0;
    strand.shine = 0;
    for (const node of strand.nodes) {
      node.color = DEFAULT_HAIR_COLOR;
    }
  }
  // Hab és vízcsepp részecskék
  for (let i = 0; i < 28; i++) {
    spawnParticle(world.particles, {
      x: 350 + (Math.random() - 0.5) * 70,
      y: 200 + (Math.random() - 0.5) * 120,
      vx: (Math.random() - 0.5) * 110,
      vy: -40 - Math.random() * 80,
      radius: 4 + Math.random() * 6,
      color: i % 2 === 0 ? '#ffffff' : '#bae6fd',
      alpha: 0.85,
      maxLife: 0.8 + Math.random() * 0.4,
      kind: 'foam',
    });
  }
  world.mood = 'happy';
  world.moodTimer = 1.0;
}

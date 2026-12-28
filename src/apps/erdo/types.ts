export type GamePhase = 'title' | 'playing' | 'gameover';

export type ResourceKind =
  | 'berry_bush'
  | 'mushroom'
  | 'nut'
  | 'stick'
  | 'fish_spot';

export type InventoryItemKind =
  | 'berry'
  | 'mushroom'
  | 'nut'
  | 'fish'
  | 'root'
  | 'cooked_meal'
  | 'stick'
  | 'stone'
  | 'dirt';

export interface Inventory {
  berry: number;
  mushroom: number;
  nut: number;
  fish: number;
  root: number;
  cooked_meal: number;
  stick: number;
  stone: number;
  dirt: number;
}

export interface Tools {
  pickaxe: boolean;
  axe: boolean;
  shovel: boolean;
}

export interface Tree {
  id: number;
  x: number;
  y: number;
  radius: number;
  kind: 'pine' | 'oak' | 'birch';
  scale: number;
  swayOffset: number;
  chopCooldown: number;
}

export interface Rock {
  id: number;
  x: number;
  y: number;
  radius: number;
  variant: number;
}

export interface Mountain {
  id: number;
  x: number;
  y: number;
  radius: number;
  height: number;
  stoneLeft: number;
  maxStone: number;
  respawnTimer: number;
}

export interface DugHole {
  id: number;
  x: number;
  y: number;
  radius: number;
}

export interface ForageNode {
  id: number;
  kind: ResourceKind;
  x: number;
  y: number;
  available: boolean;
  respawnTimer: number;
  variant: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  alpha: number;
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface Firefly {
  x: number;
  y: number;
  phase: number;
  speed: number;
  radius: number;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  walkCycle: number;
  actionTimer: number;
  targetX: number | null;
  targetY: number | null;
}

export interface NearbyAction {
  id: string;
  label: string;
  icon: string;
  kind:
    | 'gather'
    | 'fire_stoke'
    | 'fire_cook'
    | 'tent_rest'
    | 'stream_drink'
    | 'workbench'
    | 'mine_rock'
    | 'chop_tree';
  nodeId?: number;
}

export interface GameWorld {
  phase: GamePhase;
  player: Player;
  trees: Tree[];
  rocks: Rock[];
  mountains: Mountain[];
  dugHoles: DugHole[];
  nodes: ForageNode[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  fireflies: Firefly[];
  inventory: Inventory;
  tools: Tools;
  health: number;
  hunger: number;
  energy: number;
  fire: number;
  day: number;
  /** 0..1 where 0.0 = dawn, 0.25 = noon, 0.55 = dusk, 0.75 = midnight */
  timeOfDay: number;
  elapsed: number;
  isResting: boolean;
  restTimer: number;
  nextId: number;
  emberTimer: number;
  bestDays: number;
  causeOfDeath: string;
}

export const WORLD_WIDTH = 1600;
export const WORLD_HEIGHT = 1200;

export const CAMP_CENTER_X = WORLD_WIDTH / 2;
export const CAMP_CENTER_Y = WORLD_HEIGHT / 2;

export const CAMPFIRE_X = CAMP_CENTER_X + 36;
export const CAMPFIRE_Y = CAMP_CENTER_Y + 26;

export const TENT_X = CAMP_CENTER_X - 72;
export const TENT_Y = CAMP_CENTER_Y - 36;

export const WORKBENCH_X = CAMP_CENTER_X + 86;
export const WORKBENCH_Y = CAMP_CENTER_Y - 38;

export const STREAM_X = 1360;

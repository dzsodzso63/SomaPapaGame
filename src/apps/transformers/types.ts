import type { PlanetId, SpacePlanetWorld } from './spaceWorlds';
export type { PlanetId };

export type Faction = 'autobot' | 'decepticon' | 'dinobot' | 'maximal';

export type AltModeKind =
  | 'truck'
  | 'sportscar'
  | 'jet'
  | 'helicopter'
  | 'tank'
  | 'motorcycle'
  | 'police'
  | 'ambulance'
  | 'trex'
  | 'wolf'
  | 'falcon'
  | 'spaceship'
  | 'bulldozer';

export interface TransformerSpec {
  id: string;
  name: string;
  hungarianTitle: string;
  faction: Faction;
  altMode: AltModeKind;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  robotScale: number;
  robotSpeed: number;
  altSpeed: number;
  canFly: boolean;
  specialName: string;
  quote: string;
  isCustom?: boolean;
}

export type TreeKind = 'pine' | 'oak' | 'birch' | 'bush';

export interface WorldTree {
  id: number;
  x: number;
  y: number;
  radius: number;
  kind: TreeKind;
  tint: string;
  swayOffset: number;
}

export type BuildingKind = 'skyscraper' | 'apartment' | 'shop' | 'house' | 'tower' | 'garage';

export interface WorldBuilding {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  height3d: number;
  kind: BuildingKind;
  wallColor: string;
  roofColor: string;
  windowSeed: number;
}

export type AnimalKind = 'deer' | 'fox' | 'rabbit' | 'wolf' | 'bear' | 'bird' | 'dog' | 'fish';

export interface WorldAnimal {
  id: number;
  kind: AnimalKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  homeX: number;
  homeY: number;
  state: 'wander' | 'idle' | 'flee' | 'fly';
  stateTimer: number;
  animPhase: number;
  scale: number;
  fleeCooldown: number;
}

export interface EnergonCrystal {
  id: number;
  x: number;
  y: number;
  collected: boolean;
  respawnTimer: number;
  pulseOffset: number;
  value: number;
}

export interface TrafficCar {
  id: number;
  x: number;
  y: number;
  axis: 'h' | 'v';
  dir: 1 | -1;
  speed: number;
  color: string;
  laneCoord: number;
  spinTimer?: number;
  hitCooldown?: number;
}

export interface StreetPoop {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hopPhase: number;
  hopSpeed: number;
  shootCooldown: number;
  hp: number;
  maxHp: number;
  respawnTimer: number;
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
  glow?: boolean;
}

export interface TransformerHouse {
  id: number;
  ownerId: string;
  ownerName: string;
  color: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SecretAgentNpc {
  id: number;
  name: string;
  x: number;
  y: number;
  angle: number;
  color: string;
  homeX: number;
  homeY: number;
  timer: number;
  funnyTimer?: number;
  hitCooldown?: number;
  isCivilian?: boolean;
  hairColor?: string;
}
export interface WorldRock {
  id: number;
  x: number;
  y: number;
  radius: number;
  variant: number;
}

export interface EvilBase {
  x: number;
  y: number;
  w: number;
  h: number;
  meadowX: number;
  meadowY: number;
  meadowW: number;
  meadowH: number;
  walls: { x: number; y: number; w: number; h: number }[];
}

export interface EvilTransformer {
  id: number;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radarAngle: number;
  radarRange: number;
  radarFov: number;
  primaryColor: string;
  accentColor: string;
  patrolCenterX: number;
  patrolCenterY: number;
  patrolRadius: number;
  state: 'patrol' | 'alert';
  shootCooldown: number;
  hp: number;
  maxHp: number;
  respawnTimer: number;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  radius: number;
  kind: 'laser' | 'flame' | 'sonic';
  fromEvil?: boolean;
  damage?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  mode: 'robot' | 'alt' | 'human';
  /** 0 = full robot, 1 = full alt mode */
  transformProgress: number;
  transformDir: 0 | 1 | -1;
  boostEnergy: number;
  isBoosting: boolean;
  walkPhase: number;
  specialCooldown: number;
  energonCount: number;
  animalsGreeted: number;
  score: number;
  isFlying: boolean;
  isSwimming: boolean;
  isHiding: boolean;
  canHideNear: boolean;
  lives: number;
  maxLives: number;
  invulnTimer: number;
  shieldTimer: number;
  altitude: number;
  jumpZ: number;
  jumpVz: number;
  hasJetpack?: boolean;
}

export interface RoadSegment {
  x: number;
  y: number;
  w: number;
  h: number;
  axis: 'h' | 'v';
}

export interface BridgeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TransformersWorld {
  width: number;
  height: number;
  cityEndX: number;
  riverCenterX: number;
  riverPoints: { x: number; y: number }[];
  roads: RoadSegment[];
  bridges: BridgeRect[];
  parkRect: { x: number; y: number; w: number; h: number };
  evilBase: EvilBase;
  transformerHouses: TransformerHouse[];
  secretAgents: SecretAgentNpc[];
  rocks: WorldRock[];
  evilBots: EvilTransformer[];
  trees: WorldTree[];
  buildings: WorldBuilding[];
  animals: WorldAnimal[];
  energon: EnergonCrystal[];
  traffic: TrafficCar[];
  streetPoops: StreetPoop[];
  earthRocket: { x: number; y: number };
  currentPlanet: PlanetId;
  spaceWorlds: Record<Exclude<PlanetId, 'earth'>, SpacePlanetWorld>;
  particles: Particle[];
  projectiles: Projectile[];
  floatingTexts: FloatingText[];
  player: PlayerState;
  timeOfDay: number; // 0..1 (0.25 = noon, 0.75 = midnight)
  autoDayNight: boolean;
  elapsed: number;
}

export const WORLD_WIDTH = 6000;
export const WORLD_HEIGHT = 6000;

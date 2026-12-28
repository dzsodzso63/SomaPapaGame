export interface Vec2 {
  x: number;
  y: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type HatKind = 'none' | 'cap' | 'crown' | 'cowboy' | 'bow';
export type OutfitStyle = 'overalls' | 'tshirt' | 'superhero' | 'dress';
export type GlassesKind = 'none' | 'sunglasses' | 'round';
export type HairStyle = 'none' | 'spiky' | 'long' | 'pigtails';

export interface OutfitConfig {
  hat: HatKind;
  style: OutfitStyle;
  outfitColor: string;
  glasses: GlassesKind;
  hair: HairStyle;
  lipstick: string; // '' = nincs
  eyeshadow: string; // '' = nincs
  blush: string; // '' = nincs
  nailColor: string; // '' = nincs
  nailGlitter: boolean;
}

export type FurnitureKind = 'sofa' | 'table' | 'bed' | 'plant' | 'tv' | 'rug' | 'dogbed';

export interface FurnitureItem {
  id: string;
  kind: FurnitureKind;
  x: number;
  y: number;
  color: string;
}

export interface PlayerState {
  // Világkoordináták (x: bal-jobb, y: előre-hátra, z: magasság a talajtól)
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;

  // Merre néz a karakter (radiánban, 0 = jobbra, PI/2 = előre/lefelé)
  facing: number;
  onGround: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;

  // Lötyi-lötyi (wobbly) rugó-fizika állapotok
  leanX: number;
  leanY: number;
  leanVelX: number;
  leanVelY: number;

  headOffX: number;
  headOffY: number;
  headVelX: number;
  headVelY: number;

  squash: number; // 1 = normál, <1 = összenyomódott, >1 = megnyúlt
  squashVel: number;

  walkPhase: number;
  wobbleTime: number;
  flopTimer: number; // vicces lötyögés / rongybaba-ugrándozás
  blinkTimer: number;
  isBlinking: boolean;

  isSwimming: boolean;
  drivingVehicleId: string | null;
  ridingAnimalId: string | null;
  insideHouseId: string | null;
  inSpace: boolean;
  rocketLaunchTimer: number;
  hunger: number; // 0..10 kajaszint

  color: string;
  outfit: OutfitConfig;
}

export type VehicleKind = 'car' | 'tractor' | 'quad' | 'supercar' | 'flyingcar';

export interface Vehicle {
  id: string;
  kind: VehicleKind;
  name: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  angle: number;
  radius: number;
  maxSpeed: number;
  accel: number;
  color: string;
  wheelSpin: number;
  bouncePhase: number;
  npcDriverColor?: string;
  npcTimer?: number;
}

export type WorldObjectKind =
  | 'tree'
  | 'rock'
  | 'crate'
  | 'trampoline'
  | 'ball'
  | 'bush'
  | 'flower'
  | 'bench'
  | 'signpost'
  | 'pond'
  | 'fence'
  | 'house'
  | 'campfire'
  | 'star'
  | 'rocket'
  | 'crystal'
  | 'crater'
  | 'spaceplant'
  | 'mall'
  | 'salon'
  | 'shop'
  | 'petshop'
  | 'villa'
  | 'pool'
  | 'buffet'
  | 'restaurant'
  | 'skyscraper'
  | 'spacedome';

export interface WorldObject {
  id: string;
  kind: WorldObjectKind;
  x: number;
  y: number;
  z: number;
  // Ütközési és vizuális méretek
  radius: number;
  height: number;
  // Opcionális mozgási sebesség (pl. labda vagy tolható láda)
  vx?: number;
  vy?: number;
  vz?: number;
  // Vizuális változatosság
  variant?: number;
  color?: string;
  label?: string;
  // Állható-e a tetején (platformként működik)
  standable?: boolean;
  // Átjárható-e (pl. virág)
  passable?: boolean;
  // Trambulin animáció
  bounceAnim?: number;
  // Labda forgási fázis
  rollAngle?: number;
}

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface GrassPatch {
  x: number;
  y: number;
  radiusX: number;
  radiusY: number;
  color: string;
}

export type AnimalKind =
  | 'sheep'
  | 'bunny'
  | 'duck'
  | 'bird'
  | 'horse'
  | 'bear'
  | 'alien'
  | 'ufo'
  | 'npc'
  | 'spacejelly';

export interface Animal {
  id: string;
  kind: AnimalKind;
  name?: string;
  rideable?: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facing: number;
  homeX: number;
  homeY: number;
  wanderTimer: number;
  phase: number;
  color: string;
}

export type QuestDifficulty = 'Könnyű' | 'Közepes' | 'Nehéz' | 'Mester';

export interface QuestItem {
  id: string;
  title: string;
  description: string;
  difficulty: QuestDifficulty;
  progress: number;
  target: number;
  completed: boolean;
}

export type JobKind = 'delivery' | 'cleaner' | 'taxi';

export interface ActiveJob {
  kind: JobKind;
  title: string;
  reward: number;
  targets: Array<{ x: number; y: number; collected?: boolean }>;
  step: number; // pl. taxi: 0 = felvétel, 1 = célba juttatás
}

export interface WorldConfig {
  width: number;
  height: number;
  halfW: number;
  halfH: number;
}

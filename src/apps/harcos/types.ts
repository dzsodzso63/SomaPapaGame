export const GAME_WIDTH = 450;
export const GAME_HEIGHT = 700;

/** A 3 sáv határai (bal: cső +1 táblák, közép: ellenségek, jobb: erős ellenségek) */
export const LANE_WIDTH = GAME_WIDTH / 3;
export const LEFT_LANE_CENTER = LANE_WIDTH * 0.5;
export const CENTER_LANE_CENTER = LANE_WIDTH * 1.5;
export const RIGHT_LANE_CENTER = LANE_WIDTH * 2.5;

/** A harcosok alapértelmezett Y pozíciója a képernyő alján */
export const PLAYER_BASE_Y = GAME_HEIGHT - 88;
export const PLAYER_MIN_X = 34;
export const PLAYER_MAX_X = GAME_WIDTH - 34;

export interface PlusBoard {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  value: number;
}

export type GiftKind = 'warriors' | 'life';

export interface Gift {
  id: number;
  x: number;
  y: number;
  size: number;
  speed: number;
  swayPhase: number;
  kind: GiftKind;
}

export type EnemyKind = 'weak' | 'medium' | 'strong' | 'boss';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  radius: number;
  speed: number;
  hp: number;
  maxHp: number;
  walkPhase: number;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  isClub?: boolean;
  rotation?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  decay: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
  vy: number;
}

export type GamePhase = 'ready' | 'playing' | 'paused' | 'gameover';

export const KILLS_FOR_BOSS = 50;
export const INITIAL_LIVES = 10;

export interface GameState {
  phase: GamePhase;
  playerX: number;
  targetX: number | null;
  warriors: number;
  allies: number;
  gold: number;
  weaponLevel: number;
  armorLevel: number;
  lives: number;
  level: number;
  levelKills: number;
  bossSpawnedForLevel: boolean;
  score: number;
  bestScore: number;
  elapsedTime: number;
  pipePulse: number;
  nextBoardTimer: number;
  nextEnemyTimer: number;
  nextRightEnemyTimer: number;
  nextGiftTimer: number;
  shootTimer: number;
  allyAttackTimer: number;
  allySwingTimer: number;
  boards: PlusBoard[];
  gifts: Gift[];
  enemies: Enemy[];
  projectiles: Projectile[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  nextEntityId: number;
}

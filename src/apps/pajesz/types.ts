export type ToolId =
  | 'razor'
  | 'scissors'
  | 'comb'
  | 'dye'
  | 'curler'
  | 'straightener'
  | 'dryer'
  | 'gel'
  | 'serum';

export type GrowthSpeed = 'pause' | 'normal' | 'fast' | 'turbo';

export type FaceMood =
  | 'happy'
  | 'relaxed'
  | 'tickled'
  | 'surprised'
  | 'proud'
  | 'windy';

export interface HairNode {
  x: number;
  y: number;
  oldX: number;
  oldY: number;
  color: string;
}

export interface HairStrand {
  id: number;
  anchorX: number;
  anchorY: number;
  /** Természetes szög (enyhe előre-lefelé dőlés) */
  baseAngle: number;
  thickness: number;
  /** 0 = egyenes, 1 = erősen göndör / spirál */
  curliness: number;
  /** 0 = puha, 1 = zselézett / megtartja a formáját */
  gel: number;
  /** Fényesség (zselé / szérum) */
  shine: number;
  /** Egyedi fázis a göndörséghez */
  curlPhase: number;
  /** Növekedési szorzó */
  growthRate: number;
  /** Aktuális növekedési puffer az új szegmenshez */
  growthProgress: number;
  /** Szál szegmensei (0. elem a töve, az utolsó a vége) */
  nodes: HairNode[];
}

export interface FallingClip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  vAngle: number;
  length: number;
  thickness: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'steam' | 'sparkle' | 'wind' | 'foam' | 'drop';
}

export interface PointerState {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  isDown: boolean;
  inside: boolean;
}

export interface PajeszWorldState {
  time: number;
  strands: HairStrand[];
  clips: FallingClip[];
  particles: Particle[];
  mood: FaceMood;
  moodTimer: number;
  blinkTimer: number;
  isBlinking: boolean;
  /** Megnyírt / aktív interakciós számláló a hangulathoz és statisztikához */
  totalCutCount: number;
  rainbowHue: number;
}

export interface ToolDefinition {
  id: ToolId;
  name: string;
  icon: string;
  hint: string;
}

export interface DyeSwatch {
  id: string;
  name: string;
  color: string;
  isRainbow?: boolean;
}

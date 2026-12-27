/**
 * A Moonwalking alkalmazás típusdefiníciói.
 * Ezeket a típusokat később könnyen ki tudjuk bővíteni
 * ugrással, akadályokkal és pontszámlálóval is!
 */

/** A játék jelenlegi állapota */
export type GameStatus = 'idle' | 'moonwalking' | 'paused' | 'gameover';

/** Egyszerű 2D pont a vásznon */
export interface Vec2 {
  x: number;
  y: number;
}

/** Egy láb kiszámított ízületi pozíciói a rajzoláshoz */
export interface LegPose {
  hip: Vec2;
  knee: Vec2;
  ankle: Vec2;
  /** A cipő elülső talppontja (lábujjhegy / talppárna) */
  toe: Vec2;
  /** A cipő sarokpontja */
  heel: Vec2;
  /** A cipő dőlésszöge radiánban (0 = lapos talp, >0 = megemelt sarok) */
  footAngle: number;
  /** Igaz, ha ez a láb éppen laposan csúszik hátrafelé a padlón */
  isSliding: boolean;
}

/** A teljes karakter kiszámított póza egy adott képkockában */
export interface JacksonPose {
  hip: Vec2;
  shoulder: Vec2;
  head: Vec2;
  torsoLean: number;
  headGlideX: number;
  frontLeg: LegPose;
  backLeg: LegPose;
  frontArmAngle: number;
  frontForearmAngle: number;
  backArmAngle: number;
  backForearmAngle: number;
  /** 0 = kar lent lendül, 1 = kéz a kalap karimáján (alapállás) */
  hatHandBlend: number;
  /** Aktuális ugrási magasság a színpad padlója felett (0 = földön áll) */
  jumpY: number;
}

/** Csillogó szikra részecske a csúszó cipő alól */
export interface Sparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

/** Egy néző sziluettje a háttérben lévő közönségben */
export interface CrowdMember {
  /** Helyzet az ismétlődő háttérsávon belül */
  xOffset: number;
  /** 0 = hátsó sor, 1 = első sor */
  row: 0 | 1;
  height: number;
  shoulderWidth: number;
  phaseOffset: number;
  armStyle: 'both' | 'left' | 'right' | 'none';
  hasGlowstick: boolean;
  glowColor: string;
}

/** Rövid fényképezőgép-vaku villanás a nézőtéren */
export interface CameraFlash {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

/** Egyszerű ütközési téglalap (AABB) */
export interface Hitbox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Színpadi akadály (lapos monitor hangfal, magas mikrofonállvány vagy belógó diszkógömb) */
export interface SpeakerObstacle {
  id: number;
  kind: 'speaker' | 'micStand' | 'discoBall';
  /** Bal élének X koordinátája a színpadon */
  x: number;
  width: number;
  height: number;
  variant: 'compact' | 'wide';
  ledColor: string;
  /** Igaz, ha ezzel az akadállyal ütközött / ebben botlott meg Jackson */
  hit: boolean;
  /** Igaz, ha Jackson már ráugrott a tetejére (csak hangfalnál, így lelépéskor nem akad bele!) */
  landedOn: boolean;
  /** Rövid felvillanás (1 -> 0), amikor Jackson sikeresen ráugrik a hangfalra */
  landingFlash: number;
}

/** Összegyűjthető villám a színpadon (lent vagy fent) */
export interface LightningPickup {
  id: number;
  x: number;
  y: number;
  collected: boolean;
}

/** Eleséskor a fejről lerepülő fekete fedóra kalap fizikája */
export interface DetachedHat {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
}

/** A 60 FPS-es animációs ciklus belső állapota (React újrarenderelés nélkül) */
export interface StageState {
  status: GameStatus;
  speedMultiplier: number;
  /** 0 = álló alapállás, 1 = teljes moonwalk – ettől lesz lágy az elindulás */
  blend: number;
  /** Folyamatos moonwalk fázis (1.0 = egy teljes kétlépéses ciklus) */
  cyclePhase: number;
  /** Összes eltelt idő másodpercben (fényekhez, csillogáshoz, közönséghez) */
  time: number;
  /** A színpad padlójának vízszintes elmozdulása (pixel) */
  stageScroll: number;
  /** A háttérben lévő közönség elmozdulása (lassabb parallax) */
  crowdScroll: number;
  /** A felső reflektor-állvány elmozdulása (még lassabb parallax) */
  trussScroll: number;
  /** Ugrási magasság a színpad felett (pixel, 0 = talajon) */
  jumpY: number;
  /** Függőleges sebesség ugrás közben (pixel/mp, pozitív = felfelé) */
  jumpVy: number;
  /** Igaz, ha Jackson lába biztosan támaszkodik (vagy a padlón, vagy egy hangfal tetején!) */
  isGrounded: boolean;
  /** Igaz, ha a jelenlegi ugrás során már elhasználta a levegőben a dupla ugrást */
  hasDoubleJumped: boolean;
  /** Igaz, ha a játékos nyomva tartja az előrehajlást (Lefelé nyíl / Xbox X) */
  isLeaning: boolean;
  /** 0 = egyenes tartás, 1 = teljes Smooth Criminal előrehajlás */
  leanAmount: number;
  /** 0 = talajon lévő póz, 1 = levegőben lévő ugrópóz */
  airBlend: number;
  /** Rövid ruganyos talajfogási hajlítás (1 -> 0) */
  landingSquash: number;
  /** Ugrás-puffer: ha földet érés előtt egy pillanattal nyomunk Space-t, azonnal ugrik */
  jumpBufferTimer: number;
  /** Aktív akadályok (lapos színpadi hangfalak) */
  obstacles: SpeakerObstacle[];
  /** Hány pixel görgetés múlva érkezik a következő véletlenszerű hangfal */
  nextObstacleDist: number;
  /** Egyedi sorszám az akadályoknak */
  nextObstacleId: number;
  /** Rövid védelem ütközés után, hogy egy félrement Space ne indítsa újra azonnal */
  gameOverLockTimer: number;
  /** Elesés animáció eltelt ideje (mp) belebotlás után */
  fallTime: number;
  /** Igaz, ha a padlóra csapódás szikrái már megjelentek */
  fallImpactSpawned: boolean;
  /** A fejről lerepülő kalap (csak eleséskor létezik) */
  detachedHat: DetachedHat | null;
  /** Aktív villámok a színpadon */
  lightnings: LightningPickup[];
  /** Hány pixel görgetés múlva érkezik a következő villám */
  nextLightningDist: number;
  nextLightningId: number;
  /** Hátralévő turbó távolság (pixelben, 0 = nincs turbó) */
  turboRemainingPixels: number;
  sparkles: Sparkle[];
  flashes: CameraFlash[];
  nextFlashIn: number;
}

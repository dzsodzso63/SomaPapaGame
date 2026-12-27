import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createStars,
  drawSpaceBackground,
  SPACE_HEIGHT,
  SPACE_WIDTH,
  updateSpaceBackground,
  type ShootingStar,
  type Star,
} from './drawSpace';
import { drawSpaceship, type SpaceshipState } from './drawSpaceship';
import {
  createBossMonster,
  createExplosion,
  createGift,
  createMonster,
  createPoop,
  createShipHitSparks,
  drawBullets,
  drawEnemyBullets,
  drawExplosions,
  drawFloatingTexts,
  drawGifts,
  drawMonsters,
  drawPoops,
  type Bullet,
  type ExplosionParticle,
  type FloatingText,
  type Gift,
  type Monster,
  type Poop,
} from './monsters';
import { playPewSound, unlockSpaceAudio } from './soundEffects';
import './UrtamadasApp.css';

const SHIP_MARGIN_X = 36; // ne lógjon ki a képernyő széléről
const SHIP_BOTTOM_OFFSET = 54;

const MAX_LIVES = 5;
const FIRE_INTERVAL = 0.48; // másodpercenként ~2 lövés
const BULLET_SPEED = 340;
const ENEMY_BULLET_SPEED = 240;
const BOSS_BULLET_SPEED = 310;
const ENEMY_HIT_PENALTY = 5;
const MONSTER_SPAWN_INTERVAL = 1.45;
const KILLS_PER_LEVEL = 50;
const GIFT_SPAWN_MIN = 6;
const GIFT_SPAWN_MAX = 10;
const POOP_SPAWN_MIN = 8;
const POOP_SPAWN_MAX = 14;
const POOP_DAMAGE_LIVES = 2;
const GAMEPAD_DEADZONE = 0.14;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/** Safari kompatibilitáshoz szükséges kiegészítő Fullscreen API típusok */
interface WebkitFullscreenElement extends HTMLDivElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface WebkitFullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

function getActiveFullscreenElement(): Element | null {
  const doc = document as WebkitFullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

export function UrtamadasApp() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const restartBtnRef = useRef<HTMLButtonElement | null>(null);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [levelKills, setLevelKills] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [gameOver, setGameOver] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isCssFullscreen, setIsCssFullscreen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const isMutedRef = useRef(false);
  const wasNativeFullscreenRef = useRef(false);
  const wasGamepadYPressedRef = useRef(false);
  const wasGamepadRestartPressedRef = useRef(false);
  const gamepadDirRef = useRef(0);

  // Játékállapot ref-ben a 60 FPS-es animációs ciklushoz
  const stateRef = useRef<{
    worldWidth: number;
    worldHeight: number;
    stars: Star[];
    shootingStars: ShootingStar[];
    ship: SpaceshipState;
    bullets: Bullet[];
    enemyBullets: Bullet[];
    monsters: Monster[];
    gifts: Gift[];
    poops: Poop[];
    explosions: ExplosionParticle[];
    floatingTexts: FloatingText[];
    nextMonsterId: number;
    nextGiftId: number;
    nextPoopId: number;
    level: number;
    levelKills: number;
    bossSpawnedForLevel: boolean;
    levelBanner: {
      title: string;
      subtitle: string;
      timer: number;
      maxTimer: number;
    } | null;
    fireTimer: number;
    spawnTimer: number;
    giftTimer: number;
    poopTimer: number;
    doubleShotTimer: number;
    rapidFireTimer: number;
    shieldTimer: number;
    score: number;
    lives: number;
    gameOver: boolean;
    damageFlash: number;
    time: number;
    keys: { left: boolean; right: boolean };
    pointerActive: boolean;
    pointerTargetX: number | null;
  } | null>(null);

  if (!stateRef.current) {
    stateRef.current = {
      worldWidth: SPACE_WIDTH,
      worldHeight: SPACE_HEIGHT,
      stars: createStars(165),
      shootingStars: [],
      ship: {
        x: SPACE_WIDTH / 2,
        y: SPACE_HEIGHT - SHIP_BOTTOM_OFFSET,
        width: 60,
        height: 50,
        vx: 0,
        tilt: 0,
      },
      bullets: [],
      enemyBullets: [],
      monsters: [],
      gifts: [],
      poops: [],
      explosions: [],
      floatingTexts: [],
      nextMonsterId: 1,
      nextGiftId: 1,
      nextPoopId: 1,
      level: 1,
      levelKills: 0,
      bossSpawnedForLevel: false,
      levelBanner: null,
      fireTimer: 0,
      spawnTimer: 0.4,
      giftTimer: 5,
      poopTimer: 6,
      doubleShotTimer: 0,
      rapidFireTimer: 0,
      shieldTimer: 0,
      score: 0,
      lives: MAX_LIVES,
      gameOver: false,
      damageFlash: 0,
      time: 0,
      keys: { left: false, right: false },
      pointerActive: false,
      pointerTargetX: null,
    };
  }

  /** Játék újraindítása (pontok nullázása, 3 élet visszaállítása) */
  const restartGame = useCallback(() => {
    const st = stateRef.current;
    if (!st) return;
    st.bullets = [];
    st.enemyBullets = [];
    st.monsters = [];
    st.gifts = [];
    st.poops = [];
    st.explosions = [];
    st.floatingTexts = [];
    st.level = 1;
    st.levelKills = 0;
    st.bossSpawnedForLevel = false;
    st.levelBanner = null;
    st.fireTimer = 0;
    st.spawnTimer = 0.4;
    st.giftTimer = 5;
    st.poopTimer = 6;
    st.doubleShotTimer = 0;
    st.rapidFireTimer = 0;
    st.shieldTimer = 0;
    st.score = 0;
    st.lives = MAX_LIVES;
    st.gameOver = false;
    st.damageFlash = 0;
    st.ship.x = st.worldWidth / 2;
    st.ship.vx = 0;
    st.ship.tilt = 0;
    st.pointerTargetX = null;

    setScore(0);
    setLevel(1);
    setLevelKills(0);
    setLives(MAX_LIVES);
    setGameOver(false);
    // Visszaadjuk a fókuszt a játéktérnek
    stageRef.current?.focus();
  }, []);

  // Amikor megjelenik a Game Over képernyő, automatikusan fókuszáljuk az Újrajátszás gombot
  // (így TV távirányítóval / Enterrel / kontrollerrel is azonnal aktiválható)
  useEffect(() => {
    if (gameOver) {
      restartBtnRef.current?.focus();
    }
  }, [gameOver]);

  /** Teljes képernyő be- és kikapcsolása (natív Fullscreen API + mobil CSS tartalék) */
  const toggleFullscreen = useCallback(() => {
    const stageEl = stageRef.current as WebkitFullscreenElement | null;
    const doc = document as WebkitFullscreenDocument;
    if (!stageEl) return;

    if (isFullscreen || getActiveFullscreenElement() === stageEl) {
      wasNativeFullscreenRef.current = false;
      setIsCssFullscreen(false);
      setIsFullscreen(false);

      if (getActiveFullscreenElement()) {
        try {
          if (doc.exitFullscreen) {
            void Promise.resolve(doc.exitFullscreen()).catch(() => {});
          } else if (doc.webkitExitFullscreen) {
            void Promise.resolve(doc.webkitExitFullscreen()).catch(() => {});
          }
        } catch {
          // Ha a böngésző elutasítja, a CSS nézet már bezárta
        }
      }
      return;
    }

    setIsCssFullscreen(true);
    setIsFullscreen(true);

    try {
      if (stageEl.requestFullscreen) {
        void Promise.resolve(stageEl.requestFullscreen()).catch(() => {});
      } else if (stageEl.webkitRequestFullscreen) {
        void Promise.resolve(stageEl.webkitRequestFullscreen()).catch(() => {});
      }
    } catch {
      // Mobilon a CSS teljes képernyős mód akkor is működik
    }
  }, [isFullscreen]);

  // Natív Fullscreen API állapotváltozások szinkronizálása
  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = getActiveFullscreenElement() === stageRef.current;
      if (active) {
        wasNativeFullscreenRef.current = true;
        setIsFullscreen(true);
      } else if (wasNativeFullscreenRef.current) {
        wasNativeFullscreenRef.current = false;
        setIsCssFullscreen(false);
        setIsFullscreen(false);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Escape billentyűvel kilépés a CSS teljes képernyőből
  useEffect(() => {
    if (!isCssFullscreen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsCssFullscreen(false);
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isCssFullscreen]);

  /** Képernyő-koordináta átszámítása a vászon valódi X koordinátájára (1:1 CSS pixel) */
  const clientXToCanvasX = useCallback((clientX: number): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return null;
    return clamp(clientX - rect.left, SHIP_MARGIN_X, rect.width - SHIP_MARGIN_X);
  }, []);

  // Billentyűzet figyelése (Balra / Jobbra nyíl, valamint A / D, és Space/Enter újraindításhoz)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      unlockSpaceAudio();
      const st = stateRef.current;
      if (!st) return;

      if (
        st.gameOver &&
        (e.key === ' ' ||
          e.key === 'Enter' ||
          e.key === 'DPadCenter' ||
          e.code === 'Space' ||
          e.code === 'Enter' ||
          e.code === 'NumpadEnter' ||
          e.code === 'GameButtonA')
      ) {
        e.preventDefault();
        restartGame();
        return;
      }

      if (e.key === 'y' || e.key === 'Y') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        st.keys.left = true;
        st.pointerTargetX = null;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        st.keys.right = true;
        st.pointerTargetX = null;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const st = stateRef.current;
      if (!st) return;

      if (e.key === 'y' || e.key === 'Y') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        st.keys.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        st.keys.right = false;
      }
    };

    const handleBlur = () => {
      const st = stateRef.current;
      if (!st) return;
      st.keys.left = false;
      st.keys.right = false;
      st.pointerActive = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [restartGame, toggleFullscreen]);

  // Xbox / Bluetooth kontroller (Gamepad API) gyors (~80 Hz) figyelése külön időzítővel,
  // pontosan úgy, ahogy a Moonwalking játékban (Android TV kompatibilis, összes sloton végigmegy)
  useEffect(() => {
    if (typeof navigator.getGamepads !== 'function') return;

    const pollGamepad = () => {
      const gamepads = navigator.getGamepads();
      let dir = 0;
      let yPressed = false;
      let restartPressed = false;

      for (const gp of gamepads) {
        if (!gp) continue;

        // Bal analóg kar (axes[0]) vagy hat-kapcsoló (axes[6])
        const axis0 = gp.axes[0] ?? 0;
        const axis6 = gp.axes[6] ?? 0;
        const rawAxisX = Math.abs(axis0) >= Math.abs(axis6) ? axis0 : axis6;

        if (Math.abs(rawAxisX) > GAMEPAD_DEADZONE) {
          const norm =
            (Math.abs(rawAxisX) - GAMEPAD_DEADZONE) / (1 - GAMEPAD_DEADZONE);
          // Finomabb görbe kis elmozdításoknál, teljes kitérésnél teljes sebesség
          const curved = Math.pow(clamp(norm, 0, 1), 1.45);
          dir = curved * Math.sign(rawAxisX);
        } else if (gp.buttons[14]?.pressed || (gp.buttons[14]?.value ?? 0) > 0.35) {
          dir = -1;
        } else if (gp.buttons[15]?.pressed || (gp.buttons[15]?.value ?? 0) > 0.35) {
          dir = 1;
        }

        // Y (3): teljes képernyő váltás
        if (gp.buttons[3]?.pressed || (gp.buttons[3]?.value ?? 0) > 0.35) {
          yPressed = true;
        }

        // Bármelyik akció gomb (kivéve Y=3 és D-pad bal/jobb 14,15) újraindítja a játékot game over esetén
        if (
          gp.buttons.some(
            (btn, idx) =>
              idx !== 3 &&
              idx !== 14 &&
              idx !== 15 &&
              (btn?.pressed || (btn?.value ?? 0) > 0.35)
          )
        ) {
          restartPressed = true;
        }
      }

      gamepadDirRef.current = dir;

      if (yPressed && !wasGamepadYPressedRef.current) {
        toggleFullscreen();
      }
      wasGamepadYPressedRef.current = yPressed;

      if (
        restartPressed &&
        !wasGamepadRestartPressedRef.current &&
        stateRef.current?.gameOver
      ) {
        restartGame();
      }
      wasGamepadRestartPressedRef.current = restartPressed;
    };

    const timerId = window.setInterval(pollGamepad, 12);
    return () => window.clearInterval(timerId);
  }, [restartGame, toggleFullscreen]);

  // Fő animációs ciklus
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTimestamp = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
      lastTimestamp = now;

      const st = stateRef.current!;
      st.time += dt;
      if (st.damageFlash > 0) {
        st.damageFlash = Math.max(0, st.damageFlash - dt * 2.5);
      }

      // Vászon méretének követése: ténylegesen a felbontásnak megfelelő 1:1 CSS pixel méret
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nextW = rect.width;
        const nextH = rect.height;
        if (Math.abs(nextW - st.worldWidth) > 0.5 || Math.abs(nextH - st.worldHeight) > 0.5) {
          const widthRatio = nextW / st.worldWidth;
          st.ship.x = clamp(st.ship.x * widthRatio, SHIP_MARGIN_X, nextW - SHIP_MARGIN_X);
          if (st.pointerTargetX !== null) {
            st.pointerTargetX = clamp(
              st.pointerTargetX * widthRatio,
              SHIP_MARGIN_X,
              nextW - SHIP_MARGIN_X
            );
          }
          st.worldWidth = nextW;
          st.worldHeight = nextH;
        }
      }

      const worldW = st.worldWidth;
      const worldH = st.worldHeight;
      st.ship.y = worldH - SHIP_BOTTOM_OFFSET;

      // 1. Háttér frissítése (mindig élő marad)
      updateSpaceBackground(st.stars, st.shootingStars, dt, worldW, worldH);

      if (!st.gameOver) {
        // 2. Űrhajó mozgatása (billentyűzet, Xbox bal joystick vagy érintőképernyő)
        const ship = st.ship;
        const prevX = ship.x;

        const keyDir = (st.keys.right ? 1 : 0) - (st.keys.left ? 1 : 0);
        const moveDir = keyDir !== 0 ? keyDir : gamepadDirRef.current;
        const maxMoveSpeed = Math.min(680, Math.max(400, worldW * 0.44));
        if (moveDir !== 0) {
          st.pointerTargetX = null;
          const targetVx = moveDir * maxMoveSpeed;
          const smoothVx = ship.vx + (targetVx - ship.vx) * (1 - Math.exp(-14 * dt));
          ship.x += smoothVx * dt;
        } else if (st.pointerTargetX !== null) {
          // Simán követi az ujjunkat / mutatónkat az érintőképernyőn
          const diff = st.pointerTargetX - ship.x;
          const followFactor = 1 - Math.exp(-18 * dt);
          ship.x += diff * followFactor;
          if (Math.abs(diff) < 0.4) {
            ship.x = st.pointerTargetX;
          }
        }

        ship.x = clamp(ship.x, SHIP_MARGIN_X, worldW - SHIP_MARGIN_X);
        ship.vx = (ship.x - prevX) / dt;

        // Enyhe dőlés a mozgás irányába
        const targetTilt = clamp(ship.vx / 1600, -0.26, 0.26);
        ship.tilt += (targetTilt - ship.tilt) * (1 - Math.exp(-14 * dt));

        // Szupererő-időzítők csökkentése
        if (st.doubleShotTimer > 0) st.doubleShotTimer = Math.max(0, st.doubleShotTimer - dt);
        if (st.rapidFireTimer > 0) st.rapidFireTimer = Math.max(0, st.rapidFireTimer - dt);
        if (st.shieldTimer > 0) st.shieldTimer = Math.max(0, st.shieldTimer - dt);

        // 3. Automatikus lövés az űrhajóból (dupla sugár vagy gyors lövés szupererővel!)
        const activeFireInterval =
          st.rapidFireTimer > 0 ? FIRE_INTERVAL * 0.52 : FIRE_INTERVAL;
        const activeBulletSpeed =
          st.rapidFireTimer > 0 ? BULLET_SPEED * 1.25 : BULLET_SPEED;

        st.fireTimer -= dt;
        if (st.fireTimer <= 0) {
          st.fireTimer = activeFireInterval;
          const isDouble = st.doubleShotTimer > 0;
          if (!isMutedRef.current) {
            playPewSound(isDouble);
          }
          if (isDouble) {
            st.bullets.push(
              {
                x: ship.x - 12,
                y: ship.y - 24,
                vy: -activeBulletSpeed,
                radius: 5,
              },
              {
                x: ship.x + 12,
                y: ship.y - 24,
                vy: -activeBulletSpeed,
                radius: 5,
              }
            );
          } else {
            st.bullets.push({
              x: ship.x,
              y: ship.y - 32,
              vy: -activeBulletSpeed,
              radius: 5,
            });
          }
        }

        // Lövedékek mozgatása
        for (let i = st.bullets.length - 1; i >= 0; i--) {
          const b = st.bullets[i];
          b.y += b.vy * dt;
          if (b.y < -20) {
            st.bullets.splice(i, 1);
          }
        }

        // 4. Szörnyek (és szintenként 100 lelőtt szörny után a gonosz főnök) létrehozása és mozgatása
        const hasBoss = st.monsters.some((m) => m.isBoss);
        if (st.levelKills >= KILLS_PER_LEVEL && !st.bossSpawnedForLevel && !hasBoss) {
          st.bossSpawnedForLevel = true;
          st.monsters.push(createBossMonster(st.nextMonsterId++, worldW, st.level));
          st.floatingTexts.push({
            x: worldW / 2,
            y: 90,
            text: `⚠️ ${st.level}. SZINT FŐNÖK!`,
            color: '#f87171',
            life: 0,
            maxLife: 1.8,
          });
        }

        st.spawnTimer -= dt;
        if (st.spawnTimer <= 0) {
          const spawnScale = Math.max(0.28, 1 - (st.level - 1) * 0.16);
          st.spawnTimer =
            MONSTER_SPAWN_INTERVAL * spawnScale * (0.75 + Math.random() * 0.5);
          st.monsters.push(createMonster(st.nextMonsterId++, worldW, st.level));
        }

        let missedMonsters = 0;
        for (let i = st.monsters.length - 1; i >= 0; i--) {
          const m = st.monsters[i];
          if (m.hitFlash > 0) {
            m.hitFlash = Math.max(0, m.hitFlash - dt * 8);
          }
          m.y += m.speedY * dt;
          m.x = clamp(
            m.baseX + Math.sin(st.time * m.swaySpeed + m.phase) * m.swayAmp,
            m.radius + 12,
            worldW - m.radius - 12
          );

          // A nagyobb, mérges szörnyek és a főnök lőnek a hajónk felé (szinttől függő tempóval)
          if (m.isAngry && m.y > 0 && m.y < worldH * 0.78) {
            m.shootTimer -= dt;
            if (m.shootTimer <= 0) {
              const bossInterval = Math.max(0.22, 0.62 - (st.level - 1) * 0.08);
              const angryInterval = Math.max(0.65, 1.75 - (st.level - 1) * 0.22);
              m.shootTimer = m.isBoss
                ? bossInterval
                : angryInterval + Math.random() * 0.6;
              const speedBonus = Math.min(200, (st.level - 1) * 32);
              const bulletSpeed =
                (m.isBoss ? BOSS_BULLET_SPEED : ENEMY_BULLET_SPEED) + speedBonus;
              const dx = ship.x - m.x;
              const dy = Math.max(80, ship.y - m.y);
              const dist = Math.hypot(dx, dy);
              st.enemyBullets.push({
                x: m.x,
                y: m.y + m.radius * 0.7,
                vx: (dx / dist) * bulletSpeed,
                vy: (dy / dist) * bulletSpeed,
                radius: m.isBoss ? 8 : 6,
              });
            }
          }

          // Ha a szörny lemegy a képernyő alá (átmegy a rakéta alatt), életet veszítünk
          if (m.y - m.radius > worldH) {
            st.monsters.splice(i, 1);
            missedMonsters += 1;
          }
        }

        // Ellenséges lövedékek mozgatása és ütközés a hajóval
        for (let i = st.enemyBullets.length - 1; i >= 0; i--) {
          const eb = st.enemyBullets[i];
          eb.x += (eb.vx ?? 0) * dt;
          eb.y += eb.vy * dt;

          if (eb.y > worldH + 20 || eb.x < -20 || eb.x > worldW + 20) {
            st.enemyBullets.splice(i, 1);
            continue;
          }

          const distToShip = Math.hypot(eb.x - ship.x, eb.y - ship.y);
          if (distToShip < eb.radius + 22) {
            st.enemyBullets.splice(i, 1);
            if (st.shieldTimer > 0) {
              // A pajzs felfogja a lövést!
              st.explosions.push(...createExplosion(eb.x, eb.y, 'green'));
              st.floatingTexts.push({
                x: ship.x,
                y: ship.y - 36,
                text: '🛡️ VÉDVE!',
                color: '#7dd3fc',
                life: 0,
                maxLife: 0.7,
              });
            } else {
              st.score = Math.max(0, st.score - ENEMY_HIT_PENALTY);
              setScore(st.score);
              st.damageFlash = 0.75;
              st.explosions.push(...createShipHitSparks(ship.x, ship.y - 6));
              st.floatingTexts.push({
                x: ship.x,
                y: ship.y - 36,
                text: `-${ENEMY_HIT_PENALTY}`,
                color: '#f87171',
                life: 0,
                maxLife: 0.9,
              });
            }
          }
        }

        // 4b. Égből lehulló ajándékok és szupererők begyűjtése
        st.giftTimer -= dt;
        if (st.giftTimer <= 0) {
          st.giftTimer =
            GIFT_SPAWN_MIN + Math.random() * (GIFT_SPAWN_MAX - GIFT_SPAWN_MIN);
          st.gifts.push(createGift(st.nextGiftId++, worldW));
        }

        for (let i = st.gifts.length - 1; i >= 0; i--) {
          const g = st.gifts[i];
          g.y += g.speedY * dt;
          g.x = clamp(
            g.baseX + Math.sin(st.time * 2 + g.phase) * 20,
            g.radius + 16,
            worldW - g.radius - 16
          );

          if (g.y - g.radius > worldH) {
            st.gifts.splice(i, 1);
            continue;
          }

          const distToGift = Math.hypot(g.x - ship.x, g.y - ship.y);
          if (distToGift < g.radius + 26) {
            st.gifts.splice(i, 1);
            st.explosions.push(...createExplosion(g.x, g.y, 'orange'));

            let label = '';
            let color = '#fde047';
            if (g.powerUp === 'doubleShot') {
              st.doubleShotTimer = 10;
              label = '⚡ DUPLA SUGÁR!';
              color = '#38bdf8';
            } else if (g.powerUp === 'rapidFire') {
              st.rapidFireTimer = 8;
              label = '🔥 GYORS LÖVÉS!';
              color = '#fb923c';
            } else if (g.powerUp === 'shield') {
              st.shieldTimer = 10;
              label = '🛡️ PAJZS AKTÍV!';
              color = '#7dd3fc';
            } else {
              if (st.lives < MAX_LIVES) {
                st.lives += 1;
                setLives(st.lives);
                label = '❤️ +1 ÉLET!';
                color = '#f472b6';
              } else {
                st.score += 5;
                setScore(st.score);
                label = '⭐ +5 BÓNUSZPONT!';
                color = '#fde047';
              }
            }

            st.floatingTexts.push({
              x: ship.x,
              y: ship.y - 42,
              text: label,
              color,
              life: 0,
              maxLife: 1.3,
            });
          }
        }

        // 4c. Égből lehulló nagyon nagy, mosolygó kakidarabok (2 életük van; ha elmegy melletted, -2 élet!)
        st.poopTimer -= dt;
        if (st.poopTimer <= 0) {
          const poopScale = Math.max(0.45, 1 - (st.level - 1) * 0.12);
          st.poopTimer =
            (POOP_SPAWN_MIN + Math.random() * (POOP_SPAWN_MAX - POOP_SPAWN_MIN)) *
            poopScale;
          st.poops.push(createPoop(st.nextPoopId++, worldW));
        }

        for (let i = st.poops.length - 1; i >= 0; i--) {
          const p = st.poops[i];
          if (p.hitFlash > 0) {
            p.hitFlash = Math.max(0, p.hitFlash - dt * 8);
          }
          p.y += p.speedY * dt;
          p.x = clamp(
            p.baseX + Math.sin(st.time * 1.6 + p.phase) * 16,
            p.radius + 16,
            worldW - p.radius - 16
          );

          // Ha a kaki elmegy melletted (lemegy a képernyő alá), 2 életet veszítesz
          if (p.y - p.radius > worldH) {
            st.poops.splice(i, 1);
            st.floatingTexts.push({
              x: p.x,
              y: worldH - 36,
              text: `💩 -${POOP_DAMAGE_LIVES} ÉLET!`,
              color: '#fbbf24',
              life: 0,
              maxLife: 1.3,
            });
            st.lives = Math.max(0, st.lives - POOP_DAMAGE_LIVES);
            st.damageFlash = 1;
            setLives(st.lives);

            if (st.lives === 0) {
              st.gameOver = true;
              setGameOver(true);
            }
          }
        }

        if (missedMonsters > 0) {
          st.lives = Math.max(0, st.lives - missedMonsters);
          st.damageFlash = 1;
          setLives(st.lives);

          if (st.lives === 0) {
            st.gameOver = true;
            setGameOver(true);
          }
        }

        // 5. Találatok (ütközés lövedék és szörny között)
        let hitsThisFrame = 0;
        let regularKillsThisFrame = 0;
        let bossDefeatedThisFrame = false;
        for (let bi = st.bullets.length - 1; bi >= 0; bi--) {
          const b = st.bullets[bi];
          let hit = false;

          for (let mi = st.monsters.length - 1; mi >= 0; mi--) {
            const m = st.monsters[mi];
            const dist = Math.hypot(b.x - m.x, b.y - m.y);
            if (dist < b.radius + m.radius * 0.95) {
              m.hp -= 1;
              m.hitFlash = 1;
              hit = true;
              if (m.hp <= 0) {
                st.explosions.push(...createExplosion(m.x, m.y, m.variant, m.isBoss));
                if (m.isBoss) {
                  hitsThisFrame += 10;
                  bossDefeatedThisFrame = true;
                } else {
                  hitsThisFrame += 1;
                  regularKillsThisFrame += 1;
                }
                st.monsters.splice(mi, 1);
              }
              break;
            }
          }

          if (hit) {
            st.bullets.splice(bi, 1);
            continue;
          }

          // Lövedék eltalálja a kakidarabot (2 élete van)
          for (let pi = st.poops.length - 1; pi >= 0; pi--) {
            const p = st.poops[pi];
            const dist = Math.hypot(b.x - p.x, b.y - p.y);
            if (dist < b.radius + p.radius * 0.92) {
              p.hp -= 1;
              p.hitFlash = 1;
              hit = true;
              if (p.hp <= 0) {
                st.explosions.push(...createExplosion(p.x, p.y, 'orange'));
                st.poops.splice(pi, 1);
                hitsThisFrame += 1;
              }
              break;
            }
          }

          if (hit) {
            st.bullets.splice(bi, 1);
          }
        }

        if (hitsThisFrame > 0) {
          st.score += hitsThisFrame;
          setScore(st.score);
        }

        if (regularKillsThisFrame > 0 && !bossDefeatedThisFrame) {
          st.levelKills = Math.min(KILLS_PER_LEVEL, st.levelKills + regularKillsThisFrame);
          setLevelKills(st.levelKills);
        }

        if (bossDefeatedThisFrame) {
          const completedLevel = st.level;
          const nextLevel = completedLevel + 1;
          st.level = nextLevel;
          st.levelKills = 0;
          st.bossSpawnedForLevel = false;
          st.levelBanner = {
            title: `${completedLevel}. szint teljesítve!`,
            subtitle: `${nextLevel}. szint`,
            timer: 2.8,
            maxTimer: 2.8,
          };
          setLevel(nextLevel);
          setLevelKills(0);
        }
      }

      // 6. Robbanás-részecskék és lebegő feliratok frissítése
      for (let i = st.explosions.length - 1; i >= 0; i--) {
        const p = st.explosions[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life += dt;
        if (p.life >= p.maxLife) {
          st.explosions.splice(i, 1);
        }
      }

      for (let i = st.floatingTexts.length - 1; i >= 0; i--) {
        const t = st.floatingTexts[i];
        t.y -= 36 * dt;
        t.life += dt;
        if (t.life >= t.maxLife) {
          st.floatingTexts.splice(i, 1);
        }
      }

      if (st.levelBanner) {
        st.levelBanner.timer -= dt;
        if (st.levelBanner.timer <= 0) {
          st.levelBanner = null;
        }
      }

      // 7. Rajzolás (HiDPI támogatással, 1:1 arányban a valódi felbontásra)
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(worldW * dpr);
      const targetH = Math.round(worldH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      drawSpaceBackground(ctx, st.stars, st.shootingStars, st.time, worldW, worldH);
      drawGifts(ctx, st.gifts, st.time);
      drawPoops(ctx, st.poops, st.time);
      drawBullets(ctx, st.bullets);
      drawEnemyBullets(ctx, st.enemyBullets);
      drawMonsters(ctx, st.monsters, st.time);
      drawExplosions(ctx, st.explosions);
      drawSpaceship(ctx, st.ship, st.time, st.shieldTimer > 0);
      drawFloatingTexts(ctx, st.floatingTexts);

      // Szint teljesítve / új szint felirat középen
      if (st.levelBanner) {
        const b = st.levelBanner;
        const fadeIn = Math.min(1, (b.maxTimer - b.timer) / 0.25);
        const fadeOut = Math.min(1, b.timer / 0.45);
        const alpha = Math.min(fadeIn, fadeOut);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';

        const boxW = Math.min(worldW - 40, 380);
        const boxH = 92;
        const boxX = worldW / 2 - boxW / 2;
        const boxY = worldH * 0.34 - boxH / 2;

        ctx.fillStyle = 'rgba(9, 12, 28, 0.88)';
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.7)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 18);
        ctx.fill();
        ctx.stroke();

        ctx.font = '800 24px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = '#fde047';
        ctx.fillText(`🎉 ${b.title}`, worldW / 2, boxY + 40);

        ctx.font = '800 20px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = '#38bdf8';
        ctx.fillText(`🚀 ${b.subtitle}`, worldW / 2, boxY + 72);
        ctx.restore();
      }

      // Aktív szupererők jelzése a bal alsó sarokban
      const activePowers: string[] = [];
      if (st.doubleShotTimer > 0) activePowers.push(`⚡ Dupla sugár (${Math.ceil(st.doubleShotTimer)}s)`);
      if (st.rapidFireTimer > 0) activePowers.push(`🔥 Gyors lövés (${Math.ceil(st.rapidFireTimer)}s)`);
      if (st.shieldTimer > 0) activePowers.push(`🛡️ Pajzs (${Math.ceil(st.shieldTimer)}s)`);

      if (activePowers.length > 0) {
        ctx.save();
        ctx.font = '700 13px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'left';
        let py = worldH - 18;
        for (const text of activePowers) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
          const w = ctx.measureText(text).width + 18;
          ctx.beginPath();
          ctx.roundRect(14, py - 17, w, 24, 999);
          ctx.fill();
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(text, 23, py);
          py -= 30;
        }
        ctx.restore();
      }

      // Piros villanás életvesztéskor
      if (st.damageFlash > 0) {
        ctx.fillStyle = `rgba(239, 68, 68, ${st.damageFlash * 0.28})`;
        ctx.fillRect(0, 0, worldW, worldH);
      }

      ctx.restore();

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Érintőképernyő és egér-húzás kezelése Pointer Events segítségével
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    unlockSpaceAudio();
    const st = stateRef.current;
    if (!st || st.gameOver) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    st.pointerActive = true;
    const x = clientXToCanvasX(e.clientX);
    if (x !== null) {
      st.pointerTargetX = x;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = stateRef.current;
    if (!st || st.gameOver) return;
    // Érintőképernyőn (touch) vagy lenyomott egérgombbal követi a kezünket
    if (st.pointerActive || e.pointerType === 'touch') {
      const x = clientXToCanvasX(e.clientX);
      if (x !== null) {
        st.pointerTargetX = x;
      }
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = stateRef.current;
    if (!st) return;
    st.pointerActive = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <section className="urtamadas" aria-label="Űrtámadás játék">
      <div className="urtamadas__card">
        <div
          ref={stageRef}
          className={`urtamadas__stage-wrap ${
            isFullscreen ? 'urtamadas__stage-wrap--fullscreen' : ''
          }`}
          tabIndex={0}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
        >
          {isFullscreen && (
            <button
              type="button"
              className="urtamadas__fs-exit"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={toggleFullscreen}
            >
              ✕ Kilépés
            </button>
          )}

          <div className="urtamadas__hud" aria-live="polite">
            <div className="urtamadas__hud-item" aria-label={`Hátralévő életek: ${lives}`}>
              <span>Életek:</span>
              <span className="urtamadas__hearts" aria-hidden="true">
                {Array.from({ length: MAX_LIVES }, (_, idx) => (
                  <span
                    key={idx}
                    className={idx < lives ? '' : 'urtamadas__heart--lost'}
                  >
                    ❤️
                  </span>
                ))}
              </span>
            </div>

            <div className="urtamadas__hud-item">
              <span aria-hidden="true">🏆</span>
              <span>{level}. szint</span>
              <span className="urtamadas__hud-value">
                ({levelKills}/{KILLS_PER_LEVEL})
              </span>
            </div>

            <div className="urtamadas__hud-item">
              <span aria-hidden="true">👾</span>
              <span>Szétlőve:</span>
              <span className="urtamadas__hud-value">{score}</span>
            </div>
          </div>

          {gameOver && (
            <div
              className="urtamadas__overlay"
              role="dialog"
              aria-modal="true"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={restartGame}
            >
              <h2 className="urtamadas__overlay-title">Elfogyott az összes életed!</h2>
              <p className="urtamadas__overlay-score">
                Szétlőtt szörnyek: <strong>{score}</strong>
              </p>
              <button
                ref={restartBtnRef}
                type="button"
                className="urtamadas__overlay-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  restartGame();
                }}
              >
                Újrajátszás (A / Start)
              </button>
            </div>
          )}

          <canvas
            ref={canvasRef}
            className="urtamadas__canvas"
            width={SPACE_WIDTH}
            height={SPACE_HEIGHT}
          />
        </div>

        <div className="urtamadas__controls-hint">
          <span className="urtamadas__hint-keys">
            Irányítás:
            <kbd className="urtamadas__key" aria-label="Balra nyíl">
              ←
            </kbd>
            <kbd className="urtamadas__key" aria-label="Jobbra nyíl">
              →
            </kbd>
            vagy húzd az ujjad, illetve használd az Xbox bal kart!
          </span>

          <button
            type="button"
            className="urtamadas__fs-btn"
            onClick={() => {
              unlockSpaceAudio();
              const next = !isMuted;
              isMutedRef.current = next;
              setIsMuted(next);
            }}
          >
            {isMuted ? '🔇 Hang ki' : '🔊 Hang be'}
          </button>

          <button
            type="button"
            className="urtamadas__fs-btn"
            onClick={() => {
              unlockSpaceAudio();
              toggleFullscreen();
            }}
          >
            {isFullscreen ? '✕ Kilépés' : '⛶ Teljes képernyő'}
          </button>
        </div>
      </div>
    </section>
  );
}

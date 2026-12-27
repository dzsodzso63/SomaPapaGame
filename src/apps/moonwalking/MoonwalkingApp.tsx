import { useCallback, useEffect, useRef, useState } from 'react';
import { MoonwalkMusicPlayer } from './bgMusic';
import { drawJackson, drawSparkles } from './drawJackson';
import { createCrowd, drawStageBackground, STAGE_BACK_Y } from './drawStage';
import {
  clamp,
  computeJacksonPose,
  CYCLES_PER_SECOND,
  GRAVITY,
  GROUND_PER_CYCLE,
  GROUND_Y,
  JACKSON_X,
  JUMP_VELOCITY,
  smoothstep,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './moonwalkMath';
import {
  boxesOverlap,
  createDiscoBallObstacle,
  createLightningPickup,
  createMicStandObstacle,
  createSpeakerObstacle,
  drawLightnings,
  drawObstacles,
  getJacksonHitbox,
  getLightningHitbox,
  getSpeakerHitbox,
  getSpeakerTopSupport,
  randomObstacleGap,
} from './obstacles';
import type { GameStatus, SpeakerObstacle, StageState } from './types';
import './MoonwalkingApp.css';

/** Kezdő és maximális tempó, valamint fokozatos gyorsulás másodpercenként */
const BASE_SPEED_MULTIPLIER = 1;
const MAX_SPEED_MULTIPLIER = 6.0;
const SPEED_ACCEL_PER_SECOND = 0.014;

/** Hány pixelnyi színpad-görgetés számít 1 méternek a távolságmérőn */
const PIXELS_PER_METER = 38;
const TURBO_DISTANCE_PIXELS = 50 * PIXELS_PER_METER;
const BEST_DISTANCE_STORAGE_KEY = 'soma-papa-moonwalking-best';

/** Elmentett rekord kiolvasása a böngészőből */
function loadBestDistance(): number {
  try {
    const saved = window.localStorage.getItem(BEST_DISTANCE_STORAGE_KEY);
    const parsed = saved ? Number.parseInt(saved, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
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

/** Új rekord elmentése a böngészőbe */
function saveBestDistance(meters: number): void {
  try {
    window.localStorage.setItem(BEST_DISTANCE_STORAGE_KEY, String(meters));
  } catch {
    // Ha a böngésző tiltja a localStorage-t, csendben továbblépünk
  }
}

/** Kezdeti animációs állapot létrehozása (mindig normál 1.0x tempóról indul!) */
function createInitialState(): StageState {
  return {
    status: 'idle',
    speedMultiplier: BASE_SPEED_MULTIPLIER,
    blend: 0,
    cyclePhase: 0,
    time: 0,
    stageScroll: 0,
    crowdScroll: 0,
    trussScroll: 0,
    jumpY: 0,
    jumpVy: 0,
    isGrounded: true,
    hasDoubleJumped: false,
    isLeaning: false,
    leanAmount: 0,
    airBlend: 0,
    landingSquash: 0,
    jumpBufferTimer: 0,
    obstacles: [],
    nextObstacleDist: randomObstacleGap(true),
    nextObstacleId: 1,
    gameOverLockTimer: 0,
    fallTime: 0,
    fallImpactSpawned: false,
    detachedHat: null,
    lightnings: [],
    nextLightningDist: 340,
    nextLightningId: 1,
    turboRemainingPixels: 0,
    sparkles: [],
    flashes: [],
    nextFlashIn: 1.2,
  };
}

/** Gyors, GPU-barát vízszintes mozgási elmosódás (motion blur) és sebességcsíkok turbó alatt a háttérre */
function drawTurboBackgroundBlur(
  ctx: CanvasRenderingContext2D,
  time: number,
  intensity: number,
): void {
  if (intensity <= 0.02) return;
  ctx.save();

  // Enyhe sötétített elmosó fátyol a háttér (közönség/reflektorok) fölött
  ctx.fillStyle = `rgba(9, 13, 32, ${0.42 * intensity})`;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Vízszintes elmosódott fénycsíkok (száguldó háttér illúzió)
  const streakCount = 24;
  for (let i = 0; i < streakCount; i++) {
    const seed = i * 137.5;
    const speed = 1400 + (i % 5) * 320;
    const len = 90 + (i % 4) * 55;
    const x =
      WORLD_WIDTH - (((time * speed + seed * 11) % (WORLD_WIDTH + len * 2)) - len);
    const y = 18 + ((seed * 7) % (GROUND_Y - 14));
    const h = 2 + (i % 3) * 2.5;

    ctx.fillStyle =
      i % 3 === 0
        ? `rgba(125, 211, 252, ${0.26 * intensity})`
        : i % 3 === 1
          ? `rgba(248, 250, 252, ${0.2 * intensity})`
          : `rgba(192, 132, 252, ${0.22 * intensity})`;
    ctx.fillRect(x, y, len, h);
  }

  ctx.restore();
}

/** Kis csillogó szikra-felhő elrugaszkodáskor, földet éréskor vagy eleséskor */
function spawnJumpSparkles(
  state: StageState,
  count: number,
  surfaceY = GROUND_Y,
  centerX = JACKSON_X,
): void {
  const colors = ['#fef08a', '#ffffff', '#7dd3fc', '#f5d0fe'];
  for (let i = 0; i < count; i++) {
    const spread = (i / Math.max(1, count - 1) - 0.5) * 2;
    state.sparkles.push({
      x: centerX + spread * 22 + (Math.random() - 0.5) * 8,
      y: surfaceY - 2 - Math.random() * 4,
      vx: spread * (45 + Math.random() * 50) - 45 * state.speedMultiplier,
      vy: -(25 + Math.random() * 45),
      life: 0,
      maxLife: 0.35 + Math.random() * 0.22,
      size: 3 + Math.random() * 3.4,
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }
}

/**
 * Moonwalking alkalmazás – első változat!
 *
 * Michael Jackson a színpad bal oldalán áll, majd elindulásra (Space vagy
 * érintés/kattintás) elkezd hátrafelé (jobbra) moonwalkolni, miközben alatta
 * gördül a színpad, a háttérben pedig ujjong a közönség.
 */
export function MoonwalkingApp() {
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const crowdRef = useRef(createCrowd());
  const stateRef = useRef<StageState>(createInitialState());

  // React state csak a gombok, a távolságmérő és a feliratok frissítéséhez (az animáció 60 FPS-sel fut!)
  const [status, setStatus] = useState<GameStatus>('idle');
  const [distance, setDistance] = useState(0);
  const [fps, setFps] = useState(60);
  const [lightningCount, setLightningCount] = useState(0);
  const [isTurboActive, setIsTurboActive] = useState(false);
  const [turboSegments, setTurboSegments] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const musicRef = useRef<MoonwalkMusicPlayer | null>(null);
  const lightningCountRef = useRef(0);
  const turboSegmentsRef = useRef(0);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const [hitObstacleKind, setHitObstacleKind] = useState<
    SpeakerObstacle['kind'] | null
  >(null);
  const [bestDistance, setBestDistance] = useState(loadBestDistance);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isCssFullscreen, setIsCssFullscreen] = useState(false);
  const wasNativeFullscreenRef = useRef(false);
  const lastReportedDistanceRef = useRef(0);
  const bestDistanceRef = useRef(bestDistance);
  const prevGamepadActionRef = useRef(false);
  const prevGamepadYRef = useRef(false);
  const keyLeaningRef = useRef(false);
  const gamepadLeaningRef = useRef(false);
  const pointerLeaningRef = useRef(false);
  const wasLeaningRef = useRef(false);
  const lastInputAtRef = useRef(0);

  // Háttérzene szinkronizálása a játék állapotával (induláskor szól, szünet/Game Over esetén megáll)
  useEffect(() => {
    if (!musicRef.current) {
      musicRef.current = new MoonwalkMusicPlayer();
    }
    const music = musicRef.current;
    music.setMuted(isMuted);

    if (status === 'moonwalking') {
      void music.start();
    } else {
      music.stop();
    }
  }, [status, isMuted]);

  useEffect(() => {
    return () => {
      musicRef.current?.stop();
    };
  }, []);

  /** Elindítja vagy folytatja a moonwalkot (Game Over után tiszta újrakezdéssel!) */
  const startMoonwalk = useCallback(() => {
    if (stateRef.current.status === 'gameover') {
      stateRef.current = createInitialState();
      lastReportedDistanceRef.current = 0;
      setDistance(0);
      setHitObstacleKind(null);
      lightningCountRef.current = 0;
      setLightningCount(0);
      setIsTurboActive(false);
    }
    stateRef.current.status = 'moonwalking';
    setStatus('moonwalking');
  }, []);

  /** Szünetelteti vagy folytatja (Game Over esetén újrakezdi) a játékot */
  const togglePlayPause = useCallback(() => {
    const current = stateRef.current.status;
    if (current === 'gameover') {
      startMoonwalk();
      return;
    }
    const next: GameStatus = current === 'moonwalking' ? 'paused' : 'moonwalking';
    stateRef.current.status = next;
    setStatus(next);
  }, [startMoonwalk]);

  /** Visszaállítja Jacksont a kiinduló álló pózba */
  const resetStage = useCallback(() => {
    stateRef.current = createInitialState();
    lastReportedDistanceRef.current = 0;
    setDistance(0);
    setHitObstacleKind(null);
    lightningCountRef.current = 0;
    setLightningCount(0);
    setIsTurboActive(false);
    setStatus('idle');
  }, []);

  /** Teljes képernyő be- és kikapcsolása (azonnali nézet + natív Fullscreen API szinkronizálva) */
  const toggleFullscreen = useCallback(() => {
    const stageEl = stageWrapRef.current as WebkitFullscreenElement | null;
    const doc = document as WebkitFullscreenDocument;
    if (!stageEl) return;

    // Ha már teljes képernyőn van, kilépünk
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
          // Ha már kilépett, nincs teendő
        }
      }
      return;
    }

    // Belépés: azonnal teljes képernyőre tesszük CSS-sel (így iPhone Safarin és beágyazott nézetben is azonnal működik),
    // és ha a böngésző támogatja, a natív monitor-szintű Fullscreen API-t is kérjük (blokkolás nélkül!).
    setIsCssFullscreen(true);
    setIsFullscreen(true);

    try {
      if (stageEl.requestFullscreen) {
        void Promise.resolve(stageEl.requestFullscreen()).catch(() => {});
      } else if (stageEl.webkitRequestFullscreen) {
        void Promise.resolve(stageEl.webkitRequestFullscreen()).catch(() => {});
      }
    } catch {
      // A CSS teljes képernyős mód már aktív
    }
  }, [isFullscreen]);

  // Natív teljes képernyő állapot figyelése (pl. ha a felhasználó Esc gombbal lép ki a monitor teljes képernyőjéből)
  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = getActiveFullscreenElement() === stageWrapRef.current;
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
      document.removeEventListener(
        'webkitfullscreenchange',
        handleFullscreenChange,
      );
    };
  }, []);

  // CSS-tartalék teljes képernyő esetén Esc-re kilépés és háttér görgetés tiltása
  useEffect(() => {
    if (!isCssFullscreen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsCssFullscreen(false);
        setIsFullscreen(false);
      }
    };

    window.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isCssFullscreen]);

  /** Elindítja az ugrást (talajról sima ugrás, levegőben pedig még egy dupla ugrás!) */
  const triggerJump = useCallback(() => {
    const state = stateRef.current;
    if (state.isGrounded && state.jumpVy <= 0) {
      const takeoffSurfaceY = GROUND_Y - state.jumpY;
      state.jumpY += 0.5;
      state.jumpVy = JUMP_VELOCITY;
      state.isGrounded = false;
      state.hasDoubleJumped = false;
      state.landingSquash = 0;
      state.jumpBufferTimer = 0;
      spawnJumpSparkles(state, 7, takeoffSurfaceY);
    } else if (!state.isGrounded && !state.hasDoubleJumped) {
      // Dupla ugrás a levegőben + Jacko "Hee-Hee!" hanghatás!
      state.jumpVy = JUMP_VELOCITY * 0.96;
      state.hasDoubleJumped = true;
      state.jumpBufferTimer = 0;
      spawnJumpSparkles(state, 9, GROUND_Y - state.jumpY);
      musicRef.current?.playHeeHee();
    } else {
      // Ha már elhasználta a dupla ugrást és éppen földet érés előtt nyom Space-t, azonnal ugrik amint leér
      state.jumpBufferTimer = 0.18;
    }
  }, []);

  /** Elindítja a 20 méteres Turbót, ha összegyűlt 5 villám */
  const activateTurbo = useCallback(() => {
    const state = stateRef.current;
    if (
      state.status !== 'moonwalking' ||
      lightningCountRef.current < 5 ||
      state.turboRemainingPixels > 0
    ) {
      return;
    }
    state.turboRemainingPixels = TURBO_DISTANCE_PIXELS;
    lightningCountRef.current = 0;
    setLightningCount(0);
    turboSegmentsRef.current = 5;
    setTurboSegments(5);
    setIsTurboActive(true);
    spawnJumpSparkles(state, 16, GROUND_Y - state.jumpY - 35, JACKSON_X);
  }, []);
  /** Kattintás vagy érintés a színpadon: ha áll/ütközött, indul; ha moonwalkol, ugrik egyet! */
  const handleStageAction = useCallback(() => {
    const now = performance.now();
    // Ha az Android TV egyszerre küld Enter billentyűt ÉS Gamepad A jelet ugyanarra a nyomásra,
    // a 90 ms-os szűrő megakadályozza, hogy véletlenül rögtön elégesse a dupla ugrást!
    if (now - lastInputAtRef.current < 90) {
      return;
    }
    lastInputAtRef.current = now;

    const state = stateRef.current;
    if (state.status === 'gameover') {
      if (state.gameOverLockTimer <= 0) {
        startMoonwalk();
      }
      return;
    }
    if (state.status !== 'moonwalking') {
      startMoonwalk();
    } else {
      triggerJump();
    }
  }, [startMoonwalk, triggerJump]);

  // Billentyűzet kezelése (Space / Fel nyíl: ugrás; Lefelé nyíl: előrehajolás)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'ArrowRight' || event.code === 'ShiftRight') {
        event.preventDefault();
        activateTurbo();
        return;
      }

      if (event.code === 'ArrowDown') {
        event.preventDefault();
        keyLeaningRef.current = true;
        stateRef.current.isLeaning = true;
        return;
      }

      if (
        event.code !== 'Space' &&
        event.code !== 'ArrowUp' &&
        event.code !== 'Enter' &&
        event.code !== 'NumpadEnter'
      ) {
        return;
      }

      // Ne görgessen le az oldal a Space / Fel nyíl gombra
      event.preventDefault();

      // Tartósan lenyomva tartva ne ugorjon újra és újra
      if (event.repeat) return;

      handleStageAction();
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'ArrowRight' || event.code === 'ShiftRight') {
        event.preventDefault();
        activateTurbo();
        return;
      }

      if (event.code === 'ArrowDown') {
        keyLeaningRef.current = false;
        stateRef.current.isLeaning =
          gamepadLeaningRef.current || pointerLeaningRef.current;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [activateTurbo, handleStageAction]);

  // Xbox / Bluetooth kontroller (Gamepad API) gyors (~80 Hz) figyelése külön időzítővel,
  // hogy 20 FPS-es TV-n se maradjon ki két képkocka közötti gyors gombnyomás!
  useEffect(() => {
    if (typeof navigator.getGamepads !== 'function') return;

    const pollGamepad = () => {
      const gamepads = navigator.getGamepads();
      let anyActionPressed = false;
      let yPressed = false;
      let xLeanPressed = false;

      for (const gp of gamepads) {
        if (!gp) continue;
        // Y (3): teljes képernyő váltás
        if (gp.buttons[3]?.pressed || (gp.buttons[3]?.value ?? 0) > 0.35) {
          yPressed = true;
        }
        // X (2) vagy D-pad Le (13) vagy Bal kar lefelé: Smooth Criminal előrehajolás
        if (
          gp.buttons[2]?.pressed ||
          (gp.buttons[2]?.value ?? 0) > 0.35 ||
          gp.buttons[13]?.pressed ||
          (gp.axes[1] !== undefined && gp.axes[1] > 0.65)
        ) {
          xLeanPressed = true;
        }
        // RB (5): Turbó aktiválása
        if (gp.buttons[5]?.pressed || (gp.buttons[5]?.value ?? 0) > 0.35) {
          activateTurbo();
        }
        // A (0), B (1), LB (4), Start (9), D-pad Fel (12)
        const btnIndices = [0, 1, 4, 9, 12];
        if (
          btnIndices.some(
            (idx) =>
              gp.buttons[idx]?.pressed || (gp.buttons[idx]?.value ?? 0) > 0.35,
          )
        ) {
          anyActionPressed = true;
        }
        // Bal analóg kar felfelé tolva
        if (gp.axes[1] !== undefined && gp.axes[1] < -0.65) {
          anyActionPressed = true;
        }
      }

      gamepadLeaningRef.current = xLeanPressed;
      stateRef.current.isLeaning =
        keyLeaningRef.current || xLeanPressed || pointerLeaningRef.current;

      if (yPressed && !prevGamepadYRef.current) {
        toggleFullscreen();
      }
      prevGamepadYRef.current = yPressed;

      if (anyActionPressed && !prevGamepadActionRef.current) {
        handleStageAction();
      }
      prevGamepadActionRef.current = anyActionPressed;
    };

    const timerId = window.setInterval(pollGamepad, 12);
    return () => window.clearInterval(timerId);
  }, [activateTurbo, handleStageAction, toggleFullscreen]);

  // Fő 60 FPS-es Canvas animációs ciklus (requestAnimationFrame)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId = 0;
    let lastTimestamp = performance.now();
    let fpsFrames = 0;
    let fpsElapsed = 0;
    let sparkleCooldown = 0;

    // Éles (Retina / HiDPI) felbontás beállítása, hogy telefonon és Mac-en is tűéles legyen
    const isTvOrAndroid = /Android|TV|CrKey|Chromecast|AFT/i.test(
      navigator.userAgent,
    );
    const syncCanvasResolution = () => {
      const dpr = isTvOrAndroid ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      const targetWidth = Math.round(WORLD_WIDTH * dpr);
      const targetHeight = Math.round(WORLD_HEIGHT * dpr);

      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncCanvasResolution();
    window.addEventListener('resize', syncCanvasResolution);

    const step = (now: number) => {
      // Max 50ms lépésköz, hogy fülváltás után se ugorjon nagyot az animáció
      const dt = Math.min((now - lastTimestamp) / 1000, 0.05);
      lastTimestamp = now;

      fpsFrames += 1;
      fpsElapsed += dt;
      if (fpsElapsed >= 0.5) {
        setFps(Math.round(fpsFrames / fpsElapsed));
        fpsFrames = 0;
        fpsElapsed = 0;
      }

      const state = stateRef.current;
      const isMoving = state.status === 'moonwalking';
      const isPaused = state.status === 'paused';

      // Elesés animáció és lerepülő kalap fizikája Game Over állapotban!
      if (state.status === 'gameover') {
        state.fallTime += dt;
        if (state.gameOverLockTimer > 0) {
          state.gameOverLockTimer = Math.max(0, state.gameOverLockTimer - dt);
        }

        // Amikor a háta földet ér (~0.40 mp), kis szikra-porfelhő pattan fel a padlóról
        if (!state.fallImpactSpawned && state.fallTime >= 0.4) {
          state.fallImpactSpawned = true;
          spawnJumpSparkles(state, 8, GROUND_Y, JACKSON_X + 46);
        }

        // A fejről lerepülő kalap repülése és pattanása a színpad padlóján
        if (state.detachedHat) {
          const hat = state.detachedHat;
          hat.x += hat.vx * dt;
          hat.y += hat.vy * dt;
          hat.vy += 820 * dt;
          hat.angle += hat.spin * dt;

          const hatFloorY = GROUND_Y - 3;
          if (hat.y >= hatFloorY) {
            hat.y = hatFloorY;
            if (Math.abs(hat.vy) > 55) {
              hat.vy = -hat.vy * 0.34;
              hat.vx *= 0.65;
              hat.spin *= 0.5;
            } else {
              hat.vy = 0;
              hat.vx *= Math.max(0, 1 - dt * 10);
              hat.spin = 0;
              hat.angle = Math.round(hat.angle / (Math.PI * 2)) * Math.PI * 2 + 0.08;
            }
          }
        }
      }

      // A háttérfények és a közönség finom mozgása szünetben és elesés után megáll
      if (!isPaused && state.status !== 'gameover') {
        state.time += dt;
      }

      // Lágy elindulás (0 -> 1 kb. 0.35 másodperc alatt)
      if (isMoving) {
        state.blend = clamp(state.blend + dt * 2.8, 0, 1);
      } else if (state.status === 'idle') {
        state.blend = clamp(state.blend - dt * 3.5, 0, 1);
      }

      // 1. Fokozatos gyorsulás + színpad és akadályok görgetése
      let dPhase = 0;
      if (isMoving && state.blend > 0) {
        // Normál tempóról indulva fokozatosan, egyenletesen gyorsul a játék!
        state.speedMultiplier = Math.min(
          MAX_SPEED_MULTIPLIER,
          state.speedMultiplier + dt * SPEED_ACCEL_PER_SECOND,
        );

        const turboProgress =
          state.turboRemainingPixels > 0
            ? state.turboRemainingPixels / TURBO_DISTANCE_PIXELS
            : 0;
        const turboEase =
          turboProgress >= 0.35 ? 1 : smoothstep(turboProgress / 0.35);
        const turboBoost = state.turboRemainingPixels > 0 ? 1 + 5.0 * turboEase : 1;
        dPhase =
          dt *
          CYCLES_PER_SECOND *
          state.speedMultiplier *
          turboBoost *
          state.blend;

        // Pontosan annyi pixelt gördül balra a színpad, amennyit a lábujjhegy halad:
        // így a megemelt sarkú láb 100%-ban a padlóhoz tapad, a hangfalak pedig a padlón állnak!
        const dGround = dPhase * GROUND_PER_CYCLE;
        state.stageScroll += dGround;
        state.crowdScroll += dGround;
        state.trussScroll += dGround * 0.32;

        if (state.turboRemainingPixels > 0) {
          state.turboRemainingPixels = Math.max(
            0,
            state.turboRemainingPixels - dGround,
          );
          const nextSegs = Math.ceil(
            (state.turboRemainingPixels / TURBO_DISTANCE_PIXELS) * 5,
          );
          if (nextSegs !== turboSegmentsRef.current) {
            turboSegmentsRef.current = nextSegs;
            setTurboSegments(nextSegs);
          }
          if (state.turboRemainingPixels === 0) {
            lightningCountRef.current = 0;
            setLightningCount(0);
            setIsTurboActive(false);
          }
        }

        // Villámok mozgatása és új villámok érkezése
        for (let i = state.lightnings.length - 1; i >= 0; i--) {
          const bolt = state.lightnings[i];
          bolt.x -= dGround;
          if (bolt.x < -60 || bolt.collected) {
            state.lightnings.splice(i, 1);
          }
        }
        if (state.turboRemainingPixels <= 0) {
          state.nextLightningDist -= dGround;
          if (state.nextLightningDist <= 0) {
            state.lightnings.push(
              createLightningPickup(state.nextLightningId++),
            );
            state.nextLightningDist = 260 + Math.random() * 280;
          }
        }

        // Megtett távolság (méterben) frissítése – csak akkor frissítjük a React-et, ha egész métert nőtt!
        const currentMeters = Math.floor(state.stageScroll / PIXELS_PER_METER);
        if (currentMeters !== lastReportedDistanceRef.current) {
          lastReportedDistanceRef.current = currentMeters;
          setDistance(currentMeters);
          if (currentMeters > bestDistanceRef.current) {
            bestDistanceRef.current = currentMeters;
            setBestDistance(currentMeters);
            saveBestDistance(currentMeters);
          }
        }

        // Hangfalak mozgatása a színpaddal együtt, és a kiment darabok törlése
        for (let i = state.obstacles.length - 1; i >= 0; i--) {
          const obs = state.obstacles[i];
          obs.x -= dGround;
          if (obs.landingFlash > 0) {
            obs.landingFlash = Math.max(0, obs.landingFlash - dt * 3.5);
          }
          if (obs.x + obs.width < -40) {
            state.obstacles.splice(i, 1);
          }
        }

        // Új hangfal véletlenszerű megjelenése
        state.nextObstacleDist -= dGround;
        if (state.nextObstacleDist <= 0) {
          const roll = Math.random();
          if (state.nextObstacleId > 2 && roll < 0.26) {
            state.obstacles.push(
              createDiscoBallObstacle(state.nextObstacleId++),
            );
          } else if (state.nextObstacleId > 1 && roll < 0.56) {
            state.obstacles.push(
              createMicStandObstacle(state.nextObstacleId++),
            );
          } else {
            state.obstacles.push(createSpeakerObstacle(state.nextObstacleId++));
          }
          state.nextObstacleDist = randomObstacleGap(false, state.speedMultiplier);
        }
      }

      // 2. Ugrás fizikája + RÁUGRÁS a hangfal tetejére (egyirányú platform!)
      if (isMoving) {
        // Ahogy gyorsul a tempó, az ugrás is finoman fürgébb lesz (hasonlóan a Chrome dinós játékhoz)
        const jumpTimeScale = 1 + (state.speedMultiplier - 1) * 0.25;
        const jumpDt = dt * jumpTimeScale;

        if (state.jumpBufferTimer > 0) {
          state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
        }

        const prevJumpY = state.jumpY;
        const support = getSpeakerTopSupport(state.obstacles);

        // Ha eddig hangfalon állt, de már legördült alóla a hangfal, akkor simán leereszkedik a gravitációval
        if (state.isGrounded && state.jumpY > 0 && !support) {
          state.isGrounded = false;
        }

        if (!state.isGrounded || state.jumpVy > 0) {
          state.jumpY += state.jumpVy * jumpDt;
          state.jumpVy -= GRAVITY * jumpDt;

          // Ráugrás / landolás a hangfal tetejére (ha fentről érkezik rá!)
          if (
            support &&
            state.jumpVy <= 0 &&
            prevJumpY >= support.height - 9 &&
            state.jumpY <= support.height
          ) {
            state.jumpY = support.height;
            state.jumpVy = 0;
            state.isGrounded = true;
            state.hasDoubleJumped = false;
            state.landingSquash = 0.7;
            support.speaker.landedOn = true;
            support.speaker.landingFlash = 1;
            spawnJumpSparkles(state, 5, GROUND_Y - support.height);

            if (state.jumpBufferTimer > 0) {
              state.jumpY = support.height + 0.5;
              state.jumpVy = JUMP_VELOCITY;
              state.isGrounded = false;
              state.landingSquash = 0;
              state.jumpBufferTimer = 0;
              spawnJumpSparkles(state, 7, GROUND_Y - support.height);
            }
          } else if (state.jumpY <= 0) {
            // Földet érés a színpad padlóján
            state.jumpY = 0;
            state.jumpVy = 0;
            state.isGrounded = true;
            state.hasDoubleJumped = false;
            state.landingSquash = 1;
            spawnJumpSparkles(state, 5, GROUND_Y);

            if (state.jumpBufferTimer > 0) {
              state.jumpY = 0.5;
              state.jumpVy = JUMP_VELOCITY;
              state.isGrounded = false;
              state.landingSquash = 0;
              state.jumpBufferTimer = 0;
              spawnJumpSparkles(state, 7, GROUND_Y);
            }
          }
        } else if (support && state.jumpY > 0) {
          // Folyamatosan a hangfal tetején moonwalkol!
          state.jumpY = support.height;
          support.speaker.landedOn = true;
        }

        // Ha talajon vagy hangfal tetején áll, halad a moonwalk lábmunka!
        if (state.isGrounded && dPhase > 0) {
          state.cyclePhase += dPhase;
        }

        const isAirborne = !state.isGrounded;
        state.airBlend = clamp(
          state.airBlend + (isAirborne ? dt * 11 : -dt * 14),
          0,
          1,
        );
        state.landingSquash = clamp(state.landingSquash - dt * 7.5, 0, 1);
      }

      // 3. Aktuális Michael Jackson póz kiszámítása
      const targetLean =
        isMoving && state.isLeaning && state.isGrounded ? 1 : 0;
      if (targetLean === 1 && !wasLeaningRef.current) {
        musicRef.current?.playOhYeah();
      }
      wasLeaningRef.current = targetLean === 1;
      if (!isPaused) {
        state.leanAmount +=
          (targetLean - state.leanAmount) * Math.min(1, dt * 13);
      }

      const fallProgress =
        state.status === 'gameover' ? clamp(state.fallTime / 0.36, 0, 1) : 0;
      const pose = computeJacksonPose(
        state.cyclePhase,
        state.time,
        state.blend,
        state.jumpY,
        state.jumpVy,
        state.airBlend,
        state.landingSquash,
        state.isGrounded,
        fallProgress,
        state.leanAmount,
      );

      // 4. Villámok begyűjtése + Belebotlás vizsgálata
      if (isMoving) {
        const mjBox = getJacksonHitbox(pose);

        for (const bolt of state.lightnings) {
          if (bolt.collected) continue;
          if (boxesOverlap(mjBox, getLightningHitbox(bolt))) {
            bolt.collected = true;
            spawnJumpSparkles(state, 10, bolt.y, bolt.x);
            if (
              state.turboRemainingPixels <= 0 &&
              lightningCountRef.current < 5
            ) {
              lightningCountRef.current += 1;
              setLightningCount(lightningCountRef.current);
            }
          }
        }

        for (let i = state.obstacles.length - 1; i >= 0; i--) {
          const obs = state.obstacles[i];
          if (obs.landedOn) continue;
          if (state.jumpY >= obs.height - 9) continue;

          if (boxesOverlap(mjBox, getSpeakerHitbox(obs))) {
            // Turbó módban az akadály darabokra törik és nem halunk meg!
            if (state.turboRemainingPixels > 0) {
              spawnJumpSparkles(
                state,
                16,
                GROUND_Y - Math.min(obs.height, 90) * 0.5,
                obs.x + obs.width * 0.5,
              );
              state.obstacles.splice(i, 1);
              continue;
            }

            obs.hit = true;
            state.status = 'gameover';
            musicRef.current?.playAow();
            setHitObstacleKind(obs.kind);
            state.fallTime = 0.001;
            state.fallImpactSpawned = false;
            state.gameOverLockTimer = 0.65;
            state.detachedHat = {
              x: pose.head.x - 1,
              y: pose.head.y - 8,
              vx: 76,
              vy: -205,
              angle: -0.18,
              spin: 5.2,
            };
            spawnJumpSparkles(state, 6, GROUND_Y - 12, obs.x + 8);
            setStatus('gameover');
            break;
          }
        }
      }

      // Csillogó szikrák kibocsátása a csúszó cipő alól (a padlón ÉS a hangfal tetején moonwalkolva is!)
      if (
        state.status === 'moonwalking' &&
        state.blend > 0.35 &&
        state.isGrounded
      ) {
        sparkleCooldown -= dt * state.speedMultiplier;
        if (sparkleCooldown <= 0) {
          sparkleCooldown = 0.055;
          const slidingLeg = pose.frontLeg.isSliding
            ? pose.frontLeg
            : pose.backLeg.isSliding
              ? pose.backLeg
              : null;

          if (slidingLeg) {
            const sparkleColors = ['#fef08a', '#ffffff', '#7dd3fc', '#f5d0fe'];
            state.sparkles.push({
              x: slidingLeg.toe.x + 6 + Math.random() * 14,
              y: GROUND_Y - state.jumpY - 1 - Math.random() * 3,
              vx: -(65 + Math.random() * 60) * state.speedMultiplier,
              vy: -(16 + Math.random() * 26),
              life: 0,
              maxLife: 0.42 + Math.random() * 0.25,
              size: 3 + Math.random() * 3.2,
              color:
                sparkleColors[Math.floor(Math.random() * sparkleColors.length)],
            });
          }
        }
      }

      // Szikrák frissítése (elesés közben is peregjenek tovább a szikrák!)
      if (!isPaused) {
        for (let i = state.sparkles.length - 1; i >= 0; i--) {
          const s = state.sparkles[i];
          s.life += dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vy += 38 * dt;
          if (s.life >= s.maxLife) {
            state.sparkles.splice(i, 1);
          }
        }
      }

      // Nézőtéri vaku villanások csak aktív állapotban
      if (!isPaused && state.status !== 'gameover') {
        state.nextFlashIn -= dt * (isMoving ? 1.5 : 0.7);
        if (state.nextFlashIn <= 0) {
          state.nextFlashIn = 0.45 + Math.random() * 1.1;
          state.flashes.push({
            x: 50 + Math.random() * (WORLD_WIDTH - 100),
            y: STAGE_BACK_Y - 22 - Math.random() * 68,
            life: 0,
            maxLife: 0.24 + Math.random() * 0.14,
          });
        }

        for (let i = state.flashes.length - 1; i >= 0; i--) {
          const f = state.flashes[i];
          f.life += dt;
          if (f.life >= f.maxLife) {
            state.flashes.splice(i, 1);
          }
        }
      }

      // --- RAJZOLÁS ---
      ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      drawStageBackground(ctx, crowdRef.current, state);
      if (state.turboRemainingPixels > 0) {
        const tp = state.turboRemainingPixels / TURBO_DISTANCE_PIXELS;
        const blurIntensity = tp >= 0.35 ? 1 : smoothstep(tp / 0.35);
        drawTurboBackgroundBlur(ctx, state.time, blurIntensity);
      }
      drawObstacles(
        ctx,
        state.obstacles,
        state.time,
        state.status === 'moonwalking',
      );
      drawLightnings(ctx, state.lightnings, state.time);
      drawSparkles(ctx, state.sparkles);
      drawJackson(
        ctx,
        pose,
        state.time,
        state.isGrounded,
        state.fallTime,
        state.detachedHat,
      );

      animationFrameId = window.requestAnimationFrame(step);
    };

    animationFrameId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', syncCanvasResolution);
    };
  }, []);

  return (
    <section className="moonwalking">
      <div className="moonwalking__card">
        <div
          ref={stageWrapRef}
          className={`moonwalking__stage-wrap moonwalking__stage-wrap--clickable ${
            isFullscreen ? 'moonwalking__stage-wrap--fullscreen' : ''
          }`}
          onPointerDown={(e) => {
            // Csak elsődleges egérgombbal vagy érintéssel reagáljunk, azonnal (késleltetés nélkül!)
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            pointerStartRef.current = { x: e.clientX, y: e.clientY };

            if (stateRef.current.status === 'moonwalking') {
              const rect = e.currentTarget.getBoundingClientRect();
              if (e.clientX < rect.left + rect.width * 0.5) {
                pointerLeaningRef.current = true;
                stateRef.current.isLeaning = true;
                return;
              }
            }
            handleStageAction();
          }}
          onPointerMove={(e) => {
            if (!pointerStartRef.current) return;
            const dx = e.clientX - pointerStartRef.current.x;
            if (dx > 48 && lightningCountRef.current >= 5) {
              pointerStartRef.current = null;
              activateTurbo();
            }
          }}
          onPointerUp={() => {
            pointerStartRef.current = null;
            if (pointerLeaningRef.current) {
              pointerLeaningRef.current = false;
              stateRef.current.isLeaning =
                keyLeaningRef.current || gamepadLeaningRef.current;
            }
          }}
          onPointerCancel={() => {
            if (pointerLeaningRef.current) {
              pointerLeaningRef.current = false;
              stateRef.current.isLeaning =
                keyLeaningRef.current || gamepadLeaningRef.current;
            }
          }}
          onPointerLeave={() => {
            if (pointerLeaningRef.current) {
              pointerLeaningRef.current = false;
              stateRef.current.isLeaning =
                keyLeaningRef.current || gamepadLeaningRef.current;
            }
          }}
          role="button"
          tabIndex={0}
          aria-label={
            status === 'moonwalking'
              ? 'Koppints vagy nyomj Space-t az ugráshoz'
              : 'Koppints vagy nyomj Space-t a moonwalk elindításához'
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              handleStageAction();
            }
          }}
        >
          <canvas
            ref={canvasRef}
            className="moonwalking__canvas"
            width={WORLD_WIDTH}
            height={WORLD_HEIGHT}
          />

          {/* Teljes képernyőből való kilépés gomb a bal felső sarokban */}
          {isFullscreen && (
            <button
              type="button"
              className="moonwalking__fs-exit"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                toggleFullscreen();
              }}
              aria-label="Kilépés a teljes képernyőből"
            >
              ✕ Kilépés
            </button>
          )}

          {/* Turbó villám-gyűjtő (5 részre osztott progress bar a bal felső sarokban) */}
          <div
            className={`moonwalking__turbo ${
              lightningCount >= 5 ? 'moonwalking__turbo--ready' : ''
            } ${isTurboActive ? 'moonwalking__turbo--active' : ''}`}
          >
            <div className="moonwalking__turbo-header">
              <span>⚡</span>
              <span>
                {isTurboActive
                  ? 'TURBÓ!'
                  : lightningCount >= 5
                    ? 'KÉSZ! (Jobbra swipe)'
                    : `${lightningCount}/5`}
              </span>
            </div>
            <div className="moonwalking__turbo-segments">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className={`moonwalking__turbo-seg ${
                    isTurboActive
                      ? idx < turboSegments
                        ? 'moonwalking__turbo-seg--filled'
                        : ''
                      : idx < lightningCount
                        ? 'moonwalking__turbo-seg--filled'
                        : ''
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Távolságmérő számláló a jobb felső sarokban */}
          <div className="moonwalking__hud" aria-live="off">
            {bestDistance > 0 && (
              <div className="moonwalking__hud-item moonwalking__hud-item--best">
                <span className="moonwalking__hud-label">🏆 Rekord</span>
                <span className="moonwalking__hud-value">{bestDistance} m</span>
              </div>
            )}
            <div className="moonwalking__hud-item">
              <span className="moonwalking__hud-value">{distance} m</span>
            </div>
            <div className="moonwalking__hud-item">
              <span className="moonwalking__hud-label">{fps} FPS</span>
            </div>
          </div>

          {/* Kezdő felhívás a színpad jobb oldalán, hogy ne takarja ki Jacksont */}
          {status === 'idle' && (
            <div className="moonwalking__overlay">
              <div className="moonwalking__overlay-box">
                <span className="moonwalking__badge">✨ Koncertkezdés</span>
                <h2 className="moonwalking__overlay-title">Készen állsz?</h2>
                <p className="moonwalking__overlay-hint">
                  Nyomj <strong>Space</strong>-t vagy <strong>koppints a színpadra</strong>,
                  hogy Michael Jackson elinduljon moonwalkolni!
                </p>
              </div>
            </div>
          )}

          {status === 'paused' && (
            <div className="moonwalking__overlay">
              <div className="moonwalking__overlay-box">
                <span className="moonwalking__badge">⏸ Szünet</span>
                <p className="moonwalking__overlay-hint">
                  Nyomj <strong>Space</strong>-t vagy koppints a folytatáshoz!
                </p>
              </div>
            </div>
          )}

          {status === 'gameover' && (
            <div className="moonwalking__overlay">
              <div className="moonwalking__overlay-box moonwalking__overlay-box--gameover">
                <span className="moonwalking__badge moonwalking__badge--gameover">
                  {hitObstacleKind === 'discoBall'
                    ? '🪩 Bumm!'
                    : hitObstacleKind === 'micStand'
                      ? '🎤 Hoppá!'
                      : '💥 Belebotlottál!'}
                </span>
                <h2 className="moonwalking__overlay-title">
                  {hitObstacleKind === 'discoBall'
                    ? 'Belefejeltél a diszkógömbbe!'
                    : hitObstacleKind === 'micStand'
                      ? 'Feldöntötted a mikrofonállványt!'
                      : 'Elestél a hangfalban!'}
                </h2>
                <p className="moonwalking__overlay-score">
                  Megtett táv: <strong>{distance} m</strong>
                </p>
                <p className="moonwalking__overlay-hint">
                  Nyomj <strong>Space</strong>-t vagy{' '}
                  <strong>koppints a színpadra</strong> az újrakezdéshez!
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Vezérlősáv a színpad alatt */}
        <div className="moonwalking__controls">
          <div className="moonwalking__actions">
            <button
              type="button"
              className="moonwalking__btn moonwalking__btn--primary"
              onClick={(e) => {
                e.currentTarget.blur();
                togglePlayPause();
              }}
            >
              {status === 'moonwalking'
                ? '⏸ Szünet'
                : status === 'paused'
                  ? '▶ Folytatás'
                  : status === 'gameover'
                    ? '↻ Újrakezdés'
                    : '▶ Indítás'}
            </button>

            <button
              type="button"
              className="moonwalking__btn moonwalking__btn--secondary"
              onClick={(e) => {
                e.currentTarget.blur();
                resetStage();
              }}
              disabled={status === 'idle'}
            >
              ↺ Alapállás
            </button>

            <button
              type="button"
              className="moonwalking__btn moonwalking__btn--secondary"
              onClick={(e) => {
                e.currentTarget.blur();
                setIsMuted((prev) => !prev);
              }}
            >
              {isMuted ? '🔇 Néma' : '🔊 Zene'}
            </button>

            <button
              type="button"
              className="moonwalking__btn moonwalking__btn--secondary"
              onClick={(e) => {
                e.currentTarget.blur();
                toggleFullscreen();
              }}
            >
              {isFullscreen ? '✕ Kilépés' : '⛶ Teljes képernyő'}
            </button>
          </div>
        </div>

        <p className="moonwalking__tip">
          Irányítás: nyomj <strong>Space</strong>-t vagy{' '}
          <strong>koppints a színpadra</strong>! Átugorhatod vagy akár{' '}
          <strong>rá is ugorhatsz</strong> a hangfalak tetejére — csak ne botoljon
          beléjük!
        </p>
      </div>
    </section>
  );
}

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { getWarriorOffsets, renderGame } from './renderer';
import {
  playBossSpawnSound,
  playEnemyDefeatSound,
  playHitWarriorSound,
  playLevelUpSound,
  playPlusOneSound,
  playShootSound,
} from './soundEffects';
import {
  CENTER_LANE_CENTER,
  GAME_HEIGHT,
  GAME_WIDTH,
  INITIAL_LIVES,
  KILLS_FOR_BOSS,
  LEFT_LANE_CENTER,
  PLAYER_BASE_Y,
  PLAYER_MAX_X,
  PLAYER_MIN_X,
  RIGHT_LANE_CENTER,
  type EnemyKind,
  type GamePhase,
  type GameState,
} from './types';
import './HarcosApp.css';

const BEST_SCORE_STORAGE_KEY = 'soma_papa_harcos_best_score';

function loadBestScore(): number {
  try {
    const raw = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number): void {
  try {
    localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(score));
  } catch {
    // Ha a tároló nem elérhető, csendben figyelmen kívül hagyjuk
  }
}

function createInitialState(phase: GamePhase, bestScore: number): GameState {
  return {
    phase,
    playerX: CENTER_LANE_CENTER,
    targetX: null,
    warriors: 1,
    allies: 0,
    gold: 0,
    weaponLevel: 0,
    armorLevel: 0,
    lives: INITIAL_LIVES,
    level: 1,
    levelKills: 0,
    bossSpawnedForLevel: false,
    score: 0,
    bestScore,
    elapsedTime: 0,
    pipePulse: 0,
    nextBoardTimer: 0.55,
    nextEnemyTimer: 1.2,
    nextRightEnemyTimer: 1.6,
    nextGiftTimer: 7.5,
    shootTimer: 0.25,
    allyAttackTimer: 0.45,
    allySwingTimer: 0,
    boards: [],
    gifts: [],
    enemies: [],
    projectiles: [],
    particles: [],
    floatingTexts: [],
    nextEntityId: 1,
  };
}

function clampPlayerX(x: number): number {
  return Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, x));
}

function getShotDamage(warriors: number, weaponLevel: number): number {
  const base = warriors < 3 ? 1 : warriors < 6 ? 2 : 3 + Math.floor((warriors - 6) / 4);
  const weaponMultipliers = [1, 1.5, 2.5, 4];
  const mult = weaponMultipliers[Math.min(weaponLevel, weaponMultipliers.length - 1)];
  return Math.round(base * 1_000_000 * mult);
}

export function HarcosApp() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);

  const [phase, setPhase] = useState<GamePhase>('ready');
  const [warriorsCount, setWarriorsCount] = useState(1);
  const [alliesCount, setAlliesCount] = useState(0);
  const [gold, setGold] = useState(0);
  const [weaponLevel, setWeaponLevel] = useState(0);
  const [armorLevel, setArmorLevel] = useState(0);
  const [isShopOpen, setIsShopOpen] = useState(false);
  const [wasPlayingBeforeShop, setWasPlayingBeforeShop] = useState(false);
  const [lives, setLives] = useState(INITIAL_LIVES);
  const [level, setLevel] = useState(1);
  const [levelKills, setLevelKills] = useState(0);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadBestScore());
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const stateRef = useRef<GameState>(createInitialState('ready', loadBestScore()));
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const activePointerIdRef = useRef<number | null>(null);

  const syncHudFromState = useCallback((s: GameState) => {
    setPhase(s.phase);
    setWarriorsCount(s.warriors);
    setAlliesCount(s.allies);
    setGold(s.gold);
    setWeaponLevel(s.weaponLevel);
    setArmorLevel(s.armorLevel);
    setLives(s.lives);
    setLevel(s.level);
    setLevelKills(s.levelKills);
    setScore(s.score);
    setBestScore(s.bestScore);
  }, []);

  const startGame = useCallback(() => {
    const currentBest = Math.max(bestScore, stateRef.current.bestScore);
    const nextState = createInitialState('playing', currentBest);
    stateRef.current = nextState;
    setIsShopOpen(false);
    syncHudFromState(nextState);
  }, [bestScore, syncHudFromState]);

  const togglePause = useCallback(() => {
    const current = stateRef.current;
    if (current.phase === 'playing') {
      current.phase = 'paused';
      current.targetX = null;
      setPhase('paused');
    } else if (current.phase === 'paused') {
      current.phase = 'playing';
      setPhase('playing');
    }
  }, []);

  const openShop = useCallback(() => {
    const current = stateRef.current;
    if (current.phase === 'playing') {
      current.phase = 'paused';
      current.targetX = null;
      setPhase('paused');
      setWasPlayingBeforeShop(true);
    } else {
      setWasPlayingBeforeShop(false);
    }
    setIsShopOpen(true);
  }, []);

  const closeShop = useCallback(() => {
    setIsShopOpen(false);
    if (wasPlayingBeforeShop && stateRef.current.phase === 'paused') {
      stateRef.current.phase = 'playing';
      setPhase('playing');
    }
    setWasPlayingBeforeShop(false);
  }, [wasPlayingBeforeShop]);

  const weaponCost = 30 * (weaponLevel + 1);
  const armorCost = 25 * (armorLevel + 1);
  const allyCost = 40 + alliesCount * 25;

  const buyWeapon = useCallback(() => {
    const s = stateRef.current;
    const cost = 30 * (s.weaponLevel + 1);
    if (s.weaponLevel >= 3 || s.gold < cost) return;
    s.gold -= cost;
    s.weaponLevel += 1;
    playPlusOneSound(soundEnabledRef.current);
    syncHudFromState(s);
  }, [syncHudFromState]);

  const buyArmor = useCallback(() => {
    const s = stateRef.current;
    const cost = 25 * (s.armorLevel + 1);
    if (s.armorLevel >= 3 || s.gold < cost) return;
    s.gold -= cost;
    s.armorLevel += 1;
    s.lives += 3;
    playPlusOneSound(soundEnabledRef.current);
    syncHudFromState(s);
  }, [syncHudFromState]);

  const buyAlly = useCallback(() => {
    const s = stateRef.current;
    const cost = 40 + s.allies * 25;
    if (s.gold < cost) return;
    s.gold -= cost;
    s.allies += 1;
    playPlusOneSound(soundEnabledRef.current);
    syncHudFromState(s);
  }, [syncHudFromState]);

  // Billentyűzet támogatás (asztali gépen is kényelmes)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysRef.current.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysRef.current.right = true;
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysRef.current.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysRef.current.right = false;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Teljes képernyő figyelése
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = stageWrapRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        } else {
          setIsFullscreen((prev) => !prev);
        }
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  }, []);

  // Érintés / egér koordináta átszámítása a Canvas koordináta-rendszerébe
  const clientXToGameX = useCallback((clientX: number): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    // object-fit: contain figyelembevétele teljes képernyőn is
    const gameAspect = GAME_WIDTH / GAME_HEIGHT;
    const rectAspect = rect.width / rect.height;
    let renderedWidth = rect.width;
    let offsetLeft = rect.left;

    if (rectAspect > gameAspect) {
      renderedWidth = rect.height * gameAspect;
      offsetLeft = rect.left + (rect.width - renderedWidth) / 2;
    }

    const ratio = (clientX - offsetLeft) / renderedWidth;
    return clampPlayerX(ratio * GAME_WIDTH);
  }, []);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (stateRef.current.phase !== 'playing') return;
    activePointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const gx = clientXToGameX(e.clientX);
    if (gx !== null) {
      stateRef.current.targetX = gx;
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (stateRef.current.phase !== 'playing') return;
    if (activePointerIdRef.current !== e.pointerId) return;
    const gx = clientXToGameX(e.clientX);
    if (gx !== null) {
      stateRef.current.targetX = gx;
    }
  };

  const handlePointerUpOrCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current === e.pointerId) {
      activePointerIdRef.current = null;
      stateRef.current.targetX = null;
    }
  };

  // Fő játékciklus (60 FPS requestAnimationFrame)
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const spawnBurst = (
      state: GameState,
      x: number,
      y: number,
      color: string,
      count: number
    ) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 50 + Math.random() * 120;
        state.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 2.5 + Math.random() * 2.5,
          color,
          alpha: 1,
          decay: 1.8 + Math.random() * 0.8,
        });
      }
    };

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const state = stateRef.current;

      if (state.phase === 'playing') {
        state.elapsedTime += dt;
        state.pipePulse = Math.max(0, state.pipePulse - dt * 3.5);

        // 1. Harcos mozgatása (ujj érintés / húzás vagy billentyűzet)
        if (state.targetX !== null) {
          const diff = state.targetX - state.playerX;
          const maxStep = 950 * dt;
          if (Math.abs(diff) <= maxStep) {
            state.playerX = state.targetX;
          } else {
            state.playerX += Math.sign(diff) * maxStep;
          }
        }
        const moveDir = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
        if (moveDir !== 0) {
          state.playerX = clampPlayerX(state.playerX + moveDir * 340 * dt);
        }

        // 2. Bal oldali csőből +1 és néha -2 táblák indítása (kicsit gyorsabban)
        state.nextBoardTimer -= dt;
        if (state.nextBoardTimer <= 0) {
          state.nextBoardTimer = Math.max(0.45, 0.72 - state.elapsedTime * 0.005);
          state.pipePulse = 1;
          const isMinusTwo = Math.random() < 0.24;
          state.boards.push({
            id: state.nextEntityId++,
            x: LEFT_LANE_CENTER,
            y: 72,
            width: 74,
            height: 40,
            speed: 295 + Math.min(100, state.elapsedTime * 1.6),
            value: isMinusTwo ? -2 : 1,
          });
        }

        // 2b. Égből hulló ajándékok időnként
        state.nextGiftTimer -= dt;
        if (state.nextGiftTimer <= 0) {
          state.nextGiftTimer = 7 + Math.random() * 6;
          const giftKind = Math.random() < 0.45 ? 'life' : 'warriors';
          state.gifts.push({
            id: state.nextEntityId++,
            x: 42 + Math.random() * (GAME_WIDTH - 84),
            y: -24,
            size: 34,
            speed: 145 + Math.random() * 35,
            swayPhase: Math.random() * Math.PI * 2,
            kind: giftKind,
          });
        }

        // 3. Középső sávban sűrű, erős szörnyáradat (gyenge, közepes, nagyon erős, és 50-nél a legerősebb Nagy Boss)
        const bossActive = state.enemies.some((e) => e.kind === 'boss');

        if (state.levelKills >= KILLS_FOR_BOSS && !state.bossSpawnedForLevel) {
          state.bossSpawnedForLevel = true;
          const bossHp = 500_000_000 + (state.level - 1) * 250_000_000;
          const bossSpeed = 38 + Math.min(70, (state.level - 1) * 12);
          const bossPositions = [
            { x: CENTER_LANE_CENTER - 32, y: -48 },
            { x: CENTER_LANE_CENTER + 32, y: -118 },
            { x: CENTER_LANE_CENTER, y: -188 },
          ];
          for (const pos of bossPositions) {
            state.enemies.push({
              id: state.nextEntityId++,
              kind: 'boss',
              x: pos.x,
              y: pos.y,
              radius: 38,
              speed: bossSpeed,
              hp: bossHp,
              maxHp: bossHp,
              walkPhase: Math.random() * Math.PI * 2,
            });
          }
          state.floatingTexts.push({
            x: CENTER_LANE_CENTER,
            y: 120,
            text: '⚠️ 3× NAGY BOSS!',
            color: '#facc15',
            alpha: 1.5,
            vy: -20,
          });
          playBossSpawnSound(soundEnabledRef.current);
        } else if (!bossActive && !state.bossSpawnedForLevel) {
          state.nextEnemyTimer -= dt;
          if (state.nextEnemyTimer <= 0) {
            const levelBonus = state.level - 1;
            const interval = Math.max(
              0.1,
              0.5 - levelBonus * 0.08 - state.levelKills * 0.003
            );
            state.nextEnemyTimer = interval;

            // Magasabb pályákon kétszer annyi (és egyre több) szörny jön egyszerre
            const baseCount = Math.random() < 0.45 ? 2 : 1;
            const spawnCount =
              (state.level >= 2 ? baseCount * 2 : baseCount) +
              Math.min(2, Math.max(0, state.level - 2));

            for (let s = 0; s < spawnCount; s++) {
              const roll = Math.random();
              const strongChance = Math.min(
                0.55,
                0.16 + levelBonus * 0.09 + (state.levelKills >= 20 ? 0.12 : 0)
              );
              const mediumChance = Math.min(0.45, 0.34 + levelBonus * 0.04);

              let kind: EnemyKind = 'weak';
              if (roll < strongChance) {
                kind = 'strong';
              } else if (roll < strongChance + mediumChance) {
                kind = 'medium';
              }

              const statsByKind: Record<
                Exclude<EnemyKind, 'boss'>,
                { hp: number; radius: number; speed: number }
              > = {
                weak: {
                  hp: 1_000_000 + levelBonus * 1_000_000,
                  radius: 15,
                  speed: 130 + Math.min(180, levelBonus * 35),
                },
                medium: {
                  hp: 3_000_000 + levelBonus * 2_000_000,
                  radius: 21,
                  speed: 105 + Math.min(150, levelBonus * 30),
                },
                strong: {
                  hp: 6_000_000 + levelBonus * 4_000_000,
                  radius: 27,
                  speed: 82 + Math.min(130, levelBonus * 25),
                },
              };

              const stats = statsByKind[kind];
              const jitterX = (Math.random() - 0.5) * 72;

              state.enemies.push({
                id: state.nextEntityId++,
                kind,
                x: CENTER_LANE_CENTER + jitterX,
                y: -28 - s * 22,
                radius: stats.radius,
                speed: stats.speed,
                hp: stats.hp,
                maxHp: stats.hp,
                walkPhase: Math.random() * Math.PI * 2,
              });
            }
          }

          // 3b. Jobb oldali sávban is jönnek jó erős szörnyek (magasabb pályán 2x-3x több és gyorsabb)
          state.nextRightEnemyTimer -= dt;
          if (state.nextRightEnemyTimer <= 0) {
            const levelBonus = state.level - 1;
            state.nextRightEnemyTimer = Math.max(0.28, 1.35 - levelBonus * 0.22);
            const strongHp = 5_000_000 + levelBonus * 5_000_000;
            const rightCount = state.level >= 4 ? 3 : state.level >= 2 ? 2 : 1;

            for (let r = 0; r < rightCount; r++) {
              const jitterX = (Math.random() - 0.5) * 56;
              state.enemies.push({
                id: state.nextEntityId++,
                kind: 'strong',
                x: RIGHT_LANE_CENTER + jitterX,
                y: -32 - r * 30,
                radius: 28,
                speed: 78 + Math.min(130, levelBonus * 25),
                hp: strongHp,
                maxHp: strongHp,
                walkPhase: Math.random() * Math.PI * 2,
              });
            }
          }
        }

        // 4. Harcosok automatikus támadása felfelé (gyors sorozat)
        state.shootTimer -= dt;
        if (state.shootTimer <= 0 && state.warriors > 0) {
          state.shootTimer = 0.18;
          const offsets = getWarriorOffsets(state.warriors);
          // Legfeljebb az első 5 oszlop lő egyszerre; minél több harcos van, annál nagyobbat sebeznek
          const shooters = offsets.slice(0, 5);
          const damagePerShot = getShotDamage(state.warriors, state.weaponLevel);

          for (const off of shooters) {
            state.projectiles.push({
              id: state.nextEntityId++,
              x: state.playerX + off.dx,
              y: PLAYER_BASE_Y + off.dy - 14,
              vx: 0,
              vy: -520,
              damage: damagePerShot,
            });
          }
          playShootSound(soundEnabledRef.current);
        }

        // 4b. Szövetséges bunkósbotos szörnyek támadása
        state.allySwingTimer = Math.max(0, state.allySwingTimer - dt);
        if (state.allies > 0) {
          state.allyAttackTimer -= dt;
          if (state.allyAttackTimer <= 0) {
            state.allyAttackTimer = 0.42;
            state.allySwingTimer = 0.18;
            const visibleAllies = Math.min(state.allies, 6);
            const clubDamage =
              2_000_000 * (state.weaponLevel + 1) * Math.max(1, Math.ceil(state.allies / 6));

            for (let i = 0; i < visibleAllies; i++) {
              const side = i % 2 === 0 ? -1 : 1;
              const rank = Math.floor(i / 2) + 1;
              const ax = state.playerX + side * (36 + rank * 18);
              state.projectiles.push({
                id: state.nextEntityId++,
                x: ax,
                y: PLAYER_BASE_Y - 18,
                vx: 0,
                vy: -430,
                damage: clubDamage,
                isClub: true,
                rotation: 0,
              });
            }
          }
        }

        // 5. Lövedékek mozgatása és találat ellenőrzése
        for (let i = state.projectiles.length - 1; i >= 0; i--) {
          const proj = state.projectiles[i];
          proj.x += proj.vx * dt;
          proj.y += proj.vy * dt;
          if (proj.isClub) {
            proj.rotation = (proj.rotation ?? 0) + dt * 14;
          }

          if (proj.y < -20) {
            state.projectiles.splice(i, 1);
            continue;
          }

          let hit = false;
          for (let j = state.enemies.length - 1; j >= 0; j--) {
            const enemy = state.enemies[j];
            const dx = proj.x - enemy.x;
            const dy = proj.y - enemy.y;
            if (dx * dx + dy * dy <= (enemy.radius + 6) * (enemy.radius + 6)) {
              enemy.hp -= proj.damage;
              hit = true;
              spawnBurst(state, proj.x, proj.y, '#fda4af', 4);

              if (enemy.hp <= 0) {
                state.enemies.splice(j, 1);
                state.score += 1;
                const goldGain =
                  enemy.kind === 'boss'
                    ? 100
                    : enemy.kind === 'strong'
                      ? 12
                      : enemy.kind === 'medium'
                        ? 5
                        : 2;
                state.gold += goldGain;
                if (state.score > state.bestScore) {
                  state.bestScore = state.score;
                  saveBestScore(state.bestScore);
                }

                if (enemy.kind === 'boss') {
                  spawnBurst(state, enemy.x, enemy.y, '#facc15', 28);
                  const remainingBosses = state.enemies.some((e) => e.kind === 'boss');
                  if (!remainingBosses) {
                    state.level += 1;
                    state.levelKills = 0;
                    state.bossSpawnedForLevel = false;
                    state.floatingTexts.push({
                      x: CENTER_LANE_CENTER,
                      y: enemy.y,
                      text: `🏆 ${state.level}. PÁLYA!`,
                      color: '#facc15',
                      alpha: 1.5,
                      vy: -38,
                    });
                    playLevelUpSound(soundEnabledRef.current);
                  } else {
                    playEnemyDefeatSound(soundEnabledRef.current);
                  }
                } else {
                  state.levelKills += 1;
                  spawnBurst(state, enemy.x, enemy.y, '#fb7185', 12);
                  playEnemyDefeatSound(soundEnabledRef.current);
                }
              }
              break;
            }
          }

          if (hit) {
            state.projectiles.splice(i, 1);
          }
        }

        // 6. +1 táblák mozgatása és begyűjtése
        const squadHalfWidth = Math.min(54, 16 + Math.min(state.warriors - 1, 4) * 10);
        for (let i = state.boards.length - 1; i >= 0; i--) {
          const board = state.boards[i];
          board.y += board.speed * dt;

          const overlapX =
            Math.abs(state.playerX - board.x) <= squadHalfWidth + board.width / 2;
          const overlapY =
            Math.abs(PLAYER_BASE_Y - board.y) <= 22 + board.height / 2;

          if (overlapX && overlapY) {
            state.boards.splice(i, 1);
            if (board.value > 0) {
              state.warriors += board.value;
              spawnBurst(state, board.x, board.y, '#67e8f9', 14);
              state.floatingTexts.push({
                x: board.x,
                y: board.y - 12,
                text: `+${board.value} ember!`,
                color: '#67e8f9',
                alpha: 1,
                vy: -55,
              });
              playPlusOneSound(soundEnabledRef.current);
            } else {
              state.warriors = Math.max(1, state.warriors + board.value);
              spawnBurst(state, board.x, board.y, '#f87171', 14);
              state.floatingTexts.push({
                x: board.x,
                y: board.y - 12,
                text: `${board.value} harcos!`,
                color: '#fca5a5',
                alpha: 1,
                vy: -55,
              });
              playHitWarriorSound(soundEnabledRef.current);
            }
            continue;
          }

          if (board.y - board.height / 2 > GAME_HEIGHT + 10) {
            state.boards.splice(i, 1);
          }
        }

        // 6b. Égből hulló ajándékok mozgatása és begyűjtése
        for (let i = state.gifts.length - 1; i >= 0; i--) {
          const gift = state.gifts[i];
          gift.y += gift.speed * dt;
          gift.swayPhase += dt * 3;
          gift.x = Math.max(26, Math.min(GAME_WIDTH - 26, gift.x + Math.sin(gift.swayPhase) * 28 * dt));

          const overlapX =
            Math.abs(state.playerX - gift.x) <= squadHalfWidth + gift.size / 2;
          const overlapY =
            Math.abs(PLAYER_BASE_Y - gift.y) <= 22 + gift.size / 2;

          if (overlapX && overlapY) {
            state.gifts.splice(i, 1);
            if (gift.kind === 'life') {
              state.lives += 1;
              spawnBurst(state, gift.x, gift.y, '#facc15', 18);
              state.floatingTexts.push({
                x: gift.x,
                y: gift.y - 14,
                text: '🎁 +1 ❤️!',
                color: '#fde047',
                alpha: 1.2,
                vy: -58,
              });
            } else {
              state.warriors += 3;
              spawnBurst(state, gift.x, gift.y, '#facc15', 18);
              state.floatingTexts.push({
                x: gift.x,
                y: gift.y - 14,
                text: '🎁 +3 harcos!',
                color: '#fde047',
                alpha: 1.2,
                vy: -58,
              });
            }
            playLevelUpSound(soundEnabledRef.current);
            continue;
          }

          if (gift.y - gift.size / 2 > GAME_HEIGHT + 10) {
            state.gifts.splice(i, 1);
          }
        }

        // 7. Ellenségek mozgatása és ütközése a harcosokkal / alsó vonallal
        for (let i = state.enemies.length - 1; i >= 0; i--) {
          const enemy = state.enemies[i];
          enemy.y += enemy.speed * dt;
          enemy.walkPhase += dt * 8;

          const hitSquad =
            Math.abs(state.playerX - enemy.x) <= squadHalfWidth + enemy.radius &&
            Math.abs(PLAYER_BASE_Y - enemy.y) <= 20 + enemy.radius;
          const passedBottom = enemy.y - enemy.radius > PLAYER_BASE_Y + 26;

          if (hitSquad || passedBottom) {
            state.enemies.splice(i, 1);
            const lifeLoss = enemy.kind === 'boss' ? 2 : 1;
            state.lives = Math.max(0, state.lives - lifeLoss);
            spawnBurst(state, enemy.x, enemy.y, '#f43f5e', 14);
            state.floatingTexts.push({
              x: enemy.x,
              y: PLAYER_BASE_Y - 28,
              text: `-${lifeLoss} ❤️`,
              color: '#fda4af',
              alpha: 1,
              vy: -48,
            });
            playHitWarriorSound(soundEnabledRef.current);

            // Ha az utolsó Boss is átment, lépjünk tovább, hogy ne ragadjon be a pálya
            if (
              enemy.kind === 'boss' &&
              state.lives > 0 &&
              !state.enemies.some((e) => e.kind === 'boss')
            ) {
              state.level += 1;
              state.levelKills = 0;
              state.bossSpawnedForLevel = false;
            }

            if (state.lives <= 0) {
              state.phase = 'gameover';
              break;
            }
          }
        }

        // 8. Részecskék és lebegő szövegek frissítése
        for (let i = state.particles.length - 1; i >= 0; i--) {
          const p = state.particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.alpha -= p.decay * dt;
          if (p.alpha <= 0) {
            state.particles.splice(i, 1);
          }
        }

        for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
          const ft = state.floatingTexts[i];
          ft.y += ft.vy * dt;
          ft.alpha -= 1.2 * dt;
          if (ft.alpha <= 0) {
            state.floatingTexts.splice(i, 1);
          }
        }

        // HUD szinkronizálása
        setWarriorsCount(state.warriors);
        setAlliesCount(state.allies);
        setGold(state.gold);
        setWeaponLevel(state.weaponLevel);
        setArmorLevel(state.armorLevel);
        setLives(state.lives);
        setLevel(state.level);
        setLevelKills(state.levelKills);
        setScore(state.score);
        setBestScore(state.bestScore);
        if (state.phase !== 'playing') {
          setPhase(state.phase);
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        renderGame(ctx, state);
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="harcos">
      <div className="harcos__card">
        <div className="harcos__hud">
          <div className="harcos__stats">
            <span className="harcos__pill">❤️ {lives}</span>
            <span className="harcos__pill">🚩 Pálya: {level}</span>
            <span className="harcos__pill">
              👾 {score} ({Math.min(levelKills, KILLS_FOR_BOSS)}/{KILLS_FOR_BOSS})
            </span>
            <span className="harcos__pill">🛡️ {warriorsCount}</span>
            <span className="harcos__pill">🪙 {gold}</span>
          </div>
          <div className="harcos__controls-bar">
            <button
              type="button"
              className="harcos__icon-btn"
              onClick={openShop}
            >
              🛒 Bolt
            </button>
            {(phase === 'playing' || phase === 'paused') && (
              <button
                type="button"
                className="harcos__icon-btn"
                onClick={togglePause}
                aria-label={phase === 'paused' ? 'Játék folytatása' : 'Játék megállítása'}
              >
                {phase === 'paused' ? '▶️ Folytatás' : '⏸️ Szünet'}
              </button>
            )}
            <button
              type="button"
              className="harcos__icon-btn"
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-label={soundEnabled ? 'Hang kikapcsolása' : 'Hang bekapcsolása'}
            >
              {soundEnabled ? '🔊 Hang' : '🔇 Néma'}
            </button>
            <button
              type="button"
              className="harcos__icon-btn"
              onClick={toggleFullscreen}
            >
              {isFullscreen ? '🗗 Kilépés' : '⛶ Teljes'}
            </button>
          </div>
        </div>

        <div
          ref={stageWrapRef}
          className={`harcos__stage-wrap ${isFullscreen ? 'harcos__stage-wrap--fullscreen' : ''}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
        >
          <canvas
            ref={canvasRef}
            width={GAME_WIDTH}
            height={GAME_HEIGHT}
            className="harcos__canvas"
          />

          {isFullscreen && (
            <>
              <div className="harcos__fs-hud">
                <span className="harcos__fs-pill">❤️ {lives}</span>
                <span className="harcos__fs-pill">🚩 {level}. pálya</span>
                <span className="harcos__fs-pill">
                  👾 {score} ({Math.min(levelKills, KILLS_FOR_BOSS)}/{KILLS_FOR_BOSS})
                </span>
                <span className="harcos__fs-pill">🛡️ {warriorsCount}</span>
                <span className="harcos__fs-pill">🪙 {gold}</span>
              </div>
              <div className="harcos__fs-actions">
                <button
                  type="button"
                  className="harcos__fs-exit"
                  onClick={openShop}
                >
                  🛒 Bolt
                </button>
                {(phase === 'playing' || phase === 'paused') && (
                  <button
                    type="button"
                    className="harcos__fs-exit"
                    onClick={togglePause}
                  >
                    {phase === 'paused' ? '▶️' : '⏸️'}
                  </button>
                )}
                <button
                  type="button"
                  className="harcos__fs-exit"
                  onClick={toggleFullscreen}
                >
                  ✕ Bezárás
                </button>
              </div>
            </>
          )}

          {isShopOpen && (
            <div className="harcos__overlay">
              <h2 className="harcos__overlay-title">🛒 Bolt</h2>
              <p className="harcos__overlay-desc" style={{ marginBottom: 8 }}>
                Aranyad: <strong>🪙 {gold}</strong>
              </p>
              <div className="harcos__shop-list">
                <div className="harcos__shop-item">
                  <div className="harcos__shop-info">
                    <span className="harcos__shop-name">
                      ⚔️ Új fegyver ({weaponLevel}/3)
                    </span>
                    <span className="harcos__shop-sub">
                      Erősebb lövések és bunkósbotok
                    </span>
                  </div>
                  <button
                    type="button"
                    className="harcos__shop-buy"
                    disabled={weaponLevel >= 3 || gold < weaponCost}
                    onClick={buyWeapon}
                  >
                    {weaponLevel >= 3 ? 'Max' : `🪙 ${weaponCost}`}
                  </button>
                </div>

                <div className="harcos__shop-item">
                  <div className="harcos__shop-info">
                    <span className="harcos__shop-name">
                      🛡️ Páncél ({armorLevel}/3)
                    </span>
                    <span className="harcos__shop-sub">
                      Jobb páncélzat +3 ❤️ élet
                    </span>
                  </div>
                  <button
                    type="button"
                    className="harcos__shop-buy"
                    disabled={armorLevel >= 3 || gold < armorCost}
                    onClick={buyArmor}
                  >
                    {armorLevel >= 3 ? 'Max' : `🪙 ${armorCost}`}
                  </button>
                </div>

                <div className="harcos__shop-item">
                  <div className="harcos__shop-info">
                    <span className="harcos__shop-name">
                      👹 Bunkósbotos szörny ({alliesCount})
                    </span>
                    <span className="harcos__shop-sub">
                      Veled harcol és bunkósbottal támad!
                    </span>
                  </div>
                  <button
                    type="button"
                    className="harcos__shop-buy"
                    disabled={gold < allyCost}
                    onClick={buyAlly}
                  >
                    🪙 {allyCost}
                  </button>
                </div>
              </div>
              <button
                type="button"
                className="harcos__primary-btn"
                onClick={closeShop}
              >
                Vissza a játékba
              </button>
            </div>
          )}

          {phase === 'paused' && !isShopOpen && (
            <div className="harcos__overlay">
              <h2 className="harcos__overlay-title">⏸️ Szünet</h2>
              <p className="harcos__overlay-desc">
                A játék meg van állítva. Nyomd meg a gombot a folytatáshoz!
              </p>
              <button
                type="button"
                className="harcos__primary-btn"
                onClick={togglePause}
              >
                ▶️ Folytatás
              </button>
            </div>
          )}

          {phase === 'ready' && (
            <div className="harcos__overlay">
              <h2 className="harcos__overlay-title">⚔️ Harcosok</h2>
              <p className="harcos__overlay-desc">
                Húzd az ujjad jobbra-balra a képernyő alján! Gyűjts <strong>+1</strong>{' '}
                harcosokat a bal oldali csőből! <strong>10 életed</strong> van — 50
                szétlőtt szörny után jön a <strong>Nagy Boss</strong> és a következő pálya!
              </p>
              <button
                type="button"
                className="harcos__primary-btn"
                onClick={startGame}
              >
                Játék indítása
              </button>
            </div>
          )}

          {phase === 'gameover' && (
            <div className="harcos__overlay">
              <h2 className="harcos__overlay-title">Vége a csatának!</h2>
              <p className="harcos__overlay-desc">
                Legyőzött ellenségek: <strong>{score}</strong>
                <br />
                Legjobb eredmény: <strong>{bestScore}</strong>
              </p>
              <button
                type="button"
                className="harcos__primary-btn"
                onClick={startGame}
              >
                Újra játszom
              </button>
            </div>
          )}
        </div>

        <p className="harcos__hint">
          Tipp: Ujj érintéssel (húzással) vagy a ⬅️ ➡️ nyilakkal tudsz mozogni.
        </p>
      </div>
    </div>
  );
}

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { HouseInterior } from './HouseInterior';
import { renderFullWorldMap, renderMinimap, renderTransformersWorld, type Camera } from './renderer';
import { tfSounds } from './soundEffects';
import { PLANET_LIST, type PlanetId } from './spaceWorlds';
import {
  ALT_MODE_INFO,
  FACTION_INFO,
  PRESET_TRANSFORMERS,
  loadCustomTransformers,
  saveCustomTransformers,
} from './transformersCatalog';
import type {
  AltModeKind,
  Faction,
  TransformerHouse,
  TransformerSpec,
  TransformersWorld,
} from './types';
import { createInitialWorld, isPointInRiver } from './worldGen';
import './TransformersApp.css';

interface HudState {
  mode: 'robot' | 'alt' | 'human';
  speedKmh: number;
  boostEnergy: number;
  energonCount: number;
  animalsGreeted: number;
  score: number;
  lives: number;
  maxLives: number;
  isHiding: boolean;
  shieldActive: boolean;
  zone: string;
  isNight: boolean;
  currentPlanet: PlanetId;
  hasJetpack: boolean;
  nearRocket: boolean;
}

type SelectorTab = 'all' | Faction | 'custom' | 'create';

function getZoneLabel(x: number, y: number, world: TransformersWorld): string {
  if (world.currentPlanet !== 'earth') {
    return world.spaceWorlds[world.currentPlanet]?.name ?? '🌌 Űr';
  }
  if (world.player.isSwimming) {
    return '🏊 Úszás a folyóban';
  }
  const eb = world.evilBase;
  if (
    x >= eb.meadowX &&
    x <= eb.meadowX + eb.meadowW &&
    y >= eb.meadowY &&
    y <= eb.meadowY + eb.meadowH
  ) {
    return '☠️ Nagy Rét · Gonosz Bázis';
  }
  const pk = world.parkRect;
  if (x >= pk.x && x <= pk.x + pk.w && y >= pk.y && y <= pk.y + pk.h) {
    return '🌳 Városi Park';
  }
  for (const b of world.bridges) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      return '🌉 Híd a folyó felett';
    }
  }
  if (x < world.cityEndX) return '🏙️ Kiber-város';
  if (x < world.riverCenterX + 180) return '🌊 Folyópart';
  return '🌲 Ősi Nagy Erdő';
}

function resolveCircleRect(
  px: number,
  py: number,
  r: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): { x: number; y: number } {
  const closestX = Math.max(rx, Math.min(px, rx + rw));
  const closestY = Math.max(ry, Math.min(py, ry + rh));
  const dx = px - closestX;
  const dy = py - closestY;
  const distSq = dx * dx + dy * dy;
  if (distSq < r * r && distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    const overlap = r - dist;
    return { x: px + (dx / dist) * overlap, y: py + (dy / dist) * overlap };
  }
  return { x: px, y: py };
}

function isNearCover(x: number, y: number, world: TransformersWorld, maxDist = 74): boolean {
  for (const r of world.rocks) {
    if (Math.hypot(x - r.x, y - r.y) <= r.radius + maxDist * 0.55) return true;
  }
  for (const t of world.trees) {
    if (t.kind === 'bush') continue;
    if (Math.hypot(x - t.x, y - t.y) <= t.radius + maxDist * 0.45) return true;
  }
  return false;
}

function isLineBlockedByCover(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  world: TransformersWorld,
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1) return false;

  const checkCircle = (cx: number, cy: number, r: number) => {
    const t = Math.max(0, Math.min(1, ((cx - x1) * dx + (cy - y1) * dy) / lenSq));
    const projX = x1 + t * dx;
    const projY = y1 + t * dy;
    return Math.hypot(cx - projX, cy - projY) < r;
  };

  for (const r of world.rocks) {
    if (checkCircle(r.x, r.y, r.radius)) return true;
  }
  for (const t of world.trees) {
    if (t.kind === 'bush') continue;
    if (checkCircle(t.x, t.y, t.radius * 0.45)) return true;
  }
  for (const wall of world.evilBase.walls) {
    const steps = 10;
    for (let s = 1; s < steps; s++) {
      const px = x1 + (dx * s) / steps;
      const py = y1 + (dy * s) / steps;
      if (px >= wall.x && px <= wall.x + wall.w && py >= wall.y && py <= wall.y + wall.h) {
        return true;
      }
    }
  }
  return false;
}

export function TransformersApp() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const worldRef = useRef<TransformersWorld>(createInitialWorld(2026));
  const keysRef = useRef<Set<string>>(new Set());
  const boostTouchRef = useRef(false);
  const shootTouchRef = useRef(false);
  const moveTargetRef = useRef<{ x: number; y: number } | null>(null);
  const pointerMoveActiveRef = useRef(false);

  const [customList, setCustomList] = useState<TransformerSpec[]>(() => loadCustomTransformers());
  const [selectedSpec, setSelectedSpec] = useState<TransformerSpec>(PRESET_TRANSFORMERS[0]);
  const specRef = useRef<TransformerSpec>(selectedSpec);
  specRef.current = selectedSpec;

  const [showSelector, setShowSelector] = useState(true);
  const [showMap, setShowMap] = useState(false);
  const [showPlanetPicker, setShowPlanetPicker] = useState(false);
  const [activeHouse, setActiveHouse] = useState<TransformerHouse | null>(null);
  const houseCooldownRef = useRef(0);
  const [selectorTab, setSelectorTab] = useState<SelectorTab>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Custom Transformer creator state
  const [customName, setCustomName] = useState('');
  const [customFaction, setCustomFaction] = useState<Faction>('autobot');
  const [customAltMode, setCustomAltMode] = useState<AltModeKind>('sportscar');
  const [customPrimary, setCustomPrimary] = useState('#ef4444');
  const [customSecondary, setCustomSecondary] = useState('#3b82f6');
  const [customAccent, setCustomAccent] = useState('#38bdf8');

  const [muted, setMuted] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const isRunningRef = useRef(false);
  isRunningRef.current = isRunning;
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hud, setHud] = useState<HudState>({
    mode: 'robot',
    speedKmh: 0,
    boostEnergy: 100,
    energonCount: 0,
    animalsGreeted: 0,
    score: 0,
    lives: 5,
    maxLives: 5,
    isHiding: false,
    shieldActive: false,
    zone: '🏙️ Kiber-város',
    isNight: false,
    currentPlanet: 'earth',
    hasJetpack: false,
    nearRocket: false,
  });

  const allTransformers = useMemo(
    () => [...customList, ...PRESET_TRANSFORMERS],
    [customList],
  );

  const filteredTransformers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTransformers.filter((t) => {
      if (selectorTab === 'custom' && !t.isCustom) return false;
      if (
        selectorTab !== 'all' &&
        selectorTab !== 'custom' &&
        selectorTab !== 'create' &&
        t.faction !== selectorTab
      ) {
        return false;
      }
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.hungarianTitle.toLowerCase().includes(q) ||
        ALT_MODE_INFO[t.altMode].label.toLowerCase().includes(q)
      );
    });
  }, [allTransformers, selectorTab, searchQuery]);

  const spawnBurst = useCallback((x: number, y: number, color: string, count = 16) => {
    const w = worldRef.current;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 60 + Math.random() * 140;
      w.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        size: 3 + Math.random() * 4,
        color,
      });
    }
  }, []);

  const triggerTransform = useCallback(() => {
    const w = worldRef.current;
    const pl = w.player;
    if (pl.mode === 'human') {
      pl.mode = 'robot';
      pl.transformProgress = 0;
      pl.transformDir = 0;
      tfSounds.playTransform(false);
      spawnBurst(pl.x, pl.y, specRef.current.accentColor, 18);
      w.floatingTexts.push({
        x: pl.x,
        y: pl.y - 34,
        text: '🤖 Robot mód!',
        color: '#38bdf8',
        life: 1.1,
        maxLife: 1.1,
      });
      return;
    }
    const toAlt = pl.mode === 'robot';
    if (toAlt && !specRef.current.canFly && isPointInRiver(pl.x, pl.y, w.bridges)) {
      w.floatingTexts.push({
        x: pl.x,
        y: pl.y - 34,
        text: '🌊 A vízben csak robotként!',
        color: '#38bdf8',
        life: 1.1,
        maxLife: 1.1,
      });
      return;
    }
    pl.mode = toAlt ? 'alt' : 'robot';
    pl.transformDir = toAlt ? 1 : -1;
    tfSounds.playTransform(toAlt);
    spawnBurst(pl.x, pl.y, specRef.current.accentColor, 20);
    w.floatingTexts.push({
      x: pl.x,
      y: pl.y - 34,
      text: toAlt
        ? `${ALT_MODE_INFO[specRef.current.altMode].icon} ${ALT_MODE_INFO[specRef.current.altMode].label}!`
        : '🤖 Robot mód!',
      color: '#38bdf8',
      life: 1.1,
      maxLife: 1.1,
    });
  }, [spawnBurst]);

  const triggerHumanToggle = useCallback(() => {
    const w = worldRef.current;
    const pl = w.player;
    const toHuman = pl.mode !== 'human';
    pl.mode = toHuman ? 'human' : 'robot';
    pl.transformProgress = 0;
    pl.transformDir = 0;
    tfSounds.playTransform(toHuman);
    spawnBurst(pl.x, pl.y, toHuman ? '#fde047' : specRef.current.accentColor, 16);
    w.floatingTexts.push({
      x: pl.x,
      y: pl.y - 34,
      text: toHuman ? '🕵️ Titkos Ügynök mód!' : '🤖 Robot mód!',
      color: '#fde047',
      life: 1.1,
      maxLife: 1.1,
    });
  }, [spawnBurst]);

  const triggerSpecial = useCallback(() => {
    const w = worldRef.current;
    const pl = w.player;
    if (pl.mode === 'human') return;
    if (pl.specialCooldown > 0) return;
    pl.specialCooldown = 0.22;

    const spec = specRef.current;
    const isBeast = spec.altMode === 'trex' || spec.altMode === 'wolf';
    if (isBeast) tfSounds.playRoar();
    else tfSounds.playLaser();

    const speed = 820;
    w.projectiles.push({
      x: pl.x + Math.cos(pl.angle) * 26,
      y: pl.y + Math.sin(pl.angle) * 26,
      vx: Math.cos(pl.angle) * speed,
      vy: Math.sin(pl.angle) * speed,
      life: 1.2,
      color: isBeast ? '#f97316' : spec.accentColor,
      radius: isBeast ? 10 : 7,
      kind: isBeast ? 'flame' : 'laser',
      damage: 1,
    });
  }, []);

  const triggerSuperFiveShot = useCallback(() => {
    const w = worldRef.current;
    const pl = w.player;
    if (pl.mode === 'human') return;
    if (pl.specialCooldown > 0) return;
    pl.specialCooldown = 0.42;
    tfSounds.playLaser();

    const speed = 780;
    for (let i = 0; i < 50; i++) {
      const ang = pl.angle + (Math.PI * 2 * i) / 50;
      w.projectiles.push({
        x: pl.x + Math.cos(ang) * 26,
        y: pl.y + Math.sin(ang) * 26,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        life: 1.25,
        color: '#facc15',
        radius: 10,
        kind: 'laser',
        damage: 2,
      });
    }
    spawnBurst(pl.x, pl.y, '#facc15', 14);
  }, [spawnBurst]);

  const triggerShield = useCallback(() => {
    const w = worldRef.current;
    const pl = w.player;
    pl.shieldTimer = 5.0;
    tfSounds.playEnergon();
    spawnBurst(pl.x, pl.y, '#38bdf8', 16);
    w.floatingTexts.push({
      x: pl.x,
      y: pl.y - 36,
      text: '🛡️ Pajzs aktív!',
      color: '#38bdf8',
      life: 1.0,
      maxLife: 1.0,
    });
  }, [spawnBurst]);

  const triggerHornOrGreet = useCallback(() => {
    const w = worldRef.current;
    const pl = w.player;
    tfSounds.playHorn();
    let greetedNow = 0;
    for (const a of w.animals) {
      if (Math.hypot(a.x - pl.x, a.y - pl.y) < 180) {
        greetedNow++;
        w.floatingTexts.push({
          x: a.x,
          y: a.y - 20,
          text: '💚',
          color: '#4ade80',
          life: 1.0,
          maxLife: 1.0,
        });
      }
    }
    if (greetedNow > 0) {
      pl.animalsGreeted += greetedNow;
    } else {
      w.floatingTexts.push({
        x: pl.x,
        y: pl.y - 30,
        text: '📣 Tü-tű!',
        color: '#fde047',
        life: 0.8,
        maxLife: 0.8,
      });
    }
  }, []);

  const triggerJump = useCallback(() => {
    const w = worldRef.current;
    const pl = w.player;
    if (pl.jumpZ > 2 || pl.isFlying) return;
    pl.jumpVz = w.currentPlanet !== 'earth' || pl.hasJetpack ? 340 : 260;
    tfSounds.playJump();
    spawnBurst(pl.x, pl.y, pl.hasJetpack ? '#fb923c' : '#e2e8f0', 10);
  }, [spawnBurst]);

  const launchToMoon = useCallback(() => {
    const w = worldRef.current;
    const pl = w.player;
    w.currentPlanet = 'moon';
    w.projectiles = [];
    moveTargetRef.current = null;
    pl.x = 1300;
    pl.y = 1350;
    pl.vx = 0;
    pl.vy = 0;
    pl.isHiding = false;
    pl.isSwimming = false;
    tfSounds.playRocketLaunch();
    spawnBurst(pl.x, pl.y, '#f97316', 28);
    w.floatingTexts.push({
      x: pl.x,
      y: pl.y - 38,
      text: '🚀 Megérkeztél a Holdra! Csatold fel a Jetpacket!',
      color: '#fde047',
      life: 2.2,
      maxLife: 2.2,
    });
  }, [spawnBurst]);

  const equipJetpack = useCallback(() => {
    const w = worldRef.current;
    const pl = w.player;
    pl.hasJetpack = true;
    tfSounds.playJetpackEquip();
    spawnBurst(pl.x, pl.y, '#38bdf8', 24);
    spawnBurst(pl.x, pl.y, '#f97316', 16);
    w.floatingTexts.push({
      x: pl.x,
      y: pl.y - 38,
      text: '🎒 Jetpack felcsatolva! Irány a többi bolygó!',
      color: '#38bdf8',
      life: 2.2,
      maxLife: 2.2,
    });
  }, [spawnBurst]);

  const travelToPlanet = useCallback(
    (planetId: PlanetId) => {
      const w = worldRef.current;
      const pl = w.player;
      w.currentPlanet = planetId;
      w.projectiles = [];
      moveTargetRef.current = null;
      if (planetId === 'earth') {
        pl.x = w.earthRocket.x + 90;
        pl.y = w.earthRocket.y + 40;
      } else {
        pl.x = 1300;
        pl.y = 1350;
      }
      pl.vx = 0;
      pl.vy = 0;
      pl.isHiding = false;
      pl.isSwimming = false;
      setShowPlanetPicker(false);
      tfSounds.playRocketLaunch();
      spawnBurst(pl.x, pl.y, '#fb923c', 26);
      const label =
        planetId === 'earth'
          ? '🌍 Visszaérkeztél a Földre!'
          : `${w.spaceWorlds[planetId].name} — Fedezd fel!`;
      w.floatingTexts.push({
        x: pl.x,
        y: pl.y - 38,
        text: label,
        color: '#fde047',
        life: 2.0,
        maxLife: 2.0,
      });
    },
    [spawnBurst],
  );

  const handleRespawn = useCallback(() => {
    const w = worldRef.current;
    const pl = w.player;
    pl.lives = pl.maxLives;
    pl.invulnTimer = 2.0;
    pl.isHiding = false;
    pl.x = 2350;
    pl.y = 3050;
    pl.vx = 0;
    pl.vy = 0;
    w.projectiles = [];
    spawnBurst(pl.x, pl.y, '#38bdf8', 24);
  }, [spawnBurst]);

  const handleSelectTransformer = (spec: TransformerSpec) => {
    setSelectedSpec(spec);
    setShowSelector(false);
    const pl = worldRef.current.player;
    spawnBurst(pl.x, pl.y, spec.primaryColor, 24);
    worldRef.current.floatingTexts.push({
      x: pl.x,
      y: pl.y - 36,
      text: `${spec.name}: "${spec.quote}"`,
      color: '#fde047',
      life: 2.0,
      maxLife: 2.0,
    });
  };

  const handleCreateCustom = () => {
    const trimmed = customName.trim() || 'Egyedi Transformer';
    const altInfo = ALT_MODE_INFO[customAltMode];
    const newBot: TransformerSpec = {
      id: `custom-${Date.now()}`,
      name: trimmed,
      hungarianTitle: `Saját ${FACTION_INFO[customFaction].label} (${altInfo.label})`,
      faction: customFaction,
      altMode: customAltMode,
      primaryColor: customPrimary,
      secondaryColor: customSecondary,
      accentColor: customAccent,
      robotScale: altInfo.defaultScale,
      robotSpeed: 240,
      altSpeed: altInfo.defaultSpeed,
      canFly: altInfo.canFly,
      specialName: 'Szuper Energon',
      quote: 'Készen állok!',
      isCustom: true,
    };
    const next = [newBot, ...customList];
    setCustomList(next);
    saveCustomTransformers(next);
    setCustomName('');
    handleSelectTransformer(newBot);
  };

  const toggleMute = () => {
    const next = !muted;
    tfSounds.muted = next;
    setMuted(next);
  };

  const toggleDayNight = () => {
    const w = worldRef.current;
    w.timeOfDay = w.timeOfDay > 0.5 && w.timeOfDay < 0.9 ? 0.25 : 0.75;
  };

  const toggleFullscreen = () => {
    const el = rootRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Keyboard listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' && !showSelector) {
        e.preventDefault();
        setShowMap((prev) => !prev);
        return;
      }
      if (showSelector || showMap || activeHouse || worldRef.current.player.lives <= 0) return;
      keysRef.current.add(e.code);
      if (e.code === 'Space' || e.code === 'KeyT') {
        e.preventDefault();
        triggerTransform();
      } else if (e.code === 'KeyH') {
        e.preventDefault();
        triggerHumanToggle();
      } else if (e.code === 'KeyJ' || e.code === 'KeyQ') {
        e.preventDefault();
        triggerJump();
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        triggerSpecial();
      } else if (e.code === 'KeyX') {
        e.preventDefault();
        triggerSuperFiveShot();
      } else if (e.code === 'KeyV') {
        e.preventDefault();
        triggerShield();
      } else if (e.code === 'KeyE') {
        e.preventDefault();
        triggerHornOrGreet();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    showSelector,
    showMap,
    activeHouse,
    triggerTransform,
    triggerHumanToggle,
    triggerJump,
    triggerSpecial,
    triggerSuperFiveShot,
    triggerShield,
    triggerHornOrGreet,
  ]);

  // Main game loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const world = worldRef.current;
      const spec = specRef.current;
      const pl = world.player;

      world.elapsed += dt;
      if (world.autoDayNight) {
        world.timeOfDay = (world.timeOfDay + dt * 0.0045) % 1;
      }

      // Transform animation
      if (pl.transformDir !== 0) {
        pl.transformProgress += pl.transformDir * dt * 3.4;
        if (pl.transformProgress >= 1) {
          pl.transformProgress = 1;
          pl.transformDir = 0;
        } else if (pl.transformProgress <= 0) {
          pl.transformProgress = 0;
          pl.transformDir = 0;
        }
      }

      pl.isFlying = spec.canFly && pl.mode === 'alt';
      const targetAlt = pl.isFlying ? 1 : 0;
      pl.altitude += (targetAlt - pl.altitude) * Math.min(1, dt * 6);

      // Jump physics
      if (pl.jumpZ > 0 || pl.jumpVz > 0) {
        pl.jumpZ += pl.jumpVz * dt;
        pl.jumpVz -= 680 * dt;
        if (pl.jumpZ <= 0) {
          pl.jumpZ = 0;
          pl.jumpVz = 0;
          spawnBurst(pl.x, pl.y, '#cbd5e1', 6);
        }
      }

      if (pl.specialCooldown > 0) pl.specialCooldown = Math.max(0, pl.specialCooldown - dt);
      if (pl.invulnTimer > 0) pl.invulnTimer = Math.max(0, pl.invulnTimer - dt);
      if (pl.shieldTimer > 0) pl.shieldTimer = Math.max(0, pl.shieldTimer - dt);
      if (houseCooldownRef.current > 0) houseCooldownRef.current = Math.max(0, houseCooldownRef.current - dt);

      // Continuous shooting while holding F, mouse, or touch attack button
      if (
        !showSelector &&
        !showMap &&
        !activeHouse &&
        pl.lives > 0 &&
        (keysRef.current.has('KeyF') || shootTouchRef.current)
      ) {
        triggerSpecial();
      }

      // Movement input (keyboard or tap/drag-to-move target)
      let ix = 0;
      let iy = 0;
      const keys = keysRef.current;
      if (!showSelector && !showMap && !activeHouse && pl.lives > 0) {
        if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
        if (ix !== 0 || iy !== 0) {
          moveTargetRef.current = null;
        } else if (moveTargetRef.current) {
          const tdx = moveTargetRef.current.x - pl.x;
          const tdy = moveTargetRef.current.y - pl.y;
          const tdist = Math.hypot(tdx, tdy);
          if (tdist > 14) {
            ix = tdx / tdist;
            iy = tdy / tdist;
          } else {
            moveTargetRef.current = null;
          }
        }
      }

      const mag = Math.hypot(ix, iy);
      if (mag > 1) {
        ix /= mag;
        iy /= mag;
      }

      const wantsBoost =
        (keys.has('ShiftLeft') || keys.has('ShiftRight') || boostTouchRef.current) && mag > 0.1;
      if (wantsBoost && pl.boostEnergy > 2) {
        pl.isBoosting = true;
        pl.boostEnergy = Math.max(0, pl.boostEnergy - dt * 28);
      } else {
        pl.isBoosting = false;
        pl.boostEnergy = Math.min(100, pl.boostEnergy + dt * 16);
      }

      const baseSpeed =
        pl.mode === 'human' ? 210 : pl.mode === 'robot' ? spec.robotSpeed : spec.altSpeed;
      const swimMul = pl.isSwimming ? 0.72 : 1;
      const runMul = isRunningRef.current ? 1.55 : 1;
      const maxSpeed = baseSpeed * swimMul * runMul * (pl.isBoosting ? 1.55 : 1);

      const targetVx = ix * maxSpeed;
      const targetVy = iy * maxSpeed;
      const accel = pl.mode === 'alt' ? 7.5 : 12;
      pl.vx += (targetVx - pl.vx) * Math.min(1, dt * accel);
      pl.vy += (targetVy - pl.vy) * Math.min(1, dt * accel);

      let nextX = pl.x + pl.vx * dt;
      let nextY = pl.y + pl.vy * dt;

      const speed = Math.hypot(pl.vx, pl.vy);
      if (speed > 15) {
        const targetAngle = Math.atan2(pl.vy, pl.vx);
        let diff = targetAngle - pl.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        pl.angle += diff * Math.min(1, dt * 12);
        pl.walkPhase += dt * (speed / 120);
      }

      // World bounds
      const activeW =
        world.currentPlanet === 'earth'
          ? world.width
          : world.spaceWorlds[world.currentPlanet].width;
      const activeH =
        world.currentPlanet === 'earth'
          ? world.height
          : world.spaceWorlds[world.currentPlanet].height;
      nextX = Math.max(40, Math.min(activeW - 40, nextX));
      nextY = Math.max(40, Math.min(activeH - 40, nextY));

      // Ground collisions (only on Earth & skipped if flying!)
      if (world.currentPlanet === 'earth' && !pl.isFlying) {
        const pRad = 18 * spec.robotScale;
        for (const b of world.buildings) {
          if (Math.abs(b.x + b.w / 2 - nextX) > b.w + 40 || Math.abs(b.y + b.h / 2 - nextY) > b.h + 40) {
            continue;
          }
          const res = resolveCircleRect(nextX, nextY, pRad, b.x, b.y, b.w, b.h);
          nextX = res.x;
          nextY = res.y;
        }
        for (const t of world.trees) {
          if (t.kind === 'bush') continue;
          const trunkR = t.radius * 0.28 + pRad * 0.7;
          const dx = nextX - t.x;
          const dy = nextY - t.y;
          const d = Math.hypot(dx, dy);
          if (d < trunkR && d > 0.001) {
            nextX = t.x + (dx / d) * trunkR;
            nextY = t.y + (dy / d) * trunkR;
          }
        }
        for (const r of world.rocks) {
          const rockR = r.radius + pRad * 0.7;
          const dx = nextX - r.x;
          const dy = nextY - r.y;
          const d = Math.hypot(dx, dy);
          if (d < rockR && d > 0.001) {
            nextX = r.x + (dx / d) * rockR;
            nextY = r.y + (dy / d) * rockR;
          }
        }
        // Palace walls can be passed through (only rocks, trees, and city buildings block you!)
        if (pl.mode === 'alt' && isPointInRiver(nextX, nextY, world.bridges)) {
          // Ground vehicles cannot enter the river (use bridges or transform to robot!)
          nextX = pl.x;
          nextY = pl.y;
        }
      }

      pl.x = nextX;
      pl.y = nextY;

      if (world.currentPlanet !== 'earth') {
        const planet = world.spaceWorlds[world.currentPlanet];
        pl.isHiding = false;
        pl.isSwimming = false;

        // Collect crystals on the planet
        for (const cr of planet.crystals) {
          if (cr.collected) {
            cr.respawnTimer -= dt;
            if (cr.respawnTimer <= 0) cr.collected = false;
            continue;
          }
          if (Math.hypot(pl.x - cr.x, pl.y - cr.y) < 34) {
            cr.collected = true;
            cr.respawnTimer = 18;
            pl.energonCount += 1;
            pl.score += 5;
            tfSounds.playEnergon();
            spawnBurst(cr.x, cr.y, cr.color, 14);
            world.floatingTexts.push({
              x: cr.x,
              y: cr.y - 24,
              text: `${cr.emoji} +5 pont!`,
              color: '#fde047',
              life: 1.1,
              maxLife: 1.1,
            });
          }
        }

        // Space creatures wandering
        for (const cr of planet.creatures) {
          if (cr.hitCooldown && cr.hitCooldown > 0) cr.hitCooldown -= dt;
          if (cr.funnyTimer && cr.funnyTimer > 0) cr.funnyTimer = Math.max(0, cr.funnyTimer - dt);
          cr.timer -= dt;
          if (cr.timer <= 0) {
            cr.timer = 1.5 + Math.random() * 2.5;
            const ang = Math.random() * Math.PI * 2;
            cr.vx = Math.cos(ang) * 48;
            cr.vy = Math.sin(ang) * 48;
          }
          cr.x += cr.vx * dt;
          cr.y += cr.vy * dt;
          if (cr.x < 120 || cr.x > planet.width - 120) cr.vx = -cr.vx;
          if (cr.y < 120 || cr.y > planet.height - 120) cr.vy = -cr.vy;
        }

        // Projectiles on space planet
        for (let i = world.projectiles.length - 1; i >= 0; i--) {
          const p = world.projectiles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
          if (p.life <= 0) {
            world.projectiles.splice(i, 1);
            continue;
          }
          let hit = false;
          for (const cr of planet.creatures) {
            if (Math.hypot(p.x - cr.x, p.y - cr.y) < 26) {
              hit = true;
              if ((cr.hitCooldown ?? 0) <= 0) {
                const spaceFunny = [
                  '🛸 Szuper űrcsiklandozás! 😆',
                  '✨ Lebegek a súlytalanságban! 🤪',
                  '🚀 Hoppá, űrugrás! 🦘',
                  '😂 Ez kozmikus volt! 🌟',
                ];
                cr.funnyTimer = 1.8;
                cr.hitCooldown = 0.25;
                pl.score += 1;
                tfSounds.playBoing();
                spawnBurst(cr.x, cr.y, '#fde047', 12);
                world.floatingTexts.push({
                  x: cr.x,
                  y: cr.y - 28,
                  text: spaceFunny[Math.floor(Math.random() * spaceFunny.length)],
                  color: '#fde047',
                  life: 1.3,
                  maxLife: 1.3,
                });
              }
              break;
            }
          }
          if (hit) world.projectiles.splice(i, 1);
        }
      } else {
        // Entering Transformer Houses (ONLY in Human / Agent mode!)
      if (!activeHouse && houseCooldownRef.current <= 0) {
        for (const th of world.transformerHouses) {
          const doorX = th.x + th.w / 2;
          const doorY = th.y + th.h + 10;
          if (Math.hypot(pl.x - doorX, pl.y - doorY) < 34) {
            if (pl.mode === 'human') {
              houseCooldownRef.current = 1.5;
              pl.vx = 0;
              pl.vy = 0;
              setActiveHouse(th);
            } else {
              houseCooldownRef.current = 1.6;
              world.floatingTexts.push({
                x: pl.x,
                y: pl.y - 34,
                text: '🕵️ Csak emberként léphetsz be a házba!',
                color: '#fde047',
                life: 1.3,
                maxLife: 1.3,
              });
            }
            break;
          }
        }
      }
      // Automatically hidden when tucked next to/behind a rock or tree!
      pl.isHiding = !pl.isFlying && isNearCover(pl.x, pl.y, world, 64);
      pl.isSwimming =
        pl.mode !== 'alt' &&
        !pl.isFlying &&
        pl.jumpZ <= 2 &&
        isPointInRiver(pl.x, pl.y, world.bridges);

      if (pl.isSwimming && speed > 25 && Math.random() < 0.28) {
        world.particles.push({
          x: pl.x + (Math.random() - 0.5) * 18,
          y: pl.y + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 35,
          vy: (Math.random() - 0.5) * 35,
          life: 0.4,
          maxLife: 0.4,
          size: 3 + Math.random() * 2.5,
          color: '#bae6fd',
        });
      }

      // Collect Energon Crystals
      for (const e of world.energon) {
        if (e.collected) {
          e.respawnTimer -= dt;
          if (e.respawnTimer <= 0) e.collected = false;
          continue;
        }
        if (Math.hypot(e.x - pl.x, e.y - pl.y) < 36) {
          e.collected = true;
          e.respawnTimer = 45;
          pl.energonCount += e.value;
          pl.boostEnergy = 100;
          pl.lives = Math.min(pl.maxLives, pl.lives + 0.5);
          tfSounds.playEnergon();
          spawnBurst(e.x, e.y, '#22d3ee', 14);
          world.floatingTexts.push({
            x: e.x,
            y: e.y - 18,
            text: '+1 💎 (+½ ❤️)',
            color: '#22d3ee',
            life: 1.0,
            maxLife: 1.0,
          });
        }
      }

      // Traffic cars update
      for (const c of world.traffic) {
        if (c.hitCooldown && c.hitCooldown > 0) c.hitCooldown -= dt;
        if (c.spinTimer && c.spinTimer > 0) {
          c.spinTimer = Math.max(0, c.spinTimer - dt);
          continue;
        }
        if (c.axis === 'h') {
          c.x += c.dir * c.speed * dt;
          if (c.x > world.cityEndX) c.x = 140;
          if (c.x < 140) c.x = world.cityEndX;
        } else {
          c.y += c.dir * c.speed * dt;
          if (c.y > world.height - 140) c.y = 140;
          if (c.y < 140) c.y = world.height - 140;
        }
      }

      // Bouncing street poops update & shooting
      for (const poop of world.streetPoops) {
        if (poop.hp <= 0) {
          poop.respawnTimer -= dt;
          if (poop.respawnTimer <= 0) {
            poop.hp = poop.maxHp;
          }
          continue;
        }
        poop.hopPhase += poop.hopSpeed * dt;
        poop.x += poop.vx * dt;
        poop.y += poop.vy * dt;
        if (poop.x < 160 || poop.x > world.cityEndX - 120) {
          poop.vx = -poop.vx;
          poop.x = Math.max(160, Math.min(world.cityEndX - 120, poop.x));
        }
        if (poop.y < 160 || poop.y > world.height - 160) {
          poop.vy = -poop.vy;
          poop.y = Math.max(160, Math.min(world.height - 160, poop.y));
        }
        poop.shootCooldown -= dt;
        if (poop.shootCooldown <= 0) {
          const distToPlayer = Math.hypot(pl.x - poop.x, pl.y - poop.y);
          if (!pl.isHiding && distToPlayer < 380) {
            const aim = Math.atan2(pl.y - poop.y, pl.x - poop.x);
            world.projectiles.push({
              x: poop.x + Math.cos(aim) * 16,
              y: poop.y + Math.sin(aim) * 16,
              vx: Math.cos(aim) * 260,
              vy: Math.sin(aim) * 260,
              life: 1.6,
              color: '#a16207',
              radius: 7,
              kind: 'sonic',
              fromEvil: true,
              damage: 1,
            });
            poop.shootCooldown = 2.2 + Math.random() * 1.4;
          } else {
            poop.shootCooldown = 0.6;
          }
        }
      }

      // Animals AI
      for (const a of world.animals) {
        a.animPhase += dt;
        if (a.fleeCooldown > 0) a.fleeCooldown -= dt;

        if (a.kind === 'bird') {
          a.x += Math.cos(a.angle) * a.speed * dt;
          a.y += Math.sin(a.angle) * a.speed * dt;
          a.stateTimer -= dt;
          if (a.stateTimer <= 0) {
            a.angle += (Math.random() - 0.5) * 1.4;
            a.stateTimer = 2 + Math.random() * 3;
          }
          if (a.x < 100 || a.x > world.width - 100 || a.y < 100 || a.y > world.height - 100) {
            a.angle = Math.atan2(world.height / 2 - a.y, world.width / 2 - a.x);
          }
          continue;
        }

        if (a.kind === 'fish') {
          a.y += Math.sin(a.angle) * a.speed * dt;
          a.x += Math.cos(a.angle) * a.speed * 0.4 * dt;
          a.stateTimer -= dt;
          if (a.stateTimer <= 0) {
            a.angle += (Math.random() - 0.5) * 2;
            a.stateTimer = 1.5 + Math.random() * 2.5;
          }
          if (a.y < 150 || a.y > world.height - 150) a.angle = -a.angle;
          continue;
        }

        // Land animals react gently to loud boost/transform nearby
        const distToPlayer = Math.hypot(a.x - pl.x, a.y - pl.y);
        if (distToPlayer < 130 && (pl.isBoosting || pl.transformDir !== 0) && a.fleeCooldown <= 0) {
          a.state = 'flee';
          a.stateTimer = 2.0;
          a.fleeCooldown = 3.0;
          a.angle = Math.atan2(a.y - pl.y, a.x - pl.x);
        }

        a.stateTimer -= dt;
        if (a.stateTimer <= 0) {
          if (a.state === 'flee' || a.state === 'wander') {
            a.state = Math.random() < 0.45 ? 'idle' : 'wander';
            a.stateTimer = 1.5 + Math.random() * 3.5;
            if (a.state === 'wander') {
              const homeDist = Math.hypot(a.x - a.homeX, a.y - a.homeY);
              a.angle =
                homeDist > 420
                  ? Math.atan2(a.homeY - a.y, a.homeX - a.x)
                  : Math.random() * Math.PI * 2;
            }
          } else {
            a.state = 'wander';
            a.stateTimer = 2 + Math.random() * 3;
            a.angle = Math.random() * Math.PI * 2;
          }
        }

        if (a.state !== 'idle') {
          const mul = a.state === 'flee' ? 1.5 : 0.65;
          const nx = a.x + Math.cos(a.angle) * a.speed * mul * dt;
          const ny = a.y + Math.sin(a.angle) * a.speed * mul * dt;
          if (
            nx > 120 &&
            nx < world.width - 120 &&
            ny > 120 &&
            ny < world.height - 120 &&
            !isPointInRiver(nx, ny, world.bridges)
          ) {
            a.x = nx;
            a.y = ny;
          } else {
            a.angle += Math.PI * 0.75;
          }
        }
      }

      // Friendly Secret Agent Defenders patrolling the city
      for (const ag of world.secretAgents) {
        if (ag.hitCooldown && ag.hitCooldown > 0) ag.hitCooldown -= dt;
        if (ag.funnyTimer && ag.funnyTimer > 0) {
          ag.funnyTimer = Math.max(0, ag.funnyTimer - dt);
        }
        ag.timer -= dt;
        if (ag.timer <= 0) {
          ag.timer = 2 + Math.random() * 3;
          const homeDist = Math.hypot(ag.x - ag.homeX, ag.y - ag.homeY);
          ag.angle =
            homeDist > 260
              ? Math.atan2(ag.homeY - ag.y, ag.homeX - ag.x)
              : Math.random() * Math.PI * 2;
        }
        const nx = ag.x + Math.cos(ag.angle) * 55 * dt;
        const ny = ag.y + Math.sin(ag.angle) * 55 * dt;
        const maxX = ag.isCivilian ? world.width - 140 : world.cityEndX - 100;
        if (nx > 140 && nx < maxX && ny > 140 && ny < world.height - 140) {
          ag.x = nx;
          ag.y = ny;
        } else {
          ag.angle += Math.PI * 0.75;
        }
      }

      // Stationary Evil Transformers: 360-degree Radar & Combat AI
      for (const bot of world.evilBots) {
        if (bot.hp <= 0) {
          bot.respawnTimer -= dt;
          if (bot.respawnTimer <= 0) {
            bot.hp = bot.maxHp;
            bot.state = 'patrol';
          }
          continue;
        }

        const dx = pl.x - bot.x;
        const dy = pl.y - bot.y;
        const dist = Math.hypot(dx, dy);
        const angleToPlayer = Math.atan2(dy, dx);

        let angleDiff = angleToPlayer - bot.radarAngle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

        const inRadarCone = dist < bot.radarRange && Math.abs(angleDiff) < bot.radarFov / 2;
        const closeSense = dist < 110;
        const blocked = isLineBlockedByCover(bot.x, bot.y, pl.x, pl.y, world);

        // If player is hidden behind a rock/tree or blocked by cover, radar cannot detect!
        const spotted =
          pl.lives > 0 && !pl.isHiding && !blocked && (inRadarCone || closeSense);

        if (spotted) {
          bot.state = 'alert';
          bot.angle = angleToPlayer;
          bot.radarAngle = angleToPlayer;
          bot.shootCooldown -= dt;
          if (bot.shootCooldown <= 0) {
            bot.shootCooldown = 1.55;
            tfSounds.playLaser();
            world.projectiles.push({
              x: bot.x + Math.cos(angleToPlayer) * 24,
              y: bot.y + Math.sin(angleToPlayer) * 24,
              vx: Math.cos(angleToPlayer) * 480,
              vy: Math.sin(angleToPlayer) * 480,
              life: 1.4,
              color: '#ef4444',
              radius: 6,
              kind: 'laser',
              fromEvil: true,
            });
          }
        } else {
          bot.state = 'patrol';
          // Rotate 360 degrees in place!
          bot.radarAngle = (bot.radarAngle + dt * 1.25) % (Math.PI * 2);
          bot.angle = bot.radarAngle;
        }
      }

      // Projectiles
      for (let i = world.projectiles.length - 1; i >= 0; i--) {
        const p = world.projectiles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) {
          world.projectiles.splice(i, 1);
          continue;
        }
        let hit = false;
        // Rocks & Palace walls block evil lasers, while your shots pass right through them!
        if (p.fromEvil) {
          for (const r of world.rocks) {
            if (Math.hypot(p.x - r.x, p.y - r.y) <= r.radius) {
              spawnBurst(p.x, p.y, p.color, 6);
              hit = true;
              break;
            }
          }
          if (!hit) {
            for (const wall of world.evilBase.walls) {
              if (p.x >= wall.x && p.x <= wall.x + wall.w && p.y >= wall.y && p.y <= wall.y + wall.h) {
                spawnBurst(p.x, p.y, p.color, 6);
                hit = true;
                break;
              }
            }
          }
          // Player shot hits a bouncing street poop!
          if (!hit) {
            for (const poop of world.streetPoops) {
              if (poop.hp > 0 && Math.hypot(p.x - poop.x, p.y - poop.y) < 22) {
                hit = true;
                poop.hp = Math.max(0, poop.hp - (p.damage ?? 1));
                pl.score += 1;
                tfSounds.playBoing();
                spawnBurst(poop.x, poop.y, '#a16207', 10);
                if (poop.hp <= 0) {
                  poop.respawnTimer = 14;
                  world.floatingTexts.push({
                    x: poop.x,
                    y: poop.y - 26,
                    text: '💩 Pukk! +1 pont!',
                    color: '#fde047',
                    life: 1.2,
                    maxLife: 1.2,
                  });
                }
                break;
              }
            }
          }
        }
        if (!hit) {
          for (const b of world.buildings) {
            if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
              spawnBurst(p.x, p.y, p.color, 8);
              hit = true;
              break;
            }
          }
          // Player shot hits a traffic car: funny cartoon spin, hop, color swap!
          if (!hit) {
            for (const c of world.traffic) {
              if (Math.hypot(p.x - c.x, p.y - c.y) < 26) {
                hit = true;
                if ((c.hitCooldown ?? 0) <= 0) {
                  const funnyCarColors = ['#f43f5e', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6', '#ec4899', '#84cc16'];
                  const funnyCarTexts = [
                    '🚗 Pörgő-börgő! 🌀',
                    '🚕 Auuu, a fényezésem! 😂',
                    '🚙 Hoppá, ugróautó! 🦘',
                    '🏎️ Turbó pörgés! 🤪',
                    '🚓 Dudálok rád! 📣',
                    '🚗 Kicsit megpördültem! 💫',
                  ];
                  c.spinTimer = 1.6;
                  c.hitCooldown = 0.25;
                  c.color = funnyCarColors[Math.floor(Math.random() * funnyCarColors.length)];
                  pl.score += 1;
                  tfSounds.playBoing();
                  spawnBurst(c.x, c.y, c.color, 12);
                  world.floatingTexts.push({
                    x: c.x,
                    y: c.y - 28,
                    text: funnyCarTexts[Math.floor(Math.random() * funnyCarTexts.length)],
                    color: '#fde047',
                    life: 1.3,
                    maxLife: 1.3,
                  });
                }
                break;
              }
            }
          }
          // Player shot hits a person (secret agent): funny cartoon dance, hop & spin!
          if (!hit) {
            for (const ag of world.secretAgents) {
              if (Math.hypot(p.x - ag.x, p.y - ag.y) < 22) {
                hit = true;
                if ((ag.hitCooldown ?? 0) <= 0) {
                  const funnyPersonTexts = [
                    '🕵️ Csiklandoz! 😆',
                    '🕺 Diszkótánc! 🪩',
                    '🤪 Jaj, a napszemüvegem! 😎',
                    '🦘 Hoppácska! 🎈',
                    '😂 Ez vicces volt! 🤭',
                    '🌀 Szédülök! 💫',
                  ];
                  ag.funnyTimer = 1.8;
                  ag.hitCooldown = 0.25;
                  pl.score += 1;
                  tfSounds.playBoing();
                  spawnBurst(ag.x, ag.y, '#facc15', 12);
                  world.floatingTexts.push({
                    x: ag.x,
                    y: ag.y - 28,
                    text: funnyPersonTexts[Math.floor(Math.random() * funnyPersonTexts.length)],
                    color: '#f9a8d4',
                    life: 1.3,
                    maxLife: 1.3,
                  });
                }
                break;
              }
            }
          }
          // Player shot hits a bouncing street poop!
          if (!hit) {
            for (const poop of world.streetPoops) {
              if (poop.hp > 0 && Math.hypot(p.x - poop.x, p.y - poop.y) < 22) {
                hit = true;
                poop.hp = Math.max(0, poop.hp - (p.damage ?? 1));
                pl.score += 1;
                tfSounds.playBoing();
                spawnBurst(poop.x, poop.y, '#a16207', 10);
                if (poop.hp <= 0) {
                  poop.respawnTimer = 14;
                  world.floatingTexts.push({
                    x: poop.x,
                    y: poop.y - 26,
                    text: '💩 Pukk! +1 pont!',
                    color: '#fde047',
                    life: 1.2,
                    maxLife: 1.2,
                  });
                }
                break;
              }
            }
          }
        }
        if (!hit && p.fromEvil) {
          if (pl.shieldTimer > 0 && Math.hypot(p.x - pl.x, p.y - pl.y) < 36) {
            // Reflect enemy shot off the energy shield!
            p.vx = -p.vx * 1.15;
            p.vy = -p.vy * 1.15;
            p.fromEvil = false;
            p.color = '#38bdf8';
            p.life = 1.2;
            p.damage = 1;
            tfSounds.playEnergon();
            spawnBurst(p.x, p.y, '#38bdf8', 10);
            continue;
          }
          if (
            !pl.isHiding &&
            pl.invulnTimer <= 0 &&
            pl.lives > 0 &&
            Math.hypot(p.x - pl.x, p.y - pl.y) < 22
          ) {
            pl.lives = Math.max(0, pl.lives - 1);
            pl.invulnTimer = 1.2;
            spawnBurst(pl.x, pl.y, '#ef4444', 18);
            world.floatingTexts.push({
              x: pl.x,
              y: pl.y - 34,
              text: pl.lives > 0 ? '💥 Eltaláltak! (-1 ❤️)' : '☠️ Elfogyott az életed!',
              color: '#f87171',
              life: 1.3,
              maxLife: 1.3,
            });
            hit = true;
          }
        } else if (!hit && !p.fromEvil) {
          // Player shot hits evil bot: +1 point, +1 heart back, -damage HP for evil bot!
          for (const bot of world.evilBots) {
            if (bot.hp > 0 && Math.hypot(p.x - bot.x, p.y - bot.y) < 42) {
              const dmg = p.damage ?? 1;
              bot.hp = Math.max(0, bot.hp - dmg);
              pl.score += 1;
              pl.lives = Math.min(pl.maxLives, pl.lives + 1);
              tfSounds.playEnergon();
              spawnBurst(bot.x, bot.y, '#a855f7', 14);
              if (bot.hp <= 0) {
                bot.respawnTimer = 18;
                world.floatingTexts.push({
                  x: bot.x,
                  y: bot.y - 30,
                  text: `💥 ${bot.name} legyőzve! +1 pont +1 ❤️`,
                  color: '#fde047',
                  life: 1.5,
                  maxLife: 1.5,
                });
              } else {
                world.floatingTexts.push({
                  x: bot.x,
                  y: bot.y - 30,
                  text: dmg >= 2 ? `💥 -${dmg} ❤️! +1 pont +1 ❤️` : '+1 pont! +1 ❤️',
                  color: '#4ade80',
                  life: 1.1,
                  maxLife: 1.1,
                });
              }
              hit = true;
              break;
            }
          }
          // Player shot hits a traffic car: funny cartoon spin, hop, color swap!
          if (!hit) {
            for (const c of world.traffic) {
              if (Math.hypot(p.x - c.x, p.y - c.y) < 26) {
                hit = true;
                if ((c.hitCooldown ?? 0) <= 0) {
                  const funnyCarColors = ['#f43f5e', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6', '#ec4899', '#84cc16'];
                  const funnyCarTexts = [
                    '🚗 Pörgő-börgő! 🌀',
                    '🚕 Auuu, a fényezésem! 😂',
                    '🚙 Hoppá, ugróautó! 🦘',
                    '🏎️ Turbó pörgés! 🤪',
                    '🚓 Dudálok rád! 📣',
                    '🚗 Kicsit megpördültem! 💫',
                  ];
                  c.spinTimer = 1.6;
                  c.hitCooldown = 0.25;
                  c.color = funnyCarColors[Math.floor(Math.random() * funnyCarColors.length)];
                  pl.score += 1;
                  tfSounds.playBoing();
                  spawnBurst(c.x, c.y, c.color, 12);
                  world.floatingTexts.push({
                    x: c.x,
                    y: c.y - 28,
                    text: funnyCarTexts[Math.floor(Math.random() * funnyCarTexts.length)],
                    color: '#fde047',
                    life: 1.3,
                    maxLife: 1.3,
                  });
                }
                break;
              }
            }
          }
          // Player shot hits a person (secret agent): funny cartoon dance, hop & spin!
          if (!hit) {
            for (const ag of world.secretAgents) {
              if (Math.hypot(p.x - ag.x, p.y - ag.y) < 22) {
                hit = true;
                if ((ag.hitCooldown ?? 0) <= 0) {
                  const funnyPersonTexts = [
                    '🕵️ Csiklandoz! 😆',
                    '🕺 Diszkótánc! 🪩',
                    '🤪 Jaj, a napszemüvegem! 😎',
                    '🦘 Hoppácska! 🎈',
                    '😂 Ez vicces volt! 🤭',
                    '🌀 Szédülök! 💫',
                  ];
                  ag.funnyTimer = 1.8;
                  ag.hitCooldown = 0.25;
                  pl.score += 1;
                  tfSounds.playBoing();
                  spawnBurst(ag.x, ag.y, '#facc15', 12);
                  world.floatingTexts.push({
                    x: ag.x,
                    y: ag.y - 28,
                    text: funnyPersonTexts[Math.floor(Math.random() * funnyPersonTexts.length)],
                    color: '#f9a8d4',
                    life: 1.3,
                    maxLife: 1.3,
                  });
                }
                break;
              }
            }
          }
          // Player shot hits a bouncing street poop!
          if (!hit) {
            for (const poop of world.streetPoops) {
              if (poop.hp > 0 && Math.hypot(p.x - poop.x, p.y - poop.y) < 22) {
                hit = true;
                poop.hp = Math.max(0, poop.hp - (p.damage ?? 1));
                pl.score += 1;
                tfSounds.playBoing();
                spawnBurst(poop.x, poop.y, '#a16207', 10);
                if (poop.hp <= 0) {
                  poop.respawnTimer = 14;
                  world.floatingTexts.push({
                    x: poop.x,
                    y: poop.y - 26,
                    text: '💩 Pukk! +1 pont!',
                    color: '#fde047',
                    life: 1.2,
                    maxLife: 1.2,
                  });
                }
                break;
              }
            }
          }
        }
        if (hit) {
          world.projectiles.splice(i, 1);
        }
      }
      } // end Earth-only simulation

      // Particles & Floating Texts
      for (let i = world.particles.length - 1; i >= 0; i--) {
        const pt = world.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) world.particles.splice(i, 1);
      }
      for (let i = world.floatingTexts.length - 1; i >= 0; i--) {
        const ft = world.floatingTexts[i];
        ft.y -= 26 * dt;
        ft.life -= dt;
        if (ft.life <= 0) world.floatingTexts.splice(i, 1);
      }

      // Render Canvas
      const canvas = canvasRef.current;
      const stage = stageRef.current;
      if (canvas && stage) {
        const rect = stage.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(300, Math.floor(rect.width));
        const h = Math.max(240, Math.floor(rect.height));
        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          const cam: Camera = {
            x: Math.max(0, Math.min(activeW - w, pl.x - w / 2)),
            y: Math.max(0, Math.min(activeH - h, pl.y - h / 2)),
            width: w,
            height: h,
          };
          renderTransformersWorld(ctx, world, spec, cam);
          ctx.restore();
        }
      }

      // Render Minimap inside the top black HUD bar
      const mmCanvas = minimapCanvasRef.current;
      if (mmCanvas) {
        const mmSize = 78;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (mmCanvas.width !== mmSize * dpr || mmCanvas.height !== mmSize * dpr) {
          mmCanvas.width = mmSize * dpr;
          mmCanvas.height = mmSize * dpr;
        }
        const mmCtx = mmCanvas.getContext('2d');
        if (mmCtx) {
          mmCtx.save();
          mmCtx.scale(dpr, dpr);
          renderMinimap(mmCtx, world, spec, mmSize);
          mmCtx.restore();
        }
      }

      hudTimer += dt;
      if (hudTimer >= 0.1) {
        hudTimer = 0;
        setHud({
          mode: pl.mode,
          speedKmh: Math.round(speed * 0.32),
          boostEnergy: Math.round(pl.boostEnergy),
          energonCount: pl.energonCount,
          animalsGreeted: pl.animalsGreeted,
          score: pl.score,
          lives: pl.lives,
          maxLives: pl.maxLives,
          isHiding: pl.isHiding,
          shieldActive: pl.shieldTimer > 0,
          zone: getZoneLabel(pl.x, pl.y, world),
          isNight: world.timeOfDay > 0.52 || world.timeOfDay < 0.05,
          currentPlanet: world.currentPlanet,
          hasJetpack: !!pl.hasJetpack,
          nearRocket:
            world.currentPlanet === 'earth' &&
            Math.hypot(pl.x - world.earthRocket.x, pl.y - world.earthRocket.y) < 160,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [showSelector, showMap, activeHouse, spawnBurst, triggerSpecial]);

  // Render full-world map whenever opened
  useEffect(() => {
    if (!showMap) return;
    let rafId = 0;
    const drawMap = () => {
      const canvas = mapCanvasRef.current;
      if (canvas) {
        const size = 760;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
          canvas.width = size * dpr;
          canvas.height = size * dpr;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          renderFullWorldMap(ctx, worldRef.current, specRef.current, size);
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(drawMap);
    };
    rafId = requestAnimationFrame(drawMap);
    return () => cancelAnimationFrame(rafId);
  }, [showMap]);

  // Tap / drag anywhere on the world to move there
  const setMoveTargetFromPointer = useCallback((clientX: number, clientY: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    const world = worldRef.current;
    const pl = world.player;
    const activeW =
      world.currentPlanet === 'earth'
        ? world.width
        : world.spaceWorlds[world.currentPlanet].width;
    const activeH =
      world.currentPlanet === 'earth'
        ? world.height
        : world.spaceWorlds[world.currentPlanet].height;
    const camX = Math.max(0, Math.min(activeW - w, pl.x - w / 2));
    const camY = Math.max(0, Math.min(activeH - h, pl.y - h / 2));
    const wx = Math.max(40, Math.min(activeW - 40, camX + (clientX - rect.left)));
    const wy = Math.max(40, Math.min(activeH - 40, camY + (clientY - rect.top)));
    moveTargetRef.current = { x: wx, y: wy };
  }, []);

  return (
    <div className="tf-root" ref={rootRef}>
      {/* Top HUD */}
      <div className="tf-hud">
        <div className="tf-hud-main">
          <div className="tf-hud-left">
            <div className="tf-bot-pill">
              <span
                className="tf-color-dot"
                style={{ background: selectedSpec.primaryColor }}
              />
              <span>{selectedSpec.name}</span>
              <span>{FACTION_INFO[selectedSpec.faction].badge}</span>
            </div>

            <div className="tf-stat-pill">
              {hud.mode === 'human'
                ? '🕵️ Titkos Ügynök'
                : hud.mode === 'robot'
                  ? '🤖 Robot'
                  : `${ALT_MODE_INFO[selectedSpec.altMode].icon} ${ALT_MODE_INFO[selectedSpec.altMode].label}`}
            </div>

            <div className="tf-stat-pill">{hud.zone}</div>

            <div className="tf-stat-pill">🏎️ {hud.speedKmh} km/h</div>

            <div className="tf-stat-pill">
              <span>⚡</span>
              <div className="tf-boost-bar">
                <div className="tf-boost-fill" style={{ width: `${hud.boostEnergy}%` }} />
              </div>
            </div>

            <div className="tf-stat-pill tf-hearts">
              {Array.from({ length: hud.maxLives }).map((_, idx) => {
                const diff = hud.lives - idx;
                if (diff >= 1) return <span key={idx}>❤️</span>;
                if (diff >= 0.5) {
                  return (
                    <span key={idx} className="tf-half-heart">
                      <span>🖤</span>
                      <span className="tf-half-heart-fg">❤️</span>
                    </span>
                  );
                }
                return <span key={idx}>🖤</span>;
              })}
            </div>
            <div className="tf-stat-pill">🏆 {hud.score} pont</div>
            <div className="tf-stat-pill">💎 {hud.energonCount}</div>
            <div className="tf-stat-pill">🦌 {hud.animalsGreeted}</div>
          </div>

          <div className="tf-hud-actions">
            <button
              type="button"
              className="tf-btn tf-btn-primary"
              onClick={() => setShowSelector(true)}
            >
              🤖 Transformer csere
            </button>
            <button
              type="button"
              className={`tf-btn ${hud.mode === 'human' ? 'tf-btn-primary' : ''}`}
              onClick={triggerHumanToggle}
            >
              🕵️ Ügynök
            </button>
            <button
              type="button"
              className="tf-btn"
              onClick={() => setShowMap(true)}
            >
              🗺️ Térkép
            </button>
            <button
              type="button"
              className={`tf-btn ${isRunning ? 'tf-btn-primary' : ''}`}
              onClick={() => setIsRunning((prev) => !prev)}
            >
              {isRunning ? '🏃 Futás: BE' : '🏃 Futás'}
            </button>
            <button
              type="button"
              className="tf-btn"
              onClick={triggerSuperFiveShot}
            >
              🌟 50× Szuper
            </button>
            <button
              type="button"
              className={`tf-btn ${hud.shieldActive ? 'tf-btn-primary' : ''}`}
              onClick={triggerShield}
            >
              🛡️ Pajzs
            </button>
            <button
              type="button"
              className="tf-btn"
              onClick={triggerJump}
            >
              🦘 Ugrás
            </button>
            {hud.currentPlanet === 'earth' && (
              <button
                type="button"
                className={`tf-btn ${hud.nearRocket ? 'tf-btn-primary' : ''}`}
                onClick={() => {
                  if (hud.nearRocket) {
                    launchToMoon();
                  } else {
                    const w = worldRef.current;
                    w.player.x = w.earthRocket.x + 80;
                    w.player.y = w.earthRocket.y + 40;
                    moveTargetRef.current = null;
                    spawnBurst(w.player.x, w.player.y, '#f97316', 18);
                    w.floatingTexts.push({
                      x: w.player.x,
                      y: w.player.y - 34,
                      text: '🚀 Itt a rakéta! Nyomd meg újra a felszálláshoz!',
                      color: '#fde047',
                      life: 1.8,
                      maxLife: 1.8,
                    });
                  }
                }}
              >
                {hud.nearRocket ? '🚀 Felszállás a Holdra!' : '🚀 Rakéta'}
              </button>
            )}
            {hud.currentPlanet !== 'earth' && !hud.hasJetpack && (
              <button
                type="button"
                className="tf-btn tf-btn-primary"
                onClick={equipJetpack}
              >
                🎒 Jetpack felcsatolása!
              </button>
            )}
            {hud.currentPlanet !== 'earth' && hud.hasJetpack && (
              <button
                type="button"
                className="tf-btn tf-btn-primary"
                onClick={() => setShowPlanetPicker(true)}
              >
                🪐 Másik bolygóra!
              </button>
            )}
            {hud.currentPlanet !== 'earth' && (
              <button
                type="button"
                className="tf-btn"
                onClick={() => travelToPlanet('earth')}
              >
                🌍 Vissza a Földre
              </button>
            )}
            <button type="button" className="tf-btn" onClick={toggleDayNight}>
              {hud.isNight ? '🌙 Éjjel' : '☀️ Nappal'}
            </button>
            <button type="button" className="tf-btn" onClick={toggleMute}>
              {muted ? '🔇' : '🔊'}
            </button>
            <button type="button" className="tf-btn" onClick={toggleFullscreen}>
              {isFullscreen ? '🗗' : '⛶'}
            </button>
          </div>
        </div>

        <div
          className="tf-minimap-box"
          title="Kattints a nagy térképhez"
          onClick={() => setShowMap(true)}
        >
          <canvas className="tf-minimap-canvas" ref={minimapCanvasRef} />
        </div>
      </div>

      {/* Game Over / Respawn Overlay */}
      {hud.lives <= 0 && (
        <div className="tf-modal-backdrop">
          <div className="tf-modal" style={{ maxWidth: 420, textAlign: 'center', padding: 24 }}>
            <h2 style={{ margin: '0 0 10px' }}>☠️ Elfogyott mind az 5 életed!</h2>
            <p style={{ color: '#cbd5e1', marginBottom: 18 }}>
              A gonosz Transformerek radarral megtaláltak és lelőttek. Tipp: bújj el a kövek vagy fák mögé, hogy a radar ne lásson!
            </p>
            <button
              type="button"
              className="tf-btn tf-btn-primary"
              style={{ padding: '12px 20px', fontSize: '1rem' }}
              onClick={handleRespawn}
            >
              🔄 Újraéledés (5 élet ❤️❤️❤️❤️❤️)
            </button>
          </div>
        </div>
      )}

      {/* Main Canvas Stage */}
      <div
        className="tf-stage"
        ref={stageRef}
        onPointerDown={(e) => {
          if (e.target === canvasRef.current && !showSelector && !showMap && !activeHouse) {
            pointerMoveActiveRef.current = true;
            setMoveTargetFromPointer(e.clientX, e.clientY);
          }
        }}
        onPointerMove={(e) => {
          if (pointerMoveActiveRef.current && !showSelector && !showMap && !activeHouse) {
            setMoveTargetFromPointer(e.clientX, e.clientY);
          }
        }}
        onPointerUp={() => {
          pointerMoveActiveRef.current = false;
        }}
        onPointerCancel={() => {
          pointerMoveActiveRef.current = false;
        }}
      >
        <canvas className="tf-canvas" ref={canvasRef} />

        <div className="tf-controls-hint">
          Mozgás: <b>Kattints / Bökj bárhová</b> vagy <b>WASD / Nyilak</b> · Lövés: <b>F</b> · 50× Szuper: <b>X</b> · Pajzs: <b>V</b> · Átalakulás: <b>Space</b>
        </div>

        {/* Touch Action Buttons */}
        <div
          className="tf-touch-actions"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="tf-touch-btn"
            onPointerDown={(e) => {
              e.stopPropagation();
              triggerTransform();
            }}
          >
            🔄<span>Átalakul</span>
          </button>
          <button
            type="button"
            className="tf-touch-btn"
            onPointerDown={(e) => {
              e.stopPropagation();
              boostTouchRef.current = true;
            }}
            onPointerUp={() => {
              boostTouchRef.current = false;
            }}
            onPointerCancel={() => {
              boostTouchRef.current = false;
            }}
          >
            ⚡<span>Turbó</span>
          </button>
          <button
            type="button"
            className="tf-touch-btn"
            onPointerDown={(e) => {
              e.stopPropagation();
              shootTouchRef.current = true;
              triggerSpecial();
            }}
            onPointerUp={() => {
              shootTouchRef.current = false;
            }}
            onPointerCancel={() => {
              shootTouchRef.current = false;
            }}
          >
            💥<span>Támad</span>
          </button>
          <button
            type="button"
            className={`tf-touch-btn ${isRunning ? 'active' : ''}`}
            onPointerDown={(e) => {
              e.stopPropagation();
              setIsRunning((prev) => !prev);
            }}
          >
            🏃<span>Futás</span>
          </button>
          <button
            type="button"
            className="tf-touch-btn"
            onPointerDown={(e) => {
              e.stopPropagation();
              triggerJump();
            }}
          >
            🦘<span>Ugrás</span>
          </button>
          <button
            type="button"
            className="tf-touch-btn"
            onPointerDown={(e) => {
              e.stopPropagation();
              triggerHornOrGreet();
            }}
          >
            📣<span>Duda</span>
          </button>
          <button
            type="button"
            className="tf-touch-btn"
            onPointerDown={(e) => {
              e.stopPropagation();
              triggerSuperFiveShot();
            }}
          >
            🌟<span>50× Szuper</span>
          </button>
          <button
            type="button"
            className={`tf-touch-btn ${hud.shieldActive ? 'active' : ''}`}
            onPointerDown={(e) => {
              e.stopPropagation();
              triggerShield();
            }}
          >
            🛡️<span>Pajzs</span>
          </button>
          <button
            type="button"
            className={`tf-touch-btn ${hud.mode === 'human' ? 'active' : ''}`}
            onPointerDown={(e) => {
              e.stopPropagation();
              triggerHumanToggle();
            }}
          >
            🕵️<span>Ügynök</span>
          </button>
          {hud.currentPlanet === 'earth' && (
            <button
              type="button"
              className={`tf-touch-btn ${hud.nearRocket ? 'active' : ''}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (hud.nearRocket) {
                  launchToMoon();
                } else {
                  const w = worldRef.current;
                  w.player.x = w.earthRocket.x + 80;
                  w.player.y = w.earthRocket.y + 40;
                  moveTargetRef.current = null;
                  spawnBurst(w.player.x, w.player.y, '#f97316', 18);
                }
              }}
            >
              🚀<span>{hud.nearRocket ? 'Holdra!' : 'Rakéta'}</span>
            </button>
          )}
          {hud.currentPlanet !== 'earth' && !hud.hasJetpack && (
            <button
              type="button"
              className="tf-touch-btn active"
              onPointerDown={(e) => {
                e.stopPropagation();
                equipJetpack();
              }}
            >
              🎒<span>Jetpack!</span>
            </button>
          )}
          {hud.currentPlanet !== 'earth' && hud.hasJetpack && (
            <button
              type="button"
              className="tf-touch-btn active"
              onPointerDown={(e) => {
                e.stopPropagation();
                setShowPlanetPicker(true);
              }}
            >
              🪐<span>Bolygók</span>
            </button>
          )}
          {hud.currentPlanet !== 'earth' && (
            <button
              type="button"
              className="tf-touch-btn"
              onPointerDown={(e) => {
                e.stopPropagation();
                travelToPlanet('earth');
              }}
            >
              🌍<span>Földre</span>
            </button>
          )}
        </div>
      </div>

      {/* House Interior & Furnishing Modal */}
      {activeHouse && (
        <HouseInterior
          house={activeHouse}
          onExit={() => {
            houseCooldownRef.current = 1.8;
            worldRef.current.player.y += 28;
            setActiveHouse(null);
          }}
        />
      )}

      {/* Planet Picker Modal (Jetpack Space Travel!) */}
      {showPlanetPicker && (
        <div className="tf-modal-backdrop" onClick={() => setShowPlanetPicker(false)}>
          <div
            className="tf-modal"
            style={{ maxWidth: 640, padding: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tf-modal-header">
              <div>
                <h2 style={{ margin: 0 }}>🎒 Jetpack Űrutazás — Válassz bolygót!</h2>
                <p style={{ margin: '4px 0 0', color: '#94a3b8', fontSize: '0.88rem' }}>
                  Repülj át a jetpackeddel bármelyik bolygóra és fedezd fel, mi van rajta!
                </p>
              </div>
              <button
                type="button"
                className="tf-btn"
                onClick={() => setShowPlanetPicker(false)}
              >
                ✕ Bezár
              </button>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                gap: 12,
                marginTop: 14,
              }}
            >
              {PLANET_LIST.map((plInfo) => {
                const isHere = hud.currentPlanet === plInfo.id;
                return (
                  <button
                    key={plInfo.id}
                    type="button"
                    className="tf-btn"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      textAlign: 'left',
                      padding: 14,
                      borderColor: isHere ? '#fde047' : plInfo.color,
                      background: isHere ? 'rgba(250, 204, 21, 0.16)' : 'rgba(15, 23, 42, 0.85)',
                      gap: 6,
                    }}
                    onClick={() => travelToPlanet(plInfo.id)}
                  >
                    <div style={{ fontSize: '1.6rem' }}>{plInfo.icon}</div>
                    <div style={{ fontWeight: 700, fontSize: '1rem', color: '#f8fafc' }}>
                      {plInfo.name} {isHere ? '✓' : ''}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#cbd5e1', lineHeight: 1.3 }}>
                      {plInfo.shortDesc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Full World Map Modal */}
      {showMap && (
        <div className="tf-modal-backdrop" onClick={() => setShowMap(false)}>
          <div className="tf-modal" style={{ maxWidth: 820 }} onClick={(e) => e.stopPropagation()}>
            <div className="tf-modal-header">
              <h2>🗺️ Az egész város és erdő térképe</h2>
              <button
                type="button"
                className="tf-btn"
                onClick={() => setShowMap(false)}
              >
                ✕ Bezárás
              </button>
            </div>
            <div className="tf-modal-body">
              <div className="tf-map-wrap">
                <canvas className="tf-map-canvas" ref={mapCanvasRef} />
                <div className="tf-map-legend">
                  <span>🏙️ Város, utak és épületek</span>
                  <span>🏠 Transformer házak</span>
                  <span>🕵️ Titkos Ügynökök</span>
                  <span>🌳 Városi Park</span>
                  <span>🌉 3 Híd</span>
                  <span>🌲 Nagy Erdő</span>
                  <span>🏰 Gonosz Palota</span>
                  <span>🪨 Kövek</span>
                  <span>💎 Energon</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Transformer Selector & Custom Creator Modal */}
      {showSelector && (
        <div className="tf-modal-backdrop">
          <div className="tf-modal">
            <div className="tf-modal-header">
              <h2>🤖 Válassz vagy készíts bármilyen Transformert!</h2>
              <button
                type="button"
                className="tf-btn"
                onClick={() => setShowSelector(false)}
              >
                ✕ Bezárás
              </button>
            </div>

            <div className="tf-tabs">
              <button
                type="button"
                className={`tf-tab ${selectorTab === 'all' ? 'active' : ''}`}
                onClick={() => setSelectorTab('all')}
              >
                🌟 Összes ({allTransformers.length})
              </button>
              <button
                type="button"
                className={`tf-tab ${selectorTab === 'autobot' ? 'active' : ''}`}
                onClick={() => setSelectorTab('autobot')}
              >
                🔴 Autobot
              </button>
              <button
                type="button"
                className={`tf-tab ${selectorTab === 'decepticon' ? 'active' : ''}`}
                onClick={() => setSelectorTab('decepticon')}
              >
                🟣 Decepticon
              </button>
              <button
                type="button"
                className={`tf-tab ${selectorTab === 'dinobot' ? 'active' : ''}`}
                onClick={() => setSelectorTab('dinobot')}
              >
                🟡 Dinobot
              </button>
              <button
                type="button"
                className={`tf-tab ${selectorTab === 'maximal' ? 'active' : ''}`}
                onClick={() => setSelectorTab('maximal')}
              >
                🟢 Maximal
              </button>
              <button
                type="button"
                className={`tf-tab ${selectorTab === 'create' ? 'active' : ''}`}
                onClick={() => setSelectorTab('create')}
              >
                ✨ Saját / Bármilyen készítése
              </button>
            </div>

            <div className="tf-modal-body">
              {selectorTab === 'create' ? (
                <div className="tf-creator">
                  <div className="tf-field">
                    <label>Melyik Transformer legyen? (Írd be bármelyik nevet!)</label>
                    <input
                      className="tf-input"
                      placeholder="pl. Rodimus Prime, Ultra Magnus, Devastator, Cheetor..."
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                    />
                  </div>

                  <div className="tf-field">
                    <label>Csapat (Frakció)</label>
                    <div className="tf-tabs" style={{ padding: 0, background: 'transparent', border: 'none' }}>
                      {(Object.keys(FACTION_INFO) as Faction[]).map((f) => (
                        <button
                          key={f}
                          type="button"
                          className={`tf-tab ${customFaction === f ? 'active' : ''}`}
                          onClick={() => setCustomFaction(f)}
                        >
                          {FACTION_INFO[f].badge} {FACTION_INFO[f].label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="tf-field">
                    <label>Mivé alakuljon át? (Bármilyen jármű vagy állat)</label>
                    <div className="tf-alt-grid">
                      {(Object.keys(ALT_MODE_INFO) as AltModeKind[]).map((kind) => {
                        const info = ALT_MODE_INFO[kind];
                        return (
                          <button
                            key={kind}
                            type="button"
                            className={`tf-alt-chip ${customAltMode === kind ? 'active' : ''}`}
                            onClick={() => setCustomAltMode(kind)}
                          >
                            {info.icon} {info.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="tf-colors-row">
                    <label className="tf-color-picker">
                      Fő szín:
                      <input
                        type="color"
                        value={customPrimary}
                        onChange={(e) => setCustomPrimary(e.target.value)}
                      />
                    </label>
                    <label className="tf-color-picker">
                      Másodlagos:
                      <input
                        type="color"
                        value={customSecondary}
                        onChange={(e) => setCustomSecondary(e.target.value)}
                      />
                    </label>
                    <label className="tf-color-picker">
                      Szem / Energon:
                      <input
                        type="color"
                        value={customAccent}
                        onChange={(e) => setCustomAccent(e.target.value)}
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    className="tf-btn tf-btn-primary"
                    style={{ padding: '12px 18px', fontSize: '1rem' }}
                    onClick={handleCreateCustom}
                  >
                    🚀 Létrehozás és Indulás!
                  </button>
                </div>
              ) : (
                <>
                  <div className="tf-search-row">
                    <input
                      className="tf-input"
                      placeholder="Keresés név, jármű vagy képesség alapján..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <div className="tf-grid">
                    {filteredTransformers.map((t) => {
                      const alt = ALT_MODE_INFO[t.altMode];
                      const fac = FACTION_INFO[t.faction];
                      return (
                        <div
                          key={t.id}
                          className={`tf-card ${selectedSpec.id === t.id ? 'selected' : ''}`}
                          onClick={() => handleSelectTransformer(t)}
                        >
                          <div className="tf-card-top">
                            <span className="tf-card-name">{t.name}</span>
                            <span>{fac.badge}</span>
                          </div>
                          <div className="tf-card-desc">{t.hungarianTitle}</div>
                          <div className="tf-card-meta">
                            <span>
                              {alt.icon} {alt.label}
                            </span>
                            {t.canFly && <span>· ☁️ Repül</span>}
                            <span style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
                              <span className="tf-swatch" style={{ background: t.primaryColor }} />
                              <span className="tf-swatch" style={{ background: t.secondaryColor }} />
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

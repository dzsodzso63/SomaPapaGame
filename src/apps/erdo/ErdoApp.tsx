import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { getNightFactor, renderErdoWorld, type Camera } from './renderer';
import { erdoSounds } from './soundEffects';
import {
  CAMPFIRE_X,
  CAMPFIRE_Y,
  CAMP_CENTER_X,
  CAMP_CENTER_Y,
  TENT_X,
  TENT_Y,
  WORKBENCH_X,
  WORKBENCH_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type GamePhase,
  type GameWorld,
  type Inventory,
  type InventoryItemKind,
  type NearbyAction,
  type Tools,
} from './types';
import { createInitialWorld, getStreamCenterX } from './worldGen';
import './ErdoApp.css';

const BEST_DAYS_KEY = 'soma_papa_erdo_best_days';

function loadBestDays(): number {
  try {
    const raw = localStorage.getItem(BEST_DAYS_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestDays(days: number): void {
  try {
    localStorage.setItem(BEST_DAYS_KEY, String(days));
  } catch {
    // Ignore storage errors
  }
}

interface HudSnapshot {
  phase: GamePhase;
  health: number;
  hunger: number;
  energy: number;
  fire: number;
  day: number;
  bestDays: number;
  timeOfDay: number;
  isResting: boolean;
  inventory: Inventory;
  tools: Tools;
  nearbyAction: NearbyAction | null;
  nearCampfire: boolean;
  causeOfDeath: string;
}

function getTimeLabel(timeOfDay: number): { icon: string; label: string } {
  if (timeOfDay < 0.14) return { icon: '🌅', label: 'Hajnal' };
  if (timeOfDay < 0.48) return { icon: '☀️', label: 'Nappal' };
  if (timeOfDay < 0.64) return { icon: '🌇', label: 'Alkonyat' };
  return { icon: '🌙', label: 'Éjszaka' };
}

export function ErdoApp() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<GameWorld>(createInitialWorld('title', loadBestDays()));

  const keysRef = useRef<Set<string>>(new Set());
  const joystickRef = useRef<{ active: boolean; dx: number; dy: number; pointerId: number | null; originX: number; originY: number }>({
    active: false,
    dx: 0,
    dy: 0,
    pointerId: null,
    originX: 0,
    originY: 0,
  });

  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showWorkbench, setShowWorkbench] = useState(false);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [hud, setHud] = useState<HudSnapshot>(() => {
    const w = worldRef.current;
    return {
      phase: w.phase,
      health: w.health,
      hunger: w.hunger,
      energy: w.energy,
      fire: w.fire,
      day: w.day,
      bestDays: w.bestDays,
      timeOfDay: w.timeOfDay,
      isResting: w.isResting,
      inventory: { ...w.inventory },
      tools: { ...w.tools },
      nearbyAction: null,
      nearCampfire: false,
      causeOfDeath: '',
    };
  });

  const addFloatingText = useCallback((x: number, y: number, text: string, color = '#fff8e1') => {
    const w = worldRef.current;
    w.floatingTexts.push({
      id: w.nextId++,
      x,
      y,
      text,
      color,
      life: 1.25,
      maxLife: 1.25,
    });
  }, []);

  const spawnBurst = useCallback((x: number, y: number, color: string, count = 8) => {
    const w = worldRef.current;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 28 + Math.random() * 55;
      w.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 12,
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.75,
        size: 2.5 + Math.random() * 2.5,
        color,
        alpha: 0.95,
      });
    }
  }, []);

  const computeNearbyAction = useCallback((w: GameWorld): { action: NearbyAction | null; nearFire: boolean } => {
    const px = w.player.x;
    const py = w.player.y;
    const distFire = Math.hypot(px - CAMPFIRE_X, py - CAMPFIRE_Y);
    const distTent = Math.hypot(px - (TENT_X + 26), py - (TENT_Y + 12));
    const distBench = Math.hypot(px - WORKBENCH_X, py - WORKBENCH_Y);
    const nearFire = distFire < 74;

    // 1. Check forage nodes
    let closestNode = null as (typeof w.nodes)[number] | null;
    let closestDist = 56;
    for (const node of w.nodes) {
      if (!node.available) continue;
      const d = Math.hypot(px - node.x, py - node.y);
      if (d < closestDist) {
        closestDist = d;
        closestNode = node;
      }
    }

    if (closestNode) {
      const map: Record<typeof closestNode.kind, { label: string; icon: string }> = {
        berry_bush: { label: 'Bogyó szedése', icon: '🍓' },
        mushroom: { label: 'Gomba szedése', icon: '🍄' },
        nut: { label: 'Mogyoró felszedése', icon: '🌰' },
        stick: { label: 'Gally felvétele', icon: '🪵' },
        fish_spot: { label: 'Horgászat a pataknál', icon: '🐟' },
      };
      const info = map[closestNode.kind];
      return {
        action: {
          id: `node_${closestNode.id}`,
          label: info.label,
          icon: info.icon,
          kind: 'gather',
          nodeId: closestNode.id,
        },
        nearFire,
      };
    }

    // 2. Workbench
    if (distBench < 62) {
      return {
        action: { id: 'workbench', label: 'Barkácsasztal', icon: '🔨', kind: 'workbench' },
        nearFire,
      };
    }

    // 3. Rocky mountains for mining stone
    for (const m of w.mountains) {
      if (m.stoneLeft <= 0) continue;
      const d = Math.hypot(px - m.x, py - m.y);
      if (d < m.radius + 42) {
        return {
          action: {
            id: `mine_${m.id}`,
            label: w.tools.pickaxe ? 'Kő bányászása (+3)' : 'Kő bányászása',
            icon: '⛏️',
            kind: 'mine_rock',
            nodeId: m.id,
          },
          nearFire,
        };
      }
    }

    // 4. Trees for chopping with axe
    if (w.tools.axe) {
      for (const t of w.trees) {
        if (t.chopCooldown > 0) continue;
        const d = Math.hypot(px - t.x, py - t.y);
        if (d < t.radius + 36) {
          return {
            action: {
              id: `chop_${t.id}`,
              label: 'Fa vágása (+3 gally)',
              icon: '🪓',
              kind: 'chop_tree',
              nodeId: t.id,
            },
            nearFire,
          };
        }
      }
    }

    // 2. Campfire interaction
    if (nearFire) {
      const hasCookable = w.inventory.fish > 0 || w.inventory.mushroom > 0 || w.inventory.berry > 0;
      if (w.fire < 35 && w.inventory.stick > 0) {
        return {
          action: { id: 'fire_stoke', label: 'Fát dobni a tűzre', icon: '🔥', kind: 'fire_stoke' },
          nearFire,
        };
      }
      if (w.fire > 5 && hasCookable) {
        return {
          action: { id: 'fire_cook', label: 'Étel sütése', icon: '🍲', kind: 'fire_cook' },
          nearFire,
        };
      }
      if (w.inventory.stick > 0 && w.fire < 95) {
        return {
          action: { id: 'fire_stoke', label: 'Fát dobni a tűzre', icon: '🔥', kind: 'fire_stoke' },
          nearFire,
        };
      }
    }

    // 3. Tent rest
    if (distTent < 66) {
      return {
        action: { id: 'tent_rest', label: 'Pihenés a sátorban', icon: '⛺', kind: 'tent_rest' },
        nearFire,
      };
    }

    // 4. Drink from stream if right next to it
    if (Math.abs(px - (getStreamCenterX(py) - 36)) < 32) {
      return {
        action: { id: 'stream_drink', label: 'Ivás a patakból', icon: '💧', kind: 'stream_drink' },
        nearFire,
      };
    }

    return { action: null, nearFire };
  }, []);

  const stokeFire = useCallback(() => {
    const w = worldRef.current;
    if (w.phase !== 'playing' || w.isResting) return;
    if (w.inventory.stick <= 0) {
      addFloatingText(CAMPFIRE_X, CAMPFIRE_Y - 26, 'Nincs gallyad!', '#fc8181');
      return;
    }
    w.inventory.stick -= 1;
    w.fire = Math.min(100, w.fire + 34);
    w.player.actionTimer = 0.28;
    erdoSounds.playFireStoke();
    spawnBurst(CAMPFIRE_X, CAMPFIRE_Y - 6, '#ffab00', 12);
    addFloatingText(CAMPFIRE_X, CAMPFIRE_Y - 28, '+34% 🔥 Tűz', '#fbd38d');
  }, [addFloatingText, spawnBurst]);

  const cookAtFire = useCallback(() => {
    const w = worldRef.current;
    if (w.phase !== 'playing' || w.isResting) return;
    if (w.fire <= 5) {
      addFloatingText(CAMPFIRE_X, CAMPFIRE_Y - 26, 'Előbb gyújtsd meg a tüzet!', '#fc8181');
      return;
    }
    if (w.inventory.fish > 0) {
      w.inventory.fish -= 1;
      w.inventory.cooked_meal += 1;
    } else if (w.inventory.mushroom > 0) {
      w.inventory.mushroom -= 1;
      w.inventory.cooked_meal += 1;
    } else if (w.inventory.berry > 0) {
      w.inventory.berry -= 1;
      w.inventory.cooked_meal += 1;
    } else {
      addFloatingText(CAMPFIRE_X, CAMPFIRE_Y - 26, 'Nincs nyers ételed!', '#fc8181');
      return;
    }
    w.player.actionTimer = 0.3;
    erdoSounds.playCook();
    spawnBurst(CAMPFIRE_X, CAMPFIRE_Y - 10, '#fff59d', 10);
    addFloatingText(CAMPFIRE_X, CAMPFIRE_Y - 30, '+1 🍲 Sült étel!', '#9ae6b4');
  }, [addFloatingText, spawnBurst]);

  const triggerAction = useCallback(() => {
    const w = worldRef.current;
    if (w.phase !== 'playing' || w.isResting) return;
    const { action } = computeNearbyAction(w);
    if (!action) return;

    w.player.actionTimer = 0.28;

    if (action.kind === 'gather' && action.nodeId !== undefined) {
      const node = w.nodes.find((n) => n.id === action.nodeId);
      if (!node || !node.available) return;
      node.available = false;
      node.respawnTimer =
        node.kind === 'fish_spot' ? 22 : node.kind === 'stick' ? 18 : 26;

      erdoSounds.playGather();

      if (node.kind === 'berry_bush') {
        const amt = 1 + (Math.random() < 0.45 ? 1 : 0);
        w.inventory.berry += amt;
        spawnBurst(node.x, node.y, '#fc8181', 8);
        addFloatingText(node.x, node.y - 18, `+${amt} 🍓 Bogyó`, '#feb2b2');
      } else if (node.kind === 'mushroom') {
        w.inventory.mushroom += 1;
        spawnBurst(node.x, node.y, '#f6ad55', 7);
        addFloatingText(node.x, node.y - 18, '+1 🍄 Gomba', '#fbd38d');
      } else if (node.kind === 'nut') {
        const amt = 1 + (Math.random() < 0.35 ? 1 : 0);
        w.inventory.nut += amt;
        spawnBurst(node.x, node.y, '#d69e2e', 7);
        addFloatingText(node.x, node.y - 18, `+${amt} 🌰 Mogyoró`, '#faf089');
      } else if (node.kind === 'stick') {
        const amt = 1 + (Math.random() < 0.5 ? 1 : 0);
        w.inventory.stick += amt;
        spawnBurst(node.x, node.y, '#b7791f', 7);
        addFloatingText(node.x, node.y - 18, `+${amt} 🪵 Gally`, '#ecc94b');
      } else if (node.kind === 'fish_spot') {
        w.inventory.fish += 1;
        w.energy = Math.max(0, w.energy - 4);
        spawnBurst(node.x + 26, node.y, '#90cdf4', 10);
        addFloatingText(node.x, node.y - 18, '+1 🐟 Pisztráng!', '#90cdf4');
      }
    } else if (action.kind === 'workbench') {
      setShowWorkbench(true);
    } else if (action.kind === 'mine_rock' && action.nodeId !== undefined) {
      const m = w.mountains.find((mt) => mt.id === action.nodeId);
      if (!m || m.stoneLeft <= 0) return;
      m.stoneLeft -= 1;
      if (m.stoneLeft <= 0) {
        m.respawnTimer = 35;
      }
      const amt = w.tools.pickaxe ? 3 : 1;
      w.inventory.stone += amt;
      w.energy = Math.max(0, w.energy - (w.tools.pickaxe ? 2 : 5));
      erdoSounds.playGather();
      spawnBurst(m.x, m.y - 10, '#cbd5e0', 10);
      addFloatingText(w.player.x, w.player.y - 30, `+${amt} 🪨 Kő`, '#e2e8f0');
    } else if (action.kind === 'chop_tree' && action.nodeId !== undefined) {
      const t = w.trees.find((tr) => tr.id === action.nodeId);
      if (!t || t.chopCooldown > 0) return;
      t.chopCooldown = 28;
      w.inventory.stick += 3;
      w.energy = Math.max(0, w.energy - 3);
      erdoSounds.playGather();
      spawnBurst(t.x, t.y - 14, '#b7791f', 10);
      addFloatingText(t.x, t.y - 24, '+3 🪵 Fa', '#ecc94b');
    } else if (action.kind === 'fire_stoke') {
      stokeFire();
    } else if (action.kind === 'fire_cook') {
      cookAtFire();
    } else if (action.kind === 'tent_rest') {
      w.isResting = true;
      w.restTimer = 1.65;
      w.player.targetX = null;
      w.player.targetY = null;
      erdoSounds.playRest();
      addFloatingText(TENT_X + 24, TENT_Y - 36, '💤 Pihenés...', '#fbd38d');
    } else if (action.kind === 'stream_drink') {
      w.energy = Math.min(100, w.energy + 14);
      w.health = Math.min(100, w.health + 4);
      erdoSounds.playGather();
      spawnBurst(w.player.x + 12, w.player.y, '#90cdf4', 7);
      addFloatingText(w.player.x, w.player.y - 28, '+14 ⚡ Friss víz!', '#90cdf4');
    }
  }, [addFloatingText, computeNearbyAction, cookAtFire, spawnBurst, stokeFire]);

  const digHole = useCallback(() => {
    const w = worldRef.current;
    if (w.phase !== 'playing' || w.isResting || !w.tools.shovel) return;
    const px = w.player.x;
    const py = w.player.y;

    const tooCloseToCamp =
      Math.hypot(px - CAMP_CENTER_X, py - CAMP_CENTER_Y) < 95 ||
      Math.hypot(px - WORKBENCH_X, py - WORKBENCH_Y) < 50;
    const tooCloseToHole = w.dugHoles.some((h) => Math.hypot(px - h.x, py - h.y) < 38);
    const tooCloseToStream = px > getStreamCenterX(py) - 52;

    if (tooCloseToCamp || tooCloseToHole || tooCloseToStream) {
      addFloatingText(px, py - 28, 'Itt nem tudsz ásni!', '#fc8181');
      return;
    }

    w.player.actionTimer = 0.3;
    w.energy = Math.max(0, w.energy - 4);
    w.dugHoles.push({ id: w.nextId++, x: px, y: py + 6, radius: 16 });
    w.inventory.dirt += 1;
    erdoSounds.playGather();
    spawnBurst(px, py + 4, '#8b5a2b', 10);

    const roll = Math.random();
    if (roll < 0.45) {
      w.inventory.root += 1;
      addFloatingText(px, py - 28, '+1 🟫 Föld, +1 🥕 Gyökér!', '#fbd38d');
    } else if (roll < 0.72) {
      w.inventory.stone += 1;
      addFloatingText(px, py - 28, '+1 🟫 Föld, +1 🪨 Kő!', '#e2e8f0');
    } else {
      addFloatingText(px, py - 28, '+1 🟫 Föld (Lyuk ásva)', '#d69e2e');
    }
  }, [addFloatingText, spawnBurst]);

  const craftTool = useCallback(
    (tool: keyof Tools) => {
      const w = worldRef.current;
      if (w.tools[tool]) return;
      const recipes: Record<keyof Tools, { stick: number; stone: number; label: string }> = {
        pickaxe: { stick: 2, stone: 2, label: '⛏️ Kőcsákány elkészítve!' },
        axe: { stick: 2, stone: 2, label: '🪓 Kőfejsze elkészítve!' },
        shovel: { stick: 2, stone: 1, label: '🪏 Ásó elkészítve!' },
      };
      const r = recipes[tool];
      if (w.inventory.stick < r.stick || w.inventory.stone < r.stone) return;

      w.inventory.stick -= r.stick;
      w.inventory.stone -= r.stone;
      w.tools[tool] = true;
      erdoSounds.playCook();
      spawnBurst(WORKBENCH_X, WORKBENCH_Y - 12, '#faf089', 14);
      addFloatingText(WORKBENCH_X, WORKBENCH_Y - 32, r.label, '#9ae6b4');
    },
    [addFloatingText, spawnBurst]
  );

  const eatItem = useCallback(
    (kind: InventoryItemKind) => {
      const w = worldRef.current;
      if (w.phase !== 'playing' || w.isResting) return;
      if (kind === 'stick' || kind === 'stone' || kind === 'dirt') return;
      if (w.inventory[kind] <= 0) return;

      w.inventory[kind] -= 1;
      erdoSounds.playEat();

      if (kind === 'berry') {
        w.hunger = Math.min(100, w.hunger + 14);
        w.energy = Math.min(100, w.energy + 4);
        addFloatingText(w.player.x, w.player.y - 30, '+14 🍗 Bogyó', '#feb2b2');
      } else if (kind === 'nut') {
        w.hunger = Math.min(100, w.hunger + 18);
        w.energy = Math.min(100, w.energy + 8);
        addFloatingText(w.player.x, w.player.y - 30, '+18 🍗 Mogyoró', '#faf089');
      } else if (kind === 'root') {
        w.hunger = Math.min(100, w.hunger + 22);
        w.energy = Math.min(100, w.energy + 6);
        addFloatingText(w.player.x, w.player.y - 30, '+22 🍗 Erdei gyökér', '#fbd38d');
      } else if (kind === 'mushroom') {
        w.hunger = Math.min(100, w.hunger + 10);
        addFloatingText(w.player.x, w.player.y - 30, '+10 🍗 Nyers gomba', '#fbd38d');
      } else if (kind === 'fish') {
        w.hunger = Math.min(100, w.hunger + 15);
        addFloatingText(w.player.x, w.player.y - 30, '+15 🍗 Nyers hal', '#90cdf4');
      } else if (kind === 'cooked_meal') {
        w.hunger = Math.min(100, w.hunger + 44);
        w.energy = Math.min(100, w.energy + 16);
        w.health = Math.min(100, w.health + 12);
        addFloatingText(w.player.x, w.player.y - 30, '+44 🍗 Sült étel!', '#9ae6b4');
      }
    },
    [addFloatingText]
  );

  const startNewGame = useCallback(() => {
    const best = loadBestDays();
    worldRef.current = createInitialWorld('playing', best);
    setShowWorkbench(false);
  }, []);

  const toggleMute = useCallback(() => {
    erdoSounds.muted = !erdoSounds.muted;
    setMuted(erdoSounds.muted);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const activeEl = doc.fullscreenElement || doc.webkitFullscreenElement;
    if (activeEl) {
      if (doc.exitFullscreen) {
        doc.exitFullscreen().catch(() => {});
      } else if (doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen();
      }
      return;
    }

    const el = rootRef.current as (HTMLDivElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    }) | null;
    if (!el) return;
    if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    } else if (el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
    }
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    };
  }, []);

  // Keyboard listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      if (k === 'e' || k === ' ') {
        if (!e.repeat) {
          triggerAction();
        }
        return;
      }
      if (k === 'f') {
        if (!e.repeat) {
          digHole();
        }
        return;
      }
      if (k === 'escape') {
        setShowWorkbench(false);
        return;
      }
      keysRef.current.add(k);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [digHole, triggerAction]);

  // Main game loop & canvas resize
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;

    let viewW = stage.clientWidth || 800;
    let viewH = stage.clientHeight || 540;

    const resize = () => {
      if (!stage || !canvas) return;
      viewW = Math.max(300, stage.clientWidth);
      viewH = Math.max(300, stage.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(viewW * dpr);
      canvas.height = Math.floor(viewH * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stage);

    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const w = worldRef.current;
      w.elapsed += dt;

      if (w.phase === 'playing') {
        // Day/night progression (~90s per full day)
        w.timeOfDay += dt / 90;
        if (w.timeOfDay >= 1) {
          w.timeOfDay -= 1;
          w.day += 1;
          if (w.day > w.bestDays) {
            w.bestDays = w.day;
            saveBestDays(w.day);
          }
          addFloatingText(w.player.x, w.player.y - 42, `☀️ ${w.day}. nap!`, '#faf089');
        }

        // Resting in tent
        if (w.isResting) {
          w.restTimer -= dt;
          w.energy = Math.min(100, w.energy + 34 * dt);
          w.health = Math.min(100, w.health + 10 * dt);
          w.timeOfDay += dt * 0.14;
          if (w.timeOfDay >= 1) {
            w.timeOfDay -= 1;
            w.day += 1;
            if (w.day > w.bestDays) {
              w.bestDays = w.day;
              saveBestDays(w.day);
            }
          }
          if (w.restTimer <= 0) {
            w.isResting = false;
            addFloatingText(w.player.x, w.player.y - 34, '⚡ Kipihented magad!', '#9ae6b4');
          }
        } else {
          // Player movement
          let ix = 0;
          let iy = 0;
          const keys = keysRef.current;
          if (keys.has('w') || keys.has('arrowup')) iy -= 1;
          if (keys.has('s') || keys.has('arrowdown')) iy += 1;
          if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
          if (keys.has('d') || keys.has('arrowright')) ix += 1;

          if (joystickRef.current.active) {
            ix += joystickRef.current.dx;
            iy += joystickRef.current.dy;
          }

          if (Math.hypot(ix, iy) > 0.1) {
            w.player.targetX = null;
            w.player.targetY = null;
          } else if (w.player.targetX !== null && w.player.targetY !== null) {
            const dx = w.player.targetX - w.player.x;
            const dy = w.player.targetY - w.player.y;
            const d = Math.hypot(dx, dy);
            if (d < 10) {
              w.player.targetX = null;
              w.player.targetY = null;
            } else {
              ix = dx / d;
              iy = dy / d;
            }
          }

          const mag = Math.hypot(ix, iy);
          if (mag > 0.08) {
            const nx = ix / Math.max(1, mag);
            const ny = iy / Math.max(1, mag);
            const speed = w.energy > 12 ? 175 : 112;
            w.player.vx = nx * speed;
            w.player.vy = ny * speed;
            w.player.facingX = nx;
            w.player.facingY = ny;
            w.player.walkCycle += dt * 11;
            w.energy = Math.max(0, w.energy - 0.55 * dt);
          } else {
            w.player.vx = 0;
            w.player.vy = 0;
          }

          // Move & resolve collisions
          let nextX = Math.max(32, Math.min(WORLD_WIDTH - 32, w.player.x + w.player.vx * dt));
          let nextY = Math.max(36, Math.min(WORLD_HEIGHT - 24, w.player.y + w.player.vy * dt));

          // Stream western bank boundary so player stays on land
          const streamLimit = getStreamCenterX(nextY) - 38;
          if (nextX > streamLimit) {
            nextX = streamLimit;
          }

          // Tree collisions
          for (const tree of w.trees) {
            const dx = nextX - tree.x;
            const dy = nextY - tree.y;
            const minD = tree.radius + 8;
            const d = Math.hypot(dx, dy);
            if (d < minD && d > 0.001) {
              nextX = tree.x + (dx / d) * minD;
              nextY = tree.y + (dy / d) * minD;
            }
          }

          // Campfire & tent collisions
          const fireDx = nextX - CAMPFIRE_X;
          const fireDy = nextY - CAMPFIRE_Y;
          const fireD = Math.hypot(fireDx, fireDy);
          if (fireD < 26 && fireD > 0.001) {
            nextX = CAMPFIRE_X + (fireDx / fireD) * 26;
            nextY = CAMPFIRE_Y + (fireDy / fireD) * 26;
          }

          const tentDx = nextX - TENT_X;
          const tentDy = nextY - TENT_Y;
          const tentD = Math.hypot(tentDx, tentDy);
          if (tentD < 36 && tentD > 0.001) {
            nextX = TENT_X + (tentDx / tentD) * 36;
            nextY = TENT_Y + (tentDy / tentD) * 36;
          }

          const benchDx = nextX - WORKBENCH_X;
          const benchDy = nextY - WORKBENCH_Y;
          const benchD = Math.hypot(benchDx, benchDy);
          if (benchD < 28 && benchD > 0.001) {
            nextX = WORKBENCH_X + (benchDx / benchD) * 28;
            nextY = WORKBENCH_Y + (benchDy / benchD) * 28;
          }

          for (const m of w.mountains) {
            const mdx = nextX - m.x;
            const mdy = nextY - m.y;
            const minD = m.radius * 0.86 + 10;
            const md = Math.hypot(mdx, mdy);
            if (md < minD && md > 0.001) {
              nextX = m.x + (mdx / md) * minD;
              nextY = m.y + (mdy / md) * minD;
            }
          }

          w.player.x = nextX;
          w.player.y = nextY;
        }

        if (w.player.actionTimer > 0) {
          w.player.actionTimer = Math.max(0, w.player.actionTimer - dt);
        }

        // Campfire burn & embers
        if (w.fire > 0) {
          w.fire = Math.max(0, w.fire - 1.15 * dt);
          w.emberTimer -= dt;
          if (w.emberTimer <= 0) {
            w.emberTimer = 0.22 + Math.random() * 0.25;
            w.particles.push({
              x: CAMPFIRE_X + (Math.random() - 0.5) * 14,
              y: CAMPFIRE_Y - 12,
              vx: (Math.random() - 0.5) * 14,
              vy: -24 - Math.random() * 24,
              life: 0.7 + Math.random() * 0.5,
              maxLife: 1.2,
              size: 1.6 + Math.random() * 1.6,
              color: Math.random() < 0.5 ? '#ffab00' : '#ff5722',
              alpha: 0.9,
            });
          }
        }

        // Hunger & warmth survival stats
        w.hunger = Math.max(0, w.hunger - 0.82 * dt);

        const nightFactor = getNightFactor(w.timeOfDay);
        const distFire = Math.hypot(w.player.x - CAMPFIRE_X, w.player.y - CAMPFIRE_Y);
        const isWarm = w.fire > 5 && distFire < 170;

        if (nightFactor > 0.35 && !isWarm && !w.isResting) {
          w.health = Math.max(0, w.health - 1.1 * dt);
        }

        if (w.hunger <= 0) {
          w.health = Math.max(0, w.health - 2.3 * dt);
        } else if (w.hunger > 45 && w.energy > 25 && (isWarm || nightFactor < 0.25)) {
          w.health = Math.min(100, w.health + 0.75 * dt);
        }

        if (w.health <= 0) {
          w.phase = 'gameover';
          w.causeOfDeath =
            w.hunger <= 0
              ? 'Elfogyott az élelmed és túl éhes lettél.'
              : 'Kihűltél a sötét éjszakai erdőben.';
          if (w.day > w.bestDays) {
            w.bestDays = w.day;
            saveBestDays(w.day);
          }
          erdoSounds.playGameOver();
        }

        // Respawn forage nodes, mountains & tree chop cooldowns
        for (const node of w.nodes) {
          if (!node.available) {
            node.respawnTimer -= dt;
            if (node.respawnTimer <= 0) {
              node.available = true;
            }
          }
        }
        for (const m of w.mountains) {
          if (m.stoneLeft <= 0) {
            m.respawnTimer -= dt;
            if (m.respawnTimer <= 0) {
              m.stoneLeft = m.maxStone;
            }
          }
        }
        for (const t of w.trees) {
          if (t.chopCooldown > 0) {
            t.chopCooldown = Math.max(0, t.chopCooldown - dt);
          }
        }
      }

      // Update particles & floating texts
      for (let i = w.particles.length - 1; i >= 0; i--) {
        const p = w.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) w.particles.splice(i, 1);
      }

      for (let i = w.floatingTexts.length - 1; i >= 0; i--) {
        const ft = w.floatingTexts[i];
        ft.y -= 24 * dt;
        ft.life -= dt;
        if (ft.life <= 0) w.floatingTexts.splice(i, 1);
      }

      // Camera centered on player
      const cam: Camera = {
        x: Math.max(0, Math.min(WORLD_WIDTH - viewW, w.player.x - viewW / 2)),
        y: Math.max(0, Math.min(WORLD_HEIGHT - viewH, w.player.y - viewH / 2)),
        width: viewW,
        height: viewH,
      };

      const { action: nearbyAction, nearFire } = computeNearbyAction(w);

      // Render
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = canvas.width / viewW;
        ctx.save();
        ctx.scale(dpr, dpr);
        renderErdoWorld(ctx, w, cam, nearbyAction);
        ctx.restore();
      }

      // Sync React HUD at ~12 fps
      hudTimer += dt;
      if (hudTimer >= 0.08 || w.phase !== 'playing') {
        hudTimer = 0;
        setHud({
          phase: w.phase,
          health: Math.round(w.health),
          hunger: Math.round(w.hunger),
          energy: Math.round(w.energy),
          fire: Math.round(w.fire),
          day: w.day,
          bestDays: w.bestDays,
          timeOfDay: w.timeOfDay,
          isResting: w.isResting,
          inventory: { ...w.inventory },
          tools: { ...w.tools },
          nearbyAction,
          nearCampfire: nearFire,
          causeOfDeath: w.causeOfDeath,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [addFloatingText, computeNearbyAction]);

  // Tap/click on canvas to walk
  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const w = worldRef.current;
    if (w.phase !== 'playing' || w.isResting) return;
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;

    const rect = canvas.getBoundingClientRect();
    const viewW = stage.clientWidth;
    const viewH = stage.clientHeight;
    const camX = Math.max(0, Math.min(WORLD_WIDTH - viewW, w.player.x - viewW / 2));
    const camY = Math.max(0, Math.min(WORLD_HEIGHT - viewH, w.player.y - viewH / 2));

    const worldX = camX + (e.clientX - rect.left);
    const worldY = camY + (e.clientY - rect.top);
    w.player.targetX = worldX;
    w.player.targetY = worldY;
  };

  // Virtual joystick handlers
  const handleJoyDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joystickRef.current = {
      active: true,
      dx: 0,
      dy: 0,
      pointerId: e.pointerId,
      originX: rect.left + rect.width / 2,
      originY: rect.top + rect.height / 2,
    };
  };

  const handleJoyMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const joy = joystickRef.current;
    if (!joy.active || joy.pointerId !== e.pointerId) return;
    const maxR = 34;
    let dx = e.clientX - joy.originX;
    let dy = e.clientY - joy.originY;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    joy.dx = dx / maxR;
    joy.dy = dy / maxR;
    setJoyKnob({ x: dx, y: dy });
  };

  const handleJoyUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const joy = joystickRef.current;
    if (joy.pointerId !== e.pointerId) return;
    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;
    joy.pointerId = null;
    setJoyKnob({ x: 0, y: 0 });
  };

  const timeInfo = getTimeLabel(hud.timeOfDay);

  return (
    <div className="erdo-root" ref={rootRef}>
      {/* Top survival HUD */}
      <div className="erdo-hud">
        <div className="erdo-hud-bars">
          <div className="erdo-stat" title="Életerő">
            <span>❤️</span>
            <div className="erdo-bar">
              <div className="erdo-bar-fill health" style={{ width: `${hud.health}%` }} />
            </div>
            <span className="erdo-stat-val">{hud.health}</span>
          </div>
          <div className="erdo-stat" title="Éhség">
            <span>🍗</span>
            <div className="erdo-bar">
              <div className="erdo-bar-fill hunger" style={{ width: `${hud.hunger}%` }} />
            </div>
            <span className="erdo-stat-val">{hud.hunger}</span>
          </div>
          <div className="erdo-stat" title="Energia">
            <span>⚡</span>
            <div className="erdo-bar">
              <div className="erdo-bar-fill energy" style={{ width: `${hud.energy}%` }} />
            </div>
            <span className="erdo-stat-val">{hud.energy}</span>
          </div>
          <div className="erdo-stat" title="Tábortűz">
            <span>🔥</span>
            <div className="erdo-bar">
              <div className="erdo-bar-fill fire" style={{ width: `${hud.fire}%` }} />
            </div>
            <span className="erdo-stat-val">{hud.fire}%</span>
          </div>
        </div>

        <div className="erdo-hud-meta">
          <div className="erdo-day-badge">
            <span>{timeInfo.icon}</span>
            <span>
              {hud.day}. nap · {timeInfo.label}
            </span>
          </div>
          <button
            type="button"
            className="erdo-mute-btn"
            onClick={toggleMute}
            aria-label={muted ? 'Hang bekapcsolása' : 'Némítás'}
            title={muted ? 'Hang bekapcsolása' : 'Némítás'}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button
            type="button"
            className="erdo-mute-btn"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Kilépés a teljes képernyőből' : 'Teljes képernyő'}
            title={isFullscreen ? 'Kilépés a teljes képernyőből' : 'Teljes képernyő'}
          >
            {isFullscreen ? '🗗' : '⛶'}
          </button>
        </div>
      </div>

      {/* Main Canvas Stage */}
      <div className="erdo-stage" ref={stageRef}>
        <canvas
          ref={canvasRef}
          className="erdo-canvas"
          onPointerDown={handleCanvasPointerDown}
        />

        {/* Touch Joystick & Context Action Button */}
        {hud.phase === 'playing' && !hud.isResting && (
          <>
            <div
              className="erdo-joystick"
              onPointerDown={handleJoyDown}
              onPointerMove={handleJoyMove}
              onPointerUp={handleJoyUp}
              onPointerCancel={handleJoyUp}
            >
              <div
                className="erdo-joystick-knob"
                style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
              />
            </div>

            <div className="erdo-action-cluster">
              {hud.tools.shovel && (
                <button
                  type="button"
                  className="erdo-sub-action-btn"
                  onClick={digHole}
                  title="Lyuk ásása (F)"
                >
                  🪏 Lyuk ásása
                </button>
              )}
              {hud.nearCampfire && hud.inventory.stick > 0 && hud.fire < 95 && (
                <button
                  type="button"
                  className="erdo-sub-action-btn"
                  onClick={stokeFire}
                >
                  🔥 +Gally
                </button>
              )}
              <button
                type="button"
                className={`erdo-action-btn ${hud.nearbyAction ? 'ready' : ''}`}
                disabled={!hud.nearbyAction}
                onClick={triggerAction}
              >
                <span className="erdo-action-icon">
                  {hud.nearbyAction ? hud.nearbyAction.icon : '🌲'}
                </span>
                <span className="erdo-action-label">
                  {hud.nearbyAction ? hud.nearbyAction.label : 'Keresgélj!'}
                </span>
              </button>
            </div>
          </>
        )}

        {/* Workbench Crafting Modal */}
        {showWorkbench && hud.phase === 'playing' && (
          <div className="erdo-overlay" onClick={() => setShowWorkbench(false)}>
            <div className="erdo-card erdo-craft-card" onClick={(e) => e.stopPropagation()}>
              <div className="erdo-card-emoji">🔨🪵🪨</div>
              <h2>Barkácsasztal</h2>
              <p>
                Készíts szerszámokat fából (gallyból) és bányászott kőből!
                <br />
                Készleted: <strong>{hud.inventory.stick} 🪵</strong> · <strong>{hud.inventory.stone} 🪨</strong>
              </p>

              <div className="erdo-craft-list">
                <div className="erdo-craft-row">
                  <div className="erdo-craft-info">
                    <strong>⛏️ Kőcsákány</strong>
                    <span>Könnyebb bányászat (+3 kő / ütés)</span>
                    <small>Ára: 2 🪵 + 2 🪨</small>
                  </div>
                  <button
                    type="button"
                    className="erdo-craft-btn"
                    disabled={hud.tools.pickaxe || hud.inventory.stick < 2 || hud.inventory.stone < 2}
                    onClick={() => craftTool('pickaxe')}
                  >
                    {hud.tools.pickaxe ? '✅ Kész' : 'Elkészítés'}
                  </button>
                </div>

                <div className="erdo-craft-row">
                  <div className="erdo-craft-info">
                    <strong>🪓 Kőfejsze</strong>
                    <span>Fákból sok gallyat vághatsz (+3 🪵)</span>
                    <small>Ára: 2 🪵 + 2 🪨</small>
                  </div>
                  <button
                    type="button"
                    className="erdo-craft-btn"
                    disabled={hud.tools.axe || hud.inventory.stick < 2 || hud.inventory.stone < 2}
                    onClick={() => craftTool('axe')}
                  >
                    {hud.tools.axe ? '✅ Kész' : 'Elkészítés'}
                  </button>
                </div>

                <div className="erdo-craft-row">
                  <div className="erdo-craft-info">
                    <strong>🪏 Ásó</strong>
                    <span>Lyukat áshatsz (F), földet és gyökeret találhatsz</span>
                    <small>Ára: 2 🪵 + 1 🪨</small>
                  </div>
                  <button
                    type="button"
                    className="erdo-craft-btn"
                    disabled={hud.tools.shovel || hud.inventory.stick < 2 || hud.inventory.stone < 1}
                    onClick={() => craftTool('shovel')}
                  >
                    {hud.tools.shovel ? '✅ Kész' : 'Elkészítés'}
                  </button>
                </div>
              </div>

              <button type="button" className="erdo-start-btn" onClick={() => setShowWorkbench(false)}>
                Bezárás
              </button>
            </div>
          </div>
        )}

        {/* Title Overlay */}
        {hud.phase === 'title' && (
          <div className="erdo-overlay">
            <div className="erdo-card">
              <div className="erdo-card-emoji">🏕️🔥🌲</div>
              <h2>Erdei túlélő</h2>
              <p>
                Egyedül élsz egy sűrű erdőben, ahol csak egy kis sátrad és egy
                tábortüzed van. Keresgélj bogyókat, gombát, mogyorót, halat és
                gallyakat, tarts életben a tüzet, és éld túl a napokat!
              </p>
              <ul className="erdo-tips">
                <li>🕹️ Mozgás: <strong>WASD / Nyilak</strong>, kattintás, vagy a bal alsó joystick</li>
                <li>✨ Gyűjtés / Sütés / Pihenés: <strong>E / Szóköz</strong> vagy a jobb alsó gomb</li>
                <li>🍽️ Evés: kattints az alsó hátizsákban lévő ételekre</li>
              </ul>
              {hud.bestDays > 0 && (
                <div className="erdo-best">🏆 Rekord: {hud.bestDays} nap</div>
              )}
              <button type="button" className="erdo-start-btn" onClick={startNewGame}>
                Indulás az erdőbe!
              </button>
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {hud.phase === 'gameover' && (
          <div className="erdo-overlay">
            <div className="erdo-card">
              <div className="erdo-card-emoji">🌙🕯️</div>
              <h2>Vége a kalandnak</h2>
              <p>{hud.causeOfDeath}</p>
              <div className="erdo-best">
                Túlélve: <strong>{hud.day} nap</strong> · Rekord: <strong>{hud.bestDays} nap</strong>
              </div>
              <button type="button" className="erdo-start-btn" onClick={startNewGame}>
                🔄 Új játék
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Inventory / Backpack Bar */}
      <div className="erdo-inventory">
        <button
          type="button"
          className="erdo-inv-slot"
          disabled={hud.inventory.cooked_meal <= 0}
          onClick={() => eatItem('cooked_meal')}
          title="Sült étel elfogyasztása (+44 Éhség, +16 Energia, +12 Életerő)"
        >
          <span className="erdo-inv-icon">🍲</span>
          <span className="erdo-inv-name">Sült</span>
          <span className="erdo-inv-count">{hud.inventory.cooked_meal}</span>
        </button>

        <button
          type="button"
          className="erdo-inv-slot"
          disabled={hud.inventory.berry <= 0}
          onClick={() => eatItem('berry')}
          title="Bogyó evése (+14 Éhség) vagy süsd meg a tűznél!"
        >
          <span className="erdo-inv-icon">🍓</span>
          <span className="erdo-inv-name">Bogyó</span>
          <span className="erdo-inv-count">{hud.inventory.berry}</span>
        </button>

        <button
          type="button"
          className="erdo-inv-slot"
          disabled={hud.inventory.nut <= 0}
          onClick={() => eatItem('nut')}
          title="Mogyoró evése (+18 Éhség, +8 Energia)"
        >
          <span className="erdo-inv-icon">🌰</span>
          <span className="erdo-inv-name">Mogyoró</span>
          <span className="erdo-inv-count">{hud.inventory.nut}</span>
        </button>

        <button
          type="button"
          className="erdo-inv-slot"
          disabled={hud.inventory.mushroom <= 0}
          onClick={() => eatItem('mushroom')}
          title="Gomba evése (+10 Éhség) — sütve sokkal finomabb!"
        >
          <span className="erdo-inv-icon">🍄</span>
          <span className="erdo-inv-name">Gomba</span>
          <span className="erdo-inv-count">{hud.inventory.mushroom}</span>
        </button>

        <button
          type="button"
          className="erdo-inv-slot"
          disabled={hud.inventory.fish <= 0}
          onClick={() => eatItem('fish')}
          title="Pisztráng — süsd meg a tábortűznél!"
        >
          <span className="erdo-inv-icon">🐟</span>
          <span className="erdo-inv-name">Hal</span>
          <span className="erdo-inv-count">{hud.inventory.fish}</span>
        </button>

        <button
          type="button"
          className="erdo-inv-slot"
          disabled={hud.inventory.root <= 0}
          onClick={() => eatItem('root')}
          title="Erdei gyökér (+22 Éhség, +6 Energia)"
        >
          <span className="erdo-inv-icon">🥕</span>
          <span className="erdo-inv-name">Gyökér</span>
          <span className="erdo-inv-count">{hud.inventory.root}</span>
        </button>

        <div
          className="erdo-inv-slot static"
          title="Gallyak a tábortűzhöz és barkácsoláshoz"
        >
          <span className="erdo-inv-icon">🪵</span>
          <span className="erdo-inv-name">Gally</span>
          <span className="erdo-inv-count">{hud.inventory.stick}</span>
        </div>

        <div
          className="erdo-inv-slot static"
          title="Bányászott kő a barkácsasztalhoz"
        >
          <span className="erdo-inv-icon">🪨</span>
          <span className="erdo-inv-name">Kő</span>
          <span className="erdo-inv-count">{hud.inventory.stone}</span>
        </div>

        <div
          className="erdo-inv-slot static"
          title="Kiásott föld"
        >
          <span className="erdo-inv-icon">🟫</span>
          <span className="erdo-inv-name">Föld</span>
          <span className="erdo-inv-count">{hud.inventory.dirt}</span>
        </div>
      </div>
    </div>
  );
}

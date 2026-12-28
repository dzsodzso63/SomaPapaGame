import { useCallback, useEffect, useRef, useState } from 'react';
import { drawWobblyCharacter } from './drawWobblyCharacter';
import {
  drawAnimal,
  drawJobTarget,
  drawParticles,
  drawTerrain,
  drawVehicle,
  drawWorldObject,
  EARTH_ROAD_SEGMENTS,
} from './drawWorld';
import {
  drawFurnitureItem,
  drawHouseRoom,
  FURNITURE_CATALOG,
  loadHouseInteriors,
  loadOutfit,
  OUTFIT_COLORS,
  ROOM_HALF_H,
  ROOM_HALF_W,
  saveHouseInteriors,
  saveOutfit,
  VILLA_HALF_H,
  VILLA_HALF_W,
} from './houseData';
import {
  drawFollowingPet,
  loadPetsData,
  PET_CATALOG,
  savePetsData,
  type OwnedPet,
  type PetCatalogItem,
  type PetsSaveData,
} from './petData';
import type { Camera } from './projection';
import {
  evaluateQuests,
  loadQuestStats,
  saveQuestStats,
  type QuestStats,
} from './quests';
import { somaSounds } from './soundEffects';
import type {
  ActiveJob,
  Animal,
  FurnitureItem,
  FurnitureKind,
  GlassesKind,
  HatKind,
  JobKind,
  OutfitConfig,
  OutfitStyle,
  Particle,
  PlayerState,
  QuestItem,
  Vehicle,
  WorldObject,
} from './types';
import {
  drawMallInterior,
  FOOD_ITEMS,
  loadEconomy,
  MALL_HALF_H,
  MALL_HALF_W,
  MALL_STALLS,
  saveEconomy,
  SHOP_ITEMS,
  type EconomyState,
  type FoodMenuItem,
  type ShopCategory,
  type ShopItem,
} from './shopData';
import {
  createSpaceAnimals,
  createSpaceObjects,
  createSpaceVehicles,
  drawRocket,
  drawSpaceTerrain,
  SPACE_CONFIG,
} from './spaceData';
import {
  CHARACTER_COLORS,
  createGrassPatches,
  createInitialAnimals,
  createInitialVehicles,
  createInitialWorldObjects,
  WORLD_CONFIG,
} from './worldData';
import './SomaVilagaApp.css';

const PLAYER_RADIUS = 20;
const MOVE_ACCEL = 1950;
const AIR_ACCEL = 1150;
const MAX_SPEED = 290;
const GROUND_FRICTION = 9.5;
const AIR_FRICTION = 2.2;
const GRAVITY = 1580;
const JUMP_VELOCITY = 540;
const TRAMPOLINE_VELOCITY = 820;

function createInitialPlayer(color: string, outfit: OutfitConfig): PlayerState {
  return {
    x: 0,
    y: 40,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: Math.PI / 2,
    onGround: true,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    leanX: 0,
    leanY: 0,
    leanVelX: 0,
    leanVelY: 0,
    headOffX: 0,
    headOffY: 0,
    headVelX: 0,
    headVelY: 0,
    squash: 1,
    squashVel: 0,
    walkPhase: 0,
    wobbleTime: 0,
    flopTimer: 0,
    blinkTimer: 2.5,
    isBlinking: false,
    isSwimming: false,
    drivingVehicleId: null,
    ridingAnimalId: null,
    insideHouseId: null,
    inSpace: false,
    rocketLaunchTimer: 0,
    hunger: 10,
    color,
    outfit,
  };
}

export function SomaVilagaApp() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [selectedColor, setSelectedColor] = useState(CHARACTER_COLORS[0].hex);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [nearbyVehicle, setNearbyVehicle] = useState<{ id: string; name: string } | null>(null);
  const [drivingVehicle, setDrivingVehicle] = useState<{ id: string; name: string } | null>(null);
  const [nearbyRideable, setNearbyRideable] = useState<{
    id: string;
    name: string;
    kind: 'horse' | 'bear';
  } | null>(null);
  const [ridingAnimal, setRidingAnimal] = useState<{
    id: string;
    name: string;
    kind: 'horse' | 'bear';
  } | null>(null);
  const [questsOpen, setQuestsOpen] = useState(false);
  const initialStatsRef = useRef<QuestStats | null>(null);
  if (!initialStatsRef.current) {
    initialStatsRef.current = loadQuestStats();
  }
  const [quests, setQuests] = useState<QuestItem[]>(() =>
    evaluateQuests(initialStatsRef.current!)
  );
  const [questToast, setQuestToast] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [sprintToggle, setSprintToggle] = useState(false);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const initialOutfitRef = useRef<OutfitConfig | null>(null);
  if (!initialOutfitRef.current) {
    initialOutfitRef.current = loadOutfit();
  }
  const [outfit, setOutfit] = useState<OutfitConfig>(initialOutfitRef.current);
  const [nearbyHouse, setNearbyHouse] = useState<{ id: string; color: string } | null>(null);
  const [insideHouse, setInsideHouse] = useState<{ id: string; color: string } | null>(null);
  const [nearbyRocket, setNearbyRocket] = useState(false);
  const [inSpace, setInSpace] = useState(false);
  const [insideMall, setInsideMall] = useState(false);
  const [nearbyMall, setNearbyMall] = useState(false);
  const [nearbyShopInfo, setNearbyShopInfo] = useState<{
    category: ShopCategory;
    name: string;
  } | null>(null);
  const [openShopModal, setOpenShopModal] = useState<{
    category: ShopCategory;
    name: string;
  } | null>(null);
  const [jobsOpen, setJobsOpen] = useState(false);
  const [activeJob, setActiveJob] = useState<ActiveJob | null>(null);
  const [jobHudText, setJobHudText] = useState<string>('');
  const [petsOpen, setPetsOpen] = useState(false);
  const [todoOpen, setTodoOpen] = useState(false);
  const [hungerHud, setHungerHud] = useState(10);

  const initialPetsRef = useRef<PetsSaveData | null>(null);
  if (!initialPetsRef.current) {
    initialPetsRef.current = loadPetsData();
  }
  const [petsData, setPetsData] = useState<PetsSaveData>(initialPetsRef.current);

  const initialEconomyRef = useRef<EconomyState | null>(null);
  if (!initialEconomyRef.current) {
    initialEconomyRef.current = loadEconomy();
  }
  const [economy, setEconomy] = useState<EconomyState>(initialEconomyRef.current);

  // Játékállapot ref-ek (60fps loop-hoz újrarenderelés nélkül)
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const showMapRef = useRef(false);
  const sprintToggleRef = useRef(false);
  const economyRef = useRef<EconomyState>(initialEconomyRef.current);
  const insideMallRef = useRef(false);
  const nearbyMallRef = useRef(false);
  const nearbyStallIdRef = useRef<string | null>(null);
  const nearbyShopRef = useRef<{ category: ShopCategory; name: string } | null>(null);
  const activeJobRef = useRef<ActiveJob | null>(null);
  const petsDataRef = useRef<PetsSaveData>(initialPetsRef.current);
  const petPosRef = useRef<{ x: number; y: number; z: number; facing: number; isMoving: boolean }>({
    x: -45,
    y: 45,
    z: 0,
    facing: 0,
    isMoving: false,
  });
  const playerRef = useRef<PlayerState>(
    createInitialPlayer(CHARACTER_COLORS[0].hex, initialOutfitRef.current)
  );
  const houseInteriorsRef = useRef<Record<string, FurnitureItem[]>>(loadHouseInteriors());
  const nearbyHouseIdRef = useRef<string | null>(null);
  const nearbyRocketRef = useRef(false);
  const outdoorReturnPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 40 });
  const spaceObjectsRef = useRef<WorldObject[]>(createSpaceObjects());
  const spaceVehiclesRef = useRef<Vehicle[]>(createSpaceVehicles());
  const spaceAnimalsRef = useRef<Animal[]>(createSpaceAnimals());
  const objectsRef = useRef<WorldObject[]>(
    createInitialWorldObjects().filter(
      (obj) =>
        obj.kind !== 'star' || !initialStatsRef.current!.collectedStarIds.has(obj.id)
    )
  );
  const vehiclesRef = useRef<Vehicle[]>(createInitialVehicles());
  const animalsRef = useRef<Animal[]>(createInitialAnimals());
  const grassRef = useRef(createGrassPatches());
  const particlesRef = useRef<Particle[]>([]);
  const cameraRef = useRef<Camera>({ x: 0, y: 40, zoom: 1, width: 960, height: 600 });
  const nearbyIdRef = useRef<string | null>(null);
  const nearbyRideIdRef = useRef<string | null>(null);
  const questStatsRef = useRef<QuestStats>(initialStatsRef.current);
  const completedQuestIdsRef = useRef<Set<string>>(
    new Set(
      evaluateQuests(initialStatsRef.current)
        .filter((q) => q.completed)
        .map((q) => q.id)
    )
  );
  const questSyncTimerRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);

  const keysRef = useRef<Set<string>>(new Set());
  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyPointerIdRef = useRef<number | null>(null);

  const spawnDust = useCallback(
    (x: number, y: number, z: number, count: number, color = '#f1f5f9') => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 25 + Math.random() * 65;
        particlesRef.current.push({
          x,
          y,
          z: z + 2,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          vz: 30 + Math.random() * 70,
          size: 3.5 + Math.random() * 4.5,
          color,
          alpha: 0.85,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
        });
      }
    },
    []
  );

  const triggerJump = useCallback(() => {
    const p = playerRef.current;
    if (p.drivingVehicleId) {
      const activeVehicles = p.inSpace ? spaceVehiclesRef.current : vehiclesRef.current;
      const veh = activeVehicles.find((v) => v.id === p.drivingVehicleId);
      if (veh && (veh.z <= 2 || veh.kind === 'flyingcar')) {
        veh.vz = veh.kind === 'flyingcar' ? 380 : 260;
        somaSounds.playHorn();
      }
      return;
    }
    if (p.ridingAnimalId) {
      const anim = animalsRef.current.find((a) => a.id === p.ridingAnimalId);
      if (anim && anim.z <= 2) {
        anim.vz = 560;
        spawnDust(anim.x, anim.y, anim.z, 6);
        somaSounds.playJump();
      }
      return;
    }
    p.jumpBufferTimer = 0.14;
  }, [spawnDust]);

  const toggleVehicle = useCallback(() => {
    const p = playerRef.current;
    if (p.drivingVehicleId) {
      // Kiszállás a járműből
      const veh = vehiclesRef.current.find((v) => v.id === p.drivingVehicleId);
      p.drivingVehicleId = null;
      setDrivingVehicle(null);
      if (veh) {
        p.x = veh.x;
        p.y = veh.y + veh.radius + 22;
        p.z = 12;
        p.vz = 220;
        p.vx = 0;
        p.vy = 0;
        p.onGround = false;
      }
      somaSounds.playEnterVehicle();
      return;
    }

    if (p.ridingAnimalId) {
      // Leszállás az állatról
      const anim = animalsRef.current.find((a) => a.id === p.ridingAnimalId);
      p.ridingAnimalId = null;
      setRidingAnimal(null);
      if (anim) {
        p.x = anim.x;
        p.y = anim.y + 42;
        p.z = 12;
        p.vz = 220;
        p.vx = 0;
        p.vy = 0;
        p.onGround = false;
      }
      somaSounds.playEnterVehicle();
      return;
    }

    // Beszállás a legközelebbi járműbe
    const activeVehicles = p.inSpace ? spaceVehiclesRef.current : vehiclesRef.current;
    const targetId = nearbyIdRef.current;
    if (targetId) {
      const veh = activeVehicles.find((v) => v.id === targetId);
      if (!veh) return;
      veh.npcDriverColor = undefined;
      p.drivingVehicleId = veh.id;
      p.isSwimming = false;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      setDrivingVehicle({ id: veh.id, name: veh.name });
      somaSounds.playEnterVehicle();
      return;
    }

    // Felülés a legközelebbi nagy állatra
    const activeAnimals = p.inSpace ? spaceAnimalsRef.current : animalsRef.current;
    const rideTargetId = nearbyRideIdRef.current;
    if (rideTargetId) {
      const anim = activeAnimals.find((a) => a.id === rideTargetId);
      if (!anim) return;
      p.ridingAnimalId = anim.id;
      p.isSwimming = false;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      setRidingAnimal({
        id: anim.id,
        name: anim.name ?? 'Állat',
        kind: anim.kind === 'bear' ? 'bear' : 'horse',
      });
      somaSounds.playEnterVehicle();
      return;
    }

    // Kilépés a házból
    if (p.insideHouseId) {
      p.insideHouseId = null;
      setInsideHouse(null);
      p.x = outdoorReturnPosRef.current.x;
      p.y = outdoorReturnPosRef.current.y;
      p.z = 0;
      p.vx = 0;
      p.vy = 0;
      cameraRef.current.x = p.x;
      cameraRef.current.y = p.y;
      somaSounds.playEnterVehicle();
      return;
    }

    // Belépés a közeli házba
    if (nearbyHouseIdRef.current) {
      const house = objectsRef.current.find((o) => o.id === nearbyHouseIdRef.current);
      if (house) {
        outdoorReturnPosRef.current = { x: house.x, y: house.y + 92 };
        p.insideHouseId = house.id;
        p.isSwimming = false;
        p.x = 0;
        p.y = (house.kind === 'villa' ? VILLA_HALF_H : ROOM_HALF_H) - 65;
        p.z = 0;
        p.vx = 0;
        p.vy = 0;
        cameraRef.current.x = 0;
        cameraRef.current.y = 0;
        setInsideHouse({ id: house.id, color: house.color ?? '#ef4444' });
        questStatsRef.current.visitedHouseIds.add(house.id);
        somaSounds.playEnterVehicle();
      }
      return;
    }

    // Kilépés a Plázából
    if (insideMallRef.current) {
      if (nearbyStallIdRef.current) {
        const stall = MALL_STALLS.find((s) => s.id === nearbyStallIdRef.current);
        if (stall) {
          setOpenShopModal({ category: stall.category, name: stall.name });
          return;
        }
      }
      insideMallRef.current = false;
      setInsideMall(false);
      p.x = outdoorReturnPosRef.current.x;
      p.y = outdoorReturnPosRef.current.y;
      p.z = 0;
      p.vx = 0;
      p.vy = 0;
      cameraRef.current.x = p.x;
      cameraRef.current.y = p.y;
      somaSounds.playEnterVehicle();
      return;
    }

    // Belépés a Plázába
    if (nearbyMallRef.current) {
      const mallObj = objectsRef.current.find((o) => o.kind === 'mall');
      if (mallObj) {
        outdoorReturnPosRef.current = { x: mallObj.x, y: mallObj.y + 115 };
        insideMallRef.current = true;
        setInsideMall(true);
        p.isSwimming = false;
        p.x = 0;
        p.y = MALL_HALF_H - 65;
        p.z = 0;
        p.vx = 0;
        p.vy = 0;
        cameraRef.current.x = 0;
        cameraRef.current.y = 0;
        somaSounds.playEnterVehicle();
        return;
      }
    }

    // Kint álló Szépségszalon vagy Bolt megnyitása
    if (nearbyShopRef.current) {
      setOpenShopModal(nearbyShopRef.current);
      return;
    }

    // Rakéta indítása az űrbe / vissza a Földre!
    if (nearbyRocketRef.current && p.rocketLaunchTimer <= 0) {
      p.rocketLaunchTimer = 1.4;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      somaSounds.playRocketLaunch();
    }
  }, []);

  const placeFurniture = useCallback((kind: FurnitureKind) => {
    const p = playerRef.current;
    if (!p.insideHouseId) return;
    const cat = FURNITURE_CATALOG.find((c) => c.kind === kind);
    if (!cat) return;
    const houseId = p.insideHouseId;
    const isVilla = houseId === 'my-luxury-villa';
    const hw = isVilla ? VILLA_HALF_W : ROOM_HALF_W;
    const hh = isVilla ? VILLA_HALF_H : ROOM_HALF_H;
    const list = houseInteriorsRef.current[houseId] ?? [];
    const item: FurnitureItem = {
      id: `furn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      x: Math.max(-hw + 48, Math.min(hw - 48, p.x)),
      y: Math.max(-hh + 40, Math.min(hh - 40, p.y - 35)),
      color: cat.defaultColor,
    };
    houseInteriorsRef.current[houseId] = [...list, item];
    saveHouseInteriors(houseInteriorsRef.current);
    somaSounds.playBonk();
  }, []);

  const removeNearestFurniture = useCallback(() => {
    const p = playerRef.current;
    if (!p.insideHouseId) return;
    const houseId = p.insideHouseId;
    const list = houseInteriorsRef.current[houseId];
    if (!list || list.length === 0) return;

    let bestIdx = list.length - 1;
    let bestDist = 110;
    for (let i = 0; i < list.length; i++) {
      const d = Math.hypot(list[i].x - p.x, list[i].y - p.y);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    list.splice(bestIdx, 1);
    saveHouseInteriors(houseInteriorsRef.current);
    somaSounds.playBonk();
  }, []);

  const addCoins = useCallback((amount: number) => {
    const next: EconomyState = {
      ...economyRef.current,
      coins: economyRef.current.coins + amount,
    };
    economyRef.current = next;
    saveEconomy(next);
    setEconomy(next);
  }, []);

  const buyOrEquipItem = useCallback((item: ShopItem) => {
    const eco = economyRef.current;
    const alreadyOwned = eco.purchasedIds.includes(item.id);
    if (!alreadyOwned) {
      if (eco.coins < item.price) return;
      const next: EconomyState = {
        ...eco,
        coins: eco.coins - item.price,
        purchasedIds: [...eco.purchasedIds, item.id],
        superJump: eco.superJump || item.grantBoost === 'superJump',
        turboSpeed: eco.turboSpeed || item.grantBoost === 'turboSpeed',
      };
      economyRef.current = next;
      saveEconomy(next);
      setEconomy(next);
      somaSounds.playQuestComplete();
    } else {
      somaSounds.playEnterVehicle();
    }

    if (item.applyOutfit) {
      setOutfit((prev) => ({ ...prev, ...item.applyOutfit }));
    }
  }, []);

  const eatFoodItem = useCallback((food: FoodMenuItem) => {
    if (food.price > 0 && economyRef.current.coins < food.price) return;
    if (food.price > 0) {
      const nextEco: EconomyState = {
        ...economyRef.current,
        coins: economyRef.current.coins - food.price,
      };
      economyRef.current = nextEco;
      saveEconomy(nextEco);
      setEconomy(nextEco);
    }
    const p = playerRef.current;
    p.hunger = Math.min(10, p.hunger + food.hungerRestore);
    setHungerHud(Math.ceil(p.hunger));
    somaSounds.playStarPickup();
    setQuestToast(`${food.icon} Finom volt! Kajaszint: ${Math.ceil(p.hunger)}/10`);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setQuestToast(null), 2400);
  }, []);

  const updatePets = useCallback((updater: (prev: PetsSaveData) => PetsSaveData) => {
    const next = updater(petsDataRef.current);
    petsDataRef.current = next;
    savePetsData(next);
    setPetsData(next);
  }, []);

  const buyPet = useCallback(
    (item: PetCatalogItem) => {
      if (economyRef.current.coins < item.price) return;
      const eco: EconomyState = {
        ...economyRef.current,
        coins: economyRef.current.coins - item.price,
      };
      economyRef.current = eco;
      saveEconomy(eco);
      setEconomy(eco);

      const newPet: OwnedPet = {
        id: `pet-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind: item.kind,
        name: item.defaultName,
        color: item.color,
        hunger: 85,
        happiness: 85,
        renamed: false,
      };
      updatePets((prev) => ({
        ...prev,
        pets: [...prev.pets, newPet],
        activePetId: prev.activePetId ?? newPet.id,
        todo: { ...prev.todo, boughtPet: true },
      }));
      somaSounds.playQuestComplete();
    },
    [updatePets]
  );

  const startJob = useCallback((kind: JobKind) => {
    const p = playerRef.current;
    const activeConfig = p.inSpace ? SPACE_CONFIG : WORLD_CONFIG;
    const clampX = (x: number) => Math.max(-activeConfig.halfW + 180, Math.min(activeConfig.halfW - 180, x));
    const clampY = (y: number) => Math.max(-activeConfig.halfH + 180, Math.min(activeConfig.halfH - 180, y));

    let job: ActiveJob;
    if (kind === 'delivery') {
      const ang = Math.random() * Math.PI * 2;
      const dist = 520 + Math.random() * 480;
      job = {
        kind: 'delivery',
        title: '📦 Csomagszállítás',
        reward: 45,
        targets: [{ x: clampX(p.x + Math.cos(ang) * dist), y: clampY(p.y + Math.sin(ang) * dist) }],
        step: 0,
      };
    } else if (kind === 'cleaner') {
      const targets = Array.from({ length: 5 }, (_, idx) => {
        const ang = (idx / 5) * Math.PI * 2 + Math.random() * 0.5;
        const dist = 220 + Math.random() * 260;
        return {
          x: clampX(p.x + Math.cos(ang) * dist),
          y: clampY(p.y + Math.sin(ang) * dist),
          collected: false,
        };
      });
      job = {
        kind: 'cleaner',
        title: '🌿 Kertész munka',
        reward: 60,
        targets,
        step: 0,
      };
    } else {
      const ang1 = Math.random() * Math.PI * 2;
      const ang2 = ang1 + 0.8 + Math.random() * 1.4;
      job = {
        kind: 'taxi',
        title: '🚕 Taxi fuvar',
        reward: 75,
        targets: [
          { x: clampX(p.x + Math.cos(ang1) * 380), y: clampY(p.y + Math.sin(ang1) * 380) },
          { x: clampX(p.x + Math.cos(ang2) * 850), y: clampY(p.y + Math.sin(ang2) * 850) },
        ],
        step: 0,
      };
    }

    activeJobRef.current = job;
    setActiveJob(job);
    setJobsOpen(false);
    somaSounds.playEnterVehicle();
  }, []);

  const teleportToVilla = useCallback(() => {
    const p = playerRef.current;
    if (p.rocketLaunchTimer > 0) return;

    if (p.inSpace) {
      p.inSpace = false;
      setInSpace(false);
    }
    if (insideMallRef.current) {
      insideMallRef.current = false;
      setInsideMall(false);
    }
    if (p.insideHouseId) {
      p.insideHouseId = null;
      setInsideHouse(null);
    }
    if (p.drivingVehicleId) {
      p.drivingVehicleId = null;
      setDrivingVehicle(null);
    }
    if (p.ridingAnimalId) {
      p.ridingAnimalId = null;
      setRidingAnimal(null);
    }

    p.isSwimming = false;
    p.x = 0;
    p.y = 560;
    p.z = 12;
    p.vx = 0;
    p.vy = 0;
    p.vz = 180;
    cameraRef.current.x = 0;
    cameraRef.current.y = 560;
    spawnDust(0, 560, 12, 10, '#facc15');
    somaSounds.playEnterVehicle();
  }, [spawnDust]);

  const syncQuests = useCallback(() => {
    saveQuestStats(questStatsRef.current);
    const evaluated = evaluateQuests(questStatsRef.current);
    let newlyCompletedTitle: string | null = null;
    for (const q of evaluated) {
      if (q.completed && !completedQuestIdsRef.current.has(q.id)) {
        completedQuestIdsRef.current.add(q.id);
        newlyCompletedTitle = q.title;
      }
    }
    setQuests(evaluated);
    if (newlyCompletedTitle) {
      addCoins(50);
      somaSounds.playQuestComplete();
      setQuestToast(`🎉 Küldetés teljesítve: ${newlyCompletedTitle}! (+50 💰)`);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => {
        setQuestToast(null);
      }, 3200);
    }
  }, []);

  const triggerWobble = useCallback(() => {
    const p = playerRef.current;
    p.flopTimer = 0.65;
    p.squashVel += 4.5;
    questStatsRef.current.wobbles += 1;
    if (p.onGround) {
      p.vz = 260;
      p.onGround = false;
      spawnDust(p.x, p.y, p.z, 5, '#fef08a');
    }
    somaSounds.playWobble();
  }, [spawnDust]);

  const triggerHammer = useCallback(() => {
    const p = playerRef.current;
    p.flopTimer = 0.25;
    p.squash = 1.18;
    p.squashVel = -2.5;

    const objects = objectsRef.current;
    let smashedAny = false;
    for (let i = objects.length - 1; i >= 0; i--) {
      const obj = objects[i];
      if (obj.kind !== 'crate') continue;
      if (Math.hypot(obj.x - p.x, obj.y - p.y) <= 105) {
        objects.splice(i, 1);
        smashedAny = true;
        spawnDust(obj.x, obj.y, 18, 10, '#dfa05e');
        spawnDust(obj.x, obj.y, 10, 6, '#7c4d21');
        // Minden második ládából előbukkanhat egy bónusz aranycsillag!
        if (Math.random() < 0.55) {
          objects.push({
            id: `crate-star-${obj.id}`,
            kind: 'star',
            x: obj.x,
            y: obj.y,
            z: 16,
            radius: 22,
            height: 36,
            passable: true,
          });
        }
      }
    }

    if (smashedAny) {
      somaSounds.playSmash();
    } else {
      somaSounds.playBonk();
    }
  }, [spawnDust]);

  // Színváltás szinkronizálása
  useEffect(() => {
    playerRef.current.color = selectedColor;
  }, [selectedColor]);

  useEffect(() => {
    playerRef.current.outfit = outfit;
    saveOutfit(outfit);
  }, [outfit]);

  useEffect(() => {
    showMapRef.current = showMap;
  }, [showMap]);

  useEffect(() => {
    sprintToggleRef.current = sprintToggle;
  }, [sprintToggle]);

  // Hang némítás
  const toggleMute = () => {
    const next = !muted;
    somaSounds.muted = next;
    setMuted(next);
  };

  // Teljes képernyő kezelés
  const toggleFullscreen = async () => {
    const el = stageRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Billentyűzet figyelés
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (
        [
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
          'Space',
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
        ].includes(code)
      ) {
        e.preventDefault();
      }

      if (!keysRef.current.has(code)) {
        keysRef.current.add(code);
        if (code === 'Space') {
          triggerJump();
        } else if (code === 'KeyE') {
          triggerWobble();
        } else if (code === 'KeyQ') {
          triggerHammer();
        } else if (code === 'KeyF') {
          toggleVehicle();
        } else if (code === 'KeyM') {
          setShowMap((prev) => !prev);
        } else if (code === 'KeyH') {
          teleportToVilla();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const handleBlur = () => {
      keysRef.current.clear();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [triggerJump, triggerWobble, triggerHammer, toggleVehicle, teleportToVilla]);

  // Fő játékciklus (fizika + 2.5D rajzolás)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let lastTime = performance.now();

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.round(rect.width * dpr));
      const h = Math.max(240, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      cameraRef.current.width = rect.width;
      cameraRef.current.height = rect.height;
      // Kis képernyőn enyhén távolítunk, hogy több látsszon a világból
      cameraRef.current.zoom = rect.width < 640 ? 0.82 : 1;
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const stepPhysics = (dt: number) => {
      const p = playerRef.current;
      const activeConfig = p.inSpace ? SPACE_CONFIG : WORLD_CONFIG;
      const objects = p.inSpace ? spaceObjectsRef.current : objectsRef.current;
      const vehicles = p.inSpace ? spaceVehiclesRef.current : vehiclesRef.current;
      const animals = p.inSpace ? spaceAnimalsRef.current : animalsRef.current;
      const keys = keysRef.current;

      p.wobbleTime += dt;

      // --- RAKÉTA KILÖVÉSI ANIMÁCIÓ ---
      if (p.rocketLaunchTimer > 0) {
        p.rocketLaunchTimer -= dt;
        const rocket = objects.find((o) => o.kind === 'rocket');
        if (rocket) {
          rocket.z += 480 * dt;
          if (Math.random() < dt * 35) {
            spawnDust(rocket.x, rocket.y, rocket.z, 2, '#f97316');
            spawnDust(rocket.x, rocket.y, Math.max(0, rocket.z - 20), 2, '#e2e8f0');
          }
          cameraRef.current.x = rocket.x;
          cameraRef.current.y = rocket.y - rocket.z * 0.2;
        }
        for (let i = particlesRef.current.length - 1; i >= 0; i--) {
          const pt = particlesRef.current[i];
          pt.life -= dt;
          if (pt.life <= 0) particlesRef.current.splice(i, 1);
          else {
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.z = Math.max(0, pt.z + pt.vz * dt);
          }
        }
        if (p.rocketLaunchTimer <= 0) {
          if (rocket) rocket.z = 0;
          p.inSpace = !p.inSpace;
          setInSpace(p.inSpace);
          p.x = 0;
          p.y = 40;
          p.z = 0;
          p.vx = 0;
          p.vy = 0;
          p.vz = 0;
          p.isSwimming = false;
          cameraRef.current.x = 0;
          cameraRef.current.y = 40;
          nearbyIdRef.current = null;
          setNearbyVehicle(null);
          nearbyRideIdRef.current = null;
          setNearbyRideable(null);
          nearbyHouseIdRef.current = null;
          setNearbyHouse(null);
        }
        return;
      }
      if (p.flopTimer > 0) p.flopTimer = Math.max(0, p.flopTimer - dt);

      // Pislogás
      p.blinkTimer -= dt;
      if (p.blinkTimer <= 0) {
        p.isBlinking = !p.isBlinking;
        p.blinkTimer = p.isBlinking ? 0.12 : 2.2 + Math.random() * 2.5;
      }

      // Irányítás beolvasása (billentyűzet + virtuális joystick)
      let inputX = joyVecRef.current.x;
      let inputY = joyVecRef.current.y;

      if (keys.has('KeyA') || keys.has('ArrowLeft')) inputX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) inputX += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) inputY -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) inputY += 1;

      const inputLen = Math.hypot(inputX, inputY);
      if (inputLen > 1) {
        inputX /= inputLen;
        inputY /= inputLen;
      }

      const limitX = activeConfig.halfW - 72;
      const limitY = activeConfig.halfH - 72;
      const grav = p.inSpace ? GRAVITY * 0.45 : GRAVITY;
      const ponds = objects.filter((o) => o.kind === 'pond' || o.kind === 'pool');

      // --- JÁRMŰ VEZETÉSE ---
      if (p.drivingVehicleId) {
        const veh = vehicles.find((v) => v.id === p.drivingVehicleId);
        if (veh) {
          const prevVx = veh.vx;

          const inPond = ponds.some(
            (pond) => Math.hypot(veh.x - pond.x, veh.y - pond.y) < pond.radius - 10
          );
          const topSpeed = inPond ? veh.maxSpeed * 0.55 : veh.maxSpeed;

          veh.vx += inputX * veh.accel * dt;
          veh.vy += inputY * veh.accel * dt;

          const vDamp = Math.exp(-(inputLen < 0.05 ? 4.8 : 2.2) * dt);
          veh.vx *= vDamp;
          veh.vy *= vDamp;

          const vSpeed = Math.hypot(veh.vx, veh.vy);
          if (vSpeed > topSpeed) {
            veh.vx = (veh.vx / vSpeed) * topSpeed;
            veh.vy = (veh.vy / vSpeed) * topSpeed;
          }

          if (vSpeed > 20) {
            const targetAngle = Math.atan2(veh.vy, veh.vx);
            let diff = targetAngle - veh.angle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            veh.angle += diff * Math.min(1, dt * 10);
            veh.bouncePhase += (vSpeed / 22) * dt;
            if (Math.random() < dt * 12) {
              spawnDust(
                veh.x,
                veh.y,
                veh.z,
                1,
                inPond ? '#bae6fd' : '#e2e8f0'
              );
            }
          }

          veh.vz -= GRAVITY * dt;
          veh.x += veh.vx * dt;
          veh.y += veh.vy * dt;
          veh.z += veh.vz * dt;
          const minVehZ = veh.kind === 'flyingcar' ? 22 : 0;
          if (veh.z <= minVehZ) {
            veh.z = minVehZ;
            veh.vz = 0;
          }

          // Pálya széle
          if (veh.x < -limitX || veh.x > limitX) {
            veh.x = Math.max(-limitX, Math.min(limitX, veh.x));
            veh.vx *= -0.35;
          }
          if (veh.y < -limitY || veh.y > limitY) {
            veh.y = Math.max(-limitY, Math.min(limitY, veh.y));
            veh.vy *= -0.35;
          }

          // Ütközés tárgyakkal és labdákkal
          for (const obj of objects) {
            if (obj.kind === 'ball') {
              const dx = obj.x - veh.x;
              const dy = obj.y - veh.y;
              const dist = Math.hypot(dx, dy);
              const minDist = obj.radius + veh.radius;
              if (dist < minDist) {
                const nx = dist > 0.001 ? dx / dist : 1;
                const ny = dist > 0.001 ? dy / dist : 0;
                obj.x += nx * (minDist - dist);
                obj.y += ny * (minDist - dist);
                obj.vx = nx * Math.max(240, vSpeed * 1.45);
                obj.vy = ny * Math.max(240, vSpeed * 1.45);
                somaSounds.playBonk();
              }
              continue;
            }
            if (obj.passable) continue;
            const dx = veh.x - obj.x;
            const dy = veh.y - obj.y;
            const dist = Math.hypot(dx, dy);
            const minDist = obj.radius + veh.radius;
            if (dist < minDist && veh.z < obj.height - 6) {
              const nx = dist > 0.001 ? dx / dist : 1;
              const ny = dist > 0.001 ? dy / dist : 0;
              veh.x += nx * (minDist - dist);
              veh.y += ny * (minDist - dist);
              const dot = veh.vx * nx + veh.vy * ny;
              if (dot < 0) {
                veh.vx -= dot * nx * 1.1;
                veh.vy -= dot * ny * 1.1;
              }
            }
          }

          // Karakter szinkronizálása a járművel + fej lötyögés
          p.x = veh.x;
          p.y = veh.y;
          p.z = veh.z;
          p.vx = veh.vx;
          p.vy = veh.vy;
          p.facing = veh.angle;
          questStatsRef.current.driveDistance += Math.hypot(veh.vx, veh.vy) * dt;

          // Tavak, csillagok, házak és tábortüzek látogatása járművel is számít
          for (const pond of ponds) {
            if (Math.hypot(veh.x - pond.x, veh.y - pond.y) < pond.radius + 40) {
              questStatsRef.current.visitedPondIds.add(pond.id);
            }
          }
          for (let i = objects.length - 1; i >= 0; i--) {
            const obj = objects[i];
            const dist = Math.hypot(veh.x - obj.x, veh.y - obj.y);
            if (obj.kind === 'star' && dist < obj.radius + veh.radius + 10) {
              objects.splice(i, 1);
              questStatsRef.current.starsCollected += 1;
              questStatsRef.current.collectedStarIds.add(obj.id);
              spawnDust(obj.x, obj.y, 18, 8, '#facc15');
              somaSounds.playStarPickup();
            } else if (obj.kind === 'campfire' && dist < 110) {
              questStatsRef.current.visitedCampfireIds.add(obj.id);
            } else if (obj.kind === 'house' && dist < 140) {
              questStatsRef.current.visitedHouseIds.add(obj.id);
            }
          }

          const ax = (veh.vx - prevVx) / Math.max(dt, 0.008);
          p.headVelX += ((-p.headOffX * 120 - ax * 0.0025) - p.headVelX * 8.5) * dt;
          p.headOffX = Math.max(-0.85, Math.min(0.85, p.headOffX + p.headVelX * dt));
        }

        // Labdák és részecskék frissítése vezetés közben is
        for (const obj of objects) {
          if (obj.kind === 'ball' && (obj.vx || obj.vy)) {
            obj.x += (obj.vx ?? 0) * dt;
            obj.y += (obj.vy ?? 0) * dt;
            const bSpeed = Math.hypot(obj.vx ?? 0, obj.vy ?? 0);
            obj.rollAngle = (obj.rollAngle ?? 0) + (bSpeed * dt) / obj.radius;
            const bDamp = Math.exp(-2.4 * dt);
            obj.vx = (obj.vx ?? 0) * bDamp;
            obj.vy = (obj.vy ?? 0) * bDamp;
            if (bSpeed < 4) {
              obj.vx = 0;
              obj.vy = 0;
            }
          }
        }
        for (let i = particlesRef.current.length - 1; i >= 0; i--) {
          const pt = particlesRef.current[i];
          pt.life -= dt;
          if (pt.life <= 0) {
            particlesRef.current.splice(i, 1);
            continue;
          }
          pt.vz -= 260 * dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.z = Math.max(0, pt.z + pt.vz * dt);
        }

        const cam = cameraRef.current;
        const camSmooth = 1 - Math.exp(-7.5 * dt);
        cam.x += (p.x - cam.x) * camSmooth;
        cam.y += (p.y - cam.y) * camSmooth;

        questSyncTimerRef.current += dt;
        if (questSyncTimerRef.current >= 0.25) {
          questSyncTimerRef.current = 0;
          syncQuests();
        }
        return;
      }

      // --- LOVAGLÁS NAGY ÁLLATON ---
      if (p.ridingAnimalId) {
        const anim = animalsRef.current.find((a) => a.id === p.ridingAnimalId);
        if (anim) {
          const prevVx = anim.vx;
          const isSprinting =
            sprintToggleRef.current ||
            keys.has('ShiftLeft') ||
            keys.has('ShiftRight');
          const topSpeed = (anim.kind === 'horse' ? 500 : 420) * (isSprinting ? 1.35 : 1);
          const accel = anim.kind === 'horse' ? 1750 : 1450;

          anim.vx += inputX * accel * dt;
          anim.vy += inputY * accel * dt;
          const damp = Math.exp(-(inputLen < 0.05 ? 6.5 : 3.0) * dt);
          anim.vx *= damp;
          anim.vy *= damp;

          const aSpd = Math.hypot(anim.vx, anim.vy);
          if (aSpd > topSpeed) {
            anim.vx = (anim.vx / aSpd) * topSpeed;
            anim.vy = (anim.vy / aSpd) * topSpeed;
          }
          if (aSpd > 20) {
            anim.facing = Math.atan2(anim.vy, anim.vx);
            if (anim.z <= 1 && Math.random() < dt * 10) {
              spawnDust(anim.x, anim.y, 0, 1, '#e2e8f0');
            }
          }

          anim.vz -= GRAVITY * dt;
          anim.x = Math.max(-limitX, Math.min(limitX, anim.x + anim.vx * dt));
          anim.y = Math.max(-limitY, Math.min(limitY, anim.y + anim.vy * dt));
          anim.z = Math.max(0, anim.z + anim.vz * dt);
          if (anim.z === 0) anim.vz = 0;

          p.x = anim.x;
          p.y = anim.y;
          p.z = anim.z;
          p.vx = anim.vx;
          p.vy = anim.vy;
          p.facing = anim.facing;
          questStatsRef.current.rideDistance += aSpd * dt;

          const ax = (anim.vx - prevVx) / Math.max(dt, 0.008);
          p.headVelX += ((-p.headOffX * 120 - ax * 0.0025) - p.headVelX * 8.5) * dt;
          p.headOffX = Math.max(-0.85, Math.min(0.85, p.headOffX + p.headVelX * dt));

          for (const pond of ponds) {
            if (Math.hypot(anim.x - pond.x, anim.y - pond.y) < pond.radius + 40) {
              questStatsRef.current.visitedPondIds.add(pond.id);
            }
          }
          for (let i = objects.length - 1; i >= 0; i--) {
            const obj = objects[i];
            const dist = Math.hypot(anim.x - obj.x, anim.y - obj.y);
            if (obj.kind === 'star' && dist < obj.radius + 36) {
              objects.splice(i, 1);
              questStatsRef.current.starsCollected += 1;
              questStatsRef.current.collectedStarIds.add(obj.id);
              spawnDust(obj.x, obj.y, 18, 8, '#facc15');
              somaSounds.playStarPickup();
            } else if (obj.kind === 'campfire' && dist < 105) {
              questStatsRef.current.visitedCampfireIds.add(obj.id);
            } else if (obj.kind === 'house' && dist < 135) {
              questStatsRef.current.visitedHouseIds.add(obj.id);
            }
          }
        }

        const cam = cameraRef.current;
        const camSmooth = 1 - Math.exp(-7.5 * dt);
        cam.x += (p.x - cam.x) * camSmooth;
        cam.y += (p.y - cam.y) * camSmooth;

        questSyncTimerRef.current += dt;
        if (questSyncTimerRef.current >= 0.25) {
          questSyncTimerRef.current = 0;
          syncQuests();
        }
        return;
      }

      // --- HÁZON BELÜLI MOZGÁS ÉS BERENDEZÉS ---
      if (p.insideHouseId) {
        const isSprinting =
          sprintToggleRef.current ||
          keys.has('ShiftLeft') ||
          keys.has('ShiftRight');
        const sprintMult = isSprinting ? 2.1 : 1;
        const accel = (p.onGround ? MOVE_ACCEL : AIR_ACCEL) * sprintMult;
        const friction = p.onGround ? GROUND_FRICTION : AIR_FRICTION;

        const prevVx = p.vx;
        const prevVy = p.vy;
        p.vx += inputX * accel * dt;
        p.vy += inputY * accel * dt;
        const damp = Math.exp(-(inputLen < 0.05 ? friction : friction * 0.45) * dt);
        p.vx *= damp;
        p.vy *= damp;

        const topSpd = MAX_SPEED * sprintMult;
        const spd = Math.hypot(p.vx, p.vy);
        if (spd > topSpd) {
          p.vx = (p.vx / spd) * topSpd;
          p.vy = (p.vy / spd) * topSpd;
        }
        if (inputLen > 0.1) {
          const targetFacing = Math.atan2(inputY, inputX);
          let diff = targetFacing - p.facing;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.facing += diff * Math.min(1, dt * 14);
        }
        if (p.onGround && spd > 18) p.walkPhase += (spd / 28) * dt;

        if (p.onGround) p.coyoteTimer = 0.12;
        else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
        if (p.jumpBufferTimer > 0) p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
        if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
          p.vz = JUMP_VELOCITY;
          p.onGround = false;
          p.coyoteTimer = 0;
          p.jumpBufferTimer = 0;
          p.squash = 1.32;
          somaSounds.playJump();
        }

        p.vz -= GRAVITY * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.z <= 0) {
          p.z = 0;
          p.vz = 0;
          p.onGround = true;
        }

        // Szoba falai
        const isVilla = p.insideHouseId === 'my-luxury-villa';
        const hw = isVilla ? VILLA_HALF_W : ROOM_HALF_W;
        const hh = isVilla ? VILLA_HALF_H : ROOM_HALF_H;
        p.x = Math.max(-hw + 24, Math.min(hw - 24, p.x));
        p.y = Math.max(-hh + 24, Math.min(hh - 20, p.y));

        // Bútorokkal ütközés
        const items = houseInteriorsRef.current[p.insideHouseId] ?? [];
        for (const item of items) {
          const cat = FURNITURE_CATALOG.find((c) => c.kind === item.kind);
          if (!cat || cat.passable) continue;
          const dx = p.x - item.x;
          const dy = p.y - item.y;
          const dist = Math.hypot(dx, dy);
          const minD = cat.radius * 0.75 + PLAYER_RADIUS;
          if (dist < minD && p.z < cat.height) {
            const nx = dist > 0.001 ? dx / dist : 1;
            const ny = dist > 0.001 ? dy / dist : 0;
            p.x += nx * (minD - dist);
            p.y += ny * (minD - dist);
          }
        }

        // Rugó-fizika
        const ax = (p.vx - prevVx) / Math.max(dt, 0.008);
        const ay = (p.vy - prevVy) / Math.max(dt, 0.008);
        p.leanVelX += ((Math.max(-0.65, Math.min(0.65, p.vx / 420)) - p.leanX) * 140 - p.leanVelX * 11) * dt;
        p.leanVelY += ((Math.max(-0.5, Math.min(0.5, p.vy / 480)) - p.leanY) * 140 - p.leanVelY * 11) * dt;
        p.leanX += p.leanVelX * dt;
        p.leanY += p.leanVelY * dt;
        p.headVelX += ((-p.headOffX * 120 - ax * 0.0022) - p.headVelX * 8.5) * dt;
        p.headVelY += ((-p.headOffY * 120 - ay * 0.0018 - p.vz * 0.003) - p.headVelY * 8.5) * dt;
        p.headOffX = Math.max(-0.85, Math.min(0.85, p.headOffX + p.headVelX * dt));
        p.headOffY = Math.max(-0.85, Math.min(0.85, p.headOffY + p.headVelY * dt));
        p.squashVel += (((!p.onGround ? 1.15 : 1) - p.squash) * 180 - p.squashVel * 12) * dt;
        p.squash = Math.max(0.62, Math.min(1.5, p.squash + p.squashVel * dt));

        const cam = cameraRef.current;
        cam.x += (p.x * 0.35 - cam.x) * (1 - Math.exp(-7 * dt));
        cam.y += (p.y * 0.35 - cam.y) * (1 - Math.exp(-7 * dt));
        return;
      }

      // --- PLÁZÁN BELÜLI MOZGÁS ---
      if (insideMallRef.current) {
        const isSprinting =
          sprintToggleRef.current ||
          keys.has('ShiftLeft') ||
          keys.has('ShiftRight');
        const sprintMult = isSprinting ? 2.2 : 1;
        const accel = MOVE_ACCEL * sprintMult;
        p.vx += inputX * accel * dt;
        p.vy += inputY * accel * dt;
        const damp = Math.exp(-(inputLen < 0.05 ? GROUND_FRICTION : GROUND_FRICTION * 0.45) * dt);
        p.vx *= damp;
        p.vy *= damp;
        const spd = Math.hypot(p.vx, p.vy);
        if (spd > MAX_SPEED * sprintMult) {
          p.vx = (p.vx / spd) * MAX_SPEED * sprintMult;
          p.vy = (p.vy / spd) * MAX_SPEED * sprintMult;
        }
        if (inputLen > 0.1) {
          p.facing = Math.atan2(inputY, inputX);
        }
        if (spd > 18) p.walkPhase += (spd / 28) * dt;

        p.x = Math.max(-MALL_HALF_W + 24, Math.min(MALL_HALF_W - 24, p.x + p.vx * dt));
        p.y = Math.max(-MALL_HALF_H + 24, Math.min(MALL_HALF_H - 20, p.y + p.vy * dt));

        // Közeli boltpult keresése
        let nearStall: (typeof MALL_STALLS)[number] | null = null;
        for (const stall of MALL_STALLS) {
          if (Math.hypot(p.x - stall.x, p.y - stall.y) < 105) {
            nearStall = stall;
            break;
          }
        }
        const nextStallId = nearStall ? nearStall.id : null;
        if (nextStallId !== nearbyStallIdRef.current) {
          nearbyStallIdRef.current = nextStallId;
          setNearbyShopInfo(
            nearStall ? { category: nearStall.category, name: nearStall.name } : null
          );
        }

        const cam = cameraRef.current;
        cam.x += (p.x * 0.45 - cam.x) * (1 - Math.exp(-7 * dt));
        cam.y += (p.y * 0.45 - cam.y) * (1 - Math.exp(-7 * dt));
        return;
      }

      // --- GYALOGOS / ÚSZÓ MOZGÁS ---
      const wasSwimming = p.isSwimming;
      const inPondNow =
        p.z <= 4 &&
        ponds.some(
          (pond) => Math.hypot(p.x - pond.x, p.y - pond.y) < pond.radius - 12
        );
      p.isSwimming = inPondNow;

      if (!wasSwimming && p.isSwimming) {
        spawnDust(p.x, p.y, 2, 10, '#e0f2fe');
        somaSounds.playSplash();
      }

      // Vízszintes mozgás és súrlódás
      const wantsSprint =
        sprintToggleRef.current ||
        keys.has('ShiftLeft') ||
        keys.has('ShiftRight');
      const isSprinting = wantsSprint && p.hunger > 0;
      if (wantsSprint && p.hunger <= 0 && sprintToggleRef.current) {
        sprintToggleRef.current = false;
        setSprintToggle(false);
        setQuestToast('🍔 Éhes vagy! Egyél valamit egy büfében vagy étteremben!');
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => setQuestToast(null), 2800);
      }
      const turboBonus = economyRef.current.turboSpeed ? 1.28 : 1;
      const sprintMult = (isSprinting ? 2.45 : 1) * turboBonus;
      const accel = (p.onGround ? MOVE_ACCEL : AIR_ACCEL) * sprintMult;
      const friction = p.isSwimming ? 6.5 : p.onGround ? GROUND_FRICTION : AIR_FRICTION;

      const prevVx = p.vx;
      const prevVy = p.vy;

      p.vx += inputX * accel * dt;
      p.vy += inputY * accel * dt;

      if (inputLen < 0.05) {
        const damp = Math.exp(-friction * dt);
        p.vx *= damp;
        p.vy *= damp;
      } else {
        const damp = Math.exp(-friction * 0.45 * dt);
        p.vx *= damp;
        p.vy *= damp;
      }

      const topWalkSpeed = (p.isSwimming ? MAX_SPEED * 0.65 : MAX_SPEED) * sprintMult;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > topWalkSpeed) {
        p.vx = (p.vx / speed) * topWalkSpeed;
        p.vy = (p.vy / speed) * topWalkSpeed;
      }

      if (isSprinting && p.onGround && !p.isSwimming && speed > 220 && Math.random() < dt * 14) {
        spawnDust(p.x, p.y, p.z, 1, '#f1f5f9');
      }
      if (isSprinting && speed > 180) {
        p.hunger = Math.max(0, p.hunger - 0.42 * dt);
      }

      if (p.isSwimming && speed > 30 && Math.random() < dt * 8) {
        spawnDust(p.x, p.y, 1, 1, '#e0f2fe');
      }
      if (p.isSwimming) {
        questStatsRef.current.swimSeconds += dt;
      }
      for (const pond of ponds) {
        if (Math.hypot(p.x - pond.x, p.y - pond.y) < pond.radius + 35) {
          questStatsRef.current.visitedPondIds.add(pond.id);
        }
      }
      for (let i = objects.length - 1; i >= 0; i--) {
        const obj = objects[i];
        const dist = Math.hypot(p.x - obj.x, p.y - obj.y);
        if (obj.kind === 'star' && dist < obj.radius + PLAYER_RADIUS + 8) {
          objects.splice(i, 1);
          questStatsRef.current.starsCollected += 1;
          questStatsRef.current.collectedStarIds.add(obj.id);
          addCoins(25);
          spawnDust(obj.x, obj.y, 18, 8, '#facc15');
          somaSounds.playStarPickup();
        } else if (obj.kind === 'campfire' && dist < 95) {
          questStatsRef.current.visitedCampfireIds.add(obj.id);
        } else if (obj.kind === 'house' && dist < 130) {
          questStatsRef.current.visitedHouseIds.add(obj.id);
        }
      }
      if (p.onGround && speed > 18) {
        questStatsRef.current.walkDistance += speed * dt;
      }

      if (inputLen > 0.1) {
        const targetFacing = Math.atan2(inputY, inputX);
        let diff = targetFacing - p.facing;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.facing += diff * Math.min(1, dt * 14);
      }

      // Séta fázis a lábakhoz
      if (p.onGround && speed > 18) {
        p.walkPhase += (speed / 28) * dt;
      }

      // Ugrás (coyote time + buffer)
      if (p.onGround) {
        p.coyoteTimer = 0.12;
      } else {
        p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      }
      if (p.jumpBufferTimer > 0) {
        p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
      }

      if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
        const jumpBoost = economyRef.current.superJump ? 1.32 : 1;
        p.vz = (p.isSwimming ? JUMP_VELOCITY * 0.92 : JUMP_VELOCITY) * jumpBoost;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.squash = 1.32;
        p.squashVel = 1.5;
        questStatsRef.current.jumps += 1;
        spawnDust(p.x, p.y, p.z, 6, p.isSwimming ? '#e0f2fe' : '#f1f5f9');
        if (p.isSwimming) {
          somaSounds.playSplash();
        } else {
          somaSounds.playJump();
        }
      }

      // Gravitáció (az űrben kisebb a gravitáció -> nagy hold-ugrások!)
      p.vz -= grav * dt;

      // Pozíció frissítése
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      // Pálya széle (kerítésen belül tartás)
      if (p.x < -limitX) {
        p.x = -limitX;
        p.vx = Math.max(0, p.vx);
      } else if (p.x > limitX) {
        p.x = limitX;
        p.vx = Math.min(0, p.vx);
      }
      if (p.y < -limitY) {
        p.y = -limitY;
        p.vy = Math.max(0, p.vy);
      } else if (p.y > limitY) {
        p.y = limitY;
        p.vy = Math.min(0, p.vy);
      }

      // Parkoló járművek frissítése + közeli jármű keresése
      let closestVeh: Vehicle | null = null;
      let closestDist = 92;
      for (const veh of vehicles) {
        if (veh.npcDriverColor) {
          // Önállóan közlekedő NPC autó!
          veh.npcTimer = (veh.npcTimer ?? 2) - dt;
          if (veh.npcTimer <= 0) {
            veh.npcTimer = 2.5 + Math.random() * 4;
            const turn = (Math.random() < 0.5 ? 1 : -1) * (Math.PI / 2);
            veh.angle += turn;
          }
          const cruiseSpeed = veh.kind === 'supercar' ? 270 : 210;
          veh.vx = Math.cos(veh.angle) * cruiseSpeed;
          veh.vy = Math.sin(veh.angle) * cruiseSpeed;
          veh.x += veh.vx * dt;
          veh.y += veh.vy * dt;
          veh.bouncePhase += (cruiseSpeed / 22) * dt;
          if (veh.x < -limitX || veh.x > limitX) {
            veh.x = Math.max(-limitX, Math.min(limitX, veh.x));
            veh.angle = Math.PI - veh.angle;
          }
          if (veh.y < -limitY || veh.y > limitY) {
            veh.y = Math.max(-limitY, Math.min(limitY, veh.y));
            veh.angle = -veh.angle;
          }
        } else {
          const vDamp = Math.exp(-5 * dt);
          veh.vx *= vDamp;
          veh.vy *= vDamp;
          veh.x += veh.vx * dt;
          veh.y += veh.vy * dt;
        }
        if (veh.z > 0 || veh.vz !== 0) {
          veh.vz -= GRAVITY * dt;
          veh.z = Math.max(0, veh.z + veh.vz * dt);
          if (veh.z === 0) veh.vz = 0;
        }

        const dx = p.x - veh.x;
        const dy = p.y - veh.y;
        const dist = Math.hypot(dx, dy);
        if (dist < closestDist) {
          closestDist = dist;
          closestVeh = veh;
        }

        // Ütközés a parkoló járművel
        const minDist = veh.radius + PLAYER_RADIUS;
        if (dist < minDist && p.z < 36) {
          const nx = dist > 0.001 ? dx / dist : 1;
          const ny = dist > 0.001 ? dy / dist : 0;
          p.x += nx * (minDist - dist);
          p.y += ny * (minDist - dist);
        }
      }

      const nextNearbyId = closestVeh ? closestVeh.id : null;
      if (nextNearbyId !== nearbyIdRef.current) {
        nearbyIdRef.current = nextNearbyId;
        setNearbyVehicle(closestVeh ? { id: closestVeh.id, name: closestVeh.name } : null);
      }

      // Talaj / platform magasság keresése
      let floorZ = 0;
      let landedTrampoline: WorldObject | null = null;

      for (const obj of objects) {
        if (obj.bounceAnim && obj.bounceAnim > 0) {
          obj.bounceAnim = Math.max(0, obj.bounceAnim - dt * 3.5);
        }

        // Labda mozgatása és ütközés
        if (obj.kind === 'ball') {
          const dx = obj.x - p.x;
          const dy = obj.y - p.y;
          const dist = Math.hypot(dx, dy);
          const minDist = obj.radius + PLAYER_RADIUS;

          if (dist < minDist && p.z < obj.height + 10) {
            const nx = dist > 0.001 ? dx / dist : 1;
            const ny = dist > 0.001 ? dy / dist : 0;
            const overlap = minDist - dist;
            obj.x += nx * overlap * 0.7;
            obj.y += ny * overlap * 0.7;
            p.x -= nx * overlap * 0.3;
            p.y -= ny * overlap * 0.3;

            const kickSpeed = Math.max(160, speed * 1.35);
            obj.vx = nx * kickSpeed + p.vx * 0.4;
            obj.vy = ny * kickSpeed + p.vy * 0.4;
            if (Math.hypot(obj.vx, obj.vy) > 120) {
              questStatsRef.current.ballKicks += 1;
            }
            somaSounds.playBonk();
          }

          // Labda gurulása
          if (obj.vx || obj.vy) {
            obj.x += (obj.vx ?? 0) * dt;
            obj.y += (obj.vy ?? 0) * dt;
            const bSpeed = Math.hypot(obj.vx ?? 0, obj.vy ?? 0);
            obj.rollAngle = (obj.rollAngle ?? 0) + (bSpeed * dt) / obj.radius;
            const bDamp = Math.exp(-2.4 * dt);
            obj.vx = (obj.vx ?? 0) * bDamp;
            obj.vy = (obj.vy ?? 0) * bDamp;
            if (bSpeed < 4) {
              obj.vx = 0;
              obj.vy = 0;
            }
            // Pálya széléről visszapattan
            if (obj.x < -limitX || obj.x > limitX) {
              obj.x = Math.max(-limitX, Math.min(limitX, obj.x));
              obj.vx = -(obj.vx ?? 0) * 0.75;
            }
            if (obj.y < -limitY || obj.y > limitY) {
              obj.y = Math.max(-limitY, Math.min(limitY, obj.y));
              obj.vy = -(obj.vy ?? 0) * 0.75;
            }
          }
          continue;
        }

        if (obj.passable) continue;

        const dx = p.x - obj.x;
        const dy = p.y - obj.y;
        const dist = Math.hypot(dx, dy);
        const minDist = obj.radius + PLAYER_RADIUS;

        if (obj.standable && dist < obj.radius + 12) {
          // Ha felette vagy a tetején van, rá tud állni
          if (p.z >= obj.height - 14) {
            if (obj.height > floorZ) {
              floorZ = obj.height;
              if (obj.kind === 'trampoline') {
                landedTrampoline = obj;
              }
            }
            continue;
          }
        }

        // Oldalsó ütközés (ha nem áll a tetején)
        if (dist < minDist && p.z < obj.height - 6) {
          const nx = dist > 0.001 ? dx / dist : 1;
          const ny = dist > 0.001 ? dy / dist : 0;
          const overlap = minDist - dist;
          p.x += nx * overlap;
          p.y += ny * overlap;

          // Sebesség vetítése a fal mentén
          const dot = p.vx * nx + p.vy * ny;
          if (dot < 0) {
            p.vx -= dot * nx;
            p.vy -= dot * ny;
          }
        }
      }

      // Talajra / platformra érkezés
      const wasOnGround = p.onGround;
      if (p.z <= floorZ) {
        const impactVel = -p.vz;
        p.z = floorZ;

        if (landedTrampoline && impactVel > 40) {
          p.vz = TRAMPOLINE_VELOCITY;
          p.onGround = false;
          p.squash = 1.48;
          p.squashVel = 2.5;
          landedTrampoline.bounceAnim = 1;
          questStatsRef.current.trampolineBounces += 1;
          spawnDust(p.x, p.y, p.z, 10, '#38bdf8');
          somaSounds.playTrampoline();
        } else {
          p.vz = 0;
          p.onGround = true;
          if (!wasOnGround && impactVel > 130) {
            const impactStrength = Math.min(0.45, impactVel / 1200);
            p.squash = 1 - impactStrength;
            p.squashVel = -impactStrength * 6;
            spawnDust(p.x, p.y, p.z, 5);
            somaSounds.playLand();
          }
        }
      } else {
        p.onGround = false;
      }

      // Lötyi-lötyi rugó-fizika (test dőlése, fej késése, zselés nyúlás)
      const ax = (p.vx - prevVx) / Math.max(dt, 0.008);
      const ay = (p.vy - prevVy) / Math.max(dt, 0.008);

      // Test dőlése (rugó + csillapítás)
      const targetLeanX = Math.max(-0.65, Math.min(0.65, p.vx / 420));
      const targetLeanY = Math.max(-0.5, Math.min(0.5, p.vy / 480));
      const springK = 140;
      const springDamp = 11;

      p.leanVelX += ((targetLeanX - p.leanX) * springK - p.leanVelX * springDamp) * dt;
      p.leanVelY += ((targetLeanY - p.leanY) * springK - p.leanVelY * springDamp) * dt;
      p.leanX += p.leanVelX * dt;
      p.leanY += p.leanVelY * dt;

      // Fej rugó (késik a gyorsuláshoz képest -> igazi lötyögő hatás!)
      p.headVelX += ((-p.headOffX * 120 - ax * 0.0022) - p.headVelX * 8.5) * dt;
      p.headVelY += ((-p.headOffY * 120 - ay * 0.0018 - p.vz * 0.003) - p.headVelY * 8.5) * dt;
      p.headOffX = Math.max(-0.85, Math.min(0.85, p.headOffX + p.headVelX * dt));
      p.headOffY = Math.max(-0.85, Math.min(0.85, p.headOffY + p.headVelY * dt));

      // Zselés nyúlás-összenyomódás rugó
      const targetSquash = !p.onGround ? 1 + Math.min(0.24, Math.abs(p.vz) / 2200) : 1;
      p.squashVel += ((targetSquash - p.squash) * 180 - p.squashVel * 12) * dt;
      p.squash = Math.max(0.62, Math.min(1.5, p.squash + p.squashVel * dt));

      // Részecskék frissítése
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const pt = particlesRef.current[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          particlesRef.current.splice(i, 1);
          continue;
        }
        pt.vz -= 260 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.z = Math.max(0, pt.z + pt.vz * dt);
      }

      // Állatok és madarak mozgatása + közeli megülhető állat keresése
      let closestRide: Animal | null = null;
      let closestRideDist = 96;
      for (const animal of animals) {
        if (animal.rideable) {
          const d = Math.hypot(animal.x - p.x, animal.y - p.y);
          if (d < closestRideDist) {
            closestRideDist = d;
            closestRide = animal;
          }
        }
        if (animal.kind === 'bird' || animal.kind === 'ufo') {
          animal.phase += dt * 0.65;
          const orbitR = 240;
          const targetX = animal.homeX + Math.cos(animal.phase) * orbitR;
          const targetY = animal.homeY + Math.sin(animal.phase) * orbitR * 0.7;
          animal.facing = Math.atan2(targetY - animal.y, targetX - animal.x);
          animal.x = targetX;
          animal.y = targetY;
          animal.z = 95 + Math.sin(animal.phase * 2.5) * 18;
          continue;
        }
        if (animal.kind === 'spacejelly') {
          animal.phase += dt * 0.9;
          animal.x = animal.homeX + Math.cos(animal.phase) * 90;
          animal.y = animal.homeY + Math.sin(animal.phase * 0.7) * 70;
          animal.z = 38 + Math.sin(animal.phase * 2) * 12;
          continue;
        }

        // Földi / vízi állatok (bárány, nyuszi, kacsa)
        animal.wanderTimer -= dt;
        const distToPlayer = Math.hypot(animal.x - p.x, animal.y - p.y);
        if (distToPlayer < 110 && (animal.kind === 'sheep' || animal.kind === 'bunny')) {
          questStatsRef.current.visitedAnimalIds.add(animal.id);
        }
        if (distToPlayer < 95 && animal.kind !== 'duck' && !animal.rideable && animal.kind !== 'npc') {
          // Ha Soma közel megy, vidáman elugrándoznak
          const awayAngle = Math.atan2(animal.y - p.y, animal.x - p.x);
          const fleeSpeed = animal.kind === 'bunny' ? 145 : 95;
          animal.vx = Math.cos(awayAngle) * fleeSpeed;
          animal.vy = Math.sin(awayAngle) * fleeSpeed;
          animal.facing = awayAngle;
          if (animal.z <= 0.5 && animal.kind === 'bunny') {
            animal.vz = 170;
          }
          animal.wanderTimer = 1.2;
        } else if (animal.wanderTimer <= 0) {
          animal.wanderTimer = 1.8 + Math.random() * 2.8;
          if (Math.random() < 0.45) {
            animal.vx = 0;
            animal.vy = 0;
          } else {
            const toHomeAngle = Math.atan2(animal.homeY - animal.y, animal.homeX - animal.x);
            const distHome = Math.hypot(animal.x - animal.homeX, animal.y - animal.homeY);
            const maxR = animal.kind === 'duck' ? 95 : 260;
            const ang =
              distHome > maxR
                ? toHomeAngle + (Math.random() - 0.5) * 0.6
                : Math.random() * Math.PI * 2;
            const spd = animal.kind === 'bunny' ? 68 : animal.kind === 'duck' ? 32 : 42;
            animal.vx = Math.cos(ang) * spd;
            animal.vy = Math.sin(ang) * spd;
            animal.facing = ang;
            if (animal.kind === 'bunny' && animal.z <= 0.5) {
              animal.vz = 140;
            }
          }
        }

        animal.x += animal.vx * dt;
        animal.y += animal.vy * dt;
        if (animal.z > 0 || animal.vz !== 0) {
          animal.vz -= 900 * dt;
          animal.z = Math.max(0, animal.z + animal.vz * dt);
          if (animal.z === 0) animal.vz = 0;
        }
      }

      const nextRideId = closestRide ? closestRide.id : null;
      if (nextRideId !== nearbyRideIdRef.current) {
        nearbyRideIdRef.current = nextRideId;
        setNearbyRideable(
          closestRide
            ? {
                id: closestRide.id,
                name: closestRide.name ?? 'Állat',
                kind: closestRide.kind === 'bear' ? 'bear' : 'horse',
              }
            : null
        );
      }

      // Közeli ház, pláza, bolt, szalon és rakéta keresése
      let closestHouse: WorldObject | null = null;
      let closestHouseDist = 145;
      let nearRocket = false;
      let nearMall = false;
      let nearShop: { category: ShopCategory; name: string } | null = null;
      for (const obj of objects) {
        const d = Math.hypot(obj.x - p.x, obj.y - p.y);
        if (obj.kind === 'house' || obj.kind === 'villa') {
          if (d < closestHouseDist) {
            closestHouseDist = d;
            closestHouse = obj;
          }
        } else if (obj.kind === 'rocket') {
          if (d < 120) nearRocket = true;
        } else if (obj.kind === 'mall') {
          if (d < 155) nearMall = true;
        } else if (obj.kind === 'salon') {
          if (d < 125) nearShop = { category: 'salon', name: 'Szépségszalon' };
        } else if (obj.kind === 'shop') {
          if (d < 120) {
            nearShop = {
              category: obj.label === 'Játékbolt' ? 'toys' : 'fashion',
              name: obj.label ?? 'Bolt',
            };
          }
        } else if (obj.kind === 'petshop') {
          if (d < 120) {
            nearShop = { category: 'petshop', name: 'Kis kedvenc bolt' };
          }
        } else if (obj.kind === 'buffet' || obj.kind === 'restaurant') {
          if (d < 125) {
            nearShop = { category: 'food', name: obj.label ?? 'Büfé' };
          }
        }
      }
      if (nearMall !== nearbyMallRef.current) {
        nearbyMallRef.current = nearMall;
        setNearbyMall(nearMall);
      }
      if (
        (nearShop?.name ?? null) !== (nearbyShopRef.current?.name ?? null)
      ) {
        nearbyShopRef.current = nearShop;
        setNearbyShopInfo(nearShop);
      }
      if (nearRocket !== nearbyRocketRef.current) {
        nearbyRocketRef.current = nearRocket;
        setNearbyRocket(nearRocket);
      }
      const nextHouseId = closestHouse ? closestHouse.id : null;
      if (nextHouseId !== nearbyHouseIdRef.current) {
        nearbyHouseIdRef.current = nextHouseId;
        setNearbyHouse(
          closestHouse
            ? { id: closestHouse.id, color: closestHouse.color ?? '#ef4444' }
            : null
        );
      }

      // Sétáltatott kis kedvenc követése
      if (petsDataRef.current.activePetId && p.rocketLaunchTimer <= 0) {
        const pp = petPosRef.current;
        const targetX = p.x - Math.cos(p.facing) * 48;
        const targetY = p.y - Math.sin(p.facing) * 48;
        const dx = targetX - pp.x;
        const dy = targetY - pp.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 600) {
          pp.x = targetX;
          pp.y = targetY;
        } else if (dist > 8) {
          const move = Math.min(dist, Math.max(240, Math.hypot(p.vx, p.vy) * 1.05) * dt);
          pp.x += (dx / dist) * move;
          pp.y += (dy / dist) * move;
          pp.facing = Math.atan2(dy, dx);
          pp.isMoving = true;
          if (!petsDataRef.current.todo.walkedPet) {
            petsDataRef.current.walkDistanceWithPet += move;
            if (petsDataRef.current.walkDistanceWithPet >= 350) {
              updatePets((prev) => ({
                ...prev,
                todo: { ...prev.todo, walkedPet: true },
              }));
            }
          }
        } else {
          pp.isMoving = false;
        }
        pp.z = p.isSwimming ? 2 : p.z * 0.4;
      }

      // Kamera sima követése
      const cam = cameraRef.current;
      const camSmooth = 1 - Math.exp(-7.5 * dt);
      cam.x += (p.x - cam.x) * camSmooth;
      cam.y += (p.y - cam.y) * camSmooth;

      questSyncTimerRef.current += dt;
      if (questSyncTimerRef.current >= 0.25) {
        questSyncTimerRef.current = 0;
        setHungerHud(Math.ceil(p.hunger));
        syncQuests();

        // Aktív munka előrehaladásának ellenőrzése
        const job = activeJobRef.current;
        if (job && !p.insideHouseId && !insideMallRef.current) {
          const arrows = ['➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️', '⬆️', '↗️'];
          const getDirArrow = (tx: number, ty: number) => {
            const ang = Math.atan2(ty - p.y, tx - p.x);
            const idx = Math.round(((ang + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
            return arrows[idx];
          };

          if (job.kind === 'cleaner') {
            let remaining = 0;
            let nearest: { x: number; y: number } | null = null;
            let nearestDist = Infinity;
            for (const t of job.targets) {
              if (t.collected) continue;
              const d = Math.hypot(t.x - p.x, t.y - p.y);
              if (d < 52) {
                t.collected = true;
                addCoins(8);
                spawnDust(t.x, t.y, 12, 8, '#4ade80');
                somaSounds.playStarPickup();
              } else {
                remaining++;
                if (d < nearestDist) {
                  nearestDist = d;
                  nearest = t;
                }
              }
            }
            if (remaining === 0) {
              addCoins(job.reward);
              somaSounds.playQuestComplete();
              setQuestToast(`💼 Munka kész! +${job.reward} 💰`);
              if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
              toastTimerRef.current = window.setTimeout(() => setQuestToast(null), 3200);
              activeJobRef.current = null;
              setActiveJob(null);
            } else if (nearest) {
              setJobHudText(
                `${job.title}: ${5 - remaining}/5 • ${Math.round(nearestDist)} m ${getDirArrow(nearest.x, nearest.y)}`
              );
            }
          } else {
            const tgt = job.targets[job.step];
            if (tgt) {
              const d = Math.hypot(tgt.x - p.x, tgt.y - p.y);
              if (d < 64) {
                if (job.kind === 'taxi' && job.step === 0) {
                  job.step = 1;
                  somaSounds.playEnterVehicle();
                  spawnDust(tgt.x, tgt.y, 14, 8, '#facc15');
                } else {
                  addCoins(job.reward);
                  somaSounds.playQuestComplete();
                  setQuestToast(`💼 Munka kész! +${job.reward} 💰`);
                  if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
                  toastTimerRef.current = window.setTimeout(() => setQuestToast(null), 3200);
                  activeJobRef.current = null;
                  setActiveJob(null);
                }
              } else {
                const label =
                  job.kind === 'taxi'
                    ? job.step === 0
                      ? 'Utas felvétele'
                      : 'Célállomás'
                    : 'Célpont';
                setJobHudText(
                  `${job.title} (${label}): ${Math.round(d)} m ${getDirArrow(tgt.x, tgt.y)}`
                );
              }
            }
          }
        }
      }
    };

    const render = () => {
      const cam = cameraRef.current;
      const p = playerRef.current;
      const activeConfig = p.inSpace ? SPACE_CONFIG : WORLD_CONFIG;
      const objects = p.inSpace ? spaceObjectsRef.current : objectsRef.current;
      const vehicles = p.inSpace ? spaceVehiclesRef.current : vehiclesRef.current;
      const animals = p.inSpace ? spaceAnimalsRef.current : animalsRef.current;
      const dpr = canvas.width / Math.max(1, cam.width);

      ctx.save();
      ctx.scale(dpr, dpr);

      if (insideMallRef.current) {
        drawMallInterior(ctx, cam, nearbyStallIdRef.current);
        drawWobblyCharacter(ctx, p, cam, 0);
        ctx.restore();
        return;
      }

      if (p.insideHouseId) {
        const houseObj = objects.find((o) => o.id === p.insideHouseId);
        const isVilla = p.insideHouseId === 'my-luxury-villa';
        drawHouseRoom(ctx, cam, houseObj?.color ?? '#ef4444', isVilla);
        const furns = houseInteriorsRef.current[p.insideHouseId] ?? [];
        const restingPets = petsDataRef.current.pets.filter(
          (pt) => pt.id !== petsDataRef.current.activePetId
        );
        let dogBedIdx = 0;

        // Szőnyegek és kutyaágyak mindig a padlón alul
        for (const f of furns) {
          if (f.kind === 'rug') {
            drawFurnitureItem(ctx, f, cam);
          } else if (f.kind === 'dogbed') {
            const resting = restingPets[dogBedIdx] ?? null;
            dogBedIdx++;
            drawFurnitureItem(ctx, f, cam, resting);
          }
        }

        // Bútorok + Soma mélységi rendezése
        const roomItems: Array<
          | { kind: 'player'; sortY: number }
          | { kind: 'furn'; item: FurnitureItem; sortY: number }
        > = [{ kind: 'player', sortY: p.y }];
        for (const f of furns) {
          if (f.kind === 'rug' || f.kind === 'dogbed') continue;
          roomItems.push({ kind: 'furn', item: f, sortY: f.y });
        }
        roomItems.sort((a, b) => a.sortY - b.sortY);

        for (const ri of roomItems) {
          if (ri.kind === 'player') {
            drawWobblyCharacter(ctx, p, cam, 0);
          } else {
            drawFurnitureItem(ctx, ri.item, cam);
          }
        }
        ctx.restore();
        return;
      }

      // 1. Megdöntött sík terep kirajzolása (Föld vagy Űr)
      if (p.inSpace) {
        drawSpaceTerrain(ctx, cam, p.wobbleTime);
      } else {
        drawTerrain(ctx, cam, grassRef.current, p.wobbleTime);
      }

      // 2. Tó és medence a talajon (mindig az objektumok és a karakter alatt van)
      for (const obj of objects) {
        if (obj.kind === 'pond' || obj.kind === 'pool') {
          drawWorldObject(ctx, obj, cam, p.wobbleTime);
        }
      }

      // 3. Mélységi rendezés (Y tengely szerint, hogy Soma tudjon tárgyak előtt és mögött sétálni)
      // Kiszámoljuk, milyen magasságú felület felett van éppen Soma (árnyékhoz)
      let surfaceUnderPlayer = 0;
      for (const obj of objects) {
        if (obj.standable && p.z >= obj.height - 14) {
          if (Math.hypot(p.x - obj.x, p.y - obj.y) < obj.radius + 12) {
            surfaceUnderPlayer = Math.max(surfaceUnderPlayer, obj.height);
          }
        }
      }

      type RenderItem =
        | { kind: 'player'; sortY: number }
        | { kind: 'object'; obj: WorldObject; sortY: number }
        | { kind: 'vehicle'; veh: Vehicle; sortY: number }
        | { kind: 'animal'; animal: Animal; sortY: number };

      const items: RenderItem[] = [];
      for (const obj of objects) {
        if (obj.kind === 'pond' || obj.kind === 'pool') continue;
        items.push({ kind: 'object', obj, sortY: obj.y });
      }
      for (const veh of vehicles) {
        items.push({ kind: 'vehicle', veh, sortY: veh.y });
      }
      for (const animal of animals) {
        items.push({
          kind: 'animal',
          animal,
          sortY:
            animal.kind === 'bird' || animal.kind === 'ufo'
              ? animal.y + 4000
              : animal.y,
        });
      }

      // Ha platform tetején áll, kicsit előrébb soroljuk, hogy a platform mögé ne tűnjön el
      if (!p.drivingVehicleId && !p.ridingAnimalId && p.rocketLaunchTimer <= 0) {
        const playerSortY = p.y + (surfaceUnderPlayer > 0 ? 18 : 0);
        items.push({ kind: 'player', sortY: playerSortY });
      }

      const activePet = petsDataRef.current.pets.find(
        (pt) => pt.id === petsDataRef.current.activePetId
      );
      if (activePet && p.rocketLaunchTimer <= 0) {
        items.push({
          kind: 'animal',
          animal: {
            id: activePet.id,
            kind: 'bunny',
            x: petPosRef.current.x,
            y: petPosRef.current.y,
            z: petPosRef.current.z,
            vx: 0,
            vy: 0,
            vz: 0,
            facing: petPosRef.current.facing,
            homeX: 0,
            homeY: 0,
            wanderTimer: 0,
            phase: 0,
            color: activePet.color,
          },
          sortY: petPosRef.current.y,
        });
      }

      items.sort((a, b) => a.sortY - b.sortY);

      for (const item of items) {
        if (item.kind === 'player') {
          drawWobblyCharacter(ctx, p, cam, surfaceUnderPlayer);
        } else if (item.kind === 'vehicle') {
          const isDriver = p.drivingVehicleId === item.veh.id;
          const isNear = nearbyIdRef.current === item.veh.id;
          drawVehicle(ctx, item.veh, cam, isDriver ? p : null, isNear);
        } else if (item.kind === 'animal') {
          if (activePet && item.animal.id === activePet.id) {
            drawFollowingPet(
              ctx,
              activePet,
              petPosRef.current.x,
              petPosRef.current.y,
              petPosRef.current.z,
              petPosRef.current.facing,
              petPosRef.current.isMoving,
              cam,
              p.wobbleTime
            );
            continue;
          }
          const isRider = p.ridingAnimalId === item.animal.id;
          const isNearRide = nearbyRideIdRef.current === item.animal.id;
          drawAnimal(
            ctx,
            item.animal,
            cam,
            p.wobbleTime,
            isRider ? p : null,
            isNearRide
          );
        } else if (item.obj.kind === 'rocket') {
          drawRocket(
            ctx,
            item.obj.x,
            item.obj.y,
            item.obj.z,
            cam,
            p.wobbleTime,
            p.rocketLaunchTimer > 0,
            nearbyRocketRef.current
          );
        } else {
          drawWorldObject(ctx, item.obj, cam, p.wobbleTime);
        }
      }

      // 4. Részecskék (porfelhők, csillámok) + aktív munka célpontok
      const jobNow = activeJobRef.current;
      if (jobNow) {
        if (jobNow.kind === 'cleaner') {
          for (const t of jobNow.targets) {
            if (!t.collected) drawJobTarget(ctx, t.x, t.y, '🍂', cam, p.wobbleTime);
          }
        } else {
          const tgt = jobNow.targets[jobNow.step];
          if (tgt) {
            const ic = jobNow.kind === 'taxi' ? (jobNow.step === 0 ? '🙋' : '🏁') : '📦';
            drawJobTarget(ctx, tgt.x, tgt.y, ic, cam, p.wobbleTime);
          }
        }
      }
      drawParticles(ctx, particlesRef.current, cam);

      ctx.restore();

      // 5. Élő világtérkép kirajzolása (ha nyitva van)
      const mapCanvas = mapCanvasRef.current;
      if (showMapRef.current && mapCanvas) {
        const mCtx = mapCanvas.getContext('2d');
        if (mCtx) {
          const mw = mapCanvas.width;
          const mh = mapCanvas.height;
          const toMx = (wx: number) =>
            ((wx + activeConfig.halfW) / activeConfig.width) * mw;
          const toMy = (wy: number) =>
            ((wy + activeConfig.halfH) / activeConfig.height) * mh;

          mCtx.clearRect(0, 0, mw, mh);
          mCtx.fillStyle = p.inSpace ? '#334155' : '#6ec25c';
          mCtx.fillRect(0, 0, mw, mh);

          // Autóutak a térképen
          if (!p.inSpace) {
            mCtx.strokeStyle = '#334155';
            mCtx.lineWidth = 3.5;
            for (const [x1, y1, x2, y2] of EARTH_ROAD_SEGMENTS) {
              mCtx.beginPath();
              mCtx.moveTo(toMx(x1), toMy(y1));
              mCtx.lineTo(toMx(x2), toMy(y2));
              mCtx.stroke();
            }
            mCtx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
            mCtx.lineWidth = 0.8;
            for (const [x1, y1, x2, y2] of EARTH_ROAD_SEGMENTS) {
              mCtx.beginPath();
              mCtx.moveTo(toMx(x1), toMy(y1));
              mCtx.lineTo(toMx(x2), toMy(y2));
              mCtx.stroke();
            }
          } else {
            mCtx.strokeStyle = '#0ea5e9';
            mCtx.lineWidth = 2.5;
            mCtx.beginPath();
            mCtx.moveTo(toMx(-4500), toMy(0));
            mCtx.lineTo(toMx(4500), toMy(0));
            mCtx.moveTo(toMx(0), toMy(-3500));
            mCtx.lineTo(toMx(0), toMy(3500));
            mCtx.stroke();
          }

          // Keret
          mCtx.strokeStyle = '#9a6332';
          mCtx.lineWidth = 3;
          mCtx.strokeRect(1.5, 1.5, mw - 3, mh - 3);

          // Tavak, medence, házak, felhőkarcolók, tábortüzek, csillagok
          for (const obj of objects) {
            const mx = toMx(obj.x);
            const my = toMy(obj.y);
            if (obj.kind === 'pond' || obj.kind === 'pool') {
              mCtx.fillStyle = '#0ea5e9';
              mCtx.beginPath();
              mCtx.arc(
                mx,
                my,
                Math.max(3, (obj.radius / activeConfig.width) * mw),
                0,
                Math.PI * 2
              );
              mCtx.fill();
            } else if (obj.kind === 'skyscraper') {
              mCtx.fillStyle = p.inSpace ? '#818cf8' : '#0f172a';
              mCtx.fillRect(mx - 2, my - 2, 4, 4);
              mCtx.fillStyle = '#38bdf8';
              mCtx.fillRect(mx - 1, my - 1, 2, 2);
            } else if (obj.kind === 'spacedome') {
              mCtx.fillStyle = '#38bdf8';
              mCtx.beginPath();
              mCtx.arc(mx, my, 3, 0, Math.PI * 2);
              mCtx.fill();
            } else if (obj.kind === 'house') {
              mCtx.fillStyle = obj.color ?? '#ef4444';
              mCtx.fillRect(mx - 2.5, my - 2.5, 5, 5);
            } else if (obj.kind === 'campfire') {
              mCtx.fillStyle = '#f97316';
              mCtx.beginPath();
              mCtx.arc(mx, my, 2.2, 0, Math.PI * 2);
              mCtx.fill();
            } else if (obj.kind === 'star') {
              mCtx.fillStyle = '#fde047';
              mCtx.beginPath();
              mCtx.arc(mx, my, 2, 0, Math.PI * 2);
              mCtx.fill();
            }
          }

          // Járművek
          for (const veh of vehicles) {
            mCtx.fillStyle = '#ffffff';
            mCtx.fillRect(toMx(veh.x) - 2.5, toMy(veh.y) - 2.5, 5, 5);
            mCtx.fillStyle = veh.color;
            mCtx.fillRect(toMx(veh.x) - 1.5, toMy(veh.y) - 1.5, 3, 3);
          }

          // Aktív munka célpont a térképen
          if (activeJobRef.current) {
            const j = activeJobRef.current;
            const targets = j.kind === 'cleaner' ? j.targets.filter((t) => !t.collected) : [j.targets[j.step]];
            for (const t of targets) {
              if (!t) continue;
              mCtx.fillStyle = '#22c55e';
              mCtx.strokeStyle = '#ffffff';
              mCtx.lineWidth = 1.5;
              mCtx.beginPath();
              mCtx.arc(toMx(t.x), toMy(t.y), 4.5, 0, Math.PI * 2);
              mCtx.fill();
              mCtx.stroke();
            }
          }

          // Saját Luxusvilla: nagy, élénk neonpink háromszög legfelül a térképen!
          const villaObj = objects.find((o) => o.kind === 'villa');
          if (villaObj) {
            const vx = toMx(villaObj.x);
            const vy = toMy(villaObj.y);
            mCtx.fillStyle = '#ff0080';
            mCtx.strokeStyle = '#ffffff';
            mCtx.lineWidth = 2.2;
            mCtx.beginPath();
            mCtx.moveTo(vx, vy - 9);
            mCtx.lineTo(vx + 8, vy + 6);
            mCtx.lineTo(vx - 8, vy + 6);
            mCtx.closePath();
            mCtx.fill();
            mCtx.stroke();
          }

          // Soma aktuális helyzete (pulzáló jelző)
          const px = toMx(p.x);
          const py = toMy(p.y);
          const pulse = 5 + Math.sin(p.wobbleTime * 6) * 2;
          mCtx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
          mCtx.lineWidth = 2;
          mCtx.beginPath();
          mCtx.arc(px, py, pulse, 0, Math.PI * 2);
          mCtx.stroke();

          mCtx.fillStyle = '#ef4444';
          mCtx.strokeStyle = '#ffffff';
          mCtx.lineWidth = 1.5;
          mCtx.beginPath();
          mCtx.arc(px, py, 4, 0, Math.PI * 2);
          mCtx.fill();
          mCtx.stroke();
        }
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      stepPhysics(dt);
      render();
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [spawnDust, syncQuests]);

  // Virtuális joystick kezelése (egér + érintés)
  const updateJoystickFromEvent = (clientX: number, clientY: number, el: HTMLDivElement) => {
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    joyVecRef.current = { x: dx / maxR, y: dy / maxR };
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerIdRef.current = e.pointerId;
    updateJoystickFromEvent(e.clientX, e.clientY, e.currentTarget);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    updateJoystickFromEvent(e.clientX, e.clientY, e.currentTarget);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    joyPointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    joyVecRef.current = { x: 0, y: 0 };
  };

  const completedCount = quests.filter((q) => q.completed).length;
  const todoDoneCount = Object.values(petsData.todo).filter(Boolean).length;

  return (
    <section className="soma-vilaga">
      <div className="soma-vilaga__card">
        <div
          ref={stageRef}
          tabIndex={0}
          className={`soma-vilaga__stage-wrap ${
            isFullscreen ? 'soma-vilaga__stage-wrap--fullscreen' : ''
          }`}
        >
          <canvas ref={canvasRef} className="soma-vilaga__canvas" />

          {/* Felső vezérlősáv: színválasztó, hang, teljes képernyő */}
          <div className="soma-vilaga__hud-top">
            <div className="soma-vilaga__hud-group">
              <div className="soma-vilaga__colors" aria-label="Karakter színe">
                {CHARACTER_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    className={`soma-vilaga__color-dot ${
                      selectedColor === c.hex ? 'soma-vilaga__color-dot--active' : ''
                    }`}
                    style={{ backgroundColor: c.hex }}
                    title={c.name}
                    aria-label={c.name}
                    onClick={() => setSelectedColor(c.hex)}
                  />
                ))}
              </div>
              <button
                type="button"
                className="soma-vilaga__pill"
                onClick={() => {
                  syncQuests();
                  setQuestsOpen((prev) => !prev);
                }}
              >
                📜 Küldetések ({completedCount}/{quests.length})
              </button>
              <button
                type="button"
                className="soma-vilaga__pill"
                onClick={() => setWardrobeOpen((prev) => !prev)}
              >
                👕 Öltöztető
              </button>
              <button
                type="button"
                className="soma-vilaga__pill"
                onClick={() => setJobsOpen((prev) => !prev)}
              >
                💼 Munkák
              </button>
              <button
                type="button"
                className="soma-vilaga__pill"
                onClick={() => setPetsOpen((prev) => !prev)}
              >
                🐾 Kedvenceim ({petsData.pets.length})
              </button>
              <button
                type="button"
                className="soma-vilaga__pill"
                onClick={() => setTodoOpen((prev) => !prev)}
              >
                📝 To-Do ({todoDoneCount}/5)
              </button>
              <button
                type="button"
                className="soma-vilaga__pill"
                onClick={teleportToVilla}
                title="Azonnal a Luxusvilládhoz ugrik (H)"
              >
                🏠 Haza
              </button>
              <div className="soma-vilaga__pill" aria-label="Pénz">
                💰 {economy.coins}
              </div>
              <div
                className="soma-vilaga__pill"
                style={{
                  background:
                    hungerHud <= 0
                      ? 'rgba(254, 202, 202, 0.95)'
                      : hungerHud <= 3
                        ? 'rgba(254, 240, 138, 0.95)'
                        : undefined,
                }}
                aria-label="Kajaszint"
                title="Kajaszint (futáskor csökken, büfében/étteremben tölthető)"
              >
                🍔 {hungerHud}/10
              </div>
            </div>

            <div className="soma-vilaga__hud-group">
              {insideMall && nearbyShopInfo ? (
                <button
                  type="button"
                  className="soma-vilaga__pill soma-vilaga__pill--vehicle"
                  onClick={toggleVehicle}
                >
                  🛍️ {nearbyShopInfo.name} megnyitása
                </button>
              ) : insideMall ? (
                <button
                  type="button"
                  className="soma-vilaga__pill soma-vilaga__pill--vehicle-exit"
                  onClick={toggleVehicle}
                >
                  🚪 Kilépés a Plázából
                </button>
              ) : insideHouse ? (
                <button
                  type="button"
                  className="soma-vilaga__pill soma-vilaga__pill--vehicle-exit"
                  onClick={toggleVehicle}
                >
                  🚪 Kilépés
                </button>
              ) : drivingVehicle ? (
                <button
                  type="button"
                  className="soma-vilaga__pill soma-vilaga__pill--vehicle-exit"
                  onClick={toggleVehicle}
                >
                  🚪 Kiszállás
                </button>
              ) : ridingAnimal ? (
                <button
                  type="button"
                  className="soma-vilaga__pill soma-vilaga__pill--vehicle-exit"
                  onClick={toggleVehicle}
                >
                  🚪 Leszállás
                </button>
              ) : nearbyVehicle ? (
                <button
                  type="button"
                  className="soma-vilaga__pill soma-vilaga__pill--vehicle"
                  onClick={toggleVehicle}
                >
                  🚗 Beszállás ({nearbyVehicle.name})
                </button>
              ) : nearbyRideable ? (
                <button
                  type="button"
                  className="soma-vilaga__pill soma-vilaga__pill--vehicle"
                  onClick={toggleVehicle}
                >
                  {nearbyRideable.kind === 'bear' ? '🐻' : '🐴'} Felülés ({nearbyRideable.name})
                </button>
              ) : nearbyHouse ? (
                <button
                  type="button"
                  className="soma-vilaga__pill soma-vilaga__pill--vehicle"
                  onClick={toggleVehicle}
                >
                  {nearbyHouse.id === 'my-luxury-villa'
                    ? '🏰 Bemegy a Villába'
                    : '🏠 Bemegy'}
                </button>
              ) : nearbyRocket ? (
                <button
                  type="button"
                  className="soma-vilaga__pill soma-vilaga__pill--vehicle"
                  onClick={toggleVehicle}
                >
                  {inSpace ? '🌍 Vissza a Földre!' : '🚀 Felszállás az űrbe!'}
                </button>
              ) : nearbyMall ? (
                <button
                  type="button"
                  className="soma-vilaga__pill soma-vilaga__pill--vehicle"
                  onClick={toggleVehicle}
                >
                  🛍️ Bemegy a Plázába
                </button>
              ) : nearbyShopInfo ? (
                <button
                  type="button"
                  className="soma-vilaga__pill soma-vilaga__pill--vehicle"
                  onClick={toggleVehicle}
                >
                  {nearbyShopInfo.category === 'salon'
                    ? '💅'
                    : nearbyShopInfo.category === 'petshop'
                      ? '🐾'
                      : nearbyShopInfo.category === 'food'
                        ? '🍕'
                        : '🏪'}{' '}
                  {nearbyShopInfo.name}
                </button>
              ) : null}
              <button
                type="button"
                className="soma-vilaga__pill"
                onClick={toggleMute}
                aria-label={muted ? 'Hang bekapcsolása' : 'Hang némítása'}
              >
                {muted ? '🔇 Néma' : '🔊 Hang'}
              </button>
              <button
                type="button"
                className="soma-vilaga__pill"
                onClick={toggleFullscreen}
                aria-label="Teljes képernyő"
              >
                {isFullscreen ? '🗗 Kis nézet' : '⛶ Teljes'}
              </button>
            </div>
          </div>

          {/* Alsó érintőképernyős / egér vezérlők */}
          <div className="soma-vilaga__controls-bottom">
            <div
              className="soma-vilaga__joystick"
              onPointerDown={handleJoyDown}
              onPointerMove={handleJoyMove}
              onPointerUp={handleJoyUp}
              onPointerCancel={handleJoyUp}
              aria-label="Irányító kar"
            >
              <div
                className="soma-vilaga__joystick-knob"
                style={{
                  transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
                }}
              />
            </div>

            <div className="soma-vilaga__action-btns">
              <button
                type="button"
                className="soma-vilaga__action-btn soma-vilaga__action-btn--hammer"
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerHammer();
                }}
              >
                🔨
                <span>Törés</span>
              </button>
              <button
                type="button"
                className={`soma-vilaga__action-btn soma-vilaga__action-btn--sprint ${
                  sprintToggle ? 'soma-vilaga__action-btn--sprint-active' : ''
                }`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (playerRef.current.hunger <= 0) {
                    somaSounds.playBonk();
                    setQuestToast('🍔 Éhes vagy! Egyél valamit egy büfében vagy étteremben!');
                    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
                    toastTimerRef.current = window.setTimeout(() => setQuestToast(null), 2800);
                    return;
                  }
                  setSprintToggle((prev) => !prev);
                }}
              >
                {sprintToggle ? '🔥' : '⚡'}
                <span>Futás</span>
              </button>
              <button
                type="button"
                className="soma-vilaga__action-btn soma-vilaga__action-btn--wobble"
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerWobble();
                }}
              >
                🫠
                <span>Lötyög</span>
              </button>
              <button
                type="button"
                className="soma-vilaga__action-btn"
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerJump();
                }}
              >
                ⬆️
                <span>Ugrás</span>
              </button>
            </div>
          </div>

          <div className="soma-vilaga__hint">
            WASD / Nyilak: Mozgás • Shift: Futás • Szóköz: Ugrás / Duda • Q: Kalapács • E: Lötyögés • F: Be-/Kiszállás • M: Térkép
          </div>

          <button
            type="button"
            className={`soma-vilaga__map-btn ${
              showMap ? 'soma-vilaga__map-btn--active' : ''
            }`}
            onClick={() => setShowMap((prev) => !prev)}
            aria-label="Világtérkép megnyitása vagy bezárása"
          >
            🗺️ {showMap ? 'Bezár' : 'Térkép'}
          </button>

          {showMap && (
            <div className="soma-vilaga__map-overlay" aria-label="Világtérkép">
              <canvas
                ref={mapCanvasRef}
                width={260}
                height={195}
                className="soma-vilaga__map-canvas"
              />
              <div className="soma-vilaga__map-legend">
                <span>🔴 Te</span>
                <span>🔺 Villa</span>
                <span>🔵 Tó</span>
                <span>⭐ Csillag</span>
              </div>
            </div>
          )}

          {questToast && <div className="soma-vilaga__toast">{questToast}</div>}

          {activeJob && jobHudText && !insideHouse && !insideMall && (
            <div className="soma-vilaga__job-banner">
              <span>{jobHudText}</span>
              <button
                type="button"
                className="soma-vilaga__job-cancel"
                onClick={() => {
                  activeJobRef.current = null;
                  setActiveJob(null);
                }}
                title="Munka megszakítása"
              >
                ✕
              </button>
            </div>
          )}

          {jobsOpen && (
            <div
              className="soma-vilaga__quest-backdrop"
              onClick={() => setJobsOpen(false)}
            >
              <div
                className="soma-vilaga__quest-modal"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-label="Munkák"
              >
                <div className="soma-vilaga__quest-header">
                  <h2 className="soma-vilaga__quest-title">💼 Munkák — Keress pénzt!</h2>
                  <button
                    type="button"
                    className="soma-vilaga__quest-close"
                    onClick={() => setJobsOpen(false)}
                    aria-label="Bezárás"
                  >
                    ✕
                  </button>
                </div>

                <div className="soma-vilaga__quest-list">
                  <div className="soma-vilaga__quest-item">
                    <div className="soma-vilaga__quest-row">
                      <span className="soma-vilaga__quest-name">📦 Csomagszállítás</span>
                      <button
                        type="button"
                        className="soma-vilaga__wardrobe-chip soma-vilaga__wardrobe-chip--active"
                        onClick={() => startJob('delivery')}
                      >
                        Elvállal (+45 💰)
                      </button>
                    </div>
                    <p className="soma-vilaga__quest-desc">
                      Vigyél el egy csomagot a zöld jelzővel mutatott célpontba!
                    </p>
                  </div>

                  <div className="soma-vilaga__quest-item">
                    <div className="soma-vilaga__quest-row">
                      <span className="soma-vilaga__quest-name">🌿 Kertész munka</span>
                      <button
                        type="button"
                        className="soma-vilaga__wardrobe-chip soma-vilaga__wardrobe-chip--active"
                        onClick={() => startJob('cleaner')}
                      >
                        Elvállal (+100 💰 összesen)
                      </button>
                    </div>
                    <p className="soma-vilaga__quest-desc">
                      Szedj össze 5 lehullott falevelet a közeledben (+8 💰 darabonként + 60 💰 bónusz)!
                    </p>
                  </div>

                  <div className="soma-vilaga__quest-item">
                    <div className="soma-vilaga__quest-row">
                      <span className="soma-vilaga__quest-name">🚕 Taxi fuvar</span>
                      <button
                        type="button"
                        className="soma-vilaga__wardrobe-chip soma-vilaga__wardrobe-chip--active"
                        onClick={() => startJob('taxi')}
                      >
                        Elvállal (+75 💰)
                      </button>
                    </div>
                    <p className="soma-vilaga__quest-desc">
                      Vedd fel az utast és vidd el a célállomásra (gyalog, autóval vagy lóháton)!
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {insideHouse && (
            <div className="soma-vilaga__furnish-bar" aria-label="Ház berendezése">
              {FURNITURE_CATALOG.map((item) => (
                <button
                  key={item.kind}
                  type="button"
                  className="soma-vilaga__furnish-btn"
                  onClick={() => placeFurniture(item.kind)}
                >
                  <span>{item.icon}</span>
                  <span>{item.name}</span>
                </button>
              ))}
              <button
                type="button"
                className="soma-vilaga__furnish-btn soma-vilaga__furnish-btn--del"
                onClick={removeNearestFurniture}
              >
                🗑️ Töröl
              </button>
            </div>
          )}

          {openShopModal && (
            <div
              className="soma-vilaga__quest-backdrop"
              onClick={() => setOpenShopModal(null)}
            >
              <div
                className="soma-vilaga__quest-modal"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-label={openShopModal.name}
              >
                <div className="soma-vilaga__quest-header">
                  <h2 className="soma-vilaga__quest-title">
                    {openShopModal.category === 'salon'
                      ? '💅 Szépségszalon'
                      : openShopModal.category === 'toys'
                        ? '🧸 Játékbolt'
                        : openShopModal.category === 'petshop'
                          ? '🐾 Kis kedvenc bolt'
                          : openShopModal.category === 'food'
                            ? `🍕 ${openShopModal.name}`
                            : '👕 Divatbolt'}{' '}
                    — 💰 {economy.coins}
                  </h2>
                  <button
                    type="button"
                    className="soma-vilaga__quest-close"
                    onClick={() => setOpenShopModal(null)}
                    aria-label="Bezárás"
                  >
                    ✕
                  </button>
                </div>

                <div className="soma-vilaga__quest-list">
                  {openShopModal.category === 'food' &&
                    FOOD_ITEMS.map((food) => {
                      const canAfford = economy.coins >= food.price;
                      return (
                        <div key={food.id} className="soma-vilaga__quest-item">
                          <div className="soma-vilaga__quest-row">
                            <span className="soma-vilaga__quest-name">
                              {food.icon} {food.name}
                            </span>
                            <button
                              type="button"
                              className="soma-vilaga__wardrobe-chip soma-vilaga__wardrobe-chip--active"
                              disabled={!canAfford}
                              onClick={() => eatFoodItem(food)}
                            >
                              {food.price === 0 ? 'Ingyen eszik' : `Eszik (💰 ${food.price})`}
                            </button>
                          </div>
                          <p className="soma-vilaga__quest-desc">{food.description}</p>
                        </div>
                      );
                    })}

                  {openShopModal.category === 'petshop' &&
                    PET_CATALOG.map((petItem) => {
                      const canAfford = economy.coins >= petItem.price;
                      return (
                        <div key={petItem.kind} className="soma-vilaga__quest-item">
                          <div className="soma-vilaga__quest-row">
                            <span className="soma-vilaga__quest-name">
                              {petItem.icon} {petItem.defaultName}
                            </span>
                            <button
                              type="button"
                              className="soma-vilaga__wardrobe-chip soma-vilaga__wardrobe-chip--active"
                              disabled={!canAfford}
                              onClick={() => buyPet(petItem)}
                            >
                              Örökbefogad (💰 {petItem.price})
                            </button>
                          </div>
                          <p className="soma-vilaga__quest-desc">{petItem.description}</p>
                        </div>
                      );
                    })}

                  {SHOP_ITEMS.filter(
                    (it) => it.category === openShopModal.category
                  ).map((item) => {
                    const owned = economy.purchasedIds.includes(item.id);
                    const canAfford = economy.coins >= item.price;
                    return (
                      <div
                        key={item.id}
                        className={`soma-vilaga__quest-item ${
                          owned ? 'soma-vilaga__quest-item--done' : ''
                        }`}
                      >
                        <div className="soma-vilaga__quest-row">
                          <span className="soma-vilaga__quest-name">
                            {item.icon} {item.name}
                          </span>
                          <button
                            type="button"
                            className={`soma-vilaga__wardrobe-chip ${
                              owned ? 'soma-vilaga__wardrobe-chip--active' : ''
                            }`}
                            disabled={!owned && !canAfford}
                            onClick={() => buyOrEquipItem(item)}
                          >
                            {owned ? '✅ Felvesz' : `💰 ${item.price}`}
                          </button>
                        </div>
                        <p className="soma-vilaga__quest-desc">{item.description}</p>
                      </div>
                    );
                  })}

                  {openShopModal.category === 'salon' && (
                    <button
                      type="button"
                      className="soma-vilaga__wardrobe-chip"
                      onClick={() =>
                        setOutfit((prev) => ({
                          ...prev,
                          lipstick: '',
                          eyeshadow: '',
                          blush: '',
                          nailColor: '',
                          nailGlitter: false,
                        }))
                      }
                    >
                      🧼 Smink & köröm lemosása
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {petsOpen && (
            <div
              className="soma-vilaga__quest-backdrop"
              onClick={() => setPetsOpen(false)}
            >
              <div
                className="soma-vilaga__quest-modal"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-label="Kedvenceim"
              >
                <div className="soma-vilaga__quest-header">
                  <h2 className="soma-vilaga__quest-title">
                    🐾 Kedvenceim ({petsData.pets.length})
                  </h2>
                  <button
                    type="button"
                    className="soma-vilaga__quest-close"
                    onClick={() => setPetsOpen(false)}
                    aria-label="Bezárás"
                  >
                    ✕
                  </button>
                </div>

                <div className="soma-vilaga__quest-list">
                  {petsData.pets.length === 0 ? (
                    <p className="soma-vilaga__quest-desc">
                      Még nincs kis kedvenced! Látogass el a <strong>🐾 Kis kedvenc bolt</strong>ba
                      (vagy a Plázába), és fogadj örökbe egyet!
                    </p>
                  ) : (
                    petsData.pets.map((pet) => {
                      const isWalking = petsData.activePetId === pet.id;
                      const icon =
                        PET_CATALOG.find((c) => c.kind === pet.kind)?.icon ?? '🐾';
                      return (
                        <div
                          key={pet.id}
                          className={`soma-vilaga__quest-item ${
                            isWalking ? 'soma-vilaga__quest-item--done' : ''
                          }`}
                        >
                          <div className="soma-vilaga__quest-row">
                            <span className="soma-vilaga__quest-name">{icon}</span>
                            <input
                              type="text"
                              className="soma-vilaga__pet-input"
                              value={pet.name}
                              maxLength={18}
                              onChange={(e) => {
                                const val = e.target.value;
                                updatePets((prev) => ({
                                  ...prev,
                                  pets: prev.pets.map((pt) =>
                                    pt.id === pet.id
                                      ? { ...pt, name: val, renamed: true }
                                      : pt
                                  ),
                                  todo: { ...prev.todo, namedPet: true },
                                }));
                              }}
                              aria-label="Kisállat neve"
                            />
                            <button
                              type="button"
                              className={`soma-vilaga__wardrobe-chip ${
                                isWalking ? 'soma-vilaga__wardrobe-chip--active' : ''
                              }`}
                              onClick={() =>
                                updatePets((prev) => ({
                                  ...prev,
                                  activePetId: isWalking ? null : pet.id,
                                }))
                              }
                            >
                              {isWalking ? '🦮 Sétál (Kiveszem)' : '🛏️ Kutyaágyban pihen'}
                            </button>
                          </div>

                          <div className="soma-vilaga__quest-desc" style={{ marginTop: 6 }}>
                            🍖 Éhség: {pet.hunger}% • 💖 Boldogság: {pet.happiness}%
                          </div>

                          <div className="soma-vilaga__pet-actions">
                            <button
                              type="button"
                              className="soma-vilaga__wardrobe-chip"
                              disabled={economy.coins < 5}
                              onClick={() => {
                                addCoins(-5);
                                updatePets((prev) => ({
                                  ...prev,
                                  pets: prev.pets.map((pt) =>
                                    pt.id === pet.id
                                      ? {
                                          ...pt,
                                          hunger: Math.min(100, pt.hunger + 25),
                                          happiness: Math.min(100, pt.happiness + 10),
                                        }
                                      : pt
                                  ),
                                  todo: { ...prev.todo, fedPet: true },
                                }));
                                somaSounds.playStarPickup();
                              }}
                            >
                              🍖 Etetés (5 💰)
                            </button>
                            <button
                              type="button"
                              className="soma-vilaga__wardrobe-chip"
                              onClick={() => {
                                updatePets((prev) => ({
                                  ...prev,
                                  pets: prev.pets.map((pt) =>
                                    pt.id === pet.id
                                      ? {
                                          ...pt,
                                          happiness: Math.min(100, pt.happiness + 20),
                                        }
                                      : pt
                                  ),
                                  todo: { ...prev.todo, caredPet: true },
                                }));
                                somaSounds.playWobble();
                              }}
                            >
                              🤗 Simogatás
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {todoOpen && (
            <div
              className="soma-vilaga__quest-backdrop"
              onClick={() => setTodoOpen(false)}
            >
              <div
                className="soma-vilaga__quest-modal"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-label="To-Do lista"
              >
                <div className="soma-vilaga__quest-header">
                  <h2 className="soma-vilaga__quest-title">
                    📝 Teendők (To-Do List {todoDoneCount}/5)
                  </h2>
                  <button
                    type="button"
                    className="soma-vilaga__quest-close"
                    onClick={() => setTodoOpen(false)}
                    aria-label="Bezárás"
                  >
                    ✕
                  </button>
                </div>

                <div className="soma-vilaga__quest-list">
                  {[
                    {
                      done: petsData.todo.boughtPet,
                      label: '🐾 Vásárolj egy kis kedvencet a Kis kedvenc boltban',
                    },
                    {
                      done: petsData.todo.namedPet,
                      label: '✏️ Nevezd el a kis kedvencedet a Kedvenceimben',
                    },
                    {
                      done: petsData.todo.fedPet,
                      label: '🍖 Etesd meg a kis kedvencedet',
                    },
                    {
                      done: petsData.todo.caredPet,
                      label: '💖 Simogasd meg és gondoskodj róla',
                    },
                    {
                      done: petsData.todo.walkedPet,
                      label: '🦮 Vidd el sétálni a világban',
                    },
                  ].map((t, idx) => (
                    <div
                      key={idx}
                      className={`soma-vilaga__quest-item ${
                        t.done ? 'soma-vilaga__quest-item--done' : ''
                      }`}
                    >
                      <div className="soma-vilaga__quest-row">
                        <span className="soma-vilaga__quest-name">
                          {t.done ? '✅ ' : '⬜ '}
                          {t.label}
                        </span>
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    className="soma-vilaga__wardrobe-chip"
                    onClick={() =>
                      updatePets((prev) => ({
                        ...prev,
                        walkDistanceWithPet: 0,
                        todo: {
                          boughtPet: prev.pets.length > 0,
                          namedPet: false,
                          fedPet: false,
                          caredPet: false,
                          walkedPet: false,
                        },
                      }))
                    }
                  >
                    🔄 Napi To-Do lista újraindítása
                  </button>
                </div>
              </div>
            </div>
          )}

          {wardrobeOpen && (
            <div
              className="soma-vilaga__quest-backdrop"
              onClick={() => setWardrobeOpen(false)}
            >
              <div
                className="soma-vilaga__quest-modal"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-label="Öltöztető"
              >
                <div className="soma-vilaga__quest-header">
                  <h2 className="soma-vilaga__quest-title">👕 Öltöztető</h2>
                  <button
                    type="button"
                    className="soma-vilaga__quest-close"
                    onClick={() => setWardrobeOpen(false)}
                    aria-label="Bezárás"
                  >
                    ✕
                  </button>
                </div>

                <div className="soma-vilaga__quest-list">
                  <div className="soma-vilaga__wardrobe-section">
                    <span className="soma-vilaga__wardrobe-label">Kalap / Fejfedő</span>
                    <div className="soma-vilaga__wardrobe-options">
                      {(
                        [
                          ['none', 'Nincs'],
                          ['cap', '🧢 Sapka'],
                          ['crown', '👑 Korona'],
                          ['cowboy', '🤠 Cowboy'],
                          ['bow', '🎀 Masni'],
                        ] as Array<[HatKind, string]>
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          className={`soma-vilaga__wardrobe-chip ${
                            outfit.hat === val ? 'soma-vilaga__wardrobe-chip--active' : ''
                          }`}
                          onClick={() => setOutfit((prev) => ({ ...prev, hat: val }))}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="soma-vilaga__wardrobe-section">
                    <span className="soma-vilaga__wardrobe-label">Ruha stílusa</span>
                    <div className="soma-vilaga__wardrobe-options">
                      {(
                        [
                          ['overalls', '👖 Kantáros'],
                          ['tshirt', '👕 Póló'],
                          ['superhero', '🦸 Szuperhős'],
                          ['dress', '👗 Ruha'],
                        ] as Array<[OutfitStyle, string]>
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          className={`soma-vilaga__wardrobe-chip ${
                            outfit.style === val ? 'soma-vilaga__wardrobe-chip--active' : ''
                          }`}
                          onClick={() => setOutfit((prev) => ({ ...prev, style: val }))}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="soma-vilaga__wardrobe-section">
                    <span className="soma-vilaga__wardrobe-label">Ruha színe</span>
                    <div className="soma-vilaga__wardrobe-options">
                      {OUTFIT_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          className={`soma-vilaga__color-dot ${
                            outfit.outfitColor === c.hex
                              ? 'soma-vilaga__color-dot--active'
                              : ''
                          }`}
                          style={{ backgroundColor: c.hex, width: 26, height: 26 }}
                          title={c.name}
                          onClick={() =>
                            setOutfit((prev) => ({ ...prev, outfitColor: c.hex }))
                          }
                        />
                      ))}
                    </div>
                  </div>

                  <div className="soma-vilaga__wardrobe-section">
                    <span className="soma-vilaga__wardrobe-label">Szemüveg</span>
                    <div className="soma-vilaga__wardrobe-options">
                      {(
                        [
                          ['none', 'Nincs'],
                          ['sunglasses', '😎 Napszemüveg'],
                          ['round', '🤓 Szemüveg'],
                        ] as Array<[GlassesKind, string]>
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          className={`soma-vilaga__wardrobe-chip ${
                            outfit.glasses === val ? 'soma-vilaga__wardrobe-chip--active' : ''
                          }`}
                          onClick={() => setOutfit((prev) => ({ ...prev, glasses: val }))}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {questsOpen && (
            <div
              className="soma-vilaga__quest-backdrop"
              onClick={() => setQuestsOpen(false)}
            >
              <div
                className="soma-vilaga__quest-modal"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-label="Küldetések listája"
              >
                <div className="soma-vilaga__quest-header">
                  <h2 className="soma-vilaga__quest-title">
                    📜 Küldetések ({completedCount}/{quests.length})
                  </h2>
                  <button
                    type="button"
                    className="soma-vilaga__quest-close"
                    onClick={() => setQuestsOpen(false)}
                    aria-label="Bezárás"
                  >
                    ✕
                  </button>
                </div>

                <div className="soma-vilaga__quest-list">
                  {quests.map((q) => {
                    const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
                    const badgeClass =
                      q.difficulty === 'Könnyű'
                        ? 'easy'
                        : q.difficulty === 'Közepes'
                          ? 'medium'
                          : q.difficulty === 'Nehéz'
                            ? 'hard'
                            : 'master';
                    return (
                      <div
                        key={q.id}
                        className={`soma-vilaga__quest-item ${
                          q.completed ? 'soma-vilaga__quest-item--done' : ''
                        }`}
                      >
                        <div className="soma-vilaga__quest-row">
                          <span className="soma-vilaga__quest-name">
                            {q.completed ? '✅ ' : ''}
                            {q.title}
                          </span>
                          <span
                            className={`soma-vilaga__quest-badge soma-vilaga__quest-badge--${badgeClass}`}
                          >
                            {q.difficulty}
                          </span>
                        </div>
                        <p className="soma-vilaga__quest-desc">{q.description}</p>
                        <div className="soma-vilaga__quest-bar-wrap">
                          <div className="soma-vilaga__quest-bar">
                            <div
                              className="soma-vilaga__quest-bar-fill"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="soma-vilaga__quest-count">
                            {q.progress}/{q.target}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

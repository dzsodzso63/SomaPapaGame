import { drawGroundShadow, worldToScreen, type Camera } from './projection';

export type PetKind = 'dog' | 'cat' | 'bunny' | 'fox' | 'dragon';

export interface PetCatalogItem {
  kind: PetKind;
  defaultName: string;
  icon: string;
  price: number;
  color: string;
  description: string;
}

export interface OwnedPet {
  id: string;
  kind: PetKind;
  name: string;
  color: string;
  hunger: number; // 0..100 (100 = jóllakott)
  happiness: number; // 0..100 (100 = nagyon boldog)
  renamed: boolean;
}

export interface PetTodoState {
  boughtPet: boolean;
  namedPet: boolean;
  fedPet: boolean;
  caredPet: boolean;
  walkedPet: boolean;
}

export interface PetsSaveData {
  pets: OwnedPet[];
  activePetId: string | null;
  todo: PetTodoState;
  walkDistanceWithPet: number;
}

export const PET_CATALOG: PetCatalogItem[] = [
  {
    kind: 'dog',
    defaultName: 'Bodri',
    icon: '🐶',
    price: 50,
    color: '#d97706',
    description: 'Hűséges, csóváló farkú kiskutya',
  },
  {
    kind: 'cat',
    defaultName: 'Cirmi',
    icon: '🐱',
    price: 55,
    color: '#f97316',
    description: 'Doromboló, játékos kiscica',
  },
  {
    kind: 'bunny',
    defaultName: 'Tappancs',
    icon: '🐰',
    price: 45,
    color: '#f8fafc',
    description: 'Pihe-puha ugrándozó törpenyúl',
  },
  {
    kind: 'fox',
    defaultName: 'Vuk',
    icon: '🦊',
    price: 75,
    color: '#ea580c',
    description: 'Fürge, bozontos farkú kisróka',
  },
  {
    kind: 'dragon',
    defaultName: 'Süsüke',
    icon: '🐉',
    price: 120,
    color: '#22c55e',
    description: 'Apró, barátságos zöld sárkány',
  },
];

const PETS_KEY = 'soma-vilaga-pets-v1';

export function loadPetsData(): PetsSaveData {
  const base: PetsSaveData = {
    pets: [],
    activePetId: null,
    todo: {
      boughtPet: false,
      namedPet: false,
      fedPet: false,
      caredPet: false,
      walkedPet: false,
    },
    walkDistanceWithPet: 0,
  };
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(PETS_KEY);
    if (!raw) return base;
    const data = JSON.parse(raw) as Partial<PetsSaveData>;
    return {
      pets: Array.isArray(data.pets) ? data.pets : [],
      activePetId: data.activePetId ?? null,
      todo: { ...base.todo, ...(data.todo ?? {}) },
      walkDistanceWithPet: Number(data.walkDistanceWithPet) || 0,
    };
  } catch {
    return base;
  }
}

export function savePetsData(data: PetsSaveData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PETS_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

/**
 * A sétáltatott kis kedvenc kirajzolása 2.5D-ben névtáblával.
 */
export function drawFollowingPet(
  ctx: CanvasRenderingContext2D,
  pet: OwnedPet,
  wx: number,
  wy: number,
  wz: number,
  facing: number,
  isMoving: boolean,
  cam: Camera,
  time: number
) {
  const z = cam.zoom;
  drawGroundShadow(ctx, wx, wy, 14, wz, cam, 0.22);

  const base = worldToScreen(wx, wy, wz, cam);
  const flipX = Math.cos(facing) < -0.1 ? -1 : 1;
  const hop = isMoving ? Math.abs(Math.sin(time * 12)) * 4 * z : Math.sin(time * 4) * 1.2 * z;

  ctx.save();
  ctx.translate(base.x, base.y - hop);
  ctx.scale(z * flipX, z);

  // Farok
  const tailWag = Math.sin(time * 10) * 4;
  ctx.strokeStyle = pet.color;
  ctx.lineWidth = pet.kind === 'fox' ? 5 : 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -8);
  ctx.quadraticCurveTo(-18, -14 + tailWag, -15, -20 + tailWag);
  ctx.stroke();

  // Test
  ctx.fillStyle = pet.color;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -8, 12, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fej
  ctx.beginPath();
  ctx.arc(9, -15, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fülek fajta szerint
  if (pet.kind === 'bunny') {
    ctx.beginPath();
    ctx.ellipse(7, -26, 2.5, 6, -0.15, 0, Math.PI * 2);
    ctx.ellipse(11, -26, 2.5, 6, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (pet.kind === 'cat' || pet.kind === 'fox') {
    ctx.beginPath();
    ctx.moveTo(4, -20);
    ctx.lineTo(6, -27);
    ctx.lineTo(10, -21);
    ctx.moveTo(10, -21);
    ctx.lineTo(13, -27);
    ctx.lineTo(15, -19);
    ctx.fill();
    ctx.stroke();
  } else if (pet.kind === 'dragon') {
    // Kis szárny
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(-2, -12);
    ctx.lineTo(-10, -24);
    ctx.lineTo(4, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Kutyus lógó fül
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.ellipse(5, -14, 3, 5.5, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Szem és orr
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(12, -16, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pet.kind === 'bunny' ? '#fb7185' : '#0f172a';
  ctx.beginPath();
  ctx.arc(16, -14, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Névtábla a kisállat feje felett
  ctx.save();
  ctx.font = `bold ${Math.round(11 * z)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  const tw = ctx.measureText(pet.name).width + 12 * z;
  ctx.beginPath();
  ctx.roundRect(base.x - tw * 0.5, base.y - 44 * z - hop, tw, 17 * z, 999);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.fillText(pet.name, base.x, base.y - 35.5 * z - hop);
  ctx.restore();
}

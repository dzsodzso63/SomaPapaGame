import { worldToScreen, type Camera } from './projection';
import type { OutfitConfig } from './types';

export type ShopCategory = 'fashion' | 'toys' | 'salon' | 'petshop' | 'food';

export interface FoodMenuItem {
  id: string;
  name: string;
  icon: string;
  price: number;
  hungerRestore: number;
  description: string;
}

export const FOOD_ITEMS: FoodMenuItem[] = [
  {
    id: 'food-water',
    name: 'Friss víz',
    icon: '💧',
    price: 0,
    hungerRestore: 2,
    description: 'Ingyenes frissítő (+2 kajaszint)',
  },
  {
    id: 'food-apple',
    name: 'Ropogós alma',
    icon: '🍎',
    price: 5,
    hungerRestore: 3,
    description: 'Egészséges finomság (+3 kajaszint)',
  },
  {
    id: 'food-icecream',
    name: 'Eperfagyi',
    icon: '🍦',
    price: 8,
    hungerRestore: 4,
    description: 'Hűsítő édesség (+4 kajaszint)',
  },
  {
    id: 'food-hotdog',
    name: 'Hot-dog',
    icon: '🌭',
    price: 10,
    hungerRestore: 5,
    description: 'Finom büfés hot-dog (+5 kajaszint)',
  },
  {
    id: 'food-burger',
    name: 'Sajtburger',
    icon: '🍔',
    price: 15,
    hungerRestore: 7,
    description: 'Laktató sajtburger (+7 kajaszint)',
  },
  {
    id: 'food-pizza',
    name: 'Óriás pizza',
    icon: '🍕',
    price: 25,
    hungerRestore: 10,
    description: 'Teljesen feltölti a kajaszintedet (+10)!',
  },
];

export interface ShopItem {
  id: string;
  category: ShopCategory;
  name: string;
  icon: string;
  price: number;
  description: string;
  applyOutfit?: Partial<OutfitConfig>;
  grantBoost?: 'superJump' | 'turboSpeed';
}

export interface EconomyState {
  coins: number;
  purchasedIds: string[];
  superJump: boolean;
  turboSpeed: boolean;
}

const ECONOMY_KEY = 'soma-vilaga-economy-v1';

export function loadEconomy(): EconomyState {
  const base: EconomyState = {
    coins: 200,
    purchasedIds: [],
    superJump: false,
    turboSpeed: false,
  };
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(ECONOMY_KEY);
    if (!raw) return base;
    const data = JSON.parse(raw) as Partial<EconomyState>;
    return {
      coins: typeof data.coins === 'number' ? data.coins : 200,
      purchasedIds: Array.isArray(data.purchasedIds) ? data.purchasedIds : [],
      superJump: Boolean(data.superJump),
      turboSpeed: Boolean(data.turboSpeed),
    };
  } catch {
    return base;
  }
}

export function saveEconomy(state: EconomyState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ECONOMY_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export const SHOP_ITEMS: ShopItem[] = [
  // Divatbolt
  {
    id: 'shop-crown',
    category: 'fashion',
    name: 'Arany korona',
    icon: '👑',
    price: 40,
    description: 'Királyi aranykorona a fejedre',
    applyOutfit: { hat: 'crown' },
  },
  {
    id: 'shop-cowboy',
    category: 'fashion',
    name: 'Cowboy kalap',
    icon: '🤠',
    price: 35,
    description: 'Vadnyugati kalap',
    applyOutfit: { hat: 'cowboy' },
  },
  {
    id: 'shop-cape',
    category: 'fashion',
    name: 'Szuperhős köpeny',
    icon: '🦸',
    price: 60,
    description: 'Lobogó szuperhős ruha és köpeny',
    applyOutfit: { style: 'superhero', outfitColor: '#ef4444' },
  },
  {
    id: 'shop-dress',
    category: 'fashion',
    name: 'Ünnepi ruha',
    icon: '👗',
    price: 50,
    description: 'Csinos rózsaszín ruha',
    applyOutfit: { style: 'dress', outfitColor: '#ec4899' },
  },
  {
    id: 'shop-sunglasses',
    category: 'fashion',
    name: 'Napszemüveg',
    icon: '😎',
    price: 30,
    description: 'Menő sötét napszemüveg',
    applyOutfit: { glasses: 'sunglasses' },
  },
  {
    id: 'shop-hair-spiky',
    category: 'fashion',
    name: 'Tüsi frizura',
    icon: '🦔',
    price: 25,
    description: 'Vagány tüsis haj',
    applyOutfit: { hair: 'spiky' },
  },
  {
    id: 'shop-hair-pigtails',
    category: 'fashion',
    name: 'Copfos haj',
    icon: '🎀',
    price: 25,
    description: 'Aranyos két copf',
    applyOutfit: { hair: 'pigtails' },
  },
  {
    id: 'shop-hair-long',
    category: 'fashion',
    name: 'Hosszú haj',
    icon: '💁',
    price: 30,
    description: 'Szép hosszú frizura',
    applyOutfit: { hair: 'long' },
  },

  // Játékbolt / Extrák
  {
    id: 'shop-superjump',
    category: 'toys',
    name: 'Rugós ugrócipő',
    icon: '🦘',
    price: 80,
    description: 'Magasabbra tudsz ugrani!',
    grantBoost: 'superJump',
  },
  {
    id: 'shop-turbo',
    category: 'toys',
    name: 'Turbó futócipő',
    icon: '🚀',
    price: 90,
    description: 'Még gyorsabb futás!',
    grantBoost: 'turboSpeed',
  },

  // Szépségszalon (Smink & Köröm)
  {
    id: 'salon-lip-red',
    category: 'salon',
    name: 'Piros rúzs',
    icon: '💄',
    price: 15,
    description: 'Élénkpiros smink rúzs',
    applyOutfit: { lipstick: '#e11d48' },
  },
  {
    id: 'salon-lip-pink',
    category: 'salon',
    name: 'Rózsaszín rúzs',
    icon: '💋',
    price: 15,
    description: 'Cuki rózsaszín rúzs',
    applyOutfit: { lipstick: '#f472b6' },
  },
  {
    id: 'salon-eye-blue',
    category: 'salon',
    name: 'Kék szemhéjfesték',
    icon: '👁️',
    price: 20,
    description: 'Csillogó égkék szemhéjpúder',
    applyOutfit: { eyeshadow: '#38bdf8' },
  },
  {
    id: 'salon-eye-purple',
    category: 'salon',
    name: 'Lila szemhéjfesték',
    icon: '✨',
    price: 20,
    description: 'Varázslatos lila szemhéjpúder',
    applyOutfit: { eyeshadow: '#c084fc' },
  },
  {
    id: 'salon-blush',
    category: 'salon',
    name: 'Rózsás pirosító',
    icon: '🌸',
    price: 15,
    description: 'Friss rózsás arcpirosító',
    applyOutfit: { blush: 'rgba(244, 63, 94, 0.55)' },
  },
  {
    id: 'salon-nail-pink',
    category: 'salon',
    name: 'Rózsaszín köröm',
    icon: '💅',
    price: 15,
    description: 'Szép rózsaszín körömlakk',
    applyOutfit: { nailColor: '#ec4899', nailGlitter: false },
  },
  {
    id: 'salon-nail-teal',
    category: 'salon',
    name: 'Türkiz köröm',
    icon: '💅',
    price: 15,
    description: 'Menő türkiz körömlakk',
    applyOutfit: { nailColor: '#06b6d4', nailGlitter: false },
  },
  {
    id: 'salon-nail-gold',
    category: 'salon',
    name: 'Csillámos arany köröm',
    icon: '✨',
    price: 25,
    description: 'Ragyogó arany köröm csillámmal',
    applyOutfit: { nailColor: '#facc15', nailGlitter: true },
  },
];

export const MALL_HALF_W = 420;
export const MALL_HALF_H = 260;

export const MALL_STALLS: Array<{
  id: string;
  category: ShopCategory;
  name: string;
  icon: string;
  x: number;
  y: number;
  color: string;
}> = [
  { id: 'stall-fashion', category: 'fashion', name: 'Divatbolt', icon: '👕', x: -285, y: -120, color: '#3b82f6' },
  { id: 'stall-salon', category: 'salon', name: 'Szépségszalon', icon: '💅', x: -95, y: -135, color: '#ec4899' },
  { id: 'stall-toys', category: 'toys', name: 'Játékbolt', icon: '🧸', x: 95, y: -135, color: '#f59e0b' },
  { id: 'stall-pet', category: 'petshop', name: 'Kis kedvenc bolt', icon: '🐾', x: 285, y: -120, color: '#10b981' },
];

/**
 * A Pláza belső terének kirajzolása 3 színes boltpulttal.
 */
export function drawMallInterior(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  nearbyStallId: string | null
) {
  const { width, height } = cam;
  const z = cam.zoom;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, height);

  const tl = worldToScreen(-MALL_HALF_W, -MALL_HALF_H, 0, cam);
  const br = worldToScreen(MALL_HALF_W, MALL_HALF_H, 0, cam);
  const w = br.x - tl.x;
  const h = br.y - tl.y;

  // Hátsó fal
  const wallH = 110 * z;
  ctx.fillStyle = '#f1f5f9';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3 * z;
  ctx.beginPath();
  ctx.roundRect(tl.x, tl.y - wallH, w, wallH + 6 * z, [14 * z, 14 * z, 0, 0]);
  ctx.fill();
  ctx.stroke();

  // Pláza felirat
  const signPos = worldToScreen(0, -MALL_HALF_H, 74, cam);
  ctx.fillStyle = '#1e293b';
  ctx.font = `bold ${Math.round(18 * z)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('🛍️ SOMA PLÁZA', signPos.x, signPos.y);

  // Fényes csempézett padló
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.roundRect(tl.x, tl.y, w, h, [0, 0, 14 * z, 14 * z]);
  ctx.fill();
  ctx.stroke();

  // Boltpultok kirajzolása
  for (const stall of MALL_STALLS) {
    const sp = worldToScreen(stall.x, stall.y, 0, cam);
    const isNear = nearbyStallId === stall.id;

    if (isNear) {
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3 * z;
      ctx.setLineDash([7 * z, 5 * z]);
      ctx.beginPath();
      ctx.roundRect(sp.x - 76 * z, sp.y - 44 * z, 152 * z, 68 * z, 12 * z);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = stall.color;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.4 * z;
    ctx.beginPath();
    ctx.roundRect(sp.x - 66 * z, sp.y - 34 * z, 132 * z, 46 * z, 10 * z);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(13 * z)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${stall.icon} ${stall.name}`, sp.x, sp.y - 11 * z);
  }

  // Kijárat szőnyeg
  const matPos = worldToScreen(0, MALL_HALF_H - 18, 0, cam);
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.roundRect(matPos.x - 48 * z, matPos.y - 14 * z, 96 * z, 24 * z, 6 * z);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(11 * z)}px system-ui, sans-serif`;
  ctx.fillText('KIJÁRAT', matPos.x, matPos.y - 2 * z);
}

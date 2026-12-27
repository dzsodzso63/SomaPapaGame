import type { OwnedPet } from './petData';
import { drawGroundShadow, TILT_Y, worldToScreen, type Camera } from './projection';
import type { FurnitureItem, FurnitureKind, OutfitConfig } from './types';

export const ROOM_HALF_W = 340;
export const ROOM_HALF_H = 240;
export const VILLA_HALF_W = 460;
export const VILLA_HALF_H = 300;

export const FURNITURE_CATALOG: Array<{
  kind: FurnitureKind;
  name: string;
  icon: string;
  defaultColor: string;
  radius: number;
  height: number;
  passable?: boolean;
}> = [
  { kind: 'sofa', name: 'Kanapé', icon: '🛋️', defaultColor: '#3b82f6', radius: 42, height: 34 },
  { kind: 'table', name: 'Asztal', icon: '🪑', defaultColor: '#b45309', radius: 34, height: 30 },
  { kind: 'bed', name: 'Ágy', icon: '🛏️', defaultColor: '#ef4444', radius: 44, height: 28 },
  { kind: 'plant', name: 'Virág', icon: '🪴', defaultColor: '#22c55e', radius: 18, height: 42 },
  { kind: 'tv', name: 'Tévé', icon: '📺', defaultColor: '#334155', radius: 28, height: 44 },
  { kind: 'rug', name: 'Szőnyeg', icon: '🧶', defaultColor: '#f59e0b', radius: 52, height: 2, passable: true },
  { kind: 'dogbed', name: 'Kutyaágy', icon: '🐶', defaultColor: '#ec4899', radius: 30, height: 14, passable: true },
];

export const DEFAULT_OUTFIT: OutfitConfig = {
  hat: 'none',
  style: 'overalls',
  outfitColor: '#2563eb',
  glasses: 'none',
  hair: 'none',
  lipstick: '',
  eyeshadow: '',
  blush: '',
  nailColor: '',
  nailGlitter: false,
};

export const OUTFIT_COLORS = [
  { name: 'Kék', hex: '#2563eb' },
  { name: 'Piros', hex: '#ef4444' },
  { name: 'Zöld', hex: '#16a34a' },
  { name: 'Rózsaszín', hex: '#ec4899' },
  { name: 'Lila', hex: '#9333ea' },
  { name: 'Narancs', hex: '#f97316' },
  { name: 'Arany', hex: '#eab308' },
  { name: 'Fekete', hex: '#1e293b' },
];

const HOUSES_STORAGE_KEY = 'soma-vilaga-houses-v1';
const OUTFIT_STORAGE_KEY = 'soma-vilaga-outfit-v1';

export function loadHouseInteriors(): Record<string, FurnitureItem[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(HOUSES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, FurnitureItem[]>) : {};
  } catch {
    return {};
  }
}

export function saveHouseInteriors(data: Record<string, FurnitureItem[]>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HOUSES_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadOutfit(): OutfitConfig {
  if (typeof window === 'undefined') return DEFAULT_OUTFIT;
  try {
    const raw = window.localStorage.getItem(OUTFIT_STORAGE_KEY);
    if (!raw) return DEFAULT_OUTFIT;
    return { ...DEFAULT_OUTFIT, ...(JSON.parse(raw) as Partial<OutfitConfig>) };
  } catch {
    return DEFAULT_OUTFIT;
  }
}

export function saveOutfit(outfit: OutfitConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OUTFIT_STORAGE_KEY, JSON.stringify(outfit));
  } catch {
    // Ignore storage errors
  }
}

/**
 * A ház belső szobájának kirajzolása 2.5D megdöntött nézetben.
 */
export function drawHouseRoom(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  accentColor: string,
  isVilla = false
) {
  const { width, height } = cam;
  const z = cam.zoom;
  const halfW = isVilla ? VILLA_HALF_W : ROOM_HALF_W;
  const halfH = isVilla ? VILLA_HALF_H : ROOM_HALF_H;

  // Sötét háttér a szobán kívül
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, width, height);

  const tl = worldToScreen(-halfW, -halfH, 0, cam);
  const br = worldToScreen(halfW, halfH, 0, cam);
  const roomW = br.x - tl.x;
  const roomH = br.y - tl.y;

  // Hátsó fal
  const wallH = (isVilla ? 136 : 120) * z;
  ctx.fillStyle = isVilla ? '#fffbeb' : '#fef3c7';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 3 * z;
  ctx.beginPath();
  ctx.roundRect(tl.x, tl.y - wallH, roomW, wallH + 8 * z, [14 * z, 14 * z, 0, 0]);
  ctx.fill();
  ctx.stroke();

  // Díszcsík a falon a ház színével
  ctx.fillStyle = isVilla ? '#facc15' : accentColor;
  ctx.fillRect(tl.x + 2 * z, tl.y - wallH + 10 * z, roomW - 4 * z, 14 * z);

  // Ablak a hátsó falon (kilátás a napos rétre)
  const winCenter = worldToScreen(0, -halfH, 68, cam);
  ctx.fillStyle = '#bae6fd';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 3 * z;
  ctx.beginPath();
  ctx.roundRect(winCenter.x - 52 * z, winCenter.y - 26 * z, 104 * z, 52 * z, 6 * z);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(winCenter.x, winCenter.y - 26 * z);
  ctx.lineTo(winCenter.x, winCenter.y + 26 * z);
  ctx.moveTo(winCenter.x - 52 * z, winCenter.y);
  ctx.lineTo(winCenter.x + 52 * z, winCenter.y);
  ctx.stroke();

  // Meleg faparketta vagy luxus márvány padló
  ctx.fillStyle = isVilla ? '#f1f5f9' : '#d9a066';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 3 * z;
  ctx.beginPath();
  ctx.roundRect(tl.x, tl.y, roomW, roomH, [0, 0, 14 * z, 14 * z]);
  ctx.fill();
  ctx.stroke();

  // Padlódeszka csíkok
  ctx.save();
  ctx.strokeStyle = isVilla ? 'rgba(148, 163, 184, 0.25)' : 'rgba(120, 53, 15, 0.16)';
  ctx.lineWidth = 1.5 * z;
  for (let gy = -halfH + 60; gy < halfH; gy += 60) {
    const p1 = worldToScreen(-halfW, gy, 0, cam);
    const p2 = worldToScreen(halfW, gy, 0, cam);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  ctx.restore();

  // Lábtörlő / kijárat alul középen
  const matPos = worldToScreen(0, halfH - 18, 0, cam);
  ctx.fillStyle = '#b91c1c';
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 2 * z;
  ctx.beginPath();
  ctx.roundRect(matPos.x - 44 * z, matPos.y - 14 * z, 88 * z, 24 * z, 6 * z);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fef2f2';
  ctx.font = `bold ${Math.round(11 * z)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KIJÁRAT', matPos.x, matPos.y - 2 * z);
}

/**
 * Egy berendezési tárgy kirajzolása 2.5D-ben.
 */
export function drawFurnitureItem(
  ctx: CanvasRenderingContext2D,
  item: FurnitureItem,
  cam: Camera,
  restingPet: OwnedPet | null = null
) {
  const z = cam.zoom;
  const base = worldToScreen(item.x, item.y, 0, cam);

  switch (item.kind) {
    case 'rug': {
      ctx.save();
      ctx.fillStyle = item.color;
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 2 * z;
      ctx.beginPath();
      ctx.ellipse(base.x, base.y, 64 * z, 44 * TILT_Y * z, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(base.x, base.y, 44 * z, 28 * TILT_Y * z, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'sofa': {
      drawGroundShadow(ctx, item.x, item.y, 44, 0, cam, 0.22);
      ctx.fillStyle = item.color;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.2 * z;
      // Háttámla
      ctx.beginPath();
      ctx.roundRect(base.x - 42 * z, base.y - 42 * z, 84 * z, 28 * z, 8 * z);
      ctx.fill();
      ctx.stroke();
      // Ülőke
      ctx.beginPath();
      ctx.roundRect(base.x - 44 * z, base.y - 22 * z, 88 * z, 22 * z, 7 * z);
      ctx.fill();
      ctx.stroke();
      // Karfák
      ctx.beginPath();
      ctx.roundRect(base.x - 48 * z, base.y - 30 * z, 14 * z, 28 * z, 6 * z);
      ctx.roundRect(base.x + 34 * z, base.y - 30 * z, 14 * z, 28 * z, 6 * z);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'table': {
      drawGroundShadow(ctx, item.x, item.y, 34, 0, cam, 0.2);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(base.x - 26 * z, base.y - 20 * z, 6 * z, 20 * z);
      ctx.fillRect(base.x + 20 * z, base.y - 20 * z, 6 * z, 20 * z);
      ctx.fillStyle = item.color;
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2 * z;
      ctx.beginPath();
      ctx.ellipse(base.x, base.y - 24 * z, 38 * z, 24 * TILT_Y * z, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'bed': {
      drawGroundShadow(ctx, item.x, item.y, 46, 0, cam, 0.22);
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2 * z;
      // Fejtámla
      ctx.beginPath();
      ctx.roundRect(base.x - 44 * z, base.y - 44 * z, 88 * z, 30 * z, 6 * z);
      ctx.fill();
      ctx.stroke();
      // Matrac + takaró
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(base.x - 42 * z, base.y - 24 * z, 84 * z, 26 * z, 6 * z);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.roundRect(base.x - 16 * z, base.y - 24 * z, 58 * z, 26 * z, 6 * z);
      ctx.fill();
      ctx.stroke();
      // Párna
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(base.x - 38 * z, base.y - 22 * z, 18 * z, 14 * z, 4 * z);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'plant': {
      drawGroundShadow(ctx, item.x, item.y, 18, 0, cam, 0.2);
      ctx.fillStyle = '#c2410c';
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 2 * z;
      ctx.beginPath();
      ctx.roundRect(base.x - 12 * z, base.y - 20 * z, 24 * z, 20 * z, 4 * z);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.color;
      for (const [dx, dy, r] of [
        [-8, -28, 9],
        [8, -28, 9],
        [0, -36, 11],
      ]) {
        ctx.beginPath();
        ctx.arc(base.x + dx * z, base.y + dy * z, r * z, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'tv': {
      drawGroundShadow(ctx, item.x, item.y, 28, 0, cam, 0.22);
      // Állvány
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2 * z;
      ctx.beginPath();
      ctx.roundRect(base.x - 28 * z, base.y - 18 * z, 56 * z, 18 * z, 4 * z);
      ctx.fill();
      ctx.stroke();
      // Képernyő
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(base.x - 26 * z, base.y - 50 * z, 52 * z, 32 * z, 5 * z);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(base.x - 21 * z, base.y - 45 * z, 42 * z, 22 * z);
      break;
    }

    case 'dogbed': {
      drawGroundShadow(ctx, item.x, item.y, 32, 0, cam, 0.2);
      // Puha párnás kutyaágy
      ctx.fillStyle = item.color;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2 * z;
      ctx.beginPath();
      ctx.ellipse(base.x, base.y - 4 * z, 32 * z, 22 * TILT_Y * z, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fdf2f8';
      ctx.beginPath();
      ctx.ellipse(base.x, base.y - 4 * z, 22 * z, 14 * TILT_Y * z, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ha pihen benne egy kisállat, összegömbölyödve alszik!
      if (restingPet) {
        ctx.fillStyle = restingPet.color;
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.8 * z;
        ctx.beginPath();
        ctx.ellipse(base.x - 2 * z, base.y - 7 * z, 12 * z, 8 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(base.x + 8 * z, base.y - 10 * z, 6.5 * z, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Alvó Zzz jel
        ctx.fillStyle = '#64748b';
        ctx.font = `bold ${Math.round(10 * z)}px system-ui, sans-serif`;
        ctx.fillText('Zzz', base.x + 12 * z, base.y - 22 * z);
      }
      break;
    }
  }
}

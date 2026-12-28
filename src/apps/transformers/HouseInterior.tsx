import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { TransformerHouse } from './types';

export type FurnitureKind =
  | 'sofa'
  | 'bed'
  | 'table'
  | 'tv'
  | 'plant'
  | 'pc'
  | 'fridge'
  | 'rug'
  | 'lamp';

export interface PlacedFurniture {
  uid: string;
  kind: FurnitureKind;
  x: number;
  y: number;
  rotation: number; // 0, 90, 180, 270
}

interface FurnitureCatalogItem {
  kind: FurnitureKind;
  label: string;
  icon: string;
  w: number;
  h: number;
  color: string;
}

export const FURNITURE_CATALOG: FurnitureCatalogItem[] = [
  { kind: 'rug', label: 'Szőnyeg', icon: '🟥', w: 120, h: 80, color: '#dc2626' },
  { kind: 'sofa', label: 'Kanapé', icon: '🛋️', w: 96, h: 44, color: '#2563eb' },
  { kind: 'bed', label: 'Ágy', icon: '🛏️', w: 74, h: 104, color: '#0ea5e9' },
  { kind: 'table', label: 'Asztal', icon: '🪑', w: 76, h: 56, color: '#b45309' },
  { kind: 'tv', label: 'TV', icon: '📺', w: 68, h: 20, color: '#0f172a' },
  { kind: 'pc', label: 'Számítógép', icon: '🖥️', w: 72, h: 38, color: '#475569' },
  { kind: 'fridge', label: 'Hűtő', icon: '🧊', w: 42, h: 42, color: '#e2e8f0' },
  { kind: 'plant', label: 'Növény', icon: '🪴', w: 34, h: 34, color: '#16a34a' },
  { kind: 'lamp', label: 'Lámpa', icon: '💡', w: 30, h: 30, color: '#facc15' },
];

const STORAGE_KEY = 'soma_papa_tf_house_furniture_v1';

function loadAllHousesFurniture(): Record<string, PlacedFurniture[]> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveHouseFurniture(ownerId: string, items: PlacedFurniture[]) {
  try {
    const all = loadAllHousesFurniture();
    all[ownerId] = items;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }
}

function drawFurnitureItem(
  ctx: CanvasRenderingContext2D,
  item: PlacedFurniture,
  isSelected: boolean,
) {
  const meta = FURNITURE_CATALOG.find((c) => c.kind === item.kind);
  if (!meta) return;

  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate((item.rotation * Math.PI) / 180);

  const hw = meta.w / 2;
  const hh = meta.h / 2;

  if (item.kind === 'rug') {
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, meta.w, meta.h, 8);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.strokeRect(-hw + 8, -hh + 8, meta.w - 16, meta.h - 16);
  } else if (item.kind === 'sofa') {
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, meta.w, meta.h, 8);
    ctx.fill();
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(-hw + 6, -hh + 6, meta.w - 12, meta.h - 18);
    ctx.fillStyle = '#1e40af';
    ctx.fillRect(-hw, hh - 12, meta.w, 12);
  } else if (item.kind === 'bed') {
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, meta.w, meta.h, 6);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-hw + 6, -hh + 8, meta.w - 12, 26);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-hw + 6, -hh + 36, meta.w - 12, meta.h - 44);
  } else if (item.kind === 'table') {
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, meta.w, meta.h, 6);
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.strokeRect(-hw + 4, -hh + 4, meta.w - 8, meta.h - 8);
  } else if (item.kind === 'tv') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-hw, -hh, meta.w, meta.h);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-hw + 6, -hh + 3, meta.w - 12, 5);
  } else if (item.kind === 'pc') {
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, meta.w, meta.h, 4);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-18, -hh + 4, 36, 10);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(-15, -hh + 6, 30, 5);
  } else if (item.kind === 'fridge') {
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, meta.w, meta.h, 5);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(-hw, -hh, meta.w, meta.h);
  } else if (item.kind === 'plant') {
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(-5, -4, 9, 0, Math.PI * 2);
    ctx.arc(6, -3, 8, 0, Math.PI * 2);
    ctx.arc(0, 6, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'lamp') {
    ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isSelected) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(-hw - 5, -hh - 5, meta.w + 10, meta.h + 10);
    ctx.setLineDash([]);
  }

  ctx.restore();
}

interface HouseInteriorProps {
  house: TransformerHouse;
  onExit: () => void;
}

const ROOM_W = 680;
const ROOM_H = 440;

export function HouseInterior({ house, onExit }: HouseInteriorProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [items, setItems] = useState<PlacedFurniture[]>(() => {
    const all = loadAllHousesFurniture();
    return all[house.ownerId] || [];
  });
  const [activeCatalogKind, setActiveCatalogKind] = useState<FurnitureKind | null>('sofa');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const draggingUidRef = useRef<string | null>(null);

  useEffect(() => {
    saveHouseFurniture(house.ownerId, items);
  }, [house.ownerId, items]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = ROOM_W * dpr;
    canvas.height = ROOM_H * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Warm wooden floor
    ctx.fillStyle = '#7c4d2b';
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.lineWidth = 1;
    for (let y = 32; y < ROOM_H; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(ROOM_W, y);
      ctx.stroke();
    }

    // Room perimeter walls
    ctx.strokeStyle = house.color;
    ctx.lineWidth = 16;
    ctx.strokeRect(8, 8, ROOM_W - 16, ROOM_H - 16);

    // Windows on north wall
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(140, 2, 110, 12);
    ctx.fillRect(430, 2, 110, 12);

    // Exit door on south wall
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ROOM_W / 2 - 44, ROOM_H - 18, 88, 18);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'center';
    ctx.fillText('🚪 Kijárat', ROOM_W / 2, ROOM_H - 22);

    // Draw rugs first, then other furniture
    for (const item of items) {
      if (item.kind === 'rug') drawFurnitureItem(ctx, item, item.uid === selectedUid);
    }
    for (const item of items) {
      if (item.kind !== 'rug') drawFurnitureItem(ctx, item, item.uid === selectedUid);
    }

    ctx.restore();
  }, [items, selectedUid, house.color]);

  const getRoomCoords = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * ROOM_W;
    const y = ((e.clientY - rect.top) / rect.height) * ROOM_H;
    return {
      x: Math.max(36, Math.min(ROOM_W - 36, x)),
      y: Math.max(36, Math.min(ROOM_H - 36, y)),
    };
  };

  const handleCanvasDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getRoomCoords(e);

    // Check if clicking an existing furniture piece (top-most first)
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      const meta = FURNITURE_CATALOG.find((c) => c.kind === it.kind);
      if (!meta) continue;
      const rad = Math.max(meta.w, meta.h) * 0.52;
      if (Math.hypot(x - it.x, y - it.y) <= rad) {
        setSelectedUid(it.uid);
        draggingUidRef.current = it.uid;
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }

    // Otherwise, place the selected catalog item directly where clicked!
    if (activeCatalogKind) {
      const newItem: PlacedFurniture = {
        uid: `furn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: activeCatalogKind,
        x,
        y,
        rotation: 0,
      };
      setItems((prev) => [...prev, newItem]);
      setSelectedUid(newItem.uid);
    } else {
      setSelectedUid(null);
    }
  };

  const handleCanvasMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!draggingUidRef.current) return;
    const { x, y } = getRoomCoords(e);
    const uid = draggingUidRef.current;
    setItems((prev) => prev.map((it) => (it.uid === uid ? { ...it, x, y } : it)));
  };

  const handleCanvasUp = () => {
    draggingUidRef.current = null;
  };

  const rotateSelected = () => {
    if (!selectedUid) return;
    setItems((prev) =>
      prev.map((it) =>
        it.uid === selectedUid ? { ...it, rotation: (it.rotation + 90) % 360 } : it,
      ),
    );
  };

  const deleteSelected = () => {
    if (!selectedUid) return;
    setItems((prev) => prev.filter((it) => it.uid !== selectedUid));
    setSelectedUid(null);
  };

  return (
    <div className="tf-modal-backdrop" onClick={onExit}>
      <div
        className="tf-modal"
        style={{ maxWidth: 760 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tf-modal-header">
          <h2>🏠 {house.ownerName} háza — Berendezés</h2>
          <button type="button" className="tf-btn tf-btn-primary" onClick={onExit}>
            🚪 Kilépés a városba
          </button>
        </div>

        <div className="tf-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: '0.84rem', color: '#cbd5e1', textAlign: 'center' }}>
            Válassz egy bútort lent, és <b>kattints a padlóra</b> a lerakáshoz! A lerakott bútorokat <b>húzással</b> bármikor áthelyezheted.
          </div>

          <canvas
            ref={canvasRef}
            className="tf-house-canvas"
            onPointerDown={handleCanvasDown}
            onPointerMove={handleCanvasMove}
            onPointerUp={handleCanvasUp}
            onPointerCancel={handleCanvasUp}
          />

          <div className="tf-house-toolbar">
            {FURNITURE_CATALOG.map((cat) => (
              <button
                key={cat.kind}
                type="button"
                className={`tf-tab ${activeCatalogKind === cat.kind ? 'active' : ''}`}
                onClick={() => setActiveCatalogKind(cat.kind)}
              >
                {cat.icon} {cat.label}
              </button>
            ))}
          </div>

          {selectedUid && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
              <button type="button" className="tf-btn" onClick={rotateSelected}>
                🔄 Kijelölt forgatása
              </button>
              <button type="button" className="tf-btn" onClick={deleteSelected}>
                🗑️ Kijelölt törlése
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

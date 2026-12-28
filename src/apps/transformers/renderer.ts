import type {
  AltModeKind,
  TransformerSpec,
  TransformersWorld,
  WorldAnimal,
  WorldBuilding,
  WorldTree,
} from './types';
import { getRiverCenterX, getRiverHalfWidth } from './worldGen';

export interface Camera {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function getNightFactor(timeOfDay: number): number {
  // 0.25 = noon (0), 0.75 = midnight (1)
  const raw = Math.sin((timeOfDay - 0.5) * Math.PI * 2);
  return Math.max(0, Math.min(1, (raw + 0.15) * 0.75));
}

function drawTree(ctx: CanvasRenderingContext2D, t: WorldTree, elapsed: number) {
  const sway = Math.sin(elapsed * 1.4 + t.swayOffset) * 2.2;

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.ellipse(t.x + 7, t.y + 8, t.radius * 0.95, t.radius * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();

  if (t.kind === 'bush') {
    ctx.fillStyle = t.tint;
    ctx.beginPath();
    ctx.arc(t.x + sway * 0.3, t.y, t.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(t.x - t.radius * 0.25 + sway * 0.3, t.y - t.radius * 0.25, t.radius * 0.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Trunk
  ctx.fillStyle = t.kind === 'birch' ? '#e2e8f0' : '#5c3a21';
  ctx.beginPath();
  ctx.arc(t.x, t.y + 2, t.radius * 0.24, 0, Math.PI * 2);
  ctx.fill();

  if (t.kind === 'pine') {
    // Layered pine canopy
    const layers = [1, 0.74, 0.48];
    layers.forEach((mul, idx) => {
      ctx.fillStyle = idx === 0 ? t.tint : idx === 1 ? '#15803d' : '#22c55e';
      ctx.beginPath();
      ctx.arc(
        t.x + sway * (idx * 0.35),
        t.y - idx * 5,
        t.radius * mul,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    });
  } else {
    // Oak or Birch leafy canopy
    ctx.fillStyle = t.tint;
    ctx.beginPath();
    ctx.arc(t.x + sway * 0.5, t.y - 3, t.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.arc(
      t.x - t.radius * 0.28 + sway * 0.6,
      t.y - 3 - t.radius * 0.28,
      t.radius * 0.55,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
}

function drawBuilding(ctx: CanvasRenderingContext2D, b: WorldBuilding, night: number) {
  const h = b.height3d;

  // Drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(b.x + 12, b.y + 14, b.w, b.h);

  // Front 2.5D wall
  ctx.fillStyle = b.wallColor;
  ctx.fillRect(b.x, b.y - h + b.h, b.w, h);

  // Roof
  ctx.fillStyle = b.roofColor;
  ctx.fillRect(b.x, b.y - h, b.w, b.h);

  // Roof rim
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(b.x + 1, b.y - h + 1, b.w - 2, b.h - 2);

  // Roof details (AC units / helipad on skyscrapers)
  if (b.kind === 'skyscraper' || b.kind === 'tower') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.fillRect(b.x + 14, b.y - h + 14, b.w - 28, b.h - 28);
    if (b.kind === 'tower') {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x + b.w / 2, b.y - h + b.h / 2, Math.min(b.w, b.h) * 0.24, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Lit windows on the front wall
  const cols = Math.max(2, Math.floor((b.w - 16) / 22));
  const rows = Math.max(1, Math.floor((h - 8) / 14));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = ((b.windowSeed + r * 7 + c * 13) % 5) !== 0;
      if (night > 0.25 && lit) {
        ctx.fillStyle = `rgba(253, 224, 71, ${0.45 + night * 0.5})`;
      } else {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      }
      const wx = b.x + 10 + c * ((b.w - 20) / cols);
      const wy = b.y + b.h - h + 6 + r * 12;
      ctx.fillRect(wx, wy, 10, 7);
    }
  }
}

function drawAnimal(ctx: CanvasRenderingContext2D, a: WorldAnimal, elapsed: number) {
  ctx.save();
  ctx.translate(a.x, a.y);

  const s = a.scale;
  const walkBob = a.state === 'idle' ? 0 : Math.sin(a.animPhase * 8) * 2;

  if (a.kind === 'bird') {
    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 26, 8 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(a.angle);
    const flap = Math.sin(elapsed * 14 + a.animPhase) * 8 * s;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8 * s, -flap);
    ctx.quadraticCurveTo(0, 2 * s, 8 * s, -flap);
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.ellipse(0, 0, 6 * s, 3 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (a.kind === 'fish') {
    ctx.rotate(a.angle);
    const wiggle = Math.sin(elapsed * 8 + a.animPhase) * 2.5;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-8 * s, 0);
    ctx.lineTo(-14 * s, -4 * s + wiggle);
    ctx.lineTo(-14 * s, 4 * s + wiggle);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  // Ground shadow for land animals
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 11 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(a.angle);
  ctx.translate(0, walkBob * 0.4);

  if (a.kind === 'deer') {
    // Body
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.ellipse(0, 0, 13 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // White tail
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(-13 * s, 0, 3 * s, 0, Math.PI * 2);
    ctx.fill();
    // Head
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.arc(12 * s, 0, 5.5 * s, 0, Math.PI * 2);
    ctx.fill();
    // Antlers
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(12 * s, -4 * s);
    ctx.lineTo(10 * s, -11 * s);
    ctx.moveTo(12 * s, 4 * s);
    ctx.lineTo(10 * s, 11 * s);
    ctx.stroke();
  } else if (a.kind === 'fox') {
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.ellipse(0, 0, 11 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Bushy tail with white tip
    ctx.beginPath();
    ctx.ellipse(-12 * s, 0, 7 * s, 3.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(-17 * s, 0, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
    // Head
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(10 * s, 0, 5 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (a.kind === 'rabbit') {
    const hop = Math.abs(Math.sin(a.animPhase * 10)) * 3 * s;
    ctx.translate(0, -hop);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.ellipse(0, 0, 8 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Ears
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(5 * s, -4 * s, 5 * s, 2 * s, -0.3, 0, Math.PI * 2);
    ctx.ellipse(5 * s, 4 * s, 5 * s, 2 * s, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (a.kind === 'wolf') {
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.ellipse(0, 0, 13 * s, 6.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(12 * s, 0, 5.5 * s, 0, Math.PI * 2);
    ctx.fill();
    // Tail
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.ellipse(-14 * s, 0, 6 * s, 2.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (a.kind === 'bear') {
    ctx.fillStyle = '#5c3a21';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(14 * s, 0, 7 * s, 0, Math.PI * 2);
    ctx.fill();
    // Ears
    ctx.beginPath();
    ctx.arc(11 * s, -6 * s, 2.8 * s, 0, Math.PI * 2);
    ctx.arc(11 * s, 6 * s, 2.8 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (a.kind === 'dog') {
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10 * s, 5.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath();
    ctx.arc(9 * s, 0, 4.8 * s, 0, Math.PI * 2);
    ctx.fill();
    // Wagging tail
    const wag = Math.sin(elapsed * 12 + a.id) * 4;
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.moveTo(-9 * s, 0);
    ctx.lineTo(-15 * s, wag);
    ctx.stroke();
  }

  ctx.restore();
}

function drawAltMode(
  ctx: CanvasRenderingContext2D,
  spec: TransformerSpec,
  alt: AltModeKind,
  elapsed: number,
  isMoving: boolean,
  night: number,
) {
  const p = spec.primaryColor;
  const s = spec.secondaryColor;
  const a = spec.accentColor;

  if (alt === 'truck' || alt === 'ambulance' || alt === 'bulldozer') {
    // Heavy vehicle body
    ctx.fillStyle = p;
    ctx.fillRect(-24, -14, 48, 28);
    // Cab / windshield
    ctx.fillStyle = s;
    ctx.fillRect(6, -12, 16, 24);
    ctx.fillStyle = a;
    ctx.fillRect(14, -10, 6, 20);

    if (alt === 'ambulance') {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-14, -3, 12, 6);
      ctx.fillRect(-11, -6, 6, 12);
      // Flashing siren
      const flash = Math.floor(elapsed * 8) % 2 === 0;
      ctx.fillStyle = flash ? '#ef4444' : '#3b82f6';
      ctx.beginPath();
      ctx.arc(10, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (alt === 'bulldozer') {
      // Front dozer blade
      ctx.fillStyle = '#facc15';
      ctx.fillRect(24, -18, 7, 36);
    } else {
      // Exhaust pipes
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(2, -16, 4, 4);
      ctx.fillRect(2, 12, 4, 4);
    }
  } else if (alt === 'sportscar' || alt === 'police') {
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.roundRect(-22, -12, 44, 24, 6);
    ctx.fill();
    // Racing stripe / secondary
    ctx.fillStyle = s;
    ctx.fillRect(-18, -4, 36, 8);
    // Windshield
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.roundRect(-4, -9, 14, 18, 3);
    ctx.fill();

    if (alt === 'police') {
      const flash = Math.floor(elapsed * 10) % 2 === 0;
      ctx.fillStyle = flash ? '#ef4444' : '#3b82f6';
      ctx.fillRect(-4, -9, 5, 8);
      ctx.fillStyle = flash ? '#3b82f6' : '#ef4444';
      ctx.fillRect(-4, 1, 5, 8);
    }
  } else if (alt === 'motorcycle') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-18, -4, 10, 8);
    ctx.fillRect(10, -4, 10, 8);
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.roundRect(-14, -6, 28, 12, 5);
    ctx.fill();
    ctx.fillStyle = a;
    ctx.fillRect(4, -5, 7, 10);
  } else if (alt === 'tank') {
    // Treads
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-24, -17, 48, 7);
    ctx.fillRect(-24, 10, 48, 7);
    // Hull
    ctx.fillStyle = p;
    ctx.fillRect(-20, -12, 40, 24);
    // Turret + Barrel
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.arc(-2, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p;
    ctx.fillRect(6, -3, 24, 6);
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.arc(-2, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (alt === 'jet' || alt === 'spaceship') {
    // Wings
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-16, -26);
    ctx.lineTo(-20, -20);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-20, 20);
    ctx.lineTo(-16, 26);
    ctx.closePath();
    ctx.fill();
    // Fuselage
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.lineTo(-18, -9);
    ctx.lineTo(-22, 0);
    ctx.lineTo(-18, 9);
    ctx.closePath();
    ctx.fill();
    // Cockpit
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.ellipse(8, 0, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (alt === 'helicopter') {
    // Tail boom
    ctx.fillStyle = s;
    ctx.fillRect(-28, -3, 20, 6);
    // Body
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.ellipse(4, 0, 16, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.arc(12, 0, 6, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
    // Spinning Rotor
    ctx.save();
    ctx.rotate(elapsed * 22);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.lineTo(26, 0);
    ctx.moveTo(0, -26);
    ctx.lineTo(0, 26);
    ctx.stroke();
    ctx.restore();
  } else if (alt === 'trex') {
    const chomp = isMoving ? Math.sin(elapsed * 10) * 2 : 0;
    // Tail
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.moveTo(-8, -6);
    ctx.lineTo(-30, 0);
    ctx.lineTo(-8, 6);
    ctx.closePath();
    ctx.fill();
    // Body
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.roundRect(12, -8, 16 + chomp, 16, 4);
    ctx.fill();
    // Glowing eyes
    ctx.fillStyle = a;
    ctx.fillRect(19, -6, 4, 3);
    ctx.fillRect(19, 3, 4, 3);
  } else if (alt === 'wolf') {
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.ellipse(-18, 0, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.arc(16, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = a;
    ctx.fillRect(18, -4, 3, 2.5);
    ctx.fillRect(18, 1.5, 3, 2.5);
  } else if (alt === 'falcon') {
    const flap = Math.sin(elapsed * 12) * 5;
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-10, -28 + flap);
    ctx.lineTo(-16, -10);
    ctx.lineTo(-16, 10);
    ctx.lineTo(-10, 28 - flap);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.ellipse(2, 0, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(15, -3);
    ctx.lineTo(22, 0);
    ctx.lineTo(15, 3);
    ctx.closePath();
    ctx.fill();
  }

  // Headlights at night for ground vehicles
  if (night > 0.2 && !spec.canFly && alt !== 'trex' && alt !== 'wolf') {
    ctx.fillStyle = `rgba(254, 249, 195, ${0.18 + night * 0.22})`;
    ctx.beginPath();
    ctx.moveTo(20, -8);
    ctx.lineTo(130, -38);
    ctx.lineTo(130, 38);
    ctx.lineTo(20, 8);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRobotMode(
  ctx: CanvasRenderingContext2D,
  spec: TransformerSpec,
  walkPhase: number,
  isMoving: boolean,
) {
  const stride = isMoving ? Math.sin(walkPhase * 10) * 6 : 0;

  // Legs
  ctx.fillStyle = spec.secondaryColor;
  ctx.fillRect(-10 + stride, -15, 10, 8);
  ctx.fillRect(-10 - stride, 7, 10, 8);

  // Arms
  ctx.fillStyle = spec.primaryColor;
  ctx.fillRect(-4 - stride * 0.7, -21, 16, 7);
  ctx.fillRect(-4 + stride * 0.7, 14, 16, 7);

  // Shoulder armor
  ctx.fillStyle = spec.secondaryColor;
  ctx.fillRect(-8, -19, 12, 9);
  ctx.fillRect(-8, 10, 12, 9);

  // Torso
  ctx.fillStyle = spec.primaryColor;
  ctx.beginPath();
  ctx.roundRect(-10, -13, 20, 26, 4);
  ctx.fill();

  // Chest windshield / core
  ctx.fillStyle = spec.accentColor;
  ctx.fillRect(3, -8, 6, 16);

  // Head / Helmet
  ctx.fillStyle = spec.secondaryColor;
  ctx.beginPath();
  ctx.roundRect(-4, -7, 12, 14, 3);
  ctx.fill();

  // Glowing Visor
  ctx.fillStyle = spec.accentColor;
  ctx.fillRect(5, -4, 4, 8);
}

function drawHumanMode(
  ctx: CanvasRenderingContext2D,
  spec: TransformerSpec,
  walkPhase: number,
  isMoving: boolean,
) {
  const stride = isMoving ? Math.sin(walkPhase * 12) * 5 : 0;

  // Legs / shoes
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-5 + stride, -8, 7, 5);
  ctx.fillRect(-5 - stride, 3, 7, 5);

  // Arms in dark suit sleeves
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-2 - stride * 0.7, -12, 9, 4);
  ctx.fillRect(-2 + stride * 0.7, 8, 9, 4);

  // Secret Agent black suit jacket
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(-6, -9, 12, 18, 4);
  ctx.fill();

  // Colored agent tie / Transformer emblem
  ctx.fillStyle = spec.primaryColor;
  ctx.fillRect(1, -2, 5, 4);

  // Head
  ctx.fillStyle = '#fed7aa';
  ctx.beginPath();
  ctx.arc(2, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, Math.PI * 0.55, Math.PI * 1.45);
  ctx.fill();

  // Secret Agent Sunglasses
  ctx.fillStyle = '#020617';
  ctx.fillRect(5, -5, 3, 4.2);
  ctx.fillRect(5, 0.8, 3, 4.2);
}

export function renderTransformersWorld(
  ctx: CanvasRenderingContext2D,
  world: TransformersWorld,
  spec: TransformerSpec,
  cam: Camera,
) {
  if (world.currentPlanet !== 'earth') {
    renderSpacePlanet(ctx, world, spec, cam);
    return;
  }

  const night = getNightFactor(world.timeOfDay);
  const { width: vw, height: vh } = cam;

  // 1. Base ground (City concrete on west, Lush forest grass on east)
  ctx.fillStyle = '#3f5a36'; // forest grass base
  ctx.fillRect(0, 0, vw, vh);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // City ground slab
  const cityVisLeft = Math.max(0, cam.x);
  const cityVisRight = Math.min(world.cityEndX + 220, cam.x + vw);
  if (cityVisRight > cityVisLeft) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(cityVisLeft, cam.y, cityVisRight - cityVisLeft, vh);
  }

  // City Park
  const pk = world.parkRect;
  ctx.fillStyle = '#2d6a3e';
  ctx.fillRect(pk.x, pk.y, pk.w, pk.h);
  // Park paths
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(pk.x + pk.w / 2 - 14, pk.y + 20, 28, pk.h - 40);
  ctx.fillRect(pk.x + 20, pk.y + pk.h / 2 - 14, pk.w - 40, 28);
  // Park Fountain
  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.arc(pk.x + pk.w / 2, pk.y + pk.h / 2, 42, 0, Math.PI * 2);
  ctx.fill();

  // Earth Rocket Launchpad (to fly to the Moon!)
  const rx = world.earthRocket.x;
  const ry = world.earthRocket.y;
  ctx.save();
  ctx.translate(rx, ry);
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Rocket exhaust glow
  const glowR = 24 + Math.sin(world.elapsed * 6) * 4;
  ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
  ctx.beginPath();
  ctx.arc(0, 12, glowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🚀', 0, -4 + Math.sin(world.elapsed * 3) * 3);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('🚀 Űrrakéta → Hold', 0, 44);
  ctx.restore();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Great Meadow in the Forest
  const eb = world.evilBase;
  if (
    eb.meadowX + eb.meadowW > cam.x &&
    eb.meadowX < cam.x + vw &&
    eb.meadowY + eb.meadowH > cam.y &&
    eb.meadowY < cam.y + vh
  ) {
    ctx.fillStyle = '#557c3e';
    ctx.beginPath();
    ctx.roundRect(eb.meadowX, eb.meadowY, eb.meadowW, eb.meadowH, 90);
    ctx.fill();
    ctx.strokeStyle = 'rgba(163, 230, 53, 0.25)';
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  // 2. Roads
  for (const r of world.roads) {
    if (
      r.x + r.w < cam.x ||
      r.x > cam.x + vw ||
      r.y + r.h < cam.y ||
      r.y > cam.y + vh
    ) {
      continue;
    }
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(r.x, r.y, r.w, r.h);

    // Road center dashed line
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.setLineDash([22, 18]);
    ctx.beginPath();
    if (r.axis === 'h') {
      ctx.moveTo(r.x, r.y + r.h / 2);
      ctx.lineTo(r.x + r.w, r.y + r.h / 2);
    } else {
      ctx.moveTo(r.x + r.w / 2, r.y);
      ctx.lineTo(r.x + r.w / 2, r.y + r.h);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 3. Winding River
  const startY = Math.max(-100, Math.floor((cam.y - 100) / 60) * 60);
  const endY = Math.min(world.height + 100, cam.y + vh + 120);
  if (cam.x + vw > 2500 && cam.x < 3200) {
    ctx.fillStyle = '#0369a1';
    ctx.beginPath();
    for (let y = startY; y <= endY; y += 60) {
      const cx = getRiverCenterX(y);
      const hw = getRiverHalfWidth(y);
      if (y === startY) ctx.moveTo(cx - hw, y);
      else ctx.lineTo(cx - hw, y);
    }
    for (let y = endY; y >= startY; y -= 60) {
      const cx = getRiverCenterX(y);
      const hw = getRiverHalfWidth(y);
      ctx.lineTo(cx + hw, y);
    }
    ctx.closePath();
    ctx.fill();

    // Water shimmer
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
    ctx.lineWidth = 2;
    for (let y = startY; y <= endY; y += 90) {
      const cx = getRiverCenterX(y) + Math.sin(world.elapsed * 2 + y * 0.02) * 18;
      ctx.beginPath();
      ctx.moveTo(cx - 20, y);
      ctx.lineTo(cx + 20, y + 18);
      ctx.stroke();
    }
  }

  // 4. Bridges
  for (const b of world.bridges) {
    if (b.x + b.w < cam.x || b.x > cam.x + vw || b.y + b.h < cam.y || b.y > cam.y + vh) continue;
    ctx.fillStyle = '#475569';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(b.x, b.y + 14, b.w, b.h - 28);
    // Bridge railings
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(b.x, b.y, b.w, 8);
    ctx.fillRect(b.x, b.y + b.h - 8, b.w, 8);
  }

  // 5. Energon Crystals
  for (const e of world.energon) {
    if (e.collected) continue;
    if (e.x < cam.x - 40 || e.x > cam.x + vw + 40 || e.y < cam.y - 40 || e.y > cam.y + vh + 40) continue;

    const pulse = 1 + Math.sin(world.elapsed * 4 + e.pulseOffset) * 0.16;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(pulse, pulse);

    ctx.fillStyle = 'rgba(34, 211, 238, 0.25)';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(10, 0);
    ctx.lineTo(0, 13);
    ctx.lineTo(-10, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#cffafe';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 0);
    ctx.lineTo(0, 7);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 6. Traffic Cars
  for (const c of world.traffic) {
    if (c.x < cam.x - 50 || c.x > cam.x + vw + 50 || c.y < cam.y - 50 || c.y > cam.y + vh + 50) continue;
    const isSpinning = (c.spinTimer ?? 0) > 0;
    const hop = isSpinning ? Math.abs(Math.sin((c.spinTimer ?? 0) * 12)) * 18 : 0;
    ctx.save();
    ctx.translate(c.x, c.y - hop);
    const baseAng = c.axis === 'h' ? (c.dir === 1 ? 0 : Math.PI) : c.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    const ang = isSpinning ? baseAng + (c.spinTimer ?? 0) * 18 : baseAng;
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(-15, -8, 32, 18);
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.roundRect(-16, -9, 32, 18, 4);
    ctx.fill();
    ctx.fillStyle = '#93c5fd';
    ctx.fillRect(2, -7, 8, 14);
    ctx.restore();
    if (isSpinning) {
      ctx.font = '14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💫', c.x, c.y - hop - 18);
    }
  }

  // 6b. Bouncing Street Poops
  for (const poop of world.streetPoops) {
    if (poop.hp <= 0) continue;
    if (poop.x < cam.x - 50 || poop.x > cam.x + vw + 50 || poop.y < cam.y - 50 || poop.y > cam.y + vh + 50) continue;
    const hop = Math.abs(Math.sin(poop.hopPhase)) * 18;
    const shadowScale = Math.max(0.45, 1 - hop / 28);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(poop.x, poop.y + 8, 10 * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(poop.x, poop.y - hop);
    ctx.rotate(Math.sin(poop.hopPhase * 0.5) * 0.18);
    ctx.font = '24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('💩', 0, 0);
    ctx.restore();
  }

  // 7. Ground Animals (non-bird)
  for (const a of world.animals) {
    if (a.kind === 'bird') continue;
    if (a.x < cam.x - 50 || a.x > cam.x + vw + 50 || a.y < cam.y - 50 || a.y > cam.y + vh + 50) continue;
    drawAnimal(ctx, a, world.elapsed);
  }

  // 7b. Friendly Secret Agent City Defenders & Civilian People
  for (const ag of world.secretAgents) {
    if (ag.x < cam.x - 60 || ag.x > cam.x + vw + 60 || ag.y < cam.y - 60 || ag.y > cam.y + vh + 60) {
      continue;
    }
    const isFunny = (ag.funnyTimer ?? 0) > 0;
    const hop = isFunny ? Math.abs(Math.sin((ag.funnyTimer ?? 0) * 14)) * 20 : 0;
    const scale = isFunny ? 1 + Math.sin((ag.funnyTimer ?? 0) * 20) * 0.22 : 1;
    ctx.save();
    ctx.translate(ag.x, ag.y - hop);
    ctx.scale(scale, scale);
    ctx.rotate(isFunny ? ag.angle + (ag.funnyTimer ?? 0) * 16 : ag.angle);
    if (ag.isCivilian) {
      // Colorful casual shirt
      ctx.fillStyle = ag.color;
      ctx.beginPath();
      ctx.roundRect(-6, -9, 12, 18, 4);
      ctx.fill();
      // Head + Hair
      ctx.fillStyle = '#fed7aa';
      ctx.beginPath();
      ctx.arc(2, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ag.hairColor ?? '#78350f';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, Math.PI * 0.45, Math.PI * 1.55);
      ctx.fill();
    } else {
      // Dark suit
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-6, -9, 12, 18, 4);
      ctx.fill();
      // Colored badge
      ctx.fillStyle = ag.color;
      ctx.fillRect(1, -2, 5, 4);
      // Head + Sunglasses
      ctx.fillStyle = '#fed7aa';
      ctx.beginPath();
      ctx.arc(2, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#020617';
      ctx.fillRect(5, -4.5, 2.8, 3.8);
      ctx.fillRect(5, 0.7, 2.8, 3.8);
    }
    ctx.restore();

    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = isFunny ? '#fde047' : ag.isCivilian ? '#e2e8f0' : '#93c5fd';
    const labelIcon = isFunny ? '🤪' : ag.isCivilian ? '🙂' : '🕵️';
    ctx.fillText(`${labelIcon} ${ag.name}`, ag.x, ag.y - hop - 16);
  }

  // 8. Trees (ground level)
  for (const t of world.trees) {
    if (
      t.x + t.radius < cam.x - 40 ||
      t.x - t.radius > cam.x + vw + 40 ||
      t.y + t.radius < cam.y - 40 ||
      t.y - t.radius > cam.y + vh + 40
    ) {
      continue;
    }
    drawTree(ctx, t, world.elapsed);
  }

  // 9. Buildings
  for (const b of world.buildings) {
    if (
      b.x + b.w < cam.x - 30 ||
      b.x > cam.x + vw + 30 ||
      b.y + b.h < cam.y - 30 ||
      b.y - b.height3d > cam.y + vh + 30
    ) {
      continue;
    }
    drawBuilding(ctx, b, night);
  }

  // 9a. Transformer House Labels & Front Doors
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const th of world.transformerHouses) {
    if (
      th.x + th.w < cam.x - 40 ||
      th.x > cam.x + vw + 40 ||
      th.y + th.h < cam.y - 40 ||
      th.y > cam.y + vh + 40
    ) {
      continue;
    }
    // Glowing front door on the south wall
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(th.x + th.w / 2 - 12, th.y + th.h - 14, 24, 14);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.strokeRect(th.x + th.w / 2 - 12, th.y + th.h - 14, 24, 14);

    ctx.fillStyle = '#0f172a';
    ctx.fillText(`🏠 ${th.ownerName} háza`, th.x + th.w / 2 + 1, th.y - 24);
    ctx.fillStyle = '#fde047';
    ctx.fillText(`🏠 ${th.ownerName} háza`, th.x + th.w / 2, th.y - 25);
  }

  // 9b. Enclosed Evil Palace Courtyard & Walls
  if (
    eb.x + eb.w > cam.x - 60 &&
    eb.x < cam.x + vw + 60 &&
    eb.y + eb.h > cam.y - 80 &&
    eb.y < cam.y + vh + 60
  ) {
    // Palace Courtyard Floor
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(eb.x, eb.y, eb.w, eb.h);

    // Ornate Courtyard Tiles
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.16)';
    ctx.lineWidth = 2;
    for (let tx = eb.x + 80; tx < eb.x + eb.w; tx += 80) {
      ctx.beginPath();
      ctx.moveTo(tx, eb.y);
      ctx.lineTo(tx, eb.y + eb.h);
      ctx.stroke();
    }
    for (let ty = eb.y + 80; ty < eb.y + eb.h; ty += 80) {
      ctx.beginPath();
      ctx.moveTo(eb.x, ty);
      ctx.lineTo(eb.x + eb.w, ty);
      ctx.stroke();
    }

    // Center Palace Throne / Energy Emblem
    const coreX = eb.x + eb.w / 2;
    const coreY = eb.y + eb.h / 2;
    const pulse = 38 + Math.sin(world.elapsed * 3.5) * 6;
    ctx.fillStyle = 'rgba(168, 85, 247, 0.22)';
    ctx.beginPath();
    ctx.arc(coreX, coreY, pulse + 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(coreX, coreY, 72, 0, Math.PI * 2);
    ctx.stroke();

    // Palace Perimeter Walls (2.5D)
    for (const wall of eb.walls) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(wall.x + 10, wall.y + 12, wall.w, wall.h);
      ctx.fillStyle = '#312e81';
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
      ctx.fillStyle = '#4c1d95';
      ctx.fillRect(wall.x, wall.y - 16, wall.w, wall.h);
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(wall.x + 1, wall.y - 15, wall.w - 2, wall.h - 2);
    }

    // Corner Palace Towers
    const corners = [
      [eb.x - 10, eb.y - 26],
      [eb.x + eb.w - 58, eb.y - 26],
      [eb.x - 10, eb.y + eb.h - 62],
      [eb.x + eb.w - 58, eb.y + eb.h - 62],
    ];
    for (const [cx, cy] of corners) {
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(cx, cy, 68, 68);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.strokeRect(cx, cy, 68, 68);
    }

    // Palace Title
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.fillText('🏰 GONOSZ PALOTA', coreX, eb.y - 30);
  }

  // 9c. Rocks (for cover inside Palace & Meadow!)
  for (const r of world.rocks) {
    if (
      r.x + r.radius < cam.x - 30 ||
      r.x - r.radius > cam.x + vw + 30 ||
      r.y + r.radius < cam.y - 30 ||
      r.y - r.radius > cam.y + vh + 30
    ) {
      continue;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.beginPath();
    ctx.ellipse(r.x + 5, r.y + 6, r.radius * 1.05, r.radius * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = r.variant === 0 ? '#64748b' : r.variant === 1 ? '#57534e' : '#78716c';
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(r.x - r.radius * 0.25, r.y - r.radius * 0.25, r.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // 9d. Evil Transformers & Radar Cones
  for (const bot of world.evilBots) {
    if (bot.hp <= 0) continue;
    if (
      bot.x < cam.x - bot.radarRange - 40 ||
      bot.x > cam.x + vw + bot.radarRange + 40 ||
      bot.y < cam.y - bot.radarRange - 40 ||
      bot.y > cam.y + vh + bot.radarRange + 40
    ) {
      continue;
    }

    // Radar cone
    ctx.save();
    ctx.translate(bot.x, bot.y);
    ctx.fillStyle =
      bot.state === 'alert' ? 'rgba(239, 68, 68, 0.26)' : 'rgba(239, 68, 68, 0.13)';
    ctx.strokeStyle =
      bot.state === 'alert' ? 'rgba(248, 113, 113, 0.7)' : 'rgba(239, 68, 68, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, bot.radarRange, bot.radarAngle - bot.radarFov / 2, bot.radarAngle + bot.radarFov / 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Evil Bot Body
    ctx.rotate(bot.angle);
    ctx.fillStyle = bot.primaryColor;
    ctx.beginPath();
    ctx.roundRect(-12, -16, 24, 32, 5);
    ctx.fill();
    // Shoulders
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-10, -22, 14, 9);
    ctx.fillRect(-10, 13, 14, 9);
    // Glowing red visor
    ctx.fillStyle = bot.accentColor;
    ctx.fillRect(6, -6, 6, 12);
    ctx.restore();

    // Name & 10-Heart HP display
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = bot.state === 'alert' ? '#fca5a5' : '#e2e8f0';
    ctx.fillText(bot.state === 'alert' ? `⚠️ ${bot.name}` : bot.name, bot.x, bot.y - 36);
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText('❤️'.repeat(bot.hp) + '🖤'.repeat(Math.max(0, bot.maxHp - bot.hp)), bot.x, bot.y - 22);
  }

  // 10. Projectiles
  for (const p of world.projectiles) {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // 11. Player Transformer
  const pl = world.player;
  const isMoving = Math.hypot(pl.vx, pl.vy) > 12;
  const jumpNorm = Math.min(1, pl.jumpZ / 55);
  const airFactor = Math.max(pl.altitude, jumpNorm);
  const scale = spec.robotScale * (1 + airFactor * 0.28);

  ctx.save();
  ctx.translate(pl.x, pl.y);

  // Ground shadow offset (when flying or jumping)
  if (pl.isSwimming && airFactor <= 0.03) {
    // Swimming water ripples
    const ripple = 22 + Math.sin(world.elapsed * 6) * 4;
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.7)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, ripple * spec.robotScale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(2, 132, 199, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 18 * spec.robotScale, 0, Math.PI * 2);
    ctx.fill();
  } else if (airFactor > 0.03) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(
      airFactor * 18,
      airFactor * 22,
      20 * spec.robotScale,
      14 * spec.robotScale,
      pl.angle,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.translate(0, -pl.jumpZ * 0.75);
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(3, 5, 20 * spec.robotScale, 15 * spec.robotScale, pl.angle, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(pl.angle);
  ctx.scale(scale, scale);

  // Boost flames
  if (pl.isBoosting && isMoving) {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-20, -6);
    ctx.lineTo(-36 - Math.random() * 12, 0);
    ctx.lineTo(-20, 6);
    ctx.closePath();
    ctx.fill();
  }

  // Jetpack strapped on the back!
  if (pl.hasJetpack) {
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.roundRect(-18, -11, 8, 8, 2);
    ctx.roundRect(-18, 3, 8, 8, 2);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.fillRect(-19, -9, 3, 4);
    ctx.fillRect(-19, 5, 3, 4);
    if (isMoving || world.currentPlanet !== 'earth') {
      const flameLen = 10 + Math.random() * 10;
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(-19, -9);
      ctx.lineTo(-19 - flameLen, -7);
      ctx.lineTo(-19, -5);
      ctx.moveTo(-19, 5);
      ctx.lineTo(-19 - flameLen, 7);
      ctx.lineTo(-19, 9);
      ctx.fill();
    }
  }

  if (pl.mode === 'human') {
    drawHumanMode(ctx, spec, pl.walkPhase, isMoving);
  } else if (pl.transformProgress < 0.5) {
    drawRobotMode(ctx, spec, pl.walkPhase, isMoving);
  } else {
    drawAltMode(ctx, spec, spec.altMode, world.elapsed, isMoving, night);
  }

  // Transformation energy flash
  if (pl.transformDir !== 0) {
    ctx.strokeStyle = spec.accentColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 26 + Math.sin(world.elapsed * 30) * 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Hiding / Stealth cover ring
  if (pl.isHiding) {
    ctx.save();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(pl.x, pl.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#86efac';
    ctx.fillText('🪨 ELREJTVE', pl.x, pl.y - 34);
    ctx.restore();
  }

  // Energy Reflect Shield
  if (pl.shieldTimer > 0) {
    const shieldR = (34 + Math.sin(world.elapsed * 10) * 2.5) * spec.robotScale;
    ctx.save();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pl.x, pl.y, shieldR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 12. Flying Birds (above trees & player)
  for (const a of world.animals) {
    if (a.kind !== 'bird') continue;
    if (a.x < cam.x - 50 || a.x > cam.x + vw + 50 || a.y < cam.y - 50 || a.y > cam.y + vh + 50) continue;
    drawAnimal(ctx, a, world.elapsed);
  }

  // 13. Particles
  for (const pt of world.particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 14. Floating Texts
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const ft of world.floatingTexts) {
    const alpha = Math.max(0, ft.life / ft.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#0f172a';
    ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // 15. Nighttime ambient overlay
  if (night > 0.04) {
    ctx.fillStyle = `rgba(10, 15, 35, ${night * 0.48})`;
    ctx.fillRect(0, 0, vw, vh);
  }
}

export function renderMinimap(
  ctx: CanvasRenderingContext2D,
  world: TransformersWorld,
  spec: TransformerSpec,
  mmSize: number,
) {
  ctx.clearRect(0, 0, mmSize, mmSize);

  const cityRatio = world.cityEndX / world.width;
  const riverRatio = world.riverCenterX / world.width;
  const eb = world.evilBase;
  const pl = world.player;

  // Forest base
  ctx.fillStyle = '#166534';
  ctx.fillRect(0, 0, mmSize, mmSize);

  // City side
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, mmSize * cityRatio, mmSize);

  // River line
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(mmSize * riverRatio - 2, 0, 4, mmSize);

  // Meadow & Evil Palace
  const mRatio = mmSize / world.width;
  ctx.fillStyle = 'rgba(132, 204, 22, 0.38)';
  ctx.fillRect(eb.meadowX * mRatio, eb.meadowY * mRatio, eb.meadowW * mRatio, eb.meadowH * mRatio);
  ctx.fillStyle = '#a855f7';
  ctx.fillRect(eb.x * mRatio, eb.y * mRatio, Math.max(4, eb.w * mRatio), Math.max(4, eb.h * mRatio));

  // Energon dots
  ctx.fillStyle = '#22d3ee';
  for (const e of world.energon) {
    if (e.collected) continue;
    ctx.fillRect(e.x * mRatio - 1, e.y * mRatio - 1, 2.5, 2.5);
  }

  // Player dot
  const px = pl.x * mRatio;
  const py = pl.y * mRatio;
  ctx.fillStyle = spec.primaryColor;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(px, py, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

export function renderFullWorldMap(
  ctx: CanvasRenderingContext2D,
  world: TransformersWorld,
  spec: TransformerSpec,
  size: number,
) {
  const s = size / world.width;

  // Forest grass base
  ctx.fillStyle = '#36582f';
  ctx.fillRect(0, 0, size, size);

  // City concrete base
  ctx.fillStyle = '#3b495e';
  ctx.fillRect(0, 0, (world.cityEndX + 200) * s, size);

  // City Park
  const pk = world.parkRect;
  ctx.fillStyle = '#2d6a3e';
  ctx.fillRect(pk.x * s, pk.y * s, pk.w * s, pk.h * s);
  ctx.strokeStyle = '#86efac';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pk.x * s, pk.y * s, pk.w * s, pk.h * s);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc((pk.x + pk.w / 2) * s, (pk.y + pk.h / 2) * s, Math.max(4, 42 * s + 2), 0, Math.PI * 2);
  ctx.fill();

  // Roads with yellow centerlines
  for (const r of world.roads) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(r.x * s, r.y * s, Math.max(3, r.w * s), Math.max(3, r.h * s));
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (r.axis === 'h') {
      ctx.moveTo(r.x * s, (r.y + r.h / 2) * s);
      ctx.lineTo((r.x + r.w) * s, (r.y + r.h / 2) * s);
    } else {
      ctx.moveTo((r.x + r.w / 2) * s, r.y * s);
      ctx.lineTo((r.x + r.w / 2) * s, (r.y + r.h) * s);
    }
    ctx.stroke();
  }

  // River
  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  for (let y = 0; y <= world.height; y += 80) {
    const cx = getRiverCenterX(y);
    const hw = getRiverHalfWidth(y);
    if (y === 0) ctx.moveTo((cx - hw) * s, y * s);
    else ctx.lineTo((cx - hw) * s, y * s);
  }
  for (let y = world.height; y >= 0; y -= 80) {
    const cx = getRiverCenterX(y);
    const hw = getRiverHalfWidth(y);
    ctx.lineTo((cx + hw) * s, y * s);
  }
  ctx.closePath();
  ctx.fill();

  // Bridges
  ctx.fillStyle = '#cbd5e1';
  for (const b of world.bridges) {
    ctx.fillRect(b.x * s, b.y * s, b.w * s, b.h * s);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(b.x * s, b.y * s, b.w * s, b.h * s);
  }

  // City Buildings (clear roofs & outlines)
  for (const b of world.buildings) {
    ctx.fillStyle = b.roofColor;
    ctx.fillRect(b.x * s, b.y * s, Math.max(4, b.w * s), Math.max(4, b.h * s));
    ctx.strokeStyle = 'rgba(255,255,255,0.38)';
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x * s, b.y * s, Math.max(4, b.w * s), Math.max(4, b.h * s));
  }

  // Transformer Houses highlighted on map!
  for (const th of world.transformerHouses) {
    ctx.fillStyle = th.color;
    ctx.fillRect(th.x * s, th.y * s, Math.max(5, th.w * s), Math.max(5, th.h * s));
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(th.x * s, th.y * s, Math.max(5, th.w * s), Math.max(5, th.h * s));
  }

  // Forest Trees
  ctx.fillStyle = '#15803d';
  for (const t of world.trees) {
    ctx.beginPath();
    ctx.arc(t.x * s, t.y * s, Math.max(2, t.radius * s), 0, Math.PI * 2);
    ctx.fill();
  }

  // Great Meadow & Enclosed Evil Palace on Full Map
  const eb = world.evilBase;
  ctx.fillStyle = 'rgba(132, 204, 22, 0.35)';
  ctx.fillRect(eb.meadowX * s, eb.meadowY * s, eb.meadowW * s, eb.meadowH * s);
  ctx.fillStyle = '#1e1b4b';
  ctx.fillRect(eb.x * s, eb.y * s, eb.w * s, eb.h * s);
  ctx.fillStyle = '#eab308';
  for (const wall of eb.walls) {
    ctx.fillRect(wall.x * s, wall.y * s, Math.max(2, wall.w * s), Math.max(2, wall.h * s));
  }

  // Rocks
  ctx.fillStyle = '#94a3b8';
  for (const r of world.rocks) {
    ctx.beginPath();
    ctx.arc(r.x * s, r.y * s, Math.max(2, r.radius * s), 0, Math.PI * 2);
    ctx.fill();
  }

  // Evil Bots
  ctx.fillStyle = '#ef4444';
  for (const bot of world.evilBots) {
    if (bot.hp <= 0) continue;
    ctx.beginPath();
    ctx.arc(bot.x * s, bot.y * s, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Secret Agents (and tiny dots for civilians)
  for (const ag of world.secretAgents) {
    ctx.fillStyle = ag.isCivilian ? 'rgba(226, 232, 240, 0.55)' : '#60a5fa';
    ctx.beginPath();
    ctx.arc(ag.x * s, ag.y * s, ag.isCivilian ? 1.5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Energon Crystals
  ctx.fillStyle = '#22d3ee';
  for (const e of world.energon) {
    if (e.collected) continue;
    ctx.beginPath();
    ctx.arc(e.x * s, e.y * s, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Zone labels
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.fillText('🏙️ KIBER-VÁROS & HÁZAK', size * 0.22, 26);
  ctx.fillText('🌲 ŐSI NAGY ERDŐ', size * 0.74, 26);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('🏰 GONOSZ PALOTA', (eb.x + eb.w / 2) * s, eb.y * s - 8);
  ctx.fillStyle = '#86efac';
  ctx.fillText('🌳 Park', (pk.x + pk.w / 2) * s, pk.y * s - 6);

  // Earth Rocket marker
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('🚀', world.earthRocket.x * s, world.earthRocket.y * s);

  // Player position & direction arrow
  const pl = world.player;
  const px = pl.x * s;
  const py = pl.y * s;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(pl.angle);

  ctx.fillStyle = 'rgba(56, 189, 248, 0.4)';
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = spec.primaryColor;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-8, -7);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function renderSpacePlanet(
  ctx: CanvasRenderingContext2D,
  world: TransformersWorld,
  spec: TransformerSpec,
  cam: Camera,
) {
  const planet = world.spaceWorlds[world.currentPlanet as Exclude<typeof world.currentPlanet, 'earth'>];
  if (!planet) return;
  const { width: vw, height: vh } = cam;

  // Deep starry space background
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, vw, vh);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // Twinkling stars
  for (const st of planet.stars) {
    if (st.x < cam.x - 10 || st.x > cam.x + vw + 10 || st.y < cam.y - 10 || st.y > cam.y + vh + 10) continue;
    const twinkle = 0.55 + 0.45 * Math.sin(world.elapsed * 2.5 + st.x * 0.02);
    ctx.fillStyle = `rgba(248, 250, 252, ${st.alpha * twinkle})`;
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Planet surface
  ctx.fillStyle = planet.groundColor;
  ctx.strokeStyle = planet.borderColor;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(0, 0, planet.width, planet.height, 48);
  ctx.fill();
  ctx.stroke();

  // Props (craters, flags, rovers, lollipops, snowmen, cyber towers, launchpad)
  for (const prop of planet.props) {
    if (
      prop.x < cam.x - 90 ||
      prop.x > cam.x + vw + 90 ||
      prop.y < cam.y - 90 ||
      prop.y > cam.y + vh + 90
    ) {
      continue;
    }
    ctx.save();
    ctx.translate(prop.x, prop.y);
    if (prop.kind === 'crater') {
      ctx.fillStyle = planet.groundSpotColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, prop.radius, prop.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (prop.kind === 'launchpad') {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, 0, prop.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🚀', 0, -4);
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillStyle = '#fde047';
      ctx.fillText(prop.label ?? '🚀 Leszállóhely', 0, 42);
    } else {
      const emojiMap: Record<string, string> = {
        flag: '🚩',
        rover: '🛰️',
        volcano: '🌋',
        lollipop: '🍭',
        donut: '🍩',
        snowman: '⛄',
        iceberg: '🧊',
        cybertower: '🗼',
      };
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.ellipse(0, 14, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emojiMap[prop.kind] ?? '⭐', 0, 0);
    }
    ctx.restore();
  }

  // Collectible crystals
  for (const cr of planet.crystals) {
    if (cr.collected) continue;
    if (cr.x < cam.x - 40 || cr.x > cam.x + vw + 40 || cr.y < cam.y - 40 || cr.y > cam.y + vh + 40) continue;
    const pulse = 1 + Math.sin(world.elapsed * 4 + cr.pulseOffset) * 0.14;
    ctx.save();
    ctx.translate(cr.x, cr.y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = cr.color;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.font = '22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cr.emoji, 0, 0);
    ctx.restore();
  }

  // Space creatures & astronauts
  for (const cr of planet.creatures) {
    if (cr.x < cam.x - 60 || cr.x > cam.x + vw + 60 || cr.y < cam.y - 60 || cr.y > cam.y + vh + 60) continue;
    const isFunny = (cr.funnyTimer ?? 0) > 0;
    const hop = isFunny ? Math.abs(Math.sin((cr.funnyTimer ?? 0) * 14)) * 22 : 0;
    const wobble = isFunny ? (cr.funnyTimer ?? 0) * 16 : Math.sin(world.elapsed * 3 + cr.id) * 0.12;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(cr.x, cr.y + 12, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(cr.x, cr.y - hop);
    ctx.rotate(wobble);
    ctx.font = '28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cr.emoji, 0, 0);
    ctx.restore();
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = isFunny ? '#fde047' : '#f8fafc';
    ctx.fillText(isFunny ? `🤪 ${cr.name}` : cr.name, cr.x, cr.y - hop - 22);
  }

  // Projectiles
  for (const p of world.projectiles) {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player Transformer (with Jetpack!)
  const pl = world.player;
  const isMoving = Math.hypot(pl.vx, pl.vy) > 12;
  const jumpNorm = Math.min(1, pl.jumpZ / 55);
  const airFactor = Math.max(pl.altitude, jumpNorm);
  const scale = spec.robotScale * (1 + airFactor * 0.28);

  ctx.save();
  ctx.translate(pl.x, pl.y);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(airFactor * 18, airFactor * 22, 20 * spec.robotScale, 14 * spec.robotScale, pl.angle, 0, Math.PI * 2);
  ctx.fill();
  if (airFactor > 0.03) ctx.translate(0, -pl.jumpZ * 0.75);
  ctx.rotate(pl.angle);
  ctx.scale(scale, scale);

  if (pl.hasJetpack) {
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.roundRect(-18, -11, 8, 8, 2);
    ctx.roundRect(-18, 3, 8, 8, 2);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.fillRect(-19, -9, 3, 4);
    ctx.fillRect(-19, 5, 3, 4);
    const flameLen = 10 + Math.random() * 10;
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-19, -9);
    ctx.lineTo(-19 - flameLen, -7);
    ctx.lineTo(-19, -5);
    ctx.moveTo(-19, 5);
    ctx.lineTo(-19 - flameLen, 7);
    ctx.lineTo(-19, 9);
    ctx.fill();
  }

  if (pl.mode === 'human') {
    drawHumanMode(ctx, spec, pl.walkPhase, isMoving);
  } else if (pl.transformProgress < 0.5) {
    drawRobotMode(ctx, spec, pl.walkPhase, isMoving);
  } else {
    drawAltMode(ctx, spec, spec.altMode, world.elapsed, isMoving, 0.2);
  }
  ctx.restore();

  // Particles
  for (const pt of world.particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Floating Texts
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const ft of world.floatingTexts) {
    const alpha = Math.max(0, ft.life / ft.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#0f172a';
    ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();
}

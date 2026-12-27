/**
 * Űrszörnyek, lövedékek és robbanás-részecskék kezelése és kirajzolása.
 */
import { SPACE_WIDTH } from './drawSpace';

export type MonsterVariant = 'green' | 'purple' | 'orange';

export interface Monster {
  id: number;
  x: number;
  y: number;
  baseX: number;
  radius: number;
  speedY: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  variant: MonsterVariant;
  /** Nagyobb, mérges szörny, aki vissza is lő */
  isAngry: boolean;
  /** Gonosz, óriási főnök (100 pontnál jelenik meg) */
  isBoss: boolean;
  hp: number;
  maxHp: number;
  hitFlash: number;
  /** Hátralévő idő a következő lövésig (mp) */
  shootTimer: number;
}

export interface Bullet {
  x: number;
  y: number;
  vx?: number;
  vy: number;
  radius: number;
}

export interface ExplosionParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export type PowerUpType = 'doubleShot' | 'rapidFire' | 'shield' | 'extraLife';

export interface Gift {
  id: number;
  x: number;
  y: number;
  baseX: number;
  radius: number;
  speedY: number;
  phase: number;
  powerUp: PowerUpType;
}

const MONSTER_PALETTES: Record<
  MonsterVariant,
  { body: string; dark: string; eye: string; glow: string }
> = {
  green: {
    body: '#4ade80',
    dark: '#15803d',
    eye: '#fef08a',
    glow: 'rgba(74, 222, 128, 0.35)',
  },
  purple: {
    body: '#c084fc',
    dark: '#7e22ce',
    eye: '#67e8f9',
    glow: 'rgba(192, 132, 252, 0.35)',
  },
  orange: {
    body: '#fb923c',
    dark: '#c2410c',
    eye: '#fef9c3',
    glow: 'rgba(251, 146, 60, 0.35)',
  },
};

const VARIANTS: MonsterVariant[] = ['green', 'purple', 'orange'];

/** Új űrszörny létrehozása a képernyő teteje felett (szinttől függő nehézséggel) */
export function createMonster(
  id: number,
  worldWidth = SPACE_WIDTH,
  level = 1
): Monster {
  const variant = VARIANTS[Math.floor(Math.random() * VARIANTS.length)];
  const angryChance = Math.min(0.65, 0.28 + Math.max(0, level - 1) * 0.06);
  const isAngry = Math.random() < angryChance;
  const radius = isAngry ? 30 + Math.random() * 6 : 20 + Math.random() * 5;
  const margin = radius + 24;
  const span = Math.max(40, worldWidth - margin * 2);
  const baseX = margin + Math.random() * span;
  const speedScale = 1 + Math.min(1.2, Math.max(0, level - 1) * 0.12);

  return {
    id,
    x: baseX,
    y: -radius - 10,
    baseX,
    radius,
    speedY:
      (isAngry ? 60 + Math.random() * 40 : 75 + Math.random() * 60) *
      speedScale,
    swayAmp: 12 + Math.random() * 24,
    swaySpeed: 1.4 + Math.random() * 1.6,
    phase: Math.random() * Math.PI * 2,
    variant,
    isAngry,
    isBoss: false,
    hp: isAngry ? 3 : 1,
    maxHp: isAngry ? 3 : 1,
    hitFlash: 0,
    shootTimer: isAngry ? 0.8 + Math.random() * 0.8 : 999,
  };
}

/** Gonosz, óriási és nagyon mérges főnök létrehozása (lassabban jön, sokkal gyorsabban lő) */
export function createBossMonster(
  id: number,
  worldWidth = SPACE_WIDTH,
  level = 1
): Monster {
  const radius = 58;
  const baseX = worldWidth / 2;
  const swayAmp = Math.max(20, Math.min(140, worldWidth * 0.22));
  const bossHp = 15 + Math.max(0, level - 1) * 3;

  return {
    id,
    x: baseX,
    y: -radius - 20,
    baseX,
    radius,
    speedY: 22,
    swayAmp,
    swaySpeed: 1.1,
    phase: 0,
    variant: 'orange',
    isAngry: true,
    isBoss: true,
    hp: bossHp,
    maxHp: bossHp,
    hitFlash: 0,
    shootTimer: 0.7,
  };
}

const POWER_UPS: PowerUpType[] = ['doubleShot', 'rapidFire', 'shield', 'extraLife'];

/** Égből lehulló ajándék létrehozása szupererővel */
export function createGift(id: number, worldWidth = SPACE_WIDTH): Gift {
  const radius = 18;
  const margin = radius + 30;
  const span = Math.max(40, worldWidth - margin * 2);
  const baseX = margin + Math.random() * span;
  const powerUp = POWER_UPS[Math.floor(Math.random() * POWER_UPS.length)];

  return {
    id,
    x: baseX,
    y: -radius - 12,
    baseX,
    radius,
    speedY: 82,
    phase: Math.random() * Math.PI * 2,
    powerUp,
  };
}

/** Ajándékdobozok kirajzolása az égen */
export function drawGifts(
  ctx: CanvasRenderingContext2D,
  gifts: Gift[],
  time: number
): void {
  for (const g of gifts) {
    const pulse = 0.88 + 0.12 * Math.sin(time * 6 + g.phase);
    const tilt = Math.sin(time * 3.5 + g.phase) * 0.12;

    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(tilt);

    // Arany-kék varázslatos aura
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, g.radius * 1.9);
    aura.addColorStop(0, `rgba(250, 204, 21, ${0.48 * pulse})`);
    aura.addColorStop(0.6, `rgba(56, 189, 248, ${0.22 * pulse})`);
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, g.radius * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Doboz teste
    const s = 14;
    ctx.fillStyle = '#ec4899';
    ctx.strokeStyle = '#fdf2f8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-s, -s + 2, s * 2, s * 2 - 2, 5);
    ctx.fill();
    ctx.stroke();

    // Arany szalag (függőleges és vízszintes)
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-3, -s + 2, 6, s * 2 - 2);
    ctx.fillRect(-s, -2, s * 2, 6);

    // Masni a doboz tetején
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(-6, -s - 1, 5, 3.5, -0.4, 0, Math.PI * 2);
    ctx.ellipse(6, -s - 1, 5, 3.5, 0.4, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }
}

/** Robbanás részecskéinek létrehozása egy szétlőtt szörny helyén */
export function createExplosion(
  x: number,
  y: number,
  variant: MonsterVariant,
  isBoss = false
): ExplosionParticle[] {
  const palette = MONSTER_PALETTES[variant];
  const colors = isBoss
    ? ['#ef4444', '#f97316', '#fde047', '#ffffff', '#dc2626']
    : [palette.body, palette.eye, '#ffffff', '#fde047'];
  const particles: ExplosionParticle[] = [];
  const count = isBoss ? 36 : 16;

  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const speed = (isBoss ? 110 : 70) + Math.random() * (isBoss ? 220 : 160);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: (isBoss ? 3.5 : 2.2) + Math.random() * 3.5,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 0,
      maxLife: (isBoss ? 0.55 : 0.35) + Math.random() * 0.3,
    });
  }
  return particles;
}

/** Találat-szikrák az űrhajón, amikor ellenséges lövedék éri */
export function createShipHitSparks(x: number, y: number): ExplosionParticle[] {
  const colors = ['#ef4444', '#fca5a5', '#fbbf24', '#ffffff'];
  const particles: ExplosionParticle[] = [];
  for (let i = 0; i < 12; i++) {
    const angle = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.3;
    const speed = 60 + Math.random() * 120;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 2 + Math.random() * 2.5,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 0,
      maxLife: 0.3 + Math.random() * 0.2,
    });
  }
  return particles;
}

/** Játékos lövedékeinek kirajzolása */
export function drawBullets(
  ctx: CanvasRenderingContext2D,
  bullets: Bullet[]
): void {
  for (const b of bullets) {
    ctx.save();
    ctx.translate(b.x, b.y);

    // Külső lézerfény
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 11);
    glow.addColorStop(0, 'rgba(125, 211, 252, 0.9)');
    glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.4)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();

    // Lézernyaláb magja
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.roundRect(-2.5, -10, 5, 18, 2.5);
    ctx.fill();

    ctx.restore();
  }
}

/** Mérges szörnyek lövedékeinek kirajzolása (pirosas plazmagömb) */
export function drawEnemyBullets(
  ctx: CanvasRenderingContext2D,
  bullets: Bullet[]
): void {
  for (const b of bullets) {
    ctx.save();
    ctx.translate(b.x, b.y);

    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 13);
    glow.addColorStop(0, 'rgba(254, 202, 202, 0.95)');
    glow.addColorStop(0.45, 'rgba(239, 68, 68, 0.75)');
    glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef2f2';
    ctx.beginPath();
    ctx.arc(0, 0, b.radius * 0.75, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

/** Űrszörnyek kirajzolása */
export function drawMonsters(
  ctx: CanvasRenderingContext2D,
  monsters: Monster[],
  time: number
): void {
  for (const m of monsters) {
    if (m.isBoss) {
      drawBoss(ctx, m, time);
      continue;
    }

    const palette = MONSTER_PALETTES[m.variant];
    const r = m.radius;
    const wiggle = Math.sin(time * 7 + m.phase) * 2.5;

    ctx.save();
    ctx.translate(m.x, m.y);

    // Finom aura a szörny körül (mérges szörnynél vörösesebb)
    const aura = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.5);
    aura.addColorStop(0, m.isAngry ? 'rgba(239, 68, 68, 0.42)' : palette.glow);
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Csápok / lábak alul
    ctx.strokeStyle = palette.dark;
    ctx.lineWidth = m.isAngry ? 5 : 4;
    ctx.lineCap = 'round';
    for (const dir of [-1, 0, 1]) {
      const startX = dir * r * 0.45;
      const tipX = dir * r * 0.72 + (dir === 0 ? wiggle * 0.5 : dir * wiggle);
      ctx.beginPath();
      ctx.moveTo(startX, r * 0.5);
      ctx.quadraticCurveTo(startX, r * 0.95, tipX, r * 1.12);
      ctx.stroke();
    }

    // Szarvacskák / antennák felül
    ctx.strokeStyle = palette.body;
    ctx.lineWidth = m.isAngry ? 3.8 : 3;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * r * 0.4, -r * 0.75);
      ctx.lineTo(dir * r * 0.7, -r * 1.18);
      ctx.stroke();

      ctx.fillStyle = m.isAngry ? '#ef4444' : palette.eye;
      ctx.beginPath();
      ctx.arc(dir * r * 0.7, -r * 1.18, m.isAngry ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Szörny teste (találatkor fehéresen villan)
    const bodyGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.3, 2, 0, 0, r);
    if (m.hitFlash > 0) {
      bodyGrad.addColorStop(0, '#ffffff');
      bodyGrad.addColorStop(1, '#fecaca');
    } else {
      bodyGrad.addColorStop(0, palette.body);
      bodyGrad.addColorStop(1, palette.dark);
    }
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    // Szemek
    for (const dir of [-1, 1]) {
      const ex = dir * r * 0.36;
      const ey = -r * 0.1;

      ctx.fillStyle = m.isAngry ? '#fee2e2' : palette.eye;
      ctx.beginPath();
      ctx.arc(ex, ey, r * 0.22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = m.isAngry ? '#dc2626' : '#0f172a';
      ctx.beginPath();
      ctx.arc(ex, ey + 1, r * 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Mérges szemöldök a nagyobb szörnyeknél
      if (m.isAngry) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - dir * r * 0.24, ey - r * 0.32);
        ctx.lineTo(ex + dir * r * 0.18, ey - r * 0.14);
        ctx.stroke();
      }
    }

    // Száj (mérges szörnynél lefelé görbülő vicsor, normálnál vigyor)
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    if (m.isAngry) {
      ctx.arc(0, r * 0.52, r * 0.34, 1.15 * Math.PI, 1.85 * Math.PI);
    } else {
      ctx.arc(0, r * 0.28, r * 0.36, 0.15 * Math.PI, 0.85 * Math.PI);
    }
    ctx.stroke();

    // 3 élet pont jelzése a nagyobb, mérges szörnyek felett
    if (m.isAngry) {
      const pipSpacing = 10;
      const startX = -((m.maxHp - 1) * pipSpacing) / 2;
      const pipY = -r * 1.38;
      for (let i = 0; i < m.maxHp; i++) {
        ctx.fillStyle = i < m.hp ? '#ef4444' : 'rgba(148, 163, 184, 0.35)';
        ctx.beginPath();
        ctx.arc(startX + i * pipSpacing, pipY, 3.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }
}

/** Gonosz, óriási főnök kirajzolása életerő-csíkkal */
function drawBoss(
  ctx: CanvasRenderingContext2D,
  m: Monster,
  time: number
): void {
  const r = m.radius;
  const wiggle = Math.sin(time * 6 + m.phase) * 4;

  ctx.save();
  ctx.translate(m.x, m.y);

  // Sötétvörös fenyegető aura
  const aura = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r * 1.65);
  aura.addColorStop(0, 'rgba(220, 38, 38, 0.55)');
  aura.addColorStop(0.6, 'rgba(153, 27, 27, 0.25)');
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
  ctx.fill();

  // Vastag, tekergőző csápok alul
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  for (const dir of [-1.2, -0.5, 0.5, 1.2]) {
    const startX = dir * r * 0.42;
    const tipX = dir * r * 0.7 + dir * wiggle;
    ctx.beginPath();
    ctx.moveTo(startX, r * 0.48);
    ctx.quadraticCurveTo(startX, r * 0.96, tipX, r * 1.18);
    ctx.stroke();
  }

  // Nagy gonosz szarvak felül
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2.5;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * r * 0.32, -r * 0.68);
    ctx.lineTo(dir * r * 0.85, -r * 1.22);
    ctx.lineTo(dir * r * 0.62, -r * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Óriási test (találatkor fehéresen villan)
  const bodyGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.3, 4, 0, 0, r);
  if (m.hitFlash > 0) {
    bodyGrad.addColorStop(0, '#ffffff');
    bodyGrad.addColorStop(1, '#fca5a5');
  } else {
    bodyGrad.addColorStop(0, '#ef4444');
    bodyGrad.addColorStop(0.6, '#b91c1c');
    bodyGrad.addColorStop(1, '#450a0a');
  }
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();

  // Három gonosz, izzó szem + nagyon mérges szemöldök
  for (const dir of [-1, 1]) {
    const ex = dir * r * 0.38;
    const ey = -r * 0.1;

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(ex, ey, r * 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(ex, ey + 2, r * 0.09, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - dir * r * 0.28, ey - r * 0.36);
    ctx.lineTo(ex + dir * r * 0.2, ey - r * 0.12);
    ctx.stroke();
  }

  // Vicsorgó száj éles agyarakkal
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, r * 0.42, r * 0.42, 1.1 * Math.PI, 1.9 * Math.PI);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  for (const fx of [-r * 0.22, 0, r * 0.22]) {
    ctx.beginPath();
    ctx.moveTo(fx - 5, r * 0.38);
    ctx.lineTo(fx + 5, r * 0.38);
    ctx.lineTo(fx, r * 0.25);
    ctx.closePath();
    ctx.fill();
  }

  // Életerő-csík a főnök felett
  const barW = r * 1.6;
  const barH = 8;
  const barY = -r * 1.38;
  const hpRatio = Math.max(0, m.hp / m.maxHp);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.roundRect(-barW / 2 - 2, barY - 2, barW + 4, barH + 4, 6);
  ctx.fill();

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.roundRect(-barW / 2, barY, barW * hpRatio, barH, 4);
  ctx.fill();

  ctx.restore();
}

/** Robbanás-részecskék kirajzolása */
export function drawExplosions(
  ctx: CanvasRenderingContext2D,
  particles: ExplosionParticle[]
): void {
  for (const p of particles) {
    const alpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Lebegő pontszám-jelző (pl. "-5") kirajzolása */
export function drawFloatingTexts(
  ctx: CanvasRenderingContext2D,
  texts: FloatingText[]
): void {
  for (const t of texts) {
    const alpha = Math.max(0, 1 - t.life / t.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 20px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = t.color;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = 4;
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillText(t.text, t.x, t.y);
    ctx.restore();
  }
}

/**
 * Csillagászati háttér (csillagos űr, ködök, hullócsillagok) kirajzolása.
 */

export const SPACE_WIDTH = 800;
export const SPACE_HEIGHT = 560;

export interface Star {
  /** Normalizált koordináták (0..1), hogy teljes képernyőn is egyenletesen töltsék ki a teret */
  nx: number;
  ny: number;
  radius: number;
  speed: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  color: string;
}

export interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  life: number;
  maxLife: number;
}

const STAR_COLORS = ['#ffffff', '#e0f2fe', '#fef9c3', '#dbeafe', '#fae8ff'];

/** Háttércsillagok generálása több mélységi rétegben (parallax hatáshoz) */
export function createStars(count = 160): Star[] {
  const stars: Star[] = [];
  for (let i = 0; i < count; i++) {
    const layer = Math.random();
    const radius =
      layer < 0.65
        ? 0.7 + Math.random() * 0.8
        : layer < 0.9
          ? 1.3 + Math.random() * 0.9
          : 2.1 + Math.random() * 1.1;

    stars.push({
      nx: Math.random(),
      ny: Math.random(),
      radius,
      // A közelebbi (nagyobb) csillagok gyorsabban úsznak lefelé (px / mp)
      speed: 10 + radius * 18 + Math.random() * 10,
      baseAlpha: 0.45 + Math.random() * 0.55,
      twinkleSpeed: 1.5 + Math.random() * 3.5,
      twinklePhase: Math.random() * Math.PI * 2,
      color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
    });
  }
  return stars;
}

/** Csillagok és hullócsillagok léptetése */
export function updateSpaceBackground(
  stars: Star[],
  shootingStars: ShootingStar[],
  dt: number,
  width: number,
  height: number
): void {
  const safeHeight = Math.max(1, height);
  for (const star of stars) {
    star.ny += (star.speed * dt) / safeHeight;
    if (star.ny > 1.02) {
      star.ny = -0.02;
      star.nx = Math.random();
    }
  }

  // Ritkán felbukkanó hullócsillag
  if (shootingStars.length < 2 && Math.random() < dt * 0.25) {
    const startX = Math.random() * width * 0.8 + width * 0.1;
    const startY = Math.random() * height * 0.35;
    const angle = Math.PI * (0.2 + Math.random() * 0.18);
    const speed = 420 + Math.random() * 220;
    shootingStars.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      length: 55 + Math.random() * 45,
      life: 0,
      maxLife: 0.55 + Math.random() * 0.35,
    });
  }

  for (let i = shootingStars.length - 1; i >= 0; i--) {
    const s = shootingStars[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life += dt;
    if (s.life >= s.maxLife) {
      shootingStars.splice(i, 1);
    }
  }
}

/** A teljes csillagos űr háttér kirajzolása */
export function drawSpaceBackground(
  ctx: CanvasRenderingContext2D,
  stars: Star[],
  shootingStars: ShootingStar[],
  time: number,
  width: number,
  height: number
): void {
  // 1. Mély űr színátmenet
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#030617');
  bgGrad.addColorStop(0.55, '#09102b');
  bgGrad.addColorStop(1, '#0f173d');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Finom csillagköd (nebula) foltok
  const nebulaRadius = Math.max(width, height) * 0.34;
  const nebula1 = ctx.createRadialGradient(
    width * 0.22,
    height * 0.28,
    10,
    width * 0.22,
    height * 0.28,
    nebulaRadius
  );
  nebula1.addColorStop(0, 'rgba(99, 102, 241, 0.16)');
  nebula1.addColorStop(0.5, 'rgba(56, 189, 248, 0.06)');
  nebula1.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = nebula1;
  ctx.fillRect(0, 0, width, height);

  const nebula2 = ctx.createRadialGradient(
    width * 0.78,
    height * 0.55,
    15,
    width * 0.78,
    height * 0.55,
    nebulaRadius * 1.08
  );
  nebula2.addColorStop(0, 'rgba(192, 38, 211, 0.14)');
  nebula2.addColorStop(0.5, 'rgba(79, 70, 229, 0.05)');
  nebula2.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = nebula2;
  ctx.fillRect(0, 0, width, height);

  // 3. Távoli halvány bolygó a háttérben
  ctx.save();
  const planetX = width * 0.82;
  const planetY = height * 0.18;
  const planetR = 34;
  const planetGrad = ctx.createRadialGradient(
    planetX - 10,
    planetY - 10,
    4,
    planetX,
    planetY,
    planetR
  );
  planetGrad.addColorStop(0, 'rgba(125, 211, 252, 0.35)');
  planetGrad.addColorStop(0.65, 'rgba(59, 130, 246, 0.18)');
  planetGrad.addColorStop(1, 'rgba(15, 23, 42, 0.02)');
  ctx.fillStyle = planetGrad;
  ctx.beginPath();
  ctx.arc(planetX, planetY, planetR, 0, Math.PI * 2);
  ctx.fill();

  // Bolygó gyűrűje
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(planetX, planetY, planetR * 1.65, planetR * 0.35, -0.22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 4. Pislogó és mozgó csillagok
  for (const star of stars) {
    const sx = star.nx * width;
    const sy = star.ny * height;
    const twinkle =
      0.68 + 0.32 * Math.sin(time * star.twinkleSpeed + star.twinklePhase);
    ctx.globalAlpha = star.baseAlpha * twinkle;
    ctx.fillStyle = star.color;
    ctx.beginPath();
    ctx.arc(sx, sy, star.radius, 0, Math.PI * 2);
    ctx.fill();

    // A nagyobb csillagok kapnak egy pici ragyogást
    if (star.radius > 2.0) {
      ctx.globalAlpha = star.baseAlpha * twinkle * 0.25;
      ctx.beginPath();
      ctx.arc(sx, sy, star.radius * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // 5. Hullócsillagok
  for (const s of shootingStars) {
    const progress = s.life / s.maxLife;
    const alpha = Math.sin(progress * Math.PI);
    const speed = Math.hypot(s.vx, s.vy);
    const tailX = s.x - (s.vx / speed) * s.length;
    const tailY = s.y - (s.vy / speed) * s.length;

    const grad = ctx.createLinearGradient(tailX, tailY, s.x, s.y);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(1, `rgba(224, 242, 254, ${alpha * 0.9})`);

    ctx.strokeStyle = grad;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();
  }
}

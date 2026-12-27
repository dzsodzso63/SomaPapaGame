import { GROUND_Y, JACKSON_X, WORLD_WIDTH } from './moonwalkMath';
import type {
  Hitbox,
  JacksonPose,
  LightningPickup,
  SpeakerObstacle,
} from './types';

/**
 * Véletlenszerű távolság (színpad-pixelben) a következő hangfal érkezéséig.
 * Ahogy gyorsul a játék, a minimális biztonságos térköz is finoman nő, hogy mindig
 * igazságosan átugorható maradjon; a felső határ pedig jó nagy a véletlenszerűségért!
 */
export function randomObstacleGap(isFirst = false, speedMultiplier = 1): number {
  if (isFirst) {
    return 280 + Math.random() * 260;
  }
  const minGap = 240 + Math.max(0, speedMultiplier - 1) * 95;
  return minGap + Math.random() * 440;
}

/** Létrehoz egy új színpadi monitor hangfalat a képernyő jobb szélén kívül */
export function createSpeakerObstacle(id: number): SpeakerObstacle {
  const isWide = Math.random() < 0.4;
  const ledColors = ['#22c55e', '#38bdf8', '#facc15'];

  return {
    id,
    kind: 'speaker',
    x: WORLD_WIDTH + 32,
    width: isWide ? 56 : 46,
    height: isWide ? 46 : 41,
    variant: isWide ? 'wide' : 'compact',
    ledColor: ledColors[Math.floor(Math.random() * ledColors.length)],
    hit: false,
    landedOn: false,
    landingFlash: 0,
  };
}

/**
 * Létrehoz egy magas színpadi mikrofonállványt (csak dupla ugrással ugorható át!).
 * Egy sima ugrás ~127 px magas, a mikrofonállvány pedig 146 px.
 */
export function createMicStandObstacle(id: number): SpeakerObstacle {
  return {
    id,
    kind: 'micStand',
    x: WORLD_WIDTH + 32,
    width: 34,
    height: 146,
    variant: 'compact',
    ledColor: '#e2e8f0',
    hit: false,
    landedOn: false,
    landingFlash: 0,
  };
}

/**
 * Létrehoz egy tetőről belógó, csillogó diszkógömböt.
 * Csak a Smooth Criminal előrehajlással (Lefelé nyíl / Xbox X) lehet alatta átbújni!
 */
export function createDiscoBallObstacle(id: number): SpeakerObstacle {
  return {
    id,
    kind: 'discoBall',
    x: WORLD_WIDTH + 32,
    width: 52,
    height: 222,
    variant: 'compact',
    ledColor: '#e2e8f0',
    hit: false,
    landedOn: false,
    landingFlash: 0,
  };
}

/**
 * Megkeresi, áll-e éppen hangfal Michael Jackson lába alatt, amire rá lehet ugrani / amin állni lehet.
 */
export function getSpeakerTopSupport(
  obstacles: SpeakerObstacle[],
): { speaker: SpeakerObstacle; height: number } | null {
  const footLeft = JACKSON_X - 15;
  const footRight = JACKSON_X + 15;

  let best: { speaker: SpeakerObstacle; height: number } | null = null;
  for (const obs of obstacles) {
    if (obs.kind !== 'speaker') continue;
    const topLeft = obs.x + 3;
    const topRight = obs.x + obs.width - 3;
    if (footRight > topLeft && footLeft < topRight) {
      if (!best || obs.height > best.height) {
        best = { speaker: obs, height: obs.height };
      }
    }
  }
  return best;
}

/**
 * Michael Jackson ütközési téglalapja (enyhén megbocsátó, hogy csak
 * valódi találatnál álljon meg a játék).
 */
export function getJacksonHitbox(pose: JacksonPose): Hitbox {
  const lowestFootY = Math.max(pose.frontLeg.toe.y, pose.backLeg.toe.y);
  return {
    left: JACKSON_X - 11,
    right: JACKSON_X + 11,
    top: pose.head.y - 14,
    bottom: lowestFootY - 3,
  };
}

/** Egy akadály ütközési téglalapja (hangfalnál, mikrofonállványnál és diszkógömbnél is enyhén megbocsátó) */
export function getSpeakerHitbox(obstacle: SpeakerObstacle): Hitbox {
  if (obstacle.kind === 'discoBall') {
    return {
      left: obstacle.x + 8,
      right: obstacle.x + obstacle.width - 8,
      top: 0,
      bottom: obstacle.height - 10,
    };
  }
  if (obstacle.kind === 'micStand') {
    return {
      left: obstacle.x + 11,
      right: obstacle.x + obstacle.width - 11,
      top: GROUND_Y - obstacle.height + 6,
      bottom: GROUND_Y,
    };
  }
  return {
    left: obstacle.x + 6,
    right: obstacle.x + obstacle.width - 6,
    top: GROUND_Y - obstacle.height + 5,
    bottom: GROUND_Y,
  };
}

/** Ellenőrzi, hogy két téglalap metszi-e egymást */
export function boxesOverlap(a: Hitbox, b: Hitbox): boolean {
  return (
    a.left < b.right &&
    a.right > b.left &&
    a.top < b.bottom &&
    a.bottom > b.top
  );
}

/** Megrajzol egyetlen lapos színpadi monitor hangfalat */
function drawSpeaker(
  ctx: CanvasRenderingContext2D,
  speaker: SpeakerObstacle,
  time: number,
  isMoving: boolean,
): void {
  const { x, width, height, variant, ledColor, hit } = speaker;
  const bottomY = GROUND_Y;
  const topY = bottomY - height;

  ctx.save();

  // 1. Árnyék a színpad padlóján a hangfal alatt
  ctx.fillStyle = 'rgba(2, 6, 23, 0.58)';
  ctx.beginPath();
  ctx.ellipse(
    x + width * 0.5,
    bottomY + 2.5,
    width * 0.54,
    4.5,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  // 2. Ha ütközés történt, piros ragyogás jelzi a találatot
  if (hit) {
    ctx.shadowColor = 'rgba(248, 113, 113, 0.85)';
    ctx.shadowBlur = 14;
  }

  // 3. Lapos ék alakú színpadi monitor hangfal doboza
  // (bal oldalon alacsonyabb/döntött előlappal, jobb oldalon kissé magasabb hátlappal)
  const cabGrad = ctx.createLinearGradient(x, topY, x, bottomY);
  cabGrad.addColorStop(0, hit ? '#3b1f2b' : '#262e47');
  cabGrad.addColorStop(0.5, '#171c2e');
  cabGrad.addColorStop(1, '#0d111f');

  ctx.fillStyle = cabGrad;
  ctx.strokeStyle = hit ? '#f87171' : '#475569';
  ctx.lineWidth = 1.4;

  ctx.beginPath();
  ctx.moveTo(x + 2, bottomY); // bal alsó sarok
  ctx.lineTo(x + 5, topY + 7); // bal döntött él alja
  ctx.lineTo(x + 13, topY); // felső bal él
  ctx.lineTo(x + width - 5, topY); // felső jobb él
  ctx.lineTo(x + width - 1, topY + 6); // jobb felső sarok
  ctx.lineTo(x + width - 2, bottomY); // jobb alsó sarok
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.shadowBlur = 0;

  // 4. Hangszóró rács (grille) sötét felülete
  const grilleX = x + 7;
  const grilleY = topY + 4;
  const grilleW = width - 14;
  const grilleH = height - 8;

  ctx.fillStyle = '#0b0e1a';
  ctx.beginPath();
  ctx.roundRect(grilleX, grilleY, grilleW, grilleH, 3);
  ctx.fill();

  // 5. Hangszóró membránok a rács mögött (finoman lüktetnek a ritmusra!)
  const bassPulse = isMoving ? 1 + Math.sin(time * 16 + speaker.id) * 0.06 : 1;
  const coneCount = variant === 'wide' ? 2 : 1;
  const coneRadius = Math.min(grilleH * 0.34, 10.5) * bassPulse;

  for (let i = 0; i < coneCount; i++) {
    const cx =
      coneCount === 1
        ? grilleX + grilleW * 0.5
        : grilleX + grilleW * (i === 0 ? 0.3 : 0.7);
    const cy = grilleY + grilleH * 0.52;

    // Külső membrán perem
    ctx.fillStyle = '#1e263d';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, coneRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Belső porvédő kupak (középpont)
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(cx, cy, coneRadius * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Vékony fém rács-csíkok a membránok előtt
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 0.8;
  for (let ly = grilleY + 3; ly < grilleY + grilleH - 1; ly += 4) {
    ctx.beginPath();
    ctx.moveTo(grilleX + 2, ly);
    ctx.lineTo(grilleX + grilleW - 2, ly);
    ctx.stroke();
  }

  // 7. Fémes sarokvédők és felső fénycsík (ráugráskor felvillan!)
  ctx.strokeStyle =
    speaker.landingFlash > 0.05
      ? `rgba(125, 211, 252, ${0.45 + speaker.landingFlash * 0.55})`
      : 'rgba(226, 232, 240, 0.45)';
  ctx.lineWidth = speaker.landingFlash > 0.05 ? 2.4 : 1.2;
  ctx.beginPath();
  ctx.moveTo(x + 13, topY + 1);
  ctx.lineTo(x + width - 6, topY + 1);
  ctx.stroke();

  // 8. Apró világító állapotjelző LED a jobb felső sarokban
  ctx.fillStyle = hit ? '#ef4444' : ledColor;
  ctx.beginPath();
  ctx.arc(x + width - 7, topY + 5, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Megrajzol egy magas, króm színpadi mikrofonállványt */
function drawMicStand(
  ctx: CanvasRenderingContext2D,
  stand: SpeakerObstacle,
): void {
  const { x, width, height, hit } = stand;
  const bottomY = GROUND_Y;
  const topY = bottomY - height;
  const cx = x + width * 0.5;

  ctx.save();

  // 1. Árnyék a színpad padlóján
  ctx.fillStyle = 'rgba(2, 6, 23, 0.56)';
  ctx.beginPath();
  ctx.ellipse(cx, bottomY + 2.5, width * 0.52, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  if (hit) {
    ctx.shadowColor = 'rgba(248, 113, 113, 0.85)';
    ctx.shadowBlur = 14;
  }

  // 2. Nehéz, kerek öntöttvas talp
  const baseGrad = ctx.createLinearGradient(x, bottomY - 9, x, bottomY);
  baseGrad.addColorStop(0, hit ? '#7f1d1d' : '#475569');
  baseGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = baseGrad;
  ctx.strokeStyle = hit ? '#f87171' : '#64748b';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx, bottomY - 3, width * 0.46, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 3. Függőleges króm állványrúd (alsó vastagabb + felső vékonyabb cső)
  const poleGrad = ctx.createLinearGradient(cx - 3, 0, cx + 3, 0);
  poleGrad.addColorStop(0, hit ? '#fca5a5' : '#94a3b8');
  poleGrad.addColorStop(0.5, hit ? '#fee2e2' : '#f8fafc');
  poleGrad.addColorStop(1, hit ? '#ef4444' : '#475569');

  ctx.strokeStyle = poleGrad;
  ctx.lineCap = 'round';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(cx, bottomY - 5);
  ctx.lineTo(cx, bottomY - height * 0.52);
  ctx.stroke();

  // Állítócsavar / bilincs középen
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = hit ? '#f87171' : '#94a3b8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(cx - 4.5, bottomY - height * 0.54, 9, 8, 2);
  ctx.fill();
  ctx.stroke();

  // Felső vékonyabb króm cső
  ctx.strokeStyle = poleGrad;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(cx, bottomY - height * 0.54);
  ctx.lineTo(cx, topY + 14);
  ctx.stroke();

  // 4. Döntött gémszár (boom arm) + klasszikus színpadi mikrofon a tetején
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx + 8, topY + 20);
  ctx.lineTo(cx - 9, topY + 7);
  ctx.stroke();

  // Mikrofonfej (ezüst/króm kapszula)
  ctx.save();
  ctx.translate(cx - 11, topY + 5);
  ctx.rotate(-0.45);
  ctx.fillStyle = hit ? '#fca5a5' : '#e2e8f0';
  ctx.strokeStyle = hit ? '#f87171' : '#475569';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(-4.5, -5.5, 9, 11, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/** Megrajzol egy tetőről belógó, csillogó diszkógömböt */
function drawDiscoBall(
  ctx: CanvasRenderingContext2D,
  ball: SpeakerObstacle,
  time: number,
  isMoving: boolean,
): void {
  const { x, width, height, hit } = ball;
  const radius = width * 0.46;
  const cx = x + width * 0.5;
  const cy = height - radius;

  ctx.save();

  // 1. Tartó drótkötél a plafonról
  ctx.strokeStyle = hit ? '#f87171' : '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, cy - radius);
  ctx.stroke();

  // 2. Gömb alap
  const grad = ctx.createRadialGradient(
    cx - radius * 0.3,
    cy - radius * 0.3,
    3,
    cx,
    cy,
    radius,
  );
  grad.addColorStop(0, hit ? '#fecaca' : '#f8fafc');
  grad.addColorStop(0.5, hit ? '#ef4444' : '#94a3b8');
  grad.addColorStop(1, hit ? '#7f1d1d' : '#1e293b');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  // 3. Tükörlapkák és csillogás
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  const spinOffset = isMoving ? (time * 18) % 10 : 0;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 1;
  for (let row = -radius; row <= radius; row += 7) {
    ctx.beginPath();
    ctx.moveTo(cx - radius, cy + row);
    ctx.lineTo(cx + radius, cy + row);
    ctx.stroke();
  }
  for (let col = -radius - 10; col <= radius + 10; col += 8) {
    ctx.beginPath();
    ctx.moveTo(cx + col + spinOffset, cy - radius);
    ctx.lineTo(cx + col + spinOffset, cy + radius);
    ctx.stroke();
  }

  // Fényes tükör-villanások
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 0; i < 5; i++) {
    const angle = time * 2.2 + i * 1.3 + ball.id;
    const fx = cx + Math.cos(angle) * radius * 0.55;
    const fy = cy + Math.sin(angle * 0.8) * radius * 0.5;
    ctx.fillRect(fx - 2, fy - 2, 4, 4);
  }
  ctx.restore();

  ctx.restore();
}

/** Létrehoz egy összegyűjthető villámot lent vagy fent a színpadon */
export function createLightningPickup(id: number): LightningPickup {
  const isHigh = Math.random() < 0.5;
  const y = isHigh
    ? GROUND_Y - (115 + Math.random() * 45)
    : GROUND_Y - (26 + Math.random() * 14);
  return {
    id,
    x: WORLD_WIDTH + 32,
    y,
    collected: false,
  };
}

/** Egy villám ütközési téglalapja */
export function getLightningHitbox(bolt: LightningPickup): Hitbox {
  return {
    left: bolt.x - 16,
    right: bolt.x + 16,
    top: bolt.y - 18,
    bottom: bolt.y + 18,
  };
}

/** Megrajzolja az összes aktív villámot */
export function drawLightnings(
  ctx: CanvasRenderingContext2D,
  lightnings: LightningPickup[],
  time: number,
): void {
  for (const bolt of lightnings) {
    if (bolt.collected) continue;
    const bob = Math.sin(time * 5 + bolt.id) * 4;
    const cx = bolt.x;
    const cy = bolt.y + bob;

    ctx.save();
    // Gyors külső ragyogás
    ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();

    // Villám alakzat
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + 3, cy - 14);
    ctx.lineTo(cx - 7, cy + 1);
    ctx.lineTo(cx - 1, cy + 1);
    ctx.lineTo(cx - 4, cy + 14);
    ctx.lineTo(cx + 8, cy - 2);
    ctx.lineTo(cx + 1, cy - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

/** Megrajzolja az összes látható színpadi akadályt */
export function drawObstacles(
  ctx: CanvasRenderingContext2D,
  obstacles: SpeakerObstacle[],
  time: number,
  isMoving: boolean,
): void {
  for (const obs of obstacles) {
    if (obs.kind === 'discoBall') {
      drawDiscoBall(ctx, obs, time, isMoving);
    } else if (obs.kind === 'micStand') {
      drawMicStand(ctx, obs);
    } else {
      drawSpeaker(ctx, obs, time, isMoving);
    }
  }
}

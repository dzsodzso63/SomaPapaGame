import { GROUND_Y, JACKSON_X, WORLD_HEIGHT, WORLD_WIDTH } from './moonwalkMath';
import type { CrowdMember, StageState } from './types';

/** A színpad hátsó élének Y koordinátája (itt találkozik a színpad és a nézőtér) */
export const STAGE_BACK_Y = 302;

/** A háttérben ismétlődő közönség-sáv szélessége */
const CROWD_TILE_WIDTH = 960;

/** Determinisztikus (mindig azonos) véletlenszám-generátor a közönség felépítéséhez */
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Létrehozza a háttérben ujjongó közönséget (két sornyi sziluett,
 * felemelt kezekkel és világító koncert-pálcákkal).
 */
export function createCrowd(): CrowdMember[] {
  const rand = seededRandom(19830325); // A legendás Motown 25 moonwalk dátuma!
  const members: CrowdMember[] = [];
  const glowColors = ['#38bdf8', '#f472b6', '#facc15', '#a78bfa', '#ffffff'];
  const armStyles: CrowdMember['armStyle'][] = [
    'both',
    'left',
    'right',
    'none',
    'both',
  ];

  // Hátsó sor (távolabbi, kisebb alakok)
  const backCount = 30;
  for (let i = 0; i < backCount; i++) {
    const baseStep = CROWD_TILE_WIDTH / backCount;
    members.push({
      xOffset: i * baseStep + (rand() - 0.5) * 14,
      row: 0,
      height: 54 + rand() * 20,
      shoulderWidth: 26 + rand() * 10,
      phaseOffset: rand() * Math.PI * 2,
      armStyle: armStyles[Math.floor(rand() * armStyles.length)],
      hasGlowstick: rand() < 0.28,
      glowColor: glowColors[Math.floor(rand() * glowColors.length)],
    });
  }

  // Első sor (közelebbi, erősebben ujjongó nézők)
  const frontCount = 24;
  for (let i = 0; i < frontCount; i++) {
    const baseStep = CROWD_TILE_WIDTH / frontCount;
    members.push({
      xOffset: i * baseStep + (rand() - 0.5) * 16,
      row: 1,
      height: 66 + rand() * 22,
      shoulderWidth: 32 + rand() * 12,
      phaseOffset: rand() * Math.PI * 2,
      armStyle: armStyles[Math.floor(rand() * armStyles.length)],
      hasGlowstick: rand() < 0.35,
      glowColor: glowColors[Math.floor(rand() * glowColors.length)],
    });
  }

  return members;
}

/** Megrajzolja a mély sötét koncertaréna hátterét és a fénypárát */
function drawBackdrop(ctx: CanvasRenderingContext2D, time: number): void {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, STAGE_BACK_Y);
  skyGrad.addColorStop(0, '#050714');
  skyGrad.addColorStop(0.55, '#0e1130');
  skyGrad.addColorStop(1, '#1c1846');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, STAGE_BACK_Y);

  // Finom koncert-köd ragyogás a közönség mögött
  const hazeAlpha = 0.24 + Math.sin(time * 1.4) * 0.04;
  const hazeGrad = ctx.createRadialGradient(
    WORLD_WIDTH * 0.52,
    STAGE_BACK_Y - 12,
    30,
    WORLD_WIDTH * 0.52,
    STAGE_BACK_Y - 12,
    WORLD_WIDTH * 0.58,
  );
  hazeGrad.addColorStop(0, `rgba(99, 102, 241, ${hazeAlpha})`);
  hazeGrad.addColorStop(0.55, `rgba(192, 38, 211, ${hazeAlpha * 0.45})`);
  hazeGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, STAGE_BACK_Y);
}

/** Megrajzolja a felső fém reflektor-állványt (truss) és a lámpákat */
function drawLightingTruss(
  ctx: CanvasRenderingContext2D,
  trussScroll: number,
  time: number,
): void {
  const trussHeight = 28;
  const segmentWidth = 48;
  const offset = ((trussScroll % segmentWidth) + segmentWidth) % segmentWidth;

  // Fém gerenda háttérsáv
  ctx.fillStyle = '#090b18';
  ctx.fillRect(0, 0, WORLD_WIDTH, trussHeight);

  // Rácsos fém szerkezet
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.lineTo(WORLD_WIDTH, 4);
  ctx.moveTo(0, trussHeight);
  ctx.lineTo(WORLD_WIDTH, trussHeight);

  for (let x = -offset; x < WORLD_WIDTH + segmentWidth; x += segmentWidth) {
    ctx.moveTo(x, 4);
    ctx.lineTo(x + segmentWidth * 0.5, trussHeight);
    ctx.lineTo(x + segmentWidth, 4);
  }
  ctx.stroke();

  // Lámpatestek a gerenda alján
  const lampSpacing = 144;
  const lampOffset = ((trussScroll % lampSpacing) + lampSpacing) % lampSpacing;
  const lampColors = ['#38bdf8', '#e879f9', '#fde047', '#60a5fa'];

  let lampIndex = Math.floor(trussScroll / lampSpacing);
  for (let x = -lampOffset; x < WORLD_WIDTH + lampSpacing; x += lampSpacing) {
    const color =
      lampColors[
        ((lampIndex % lampColors.length) + lampColors.length) % lampColors.length
      ];
    lampIndex++;

    // Lámpaház
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x - 9, trussHeight - 2, 18, 10);

    // Világító lencse
    const pulse = 0.72 + Math.sin(time * 3 + lampIndex) * 0.22;
    ctx.fillStyle = color;
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.ellipse(x, trussHeight + 8, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/** Pásztázó színpadi reflektorfények (a közönség mögött) */
function drawAmbientSpotlights(
  ctx: CanvasRenderingContext2D,
  time: number,
  blend: number,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const beams = [
    {
      originX: WORLD_WIDTH * 0.44,
      targetBaseX: WORLD_WIDTH * 0.52,
      sway: 115,
      speed: 0.75,
      color: '56, 189, 248', // cián
      width: 110,
    },
    {
      originX: WORLD_WIDTH * 0.68,
      targetBaseX: WORLD_WIDTH * 0.62,
      sway: 125,
      speed: 0.62,
      color: '232, 121, 249', // magenta
      width: 120,
    },
    {
      originX: WORLD_WIDTH * 0.88,
      targetBaseX: WORLD_WIDTH * 0.82,
      sway: 90,
      speed: 0.88,
      color: '99, 102, 241', // indigó
      width: 100,
    },
  ];

  const swayBoost = 0.55 + blend * 0.65;

  for (const beam of beams) {
    const targetX =
      beam.targetBaseX + Math.sin(time * beam.speed * swayBoost) * beam.sway;
    const grad = ctx.createLinearGradient(
      beam.originX,
      28,
      targetX,
      STAGE_BACK_Y + 30,
    );
    grad.addColorStop(0, `rgba(${beam.color}, 0.22)`);
    grad.addColorStop(0.65, `rgba(${beam.color}, 0.08)`);
    grad.addColorStop(1, `rgba(${beam.color}, 0)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(beam.originX - 10, 28);
    ctx.lineTo(beam.originX + 10, 28);
    ctx.lineTo(targetX + beam.width, STAGE_BACK_Y + 30);
    ctx.lineTo(targetX - beam.width, STAGE_BACK_Y + 30);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/** Megrajzol egyetlen ujjongó nézőt a közönségből */
function drawCrowdPerson(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  member: CrowdMember,
  time: number,
  energy: number,
): void {
  // A közönség a moonwalk ritmusára ugrál és integet!
  const beatSpeed = 5.4 + energy * 3.2;
  const bounceAmp = (member.row === 1 ? 3.2 : 1.8) * (0.45 + energy * 0.85);
  const bounceY =
    Math.abs(Math.sin(time * beatSpeed + member.phaseOffset)) * bounceAmp;

  const y = baseY - bounceY;
  const headRadius = member.row === 1 ? 10.5 : 8.5;
  const torsoTopY = y - member.height;
  const headY = torsoTopY - headRadius * 0.85;

  const fillColor = member.row === 1 ? '#131633' : '#0b0e24';
  const rimColor =
    member.row === 1 ? 'rgba(129, 140, 248, 0.28)' : 'rgba(99, 102, 241, 0.14)';

  // Felemelt karok (integetés)
  const wave = Math.sin(time * (4.2 + energy * 2.6) + member.phaseOffset) * 5;
  const armLen = member.row === 1 ? 26 : 20;
  const drawRaisedArm = (side: -1 | 1, withGlow: boolean) => {
    const sx = x + side * (member.shoulderWidth * 0.38);
    const sy = torsoTopY + 8;
    const hx = sx + side * (8 + wave * 0.35);
    const hy = sy - armLen + wave * side * 0.4;

    ctx.strokeStyle = fillColor;
    ctx.lineWidth = member.row === 1 ? 6 : 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + side * 6, sy - armLen * 0.45, hx, hy);
    ctx.stroke();

    if (withGlow) {
      // Gyors, GPU-barát ragyogás shadowBlur nélkül (Android TV-n is 60 FPS!)
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = member.glowColor;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(hx, hy + 2);
      ctx.lineTo(hx + side * 4 + wave * 0.25, hy - 11);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    }
  };

  if (member.armStyle === 'both' || member.armStyle === 'left') {
    drawRaisedArm(-1, member.hasGlowstick);
  }
  if (member.armStyle === 'both' || member.armStyle === 'right') {
    drawRaisedArm(1, member.hasGlowstick && member.armStyle === 'right');
  }

  // Váll és felsőtest sziluett
  ctx.fillStyle = fillColor;
  ctx.beginPath();
  ctx.moveTo(x - member.shoulderWidth * 0.55, baseY + 12);
  ctx.lineTo(x - member.shoulderWidth * 0.5, torsoTopY + 10);
  ctx.quadraticCurveTo(
    x,
    torsoTopY - 4,
    x + member.shoulderWidth * 0.5,
    torsoTopY + 10,
  );
  ctx.lineTo(x + member.shoulderWidth * 0.55, baseY + 12);
  ctx.closePath();
  ctx.fill();

  // Fej
  ctx.beginPath();
  ctx.arc(x, headY, headRadius, 0, Math.PI * 2);
  ctx.fill();

  // Finom színpadi ellenfény a vállak és a fej tetején
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, headY, headRadius, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
}

/** Megrajzolja a háttérben hullámzó közönséget és a fényképezőgép-vakukat */
function drawAudience(
  ctx: CanvasRenderingContext2D,
  crowd: CrowdMember[],
  state: StageState,
): void {
  const energy = state.blend;

  // Mindkét sort külön rajzoljuk (előbb a hátsót, aztán az elsőt, parallax sebességgel)
  for (const row of [0, 1] as const) {
    const parallax = row === 0 ? 0.38 : 0.56;
    const scroll = state.crowdScroll * parallax;
    const baseY = row === 0 ? STAGE_BACK_Y - 12 : STAGE_BACK_Y + 6;

    for (const member of crowd) {
      if (member.row !== row) continue;

      let x = member.xOffset - (scroll % CROWD_TILE_WIDTH);
      if (x < -60) x += CROWD_TILE_WIDTH;
      if (x > WORLD_WIDTH + 60) continue;

      drawCrowdPerson(ctx, x, baseY, member, state.time, energy);
    }
  }

  // Fényképezőgép-vaku villanások a nézőtéren
  for (const flash of state.flashes) {
    const t = flash.life / flash.maxLife;
    const alpha = Math.sin(t * Math.PI);
    const r = 6 + (1 - t) * 12;

    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;

    // 4 ágú vaku-csillag
    ctx.beginPath();
    ctx.moveTo(flash.x - r, flash.y);
    ctx.lineTo(flash.x + r, flash.y);
    ctx.moveTo(flash.x, flash.y - r);
    ctx.lineTo(flash.x, flash.y + r);
    ctx.stroke();

    const grad = ctx.createRadialGradient(
      flash.x,
      flash.y,
      0,
      flash.x,
      flash.y,
      r * 0.9,
    );
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(flash.x, flash.y, r * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Megrajzolja a fényes koncertszínpadot, a hátsó rivaldafényeket és a
 * deszkák/panelek vonalait.
 *
 * FONTOS: a `GROUND_Y` magasságban lévő padlóvonalak pontosan 1:1 arányban
 * követik `state.stageScroll`-t, hogy a moonwalk lábujj-rögzítése
 * optikailag tökéletes legyen!
 */
function drawStageFloor(
  ctx: CanvasRenderingContext2D,
  stageScroll: number,
  time: number,
): void {
  const floorBottomY = 400;

  // Színpad felülete (sötét, polírozott aréna-padló)
  const floorGrad = ctx.createLinearGradient(0, STAGE_BACK_Y, 0, floorBottomY);
  floorGrad.addColorStop(0, '#1e2242');
  floorGrad.addColorStop(0.22, '#161a33');
  floorGrad.addColorStop(0.75, '#0f1224');
  floorGrad.addColorStop(1, '#090b18');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, STAGE_BACK_Y, WORLD_WIDTH, floorBottomY - STAGE_BACK_Y);

  // Vízszintes színpad-sávok (mélységérzet)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
  ctx.lineWidth = 1;
  for (const lineY of [STAGE_BACK_Y + 18, GROUND_Y + 4, GROUND_Y + 28]) {
    ctx.beginPath();
    ctx.moveTo(0, lineY);
    ctx.lineTo(WORLD_WIDTH, lineY);
    ctx.stroke();
  }

  // Függőleges / enyhén perspektivikus színpad-panel illesztések
  // A `GROUND_Y` vonalon pontosan `stageScroll` sebességgel mozognak balra!
  const plankSpacing = 74;
  const plankOffset =
    ((stageScroll % plankSpacing) + plankSpacing) % plankSpacing;

  for (
    let groundX = -plankOffset - plankSpacing;
    groundX < WORLD_WIDTH + plankSpacing * 2;
    groundX += plankSpacing
  ) {
    // Enyhe perspektíva dőlés a hátsó él és az első él között
    const topX = groundX + 14;
    const bottomX = groundX - 18;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(topX, STAGE_BACK_Y);
    ctx.lineTo(groundX, GROUND_Y);
    ctx.lineTo(bottomX, floorBottomY);
    ctx.stroke();

    // Apró fényes pont / szegecs a panel találkozásánál (segít érzékelni a mozgást!)
    ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
    ctx.beginPath();
    ctx.arc(groundX, GROUND_Y + 4, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Színpad hátsó éle és rivaldafények (footlights)
  ctx.fillStyle = '#2b325c';
  ctx.fillRect(0, STAGE_BACK_Y - 2, WORLD_WIDTH, 4);

  const footlightSpacing = 148;
  const footlightOffset =
    ((stageScroll % footlightSpacing) + footlightSpacing) % footlightSpacing;

  for (
    let x = -footlightOffset;
    x < WORLD_WIDTH + footlightSpacing;
    x += footlightSpacing
  ) {
    // Kis színpadi lámpatest / monitor
    ctx.fillStyle = '#0f1328';
    ctx.beginPath();
    ctx.roundRect(x - 16, STAGE_BACK_Y - 9, 32, 10, 3);
    ctx.fill();

    // Meleg rivaldafény izzás
    const glow = 0.65 + Math.sin(time * 4 + x * 0.05) * 0.2;
    const lampGrad = ctx.createRadialGradient(
      x,
      STAGE_BACK_Y - 4,
      1,
      x,
      STAGE_BACK_Y - 4,
      24,
    );
    lampGrad.addColorStop(0, `rgba(254, 240, 138, ${glow})`);
    lampGrad.addColorStop(0.5, `rgba(56, 189, 248, ${glow * 0.25})`);
    lampGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = lampGrad;
    ctx.beginPath();
    ctx.arc(x, STAGE_BACK_Y - 4, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  // A színpad elülső pereme a vászon legalján
  const apronGrad = ctx.createLinearGradient(0, floorBottomY, 0, WORLD_HEIGHT);
  apronGrad.addColorStop(0, '#2a335e');
  apronGrad.addColorStop(0.2, '#141830');
  apronGrad.addColorStop(1, '#070914');
  ctx.fillStyle = apronGrad;
  ctx.fillRect(0, floorBottomY, WORLD_WIDTH, WORLD_HEIGHT - floorBottomY);

  // Vékony fénysáv az első élen
  ctx.fillStyle = 'rgba(125, 211, 252, 0.35)';
  ctx.fillRect(0, floorBottomY, WORLD_WIDTH, 2);
}

/**
 * A Michael Jacksonra irányított fő arany-fehér reflektorfény
 * és a lábánál ragyogó fénykör a színpadon.
 */
export function drawHeroSpotlight(
  ctx: CanvasRenderingContext2D,
  time: number,
  blend: number,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const pulse = 0.92 + Math.sin(time * 2.4) * 0.08;
  const originX = JACKSON_X - 52;
  const originY = 26;

  // Fénycsóva fentről Jacksonra
  const beamGrad = ctx.createLinearGradient(
    originX,
    originY,
    JACKSON_X,
    GROUND_Y + 18,
  );
  beamGrad.addColorStop(0, `rgba(255, 251, 235, ${0.26 * pulse})`);
  beamGrad.addColorStop(0.55, `rgba(254, 243, 199, ${0.14 * pulse})`);
  beamGrad.addColorStop(1, 'rgba(254, 243, 199, 0.02)');

  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(originX - 12, originY);
  ctx.lineTo(originX + 12, originY);
  ctx.lineTo(JACKSON_X + 98, GROUND_Y + 26);
  ctx.lineTo(JACKSON_X - 96, GROUND_Y + 26);
  ctx.closePath();
  ctx.fill();

  // Fényes ovális fénykör a színpad padlóján Jackson lába alatt
  const poolRadius = 88 + blend * 10;
  const poolGrad = ctx.createRadialGradient(
    JACKSON_X,
    GROUND_Y + 4,
    8,
    JACKSON_X,
    GROUND_Y + 4,
    poolRadius,
  );
  poolGrad.addColorStop(0, `rgba(255, 251, 235, ${0.34 * pulse})`);
  poolGrad.addColorStop(0.55, `rgba(186, 230, 253, ${0.14 * pulse})`);
  poolGrad.addColorStop(1, 'rgba(186, 230, 253, 0)');

  ctx.fillStyle = poolGrad;
  ctx.beginPath();
  ctx.ellipse(JACKSON_X, GROUND_Y + 5, poolRadius, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** A teljes színpad és a háttérben ujjongó közönség megrajzolása */
export function drawStageBackground(
  ctx: CanvasRenderingContext2D,
  crowd: CrowdMember[],
  state: StageState,
): void {
  drawBackdrop(ctx, state.time);
  drawAmbientSpotlights(ctx, state.time, state.blend);
  drawAudience(ctx, crowd, state);
  drawLightingTruss(ctx, state.trussScroll, state.time);
  drawStageFloor(ctx, state.stageScroll, state.time);
  drawHeroSpotlight(ctx, state.time, state.blend);
}

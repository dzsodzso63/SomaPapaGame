import {
  GAME_HEIGHT,
  GAME_WIDTH,
  LANE_WIDTH,
  LEFT_LANE_CENTER,
  PLAYER_BASE_Y,
  type Enemy,
  type GameState,
  type Gift,
  type PlusBoard,
} from './types';

/**
 * Kiszámítja az egyes harcosok relatív (dx, dy) pozícióját a csapat középpontjához képest.
 * Legfeljebb 25 látható figurát rajzolunk ki kompakt alakzatban; ha ennél több van,
 * a csapat fölött megjelenik a pontos létszámjelvény is.
 */
export function getWarriorOffsets(count: number): Array<{ dx: number; dy: number }> {
  const visible = Math.min(Math.max(count, 0), 25);
  const offsets: Array<{ dx: number; dy: number }> = [];
  if (visible === 0) return offsets;

  // Az első harcos mindig pontosan középen van
  offsets.push({ dx: 0, dy: 0 });

  const cols = 5;
  const spacingX = 22;
  const spacingY = 22;

  for (let i = 1; i < visible; i++) {
    const ringIndex = i;
    const row = Math.floor(ringIndex / cols);
    const colIndex = ringIndex % cols;
    // Váltakozó bal-jobb elrendezés középről kifelé
    const sideOrder = [0, -1, 1, -2, 2][colIndex] ?? 0;
    offsets.push({
      dx: sideOrder * spacingX,
      dy: row * spacingY,
    });
  }

  return offsets;
}

function drawBackground(ctx: CanvasRenderingContext2D, elapsedTime: number): void {
  // Sötétkék-palaszürke harctér gradiens
  const bgGrad = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
  bgGrad.addColorStop(0, '#0f172a');
  bgGrad.addColorStop(0.55, '#1e293b');
  bgGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // A 3 sáv enyhe kiemelése (bal: +1 cső, közép: szörnyek, jobb: erős szörnyek)
  ctx.fillStyle = 'rgba(56, 189, 248, 0.04)';
  ctx.fillRect(0, 0, LANE_WIDTH, GAME_HEIGHT);

  ctx.fillStyle = 'rgba(244, 63, 94, 0.04)';
  ctx.fillRect(LANE_WIDTH, 0, LANE_WIDTH, GAME_HEIGHT);

  ctx.fillStyle = 'rgba(168, 85, 247, 0.05)';
  ctx.fillRect(LANE_WIDTH * 2, 0, LANE_WIDTH, GAME_HEIGHT);

  // Finom mozgó sávjelölő vonalak, hogy érezzük a haladást
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 2;
  ctx.setLineDash([18, 22]);
  ctx.lineDashOffset = -(elapsedTime * 110) % 40;

  ctx.beginPath();
  ctx.moveTo(LANE_WIDTH, 0);
  ctx.lineTo(LANE_WIDTH, GAME_HEIGHT);
  ctx.moveTo(LANE_WIDTH * 2, 0);
  ctx.lineTo(LANE_WIDTH * 2, GAME_HEIGHT);
  ctx.stroke();
  ctx.restore();

  // Alsó védelmi vonal, ahol a harcosok mozognak
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(12, PLAYER_BASE_Y + 26);
  ctx.lineTo(GAME_WIDTH - 12, PLAYER_BASE_Y + 26);
  ctx.stroke();
  ctx.restore();
}

function drawLeftPipe(ctx: CanvasRenderingContext2D, pulse: number): void {
  const cx = LEFT_LANE_CENTER;
  const scale = 1 + pulse * 0.08;

  ctx.save();
  ctx.translate(cx, 0);
  ctx.scale(scale, 1);

  // Cső test (függőleges henger felülről)
  const pipeWidth = 72;
  const pipeHeight = 64;
  const pipeGrad = ctx.createLinearGradient(-pipeWidth / 2, 0, pipeWidth / 2, 0);
  pipeGrad.addColorStop(0, '#0f766e');
  pipeGrad.addColorStop(0.35, '#2dd4bf');
  pipeGrad.addColorStop(0.7, '#14b8a6');
  pipeGrad.addColorStop(1, '#115e59');

  ctx.fillStyle = pipeGrad;
  ctx.fillRect(-pipeWidth / 2, -4, pipeWidth, pipeHeight);

  // Cső perem (szélesebb gallér alul)
  const rimWidth = 90;
  const rimHeight = 20;
  const rimGrad = ctx.createLinearGradient(-rimWidth / 2, 0, rimWidth / 2, 0);
  rimGrad.addColorStop(0, '#115e59');
  rimGrad.addColorStop(0.35, '#5eead4');
  rimGrad.addColorStop(0.75, '#14b8a6');
  rimGrad.addColorStop(1, '#042f2e');

  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.roundRect(-rimWidth / 2, pipeHeight - 6, rimWidth, rimHeight, 7);
  ctx.fill();

  ctx.strokeStyle = 'rgba(204, 251, 241, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Cső nyílás árnyéka alul
  ctx.fillStyle = '#042f2e';
  ctx.beginPath();
  ctx.ellipse(0, pipeHeight + 13, 34, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // +1 jelzés a csövön
  ctx.fillStyle = '#ecfeff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('+1 CSŐ', 0, 32);

  ctx.restore();
}

function drawPlusBoard(ctx: CanvasRenderingContext2D, board: PlusBoard): void {
  const { x, y, width, height, value } = board;
  const left = x - width / 2;
  const top = y - height / 2;
  const isNegative = value < 0;

  ctx.save();

  // Enyhe ragyogás (+1 cián, -2 piros figyelmeztetés)
  ctx.shadowColor = isNegative ? 'rgba(239, 68, 68, 0.5)' : 'rgba(34, 211, 238, 0.45)';
  ctx.shadowBlur = 12;

  const grad = ctx.createLinearGradient(left, top, left, top + height);
  if (isNegative) {
    grad.addColorStop(0, '#dc2626');
    grad.addColorStop(1, '#991b1b');
  } else {
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(1, '#0369a1');
  }
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.roundRect(left, top, width, height, 10);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = isNegative ? '#fca5a5' : '#67e8f9';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // +1 vagy -2 felirat a táblán
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(value > 0 ? `+${value}` : String(value), x, y + 1);

  ctx.restore();
}

function drawGift(ctx: CanvasRenderingContext2D, gift: Gift): void {
  const { x, y, size } = gift;
  const half = size / 2;

  ctx.save();
  ctx.translate(x, y);

  // Arany ragyogás
  ctx.shadowColor = 'rgba(250, 204, 21, 0.6)';
  ctx.shadowBlur = 14;

  // Ajándékdoboz test
  ctx.fillStyle = '#e11d48';
  ctx.beginPath();
  ctx.roundRect(-half, -half, size, size, 7);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Arany szalagok (keresztben)
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-3, -half, 6, size);
  ctx.fillRect(-half, -3, size, 6);

  // Masni a tetején
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(-6, -half - 3, 5, 3.5, -0.4, 0, Math.PI * 2);
  ctx.ellipse(6, -half - 3, 5, 3.5, 0.4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawWarrior(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  elapsedTime: number,
  index: number,
  armorLevel: number
): void {
  const bob = Math.sin(elapsedTime * 11 + index * 0.9) * 2;
  const wy = y + bob;

  const armorBodyColor =
    armorLevel >= 3
      ? '#06b6d4'
      : armorLevel === 2
        ? '#eab308'
        : armorLevel === 1
          ? '#94a3b8'
          : '#2563eb';
  const helmetColor =
    armorLevel >= 3
      ? '#67e8f9'
      : armorLevel === 2
        ? '#fde047'
        : armorLevel === 1
          ? '#e2e8f0'
          : '#38bdf8';

  ctx.save();
  ctx.translate(x, wy);

  // Árnyék
  ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 14 - bob, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Köpeny / páncélos test
  ctx.fillStyle = armorBodyColor;
  ctx.beginPath();
  ctx.roundRect(-7, -3, 14, 15, 4);
  ctx.fill();

  if (armorLevel > 0) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Fej + sisak
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, -8, 6.5, 0, Math.PI * 2);
  ctx.fill();

  // Sisak teteje
  ctx.fillStyle = helmetColor;
  ctx.beginPath();
  ctx.arc(0, -10, 6.8, Math.PI, 0);
  ctx.fill();

  // Kard a jobb kézben (felfelé mutat)
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, 2);
  ctx.lineTo(10, -13);
  ctx.stroke();

  // Keresztvas
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(6, -1);
  ctx.lineTo(12, -1);
  ctx.stroke();

  ctx.restore();
}

function drawAllyMonster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  elapsedTime: number,
  swingTimer: number,
  index: number
): void {
  const bob = Math.sin(elapsedTime * 9 + index * 1.3) * 2.5;
  const ay = y + bob;

  ctx.save();
  ctx.translate(x, ay);

  // Árnyék
  ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 16 - bob, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Barátságos zöld szörny test
  const grad = ctx.createRadialGradient(-3, -4, 2, 0, 0, 13);
  grad.addColorStop(0, '#4ade80');
  grad.addColorStop(1, '#15803d');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#86efac';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Kis szarvak
  ctx.fillStyle = '#dcfce7';
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.lineTo(-11, -16);
  ctx.lineTo(-3, -11);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(8, -8);
  ctx.lineTo(11, -16);
  ctx.lineTo(3, -11);
  ctx.closePath();
  ctx.fill();

  // Szemek
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-4.5, -2, 3, 0, Math.PI * 2);
  ctx.arc(4.5, -2, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-4.5, -2.5, 1.4, 0, Math.PI * 2);
  ctx.arc(4.5, -2.5, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Bunkósbot a kezében (ütéskor előrelendül)
  const swingAngle = swingTimer > 0 ? -0.9 : -0.25;
  ctx.save();
  ctx.translate(11, 2);
  ctx.rotate(swingAngle);

  // Bunkósbot nyele és feje
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.moveTo(-2, 4);
  ctx.lineTo(-5, -18);
  ctx.lineTo(5, -18);
  ctx.lineTo(2, 4);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Tüskék a bunkósboton
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(-4, -14, 2, 0, Math.PI * 2);
  ctx.arc(4, -14, 2, 0, Math.PI * 2);
  ctx.arc(0, -18, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawEnemy(ctx: CanvasRenderingContext2D, enemy: Enemy): void {
  const { kind, x, y, radius, hp, maxHp, walkPhase } = enemy;
  const wobble = Math.sin(walkPhase) * (kind === 'boss' ? 1.5 : 2.5);

  const palette = {
    weak: {
      inner: '#fb7185',
      outer: '#be123c',
      stroke: '#fda4af',
      horn: '#fecdd3',
    },
    medium: {
      inner: '#fbbf24',
      outer: '#d97706',
      stroke: '#fde68a',
      horn: '#fef3c7',
    },
    strong: {
      inner: '#c084fc',
      outer: '#7e22ce',
      stroke: '#e9d5ff',
      horn: '#f3e8ff',
    },
    boss: {
      inner: '#ef4444',
      outer: '#7f1d1d',
      stroke: '#facc15',
      horn: '#fde047',
    },
  }[kind];

  ctx.save();
  ctx.translate(x + wobble, y);

  // Árnyék
  ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, radius + 4, radius * 0.85, kind === 'boss' ? 8 : 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boss ragyogás
  if (kind === 'boss') {
    ctx.shadowColor = 'rgba(250, 204, 21, 0.55)';
    ctx.shadowBlur = 18;
  }

  // Test
  const grad = ctx.createRadialGradient(-radius * 0.25, -radius * 0.25, 3, 0, 0, radius);
  grad.addColorStop(0, palette.inner);
  grad.addColorStop(1, palette.outer);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = palette.stroke;
  ctx.lineWidth = kind === 'boss' ? 3.5 : 2;
  ctx.stroke();

  // Szarvak
  ctx.fillStyle = palette.horn;
  ctx.beginPath();
  ctx.moveTo(-radius * 0.6, -radius * 0.55);
  ctx.lineTo(-radius * 0.92, -radius * 1.18);
  ctx.lineTo(-radius * 0.25, -radius * 0.8);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(radius * 0.6, -radius * 0.55);
  ctx.lineTo(radius * 0.92, -radius * 1.18);
  ctx.lineTo(radius * 0.25, -radius * 0.8);
  ctx.closePath();
  ctx.fill();

  // Boss korona
  if (kind === 'boss') {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-14, -radius + 2);
    ctx.lineTo(-10, -radius - 12);
    ctx.lineTo(-3, -radius - 4);
    ctx.lineTo(0, -radius - 15);
    ctx.lineTo(3, -radius - 4);
    ctx.lineTo(10, -radius - 12);
    ctx.lineTo(14, -radius + 2);
    ctx.closePath();
    ctx.fill();
  }

  // Mérges szemek
  const eyeOffsetX = kind === 'boss' ? 11 : 6;
  const eyeOffsetY = kind === 'boss' ? -6 : -3;
  const eyeRadius = kind === 'boss' ? 5 : 3.2;

  ctx.fillStyle = '#fff1f2';
  ctx.beginPath();
  ctx.arc(-eyeOffsetX, eyeOffsetY, eyeRadius, 0, Math.PI * 2);
  ctx.arc(eyeOffsetX, eyeOffsetY, eyeRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-eyeOffsetX, eyeOffsetY + 0.6, eyeRadius * 0.48, 0, Math.PI * 2);
  ctx.arc(eyeOffsetX, eyeOffsetY + 0.6, eyeRadius * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Életerő sáv közepes, erős és boss szörnyekhez
  if (maxHp > 1) {
    const barW = Math.max(28, radius * 1.6);
    const barH = kind === 'boss' ? 7 : 5;
    const barY = -radius - (kind === 'boss' ? 24 : 12);
    const ratio = Math.max(0, Math.min(1, hp / maxHp));

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.roundRect(-barW / 2, barY, barW, barH, 3);
    ctx.fill();

    ctx.fillStyle = kind === 'boss' ? '#facc15' : '#4ade80';
    if (ratio > 0) {
      ctx.beginPath();
      ctx.roundRect(-barW / 2, barY, barW * ratio, barH, 3);
      ctx.fill();
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = kind === 'boss' ? '800 15px system-ui, sans-serif' : 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(kind === 'boss' ? `BOSS ${hp}` : String(hp), 0, kind === 'boss' ? 11 : 8);
  }

  ctx.restore();
}

export function renderGame(ctx: CanvasRenderingContext2D, state: GameState): void {
  drawBackground(ctx, state.elapsedTime);

  // Bal oldali +1 / -2 táblák
  for (const board of state.boards) {
    drawPlusBoard(ctx, board);
  }

  // Égből hulló ajándékok
  for (const gift of state.gifts) {
    drawGift(ctx, gift);
  }

  // Bal oldali cső (a táblák fölött, hogy úgy tűnjön, belőle jönnek ki)
  drawLeftPipe(ctx, state.pipePulse);

  // Lövedékek és dobott bunkósbotok
  for (const proj of state.projectiles) {
    ctx.save();
    if (proj.isClub) {
      ctx.translate(proj.x, proj.y);
      ctx.rotate(proj.rotation ?? 0);
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.moveTo(-2, 8);
      ctx.lineTo(-5, -10);
      ctx.lineTo(5, -10);
      ctx.lineTo(2, 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      const color =
        proj.damage >= 3 ? '#facc15' : proj.damage === 2 ? '#4ade80' : '#38bdf8';
      const width = proj.damage >= 3 ? 7 : proj.damage === 2 ? 6 : 5;
      const height = proj.damage >= 3 ? 20 : proj.damage === 2 ? 18 : 16;
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = proj.damage >= 2 ? 11 : 8;
      ctx.beginPath();
      ctx.roundRect(proj.x - width / 2, proj.y - height / 2, width, height, width / 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Középső és jobb oldali ellenségek
  for (const enemy of state.enemies) {
    drawEnemy(ctx, enemy);
  }

  // Saját harcos(ok) alul
  const offsets = getWarriorOffsets(state.warriors);
  for (let i = offsets.length - 1; i >= 0; i--) {
    const off = offsets[i];
    drawWarrior(
      ctx,
      state.playerX + off.dx,
      PLAYER_BASE_Y + off.dy,
      state.elapsedTime,
      i,
      state.armorLevel
    );
  }

  // Szövetséges bunkósbotos szörnyek a csapat mellett
  const visibleAllies = Math.min(state.allies, 6);
  for (let i = 0; i < visibleAllies; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const rank = Math.floor(i / 2) + 1;
    const ax = state.playerX + side * (36 + rank * 18);
    const ay = PLAYER_BASE_Y - 6 + (rank - 1) * 14;
    drawAllyMonster(ctx, ax, ay, state.elapsedTime, state.allySwingTimer, i);
  }

  // Csapatlétszám jelvény a harcosok fölött
  if (state.warriors > 0) {
    ctx.save();
    const badgeY = PLAYER_BASE_Y - 32;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(state.playerX - 24, badgeY - 12, 48, 22, 11);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`×${state.warriors}`, state.playerX, badgeY - 1);
    ctx.restore();
  }

  // Részecskék
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Lebegő szövegek (+1 ember!)
  for (const ft of state.floatingTexts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.alpha);
    ctx.fillStyle = ft.color;
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}

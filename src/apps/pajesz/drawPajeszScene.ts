import {
  clamp,
  DEFAULT_HAIR_COLOR,
  HEAD_CENTER_X,
  HEAD_CENTER_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './pajeszMath';
import type {
  FaceMood,
  HairStrand,
  PajeszWorldState,
  PointerState,
  ToolId,
} from './types';

function drawBarberBackground(ctx: CanvasRenderingContext2D, time: number): void {
  // Meleg fodrászszalon háttér
  const bgGrad = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  bgGrad.addColorStop(0, '#fef7ec');
  bgGrad.addColorStop(0.75, '#f9ebd2');
  bgGrad.addColorStop(1, '#ebd4b0');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Finom függőleges tapéta csíkok
  ctx.fillStyle = 'rgba(217, 179, 130, 0.12)';
  for (let x = 0; x < WORLD_WIDTH; x += 48) {
    ctx.fillRect(x, 0, 22, WORLD_HEIGHT);
  }

  // Hátsó tükör keret (finom szalon hangulat)
  ctx.save();
  ctx.strokeStyle = 'rgba(180, 132, 78, 0.25)';
  ctx.lineWidth = 8;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.roundRect(140, 28, 620, 410, 28);
  ctx.fill();
  ctx.stroke();

  // Tükör csillanás
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(175, 70);
  ctx.lineTo(225, 130);
  ctx.moveTo(175, 110);
  ctx.lineTo(205, 148);
  ctx.stroke();
  ctx.restore();

  // Klasszikus forgó borbélyoszlop a bal oldalon
  drawBarberPole(ctx, 64, 120, time);
}

function drawBarberPole(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
): void {
  const w = 28;
  const h = 135;

  ctx.save();
  // Fali tartó
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(x - 16, y + 18, 18, 8);
  ctx.fillRect(x - 16, y + h - 26, 18, 8);

  // Üveghenger háttér
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.clip();

  // Forgó piros-kék csíkok
  const offset = (time * 36) % 40;
  for (let sy = -40; sy < h + 40; sy += 40) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(x - 4, y + sy + offset);
    ctx.lineTo(x + w + 4, y + sy + offset - 18);
    ctx.lineTo(x + w + 4, y + sy + offset - 6);
    ctx.lineTo(x - 4, y + sy + offset + 12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.moveTo(x - 4, y + sy + offset + 20);
    ctx.lineTo(x + w + 4, y + sy + offset + 2);
    ctx.lineTo(x + w + 4, y + sy + offset + 14);
    ctx.lineTo(x - 4, y + sy + offset + 32);
    ctx.closePath();
    ctx.fill();
  }

  // Üveg fénycsík
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(x + 4, y, 6, h);
  ctx.restore();

  // Króm kupakok
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - 3, y - 10, w + 6, 12, 6);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(x - 3, y + h - 2, w + 6, 12, 6);
  ctx.fill();
  ctx.stroke();
}

function drawShouldersAndCape(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  // Nyak
  ctx.fillStyle = '#f1b993';
  ctx.strokeStyle = '#c4835b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(315, 290);
  ctx.quadraticCurveTo(322, 360, 315, 395);
  ctx.lineTo(418, 395);
  ctx.quadraticCurveTo(410, 350, 412, 305);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Nyak árnyék az áll alatt
  ctx.fillStyle = 'rgba(180, 105, 65, 0.22)';
  ctx.beginPath();
  ctx.ellipse(368, 318, 44, 14, -0.08, 0, Math.PI * 2);
  ctx.fill();

  // Fodrászköpeny (csíkos)
  ctx.beginPath();
  ctx.moveTo(210, WORLD_HEIGHT);
  ctx.quadraticCurveTo(235, 385, 315, 372);
  ctx.quadraticCurveTo(368, 384, 422, 372);
  ctx.quadraticCurveTo(505, 388, 535, WORLD_HEIGHT);
  ctx.closePath();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(200, 360, 350, 170);

  ctx.fillStyle = '#f8fafc';
  for (let x = 200; x < 550; x += 28) {
    ctx.fillRect(x, 360, 10, 170);
  }
  ctx.restore();

  ctx.strokeStyle = '#172554';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Köpeny gallér
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(368, 372, 62, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawSideProfileHead(
  ctx: CanvasRenderingContext2D,
  world: PajeszWorldState,
  pointer: PointerState,
): void {
  const cx = HEAD_CENTER_X;
  const cy = HEAD_CENTER_Y;

  ctx.save();

  // 1. Fej hátsó + oldalprofil körvonala (jobbra néz)
  const skinGrad = ctx.createRadialGradient(
    cx + 25,
    cy - 20,
    25,
    cx,
    cy + 10,
    145,
  );
  skinGrad.addColorStop(0, '#ffd4b5');
  skinGrad.addColorStop(0.75, '#f6be98');
  skinGrad.addColorStop(1, '#e4a279');

  ctx.fillStyle = skinGrad;
  ctx.strokeStyle = '#c4835b';
  ctx.lineWidth = 3;

  ctx.beginPath();
  // Tarkótól indulva fel a fejtetőre
  ctx.moveTo(295, 292);
  ctx.quadraticCurveTo(268, 235, 275, 165);
  ctx.quadraticCurveTo(286, 82, 382, 78);
  // Homlok
  ctx.quadraticCurveTo(458, 78, 476, 134);
  // Szemöldökív és orrnyereg
  ctx.quadraticCurveTo(482, 154, 480, 168);
  // Orr (markáns, kedves oldalprofil)
  ctx.quadraticCurveTo(514, 198, 514, 214);
  ctx.quadraticCurveTo(514, 226, 484, 230);
  // Felső ajak
  ctx.lineTo(488, 246);
  ctx.quadraticCurveTo(494, 254, 482, 258);
  // Alsó ajak
  ctx.quadraticCurveTo(490, 268, 478, 275);
  // Áll
  ctx.quadraticCurveTo(486, 304, 456, 314);
  // Állkapocs vonala a nyak felé
  ctx.quadraticCurveTo(385, 326, 316, 298);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 2. Felső haj + tarkó haj (a pajesz fölött természetes átmenettel)
  ctx.fillStyle = DEFAULT_HAIR_COLOR;
  ctx.strokeStyle = '#180f09';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(280, 252);
  ctx.quadraticCurveTo(262, 190, 272, 135);
  ctx.quadraticCurveTo(290, 68, 386, 66);
  ctx.quadraticCurveTo(468, 68, 484, 122);
  // Homlok hajvonal
  ctx.quadraticCurveTo(456, 108, 424, 120);
  ctx.quadraticCurveTo(384, 114, 368, 152);
  // Halánték (innen indul a pajesz!)
  ctx.lineTo(342, 156);
  ctx.quadraticCurveTo(332, 195, 315, 222);
  ctx.quadraticCurveTo(302, 246, 280, 252);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fénycsík a felső hajon
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(328, 92);
  ctx.quadraticCurveTo(386, 78, 444, 98);
  ctx.stroke();

  // 3. Fül (a pajesz mögött/mellett balra)
  ctx.fillStyle = '#f3b790';
  ctx.strokeStyle = '#c4835b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(326, 214, 16, 26, -0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fül belső íve
  ctx.strokeStyle = '#be7b52';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(327, 214, 9, -Math.PI * 0.65, Math.PI * 0.65);
  ctx.stroke();

  // 4. Pirosas arcpír
  ctx.fillStyle = 'rgba(244, 114, 114, 0.22)';
  ctx.beginPath();
  ctx.ellipse(425, 228, 22, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // 5. Szem + szemöldök (oldalnézetben jobbra)
  drawEyeAndBrow(ctx, world, pointer);

  // 6. Száj reakció (hangulattól függően)
  drawMouth(ctx, world.mood);

  ctx.restore();
}

function drawEyeAndBrow(
  ctx: CanvasRenderingContext2D,
  world: PajeszWorldState,
  pointer: PointerState,
): void {
  const eyeX = 448;
  const eyeY = 174;

  // Szemöldök
  ctx.strokeStyle = DEFAULT_HAIR_COLOR;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (world.mood === 'surprised' || world.mood === 'windy') {
    ctx.moveTo(430, 146);
    ctx.quadraticCurveTo(450, 134, 468, 145);
  } else if (world.mood === 'proud') {
    ctx.moveTo(432, 154);
    ctx.quadraticCurveTo(450, 144, 468, 150);
  } else {
    ctx.moveTo(432, 154);
    ctx.quadraticCurveTo(450, 147, 468, 154);
  }
  ctx.stroke();

  // Szem
  if (world.isBlinking || world.mood === 'relaxed') {
    ctx.strokeStyle = '#3b2416';
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (world.mood === 'relaxed') {
      ctx.arc(eyeX, eyeY + 2, 11, 0.15, Math.PI - 0.15);
    } else {
      ctx.moveTo(eyeX - 11, eyeY);
      ctx.lineTo(eyeX + 11, eyeY);
    }
    ctx.stroke();
    return;
  }

  // Szemgolyó
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#8b5a3c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(eyeX, eyeY, 12, world.mood === 'surprised' ? 11 : 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pupilla követi a kurzort
  const lookDx = pointer.inside ? clamp((pointer.x - eyeX) / 140, -1, 1) * 4.5 : 2;
  const lookDy = pointer.inside ? clamp((pointer.y - eyeY) / 140, -1, 1) * 3.5 : 0;

  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(eyeX + lookDx, eyeY + lookDy, 4.8, 0, Math.PI * 2);
  ctx.fill();

  // Csillogás
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eyeX + lookDx + 1.6, eyeY + lookDy - 1.8, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawMouth(ctx: CanvasRenderingContext2D, mood: FaceMood): void {
  ctx.strokeStyle = '#9f4f3c';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';

  ctx.beginPath();
  if (mood === 'surprised' || mood === 'windy') {
    ctx.fillStyle = '#7f1d1d';
    ctx.ellipse(473, 260, 6, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (mood === 'tickled') {
    ctx.moveTo(458, 258);
    ctx.quadraticCurveTo(472, 268, 482, 255);
    ctx.stroke();
  } else if (mood === 'proud' || mood === 'happy' || mood === 'relaxed') {
    ctx.moveTo(456, 257);
    ctx.quadraticCurveTo(470, 265, 482, 256);
    ctx.stroke();
  }
}

function drawPajeszStrands(
  ctx: CanvasRenderingContext2D,
  strands: HairStrand[],
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const strand of strands) {
    const nodes = strand.nodes;
    if (nodes.length < 2) continue;

    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];

      // Göndörség vizuális dugóhúzó eltolása
      let ax = a.x;
      let ay = a.y;
      let bx = b.x;
      let by = b.y;

      if (strand.curliness > 0.22 && i > 0) {
        const amp = strand.curliness * 6.5;
        ax += Math.sin(i * 1.45 + strand.curlPhase) * amp;
        bx += Math.sin((i + 1) * 1.45 + strand.curlPhase) * amp;
      }

      // Enyhén elvékonyodik a vége felé
      const taper = 1 - (i / Math.max(nodes.length, 6)) * 0.25;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = strand.thickness * taper;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();

      // Zselé / szérum fénycsík
      if (strand.shine > 0.15 && i % 2 === 0) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${strand.shine * 0.35})`;
        ctx.lineWidth = Math.max(1, strand.thickness * 0.35);
        ctx.beginPath();
        ctx.moveTo(ax - 0.8, ay);
        ctx.lineTo(bx - 0.8, by);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

function drawClipsAndParticles(
  ctx: CanvasRenderingContext2D,
  world: PajeszWorldState,
): void {
  ctx.save();

  // Levágott hajdarabok
  for (const clip of world.clips) {
    const alpha = Math.max(0, 1 - clip.life / clip.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(clip.x, clip.y);
    ctx.rotate(clip.angle);
    ctx.strokeStyle = clip.color;
    ctx.lineWidth = clip.thickness;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-clip.length * 0.5, 0);
    ctx.lineTo(clip.length * 0.5, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Részecskék (gőz, csillogás, szél, hab, csepp)
  for (const p of world.particles) {
    const alpha = p.alpha * Math.max(0, 1 - p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;

    if (p.kind === 'wind') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.05, p.y);
      ctx.stroke();
    } else if (p.kind === 'sparkle') {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawActiveToolCursor(
  ctx: CanvasRenderingContext2D,
  pointer: PointerState,
  activeTool: ToolId,
  selectedColor: string,
  isRainbow: boolean,
  time: number,
): void {
  if (!pointer.inside) return;

  ctx.save();
  ctx.translate(pointer.x, pointer.y);

  const radius =
    activeTool === 'razor'
      ? 24
      : activeTool === 'scissors'
        ? 16
        : activeTool === 'comb'
          ? 32
          : 26;

  // Finom hatókör kör
  ctx.strokeStyle = pointer.isDown
    ? 'rgba(37, 99, 235, 0.7)'
    : 'rgba(15, 23, 42, 0.25)';
  ctx.lineWidth = pointer.isDown ? 2.5 : 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Színezőnél színpötty
  if (activeTool === 'dye') {
    ctx.fillStyle = isRainbow
      ? `hsl(${Math.round((time * 180) % 360)}, 90%, 55%)`
      : selectedColor;
    ctx.beginPath();
    ctx.arc(14, -14, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Eszköz emoji ikon
  const emojiMap: Record<ToolId, string> = {
    razor: '🪒',
    scissors: '✂️',
    comb: '🪮',
    dye: '🎨',
    curler: '🌀',
    straightener: '📏',
    dryer: '💨',
    gel: '🧴',
    serum: '🧪',
  };

  ctx.font = '26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emojiMap[activeTool], 0, 0);

  ctx.restore();
}

export function drawPajeszScene(
  ctx: CanvasRenderingContext2D,
  world: PajeszWorldState,
  pointer: PointerState,
  activeTool: ToolId,
  selectedColor: string,
  isRainbow: boolean,
): void {
  drawBarberBackground(ctx, world.time);
  drawShouldersAndCape(ctx);
  drawSideProfileHead(ctx, world, pointer);
  drawPajeszStrands(ctx, world.strands);
  drawClipsAndParticles(ctx, world);
  drawActiveToolCursor(
    ctx,
    pointer,
    activeTool,
    selectedColor,
    isRainbow,
    world.time,
  );
}

import { drawGroundShadow, worldToScreen, type Camera } from './projection';
import type { PlayerState } from './types';

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 0xff) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 0xff) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((num & 0xff) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

function drawCapsuleLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness: number,
  fill: string,
  outline: string
) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = thickness + 4;
  ctx.strokeStyle = outline;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.lineWidth = thickness;
  ctx.strokeStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

/**
 * A lötyi-lötyi (Wobbly Life stílusú) karakter kirajzolása rugós végtagokkal,
 * dőléssel, nyúlással és arckifejezéssel.
 */
export function drawWobblyCharacter(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  cam: Camera,
  groundZ: number
) {
  const z = cam.zoom;
  const heightAboveSurface = Math.max(0, player.z - groundZ);

  // Árnyék a karakter alatti felületen
  const shadowScreen = worldToScreen(player.x, player.y, groundZ, cam);
  if (groundZ > 0) {
    // Ha platformon áll/ugrik felette, rajzoljuk a platform tetejére az árnyékot
    const scale = Math.max(0.4, 1 - heightAboveSurface / 260);
    ctx.save();
    ctx.fillStyle = `rgba(15, 35, 18, ${(0.22 * scale).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(
      shadowScreen.x,
      shadowScreen.y,
      24 * scale * z,
      24 * 0.62 * scale * z,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
  } else {
    drawGroundShadow(ctx, player.x, player.y, 26, heightAboveSurface, cam, 0.28);
  }

  const base = worldToScreen(player.x, player.y, player.z, cam);
  const speed = Math.hypot(player.vx, player.vy);
  const isMoving = speed > 15;
  const inAir = !player.onGround;
  const swimming = player.isSwimming && player.z <= 2;

  // Úszás közben vízfodrozódás a karakter körül
  if (swimming) {
    const ripple = (player.wobbleTime * 0.9) % 1;
    ctx.save();
    ctx.strokeStyle = `rgba(224, 242, 254, ${(0.75 * (1 - ripple)).toFixed(2)})`;
    ctx.lineWidth = 2.5 * z;
    ctx.beginPath();
    ctx.ellipse(
      base.x,
      base.y - 4 * z,
      (22 + ripple * 16) * z,
      (22 + ripple * 16) * 0.62 * z,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();

    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.beginPath();
    ctx.ellipse(base.x, base.y - 4 * z, 22 * z, 22 * 0.62 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Zselés nyúlás/összenyomódás (squash & stretch)
  const sy = player.squash;
  const sx = 1 / Math.sqrt(Math.max(0.55, sy));

  // Lötyögő tánc / flop extra imbolygás
  const flopWave =
    player.flopTimer > 0 ? Math.sin(player.wobbleTime * 18) * 0.28 : 0;
  const idleJiggle = Math.sin(player.wobbleTime * 4.2) * 0.03;
  const swimBob = swimming ? Math.sin(player.wobbleTime * 5) * 3.5 + 14 : 0;

  const bodyColor = player.color;
  const darkerColor = shadeHex(bodyColor, 0.78);
  const outlineColor = '#1e293b';

  const lookCos = Math.cos(player.facing);
  const lookSin = Math.sin(player.facing);

  ctx.save();
  ctx.translate(base.x, base.y + swimBob * z);
  ctx.scale(z * sx, z * sy);

  // Dőlés a sebesség és a rugó-fizika alapján
  const tiltAngle = player.leanX * 0.38 + flopWave + idleJiggle;
  ctx.rotate(tiltAngle);

  // Lábak lengése (úszáskor a víz alatt maradnak)
  const walkSwing = isMoving ? Math.sin(player.walkPhase) * 11 : 0;
  const airDangle = inAir ? Math.sin(player.wobbleTime * 14) * 5 + 4 : 0;
  const legBounceL = isMoving ? Math.max(0, Math.cos(player.walkPhase)) * 5 : 0;
  const legBounceR = isMoving ? Math.max(0, -Math.cos(player.walkPhase)) * 5 : 0;

  const hipY = -18 + player.leanY * 4;
  const footLX = -9 + walkSwing * 0.55 - player.leanX * 6;
  const footLY = -2 - legBounceL + airDangle;
  const footRX = 9 - walkSwing * 0.55 - player.leanX * 6;
  const footRY = -2 - legBounceR + airDangle;

  if (!swimming) {
    // Bal és jobb lötyögő láb
    drawCapsuleLimb(ctx, -9, hipY, footLX, footLY, 9, darkerColor, outlineColor);
    drawCapsuleLimb(ctx, 9, hipY, footRX, footRY, 9, darkerColor, outlineColor);
  }

  // Törzs (puha, lekerekített Wobbly Life test)
  const torsoW = 32;
  const torsoH = swimming ? 18 : 30;
  const torsoY = -44 + player.leanY * 6;

  // Hátsó kar
  const armFlail = swimming
    ? -6 + Math.sin(player.wobbleTime * 9) * 9
    : inAir
      ? -18 + Math.sin(player.wobbleTime * 16) * 8
      : player.flopTimer > 0
        ? Math.sin(player.wobbleTime * 20) * 16 - 8
        : isMoving
          ? Math.sin(player.walkPhase + Math.PI) * 10
          : Math.sin(player.wobbleTime * 3.5) * 2;

  const shoulderY = torsoY + 9;
  const handLX = -22 - player.leanX * 10;
  const handLY = shoulderY + 13 + armFlail;
  const handRX = 22 - player.leanX * 10;
  const handRY = shoulderY + 13 - (inAir ? -armFlail : armFlail);

  // Bal kar
  drawCapsuleLimb(
    ctx,
    -14,
    shoulderY,
    handLX,
    handLY,
    8.5,
    bodyColor,
    outlineColor
  );

  // Szuperhős köpeny a hátán (a törzs mögött)
  if (!swimming && player.outfit.style === 'superhero') {
    const capeWave = Math.sin(player.wobbleTime * 10) * (isMoving ? 6 : 2);
    ctx.fillStyle = player.outfit.outfitColor;
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, torsoY + 4);
    ctx.lineTo(14, torsoY + 4);
    ctx.lineTo(20 + capeWave * 0.5, torsoY + 34);
    ctx.lineTo(-20 + capeWave * 0.5, torsoY + 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Törzs kitöltés
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-torsoW * 0.5, torsoY, torsoW, torsoH, 13);
  ctx.fill();
  ctx.stroke();

  // Ruha stílusok (úszásnál a víz alatt van az alja)
  if (!swimming) {
    const oColor = player.outfit.outfitColor;
    if (player.outfit.style === 'overalls') {
      ctx.fillStyle = oColor;
      ctx.beginPath();
      ctx.roundRect(-torsoW * 0.5 + 1.5, torsoY + 16, torsoW - 3, 13, [3, 3, 11, 11]);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-7, torsoY + 19, 2.2, 0, Math.PI * 2);
      ctx.arc(7, torsoY + 19, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (player.outfit.style === 'tshirt') {
      ctx.fillStyle = oColor;
      ctx.beginPath();
      ctx.roundRect(-torsoW * 0.5 + 1.5, torsoY + 1.5, torsoW - 3, 18, [11, 11, 3, 3]);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(-torsoW * 0.5 + 1.5, torsoY + 19, torsoW - 3, 10, [2, 2, 11, 11]);
      ctx.fill();
    } else if (player.outfit.style === 'dress') {
      ctx.fillStyle = oColor;
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, torsoY + 3);
      ctx.lineTo(14, torsoY + 3);
      ctx.lineTo(19, torsoY + 30);
      ctx.lineTo(-19, torsoY + 30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (player.outfit.style === 'superhero') {
      ctx.fillStyle = oColor;
      ctx.beginPath();
      ctx.roundRect(-torsoW * 0.5 + 1.5, torsoY + 1.5, torsoW - 3, 27, 11);
      ctx.fill();
      // Csillag jelvény a mellkason
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, torsoY + 12, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Jobb kar
  drawCapsuleLimb(
    ctx,
    14,
    shoulderY,
    handRX,
    handRY,
    8.5,
    bodyColor,
    outlineColor
  );

  // Lakkozott körmök a kezeken!
  if (player.outfit.nailColor) {
    for (const [hx, hy] of [
      [handLX, handLY],
      [handRX, handRY],
    ]) {
      ctx.fillStyle = player.outfit.nailColor;
      ctx.beginPath();
      ctx.arc(hx - 2, hy + 2.5, 2.1, 0, Math.PI * 2);
      ctx.arc(hx + 2, hy + 2.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
      if (player.outfit.nailGlitter) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(hx, hy + 1.5, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Fej (külön rugóval késik/lötyög a törzshöz képest!)
  const headX = player.headOffX * 14;
  const headY = torsoY - 13 + player.headOffY * 10;
  const headR = 17.5;

  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(player.headOffX * 0.25);

  // Fej gömbje
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, headR * 1.06, headR * 0.96, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Finom fényfolt a fejen
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-5, -8, 6, 3.2, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // Arc (ha nem teljesen háttal áll, azaz lookSin > -0.82)
  const faceShiftX = lookCos * 4.5;
  const faceShiftY = lookSin * 2.2;
  const showFace = lookSin > -0.82;

  if (showFace) {
    // Szemek
    const eyeSpacing = 6.2;
    const eyeY = -1.5 + faceShiftY;
    const eyeLX = faceShiftX - eyeSpacing;
    const eyeRX = faceShiftX + eyeSpacing;

    if (player.isBlinking) {
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(eyeLX - 3, eyeY);
      ctx.lineTo(eyeLX + 3, eyeY);
      ctx.moveTo(eyeRX - 3, eyeY);
      ctx.lineTo(eyeRX + 3, eyeY);
      ctx.stroke();
    } else {
      // Fehér szemgolyó + pupilla (kicsit dülledt Wobbly-stílus!)
      for (const ex of [eyeLX, eyeRX]) {
        // Szemhéjfesték
        if (player.outfit.eyeshadow) {
          ctx.fillStyle = player.outfit.eyeshadow;
          ctx.beginPath();
          ctx.arc(ex, eyeY - 1.5, 5.2, Math.PI, 0);
          ctx.fill();
        }
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = outlineColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 4.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(ex + lookCos * 1.3, eyeY + lookSin * 1.1, 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + lookCos * 1.3 - 0.7, eyeY - 0.8, 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Pirulás az arcocskán
    ctx.fillStyle = player.outfit.blush || 'rgba(244, 63, 94, 0.28)';
    ctx.beginPath();
    ctx.ellipse(faceShiftX - 10, eyeY + 5, 3.6, 2.2, 0, 0, Math.PI * 2);
    ctx.ellipse(faceShiftX + 10, eyeY + 5, 3.6, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Szemüveg
    if (player.outfit.glasses === 'sunglasses') {
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(eyeLX - 5, eyeY - 3.5, 10, 7, 2.5);
      ctx.roundRect(eyeRX - 5, eyeY - 3.5, 10, 7, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(eyeLX + 5, eyeY - 1);
      ctx.lineTo(eyeRX - 5, eyeY - 1);
      ctx.stroke();
    } else if (player.outfit.glasses === 'round') {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(eyeLX, eyeY, 5.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(eyeRX, eyeY, 5.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(eyeLX + 5.2, eyeY);
      ctx.lineTo(eyeRX - 5.2, eyeY);
      ctx.stroke();
    }

    // Száj (ugrásnál vagy lötyögésnél vidám 'O', amúgy mosoly + rúzs)
    ctx.strokeStyle = player.outfit.lipstick || outlineColor;
    ctx.fillStyle = player.outfit.lipstick || '#ef4444';
    ctx.lineWidth = player.outfit.lipstick ? 2.8 : 2;
    ctx.lineCap = 'round';
    if (inAir || player.flopTimer > 0) {
      ctx.beginPath();
      ctx.ellipse(faceShiftX, eyeY + 7.5, 3.2, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(faceShiftX, eyeY + 5, 4.2, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
  }

  // Frizura
  const hair = player.outfit.hair;
  if (hair === 'spiky') {
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    for (let sx = -10; sx <= 10; sx += 5) {
      ctx.moveTo(sx - 3, -13);
      ctx.lineTo(sx, -24);
      ctx.lineTo(sx + 3, -13);
    }
    ctx.fill();
  } else if (hair === 'long') {
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.roundRect(-19, -14, 7, 24, 3);
    ctx.roundRect(12, -14, 7, 24, 3);
    ctx.arc(0, -10, 17, Math.PI, 0);
    ctx.fill();
  } else if (hair === 'pigtails') {
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(-19, -4, 6, 0, Math.PI * 2);
    ctx.arc(19, -4, 6, 0, Math.PI * 2);
    ctx.arc(0, -10, 16, Math.PI, 0);
    ctx.fill();
  }

  // Kalap / fejfedő
  const hat = player.outfit.hat;
  if (hat === 'cap') {
    ctx.fillStyle = player.outfit.outfitColor;
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -10, 15, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-2 + faceShiftX * 0.5, -13, 18, 4.5, 2);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'crown') {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-11, -14);
    ctx.lineTo(-13, -27);
    ctx.lineTo(-5, -21);
    ctx.lineTo(0, -29);
    ctx.lineTo(5, -21);
    ctx.lineTo(13, -27);
    ctx.lineTo(11, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'cowboy') {
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -13, 21, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-10, -26, 20, 13, 5);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'bow') {
    ctx.fillStyle = '#ec4899';
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-6, -18, 6, 4, -0.3, 0, Math.PI * 2);
    ctx.ellipse(6, -18, 6, 4, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -18, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore(); // fej vége

  // Átlátszó üveg űrsisak az űrben!
  if (player.inSpace) {
    ctx.save();
    ctx.translate(headX, headY - 2);
    ctx.strokeStyle = '#7dd3fc';
    ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-8, -10, 6, 3, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore(); // karakter vége
}

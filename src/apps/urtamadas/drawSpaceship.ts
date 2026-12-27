/**
 * A játékos űrhajójának kirajzolása.
 */

export interface SpaceshipState {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Vízszintes sebesség (a dőléshez és a hajtóműhöz) */
  vx: number;
  /** Vizuális dőlésszög radiánban (-0.28 .. +0.28) */
  tilt: number;
}

/** Űrhajó kirajzolása a vászonra lángoló hajtóművel, enyhe dőléssel és opcionális pajzzsal */
export function drawSpaceship(
  ctx: CanvasRenderingContext2D,
  ship: SpaceshipState,
  time: number,
  hasShield = false
): void {
  ctx.save();
  ctx.translate(ship.x, ship.y);

  // Aktív energiapajzs buborék
  if (hasShield) {
    const pulse = 0.85 + 0.15 * Math.sin(time * 8);
    const shieldGrad = ctx.createRadialGradient(0, -4, 16, 0, -4, 42);
    shieldGrad.addColorStop(0, 'rgba(56, 189, 248, 0.04)');
    shieldGrad.addColorStop(0.75, `rgba(56, 189, 248, ${0.22 * pulse})`);
    shieldGrad.addColorStop(1, `rgba(125, 211, 252, ${0.55 * pulse})`);
    ctx.fillStyle = shieldGrad;
    ctx.beginPath();
    ctx.arc(0, -4, 42, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(125, 211, 252, ${0.75 * pulse})`;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  ctx.rotate(ship.tilt);

  // Hajtómű lángja (pulzáló)
  const flameFlicker = 0.85 + 0.25 * Math.sin(time * 32);
  const boostFactor = Math.min(1.35, 1 + Math.abs(ship.vx) / 700);
  const flameLen = 22 * flameFlicker * boostFactor;

  const drawThruster = (offsetX: number) => {
    const outerGrad = ctx.createLinearGradient(offsetX, 16, offsetX, 16 + flameLen);
    outerGrad.addColorStop(0, 'rgba(56, 189, 248, 0.95)');
    outerGrad.addColorStop(0.5, 'rgba(59, 130, 246, 0.7)');
    outerGrad.addColorStop(1, 'rgba(59, 130, 246, 0)');

    ctx.fillStyle = outerGrad;
    ctx.beginPath();
    ctx.moveTo(offsetX - 6, 16);
    ctx.lineTo(offsetX + 6, 16);
    ctx.lineTo(offsetX, 16 + flameLen);
    ctx.closePath();
    ctx.fill();

    // Belső fehér mag
    ctx.fillStyle = 'rgba(224, 242, 254, 0.95)';
    ctx.beginPath();
    ctx.moveTo(offsetX - 3, 16);
    ctx.lineTo(offsetX + 3, 16);
    ctx.lineTo(offsetX, 16 + flameLen * 0.55);
    ctx.closePath();
    ctx.fill();
  };

  drawThruster(-11);
  drawThruster(11);

  // Szárnyak (hátsó ezüstös-kék szárnyak)
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(30, 14);
  ctx.lineTo(24, 20);
  ctx.lineTo(8, 13);
  ctx.lineTo(-8, 13);
  ctx.lineTo(-24, 20);
  ctx.lineTo(-30, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Szárnyvégi színes csíkok
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(-22, 6);
  ctx.lineTo(-28, 14);
  ctx.lineTo(-23, 17);
  ctx.lineTo(-17, 11);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(22, 6);
  ctx.lineTo(28, 14);
  ctx.lineTo(23, 17);
  ctx.lineTo(17, 11);
  ctx.closePath();
  ctx.fill();

  // Fő hajótest
  const hullGrad = ctx.createLinearGradient(-14, -28, 14, 18);
  hullGrad.addColorStop(0, '#f8fafc');
  hullGrad.addColorStop(0.55, '#cbd5e1');
  hullGrad.addColorStop(1, '#64748b');

  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.quadraticCurveTo(14, -8, 13, 16);
  ctx.lineTo(5, 19);
  ctx.lineTo(-5, 19);
  ctx.lineTo(-13, 16);
  ctx.quadraticCurveTo(-14, -8, 0, -30);
  ctx.closePath();
  ctx.fill();

  // Hajóorr kiemelése
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.quadraticCurveTo(5, -21, 5.5, -16);
  ctx.lineTo(-5.5, -16);
  ctx.quadraticCurveTo(-5, -21, 0, -30);
  ctx.closePath();
  ctx.fill();

  // Pilótafülke (üvegkupola)
  const cockpitGrad = ctx.createLinearGradient(-5, -12, 6, 4);
  cockpitGrad.addColorStop(0, '#7dd3fc');
  cockpitGrad.addColorStop(0.5, '#0284c7');
  cockpitGrad.addColorStop(1, '#0c4a6e');

  ctx.fillStyle = cockpitGrad;
  ctx.beginPath();
  ctx.ellipse(0, -4, 5.5, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Fényvisszaverődés a pilótafülkén
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.ellipse(-1.8, -7, 1.6, 3.8, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Hajtómű fúvókák
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-14, 14, 6, 4);
  ctx.fillRect(8, 14, 6, 4);

  ctx.restore();
}

export const TILT_Y = 0.62;

export interface Camera {
  x: number;
  y: number;
  zoom: number;
  width: number;
  height: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

/**
 * 3D világkoordináták (x, y, z) átalakítása 2D képernyő-koordinátákká
 * a megdöntött (2.5D) kamera nézet szerint.
 */
export function worldToScreen(
  wx: number,
  wy: number,
  wz: number,
  cam: Camera
): ScreenPoint {
  return {
    x: cam.width * 0.5 + (wx - cam.x) * cam.zoom,
    y: cam.height * 0.5 + (wy - cam.y) * TILT_Y * cam.zoom - wz * cam.zoom,
  };
}

/**
 * Talajárnyék rajzolása egy adott világkoordinátára (z=0 síkon).
 */
export function drawGroundShadow(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  radius: number,
  heightAboveGround: number,
  cam: Camera,
  baseAlpha = 0.24
) {
  const pos = worldToScreen(wx, wy, 0, cam);
  // Minél magasabban van valami, annál kisebb és halványabb az árnyéka
  const scale = Math.max(0.35, 1 - heightAboveGround / 320);
  const rx = radius * scale * cam.zoom;
  const ry = radius * TILT_Y * scale * cam.zoom;
  const alpha = baseAlpha * Math.max(0.25, 1 - heightAboveGround / 280);

  ctx.save();
  ctx.fillStyle = `rgba(15, 35, 18, ${alpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

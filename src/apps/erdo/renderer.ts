import {
  CAMPFIRE_X,
  CAMPFIRE_Y,
  CAMP_CENTER_X,
  CAMP_CENTER_Y,
  TENT_X,
  TENT_Y,
  WORKBENCH_X,
  WORKBENCH_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type DugHole,
  type ForageNode,
  type GameWorld,
  type Mountain,
  type NearbyAction,
  type Rock,
  type Tree,
} from './types';
import { getStreamCenterX } from './worldGen';

export interface Camera {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function getNightFactor(timeOfDay: number): number {
  // 0.00 = dawn, 0.25 = noon, 0.55 = dusk, 0.78 = midnight
  if (timeOfDay < 0.12) {
    // Dawn: 0.55 -> 0
    return Math.max(0, (0.12 - timeOfDay) / 0.12) * 0.55;
  }
  if (timeOfDay < 0.5) {
    return 0;
  }
  if (timeOfDay < 0.65) {
    // Dusk: 0 -> 0.72
    return ((timeOfDay - 0.5) / 0.15) * 0.72;
  }
  if (timeOfDay < 0.9) {
    return 0.72;
  }
  // Pre-dawn: 0.72 -> 0.55
  return 0.72 - ((timeOfDay - 0.9) / 0.1) * 0.17;
}

function drawGround(ctx: CanvasRenderingContext2D, cam: Camera, elapsed: number) {
  // Base forest moss green
  ctx.fillStyle = '#2d4c2b';
  ctx.fillRect(0, 0, cam.width, cam.height);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // Subtle forest floor patches
  ctx.fillStyle = '#335630';
  for (let gx = 80; gx < WORLD_WIDTH; gx += 180) {
    for (let gy = 80; gy < WORLD_HEIGHT; gy += 160) {
      const ox = Math.sin(gx * 0.13 + gy * 0.07) * 35;
      const oy = Math.cos(gy * 0.11 - gx * 0.05) * 30;
      ctx.beginPath();
      ctx.ellipse(gx + ox, gy + oy, 68, 46, (gx + gy) * 0.01, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Central clearing meadow
  const clearingGrad = ctx.createRadialGradient(
    CAMP_CENTER_X,
    CAMP_CENTER_Y,
    25,
    CAMP_CENTER_X,
    CAMP_CENTER_Y,
    210
  );
  clearingGrad.addColorStop(0, '#4f7640');
  clearingGrad.addColorStop(0.65, '#436938');
  clearingGrad.addColorStop(1, 'rgba(51, 86, 48, 0)');
  ctx.fillStyle = clearingGrad;
  ctx.beginPath();
  ctx.arc(CAMP_CENTER_X, CAMP_CENTER_Y, 210, 0, Math.PI * 2);
  ctx.fill();

  // Warm dirt patch around campfire and tent entrance
  ctx.fillStyle = 'rgba(112, 84, 56, 0.52)';
  ctx.beginPath();
  ctx.ellipse(CAMPFIRE_X, CAMPFIRE_Y + 4, 56, 42, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(112, 84, 56, 0.32)';
  ctx.beginPath();
  ctx.ellipse(TENT_X + 8, TENT_Y + 34, 48, 26, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Wildflowers & grass tufts
  for (let i = 0; i < 90; i++) {
    const fx = ((i * 293) % (WORLD_WIDTH - 120)) + 60;
    const fy = ((i * 419) % (WORLD_HEIGHT - 120)) + 60;
    if (fx < cam.x - 40 || fx > cam.x + cam.width + 40) continue;
    if (fy < cam.y - 40 || fy > cam.y + cam.height + 40) continue;
    if (Math.abs(fx - getStreamCenterX(fy)) < 50) continue;

    ctx.strokeStyle = '#5c8a47';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx - 3, fy - 7);
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + 3, fy - 6);
    ctx.stroke();

    if (i % 4 === 0) {
      ctx.fillStyle = i % 8 === 0 ? '#f6e05e' : '#f8bbd0';
      ctx.beginPath();
      ctx.arc(fx + 2, fy - 7, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Forest stream on the east side
  drawStream(ctx, elapsed);

  ctx.restore();
}

function drawStream(ctx: CanvasRenderingContext2D, elapsed: number) {
  const step = 28;
  // Pebbly/sandy bank
  ctx.beginPath();
  for (let y = 0; y <= WORLD_HEIGHT; y += step) {
    const cx = getStreamCenterX(y);
    if (y === 0) ctx.moveTo(cx - 40, y);
    else ctx.lineTo(cx - 40, y);
  }
  for (let y = WORLD_HEIGHT; y >= 0; y -= step) {
    const cx = getStreamCenterX(y);
    ctx.lineTo(cx + 40, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#6f6b58';
  ctx.fill();

  // Water body
  ctx.beginPath();
  for (let y = 0; y <= WORLD_HEIGHT; y += step) {
    const cx = getStreamCenterX(y);
    if (y === 0) ctx.moveTo(cx - 28, y);
    else ctx.lineTo(cx - 28, y);
  }
  for (let y = WORLD_HEIGHT; y >= 0; y -= step) {
    const cx = getStreamCenterX(y);
    ctx.lineTo(cx + 28, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#2d7aa6';
  ctx.fill();

  // Water flow highlights
  ctx.strokeStyle = 'rgba(179, 229, 252, 0.45)';
  ctx.lineWidth = 2;
  for (let y = 20; y < WORLD_HEIGHT; y += 54) {
    const offset = ((y + elapsed * 36) % WORLD_HEIGHT);
    const cx = getStreamCenterX(offset);
    ctx.beginPath();
    ctx.moveTo(cx - 8, offset);
    ctx.quadraticCurveTo(cx - 4, offset + 12, cx - 9, offset + 22);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + 10, offset + 14);
    ctx.quadraticCurveTo(cx + 13, offset + 24, cx + 8, offset + 32);
    ctx.stroke();
  }
}

function drawRock(ctx: CanvasRenderingContext2D, rock: Rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.ellipse(2, 5, rock.radius * 1.05, rock.radius * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = rock.variant === 0 ? '#78828a' : rock.variant === 1 ? '#687178' : '#858e96';
  ctx.beginPath();
  ctx.moveTo(-rock.radius, 2);
  ctx.quadraticCurveTo(-rock.radius * 0.6, -rock.radius * 0.9, 0, -rock.radius * 0.75);
  ctx.quadraticCurveTo(rock.radius * 0.9, -rock.radius * 0.6, rock.radius, 3);
  ctx.quadraticCurveTo(0, rock.radius * 0.55, -rock.radius, 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.ellipse(-rock.radius * 0.25, -rock.radius * 0.3, rock.radius * 0.38, rock.radius * 0.2, -0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawDugHole(ctx: CanvasRenderingContext2D, hole: DugHole) {
  ctx.save();
  ctx.translate(hole.x, hole.y);

  // Dirt rim / mound
  ctx.fillStyle = '#6d4c32';
  ctx.beginPath();
  ctx.ellipse(0, 1, hole.radius + 5, hole.radius * 0.72 + 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Deep hole interior
  ctx.fillStyle = '#2d1e12';
  ctx.beginPath();
  ctx.ellipse(0, 2, hole.radius, hole.radius * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();

  // Small pile of excavated earth on top-right
  ctx.fillStyle = '#825b3a';
  ctx.beginPath();
  ctx.ellipse(hole.radius * 0.75, -hole.radius * 0.45, 9, 6, 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawMountain(ctx: CanvasRenderingContext2D, m: Mountain) {
  ctx.save();
  ctx.translate(m.x, m.y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(6, 10, m.radius * 1.08, m.radius * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main rocky mountain body
  ctx.fillStyle = '#5c646d';
  ctx.beginPath();
  ctx.moveTo(-m.radius, 8);
  ctx.lineTo(-m.radius * 0.42, -m.height * 0.78);
  ctx.lineTo(0, -m.height);
  ctx.lineTo(m.radius * 0.48, -m.height * 0.68);
  ctx.lineTo(m.radius, 8);
  ctx.quadraticCurveTo(0, m.radius * 0.42, -m.radius, 8);
  ctx.closePath();
  ctx.fill();

  // Lit left slope
  ctx.fillStyle = '#737d87';
  ctx.beginPath();
  ctx.moveTo(-m.radius, 8);
  ctx.lineTo(-m.radius * 0.42, -m.height * 0.78);
  ctx.lineTo(0, -m.height);
  ctx.lineTo(-6, 12);
  ctx.closePath();
  ctx.fill();

  // Snow / pale stone cap
  ctx.fillStyle = '#cbd5e0';
  ctx.beginPath();
  ctx.moveTo(-m.radius * 0.22, -m.height * 0.66);
  ctx.lineTo(0, -m.height);
  ctx.lineTo(m.radius * 0.24, -m.height * 0.64);
  ctx.lineTo(m.radius * 0.08, -m.height * 0.54);
  ctx.lineTo(-m.radius * 0.06, -m.height * 0.6);
  ctx.closePath();
  ctx.fill();

  // Mineable stone veins if stoneLeft > 0
  if (m.stoneLeft > 0) {
    ctx.fillStyle = '#a0aec0';
    for (let i = 0; i < Math.min(3, m.stoneLeft); i++) {
      const vx = -18 + i * 18;
      const vy = -10 - (i % 2) * 12;
      ctx.beginPath();
      ctx.ellipse(vx, vy, 7, 5, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawWorkbench(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.translate(WORKBENCH_X, WORKBENCH_Y);

  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 12, 30, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wooden legs
  ctx.fillStyle = '#5c3a1e';
  ctx.fillRect(-20, -2, 6, 14);
  ctx.fillRect(14, -2, 6, 14);

  // Table top
  ctx.fillStyle = '#9c6635';
  ctx.beginPath();
  ctx.roundRect(-24, -14, 48, 16, 4);
  ctx.fill();

  // Plank lines
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-22, -6);
  ctx.lineTo(22, -6);
  ctx.stroke();

  // Little hammer & stone on the workbench
  ctx.fillStyle = '#a0aec0';
  ctx.fillRect(-14, -18, 10, 5);
  ctx.strokeStyle = '#5c3a1e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-9, -15);
  ctx.lineTo(-9, -7);
  ctx.stroke();

  ctx.fillStyle = '#718096';
  ctx.beginPath();
  ctx.arc(10, -11, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawForageNode(ctx: CanvasRenderingContext2D, node: ForageNode, elapsed: number) {
  if (!node.available && node.kind !== 'berry_bush') return;

  ctx.save();
  ctx.translate(node.x, node.y);

  if (node.kind === 'berry_bush') {
    // Bush shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bush leaves
    ctx.fillStyle = '#255c2b';
    ctx.beginPath();
    ctx.arc(-8, 0, 14, 0, Math.PI * 2);
    ctx.arc(9, 1, 13, 0, Math.PI * 2);
    ctx.arc(0, -8, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#337a3b';
    ctx.beginPath();
    ctx.arc(-4, -4, 10, 0, Math.PI * 2);
    ctx.arc(6, -3, 9, 0, Math.PI * 2);
    ctx.fill();

    if (node.available) {
      const berryColor = node.variant === 0 ? '#e53e3e' : node.variant === 1 ? '#d53f8c' : '#4299e1';
      const spots = [
        [-8, -2],
        [4, -7],
        [9, 2],
        [-2, 4],
        [-11, 4],
      ];
      for (const [bx, by] of spots) {
        ctx.fillStyle = berryColor;
        ctx.beginPath();
        ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(bx - 1, by - 1, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (node.kind === 'mushroom') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 5, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stem
    ctx.fillStyle = '#f7ead7';
    ctx.fillRect(-3, -4, 6, 9);

    // Cap
    ctx.fillStyle = node.variant === 0 ? '#d97724' : '#c05621';
    ctx.beginPath();
    ctx.arc(0, -4, 10, Math.PI, 0);
    ctx.quadraticCurveTo(10, 0, 0, 0);
    ctx.quadraticCurveTo(-10, 0, -10, -4);
    ctx.fill();

    // Little cream dots
    ctx.fillStyle = '#fff5e4';
    ctx.beginPath();
    ctx.arc(-4, -8, 1.8, 0, Math.PI * 2);
    ctx.arc(3, -9, 1.4, 0, Math.PI * 2);
    ctx.arc(5, -5, 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (node.kind === 'nut') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Two acorns / hazelnuts
    for (const [nx, ny, rot] of [[-4, 0, -0.3], [5, 2, 0.25]] as const) {
      ctx.save();
      ctx.translate(nx, ny);
      ctx.rotate(rot);
      ctx.fillStyle = '#9c6635';
      ctx.beginPath();
      ctx.ellipse(0, 1, 4.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c3a1e';
      ctx.beginPath();
      ctx.arc(0, -3, 4.8, Math.PI, 0);
      ctx.fill();
      ctx.restore();
    }
  } else if (node.kind === 'stick') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 3, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, 3);
    ctx.lineTo(12, -4);
    ctx.moveTo(0, 0);
    ctx.lineTo(7, 6);
    ctx.stroke();

    ctx.strokeStyle = '#8b5a2b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, 2);
    ctx.lineTo(10, -4);
    ctx.stroke();
  } else if (node.kind === 'fish_spot') {
    // Ripples in the nearby stream
    const ripple = (elapsed * 0.9 + node.id) % 1;
    ctx.strokeStyle = `rgba(224, 247, 250, ${0.75 * (1 - ripple)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(36, 0, 8 + ripple * 14, 5 + ripple * 8, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Small wooden marker post on bank
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(-4, -10, 6, 14);
    ctx.fillStyle = '#e2b87b';
    ctx.beginPath();
    ctx.arc(-1, -10, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawTent(ctx: CanvasRenderingContext2D, isNight: number, isResting: boolean) {
  ctx.save();
  ctx.translate(TENT_X, TENT_Y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(4, 18, 56, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back/side canvas wall
  ctx.fillStyle = '#a86434';
  ctx.beginPath();
  ctx.moveTo(-48, 16);
  ctx.lineTo(-10, -44);
  ctx.lineTo(38, -34);
  ctx.lineTo(48, 16);
  ctx.closePath();
  ctx.fill();

  // Roof highlight ridge
  ctx.fillStyle = '#c87d44';
  ctx.beginPath();
  ctx.moveTo(-48, 16);
  ctx.lineTo(-10, -44);
  ctx.lineTo(12, 18);
  ctx.closePath();
  ctx.fill();

  // Front A-frame face
  ctx.fillStyle = '#d99352';
  ctx.beginPath();
  ctx.moveTo(12, 18);
  ctx.lineTo(38, -34);
  ctx.lineTo(52, 16);
  ctx.closePath();
  ctx.fill();

  // Tent entrance opening
  const glowInside = isResting || isNight > 0.25;
  ctx.fillStyle = glowInside ? '#ffb74d' : '#2a1d17';
  ctx.beginPath();
  ctx.moveTo(22, 17);
  ctx.lineTo(36, -18);
  ctx.lineTo(46, 17);
  ctx.closePath();
  ctx.fill();

  if (glowInside) {
    ctx.fillStyle = 'rgba(255, 183, 77, 0.3)';
    ctx.beginPath();
    ctx.ellipse(36, 20, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tent poles & stakes
  ctx.strokeStyle = '#5c3a1e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-10, -46);
  ctx.lineTo(-10, -40);
  ctx.moveTo(38, -36);
  ctx.lineTo(38, -30);
  ctx.stroke();

  ctx.strokeStyle = '#524031';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-48, 16);
  ctx.lineTo(-56, 22);
  ctx.moveTo(52, 16);
  ctx.lineTo(58, 22);
  ctx.stroke();

  ctx.restore();
}

function drawCampfire(ctx: CanvasRenderingContext2D, fireLevel: number, elapsed: number) {
  ctx.save();
  ctx.translate(CAMPFIRE_X, CAMPFIRE_Y);

  // Stone ring
  const stones = 9;
  for (let i = 0; i < stones; i++) {
    const a = (i / stones) * Math.PI * 2;
    const sx = Math.cos(a) * 20;
    const sy = Math.sin(a) * 14;
    ctx.fillStyle = i % 2 === 0 ? '#717d86' : '#5b656e';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 6.5, 4.8, a, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ash / glowing embers bed
  ctx.fillStyle = fireLevel > 5 ? '#5c2414' : '#322b29';
  ctx.beginPath();
  ctx.ellipse(0, 1, 14, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crossed logs
  ctx.strokeStyle = '#5a361a';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-13, 6);
  ctx.lineTo(13, -5);
  ctx.moveTo(-12, -5);
  ctx.lineTo(13, 6);
  ctx.stroke();

  if (fireLevel > 1) {
    const intensity = Math.max(0.28, Math.min(1.15, fireLevel / 85));
    const flicker1 = Math.sin(elapsed * 13) * 2.5;
    const flicker2 = Math.cos(elapsed * 17) * 2.2;

    // Outer orange flame
    ctx.fillStyle = '#ff6d00';
    ctx.beginPath();
    ctx.moveTo(-11 * intensity, 2);
    ctx.quadraticCurveTo(-12 * intensity, -14 * intensity, flicker1, -30 * intensity);
    ctx.quadraticCurveTo(12 * intensity, -14 * intensity, 11 * intensity, 2);
    ctx.closePath();
    ctx.fill();

    // Middle yellow flame
    ctx.fillStyle = '#ffab00';
    ctx.beginPath();
    ctx.moveTo(-7 * intensity, 2);
    ctx.quadraticCurveTo(-7 * intensity, -10 * intensity, flicker2 * 0.8, -22 * intensity);
    ctx.quadraticCurveTo(7 * intensity, -10 * intensity, 7 * intensity, 2);
    ctx.closePath();
    ctx.fill();

    // Inner bright core
    ctx.fillStyle = '#fff59d';
    ctx.beginPath();
    ctx.moveTo(-3.5 * intensity, 2);
    ctx.quadraticCurveTo(0, -12 * intensity, 3.5 * intensity, 2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawTree(ctx: CanvasRenderingContext2D, tree: Tree, elapsed: number) {
  ctx.save();
  ctx.translate(tree.x, tree.y);
  ctx.scale(tree.scale, tree.scale);

  const sway = Math.sin(elapsed * 1.3 + tree.swayOffset) * 2.2;

  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(6, 8, 28, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  if (tree.kind === 'pine') {
    // Trunk
    ctx.fillStyle = '#5a3821';
    ctx.fillRect(-6, -16, 12, 22);

    // Three layered pine cones
    const layers = [
      { y: -14, w: 34, h: 36, color: '#1d4d27' },
      { y: -34, w: 28, h: 32, color: '#245e30' },
      { y: -52, w: 20, h: 28, color: '#2d723b' },
    ];
    for (const layer of layers) {
      ctx.fillStyle = layer.color;
      ctx.beginPath();
      ctx.moveTo(-layer.w, layer.y);
      ctx.lineTo(sway, layer.y - layer.h);
      ctx.lineTo(layer.w, layer.y);
      ctx.closePath();
      ctx.fill();
    }
  } else if (tree.kind === 'oak') {
    ctx.fillStyle = '#684326';
    ctx.fillRect(-7, -22, 14, 28);

    ctx.fillStyle = '#265c29';
    ctx.beginPath();
    ctx.arc(-15 + sway * 0.6, -34, 20, 0, Math.PI * 2);
    ctx.arc(16 + sway * 0.6, -32, 19, 0, Math.PI * 2);
    ctx.arc(sway, -48, 23, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#367b39';
    ctx.beginPath();
    ctx.arc(-8 + sway * 0.6, -42, 14, 0, Math.PI * 2);
    ctx.arc(9 + sway * 0.6, -40, 13, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Birch
    ctx.fillStyle = '#e8e4dc';
    ctx.fillRect(-5, -26, 10, 32);
    ctx.fillStyle = '#3e3b36';
    ctx.fillRect(-5, -18, 5, 2.5);
    ctx.fillRect(0, -10, 5, 2.5);

    ctx.fillStyle = '#477a35';
    ctx.beginPath();
    ctx.arc(-10 + sway * 0.7, -38, 17, 0, Math.PI * 2);
    ctx.arc(11 + sway * 0.7, -36, 16, 0, Math.PI * 2);
    ctx.arc(sway, -52, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#689f38';
    ctx.beginPath();
    ctx.arc(-4 + sway * 0.7, -45, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, world: GameWorld) {
  const { player } = world;
  ctx.save();
  ctx.translate(player.x, player.y);

  const bob = Math.abs(Math.sin(player.walkCycle)) * 3.2;
  const legSwing = Math.sin(player.walkCycle) * 4.5;

  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 9, 13, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boots
  ctx.fillStyle = '#3d2817';
  ctx.beginPath();
  ctx.ellipse(-4.5, 6 + legSwing * 0.4, 4, 3, 0, 0, Math.PI * 2);
  ctx.ellipse(4.5, 6 - legSwing * 0.4, 4, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Backpack (behind if facing down, slight side peek)
  ctx.fillStyle = '#8b5a2b';
  ctx.beginPath();
  ctx.roundRect(-10 - player.facingX * 2, -17 - bob, 20, 14, 5);
  ctx.fill();

  // Torso / forest jacket
  ctx.fillStyle = '#2b6cb0';
  ctx.beginPath();
  ctx.roundRect(-9, -16 - bob, 18, 19, 6);
  ctx.fill();

  // Scarf / collar
  ctx.fillStyle = '#dd6b20';
  ctx.beginPath();
  ctx.roundRect(-7, -17 - bob, 14, 5, 2.5);
  ctx.fill();

  // Action arm reach
  if (player.actionTimer > 0) {
    ctx.strokeStyle = '#fbd38d';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(player.facingX * 6, -10 - bob);
    ctx.lineTo(player.facingX * 16, -6 - bob + player.facingY * 6);
    ctx.stroke();
  }

  // Head
  ctx.fillStyle = '#fbd38d';
  ctx.beginPath();
  ctx.arc(0, -25 - bob, 9.5, 0, Math.PI * 2);
  ctx.fill();

  // Warm explorer beanie
  ctx.fillStyle = '#c53030';
  ctx.beginPath();
  ctx.arc(0, -27 - bob, 9.6, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#9b2c2c';
  ctx.fillRect(-10, -28 - bob, 20, 3.5);

  // Eyes
  const eyeOx = player.facingX * 2.5;
  const eyeOy = player.facingY * 1.4;
  ctx.fillStyle = '#1a202c';
  ctx.beginPath();
  ctx.arc(-3 + eyeOx, -24 - bob + eyeOy, 1.4, 0, Math.PI * 2);
  ctx.arc(3 + eyeOx, -24 - bob + eyeOy, 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderErdoWorld(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  cam: Camera,
  nearbyAction: NearbyAction | null
) {
  drawGround(ctx, cam, world.elapsed);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // Click-to-move target marker
  if (world.player.targetX !== null && world.player.targetY !== null) {
    const pulse = 0.6 + 0.4 * Math.sin(world.elapsed * 8);
    ctx.strokeStyle = `rgba(255, 245, 157, ${0.7 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(world.player.targetX, world.player.targetY, 12, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Collect Y-sorted drawables visible in camera
  type DrawItem = { y: number; draw: () => void };
  const drawables: DrawItem[] = [];

  const inView = (x: number, y: number, pad = 90) =>
    x >= cam.x - pad &&
    x <= cam.x + cam.width + pad &&
    y >= cam.y - pad &&
    y <= cam.y + cam.height + pad;

  const nightFactor = getNightFactor(world.timeOfDay);

  for (const hole of world.dugHoles) {
    if (inView(hole.x, hole.y)) {
      drawDugHole(ctx, hole);
    }
  }

  for (const rock of world.rocks) {
    if (inView(rock.x, rock.y)) {
      drawables.push({ y: rock.y, draw: () => drawRock(ctx, rock) });
    }
  }

  for (const m of world.mountains) {
    if (inView(m.x, m.y, 130)) {
      drawables.push({ y: m.y + 8, draw: () => drawMountain(ctx, m) });
    }
  }

  for (const node of world.nodes) {
    if (inView(node.x, node.y)) {
      drawables.push({ y: node.y, draw: () => drawForageNode(ctx, node, world.elapsed) });
    }
  }

  for (const tree of world.trees) {
    if (inView(tree.x, tree.y, 110)) {
      drawables.push({ y: tree.y, draw: () => drawTree(ctx, tree, world.elapsed) });
    }
  }

  drawables.push({
    y: WORKBENCH_Y + 8,
    draw: () => drawWorkbench(ctx),
  });

  drawables.push({
    y: TENT_Y + 14,
    draw: () => drawTent(ctx, nightFactor, world.isResting),
  });

  drawables.push({
    y: CAMPFIRE_Y,
    draw: () => drawCampfire(ctx, world.fire, world.elapsed),
  });

  if (!world.isResting) {
    drawables.push({
      y: world.player.y,
      draw: () => drawPlayer(ctx, world),
    });
  }

  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) {
    item.draw();
  }

  // Particles (embers, gather sparkles)
  for (const p of world.particles) {
    const a = Math.max(0, (p.life / p.maxLife) * p.alpha);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Fireflies at dusk & night
  if (nightFactor > 0.15) {
    for (const ff of world.fireflies) {
      const fx = ff.x + Math.sin(world.elapsed * ff.speed + ff.phase) * ff.radius;
      const fy = ff.y + Math.cos(world.elapsed * ff.speed * 0.8 + ff.phase) * ff.radius * 0.7;
      if (!inView(fx, fy, 20)) continue;
      const glow = 0.35 + 0.65 * Math.max(0, Math.sin(world.elapsed * 3.2 + ff.phase));
      ctx.fillStyle = `rgba(217, 255, 115, ${glow * nightFactor})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Night / dusk darkness overlay with warm campfire & tent light
  if (nightFactor > 0.01) {
    ctx.save();
    // Draw darkness over viewport
    const fireRadius = 110 + (world.fire / 100) * 145;
    // Create radial cutout effect using composite or radial gradient around camp
    // Since we want darkness everywhere EXCEPT warm light around fire & tent,
    // we draw a big dark rectangle with evenodd path or use a radial gradient centered on fire if near,
    // OR better: use a temporary offscreen-like approach? Even simpler & super fast:
    // Use radial gradient centered at campfire when fire > 0, plus tent glow!
    ctx.fillStyle = `rgba(10, 16, 38, ${nightFactor})`;
    ctx.fillRect(cam.x, cam.y, cam.width, cam.height);

    // Warm campfire light pool
    if (world.fire > 2) {
      const flicker = Math.sin(world.elapsed * 11) * 5;
      const r = fireRadius + flicker;
      const grad = ctx.createRadialGradient(CAMPFIRE_X, CAMPFIRE_Y, 8, CAMPFIRE_X, CAMPFIRE_Y, r);
      grad.addColorStop(0, `rgba(255, 180, 80, ${0.48 * nightFactor + 0.12})`);
      grad.addColorStop(0.45, `rgba(255, 120, 30, ${0.24 * nightFactor})`);
      grad.addColorStop(1, 'rgba(255, 120, 30, 0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(CAMPFIRE_X, CAMPFIRE_Y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft tent lantern glow
    const tentGrad = ctx.createRadialGradient(TENT_X + 34, TENT_Y + 6, 4, TENT_X + 34, TENT_Y + 6, 85);
    tentGrad.addColorStop(0, `rgba(255, 200, 110, ${0.32 * nightFactor})`);
    tentGrad.addColorStop(1, 'rgba(255, 200, 110, 0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = tentGrad;
    ctx.beginPath();
    ctx.arc(TENT_X + 34, TENT_Y + 6, 85, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Interaction prompt badge near player
  if (nearbyAction && !world.isResting && world.phase === 'playing') {
    const px = world.player.x;
    const py = world.player.y - 46;
    const label = `${nearbyAction.icon} ${nearbyAction.label}`;
    ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
    const textW = ctx.measureText(label).width;
    const boxW = textW + 18;
    ctx.fillStyle = 'rgba(20, 28, 22, 0.85)';
    ctx.strokeStyle = 'rgba(255, 213, 128, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(px - boxW / 2, py - 14, boxW, 24, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff8e1';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, px, py - 2);
  }

  // Floating feedback texts
  for (const ft of world.floatingTexts) {
    const progress = 1 - ft.life / ft.maxLife;
    ctx.globalAlpha = Math.max(0, 1 - progress * 0.9);
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#111';
    ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // Camp compass pointer when player is far from camp
  const distToCamp = Math.hypot(world.player.x - CAMP_CENTER_X, world.player.y - CAMP_CENTER_Y);
  if (distToCamp > 280 && world.phase === 'playing') {
    const angle = Math.atan2(CAMP_CENTER_Y - world.player.y, CAMP_CENTER_X - world.player.x);
    const margin = 38;
    const cx = cam.width / 2 + Math.cos(angle) * (Math.min(cam.width, cam.height) / 2 - margin);
    const cy = cam.height / 2 + Math.sin(angle) * (Math.min(cam.width, cam.height) / 2 - margin);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(20, 28, 22, 0.8)';
    ctx.strokeStyle = '#ffab40';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⛺', 0, 1);
    ctx.restore();
  }
}

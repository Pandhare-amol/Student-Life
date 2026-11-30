import {
  BossState,
  CharacterId,
  FateHand,
  GameScreenState,
  Hazard,
  Particle,
  Pickup,
  Platform,
  Player,
} from './types';

export interface RenderContextData {
  width: number;
  height: number;
  viewScale: number;
  viewWidth: number;
  viewHeight: number;
  camX: number;
  camY: number;
  shakeX: number;
  shakeY: number;
  time: number;
  theme: 'school' | 'college' | 'exams' | 'career' | 'success';
  screen: GameScreenState;
  character: CharacterId;
  player: Player;
  platforms: Platform[];
  hazards: Hazard[];
  pickups: Pickup[];
  particles: Particle[];
  fateHand: FateHand;
  boss: BossState;
  isTitleDemo: boolean;
  gameOverTimer?: number;
}

/**
 * Draws a tapered, contoured anatomical limb segment with rounded joints and ink outline.
 */
function drawTaperedLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r1: number,
  r2: number,
  fill: string,
  outline = '#141414',
  lineWidth = 2.4
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.001) return;
  const nx = -dy / len;
  const ny = dx / len;
  const ang = Math.atan2(dy, dx);

  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = outline;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.arc(x1, y1, r1, ang + Math.PI / 2, ang - Math.PI / 2, false);
  ctx.lineTo(x2 + nx * r2, y2 + ny * r2);
  ctx.arc(x2, y2, r2, ang - Math.PI / 2, ang + Math.PI / 2, false);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function renderGame(ctx: CanvasRenderingContext2D, data: RenderContextData) {
  const { width, height, viewScale, viewWidth, camX, camY, shakeX, shakeY, time, theme, screen } = data;

  ctx.save();

  // 1. Natural atmospheric sky gradient per world theme
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  if (theme === 'success') {
    grad.addColorStop(0, '#c8dff2');
    grad.addColorStop(0.55, '#e8f1f8');
    grad.addColorStop(1, '#f7ebd2');
  } else if (theme === 'exams') {
    grad.addColorStop(0, '#9aa8bd');
    grad.addColorStop(0.58, '#d4c8be');
    grad.addColorStop(1, '#e6cfb8');
  } else if (theme === 'career') {
    grad.addColorStop(0, '#b5cbe0');
    grad.addColorStop(0.55, '#dce6ef');
    grad.addColorStop(1, '#eae7df');
  } else if (theme === 'college') {
    grad.addColorStop(0, '#bdd5ea');
    grad.addColorStop(0.6, '#e2edf6');
    grad.addColorStop(1, '#f0ece1');
  } else {
    grad.addColorStop(0, '#c4dcf0');
    grad.addColorStop(0.6, '#e5eff7');
    grad.addColorStop(1, '#f2eee4');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Soft natural sun / sky glow
  const sunX = width * 0.78;
  const sunY = height * 0.2;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, Math.max(width, height) * 0.34);
  if (theme === 'exams') {
    sunGrad.addColorStop(0, 'rgba(255, 224, 178, 0.55)');
    sunGrad.addColorStop(0.45, 'rgba(255, 214, 170, 0.18)');
    sunGrad.addColorStop(1, 'rgba(255, 214, 170, 0)');
  } else {
    sunGrad.addColorStop(0, 'rgba(255, 250, 232, 0.72)');
    sunGrad.addColorStop(0.4, 'rgba(255, 248, 225, 0.22)');
    sunGrad.addColorStop(1, 'rgba(255, 248, 225, 0)');
  }
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, width, height);

  // Natural layered cumulus clouds
  drawClouds(ctx, width, height, camX, time, theme);

  // Real-world multi-parallax architectural skyline, buildings & streetscape
  drawThemeParallax(ctx, width, height, camX, theme, time);

  // 2. Responsive virtual-world camera transform (uniform scaling across mobile/tablet/desktop)
  ctx.save();
  ctx.scale(viewScale, viewScale);
  ctx.translate(-camX + shakeX, -camY + shakeY);

  // Boss arena subtle boundary markers
  if (data.boss.active && !data.boss.defeated) {
    drawBossArenaGuides(ctx, data.boss, time);
  }

  // Platforms
  for (const p of data.platforms) {
    if (p.broken) continue;
    if (p.x + p.w < camX - 140 || p.x > camX + viewWidth + 140) continue;
    drawPlatform(ctx, p, time);
  }

  // Pickups
  for (const item of data.pickups) {
    if (item.collected && item.kind !== 'checkpoint') continue;
    if (item.x < camX - 100 || item.x > camX + viewWidth + 100) continue;
    drawPickup(ctx, item, time);
  }

  // Ground contact shadow projected onto nearest platform below student
  if (screen !== 'GAME_OVER') {
    drawStudentShadow(ctx, data.player, data.platforms);
  }

  // Hazards
  for (const h of data.hazards) {
    if (!h.active) continue;
    if (h.x + h.w < camX - 120 || h.x > camX + viewWidth + 120) continue;
    drawHazard(ctx, h, time);
  }

  // Dash / Streak Afterimage Ghosts
  if (screen !== 'GAME_OVER' && data.player.afterimages && data.player.afterimages.length > 0) {
    drawStudentAfterimages(ctx, data.player);
  }

  // Student character (unless Game Over spotlight takes over)
  if (screen !== 'GAME_OVER') {
    drawStudent(ctx, data.player, data.character, theme, time);
  }

  // Fate Hand (world-space or locked screen-top)
  if (data.fateHand.active && screen !== 'GAME_OVER') {
    drawFateHand(ctx, data.fateHand, camX, camY, viewWidth, time);
  }

  // Particles
  drawParticles(ctx, data.particles);

  ctx.restore(); // exit world transform

  // 2.5 Off-screen incoming Rocket threat edge alert
  if (screen === 'PLAYING') {
    for (const h of data.hazards) {
      if (!h.active || h.kind !== 'rocket') continue;
      if (h.x > camX + viewWidth - 15 && h.x < camX + viewWidth + 360) {
        const screenY = Math.max(85, Math.min(height - 95, (h.y + h.h / 2 - camY) * viewScale));
        const pulse = 0.88 + Math.sin(time * 24) * 0.12;
        ctx.save();
        ctx.translate(width - 28, screenY);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#141414';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-22, -14, 34, 28, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 13px "Space Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!>', -5, 1);
        ctx.restore();
      }
    }
  }

  // 3. Dramatic Video-Inspired Spotlight Game Over Sequence
  if (screen === 'GAME_OVER') {
    drawGameOverSpotlight(ctx, width, height, data.character, time, data.gameOverTimer ?? 2.0);
  }

  ctx.restore();
}

function drawClouds(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camX: number,
  time: number,
  theme: RenderContextData['theme']
) {
  ctx.save();
  const cloudCount = 6;
  const span = width + 360;
  for (let i = 0; i < cloudCount; i++) {
    const speed = 7 + (i % 3) * 4;
    const parallax = 0.1 + (i % 3) * 0.04;
    const rawX = ((i * 290 - camX * parallax - time * speed) % span + span) % span - 180;
    const y = 58 + (i % 3) * Math.min(72, height * 0.12) + Math.sin(time * 0.45 + i) * 4;
    const scale = 0.78 + (i % 3) * 0.24;
    const cw = 110 * scale;
    const ch = 30 * scale;

    ctx.save();
    ctx.translate(rawX, y);
    // Soft underside shadow
    ctx.fillStyle = theme === 'exams' ? 'rgba(182, 166, 158, 0.5)' : 'rgba(188, 204, 222, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cw * 0.5, ch * 0.65, cw * 0.5, ch * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fluffy sunlit cumulus puffs
    ctx.fillStyle = theme === 'exams' ? 'rgba(255, 245, 236, 0.78)' : 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.arc(cw * 0.22, ch * 0.42, ch * 0.48, 0, Math.PI * 2);
    ctx.arc(cw * 0.45, ch * 0.2, ch * 0.62, 0, Math.PI * 2);
    ctx.arc(cw * 0.68, ch * 0.32, ch * 0.52, 0, Math.PI * 2);
    ctx.arc(cw * 0.84, ch * 0.48, ch * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawWindowGrid(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cols: number,
  rows: number,
  winW: number,
  winH: number,
  gapX: number,
  gapY: number,
  glassColor: string,
  frameColor: string,
  warmLit = false,
  seed = 0
) {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = x + c * (winW + gapX);
      const wy = y + r * (winH + gapY);
      const isLit = warmLit && (r + c * 3 + seed) % 3 === 0;
      // Recessed outer frame shadow
      ctx.fillStyle = 'rgba(20, 24, 32, 0.25)';
      ctx.fillRect(wx - 1, wy - 1, winW + 2, winH + 2);
      ctx.fillStyle = isLit ? '#fde68a' : glassColor;
      ctx.fillRect(wx, wy, winW, winH);
      ctx.strokeStyle = frameColor;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(wx, wy, winW, winH);
      // Mullion cross & subtle glass sky reflection
      ctx.beginPath();
      ctx.moveTo(wx + winW * 0.5, wy);
      ctx.lineTo(wx + winW * 0.5, wy + winH);
      ctx.moveTo(wx, wy + winH * 0.5);
      ctx.lineTo(wx + winW, wy + winH * 0.5);
      ctx.stroke();
      ctx.fillStyle = isLit ? 'rgba(255, 255, 255, 0.35)' : 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.moveTo(wx + 1, wy + 1);
      ctx.lineTo(wx + winW * 0.55, wy + 1);
      ctx.lineTo(wx + 1, wy + winH * 0.6);
      ctx.closePath();
      ctx.fill();
      // Stone sill
      ctx.fillStyle = '#d6d1c7';
      ctx.fillRect(wx - 2, wy + winH, winW + 4, 2.6);
    }
  }
}

function drawRealisticTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  scale: number,
  foliageLight: string,
  foliageDark: string
) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);
  // Ground cast shadow
  ctx.fillStyle = 'rgba(30, 35, 42, 0.16)';
  ctx.beginPath();
  ctx.ellipse(2, 1, 22, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Bark-shaded trunk & V-branches
  const trunkGrad = ctx.createLinearGradient(-4, 0, 4, 0);
  trunkGrad.addColorStop(0, '#5a4232');
  trunkGrad.addColorStop(1, '#7c5d48');
  ctx.fillStyle = trunkGrad;
  ctx.fillRect(-3.8, -38, 7.6, 38);
  // Shaded foliage depth
  ctx.fillStyle = foliageDark;
  ctx.beginPath();
  ctx.arc(1, -48, 22, 0, Math.PI * 2);
  ctx.arc(-15, -40, 15, 0, Math.PI * 2);
  ctx.arc(15, -41, 16, 0, Math.PI * 2);
  ctx.fill();
  // Sunlit top-right crown
  ctx.fillStyle = foliageLight;
  ctx.beginPath();
  ctx.arc(2, -53, 18, 0, Math.PI * 2);
  ctx.arc(-11, -44, 12, 0, Math.PI * 2);
  ctx.arc(13, -46, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawThemeParallax(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camX: number,
  theme: RenderContextData['theme'],
  time: number
) {
  ctx.save();
  const baseY = height - 26;

  // --- Layer 1: Distant Rolling Hills & Atmospheric Skyline (0.12x) ---
  const farSpacing = 240;
  const farParallax = 0.12;
  const farStart = Math.floor((camX * farParallax) / farSpacing) - 1;
  const farEnd = farStart + Math.ceil(width / farSpacing) + 3;
  ctx.fillStyle = theme === 'exams' ? '#9ba1b0' : '#a8bacb';
  for (let i = farStart; i <= farEnd; i++) {
    const fx = i * farSpacing - camX * farParallax;
    const h1 = 105 + ((Math.abs(i * 37) % 5) * 28);
    const h2 = 76 + ((Math.abs(i * 53) % 4) * 26);
    ctx.fillRect(fx, baseY - h1, 102, h1);
    ctx.fillRect(fx + 108, baseY - h2, 112, h2);
    // Sunlit side edge on distant towers
    ctx.fillStyle = theme === 'exams' ? '#aeb4c2' : '#bccbd9';
    ctx.fillRect(fx + 76, baseY - h1, 26, h1);
    ctx.fillStyle = theme === 'exams' ? '#9ba1b0' : '#a8bacb';
    if (i % 3 === 0) {
      ctx.beginPath();
      ctx.arc(fx + 51, baseY - h1, 24, Math.PI, 0);
      ctx.fill();
    }
  }

  // Atmospheric distance haze strip separating far skyline from midground
  const hazeGrad = ctx.createLinearGradient(0, baseY - 120, 0, baseY);
  hazeGrad.addColorStop(0, 'rgba(235, 242, 248, 0)');
  hazeGrad.addColorStop(1, theme === 'exams' ? 'rgba(222, 206, 194, 0.45)' : 'rgba(232, 240, 246, 0.48)');
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(0, baseY - 120, width, 120);

  // Sidewalk, granite curb & sunlit asphalt road edge
  ctx.fillStyle = '#c9c4ba';
  ctx.fillRect(0, baseY, width, 10);
  ctx.fillStyle = '#9e9990';
  ctx.fillRect(0, baseY + 10, width, 3);
  ctx.fillStyle = '#525760';
  ctx.fillRect(0, baseY + 13, width, 14);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(0, baseY, width, 1.5);

  // --- Layer 2: Solid Dimensional Midground Architecture (0.26x) ---
  const spacing = 540;
  const parallax = 0.26;
  const startIdx = Math.floor((camX * parallax) / spacing) - 1;
  const endIdx = startIdx + Math.ceil(width / spacing) + 3;
  const edgeInk = 'rgba(35, 32, 30, 0.45)';
  const treeLight = theme === 'exams' ? '#657a55' : '#6c9c58';
  const treeDark = theme === 'exams' ? '#48593c' : '#4a703d';

  for (let i = startIdx; i <= endIdx; i++) {
    const sx = i * spacing - camX * parallax;

    if (theme === 'school') {
      const bx = sx + 55;
      const bw = 270;
      const bh = 138;
      // 3D shaded left return wall + solid warm red-brick main facade
      ctx.fillStyle = '#8b473b';
      ctx.fillRect(bx - 12, baseY - bh + 4, 12, bh - 4);
      const brickGrad = ctx.createLinearGradient(bx, baseY - bh, bx, baseY);
      brickGrad.addColorStop(0, '#b56352');
      brickGrad.addColorStop(1, '#984e40');
      ctx.fillStyle = brickGrad;
      ctx.strokeStyle = edgeInk;
      ctx.lineWidth = 1.4;
      ctx.fillRect(bx, baseY - bh, bw, bh);
      ctx.strokeRect(bx, baseY - bh, bw, bh);

      // Subtle brick course lines
      ctx.strokeStyle = 'rgba(70, 30, 24, 0.16)';
      ctx.lineWidth = 1;
      for (let by = baseY - bh + 16; by < baseY - 14; by += 12) {
        ctx.beginPath();
        ctx.moveTo(bx + 2, by);
        ctx.lineTo(bx + bw - 2, by);
        ctx.stroke();
      }

      // Limestone cornice & foundation plinth
      ctx.fillStyle = '#dfd9cd';
      ctx.strokeStyle = edgeInk;
      ctx.lineWidth = 1.3;
      ctx.fillRect(bx - 4, baseY - bh - 7, bw + 8, 9);
      ctx.strokeRect(bx - 4, baseY - bh - 7, bw + 8, 9);
      ctx.fillStyle = '#c8c1b4';
      ctx.fillRect(bx, baseY - 14, bw, 14);

      // Pitched slate shingle roof
      ctx.fillStyle = '#4a5360';
      ctx.beginPath();
      ctx.moveTo(bx - 10, baseY - bh - 7);
      ctx.lineTo(bx + bw / 2, baseY - bh - 56);
      ctx.lineTo(bx + bw + 10, baseY - bh - 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Brick Clock Tower & Cupola
      const tx = bx + bw / 2 - 30;
      ctx.fillStyle = '#b96958';
      ctx.fillRect(tx, baseY - bh - 74, 60, 74);
      ctx.strokeRect(tx, baseY - bh - 74, 60, 74);
      ctx.fillStyle = '#3f4752';
      ctx.beginPath();
      ctx.moveTo(tx - 6, baseY - bh - 74);
      ctx.lineTo(tx + 30, baseY - bh - 106);
      ctx.lineTo(tx + 66, baseY - bh - 74);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fffdf5';
      ctx.strokeStyle = '#927238';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tx + 30, baseY - bh - 44, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#262626';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(tx + 30, baseY - bh - 44);
      ctx.lineTo(tx + 30, baseY - bh - 53);
      ctx.moveTo(tx + 30, baseY - bh - 44);
      ctx.lineTo(tx + 37, baseY - bh - 42);
      ctx.stroke();

      drawWindowGrid(ctx, bx + 16, baseY - bh + 18, 3, 2, 22, 30, 10, 14, '#5a7890', '#e8e4dc');
      drawWindowGrid(ctx, bx + bw - 102, baseY - bh + 18, 3, 2, 22, 30, 10, 14, '#5a7890', '#e8e4dc');

      // Portico & solid oak double doors
      ctx.fillStyle = '#e5dfd4';
      ctx.strokeStyle = edgeInk;
      ctx.lineWidth = 1.3;
      ctx.fillRect(bx + bw / 2 - 26, baseY - 62, 52, 62);
      ctx.strokeRect(bx + bw / 2 - 26, baseY - 62, 52, 62);
      ctx.fillStyle = '#6f4b34';
      ctx.fillRect(bx + bw / 2 - 14, baseY - 42, 28, 36);
      ctx.strokeRect(bx + bw / 2 - 14, baseY - 42, 28, 36);
      ctx.fillStyle = '#cbc5b9';
      ctx.fillRect(bx + bw / 2 - 22, baseY - 6, 44, 6);

      drawRealisticTree(ctx, sx + 22, baseY, 0.95, treeLight, treeDark);
      drawRealisticTree(ctx, sx + 365, baseY, 1.05, treeLight, treeDark);
      ctx.strokeStyle = '#3b4048';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx + 380, baseY - 16);
      ctx.lineTo(sx + 515, baseY - 16);
      for (let p = sx + 388; p <= sx + 510; p += 14) {
        ctx.moveTo(p, baseY);
        ctx.lineTo(p, baseY - 20);
      }
      ctx.stroke();
    } else if (theme === 'college') {
      const bx = sx + 55;
      const bw = 285;
      const bh = 136;
      ctx.fillStyle = '#b9ad97';
      ctx.fillRect(bx - 12, baseY - bh + 4, 12, bh - 4);
      ctx.fillStyle = '#dad0bc';
      ctx.strokeStyle = edgeInk;
      ctx.lineWidth = 1.4;
      ctx.fillRect(bx, baseY - bh, bw, bh);
      ctx.strokeRect(bx, baseY - bh, bw, bh);

      // Verdigris copper dome
      const domeGrad = ctx.createLinearGradient(bx + bw / 2 - 42, baseY - bh - 55, bx + bw / 2 + 42, baseY - bh - 18);
      domeGrad.addColorStop(0, '#4f7f73');
      domeGrad.addColorStop(0.7, '#6ea396');
      domeGrad.addColorStop(1, '#588a7d');
      ctx.fillStyle = domeGrad;
      ctx.beginPath();
      ctx.arc(bx + bw / 2, baseY - bh - 18, 42, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dfd7c6';
      ctx.fillRect(bx + bw / 2 - 46, baseY - bh - 18, 92, 18);
      ctx.strokeRect(bx + bw / 2 - 46, baseY - bh - 18, 92, 18);

      ctx.fillStyle = '#e5decb';
      ctx.beginPath();
      ctx.moveTo(bx + 54, baseY - bh + 2);
      ctx.lineTo(bx + bw / 2, baseY - bh - 34);
      ctx.lineTo(bx + bw - 54, baseY - bh + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 4 shaded sandstone columns
      for (let c = 0; c < 4; c++) {
        const cx = bx + 72 + c * 44;
        const colGrad = ctx.createLinearGradient(cx, 0, cx + 13, 0);
        colGrad.addColorStop(0, '#cfc6b4');
        colGrad.addColorStop(0.6, '#f2ece0');
        colGrad.addColorStop(1, '#bfb5a2');
        ctx.fillStyle = colGrad;
        ctx.fillRect(cx, baseY - bh + 6, 13, bh - 16);
        ctx.strokeRect(cx, baseY - bh + 6, 13, bh - 16);
      }
      ctx.fillStyle = '#c4baa8';
      ctx.fillRect(bx + 58, baseY - 10, bw - 116, 10);
      ctx.strokeRect(bx + 58, baseY - 10, bw - 116, 10);

      drawWindowGrid(ctx, bx + 14, baseY - bh + 22, 2, 2, 18, 28, 8, 14, '#5a768c', '#e6dfd1');
      drawWindowGrid(ctx, bx + bw - 60, baseY - bh + 22, 2, 2, 18, 28, 8, 14, '#5a768c', '#e6dfd1');

      drawRealisticTree(ctx, sx + 22, baseY, 1.0, treeLight, treeDark);
      drawRealisticTree(ctx, sx + 382, baseY, 0.9, treeLight, treeDark);
      ctx.fillStyle = '#383c42';
      ctx.fillRect(sx + 445, baseY - 62, 3, 62);
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(sx + 446.5, baseY - 65, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (theme === 'exams') {
      const bx = sx + 50;
      const bw = 275;
      const bh = 165;
      ctx.fillStyle = '#5c5452';
      ctx.fillRect(bx - 12, baseY - bh + 4, 12, bh - 4);
      ctx.fillStyle = '#796f6b';
      ctx.strokeStyle = edgeInk;
      ctx.lineWidth = 1.4;
      ctx.fillRect(bx, baseY - bh, bw, bh);
      ctx.strokeRect(bx, baseY - bh, bw, bh);

      ctx.fillStyle = '#a89f97';
      ctx.fillRect(bx - 5, baseY - bh - 10, bw + 10, 10);
      ctx.strokeRect(bx - 5, baseY - bh - 10, bw + 10, 10);

      drawWindowGrid(ctx, bx + 20, baseY - bh + 20, 6, 3, 28, 34, 12, 12, '#4a5564', '#9e958d', true, i);

      const lampX = sx + 395;
      ctx.fillStyle = '#2d3138';
      ctx.fillRect(lampX - 2, baseY - 72, 4, 72);
      const glow = ctx.createRadialGradient(lampX, baseY - 74, 2, lampX, baseY - 74, 38);
      glow.addColorStop(0, 'rgba(253, 224, 136, 0.85)');
      glow.addColorStop(1, 'rgba(253, 224, 136, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lampX, baseY - 74, 38, 0, Math.PI * 2);
      ctx.fill();

      drawRealisticTree(ctx, sx + 455, baseY, 1.0, treeLight, treeDark);
    } else if (theme === 'career') {
      const gx = sx + 45;
      const gw = 112;
      const gh = 228;
      // Glass tower shaded left face + steel curtain-wall front
      ctx.fillStyle = '#48637a';
      ctx.fillRect(gx - 10, baseY - gh + 6, 10, gh - 6);
      const glassGrad = ctx.createLinearGradient(gx, baseY - gh, gx + gw, baseY);
      glassGrad.addColorStop(0, '#6a8fab');
      glassGrad.addColorStop(0.5, '#7ba2bf');
      glassGrad.addColorStop(1, '#587893');
      ctx.fillStyle = glassGrad;
      ctx.strokeStyle = edgeInk;
      ctx.lineWidth = 1.4;
      ctx.fillRect(gx, baseY - gh, gw, gh);
      ctx.strokeRect(gx, baseY - gh, gw, gh);
      ctx.fillStyle = '#536e85';
      ctx.fillRect(gx + 18, baseY - gh - 24, gw - 36, 24);
      ctx.strokeRect(gx + 18, baseY - gh - 24, gw - 36, 24);
      ctx.beginPath();
      ctx.moveTo(gx + gw / 2, baseY - gh - 24);
      ctx.lineTo(gx + gw / 2, baseY - gh - 56);
      ctx.stroke();
      if (Math.sin(time * 3 + i) > 0) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(gx + gw / 2, baseY - gh - 56, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.beginPath();
      ctx.moveTo(gx + 8, baseY - gh + 8);
      ctx.lineTo(gx + 46, baseY - gh + 8);
      ctx.lineTo(gx + 96, baseY - 24);
      ctx.lineTo(gx + 58, baseY - 24);
      ctx.closePath();
      ctx.fill();
      drawWindowGrid(ctx, gx + 10, baseY - gh + 14, 4, 6, 18, 24, 6, 10, '#8fb4ce', 'rgba(30, 42, 54, 0.45)');

      const ox = sx + 178;
      const ow = 148;
      const oh = 160;
      ctx.fillStyle = '#7e5344';
      ctx.fillRect(ox - 10, baseY - oh + 4, 10, oh - 4);
      ctx.fillStyle = '#9c6b58';
      ctx.fillRect(ox, baseY - oh, ow, oh);
      ctx.strokeRect(ox, baseY - oh, ow, oh);
      ctx.fillStyle = '#d4cbc0';
      ctx.fillRect(ox - 3, baseY - oh - 8, ow + 6, 8);
      ctx.strokeRect(ox - 3, baseY - oh - 8, ow + 6, 8);
      drawWindowGrid(ctx, ox + 14, baseY - oh + 14, 4, 4, 22, 24, 10, 10, '#6d8da5', '#dfd7cc');
      ctx.fillStyle = '#0891b2';
      ctx.fillRect(ox + 10, baseY - 34, ow - 20, 10);
      ctx.strokeRect(ox + 10, baseY - 34, ow - 20, 10);
      ctx.strokeRect(ox + 26, baseY - oh - 22, 24, 14);
      ctx.fillStyle = '#7d5b42';
      ctx.fillRect(ox + 24, baseY - oh - 42, 28, 22);
      ctx.strokeRect(ox + 24, baseY - oh - 42, 28, 22);

      drawRealisticTree(ctx, sx + 375, baseY, 0.95, treeLight, treeDark);
      drawRealisticTree(ctx, sx + 455, baseY, 0.85, treeLight, treeDark);
    } else {
      const tx = sx + 55;
      ctx.fillStyle = '#5f7e97';
      ctx.fillRect(tx - 10, baseY - 201, 10, 201);
      ctx.fillStyle = '#7ba1be';
      ctx.strokeStyle = edgeInk;
      ctx.lineWidth = 1.4;
      ctx.fillRect(tx, baseY - 205, 118, 205);
      ctx.strokeRect(tx, baseY - 205, 118, 205);
      drawWindowGrid(ctx, tx + 12, baseY - 190, 4, 5, 18, 26, 7, 10, '#b0d2e8', 'rgba(35, 48, 62, 0.45)');

      const ax = sx + 205;
      ctx.fillStyle = '#dcd4c4';
      ctx.fillRect(ax, baseY - 122, 130, 122);
      ctx.strokeRect(ax, baseY - 122, 130, 122);
      ctx.fillStyle = '#c8dae8';
      ctx.beginPath();
      ctx.arc(ax + 65, baseY - 48, 32, Math.PI, 0);
      ctx.lineTo(ax + 97, baseY);
      ctx.lineTo(ax + 33, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      drawRealisticTree(ctx, sx + 390, baseY, 1.05, treeLight, treeDark);
      drawRealisticTree(ctx, sx + 468, baseY, 0.92, treeLight, treeDark);
    }
  }
  ctx.restore();
}

function drawBossArenaGuides(ctx: CanvasRenderingContext2D, boss: BossState, time: number) {
  ctx.save();
  ctx.strokeStyle = 'rgba(20, 20, 20, 0.25)';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(boss.arenaX + 10, 40);
  ctx.lineTo(boss.arenaX + 10, 415);
  ctx.moveTo(boss.arenaX + boss.arenaWidth - 10, 40);
  ctx.lineTo(boss.arenaX + boss.arenaWidth - 10, 415);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(20, 20, 20, 0.24)';
  ctx.font = '700 13px "Space Mono", monospace';
  ctx.textAlign = 'center';
  const pulse = 0.7 + Math.sin(time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillText('BOSS CHALLENGE ZONE', boss.arenaX + boss.arenaWidth / 2, 105);
  ctx.restore();
}

function drawPlatform(ctx: CanvasRenderingContext2D, p: Platform, time: number) {
  ctx.save();

  let offsetX = 0;
  let offsetY = 0;
  if (p.triggered) {
    const intensity = (p.crackLevel ?? 1) >= 3 ? 5 : 3;
    offsetX = Math.sin(time * 65) * intensity;
    offsetY = Math.cos(time * 55) * (intensity * 0.5);
  }

  const x = p.x + offsetX;
  const y = p.y + offsetY;

  if (p.kind === 'brick') {
    // Terracotta brick wall with limestone coping ledge
    const wallGrad = ctx.createLinearGradient(x, y, x, y + p.h);
    wallGrad.addColorStop(0, '#9a4f3f');
    wallGrad.addColorStop(1, '#75382c');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(x, y, p.w, p.h);

    const bw = 46;
    const bh = 26;
    for (let row = 0; row * bh < p.h; row++) {
      const ry = y + row * bh;
      const rh = Math.min(bh, y + p.h - ry);
      const stagger = (row % 2) * (bw / 2);
      for (let col = -1; col * bw + stagger < p.w; col++) {
        const bx = Math.max(x, x + col * bw + stagger);
        const bwActual = Math.min(x + p.w, x + (col + 1) * bw + stagger) - bx;
        if (bwActual <= 4) continue;
        const tone = (row * 5 + col * 3) % 3;
        ctx.fillStyle = tone === 0 ? '#a85745' : tone === 1 ? '#8f4637' : '#9b4f3e';
        ctx.fillRect(bx + 1.5, ry + 1.5, bwActual - 3, rh - 3);

        // Mortar recessed bevel
        ctx.fillStyle = 'rgba(222, 206, 190, 0.34)';
        ctx.fillRect(bx, ry, bwActual, 1.5);
        ctx.fillStyle = 'rgba(54, 24, 18, 0.38)';
        ctx.fillRect(bx, ry + rh - 1.5, bwActual, 1.5);

        if ((row + col) % 4 === 0 && bwActual > 22 && rh > 16) {
          ctx.strokeStyle = 'rgba(42, 18, 12, 0.45)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(bx + bwActual * 0.32, ry + 2);
          ctx.lineTo(bx + bwActual * 0.42, ry + rh * 0.45);
          ctx.lineTo(bx + bwActual * 0.28, ry + rh * 0.74);
          ctx.stroke();
        }
      }
    }

    // Weathered limestone coping cap on top of brick wall
    const capGrad = ctx.createLinearGradient(x, y, x, y + 10);
    capGrad.addColorStop(0, '#dbd4c6');
    capGrad.addColorStop(1, '#b6ae9e');
    ctx.fillStyle = capGrad;
    ctx.fillRect(x - 1, y, p.w + 2, Math.min(10, p.h));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.fillRect(x - 1, y, p.w + 2, 2);

    ctx.strokeStyle = 'rgba(42, 32, 28, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x, y, p.w, p.h);
  } else if (p.kind === 'bouncy') {
    const bounceCompress = p.bounceTimer && p.bounceTimer > 0 ? Math.sin((p.bounceTimer / 0.28) * Math.PI) * 7 : 0;
    const padY = y + bounceCompress + Math.sin(time * 5) * 1.1;

    // Anchored steel baseplate
    const baseGrad = ctx.createLinearGradient(x, y + p.h - 16, x, y + p.h);
    baseGrad.addColorStop(0, '#4d5562');
    baseGrad.addColorStop(1, '#2a303a');
    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.roundRect(x + 8, y + p.h - 16, p.w - 16, 16, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 24, 30, 0.6)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Brushed steel spring coils
    const springLeft = x + 22;
    const springRight = x + p.w - 22;
    for (const sx of [springLeft, (springLeft + springRight) / 2, springRight]) {
      ctx.strokeStyle = '#6f7885';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(sx, y + p.h - 11);
      ctx.lineTo(sx - 5.5, (y + p.h - 11 + padY + 14) * 0.5);
      ctx.lineTo(sx + 5.5, padY + 15);
      ctx.stroke();

      ctx.strokeStyle = '#cfd6e0';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx - 1, y + p.h - 11);
      ctx.lineTo(sx - 6, (y + p.h - 11 + padY + 14) * 0.5);
      ctx.lineTo(sx + 4.5, padY + 15);
      ctx.stroke();
    }

    // Rubberized athletic springboard pad
    const padGrad = ctx.createLinearGradient(x, padY, x, padY + 16);
    padGrad.addColorStop(0, '#22d3ee');
    padGrad.addColorStop(0.55, '#0891b2');
    padGrad.addColorStop(1, '#0e7490');
    ctx.fillStyle = padGrad;
    ctx.beginPath();
    ctx.roundRect(x, padY, p.w, 16, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(x + 6, padY + 2, p.w - 12, 3);
    ctx.strokeStyle = 'rgba(14, 48, 58, 0.6)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Embossed upward chevrons
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + p.w / 2 - 7, padY + 10.5);
    ctx.lineTo(x + p.w / 2, padY + 5.5);
    ctx.lineTo(x + p.w / 2 + 7, padY + 10.5);
    ctx.stroke();

    if (p.label) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 11px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.label, x + p.w / 2, y + p.h - 8);
    }
  } else if (p.kind === 'goal') {
    // Stone & checkered asphalt finish podium
    const podGrad = ctx.createLinearGradient(x, y, x, y + p.h);
    podGrad.addColorStop(0, '#363c46');
    podGrad.addColorStop(1, '#1e232b');
    ctx.fillStyle = podGrad;
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, 4);
    ctx.fill();

    // Checkered finish strip inlay
    const sq = 16;
    for (let cx = 0; cx < p.w; cx += sq) {
      ctx.fillStyle = Math.floor(cx / sq) % 2 === 0 ? '#f3efe6' : '#262b33';
      ctx.fillRect(x + cx, y + 1, Math.min(sq, p.w - cx), 11);
    }
    ctx.strokeStyle = 'rgba(24, 28, 34, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x, y, p.w, p.h);
    ctx.beginPath();
    ctx.moveTo(x, y + 12);
    ctx.lineTo(x + p.w, y + 12);
    ctx.stroke();

    // Brushed aluminum flagpole + cast collar + brass finial orb
    const poleX = x + p.w - 36;
    ctx.fillStyle = '#525b68';
    ctx.fillRect(poleX - 6, y - 5, 12, 6);

    const poleGrad = ctx.createLinearGradient(poleX - 2, y, poleX + 3, y);
    poleGrad.addColorStop(0, '#e2e8f0');
    poleGrad.addColorStop(0.55, '#94a3b8');
    poleGrad.addColorStop(1, '#475569');
    ctx.fillStyle = poleGrad;
    ctx.fillRect(poleX - 2.2, y - 106, 4.4, 106);

    // Brass finial
    const finialGrad = ctx.createRadialGradient(poleX - 1.5, y - 109.5, 1, poleX, y - 108, 5.5);
    finialGrad.addColorStop(0, '#fef08a');
    finialGrad.addColorStop(0.6, '#d97706');
    finialGrad.addColorStop(1, '#78350f');
    ctx.fillStyle = finialGrad;
    ctx.beginPath();
    ctx.arc(poleX, y - 108, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Shaded woven cloth pennant waving naturally
    const wave = Math.sin(time * 6) * 5;
    const waveMid = Math.cos(time * 6) * 2.5;
    const flagGrad = ctx.createLinearGradient(poleX, y - 104, poleX + 54, y - 72);
    flagGrad.addColorStop(0, '#0ea5e9');
    flagGrad.addColorStop(0.55, '#06b6d4');
    flagGrad.addColorStop(1, '#0e7490');
    ctx.fillStyle = flagGrad;
    ctx.beginPath();
    ctx.moveTo(poleX + 2, y - 104);
    ctx.quadraticCurveTo(poleX + 28, y - 98 + waveMid, poleX + 55, y - 90 + wave);
    ctx.quadraticCurveTo(poleX + 28, y - 80 + waveMid * 0.6, poleX + 2, y - 72);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(12, 52, 66, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    if (p.label) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 17px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.label, x + p.w / 2 - 14, y + p.h / 2 + 5);
    }
  } else {
    const isShatter = p.kind === 'shatter';
    const isMoving = p.kind === 'moving';

    if (isMoving) {
      ctx.save();
      ctx.strokeStyle = 'rgba(55, 65, 81, 0.25)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.8;
      if (p.moveAxis === 'x') {
        const range = p.moveRange ?? 60;
        ctx.beginPath();
        ctx.moveTo(p.originX - range, p.originY + p.h / 2);
        ctx.lineTo(p.originX + p.w + range, p.originY + p.h / 2);
        ctx.stroke();
      } else {
        const range = p.moveRange ?? 60;
        ctx.beginPath();
        ctx.moveTo(p.originX + p.w / 2, p.originY - range);
        ctx.lineTo(p.originX + p.w / 2, p.originY + p.h + range);
        ctx.stroke();
      }
      ctx.restore();
    }

    const crackLvl = p.crackLevel ?? 0;

    // Platform slab material gradient
    const slabGrad = ctx.createLinearGradient(x, y, x, y + p.h);
    if (isMoving) {
      // Brushed steel girder deck
      slabGrad.addColorStop(0, '#e3e7ed');
      slabGrad.addColorStop(0.55, '#c8d0dc');
      slabGrad.addColorStop(1, '#9aa5b4');
    } else if (isShatter) {
      // Fractured sandstone / weathered asphalt
      if (p.triggered || crackLvl >= 2) {
        slabGrad.addColorStop(0, '#c8baa8');
        slabGrad.addColorStop(1, '#988977');
      } else {
        slabGrad.addColorStop(0, '#b5a693');
        slabGrad.addColorStop(1, '#847666');
      }
    } else {
      // Carved concrete / limestone campus walkway slab
      if (crackLvl >= 2) {
        slabGrad.addColorStop(0, '#b9b4aa');
        slabGrad.addColorStop(1, '#8a857c');
      } else {
        slabGrad.addColorStop(0, '#9f9b93');
        slabGrad.addColorStop(1, '#6f6c66');
      }
    }

    ctx.fillStyle = slabGrad;
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, 4);
    ctx.fill();

    // Top sunlight highlight edge & underside shadow bevel
    ctx.fillStyle = isMoving ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 250, 240, 0.34)';
    ctx.fillRect(x + 2, y + 1.5, p.w - 4, 5);
    ctx.fillStyle = 'rgba(25, 24, 22, 0.28)';
    ctx.fillRect(x + 2, y + p.h - 6, p.w - 4, 4.5);

    // Subtle rivet bolts on steel moving platforms
    if (isMoving && p.w >= 48) {
      ctx.fillStyle = 'rgba(65, 75, 90, 0.45)';
      ctx.beginPath();
      ctx.arc(x + 10, y + 9, 2.2, 0, Math.PI * 2);
      ctx.arc(x + p.w - 10, y + 9, 2.2, 0, Math.PI * 2);
      ctx.arc(x + 10, y + p.h - 9, 2.2, 0, Math.PI * 2);
      ctx.arc(x + p.w - 10, y + p.h - 9, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle natural contour edge
    ctx.strokeStyle = crackLvl >= 3 ? '#dc2626' : isMoving ? 'rgba(55, 65, 81, 0.65)' : 'rgba(38, 34, 30, 0.62)';
    ctx.lineWidth = crackLvl >= 3 ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, 4);
    ctx.stroke();

    // Surface weathering cracks with depth shadow
    const crackCount = isShatter || crackLvl >= 2 ? 4 : crackLvl === 1 ? 2 : 1;
    for (let c = 1; c <= crackCount; c++) {
      const cx = x + (p.w / (crackCount + 1)) * c;
      ctx.strokeStyle = 'rgba(35, 30, 25, 0.48)';
      ctx.lineWidth = crackLvl >= 2 ? 1.8 : 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, y + 2);
      ctx.lineTo(cx - 4, y + 14);
      ctx.lineTo(cx + 3, y + 25);
      if (isShatter || crackLvl >= 2) {
        ctx.lineTo(cx - 3, y + p.h - 3);
      }
      ctx.stroke();
    }

    if (p.label) {
      const fontSize = Math.min(24, Math.max(14, Math.floor((p.w - 22) / (p.label.length * 0.62))));
      ctx.font = `800 ${fontSize}px "Bricolage Grotesque", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (isMoving) {
        ctx.fillStyle = '#1e293b';
        ctx.fillText(p.label, x + p.w / 2, y + p.h / 2 + 1);
      } else {
        ctx.fillStyle = 'rgba(20, 18, 16, 0.45)';
        ctx.fillText(p.label, x + p.w / 2 + 1, y + p.h / 2 + 2.5);
        ctx.fillStyle = '#f7f5f0';
        ctx.fillText(p.label, x + p.w / 2, y + p.h / 2 + 1);
      }
    }

    // Active stress fracture highlight when cracking
    if (crackLvl >= 1 || p.triggered) {
      ctx.save();
      ctx.strokeStyle = crackLvl >= 2 || p.triggered ? 'rgba(255, 244, 214, 0.88)' : 'rgba(255, 255, 255, 0.52)';
      ctx.lineWidth = crackLvl >= 3 ? 2.4 : 1.6;
      const fractures = crackLvl >= 2 ? 4 : 2;
      for (let f = 1; f <= fractures; f++) {
        const fx = x + (p.w / (fractures + 1)) * f;
        ctx.beginPath();
        ctx.moveTo(fx - 5, y + 1);
        ctx.lineTo(fx + 4, y + p.h * 0.36);
        ctx.lineTo(fx - 6, y + p.h * 0.68);
        ctx.lineTo(fx + 2, y + p.h - 1);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawPickup(ctx: CanvasRenderingContext2D, item: Pickup, time: number) {
  ctx.save();
  const bob = item.kind === 'checkpoint' ? 0 : Math.sin(time * 4.5 + item.bobPhase) * 5;
  const x = item.x;
  const y = item.y + bob;

  if (item.kind === 'coin') {
    const spinScale = 0.72 + Math.abs(Math.cos(time * 3.8 + item.bobPhase)) * 0.28;
    ctx.translate(x, y);
    ctx.scale(spinScale, 1);

    // Brushed gold/brass academic merit coin
    const rimGrad = ctx.createRadialGradient(-3, -4, 1, 0, 0, item.r);
    rimGrad.addColorStop(0, '#fef08a');
    rimGrad.addColorStop(0.55, '#eab308');
    rimGrad.addColorStop(1, '#a16207');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(0, 0, item.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(92, 56, 8, 0.75)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const innerGrad = ctx.createLinearGradient(-6, -6, 6, 6);
    innerGrad.addColorStop(0, '#fde047');
    innerGrad.addColorStop(1, '#ca8a04');
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.arc(0, 0, item.r - 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(133, 77, 14, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Specular glint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.ellipse(-3.5, -4, 3, 1.5, -0.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#713f12';
    ctx.font = '800 11px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', 0, 0.8);
  } else if (item.kind === 'coffee') {
    // Warm ceramic mug / kulhad filled with chai/coffee
    const mugGrad = ctx.createLinearGradient(x - 11, y, x + 11, y);
    mugGrad.addColorStop(0, '#f7f3eb');
    mugGrad.addColorStop(0.65, '#e8dfd1');
    mugGrad.addColorStop(1, '#c7baa8');
    ctx.fillStyle = mugGrad;
    ctx.strokeStyle = 'rgba(62, 46, 36, 0.7)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - 11, y - 8);
    ctx.lineTo(x + 11, y - 8);
    ctx.lineTo(x + 8, y + 12);
    ctx.quadraticCurveTo(x, y + 14.5, x - 8, y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ceramic handle
    ctx.strokeStyle = '#d6cab9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x + 10.5, y + 1.5, 4.8, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(62, 46, 36, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Rich masala chai / espresso surface inside rim
    ctx.fillStyle = '#8b5a2b';
    ctx.beginPath();
    ctx.ellipse(x, y - 8, 10.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(62, 46, 36, 0.65)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Soft rising steam wisps
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1.6;
    for (let s = -1; s <= 1; s += 2) {
      ctx.beginPath();
      const sy = y - 13 - ((time * 16) % 8);
      ctx.moveTo(x + s * 4, sy);
      ctx.quadraticCurveTo(x + s * 7, sy - 5, x + s * 3, sy - 10);
      ctx.stroke();
    }
  } else if (item.kind === 'checkpoint') {
    // Concrete socket plinth at base
    ctx.fillStyle = '#8c8980';
    ctx.fillRect(x - 7, y - 6, 14, 6);
    ctx.strokeStyle = 'rgba(40, 38, 35, 0.6)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x - 7, y - 6, 14, 6);

    // Brushed steel pole
    const poleGrad = ctx.createLinearGradient(x - 2, y, x + 2, y);
    poleGrad.addColorStop(0, '#e2e8f0');
    poleGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = poleGrad;
    ctx.fillRect(x - 1.8, y - 58, 3.6, 54);

    // Brass cap
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.arc(x, y - 59, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Shaded fabric pennant
    const wave = item.collected ? Math.sin(time * 7) * 3 : 0;
    const flagGrad = ctx.createLinearGradient(x, y - 58, x + 32, y - 35);
    if (item.collected) {
      flagGrad.addColorStop(0, '#0ea5e9');
      flagGrad.addColorStop(1, '#0369a1');
    } else {
      flagGrad.addColorStop(0, '#e5e0d5');
      flagGrad.addColorStop(1, '#b8b1a3');
    }
    ctx.fillStyle = flagGrad;
    ctx.beginPath();
    ctx.moveTo(x + 1.5, y - 58);
    ctx.quadraticCurveTo(x + 16, y - 53 + wave * 0.5, x + 33, y - 47 + wave);
    ctx.quadraticCurveTo(x + 16, y - 40 + wave * 0.4, x + 1.5, y - 35);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = item.collected ? 'rgba(12, 74, 110, 0.65)' : 'rgba(65, 60, 52, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.fillStyle = '#27272a';
    ctx.font = '700 9px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(item.collected ? 'SAVED' : 'SAVE', x + 15, y - 64);
  } else if (item.kind === 'boss_page') {
    // Ruled notebook sheet with soft glow ring
    ctx.strokeStyle = 'rgba(14, 165, 233, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x, y, 24 + Math.sin(time * 6) * 3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#fdfbf5';
    ctx.strokeStyle = 'rgba(55, 65, 81, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.fillRect(x - 15, y - 19, 30, 38);
    ctx.strokeRect(x - 15, y - 19, 30, 38);

    // Red margin & pale blue ruled lines
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 9, y - 19);
    ctx.lineTo(x - 9, y + 19);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)';
    for (let ly = -11; ly <= 12; ly += 6) {
      ctx.beginPath();
      ctx.moveTo(x - 13, y + ly);
      ctx.lineTo(x + 12, y + ly);
      ctx.stroke();
    }

    if (item.label) {
      ctx.fillStyle = '#1e293b';
      ctx.font = '700 10px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(item.label, x, y - 26);
    }
  }

  ctx.restore();
}

function drawHazard(ctx: CanvasRenderingContext2D, h: Hazard, time: number) {
  ctx.save();
  const cx = h.x + h.w / 2;
  const cy = h.y + h.h / 2;
  ctx.translate(cx, cy);

  if (h.kind === 'paper_plane') {
    const dir = h.vx >= 0 ? 1 : -1;
    const wobble = Math.sin(time * 8 + h.phase) * 0.08;
    ctx.scale(dir, 1);
    ctx.rotate(wobble);

    // Subtle airflow wake behind folded paper plane
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.32)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(-24, -4);
    ctx.lineTo(-46, -4);
    ctx.moveTo(-22, 4);
    ctx.lineTo(-40, 4);
    ctx.stroke();
    ctx.setLineDash([]);

    // Top wing (lit notebook paper)
    ctx.fillStyle = '#fbfaf6';
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-20, -11);
    ctx.lineTo(-12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lower folded wing (shaded interior crease)
    ctx.fillStyle = '#e2dfd5';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-20, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ruled blue line detail on wing
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-14, -5);
    ctx.lineTo(8, -2);
    ctx.stroke();
  } else if (h.kind === 'book_stack') {
    const hop = Math.abs(Math.sin(time * 6 + h.phase)) * 3;
    ctx.translate(0, -hop);
    // Realistic stacked hardcover textbooks (crimson, navy, forest green) with ivory pages
    const covers = ['#8c2f39', '#25416e', '#2d6a4f'];
    const spines = ['#6e222b', '#1b3154', '#1f4d39'];
    for (let i = 0; i < 3; i++) {
      const bw = h.w - i * 3;
      const by = h.h / 2 - (i + 1) * 15;
      // Hardcover jacket
      ctx.fillStyle = covers[i % covers.length];
      ctx.beginPath();
      ctx.roundRect(-bw / 2, by, bw, 14, 2);
      ctx.fill();
      // Left spine binding & gold ribbon band
      ctx.fillStyle = spines[i % spines.length];
      ctx.fillRect(-bw / 2, by, 7, 14);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(-bw / 2 + 2, by + 3, 3, 8);
      // Cream paper fore-edge visible along right & center slot
      ctx.fillStyle = '#f5f0e1';
      ctx.fillRect(-bw / 2 + 8, by + 2.5, bw - 10, 9);
      // Page lines
      ctx.strokeStyle = 'rgba(120, 108, 90, 0.35)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-bw / 2 + 9, by + 5.5);
      ctx.lineTo(bw / 2 - 3, by + 5.5);
      ctx.moveTo(-bw / 2 + 9, by + 8.5);
      ctx.lineTo(bw / 2 - 3, by + 8.5);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(30, 25, 22, 0.6)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-bw / 2, by, bw, 14);
    }

    // Subtle stomp target glint above stompable stack
    if (h.stompable && !h.lethal) {
      const arrowBob = Math.sin(time * 7 + h.phase) * 2.5;
      ctx.strokeStyle = '#0891b2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-5, -31 + arrowBob);
      ctx.lineTo(0, -26 + arrowBob);
      ctx.lineTo(5, -31 + arrowBob);
      ctx.stroke();
    }
  } else if (h.kind === 'alarm_clock') {
    const tilt = Math.sin(time * 18 + h.phase) * 0.14;
    ctx.rotate(tilt);

    // Brushed brass twin bells
    const bellGrad = ctx.createRadialGradient(-14, -14, 1, -13, -13, 6);
    bellGrad.addColorStop(0, '#fef08a');
    bellGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = bellGrad;
    ctx.strokeStyle = 'rgba(69, 39, 12, 0.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(-13, -13, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(13, -13, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Brushed brass outer casing
    const caseGrad = ctx.createLinearGradient(-17, -15, 17, 19);
    caseGrad.addColorStop(0, '#f59e0b');
    caseGrad.addColorStop(1, '#92400e');
    ctx.fillStyle = caseGrad;
    ctx.beginPath();
    ctx.arc(0, 2, 17.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cream enamel clock dial
    ctx.fillStyle = '#fcfaf2';
    ctx.beginPath();
    ctx.arc(0, 2, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 32, 24, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Clock hands
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(0, -8);
    ctx.moveTo(0, 2);
    ctx.lineTo(8, 5);
    ctx.stroke();
  } else if (h.kind === 'distraction') {
    const bob = Math.sin(time * 5 + h.phase) * 3;
    ctx.translate(0, bob);
    // Matte charcoal smartphone chassis + glowing notification screen
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-h.w / 2, -h.h / 2, h.w, h.h, 7);
    ctx.fill();
    ctx.stroke();

    const screenGrad = ctx.createLinearGradient(-h.w / 2, -h.h / 2, h.w / 2, h.h / 2);
    screenGrad.addColorStop(0, '#3b82f6');
    screenGrad.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = screenGrad;
    ctx.beginPath();
    ctx.roundRect(-h.w / 2 + 3, -h.h / 2 + 3, h.w - 6, h.h - 6, 5);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 10px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(h.label ?? 'SCROLL', 0, 0.5);
  } else if (h.kind === 'rejection_stamp') {
    // Crisp manila card stamped in crimson ink
    ctx.fillStyle = '#fbf7ee';
    ctx.strokeStyle = 'rgba(185, 28, 28, 0.8)';
    ctx.lineWidth = 2;
    ctx.fillRect(-h.w / 2, -h.h / 2, h.w, h.h);
    ctx.strokeRect(-h.w / 2, -h.h / 2, h.w, h.h);
    ctx.strokeStyle = 'rgba(185, 28, 28, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-h.w / 2 + 3, -h.h / 2 + 3, h.w - 6, h.h - 6);
    ctx.fillStyle = '#b91c1c';
    ctx.font = '800 12px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(h.label ?? 'REJECT', 0, 1);
  } else if (h.kind === 'deadline_blade') {
    ctx.rotate(time * 7);
    // Brushed steel circular saw blade with metallic sheen
    const bladeGrad = ctx.createRadialGradient(-4, -4, 3, 0, 0, 23);
    bladeGrad.addColorStop(0, '#cbd5e1');
    bladeGrad.addColorStop(0.6, '#64748b');
    bladeGrad.addColorStop(1, '#334155');
    ctx.fillStyle = bladeGrad;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const teeth = 8;
    for (let i = 0; i < teeth * 2; i++) {
      const ang = (i * Math.PI) / teeth;
      const r = i % 2 === 0 ? 23 : 14;
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (h.kind === 'falling_grade') {
    // Ruled paper test sheet with red ink mark
    ctx.fillStyle = '#fcfaf4';
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.fillRect(-h.w / 2, -h.h / 2, h.w, h.h);
    ctx.strokeRect(-h.w / 2, -h.h / 2, h.w, h.h);

    ctx.strokeStyle = 'rgba(59, 130, 246, 0.35)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-h.w / 2 + 4, -h.h / 2 + 8);
    ctx.lineTo(h.w / 2 - 4, -h.h / 2 + 8);
    ctx.moveTo(-h.w / 2 + 4, h.h / 2 - 8);
    ctx.lineTo(h.w / 2 - 4, h.h / 2 - 8);
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.font = '800 22px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(h.label ?? 'F-', 0, 2);
  } else if (h.kind === 'rocket') {
    const dir = h.vx <= 0 ? -1 : 1;
    if (h.telegraphTimer && h.telegraphTimer > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(220, 38, 38, ${0.45 + Math.sin(time * 24) * 0.35})`;
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(dir * 520, 0);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = 'rgba(69, 10, 10, 0.75)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(dir * 32, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 16px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', dir * 32, 1);
      ctx.restore();
    } else {
      ctx.scale(dir === -1 ? 1 : -1, 1);
      // Exhaust flame
      const flameLen = 14 + Math.sin(time * 42) * 5;
      const flameGrad = ctx.createLinearGradient(22, 0, 22 + flameLen, 0);
      flameGrad.addColorStop(0, '#fef08a');
      flameGrad.addColorStop(0.5, '#f97316');
      flameGrad.addColorStop(1, '#dc2626');
      ctx.fillStyle = flameGrad;
      ctx.beginPath();
      ctx.moveTo(22, -6);
      ctx.lineTo(22 + flameLen, 0);
      ctx.lineTo(22, 6);
      ctx.closePath();
      ctx.fill();

      // Tail fins
      ctx.fillStyle = '#b91c1c';
      ctx.strokeStyle = 'rgba(30, 27, 24, 0.65)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(14, -10);
      ctx.lineTo(24, -16);
      ctx.lineTo(22, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(14, 10);
      ctx.lineTo(24, 16);
      ctx.lineTo(22, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Brushed aluminum rocket cylinder + nose cone pointing left
      const bodyGrad = ctx.createLinearGradient(0, -11, 0, 11);
      bodyGrad.addColorStop(0, '#f8fafc');
      bodyGrad.addColorStop(0.45, '#e2e8f0');
      bodyGrad.addColorStop(1, '#94a3b8');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.quadraticCurveTo(-16, -11, -4, -11);
      ctx.lineTo(20, -11);
      ctx.lineTo(20, 11);
      ctx.lineTo(-4, 11);
      ctx.quadraticCurveTo(-16, 11, -26, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crimson nose cone
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.quadraticCurveTo(-18, -9, -10, -10);
      ctx.lineTo(-10, 10);
      ctx.quadraticCurveTo(-18, 9, -26, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1e293b';
      ctx.font = '800 8px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('DUE', 6, 0.5);
    }
  } else if (h.kind === 'clock_trap') {
    const r = Math.min(h.w, h.h) * 0.48;
    // Outer brass/crimson alarm bells
    ctx.fillStyle = '#b91c1c';
    ctx.strokeStyle = 'rgba(40, 20, 20, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-r * 0.72, -r * 0.75, 8, Math.PI * 0.75, Math.PI * 1.9);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r * 0.72, -r * 0.75, 8, Math.PI * 1.1, Math.PI * 0.25);
    ctx.fill();
    ctx.stroke();

    // Brushed brass outer bezel + enamel clock face
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fcfaf2';
    ctx.beginPath();
    ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ticks
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.4;
    for (let t = 0; t < 12; t++) {
      const ta = (t * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ta) * (r - 5), Math.sin(ta) * (r - 5));
      ctx.lineTo(Math.cos(ta) * (r - 2), Math.sin(ta) * (r - 2));
      ctx.stroke();
    }

    // Short hour hand
    const ang = h.angle ?? 0;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(ang * 0.25) * (r * 0.45), Math.sin(ang * 0.25) * (r * 0.45));
    ctx.stroke();

    // Sweeping lethal blade minute hand (38px reach matching engine.ts)
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = 'rgba(69, 10, 10, 0.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(38, 0);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Center brass pin
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (h.kind === 'pencil') {
    // Realistic #2 cedar yellow pencil with pink eraser & aluminum ferrule
    const bodyGrad = ctx.createLinearGradient(-6, 0, 6, 0);
    bodyGrad.addColorStop(0, '#fbbf24');
    bodyGrad.addColorStop(0.55, '#f59e0b');
    bodyGrad.addColorStop(1, '#d97706');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = 'rgba(69, 39, 12, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-6, -16, 12, 24);
    ctx.strokeRect(-6, -16, 12, 24);

    // Pink rubber eraser
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(-5.5, -26, 11, 5);
    ctx.strokeRect(-5.5, -26, 11, 5);
    // Brushed aluminum ferrule
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-6, -21, 12, 5);
    ctx.strokeRect(-6, -21, 12, 5);

    // Shaved cedar wood cone & graphite tip pointing down
    ctx.fillStyle = '#e7cfa8';
    ctx.beginPath();
    ctx.moveTo(-6, 8);
    ctx.lineTo(6, 8);
    ctx.lineTo(0, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.moveTo(-2.5, 16);
    ctx.lineTo(2.5, 16);
    ctx.lineTo(0, 22);
    ctx.closePath();
    ctx.fill();
  } else if (h.kind === 'paper_leak') {
    const flutter = Math.sin(time * 7 + h.phase) * 0.14;
    ctx.rotate(flutter);
    // Back offset leaked sheet
    ctx.fillStyle = '#ece6d6';
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.save();
    ctx.translate(4, 3);
    ctx.rotate(0.08);
    ctx.fillRect(-h.w / 2, -h.h / 2, h.w, h.h);
    ctx.strokeRect(-h.w / 2, -h.h / 2, h.w, h.h);
    ctx.restore();

    // Front ruled exam paper
    ctx.fillStyle = '#fdfbf5';
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.fillRect(-h.w / 2, -h.h / 2, h.w, h.h);
    ctx.strokeRect(-h.w / 2, -h.h / 2, h.w, h.h);

    // Ruled lines & simulated question text
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.32)';
    ctx.lineWidth = 0.9;
    for (let ly = -10; ly <= 12; ly += 7) {
      ctx.beginPath();
      ctx.moveTo(-h.w / 2 + 5, ly);
      ctx.lineTo(h.w / 2 - 5, ly);
      ctx.stroke();
    }
    ctx.fillStyle = '#475569';
    ctx.font = '700 7px "Space Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('Q1. EXAM', -h.w / 2 + 5, -13);

    // Silver wire staple at top-left
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-h.w / 2 + 5, -h.h / 2 + 4);
    ctx.lineTo(-h.w / 2 + 12, -h.h / 2 + 6);
    ctx.stroke();

    // Bold diagonal crimson PAPER LEAK stamp
    ctx.save();
    ctx.rotate(-0.22);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.12)';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.6;
    ctx.fillRect(-22, -7, 44, 15);
    ctx.strokeRect(-22, -7, 44, 15);
    ctx.fillStyle = '#b91c1c';
    ctx.font = '800 8px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LEAKED!', 0, 1);
    ctx.restore();
  } else if (h.kind === 'server_crash') {
    const jitter = Math.sin(time * 28 + h.phase) * 1.2;
    ctx.translate(jitter, Math.sin(time * 5 + h.phase) * 2.5);
    // Portal browser window chassis
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-h.w / 2, -h.h / 2, h.w, h.h, 4);
    ctx.fill();
    ctx.stroke();

    // Crimson error header bar
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.roundRect(-h.w / 2, -h.h / 2, h.w, 12, [4, 4, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 7.5px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PORTAL 503', 0, -h.h / 2 + 6.5);

    // Warning triangle + SERVER DOWN text
    ctx.fillStyle = '#dc2626';
    ctx.font = '800 9px "Space Mono", monospace';
    ctx.fillText('SERVER', 0, 1);
    ctx.fillText('DOWN', 0, 11);
  } else if (h.kind === 'fee_hike') {
    const sway = Math.sin(time * 5.5 + h.phase) * 0.06;
    ctx.rotate(sway);
    // Brass binder clip at top
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = 'rgba(69, 39, 12, 0.75)';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-8, -h.h / 2 - 4, 16, 6);
    ctx.strokeRect(-8, -h.h / 2 - 4, 16, 6);

    // Official fee notice ledger card
    ctx.fillStyle = '#fbf7ee';
    ctx.strokeStyle = 'rgba(185, 28, 28, 0.78)';
    ctx.lineWidth = 1.7;
    ctx.fillRect(-h.w / 2, -h.h / 2, h.w, h.h);
    ctx.strokeRect(-h.w / 2, -h.h / 2, h.w, h.h);

    ctx.fillStyle = '#b91c1c';
    ctx.font = '800 9px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FEE HIKE', 0, -7);
    ctx.fillStyle = '#dc2626';
    ctx.font = '800 13px "Space Mono", monospace';
    ctx.fillText('₹₹ ↑', 0, 8);
  } else if (h.kind === 'shockwave') {
    const dir = h.vx >= 0 ? 1 : -1;
    ctx.scale(dir, 1);
    const waveGrad = ctx.createLinearGradient(-18, 0, 18, 0);
    waveGrad.addColorStop(0, 'rgba(71, 85, 105, 0.72)');
    waveGrad.addColorStop(1, 'rgba(220, 38, 38, 0.85)');
    ctx.fillStyle = waveGrad;
    ctx.strokeStyle = 'rgba(153, 27, 27, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-18, 14);
    ctx.quadraticCurveTo(-8, -14, 10, -8);
    ctx.quadraticCurveTo(20, 0, 18, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-8, 8);
    ctx.quadraticCurveTo(2, -4, 10, 4);
    ctx.stroke();
  }

  ctx.restore();
}

function drawStudentShadow(
  ctx: CanvasRenderingContext2D,
  player: Player,
  platforms: Platform[]
) {
  const pxCenter = player.x + player.w / 2;
  const footY = player.y + player.h;
  let surfaceY = Infinity;

  for (const plat of platforms) {
    if (plat.broken) continue;
    if (pxCenter >= plat.x - 10 && pxCenter <= plat.x + plat.w + 10 && plat.y >= footY - 8) {
      if (plat.y < surfaceY) {
        surfaceY = plat.y;
      }
    }
  }

  if (!Number.isFinite(surfaceY)) return;
  const dist = Math.max(0, surfaceY - footY);
  if (dist > 260) return;

  const t = Math.max(0, 1 - dist / 260);
  const rx = 11 + t * 11;
  const ry = 3 + t * 2.8;

  ctx.save();
  ctx.fillStyle = `rgba(20, 20, 20, ${(0.08 + t * 0.2).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(pxCenter, surfaceY + 1.5, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStudentAfterimages(ctx: CanvasRenderingContext2D, player: Player) {
  const ghosts = player.afterimages ?? [];
  for (const g of ghosts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(0.38, g.alpha));
    ctx.translate(g.x + player.w / 2, g.y + player.h);
    ctx.scale(g.facing * g.squashX, g.squashY);

    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.roundRect(-10, -70, 20, 32, 6);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0.5, -85, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawShoe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  fill: string,
  style: 'sneaker' | 'loafer' | 'sprint' = 'sneaker'
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Sculpted sneaker / loafer silhouette with shaded upper
  const shoeGrad = ctx.createLinearGradient(-7, -5, 12, 4);
  shoeGrad.addColorStop(0, fill);
  shoeGrad.addColorStop(1, '#18181b');
  ctx.fillStyle = shoeGrad;
  ctx.strokeStyle = 'rgba(24, 24, 27, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-7, -4.5);
  ctx.quadraticCurveTo(-8.5, 0, -7, 3.6);
  ctx.lineTo(12, 3.6);
  ctx.quadraticCurveTo(14.2, -1.2, 8.2, -4.8);
  ctx.quadraticCurveTo(1.5, -6.5, -7, -4.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Vulcanized rubber sole rim
  ctx.fillStyle = '#f3f1eb';
  ctx.fillRect(-5.5, 1.4, 16, 2.1);

  if (style === 'sneaker') {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(8.6, 0.2, 3.0, -Math.PI * 0.6, Math.PI * 0.45);
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -3.5);
    ctx.lineTo(2.5, -2.5);
    ctx.moveTo(3, -3.1);
    ctx.lineTo(5.2, -2.1);
    ctx.stroke();
  } else if (style === 'sprint') {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-4, -1);
    ctx.lineTo(5, -2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#d6d3cd';
    ctx.fillRect(0.5, -3.6, 4.5, 2.2);
  }
  ctx.restore();
}

function drawHand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fill = '#d9a482',
  pose: 'open' | 'point' | 'grip' | 'shrug' = 'open'
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(42, 30, 23, 0.72)';
  ctx.lineWidth = 1.3;

  if (pose === 'point') {
    ctx.beginPath();
    ctx.roundRect(-4.0, -3.0, 7.6, 6.6, 2.8);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-3.2, 0.3, 2.1, 1.6, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-0.5, -10.2, 3.1, 8.2, 1.5);
    ctx.fill();
    ctx.stroke();
  } else if (pose === 'shrug') {
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.2, 3.2, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-4.6, -4.0, 2.8, 4.5, 1.3);
    ctx.fill();
    ctx.stroke();
    for (let f = 0; f < 3; f++) {
      ctx.beginPath();
      ctx.roundRect(1.3 + f * 1.2, -3.1 + f * 1.0, 3.8, 1.9, 0.9);
      ctx.fill();
      ctx.stroke();
    }
  } else if (pose === 'grip') {
    ctx.beginPath();
    ctx.roundRect(-4.0, -4.0, 7.8, 8.0, 3.2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-3.0, -2.2, 1.9, 1.4, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-0.8, -1.8);
    ctx.lineTo(3.3, -1.8);
    ctx.moveTo(-0.8, 0.3);
    ctx.lineTo(3.3, 0.3);
    ctx.moveTo(-0.8, 2.2);
    ctx.lineTo(3.3, 2.2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.1, 3.4, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(2.3, -2.2, 1.8, 1.3, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-0.8, 2.0);
    ctx.lineTo(0.2, 3.2);
    ctx.moveTo(1.3, 1.8);
    ctx.lineTo(2.1, 3.0);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStudent(
  ctx: CanvasRenderingContext2D,
  player: Player,
  character: CharacterId,
  _theme: RenderContextData['theme'],
  time: number
) {
  if (player.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0) {
    return;
  }

  const isMeera = character === 'meera';
  const isRohan = character === 'rohan';
  const shoeStyle: 'sneaker' | 'loafer' | 'sprint' = isMeera
    ? 'loafer'
    : isRohan
    ? 'sprint'
    : 'sneaker';

  ctx.save();
  const footX = player.x + player.w / 2;
  const footY = player.y + player.h;

  ctx.translate(footX, footY);
  ctx.scale(player.facing * player.squashX, player.squashY);

  // Flow Streak Subtle Aura when locked in (combo >= 3)
  if ((player.comboCount ?? 0) >= 3) {
    ctx.save();
    ctx.strokeStyle = `rgba(0, 229, 255, ${0.35 + Math.sin(time * 12) * 0.15})`;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.ellipse(0, -52, 27, 52, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Dash speed streaks
  if (player.dashTimer > 0) {
    ctx.save();
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 3.2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-32, -18 - i * 20);
      ctx.lineTo(-78 - i * 10, -18 - i * 20);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Fast-fall downward speed streaks
  if (player.fastFalling) {
    ctx.save();
    ctx.strokeStyle = 'rgba(20, 20, 20, 0.45)';
    ctx.lineWidth = 2.2;
    for (const sx of [-16, 0, 16]) {
      ctx.beginPath();
      ctx.moveTo(sx, -85);
      ctx.lineTo(sx, -118);
      ctx.stroke();
    }
    ctx.restore();
  }

  const speed = Math.abs(player.vx);
  const isMoving = speed > 20 && player.grounded;
  const isRunning = speed > 210 && player.grounded;
  const isLanding = (player.landTimer ?? 0) > 0 && player.grounded;
  const isWallSliding = Boolean(player.wallSliding && !player.grounded);
  const isSitting =
    (player.idleTimer ?? 0) > 4.2 &&
    player.grounded &&
    !isMoving &&
    player.expression !== 'hurt' &&
    player.expression !== 'scared' &&
    player.expression !== 'panicked';

  const phase = player.runCycle * 11;
  const breathe = player.grounded && !isMoving ? Math.sin(time * 3.2) * 1.4 : 0;
  const strideBob = isRunning
    ? Math.abs(Math.sin(phase)) * -4.6
    : isMoving
    ? Math.abs(Math.sin(phase)) * -2.2
    : 0;
  const isCrouchStance =
    (player.expression === 'nervous' ||
      player.expression === 'exhausted' ||
      player.expression === 'scared' ||
      isLanding) &&
    player.grounded &&
    !isSitting;
  const crouchDrop = isSitting ? 19 : isLanding ? 8 : isCrouchStance ? 6 : 0;
  const scaredTremble =
    player.expression === 'scared' || player.expression === 'hurt'
      ? Math.sin(time * 46) * 1.1
      : 0;

  const torsoLean = isSitting
    ? 0.08
    : isWallSliding
    ? -0.1
    : player.fastFalling
    ? 0.16
    : player.expression === 'hurt'
    ? -0.18
    : !player.grounded
    ? player.vy < 0
      ? 0.09
      : -0.06
    : isCrouchStance
    ? 0.13
    : isRunning
    ? Math.min(0.18, (speed / 350) * 0.16)
    : isMoving
    ? 0.06
    : 0;

  // Real-World Natural Human Skin & Grounded Campus Clothing Palette
  const skinFront = isMeera ? '#e0a986' : isRohan ? '#d79a72' : '#ecc19f';
  const skinBack = isMeera ? '#c98e6b' : isRohan ? '#bf805a' : '#d5a37f';
  const skinShade = isMeera ? '#bd825f' : isRohan ? '#b27550' : '#ca9672';
  const shirtColor = isMeera ? '#733544' : isRohan ? '#1e3a52' : '#434d5b';
  const shirtShade = isMeera ? '#522430' : isRohan ? '#132738' : '#2d3540';
  const shirtBackSleeve = isMeera ? '#e8e2d9' : isRohan ? '#162b3d' : '#353e4a';
  const trouserFront = isMeera ? '#272c38' : isRohan ? '#1f2937' : '#2b4162';
  const trouserBack = isMeera ? '#1d212b' : isRohan ? '#161d27' : '#1f3049';
  const backpackColor = isMeera ? '#7c4d36' : isRohan ? '#27303d' : '#44505e';
  const strapColor = isMeera ? '#5e3927' : isRohan ? '#334155' : '#334155';
  const contourColor = 'rgba(32, 26, 23, 0.72)';

  // Natural young-adult human proportions inside w=38, h=90 hitbox (head ~1:4.2 of height)
  const hipY = -43 + strideBob + breathe * 0.4 + crouchDrop;
  const shoulderY = -71 + strideBob + breathe + crouchDrop;

  // --- Compute Legs ---
  const computeLeg = (legPhase: number, isBack: boolean) => {
    const hipX = isBack ? 4.2 : -4.2;
    if (isSitting) {
      return isBack
        ? { hipX: 5, hipY, kneeX: 18, kneeY: -13, footX: 10, footY: -3, footAng: 0.1 }
        : { hipX: -4.5, hipY, kneeX: 13, kneeY: -16, footX: 21, footY: -3, footAng: -0.1 };
    }
    if (isWallSliding) {
      return isBack
        ? { hipX: 4, hipY, kneeX: 11, kneeY: -25, footX: 13, footY: -6, footAng: -0.25 }
        : { hipX: -4.5, hipY, kneeX: -2, kneeY: -21, footX: 2, footY: -4, footAng: 0.1 };
    }
    if (!player.grounded) {
      if (player.fastFalling) {
        return isBack
          ? { hipX, hipY, kneeX: -11, kneeY: -25, footX: -7, footY: -6, footAng: 0.35 }
          : { hipX, hipY, kneeX: 11, kneeY: -25, footX: 7, footY: -6, footAng: -0.35 };
      }
      if (player.vy < -90) {
        return isBack
          ? { hipX, hipY, kneeX: -10, kneeY: -23, footX: -17, footY: -6, footAng: 0.35 }
          : { hipX, hipY, kneeX: 13, kneeY: -31, footX: 8, footY: -12, footAng: -0.28 };
      } else if (Math.abs(player.vy) <= 90) {
        return isBack
          ? { hipX, hipY, kneeX: -13, kneeY: -26, footX: -20, footY: -8, footAng: 0.4 }
          : { hipX, hipY, kneeX: 14, kneeY: -25, footX: 20, footY: -7, footAng: -0.35 };
      }
      return isBack
        ? { hipX, hipY, kneeX: -8, kneeY: -22, footX: -12, footY: -4, footAng: 0.16 }
        : { hipX, hipY, kneeX: 11, kneeY: -22, footX: 13, footY: -4, footAng: -0.16 };
    }

    if (!isMoving) {
      if (isCrouchStance) {
        return isBack
          ? { hipX: 4.5, hipY, kneeX: 13.5, kneeY: -19, footX: 8.5, footY: -3.5, footAng: 0 }
          : { hipX: -4.5, hipY, kneeX: 6.5, kneeY: -19, footX: -4.5, footY: -3.5, footAng: 0 };
      }
      return isBack
        ? { hipX: 4.2, hipY, kneeX: 5.8, kneeY: -22, footX: 6.2, footY: -3.5, footAng: 0 }
        : { hipX: -4.2, hipY, kneeX: -3.8, kneeY: -22, footX: -4.8, footY: -3.5, footAng: 0 };
    }

    const strideAmp = isRunning ? 18 : 11.5;
    const liftAmp = isRunning ? 10 : 5.5;
    const s = Math.sin(legPhase);
    const c = Math.cos(legPhase);
    const strideX = s * strideAmp;
    const lift = Math.max(0, c) * liftAmp;
    const kneeX = hipX + strideX * 0.6 + (isRunning ? 5.5 : 3);
    const kneeY = hipY + 19 - lift * 0.5;
    const fx = hipX + strideX;
    const fy = -3.5 - lift;
    return { hipX, hipY, kneeX, kneeY, footX: fx, footY: fy, footAng: -s * (isRunning ? 0.32 : 0.18) };
  };

  const backLeg = computeLeg(phase + Math.PI, true);
  const frontLeg = computeLeg(phase, false);

  // --- Compute Arms ---
  const isGrippingStraps =
    !isMoving &&
    !isSitting &&
    !isWallSliding &&
    (player.expression === 'confused' ||
      player.expression === 'normal' ||
      player.expression === 'nervous' ||
      player.expression === 'scared' ||
      player.expression === 'exhausted') &&
    !player.isTalking;
  const isVictoryPose = player.expression === 'celebrating' || player.expression === 'happy';
  const isPointingSpeak = Boolean(player.isTalking) && !isMoving && !isSitting && !isVictoryPose;

  const computeArm = (armPhase: number, isBack: boolean) => {
    const shX = isBack ? 7.5 : -7.0;
    const shY = shoulderY + 4.8;

    if (isWallSliding) {
      return isBack
        ? { shX, shY, elbowX: shX + 11, elbowY: shY - 11, handX: shX + 9, handY: shY - 22 }
        : { shX, shY, elbowX: shX - 9, elbowY: shY + 8, handX: shX - 11, handY: shY + 17 };
    }

    if (isSitting) {
      return isBack
        ? { shX, shY, elbowX: shX + 8, elbowY: shY + 11, handX: shX + 9, handY: shY + 21 }
        : { shX, shY, elbowX: shX - 5, elbowY: shY + 12, handX: shX + 11, handY: shY + 20 };
    }

    if (player.expression === 'hurt') {
      return {
        shX,
        shY,
        elbowX: shX + (isBack ? 14 : -14),
        elbowY: shY - 5,
        handX: shX + (isBack ? 22 : -22),
        handY: shY - 13,
      };
    }

    if (isVictoryPose && !isMoving) {
      return isBack
        ? { shX, shY, elbowX: shX + 12, elbowY: shY - 9, handX: shX + 14, handY: shY - 24 }
        : { shX, shY, elbowX: shX - 12, elbowY: shY - 9, handX: shX - 14, handY: shY - 24 };
    }

    if (isPointingSpeak) {
      const gestureBob = Math.sin(time * 12) * 2.5;
      if (isBack) {
        return {
          shX,
          shY,
          elbowX: shX + 12,
          elbowY: shY - 2,
          handX: shX + 14,
          handY: shY - 20 + gestureBob,
        };
      }
      return {
        shX,
        shY,
        elbowX: shX - 11,
        elbowY: shY + 11,
        handX: shX + 2,
        handY: shY + 5,
      };
    }

    if (isGrippingStraps) {
      if (isBack) {
        return {
          shX,
          shY,
          elbowX: shX + 8,
          elbowY: shY + 12,
          handX: shX + 1.5,
          handY: shY + 5.5,
        };
      }
      return {
        shX,
        shY,
        elbowX: shX - 11,
        elbowY: shY + 12,
        handX: shX + 2.5,
        handY: shY + 5.5,
      };
    }

    if (player.expression === 'panicked' || player.expression === 'surprised') {
      return {
        shX,
        shY,
        elbowX: shX + (isBack ? 12 : -11),
        elbowY: shY - 9,
        handX: shX + (isBack ? 15 : -13),
        handY: shY - 22,
      };
    }

    if (!player.grounded) {
      return isBack
        ? { shX, shY, elbowX: shX + 13, elbowY: shY - 7, handX: shX + 19, handY: shY - 15 }
        : { shX, shY, elbowX: shX - 13, elbowY: shY - 5, handX: shX - 19, handY: shY - 13 };
    }

    const swingAmp = isRunning ? 14 : 8;
    const swing = Math.sin(armPhase) * swingAmp;
    const elbowX = shX + swing * 0.55 - 1.2;
    const elbowY = shY + 12;
    const handX = shX + swing + 2.5;
    const handY = shY + 22 - Math.abs(Math.sin(armPhase)) * (isRunning ? 4.5 : 2.2);
    return { shX, shY, elbowX, elbowY, handX, handY };
  };

  const backArm = computeArm(phase, true);
  const frontArm = computeArm(phase + Math.PI, false);

  // Deadline Shield cyan protective ring
  if (player.shieldActive) {
    ctx.save();
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 4]);
    ctx.beginPath();
    ctx.ellipse(0, -52, 30, 56, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Note Umbrella canopy when gliding
  if (player.gliding) {
    ctx.save();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(5, -75);
    ctx.lineTo(5, -124);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(5, -114, 29, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(5, -114, 12, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // --- 1. BACK ARM & SLEEVE ---
  drawTaperedLimb(ctx, backArm.shX, backArm.shY, backArm.elbowX, backArm.elbowY, 4.2, 3.4, shirtBackSleeve, contourColor, 1.4);
  drawTaperedLimb(ctx, backArm.elbowX, backArm.elbowY, backArm.handX, backArm.handY, 3.0, 2.3, skinBack, 'rgba(42, 30, 23, 0.7)', 1.3);
  const backHandPose = isGrippingStraps
    ? 'grip'
    : isPointingSpeak
    ? 'point'
    : 'open';
  drawHand(ctx, backArm.handX, backArm.handY, skinBack, backHandPose);

  // --- 2. BACK LEG (Full-length denim/trousers + ankle cuff + shoe) ---
  drawTaperedLimb(ctx, backLeg.hipX, backLeg.hipY, backLeg.kneeX, backLeg.kneeY, 5.8, 4.6, trouserBack, contourColor, 1.4);
  drawTaperedLimb(ctx, backLeg.kneeX, backLeg.kneeY, backLeg.footX, backLeg.footY - 2, 4.6, 3.6, trouserBack, contourColor, 1.4);
  drawShoe(ctx, backLeg.footX + 2, backLeg.footY + 0.5, backLeg.footAng, '#2b2b2b', shoeStyle);

  // --- 3. TORSO, BACKPACK & CHARACTER OUTFIT ---
  ctx.save();
  ctx.translate(scaredTremble, hipY);
  ctx.rotate(torsoLean);
  ctx.translate(0, -hipY);

  // Character-distinct backpack / satchel behind back
  const packBounce = Math.max(-3.5, Math.min(3.5, player.vy * 0.007));
  ctx.fillStyle = backpackColor;
  ctx.strokeStyle = contourColor;
  ctx.lineWidth = 1.5;
  if (isMeera) {
    ctx.fillStyle = '#f8f5ec';
    ctx.beginPath();
    ctx.roundRect(-18, shoulderY - 2 + packBounce, 7, 10, 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = backpackColor;
    ctx.beginPath();
    ctx.roundRect(-21, shoulderY + 4 + packBounce, 12, 22, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(-18, shoulderY + 10 + packBounce, 5, 2.5);
  } else if (isRohan) {
    ctx.beginPath();
    ctx.moveTo(-19, shoulderY + 4 + packBounce);
    ctx.lineTo(-8, shoulderY + 3 + packBounce);
    ctx.lineTo(-8, shoulderY + 25 + packBounce);
    ctx.lineTo(-21, shoulderY + 20 + packBounce);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-17, shoulderY + 9 + packBounce);
    ctx.lineTo(-13, shoulderY + 20 + packBounce);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.roundRect(-22, shoulderY + 3 + packBounce, 14, 25, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-22, shoulderY + 12 + packBounce);
    ctx.lineTo(-8, shoulderY + 12 + packBounce);
    ctx.stroke();
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(-20, shoulderY + 20 + packBounce, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Trousers waist / hip band
  ctx.fillStyle = trouserFront;
  ctx.strokeStyle = contourColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-10.5, hipY - 3, 21, 10, 3);
  ctx.fill();
  ctx.stroke();

  // Torso Garment per Character with directional sunlight shading
  const torsoGrad = ctx.createLinearGradient(-11, shoulderY, 12, hipY);
  torsoGrad.addColorStop(0, shirtShade);
  torsoGrad.addColorStop(0.55, shirtColor);
  torsoGrad.addColorStop(1, shirtColor);
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.moveTo(-10.5, shoulderY + 2);
  ctx.quadraticCurveTo(0, shoulderY - 2, 10.5, shoulderY + 2);
  ctx.lineTo(11.5, hipY + 2);
  ctx.quadraticCurveTo(0, hipY + 4.5, -11.5, hipY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (isMeera) {
    ctx.fillStyle = '#f8f7f4';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-4.5, shoulderY + 1.5);
    ctx.lineTo(2, shoulderY + 9.5);
    ctx.lineTo(8, shoulderY + 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(4, shoulderY + 11, 4, 3.5);
  } else if (isRohan) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-10.5, shoulderY + 11, 21, 3.8);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(2.5, shoulderY + 2, 2.4, hipY - shoulderY - 1);
  } else {
    ctx.fillStyle = skinFront;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(1.8, shoulderY + 1, 4.4, 0, Math.PI);
    ctx.fill();
    ctx.stroke();

    const stringSway = Math.max(-4, Math.min(4, -player.vx * 0.01));
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, shoulderY + 5);
    ctx.lineTo(stringSway, shoulderY + 15);
    ctx.moveTo(4, shoulderY + 5);
    ctx.lineTo(4 + stringSway, shoulderY + 14);
    ctx.stroke();
  }

  // Visible backpack / satchel straps across chest
  ctx.fillStyle = strapColor;
  ctx.strokeStyle = contourColor;
  ctx.lineWidth = 1.3;
  if (isMeera) {
    ctx.beginPath();
    ctx.moveTo(-6.5, shoulderY + 1.5);
    ctx.lineTo(9, hipY + 1.5);
    ctx.lineTo(6, hipY + 2.5);
    ctx.lineTo(-9, shoulderY + 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.roundRect(3.5, shoulderY + 1.5, 3.6, hipY - shoulderY - 1.5, 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-7.0, shoulderY + 1.5, 3.8, hipY - shoulderY - 1.5, 1.5);
    ctx.fill();
    ctx.stroke();
  }

  // --- 4. NECK & PROPORTIONAL HUMAN HEAD (Natural 1:4.2 scale) ---
  const neckY = shoulderY - 2;
  ctx.fillStyle = skinShade;
  ctx.strokeStyle = 'rgba(35, 27, 23, 0.72)';
  ctx.lineWidth = 1.3;
  ctx.fillRect(-3.4, neckY - 4, 6.8, 6.5);
  ctx.strokeRect(-3.4, neckY - 4, 6.8, 6.5);

  const headY = shoulderY - 14.5;
  const headTilt =
    player.expression === 'confused'
      ? -0.06
      : player.expression === 'hurt'
      ? -0.14
      : player.expression === 'happy' || player.expression === 'celebrating'
      ? 0.05
      : 0;

  ctx.save();
  ctx.translate(0.8, headY);
  ctx.rotate(headTilt);

  // Meera's flowing back hair behind head
  if (isMeera) {
    const hairSway = Math.max(-3.5, Math.min(3.5, -player.vx * 0.01));
    ctx.fillStyle = '#1f1815';
    ctx.beginPath();
    ctx.moveTo(-11, -2);
    ctx.quadraticCurveTo(-15 + hairSway, 11, -10 + hairSway, 17);
    ctx.lineTo(1, 15);
    ctx.quadraticCurveTo(-4, 8, -6, -2);
    ctx.closePath();
    ctx.fill();
  }

  // Sculpted Human Head (11.2 x 13.4) with directional sunlight & jaw shadow
  const headGrad = ctx.createRadialGradient(-2.5, -4, 2.5, 0, 0, 14.5);
  headGrad.addColorStop(0, '#fae0cb');
  headGrad.addColorStop(0.55, skinFront);
  headGrad.addColorStop(1, skinShade);
  ctx.fillStyle = headGrad;
  ctx.strokeStyle = 'rgba(35, 27, 23, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 11.2, 13.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle warm cheek tint
  ctx.fillStyle = 'rgba(218, 108, 92, 0.16)';
  ctx.beginPath();
  ctx.ellipse(-2.0, 3.6, 2.6, 1.5, 0, 0, Math.PI * 2);
  ctx.ellipse(9.0, 3.4, 2.0, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back Ear with inner helix detail
  ctx.fillStyle = skinFront;
  ctx.strokeStyle = 'rgba(35, 27, 23, 0.72)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(-10.8, 1.5, 2.4, 3.4, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-11.2, 0.2);
  ctx.quadraticCurveTo(-9.8, 1.4, -10.8, 2.8);
  ctx.stroke();

  // Character-Specific Natural Layered Hair & Headgear
  if (isMeera) {
    ctx.fillStyle = '#1f1815';
    ctx.beginPath();
    ctx.moveTo(-11.5, -1.5);
    ctx.quadraticCurveTo(-12.2, -14.2, 0, -14.5);
    ctx.quadraticCurveTo(12.5, -13.5, 11.5, -2.0);
    ctx.quadraticCurveTo(7.5, -7.8, 3.8, -6.8);
    ctx.quadraticCurveTo(-0.5, -8.5, -5.5, -5.2);
    ctx.quadraticCurveTo(-8.8, -6.5, -11.5, -1.5);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, -3, 9.2, Math.PI * 1.15, Math.PI * 1.72);
    ctx.stroke();

    ctx.save();
    ctx.translate(-6.5, -7.5);
    ctx.rotate(-0.35);
    ctx.fillStyle = '#0ea5e9';
    ctx.strokeStyle = 'rgba(24, 24, 27, 0.7)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-3.4, -1.5, 6.8, 3.0, 1.2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (isRohan) {
    const tailFlutter = Math.sin(time * 16) * 2.0;
    const tailDragX = Math.max(-10, Math.min(3, -player.vx * 0.025));
    const tailDragY = Math.max(-6, Math.min(6, -player.vy * 0.012));

    ctx.fillStyle = '#0ea5e9';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-10.5, -5.5);
    ctx.quadraticCurveTo(-18 + tailDragX, -8.5 + tailFlutter + tailDragY, -22 + tailDragX, -5 + tailFlutter + tailDragY);
    ctx.lineTo(-18 + tailDragX, -2 + tailFlutter + tailDragY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1a1817';
    ctx.beginPath();
    ctx.moveTo(-11.2, -2.5);
    ctx.quadraticCurveTo(-12.5, -13, -6, -13.5);
    ctx.lineTo(-2.5, -18);
    ctx.lineTo(2, -14);
    ctx.lineTo(7.8, -17);
    ctx.lineTo(8.5, -12);
    ctx.quadraticCurveTo(12.5, -10.5, 11.5, -2.5);
    ctx.quadraticCurveTo(6, -7.5, -11.2, -2.5);
    ctx.fill();

    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.moveTo(-11.2, -5.2);
    ctx.quadraticCurveTo(1, -9.2, 11.4, -5.2);
    ctx.lineTo(11.3, -2.4);
    ctx.quadraticCurveTo(1, -6.2, -11.2, -2.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#1b1715';
    ctx.beginPath();
    ctx.moveTo(-11.2, -2);
    ctx.quadraticCurveTo(-12.2, -14, -3.5, -13.8);
    ctx.lineTo(-0.5, -17);
    ctx.lineTo(2.8, -13.8);
    ctx.lineTo(6.5, -16);
    ctx.lineTo(8, -12.5);
    ctx.quadraticCurveTo(12.8, -11.8, 11.5, -2.2);
    ctx.quadraticCurveTo(8.5, -7.2, 6, -5.5);
    ctx.quadraticCurveTo(4, -9.2, 1.5, -5.8);
    ctx.quadraticCurveTo(-1, -9.4, -3.5, -6.2);
    ctx.quadraticCurveTo(-7, -8.5, -9.2, -4.5);
    ctx.quadraticCurveTo(-10.4, -6.2, -11.2, -2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0.5, -3.5, 9, Math.PI * 1.18, Math.PI * 1.72);
    ctx.stroke();
  }

  // Natural Spaced Human Eyes
  const isBlinking =
    (player.expression === 'normal' || player.expression === 'confused') &&
    time % 3.4 > 3.26 &&
    player.grounded;
  const lookShift = (player.lookDir ?? 0) * 1.1;
  const lookUp =
    Boolean(player.isTalking) ||
    player.expression === 'panicked' ||
    player.expression === 'confused' ||
    player.expression === 'surprised' ||
    player.expression === 'scared';
  const lookDownEdge = player.expression === 'nervous' || (!player.grounded && player.vy > 120);
  const pupilOffY = lookUp ? -0.8 : lookDownEdge ? 0.8 : 0;
  const pupilOffX = lookShift !== 0 ? lookShift : lookDownEdge ? 0.9 : lookUp ? 0.2 : 0.55;
  const eyeLX = 0.6;
  const eyeRX = 7.8;
  const irisColor = isMeera ? '#5c4028' : isRohan ? '#362418' : '#4a3222';

  if (player.expression === 'hurt') {
    ctx.strokeStyle = '#231b17';
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-1.5, -3.8);
    ctx.lineTo(2.4, -1.6);
    ctx.lineTo(-1.5, 0.6);
    ctx.moveTo(9.8, -3.8);
    ctx.lineTo(5.8, -1.6);
    ctx.lineTo(9.8, 0.6);
    ctx.stroke();
  } else if (isBlinking) {
    ctx.strokeStyle = '#231b17';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-1.8, -1.6);
    ctx.quadraticCurveTo(0.6, -0.7, 3.0, -1.6);
    ctx.moveTo(5.5, -1.6);
    ctx.quadraticCurveTo(7.8, -0.7, 10.0, -1.6);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(35, 27, 23, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(eyeLX, -1.8, 2.5, 2.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(eyeRX, -1.8, 2.3, 2.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const isWide = player.expression === 'panicked' || player.expression === 'surprised';
    const irisR = isWide ? 1.25 : 1.6;
    const pupilR = isWide ? 0.72 : 0.92;

    ctx.fillStyle = irisColor;
    ctx.beginPath();
    ctx.arc(eyeLX + pupilOffX, -1.8 + pupilOffY, irisR, 0, Math.PI * 2);
    ctx.arc(eyeRX + pupilOffX, -1.8 + pupilOffY, irisR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(eyeLX + pupilOffX, -1.8 + pupilOffY, pupilR, 0, Math.PI * 2);
    ctx.arc(eyeRX + pupilOffX, -1.8 + pupilOffY, pupilR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(eyeLX + pupilOffX + 0.5, -2.3 + pupilOffY, 0.55, 0, Math.PI * 2);
    ctx.arc(eyeRX + pupilOffX + 0.5, -2.3 + pupilOffY, 0.55, 0, Math.PI * 2);
    ctx.fill();

    if (player.expression === 'exhausted') {
      ctx.fillStyle = skinFront;
      ctx.strokeStyle = 'rgba(35, 27, 23, 0.7)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.rect(-2.5, -5.5, 13.5, 3.2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-2.2, -2.6);
      ctx.lineTo(2.8, -2.0);
      ctx.moveTo(5.2, -2.0);
      ctx.lineTo(10.2, -2.6);
      ctx.stroke();
    }
  }

  // Meera's signature round scholar glasses
  if (isMeera) {
    ctx.save();
    ctx.strokeStyle = '#231b17';
    ctx.lineWidth = 1.2;
    ctx.fillStyle = 'rgba(14, 165, 233, 0.08)';
    ctx.beginPath();
    ctx.arc(eyeLX, -1.8, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(eyeRX, -1.8, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(eyeLX + 3.5, -2.0);
    ctx.lineTo(eyeRX - 3.4, -2.0);
    ctx.moveTo(-8.8, -2.6);
    ctx.lineTo(eyeLX - 3.6, -2.0);
    ctx.stroke();
    ctx.restore();
  }

  // Natural Sculpted Nose Bridge
  ctx.fillStyle = skinShade;
  ctx.beginPath();
  ctx.ellipse(4.6, 2.5, 1.5, 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(35, 27, 23, 0.65)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(4.3, -0.2);
  ctx.quadraticCurveTo(6.0, 1.6, 4.8, 2.6);
  ctx.stroke();

  // Expressive Eyebrows
  ctx.strokeStyle = '#231b17';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  if (
    player.expression === 'exhausted' ||
    player.expression === 'nervous' ||
    player.expression === 'scared'
  ) {
    ctx.beginPath();
    ctx.moveTo(-1.8, -6.2);
    ctx.lineTo(3.2, -8.0);
    ctx.moveTo(5.2, -8.0);
    ctx.lineTo(10.2, -6.2);
    ctx.stroke();
  } else if (player.expression === 'surprised' || player.expression === 'panicked') {
    ctx.beginPath();
    ctx.moveTo(-1.5, -7.2);
    ctx.quadraticCurveTo(1.2, -9.6, 3.6, -7.6);
    ctx.moveTo(5.2, -7.6);
    ctx.quadraticCurveTo(7.6, -9.6, 10.0, -7.2);
    ctx.stroke();
  } else if (player.expression === 'confused') {
    ctx.beginPath();
    ctx.moveTo(-1.2, -6.8);
    ctx.quadraticCurveTo(1.2, -8.6, 3.6, -7.2);
    ctx.moveTo(5.2, -6.2);
    ctx.quadraticCurveTo(7.5, -7.2, 9.8, -6.2);
    ctx.stroke();
  } else if (player.expression === 'determined' || isRohan) {
    ctx.beginPath();
    ctx.moveTo(-1.5, -7.6);
    ctx.lineTo(3.6, -6.0);
    ctx.moveTo(5.2, -6.0);
    ctx.lineTo(10.2, -7.6);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-1.4, -7.0);
    ctx.quadraticCurveTo(1.2, -8.4, 3.6, -7.0);
    ctx.moveTo(5.2, -7.0);
    ctx.quadraticCurveTo(7.5, -8.4, 10.0, -7.0);
    ctx.stroke();
  }

  // Animated Expressive Mouth
  ctx.strokeStyle = 'rgba(42, 24, 20, 0.8)';
  ctx.lineWidth = 1.4;
  const mouthTalkCycle = Boolean(player.isTalking) ? Math.sin(time * 24) : -1;
  const mouthTalkOpen = mouthTalkCycle > -0.2;

  if (player.expression === 'exhausted') {
    ctx.fillStyle = '#3b1c1a';
    ctx.beginPath();
    ctx.ellipse(4.4, 6.8, 3.6, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (player.expression === 'panicked') {
    ctx.fillStyle = '#2b1312';
    ctx.beginPath();
    ctx.ellipse(4.4, 7.0, 3.8, mouthTalkOpen ? 3.5 : 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(1.8, 4.4, 5.2, 1.4);
  } else if (player.expression === 'hurt') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(1.0, 5.4, 7.0, 2.8, 1.2);
    ctx.fill();
    ctx.stroke();
  } else if (player.expression === 'surprised' && !mouthTalkOpen) {
    ctx.fillStyle = '#2b1312';
    ctx.beginPath();
    ctx.ellipse(4.2, 7.0, 2.1, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mouthTalkOpen) {
    const openH = 2.0 + Math.max(0, mouthTalkCycle) * 1.4;
    ctx.fillStyle = '#2b1312';
    ctx.beginPath();
    ctx.ellipse(4.4, 6.8, 3.4, openH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2.1, 4.7, 4.6, 1.1);
  } else if (player.expression === 'nervous' || player.expression === 'scared') {
    ctx.beginPath();
    ctx.moveTo(1.2, 7.3);
    ctx.quadraticCurveTo(2.8, 5.9, 4.4, 7.1);
    ctx.quadraticCurveTo(6.0, 5.9, 7.6, 7.3);
    ctx.stroke();
  } else if (player.expression === 'celebrating' || player.expression === 'happy') {
    ctx.fillStyle = '#3b1c1a';
    ctx.beginPath();
    ctx.arc(4.4, 5.4, 3.5, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(1.8, 5.5, 5.2, 1.3);
  } else if (player.expression === 'confused') {
    ctx.fillStyle = '#2b1312';
    ctx.beginPath();
    ctx.arc(4.0, 7.0, 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (player.expression === 'determined') {
    ctx.beginPath();
    ctx.moveTo(1.5, 6.8);
    ctx.lineTo(7.4, 5.8);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(4.2, 5.8, 2.7, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  // Sweat droplets on forehead when stressed or low energy
  if (
    player.energy < 42 ||
    player.expression === 'panicked' ||
    player.expression === 'exhausted' ||
    player.expression === 'nervous' ||
    player.expression === 'scared'
  ) {
    const dropShift = (time * 18) % 5;
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = 'rgba(12, 74, 110, 0.7)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-6, -7 + dropShift * 0.4);
    ctx.quadraticCurveTo(-8.2, -2.5 + dropShift * 0.4, -6, -1.6 + dropShift * 0.4);
    ctx.quadraticCurveTo(-3.8, -2.5 + dropShift * 0.4, -6, -7 + dropShift * 0.4);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore(); // exit proportional head
  ctx.restore(); // exit torso lean

  // --- 5. FRONT LEG (Full-length denim/trousers + sneaker) ---
  drawTaperedLimb(ctx, frontLeg.hipX, frontLeg.hipY, frontLeg.kneeX, frontLeg.kneeY, 6.0, 4.8, trouserFront, contourColor, 1.4);
  drawTaperedLimb(ctx, frontLeg.kneeX, frontLeg.kneeY, frontLeg.footX, frontLeg.footY - 2, 4.8, 3.8, trouserFront, contourColor, 1.4);
  drawShoe(ctx, frontLeg.footX + 2, frontLeg.footY + 0.5, frontLeg.footAng, '#1f2937', shoeStyle);

  // --- 6. FRONT SLEEVE, FOREARM & HAND ---
  const frontSleeveColor = isMeera ? '#f1ede6' : shirtColor;
  drawTaperedLimb(ctx, frontArm.shX, frontArm.shY, frontArm.elbowX, frontArm.elbowY, 4.4, 3.5, frontSleeveColor, contourColor, 1.4);
  drawTaperedLimb(ctx, frontArm.elbowX, frontArm.elbowY, frontArm.handX, frontArm.handY, 3.2, 2.4, skinFront, 'rgba(42, 30, 23, 0.7)', 1.3);
  if (isRohan) {
    ctx.fillStyle = '#0ea5e9';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.lineWidth = 1.1;
    ctx.fillRect(frontArm.handX - 3, frontArm.handY - 5, 6, 3.5);
    ctx.strokeRect(frontArm.handX - 3, frontArm.handY - 5, 6, 3.5);
  }
  const frontHandPose = isGrippingStraps
    ? 'grip'
    : isPointingSpeak
    ? 'grip'
    : 'open';
  drawHand(ctx, frontArm.handX, frontArm.handY, skinFront, frontHandPose);

  ctx.restore();

  // --- Comic Speech Bubble (elevated above oversized head) ---
  if (player.speechTimer > 0 && player.speechText) {
    ctx.save();
    const bx = player.x + player.w / 2;
    const by = player.y - 42;
    const isPanicBox =
      player.speechText.includes('JOB') ||
      player.speechText.includes('?!') ||
      player.speechText.includes('!!');

    ctx.font = isPanicBox
      ? '800 16px "Bricolage Grotesque", sans-serif'
      : '800 13px "Bricolage Grotesque", sans-serif';
    const textW = ctx.measureText(player.speechText).width;
    const bw = Math.max(isPanicBox ? 96 : 68, textW + 26);
    const bh = isPanicBox ? 36 : 30;

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = isPanicBox ? 3 : 2.5;
    ctx.beginPath();
    if (isPanicBox) {
      ctx.moveTo(bx - bw / 2 - 4, by - bh);
      ctx.lineTo(bx + bw / 2 + 4, by - bh - 2);
      ctx.lineTo(bx + bw / 2, by);
      ctx.lineTo(bx - bw / 2, by);
      ctx.closePath();
    } else {
      ctx.roundRect(bx - bw / 2, by - bh, bw, bh, 8);
    }
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(bx - 6, by - 1);
    ctx.lineTo(bx - 2, by + 12);
    ctx.lineTo(bx + 7, by - 1);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isPanicBox && player.speechText.includes('ROCKET') ? '#ef4444' : '#141414';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(player.speechText, bx, by - bh / 2);
    ctx.restore();
  } else if (player.expression === 'confused') {
    // Floating comic "? ?" matching image_8f6cad3f.png
    ctx.save();
    ctx.fillStyle = '#141414';
    ctx.font = '800 18px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    const bob = Math.sin(time * 6) * 2.5;
    ctx.save();
    ctx.translate(player.x + player.w / 2 - 10, player.y - 34 + bob);
    ctx.rotate(-0.2);
    ctx.fillText('?', 0, 0);
    ctx.restore();
    ctx.save();
    ctx.translate(player.x + player.w / 2 + 5, player.y - 39 - bob);
    ctx.rotate(0.15);
    ctx.font = '800 22px "Bricolage Grotesque", sans-serif';
    ctx.fillText('?', 0, 0);
    ctx.restore();
    ctx.restore();
  }
}

function drawRealisticFinger(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  width: number,
  angle: number,
  skinFill: string | CanvasGradient,
  outline = 'rgba(43, 30, 23, 0.72)'
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const hw = width * 0.5;
  const tipW = hw * 0.82;

  ctx.fillStyle = skinFill;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-hw, 0);
  ctx.lineTo(-tipW, len - tipW);
  ctx.arc(0, len - tipW, tipW, Math.PI, 0, true);
  ctx.lineTo(hw, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle anatomical phalanx joint creases
  ctx.strokeStyle = 'rgba(130, 74, 48, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.58, len * 0.36);
  ctx.lineTo(hw * 0.58, len * 0.36);
  ctx.moveTo(-tipW * 0.58, len * 0.68);
  ctx.lineTo(tipW * 0.58, len * 0.68);
  ctx.stroke();

  // Natural fingernail at distal tip
  ctx.fillStyle = '#fbe8dc';
  ctx.strokeStyle = 'rgba(130, 74, 48, 0.45)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.roundRect(-tipW * 0.64, len - tipW * 1.45, tipW * 1.28, tipW * 1.15, tipW * 0.48);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawFateHand(
  ctx: CanvasRenderingContext2D,
  hand: FateHand,
  camX: number,
  camY: number,
  viewWidth: number,
  time: number
) {
  ctx.save();

  const hx = hand.screenLocked ? camX + hand.x * viewWidth : hand.x;
  const hy = camY + hand.y;

  if (hand.slamState === 'telegraph') {
    ctx.save();
    ctx.fillStyle = `rgba(220, 38, 38, ${0.14 + Math.sin(time * 24) * 0.08})`;
    ctx.fillRect(hx - 48, camY, 96, 520);
    ctx.strokeStyle = '#dc2626';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2.2;
    ctx.strokeRect(hx - 48, camY, 96, 520);
    ctx.restore();
  }

  const armTop = camY - 78;
  const outline = 'rgba(38, 26, 20, 0.72)';

  // Natural real-world human skin gradient
  const skinGrad = ctx.createLinearGradient(hx - 28, hy - 28, hx + 34, hy + 34);
  skinGrad.addColorStop(0, '#f4cbb0');
  skinGrad.addColorStop(0.55, '#e2ac88');
  skinGrad.addColorStop(1, '#c78963');
  const skinShade = '#c68862';

  const drawWristWatchAndCuff = (
    cx: number,
    cy: number,
    ang: number,
    cuffW = 50,
    cuffH = 17
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);

    // Bare wrist emerging from cuff
    ctx.fillStyle = '#dfa783';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-cuffW * 0.34, cuffH * 0.25, cuffW * 0.68, 13, 4);
    ctx.fill();
    ctx.stroke();

    // Wristwatch leather strap + stainless steel bezel
    ctx.fillStyle = '#27272a';
    ctx.fillRect(-cuffW * 0.35, cuffH * 0.38, cuffW * 0.7, 6);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, cuffH * 0.52, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, cuffH * 0.52);
    ctx.lineTo(0, cuffH * 0.52 - 3);
    ctx.moveTo(0, cuffH * 0.52);
    ctx.lineTo(2.4, cuffH * 0.52);
    ctx.stroke();

    // Crisp white dress shirt cuff peeking beneath blazer
    const cuffGrad = ctx.createLinearGradient(-cuffW / 2, -cuffH / 2, cuffW / 2, cuffH / 2);
    cuffGrad.addColorStop(0, '#ffffff');
    cuffGrad.addColorStop(1, '#e2e8f0');
    ctx.fillStyle = cuffGrad;
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-cuffW / 2 + 2, -cuffH / 2 + 2, cuffW - 4, cuffH - 1, 3);
    ctx.fill();
    ctx.stroke();

    // Tailored dark navy blazer cuff edge
    const blazerCuffGrad = ctx.createLinearGradient(-cuffW / 2, -cuffH, cuffW / 2, 0);
    blazerCuffGrad.addColorStop(0, '#273549');
    blazerCuffGrad.addColorStop(1, '#111827');
    ctx.fillStyle = blazerCuffGrad;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-cuffW / 2 - 2, -cuffH / 2 - 6, cuffW + 4, cuffH - 3, 3);
    ctx.fill();
    ctx.stroke();

    // Official Authority / Govt brass seal emblem & red ribbon pin on cuff
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(cuffW * 0.14, -cuffH * 0.56, 7, 9);
    ctx.fillStyle = '#eab308';
    ctx.strokeStyle = '#713f12';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cuffW * 0.14 + 3.5, -cuffH * 0.42, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#713f12';
    ctx.beginPath();
    ctx.arc(cuffW * 0.14 + 3.5, -cuffH * 0.42, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Mother-of-pearl shirt cuff button
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(-cuffW * 0.24, 3, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  if (hand.pose === 'zigzag_happy') {
    // Organic 4-node Bezier human arm kinematics with phase-delayed elbow -> wrist -> hand follow-through
    const pElbow = time * 6.4;
    const pWrist = pElbow - 0.65;
    const pHand = pElbow - 1.2;

    const shoulderX = hx + 26;
    const shoulderY = armTop;
    const elbowX = hx - 44 + Math.sin(pElbow) * 24;
    const elbowY = hy - 122 + Math.cos(pElbow * 1.15) * 14;
    const forearmMidX = hx + 26 + Math.sin(pWrist) * 22;
    const forearmMidY = hy - 64 + Math.cos(pWrist * 1.15) * 12;
    const wristX = hx - 2 + Math.sin(pHand) * 12;
    const wristY = hy - 16 + Math.abs(Math.sin(pHand * 0.85)) * 10;

    // Smooth anatomical tailored blazer sleeve curves
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const traceBezierArm = () => {
      ctx.beginPath();
      ctx.moveTo(shoulderX, shoulderY);
      ctx.bezierCurveTo(
        shoulderX - 18,
        shoulderY + (elbowY - shoulderY) * 0.55,
        elbowX - 24,
        elbowY - 22,
        elbowX,
        elbowY
      );
      ctx.bezierCurveTo(
        elbowX + 26,
        elbowY + 24,
        forearmMidX + 24,
        forearmMidY - 18,
        forearmMidX,
        forearmMidY
      );
      ctx.bezierCurveTo(
        forearmMidX - 16,
        forearmMidY + 18,
        wristX + 10,
        wristY - 20,
        wristX,
        wristY
      );
    };

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.lineWidth = 42;
    traceBezierArm();
    ctx.stroke();

    const sleeveGrad = ctx.createLinearGradient(hx - 65, armTop, hx + 55, wristY);
    sleeveGrad.addColorStop(0, '#273549');
    sleeveGrad.addColorStop(0.55, '#1e293b');
    sleeveGrad.addColorStop(1, '#0f172a');
    ctx.strokeStyle = sleeveGrad;
    ctx.lineWidth = 38.5;
    traceBezierArm();
    ctx.stroke();

    // Subtle wool fabric drape folds at elbow & forearm bends
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(elbowX + 12, elbowY - 6);
    ctx.quadraticCurveTo(elbowX + 4, elbowY + 2, elbowX - 1, elbowY + 5);
    ctx.moveTo(elbowX + 15, elbowY + 3);
    ctx.quadraticCurveTo(elbowX + 7, elbowY + 7, elbowX + 1, elbowY + 8);
    ctx.moveTo(forearmMidX - 13, forearmMidY - 5);
    ctx.quadraticCurveTo(forearmMidX - 4, forearmMidY + 1, forearmMidX + 2, forearmMidY + 4);
    ctx.moveTo(forearmMidX - 12, forearmMidY + 4);
    ctx.quadraticCurveTo(forearmMidX - 3, forearmMidY + 7, forearmMidX + 2, forearmMidY + 8);
    ctx.stroke();
    ctx.restore();

    const cuffAng = Math.atan2(wristY - forearmMidY, wristX - forearmMidX) - Math.PI / 2;
    drawWristWatchAndCuff(wristX, wristY, cuffAng, 46, 16);

    // Real-world human palm + thumb pad + staggered fingers waving organically
    ctx.save();
    ctx.translate(wristX - 2, wristY + 18);
    ctx.rotate(Math.sin(pHand) * 0.22);

    ctx.fillStyle = skinGrad;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-17, -10);
    ctx.quadraticCurveTo(0, -14, 18, -9);
    ctx.quadraticCurveTo(22, 3, 17, 13);
    ctx.quadraticCurveTo(0, 17, -17, 12);
    ctx.quadraticCurveTo(-20, 2, -17, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(130, 74, 48, 0.45)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(4, -5);
    ctx.quadraticCurveTo(10, 3, 6, 11);
    ctx.moveTo(-11, 2);
    ctx.quadraticCurveTo(0, 5, 9, 2);
    ctx.stroke();

    drawRealisticFinger(ctx, 16, -2, 23, 11, -1.25 + Math.sin(pHand + 0.4) * 0.14, skinGrad, outline);

    const zFingers = [
      { ox: -13, ang: 0.72, len: 23, w: 8.6 },
      { ox: -5, ang: 0.42, len: 27, w: 9.2 },
      { ox: 4, ang: 0.15, len: 26, w: 9.0 },
      { ox: 12, ang: -0.08, len: 21, w: 8.0 },
    ];
    zFingers.forEach((fs, idx) => {
      const wave = Math.sin(time * 9.5 + idx * 0.72) * 0.15;
      drawRealisticFinger(ctx, fs.ox, 10, fs.len, fs.w, fs.ang + wave, skinGrad, outline);
    });
    ctx.restore();

    if (hand.bannerText) {
      ctx.fillStyle = '#dc2626';
      ctx.font = '800 20px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(hand.bannerText, wristX - 12, wristY + 74);
    }

    ctx.restore();
    return;
  }

  const isBentElbow =
    hand.pose === 'point_player' ||
    hand.pose === 'point_down' ||
    hand.pose === 'middle_joke' ||
    hand.pose === 'grab';

  if (isBentElbow) {
    const elbowSway = Math.sin(time * 3.1) * 5;
    const elbowX = hx + 54 + elbowSway;
    const elbowY = hy + 18;
    const upperX = elbowX - 6;

    const sleeveGrad = ctx.createLinearGradient(upperX - 24, armTop, elbowX + 24, hy + 15);
    sleeveGrad.addColorStop(0, '#273549');
    sleeveGrad.addColorStop(0.6, '#1e293b');
    sleeveGrad.addColorStop(1, '#0f172a');

    ctx.fillStyle = sleeveGrad;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.lineWidth = 1.8;

    ctx.beginPath();
    ctx.moveTo(upperX - 21, armTop);
    ctx.lineTo(upperX + 21, armTop);
    ctx.quadraticCurveTo(elbowX + 22, elbowY - 12, elbowX + 22, elbowY + 12);
    ctx.quadraticCurveTo(elbowX + 8, elbowY + 25, elbowX - 11, elbowY + 16);
    ctx.lineTo(hx - 2, hy + 8);
    ctx.lineTo(hx + 16, hy - 14);
    ctx.lineTo(elbowX - 14, elbowY - 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(elbowX - 8, elbowY - 4);
    ctx.quadraticCurveTo(elbowX, elbowY, elbowX + 7, elbowY + 3);
    ctx.moveTo(upperX - 10, elbowY - 38);
    ctx.quadraticCurveTo(upperX - 2, elbowY - 34, upperX + 5, elbowY - 31);
    ctx.stroke();

    drawWristWatchAndCuff(hx + 6, hy - 2, -0.62, 42, 16);
  } else {
    const sleeveGrad = ctx.createLinearGradient(hx - 26, armTop, hx + 26, hy);
    sleeveGrad.addColorStop(0, '#273549');
    sleeveGrad.addColorStop(0.6, '#1e293b');
    sleeveGrad.addColorStop(1, '#0f172a');

    ctx.fillStyle = sleeveGrad;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.lineWidth = 1.8;
    const sleeveH = Math.max(20, hy - armTop - 24);
    ctx.beginPath();
    ctx.roundRect(hx - 24, armTop, 48, sleeveH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(hx - 14, hy - 72);
    ctx.quadraticCurveTo(hx - 4, hy - 68, hx + 3, hy - 64);
    ctx.moveTo(hx + 3, hy - 48);
    ctx.quadraticCurveTo(hx + 11, hy - 51, hx + 18, hy - 55);
    ctx.stroke();

    drawWristWatchAndCuff(hx, hy - 25, 0, 54, 17);
  }

  ctx.fillStyle = skinGrad;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.8;

  if (hand.pose === 'point_go') {
    // Real-world pointing human hand with anatomical knuckles, folded fingers & fingernail
    ctx.beginPath();
    ctx.roundRect(hx - 22, hy - 14, 42, 33, 12);
    ctx.fill();
    ctx.stroke();

    // Extended pointing index finger
    drawRealisticFinger(ctx, hx + 14, hy - 6, 44, 12.5, -Math.PI / 2, skinGrad, outline);

    // Folded thumb + curled lower fingers
    ctx.fillStyle = skinShade;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(hx - 9, hy - 4, 24, 13, 6);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(hx + 3, hy + 6, 20, 12, 5.5);
    ctx.fill();
    ctx.stroke();

    if (hand.bannerText) {
      ctx.fillStyle = '#141414';
      ctx.font = '800 22px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(hand.bannerText, hx + 48, hy + 32);
    }
  } else if (hand.pose === 'point_player' || hand.pose === 'point_down') {
    ctx.save();
    ctx.translate(hx - 10, hy - 14);
    ctx.rotate(hand.pose === 'point_down' ? -0.55 : -0.78);
    ctx.beginPath();
    ctx.roundRect(-18, -16, 36, 32, 11);
    ctx.fill();
    ctx.stroke();

    drawRealisticFinger(ctx, -14, -4, 40, 11, Math.PI / 2, skinGrad, outline);

    ctx.fillStyle = skinShade;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-17, 2, 16, 9, 4.5);
    ctx.roundRect(-13, 9, 14, 8, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-4, -20, 18, 10, 5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (hand.bannerText) {
      ctx.fillStyle = '#141414';
      ctx.font = '800 19px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(hand.bannerText, hx - 30, hy - 54);
    }
  } else if (hand.pose === 'middle_joke') {
    ctx.save();
    ctx.translate(hx - 10, hy - 14);
    ctx.rotate(-0.75);
    ctx.beginPath();
    ctx.roundRect(-18, -15, 36, 31, 11);
    ctx.fill();
    ctx.stroke();

    drawRealisticFinger(ctx, -14, 0, 42, 11.2, Math.PI / 2, skinGrad, outline);

    ctx.fillStyle = skinShade;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-18, -16, 15, 10, 4.5);
    ctx.roundRect(-18, 6, 15, 10, 4.5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-8, -6, 18, 12, 5.5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (hand.bannerText) {
      ctx.fillStyle = '#141414';
      ctx.font = '800 18px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(hand.bannerText, hx - 32, hy - 56);
    }
  } else if (hand.pose === 'snap') {
    ctx.beginPath();
    ctx.roundRect(hx - 24, hy - 16, 46, 36, 12);
    ctx.fill();
    ctx.stroke();

    drawRealisticFinger(ctx, hx - 14, hy - 12, 23, 11.5, Math.PI, skinGrad, outline);
    drawRealisticFinger(ctx, hx - 12, hy - 2, 25, 11, Math.PI / 2, skinGrad, outline);

    ctx.save();
    ctx.strokeStyle = '#0891b2';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 5; i++) {
      const a = -0.9 + i * 0.42;
      ctx.beginPath();
      ctx.moveTo(hx - 40 + Math.cos(a) * 8, hy - 2 + Math.sin(a) * 8);
      ctx.lineTo(hx - 40 + Math.cos(a) * 19, hy - 2 + Math.sin(a) * 19);
      ctx.stroke();
    }
    ctx.restore();
    if (hand.bannerText) {
      ctx.fillStyle = '#141414';
      ctx.font = '800 18px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(hand.bannerText, hx - 18, hy + 42);
    }
  } else if (hand.pose === 'grab') {
    ctx.beginPath();
    ctx.roundRect(hx - 26, hy - 14, 52, 27, 11);
    ctx.fill();
    ctx.stroke();

    // Palm lines
    ctx.strokeStyle = 'rgba(130, 74, 48, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hx - 14, hy - 2);
    ctx.quadraticCurveTo(hx, hy + 2, hx + 14, hy - 3);
    ctx.stroke();

    const fingerSpecs = [
      { ox: -21, ang: 0.34, len: 22, w: 8.6 },
      { ox: -10, ang: 0.14, len: 26, w: 9.2 },
      { ox: 1, ang: 0, len: 28, w: 9.4 },
      { ox: 12, ang: -0.14, len: 25, w: 9.0 },
      { ox: 22, ang: -0.48, len: 20, w: 9.6 },
    ];
    for (let i = 0; i < fingerSpecs.length; i++) {
      const fs = fingerSpecs[i];
      const twitch = Math.sin(time * 7.5 + i * 0.6) * 0.08;
      drawRealisticFinger(ctx, hx + fs.ox, hy + 10, fs.len, fs.w, fs.ang + twitch, skinGrad, outline);
    }
    if (hand.bannerText) {
      ctx.fillStyle = '#ef4444';
      ctx.font = '800 18px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(hand.bannerText, hx, hy + 54);
    }
  } else if (hand.pose === 'thumbs_up') {
    ctx.beginPath();
    ctx.roundRect(hx - 24, hy - 16, 46, 38, 12);
    ctx.fill();
    ctx.stroke();
    drawRealisticFinger(ctx, hx - 1, hy - 14, 30, 14, Math.PI, skinGrad, outline);

    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(hx - 14, hy - 6 + k * 9);
      ctx.lineTo(hx + 6, hy - 6 + k * 9);
      ctx.stroke();
    }
    if (hand.bannerText) {
      ctx.fillStyle = '#141414';
      ctx.font = '800 20px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(hand.bannerText, hx, hy + 46);
    }
  } else {
    // Real-world Clenched Fist / Slam pose with anatomical knuckles, fingernails & folded thumb
    ctx.beginPath();
    ctx.roundRect(hx - 30, hy - 16, 60, 42, 14);
    ctx.fill();
    ctx.stroke();

    // Knuckle ridge highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(hx - 20, hy - 9);
    ctx.lineTo(hx + 20, hy - 9);
    ctx.stroke();

    // 4 curled fingers at bottom with nail edge hint
    ctx.fillStyle = skinShade;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    for (let f = 0; f < 4; f++) {
      const fh = 22 - (f === 0 || f === 3 ? 3 : 0);
      ctx.beginPath();
      ctx.roundRect(hx - 24 + f * 12, hy + 6, 12, fh, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbe8dc';
      ctx.fillRect(hx - 21 + f * 12, hy + 6 + fh - 6, 6, 3.5);
      ctx.fillStyle = skinShade;
    }

    // Folded thumb across left knuckle
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.roundRect(hx - 33, hy - 4, 23, 15, 7);
    ctx.fill();
    ctx.stroke();

    if (hand.bannerText) {
      ctx.fillStyle = hand.slamState === 'telegraph' ? '#ef4444' : '#141414';
      ctx.font = '800 18px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(hand.bannerText, hx, hy + 52);
    }
  }

  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  for (const p of particles) {
    if (!p.active) continue;
    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);

    if (p.kind === 'text' && p.text) {
      ctx.fillStyle = p.color;
      ctx.font = '800 15px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.text, 0, 0);
    } else if (p.kind === 'brick') {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 2;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.75);
      ctx.strokeRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.75);
    } else if (p.kind === 'confetti') {
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    } else if (p.kind === 'sweat') {
      ctx.fillStyle = p.color || '#00e5ff';
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.quadraticCurveTo(p.size * 0.85, 0, 0, p.size * 0.85);
      ctx.quadraticCurveTo(-p.size * 0.85, 0, 0, -p.size);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawGameOverSpotlight(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  character: CharacterId,
  time: number,
  gameOverTimer: number
) {
  ctx.save();

  const isScreamPhase = gameOverTimer >= 0.85;
  const screamPop = isScreamPhase
    ? Math.min(1, (gameOverTimer - 0.85) / 0.18)
    : 0;

  ctx.fillStyle = isScreamPhase ? 'rgba(6, 6, 6, 0.97)' : 'rgba(22, 22, 22, 0.94)';
  ctx.fillRect(0, 0, width, height);

  const cx = width * 0.5;
  const floorY = height * 0.72;
  const sceneScale = Math.max(0.7, Math.min(1.25, Math.min(width / 540, height / 520)));

  const coneGrad = ctx.createRadialGradient(
    cx,
    floorY - 25 * sceneScale,
    12,
    cx,
    floorY - 15 * sceneScale,
    210 * sceneScale
  );
  coneGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  coneGrad.addColorStop(0.55, 'rgba(220, 220, 220, 0.35)');
  coneGrad.addColorStop(1, 'rgba(12, 12, 12, 0)');

  ctx.fillStyle = isScreamPhase ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.moveTo(cx - 50 * sceneScale, 0);
  ctx.lineTo(cx + 50 * sceneScale, 0);
  ctx.lineTo(cx + 185 * sceneScale, floorY + 35 * sceneScale);
  ctx.lineTo(cx - 185 * sceneScale, floorY + 35 * sceneScale);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.ellipse(cx, floorY + 18 * sceneScale, 165 * sceneScale, 36 * sceneScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated laughing crowd mouths & squinting eyes in the darkness (matching image_cc3e8c26.png)
  if (isScreamPhase) {
    const crowdAngles = [0.15, 0.58, 1.05, 2.08, 2.54, 2.98, 3.45, 3.9, 5.45, 5.95];
    crowdAngles.forEach((ang, idx) => {
      const rx = width * 0.38;
      const ry = height * 0.34;
      const laughBounce = Math.abs(Math.sin(time * 9 + idx * 1.3)) * 6;
      const lx = cx + Math.cos(ang) * rx;
      const ly = height * 0.48 + Math.sin(ang) * ry - laughBounce;
      const scale = (0.68 + (idx % 3) * 0.24) * sceneScale;

      ctx.save();
      ctx.translate(lx, ly);
      ctx.scale(scale, scale);
      const tone = idx % 2 === 0 ? '#ffffff' : '#9ca3af';
      ctx.fillStyle = tone;
      ctx.strokeStyle = tone;
      ctx.lineWidth = 3.2;
      // Squinting laughing eyes
      ctx.beginPath();
      ctx.moveTo(-20, -8);
      ctx.lineTo(-10, -14);
      ctx.lineTo(-4, -9);
      ctx.moveTo(4, -9);
      ctx.lineTo(10, -14);
      ctx.lineTo(20, -8);
      ctx.stroke();
      // Open laughing mouth with upper/lower tooth gaps
      const jawOpen = 18 + Math.sin(time * 16 + idx) * 5;
      ctx.beginPath();
      ctx.ellipse(0, 8, 24, jawOpen * 0.65, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      // Tooth cutouts
      ctx.fillStyle = '#060606';
      for (let t = -14; t <= 10; t += 10) {
        ctx.fillRect(t, 8, 5, 5);
      }
      ctx.restore();
    });
  }

  // Defeated sitting human student inside spotlight (matching real-world skin, clothes & eyes)
  const isMeera = character === 'meera';
  const isRohan = character === 'rohan';
  const skinFront = isMeera ? '#e0a986' : isRohan ? '#d79a72' : '#ecc19f';
  const skinShade = isMeera ? '#bd825f' : isRohan ? '#b27550' : '#ca9672';
  const shirtColor = isMeera ? '#733544' : isRohan ? '#1e3a52' : '#434d5b';
  const trouserColor = isMeera ? '#272c38' : isRohan ? '#1f2937' : '#2b4162';
  const backpackColor = isMeera ? '#7c4d36' : isRohan ? '#27303d' : '#44505e';
  const strapColor = isMeera ? '#5e3927' : isRohan ? '#334155' : '#334155';
  const irisColor = isMeera ? '#5c4028' : isRohan ? '#362418' : '#4a3222';
  const outline = 'rgba(35, 27, 23, 0.72)';

  ctx.save();
  ctx.translate(cx, floorY + 14 * sceneScale);
  ctx.scale(sceneScale, sceneScale);

  const shiver = Math.sin(time * 18) * (isScreamPhase ? 1.4 : 0.7);

  // Full-length trousers matching in-game student
  drawTaperedLimb(ctx, -12, -16, -32, -4, 7.2, 5.8, trouserColor, outline, 1.5);
  drawTaperedLimb(ctx, -32, -4, -10, 6, 5.6, 4.2, trouserColor, outline, 1.5);
  drawTaperedLimb(ctx, 12, -16, 26, -12, 7.2, 5.8, trouserColor, outline, 1.5);
  drawTaperedLimb(ctx, 26, -12, 34, 4, 5.6, 4.2, trouserColor, outline, 1.5);

  // Barefoot human feet with skin shading
  ctx.fillStyle = skinFront;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(-6, 5, 6.2, 7.8, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (let t = 0; t < 5; t++) {
    ctx.beginPath();
    ctx.arc(-1.5, -1 + t * 2.5, t === 0 ? 2.1 : 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(37, 6, 9.2, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (let t = 0; t < 3; t++) {
    ctx.beginPath();
    ctx.arc(44 + t * 1.4, 4.8 + t * 0.9, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Backpack behind slumped outfit
  ctx.fillStyle = backpackColor;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-22, -46 + shiver, 44, 30, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = shirtColor;
  ctx.beginPath();
  ctx.roundRect(-17, -48 + shiver, 34, 34, 10);
  ctx.fill();
  ctx.stroke();

  // Visible backpack straps
  ctx.fillStyle = strapColor;
  ctx.lineWidth = 1.4;
  ctx.fillRect(-11, -46 + shiver, 4, 30);
  ctx.strokeRect(-11, -46 + shiver, 4, 30);
  ctx.fillRect(7, -46 + shiver, 4, 30);
  ctx.strokeRect(7, -46 + shiver, 4, 30);

  // Anatomical forearms & warm human hands
  drawTaperedLimb(ctx, -15, -42 + shiver, -24, -22, 5.2, 4.2, shirtColor, outline, 1.5);
  drawTaperedLimb(ctx, -24, -22, -21, -9, 3.6, 2.6, skinFront, outline, 1.4);
  drawHand(ctx, -20, -8, skinFront, 'grip');
  drawTaperedLimb(ctx, 15, -42 + shiver, 24, -22, 5.2, 4.2, shirtColor, outline, 1.5);
  drawTaperedLimb(ctx, 24, -22, 23, -9, 3.6, 2.6, skinFront, outline, 1.4);
  drawHand(ctx, 23, -8, skinFront, 'grip');

  // Head pops dramatically in Scream Phase
  const headScale = isScreamPhase ? 1 + screamPop * 0.92 : 1;
  ctx.save();
  ctx.translate(0, -61 + shiver - screamPop * 24);
  ctx.scale(headScale, headScale);

  if (isMeera) {
    ctx.fillStyle = '#1f1815';
    ctx.beginPath();
    ctx.roundRect(-19, -5, 38, 25, 11);
    ctx.fill();
  }

  // Ears with inner helix curve
  ctx.fillStyle = skinFront;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(-15.8, 2, 3.3, 4.6, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(15.8, 2, 3.3, 4.6, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Natural shaded human face oval
  const headGrad = ctx.createRadialGradient(-3.5, -4.5, 3, 0, 0, 19);
  headGrad.addColorStop(0, '#fae0cb');
  headGrad.addColorStop(0.55, skinFront);
  headGrad.addColorStop(1, skinShade);
  ctx.fillStyle = headGrad;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 16.2, 18.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Character natural hair & headband
  ctx.fillStyle = isMeera ? '#1f1815' : '#1b1715';
  ctx.beginPath();
  ctx.moveTo(-16, -3.5);
  ctx.quadraticCurveTo(-17, -19, -5, -18.5);
  ctx.lineTo(-1, -23);
  ctx.lineTo(3.8, -18.5);
  ctx.lineTo(9, -21.5);
  ctx.lineTo(11.5, -17);
  ctx.quadraticCurveTo(17.5, -16, 16, -3.5);
  ctx.quadraticCurveTo(11, -9.5, 6, -7.2);
  ctx.quadraticCurveTo(0, -12, -5, -7.5);
  ctx.quadraticCurveTo(-11, -10, -16, -3.5);
  ctx.fill();

  if (isRohan) {
    ctx.fillStyle = '#0ea5e9';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.3;
    ctx.fillRect(-16, -7.8, 32, 3.8);
    ctx.strokeRect(-16, -7.8, 32, 3.8);
  }

  // Worried eyebrows
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-9.5, -10);
  ctx.lineTo(-3.2, -13);
  ctx.moveTo(3.2, -13);
  ctx.lineTo(9.5, -10);
  ctx.stroke();

  // Spaced real-world human eyes with colored iris & pupil
  const sEyeL = -5.6;
  const sEyeR = 5.6;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(sEyeL, -2.5, 3.6, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(sEyeR, -2.5, 3.6, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (isScreamPhase) {
    ctx.fillStyle = irisColor;
    ctx.beginPath();
    ctx.arc(sEyeL, -2.2, 1.7, 0, Math.PI * 2);
    ctx.arc(sEyeR, -2.2, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(sEyeL, -2.2, 0.95, 0, Math.PI * 2);
    ctx.arc(sEyeR, -2.2, 1.35, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = irisColor;
    ctx.beginPath();
    ctx.arc(sEyeL + 0.6, -2.8, 2.1, 0, Math.PI * 2);
    ctx.arc(sEyeR - 0.6, -2.8, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(sEyeL + 0.6, -2.8, 1.15, 0, Math.PI * 2);
    ctx.arc(sEyeR - 0.6, -2.8, 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sEyeL + 1.3, -3.5, 0.65, 0, Math.PI * 2);
    ctx.arc(sEyeR, -3.5, 0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  // Meera's askew glasses in defeated spotlight
  if (isMeera) {
    ctx.save();
    ctx.rotate(-0.08);
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(sEyeL, -2.5, 5.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sEyeR, -2.5, 5.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Sculpted human nose bridge
  ctx.fillStyle = skinShade;
  ctx.beginPath();
  ctx.ellipse(0, 3.6, 1.8, 1.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-0.3, -0.4);
  ctx.quadraticCurveTo(1.7, 2.0, 0.3, 3.5);
  ctx.stroke();

  if (isScreamPhase) {
    ctx.fillStyle = '#1f1210';
    ctx.beginPath();
    ctx.ellipse(0, 12.2, 8.0, 9.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e07a72';
    ctx.beginPath();
    ctx.ellipse(0, 17.2, 5.2, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c85a52';
    ctx.beginPath();
    ctx.roundRect(-2.0, 3.8, 4.0, 5.2, 2.0);
    ctx.fill();
  } else {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-11, 2.5);
    ctx.quadraticCurveTo(-8.5, 6, -10, 9.5);
    ctx.moveTo(11, 2.5);
    ctx.quadraticCurveTo(8.5, 6, 10, 9.5);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, 11.2);
    ctx.quadraticCurveTo(0, 8.5, 5.5, 13);
    ctx.lineTo(2.5, 14);
    ctx.stroke();
  }

  ctx.restore(); // exit scaled head
  ctx.restore();
  ctx.restore();
}

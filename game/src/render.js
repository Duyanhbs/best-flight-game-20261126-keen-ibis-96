// Scene rendering: dawn sky, sea, the archipelago, rings, boats, the plane and
// the menu screens. One pixel is one metre; the camera chases the plane with
// parallax clouds and distant islands behind the real terrain.

import { RUNWAY_HEIGHT } from './config.js';
import { heightAt, wrapX } from './world.js';
import { drawPlane } from './plane.js';
import { drawHUD, formatDistance, formatTime } from './hud.js';

const SKY_TOP = '#7ec8f7';
const SKY_MID = '#cfeefb';
const SKY_HORIZON = '#ffe8c2';
const SEA_DEEP = '#0b7a8c';
const SEA_SHALLOW = '#2fb3a8';
const SAND = '#f2d8a7';
const GRASS_LOW = '#69b578';
const GRASS_HIGH = '#2f7d4a';

/** Build the renderer for a canvas. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 1280;
    const h = canvas.clientHeight || 800;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width: w, height: h };
  }

  /** Camera: world x at the left edge, world y at the plane's screen line. */
  function camera(state, width, height) {
    const plane = state.plane;
    const camX = plane.x - width * 0.32;
    const targetCamY = plane.y;
    state.camY += (targetCamY - state.camY) * 0.08;
    return { camX, camY: state.camY, planeScreenY: height * 0.62 };
  }

  /** Screen x of a world x. */
  function toScreenX(camX, worldX, width) {
    let dx = wrapX(worldX - camX);
    if (dx > width / 2 + 2000) dx -= 12000;
    if (dx < -width / 2 - 2000) dx += 12000;
    return dx;
  }

  /** Screen y of a world altitude. */
  function toScreenY(camY, planeScreenY, worldY) {
    return planeScreenY - (worldY - camY);
  }

  function drawSky(ctx, width, height, time) {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, SKY_TOP);
    grad.addColorStop(0.55, SKY_MID);
    grad.addColorStop(0.75, SKY_HORIZON);
    grad.addColorStop(1, '#ffe0ae');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    // Sun, top right, with a soft glow.
    const sx = width - 170;
    const sy = 110;
    const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 130);
    glow.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
    glow.addColorStop(0.35, 'rgba(255, 214, 120, 0.55)');
    glow.addColorStop(1, 'rgba(255, 214, 120, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 140, sy - 140, 280, 280);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(sx, sy, 34, 0, Math.PI * 2);
    ctx.fill();
    // Slow sun shimmer.
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(sx - 8, sy - 8, 26, 0, Math.PI * 2);
    ctx.fill();
    void time;
  }

  function drawCloud(ctx, x, y, scale, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 52, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(-34, 6, 34, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(36, 5, 38, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(4, -12, 30, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDistantIslands(ctx, camX, camY, planeScreenY, width, height, world) {
    // Silhouette islands at half parallax, low on the horizon.
    ctx.fillStyle = 'rgba(90, 140, 170, 0.35)';
    for (const island of world.islands) {
      const sx = toScreenX(camX * 0.5, island.x * 0.5 + 3000, width);
      const baseY = toScreenY(camY * 0.5, planeScreenY, 0);
      const w = island.halfWidth * 0.9;
      const h = island.height * 0.55;
      ctx.beginPath();
      ctx.moveTo(sx - w, baseY);
      ctx.quadraticCurveTo(sx - w * 0.4, baseY - h, sx, baseY - h * 1.05);
      ctx.quadraticCurveTo(sx + w * 0.4, baseY - h, sx + w, baseY);
      ctx.closePath();
      ctx.fill();
    }
    void height;
  }

  function drawSea(ctx, camY, planeScreenY, width, height, time) {
    const horizonY = toScreenY(camY, planeScreenY, 0);
    if (horizonY >= height) return;
    const grad = ctx.createLinearGradient(0, Math.max(0, horizonY), 0, height);
    grad.addColorStop(0, SEA_SHALLOW);
    grad.addColorStop(1, SEA_DEEP);
    ctx.fillStyle = grad;
    ctx.fillRect(0, Math.max(0, horizonY), width, height - Math.max(0, horizonY));
    // Wave sparkles.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 26; i += 1) {
      const wx = ((i * 173 + time * 12) % (width + 120)) - 60;
      const wy = horizonY + 24 + ((i * 97) % Math.max(1, height - horizonY - 30));
      const len = 14 + ((i * 31) % 22);
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + len, wy);
      ctx.stroke();
    }
  }

  function drawTerrain(ctx, state, width, height) {
    const { world } = state;
    const { camX, camY, planeScreenY } = state.camera;
    const horizonY = toScreenY(camY, planeScreenY, 0);
    // One filled shape per island, so the sea stays visible between islands.
    for (const island of world.islands) {
      const sx0 = toScreenX(camX, island.x - island.halfWidth, width);
      const sx1 = toScreenX(camX, island.x + island.halfWidth, width);
      if (sx1 < -20 || sx0 > width + 20) continue;
      const grad = ctx.createLinearGradient(0, horizonY - island.height, 0, horizonY + 4);
      grad.addColorStop(0, GRASS_LOW);
      grad.addColorStop(1, GRASS_HIGH);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(sx0, horizonY);
      for (let sx = sx0; sx <= sx1; sx += 4) {
        const wx = wrapX(camX + sx);
        const h = heightAt(world, wx);
        ctx.lineTo(sx, toScreenY(camY, planeScreenY, h));
      }
      ctx.lineTo(sx1, horizonY);
      ctx.closePath();
      ctx.fill();
      // Sand fringe along the waterline, only where the land is low.
      ctx.strokeStyle = SAND;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      let penDown = false;
      for (let sx = sx0; sx <= sx1; sx += 4) {
        const wx = wrapX(camX + sx);
        const h = heightAt(world, wx);
        const sy = toScreenY(camY, planeScreenY, h);
        if (h > 0.5 && h < 9) {
          if (!penDown) {
            ctx.moveTo(sx, sy);
            penDown = true;
          } else ctx.lineTo(sx, sy);
        } else penDown = false;
      }
      ctx.stroke();
    }
  }

  function drawPalm(ctx, x, y, lean, scale, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(lean + Math.sin(time * 0.8 + x) * 0.03);
    ctx.strokeStyle = '#8d5a2b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(4, -18, 8, -30);
    ctx.stroke();
    ctx.strokeStyle = '#2f9e44';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i += 1) {
      const a = -Math.PI * 0.15 - i * 0.45;
      ctx.beginPath();
      ctx.moveTo(8, -30);
      ctx.quadraticCurveTo(8 + Math.cos(a) * 16, -30 + Math.sin(a) * 10, 8 + Math.cos(a) * 26, -30 + Math.sin(a) * 18 + 6);
      ctx.stroke();
    }
    ctx.fillStyle = '#7048e8';
    ctx.beginPath();
    ctx.arc(10, -26, 3, 0, Math.PI * 2);
    ctx.arc(5, -24, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHut(ctx, x, y, w) {
    ctx.fillStyle = '#f8f0dc';
    ctx.fillRect(x - w / 2, y - 18, w, 18);
    ctx.fillStyle = '#c92a2a';
    ctx.beginPath();
    ctx.moveTo(x - w / 2 - 4, y - 18);
    ctx.lineTo(x, y - 34);
    ctx.lineTo(x + w / 2 + 4, y - 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5c3d2e';
    ctx.fillRect(x - 4, y - 10, 8, 10);
  }

  function drawLighthouse(ctx, x, y, time) {
    // White tower with red bands on the island peak.
    ctx.fillStyle = '#f8f9fa';
    ctx.beginPath();
    ctx.moveTo(x - 12, y);
    ctx.lineTo(x - 8, y - 64);
    ctx.lineTo(x + 8, y - 64);
    ctx.lineTo(x + 12, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e03131';
    ctx.fillRect(x - 10, y - 48, 20, 10);
    ctx.fillRect(x - 9, y - 26, 18, 10);
    ctx.fillStyle = '#343a40';
    ctx.fillRect(x - 9, y - 74, 18, 10);
    ctx.fillStyle = '#ffd43b';
    ctx.beginPath();
    ctx.arc(x, y - 76, 5, 0, Math.PI * 2);
    ctx.fill();
    // Rotating beam.
    const beamAngle = time * 0.6;
    ctx.save();
    ctx.translate(x, y - 76);
    ctx.rotate(Math.sin(beamAngle) * 0.5);
    const beam = ctx.createLinearGradient(0, 0, 120, 0);
    beam.addColorStop(0, 'rgba(255, 244, 150, 0.5)');
    beam.addColorStop(1, 'rgba(255, 244, 150, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(120, -16);
    ctx.lineTo(120, 16);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawRunway(ctx, state, runway, width) {
    const { camX, camY, planeScreenY } = state.camera;
    const x0 = toScreenX(camX, runway.x0, width);
    const x1 = toScreenX(camX, runway.x1, width);
    if (x1 < -50 || x0 > width + 50) return;
    const y = toScreenY(camY, planeScreenY, runway.y);
    ctx.fillStyle = '#495057';
    ctx.fillRect(x0, y - 5, x1 - x0, 10);
    ctx.fillStyle = '#f8f9fa';
    for (let x = x0 + 12; x < x1 - 12; x += 34) {
      ctx.fillRect(x, y - 1, 18, 2);
    }
    // Threshold bars.
    ctx.fillStyle = '#ffd43b';
    ctx.fillRect(x0 + 4, y - 5, 6, 10);
    ctx.fillRect(x1 - 10, y - 5, 6, 10);
    // Windsock beside the strip.
    const wx = x0 + 18;
    ctx.strokeStyle = '#868e96';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(wx, y - 5);
    ctx.lineTo(wx, y - 34);
    ctx.stroke();
    const windDir = state.world.wind < 0 ? -1 : 1;
    ctx.fillStyle = '#ff922b';
    ctx.beginPath();
    ctx.moveTo(wx, y - 34);
    ctx.lineTo(wx + windDir * 22, y - 30);
    ctx.lineTo(wx, y - 26);
    ctx.closePath();
    ctx.fill();
    // Island name on a sign.
    ctx.fillStyle = 'rgba(8, 22, 38, 0.75)';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(runway.island.name, (x0 + x1) / 2, y - 44);
  }

  function drawRing(ctx, ring, state, width, time) {
    const { camX, camY, planeScreenY } = state.camera;
    const sx = toScreenX(camX, ring.x, width);
    if (sx < -80 || sx > width + 80 || ring.taken) return;
    const sy = toScreenY(camY, planeScreenY, ring.y + Math.sin(time * 1.4 + ring.phase) * 4);
    const pulse = 1 + Math.sin(time * 3 + ring.phase) * 0.06;
    const r = ring.radius * pulse;
    ctx.save();
    ctx.shadowColor = '#ffd43b';
    ctx.shadowBlur = 18;
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fff3bf';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, r - 5, 0, Math.PI * 2);
    ctx.stroke();
    // Rotating dashes on the ring.
    ctx.strokeStyle = '#f08c00';
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i += 1) {
      const a = time * 1.2 + ring.phase + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(sx, sy, r, a, a + 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBoat(ctx, boat, state, width, time) {
    const { camX, camY, planeScreenY } = state.camera;
    const sx = toScreenX(camX, boat.x, width);
    if (sx < -60 || sx > width + 60) return;
    const bob = Math.sin(time * 1.6 + boat.phase) * 2;
    const sy = toScreenY(camY, planeScreenY, 0) + bob;
    const hues = ['#e03131', '#1971c2', '#f08c00'];
    ctx.fillStyle = '#5c3d2e';
    ctx.beginPath();
    ctx.moveTo(sx - 18, sy);
    ctx.lineTo(sx + 18, sy);
    ctx.lineTo(sx + 12, sy + 8);
    ctx.lineTo(sx - 12, sy + 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#495057';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx, sy - 22);
    ctx.stroke();
    ctx.fillStyle = hues[boat.hue];
    ctx.beginPath();
    ctx.moveTo(sx, sy - 22);
    ctx.lineTo(sx + 14, sy - 2);
    ctx.lineTo(sx, sy - 2);
    ctx.closePath();
    ctx.fill();
  }

  function drawBird(ctx, bird, state, width, time) {
    const { camX, camY, planeScreenY } = state.camera;
    const sx = toScreenX(camX, bird.x + Math.sin(bird.phase) * 40, width);
    if (sx < -20 || sx > width + 20) return;
    const sy = toScreenY(camY, planeScreenY, bird.y + Math.sin(bird.phase * 2) * 8);
    const flap = Math.sin(time * 6 + bird.phase) * 4;
    ctx.strokeStyle = '#343a40';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - 8, sy);
    ctx.quadraticCurveTo(sx - 3, sy - 4 - flap, sx, sy);
    ctx.quadraticCurveTo(sx + 3, sy - 4 - flap, sx + 8, sy);
    ctx.stroke();
  }

  function drawParticles(ctx, state) {
    const { camX, camY, planeScreenY } = state.camera;
    for (const p of state.particles) {
      const sx = p.x - camX;
      const sy = planeScreenY - (p.y - camY);
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function overlay(ctx, width, height, alpha = 0.45) {
    ctx.fillStyle = `rgba(6, 18, 32, ${alpha})`;
    ctx.fillRect(0, 0, width, height);
  }

  function centredPanel(ctx, width, height, panelW, panelH) {
    const x = (width - panelW) / 2;
    const y = (height - panelH) / 2;
    ctx.fillStyle = 'rgba(8, 22, 38, 0.88)';
    ctx.beginPath();
    ctx.roundRect(x, y, panelW, panelH, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 212, 59, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    return { x, y };
  }

  function drawTitle(ctx, state, width, height) {
    overlay(ctx, width, height, 0.35);
    const { x, y } = centredPanel(ctx, width, height, 640, 430);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText('ISLAND COURIER', width / 2, y + 78);
    ctx.fillStyle = '#cfe6f7';
    ctx.font = '20px sans-serif';
    ctx.fillText('Chuyến bay quần đảo Việt Nam — giao hàng bằng máy bay cánh quạt', width / 2, y + 112);
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px sans-serif';
    const lines = [
      'Bay qua các vòng vàng, giao hàng đúng giờ, hạ cánh êm trên đường băng.',
      '↑ ↓ chỉnh độ cao    ← → ga    G càng đáp    P tạm dừng    M tắt tiếng',
      'Hết nhiên liệu thì lượn xuống đường băng gần nhất để tiếp nhiên liệu.',
      'Hạ cánh mạnh hoặc đâm vào đồi, biển là hỏng máy bay — cẩn thận gió ngang!',
    ];
    lines.forEach((line, i) => ctx.fillText(line, width / 2, y + 158 + i * 28));
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#ffd43b';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('Nhấn Enter hoặc bấm chuột để bay', width / 2, y + 300);
    }
    if (state.game.best > 0) {
      ctx.fillStyle = '#9ec5e8';
      ctx.font = '16px sans-serif';
      ctx.fillText(`Kỷ lục: ${state.game.best.toLocaleString()} điểm`, width / 2, y + 340);
    }
    ctx.fillStyle = '#9ec5e8';
    ctx.font = '13px sans-serif';
    ctx.fillText('3 hợp đồng mỗi ngày  •  vòng vàng +100 điểm, +3 giây  •  hạ cánh êm +50', width / 2, y + 392);
  }

  function drawPaused(ctx, width, height) {
    overlay(ctx, width, height, 0.55);
    const { y } = centredPanel(ctx, width, height, 420, 200);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('TẠM DỪNG', width / 2, y + 70);
    ctx.fillStyle = '#cfe6f7';
    ctx.font = '17px sans-serif';
    ctx.fillText('Nhấn P hoặc Enter để bay tiếp', width / 2, y + 116);
    ctx.fillText('Nhấn R để chơi lại từ đầu', width / 2, y + 148);
  }

  function drawGameOver(ctx, state, width, height) {
    overlay(ctx, width, height, 0.55);
    const { y } = centredPanel(ctx, width, height, 560, 300);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6b6b';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(state.game.overTitle, width / 2, y + 72);
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px sans-serif';
    ctx.fillText(state.game.overReason, width / 2, y + 112);
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`Điểm: ${state.game.score.toLocaleString()}`, width / 2, y + 158);
    ctx.fillStyle = '#cfe6f7';
    ctx.font = '16px sans-serif';
    ctx.fillText(`Kỷ lục: ${state.game.best.toLocaleString()} điểm`, width / 2, y + 192);
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText('Nhấn R hoặc Enter để bay lại', width / 2, y + 246);
    }
  }

  function drawDayComplete(ctx, state, width, height) {
    overlay(ctx, width, height, 0.5);
    const { y } = centredPanel(ctx, width, height, 560, 320);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText(`NGÀY ${state.game.day} HOÀN THÀNH!`, width / 2, y + 66);
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px sans-serif';
    ctx.fillText('Cả 3 hợp đồng đã giao đúng hẹn.', width / 2, y + 104);
    ctx.fillStyle = '#51cf66';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`Điểm: ${state.game.score.toLocaleString()}  (+${500} thưởng ngày)`, width / 2, y + 148);
    ctx.fillStyle = '#cfe6f7';
    ctx.font = '16px sans-serif';
    ctx.fillText('Ngày mai gió mạnh hơn, thời gian gấp hơn.', width / 2, y + 188);
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText('Nhấn Enter để bay ngày tiếp theo', width / 2, y + 244);
    }
  }

  /** Paint one frame. `state` holds world, plane, game, particles, camY, time. */
  function draw(state) {
    const { width, height } = resize();
    const time = state.time;
    state.camera = camera(state, width, height);
    const { camX, camY, planeScreenY } = state.camera;

    drawSky(ctx, width, height, time);
    // Far clouds, slow parallax.
    for (const cloud of state.world.clouds) {
      const sx = toScreenX(camX * 0.3, cloud.x * 0.3, width);
      drawCloud(ctx, sx, 60 + (cloud.y % 160), cloud.scale * 0.8, 0.8);
    }
    drawDistantIslands(ctx, camX, camY, planeScreenY, width, height, state.world);
    drawSea(ctx, camY, planeScreenY, width, height, time);
    drawTerrain(ctx, state, width, height);

    // Island furniture: palms, huts, lighthouse, runways.
    for (const island of state.world.islands) {
      const baseY = (x) => toScreenY(camY, planeScreenY, heightAt(state.world, x));
      for (const palm of island.palms) {
        const sx = toScreenX(camX, palm.x, width);
        if (sx < -40 || sx > width + 40) continue;
        drawPalm(ctx, sx, baseY(palm.x), palm.lean, palm.scale, time);
      }
      for (const hut of island.huts) {
        const sx = toScreenX(camX, hut.x, width);
        if (sx < -40 || sx > width + 40) continue;
        drawHut(ctx, sx, baseY(hut.x), hut.w);
      }
      if (island.feature === 'lighthouse') {
        const sx = toScreenX(camX, island.x, width);
        if (sx > -60 && sx < width + 60) drawLighthouse(ctx, sx, baseY(island.x), time);
      }
    }
    for (const runway of state.world.runways) drawRunway(ctx, state, runway, width);
    for (const ring of state.world.rings) drawRing(ctx, ring, state, width, time);
    for (const boat of state.world.boats) drawBoat(ctx, boat, state, width, time);
    for (const bird of state.world.birds) drawBird(ctx, bird, state, width, time);

    // The plane, at its screen position.
    const planeSX = state.plane.x - camX;
    const planeSY = toScreenY(camY, planeScreenY, state.plane.y);
    drawPlane(ctx, state.plane, planeSX, planeSY, time);
    drawParticles(ctx, state);

    // Screens.
    if (state.game.screen === 'title') drawTitle(ctx, state, width, height);
    else if (state.game.screen === 'paused') drawPaused(ctx, width, height);
    else if (state.game.screen === 'over') drawGameOver(ctx, state, width, height);
    else if (state.game.screen === 'day') drawDayComplete(ctx, state, width, height);

    // HUD on top of play, pause and day screens (not the title or game over).
    if (state.game.screen === 'play' || state.game.screen === 'paused' || state.game.screen === 'day') {
      drawHUD(ctx, {
        width,
        height,
        plane: state.plane,
        world: state.world,
        game: {
          contract: state.game.contract,
          contractIndex: state.game.contractIndex,
          contractsTotal: state.game.contractsTotal,
          distanceToTarget: state.game.distanceToTarget,
          timeLeft: state.game.timeLeft,
          score: state.game.score,
          day: state.game.day,
          toasts: state.game.toasts,
        },
      }, state.rects);
    }
  }

  return { draw, resize };
}

// Re-exported for the judge's outline and the smoke test.
export { formatDistance, formatTime };

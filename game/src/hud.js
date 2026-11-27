// The HUD: lit instruments over the scene. Top bar with altitude, speed,
// heading and wind; round airspeed and altimeter dials; fuel, timer, score
// and the current delivery contract; throttle slider and warning lights.

import { toFeet, toKnots } from './plane.js';

/** Format seconds as MM:SS. */
export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Format a distance in metres as km with one decimal. */
export function formatDistance(metres) {
  return `${(metres / 1000).toFixed(1)} km`;
}

function panel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.fillStyle = `rgba(8, 22, 38, ${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 11, color = '#9ec5e8') {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function value(ctx, text, x, y, size = 22, color = '#ffffff') {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

/** One round analog gauge with a glowing needle. */
function dial(ctx, cx, cy, r, title, text, fraction, color) {
  ctx.save();
  ctx.translate(cx, cy);
  // Face.
  ctx.fillStyle = 'rgba(8, 22, 38, 0.72)';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Ticks.
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
    ctx.lineTo(Math.cos(a) * (r - 10), Math.sin(a) * (r - 10));
    ctx.stroke();
  }
  // Needle, lit.
  const angle = Math.PI * 0.75 + Math.max(0, Math.min(1, fraction)) * Math.PI * 1.5;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(angle) * (r - 14), Math.sin(angle) * (r - 14));
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  // Title and reading.
  ctx.fillStyle = '#9ec5e8';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 0, -r + 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(text, 0, r - 8);
  ctx.restore();
}

/**
 * Draw the whole HUD. `view` carries the plane, world, game state and the
 * canvas size; `rects` collects clickable areas (throttle slider, buttons).
 */
export function drawHUD(ctx, view, rects) {
  const { width, height, plane, world, game } = view;
  const knots = Math.max(0, Math.round(toKnots(plane.vx + world.wind)));
  const altFt = Math.round(toFeet(Math.max(0, plane.y)));
  const vsFpm = Math.round(plane.vy * 196.85);
  const contract = game.contract;
  const destKm = game.distanceToTarget;

  // ---- Top bar: ALT / SPD / HDG / wind ----
  panel(ctx, 12, 10, 470, 58);
  label(ctx, 'ALT', 26, 30);
  value(ctx, `${altFt.toLocaleString()} ft`, 26, 54, 21);
  label(ctx, 'SPD', 152, 30);
  value(ctx, `${knots} kt`, 152, 54, 21);
  label(ctx, 'V/S', 258, 30);
  value(ctx, `${vsFpm >= 0 ? '+' : ''}${vsFpm} fpm`, 258, 54, 17, vsFpm < -600 ? '#ffb020' : '#ffffff');
  label(ctx, 'HDG', 372, 30);
  value(ctx, '090°', 372, 54, 21);

  // Compass tape under the top bar.
  panel(ctx, 12, 76, 470, 26, 0.45);
  const headings = ['N 000°', '045°', 'E 090°', '135°', 'S 180°', '225°', 'W 270°', '315°'];
  ctx.fillStyle = '#cfe6f7';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  headings.forEach((h, i) => {
    ctx.fillText(h, 40 + i * 58, 93);
  });
  // Fixed lubber marker on E 090°: a small triangle at the top of the tape,
  // so it never crosses the heading labels.
  ctx.fillStyle = '#ffd43b';
  ctx.beginPath();
  ctx.moveTo(156, 78);
  ctx.lineTo(149, 87);
  ctx.lineTo(163, 87);
  ctx.closePath();
  ctx.fill();

  // Wind arrow, right of the top bar.
  panel(ctx, 492, 10, 150, 58);
  label(ctx, 'WIND', 506, 30);
  const windKt = Math.round(Math.abs(world.wind) * 1.94384);
  const windFromEast = world.wind < 0;
  ctx.save();
  ctx.translate(566, 50);
  ctx.rotate(windFromEast ? Math.PI / 2 : -Math.PI / 2);
  ctx.fillStyle = '#7dd3fc';
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(7, 6);
  ctx.lineTo(0, 2);
  ctx.lineTo(-7, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  value(ctx, `${windKt} kt ${windFromEast ? 'E' : 'W'}`, 586, 54, 15);

  // ---- Mission banner, top centre-right ----
  panel(ctx, width - 372, 10, 360, 58);
  label(ctx, `HỢP ĐỒNG ${game.contractIndex + 1}/${game.contractsTotal} — ${contract.cargo}`, width - 358, 30, 12, '#ffd43b');
  value(ctx, `→ ${contract.destinationName}  •  ${formatDistance(destKm)}`, width - 358, 54, 16);

  // ---- Timer, score and fuel, top right ----
  panel(ctx, width - 372, 76, 360, 44, 0.5);
  label(ctx, 'TIME', width - 358, 94);
  value(ctx, formatTime(game.timeLeft), width - 358, 112, 18, game.timeLeft < 30 ? '#ff6b6b' : '#ffffff');
  label(ctx, 'SCORE', width - 252, 94);
  value(ctx, `${game.score.toLocaleString()}`, width - 252, 112, 18);
  label(ctx, 'DAY', width - 150, 94);
  value(ctx, `${game.day}`, width - 150, 112, 18);

  // Fuel gauge, under the timer row.
  panel(ctx, width - 372, 128, 360, 30, 0.5);
  label(ctx, 'FUEL', width - 358, 148, 11);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.roundRect(width - 308, 134, 220, 16, 8);
  ctx.fill();
  const fuelFrac = Math.max(0, plane.fuel / 100);
  ctx.fillStyle = fuelFrac < 0.25 ? '#ff6b6b' : fuelFrac < 0.5 ? '#ffb020' : '#51cf66';
  ctx.beginPath();
  ctx.roundRect(width - 308, 134, 220 * fuelFrac, 16, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(plane.fuel)}%`, width - 18, 147);

  // ---- Round dials, bottom left ----
  dial(ctx, 78, height - 78, 52, 'AIRSPEED', `${knots} kt`, Math.min(1, knots / 180), '#51cf66');
  dial(ctx, 196, height - 78, 52, 'ALTITUDE', `${altFt} ft`, Math.min(1, altFt / 3000), '#7dd3fc');
  // Damage bar next to the dials.
  panel(ctx, 262, height - 118, 150, 80, 0.5);
  label(ctx, 'DAMAGE', 274, height - 96, 11);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.roundRect(274, height - 86, 126, 12, 6);
  ctx.fill();
  ctx.fillStyle = plane.damage > 60 ? '#ff6b6b' : '#ffb020';
  ctx.beginPath();
  ctx.roundRect(274, height - 86, 126 * (plane.damage / 100), 12, 6);
  ctx.fill();
  label(ctx, plane.gear ? 'GEAR DOWN' : 'GEAR UP', 274, height - 56, 11, plane.gear ? '#51cf66' : '#ffb020');
  label(ctx, plane.onGround ? 'ON GROUND' : 'AIRBORNE', 274, height - 40, 11);

  // ---- Throttle slider, bottom centre (draggable with the mouse) ----
  const slider = { x: width / 2 - 130, y: height - 52, w: 260, h: 30 };
  rects.throttle = slider;
  panel(ctx, slider.x - 8, slider.y - 22, slider.w + 16, 56, 0.5);
  label(ctx, 'THROTTLE', slider.x, slider.y - 8, 11);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.roundRect(slider.x, slider.y, slider.w, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#ffa94d';
  ctx.beginPath();
  ctx.roundRect(slider.x, slider.y, slider.w * plane.throttle, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(slider.x + slider.w * plane.throttle, slider.y + 6, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e8590c';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(plane.throttle * 100)}%`, slider.x + slider.w + 34, slider.y + 10);

  // ---- Warning lights, bottom right ----
  const warnings = [];
  if (plane.stalled) warnings.push(['STALL', '#ff6b6b']);
  if (plane.fuel < 25) warnings.push(['LOW FUEL', '#ff6b6b']);
  if (plane.fuel <= 0) warnings.push(['ENGINE OUT', '#ff6b6b']);
  if (plane.damage >= 60) warnings.push(['DAMAGE', '#ffb020']);
  if (!plane.gear && !plane.onGround && plane.y < 60) warnings.push(['GEAR UP — LOW', '#ffb020']);
  warnings.forEach(([text, color], i) => {
    const blink = Math.floor(performance.now() / 350) % 2 === 0;
    panel(ctx, width - 172, height - 118 + i * 34, 160, 28, blink ? 0.75 : 0.4);
    ctx.fillStyle = color;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, width - 92, height - 99 + i * 34);
  });

  // ---- Controls hint, bottom left above the dials ----
  const hint = '↑↓ pitch   ←→ throttle   G gear   P pause   M mute';
  ctx.font = '12px sans-serif';
  const hintW = ctx.measureText(hint).width;
  ctx.fillStyle = 'rgba(8, 22, 38, 0.5)';
  ctx.beginPath();
  ctx.roundRect(8, height - 162, hintW + 12, 20, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.textAlign = 'left';
  ctx.fillText(hint, 14, height - 148);

  // ---- Toast messages, centre ----
  game.toasts.forEach((toast, i) => {
    const alpha = Math.max(0, Math.min(1, toast.life / 0.6));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(8, 22, 38, 0.7)';
    ctx.font = 'bold 20px sans-serif';
    const tw = ctx.measureText(toast.text).width;
    ctx.beginPath();
    ctx.roundRect(width / 2 - tw / 2 - 18, 128 + i * 44, tw + 36, 36, 18);
    ctx.fill();
    ctx.fillStyle = toast.color;
    ctx.textAlign = 'center';
    ctx.fillText(toast.text, width / 2, 152 + i * 44);
    ctx.globalAlpha = 1;
  });
}

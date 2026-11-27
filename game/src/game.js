// Game state: title, flying, paused, day complete and game over; delivery
// contracts, the countdown, scoring, landings, crashes and toasts.
// The plane, the world and the renderer are separate modules; this one only
// decides what happens.

import {
  BEST_KEY,
  CONTRACTS,
  DAY_BONUS,
  FLIGHT,
  RING_POINTS,
  RING_TIME_BONUS,
  ROUGH_DAMAGE,
  BELLY_DAMAGE,
  SMOOTH_LANDING_POINTS,
  TIME_BONUS_PER_SECOND,
} from './config.js';
import { createPlane, updatePlane } from './plane.js';
import {
  contractTargetX,
  createWorld,
  distanceEast,
  heightAt,
  rearmRings,
  runwayAt,
  updateWorld,
  wrapX,
} from './world.js';

/** Read the saved best score (0 when storage is off). */
function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

/** Save the best score, ignoring storage failures. */
function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private windows: the best score lasts this visit only.
  }
}

/** A toast message shown over the scene for a few seconds. */
function makeToast(text, color = '#ffffff') {
  return { text, color, life: 2.6 };
}

/** Build a fresh game from a seed. `audio` may be null (screenshots, tests). */
export function createGame(seed, audio, random) {
  const world = createWorld(random);
  const game = {
    screen: 'title',
    world,
    plane: null,
    particles: [],
    day: 1,
    contractIndex: 0,
    contractsTotal: CONTRACTS.length,
    timeLeft: CONTRACTS[0].timeLimit,
    score: 0,
    best: readBest(),
    toasts: [],
    overTitle: '',
    overReason: '',
    /** Distance to the destination runway, metres. */
    distanceToTarget: 0,
    /** The contract being flown, with its destination island name. */
    contract: null,
    /** True while the mouse drags the throttle slider. */
    draggingThrottle: false,
    audio,
    random,
  };
  resetToRunway(game);
  refreshContract(game);
  return game;
}

/** Park the plane on the first runway, fuelled and ready. */
function resetToRunway(game) {
  const runway = game.world.runways[0];
  const x = (runway.x0 + runway.x1) / 2;
  game.plane = createPlane(x, runway.y);
  game.plane.gear = true;
}

/** Fill in the current contract's destination name and remaining distance. */
function refreshContract(game) {
  const contract = CONTRACTS[game.contractIndex];
  const dest = game.world.islands[contract.to];
  const targetX = contractTargetX(game.world, contract);
  game.contract = { ...contract, destinationName: dest.name, targetX };
  game.distanceToTarget = distanceEast(game.plane.x, targetX);
  game.timeLeft = contract.timeLimit * Math.pow(0.92, game.day - 1);
}

/** Start flying from the title screen. */
function startFlying(game) {
  game.screen = 'play';
  game.audio?.unlock();
  game.audio?.click();
  game.toasts.push(makeToast(`Giao ${game.contract.cargo} → ${game.contract.destinationName}`, '#ffd43b'));
}

/** End the run with a crash. */
function crash(game, title, reason) {
  game.screen = 'over';
  game.overTitle = title;
  game.overReason = reason;
  game.audio?.crash();
  game.audio?.setEngine(0, false);
  spawnBurst(game, game.plane.x, game.plane.y + 6, '#343a40', 26, 90);
  spawnBurst(game, game.plane.x, game.plane.y + 6, '#ff6b6b', 18, 70);
  if (game.score > game.best) {
    game.best = game.score;
    saveBest(game.best);
  }
}

/** A delivery landed on the destination runway. */
function deliver(game, smooth) {
  const contract = game.contract;
  const timeBonus = Math.round(game.timeLeft * TIME_BONUS_PER_SECOND);
  const smoothBonus = smooth ? SMOOTH_LANDING_POINTS : 0;
  game.score += contract.payout + timeBonus + smoothBonus;
  game.audio?.fanfare();
  game.toasts.push(
    makeToast(`GIAO HÀNG XONG! +${contract.payout}  •  thưởng giờ +${timeBonus}${smooth ? `  •  hạ cánh êm +${smoothBonus}` : ''}`, '#51cf66'),
  );
  spawnBurst(game, game.plane.x, game.plane.y + 10, '#ffd43b', 22, 80);
  game.plane.fuel = 100;
  game.plane.damage = 0;
  game.contractIndex += 1;
  if (game.contractIndex >= CONTRACTS.length) {
    game.score += DAY_BONUS;
    game.screen = 'day';
    if (game.score > game.best) {
      game.best = game.score;
      saveBest(game.best);
    }
    return;
  }
  refreshContract(game);
  game.toasts.push(makeToast(`Đã nhận hàng: ${game.contract.cargo} → ${game.contract.destinationName}`, '#ffd43b'));
}

/** Refuel and patch up on any other runway. */
function serviceStop(game) {
  game.plane.fuel = 100;
  game.plane.damage = Math.max(0, game.plane.damage - 20);
  game.toasts.push(makeToast('TIẾP NHIÊN LIỆU — ĐẦY BÌNH', '#7dd3fc'));
  game.audio?.thunk();
}

/** A survivable touchdown. `kind` is 'smooth' | 'rough' | 'belly'. */
function touchDown(game, kind) {
  const plane = game.plane;
  const runway = runwayAt(game.world, plane.x);
  const dest = game.contract;
  let d = wrapX(dest.targetX - plane.x);
  if (d > 6000) d -= 12000;
  const onDestination = runway && Math.abs(d) < 400;
  plane.y = heightAt(game.world, plane.x);
  plane.vy = 0;
  plane.onGround = true;
  if (kind === 'smooth') {
    game.audio?.thunk();
    spawnBurst(game, plane.x, plane.y + 2, '#ced4da', 10, 40);
  } else {
    const damage = kind === 'belly' ? BELLY_DAMAGE : ROUGH_DAMAGE;
    plane.damage = Math.min(100, plane.damage + damage);
    game.toasts.push(makeToast(kind === 'belly' ? `HẠ CÁNH BỤNG — HỎNG ${damage}%` : `HẠ CÁNH THÔ — HỎNG ${damage}%`, '#ffb020'));
    game.audio?.thunk();
    spawnBurst(game, plane.x, plane.y + 2, '#adb5bd', 16, 60);
    if (plane.damage >= 100) {
      crash(game, 'MÁY BAY HỎNG NẶNG!', 'Hỏng 100% sau nhiều lần hạ cánh thô — chuyến bay kết thúc.');
      return;
    }
  }
  if (onDestination) deliver(game, kind === 'smooth');
  else if (runway) serviceStop(game);
}

/** Check the terrain under the plane after the physics step. */
function checkGround(game) {
  const plane = game.plane;
  if (plane.onGround) return;
  // A fresh take-off must not count as landing again.
  if (plane.grace > 0) return;
  // Climbing away from a runway must not count as landing again.
  if (plane.vy > 0.5) return;
  const ground = heightAt(game.world, plane.x);
  if (plane.y > ground + 0.5) return;
  const runway = runwayAt(game.world, plane.x);
  const groundSpeed = Math.abs(plane.vx + game.world.wind);
  const impact = Math.abs(plane.vy);
  if (ground <= 0.5) {
    crash(game, 'RƠI XUỐNG BIỂN!', 'Máy bay lao xuống biển — lần sau giữ độ cao khi bay qua eo biển.');
    return;
  }
  if (runway) {
    if (plane.gear && impact <= FLIGHT.gentleVy && groundSpeed <= FLIGHT.landingSpeed) {
      touchDown(game, impact <= 2.5 ? 'smooth' : 'rough');
    } else if (impact <= FLIGHT.roughVy && groundSpeed <= FLIGHT.roughSpeed) {
      touchDown(game, plane.gear ? 'rough' : 'belly');
    } else {
      crash(game, 'HẠ CÁNH QUÁ MẠNH!', 'Chạm đường băng quá nhanh — giảm tốc, hạ càng và đáp nhẹ nhàng.');
    }
    return;
  }
  // Open ground: a gentle touch is a rough landing, anything else is a crash.
  if (impact <= 4 && groundSpeed <= 40) {
    touchDown(game, 'rough');
  } else {
    crash(game, 'ĐÂM VÀO ĐỊA HÌNH!', 'Máy bay đâm vào đồi — bay cao hơn khi qua đảo.');
  }
}

/** Check every ring against the plane's position. */
function checkRings(game) {
  const plane = game.plane;
  if (plane.onGround) return;
  for (const ring of game.world.rings) {
    if (ring.taken) continue;
    let dx = wrapX(plane.x - ring.x);
    if (dx > 6000) dx -= 12000;
    const dy = plane.y - ring.y;
    if (dx * dx + dy * dy < ring.radius * ring.radius * 0.9) {
      ring.taken = true;
      game.world.ringsCollected += 1;
      game.score += RING_POINTS;
      game.timeLeft += RING_TIME_BONUS;
      game.audio?.chime();
      game.toasts.push(makeToast(`VÒNG VÀNG! +${RING_POINTS} điểm, +${RING_TIME_BONUS}s`, '#ffd43b'));
      spawnBurst(game, ring.x, ring.y, '#ffd43b', 18, 90);
    }
  }
}

/** Spawn a burst of particles at a world position. */
function spawnBurst(game, x, y, color, count, spread) {
  for (let i = 0; i < count; i += 1) {
    const a = game.random() * Math.PI * 2;
    const speed = game.random() * spread;
    game.particles.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 20,
      life: 0.7 + game.random() * 0.5,
      maxLife: 1.2,
      color,
      size: 2 + game.random() * 3,
    });
  }
}

/** Update particles and toast lifetimes. */
function updateEffects(game, dt) {
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy -= 30 * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const toast of game.toasts) toast.life -= dt;
  game.toasts = game.toasts.filter((t) => t.life > 0);
}

/** Handle the mouse dragging the throttle slider. */
function handleThrottleDrag(game, input, rects) {
  const slider = rects.throttle;
  if (!slider) return;
  const inside =
    input.mouseX >= slider.x - 10 &&
    input.mouseX <= slider.x + slider.w + 40 &&
    input.mouseY >= slider.y - 24 &&
    input.mouseY <= slider.y + slider.h + 14;
  if (input.mouseDown && (inside || game.draggingThrottle)) {
    game.draggingThrottle = true;
    const frac = (input.mouseX - slider.x) / slider.w;
    game.plane.throttle = Math.max(0, Math.min(1, frac));
  }
  if (!input.mouseDown) game.draggingThrottle = false;
}

/** Advance the game one fixed step. `input` is the shared input state. */
export function updateGame(game, input, dt, rects) {
  const plane = game.plane;

  if (input.mute) {
    const muted = !game.audio?.isMuted();
    game.audio?.setMuted(muted);
    game.toasts.push(makeToast(muted ? 'ĐÃ TẮT TIẾNG' : 'ĐÃ BẬT TIẾNG'));
  }

  if (game.screen === 'title') {
    updateWorld(game.world, dt, game.random, 1);
    updateEffects(game, dt);
    if (input.confirm) startFlying(game);
    return;
  }

  if (game.screen === 'paused') {
    if (input.pause || input.confirm) {
      game.screen = 'play';
      game.audio?.click();
    }
    if (input.restart) restartGame(game);
    return;
  }

  if (game.screen === 'over') {
    updateWorld(game.world, dt, game.random, 1);
    updateEffects(game, dt);
    if (input.restart || input.confirm) restartGame(game);
    return;
  }

  if (game.screen === 'day') {
    updateWorld(game.world, dt, game.random, 1);
    updateEffects(game, dt);
    if (input.confirm) {
      game.day += 1;
      game.contractIndex = 0;
      game.screen = 'play';
      rearmRings(game.world);
      resetToRunway(game);
      refreshContract(game);
      game.toasts.push(makeToast(`NGÀY ${game.day} — gió mạnh hơn, giờ gấp hơn!`, '#ffd43b'));
    }
    return;
  }

  // Playing.
  if (input.pause) {
    game.screen = 'paused';
    game.audio?.setEngine(0, false);
    return;
  }
  if (input.gear) {
    plane.gear = !plane.gear;
    game.audio?.click();
    game.toasts.push(makeToast(plane.gear ? 'CÀNG ĐÁP: HẠ XUỐNG' : 'CÀNG ĐÁP: THU LÊN', '#cfe6f7'));
  }
  handleThrottleDrag(game, input, rects);

  const windScale = 1 + (game.day - 1) * 0.3;
  updateWorld(game.world, dt, game.random, windScale);
  const prevX = plane.x;
  const events = updatePlane(plane, input, game.world.wind, dt);
  // On the ground the plane follows the terrain; taxiing into the sea sinks it.
  if (plane.onGround) {
    plane.y = heightAt(game.world, plane.x);
    if (plane.y <= 0.5 && !runwayAt(game.world, plane.x)) {
      crash(game, 'TRÔI XUỐNG BIỂN!', 'Máy bay lăn khỏi đảo xuống biển.');
      return;
    }
  }
  // Crossing the wrap re-arms the rings for a new lap.
  if (wrapX(plane.x) < wrapX(prevX) && plane.vx > 0) rearmRings(game.world);
  if (events.includes('stall')) {
    game.audio?.stallWarn();
    game.toasts.push(makeToast('STALL! Tăng ga, chúi mũi xuống!', '#ff6b6b'));
  }
  if (events.includes('fuel-empty')) {
    game.toasts.push(makeToast('HẾT NHIÊN LIỆU! Lượn xuống đường băng gần nhất!', '#ff6b6b'));
  }
  if (events.includes('takeoff')) {
    game.toasts.push(makeToast('CẤT CÁNH!', '#51cf66'));
  }
  game.audio?.setEngine(plane.throttle, !plane.onGround || plane.throttle > 0.02);

  checkGround(game);
  if (game.screen !== 'play') return;
  checkRings(game);

  // Countdown; a missed deadline costs the contract, not the run.
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) {
    game.score = Math.max(0, game.score - 150);
    game.toasts.push(makeToast('HẾT GIỜ — mất hợp đồng này (-150)', '#ff6b6b'));
    game.contractIndex += 1;
    if (game.contractIndex >= CONTRACTS.length) {
      game.score += DAY_BONUS;
      game.screen = 'day';
      if (game.score > game.best) {
        game.best = game.score;
        saveBest(game.best);
      }
    } else {
      refreshContract(game);
    }
  }

  game.distanceToTarget = distanceEast(plane.x, game.contract.targetX);
  updateEffects(game, dt);
}

/** Restart from day 1 with the score reset. */
export function restartGame(game) {
  game.day = 1;
  game.contractIndex = 0;
  game.score = 0;
  game.toasts = [];
  game.particles = [];
  game.world.ringsCollected = 0;
  rearmRings(game.world);
  resetToRunway(game);
  refreshContract(game);
  game.screen = 'play';
  game.audio?.unlock();
  game.audio?.click();
}

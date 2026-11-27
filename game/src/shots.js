// Deterministic screenshot scenes. Each shot stages the game at a fixed state
// (same seed, same positions) and paints it without running the loop, so the
// screenshots are reproducible renders of the game's own code.
//
// ?shot=cover  — chase view mid-flight, a golden ring ahead, HUD lit (the cover)
// ?shot=play   — flying through a ring over the fishing boats
// ?shot=land   — final approach, gear down, runway ahead
// ?shot=end    — delivery complete, day finished
// ?shot=start  — title screen over the parked plane

import { CONTRACTS } from './config.js';
import { contractTargetX, distanceEast, heightAt } from './world.js';

/** Place the plane at a world position and flight state. */
function placePlane(game, x, y, vx, pitch, throttle, fuel) {
  const plane = game.plane;
  plane.x = x;
  plane.y = y;
  plane.vx = vx;
  plane.vy = 0;
  plane.pitch = pitch;
  plane.throttle = throttle;
  plane.fuel = fuel;
  plane.onGround = false;
  plane.gear = true;
  plane.damage = 0;
}

/** Stage one named scene. Returns the screen the renderer should draw. */
export function stageShot(name, game) {
  const world = game.world;
  const destX = contractTargetX(world, CONTRACTS[0]);
  game.screen = 'play';
  game.day = 1;
  game.contractIndex = 0;
  game.score = 1250;
  game.timeLeft = 96;
  game.toasts = [];
  game.particles = [];

  if (name === 'start') {
    game.screen = 'title';
    game.plane.x = (world.runways[0].x0 + world.runways[0].x1) / 2;
    game.plane.y = heightAt(world, game.plane.x);
    game.plane.onGround = true;
    game.plane.throttle = 0;
    return;
  }

  if (name === 'play') {
    // Mid-flight through a ring: the ring sits just ahead of the nose.
    const ring = world.rings[2];
    placePlane(game, ring.x - 260, ring.y, 62, 4, 0.72, 68);
    game.distanceToTarget = distanceEast(game.plane.x, destX);
    return;
  }

  if (name === 'land') {
    // Final approach to Côn Đảo: gear down, low and slow, runway ahead.
    const runway = world.runways[1];
    placePlane(game, runway.x0 - 620, 42, 42, -3, 0.3, 41);
    game.plane.gear = true;
    game.timeLeft = 38;
    game.distanceToTarget = distanceEast(game.plane.x, destX);
    game.toasts = [{ text: 'HẠ CÁNH XUỐNG ĐẢO CÔN ĐẢO!', color: '#ffd43b', life: 2.6 }];
    return;
  }

  if (name === 'end') {
    // Day complete: all three contracts delivered.
    game.screen = 'day';
    game.score = 2840;
    game.contractIndex = 2;
    return;
  }

  // Default: 'cover' — the money shot. Chase view, ring dead ahead, the
  // destination runway and lighthouse island in the distance, HUD lit.
  // The plane flies low enough that the sea fills the lower frame.
  const ring = world.rings[1];
  placePlane(game, ring.x - 300, 160, 66, 5, 0.78, 74);
  game.distanceToTarget = distanceEast(game.plane.x, destX);
}

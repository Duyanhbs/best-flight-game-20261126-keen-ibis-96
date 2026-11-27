// The courier plane: arcade flight physics and the side-profile drawing.
// The plane always faces east; the camera chases it across the wrapping world.

import { FLIGHT, WORLD_LENGTH } from './config.js';
import { wrapX } from './world.js';

/** Fresh plane state, parked on a runway at world x. */
export function createPlane(startX, startY) {
  return {
    x: startX,
    /** Altitude above sea level, metres. */
    y: startY,
    /** Forward speed, m/s. */
    vx: 0,
    /** Vertical speed, m/s. */
    vy: 0,
    /** Pitch, degrees; positive climbs. */
    pitch: 0,
    /** Throttle, 0..1. */
    throttle: 0,
    /** Fuel, 0..100. */
    fuel: 100,
    /** Landing gear down. */
    gear: true,
    /** Damage, 0..100; 100 is a write-off. */
    damage: 0,
    /** True while the wheels are on the ground. */
    onGround: true,
    /** True while stalled (too slow to fly). */
    stalled: false,
    /** Seconds after take-off during which the runway cannot catch the plane. */
    grace: 0,
    /** Propeller angle, for the drawing. */
    propAngle: 0,
  };
}

/**
 * Step the plane one frame. Returns an array of event names:
 * 'takeoff' | 'stall' | 'stall-recovered' | 'fuel-empty'.
 */
export function updatePlane(plane, input, wind, dt) {
  const events = [];
  const wasStalled = plane.stalled;

  // Throttle keys: right/D more, left/A less. Clamped 0..1.
  if (input.throttleUp) plane.throttle = Math.min(1, plane.throttle + dt * 0.7);
  if (input.throttleDown) plane.throttle = Math.max(0, plane.throttle - dt * 0.7);

  // Pitch keys: up/W climbs, down/S descends. Weak auto-level when untouched.
  const pitchRate = plane.stalled ? FLIGHT.stallPitchRate : FLIGHT.pitchRate;
  if (input.pitchUp) plane.pitch += pitchRate * dt;
  else if (input.pitchDown) plane.pitch -= pitchRate * dt;
  else if (plane.pitch !== 0) {
    const drift = FLIGHT.autoLevel * dt;
    plane.pitch = Math.abs(plane.pitch) <= drift ? 0 : plane.pitch - Math.sign(plane.pitch) * drift;
  }
  plane.pitch = Math.max(-FLIGHT.maxPitch, Math.min(FLIGHT.maxPitch, plane.pitch));

  // Speed chases its throttle target; the runway builds speed faster.
  // On the ground idle throttle brakes the plane to a stop.
  const targetSpeed = plane.onGround
    ? plane.throttle * FLIGHT.maxSpeed
    : FLIGHT.minSpeed + (FLIGHT.maxSpeed - FLIGHT.minSpeed) * plane.throttle;
  const accel = plane.onGround ? FLIGHT.groundAccel : FLIGHT.airAccel;
  if (plane.vx < targetSpeed) plane.vx = Math.min(targetSpeed, plane.vx + accel * dt);
  else plane.vx = Math.max(targetSpeed, plane.vx - accel * dt);

  plane.stalled = !plane.onGround && plane.vx < FLIGHT.stallSpeed;
  if (plane.stalled && !wasStalled) events.push('stall');
  if (!plane.stalled && wasStalled) events.push('stall-recovered');

  // Fuel burns with throttle; empty means gliding on the wind alone.
  const burn = FLIGHT.fuelIdle + (FLIGHT.fuelFull - FLIGHT.fuelIdle) * plane.throttle;
  if (plane.fuel > 0) {
    plane.fuel = Math.max(0, plane.fuel - burn * dt);
    if (plane.fuel === 0) events.push('fuel-empty');
  }
  const engineOut = plane.fuel <= 0;
  if (engineOut) plane.throttle = 0;

  if (plane.onGround) {
    // Rolling on the ground: the wheels hold against the wind, lift off once
    // fast enough with the nose up.
    plane.vy = 0;
    plane.x = wrapX(plane.x + plane.vx * dt);
    if (plane.vx >= FLIGHT.takeoffSpeed && plane.pitch > 3) {
      plane.onGround = false;
      plane.grace = 1.5;
      events.push('takeoff');
    }
  } else {
    // In the air: climb follows pitch and speed; the wing always sinks a little.
    const climb = plane.vx * Math.sin((plane.pitch * Math.PI) / 180);
    let sink = FLIGHT.sink;
    if (plane.stalled) sink += FLIGHT.stallSink;
    if (engineOut) sink += FLIGHT.idleSink;
    const targetVy = climb - sink;
    plane.vy += (targetVy - plane.vy) * Math.min(1, dt * 3.5);
    plane.vy = Math.max(-22, Math.min(22, plane.vy));
    plane.y += plane.vy * dt;
    plane.x = wrapX(plane.x + (plane.vx + wind) * dt);
  }

  plane.propAngle += dt * (4 + plane.throttle * 26) * (engineOut ? 0.15 : 1);
  if (plane.grace > 0) plane.grace -= dt;
  return events;
}

/** Knots from m/s. */
export function toKnots(ms) {
  return ms * 1.94384;
}

/** Feet from metres. */
export function toFeet(m) {
  return m * 3.28084;
}

/** Draw the plane in side profile at screen position (sx, sy), scale 1 = 1 m per px. */
export function drawPlane(ctx, plane, sx, sy, time) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate((-plane.pitch * Math.PI) / 180);
  ctx.scale(1.25, 1.25);

  // Shadow of the wing on the fuselage side.
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.ellipse(-4, 10, 26, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tail.
  ctx.fillStyle = '#e8590c';
  ctx.beginPath();
  ctx.moveTo(-30, -2);
  ctx.lineTo(-44, -20);
  ctx.lineTo(-36, -20);
  ctx.lineTo(-24, -6);
  ctx.closePath();
  ctx.fill();
  // Horizontal stabiliser.
  ctx.fillStyle = '#f76707';
  ctx.beginPath();
  ctx.moveTo(-30, 2);
  ctx.lineTo(-46, 8);
  ctx.lineTo(-44, 12);
  ctx.lineTo(-28, 8);
  ctx.closePath();
  ctx.fill();

  // Fuselage: cream body, orange belly stripe.
  ctx.fillStyle = '#fff4d6';
  ctx.beginPath();
  ctx.moveTo(-34, -4);
  ctx.quadraticCurveTo(-10, -14, 22, -8);
  ctx.quadraticCurveTo(40, -4, 40, 2);
  ctx.quadraticCurveTo(38, 10, 20, 11);
  ctx.lineTo(-28, 10);
  ctx.quadraticCurveTo(-36, 6, -34, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f76707';
  ctx.beginPath();
  ctx.moveTo(-30, 6);
  ctx.quadraticCurveTo(0, 10, 38, 4);
  ctx.lineTo(38, 8);
  ctx.quadraticCurveTo(0, 13, -30, 9);
  ctx.closePath();
  ctx.fill();

  // Cockpit windows, lit.
  ctx.fillStyle = '#b8e6f5';
  ctx.beginPath();
  ctx.moveTo(14, -8);
  ctx.quadraticCurveTo(24, -8, 30, -3);
  ctx.lineTo(22, -1);
  ctx.lineTo(12, -3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(17, -7, 3, 4);
  // Rear window.
  ctx.fillStyle = '#b8e6f5';
  ctx.beginPath();
  ctx.moveTo(2, -9);
  ctx.lineTo(10, -8);
  ctx.lineTo(9, -2);
  ctx.lineTo(1, -3);
  ctx.closePath();
  ctx.fill();

  // Wing (high wing, above the fuselage).
  ctx.fillStyle = '#ffd43b';
  ctx.beginPath();
  ctx.moveTo(-14, -10);
  ctx.lineTo(6, -10);
  ctx.lineTo(2, -26);
  ctx.lineTo(-20, -26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fab005';
  ctx.fillRect(-20, -26, 22, 3);

  // Strut.
  ctx.strokeStyle = '#868e96';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-6, -10);
  ctx.lineTo(2, 2);
  ctx.stroke();

  // Propeller: spinning blur disc plus two blades.
  const px = 42;
  ctx.fillStyle = 'rgba(173, 181, 189, 0.35)';
  ctx.beginPath();
  ctx.ellipse(px, 1, 3, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#343a40';
  ctx.lineWidth = 3;
  ctx.beginPath();
  const a = plane.propAngle;
  ctx.moveTo(px + Math.cos(a) * 4, 1 + Math.sin(a) * 4);
  ctx.lineTo(px + Math.cos(a) * 19, 1 + Math.sin(a) * 19);
  ctx.moveTo(px - Math.cos(a) * 4, 1 - Math.sin(a) * 4);
  ctx.lineTo(px - Math.cos(a) * 19, 1 - Math.sin(a) * 19);
  ctx.stroke();
  ctx.fillStyle = '#e8590c';
  ctx.beginPath();
  ctx.arc(px, 1, 4, 0, Math.PI * 2);
  ctx.fill();

  // Landing gear.
  if (plane.gear) {
    ctx.strokeStyle = '#495057';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, 10);
    ctx.lineTo(-16, 20);
    ctx.moveTo(16, 10);
    ctx.lineTo(16, 20);
    ctx.stroke();
    ctx.fillStyle = '#212529';
    ctx.beginPath();
    ctx.arc(-16, 22, 4, 0, Math.PI * 2);
    ctx.arc(16, 22, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Registration on the tail, readable in the chase view.
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate((-plane.pitch * Math.PI) / 180);
  ctx.scale(1.25, 1.25);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 7px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VN-C01', -30, -8);
  ctx.restore();
}

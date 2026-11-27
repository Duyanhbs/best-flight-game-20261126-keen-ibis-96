// The archipelago: terrain height, runways, target rings, boats, clouds and wind.
// The world wraps at WORLD_LENGTH, so the plane always flies east and every
// island, ring and runway is found again on the next lap.

import {
  CONTRACTS,
  ISLANDS,
  RING_POINTS,
  RUNWAY_HEIGHT,
  RUNWAY_SPAN,
  WORLD_LENGTH,
} from './config.js';
import { range, rangeInt } from './rng.js';

/** Wrap an x coordinate into [0, WORLD_LENGTH). */
export function wrapX(x) {
  let v = x % WORLD_LENGTH;
  if (v < 0) v += WORLD_LENGTH;
  return v;
}

/** Shortest eastward distance from x to target, wrapping around the world. */
export function distanceEast(x, target) {
  let d = wrapX(target) - wrapX(x);
  if (d < 0) d += WORLD_LENGTH;
  return d;
}

/** Smooth hill bump: 1 at the centre, 0 at the edges, flat slopes at both ends. */
function bump(t) {
  if (t <= -1 || t >= 1) return 0;
  const u = 1 - t * t;
  return u * u;
}

/** Build the world from a seeded random function. */
export function createWorld(random) {
  const islands = ISLANDS.map((spec) => {
    const palms = [];
    const huts = [];
    const palmCount = spec.feature === 'palms' ? rangeInt(random, 5, 9) : rangeInt(random, 2, 4);
    for (let i = 0; i < palmCount; i += 1) {
      palms.push({
        x: spec.x + range(random, -spec.halfWidth * 0.8, spec.halfWidth * 0.8),
        lean: range(random, -0.25, 0.25),
        scale: range(random, 0.8, 1.3),
      });
    }
    if (spec.feature === 'huts') {
      for (let i = 0; i < 3; i += 1) {
        huts.push({
          x: spec.x + range(random, -spec.halfWidth * 0.6, spec.halfWidth * 0.6),
          w: range(random, 26, 38),
        });
      }
    }
    return { ...spec, palms, huts };
  });

  // Airstrips: flat shelves on the west edge of runway islands.
  const runways = islands
    .filter((island) => island.runway)
    .map((island) => {
      const x0 = island.x - island.halfWidth * RUNWAY_SPAN[0];
      const x1 = island.x - island.halfWidth * RUNWAY_SPAN[1];
      return { island, x0, x1, y: RUNWAY_HEIGHT };
    });

  // Target rings hang in the sky between neighbouring islands, along the route.
  const rings = [];
  for (let i = 0; i < islands.length; i += 1) {
    const a = islands[i];
    const b = islands[(i + 1) % islands.length];
    const gap = distanceEast(a.x, b.x);
    const count = 2;
    for (let k = 0; k < count; k += 1) {
      const x = wrapX(a.x + gap * ((k + 1) / (count + 1)) + range(random, -120, 120));
      rings.push({
        x,
        y: range(random, 130, 260),
        radius: 26,
        taken: false,
        phase: random() * Math.PI * 2,
      });
    }
  }

  // Fishing boats drift on the sea between islands.
  const boats = [];
  for (let i = 0; i < 7; i += 1) {
    boats.push({
      x: range(random, 0, WORLD_LENGTH),
      speed: range(random, 1.5, 4) * (random() < 0.5 ? -1 : 1),
      hue: rangeInt(random, 0, 2),
      phase: random() * Math.PI * 2,
    });
  }

  // Clouds drift slowly across the sky.
  const clouds = [];
  for (let i = 0; i < 12; i += 1) {
    clouds.push({
      x: range(random, 0, WORLD_LENGTH),
      y: range(random, 60, 300),
      scale: range(random, 0.7, 1.8),
      speed: range(random, 2, 6),
    });
  }

  // Birds circle above the beaches.
  const birds = [];
  for (let i = 0; i < 9; i += 1) {
    birds.push({
      x: range(random, 0, WORLD_LENGTH),
      y: range(random, 90, 220),
      phase: random() * Math.PI * 2,
      speed: range(random, 0.4, 0.9),
    });
  }

  const world = {
    islands,
    runways,
    rings,
    boats,
    clouds,
    birds,
    /** Current wind, m/s (negative is a headwind from the east). */
    wind: -3,
    /** Wind the gusts are drifting toward. */
    windTarget: -3,
    /** Seconds until the next gust change. */
    gustTimer: 5,
    /** Total rings collected this run. */
    ringsCollected: 0,
    /** Lap counter, for re-arming rings. */
    lap: 0,
  };
  return world;
}

/** Terrain height in metres at world x (0 over the sea). */
export function heightAt(world, x) {
  const wx = wrapX(x);
  let height = 0;
  for (const island of world.islands) {
    const t = (wx - island.x) / island.halfWidth;
    if (t <= -1 || t >= 1) continue;
    if (island.runway && t >= -RUNWAY_SPAN[0] && t <= -RUNWAY_SPAN[1]) {
      height = Math.max(height, RUNWAY_HEIGHT);
    } else {
      height = Math.max(height, island.height * bump(t));
    }
  }
  return height;
}

/** The runway under world x, or null when x is not on a runway. */
export function runwayAt(world, x) {
  const wx = wrapX(x);
  for (const runway of world.runways) {
    if (wx >= runway.x0 && wx <= runway.x1) return runway;
  }
  return null;
}

/** Island whose name labels the nearest land west of x, for the HUD. */
export function nearestIsland(world, x) {
  let best = null;
  let bestD = Infinity;
  for (const island of world.islands) {
    const d = Math.abs(wrapX(x - island.x));
    const dd = Math.min(d, WORLD_LENGTH - d);
    if (dd < bestD) {
      bestD = dd;
      best = island;
    }
  }
  return best;
}

/** Destination of the current contract, as a world x with wrap handled. */
export function contractTargetX(world, contract) {
  const dest = world.islands[contract.to];
  const runway = world.runways.find((r) => r.island === dest);
  return (runway.x0 + runway.x1) / 2;
}

/** Advance boats, clouds, birds and wind gusts. `windScale` grows each day. */
export function updateWorld(world, dt, random, windScale = 1) {
  for (const boat of world.boats) boat.x = wrapX(boat.x + boat.speed * dt);
  for (const cloud of world.clouds) cloud.x = wrapX(cloud.x + cloud.speed * dt);
  for (const bird of world.birds) {
    bird.phase += bird.speed * dt;
    bird.x = wrapX(bird.x + Math.cos(bird.phase) * 6 * dt);
  }
  world.gustTimer -= dt;
  if (world.gustTimer <= 0) {
    world.gustTimer = range(random, 6, 11);
    world.windTarget = range(random, -8 * windScale, 6 * windScale);
  }
  world.wind += (world.windTarget - world.wind) * Math.min(1, dt * 0.35);
}

/** Re-arm every ring for a new lap. */
export function rearmRings(world) {
  for (const ring of world.rings) ring.taken = false;
  world.lap += 1;
}

/** Points value of one ring, kept here so the HUD and the scorer agree. */
export function ringPoints() {
  return RING_POINTS;
}

/** The contracts list, re-exported for the game module. */
export function contracts() {
  return CONTRACTS;
}

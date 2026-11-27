// Island Courier: tuning, islands and delivery contracts.
// One unit is one metre, one second is one second. Speeds are m/s;
// the HUD converts to knots (1 m/s = 1.94384 kt) and feet for display.

/** Length of the archipelago; the world wraps around it, so the plane always flies east. */
export const WORLD_LENGTH = 12000;
/** Sea level altitude, in metres. */
export const SEA_LEVEL = 0;
/** Fixed physics step, in seconds. */
export const STEP = 1 / 60;
/** Best-score key in localStorage. */
export const BEST_KEY = 'island-courier-best';

/** Flight model. */
export const FLIGHT = {
  /** Minimum speed for lift; below this the wing stalls. */
  stallSpeed: 26,
  /** Speed needed to lift off a runway. */
  takeoffSpeed: 30,
  /** Top speed at full throttle, m/s. */
  maxSpeed: 85,
  /** Speed at idle throttle, m/s. */
  minSpeed: 20,
  /** How fast speed chases its throttle target in the air. */
  airAccel: 3.5,
  /** How fast speed builds on the runway. */
  groundAccel: 6.0,
  /** Pitch change rate, degrees per second. */
  pitchRate: 38,
  /** Pitch change rate while stalled. */
  stallPitchRate: 22,
  /** Weak auto-level drift toward 0 pitch, degrees per second. */
  autoLevel: 4,
  /** Maximum pitch, degrees. */
  maxPitch: 25,
  /** Base sink rate in level flight, m/s. */
  sink: 1.0,
  /** Extra sink while stalled, m/s. */
  stallSink: 5.0,
  /** Extra sink with the engine at idle, m/s. */
  idleSink: 1.5,
  /** Fuel burn at full throttle, percent per second. */
  fuelFull: 1.35,
  /** Fuel burn at idle, percent per second. */
  fuelIdle: 0.25,
  /** Vertical speed that still counts as a gentle touchdown, m/s. */
  gentleVy: 5,
  /** Vertical speed that still counts as a rough (survivable) landing, m/s. */
  roughVy: 8,
  /** Maximum ground speed for a safe landing, m/s. */
  landingSpeed: 48,
  /** Maximum ground speed for a rough landing, m/s. */
  roughSpeed: 55,
};

/** The six islands, west to east. Runway islands have a flat coastal airstrip. */
export const ISLANDS = [
  { name: 'Đảo Cò', x: 600, halfWidth: 520, height: 78, runway: true, feature: 'palms' },
  { name: 'Đảo Dừa', x: 2600, halfWidth: 640, height: 118, runway: false, feature: 'huts' },
  { name: 'Côn Đảo', x: 4600, halfWidth: 700, height: 132, runway: true, feature: 'lighthouse' },
  { name: 'Đảo Cát', x: 6600, halfWidth: 560, height: 96, runway: false, feature: 'palms' },
  { name: 'Phú Quốc', x: 8600, halfWidth: 760, height: 124, runway: true, feature: 'huts' },
  { name: 'Đảo Rùa', x: 10600, halfWidth: 600, height: 88, runway: false, feature: 'palms' },
];

/** Airstrip shelf: flat ground at this height, on the west edge of a runway island. */
export const RUNWAY_HEIGHT = 4;
/** Fraction of the island half-width the shelf spans, from the west edge inward. */
export const RUNWAY_SPAN = [0.95, 0.45];

/** Delivery contracts of one day: pickup island index -> destination island index. */
export const CONTRACTS = [
  { cargo: 'Thuốc men', from: 0, to: 2, timeLimit: 150, payout: 400 },
  { cargo: 'Hải sản tươi', from: 2, to: 4, timeLimit: 170, payout: 550 },
  { cargo: 'Thư & bưu kiện', from: 4, to: 0, timeLimit: 190, payout: 700 },
];

/** Points for flying through a target ring, plus bonus seconds. */
export const RING_POINTS = 100;
export const RING_TIME_BONUS = 3;
/** Smooth-landing bonus and time bonus per second left on delivery. */
export const SMOOTH_LANDING_POINTS = 50;
export const TIME_BONUS_PER_SECOND = 5;
/** Day-complete bonus. */
export const DAY_BONUS = 500;
/** Damage from a rough landing and from a belly landing (gear up on a runway). */
export const ROUGH_DAMAGE = 20;
export const BELLY_DAMAGE = 30;

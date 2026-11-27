// Skyline Courier — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size. World distances are feet.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** World size in feet; the ground profile is a function of x over this span. */
export const WORLD = { width: 24000, seaLevel: 0 };

/** Knots to feet per second. */
export const KT_TO_FPS = 1.68781;

export const PLANE = {
  // Speeds in knots; the model works in feet per second and converts for the HUD.
  maxSpeedKt: 260,
  stallSpeedKt: 92,
  cruiseSpeedKt: 175,
  approachSpeedKt: 125,
  // Feet per second squared of thrust at full throttle.
  thrust: 64,
  // Drag coefficient: at full throttle the plane settles near maxSpeedKt.
  drag: 0.000296,
  // How much climbing bleeds speed (fraction of gravity along the flight path).
  climbBleed: 0.55,
  // Pitch authority, radians per second at full stick, scaled by speed.
  pitchRate: 1.7,
  // Feet per second of sink when the wing has no lift at all.
  sinkRate: 130,
  // Fuel: percent per second at idle, plus per second at full throttle.
  fuelIdle: 0.12,
  fuelFull: 0.5,
  // Landing limits: touch down inside these and it reads as a landing, not a crash.
  landMaxSinkFps: 14,
  landMaxSpeedKt: 150,
  landMaxPitchDeg: 10,
  // Damage taken per foot per second of sink beyond the landing limit on impact.
  crashDamagePerFps: 6,
  // Damage per second past the redline.
  overspeedDamage: 8,
};

export const MISSIONS = {
  ringRun: { rings: 8, ringPoints: 500, timeBonusPerSecond: 12, fuelBonus: 8 },
  courier: { pickupPoints: 400, deliveryPoints: 900, timeBonusPerSecond: 15 },
  landing: { touchdownPoints: 1000, timeBonusPerSecond: 10 },
};

export const PALETTE = {
  skyTop: '#2f6fb4',
  skyMid: '#7db8e8',
  skyLow: '#cfe8f7',
  sun: '#ffd66e',
  sunGlow: 'rgba(255, 214, 110, 0.35)',
  sea: '#2b7fb8',
  seaDeep: '#1d5c8a',
  sand: '#e3cf9a',
  grass: '#5f9e4d',
  grassDark: '#4c8a3e',
  hill: '#6d8f5a',
  rock: '#8a7f74',
  mountain: '#7c8aa0',
  mountainFar: '#93a7c4',
  city: '#5d6b7a',
  cityWindow: '#ffd66e',
  runway: '#3a3f47',
  runwayMark: '#f2f2e8',
  ring: '#ffcf3d',
  ringGlow: 'rgba(255, 207, 61, 0.45)',
  planeBody: '#e8543f',
  planeWing: '#f4f6f8',
  planeTrim: '#1f2a3a',
  hudPanel: 'rgba(10, 22, 36, 0.72)',
  hudText: '#eef6ff',
  hudAmber: '#ffcf3d',
  hudGreen: '#7be495',
  hudRed: '#ff6b5e',
  text: '#eef1f5',
  muted: '#b9c4d0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'skyline-courier.best';

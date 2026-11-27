// The screenshot scenes behind ?shot=cover|ring|landing. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (aim the nose at the next target, hold the speed the job needs, climb out of the ground),
// so the frame is what a short game really looks like and the same seed always gives the
// same frame.
import { STEP } from './config.js';
import { AIRFIELD_A, AIRFIELD_B } from './terrain.js';
import { FLIGHT_CRASHED, FLIGHT_LANDED, stepPlane } from './flight.js';
import { MISSION_COURIER, MISSION_LANDING, MISSION_RING, createMission, stepMission } from './missions.js';
import { SCREEN_DONE, SCREEN_OVER, SCREEN_PLAY } from './render.js';

const SAMPLE = STEP;
const MAX_SECONDS = 240;

/**
 * Autopilot: point the nose at the target with a little lead, hold the target speed with
 * the throttle, climb hard whenever the ground gets close, and climb early for high ground
 * ahead so a ridge is cleared, not met.
 */
function autopilot(plane, terrain, mission, targetSpeedKt) {
  const target = mission.nextTarget;
  const ground = terrain.groundHeight(plane.x);
  const agl = plane.y - ground;
  let desiredPitch = 0;
  if (agl < 220) {
    desiredPitch = 0.35;
  } else if (target) {
    const dx = target.x - plane.x;
    const dy = target.y - plane.y;
    desiredPitch = Math.max(-0.5, Math.min(0.5, Math.atan2(dy, Math.max(50, dx)) * 1.1));
    if (dx < 0) desiredPitch = 0.15;
  }
  // Look ahead: stay 300 ft above the highest ground in the next 1500 ft.
  let highestAhead = ground;
  for (let ahead = 250; ahead <= 1500; ahead += 250) {
    highestAhead = Math.max(highestAhead, terrain.groundHeight(plane.x + ahead));
  }
  if (plane.y < highestAhead + 300) desiredPitch = Math.max(desiredPitch, 0.42);
  const pitchError = desiredPitch - plane.pitch;
  const steer = Math.max(-1, Math.min(1, pitchError * 4));
  let throttleDelta = 0;
  if (plane.speedKt < targetSpeedKt - 5) throttleDelta = 1;
  else if (plane.speedKt > targetSpeedKt + 5) throttleDelta = -1;
  // Climbing for terrain takes full power.
  if (desiredPitch >= 0.42 && plane.speedKt < targetSpeedKt + 10) throttleDelta = 1;
  return { steer, throttleDelta };
}

function onRunwayAt(plane, terrain) {
  const ground = terrain.groundHeight(plane.x);
  const overA = plane.x >= AIRFIELD_A.x && plane.x <= AIRFIELD_A.x + AIRFIELD_A.width;
  const overB = plane.x >= AIRFIELD_B.x && plane.x <= AIRFIELD_B.x + AIRFIELD_B.width;
  return (overA || overB) && plane.y <= ground + 2;
}

/** Fly the world forward until `stop` says the scene is ready, or the limit runs out. */
function flyForward(plane, mission, terrain, seconds, targetSpeedKt, stop) {
  const steps = Math.min(seconds, MAX_SECONDS) / SAMPLE;
  for (let index = 0; index < steps; index += 1) {
    const { steer, throttleDelta } = autopilot(plane, terrain, mission, targetSpeedKt);
    const flight = stepPlane(plane, steer, throttleDelta, terrain.groundHeight, onRunwayAt(plane, terrain), SAMPLE);
    stepMission(mission, plane, terrain, SAMPLE);
    if (flight === FLIGHT_CRASHED || flight === FLIGHT_LANDED) break;
    if (stop && stop(plane, mission)) break;
  }
}

/**
 * Set the world to the named scene (cover, ring or landing; any other name is cover) and
 * return the screen to draw over it. The plane is read from the world after the reset, so
 * the autopilot flies the plane the renderer draws.
 */
export function stageShot(name, world) {
  const { terrain } = world;
  if (name === 'ring') {
    world.resetMission(MISSION_RING);
    flyForward(world.plane, world.mission, terrain, 60, 175, (p, m) => m.ringsPassed >= 2);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'landing') {
    world.resetMission(MISSION_LANDING);
    // Cross the island, clear the ridge, and settle onto the final approach to Ridge
    // Field, with the runway ahead in frame.
    flyForward(world.plane, world.mission, terrain, 220, 140, (p) => {
      const threshold = AIRFIELD_B.x + 300;
      return p.x > 16600 && p.x < threshold - 200 && p.y < 950;
    });
    return { screen: SCREEN_PLAY };
  }
  // Cover: the ring course, mid-flight over the city with the next ring ahead.
  world.resetMission(MISSION_RING);
  flyForward(world.plane, world.mission, terrain, 60, 175, (p, m) => m.ringsPassed >= 1 && p.x > 4800);
  return { screen: SCREEN_PLAY };
}

export { SCREEN_DONE, SCREEN_OVER };
export const __shotKinds = [MISSION_RING, MISSION_COURIER, MISSION_LANDING];

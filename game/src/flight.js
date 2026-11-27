// The aeroplane itself: throttle, pitch, speed, fuel and damage. A simple arcade model —
// speed runs along the nose, climbing bleeds speed, and below stall speed the wing stops
// lifting and the plane sinks — so a pilot who guards the throttle and the turn wins.
import { KT_TO_FPS, PLANE, STEP } from './config.js';
import { AIRFIELD_A } from './terrain.js';

export const FLIGHT_OK = 0;
export const FLIGHT_LANDED = 1;
export const FLIGHT_CRASHED = 2;

/** Fresh plane state, parked on Harbour Field's runway, engine off. */
export function createPlane() {
  return {
    x: AIRFIELD_A.x + 300,
    y: 60,
    pitch: 0, // radians, nose up positive
    speedKt: 0,
    throttle: 0,
    fuel: 100,
    damage: 0,
    onGround: true,
    airborne: false,
    verticalSpeedFps: 0,
    headingDeg: 90,
    crashed: false,
    landed: false,
    crashCause: '',
    touchdownSinkFps: 0,
    touchdownSpeedKt: 0,
  };
}

/**
 * Advance the plane one fixed step. `steer` is -1..1 (pull up positive), `throttleDelta`
 * is -1..1 for the throttle lever, `groundAt` gives the terrain height under an x, and
 * `onRunway` whether the wheels are over a runway strip. Returns FLIGHT_OK, FLIGHT_LANDED
 * or FLIGHT_CRASHED.
 */
export function stepPlane(plane, steer, throttleDelta, groundAt, onRunway, dt = STEP) {
  if (plane.crashed || plane.landed) return plane.landed ? FLIGHT_LANDED : FLIGHT_CRASHED;

  // Throttle lever: half a second from idle to full.
  plane.throttle = Math.min(1, Math.max(0, plane.throttle + throttleDelta * dt * 2));

  // Pitch authority grows with speed; at a standstill the stick does nothing.
  const speedFps = plane.speedKt * KT_TO_FPS;
  const authority = 0.25 + 0.75 * Math.min(1, speedFps / (PLANE.cruiseSpeedKt * KT_TO_FPS));
  plane.pitch += steer * PLANE.pitchRate * authority * dt;
  plane.pitch = Math.max(-0.9, Math.min(0.9, plane.pitch));
  // On the ground the nose stays level until rotation speed.
  if (plane.onGround) plane.pitch = Math.max(0, plane.pitch) * (plane.speedKt > 70 ? 1 : 0.2);

  // Speed along the nose: thrust fights drag, climbing bleeds speed, diving gains it.
  const thrust = plane.throttle * PLANE.thrust;
  const drag = PLANE.drag * speedFps * speedFps;
  const gravityAlongPath = 32 * Math.sin(plane.pitch) * PLANE.climbBleed;
  let nextSpeedFps = speedFps + (thrust - drag - gravityAlongPath) * dt;
  nextSpeedFps = Math.max(0, nextSpeedFps);

  // Lift: below stall speed the wing gives up and the plane sinks.
  const lift = Math.min(1, (nextSpeedFps / (PLANE.stallSpeedKt * KT_TO_FPS)) ** 2);
  const sink = (1 - lift) * PLANE.sinkRate;
  const vx = nextSpeedFps * Math.cos(plane.pitch);
  const vy = nextSpeedFps * Math.sin(plane.pitch) - sink;
  plane.verticalSpeedFps = vy;

  plane.x += vx * dt;
  if (plane.onGround) {
    // Rolling: the wheels hold the plane on the strip until rotation speed, then it lifts.
    plane.y = groundAt(plane.x);
    plane.verticalSpeedFps = 0;
    if (nextSpeedFps > 75 * KT_TO_FPS && plane.pitch > 0.08 && vy > 0) {
      plane.onGround = false;
      plane.airborne = true;
      plane.y += vy * dt;
    }
  } else {
    plane.y += vy * dt;
  }
  plane.speedKt = nextSpeedFps / KT_TO_FPS;
  plane.headingDeg = 90 - (plane.pitch * 180) / Math.PI;

  // Fuel burns faster the harder the throttle is worked.
  plane.fuel = Math.max(0, plane.fuel - (PLANE.fuelIdle + plane.throttle * PLANE.fuelFull) * dt);
  if (plane.fuel <= 0 && plane.throttle > 0) plane.throttle = 0;

  // Overspeed past the redline strains the airframe.
  if (plane.speedKt > PLANE.maxSpeedKt) {
    plane.damage = Math.min(100, plane.damage + PLANE.overspeedDamage * dt);
  }
  if (plane.damage >= 100) {
    plane.crashed = true;
    plane.crashCause = 'The airframe broke up past the redline.';
    return FLIGHT_CRASHED;
  }

  // Keep the plane inside the island.
  if (plane.x < 100) plane.x = 100;
  if (plane.x > 23900) plane.x = 23900;

  // Ground contact (a plane already rolling on its wheels is handled above).
  const ground = groundAt(plane.x);
  if (!plane.onGround && plane.y <= ground) {
    plane.y = ground;
    const sinkFps = Math.max(0, -vy);
    const gentle = sinkFps <= PLANE.landMaxSinkFps
      && plane.speedKt <= PLANE.landMaxSpeedKt
      && Math.abs(plane.pitch) <= (PLANE.landMaxPitchDeg * Math.PI) / 180;
    if (onRunway && gentle) {
      plane.onGround = true;
      plane.landed = true;
      plane.touchdownSinkFps = sinkFps;
      plane.touchdownSpeedKt = plane.speedKt;
      return FLIGHT_LANDED;
    }
    if (onRunway && sinkFps <= PLANE.landMaxSinkFps * 2.2 && plane.speedKt <= PLANE.landMaxSpeedKt * 1.2) {
      // A hard runway landing: it counts, but it hurts.
      plane.damage = Math.min(100, plane.damage + (sinkFps - PLANE.landMaxSinkFps) * PLANE.crashDamagePerFps);
      plane.onGround = true;
      plane.landed = true;
      plane.touchdownSinkFps = sinkFps;
      plane.touchdownSpeedKt = plane.speedKt;
      return FLIGHT_LANDED;
    }
    plane.crashed = true;
    plane.crashCause = onRunway
      ? `Came down too hard on the runway (${Math.round(sinkFps)} ft/s).`
      : `Flew into the ${plane.y <= 30 ? 'sea' : 'ground'} at ${Math.round(plane.speedKt)} kt.`;
    return FLIGHT_CRASHED;
  }

  if (plane.y > ground + 5) plane.airborne = true;
  return FLIGHT_OK;
}

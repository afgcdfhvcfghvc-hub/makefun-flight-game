// The three sorties. Each one is a different job for the same aeroplane: a ring course that
// rewards a steady hand, a courier run that rewards a plan, and a landing that rewards
// patience. A mission tracks its own objectives, its score and what the HUD should say.
import { MISSIONS } from './config.js';
import { AIRFIELD_A, AIRFIELD_B } from './terrain.js';

export const MISSION_RING = 'ring';
export const MISSION_COURIER = 'courier';
export const MISSION_LANDING = 'landing';

export const MISSION_INFO = {
  [MISSION_RING]: {
    name: 'Ring Run',
    blurb: 'Thread all 8 rings over the island. Smooth throttle, gentle turns — the clock and the fuel both count.',
  },
  [MISSION_COURIER]: {
    name: 'Courier Run',
    blurb: 'Pick up the parcel low over Harbour Field, then drop it low over Ridge Field. Fast and low wins.',
  },
  [MISSION_LANDING]: {
    name: 'Landing Approach',
    blurb: 'Take off from Harbour Field, cross the island and put her down on Ridge Field. Soft and centred scores best.',
  },
};

/** Fresh mission state for the chosen sortie. */
export function createMission(kind, terrain) {
  const state = {
    kind,
    score: 0,
    time: 0,
    done: false,
    failed: false,
    message: '',
    objective: '',
    nextTarget: null,
    ringsPassed: 0,
    hasParcel: false,
    delivered: false,
    landingQuality: null,
  };
  if (kind === MISSION_RING) {
    state.objective = 'Fly through ring 1 of 8';
    state.nextTarget = terrain.rings[0];
  } else if (kind === MISSION_COURIER) {
    state.objective = 'Pick up the parcel low over Harbour Field';
    state.nextTarget = terrain.pickup;
  } else {
    state.objective = 'Take off, then land on Ridge Field';
    state.nextTarget = { x: AIRFIELD_B.x + AIRFIELD_B.width / 2, y: terrain.groundHeight(AIRFIELD_B.x + 800) + 500, radius: 220 };
  }
  return state;
}

/** Distance from the plane to a ring or zone centre. */
function distanceTo(plane, target) {
  return Math.hypot(plane.x - target.x, plane.y - target.y);
}

/**
 * Advance a mission one step. Returns a short event line for the HUD when something
 * happens (a ring, a pickup, a delivery), otherwise ''.
 */
export function stepMission(mission, plane, terrain, dt) {
  if (mission.done || mission.failed) return '';
  mission.time += dt;
  const ground = terrain.groundHeight(plane.x);

  if (mission.kind === MISSION_RING) {
    const ring = terrain.rings[mission.ringsPassed];
    if (!ring) return '';
    if (distanceTo(plane, ring) < ring.radius) {
      ring.passed = true;
      mission.ringsPassed += 1;
      mission.score += MISSIONS.ringRun.ringPoints;
      if (mission.ringsPassed >= terrain.rings.length) {
        mission.done = true;
        const timeBonus = Math.max(0, Math.round((240 - mission.time) * MISSIONS.ringRun.timeBonusPerSecond));
        const fuelBonus = Math.round(plane.fuel * MISSIONS.ringRun.fuelBonus);
        mission.score += timeBonus + fuelBonus;
        mission.message = `Course complete! Time bonus ${timeBonus}, fuel bonus ${fuelBonus}.`;
        mission.objective = 'Course complete';
        mission.nextTarget = null;
        return `Ring 8 of 8 — ${mission.message}`;
      }
      const next = terrain.rings[mission.ringsPassed];
      mission.objective = `Fly through ring ${mission.ringsPassed + 1} of 8`;
      mission.nextTarget = next;
      return `Ring ${mission.ringsPassed} of 8 — +${MISSIONS.ringRun.ringPoints}`;
    }
    return '';
  }

  if (mission.kind === MISSION_COURIER) {
    if (!mission.hasParcel) {
      if (distanceTo(plane, terrain.pickup) < terrain.pickup.radius && plane.y - ground < 320) {
        mission.hasParcel = true;
        mission.score += MISSIONS.courier.pickupPoints;
        mission.objective = 'Parcel aboard — deliver it low over Ridge Field';
        mission.nextTarget = terrain.delivery;
        return `Parcel aboard — +${MISSIONS.courier.pickupPoints}`;
      }
      return '';
    }
    if (distanceTo(plane, terrain.delivery) < terrain.delivery.radius && plane.y - ground < 320) {
      mission.delivered = true;
      mission.done = true;
      const timeBonus = Math.max(0, Math.round((180 - mission.time) * MISSIONS.courier.timeBonusPerSecond));
      mission.score += MISSIONS.courier.deliveryPoints + timeBonus;
      mission.message = `Delivered in ${Math.round(mission.time)}s — time bonus ${timeBonus}.`;
      mission.objective = 'Delivered';
      mission.nextTarget = null;
      return `Delivered — +${MISSIONS.courier.deliveryPoints}`;
    }
    return '';
  }

  // Landing: the flight model reports the touchdown; grade it here.
  if (mission.kind === MISSION_LANDING) {
    if (plane.landed) {
      const centre = AIRFIELD_B.x + AIRFIELD_B.width / 2;
      const offset = Math.abs(plane.x - centre);
      const sinkScore = Math.max(0, 1 - plane.touchdownSinkFps / 14);
      const speedScore = Math.max(0, 1 - Math.max(0, plane.touchdownSpeedKt - 100) / 50);
      const centreScore = Math.max(0, 1 - offset / (AIRFIELD_B.width / 2));
      const quality = Math.round(((sinkScore + speedScore + centreScore) / 3) * 100);
      mission.landingQuality = quality;
      const timeBonus = Math.max(0, Math.round((240 - mission.time) * MISSIONS.landing.timeBonusPerSecond));
      mission.score += Math.round(MISSIONS.landing.touchdownPoints * (quality / 100)) + timeBonus;
      mission.done = true;
      mission.message = `Landed! Quality ${quality}% — sink ${Math.round(plane.touchdownSinkFps)} ft/s at ${Math.round(plane.touchdownSpeedKt)} kt.`;
      mission.objective = 'Landed';
      mission.nextTarget = null;
      return mission.message;
    }
    if (plane.airborne && !mission.hasParcel) {
      mission.objective = 'Now land on Ridge Field — keep it slow and level';
      mission.hasParcel = true; // reused as "airborne" flag for the landing sortie
      mission.nextTarget = { x: AIRFIELD_B.x + AIRFIELD_B.width / 2, y: terrain.groundHeight(AIRFIELD_B.x + 800) + 500, radius: 220 };
    }
    return '';
  }
  return '';
}

/** The sortie is over when the mission is done or the plane is down. */
export function missionOver(mission, plane) {
  return mission.done || plane.crashed || (plane.landed && mission.kind !== MISSION_LANDING);
}

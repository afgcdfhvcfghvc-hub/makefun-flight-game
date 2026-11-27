// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, mission complete and
// crashed.
//
// ?seed=N fixes the island. ?shot=cover|ring|landing (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { buildTerrain } from './terrain.js';
import { createPlane, stepPlane, FLIGHT_CRASHED, FLIGHT_LANDED } from './flight.js';
import { MISSION_COURIER, MISSION_LANDING, MISSION_RING, createMission, missionOver, stepMission } from './missions.js';
import { ACTION_CONFIRM, ACTION_MISSION_NEXT, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_DONE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
const MISSION_ORDER = [MISSION_RING, MISSION_COURIER, MISSION_LANDING];

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const terrain = buildTerrain(seed);
const renderer = createRenderer(canvas);
const sound = createSound();

/** The whole playable state: the plane, the sortie and the island it flies over. */
function createWorld() {
  const plane = createPlane();
  const mission = createMission(MISSION_RING, terrain);
  return {
    plane,
    terrain,
    mission,
    missionKind: MISSION_RING,
    /** Start a fresh sortie of the given kind on the same island. */
    resetMission(kind) {
      this.plane = createPlane();
      for (const ring of terrain.rings) ring.passed = false;
      this.mission = createMission(kind, terrain);
      this.missionKind = kind;
    },
  };
}

const world = createWorld();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  renderer.snapCamera(world.plane);
  let painted = 0;
  // Paint a few frames so the frame is the settled scene, then mark it ready.
  const FRAMES_TO_SETTLE = 4;
  function paint() {
    renderer.draw(
      {
        plane: world.plane,
        mission: world.mission,
        terrain: world.terrain,
        time: 12,
        eventLine: '',
        eventAge: 99,
        best: readBest(),
      },
      scene.screen,
    );
    painted += 1;
    if (painted < FRAMES_TO_SETTLE) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let time = 0;
  let eventLine = '';
  let eventAge = 99;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each event.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.resetMission(world.missionKind);
    accumulator = 0;
    eventLine = '';
    eventAge = 99;
    screen = SCREEN_PLAY;
    sound.unlock();
    announce(`Flying ${world.missionKind}. ${world.mission.objective}.`);
  }

  function endGame(crashed) {
    screen = crashed ? SCREEN_OVER : SCREEN_DONE;
    if (world.mission.score > best) {
      best = world.mission.score;
      saveBest(best);
    }
    announce(crashed
      ? `Crashed. ${world.plane.crashCause} Score ${world.mission.score}.`
      : `Sortie complete. Score ${world.mission.score}. Best ${best}.`);
  }

  function cycleMission() {
    const index = MISSION_ORDER.indexOf(world.missionKind);
    world.missionKind = MISSION_ORDER[(index + 1) % MISSION_ORDER.length];
    world.resetMission(world.missionKind);
    announce(`Sortie: ${world.missionKind}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      sound.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_DONE) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Flying.');
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Flying.');
      }
    }
    if (actions & ACTION_MISSION_NEXT && screen !== SCREEN_PLAY) cycleMission();
  }

  function handleNumberKeys(event) {
    if (screen !== SCREEN_TITLE && screen !== SCREEN_OVER && screen !== SCREEN_DONE) return;
    const kinds = { Digit1: MISSION_RING, Digit2: MISSION_COURIER, Digit3: MISSION_LANDING };
    const kind = kinds[event.code];
    if (kind) {
      world.missionKind = kind;
      world.resetMission(kind);
    }
  }
  window.addEventListener('keydown', handleNumberKeys);

  function step() {
    time += STEP;
    if (screen === SCREEN_TITLE) return;
    const flight = stepPlane(
      world.plane,
      input.steer(),
      input.throttleDelta(),
      terrain.groundHeight,
      isOverRunway(world.plane),
      STEP,
    );
    const event = stepMission(world.mission, world.plane, terrain, STEP);
    if (event) {
      eventLine = event;
      eventAge = 0;
      announce(event);
      if (event.startsWith('Ring') || event.startsWith('Parcel') || event.startsWith('Delivered')) sound.ring();
    }
    sound.engine(world.plane.throttle, world.plane.speedKt);
    if (flight === FLIGHT_CRASHED) {
      sound.crash();
      endGame(true);
    } else if (flight === FLIGHT_LANDED) {
      sound.land();
      // Any touchdown ends the sortie: graded in the landing sortie, kept as flown in the others.
      endGame(false);
    } else if (missionOver(world.mission, world.plane)) {
      endGame(false);
    }
  }

  function isOverRunway(plane) {
    const ground = terrain.groundHeight(plane.x);
    const overA = plane.x >= 900 && plane.x <= 2400;
    const overB = plane.x >= 16900 && plane.x <= 18500;
    return (overA || overB) && plane.y <= ground + 2;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    eventAge += 1 / 60;
    renderer.draw(
      {
        plane: world.plane,
        mission: world.mission,
        terrain,
        time,
        eventLine,
        eventAge,
        best,
        missionKind: world.missionKind,
      },
      screen,
    );
  }

  // Leaving the tab pauses a running game rather than letting the plane fly unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Skyline Courier. Pick a sortie with 1, 2 or 3, then press Space to fly.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

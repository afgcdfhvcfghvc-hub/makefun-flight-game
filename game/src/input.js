// Keyboard and mouse input. Held keys steer and work the throttle; one-shot presses
// (start, pause) are queued as bit flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice. The mouse steers too: hold the left
// button and the nose follows the pointer, and the wheel works the throttle.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MISSION_NEXT = 4;

const PITCH_UP = new Set(['ArrowUp', 'KeyW']);
const PITCH_DOWN = new Set(['ArrowDown', 'KeyS']);
const THROTTLE_UP = new Set(['ArrowRight', 'KeyD']);
const THROTTLE_DOWN = new Set(['ArrowLeft', 'KeyA']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const NEXT = new Set(['KeyM', 'Tab']);

export function createInput(canvas) {
  let pitchUp = false;
  let pitchDown = false;
  let throttleUp = false;
  let throttleDown = false;
  let actions = 0;
  let mouseSteer = 0;
  let mouseActive = false;
  let wheelDelta = 0;

  window.addEventListener('keydown', (event) => {
    if (PITCH_UP.has(event.code)) pitchUp = true;
    else if (PITCH_DOWN.has(event.code)) pitchDown = true;
    else if (THROTTLE_UP.has(event.code)) throttleUp = true;
    else if (THROTTLE_DOWN.has(event.code)) throttleDown = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (NEXT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MISSION_NEXT;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (PITCH_UP.has(event.code)) pitchUp = false;
    else if (PITCH_DOWN.has(event.code)) pitchDown = false;
    else if (THROTTLE_UP.has(event.code)) throttleUp = false;
    else if (THROTTLE_DOWN.has(event.code)) throttleDown = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    pitchUp = false;
    pitchDown = false;
    throttleUp = false;
    throttleDown = false;
    mouseActive = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    mouseActive = true;
    mouseSteer = steerFromPointer(event);
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (mouseActive) mouseSteer = steerFromPointer(event);
  });
  canvas.addEventListener('pointerup', () => {
    mouseActive = false;
    mouseSteer = 0;
  });
  canvas.addEventListener('wheel', (event) => {
    wheelDelta += event.deltaY < 0 ? 1 : -1;
    event.preventDefault();
  }, { passive: false });

  // The pointer steers the nose toward where it sits relative to the plane's screen spot:
  // above the plane pulls up, below it pushes down, scaled by how far off it is.
  function steerFromPointer(event) {
    const rect = canvas.getBoundingClientRect();
    const y = (event.clientY - rect.top) / rect.height;
    const dy = 0.42 - y;
    return Math.max(-1, Math.min(1, dy * 4));
  }

  return {
    /** -1..1: pull up positive, from keys or the mouse. */
    steer() {
      if (mouseActive && mouseSteer !== 0) return mouseSteer;
      return (pitchUp ? 1 : 0) - (pitchDown ? 1 : 0);
    },
    /** -1..1: throttle lever, from keys or the wheel. */
    throttleDelta() {
      let delta = (throttleUp ? 1 : 0) - (throttleDown ? 1 : 0);
      if (wheelDelta !== 0) {
        delta += wheelDelta * 0.25;
        wheelDelta = 0;
      }
      return Math.max(-1, Math.min(1, delta));
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}

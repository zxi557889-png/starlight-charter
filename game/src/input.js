// Starlight Charter — input: keyboard thrust and steering, mouse clicks
// that set a course, and the action keys (scan, sell, refuel, pause,
// confirm). The main loop pulls a fresh snapshot every frame; actions are
// edge-triggered, so holding a key never fires twice.

export const ACTION_NONE = 0;
/** Confirm: launch from the title screen, or fly again after the end. */
export const ACTION_CONFIRM = 1;
/** Pause or resume. */
export const ACTION_PAUSE = 2;
/** Fire a scan pulse. */
export const ACTION_SCAN = 4;
/** Sell ore at the station. */
export const ACTION_SELL = 8;
/** Buy fuel at the station. */
export const ACTION_REFUEL = 16;
/** Restart the charter from the pause or end screen. */
export const ACTION_RESTART = 32;

/** Keys that thrust, steer, or act — the ones the page must not scroll on. */
const HANDLED_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ',
  'w', 'a', 's', 'd', 'W', 'A', 'S', 'D',
  'e', 'E', 'f', 'F', 'c', 'C', 'p', 'P', 'r', 'R',
]);

export function createInput(canvas, toWorld) {
  const keys = new Set();
  let actions = ACTION_NONE;
  let waypoint = null;

  function keyDown(event) {
    if (!HANDLED_KEYS.has(event.key)) return;
    event.preventDefault();
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === ' ') actions |= ACTION_CONFIRM;
    else if (event.key === 'p' || event.key === 'P') actions |= ACTION_PAUSE;
    else if (event.key === 'e' || event.key === 'E') actions |= ACTION_SCAN;
    else if (event.key === 'c' || event.key === 'C') actions |= ACTION_SELL;
    else if (event.key === 'f' || event.key === 'F') actions |= ACTION_REFUEL;
    else if (event.key === 'r' || event.key === 'R') actions |= ACTION_RESTART;
  }

  function keyUp(event) {
    keys.delete(event.key.toLowerCase());
  }

  function blur() {
    keys.clear();
    // A key pressed as the window loses focus must not fire when the player
    // comes back: drop any action it queued as well.
    actions = ACTION_NONE;
  }

  /** A click on the chart sets a course; a click anywhere also confirms. */
  function click(event) {
    const rect = canvas.getBoundingClientRect();
    const screenX = event.clientX - rect.left;
    const screenY = event.clientY - rect.top;
    waypoint = toWorld(screenX, screenY);
    actions |= ACTION_CONFIRM;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', blur);
  canvas.addEventListener('click', click);

  /** Thrust along the ship's facing: W / Up forward, S / Down reverse. */
  function thrust() {
    if (keys.has('w') || keys.has('arrowup')) return 1;
    if (keys.has('s') || keys.has('arrowdown')) return -1;
    return 0;
  }

  /** Steering: A / Left turns one way, D / Right the other. */
  function steer() {
    if (keys.has('a') || keys.has('arrowleft')) return -1;
    if (keys.has('d') || keys.has('arrowright')) return 1;
    return 0;
  }

  /** The actions pressed since the last call, then cleared. */
  function takeActions() {
    const taken = actions;
    actions = ACTION_NONE;
    return taken;
  }

  /** The click waypoint set since the last call, then cleared. */
  function takeWaypoint() {
    const taken = waypoint;
    waypoint = null;
    return taken;
  }

  return { thrust, steer, takeActions, takeWaypoint };
}

// Starlight Charter — boot and the one loop: input is read every frame, the
// world advances in fixed 1/60 s steps (several in a slow frame, none in a
// fast one), and the renderer paints what is there. The game moves between
// four screens: title, play, paused and charter over.
//
// ?seed=N (or ?seed=name) fixes the chart. ?shot=start|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { createRandom, hashSeed } from './random.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_SCAN } from './world.js';
import {
  ACTION_CONFIRM,
  ACTION_PAUSE,
  ACTION_REFUEL,
  ACTION_RESTART,
  ACTION_SCAN,
  ACTION_SELL,
  createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = params.get('seed') ?? '';
const seedNumber = Number.parseInt(seedParam, 10);
// A seed is a number (?seed=1) or a name (?seed=ember): a name hashes to
// the same chart every time, so a chart can be shared by word of mouth.
const seed = Number.isInteger(seedNumber) && seedParam.trim() !== '' ? seedNumber : (seedParam === '' ? Math.floor(Math.random() * 4294967296) : hashSeed(seedParam));

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

/** The camera follows the ship, so a screen point becomes a chart point. */
function screenToWorld(screenX, screenY) {
  const rect = canvas.getBoundingClientRect();
  const viewW = rect.width;
  const viewH = rect.height;
  const camX = Math.max(0, Math.min(WORLD_WIDTH - viewW, world.state.ship.x - viewW / 2));
  const camY = Math.max(0, Math.min(WORLD_HEIGHT - viewH, world.state.ship.y - viewH / 2));
  return { x: screenX + camX, y: screenY + camY };
}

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

/** A charter's score: systems charted count most, ore delivered next. */
function charterScore() {
  return world.state.chartedCount * 100 + world.state.delivered;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.state.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, screenToWorld);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Chart five systems and deliver 40 ore.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const score = charterScore();
    if (score > best) {
      best = score;
      saveBest(best);
    }
    announce(world.state.won
      ? `Charter complete. ${world.state.chartedCount} systems, ${world.state.delivered} ore delivered.`
      : `Charter lost. ${world.state.chartedCount} systems charted, ${world.state.delivered} ore delivered.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const waypoint = input.takeWaypoint();
    if (waypoint) world.setWaypoint(waypoint.x, waypoint.y);
    if (actions & ACTION_RESTART && (screen === SCREEN_PAUSED || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_SCAN) {
        const events = world.scan();
        if (events & EVENT_SCAN) announce('Scan pulse fired.');
      }
      if (actions & ACTION_SELL) world.dockSell();
      if (actions & ACTION_REFUEL) world.dockRefuel();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0, 0, false);
      return;
    }
    const waypoint = world.state.waypoint;
    const events = world.step(STEP, input.thrust(), input.steer(), waypoint !== null);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) announce(`Asteroid strike. Hull ${Math.round(world.state.hull)}.`);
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
    renderer.draw(world.state, screen, best, world.state.time);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starlight Charter. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

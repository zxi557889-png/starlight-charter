// Starlight Charter — the screenshot scenes behind ?shot=start|play|end.
// Each one plays the real rules forward from a fresh world for a fixed
// number of steps, steered by an autopilot that flies like a careful player:
// it charts the nearest uncharted star, harvests the nearest scanned world,
// keeps an eye on the tank, and comes home to sell. The same seed always
// gives the same frame.

import { DOCK_RANGE, HARVEST_RANGE, ORE_GOAL, SCAN_RANGE, STATION, STEP } from './config.js';
import { EVENT_HIT, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 30;
const END_LIMIT_SECONDS = 900;
const SAMPLE = STEP;
/** A hold worth coming home for: sell at 12 ore rather than haul a full
 *  hold through the belt and risk losing it with the ship. */
const SELL_AT_ORE = 12;
/** Dodge a rock closer than this, in world units. */
const DODGE_RANGE = 150;
/** After a hit, stay away from that world for this many seconds: fleeing
 *  back into the same rock stream is how charters die. */
const AVOID_SECONDS = 60;
/** Worlds the autopilot is steering clear of, with the time the avoidance ends. */
const avoidedUntil = new Map();

/** Is `world` off limits right now, because the ship was just hit over it? */
function isAvoided(world, time) {
  const until = avoidedUntil.get(world);
  if (until === undefined) return false;
  if (time >= until) {
    avoidedUntil.delete(world);
    return false;
  }
  return true;
}

/** Pick what the autopilot flies toward next, by the charter's priorities. */
function pickTarget(state) {
  const ship = state.ship;
  const distanceTo = (x, y) => Math.hypot(x - ship.x, y - ship.y);

  // A tank running low comes first: the nearest scanned ice world, or home.
  if (state.fuel < 45) {
    let bestIce = null;
    let bestDistance = Infinity;
    for (const system of state.systems) {
      for (const world of system.worlds) {
        if (world.kind !== 'ice' || !world.scanned || world.remaining <= 0) continue;
        if (isAvoided(world, state.time)) continue;
        const distance = distanceTo(world.x, world.y);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestIce = world;
        }
      }
    }
    if (bestIce) return { x: bestIce.x, y: bestIce.y, kind: 'ice', world: bestIce };
    return { x: STATION.x, y: STATION.y, kind: 'station', world: null };
  }

  // A hold worth selling comes home: bank the ore, refuel, fly back out.
  if (state.ore >= SELL_AT_ORE) {
    return { x: STATION.x, y: STATION.y, kind: 'station', world: null };
  }

  // Work what is close before flying on: a scanned world with yield within
  // reach is harvested now, so the route pays for itself as it goes.
  let bestNear = null;
  let bestDistance = Infinity;
  for (const system of state.systems) {
    for (const world of system.worlds) {
      if (!world.scanned || world.remaining <= 0 || world.kind === 'relic') continue;
      if (isAvoided(world, state.time)) continue;
      const distance = distanceTo(world.x, world.y);
      if (distance < 700 && distance < bestDistance) {
        bestDistance = distance;
        bestNear = world;
      }
    }
  }
  if (bestNear) return { x: bestNear.x, y: bestNear.y, kind: bestNear.kind, world: bestNear };

  // The nearest uncharted star is the next thing on the chart.
  let bestStar = null;
  bestDistance = Infinity;
  for (const system of state.systems) {
    if (system.charted) continue;
    const distance = distanceTo(system.x, system.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestStar = system;
    }
  }
  if (bestStar) return { x: bestStar.x, y: bestStar.y, kind: 'star', world: null };

  // Then the nearest scanned world with something left to take.
  let bestWorld = null;
  bestDistance = Infinity;
  for (const system of state.systems) {
    for (const world of system.worlds) {
      if (!world.scanned || world.remaining <= 0 || world.kind === 'relic') continue;
      if (isAvoided(world, state.time)) continue;
      const distance = distanceTo(world.x, world.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestWorld = world;
      }
    }
  }
  if (bestWorld) return { x: bestWorld.x, y: bestWorld.y, kind: bestWorld.kind, world: bestWorld };

  return { x: STATION.x, y: STATION.y, kind: 'station', world: null };
}

/** The nearest rock within `range` of the ship, with its clearance, if any. */
function nearestThreat(state, range) {
  const ship = state.ship;
  let best = null;
  let bestDistance = Infinity;
  for (const rock of state.asteroids) {
    const distance = Math.hypot(rock.x - ship.x, rock.y - ship.y) - rock.radius;
    if (distance < range && distance < bestDistance) {
      bestDistance = distance;
      best = rock;
    }
  }
  return best === null ? null : { rock: best, distance: bestDistance };
}

/** Steer the ship toward `angle` and return the steering input for it. */
function steerToward(ship, angle) {
  let turn = angle - ship.angle;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  return { steer: Math.max(-1, Math.min(1, turn * 2.5)), turn };
}

/** Is a scan worth firing right now: a star or a world in range, uncharted. */
function scanWorthFiring(state) {
  const ship = state.ship;
  for (const system of state.systems) {
    if (!system.charted && Math.hypot(system.x - ship.x, system.y - ship.y) < SCAN_RANGE) return true;
    for (const world of system.worlds) {
      if (!world.scanned && Math.hypot(world.x - ship.x, world.y - ship.y) < SCAN_RANGE) return true;
    }
  }
  return false;
}

/** One autopilot step: steer toward the target, thrust when lined up, park
 *  over a world to harvest it, scan when something is in range, and trade
 *  at the station when docked. Returns the step's events. */
function autopilotStep(world) {
  const state = world.state;
  const ship = state.ship;

  // Advance the world one step, and remember a hit: the world the ship was
  // working when it was hit goes on the avoid list for a minute.
  function stepChecked(thrust, steer) {
    const events = world.step(SAMPLE, thrust, steer, false);
    if ((events & EVENT_HIT) && state.harvestTarget) {
      avoidedUntil.set(state.harvestTarget, state.time + AVOID_SECONDS);
    }
    return events;
  }

  if (scanWorthFiring(state)) world.scan();

  const stationDistance = Math.hypot(STATION.x - ship.x, STATION.y - ship.y);
  if (stationDistance < DOCK_RANGE) {
    if (state.ore > 0) world.dockSell();
    if (state.fuel < 50 && state.credits >= 15) world.dockRefuel();
  }

  // Dodge first: a rock about to clip the ship is worth more than the
  // destination — burn away from it. The belt is dense, so only rocks close
  // enough to hit matter; steering around every distant rock would mean
  // never arriving anywhere.
  const threat = nearestThreat(state, 150);
  if (threat) {
    const away = Math.atan2(ship.y - threat.rock.y, ship.x - threat.rock.x);
    const { steer, turn } = steerToward(ship, away);
    return stepChecked(Math.abs(turn) < 0.8 ? 1 : 0, steer);
  }

  const target = pickTarget(state);
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const distance = Math.hypot(dx, dy);

  // Parked over a harvestable world: hold still and let the yield flow.
  if (target.world && distance < target.world.radius + HARVEST_RANGE * 0.6) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed < 12) return stepChecked(0, 0);
    // Brake: thrust against the drift.
    const driftAngle = Math.atan2(ship.vy, ship.vx);
    const { steer, turn } = steerToward(ship, driftAngle);
    return stepChecked(Math.abs(turn) < 0.6 ? 1 : 0, steer);
  }

  const wanted = Math.atan2(dy, dx);
  const { steer, turn } = steerToward(ship, wanted);
  const speed = Math.hypot(ship.vx, ship.vy);
  // In rocky space, fly slower: a rock within reach caps the speed, so the
  // ship can still turn away from one that drifts across its nose.
  const nearbyRock = nearestThreat(state, 280);
  const speedCap = nearbyRock ? 200 : 320;
  // Ease off the thrust when close, so the ship arrives instead of orbiting.
  const thrust = Math.abs(turn) < 0.6 && distance > 70 && speed < speedCap ? 1 : 0;
  return stepChecked(thrust, steer);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  // A fresh scene forgets which worlds the last scene was avoiding.
  avoidedUntil.clear();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, 0, false);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  let events = 0;
  for (let index = 0; index < limit / STEP; index += 1) {
    events = autopilotStep(world);
    if (events & EVENT_OVER) break;
  }
  const over = world.state.over;
  const best = world.state.chartedCount * 100 + Math.floor(world.state.delivered);
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best };
}

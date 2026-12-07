// Starlight Charter — the world: one star chart, five systems, a ship, and
// the rules that make a route a decision. The world owns the state (fuel,
// hull, ore, credits, clock, charted systems, the log) and advances it in
// fixed steps; it knows nothing about the canvas. Events are bit flags the
// main loop reads after each step.

import {
  ASTEROID,
  DOCK_RANGE,
  HARVEST_RANGE,
  ICE_PER_SECOND,
  ICE_TO_FUEL,
  MISSION_SECONDS,
  ORE_GOAL,
  ORE_PER_SECOND,
  ORE_PRICE,
  REFUEL_AMOUNT,
  REFUEL_PRICE,
  RELIC_BOUNTY,
  SCAN_RANGE,
  SHIP,
  START_FUEL,
  START_HULL,
  STATION,
  SYSTEMS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';
import { range, rangeInt } from './random.js';

export const EVENT_NONE = 0;
/** A scan pulse answered: something was found or charted. */
export const EVENT_SCAN = 1;
/** Ore, ice or salvage was harvested this step. */
export const EVENT_HARVEST = 2;
/** The ship took a hit. */
export const EVENT_HIT = 4;
/** The charter is over, won or lost. */
export const EVENT_OVER = 8;
/** A relic bounty or a sale paid out. */
export const EVENT_PAYOUT = 16;

export const KIND_ORE = 'ore';
export const KIND_ICE = 'ice';
export const KIND_SALVAGE = 'salvage';
export const KIND_RELIC = 'relic';

/** Kinds the log calls by their plain name, for the discovery entries. */
const KIND_LABEL = {
  [KIND_ORE]: 'ore veins',
  [KIND_ICE]: 'water ice',
  [KIND_SALVAGE]: 'salvage',
  [KIND_RELIC]: 'a relic',
};

/** Build the chart from a seeded random source: stars, worlds, the station,
 *  asteroid belts, nebula dust and the background starfield. */
export function createWorld(random) {
  const systems = SYSTEMS.map((system) => ({
    ...system,
    charted: false,
    worlds: system.worlds.map((world) => ({
      ...world,
      x: system.x + world.dx,
      y: system.y + world.dy,
      scanned: false,
      remaining: world.yield,
      // A deterministic surface seed, so each world's bands and craters differ.
      surfaceSeed: rangeInt(random, 1, 999999),
    })),
  }));

  const asteroids = [];
  for (let index = 0; index < ASTEROID.count; index += 1) {
    // Belts cluster around the two rough systems and drift between them.
    const belt = index % 2 === 0 ? systems[2] : systems[4];
    const angle = random() * Math.PI * 2;
    const distance = 380 + random() * 620;
    asteroids.push({
      x: belt.x + Math.cos(angle) * distance,
      y: belt.y + Math.sin(angle) * distance,
      // Home anchor: rocks stay in their belt instead of diffusing across
      // the whole chart, so the safe systems stay safe.
      homeX: belt.x,
      homeY: belt.y,
      radius: range(random, ASTEROID.minRadius, ASTEROID.maxRadius),
      vx: range(random, -ASTEROID.maxDrift, ASTEROID.maxDrift),
      vy: range(random, -ASTEROID.maxDrift, ASTEROID.maxDrift),
      spin: range(random, -0.6, 0.6),
      angle: random() * Math.PI * 2,
      seed: rangeInt(random, 1, 999999),
    });
  }

  const nebulae = [];
  for (let index = 0; index < 9; index += 1) {
    nebulae.push({
      x: random() * WORLD_WIDTH,
      y: random() * WORLD_HEIGHT,
      radius: range(random, 320, 640),
      hue: rangeInt(random, 0, 360),
    });
  }

  const state = {
    time: 0,
    ship: {
      x: STATION.x,
      y: STATION.y + STATION.radius + 90,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      thrusting: false,
    },
    fuel: START_FUEL,
    hull: START_HULL,
    ore: 0,
    credits: 20,
    delivered: 0,
    chartedCount: 0,
    systems,
    asteroids,
    nebulae,
    // Discovery log, newest last; the renderer shows the tail of it.
    log: [],
    // Visual feedback the renderer drains: scan rings, flashes, popups.
    flashes: [],
    scanRings: [],
    popups: [],
    waypoint: null,
    harvestTarget: null,
    scanCooldown: 0,
    hitCooldown: 0,
    stranded: false,
    won: false,
    over: false,
    overReason: '',
  };
  logEntry(state, 'Charter opened. Meridian Station behind you — five systems ahead.');
  logEntry(state, `Deliver ${ORE_GOAL} ore to the station and chart all five systems.`);
  return { state, step, reset, scan, dockSell, dockRefuel, setWaypoint };

  function logEntry(worldState, text) {
    const minutes = Math.floor(worldState.time / 60);
    const seconds = Math.floor(worldState.time % 60);
    const stamp = `T+${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    worldState.log.push(`${stamp} — ${text}`);
    if (worldState.log.length > 40) worldState.log.splice(0, worldState.log.length - 40);
  }

  /** Back to the launch state, same chart (the seed built it once). */
  function reset() {
    const fresh = createWorld(random);
    // Keep the same object identity the renderer holds: copy fresh state in.
    // (createWorld already wrote the two opening log entries; do not add them twice.)
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, fresh.state);
  }

  /** Distance between the ship and a point. */
  function shipDistance(x, y) {
    const dx = state.ship.x - x;
    const dy = state.ship.y - y;
    return Math.hypot(dx, dy);
  }

  /** The nearest unscanned world within scan range, if any. */
  function nearestScannable() {
    let best = null;
    let bestDistance = Infinity;
    for (const system of state.systems) {
      for (const world of system.worlds) {
        if (world.scanned) continue;
        const distance = shipDistance(world.x, world.y);
        if (distance < SCAN_RANGE && distance < bestDistance) {
          bestDistance = distance;
          best = { system, world, distance };
        }
      }
      const starDistance = shipDistance(system.x, system.y);
      if (!system.charted && starDistance < SCAN_RANGE && starDistance < bestDistance) {
        bestDistance = starDistance;
        best = { system, world: null, distance: starDistance };
      }
    }
    return best;
  }

  /** Fire a scan pulse: chart the nearest system star in range, or reveal
   *  the nearest unscanned world in range. Costs fuel; answers in the log. */
  function scan() {
    if (state.over || state.scanCooldown > 0 || state.fuel < SHIP.fuelPerScan) return EVENT_NONE;
    state.fuel -= SHIP.fuelPerScan;
    state.scanCooldown = 0.6;
    state.scanRings.push({ x: state.ship.x, y: state.ship.y, radius: 10, alpha: 0.9 });
    const target = nearestScannable();
    if (!target) {
      logEntry(state, 'Scan pulse: nothing but dust and old static in range.');
      return EVENT_SCAN;
    }
    if (target.world === null) {
      target.system.charted = true;
      state.chartedCount += 1;
      const found = target.system.worlds.map((world) => `${world.name} (${KIND_LABEL[world.kind]})`).join(', ');
      logEntry(state, `Charted ${target.system.name} — ${target.system.worlds.length} worlds: ${found}.`);
      state.flashes.push({ x: target.system.x, y: target.system.y, radius: target.system.starRadius + 60, alpha: 0.8, color: target.system.starColor });
      state.popups.push({ x: target.system.x, y: target.system.y - target.system.starRadius - 26, text: `${target.system.name} CHARTED`, color: '#ffd76a', life: 2.4 });
      checkWin();
      return EVENT_SCAN;
    }
    const world = target.world;
    world.scanned = true;
    const amount = world.kind === KIND_RELIC ? 'a relic' : `${world.remaining} units of ${KIND_LABEL[world.kind]}`;
    logEntry(state, `Scanned ${world.name}: ${amount}. Fly close to harvest it.`);
    if (world.kind === KIND_RELIC) {
      state.credits += RELIC_BOUNTY;
      logEntry(state, `Relic bounty from ${world.name}: +${RELIC_BOUNTY} credits. The museum pays well.`);
      state.popups.push({ x: world.x, y: world.y - world.radius - 24, text: `+${RELIC_BOUNTY} CREDITS`, color: '#ffd76a', life: 2.2 });
      state.flashes.push({ x: world.x, y: world.y, radius: world.radius + 50, alpha: 0.7, color: '#ffd76a' });
      return EVENT_SCAN | EVENT_PAYOUT;
    }
    state.flashes.push({ x: world.x, y: world.y, radius: world.radius + 44, alpha: 0.6, color: '#8fd8ff' });
    return EVENT_SCAN;
  }

  /** Sell every whole unit of ore aboard, docked at Meridian Station.
   *  Ore accrues in fractions while harvesting; only whole units are sold,
   *  so the ledger, the log and the charter count all read in whole numbers. */
  function dockSell() {
    if (state.over) return EVENT_NONE;
    const units = Math.floor(state.ore);
    if (units <= 0) return EVENT_NONE;
    if (shipDistance(STATION.x, STATION.y) > DOCK_RANGE) return EVENT_NONE;
    const earned = units * ORE_PRICE;
    state.credits += earned;
    state.delivered += units;
    logEntry(state, `Sold ${units} ore at Meridian Station: +${earned} credits. ${state.delivered}/${ORE_GOAL} delivered.`);
    state.popups.push({ x: state.ship.x, y: state.ship.y - 30, text: `+${earned} CREDITS`, color: '#ffd76a', life: 2.2 });
    state.ore -= units;
    checkWin();
    return EVENT_PAYOUT;
  }

  /** Buy fuel at the station: 30 fuel for 15 credits, docked only. */
  function dockRefuel() {
    if (state.over || state.credits < REFUEL_PRICE) return EVENT_NONE;
    if (shipDistance(STATION.x, STATION.y) > DOCK_RANGE) return EVENT_NONE;
    if (state.fuel >= 100) return EVENT_NONE;
    state.credits -= REFUEL_PRICE;
    state.fuel = Math.min(100, state.fuel + REFUEL_AMOUNT);
    logEntry(state, `Refuelled at Meridian Station: +${REFUEL_AMOUNT} fuel for ${REFUEL_PRICE} credits.`);
    return EVENT_PAYOUT;
  }

  /** Click-to-fly: the autopilot steers toward this point until it arrives. */
  function setWaypoint(x, y) {
    if (state.over) return;
    state.waypoint = { x, y };
  }

  /** The win check, run after every chart and every sale. */
  function checkWin() {
    if (state.over) return;
    if (state.chartedCount >= SYSTEMS.length && state.delivered >= ORE_GOAL) {
      state.won = true;
      state.over = true;
      state.overReason = 'win';
      logEntry(state, `CHARTER COMPLETE — all five systems charted, ${state.delivered} ore delivered. Meridian Station salutes you.`);
    }
  }

  /** End the charter with a reason the over screen can say out loud. */
  function endCharter(reason, text) {
    if (state.over) return;
    state.over = true;
    state.overReason = reason;
    logEntry(state, text);
  }

  /**
   * Advance the world one fixed step. `thrust` is -1, 0 or 1 along the
   * ship's facing (keyboard), `steer` is -1, 0 or 1 to turn it; `autopilot`
   * is true while a click waypoint steers the ship instead. Returns events.
   */
  function step(dt, thrust, steer, autopilot) {
    if (state.over) return EVENT_NONE;
    let events = EVENT_NONE;
    state.time += dt;
    if (state.scanCooldown > 0) state.scanCooldown -= dt;
    if (state.hitCooldown > 0) state.hitCooldown -= dt;

    const ship = state.ship;
    // Turning: the ship turns toward its waypoint on its own, or by keys.
    if (autopilot && state.waypoint) {
      const wanted = Math.atan2(state.waypoint.y - ship.y, state.waypoint.x - ship.x);
      let turn = wanted - ship.angle;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      ship.angle += Math.max(-3.2 * dt, Math.min(3.2 * dt, turn));
      const distance = Math.hypot(state.waypoint.x - ship.x, state.waypoint.y - ship.y);
      if (distance < 26) state.waypoint = null;
      else if (Math.abs(turn) < 0.9 && state.fuel > 0) thrust = 1;
    } else if (steer !== 0) {
      ship.angle += steer * 2.6 * dt;
    }

    // Thrust: burns fuel, pushes the ship, leaves a flame the renderer sees.
    ship.thrusting = false;
    if (thrust !== 0 && state.fuel > 0) {
      const burn = SHIP.fuelPerThrustSecond * dt * Math.abs(thrust);
      state.fuel = Math.max(0, state.fuel - burn);
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * thrust * dt;
      ship.thrusting = true;
    }
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.vx *= 1 - SHIP.drag * dt;
    ship.vy *= 1 - SHIP.drag * dt;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // The chart has edges: bounce softly off them rather than leaving the map.
    if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > WORLD_WIDTH - 40) { ship.x = WORLD_WIDTH - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > WORLD_HEIGHT - 40) { ship.y = WORLD_HEIGHT - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // Asteroids drift, spin, and hurt when they clip the ship. A rock that
    // strays too far from its belt is mirrored back through its home, so
    // the belts stay where the chart says they are.
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      const homeDistance = Math.hypot(rock.x - rock.homeX, rock.y - rock.homeY);
      if (homeDistance > 1150) {
        rock.x = 2 * rock.homeX - rock.x;
        rock.y = 2 * rock.homeY - rock.y;
      }
      const hitDistance = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (hitDistance < rock.radius + SHIP.radius && state.hitCooldown <= 0) {
        state.hull = Math.max(0, state.hull - SHIP.asteroidDamage);
        state.hitCooldown = 1.5;
        // Knock the ship away from the rock it hit.
        const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
        ship.vx += Math.cos(push) * 160;
        ship.vy += Math.sin(push) * 160;
        state.flashes.push({ x: ship.x, y: ship.y, radius: 46, alpha: 0.9, color: '#ff5a4e' });
        logEntry(state, `Asteroid strike — hull ${Math.round(state.hull)}. The belt does not forgive.`);
        events |= EVENT_HIT;
        if (state.hull <= 0) {
          endCharter('hull', 'Hull breached. The charter ends in the dark between stars.');
          return events | EVENT_OVER;
        }
      }
    }

    // Harvesting: parked close over a scanned world, its yield flows aboard.
    state.harvestTarget = null;
    for (const system of state.systems) {
      for (const world of system.worlds) {
        if (!world.scanned || world.remaining <= 0 || world.kind === KIND_RELIC) continue;
        const distance = shipDistance(world.x, world.y);
        if (distance < world.radius + HARVEST_RANGE) {
          state.harvestTarget = world;
          const rate = world.kind === KIND_ICE ? ICE_PER_SECOND : ORE_PER_SECOND;
          const taken = Math.min(world.remaining, rate * dt);
          world.remaining -= taken;
          if (world.kind === KIND_ICE) {
            state.fuel = Math.min(100, state.fuel + taken * ICE_TO_FUEL);
          } else if (world.kind === KIND_SALVAGE) {
            // Salvage pays in credits straight away — no ore to haul home.
            state.credits += taken * 3;
          } else {
            state.ore += taken;
          }
          events |= EVENT_HARVEST;
          if (world.remaining <= 0) {
            logEntry(state, `${world.name} is worked out — nothing left to take.`);
            state.popups.push({ x: world.x, y: world.y - world.radius - 24, text: 'DEPLETED', color: '#9aa7b8', life: 2.0 });
          }
        }
      }
    }

    // Visual feedback ages out.
    for (const flash of state.flashes) flash.alpha -= dt * 0.5;
    state.flashes = state.flashes.filter((flash) => flash.alpha > 0);
    for (const ring of state.scanRings) {
      ring.radius += 620 * dt;
      ring.alpha -= dt * 0.55;
    }
    state.scanRings = state.scanRings.filter((ring) => ring.alpha > 0);
    for (const popup of state.popups) {
      popup.life -= dt;
      popup.y -= 14 * dt;
    }
    state.popups = state.popups.filter((popup) => popup.life > 0);

    // The clock and the tank are the two ways a charter ends badly.
    if (state.time >= MISSION_SECONDS) {
      endCharter('time', 'Mission clock expired — the charter window closed with work undone.');
      return events | EVENT_OVER;
    }
    if (state.fuel <= 0 && !state.stranded) {
      state.stranded = true;
      endCharter('fuel', 'Fuel exhausted. The ship drifts, cold and quiet, between the stars.');
      return events | EVENT_OVER;
    }
    return events;
  }
}

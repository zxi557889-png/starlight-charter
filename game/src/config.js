// Starlight Charter — tuning constants. One place holds every number the
// world, the renderer and the autopilot agree on, so a balance change is a
// one-line edit here and never a hunt through the game code.

/** Fixed simulation step, seconds. The world advances in these steps. */
export const STEP = 1 / 60;

/** World size in world units. The map is one big star chart, not a screen. */
export const WORLD_WIDTH = 5200;
export const WORLD_HEIGHT = 3600;

/** The ship. */
export const SHIP = {
  radius: 14,
  /** Acceleration while a thrust key (or the autopilot) is held, units/s^2. */
  thrust: 260,
  /** Top speed, units/s. */
  maxSpeed: 340,
  /** Passive drag, per second: space is not quite empty here. */
  drag: 0.35,
  /** Fuel burned per second of full thrust. */
  fuelPerThrustSecond: 1.3,
  /** Fuel burned by one scan pulse. */
  fuelPerScan: 3,
  /** Hull lost when an asteroid clips the ship. */
  asteroidDamage: 5,
};

/** Mission clock: the charter runs out after this many seconds. */
export const MISSION_SECONDS = 600;
/** Fuel the ship launches with. */
export const START_FUEL = 100;
/** Hull the ship launches with. */
export const START_HULL = 100;
/** Ore the charter needs delivered to Meridian Station to win. */
export const ORE_GOAL = 40;
/** Credits one unit of ore sells for at Meridian Station. */
export const ORE_PRICE = 4;
/** Fuel bought at the station per purchase, and what it costs. */
export const REFUEL_AMOUNT = 30;
export const REFUEL_PRICE = 15;
/** Fuel one unit of harvested ice refines into. */
export const ICE_TO_FUEL = 8;

/** How close the ship must be to a body to scan it, harvest from it, or dock. */
export const SCAN_RANGE = 520;
export const HARVEST_RANGE = 96;
export const DOCK_RANGE = 150;

/** Ore harvested per second while parked over an ore world. */
export const ORE_PER_SECOND = 1.8;
/** Ice harvested per second while parked over an ice world. */
export const ICE_PER_SECOND = 1.1;
/** Credits a relic world pays the moment it is first scanned. */
export const RELIC_BOUNTY = 25;

/** Asteroid belts: rocks drift, spin and hurt. */
export const ASTEROID = {
  count: 120,
  minRadius: 7,
  maxRadius: 22,
  maxDrift: 10,
};

/** The five systems, in the order the chart lists them. Each entry is the
 *  system's star colour, its anchor on the map, and the worlds around it:
 *  name, orbit offset from the star, radius, kind and yield. */
export const SYSTEMS = [
  {
    id: 'ember',
    name: 'Ember Reach',
    starColor: '#ff7a3c',
    starRadius: 46,
    x: 1500,
    y: 1100,
    worlds: [
      { name: 'Cinder', dx: -260, dy: -140, radius: 34, kind: 'ore', yield: 26 },
      { name: 'Ashfall', dx: 300, dy: 120, radius: 26, kind: 'ore', yield: 18 },
      { name: 'Ember Eye', dx: 90, dy: -300, radius: 20, kind: 'relic', yield: 1 },
    ],
  },
  {
    id: 'tidewater',
    name: 'Tidewater',
    starColor: '#4fb7ff',
    starRadius: 52,
    x: 3700,
    y: 900,
    worlds: [
      { name: 'Blueglass', dx: -280, dy: 150, radius: 36, kind: 'ice', yield: 30 },
      { name: 'Shallows', dx: 260, dy: -180, radius: 24, kind: 'ice', yield: 22 },
      { name: 'Tidepool', dx: 120, dy: 280, radius: 22, kind: 'ore', yield: 14 },
    ],
  },
  {
    id: 'shattered',
    name: 'The Shattered Belt',
    starColor: '#ffe9b0',
    starRadius: 40,
    x: 1300,
    y: 2700,
    worlds: [
      { name: 'Salvage Row', dx: -240, dy: -120, radius: 30, kind: 'salvage', yield: 20 },
      { name: 'Wrecklight', dx: 280, dy: 140, radius: 24, kind: 'ore', yield: 16 },
      { name: 'Keelstone', dx: 60, dy: -280, radius: 18, kind: 'relic', yield: 1 },
    ],
  },
  {
    id: 'verdant',
    name: 'Verdant Hollow',
    starColor: '#7dff9a',
    starRadius: 48,
    x: 3900,
    y: 2600,
    worlds: [
      { name: 'Mossfall', dx: -270, dy: 130, radius: 34, kind: 'ore', yield: 24 },
      { name: 'Fernlight', dx: 290, dy: -150, radius: 28, kind: 'relic', yield: 1 },
      { name: 'Rootdeep', dx: 100, dy: 290, radius: 20, kind: 'ice', yield: 18 },
    ],
  },
  {
    id: 'veil',
    name: 'The Pale Veil',
    starColor: '#c99aff',
    starRadius: 58,
    x: 2600,
    y: 3300,
    worlds: [
      { name: 'Ghostlight', dx: -300, dy: -160, radius: 36, kind: 'ore', yield: 30 },
      { name: 'Hollow Choir', dx: 320, dy: 130, radius: 28, kind: 'relic', yield: 1 },
      { name: 'Last Lantern', dx: -80, dy: 310, radius: 22, kind: 'ice', yield: 20 },
    ],
  },
];

/** Meridian Station, the home dock at the middle of the chart. */
export const STATION = { name: 'Meridian Station', x: 2600, y: 1800, radius: 42 };

/** Starfield layers: count, parallax factor and brightest size. */
export const STAR_LAYERS = [
  { count: 260, parallax: 0.15, maxSize: 1.4 },
  { count: 170, parallax: 0.35, maxSize: 2.0 },
  { count: 90, parallax: 0.6, maxSize: 2.8 },
];

/** Local-storage key for the best charter (most systems charted, then ore). */
export const BEST_KEY = 'starlight-charter-best';

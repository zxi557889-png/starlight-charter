// Starlight Charter — a tiny seeded random source. Every random choice in the
// game (starfield, nebulae, asteroid drift, the autopilot's tie-breaks) draws
// from one of these, so the same seed always builds the same chart and the
// screenshot scenes are reproducible frame for frame.

/**
 * Mulberry32: a small, fast, well-behaved seeded generator. `seed` is any
 * 32-bit integer; the returned function yields a float in [0, 1).
 */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [min, max) from `random`. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** An integer in [min, max] from `random`. */
export function rangeInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** One element of `items`, picked by `random`. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}

/**
 * Hash a short text (a name, a word) into a 32-bit seed, so a chart can be
 * named as well as numbered: `?seed=ember` always builds the same chart.
 * FNV-1a, the small hash that fits in a few lines.
 */
export function hashSeed(text) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

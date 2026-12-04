// EMBERLINE — random.js
// A tiny deterministic generator (mulberry32) so the starfield, the nebula
// shimmer and the anomaly's event all come from one seed, and a screenshot
// taken twice with the same ?seed= looks the same.

// mulberry32: a small, fast, seedable PRNG with a good spread for games.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Roll an integer in [min, max] from a generator.
export function rollInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Pick one item from an array with a generator.
export function pickOne(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// Shuffle a copy of an array (Fisher-Yates) with a generator.
export function shuffleCopy(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

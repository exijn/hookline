// Deterministic seeded RNG (mulberry32). Same seed -> same sequence, so a CPU match can be replayed exactly.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Gaussian-ish noise in [-1,1]-leaning distribution (sum of two uniforms, cheap and seed-stable).
export function rngSigned(rng) {
  return (rng() + rng()) - 1;
}

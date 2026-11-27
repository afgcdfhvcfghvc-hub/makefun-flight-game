// A tiny seeded random source (mulberry32) so the world, the rings and every screenshot
// pose are the same for the same seed, while a fresh visit still feels new.
export function createRandom(seed) {
  let state = seed >>> 0;
  return {
    /** Next float in [0, 1). */
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Next float in [min, max). */
    range(min, max) {
      return min + this.next() * (max - min);
    },
    /** Next integer in [min, max]. */
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    /** Pick one element of an array. */
    pick(items) {
      return items[Math.floor(this.next() * items.length)];
    },
  };
}

/** Smooth 1-D value noise from a seeded source: a few octaves of interpolated hashes. */
export function makeNoise(random) {
  const octave = [];
  for (let level = 0; level < 4; level += 1) {
    const points = [];
    const count = 8 * (level + 1);
    for (let index = 0; index <= count; index += 1) points.push(random.next() * 2 - 1);
    octave.push({ count, points });
  }
  function sampleAt(level, x) {
    const { count, points } = octave[level];
    const scaled = x * count;
    const base = Math.floor(scaled);
    const frac = scaled - base;
    const a = points[base % (count + 1)];
    const b = points[(base + 1) % (count + 1)];
    const smooth = frac * frac * (3 - 2 * frac);
    return a + (b - a) * smooth;
  }
  return (x) => {
    let value = 0;
    let amplitude = 1;
    for (let level = 0; level < 4; level += 1) {
      value += sampleAt(level, x) * amplitude;
      amplitude *= 0.5;
    }
    return value;
  };
}

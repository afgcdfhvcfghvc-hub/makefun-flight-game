// The island the game flies over: one coastline, a harbour city, green hills, a mountain
// ridge and two airfields, all built from a seed so every visit (and every screenshot) sees
// the same island. The ground is a function of x; buildings, clouds and rings are placed
// once at build time.
import { WORLD } from './config.js';
import { createRandom, makeNoise } from './random.js';

export const AIRFIELD_A = { x: 900, width: 1500, name: 'Harbour Field' };
export const AIRFIELD_B = { x: 16900, width: 1600, name: 'Ridge Field' };

const CITY = { from: 4200, to: 7800 };
const HILLS = { from: 8600, to: 13800 };
const MOUNTAINS = { from: 14200, to: 16600 };
const FAR_PLATEAU = { from: 18800, to: 24000 };

/** Build the world for a seed. Returns ground height, zones, runways, buildings, clouds. */
export function buildTerrain(seed) {
  const random = createRandom(seed);
  const noise = makeNoise(random);

  // Base elevation: sea, beach, then rising ground with noise, flattened at the airfields.
  function rawHeight(x) {
    const t = x / WORLD.width;
    let height = 60 + noise(t * 3.2) * 90;
    if (x < 2600) height = 26; // the sea shelf
    else if (x < 3400) height = 26 + (x - 2600) * 0.09; // beach
    if (x >= CITY.from && x <= CITY.to) height = 95 + noise(t * 9) * 18; // city plain
    if (x >= HILLS.from && x <= HILLS.to) {
      const u = (x - HILLS.from) / (HILLS.to - HILLS.from);
      height = 150 + Math.sin(u * Math.PI) * 420 + noise(t * 6) * 70;
    }
    if (x >= MOUNTAINS.from && x <= MOUNTAINS.to) {
      const u = (x - MOUNTAINS.from) / (MOUNTAINS.to - MOUNTAINS.from);
      height = 320 + Math.sin(u * Math.PI) * 980 + noise(t * 8) * 120;
    }
    if (x >= FAR_PLATEAU.from) height = 210 + noise(t * 5) * 60;
    return height;
  }

  // Blend a raw height toward the flat airfield elevation near a runway, so the strips
  // sit on level ground with a smooth shoulder out to the surrounding terrain.
  function flattenHeight(height, x, field) {
    const centre = field.x + field.width / 2;
    const half = field.width / 2;
    const dist = Math.abs(x - centre);
    if (dist >= half + 500) return height;
    const flat = 60;
    if (dist <= half) return flat;
    const u = (dist - half) / 500;
    return flat + (height - flat) * (u * u * (3 - 2 * u));
  }

  function groundHeight(x) {
    return flattenHeight(flattenHeight(rawHeight(x), x, AIRFIELD_A), x, AIRFIELD_B);
  }

  // City buildings: deterministic rectangles on the city plain.
  const buildings = [];
  for (let x = CITY.from + 120; x < CITY.to - 120; x += random.range(150, 320)) {
    const width = random.range(90, 210);
    const height = random.range(120, 420);
    buildings.push({ x, width, height, lit: random.next() < 0.5 });
  }

  // Clouds drift slowly; their x wraps around the world.
  const clouds = [];
  for (let index = 0; index < 26; index += 1) {
    clouds.push({
      x: random.range(0, WORLD.width),
      y: random.range(1500, 3400),
      scale: random.range(0.7, 1.9),
      speed: random.range(6, 18),
    });
  }

  // The ring-run course: eight rings weaving over the coast, the city and the ridge.
  const ringXs = [3200, 5200, 7000, 9000, 11000, 13300, 15600, 17800];
  const rings = ringXs.map((x, index) => {
    const ground = groundHeight(x);
    const altitude = ground + [900, 1100, 800, 1300, 1000, 1500, 1200, 900][index];
    return { x, y: altitude, radius: 150, index, passed: false };
  });

  const pickup = { x: AIRFIELD_A.x + AIRFIELD_A.width / 2, y: groundHeight(AIRFIELD_A.x + 750) + 260, radius: 170 };
  const delivery = { x: AIRFIELD_B.x + AIRFIELD_B.width / 2, y: groundHeight(AIRFIELD_B.x + 800) + 260, radius: 170 };

  return {
    groundHeight,
    buildings,
    clouds,
    rings,
    pickup,
    delivery,
    /** Which stretch of the island an x sits in, for the terrain colours. */
    zoneAt(x) {
      if (x < 2600) return 'sea';
      if (x < 3400) return 'sand';
      if (x >= CITY.from && x <= CITY.to) return 'city';
      if (x >= HILLS.from && x <= HILLS.to) return 'hills';
      if (x >= MOUNTAINS.from && x <= MOUNTAINS.to) return 'mountains';
      if (x >= AIRFIELD_A.x && x <= AIRFIELD_A.x + AIRFIELD_A.width) return 'airfield';
      if (x >= AIRFIELD_B.x && x <= AIRFIELD_B.x + AIRFIELD_B.width) return 'airfield';
      return 'grass';
    },
  };
}

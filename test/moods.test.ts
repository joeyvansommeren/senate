// Which grass the picture shows: the map comes first, then water, height and people.
import { expect, test } from 'bun:test';
import { ARRETIUM, RIVER_MOUTH } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { Town } from '../src/sim/town';
import type { MapDef } from '../src/sim/types';
import { isWet, MOOD_COUNT, MOODS, type Mood, moodsOf } from '../src/view/moods';

const atCorner = (t: Town, x: number, y: number, mood: Mood) =>
  moodsOf(t).grass[(y * (t.map.size + 1) + x) * MOOD_COUNT + MOODS.indexOf(mood)];
const strongest = (t: Town, x: number, y: number) =>
  MOODS.reduce((best, mood) => (atCorner(t, x, y, mood) > atCorner(t, x, y, best) ? mood : best));
/** Corners with the same terrain on all four sides. */
function cornersIn(map: MapDef, kind: number) {
  const corners: [x: number, y: number][] = [];
  for (let y = 1; y < map.size; y++)
    for (let x = 1; x < map.size; x++) {
      const tile = y * map.size + x;
      const around = [tile, tile - 1, tile - map.size, tile - map.size - 1];
      if (around.every((i) => map.terrain[i] === kind)) corners.push([x, y]);
    }
  return corners;
}

test('what the map says is stronger than what the land suggests', () => {
  const town = new Town(RIVER_MOUTH);
  for (const mood of ['meadow', 'dry', 'marsh', 'sand'] as const) {
    const corners = cornersIn(RIVER_MOUTH, TERRAIN[mood]);
    expect(corners.length).toBeGreaterThan(10);
    for (const [x, y] of corners) expect(strongest(town, x, y)).toBe(mood);
  }
});

test('water is deeper away from the bank, and land has no water', () => {
  const town = new Town(ARRETIUM);
  const { water } = moodsOf(town);
  const wide = ARRETIUM.size + 1;
  ARRETIUM.terrain.forEach((kind, tile) => {
    if (isWet(kind)) return;
    const corner = Math.floor(tile / ARRETIUM.size) * wide + (tile % ARRETIUM.size);
    expect(water[corner]).toBe(0);
  });
  expect(Math.max(...water)).toBeGreaterThan(1);
});

test('people wear the grass, and the corner of two streets', () => {
  const town = new Town(ARRETIUM);
  town.state.money = 1e5;
  const before = atCorner(town, 20, 27, 'trodden');
  const at = (x: number, y: number) => y * ARRETIUM.size + x;
  town.pave([18, 19, 20, 21, 22].map((x) => at(x, 26)));
  town.pave([27, 28].map((y) => at(22, y)));
  expect(atCorner(town, 20, 27, 'trodden')).toBeGreaterThan(before);
  // The tile inside the corner has a street above it (-y, bit 8) and to the right (+x, bit 1).
  expect(moodsOf(town).paths[at(21, 27)] & 15).toBe(9);
  expect(moodsOf(town).paths[at(20, 27)]).toBe(0);
});

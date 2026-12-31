import type { CrossingKind } from '../src/data/crossings';
import { VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { buildCrossing } from '../src/sim/crossings';
import { Town } from '../src/sim/town';

/** Flat banks on both sides. A store, a home and a street on the west bank. */
export function river(width: number, vertical = false) {
  const size = 40;
  const terrain = new Uint8Array(size * size);
  const height = new Uint8Array(terrain.length);
  const at = (x: number, y: number) => (vertical ? x * size + y : y * size + x);
  for (let y = 0; y < size; y++) for (let x = 11; x <= 10 + width; x++) terrain[at(x, y)] = TERRAIN.water;
  const start = Array.from({ length: 11 }, (_, x) => at(x, 16));
  const map = {
    ...VALLEY,
    springs: [],
    key: 'river',
    size,
    height,
    terrain,
    start,
    gate: start[0],
    places: {},
    fixed: [],
    trees: undefined,
  };
  const t = new Town(map, 'freePlay');
  const store = t.place('store', vertical ? 17 : 5, vertical ? 5 : 17)!;
  const home = t.place('plot', vertical ? 17 : 1, vertical ? 1 : 17)!;
  Object.assign(home, { live: true, floors: 6 });
  Object.assign(store, { site: 0, stock: { wood: 200, grain: 60 } });
  t.rebuild();
  const from = at(10, 16),
    to = at(11 + width, 16);
  return { t, store, home, from, to, at };
}

export function run(t: Town, ticks: number) {
  for (let i = 0; i < ticks; i++) t.step();
}

export function ready(kind: CrossingKind, width = kind === 'planks' ? 2 : 5) {
  const town = river(width);
  const { t, from, to } = town;
  const c = buildCrossing(t, from, to, kind)!;
  c.ticksLeft = 0;
  t.rebuild(true);
  return { ...town, c };
}

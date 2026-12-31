// bun tools/draw-place.ts [map key] [height] — one character per tile, looking down.
import { FREE_MAPS } from '../src/data/maps';
import { TERRAIN, TREE } from '../src/data/terrain';
import { rockFieldsOf } from '../src/sim/pitLand';

const map = FREE_MAPS.find(({ key }) => key === (Bun.argv[2] ?? 'faesulae'));
if (!map) throw new Error(FREE_MAPS.map(({ key }) => key).join(', '));
const relief = Bun.argv[3] === 'height';
const { size, terrain, height, trees } = map;
const marks: Record<keyof typeof TERRAIN, string> = {
  grass: '.',
  water: '~',
  wood: 't',
  tower: 'T',
  clay: 'c',
  farmland: '+',
  ford: '=',
  rock: '^',
  meadow: '"',
  dry: ':',
  marsh: '%',
  sand: '-',
  sea: '~',
  fish: 'f',
  mountain: 'M',
};
const key = Object.entries(TERRAIN).map(
  ([name, value]) => [marks[name as keyof typeof marks], value] as const,
);
const picture = Array.from(terrain, (land, tile) =>
  relief
    ? String(height[tile])
    : trees?.[tile] === TREE.oak
      ? 'o'
      : key.find(([, value]) => value === land)![0],
);
if (!relief) {
  for (const { tiles } of rockFieldsOf(map)) for (const tile of tiles) picture[tile] = '#';
  for (const tile of map.channel ?? []) picture[tile] = '|';
  for (const tile of map.start) picture[tile] = '=';
  for (const { x, y, kind } of map.fixed) picture[y * size + x] = kind === 'family' ? 'H' : 'T';
}
console.log(
  map.name,
  relief
    ? 'levels'
    : 'H house  T tower  | channel  + soil  " meadow  o oak  t tree  c clay  : dry  # pit land  ^ rock  ~ water  f fish',
);
console.log('  ', Array.from({ length: size }, (_, x) => x % 10).join(''));
for (let y = 0; y < size; y++)
  console.log(String(y).padStart(2), picture.slice(y * size, (y + 1) * size).join(''));

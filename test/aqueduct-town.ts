import { VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { Town } from '../src/sim/town';
import { aqueductsOf } from '../src/view/aqueductPlan';

export const corners = 4;
/** With the switch bigTown on. From a hill of four levels over a street and a river to a tower on level 2. "way" -1 = from the other side of the map. */
export function aqueductTown({ way = 1, isTurned = false }: { way?: number; isTurned?: boolean }) {
  const size = 48;
  const high = (q: number) =>
    q < 8 ? 4 : q < 11 ? 3 : q < 14 ? 2 : q < 16 ? 1 : q < 26 ? 0 : q < 29 ? 1 : q < 33 ? 2 : q < 36 ? 4 : 2;
  const height = new Uint8Array(size * size);
  const terrain = new Uint8Array(size * size);
  const at = (q: number, row: number) => {
    const along = way > 0 ? q : size - 1 - q;
    return isTurned ? along * size + row : row * size + along;
  };
  for (let row = 0; row < size; row++)
    for (let q = 0; q < size; q++) {
      height[at(q, row)] = high(q);
      terrain[at(q, row)] = q >= 20 && q < 25 ? TERRAIN.water : TERRAIN.grass;
    }
  const map = {
    ...VALLEY,
    key: 'aqueduct',
    size,
    height,
    terrain,
    fixed: [{ kind: 'conduit' as const, x: 2, y: 2 }],
    places: {},
    trees: undefined,
    channel: undefined,
    springs: [{ tile: at(2, 20), water: 60 }],
    start: [at(17, 10)],
    gate: at(17, 10),
  };
  const t = new Town(map, 'freePlay');
  for (let row = 4; row < size - 4; row++) t.state.roads[at(17, row)] = 1;
  t.rebuild(true);
  const line: number[] = [];
  let [q, row] = [2, 20];
  line.push(at(q, row));
  for (const [goalQ, goalRow] of [
    [5, 20],
    [5, 17],
    [30, 17],
    [30, 25],
    [38, 25],
  ])
    while (q !== goalQ || row !== goalRow) {
      q += Math.sign(goalQ - q);
      row += Math.sign(goalRow - row);
      line.push(at(q, row));
    }
  const tower = [at(39, 25), at(40, 26)].map((tile) => [tile % size, Math.floor(tile / size)]);
  const [x, y] = [Math.min(tower[0][0], tower[1][0]), Math.min(tower[0][1], tower[1][1])];
  // A street beside the tower, and the old channel mended: before that nobody can build an aqueduct.
  for (let row = 22; row < 30; row++) t.state.roads[at(41, row)] = 1;
  const conduit = t.state.blds.find(({ kind }) => kind === 'conduit');
  if (conduit) conduit.work!.done = 2;
  t.rebuild(true);
  const b = t.place('aqueduct', x, y)!;
  // This one has more corners than the surveyors would choose.
  b.line = line;
  Object.assign(b, { site: 0 });
  b.work!.done = 5;
  t.rebuild(true);
  return { t, b, plan: aqueductsOf(t)[0], river: [20, 21, 22, 23, 24] };
}

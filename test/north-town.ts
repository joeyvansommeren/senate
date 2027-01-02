// A grown Roman town on the northern test map: homes of all levels, temples and shops as in Italy, and round it what only the north has.
// The large farm with its roof of reed, the brewhouse, a street of logs through the wet meadows, cows and geese.
import { LOAD } from '../src/data/goods';
import { SETTLE_MONTHS } from '../src/data/homes';
import { NORTH_ROW, NORTH_TEST } from '../src/data/maps/north';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { makeNorth } from '../src/lands/north';
import { sowFields } from '../src/sim/fields';
import { doorsOf, pathBetween, tileAt, whyNot } from '../src/sim/ground';
import { send } from '../src/sim/people';
import { Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import { addLand } from '../src/view/lands';

// In the game it comes with the first northern town: see bringLand().
addLand('north', makeNorth);

type Street = [x0: number, y0: number, x1: number, y1: number, level: number];
const COLUMNS = [8, 15, 22, 29, 36, 43];
const ROWS = [20, 31, 36];
const STREETS: Street[] = [
  [2, NORTH_ROW, 57, NORTH_ROW, 1],
  ...ROWS.map((y): Street => [8, y, 43, y, 1]),
  ...COLUMNS.map((x): Street => [x, 20, x, 36, 1]),
  // Stone in the middle, gravel round it.
  [8, NORTH_ROW, 43, NORTH_ROW, 3],
  [22, 20, 22, 36, 3],
  [29, 20, 29, 36, 3],
  [15, 20, 15, 36, 2],
  [36, 20, 36, 36, 2],
  // Down from the terrace and through the meadows to the river.
  [22, 37, 22, 52, 1],
  [11, 49, 22, 49, 1],
];
/** What a town of this size has, from its middle to its edge. Each takes the first free place from there. */
const WORKS: [kind: Kind, x: number, y: number][] = [
  ['temple', 24, 22],
  ['well', 21, 24],
  ['well', 14, 33],
  ['well', 37, 33],
  ['well', 42, 23],
  ['shrine', 28, 27],
  ['food', 23, 27],
  ['food', 35, 27],
  ['food', 14, 27],
  ['goods', 30, 27],
  ['bakery', 37, 22],
  ['store', 38, 32],
  ['granary', 39, 27],
  ['weaver', 31, 33],
  ['kiln', 44, 32],
  ['brewhouse', 44, 23],
  ['watch', 16, 33],
  ['forester', 44, 18],
  ['yard', 9, 33],
];
/** Free play begins on 1 March. "month" is counted from there. */
export function northTown(month = 3, burns = false): Town {
  const t = new Town(NORTH_TEST, 'freePlay');
  const { state } = t;
  const book = state.freePlay!;
  Object.assign(book, { card: -1, snow: true });
  // The house of the brewer stands only in a town that said yes to him.
  book.news = {
    events: {
      brewer: { cycle: 0, state: 'over', outcome: 'taken', at: 0, until: 1, taken: 0, partner: 'clavenna' },
    },
  };
  state.tick = Math.round(month * MONTH);
  state.money = 1e6;
  for (const [x0, y0, x1, y1, level] of STREETS) {
    const tiles: number[] = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) tiles.push(tileAt(t, x, y));
    t.pave(tiles);
    for (const tile of tiles) if (state.roads[tile]) state.roads[tile] = level;
  }
  const put = (kind: Kind, x: number, y: number): Bld | null => {
    const b = t.place(kind, x, y);
    if (b) b.site = 0;
    return b;
  };
  /** The free place that is nearest to this one. */
  const putNear = (kind: Kind, x: number, y: number) => {
    for (let far = 0; far < 9; far++)
      for (let dy = -far; dy <= far; dy++)
        for (let dx = -far; dx <= far; dx++) {
          const b = Math.max(Math.abs(dx), Math.abs(dy)) === far && put(kind, x + dx, y + dy);
          if (b) return b;
        }
    throw new Error(`No room for ${kind} near ${x},${y}: ${whyNot(t, kind, x, y)}`);
  };
  for (const [kind, x, y] of WORKS) putNear(kind, x, y);
  put('farmhouse', 51, 27);
  for (let y = 18; y < 38; y++)
    for (let x = 6; x < 46; x++) {
      const home = put('plot', x, y);
      if (!home) continue;
      // The best live in the middle. Chance, but always the same.
      const luck = ((x * 7 + y * 13) % 10) / 5;
      const quality = Math.max(0, Math.min(4, Math.floor(5 - Math.hypot(x - 26, (y - 26) * 1.5) / 5 + luck)));
      const floors = Math.min(quality + 1, 1 + ((x * 3 + y * 5) % 4));
      const isNew = (x + y * 3) % 41 === 0;
      if (isNew) continue;
      Object.assign(home, { live: true, q: quality, floors, calm: (x + y) % 3 ? SETTLE_MONTHS : 0 });
      home.got = { ...home.got, food: 9, bread: 9, goods: 9 };
      if ((x + y * 3) % 37 === 0) home.change = 2 * MONTH;
    }
  // One roof is in flames, if the picture wants that.
  if (burns) book.fire = { month: t.month() - 9, id: state.blds.find((b) => b.live && b.q === 2)!.id };
  for (const b of state.blds) {
    if (b.kind === 'store') b.stock = { clay: 4 * LOAD, wood: 7 * LOAD, pottery: 3 * LOAD };
    if (b.kind === 'granary') b.stock = { grain: 18 * LOAD, bread: 5 * LOAD };
    if (b.kind === 'temple') b.work!.done = 5;
  }
  const fields = [...NORTH_TEST.terrain.keys()].filter(
    (tile) => NORTH_TEST.terrain[tile] === TERRAIN.farmland,
  );
  sowFields(t, 'wheat', fields);
  for (const field of Object.values(book.fields ?? {})) field.grown = month > 1 && month < 5 ? 0.8 : 0;
  for (const b of state.blds) b.staffed = true;
  t.rebuild(true);
  const homes = state.blds.filter((b) => b.kind === 'plot' && b.live);
  const wells = state.blds.filter((b) => b.kind === 'well');
  homes.forEach((home, i) => {
    if (i % 2) return;
    const place = i % 4 ? wells[i % wells.length] : state.blds.find((b) => b.kind === 'shrine')!;
    const way = pathBetween(t, doorsOf(t, home), doorsOf(t, place));
    if (way && way.length > 2)
      send(t, 'resident', home.id, way, { place: place.id, i: i % (way.length - 1) });
  });
  return t;
}
export const NORTH_MIDDLE = { x: 26, y: 28 };
/** The meadows at the foot of the terrace, and the river. */
export const NORTH_RIVER = { x: 26, y: 50 };

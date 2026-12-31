// The village behind the title. It is made here with the commands of a player and then dressed up: homes in every
// stage, the painted house of the potter, and a temple that is half built. It is only a picture and is never saved.
import { FIRING, LOAD } from '../data/goods';
import { SETTLE_MONTHS } from '../data/homes';
import { ARRETIUM } from '../data/maps';
import { WORKS } from '../data/works';
import { MONTH } from '../data/year';
import { doorsOf, pathBetween, tileAt } from '../sim/ground';
import { send } from '../sim/people';
import { Town } from '../sim/town';
import type { Bld, Kind } from '../sim/types';

/** From one corner to the other, and what the street is made of: 1 earth, 2 gravel, 3 stone. */
type Street = [x0: number, y0: number, x1: number, y1: number, level: number];
const STREETS: Street[] = [
  [2, 24, 11, 24, 2],
  [12, 24, 30, 24, 3],
  [31, 24, 36, 24, 1],
  [5, 24, 5, 19, 1],
  [22, 19, 22, 23, 2],
  [21, 25, 21, 29, 3],
  [12, 29, 20, 29, 2],
  [22, 29, 28, 29, 2],
  [29, 29, 29, 52, 1],
];
const BUILDINGS: [kind: Kind, x: number, y: number][] = [
  ['claypit', 3, 19],
  ['store', 9, 21],
  ['forester', 6, 25],
  ['kiln', 9, 25],
  ['food', 12, 23],
  ['temple', 17, 20],
  ['fountain', 21, 23],
  ['shrine', 20, 25],
  ['goods', 25, 23],
  ['well', 30, 23],
  ['bakery', 22, 25],
  ['well', 19, 28],
  ['granary', 31, 25],
  ['farm', 30, 44],
  ['farm', 26, 44],
];
/** The camera of the title looks here. */
export const VILLAGE_MIDDLE = { x: 19, y: 24.3 };
/** Quality, floors, and if the family has settled. Quality -1 is a plot that waits for its family. */
type Home = [x: number, y: number, quality: number, floors: number, settled?: boolean];
const HOMES: Home[] = [
  [13, 22, 1, 2, true],
  [15, 22, 2, 2, true],
  [23, 22, 2, 3, true],
  [23, 20, 1, 1, true],
  [23, 18, 1, 1],
  [20, 18, 0, 1],
  [26, 22, 2, 2],
  [28, 22, 1, 2, true],
  [31, 22, 1, 1],
  [33, 22, -1, 0],
  [12, 25, 1, 1, true],
  [14, 25, 2, 2],
  [16, 25, 2, 3, true],
  [18, 25, 2, 1, true],
  [13, 27, 1, 2],
  [15, 27, 1, 1, true],
  [17, 27, 2, 2],
  [24, 25, 2, 2, true],
  [26, 25, 1, 1, true],
  [22, 27, 1, 2, true],
  [25, 27, 1, 1],
  [23, 30, 0, 1],
  [26, 30, 1, 1],
];
/** The first of May, when the land is green. The story begins in March. */
const START = 2 * MONTH;
/** After so many ticks the streets are full of people. */
const WARM_UP = 120;

export function makeVillage(): Town {
  const town = new Town(ARRETIUM);
  const { state } = town;
  const story = state.story!;
  Object.assign(story, { card: -1, ended: true, cracked: true, debt: null });
  story.deeds = ['sale', 'temple'];
  state.tick = START;
  state.money = 1e6;

  const streets = STREETS.map(([x0, y0, x1, y1, level]) => {
    const tiles: number[] = [];
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) tiles.push(tileAt(town, x, y));
    return { tiles, level };
  });
  town.pave(streets.flatMap(({ tiles }) => tiles));
  for (const { tiles, level } of streets) for (const tile of tiles) state.roads[tile] = level;

  // The fountain drinks from the mended conduit.
  state.blds.find((b) => b.kind === 'conduit')!.work!.done = WORKS.conduit.length;
  for (const [kind, x, y] of BUILDINGS) town.place(kind, x, y);
  for (const [x, y, quality, floors, settled] of HOMES) {
    const home = town.place('plot', x, y);
    if (!home || quality < 0) continue;
    Object.assign(home, { live: true, q: quality, floors, calm: settled ? SETTLE_MONTHS : 0 });
    home.got = { food: 9, bread: 9, goods: 9, yard: 0, watch: 0 };
  }
  for (const b of state.blds) dress(b);
  town.rebuild();
  fillStreets(town);
  for (let i = 0; i < WARM_UP; i++) town.step();
  return town;
}

/** One person of each home is out for water or on the way to the shrine, some of them nearly there. */
function fillStreets(town: Town) {
  const homes = town.state.blds.filter((b) => b.kind === 'plot' && b.live);
  homes.forEach((home, i) => {
    const place = town.bld(i % 3 ? home.at.water : home.at.shrine);
    const way = place && pathBetween(town, doorsOf(town, home), doorsOf(town, place));
    if (way && way.length > 2)
      send(town, 'resident', home.id, way, { place: place.id, i: i % (way.length - 1) });
  });
}

/** Finished, at work, and with goods in store. */
function dress(b: Bld) {
  b.site = 0;
  if (b.kind === 'temple')
    Object.assign(b.work!, { done: 2, running: true, ticksLeft: 90 * MONTH, got: { wood: 5 * LOAD } });
  if (b.kind === 'kiln' || b.kind === 'family') b.fire = { ticksLeft: FIRING.months * MONTH };
  if (b.crop) b.crop.grown = 0.7;
  if (b.kind === 'granary') b.stock = { grain: 20 * LOAD, bread: 5 * LOAD };
  if (b.kind === 'store') b.stock = { clay: 5 * LOAD, wood: 7 * LOAD, pottery: 3 * LOAD };
}

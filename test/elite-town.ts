// A town in which one rich house has all that it can ask for. A test takes one thing away and looks what the house says.
import type { PieceKind } from '../src/data/beauty';
import { VALLEY } from '../src/data/maps';
import { MONTH, SCHEDULE } from '../src/data/year';
import { placePiece } from '../src/sim/beautyBuildings';
import { tileAt } from '../src/sim/ground';
import { newBuilding, Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import { elbow } from './towns';

const PIECES: [PieceKind, number, number][] = [
  ['orchard', 11, 28],
  ['flowerRing', 15, 31],
  ['pool', 12, 26],
  ['pool', 13, 26],
  ['pool', 12, 27],
  ['pool', 13, 27],
  ...[25, 26, 27, 28, 29, 30].map((y): [PieceKind, number, number] => ['cypress', 21, y]),
  ...[31, 32, 33, 34].map((y): [PieceKind, number, number] => ['urn', 14, y - 1]),
  ['crossroads', 16, 30],
  ['figure', 15, 30],
];

export function put(t: Town, kind: Kind, x: number, y: number): Bld {
  const b = newBuilding(t.state.next++, kind, x, y);
  t.state.blds.push(b);
  return b;
}

/** The gate street, a quiet side street with three high homes, and a plot for a rich family beside it. */
export function richTown() {
  const t = new Town(VALLEY, 'freePlay');
  const book = t.state.freePlay!;
  t.state.money = 20000;
  t.state.tick = 40 * MONTH;
  book.trade.year = -24;
  book.card = -1;
  book.rank = 2;
  t.pave(elbow(t, 0, 24, 34, 24));
  t.pave(elbow(t, 18, 24, 18, 30));
  const conduit = t.state.blds.find((b) => b.kind === 'conduit')!;
  Object.assign(conduit.work!, { done: 3 });
  const plot = t.place('elite', 14, 26)!;
  const homes = [25, 27, 29].map((y) => {
    const home = t.place('plot', 19, y)!;
    Object.assign(home, { live: true, q: 3, floors: 4, cloth: 12 });
    home.got = { food: 3, bread: 0, goods: 4, yard: 0, watch: 4 };
    return home;
  });
  const shrine = put(t, 'shrine', 17, 30);
  const well = put(t, 'well', 17, 25);
  const baths = put(t, 'baths', 9, 25);
  baths.heatedUntil = t.state.tick + MONTH;
  const store = put(t, 'store', 24, 21);
  store.stock = { pottery: 60, cloth: 60, wine: 100, oil: 60 };
  const granary = put(t, 'granary', 28, 21);
  granary.stock = { bread: 100, beans: 60, pork: 60, fish: 60 };
  const temple = put(t, 'temple', 30, 25);
  temple.work!.done = 4;
  const theatre = put(t, 'theatre', 24, 25);
  theatre.work!.done = 2;
  theatre.theatre = {
    back: 'arches',
    programme: ['nothing', 'nothing', 'nothing', 'nothing'],
    past: [{ tick: t.state.tick - 3 * MONTH, show: 'play' }],
    seats: 'wood',
  };
  plot.site = 0;
  t.rebuild();
  for (const [kind, x, y] of PIECES)
    if (!placePiece(t, kind, tileAt(t, x, y))) throw Error(`no place for ${kind} at ${x},${y}`);
  t.rebuild();
  t.clearUndo();
  return { t, plot, homes, shrine, well, baths, store, granary, temple, theatre, conduit };
}

/** A town that a save can hold: the works that the helper only puts there are away. */
export function savable() {
  const all = richTown();
  const { t, theatre, temple, conduit } = all;
  t.state.blds = t.state.blds.filter((b) => b !== theatre && b !== temple);
  conduit.work!.done = 2;
  t.state.freePlay!.pit = undefined;
  delete t.state.freePlay!.pit;
  t.rebuild();
  return all;
}

/** The tick of the month on which this house is judged. */
export const judgeTick = (b: Bld) => SCHEDULE.judge + ((b.id * 7) % SCHEDULE.judgeSpread);

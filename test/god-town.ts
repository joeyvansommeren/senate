// A small free town in which a temple of the eight can stand at once, for the tests of the gods.
import { type God, OPEN, ROOF } from '../src/data/gods';
import { VALLEY } from '../src/data/maps';
import { tileAt } from '../src/sim/ground';
import { newBuilding, Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import { finishSites, MAIN, settlers, valley } from './small-valley';

/** Coins, streets, people without a home of their own, and the rank of a Municipium: nothing is in the way of a god. */
export function godTown(rank = 4, homes = 20): { t: Town; homes: Bld[] } {
  const t = valley('freePlay');
  t.state.freePlay!.card = -1;
  t.state.freePlay!.rank = rank;
  const list = settlers(t, homes, 2);
  finishSites(t);
  return { t, homes: list };
}
/** A finished temple, without its price. "whole" stays as it is until the next first of the month. */
export function raise(t: Town, god: God, { x = 10, y = MAIN + 1, done = OPEN, whole = true } = {}): Bld {
  const b = newBuilding(t.state.next++, god, x, y);
  b.work!.done = done;
  b.god = { whole: done >= ROOF && whole, ...(done >= OPEN && { opened: t.month() }) };
  t.state.blds.push(b);
  t.rebuild();
  // Nobody placed it by hand, so Undo must not go back behind it.
  t.clearUndo();
  return b;
}
/** Any other building, ready at once, wherever it is told to stand. */
export function add(t: Town, kind: Kind, x: number, y: number, more: Partial<Bld> = {}): Bld {
  const b = Object.assign(newBuilding(t.state.next++, kind, x, y), more);
  t.state.blds.push(b);
  t.rebuild();
  return b;
}

/** The same on a map of the game, so that it can be saved. The main street runs along row 24, and temples stand on both sides. */
export function savedGodTown(rank = 4): { t: Town; homes: Bld[] } {
  const t = new Town(VALLEY, 'freePlay');
  t.state.freePlay!.card = -1;
  t.state.freePlay!.rank = rank;
  t.state.money = 100000;
  const line = (x0: number, y0: number, x1: number, y1: number) => {
    const tiles: number[] = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) tiles.push(tileAt(t, x, y));
    t.pave(tiles);
  };
  line(3, 24, 32, 24);
  line(3, 25, 3, 30);
  line(4, 30, 32, 30);
  const homes: Bld[] = [];
  for (let x = 5; x < 31; x += 2) homes.push(t.place('plot', x, 28)!);
  for (const home of homes) Object.assign(home, { live: true, floors: 2, q: 1 });
  t.rebuild();
  return { t, homes };
}

// A small free town that knows raids, for the tests: people, coins, goods, and the four buildings ready at once.
import { FINE } from '../../src/data/war/rules';
import { MONTH } from '../../src/data/year';
import type { Town } from '../../src/sim/town';
import type { Bld, WarSetting } from '../../src/sim/types';
import { formBand } from '../../src/sim/war/bands';
import { fightOf, giveBack, sendAt, sendBand, tellBands } from '../../src/sim/war/battle';
import { newWarBook, warOf } from '../../src/sim/war/book';
import { type Look, MANNERS } from '../../src/sim/war/fight';
import { sendRaid } from '../../src/sim/war/raids';
import {
  buildWalls,
  mendWall,
  planGate,
  planTower,
  planWall,
  removeWall,
  wallsOf,
} from '../../src/sim/war/walls';
import { openWares } from '../../src/sim/wares';
import { add, savedGodTown } from '../god-town';

export function warTown(setting: WarSetting = 'raids'): { t: Town; homes: Bld[] } {
  const { t, homes } = savedGodTown(2);
  t.state.freePlay!.war = newWarBook(setting);
  openWares(t, ['iron']);
  add(t, 'granary', 8, 25, { stock: { grain: 500 }, staffed: true });
  add(t, 'store', 11, 25, { stock: { wood: 160, wool: 80, iron: 80 }, staffed: true });
  add(t, 'armoury', 14, 25);
  add(t, 'shieldshop', 17, 25);
  add(t, 'warsmithy', 19, 25);
  add(t, 'drillfield', 21, 20);
  // Nobody is hungry, whatever the test does.
  for (const home of homes) Object.assign(home, { floors: 4, hungry: -1000 });
  t.rebuild();
  t.clearUndo();
  return { t, homes };
}
export const run = (t: Town, ticks: number) => {
  for (let i = 0; i < ticks; i++) t.step();
};
/** Months in which nobody moves away and somebody always buys something. */
export function live(t: Town, months: number, floors = 4) {
  for (let i = 0; i < months; i++) {
    t.state.coins = { ...t.state.coins, sold: new Array(12).fill(100) };
    for (const b of t.state.blds)
      if (b.kind === 'plot') Object.assign(b, { live: true, floors, hungry: -1000 });
    run(t, MONTH);
  }
}
/** Bands with everything in their hands, and men on the way who are here in so many months. */
export function readyTown(men = 32, months = 1): Town {
  const { t } = warTown();
  for (const unit of ['spearman', 'levy'] as const) {
    const band = formBand(t, unit)!;
    band.arms = unit === 'levy' ? { shields: 16 } : { shields: 16, blades: 16 };
    band.drill = 4;
  }
  sendRaid(t, months, men);
  return t;
}
/** Runs until they stand in the field. */
export function untilFight(t: Town) {
  for (let i = 0; i < 14 * MONTH && !warOf(t)!.fight; i++) t.step();
  if (!warOf(t)!.fight) throw new Error('Nobody came');
}

/** Any order for any band, right or wrong. */
export function anyOrder(t: Town, roll: (n: number) => number) {
  const f = fightOf(t);
  if (!f) return;
  const at = roll(f.bands.length);
  const [x, y] = [
    (f.x + roll(f.wide + 2) - 1) * FINE + roll(FINE),
    (f.y + roll(f.deep + 2) - 1) * FINE + roll(FINE),
  ];
  const what = roll(4);
  if (what === 0) sendBand(t, at, x, y, roll(4) as Look);
  else if (what === 1) sendAt(t, at, roll(f.bands.length));
  else if (what === 2) tellBands(t, MANNERS[roll(MANNERS.length)], roll(3) ? at : undefined);
  else giveBack(t, roll(2) ? at : undefined);
}

/** A line of wall, a gate or a tower somewhere, and now and then a part goes or a hole is mended. True if something changed. */
export function anyWall(t: Town, roll: (n: number) => number): boolean {
  const { size } = t.map;
  const [x, y] = [roll(size), roll(size)];
  const walls = wallsOf(t);
  const what = roll(6);
  if (what < 3) {
    const [isAlongX, long] = [roll(2), 1 + roll(12)];
    const line = Array.from({ length: long }, (_, i) => (isAlongX ? [x + i, y] : [x, y + i]))
      .filter(([a, b]) => a < size && b < size)
      .map(([a, b]) => b * size + a);
    return !buildWalls(t, planWall(t, line, roll(3) ? 'wall' : 'fence'));
  }
  const street = t.state.roads.flatMap((road, tile) => (road ? [tile] : []));
  if (what === 3) return street.length > 0 && !buildWalls(t, planGate(t, street[roll(street.length)]));
  if (what === 4) return !buildWalls(t, planTower(t, x, y));
  const w = walls[roll(Math.max(1, walls.length))];
  if (!w) return false;
  return w.broken ? !mendWall(t, w) : removeWall(t, w);
}

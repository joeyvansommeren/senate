// After the fire: what it costs to stand again, who pays no tax in the meantime, whose name was over the door, and what the
// sign writer says at once.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { LOAD } from '../src/data/goods';
import { HANDSOME } from '../src/data/homes';
import { VALLEY } from '../src/data/maps';
import { FIRE_NEWS, FIRE_TROUBLE } from '../src/data/text/fire';
import { MONTH } from '../src/data/year';
import { flow } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { monthlyTax } from '../src/sim/money';
import { buildAgain, burnDown, clearRuin, rebuildPrice, rebuildProblem, ruinsOf } from '../src/sim/ruins';
import { addNotice, paintNext, wall } from '../src/sim/story/wall';
import { Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import { welcomeSays } from '../src/ui/welcome';

function street() {
  const t = new Town(VALLEY, 'freePlay');
  t.state.money = 1000;
  t.pave(Array.from({ length: 25 }, (_, i) => tileAt(t, i + 3, 24)));
  return t;
}
function put(t: Town, kind: Kind, x: number, more: Partial<Bld> = {}) {
  const b = t.place(kind, x, 25);
  if (!b) throw new Error(`no ${kind} at ${x}`);
  Object.assign(b, { site: 0, ...more });
  t.rebuild();
  return b;
}
const home = (t: Town, floors: number, more: Partial<Bld> = {}) =>
  put(t, 'plot', 9, { live: true, q: 2, floors, ...more });

test('a home costs 15 coins for each floor, and wood from the second floor on; a workplace half its price', () => {
  const price = (kind: Kind, floors: number) => Object.values(rebuildPrice({ kind, floors }));
  expect([1, 2, 3, 4].map((floors) => price('plot', floors))).toEqual([
    [15, 0],
    [30, 1],
    [45, 1],
    [60, 1],
  ]);
  expect(price('kiln', 0)).toEqual([BUILDINGS.kiln.cost / 2, 0]);
});

test('without a load of wood in a store it has to wait, and Undo gives coins and wood back', () => {
  const t = street();
  const store = put(t, 'store', 14, { staffed: true, stock: { wood: LOAD - 1 } });
  const { id } = home(t, 3);
  burnDown(t, t.bld(id)!);
  const [ruin] = ruinsOf(t);
  const { money } = t.state;
  expect(rebuildProblem(t, ruin)).toBe('wood');
  expect(buildAgain(t, id)).toBeNull();
  store.stock.wood = LOAD + 3;
  const { used } = flow(t, 'wood');
  expect(buildAgain(t, id)).not.toBeNull();
  expect([t.state.money, store.stock.wood, flow(t, 'wood').used - used]).toEqual([money - 45, 3, LOAD]);
  t.undo();
  expect([t.state.money, store.stock.wood, flow(t, 'wood').used - used]).toEqual([money, LOAD + 3, 0]);
  expect(ruinsOf(t)).toEqual([ruin]);
});

test('a home of one floor needs no wood, and a store that nobody opens gives none', () => {
  const t = street();
  put(t, 'store', 14, { staffed: false, stock: { wood: 5 * LOAD } });
  burnDown(t, home(t, 1));
  expect(rebuildProblem(t, ruinsOf(t)[0])).toBeUndefined();
  ruinsOf(t)[0].floors = 2;
  expect(rebuildProblem(t, ruinsOf(t)[0])).toBe('wood');
});

test('a family in the tents pays no tax until the roof is on', () => {
  const t = street();
  const { id } = home(t, 1);
  const tax = monthlyTax(t, t.bld(id)!);
  expect(tax).toBeGreaterThan(0);
  const all = () => t.state.blds.reduce((sum, b) => sum + monthlyTax(t, b), 0);
  burnDown(t, t.bld(id)!);
  expect(all()).toBe(0);
  const again = buildAgain(t, id)!;
  expect(again.site).toBeGreaterThan(0);
  expect(all()).toBe(0);
  again.site = 0;
  expect(all()).toBe(tax);
});

test('Undo of a cleared ruin does not lose the name of the family', () => {
  const t = street();
  const { id } = home(t, 1, { q: HANDSOME, family: 7 });
  burnDown(t, t.bld(id)!);
  clearRuin(t, id);
  t.undo();
  expect(ruinsOf(t)[0]).toMatchObject({ family: 7, q: HANDSOME });
});

test('the notice of a ruin says the price', () => {
  expect(FIRE_NEWS.ruin(30, 0, { coins: 45, wood: 1 })).toEndWith('Build again costs 45 coins and 1 wood.');
  expect(FIRE_NEWS.ruin(0, 0, { coins: 30, wood: 0 })).toEndWith('Build again costs 30 coins.');
});

test('smoke and flames do not wait for the pause of the sign writer, and go before what waits', () => {
  const t = street();
  const free = t.state.freePlay!;
  free.wall = [{ key: 'other', kind: 'important', text: '', tick: t.state.tick }];
  addNotice(t, free, 'important', 'old', '');
  paintNext(t, free);
  expect(wall(t).at(-1)?.key).toBe('other');
  addNotice(t, free, 'important', 'fire-smoke', FIRE_NEWS.smoke);
  paintNext(t, free);
  expect(wall(t).at(-1)?.key).toBe('fire-smoke');
  expect(free.queue.map(({ key }) => key)).toEqual(['old']);
});

test('who comes back hears of a warm roof before the building sites', () => {
  const t = street();
  home(t, 1);
  put(t, 'store', 14).site = MONTH;
  expect(welcomeSays(t, FIRE_TROUBLE.smoke, true)).toStartWith('A roof smokes. ');
  expect(welcomeSays(t, FIRE_TROUBLE.smoke)).toStartWith('They are still building');
});

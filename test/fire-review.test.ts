// The review of the rules of fire: each test stands for a defect that was there once.
import { expect, test } from 'bun:test';
import { canBurn, FIRE } from '../src/data/fire';
import { VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { stepFire } from '../src/sim/fire';
import { tileAt } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { buildAgain, ruinsOf } from '../src/sim/ruins';
import { loadTown, saveTown } from '../src/sim/save';
import { orderOf } from '../src/sim/stores';
import { Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';

/** A street in the third June, far from water. */
function street() {
  const t = new Town(VALLEY);
  t.state.money = 100000;
  t.pave(Array.from({ length: 21 }, (_, i) => tileAt(t, i + 3, 24)));
  t.state.tick = 27 * MONTH;
  t.state.freePlay!.trade.year += 2;
  return t;
}
function put(t: Town, kind: Kind, x: number, y = 25) {
  const b = t.place(kind, x, y);
  if (!b) throw new Error(`no ${kind} at ${x}, ${y}`);
  b.site = 0;
  if (kind === 'plot') Object.assign(b, { live: true, q: 2, floors: 3 });
  t.rebuild();
  return b;
}
function burn(t: Town, b: Bld) {
  b.heat = FIRE.limit;
  for (let i = 0; i < 12 && t.bld(b.id); i++) {
    stepFire(t);
    t.state.tick += MONTH;
  }
  return ruinsOf(t).find((r) => r.id === b.id)!;
}

test('what has no roof does not burn: wells, fountains, shrines, clay pits and fields', () => {
  for (const kind of ['well', 'fountain', 'shrine', 'claypit', 'farm', 'beans'] as const)
    expect(canBurn(kind), kind).toBe(false);
  for (const kind of ['plot', 'store', 'food', 'kiln', 'bakery', 'watch'] as const)
    expect(canBurn(kind), kind).toBe(true);
});

test('a warned roof that goes and comes back with Undo keeps its warning, also through a save', () => {
  const t = street();
  const home = put(t, 'plot', 9);
  home.heat = FIRE.limit;
  stepFire(t);
  t.remove(tileAt(t, 9, 25));
  expect(loadTown(saveTown(t)).town).not.toBeNull();
  t.undo();
  expect(t.state.freePlay!.fire).toMatchObject({ month: 27, id: home.id });
});

test('the orders of a granary stand again with its walls', () => {
  const t = street();
  const granary = put(t, 'granary', 9);
  t.setOrder(granary.id, 'grain', { kind: 'refuses', loads: 0 });
  const again = buildAgain(t, burn(t, granary).id)!;
  expect(orderOf(again, 'grain').kind).toBe('refuses');
});

test('a family whose ruin is cleared is not gone at once', () => {
  const t = street();
  const home = put(t, 'plot', 9);
  burn(t, home);
  const people = countPeople(t);
  expect(people).toBe(30);
  t.remove(tileAt(t, 9, 25));
  expect(countPeople(t)).toBe(people);
});

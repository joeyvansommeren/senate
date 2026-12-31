import { expect, test } from 'bun:test';
import { BREW } from '../src/data/beer';
import { FUEL } from '../src/data/bigTown';
import { BUILDINGS } from '../src/data/buildings';
import { brewWait } from '../src/sim/brewer';
import { flow } from '../src/sim/goods';
import { dryPlaces, tileAt } from '../src/sim/ground';
import { ready } from './small-coast';
import { MAIN, run, settlers, valley } from './small-valley';

function street() {
  const t = valley('freePlay');
  t.pause(1, true);
  t.state.freePlay!.news!.events.brewer = { at: 0, cycle: 0, state: 'over', until: 0, taken: 0 };
  const conduit = t.bld(2)!;
  conduit.work!.done = 3;
  settlers(t, 12, 2);
  return { t, conduit };
}

test('a dry fountain cannot fill a kettle, but the well beside it can', () => {
  const { t, conduit } = street();
  conduit.work!.done = 2;
  const channel = ready(t, 'aqueduct', 17, MAIN - BUILDINGS.aqueduct.size);
  channel.work!.done = 5;
  t.rebuild();
  for (const x of [25, 26, 27]) ready(t, 'fountain', x, MAIN - 1);
  const fountain = ready(t, 'fountain', 7, MAIN - 1);
  const house = ready(t, 'brewhouse', 8, MAIN - 2);
  house.stock = { ...BREW.needs };
  expect(brewWait(t, house)).toBeUndefined();
  expect(t.remove(tileAt(t, channel.x, channel.y))).toBe(true);
  expect(dryPlaces(t).has(fountain.id)).toBe(true);
  run(t, 100);
  expect(house.fire).toBeUndefined();
  expect(house.stock.barley).toBe(BREW.needs.barley!);
  expect(brewWait(t, house)?.why).toBe('land');
  ready(t, 'well', 10, MAIN - 1);
  run(t, 100);
  expect(house.fire).toBeDefined();
});

for (const good of ['barley', 'wood'] as const)
  test(`the brewer can fetch the last unit of ${good} for a kettle`, () => {
    const { t } = street();
    ready(t, 'well', 11, MAIN - 1);
    const store = ready(t, good === 'wood' ? 'store' : 'granary', 15, MAIN - 3);
    const house = ready(t, 'brewhouse', 12, MAIN - 2);
    house.stock = { ...BREW.needs, [good]: BREW.needs[good]! - 1 };
    store.stock[good] = 1;
    run(t, 300);
    expect(house.fire).toBeDefined();
    expect(store.stock[good]).toBe(0);
    expect(flow(t, good).used).toBe(BREW.needs[good]!);
  });

for (const kind of ['baths', 'largeBaths'] as const)
  test(`the ${kind} can fetch the last unit of wood for a fire`, () => {
    const { t } = street();
    const store = ready(t, 'store', 9, MAIN - 3);
    const baths = ready(t, kind, 12, MAIN - BUILDINGS[kind].size);
    baths.stock.wood = FUEL[kind] - 1;
    store.stock.wood = 1;
    run(t, 300);
    expect(baths.heatedUntil).toBeGreaterThan(t.state.tick);
    expect(store.stock.wood).toBe(0);
    expect(flow(t, 'wood').used).toBe(FUEL[kind]);
  });

import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { FOOD_KEPT_MONTHS } from '../src/data/trade';
import { stepCarts } from '../src/sim/carts';
import { countFloors } from '../src/sim/homes';
import { goingFrom } from '../src/sim/promises';
import { keptAtHome, mayLeave } from '../src/sim/trade';
import { at, BANK, coast, MAIN, ready } from './small-coast';

for (const good of ['wine', 'beer'] as const)
  test(`the first stalls fetch ${good} while builders work upstairs`, () => {
    const t = coast();
    if (good === 'beer')
      t.state.freePlay!.news!.events.brewer = { at: 0, cycle: 0, state: 'over', until: 0, taken: 0 };
    const store = ready(t, 'store', 17, MAIN - 3);
    store.stock[good] = LOAD;
    store.stock.wood = LOAD;
    const home = ready(t, 'plot', 12, BANK);
    Object.assign(home, { live: true, q: good === 'beer' ? 1 : 2, floors: 2 });
    const beat = t.addBeat([12, 13, 14, 15, 16, 15, 14, 13].map((x) => at(x, MAIN)))!;
    const hall = ready(t, 'marketHall', 10, MAIN - 5);
    hall.work!.done = 1;
    t.rebuild();
    expect(hall.beats).toContain(beat.id);
    expect(t.startStage(hall.id)).toBe('');
    stepCarts(t, hall);
    expect(goingFrom(t, store.id, good)).toBe(1);
    expect(goingFrom(t, store.id, 'wood')).toBe(LOAD);
  });

test('finishing a hall does not reserve every empty food shelf on top of three months of meals', () => {
  const t = coast();
  const granary = ready(t, 'granary', 20, MAIN - 3);
  const hall = ready(t, 'marketHall', 10, MAIN - 5);
  t.bld(1)!.stock.grain = 0;
  const reserve = countFloors(t) * FOOD_KEPT_MONTHS;
  granary.stock.pork = reserve + LOAD;
  expect(t.setTrade('cortona', 'pork', { kind: 'sell', loads: 0 })).toBe('');
  expect(mayLeave(t, 'cortona', 'pork')).toBe(LOAD);
  hall.work!.done = 4;
  t.rebuild();
  expect(keptAtHome(t, 'pork')).toBe(reserve);
  expect(mayLeave(t, 'cortona', 'pork')).toBe(LOAD);
});

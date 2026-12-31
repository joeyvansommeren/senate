import { expect, test } from 'bun:test';
import { GOOD_DEFS, GOODS, LOAD } from '../src/data/goods';
import { VALLEY } from '../src/data/maps';
import { PARTNER_DEFS, partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { answerOrder, orderOfYear } from '../src/sim/townOrder';
import type { Good, Partner, TownOrder } from '../src/sim/types';

function orderTown(partner: Partner, good: Good) {
  const town = new Town(VALLEY, 'freePlay');
  town.pave(Array.from({ length: 16 }, (_, i) => 24 * VALLEY.size + i + 3));
  const store = town.place(GOOD_DEFS[good].keepers[0], 6, 25)!;
  store.site = 0;
  store.stock[good] = GOOD_DEFS[good].family ? 4 * LOAD : LOAD;
  const home = town.place('plot', 15, 22)!;
  Object.assign(home, { site: 0, live: true, q: 3, floors: 3, cloth: 5 });
  town.rebuild();
  town.state.tick = PARTNER_DEFS[partner].comes - 1;
  town.state.freePlay!.order = { partner, good, units: 2 * LOAD, sent: 0, due: 9, state: 'asked' };
  answerOrder(town, true);
  return { town, store };
}

for (const partner of partnersOf(VALLEY))
  for (const good of GOODS) {
    if (!PARTNER_DEFS[partner].buys[good]) continue;
    test(`${partner} collects ${good}: save and load at every tick, through the last payment`, () => {
      const { town, store } = orderTown(partner, good);
      const order = orderOfYear(town)!;
      let partial = false;
      for (let i = 0; i <= 2 * MONTH; i++) {
        const loaded = loadTown(saveTown(town)).town;
        expect(loaded, `tick ${town.state.tick}`).not.toBeNull();
        expect(orderOfYear(loaded!)).toEqual(order);
        expect(Number.isInteger(order.sent)).toBe(true);
        if (order.state === 'done') break;
        if (order.sent && !partial) {
          partial = true;
          store.stock[good] = 4 * LOAD;
        }
        town.step();
      }
      expect(order.state).toBe('done');
      if (good === 'cloth') expect(partial).toBe(true);
    }, 15000);
  }

test('old cloth orders keep the exact amount sent, even after the last few units were forgiven', () => {
  const { town } = orderTown('pisae', 'cloth');
  const order = orderOfYear(town)!;
  const old: Partial<TownOrder>[] = [
    { sent: 29.5 },
    { sent: 49.5 },
    { sent: 63.75, state: 'late' },
    { units: 78.25, sent: 78.25, state: 'done' },
  ];
  order.units = 80;
  for (const change of old) {
    Object.assign(order, change);
    expect(loadTown(saveTown(town)).town?.state.freePlay?.order).toEqual(order);
  }
});

// What a quay, a port or an inn can hold for a trader, a saved town can hold too: no town is lost over a jar of wine.
import { expect, test } from 'bun:test';
import { LOAD, ROOM } from '../src/data/goods';
import { PORT, POST_KINDS } from '../src/data/posts';
import { partnersOf } from '../src/data/trade';
import { countMade } from '../src/sim/goods';
import { joinPartner, postStageDone } from '../src/sim/posts';
import { SAVE_VERSION } from '../src/sim/save';
import { rulesOf } from '../src/sim/town';
import { mostLoads, setTrade } from '../src/sim/trade';
import type { Good } from '../src/sim/types';
import { upgrade } from '../src/sim/upgrade';
import { isWhole } from '../src/sim/whole';
import { wholeBarley } from '../src/sim/wholeBarley';
import { GUEST_HARBOUR, harbour, live, MAIN, ready, SEA } from './water-town';

const SPOT: Record<string, [x: number, y: number]> = {
  quay: [30, SEA - 2],
  port: [30, SEA - 2],
  gateInn: [4, MAIN + 1],
};

for (const kind of ['quay', ...POST_KINDS] as const)
  test(`a town opens again with each good on the shelf of its ${kind}`, () => {
    const goods = Object.keys(ROOM[kind] ?? {}) as Good[];
    expect(goods).toContain('wine');
    const refused = goods.filter((good) => {
      const t = harbour();
      // Nobody has beer before the brewer came. His visit itself is no part of this test, so only the rule of his goods is asked.
      if (good === 'beer')
        t.state.freePlay!.news!.events.brewer = {
          at: 0,
          cycle: 0,
          state: 'over',
          outcome: 'taken',
          until: 0,
          taken: 0,
        };
      const b = ready(t, kind, ...SPOT[kind]);
      b.stock[good] = 40;
      countMade(t, good, 40);
      return good === 'beer' ? !wholeBarley(t.state, () => true) : !isWhole(structuredClone(t.state), t.map);
    });
    expect(refused).toEqual([]);
  });

test('a town that sells wine by ship opens again on every day of two years', () => {
  const t = harbour(24, GUEST_HARBOUR);
  const port = ready(t, 'port', 30, SEA - 2);
  port.work!.done = 3;
  postStageDone(t, port);
  joinPartner(t, 'puteoli');
  const store = ready(t, 'store', 12, 23);
  setTrade(t, 'puteoli', 'wine', { kind: 'sell', loads: 0 });
  let lay = 0;
  let sold = 0;
  for (let day = 0; day < 24 * 15; day++) {
    if ((store.stock.wine ?? 0) < LOAD) {
      store.stock.wine = (store.stock.wine ?? 0) + 2 * LOAD;
      countMade(t, 'wine', 2 * LOAD);
    }
    live(t, 1 / 15);
    if (port.stock.wine) lay++;
    sold = Math.max(sold, t.state.freePlay!.trade.done.puteoli.sold.wine ?? 0);
    expect(isWhole(structuredClone(t.state), t.map)).toBe(true);
  }
  expect(lay).toBeGreaterThan(30);
  expect(sold).toBeGreaterThan(0);
});

test('a port of before its iron keeps the order for it when it opens', () => {
  const t = harbour(24, GUEST_HARBOUR);
  const port = ready(t, 'port', 30, SEA - 2);
  for (let i = 0; i < PORT.store; i++) {
    port.work!.done++;
    postStageDone(t, port);
  }
  const [partner] = partnersOf(t.map).filter((one) => mostLoads(t, one, 'iron', 'buy'));
  expect(setTrade(t, partner, 'iron', { kind: 'buy', loads: 2 })).toBe('');
  port.stock.iron = LOAD;
  // Its map is one of the tests, so only the step that gives an older save its present shape is asked.
  const old = structuredClone(t.state);
  delete old.freePlay!.wares;
  const now = upgrade(old, SAVE_VERSION);
  expect(rulesOf(now).goods).toContain('iron');
  expect(now.freePlay!.trade.orders[partner].iron).toEqual({ kind: 'buy', loads: 2 });
  expect(now.blds.find(({ id }) => id === port.id)!.stock.iron).toBe(LOAD);
});

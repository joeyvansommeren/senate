// The second cart of a partner: what goes on it, and what it must never take. See src/sim/secondCart.ts and docs/review/47.
import { expect, test } from 'bun:test';
import { CONTRACT } from '../src/data/contracts';
import { LOAD } from '../src/data/goods';
import { FREE_MAPS } from '../src/data/maps';
import { INN } from '../src/data/posts';
import { PARTNER_DEFS, partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { coinTotal } from '../src/sim/coins';
import { winterFor } from '../src/sim/contracts';
import { yearAhead } from '../src/sim/outlook';
import { buyFromPedlar } from '../src/sim/pedlar';
import { send } from '../src/sim/people';
import { duesAt, postStageDone, setDues } from '../src/sim/posts';
import { priceNow } from '../src/sim/prices';
import { loadTown, saveTown } from '../src/sim/save';
import { coinsKept } from '../src/sim/secondCart';
import type { Town } from '../src/sim/town';
import { setTrade, tradeRows, underOrder } from '../src/sim/trade';
import type { Good, TradeTrip } from '../src/sim/types';
import { dice } from '../tools/random-openings';
import { orderTown } from './order-town';
import { Steward, TRADES } from './players/steward';
import { during } from './switches';
import { MAIN, ready } from './water-town';

type Trips = { month: number; trip: TradeTrip }[];
const brought = (trips: Trips, month = 0) =>
  trips
    .filter((one) => one.month === month)
    .map(({ trip }) =>
      trip.stops.filter(({ way }) => way === 'in').map(({ good, units }) => `${good} ${units}`),
    );
const storesOf = (t: Town) => t.state.blds.filter((b) => b.kind === 'store');
/** He brings grain in October and November, because we promised him something. */
function promiseWinter(t: Town) {
  const f = t.state.freePlay!;
  const firstDue = t.month() + 2;
  f.contracts = { deal: { partner: 'pisae', good: 'wool', units: 2 * LOAD, firstDue, received: [0, 0] } };
  f.order = {
    ...{ partner: 'pisae', good: 'wool', units: 2 * LOAD, due: firstDue, sent: 0, state: 'taken' },
    thanks: { partner: 'pisae', good: 'wool' },
  };
  expect(winterFor(t, 'pisae', t.month())).toBe(firstDue);
}

test('the first cart of each visit is the same as without a second one, in played towns with any orders', () => {
  const roll = dice(46);
  let visits = 0;
  let seconds = 0;
  for (const map of FREE_MAPS) {
    const player = new Steward(map, TRADES.pottery, { people: 400 }, 'roman');
    const { t } = player;
    for (let n = 0; n < 24 * MONTH; n++) {
      if (n % player.ways.pause === 0) player.act();
      t.step();
    }
    t.state.money += 3000;
    for (let n = 0; n < 12 * MONTH; n++) {
      if (n % (3 * MONTH) === 0)
        for (const { partner, good, way } of tradeRows(t))
          if (way === 'buy' && !roll(2))
            setTrade(t, partner, good, { kind: 'buy', loads: 1 + roll(good === 'grain' ? 30 : 6) });
      const comes = partnersOf(t.map).some((one) => PARTNER_DEFS[one].comes === (t.state.tick + 1) % MONTH);
      if (comes) {
        const text = saveTown(t);
        const visit = (secondCart: boolean) =>
          during({ secondCart }, () => {
            const { town } = loadTown(text);
            const old = new Set(town!.state.walkers);
            town!.step();
            return town!.state.walkers.flatMap((w) => (w.trip && !old.has(w) ? [w.trip.stops] : []));
          });
        const [before, now] = [visit(false), visit(true)];
        visits += before.length;
        seconds += now.length - before.length;
        // Our own ship leaves after the second cart, and has nothing to unload yet.
        for (const stops of before) expect(JSON.stringify(now)).toContain(JSON.stringify(stops));
      }
      t.step();
    }
  }
  expect(visits).toBeGreaterThan(50);
  expect(seconds).toBeGreaterThan(20);
}, 60000);

test('behind grain that fills each cart all other orders come, by land, by water and with our ship, in a fed town and in a hungry one', () => {
  const others: Good[] = ['brick', 'bronze', 'fish', 'stone'];
  for (const by of ['land', 'quay', 'ship'] as const)
    for (const food of [400, 0]) {
      const { live, first, trips } = orderTown(
        [['grain', 36], ...others.map((good): [Good, number] => [good, 1])],
        { by, food },
      );
      live(7);
      for (const good of others)
        expect([by, food, good, first(good) !== undefined]).toEqual([by, food, good, true]);
      // One load in a month, and the grain fills its own cart all the same.
      const winter = brought(trips, 0);
      expect([by, winter[0]]).toEqual([by, ['grain 40']]);
      expect([by, winter.length]).toEqual([by, 2]);
    }
});

test('a town that orders one good gets it on the same days and for the same coins as before, but for stone in the months of the boats', () => {
  for (const by of ['land', 'quay', 'ship'] as const)
    for (const good of ['grain', 'fish', 'brick', 'bronze', 'marble', 'stone'] as const)
      for (const month of [1, 9]) {
        const play = () => {
          const one = orderTown([[good, good === 'grain' ? 30 : 2]], { by, month });
          one.live(7);
          return JSON.stringify(one.t.state);
        };
        // No boat brings stone, so a town with a quay waited for the winter: that is the one thing that is meant to change.
        const isSame = good !== 'stone' || by === 'land' || month === 9;
        expect([by, good, month, during({ secondCart: false }, play) === play()]).toEqual([
          by,
          good,
          month,
          isSame,
        ]);
      }
}, 60000);

test('a marble order beside a winter of grain is the other exception: the grain fills the cart, and the block has its own', () => {
  const play = () => {
    const { t, live, trips } = orderTown([['marble', 1]], { food: 400, month: 7 });
    promiseWinter(t);
    live(0.9);
    return brought(trips);
  };
  const grain = `grain ${CONTRACT.perVisit}`;
  expect(during({ secondCart: false }, play)).toEqual([[grain]]);
  expect(play()).toEqual([[grain], [`marble ${LOAD}`]]);
});

// ---------- what it must never take ----------
test('the coins of food stay in the chest: what is on its way, what our ship fetches, and the grain of a winter', () => {
  for (const by of ['land', 'ship'] as const)
    for (const isPromised of [false, true]) {
      const { t, live } = orderTown(
        [['stone', 1], ...(isPromised ? [] : [['grain', 30] as [Good, number]])],
        {
          ...{ by, month: 7 },
        },
      );
      if (isPromised) promiseWinter(t);
      // The stone alone could be paid, and nothing beside it.
      const stone = priceNow(t, 'pisae', 'stone', 'buy');
      t.state.money = t.creditLimit + stone + 10;
      let least = Number.POSITIVE_INFINITY;
      for (let i = 0; i < 40; i++) {
        live(1 / 40);
        least = Math.min(least, t.state.money - t.creditLimit);
      }
      const { bought } = t.state.freePlay!.trade.done.pisae;
      expect([by, isPromised, bought.stone ?? 0]).toEqual([by, isPromised, 0]);
    }
});
test('the grain of next month is paid too, also when a store is full today and people eat it until then', () => {
  const { t, live } = orderTown([
    ['grain', 2],
    ['stone', 1],
  ]);
  t.state.money = t.creditLimit + 190;
  live(2);
  const { bought } = t.state.freePlay!.trade.done.pisae;
  // December is in the year of before.
  expect([t.month(), bought.grain]).toEqual([11, 2 * LOAD]);
});
test('coins are kept only for food that can come: not for fish that no granary takes', () => {
  for (const isTaken of [true, false]) {
    const { t, live, trips } = orderTown(
      [
        ['grain', 2],
        ['fish', 6],
        ['brick', 2],
      ],
      { food: 0 },
    );
    const keeps = t.state.blds.filter((b) => b.kind === 'granary' || b.kind === 'family');
    for (const b of keeps) {
      t.setOrder(b.id, 'fish', { kind: isTaken ? 'takes' : 'refuses', loads: isTaken ? 12 : 0 });
    }
    t.state.freePlay!.trade.behind = { pisae: { brick: 3 } };
    t.state.money =
      t.creditLimit + 4 * priceNow(t, 'pisae', 'grain', 'buy') + priceNow(t, 'pisae', 'brick', 'buy') + 24;
    live(0.3);
    expect([isTaken, ...brought(trips).slice(1)]).toEqual([isTaken, ...(isTaken ? [] : [['brick 20']])]);
  }
});
test('the load goes to one store that takes it, and leaves the place for what lies on the quay', () => {
  const { t, live } = orderTown(
    [
      ['bronze', 1],
      ['stone', 1],
    ],
    { by: 'quay', food: 400, month: 1 },
  );
  const [near, far] = storesOf(t);
  for (const good of t.rules.goods)
    if (good !== 'stone') t.setOrder(far.id, good, { kind: 'refuses', loads: 0 });
  // One place for a load in the near store, and only it takes bronze.
  near.stock = { clay: t.rules.sharedRoom.store! - LOAD };
  far.stock = {};
  t.rebuild();
  live(2);
  expect(t.state.blds.reduce((sum, b) => sum + (b.kind === 'quay' ? (b.stock.bronze ?? 0) : 0), 0)).toBe(0);
  expect([near.stock.bronze, near.stock.stone ?? 0, far.stock.stone]).toEqual([LOAD, 0, LOAD]);
});

test('our ship chooses first: with a stone ordered too she brings the marble, and no cart a block', () => {
  const { t, live } = orderTown(
    [
      ['grain', 30],
      ['marble', 2],
      ['stone', 1],
    ],
    { by: 'ship', food: 400, month: 1 },
  );
  live(0.9);
  const { bought } = t.state.freePlay!.trade.done.pisae;
  expect([bought.grain, bought.marble, bought.stone ?? 0]).toEqual([3 * LOAD, LOAD, 0]);
});
test('our ship and his cart together bring one block in a month', () => {
  const { t, live } = orderTown(
    [
      ['stone', 2],
      ['marble', 4],
    ],
    { by: 'ship', food: 400, month: 0 },
  );
  const blocks: number[] = [];
  let had = 0;
  for (let i = 0; i < 6; i++) {
    live(1);
    const { bought } = t.state.freePlay!.trade.done.pisae;
    const now = (bought.stone ?? 0) + (bought.marble ?? 0);
    blocks.push((now - had) / LOAD);
    had = now;
  }
  expect(Math.max(...blocks)).toBe(1);
  expect(had).toBeGreaterThan(2 * LOAD);
});

test('who has all his orders, or took one back, waits for nothing', () => {
  const { t, live } = orderTown([
    ['grain', 30],
    ['bronze', 1],
    ['brick', 1],
  ]);
  live(0.1);
  expect(Object.keys(t.state.freePlay!.trade.behind?.pisae ?? {})).toEqual(['bronze']);
  setTrade(t, 'pisae', 'bronze', { kind: 'none', loads: 0 });
  expect(t.state.freePlay!.trade.behind?.pisae?.bronze).toBeUndefined();
});

test('the look ahead counts for the second cart only the toll that it really pays', () => {
  for (const dues of ['usual', 'heavy'] as const) {
    const { t } = orderTown([
      ['grain', 2],
      ['stone', 1],
    ]);
    // The old master has grain at home.
    for (const b of t.state.blds) if (b.kind === 'family') b.stock = {};
    const inn = ready(t, 'gateInn', 4, MAIN + 1);
    for (let i = 0; i < INN.scales; i++) {
      inn.work!.done++;
      postStageDone(t, inn);
    }
    inn.work!.answer = 'ours';
    setDues(t, dues);
    t.rebuild();
    expect(duesAt(t, inn)).toBeGreaterThan(0);
    const coins = () => coinTotal(t, 'bought') + coinTotal(t, 'sold');
    const before = coins();
    const ahead = yearAhead(t, undefined, 1).coins;
    for (let i = 0; i < MONTH; i++) t.step();
    const { bought } = t.state.freePlay!.trade.done.pisae;
    expect([bought.grain, bought.stone]).toEqual([2 * LOAD, LOAD]);
    expect([dues, Math.round(coins() - before)]).toEqual([dues, Math.round(ahead)]);
  }
});

test('who waits is in the save, and a list that cannot be is dropped and closes no town', () => {
  const player = new Steward(FREE_MAPS[0], TRADES.pottery, {}, 'roman');
  const { t } = player;
  const { trade } = t.state.freePlay!;
  const sellers = partnersOf(t.map).filter((one) => t.rules.partners[one].sells.bronze);
  trade.behind = { [sellers[0]]: { bronze: 0 } };
  expect(loadTown(saveTown(t)).town!.state.freePlay!.trade.behind).toEqual(trade.behind);
  for (const wrong of [
    { [sellers[0]]: { bronze: 9 } },
    { nobody: {} },
    { [sellers[0]]: { pottery: 0 } },
    7,
  ]) {
    trade.behind = wrong as never;
    const { town: opened } = loadTown(saveTown(t));
    expect(opened).not.toBeNull();
    expect(opened!.state.freePlay!.trade.behind).toBeUndefined();
  }
});

test('what the pedlar sold is no longer lacking, he gives no credit, and the food still comes on credit', () => {
  const { t, live } = orderTown([
    ['grain', 2],
    ['brick', 1],
  ]);
  const offer = { month: t.month(), good: 'brick' as const, units: 10, coins: 30 };
  t.state.freePlay!.pedlar = offer;
  send(t, 'pedlar', t.state.blds.find((b) => b.kind === 'store')!.id, [t.map.gate, t.map.gate + 1]);
  // In debt, and far from the limit of it.
  t.state.money = 20;
  expect(t.creditLimit).toBeLessThan(0);
  expect(buyFromPedlar(t)).toBe(false);
  t.state.money = 40;
  const kept = coinsKept(t);
  expect(buyFromPedlar(t)).toBe(true);
  expect(underOrder(t, 'pisae', 'brick')).toBe(LOAD - 10);
  // The pedlar took no coins of the food: the same are kept, and they are there.
  expect(coinsKept(t)).toBe(kept);
  expect(t.state.money - t.creditLimit).toBeGreaterThan(kept);
  live(0.9);
  expect(t.state.freePlay!.trade.done.pisae.bought.grain).toBe(2 * LOAD);
});

import { expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { missedTable } from '../src/data/text/meals';
import { MONTH, SCHEDULE, TILE_TICKS } from '../src/data/year';
import { cartArrives, fetch } from '../src/sim/carts';
import { foodRoad } from '../src/sim/foodRoad';
import { stepHome } from '../src/sim/homes';
import { lastSupper, type MissedSupper, watchSuppers } from '../src/sim/lastSupper';
import { send, stepWalkers } from '../src/sim/people';
import { Town } from '../src/sim/town';
import { varied } from './players/starts';
import { familyOf, run } from './small-valley';

function street(start: number, watching = true) {
  const town = varied(new Town(VALLEY, 'freePlay'), start);
  if (watching) watchSuppers(town);
  const row = (x: number, y: number, n: number) =>
    Array.from({ length: n }, (_, i) => y * town.map.size + x + i);
  town.state.money = 9000;
  town.pave(row(3, 24, 30));
  town.pave([...row(17, 25, 1), ...row(2, 26, 16).reverse(), ...row(2, 27, 1), ...row(2, 28, 16)]);
  const shop = town.place('food', 17, 29)!;
  shop.site = 0;
  const homes = [14, 12, 10, 8].map((x) =>
    Object.assign(town.place('plot', x, 29)!, { floors: 3, live: true, site: 0 }),
  );
  town.rebuild();
  return { town, home: homes[0], shop, shortcut: row(17, 27, 1) };
}

test('one short street brings supper without changing a tick of the watched game', () => {
  for (const n of [0, 4, 8]) {
    const { town, home, shop, shortcut } = street(n);
    const plain = street(n, false);
    const advance = (ticks: number) => {
      run(town, ticks);
      run(plain.town, ticks);
      expect(JSON.stringify(town.state) === JSON.stringify(plain.town.state)).toBe(true);
    };
    advance(SCHEDULE.useUp);
    const first = lastSupper(town, home);
    expect(first?.stop).toEqual({ at: 'road', tiles: 43, short: 3 });
    expect(lastSupper(plain.town, plain.home)).toBeUndefined();
    town.pave(shortcut);
    plain.town.pave(shortcut);
    expect(foodRoad(town, shop)?.tiles).toBe(13);
    advance(MONTH - 1);
    expect(home.got.food).toBeGreaterThan(0);
    expect(lastSupper(town, home)).toEqual(first);
    advance(1);
    expect(home.got.food).toBeGreaterThan(0);
    expect(lastSupper(town, home)).toBeUndefined();
  }
});

test('using the last food in the family bags does not leave a missed supper behind', () => {
  const { town, home } = street(5);
  home.hungry = -1;
  run(town, SCHEDULE.judge + SCHEDULE.judgeSpread);
  expect(home.hungry).toBe(0);
  expect(lastSupper(town, home)).toBeUndefined();
  run(town, MONTH + SCHEDULE.useUp - town.state.tick);
  expect(lastSupper(town, home)?.portions).toBe(0);
});

test('record only the real portions eaten and keep the original reservation when the cart comes back light', () => {
  const { town, home, shop, shortcut } = street(1);
  town.pave(shortcut);
  fetch(town, shop, 'grain', 8);
  const cart = town.state.walkers.find((w) => w.bld === shop.id && w.carry === 'grain')!;
  expect(cart.wanted).toBe(8);
  familyOf(town).stock.grain = 5;
  cartArrives(town, cart);
  home.pantry = { grain: 1 };
  stepHome(town, home, SCHEDULE.useUp);
  expect(lastSupper(town, home)).toMatchObject({
    portions: 1,
    floors: 3,
    stop: { at: 'cart', good: 'grain', reserved: 8, carried: 5, store: 'family' },
  });
  cartArrives(town, cart);
  expect(lastSupper(town, home)?.stop).toMatchObject({ carried: 5 });
});

test('a trade setting alone is no sale, and a merchant must have a reachable collection', () => {
  const { town, home, shortcut } = street(2);
  const store = familyOf(town);
  store.stock = { grain: 20 };
  town.state.freePlay!.trade.orders.pisae.grain = { kind: 'sell', loads: 1 };
  const check = () => {
    stepHome(town, home, SCHEDULE.useUp);
    return lastSupper(town, home)?.stop;
  };
  expect(check()?.at).toBe('road');
  send(town, 'merchant', 0, [town.map.gate], {
    trip: {
      partner: 'pisae',
      year: 1,
      load: {},
      stops: [{ place: store.id, good: 'grain', way: 'out', units: 20 }],
    },
  });
  expect(check()?.at).not.toBe('sale');
  town.pave(shortcut);
  expect(check()).toEqual({ at: 'sale', good: 'grain', units: 20, order: false });
  for (const beat of [...town.state.beats]) town.dropBeat(beat.id);
  expect(check()?.at).toBe('round');
});

test('a seller who reached the door but could serve only one more floor is not a missing round', () => {
  const { town, home, shop } = street(3);
  const door = home.y * town.map.size + home.x - town.map.size;
  shop.stock = { grain: 12 };
  const walk = send(town, 'round', shop.id, [door - 1, door], {
    beat: shop.beats[0],
    left: 1,
    carry: 'grain',
  });
  walk.t = TILE_TICKS - 1;
  stepWalkers(town);
  stepHome(town, home, SCHEDULE.useUp);
  expect(lastSupper(town, home)?.stop).toEqual({ at: 'seller', left: 1 });
  home.hungry = -1;
  expect(lastSupper(town, home)).toBeUndefined();
});

test('the panel distinguishes a supplier, the basket on the cart and a sale', () => {
  const words = (stop: MissedSupper['stop']) => missedTable({ tick: 1, portions: 1, floors: 3, stop });
  expect(words({ at: 'cart', good: 'grain', reserved: 8, carried: 5, store: 'family' })).toEqual({
    count: 'Supper for 1 of 3 floors',
    reason: 'Grain from your house · 5 of 8 units on the way.',
  });
  expect(words({ at: 'sale', good: 'grain', units: 10, order: false }).reason).toContain('held for a sale');
  expect(words({ at: 'sale', good: 'grain', units: 10, order: true }).reason).toContain('held for the order');
  expect(words({ at: 'road', tiles: 43, short: 3 }).reason).toContain('43 tiles, 3 too far');
});

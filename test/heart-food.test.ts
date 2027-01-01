// The heart of a town: what reaches the tables. Each test is a fault that a review found: docs/review/36.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { MONTH } from '../src/data/year';
import { cartsOut, fetch, isOut } from '../src/sim/carts';
import { sellAtDoor } from '../src/sim/hawkers';
import { onSale } from '../src/sim/market';
import { eat, eatsVaried, FOODS } from '../src/sim/meals';
import { newBuilding, type Town } from '../src/sim/town';
import type { Stock, Walker } from '../src/sim/types';
import { openWares } from '../src/sim/wares';
import { coast, MAIN, put, ready } from './small-coast';
import { elbow } from './towns';

/** A street with four new families, a shop and a granary that has the same again each day. Everybody works. "before" changes
 * the town on its first day. */
function streetWith(stock: Stock, before?: (t: Town) => void) {
  const t = coast(0);
  openWares(t, ['shellfish']);
  const homes = [8, 10, 12, 14].map((x) =>
    Object.assign(put(t, 'plot', x, 18), { live: true, floors: 2, pantry: {}, meals: [], hungry: -2 }),
  );
  // A short round: along the doors and back.
  const walk = elbow(t, 7, MAIN, 22, MAIN);
  t.addBeat([...walk, ...walk.slice(1, -1).reverse()]);
  const granary = ready(t, 'granary', 20, 20 - BUILDINGS.granary.size);
  const seller = ready(t, 'food', 17, 20 - BUILDINGS.food.size);
  ready(t, 'well', 6, 20 - BUILDINGS.well.size);
  t.state.blds.find((b) => b.kind === 'family')!.stock = {};
  before?.(t);
  for (let tick = 0; tick < 3 * MONTH; tick++) {
    granary.stock = { ...stock };
    for (const b of [granary, seller]) b.staffed = true;
    t.step();
  }
  return homes.filter((home) => home.live && home.got.food > 0).length;
}

test('a shop with one food of any kind sends its seller, and every home on the street eats', () => {
  for (const good of FOODS) {
    expect([good, streetWith({ [good]: 200 })]).toEqual([good, 4]);
  }
});

test('the fish house of a market hall sells what people gather on the shore', () => {
  const t = coast(0);
  const hall = put(t, 'marketHall', 17, 20 - BUILDINGS.marketHall.size);
  hall.work!.done = 2;
  expect(onSale(hall, 'shellfish')).toBe(false);
  hall.work!.done = 3;
  for (const good of FOODS) expect([good, onSale(hall, good)]).toEqual([good, true]);
});

test('a handful of beans or grain does not stop the bread of Plain homes', () => {
  // Far away lives a family that wants bread and beans: the beans here are kept for it.
  const wantsBeans = (t: Town) => {
    Object.assign(put(t, 'plot', 25, 18), { live: true, q: 2, floors: 3, pantry: { bread: 90, beans: 90 } });
  };
  for (const handful of [{}, { beans: 1 }, { grain: 1 }, { barley: 2, fish: 1 }])
    expect([handful, streetWith({ bread: 100, ...handful }, wantsBeans)]).toEqual([handful, 4]);
});

/** Two rounds that share a piece of street, drawn by hand. One shop has its door on both, the other only on the first. */
function twoRounds(shops: number[], rounds: [number, number][]) {
  const t = coast(0);
  const homes = [6, 8, 10, 19, 22, 24].map((x) =>
    Object.assign(put(t, 'plot', x, 18), { live: true, floors: 2, pantry: {}, meals: [], hungry: -2 }),
  );
  ready(t, 'well', 9, MAIN + 1);
  ready(t, 'well', 21, MAIN + 1);
  const granary = ready(t, 'granary', 15, MAIN - BUILDINGS.granary.size);
  const sellers = shops.map((x) => ready(t, 'food', x, MAIN + 1));
  // Each shop came with a round of its own. The player draws his.
  t.setAuto(false);
  for (const { id } of [...t.state.beats]) t.dropBeat(id);
  for (const [from, to] of rounds) {
    const walk = elbow(t, from, MAIN, to, MAIN);
    t.addBeat([...walk, ...walk.slice(1, -1).reverse()]);
  }
  for (let tick = 0; tick < 3 * MONTH; tick++) {
    granary.stock = { grain: 200 };
    for (const b of [granary, ...sellers]) b.staffed = true;
    t.step();
  }
  return { t, sellers, fed: homes.filter((home) => home.live && home.got.food > 0).length };
}

test('two shops walk two rounds, whoever was built first', () => {
  const [both, one] = [14, 7];
  const [west, east]: [number, number][] = [
    [5, 15],
    [13, 26],
  ];
  for (const shops of [
    [both, one],
    [one, both],
  ])
    for (const rounds of [
      [west, east],
      [east, west],
    ]) {
      const { sellers, fed } = twoRounds(shops, rounds);
      expect(new Set(sellers.flatMap((b) => b.beats)).size).toBe(2);
      expect(fed).toBe(6);
    }
});

test('a round without homes of its own takes no shop away from a full street', () => {
  // The second round goes on over the empty half of the street.
  const { sellers } = twoRounds(
    [14, 7],
    [
      [5, 26],
      [13, 30],
    ],
  );
  expect(sellers.map((b) => b.beats.length)).toEqual([1, 1]);
  expect(new Set(sellers.flatMap((b) => b.beats)).size).toBe(1);
});

test('a home with scraps of three foods in its pantry gets one whole dish when it is the turn of another food', () => {
  const t = coast(0);
  const home = put(t, 'plot', 10, 18);
  const bought = { bread: 6, beans: 1, fish: 1, pork: 1 };
  Object.assign(home, {
    live: true,
    q: 2,
    floors: 3,
    cloth: 6,
    pantry: { ...bought },
    meals: ['bread', 'bread'],
  });
  home.got.food = 4;
  const shop = ready(t, 'food', 17, MAIN + 1);
  const varied: boolean[] = [];
  for (let visit = 0; visit < 24; visit++) {
    shop.stock = { bread: 60, beans: 60, fish: 60, pork: 60 };
    sellAtDoor(t, shop, home);
    eat(home, true);
    varied.push(eatsVaried(home));
  }
  expect(varied.slice(0, 3)).toContain(true);
  // One month of bread more is no reason to lose the home: see BAD_MONTHS.
  expect(varied.some((one, i) => i > 2 && !one && !varied[i - 1])).toBe(false);
  // He pays for the dish of this month, and does not fill the pantry for good.
  expect(Object.values(home.pantry!).reduce((sum, units) => sum + units, 0)).toBeLessThanOrEqual(12);
});

test('twice the shops look at about twice the walkers, and not at four times as many', () => {
  const looks = (count: number) => {
    const t = coast(0);
    const shops = Array.from({ length: count }, (_, i) => newBuilding(1000 + i, 'food', 0, 0));
    for (const b of shops) Object.assign(b, { staffed: true, stock: { bread: 20 } });
    let seen = 0;
    // Each shop has a seller and a cart on the way.
    t.state.walkers = shops.flatMap((b) =>
      (['round', 'cart'] as const).map(
        (job) =>
          ({
            ...{ id: b.id * 2, job, path: [0], i: 0, t: 0, wait: 0, carry: 'grain', units: 5 },
            get bld() {
              seen++;
              return b.id;
            },
          }) as Walker,
      ),
    );
    for (const b of shops) {
      for (const good of FOODS) fetch(t, b, good, good === 'grain' ? 5 : 0);
      expect(cartsOut(t, b, 'grain')).toHaveLength(1);
      expect(isOut(t, b, 'bread')).toBe(false);
    }
    return seen;
  };
  expect(looks(40)).toBeLessThanOrEqual(2 * looks(20));
});

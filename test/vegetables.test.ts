import { expect, test } from 'bun:test';
import { CROPS } from '../src/data/fields';
import { RIVER_MOUTH } from '../src/data/maps';
import { MONTH, SCHEDULE } from '../src/data/year';
import { bring, cartArrives, fetch } from '../src/sim/carts';
import { digDitch } from '../src/sim/ditches';
import { ditchesFor } from '../src/sim/ditchSpots';
import { isWet } from '../src/sim/fieldLand';
import { clearFields, reachOf, sowFields } from '../src/sim/fields';
import { ageVegetables } from '../src/sim/fresh';
import { add, countMade, flow, onTheWay, stockOf } from '../src/sim/goods';
import { sellAtDoor } from '../src/sim/hawkers';
import { appetiteOf, eat, eatsThreeFoods, eatsVaried, putAway, shelvesFor, shopping } from '../src/sim/meals';
import { send, sendHomeLostWalkers } from '../src/sim/people';
import { comingTo, goingFrom } from '../src/sim/promises';
import { supper } from '../src/sim/supper';
import { newBuilding, type Town } from '../src/sim/town';
import { Steward, TRADES } from './players/steward';
import { at, coast, put, ready } from './small-coast';
import { playWith } from './switches';

playWith({ water: true });
const homesIn = (t: Town) => t.state.blds.filter(({ kind, live }) => kind === 'plot' && live);

test('two pickings on one shelf spoil a month apart, even in a closed granary', () => {
  const t = coast();
  const store = ready(t, 'granary', 24, 17);
  t.pause(store.id, true);
  add(store, 'vegetables', 12);
  countMade(t, 'vegetables', 12);
  for (let i = 0; i < MONTH; i++) t.step();
  expect(store.oldVegetables).toBe(12);
  add(store, 'vegetables', 8);
  countMade(t, 'vegetables', 8);
  for (let i = 0; i < MONTH; i++) t.step();
  expect(store.stock.vegetables).toBe(8);
  expect(store.oldVegetables).toBe(8);
  expect(flow(t, 'vegetables')).toEqual({ made: 20, used: 12 });
  for (let i = 0; i < MONTH; i++) t.step();
  expect(store.stock.vegetables).toBe(0);
  expect(flow(t, 'vegetables')).toEqual({ made: 20, used: 20 });
  expect(t.setTrade('pisae', 'vegetables', { kind: 'sell', loads: 1 })).not.toBe('');
  expect(t.setTrade('cortona', 'vegetables', { kind: 'sell', loads: 1 })).not.toBe('');
});

test('the oldest picking goes first, from cart to cart and right up to the door', () => {
  const t = coast();
  const home = put(t, 'plot', 10, 21);
  Object.assign(home, {
    live: true,
    q: 2,
    floors: 3,
    pantry: { bread: 6, fish: 2 },
    meals: ['bread', 'bread'],
  });
  home.got.food = 3;
  const shop = ready(t, 'food', 13, 21);
  const store = ready(t, 'granary', 24, 17);
  const garden = newBuilding(t.state.next++, 'farmhouse', 16, 21);
  t.state.blds.push(garden);
  t.rebuild();
  garden.stock.vegetables = 13;
  countMade(t, 'vegetables', 13);
  ageVegetables(t);
  add(garden, 'vegetables', 7);
  countMade(t, 'vegetables', 7);
  bring(t, garden, 'vegetables');
  const cart = t.state.walkers.at(-1)!;
  expect(cart.oldVegetables).toBe(13);
  expect(onTheWay(t, 'vegetables')).toBe(20);
  cartArrives(t, cart);
  expect(store.oldVegetables).toBe(13);
  fetch(t, shop, 'vegetables', 10);
  const fetching = t.state.walkers.at(-1)!;
  cartArrives(t, fetching);
  expect(fetching.oldVegetables).toBe(10);
  expect(store.oldVegetables).toBe(3);
  cartArrives(t, fetching);
  const before = JSON.stringify(t.state);
  expect(supper(t, home)).toEqual({ dish: 'bread', need: { good: 'vegetables', short: 1 }, shop });
  expect(JSON.stringify(t.state)).toBe(before);
  expect(sellAtDoor(t, shop, home)).toBe(true);
  expect(supper(t, home)).toEqual({ dish: 'fish' });
  // For the family they are new: they come on the next table.
  expect(home.oldVegetables).toBeUndefined();
  expect(shop.oldVegetables).toBe(9);
  expect(eat(home, true)).toBe(true);
  expect(eatsVaried(home)).toBe(true);
  expect(home.oldVegetables).toBeUndefined();
  expect(home.pantry).toEqual({ bread: 6, fish: 0, vegetables: 0 });
  ageVegetables(t);
  expect(stockOf(t, 'vegetables')).toBe(7);
  expect(flow(t, 'vegetables')).toEqual({ made: 20, used: 13 });
});

test('vegetables from the round lie in the pantry until the next meal, and not longer', () => {
  const t = coast();
  const home = put(t, 'plot', 10, 21);
  Object.assign(home, { live: true, q: 2, floors: 3, pantry: { bread: 6 }, meals: ['bread'] });
  home.got.food = 3;
  const shop = ready(t, 'food', 13, 21);
  shop.stock.vegetables = 3;
  // The first of the month comes, he sells what is left of last month, and the next first comes before the meal.
  ageVegetables(t);
  sellAtDoor(t, shop, home);
  expect(home.got.food).toBe(4);
  ageVegetables(t);
  expect(home.pantry?.vegetables).toBe(3);
  ageVegetables(t);
  expect(home.got.food).toBe(3);
  expect(home.pantry?.vegetables).toBe(0);
  // Sold at the door is in the books already.
  expect(flow(t, 'vegetables').used).toBe(3);
});

/** Lives until month 72. In the last year: what the families ate of their vegetables, and what went bad with them. */
function lastTable(player: Steward, eachPause = () => {}) {
  const { t } = player;
  let [eaten, lost] = [0, 0];
  const lying = () => new Map(homesIn(t).map((home) => [home.id, home.pantry?.vegetables ?? 0]));
  while (t.month() < 72) {
    if (t.state.tick % player.ways.pause === 0) player.act();
    eachPause();
    const before = t.month() >= 60 ? lying() : undefined;
    t.step();
    t.news.length = 0;
    for (const home of before ? homesIn(t) : []) {
      const gone = (before!.get(home.id) ?? 0) - (home.pantry?.vegetables ?? 0);
      if (gone <= 0) continue;
      if (t.state.tick % MONTH === SCHEDULE.useUp) eaten += gone;
      else lost += gone;
    }
  }
  return { eaten, lost };
}
test('the vegetables of a farmhouse on wet land come to the tables too', () => {
  const player = new Steward(RIVER_MOUTH, TRADES.mixed, { people: 600 });
  const { t } = player;
  const { eaten, lost } = lastTable(player, () => {
    if (t.state.tick !== 48 * MONTH) return;
    const [{ field, tiles }] = ditchesFor(t);
    expect(digDitch(t, tiles, true)).toBe(true);
    const wet = reachOf(t, field.id).filter((tile) => isWet(t, tile));
    clearFields(t, wet);
    expect(sowFields(t, 'vegetables', wet)).toBe(true);
  });
  expect(eaten).toBeGreaterThan(10);
  expect(lost).toBeLessThan(eaten / 2);
}, 40000);

test('a delivery spoiled en route cannot turn into a pickup, and promises shrink with the crop', () => {
  const t = coast();
  const granary = ready(t, 'granary', 24, 17);
  const shop = ready(t, 'food', 13, 21);
  granary.stock.vegetables = 20;
  const out = send(t, 'cart', shop.id, [at(13, 20)], { place: granary.id, carry: 'vegetables', units: 10 });
  ageVegetables(t);
  fetch(t, shop, 'vegetables', 20);
  add(granary, 'vegetables', 3);
  expect(goingFrom(t, granary.id, 'vegetables')).toBe(20);
  ageVegetables(t);
  expect(goingFrom(t, granary.id, 'vegetables')).toBe(3);
  expect(comingTo(t, granary.id, 'vegetables')).toBe(0);
  cartArrives(t, out);
  expect(out.units).toBe(0);
  expect(granary.stock.vegetables).toBe(3);
});

test('a lost cart and a removed shop do not refresh their baskets', () => {
  const t = coast();
  const granary = ready(t, 'granary', 24, 17);
  const shop = ready(t, 'food', 13, 21);
  shop.stock.vegetables = 3;
  send(t, 'cart', shop.id, [at(7, 11)], { carry: 'vegetables', units: 6 });
  ageVegetables(t);
  sendHomeLostWalkers(t);
  expect(t.state.walkers).toHaveLength(0);
  expect(stockOf(t, 'vegetables')).toBe(9);
  t.remove(at(13, 21));
  expect(granary.oldVegetables).toBe(9);
  ageVegetables(t);
  expect(stockOf(t, 'vegetables')).toBe(0);
});

test('vegetables finish a short loaf or a dish of beans before the family touches another whole dish', () => {
  for (const good of ['bread', 'beans', 'fish'] as const) {
    const home = newBuilding(1, 'plot', 1, 1);
    Object.assign(home, {
      floors: 3,
      pantry: { [good]: 2, vegetables: 1, grain: 3 },
      meals: good === 'bread' ? [] : ['bread', 'bread'],
    });
    expect(eat(home, true)).toBe(true);
    expect(home.meals!.at(-1)).toBe(good);
    expect(home.pantry).toEqual({ [good]: 0, vegetables: 0, grain: 3 });
  }
});

test('undo restores the granary, but time still passes for both pickings', () => {
  for (const elapsed of [0, 1, 2]) {
    const t = coast();
    const store = ready(t, 'granary', 24, 17);
    store.stock.vegetables = 13;
    store.oldVegetables = 5;
    countMade(t, 'vegetables', 13);
    expect(t.remove(at(24, 17))).toBe(true);
    t.state.tick += elapsed * MONTH;
    expect(t.undo()).toBe(true);
    const kept = [13, 8, 0][elapsed];
    expect(t.bld(store.id)?.stock.vegetables).toBe(kept);
    expect(t.bld(store.id)?.oldVegetables).toBe([5, 8, undefined][elapsed]);
    expect(flow(t, 'vegetables').used).toBe(13 - kept);
  }
});

test('one portion goes beside the dish of every home on the round, also of one with a full pantry', () => {
  const t = coast();
  const shop = ready(t, 'food', 13, 21);
  const homes = [10, 16].map((x) => {
    const home = put(t, 'plot', x, 21);
    Object.assign(home, {
      live: true,
      q: 2,
      floors: 3,
      pantry: { bread: 6, fish: 3 },
      meals: ['bread', 'fish'],
    });
    home.got.food = 4;
    return home;
  });
  shop.stock = { vegetables: 3, beans: 30 };
  for (const home of homes) sellAtDoor(t, shop, home);
  expect(homes.map((home) => home.pantry!.vegetables)).toEqual([1, 1]);
  const [first, second] = homes;
  eat(first, true);
  expect(first.greens).toBe(0);
  // He had some this month. The last portion is for a neighbour, until he has forgotten the taste.
  sellAtDoor(t, shop, first);
  expect(first.pantry!.vegetables).toBe(0);
  expect(second.greens).toBeUndefined();
  eat(first, true);
  eat(first, true);
  sellAtDoor(t, shop, first);
  expect(first.pantry!.vegetables).toBe(1);
});

test('fresh vegetables stretch a full loaf and never add a free serving', () => {
  const home = newBuilding(1, 'plot', 1, 1);
  Object.assign(home, { floors: 3, pantry: { bread: 3, vegetables: 2 }, oldVegetables: 1 });
  expect(eat(home, true)).toBe(true);
  expect(home.pantry).toEqual({ bread: 1, vegetables: 1 });
  expect(home.meals).toEqual(['bread']);
  expect(home.oldVegetables).toBeUndefined();
  expect(eat(home, true)).toBe(false);
});

test('vegetables beside the bread are a food of their own, until they are forgotten', () => {
  const home = newBuilding(1, 'plot', 1, 1);
  Object.assign(home, {
    live: true,
    floors: 3,
    pantry: { bread: 30, vegetables: 1 },
    meals: ['bread'],
  });
  // A day of bread. One portion of vegetables goes beside it, and the dish is still called bread.
  expect(eat(home, true)).toBe(true);
  expect(home.meals).toEqual(['bread', 'bread']);
  expect([eatsVaried(home), home.greens]).toEqual([true, 0]);
  for (const isVaried of [true, true, false]) {
    expect(eat(home, true)).toBe(true);
    expect(eatsVaried(home)).toBe(isVaried);
  }
  // Bread, fish, and the vegetables beside them: a fine table of three foods.
  Object.assign(home, { pantry: { bread: 6, fish: 3, vegetables: 1 }, meals: [], greens: undefined });
  for (let i = 0; i < 3; i++) eat(home, true, true);
  expect(new Set(home.meals)).toEqual(new Set(['bread', 'fish']));
  expect(eatsThreeFoods(home)).toBe(true);
  for (let i = 0; i < 6; i++) {
    home.pantry!.bread = 3;
    eat(home, true, true);
  }
  expect(home.greens).toBeUndefined();
});

test('a house that lives finely has its third food in every month, also after the winter', () => {
  const t = coast();
  const shop = ready(t, 'food', 13, 21);
  const home = put(t, 'plot', 10, 21);
  Object.assign(home, { live: true, q: 3, floors: 4, cloth: 12, pantry: {}, meals: ['bread'] });
  home.got.food = 1;
  for (let month = 0; month < 36; month++) {
    // What is picked in one month stands in the shop in the next one.
    const isPicked = CROPS.vegetables.reaps.includes(((month + 11) % 12) + 1);
    shop.stock = { bread: 40, beans: 40, vegetables: isPicked ? 4 : 0 };
    const bought = shopping(shop, home, true, 0, true);
    putAway(home, bought, true, true);
    ageVegetables(t);
    eat(home, true, true);
    if (month >= 12) expect(eatsThreeFoods(home), `month ${(month % 12) + 1}`).toBe(true);
  }
});

test('a leek beside the fish never costs a house its next dish', () => {
  const t = coast();
  const shop = ready(t, 'food', 13, 21);
  const home = put(t, 'plot', 10, 21);
  Object.assign(home, { live: true, q: 4, floors: 4, cloth: 12, pantry: {}, meals: ['bread'] });
  home.got.food = 1;
  const eaten: string[] = [];
  for (let month = 0; month < 48; month++) {
    // A shop with a little of everything, and vegetables only now and then.
    shop.stock = { bread: 40, beans: 30, fish: 40, vegetables: [1, 0, 0, 0, 1][month % 5] };
    putAway(home, shopping(shop, home, true, 0, true), true, true);
    ageVegetables(t);
    eat(home, true, true);
    eaten.push(home.meals!.at(-1)!);
    if (month >= 6) expect([month, eatsVaried(home), eatsThreeFoods(home)]).toEqual([month, true, true]);
  }
  // Every third meal is another dish than bread, the whole time, and never twice the same.
  const others = eaten.filter((dish) => dish !== 'bread');
  expect(others.length).toBe(16);
  expect(others.every((dish, i) => dish !== others[i - 1])).toBe(true);
});

test('vegetables take no room on the shelf from the beans and the fish', () => {
  const shelf = (greens: number) => {
    const stock = { bread: 200, grain: 100, beans: 100, fish: 100, vegetables: greens } as Record<
      string,
      number
    >;
    const floors = { bread: 60, grain: 0 };
    const all = shelvesFor(floors, appetiteOf(floors), (good) => stock[good] ?? 0, 2);
    return Object.fromEntries(all) as Record<string, number>;
  };
  const [without, with10] = [shelf(0), shelf(10)];
  expect([with10.beans, with10.fish, with10.bread]).toEqual([without.beans, without.fish, without.bread]);
  expect(with10.vegetables).toBeGreaterThanOrEqual(10);
});

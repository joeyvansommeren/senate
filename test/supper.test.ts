import { expect, test } from 'bun:test';
import { sellAtDoor } from '../src/sim/hawkers';
import { supper } from '../src/sim/supper';
import { coast, put, ready } from './small-coast';

function street() {
  const t = coast();
  const home = put(t, 'plot', 10, 21);
  Object.assign(home, {
    live: true,
    q: 2,
    floors: 3,
    pantry: { bread: 6, beans: 2, pork: 2 },
    meals: ['bread', 'bread'],
  });
  home.got.food = 4;
  ready(t, 'granary', 24, 17);
  const shop = ready(t, 'food', 13, 21);
  shop.stock = { pork: 1 };
  t.rebuild();
  return { t, home, shop };
}

test('the panel predicts supper before and after the visit without changing the pantry', () => {
  const { t, home, shop } = street();
  const before = JSON.stringify(t.state);
  expect(supper(t, home)).toEqual({ dish: 'bread', need: { good: 'pork', short: 1 }, shop });
  expect(JSON.stringify(t.state)).toBe(before);
  sellAtDoor(t, shop, home);
  expect(supper(t, home)).toEqual({ dish: 'pork' });
});

test('a stopped shop cannot promise a dish, and a mixed meal follows the cook', () => {
  const { t, home, shop } = street();
  shop.paused = true;
  expect(supper(t, home).shop).toBeUndefined();
  home.pantry = { grain: 1, beans: 2 };
  expect(supper(t, home).dish).toBe('beans');
  home.pantry = { beans: 2 };
  expect(supper(t, home).dish).toBeUndefined();
  delete home.pantry;
  supper(t, home);
  expect(home.pantry).toBeUndefined();
});

test('a third dish must differ from the last two food families', () => {
  const { t, home, shop } = street();
  home.q = 4;
  home.meals = ['bread', 'beans', 'bread', 'bread'];
  shop.stock.beans = 10;
  expect(supper(t, home).need).toEqual({ good: 'pork', short: 1 });
});

test('a Decent family with cloth can finish the beans beside its fish when it lacks variety', () => {
  const { t, home, shop } = street();
  home.pantry = { bread: 6, beans: 2, fish: 1 };
  shop.stock = { beans: 1 };
  expect(supper(t, home).shop).toBeUndefined();
  expect(sellAtDoor(t, shop, home)).toBe(false);
  home.cloth = 1;
  expect(supper(t, home)).toEqual({ dish: 'bread', need: { good: 'beans', short: 1 }, shop });
  expect(sellAtDoor(t, shop, home)).toBe(true);
  expect(supper(t, home).dish).toBe('beans');
});

import { expect, test } from 'bun:test';
import { forgetGround, prepareGround } from '../src/view/ground';
import { View } from '../src/view/view';
import { at, coast, MAIN, ready } from './small-coast';

test('the cart plan changes for traffic and for wheels, even if the town revision stays the same', () => {
  const t = coast();
  const shop = ready(t, 'food', 12, MAIN - 1);
  const tile = at(12, MAIN);
  const v = new View();
  // Outside the map no block needs drawing. Only a change of the whole ground takes a frame.
  const unchanged = () => prepareGround(v, t, { left: 90000, top: 90000, right: 90001, bottom: 90001 });
  v.lens = 'busy';
  t.busy.fill(0);
  t.carts.clear();
  expect(unchanged()).toBe(false);
  expect(unchanged()).toBe(true);
  t.busy[tile] = 1;
  expect(unchanged()).toBe(false);
  expect(v.ground.wheels?.[tile]).toBe(1);
  t.carts.set(shop.id, [tile]);
  expect(unchanged()).toBe(false);
  expect(v.ground.wheels?.[tile]).toBe(0);
  t.busy[tile] = 0;
  expect(unchanged()).toBe(false);
  expect(unchanged()).toBe(true);
  v.lens = 'none';
  expect(unchanged()).toBe(false);
  expect(v.ground.wheels).toBeUndefined();
  t.busy[tile] = 1;
  expect(unchanged()).toBe(true);
  v.lens = 'busy';
  expect(unchanged()).toBe(false);
  v.turn++;
  expect(unchanged()).toBe(false);
  expect(unchanged()).toBe(true);
  forgetGround(v);
});

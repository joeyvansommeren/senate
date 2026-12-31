import { expect, test } from 'bun:test';
import type { Walker } from '../src/sim/types';
import { GOODS_BOOK, TownLaw, Watch } from './law';
import { inTown, valley } from './small-valley';

test('the books catch goods lost in transit even between two looks on the same tick', () => {
  const t = valley('freePlay');
  const grain = inTown(t, 'grain');
  const cart: Walker = {
    id: 1,
    job: 'cart',
    bld: 1,
    path: [t.map.gate],
    i: 0,
    t: 0,
    wait: 0,
    carry: 'wood',
    units: 7,
  };
  const load = { wood: 3, grain: 5 };
  t.state.walkers.push(
    cart,
    { ...cart, id: 2, job: 'merchant', carry: 'grain' },
    { ...cart, id: 3, job: 'merchant', trip: { partner: 'pisae', year: 1, stops: [], load } },
  );
  const law = new TownLaw(t, [GOODS_BOOK]);
  expect(law.check()).toEqual([]);
  cart.units = 6;
  load.grain--;
  expect(law.check()).toEqual(
    expect.arrayContaining([
      'goods: 9 wood in the town, and the book says 10',
      `goods: ${grain + 4} grain in the town, and the book says ${grain + 5}`,
    ]),
  );
});

test('one drag grows, closes and disappears from Undo without a tick passing', () => {
  const t = valley('freePlay');
  const watch = new Watch(t);
  const a = () => {};
  const b = () => {};
  t.beginStroke();
  t.remember(a);
  expect(watch.look(t)).toBe('act');
  t.remember(b);
  expect(watch.look(t)).toBe('act');
  expect(watch.fresh).toEqual([b]);
  t.endStroke();
  expect(watch.look(t)).toBe('nothing');
  expect(watch.fresh).toEqual([]);
  t.undo();
  expect(watch.look(t)).toBe('undo');
  expect(watch.popped).toEqual([a, b]);
  t.step();
  expect(watch.look(t)).toBe('time');
  expect(watch.popped).toEqual([]);
});

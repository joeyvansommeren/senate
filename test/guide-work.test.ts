import { expect, test } from 'bun:test';
import { MONTH } from '../src/data/year';
import { isCutOff } from '../src/sim/effort';
import { stepGoods } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { burnDown } from '../src/sim/ruins';
import { filledJobs } from '../src/sim/staff';
import { MAIN, put, settlers, valley } from './small-valley';

test('a pause and its Undo on the same day neither lend workers nor turn wool into free cloth', () => {
  const t = valley('freePlay');
  settlers(t, 12, 2);
  const shop = put(t, 'weaver', 10, MAIN + 1);
  shop.site = 0;
  t.rebuild();
  expect(shop.staffed).toBe(true);
  const jobs = filledJobs(t);
  stepGoods(t, 3);
  shop.effort = MONTH;
  shop.stock = { wool: 2 };
  t.pause(shop.id, true);
  expect(filledJobs(t)).toBeLessThan(jobs);
  stepGoods(t, 3);
  expect(shop.stock).toEqual({ wool: 2 });
  t.undo();
  expect(t.lastUndo.took).toBe(true);
  expect(filledJobs(t)).toBe(jobs);
  stepGoods(t, 3);
  expect(shop.stock).toEqual({ wool: 1, cloth: 1 });
  stepGoods(t, 3);
  expect(shop.stock).toEqual({ wool: 1, cloth: 1 });
});

test('a workshop loses the road to the gate even when its own doors stay the same', () => {
  const t = valley('freePlay');
  const bakery = put(t, 'bakery', 28, MAIN + 1);
  expect(isCutOff(t, bakery)).toBe(false);
  expect(t.remove(tileAt(t, 19, MAIN))).toBe(true);
  expect(isCutOff(t, bakery)).toBe(true);
  t.undo();
  expect(isCutOff(t, t.bld(bakery.id)!)).toBe(false);
});

test('the work list follows a new pit, workers arriving and a fire', () => {
  const t = valley('freePlay');
  const work = () => stepGoods(t, 3);
  work();
  const pit = put(t, 'claypit', 5, MAIN + 1);
  pit.effort = MONTH;
  work();
  expect(pit.stock.clay).toBeUndefined();
  pit.site = 0;
  pit.staffed = true;
  work();
  expect(pit.stock.clay).toBe(1);
  burnDown(t, pit);
  pit.effort = MONTH;
  pit.stock = {};
  pit.staffed = true;
  work();
  expect(pit.stock.clay).toBeUndefined();
});

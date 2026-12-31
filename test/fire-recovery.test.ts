import { expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { placePiece } from '../src/sim/beautyBuildings';
import { fireDetails, fireStage, stepFire } from '../src/sim/fire';
import { flow, stockOf } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { send } from '../src/sim/people';
import { buildAgain, ruinAt } from '../src/sim/ruins';
import { loadTown, saveTown } from '../src/sim/save';
import { isStillTrue } from '../src/sim/story';
import { Town } from '../src/sim/town';

function row() {
  const t = new Town(VALLEY);
  t.pave(Array.from({ length: 20 }, (_, i) => tileAt(t, i + 3, 24)));
  const store = t.place('store', 10, 25)!;
  const shop = t.place('goods', 13, 25)!;
  Object.assign(store, { site: 0, stock: { wood: 17, pottery: 12 }, heat: 100 });
  Object.assign(shop, { site: 0, heat: 100 });
  t.rebuild();
  t.state.freePlay!.trade.year += 2;
  t.state.tick = 27 * MONTH - 1;
  t.step();
  return { t, store, shop };
}

test('removing either warned roof and undo keep a valid warning and save', () => {
  for (const name of ['shop', 'store'] as const) {
    const rowNow = row();
    const { t, store, shop } = rowNow;
    const target = rowNow[name];
    const notice = t.state.freePlay!.wall.at(-1)!;
    expect(notice.key).toBe('fire-smell');
    expect(t.remove(tileAt(t, target.x, target.y))).toBeTrue();
    expect(loadTown(saveTown(t)).town).toBeTruthy();
    if (target === store) expect(isStillTrue(t, notice)).toBeFalse();
    expect(t.undo()).toBeTrue();
    expect(t.state.freePlay!.fire).toMatchObject({ id: store.id, neighbour: shop.id });
    expect(loadTown(saveTown(t)).town).toBeTruthy();
  }
});

test('each step, a jump and a ruin give the same town after a load', () => {
  const { t, store, shop } = row();
  for (let m = 0; m < 6; m++) {
    const other = loadTown(saveTown(t)).town!;
    expect(saveTown(other)).toBe(saveTown(t));
    for (let i = 0; i < MONTH; i++) {
      t.step();
      other.step();
    }
    expect(saveTown(other)).toBe(saveTown(t));
  }
  expect(t.bld(store.id)).toBeUndefined();
  expect(t.bld(shop.id)).toBeUndefined();
  expect(t.state.freePlay!.ruins).toHaveLength(2);
});

test('undo of a garden after its store burns does not restore burnt stock', () => {
  const { t, store } = row();
  store.staffed = true;
  expect(placePiece(t, 'urn', tileAt(t, 10, 19))).toBeTruthy();
  expect(stockOf(t, 'pottery')).toBe(9);
  for (let m = 0; m < 4; m++) {
    t.state.tick += MONTH;
    stepFire(t);
  }
  expect(t.undo()).toBeTrue();
  expect(t.bld(store.id)).toBeUndefined();
  expect(flow(t, 'pottery').used).toBe(12);
  expect(stockOf(t, 'pottery')).toBe(0);
});

test('shelves are lost, a cart turns back, and the next store takes over', () => {
  const { t, store, shop } = row();
  const spare = t.place('store', 17, 25)!;
  spare.site = 0;
  t.rebuild();
  expect(shop.src).toBe(store.id);
  const road = tileAt(t, 13, 24);
  const cart = send(t, 'cart', shop.id, [road, road - 1], { place: store.id, carry: 'pottery', wanted: 6 });
  for (let m = 0; m < 4; m++) {
    t.state.tick += MONTH;
    stepFire(t);
  }
  expect(cart.place).toBeUndefined();
  expect(shop.src).toBe(spare.id);
  expect(spare.stock).toEqual({});
  expect(flow(t, 'pottery').used).toBe(12);
  expect(ruinAt(t, tileAt(t, 11, 26))?.lost).toEqual({ wood: 17, pottery: 12 });
  expect(loadTown(saveTown(t)).town).toBeTruthy();
  t.state.money = t.creditLimit;
  expect(buildAgain(t, store.id)).toBeNull();
  expect(t.bld(store.id)).toBeUndefined();
  expect(fireStage(t, shop)).toBe('burning');
  expect(fireDetails(t, shop).monthsLeft).toBe(1);
});

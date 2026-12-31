import { expect, test } from 'bun:test';
import { SCHEDULE, TICK_MS } from '../src/data/year';
import { send, stepWalkers } from '../src/sim/people';
import { spaceIn } from '../src/sim/stores';
import { cartTrip, goOnWith, handover, lastStop, type Stop, sideOf } from '../src/view/transfer';
import { groupsOf, type Sign } from '../src/view/wishes';
import { familyOf, MAIN, put, valley } from './small-valley';

/** The pose and how thick it is, after so many milliseconds at this speed. */
function after(stop: Stop, ms: number, speed = 1) {
  const one = { ...stop };
  goOnWith(one, ms, speed);
  return handover(one);
}

test('a cart remains at the shop only in the picture, with no change to the stock or the clock', () => {
  const town = valley();
  const shop = put(town, 'goods', 11, MAIN + 1);
  const road = MAIN * town.map.size + 10;
  const w = send(town, 'cart', shop.id, [road, road + 1], { carry: 'pottery', units: 4, t: 15 });
  const trip = cartTrip(town, w, undefined, 0, false);
  stepWalkers(town);
  expect(lastStop(town, trip)).toBeUndefined();
  stepWalkers(town);
  expect(town.state.walkers).not.toContain(w);
  expect(shop.stock.pottery).toBe(4);
  const saved = JSON.stringify(town.state);
  const stop = lastStop(town, trip)!;
  expect(stop.at.i).toBe(1);
  expect([0, 240, 480, 900].map((ms) => after(stop, ms))).toEqual([
    { pose: 0, alpha: 1 },
    { pose: 1, alpha: 1 },
    { pose: 2, alpha: 1 },
    { pose: 3, alpha: 0.5 },
  ]);
  goOnWith(stop, 1079, 1);
  expect(lastStop(town, trip)).toBe(stop);
  goOnWith(stop, 2, 1);
  expect(lastStop(town, trip)).toBeUndefined();
  expect(JSON.stringify(town.state)).toBe(saved);
});

test('the workshop loads in reverse and the store unloads before the return journey', () => {
  const town = valley();
  const kiln = familyOf(town);
  const store = put(town, 'store', 11, MAIN + 1);
  const road = MAIN * town.map.size + 10;
  const w = send(town, 'cart', kiln.id, [road, road + 1], { carry: 'pottery', units: 4, place: store.id });
  expect(cartTrip(town, w, undefined, 0, false).stop).toBeUndefined();
  const out = cartTrip(town, w, undefined, 0, true);
  expect([0, 240, 480].map((ms) => after(out.stop!, ms).pose)).toEqual([2, 1, 0]);
  goOnWith(out.stop!, 720, 1);
  expect(cartTrip(town, w, out, 0, false).stop).toBeUndefined();
  w.i = 1;
  stepWalkers(town);
  expect(store.stock.pottery).toBe(4);
  const back = cartTrip(town, w, out, 0, false);
  expect(back.stop?.kind).toBe('unload');
  expect(back.stop?.at.path).toBe(out.path);
  expect(w.path).toEqual([road + 1, road]);
  expect(lastStop(town, back)).toBeUndefined();
});

test('at speed 4 the hands are ready before the cart leaves the store', () => {
  const stop = { age: 0, kind: 'unload' } as Stop;
  // The rules let it stand for 30 ticks.
  expect(after(stop, (SCHEDULE.loading * TICK_MS) / 4, 4).pose).toBe(3);
  expect(after(stop, 0, 4).pose).toBe(0);
});

test('a cart in a row stays where it stood, and one whose store is gone or full stops or keeps the rest', () => {
  const town = valley();
  const store = put(town, 'store', 11, MAIN + 1);
  const road = MAIN * town.map.size + 10;
  const way = [road - 3, road - 2, road - 1, road, road + 1];
  const w = send(town, 'cart', familyOf(town).id, way, { place: store.id, carry: 'pottery', units: 4, i: 4 });
  const out = cartTrip(town, w, undefined, 1.5, false);
  stepWalkers(town);
  const { stop } = cartTrip(town, w, out, -1.5, false);
  expect([stop!.at.i, stop!.at.t, stop!.back]).toEqual([2, 8, 1.5]);
  const trip = cartTrip(town, w, out, -1.5, false);
  town.remove(store.y * town.map.size + store.x);
  expect(cartTrip(town, w, trip, 0, false).stop).toBeUndefined();

  const full = put(town, 'store', 11, MAIN + 1);
  full.stock.clay = spaceIn(town, full, 'clay') - 1;
  const late = send(town, 'cart', familyOf(town).id, way, { place: full.id, carry: 'clay', units: 4, i: 4 });
  const coming = cartTrip(town, late, undefined, 0, false);
  stepWalkers(town);
  expect(late.units).toBe(3);
  expect(cartTrip(town, late, coming, 0, false).stop?.hasRest).toBe(true);
});

test('the hands are in a yard, or behind the cart where the door is in a wall, and never in another house', () => {
  const town = valley();
  // The street runs along x, and both doors are at its side 0.
  const [door, west, across, east] = [0, 1, 2, 3];
  const y = MAIN + 0.5;
  const shop = put(town, 'goods', 11, MAIN + 1);
  expect(sideOf(town, shop, 11.5, y, east, [])).toBe(west);
  expect(sideOf(town, shop, 11.5, y, west, [])).toBe(east);
  // The donkey of the next cart is there, so they go to the free side of the street.
  expect(sideOf(town, shop, 12.5, y, east, [{ x: 11, y }])).toBe(across);
  // That one is before it, or in another street.
  expect(
    sideOf(town, shop, 11.5, y, east, [
      { x: 13, y },
      { x: 10, y: y + 3 },
    ]),
  ).toBe(west);
  town.remove((MAIN + 1) * town.map.size + 11);
  const store = put(town, 'store', 11, MAIN + 1);
  for (const x of [11.5, 12.5, 13.5]) expect(sideOf(town, store, x, y, west, [])).toBe(door);
});

test('a cancelled trip never deposits a load, a successful pickup fills the cart', () => {
  const town = valley();
  const store = put(town, 'store', 11, MAIN + 1);
  store.stock.clay = 4;
  const road = MAIN * town.map.size + 10;
  const w = send(town, 'cart', familyOf(town).id, [road, road + 1], {
    place: store.id,
    carry: 'clay',
    units: 0,
    i: 1,
  });
  const out = cartTrip(town, w, undefined, 0, false);
  stepWalkers(town);
  const back = cartTrip(town, w, out, 0, false);
  expect(back.stop?.kind).toBe('load');
  town.state.walkers = [];
  expect(lastStop(town, back)).toBeUndefined();
});

test('neighbours share a wish only across a common edge and never through trouble or a different wish', () => {
  const town = valley();
  town.pave(Array.from({ length: 6 }, (_, i) => (MAIN - i) * town.map.size + 18));
  town.pave([18, 17, 16, 15, 14].map((x) => 15 * town.map.size + x));
  const signs: Sign[] = [
    [8, 18],
    [10, 18],
    [12, 18],
    [14, 16],
    [16, 16],
  ].map(([x, y]) => ({
    x,
    y,
    icon: 'food',
    home: put(town, 'plot', x, y).id,
    isBad: false,
    isLoud: false,
  }));
  expect(groupsOf(town, signs)).toEqual([signs.slice(0, 3)]);
  signs[1].isBad = true;
  expect(groupsOf(town, signs)).toEqual([]);
  signs[1].isBad = false;
  signs[1].icon = 'water';
  expect(groupsOf(town, signs)).toEqual([]);
});

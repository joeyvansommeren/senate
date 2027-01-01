// Stone grows under a timber bridge while carts go over it.
import { expect, test } from 'bun:test';
import { aqueductStages, pierCount, WATER_BRIDGE, WATER_PARTS } from '../src/data/bigTown';
import { CROSSINGS, TIMBER_LASTS } from '../src/data/crossings';
import { GOOD_DEFS, LOAD } from '../src/data/goods';
import { MONTH } from '../src/data/year';
import { refundOfCrossing, stepCrossings } from '../src/sim/crossingSites';
import {
  closeCrossing,
  crossingAt,
  crossingOffers,
  crossingSentence,
  damageCrossing,
} from '../src/sim/crossings';
import { flow } from '../src/sim/goods';
import { pathBetween } from '../src/sim/ground';
import { callMasons, masonsOffer } from '../src/sim/masons';
import { monthlyUpkeep } from '../src/sim/money';
import { staffRows } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import type { Good, Stock } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { areCrossingsWhole } from '../src/sim/wholeCrossings';
import { COINS_BALANCE } from './balance';
import { ready } from './crossing-town';
import { TownLaw } from './law';
import { decadeCost, Mason } from './players/mason';
import { playWith } from './switches';

playWith({ stone: true });

const PRICE = CROSSINGS.stone;
function old(width = 5, kind: 'timberHigh' | 'timberLow' = 'timberHigh') {
  const town = ready(kind, width);
  const { t, c, store } = town;
  c.since = 0;
  store.stock = { ...store.stock, stone: PRICE.stone * width * LOAD };
  // The first day of June.
  t.state.tick = 3 * MONTH;
  t.rebuild(true);
  const carts = () => pathBetween(t, [c.from], [c.to], true)?.length;
  const work = (ticks: number, town = t) => {
    for (let i = 0; i < ticks; i++) {
      town.state.tick++;
      stepCrossings(town);
    }
  };
  return { ...town, carts, work, book: () => t.state.freePlay!.crossings![0] };
}

test('carts go on at every tick, no timber is asked, and then it is a stone bridge on the same road', () => {
  const { t, c, store, carts, work, book } = old();
  const offer = masonsOffer(t, c)!;
  expect(offer).toMatchObject({
    coins: 5 * PRICE.coins,
    stone: 5 * PRICE.stone,
    why: '',
    arches: 3,
    piers: 2,
  });
  const [money, wood, way] = [t.state.money, store.stock.wood, carts()];
  expect(callMasons(t, c)).toBe('');
  expect(money - t.state.money).toBe(offer.coins);
  expect(store.stock).toMatchObject({ wood, stone: 0 });
  expect(staffRows(t).find(({ group }) => group === 'works')).toMatchObject({ jobs: 10, filled: 10 });
  expect(crossingSentence(t, c)).toContain('Pier 1 of 2');
  for (let i = 0; i < offer.ticks + offer.waitTicks - 1; i += 60) {
    work(Math.min(60, offer.ticks + offer.waitTicks - 1 - i));
    expect(carts()).toBe(way);
    expect(isWhole(t.state, t.map)).toBe(true);
  }
  expect(book()).toMatchObject({ kind: 'timberHigh', masons: 1 });
  work(1);
  expect(book().kind).toBe('stone');
  expect(book().masons).toBeUndefined();
  expect(carts()).toBe(way);
  expect(crossingAt(t, c.from)?.crossing.kind).toBe('stone');
  expect(isWhole(t.state, t.map)).toBe(true);
  // It never gives way now.
  work(2 * TIMBER_LASTS * MONTH);
  expect(book().damagedBay).toBeUndefined();
});

test('undo brings back the timber, its age, the coins and the blocks, before and after it is ready', () => {
  for (const late of [false, true]) {
    const { t, c, store, work, book } = old();
    const before = { money: t.state.money, stock: { ...store.stock } };
    const timber = refundOfCrossing(t, c);
    expect(callMasons(t, c)).toBe('');
    const spent = before.money - t.state.money;
    if (late) work(12 * MONTH);
    // A year later he gets what the stone bridge gives more than the timber one, when somebody takes it down. That is nothing.
    if (late) before.money -= spent;
    // And the blocks stay in the stone bridge that he takes down.
    const blocks = flow(t, 'stone').used;
    if (late) before.stock.stone = store.stock.stone;
    expect(refundOfCrossing(t, book())).toBeLessThanOrEqual(timber);
    expect(book().kind).toBe(late ? 'stone' : 'timberHigh');
    expect(t.undo()).toBe(true);
    expect(book()).toMatchObject({ kind: 'timberHigh', since: 0 });
    expect(book().masons).toBeUndefined();
    expect({ money: t.state.money, stock: store.stock }).toEqual(before);
    expect(flow(t, 'stone').used).toBe(late ? blocks : 0);
    // The clock jumped over New Year without the merchants, so only the bridge is looked at.
    expect(areCrossingsWhole(t.state, t.map)).toBe(true);
  }
});

test('not under a low deck over a wide river, a broken bay, or a site, and not without stone', () => {
  const low = old(5, 'timberLow');
  expect(masonsOffer(low.t, low.c)).toBeUndefined();
  expect(callMasons(low.t, low.c)).not.toBe('');
  const small = old(2, 'timberLow');
  expect(masonsOffer(small.t, small.c)?.why).toBe('');
  const broken = old();
  damageCrossing(broken.t, broken.c, 1);
  expect(callMasons(broken.t, broken.c)).not.toBe('');
  const poor = old();
  poor.store.stock.stone = LOAD;
  expect(masonsOffer(poor.t, poor.c)!.why).toContain('4 loads of stone');
  const twice = old();
  expect(callMasons(twice.t, twice.c)).toBe('');
  expect(callMasons(twice.t, twice.c)).not.toBe('');
});

test('a save on any day of the work goes on in the same way, and a false one does not open', () => {
  const { t, c, work, book } = old();
  callMasons(t, c);
  for (let i = 0; i < 9; i++) {
    const copy = new Town(t.map, structuredClone(t.state));
    work(777);
    work(777, copy);
    expect(copy.state.freePlay!.crossings).toEqual(t.state.freePlay!.crossings);
  }
  expect(book().kind).toBe('stone');
  const other = old();
  callMasons(other.t, other.c);
  for (const bad of [0, -1, 0.5, 99 * MONTH]) {
    other.c.masons = bad;
    expect(isWhole(other.t.state, other.t.map)).toBe(false);
  }
});

test('closed by the player it waits, and the masons rest too', () => {
  const { t, c, work } = old();
  callMasons(t, c);
  closeCrossing(t, c, true);
  const { masons } = c;
  work(MONTH);
  expect(c.masons).toBe(masons);
});

test('over 3 to 5 tiles stone costs clearly less than a high timber bridge in ten years, new and under an old deck', () => {
  for (const width of [3, 4, 5]) {
    const { t, c } = old(width);
    c.since = t.month();
    const elsewhere = ready('timberHigh', width);
    t.state.freePlay!.crossings = [];
    const offers = crossingOffers(t, elsewhere.from, elsewhere.to);
    const [timber, stone] = (['timberHigh', 'stone'] as const).map(
      (kind) => offers.find((o) => o.kind === kind)!,
    );
    expect(decadeCost(stone), `${width} new`).toBeLessThan(0.85 * decadeCost(timber));
    const under = decadeCost({ ...stone, wood: 0 });
    expect(under, `${width} old`).toBeLessThan(0.9 * decadeCost(timber, 8));
  }
});

test('a mason takes stone where it costs less or where many carts wait, and leaves a long quiet bridge as it is', () => {
  const wants = (width: number, carts: number, since = 0) => {
    const { t, c } = old(width);
    c.since = since;
    // A year before the old deck gives way.
    t.state.tick = 7 * 12 * MONTH;
    return new Mason(t).wantsStone(carts);
  };
  for (const width of [3, 4, 5]) expect(wants(width, 0), `${width} tiles`).toBe(true);
  expect(wants(8, 0)).toBe(false);
  expect(wants(8, 10)).toBe(true);
});

test('stone under an aqueduct pays for itself with the last stage that it saves', () => {
  const { tiles, stone, water } = WATER_BRIDGE;
  expect(WATER_PARTS[4] * water).toBeGreaterThanOrEqual(WATER_PARTS[5]);
  const worth = (goods: Stock) =>
    Object.entries(goods).reduce(
      (sum, [good, units]) => sum + (GOOD_DEFS[good as Good].sells! * units) / LOAD,
      0,
    );
  for (const length of [2 * tiles, 3 * tiles, 4 * tiles]) {
    const last = aqueductStages(length)[4];
    const saved = last.coins + worth(last.goods) + last.hands * last.months;
    expect(pierCount(length) * stone * GOOD_DEFS.stone.sells!, `${length} tiles`).toBeLessThan(saved);
  }
});

test('the month in which the stone is ready still pays for the timber, also when that is pay day itself', () => {
  const { t, c } = old();
  expect(callMasons(t, c)).toBe('');
  // The crew is at work, and its last hour is the first of a month.
  while (t.state.tick % MONTH) t.step();
  t.state.tick += MONTH - 200;
  for (let i = 0; i < 200; i++) t.step();
  expect(t.state.tick % MONTH).toBe(0);
  c.masons = 1;
  const law = new TownLaw(t, [COINS_BALANCE]);
  const timber = monthlyUpkeep(t);
  t.step();
  expect(c.kind).toBe('stone');
  expect(monthlyUpkeep(t)).toBeLessThan(timber);
  expect(-t.state.coins!.upkeep!.at(-2)!).toBeCloseTo(timber);
  expect(law.check()).toEqual([]);
});

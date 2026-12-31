// Silver: how it comes, what a run brings, the year in which nobody notices, what everybody asks after it, and how to end that.
import { expect, test } from 'bun:test';
import { GOLD_BANKS } from '../src/data/gold';
import { LOAD } from '../src/data/goods';
import { FREE_MAPS, VALLEY } from '../src/data/maps';
import { WAGE } from '../src/data/rules';
import { SILVER } from '../src/data/silver';
import { PARTNER_DEFS } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { coinTotal, note } from '../src/sim/coins';
import { closeGold } from '../src/sim/gold';
import { xyOf } from '../src/sim/ground';
import { yearAhead } from '../src/sim/outlook';
import { priceNow } from '../src/sim/prices';
import { loadTown, saveTown } from '../src/sim/save';
import {
  askMore,
  copperOut,
  hasGoodName,
  mayStrike,
  mintLacks,
  runOf,
  silverOf,
  startRun,
  stepCopper,
  stopRun,
  takeBack,
  wageNow,
} from '../src/sim/silver';
import { spotFor } from '../src/sim/spots';
import { jobsOf } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import { mostLoads, tradeOrder, tradeRows } from '../src/sim/trade';
import type { Bld, Kind, MapDef, SilverMix } from '../src/sim/types';
import { during } from './switches';

/** A town whose bronze is out, with its mint, a store with wood, and people. */
function town(map: MapDef = VALLEY, isStruck = true) {
  const t = new Town(map, 'freePlay');
  const dir = map.start[1] - map.start[0];
  const free = t.state.freePlay!;
  free.card = -1;
  t.state.money = 5000;
  t.pave(Array.from({ length: 20 }, (_, i) => map.gate + dir * i));
  free.coin = { state: 'wanted', since: 0, picture: 'hare' };
  const put = (kind: Kind) => {
    const b = t.place(kind, ...xyOf(t, spotFor(t, kind, map.gate)!.tile))!;
    b.site = 0;
    return b;
  };
  put('store').stock = { wood: 3 * LOAD };
  const mint = put('mint');
  Object.assign(put('plot'), { live: true, floors: 60, q: 1 });
  put('granary').stock = { grain: 25 * LOAD };
  if (isStruck) free.coin = { state: 'struck', since: 0, picture: 'hare', names: ['petronius', 'herennia'] };
  free.news!.events = {};
  // It sat in the month in which small coins ran short, and wants nothing here.
  free.council = {
    ...{ since: 0, met: -1, asks: [], state: 'quiet', chosen: 0, from: 0, made: [], memory: {}, stones: [] },
  };
  t.rebuild();
  t.clearUndo();
  return { t, mint };
}
const has = (b: Bld, silver: number, wood = LOAD) => {
  b.stock = { ...b.stock, silver, wood };
};
/** Only the first of each month. */
function months(t: Town, count: number) {
  for (let i = 0; i < count; i++) {
    t.state.tick = (t.month() + 1) * MONTH + 1;
    t.state.freePlay!.trade.year = today(t).year;
    stepCopper(t);
  }
}
/** The crew alone, from the first blow to the last. */
function strike(mix: SilverMix, taxes = 3000) {
  const { t, mint } = town();
  note(t, 'taxes', taxes);
  startRun(t, mix);
  has(mint, 2 * LOAD);
  const before = t.state.money;
  mint.staffed = true;
  for (let i = 0; i < SILVER.ticks + 200 && runOf(t); i++) {
    mint.staffed = true;
    t.step();
  }
  expect(runOf(t)).toBeUndefined();
  expect(coinTotal(t, 'silver')).toBe(SILVER.mixes[mix].coins);
  return { t, mint, before };
}

test('silver is a good only where the bronze of the town is out', () => {
  const { t } = town(VALLEY, false);
  expect(mayStrike(t)).toBe(false);
  expect(t.rules.goods).not.toContain('silver');
  expect(startRun(t, 'full')).toBe(false);
  for (const map of FREE_MAPS) {
    const { t: now } = town(map);
    expect(now.rules.goods, map.key).toContain('silver');
    expect(tradeRows(now).filter(({ good }) => good === 'silver')).toMatchObject([
      { way: 'buy', most: 2 * LOAD },
    ]);
    expect(mostLoads(now, 'cortona', 'silver', 'sell')).toBe(0);
  }
  during({ silver: false }, () => {
    const old = new Town(VALLEY, 'freePlay');
    expect(old.state.freePlay!.silver).toBeUndefined();
    old.state.freePlay!.coin = {
      state: 'struck',
      since: 0,
      picture: 'hare',
      names: ['petronius', 'herennia'],
    };
    expect(old.rules.goods).not.toContain('silver');
  });
});

test('a run orders its silver, waits for it without hands, and strikes for two months', () => {
  const { t, mint } = town();
  expect(startRun(t, 'half')).toBe(true);
  expect(startRun(t, 'full')).toBe(false);
  expect(tradeOrder(t, 'pisae', 'silver')).toEqual({ kind: 'buy', loads: 2 });
  expect(jobsOf(t, mint)).toBe(0);
  expect(loadTown(saveTown(t)).town!.state.freePlay!.silver).toEqual(silverOf(t)!);
  // The next cart of Pisae brings both loads, and the porters of the mint fetch them.
  t.state.tick = MONTH + PARTNER_DEFS.pisae.comes - 1;
  t.state.freePlay!.trade.year = today(t).year;
  const start = t.state.tick;
  while (!runOf(t)!.worked && t.state.tick < start + 3 * MONTH) t.step();
  expect(runOf(t)!.worked).toBe(1);
  expect(mint.stock.silver).toBeFalsy();
  // The town buys no more than that, so nobody pays for silver that no mint wants next year.
  expect(tradeOrder(t, 'pisae', 'silver').kind).toBe('none');
  expect(-coinTotal(t, 'bought')).toBeWithin(2 * 240, 2 * 260);
  expect(jobsOf(t, mint)).toBe(6);
  const from = t.state.tick;
  const home = t.state.blds.find((b) => b.kind === 'plot')!;
  while (runOf(t) && t.state.tick < from + 4 * MONTH) {
    // Nobody feeds them in this test, and the crew lives here.
    Object.assign(home, { floors: 60, q: 1 });
    t.step();
  }
  expect(t.state.tick - from).toBeWithin(SILVER.ticks - 2, SILVER.ticks + 2 * MONTH);
  expect(coinTotal(t, 'silver')).toBe(1000);
  expect(copperOut(t)).toBe(500);
}, 60000);

test('silver takes no room from the grain on the same cart, and the look ahead knows it', () => {
  const { t } = town();
  // A town that wants all the grain that a cart can bring, on every visit.
  for (const b of t.state.blds) if (b.kind === 'granary') b.stock = { grain: 20 };
  t.setTrade('pisae', 'grain', { kind: 'buy', loads: 60 });
  startRun(t, 'full');
  t.state.tick = MONTH + 1;
  t.state.freePlay!.trade.year = today(t).year;
  const ahead = yearAhead(t, undefined, 1).trips.filter(({ after }) => !after);
  expect(ahead.map(({ good, units }) => [good, units])).toEqual([
    ['grain', 2 * LOAD],
    ['silver', 2 * LOAD],
  ]);
  t.state.tick = MONTH + PARTNER_DEFS.pisae.comes - 1;
  t.step();
  const cart = t.state.walkers.find(({ trip }) => trip?.partner === 'pisae')!;
  const brought = (good: string) =>
    cart.trip!.stops.reduce((sum, stop) => sum + (stop.good === good ? stop.units : 0), 0);
  expect([brought('grain'), brought('silver')]).toEqual([2 * LOAD, 2 * LOAD]);
});

test('before the first blow Undo and "do not strike" take the run and its order back', () => {
  const { t, mint } = town();
  startRun(t, 'full');
  t.undo();
  expect(runOf(t)).toBeUndefined();
  expect(tradeOrder(t, 'pisae', 'silver').kind).toBe('none');
  startRun(t, 'full');
  expect(stopRun(t)).toBe(true);
  startRun(t, 'full');
  has(mint, 2 * LOAD);
  expect(mintLacks(t, mint)).toEqual([]);
  t.rebuild();
  mint.staffed = true;
  t.step();
  expect(runOf(t)!.worked).toBe(1);
  expect(stopRun(t)).toBe(false);
  t.undo();
  expect(runOf(t)!.worked).toBe(1);
});

test('full silver gives a good name for three years', () => {
  const { t } = strike('full');
  expect(copperOut(t)).toBe(0);
  expect(hasGoodName(t)).toBe(true);
  const { good } = silverOf(t)!;
  const pays = priceNow(t, 'pisae', 'cloth', 'sell');
  const asks = priceNow(t, 'cortona', 'wood', 'buy');
  delete silverOf(t)!.good;
  expect(priceNow(t, 'pisae', 'cloth', 'sell')).toBeLessThan(pays);
  expect(priceNow(t, 'cortona', 'wood', 'buy')).toBeGreaterThan(asks);
  silverOf(t)!.good = good;
  months(t, SILVER.nameMonths);
  expect(hasGoodName(t)).toBe(false);
});

test('nobody notices copper for a year, then everybody asks more, and each December a third is gone', () => {
  const { t } = strike('half');
  const wood = priceNow(t, 'cortona', 'wood', 'buy');
  let quiet = 0;
  while (!askMore(t) && quiet++ < 30) months(t, 1);
  expect(quiet).toBe(SILVER.secret);
  const left = silverOf(t)!.hidden;
  expect(left).toBe(Math.floor(500 * SILVER.stays));
  expect(askMore(t)).toBeCloseTo((SILVER.fear * left) / (coinTotal(t, 'taxes') + coinTotal(t, 'sold')), 6);
  expect(wageNow(t)).toBeCloseTo(WAGE * (1 + askMore(t)), 6);
  expect(priceNow(t, 'cortona', 'wood', 'buy')).toBeGreaterThan(wood);
  expect(loadTown(saveTown(t)).town).toBeTruthy();
  let last = copperOut(t);
  for (let i = 0; i < 60; i++) {
    months(t, 1);
    const now = copperOut(t);
    expect(now).toBeLessThanOrEqual(last);
    if (now < last) expect(today(t).month).toBe(12);
    last = now;
  }
  expect(last).toBeLessThan(80);
  // Nobody asks more than three tenths, however much copper there is.
  silverOf(t)!.hidden = 100_000;
  expect(askMore(t)).toBe(SILVER.mostMore);
});

test('the town can take its thin coins back, for as many coins as the copper still hides', () => {
  const { t } = strike('half');
  months(t, 13);
  const out = copperOut(t);
  const before = t.state.money;
  expect(takeBack(t)).toBe(true);
  expect(t.state.money).toBe(before - out);
  expect([askMore(t), copperOut(t)]).toEqual([0, 0]);
  expect(takeBack(t)).toBe(false);
});

test('gold dust becomes gold pieces only where a mint stands and the bronze is out', () => {
  const comum = FREE_MAPS.find(({ key }) => key === 'comum')!;
  expect(GOLD_BANKS[comum.key]).toBeDefined();
  const pays = (isStruck: boolean) => {
    const { t } = town(comum, isStruck);
    t.state.freePlay!.gold!.dust = 100;
    const before = t.state.money;
    closeGold(t);
    expect(coinTotal(t, 'gold')).toBeCloseTo(t.state.money - before, 6);
    return t.state.money - before;
  };
  expect(pays(false)).toBeCloseTo(100, 6);
  expect(pays(true)).toBeCloseTo(100 * SILVER.goldPieces, 6);
});

test('a false book of silver is dropped', () => {
  const { t } = town();
  startRun(t, 'half');
  const save = JSON.parse(saveTown(t));
  save.state.freePlay.silver.run.mix = 'lead';
  expect(loadTown(JSON.stringify(save)).town!.state.freePlay!.silver).toBeUndefined();
});

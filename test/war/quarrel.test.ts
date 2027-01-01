// A quarrel in the setting Wars: who begins one, its four ends, the peace on any day, the bridge, and that none of them lasts for ever.
import { expect, test } from 'bun:test';

import { ENEMIES, type Enemy } from '../../src/data/war/enemies';
import { QUARREL } from '../../src/data/war/rules';
import { BAND } from '../../src/data/war/units';
import { loadTown, saveTown } from '../../src/sim/save';
import type { Town } from '../../src/sim/town';
import type { QuarrelEnd } from '../../src/sim/types';
import { bandProblem, formBand } from '../../src/sim/war/bands';
import { finishFight } from '../../src/sim/war/battle';
import { isReady, warOf } from '../../src/sim/war/book';
import {
  buyRoad,
  canMakePeace,
  needsNow,
  offerPeace,
  peaceNeeds,
  priceOfRoad,
  quarrelOf,
  tollAMonth,
} from '../../src/sim/war/quarrel';
import { answerRaid, raidOf, sendRaid } from '../../src/sim/war/raids';
import { add } from '../god-town';
import { live, warTown } from './war-town';

function quarrelTown(who: Enemy = 'unpaid', men = 32): Town {
  const { t } = warTown('wars');
  t.state.money = 20_000;
  t.state.coins = { ...t.state.coins, sold: new Array(12).fill(100) };
  sendRaid(t, 1, men, who);
  expect(quarrelOf(t)?.who).toBe(who);
  return t;
}
/** One visit, with this end, as if the day had come. */
function visit(t: Town, how: 'give' | 'won') {
  if (!raidOf(t)) sendRaid(t, 1, 16, quarrelOf(t)!.who);
  const book = warOf(t)!;
  const before = book.past.length;
  if (how === 'won') {
    for (let i = book.bands.length; i < 2; i++) {
      const band = formBand(t, 'spearman')!;
      Object.assign(band, { drill: 4, arms: { shields: 16, blades: 16 } });
    }
    expect(answerRaid(t, 'go')).toBe(true);
  } else expect(answerRaid(t, 'give')).toBe(true);
  for (let i = 0; i < 3000 && book.past.length === before; i++) {
    t.step();
    if (book.fight) finishFight(t);
  }
  expect(book.past.at(-1)!.how).toBe(how);
}
const endOf = (t: Town): QuarrelEnd | undefined => warOf(t)!.settled?.at(-1)?.how;
/** Empty plots on the street, and farms. */
function makeRoom(t: Town, plots: number, farms: number) {
  for (const b of t.state.blds.filter(({ kind }) => kind === 'plot').slice(0, plots)) b.live = false;
  for (let i = 0; i < farms; i++) add(t, 'pigs', 40 + 3 * i, 30);
  t.rebuild();
}

test('two lost visits end it, and they sit at the bridge until a day that is told', () => {
  const t = quarrelTown();
  visit(t, 'give');
  expect(quarrelOf(t)).toMatchObject({ visits: 1, lost: 1, won: 0 });
  visit(t, 'give');
  expect(endOf(t)).toBe('lost');
  expect(quarrelOf(t)).toBeUndefined();
  const { toll } = warOf(t)!;
  expect(toll!.until - t.month()).toBe(QUARREL.toll.months);
  expect(tollAMonth(t)).toBeGreaterThan(0);
  const other = loadTown(saveTown(t)).town!;
  expect(other.state).toEqual(t.state);
  // It ends by itself,
  live(t, QUARREL.toll.months + 1);
  expect(warOf(t)!.toll).toBeUndefined();
  // or on the day on which the town buys the road free.
  const [price, money] = [priceOfRoad(other), other.state.money];
  expect(price).toBeGreaterThan(0);
  expect(buyRoad(other)).toBe(true);
  expect(other.state.money).toBe(money - price);
  expect(warOf(other)!.toll).toBeUndefined();
});
test('two fields that we held end it, and the road is quiet for years', () => {
  const t = quarrelTown('unpaid', 16);
  visit(t, 'won');
  visit(t, 'won');
  expect(endOf(t)).toBe('won');
  const book = warOf(t)!;
  expect(book.rests! - t.month()).toBe(QUARREL.rests.won);
  live(t, 24);
  expect(raidOf(t)).toBeUndefined();
  expect(book.toll).toBeUndefined();
});
test('a peace can be made on any day on which nobody is on his way, for a price that follows the quarrel', () => {
  const t = quarrelTown('unpaid', 32);
  const before = peaceNeeds(t, 'unpaid', 32);
  // Not while they are on their way: then it is one of the answers.
  expect(offerPeace(t)).toBe(false);
  visit(t, 'give');
  const dearer = needsNow(t);
  expect(dearer.plots!.wants).toBeGreaterThan(before.plots!.wants);
  quarrelOf(t)!.won = 1;
  const cheaper = needsNow(t);
  expect(cheaper.coins).toBe(before.coins / 2);
  expect(offerPeace(t)).toBe(false);
  makeRoom(t, cheaper.plots!.wants, cheaper.farms!.wants);
  expect(canMakePeace(t, needsNow(t))).toBeUndefined();
  expect(offerPeace(t)).toBe(true);
  expect(endOf(t)).toBe('peace');
  // They live here now, and may stand in a band of their own.
  expect(warOf(t)!.veterans).toBe(1);
  const band = formBand(t, 'veteran')!;
  band.arms = { shields: BAND, blades: BAND };
  expect(isReady(band)).toBe(true);
  expect(bandProblem(t, 'veteran')).toBe('veterans');
  expect(loadTown(saveTown(t)).town!.state).toEqual(t.state);
});
test('the valleys take grain for it, and their herds pay for the grass each autumn', () => {
  const t = quarrelTown('valley', 32);
  delete warOf(t)!.coming;
  const needs = needsNow(t);
  expect(needs.plots).toBeUndefined();
  const grain = () =>
    t.state.blds.reduce((sum, b) => sum + (b.kind === 'granary' ? (b.stock.grain ?? 0) : 0), 0);
  const before = grain();
  expect(offerPeace(t)).toBe(true);
  expect(before - grain()).toBe(20 * needs.grain!.wants);
  live(t, 13);
  expect(t.state.coins!.raids!.reduce((sum, n) => sum + n, 0)).toBe(QUARREL.herds.coins);
});
test('no quarrel lasts for ever, whatever the town does, and a people does not begin the same one again', () => {
  const t = quarrelTown('unpaid', 16);
  delete warOf(t)!.coming;
  const book = warOf(t)!;
  let months = 0;
  for (; months < 200 && quarrelOf(t); months++) {
    // He pays, each time: nobody wins and nobody loses.
    if (raidOf(t)) {
      t.state.money = 20_000;
      answerRaid(t, 'pay');
    }
    live(t, 1);
  }
  expect(endOf(t)).toBe('tired');
  expect(months).toBeLessThan(QUARREL.visits * 24);
  expect(book.past.filter(({ who }) => who === 'unpaid')).toHaveLength(QUARREL.visits);
  const end = t.month();
  live(t, 60);
  expect(book.past.filter(({ who, month }) => who === 'unpaid' && month > end)).toHaveLength(0);
});
test('people who quarrel come only in Wars, and those of the valleys only to their own map', () => {
  /** Who came in so many months, when the town pays each time. */
  const came = (setting: 'raids' | 'wars', months: number, all = 3) => {
    const { t } = warTown(setting);
    if (all === 3) Object.assign(t, { map: { ...t.map, key: ENEMIES.valley.map! } });
    const seen = new Set<Enemy>();
    for (let i = 0; i < months && seen.size < all; i++) {
      t.state.money = 20_000;
      if (raidOf(t)) answerRaid(t, 'pay');
      live(t, 1);
      for (const { who } of warOf(t)!.past) seen.add(who);
    }
    return [...seen].sort();
  };
  expect(came('raids', 120)).toEqual(['road']);
  expect(came('wars', 300, 2)).toEqual(['road', 'unpaid']);
  expect(came('wars', 400)).toEqual(['road', 'unpaid', 'valley']);
}, 120_000);

// The days on which a great work pays or takes coins: the look ahead knows each of them, in its own month.
import { expect, test } from 'bun:test';
import { GREAT, GREAT_WORKS, type Great, isGiant } from '../src/data/greatWorks';
import { FREE_MAPS } from '../src/data/maps';
import { partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { coinTotal } from '../src/sim/coins';
import { familyArrives } from '../src/sim/elite';
import { thanksFor } from '../src/sim/games';
import { doorsOf } from '../src/sim/ground';
import { yearAhead } from '../src/sim/outlook';
import { paymentsAhead } from '../src/sim/payments';
import type { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { wholeGiant } from './giant-town';
import { build, greatTown, live, withChannel } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true, elite: true });

/** A town with this work, finished, from the first moment of March on. */
function finished(kind: Great) {
  if (isGiant(kind)) {
    const { t, b } = wholeGiant(kind === 'colosseum' ? 'amphitheatre' : 'circus');
    do live(t, 1 / MONTH);
    while (today(t).month !== 3);
    return { t, b, house: undefined, keep: () => {} };
  }
  const map = FREE_MAPS.find(({ key }) => GREAT[kind].maps.includes(key))!;
  const { t, near } = greatTown({ map, homes: Math.max(40, GREAT[kind].people / 30 + 2) });
  const free = t.state.freePlay!;
  free.rank = 4;
  free.deeds.push('founded');
  if (kind === 'fountainWall') withChannel(t, near);
  if (kind === 'greatSundial') build(t, 'quay', near);
  const house = kind === 'roundTomb' ? build(t, 'elite', near) : undefined;
  if (house) {
    familyArrives(t, house);
    house.house!.level = 4;
  }
  const b = build(t, kind, near);
  const { stages } = GREAT[kind];
  const ask = (isGod: boolean) => stages.find(({ asks, sets }) => asks && !!sets === isGod)?.asks?.[0];
  Object.assign(b.work!, { done: stages.length, ...(ask(false) && { answer: ask(false) }) });
  if (ask(true)) Object.assign(b, { work: { ...b.work, god: ask(true) }, god: { whole: true, opened: 0 } });
  if (house) b.family = house.family;
  t.rebuild(true);
  const keep = () => {
    if (house) Object.assign(house.house!, { level: 4, good: 0, bad: 0 });
  };
  do live(t, 1 / MONTH, keep);
  while (today(t).month !== 3);
  return { t, b, house, keep };
}
const isOnDoor = (t: Town, b: Bld) => doorsOf(t, b).length > 0;

test('no finished work moves a coin in a year that the list of days does not know', () => {
  const withDay: string[] = [];
  for (const kind of GREAT_WORKS) {
    const { t, b, keep } = finished(kind);
    t.state.coins = {};
    const ahead = paymentsAhead(t, 12);
    const due = ahead.reduce((sum, { coins }) => sum + coins, 0);
    if (ahead.length) withDay.push(kind);
    const lines = () => coinTotal(t, 'works') + coinTotal(t, 'rewards');
    live(t, 12, keep);
    expect(lines(), kind).toBe(due);
    if (kind === 'circus' || kind === 'amphitheatre') expect(isOnDoor(t, b)).toBe(true);
  }
  // Nobody has built anything in that year, so the basilica has nothing to give back.
  expect(withDay.sort()).toEqual(['amphitheatre', 'circus', 'colosseum', 'greatCircus', 'roundTomb']);
}, 120000);

test('the look ahead has each payment in the month of its day', () => {
  const day = { circus: 11, amphitheatre: 5, roundTomb: 2 } as const;
  for (const kind of ['circus', 'amphitheatre', 'roundTomb'] as const) {
    const { t, b } = finished(kind);
    const [{ coins, at }] = paymentsAhead(t, 12);
    // It is March now.
    expect(((2 + Math.floor(at / MONTH) - t.month()) % 12) + 1, kind).toBe(day[kind]);
    const withWork = yearAhead(t).purse;
    b.work!.done = 0;
    const without = yearAhead(t).purse;
    const from = Math.floor(at / MONTH) - t.month();
    for (const [i, purse] of withWork.entries())
      if (kind !== 'amphitheatre' || i <= from)
        expect(purse - without[i], `${kind}, month ${i}`).toBeCloseTo(i < from ? 0 : coins, 5);
    b.work!.done = GREAT[kind].stages.length;
  }
  const { t, b } = finished('forum');
  t.state.coins!.building = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -1000];
  const withWork = yearAhead(t).purse;
  b.work!.done = 0;
  const without = yearAhead(t).purse;
  // March, and the books close in January.
  expect(withWork.map((purse, i) => Math.round(purse - without[i]))).toEqual(
    withWork.map((_, i) => (i < 10 ? 0 : 100)),
  );
});

test('who looks ahead to May sees the day of the guests, and their thanks only after it', () => {
  const { t, b } = finished('amphitheatre');
  const [first, second] = partnersOf(t.map);
  t.inviteGuests(b.id, second);
  expect([1, 2, 3].map((after) => thanksFor(t, second, after))).toEqual([false, true, true]);
  expect([1, 2, 3].map((after) => thanksFor(t, first, after))).toEqual([false, false, false]);
  const cost = paymentsAhead(t, 12);
  t.inviteGuests(b.id, 'nobody');
  expect(paymentsAhead(t, 12)).toEqual([]);
  expect(cost).toHaveLength(1);
  expect(thanksFor(t, second, 2)).toBe(false);
});

test('when the family is gone for good, the list knows the one that will look after its grave', () => {
  const { t, b, house } = finished('roundTomb');
  b.family = house!.family! + 1;
  const [{ coins }] = paymentsAhead(t, 12);
  expect(coins).toBe(200);
  house!.house!.level = 3;
  expect(paymentsAhead(t, 12)[0].coins).toBe(120);
});

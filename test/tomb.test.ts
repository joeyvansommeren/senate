// The round tomb: one rich family builds it outside the homes, eats there on 21 February, and holds out longer.
import { expect, test } from 'bun:test';
import { ELITE_GIFT } from '../src/data/elite';
import { GREAT, TOMB } from '../src/data/greatWorks';
import { PLACE_PROBLEMS } from '../src/data/text/rules';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { familyArrives, liveLevel, MOST_BAD, monthsToFall } from '../src/sim/elite';
import { startGreat, whyNotBegin } from '../src/sim/greatWorks';
import { placeProblem, tileAt } from '../src/sim/ground';
import { paymentsAhead } from '../src/sim/payments';
import { loadTown, saveTown } from '../src/sim/save';
import { stepTomb } from '../src/sim/tomb';
import { newBuilding, type Town } from '../src/sim/town';
import { isWhole } from '../src/sim/whole';
import { build, fill, greatTown, live } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true, elite: true });

function tombTown(level: 1 | 3 | 4) {
  const all = greatTown({ homes: 42 });
  const { t, near, store } = all;
  t.state.freePlay!.rank = 4;
  const house = build(t, 'elite', near);
  familyArrives(t, house);
  house.house!.level = level;
  const b = build(t, 'roundTomb', near);
  build(t, 'camp', near);
  fill(store);
  t.rebuild(true);
  return { ...all, house, b };
}
const ready = (b: ReturnType<typeof tombTown>['b'], family?: number) =>
  Object.assign(b, { family }) &&
  Object.assign(b.work!, { done: GREAT.roundTomb.stages.length, answer: 'freed' });

test('it stands outside the homes, and a family in a great domus begins it', () => {
  const poor = tombTown(1);
  expect(whyNotBegin(poor.t, poor.b)).toContain('great domus');
  const { t, b, house } = tombTown(3);
  expect(startGreat(t, b)).toBe('');
  expect(b.family).toBe(house.family!);
  expect(isWhole(structuredClone(t.state), t.map)).toBe(true);
  expect(loadTown(saveTown(t)).town!.bld(b.id)!.family).toBe(house.family!);
  // Who takes it back leaves no name on the ground.
  t.undo();
  expect(t.bld(b.id)?.family).toBeUndefined();
});

test('on 21 February they eat there, and the town gets what their house gives', () => {
  const { t, b, house } = tombTown(4);
  while (today(t).month !== TOMB.month) t.state.tick += MONTH;
  const given = () => {
    const before = t.state.money;
    t.state.walkers = [];
    stepTomb(t, TOMB.start);
    return t.state.money - before;
  };
  expect(given()).toBe(0);
  const patience = monthsToFall(t, house);
  ready(b, house.family);
  expect(given()).toBe(ELITE_GIFT.coins[4]);
  expect(t.state.walkers.filter((w) => w.place === b.id).length).toBeGreaterThan(0);
  expect(monthsToFall(t, house)).toBe(patience + TOMB.stays);
  house.house!.level = 3;
  expect(given()).toBe(ELITE_GIFT.coins[3]);
  t.state.tick += MONTH;
  expect(given()).toBe(0);
});

test('when the family is gone for good another one looks after it', () => {
  const { t, b, house } = tombTown(4);
  while (today(t).month !== TOMB.month) t.state.tick += MONTH;
  ready(b, house.family! + 1);
  stepTomb(t, TOMB.start);
  expect(liveLevel(house)).toBe(4);
  expect(b.family).toBe(house.family!);
});

test('a town that was saved on the morning of that day has the same day', () => {
  const { t, b, house } = tombTown(4);
  ready(b, house.family);
  const keeps = (town: typeof t) => () =>
    Object.assign(town.bld(house.id)!.house!, { level: 4, good: 0, bad: 0 });
  const day = () => today(t).month === TOMB.month && t.state.tick % MONTH === TOMB.start - 1;
  while (!day()) {
    t.step();
    t.news.length = 0;
    keeps(t)();
  }
  // The look ahead knows it too, once in twelve months.
  expect(paymentsAhead(t, 12)).toMatchObject([{ kind: 'roundTomb', coins: ELITE_GIFT.coins[4] }]);
  const again = loadTown(saveTown(t)).town!;
  const before = t.state.money;
  for (const town of [t, again]) live(town, 0.1, keeps(town));
  expect(t.state.money - before).toBeGreaterThan(ELITE_GIFT.coins[4] / 2);
  expect(again.state.money).toBe(t.state.money);
  expect(again.state.walkers.filter((w) => w.place === b.id).length).toBe(
    t.state.walkers.filter((w) => w.place === b.id).length,
  );
  expect(loadTown(saveTown(t)).town).toBeTruthy();
});

test('a family that holds out longer because of its grave is still there when the town is opened again', () => {
  const { t, b, house } = tombTown(4);
  ready(b, house.family);
  const book = house.house!;
  // A play and a race day are in its mind too, so no house ever waits longer than this one.
  const remember = () =>
    Object.assign(house, { joyUntil: t.state.tick + MONTH, raceUntil: t.state.tick + MONTH });
  const seen: number[] = [];
  while (book.level === 4 && seen.length < 12) {
    remember();
    live(t, 1, () => {
      // Nothing is on its table, and everything else stays as it is.
      if (book.level === 4) Object.assign(book, { left: {}, ate: {} });
    });
    if (book.level < 4) break;
    seen.push(book.bad);
    const again = loadTown(saveTown(t)).town!;
    expect(again.bld(house.id)?.house, `${book.bad} bad months`).toEqual(book);
    expect(again.bld(house.id)?.family).toBe(house.family!);
  }
  expect(Math.max(...seen)).toBe(MOST_BAD);
});

/** Level, free ground for a tomb, and a home so many tiles from it. */
function grounds(t: Town) {
  for (let y = 1; y < t.map.size - 6; y++)
    for (let x = 12; x < t.map.size - 6; x++)
      if (
        !placeProblem(t, 'roundTomb', x, y) &&
        [TOMB.away - 1, TOMB.away].every((gap) =>
          [undefined, 'street'].includes(placeProblem(t, 'plot', x - gap - 2, y)),
        )
      )
        return [x, y];
  throw new Error('no ground');
}
test('homes and graves keep their distance, whoever comes first', () => {
  const at = (gap: number) => {
    const { t } = greatTown({ homes: 42 });
    const [x, y] = grounds(t);
    const home = [x - gap - 2, y] as const;
    // The grave is first.
    const tomb = t.place('roundTomb', x, y)!;
    const late = placeProblem(t, 'plot', ...home);
    t.remove(tileAt(t, x, y));
    // The home is first.
    const plot = newBuilding(t.state.next++, 'plot', ...home);
    t.state.blds.push(plot);
    t.rebuild(true);
    const early = placeProblem(t, 'roundTomb', x, y);
    // And both, as in a town from before this rule: then it does not begin.
    t.state.blds.push(tomb);
    t.rebuild(true);
    return [late === 'street' ? undefined : late, early, whyNotBegin(t, tomb)];
  };
  expect(at(TOMB.away - 1)).toEqual(['graveNear', 'homesNear', PLACE_PROBLEMS.homesNear]);
  const [late, early, why] = at(TOMB.away);
  expect([late, early]).toEqual([undefined, undefined]);
  expect(why).toContain('great domus');
});

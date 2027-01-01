import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { GODS, godStages, POWER } from '../src/data/gods';
import { GREAT, GREAT_GODS, MASTERS } from '../src/data/greatWorks';
import { FREE_MAPS } from '../src/data/maps';
import { GREAT_WORDS } from '../src/data/text/greatWorks';
import { MONTH } from '../src/data/year';
import { floorsServed, isOpen } from '../src/sim/errands';
import { godPlaces, godShare, godTemples, isOpenTemple, taxGift, templeOfGod } from '../src/sim/gods';
import { carriesOnSlope, isOnSlope, lowestUnder, lowSides } from '../src/sim/greatGround';
import { notHereYet, restOf, whyNotBegin } from '../src/sim/greatWorks';
import { doorsOf, placeProblem, tileAt } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { giveOffering, offeringProblem } from '../src/sim/offerings';
import type { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { hasTempleRoof } from '../src/sim/works';
import { findShape } from '../src/view/height';
import { build, fill, greatTown, live } from './great-town';

const STAGES = GREAT.greatTemple.stages;
/** A Municipium with a camp and the ground of a great temple. */
function municipium() {
  const town = greatTown({ homes: 36 });
  const { t, near, store } = town;
  t.state.freePlay!.rank = 4;
  const b = build(t, 'greatTemple', near);
  build(t, 'camp', near);
  return {
    ...town,
    b,
    fillAll: () => Object.assign(fill(store), { wine: 40, oil: 40, pork: 40, bread: 40 }),
  };
}
/** So many stages stand, as if they had been built. */
function stand(t: Town, b: Bld, done: number, god: (typeof GREAT_GODS)[number] = 'jupiter') {
  Object.assign(b.work!, { done, god, ...(done > 1 && { answer: 'shops' }) });
  b.god = { whole: done >= 4, ...(done >= 6 && { opened: t.month() }) };
  t.rebuild(true);
}
const answers = (stage: number) => (stage === 0 ? 'jupiter' : stage === 1 ? 'green' : undefined);

test('the numbers are those of the plan, and every map of free play knows it', () => {
  const sum = (good: 'stone' | 'brick' | 'wood' | 'bronze') =>
    STAGES.reduce((all, { loads }) => all + loads.filter((one) => one === good).length, 0);
  expect(STAGES.reduce((all, { coins }) => all + coins, 0)).toBe(1700);
  expect([sum('stone'), sum('brick'), sum('wood'), sum('bronze')]).toEqual([14, 18, 11, 2]);
  for (const map of FREE_MAPS) expect(GREAT.greatTemple.maps).toContain(map.key);
  for (const { master } of STAGES) if (master) expect(MASTERS[master].people).toBeGreaterThan(0);
  for (const god of GREAT_GODS) expect(BUILDINGS.greatTemple.size).toBeGreaterThan(GODS[god].size);
});

test('it begins in a Municipium, for a god who has a place and what he wants', () => {
  const { t, b, near } = municipium();
  const book = t.state.freePlay!;
  expect(countPeople(t)).toBeGreaterThanOrEqual(750);
  book.rank = 3;
  expect(whyNotBegin(t, b, 'minerva')).toBe(GREAT_WORDS.rank('Municipium'));
  book.rank = 4;
  expect(whyNotBegin(t, b, 'jupiter')).toBe('');
  expect(whyNotBegin(t, b, 'minerva')).toContain('Minerva wants');
  expect(whyNotBegin(t, b, 'venus')).not.toBe('');
  expect(godTemples(t)).toEqual([]);
  expect(t.startStage(b.id, undefined, 'jupiter')).toBe('');
  expect(b.work).toMatchObject({ god: 'jupiter', running: true });
  expect(b.work!.answer).toBeUndefined();
  expect(isWhole(t.state, t.map)).toBe(true);
  // From now on it takes a place, and Jupiter gets no second house.
  expect(godTemples(t)).toEqual([b]);
  expect(placeProblem(t, 'jupiter', near[0], near[1])).not.toBeUndefined();
  t.undo();
  expect(b.work!.god).toBeUndefined();
  expect(b.god).toBeUndefined();
  expect(godTemples(t)).toEqual([]);
});

test('no place free: only a god who lives here already can move', () => {
  const { t, b, near } = municipium();
  for (const god of ['hercules', 'vulcan', 'portunus'] as const) {
    const old = build(t, 'granary', near);
    old.kind = god;
    old.work = { done: 4, running: false, ticksLeft: 0, got: {} };
    old.god = { whole: false, opened: 0 };
    old.stock = {};
  }
  t.rebuild(true);
  expect(godTemples(t)).toHaveLength(godPlaces(t));
  expect(whyNotBegin(t, b, 'jupiter')).toContain('places for gods are taken');
  expect(whyNotBegin(t, b, 'hercules')).toBe('');
});

test('built from the first field to the feast: altar, whole power, and the doors', () => {
  const { t, b, fillAll } = municipium();
  const seen: string[] = [];
  for (let stage = 0; stage < STAGES.length; stage++) {
    expect(t.startStage(b.id, undefined, answers(stage))).toBe('');
    for (let month = 0; month < 40 && b.work!.running; month++) {
      fillAll();
      t.state.money = 20000;
      for (const home of t.state.blds)
        if (home.kind === 'plot') Object.assign(home, { floors: 3, q: 2, bad: 0 });
      live(t, 1);
      const why = restOf(t, b)?.why;
      if (why) seen.push(why);
    }
    expect(b.work!.done).toBe(stage + 1);
    expect(isOpen(b)).toBe(stage + 1 >= 3);
    expect(hasTempleRoof(b)).toBe(stage + 1 >= 4);
    expect(godShare(t, 'jupiter')).toBe(stage + 1 >= 4 ? 1 : 0);
    expect(isWhole(t.state, t.map)).toBe(true);
  }
  expect(seen).toContain('master');
  expect(isOpenTemple(b)).toBe(true);
  expect(b.work!.answer).toBe('green');
  expect(floorsServed(t, b)).toBe(120);
  expect(taxGift(t)).toBeCloseTo(1 + POWER.jupiter / 100, 9);
}, 60000);

test('the old house serves until the doors are open, and then it is an altar', () => {
  const { t, b, near, granary, fillAll } = municipium();
  const old = build(t, 'store', near);
  Object.assign(old, { kind: 'jupiter', stock: {}, god: { whole: false, opened: 0 } });
  old.work = { done: godStages('jupiter').length, running: false, ticksLeft: 0, got: {} };
  t.rebuild(true);
  expect(godShare(t, 'jupiter')).toBe(0.5);
  stand(t, b, 3);
  expect(templeOfGod(t, 'jupiter')).toBe(old);
  expect(godTemples(t)).toHaveLength(1);
  stand(t, b, 4);
  // The roof gives all of the power. Feasts and offerings stay at the open doors.
  expect(godShare(t, 'jupiter')).toBe(1);
  expect(templeOfGod(t, 'jupiter')).toBe(old);
  stand(t, b, 5);
  const shrines = t.state.blds.filter(({ kind }) => kind === 'shrine').length;
  fillAll();
  expect(t.startStage(b.id)).toBe('');
  b.work!.ticksLeft = 1;
  b.work!.got = { ...STAGES[5].goods };
  b.work!.paid = 3;
  live(t, 0.5);
  expect(b.work!.done).toBe(6);
  expect(t.bld(old.id)?.kind).toBe('shrine');
  expect(t.state.blds.filter(({ kind }) => kind === 'shrine')).toHaveLength(shrines + 1);
  expect(templeOfGod(t, 'jupiter')).toBe(b);
  expect(t.state.walkers.some((w) => w.place === b.id)).toBe(true);
  expect(isWhole(t.state, t.map)).toBe(true);
  // Offerings and the feast go on there.
  granary.stock.pork = 40;
  expect(offeringProblem(t, b)).toBe('');
  expect(giveOffering(t, b.id)).toBe('');
  live(t, 1);
  expect(isWhole(t.state, t.map)).toBe(true);
}, 30000);

test('it says early that nobody sells wine and oil', () => {
  const { t, b, near } = municipium();
  expect(notHereYet(t, b)).toEqual(['wine', 'oil']);
  const press = build(t, 'store', near);
  press.kind = 'winePress';
  t.rebuild(true);
  expect(notHereYet(t, b)).toEqual(['oil']);
  stand(t, b, 6);
  expect(notHereYet(t, b)).toEqual([]);
});

test('a feast each year on the day of its god', () => {
  const { t, b } = municipium();
  stand(t, b, 6);
  const feasts: number[] = [];
  for (let i = 0; i < 13 * MONTH; i++) {
    t.step();
    if (t.news.some(({ what }) => what === 'feast')) feasts.push(t.month());
    t.news.length = 0;
  }
  expect(feasts.length).toBeGreaterThanOrEqual(1);
  expect(b.god!.feast).toBeDefined();
}, 30000);

test('it stands on a slope of one step with a low side, and the picture cuts the hill away', () => {
  let found = 0;
  for (const map of FREE_MAPS) {
    const { t } = greatTown({ map, homes: 14 });
    // Where a temple was given up the ground stays level.
    for (let y = 0; y < map.size - 8; y += 1)
      for (let x = 0; x < map.size - 8; x += 1) {
        const at = { kind: 'greatTemple' as const, x, y };
        if (!isOnSlope(t.map, at) || placeProblem(t, 'greatTemple', x, y)) continue;
        found++;
        expect(carriesOnSlope(t.map, at)).toBe(true);
        expect(lowSides(t.map, at).length).toBeGreaterThan(0);
        // No other work, and no usual temple, has a terrace.
        expect(carriesOnSlope(t.map, { ...at, kind: 'greatBronze' })).toBe(false);
        if (found % 40 !== 1) continue;
        const b = t.place('greatTemple', x, y)!;
        const low = lowestUnder(t.map, b);
        const levels = () => {
          const { level } = findShape(t, t.state.roads);
          return Array.from({ length: 64 }, (_, i) => level[tileAt(t, x + (i % 8), y + (i >> 3))]);
        };
        expect(Math.max(...levels())).toBe(low + 1);
        b.work!.done = 1;
        expect(new Set(levels())).toEqual(new Set([low]));
        for (const door of doorsOf(t, b)) expect(Math.abs(map.height[door] - low)).toBeLessThanOrEqual(2);
        t.undo();
      }
  }
  expect(found).toBeGreaterThan(20);
}, 30000);

test('a save that tells something impossible about it is refused', () => {
  const { t, b } = municipium();
  const lie = (change: () => void) => {
    stand(t, b, 4);
    expect(isWhole(t.state, t.map)).toBe(true);
    change();
    expect(isWhole(t.state, t.map)).toBe(false);
  };
  lie(() => delete b.work!.god);
  lie(() => (b.work!.god = 'venus'));
  lie(() => delete b.god);
  lie(() => (b.god!.whole = false));
  lie(() => (b.god!.opened = 0));
  lie(() => delete b.work!.answer);
  lie(() => (b.work!.answer = 'gold'));
});

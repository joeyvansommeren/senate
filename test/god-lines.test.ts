// What the menu, the panel and the ledger say that a god gives, beside what his temple really does in a town. A rule that changes
// without its words fails here, and so does a god without words.
import { expect, test } from 'bun:test';
import { GOD_IDS, type God, HUNT, LIGHTER, ROOF } from '../src/data/gods';
import { gods as godPages } from '../src/data/handbook/gods';
import { MONTH_NAMES } from '../src/data/text';
import { CERES_SHORT, POWER_LINES, POWER_SHORT } from '../src/data/text/gods';
import { beautyAt } from '../src/sim/beauty';
import { today } from '../src/sim/calendar';
import { handsBring } from '../src/sim/farms';
import { gift, priceGift } from '../src/sim/gods';
import { tileAt } from '../src/sim/ground';
import { isSettled } from '../src/sim/homes';
import { monthlyTax } from '../src/sim/money';
import { duesAt } from '../src/sim/posts';
import { jobsOf } from '../src/sim/staff';
import type { Town } from '../src/sim/town';
import { newBuilding } from '../src/sim/town';
import { templeStageCalled } from '../src/sim/works';
import { add, godTown, raise } from './god-town';
import { finishSites, MAIN, runFed, runTo, village } from './small-valley';
import { playWith } from './switches';

playWith({ gods: true });

const numbersIn = (line: string) => (line.match(/\d+/g) ?? []).map(Number);
/** The town with this much of the power, and the same town without the roof. */
function pair(god: God, whole: boolean): [Town, Town] {
  return [true, false].map((hasRoof) => {
    const { t } = godTown();
    raise(t, god, { done: hasRoof ? ROOF : ROOF - 1, whole });
    return t;
  }) as [Town, Town];
}
/** Every number that a line must name, measured in the town. Hercules has words in their place: see his own test. */
const MEASURED: Record<Exclude<God, 'hercules'>, (t: Town, none: Town) => number[]> = {
  jupiter: (t, none) => {
    const tax = (town: Town) => {
      const home = town.state.blds.find((b) => b.kind === 'plot')!;
      return monthlyTax(town, Object.assign(home, { q: 3, floors: 4 }));
    };
    return [100 * (tax(t) / tax(none) - 1)];
  },
  minerva: (t, none) => {
    const more = (['cloth', 'wine', 'oil'] as const).map(
      (good) => gift(t, good, 100) - gift(none, good, 100),
    );
    expect(new Set(more).size).toBe(1);
    return [more[0]];
  },
  // The walls give one point close by, so look far away.
  venus: (t, none) => [beautyAt(t, tileAt(t, 40, 40)) - beautyAt(none, tileAt(none, 40, 40))],
  diana: (t) => {
    const homes = t.state.blds.filter((b) => b.kind === 'plot');
    const diana = t.state.blds.find((b) => b.kind === 'diana')!;
    // The town looks at the ground on each first of the month. Here it stays as it is.
    const isWhole = diana.god!.whole;
    Object.defineProperty(diana.god!, 'whole', { get: () => isWhole, set: () => {} });
    const brought = new Map<number, number>();
    for (let i = 0; i < 12; i++) {
      // An empty yard, so that there is room for all of it.
      diana.stock.pork = 0;
      runFed(t, homes, 1);
      if (diana.stock.pork) brought.set(today(t).month, diana.stock.pork);
    }
    expect(brought.size).toBe(HUNT.months.length);
    return [...new Set(brought.values())];
  },
  vulcan: (t, none) => [gift(t, 'pottery', 100) - gift(none, 'pottery', 100)],
  portunus: (t, none) => {
    const dues = (town: Town) => duesAt(town, add(town, 'quay', 26, MAIN + 1));
    return [dues(t) - dues(none)];
  },
  mercury: (t, none) =>
    (['sell', 'buy'] as const).map((way) => 100 * Math.abs(priceGift(t, way) - priceGift(none, way))),
};
const measured = Object.keys(MEASURED) as (keyof typeof MEASURED)[];

test('each god has his line in the menu, in the panel and in the handbook', () => {
  const facts = new Map(godPages({ gods: true } as never)[0].facts!.map(([name, line]) => [name, line]));
  expect([...measured, 'hercules'].sort()).toEqual([...GOD_IDS].sort());
  for (const god of GOD_IDS) {
    for (const share of [0.5, 1]) {
      expect(POWER_SHORT[god](share).split(' ').length).toBeLessThanOrEqual(9);
      expect(POWER_LINES[god](share).length).toBeGreaterThan(0);
    }
    expect([...facts.values()]).toContain(POWER_LINES[god](1));
  }
});

for (const god of measured)
  test(`${god}: the line names what the temple gives, whole and half`, () => {
    for (const share of [1, 0.5]) {
      const does = MEASURED[god](...pair(god, share === 1)).map((n) => Math.round(n * 1e6) / 1e6);
      expect(numbersIn(POWER_SHORT[god](share))).toEqual(does);
      expect(numbersIn(POWER_LINES[god](share))).toEqual(does);
    }
  });

test('Diana: the panel names the first and the last month of her hunt, and the menu says winter', () => {
  const [first, last] = [HUNT.months[0], HUNT.months.at(-1)!].map((month) => MONTH_NAMES[month - 1]);
  expect(POWER_LINES.diana(1)).toContain(`${first} to ${last}`);
  expect(POWER_SHORT.diana(1)).toContain('a month in winter');
  expect(HUNT.months.every((month) => month >= 10 || month <= 3)).toBe(true);
});

test('Hercules: half the hands, or one fewer, in the three kinds of building that the line names', () => {
  const hands = (t: Town) => LIGHTER.map((kind) => jobsOf(t, add(t, kind, 26, MAIN + 1)));
  const [whole, none] = pair('hercules', true).map(hands);
  const [half] = pair('hercules', false).map(hands);
  expect(whole).toEqual(none.map((n) => n / 2));
  expect(half).toEqual(none.map((n) => n - 1));
  expect([...LIGHTER].sort()).toEqual(['granary', 'quay', 'store']);
  for (const say of [POWER_SHORT, POWER_LINES]) {
    expect(say.hercules(1)).toContain('Stores, granaries and quays need half the hands');
    expect(say.hercules(0.5)).toContain('Stores, granaries and quays need 1 hand fewer');
  }
});

/** A village whose temple of Ceres has these stages. */
function withCeres(done: number) {
  const t = village('freePlay');
  t.state.freePlay!.card = -1;
  finishSites(t);
  const b = newBuilding(t.state.next++, 'temple', 30, MAIN + 1);
  b.work!.done = done;
  t.state.blds.push(b);
  t.rebuild();
  return t;
}
const before = (stage: keyof typeof CERES_SHORT) => withCeres(templeStageCalled(stage) - 1);
const after = (stage: keyof typeof CERES_SHORT) => withCeres(templeStageCalled(stage));

test('Ceres: homes near her settle sooner from the platform on', () => {
  expect(CERES_SHORT.platform).toBe('Homes near her settle sooner.');
  const months = (t: Town) => {
    const homes = t.state.blds.filter((b) => b.kind === 'plot');
    for (const home of homes) Object.assign(home, { live: true, floors: 1, q: 1, calm: 0 });
    t.rebuild();
    for (let month = 1; month <= 24; month++) {
      runFed(t, homes, 1);
      if (homes.some(isSettled)) return month;
    }
    throw new Error('No home settles');
  };
  expect(months(after('platform'))).toBeLessThan(months(before('platform')));
});
test('Ceres: harvest hands carry what the line says from the walls on', () => {
  const brings = (t: Town) => handsBring(t, add(t, 'farm', 25, 33));
  const more = 100 * (brings(after('walls')) / brings(before('walls')) - 1);
  expect(numbersIn(CERES_SHORT.walls)).toEqual([Math.round(more)]);
});
test('Ceres: grain, fish and shells keep under her roof', () => {
  expect(CERES_SHORT.roof).toBe('Grain, fish and shells keep in the stores.');
  const left = (t: Town) => {
    // Nobody lives here, so nobody eats.
    t.state.blds = t.state.blds.filter((b) => ['granary', 'temple'].includes(b.kind));
    const granary = t.state.blds.find((b) => b.kind === 'granary')!;
    t.rebuild();
    // A hot month passes.
    runTo(t, 7);
    granary.stock = { grain: 300, fish: 100, shellfish: 40 };
    runTo(t, 8);
    runTo(t, 9);
    return (['grain', 'fish', 'shellfish'] as const).map((good) => granary.stock[good] ?? 0);
  };
  expect(left(after('roof'))).toEqual([300, 100, 40]);
  const [grain, fish, shells] = left(before('roof'));
  expect(grain).toBeLessThan(300);
  expect(fish).toBeLessThan(100);
  expect(shells).toBeLessThan(40);
});

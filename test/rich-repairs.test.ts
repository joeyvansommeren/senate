// Faults that a review found in the houses of the rich: docs/review/35-codex-gods-and-rich-houses.md.
import { expect, test } from 'bun:test';
import { ELITE } from '../src/data/elite';
import { MONTH, SCHEDULE } from '../src/data/year';
import { elitesOf, familyArrives, houseGoal, liveLevel, missingAt, stepElite } from '../src/sim/elite';
import { houseCause } from '../src/sim/eliteCause';
import { moveIn } from '../src/sim/eliteMove';
import { supplyElite, tableOf } from '../src/sim/eliteTable';
import { placeProblem, tileAt, whyNot } from '../src/sim/ground';
import { comingTo } from '../src/sim/promises';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { judgeTick, put, richTown, savable } from './elite-town';
import { RICH_HOUSES } from './eliteLaw';
import { compareFuture, TownLaw } from './law';

// ---------- the seventh house ----------
/** Ground for seven houses along the gate street. */
const PLOTS = [
  [9, 20],
  [13, 20],
  [17, 20],
  [31, 20],
  [1, 25],
  [35, 22],
  [0, 20],
] as const;
/** An old town whose patron asks for land, with people enough for all rich houses. */
function askingTown() {
  const { t, plot, homes } = savable();
  t.remove(t.map.size * plot.y + plot.x);
  const [home] = homes;
  home.family = 3;
  for (const one of homes) one.floors = 400;
  t.state.freePlay!.patron = { home: home.id, family: 3 };
  t.rebuild();
  return t;
}
/** The town from its save, with homes of a size that a save may have. */
function reopened(t: Town) {
  for (const b of t.state.blds) if (b.kind === 'plot') b.floors = 4;
  return loadTown(saveTown(t)).town!;
}
const houses = (t: Town) => elitesOf(t).map(({ id, family }) => ({ id, family }));
function placeRich(t: Town, count: number) {
  for (const [x, y] of PLOTS) if (elitesOf(t).length < count) t.place('elite', x, y);
  expect(elitesOf(t)).toHaveLength(count);
}
const [LAST_X, LAST_Y] = PLOTS[6];

test('the plot of an old patron is one of the six, whoever comes first', () => {
  const t = askingTown();
  placeRich(t, ELITE.most);
  expect(placeProblem(t, 'patron', LAST_X, LAST_Y)).toBe('limit');
  expect(whyNot(t, 'patron', LAST_X, LAST_Y)).toBe(`The town has its ${ELITE.most} rich houses.`);
  const other = askingTown();
  const patron = other.place('patron', LAST_X, LAST_Y)!;
  placeRich(other, ELITE.most - 1);
  expect(placeProblem(other, 'elite', PLOTS[5][0], PLOTS[5][1])).toBe('limit');
  patron.site = 0;
  expect(moveIn(other, patron)).toBe(true);
  expect(houses(reopened(other))).toEqual(houses(other));
});

test('a town that has seven of them already keeps all seven', () => {
  const t = askingTown();
  const patron = t.place('patron', LAST_X, LAST_Y)!;
  patron.site = 0;
  // As the game let him do it until 2027: the patron came last.
  placeRich(t, ELITE.most - 1);
  const sixth = { ...structuredClone(elitesOf(t)[0]), id: t.state.next++, x: PLOTS[5][0], y: PLOTS[5][1] };
  t.state.blds.push(sixth);
  t.rebuild();
  expect(moveIn(t, patron)).toBe(true);
  const town = reopened(t);
  expect(houses(town)).toEqual(houses(t));
  expect(houses(town)).toHaveLength(7);
  expect(compareFuture(t, 500)).toBeUndefined();
});

// ---------- what no cart can reach ----------
/** The street in front of the store and the granary is gone. The house still has its way to the gate. */
function cutOff() {
  const all = richTown();
  const { t, granary } = all;
  t.state.blds.find((b) => b.kind === 'family')!.stock = {};
  const gap = tileAt(t, 22, 24);
  const cut = () => {
    t.state.roads[gap] = 0;
    t.rebuild(true);
  };
  const mend = () => {
    t.state.roads[gap] = 1;
    t.rebuild(true);
  };
  cut();
  /** A second granary, on the side of the house. */
  const nearby = (stock: Bld['stock']) => {
    const b = put(t, 'granary', 4, 21);
    Object.assign(b, { stock, staffed: true });
    t.rebuild();
    return b;
  };
  return { ...all, cut, mend, nearby, granary };
}
const servants = (t: Town, b: Bld) =>
  t.state.walkers.filter((w) => w.job === 'cart' && w.bld === b.id).map(({ carry }) => carry);

test('no family comes to a house from which no cart reaches the plates or the food', () => {
  const { t, plot, mend, cut, nearby } = cutOff();
  expect(missingAt(t, plot, 1)).toEqual(['food', 'pottery']);
  expect(houseCause(t, plot, 'pottery', 1)).toMatchObject({
    text: 'No cart can bring plates from the store',
    tools: ['street'],
  });
  expect(houseCause(t, plot, 'food', 1).text).toBe('No cart can bring food from the granary');
  stepElite(t, plot, judgeTick(plot));
  expect(t.state.walkers.some((w) => w.job === 'mover')).toBe(false);
  nearby({ grain: 40 });
  expect(missingAt(t, plot, 1)).toEqual(['pottery']);
  mend();
  expect(missingAt(t, plot, 1)).toEqual([]);
  cut();
  expect(missingAt(t, plot, 1)).toEqual(['pottery']);
});

test('the servant takes the grain that he can reach, and the panel promises only what he fetches', () => {
  const { t, plot, mend, nearby } = cutOff();
  familyArrives(t, plot);
  plot.house!.left = {};
  plot.house!.ate = {};
  expect(houseCause(t, plot, 'pottery', 1).isFine).toBeUndefined();
  expect(houseCause(t, plot, 'food', 1).isFine).toBeUndefined();
  supplyElite(t, plot);
  expect(servants(t, plot)).toEqual([]);
  nearby({ grain: 40 });
  supplyElite(t, plot);
  expect(servants(t, plot)).toEqual(['grain']);
  expect(houseCause(t, plot, 'food', 1).isFine).toBe(true);
  t.state.walkers = [];
  mend();
  expect(houseCause(t, plot, 'pottery', 1).isFine).toBe(true);
  supplyElite(t, plot);
  expect(servants(t, plot)).toEqual(['bread', 'beans', 'pork', 'fish', 'pottery']);
});

test('a kind of food behind a gap in the street is a gap, and nobody is sent to grow it', () => {
  const { t, plot, mend, nearby } = cutOff();
  nearby({ grain: 40 });
  familyArrives(t, plot);
  Object.assign(plot.house!, { level: 2, ate: { grain: t.month() } });
  expect(houseCause(t, plot, 'kinds', 2)).toMatchObject({
    text: 'No cart can bring food from the granary',
    tools: ['street'],
  });
  mend();
  expect(houseCause(t, plot, 'kinds', 2).text).toBe('They ate 1 kind of food in six months. They want 2');
});

// ---------- the first month in new rooms ----------
test('a house that adds rooms has what lies on its shelf, before and after the first meal there', () => {
  const { t, plot, baths } = richTown();
  familyArrives(t, plot);
  Object.assign(plot.house!, {
    left: { pottery: 3 },
    good: ELITE.up - 1,
    ate: { grain: t.month(), beans: t.month(), fish: t.month() },
  });
  plot.stock = { pottery: 2, cloth: 2, wine: 2, bread: 6, beans: 6, fish: 6 };
  baths.heatedUntil = t.state.tick + 3 * MONTH;
  const table = (need: string) => houseGoal(t, plot).missing.includes(need as never);
  const falls = () => houseGoal(t, plot).falls;
  t.state.tick += judgeTick(plot);
  expect([falls(), table('cloth'), table('wine')]).toEqual([false, false, false]);
  stepElite(t, plot, judgeTick(plot));
  expect(liveLevel(plot)).toBe(2);
  expect(missingAt(t, plot, 2)).toEqual([]);
  expect(falls()).toBe(false);
  t.state.tick = (t.month() + 1) * MONTH + SCHEDULE.useUp;
  tableOf(t, plot);
  expect(plot.house!.left).toMatchObject({ cloth: ELITE.packMonths, wine: ELITE.packMonths });
  expect(falls()).toBe(false);
  // Half a pack is no pack.
  delete plot.house!.left.wine;
  plot.stock.wine = 1;
  expect(missingAt(t, plot, 2)).toEqual(['wine']);
});

// ---------- one level at a time ----------
test('the law sees a house that jumps over a level, and lets one grow or come back', () => {
  const { t, plot } = savable();
  familyArrives(t, plot);
  const law = new TownLaw(t, [RICH_HOUSES]);
  const after = (ticks: number, level: 1 | 2 | 3 | 4) => {
    t.state.tick += ticks;
    plot.house!.level = level;
    return law.check(true);
  };
  const jump = (from: number, to: number) => [
    `rich houses: house ${plot.id} went from level ${from} to ${to}`,
  ];
  expect(after(1, 2)).toEqual([]);
  expect(after(ELITE.up * MONTH, 3)).toEqual([]);
  expect(after(1, 1)).toEqual(jump(3, 1));
  expect(after(1, 3)).toEqual(jump(1, 3));
  // Who closed the shutters comes back to the first level, as the rules say.
  expect(after(1, 2)).toEqual([]);
  expect(after(1, 1)).toEqual([]);
  plot.house!.shut = t.month();
  expect(after(1, 1)).toEqual([]);
  familyArrives(t, plot);
  expect(after(0, 1)).toEqual([]);
  // The jump of the random player of 31 December: a family that came back to shut rooms, and had three floors at once.
  plot.house!.shut = t.month();
  expect(after(1, 1)).toEqual([]);
  familyArrives(t, plot);
  expect(after(1, 3)).toEqual(jump(1, 3));
});

// ---------- the work that a house gives ----------
test('a servant who waits for goods never goes through all buildings of the town to find a well', () => {
  const { t, plot, store, baths } = richTown();
  familyArrives(t, plot);
  plot.house!.level = 2;
  plot.house!.left = { pottery: 3, cloth: 3, wine: 3 };
  store.stock = { pottery: 5, cloth: 5, wine: 5, oil: 5 };
  // Hundreds of others, far away.
  for (let i = 0; i < 300; i++) Object.assign(put(t, 'plot', 60, 60), { live: false });
  t.rebuild();
  let looks = 0;
  const { blds } = t.state;
  for (const search of ['filter', 'some'] as const) {
    const real = blds[search].bind(blds) as (...given: unknown[]) => unknown;
    Object.defineProperty(blds, search, {
      configurable: true,
      value: (...given: unknown[]) => {
        looks++;
        return real(...given);
      },
    });
  }
  supplyElite(t, plot);
  looks = 0;
  for (let i = 0; i < 42; i++) {
    baths.heatedUntil = t.state.tick + MONTH;
    supplyElite(t, plot);
  }
  expect(looks).toBe(0);
});

// ---------- docs/review/40-codex-resale.md, number 11 ----------
test('while the servant carries the last plates home, nobody is told to build for it', () => {
  const { t, plot, store } = richTown();
  familyArrives(t, plot);
  plot.stock = {};
  store.stock = { pottery: ELITE.keepsBack + 1 };
  const cause = () => houseCause(t, plot, 'pottery', liveLevel(plot));
  expect(cause().isFine).toBe(true);
  supplyElite(t, plot);
  const onRoad = () => comingTo(t, plot.id, 'pottery');
  expect(onRoad()).toBe(1);
  expect(cause()).toMatchObject({ isFine: true });
  expect(cause().tools).toBeUndefined();
  for (let i = 0; i < 2 * MONTH && onRoad(); i++) t.step();
  expect(onRoad()).toBe(0);
  // It is home, and ten plates stay in the store: now a kiln is what helps.
  store.stock.pottery = ELITE.keepsBack;
  expect(cause().isFine).toBeUndefined();
});

test('while he carries the last fish home, nobody is told to build a landing', () => {
  const { t, plot, granary } = richTown();
  familyArrives(t, plot);
  Object.assign(plot, { q: 3, stock: {} });
  plot.house!.ate = {};
  granary.stock = { bread: 400, fish: 1 };
  const tools = () => houseCause(t, plot, 'kinds', 3).tools ?? [];
  expect(tools()).not.toContain('landing');
  supplyElite(t, plot);
  // On his way home: the granary has none any more.
  for (let i = 0; i < 2 * MONTH && granary.stock.fish; i++) t.step();
  expect(granary.stock.fish ?? 0).toBe(0);
  expect(comingTo(t, plot.id, 'fish')).toBe(1);
  expect(plot.stock.fish ?? 0).toBe(0);
  expect(tools()).not.toContain('landing');
  // What nobody has at all is still the thing to begin.
  expect(tools()).toContain('pigs');
});

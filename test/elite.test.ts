import { expect, test } from 'bun:test';
import { ELITE, ELITE_GIFT, ELITE_LEVELS, type EliteNeed, LIKED } from '../src/data/elite';
import { GOD_IDS, GODS, ROOF } from '../src/data/gods';
import { VALLEY } from '../src/data/maps';
import { SCENARIOS } from '../src/data/scenarios';
import { MONTH, SCHEDULE } from '../src/data/year';
import { recountBeauty } from '../src/sim/beauty';
import { publicWater } from '../src/sim/beautyCare';
import { frameBlock } from '../src/sim/blockFrame';
import {
  asksOf,
  clientsOf,
  eliteLimit,
  familyArrives,
  houseTax,
  isShut,
  liveLevel,
  missingAt,
  monthsToFall,
  stepElite,
} from '../src/sim/elite';
import { houseCause } from '../src/sim/eliteCause';
import { supplyElite, tableOf } from '../src/sim/eliteTable';
import { foodMonths, foodUnits } from '../src/sim/goods';
import { placeProblem, tileAt, waterUsed, whyNot } from '../src/sim/ground';
import { clothAMonth, jarsAMonth } from '../src/sim/hawkers';
import { countPeople } from '../src/sim/homes';
import { monthlyTax, monthlyUpkeep } from '../src/sim/money';
import { loadTown, saveTown } from '../src/sim/save';
import { buildScenario } from '../src/sim/scenarioTown';
import { countWorkers } from '../src/sim/staff';
import { freePlayTools } from '../src/sim/story/tools';
import { Town } from '../src/sim/town';
import type { Bld, State } from '../src/sim/types';
import { waterSupply } from '../src/sim/works';
import { judgeTick, put, richTown } from './elite-town';
import { compareFuture, TownLaw } from './law';
import { LAWS } from './laws';
import { during } from './switches';

/** Everything for the highest level, on the shelves too. */
function lavish() {
  const all = richTown();
  const { t, plot } = all;
  familyArrives(t, plot);
  serve(t, plot, 4);
  return all;
}
function serve(t: Town, b: Bld, level: 1 | 2 | 3 | 4) {
  Object.assign(b.house!, {
    level,
    left: { pottery: 3, cloth: 3, wine: 3, oil: 3 },
    ate: { grain: t.month(), beans: t.month(), pork: t.month(), fish: t.month() },
  });
}
/** So many verdicts, one a month. The table is laid before each of them, unless the test wants an empty one. */
function months(t: Town, b: Bld, n: number, each = () => {}) {
  for (let i = 0; i < n; i++) {
    t.state.tick = (t.month() + 1) * MONTH + judgeTick(b);
    each();
    stepElite(t, b, judgeTick(b));
  }
}

test('a plot for the rich: from the second rank on, one for 300 people, and half its price comes back', () => {
  const { t, plot } = richTown();
  const book = t.state.freePlay!;
  expect(freePlayTools(t)).toContain('elite');
  expect(eliteLimit(t)).toBe(1);
  expect(placeProblem(t, 'elite', 4, 25)).toBe('limit');
  expect(whyNot(t, 'elite', 4, 25)).toBe('One plot for each 300 people. The next at 600.');
  t.remove(tileAt(t, plot.x, plot.y));
  const coins = t.state.money;
  expect(placeProblem(t, 'elite', 4, 25)).toBeUndefined();
  const house = t.place('elite', 4, 25)!;
  expect(coins - t.state.money).toBe(400);
  expect(house.house).toMatchObject({ level: 0 });
  expect(t.undo()).toBe(true);
  expect(t.state.money).toBe(coins);
  t.place('elite', 4, 25);
  t.remove(tileAt(t, 5, 26));
  expect(coins - t.state.money).toBe(200);
  book.rank = 1;
  expect(freePlayTools(t)).not.toContain('elite');
  expect(placeProblem(t, 'elite', 4, 25)).toBe('closed');
  book.rank = 2;
  for (let i = 0; i < 200; i++) Object.assign(t.state.blds.find((b) => b.kind === 'plot')!, { floors: 400 });
  expect(eliteLimit(t)).toBe(ELITE.most);
});

test('the block tool leaves a rich house where it is', () => {
  const { t } = richTown();
  const frame = frameBlock(t, tileAt(t, 14, 26), tileAt(t, 17, 29))!;
  expect(frame.buildings.map(({ kind }) => kind)).not.toContain('elite');
});

test('no episode, no scenario and no town without farmhouses knows these houses', () => {
  const story = new Town(VALLEY, 'freePlay');
  delete story.state.freePlay!.fields;
  story.state.freePlay!.rank = 4;
  expect(story.rules.elite).toBe(false);
  expect(placeProblem(story, 'elite', 14, 26)).toBe('closed');
  for (const def of SCENARIOS) expect(buildScenario(def).town.rules.elite).toBe(false);
});

test('a family walks in when the place and the stores have all of the first level', () => {
  const { t, plot, store } = richTown();
  store.stock.pottery = 10;
  expect(missingAt(t, plot, 1)).toEqual(['pottery']);
  stepElite(t, plot, judgeTick(plot));
  expect(t.state.walkers.some((w) => w.job === 'mover')).toBe(false);
  store.stock.pottery = 11;
  stepElite(t, plot, judgeTick(plot));
  expect(t.state.walkers.filter((w) => w.job === 'mover')).toHaveLength(1);
  for (let i = 0; i < MONTH && !liveLevel(plot); i++) t.step();
  expect(liveLevel(plot)).toBe(1);
  expect(plot.family).toBeNumber();
  expect(t.state.freePlay!.queue.concat(t.state.freePlay!.wall).map(({ key }) => key)).toContain(
    'elite-came',
  );
  // It built with its own coins, so the plot is given for good.
  expect(t.canUndo).toBe(false);
});

test('each need alone holds a level back, and says why in one short sentence', () => {
  expect(asksOf(4)).toHaveLength(17);
  const breaks: Record<
    // The tax has a test of its own in tax-of-the-rich.test.ts.
    Exclude<EliteNeed, 'gate' | 'pleasant' | 'fine' | 'tax'>,
    (all: ReturnType<typeof lavish>) => void
  > = {
    water: ({ well }) => {
      well.site = 80;
    },
    quiet: ({ t }) => {
      t.busy[tileAt(t, 18, 28)] = 1;
    },
    air: ({ t }) => {
      put(t, 'kiln', 10, 30).paused = true;
      t.rebuild();
    },
    shrine: ({ shrine, t, temple }) => {
      shrine.paused = true;
      // Its altar is a shrine too, and it lies near enough.
      temple.x = 40;
      t.rebuild();
    },
    clients: ({ homes }) => {
      homes[0].floors = 3;
    },
    baths: ({ baths }) => {
      baths.heatedUntil = 0;
    },
    pipe: ({ t, conduit }) => {
      conduit.work!.done = 0;
      t.rebuild();
    },
    splendid: ({ t }) => {
      t.state.freePlay!.pieces = [];
      recountBeauty(t);
    },
    show: ({ theatre }) => {
      theatre.theatre!.past![0].tick -= 12 * MONTH;
    },
    temple: ({ temple }) => {
      temple.work!.done = 3;
    },
    food: ({ plot }) => {
      plot.house!.ate = { grain: 38, beans: 38, pork: 38 };
    },
    kinds: ({ plot, t }) => {
      plot.house!.ate = { grain: t.month(), fish: t.month() };
    },
    pottery: ({ plot }) => delete plot.house!.left.pottery,
    cloth: ({ plot }) => delete plot.house!.left.cloth,
    wine: ({ plot }) => delete plot.house!.left.wine,
    oil: ({ plot }) => delete plot.house!.left.oil,
  };
  for (const [need, spoil] of Object.entries(breaks) as [EliteNeed, (all: object) => void][]) {
    const all = lavish();
    const { t, plot } = all;
    expect(missingAt(t, plot, 4), need).toEqual([]);
    spoil(all);
    const missing = missingAt(t, plot, 4);
    // Without the conduit the baths are dry too, and a pool gives no beauty.
    expect(missing, need).toContain(need);
    if (need !== 'pipe') expect(missing, need).toEqual([need]);
    const cause = houseCause(t, plot, need, 4);
    if (need === 'splendid') expect(cause.lens).toBe('beauty');
    else {
      expect(cause.text.split(' ').length, cause.text).toBeLessThanOrEqual(16);
      expect(cause.text, need).toMatch(/^[A-Z].*[^.]$/);
      expect(cause.tools?.length || cause.show || cause.lens || cause.isFine, need).toBeTruthy();
    }
  }
  const { t, plot } = lavish();
  t.state.roads[tileAt(t, 18, 25)] = 0;
  t.rebuild(true);
  expect(missingAt(t, plot, 1)).toContain('gate');
  expect(houseCause(t, plot, 'gate', 1).tools).toEqual(['street']);
});

test('a temple of any god has the roof and the altar that a house wants', () => {
  for (const god of GOD_IDS) {
    const { t, plot, shrine, temple } = lavish();
    t.state.blds = t.state.blds.filter((b) => b !== shrine && b !== temple);
    const own = put(t, god, 9, 24 - GODS[god].size);
    own.god = { whole: false };
    t.rebuild();
    const missing = () => missingAt(t, plot, 4).filter((need) => need === 'shrine' || need === 'temple');
    expect(missing(), god).toEqual(['shrine', 'temple']);
    // Nothing stands there yet, and he is not sent for a second temple.
    expect(houseCause(t, plot, 'temple', 4).show).toBe(own.id);
    own.work!.done = ROOF - 1;
    expect(missing(), god).toEqual(['temple']);
    own.work!.done = ROOF;
    expect(missing(), god).toEqual([]);
  }
  const { t, plot, temple } = lavish();
  t.state.blds = t.state.blds.filter((b) => b !== temple);
  t.rebuild();
  expect(houseCause(t, plot, 'temple', 4).tools).toEqual(['temple']);
});

test('three good months add a level, one at a time', () => {
  const { t, plot, baths } = richTown();
  familyArrives(t, plot);
  serve(t, plot, 1);
  plot.stock = { pottery: 2, cloth: 2, wine: 2 };
  const table = () => {
    Object.assign(plot.house!.ate, { grain: t.month(), beans: t.month(), pork: t.month() });
    baths.heatedUntil = t.state.tick + MONTH;
  };
  months(t, plot, 2, table);
  expect(liveLevel(plot)).toBe(1);
  // One bad day for the next level begins the count again.
  plot.stock.wine = 1;
  months(t, plot, 1, table);
  plot.stock.wine = 2;
  months(t, plot, 2, table);
  expect(liveLevel(plot)).toBe(1);
  months(t, plot, 1, table);
  expect(liveLevel(plot)).toBe(2);
  expect(plot.change).toBe(ELITE.change);
  // The goods of the great domus are not there, and its place is.
  months(t, plot, 6, table);
  expect(liveLevel(plot)).toBe(2);
});

test('three bad months take a level, a supper gives one month more, and at the end one keeper stays', () => {
  const { t, plot, baths } = richTown();
  familyArrives(t, plot);
  serve(t, plot, 2);
  const { family } = plot;
  const hungry = () => {
    baths.heatedUntil = t.state.tick + MONTH;
  };
  months(t, plot, 1, hungry);
  expect(monthsToFall(t, plot)).toBe(2);
  months(t, plot, 1, hungry);
  expect(liveLevel(plot)).toBe(2);
  months(t, plot, 1, hungry);
  expect(liveLevel(plot)).toBe(1);
  plot.joyUntil = t.state.tick + 5 * MONTH;
  months(t, plot, 3, hungry);
  expect(liveLevel(plot)).toBe(1);
  months(t, plot, 1, hungry);
  expect(isShut(plot)).toBe(true);
  expect(monthlyTax(t, plot)).toBe(0);
  const bread = { ...plot.stock };
  tableOf(t, plot);
  supplyElite(t, plot);
  expect(plot.stock).toEqual(bread);
  expect(t.state.walkers.filter((w) => w.bld === plot.id)).toHaveLength(0);
  // The same family comes back after two months with all of the first level.
  months(t, plot, 2);
  expect(t.state.walkers.some((w) => w.job === 'mover' && w.bld === plot.id)).toBe(true);
  familyArrives(t, plot);
  expect(plot.family).toBe(family);
  expect(plot.house).toMatchObject({ level: 1 });
  expect(isShut(plot)).toBe(false);
});

test('after two years the name on the door is free', () => {
  const { t, plot, store } = richTown();
  familyArrives(t, plot);
  store.stock.pottery = 0;
  plot.house!.shut = t.month();
  months(t, plot, 23);
  expect(plot.family).toBeNumber();
  months(t, plot, 1);
  expect(plot.family).toBeUndefined();
});

test('the street comes first: no food with less than three months, and never the last ten of a good', () => {
  const { t, plot, store, granary } = richTown();
  familyArrives(t, plot);
  serve(t, plot, 2);
  t.state.blds.find((b) => b.kind === 'family')!.stock = {};
  const carts = () => t.state.walkers.filter((w) => w.job === 'cart' && w.bld === plot.id);
  const eaters = foodUnits(t) / foodMonths(t);
  expect(eaters).toBeCloseTo(12 + ELITE_LEVELS[2].food);
  granary.stock = { bread: 28 };
  store.stock = { pottery: 10, cloth: 11, wine: 40 };
  supplyElite(t, plot);
  // One roll is over. The wine is for this level, and the oil only for the next one.
  expect(carts().map(({ carry, wanted }) => [carry, wanted])).toEqual([
    ['cloth', 1],
    ['wine', 7],
  ]);
  t.state.walkers = [];
  granary.stock = { bread: 40, fish: 40 };
  t.rebuild();
  supplyElite(t, plot);
  const food = carts().filter(({ carry }) => carry === 'bread' || carry === 'fish');
  expect(food.map(({ carry, wanted }) => [carry, wanted])).toEqual([
    ['bread', 3],
    ['fish', 3],
  ]);
});

test('the goods of the next level wait until its place is ready', () => {
  const { t, plot, baths } = richTown();
  familyArrives(t, plot);
  serve(t, plot, 2);
  baths.heatedUntil = 0;
  supplyElite(t, plot);
  const wanted = (good: string) => t.state.walkers.find((w) => w.bld === plot.id && w.carry === good)?.wanted;
  expect([wanted('pottery'), wanted('wine'), wanted('oil')]).toEqual([2, 2, undefined]);
  t.state.walkers = [];
  baths.heatedUntil = t.state.tick + MONTH;
  t.rebuild();
  supplyElite(t, plot);
  expect([wanted('pottery'), wanted('wine'), wanted('oil')]).toEqual([5, 7, 3]);
});

test('a pack lasts three months, and a short one stays on the shelf until it is whole', () => {
  const { t, plot } = richTown();
  familyArrives(t, plot);
  serve(t, plot, 2);
  plot.house!.left = {};
  plot.stock = { pottery: 1, cloth: 3, wine: 4, bread: 3, fish: 1 };
  const used = () => Object.values(t.state.flows).reduce((sum, flow) => sum + flow.used.at(-1)!, 0);
  const before = used();
  tableOf(t, plot);
  expect(plot.stock).toEqual({ pottery: 1, cloth: 1, wine: 2, bread: 2, fish: 0 });
  expect(plot.house!.left).toEqual({ cloth: 3, wine: 3 });
  expect(used() - before).toBe(6);
  t.state.tick += MONTH;
  tableOf(t, plot);
  t.state.tick += MONTH;
  tableOf(t, plot);
  expect(plot.stock).toEqual({ pottery: 1, cloth: 1, wine: 2, bread: 0, fish: 0 });
  t.state.tick += MONTH;
  tableOf(t, plot);
  // The bread is gone: nobody ate. A new pack of wine is open, and one roll of cloth is not enough.
  expect(plot.house!.ate.grain).toBe(41);
  expect(plot.house!.left).toEqual({ wine: 3 });
  expect(plot.stock.cloth).toBe(1);
});

test('a new fountain dries the court, and a court never dries a fountain', () => {
  const { t, plot, baths } = richTown();
  familyArrives(t, plot);
  serve(t, plot, 3);
  t.rebuild();
  const used = waterUsed(t);
  t.state.blds = t.state.blds.filter((b) => b !== baths);
  t.rebuild();
  expect(missingAt(t, plot, 3)).not.toContain('pipe');
  const left = () => waterSupply(t) - publicWater(t);
  let x = 8;
  while (left() >= 4) {
    // No rule about the court stands in its way.
    expect(['taken', undefined]).toContain(placeProblem(t, 'fountain', x, 23) as string);
    const fountain = t.place('fountain', x++, 23);
    if (fountain) fountain.site = 0;
  }
  t.rebuild();
  expect(left()).toBeLessThan(ELITE.pipe.water);
  expect(missingAt(t, plot, 3)).toContain('pipe');
  expect(used).toBeGreaterThan(0);
  plot.house!.level = 2;
  expect(missingAt(t, plot, 3)).toContain('pipe');
});

test('people, tax and repairs, and never a hand', () => {
  const { t, plot } = richTown();
  const hands = countWorkers(t);
  const people = countPeople(t);
  const upkeep = monthlyUpkeep(t);
  expect(monthlyTax(t, plot)).toBe(0);
  familyArrives(t, plot);
  for (const level of [1, 2, 3, 4] as const) {
    serve(t, plot, level);
    expect(countWorkers(t)).toBe(hands);
    expect(countPeople(t)).toBe(people + ELITE_LEVELS[level].people);
    expect(monthlyTax(t, plot)).toBe(ELITE_LEVELS[level].tax);
  }
  expect(monthlyUpkeep(t)).toBe(upkeep);
  // The advice about trade knows what they use.
  const { cloth, wine, oil } = ELITE_LEVELS[4].pack;
  const [clothNow, jarsNow] = [clothAMonth(t), jarsAMonth(t)];
  plot.house!.shut = t.month();
  expect(clothNow - clothAMonth(t)).toBeCloseTo(cloth! / 3);
  expect(jarsNow.wine - jarsAMonth(t).wine).toBeCloseTo(wine! / 3);
  expect(jarsNow.oil - jarsAMonth(t).oil).toBeCloseTo(oil! / 3);
  expect(clientsOf(t, plot)).toBe(12);
});

const forged = (t: Town, change: (state: State, house: Bld) => void) => {
  const save = JSON.parse(saveTown(t));
  change(
    save.state,
    save.state.blds.find((b: Bld) => b.kind === 'elite'),
  );
  return loadTown(JSON.stringify(save)).town;
};

/** A town that a save can hold: the works that the helper only puts there are away. */
function savable() {
  const all = richTown();
  const { t, theatre, temple, conduit } = all;
  t.state.blds = t.state.blds.filter((b) => b !== theatre && b !== temple);
  conduit.work!.done = 2;
  t.state.freePlay!.pit = undefined;
  delete t.state.freePlay!.pit;
  t.rebuild();
  return all;
}

test('each state of a house is the same after a save, and goes on the same', () => {
  const states: ((t: Town, b: Bld) => void)[] = [
    () => {},
    (_, b) => {
      b.site = 40;
    },
    (t, b) => familyArrives(t, b),
    (t, b) => {
      familyArrives(t, b);
      serve(t, b, 3);
      b.stock = { bread: 3, wine: 12, oil: 4 };
      b.joyUntil = t.state.tick + 3 * MONTH;
    },
    (t, b) => {
      familyArrives(t, b);
      b.house!.shut = t.month();
    },
  ];
  for (const [i, change] of states.entries()) {
    const { t, plot } = savable();
    change(t, plot);
    t.rebuild();
    const read = loadTown(saveTown(t)).town;
    expect(read, `state ${i}`).not.toBeNull();
    expect(JSON.parse(saveTown(read!)).state).toEqual(JSON.parse(saveTown(t)).state);
    expect(compareFuture(t, 2 * MONTH), `state ${i}`).toBeUndefined();
  }
});

test('a damaged house goes, and the town opens', () => {
  const { t, plot } = savable();
  familyArrives(t, plot);
  t.rebuild();
  expect(forged(t, () => {})!.bld(plot.id)).toBeDefined();
  const damage: Record<string, (state: State, b: Bld) => void> = {
    'no book': (_, b) => delete b.house,
    'unknown level': (_, b) => Object.assign(b.house!, { level: 5 }),
    'half a month': (_, b) => Object.assign(b.house!, { bad: 0.5 }),
    'a month to come': (_, b) => Object.assign(b.house!, { gave: 999 }),
    'goods of nobody': (_, b) => Object.assign(b.stock, { stone: 3 }),
    'too many jars': (_, b) => Object.assign(b.stock, { wine: 90 }),
    'a pack for years': (_, b) => Object.assign(b.house!.left, { wine: 30 }),
    'no name': (_, b) => delete b.family,
    'a name out of the list': (_, b) => {
      b.family = 100000;
    },
    'on the street': (state, b) => {
      state.roads[(b.y + 1) * VALLEY.size + b.x + 1] = 1;
    },
    'outside the map': (_, b) => {
      b.x = 63;
    },
    'floors in it': (_, b) => {
      b.floors = 4;
    },
  };
  for (const [what, change] of Object.entries(damage)) {
    const read = forged(t, change);
    expect(read, what).not.toBeNull();
    expect(
      read!.state.blds.some((b) => b.kind === 'elite'),
      what,
    ).toBe(false);
  }
  const twice = forged(t, (state, b) => {
    state.blds.push({ ...structuredClone(b), id: state.next++, x: 4, y: 25 });
  });
  expect(twice!.state.blds.filter((b) => b.kind === 'elite')).toHaveLength(1);
  for (const elite of [7, {}, { walks: 'all' }, { walks: [], ask: { house: 0, month: 999 } }]) {
    const read = forged(t, (state) => Object.assign(state.freePlay!, { elite }));
    expect(read, JSON.stringify(elite)).not.toBeNull();
    expect(read!.state.freePlay!.elite?.ask).toBeUndefined();
  }
  // A version without these houses drops them, and keeps the town.
  const back = during({ elite: false }, () => loadTown(saveTown(t)).town!);
  expect(back.state.blds.some((b) => b.kind === 'elite')).toBe(false);
});

test('a house lives through three years with all laws of the town', () => {
  const { t, plot } = savable();
  const law = new TownLaw(t, LAWS);
  for (let i = 0; i < 36 * MONTH; i++) {
    t.step();
    t.news.length = 0;
    if (i % MONTH === 0) {
      t.state.blds.find((b) => b.kind === 'baths')!.heatedUntil = t.state.tick + MONTH;
      for (const b of t.state.blds)
        if (b.kind === 'plot') Object.assign(b.got, { food: 3, goods: 4, watch: 4 });
    }
    const wrong = law.check(i % (MONTH / 2) === 0);
    expect(wrong, `tick ${t.state.tick}`).toEqual([]);
  }
  expect(plot.house!.level).toBeGreaterThan(0);
  expect(ELITE_GIFT.every).toBe(12);
  expect(SCHEDULE.useUp).toBeLessThan(judgeTick(plot));
}, 60000);

test('a rich house likes salt and fish sauce, pays a little more for them, and asks for neither', () => {
  const { t, plot, store } = lavish();
  const wants = missingAt(t, plot, 4);
  const tax = houseTax(plot);
  Object.assign(store.stock, { salt: 40, sauce: 40 });
  supplyElite(t, plot);
  // The town has never heard of them.
  expect(t.state.walkers.some(({ carry }) => carry === 'sauce')).toBe(false);
  t.state.freePlay!.wares = ['salt', 'sauce'];
  supplyElite(t, plot);
  expect(t.state.walkers.filter(({ carry }) => carry === 'sauce' || carry === 'salt')).toHaveLength(2);
  Object.assign(plot.stock, { salt: LIKED.salt.pack, sauce: LIKED.sauce.pack });
  tableOf(t, plot);
  expect(houseTax(plot)).toBe(tax + LIKED.salt.coins + LIKED.sauce.coins);
  expect(plot.stock.sauce).toBe(0);
  expect(missingAt(t, plot, 4)).toEqual(wants);
  for (let i = 0; i < ELITE.packMonths; i++) tableOf(t, plot);
  expect(houseTax(plot)).toBe(tax);
});

// Free play: what a home eats, wears and drinks, and how far ahead the town can see its food.
import { expect, test } from 'bun:test';
import { ROOM } from '../src/data/goods';
import { CLOTH_MONTHS, MEALS, NEEDS } from '../src/data/homes';
import { ARRETIUM, FAESULAE, FREE_MAPS, VALLEY } from '../src/data/maps';
import { TABLE } from '../src/data/text';
import { CONDUIT_WATER, SECOND_WATER, WORKS } from '../src/data/works';
import { MONTH, SCHEDULE } from '../src/data/year';
import { foodLasts, monthsFed } from '../src/sim/food';
import { flow, foodUnits } from '../src/sim/goods';
import { foodWanted, sellAtDoor, tableCause, takesBread } from '../src/sim/hawkers';
import { countFloors, countPeople, missingNeeds, needsOf } from '../src/sim/homes';
import { landYear, yieldAt } from '../src/sim/land';
import { eat, eatsBread, eatsVaried } from '../src/sim/meals';
import { yearAhead } from '../src/sim/outlook';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import type { Bld, Good, State, Stock } from '../src/sim/types';
import { conduitRuns, stagesOf, waterSupply } from '../src/sim/works';
import { freeTown, type Plan } from './free-town';
import { whoSells } from './players/steward';
import { coast, collect, live, put, ready } from './small-coast';

const copyOf = (t: Town) => new Town(t.map, JSON.parse(JSON.stringify(t.state)) as State);
/** A home with this in its pantry, and a food shop beside it. */
function table(q: number, floors: number, pantry: Stock = {}) {
  const t = coast();
  const home = put(t, 'plot', 10, 21);
  Object.assign(home, { live: true, q, floors, pantry: { ...pantry }, meals: [] });
  const shop = ready(t, 'food', 13, 21);
  return { t, home, shop };
}
const pantryUnits = (home: Bld) => Object.values(home.pantry!).reduce((sum, units) => sum + units, 0);

test('a home eats one unit for each floor and remembers its last three meals', () => {
  const { home } = table(2, 3, { bread: 12, fish: 6 });
  const menu: Good[] = [];
  for (let month = 0; month < 6; month++) {
    expect(eat(home, true)).toBe(true);
    menu.push(home.meals!.at(-1)!);
  }
  expect(menu).toEqual(['bread', 'bread', 'fish', 'bread', 'bread', 'fish']);
  expect(home.meals!.length).toBe(MEALS.kept);
  expect(pantryUnits(home)).toBe(0);
  expect([eatsBread(home), eatsVaried(home)]).toEqual([true, true]);
  expect(eat(home, true)).toBe(false);
  expect(home.got.food).toBe(0);
  // A meal that was not there is not remembered.
  expect(home.meals!.length).toBe(MEALS.kept);
});

test('rests of several foods make one meal together, and too little is no meal', () => {
  const { home } = table(1, 3, { grain: 1, beans: 2 });
  expect(eat(home, false)).toBe(true);
  expect(home.meals).toEqual(['beans']);
  home.pantry = { grain: 2 };
  expect(eat(home, false)).toBe(false);
  expect(pantryUnits(home)).toBe(0);
});

test('a Decent home buys bread for two meals and something else for the third', () => {
  const { t, home, shop } = table(2, 2);
  shop.stock = { bread: 40, grain: 40, beans: 10, fish: 20 };
  const before = flow(t, 'bread').used;
  // Its cupboard is bare, so it also eats at once.
  expect(sellAtDoor(t, shop, home)).toBe(true);
  expect(home.meals).toEqual(['bread']);
  expect(home.pantry).toMatchObject({ bread: 2, fish: 2 });
  expect(shop.stock).toMatchObject({ bread: 36, grain: 40, beans: 10, fish: 18 });
  expect(flow(t, 'bread').used - before).toBe(4);
  expect(sellAtDoor(t, shop, home)).toBe(true);
  expect(pantryUnits(home)).toBe(6);
  expect(sellAtDoor(t, shop, home)).toBe(false);
});

test('the shop finishes just one dish for every floor, from its own basket', () => {
  const { t, home, shop } = table(2, 3, { bread: 6, beans: 2, pork: 2 });
  home.got.food = 4;
  home.meals = ['fish', 'bread'];
  shop.stock = { pork: 1 };
  expect(sellAtDoor(t, shop, home)).toBe(false);
  home.meals = ['bread', 'bread'];
  shop.stock = { bread: 6, fish: 5 };
  expect(sellAtDoor(t, shop, home)).toBe(false);
  shop.stock.pork = 1;
  expect(sellAtDoor(t, shop, home)).toBe(true);
  expect(shop.stock).toMatchObject({ pork: 0, fish: 5 });
  expect(home.pantry).toEqual({ bread: 6, beans: 2, pork: 3 });
  shop.stock.beans = 2;
  expect(sellAtDoor(t, shop, home)).toBe(false);
  expect(eat(home, true)).toBe(true);
  expect(home.meals.at(-1)).toBe('pork');
});

test('one mixed meal does not earn an extra portion of the same dish every third month', () => {
  const { t, home, shop } = table(3, 3, { bread: 6, fish: 1, pork: 2 });
  home.got.food = 4;
  home.meals = ['pork', 'bread', 'bread'];
  shop.stock = { pork: 1 };
  expect(sellAtDoor(t, shop, home)).toBe(false);
  expect(shop.stock.pork).toBe(1);
  expect(eat(home, true)).toBe(true);
  expect(eatsVaried(home)).toBe(false);
  expect(sellAtDoor(t, shop, home)).toBe(true);
  expect(eat(home, true)).toBe(true);
  expect(home.meals.at(-1)).toBe('pork');
});

test('a Plain home leaves the other food to homes that need it, but never starves beside it', () => {
  const { t, home, shop } = table(1, 2);
  expect(takesBread(t, home)).toBe(false);
  // Enough floors that want bread are on the same round.
  const neighbour = put(t, 'plot', 15, 21);
  Object.assign(neighbour, { live: true, q: 2, floors: 3, pantry: {}, meals: [] });
  t.rebuild();
  shop.stock = { grain: 20, fish: 3 };
  sellAtDoor(t, shop, home);
  expect(shop.stock.fish).toBe(3);
  Object.assign(home, { pantry: {}, meals: [] });
  home.got.food = 0;
  shop.stock = { fish: 3 };
  sellAtDoor(t, shop, home);
  expect(home.meals).toEqual(['fish']);
});

test('a shop asks for what its homes eat, and for something else when bread and grain are gone', () => {
  const { t, shop } = table(2, 3);
  t.rebuild();
  const stock: Stock = { bread: 200, grain: 200, beans: 60 };
  const full = new Map(foodWanted(t, shop, (good) => stock[good] ?? 0));
  expect(full.get('bread')).toBeGreaterThan(0);
  expect(full.get('beans')).toBeGreaterThan(0);
  expect(full.has('pork')).toBe(false);
  const only: Stock = { pork: 100 };
  const lean = new Map(foodWanted(t, shop, (good) => only[good] ?? 0));
  expect(lean.get('pork')).toBeGreaterThan(full.get('beans')!);
  for (const good of ['beans', 'pork', 'fish'] as const) expect(ROOM.food![good]).toBeGreaterThan(0);
});

test('Comfortable in free play also needs another meal and cloth, and the episodes do not', () => {
  const { t, home } = table(2, 3, { bread: 9 });
  expect(needsOf(new Town(ARRETIUM))).toBe(NEEDS);
  eat(home, true);
  eat(home, true);
  expect(missingNeeds(t, home, 3)).toEqual(expect.arrayContaining(['variety', 'cloth']));
  home.pantry!.pork = 3;
  eat(home, true);
  home.cloth = 1;
  expect(missingNeeds(t, home, 3)).not.toContain('variety');
  expect(missingNeeds(t, home, 3)).not.toContain('cloth');
});

test('cloth goes only to homes that lack nothing that has to be built, and lasts a year', () => {
  const { t, home } = table(3, 4, { bread: 200 });
  const shop = ready(t, 'goods', 14, 21);
  shop.stock = { pottery: 0, cloth: 20 };
  expect(sellAtDoor(t, shop, home)).toBe(true);
  expect([home.cloth, shop.stock.cloth]).toEqual([CLOTH_MONTHS, 16]);
  expect(sellAtDoor(t, shop, home)).toBe(false);
  // A Decent home without baths would wear it for nothing.
  Object.assign(home, { q: 2, cloth: 0 });
  expect(missingNeeds(t, home, 3)).toContain('baths');
  expect(sellAtDoor(t, shop, home)).toBe(false);
  home.cloth = 5;
  const ticks = SCHEDULE.useUp - (t.state.tick % MONTH);
  for (let i = 0; i < ticks; i++) t.step();
  expect(home.cloth).toBe(4);
});

test('the second channel lifts the water from 12 to 40, and the fountains run while it is dug', () => {
  const t = new Town(VALLEY);
  const conduit = t.state.blds.find((b) => b.kind === 'conduit')!;
  expect(stagesOf(t, conduit).length).toBe(3);
  expect(stagesOf(new Town(ARRETIUM), conduit)).toEqual(WORKS.conduit);
  conduit.work!.done = 2;
  expect([conduitRuns(t), waterSupply(t)]).toEqual([true, CONDUIT_WATER]);
  t.state.money = 1000;
  expect(t.startStage(conduit.id)).toBe('');
  expect([t.state.money, conduitRuns(t), waterSupply(t)]).toEqual([600, true, CONDUIT_WATER]);
  expect(loadTown(saveTown(t)).town).not.toBeNull();
  Object.assign(conduit.work!, { done: 3, running: false });
  expect(waterSupply(t)).toBe(SECOND_WATER);
  expect(loadTown(saveTown(t)).town).not.toBeNull();
});

test('a new fold says that its first full wool comes next year', () => {
  const t = coast();
  expect(yieldAt(t, 'sheep', 18, 18)).toMatchObject({ units: 120, first: 28 });
  const fold = ready(t, 'sheep', 18, 18);
  for (let i = 0; i < 100; i++) live(t);
  expect(landYear(t, fold)).toContain('next year');
  collect(t, fold, 15, 'wool');
  expect(landYear(t, fold)).not.toContain('next year');
  t.pause(fold.id, true);
  collect(t, fold, 3, 'wool');
  expect(landYear(t, fold)).toContain('hands');
});

test('no variety and slow food are two different sentences', () => {
  const { t, home, shop } = table(2, 2, { bread: 6 });
  t.rebuild();
  expect(tableCause(t, home, 'variety')).toBe(TABLE.noOther);
  const granary = ready(t, 'granary', 24, 17);
  granary.stock = { beans: 20 };
  expect(tableCause(t, home, 'variety')).toBe(TABLE.inStore('beans'));
  shop.stock = { beans: 10 };
  expect(tableCause(t, home, 'variety')).toBe(TABLE.inShop('beans'));
  home.pantry!.beans = 2;
  expect(tableCause(t, home, 'variety')).toBe(TABLE.inPantry('beans'));
  expect(tableCause(new Town(ARRETIUM), home, 'bread')).toBeUndefined();
});

// ---------- whole towns ----------
const COMMON = { homes: 50, granaries: 2, stores: 2, bakeries: 2 };
const PLANS: Record<string, Plan> = {
  [FREE_MAPS[0].key]: {
    ...COMMON,
    kilns: 2,
    makers: [
      ...(['farm', 'farm', 'farm'] as const).map((kind): [typeof kind, number] => [kind, 0]),
      ['pigs', 80],
      ['pigs', 80],
      ['claypit', 0],
      ['forester', 150],
      ['sheep', 100],
      ['weaver', 0],
    ],
  },
  [FREE_MAPS[1].key]: {
    ...COMMON,
    kilns: 1,
    makers: [
      ['farm', 0],
      ['landing', 130],
      ['landing', 130],
      ['beans', 0],
      ['claypit', 0],
      ['forester', 150],
      ['quay', 0],
    ],
  },
  [FAESULAE.key]: {
    ...COMMON,
    kilns: 1,
    makers: [
      ['farm', 0],
      ['farm', 0],
      ['farm', 0],
      ['pigs', 80],
      ['landing', 130],
      ['claypit', 0],
      ['forester', 150],
      ['sheep', 100],
      ['weaver', 0],
    ],
  },
  [FREE_MAPS[2].key]: {
    ...COMMON,
    kilns: 1,
    makers: [
      ['farm', 0],
      ['farm', 0],
      ['landing', 130],
      // Fresh fish spoils a little now, so it takes a second one.
      ['landing', 130],
      ['pigs', 80],
      ['claypit', 0],
      ['forester', 150],
      ['sheep', 100],
      ['weaver', 0],
    ],
  },
};
for (const map of FREE_MAPS)
  test(`${map.key}: a supplied town lives ten years without a fall in any season, and its forecast is honest`, () => {
    const t = freeTown(map, PLANS[map.key]);
    t.setTrade(whoSells(t, 'grain')!, 'grain', { kind: 'buy', loads: 10 });
    const people: number[] = [];
    const run = (town: Town, months: number) => {
      for (let month = 0; month < months; month++) {
        town.state.money = 100000;
        for (let i = 0; i < MONTH; i++) town.step();
        if (town === t) people.push(countPeople(town));
      }
    };
    run(t, 30);
    // Nearly a year. Fish that spoils makes the lowest month a little lower. One reading is chance: in a town that lives well it
    // jumps between 7 and 24 from month to month, as one harvest more or less closes the gap. So half a year counts.
    const fed: number[] = [];
    for (let month = 0; month < 6; month++) {
      run(t, 1);
      fed.push(monthsFed(t, countFloors(t)));
    }
    expect(Math.max(...fed)).toBeGreaterThanOrEqual(10);
    expect(people.at(-1)).toBeGreaterThan(500);
    const said = yearAhead(t, countFloors(t), 24);
    const saved = copyOf(t);
    run(t, 4);
    run(saved, 4);
    expect(JSON.stringify(saved.state) === JSON.stringify(t.state)).toBe(true);
    run(t, 8);
    // A year ahead, within two months of food.
    expect(Math.abs(said.food[11] - foodUnits(t))).toBeLessThan(2 * countFloors(t));
    const kinds = new Set(t.state.blds.flatMap((b) => b.meals ?? []));
    expect(kinds.size).toBeGreaterThanOrEqual(3);

    // Without trade and fields the forecast says so, and it comes true.
    const lean = copyOf(t);
    lean.setTrade(whoSells(t, 'grain')!, 'grain', { kind: 'none', loads: 0 });
    for (const b of lean.state.blds)
      if (['farm', 'pigs', 'landing', 'beans'].includes(b.kind)) lean.pause(b.id, true);
    const months = monthsFed(lean, countFloors(lean));
    expect(months).toBeLessThan(20);
    expect(foodLasts(lean, countFloors(lean) + 1)).toBe(false);
    const before = countPeople(lean);
    run(lean, months + 6);
    expect(lean.state.blds.some((b) => b.live && b.hungry > 0) || countPeople(lean) < before).toBe(true);

    run(t, 72);
    expect(people.length).toBe(120);
    for (let month = 36; month < 120; month++)
      expect(people[month], `month ${month}`).toBeGreaterThan(
        0.9 * Math.max(...people.slice(month - 11, month)),
      );
    // Ten years of a whole town take a moment, and more so on a busy computer.
  }, 30000);

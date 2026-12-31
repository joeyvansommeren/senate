import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { FOOD_IN_BAGS } from '../src/data/homes';
import { STEADY_RULES } from '../src/data/levels';
import { BOOKS, hasLocalGoals, scenarioOf } from '../src/data/scenarios';
import { readScenario } from '../src/data/scenarios/read';
import island from '../src/data/scenarios/the-island-cart.yaml';
import curtain from '../src/data/scenarios/two-hems.yaml';
import { MONTH, SCHEDULE } from '../src/data/year';
import { cartArrives } from '../src/sim/carts';
import { buildCrossing, closeCrossing } from '../src/sim/crossings';
import { hasPaidGold, isBrown, landingsBelow, washerOf } from '../src/sim/gold';
import { foodUnits } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { levelRules } from '../src/sim/levelRules';
import { monthlyUpkeep } from '../src/sim/money';
import { paveWithStone } from '../src/sim/paving';
import { send } from '../src/sim/people';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, letterNow, scenarioGoals } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { setShow } from '../src/sim/shows';
import { freePlayTools } from '../src/sim/story/tools';
import { theatreOf } from '../src/sim/theatre';
import { Town } from '../src/sim/town';
import { isAt, scenarioSave } from '../src/ui/saveNames';
import { packTowns, unpackTowns } from '../src/ui/townFile';
import { welcomeSays } from '../src/ui/welcome';
import { TownLaw } from './law';
import { streetTo } from './players/spots';
import { varied } from './players/starts';
import { LOCAL_COUNT } from './scenarioLaw';

function begin(id: string) {
  const { town } = buildScenario(scenarioOf(id));
  while (town.state.freePlay!.card >= 0) town.nextCard();
  return town;
}

function advance(t: Town, month: number) {
  while (t.month() < month) {
    const letter = letterNow(t);
    if (letter) expect(t.answerLetter(letter.choices.at(-1)?.id)).toBe(true);
    t.step();
  }
}

function reopen(t: Town) {
  const law = new TownLaw(t, [LOCAL_COUNT]);
  expect(law.check(true)).toEqual([]);
  const loaded = loadTown(saveTown(t));
  if (!loaded.town) throw new Error(loaded.problem);
  const next = loaded.town;
  law.goesOn(next);
  expect(law.check(true)).toEqual([]);
  expect(scenarioGoals(next)).toEqual(scenarioGoals(t));
  return next;
}

const count = (t: Town, id: string) => scenarioGoals(t).find((goal) => goal.id === id)!.now;

test('after the fish have gone the short goal names the roof fund at Comum', () => {
  const t = begin('the-white-oar');
  t.state.tick = 5 * MONTH; // August. No harvest or fishing season is about to begin.
  bookOf(t)!.sent.fish = 30 * LOAD;
  expect(welcomeSays(t, 'A cart waits')).toContain('Coins for the roof');
});

test('the first five letters and The mark keep their old tools', () => {
  for (const { id } of BOOKS.slice(0, 6)) {
    const t = begin(id);
    expect(t.state.freePlay!.pit).toBeUndefined();
    expect(t.state.freePlay!.gold).toBeUndefined();
    for (const tool of ['goldWasher', 'theatre', 'quarry'] as const)
      expect(freePlayTools(t)).not.toContain(tool);
  }
});

test('the form catches a missing programme, a wrong stream and an impossible destination', () => {
  const issues = (file: unknown, change: object) =>
    readScenario(Object.assign({}, file, change)).problems.join('\n');
  expect(issues(curtain, { features: [] })).toContain('Add theatre');
  expect(issues(curtain, { starts: 'May 26 BCE' })).toContain('begins in March');
  expect(issues(curtain, { features: ['theatre', 'gold'] })).toContain('comum');
  expect(issues(island, { 'cart to': undefined })).toContain('destination');
  expect(issues(island, { 'cart to': '200,33' })).toContain('on this map');
  expect(buildScenario({ ...scenarioOf('the-island-cart'), cartTo: 0 }).problems.join()).toContain('street');
});

test('a booking survives a save while the players are still on the road', () => {
  const t = begin('two-hems');
  expect(freePlayTools(t)).toContain('theatre');
  expect(setShow(t, 6, 'reading')).toBe('');
  advance(t, 2);
  expect(t.state.walkers.some((w) => w.job === 'cart' && w.show)).toBe(true);
  const next = reopen(t);
  advance(next, 4);
  expect(count(next, 'dates')).toBe(1);
  const again = reopen(next);
  expect(count(again, 'crowd')).toBe(theatreOf(again)!.theatre!.last!.locals);
  expect(count(again, 'crowd')).toBeGreaterThan(0);
});

test('a late booking and two plots on the first round leave no hungry month for the new families', () => {
  const t = varied(begin('two-hems'), 15);
  const offset = 15 * 37;
  for (let i = 0; i < offset; i++) t.step();
  for (const month of [6, 9, 12]) expect(setShow(t, month, 'reading')).toBe('');
  advance(t, 3);
  for (let i = 0; i < offset; i++) t.step();
  const home = t.place('plot', 19, 27)!;
  expect(t.place('plot', 21, 27)).toBeTruthy();
  advance(t, 4);
  for (let i = 0; i < SCHEDULE.useUp; i++) t.step();
  expect(home.live).toBe(true);
  expect(home.hungry).toBe(-FOOD_IN_BAGS);
  expect(bookOf(t)!.hungryMonths).toBe(0);
  advance(t, 6);
  expect(home.meals?.length).toBeGreaterThan(0);
  expect(bookOf(t)!.hungryMonths).toBe(0);
});

test('the first meal without supplies counts, including in a home that has already eaten here', () => {
  for (const arrived of [true, false]) {
    const t = begin('the-white-oar');
    const plot = t.state.blds.find((b) => b.kind === 'plot')!;
    // Isolate this family and keep the shop from reaching it between meals.
    t.state.blds.find((b) => b.kind === 'food')!.paused = true;
    Object.assign(plot, { floors: 1, q: 0, hungry: -FOOD_IN_BAGS, pantry: {} });
    if (arrived) delete plot.meals;
    plot.got.food = 0;
    const wait = arrived ? FOOD_IN_BAGS : 0;
    advance(t, wait);
    expect(bookOf(t)!.hungryMonths).toBe(0);
    for (let i = 0; i < SCHEDULE.useUp; i++) t.step();
    expect(bookOf(t)!.hungryMonths).toBe(1);
  }
});

test('one winter at Comum leaves brown water even after the hut goes', () => {
  const t = begin('the-white-oar');
  expect(freePlayTools(t)).toContain('goldWasher');
  expect(landingsBelow(t)).toHaveLength(2);
  expect(t.place('goldWasher', 97, 55)).toBeTruthy();
  advance(t, 10);
  expect(hasPaidGold(t)).toBe(true);
  const next = reopen(t);
  expect(next.state.freePlay!.gold).toEqual(t.state.freePlay!.gold);
  expect(next.state.coins!.gold).toEqual(t.state.coins!.gold);
  advance(next, 12);
  const hut = washerOf(next)!;
  expect(next.remove(tileAt(next, hut.x, hut.y))).toBe(true);
  const again = reopen(next);
  expect(isBrown(again)).toBe(true);
  expect(bookOf(again)!.told.wash).toBeDefined();
  advance(again, 20);
  expect(isBrown(again)).toBe(false);
});

test('a first wash in January cannot call back the December letter or delay the April offer', () => {
  const t = begin('the-white-oar');
  advance(t, 22);
  expect(bookOf(t)!.told.scalesDry).toBe(21);
  expect(t.place('goldWasher', 97, 55)).toBeTruthy();
  advance(t, 30);
  expect(hasPaidGold(t)).toBe(true);
  expect(bookOf(t)!.told.scales).toBeUndefined();
  expect(bookOf(t)!.told.share).toBe(25);
});

test('pulling down the last home cannot turn an empty granary into four months of food', () => {
  const t = begin('the-white-oar');
  expect(t.setTrade('mediolanum', 'grain', { kind: 'buy', loads: 6 })).toBe('');
  expect(t.setTrade('mediolanum', 'fish', { kind: 'sell', loads: 0 })).toBe('');
  advance(t, 47);
  expect(count(t, 'fish')).toBe(30);
  expect(count(t, 'roof')).toBe(2950);
  for (const { kind, x, y } of [...t.state.blds])
    if (kind === 'plot' || kind === 'food' || kind === 'granary')
      expect(t.remove(tileAt(t, x, y))).toBe(true);
  advance(t, 48);
  expect(bookOf(t)!.result!.people).toBe(0);
  expect(bookOf(t)!.state).toBe('lost');
  expect(count(t, 'winter')).toBe(0);
});

test('each answer in the four towns has a later reminder', () => {
  for (const { moments } of BOOKS.filter(hasLocalGoals)) {
    for (const { id, choices } of moments)
      for (const choice of choices) {
        const answer = `${id}/${choice.id}`;
        expect(
          moments.some(({ when }) => when.chosen?.includes(answer)),
          answer,
        ).toBe(true);
      }
  }
});

test('a ferry counts for the island only while carts can cross', () => {
  const t = begin('the-island-cart');
  expect(count(t, 'road')).toBe(0);
  expect(buildCrossing(t, tileAt(t, 32, 33), tileAt(t, 28, 33), 'ferry')).toBeTruthy();
  advance(t, 2);
  expect(count(t, 'road')).toBe(1);
  const next = reopen(t);
  const ferry = next.state.freePlay!.crossings![0];
  expect(closeCrossing(next, ferry, true)).toBe(true);
  expect(count(next, 'road')).toBe(0);
  expect(next.undo()).toBe(true);
  expect(count(next, 'road')).toBe(1);
});

test('only settled homes with food from the island side and water from its well count', () => {
  const t = begin('the-island-cart');
  expect(buildCrossing(t, tileAt(t, 32, 33), tileAt(t, 28, 33), 'timberHigh')).toBeTruthy();
  advance(t, 6);
  expect(count(t, 'island')).toBe(0);
  expect(t.place('food', 26, 34)).toBeTruthy();
  const first = t.place('plot', 25, 31)!;
  expect(t.place('plot', 27, 31)).toBeTruthy();
  advance(t, 8);
  expect(count(t, 'island')).toBe(0);
  advance(t, 15);
  expect(count(t, 'island')).toBe(2);
  const next = reopen(t);
  const home = next.bld(first.id)!;
  home.got.food = 0;
  expect(count(next, 'island')).toBe(1);
  home.got.food = 1;
  home.at.water = next.buildingAt[tileAt(next, 42, 34)];
  expect(count(next, 'island')).toBe(1);
});

test('a copy and a town file can answer the wheel letter independently, once each', async () => {
  const t = begin('the-island-cart');
  advance(t, 2);
  expect(letterNow(t)?.id).toBe('wheel');
  const before = foodUnits(t);
  const copy = new Town(t.map, structuredClone(t.state));
  const name = scenarioSave('the-island-cart');
  const file = await packTowns({
    towns: [{ saves: [{ name, text: saveTown(t) }], pictures: [] }],
    marks: {},
  });
  const unpacked = await unpackTowns(file);
  if (typeof unpacked === 'string') throw Error(unpacked);
  const imported = loadTown(unpacked.towns[0].saves[0].text).town!;
  expect(isAt(name, imported)).toBe(true);
  expect(imported.answerLetter('wheels')).toBe(true);
  expect(imported.answerLetter('wheels')).toBe(false);
  expect(foodUnits(imported)).toBe(before - 3 * LOAD);
  expect(bookOf(imported)!.loan!.left).toBe(1050);
  expect(copy.answerLetter('step')).toBe(true);
  expect(foodUnits(copy)).toBe(before);
  expect(bookOf(copy)!.loan!.left).toBe(1200);
  expect(letterNow(t)?.id).toBe('wheel');
  advance(imported, 10);
  const january = reopen(imported);
  expect(bookOf(january)!.told.rims).toBe(8);
  expect(bookOf(january)!.told.shoe).toBeUndefined();
  expect(bookOf(january)!.loan!.left).toBe(1050);
});

test('a stray Calm or Stern setting in a scenario file cannot change the cost of the same town', () => {
  const t = begin('the-island-cart');
  for (const level of ['calm', 'stern']) {
    const save = JSON.parse(saveTown(t));
    Object.assign(save.state.freePlay, { level, levelRules: true });
    const next = loadTown(JSON.stringify(save)).town!;
    expect(levelRules(next)).toEqual(STEADY_RULES);
    expect(monthlyUpkeep(next)).toBe(monthlyUpkeep(t));
  }
});

test('the longer way over the ford works without a bridge or a ferry', () => {
  const t = begin('the-island-cart');
  const road = streetTo(t, [tileAt(t, 28, 33)]);
  expect(t.pave(road)).toBe(true);
  expect(count(t, 'road')).toBe(1);
  expect(t.state.freePlay!.crossings ?? []).toHaveLength(0);
  expect(t.undo()).toBe(true);
  expect(count(t, 'road')).toBe(0);
});

test('two opposite homes can share a stone, and a second slab does not count them twice', () => {
  const t = begin('the-doorstones');
  expect(freePlayTools(t)).toContain('quarry');
  // The eight old homes cannot staff the yard. Let the new families move in first.
  for (const [x, y] of [
    [19, 25],
    [21, 25],
    [19, 27],
    [21, 27],
    [23, 27],
    [29, 27],
  ])
    expect(t.place('plot', x, y)).toBeTruthy();
  const pair = [19, 20].map((x) => tileAt(t, x, 24));
  advance(t, 12);
  while (t.state.tick < 18 * MONTH && !paveWithStone(t, pair)) advance(t, t.month() + 1);
  expect(count(t, 'steps')).toBe(2);
  const next = reopen(t);
  expect(next.state.freePlay!.pit).toEqual(t.state.freePlay!.pit);
  expect(t.undo()).toBe(true);
  expect(count(t, 'steps')).toBe(0);
});

for (const [id, kind] of [
  ['two-hems', 'theatre'],
  ['the-doorstones', 'quarry'],
] as const)
  test(`a cart turned away at the ${kind} leaves no wood on the books`, () => {
    const t = begin(id);
    const store = t.state.blds.find((b) => b.kind === 'store')!;
    const place = t.state.blds.find((b) => b.kind === kind)!;
    const before = store.stock.wood!;
    store.stock.wood! -= 10;
    const cart = send(t, 'cart', store.id, [t.map.gate], { place: place.id, carry: 'wood', units: 10 });
    expect(cartArrives(t, cart)).toBe(false);
    expect(cart.units).toBe(10);
    expect(place.stock.wood).toBeUndefined();
    const next = reopen(t);
    expect(cartArrives(next, next.state.walkers.find((w) => w.id === cart.id)!)).toBe(true);
    expect(next.bld(store.id)!.stock.wood).toBe(before);
  });

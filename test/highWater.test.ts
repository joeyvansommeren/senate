import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { scenarioOf } from '../src/data/scenarios';
import file from '../src/data/scenarios/her-line.yaml';
import { readScenario } from '../src/data/scenarios/read';
import { SCENARIO_GATES } from '../src/data/text/cards';
import { BUILDING_NAMES } from '../src/data/text/rules';
import { BAR, LENS_NAMES, ORDERS, PAGE_NAMES, TRADE, WORKPLACE } from '../src/data/text/ui';
import { MONTH } from '../src/data/year';
import { lowTiles, riverDepth } from '../src/sim/flood';
import { tileAt } from '../src/sim/ground';
import { grainAtRisk, WATER_MEASURES } from '../src/sim/highWater';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, letterNow, scenarioGoals, scenarioReport } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { availableAt, has, orderOf } from '../src/sim/stores';
import { guide } from '../src/sim/story';
import type { Town } from '../src/sim/town';
import { weatherCardAt } from '../src/ui/cardSays';
import { safetySign } from '../src/view/plans';
import { GOODS_BOOK, TownLaw } from './law';
import { measurePace } from './players/localPace';
import { localReader } from './players/localReader';
import { LOCAL_PLANS } from './players/localStories';
import type { ScenarioPlan } from './players/scenario';
import { varied } from './players/starts';
import { LOCAL_COUNT } from './scenarioLaw';
import { RIVER_LAW } from './weatherLaw';

const story = scenarioOf('her-line');
const [hill, bank, idle] = LOCAL_PLANS[story.id];
const first = 8.5 * MONTH;
const second = 20.5 * MONTH;

function open(start = 0) {
  const { town } = buildScenario(story);
  varied(town, start);
  while (town.state.freePlay!.card >= 0) town.nextCard();
  return town;
}

function go(t: Town, tick: number, plan: ScenarioPlan, law?: TownLaw) {
  while (t.state.tick < tick) {
    const letter = letterNow(t);
    if (letter) expect(t.answerLetter(plan.answers[letter.id] ?? letter.choices.at(-1)?.id)).toBe(true);
    if (t.state.tick % MONTH === 0) plan.act?.(t);
    t.step();
    if (law) {
      const wrong = law.check(t.state.tick % 60 === 0);
      if (wrong.length) throw Error(`Tick ${t.state.tick}: ${wrong.join(', ')}`);
    }
  }
}

test('the two winters need a March start at Pisae and time for both bills', () => {
  const wrong = (change: object) => readScenario({ ...(file as object), ...change }).problems.join();
  expect(wrong({})).toBe('');
  expect(wrong({ map: 'comum' })).toContain('Pisae');
  expect(wrong({ starts: 'June 24 BCE' })).toContain('March');
  expect(wrong({ ends: 'December 23 BCE' })).toContain('second November');
  expect(wrong({ features: [] })).toContain('Add flood');
});

test('the first November spoils one load, the second takes only loose grain, and both give notice', () => {
  const t = open();
  const law = new TownLaw(t, [GOODS_BOOK, RIVER_LAW, LOCAL_COUNT]);
  const low = t.state.blds.find((b) => b.kind === 'granary')!;
  for (const tick of [first, second]) {
    go(t, tick - 1, idle, law);
    const loose = availableAt(t, low, 'grain');
    expect(loose).toBeGreaterThan(LOAD);
    const stock = has(low, 'grain');
    const atRisk = grainAtRisk(t, low, t.state.freePlay!.flood!.last!);
    expect(atRisk).toBe(tick === first ? LOAD : loose);
    go(t, tick, idle, law);
    expect(stock - has(low, 'grain')).toBe(atRisk);
    go(t, tick + MONTH / 4, idle, law);
    expect(riverDepth(t)).toBe(tick === first ? 0.4 : 1);
  }
  go(t, story.months * MONTH, idle, law);
  expect(scenarioReport(t)?.isWon).toBe(false);
  expect(bookOf(t)!.told).toMatchObject({ sacks: 4, name: 17 });
  const signs = t.state.freePlay!.wall.filter((n) => n.key === 'riverRises');
  expect(signs[0].text).toContain('November');
  expect(signs[1].text).toContain('bottom step');
  expect(t.state.freePlay!.wall.filter((n) => n.key === 'beds')).toHaveLength(2);
});

test('the boatman at the gate signs his own letters and remembers Vara', () => {
  const t = open();
  go(t, 9 * MONTH, idle);
  const letter = letterNow(t)!;
  expect(letter.from.name).toBe('Labeo');
  expect(SCENARIO_GATES[story.id].who).toContain(letter.from.name);
  expect(letter.says).toContain('Vara');
  expect(story.won.thanks.who).toContain(letter.from.name);
});

test('the August letter names the map, order and deadline even in an unfinished town', () => {
  const t = open();
  go(t, 17 * MONTH, idle);
  const letter = letterNow(t)!;
  expect(letter.id).toBe('name');
  expect(second - t.state.tick).toBeGreaterThanOrEqual(3 * MONTH);
  expect(letter.says).toContain(LENS_NAMES.safety);
  expect(letter.says).toContain(ORDERS.kinds.clears);
  expect(letter.says).toContain('middle of November');
  expect(letter.says).toContain('8 free hands');
  expect(letter.says.split(/\s+/).length).toBeLessThanOrEqual(55);
});

test('Fire risk marks occupied low ground, including a roof with only one low corner', () => {
  const t = open();
  const waves = () => t.state.blds.filter((b) => safetySign(t, b) === 'lowGround');
  expect(waves().map(({ x, y }) => [x, y])).toEqual([
    [37, 28],
    [37, 30],
    [37, 24],
  ]);
  go(t, 17 * MONTH, bank);
  expect(waves().filter((b) => b.kind === 'plot')).toHaveLength(6);
  expect(waves().filter((b) => b.kind === 'granary')).toHaveLength(1);
  go(t, 22 * MONTH, bank);
  expect(waves()).toHaveLength(0);
});

test('after the count the bank no longer warns of another November', () => {
  const t = open();
  const tile = [...lowTiles(t)][0];
  expect(weatherCardAt(t, 'ground', tile)).toBe('river');
  go(t, 27 * MONTH, idle);
  expect(weatherCardAt(t, 'ground', tile)).toBeUndefined();
});

test('the boatman can clear the last two homes on the bank, or their beds must dry', () => {
  const t = open();
  go(t, second - 1, bank);
  expect(WATER_MEASURES.lowDoors({ t })).toBe(6);
  expect(WATER_MEASURES.handsShort({ t })).toBe(0);
  go(t, second, bank);
  const lent = { ...bank, answers: { ...bank.answers, boat: 'lend' } };
  const other = open();
  go(other, second - 1, lent);
  expect(WATER_MEASURES.handsShort({ t: other })).toBe(9);
  go(other, second, lent);
  const settled = (town: Town) => scenarioGoals(town).find((goal) => goal.id === 'doors')!.now;
  expect(settled(t)).toBe(10);
  expect(settled(other)).toBe(8);
  expect(other.state.blds.filter((b) => b.kind === 'plot' && b.live)).toHaveLength(10);
  go(t, 22 * MONTH, bank);
  const beds = t.state.freePlay!.wall.filter((n) => n.key === 'beds');
  expect(beds.at(-1)?.text).toContain('rowed a bed');
  go(other, 25 * MONTH, lent);
  expect(settled(other)).toBe(10);
});

test('the river guide follows one dry store through building, orders, Pause and a broken road', () => {
  const t = open();
  expect(guide(t)?.tool).toBe('granary');
  const high = t.place('granary', 56, 42)!;
  expect(guide(t)?.tool).toBeUndefined();
  expect(guide(t)?.place).toBe(tileAt(t, high.x, high.y));
  go(t, MONTH, idle);
  expect(guide(t)?.task).toContain(ORDERS.kinds.fetches);
  expect(guide(t)?.task).toContain(ORDERS.upTo);
  t.setOrder(high.id, 'grain', { kind: 'fetches', loads: 12 });
  expect(guide(t)?.task).not.toContain(ORDERS.kinds.fetches);
  t.pause(high.id, true);
  expect(guide(t)?.task).toContain(WORKPLACE.goOn);
  t.undo();
  expect(t.remove(tileAt(t, 59, 41))).toBe(true);
  expect(guide(t)?.tool).toBe('street');
  t.undo();
  expect(guide(t)?.tool).not.toBe('street');
});

test('both measured plans wait for the Grain buttons before ordering carts', () => {
  for (const [plan, month] of [
    [hill, 0],
    [bank, 5],
  ] as const) {
    const t = open();
    go(t, month * MONTH + 1, plan);
    const high = t.listOf('granary', ['granary'])[1];
    expect(high.site).toBeGreaterThan(0);
    expect(orderOf(high, 'grain').kind).toBe('takes');
    go(t, (month + 1) * MONTH + 1, plan);
    expect(high.site).toBe(0);
    expect(orderOf(high, 'grain').kind).toBe('fetches');
  }
});

test('an unfinished street still gets the August instructions, even while a family settles', () => {
  const t = open();
  go(t, 17 * MONTH, bank);
  expect(t.remove(tileAt(t, 42, 31))).toBe(true);
  expect(t.place('plot', 42, 31)).toBeTruthy();
  expect(guide(t)?.task).toContain(ORDERS.kinds.clears);
  go(t, second, bank);
  expect(guide(t)?.say).not.toContain('Put a Well');
  expect(guide(t)?.task).not.toContain(ORDERS.kinds.clears);
});

test('the first street uses the House plot tool and Missing plan by name', () => {
  const t = open();
  go(t, 3 * MONTH, localReader(story.id));
  expect(guide(t)?.tool).toBe('plot');
  expect(guide(t)?.task).toContain(`${BUILDING_NAMES.plot}.`);
  expect(guide(t)?.say).toContain(LENS_NAMES.missing);
});

test('the river guide offers grain when the farm missed the harvest and the carts have too little to fetch', () => {
  const t = open();
  t.pause(t.state.blds.find((b) => b.kind === 'farm')!.id, true);
  const plan = { ...bank, answers: { ...bank.answers, sacks: 'sell' } };
  go(t, 15 * MONTH, plan);
  expect(WATER_MEASURES.dryGrain({ t })).toBeLessThan(5);
  expect(guide(t)?.task).toContain(TRADE.buyFrom('Pisae'));
  expect(t.setTrade('pisae', 'grain', { kind: 'buy', loads: 14 })).toBe('');
  go(t, story.months * MONTH, plan);
  expect(scenarioReport(t)?.isWon).toBe(true);
});

test('the river guide names the trade switches and stops once the order is in', () => {
  const t = open();
  go(t, 12 * MONTH, bank);
  expect(guide(t)?.say).toContain(PAGE_NAMES.goods);
  expect(guide(t)?.task).toContain(TRADE.buyFrom('Pisae'));
  expect(guide(t)?.task).toContain(TRADE.under);
  expect(t.setTrade('cortona', 'grain', { kind: 'sell', loads: 10 })).toBe('');
  expect(guide(t)?.task).toContain(TRADE.sellTo('Cortona'));
  t.setTrade('cortona', 'grain', { kind: 'none', loads: 0 });
  t.setTrade('pisae', 'grain', { kind: 'buy', loads: 14 });
  expect(guide(t)?.task).not.toContain(TRADE.buyFrom('Pisae'));
});

test('the river guide can clear six homes by hand and stops asking after the rise', () => {
  const t = open();
  const lent = { ...bank, answers: { ...bank.answers, boat: 'lend' } };
  go(t, 17 * MONTH, lent);
  expect(guide(t)?.task).toContain(ORDERS.kinds.clears);
  go(t, 19 * MONTH, lent);
  const house = t.state.blds.find((b) => b.kind === 'family')!;
  expect(guide(t)?.task).toContain('Your house');
  expect(guide(t)?.task).toContain(WORKPLACE.pause);
  expect(guide(t)?.say).toContain('9');
  expect(guide(t)?.place).toBe(tileAt(t, house.x, house.y));
  t.pause(house.id, true);
  expect(WATER_MEASURES.handsShort({ t })).toBe(0);
  expect(guide(t)?.task).not.toContain(WORKPLACE.pause);
  go(t, second, lent);
  expect(guide(t)?.task).toContain(WORKPLACE.goOn);
  t.pause(house.id, false);
  expect(guide(t)?.task).not.toMatch(/Pause|Clears out|Go on/);
  expect(scenarioGoals(t).find((goal) => goal.id === 'doors')!.now).toBe(10);
  go(t, story.months * MONTH, lent);
  expect(scenarioReport(t)?.isWon).toBe(true);
});

test('the river guide warns when a new home cannot settle by the last day', () => {
  const t = open();
  go(t, 25 * MONTH, bank);
  expect(t.remove(tileAt(t, 37, 28))).toBe(true);
  expect(guide(t)?.task).toContain(BAR.undo);
  expect(guide(t)?.tool).toBeUndefined();
  const copy = loadTown(saveTown(t)).town!;
  expect(guide(copy)?.task).not.toContain(BAR.undo);
  expect(guide(copy)?.say).toContain('too late');
  expect(copy.place('plot', 37, 28)).toBeTruthy();
  expect(guide(copy)?.say).toContain('too late');
  t.undo();
  expect(guide(t)?.counts).toBe(true);
});

test('only working dry stores count, even while the offer to count is open', () => {
  const t = open();
  go(t, 24 * MONTH, hill);
  const high = t.state.blds.find((b) => b.kind === 'granary' && b.x === 56)!;
  expect(WATER_MEASURES.lowDoors({ t })).toBe(2);
  expect(WATER_MEASURES.dryGrain({ t })).toBeGreaterThanOrEqual(10);
  expect(grainAtRisk(t, high, 18)).toBe(0);
  t.pause(high.id, true);
  expect(WATER_MEASURES.dryGrain({ t })).toBe(0);
  expect(t.countNow()).toBe(false);
  t.undo(); // An order changes no tiles. Check the granary itself.
  expect(high.paused).toBe(false);
  expect(WATER_MEASURES.dryGrain({ t })).toBeGreaterThanOrEqual(10);
  expect(t.countNow()).toBe(true);
});

test('Undo cannot hide grain or beds through the rise, but later orders still undo', () => {
  const t = open();
  go(t, second - 1, idle);
  const store = t.listOf('granary', ['granary'])[0];
  const home = t.listOf('plot', ['plot'])[0];
  const shop = t.listOf('food', ['food'])[0];
  expect(has(store, 'grain')).toBeGreaterThan(LOAD);
  t.beginStroke();
  expect(t.remove(tileAt(t, store.x, store.y))).toBe(true);
  expect(t.remove(tileAt(t, home.x, home.y))).toBe(true);
  t.endStroke();
  t.pause(shop.id, true);
  go(t, second, idle);
  t.undo();
  expect(shop.paused).toBe(false);
  t.undo();
  expect(t.bld(store.id)).toBeUndefined();
  expect(t.bld(home.id)).toBeUndefined();
});

test('a low home cannot sit out the repair bill in Undo', () => {
  const t = open();
  go(t, 21 * MONTH, bank);
  const home = t.listOf('plot', ['plot'])[0];
  expect(t.remove(tileAt(t, home.x, home.y))).toBe(true);
  go(t, 21 * MONTH + 20, bank);
  expect(t.state.freePlay!.flood!.paid).toBeGreaterThan(0);
  t.undo();
  expect(t.bld(home.id)).toBeUndefined();
});

test('reopening at both water lines and between winters leaves the same last page and town', () => {
  const original = open(7);
  let copy = open(7);
  const law = new TownLaw(copy, [GOODS_BOOK, RIVER_LAW, LOCAL_COUNT]);
  for (const tick of [first - 1, first, 12 * MONTH + 71, second - 1, second, 22 * MONTH]) {
    go(copy, tick, bank, law);
    const loaded = loadTown(saveTown(copy));
    if (!loaded.town) throw Error(loaded.problem);
    copy = loaded.town;
    law.goesOn(copy);
  }
  go(copy, story.months * MONTH, bank, law);
  go(original, story.months * MONTH, bank);
  expect(scenarioReport(copy)?.isWon).toBe(true);
  expect(scenarioReport(copy)).toEqual(scenarioReport(original));
  expect(saveTown(copy) === saveTown(original)).toBe(true);
});

test('a stray bill cannot skip the second rise or give an older letter a flood', () => {
  const t = open();
  go(t, 14 * MONTH, bank);
  const bad = JSON.parse(saveTown(t));
  bad.state.freePlay.flood = { last: 18, paid: 99 };
  const copy = loadTown(JSON.stringify(bad)).town!;
  expect(copy.state.freePlay!.flood).toEqual({ last: 6, paid: 0 });
  const old = JSON.parse(saveTown(buildScenario(scenarioOf('the-island-cart')).town));
  old.state.freePlay.flood = { last: 6, paid: 0 };
  expect(loadTown(JSON.stringify(old)).town!.state.freePlay!.flood).toBeUndefined();
});

test('both streets and the guide reach an early count without a long wait', () => {
  for (const plan of [hill, bank, localReader(story.id), idle]) {
    const run = measurePace(story.id, plan, 15);
    expect(run.report?.isWon).toBe(!!plan.wins);
    expect(run.gap).toBeLessThanOrEqual(5);
    expect(run.letters).toEqual([4, 9, 13, 17, 21]);
    if (!plan.wins) continue;
    expect(run.end).toBeLessThan(story.months);
    expect(bookOf(run.town)!.hungryMonths).toBe(0);
  }
});

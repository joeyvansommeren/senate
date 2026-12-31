import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { BOOKS, hasLocalGoals, scenarioOf } from '../src/data/scenarios';
import { readScenario } from '../src/data/scenarios/read';
import oar from '../src/data/scenarios/the-white-oar.yaml';
import { MONTH } from '../src/data/year';
import { closeCrossing } from '../src/sim/crossings';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, letterNow, missedMeal, scenarioReport } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { guide } from '../src/sim/story';
import type { Town } from '../src/sim/town';
import { localReader } from './players/localReader';
import { playScenario } from './players/scenario';

function readyLake() {
  const { town } = buildScenario(scenarioOf('the-white-oar'));
  while (town.state.freePlay!.card >= 0) town.nextCard();
  bookOf(town)!.sent.fish = 30 * LOAD;
  town.state.money = 5000;
  town.step();
  return town;
}

function tick(t: Town, ticks: number) {
  for (let i = 0; i < ticks; i++) t.step();
}

test('three quiet months survive a save, but a letter must be answered before the count', () => {
  const lake = readyLake();
  tick(lake, 2 * MONTH);
  expect(lake.countNow()).toBe(false);
  const t = loadTown(saveTown(lake)).town!;
  tick(t, MONTH - 1);
  expect(letterNow(t)?.id).toBe('beam');
  expect(t.countNow()).toBe(false);
  expect(t.answerLetter('keep')).toBe(true);
  expect(t.countNow()).toBe(false);
  t.step();
  expect(guide(t)?.counts).toBe(true);
  expect(t.countNow()).toBe(true);
  expect(t.countNow()).toBe(false);
  const result = scenarioReport(t);
  expect(result?.isWon).toBe(true);
  expect(bookOf(t)!.result?.months).toBe(3);
  const after = loadTown(saveTown(t)).town!;
  tick(after, 5 * MONTH);
  expect(scenarioReport(after)).toEqual(result);
  expect(letterNow(after)).toBeNull();
});

test('the count checks the chest again, and a shortfall restarts the quiet months', () => {
  const t = readyLake();
  tick(t, 3 * MONTH - 1);
  expect(t.answerLetter('keep')).toBe(true);
  t.step();
  expect(guide(t)?.counts).toBe(true);
  t.state.money = 2949;
  expect(guide(t)?.counts).not.toBe(true);
  expect(t.countNow()).toBe(false);
  tick(t, 20);
  t.state.money = 5000;
  tick(t, 2 * MONTH);
  expect(t.countNow()).toBe(false);
  tick(t, MONTH + 20);
  expect(t.countNow()).toBe(true);
});

test('a buyer cannot escape the bill for the beam by asking for an early count', () => {
  const t = readyLake();
  tick(t, 3 * MONTH - 1);
  expect(t.answerLetter('sell')).toBe(true);
  tick(t, MONTH);
  expect(guide(t)?.counts).not.toBe(true);
  expect(t.countNow()).toBe(false);
});

test('a missed meal restarts the three months even when the agreement still holds', () => {
  const t = readyLake();
  tick(t, 2 * MONTH);
  const home = t.state.blds.find((b) => b.kind === 'plot')!;
  missedMeal(t, home);
  expect(bookOf(t)!.hungryMonths).toBe(1);
  tick(t, MONTH - 1);
  expect(t.answerLetter('keep')).toBe(true);
  tick(t, MONTH);
  expect(t.countNow()).toBe(false);
  tick(t, MONTH + 20);
  expect(t.countNow()).toBe(true);
});

test('the guide never promises an early count when the last day comes first', () => {
  const t = readyLake();
  const book = bookOf(t)!;
  t.state.tick = (book.ends - 2) * MONTH;
  book.readySince = t.state.tick;
  expect(guide(t)?.say).toContain('Months until the count, 2');
});

test('a broken start of the quiet months does not spoil a save or grant an early count', () => {
  const t = readyLake();
  for (const bad of [-1, 0.5, t.state.tick + 1]) {
    bookOf(t)!.readySince = bad;
    const loaded = loadTown(saveTown(t)).town!;
    expect(bookOf(loaded)).not.toHaveProperty('readySince');
    expect(loaded.countNow()).toBe(false);
  }
});

test('no story offers an early count on the opening day', () => {
  for (const def of BOOKS) {
    const { town } = buildScenario(def);
    expect(town.countNow()).toBe(false);
    expect(guide(town)?.counts).not.toBe(true);
    expect(bookOf(town)).not.toHaveProperty('readySince');
  }
});

test('a count needs several quiet months before a fixed last day', () => {
  for (const patch of [{ 'early count': 1 }, { 'early count': 48 }, { counts: undefined }, { after: 2 }]) {
    const file = readScenario({ ...(oar as object), ...patch });
    expect(file.problems.join()).toContain('early count');
  }
});

test('closing the bridge after a save withdraws the offer and Undo restores it while paused', () => {
  const def = scenarioOf('the-island-cart');
  let tried = false;
  const run = playScenario(def, localReader(def.id), 0, undefined, (town) => {
    if (tried || !guide(town)?.counts) return;
    tried = true;
    const t = loadTown(saveTown(town)).town!;
    const bridge = t.state.freePlay!.crossings![0];
    expect(closeCrossing(t, bridge, true)).toBe(true);
    expect(guide(t)?.counts).not.toBe(true);
    expect(t.countNow()).toBe(false);
    expect(t.undo()).toBe(true);
    expect(t.countNow()).toBe(true);
    expect(scenarioReport(t)?.isWon).toBe(true);
    expect(bookOf(t)!.goals.clean).toBe('done');
    expect(scenarioReport(town)).toBeNull();
  });
  expect(tried).toBe(true);
  expect(run.report?.isWon).toBe(true);
  expect(run.town.month()).toBe(def.months);
});

test('no local letter is due in the first two months or beyond the last day', () => {
  for (const def of BOOKS.filter(hasLocalGoals)) {
    for (const { id, from, when } of def.moments) {
      if (!from) continue;
      expect(when.from ?? 0, id).toBeGreaterThanOrEqual(2);
      expect(when.from ?? 0, id).toBeLessThan(def.months);
    }
  }
});

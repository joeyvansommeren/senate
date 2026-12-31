import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { scenarioOf } from '../src/data/scenarios';
import { LETTER } from '../src/data/text/scenario';
import { MONTH } from '../src/data/year';
import { freeNoticeNow } from '../src/sim/freePlay';
import { loadTown, saveTown } from '../src/sim/save';
import {
  bookOf,
  countFoodSent,
  letterNow,
  scenarioGoals,
  scenarioGuide,
  scenarioReport,
} from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { wall } from '../src/sim/story';
import type { Town } from '../src/sim/town';

const start = (id = 'bread-for-rome') => {
  const { town } = buildScenario(scenarioOf(id));
  town.state.freePlay!.card = -1;
  return town;
};
const book = (town: Town) => bookOf(town)!;

test('the potters wait for families once their plots stand', () => {
  const town = start('bottom-of-a-bowl');
  expect(town.place('kiln', 4, 25)).toBeTruthy();
  expect(scenarioGuide(town)?.tool).toBe('plot');
  expect(town.place('plot', 21, 30)).toBeTruthy();
  expect(town.place('plot', 23, 30)).toBeTruthy();
  expect(scenarioGuide(town)?.tool).toBeUndefined();
  expect(scenarioGuide(town)?.task).toContain('12 homes settle');
});
const win = (town: Town) => {
  const story = book(town);
  story.ends = town.month();
  story.sent.grain = 55 * LOAD;
  for (let i = 0; i < 20; i++) town.step();
  expect(story.state).toBe('won');
  return scenarioReport(town)!;
};

test('the brothers give the earlier of the two dates', () => {
  for (const [ends, date] of [
    [60, '1 March 22 BCE'],
    [72, '1 September 22 BCE'],
  ] as const) {
    const town = start('creditor');
    book(town).ends = ends;
    book(town).letter = 'sold';
    expect(letterNow(town)!.says).toContain(date);
    expect(town.answerLetter()).toBe(true);
    expect(book(town).ends).toBe(Math.min(ends, 66));
  }
});

test('the last page keeps the count and the account when the player goes on trading', () => {
  const town = start();
  const report = win(town);
  const goals = scenarioGoals(town);
  countFoodSent(town, 'fish', 45 * LOAD);
  expect(book(town).sent).toEqual({ grain: 55 * LOAD });
  town.state.money += 1000;
  town.state.tick += MONTH;
  const again = loadTown(saveTown(town)).town!;
  expect(scenarioReport(again)).toEqual(report);
  expect(scenarioGoals(again)).toEqual(goals);
});

test('Cominius offers to strike out a thousand only when that much is left', () => {
  for (const left of [500, 999, 1000]) {
    const town = start('creditor');
    const story = book(town);
    story.loan!.left = left;
    story.told = { list: 39, door: 12, half: 25, late: 40 };
    town.state.tick = 44 * MONTH;
    town.step();
    expect(story.letter).toBe(left === 1000 ? 'offer' : null);
  }
});

test('the last page tells me what I owe', () => {
  const town = start('creditor');
  book(town).ends = 0;
  book(town).loan!.left = 1500;
  town.step();
  expect(scenarioReport(town)?.say).toContain('On the last day you still owed 1,500 coins.');
});

test('the food warning names the partner who sells grain here', () => {
  for (const [id, partner] of [
    ['bread-for-rome', 'Cortona'],
    ['creditor', 'Pisae'],
  ]) {
    const town = start(id);
    for (const b of town.state.blds) b.stock = {};
    expect(freeNoticeNow(town, { key: 'foodFirst', kind: 'important', tick: 0, text: '' })).toContain(
      `${partner} sells grain`,
    );
  }
});

test('the first task asks for the grain switch until the first load is sold', () => {
  const town = start();
  const first = scenarioGuide(town)!;
  expect(first.task).toContain('Ledger');
  expect(first.task).toContain('Sell to Pisae');
  expect(first.task).toContain('Grain');
  expect(first.tool).toBeUndefined();
  book(town).letter = 'night';
  expect(town.answerLetter('half')).toBe(true);
  expect(scenarioGuide(town)?.id).toBe(first.id);
  countFoodSent(town, 'grain', LOAD - 1);
  expect(scenarioGuide(town)?.id).toBe(first.id);
  countFoodSent(town, 'grain', 1);
  expect(scenarioGuide(town)?.id).not.toBe(first.id);
});

test('a welcome needs plots, and the last page waits for the families to live here', () => {
  const town = start();
  book(town).letter = 'walkers';
  const come = letterNow(town)!.choices.find(({ id }) => id === 'come')!;
  expect(LETTER.families(come.does.families!)).toContain('6 plots');
  expect(town.answerLetter('come')).toBe(true);
  expect([...wall(town), ...town.state.freePlay!.queue].some((line) => line.text.includes('plots'))).toBe(
    true,
  );
  expect(book(town).coming).toBe(6);
  expect(win(loadTown(saveTown(town)).town!).you).not.toContain('families');
  const sites = [
    [49, 36],
    [53, 36],
    [49, 31],
    [47, 31],
    [58, 31],
    [60, 31],
  ];
  for (const [x, y] of sites) expect(town.place('plot', x, y), `${x},${y}`).not.toBeNull();
  for (let i = 0; i < 20; i++) town.step();
  expect(win(loadTown(saveTown(town)).town!).you).not.toContain('families');
  const loaded = loadTown(saveTown(town)).town!;
  for (let i = 0; i < MONTH; i++) loaded.step();
  expect(win(loaded).you).toContain('families');
});

test('food can leave by road from the first task to the last word', () => {
  const town = start();
  const def = scenarioOf('bread-for-rome');
  expect(JSON.stringify([def.line, def.guide, def.moments, def.won])).not.toMatch(
    /barge|quay|down the river|on the river/i,
  );
  const end = win(town);
  expect(end.say).toContain('55');
});

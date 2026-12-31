import { expect, test } from 'bun:test';
import { POET } from '../src/data/episodes/five';
import { RETURN } from '../src/data/episodes/four';
import { LOAD } from '../src/data/goods';
import { scenarioOf } from '../src/data/scenarios';
import { STORY_EVERY } from '../src/data/story';
import { MONTH_NAMES } from '../src/data/text';
import { PROGRAMME } from '../src/data/text/theatre';
import { MONTH } from '../src/data/year';
import { foodUnits } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { poetRoom } from '../src/sim/poet';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, letterNow, scenarioGoals, scenarioReport } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { setShow, showToday } from '../src/sim/shows';
import { guide } from '../src/sim/story';
import { theatreOf } from '../src/sim/theatre';
import type { Town } from '../src/sim/town';
import { isAt, scenarioSave } from '../src/ui/saveNames';
import { firstDay } from '../src/ui/scenarioStart';
import { packTowns, unpackTowns } from '../src/ui/townFile';
import { POET_PLANS } from './players/poet';
import { PLANS, playScenario } from './players/scenario';
import { varied } from './players/starts';

const def = scenarioOf(POET);
const count = def.months * MONTH;

function start() {
  const t = varied(buildScenario(def).town, 1);
  while (t.state.freePlay!.card >= 0) t.nextCard();
  return t;
}

function until(t: Town, tick: number) {
  while (t.state.tick < tick) {
    const page = letterNow(t);
    if (page) expect(t.answerLetter(page.choices.at(-1)?.id)).toBe(true);
    t.step();
    t.news.length = 0;
  }
}

function reopen(t: Town) {
  const text = saveTown(t);
  const copy = loadTown(text).town!;
  expect(saveTown(copy) === text).toBe(true);
  return copy;
}

test('a town file and the original answer Maro independently, once each', async () => {
  const t = start();
  for (const order of POET_PLANS[1].orders!) expect(t.setTrade(...order)).toBe('');
  POET_PLANS[1].act!(t);
  until(t, 15 * MONTH);
  expect(letterNow(t)?.id).toBe('supper');
  expect(guide(t)).toBeNull();
  const name = scenarioSave(POET);
  const file = await packTowns({
    towns: [{ saves: [{ name, text: saveTown(t) }], pictures: [] }],
    marks: {},
  });
  const unpacked = await unpackTowns(file);
  if (typeof unpacked === 'string') throw Error(unpacked);
  const copy = loadTown(unpacked.towns[0].saves[0].text).town!;
  expect(isAt(name, copy)).toBe(true);
  expect(saveTown(copy) === saveTown(t)).toBe(true);
  const coins = t.state.money;
  const food = foodUnits(t);
  expect(copy.answerLetter('feed')).toBe(true);
  expect(copy.answerLetter('feed')).toBe(false);
  expect(foodUnits(copy)).toBe(food - 3 * LOAD);
  expect(copy.state.money).toBe(coins);
  expect(t.answerLetter('pay')).toBe(true);
  expect(t.answerLetter('pay')).toBe(false);
  expect(t.state.money).toBe(coins - 90);
  expect(foodUnits(t)).toBe(food);
  for (const town of [t, copy]) {
    until(town, count);
    expect(scenarioReport(reopen(town))?.isWon).toBe(true);
  }
});

test('an old copy of an answered letter cannot pay the same roofers’ offer again', () => {
  const t = start();
  until(t, 3 * MONTH);
  const copy = reopen(t);
  const before = copy.state.money;
  expect(copy.answerLetter('carry')).toBe(true);
  expect(copy.state.money).toBe(before + 120);
  const book = bookOf(copy)!;
  book.letter = 'yard';
  delete book.told.yard;
  const again = loadTown(saveTown(copy)).town!;
  expect(again.answerLetter('carry')).toBe(false);
  expect(again.state.money).toBe(before + 120);
  expect(t.answerLetter('carry')).toBe(true);
  t.step();
  again.step();
  expect(letterNow(again)).toBeNull();
  expect(again.state.money).toBe(t.state.money);
  expect(bookOf(again)?.answers).toEqual(['yard/carry']);
});

test('a walk ending on the first street tile is not a visit to the house', () => {
  const t = start();
  POET_PLANS[1].act!(t);
  until(t, 10 * MONTH);
  const visit = bookOf(t)!.poet!;
  const walk = visit.walk!;
  walk.way.length = 2;
  walk.carts = 1;
  visit.arrived = walk.began + STORY_EVERY;
  const saved = loadTown(saveTown(t)).town!;
  expect(bookOf(saved)!.poet!.arrived).toBeUndefined();
  expect(bookOf(saved)!.poet!.reading).toBeUndefined();
  until(saved, 12 * MONTH);
  expect(bookOf(saved)!.poet!.arrived).toBeGreaterThan(10 * MONTH);
});

test('a street without a river count supplies only its own answer, and an impossible count supplies neither', () => {
  const { town: street, report } = playScenario(
    scenarioOf(RETURN),
    PLANS[RETURN].find((p) => p.name === 'corners')!,
  );
  expect(report?.isWon).toBe(true);
  const disk = {
    readSave: (name: string) => {
      expect(name).toBe(scenarioSave(RETURN));
      return reopen(street);
    },
    isSameGame: () => false,
  };
  const t = firstDay(def, disk);
  expect(bookOf(t)!.poet).toEqual({ cups: 'yard', sold: 0 });
  while (t.state.freePlay!.card >= 0) t.nextCard();
  until(t, 11 * MONTH);
  expect(letterNow(t)?.says).toContain('A potter brought me a cup');
  expect(letterNow(t)?.says).toContain('string');
  const book = bookOf(street)!;
  book.answers.push('cups/home');
  expect(bookOf(firstDay(def, disk))!.poet).toEqual({ sold: 0 });
  book.answers.pop();
  book.result!.months = book.told.cups;
  expect(bookOf(firstDay(def, disk))!.poet).toEqual({ sold: 0 });
});

test('the first guide names Remove and lets the builders finish the fountain', () => {
  const t = start();
  const opening = guide(t)!;
  expect(opening.say + opening.task).toContain('Remove');
  expect(t.place('kiln', 3, 20)).toBeTruthy();
  expect(guide(t)?.tool).toBe('remove');
  expect(guide(t)?.place).toBe(tileAt(t, 15, 25));
  expect(t.undo()).toBe(true);
  expect(t.remove(tileAt(t, 15, 25))).toBe(true);
  expect(guide(t)?.tool).toBe('fountain');
  expect(guide(t)?.say).not.toContain('I saw');
  expect(t.place('fountain', 25, 25)).toBeDefined();
  expect(guide(t)?.tool).toBeUndefined();
  expect(guide(t)?.say).toContain('builders');
  until(t, MONTH);
  expect(guide(t)?.tool).toBe('kiln');
});

test('a replaced plot needs a family and a road, not another plot', () => {
  const t = start();
  expect(t.remove(tileAt(t, 30, 22))).toBe(true);
  expect(guide(t)?.tool).toBe('plot');
  expect(t.place('well', 31, 23)).toBeTruthy();
  expect(guide(t)?.tool).toBe('remove');
  expect(t.undo()).toBe(true);
  expect(t.place('plot', 30, 22)).toBeDefined();
  expect(guide(t)?.tool).toBeUndefined();
  expect(guide(t)?.say).toContain('family');
  expect(t.remove(tileAt(t, 29, 24))).toBe(true);
  expect(t.remove(tileAt(t, 31, 25))).toBe(true);
  expect(guide(t)?.tool).toBe('street');
});

test('the Theatre guide points to an available reading when December is locked', () => {
  const t = start();
  for (const order of POET_PLANS[1].orders!) expect(t.setTrade(...order)).toBe('');
  until(t, 8 * MONTH + 37);
  expect(t.pave([14, 15, 16, 17, 18].map((x) => tileAt(t, x, 29)))).toBe(true);
  expect(t.remove(tileAt(t, 17, 24))).toBe(true);
  expect(setShow(t, 12, 'reading')).toBeTruthy();
  const advice = guide(t)!;
  expect(advice.task).not.toContain('Dec');
  expect(advice.task).toContain(PROGRAMME.names.reading);
  const day = showToday(t)!.days.find((d) => advice.task.includes(MONTH_NAMES[d.month - 1].slice(0, 3)))!;
  expect(day.booked).toBe(false);
  expect(setShow(t, day.month, 'reading')).toBe('');
  expect(guide(t)?.task).not.toBe(advice.task);
});

test('the guide waits for a new stage, then opens the right trade row and accepts placed orders', () => {
  const t = start();
  POET_PLANS[1].act!(t);
  expect(guide(t)?.good).toBe('pottery');
  for (const order of POET_PLANS[1].orders!) expect(t.setTrade(...order)).toBe('');
  expect(guide(t)?.task).not.toContain('Keep at home');
  const hall = theatreOf(t)!;
  expect(t.remove(tileAt(t, hall.x, hall.y))).toBe(true);
  expect(t.place('theatre', hall.x, hall.y)).toBeDefined();
  expect(guide(t)?.task).not.toContain('reading');
  expect(guide(t)?.say).toContain('stage');
});

test('after the sales the guide never demands an unnecessary replacement kiln', () => {
  const t = start();
  for (const order of POET_PLANS[1].orders!) expect(t.setTrade(...order)).toBe('');
  POET_PLANS[1].act!(t);
  until(t, count - 1);
  expect(t.remove(tileAt(t, 15, 25))).toBe(true);
  expect(guide(t)?.tool).not.toBe('kiln');
  t.step();
  expect(scenarioReport(t)?.isWon).toBe(true);
});

test('pulling down three homes cannot turn the same 90 units into a winning food reserve', () => {
  const t = start();
  for (const partner of ['pisae', 'cortona'] as const)
    expect(t.setTrade(partner, 'pottery', { kind: 'sell', loads: 0 })).toBe('');
  expect(t.pave([14, 15, 16, 17, 18].map((x) => tileAt(t, x, 29)))).toBe(true);
  expect(t.remove(tileAt(t, 17, 24))).toBe(true);
  until(t, count - 1);
  const before = reopen(t);
  for (const x of [16, 18, 20]) expect(t.remove(tileAt(t, x, 22))).toBe(true);
  for (const town of [before, t]) town.step();
  expect(foodUnits(t)).toBe(foodUnits(before));
  expect(foodUnits(before)).toBe(90);
  expect(countPeople(t)).toBeLessThan(countPeople(before));
  expect(scenarioReport(before)).toBeNull();
  expect(scenarioReport(t)).toBeNull();
  expect(bookOf(t)?.ends).toBe(def.months + 12);
  expect(guide(t)?.task).toContain('Buy when under');
  expect(t.setTrade('pisae', 'grain', { kind: 'buy', loads: 10 })).toBe('');
  until(t, count + 12 * MONTH);
  expect(scenarioReport(t)?.isWon).toBe(true);
});

test('a full theatre in the past cannot win the count for a single remaining home', () => {
  const t = start();
  for (const order of POET_PLANS[1].orders!) expect(t.setTrade(...order)).toBe('');
  POET_PLANS[1].act!(t);
  until(t, count - 1);
  const before = reopen(t);
  const best = bookOf(t)!.poet!.reading!.listeners;
  for (const b of [...t.state.blds])
    if (b.kind === 'plot' && b !== poetRoom(t)) expect(t.remove(tileAt(t, b.x, b.y))).toBe(true);
  t.step();
  expect(countPeople(t)).toBe(20);
  expect(bookOf(t)!.poet!.reading!.listeners).toBe(best);
  expect(scenarioReport(t)).toBeNull();
  expect(guide(t)?.task).toContain('House plot');
  before.step();
  const won = scenarioReport(before)!;
  expect(won.isWon).toBe(true);
  const later = reopen(before);
  expect(later.remove(tileAt(later, 30, 22))).toBe(true);
  until(later, count + 12 * MONTH);
  expect(scenarioReport(reopen(later))).toEqual(won);
  expect(scenarioGoals(later)).toEqual(won.goals);
  expect(guide(later)).toBeNull();
});

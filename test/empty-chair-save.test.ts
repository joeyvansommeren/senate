import { expect, test } from 'bun:test';
import { scenarioOf } from '../src/data/scenarios';
import { MONTH } from '../src/data/year';
import { tileAt } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, letterNow, scenarioReport } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { guide } from '../src/sim/story';
import { isAt, scenarioSave } from '../src/ui/saveNames';
import { packTowns, unpackTowns } from '../src/ui/townFile';
import { HANDS } from './handsLaw';
import { COINS_BOOK, GOODS_BOOK, TownLaw } from './law';
import { BEER_PLANS } from './players/beer';
import { LOCAL_COUNT } from './scenarioLaw';

const def = scenarioOf('the-empty-chair');

function begin() {
  const { town } = buildScenario(def);
  while (town.state.freePlay!.card >= 0) town.nextCard();
  return town;
}

test('a town file can take the 400 coins once while the original keeps the old doors', async () => {
  const t = begin();
  while (t.month() < 2) t.step();
  expect(letterNow(t)?.id).toBe('street');
  const name = scenarioSave(def.id);
  const text = saveTown(t);
  const file = await packTowns({ towns: [{ saves: [{ name, text }], pictures: [] }], marks: {} });
  const result = await unpackTowns(file);
  if (typeof result === 'string') throw Error(result);
  const copy = loadTown(result.towns[0].saves[0].text).town!;
  expect(isAt(name, copy)).toBe(true);
  copy.step();
  expect(saveTown(copy) === text).toBe(true);
  expect(guide(copy)).toBeNull();
  expect(copy.countNow()).toBe(false);
  const before = t.state.money;
  const law = new TownLaw(copy, [COINS_BOOK, GOODS_BOOK, HANDS, LOCAL_COUNT]);
  expect(copy.answerLetter('edge')).toBe(true);
  expect(copy.answerLetter('edge')).toBe(false);
  expect(copy.state.money).toBeCloseTo(before + 400);
  expect(law.check(true)).toEqual([]);
  expect(t.answerLetter('old')).toBe(true);
  expect(t.state.money).toBe(before);
  expect(bookOf(t)!.answers).toEqual(['street/old']);
  expect(bookOf(copy)!.answers).toEqual(['street/edge']);
});

for (const plan of BEER_PLANS)
  test(`${plan.name}: reopen Rufina's chalk marks and the quiet count, then keep building`, () => {
    let t = begin();
    const law = new TownLaw(t, [COINS_BOOK, GOODS_BOOK, HANDS, LOCAL_COUNT]);
    for (const order of plan.orders!) expect(t.setTrade(...order)).toBe('');
    let chalk = false;
    let duringCount = false;
    while (t.month() < def.months && !t.state.freePlay!.ruined) {
      const letter = letterNow(t);
      if (letter) expect(t.answerLetter(plan.answers[letter.id])).toBe(true);
      const month = t.state.tick % MONTH === 0;
      if (month) plan.act!(t);
      const wrong = law.check(month || !!letter);
      if (wrong.length) throw Error(`Tick ${t.state.tick}: ${wrong.join(', ')}`);
      const { told, readySince } = bookOf(t)!;
      const marked: boolean = !chalk && told.chalk !== undefined;
      const held: boolean = !duringCount && readySince !== undefined && t.state.tick === readySince + MONTH;
      if (marked || held) {
        const text = saveTown(t);
        t = loadTown(text).town!;
        expect(saveTown(t) === text).toBe(true);
        law.goesOn(t);
        expect(t.countNow()).toBe(false);
        chalk ||= marked;
        duringCount ||= held;
      }
      if (readySince !== undefined && t.state.tick === readySince + def.earlyCount! * MONTH && t.countNow())
        break;
      t.step();
    }
    expect(chalk).toBe(true);
    expect(duringCount).toBe(true);
    const report = scenarioReport(t);
    expect(report?.isWon).toBe(true);
    expect(t.month()).toBeLessThan(def.months);
    const last = structuredClone(bookOf(t));
    expect(t.remove(tileAt(t, 103, 65))).toBe(true);
    for (let i = 0; i < 15 * MONTH; i++) t.step();
    expect(t.month()).toBeGreaterThan(def.months);
    expect(guide(t)).toBeNull();
    expect(letterNow(t)).toBeNull();
    expect(t.countNow()).toBe(false);
    expect(bookOf(t)).toEqual(last);
    expect(scenarioReport(loadTown(saveTown(t)).town!)).toEqual(report);
  });

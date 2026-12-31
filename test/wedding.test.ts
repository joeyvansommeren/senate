import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { SETTLE_MONTHS } from '../src/data/homes';
import { scenarioOf } from '../src/data/scenarios';
import { readScenario } from '../src/data/scenarios/read';
import wedding from '../src/data/scenarios/the-wedding-ladder.yaml';
import { MONTH } from '../src/data/year';
import { tileAt } from '../src/sim/ground';
import { isHill } from '../src/sim/groveLand';
import { layPress } from '../src/sim/groves';
import { send } from '../src/sim/people';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, letterNow, scenarioGoals, scenarioReport } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { guide, tools } from '../src/sim/story';
import { sceneOf } from '../src/sim/story/facts';
import { lampWindow, WEDDING_MEASURES } from '../src/sim/wedding';
import { isAt, scenarioSave } from '../src/ui/saveNames';
import { packTowns, unpackTowns } from '../src/ui/townFile';
import { playScenario } from './players/scenario';
import { readWedding, WEDDING_PLANS } from './players/wedding';
import { LOCAL_COUNT } from './scenarioLaw';

const def = scenarioOf('the-wedding-ladder');

test('the guide opens the right trade row, accepts orders made early and protects the wedding stores', () => {
  const { town: t } = buildScenario(def);
  while (t.state.freePlay!.card >= 0) t.nextCard();
  expect(layPress(t, 'winePress', 29, 18)).toBeTruthy();
  expect(layPress(t, 'olivePress', 34, 11)).toBeTruthy();
  const fisher = loadTown(saveTown(t)).town!;
  expect(fisher.setTrade('pisae', 'fish', { kind: 'buy', loads: 4 })).toBe('');
  expect(guide(fisher)?.tool).toBe('plot');
  expect(guide(t)?.good).toBe('stone');
  expect(guide(t)?.task).toContain('Sell to Cortona');
  expect(t.setTrade('cortona', 'stone', { kind: 'sell', loads: 0 })).toBe('');
  expect(guide(t)?.good).toBe('grain');
  expect(guide(t)?.task).toContain('Buy when under');
  expect(t.setTrade('pisae', 'grain', { kind: 'buy', loads: 9 })).toBe('');
  expect(guide(t)?.tool).toBe('plot');
  for (const [partner, good] of [
    ['cortona', 'oil'],
    ['pisae', 'wine'],
  ] as const) {
    expect(t.setTrade(partner, good, { kind: 'sell', loads: 0 })).toBe('');
    expect(guide(t)?.good).toBe(good);
    expect(guide(t)?.task).toContain('Keep at home');
    expect(t.setTrade(partner, good, { kind: 'sell', loads: 2 })).toBe('');
    expect(guide(t)?.tool).toBe('plot');
  }
});

test('the hook offer names the food the neighbours cannot take', () => {
  const questions = def.moments.filter((moment) => moment.choices.length);
  expect(questions.map((m) => m.id)).toEqual(['rungs', 'hook', 'moulds']);
  expect(questions[1].says).toContain('bread');
  for (const question of questions) {
    expect(question.says.split(/[.?] /).length).toBeLessThanOrEqual(4);
    expect(question.choices).toHaveLength(2);
  }
});

test('June meadow olives get a second chance through May, even after a save or Undo', () => {
  const meadow = WEDDING_PLANS[1];
  const run = playScenario(def, {
    ...meadow,
    act(t) {
      if (t.month() === 1) return true;
      if (t.month() === 3) {
        expect(guide(t)?.say).toContain('one winter');
        expect(layPress(t, 'olivePress', 25, 25)).toBeTruthy();
      }
      if (t.month() >= 3 && t.month() <= 14) {
        expect(guide(t)?.tool).toBe('olivePress');
        expect(guide(t)?.task).toContain('May 23 BCE');
        expect(guide(t)?.task).toContain('Olive press');
      }
      if (t.month() === 14) {
        const copy = loadTown(saveTown(t)).town!;
        expect(guide(copy)).toEqual(guide(t));
        expect(layPress(copy, 'olivePress', 32, 18)).toBeTruthy();
        expect(guide(copy)?.tool).not.toBe('olivePress');
        expect(copy.undo()).toBe(true);
        expect(guide(copy)).toEqual(guide(t));
        expect(layPress(t, 'olivePress', 32, 18)).toBeTruthy();
      }
      return meadow.act!(t);
    },
  });
  expect(run.report?.isWon).toBe(true);
  expect(bookOf(run.town)!.result?.oilStored).toBe(2);
});

test('a late grower can follow both trade orders one month apart without advance orders', () => {
  const meadow = WEDDING_PLANS[1];
  const run = playScenario(def, {
    ...meadow,
    orders: [],
    act(t) {
      const month = t.month();
      if (month === 1) return true;
      if (month === 3) expect(layPress(t, 'olivePress', 25, 25)).toBeTruthy();
      if (month === 4) expect(layPress(t, 'olivePress', 32, 18)).toBeTruthy();
      if (month === 5 || month === 6) {
        const step = guide(t)!;
        expect(step.good).toBe(month === 5 ? 'stone' : 'grain');
        readWedding(t, step);
      }
      return meadow.act!(t);
    },
  });
  expect(run.report?.isWon).toBe(true);
  expect(bookOf(run.town)!.hungryMonths).toBe(0);
});

test('late hillside trees suffice, but April meadow vines need help before the last usable vintage', () => {
  const { town: t } = buildScenario(def);
  while (t.state.freePlay!.card >= 0) t.nextCard();
  while (t.month() < 1) t.step();
  expect(guide(t)?.say).not.toContain('this March');
  expect(layPress(t, 'winePress', 35, 25)).toBeTruthy();
  while (t.month() < 3) t.step();
  expect(layPress(t, 'olivePress', 34, 11)).toBeTruthy();
  expect(guide(t)?.task).toContain('March 23 BCE');
  expect(guide(t)?.tool).toBe('winePress');
  expect(layPress(t, 'winePress', 29, 18)).toBeTruthy();
  expect(guide(t)?.tool).not.toBe('olivePress');
  expect(guide(t)?.tool).not.toBe('winePress');
});

test('the guide stops asking for new planting after the last useful spring', () => {
  const { town: t } = buildScenario(def);
  while (t.state.freePlay!.card >= 0) t.nextCard();
  expect(layPress(t, 'winePress', 29, 18)).toBeTruthy();
  while (t.month() < 15) {
    if (letterNow(t)) t.answerLetter(letterNow(t)!.choices.at(-1)?.id);
    t.step();
  }
  expect(guide(t)?.say).toContain('too late');
  expect(guide(t)?.tool).toBeUndefined();
});

test('a town file keeps the letter from Silanus open and pays for the ladder only once', async () => {
  const { town } = buildScenario(def);
  while (town.state.freePlay!.card >= 0) town.nextCard();
  while (town.month() < 4 && !letterNow(town)) town.step();
  const name = scenarioSave(def.id);
  const text = saveTown(town);
  const file = await packTowns({ towns: [{ saves: [{ name, text }], pictures: [] }], marks: {} });
  const unpacked = await unpackTowns(file);
  if (typeof unpacked === 'string') throw Error(unpacked);
  const copy = loadTown(unpacked.towns[0].saves[0].text).town!;
  expect(isAt(name, copy)).toBe(true);
  expect(saveTown(copy) === text).toBe(true);
  expect(letterNow(copy)?.from.name).toBe('Silanus');
  const before = copy.state.money;
  expect(copy.answerLetter('stone')).toBe(true);
  expect(copy.answerLetter('stone')).toBe(false);
  expect(copy.state.money).toBe(before + 110);
  while (copy.month() < 14 && letterNow(copy)?.id !== 'hook') {
    if (letterNow(copy)) expect(copy.answerLetter()).toBe(true);
    copy.step();
  }
  expect(letterNow(copy)?.from.name).toBe('Gellia');
});

test('a writer must ask for the presses before counting the wedding windows', () => {
  const file = readScenario({ ...(wedding as object), features: ['stone'] });
  expect(file.problems.join()).toContain('Add vines to features');
  const { town } = buildScenario(def);
  expect(tools(town)).toEqual(expect.arrayContaining(['winePress', 'olivePress', 'farmhouse']));
  expect(town.rules.goods).toEqual(expect.arrayContaining(['oil', 'wine', 'stone']));
  expect(town.rules.goods).not.toContain('barley');
});

test('one lamp per family, even with two branches, and none around the corner', () => {
  const { town: t } = buildScenario(def);
  const home = sceneOf(t).homes[0];
  const { x, y } = home;
  const plant = { plant: 'vine' as const, press: 50, since: 0 };
  t.state.freePlay!.groves = { [tileAt(t, x - 1, y - 1)]: plant };
  expect(lampWindow(t, home)).toBe('bare');
  const groves = t.state.freePlay!.groves;
  groves[tileAt(t, x, y - 1)] = { ...plant, press: 0 };
  expect(lampWindow(t, home)).toBe('bare');
  groves[tileAt(t, x, y - 1)] = plant;
  groves[tileAt(t, x + 1, y - 1)] = plant;
  home.calm = SETTLE_MONTHS - 1;
  expect(lampWindow(t, home)).toBe('waiting');
  home.calm++;
  expect(WEDDING_MEASURES.lampHomes(sceneOf(t))).toBe(1);
});

test('a cart can take the last unit of a wedding load before it reaches the store', () => {
  const { town: t } = buildScenario(def);
  const store = t.listOf('store', ['store'])[0];
  const shop = t.listOf('food', ['food'])[0];
  store.stock.wine = 2 * LOAD;
  store.stock.oil = 2 * LOAD;
  expect(WEDDING_MEASURES.wineStored(sceneOf(t))).toBe(2);
  send(t, 'cart', shop.id, [t.map.gate], { place: store.id, carry: 'wine', wanted: 1 });
  expect(WEDDING_MEASURES.wineStored(sceneOf(t))).toBe(1);
  expect(WEDDING_MEASURES.oilStored(sceneOf(t))).toBe(2);
  expect([...LOCAL_COUNT.wrong(t, {})]).toEqual([]);
});

for (const plan of WEDDING_PLANS)
  test(`${plan.name} keeps the same town after a save in month 24 while the wine is sealed`, () => {
    let mid = '';
    const run = playScenario(def, plan, 7, undefined, (t) => {
      expect([...LOCAL_COUNT.wrong(t, {})]).toEqual([]);
      if (t.month() === 13) {
        expect(guide(t)?.tool).toBeUndefined();
        expect(guide(t)?.task).toContain('until 6 homes settle');
        expect(guide(t)?.say).toContain('4 quiet months');
      }
      if (t.month() !== 24) return;
      const plots = sceneOf(t).homes.filter((home) => lampWindow(t, home) === 'counted');
      expect(plots).toHaveLength(6);
      const heights = plots.map(({ x, y }) => t.map.height[tileAt(t, x, y)]);
      expect(heights.every((n) => (plan.name === 'ridge' ? n > 0 : n === 0))).toBe(true);
      const plants = Object.keys(t.state.freePlay!.groves!).map(Number);
      expect(plants).toHaveLength(40);
      expect(plants.filter((tile) => isHill(t, tile))).toHaveLength(plan.name === 'ridge' ? 40 : 0);
      expect(t.listOf('winePress', ['winePress'])[0].press!.jars).toBe(plan.name === 'ridge' ? 40 : 24);
      expect(WEDDING_MEASURES.wineStored(sceneOf(t))).toBe(0);
      mid = saveTown(t);
    });
    const after = loadTown(mid).town!;
    expect(saveTown(after) === mid).toBe(true);
    // Both streets are finished. The only remaining orders are replies to letters.
    while (after.state.tick < def.months * MONTH && !scenarioReport(after)) {
      const letter = letterNow(after);
      if (letter) expect(after.answerLetter(plan.answers[letter.id])).toBe(true);
      else after.step();
    }
    expect(scenarioReport(after)?.isWon).toBe(true);
    expect(bookOf(after)!.result).not.toHaveProperty('poetHome');
    expect(saveTown(after) === saveTown(run.town)).toBe(true);
  }, 20000);

test('losing a press before the count takes its windows away, and Undo restores them', () => {
  const run = playScenario(def, WEDDING_PLANS[0], 0, undefined, (t) => {
    if (!guide(t)?.counts) return;
    const press = t.listOf('winePress', ['winePress'])[0];
    expect(t.remove(tileAt(t, press.x, press.y))).toBe(true);
    expect(scenarioGoals(t).find((g) => g.id === 'lamps')!.now).toBeLessThan(6);
    expect(t.countNow()).toBe(false);
    expect(t.undo()).toBe(true);
    expect(t.countNow()).toBe(true);
  });
  expect(run.report?.isWon).toBe(true);
  expect(run.town.month()).toBeLessThan(def.months);
});

test('the pickers wait outside a full granary and each load enters the accounts only once', () => {
  const { town: t } = buildScenario(def);
  while (t.state.freePlay!.card >= 0) t.nextCard();
  for (let tick = 0; tick <= 9 * MONTH && letterNow(t)?.id !== 'rung'; tick++) {
    if (letterNow(t)) expect(t.answerLetter('grain')).toBe(true);
    t.step();
  }
  expect(letterNow(t)?.id).toBe('rung');
  expect(bookOf(t)!.told.lastSpring).toBe(2);
  t.listOf('family', ['family'])[0].stock.grain = 15 * LOAD;
  const store = t.listOf('granary', ['granary'])[0];
  t.setOrder(store.id, 'grain', { kind: 'refuses', loads: 0 });
  expect(t.answerLetter()).toBe(true);
  expect(bookOf(t)!.grainWaiting).toBe(5 * LOAD);
  const opened = loadTown(saveTown(t)).town!;
  expect(bookOf(opened)!.grainWaiting).toBe(5 * LOAD);
  const made = () => opened.state.flows.grain.made.reduce((sum, units) => sum + units, 0);
  const before = made();
  opened.setOrder(store.id, 'grain', { kind: 'takes', loads: 20 });
  opened.step();
  opened.step();
  expect(bookOf(opened)!.grainWaiting).toBeUndefined();
  expect(made() - before).toBe(5 * LOAD);
});

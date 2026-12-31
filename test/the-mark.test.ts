// "The mark" is episode 3. Its one new rule: Pisae comes only by boat.
import { expect, test } from 'bun:test';
import { EPISODE_LIST, episodeAfter } from '../src/data/episodes';
import { LOAD } from '../src/data/goods';
import { ARRETIUM } from '../src/data/maps';
import { SCENARIOS, scenarioOf } from '../src/data/scenarios';
import { readScenario } from '../src/data/scenarios/read';
import markFile from '../src/data/scenarios/the-mark.yaml';
import { TRADE_WAITS } from '../src/data/text';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { freeNoticeNow } from '../src/sim/freePlay';
import { stockOf } from '../src/sim/goods';
import { yearAhead } from '../src/sim/outlook';
import { giveBack } from '../src/sim/places';
import { loadTown, saveTown } from '../src/sim/save';
import {
  answerLetter,
  bookOf,
  FILLED,
  letterNow,
  missedScenarioCount,
  scenarioGoals,
  scenarioReport,
  stepScenario,
} from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { openingCard, wall } from '../src/sim/story';
import { Town } from '../src/sim/town';
import { tradeRows } from '../src/sim/trade';
import type { SaveName } from '../src/ui/saveNames';
import { firstDay } from '../src/ui/scenarioStart';
import { ONLY_BOAT } from './boatLaw';
import { PLANS, playScenario } from './players/scenario';

const { problems } = readScenario(markFile);
const def = scenarioOf('the-mark');
/** The first town, with a full store. */
function begin({ quay }: { quay: boolean }) {
  const { town } = buildScenario(def);
  while (openingCard(town)) town.nextCard();
  if (quay) expect(town.place('quay', 37, 24)).toBeTruthy();
  town.setTrade('pisae', 'pottery', { kind: 'sell', loads: 0 });
  town.state.blds.find((b) => b.kind === 'store')!.stock.pottery = 6 * LOAD;
  return town;
}
/** Every trader that was on the map until this month, with the month of the year in which he was seen. */
function watch(t: Town, month: number) {
  const seen = new Set<string>();
  while (t.month() < month) {
    if (letterNow(t)) answerLetter(t, letterNow(t)!.choices.at(-1)?.id);
    t.step();
    for (const { trip, job } of t.state.walkers)
      if (trip) seen.add(`${trip.partner} ${job} ${today(t).month}`);
  }
  return [...seen];
}
const why = (t: Town) => tradeRows(t).find(({ partner, good }) => partner === 'pisae' && good === 'pottery')!;

test('one book on the road after episode two, never a sixth letter', () => {
  expect(problems).toEqual([]);
  expect(buildScenario(def).problems).toEqual([]);
  for (const [, name] of JSON.stringify(def).matchAll(/\{(\w+)\}/g)) expect(FILLED).toContain(name);
  expect(episodeAfter(2)).toMatchObject({ number: 3, id: def.id, map: 'river-mouth' });
  expect(EPISODE_LIST.map(({ number }) => number)).toEqual([1, 2, 3, 4, 5]);
  expect(SCENARIOS.map(({ id }) => id)).not.toContain('the-mark');
});

test('without a quay Pisae does not come at all, and the page says what helps', () => {
  const t = begin({ quay: false });
  expect(why(t).why).toBe(TRADE_WAITS.quay);
  const seen = watch(t, 3);
  expect(seen.filter((one) => one.startsWith('pisae'))).toEqual([]);
  expect(yearAhead(t).trips.filter(({ partner }) => partner === 'pisae')).toEqual([]);
});

test('with a quay the boat comes from March to October, and what it takes counts for the season', () => {
  const t = begin({ quay: true });
  const early = watch(t, 9);
  const [first] = scenarioGoals(t);
  expect(first.id).toBe('season');
  expect(first.now).toBeGreaterThanOrEqual(5);
  const seen = [...early, ...watch(t, 14)].filter((one) => one.startsWith('pisae'));
  expect(seen.length).toBeGreaterThan(3);
  expect(seen.every((one) => one.startsWith('pisae barge'))).toBe(true);
  const months = seen.map((one) => Number(one.split(' ')[2]));
  expect(Math.min(...months)).toBeGreaterThanOrEqual(3);
  // The last boat comes in October and may still be on its way home on the first day of November.
  expect(Math.max(...months)).toBeLessThanOrEqual(11);
  const winter = begin({ quay: true });
  watch(winter, 9);
  expect(why(winter).why).toBe(TRADE_WAITS.winter);
  // The line about winter in free play speaks of his cart, and he has none here.
  expect(wall(winter).map(({ key }) => key)).not.toContain('quayWinter');
});

test('two seasons are not added up, and a save keeps both', () => {
  const t = begin({ quay: true });
  const book = bookOf(t)!;
  book.byBoat = { '-23': { pottery: 5 * LOAD, wool: LOAD } };
  // The first day is in 23 BCE: six loads have left in this season.
  expect(scenarioGoals(t)[0].now).toBe(6);
  watch(t, 12);
  t.state.freePlay!.trade.done.pisae.sold.pottery = 3 * LOAD;
  book.byBoat = { '-23': { pottery: 5 * LOAD }, '-22': { pottery: 3 * LOAD } };
  // Last year was better, but not enough. So the list shows this year.
  expect(scenarioGoals(t)[0].now).toBe(3);
  book.byBoat['-23'].pottery = 12 * LOAD;
  expect(scenarioGoals(t)[0].now).toBe(12);
  const again = loadTown(saveTown(t)).town!;
  expect(bookOf(again)!.byBoat).toEqual(book.byBoat);
  for (let i = 0; i < MONTH; i++) {
    t.step();
    again.step();
  }
  expect(saveTown(again)).toBe(saveTown(t));
});

test('the law sees an ox cart, and more in the book than a boat took', () => {
  const t = begin({ quay: true });
  bookOf(t)!.byBoat = { [today(t).year]: { pottery: LOAD } };
  expect([...ONLY_BOAT.wrong(t, null)]).toHaveLength(1);
  watch(t, 1);
  const barge = () => t.state.walkers.find(({ job }) => job === 'barge');
  for (let i = 0; !barge() && i < 6 * MONTH; i++) {
    if (letterNow(t)) answerLetter(t, letterNow(t)!.choices.at(-1)?.id);
    t.step();
  }
  delete bookOf(t)!.byBoat;
  barge()!.job = 'merchant';
  expect([...ONLY_BOAT.wrong(t, null)]).toEqual(['an ox cart from pisae']);
});

test('no other scenario writes a book of boats', () => {
  const { town } = playScenario(scenarioOf('cook-at-the-far-end'), PLANS['cook-at-the-far-end'][1]);
  expect(town.state.blds.some(({ kind }) => kind === 'quay')).toBe(true);
  expect(bookOf(town)!.byBoat).toBeUndefined();
  for (const key of ['byBoat', 'potteryByBoat', 'otherByBoat', 'quays', 'foresters', 'clayPits'])
    expect(bookOf(town)!.result).not.toHaveProperty(key);
  const saved = saveTown(town);
  bookOf(town)!.byBoat = { '-23': { pottery: LOAD } };
  expect(saveTown(loadTown(saveTown(town)).town!)).toBe(saved);
});

test('a damaged list of boat loads is forgotten without losing the town', () => {
  const t = begin({ quay: false });
  const saved = saveTown(t);
  const raw = JSON.parse(saved);
  for (const stale of [[], null, { '-23': { fish: -1 } }, { '-23': { fish: 'a load' } }]) {
    raw.state.freePlay.scenario.byBoat = stale;
    expect(saveTown(loadTown(JSON.stringify(raw)).town!)).toBe(saved);
  }
});

const plans = Object.fromEntries(PLANS['the-mark'].map((plan) => [plan.name, plan]));
test('plates, fish and wool each win, who does little does not, and the last day decides', () => {
  for (const plan of PLANS['the-mark']) {
    const { town, report } = playScenario(def, plan);
    if (plan.wins !== undefined) expect(report?.isWon, plan.name).toBe(plan.wins);
    if (report?.isWon) expect(bookOf(town)!.result!.months).toBe(def.months);
  }
}, 30000);

test('every answer to every letter leaves a town that can win', () => {
  for (const { id, choices } of def.moments)
    for (const choice of choices) {
      const { potter } = plans;
      const plan = { ...potter, answers: { ...potter.answers, [id]: choice.id } };
      const { town, report } = playScenario(def, plan);
      expect(bookOf(town)!.answers, `${id}/${choice.id}`).toContain(`${id}/${choice.id}`);
      expect(report?.isWon, `${id}/${choice.id}`).toBe(true);
      const [his, both, ours] = def.won.you.map(({ say }) => say);
      if (id === 'whose') {
        expect(report!.you).toBe({ his, both, ours }[choice.id]!);
        const previous = loadTown(saveTown(town)).town!;
        const home = buildScenario(scenarioOf('the-second-handle'), previous).town;
        expect(bookOf(home)!.river).toMatchObject({ gate: choice.id });
      }
    }
}, 60000);

test('only the final count goes to the coast, with the family kiln and the debt deed', () => {
  const home = new Town(ARRETIUM);
  home.startEpisode(2);
  const story = home.state.story!;
  expect(bookOf(buildScenario(def, home).town)!.home).toBeUndefined();
  story.ended = true;
  story.result = { months: 21, people: 350, food: 8, coins: 700 };
  story.goals.order = 'done';
  story.goals.opening = 'done';
  story.deeds.push('debt');
  const before = saveTown(home);
  const { town } = buildScenario(def, home);
  expect(saveTown(home)).toBe(before);
  expect(town.map.key).toBe(def.map);
  expect(town.state.money).toBe(def.start.coins);
  expect(bookOf(town)!.home).toEqual({
    family: 'Vibius',
    town: 'Arretium',
    kilns: 1,
    people: 350,
    foodMonths: 8,
    orderMet: true,
    templeOpen: true,
    paidDebt: true,
  });
  story.deeds = [];
  story.goals.order = 'lost';
  story.goals.opening = 'open';
  expect(bookOf(buildScenario(def, home).town)!.home).toMatchObject({
    orderMet: false,
    templeOpen: false,
    paidDebt: false,
  });
  expect(bookOf(town)!.home!.paidDebt).toBe(true);
  expect(bookOf(buildScenario(scenarioOf('creditor'), home).town)!.home).toBeUndefined();
});

test('the words and grain of Gaius use the same count, also after loading an open letter', () => {
  const letter = def.moments.find(({ id }) => id === 'home')!;
  for (const [foodMonths, templeOpen, gift] of [
    [undefined, false, 2],
    [7.9, true, 4],
    [8, false, 4],
    [9, true, 4],
  ] as const) {
    const { town } = buildScenario(def);
    const book = bookOf(town)!;
    if (foodMonths !== undefined)
      book.home = {
        family: 'Vibius',
        town: 'Arretium',
        people: 350,
        kilns: 3,
        foodMonths,
        templeOpen,
        orderMet: true,
        paidDebt: false,
      };
    while (openingCard(town)) town.nextCard();
    book.letter = letter.id;
    const t = loadTown(saveTown(town)).town!;
    const text = letterNow(t)!.says;
    if (foodMonths === undefined) expect(text).toBe(letter.says);
    else {
      expect(gift).toBe(4);
      expect(text).toContain('Four loads');
      expect(text.includes(letter.carried!.temple)).toBe(templeOpen);
      expect(text.includes(letter.carried!.counted)).toBe(foodMonths >= 8);
      expect(text).toContain('350');
      expect(text).not.toContain('{');
    }
    expect(text.trim().split(/\s+/).length).toBeLessThanOrEqual(55);
    const before = stockOf(t, 'grain');
    expect(t.answerLetter()).toBe(true);
    expect(stockOf(t, 'grain') - before).toBe(gift * LOAD);
    expect(t.answerLetter()).toBe(false);
  }
});

test('an unreadable count leaves the ordinary letter and the town intact', () => {
  const { town } = buildScenario(def);
  const saved = saveTown(town);
  const raw = JSON.parse(saved);
  raw.state.freePlay.scenario.home = { family: 'Vibius', foodMonths: 8 };
  expect(saveTown(loadTown(JSON.stringify(raw)).town!)).toBe(saved);
});

function countedTown(people: number) {
  const town = new Town(ARRETIUM);
  town.startEpisode(2);
  const story = town.state.story!;
  story.ended = true;
  story.result = { months: 21, people, food: 8, coins: 700 };
  return town;
}

test('grain from home waits for room in a full granary, including across a save', () => {
  for (const gift of [2, 4]) {
    const { town } = buildScenario(def, gift === 4 ? countedTown(350) : undefined);
    while (openingCard(town)) town.nextCard();
    expect(giveBack(town, 'grain', 100 * LOAD)).toBeGreaterThan(0);
    const full = stockOf(town, 'grain');
    bookOf(town)!.letter = 'home';
    expect(town.answerLetter()).toBe(true);
    expect(stockOf(town, 'grain')).toBe(full);
    const saved = loadTown(saveTown(town)).town!;
    const store = saved.state.blds.find((b) => b.kind === 'granary')!;
    store.stock.grain! -= LOAD;
    stepScenario(saved);
    expect(stockOf(saved, 'grain')).toBe(full);
    const later = loadTown(saveTown(saved)).town!;
    later.state.blds.find((b) => b.kind === 'granary')!.stock.grain! -= gift * LOAD;
    stepScenario(later);
    stepScenario(later);
    expect(stockOf(later, 'grain')).toBe(full - LOAD);
  }
});

test('a stale grain delivery is forgotten without losing the save', () => {
  for (const story of [def, scenarioOf('creditor')]) {
    const { town } = buildScenario(story);
    const saved = saveTown(town);
    bookOf(town)!.grainWaiting = LOAD;
    expect(saveTown(loadTown(saveTown(town)).town!)).toBe(saved);
  }
  const { town } = buildScenario(def);
  bookOf(town)!.told.home = 0;
  const saved = saveTown(town);
  for (const units of [-LOAD, 0, 3 * LOAD]) {
    bookOf(town)!.grainWaiting = units;
    expect(saveTown(loadTown(saveTown(town)).town!)).toBe(saved);
  }
});

test('a failed save cannot replace the count on screen with an earlier game on disk', () => {
  const old = countedTown(310);
  const disk = {
    readSave: (name: SaveName) => (name === 'end-2' || name === 'game' ? old : null),
    isSameGame: (a: Town, b: Town) => a === b,
  };
  expect(bookOf(firstDay(def, disk))!.home?.people).toBe(310);
  const unsaved = { ...disk, current: countedTown(420), atCount: true };
  expect(bookOf(firstDay(def, unsaved))!.home?.people).toBe(420);
  const different = { ...disk, isSameGame: () => false };
  expect(bookOf(firstDay(def, different))!.home).toBeUndefined();
  const longAgo = { ...disk, readSave: (name: SaveName) => (name === 'game' ? old : null) };
  expect(bookOf(firstDay(def, longAgo))!.home).toBeUndefined();
});

test('after Keep building the guide uses only the saved count, just like the map', () => {
  const end = countedTown(350);
  const current = countedTown(350);
  current.state.story!.goals.opening = 'done';
  const guide = {
    current,
    atCount: false,
    readSave: (name: SaveName) => (name === 'end-2' ? end : current),
    isSameGame: () => true,
  };
  expect(bookOf(firstDay(def, guide))!.home?.templeOpen).toBe(false);
  const missing = { ...guide, readSave: () => null };
  expect(bookOf(firstDay(def, missing))!.home).toBeUndefined();
  const other = { ...guide, isSameGame: () => false };
  expect(bookOf(firstDay(def, other))!.home).toBeUndefined();
});

test('no quay is assumed when the family keeps the grain for winter', () => {
  const { town } = buildScenario(def);
  const book = bookOf(town)!;
  book.answers.push('dear/keep');
  book.told.dear = 18;
  town.state.tick = 23 * MONTH;
  stepScenario(town);
  expect(town.state.blds.some((b) => b.kind === 'quay')).toBe(false);
  const notice = town.state.freePlay!.queue.find((one) => one.key === 'quiet');
  expect(notice).toBeDefined();
  expect(notice!.text).not.toMatch(/\bquay\b/i);
});

test('the river mouth keeps the original notices in a save and shows the corrections after loading', () => {
  const t = begin({ quay: false });
  watch(t, 32);
  const copy = loadTown(saveTown(t)).town!;
  const read = (key: string, stored: string) => {
    const n = [...copy.state.freePlay!.queue, ...wall(copy)].find((one) => one.key.startsWith(key))!;
    expect(n.text).toContain(stored);
    return freeNoticeNow(copy, n);
  };
  expect(read('lastBoat', 'The last boat goes in October.')).toContain('November to February');
  expect(read('dearSoon', 'not ploughed')).not.toContain('not ploughed');
  const count = read('count-', 'In Plain homes,');
  expect(count).toContain('Plain or better');
  expect(count).toContain('1 November 20 BCE');
  expect(count.split(/\s+/).length).toBeLessThanOrEqual(25);
  expect(missedScenarioCount(copy)?.say).toBe(count);
});

test('a missed November gives exactly a year, without a second letter or losing a good season', () => {
  const { town, report } = playScenario(def, plans['one kiln']);
  expect(report?.isWon).toBe(false);
  expect(scenarioReport(town)).toBeNull();
  const first = bookOf(town)!;
  expect(town.month()).toBe(32);
  expect(first.ends).toBe(44);
  const answers = [...first.answers];
  const notices = () =>
    [...town.state.freePlay!.queue, ...wall(town)].filter((n) => n.key.startsWith('count-'));
  expect(notices()).toHaveLength(1);
  expect(notices()[0].text).toContain('1 November 20 BCE');
  first.byBoat = { '-22': { pottery: 12 * LOAD } };
  const again = loadTown(saveTown(town)).town!;
  watch(again, 44);
  expect(bookOf(again)!.ends).toBe(56);
  expect(bookOf(again)!.answers).toEqual(answers);
  expect(scenarioGoals(again)[0].state).toBe('done');
  expect(scenarioReport(again)).toBeNull();
  // On the next count the same good season is enough once the town has the people too.
  for (const b of again.state.blds.filter((b) => b.kind === 'plot'))
    Object.assign(b, { live: true, floors: 3, q: 2 });
  again.state.tick = 56 * MONTH;
  stepScenario(again);
  expect(scenarioReport(again)?.isWon).toBe(true);
  expect(bookOf(again)!.result?.months).toBe(56);
});

test('the last food warning gives a choice that can arrive without a quay or in winter', () => {
  for (const quay of [false, true]) {
    const t = begin({ quay });
    if (quay) watch(t, 9);
    for (const b of t.state.blds) b.stock = {};
    t.rebuild();
    const notice = { key: 'foodLast', text: 'Buy grain.', kind: 'important', tick: t.state.tick } as const;
    expect(freeNoticeNow(t, notice)).toContain('beans from Cortona');
    expect(freeNoticeNow(t, notice)).not.toContain('buy grain');
  }
});

test('an impossible season cannot finish the count or erase a real season in a file', () => {
  const t = begin({ quay: true });
  watch(t, 12);
  const old = bookOf(t)!.byBoat!;
  expect(old['-23']!.pottery).toBeGreaterThan(0);
  expect(scenarioGoals(t)[0].now).toBeLessThan(12);
  for (const [year, shipment] of [
    ['-24', { pottery: 12 * LOAD }],
    ['-21', { pottery: 12 * LOAD }],
    ['-22', { pottery: 12 * LOAD }],
    ['-22', { grain: 12 * LOAD }],
  ] as const) {
    const save = JSON.parse(saveTown(t));
    save.state.freePlay.scenario.byBoat[year] = shipment;
    const opened = loadTown(JSON.stringify(save)).town!;
    expect(bookOf(opened)!.byBoat).toEqual(old);
    expect(scenarioGoals(opened)[0].now).toBe(scenarioGoals(t)[0].now);
  }
});

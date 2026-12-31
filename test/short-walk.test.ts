import { expect, test } from 'bun:test';
import { episodeAfter } from '../src/data/episodes';
import { LOAD } from '../src/data/goods';
import { scenarios } from '../src/data/handbook/events';
import { scenarioOf } from '../src/data/scenarios';
import { readScenario } from '../src/data/scenarios/read';
import file from '../src/data/scenarios/the-second-handle.yaml';
import { MONTH } from '../src/data/year';
import { giveBack } from '../src/sim/places';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, letterNow, missedScenarioCount, scenarioGoals, stepScenario } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { shortWalks } from '../src/sim/shortWalk';
import { isStillTrue } from '../src/sim/story';
import { paintedWords } from '../src/sim/story/wall';
import type { Town } from '../src/sim/town';
import { END_SAVES, scenarioSave } from '../src/ui/saveNames';
import { firstDay } from '../src/ui/scenarioStart';
import { PLANS, playScenario } from './players/scenario';
import { SHORT_WALKS } from './shortWalkLaw';

const { problems } = readScenario(file);
const def = scenarioOf('the-second-handle');
const start = (previous?: Town) => buildScenario(def, previous).town;
function coast(gate: string) {
  const town = buildScenario(scenarioOf('the-mark')).town;
  const book = bookOf(town)!;
  book.state = 'won';
  book.result = { months: book.ends, byBoat: 12, plainPeople: 300 };
  book.answers = [`whose/${gate}`];
  book.told.whose = 27;
  town.state.tick = book.ends * MONTH;
  return town;
}
const reload = (t: Town) => loadTown(saveTown(t)).town!;
const walks = (t: Town) => scenarioGoals(t).find((g) => g.id === 'walk')!.now;

test('a short walk follows the street to running water and counts each settled home once', () => {
  expect(problems).toEqual([]);
  expect(buildScenario(def).problems).toEqual([]);
  const t = start();
  expect(walks(t)).toBe(0);
  const a = t.place('fountain', 17, 25)!;
  expect(walks(t)).toBe(0);
  a.site = 0;
  t.rebuild();
  const home = (x: number) => t.state.blds.find((h) => h.x === x && h.y === 22)!;
  expect(shortWalks(t)(home(20))).toBe('counted');
  expect(shortWalks(t)(home(24))).toBe('far');
  expect(walks(t)).toBe(5);
  home(20).calm = 0;
  expect(walks(t)).toBe(4);
  stepScenario(t);
  t.state.tick = 4 * MONTH;
  stepScenario(t);
  expect(t.answerLetter('early')).toBe(true);
  const b = t.place('fountain', 18, 25)!;
  b.site = 0;
  t.rebuild();
  expect(walks(t)).toBe(5);
  expect(walks(reload(t))).toBe(5);
  expect([...SHORT_WALKS.wrong(t, undefined)]).toEqual([]);
  t.remove(24 * t.map.size + 16);
  expect(shortWalks(t)(home(14))).toBe('far');
});

for (const [gate, pottery, letter] of [
  ['his', 0, 'heard'],
  ['both', 2, 'ink'],
  ['ours', 4, 'wheel'],
  ['unknown', 0, 'loaves'],
] as const)
  test(`${gate}: only this yard sends its goods and speaks in September`, () => {
    const t = start(gate === 'unknown' ? undefined : coast(gate));
    const total = (good: 'fish' | 'pottery') =>
      t.state.blds.reduce((sum, b) => sum + (b.stock[good] ?? 0), 0);
    const before = total('pottery');
    stepScenario(t);
    expect(total('fish')).toBe(0);
    t.state.tick = 2 * MONTH;
    stepScenario(t);
    stepScenario(t);
    expect(total('fish')).toBe(gate === 'unknown' ? 0 : 2 * LOAD);
    expect(total('pottery') - before).toBe(pottery * LOAD);
    t.state.tick = 4 * MONTH;
    stepScenario(t);
    expect(t.answerLetter('wait')).toBe(true);
    t.state.tick = 8 * MONTH;
    stepScenario(t);
    expect(letterNow(t)?.id).toBe(letter);
    expect(t.answerLetter()).toBe(true);
    t.state.tick = 14 * MONTH;
    stepScenario(t);
    if (gate === 'unknown') expect(bookOf(t)!.river).toBeUndefined();
    else {
      const river = bookOf(t)!.river!;
      expect(river.years).toBe(2);
      expect([...SHORT_WALKS.wrong(t, undefined)]).toEqual([]);
      expect(total('fish') + river.fish).toBe(4 * LOAD);
      expect(total('pottery') - before + river.pottery).toBe(pottery * 2 * LOAD);
      if (gate === 'both') {
        const carts = t.state.freePlay!.queue.filter((notice) => notice.key.startsWith('river-'));
        expect(carts.map((notice) => notice.key)).toEqual(['river-1', 'river-2']);
        for (const note of carts) expect(paintedWords(t, note)).toContain('letter');
      }
    }
  });

test('a full store keeps the rest on the road across saves, then admits it once', () => {
  let t = start(coast('ours'));
  giveBack(t, 'pottery', 6 * LOAD);
  giveBack(t, 'fish', 3 * LOAD);
  t.state.tick = 2 * MONTH;
  stepScenario(t);
  const waiting = { gate: 'ours' as const, years: 1, pottery: 4 * LOAD, fish: 2 * LOAD };
  expect(bookOf(t)!.river).toEqual(waiting);
  t = reload(t);
  expect(bookOf(t)!.river).toEqual(waiting);
  const store = t.state.blds.find((b) => b.kind === 'store')!;
  store.stock.pottery = 1;
  stepScenario(t);
  stepScenario(t);
  expect(store.stock.pottery).toBe(4 * LOAD + 1);
  expect(bookOf(t)!.river).toEqual({ ...waiting, pottery: 0 });
});

test('a late warning does not ask for storage after the last basket has come in', () => {
  const t = start(coast('his'));
  giveBack(t, 'fish', 3 * LOAD);
  t.state.tick = 2 * MONTH;
  stepScenario(t);
  const warning = t.state.freePlay!.queue.find((notice) => notice.key === 'waiting-1')!;
  expect(isStillTrue(t, warning)).toBe(true);
  const granary = t.state.blds.find((b) => b.kind === 'granary')!;
  granary.stock.fish = 0;
  stepScenario(t);
  expect(bookOf(t)!.river!.fish).toBe(0);
  expect(isStillTrue(t, warning)).toBe(false);
});

test('no gifts from an impossible or incomplete river count', () => {
  const previous = coast('ours');
  const book = bookOf(previous)!;
  previous.state.tick--;
  expect(bookOf(start(previous))!.river).toBeUndefined();
  previous.state.tick++;
  book.told.whose = 1;
  expect(bookOf(start(previous))!.river).toBeUndefined();
  book.told.whose = 27;
  book.result!.byBoat = 11;
  expect(bookOf(start(previous))!.river).toBeUndefined();
  delete book.result!.byBoat;
  expect(bookOf(start(previous))!.river).toBeUndefined();
});

test('a damaged cart receipt cannot send a second September letter in January', () => {
  const t = start(coast('both'));
  t.state.tick = 4 * MONTH;
  stepScenario(t);
  expect(t.answerLetter('wait')).toBe(true);
  t.state.tick = 8 * MONTH;
  stepScenario(t);
  expect(letterNow(t)?.id).toBe('ink');
  const pending = reload(t);
  delete bookOf(pending)!.river;
  expect(letterNow(reload(pending))?.id).toBe('loaves');
  expect(t.answerLetter()).toBe(true);
  const duplicate = reload(t);
  bookOf(duplicate)!.letter = 'loaves';
  expect(letterNow(reload(duplicate))).toBeNull();
  bookOf(t)!.river!.years = 99;
  const again = reload(t);
  again.state.tick = 12 * MONTH;
  stepScenario(again);
  expect(letterNow(again)?.id).toBe('terms');
});

test('a stale letter in a file cannot pay the same 400 coins twice', () => {
  const t = start();
  t.state.tick = 4 * MONTH;
  stepScenario(t);
  expect(t.answerLetter('early')).toBe(true);
  bookOf(t)!.letter = 'offer';
  const again = reload(t);
  expect(again.answerLetter('early')).toBe(false);
  expect(again.state.money).toBe(t.state.money);
  expect(letterNow(again)).toBeNull();
});

test('the signed answer still counts when a file has lost the date of the payment', () => {
  const t = start();
  t.state.tick = 4 * MONTH;
  stepScenario(t);
  expect(t.answerLetter('early')).toBe(true);
  delete bookOf(t)!.told.offer;
  const again = reload(t);
  stepScenario(again);
  expect(again.answerLetter('early')).toBe(false);
  expect(again.state.money).toBe(t.state.money);
  expect(letterNow(again)).toBeNull();
});

test('a misplaced page in January cannot pay the offer before May', () => {
  const t = start();
  bookOf(t)!.letter = 'offer';
  const again = reload(t);
  expect(again.answerLetter('early')).toBe(false);
  again.state.tick = 4 * MONTH;
  stepScenario(again);
  expect(again.answerLetter('early')).toBe(true);
  expect(again.state.money).toBe(t.state.money + 400);
});

test('missing counts, ambiguous answers and impossible receipts never invent a shipment', () => {
  const bad = coast('his');
  const book = bookOf(bad)!;
  book.answers.push('whose/ours');
  expect(bookOf(start(bad))!.river).toBeUndefined();
  book.answers.pop();
  book.result = null;
  expect(bookOf(start(bad))!.river).toBeUndefined();
  const t = start(coast('his'));
  stepScenario(t);
  bookOf(t)!.river!.pottery = 1;
  expect(bookOf(reload(t))!.river!.pottery).toBe(0);
  bookOf(t)!.river!.years = 99;
  expect(bookOf(reload(t))!.river).toBeUndefined();
});

test('the fourth plate uses the winning river book from the report or the map, never an old end save', () => {
  expect(episodeAfter(3)).toMatchObject({ number: 4, id: def.id });
  expect(END_SAVES).toEqual(['end-1', 'end-2']);
  const saved = coast('ours');
  const current = coast('both');
  const disk = {
    readSave: (name: string) => (name === scenarioSave('the-mark') ? saved : null),
    isSameGame: () => false,
  };
  expect(bookOf(firstDay(def, disk))!.river?.gate).toBe('ours');
  for (const atCount of [true, false])
    expect(bookOf(firstDay(def, { ...disk, current, atCount }))!.river?.gate).toBe('both');
  expect(bookOf(firstDay(def, { ...disk, readSave: () => null }))!.river).toBeUndefined();
  bookOf(saved)!.state = 'open';
  expect(bookOf(firstDay(def, disk))!.river).toBeUndefined();
});

test('the first March comes once, even across a save before the cards and another after delivery', () => {
  let t = reload(start(coast('both')));
  expect(bookOf(t)!.river?.years).toBe(0);
  while (t.state.freePlay!.card >= 0) t.nextCard();
  for (let i = 0; i < 2 * MONTH - 1; i++) t.step();
  expect(bookOf(t)!.river?.years).toBe(0);
  t = reload(t);
  t.step();
  expect(bookOf(t)!.river?.years).toBe(1);
  t = reload(t);
  const notices = () =>
    [...t.state.freePlay!.wall, ...t.state.freePlay!.queue].filter((n) => n.key === 'river-1');
  expect(notices()).toHaveLength(1);
  stepScenario(t);
  expect(notices()).toHaveLength(1);
  bookOf(t)!.river!.years = 0;
  expect(bookOf(reload(t))!.river).toBeUndefined();
});

test('a late June count keeps the date, the answer and the next March cart', () => {
  const t = start(coast('both'));
  stepScenario(t);
  t.state.tick = 4 * MONTH;
  stepScenario(t);
  const purse = t.state.money;
  expect(t.answerLetter('early')).toBe(true);
  expect(t.state.money - purse).toBe(400);
  const book = bookOf(t)!;
  expect(book.ends).toBe(29);
  for (const month of [8, 12, 14, 20, 26, 29, 38]) {
    t.state.tick = month * MONTH;
    stepScenario(t);
    if (letterNow(t)) t.answerLetter(letterNow(t)!.choices.at(-1)?.id);
  }
  expect(book.ends).toBe(41);
  expect(book.answers).toContain('offer/early');
  expect(book.river?.years).toBe(4);
  expect(t.state.freePlay!.queue.find((n) => n.key.startsWith('count-'))?.text).toContain('1 June 15 BCE');
});

test('a missed count reads the same on the wall and in the report', () => {
  const t = start();
  t.state.tick = def.months * MONTH;
  stepScenario(t);
  const notice = t.state.freePlay!.queue.find((n) => n.key.startsWith('count-'))!;
  expect(missedScenarioCount(t)?.say).toBe(paintedWords(t, notice));
});

test('the handbook gives both first counts and the condition for June', () => {
  const page = scenarios().find((entry) => entry.id === `story-${def.id}`)!;
  expect(page.facts).toContainEqual(['First count', '1 December 16 BCE or 1 June 16 BCE with Caesennius']);
});

test('after Keep building the cart still comes but the winning count stays put', () => {
  const { town } = playScenario(def, PLANS[def.id][0], 0, coast('his'));
  const book = bookOf(town)!;
  expect(book.state).toBe('won');
  expect(book.river?.years).toBe(3);
  book.reported = true;
  const t = reload(town);
  expect(t).not.toBeNull();
  for (let tick = t.state.tick; tick <= 38 * MONTH; tick++) t.step();
  expect(bookOf(t)!.river?.years).toBe(4);
  expect(walks(t)).toBe(12);
  expect(bookOf(t)!.result?.shortWalks).toBe(13);
  const { wall, queue } = t.state.freePlay!;
  expect([...wall, ...queue].filter((notice) => notice.key === 'river-4')).toHaveLength(1);
});

test('each order for cups has its stated cost, and a poor town can still answer', () => {
  const t = start();
  const book = bookOf(t)!;
  while (t.state.freePlay!.card >= 0) t.nextCard();
  for (const [month, letter, answer] of [
    [4, 'offer', 'wait'],
    [8, 'loaves', undefined],
    [12, 'terms', 'pass'],
  ] as const) {
    for (let i = t.state.tick; i < month * MONTH; i++) t.step();
    expect(letterNow(t)?.id).toBe(letter);
    expect(t.answerLetter(answer)).toBe(true);
  }
  for (let i = t.state.tick; i < 20 * MONTH - 1; i++) t.step();
  expect(letterNow(t)).toBeNull();
  t.step();
  expect(letterNow(t)?.id).toBe('cups');
  const stores = (town: Town) => town.state.blds.filter((b) => b.kind === 'granary' || b.kind === 'family');
  const grain = (town: Town) => stores(town).reduce((sum, b) => sum + (b.stock.grain ?? 0), 0);
  const before = grain(t);
  const coins = t.state.money;
  const atLetter = reload(t);
  expect(atLetter.answerLetter('oven')).toBe(true);
  expect(grain(atLetter)).toBe(before - 4 * LOAD);
  expect(atLetter.state.money).toBe(coins);
  const paying = reload(t);
  expect(paying.answerLetter('yard')).toBe(true);
  expect(paying.state.money).toBe(coins - 180);
  expect(grain(paying)).toBe(before);
  t.state.money = 0;
  for (const b of stores(t)) b.stock.grain = 0;
  expect(t.answerLetter('yard')).toBe(false);
  expect(t.answerLetter('oven')).toBe(false);
  expect(t.answerLetter('home')).toBe(true);
  expect(book.answers).toEqual(['offer/wait', 'terms/pass', 'cups/home']);
});

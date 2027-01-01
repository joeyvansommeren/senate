// An offer from outside: yes, no and silence, what follows from each, Undo and the save.
import { afterEach, expect, test } from 'bun:test';
import { EVENTS, type EventDef, NEWS, type Outcome } from '../src/data/events';
import { VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { answerNews, eventOf, mayAnswer, offerOf, stepNews } from '../src/sim/events';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { inOldMoney } from './switches';

// The snake alone: news that moves a price is in price-orders.test.ts.

const NO_ORDER = { ended: () => undefined, ask: () => undefined };
const plain: EventDef = { ...EVENTS.thanks };
/** Another thing follows from the snake, for these tests only. */
function follows(outcome: Outcome | Outcome[]) {
  EVENTS.thanks = {
    ...plain,
    change: undefined,
    after: { event: 'snake', outcome, months: [36, 36] },
    chance: 1,
  };
}
afterEach(() => {
  EVENTS.thanks = plain;
});
const START = 17;
function offered() {
  const t = new Town(VALLEY, 'freePlay');
  // This offer belongs to a town from before the quay and gate visits.
  delete t.state.freePlay!.visits;
  t.state.tick = START * MONTH + NEWS.at;
  t.state.freePlay!.trade.year = today(t).year;
  const { events } = t.state.freePlay!.news!;
  events.snake = { cycle: today(t).year, state: 'said', at: START, until: START, bld: 1 };
  return { t, events, key: `news-snake-${today(t).year}` };
}
const nextMonth = (t: Town) => {
  t.state.tick += MONTH;
  stepNews(t, NO_ORDER);
};

test('a yes counts from its month, cannot be given twice, and ends as taken', () => {
  follows(['refused', 'passed']);
  const { t, events, key } = offered();
  expect([mayAnswer(t, 'snake'), offerOf(t, key)]).toEqual([true, 'snake']);
  expect(mayAnswer(t, 'road')).toBe(false);
  expect(answerNews(t, 'snake', true)).toBe(true);
  expect(events.snake).toMatchObject({ state: 'said', taken: START });
  expect([mayAnswer(t, 'snake'), offerOf(t, key)]).toEqual([false, undefined]);
  expect(answerNews(t, 'snake', false)).toBe(false);
  expect(loadTown(saveTown(t)).town).not.toBeNull();
  nextMonth(t);
  expect(eventOf(t, 'snake')).toMatchObject({ state: 'over', outcome: 'taken' });
  expect(events.thanks).toBeUndefined();
});

test('a no ends it at once, and silence ends it later: both lead to what comes after', () => {
  follows(['refused', 'passed']);
  for (const isSaid of [true, false]) {
    const { t, events } = offered();
    if (isSaid) expect(answerNews(t, 'snake', false)).toBe(true);
    else nextMonth(t);
    expect(events.snake).toMatchObject({ state: 'over', outcome: isSaid ? 'refused' : 'passed' });
    expect(events.thanks).toMatchObject({ state: 'waits', at: t.month() + 36 });
    expect(loadTown(saveTown(t)).town).not.toBeNull();
  }
  follows('passed');
  const { t, events } = offered();
  answerNews(t, 'snake', false);
  expect(events.thanks).toBeUndefined();
});

test(
  'Undo takes an answer back in the same month, with what was drawn from it, and nothing else',
  inOldMoney(() => {
    follows(['refused', 'passed']);
    for (const yes of [true, false]) {
      const { t, events } = offered();
      const before = structuredClone(events.snake);
      answerNews(t, 'snake', yes);
      expect(t.undo()).toBe(true);
      expect(events.snake).toEqual(before);
      expect(events.thanks).toBeUndefined();
      expect(mayAnswer(t, 'snake')).toBe(true);
      answerNews(t, 'snake', yes);
      const answered = structuredClone(events);
      nextMonth(t);
      const later = structuredClone(events);
      t.undo();
      expect(events).toEqual(later);
      expect(Object.keys(answered)).toEqual(Object.keys(later));
    }
  }),
);

test('a save cannot say yes to what nobody offered', () => {
  const { t, events } = offered();
  const read = () => loadTown(saveTown(t)).town;
  events.snake!.taken = START - 1;
  expect(read()).toBeNull();
  events.snake!.taken = START;
  expect(read()).not.toBeNull();
  Object.assign(events.snake!, { state: 'over', outcome: 'refused' });
  expect(read()).toBeNull();
  delete events.snake!.taken;
  expect(read()).not.toBeNull();
});

// The two oldest stories are won by somebody who only does what the sign writer says, and who loses hears of it in time.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { scenarioOf } from '../src/data/scenarios';
import { OLD_STORY } from '../src/data/text/oldStories';
import { MONTH } from '../src/data/year';
import { placeProblem, xyOf } from '../src/sim/ground';
import { buildScenario } from '../src/sim/scenarioTown';
import { guide } from '../src/sim/story';
import type { Town } from '../src/sim/town';
import type { Kind } from '../src/sim/types';
import { obeyStory } from './players/obedientStory';

for (const id of ['creditor', 'bread-for-rome'])
  test(`${id}: the words alone win it, and no task is one that he cannot do`, () => {
    for (const start of [0, 1]) {
      const { report, told } = obeyStory(id, start);
      expect(report?.isWon, `start ${start}`).toBe(true);
      expect(told.filter(({ did }) => did === 'cannot').map(({ task }) => task)).toEqual([]);
      // Each task names a building or a button, and no task is longer than the place has room for.
      for (const { task } of told) expect(task.split(/\s+/).length, task).toBeLessThanOrEqual(14);
    }
  }, 60_000);

const begun = (id: string): Town => {
  const { town } = buildScenario(scenarioOf(id));
  while (town.state.freePlay!.card >= 0) town.nextCard();
  return town;
};
test('who earns too little for the loan hears how much will be missing, years before the last day', () => {
  const t = begun('creditor');
  const book = t.state.freePlay!.scenario!;
  t.state.money = 50;
  for (const b of t.state.blds) if (b.kind === 'kiln' || b.kind === 'family') b.paused = true;
  book.ends = t.month() + 30;
  const say = guide(t)!.say;
  expect(say).toContain('We owe 3,500 before 1 September 25 BCE.');
  expect(say).toMatch(/[\d,]+ coins will be missing/);
  book.ends = t.month() + 60;
  expect(guide(t)!.say).toContain('is on his door');
});
test('each marker of Bread for Rome is a place where the building can stand, and no day in it moves', () => {
  const t = begun('bread-for-rome');
  const task = () => guide(t);
  for (let i = 0; i < 4 * MONTH; i++) {
    if (i % 200 === 0) {
      const now = task();
      if (now?.id.startsWith('story-') && now.tool && now.tool in BUILDINGS && now.place !== undefined)
        expect([undefined, 'money']).toContain(placeProblem(t, now.tool as Kind, ...xyOf(t, now.place)));
      if (now?.tool) expect(now.task).not.toMatch(/BCE|CE\b/);
    }
    t.step();
  }
});
test('a hungry town hears of its food before the goal', () => {
  const t = begun('creditor');
  for (const b of t.state.blds) {
    b.stock = {};
    if (b.kind === 'farm') b.paused = true;
  }
  expect(guide(t)!.id).toBe('hunger');
});
test('the longest words of both guides fit', () => {
  const words = (text: string) => text.split(/\s+/).length;
  expect(words(OLD_STORY.behind(3500, '1 September 22 BCE', 1200))).toBeLessThanOrEqual(25);
  expect(words(OLD_STORY.sent(18, 55, 20))).toBeLessThanOrEqual(25);
});

import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { addScenario, scenarioOf } from '../src/data/scenarios';
import creditor from '../src/data/scenarios/creditor.yaml';
import { readScenario } from '../src/data/scenarios/read';
import { MONTH, SCHEDULE } from '../src/data/year';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, scenarioReport } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';

test('one missed meal counts once for the town, even when homes get worse before the month ends', () => {
  const { town } = buildScenario(scenarioOf('bread-for-rome'));
  town.state.freePlay!.card = -1;
  town.state.tick = SCHEDULE.useUp - 1;
  for (const home of town.state.blds.filter((b) => b.live && b.kind === 'plot')) {
    home.pantry = {};
    home.bad = 1;
  }
  town.step();
  expect(bookOf(town)!.hungryMonths).toBe(1);
  const loaded = loadTown(saveTown(town)).town!;
  while (loaded.state.tick <= MONTH) loaded.step();
  expect(loaded.state.blds.some((b) => b.kind === 'plot' && b.live && b.q === 0)).toBe(true);
  expect(bookOf(loaded)!.hungryMonths).toBe(1);
});

test('missing the fourth meal in the last month costs Rome the victory', () => {
  const { town } = buildScenario(scenarioOf('bread-for-rome'));
  town.state.freePlay!.card = -1;
  const book = bookOf(town)!;
  book.ends = 1;
  book.hungryMonths = 3;
  book.sent.grain = 55 * LOAD;
  town.state.tick = SCHEDULE.useUp - 1;
  town.state.blds.find((b) => b.live && b.kind === 'plot')!.pantry = {};
  while (town.state.tick < MONTH) town.step();
  expect(scenarioReport(town)?.isWon).toBe(false);
  expect(book.hungryMonths).toBe(4);
});

test('a letter that breaks a main limit and ends the game on the same day loses', () => {
  const def = structuredClone(scenarioOf('creditor'));
  def.id = 'last-gift';
  def.goals = [
    { id: 'coins', text: 'Keep at most 2,000 coins', main: true, measure: 'coins', of: 2000, atMost: true },
  ];
  def.moments = [
    {
      id: 'gift',
      when: {},
      from: 'nike',
      says: 'Take these coins.',
      does: { coins: 500, ends: 0 },
      choices: [],
    },
  ];
  addScenario(def);
  const { town } = buildScenario(def);
  town.state.freePlay!.card = -1;
  town.step();
  expect(town.answerLetter()).toBe(true);
  expect(bookOf(town)!.goals.coins).toBe('lost');
  expect(scenarioReport(town)?.isWon).toBe(false);
});

const source = creditor as { goals: object[]; won: object };
const answer = { id: 'yes', button: 'Yes', does: { coins: -4000 } };
const letter = (answers: unknown[]) => ({
  id: 'list',
  when: {},
  from: 'nike',
  says: 'Will you pay?',
  answers,
});
const check = (change: object) =>
  readScenario({
    ...source,
    guide: [],
    won: { ...source.won, you: [] },
    goals: [source.goals[0]],
    moments: [],
    ...change,
  });

test('an answer must be possible with an empty chest and granary', () => {
  const file = check({ moments: [letter([answer, { id: 'no', button: 'No', does: { food: -100 } }])] });
  expect(file.problems.join()).toContain('list');
  expect(file.problems.join()).toContain('neither coins nor food');
  expect(file.def).toBeNull();
});

test('the map must allow free play', () => {
  const file = check({ map: 'arretium', town: [], stock: {} });
  expect(file.problems.join()).toContain('arretium-open');
  expect(file.def).toBeNull();
});

test('each goal needs its own name', () => {
  const file = check({ goals: [source.goals[0], { ...source.goals[0], 'at least': { coins: 1 } }] });
  expect(file.problems.join()).toContain('goals, number 2');
  expect(file.problems.join()).toContain('"loan"');
  expect(file.def).toBeNull();
});

test('each answer needs its own name in this letter only', () => {
  const file = check({ moments: [letter([answer, { id: 'yes', button: 'No' }])] });
  expect(file.problems.join()).toContain('answer 2');
  expect(file.problems.join()).toContain('"yes"');
  expect(file.def).toBeNull();
  expect(
    check({
      moments: [
        letter([{ id: 'wait', button: 'No' }]),
        { ...letter([{ id: 'wait', button: 'Later' }]), id: 'next' },
      ],
    }).problems,
  ).toEqual([]);
});

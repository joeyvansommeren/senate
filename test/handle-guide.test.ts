import { expect, test } from 'bun:test';
import { scenarioOf } from '../src/data/scenarios';
import { MONTH } from '../src/data/year';
import { placeProblem } from '../src/sim/ground';
import { bookOf, scenarioGoals, stepScenario } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { guide, openingCard } from '../src/sim/story';
import { reachPreview } from '../src/ui/reach';

function begin() {
  const { town } = buildScenario(scenarioOf('the-second-handle'));
  while (openingCard(town)) town.nextCard();
  return town;
}

// Exercise the old tower at full capacity without an extra channel. Leave the first site free again.
function allThreePipes() {
  const t = begin();
  t.place('fountain', 17, 25)!.site = 0;
  t.rebuild();
  stepScenario(t);
  expect(t.undo()).toBe(true);
  for (const [month, answer] of [
    [4, 'wait'],
    [8, undefined],
    [12, 'pass'],
    [20, 'yard'],
  ] as const) {
    t.state.tick = month * MONTH;
    stepScenario(t);
    expect(t.answerLetter(answer)).toBe(true);
  }
  return t;
}

test('fountain ticks preview only new short walks, even beside another building site', () => {
  const t = allThreePipes();
  const preview = (x: number) => reachPreview(t, 'fountain', x, 25);
  const first = preview(17);
  expect(first.homes.size).toBe(5);
  expect(first.words).toContain('5 more settled homes within 3 steps');
  expect(first.words).toContain('7 homes within 6 steps');
  expect(t.place('fountain', 17, 25)).toBeTruthy();
  const next = preview(18);
  expect(next.homes.size).toBe(1);
  expect(next.words).toContain('1 more settled home within 3 steps');
  expect([...next.homes].some((id) => first.homes.has(id))).toBe(false);
  expect(t.place('fountain', 18, 25)).toBeTruthy();
  for (let i = 0; i < MONTH; i++) t.step();
  expect(scenarioGoals(t)[0].now).toBe(first.homes.size + next.homes.size);
});

test('a changing roof is absent from the preview, and Keep building restores the usual range', () => {
  const t = begin();
  const first = reachPreview(t, 'fountain', 17, 25);
  const home = t.bld([...first.homes][0])!;
  home.calm = 0;
  expect(reachPreview(t, 'fountain', 17, 25).homes.has(home.id)).toBe(false);
  bookOf(t)!.state = 'won';
  const after = reachPreview(t, 'fountain', 17, 25);
  expect(after.homes.size).toBe(7);
  expect(after.words).toBe('7 homes within 6 steps');
});

test('the guide stops offering a fourth fountain when the old channel is full, even with no walks yet', () => {
  const t = allThreePipes();
  expect(guide(t)?.tool).toBe('fountain');
  for (const [x, y] of [
    [12, 25],
    [32, 24],
    [23, 23],
  ])
    expect(t.place('fountain', x, y)).toBeTruthy();
  expect(placeProblem(t, 'fountain', 17, 25)).toBe('water');
  expect(guide(t)?.tool).toBeUndefined();
  for (let i = 0; i < MONTH; i++) t.step();
  expect(scenarioGoals(t)[0].now).toBe(10);
  expect(guide(t)?.tool).toBeUndefined();
  expect(guide(t)?.say).toContain('10 of 12');
  expect(guide(t)?.task).toContain('channel');
  expect(t.undo()).toBe(true);
  expect(guide(t)?.tool).toBe('fountain');
});

test('when enough doors are near, the guide explains why the count fell as the roofs changed', () => {
  const t = allThreePipes();
  for (const [x, y] of [
    [17, 25],
    [27, 25],
    [27, 28],
  ])
    expect(t.place('fountain', x, y)).toBeTruthy();
  for (let i = 0; i < 3 * MONTH; i++) t.step();
  expect(scenarioGoals(t)[0].now).toBeLessThan(12);
  expect(guide(t)?.tool).toBeUndefined();
  expect(guide(t)?.say).toContain('settle');
});

test('the choice of June closes the December lamp at once and pays only once', () => {
  const t = begin();
  t.state.tick = 4 * MONTH;
  stepScenario(t);
  const lamp = () => scenarioGoals(t).find((goal) => goal.id === 'own')!.state;
  expect(lamp()).toBe('open');
  const before = t.state.money;
  expect(t.answerLetter('early')).toBe(true);
  expect(t.answerLetter('early')).toBe(false);
  expect(t.state.money).toBe(before + 400);
  expect(bookOf(t)!.ends).toBe(29);
  expect(lamp()).toBe('lost');
});

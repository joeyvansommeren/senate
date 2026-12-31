import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { SCENARIOS } from '../src/data/scenarios';
import { MONTH } from '../src/data/year';
import { bookOf, letterNow, stepScenario } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import type { Town } from '../src/sim/town';

// Put each town at its letter, with the earlier post read. Some plans never need these letters.
const letters = [
  'aunt',
  'dozen',
  'loom',
  'heights',
  'watchGift',
  'firstName',
  'lastBowl',
  'smallPayment',
  'painters',
  'doorstep',
  'bothHands',
  'elbow',
];
function ready(id: string) {
  const def = SCENARIOS.find((s) => s.moments.some((m) => m.id === id))!;
  const extra =
    id === 'aunt'
      ? ['kiln 21,22', 'kiln 23,22']
      : id === 'dozen'
        ? ['home 21,22 Plain 2', 'home 23,22 Plain 2']
        : [];
  const { town: t, problems } = buildScenario({ ...def, town: [...def.town, ...extra] });
  expect(problems).toEqual([]);
  const book = bookOf(t)!;
  const { when } = def.moments.find((m) => m.id === id)!;
  expect(when.from).toBe(when.until!);
  t.state.tick = when.from! * MONTH;
  for (const m of def.moments) if (m.from && m.id !== id) book.told[m.id] = 0;
  if (book.loan) book.answers.push('list/strike');
  else book.answers.push(...(when.chosen ?? []));
  book.sent.grain = 20 * LOAD;
  if (book.loan) book.loan.holdsStreet = false;
  const homes = t.state.blds.filter((b) => b.live && b.kind === 'plot');
  if (['bothHands', 'elbow', 'dozen'].includes(id))
    for (const home of homes) Object.assign(home, { q: id === 'elbow' ? 2 : 1, calm: 6 });
  if (id === 'watchGift') for (const b of t.state.blds) b.stock = {};
  return t;
}

for (const id of letters)
  test(`${id} waits only in its month and remembers each answer`, () => {
    const t = ready(id);
    t.state.tick += MONTH;
    stepScenario(t);
    expect(letterNow(t)).toBeNull();
    const first = ready(id);
    stepScenario(first);
    expect(letterNow(first)?.id).toBe(id);
    const choices = letterNow(first)!.choices;
    if (!choices.length) {
      expect(first.answerLetter()).toBe(true);
      return;
    }
    for (const choice of choices) {
      const town = ready(id);
      stepScenario(town);
      const book = bookOf(town)!;
      const { money } = town.state;
      const debt = book.loan?.left;
      expect(town.answerLetter(choice.id)).toBe(true);
      expect(town.state.money).toBe(money + (choice.does.coins ?? 0));
      if (debt) expect(book.loan!.left).toBe(debt + (choice.does.debt ?? 0));
      if (id === 'loom') expect(book.sent.grain).toBe((choice.id === 'food' ? 22 : 20) * LOAD);
      const replies = SCENARIOS.find((s) => s.id === book.id)!.moments.filter(
        (m) => m.when.after?.moment === id,
      );
      expect(replies).toHaveLength(2);
      for (const reply of replies) {
        const month = book.told[id] + reply.when.after!.months;
        town.state.tick = month * MONTH;
        stepScenario(town);
        expect(reply.id in book.told).toBe(reply.when.chosen!.includes(`${id}/${choice.id}`));
      }
    }
  });

const book = (t: Town) => bookOf(t)!;
const moment = (t: Town, id: string) =>
  SCENARIOS.find((s) => s.id === book(t).id)!.moments.find((m) => m.id === id)!;

test('the news from Parthia waits behind another letter, and each answer has its own reply', () => {
  for (const choice of ['go', 'wait']) {
    const t = ready('watchGift');
    delete book(t).told.standards;
    stepScenario(t);
    expect(letterNow(t)?.id).toBe('watchGift');
    t.answerLetter('bake');
    const { until } = moment(t, 'standards').when;
    t.state.tick = until! * MONTH;
    stepScenario(t);
    expect(letterNow(t)?.id).toBe('standards');
    const { money } = t.state;
    t.answerLetter(choice);
    expect(t.state.money).toBe(money - (choice === 'go' ? 40 : 0));
    t.state.tick = (until! + 4) * MONTH;
    stepScenario(t);
    expect(['harbour' in book(t).told, 'nameByGate' in book(t).told]).toEqual([
      choice === 'go',
      choice !== 'go',
    ]);
  }
});

test('an aunt who already lives here sends no answer to the invitation', () => {
  for (const isHere of [true, false]) {
    const t = ready('aunt');
    stepScenario(t);
    expect(letterNow(t)?.says).toContain('Now that we have 3 kilns');
    t.answerLetter('stay');
    if (isHere) t.state.blds.find((b) => b.kind === 'plot' && b.live)!.invited = true;
    t.state.tick += 4 * MONTH;
    stepScenario(t);
    expect(['auntHome' in book(t).told, 'auntStay' in book(t).told]).toEqual([isHere, !isHere]);
  }
});

test('the letters of Cominius are also true when the street is not his any more', () => {
  const t = ready('smallPayment');
  expect(book(t).loan!.holdsStreet).toBe(false);
  for (const id of ['door', 'smallPayment'])
    expect(moment(t, id).says).not.toMatch(/my (street|roof|house)/i);
});

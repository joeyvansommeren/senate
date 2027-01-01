// The scenarios: what the file may say, what the town remembers, and that they can be won in more than one way.
import { expect, test } from 'bun:test';
import { EPISODE_LIST } from '../src/data/episodes';
import { LOAD } from '../src/data/goods';
import { PLAYS } from '../src/data/plays';
import { hasLocalGoals, SCENARIOS, scenarioOf } from '../src/data/scenarios';
import creditorFile from '../src/data/scenarios/creditor.yaml';
import { readScenario } from '../src/data/scenarios/read';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { stockOf } from '../src/sim/goods';
import { closeMonth, lenderTax } from '../src/sim/money';
import { loadTown, saveTown } from '../src/sim/save';
import {
  answerLetter,
  bookOf,
  FILLED,
  letterNow,
  paysLender,
  scenarioReport,
  whyNotAnswer,
} from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { goals, guide, openingCard, wall } from '../src/sim/story';
import { Town } from '../src/sim/town';
import { mostExports, mostLoads, priceOf } from '../src/sim/trade';
import { PLANS, playScenario } from './players/scenario';

const begin = (id: string) => {
  const { town } = buildScenario(scenarioOf(id));
  while (openingCard(town)) town.nextCard();
  return town;
};
const book = (t: Town) => bookOf(t)!;
/** Goes on to the first day of this month since the start. The first letters are only read or refused. */
function goTo(t: Town, month: number) {
  while (t.month() < month) {
    if (letterNow(t)) answerLetter(t, letterNow(t)!.choices.at(-1)?.id);
    t.step();
  }
}
/** A copy of the file with one change. */
const changed = (change: (file: Record<string, unknown>) => void) => {
  const file = structuredClone(creditorFile) as Record<string, unknown>;
  change(file);
  return readScenario(file);
};

// ---------- the file ----------
test('every scenario is right, stands on a town that can exist, and is in the one list of plays', () => {
  expect(PLAYS).toHaveLength(EPISODE_LIST.length + SCENARIOS.length);
  expect(new Set(PLAYS.map(({ id }) => id)).size).toBe(PLAYS.length);
  for (const def of SCENARIOS) {
    expect(buildScenario(def).problems, def.id).toEqual([]);
    for (const [, name] of JSON.stringify(def).matchAll(/\{(\w+)\}/g)) expect(FILLED, def.id).toContain(name);
    // An answer that costs nothing is always there, so that no letter stops the game for ever.
    for (const { id, choices } of def.moments)
      if (choices.length)
        expect(
          choices.some(({ does }) => (does.coins ?? 0) >= 0 && (does.food ?? 0) >= 0),
          id,
        ).toBe(true);
  }
});

test('The Creditor: who empties the sunny side late hears nothing of a last day that is over', () => {
  const t = begin('creditor');
  const sunny = () =>
    t.state.blds.filter((b) => b.kind === 'plot' && b.y >= 21 && b.y <= 23 && b.x >= 13 && b.x <= 30);
  // April 22 BCE: one month after the day that Cominius would write.
  goTo(t, 61);
  while (letterNow(t)) answerLetter(t, letterNow(t)!.choices.at(-1)?.id);
  expect(book(t).state).toBe('open');
  const { ends } = book(t);
  for (const { id } of sunny()) t.state.blds = t.state.blds.filter((b) => b.id !== id);
  t.rebuild();
  for (let i = 0; i < 2 * MONTH; i++) {
    expect(letterNow(t)?.id).not.toBe('empty');
    t.step();
  }
  expect(book(t).ends).toBe(ends);
  expect(book(t).state).toBe('open');
}, 60000);

test('no letter of a story can name a last day that is over when it comes', () => {
  const moments = (file: Record<string, unknown>) =>
    file.moments as { id: string; when: Record<string, unknown> }[];
  const without = (name: string) =>
    changed((file) => {
      delete moments(file).find(({ id }) => id === name)!.when.until;
    }).problems.join('\n');
  for (const name of ['empty', 'sold'])
    expect(without(name)).toContain('This letter can come after the last day that it names.');
  const late = changed((file) => {
    moments(file).find(({ id }) => id === 'empty')!.when.until = 'April 22 BCE';
  });
  expect(late.problems.join('\n')).toContain('This letter can come after the last day that it names.');
});

test('the check says each mistake in plain words, and where it stands', () => {
  const problemsOf = (change: (file: Record<string, unknown>) => void) => changed(change).problems.join('\n');
  expect(problemsOf(() => {})).toBe('');
  expect(problemsOf((file) => Object.assign(file, { name: 'The cook at the far end' }))).toBe('');
  expect(problemsOf((file) => Object.assign(file, { name: 'The cook at the very far end' }))).toContain(
    'This has 7 words. The most is 6.',
  );
  expect(problemsOf((file) => Object.assign(file, { starts: 'Marsh 27 BCE' }))).toContain(
    'starts: "Marsh 27 BCE" is no date.',
  );
  expect(problemsOf((file) => Object.assign(file, { colour: 'red' }))).toContain('I do not know "colour"');
  expect(problemsOf((file) => Object.assign(file, { goals: [] }))).toContain('One goal needs "main: true"');
  const moments = (file: Record<string, unknown>) => file.moments as Record<string, unknown>[];
  const tooLong = problemsOf((file) => {
    const first = moments(file)[0];
    first.says = 'word '.repeat(56);
    const answers = first.answers as Record<string, unknown>[];
    Reflect.set(answers[0], 'then', 'word '.repeat(31));
  });
  expect(tooLong).toContain('This has 56 words. The most is 55.');
  expect(tooLong).toContain('This has 31 words. The most is 30.');
  expect(
    problemsOf((file) => {
      moments(file)[0].when = { after: 'flood + 2 months' };
    }),
  ).toContain('moments, number 1 (list), when, after: There is no moment "flood"');
  expect(
    problemsOf((file) => {
      moments(file)[0].from = 'caesar';
    }),
  ).toContain('"caesar" is not known. Choose from: cominius, nike, cluvii.');
  expect(problemsOf((file) => Object.assign(file, { cards: ['word '.repeat(41)] }))).toContain(
    'This has 41 words. The most is 40.',
  );
  // What is no block or list at all does not stop the reader.
  expect(readScenario('hello').problems.length).toBeGreaterThan(3);
  expect(readScenario(null).def).toBeNull();
});

test('a town that cannot exist is refused line by line', () => {
  const { draft } = changed((file) => {
    file.town = ['street 3,24 to 9,26', 'home 5,22 Rich 2', 'kiln 6,21', 'tavern 9,30', 'home 13,5 Plain 9'];
  });
  const { problems } = buildScenario(draft);
  expect(problems[0]).toContain('town, line 1 "street 3,24 to 9,26": A street goes straight.');
  expect(problems[1]).toContain('"Rich" is no quality');
  expect(problems[2]).toContain('line 3');
  expect(problems[3]).toContain('I do not know "tavern"');
  expect(problems[4]).toContain('1 to 2 floors');
});

// ---------- The Creditor ----------
test('the homes in the street of the lender pay him, and only as long as it is his', () => {
  const t = begin('creditor');
  expect(today(t)).toMatchObject({ month: 3, year: -27 });
  const his = t.state.blds.filter((b) => paysLender(t, b));
  expect(his).toHaveLength(6);
  const taxes = () => t.state.coins?.taxes?.reduce((sum, n) => sum + n, 0) ?? 0;
  const lost = lenderTax(t);
  expect(lost).toBe(48);
  closeMonth(t);
  const before = taxes();
  expect(t.buyStreet()).toBe('');
  expect(book(t).loan).toEqual({ left: 3500, holdsStreet: false });
  expect(lenderTax(t)).toBe(0);
  closeMonth(t);
  expect(taxes() - before).toBeCloseTo(before + lost, 6);
  expect(t.buyStreet()).not.toBe('');
});

test('he gives the street back when 1,500 coins are paid', () => {
  const t = begin('creditor');
  t.state.money = 5000;
  for (let i = 0; i < 2; i++) expect(t.payLoan()).toBe('');
  expect(book(t).loan).toEqual({ left: 2500, holdsStreet: true });
  t.payLoan();
  expect(book(t).loan).toEqual({ left: 2000, holdsStreet: false });
  t.state.money = 499;
  expect(t.payLoan()).toContain('499 coins');
  expect(book(t).loan!.left).toBe(2000);
});

test('the clock waits for the answer to a letter, and an answer that costs too much is not possible', () => {
  const t = begin('creditor');
  while (!letterNow(t)) t.step();
  expect(letterNow(t)).toMatchObject({ id: 'list', from: { name: 'Nike' } });
  expect(today(t)).toMatchObject({ month: 6, year: -27 });
  const { tick } = t.state;
  for (let i = 0; i < 100; i++) t.step();
  expect(t.state.tick).toBe(tick);
  const [strike, wait] = letterNow(t)!.choices;
  t.state.money = 399;
  expect(whyNotAnswer(t, strike)).toContain('399');
  expect(t.answerLetter('strike')).toBe(false);
  expect(t.answerLetter()).toBe(false);
  expect(letterNow(t)).not.toBeNull();
  expect(t.answerLetter(wait.id)).toBe(true);
  t.step();
  expect(t.state.tick).toBe(tick + 1);
  // She asks again after a year, until two names are off the list.
  while (letterNow(t)?.id !== 'list') {
    if (letterNow(t)) t.answerLetter();
    t.step();
  }
  expect(t.month()).toBe(15);
  t.state.money = 1000;
  t.answerLetter('strike');
  expect(goals(t).find(({ id }) => id === 'names')?.state).toBe('done');
  goTo(t, 40);
  expect(book(t).told.list).toBe(15);
});

test('an empty street makes him ask for his coins a year earlier, and no later letter gives that year back', () => {
  const t = begin('creditor');
  for (const b of t.state.blds.filter((home) => paysLender(t, home))) t.remove(b.y * t.map.size + b.x);
  while (!letterNow(t)) t.step();
  expect(letterNow(t)!.id).toBe('empty');
  t.answerLetter();
  expect(book(t).ends).toBe(60);
  goTo(t, 50);
  expect(book(t).answers).toContain('offer/wait');
  expect(book(t).told.sold).toBeDefined();
  expect(book(t).ends).toBe(60);
});

test('who takes the offer of Cominius may have him as a neighbour', () => {
  const t = begin('creditor');
  goTo(t, 44);
  while (letterNow(t)?.id !== 'offer') t.step();
  t.state.money = 2000;
  t.answerLetter('pay');
  expect(book(t).loan!.left).toBe(2500);
  while (letterNow(t)?.id !== 'knock') t.step();
  expect(t.month()).toBe(48);
  t.answerLetter('welcome');
  // There is no empty plot yet. He waits at the gate.
  expect(book(t).coming).toBe(1);
  t.state.money = 2000;
  const plot = t.place('plot', 21, 30)!;
  while (t.month() < 49 && !plot.live) t.step();
  expect(plot.live).toBe(true);
  expect(book(t).coming).toBe(0);
});

test('nothing burns where the file says so, and in the other scenario it can', () => {
  expect([begin('creditor').rules.fire, begin('bread-for-rome').rules.fire]).toEqual([false, true]);
  expect(changed((file) => Object.assign(file, { fire: 'later' })).problems.join()).toContain(
    'Only "no" is possible',
  );
});

// ---------- Bread for Rome ----------
test('what partners buy and pay belongs to the scenario, and free play keeps its own', () => {
  const t = begin('bread-for-rome');
  expect(today(t)).toMatchObject({ month: 3, year: -22 });
  const usual = new Town(t.map, 'freePlay');
  expect([mostLoads(t, 'pisae', 'grain', 'sell'), mostLoads(usual, 'pisae', 'grain', 'sell')]).toEqual([
    40, 0,
  ]);
  expect([priceOf(t, 'grain', 'sell'), priceOf(usual, 'grain', 'sell')]).toEqual([14, 22]);
  expect(mostExports(t)).toBe(60);
  expect(t.setTrade('cortona', 'fish', { kind: 'sell', loads: 0 })).not.toBe('');
  expect(t.setTrade('pisae', 'grain', { kind: 'sell', loads: 2 })).toBe('');
  goTo(t, 6);
  // What left over the edge of the map was sent, and only food counts.
  const sold = t.state.coins!.sold!.reduce((sum, coins) => sum + coins, 0);
  expect(book(t).sent.grain! / LOAD).toBeCloseTo(sold / 14, 6);
  // A year of its own in the books, also in a save.
  expect(loadTown(saveTown(t)).town).not.toBeNull();
});

test('who sends his winter to Rome has less, and then the cups come back', () => {
  const t = begin('bread-for-rome');
  goTo(t, 43);
  while (letterNow(t)?.id !== 'night') t.step();
  const grain = () => stockOf(t, 'grain');
  for (const b of t.state.blds) if (b.kind === 'granary') b.stock = { grain: 100 };
  for (const b of t.state.blds) if (b.kind === 'family') b.stock = { grain: 40 };
  expect(whyNotAnswer(t, letterNow(t)!.choices[0])).toContain('Only 7 loads');
  for (const b of t.state.blds) if (b.kind === 'granary') b.stock = { grain: 300 };
  const [before, sent] = [grain(), book(t).sent.grain ?? 0];
  t.answerLetter('all');
  expect(before - grain()).toBe(8 * LOAD);
  expect(book(t).sent.grain! - sent).toBe(8 * LOAD);
  while (letterNow(t)?.id !== 'cups') t.step();
  const poor = grain();
  t.answerLetter();
  expect(grain() - poor).toBe(12 * LOAD);
});

test('Rome counts on the last day, so that nobody wins before the winter letter', () => {
  const t = begin('bread-for-rome');
  book(t).sent.grain = 100 * LOAD;
  goTo(t, 40);
  expect(scenarioReport(t)).toBeNull();
  // A town that is hungry itself has lost at once.
  book(t).hungryMonths = 4;
  for (let i = 0; i < 40; i++) t.step();
  expect(scenarioReport(t)).toMatchObject({ isWon: false, title: 'Rome did not wait' });
});

test('a scenario is saved with its letter, and a book that is not whole is refused', () => {
  const t = begin('creditor');
  while (!letterNow(t)) t.step();
  const text = saveTown(t);
  const again = loadTown(text).town!;
  expect(letterNow(again)?.id).toBe('list');
  expect(again.state).toEqual(t.state);
  const broken = (change: (save: { state: Town['state'] }) => void) => {
    const save = JSON.parse(text);
    change(save);
    return loadTown(JSON.stringify(save)).town;
  };
  const its = (save: { state: Town['state'] }) => save.state.freePlay!.scenario!;
  expect(broken(() => {})).not.toBeNull();
  expect(broken((save) => Object.assign(its(save), { id: 'atlantis' }))).toBeNull();
  expect(broken((save) => Object.assign(its(save), { letter: 'half' }))).toBeNull();
  expect(broken((save) => Object.assign(its(save), { loan: null }))).toBeNull();
  expect(broken((save) => Object.assign(its(save), { answers: ['list/run'] }))).toBeNull();
  expect(broken((save) => Object.assign(its(save), { state: 'won' }))).toBeNull();
});

test('a scenario has its own guide and goals, and nothing of a new town in free play', () => {
  const t = begin('creditor');
  expect(guide(t)?.task).toContain('Sell pottery');
  goTo(t, 6);
  expect(t.state.freePlay!.deeds).toEqual([]);
  expect(t.state.freePlay!.rank).toBe(0);
  const said = [...wall(t), ...t.state.freePlay!.queue].map(({ key }) => key);
  for (const key of ['arrival', 'vine', 'gravel', 'twoHundred', 'gardens']) expect(said).not.toContain(key);
});

for (const def of SCENARIOS)
  for (const plan of PLANS[def.id] ?? [])
    test(`${def.name}: the ${plan.name} ${plan.wins ? 'wins in time' : 'does not reach it, and hears why'}`, () => {
      const { report, town, log } = playScenario(def, plan);
      expect(town.state.freePlay!.ruined).toBe(false);
      expect(report?.isWon).toBe(!!plan.wins);
      // The book only keeps the last date for Nike. Check every stop, including her earlier visits.
      let last = Number.NEGATIVE_INFINITY;
      for (const line of log) {
        const [month, key] = line.split(' ');
        if (!def.moments.some(({ id, from }) => from && key === `${id}:`)) continue;
        expect(Number(month) - last, line).toBeGreaterThanOrEqual(4);
        last = Number(month);
      }
      if (hasLocalGoals(def)) {
        const { answers, ends, result, told } = book(town);
        for (const [letter, answer] of Object.entries(plan.answers))
          expect(answers).toContain(`${letter}/${answer}`);
        for (const answer of answers) {
          const month = told[answer.split('/')[0]];
          expect(
            def.moments.some(({ id, when }) => when.chosen?.includes(answer) && told[id] > month),
            answer,
          ).toBe(true);
        }
        expect(ends).toBe(plan.answers.keysBack === 'early' ? 20 : def.months);
        expect(town.month()).toBe(ends);
        if (def.id === 'the-white-oar') expect(result!.washed).toBe(Number(plan.name === 'washers'));
        if (def.cartTo !== undefined && plan.wins)
          expect(town.state.freePlay!.crossings?.[0]?.kind).toBe(
            plan.name === 'bridge' ? 'timberHigh' : 'ferry',
          );
        const loaded = loadTown(saveTown(town)).town!;
        expect(loaded).toBeTruthy();
        expect(scenarioReport(loaded)).toEqual(report);
        // A later game in the same town cannot change the count.
        for (let i = 0; i < MONTH; i++) loaded.step();
        expect(scenarioReport(loaded)).toEqual(report);
      }
      if (['bottom-of-a-bowl', 'long-table', 'cook-at-the-far-end'].includes(def.id)) {
        const { answers, told, ends, hungryMonths } = book(town);
        for (const [letter, answer] of Object.entries(plan.answers))
          expect(answers).toContain(`${letter}/${answer}`);
        // Every spring, summer, autumn and winter after the opening has a letter or a decision on the wall.
        for (let season = 3; season < ends; season += 3)
          expect(
            Object.values(told).some((n) => n >= season && n < season + 3),
            `month ${season}`,
          ).toBe(true);
        for (const { id, when } of def.moments)
          if (when.chosen)
            expect(id in told, id).toBe(when.chosen.every((choice) => answers.includes(choice)));
        expect(town.month()).toBe(plan.answers.term === 'early' ? 32 : def.months);
        if (plan.wins) {
          expect(hungryMonths).toBe(0);
          // One player in each town earns both extra lamps. The inland cook wins without either.
          const lamps = report!.goals.filter((goal) => !goal.main && goal.state === 'done');
          if (['oak grove', 'shore', 'nets'].includes(plan.name)) expect(lamps).toHaveLength(2);
          if (plan.name === 'beans') expect(lamps).toHaveLength(0);
        }
      }
      if (plan.wins) {
        // For a fixed count this only checks when the story ends. It cannot say when the town was ready.
        expect(town.month()).toBeGreaterThan(def.months * 0.6);
        expect(report!.you).not.toBe('');
        return;
      }
      expect(report!.title).toBe(def.lost.title);
      expect(goals(town).some(({ main, now, of }) => main && now < of)).toBe(true);
      // The clock may go on, but nothing changes any more.
      const { tick } = town.state;
      for (let i = 0; i < MONTH; i++) town.step();
      expect(town.state.tick).toBeGreaterThan(tick);
      expect(scenarioReport(town)!.isWon).toBe(false);
    }, 30000);

test('at least two different plans win each scenario without counting the guide reader', () => {
  for (const { id } of SCENARIOS)
    expect((PLANS[id] ?? []).filter(({ wins, byGuide }) => wins && !byGuide).length).toBeGreaterThanOrEqual(
      2,
    );
});

// What somebody met who played the first saga by hand, on 1 January 2027. Each test has the number of his finding.
import { beforeAll, expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { LOAD } from '../src/data/goods';
import { mapOf } from '../src/data/maps';
import { SAGAS } from '../src/data/sagas';
import type { Episode } from '../src/data/sagas/form';
import { TERRAIN } from '../src/data/terrain';
import { OFFER_WORDS } from '../src/data/text/gods';
import { SAGA_WORDS } from '../src/data/text/sagas';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { gapTo, placeProblem, tilesIn, whyNot, xyOf } from '../src/sim/ground';
import { nextOffering, offeringProblem } from '../src/sim/offerings';
import { beginSaga, buildEpisode, goOn, sagaGuide, sagaOf, scarSays, waitsForStory } from '../src/sim/saga';
import { feastSays } from '../src/sim/sagaAdvice';
import { bookOf, cardsNow, isGoalGone, letterNow, scenarioReport, stepScenario } from '../src/sim/scenario';
import { isTooLate, monthsToCount } from '../src/sim/stillTime';
import { guide } from '../src/sim/story';
import { newBuilding, Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';

let one: Episode;
let two: Episode;
let three: Episode;
beforeAll(() => {
  [one, two, three] = SAGAS[0].episodes;
});
function read(t: Town) {
  while (t.state.freePlay!.card >= 0) t.nextCard();
  return t;
}

// ---------- 8: what a letter takes as given ----------
interface State {
  landing: boolean;
  /** Finished stages of the port. */
  port: number;
  answers: string[];
}
/** This episode in the town of the first one, with these buildings and these answers, and nothing else told. */
function inState(def: Episode, { landing, port, answers }: State): Town {
  const t = read(beginSaga(SAGAS[0].id));
  const saga = sagaOf(t)!;
  if (def.episode.number > 1) {
    const { town } = buildEpisode({ ...def, map: one.map, episode: { ...def.episode, town: 'new' } });
    Object.assign(saga, { book: town.state.freePlay!.saga!.book, hidden: [] });
  }
  if (landing) {
    t.state.blds.push(Object.assign(newBuilding(9000, 'landing', 24, 45), { site: 0 }));
    t.rebuild();
    t.pave(gapTo(t, new Set(tilesIn(t, 24, 45, BUILDINGS.landing.size)))!);
  }
  if (port) {
    const b = Object.assign(newBuilding(9001, 'port', 10, 45), { site: 0 });
    b.work = { ...b.work!, done: port, running: false, ticksLeft: 0 };
    t.state.blds.push(b);
  }
  t.state.freePlay!.years = [{ from: 0, add: 800 }];
  saga.answers = [...answers];
  t.rebuild();
  return t;
}
/** Every state that the letters of this saga speak of. */
function* states(answers: string[][]): Generator<State> {
  const mixes = answers.reduce<string[][]>(
    (all, ways) => all.flatMap((some) => ways.map((way) => [...some, way])),
    [[]],
  );
  for (const landing of [true, false])
    for (const port of [0, 1, 2, 5])
      for (const mix of mixes) yield { landing, port, answers: mix.filter(Boolean) };
}
/** Words, and what must be so where they stand. The first line that fits a text counts for its word. */
const GIVEN: [RegExp, (now: State & { aside?: number }) => boolean][] = [
  [/no landing/, ({ landing }) => !landing],
  [/at our landing|from your landing|by the landing/, ({ landing }) => landing],
  [/has a place in his boat/, ({ landing }) => landing],
  [/row for us/, ({ landing }) => landing],
  [/each ship that I bring in/, ({ port }) => port >= 1],
  [/We have no port/, ({ port }) => port < 1],
  [/There is a pier and no roof|has a pier and no wall/, ({ port }) => port === 1],
  [/The warehouse stands|The port has a roof/, ({ port }) => port >= 2],
  [/Your wall stands/, ({ port }) => port >= 5],
  [/Your 8 loads stood/, ({ port }) => port < 5],
  [/your channel/, () => false],
  [/Himilco’s ship|Himilco says|I have marked it/, ({ answers }) => answers.includes('basket/fire')],
  [/where your fire was|captain from Utica/, ({ answers }) => answers.includes('basket/fire')],
  [/went on\. Next time/, ({ answers }) => !answers.includes('basket/fire')],
  [/with baskets|for baskets|own hands|same baskets/, ({ answers }) => answers.includes('channel/ours')],
  [/second stool|man on the stool|Their bill|his bill/, ({ answers }) => answers.includes('channel/his')],
  [/Titus’s boat goes out/, ({ answers }) => answers.includes('boat/kept')],
  [/stone with his name/, ({ answers }) => answers.includes('altar/titus')],
  [/40 coins of his own/, ({ answers }) => answers.includes('fee/hand')],
  [/The boat was full/, ({ aside = 0 }) => aside >= 9],
  [/half a boat/, ({ aside = 0 }) => aside < 9],
];
test('8: no letter, line, card, ending or scar takes something as given that did not happen', () => {
  const used = new Set<RegExp>();
  const wrong = new Set<string>();
  const check = (where: string, text: string, now: State & { aside?: number }) => {
    for (const [words, isSo] of GIVEN)
      if (words.test(text)) {
        used.add(words);
        if (!isSo(now)) wrong.add(`${where}: “${text}” with ${JSON.stringify(now)}`);
      }
  };
  const ways = (def: Episode, ids: string[]) =>
    ids.map((id) => [
      '',
      ...def.moments.find((m) => m.id === id)!.choices.map((choice) => `${id}/${choice.id}`),
    ]);
  const plans: [Episode, string[][]][] = [
    [one, ways(one, ['boat', 'altar'])],
    [two, ways(two, ['fee', 'channel', 'basket'])],
    [three, ways(two, ['channel', 'basket'])],
  ];
  for (const [def, mixes] of plans)
    for (const now of states(mixes)) {
      const where = `episode ${def.episode.number}`;
      const fresh = inState(def, now);
      for (const card of cardsNow(fresh)!) check(`${where}, card`, card, now);
      const saga = sagaOf(fresh)!;
      const { book } = saga;
      for (const moment of def.moments) {
        // What comes after another line comes only if that one could come.
        const first = def.moments.find(({ id }) => id === moment.when.after?.moment);
        if (!(first?.when.chosen ?? []).every((answer) => now.answers.includes(answer))) continue;
        // Everything else was told long ago, so only this one can speak.
        book.told = Object.fromEntries(def.moments.filter((m) => m !== moment).map(({ id }) => [id, -100]));
        book.letter = null;
        book.goals = {};
        fresh.state.freePlay!.queue = [];
        fresh.state.tick = ((moment.when.from ?? 0) + 1) * MONTH + 1;
        book.ends = 1000;
        stepScenario(fresh);
        const said =
          letterNow(fresh)?.says ?? fresh.state.freePlay!.queue.find(({ key }) => key === moment.id)?.text;
        if (said) check(`${where}, ${moment.id}`, said, now);
        if (book.state !== 'open') throw new Error(`${where} is over in ${moment.id}`);
      }
      for (const aside of def === three ? [0, 9] : [0])
        for (const state of ['won', 'lost'] as const) {
          // Nobody wins the first one without a landing, or a later one without the port.
          if (state === 'won' && (!now.landing || (def === two && now.port < 2))) continue;
          const t = inState(def, now);
          Object.assign(bookOf(t)!, {
            state,
            result: { months: 20 },
            aside: aside ? { grain: 6 * LOAD, pottery: 2 * LOAD, wood: LOAD } : {},
          });
          const { say, you, thanks } = scenarioReport(t)!;
          for (const text of [say, ...(state === 'won' ? [you, thanks.line] : [scarSays(t)])])
            check(`${where}, ${state}`, text, { ...now, aside });
        }
    }
  expect([...wrong].slice(0, 5)).toEqual([]);
  // Two of these words were taken out, and may not come back.
  expect(GIVEN.filter(([words]) => !used.has(words)).map(([words]) => words.source)).toEqual([
    'row for us',
    'your channel',
  ]);
}, 60000);
test('8: what a letter is about is there before the letter comes', () => {
  // A guard that asks for a building keeps its letter back until that one stands.
  const fee = inState(two, { landing: true, port: 0, answers: [] });
  const book = bookOf(fee)!;
  book.told = Object.fromEntries(two.moments.filter(({ id }) => id !== 'fee').map(({ id }) => [id, -100]));
  fee.state.tick = 6 * MONTH + 1;
  stepScenario(fee);
  expect(letterNow(fee)).toBeNull();
});

test('11: who plays Arria is called "you"', () => {
  for (const def of SAGAS[0].episodes)
    expect(JSON.stringify(def).replace('You are Arria', '')).not.toContain('Arria');
});

/** The first episode is over with this, after so many months, and nobody is answered but with the last words. */
function overAfter(months: number, state: 'won' | 'lost', result = {}): Town {
  const t = read(beginSaga(SAGAS[0].id));
  live(t, months);
  Object.assign(bookOf(t)!, { state, letter: null, result: { months, ...result } });
  return t;
}
function live(t: Town, months: number) {
  for (let i = 0; i < months * MONTH; ) {
    const letter = letterNow(t);
    if (letter) t.answerLetter(letter.choices.at(-1)?.id);
    else {
      t.step();
      i++;
    }
  }
}
test('10: a loss counts no more than was asked for, as its list does', () => {
  const t = overAfter(3, 'lost', { plainPeople: 300, 'made:fish': 4 });
  const { say } = scenarioReport(t)!;
  expect(say).toContain('200 of 200 people');
  expect(say).toContain('4 of 10 loads');
});
test('10: the first of March is a day in March, also when the saga is late', () => {
  // The second count: November 6 CE. The next episode wanted to begin in March of that year.
  const t = overAfter(32, 'lost');
  expect(today(t).month).toBe(11);
  expect(waitsForStory(t)).toBe(false);
  live(t, 4);
  expect(today(t).month).toBe(3);
  expect(waitsForStory(t)).toBe(true);
  expect(sagaOf(goOn(t, { withScar: true })!)!.late).toBe(1);
});
test('12: at the door somebody pays the debt, and says what he wants for it', () => {
  const says = (money: number) => {
    const t = overAfter(3, 'lost');
    t.state.money = money;
    goOn(t, { withScar: true });
    return t.state
      .freePlay!.queue.filter(({ key }) => key.startsWith('gate-'))
      .map(({ text }) => text)
      .join(' ');
  };
  expect(says(-564)).toMatch(/Saturius paid .* 1500 coins/);
  expect(says(200)).toContain('Do not ask where');
  expect(says(3000)).not.toMatch(/coins/);
});

// ---------- what the guide knows ----------
function stand(t: Town, kind: Bld['kind'], x: number, y: number, more: Partial<Bld> = {}): Bld {
  const b = Object.assign(newBuilding(t.state.next++, kind, x, y), { site: 0, ...more });
  t.state.blds.push(b);
  t.rebuild();
  return b;
}
/** The third episode, with a temple of Portunus whose doors are open, on a day of this month. */
function withTemple(month: number): { t: Town; temple: Bld } {
  const t = inState(three, { landing: true, port: 2, answers: [] });
  sagaOf(t)!.book.told = Object.fromEntries(three.moments.map(({ id }) => [id, -100]));
  const temple = stand(t, 'portunus', 30, 28);
  temple.work = { ...temple.work!, done: 4, running: false, ticksLeft: 0 };
  temple.god = { ...temple.god!, opened: 0 };
  stand(t, 'granary', 54, 36, { stock: { grain: 40 * LOAD } });
  t.state.money = 3000;
  t.state.tick = (month - 3) * MONTH + 1;
  t.revision++;
  return { t, temple };
}
test('3: an offering after the feast is for the next one, he says so before the click, and it can be given', () => {
  const { t, temple } = withTemple(10);
  const god = 'portunus';
  expect(feastSays(t, god)).toMatch(/feast of this year is over.* 17 August/);
  // Two years after the last offering is a rule of the free town. Here the goal waits for it.
  t.state.freePlay!.gods = { rest: {}, last: { god: 'mercury', month: t.month() } };
  expect(nextOffering(t)).toBe(0);
  expect(offeringProblem(t, temple)).not.toBe(OFFER_WORDS.rests);
  t.state.freePlay!.gods.last = { god, month: t.month() };
  expect(nextOffering(t)).toBeGreaterThan(t.month());
  expect(feastSays(t, god)).toMatch(/offering is given.* 17 August/);
  expect(sagaGuide(t)!.task).toBe(feastSays(t, god));
  // In spring nobody needs the sentence, and an offering that was too long ago is given again.
  const { t: spring } = withTemple(5);
  expect(feastSays(spring, god)).toBe('');
});
test('4: three months before a feast that counts, nothing but hunger goes before it', () => {
  const { t, temple } = withTemple(7);
  temple.work = { ...temple.work!, done: 3, running: true, ticksLeft: 100 };
  t.state.money = -119;
  t.revision++;
  expect(guide(t)!.task).toContain('temple of Portunus is being built');
});
test('5: a port that is being built is no port to place, and an order says what it keeps', () => {
  const t = inState(two, { landing: true, port: 0, answers: [] });
  const port = stand(t, 'port', 10, 45);
  port.work = { ...port.work!, done: 0, running: true, ticksLeft: 500 };
  t.revision++;
  expect(sagaGuide(t)!.task).toContain('The port is being built');
  const first = inState(one, { landing: true, port: 0, answers: [] });
  stand(first, 'granary', 54, 36, { stock: { fish: 2 * LOAD } });
  stand(first, 'food', 50, 31);
  expect(sagaGuide(first)!.task).toContain('Sell fish to Cortona');
  first.setTrade('cortona', 'fish', { kind: 'sell', loads: 2 });
  expect(sagaGuide(first)!.task).toContain('It keeps 2 loads of fish here, and you have 2');
  first.setTrade('cortona', 'fish', { kind: 'sell', loads: 0 });
  expect(sagaGuide(first)!.task).toContain('next cart from Cortona');
});
test('6: a landing without a granary asks for the granary, also in hunger', () => {
  const t = inState(one, { landing: true, port: 0, answers: [] });
  expect(guide(t)).toMatchObject({ tool: 'granary' });
  for (const b of t.state.blds) b.stock = {};
  t.revision++;
  expect(guide(t)).toMatchObject({ tool: 'granary' });
});
test('7: the first hungry month says so, and why', () => {
  const t = inState(one, { landing: false, port: 0, answers: [] });
  const notices = () =>
    [...t.state.freePlay!.queue, ...t.state.freePlay!.wall].filter(({ key }) => key.startsWith('hungry-'));
  for (let i = 0; i < 12 * MONTH && !bookOf(t)!.hungryMonths; i++) {
    if (letterNow(t)) t.answerLetter(letterNow(t)!.choices.at(-1)?.id);
    else t.step();
  }
  expect(bookOf(t)!.hungryMonths).toBe(1);
  expect(notices()).toHaveLength(1);
  expect(notices()[0].text).toBe(SAGA_WORDS.hungry.far);
  live(t, 3);
  expect(notices().length).toBeLessThanOrEqual(1);
});
test('9: salt pans on the wrong ground ask for sand and for the street, in every town', () => {
  const t = new Town(mapOf('river-mouth'), 'freePlay');
  const says = new Set<string>();
  for (let tile = 0; tile < t.map.size ** 2; tile++) {
    const [x, y] = xyOf(t, tile);
    if (!tilesIn(t, x, y, BUILDINGS.pans.size).some((one) => t.map.terrain[one] === TERRAIN.sand)) continue;
    const why = whyNot(t, 'pans', x, y);
    says.add(why);
    if (placeProblem(t, 'pans', x, y) === 'terrain') expect(why).toMatch(/^Needs sand.* street/);
  }
  expect([...says].join()).not.toMatch(/Sea water|farmland/);
});
test('15: after the turn the next stage of the port says that no goal asks for it', () => {
  const t = inState(three, { landing: true, port: 4, answers: [] });
  const port = t.listOf('port', ['port'])[0];
  expect(isGoalGone(t, port)).toBe(false);
  sagaOf(t)!.book.told = { noStone: 0 };
  sagaOf(t)!.book.turned = { month: 0, easier: [] };
  expect(isGoalGone(t, port)).toBe(true);
  expect(isGoalGone(t, t.listOf('landing', ['landing'])[0])).toBe(false);
});
test('2: two months before the count are too few for a port, and a year is not', () => {
  const t = inState(two, { landing: true, port: 0, answers: [] });
  t.state.tick = 10 * MONTH;
  expect([isTooLate(t), monthsToCount(t)]).toEqual([false, 14]);
  t.state.tick = 22 * MONTH;
  expect([isTooLate(t), monthsToCount(t)]).toEqual([true, 2]);
  // With the port almost ready and its people there, January is a good way back.
  const near = inState(two, { landing: true, port: 1, answers: [] });
  const port = near.listOf('port', ['port'])[0];
  port.work = { ...port.work!, running: true, ticksLeft: 100 };
  near.state.tick = 22 * MONTH;
  for (const b of near.state.blds) if (b.live) b.floors = 6;
  near.revision++;
  expect(isTooLate(near)).toBe(false);
  // The feast of August is over, and the count is in December.
  const feast = withTemple(10).t;
  feast.state.tick = 19 * MONTH;
  expect(isTooLate(feast)).toBe(true);
});

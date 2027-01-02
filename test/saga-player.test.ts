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
import { godPlaces, godProblem, godTemples } from '../src/sim/gods';
import { gapTo, placeProblem, tilesIn, whyNot, xyOf } from '../src/sim/ground';
import { waitsForFood } from '../src/sim/homes';
import { yieldAt } from '../src/sim/land';
import { nearPlaces, wantedOf } from '../src/sim/nearPlaces';
import { nextOffering, offeringProblem } from '../src/sim/offerings';
import { whyNoRaft } from '../src/sim/otherTown';
import { beginSaga, buildEpisode, goOn, sagaGuide, sagaOf, scarSays, waitsForStory } from '../src/sim/saga';
import { feastSays } from '../src/sim/sagaAdvice';
import { loadTown } from '../src/sim/save';
import {
  bookOf,
  cardsNow,
  isGoalGone,
  letterNow,
  playOf,
  scenarioGoals,
  scenarioReport,
  stepScenario,
  whyNotAnswer,
} from '../src/sim/scenario';
import { isTooLate, monthsToCount } from '../src/sim/stillTime';
import { guide } from '../src/sim/story';
import { isCutOff } from '../src/sim/story/advice';
import { newBuilding, Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { asPerson, playRivers, RIVER_ROADS } from './players/rivers';
import { packedTowns } from './released-towns';

let one: Episode;
let two: Episode;
let three: Episode;
let five: Episode;
beforeAll(() => {
  [one, two, three] = SAGAS[0].episodes;
  five = SAGAS[0].episodes.find(({ episode }) => episode.number === 5)!;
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
  [
    /river with baskets|for baskets|own hands|same baskets/,
    ({ answers }) => answers.includes('channel/ours'),
  ],
  [/second stool|man on the stool|Their bill|his bill/, ({ answers }) => answers.includes('channel/his')],
  [/Titus’s boat goes out/, ({ answers }) => answers.includes('boat/kept')],
  [/stone with his name/, ({ answers }) => answers.includes('altar/titus')],
  [/40 coins of his own/, ({ answers }) => answers.includes('fee/hand')],
  [
    /eight letters|name that is not yours|counted our ships|his 40 coins/,
    ({ answers }) => answers.includes('name/his'),
  ],
  [/good blocks lie under|ox of Larcius/, ({ answers }) => answers.includes('where/hill')],
  [/oak will make good boxes|fish hall/, ({ answers }) => answers.includes('where/valley')],
  [/ox of Larcius/, ({ answers }) => answers.includes('crooked/ox') || answers.includes('short/ox')],
  [/last seven loads/, ({ answers }) => answers.includes('halls/baskets')],
  [/other two loads of the fish hall/, ({ answers }) => answers.includes('rubble/baskets')],
  [/^I have paid/, ({ answers }) => answers.includes('fee/hand')],
  [/have not half/, ({ answers }) => !answers.includes('fee/hand')],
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
    [five, [...ways(three, ['where']), ...ways(two, ['fee']), ...ways(five, ['name', 'crooked', 'rubble'])]],
    [five, [...ways(three, ['where']), ...ways(five, ['short', 'halls'])]],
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
  const t = overAfter(3, 'lost', { people: 300, 'made:fish': 4 });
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
  // He does not wait with his hands in his lap: the day stands at the goal, and the guide goes on with the homes.
  expect(goalNamed(t, 'feast').note).toContain('17 August');
  expect(sagaGuide(t)!.task).toContain('House plots');
  // In spring nobody needs the sentence, and an offering that was too long ago is given again.
  const { t: spring } = withTemple(5);
  expect(feastSays(spring, god)).toBe('');
});
test('4: three months before a feast that counts, nothing but hunger goes before it', () => {
  const { t, temple } = withTemple(7);
  temple.work = { ...temple.work!, done: 3, running: true, ticksLeft: 100 };
  t.state.money = -119;
  t.revision++;
  expect(guide(t)!.task).toContain('temple of Portunus');
});
test('5: a port that is being built is no port to place, and an order says what it keeps', () => {
  const t = inState(two, { landing: true, port: 0, answers: [] });
  const port = stand(t, 'port', 10, 45);
  port.work = { ...port.work!, done: 0, running: true, ticksLeft: 500 };
  t.revision++;
  // No street comes to it here, and that goes before the goods.
  expect(sagaGuide(t)).toMatchObject({ tool: 'street', task: expect.stringContaining('the port') });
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
  expect(notices()[0].text).toBe(`${SAGA_WORDS.hungry.far} ${SAGA_WORDS.hungry.last}`);
  live(t, 3);
  expect(notices().length).toBeLessThanOrEqual(2);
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

// ---------- review 51: the whole saga by hand, on 481b42bc ----------
const goalNamed = (t: Town, id: string) => scenarioGoals(t).find((goal) => goal.id === id)!;
test('51, 1: the goal of the feast says its day, and which count that day belongs to', () => {
  const { t } = withTemple(5);
  expect(goalNamed(t, 'feast').note).toMatch(/^The feast is on 17 August, \d+ CE\.$/);
  // October of the second year: the count of December comes before the next feast.
  const late = withTemple(5).t;
  late.state.tick = 19 * MONTH;
  expect(goalNamed(late, 'feast').note).toMatch(
    /^The feast is on 17 August, .* The count comes again on 1 December /,
  );
  sagaOf(late)!.book.missed = true;
  expect(goalNamed(late, 'feast').note).not.toContain('again');
});
test('51, 2: without a quay that works the guide says what Portunus wants', () => {
  const t = inState(three, { landing: true, port: 0, answers: [] });
  expect(sagaGuide(t)).toMatchObject({ tool: 'port' });
  expect(sagaGuide(t)!.task).toContain('Portunus wants a quay that works');
});
test('51, 3: while he waits for the feast the guide works on people and cargo, and names what is missing', () => {
  const { t } = withTemple(5);
  t.state.tick = 14 * MONTH;
  const { book } = sagaOf(t)!;
  book.turned = { month: 12, easier: [] };
  t.state.freePlay!.gods = { rest: {}, last: { god: 'portunus', month: t.month() } };
  book.aside = { grain: LOAD, wood: LOAD };
  expect(goalNamed(t, 'aside').note).toBe('Missing: 5 food, 2 pottery');
  // The cargo goes before one more home, also a year before the count.
  expect(sagaGuide(t)!.task).toContain('5 food, 2 pottery');
  t.state.tick = 12 * MONTH + 1;
  expect(sagaGuide(t)!.task).toContain('5 food, 2 pottery');
  // With everything on board it is the turn of the homes.
  book.aside = { grain: 6 * LOAD, pottery: 2 * LOAD, wood: LOAD };
  book.goals.aside = 'done';
  expect(sagaGuide(t)!.task).toContain('House plots');
});
test('51, 5: a pier and a temple that are ready only after the feast leave too little time', () => {
  const t = inState(three, { landing: true, port: 0, answers: [] });
  t.state.tick = 10 * MONTH;
  for (const b of t.state.blds) if (b.live) b.floors = 8;
  t.revision++;
  expect(isTooLate(t)).toBe(true);
  // With the port there is time for the temple alone.
  const near = inState(three, { landing: true, port: 1, answers: [] });
  near.state.tick = 10 * MONTH;
  for (const b of near.state.blds) if (b.live) b.floors = 8;
  near.revision++;
  expect(isTooLate(near)).toBe(false);
});
test('51, 6: the last hungry month that is allowed says so, and the next one says that the goal is gone', () => {
  const t = inState(one, { landing: false, port: 0, answers: [] });
  const notices = () =>
    [...t.state.freePlay!.queue, ...t.state.freePlay!.wall].filter(({ key }) => key.startsWith('hungry-'));
  for (let i = 0; i < 24 * MONTH && bookOf(t)!.hungryMonths < 2; i++) {
    if (letterNow(t)) t.answerLetter(letterNow(t)!.choices.at(-1)?.id);
    else t.step();
  }
  const says = notices().map(({ text }) => text);
  expect(says.some((text) => text.includes(SAGA_WORDS.hungry.last))).toBe(true);
  expect(says.some((text) => text.includes(SAGA_WORDS.hungry.gone))).toBe(true);
});
test('51, 8 to 10: a debt goes before old stones, a letter names it, and a loss has no advice', () => {
  const t = inState(two, { landing: true, port: 2, answers: [] });
  t.state.tick = 5 * MONTH + 1;
  t.state.money = -158;
  t.revision++;
  expect(guide(t)!.task).not.toMatch(/conduit/i);
  expect(whyNotAnswer(t, { id: 'x', button: 'x', does: { coins: -40 } })).toBe('The town owes 158 coins.');
  Object.assign(bookOf(t)!, { state: 'lost', result: { months: 20 } });
  t.revision++;
  expect(guide(t)).toBeNull();
});

test('episode 5: wood for the captain has a day of its own, so it goes before the tower', () => {
  const t = inState(five, { landing: true, port: 2, answers: ['where/hill'] });
  const { book } = sagaOf(t)!;
  book.told = Object.fromEntries(five.moments.map(({ id }) => [id, -100]));
  expect(guideAt(t, 20).task).toContain("Builders' camp");
  book.turned = { month: 28, easier: [] };
  expect(guideAt(t, 28).task).toContain('Set aside 4 wood');
  const { note, day } = goalNamed(t, 'fire');
  expect(note).toBe('Missing: 4 wood, or a light that burns');
  expect(day).toMatch(/^1 November \d+ CE$/);
  // The letter says what the fire is for, and a line comes in the last month in which it helps.
  const late = five.moments.find(({ id }) => id === 'late')!;
  expect(late.says).toMatch(/A fire would show me where the sand ends/);
  const [fire] = five.episode.turn!.new;
  const month = five.moments.find(({ id }) => id === 'month')!;
  expect([fire.before! - month.when.from!, fire.before! - late.when.from!]).toEqual([1, 4]);
});
// ---------- review 52: Codex about the fourth episode ----------
const guideAt = (t: Town, month: number) => {
  t.state.tick = month * MONTH + 1;
  t.revision++;
  return sagaGuide(t)!;
};
test('52, 6: the offering goes before the cargo until it is given, also when August is near', () => {
  const { t } = withTemple(5);
  const { book } = sagaOf(t)!;
  book.turned = { month: 12, easier: [] };
  for (const month of [13, 15, 17])
    expect(guideAt(t, month).task, `month ${month}`).toContain('Give 2 loads of grain');
});
test('52, 7 and 12: the other town hears of the quay in its second March, and nobody asks for hands that are there', () => {
  for (const file of ['4-hill', '4-valley']) {
    const def = SAGAS[0].episodes.find(({ episode }) => episode.file === file)!;
    const { town: t } = buildEpisode(def);
    sagaOf(t)!.book.told = Object.fromEntries(def.moments.map(({ id }) => [id, -100]));
    while (t.state.freePlay!.card >= 0) t.nextCard();
    for (const b of t.state.blds) if (b.kind === 'plot') Object.assign(b, { live: true, q: 1, floors: 3 });
    stand(t, 'forester', 30, 12);
    for (const month of [1, 6, 11])
      expect(guideAt(t, month).task, `${file}, month ${month}`).not.toMatch(/Place a Quay/);
    expect(guideAt(t, 12).task, file).toMatch(/Place a Quay/);
    expect(JSON.stringify(def.guide)).not.toContain('four more hands');
  }
});
test('52, 10 and 13: nobody complains of rafts that have not left, or has cut blocks that are not there', () => {
  const valley = SAGAS[0].episodes.find(({ episode }) => episode.file === '4-valley')!;
  const { town: t } = buildEpisode(valley);
  const { book } = sagaOf(t)!;
  while (t.state.freePlay!.card >= 0) t.nextCard();
  book.letter = 'ford';
  expect(letterNow(t)!.says).toContain('will tear up the ford');
  book.sentHome = { wood: 2 * LOAD };
  expect(letterNow(t)!.says).toContain('Your rafts tear up the ford');
  const hill = SAGAS[0].episodes.find(({ episode }) => episode.file === '4-hill')!;
  const paid = hill.moments.find(({ id }) => id === 'block')!.choices.find(({ id }) => id === 'under')!;
  expect(paid.tells).not.toMatch(/and cut all five/);
});
test('52, 11: the panel of the raft names the wood that stays, and the months in which it goes', () => {
  expect(SAGA_WORDS.raft.says(0)).not.toContain('stay');
  expect(SAGA_WORDS.raft.says(2)).toContain('2 loads of wood stay here');
  expect(SAGA_WORDS.raft.says(0)).toMatch(/March to October/);
});

// ---------- review 53: the fourth episode by hand. These are his own towns. ----------
const byHand = async (name: 'end' | 'start' | 'bad') =>
  loadTown((await Bun.file('test/fixtures/valley-by-hand.json').json())[name]).town!;
test('53, 1: seven homes with one floor say what they wait for: food', async () => {
  const t = await byHand('end');
  const waits = t.state.blds.filter((b) => b.kind === 'plot' && waitsForFood(t, b));
  expect(waits).toHaveLength(7);
  const { task } = sagaGuide(t)!;
  expect(task).toContain('7 homes');
  expect(task).toContain('food');
  expect(task).not.toContain('Check streets');
});
test('53, 1: new plots that no street joins with the gate are named, as in the third episode', async () => {
  const t = await byHand('end');
  const lost = stand(t, 'plot', 40, 8);
  expect(isCutOff(t, lost)).toBe(true);
  expect(sagaGuide(t)).toMatchObject({ tool: 'street' });
});
test('53, 2: everybody who lives in the town counts, as in the bar', () => {
  for (const def of SAGAS[0].episodes) {
    expect(JSON.stringify([def.goals, def.guide]), def.id).not.toContain('plainPeople');
    expect(JSON.stringify(def), def.id).not.toMatch(/Plain homes/);
  }
});
test('53, 3: the places for a forester are those with the best wood for a fair street, and say how much', async () => {
  const t = await byHand('start');
  const places = nearPlaces(t, t.map.gate, wantedOf(t, 'forester'));
  const given = places.map(({ tile }) => yieldAt(t, 'forester', ...xyOf(t, tile))!.units);
  expect(places.map(({ units }) => units)).toEqual(given);
  expect(Math.max(...given)).toBeGreaterThanOrEqual(200);
  expect(given[0]).toBe(Math.max(...given));
  expect(places[0].coins).toBeLessThanOrEqual(40);
});
test('53, 4, 5 and 10: what is there is not asked for, and the forester is not forgotten', async () => {
  const hill = SAGAS[0].episodes.find(({ episode }) => episode.file === '4-hill')!;
  const { town: t } = buildEpisode(hill);
  while (t.state.freePlay!.card >= 0) t.nextCard();
  sagaOf(t)!.book.told = Object.fromEntries(hill.moments.map(({ id }) => [id, -100]));
  for (const b of t.state.blds) if (b.kind === 'plot') Object.assign(b, { live: true, q: 1, floors: 4 });
  t.revision++;
  expect(guideAt(t, 6)).toMatchObject({ task: expect.stringContaining('Wait for March') });
  expect(guideAt(t, 6).tool).toBeUndefined();
  const quay = stand(t, 'quay', 20, 45);
  quay.site = 300;
  t.revision++;
  expect(guideAt(t, 13).task).toContain('The quay is being built');
  expect(whyNoRaft(t)).toBe(SAGA_WORDS.raft.site);
  const bad = await byHand('bad');
  expect(bad.listOf('forester', ['forester'])).toHaveLength(0);
  for (const b of bad.state.blds) b.stock = { ...b.stock, ...(b.kind === 'granary' && { grain: 30 * LOAD }) };
  bad.revision++;
  expect(sagaGuide(bad)).toMatchObject({ tool: 'forester' });
});
test('53, 6: with nothing built, January leaves too little time', async () => {
  const bad = await byHand('bad');
  expect(isTooLate(bad)).toBe(true);
});
test('53, 7 and 9: no thread that nobody tied, and no number of loads in a sentence', () => {
  for (const def of SAGAS[0].episodes.filter(({ episode }) => episode.number === 4)) {
    expect(def.guide.map(({ say }) => say).join()).not.toContain('{sentHome}');
    for (const { id, choices } of def.moments)
      for (const { tells = '' } of id === 'oaks' ? [] : choices) expect(tells).not.toMatch(/thread|acorns/);
  }
});

// ---------- kinder numbers for episodes 2 and 3 ----------
test('who comes into the third episode with few people can build the temple that it asks for, and keeps it', () => {
  const three = SAGAS[0].episodes[2];
  const { town: t } = buildEpisode({
    ...three,
    map: SAGAS[0].episodes[0].map,
    episode: { ...three.episode, town: 'new' },
  });
  while (t.state.freePlay!.card >= 0) t.nextCard();
  t.state.freePlay!.rank = 0;
  t.state.money = 5000;
  t.revision++;
  expect(godPlaces(t)).toBe(1);
  expect(godProblem(t, { kind: 'venus', x: 1, y: 1 })).toBe('godPlaces');
  expect(godProblem(t, { kind: 'portunus', x: 1, y: 1 })).not.toBe('godPlaces');
  const temple = stand(t, 'portunus', 1, 1);
  t.revision++;
  expect(godTemples(t)).toEqual([temple]);
  // The feast is over, and later the town goes on alone.
  sagaOf(t)!.book.goals.feast = 'done';
  expect(godTemples(t)).toEqual([temple]);
  delete t.state.freePlay!.saga;
  t.state.freePlay!.wasSaga = true;
  expect(godTemples(t)).toEqual([temple]);
  expect(godPlaces(new Town(t.map, 'freePlay'))).toBe(0);
});
test('a town of the first release in the middle of episode 2 or 3 hears the kinder number everywhere', async () => {
  const towns = (await packedTowns()).filter(({ save }) =>
    /\/[23]$/.test(save.state.freePlay?.saga?.book.id ?? ''),
  );
  expect(towns.length).toBeGreaterThan(2);
  for (const { name, save } of towns) {
    const t = loadTown(JSON.stringify(save)).town!;
    expect(goalNamed(t, 'people').of, name).toBe(240);
    const { def } = playOf(t)!;
    expect(JSON.stringify([def.cards, def.guide, def.lost]), name).not.toMatch(/[34]00/);
    // Each of them could build the temple, also the small one without a rank.
    if (def.id.endsWith('/3')) expect(godPlaces(t), name).toBe(1);
    Object.assign(sagaOf(t)!.book, { state: 'lost', letter: null });
    expect(scenarioReport(t)!.say, name).toMatch(/240/);
  }
});
test('a person wins episodes 2 and 3 at the first count, on both roads', () => {
  const plays = RIVER_ROADS.slice(0, 2).flatMap((plan) => playRivers(asPerson(plan), 0, 3).slice(1));
  expect(plays.map(({ isWon, town }) => isWon && !sagaOf(town)!.book.missed)).toEqual([
    true,
    true,
    true,
    true,
  ]);
}, 120000);

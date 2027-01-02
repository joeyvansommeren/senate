// What review 45 found in the sagas. Each test carries the number of its point, and failed before the repair.
import { beforeAll, expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { addSaga, SAGAS } from '../src/data/sagas';
import type { Episode, SagaDef } from '../src/data/sagas/form';
import { readSaga } from '../src/data/sagas/read';
import { addScenario } from '../src/data/scenarios';
import type { Does } from '../src/data/scenarios/form';
import { SAGA_WORDS } from '../src/data/text/sagas';
import { MONTH } from '../src/data/year';
import { asideNow, asideRows, setAside, takeBack } from '../src/sim/aside';
import { dateAt, today } from '../src/sim/calendar';
import { forecasting, isForecastNew } from '../src/sim/farms';
import { freeCards } from '../src/sim/freePlay';
import { foodUnits, add as put, stockOf } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { isHidden } from '../src/sim/hidden';
import { buildEpisode, goOn, keepTown, lookAtGate, nextEpisode, sagaOf } from '../src/sim/saga';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, letterNow, scenarioGoals, scenarioReport, whyNotAnswer } from '../src/sim/scenario';
import { addNotice } from '../src/sim/story/wall';
import { showsTaxes } from '../src/sim/taxes';
import { newBuilding, Town } from '../src/sim/town';
import type { Good } from '../src/sim/types';
import { isAt } from '../src/ui/saveNames';
import { filesIn } from '../tools/saga';
import { GOODS_BOOK, TownLaw } from './law';
import { asPerson, playRivers, RIVER_ROADS, type RiverPlan } from './players/rivers';
import { fillBoat, playEpisode } from './players/saga';

let files: Record<string, Record<string, unknown>>;
beforeAll(async () => {
  files = (await filesIn('test/sagas/two-doors')).files as typeof files;
});
/** The small saga with some lines changed, under a name of its own. */
let count = 0;
function change(one: object = {}, two: object = {}, saga: object = {}) {
  const id = `repairs-${count++}`;
  const read = readSaga({
    saga: { ...files.saga, id, ...saga },
    1: { ...files['1'], ...one },
    2: { ...files['2'], ...two },
  });
  if (read.def) addSaga(read.def);
  return { ...read, all: [...read.problems, ...read.notYet].join('\n') };
}
const sagaWith = (one: object = {}, two: object = {}): SagaDef => {
  const { def, all } = change(one, two);
  expect(all).toBe('');
  return def!;
};
const live = (t: Town, ticks: number) => {
  for (let i = 0; i < ticks; i++) t.step();
};
function begin(saga: SagaDef): Town {
  const t = buildEpisode(saga.episodes[0]).town;
  while (t.state.freePlay!.card >= 0) t.nextCard();
  return t;
}
/** The first episode as if it were over on this tick. */
function over(t: Town, state: 'won' | 'lost' = 'won') {
  const book = bookOf(t)!;
  Object.assign(book, { state, letter: null, result: { months: t.month() } });
  book.answers = ['key/keeps'];
  return t;
}
function until(t: Town, letter: string) {
  for (let i = 0; i < 30 * MONTH && letterNow(t)?.id !== letter; i++)
    if (letterNow(t)) t.answerLetter(letterNow(t)!.choices[0]?.id);
    else t.step();
  expect(letterNow(t)?.id).toBe(letter);
}
const noStores = (t: Town, ...kinds: string[]) => {
  for (const b of t.state.blds.filter(({ kind }) => kinds.includes(kind))) t.remove(tileAt(t, b.x, b.y));
};
const waits = (t: Town) => t.state.freePlay!.atGate ?? {};

// ---------- saves, winter and the years ----------
test('1: the look ahead ends also when the town waits for the next episode', () => {
  for (const months of [34, 40]) {
    const t = over(begin(sagaWith()));
    live(t, months * MONTH + 5);
    let steps = 0;
    for (const _ of forecasting(t)) if (++steps > 4000) break;
    expect(steps).toBeLessThan(4000);
    expect(isForecastNew(t)).toBe(true);
  }
});
test('2: winter between two episodes ruins nobody, and the promised coins are there in March', () => {
  const t = begin(sagaWith());
  live(t, 9 * MONTH);
  over(t);
  t.state.money = -1500;
  const next = goOn(t)!;
  expect(next.state.freePlay!.ruined).toBe(false);
  expect(next.state.money).toBeGreaterThanOrEqual(400);
  while (next.state.freePlay!.card >= 0) next.nextCard();
  const { tick } = next.state;
  live(next, 200);
  expect(next.state.tick).toBe(tick + 200);
});
test('3: a saga that nobody knows leaves a free town that opens, also from the place of the saga', () => {
  const saga = sagaWith();
  const t = buildEpisode(saga.episodes[0]).town;
  t.nextCard();
  expect(t.state.freePlay!.card).toBe(1);
  const save = JSON.parse(saveTown(t));
  save.state.freePlay.saga.id = 'nobody';
  const { town } = loadTown(JSON.stringify(save));
  expect(town).not.toBeNull();
  live(town!, 60);
  expect(town!.state.tick).toBe(60);
  expect(isAt(`scenario-saga-${saga.id}`, t)).toBe(true);
  expect(isAt(`scenario-saga-${saga.id}`, town!)).toBe(true);
  expect(isAt('scenario-creditor', town!)).toBe(false);
});
test('6: after a retry the years never run back, and the texts of the next episode know the year', () => {
  const t = begin(sagaWith({}, { starts: 'March 5 CE', ends: 'March 6 CE', moments: [] }));
  playEpisode(t, 'idle');
  expect(bookOf(t)).toMatchObject({ state: 'lost', missed: true });
  expect(today(t)).toMatchObject({ month: 12, shown: 4 });
  const next = goOn(t, { withScar: true })!;
  expect(today(next)).toMatchObject({ month: 3, shown: 5 });
  expect(freeCards(next)[0]).toStartWith('March 8 CE');
  const again = loadTown(saveTown(next)).town!;
  for (const one of [next, again]) {
    const years = Array.from(
      { length: one.month() + 1 },
      (_, m) => dateAt(one, m).year * 12 + dateAt(one, m).month,
    );
    expect(years.every((n, i) => !i || n > years[i - 1])).toBe(true);
    const { def } = { def: freeCards(one) };
    expect(def).toEqual(freeCards(next));
  }
});
test('7: a new town keeps what was done in the town before, also after a save', () => {
  const saga = sagaWith();
  const t = begin(saga);
  live(t, 9 * MONTH);
  over(t);
  const away = structuredClone(saga.episodes[0]) as Episode;
  Object.assign(away.episode, { file: '2-away', stockAside: true, turn: undefined });
  const { town } = buildEpisode(away, sagaOf(t));
  const done = [{ episode: saga.episodes[0].id, state: 'won', month: t.month() }];
  expect(t.month()).toBeGreaterThan(3);
  expect(sagaOf(town)!.done).toEqual(done as never);
  expect(sagaOf(loadTown(saveTown(town)).town!)!.done).toEqual(done as never);
});

// ---------- goods never vanish ----------
test('4: what the boat brought and finds no roof waits at the gate, and comes in when there is one', () => {
  const saga = sagaWith();
  const t = begin(saga);
  sagaOf(t)!.left = { pottery: 3 * LOAD };
  over(t);
  const away = structuredClone(saga.episodes[0]) as Episode;
  away.town = away.town.filter((line) => !/store|granary/.test(line));
  Object.assign(away.episode, { stockAside: true, turn: undefined });
  let { town } = buildEpisode(away, sagaOf(t));
  const before = stockOf(town, 'pottery');
  expect(waits(town)).toEqual({ pottery: 3 * LOAD });
  town = loadTown(saveTown(town)).town!;
  expect(waits(town)).toEqual({ pottery: 3 * LOAD });
  while (town.state.freePlay!.card >= 0) town.nextCard();
  town.state.money = 5000;
  town.clearUndo();
  const law = new TownLaw(town, [GOODS_BOOK]);
  expect(town.place('store', 9, 25)).not.toBeNull();
  live(town, 2 * MONTH);
  expect(law.check()).toEqual([]);
  expect(waits(town)).toEqual({});
  expect(stockOf(town, 'pottery')).toBeGreaterThan(before);
  // A town that goes on without its saga still finds them there.
  over(t);
  t.state.freePlay!.atGate = { cloth: LOAD };
  keepTown(t);
  expect(waits(t)).toEqual({ cloth: LOAD });
});
/** A letter that opens at once, with this answer and one that is free. */
function letterTown(does: Does) {
  const saga = sagaWith();
  const def = structuredClone(saga.episodes[0]);
  def.id = `${def.id}-letter`;
  def.moments = [
    {
      id: 'deal',
      when: {},
      from: 'maro',
      says: 'x',
      does: {},
      choices: [
        { id: 'yes', button: 'Yes', does },
        { id: 'no', button: 'No', does: {} },
      ],
    },
  ];
  addScenario(def);
  const t = buildEpisode(def).town;
  while (t.state.freePlay!.card >= 0) t.nextCard();
  while (!letterNow(t)) t.step();
  return { t, choice: letterNow(t)!.choices[0] };
}
test('9: a letter takes coins or goods only for what it can bring', () => {
  for (const does of [
    { coins: -100, goods: { pottery: 2 } },
    { goods: { wood: -1, pottery: 2 } },
    { coins: -100, goods: { pottery: 1, cloth: 1 } },
  ] as Does[]) {
    const { t, choice } = letterTown(does);
    const room = (units: number) => {
      const store = t.listOf('store', ['store'])[0];
      const full = 24 * LOAD - Object.values(store.stock).reduce((a, b) => a + b, 0);
      put(store, 'stone', full - units);
    };
    const wanted = (does.goods!.pottery ?? 0) * LOAD + (does.goods!.cloth ?? 0) * LOAD;
    room(wanted - LOAD);
    expect(whyNotAnswer(t, choice), JSON.stringify(does)).not.toBe('');
    expect(t.answerLetter('yes')).toBe(false);
    t.listOf('store', ['store'])[0].stock.stone! -= 2 * LOAD;
    expect(whyNotAnswer(t, choice)).toBe('');
    const before = stockOf(t, 'pottery');
    expect(t.answerLetter('yes')).toBe(true);
    expect(stockOf(t, 'pottery') - before).toBe(does.goods!.pottery! * LOAD);
  }
  // A gift comes all the same, and waits.
  const { t } = letterTown({ goods: { pottery: 2 } });
  noStores(t, 'store');
  const gate = (waits(t).pottery ?? 0) + stockOf(t, 'pottery');
  t.answerLetter('yes');
  expect((waits(t).pottery ?? 0) + stockOf(t, 'pottery')).toBe(gate + 2 * LOAD);
});
function atTurn(one: object = {}) {
  const t = begin(sagaWith(one));
  until(t, 'leaves');
  t.answerLetter();
  return t;
}
test('10: a load goes back as a whole, or not at all', () => {
  const t = atTurn();
  setAside(t, 'pottery');
  const store = t.listOf('store', ['store'])[0];
  const free = 24 * LOAD - Object.values(store.stock).reduce((a, b) => a + b, 0);
  put(store, 'stone', free - LOAD / 2);
  expect(takeBack(t, 'pottery')).toBe(SAGA_WORDS.noRoom('pottery'));
  expect(bookOf(t)!.aside).toEqual({ pottery: LOAD });
  put(store, 'stone', -LOAD);
  expect(takeBack(t, 'pottery')).toBe('');
  expect(asideNow(bookOf(t)!, 'all')).toBe(0);
});
test('11: food that is on its way out of the town is no reserve', () => {
  const t = atTurn();
  const month = t.state.blds.reduce((sum, b) => sum + (b.kind === 'plot' && b.live ? b.floors : 0), 0);
  for (const b of t.state.blds) for (const good of ['grain', 'bread'] as Good[]) b.stock[good] = 0;
  const granary = t.listOf('granary', ['granary'])[0];
  put(granary, 'grain', 2 * month + LOAD - 1);
  expect(setAside(t, 'grain')).toBe(SAGA_WORDS.food);
  const trip = { partner: 'cortona', year: today(t).year, stops: [], load: { grain: 2 * LOAD } };
  t.state.walkers.push({ id: 9999, job: 'merchant', bld: 0, path: [t.map.gate], i: 0, trip } as never);
  expect(foodUnits(t)).toBeGreaterThan(2 * month + LOAD);
  expect(setAside(t, 'grain')).toBe(SAGA_WORDS.food);
});
test('13: an answer makes the old look ahead out of date', () => {
  const { t } = letterTown({ food: -2 });
  for (const _ of forecasting(t));
  expect(isForecastNew(t)).toBe(true);
  t.answerLetter('yes');
  expect(isForecastNew(t)).toBe(false);
});

// ---------- the form ----------
const turnWith = (more: object) => ({
  turn: {
    ...(files['1'].turn as object),
    new: [{ id: 'aside', main: true, once: true, text: 'Set aside', ...more }],
  },
});
test('14: one load is never counted twice, and nobody asks for more than the boat can carry', () => {
  expect(change(turnWith({ 'set aside': { food: 1, grain: 1 } })).all).toContain('counts twice');
  expect(change(turnWith({ 'set aside': { wood: 17 } })).all).toContain('16 loads');
  const two = [...(files['1'].goals as object[]), { id: 'more', text: 'More', 'set aside': { wood: 1 } }];
  expect(change({ goals: two }).all).toContain('one goal at a time');
  expect(change(turnWith({ 'set aside': { food: 1, wood: 1 } })).all).toBe('');
});
test('15: the easier goal asks for its own goods', () => {
  const t = begin(
    sagaWith(
      turnWith({
        'set aside': { food: 3, pottery: 1 },
        easier: { if: { 'at least': { people: 1 } }, 'set aside': { pottery: 1 } },
      }),
    ),
  );
  until(t, 'leaves');
  t.answerLetter();
  expect(asideRows(t).map(({ good }) => good)).toEqual(['pottery']);
  expect(scenarioGoals(t).at(-1)).toMatchObject({ now: 0, of: 1 });
  setAside(t, 'pottery');
  live(t, 220);
  expect(scenarioGoals(t).find(({ id }) => id === 'aside')!.state).toBe('done');
});
test('16: the new goal needs a name of its own', () => {
  expect(change(turnWith({ id: 'bakery', 'set aside': { wood: 1 } })).all).toContain(
    '"bakery" is already in use',
  );
});
test('19: a count that nothing in a saga moves, and a tool that is not there, are refused', () => {
  const goals = [
    { id: 'boat', main: true, text: 'By boat', 'at least': { 'loads by boat': 2 } },
    ...(files['1'].goals as object[]),
  ];
  expect(change({ goals }).all).toContain('does not count "loads by boat"');
  const guide = (tool: string) => [{ say: 'x', task: 'x', tool, until: { 'at least': { people: 900 } } }];
  expect(change({ guide: guide('quarry') }).all).toContain('"quarry" is hidden or closed');
  expect(change({ guide: guide('theatre') }).all).toContain('"theatre" is hidden or closed');
  // What the first episode hides is hidden in the second one too, until somebody opens it.
  expect(change({}, { guide: guide('port') }).all).toContain('2.yaml, guide, number 1, tool: "port"');
  expect(change({}, { guide: guide('port'), opens: ['port', 'gods', 'council'] }).all).toBe('');
});
test('22: a letter or a goal cannot have a name that every list has already', () => {
  for (const id of ['constructor', '__proto__', 'toString']) {
    const moments = (files['1'].moments as { id: string }[]).map((one) =>
      one.id === 'leaves' ? { ...one, id } : one,
    );
    const turn = { ...(files['1'].turn as object), when: { after: `${id} + 0 months` } };
    expect(change({ moments, turn }).all, id).toContain('Choose another name');
  }
});
test('23: dates, months and counts have an end', () => {
  const far = '9'.repeat(330);
  expect(change({ starts: `March ${far} CE` }).all).toContain('is no date');
  const goal = (more: object) => ({
    goals: [{ id: 'x', main: true, text: 'x', ...more }, (files['1'].goals as object[])[0]],
  });
  expect(change(goal({ 'at least': { people: 1 }, held: '4000000 months' })).all).toContain(
    'at most 60 months',
  );
  expect(change(goal({ 'at least': { people: 1e9 } })).all).toContain('too large');
  let deep: unknown = 'x';
  for (let i = 0; i < 20000; i++) deep = [deep];
  expect(change({ notes: deep }).problems.length).toBeGreaterThan(0);
});
test('24: each answer leads to one road, and no answer leads nowhere', () => {
  const roads = (...answers: (string | undefined)[]) =>
    readSaga({
      saga: files.saga,
      1: files['1'],
      ...Object.fromEntries(
        answers.map((answer, i) => [
          `2-${'abc'[i]}`,
          { ...files['2'], ...(answer && { when: { chosen: answer } }) },
        ]),
      ),
    }).problems.join('\n');
  expect(roads('key/keeps', 'key/gives')).toBe('');
  expect(roads('key/keeps', 'key/keeps')).toContain('Two episodes wait for "key/keeps"');
  expect(roads('key/keeps')).toContain('"key/gives" leads nowhere');
});

// ---------- the goals at work ----------
const goalsOnly = (goals: object[], more: object = {}) => ({ goals, guide: [], ...more });
test('17: a goal of some months misses its own day when the months are not full', () => {
  const t = begin(
    sagaWith(
      goalsOnly([
        { id: 'soon', text: 'Soon', 'at least': { people: 1 }, held: '3 months', before: 'April 4 CE' },
        ...(files['1'].goals as object[]),
      ]),
    ),
  );
  live(t, MONTH + 220);
  const again = loadTown(saveTown(t)).town!;
  for (const one of [t, again]) {
    live(one, 2 * MONTH);
    expect(scenarioGoals(one).find(({ id }) => id === 'soon')!.state).toBe('lost');
  }
});
test('18: a goal that the turn took away delays nothing, and its tick stays', () => {
  const t = begin(
    sagaWith(
      goalsOnly([{ id: 'people', main: true, text: 'People', 'at least': { people: 1 } }], {
        turn: {
          when: { after: 'leaves + 0 months' },
          gone: ['people'],
          new: [{ id: 'chest', main: true, once: true, text: 'Coins', 'at least': { coins: 1 } }],
        },
      }),
    ),
  );
  until(t, 'leaves');
  t.answerLetter();
  expect(scenarioReport(t)?.isWon).toBe(true);
  expect(scenarioGoals(t).map(({ id, state }) => [id, state])).toEqual([
    ['people', 'done'],
    ['chest', 'done'],
  ]);
  const late = begin(
    sagaWith(
      goalsOnly([{ id: 'people', main: true, text: 'People', 'at least': { people: 1 } }], {
        turn: {
          when: { after: 'leaves + 0 months' },
          gone: ['people'],
          new: [{ id: 'chest', main: true, once: true, text: 'Coins', 'at least': { coins: 90000 } }],
        },
      }),
    ),
  );
  until(late, 'leaves');
  late.answerLetter();
  for (const b of late.state.blds) if (b.kind === 'plot') Object.assign(b, { live: false, floors: 0 });
  live(late, 300);
  expect(scenarioGoals(late).find(({ id }) => id === 'people')!.state).toBe('done');
});
test('20: a hidden visitor stays away, and heavy taxes can always be changed', () => {
  const t = begin(sagaWith());
  expect(isHidden(t, 'visits')).toBe(true);
  const month = t.month();
  // It was drawn before the episode began, and its day is here.
  t.state.freePlay!.news!.events = {
    snake: { cycle: today(t).year, state: 'waits', at: month, until: month + 8 },
  } as never;
  for (let m = 0; m < 9; m++) {
    t.listOf('granary', ['granary'])[0].stock.grain = 20 * LOAD;
    if (letterNow(t)) t.answerLetter(letterNow(t)!.choices[0]?.id);
    live(t, MONTH);
    expect(t.state.freePlay!.news!.events.snake?.state).not.toBe('said');
  }
  const { taxes } = t.state.freePlay!;
  sagaOf(t)!.hidden.push('taxes');
  expect(showsTaxes(t)).toBe(false);
  taxes!.rate.small = 'heavy';
  expect(showsTaxes(t)).toBe(true);
});
test('21: the same land has the same room, however many people live there', () => {
  const saga = sagaWith({}, { 'room for': ['circus'] });
  const [, next] = saga.episodes;
  const t = over(begin(saga));
  const before = saveTown(t);
  const few = lookAtGate(t, next);
  expect(saveTown(t)).toBe(before);
  for (const b of t.state.blds) if (b.kind === 'plot') b.floors = 4;
  expect(few.isOpen).toBe(true);
  expect(lookAtGate(t, next).isOpen).toBe(true);
  // A narrow town without a street may come in, and hears what is missing.
  for (let y = 0; y < t.map.size; y++) t.state.roads[y * t.map.size + 9] = 0;
  t.rebuild(true);
  expect(lookAtGate(t, next)).toMatchObject({ isOpen: true });
  expect(lookAtGate(t, next).says).toContain(SAGA_WORDS.noRoad);
});

test('26: the careful player brings as many loads as the goal asks for', () => {
  for (const wanted of [{ wood: 4 }, { food: 2, wood: 2, pottery: 1 }]) {
    const t = begin(sagaWith(turnWith({ 'set aside': wanted })));
    until(t, 'leaves');
    t.answerLetter();
    fillBoat(t);
    const of = Object.values(wanted).reduce((a, b) => a + b, 0);
    expect(scenarioGoals(t).at(-1)).toMatchObject({ now: of, of });
    expect(asideNow(bookOf(t)!, 'all')).toBe(of);
  }
});

test('after the last count nobody promises another one', () => {
  const t = begin(sagaWith());
  while (bookOf(t)!.state === 'open') {
    if (letterNow(t)) t.answerLetter(letterNow(t)!.choices.at(-1)?.id);
    else t.step();
  }
  expect(bookOf(t)).toMatchObject({ state: 'lost', missed: true });
  const { say } = scenarioReport(t)!;
  expect(say).not.toContain('again');
  expect(say).toContain('of us');
});

// ---------- the first saga ----------
test('both plans win episodes 1 to 4 of the first saga, and who does nothing loses the first one', () => {
  for (const plan of RIVER_ROADS) {
    const years = playRivers(plan, 1);
    const isIdle = plan.name === 'idle';
    expect(
      years.map(({ isWon }) => isWon),
      plan.name,
    ).toEqual(isIdle ? [false] : [true, true, true, true]);
    // The first count is enough, and a save of each end opens the same.
    if (!isIdle) expect(sagaOf(years[2].town)!.book.missed, years[2].goals).toBeUndefined();
    expect(new Set(years.map(({ town }) => town)).size).toBe(years.length);
    years.forEach(({ town, isWon }, i) => {
      // Each of them is the town of its own last day, and not the last town three times.
      const { id, state } = sagaOf(town)!.book;
      expect([id.slice(0, `the-rivers/${i + 1}`.length), state]).toEqual([
        `the-rivers/${i + 1}`,
        isWon ? 'won' : 'lost',
      ]);
      const twin = loadTown(saveTown(town)).town!;
      expect(twin.state).toEqual(JSON.parse(JSON.stringify(town.state)));
      const copy = new Town(town.map, structuredClone(town.state));
      for (const one of [twin, copy]) {
        live(one, 200);
        // The other town is a town of its own, and the one at home stands still.
        const next = nextEpisode(one) && goOn(one, { withScar: true });
        if (next && i !== 2) expect(next).toBe(one);
        live(one, 200);
      }
      expect(twin.state).toEqual(copy.state);
    });
  }
}, 120000);
test('who builds the quay of the other town two months late still wins at the first count, on both roads', () => {
  for (const plan of RIVER_ROADS.slice(0, 2)) {
    const last = playRivers({ ...plan, quayAt: 14 }, 2, 4)[3];
    expect([last.isWon, sagaOf(last.town)!.book.missed], `${plan.name}: ${last.goals}`).toEqual([
      true,
      undefined,
    ]);
  }
}, 120000);
test('a person who places things a fifth worse wins the other town at the first count, on both roads', () => {
  for (const plan of RIVER_ROADS.slice(0, 2)) {
    const last = playRivers(asPerson(plan, 4), 0, 4)[3];
    expect([last.isWon, sagaOf(last.town)!.book.missed], `${plan.name}: ${last.goals}`).toEqual([
      true,
      undefined,
    ]);
  }
}, 120000);
/** The fifth episode: is it won, and was the first count enough? */
function lightOf(plan: RiverPlan, start = 0, each?: (t: Town) => void) {
  const last = playRivers(plan, start, 5, (t) => sagaOf(t)?.book.id === 'the-rivers/5' && each?.(t)).at(-1)!;
  expect(sagaOf(last.town)!.book.id).toBe('the-rivers/5');
  return { ...last, isFirst: last.isWon && !sagaOf(last.town)!.book.missed };
}
test('the light burns at the first count on both roads: after two lost months, and for a person', () => {
  const [hill, valley] = RIVER_ROADS;
  for (const plan of [
    { ...hill, sleeps: 2 },
    { ...valley, sleeps: 2 },
    asPerson(hill, 4),
    asPerson(valley, 4),
  ]) {
    const last = lightOf(plan, 2);
    expect(last.isFirst, `${plan.name}: ${last.goals}`).toBe(true);
  }
}, 240000);
test('who sent less has a year more to do, and who does nothing at home loses', () => {
  const less = lightOf({ ...RIVER_ROADS[0], sent: 2 });
  expect([less.isWon, less.isFirst], less.goals).toEqual([true, false]);
  expect(lightOf({ ...RIVER_ROADS[1], sleeps: 99 }).isWon).toBe(false);
}, 240000);
test('the fifth episode at any month opens and lives on the same', () => {
  let at = 0;
  lightOf(RIVER_ROADS[1], 1, (t) => {
    if (at++ % 4) return;
    const twin = loadTown(saveTown(t)).town!;
    const copy = new Town(t.map, structuredClone(t.state));
    for (const one of [twin, copy]) for (let i = 0; i < 120 && !letterNow(one); i++) one.step();
    expect(twin.state).toEqual(copy.state);
  });
  expect(at).toBeGreaterThan(30);
}, 240000);
test('the first saga at any month of any episode opens and lives on the same', () => {
  let at = 0;
  playRivers(RIVER_ROADS[0], 0, 3, (t) => {
    if (at++ % 7) return;
    const twin = loadTown(saveTown(t)).town!;
    const copy = new Town(t.map, structuredClone(t.state));
    for (const one of [twin, copy]) for (let i = 0; i < 120 && !letterNow(one); i++) one.step();
    expect(twin.state).toEqual(copy.state);
  });
  expect(at).toBeGreaterThan(50);
}, 120000);
test('four families leave with Marcus, and a boat waits for its landing', () => {
  const t = begin(sagaWith());
  const plots = () => t.state.blds.filter((b) => b.kind === 'plot' && b.live).length;
  const before = plots();
  const { t: other } = letterTown({ families: -1, boat: 1 });
  const had = other.state.blds.filter((b) => b.kind === 'plot' && b.live).length;
  expect(before).toBeGreaterThan(0);
  other.answerLetter('yes');
  expect(other.state.blds.filter((b) => b.kind === 'plot' && b.live).length).toBe(had - 1);
  expect(other.state.freePlay!.boats).toBe(1);
  // It still waits after a save, and it comes with the first landing.
  const first = begin(SAGAS[0]);
  first.state.freePlay!.boats = 1;
  const { town } = loadTown(saveTown(first));
  expect(town!.state.freePlay!.boats).toBe(1);
  const landing = Object.assign(newBuilding(9000, 'landing', 24, 45), { site: 0 });
  town!.state.blds.push(landing);
  town!.rebuild();
  live(town!, 150);
  expect(town!.state.freePlay!.boats).toBeUndefined();
  expect(town!.state.freePlay!.ships).toMatchObject([{ kind: 'boat', home: 9000 }]);
});

test('a copy goes free with all its parts, and the town of the saga stays as it is', () => {
  const t = over(begin(sagaWith()));
  addNotice(t, t.state.freePlay!, 'important', 'gate-1-0', 'A year more.');
  const before = saveTown(t);
  const copy = loadTown(before).town!;
  expect(keepTown(copy)).toBe(true);
  expect(saveTown(t)).toBe(before);
  expect(copy.state.freePlay!.saga).toBeUndefined();
  expect(copy.state.freePlay!.queue.some(({ key }) => key.startsWith('gate-'))).toBe(false);
  for (const part of ['gods', 'port', 'council'] as const) expect(isHidden(copy, part)).toBe(false);
  live(copy, 2 * MONTH);
  expect(loadTown(saveTown(copy)).town!.state).toEqual(JSON.parse(JSON.stringify(copy.state)));
});
test('the letter says how many episodes are here, and a wrong number is refused', () => {
  expect(change({}, {}, { episodes: 1 }).all).toContain('saga.yaml, episodes');
  expect(change({}, {}, { episodes: 'many' }).all).toContain('saga.yaml, episodes');
  expect(change({}, {}, { episodes: 5 }).def!.all).toBe(5);
  expect(change().def!.all).toBe(2);
});
test('19 again: stages that a building does not have, and a goal behind a shut door', () => {
  const goals = (more: object) => ({
    goals: [{ id: 'x', main: true, text: 'x', ...more }, (files['1'].goals as object[])[0]],
  });
  expect(change(goals({ 'bakery stages': 1 })).all).toContain('bakery stages');
  expect(change(goals({ 'port stages': 2 }), {}).all).toMatch(/hidden or closed/);
  // The small saga hides the gods in its first episode, and opens them in its second one.
  expect(change(goals({ feast: 'venus' })).all).toContain('1.yaml, goals, x: "venus" is hidden or closed');
  expect(change({}, { goals: [{ id: 'x', main: true, once: true, text: 'x', feast: 'venus' }] }).all).toBe(
    '',
  );
});
test('23 again: a delay is as long as the episode at most', () => {
  for (const months of ['9'.repeat(330), '400']) {
    const late = { id: 'late', when: { after: `leaves + ${months} months` }, says: 'Much later.' };
    expect(change({ moments: [...(files['1'].moments as object[]), late] }).all).toContain(
      'so nobody ever sees it',
    );
  }
});
test('24 again: nobody wins before the letter that parts the roads', () => {
  const letter = {
    id: 'fork',
    when: { date: 'November 4 CE' },
    from: 'maro',
    says: 'Left or right?',
    answers: [
      { id: 'left', button: 'Left' },
      { id: 'right', button: 'Right' },
    ],
  };
  const moments = [...(files['1'].moments as object[]), letter];
  const road = (answer: string) => ({ ...files['2'], when: { chosen: `fork/${answer}` } });
  const read = readSaga({
    saga: { ...files.saga, id: 'repairs-fork', remembers: ['key', 'fork'] },
    1: {
      ...files['1'],
      moments,
      turn: undefined,
      goals: [{ id: 'quick', main: true, once: true, text: 'Quick', 'at least': { people: 1 } }],
    },
    '2-a': road('left'),
    '2-b': road('right'),
  });
  expect([...read.problems, ...read.notYet]).toEqual([]);
  addSaga(read.def!);
  const t = begin(read.def!);
  live(t, 300);
  expect(scenarioGoals(t)[0].state).toBe('done');
  expect(bookOf(t)!.state).toBe('open');
  until(t, 'fork');
  t.answerLetter('right');
  live(t, 300);
  expect(bookOf(t)!.state).toBe('won');
  expect(nextEpisode(t)!.episode.file).toBe('2-b');
});

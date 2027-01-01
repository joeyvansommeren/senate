// Sagas: the form of the files, what an episode hides, the turn, goods that leave for good, and the next episode in the same town.
import { beforeAll, expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { MODES } from '../src/data/modes';
import { addSaga, SAGAS } from '../src/data/sagas';
import { ASIDE_FOOD, type Episode, PART_TOOLS, PARTS, type SagaDef } from '../src/data/sagas/form';
import { readSaga } from '../src/data/sagas/read';
import { FACES } from '../src/data/scenarios/read';
import { SAGA_WORDS } from '../src/data/text/sagas';
import { MONTH } from '../src/data/year';
import { asideNow, asideRows, setAside, takeBack, whyNotAside } from '../src/sim/aside';
import { shownYear, today } from '../src/sim/calendar';
import { foodMonths, foodUnits, stockOf } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { isHidden } from '../src/sim/hidden';
import { countFloors, countPeople } from '../src/sim/homes';
import { mentions } from '../src/sim/mentions';
import { visitOf } from '../src/sim/posts';
import { beginSaga, buildEpisode, goOn, keepTown, lookAtGate, nextEpisode, sagaOf } from '../src/sim/saga';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, letterNow, playOf, scenarioGoals, scenarioReport, whyNotAnswer } from '../src/sim/scenario';
import { goals, guide, tools } from '../src/sim/story';
import type { Town } from '../src/sim/town';
import { faceSvg } from '../src/ui/faces';
import { filesInPlan } from '../tools/planSaga';
import { checkSaga, filesIn, roadsOf } from '../tools/saga';
import { COINS_BOOK, GOODS_BOOK, TownLaw } from './law';
import { playEpisode, playSaga } from './players/saga';

const FOLDER = 'test/sagas/two-doors';
let saga: SagaDef;
let files: Record<string, unknown>;
beforeAll(async () => {
  const checked = await checkSaga(FOLDER);
  expect([...checked.problems, ...checked.notYet]).toEqual([]);
  saga = checked.def!;
  addSaga(saga);
  ({ files } = await filesIn(FOLDER));
});

const live = (t: Town, ticks: number) => {
  for (let i = 0; i < ticks; i++) t.step();
};
function first(): Town {
  const t = beginSaga('two-doors');
  while (t.state.freePlay!.card >= 0) t.nextCard();
  return t;
}
/** Until this letter lies open. */
function untilLetter(t: Town, id: string) {
  for (let i = 0; i < 24 * MONTH && letterNow(t)?.id !== id; i++) {
    if (letterNow(t)) t.answerLetter(letterNow(t)!.choices[0]?.id);
    else t.step();
  }
  expect(letterNow(t)?.id).toBe(id);
}
/** The first episode is won, and the last page is open. */
function afterFirst(answer?: string): Town {
  const t = first();
  playEpisode(t, 'careful', answer);
  expect(scenarioReport(t)?.isWon).toBe(true);
  return t;
}

// ---------- the form ----------
// The public repository has no plans, so there is nothing to read there.
const PLAN = Bun.file('docs/plan/41-the-first-saga.md');
const inPrivate = (await PLAN.exists()) ? test : test.skip;
inPrivate(
  'the first saga of plan 41 is written in this form, and the check says what has to wait',
  async () => {
    const text = await PLAN.text();
    const read = readSaga(
      Object.fromEntries(filesInPlan(text).map(([name, source]) => [name, Bun.YAML.parse(source)])),
    );
    expect(read.problems).toEqual([]);
    expect(read.notYet.length).toBeGreaterThan(0);
    const { draft } = read;
    expect(draft.episodes.map(({ episode }) => episode.file)).toEqual([
      '1',
      '2',
      '3',
      '4-hill',
      '4-valley',
      '5',
      '6',
    ]);
    expect(roadsOf(draft).length).toBe(2);
    // Its first town can really be built.
    expect(buildEpisode(draft.episodes[0]).problems).toEqual([]);
    // Nothing in the first three episodes waits for a step that this reader should know.
    const reasons = new Set(read.notYet.map((one) => one.replace(/^.*?: /, '')));
    for (const reason of reasons) expect(reason).toMatch(/step ([789]|10)|not decided|coast|later|no face/);
  },
);

test('each mistake is one plain sentence with its file', () => {
  const change = (name: string, more: object) =>
    readSaga({ ...files, [name]: { ...(files[name] as object), ...more } });
  const says = (name: string, more: object, part: string) =>
    expect(change(name, more).problems.join('\n'), part).toContain(part);
  says('1', { hides: ['dragons'] }, '1.yaml, hides: "dragons" is not known.');
  says('1', { starts: 'April 4 CE' }, 'Every episode begins in March.');
  says('1', { loan: {} }, '1.yaml, loan: A saga does not know this line.');
  says('1', { town: 'home' }, 'The first episode needs a list');
  says(
    '1',
    { turn: { when: { date: 'April 4 CE' }, gone: ['bakery'], new: [] } },
    'One goal goes and one comes.',
  );
  says('2', { starts: 'March 4 CE' }, 'Episode 1 ends later than this.');
  says('2', { number: 4 }, 'After 1 comes 2, and not 4.');
  says('2', { coins: 300 }, 'The player brings his own town.');
  says('saga', { id: '../x' }, 'Use only small letters');
  says('saga', { remembers: ['key', 'door'] }, 'No letter of any episode is called "door".');
  says('saga', { home: { map: 'moon', family: 'A' } }, 'Choose one of these maps');
  expect(readSaga({}).problems.length).toBeGreaterThan(0);
  expect(readSaga({ ...files, notes: {} }).problems.join()).toContain(
    'notes.yaml: Name an episode by its number',
  );
  // What is not remembered cannot be asked for.
  expect(change('saga', { remembers: [] }).problems.join()).toContain('No letter has the answer "key/keeps"');
});

test('a file of a stranger never breaks the reader, whatever stands in it', () => {
  const junk: unknown[] = [
    null,
    7,
    -1,
    '',
    [],
    {},
    [[]],
    true,
    'x'.repeat(50000),
    Object.create(null),
    { toString: 1, constructor: 1 },
    '<img src=x onerror=alert(1)>',
    Number.NaN,
  ];
  const places: [string, (string | number)[]][] = [];
  const walk = (name: string, value: unknown, path: (string | number)[]) => {
    places.push([name, path]);
    if (Array.isArray(value)) for (const [i, one] of value.entries()) walk(name, one, [...path, i]);
    else if (value && typeof value === 'object')
      for (const [key, one] of Object.entries(value)) walk(name, one, [...path, key]);
  };
  for (const [name, value] of Object.entries(files)) walk(name, value, []);
  expect(places.length).toBeGreaterThan(200);
  for (const [i, [name, path]] of places.entries())
    for (const k of [0, 5]) {
      const copy = structuredClone(files);
      const value = junk[(i + k) % junk.length];
      if (!path.length) copy[name] = value;
      else {
        let at = copy[name] as Record<string | number, unknown>;
        for (const key of path.slice(0, -1)) at = at[key] as typeof at;
        at[path.at(-1)!] = value;
      }
      const { problems, notYet, def, draft } = readSaga(copy);
      for (const problem of [...problems, ...notYet]) expect(problem.length).toBeLessThan(1500);
      // What the reader lets through can also be built.
      if (def) buildEpisode(draft.episodes[0]);
    }
  // A line that would draw a street to the moon.
  const { draft } = readSaga({
    ...files,
    '1': { ...(files['1'] as object), town: ['street 3,24 to 999999999,24'] },
  });
  expect(buildEpisode(draft.episodes[0]).problems.join()).toContain('tiles on each side');
});

// ---------- a free town that hides ----------
test('the town of a saga has the rules of a free town but for the second cart, and its own years', () => {
  const t = first();
  for (const rule of Object.keys(MODES.freePlay) as (keyof typeof MODES.freePlay)[])
    expect([rule, t.rules[rule]]).toEqual([rule, rule === 'secondCart' ? false : MODES.freePlay[rule]]);
  // When the story is over and he keeps the town, it is as every other one.
  const kept = first();
  sagaOf(kept)!.book.state = 'won';
  expect(keepTown(kept)).toBe(true);
  expect(kept.rules).toBe(MODES.freePlay);
  expect(today(t)).toMatchObject({ month: 3, year: -27, shown: 3 });
  expect(goals(t).map(({ id }) => id)).toEqual(['bakery', 'people', 'pots']);
  expect(guide(t)).toMatchObject({ tool: 'bakery' });
  // Who stays away in the story does not come.
  expect(visitOf(t, 'pisae')).toBeUndefined();
  expect(visitOf(t, 'cortona')).toBeDefined();
  expect(visitOf(t, 'pisae', 3)).toBeDefined();
});

test('what an episode hides is in no list, in no plan and on no wall, and the next one opens it', () => {
  const t = first();
  const hidden = new Set<string>([
    ...PARTS.filter((part) => isHidden(t, part)).flatMap((part) => [...PART_TOOLS[part]]),
    'quarry',
  ]);
  expect(hidden.size).toBeGreaterThan(10);
  for (const tool of tools(t)) expect(hidden.has(tool), tool).toBe(false);
  const { money } = t.state;
  t.state.money = 100000;
  for (const tool of ['theatre', 'port', 'quarry', 'camp'] as const)
    for (let tile = 0; tile < 400; tile += 7) expect(t.place(tool, tile % 20, tile % 23)).toBeNull();
  t.state.money = money;
  const next = goOn(afterFirst())!;
  expect(isHidden(next, 'council')).toBe(false);
  expect(isHidden(next, 'works')).toBe(true);
  expect(tools(next)).toContain('vulcan');
  expect(tools(next)).not.toContain('camp');
  // "closed" was a word of the first episode only.
  expect(sagaOf(next)!.hidden).not.toContain('quarry');
});

test('for five years nothing of a hidden part is asked, said or offered', () => {
  const t = first();
  const book = bookOf(t)!;
  // A long episode without letters: only the town itself speaks.
  book.ends = 1000;
  for (const { id } of playOf(t)!.def.moments) book.told[id] = -100;
  t.state.freePlay!.rank = 4;
  const hidden = new Set<string>([
    ...PARTS.filter((part) => isHidden(t, part)).flatMap((part) => [...PART_TOOLS[part]]),
    'quarry',
  ]);
  for (let month = 0; month < 60; month++) {
    for (let i = 0; i < MONTH; i += 1) {
      t.step();
      if (i % 210) continue;
      const step = guide(t);
      if (step?.tool) expect(hidden.has(step.tool), `${month}: ${step.task}`).toBe(false);
    }
    t.state.money = Math.max(t.state.money, 800);
    const free = t.state.freePlay!;
    expect([free.order, free.favours?.now, free.council?.state === 'asked' || undefined]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    expect(free.flood?.last ?? free.storm?.last).toBeUndefined();
    expect(Object.values(free.news!.events).filter((one) => one!.state === 'said')).toEqual([]);
  }
}, 120000);

test('the council wishes for nothing that an episode hides, and the story speaks first', () => {
  const t = goOn(afterFirst())!;
  while (t.state.freePlay!.card >= 0) t.nextCard();
  const book = bookOf(t)!;
  book.ends = 1000;
  t.state.freePlay!.rank = 4;
  let asked = 0;
  let last = -99;
  for (let i = 0; i < 48 * MONTH; i++) {
    if (letterNow(t)) t.answerLetter();
    t.step();
    if (i % MONTH === 0) t.state.money = Math.max(t.state.money, 3000);
    const month = sagaOf(t)!.asked;
    if (month === undefined || month === last) continue;
    // One of them in six months, and none in the month of a letter or the month before it.
    if (last > 0) expect(month - last).toBeGreaterThanOrEqual(6);
    expect([3, 4]).not.toContain(month - sagaOf(t)!.began);
    last = month;
    asked++;
    for (const { work } of t.state.freePlay!.council?.asks ?? []) expect(work).not.toBe('theatre');
  }
  expect(asked).toBeGreaterThan(0);
}, 60000);

// ---------- the turn ----------
test('at the turn one goal goes and one comes', () => {
  const t = first();
  untilLetter(t, 'leaves');
  expect(bookOf(t)!.turned).toBeUndefined();
  t.answerLetter();
  expect(bookOf(t)!.turned).toEqual({ month: 4, easier: [] });
  const now = scenarioGoals(t);
  expect(now.map(({ id, gone }) => [id, !!gone])).toEqual([
    ['bakery', true],
    ['people', false],
    ['pots', false],
    ['aside', false],
  ]);
  expect(now.at(-1)).toMatchObject({ now: 0, of: 4 });
  // The guide forgets what the turn took away.
  expect(guide(t)?.task).toContain('Set goods aside');
  // A line through it for one month, and then it is not there any more.
  live(t, MONTH);
  expect(scenarioGoals(t).map(({ id }) => id)).toEqual(['people', 'pots', 'aside']);
});
test('who had reached the old goal keeps its tick, and the new one asks less', () => {
  const t = first();
  const bakery = t.place('bakery', 15, 25) ?? t.place('bakery', 32, 34);
  expect(bakery).not.toBeNull();
  untilLetter(t, 'leaves');
  t.answerLetter();
  expect(bookOf(t)!.turned?.easier).toEqual(['aside']);
  live(t, 2 * MONTH);
  const now = scenarioGoals(t);
  expect(now.find(({ id }) => id === 'bakery')).toMatchObject({ state: 'done', now: 1 });
  expect(now.find(({ id }) => id === 'aside')).toMatchObject({ of: 3 });
  // Once is once: the tick stays without the bakery.
  t.remove(tileAt(t, bakery!.x, bakery!.y));
  live(t, MONTH);
  expect(scenarioGoals(t).find(({ id }) => id === 'bakery')!.state).toBe('done');
});

// ---------- goods that leave ----------
test('goods that are set aside leave the stores, and nothing is lost or made', () => {
  const t = first();
  expect(whyNotAside(t, 'pottery')).toBe(SAGA_WORDS.nobody);
  untilLetter(t, 'leaves');
  t.answerLetter();
  t.clearUndo();
  const law = new TownLaw(t, [GOODS_BOOK, COINS_BOOK]);
  const check = () => expect(law.check()).toEqual([]);
  const before = stockOf(t, 'pottery');
  expect(asideRows(t).map(({ good }) => good)).toContain('grain');
  expect(whyNotAside(t, 'wood')).toBe(SAGA_WORDS.notAsked('wood'));
  expect(setAside(t, 'pottery')).toBe('');
  check();
  expect(stockOf(t, 'pottery')).toBe(before - LOAD);
  expect(asideNow(bookOf(t)!, 'all')).toBe(1);
  expect(takeBack(t, 'pottery')).toBe('');
  check();
  expect(stockOf(t, 'pottery')).toBe(before);
  // Two months of food stay, however much the boat can carry.
  setAside(t, 'pottery');
  while (!setAside(t, 'grain')) check();
  const month = countFloors(t);
  expect(foodUnits(t)).toBeGreaterThanOrEqual(ASIDE_FOOD * month);
  expect([SAGA_WORDS.food, SAGA_WORDS.full, SAGA_WORDS.none('grain')]).toContain(whyNotAside(t, 'grain'));
  live(t, 300);
  check();
  expect(scenarioGoals(t).find(({ id }) => id === 'aside')!.state).toBe('done');
  // It can come back until the boat leaves, and then the goal is open again.
  expect(takeBack(t, 'pottery')).toBe('');
  live(t, 300);
  check();
  expect(scenarioGoals(t).find(({ id }) => id === 'aside')!.state).toBe('open');
});
test('on the last day the boat leaves with all of it, and another town begins with that', () => {
  const t = first();
  untilLetter(t, 'leaves');
  t.answerLetter();
  setAside(t, 'pottery');
  for (let i = 0; i < 3; i++) setAside(t, 'grain');
  while (!scenarioReport(t)) letterNow(t) ? t.answerLetter(letterNow(t)!.choices[0]?.id) : t.step();
  expect(sagaOf(t)!.book.aside).toBeUndefined();
  expect(sagaOf(t)!.left).toEqual({ grain: 3 * LOAD, pottery: LOAD });
  // The same saga, and its second episode is somewhere else.
  const away = structuredClone(saga.episodes[0]) as Episode;
  Object.assign(away.episode, { number: 2, file: '2-away', stockAside: true, turn: undefined });
  away.id = 'two-doors/2-away';
  const { town } = buildEpisode(away, sagaOf(t));
  // A pot on the shelf of a workshop is no load of ours.
  const stored = (good: 'grain' | 'pottery') =>
    town.state.blds
      .filter(({ kind }) => ['store', 'granary', 'family'].includes(kind))
      .reduce((sum, b) => sum + (b.stock[good] ?? 0), 0);
  expect([stored('grain'), stored('pottery')]).toEqual([3 * LOAD, LOAD]);
  expect(sagaOf(town)!.answers).toEqual(['key/keeps']);
});

// ---------- the next episode ----------
test('the next episode begins in March in the same town, and the years jump', () => {
  const t = afterFirst();
  const homes = t.state.blds.filter(({ kind }) => kind === 'plot').map(({ id, x, y }) => [id, x, y].join());
  const people = countPeople(t);
  expect(today(t)).toMatchObject({ month: 12, shown: 3 });
  expect(nextEpisode(t)!.id).toBe('two-doors/2');
  expect(goOn(t)).toBe(t);
  // For the rules it is the next spring, and for the player two years later.
  expect(today(t)).toMatchObject({ month: 3, year: -26, shown: 6 });
  expect(t.state.tick % MONTH).toBe(0);
  expect([shownYear(t, -27), shownYear(t, -26)]).toEqual([3, 6]);
  for (const home of homes) expect(t.state.blds.map(({ id, x, y }) => [id, x, y].join())).toContain(home);
  expect(countPeople(t)).toBeGreaterThanOrEqual(people);
  expect(foodMonths(t)).toBeGreaterThan(0.5);
  expect(t.state.money).toBeGreaterThanOrEqual(400);
  expect(sagaOf(t)).toMatchObject({
    began: 12,
    answers: ['key/keeps'],
    done: [{ episode: 'two-doors/1', state: 'won', month: 9 }],
  });
  expect(bookOf(t)).toMatchObject({ id: 'two-doors/2', state: 'open', goals: {} });
  expect(sagaOf(t)!.between).toBeUndefined();
  // The changes stand on the wall, each with its place.
  const lines = [...t.state.freePlay!.queue, ...t.state.freePlay!.wall].filter(({ key }) =>
    key.startsWith('return-'),
  );
  expect(lines.map(({ place }) => place !== undefined)).toEqual([true, true]);
  while (t.state.freePlay!.card >= 0) t.nextCard();
  // An answer of the first episode brings a letter in the second.
  untilLetter(t, 'own');
});
test('he may stay until winter is over, and then the town waits for him', () => {
  const t = afterFirst();
  live(t, 40 * MONTH);
  expect(today(t)).toMatchObject({ month: 3, shown: 6 });
  expect(t.state.tick % MONTH).toBe(0);
  goOn(t);
  expect(today(t).shown).toBe(6);
  expect(t.state.freePlay!.years!.length).toBe(1);
});
test('a look at the gate says what is missing', () => {
  const t = afterFirst();
  const [, next] = saga.episodes;
  expect(lookAtGate(t, next)).toMatchObject({ isOpen: true, year: false });
  t.state.money = 20;
  for (const bakery of t.state.blds.filter(({ kind }) => kind === 'bakery'))
    t.remove(tileAt(t, bakery.x, bakery.y));
  t.state.money = 20;
  const homes = t.state.blds.filter(({ kind }) => kind === 'plot');
  for (const home of homes.slice(1)) t.remove(tileAt(t, home.x, home.y));
  t.state.money = 20;
  const before = saveTown(t);
  const gate = lookAtGate(t, next);
  expect(saveTown(t)).toBe(before);
  expect(gate).toMatchObject({ isOpen: true, year: true });
  expect(gate.says).toEqual([SAGA_WORDS.coins(400), SAGA_WORDS.year, SAGA_WORDS.lost('bakery')]);
  goOn(t);
  // Few people get a year more, and the lost building is the first task.
  expect(bookOf(t)!.ends).toBe(next.months + 12);
  while (t.state.freePlay!.card >= 0) t.nextCard();
  expect(guide(t)).toMatchObject({ id: 'lack-bakery', tool: 'bakery' });
});
test('no ground for a work keeps the door shut, and a town without a street hears what is missing', () => {
  const t = afterFirst();
  const next = structuredClone(saga.episodes[1]);
  const started = performance.now();
  next.episode.roomFor = ['camp'];
  expect(lookAtGate(t, next).isOpen).toBe(true);
  // No port without water.
  next.episode.roomFor = ['pans'];
  expect(lookAtGate(t, next)).toMatchObject({ isOpen: false, says: [SAGA_WORDS.noPlace('salt pans')] });
  expect(performance.now() - started).toBeLessThan(3000);
  next.episode.roomFor = [];
  for (let y = 0; y < t.map.size; y++) t.state.roads[y * t.map.size + 9] = 0;
  t.rebuild(true);
  expect(lookAtGate(t, next)).toMatchObject({ isOpen: true, says: [SAGA_WORDS.noRoad] });
});
test('after the last page the town goes on as a free town, in its own years', () => {
  const t = afterFirst();
  expect(keepTown(first())).toBe(false);
  expect(keepTown(t)).toBe(true);
  expect(today(t).shown).toBe(3);
  expect(tools(t)).toContain('vulcan');
  live(t, 15 * MONTH);
  expect(today(t)).toMatchObject({ month: 3, shown: 5 });
  expect(loadTown(saveTown(t)).town).not.toBeNull();
});

test('a missed count comes again after a year, and only the second one is a loss', () => {
  const t = first();
  playEpisode(t, 'idle', undefined);
  expect(bookOf(t)).toMatchObject({ state: 'lost', missed: true, ends: 21 });
  expect(
    t.state
      .freePlay!.wall.concat(t.state.freePlay!.queue)
      .some(({ key, text }) => key === 'count-two-doors/1' && !text.includes('{')),
  ).toBe(true);
  expect(scenarioGoals(t).find(({ id }) => id === 'pots')!.state).toBe('lost');
  // Nobody goes on by accident, and what the scar costs is not decided here.
  expect(goOn(t)).toBeUndefined();
  const scarred = goOn(t, { withScar: true })!;
  expect(sagaOf(scarred)!.scar).toBe('two-doors/1');
}, 60000);

test('the careful player wins the whole saga from some starts, and the idle one loses', () => {
  for (const start of [0, 1, 2, 3]) {
    for (const answer of ['key/keeps', 'key/gives'])
      expect(
        playSaga('two-doors', 'careful', start, answer).map(({ isWon }) => isWon),
        `${start} ${answer}`,
      ).toEqual([true, true]);
    expect(playSaga('two-doors', 'idle', start).map(({ isWon }) => isWon)).toEqual([false]);
  }
}, 240000);

// ---------- saves ----------
/** The living town and the opened one go on side by side, with the same answers. It never copies the living one again: a fault that is
 * there only before the first save would be gone with the copy. */
function besideItsTwin(t: Town, ticks: number, seen: Set<string>) {
  const text = saveTown(t);
  const { town: twin } = loadTown(text);
  if (!twin) throw new Error(`tick ${t.state.tick}: the save does not open`);
  const at = t.state.tick;
  for (let i = 0; i <= ticks; i++) {
    if (i) {
      const letter = letterNow(t);
      const choice = letter?.choices.find((one) => !whyNotAnswer(t, one))?.id;
      for (const one of [t, twin]) {
        if (letter) expect(one.answerLetter(choice)).toBe(true);
        else one.step();
        one.news.length = 0;
      }
    }
    if (i > 2 && i < ticks - 1 && i % 40 && t.state.tick % MONTH) continue;
    if (JSON.stringify(twin.state) === JSON.stringify(t.state)) continue;
    expect(twin.state, `saved at ${at}, tick ${t.state.tick}, ${[...seen]}`).toEqual(t.state);
  }
  return twin;
}
test('an episode, saved and opened at any moment, is the same town for the months after it', () => {
  const seen = new Set<string>();
  for (const seed of [5, 77]) {
    let random = seed;
    const roll = (n: number) => {
      random = (Math.imul(random, 1103515245) + 12345) & 0x7fffffff;
      return (random >> 8) % n;
    };
    let t = beginSaga('two-doors');
    while (t) {
      playEpisode(t, 'careful', seed === 5 ? 'key/keeps' : 'key/gives', (town) => {
        const book = bookOf(town)!;
        const isLetter = !!letterNow(town);
        if (!isLetter && roll(2500)) return;
        for (const [name, isIt] of Object.entries({
          letter: isLetter,
          turned: !!book.turned,
          aside: !!book.aside,
          held: !!book.held,
          second: book.id.endsWith('2'),
          undo: town.canUndo,
        }))
          if (isIt) seen.add(name);
        // While a letter is open nobody steps here: the player answers it himself.
        besideItsTwin(town, isLetter ? 0 : 60 + roll(MONTH), seen);
      });
      if (!nextEpisode(t)) break;
      // Both go through the door, and live on behind it.
      const twin = besideItsTwin(t, 200, seen);
      const [here, there] = [goOn(t)!, goOn(twin)!];
      expect(there.state).toEqual(here.state);
      for (let i = 0; i < 2 * MONTH; i++) for (const one of [here, there]) one.step();
      expect(there.state).toEqual(here.state);
      besideItsTwin(here, 2 * MONTH, seen);
      seen.add('door');
      t = here;
    }
  }
  expect([...seen].sort()).toEqual(['aside', 'door', 'held', 'letter', 'second', 'turned', 'undo']);
}, 300000);

test('the names in a saga are no goods of the town', () => {
  const saga = { hidden: ['silver'], answers: ['iron'], book: { told: { barley: 2 } } };
  expect(mentions({ saga, aim: { now: { id: 'beer' } } }, ['silver', 'iron', 'barley', 'beer'])).toBe(false);
  expect(mentions({ saga, trade: { bought: { beer: [] } } }, ['beer'])).toBe(true);
});

test('one broken line in the book costs that line, and never the town', () => {
  const t = first();
  untilLetter(t, 'leaves');
  t.answerLetter();
  setAside(t, 'pottery');
  live(t, 10);
  const text = saveTown(t);
  const open = (change: (free: NonNullable<Town['state']['freePlay']>) => void) => {
    const save = JSON.parse(text);
    change(save.state.freePlay);
    const { town } = loadTown(JSON.stringify(save), (error) => {
      throw error;
    });
    expect(town).not.toBeNull();
    live(town!, 100);
    return town!;
  };
  expect(JSON.parse(saveTown(loadTown(text).town!)).state).toEqual(JSON.parse(text).state);
  const bad: unknown[] = [null, 7, 'x', [], { a: 'b' }, [7]];
  for (const key of [
    'told',
    'answers',
    'goals',
    'sent',
    'turned',
    'aside',
    'held',
    'ends',
    'state',
    'letter',
    'missed',
  ])
    for (const value of bad) {
      const town = open((free) => Object.assign(free.saga!.book, { [key]: value }));
      expect(sagaOf(town)!.book.id, `${key} ${JSON.stringify(value)}`).toBe('two-doors/1');
      scenarioGoals(town);
    }
  for (const key of ['hidden', 'answers', 'done', 'left', 'scar', 'asked'])
    for (const value of bad)
      expect(sagaOf(open((free) => Object.assign(free.saga!, { [key]: value })))).toBeDefined();
  // Without a book that anybody can read it is a free town, and the years stay.
  for (const value of [null, 7, { id: 'nobody' }, { ...JSON.parse(text).state.freePlay.saga, began: -4 }]) {
    const town = open((free) => Object.assign(free, { saga: value }));
    expect(sagaOf(town)).toBeUndefined();
    expect(today(town).shown).toBe(3);
  }
  for (const value of bad) open((free) => Object.assign(free, { years: value }));
}, 120000);

test('every face that a story may name is drawn, and two of the saga grow up between its episodes', () => {
  const plain = faceSvg('nobody', '', 72);
  for (const face of FACES) if (face !== 'lender') expect(faceSvg(face, '', 72), face).not.toBe(plain);
  const rivers = SAGAS.find(({ id }) => id === 'the-rivers')!;
  const faceOf = (episode: string, who: string) =>
    Object.values(rivers.episodes).find(({ id }) => id === `the-rivers/${episode}`)?.people[who]?.face;
  expect([faceOf('1', 'naevia'), faceOf('3', 'naevia')]).toEqual(['naevia', 'naeviaYoung']);
  expect([faceOf('1', 'marcus'), faceOf('3', 'marcus')]).toEqual(['marcus', 'marcus18']);
  expect(faceOf('3', 'nicon')).toBe('nicon');
});

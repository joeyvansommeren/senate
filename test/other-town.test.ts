// The other town of a saga, and the way home: plan 40, step 8.
import { beforeAll, expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { LOAD } from '../src/data/goods';
import { addSaga } from '../src/data/sagas';
import { RAFT_KEEPS, RAFT_ROOM, type SagaDef } from '../src/data/sagas/form';
import { readSaga } from '../src/data/sagas/read';
import { SAGA_WORDS } from '../src/data/text/sagas';
import { MONTH } from '../src/data/year';
import { setAside } from '../src/sim/aside';
import { dateAt, today } from '../src/sim/calendar';
import { add as put, stockOf } from '../src/sim/goods';
import { gapTo, placeProblem, tilesIn } from '../src/sim/ground';
import { isHomeOf, sentHome, wantedAtHome, whyNoRaft } from '../src/sim/otherTown';
import { beginSaga, comeHome, goOn, isInOtherTown, keepTown, readyTown, sagaOf } from '../src/sim/saga';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, letterNow, scenarioGoals, scenarioReport } from '../src/sim/scenario';
import { Town } from '../src/sim/town';
import { isAt, placeOf } from '../src/ui/saveNames';
import { filesIn } from '../tools/saga';
import { GOODS_BOOK, TownLaw } from './law';

const ID = 'up-the-river';
let files: Record<string, unknown>;
let saga: SagaDef;
beforeAll(async () => {
  files = (await filesIn(`test/sagas/${ID}`)).files;
  const read = readSaga(files);
  if (!read.def) throw new Error([...read.problems, ...read.notYet].join('\n'));
  saga = read.def;
  addSaga(saga);
});
const again = (t: Town) => loadTown(saveTown(t)).town!;
const peopleLive = (t: Town) => t.state.blds.filter((b) => b.kind === 'plot' && b.live).length;
function read(t: Town) {
  while (t.state.freePlay!.card >= 0) t.nextCard();
  return t;
}
/** Lives on, with these answers and else the last one of each letter. */
function live(t: Town, ticks: number, answers: string[] = []) {
  for (let i = 0; i < ticks; ) {
    const letter = letterNow(t);
    if (letter)
      t.answerLetter(
        (letter.choices.find(({ id }) => answers.includes(`${letter.id}/${id}`)) ?? letter.choices.at(-1))
          ?.id,
      );
    else {
      t.step();
      i++;
    }
  }
}
function over(t: Town, state: 'won' | 'lost' = 'won') {
  const book = bookOf(t)!;
  Object.assign(book, { state, letter: null, result: { months: t.month() - sagaOf(t)!.began } });
  return t;
}
/** The home town at the end of the first episode, with four loads in the boat. */
function leave(answers = ['rope/gives', 'families/go']) {
  const t = read(beginSaga(ID));
  for (const good of ['grain', 'grain', 'pottery', 'pottery'] as const) expect(setAside(t, good)).toBe('');
  while (!scenarioReport(t)) live(t, 20, answers);
  expect(scenarioReport(t)!.isWon).toBe(true);
  return t;
}
/** A working quay where one can really stand, with a street to it, and wood in the store. */
function withQuay(t: Town, loads = 8) {
  t.state.money = 5000;
  const size = t.map.size;
  for (let tile = 0; tile < size * size; tile++) {
    const [x, y] = [tile % size, Math.floor(tile / size)];
    if (![undefined, 'street'].includes(placeProblem(t, 'quay', x, y))) continue;
    const gap = gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS.quay.size)));
    if (!gap || (gap.length && !t.pave(gap))) continue;
    const quay = t.place('quay', x, y);
    if (!quay) continue;
    Object.assign(quay, { staffed: true, site: 0 });
    const store = t.listOf('store', ['store'])[0];
    store.stock = {};
    // Nobody brings new wood while the loads are counted.
    for (const b of t.listOf('forester', ['forester'])) b.paused = true;
    put(store, 'wood', loads * LOAD);
    return quay;
  }
  throw new Error('No quay can stand here');
}

test('the boat brings what was set aside and the families who went with it, and the town at home stands still', () => {
  const home = leave();
  const before = saveTown(home);
  const away = goOn(home)!;
  // Only the word of the parting is new.
  expect(sagaOf(home)!.parted).toBe(sagaOf(away)!.parted!);
  const { parted: _, ...saga } = sagaOf(home)!;
  const same = new Town(
    home.map,
    structuredClone({ ...home.state, freePlay: { ...home.state.freePlay!, saga } }),
  );
  expect(saveTown(same)).toBe(before);
  expect(isInOtherTown(away)).toBe(true);
  expect(isInOtherTown(home)).toBe(false);
  expect(away.map.key).toBe('arretium-open');
  expect(stockOf(away, 'pottery') + (away.state.freePlay!.atGate?.pottery ?? 0)).toBeGreaterThanOrEqual(
    2 * LOAD,
  );
  expect(bookOf(away)!.coming).toBe(2);
  expect(sagaOf(away)!.answers).toEqual(['rope/gives']);
  // Each has a save of its own.
  expect(placeOf(home)).toBe(`scenario-saga-${ID}`);
  expect(placeOf(away)).toBe(`scenario-saga-${ID}-away`);
  expect(isAt(`scenario-saga-${ID}`, away)).toBe(false);
  expect(isAt(`scenario-saga-${ID}-away`, again(away))).toBe(true);
  // Who goes on building at home comes no further than that March.
  live(home, 40 * MONTH);
  expect(today(home)).toMatchObject({ month: 3, shown: 5 });
});

test('a raft leaves once a month from a working quay, takes two loads at most, and leaves two here', () => {
  const away = read(goOn(leave())!);
  expect(whyNoRaft(away)).toBe(SAGA_WORDS.raft.noQuay);
  const quay = withQuay(away, 5);
  quay.staffed = false;
  expect(whyNoRaft(away)).toBe(SAGA_WORDS.raft.noHands);
  quay.staffed = true;
  expect(whyNoRaft(away)).toBe('');
  away.clearUndo();
  const law = new TownLaw(away, [GOODS_BOOK]);
  const sent = () => sentHome(bookOf(away)!, 'wood');
  for (let i = 0; i < 250 && !sent(); i++) {
    away.step();
    expect(law.check()).toEqual([]);
  }
  expect(sent()).toBe(RAFT_ROOM);
  expect(bookOf(again(away))).toEqual(bookOf(away));
  const { tick } = away.state;
  while (away.month() === Math.floor(tick / MONTH)) {
    expect(sent()).toBe(RAFT_ROOM);
    away.step();
  }
  // One load more than the two that stay.
  const store = away.listOf('store', ['store'])[0];
  store.stock.wood = (RAFT_KEEPS.wood! + 1) * LOAD;
  quay.staffed = true;
  for (let i = 0; i < 500 && sent() === RAFT_ROOM; i++) {
    quay.staffed = true;
    away.step();
  }
  expect(sent()).toBe(RAFT_ROOM + 1);
  expect(whyNoRaft(away)).toBe(SAGA_WORDS.raft.nothing('wood'));
  expect(wantedAtHome(away)).toEqual([{ good: 'wood', sent: 3, of: 4 }]);
  expect(scenarioGoals(away)[0]).toMatchObject({ now: 3, of: 4 });
});

/** The other town at its end, with four loads sent. */
function awayOver(home: Town, answers: string[], state: 'won' | 'lost' = 'won') {
  const away = read(goOn(home)!);
  live(away, 9 * MONTH, answers);
  bookOf(away)!.sentHome = { wood: 4 * LOAD };
  return over(away, state);
}
test('coming home: the town as it was, the wood in its store, three lines on the wall and a bench that is there', () => {
  const home = leave();
  const homes = peopleLive(home);
  const wood = stockOf(home, 'wood');
  const away = awayOver(home, ['tertia/stays']);
  const t = comeHome(again(home), again(away))!;
  expect(t.map.key).toBe('river-mouth');
  expect(today(t)).toMatchObject({ month: 3, shown: 8 });
  expect(peopleLive(t)).toBeGreaterThanOrEqual(homes);
  expect(stockOf(t, 'wood') + (t.state.freePlay!.atGate?.wood ?? 0)).toBeGreaterThanOrEqual(
    wood + 4 * LOAD - LOAD,
  );
  expect(sagaOf(t)).toMatchObject({ answers: ['rope/gives', 'tertia/stays'], began: t.month() });
  expect(sagaOf(t)!.done.map(({ episode }) => episode)).toEqual([`${ID}/1`, `${ID}/2`]);
  const lines = t.state.freePlay!.queue.filter(({ key }) => key.startsWith('return-'));
  expect(lines.map(({ text }) => text)).toEqual([
    'The wood lies in the store. It smells of another hill.',
    'The long rope hangs at the gate. She sent it back.',
    'There is a bench beside the door. Nobody put it there.',
  ]);
  const bench = t.state.freePlay!.pieces!.find(({ kind }) => kind === 'bench')!;
  expect(lines[2].place).toBe(bench.tile);
  expect(t.state.freePlay!.others).toEqual([
    { name: 'the other end', map: 'arretium-open', sends: { wood: 6 * LOAD }, came: t.month() },
  ]);
  // The years never run back, and a save is the same town.
  const years = Array.from({ length: t.month() + 1 }, (_, m) => dateAt(t, m).year * 12 + dateAt(t, m).month);
  expect(years.every((n, i) => !i || n > years[i - 1])).toBe(true);
  const twin = again(t);
  for (const one of [read(t), read(twin)]) live(one, 2 * MONTH);
  expect(twin.state).toEqual(JSON.parse(JSON.stringify(t.state)));
});
test('the boat of the other town comes every March, also to the town that became free', () => {
  for (const [answer, loads] of [
    ['tertia/stays', 6],
    ['tertia/home', 2],
  ] as const) {
    const home = leave();
    const t = read(comeHome(home, awayOver(home, [answer]))!);
    const of = () => (t.state.freePlay!.others ?? [])[0];
    expect(of().sends).toEqual({ wood: loads * LOAD });
    const first = of().came;
    live(t, 11 * MONTH);
    expect(of().came).toBe(first);
    over(t);
    expect(keepTown(t)).toBe(true);
    t.clearUndo();
    const law = new TownLaw(t, [GOODS_BOOK]);
    // The book is followed in each tick, or it misses the turn of a month.
    for (let i = 0; i < 2 * MONTH; i++) {
      live(t, 1);
      expect(law.check()).toEqual([]);
    }
    expect(of().came).toBe(first + 12);
    expect(again(t).state.freePlay!.others).toEqual(t.state.freePlay!.others);
  }
});
test('only the two towns of one road belong together', () => {
  const home = leave();
  const away = awayOver(home, []);
  expect(isHomeOf(home, away)).toBe(true);
  expect(isHomeOf(away, home)).toBe(false);
  const other = again(home);
  sagaOf(other)!.book.result!.months++;
  expect(isHomeOf(other, away)).toBe(false);
  expect(comeHome(other, away)).toBeUndefined();
  // The ordinary way goes on in the same town, and from here nobody may take it.
  expect(goOn(away)).toBeUndefined();
});
test('a late parting and a loss: the years go on in both towns, and the scar comes home', () => {
  const home = leave();
  home.state.freePlay!.years![0].add += 2;
  const away = awayOver(home, [], 'lost');
  expect(today(read(away)).shown).toBe(6);
  expect(sagaOf(away)!.late).toBe(1);
  const t = comeHome(home, away)!;
  expect(today(t).shown).toBe(8);
  expect(sagaOf(t)!.scar).toBe(`${ID}/2`);
  expect(sagaOf(t)!.late).toBeUndefined();
});
test('the ready town: for who has no town of his own any more, with the same answers and the same boat', () => {
  const home = leave();
  const away = awayOver(home, ['tertia/stays']);
  const t = readyTown(away)!;
  expect(t.map.key).toBe('river-mouth');
  expect(placeOf(t)).toBe(`scenario-saga-${ID}`);
  expect(sagaOf(t)).toMatchObject({ began: 0, answers: ['rope/gives', 'tertia/stays'] });
  expect(today(t)).toMatchObject({ month: 3, shown: 8 });
  // What the first episode hid at home is hidden here too, until the third one opens it.
  expect(sagaOf(t)!.hidden).toContain('council');
  expect(sagaOf(t)!.hidden).not.toContain('gods');
  expect(t.state.freePlay!.others).toHaveLength(1);
  expect(stockOf(t, 'wood')).toBeGreaterThan(2 * LOAD);
  read(t);
  live(t, 14 * MONTH);
  expect(scenarioReport(t)?.isWon).toBe(true);
  expect(readyTown(home)).toBeUndefined();
});
test('a broken save loses only the broken line', () => {
  const home = leave();
  const t = comeHome(home, awayOver(home, ['tertia/stays']))!;
  for (const wrong of [{ name: 1 }, { came: 9999 }, { sends: { gold: 1 } }, { sends: [] }]) {
    const save = JSON.parse(saveTown(t));
    Object.assign(save.state.freePlay.others[0], wrong);
    const { town } = loadTown(JSON.stringify(save));
    expect(town!.state.freePlay!.others, JSON.stringify(wrong)).toBeUndefined();
    expect(sagaOf(town!)).toBeDefined();
  }
});
test('the reader names what is wrong with the other town and the ready one', () => {
  const change = (name: string, more: object) => {
    const { problems } = readSaga({ ...files, [name]: { ...(files[name] as object), ...more } });
    return problems.join('\n');
  };
  expect(
    change('2', { afterwards: { name: 'x', sends: [{ when: { chosen: 'tertia/stays' }, wood: 6 }] } }),
  ).toContain('The last line has no "when"');
  expect(change('3', { afterwards: { name: 'x', sends: [{ wood: 6 }] } })).toContain(
    'Only a town that the player leaves again',
  );
  expect(change('ready-3', { town: [] })).toContain('ready-3.yaml, town');
  expect(change('ready-3', { stock: { gold: 2 } })).toContain('ready-3.yaml, stock');
  expect(readSaga({ ...files, 'ready-2': files['ready-3'] }).problems.join()).toContain(
    'No episode with this number',
  );
  expect(change('saga', { id: 'rivers-away' })).toContain('saga.yaml, id');
});

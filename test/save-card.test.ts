// The third look of review 46: what a save is, read from its own text, and a browser that refuses one read or one write. Free towns and
// the old stories stand here beside the saga, because all of them go through the same doors.
import { beforeEach, expect, test } from 'bun:test';
import { ARRETIUM, COMUM, RIVER_MOUTH } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { beginSaga, goOn, sagaOf } from '../src/sim/saga';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, letterNow } from '../src/sim/scenario';
import { Town } from '../src/sim/town';

const PREFIX = 'senate-';
const kept = new Map<string, string>();
/** Keys of which the next read is refused, and keys that take nothing more. */
let [unread, full]: [string[], string[]] = [[], []];
const browser = {
  getItem(key: string) {
    const at = unread.indexOf(key.slice(PREFIX.length));
    if (at >= 0) {
      unread.splice(at, 1);
      throw new Error('refused');
    }
    return kept.get(key) ?? null;
  },
  setItem(key: string, value: string) {
    if (full.includes(key.slice(PREFIX.length))) throw new Error('full');
    kept.set(key, value);
  },
  removeItem: (key: string) => void kept.delete(key),
};
Object.assign(globalThis, {
  localStorage: new Proxy(browser, {
    ownKeys: () => [...kept.keys()],
    getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
  }),
});
const saves = await import('../src/ui/saves');
const names = await import('../src/ui/saveNames');
const places = await import('../src/ui/places');
const { storage } = await import('../src/ui/game');
const ways = await import('../src/ui/waysBack');
const { cardOf, isSameEpisode } = await import('../src/ui/saveCard');
const { openRank, rememberRank } = await import('../src/ui/rankCard');

const MAIN = 'scenario-saga-the-rivers' as const;
const JANUARY = `january-${MAIN}` as const;
const START = `start-${MAIN}` as const;
const FREE = 'free-river-mouth' as const;
const put = (name: string, text: string) => kept.set(`${PREFIX}save-${name}`, text);
const there = (name: string) => kept.get(`${PREFIX}save-${name}`);
const write = (t: Town, town = 'mine', revision = 3) => saveTown(t, { town, revision, waiting: [] });
beforeEach(() => {
  kept.clear();
  [unread, full] = [[], []];
  saves.forgetProblems();
});
function read(t: Town) {
  while (t.state.freePlay!.card >= 0) t.nextCard();
  return t;
}
function live(t: Town, months: number, answer = '') {
  for (let i = 0; i < months * MONTH; ) {
    const letter = letterNow(t);
    if (letter) t.answerLetter((letter.choices.find(({ id }) => id === answer) ?? letter.choices.at(-1))?.id);
    else {
      t.step();
      i++;
    }
  }
}
const over = (t: Town) =>
  Object.assign(bookOf(t)!, {
    state: 'lost',
    letter: null,
    result: { months: t.month() - sagaOf(t)!.began },
  });
const second = () => {
  const t = read(beginSaga('the-rivers'));
  live(t, 12);
  over(t);
  return read(goOn(t, { withScar: true })!);
};

test('1: a read that the browser refused is no empty place, so a new town never lands on an old one', () => {
  const old = new Town(RIVER_MOUTH, 'freePlay');
  old.state.money = 5678;
  put(FREE, write(old));
  const before = there(FREE);
  unread = [`save-${FREE}`];
  const at = saves.newPlace('river-mouth');
  expect(names.hasTail(at)).toBe(true);
  const fresh = new Town(RIVER_MOUTH, 'freePlay');
  saves.claimSave(fresh, at);
  expect(saves.writeSave(at, fresh, [])).toBe(true);
  expect(there(FREE)).toBe(before!);
  // The same for a place that only holds one town: the claim does not take a refused read for an empty one.
  const story = new Town(ARRETIUM);
  story.state.money = 99;
  put('game', write(story));
  const game = there('game');
  unread = ['save-game'];
  const next = new Town(ARRETIUM);
  saves.claimSave(next);
  expect(saves.writeSave('game', next, [])).toBe(false);
  expect(there('game')).toBe(game!);
});
test('3: another beginning is another life, also with the same number and the same day', () => {
  const town = (answer: string, mark: string) => {
    const t = read(beginSaga('the-rivers'));
    sagaOf(t)!.mark = mark;
    live(t, 10, answer);
    return t;
  };
  const first = town('kept', 'one');
  const again = town('sold', 'two');
  put(MAIN, write(again, 'mine', 9));
  put(JANUARY, write(first, 'mine', 5));
  const now = saves.readSave(MAIN)!;
  live(now, 1);
  expect(ways.januaryWay(now)).toBeNull();
  put(JANUARY, write(again, 'mine', 5));
  expect(ways.januaryWay(now)!.town.state.freePlay!.saga!.book.answers).toContain('boat/sold');
  // The mark is read from a save only if it is a short word.
  const save = JSON.parse(write(first));
  save.state.freePlay.saga.mark = { long: 1 };
  expect(sagaOf(loadTown(JSON.stringify(save)).town!)!.mark).toBeUndefined();
});
test('5: two saves without a number are no proof of one game', () => {
  const [story, other] = [new Town(ARRETIUM), new Town(ARRETIUM)];
  other.state.money = 1;
  const file = [
    { name: 'game', text: write(story, '') },
    { name: 'january', text: write(other, '') },
  ];
  expect(saves.openWhole('game', file)).toBeTruthy();
  const [now, january] = [saves.readSave('game')!, saves.readSave('january')!];
  expect(saves.isSameGame(january, now)).toBe(false);
  // With one number they stay together, in a story and in a free town.
  kept.clear();
  expect(
    saves.openWhole(
      'game',
      file.map(({ name, text }) => ({ name, text: text.replace('"town":""', '"town":"one"') })),
    ),
  ).toBeTruthy();
  expect(saves.isSameGame(saves.readSave('january')!, saves.readSave('game')!)).toBe(true);
  // An old free town has no number, but it has its founding day.
  kept.clear();
  const free = new Town(RIVER_MOUTH, 'freePlay');
  free.state.freePlay!.start = 1234;
  const stranger = new Town(RIVER_MOUTH, 'freePlay');
  stranger.state.freePlay!.start = 77;
  const pair = (one: Town) => [
    { name: FREE, text: write(free, '') },
    { name: 'january-river-mouth', text: write(one, '') },
  ];
  for (const [one, isOne] of [
    [free, true],
    [stranger, false],
  ] as const) {
    kept.clear();
    expect(saves.openWhole(FREE, pair(one))).toBeTruthy();
    expect(saves.isSameGame(saves.readSave('january-river-mouth')!, saves.readSave(FREE)!)).toBe(isOne);
  }
});
test('6: the way back on the title is of the same saga, and says of which episode it is', () => {
  const now = second();
  live(now, 3);
  const damaged = write(now, 'mine', 9).replace('"tick":', '"tick":"x","was":');
  const before = read(beginSaga('the-rivers'));
  live(before, 10);
  put(MAIN, damaged);
  // The January of the episode before may be all that is left. It says so.
  put(JANUARY, write(before, 'mine', 5));
  expect(saves.findSave(MAIN).town).toBeNull();
  expect(saves.wayBack(MAIN)).toMatchObject({ episode: 'The boat came home', isOlder: true });
  const same = second();
  live(same, 2);
  put(JANUARY, write(same, 'mine', 8));
  expect(saves.wayBack(MAIN)).toMatchObject({ episode: 'The water moves the door', isOlder: false });
  // One that lost its saga is no way back into it.
  const lost = JSON.parse(write(same, 'mine', 8));
  lost.state.freePlay.saga.book.id = 'the-rivers/99';
  put(JANUARY, JSON.stringify(lost));
  expect(saves.wayBack(MAIN)).toBeNull();
  // A free town and the old story have their way back as before.
  const free = new Town(RIVER_MOUTH, 'freePlay');
  put(FREE, write(free, 'free', 9).replace('"tick":', '"tick":"x","was":'));
  put('january-river-mouth', write(free, 'free', 5));
  expect(saves.wayBack(FREE)).toMatchObject({ isOlder: false });
  const story = new Town(ARRETIUM);
  put('game', write(story, 'old', 9).replace('"tick":', '"tick":"x","was":'));
  put('january', write(story, 'old', 5));
  expect(saves.wayBack('game')).toMatchObject({ isOlder: false });
});
test('7: a saga lives on its own land, in a file, on the title and when it is written', () => {
  const t = read(beginSaga('the-rivers'));
  const lake = new Town(COMUM, 'freePlay');
  lake.state.freePlay!.saga = structuredClone(sagaOf(t)!);
  lake.state.freePlay!.card = -1;
  const text = write(lake);
  const { town } = loadTown(text);
  expect(sagaOf(town!)).toBeUndefined();
  for (const name of [MAIN, JANUARY, START]) expect(names.isAt(name, town!)).toBe(false);
  put(MAIN, text);
  expect(saves.findSave(MAIN).town).toBeNull();
  expect(saves.openWhole(MAIN, [{ name: MAIN, text }])).toBe('');
});
test('8: a file with more than the browser has can still be opened', () => {
  const now = second();
  const start = write(now, 'mine', 4);
  live(now, 3);
  const main = write(now, 'mine', 9);
  const file = [
    { name: MAIN, text: main },
    { name: START, text: start },
  ];
  put(MAIN, main);
  put(START, start);
  expect(saves.fileStatus(MAIN, main, file)).toBe('here');
  kept.delete(`${PREFIX}save-${START}`);
  expect(saves.fileStatus(MAIN, main, file)).toBe('known');
  // A free town and the story, each without its January.
  for (const [name, january, t] of [
    [FREE, 'january-river-mouth', new Town(RIVER_MOUTH, 'freePlay')],
    ['game', 'january', new Town(ARRETIUM)],
  ] as const) {
    const text = write(t);
    const both = [
      { name, text },
      { name: january, text },
    ];
    put(name, text);
    expect(saves.fileStatus(name, text, both)).toBe('known');
    put(january, text);
    expect(saves.fileStatus(name, text, both)).toBe('here');
  }
});
test('9: a saga has no picture of its rank, and no warning after a good save', () => {
  put(MAIN, write(second()));
  const t = saves.readSave(MAIN)!;
  openRank(t);
  rememberRank(t);
  expect(saves.writeSave(MAIN, t, [])).toBe(true);
  expect(saves.savingProblem()).toBeUndefined();
  expect([...kept.keys()].filter((key) => key.includes('rank'))).toEqual([]);
  // A free town keeps its own.
  const free = new Town(RIVER_MOUTH, 'freePlay');
  saves.claimSave(free, FREE);
  saves.writeSave(FREE, free, []);
  rememberRank(free);
  expect(there('rank-river-mouth')).toBeDefined();
});
test('last look 1: a town that is removed or deleted is no longer the one on the screen', () => {
  for (const at of [FREE, 'free-river-mouth.two'] as const) {
    kept.clear();
    put(at, write(new Town(RIVER_MOUTH, 'freePlay')));
    const t = saves.readSave(at)!;
    expect([saves.ownsSave(t), saves.isOvertaken(t), saves.isGone(t)]).toEqual([true, false, false]);
    expect(saves.removeTown(at)).toBe(true);
    expect([saves.ownsSave(t), saves.isOvertaken(t), saves.isGone(t)]).toEqual([false, true, true]);
    if (at === FREE) continue;
    expect(places.deleteTown(storage, at)).toBe(true);
    expect([saves.ownsSave(t), saves.isOvertaken(t), saves.isGone(t)]).toEqual([false, true, true]);
  }
  // Another window played it on: then it is overtaken, and not gone. A refused read says nothing about it.
  put(FREE, write(new Town(RIVER_MOUTH, 'freePlay')));
  const t = saves.readSave(FREE)!;
  put(FREE, write(new Town(RIVER_MOUTH, 'freePlay'), 'mine', 9));
  expect([saves.isOvertaken(t), saves.isGone(t)]).toEqual([true, false]);
  unread = [`save-${FREE}`, `save-${FREE}`, `save-${FREE}`];
  expect(saves.isGone(t)).toBe(false);
});
test('last look 2: a story of which the read was refused is not missing, so a restore leaves it alone', () => {
  const story = write(new Town(ARRETIUM));
  put('game', story);
  unread = ['save-game'];
  expect(saves.fileStatus('game', story)).toBe('known');
  kept.clear();
  expect(saves.fileStatus('game', story)).toBe('missing');
  // Also where the place leads to a set of its own.
  expect(saves.openWhole('game', [{ name: 'game', text: story }])).toBeTruthy();
  const at = kept.get(`${PREFIX}place-game`);
  for (const key of ['place-game', `set-${at}-game`]) {
    unread = [key];
    expect(saves.fileStatus('game', story)).not.toBe('missing');
  }
});
test('last look 3: a file says before it opens that its January is of no provable use', () => {
  const [story, january] = [new Town(ARRETIUM), new Town(ARRETIUM)].map((t) => write(t, ''));
  const file = (...texts: string[]) => texts.map((text, i) => ({ name: ['game', 'january'][i], text }));
  expect(places.notWith('game', file(story, january))).toEqual(['january']);
  const withNumber = (text: string) => text.replace('"town":""', '"town":"one"');
  expect(places.notWith('game', file(withNumber(story), withNumber(january)))).toEqual([]);
  expect(places.notWith('game', file(withNumber(story)))).toEqual([]);
  expect(places.notWith('game', file(withNumber(story), 'no save'))).toEqual(['january']);
});
test('last look 4: a town that lost the name of its map still has its January', () => {
  const noMap = (text: string) => text.replace(/"map":"[^"]*",?/, '');
  const free = new Town(RIVER_MOUTH, 'freePlay');
  const story = new Town(ARRETIUM);
  const saga = read(beginSaga('the-rivers'));
  for (const [at, january, t] of [
    [FREE, 'january-river-mouth', free],
    ['game', 'january', story],
    [MAIN, JANUARY, saga],
  ] as const) {
    put(at, noMap(write(t, 'mine', 9)));
    expect(cardOf(there(at)!)!.map).toBe('');
    put(january, write(t, 'mine', 5));
    expect(saves.findSave(at).town).toBeNull();
    expect(saves.wayBack(at)).toMatchObject({ isOlder: false });
    // Another game, or a town of other land, is still no way back.
    put(january, write(t, 'other', 5));
    expect(saves.wayBack(at)).toBeNull();
    put(january, write(new Town(COMUM, 'freePlay'), 'mine', 5));
    expect(saves.wayBack(at)).toBeNull();
  }
});
test('the card of a save is read from its text alone', () => {
  const now = second();
  sagaOf(now)!.mark = 'abc';
  expect(cardOf(write(now, 'mine', 7))).toMatchObject({
    game: 'mine',
    revision: 7,
    map: 'river-mouth',
    saga: 'the-rivers',
    episode: 'the-rivers/2',
    began: sagaOf(now)!.began,
    mark: 'abc',
  });
  expect(cardOf('half a te')).toBeNull();
  expect(cardOf('{"state":5}')).toBeNull();
  const [one, two] = [cardOf(write(new Town(ARRETIUM)))!, cardOf(write(new Town(RIVER_MOUTH, 'freePlay')))!];
  expect(isSameEpisode(one, one)).toBe(true);
  expect(isSameEpisode(one, two)).toBe(false);
});

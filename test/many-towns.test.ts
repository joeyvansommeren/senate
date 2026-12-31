// More than one town at one place. The towns that a player had before lie under the names that they always had, and nothing that
// happens to another town may touch them. So each thing that he can do is stopped after each change of the memory, as a crash would
// do it, and is done in a browser that is full from each change on.
import { beforeEach, expect, test } from 'bun:test';
import { ARRETIUM, COMUM, FREE_MAPS, RIVER_MOUTH } from '../src/data/maps';
import { SCENARIOS, scenarioOf } from '../src/data/scenarios';
import { MONTH } from '../src/data/year';
import { note } from '../src/sim/coins';
import { loadTown, saveTown } from '../src/sim/save';
import { buildScenario } from '../src/sim/scenarioTown';
import { Town } from '../src/sim/town';
import { packTowns, unpackTowns } from '../src/ui/townFile';
import { varied } from './players/starts';

const PREFIX = 'senate-';
/** The memory of the browser. After so many changes nothing more arrives, or it is full. */
const kept = new Map<string, string>();
let [changes, stops, full] = [0, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
const browser = {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem(key: string, value: string) {
    changes++;
    if (changes > full) throw new Error('full');
    if (changes <= stops) kept.set(key, value);
  },
  removeItem(key: string) {
    changes++;
    if (changes <= stops) kept.delete(key);
  },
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

const BASE = 'free-river-mouth' as const;
const text = (coins: number, id: string, revision = 3, map = RIVER_MOUTH) => {
  const t = new Town(map, 'freePlay');
  t.state.money = coins;
  return saveTown(t, { town: id, revision, waiting: [] });
};
/** What a player of today has: a town with its January and its last rank, and one that this version cannot read. */
const TODAY: Record<string, string> = {
  'save-free-river-mouth': text(100, 'mine'),
  'save-january-river-mouth': text(101, 'mine'),
  'save-rank-river-mouth': text(102, 'mine'),
  'save-free-comum': text(1, 'newer').replace('"version":2', '"version":99'),
  'save-january': 'half a te',
  'last-save': BASE,
};
beforeEach(() => {
  [stops, full] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  kept.clear();
  for (const [key, value] of Object.entries(TODAY)) kept.set(PREFIX + key, value);
  changes = 0;
});
const isUntouched = () =>
  Object.entries(TODAY).every(([key, value]) => key === 'last-save' || kept.get(PREFIX + key) === value);
const coinsOf = (name: string) => saves.readSave(name as typeof BASE)?.state.money;
const listed = () => saves.freeTowns('river-mouth').map(coinsOf).sort();

/** Founds a town beside the others, as main.ts does it. */
function found(coins: number, map = RIVER_MOUTH) {
  const town = new Town(map, 'freePlay');
  town.state.money = coins;
  const name = saves.newPlace(map.key);
  saves.claimSave(town, name);
  const isSaved = saves.writeSave(name, town, []);
  if (isSaved) {
    saves.writeSave(saves.januarySaveOf(town), town, []);
    saves.writeSave(saves.rankSaveOf(town), town, []);
  }
  return { town, name, isSaved };
}
function copy(name: typeof BASE) {
  const at = saves.newPlace('river-mouth');
  return saves.openWhole(at, saves.wholeTown(name), true) ? at : '';
}

test('each name knows its town, also when nothing lies there, and a tail never leads to the story', () => {
  const mains = [
    'game' as const,
    ...FREE_MAPS.flatMap(({ key }) => [names.freeSave(key), names.furtherSave(key, 'k3f9')]),
    ...SCENARIOS.map(({ id }) => names.scenarioSave(id)),
  ];
  const all = mains.flatMap((main) => names.savesOf(main).map((name) => [name, main] as const));
  expect(new Set(all.map(([name]) => name)).size).toBe(all.length);
  for (const [name, main] of all) expect(names.townOf(name), name).toBe(main);
  expect(names.savesOf(names.furtherSave('comum', 'k3f9'))).toEqual([
    'free-comum.k3f9',
    'january-comum.k3f9',
    'rank-comum.k3f9',
  ]);
  expect<string>(names.plainName('january-comum.k3f9')).toBe('january-comum');
});
test('to look at the towns writes nothing', () => {
  expect(listed()).toEqual([100]);
  expect(saves.usedPlaces()).toEqual(['game', BASE, 'free-comum'] as never);
  expect(changes).toBe(0);
});
test('saving twice only keeps the revision if the tick, the town and the notices all agree', () => {
  const { name, town } = found(200);
  const write = (waiting: string[] = []) => {
    expect(saves.writeSave(name, town, waiting)).toBe(true);
    const text = saves.saveThere(name);
    expect(text).toBe(saves.textOf(town, waiting));
    return JSON.parse(text).revision;
  };
  const first = write();
  expect(write()).toBe(first);
  town.state.tick++;
  expect(write()).toBe(first + 1);
  expect(write()).toBe(first + 1);
  town.state.money++;
  expect(write()).toBe(first + 2);
  expect(write(['news'])).toBe(first + 3);
  expect(write(['news'])).toBe(first + 3);
});

test('a second and a third town stand beside the first one, each with its own January and its own rank', () => {
  const [second, third] = [found(200), found(300)];
  expect(listed()).toEqual([100, 200, 300]);
  expect(isUntouched()).toBe(true);
  for (const { town, name } of [second, third]) {
    expect(saves.mainSaveOf(town)).toBe(name);
    town.state.money += 7;
    expect(saves.writeSave(saves.mainSaveOf(town), town, [])).toBe(true);
  }
  expect(listed()).toEqual([100, 207, 307]);
  // The one that opens again knows its place, and so does its January.
  const again = saves.readSave(third.name)!;
  expect(saves.mainSaveOf(again)).toBe(third.name);
  const back = saves.readSave(saves.januarySaveOf(again))!;
  expect(saves.mainSaveOf(back)).toBe(third.name);
  expect(saves.isSameGame(back, again)).toBe(true);
  expect(isUntouched()).toBe(true);
});
test('the first town of an empty place has the name that an older version of the game knows', () => {
  kept.delete(`${PREFIX}save-free-comum`);
  expect(saves.newPlace('comum')).toBe('free-comum');
  kept.set(`${PREFIX}save-free-comum`, 'broken');
  expect(saves.newPlace('comum')).toStartWith('free-comum.');
});
test('a town that lost its papers cannot write over the first one', () => {
  const stray = new Town(RIVER_MOUTH, 'freePlay');
  expect(saves.writeSave(BASE, stray, [])).toBe(false);
  expect(isUntouched()).toBe(true);
});

test('a window left open cannot put a removed or deleted town back by saving', () => {
  for (const { name } of [found(200), { name: copy(BASE) as typeof BASE }]) {
    const old = saves.readSave(name)!;
    const original = saves.saveThere(name);
    expect(saves.removeTown(name)).toBe(true);
    old.state.money++;
    expect(saves.writeSave(name, old, [])).toBe(false);
    expect(saves.saveThere(name)).toBe(original);
    expect(places.deleteTown(storage, name)).toBe(true);
    expect(saves.writeSave(name, old, [])).toBe(false);
    expect(saves.writeSave(saves.januarySaveOf(old), old, [])).toBe(false);
    expect(saves.saveThere(name)).toBe('');
  }
  expect(listed()).toEqual([100]);
});

test('a town under the wrong name cannot open as the story and is put aside intact', () => {
  const misplaced = TODAY['save-free-river-mouth'];
  storage.set('save-game', misplaced);
  expect(saves.findSave('game')).toEqual({ town: null, problem: 'damaged' });
  expect(places.putAside(storage, 'game')).toBe(true);
  expect(places.asides(storage, 'game').map(({ key }) => storage.get(key))).toEqual([misplaced]);
});

test('when the browser denies the list of saves, no picture is known to be spare', () => {
  const previous = globalThis.localStorage;
  try {
    Object.assign(globalThis, {
      localStorage: new Proxy(previous, {
        ownKeys() {
          throw new Error('denied');
        },
      }),
    });
    expect(saves.savedGames()).toBeUndefined();
  } finally {
    Object.assign(globalThis, { localStorage: previous });
  }
});

const DEEDS: Record<string, { before?: () => void; does: () => void; ends: number[] }> = {
  found: { does: () => found(200), ends: [100, 200] },
  copy: { does: () => copy(BASE), ends: [100, 100] },
  rename: {
    before: () => found(200),
    does: () => saves.renameTown(saves.freeTowns('river-mouth').find((name) => name !== BASE)!, 'Reed Bank'),
    ends: [100, 200],
  },
  remove: {
    before: () => found(200),
    does: () => saves.removeTown(saves.freeTowns('river-mouth').find((name) => name !== BASE)!),
    ends: [100],
  },
  'remove the first one': { does: () => saves.removeTown(BASE), ends: [] },
  delete: {
    before: () => {
      const { name } = found(200);
      places.hideTown(storage, name);
    },
    does: () => places.deleteTown(storage, saves.hiddenTowns()[0].name),
    ends: [100],
  },
};
for (const [what, { before, does, ends }] of Object.entries(DEEDS)) {
  /** The memory as it is before that deed, and how many changes the deed makes. */
  const start = () => {
    before?.();
    const at = new Map(kept);
    const was = listed();
    changes = 0;
    does();
    const count = changes;
    return { at, was, count };
  };
  const again = (at: Map<string, string>) => {
    kept.clear();
    for (const [key, value] of at) kept.set(key, value);
    changes = 0;
  };
  test(`${what}: it works, and no old save changes`, () => {
    start();
    expect(listed()).toEqual(ends);
    expect(isUntouched()).toBe(true);
  });
  test(`${what}: a crash after each change leaves the towns of before or of after, all of them whole`, () => {
    const { at, was, count } = start();
    expect(count).toBeGreaterThan(0);
    for (let n = 0; n <= count; n++) {
      again(at);
      stops = n;
      does();
      stops = Number.POSITIVE_INFINITY;
      expect([was, ends], `stopped after ${n}`).toContainEqual(listed());
      expect(isUntouched()).toBe(true);
      // The start of the next day clears what the crash left, and takes no town with it.
      const now = listed();
      places.cleanSets(storage);
      places.forgetTest(storage);
      expect(listed()).toEqual(now);
      expect(isUntouched()).toBe(true);
    }
  });
  test(`${what}: a browser that is full from any change on loses nothing`, () => {
    const { at, was, count } = start();
    for (let n = 0; n <= count; n++) {
      again(at);
      full = n;
      does();
      full = Number.POSITIVE_INFINITY;
      expect([was, ends], `full after ${n}`).toContainEqual(listed());
      // Without room only the pictures of a rank may go, as before.
      for (const [key, value] of Object.entries(TODAY))
        if (key !== 'last-save' && !key.startsWith('save-rank-'))
          expect(kept.get(PREFIX + key), key).toBe(value);
    }
  });
}

test('a removed town is there again when he opens it, or when an older version of the game plays it on', () => {
  expect(places.hideTown(storage, BASE)).toBe(true);
  expect(listed()).toEqual([]);
  expect(saves.hiddenTowns().map(({ name }) => name)).toEqual([BASE]);
  expect(saves.lastSave()).not.toBe(BASE);
  // The next town does not take the place of the hidden one.
  expect(saves.newPlace('river-mouth')).toStartWith(`${BASE}.`);
  places.showTown(storage, BASE);
  expect(listed()).toEqual([100]);
  places.hideTown(storage, BASE);
  kept.set(`${PREFIX}save-${BASE}`, text(130, 'mine', 9));
  expect(listed()).toEqual([130]);
  expect(saves.hiddenTowns()).toEqual([]);
});
test('no yes deletes a town with a name of before, and none that he did not remove first', () => {
  places.hideTown(storage, BASE);
  expect(places.deleteTown(storage, BASE)).toBe(false);
  const { name } = found(200);
  expect(places.deleteTown(storage, name)).toBe(false);
  places.hideTown(storage, name);
  expect(places.deleteTown(storage, name)).toBe(true);
  expect(storage.keys(`save-${name}`)).toEqual([]);
  expect(isUntouched()).toBe(true);
});
test('a copy is a game of its own: another number, its own January, and what happens to one does not reach the other', () => {
  const at = copy(BASE) as typeof BASE;
  const [first, other] = [saves.readSave(BASE)!, saves.readSave(at)!];
  expect(saves.gameIdOf(other)).not.toBe(saves.gameIdOf(first));
  expect(JSON.stringify(other.state)).toBe(JSON.stringify(first.state));
  const january = saves.readSave(saves.januarySaveOf(other))!;
  expect(saves.isSameGame(january, other)).toBe(true);
  other.state.money = 555;
  expect(saves.writeSave(at, other, [])).toBe(true);
  expect(listed()).toEqual([100, 555]);
  expect(isUntouched()).toBe(true);
});
test('a file keeps the count from home apart from both river towns and the gold of Comum', async () => {
  const home = new Town(ARRETIUM);
  home.startEpisode(2);
  Object.assign(home.state.story!, { ended: true, result: { months: 21, people: 350, food: 8, coins: 700 } });
  const coast = buildScenario(scenarioOf('the-mark'), home).town;
  const story = names.placeOf(coast);
  const lake = varied(new Town(COMUM, 'freePlay', 'calm'), 1);
  lake.state.tick = 10 * MONTH;
  lake.state.money = -300;
  Object.assign(lake.state.freePlay!.gold!, { sand: { 3: 350 }, dust: 40, last: 9, stoneFirst: true });
  note(lake, 'wages', -100);
  lake.step();
  expect(lake.state.money).toBe(-200);
  expect(lake.state.freePlay!.annals![0].line).toBe('gold');
  const lakeName = saves.newPlace('comum');
  for (const [t, name] of [
    [coast, story],
    [lake, lakeName],
  ] as const) {
    saves.claimSave(t, name);
    expect(saves.writeSave(name, t, [])).toBe(true);
    expect(saves.writeSave(names.januaryOf(name), t, [])).toBe(true);
  }
  const twin = copy(BASE) as typeof BASE;
  const games = [BASE, twin, story, lakeName];
  const towns = games.map((name) => ({ saves: saves.wholeTown(name), pictures: [] }));
  const file = await unpackTowns(await packTowns({ towns, marks: {} }));
  if (typeof file === 'string') throw new Error(file);
  kept.clear();
  for (const [i, row] of file.towns.entries()) {
    const name = games[i];
    expect(saves.openWhole(name, row.saves)).toBeTruthy();
    const town = saves.readSave(name)!;
    expect(saves.isSameGame(town, saves.readSave(names.januaryOf(name))!)).toBe(true);
    expect(town.state).toEqual(JSON.parse(towns[i].saves[0].text).state);
  }
  expect(saves.readSave(story)!.state.freePlay!.scenario!.home!.people).toBe(350);
  expect(listed()).toEqual([100, 100]);
  expect(saves.gameIdOf(saves.readSave(BASE)!)).not.toBe(saves.gameIdOf(saves.readSave(twin)!));
});

test('a new name goes into the save of that town alone, and an empty one gives the old name back', () => {
  const { name } = found(200);
  expect(saves.renameTown(name, '  Reed   Bank 7 ')).toBe(true);
  expect(saves.readSave(name)!.state.freePlay!.names).toEqual({ town: 'Reed Bank' });
  expect(saves.renameTown(name, '')).toBe(true);
  expect(saves.readSave(name)!.state.freePlay!.names).toBeUndefined();
  expect(isUntouched()).toBe(true);
  // One that this version cannot read keeps its text.
  expect(saves.renameTown('free-comum', 'Alder')).toBe(false);
  expect(isUntouched()).toBe(true);
});
test('saves of the first version and of a newer one, and broken ones, stand in the list and keep their text', () => {
  const [good, newer] = [TODAY['save-free-river-mouth'], text(5, 'x').replace('"version":2', '"version":99')];
  const { state } = JSON.parse(good);
  const strange = [JSON.stringify({ version: 2, state }), newer, good.slice(0, 5000), '{}', 'null'];
  for (const [i, one] of strange.entries()) kept.set(`${PREFIX}save-${BASE}.odd${i}`, one);
  expect(saves.freeTowns('river-mouth')).toHaveLength(6);
  found(200);
  copy(BASE);
  places.cleanSets(storage);
  for (const [i, one] of strange.entries()) expect(kept.get(`${PREFIX}save-${BASE}.odd${i}`)).toBe(one);
  expect(loadTown(strange[0]).town).not.toBeNull();
  expect(isUntouched()).toBe(true);
});
test('the towns stand in the order in which he played them, and a wrong list only changes the order', () => {
  const [second, third] = [found(200), found(300)];
  for (const name of [third.name, BASE, second.name]) saves.playsNow(name);
  expect(saves.freeTowns('river-mouth')).toEqual([second.name, BASE, third.name]);
  expect(saves.lastSave()).toBe(second.name);
  for (const wrong of ['{', '7', '[1,null]']) {
    kept.set(`${PREFIX}last-order`, wrong);
    expect(saves.freeTowns('river-mouth')).toHaveLength(3);
  }
});
test('a further town has a number that an older version of the game never tidies, and the first one a plain one', () => {
  const { town, name } = found(200);
  expect(saves.gameIdOf(town)).toStartWith('file');
  saves.renameTown(name, 'Alder');
  expect(saves.gameIdOf(saves.readSave(name)!)).toBe(saves.gameIdOf(town));
  expect(
    saves.gameIdOf(found(1, FREE_MAPS.find(({ key }) => key === 'arretium-open')!).town),
  ).not.toStartWith('file');
});
test('a further town that began with a plain number keeps it, and its copy gets one of the new kind', () => {
  // A save that nobody can read stops all cleaning, so here there is none.
  kept.delete(`${PREFIX}save-january`);
  kept.delete(`${PREFIX}save-free-comum`);
  const name = names.furtherSave('river-mouth', 'k3f9');
  kept.set(`${PREFIX}save-${name}`, text(200, 'plain'));
  expect(saves.renameTown(name, 'Alder')).toBe(true);
  const town = saves.readSave(name)!;
  expect(saves.gameIdOf(town)).toBe('plain');
  expect(saves.savedGames()).toContain('plain');
  expect(places.hideTown(storage, name)).toBe(true);
  // Also a removed town keeps its pictures. Only one that is deleted leaves them to the cleaning.
  expect(saves.savedGames()).toContain('plain');
  places.deleteTown(storage, name);
  expect(saves.savedGames()).not.toContain('plain');
  expect(saves.savedGames()).toContain('mine');
});
test('a town from a file remembers its old numbers, a copy does not, and no note stays behind', () => {
  const file = [{ name: BASE, text: text(100, 'there') }];
  const [one, two] = [saves.newPlace('river-mouth'), names.furtherSave('river-mouth', 'zzz')];
  const id = saves.openWhole(one, file);
  expect(saves.numbersOf(one)).toEqual([id, 'there']);
  const again = saves.openWhole(two, saves.wholeTown(one));
  expect(saves.numbersOf(two)).toEqual([again, id, 'there']);
  const copied = copy(one as typeof BASE) as typeof BASE;
  expect(saves.numbersOf(copied)).toHaveLength(1);
  const town = saves.readSave(two)!;
  town.state.money = 7;
  saves.writeSave(two, town, []);
  expect(saves.numbersOf(two)).toContain('there');
  for (const name of [one, two, copied]) {
    places.hideTown(storage, name);
    places.deleteTown(storage, name);
  }
  places.cleanSets(storage);
  expect(storage.keys('from-')).toEqual([]);
  expect(isUntouched()).toBe(true);
});
test('in a full browser the order of the towns makes room for the note about a removed one', () => {
  saves.playsNow(BASE);
  const { name } = found(200);
  saves.playsNow(name);
  const { setItem } = browser;
  const limit = [...kept].reduce((sum, [key, value]) => sum + key.length + value.length, 0);
  browser.setItem = (key: string, value: string) => {
    const now = [...kept].reduce((sum, [one, that]) => sum + one.length + (one === key ? 0 : that.length), 0);
    if (now + (kept.has(key) ? 0 : key.length) + value.length > limit) throw new Error('full');
    kept.set(key, value);
  };
  try {
    expect(saves.removeTown(name)).toBe(true);
    expect(listed()).toEqual([100]);
    expect(saves.removeTown(BASE)).toBe(false);
    expect(listed()).toEqual([100]);
  } finally {
    browser.setItem = setItem;
  }
});

test('Put back restores a missing copy beside its original, even on the day they were alike', () => {
  const at = copy(BASE) as typeof BASE;
  const file = saves.wholeTown(at);
  const old = saves.saveThere(at);
  expect(saves.fileStatus(BASE, old)).toBe('here');
  expect(saves.removeTown(at)).toBe(true);
  expect(saves.fileStatus(BASE, old)).toBe('known');
  expect(places.deleteTown(storage, at)).toBe(true);
  expect(saves.fileStatus(BASE, old)).toBe('missing');
  const again = saves.newPlace('river-mouth');
  expect(saves.openWhole(again, file)).toBeTruthy();
  expect(saves.fileStatus(BASE, old)).toBe('here');
  expect(saves.renameTown(again, 'The copy')).toBe(true);
  expect(saves.fileStatus(BASE, old)).toBe('known');
  expect(isUntouched()).toBe(true);
});

test('the founding day shared by two different towns cannot hide the one missing from a file', () => {
  const at = copy(BASE) as typeof BASE;
  expect(saves.renameTown(at, 'Second')).toBe(true);
  const file = saves.saveThere(at);
  expect(saves.removeTown(at)).toBe(true);
  expect(places.deleteTown(storage, at)).toBe(true);
  expect(saves.fileStatus(BASE, file)).toBe('missing');
});

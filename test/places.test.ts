// A town from a file goes into the place of another one. Whatever happens on the way, one of the two is there, and it is whole.
import { expect, test } from 'bun:test';
import { ARRETIUM, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { asides, cleanSets, exchange, keepAside, keyOf, putTown, type Store } from '../src/ui/places';
import { type SaveName, savesOf } from '../src/ui/saveNames';

class Stop extends Error {}
/** The memory of a browser. After so many changes it crashes, or it is full. */
function memory(kept = new Map<string, string>(), { stops = -1, full = -1 } = {}) {
  let changes = 0;
  const change = () => {
    if (changes === stops) throw new Stop();
    changes++;
  };
  const store: Store = {
    get: (key) => kept.get(key) ?? null,
    set: (key, value) => {
      change();
      if (full >= 0 && changes > full) return false;
      kept.set(key, value);
      return true;
    },
    remove: (key) => {
      change();
      kept.delete(key);
    },
    keys: (start) => [...kept.keys()].filter((key) => key.startsWith(start)).sort(),
  };
  return { store, kept, count: () => changes };
}
const PLACE = 'free-river-mouth';
function townWith(coins: number, id: string, map = RIVER_MOUTH) {
  const t = new Town(map, 'freePlay');
  t.state.money = coins;
  return saveTown(t, { town: id, revision: 3, waiting: [] });
}
const setOf = (coins: number, id: string) => [
  { name: PLACE, text: townWith(coins, id) },
  { name: 'january-river-mouth', text: townWith(coins + 1, id) },
  { name: 'rank-river-mouth', text: townWith(coins + 2, id) },
];
const MINE = setOf(100, 'mine');
const FROM_FILE = setOf(200, 'theirs');
const THIRD = setOf(300, 'third');
const before = () => new Map(MINE.map(({ name, text }) => [`save-${name}`, text]));

/** The coins in the three saves of this place, and the number of each town. */
const look = (store: Store) =>
  savesOf(PLACE).map((name: SaveName) => {
    const found = loadTown(store.get(keyOf(store, name)) ?? '');
    return found.town ? [found.town.state.money, found.stamp.town] : 'nothing';
  });
const mine = [
  [100, 'mine'],
  [101, 'mine'],
  [102, 'mine'],
];
const theirs = [
  [200, 'new'],
  [201, 'new'],
  [202, 'new'],
];

test('a town from a file comes in with a number of its own, and the town that lay there is not touched', () => {
  const { store, kept } = memory(before());
  expect(putTown(store, PLACE, FROM_FILE, 'new')).toBe(true);
  expect(look(store)).toEqual(theirs);
  for (const [key, text] of before()) expect(kept.get(key)).toBe(text);
  // The next one takes the place of the first one from a file, and leaves nothing behind.
  expect(putTown(store, PLACE, THIRD, 'next')).toBe(true);
  expect(look(store)[0]).toEqual([300, 'next']);
  expect(store.keys('set-new')).toEqual([]);
});
for (const [what, start] of [
  ['over a town of the browser', before],
  [
    'over a town that came from a file before',
    () => {
      const { store, kept } = memory(before());
      putTown(store, PLACE, setOf(100, 'x'), 'mine');
      return kept;
    },
  ],
] as const)
  test(`a crash after any change ${what} leaves the old town or the new one, whole`, () => {
    const whole = memory(start());
    putTown(whole.store, PLACE, FROM_FILE, 'new');
    const seen = new Set<string>();
    for (let stops = 0; stops < whole.count(); stops++) {
      const { store, kept } = memory(start(), { stops });
      expect(() => putTown(store, PLACE, FROM_FILE, 'new')).toThrow(Stop);
      const after = memory(kept).store;
      const now = look(after);
      expect([mine, theirs]).toContainEqual(now as typeof mine);
      seen.add(String(now));
      cleanSets(after);
      expect(look(after)).toEqual(now);
      // What is left is what the place needs, and the originals.
      const used = after.get(`place-${PLACE}`);
      expect(after.keys('set-').every((key) => key.startsWith(`set-${used}-`))).toBe(true);
    }
    expect(seen.size).toBeGreaterThan(0);
  });
test('a browser that is full at any moment keeps the old town, and no piece of the new one', () => {
  for (let full = 0; full < 4; full++) {
    const { store, kept } = memory(before(), { full });
    expect(putTown(store, PLACE, FROM_FILE, 'new')).toBe(false);
    expect(look(store)).toEqual(mine);
    expect(kept).toEqual(before());
  }
});

test('cleaning stops if the browser lists a place but will not say which set it uses', () => {
  const { store, kept } = memory(before());
  expect(putTown(store, PLACE, FROM_FILE, 'new')).toBe(true);
  const was = new Map(kept);
  cleanSets({ ...store, get: () => null });
  expect(kept).toEqual(was);
});

test('one refused list cannot make every imported town look abandoned', () => {
  const { store, kept } = memory(before());
  expect(putTown(store, PLACE, FROM_FILE, 'new')).toBe(true);
  const was = new Map(kept);
  let first = true;
  cleanSets({
    ...store,
    keys: (start) => {
      if (!first) return store.keys(start);
      first = false;
      return [];
    },
  });
  expect(kept).toEqual(was);
});

/** A place with a town from a file, of which these saves come from a newer version of the game. */
function withUnread(names: string[]) {
  const { store, kept } = memory(before());
  putTown(store, PLACE, setOf(100, 'x'), 'mine');
  const unread = names.map((name) => {
    const text = kept.get(`set-mine-${name}`)!.replace('"version":2', '"version":42');
    kept.set(`set-mine-${name}`, text);
    return text;
  });
  return { kept, unread };
}
const asideIn = (kept: Map<string, string>) =>
  [...kept].filter(([key]) => key.startsWith('aside-')).map(([, text]) => text);
const NAMES = [PLACE, 'january-river-mouth', 'rank-river-mouth'];
test('a save that does not open is put aside before another town takes its place, whichever of them it is', () => {
  for (const names of [...NAMES.map((name) => [name]), NAMES]) {
    const { kept, unread } = withUnread(names);
    expect(putTown(memory(kept).store, PLACE, FROM_FILE, 'new')).toBe(true);
    expect(asideIn(kept).sort()).toEqual(unread.sort());
  }
});
test('the same text lies aside once, and each save knows only its own', () => {
  const { store } = memory();
  const [day, other] = [new Date(2026, 11, 28), new Date(2026, 11, 29)];
  expect(keepAside(store, 'january', 'one', day)).toBe(true);
  expect(keepAside(store, 'january', 'one', other)).toBe(true);
  expect(keepAside(store, 'january-river-mouth', 'two', other)).toBe(true);
  expect(keepAside(store, 'january', 'three', other)).toBe(true);
  expect(asides(store, 'january').map(({ month, day: on }) => [month, on])).toEqual([
    [12, 28],
    [12, 29],
  ]);
  expect(asides(store, 'january-river-mouth')).toHaveLength(1);
  expect(asides(store)).toHaveLength(3);
  expect(keepAside(memory(new Map(), { full: 0 }).store, 'january', 'one')).toBe(false);
});
/** A place with its three saves, and an older town of the same game that lies aside. */
function withAside(isFromFile: boolean) {
  const { store, kept } = memory(before());
  if (isFromFile) putTown(store, PLACE, setOf(100, 'x'), 'mine');
  keepAside(store, PLACE, townWith(555, 'mine').replace('"revision":3', '"revision":1'));
  return { kept, key: asides(store)[0].key };
}
for (const isFromFile of [false, true])
  test(`an exchange with a town that lay aside leaves January and the rank alone${isFromFile ? ', in a set too' : ''}`, () => {
    const { kept, key } = withAside(isFromFile);
    const { store } = memory(kept);
    expect(exchange(store, PLACE, key)).toBe(true);
    expect(look(store)).toEqual([[555, 'mine'], mine[1], mine[2]]);
    // It can write its next January over the one that lies there.
    expect(loadTown(store.get(keyOf(store, PLACE))!)).toMatchObject({ stamp: { revision: 3 } });
    expect(asides(store).map((one) => loadTown(store.get(one.key)!).town!.state.money)).toEqual([100]);
    // And back again.
    expect(exchange(store, PLACE, asides(store)[0].key)).toBe(true);
    expect(look(store)).toEqual(mine);
    expect(asides(store).map((one) => loadTown(store.get(one.key)!).town!.state.money)).toEqual([555]);
  });
test('an exchange that crashes loses neither town, and one without room changes nothing', () => {
  const whole = memory(withAside(true).kept);
  exchange(whole.store, PLACE, asides(whole.store)[0].key);
  for (let at = 0; at < whole.count(); at++) {
    const crash = withAside(true);
    expect(() => exchange(memory(crash.kept, { stops: at }).store, PLACE, crash.key)).toThrow(Stop);
    const after = memory(crash.kept).store;
    const coins = [
      look(after)[0],
      ...asides(after).map((one) => loadTown(after.get(one.key)!).town!.state.money),
    ];
    expect(coins.flat()).toContain(100);
    expect(coins.flat()).toContain(555);
  }
  for (const full of [0, 1]) {
    const { kept, key } = withAside(true);
    const was = new Map(kept);
    expect(exchange(memory(kept, { full }).store, PLACE, key)).toBe(false);
    expect(kept).toEqual(was);
  }
});
test('a crash or a full browser never loses a save that does not open', () => {
  const whole = memory(withUnread(NAMES).kept);
  putTown(whole.store, PLACE, FROM_FILE, 'new');
  for (let at = 0; at < whole.count(); at++)
    for (const end of [{ stops: at }, { full: at }]) {
      const { kept, unread } = withUnread(NAMES);
      const { store } = memory(kept, end);
      try {
        putTown(store, PLACE, FROM_FILE, 'new');
      } catch (e) {
        expect(e).toBeInstanceOf(Stop);
      }
      cleanSets(memory(kept).store);
      const all = [...kept.values()];
      for (const text of unread) expect(all).toContain(text);
      // Without room for that the place stays as it was.
      if (kept.get(`place-${PLACE}`) === 'mine') expect(look(memory(kept).store)[0]).toBe('nothing');
    }
});
test('what does not open or belongs elsewhere does not come in', () => {
  const { store, kept } = memory(before());
  const [main, january] = FROM_FILE;
  const elsewhere = { name: PLACE, text: townWith(1, 'x', VALLEY) };
  const story = { name: PLACE, text: saveTown(new Town(ARRETIUM)) };
  for (const wrong of [[], [january], [{ name: PLACE, text: '{' }], [elsewhere], [story]])
    expect(putTown(store, PLACE, wrong, 'new')).toBe(false);
  expect(
    putTown(store, PLACE, [{ name: PLACE, text: main.text.replace('"version":2', '"version":9') }], 'new'),
  ).toBe(false);
  expect(kept).toEqual(before());
  // A January that does not open is no reason to refuse the town.
  expect(putTown(store, PLACE, [main, { ...january, text: 'half a te' }], 'new')).toBe(true);
  expect(look(store)[1]).toBe('nothing');
});

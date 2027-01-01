import { expect, test } from 'bun:test';
import { renameSaves } from '../src/boot/oldName';
import { asides, cleanSets, keyOf, type Store } from '../src/ui/places';
import { packTowns, unpackTowns } from '../src/ui/townFile';

/** A browser with room for so many characters. */
function browser(first: Record<string, string>, room = Number.POSITIVE_INFINITY) {
  const items = new Map(Object.entries(first));
  const size = () => [...items].reduce((sum, [key, value]) => sum + key.length + value.length, 0);
  const store = {
    get length() {
      return items.size;
    },
    key: (i: number) => [...items.keys()][i] ?? null,
    getItem: (key: string) => items.get(key) ?? null,
    removeItem: (key: string) => items.delete(key),
    setItem(key: string, value: string) {
      const before = items.get(key);
      items.set(key, value);
      if (size() <= room) return;
      if (before === undefined) items.delete(key);
      else items.set(key, before);
      throw new Error('full');
    },
  } as unknown as Storage;
  return { store, items };
}

test('all that a browser kept under the old name gets the new one, and nothing else is touched', () => {
  const { store, items } = browser({
    'emperor-save-game': 'town',
    'emperor-last-save': 'game',
    other: 'emperor-',
  });
  renameSaves(store);
  expect(Object.fromEntries(items)).toEqual({
    'senate-save-game': 'town',
    'senate-last-save': 'game',
    other: 'emperor-',
  });
  renameSaves(store);
  expect(items.size).toBe(3);
});

test('a town that was saved under the new name stays, and the older one is kept beside it', () => {
  const { store, items } = browser({ 'emperor-save-game': 'old', 'senate-save-game': 'new' });
  renameSaves(store);
  expect(items.get('senate-save-game')).toBe('new');
  expect(items.get('emperor-save-game')).toBe('old');
});

test('a full browser needs no room for two copies, and a refusal loses no town', () => {
  const town = 'x'.repeat(1000);
  const full = browser({ 'emperor-save-game': town }, 1020);
  renameSaves(full.store);
  expect(full.items.get('senate-save-game')).toBe(town);

  const refuses = browser({ 'emperor-save-game': town });
  const { setItem } = refuses.store;
  refuses.store.setItem = (key, value) => {
    if (key.startsWith('senate-')) throw new Error('no');
    setItem.call(refuses.store, key, value);
  };
  expect(() => renameSaves(refuses.store)).toThrow('no');
  expect(refuses.items.get('emperor-save-game')).toBe(town);
});

test('a town file from before the new name still opens', async () => {
  const file = await packTowns({ towns: [], marks: { 'plate-1': 'lit' } });
  const text = await file.text();
  expect(text.startsWith('senate-towns ')).toBe(true);
  const bytes = new Uint8Array(await file.arrayBuffer()).slice('senate-towns'.length);
  expect(await unpackTowns(new Blob(['emperor-towns', bytes]))).toEqual(await unpackTowns(file));
});

test('two towns from files at one place, one of each name: none is deleted, and the older one lies aside', () => {
  const { store, items } = browser({
    'emperor-place-free-comum': 'old1',
    'emperor-set-old1-free-comum': 'the older town',
    'emperor-set-old1-january-comum': 'its January',
    'senate-place-free-comum': 'new1',
    'senate-set-new1-free-comum': 'the newer town',
  });
  renameSaves(store);
  const box: Store = {
    get: (key) => items.get(`senate-${key}`) ?? null,
    set: (key, value) => !!items.set(`senate-${key}`, value),
    remove: (key) => items.delete(`senate-${key}`),
    keys: (start) =>
      [...items.keys()].filter((key) => key.startsWith(`senate-${start}`)).map((key) => key.slice(7)),
  };
  cleanSets(box);
  expect(box.get(keyOf(box, 'free-comum'))).toBe('the newer town');
  const [aside, ...others] = asides(box, 'free-comum');
  expect(others).toEqual([]);
  expect(box.get(aside.key)).toBe('the older town');
  expect([...items.values()]).toContain('its January');
  // The next start changes nothing.
  const now = [...items];
  renameSaves(store);
  expect([...items]).toEqual(now);
});

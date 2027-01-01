// The way back to January from a damaged save: only to an earlier day, never over what another window has saved meanwhile, and never
// without a copy of what lies there.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { findSave, goOnHere, saveThere, wayBack, writeSave } from '../src/ui/saves';

const NAME = 'free-arretium-open' as const;
const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const items = new Map<string, string>();
/** What another window does in the moment in which this one has read a save. */
let meanwhile: ((key: string) => void) | undefined;
let isFull = false;
beforeEach(() => {
  items.clear();
  meanwhile = undefined;
  isFull = false;
  const store = {
    getItem(key: string) {
      const text = items.get(key) ?? null;
      meanwhile?.(key);
      return text;
    },
    setItem(key: string, value: string) {
      if (isFull) throw new Error('full');
      items.set(key, value);
    },
    removeItem: (key: string) => items.delete(key),
  };
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: new Proxy(store, {
      ownKeys: () => [...items.keys()],
      getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
    }),
  });
});
afterEach(() => {
  if (before) Object.defineProperty(globalThis, 'localStorage', before);
  else Reflect.deleteProperty(globalThis, 'localStorage');
});
const put = (name: string, text: string) => items.set(`senate-save-${name}`, text);
const aside = () => [...items].filter(([key]) => key.startsWith('senate-aside-')).map(([, text]) => text);

function textOn(month: number, coins: number, revision = month) {
  const t = new Town(VALLEY, 'freePlay');
  t.state.freePlay!.card = -1;
  t.state.tick = month * MONTH;
  t.state.freePlay!.trade.year += Math.floor((month + 2) / 12);
  t.state.money = coins;
  return saveTown(t, { town: 'mine', revision, waiting: [] });
}
const spoil = (text: string) => {
  const save = JSON.parse(text);
  save.state.policy = null;
  return JSON.stringify(save);
};

test('a damaged town goes back to its January, and the damaged text is kept', () => {
  const bad = spoil(textOn(12, 1));
  put(NAME, bad);
  put('january-arretium-open', textOn(10, 777));
  expect(findSave(NAME).town).toBeNull();
  const back = wayBack(NAME)!;
  expect(back.town.state.money).toBe(777);
  expect(goOnHere(back.town, back.over)).toBe(true);
  expect(writeSave(NAME, back.town, [])).toBe(true);
  expect(aside()).toEqual([bad]);
});

test('a January that is later than the damaged town is no way back', () => {
  put(NAME, spoil(textOn(6, 1, 20)));
  put('january-arretium-open', textOn(10, 777));
  expect(wayBack(NAME)).toBeNull();
});

test('what another window saves while January is tried stays where it is', () => {
  const theirs = textOn(13, 5000);
  put(NAME, spoil(textOn(12, 1)));
  put('january-arretium-open', textOn(10, 777));
  meanwhile = (key) => {
    if (key.includes('january')) put(NAME, theirs);
  };
  const back = wayBack(NAME);
  meanwhile = undefined;
  if (back) expect(goOnHere(back.town, back.over)).toBe(false);
  expect(saveThere(NAME)).toBe(theirs);
  expect(aside()).toEqual([]);
});

test('without room for a copy nothing changes, and with room it works after all', () => {
  const [bad, good] = [spoil(textOn(12, 1)), textOn(10, 777)];
  put(NAME, bad);
  put('january-arretium-open', good);
  isFull = true;
  const back = wayBack(NAME)!;
  expect(goOnHere(back.town, back.over)).toBe(false);
  expect([saveThere(NAME), items.get('senate-save-january-arretium-open')]).toEqual([bad, good]);
  isFull = false;
  expect(goOnHere(back.town, back.over)).toBe(true);
});

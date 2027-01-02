// Two towns of one saga belong together: review 52, points 1 to 5, 9 and 15. One word stands in both since the day of the parting, and
// everything that takes one town for the other asks for it.
import { beforeEach, expect, test } from 'bun:test';
import { SAGAS } from '../src/data/sagas';
import { isHomeOf } from '../src/sim/otherTown';
import { beginSaga, comeHome, goOn, sagaOf } from '../src/sim/saga';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf } from '../src/sim/scenario';
import type { Town } from '../src/sim/town';

const PREFIX = 'senate-';
const kept = new Map<string, string>();
const browser = {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => void kept.set(key, value),
  removeItem: (key: string) => void kept.delete(key),
};
Object.assign(globalThis, {
  localStorage: new Proxy(browser, {
    ownKeys: () => [...kept.keys()],
    getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
  }),
});
const saves = await import('../src/ui/saves');
const { packTowns, townGroups, unpackTowns } = await import('../src/ui/townFile');

const HOME = 'scenario-saga-the-rivers' as const;
const AWAY = `${HOME}-away` as const;
const put = (name: string, text: string) => kept.set(`${PREFIX}save-${name}`, text);
const there = (name: string) => kept.get(`${PREFIX}save-${name}`);
const write = (t: Town, town: string, revision = 3) => saveTown(t, { town, revision, waiting: [] });
const again = (t: Town) => loadTown(saveTown(t)).town!;
beforeEach(() => kept.clear());

/** The third episode is over, with this answer about the road. */
function atTheDoor(where: 'hill' | 'valley', families = ''): Town {
  const t = beginSaga('the-rivers');
  const third = SAGAS[0].episodes[2];
  const saga = sagaOf(t)!;
  Object.assign(saga, {
    done: SAGAS[0].episodes.slice(0, 2).map(({ id }) => ({ episode: id, state: 'won', month: 0 })),
  });
  saga.book = {
    ...saga.book,
    id: third.id,
    goals: {},
    told: {},
    state: 'won',
    letter: null,
    result: { months: 0 },
  };
  saga.book.answers = [`where/${where}`, ...(families ? [`families/${families}`] : [])];
  while (t.state.freePlay!.card >= 0) t.state.freePlay!.card = -1;
  return t;
}
const leave = (home: Town, parted: string) => goOn(home, { withScar: true, parted })!;

test('1: a town of the hill is no town of the valley, also when both were left on the same day', () => {
  const home = atTheDoor('hill');
  const hill = leave(home, 'one');
  expect(isHomeOf(home, hill)).toBe(true);
  const other = atTheDoor('valley');
  const valley = leave(other, 'two');
  expect(valley.map.key).not.toBe(hill.map.key);
  expect(isHomeOf(other, hill)).toBe(false);
  expect(isHomeOf(home, valley)).toBe(false);
  // The word is in the save of both.
  expect(isHomeOf(again(home), again(hill))).toBe(true);
  expect(isHomeOf(atTheDoor('hill'), hill)).toBe(false);
});
test('2: nobody saves over the town at home while the other one lives, and after the question he may', () => {
  const home = atTheDoor('hill');
  const hill = leave(home, 'one');
  put(HOME, write(home, 'mine'));
  put(AWAY, write(hill, 'there'));
  const now = saves.readSave(HOME)!;
  const before = there(HOME);
  now.state.money += 500;
  expect(saves.ownsSave(now)).toBe(false);
  expect(saves.writeSave(HOME, now, [])).toBe(false);
  expect(there(HOME)).toBe(before!);
  // The other town itself is saved as always.
  const away = saves.readSave(AWAY)!;
  away.state.money += 1;
  expect(saves.writeSave(AWAY, away, [])).toBe(true);
  // He chose the town at home. The other one is put aside, and no letter of it is lost.
  const text = there(AWAY)!;
  expect(saves.leaveOther(now)).toBe(true);
  expect(there(AWAY)).toBeUndefined();
  expect([...kept.values()]).toContain(text);
  expect(saves.writeSave(HOME, now, [])).toBe(true);
});
test('3: a file of one of the two holds both, and puts both back or none', async () => {
  const home = atTheDoor('hill');
  const hill = leave(home, 'one');
  put(HOME, write(home, 'mine'));
  put(AWAY, write(hill, 'there'));
  expect(saves.partnerOf(AWAY)).toBe(HOME);
  expect(saves.partnerOf(HOME)).toBe(AWAY);
  const file = [HOME, AWAY].map((name) => ({ name, saves: saves.wholeTown(name) }));
  kept.clear();
  // No room for the second one: then the first one is not there either.
  const full = browser.setItem;
  browser.setItem = (key, value) => {
    if (key.includes('-away') && key.startsWith(`${PREFIX}set-`)) throw new Error('full');
    full(key, value);
  };
  expect(saves.openTogether(file)).toEqual([]);
  browser.setItem = full;
  expect(saves.saveThere(HOME)).toBe('');
  expect(saves.openTogether(file)).toHaveLength(2);
  const [own, other] = [saves.readSave(HOME)!, saves.readSave(AWAY)!];
  expect(isHomeOf(own, other)).toBe(true);
  // Sixty towns go into one file, and these two never into two files.
  const many = Array.from({ length: 61 }, (_, i) => i);
  expect(townGroups(many, (one, next) => one === 59 && next === 60).map((some) => some.length)).toEqual([
    59, 2,
  ]);
  // One that is alone has no partner.
  kept.clear();
  put(AWAY, write(hill, 'there'));
  expect(saves.partnerOf(AWAY)).toBeUndefined();
});
test('55: a file of the other town holds home too, also when the browser had no room for the other one', () => {
  const home = atTheDoor('hill');
  const hill = leave(home, 'one');
  put(HOME, write(home, 'mine'));
  expect(saves.partnerOf(AWAY)).toBeUndefined();
  expect(saves.partnerOf(AWAY, hill)).toBe(HOME);
  const other = atTheDoor('hill');
  expect(saves.partnerOf(AWAY, leave(other, 'two'))).toBeUndefined();
});
test('4: "Continue" opens the town whose road is longer, as Italy does, whatever was played last', () => {
  const home = atTheDoor('hill');
  const hill = leave(home, 'one');
  put(HOME, write(home, 'mine'));
  put(AWAY, write(hill, 'there'));
  expect(saves.lastSave()).toBe(AWAY);
  kept.set(`${PREFIX}last-save`, HOME);
  expect(saves.lastSave()).toBe(AWAY);
  // A town of another life does not take the place of his own.
  put(AWAY, write(leave(atTheDoor('hill'), 'other'), 'there'));
  expect(saves.lastSave()).toBe(HOME);
});
test('5: families who left in an older version arrive, as many as the answer says', () => {
  for (const [answer, many] of [
    ['four', 4],
    ['two', 2],
    ['none', 0],
  ] as const)
    for (const where of ['hill', 'valley'] as const) {
      const home = atTheDoor(where, answer);
      delete sagaOf(home)!.went;
      expect(bookOf(leave(home, 'one'))!.coming, `${answer}, ${where}`).toBe(many);
    }
});
test('9: the lamps of a saga come back from a file, and a name that is no path does not', async () => {
  const marks = {
    'plate-the-rivers/4-hill': '[true,false]',
    'best-the-rivers/1': '{"months":20}',
    'plate-../../x': '[true]',
    'plate-a/b/c': '[true]',
  };
  const file = await unpackTowns(await packTowns({ towns: [{ saves: [], pictures: [] }], marks }));
  expect(typeof file === 'string' ? file : Object.keys(file.marks)).toEqual([
    'plate-the-rivers/4-hill',
    'best-the-rivers/1',
  ]);
});
test('15: the way home changes nothing in the town that it began from', () => {
  // The first saga has no fifth episode yet, so the door says no. The town at home stays as it was to the letter.
  const home = atTheDoor('hill');
  const hill = leave(home, 'one');
  Object.assign(bookOf(hill)!, { state: 'won', letter: null, result: { months: 0 } });
  const before = saveTown(home);
  comeHome(again(home), hill);
  expect(saveTown(home)).toBe(before);
});
test('8: the letter on the land knows the lamps of its last episode, and of both roads if it has two', async () => {
  const { letterWords } = await import('../src/ui/sagas');
  expect(letterWords('saga-the-rivers').plates).toEqual(['the-rivers/5']);
  const { plateOf } = await import('../src/ui/saves');
  saves.writePlate('the-rivers/4-valley', [false, true]);
  saves.writePlate('the-rivers/4-hill', [true, false]);
  expect(plateOf(['the-rivers/4-valley', 'the-rivers/4-hill'])).toEqual([true, false]);
  expect(plateOf(['the-rivers/4-valley'])).toEqual([false, true]);
  expect(plateOf(['the-rivers/9'])).toBeUndefined();
});

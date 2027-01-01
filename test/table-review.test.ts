// What a second reader looked for in the table, the pinned family and the prices of a fire.
import { expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { ANNAL_WORDS } from '../src/data/text/annals';
import { MONTH } from '../src/data/year';
import { annalWords, pinFamily, writeYear } from '../src/sim/annals';
import { fireDetails, firePrices, stepFire, watchSite } from '../src/sim/fire';
import { tileAt } from '../src/sim/ground';
import { burnDown } from '../src/sim/ruins';
import { loadTown, saveTown } from '../src/sim/save';
import { noticeNow } from '../src/sim/story';
import { supper } from '../src/sim/supper';
import { Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import { bigTown } from './big-town';
import { costOf, quickEnough, watch } from './clock';
import { coast, put as putOnCoast, ready } from './small-coast';

function put(t: Town, kind: Kind, x: number, y = 25): Bld {
  const b = t.place(kind, x, y);
  if (!b) throw new Error(`no ${kind} at ${x}, ${y}`);
  b.site = 0;
  if (kind === 'plot') Object.assign(b, { live: true, q: 4, floors: 3 });
  t.rebuild();
  return b;
}
function street() {
  const t = new Town(VALLEY, 'freePlay');
  t.state.money = 100000;
  t.pave(Array.from({ length: 21 }, (_, i) => tileAt(t, i + 3, 24)));
  return t;
}
/** A house of the Annii, pinned at Handsome. */
function pinned() {
  const t = street();
  const home = put(t, 'plot', 9);
  home.family = 3;
  pinFamily(t, home.id);
  return { t, home, book: t.state.freePlay! };
}

test('a pinned family does not take the line of the year away', () => {
  const { t, book } = pinned();
  book.rank = 1;
  writeYear(t, -27);
  const [year] = book.annals!;
  expect(year.line).toBe('vicus');
  expect(annalWords(year)).toBe(ANNAL_WORDS.vicus);
});

test('the line of a family says how its house stands at the end of the year', () => {
  const { t, home, book } = pinned();
  // It falls twice in one year, and stays there for the next one.
  home.q = 2;
  writeYear(t, -27);
  writeYear(t, -26);
  expect(book.annals!.map((one) => [one.household!.from, one.household!.to])).toEqual([
    [4, 2],
    [2, 2],
  ]);
});

test('a home asks only for the portions that a shop on its round has', () => {
  const t = coast();
  const home = putOnCoast(t, 'plot', 10, 21);
  Object.assign(home, {
    live: true,
    q: 2,
    floors: 3,
    pantry: { bread: 6 },
    meals: ['bread', 'bread', 'bread'],
  });
  home.got.food = 3;
  const store = ready(t, 'granary', 24, 17);
  const shop = ready(t, 'food', 13, 21);
  t.rebuild();
  expect(supper(t, home).need).toBeUndefined();
  // A full granary is no help from this door: the shop must have it.
  store.stock = { fish: 40 };
  expect(supper(t, home).need).toBeUndefined();
  shop.stock = { fish: 3 };
  expect(supper(t, home)).toMatchObject({ dish: 'bread', need: { good: 'fish', short: 3 }, shop });
});

test('who has a watchman on his round is not told to buy another one', () => {
  const t = street();
  const home = put(t, 'plot', 9);
  put(t, 'plot', 16);
  put(t, 'plot', 18);
  const post = put(t, 'watch', 6);
  post.staffed = true;
  t.state.tick = 27 * MONTH;
  t.state.freePlay!.trade.year += 2;
  home.heat = 100;
  stepFire(t);
  expect(fireDetails(t, home).round).toBeDefined();
  expect(firePrices(t, home).watch).toBe('');
  expect(watchSite(t, home)).toBeUndefined();
  const words = noticeNow(t, t.state.freePlay!.queue.find(({ key }) => key === 'fire-smell')!);
  expect(words).not.toContain('Watch post');
});

test('the first warning stands on the wall of a town of 10,000 without a pause', () => {
  const t = bigTown(192, 10000)!;
  t.state.tick = 27 * MONTH;
  const home = t.state.blds.find((b) => b.kind === 'plot')!;
  home.heat = 100;
  t.state.freePlay!.fire = { month: 27, id: home.id };
  const place = tileAt(t, home.x, home.y);
  const notice = { key: 'fire-smell', kind: 'important' as const, text: 'Smoke.', tick: t.state.tick, place };
  const { times } = costOf(() => ({
    times: Array.from({ length: 5 }, () => {
      // Each change of the town asks again.
      t.revision++;
      const spent = watch();
      const text = noticeNow(t, notice);
      const ms = spent();
      expect(text).toContain('Rebuild');
      return ms;
    }),
  }));
  times.sort((a, b) => a - b);
  console.log(`The word of the smell (ms), ${times[4].toFixed(3)}`);
  quickEnough(times[4], 0.5);
});

test('a pinned family that goes away, burns out or whose home is undone opens again from a save', () => {
  for (const how of ['undo', 'remove', 'burn', 'burn and clear'] as const) {
    const { t, home, book } = pinned();
    if (how === 'undo') while (t.canUndo && t.bld(home.id)) t.undo();
    if (how === 'remove') t.remove(tileAt(t, 9, 25));
    if (how.startsWith('burn')) burnDown(t, home);
    if (how === 'burn and clear') t.remove(tileAt(t, 9, 25));
    expect(t.bld(home.id), how).toBeUndefined();
    expect(loadTown(saveTown(t)).town, how).not.toBeNull();
    writeYear(t, -27);
    expect(book.annals![0].household!.to, how).toBe(how.startsWith('burn') ? 'tents' : 'left');
  }
});

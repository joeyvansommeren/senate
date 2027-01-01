// The annals: which line a year gets, and what a save may hold.
import { expect, setDefaultTimeout, test } from 'bun:test';
import { ANNAL_LINES, MAY_RETURN } from '../src/data/annals';
import { FREE_MAPS } from '../src/data/maps';
import { FREE_PLAY_START } from '../src/data/modes';
import { RANKS } from '../src/data/rank';
import { ANNAL_WORDS, ROME_LINES } from '../src/data/text';
import { MONTH } from '../src/data/year';
import { annalWords, areAnnals, recordOpening, writeYear } from '../src/sim/annals';
import { today } from '../src/sim/calendar';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import type { AnnalYear, Notice } from '../src/sim/types';
import { mixedTown } from './players/mixedTown';

setDefaultTimeout(30000);

const [VALLEY] = FREE_MAPS;
/** A town in free play on the first of January after so many years, with nothing in it. */
function january(years = 0, before: AnnalYear[] = []) {
  const t = new Town(VALLEY!, 'freePlay');
  t.state.tick = (10 + 12 * years) * MONTH + 1;
  if (before.length) t.state.freePlay!.annals = before;
  return t;
}
const page = (year: number, line = 'first', people = 100): AnnalYear => ({
  year,
  people,
  coins: 100,
  sold: 0,
  line,
});
const paint = (t: Town, key: string, monthsAgo: number, kind: Notice['kind'] = 'deed') =>
  t.state.freePlay!.wall.push({ key, kind, text: '', tick: t.state.tick - monthsAgo * MONTH });
const lineOf = (t: Town, year = today(t).year - 1) => {
  writeYear(t, year);
  return t.state.freePlay!.annals!.at(-1)!.line;
};

test('the first January writes the first page, and each January one more', () => {
  const t = new Town(VALLEY!, 'freePlay');
  while (t.state.tick < 10 * MONTH) t.step();
  expect(t.state.freePlay!.annals).toBeUndefined();
  t.step();
  expect(t.state.freePlay!.annals).toEqual(
    [page(FREE_PLAY_START.year, 'first', 0)].map((one) => ({ ...one, coins: Math.floor(t.state.money) })),
  );
  while (t.state.tick < 22 * MONTH + 5) t.step();
  expect(t.state.freePlay!.annals!.map(({ year }) => year)).toEqual([-27, -26]);
});

test('what is new goes before what is usual, and only in its own year', () => {
  const t = january(1, [page(-27)]);
  paint(t, 'deed-shearing', 3);
  paint(t, 'deed-barge', 5);
  expect(lineOf(t)).toBe('barge');
  const later = january(2, [page(-27, 'first', 0), page(-26, 'quietRain', 0)]);
  // More than a year ago.
  paint(later, 'deed-barge', 14);
  expect(lineOf(later)).toBe('rome');
});

test('the annals remember the weather of the year just closed, even when repairs cost nothing', () => {
  for (const weather of ['river', 'storm', 'snow'] as const) {
    for (const age of [0, 12]) {
      const t = january(4, [page(-24, 'first', 0)]);
      const book = t.state.freePlay!;
      if (weather === 'river') book.flood = { last: t.month() - 4 - age, paid: 0 };
      if (weather === 'storm') book.storm = { last: t.month() - 3 - age, trees: 0, paid: 0 };
      if (weather === 'snow') paint(t, 'snow', 11.5 + age, 'news');
      expect(lineOf(t) === weather, `${weather} ${age}`).toBe(age === 0);
    }
  }
});

test('each rank stands in the book of the year in which it came, once', () => {
  const t = january(1, [page(-27)]);
  t.state.freePlay!.rank = 1;
  expect(lineOf(t)).toBe('vicus');
  t.state.tick += 12 * MONTH;
  expect(lineOf(t)).not.toBe('vicus');
  // Two ranks in one year: the book tells the higher one, and never goes back to the other.
  t.state.freePlay!.rank = 3;
  t.state.tick += 12 * MONTH;
  expect(lineOf(t)).toBe('praefectura');
  t.state.tick += 12 * MONTH;
  expect(['forum', 'praefectura']).not.toContain(lineOf(t));
  t.state.freePlay!.rank = 4;
  t.state.tick += 12 * MONTH;
  expect(lineOf(t)).toBe('municipium');
  expect(RANKS.every(({ id }) => ANNAL_LINES.includes(id))).toBe(true);
});

test('food that ends in the cold is a hard winter, in summer it is not', () => {
  for (const [monthsAgo, line] of [
    [0.5, 'winter'],
    [11.5, 'winter'],
    [6, 'hunger'],
  ] as const) {
    const t = january(1, [page(-27)]);
    paint(t, 'foodLast', monthsAgo, 'important');
    expect(lineOf(t)).toBe(line);
  }
});

test('a town that grew, shrank or sold more says so', () => {
  const t = january(1, [page(-27, 'first', 400)]);
  expect(lineOf(t)).toBe('left');
  const seller = january(1, [{ ...page(-27, 'first', 0), sold: 100 }]);
  seller.state.freePlay!.trade.done.pisae.sold = { pottery: 160, cloth: 20 };
  expect(lineOf(seller)).toBe('sold');
  expect(seller.state.freePlay!.annals!.at(-1)!.sold).toBe(180);
});

test('an order that was done stands in the book of its year', () => {
  const order = { partner: 'pisae', good: 'cloth', units: 40, sent: 40, state: 'done' } as const;
  const t = january(1, [page(-27)]);
  t.state.freePlay!.order = { ...order, due: t.month() - 2 };
  expect(lineOf(t)).toBe('order');
  const old = january(2, [page(-27), page(-26, 'order')]);
  old.state.freePlay!.order = { ...order, due: old.month() - 14 };
  expect(lineOf(old)).not.toBe('order');
});

test('thirty quiet years: no line comes back soon, and each has words', () => {
  const t = january(0);
  for (let year = -27; year < 3; year++) {
    t.state.tick = (10 + 12 * (year + 27)) * MONTH + 1;
    writeYear(t, year);
  }
  const annals = t.state.freePlay!.annals!;
  annals.forEach((one, i) => {
    expect(annalWords(one).length).toBeGreaterThan(10);
    const again = annals
      .slice(Math.max(0, i - 3), i)
      .some(({ line }) => line === one.line && line !== 'rome');
    expect(again, `${one.year}: ${one.line}`).toBe(false);
  });
  expect(areAnnals(annals)).toBe(true);
});

test('every line has at most 25 words', () => {
  for (const words of [...Object.values(ANNAL_WORDS), ...Object.values(ROME_LINES)])
    expect(words.split(' ').length, words).toBeLessThanOrEqual(25);
  expect(MAY_RETURN.every((line) => ANNAL_LINES.includes(line))).toBe(true);
});

test('a save keeps the book, an old save has none, and a broken book does not open', () => {
  const t = january(1, [page(-27)]);
  t.state.freePlay!.trade.year = today(t).year;
  expect(loadTown(saveTown(t)).town?.state.freePlay?.annals).toEqual([page(-27)]);
  delete t.state.freePlay!.annals;
  expect(loadTown(saveTown(t)).town).not.toBeNull();
  // A line of a later version is no reason to lose a town. It only has no words.
  t.state.freePlay!.annals = [page(-27, 'comet')];
  expect(loadTown(saveTown(t)).town).not.toBeNull();
  expect(annalWords(page(-27, 'comet'))).toBe('');
  const broken = [
    null,
    {},
    [null],
    [{ year: -27 }],
    [page(-26), page(-27)],
    [{ ...page(-27), people: null }],
  ];
  for (const annals of broken) {
    Object.assign(t.state.freePlay!, { annals });
    expect(loadTown(saveTown(t)).town, JSON.stringify(annals)).toBeNull();
  }
});

for (const map of FREE_MAPS)
  test(`${map.key}: ten years of a sensible player make a book that is worth reading`, () => {
    const { annals } = mixedTown(map);
    expect(annals.length).toBe(10);
    // It tells of this town, and not only of Rome and the weather.
    const own = annals.filter(({ line }) => !line.startsWith('quiet') && line !== 'rome');
    expect(own.length, JSON.stringify(annals)).toBeGreaterThanOrEqual(5);
    // Alone it takes 8 seconds, and beside a full check it took 38.
  }, 120000);

test('a greater event takes the line, never the date of the opening', () => {
  for (const name of ['temple', 'baths', 'channel'] as const) {
    const t = january(1, [page(FREE_PLAY_START.year, 'first', 0)]);
    const year = today(t).year - 1;
    t.state.tick -= MONTH;
    recordOpening(t, name);
    t.state.tick += MONTH;
    t.state.freePlay!.trade.year = today(t).year;
    const saved = loadTown(saveTown(t)).town!;
    expect(lineOf(saved)).toBe(name);
    paint(t, 'deed-years', 1);
    expect(lineOf(t)).toBe('ten');
    t.state.tick += 12 * MONTH;
    recordOpening(t, name);
    expect(t.state.freePlay!.opened?.[name]).toBe(year);
    expect(lineOf(t)).not.toBe(name);
  }
});

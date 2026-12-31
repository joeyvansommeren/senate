import { expect, test } from 'bun:test';
import { COUNCIL } from '../src/data/council';
import { familyName, MOST_FAMILIES } from '../src/data/families';
import { VALLEY } from '../src/data/maps';
import { scenarioOf } from '../src/data/scenarios';
import { PLATE } from '../src/data/text';
import { THEATRE } from '../src/data/theatre';
import { MONTH } from '../src/data/year';
import { pinFamily, writeYear } from '../src/sim/annals';
import { beautyOf } from '../src/sim/beauty';
import { pieceAt, placePiece } from '../src/sim/beautyBuildings';
import { answerBench, benchSites, hasDoor, siteKey, stepBench } from '../src/sim/bench';
import { canCall } from '../src/sim/council';
import { isFreeNoticeTrue } from '../src/sim/freePlay';
import { tileAt } from '../src/sim/ground';
import { buildAgain, burnDown } from '../src/sim/ruins';
import { loadTown, saveTown } from '../src/sim/save';
import { buildScenario } from '../src/sim/scenarioTown';
import { buildTheatre, goodSlopes, proposeTheatre } from '../src/sim/theatrePlan';
import { Town } from '../src/sim/town';

function visit(t: Town, month: number) {
  t.state.tick = month * MONTH + COUNCIL.sitsAt;
  t.state.freePlay!.trade.year = -27 + Math.floor((month + 2) / 12);
  stepBench(t);
}

function street() {
  const t = new Town(VALLEY, 'freePlay');
  const book = t.state.freePlay!;
  book.card = -1;
  t.pave(Array.from({ length: 28 }, (_, i) => tileAt(t, i + 3, 24)));
  const homes = [9, 19, 21, 23].map((x) => t.place('plot', x, 25)!);
  for (const home of homes) Object.assign(home, { site: 0, live: true, q: 2, floors: 1 });
  const home = homes[0];
  home.family = 11;
  t.place('well', 21, 23)!.site = 0;
  t.rebuild();
  pinFamily(t, home.id);
  writeYear(t, -27);
  visit(t, 10);
  expect(book.bench).toBeUndefined();
  writeYear(t, -26);
  return { t, book, home, homes };
}

test('the family waits for a quiet month, and no scenario receives the gift', () => {
  const { t, book } = street();
  book.order = { partner: 'pisae', good: 'pottery', state: 'asked', due: 33, units: 40, sent: 0 };
  visit(t, 22);
  expect(book.bench).toBeUndefined();
  book.order.state = 'taken';
  visit(t, 24);
  expect(book.bench).toBeUndefined();
  visit(t, 25);
  expect(book.bench).toEqual({ family: 11, offered: 25 });
  const other = buildScenario(scenarioOf('creditor')).town;
  other.state.freePlay!.annals = book.annals;
  visit(other, 25);
  expect(other.state.freePlay!.bench).toBeUndefined();
});

test('in the month of a show the family waits too', () => {
  const { t, book } = street();
  const [{ x, y }] = goodSlopes(t);
  t.state.money = 3000;
  const { work, theatre } = buildTheatre(t, proposeTheatre(t, x, y)!)!;
  Object.assign(work!, { done: 1, running: false });
  theatre!.called = { tick: 22 * MONTH + THEATRE.afternoon, show: 'play' };
  visit(t, 22);
  expect(book.bench).toBeUndefined();
  visit(t, 23);
  expect(book.bench?.offered).toBe(23);
});

test('even a council request answered this month keeps the bench for later', () => {
  const { t, book } = street();
  book.council = {
    since: 20,
    met: 0,
    asks: [],
    state: 'done',
    chosen: 0,
    from: 0,
    made: [],
    memory: {},
    stones: [],
    asked: [{ month: 22, member: 'petronius', work: 'bridge' }],
  };
  visit(t, 22);
  expect(book.bench).toBeUndefined();
  visit(t, 23);
  expect(book.bench?.offered).toBe(23);
  expect(canCall(t)).toBe(false);
  const note = book.queue.find((n) => n.key === 'plate-offer')!;
  expect(isFreeNoticeTrue(t, note)).toBe(true);
  visit(t, 24);
  expect(canCall(t)).toBe(true);
  expect(isFreeNoticeTrue(t, note)).toBe(false);
  expect(benchSites(t)).toHaveLength(2);
});

for (const index of [0, 1])
  test(`choice ${index + 1} costs nothing, gives the promised Beauty and comes back two years later`, () => {
    const { t, book, home, homes } = street();
    visit(t, 22);
    const old = saveTown(t);
    const sites = benchSites(t);
    expect(sites.map((s) => s.by)).toEqual(['door', 'well']);
    expect(sites[0].homes).not.toBe(sites[1].homes);
    expect(saveTown(t)).toBe(old);
    const site = sites[index];
    expect(benchSites(loadTown(old).town!)).toEqual(sites);
    pinFamily(t, home.id);
    visit(t, 58);
    expect(benchSites(t)).toEqual(sites);
    const views = () => homes.map((b) => beautyOf(t, b));
    const before = views();
    const money = t.state.money;
    expect(answerBench(t, siteKey(site))).toBe(true);
    expect(t.state.money).toBe(money);
    expect(views().filter((v, i) => v > before[i])).toHaveLength(site.homes);
    expect(views().reduce((gain, v, i) => gain + v - before[i], 0)).toBe(site.points);
    expect(pieceAt(t, site.tile)?.kind).toBe('bench');
    expect(answerBench(t, siteKey(sites[1 - index]))).toBe(false);
    t.undo();
    expect(views()).toEqual(before);
    expect(book.bench!.placed).toBeUndefined();
    expect(answerBench(t, siteKey(site))).toBe(true);
    const again = loadTown(saveTown(t)).town!;
    visit(again, 81);
    expect(again.state.freePlay!.bench!.ending).toBeUndefined();
    visit(again, 82);
    expect(again.state.freePlay!.bench!.ending).toBe('kept');
    again.remove(site.tile);
    expect(again.state.money).toBe(money);
    visit(again, 83);
    expect(again.state.freePlay!.bench!.ending).toBe('kept');
    expect(benchSites(again)).toEqual([]);
  });

test('a family with a bench outside can still help two other streets', () => {
  const { t } = street();
  const store = t.place('store', 26, 25)!;
  Object.assign(store, { staffed: true, site: 0 });
  store.stock.wood = 8;
  expect(placePiece(t, 'bench', tileAt(t, 8, 25))).not.toBeNull();
  visit(t, 22);
  const sites = benchSites(t);
  expect(sites.map((s) => s.by)).toEqual(['well', 'street']);
  expect(sites[0].homes).not.toBe(sites[1].homes);
});

test('a stale choice cannot put a bench on a new garden', () => {
  const { t, book } = street();
  visit(t, 22);
  const [site] = benchSites(t);
  expect(placePiece(t, 'plane', site.tile)).not.toBeNull();
  expect(answerBench(t, siteKey(site))).toBe(false);
  expect(book.bench!.placed).toBeUndefined();
  expect(pieceAt(t, site.tile)?.kind).toBe('plane');
});

test('a new bench on the same spot is not the gift. A family that left cannot bring a plate', () => {
  for (const what of ['gone', 'left'] as const) {
    const { t, book, home } = street();
    visit(t, 22);
    const [site] = benchSites(t);
    expect(answerBench(t, siteKey(site))).toBe(true);
    if (what === 'gone') {
      t.remove(site.tile);
      const store = t.place('store', 26, 25)!;
      store.stock.wood = 8;
      store.staffed = true;
      store.site = 0;
      expect(placePiece(t, 'bench', site.tile)).not.toBeNull();
    } else t.remove(tileAt(t, home.x, home.y));
    visit(t, 46);
    expect(book.bench!.ending).toBe(what);
    expect(loadTown(saveTown(t)).town?.state.freePlay?.bench).toEqual(book.bench);
  }
});

test('a family in tents keeps the bench, asks again with a new roof, and an unpinned family keeps its offer', () => {
  const { t, book, home } = street();
  visit(t, 22);
  const sites = benchSites(t);
  pinFamily(t, home.id);
  expect(book.pin).toBeUndefined();
  burnDown(t, home);
  expect(hasDoor(t, 11)).toBe(false);
  expect(benchSites(t)).toEqual([]);
  visit(t, 23);
  expect(book.bench).toEqual({ family: 11, offered: 22 });
  expect(loadTown(saveTown(t)).town?.state.freePlay?.bench).toEqual(book.bench!);
  const store = t.place('store', 26, 25)!;
  Object.assign(store, { staffed: true, site: 0 });
  store.stock.wood = 40;
  t.state.money = 5000;
  const roof = buildAgain(t, home.id)!;
  expect(hasDoor(t, 11)).toBe(false);
  roof.site = 0;
  t.rebuild();
  expect(benchSites(t).map((s) => s.by)).toEqual(sites.map((s) => s.by));
});

test('a bench stays when the house of the giver burns, and the book keeps their place when they leave', () => {
  const { t, book, home } = street();
  visit(t, 22);
  const [site] = benchSites(t);
  answerBench(t, siteKey(site));
  burnDown(t, home);
  expect(pieceAt(t, site.tile)?.kind).toBe('bench');
  const text = saveTown(t);
  visit(t, 46);
  expect(book.bench!.ending).toBe('tents');
  const other = loadTown(text).town!;
  const free = other.state.freePlay!;
  free.ruins = [];
  visit(other, 46);
  expect(free.bench!.ending).toBe('left');
  for (const town of [t, other]) expect(loadTown(saveTown(town)).town).not.toBeNull();
});

test('the words of the bench fit, also with the longest family name', () => {
  const family = Array.from({ length: MOST_FAMILIES }, (_, i) => i).sort(
    (a, b) => familyName(b).length - familyName(a).length,
  )[0];
  const fits = (text: string, limit: number) =>
    expect(text.split(/\s+/).length, text).toBeLessThanOrEqual(limit);
  for (const text of [
    PLATE.news(family),
    PLATE.waits,
    PLATE.tents,
    PLATE.changed,
    ...Object.values(PLATE.held),
  ])
    fits(text, 25);
  fits(PLATE.asks, 55);
  for (const ending of ['left', 'gone', 'tents', 'kept'] as const)
    for (const by of ['door', 'well', 'street'] as const)
      fits(PLATE.returned({ family, offered: 1, ending, placed: { id: 1, tile: 1, month: 1, by } }), 25);
});

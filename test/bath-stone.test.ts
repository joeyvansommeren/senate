import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { LOAD } from '../src/data/goods';
import { FREE_MAPS } from '../src/data/maps';
import { MODES } from '../src/data/modes';
import { BATH_STONE } from '../src/data/stone';
import { bathGrantDue } from '../src/sim/bathStone';
import { stockOf } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { paveWithStone } from '../src/sim/paving';
import { loadTown, saveTown } from '../src/sim/save';
import { stepSites } from '../src/sim/sites';
import { Town } from '../src/sim/town';
import { BATH_GRANT } from './bathStoneLaw';
import { GOODS_BOOK, TownLaw } from './law';
import { PIT_BOOKS } from './pitLaw';
import { MAIN, put, settlers, valley } from './small-valley';

function opening() {
  const t = valley('freePlay');
  const book = t.state.freePlay!;
  book.rank = 3;
  t.state.blds.find((h) => h.kind === 'conduit')!.work!.done = 3;
  settlers(t, 8, 3);
  const store = put(t, 'store', 8, MAIN - BUILDINGS.store.size);
  store.site = 0;
  t.rebuild();
  const baths = put(t, 'baths', 14, MAIN - 3);
  baths.site = 1;
  t.state.money = 100;
  return { t, book, store, baths };
}

test('the first baths bring one shelf of stone. The goods, pit and opening books agree', () => {
  const { t, book, baths } = opening();
  const laws = new TownLaw(t, [PIT_BOOKS, BATH_GRANT, GOODS_BOOK]);
  expect(stockOf(t, 'stone')).toBe(0);
  stepSites(t);
  const units = BATH_STONE.loads * LOAD;
  expect(stockOf(t, 'stone')).toBe(units);
  expect(laws.check()).toEqual([]);
  expect(book.queue.filter((n) => n.key === BATH_STONE.receipt)).toHaveLength(1);
  expect(paveWithStone(t, [tileAt(t, 10, MAIN)])).toBe(true);
  expect(laws.check()).toEqual([]);
  expect(t.undo()).toBe(true);
  expect(stockOf(t, 'stone')).toBe(units);
  expect(t.remove(tileAt(t, baths.x, baths.y))).toBe(true);
  t.state.money = 500;
  put(t, 'baths', baths.x, baths.y).site = 1;
  stepSites(t);
  expect(stockOf(t, 'stone')).toBe(units);
  expect(laws.check()).toEqual([]);
});

test('Rome respects an early or rich town, a closed store, and the switch', () => {
  for (const why of ['early', 'rich', 'closed', 'off', 'old'] as const) {
    const { t, store, book } = opening();
    if (why === 'early') book.rank = 2;
    if (why === 'rich') t.state.money = BUILDINGS.quarry.cost;
    if (why === 'closed') t.setOrder(store.id, 'stone', { kind: 'refuses', loads: 0 });
    const town = why === 'old' ? new Town(t.map, structuredClone(t.state)) : t;
    const before = MODES.freePlay.bathGrant;
    try {
      if (why === 'off') MODES.freePlay.bathGrant = false;
      stepSites(town);
      expect(stockOf(town, 'stone')).toBe(0);
      expect(bathGrantDue(town)).toBe(false);
    } finally {
      MODES.freePlay.bathGrant = before;
    }
  }
});

test('the save keeps the edition beside the unchanged town and never grants it to an old save', () => {
  const t = new Town(FREE_MAPS[0], 'freePlay');
  const save = JSON.parse(saveTown(t));
  expect(save.bathGrant).toBe(true);
  expect(JSON.stringify(save.state)).toBe(JSON.stringify(t.state));
  expect(bathGrantDue(loadTown(JSON.stringify(save)).town!)).toBe(true);
  delete save.bathGrant;
  const old = loadTown(JSON.stringify(save)).town!;
  expect(bathGrantDue(old)).toBe(false);
  expect(JSON.stringify(t.state)).toBe(JSON.stringify(old.state));
  for (const bad of [false, null, 1, 'yes', {}, []]) {
    const read = loadTown(JSON.stringify({ ...save, bathGrant: bad }));
    expect(read.town).toBeTruthy();
    expect(bathGrantDue(read.town!)).toBe(false);
  }
});

test('a delivery fits across two open stores or comes to neither', () => {
  for (const second of [1, 2]) {
    const { t, store, book } = opening();
    const other = put(t, 'store', 21, MAIN - BUILDINGS.store.size);
    other.site = 0;
    t.rebuild();
    t.setOrder(store.id, 'stone', { kind: 'takes', loads: 2 });
    t.setOrder(other.id, 'stone', { kind: 'takes', loads: second });
    stepSites(t);
    const expected = second === 2 ? 2 * LOAD : 0;
    expect(store.stock.stone ?? 0).toBe(expected);
    expect(other.stock.stone ?? 0).toBe(expected);
    expect(book.seen.includes(BATH_STONE.receipt)).toBe(second === 2);
    expect(JSON.parse(saveTown(t)).bathGrant).toBeUndefined();
  }
});
test('a town with stone receives none from Rome', () => {
  const { t, store, book } = opening();
  store.stock.stone = 1;
  stepSites(t);
  expect(stockOf(t, 'stone')).toBe(1);
  expect(book.seen.includes(BATH_STONE.receipt)).toBe(false);
});

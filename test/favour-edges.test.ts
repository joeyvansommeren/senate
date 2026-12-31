import { expect, test } from 'bun:test';
import { NEWS } from '../src/data/events';
import { COLD_KILNS, FAVOURS, isFavourPriorityNotice } from '../src/data/favours';
import { COMUM, VALLEY } from '../src/data/maps';
import { FAVOUR, FAVOUR_LINES, FAVOUR_WORDS } from '../src/data/text/favours';
import { BUILDING_NAMES } from '../src/data/text/rules';
import { MONTH } from '../src/data/year';
import { placePiece } from '../src/sim/beautyBuildings';
import { honours } from '../src/sim/beautySites';
import { today } from '../src/sim/calendar';
import { answerNews, isNewsAsked, isNewsComing, mayAnswer, newsOf, stepNews } from '../src/sim/events';
import { answerFavour, askNow, favourIsWaiting, favoursOf, stepFavours } from '../src/sim/favours';
import { isFreeNoticeTrue } from '../src/sim/freePlay';
import { tileAt } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import type { Favour } from '../src/sim/types';
import { settle } from './free-town';
import { varied } from './players/starts';

test('Manius names the building that must pause, also after a yes', () => {
  const favour: Favour = { id: 'kilns', state: 'asked', asked: 15, due: 18, wants: 0 };
  const { asked, begins } = FAVOUR_LINES.kilns;
  const { what } = FAVOUR_WORDS.kilns;
  for (const text of [asked(favour, 9), what(favour, 9), begins!]) {
    expect(text.toLowerCase()).toContain(BUILDING_NAMES.kiln.toLowerCase());
    expect(text.toLowerCase()).not.toContain(BUILDING_NAMES.goods.toLowerCase());
  }
  expect(what({ ...favour, state: 'taken' }, 9)).not.toContain('Answer');
});

function june() {
  const t = new Town(VALLEY, 'freePlay');
  t.state.freePlay!.card = -1;
  t.state.tick = 15 * MONTH;
  t.state.freePlay!.trade.year = today(t).year;
  const kiln = settle(t, 'kiln', 9, 23)!;
  kiln.site = 0;
  t.rebuild();
  const book = favoursOf(t)!;
  askNow(t, book);
  expect(book.now?.id).toBe('kilns');
  return { t, kiln, book };
}

test('removing the last kiln at the end of August earns no Memorial', () => {
  const { t, kiln, book } = june();
  answerFavour(t, true);
  t.pause(kiln.id, true);
  t.state.tick = 18 * MONTH - 1;
  expect(t.remove(tileAt(t, kiln.x, kiln.y))).toBe(true);
  t.step();
  expect(book.past.map((one) => one.outcome)).toEqual(['gone']);
  expect(honours(t)).not.toContain('favour-kilns');
});

test('Undo cannot run a kiln between two looks of the sign writer', () => {
  const { t, kiln, book } = june();
  answerFavour(t, true);
  t.pause(kiln.id, true);
  t.state.tick = 17 * MONTH + COLD_KILNS.grace;
  t.undo();
  expect(kiln.paused).toBe(false);
  t.step();
  t.pause(kiln.id, true);
  while (t.month() < 18) t.step();
  expect(book.past.map((one) => one.outcome)).toEqual(['missed']);
  expect(honours(t)).not.toContain('favour-kilns');
});

test('a late yes cannot claim a population already reached or promise a kiln that is gone', () => {
  for (const id of ['doors', 'kilns'] as const) {
    const { t, kiln, book } = june();
    if (id === 'doors') {
      const home = settle(t, 'plot', 14, 23)!;
      book.now = { id, asked: 15, due: 27, state: 'asked', wants: countPeople(t) + 30 };
      Object.assign(home, { live: true, floors: 3 });
    } else t.remove(tileAt(t, kiln.x, kiln.y));
    answerFavour(t, true);
    stepFavours(t);
    expect(book.now).toBeUndefined();
    expect(book.past.map((one) => one.outcome)).toEqual(['refused']);
    expect(honours(t)).not.toContain(`favour-${id}`);
  }
});

test('an empty town has no winter reserve to honour in December', () => {
  const t = new Town(VALLEY, 'freePlay', 'calm');
  t.state.tick = 21 * MONTH;
  favoursOf(t)!.now = { id: 'winter', state: 'taken', asked: 15, due: 21, wants: 6 };
  stepFavours(t);
  expect(honours(t)).not.toContain('favour-winter');
  expect(favoursOf(t)!.now).toBeUndefined();
});

test('the old December promise counts food across town, including food outside the granary', () => {
  const favour: Favour = { id: 'winter', state: 'asked', asked: 15, due: 21, wants: 6 };
  const { asked, done, missed } = FAVOUR_LINES.winter;
  expect(asked(favour, 12)).toContain('in town');
  for (const text of [done, missed, FAVOUR_WORDS.winter.short, FAVOUR_WORDS.winter.costs])
    expect(text).not.toContain('granary');
});

test('a save cannot give a future Memorial or leave an impossible promise in the way', () => {
  const { t, kiln, book } = june();
  const shop = settle(t, 'food', 13, 23)!;
  const table: Favour = { id: 'table', state: 'taken', asked: 15, due: 39, wants: 12, bld: shop.id };
  const doors: Favour = { id: 'doors', state: 'taken', asked: 15, due: 27, wants: 300 };
  const valid = [table, doors, book.now!, { ...doors, id: 'winter' as const, due: 21, wants: 6 }];
  const read = () => loadTown(saveTown(t)).town!;
  for (const now of valid) {
    book.now = now;
    expect(favoursOf(read())?.now).toEqual(now);
  }
  for (const now of [
    { ...table, got: 11 },
    { ...table, wants: 0 },
    { ...table, bld: kiln.id },
    { ...doors, wants: 0 },
    { ...doors, due: 1e12 },
    { ...doors, asked: 27, due: 39 },
    { ...doors, asked: 3, due: 15 },
    { ...valid[2], wants: 1 },
    { ...valid[3], wants: 999 },
  ]) {
    book.now = now;
    expect(favoursOf(read())?.now, JSON.stringify(now)).toBeUndefined();
  }
  delete book.now;
  book.past = [{ id: 'kilns', month: 18, outcome: 'done' }];
  expect(honours(read())).not.toContain('favour-kilns');
});

test('a second copy of an earned Memorial in a save leaves one stone and a playable town', () => {
  const { t, book } = june();
  delete book.now;
  book.past = [{ id: 'doors', month: 14, outcome: 'done' }];
  const put = () => t.map.terrain.some((_, tile) => placePiece(t, 'trophy', tile, undefined, 'favour-doors'));
  expect(put()).toBe(true);
  expect(put()).toBe(false);
  expect(loadTown(saveTown(t)).town).not.toBeNull();
  const pieces = t.state.freePlay!.pieces!;
  pieces.push({ ...pieces[0], id: t.state.next++ });
  const restored = loadTown(saveTown(t)).town;
  expect(restored).not.toBeNull();
  expect(restored!.state.freePlay!.pieces).toHaveLength(1);
  expect(honours(restored!)).not.toContain('favour-doors');
});

test('a leftover favour in an older town cannot speak, earn a stone or spoil the save', () => {
  const { t } = june();
  const free = t.state.freePlay!;
  delete free.favours;
  free.deeds.push('favour-doors');
  const read = () => loadTown(saveTown(t)).town!;
  expect(honours(read())).not.toContain('favour-doors');
  expect(read().state.freePlay!.queue).toEqual([]);
  free.wall.push({ key: 'favour-done-unknown-12', text: '', tick: 0, kind: 'news', place: -1 });
  expect(read().state.freePlay!.wall).toEqual([]);
});

for (const id of ['boatman', 'wolf'] as const) {
  test(`the ${id} gets the wall, while the building offer leaves Undo and letters alone`, () => {
    const t = new Town(COMUM, 'freePlay');
    t.state.tick = 30 * MONTH;
    const { events } = newsOf(t)!;
    events.brewer = { state: 'said', at: 29, until: 32, cycle: -25 };
    expect(answerNews(t, 'brewer', false)).toBe(true);
    events[id] = { state: 'said', at: 30, until: 30, cycle: -25, bld: 1 };
    expect(isNewsAsked(t)).toBe(false);
    t.undo();
    expect(mayAnswer(t, 'brewer')).toBe(true);
    expect(events[id]!.state).toBe('said');
    const key = `news-${id}--25`;
    expect(isFavourPriorityNotice(key)).toBe(true);
    const { t: other, book } = june();
    delete book.now;
    other.state.freePlay!.queue = [{ key, kind: 'news', text: '', tick: other.state.tick }];
    askNow(other, book);
    expect(book.now).toBeUndefined();
  });
}

test('Manius never asks in July if the wall cannot carry his question before August', () => {
  const { t, book } = june();
  delete book.now;
  const free = t.state.freePlay!;
  free.queue = [];
  t.state.tick = 16 * MONTH + FAVOURS.asksAt;
  free.wall.push({ key: 'other', kind: 'hint', text: '', tick: t.state.tick - 20 });
  askNow(t, book);
  expect(book.now).toBeUndefined();
  free.wall = [];
  askNow(t, book);
  expect(book.now).toMatchObject({ id: 'kilns', state: 'asked' });
});

test('the August reminder falls silent after the last kiln pauses or the promise ends', () => {
  const { t, kiln } = june();
  answerFavour(t, true);
  t.state.tick = 17 * MONTH + 20;
  stepFavours(t);
  const reminder = t.state.freePlay!.queue.at(-1)!;
  expect(isFreeNoticeTrue(t, reminder)).toBe(true);
  expect(favourIsWaiting(t)).toBe(false);
  t.pause(kiln.id, true);
  expect(isFreeNoticeTrue(t, reminder)).toBe(false);
  t.undo();
  t.state.tick = 17 * MONTH + COLD_KILNS.grace;
  stepFavours(t);
  expect(isFreeNoticeTrue(t, reminder)).toBe(false);
});

test('a July favour leaves room for the autumn visit before its draw in August', () => {
  const outcomes = new Set<boolean>();
  for (let start = 0; start < 12; start++) {
    const t = varied(new Town(VALLEY, 'freePlay'), start);
    t.state.tick = 16 * MONTH + FAVOURS.asksAt;
    const before = saveTown(t);
    const coming = isNewsComing(t);
    expect(saveTown(t)).toBe(before);
    t.state.tick = 17 * MONTH + NEWS.at;
    stepNews(t, { ask: () => undefined, ended: () => undefined });
    const planned = newsOf(t)!.events.snake!;
    const expected = planned.state !== 'skipped';
    outcomes.add(expected);
    expect(coming, `start ${start}`).toBe(expected);
  }
  expect(outcomes.size).toBe(2);
});

test('a repeated favour can still earn thanks, with one Memorial per name', () => {
  const { t, book } = june();
  t.state.tick = 90 * MONTH;
  delete book.now;
  book.past = [{ id: 'kilns', outcome: 'done', month: 18 }];
  book.past.push({ id: 'kilns', outcome: 'done', month: 90 });
  expect(honours(t).filter((key) => key === 'favour-kilns')).toHaveLength(1);
  expect(FAVOUR.free).toContain('one Memorial');
});

test('a question left by another version gives way to the yearly order on loading', () => {
  const { t } = june();
  const free = t.state.freePlay!;
  free.order = { state: 'asked', partner: 'pisae', good: 'pottery', units: 40, sent: 0, due: 21 };
  const loaded = loadTown(saveTown(t)).town!;
  expect(loaded.state.freePlay!.order?.state).toBe('asked');
  expect(favoursOf(loaded)?.now).toBeUndefined();
  expect(loaded.state.freePlay!.queue).toEqual([]);
});

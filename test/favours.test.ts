// Favours: who asks, when he may, what counts, and that nobody loses anything by a no or by failing.
import { expect, test } from 'bun:test';
import { COLD_KILNS, DOORS, FAVOUR_HONOUR, FAVOUR_IDS, FAVOURS, TABLE } from '../src/data/favours';
import { COMUM, FREE_MAPS, VALLEY } from '../src/data/maps';
import { FAVOUR, FAVOUR_LINES, FAVOUR_WORDS } from '../src/data/text/favours';
import { MONTH } from '../src/data/year';
import { writeYear } from '../src/sim/annals';
import { placePiece } from '../src/sim/beautyBuildings';
import { honours } from '../src/sim/beautySites';
import { isQuietDay } from '../src/sim/council';
import { answerNews, isNewsAsked, newsOf } from '../src/sim/events';
import {
  answerFavour,
  askNow,
  favourAsked,
  favourNow,
  favoursOf,
  favourTaken,
  isFavourNotice,
  stepFavours,
} from '../src/sim/favours';
import { countPeople } from '../src/sim/homes';
import { isWinterBreak } from '../src/sim/levelRules';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import type { Favour, FavourId } from '../src/sim/types';
import { Steward, TRADES } from './players/steward';
import { during, OLD_MONEY } from './switches';

/** A town of four years, which nobody asked for anything yet. */
const player = new Steward(VALLEY, TRADES.mixed, { people: 500 }, 'roman');
while (player.t.month() < 48) {
  if (favourAsked(player.t)) answerFavour(player.t, false);
  if (player.t.state.tick % player.ways.pause === 0) player.act();
  player.t.step();
  player.t.news.length = 0;
}
player.t.state.freePlay!.favours = { past: [] };
const SAVED = saveTown(player.t);
function town(favour?: Partial<Favour> & { id: FavourId }) {
  const { town: t } = loadTown(SAVED);
  const now = t!.month();
  if (favour)
    favoursOf(t!)!.now = { state: 'taken', asked: now, due: now + 6, wants: 1, ...favour } as Favour;
  return t!;
}
const past = (t: Town) => favoursOf(t)!.past.map(({ id, outcome }) => `${id} ${outcome}`);
/** Only the favours look at the town, at this tick. */
function lookAt(t: Town, month: number, tick: number) {
  t.state.tick = month * MONTH + tick;
  stepFavours(t);
}

test('only a new free town has favours, and a scenario or an old town has none', () => {
  expect(new Town(VALLEY).state.freePlay!.favours).toEqual({ past: [] });
  during({ favours: false }, () => expect(new Town(VALLEY).state.freePlay).not.toHaveProperty('favours'));
  const old = JSON.parse(SAVED);
  delete old.state.freePlay.favours;
  expect(loadTown(JSON.stringify(old)).town!.state.freePlay).not.toHaveProperty('favours');
});

test('a full granary counts on the first of December, and not before', () => {
  for (const [wants, outcome] of [
    [0, 'done'],
    [99, 'missed'],
  ] as const) {
    const t = town({ id: 'winter', wants });
    const { due } = favourTaken(t)!;
    const coins = t.state.money;
    lookAt(t, due - 1, 800);
    expect(past(t)).toEqual([]);
    lookAt(t, due, 0);
    expect(past(t)).toEqual([`winter ${outcome}`]);
    expect(t.state.money).toBe(coins);
    expect(t.state.freePlay!.queue.at(-1)!.text).toBe(FAVOUR_LINES.winter[outcome]);
  }
});

test('thirty people more are enough on any day, and too few on the last one are not', () => {
  const t = town({ id: 'doors' });
  favourTaken(t)!.wants = countPeople(t) + 10;
  lookAt(t, t.month(), 400);
  expect(past(t)).toEqual([]);
  favourTaken(t)!.wants = countPeople(t);
  stepFavours(t);
  expect(past(t)).toEqual(['doors done']);
});

test('the months with three foods on the counter need not come in a row', () => {
  const t = town();
  const shop = t.state.blds.find((b) => b.kind === 'food' && b.staffed && !b.site)!;
  const now = t.month();
  favoursOf(t)!.now = { id: 'table', state: 'taken', asked: now, due: now + 24, wants: 2, bld: shop.id };
  const fill = (goods: string[]) => {
    shop.stock = Object.fromEntries(goods.map((good) => [good, 5]));
  };
  fill(['bread', 'barley', 'grain', 'beans']);
  lookAt(t, now + 1, FAVOURS.asksAt);
  expect(favourTaken(t)!.got ?? 0).toBe(0);
  fill(['bread', 'fish', 'beans']);
  lookAt(t, now + 2, FAVOURS.asksAt);
  // At other hours nobody counts.
  lookAt(t, now + 2, FAVOURS.asksAt + 20);
  expect(favourTaken(t)!.got).toBe(1);
  fill(['bread']);
  lookAt(t, now + 3, FAVOURS.asksAt);
  fill(['bread', 'pork', 'beans']);
  shop.paused = true;
  lookAt(t, now + 4, FAVOURS.asksAt);
  expect(favourTaken(t)!.got).toBe(1);
  shop.paused = false;
  lookAt(t, now + 5, FAVOURS.asksAt);
  expect(past(t)).toEqual(['table done']);
  // Without the shop nobody is to blame.
  const other = town();
  favoursOf(other)!.now = { id: 'table', state: 'taken', asked: now, due: now + 24, wants: 2, bld: 99999 };
  stepFavours(other);
  expect(past(other)).toEqual(['table gone']);
});

test('one kiln that works in August is enough to break the word, after some days to close it', () => {
  for (const pauses of [true, false]) {
    const t = town();
    const kilns = t.state.blds.filter((b) => b.kind === 'kiln' && !b.site);
    expect(kilns.length).toBeGreaterThan(0);
    const due = t.month() + 5;
    favoursOf(t)!.now = { id: 'kilns', state: 'taken', asked: t.month(), due, wants: 0 };
    lookAt(t, due - 1, 20);
    expect(t.state.freePlay!.queue.at(-1)!.text).toBe(FAVOUR_LINES.kilns.begins!);
    expect(past(t)).toEqual([]);
    if (pauses) for (const b of kilns) b.paused = true;
    lookAt(t, due - 1, COLD_KILNS.grace);
    expect(past(t)).toEqual(pauses ? [] : ['kilns missed']);
    if (!pauses) continue;
    lookAt(t, due, 0);
    expect(past(t)).toEqual(['kilns done']);
  }
});

test('Caesia can have three foods for twelve months with no third food in the Stern winter', () => {
  const t = town();
  const free = t.state.freePlay!;
  Object.assign(free, { level: 'stern', levelRules: true });
  const shop = t.state.blds.find((b) => b.kind === 'food' && b.staffed && !b.site)!;
  const asked = t.month();
  const due = asked + TABLE.within;
  free.favours!.now = { id: 'table', state: 'taken', asked, due, wants: TABLE.months, bld: shop.id };
  let closed = 0;
  for (let month = asked + 1; month < due && favourTaken(t); month++) {
    t.state.tick = month * MONTH + FAVOURS.asksAt;
    shop.stock = { bread: 5, beans: 5 };
    if (isWinterBreak(t)) closed++;
    else shop.stock.fish = 5;
    stepFavours(t);
  }
  expect(closed).toBe(3);
  expect(past(t)).toEqual(['table done']);
});

test('the road warning and the gold hint get their turn before a new favour', () => {
  for (const key of ['winterRoad--23', 'goldSand']) {
    for (const place of ['wall', 'queue'] as const) {
      const t = town();
      const free = t.state.freePlay!;
      // June. The working kiln in this town gives Manius a reason to ask.
      t.state.tick += 3 * MONTH;
      free.wall = [];
      free.queue = [];
      free[place].push({
        key,
        kind: key === 'goldSand' ? 'hint' : 'important',
        text: '',
        tick: t.state.tick,
      });
      askNow(t, free.favours!);
      expect(favourAsked(t)).toBeUndefined();
      free[place].pop();
      askNow(t, free.favours!);
      expect(favourAsked(t)).toBeDefined();
    }
  }
});

test('a late answer cannot promise a quiet August', () => {
  const t = town();
  const due = t.month() + 2;
  favoursOf(t)!.now = { id: 'kilns', state: 'asked', asked: t.month(), due, wants: 0 };
  t.state.tick = (due - 1) * MONTH;
  answerFavour(t, true);
  expect(favourTaken(t)).toBeUndefined();
  stepFavours(t);
  expect(past(t)).toEqual(['kilns refused']);
});

test('a no costs nothing, and without an answer he gives up', () => {
  const t = town({ id: 'winter', state: 'asked' });
  const { money } = t.state;
  const lastNewsQuestion = newsOf(t)!.asked;
  answerFavour(t, false);
  expect(past(t)).toEqual(['winter refused']);
  expect(t.state.money).toBe(money);
  expect(newsOf(t)!.asked).toBe(lastNewsQuestion);
  expect(honours(t)).not.toContain(`${FAVOUR_HONOUR}winter`);
  const other = town({ id: 'winter', state: 'asked' });
  lookAt(other, favourNow(other)!.asked + FAVOURS.waits - 1, 0);
  expect(favourAsked(other)).toBeDefined();
  lookAt(other, favourNow(other)!.asked + FAVOURS.waits, 0);
  expect(past(other)).toEqual(['winter refused']);
});

test('the council waits for a neighbour or a letter that still needs an answer', () => {
  const local = new Town(VALLEY, 'freePlay');
  favoursOf(local)!.now = { id: 'winter', state: 'asked', asked: 0, due: 6, wants: 5 };
  expect(isQuietDay(local)).toBe(false);
  answerFavour(local, false);
  expect(isQuietDay(local)).toBe(true);

  const outside = new Town(COMUM, 'freePlay');
  outside.state.tick = 30 * MONTH;
  const events = newsOf(outside)!.events;
  events.brewer = { state: 'said', at: 29, until: 32, cycle: -25 };
  expect(isNewsAsked(outside)).toBe(true);
  expect(isQuietDay(outside)).toBe(false);
  events.brewer.taken = 30;
  expect(isQuietDay(outside)).toBe(true);
});

test('Undo cannot reopen a letter while a neighbour is asking', () => {
  const t = new Town(COMUM, 'freePlay');
  t.state.tick = 30 * MONTH;
  newsOf(t)!.events.brewer = { state: 'said', at: 29, until: 32, cycle: -25 };
  expect(answerNews(t, 'brewer', false)).toBe(true);
  favoursOf(t)!.now = { id: 'winter', state: 'asked', asked: 30, due: 36, wants: 5 };
  t.undo();
  expect(isNewsAsked(t)).toBe(false);
  expect(favourAsked(t)).toBeDefined();
});

test('a kept word gives a name in the annals and the right to a stone, once', () => {
  const t = town({ id: 'winter', wants: 0 });
  lookAt(t, favourTaken(t)!.due, 0);
  expect(honours(t)).toContain(`${FAVOUR_HONOUR}winter`);
  const { annals } = t.state.freePlay!;
  t.state.freePlay!.annals = annals!.map((one) => ({ ...one, line: 'quietWell' }));
  // Greater news may come first, and then the name waits for the next page.
  for (let i = 0; i < 8; i++) writeYear(t, annals!.at(-1)!.year + 1 + i);
  const lines = t.state.freePlay!.annals!.map(({ line }) => line);
  expect(lines.filter((line) => line === 'favourWinter')).toHaveLength(1);
  expect(lines).not.toContain('favourDoors');
});

test('unreadable favour records are dropped and the town opens', () => {
  const save = JSON.parse(SAVED);
  const loadWith = (favours: unknown) => {
    save.state.freePlay.favours = favours;
    return loadTown(JSON.stringify(save)).town!.state.freePlay!.favours;
  };
  const now: Favour = { id: 'winter', state: 'asked', asked: 47, due: 57, wants: 6 };
  expect(loadWith({ past: [], now })).toEqual({ past: [], now });
  for (const wrong of [null, [], {}]) expect(loadWith(wrong)).toBeUndefined();
  for (const wrong of [
    { past: [], now: { ...now, due: 47 } },
    { past: [], now: { ...now, state: 'done' } },
    { past: [], now: { ...now, id: 'table' } },
    { past: [], now: { ...now, bld: 3 } },
  ])
    expect(loadWith(wrong)).toEqual({ past: [] });
  const kept = { id: 'table', month: 33, outcome: 'done' } as const;
  const other = {
    past: [kept, { id: 'gold', month: 3, outcome: 'done' }],
    now: { ...now, id: 'constructor' },
  };
  expect(loadWith(other)).toEqual({ past: [kept] });
});

test('a memorial to an unknown favour is dropped while a known memorial survives', () => {
  const t = town();
  favoursOf(t)!.past = [
    { id: 'table', month: 33, outcome: 'done' },
    { id: 'doors', month: 45, outcome: 'done' },
  ];
  for (const id of ['table', 'doors']) {
    const placed = t.map.terrain.some((_, tile) =>
      placePiece(t, 'trophy', tile, undefined, FAVOUR_HONOUR + id),
    );
    expect(placed).toBe(true);
  }
  const save = JSON.parse(saveTown(t));
  save.state.freePlay.favours.past[1].id = 'anotherFavour';
  save.state.freePlay.pieces.find((piece: { honour?: string }) => piece.honour === 'favour-doors').honour =
    'favour-anotherFavour';
  const loaded = loadTown(JSON.stringify(save)).town!;
  expect(past(loaded)).toEqual(['table done']);
  expect(loaded.state.freePlay!.pieces?.map(({ honour }) => honour)).toContain('favour-table');
  expect(loaded.state.freePlay!.pieces?.map(({ honour }) => honour)).not.toContain('favour-anotherFavour');
});

test('in ten years several people ask, never beside another question', () => {
  for (const map of FREE_MAPS) {
    // How often somebody asks is a draw, about two times in ten years, with prices that move or without. This is the old draw.
    const one = during(OLD_MONEY, () => new Steward(map, TRADES.fish, { people: 600 }, 'roman'));
    const { t } = one;
    const asked: string[] = [];
    while (t.month() < 120) {
      if (t.state.tick % one.ways.pause === 0) one.act();
      t.step();
      for (const { what, key } of t.news)
        if (what === 'notice' && key && isFavourNotice(key)) asked.push(key);
      t.news.length = 0;
      const now = favourAsked(t);
      if (!now) continue;
      expect(now.id).not.toBe('winter');
      const { order, council, fire } = t.state.freePlay!;
      expect([order?.state === 'asked', council?.state === 'asked', isNewsAsked(t)]).toEqual([
        false,
        false,
        false,
      ]);
      if (now.asked === t.month()) expect(fire?.id).toBeUndefined();
      if (t.month() > now.asked) answerFavour(t, true);
    }
    const requests = new Set(asked);
    expect(requests.size, map.key).toBeGreaterThanOrEqual(2);
    expect(requests.size, map.key).toBeLessThanOrEqual(8);
  }
}, 60_000);

test('the words are short, and say what the rules say', () => {
  const count = (text: string) => text.replaceAll(/[“”]/g, '').split(/\s+/).length;
  const favour: Favour = { id: 'winter', state: 'asked', asked: 40, due: 57, wants: 1230 };
  for (const id of FAVOUR_IDS) {
    const { who, short, says, what, costs, so, honour } = FAVOUR_WORDS[id];
    const { asked, done, missed, begins = '' } = FAVOUR_LINES[id];
    for (const line of [asked(favour, 6), done, missed, begins]) expect(count(line)).toBeLessThanOrEqual(25);
    for (const line of [what(favour, 6), costs, so(3, favour)]) expect(count(line)).toBeLessThanOrEqual(16);
    expect(count(says)).toBeLessThanOrEqual(25);
    expect(count(short)).toBeLessThanOrEqual(6);
    expect(count(honour)).toBeLessThanOrEqual(6);
    expect(who.endsWith('.')).toBe(true);
  }
  expect([TABLE.foods, DOORS.people, COLD_KILNS.month]).toEqual([3, 30, 8]);
  expect(count(FAVOUR.tableWinter)).toBeLessThanOrEqual(16);
  expect(count(FAVOUR.tableShop)).toBeLessThanOrEqual(16);
  expect(count(FAVOUR.free)).toBeLessThanOrEqual(16);
});

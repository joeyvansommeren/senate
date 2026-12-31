// The snake at the granary of Arretium: when she comes, who stops, what the clay does, and what a save remembers.
import { expect, test } from 'bun:test';
import { NEWS } from '../src/data/events';
import { VALLEY } from '../src/data/maps';
import { SNAKE_WORDS } from '../src/data/text/visits';
import { SNAKE } from '../src/data/visits';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { eventOf, newsEntries, stepNews } from '../src/sim/events';
import { spoilsAt } from '../src/sim/goods';
import { xyOf } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { spotFor } from '../src/sim/spots';
import { Town } from '../src/sim/town';
import type { Bld, State, Walker } from '../src/sim/types';
import {
  closedUntil,
  closeHole,
  granaryForSnake,
  hangsSkin,
  isHoleOpen,
  quietFor,
  savedByClay,
  sceneAt,
  snakeOf,
  whoStops,
} from '../src/sim/visits';
import { isWhole } from '../src/sim/whole';

const NO_ORDER = { ended: () => undefined, ask: () => undefined };
/** August of the second year. The town begins in March. */
const AUGUST = 17;

function town(grain = 300) {
  const t = new Town(VALLEY, 'freePlay');
  const dir = VALLEY.start[1] - VALLEY.start[0];
  t.pave(Array.from({ length: 24 }, (_, i) => VALLEY.gate + dir * i));
  t.state.money = 5000;
  const spot = spotFor(t, 'granary', VALLEY.gate + dir * 12)!;
  const b = t.place('granary', ...xyOf(t, spot.tile))!;
  b.site = 0;
  b.staffed = true;
  b.stock.grain = grain;
  t.rebuild();
  return { t, b };
}
function goTo(t: Town, month: number, tick = NEWS.at) {
  t.state.tick = month * MONTH + tick;
  t.state.freePlay!.trade.year = today(t).year;
}
/** The street has just seen her. */
function visited(grain?: number) {
  const { t, b } = town(grain);
  goTo(t, AUGUST);
  t.state.freePlay!.news!.events.snake = {
    cycle: today(t).year,
    state: 'said',
    at: AUGUST,
    until: AUGUST,
    bld: b.id,
  };
  return { t, b };
}

test('she comes to a full granary on the street, and only before the roof of Ceres', () => {
  const { t, b } = town(SNAKE.grain);
  expect(granaryForSnake(t)).toBe(b);
  b.stock.grain = SNAKE.grain - 1;
  expect(granaryForSnake(t)).toBeUndefined();
  b.stock.grain = SNAKE.grain;
  b.site = 1;
  expect(granaryForSnake(t)).toBeUndefined();
});

test('the scheduler draws her in late summer, one time in the life of a town', () => {
  const comes = (start: number) => {
    const { t, b } = town();
    t.state.freePlay!.start = start;
    const months: number[] = [];
    for (let month = 0; month < 72; month++) {
      goTo(t, month);
      b.stock.grain = 300;
      stepNews(t, NO_ORDER);
      const event = eventOf(t, 'snake');
      if (event?.state === 'said' && event.at === month) months.push(today(t).month);
    }
    return months;
  };
  const all = Array.from({ length: 12 }, (_, i) => comes(i * 7919));
  expect(all.every((months) => months.length <= 1)).toBe(true);
  expect(all.flat().every((month) => month >= 8 && month <= 10)).toBe(true);
  expect(all.flat().length).toBeGreaterThan(6);
  expect(all[3]).toEqual(comes(3 * 7919));
});

test('she is no news from another town, and an offer without an answer ends in silence', () => {
  const { t } = visited();
  expect(newsEntries(t)).toEqual([]);
  expect(isHoleOpen(t)).toBe(true);
  goTo(t, AUGUST + 1);
  const heard = t.state.freePlay!.queue.length;
  stepNews(t, NO_ORDER);
  expect(eventOf(t, 'snake')).toMatchObject({ state: 'over', outcome: 'passed' });
  expect(t.state.freePlay!.queue.length).toBe(heard);
  expect(closeHole(t)).toBe(SNAKE_WORDS.gone);
  // The skin hangs there all the same.
  expect(hangsSkin(t)).toBe(true);
  goTo(t, AUGUST + SNAKE.hangs + 1);
  expect(hangsSkin(t)).toBe(false);
});

test('who can see her stops, also a cart and somebody who waits, and they go on one by one', () => {
  const { t, b } = visited();
  const dir = VALLEY.start[1] - VALLEY.start[0];
  const near = t.map.gate + dir * 12;
  const way = Array.from({ length: 8 }, (_, i) => near + dir * i);
  const walker = { id: 9001, job: 'resident' as const, bld: b.id, path: way, i: 0, t: 3, wait: 0 };
  const at = (tick: number) => goTo(t, AUGUST, NEWS.at + tick);
  expect(whoStops(t)).toBeUndefined();
  at(200);
  const stops = whoStops(t)!;
  expect(stops(walker)).toBe(true);
  expect(stops({ ...walker, wait: 5 })).toBe(true);
  expect(stops({ ...walker, job: 'cart' })).toBe(true);
  expect(stops({ ...walker, job: 'barge' })).toBe(false);
  expect(stops({ ...walker, path: [t.map.gate], i: 0 })).toBe(false);
  // The quiet reaches the nearest first, and she is gone before anybody moves.
  expect(quietFor(5, 1)![0]).toBeGreaterThan(quietFor(2, 1)![0]);
  expect(quietFor(SNAKE.near + 0.1, 1)).toBeUndefined();
  const ends = new Set(Array.from({ length: 30 }, (_, id) => quietFor(3, id)![1]));
  expect(Math.min(...ends)).toBeGreaterThanOrEqual(SNAKE.hush[1]);
  expect(ends.size).toBeGreaterThan(15);
  at(SNAKE.hush[1] + SNAKE.goOn);
  expect(whoStops(t)).toBeUndefined();
  at(SNAKE.scene);
  expect(sceneAt(t)).toBeUndefined();
});

test('a walker near her does not go one step further, and nothing about it is written down', () => {
  const { t } = visited();
  t.state.freePlay!.card = -1;
  goTo(t, AUGUST, NEWS.at + 150);
  const dir = VALLEY.start[1] - VALLEY.start[0];
  const path = Array.from({ length: 8 }, (_, i) => VALLEY.gate + dir * (10 + i));
  t.state.walkers.push({ id: t.state.next++, job: 'mover', bld: 0, path, i: 0, t: 3, wait: 0 } as Walker);
  const before = structuredClone(t.state.walkers.at(-1)!);
  t.step();
  expect(t.state.walkers.at(-1)).toEqual(before);
});

/** What the clay leaves of a loss, in each month after it came. */
function monthsOfClay(t: Town, b: Bld, months: number) {
  return Array.from({ length: months }, (_, i) => {
    goTo(t, AUGUST + 1 + i, 1);
    return savedByClay(t, b, spoilsAt(t, b, 'grain'));
  });
}
test('two units of grain close the hole, and the clay saves two a month for three months', () => {
  const { t, b } = visited(302);
  expect(closeHole(t)).toBe('');
  expect(b.stock.grain).toBe(300);
  // The panel says two sacks.
  expect(SNAKE.asks).toBe(2);
  expect(isHoleOpen(t)).toBe(false);
  // It does nothing in its own month.
  expect(savedByClay(t, b, 3)).toBe(0);
  expect(monthsOfClay(t, b, 5)).toEqual([2, 2, 2, 0, 0]);
  expect(snakeOf(t)!.event.saved).toBe(6);
  expect(closedUntil(t)).toBe(AUGUST + 4);
});

test('Undo gives the grain back in the same month, also when the offer has ended, and never takes back anything older', () => {
  const first = visited(300);
  closeHole(first.t);
  expect(first.t.undo()).toBe(true);
  expect(first.b.stock.grain).toBe(300);
  expect(isHoleOpen(first.t)).toBe(true);
  // On the first days of the next month he says yes, and then the offer ends.
  const second = visited(300);
  goTo(second.t, AUGUST + 1, 4);
  const store = second.t.place('store', ...xyOf(second.t, spotFor(second.t, 'store', VALLEY.gate)!.tile))!;
  closeHole(second.t);
  goTo(second.t, AUGUST + 1);
  stepNews(second.t, NO_ORDER);
  expect(eventOf(second.t, 'snake')).toMatchObject({ state: 'over', outcome: 'taken' });
  second.t.undo();
  expect(second.b.stock.grain).toBe(300);
  expect(second.t.bld(store.id)).toBeDefined();
  expect(eventOf(second.t, 'snake')).toMatchObject({ state: 'over', outcome: 'passed' });
  expect(isWhole(structuredClone(second.t.state) as State, second.t.map)).toBe(true);
  // In the month after it the clay has begun to work: nothing happens, and the store stays too.
  const third = visited(300);
  closeHole(third.t);
  goTo(third.t, AUGUST + 1, 2);
  third.t.undo();
  expect(third.b.stock.grain).toBe(298);
  expect(eventOf(third.t, 'snake')!.taken).toBe(AUGUST);
});

test('Undo loses no grain when somebody was promised the free room, and does nothing when all is full', () => {
  const { t, b } = visited(300);
  const all = t.rules.sharedRoom.granary!;
  b.stock.grain = all;
  closeHole(t);
  t.state.walkers.push({
    ...{ id: t.state.next++, job: 'hand', bld: b.id, path: [t.map.gate], i: 0, t: 0, wait: 9 },
    ...{ carry: 'grain', units: 2, place: b.id },
  } as Walker);
  t.undo();
  expect(b.stock.grain).toBe(all);
  const full = visited(300);
  full.b.stock.grain = all;
  closeHole(full.t);
  full.b.stock.grain = all;
  full.t.undo();
  expect(full.b.stock.grain).toBe(all);
  expect(eventOf(full.t, 'snake')!.taken).toBe(AUGUST);
});

test('she comes to no street where somebody is hungry, and to no town that is in debt', () => {
  const { t, b } = town();
  const home = t.place('plot', ...xyOf(t, spotFor(t, 'plot', VALLEY.gate)!.tile))!;
  Object.assign(home, { live: true, floors: 1, hungry: 1 });
  expect(granaryForSnake(t)).toBeUndefined();
  home.hungry = 0;
  expect(granaryForSnake(t)).toBe(b);
  const comes = (coins: number) => {
    const one = town().t;
    goTo(one, AUGUST);
    one.state.money = coins;
    one.state.freePlay!.news!.events.snake = {
      ...{ cycle: today(one).year, state: 'waits', at: AUGUST, until: AUGUST },
    };
    stepNews(one, NO_ORDER);
    return eventOf(one, 'snake')!.state;
  };
  expect([0, -1].map(comes)).toEqual(['said', 'skipped']);
});

test('without grain there are no loaves, and without the granary there is no visit', () => {
  const { t, b } = visited();
  b.stock.grain = 1;
  expect(closeHole(t)).toBe(SNAKE_WORDS.short);
  expect(b.stock.grain).toBe(1);
  t.state.blds = t.state.blds.filter((other) => other !== b);
  t.rebuild();
  expect(snakeOf(t)).toBeUndefined();
  goTo(t, AUGUST, NEWS.at + 100);
  expect(whoStops(t)).toBeUndefined();
});

test('a save remembers her, and refuses a visit that cannot be', () => {
  const { t } = visited();
  goTo(t, AUGUST, NEWS.at + 100);
  closeHole(t);
  const again = loadTown(saveTown(t)).town!;
  expect(eventOf(again, 'snake')).toEqual(eventOf(t, 'snake')!);
  expect(sceneAt(again)).toBe(100);
  const broken = (change: object) => {
    const other = visited().t;
    Object.assign(eventOf(other, 'snake')!, change);
    return loadTown(saveTown(other)).town;
  };
  expect(broken({ taken: AUGUST + 1 })).toBeFalsy();
  expect(broken({ saved: 2 })).toBeFalsy();
  expect(broken({ taken: AUGUST, saved: 7 })).toBeFalsy();
  expect(broken({ bld: 0 })).toBeFalsy();
});

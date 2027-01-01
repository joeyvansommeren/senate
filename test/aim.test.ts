// An aim of one's own after the last rank, and the counts of a year that it shares with the sagas.
import { expect, test } from 'bun:test';
import { AIM_IDS, AIMS, type AimId, HARD_AIMS } from '../src/data/aims';
import { LOAD } from '../src/data/goods';
import { FREE_MAPS, VALLEY } from '../src/data/maps';
import { RANKS } from '../src/data/rank';
import { AIM_WORDS, GOAL_WORDS } from '../src/data/text/aims';
import { MONTH } from '../src/data/year';
import {
  aimGoals,
  aimGuide,
  aimNow,
  aimOwed,
  aimsPast,
  aimsToChoose,
  asksForAim,
  chooseAim,
  putAimAway,
  sawAim,
} from '../src/sim/aim';
import { today } from '../src/sim/calendar';
import { note } from '../src/sim/coins';
import {
  beginCounts,
  countNow,
  leftOverInYear,
  madeInYear,
  partnersThisYear,
  peopleInHomes,
} from '../src/sim/counts';
import { freeGuide } from '../src/sim/freePlay';
import { add as addGoods, countMade } from '../src/sim/goods';
import { rememberBought } from '../src/sim/resale';
import { loadTown, saveTown } from '../src/sim/save';
import { freePlayTools } from '../src/sim/story/tools';
import { newBuilding, Town } from '../src/sim/town';
import { payForLoad } from '../src/sim/traders';
import type { Good, Partner, Stock, Walker } from '../src/sim/types';
import { forgetChoice, hasOwnWork, noteChoice } from '../src/ui/choices';
import { add, raise, savedGodTown } from './god-town';
import { compareFuture } from './law';

const live = (t: Town, ticks: number) => {
  for (let i = 0; i < ticks; i++) t.step();
};
/** A town of the last rank, whose homes stay as they are. */
function top() {
  const made = savedGodTown();
  made.t.state.freePlay!.rankSeen = RANKS.length;
  return made;
}

// ---------- the six counts ----------
test('made in a year: what was bought does not count, also when it is older than the count', () => {
  const { t } = top();
  countMade(t, 'grain', 10 * LOAD);
  rememberBought(t, 'grain', 4 * LOAD);
  expect(t.state.freePlay!.counts).toBeUndefined();
  beginCounts(t);
  expect(madeInYear(t, 'grain')).toBe(6);
  countMade(t, 'grain', 3 * LOAD);
  rememberBought(t, 'grain', 3 * LOAD);
  expect(madeInYear(t, 'grain')).toBe(6);
  // A trip that failed brings the same loads back. They are no new ones.
  rememberBought(t, 'grain', 2 * LOAD, 0, 0);
  expect(madeInYear(t, 'grain')).toBe(6);
  // Both lists lose their oldest month on the same tick.
  for (let month = 0; month < 13; month++) {
    const before = madeInYear(t, 'grain');
    live(t, MONTH);
    expect(madeInYear(t, 'grain')).toBeLessThanOrEqual(before);
  }
  expect(madeInYear(t, 'grain')).toBe(0);
});

/** His cart is on its way home with this load. */
function cartOf(t: Town, partner: Partner, load: Stock, ordered?: { good: Good; units: number }) {
  const trip = { partner, year: today(t).year, stops: [], load, ...(ordered && { ordered }) };
  return { id: 999, job: 'merchant', bld: 0, trip } as unknown as Walker;
}
test('a partner counts when his load has left the town and is paid, and again from January on', () => {
  const { t } = top();
  const { trade } = t.state.freePlay!;
  // Promised to a cart that never came back with it. Nobody took anything.
  trade.done.pisae.sold.pottery = LOAD;
  const empty = cartOf(t, 'pisae', {});
  (empty.trip!.stops as object[]).push({ way: 'out', good: 'pottery', units: LOAD, place: 1 });
  t.state.walkers.push(empty);
  expect(partnersThisYear(t)).toBe(0);
  beginCounts(t);
  expect(partnersThisYear(t)).toBe(0);
  t.state.walkers.length = 0;
  payForLoad(t, cartOf(t, 'pisae', { pottery: LOAD - 1 }));
  expect(partnersThisYear(t)).toBe(0);
  payForLoad(t, cartOf(t, 'pisae', { cloth: 1 }));
  expect(partnersThisYear(t)).toBe(1);
  // What was ordered for the year stands outside the limits of trade, and he pays for it all the same.
  payForLoad(t, cartOf(t, 'cortona', { pottery: LOAD }, { good: 'pottery', units: LOAD }));
  expect(partnersThisYear(t)).toBe(2);
  while (today(t).month !== 1) live(t, MONTH);
  expect(partnersThisYear(t)).toBe(0);
  payForLoad(t, cartOf(t, 'cortona', { pottery: LOAD }));
  expect(partnersThisYear(t)).toBe(1);
});
test('before the count begins, the book of trade tells who took a load', () => {
  const { t } = top();
  t.state.freePlay!.trade.done.pisae.sold.pottery = LOAD;
  expect(partnersThisYear(t)).toBe(1);
  beginCounts(t);
  expect(partnersThisYear(t)).toBe(1);
});

test('coins left over come from the work of the town, and no loan or gift helps', () => {
  const { t } = top();
  const before = leftOverInYear(t);
  note(t, 'sold', 500);
  note(t, 'wages', -120);
  for (const kind of ['debt', 'rewards', 'forgiven'] as const) note(t, kind, 1000);
  expect(leftOverInYear(t) - before).toBe(380);
});

test('people by the quality of their homes', () => {
  const { t, homes } = top();
  const all = homes.length * 20;
  expect([1, 2].map((q) => peopleInHomes(t, q))).toEqual([all, 0]);
  Object.assign(homes[0], { q: 2, floors: 3 });
  expect([2, 3].map((q) => peopleInHomes(t, q))).toEqual([30, 0]);
});

/** A town with an open temple of Vulcan, on the first day of August. */
function august() {
  const { t } = top();
  const temple = raise(t, 'vulcan', { x: 20, y: 20 });
  t.state.freePlay!.gods = { rest: {} };
  beginCounts(t);
  while (today(t).month !== 8) live(t, MONTH);
  return { t, temple };
}
const give = (t: Town) => {
  t.state.freePlay!.gods!.last = { god: 'vulcan', month: t.month() };
};
test('a feast counts on its day, when the god had his offering before it', () => {
  const none = august().t;
  live(none, MONTH);
  expect(countNow(none, 'feast:vulcan')).toBe(0);
  const { t, temple } = august();
  live(t, 100);
  expect(countNow(t, 'feast:vulcan')).toBe(0);
  give(t);
  live(t, MONTH - 110);
  // Still in August: the people stand at the temple.
  expect(today(t).month).toBe(8);
  expect(countNow(t, 'feast:vulcan')).toBe(1);
  expect(countNow(t, 'feast:vulcan', t.month() + 1)).toBe(0);
  const again = loadTown(saveTown(t)).town!;
  for (const one of [t, again]) {
    // The feast was, whatever becomes of the temple.
    one.remove(20 * one.map.size + 20);
    live(one, MONTH);
    expect(countNow(one, 'feast:vulcan')).toBe(1);
  }
  expect(t.bld(temple.id)).toBeUndefined();
});
test('an offering after the feast waits for the feast of the next year', () => {
  const { t } = august();
  live(t, MONTH - 10);
  expect(today(t).month).toBe(8);
  give(t);
  const again = loadTown(saveTown(t)).town!;
  for (const one of [t, again]) {
    live(one, 2 * MONTH);
    expect(countNow(one, 'feast:vulcan')).toBe(0);
  }
  live(t, 10 * MONTH);
  expect(countNow(t, 'feast:vulcan')).toBe(1);
});

// ---------- the aim ----------
test('he asks once, after the card of the last rank, and never in a story or a smaller town', () => {
  const { t } = top();
  const before = saveTown(t);
  expect(asksForAim(t)).toBe(true);
  expect(aimsToChoose(t).length).toBeGreaterThanOrEqual(3);
  // The question alone writes nothing into the town.
  expect(saveTown(t)).toBe(before);
  t.state.freePlay!.rankSeen = 3;
  expect(asksForAim(t)).toBe(false);
  t.state.freePlay!.rankSeen = 4;
  putAimAway(t);
  expect(asksForAim(t)).toBe(false);
  expect(chooseAim(t, 'table')).toBe(true);
  for (const change of [{ rank: 3 }, { ruined: true }, { scenario: {} as never }]) {
    const other = top().t;
    Object.assign(other.state.freePlay!, change);
    expect(asksForAim(other)).toBe(false);
    expect(chooseAim(other, 'table')).toBe(false);
  }
  const small = new Town(VALLEY, 'freePlay');
  small.state.freePlay!.card = -1;
  live(small, MONTH);
  expect(small.state.freePlay!.aim).toBeUndefined();
  expect(small.state.freePlay!.counts).toBeUndefined();
});

test('each map offers at least three, and what does not fit is not there', () => {
  for (const map of FREE_MAPS) {
    const t = new Town(map, 'freePlay');
    Object.assign(t.state.freePlay!, { card: -1, rank: 4, rankSeen: 4 });
    const ids = aimsToChoose(t);
    expect(ids.length, map.key).toBeGreaterThanOrEqual(3);
  }
  const { t } = top();
  expect(aimsToChoose(t)).toContain('potters');
  // Three other gods live here, so Vulcan has no place.
  for (const [i, god] of (['jupiter', 'venus', 'diana'] as const).entries())
    raise(t, god, { x: 6 + 6 * i, y: 18 });
  expect(aimsToChoose(t)).not.toContain('potters');
});

test('what is very hard on a map never stands first there, however near it looks', () => {
  for (const map of FREE_MAPS) {
    const t = new Town(map, 'freePlay');
    Object.assign(t.state.freePlay!, { card: -1, rank: 4, rankSeen: 4 });
    // All people live well, so the good families look near. Nobody else has anything.
    t.state.blds.push(
      ...Array.from({ length: 30 }, (_, i) =>
        Object.assign(newBuilding(1000 + i, 'plot', 0, 0), { live: true, floors: 3, q: 3 }),
      ),
    );
    const ids = aimsToChoose(t);
    const hard = ids.filter((id) => HARD_AIMS[id]?.includes(map.key));
    expect(ids.slice(ids.length - hard.length).sort(), map.key).toEqual([...hard].sort());
    expect(hard).not.toContain(ids[0]);
    expect(ids.length - hard.length).toBeGreaterThanOrEqual(2);
  }
});

test('good months add up, and a bad one takes none away', () => {
  const { t, homes } = top();
  chooseAim(t, 'table');
  // The jug is full from the first day on, so only the months are missing.
  countMade(t, 'wine', 20 * LOAD);
  const { of, months } = AIMS.table[0];
  while (homes.length < of)
    homes.push(add(t, 'plot', 5 + 2 * (homes.length - 13), 31, { live: true, floors: 1, q: 1 }));
  const feed = (isGood: boolean) => {
    for (const home of homes)
      Object.assign(home, { meals: isGood ? ['bread', 'beans', 'fish'] : ['bread'], live: true, hungry: 0 });
  };
  const good: number[] = [];
  for (let month = 0; aimNow(t) && month < 40; month++) {
    for (let i = 0; i < MONTH; i++) {
      feed(month % 3 !== 2);
      t.step();
    }
    const [goal] = aimGoals(t);
    if (goal) good.push(goal.now);
  }
  expect(good.every((n, i) => !i || n === good[i - 1] || n === good[i - 1] + 1)).toBe(true);
  expect(Math.max(...good)).toBe(months! - 1);
  expect(aimsPast(t).map(({ id }) => id)).toEqual(['table']);
  // The last page comes once, and this aim is never offered again.
  expect(aimOwed(t)?.id).toBe('table');
  sawAim(t);
  expect(aimOwed(t)).toBeUndefined();
  expect(aimsToChoose(t)).not.toContain('table');
  expect(asksForAim(t)).toBe(false);
});

test('what is reached once stays reached', () => {
  const { t, homes } = top();
  chooseAim(t, 'families');
  while (homes.length < 20) homes.push(add(t, 'plot', 5 + 2 * (homes.length - 13), 31));
  for (const home of homes) Object.assign(home, { live: true, q: 3, floors: 3 });
  live(t, 300);
  const people = () => aimGoals(t).find(({ id }) => id === 'people:3')!;
  expect(people().state).toBe('done');
  for (const home of homes) home.q = 1;
  live(t, 300);
  expect(people()).toMatchObject({ state: 'done', now: 500, of: 500 });
  expect(aimGoals(t).find(({ id }) => id === 'greatHouses')!.state).toBe('open');
  putAimAway(t);
  expect(aimGoals(t)).toEqual([]);
});

test('each aim keeps what it has counted while another one has its turn', () => {
  const { t } = top();
  chooseAim(t, 'table');
  aimNow(t)!.held.threeFoods = 7;
  chooseAim(t, 'families');
  aimNow(t)!.done.push('people:3');
  expect(compareFuture(t, 40)).toBeUndefined();
  putAimAway(t);
  expect(aimNow(t)).toBeUndefined();
  expect(compareFuture(t, 40)).toBeUndefined();
  chooseAim(t, 'table');
  expect(aimGoals(t)[0].now).toBe(7);
  chooseAim(t, 'families');
  expect(aimGoals(t).find(({ id }) => id === 'people:3')!.state).toBe('done');
  const kept = t.state.freePlay!.aim!.kept!;
  expect(kept.map(({ id }) => id)).toEqual(['table']);
  // A broken one costs itself, and the others stay.
  const save = JSON.parse(saveTown(t));
  save.state.freePlay.aim.kept.push(null, { ...kept[0] }, { id: 'work', since: 0, done: ['x'], held: {} });
  expect(loadTown(JSON.stringify(save)).town!.state.freePlay!.aim).toEqual(t.state.freePlay!.aim);
});

test('a town with an aim is the same town after a save at any moment', () => {
  for (const id of AIM_IDS) {
    const { t } = top();
    raise(t, 'vulcan', { x: 20, y: 20 });
    if (!chooseAim(t, id)) continue;
    countMade(t, 'pottery', 30 * LOAD);
    rememberBought(t, 'pottery', 2 * LOAD);
    for (const wait of [1, 77, MONTH - 1, 700, 2 * MONTH + 13]) {
      live(t, wait);
      const other = compareFuture(t, MONTH + 9);
      if (other) throw new Error(`${id}: ${other.wrong}`);
    }
  }
}, 90000);

test('a broken aim in a save costs the aim, and never the town', () => {
  const { t } = top();
  chooseAim(t, 'table');
  t.state.freePlay!.aim!.past.push({ id: 'work', month: 0, seen: true });
  const text = saveTown(t);
  const open = (change: (book: Record<string, never>) => void) => {
    const save = JSON.parse(text);
    change(save.state.freePlay);
    const { town } = loadTown(JSON.stringify(save));
    expect(town).not.toBeNull();
    live(town!, 50);
    return town!.state.freePlay!;
  };
  const same = open(() => {});
  expect(same.aim).toEqual(t.state.freePlay!.aim);
  const bad: unknown[] = [null, 7, 'table', [], { past: 3 }, { past: [], now: { id: '<b>' } }];
  for (const aim of bad) expect(open((book) => Object.assign(book, { aim })).aim?.now).toBeUndefined();
  for (const now of [
    { id: 'table', since: -1 },
    { id: 'table', since: 0, done: ['x'], held: {} },
    { id: 'table', since: 0, done: [], held: { threeFoods: 99 } },
  ])
    expect(
      open((book) => Object.assign(book, { aim: { past: [{ id: 'work', month: 0 }], now } })).aim,
    ).toEqual({
      past: [{ id: 'work', month: 0 }],
      asked: true,
    });
  for (const counts of [null, 3, { bought: { gold: [] }, feasts: {} }, { bought: {}, feasts: { mars: 1 } }])
    expect(open((book) => Object.assign(book, { counts })).counts).toEqual({ bought: {}, feasts: {} });
});

// ---------- the words ----------
test('each goal has its words, and the guide only names tools that are there', () => {
  const words = (text: string) => text.split(/\s+/).length;
  for (const id of AIM_IDS) {
    const { name, say, end } = AIM_WORDS[id];
    expect(words(name)).toBeLessThanOrEqual(6);
    expect(words(end.title)).toBeLessThanOrEqual(6);
    for (const text of [say, end.say, end.thanks.line]) expect(words(text), text).toBeLessThanOrEqual(25);
    for (const { count, months } of AIMS[id]) {
      const goal = GOAL_WORDS[count]!;
      expect(words(goal.text)).toBeLessThanOrEqual(8);
      expect(words(goal.say), goal.say).toBeLessThanOrEqual(25);
      expect(words(goal.task), goal.task).toBeLessThanOrEqual(16);
      expect(!!goal.ready).toBe(!!months);
    }
  }
});

test('while months pass for one goal, the guide asks for the other one', () => {
  const { t, homes } = top();
  chooseAim(t, 'table');
  while (homes.length < AIMS.table[0].of) homes.push(add(t, 'plot', 5 + 2 * homes.length, 31));
  const eat = (meals: Good[]) => {
    for (const home of homes) Object.assign(home, { meals, live: true, floors: 1, q: 1 });
  };
  eat(['bread', 'beans', 'fish']);
  expect(aimGuide(t)?.id).toBe('aim-made:wine');
  eat(['bread']);
  expect(aimGuide(t)?.id).toBe('aim-threeFoods');
  countMade(t, 'wine', 20 * LOAD);
  live(t, 220);
  eat(['bread', 'beans', 'fish']);
  // Nothing is left to do but to keep it so.
  expect(aimGuide(t)).toMatchObject({ id: 'aim-threeFoods', task: GOAL_WORDS.threeFoods!.ready });
});

test('with an aim the guide has a task again, and hunger still goes first', () => {
  for (const id of AIM_IDS) {
    const { t, homes } = top();
    if (!chooseAim(t, id as AimId)) continue;
    for (const home of homes) Object.assign(home, { q: 2, got: { ...home.got, food: 3 } });
    for (const b of t.state.blds) b.stock = {};
    const fed = add(t, 'granary', 10, 25);
    const tasks = AIMS[id].map(({ count }) => `aim-${count}`);
    expect(freeGuide(t)?.id.startsWith('aim-')).toBe(false);
    addGoods(fed, 'grain', 30 * LOAD);
    countMade(t, 'grain', 30 * LOAD);
    const step = freeGuide(t);
    if (step && !step.id.startsWith('aim-')) continue;
    expect(tasks).toContain(step!.id);
    if (step!.tool) expect(freePlayTools(t)).toContain(step!.tool as never);
  }
});

// ---------- two windows ----------
test('an aim that was chosen here is work of this window, until it is saved', () => {
  const { t } = top();
  const month = t.month();
  t.clearUndo();
  expect(hasOwnWork(t, month)).toBe(false);
  for (const change of [() => chooseAim(t, 'table'), () => putAimAway(t)]) {
    change();
    noteChoice(t);
    t.clearUndo();
    expect(hasOwnWork(t, month)).toBe(true);
    forgetChoice(t);
    expect(hasOwnWork(t, month)).toBe(false);
  }
  live(t, MONTH);
  expect(hasOwnWork(t, month)).toBe(true);
});

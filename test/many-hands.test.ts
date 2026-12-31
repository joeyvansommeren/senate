// Twice the hands at a great work: half the time for the same wages, only people who have nothing else to do, and the goods that
// are late. The switch is off in the game, so these tests turn it on.
import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { FREE_MAPS, VALLEY } from '../src/data/maps';
import { WAGE } from '../src/data/rules';
import { WORKS } from '../src/data/works';
import { MONTH } from '../src/data/year';
import { xyOf } from '../src/sim/ground';
import { lateGoods, secondCrewAt, secondHands } from '../src/sim/manyHands';
import { loadTown, saveTown } from '../src/sim/save';
import { spotFor } from '../src/sim/spots';
import { countWorkers, filledJobs, paidHands } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import type { Bld, Kind, State } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { compareFuture, TownLaw } from './law';
import { LAWS } from './laws';
import { Steward, TRADES } from './players/steward';
import { playWith } from './switches';

playWith({ manyHands: true });

const [ALTAR, PLATFORM] = WORKS.temple;
/** A street with homes and a temple that has begun its first stage. */
function building(homes = 8) {
  const t = new Town(VALLEY, 'freePlay');
  const dir = VALLEY.start[1] - VALLEY.start[0];
  const near = (n: number) => VALLEY.gate + dir * n;
  t.state.freePlay!.card = -1;
  t.pave(Array.from({ length: 24 }, (_, i) => near(i)));
  t.state.money = 20000;
  const put = (kind: Kind, at: number) => {
    const b = t.place(kind, ...xyOf(t, spotFor(t, kind, near(at))!.tile))!;
    b.site = 0;
    return b;
  };
  for (let i = 0; i < homes; i++)
    Object.assign(put('plot', 4 + i), { live: true, floors: 2, q: 1, hungry: -99 });
  const temple = put('temple', 16);
  t.rebuild();
  expect(t.startStage(temple.id)).toBe('');
  return { t, temple, put };
}
const twin = (t: Town) => new Town(t.map, structuredClone(t.state) as State);
/** Ticks until this stage is done. */
function ticksOf(t: Town, id: number) {
  const { done } = t.bld(id)!.work!;
  let ticks = 0;
  while (t.bld(id)!.work!.done === done && ticks < 9 * MONTH) {
    t.step();
    ticks++;
  }
  return ticks;
}

test('twice the hands take half the time, and the same wages in all', () => {
  const { t, temple } = building();
  expect(secondCrewAt(t, temple)).toEqual({ hands: ALTAR.hands, short: 0 });
  const hands = t.state.freePlay!.pay.hands;
  const alone = twin(t);
  t.doubleHands(temple.id, true);
  expect(temple.work!.second).toBe(true);
  expect(t.state.freePlay!.pay.hands).toBe(hands + ALTAR.hands);
  expect(secondHands(t)).toBe(ALTAR.hands);
  const [fast, slow] = [ticksOf(t, temple.id), ticksOf(alone, temple.id)];
  expect(slow).toBe(ALTAR.months * MONTH);
  expect(fast).toBe(slow / 2);
  // It holds for the next stage, and nobody waits there before its goods do.
  expect(temple.work).toMatchObject({ done: 1, double: true, running: false });
  expect(temple.work!.second).toBeUndefined();
  expect(secondHands(t)).toBe(0);
  expect(WAGE * ALTAR.hands * 2 * fast).toBe(WAGE * ALTAR.hands * slow);
});

test('it takes only people who have nothing to do, and gives them back at once', () => {
  const { t, temple, put } = building();
  t.doubleHands(temple.id, true);
  const spare = () => countWorkers(t) - filledJobs(t);
  expect(spare()).toBeGreaterThanOrEqual(ALTAR.hands);
  // New workplaces take everybody. None of them waits for the second crew.
  const places: Bld[] = [];
  while (spare() >= ALTAR.hands && places.length < 9) {
    places.push(put('watch', 2 + places.length));
    t.rebuild();
  }
  expect(places.at(-1)!.staffed).toBe(true);
  expect(temple.work!.second).toBeUndefined();
  expect(temple.staffed).toBe(true);
  expect(temple.work!.double).toBe(true);
  expect(secondCrewAt(t, temple)!.short).toBeGreaterThan(0);
  // One of them stops, and the second crew comes back by itself.
  t.pause(places[0].id, true);
  expect(temple.work!.second).toBe(true);
  t.pause(temple.id, true);
  expect(temple.work!.second).toBeUndefined();
});

test('Undo takes it back, a save keeps it, and a save with impossible crews is refused', () => {
  const { t, temple } = building();
  t.doubleHands(temple.id, true);
  const whole = (change: (b: Bld) => void = () => {}) => {
    const state = structuredClone(t.state) as State;
    change(state.blds.find(({ id }) => id === temple.id)!);
    return isWhole(state, t.map);
  };
  expect(whole()).toBe(true);
  const again = loadTown(saveTown(t)).town!;
  expect(again.bld(temple.id)!.work).toEqual(temple.work!);
  expect(whole((b) => Object.assign(b.work!, { double: undefined }))).toBe(false);
  expect(whole((b) => Object.assign(b.work!, { running: false, ticksLeft: 0 }))).toBe(false);
  expect(whole((b) => Object.assign(b.work!, { came: { clay: 0 } }))).toBe(false);
  expect(whole((b) => Object.assign(b.work!, { double: 2 }))).toBe(false);
  t.undo();
  expect(temple.work!.double).toBeUndefined();
  expect(temple.work!.second).toBeUndefined();
  expect(t.state.freePlay!.pay.hands).toBe(paidHands(t));
});

test('the panel says only what is sure: what is on the way, that the town has none, and when the last cart came', () => {
  const { t, temple, put } = building();
  ticksOf(t, temple.id);
  expect(t.startStage(temple.id)).toBe('');
  expect(lateGoods(t, temple)).toEqual([{ good: 'clay', coming: 0, isNowhere: true }]);
  const store = put('store', 2);
  store.stock.clay = 2 * LOAD;
  // A store that is shut, or that no street reaches, has some all the same. Then the panel does not say why it stays there.
  for (const change of [{ paused: true }, { staffed: false }, { site: 5 }]) {
    const before = { ...store };
    Object.assign(store, change);
    expect(lateGoods(t, temple)).toEqual([{ good: 'clay', coming: 0 }]);
    Object.assign(store, { paused: before.paused, staffed: before.staffed, site: before.site });
  }
  t.rebuild();
  const seen = new Set<string>();
  for (let i = 0; i < 2 * MONTH && !temple.work!.came?.clay; i++) {
    t.step();
    const [late] = lateGoods(t, temple);
    if (late?.goesTo) seen.add(`to the ${late.goesTo}`);
    if (late?.coming) seen.add('on the way');
  }
  expect([...seen]).toEqual(['to the store', 'on the way']);
  expect(lateGoods(t, temple)[0]).toMatchObject({ good: 'clay', came: t.month() });
  expect(isWhole(structuredClone(t.state) as State, t.map)).toBe(true);
});

test('a town that was played for a while without second crews always opens again', () => {
  const { t, temple } = building();
  t.doubleHands(temple.id, true);
  ticksOf(t, temple.id);
  t.startStage(temple.id);
  const [good] = Object.keys(PLATFORM.goods);
  const opens = (change: (b: Bld) => void) => {
    const save = JSON.parse(saveTown(t));
    change(save.state.blds.find(({ id }: Bld) => id === temple.id));
    const { town } = loadTown(JSON.stringify(save));
    expect(town).not.toBeNull();
    return town!.bld(temple.id)!.work!;
  };
  // The other version knows none of these three, so it carries them past the end of a stage, and into the next one.
  const left = { double: true, second: true, came: { [good]: 0 } };
  const ended = opens((b) =>
    Object.assign(b.work!, left, { done: 2, running: false, ticksLeft: 0, got: {} }),
  );
  expect(ended).toMatchObject({ done: 2, double: true });
  expect(ended.second).toBeUndefined();
  expect(ended.came).toBeUndefined();
  const next = opens((b) => Object.assign(b.work!, left, { got: {} }));
  expect(next.second).toBeUndefined();
  expect(next.came).toEqual({ [good]: 0 });
  const finished = { done: WORKS.temple.length, running: false, ticksLeft: 0, got: {}, name: 'you' };
  expect(opens((b) => Object.assign(b.work!, left, finished)).double).toBeUndefined();
  expect(
    opens((b) => Object.assign(b.work!, { double: 2, second: 'yes', came: { gold: -1 } })).double,
  ).toBeUndefined();
});

for (const map of FREE_MAPS)
  test(`${map.key}: a played town keeps all laws with two crews, and a saved one goes on the same`, () => {
    const player = new Steward(map, TRADES.mixed);
    const { t } = player;
    let law = new TownLaw(t, LAWS);
    let seen = 0;
    for (let i = 1; t.month() < 9 * 12; i++) {
      if (t.state.tick % player.ways.pause === 0) player.act();
      if (i % 700 === 0)
        for (const b of t.state.blds) if (b.work && !b.work.double) t.doubleHands(b.id, true);
      // The laws look after the player and after the tick, so that they know which of the two did what.
      const wrong = law.check();
      t.step();
      t.news.length = 0;
      if (secondHands(t)) seen++;
      wrong.push(...law.check(i % (4 * MONTH) === 400));
      if (wrong.length) throw Error(`tick ${t.state.tick}: ${wrong.join('\n')}`);
      // A town with a second crew goes on the same after it was opened, also when that crew goes home.
      if (seen !== 300) continue;
      expect(compareFuture(t, MONTH)?.wrong).toBeUndefined();
      law = new TownLaw(t, LAWS);
      seen++;
    }
    if (map !== FREE_MAPS[1]) expect(seen).toBeGreaterThan(300);
  }, 120_000);

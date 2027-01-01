// Temples in a save: a town goes on exactly where it was, an old town stays as it was, and what makes no sense goes.
import { expect, test } from 'bun:test';
import { BEDS } from '../src/data/bigTown';
import { GOD_IDS, GODS, type God, OFFERING } from '../src/data/gods';
import { LOAD } from '../src/data/goods';
import { LENDS } from '../src/data/lenders';
import { VALLEY } from '../src/data/maps';
import { PRICES } from '../src/data/prices';
import { OFFER_WORDS } from '../src/data/text/gods';
import { MONTH } from '../src/data/year';
import { godBeauty, godShare, godTemples } from '../src/sim/gods';
import { tileAt } from '../src/sim/ground';
import { offeringProblem } from '../src/sim/offerings';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { mostLoads } from '../src/sim/trade';
import type { Bld, GodBook, State } from '../src/sim/types';
import { add, raise, savedGodTown } from './god-town';
import { compareFuture, TownLaw } from './law';
import { LAWS } from './laws';
import { playFree } from './players/free';
import { put, runFed } from './small-valley';
import { during, OLD_MONEY, playWith } from './switches';

playWith({ gods: true });

/** The text of the town after somebody changed something in it. */
function changed(t: Town, change: (state: State) => void) {
  const save = JSON.parse(saveTown(t));
  change(save.state);
  return loadTown(JSON.stringify(save));
}

test('a town without such a temple is the same with and without the rule, tick by tick', () => {
  const play = (gods: boolean) =>
    during({ gods }, () => {
      const t = new Town(VALLEY, 'freePlay');
      const states: string[] = [];
      for (let month = 0; month < 18; month++) {
        playFree(t, 1, 1);
        states.push(String(Bun.hash(saveTown(t))));
      }
      expect(t.state.freePlay!.gods).toBeUndefined();
      return states;
    });
  expect(play(true)).toEqual(play(false));
});

/** Lets a town live and asks all laws after each tick. */
function lawful(t: Town, homes: Bld[], months: number, then: () => void = () => {}) {
  const law = new TownLaw(t, LAWS);
  for (let i = 0; i < months * MONTH; i++) {
    if (i % MONTH === 0) for (const b of homes) b.got.food = 3;
    t.step();
    const wrong = law.check(i % 200 === 0);
    then();
    wrong.push(...law.check());
    if (wrong.length) throw new Error(`tick ${t.state.tick}: ${wrong.join('\n')}`);
  }
}
const Y = 25;

test('a temple is whole in a save at every stage, and the town goes on the same', () => {
  const { t, homes } = savedGodTown();
  add(t, 'store', 26, Y, { stock: { wood: 160, clay: 160, pottery: 60 } });
  add(t, 'kiln', 5, Y);
  const b = put(t, 'vulcan', 14, Y);
  // The kilns would burn what the builders need.
  for (const one of t.state.blds) if (one.kind === 'kiln' || one.kind === 'family') t.pause(one.id, true);
  const stages = new Set<string>();
  lawful(t, homes, 12, () => {
    if (!b.site && !b.work!.running) t.startStage(b.id);
    const now = `${b.work!.done} ${b.work!.running}`;
    if (stages.has(now)) return;
    stages.add(now);
    const { town } = loadTown(saveTown(t));
    expect(town?.bld(b.id)).toEqual(b);
  });
  expect(stages.size).toBe(6);
  expect(b.work!.done).toBe(4);
  expect(compareFuture(t, 2 * MONTH)).toBeUndefined();
});

test('all powers together keep every law, and a saved town goes on as the other one', () => {
  for (const gods of [
    ['vulcan', 'diana', 'minerva'],
    ['hercules', 'portunus', 'mercury'],
    ['jupiter', 'venus'],
  ] as const) {
    const { t, homes } = savedGodTown();
    add(t, 'store', 26, Y, { stock: { clay: 160, wood: 160, wool: 100, pottery: 100 } });
    add(t, 'granary', 29, Y, { stock: { grain: 400 } });
    add(t, 'kiln', 5, Y);
    add(t, 'weaver', 8, Y);
    t.setTrade('pisae', 'pottery', { kind: 'sell', loads: 0 });
    t.setTrade('pisae', 'grain', { kind: 'buy', loads: 25 });
    for (const [i, god] of gods.entries()) raise(t, god, { x: 11 + 6 * i, y: 24 - GODS[god].size });
    lawful(t, homes, 14);
    expect(compareFuture(t, 4 * MONTH)).toBeUndefined();
  }
}, 60000);

test('a load more than the year allows is whole only after an offering to Mercury', () => {
  const check = (t: Town, times: number) => {
    const most = mostLoads(t, 'pisae', 'pottery', 'sell') + BEDS.loads;
    const opens = (god?: God) =>
      !!changed(t, ({ freePlay }) => {
        freePlay!.trade.done.pisae.sold.pottery = Math.floor((most + OFFERING.sales.each) * times * LOAD);
        if (god) freePlay!.gods = { rest: {}, last: { god, month: 0 } };
      }).town;
    expect([opens(), opens('minerva'), opens('mercury')]).toEqual([false, false, true]);
  };
  during(OLD_MONEY, () => check(savedGodTown().t, 1));
  // Where prices move he takes more, at a low price, and Mercury adds his load to that.
  check(savedGodTown().t, PRICES.takes * LENDS.needs);
});

test('a strange favour or rest is dropped, and the town stays', () => {
  const { t } = savedGodTown();
  raise(t, 'venus', { y: 20 });
  const bookAfter = (gods: unknown) => {
    const { town } = changed(t, (state) => {
      state.freePlay!.gods = gods as GodBook;
    });
    return town!.state.freePlay!.gods;
  };
  expect(bookAfter({ rest: { cloth: 40, gold: 3, wine: -1, oil: 100, bread: 0.5 } })).toEqual({
    rest: { cloth: 40 },
  });
  expect(bookAfter({ rest: {}, favour: { god: 'mars', since: 0, until: 12 } })).toEqual({ rest: {} });
  expect(bookAfter({ rest: {}, favour: { god: 'venus', since: 0, until: 99 } })).toEqual({ rest: {} });
  expect(bookAfter({ last: { god: 'venus', month: 5000 } })).toEqual({ rest: {} });
  const good = { rest: {}, favour: { god: 'venus', since: 0, until: 12 }, last: { god: 'venus', month: 0 } };
  expect(bookAfter(good)).toEqual(good as GodBook);
  expect(bookAfter('all')).toBeUndefined();
});

test('two temples of one god, or too many, never close a town: the oldest ones work', () => {
  const { t } = savedGodTown(3);
  const first = raise(t, 'vulcan', { x: 10, y: Y });
  const second = raise(t, 'vulcan', { x: 14, y: Y });
  const mercury = raise(t, 'mercury', { x: 18, y: Y });
  const hercules = raise(t, 'hercules', { x: 26, y: Y });
  const { town } = loadTown(saveTown(t));
  expect(town).not.toBeNull();
  expect(town!.state.blds.filter(({ kind }) => GOD_IDS.includes(kind as never))).toHaveLength(4);
  // Two places at this rank. What stands beyond them gives no power, no beauty and takes no offering.
  expect(godTemples(town!).map(({ id }) => id)).toEqual([first.id, mercury.id]);
  expect((['vulcan', 'mercury', 'hercules'] as const).map((god) => godShare(town!, god))).toEqual([1, 1, 0]);
  for (const { id } of [second, hercules])
    expect(offeringProblem(town!, town!.bld(id)!)).toBe(OFFER_WORDS.shut);
  const tile = tileAt(town!, hercules.x, hercules.y + 2);
  const withAll = godBeauty(town!, tile);
  town!.remove(tileAt(town!, hercules.x, hercules.y));
  expect(godBeauty(town!, tile)).toBe(withAll);
  runFed(town!, [], 0.1);
});

test('a temple without its own book, or with one that belongs to nobody, is a damaged town', () => {
  const { t } = savedGodTown();
  raise(t, 'venus', { y: 20 });
  const temple = (state: State) => state.blds.find(({ kind }) => kind === 'venus')!;
  expect(changed(t, () => {}).town).not.toBeNull();
  expect(changed(t, (state) => delete temple(state).god).town).toBeNull();
  expect(changed(t, (state) => delete temple(state).god!.opened).town).toBeNull();
  expect(
    changed(t, (state) => {
      state.blds[0].god = { whole: true };
    }).town,
  ).toBeNull();
});

// What a building or a ship of the water is worth to many towns at once. It prints the middle, the quarters and the ends.
//   bun tools/worth.ts port 900 0,1,2,3 2,3,4 0,1,2,3 [loads a year for sale]
//   bun tools/worth.ts port+barge 900 1 3 0,1 30 port      the same for a ship, against a town that has the port already
//   bun tools/worth.ts port+lighthouse 900 1 3 0,1 30 port  a great work, all stages too. The light burns for the ships
// The steward plays each town (maps, trades and starts by number) until it has so many people. Then it is copied, and both copies live
// three years without a player. One has the new thing, all stages of it, at once and without its price. "loads for sale" is what its
// people make for merchants in a year. Without it half of the idle hands do that, and with 0 the town has nothing to sell.

import { sizeOf } from '../src/data/footprint';
import { GOOD_DEFS, LOAD } from '../src/data/goods';
import { isGreat } from '../src/data/greatWorks';
import { HULL_KINDS, type HullKind } from '../src/data/hulls';
import { FREE_MAPS } from '../src/data/maps';
import { isPostKind } from '../src/data/posts';
import { partnersOf } from '../src/data/trade';
import { MONTH, SCHEDULE } from '../src/data/year';
import { countMade, countUsed, onTheWay, stockOf } from '../src/sim/goods';
import { doorsOf, gapTo, placeProblem, tilesBetween, tilesIn } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { giveBack } from '../src/sim/places';
import { postStageDone } from '../src/sim/posts';
import { countWorkers, filledJobs } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import { keptAtHome, ownGoods, setTrade } from '../src/sim/trade';
import type { Bld, Good, Kind, MapDef, State } from '../src/sim/types';
import { stagesOf } from '../src/sim/works';
import { middleOf, varied } from '../test/players/starts';
import { Steward, TRADES } from '../test/players/steward';

const [what = 'port', size = '900', maps = '1', trades = '3', starts = '0', forSale, against = ''] =
  process.argv.slice(2);
const YEARS = 3;
const FOR_SALE: Good[] = ['pottery', 'cloth', 'wool'];
/** Months of one hand for a load, clay and wood counted in. */
const HANDS_A_LOAD = 27;
const INCOME = ['taxes', 'sold', 'gold', 'rewards', 'wages', 'upkeep', 'bought'] as const;
/** What is asked of the works that are measured here. */
const ANSWERS: Partial<Record<Kind, string>> = { lighthouse: 'ships' };
const numbers = (list: string) => list.split(',').map(Number);

/** The town on the day that it has so many people, or nothing if it never does. */
function grown(map: MapDef, trade: (typeof TRADES)[keyof typeof TRADES], start: number): State | undefined {
  const player = new Steward(map, trade);
  const { t } = player;
  varied(t, start);
  for (let i = 1; i < 130 * MONTH; i++) {
    if ((i - 1) % player.ways.pause === 0) player.act();
    t.step();
    t.news.length = 0;
    if (i % MONTH === 0 && countPeople(t) >= Number(size)) return t.state;
  }
}

type Spot = [x: number, y: number];
/** A player puts it where the carts have the shortest way: a port beside the nearest store, all else in the middle of the homes. */
function spotsFor(t: Town, kind: Kind): Spot[] {
  const homes = t.state.blds.filter((b) => b.live);
  const middle = [
    homes.reduce((sum, b) => sum + b.x, 0) / homes.length,
    homes.reduce((sum, b) => sum + b.y, 0) / homes.length,
  ];
  const all = Array.from(
    { length: t.map.size ** 2 },
    (_, i): Spot => [i % t.map.size, Math.floor(i / t.map.size)],
  )
    .filter(([x, y]) => [undefined, 'street'].includes(placeProblem(t, kind, x, y)))
    .sort((a, b) => far(a) - far(b));
  function far([x, y]: Spot) {
    return Math.hypot(x - middle[0], y - middle[1]);
  }
  if (kind !== 'port') return all;
  const ways = all
    .filter((_, i) => i % Math.max(1, Math.floor(all.length / 16)) === 0)
    .map((spot) => {
      const copy = new Town(t.map, structuredClone(t.state));
      const port = build(copy, kind, [spot]);
      const steps = copy
        .listOf('store', ['store'])
        .map((store) =>
          port ? tilesBetween(copy, doorsOf(copy, store), doorsOf(copy, port), true) : Infinity,
        );
      return { spot, steps: Math.min(...steps) };
    });
  return ways.sort((a, b) => a.steps - b.steps).map(({ spot }) => spot);
}
function build(t: Town, kind: Kind, spots = spotsFor(t, kind)): Bld | undefined {
  const { money } = t.state;
  t.state.money += 100000;
  for (const [x, y] of spots) {
    const gap = placeProblem(t, kind, x, y) ? gapTo(t, new Set(tilesIn(t, x, y, sizeOf({ kind })))) : [];
    if (!gap) continue;
    t.pave(gap);
    const b = t.place(kind, x, y);
    if (!b) continue;
    b.site = 0;
    if (isPostKind(kind)) {
      while (b.work!.done < stagesOf(t, b).length) {
        b.work!.done++;
        postStageDone(t, b);
      }
      if (kind === 'gateInn') b.work!.answer = 'theirs';
    }
    if (isGreat(kind)) Object.assign(b.work!, { done: stagesOf(t, b).length, answer: ANSWERS[kind] });
    t.state.money = money;
    t.rebuild();
    return b;
  }
  t.state.money = money;
}

/** What lies in the town, at the usual price. Else a town that buys food for next year would look poor. */
const worthOf = (t: Town) =>
  t.rules.goods.reduce((sum, good) => {
    const { sells, costs = 0 } = GOOD_DEFS[good];
    return sum + ((stockOf(t, good) + onTheWay(t, good)) * (sells ?? costs)) / LOAD;
  }, 0);

/** Coins a year, wages paid. Undefined if there is no place for one of these. */
function yearly(map: MapDef, state: State, things: string[]): number | undefined {
  const t = new Town(map, structuredClone(state));
  for (const thing of things) {
    if ((HULL_KINDS as readonly string[]).includes(thing)) {
      const home = t.listOf('homes of ships', ['port', 'quay'])[0] ?? build(t, 'quay');
      if (!home) return;
      t.state.freePlay!.ships = [
        { id: t.state.next++, kind: thing as HullKind, since: t.month(), home: home.id },
      ];
    } else if (!build(t, thing as Kind)) return;
  }
  const isSelling = Number(forSale) !== 0 || forSale === undefined;
  if (isSelling) {
    for (const partner of partnersOf(t.map))
      for (const good of new Set<Good>([...ownGoods(t), ...FOR_SALE, 'iron', 'sauce', 'salt']))
        setTrade(t, partner, good, { kind: 'sell', loads: 2 });
    for (const store of [build(t, 'store'), build(t, 'store')])
      if (store)
        store.orders = Object.fromEntries(FOR_SALE.map((good) => [good, { kind: 'takes', loads: 8 }]));
  }
  t.rebuild();
  let coins = -worthOf(t);
  const rest: Partial<Record<Good, number>> = {};
  for (let i = 0; i < YEARS * 12 * MONTH; i++) {
    t.step();
    t.news.length = 0;
    if (t.state.tick % MONTH !== SCHEDULE.taxes) continue;
    if (isSelling) coins -= makeForSale(t, rest);
    coins += INCOME.reduce((sum, kind) => sum + (t.state.coins?.[kind]?.at(-2) ?? 0), 0);
  }
  return (coins + worthOf(t)) / YEARS;
}
/** The work of a month for merchants. Gives its wages. Nobody goes on while the stores are full of it. */
function makeForSale(t: Town, rest: Partial<Record<Good, number>>): number {
  const hands =
    forSale === undefined
      ? Math.max(0, countWorkers(t) - filledJobs(t)) / 2
      : (Number(forSale) * HANDS_A_LOAD) / 12;
  const spare = (good: Good) => stockOf(t, good) - keptAtHome(t, good);
  const [good] = [...FOR_SALE].sort((a, b) => spare(a) - spare(b));
  if (spare(good) > 6 * LOAD) return 0;
  const all = (rest[good] ?? 0) + (hands * LOAD) / HANDS_A_LOAD;
  const units = Math.floor(all);
  rest[good] = all - units;
  countMade(t, good, units);
  const left = giveBack(t, good, units);
  if (left) countUsed(t, good, left);
  t.state.money -= hands;
  return hands;
}

const gains = new Map<string, number[]>();
for (const map of numbers(maps).map((i) => FREE_MAPS[i]))
  for (const trade of numbers(trades).map((i) => Object.values(TRADES)[i]))
    for (const start of numbers(starts)) {
      const state = grown(map, trade, start);
      const had = against.split('+').filter(Boolean);
      const without = state && yearly(map, state, had);
      const built = state && yearly(map, state, what.split('+'));
      if (without === undefined || built === undefined) continue;
      for (const key of [map.key, 'all'])
        gains.set(key, [...(gains.get(key) ?? []), Math.round(built - without)]);
    }
for (const [key, list] of gains) {
  const sorted = [...list].sort((a, b) => a - b);
  const at = (part: number) => sorted[Math.min(sorted.length - 1, Math.floor(part * sorted.length))];
  console.log(
    `${what} ${size} ${key}: ${list.length} towns, middle ${middleOf(list)}, half of them ${at(0.25)} to ${at(0.75)}, all ${sorted[0]} to ${sorted.at(-1)}`,
  );
}

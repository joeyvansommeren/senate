// What the player can check without opening a save. Compare changes, not totals since the town began:
// seed towns already own goods, and both books forget their oldest month on tax day.

import { EPISODES } from '../src/data/episodes';
import { ALL_GOODS, GOOD_DEFS, isBlock, LOAD, ROOM } from '../src/data/goods';
import { ON_FOOT } from '../src/data/land';
import { BLOCK_WORK, PIT } from '../src/data/rockFields';
import { PAVABLE } from '../src/data/terrain';
import { partnersOf } from '../src/data/trade';
import { MONTH, SCHEDULE } from '../src/data/year';
import { COIN_KINDS } from '../src/sim/coins';
import { admitsCarts, crossingAt, isOpenCrossing, streetStep } from '../src/sim/crossingLine';
import { isOnRaft } from '../src/sim/crossingTraffic';
import { errandOf } from '../src/sim/errands';
import { isStaked } from '../src/sim/greatWorks';
import { hasOrders, keepersOf } from '../src/sim/stores';
import type { Town } from '../src/sim/town';
import type { Good, Job, State, Stock, Walker } from '../src/sim/types';
import { canSail } from '../src/sim/ways';

const monthOfBook = (tick: number) => Math.floor((tick - SCHEDULE.taxes) / MONTH);

/** The last column may change before it slides left, e.g. a fire on tick 0 and taxes on tick 1.
 * The earlier columns that remain in view must be identical. Stone and a new kind of coin may have no row yet. */
function entries(before: number[] | undefined, now: number[] | undefined, turns: number) {
  const first = 11 - turns;
  for (let i = 0; i < first; i++)
    if ((now?.[i] ?? 0) !== (before?.[i + turns] ?? 0)) throw Error('A closed month changed');
  let change = -(before?.[11] ?? 0);
  if (now) for (let i = first; i < 12; i++) change += now[i];
  return change;
}

function balance(what: string, change: number, recorded: number) {
  if (!(Math.abs(change - recorded) < 1e-6))
    throw Error(`${what} changed by ${change}, the book explains ${recorded}`);
}

/** Food in a pantry and materials already built in are used. The trader owns incoming goods until
 * unloading, but outgoing goods belong to the town until he pays at the gate. His picture may show only one load. */
function inventory(s: Pick<State, 'blds' | 'walkers'>) {
  const total: Stock = {};
  function add(stock: Stock) {
    for (const key in stock) {
      const good = key as Good;
      total[good] = (total[good] ?? 0) + stock[good]!;
    }
  }
  for (const b of s.blds) add(b.stock);
  for (const w of s.walkers) {
    if (w.trip) add(w.trip.load);
    else if (w.carry && w.units && !(w.job === 'merchant' && GOOD_DEFS[w.carry].family))
      total[w.carry] = (total[w.carry] ?? 0) + w.units;
  }
  return total;
}

const cut = (s: State) => Object.values(s.freePlay?.cut ?? {}).reduce((sum, loads) => sum + loads, 0);

/** Blocks that came out of the land and are not loads yet: beside the pit, on the cart, under the chisel. */
function blocksOf(s: State) {
  let blocks = s.freePlay!.pit!.blocks?.length ?? 0;
  for (const { dig } of s.blds)
    if (dig) blocks += Number(dig.loose !== undefined) + Number(!!dig.cart) + Number(dig.block !== undefined);
  return blocks;
}
const HALF = BLOCK_WORK / PIT.loads;
/** Loads that were already made of the blocks in the yards. */
const dressed = (s: State) => s.blds.reduce((sum, { dig }) => sum + Math.floor((dig?.block ?? 0) / HALF), 0);
/** Every load of stone comes from one floor of one tile, the land forgets no floor, and no block appears twice. */
function checkPit(before: State, now: State, action: string, made: number) {
  const [old, pit] = [before.freePlay!.pit, now.freePlay!.pit];
  if (!old !== !pit) throw Error('A town changed the rule of its quarry');
  if (!old || !pit) return;
  const isTime = action.startsWith('time ');
  if (!isTime) balance('Stone cut', 0, made);
  let floors = 0;
  for (const tile of new Set([...Object.keys(old.floors), ...Object.keys(pit.floors)])) {
    const [was, is] = [old.floors[Number(tile)], pit.floors[Number(tile)]];
    if (is === undefined || (was !== undefined && is < was))
      throw Error(`Pit ${tile}: ${was} floors, now ${is}`);
    if (!isTime && was !== is) throw Error(`${action} cut the rock at ${tile}`);
    floors += is - (was ?? 0);
  }
  const loads = PIT.loads * (floors - blocksOf(now) + blocksOf(before)) + dressed(now) - dressed(before);
  if (isTime) {
    // The rest are blocks that a partner brought: whole ones, and never more than one a month from each. The law of the pit counts
    // each of them: see PIT_BOOKS.
    const bought = (made - loads * LOAD) / LOAD;
    const most = 2 * (Math.ceil((now.tick - before.tick) / MONTH) + 1);
    const buys = [before, now].some(
      ({ freePlay, walkers }) =>
        Object.values(freePlay!.trade.orders).some(({ stone, marble }) =>
          [stone, marble].some((o) => o?.kind === 'buy'),
        ) || walkers.some(({ trip }) => trip?.stops.some(({ good, way }) => way === 'in' && isBlock(good))),
    );
    if (!Number.isInteger(bought) || bought < 0 || bought > (buys ? most : 0))
      balance('Stone from the pit', loads * LOAD, made);
  }
  // Only the block under the chisel can go with its yard, and only Undo brings it back.
  else if (action !== 'undo' && loads < 0)
    throw Error(`${action}: ${blocksOf(before)} blocks, now ${blocksOf(now)}`);
}

function checkBooks(before: State, now: State, action: string) {
  const turns = monthOfBook(now.tick) - monthOfBook(before.tick);
  if (turns < 0 || turns >= 12) throw Error('Time step outside the twelve months in the book');
  let coins = 0;
  for (const kind of COIN_KINDS) coins += entries(before.coins?.[kind], now.coins?.[kind], turns);
  balance('Money', now.money - before.money, coins);
  const old = inventory(before);
  const current = inventory(now);
  /** Stone and marble together: the rock says which of them it gives. */
  let blocks = 0;
  for (const good of ALL_GOODS) {
    const from = before.flows[good];
    const to = now.flows[good];
    const made = entries(from?.made, to?.made, turns);
    const used = entries(from?.used, to?.used, turns);
    balance(good, (current[good] ?? 0) - (old[good] ?? 0), made - used);
    // Blocks recovered from a ruin or returned by Undo reverse a use. Only the quarry makes new ones.
    if (!isBlock(good)) continue;
    if (now.freePlay?.pit) {
      blocks += made;
      if (good === 'marble') checkPit(before, now, action, blocks);
    } else if (good === 'stone') balance('Stone cut', (cut(now) - cut(before)) * LOAD, made);
  }
}

const ON_LAND: Job[] = ['woodman', 'herder', 'ox', 'farmer'];
/** A wall lies between tiles. Streets through it have gates. Only a boat, deck or ferry can carry
 * somebody over deep water. A ferry already under way finishes its trip even if the player closes it. */
function canStand(t: Town, w: Walker, tile: number, afloat: boolean) {
  const b = t.bld(t.buildingAt[tile]);
  // A great work that has not begun is stakes and a cord. Who crosses the land steps over it, and no street goes through.
  if (t.buildingAt[tile] && !(b && isStaked(b) && ON_LAND.includes(w.job))) return false;
  if (w.job === 'boat' || w.job === 'barge') return canSail(t, tile);
  const part = crossingAt(t, tile);
  if (part?.water) {
    if (afloat && part.crossing.kind === 'ferry') return true;
    if (!isOpenCrossing(part.crossing)) return false;
    if ((w.job === 'cart' || w.job === 'merchant') && !admitsCarts(part.crossing)) return false;
  } else {
    const terrain = t.map.terrain[tile];
    if (ON_LAND.includes(w.job)) return ON_FOOT.includes(terrain);
    if (!PAVABLE.includes(terrain)) return false;
  }
  return !!t.state.roads[tile];
}

function checkWalker(t: Town, w: Walker) {
  // Who sits in the theatre stays there, also when the street before it goes: see findsWay() in people.ts.
  if (w.show !== undefined && w.left && w.wait) return;
  const afloat = !!isOnRaft(t, w);
  const here = w.path[w.i];
  if (!canStand(t, w, here, afloat)) throw Error(`${w.job} ${w.id} cannot stand on ${here}`);
  if (w.t > 0) {
    const next = w.path[w.i + 1];
    const by = Math.abs(here - next);
    const beside = by === t.map.size || (by === 1 && Math.max(here, next) % t.map.size !== 0);
    const onWater = w.job === 'boat' || w.job === 'barge';
    const pass = onWater ? t.map.height[here] === t.map.height[next] : afloat || streetStep(t, here, next);
    if (!beside || !canStand(t, w, next, afloat) || !pass)
      throw Error(`${w.job} ${w.id} cannot step from ${here} to ${next}`);
  }
  // Merchants have no owner. Their previous suppliers may be gone. A resident or field hand can
  // finish a journey to a vanished door. A cart on a raft turns back only at the opposite bank.
  if (!w.trip && !t.bld(w.bld)) throw Error(`${w.job} ${w.id} has no owner ${w.bld}`);
  if (w.job === 'cart' && !afloat && w.place !== undefined && !t.bld(w.place))
    throw Error(`Cart ${w.id} has no destination ${w.place}`);
  if (w.trip) {
    if (w.trip.stops[0]?.place !== w.place) throw Error(`Trader ${w.id} has the wrong next stop`);
    for (const stop of w.trip.stops)
      if (!t.bld(stop.place)) throw Error(`Trader ${w.id} has no store ${stop.place}`);
  }
}

export function checkTruths(t: Town, before: State, action: string) {
  const s = t.state;
  if (action === 'next-episode' && s.story && before.story) {
    // Three years pass between episodes. Grain is replenished and a new book starts after settling the debt.
    const { coins, grainLoads } = EPISODES[s.story.episode].start;
    balance('Starting money', s.money, Math.max(before.money, coins) - (before.story.debt?.coins ?? 0));
    const old = inventory(before);
    const now = inventory(s);
    const family = before.blds.find((b) => b.kind === 'family');
    const room = family ? ROOM.family!.grain! - (family.stock.grain ?? 0) : 0;
    const missing = grainLoads * LOAD - (old.grain ?? 0) - (old.bread ?? 0);
    const gift = Math.max(0, Math.min(missing, room));
    for (const good of ALL_GOODS)
      balance(good, (now[good] ?? 0) - (old[good] ?? 0), good === 'grain' ? gift : 0);
  } else {
    if (!action.startsWith('time ') && before.tick !== s.tick) throw Error(`${action} moved the clock`);
    checkBooks(before, s, action);
  }
  const { goods } = t.rules;
  for (const b of s.blds) {
    if (t.bld(b.id) !== b) throw Error(`Building ${b.id} missing from the town index`);
    for (const [errand, id] of Object.entries(b.at))
      if (errandOf(t.bld(id)?.kind) !== errand) throw Error(`Home ${b.id} lost its ${errand} at ${id}`);
    if (b.src !== undefined && !t.bld(b.src)) throw Error(`Building ${b.id} lost its supplier ${b.src}`);
    for (const key in b.orders) {
      const good = key as Good;
      if (!goods.includes(good) || !hasOrders(t, b) || !keepersOf(good).includes(b.kind))
        throw Error(`Invalid order for ${good} at ${b.kind} ${b.id}`);
    }
  }
  const partners = partnersOf(t.map);
  for (const [partner, orders] of Object.entries(s.freePlay?.trade.orders ?? {}))
    for (const key in orders)
      if (!partners.some((p) => p === partner) || !goods.includes(key as Good))
        throw Error(`Invalid order for ${key} with ${partner}`);
  for (const w of s.walkers) checkWalker(t, w);
}

/** Only for Undo immediately after one decision. Even with the clock stopped, a later decision
 * can fill the space the payment freed. Undo does not recall lost carts or put salvaged blocks
 * back in a ruin. Count those blocks on either side of the transfer. */
export function checkRefund(before: State, now: State, move: string) {
  if (before.tick !== now.tick) return;
  const present = new Set(now.walkers.map((w) => w.id));
  const lost = inventory({ blds: [], walkers: before.walkers.filter((w) => !present.has(w.id)) });
  const left = (s: State) => {
    const stock = inventory(s);
    for (const r of s.freePlay?.ruins ?? []) stock.stone = (stock.stone ?? 0) + (r.lost.stone ?? 0);
    return stock;
  };
  const old = left(before);
  const actual = left(now);
  for (const good of ALL_GOODS) {
    const expected = old[good] ?? 0;
    const back = actual[good] ?? 0;
    const least = expected - (lost[good] ?? 0);
    if (back < least - 1e-6 || back > expected + 1e-6)
      throw Error(`Undo ${move}: expected ${least} to ${expected} ${good}, got ${back}`);
  }
}

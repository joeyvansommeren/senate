// The shipyard: one hull at a time, from the keel to the day on which she floats. Each step takes goods from the stores and hands of the
// town, as a stage of a great work does, and the next one begins by itself. In winter the same people look after the ships that leak.

import {
  HULLS,
  type HullKind,
  isLaunch,
  isWarHull,
  LAUNCH,
  MEND,
  NEW_SAIL,
  SHIPWRIGHTS,
} from '../data/hulls';
import { SHIP_WATER } from '../data/shore';
import { MONTH_NAMES } from '../data/text';
import { SHIP_NAMES, SHIP_WORDS } from '../data/text/ships';
import type { StageDef } from '../data/works';
import { MONTH, SCHEDULE } from '../data/year';
import { today } from './calendar';
import { note } from './coins';
import { layCartWays } from './errands';
import { returnBids } from './forum';
import type { Wait } from './goods';
import { doorsOf, tileAt } from './ground';
import { recallBuilders } from './people';
import { withinReach } from './places';
import { findHomes, hasRoomForShip, homeFor, isOnStocks, leaks, shipsOf, wantsMending } from './ships';
import { launchTile, watersBefore } from './shoreSide';
import { shareWorkers } from './staff';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Bld, Good, Ship } from './types';
import { isAway } from './voyages';
import { isArmed } from './war/book';
import { warHullProblem } from './war/fleet';
import { wayToEdge } from './water';
import { bestWater, waterAt, watersOn } from './waters';
import { buildersOf } from './works';

// ---------- the steps ----------
const mendStep = (goods: StageDef['goods']): StageDef => ({
  id: 'mend',
  coins: 0,
  goods,
  hands: MEND.hands,
  months: MEND.time,
});
const SAIL = [mendStep(NEW_SAIL)];
const MENDS = Object.fromEntries(
  Object.entries(HULLS).map(([kind, { mend }]) => [kind, [mendStep(mend)]]),
) as Record<HullKind, StageDef[]>;
const NOTHING: StageDef[] = [];
/** What happens on these stocks, from the first step to the last one. */
export const stepsOf = ({ hull }: Pick<Bld, 'hull'>): StageDef[] => {
  if (!hull) return NOTHING;
  if (hull.mends === undefined) return HULLS[hull.kind].steps;
  return hull.sail ? SAIL : MENDS[hull.kind];
};
/** Four stay. The others come when all goods of a step are there. */
export const handsAtSlip = (b: Bld) => Math.max(SHIPWRIGHTS, buildersOf(b));

const isLaunchTime = (month: number) => month >= LAUNCH[0] && month <= LAUNCH[1];
/** The next step begins, if it is the time of the year for it. */
function begin(t: Town, b: Bld) {
  const next = stepsOf(b)[b.work!.done];
  if (!next || b.work!.running || (isLaunch(next) && !isLaunchTime(today(t).month))) return;
  Object.assign(b.work!, { running: true, ticksLeft: Math.round(next.months * MONTH), got: {} });
}

// ---------- an order ----------
/** Is there salt water behind the way of the ships from here, or a large river that goes there? A coaster goes nowhere on a lake. */
export function sailsToSea(t: Town, quay: Bld | undefined) {
  const last = quay && wayToEdge(t, quay, t.rules.coast ? 'coaster' : 'mast')?.at(-1);
  return last !== undefined && SHIP_WATER.includes(waterAt(t.map, last)!);
}
/** Any water of this map that leads to the sea. */
export const hasSea = (t: Town) => SHIP_WATER.some((water) => watersOn(t.map).has(water));

/** A coaster goes down only where she can sail away. */
const isAtSea = (t: Town, yard: Bld) => SHIP_WATER.includes(bestWater(t.map, watersBefore(t, yard))!);

/** Why nobody can order this hull now. Empty if somebody can. */
export function hullProblem(t: Town, b: Bld, kind: HullKind): string {
  if (b.site) return SHIP_WORDS.site;
  if (b.hull) return SHIP_WORDS.busy;
  if (kind === 'coaster' && !hasSea(t)) return SHIP_WORDS.noSea;
  if (t.rules.coast) {
    if (bestWater(t.map, watersBefore(t, b)) === 'closed') return SHIP_WORDS.pool;
    if (kind === 'coaster' && !isAtSea(t, b)) return SHIP_WORDS.yardAtSea;
  }
  if (isWarHull(kind)) {
    const problem = warHullProblem(t, b, kind);
    if (problem) return problem;
  }
  if (!hasRoomForShip(t, kind)) return SHIP_WORDS.enough;
  const home = homeFor(t, kind, launchTile(t, b), true);
  if (!home)
    return isWarHull(kind) ? SHIP_WORDS.noShed : kind === 'boat' ? SHIP_WORDS.noLanding : SHIP_WORDS.noQuay;
  if (kind === 'coaster' && !sailsToSea(t, home)) return SHIP_WORDS.noSea;
  if (t.state.money - HULLS[kind].coins < t.creditLimit) return SHIP_WORDS.coins;
  return '';
}
/** The player orders a hull. Gives the reason if that is not possible, else an empty text. */
export function orderHull(t: Town, id: number, kind: HullKind): string {
  const b = t.bld(id);
  if (b?.kind !== 'slip') return SHIP_WORDS.site;
  const problem = hullProblem(t, b, kind);
  if (problem) return problem;
  const { coins } = HULLS[kind];
  const home = homeFor(t, kind, launchTile(t, b), true)!;
  const { tick } = t.state;
  const pay = (price: number) => {
    t.state.money -= price;
    note(t, 'building', -price);
  };
  const gives = () => ({
    ...t.backFor(tick, coins, () => 0),
    goods: Object.values(t.bld(id)?.work?.got ?? {}).some((units) => units > 0),
  });
  const hull: Bld['hull'] = { kind, ...((kind === 'boat' || isWarHull(kind)) && { home: home.id }) };
  b.hull = hull;
  b.work = { done: 0, running: false, ticksLeft: 0, got: {} };
  pay(coins);
  begin(t, b);
  settle(t);
  // From the first finished step on it is a ship.
  const isShip = () => {
    const now = t.bld(id);
    return now?.hull !== hull || !!now.work!.done;
  };
  const undo = () => {
    const now = t.bld(id);
    if (!now || isShip()) return false;
    const { got } = now.work!;
    clear(now);
    recallBuilders(t, now, got, tick);
    const { coins: back } = gives();
    returnBids(t, 'building', back, tick);
    pay(-back);
    t.rebuild();
    return true;
  };
  t.remember(Object.assign(undo, { gives }), isShip);
  return '';
}
function clear(b: Bld) {
  delete b.hull;
  b.work = { done: 0, running: false, ticksLeft: 0, got: {} };
}
function settle(t: Town) {
  layCartWays(t);
  shareWorkers(t);
  t.revision++;
}

// ---------- time ----------
/** A step is ready: see stepWorks() in works.ts. */
export function hullStepDone(t: Town, b: Bld, ready: StageDef) {
  const { hull } = b;
  if (!hull) return;
  const place = tileAt(t, b.x, b.y);
  if (hull.mends !== undefined) {
    const ship = shipsOf(t).find(({ id }) => id === hull.mends);
    if (ship) {
      if (!hull.sail) ship.since = t.month();
      delete ship.torn;
      delete ship.hit;
    }
    clear(b);
    return;
  }
  if (isLaunch(ready))
    addNotice(
      t,
      t.state.freePlay!,
      'news',
      `ship-launch-${t.month()}`,
      SHIP_WORDS.news.launch[hull.kind],
      place,
    );
  if (b.work!.done < stepsOf(b).length) {
    begin(t, b);
    return;
  }
  const home = hull.home ?? homeFor(t, hull.kind, launchTile(t, b))?.id;
  onLaunch(t, { id: t.state.next++, kind: hull.kind, since: t.month(), home: home ?? b.id });
  clear(b);
}
/** She belongs to the town now. */
/** Peace begins: no ship of war is built or mended any more, and the stocks are free. What the carts brought for this step goes back. */
export function giveUpWarHulls(t: Town) {
  for (const b of t.listOf('slip', ['slip'])) {
    if (!b.hull || !isWarHull(b.hull.kind)) continue;
    const { got } = b.work!;
    clear(b);
    recallBuilders(t, b, got, t.state.tick);
  }
}
function onLaunch(t: Town, ship: Ship) {
  const book = t.state.freePlay!;
  book.ships = [...(book.ships ?? []), ship];
}

/** A town at peace spends nothing on a ship of war. */
const isMended = (t: Town, { kind }: Ship) => !isWarHull(kind) || isArmed(t);
/** The ship that needs these stocks most: without a sail or beaten first, and then the oldest one. Only if the stores have what she takes, so
 * that no yard is shut by a ship that waits. */
function nextToMend(t: Town, b: Bld): { ship: Ship; sail: boolean } | undefined {
  const wants = shipsOf(t)
    .filter((ship) => isMended(t, ship) && wantsMending(t, ship) && !isOnStocks(t, ship) && !isAway(t, ship))
    .sort((one, other) => urgent(other) - urgent(one) || one.since - other.since);
  for (const ship of wants) {
    const sail = !!ship.torn && !leaks(t, ship);
    const { goods } = (sail ? SAIL : MENDS[ship.kind])[0];
    const isThere = Object.entries(goods).every(
      ([good, units]) => withinReach(t, doorsOf(t, b), good as Good) >= units,
    );
    if (isThere) return { ship, sail };
  }
  return undefined;
}

const urgent = ({ torn, hit }: Ship) => Number(!!torn || !!hit);

/** On the first of the month. */
export function stepShips(t: Town, tickOfMonth: number) {
  if (tickOfMonth !== SCHEDULE.taxes || !t.rules.ships) return;
  if (shipsOf(t).length) {
    findHomes(t);
    warn(t);
  }
  let changed = false;
  for (const b of t.listOf('slip', ['slip'])) {
    if (b.site || b.paused) continue;
    if (!b.hull && b.staffed) {
      const next = nextToMend(t, b);
      if (next) b.hull = { kind: next.ship.kind, mends: next.ship.id, ...(next.sail && { sail: true }) };
    }
    if (!b.hull || b.work!.running) continue;
    begin(t, b);
    changed ||= b.work!.running;
  }
  if (changed) settle(t);
}
/** In the first month of her last year. */
function warn(t: Town) {
  for (const ship of shipsOf(t))
    if (isMended(t, ship) && ship.since + 12 * (HULLS[ship.kind].soundYears - 1) === t.month())
      addNotice(
        t,
        t.state.freePlay!,
        'news',
        `ship-leaks-${ship.id}-${t.month()}`,
        SHIP_WORDS.news.leaks(SHIP_NAMES[ship.kind]),
        homeTile(t, ship),
      );
}
const homeTile = (t: Town, ship: Ship) => {
  const home = t.bld(ship.home);
  return home && tileAt(t, home.x, home.y);
};

/** Why nothing happens on the stocks. Undefined while somebody works there. */
export function slipWait(t: Town, b: Bld): Wait | undefined {
  if (!b.hull) return { why: 'rest', text: SHIP_WORDS.noOrder };
  if (b.work!.running) return undefined;
  const { month } = today(t);
  return isLaunchTime(month)
    ? undefined
    : { why: 'rest', text: SHIP_WORDS.waits(MONTH_NAMES[LAUNCH[0] - 1]) };
}

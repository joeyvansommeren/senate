// The ships of the town: which ones there are, where each one lies, and if she is sound. The yard is in slip.ts, the way over the sea in
// voyages.ts.

import {
  HULLS,
  type HullKind,
  hasMast,
  isWarHull,
  MEND,
  MOST_EXTRA_BOATS,
  MOST_OWN,
  type WarHull,
} from '../data/hulls';
import { FISHING } from '../data/land';
import { today } from './calendar';
import { fisheryAt } from './landing';
import { waterPost } from './posts';
import { launchTile } from './shoreSide';
import type { Town } from './town';
import { isWorkingQuay } from './trade';
import type { Bld, Kind, Ship } from './types';
import { isAway } from './voyages';
import { findSheds, shedFor } from './war/fleet';
import { reachOf, wayToEdge } from './water';
import { watersAt, waysOverWater } from './ways';

const NONE: Ship[] = [];
export const shipsOf = (t: Town): Ship[] => t.state.freePlay?.ships ?? NONE;
/** The ships that carry goods for us. */
export type OwnShip = Ship & { kind: Exclude<HullKind, WarHull> };
const carries = (ship: Ship): ship is OwnShip => HULLS[ship.kind].loads > 0;
export const ownShips = (t: Town): OwnShip[] => shipsOf(t).filter(carries);

// ---------- sound or not ----------
const monthsLeft = (t: Town, { kind, since }: Ship) => 12 * HULLS[kind].soundYears - (t.month() - since);
/** She leaks, she was beaten, or she has no sail: she stays on the bank, and nobody drowns in her. */
export const isSound = (t: Town, ship: Ship) => !ship.torn && !ship.hit && monthsLeft(t, ship) > 0;
/** Everybody can hear it by now: it is her last year. */
export const leaks = (t: Town, ship: Ship) => monthsLeft(t, ship) <= 12;
/** The month since the start until which she is sound. */
export const soundUntil = ({ kind, since }: Ship) => since + 12 * HULLS[kind].soundYears;
/** She lies in the yard now. */
export const isOnStocks = (t: Town, ship: Pick<Ship, 'id'>) =>
  t.listOf('slip', ['slip']).some(({ hull }) => hull?.mends === ship.id);
/** Is it the time of the year for that work, and does she need it? Without a sail she waits for no winter. */
export const wantsMending = (t: Town, ship: Ship) =>
  !!ship.torn || !!ship.hit || (leaks(t, ship) && MEND.months.includes(today(t).month));

// ---------- fishing boats ----------
const extraBoats = (t: Town, id: number) =>
  shipsOf(t).filter((ship) => ship.kind === 'boat' && ship.home === id);
/** The boats that go out from this landing: its first two, and each sound one from the yard. */
export const boatsOf = (t: Town, b: Pick<Bld, 'id'>) =>
  FISHING.boats +
  (shipsOf(t).length ? extraBoats(t, b.id).filter((s) => isSound(t, s) && !isOnStocks(t, s)).length : 0);
const isOrdered = (t: Town, landing: Bld) =>
  t.listOf('slip', ['slip']).some(({ hull }) => hull?.home === landing.id && hull.mends === undefined);

// ---------- a place for a new one ----------
/** Where our own ships can lie. */
export const HOMES: Kind[] = ['port', 'quay'];
export const homesForShips = (t: Town) =>
  t.listOf('homes for ships', HOMES).filter((b) => isWorkingQuay(b) && !!wayToEdge(t, b));

/** The place that waits for such a hull, on the same water as this yard. The nearest landing by its number, so that the same town
 * always gives the same answer. "isOrder": she is not built yet, so a large one also needs room on the whole way. */
export function homeFor(
  t: Town,
  kind: HullKind,
  launch: number | undefined,
  isOrder = false,
): Bld | undefined {
  if (launch === undefined) return undefined;
  if (isWarHull(kind)) return shedFor(t, launch);
  const water = waysOverWater(t, [launch]);
  const reaches = (b: Bld) => watersAt(t, b).some((tile) => water.has(tile));
  if (kind === 'boat')
    return t
      .listOf('landing', ['landing'])
      .find(
        (b) =>
          !b.site &&
          extraBoats(t, b.id).length < MOST_EXTRA_BOATS &&
          !isOrdered(t, b) &&
          !!fisheryAt(t, b) &&
          reaches(b),
      );
  // They lie where the traders come: a port goes before a quay.
  // With a mast she passes below no bridge.
  const sails = (b: Bld) => {
    if (!hasMast(kind) || !t.rules.coast) return reaches(b);
    const berths = watersAt(t, b);
    const way = reachOf(t, launch, isOrder ? 'coaster' : 'mast', [launch, ...berths]);
    return berths.some((tile) => way.has(tile));
  };
  const main = waterPost(t);
  return main && sails(main) ? main : homesForShips(t).find(sails);
}
/** Barges and coasters that float or grow. */
const countOwn = (t: Town) =>
  ownShips(t).length +
  t
    .listOf('slip', ['slip'])
    .filter(({ hull }) => hull && hull.mends === undefined && HULLS[hull.kind].loads > 0).length;
export const hasRoomForShip = (t: Town, kind: HullKind) => !HULLS[kind].loads || countOwn(t) < MOST_OWN;

// ---------- the crew ----------
const homeOf = (t: Town, ship: Ship) => t.bld(ship.home);
/** Hands that a quay or a port needs for the ships that belong there. */
export const crewsAt = (t: Town, b: Bld) =>
  shipsOf(t).reduce(
    (sum, ship) => sum + (ship.home === b.id && isSound(t, ship) ? HULLS[ship.kind].crew : 0),
    0,
  );

/** Each month: a ship whose place is gone looks for another one. Until then she lies on the bank. */
export function findHomes(t: Town) {
  const main = waterPost(t);
  findSheds(t);
  for (const ship of shipsOf(t)) {
    if (isWarHull(ship.kind)) continue;
    // A new port is the place of all ships that carry something.
    const home = homeOf(t, ship);
    // A new one that could not leave her yard waits there until a way is open.
    if (home?.kind === 'slip' && !homeFor(t, ship.kind, launchTile(t, home))) continue;
    if (HULLS[ship.kind].loads && main && home !== main && !isAway(t, ship)) ship.home = main.id;
    if (homeOf(t, ship)) continue;
    const place =
      ship.kind === 'boat'
        ? t
            .listOf('landing', ['landing'])
            .find((b) => !b.site && extraBoats(t, b.id).length < MOST_EXTRA_BOATS)
        : homesForShips(t)[0];
    if (place) ship.home = place.id;
  }
}

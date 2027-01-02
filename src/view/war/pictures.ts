// Which pictures stand for the buildings and sheets of war. See "War" in art/README.md.
import type { WarHull } from '../../data/hulls';
import { isWarKind, LOTS } from '../../data/war/pieces';
import { MONTH } from '../../data/year';
import { fireStage } from '../../sim/fire';
import { isOnStocks } from '../../sim/ships';
import type { Town } from '../../sim/town';
import type { Bld, Kind } from '../../sim/types';
import { isShop } from '../../sim/war/armoury';
import { drilling, isArmed, wantsSurgeon, warOf } from '../../sim/war/book';
import { hasSeaWar, type WarShip, warShips, whoSails } from '../../sim/war/fleet';
import { wallsOf } from '../../sim/war/wallLine';
import points from '../warPoints.json';

/** A site of theirs has two stages and two sides: side 2 shows 0, and side 3 shows 1. */
const SITES: Partial<Record<Kind, string>> = {
  shieldshop: 'shieldsite',
  warsmithy: 'smithysite',
  armoury: 'armourysite',
  drillfield: 'drillsite',
  surgeon: 'surgeonsite',
  horseyard: 'horsesite',
  signaltower: 'signalsite',
  engineyard: 'enginesite',
  shipshed: 'shedsite',
};
const SITE_NAMES = Object.values(SITES);
export const warSite = (kind: Kind, stage: number): [name: string, stage: number] | undefined => {
  const site = SITES[kind];
  return site ? [site, stage ? 2 : 1] : undefined;
};
export const isWarSite = (name: string) => SITE_NAMES.includes(name);

/** What lies on the picture of the building, from back to front: names without their side. */
export function warLayers(t: Town, b: Bld, side = 0): string[] {
  // The flames lie on the bare building.
  if (!isWarKind(b.kind) || b.site || fireStage(t, b) === 'burning') return [];
  if (b.kind === 'shipshed') return shipsInShed(t, b, side);
  const book = warOf(t);
  // What grows in the yard: the engine in three steps.
  if (b.kind === 'engineyard')
    return b.lot && b.work
      ? [
          `yardwork_${1 + Math.min(2, Math.floor(3 * (1 - b.work.ticksLeft / (LOTS[b.lot].months * MONTH))))}_0`,
        ]
      : [];
  if (isShop(b)) return b.staffed && b.lot ? [`${b.kind}_work_1_0`] : [];
  if (!book) return [];
  // Quiet, or smoke while somebody is on his way.
  if (b.kind === 'signaltower') return b.staffed ? [`signaltower_work_${book.coming?.seen ? 1 : 3}_0`] : [];
  if (b.kind === 'surgeon') return b.staffed && wantsSurgeon(t) ? ['surgeon_work_1_0'] : [];
  if (b.kind === 'drillfield') return b.staffed && drilling(t).length ? ['drillfield_work_1_0'] : [];
  const isCall = book.bands.some(({ called }) => called) && !book.fight;
  const pieces = book.bands.reduce(
    (sum, { arms }) => sum + Object.values(arms).reduce((all, n) => all + n, 0),
    Object.values(book.pieces).reduce((all, n) => all + n, 0),
  );
  if (!pieces) return [];
  // On the day of the call they stand in a row and take their things.
  if (isCall) return ['armoury_stock_2_0', 'armoury_work_1_0'];
  return [`armoury_stock_${pieces > 32 ? 2 : 1}_0`];
}
/** Pictures of a ship in a bay. */
const IN_BAY: Record<WarHull, number> = { trireme: 0, liburna: 1, guardboat: 2 };
const isOut = (t: Town, { id }: WarShip) =>
  !!warOf(t)?.fight?.bands.some(({ ship }) => ship === id) || isOnStocks(t, { id });
/** A guard boat lies before the shed as long as her people are on board, and after a lost fight until the yard has her. */
export const liesBefore = (t: Town, ship: WarShip) =>
  ship.kind === 'guardboat' &&
  !isOut(t, ship) &&
  (!!ship.hit || whoSails(t, 'now').some((one) => one.ship === ship));
/** A ship in each bay, the one furthest away first. On the day of a fight at sea those that went out are gone. */
function shipsInShed(t: Town, b: Bld, side: number): string[] {
  const layers = warShips(t)
    .filter(({ home }) => home === b.id)
    .flatMap((ship, i) =>
      isOut(t, ship) || liesBefore(t, ship) ? [] : [`shedship_${i + 1}_${IN_BAY[ship.kind]}`],
    );
  return side === 3 ? layers.reverse() : layers;
}
export const smokeOfSmithy = points.warsmithy.smoke[0];

/** A town that may be visited has all of it from the day on which the player chose so: engines, ladders and horses come with who is announced
 * there, and nobody waits for a picture in front of a shut gate. At peace it has only what stands. */
export function warThemes(t: Town): ('war' | 'walls' | 'horses' | 'warships')[] {
  if (!t.state.freePlay?.war) return [];
  const has = (kinds: readonly Kind[]) => t.state.blds.some(({ kind }) => kinds.includes(kind));
  // Who comes over the water has them too.
  const ships = has(['shipshed']) || warShips(t).length || hasSeaWar(t) ? (['warships'] as const) : [];
  if (isArmed(t)) return ['war', 'walls', 'horses', ...ships];
  return [
    'war',
    ...(wallsOf(t).length ? (['walls'] as const) : []),
    ...(has(['horseyard']) ? (['horses'] as const) : []),
    ...ships,
  ];
}
